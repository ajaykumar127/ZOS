import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {request as httpRequest} from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {createZosServer} from '../serve.mjs';

const scratch=await mkdtemp(join(tmpdir(),'zos-audit-test-'));
const active=new Set();let passed=0;const failures=[];
async function boot(options={}) {
  const path=options.dbPath||join(scratch,`audit-${active.size}-${Date.now()}-${Math.random().toString(36).slice(2)}.sqlite`);
  const app=createZosServer({dbPath:path,...options});
  try{await new Promise((resolve,reject)=>{app.server.once('error',reject);app.server.listen(0,'127.0.0.1',resolve)});}catch(error){app.store.close();throw error;}
  active.add(app);
  app.base=`http://127.0.0.1:${app.server.address().port}`;app.path=path;
  app.close=async()=>{if(!active.has(app))return;await new Promise(resolve=>app.server.close(resolve));active.delete(app);};
  app.request=async(path,{method='GET',body,cookie,headers={}}={})=>{
    const response=await fetch(app.base+path,{method,headers:{...(method==='POST'?{'Content-Type':'application/json',Origin:app.base}:{}),...(cookie?{Cookie:cookie}:{}),...headers},...(body===undefined?{}:{body:typeof body==='string'?body:JSON.stringify(body)})});
    const content=await response.text();let data;try{data=JSON.parse(content)}catch{data=content}
    return {status:response.status,headers:response.headers,data,cookie:response.headers.get('set-cookie')?.split(';')[0]};
  };
  app.login=()=>app.request('/api/auth/login',{method:'POST',body:{username:'ajaykumar',password:'Admin01!'}});
  return app;
}
function fixture(id,overrides={}) {return {id,timestamp:'2026-12-13T12:00:00.000Z',actor:{id:'pretended-owner',name:'Not the operator',type:'spoofed'},sessionId:'client-reported-session',action:'access.view',title:'Opened governance',target:'governance',scope:{operations:'europe',tenant:'de',experience:'v1'},outcome:'nochange',enforcement:'Read-only page access.',reason:'Navigation',changes:[],policyVersions:{workspace:'demo-policy'},correlationId:'test-correlation',simulation:true,...overrides};}
async function check(name,fn){try{await fn();passed++;console.log('PASS '+name)}catch(error){failures.push(name+': '+error.stack);console.log('FAIL '+name+' — '+error.message)}}

try {
await check('Server authenticates ajaykumar, returns Ajay Kumar and stores only salted password/session hashes',async()=>{
 const app=await boot(),login=await app.login();assert.equal(login.status,200);assert.equal(login.data.user.username,'ajaykumar');assert.equal(login.data.user.name,'Ajay Kumar');assert.equal(login.data.user.id,'demo-ajay-kumar');assert.equal(login.data.user.type,'local-user');assert(login.cookie);assert.match(login.headers.get('set-cookie'),/HttpOnly/);assert.match(login.headers.get('set-cookie'),/SameSite=Strict/);assert.equal(login.data.token,undefined);
 const user=app.store.db.prepare('SELECT * FROM users').get();assert.notEqual(user.password_hash,'Admin01!');assert.equal(user.password_hash.length,128);const session=app.store.db.prepare('SELECT * FROM sessions').get();assert.equal(session.token_hash.length,64);assert(!session.token_hash.includes(login.cookie.split('=')[1]));
 const current=await app.request('/api/auth/session',{cookie:login.cookie});assert.equal(current.data.authenticated,true);assert.equal(current.data.session.id,login.data.session.id);const history=await app.request('/api/audit/events',{cookie:login.cookie});assert.equal(history.data.events.length,1);assert.equal(history.data.events[0].action,'access.login');assert.equal(history.data.events[0].provenance,'server-observed');assert.equal(history.data.events[0].simulation,false);
 await app.close();assert(!(await readFile(app.path)).includes(Buffer.from('Admin01!')));
});
await check('Wrong credentials remain anonymous and authentication attempts are bounded',async()=>{
 const app=await boot({loginLimit:3});for(const username of ['Ajay Kumar','Admin','ajaykumar']){const result=await app.request('/api/auth/login',{method:'POST',body:{username,password:'wrong'}});assert.equal(result.status,401)}
 const throttled=await app.login();assert.equal(throttled.status,429);assert(throttled.headers.get('retry-after'));
 const rows=app.store.db.prepare('SELECT * FROM audit_events').all();assert.equal(rows.length,4);assert(rows.every(row=>row.actor_id==='anonymous'));assert(rows.every(row=>!row.event_json.includes('wrong')&&!row.event_json.includes('submittedUsername')));assert.equal(rows.filter(row=>row.subject_account_id==='demo-ajay-kumar').length,2);assert.equal(JSON.parse(rows.at(-1).event_json).title,'Sign-in rate limited');const path=app.path;await app.close();const reopened=await boot({dbPath:path}),login=await reopened.login();const history=(await reopened.request('/api/audit/events?kind=access',{cookie:login.cookie})).data.events;assert.equal(history.filter(row=>row.outcome==='blocked').length,2);assert(history.filter(row=>row.outcome==='blocked').every(row=>row.actor.id==='anonymous'&&row.sessionId===null&&row.subjectAccount.id===login.data.user.id));await reopened.close();
});
await check('Failed sign-ins target a known account without identifying the initiating person or retaining submitted values',async()=>{
 const app=await boot(),unknown='Unknown-attempt-value-9381',secret='Rejected-password-value-9381';
 for(const [username,password]of [[unknown,secret],['ajaykumar',secret],['ajaykumar',null]])assert.equal((await app.request('/api/auth/login',{method:'POST',body:{username,password}})).status,401);
 const login=await app.login(),history=(await app.request('/api/audit/events?kind=access&operations=europe',{cookie:login.cookie})).data.events;
 const failed=history.filter(row=>row.outcome==='blocked');assert.equal(failed.length,2);
 for(const row of failed){assert.deepEqual(row.actor,{id:'anonymous',name:'Unauthenticated visitor',type:'anonymous'});assert.deepEqual(row.subjectAccount,{id:login.data.user.id,name:'Ajay Kumar'});assert.equal(row.sessionId,null);assert.equal(row.action,'access.login');assert.equal(row.provenance,'server-observed');assert.equal(row.simulation,false);assert.equal(row.reason,'The submitted credentials did not match.');assert.match(row.enforcement,/not authenticated/)}
 assert.equal((await app.request('/api/audit/events?kind=changes',{cookie:login.cookie})).data.events.length,0);assert.equal((await app.request('/api/audit/status',{cookie:login.cookie})).data.count,3);
 const raw=app.store.db.prepare('SELECT event_json,subject_account_id FROM audit_events').all();assert(!JSON.stringify(raw).includes(unknown));assert(!JSON.stringify(raw).includes(secret));assert.equal(raw.filter(row=>row.subject_account_id===null).length,2);
 await app.close();const bytes=await readFile(app.path);assert(!bytes.includes(Buffer.from(unknown)));assert(!bytes.includes(Buffer.from(secret)));
});
await check('Known-account failures preserve own-history pagination and cannot be forged into another account',async()=>{
 const app=await boot(),baseline=app.store.db.prepare('SELECT password_salt,password_hash FROM users WHERE id=?').get('demo-ajay-kumar');
 app.store.db.prepare('INSERT INTO users VALUES(?,?,?,?,?,?)').run('other-account','otheruser','Other user',baseline.password_salt,baseline.password_hash,new Date().toISOString());
 for(const username of ['ajaykumar','otheruser','Unknown-attempt-value-477'])assert.equal((await app.request('/api/auth/login',{method:'POST',body:{username,password:'Rejected-password-value-477'}})).status,401);
 const ajay=await app.login(),other=await app.request('/api/auth/login',{method:'POST',body:{username:'otheruser',password:'Admin01!'}});assert.equal(other.status,200);
 const forged=fixture('forged-account-subject',{outcome:'blocked',subjectAccount:{id:ajay.data.user.id,name:'Ajay Kumar'},subjectAccountId:ajay.data.user.id,provenance:'server-observed',actor:{id:'anonymous',name:'Unauthenticated visitor',type:'anonymous'}});
 assert.equal((await app.request('/api/audit/events',{method:'POST',cookie:other.cookie,body:{events:[forged]}})).status,200);
 for(const login of [ajay,other]){
  const seen=[];let cursor='';do{const page=await app.request('/api/audit/events?kind=access&limit=1'+(cursor?'&cursor='+cursor:''),{cookie:login.cookie});assert.equal(page.status,200);seen.push(...page.data.events);cursor=page.data.nextCursor;}while(cursor);
  assert.equal(new Set(seen.map(row=>row.id)).size,seen.length);assert.equal(seen.length,login===ajay?2:3);assert.equal((await app.request('/api/audit/status',{cookie:login.cookie})).data.count,seen.length);
  const failure=seen.find(row=>row.actor.id==='anonymous');assert(failure);assert.equal(failure.subjectAccount.id,login.data.user.id);assert(seen.every(row=>row.actor.id===login.data.user.id||(row.actor.id==='anonymous'&&row.subjectAccount?.id===login.data.user.id)));
  const success=seen.find(row=>row.action==='access.login'&&row.outcome==='applied');assert.equal(success.actor.id,login.data.user.id);assert.equal(success.actor.name,login.data.user.name);
  const spoof=seen.find(row=>row.clientEventId===forged.id);if(login===other){assert(spoof);assert.equal(spoof.subjectAccount,undefined);assert.equal(spoof.provenance,'browser-reported');assert.equal(spoof.actor.id,other.data.user.id)}else assert.equal(spoof,undefined);
 }
 const stored=app.store.db.prepare('SELECT subject_account_id FROM audit_events WHERE client_event_id=?').get(forged.id);assert.equal(stored.subject_account_id,null);await app.close();
});
await check('Migration adds account association without reassigning historical anonymous failures',async()=>{
 const path=join(scratch,'schema-one.sqlite'),legacy=new DatabaseSync(path),timestamp='2026-12-12T12:00:00.000Z';
 legacy.exec('CREATE TABLE schema_migrations(version INTEGER PRIMARY KEY,applied_at TEXT NOT NULL) STRICT;');legacy.exec(await readFile(new URL('../server/migrations/001-audit.sql',import.meta.url),'utf8'));legacy.prepare('INSERT INTO schema_migrations VALUES(1,?)').run(timestamp);
 const event={id:'legacy-anonymous-denial',timestamp,receivedAt:timestamp,actor:{id:'anonymous',name:'Unauthenticated visitor',type:'anonymous'},sessionId:null,action:'access.login',title:'Sign-in denied',target:'Local access session',scope:{operations:'global',tenant:null,experience:null},outcome:'blocked',reason:'The submitted credentials did not match.',changes:[],provenance:'server-observed',simulation:false};
 legacy.prepare('INSERT INTO audit_events(id,actor_id,actor_name,actor_type,recorded_at,action,kind,operations,outcome,provenance,event_json) VALUES(?,?,?,?,?,?,?,?,?,?,?)').run(event.id,event.actor.id,event.actor.name,event.actor.type,timestamp,event.action,'access','global',event.outcome,event.provenance,JSON.stringify(event));legacy.close();
 let app=await boot({dbPath:path});assert.equal(app.store.status('demo-ajay-kumar').schemaVersion,2);assert.equal(app.store.db.prepare('SELECT COUNT(*) count FROM schema_migrations').get().count,2);const prior=app.store.db.prepare('SELECT event_json,subject_account_id FROM audit_events WHERE id=?').get(event.id);assert.equal(prior.event_json,JSON.stringify(event));assert.equal(prior.subject_account_id,null);
 const denied=await app.request('/api/auth/login',{method:'POST',body:{username:'ajaykumar',password:'new-denied-fixture'}});assert.equal(denied.status,401);const login=await app.login();let history=(await app.request('/api/audit/events',{cookie:login.cookie})).data.events;assert.equal(history.length,2);assert(!history.some(row=>row.id===event.id));assert.equal(history.find(row=>row.outcome==='blocked').subjectAccount.id,login.data.user.id);await app.close();
 app=await boot({dbPath:path});assert.equal(app.store.db.prepare('SELECT COUNT(*) count FROM schema_migrations WHERE version=2').get().count,1);history=(await app.request('/api/audit/events',{cookie:login.cookie})).data.events;assert.equal(history.length,2);assert(!history.some(row=>row.id===event.id));await app.close();
});
await check('Origin, Host, content type and authenticated history checks reject invalid requests',async()=>{
 const app=await boot();assert.equal((await app.request('/api/audit/events')).status,401);assert.equal((await app.request('/api/audit/status')).status,401);
 assert.equal((await app.request('/api/auth/login',{method:'POST',body:{},headers:{Origin:'https://unrelated.invalid'}})).status,403);
 assert.equal((await app.request('/api/auth/login',{method:'POST',body:{},headers:{Origin:''}})).status,403);
 assert.equal((await app.request('/api/auth/login',{method:'POST',body:{},headers:{'Content-Type':'text/plain'}})).status,415);
 assert.equal(await new Promise((resolve,reject)=>{const req=httpRequest(app.base+'/api/auth/session',{headers:{Host:'unrelated.invalid'}},res=>{res.resume();resolve(res.statusCode)});req.on('error',reject);req.end();}),403);
 assert.equal((await app.request('/api/audit/events',{method:'POST',body:{events:[fixture('unauth')]}})).status,401);await app.close();
});
await check('Authenticated event ingestion binds real actor and receiving session while preserving reported provenance',async()=>{
 const app=await boot(),login=await app.login(),event=fixture('access-1');const result=await app.request('/api/audit/events',{method:'POST',cookie:login.cookie,body:{events:[event]}});assert.equal(result.status,200);assert.equal(result.data.accepted[0].clientEventId,event.id);assert.equal(result.data.accepted[0].duplicate,false);
 const history=await app.request('/api/audit/events?kind=access',{cookie:login.cookie});const row=history.data.events.find(row=>row.clientEventId===event.id);assert.equal(row.actor.id,login.data.user.id);assert.equal(row.actor.name,'Ajay Kumar');assert.equal(row.sessionId,login.data.session.id);assert.equal(row.clientSessionId,'client-reported-session');assert.equal(row.clientOccurredAt,event.timestamp);assert.equal(row.timestamp,row.receivedAt);assert.notEqual(row.timestamp,event.timestamp);assert.equal(row.provenance,'browser-reported');assert.equal(row.simulation,true);assert(!JSON.stringify(row).includes('pretended-owner'));await app.close();
});
await check('Retries deduplicate across sessions and conflicting batches roll back atomically',async()=>{
 const app=await boot(),first=await app.login(),event=fixture('retry-1');const original=await app.request('/api/audit/events',{method:'POST',cookie:first.cookie,body:{events:[event]}});const next=await app.login();const retried=await app.request('/api/audit/events',{method:'POST',cookie:next.cookie,body:{events:[event]}});assert.equal(retried.status,200);assert.equal(retried.data.accepted[0].id,original.data.accepted[0].id);assert.equal(retried.data.accepted[0].duplicate,true);
 const before=app.store.status(first.data.user.id).count;const conflict=await app.request('/api/audit/events',{method:'POST',cookie:next.cookie,body:{events:[fixture('new-before-conflict'),{...event,target:'different'}]}});assert.equal(conflict.status,409);assert.equal(app.store.status(first.data.user.id).count,before);assert(!app.store.db.prepare('SELECT id FROM audit_events WHERE client_event_id=?').get('new-before-conflict'));
 const invalid=await app.request('/api/audit/events',{method:'POST',cookie:next.cookie,body:{events:[fixture('new-before-invalid'),fixture('bad',{changes:[{path:'budget',before:{raw:'payload'},after:1}]})]}});assert.equal(invalid.status,400);assert.equal(app.store.status(first.data.user.id).count,before);await app.close();
});
await check('Sanitized scalar changes retain useful deltas and discard credential payloads',async()=>{
 const app=await boot(),login=await app.login();const result=await app.request('/api/audit/events',{method:'POST',cookie:login.cookie,body:{events:[fixture('safe-change',{action:'governance.policy',outcome:'applied',reason:'password=confidential Admin01! Bearer=credential-value',changes:[{path:'treasury.budget',before:100,after:200},{path:'provider.secretReference',before:'sensitive',after:'sensitive-new'},{path:'agent.labels',before:null,after:['safe','password=credential']}],rawPayload:'MUST_NOT_STORE'})]}});assert.equal(result.status,200);
 const row=(await app.request('/api/audit/events?kind=changes',{cookie:login.cookie})).data.events[0];assert.deepEqual(row.changes[0],{path:'treasury.budget',before:100,after:200});assert.equal(row.changes.length,2);const serialized=JSON.stringify(row);assert(!serialized.includes('sensitive'));assert(!serialized.includes('MUST_NOT_STORE'));assert(!serialized.includes('Admin01!'));assert(!serialized.includes('confidential'));assert(serialized.includes('[REDACTED]'));await app.close();
});
await check('Reserved auth events, malformed metadata and excessive payloads are rejected without truncating records',async()=>{
 const app=await boot(),login=await app.login();for(const action of ['access.login','access.logoff','auth.forced'])assert.equal((await app.request('/api/audit/events',{method:'POST',cookie:login.cookie,body:{events:[fixture('reserved-'+action,{action})]}})).status,400);
 for(const patch of [{timestamp:'bad'},{scope:{operations:'unknown',tenant:null,experience:null}},{changes:[{path:'budget',before:0,after:'x'.repeat(601)}]},{target:'x'.repeat(161)}])assert.equal((await app.request('/api/audit/events',{method:'POST',cookie:login.cookie,body:{events:[fixture('invalid',patch)]}})).status,400);
 for(const changeSet of [{id:'set-1',index:0,count:2,totalChanges:2},{id:'set-1',index:3,count:2,totalChanges:3},{id:'set-1',index:1,count:3,totalChanges:2},{id:'set-1',index:1,count:1.5,totalChanges:2},{id:'set-1',index:1,count:2,totalChanges:'2'},{id:'unsafe/set',index:1,count:2,totalChanges:2},{id:'x'.repeat(121),index:1,count:2,totalChanges:2}])assert.equal((await app.request('/api/audit/events',{method:'POST',cookie:login.cookie,body:{events:[fixture('invalid-set',{changes:[{path:'budget',before:0,after:1}],changeSet})]}})).status,400);
 assert.equal((await app.request('/api/audit/events',{method:'POST',cookie:login.cookie,body:{events:Array.from({length:51},(_,i)=>fixture('batch-'+i))}})).status,400);
 assert.equal((await app.request('/api/audit/events',{method:'POST',cookie:login.cookie,body:{events:[fixture('oversized')],extra:'x'.repeat(140000)}})).status,413);assert.equal(app.store.status(login.data.user.id).count,1);await app.close();
});
await check('History filters include blocked decisions and pagination never crosses the authenticated actor',async()=>{
 const app=await boot(),login=await app.login();app.store.recordServer({actor:{id:'another-user',name:'Another person',type:'local-user'},action:'access.view',title:'Private history',outcome:'nochange'});
 await app.request('/api/audit/events',{method:'POST',cookie:login.cookie,body:{events:[fixture('read-eu'),fixture('decision',{action:'governance.approval',outcome:'blocked',changes:[]}),fixture('read-latam',{scope:{operations:'latam',tenant:'mx',experience:'v2'}})]}});
 const changes=await app.request('/api/audit/events?kind=changes',{cookie:login.cookie});assert.equal(changes.data.events.length,1);assert.equal(changes.data.events[0].outcome,'blocked');const eu=await app.request('/api/audit/events?operations=europe',{cookie:login.cookie});assert(eu.data.events.every(row=>row.scope.operations!=='latam'));
 const seen=[];let cursor='';do{const response=await app.request('/api/audit/events?limit=2'+(cursor?'&cursor='+cursor:''),{cookie:login.cookie});assert.equal(response.status,200);seen.push(...response.data.events);cursor=response.data.nextCursor;}while(cursor);assert.equal(seen.length,4);assert.equal(new Set(seen.map(row=>row.id)).size,4);assert(seen.every(row=>row.actor.id===login.data.user.id));
 for(const query of ['actorId=another-user','limit=0','limit=999','kind=bad','cursor=abc','operations=unknown','limit=1&limit=2'])assert.equal((await app.request('/api/audit/events?'+query,{cookie:login.cookie})).status,400);await app.close();
});
await check('SQLite history and hashed sessions persist across restart; logout revokes the session',async()=>{
 let app=await boot();const path=app.path,login=await app.login();await app.request('/api/audit/events',{method:'POST',cookie:login.cookie,body:{events:[fixture('persisted')]}});await app.close();app=await boot({dbPath:path});assert.equal((await app.request('/api/auth/session',{cookie:login.cookie})).data.authenticated,true);assert.equal((await app.request('/api/audit/status',{cookie:login.cookie})).data.count,2);
 const logout=await app.request('/api/auth/logout',{method:'POST',cookie:login.cookie,body:{}});assert.equal(logout.status,200);assert.match(logout.headers.get('set-cookie'),/Max-Age=0/);assert.equal((await app.request('/api/auth/session',{cookie:login.cookie})).data.authenticated,false);assert.equal((await app.request('/api/audit/events',{cookie:login.cookie})).status,401);const next=await app.login();assert((await app.request('/api/audit/events',{cookie:next.cookie})).data.events.some(row=>row.action==='access.logoff'));await app.close();
});
await check('Expired sessions cannot read or append events',async()=>{
 const app=await boot({sessionTtlMs:50}),login=await app.login();await new Promise(resolve=>setTimeout(resolve,80));assert.equal((await app.request('/api/auth/session',{cookie:login.cookie})).data.authenticated,false);assert.equal((await app.request('/api/audit/events',{method:'POST',cookie:login.cookie,body:{events:[fixture('expired')]}})).status,401);await app.close();
});
await check('Audit schema exposes append-only writes and no event deletion API',async()=>{
 const app=await boot(),login=await app.login();assert.throws(()=>app.store.db.exec("UPDATE audit_events SET actor_name='changed'"),/cannot be updated/);assert.throws(()=>app.store.db.exec('DELETE FROM audit_events'),/cannot be deleted/);assert.equal((await app.request('/api/audit/events',{method:'DELETE',cookie:login.cookie})).status,405);await app.close();
});
await check('Served app enables SQLite mode while database, server files and traversal stay inaccessible',async()=>{
 const app=await boot();for(const path of ['/','/index.html','/preview.html']){const response=await app.request(path);assert.equal(response.status,200);assert(response.data.includes('window.ZOS_SERVER=Object.freeze({enabled:true})'));assert.equal(response.headers.get('x-content-type-options'),'nosniff');}
 for(const path of ['/data/audit.sqlite','/server/audit-store.mjs','/server/migrations/001-audit.sql','/.env','/package.json','/assets/brand/../../data/audit.sqlite','/assets/brand/%2e%2e%2f%2e%2e%2fdata%2faudit.sqlite'])assert.equal((await app.request(path)).status,404,path);
 assert.equal((await app.request('/assets/brand/overpass.woff2')).status,200);assert.equal((await app.request('/ALFRED-V3.md')).status,200);assert(!(await readFile(new URL('../preview.html',import.meta.url),'utf8')).includes('window.ZOS_SERVER=Object.freeze({enabled:true})'));await app.close();
});
} finally {for(const app of active)await app.close();await rm(scratch,{recursive:true,force:true});}
console.log(JSON.stringify({passed,failures},null,2));process.exitCode=failures.length?1:0;
