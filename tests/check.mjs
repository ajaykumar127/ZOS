import { JSDOM } from 'jsdom';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { seedReviewedCompliance, complianceFixtureSource } from './fixtures.mjs';

const root = new URL('../dist/', import.meta.url);
const source = ['app.js','model-platform.js','v2-runtime.js','agent-memory.js','operations.js','compliance-engine.js','compliance.js','architecture.js'].map(f=>readFileSync(new URL(f, root),'utf8')).join('\n');
const html = readFileSync(new URL('index.html', root),'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'');
const failures=[];let count=0;
function setup(persisted){
 const dom=new JSDOM(html,{url:'https://prototype.invalid/',runScripts:'outside-only'});
 const w=dom.window;w.structuredClone=structuredClone;w.scrollTo=()=>{};w.URL.createObjectURL=()=> 'blob:test';w.URL.revokeObjectURL=()=>{};
 w.addEventListener('error',e=>failures.push(e.error?.stack||e.message));
 if(persisted)w.localStorage.setItem('zvoove-aos-v1',persisted);
 w.sessionStorage.setItem('zos-demo-session-v1','1');w.eval(source+complianceFixtureSource);seedReviewedCompliance(w);w.document.querySelector('button[data-experience=v1]')?.click();return dom;
}
let dom=setup(),w=dom.window,d=w.document;
const click=(s)=>{const el=d.querySelector(s);assert(el,'Missing '+s);el.click();};
const text=(s)=>{const el=d.querySelector(s);assert(el,'Missing '+s);return el.textContent;};
const nav=(page)=>{w.location.hash=page;w.dispatchEvent(new w.HashChangeEvent('hashchange'));};
const input=(s,value,event='input')=>{const el=d.querySelector(s);assert(el,'Missing '+s);el.value=value;el.dispatchEvent(new w.Event(event,{bubbles:true}));};
const snapshot=()=>JSON.parse(w.localStorage.getItem('zvoove-aos-v1'));
const check=(name,fn)=>{try{fn();count++;console.log('PASS '+name)}catch(e){console.log('FAIL '+name+' — '+e.message);failures.push(name+': '+e.stack)}};

check('seven sections render with heading and active navigation',()=>{
 for(const section of ['overview','fleet','governance','tokenomics','efficiency','deployments','audit']){nav(section);assert(d.querySelector('main h1'));assert.equal(d.querySelector('[aria-current=page]').getAttribute('href'),'#'+section)}
});
check('agent pause persists and resume restores execution',()=>{
 nav('fleet');click('[data-agent=talent]');assert(text('#modal-title').includes('Agent passport'));click('[data-toggle-agent=talent]');assert.equal(snapshot().agents.find(a=>a.id==='talent').status,'paused');click('[data-agent=talent]');click('[data-toggle-agent=talent]');assert.equal(snapshot().agents.find(a=>a.id==='talent').status,'active');
});
check('fleet pause blocks individual resume and preserves prior individual pause',()=>{
 click('[data-agent=talent]');click('[data-toggle-agent=talent]');click('[data-action=pause-fleet]');click('[data-action=confirm-pause]');assert(snapshot().fleetPaused);click('[data-agent=shift]');assert(d.querySelector('[data-toggle-agent=shift]').disabled);click('[data-action=close]');click('[data-action=pause-fleet]');click('[data-action=confirm-pause]');assert(!snapshot().fleetPaused);assert.equal(snapshot().agents.find(a=>a.id==='talent').status,'paused');click('[data-agent=talent]');click('[data-toggle-agent=talent]');
});
check('search and region filter use actual roster',()=>{
 input('#fleet-search','Payroll');assert.equal(d.querySelectorAll('tbody tr[data-agent]').length,1);assert(text('tbody').includes('Payroll validator'));input('#fleet-search','');input('#region-filter','Netherlands','change');assert.equal(d.querySelectorAll('tbody tr[data-agent]').length,2);input('#region-filter','all','change');
});
check('approve and reject remove requests and preserve bounded decisions in ledger',()=>{
 nav('overview');click('[data-review=payroll]');click('[data-decision=approve]');assert.equal(snapshot().approvals.length,1);assert.equal(snapshot().events[0].decision,'Approved');click('[data-review=shift]');click('[data-decision=reject]');assert.equal(snapshot().approvals.length,0);assert.equal(snapshot().events[0].decision,'Rejected');assert(text('main').includes('All caught up.'));
});
check('all policy scenarios emit expected decisions',()=>{
 nav('governance');for(const [scenario,decision] of [['shortlist','Allowed'],['payroll','Blocked'],['tenant','Blocked'],['shift','Approval required'],['budget','Blocked'],['loop','Blocked']]){input('#scenario',scenario,'change');click('[data-action=simulate-policy]');assert(text('#simulation-result').includes(decision));assert.equal(snapshot().events[0].decision,decision)}
 click('[data-policy=loops]');assert.equal(d.querySelector('[data-policy=loops]').getAttribute('aria-checked'),'false');input('#scenario','loop','change');click('[data-action=simulate-policy]');assert(text('#simulation-result').includes('Allowed by sandbox policy'));
});
check('budget preview is unsaved until apply, routing and exact remaining funds persist',()=>{
 nav('tokenomics');const previous=snapshot().budget;input('#budget-slider','5000');assert.equal(snapshot().budget,previous);assert(text('#budget-preview').includes('€3,236'));input('#routing','economy','change');assert.equal(snapshot().routing,'balanced');click('[data-action=save-budget]');assert.equal(snapshot().budget,5000);assert.equal(snapshot().routing,'economy');assert(text('main').includes('€3,236'));
});
check('default and edited efficiency use all review and rework costs',()=>{
 nav('efficiency');assert.equal(text('#capacity-hours'),'150.4h');assert.equal(text('#effort-value'),'80.7');assert.equal(text('#cpo-value'),'€0.127');assert.equal(text('#allin-value'),'€2,364');input('#baseline','1.0');input('#review-minutes','2400');input('#rework-minutes','600');assert.equal(text('#capacity-hours'),'260.7h');assert.equal(text('#allin-value'),'€2,644');assert.equal(text('#cpo-value'),'€0.142');input('#review-minutes','50000');assert(Number(text('#effort-value'))<0);click('[data-action=reset-assumptions]');assert.equal(text('#capacity-hours'),'150.4h');
});
check('create staged release, block duplicate, promote sequentially, rollback',()=>{
 nav('deployments');click('[data-action=deploy]');input('#deploy-version','v-test');click('[data-action=confirm-deploy]');assert.equal(snapshot().deployments[0].stage,0);const id=snapshot().deployments[0].id;click('[data-action=deploy]');input('#deploy-version','v-test');click('[data-action=confirm-deploy]');assert(text('#toast').includes('already'));assert.equal(snapshot().deployments.length,2);click('[data-action=close]');for(let stage=1;stage<=3;stage++){click(`[data-promote="${id}"]`);click(`[data-confirm-promote="${id}"]`);assert.equal(snapshot().deployments[0].stage,stage)}assert(!d.querySelector(`[data-promote="${id}"]`));click(`[data-rollback="${id}"]`);assert(snapshot().deployments[0].rolledBack);
});
check('fleet pause disables release promotion',()=>{
 nav('overview');click('[data-action=pause-fleet]');click('[data-action=confirm-pause]');nav('deployments');assert(d.querySelector('[data-promote=onboarding-v21]').disabled);nav('overview');click('[data-action=pause-fleet]');click('[data-action=confirm-pause]');
});
check('evidence events survive a fresh document session',()=>{
 const saved=w.localStorage.getItem('zvoove-aos-v1');const previous=snapshot();dom.window.close();dom=setup(saved);w=dom.window;d=w.document;nav('audit');assert.equal(d.querySelectorAll('.audit-item').length,previous.events.length);assert.equal(snapshot().budget,5000);assert.equal(snapshot().routing,'economy');assert.equal(snapshot().deployments[0].rolledBack,true);
});
check('reset restores seed state and clears user changes',()=>{
 click('[data-action=reset-demo]');click('[data-action=confirm-reset]');assert.equal(snapshot().events.length,4);assert.equal(snapshot().budget,4000);assert.equal(snapshot().approvals.length,2);assert.equal(snapshot().deployments.length,1);seedReviewedCompliance(w);click('button[data-experience=v1]');
});
check('overview reflects edited efficiency assumptions',()=>{
 nav('efficiency');input('#baseline','1.0');input('#review-minutes','2400');input('#rework-minutes','600');nav('overview');const metric=[...d.querySelectorAll('.metric')].find(el=>el.textContent.includes('Capacity returned'));assert(metric.textContent.includes('260.7'));assert(metric.textContent.includes('83.9%'));nav('efficiency');click('[data-action=reset-assumptions]');
});
check('payroll approval scope exists in its passport',()=>{
 nav('overview');click('[data-agent=payroll]');assert(text('.scope-chips').includes(snapshot().approvals.find(q=>q.id==='payroll').scope));click('[data-action=close]');
});
check('all three failing release scenarios block promotion and record reason',()=>{
 nav('deployments');for(const [scenario,reason] of [['cost','Cost per outcome exceeds'],['quality','Acceptance is below'],['policy','Critical policy violations']]){
  click('[data-action=deploy]');input('#deploy-version','v-fail-'+scenario);input('#deploy-evaluation',scenario,'change');click('[data-action=confirm-deploy]');const release=snapshot().deployments[0];assert.equal(release.stage,0);click(`[data-promote="${release.id}"]`);assert(text('#modal-title').includes('needs more work'));assert(text('.modal').includes(reason));assert(!d.querySelector('[data-confirm-promote]'));assert.equal(snapshot().deployments[0].stage,0);assert.equal(snapshot().events[0].decision,'Blocked');click('[data-action=close]');
 }
});
check('Space on fleet row opens agent passport',()=>{
 nav('fleet');const row=d.querySelector('tr[data-agent=talent]');row.focus();row.dispatchEvent(new w.KeyboardEvent('keydown',{key:' ',bubbles:true,cancelable:true}));assert(text('#modal-title').includes('Agent passport'));click('[data-action=close]');
});
dom.window.close();
console.log(JSON.stringify({passed:count,failures},null,2));
process.exitCode=failures.length?1:0;
