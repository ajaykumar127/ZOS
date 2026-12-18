import {JSDOM} from 'jsdom';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const root=new URL('../',import.meta.url),actorId='demo-ajay-kumar';
const hooks=`window.__walkthroughTest={
 snapshot:()=>structuredClone(state),view:()=>({...walkthroughView}),steps:()=>structuredClone(WALKTHROUGH_STEPS),
 login:()=>loginSubmit('ajaykumar','Admin01!'),logout:()=>loginLogout(),show:entry=>onboardingShow(entry),
 open:options=>walkthroughOpen(options),record:()=>auditEntries('all'),stored:()=>walkthroughStored(loginActor().id),
 key:id=>walkthroughKey(id),version:()=>WALKTHROUGH_VERSION,chrome:()=>loginRender()
};`;
let dom,w,d,passed=0;const failures=[];
function setup({bundle=false,authenticated=true,stored={},storageFailure=false,entry='landing',hash=''}={}){
 dom?.window.close();const markup=readFileSync(new URL(bundle?'preview.html':'dist/index.html',root),'utf8');
 dom=new JSDOM(markup,{url:'https://prototype.invalid/preview.html?entry='+entry+hash,runScripts:'outside-only'});w=dom.window;d=w.document;
 w.structuredClone=structuredClone;w.scrollTo=()=>{};w.requestAnimationFrame=fn=>{fn(0);return 1};w.cancelAnimationFrame=()=>{};
 w.URL.createObjectURL=()=> 'blob:walkthrough-test';w.URL.revokeObjectURL=()=>{};
 for(const [key,value]of Object.entries(stored))w.localStorage.setItem(key,value);
 if(authenticated)w.sessionStorage.setItem('zos-demo-session-v2','1');
 if(storageFailure){const get=w.Storage.prototype.getItem,set=w.Storage.prototype.setItem;w.Storage.prototype.getItem=function(key){if(key.startsWith('zos-walkthrough-'))throw new Error('Unavailable tour storage');return get.call(this,key)};w.Storage.prototype.setItem=function(key,value){if(key.startsWith('zos-walkthrough-'))throw new Error('Unavailable tour storage');return set.call(this,key,value)}}
 w.addEventListener('error',event=>failures.push(event.error?.stack||event.message));
 let source=[...d.scripts].map(script=>script.getAttribute('src')?readFileSync(new URL('dist/'+script.getAttribute('src'),root),'utf8'):script.textContent).join('\n');
 if(!bundle&&!source.includes('const WALKTHROUGH_VERSION='))source+='\n'+readFileSync(new URL('dist/walkthrough.js',root),'utf8');
 w.eval(source+hooks);
}
const api=()=>w.__walkthroughTest;
const el=selector=>{const result=d.querySelector(selector);assert(result,'Missing '+selector);return result};
const saved=()=>Object.fromEntries(Object.keys(w.localStorage).map(key=>[key,w.localStorage.getItem(key)]));
const businessStorage=()=>Object.fromEntries(Object.entries(saved()).filter(([key])=>key!=='zos-audit-v1'&&!key.startsWith('zos-walkthrough-')));
async function settle(){await Promise.resolve();await new Promise(resolve=>setTimeout(resolve,0));await Promise.resolve()}
async function click(selector){el(selector).click();await settle()}
async function until(predicate,label){const start=Date.now();while(!predicate()){if(Date.now()-start>1500)throw new Error('Timed out: '+label);await settle()}}
async function enter(){await click('.ob-entry-actions [data-onboarding-action="command"]')}
async function finishTour(){for(let index=api().view().index;index<7;index++)await click('[data-walkthrough-action="next"]');await click('[data-walkthrough-action="finish"]')}
function assertClosed(){assert.equal(api().view().open,false);assert(!d.querySelector('#walkthrough-card'));assert(!el('#overlay').classList.contains('walkthrough-overlay'));assert.equal(d.body.style.overflow,'')}
async function leaveAndEnter(){api().show('landing');await settle();await enter()}
function assertOpen(index=0){assert.equal(api().view().open,true);assert.equal(api().view().index,index);assert.equal(d.body.dataset.entry,'command');const modal=el('#overlay .walkthrough-modal');assert.equal(modal.getAttribute('role'),'dialog');assert.equal(modal.getAttribute('aria-modal'),'true');assert.equal(modal.getAttribute('aria-labelledby'),'modal-title');assert.equal(modal.getAttribute('aria-describedby'),'walkthrough-summary');assert(!el('#overlay').classList.contains('hidden'));assert.equal(d.querySelectorAll('#walkthrough-card').length,1);assert.equal(el('.wt-progress [aria-current="step"]').textContent.trim(),(index+1)+'. '+api().steps()[index].label);assert(el('.walkthrough-illustration title').textContent.length>15);assert.equal(el('.walkthrough-illustration').getAttribute('role'),'img');assert(el('[data-walkthrough-action="skip"]'));assert.equal(d.activeElement,el('#modal-title'));}
async function check(name,fn){if(process.env.CHECK_MATCH&&!name.includes(process.env.CHECK_MATCH))return;try{await fn();passed++;console.log('PASS '+name)}catch(error){failures.push(name+': '+error.stack);console.log('FAIL '+name+' — '+error.message)}}

await check('Source first authenticated deployed-agents entry opens the illustrated guide',async()=>{
 setup({authenticated:false});assert(!d.querySelector('#walkthrough-card'));await enter();assert(!d.querySelector('#walkthrough-card'));assert.equal(api().open(),false);api().login();await settle();assert(!d.querySelector('#walkthrough-card'));await enter();assertOpen();assert.equal(api().stored(),null);assert(el('.wt-note').textContent.includes('No live ERP'));assert(el('[data-walkthrough-action="back"]').disabled);
});
await check('Source skip persists per account and version while Guide remains a replay entry',async()=>{
 setup();await enter();await click('[data-walkthrough-action="skip"]');assert(!d.querySelector('#walkthrough-card'));assert.equal(api().stored().status,'skipped');const persisted=saved();setup({stored:persisted});await enter();assert(!d.querySelector('#walkthrough-card'));const guide=el('#help-button'),title=guide.title,markup=guide.innerHTML;await click('#help-button');assertOpen();assert.equal(el('#help-button'),guide);assert.equal(guide.title,title);assert.equal(guide.innerHTML,markup);assert(!d.querySelector('.guide-list'));
});
await check('Source eight steps cover the operating features without changing business state or navigation',async()=>{
 setup();await enter();const before=api().snapshot(),storage=businessStorage(),hash=w.location.hash,beforeIds=new Set(api().record().map(row=>row.id)),pictures=new Set(),content=[];assert.equal(api().steps().length,8);
 await click('[data-walkthrough-action="next"]');assertOpen(1);await click('[data-walkthrough-action="back"]');assertOpen(0);
 for(let index=0;index<8;index++){assertOpen(index);content.push(el('#walkthrough-card').textContent);pictures.add(el('.walkthrough-illustration').innerHTML);if(index<7)await click('[data-walkthrough-action="next"]')}
 assert.equal(pictures.size,8);const text=content.join(' ');for(const feature of ['Operating scope','V1 / V2','Agent fleet','Governance','Approvals','Model onboarding','Evals','Tokenomics','Efficiency','Deployments','On-prem runtimes','Agent Memory','Workflow decisions','Storage design','Trust Layer','EU AI Act','Audit trail','My activity','System architecture','Alfred foundations','Alfred V3'])assert(text.includes(feature),'Missing feature '+feature);
 assert.equal(el('[data-walkthrough-action="finish"]').textContent.trim(),'Start exploring');await click('[data-walkthrough-action="finish"]');assert(!d.querySelector('#walkthrough-card'));assert.notEqual(api().stored()?.status,'skipped');assert.deepEqual(api().snapshot(),before);assert.deepEqual(businessStorage(),storage);assert.equal(w.location.hash,hash);
 const observations=api().record().filter(row=>!beforeIds.has(row.id));assert(observations.length>=9);assert(observations.every(row=>row.action==='access.walkthrough'&&row.outcome==='nochange'&&row.changes.length===0&&row.actor.id===actorId&&/^walkthrough:[a-z]+(?::completed)?$/.test(row.target)));assert(!JSON.stringify(observations).includes('Admin01!'));
});
await check('Source completing the guide does not opt out of the next command entry',async()=>{
 setup();await enter();await finishTour();assertClosed();assert.notEqual(api().stored()?.status,'skipped');
 api().chrome();w.location.hash='fleet';w.dispatchEvent(new w.HashChangeEvent('hashchange'));await settle();assertClosed();
 await leaveAndEnter();assertOpen();const persisted=saved();setup({stored:persisted,entry:'command'});await settle();assertOpen();
});
await check('Source close button Escape and backdrop dismiss only the current visit',async()=>{
 for(const close of ['button','escape','backdrop']){setup();await enter();if(close==='button'){assert.equal(el('.wt-close').getAttribute('aria-label'),'Close walkthrough');await click('.wt-close')}else if(close==='escape'){d.activeElement.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));await settle()}else await click('#overlay');assertClosed();assert.notEqual(api().stored()?.status,'skipped');api().chrome();w.location.hash='fleet';w.dispatchEvent(new w.HashChangeEvent('hashchange'));await settle();assertClosed();await leaveAndEnter();assertOpen();}
});
await check('Source an explicit skip survives closing or completing a manual replay',async()=>{
 for(const finish of [false,true]){setup();await enter();await click('[data-walkthrough-action="skip"]');const preference=w.localStorage.getItem(api().key(actorId));assert.equal(api().stored().status,'skipped');await click('#help-button');assertOpen();if(finish)await finishTour();else await click('.wt-close');assertClosed();assert.equal(api().stored().status,'skipped');assert.equal(w.localStorage.getItem(api().key(actorId)),preference);await leaveAndEnter();assertClosed();const persisted=saved();setup({stored:persisted,entry:'command'});await settle();assertClosed();await click('#help-button');assertOpen();}
});
await check('Source ambiguous legacy dismissals and another account never suppress this guide',async()=>{
 setup();const key=api().key(actorId),version=api().version();for(const stored of [
  {['zos-walkthrough-v1:'+actorId]:JSON.stringify({version:1,userId:actorId,status:'skipped'})},
  {['zos-walkthrough-v1:'+actorId]:JSON.stringify({version:1,userId:actorId,status:'completed'})},
  {[api().key('another-user')]:JSON.stringify({version,userId:'another-user',status:'skipped'})},
  {[key]:JSON.stringify({version:version-1,userId:actorId,status:'skipped'})},
  {[key]:JSON.stringify({version,userId:'another-user',status:'skipped'})},
  {[key]:JSON.stringify({version,userId:actorId,status:'completed'})}
 ]){setup({stored,entry:'command'});await settle();assertOpen();}
});
await check('Source unavailable preference storage retains a quiet in-memory skip',async()=>{
 setup({storageFailure:true});await enter();await click('[data-walkthrough-action="skip"]');assert.equal(api().stored().status,'skipped');api().show('landing');await settle();await enter();assert(!d.querySelector('#walkthrough-card'));await click('#help-button');assertOpen();assert(!d.body.textContent.includes('Unavailable tour storage'));
});
await check('Source logoff clears the guide and stale actions cannot reopen it',async()=>{
 setup();await enter();const next=el('[data-walkthrough-action="next"]');api().logout();await settle();assert.equal(api().view().open,false);assert(!d.querySelector('#walkthrough-card'));assert.equal(d.body.dataset.auth,'signed-out');next.click();api().open();d.dispatchEvent(new w.CustomEvent('zos:auth-changed',{detail:{authenticated:false}}));await settle();assert(!d.querySelector('#walkthrough-card'));assert.equal(w.localStorage.getItem(api().key(actorId)),null);api().login();await settle();assert(!d.querySelector('#walkthrough-card'));await enter();assertOpen();d.dispatchEvent(new w.CustomEvent('zos:session-expired'));await settle();assert.equal(api().view().open,false);assert(!d.querySelector('#walkthrough-card'));
});
await check('Source restored command sessions and direct sign-in automatically open the guide',async()=>{
 setup({entry:'command'});await settle();assertOpen();await click('.wt-close');api().chrome();w.location.hash='fleet';w.dispatchEvent(new w.HashChangeEvent('hashchange'));await settle();assertClosed();
 setup({entry:'command',authenticated:false});await settle();assertClosed();await api().login();await settle();assertOpen();
});
await check('Source welcome and setup remain quiet until entering the command workspace',async()=>{
 setup();await settle();assertClosed();api().chrome();await settle();assertClosed();api().show('onboarding');await settle();assertClosed();api().show('command');await settle();assertOpen();await click('.wt-close');api().chrome();await settle();assertClosed();api().show('onboarding');await settle();api().show('command');await settle();assertOpen();
});
await check('Source immediate logout cancels an automatic guide queued by direct sign-in',async()=>{
 setup({entry:'command',authenticated:false});await settle();api().login();api().logout();await settle();assertClosed();assert.equal(d.body.dataset.auth,'signed-out');assert.notEqual(api().stored()?.status,'skipped');
});
await check('Source account history stays a utility page and the first real workspace entry opens the guide',async()=>{
 setup({entry:'command',hash:'#activity-history'});await settle();assertClosed();assert(el('#account-history-page'));await click('[data-account-action="back"]');await until(()=>!!d.querySelector('#walkthrough-card'),'guide after history return');assertOpen();
 setup();await click('#login-identity-welcome');assertClosed();assert(el('#account-history-page'));await click('[data-account-action="back"]');await until(()=>d.body.dataset.entry==='landing','return from history to welcome');assertClosed();await enter();assertOpen();
});
await check('Source a manual Guide click consumes a queued opening without resetting progress',async()=>{
 setup({entry:'command'});el('#help-button').click();assertOpen();el('[data-walkthrough-action="next"]').click();await settle();assertOpen(1);assert.equal(d.querySelectorAll('#walkthrough-card').length,1);
});
await check('Source an existing inspector is preserved until it closes before the guide opens',async()=>{
 setup({entry:'command',hash:'#fleet'});const before=api().snapshot();el('[data-agent]').click();await settle();assert(!d.querySelector('#walkthrough-card'));assert(el('#modal-title').textContent.includes('Agent passport'));assert.equal(api().view().open,false);await click('[data-action="close"]');assertOpen();assert.deepEqual(api().snapshot(),before);
});
await check('Standalone preview preserves automatic entry and explicit skip semantics',async()=>{
 setup({bundle:true,entry:'command'});await settle();for(let index=0;index<8;index++){assertOpen(index);if(index<7)await click('[data-walkthrough-action="next"]')}await click('[data-walkthrough-action="finish"]');assertClosed();assert.notEqual(api().stored()?.status,'skipped');await leaveAndEnter();assertOpen();await click('[data-walkthrough-action="skip"]');assert.equal(api().stored().status,'skipped');const persisted=saved();setup({bundle:true,stored:persisted,entry:'command'});await settle();assertClosed();await click('#help-button');assertOpen();
});
dom?.window.close();console.log(JSON.stringify({passed,failures},null,2));process.exitCode=failures.length?1:0;
