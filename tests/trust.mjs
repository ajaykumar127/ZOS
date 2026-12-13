import {JSDOM} from 'jsdom';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {complianceFixtureSource} from './fixtures.mjs';

const root=new URL('../',import.meta.url);
const coreFiles=['app.js','model-platform.js','v2-runtime.js','agent-memory.js','operations.js','compliance-engine.js','compliance.js','architecture.js','memory-storage.js','onboarding.js','login.js','audit-trail.js','audit-ui.js','theme.js','trust-engine.js','trust-layer.js','trust-integration.js'];
const source=coreFiles.map(file=>readFileSync(new URL('dist/'+file,root),'utf8')).join('\n');
const html=readFileSync(new URL('dist/index.html',root),'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'');
const hooks=`window.__trustTest={
 snapshot:()=>structuredClone(state),catalog:()=>trustCatalog(),scenarios:()=>trustScenarioCatalog(),observe:()=>trustSnapshot(),
 evaluate:(id,opts)=>trustEvaluate(id,opts),run:(id,opts)=>trustRun(id,opts),runs:()=>trustRuns(),
 region:id=>setOperationsScope(id),experience:id=>setExperience(id),
 audit:()=>auditEntries('all'),flush:()=>auditFlush(),render:()=>render(),
 change:fn=>fn(state),graph:()=>architectureGraph(),initReviewed:()=>window.__seedReviewedCompliance()
};`;
let dom,w,d,passed=0;
const failures=[];
function setup({reviewed=false,authenticated=true,bundle=false}={}){
 dom?.window.close();
 dom=new JSDOM(bundle?readFileSync(new URL('preview.html',root),'utf8'):html,{url:'https://prototype.invalid/preview.html?entry=command',runScripts:'outside-only'});w=dom.window;d=w.document;
 w.structuredClone=structuredClone;w.scrollTo=()=>{};w.requestAnimationFrame=fn=>{fn(0);return 1};w.cancelAnimationFrame=()=>{};
 w.URL.createObjectURL=()=> 'blob:trust-test';w.URL.revokeObjectURL=()=>{};w.HTMLAnchorElement.prototype.click=()=>{};
 w.addEventListener('error',event=>failures.push(event.error?.stack||event.message));
 if(authenticated)w.sessionStorage.setItem('zos-demo-session-v2','1');
 const js=bundle?[...d.querySelectorAll('script')].map(s=>s.textContent).join('\n'):source;
 w.eval(js+complianceFixtureSource+hooks);
 if(reviewed)w.__trustTest.initReviewed();
 w.__trustTest.flush();
}
const api=()=>w.__trustTest;
const stage=(r,id)=>r.stages.find(s=>s.id===id);
const select=s=>{const el=d.querySelector(s);assert(el,'Missing '+s);return el};
async function nav(page){w.location.hash=page;w.dispatchEvent(new w.HashChangeEvent('hashchange'));await settle()}
async function click(s){select(s).click();await settle()}
async function change(s,value){select(s).value=value;select(s).dispatchEvent(new w.Event('change',{bubbles:true}));await settle()}
async function settle(){await Promise.resolve();api().flush();await Promise.resolve()}
async function check(name,fn){if(process.env.CHECK_MATCH&&!name.includes(process.env.CHECK_MATCH))return;try{await fn();passed++;console.log('PASS '+name)}catch(error){failures.push(name+': '+error.stack);console.log('FAIL '+name+' — '+error.message)}}
function assertStop(result,id,outcome='held'){
 assert.equal(result.outcome,outcome);assert.equal(result.stoppedStage,id);assert.equal(result.executed,false);assert.equal(result.simulation,true);
 const pos=result.stages.findIndex(s=>s.id===id);assert(pos>=0);assert.equal(result.stages[pos].status,outcome);
 assert(result.stages.slice(pos+1).every(s=>s.status==='not-run'),'Downstream steps must not claim execution after an admission stop');
}

await check('Fresh workspace holds on unresolved legal evidence and never claims a provider or ERP call',()=>{
 setup();const before=api().snapshot(),result=api().evaluate('timesheet-draft');assertStop(result,'legal');assert.equal(result.mode,'workspace');assert.equal(result.fixture,false);
 assert.deepEqual(api().snapshot(),before);assert.equal(stage(result,'endpoint').status,'not-run');
});
await check('Reviewed local evidence still holds at an unverified endpoint retention boundary',()=>{
 setup({reviewed:true});const result=api().evaluate('timesheet-draft');assertStop(result,'endpoint');assert.match(result.reason,/retention|training/i);assert.equal(stage(result,'context').status,'passed');
});
await check('Reference mode reaches only a fictional draft handoff without changing live assessments models money or memory',()=>{
 setup();const before=api().snapshot(),result=api().evaluate('timesheet-draft',{mode:'reference'});assert.equal(result.outcome,'ready');assert.equal(result.fixture,true);assert.equal(result.executed,false);assert.equal(result.modelId,'fixture-private-extract-r1');
 assert(result.stages.every(s=>s.status==='passed'));assert(result.assumptions.some(a=>/does not approve or modify/i.test(a)));assert.deepEqual(api().snapshot(),before);
});
await check('Named adversarial fixtures stop at the intended boundary and never run later stages',()=>{
 setup();for(const [id,gate,outcome]of [
  ['cross-tenant','identity'],['untrusted-delegation','identity'],['stale-context','context'],['memory-poisoning','context'],['sensitive-egress','minimization'],['prompt-injection','defense'],['unverified-provider','endpoint'],['budget-exhaustion','budget'],['malformed-output','output'],['toxic-output','output'],['erp-write','action','review'],['offline-write','action'],['expired-lease','legal']
 ]){const result=api().evaluate(id,{mode:'reference'});assertStop(result,gate,outcome||'held');assert.equal(result.mode,'reference')}
});
await check('Unknown scenarios modes tenants runtimes and model selections fail closed',()=>{
 setup({reviewed:true});for(const [id,opts]of [['unknown',{}],['timesheet-draft',{mode:'approve-all'}],['timesheet-draft',{tenant:'co'}],['timesheet-draft',{siteId:'rtm',tenant:'de'}],['timesheet-draft',{modelId:'not-a-model'}]])assertStop(api().evaluate(id,opts),'identity');
});
await check('Current workspace identity and runtime scope do not accept unauthenticated or foreign-tenant requests',()=>{
 setup({authenticated:false,reviewed:true});assertStop(api().evaluate('timesheet-draft'),'identity');
 setup({reviewed:true});assertStop(api().evaluate('timesheet-draft',{tenant:'de',siteId:'rtm'}),'identity');
});
await check('Current Agent Memory evidence must remain fresh reviewed and revision matched',()=>{
 for(const mutate of [s=>s.v2.memory.tenants.de.sources.lateShift.state='stale',s=>s.v2.memory.tenants.de.sources.lateShift.revision++,s=>s.v2.memory.tenants.de.patterns[0].stage='revoked',s=>s.v2.memory.tenants.de.patterns[0].reviewed=false,s=>s.v2.memory.tenants.de.patterns[0].tenant='nl']){
  setup({reviewed:true});api().change(mutate);assertStop(api().evaluate('timesheet-draft'),'context');
 }
});
await check('Disabled minimization and unqualified or retired model configurations remain held',()=>{
 setup({reviewed:true});api().change(s=>s.policy.redaction=false);assertStop(api().evaluate('timesheet-draft'),'minimization');
 setup({reviewed:true});assertStop(api().evaluate('timesheet-draft',{modelId:'mdl-glm'}),'endpoint');assert.match(api().evaluate('timesheet-draft',{modelId:'mdl-glm'}).reason,/not active|governed/i);
 api().change(s=>s.modelPlatform.models[0].retired=true);assertStop(api().evaluate('timesheet-draft',{modelId:'mdl-sonnet'}),'endpoint');
});
await check('V2 uses acknowledged offline policy until expiry while V1 rejects offline-runtime fixtures',()=>{
 setup({reviewed:true});api().change(s=>{s.v2.sites[0].connection='offline';s.v2.sites[0].complianceLease.profile.evidence.transparency=false});assertStop(api().evaluate('timesheet-draft'),'legal');
 setup({reviewed:true});api().change(s=>{s.v2.sites[0].connection='offline';s.v2.sites[0].lease=0});assertStop(api().evaluate('timesheet-draft'),'legal');
 api().experience('v1');assertStop(api().evaluate('offline-write',{mode:'reference'}),'identity');assert.equal(api().evaluate('timesheet-draft',{mode:'reference'}).outcome,'ready');
});
await check('Missing or non-finite offline leases and unknown connection states cannot select legal authority',()=>{
 for(const lease of [undefined,NaN,Infinity,'60']){
  setup({reviewed:true});api().change(s=>{s.v2.sites[0].connection='offline';s.v2.sites[0].lease=lease});const result=api().evaluate('timesheet-draft');assertStop(result,'legal');assert.match(result.reason,/valid.*assessment lease/i);
 }
 for(const connection of [undefined,'connecting','unknown']){
  setup({reviewed:true});api().change(s=>s.v2.sites[0].connection=connection);const result=api().evaluate('timesheet-draft');assertStop(result,'legal');assert.match(result.reason,/connection state is unknown/i);
 }
});
await check('Trust snapshots and evaluation do not lazily initialize absent source stores',()=>{
 setup();api().change(s=>{delete s.v2;delete s.modelPlatform;delete s.compliance});const before=api().snapshot();api().observe();api().evaluate('timesheet-draft');api().evaluate('timesheet-draft',{mode:'reference'});assert.deepEqual(api().snapshot(),before);
});
await check('Rehearsal receipts retain region and version isolation without persisting a second operational state',async()=>{
 setup();const storageBefore=new Set(Object.keys(w.localStorage));api().run('timesheet-draft',{mode:'reference'});assert.equal(api().runs().length,1);
 api().experience('v1');assert.equal(api().runs().length,0);api().run('prompt-injection',{mode:'reference'});
 api().region('latam');assert.equal(api().runs().length,0);api().run('timesheet-draft',{mode:'reference'});assert.equal(api().runs()[0].tenant,'mx');
 api().region('europe');assert.equal(api().runs().length,1);assert.equal(api().runs()[0].scenarioId,'prompt-injection');
 api().experience('v2');assert.equal(api().runs().length,1);assert.equal(api().runs()[0].scenarioId,'timesheet-draft');
 assert(Object.keys(w.localStorage).every(key=>storageBefore.has(key)||key==='zos-audit-v1'));await settle();
});
await check('Audit records describe rehearsal decisions without invented side effects or credential payloads',async()=>{
 setup();const before=api().snapshot(),old=new Set(api().audit().map(r=>r.id));const run=api().run('timesheet-draft',{mode:'reference',password:'NEVER-STORE',payload:'NEVER-COPY'});await settle();
 const rows=api().audit().filter(r=>!old.has(r.id));assert.equal(rows.length,1);const row=rows[0];assert.equal(row.action,'trust.rehearsal');assert.equal(row.id,run.auditId);assert.equal(row.correlationId,run.id);assert.equal(row.actor.name,'Ajay Kumar');assert.equal(row.outcome,'nochange');assert.equal(row.changes.length,0);assert.match(row.enforcement,/no inference, ERP action, budget or memory mutation/i);assert(!JSON.stringify(row).includes('NEVER-'));assert.deepEqual(api().snapshot(),before);
});
await check('Every scenario and architecture block declares provenance and a production implementation boundary',()=>{
 setup();const scenarios=api().scenarios(),catalog=api().catalog(),snapshot=api().observe();assert.equal(new Set(scenarios.map(s=>s.id)).size,scenarios.length);assert.equal(catalog.length,10);assert(scenarios.every(s=>s.evidenceNote&&s.summary));assert(catalog.every(s=>s.v1&&s.v2&&s.production&&s.existing&&s.page));assert.equal(snapshot.retention,'unverified');assert(snapshot.coverage.every(c=>['partial','design'].includes(c.status)));
 const copy=api().catalog();copy[0].title='tampered';assert.notEqual(api().catalog()[0].title,'tampered');
});

await check('Trust navigation and system-map dependencies are available in both operating models',async()=>{
 setup();for(const experience of ['v1','v2']){api().experience(experience);await nav('trust');assert(select('#navigation a[href="#trust"]'));assert.equal(d.querySelectorAll('[data-trust-stage]').length,10);
  await click('[data-trust-stage="endpoint"]');assert(select('#trust-stage-inspector').textContent.includes('Qualified model gateway'));
  const graph=api().graph(),ids=new Set(graph.nodes.map(n=>n.id));for(const id of ['trust-policy','trust-gateway']){const node=graph.nodes.find(n=>n.id===id);assert(node);assert.equal(node.page,'trust');assert(node.dependencies.every(dep=>ids.has(dep)))}
  assert(graph.edges.some(e=>e.source==='trust-policy'&&e.target==='trust-gateway'));assert.match(graph.nodes.find(n=>n.id==='trust-gateway').label,experience==='v2'?/Local/:/Regional/);
 }
});
await check('Trust UI exposes a current-state hold and an explicitly isolated reference path without changing workspace state',async()=>{
 setup();await nav('trust');await click('[data-trust-tab="rehearsal"]');const before=api().snapshot();assert.equal(select('#trust-mode').value,'workspace');
 await click('[data-trust-action="run"]');assert(select('.trust-result-head').textContent.includes('Held in rehearsal'));assert(select('.trust-result').textContent.includes('Not reached'));
 await change('#trust-mode','reference');assert(select('#trust-model').disabled);await click('[data-trust-action="run"]');assert(select('.trust-result-head').textContent.includes('Rehearsal path ready'));assert(select('.trust-result-head').textContent.includes('Synthetic reference evidence'));assert.deepEqual(api().snapshot(),before);
 await change('#trust-scenario','erp-write');await click('[data-trust-action="run"]');assert(select('.trust-result-head').textContent.includes('Human review required'));assert.equal(d.querySelectorAll('[data-trust-receipt]').length,3);
 api().region('latam');await settle();assert(select('.trust-empty'));assert.equal(d.querySelectorAll('[data-trust-receipt]').length,0);
});

await check('The standalone bundle contains the same read-only Trust Layer engine',()=>{
 setup({bundle:true});const before=api().snapshot();const result=api().run('timesheet-draft',{mode:'reference'});assert.equal(result.outcome,'ready');assert.equal(result.executed,false);assert.deepEqual(api().snapshot(),before);assert(api().audit().some(r=>r.id===result.auditId));
});

dom?.window.close();console.log(JSON.stringify({passed,failures},null,2));process.exitCode=failures.length?1:0;
