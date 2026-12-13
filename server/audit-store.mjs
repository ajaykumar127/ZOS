import { DatabaseSync } from 'node:sqlite';
import { randomBytes, randomUUID, scryptSync, timingSafeEqual, createHash } from 'node:crypto';
import { mkdirSync, readFileSync, chmodSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

export const LOCAL_USER = Object.freeze({ id:'demo-ajay-kumar', username:'ajaykumar', name:'Ajay Kumar', type:'local-user' });
export class ApiError extends Error {
  constructor(status, code, message) { super(message); this.status=status; this.code=code; }
}
const digest = value => createHash('sha256').update(value).digest('hex');
const nowISO = () => new Date().toISOString();
const isObject = value => value && typeof value==='object' && !Array.isArray(value);
const ownHistoryWhere = "(actor_id=? OR (subject_account_id=? AND actor_id='anonymous' AND session_id IS NULL AND provenance='server-observed' AND action='access.login' AND outcome='blocked'))";
const reservedAction = value => /^(?:auth\.|access\.(?:login|logoff|logout)$)/.test(value);
export function sanitizeText(value, max=600) {
  return String(value??'').replace(/Admin01!/g,'[REDACTED]')
    .replace(/\b(?:ghp_[A-Za-z0-9]{12,}|github_pat_[A-Za-z0-9_]{12,}|sk-[A-Za-z0-9_-]{12,}|AKIA[A-Z0-9]{16})\b/g,'[REDACTED]')
    .replace(/\b(Bearer|password|api[_ -]?key|secret|token)\s*[:=]\s*\S+/gi,'$1=[REDACTED]')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').slice(0,max);
}
function stringField(value, key, max, { optional=false, fallback='' }={}) {
  if (value===undefined && optional) return fallback;
  if (typeof value!=='string' || value.length>max || (!optional&&!value.trim())) throw new ApiError(400,'invalid_event',`Invalid ${key}.`);
  return sanitizeText(value,max);
}
function scalar(value, depth=0) {
  if (value===null || typeof value==='boolean') return value;
  if (typeof value==='number' && Number.isFinite(value)) return value;
  if (typeof value==='string' && value.length<=600) return sanitizeText(value,600);
  if (Array.isArray(value) && depth<2 && value.length<=128) return value.map(item=>scalar(item,depth+1));
  throw new ApiError(400,'invalid_event','Audit values must be bounded scalars or scalar arrays.');
}
export function normalizeClientEvent(input) {
  if (!isObject(input)) throw new ApiError(400,'invalid_event','Each audit event must be an object.');
  const clientEventId=stringField(input.id,'event id',120);
  if (!/^[A-Za-z0-9._:-]+$/.test(clientEventId)) throw new ApiError(400,'invalid_event','Invalid event id.');
  const action=stringField(input.action,'action',100);
  if (!/^[A-Za-z][A-Za-z0-9._:-]*$/.test(action) || reservedAction(action)) throw new ApiError(400,'reserved_action','Authentication events are recorded by the server.');
  if (typeof input.timestamp!=='string' || input.timestamp.length>40 || !Number.isFinite(Date.parse(input.timestamp))) throw new ApiError(400,'invalid_event','Invalid event timestamp.');
  if (!isObject(input.scope) || !['global','europe','latam'].includes(input.scope.operations) || ![null,'v1','v2'].includes(input.scope.experience)) throw new ApiError(400,'invalid_event','Invalid event scope.');
  const tenant=input.scope.tenant===null?null:stringField(input.scope.tenant,'tenant',40);
  if (!['applied','blocked','pending','nochange'].includes(input.outcome)) throw new ApiError(400,'invalid_event','Invalid event outcome.');
  if (!Array.isArray(input.changes)||input.changes.length>500) throw new ApiError(400,'invalid_event','Invalid changes list.');
  const changes=input.changes.map(change=>{
    if (!isObject(change)) throw new ApiError(400,'invalid_event','Invalid change.');
    const path=stringField(change.path,'change path',200);
    if (/(password|credential|secret|prompt|payload|embedding|tokenValue)/i.test(path)) return null;
    return {path,before:scalar(change.before),after:scalar(change.after)};
  }).filter(Boolean);
  if (input.policyVersions!==undefined&&!isObject(input.policyVersions)) throw new ApiError(400,'invalid_event','Invalid policy versions.');
  const policyVersions={};
  for (const key of ['workspace','ruleset','runtime','assessmentRevision']) if (Object.hasOwn(input.policyVersions||{},key)) policyVersions[key]=scalar(input.policyVersions[key]);
  let changeSet=null;
  if(input.changeSet!==undefined&&input.changeSet!==null){
    const part=input.changeSet;
    if(!isObject(part)||!['index','count','totalChanges'].every(key=>Number.isSafeInteger(part[key])&&part[key]>0)||part.index>part.count||part.count>part.totalChanges||part.totalChanges<changes.length||!changes.length)throw new ApiError(400,'invalid_event','Invalid change-set metadata.');
    const id=stringField(part.id,'change-set id',120);
    if(!/^[A-Za-z0-9._:-]+$/.test(id))throw new ApiError(400,'invalid_event','Invalid change-set id.');
    changeSet={id,index:part.index,count:part.count,totalChanges:part.totalChanges};
  }
  return {clientEventId,clientOccurredAt:new Date(input.timestamp).toISOString(),clientSessionId:input.sessionId===null||input.sessionId===undefined?null:stringField(input.sessionId,'reported session id',160),action,
    title:stringField(input.title,'title',160,{optional:true,fallback:action}),target:stringField(input.target,'target',160),
    scope:{operations:input.scope.operations,tenant,experience:input.scope.experience},outcome:input.outcome,
    enforcement:stringField(input.enforcement,'enforcement',600,{optional:true,fallback:'Browser-reported simulation; no ERP authority is established.'}),
    reason:stringField(input.reason,'reason',1000,{optional:true}),changes,...(changeSet?{changeSet}:{}),policyVersions,
    correlationId:stringField(input.correlationId,'correlation id',160,{optional:true,fallback:clientEventId}),simulation:true};
}
function eventKind(event) { return event.action.startsWith('access.')?'access':'changes'; }

export class AuditStore {
  constructor({path,bootstrapPassword=process.env.ZOS_BOOTSTRAP_PASSWORD||'Admin01!',sessionTtlMs=8*60*60*1000}={}) {
    if (!path) throw new Error('An audit database path is required.');
    if (path!==':memory:') mkdirSync(dirname(resolve(path)),{recursive:true,mode:0o700});
    this.db=new DatabaseSync(path);this.sessionTtlMs=sessionTtlMs;
    this.db.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=DELETE; PRAGMA synchronous=FULL; PRAGMA busy_timeout=5000;');
    this.db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL) STRICT;');
    if (!this.db.prepare('SELECT 1 FROM schema_migrations WHERE version=1').get()) {
      this.transaction(()=>{this.db.exec(readFileSync(new URL('./migrations/001-audit.sql',import.meta.url),'utf8'));this.db.prepare('INSERT INTO schema_migrations VALUES(1,?)').run(nowISO());});
    }
    if (!this.db.prepare('SELECT 1 FROM schema_migrations WHERE version=2').get()) {
      this.transaction(()=>{this.db.exec(readFileSync(new URL('./migrations/002-audit-account-subject.sql',import.meta.url),'utf8'));this.db.prepare('INSERT INTO schema_migrations VALUES(2,?)').run(nowISO());});
    }
    if (!this.db.prepare('SELECT id FROM users WHERE username=?').get(LOCAL_USER.username)) {
      if (typeof bootstrapPassword!=='string'||bootstrapPassword.length<8||bootstrapPassword.length>256) throw new Error('Bootstrap password must contain 8–256 characters.');
      const salt=randomBytes(16).toString('hex'),hash=scryptSync(bootstrapPassword,salt,64).toString('hex');
      this.db.prepare('INSERT INTO users VALUES(?,?,?,?,?,?)').run(LOCAL_USER.id,LOCAL_USER.username,LOCAL_USER.name,salt,hash,nowISO());
    }
    if (path!==':memory:') chmodSync(path,0o600);
  }
  transaction(fn) { this.db.exec('BEGIN IMMEDIATE');try{const value=fn();this.db.exec('COMMIT');return value;}catch(error){this.db.exec('ROLLBACK');throw error;} }
  close() { this.db.close(); }
  recordLoginFailure(username,reason='invalid_credentials') {
    const account=typeof username==='string'&&username.length<=80?this.db.prepare('SELECT id FROM users WHERE username=?').get(username):null;
    const throttled=reason==='rate_limited';
    return this.recordServer({action:'access.login',outcome:'blocked',title:throttled?'Sign-in rate limited':'Sign-in denied',target:'Account sign-in',reason:throttled?'Too many sign-in attempts. Try again shortly.':'The submitted credentials did not match.',enforcement:'Sign-in was denied. The initiating person was not authenticated.',actor:{id:'anonymous',name:'Unauthenticated visitor',type:'anonymous'},subjectAccountId:account?.id||null});
  }
  authenticate(username,password) {
    const validUsername=typeof username==='string'&&username.length<=80;
    const validInput=validUsername&&typeof password==='string'&&password.length<=256;
    const user=this.db.prepare('SELECT * FROM users WHERE username=?').get(validUsername?username:'');
    const supplied=scryptSync(validInput?password:'invalid',user?.password_salt||'00000000000000000000000000000000',64);
    const expected=Buffer.from(user?.password_hash||'00'.repeat(64),'hex');
    if (!validInput||!user||!timingSafeEqual(supplied,expected)) {
      this.recordLoginFailure(username);
      return null;
    }
    const token=randomBytes(32).toString('base64url'),startedAt=nowISO(),session={id:randomUUID(),startedAt,expiresAt:new Date(Date.now()+this.sessionTtlMs).toISOString()};
    this.transaction(()=>{
      this.db.prepare('DELETE FROM sessions WHERE expires_at<=?').run(startedAt);
      this.db.prepare('INSERT INTO sessions VALUES(?,?,?,?,?)').run(digest(token),session.id,user.id,startedAt,session.expiresAt);
      this.recordServer({action:'access.login',outcome:'applied',title:'Signed in',reason:'Local account authenticated by the server.',actor:{id:user.id,name:user.display_name,type:'local-user'},sessionId:session.id,changes:[{path:'session.active',before:false,after:true}]});
    });
    return {token,user:{id:user.id,username:user.username,name:user.display_name,type:'local-user'},session};
  }
  session(token) {
    if (typeof token!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
    const row=this.db.prepare('SELECT s.*,u.username,u.display_name FROM sessions s JOIN users u ON u.id=s.user_id WHERE token_hash=? AND expires_at>?').get(digest(token),nowISO());
    return row?{user:{id:row.user_id,username:row.username,name:row.display_name,type:'local-user'},session:{id:row.id,startedAt:row.started_at,expiresAt:row.expires_at}}:null;
  }
  logout(token) {
    const current=this.session(token);if(!current)return false;
    this.transaction(()=>{this.db.prepare('DELETE FROM sessions WHERE token_hash=?').run(digest(token));this.recordServer({action:'access.logoff',outcome:'applied',title:'Signed out',reason:'Local server session revoked.',actor:current.user,sessionId:current.session.id,changes:[{path:'session.active',before:true,after:false}]});});return true;
  }
  insertEvent({actor,sessionId=null,event,provenance='server-observed',clientEventId=null,payloadHash=null,subjectAccountId=null}) {
    const timestamp=nowISO(),id='AUD-'+randomUUID();
    // Client events cannot establish an account association or an authentication outcome.
    const subjectAccount=provenance==='server-observed'&&actor.id==='anonymous'&&sessionId===null&&event.action==='access.login'&&event.outcome==='blocked'&&typeof subjectAccountId==='string'?this.db.prepare('SELECT id,display_name AS name FROM users WHERE id=?').get(subjectAccountId):null;
    const row={id,timestamp,receivedAt:timestamp,actor:{id:actor.id,name:actor.name,type:actor.type},...(subjectAccount?{subjectAccount:{id:subjectAccount.id,name:subjectAccount.name}}:{}),sessionId,action:event.action,title:event.title,target:event.target||'Local access session',scope:event.scope||{operations:'global',tenant:null,experience:null},outcome:event.outcome,enforcement:event.enforcement||'Observed by the local authentication server.',reason:event.reason||'',changes:event.changes||[],changeSet:event.changeSet||null,policyVersions:event.policyVersions||{},correlationId:event.correlationId||id,simulation:provenance==='browser-reported',provenance,clientEventId,clientOccurredAt:event.clientOccurredAt||null,clientSessionId:event.clientSessionId||null};
    const inserted=this.db.prepare('INSERT INTO audit_events(id,actor_id,actor_name,actor_type,session_id,client_event_id,payload_hash,recorded_at,client_occurred_at,action,kind,operations,outcome,provenance,event_json,subject_account_id) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(id,actor.id,actor.name,actor.type,sessionId,clientEventId,payloadHash,timestamp,row.clientOccurredAt,row.action,eventKind(row),row.scope.operations,row.outcome,provenance,JSON.stringify(row),subjectAccount?.id||null);
    return {...row,sequence:Number(inserted.lastInsertRowid)};
  }
  recordServer({actor=LOCAL_USER,sessionId=null,subjectAccountId=null,...event}) { return this.insertEvent({actor,sessionId,event,provenance:'server-observed',subjectAccountId}); }
  ingest(inputs,auth) {
    if (!Array.isArray(inputs)||inputs.length<1||inputs.length>50) throw new ApiError(400,'invalid_batch','Send 1–50 audit events per batch.');
    const events=inputs.map(normalizeClientEvent);
    return this.transaction(()=>events.map(event=>{
      const hash=digest(JSON.stringify(event)),existing=this.db.prepare('SELECT id,sequence,payload_hash FROM audit_events WHERE actor_id=? AND client_event_id=?').get(auth.user.id,event.clientEventId);
      if(existing){if(existing.payload_hash!==hash)throw new ApiError(409,'event_conflict','An event identifier was already received with different content.');return {clientEventId:event.clientEventId,id:existing.id,sequence:existing.sequence,duplicate:true};}
      const row=this.insertEvent({actor:auth.user,sessionId:auth.session.id,event,provenance:'browser-reported',clientEventId:event.clientEventId,payloadHash:hash});
      return {clientEventId:event.clientEventId,id:row.id,sequence:row.sequence,duplicate:false};
    }));
  }
  list(userId,{cursor=null,limit=50,kind='all',operations='all'}={}) {
    if (!Number.isSafeInteger(limit)||limit<1||limit>100||!['all','access','changes'].includes(kind)||!['all','europe','latam'].includes(operations)||(cursor!==null&&(!Number.isSafeInteger(cursor)||cursor<1))) throw new ApiError(400,'invalid_query','Invalid audit history filters.');
    const where=[ownHistoryWhere],args=[userId,userId];
    if(cursor!==null){where.push('sequence<?');args.push(cursor);}
    if(kind!=='all'){where.push('kind=?');args.push(kind);}
    if(operations!=='all'){where.push("operations IN (?, 'global')");args.push(operations);}
    const rows=this.db.prepare(`SELECT sequence,event_json FROM audit_events WHERE ${where.join(' AND ')} ORDER BY sequence DESC LIMIT ?`).all(...args,limit+1);
    const more=rows.length>limit,events=rows.slice(0,limit).map(row=>({...JSON.parse(row.event_json),sequence:row.sequence}));
    return {events,nextCursor:more?String(events.at(-1).sequence):null,storage:'sqlite'};
  }
  status(userId) { return {storage:'sqlite',persistent:true,count:this.db.prepare('SELECT COUNT(*) count FROM audit_events WHERE '+ownHistoryWhere).get(userId,userId).count,integrity:'append-only-application-api; database-owner-can-alter',schemaVersion:2,automaticRetentionDeletion:false}; }
}
