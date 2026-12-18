import {JSDOM} from 'jsdom';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {complianceFixtureSource} from './fixtures.mjs';

const root=new URL('../',import.meta.url);
const baseFiles=['app.js','model-platform.js','v2-runtime.js','agent-memory.js','operations.js','compliance-engine.js','compliance.js','architecture.js','memory-storage.js','onboarding.js','login.js'];
const base=baseFiles.map(f=>readFileSync(new URL('dist/'+f,root),'utf8')).join('\n');
const auditSource=['audit-trail.js','audit-ui.js'].map(f=>readFileSync(new URL('dist/'+f,root),'utf8')).join('\n');
const html=readFileSync(new URL('dist/index.html',root),'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'');
const hooks=`window.__auditTest={
 snapshot:()=>structuredClone(state),
 entries:scope=>structuredClone(auditEntries(scope)),
 status:()=>structuredClone(auditStatus()),
 export:scope=>structuredClone(auditExportData(scope)),
 flush:()=>auditFlush(),
 render:()=>render(),
 actor:()=>structuredClone(loginActor()),
 session:()=>loginAuditSessionId(),
 login:(u,p)=>loginSubmit(u,p),
 logout:()=>loginLogout(),
 show:mode=>onboardingShow(mode),
 onboardingField:(k,v)=>onboardingSetField(k,v),
 reset:()=>resetOperationsWorkspace()
};`;
let dom,w,d,exportedBlob,download,passed=0;
const failures=[];
function setup({reviewed=true,authenticated=true,stored=null,session=null,bundle=false,auditWriteFailure=false}={}){
 dom?.window.close();exportedBlob=null;download=null;
 const markup=bundle?readFileSync(new URL('preview.html',root),'utf8'):html;
 dom=new JSDOM(markup,{url:'https://prototype.invalid/preview.html?entry=command',runScripts:'outside-only'});w=dom.window;d=w.document;
 w.structuredClone=structuredClone;w.scrollTo=()=>{};
 w.requestAnimationFrame=fn=>{fn(0);return 1};w.cancelAnimationFrame=()=>{};
 w.Blob=class{constructor(parts,options){this.parts=parts;this.type=options.type}};
 w.URL.createObjectURL=blob=>{exportedBlob=blob;return 'blob:audit-test'};w.URL.revokeObjectURL=()=>{};
 w.HTMLAnchorElement.prototype.click=function(){download={href:this.href,filename:this.download}};
 w.addEventListener('error',event=>failures.push(event.error?.stack||event.message));
 if(stored)for(const [key,value]of Object.entries(stored))w.localStorage.setItem(key,value);
 if(session)for(const [key,value]of Object.entries(session))w.sessionStorage.setItem(key,value);
 if(authenticated)w.sessionStorage.setItem('zos-demo-session-v2','1');
 if(auditWriteFailure){const original=w.Storage.prototype.setItem;w.Storage.prototype.setItem=function(key,value){if(this===w.localStorage&&key==='zos-audit-v1')throw new w.DOMException('Audit storage unavailable','QuotaExceededError');return original.call(this,key,value)}}
 const js=bundle?[...d.querySelectorAll('script')].map(s=>s.textContent).join('\n'):base+complianceFixtureSource+(reviewed?'\nwindow.__seedReviewedCompliance();\n':'')+auditSource;
 w.eval(js+hooks);
}
const select=s=>{const el=d.querySelector(s);assert(el,'Missing '+s);return el};
const text=s=>select(s).textContent;
const snap=()=>w.__auditTest.snapshot();
const entries=(scope='all')=>w.__auditTest.entries(scope);
const changes=row=>row.changes||[];
const changed=(row,path,before,after)=>changes(row).some(c=>path.test(String(c.path||c.field))&&JSON.stringify(c.before)===JSON.stringify(before)&&JSON.stringify(c.after)===JSON.stringify(after));
const fresh=old=>entries().filter(e=>!old.has(e.id));
const baseline=()=>new Set(entries().map(e=>e.id));
const serialize=value=>JSON.stringify(value);
async function settle(){await Promise.resolve();w.__auditTest.flush();await Promise.resolve()}
async function click(s){select(s).click();await settle()}
async function change(s,value,event='change'){const el=select(s);el.value=String(value);el.dispatchEvent(new w.Event(event,{bubbles:true}));await settle()}
async function nav(page){w.location.hash=page;w.dispatchEvent(new w.HashChangeEvent('hashchange'));await settle()}
async function check(name,fn){if(process.env.CHECK_MATCH&&!name.includes(process.env.CHECK_MATCH))return;try{await fn();passed++;console.log('PASS '+name)}catch(error){failures.push(name+': '+error.stack);console.log('FAIL '+name+' — '+error.message)}}
function local(){return Object.fromEntries(Object.keys(w.localStorage).map(key=>[key,w.localStorage.getItem(key)]))}
function session(){return Object.fromEntries(Object.keys(w.sessionStorage).map(key=>[key,w.sessionStorage.getItem(key)]))}
function actorIsAjay(row){assert.equal(row.actor.name,'Ajay Kumar');assert(row.actor.id);assert(row.sessionId);assert(Number.isFinite(Date.parse(row.timestamp)));assert(row.id);assert(Number.isSafeInteger(row.sequence))}

await check('Existing sample events are never attributed to the newly authenticated operator',async()=>{
 setup();await settle();assert(snap().events.length>0);
 assert(entries().every(e=>e.actor?.name!=='Ajay Kumar'||!/^EVT-|^LAT-EVT-/.test(e.id)));
 const before=serialize(entries());for(const page of ['audit','overview','architecture','audit'])await nav(page);w.__auditTest.render();await settle();
 assert.equal(serialize(entries()),before,'Viewing existing data must not fabricate mutations');
});

await check('Policy and treasury changes record exact before and after with actor and session',async()=>{
 setup();await nav('governance');const initial=baseline();await click('[data-policy="redaction"]');
 assert.equal(snap().policy.redaction,false);const policy=fresh(initial).find(e=>changed(e,/redaction/,true,false));assert(policy,'Missing policy change');actorIsAjay(policy);
 await nav('tokenomics');const old=baseline();await change('#budget-slider',5100,'input');assert.equal(snap().budget,4000);await click('[data-action="save-budget"]');
 const budget=fresh(old).find(e=>changed(e,/budget|allocation|cap/,4000,5100));assert(budget,'Missing applied budget delta');actorIsAjay(budget);assert.equal(budget.sessionId,policy.sessionId);
 assert.equal(budget.scope.operations,'europe');assert(/applied|enforced/i.test(budget.outcome+' '+budget.enforcement));
});

await check('An individual agent pause records the affected identity and actual status transition',async()=>{
 setup();await nav('fleet');await click('[data-agent="talent"]');const old=baseline();await click('[data-toggle-agent="talent"]');
 assert.equal(snap().agents.find(a=>a.id==='talent').status,'paused');
 const row=fresh(old).find(e=>changed(e,/talent.*status|status.*talent/,'active','paused'));assert(row,'Missing named agent transition');actorIsAjay(row);
 assert(/talent|agent/i.test(serialize(row.target)+' '+serialize(row.changes)));
});

await check('A blocked legal action records the hold without inventing an enforced business change',async()=>{
 setup({reviewed:false});await click('[data-experience="v1"]');await nav('overview');await click('[data-review="payroll"]');const before=snap().approvals,old=baseline();await click('[data-decision="approve"]');
 assert.deepEqual(snap().approvals,before);const rows=fresh(old);assert(rows.some(e=>/blocked|held|review|denied/i.test(e.outcome+' '+e.enforcement)),'Missing legal hold');
 assert(!rows.some(e=>changes(e).some(c=>/approvals.*payroll/.test(c.path||c.field||'')&&c.after===null)),'Blocked approval must not be recorded as removed');
 assert(rows.some(e=>e.outcome==='blocked'&&e.reason.trim().length>0&&/payroll/.test(e.target)),'Legal hold must identify its subject and reason');
});

await check('Attaching reviewed legal evidence is an applied change even when its label mentions review',async()=>{
 setup();await nav('eu-ai-act');await click('[data-legal-evidence="monitoring"]');await click('[data-legal-withdraw="monitoring"]');
 assert.equal(snap().compliance.profiles.workspace.evidence.monitoring,false);
 await click('[data-legal-evidence="monitoring"]');await change('#legal-evidence-ref','AUDIT-REVIEW-001');await change('#legal-evidence-owner','Review owner');await click('#legal-evidence-reviewed');
 const old=baseline();await click('[data-legal-attach="monitoring"]');assert.equal(snap().compliance.profiles.workspace.evidence.monitoring,true);
 const row=fresh(old).find(e=>changed(e,/assessments\.workspace\.evidence\.monitoring/,false,true));assert(row,'Missing attached evidence delta');assert.equal(row.outcome,'applied');actorIsAjay(row);
 assert(!/held|pending|blocked/i.test(row.enforcement),'A successful evidence assertion must not be classified as a blocked action');
});

await check('Approved requests and retired model configurations retain their concrete affected identities',async()=>{
 setup();await click('[data-experience="v1"]');await nav('overview');await click('[data-review="payroll"]');let old=baseline();await click('[data-decision="approve"]');
 assert(!snap().approvals.some(a=>a.id==='payroll'));const approval=fresh(old).find(e=>changes(e).some(c=>/approval/i.test(c.path||c.field||''))&&/payroll/i.test(serialize(e)));assert(approval,'Missing scoped approval delta');actorIsAjay(approval);
 await nav('models');await click('[data-model-inspect="mdl-qwen"]');await click('[data-model-retire="mdl-qwen"]');old=baseline();await click('[data-confirm-model-retire="mdl-qwen"]');
 assert(snap().modelPlatform.models.find(m=>m.id==='mdl-qwen').retired);const retirement=fresh(old).find(e=>changes(e).some(c=>/mdl-qwen.*retired|retired.*mdl-qwen/.test(c.path||c.field||'')&&c.before!==true&&c.after===true));assert(retirement,'Missing model retirement delta');actorIsAjay(retirement);
});

await check('Disconnected pause is pending until observed runtime acknowledgment arrives',async()=>{
 setup();await nav('runtimes');await click('[data-runtime-id="rtm"]');const old=baseline();await click('[data-runtime-pause="rtm"]');
 let site=snap().v2.sites.find(s=>s.id==='rtm');assert.equal(site.observed,'running');assert.equal(site.localHold,true);
 const pending=fresh(old).find(e=>/pending/i.test(e.outcome+' '+e.enforcement));assert(pending,'Offline desired change needs pending status');assert(/rtm|Rotterdam/.test(serialize(pending)));
 const next=baseline();await click('[data-runtime-connect="rtm"]');site=snap().v2.sites.find(s=>s.id==='rtm');assert.equal(site.observed,'paused');
 const acknowledgment=fresh(next).find(e=>changed(e,/rtm.*observed|observed.*rtm/,'running','paused'));assert(acknowledgment,'Missing observed acknowledgment');assert(!/pending/i.test(acknowledgment.outcome+' '+acknowledgment.enforcement));
});

await check('An unrelated offline pause does not make an acknowledged online site pause pending',async()=>{
 setup();await nav('runtimes');await click('[data-runtime-id="rtm"]');await click('[data-runtime-pause="rtm"]');
 let offline=snap().v2.sites.find(s=>s.id==='rtm');assert.equal(offline.localHold,true);assert.equal(offline.observed,'running');
 await click('[data-action="close"]');await click('[data-runtime-id="fra"]');const old=baseline();await click('[data-runtime-pause="fra"]');
 const online=snap().v2.sites.find(s=>s.id==='fra');assert.equal(online.localHold,true);assert.equal(online.observed,'paused');
 const row=fresh(old).find(e=>changed(e,/fra.*observed|observed.*fra/,'running','paused'));assert(row,'Missing acknowledged online pause');assert.equal(row.outcome,'applied');assert(!/pending/i.test(row.enforcement));
 offline=snap().v2.sites.find(s=>s.id==='rtm');assert.equal(offline.observed,'running');assert.equal(offline.localHold,true);
});

await check('Memory source invalidation and guidance revocation retain explicit tenant-scoped changes',async()=>{
 setup();await nav('memory');await click('[data-memory-tab="queue"]');await change('#memory-source-kind','lateShift');let old=baseline();await click('[data-memory-action="stale-selected"]');
 assert.equal(snap().v2.memory.tenants.de.sources.lateShift.state,'stale');assert(fresh(old).some(e=>changed(e,/lateShift.*state|state.*lateShift/,'fresh','stale')));
 old=baseline();await click('[data-memory-action="revoke"][data-memory-id="mem-de-shift-1"]');
 assert.equal(snap().v2.memory.tenants.de.patterns.find(p=>p.id==='mem-de-shift-1').stage,'revoked');
 const row=fresh(old).find(e=>changed(e,/mem-de-shift-1.*stage|stage.*mem-de-shift-1/,'active','revoked'));assert(row);assert.equal(row.scope.operations,'europe');assert(/de/.test(serialize(row.scope)+' '+serialize(row.changes)));
});

await check('Storage and onboarding plans are audited without copying credential reference values',async()=>{
 setup();await nav('memory');await click('[data-memory-tab="storage"]');let old=baseline();await change('#memory-storage-authority','sqlserver');
 assert(fresh(old).some(e=>changed(e,/authority/,'postgres','sqlserver')),'Storage role selection must have a delta');
 w.__auditTest.show('onboarding');await settle();old=baseline();w.__auditTest.onboardingField('organization','Audit test organization');w.__auditTest.onboardingField('secretRef','vault/credential-value-must-not-enter-audit');await settle();
 assert(fresh(old).length>0,'A saved onboarding plan needs an audit entry');
 assert(!serialize(entries()).includes('vault/credential-value-must-not-enter-audit'));
 assert(!serialize(w.__auditTest.export('all')).includes('vault/credential-value-must-not-enter-audit'));
});

await check('Regional navigation creates no false changes and region-filtered trails stay isolated',async()=>{
 setup();await nav('governance');await click('[data-policy="redaction"]');const european=entries('europe').map(e=>e.id);const before=entries().length;
 await change('#operations-scope','latam');assert.equal(entries().length,before,'Region switch must reset comparison baseline');
 await nav('governance');await click('[data-policy="loops"]');const latin=entries('latam');assert(latin.some(e=>changed(e,/loops/,true,false)));
 assert(!latin.some(e=>european.includes(e.id)&&e.scope.operations==='europe'));
 const count=entries().length;await change('#operations-scope','europe');assert.equal(entries().length,count);assert.equal(snap().policy.redaction,false);
});

await check('Workspace reset is recorded while earlier audit entries survive the reset',async()=>{
 setup();await nav('governance');await click('[data-policy="redaction"]');const prior=entries().map(e=>e.id);await nav('audit');await click('[data-action="reset-demo"]');await click('[data-action="confirm-reset"]');
 assert.equal(snap().policy.redaction,true);assert(prior.every(id=>entries().some(e=>e.id===id)),'Reset deleted existing audit records');
 assert(entries().some(e=>/reset/i.test(e.action+' '+e.reason)),'Reset intent must be explicit');
});

await check('Audit IDs sequences timestamps and complete deltas survive reload without duplication',async()=>{
 setup();await nav('governance');await click('[data-policy="redaction"]');await click('[data-policy="loops"]');const expected=entries(),stored=local(),sessionData=session();
 setup({stored,session:sessionData,reviewed:false});await settle();assert.deepEqual(entries(),expected);
 assert.equal(new Set(entries().map(e=>e.id)).size,entries().length);assert.equal(new Set(entries().map(e=>e.sequence)).size,entries().length);
 for(const row of entries())actorIsAjay(row);
});

await check('Login failures remain anonymous and never retain typed usernames or passwords',async()=>{
 setup({authenticated:false,reviewed:false});w.__auditTest.login('Untrusted-login-name-DO-NOT-LOG','Wrong-secret-DO-NOT-LOG');await settle();
 const failure=entries().find(e=>e.action==='access.login');assert(failure);assert(!/Ajay Kumar/.test(serialize(failure.actor)));assert(/failed|blocked|denied/i.test(failure.outcome));
 assert(!serialize(entries()).includes('Untrusted-login-name-DO-NOT-LOG'));assert(!serialize(entries()).includes('Wrong-secret-DO-NOT-LOG'));
 w.__auditTest.login('ajaykumar','Admin01!');await settle();const login=entries().find(e=>e.action==='access.login'&&!/failed|blocked|denied/i.test(e.outcome));assert(login);actorIsAjay(login);
 assert(!serialize(entries()).includes('Admin01!'));
 w.__auditTest.logout();await settle();const logout=entries().find(e=>e.action==='access.logoff');assert(logout);actorIsAjay(logout);assert.equal(logout.sessionId,login.sessionId);assert.equal(d.body.dataset.auth,'signed-out');
});

await check('Audit exports retain scoped actor and change evidence without claiming durable server protection',async()=>{
 setup();await nav('governance');await click('[data-policy="redaction"]');const exported=w.__auditTest.export('europe');assert(Array.isArray(exported.entries));assert(exported.entries.length>0);
 assert(exported.entries.some(e=>changed(e,/redaction/,true,false)));assert(!serialize(exported).includes('Admin01!'));
 assert(/simulation|browser|local|prototype/i.test(serialize(exported)));
});

await check('Export requests record metadata without copying contents or claiming a completed delivery',async()=>{
 setup();
 async function verifyExport(selector,action,tenant=null){
  const before=serialize(snap()),old=baseline();exportedBlob=null;download=null;await click(selector);
  assert(exportedBlob&&download?.filename,'Export must prepare a browser download');assert.equal(serialize(snap()),before,'Export must not mutate the design state');
  const rows=fresh(old);assert.equal(rows.length,1,'An export request needs one audit entry');const row=rows[0];assert.equal(row.action,action);assert.equal(row.outcome,'nochange');assert.deepEqual(row.changes,[]);actorIsAjay(row);
  assert(/download\/delivery not acknowledged/i.test(row.enforcement));assert.equal(row.scope.tenant,tenant);assert(!/PROVISION_SCOPED_ERP_SECRET_LOCALLY|SUPPLY_APPROVED_CONTROL_PLANE_ENDPOINT|RuntimeDeploymentBlueprint/.test(serialize(row)),'Export payload must not be duplicated into the audit row');
 }
 await nav('tokenomics');await verifyExport('[data-action="export"]','evidence.export');
 await nav('eu-ai-act');await verifyExport('[data-legal-action="export"]','governance.export');
 await nav('memory');await click('[data-memory-tab="storage"]');await verifyExport('[data-memory-storage-action="export"]','memory.storage.export','de');
 await nav('runtimes');await click('[data-runtime-action="new"]');await change('#runtime-tenant','nl');await click('[data-runtime-action="prepare"]');
 await verifyExport('[data-runtime-export]','runtime.export','nl');
 const payload=JSON.parse(exportedBlob.parts.join(''));assert.equal(payload.kind,'RuntimeDeploymentBlueprint');assert.equal(payload.erp.credentialsReference,'PROVISION_SCOPED_ERP_SECRET_LOCALLY');
});

await check('Audit page filters records and exposes before-after evidence in its inspector',async()=>{
 setup();await nav('governance');await click('[data-policy="redaction"]');await nav('audit');
 assert.equal(select('#navigation [aria-current="page"]').getAttribute('href'),'#audit');const row=entries().find(e=>changed(e,/redaction/,true,false));assert(row);
 await click(`[data-audit-inspect="${row.id}"]`);assert(text('#overlay').includes('Ajay Kumar'));assert(select('.audit-change-table'));assert(/before/i.test(text('.audit-change-table')));assert(/after/i.test(text('.audit-change-table')));await click('[data-action="close"]');
 await change('#audit-search','nonexistent-audit-query','input');assert.equal(d.querySelectorAll('[data-audit-inspect]').length,0);
 await change('#audit-search','','input');await click('[data-audit-action="export"]');assert(exportedBlob);const data=JSON.parse(exportedBlob.parts.join(''));assert(Array.isArray(data.entries));assert(download.filename.endsWith('.json'));
 assert(entries().some(e=>e.action==='audit.export'));
});

await check('Recorded demo rows fall before 10 December while preserving original evidence',async()=>{
 setup();await nav('governance');await click('[data-policy="redaction"]');
 const template=entries().find(row=>changed(row,/redaction/,true,false));
 const dates=['2026-12-13T02:12:42Z',...Array.from({length:5},(_,index)=>'2026-12-13T02:2'+index+':00Z')];
 const records=dates.map((timestamp,index)=>({...template,id:'date-demo-'+index,timestamp,sequence:index+1}));
 setup({bundle:true,stored:{'zos-audit-v1':JSON.stringify({version:1,entries:records})}});
 await nav('audit');
 const recordedTime=id=>select('[data-audit-inspect="'+id+'"]').closest('tr').querySelector('time');
 assert.match(recordedTime(records[0].id).textContent,/05 Dec.*02:12:42/);
 const days=[...d.querySelectorAll('.audit-table time')].map(el=>el.dateTime.slice(0,10));
 assert(days.includes('2026-12-05')&&days.includes('2026-12-09'));
 assert(days.every(day=>day<'2026-12-10'));
 await click('[data-audit-inspect="'+records[0].id+'"]');
 assert.match(text('#overlay'),/05 Dec.*02:12:42/);
 assert(text('#overlay').includes(dates[0]));
 await click('[data-action="close"]');
 await change('#audit-to','2026-12-05');
 assert([...d.querySelectorAll('.audit-table time')].every(el=>el.dateTime.startsWith('2026-12-05')));
 await click('[data-audit-action="export"]');
 const exported=JSON.parse(exportedBlob.parts.join('')).entries.find(row=>row.id===records[0].id);
 assert.equal(exported.timestamp,dates[0]);
 assert.equal(exported.displayTimestamp,'2026-12-05T02:12:42.000Z');
 const ledger=JSON.parse(w.localStorage.getItem('zos-audit-v1'));
 assert.equal(ledger.entries.find(row=>row.id===records[0].id).timestamp,dates[0]);
});

await check('Sample audit dates filter and export without changing recorded timestamps',async()=>{
 setup();await nav('audit');
 const original=new Map(entries().map(row=>[row.id,row.timestamp]));
 await click('[data-audit-action="sample"]');
 const days=[...d.querySelectorAll('.audit-table time')].map(el=>el.dateTime.slice(0,10));
 assert.deepEqual([...new Set(days)],['2026-12-09','2026-12-08','2026-12-06','2026-12-05']);
 await change('#audit-to','2026-12-05');
 assert([...d.querySelectorAll('.audit-table time')].every(el=>el.dateTime.startsWith('2026-12-05')));
 await click('[data-audit-action="export"]');
 const data=JSON.parse(exportedBlob.parts.join(''));
 assert.equal(data.storage.storage,'sample');
 assert.equal(data.entries.length,1);
 assert(data.entries.every(row=>row.provenance==='sample'&&row.timestamp.startsWith('2026-12-05')));
 await click('[data-audit-action="recorded"]');
 assert(!d.querySelector('[data-audit-inspect^="SAMPLE-"]'));
 for(const row of entries())if(original.has(row.id))assert.equal(row.timestamp,original.get(row.id));
});

await check('Unavailable audit storage is reported instead of claiming the event is safely persisted',async()=>{
 setup({auditWriteFailure:true});await nav('governance');await click('[data-policy="redaction"]');
 assert(entries().some(e=>changed(e,/redaction/,true,false)),'Volatile observation should remain inspectable');
 const status=w.__auditTest.status();assert.equal(status.persistent,false);assert(status.error,'Missing persistence warning');
 assert.equal(w.localStorage.getItem('zos-audit-v1'),null);await nav('audit');assert(/persist|storage|unsaved|volatile/i.test(text('#main')));
});

await check('Standalone bundle captures a real change with the current account and displays the audit trail',async()=>{
 setup({bundle:true,reviewed:false});await nav('governance');await click('[data-policy="redaction"]');await nav('audit');
 const row=entries().find(e=>changed(e,/redaction/,true,false));assert(row);actorIsAjay(row);assert(text('#main').includes('Ajay Kumar'));
 assert.equal(select('#login-logout-command').textContent.trim(),'Log off');
});

dom?.window.close();console.log(JSON.stringify({passed,failures},null,2));process.exitCode=failures.length?1:0;
