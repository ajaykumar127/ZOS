import { JSDOM } from 'jsdom';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const root = new URL('../', import.meta.url);
const files = ['app.js','model-platform.js','v2-runtime.js','agent-memory.js','operations.js','compliance-engine.js','compliance.js','architecture.js','memory-storage.js','onboarding.js'];
const source = files.map(file => readFileSync(new URL('dist/' + file, root), 'utf8')).join('\n');
const html = readFileSync(new URL('dist/index.html', root), 'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
const hooks = `window.__onboardingTest = {
 snapshot: () => structuredClone(state),
 draft: () => structuredClone(onboardingDraft()),
 validate: step => structuredClone(onboardingValidate(step)),
 launch: () => onboardingLaunch(),
 pause: () => { state.fleetPaused = true; save(); },
 gate: id => structuredClone(complianceGate('release', complianceSubjectForAgent(id))),
 profile: id => structuredClone(complianceProfile(complianceSubjectForAgent(id))),
 setField: (name, value) => onboardingSetField(name, value),
 tamper: fields => Object.assign(onboardingDraft(), fields),
 next: () => onboardingNext(),
 evaluate: scenario => onboardingRunEvaluation(scenario),
 evaluationKey: () => onboardingEvaluationKey(),
 evaluationPlan: () => structuredClone(onboardingEvaluationPlan()),
 evaluationAudit: () => ({draft:auditDraftFields(),state:auditFields()}),
 showPromotion: id => showPromotion(id),
 qualifyCandidateForTest: id => {
   const deployment = state.deployments.find(item => item.id === id);
   const profile = complianceProfile(deployment.complianceSubject);
   profile.nexus = 'eu'; profile.purpose = 'administrative'; profile.role = 'both';
   profile.profiling = false; profile.exceptionClaim = false; profile.publicService = false;
   profile.basis = complianceProfileBasis(profile);
   profile.evidence = Object.fromEntries(Object.keys(COMPLIANCE_EVIDENCE).map(key => [key, true]));
   save(); render();
   return structuredClone(complianceGate('release', deployment.complianceSubject));
 }
};`;
let dom, w, d, passed = 0;
const failures = [];
function setup({saved = null, onboarding = null, bundle = false, audit = false, url = 'https://prototype.invalid/preview.html'} = {}) {
  dom?.window.close();
  bundle=bundle&&!process.env.ONBOARDING_SOURCE_ONLY;
  const markup = bundle ? readFileSync(new URL('preview.html', root), 'utf8') : html;
  dom = new JSDOM(markup, { url, runScripts:'outside-only' });
  w = dom.window; d = w.document;
  w.structuredClone = structuredClone; w.scrollTo = () => {};
  w.URL.createObjectURL = () => 'blob:test'; w.URL.revokeObjectURL = () => {};
  w.HTMLAnchorElement.prototype.click = function () {};
  w.requestAnimationFrame = callback => { callback(0); return 1; };
  w.cancelAnimationFrame = () => {};
  w.addEventListener('error', event => failures.push(event.error?.stack || event.message));
  if (saved) w.localStorage.setItem('zvoove-aos-v1', JSON.stringify(saved));
  if (onboarding) w.localStorage.setItem('zos-onboarding-v1', onboarding);
  const js = bundle ? [...d.querySelectorAll('script')].map(script => script.textContent).join('\n') : source;
  w.sessionStorage.setItem('zos-demo-session-v2','1');w.eval(js + (audit&&!bundle?'\n'+readFileSync(new URL('dist/audit-trail.js',root),'utf8'):'') + hooks);
}
const snapshot = () => w.__onboardingTest.snapshot();
const draft = () => w.__onboardingTest.draft();
const select = selector => { const element = d.querySelector(selector); assert(element, 'Missing ' + selector); return element; };
const text = selector => select(selector).textContent;
const click = selector => select(selector).click();
const action = name => click(`[data-onboarding-action="${name}"]`);
function field(name, value) {
  let input = select(`[data-onboarding-field="${name}"]`);
  if(input.type === 'radio') input=[...d.querySelectorAll(`[data-onboarding-field="${name}"]`)].find(item=>item.value===String(value))||input;
  if (input.type === 'checkbox') input.checked = !!value;
  else if(input.type === 'radio') input.checked = true;
  else input.value = String(value);
  input.dispatchEvent(new w.Event('change', { bubbles:true }));
}
function nav(page) { w.location.hash = page; w.dispatchEvent(new w.HashChangeEvent('hashchange')); }
function stage(index) { click(`[data-onboarding-step="${index}"]`); }
function check(name, fn) {
  if (process.env.CHECK_MATCH && !name.includes(process.env.CHECK_MATCH)) return;
  try { fn(); passed++; console.log('PASS ' + name); }
  catch (error) { failures.push(name + ': ' + error.stack); console.log('FAIL ' + name + ' — ' + error.message); }
}
function organization(scope='europe', tenant='de') {
  action('start'); field('scope',scope); field('tenant',tenant);
  field('organization','Acme workforce'); field('owner','ERP platform owner'); action('next');
  assert.equal(draft().step,1);
}
function connection(connector='soap') {
  field('erpName','Legacy staffing ERP'); field('connector',connector);
  if (connector !== 'manual') field('secretRef','demo/erp/read-only');
  field('freshness',30); action('check-connector'); action('next');
  assert.equal(draft().step,2);
}
function workflow(template='invoice') {
  field('template',template); field('agentName','First invoice assistant'); field('acceptedOutcome','Reviewer accepts a sourced exception list for one invoice'); action('next');
  assert.equal(draft().step,3);
}
function safeguards() {
  field('reviewer','Finance control owner');
  field('legalNexus','eu'); field('legalRole','deployer'); field('assessmentRef','demo/intake-r1');
  for (const name of ['controlReview','dataReview','aiReview','classificationReview']) field(name,true);
  action('next'); assert.equal(draft().step,4);
}
function runtime(mode='v1') {
  field('mode',mode); field('model',mode==='v2'?'private':'bedrock');
  field('memory',mode==='v2'?'private':'core'); field('budget',100);
  field('workloadIdentityRef','agents/invoice-review'); field('initiatorPolicy','user');
  action('next'); assert.equal(draft().step,5);
}
function evaluationPlan(){
  for(const [key,value]of Object.entries({evaluationOwner:'Workflow evaluation owner',evaluationPackRef:'evals/'+draft().template+'/v1',evaluationMinAcceptance:95,evaluationMaxCost:.5,evaluationMaxLatency:15}))if(draft()[key]==='')field(key,value);
}
function evaluation(scenario='reference'){
  const input=select('#ob-evaluation-scenario');input.value=scenario;input.dispatchEvent(new w.Event('change',{bubbles:true}));action('evaluate');
}
function rehearsal(scenario='pass') {
  if(!draft().measurementOwner) field('measurementOwner','Customer value owner');
  evaluationPlan();
  const input=select('#ob-scenario'); input.value=scenario;
  input.dispatchEvent(new w.Event('change',{bubbles:true}));
  action('rehearse'); evaluation();
}
function review({scope='europe',tenant='de',connector='soap',mode='v1'}={}) {
  organization(scope,tenant); connection(connector); workflow(); safeguards(); runtime(mode);
  rehearsal(); action('next'); assert.equal(draft().step,6);
}
function savedDrafts() { return w.localStorage.getItem('zos-onboarding-v1'); }
function assertCommandHidden(hidden) {
  for (const selector of ['.sidebar','.app-shell']) {
    const element=select(selector); assert.equal(element.hidden,hidden);
    assert.equal(!!element.inert,hidden);
  }
}

check('Welcome shows both requested choices before exposing the command center',()=>{
  setup({url:'https://prototype.invalid/preview.html#memory'});
  assert.equal(d.body.dataset.entry,'landing'); assertCommandHidden(true);
  assert(/Getting Started/.test(text('[data-onboarding-action="start"]')));
  assert(/Click Here/i.test(text('[data-onboarding-action="start"]')));
  assert(/Agents Already Deployed/.test(text('[data-onboarding-action="command"]')));
  assert(/Click here/i.test(text('[data-onboarding-action="command"]')));
  assert(!select('#onboarding-root').hidden);
  nav('deployments'); assert.equal(d.body.dataset.entry,'landing'); assertCommandHidden(true);
});

check('Existing deployments entry restores the requested page and V1/V2 menus',()=>{
  setup({url:'https://prototype.invalid/preview.html#architecture'});
  action('command'); assert.equal(d.body.dataset.entry,'command'); assertCommandHidden(false);
  assert.equal(w.location.hash,'#architecture');
  assert.equal(select('[aria-current="page"]').getAttribute('href'),'#architecture');
  click('[data-experience="v1"]'); assert.equal(snapshot().experience,'v1');
  click('[data-experience="v2"]'); assert.equal(snapshot().experience,'v2');
  assert(select('#navigation a[href="#memory"]'));
  const saved=snapshot(); setup({saved,url:'https://prototype.invalid/preview.html#fleet'});
  assert.equal(d.body.dataset.entry,'landing'); assertCommandHidden(true);
  action('command'); assert.equal(w.location.hash,'#fleet'); assertCommandHidden(false);
});

check('An explicit command entry link supports existing workspace deep links',()=>{
  setup({bundle:true,url:'https://prototype.invalid/preview.html?entry=command#memory'});
  assert.equal(d.body.dataset.entry,'command'); assertCommandHidden(false);
  assert(select('[data-memory-tab="storage"]'));
  assert(select('[data-onboarding-action="home"]'));
  action('home'); assert.equal(d.body.dataset.entry,'landing'); assertCommandHidden(true);
});

check('Missing organization details and forward-step clicks cannot bypass onboarding',()=>{
  setup(); action('start'); assert.equal(d.body.dataset.entry,'onboarding'); assertCommandHidden(true);
  assert.equal(draft().step,0); action('next'); assert.equal(draft().step,0);
  assert(w.__onboardingTest.validate(0).length>0);
  stage(6); assert.equal(draft().step,0);
  const before=snapshot().deployments.length; w.__onboardingTest.launch();
  assert.equal(snapshot().deployments.length,before); assert(!draft().launchId);
});

check('SOAP onboarding uses a read-only fixture and needs no MCP server',()=>{
  setup(); organization(); field('erpName','Legacy staffing ERP'); field('connector','soap');
  field('secretRef','demo/erp/read-only'); field('freshness',30);
  action('next'); assert.equal(draft().step,1); assert(!draft().connectorCheck);
  assert(/MCP/.test(text('#onboarding-root')));
  action('check-connector'); assert(draft().connectorCheck);
  assert(/fixture|synthetic|simulat/i.test(text('#onboarding-root')));
  assert(!d.querySelector('#onboarding-root input[type="password"]'));
  action('next'); assert.equal(draft().step,2);
});

check('Manual export can onboard without credentials and retains freshness requirements',()=>{
  setup(); organization(); connection('manual');
  assert.equal(draft().connector,'manual'); assert(!draft().secretRef);
  stage(1); field('freshness',0); action('next'); assert.equal(draft().step,1);
  assert(w.__onboardingTest.validate(1).length>0);
});

check('Rehearsal authentication stale-source and schema failures hold launch',()=>{
  for(const scenario of ['auth','stale','schema']) {
    setup(); organization(); connection(); workflow(); safeguards(); runtime();
    const count=snapshot().deployments.length; rehearsal(scenario);
    assert.equal(draft().rehearsal.passed,false); action('next'); assert.equal(draft().step,5);
    w.__onboardingTest.launch(); assert.equal(snapshot().deployments.length,count);
    rehearsal(); assert.equal(draft().rehearsal.passed,true); action('next'); assert.equal(draft().step,6);
  }
});

check('Changing ERP configuration invalidates completed downstream checks and launch',()=>{
  setup(); review(); const before=snapshot().deployments.length;
  stage(1); field('erpName','A different ERP schema');
  assert(!draft().connectorCheck); assert(!draft().rehearsal);
  assert(!draft().completed.includes(5));
  w.__onboardingTest.launch(); assert.equal(snapshot().deployments.length,before);
  stage(6); assert.notEqual(draft().step,6);
});

check('Changing model or runtime invalidates the rehearsal without altering legal evidence',()=>{
  setup(); review(); const before=w.__onboardingTest.profile('invoice');
  stage(4); field('model','fireworks');
  assert(!draft().rehearsal); assert(!draft().completed.includes(5));
  const count=snapshot().deployments.length; w.__onboardingTest.launch();
  assert.equal(snapshot().deployments.length,count); assert.deepEqual(w.__onboardingTest.profile('invoice'),before);
});

check('Unresolved territorial applicability holds onboarding intake and cannot create a deployment',()=>{
  setup(); review(); const count=snapshot().deployments.length;
  stage(3); field('legalNexus','unknown');
  assert(w.__onboardingTest.validate(3).length>0);
  action('next'); assert.equal(draft().step,3);
  w.__onboardingTest.launch(); assert.equal(snapshot().deployments.length,count); assert(!draft().launchId);
});

check('Organization drafts are isolated by region and tenant and survive reload',()=>{
  setup(); action('start'); field('organization','Germany workspace'); field('owner','DE owner');
  field('tenant','nl'); assert.notEqual(draft().organization,'Germany workspace');
  field('organization','Netherlands workspace'); field('owner','NL owner');
  field('scope','latam'); assert.equal(draft().scope,'latam');
  assert.deepEqual([...select('#ob-tenant').options].map(x=>x.value),['mx','co']);
  field('organization','Mexico workspace'); field('owner','MX owner');
  field('tenant','co'); field('organization','Colombia workspace');
  field('scope','europe'); field('tenant','de'); assert.equal(draft().organization,'Germany workspace');
  field('tenant','nl'); assert.equal(draft().organization,'Netherlands workspace');
  const saved=snapshot(),onboarding=savedDrafts(); setup({saved,onboarding,bundle:true});
  assert.equal(d.body.dataset.entry,'landing'); action('start');
  assert.equal(draft().organization,'Netherlands workspace');
  field('scope','latam'); field('tenant','co'); assert.equal(draft().organization,'Colombia workspace');
});

check('Completed onboarding creates one sandbox deployment while actual legal holds remain',()=>{
  setup(); review(); const prior=snapshot(); const profile=w.__onboardingTest.profile('invoice');
  assert.equal(w.__onboardingTest.gate('invoice').allowed,false);
  action('launch'); const after=snapshot(),id=draft().launchId;
  assert(id); assert.equal(after.deployments.length,prior.deployments.length+1);
  const deployment=after.deployments.find(x=>x.id===id); assert(deployment);
  assert.equal(deployment.stage,0); assert.equal(deployment.agent,'Invoice reconciler');
  assert.equal(deployment.onboarding.agentName,'First invoice assistant');
  assert.equal(after.agents.length,prior.agents.length);
  assert.deepEqual(w.__onboardingTest.profile('invoice'),profile);
  assert.equal(w.__onboardingTest.gate('invoice').allowed,false);
  w.__onboardingTest.launch(); assert.equal(snapshot().deployments.length,after.deployments.length);
  assert(/sandbox|simulation/i.test(text('#onboarding-root')));
  action('deployments'); assert.equal(d.body.dataset.entry,'command'); assertCommandHidden(false);
  assert.equal(w.location.hash,'#deployments'); assert(text('#main').includes('First invoice assistant'));
});

check('A Latin American V2 plan registers in its selected workspace and tenant',()=>{
  setup(); const europeanCount=snapshot().deployments.length;
  review({scope:'latam',tenant:'co',connector:'sftp',mode:'v2'}); action('launch');
  const state=snapshot(),deployment=state.deployments.find(x=>x.id===draft().launchId);
  assert.equal(state.operations.active,'latam'); assert.equal(state.experience,'v2');
  assert.equal(deployment.onboarding.tenant,'co'); assert.equal(deployment.onboarding.scope,'latam');
  assert.equal(deployment.stage,0); assert.equal(state.operations.workspaces.europe.deployments.length,europeanCount);
  assert.equal(w.__onboardingTest.gate('latam-invoice').allowed,false);
});

check('A paused target fleet blocks launch even if every rehearsal step passed',()=>{
  setup(); review(); const count=snapshot().deployments.length;
  w.__onboardingTest.pause(); w.__onboardingTest.launch();
  assert.equal(snapshot().deployments.length,count); assert(!draft().launchId);
  assert(/paused/i.test(text('#onboarding-errors')));
});

check('Forged steps and unknown connector template or model identifiers fail function validation',()=>{
  setup(); action('start'); const count=snapshot().deployments.length;
  w.__onboardingTest.tamper({step:5,completed:[0,1,2,3,4]});
  w.__onboardingTest.next(); w.__onboardingTest.launch();
  assert.equal(snapshot().deployments.length,count); assert(!draft().launchId);
  for(const [name,index] of [['productPath',0],['connector',1],['template',2],['model',4],['initiatorPolicy',4],['baselineStatus',5]]) {
    setup(); review(); const before=snapshot().deployments.length;
    w.__onboardingTest.tamper({[name]:'unregistered-provider',step:6,completed:[0,1,2,3,4,5]});
    assert(w.__onboardingTest.validate(index).length>0,`Unknown ${name} must be rejected`);
    w.__onboardingTest.launch(); assert.equal(snapshot().deployments.length,before);
  }
});

check('Organization and ERP labels render as text rather than executable markup',()=>{
  setup(); organization(); stage(0);
  field('organization','<img id="organization-probe" src="x">'); action('next');
  connection(); stage(1); field('erpName','<img id="erp-probe" src="x">');
  action('check-connector'); action('next'); workflow(); safeguards(); runtime(); rehearsal(); action('next');
  assert.equal(draft().step,6);
  assert(!d.querySelector('#organization-probe')); assert(!d.querySelector('#erp-probe'));
  assert(text('#onboarding-root').includes('<img'));
});

check('An unevaluated candidate cannot promote even after its legal release gate is satisfied',()=>{
  setup(); review(); action('launch'); const id=draft().launchId;
  const record=snapshot().deployments.find(item=>item.id===id);
  assert.equal(record.evaluationPending,true); assert(record.complianceSubject);
  assert.equal(w.__onboardingTest.qualifyCandidateForTest(id).allowed,true);
  action('deployments');
  w.__onboardingTest.showPromotion(id);
  assert(!d.querySelector(`[data-confirm-promote="${id}"]`));
  const forged=d.createElement('button'); forged.dataset.confirmPromote=id;
  d.body.append(forged); forged.click(); forged.remove();
  assert.equal(snapshot().deployments.find(item=>item.id===id).stage,0);
});

check('A persisted rehearsal resumes behind the welcome screen and remains sandbox-only',()=>{
  setup(); review({connector:'database',mode:'v2'});
  const saved=snapshot(),onboarding=savedDrafts();
  setup({saved,onboarding,bundle:true}); assert.equal(d.body.dataset.entry,'landing'); assertCommandHidden(true);
  action('start'); assert.equal(draft().step,6); assert(draft().rehearsal.passed);
  action('launch'); const id=draft().launchId; assert(id);
  const savedAgain=snapshot(),onboardingAgain=savedDrafts();
  setup({saved:savedAgain,onboarding:onboardingAgain,bundle:true}); action('start');
  const count=snapshot().deployments.length; w.__onboardingTest.launch();
  assert.equal(snapshot().deployments.length,count); assert.equal(draft().launchId,id);
});

check('Headless Delphi requires a bounded operation and a changed contract invalidates preparation',()=>{
  setup(); organization(); field('erpName','L1 · test installation'); field('connector','delphi');
  field('secretRef','l1/read-only'); action('check-connector');
  assert(!draft().connectorCheck); assert(/operation contract/i.test(text('#onboarding-errors')));
  field('operationRef','l1/read-starter/v1'); action('check-connector'); assert(draft().connectorCheck);
  action('next'); workflow(); safeguards(); runtime(); rehearsal(); action('next');
  assert.equal(draft().step,6); stage(1); field('operationRef','l1/read-starter/v2');
  assert.equal(draft().connectorCheck,null); assert.equal(draft().rehearsal,null);
  assert.deepEqual(draft().completed,[0]); assert.equal(draft().classificationReview,false);
  w.__onboardingTest.launch(); assert(!draft().launchId);
});

check('Adapter startup timeout holds a Delphi rehearsal and launch preserves its operation boundary',()=>{
  setup(); organization(); field('erpName','L1 · test installation'); field('connector','delphi');
  field('secretRef','l1/read-only'); field('operationRef','l1/read-starter/v1');
  action('check-connector'); action('next'); workflow(); safeguards(); runtime('v2');
  rehearsal('startup'); assert.equal(draft().rehearsal.passed,false);
  assert.equal(draft().rehearsal.checks[0][1],false); action('next'); assert.equal(draft().step,5);
  rehearsal(); action('next'); assert(text('.ob-review-grid').includes('l1/read-starter/v1')); action('launch');
  const deployment=snapshot().deployments.find(x=>x.id===draft().launchId);
  assert.equal(deployment.onboarding.operationContract,'l1/read-starter/v1');
  assert.equal(deployment.onboarding.readDraftOnly,true); assert.equal(deployment.onboarding.productionConnected,false);
});

check('Alfred discovery starts with a bounded onboarding outcome and cannot grant rollout',()=>{
  setup(); action('start'); field('productPath','alfred');
  assert.equal(draft().template,'onboarding'); assert.equal(draft().owner,'');
  assert.equal(draft().measurementOwner,''); assert.equal(draft().acceptedOutcome,'');
  assert.equal(draft().installationProfile,''); assert.equal(draft().baselineStatus,'unmeasured');
  assert(/full front-to-back ERP/.test(text('#onboarding-root')));
  assert(/development and co-creation/.test(text('#onboarding-root')));
  assert(/0 active customers/.test(text('#onboarding-root')));
  field('organization','Alfred co-creation workspace'); field('owner','Product setup owner'); action('next');
  field('connector','rest'); field('secretRef','alfred/read-only'); action('check-connector'); action('next');
  assert.equal(draft().template,'onboarding'); assert(/Alfred integration scope unconfirmed/.test(text('#onboarding-root')));
  field('agentName','Alfred starter review'); field('acceptedOutcome','Reviewer accepts a sourced and complete starter checklist'); action('next');
  safeguards(); runtime(); rehearsal(); action('next');
  assert(/full ERP in development/.test(text('.ob-review-grid'))); action('launch');
  const record=snapshot().deployments.find(x=>x.id===draft().launchId);
  assert.equal(record.agent,'Onboarding concierge'); assert.equal(record.stage,0);
  assert.equal(record.onboarding.productPath,'alfred'); assert.equal(record.onboarding.productReadiness,'reported-development');
  assert.equal(record.onboarding.productionConnected,false); assert.equal(record.evaluationPending,true);
  assert.equal(record.onboarding.baselineStatus,'unmeasured'); assert.equal(record.onboarding.baselineRef,null);
  assert.equal(w.__onboardingTest.qualifyCandidateForTest(record.id).allowed,true);
  action('deployments'); w.__onboardingTest.showPromotion(record.id);
  assert(!d.querySelector(`[data-confirm-promote="${record.id}"]`));
});

check('An accepted outcome is required and changing it invalidates review and rehearsal',()=>{
  setup(); organization(); connection(); field('agentName','Starter draft'); action('next');
  assert.equal(draft().step,2); assert(/accepted outcome/.test(text('#onboarding-errors')));
  workflow(); safeguards(); runtime(); rehearsal(); action('next');
  stage(2); field('acceptedOutcome','A reviewer accepts one corrected and source-linked checklist');
  assert.equal(draft().rehearsal,null); assert.equal(draft().classificationReview,false);
  assert.deepEqual(draft().completed,[0,1]); w.__onboardingTest.launch(); assert(!draft().launchId);
});

check('Installation discovery stays unverified and changes invalidate the connection contract',()=>{
  setup(); review(); stage(1); select('#ob-installationProfile').closest('details').open=true;
  field('installationProfile','Hosted SQL Server; tenant database separation; evidence ops/install-v1');
  assert.equal(draft().connectorCheck,null); assert.equal(draft().rehearsal,null);
  assert.equal(draft().classificationReview,false); assert(/remain unverified/.test(text('#onboarding-root')));
  assert.equal(select('#ob-installationProfile').closest('details').open,true);
  action('check-connector'); assert(draft().connectorCheck);
  const before=draft().connectorCheck; field('installationProfile','Unknown hosting; tenant isolation still to verify');
  assert.equal(draft().connectorCheck,null); action('check-connector'); assert.notEqual(draft().connectorCheck,before);
});

check('Workload identity and actual initiation are required without accepting credential-like values',()=>{
  setup(); organization(); connection(); workflow(); safeguards(); action('next');
  assert.equal(draft().step,4); assert(/workload identity/.test(text('#onboarding-errors')));
  field('workloadIdentityRef','sk-synthetic-credential-example'); field('initiatorPolicy','system'); action('next');
  assert.equal(draft().step,4); assert(/nonsecret/.test(text('#onboarding-errors')));
  field('workloadIdentityRef','agents/background-starter'); action('next'); assert.equal(draft().step,5);
  assert.equal(draft().initiatorPolicy,'system'); assert.equal(draft().rehearsal,null);
  action('rehearse'); assert.equal(draft().rehearsal,null); assert(/measurement/.test(text('#onboarding-errors')));
});

check('Value proof allows an unmeasured sandbox baseline but requires an owner and evidence for reported baselines',()=>{
  setup(); organization(); connection(); workflow(); safeguards(); runtime();
  action('rehearse'); assert.equal(draft().rehearsal,null);
  field('measurementOwner','Customer outcome owner'); field('baselineStatus','reported'); action('rehearse');
  assert.equal(draft().rehearsal,null); assert(/baseline evidence reference/.test(text('#onboarding-errors')));
  field('baselineRef','value/invoice-baseline-v1'); rehearsal(); assert.equal(draft().rehearsal.passed,true);
  field('measurementOwner','New outcome owner'); assert.equal(draft().rehearsal,null);
  rehearsal(); action('next'); assert(text('.ob-review-grid').includes('value/invoice-baseline-v1'));
  action('launch'); const record=snapshot().deployments.find(x=>x.id===draft().launchId);
  assert.equal(record.onboarding.measurementOwner,'New outcome owner'); assert.equal(record.onboarding.baselineStatus,'reported');
  assert.equal(record.onboarding.baselineRef,'value/invoice-baseline-v1');
  assert(!Object.hasOwn(record.onboarding,'roi')); assert.equal(record.evaluationPending,true);
});

check('Discovery fields persist in the bundle and remain isolated by tenant',()=>{
  setup(); action('start'); field('productPath','alfred'); field('organization','Alfred discovery'); field('owner','Product owner'); action('next');
  field('installationProfile','Unknown region; diagram supplied, installation not verified');
  const saved=snapshot(),onboarding=savedDrafts(); setup({saved,onboarding,bundle:true}); action('start');
  assert.equal(draft().productPath,'alfred'); assert.equal(draft().template,'onboarding');
  assert.equal(select('#ob-installationProfile').value,'Unknown region; diagram supplied, installation not verified');
  stage(0); field('tenant','nl'); assert.equal(draft().productPath,'existing'); assert.equal(draft().installationProfile,'');
  field('tenant','de'); assert.equal(draft().productPath,'alfred'); assert(draft().installationProfile.includes('Unknown region'));
});

check('Older saved drafts gain explicit unknown discovery fields and cannot reuse readiness',()=>{
  setup(); review(); const saved=snapshot(),store=JSON.parse(savedDrafts());
  const old=store.drafts[store.active];
  for(const field of ['productPath','installationProfile','acceptedOutcome','workloadIdentityRef','initiatorPolicy','measurementOwner','baselineStatus','baselineRef'])delete old[field];
  setup({saved,onboarding:JSON.stringify(store)}); action('start');
  assert.equal(draft().productPath,'existing'); assert.equal(draft().installationProfile,'');
  assert.equal(draft().baselineStatus,'unmeasured'); assert.equal(draft().measurementOwner,'');
  const before=snapshot().deployments.length; w.__onboardingTest.launch();
  assert.equal(snapshot().deployments.length,before); assert(!draft().launchId);
  assert(w.__onboardingTest.validate(6).some(error=>error.includes('accepted outcome')));
});


check('An evaluation plan and workload pass are required separately from connector rehearsal',()=>{
  setup();organization();connection();workflow();safeguards();runtime();field('measurementOwner','Value owner');
  action('rehearse');assert.equal(draft().rehearsal.passed,true);assert.equal(draft().evaluation,null);
  action('evaluate');assert.equal(draft().evaluation,null);assert(/evaluation owner|versioned test-pack/.test(text('#onboarding-errors')));
  action('next');assert.equal(draft().step,5);const before=snapshot().deployments.length;w.__onboardingTest.launch();assert.equal(snapshot().deployments.length,before);
  evaluationPlan();action('evaluate');assert.equal(draft().evaluation.passed,true);assert.equal(draft().rehearsal,null);
  action('next');assert.equal(draft().step,5);action('rehearse');action('next');assert.equal(draft().step,6);
});

check('Quality safety cost latency and ERP-contract fixtures show reasons and hold sandbox launch',()=>{
  for(const scenario of ['quality','safety','cost','latency','contract']){
    setup();organization();connection();workflow();safeguards();runtime();rehearsal();evaluation(scenario);
    const result=draft().evaluation;assert.equal(result.passed,false);assert.equal(result.simulation,true);assert(result.checks.some(check=>!check.passed&&check.reason));
    assert(/Synthetic evaluation held/.test(text('#ob-evaluation-result-title')));assert(text('.ob-evaluation-result').includes('Target'));
    action('next');assert.equal(draft().step,5);const count=snapshot().deployments.length;w.__onboardingTest.launch();assert.equal(snapshot().deployments.length,count);
    evaluation();action('next');assert.equal(draft().step,6);
  }
});

check('Reference fixture values are evaluated against entered targets rather than always passing',()=>{
  setup();organization();connection();workflow();safeguards();runtime();rehearsal();
  field('evaluationMaxCost',.05);evaluation();assert.equal(draft().evaluation.passed,false);assert.equal(draft().evaluation.metrics.costPerAcceptedOutcome,.12);assert.equal(draft().evaluation.checks.find(c=>c.id==='cost').passed,false);
  field('evaluationMaxCost',.5);field('evaluationMaxLatency',5);evaluation();assert.equal(draft().evaluation.passed,false);assert.equal(draft().evaluation.metrics.p95Seconds,6.4);
  field('evaluationMaxLatency',15);field('evaluationMinAcceptance',85);evaluation('quality');assert.equal(draft().evaluation.passed,false);
  field('evaluationMinAcceptance',75);evaluation('quality');assert.equal(draft().evaluation.passed,true);assert.equal(draft().evaluation.metrics.acceptancePercent,80);
  evaluation('safety');assert.equal(draft().evaluation.passed,false);assert.equal(draft().evaluation.checks.find(c=>c.id==='safety').target,'0 violations');
});

check('Evaluation references and numeric targets reject secrets missing versions and invalid limits',()=>{
  setup();organization();connection();workflow();safeguards();runtime();rehearsal();
  for(const [key,value]of [['evaluationPackRef','https://example.com/tests/v1'],['evaluationPackRef','sk-example-secret-v1'],['evaluationPackRef','evals/invoice'],['evaluationMinAcceptance',0],['evaluationMinAcceptance',101],['evaluationMaxCost',0],['evaluationMaxCost',101],['evaluationMaxLatency',0],['evaluationMaxLatency',3601]]){
    const previous=draft()[key];field(key,value);action('evaluate');assert.equal(draft().evaluation,null, key+' '+value);assert(w.__onboardingTest.validate(5).length>0);field(key,previous);
  }
});

check('Evaluation plan model and ERP edits reject replayed prior results',()=>{
  for(const [key,value]of [['evaluationOwner','Another evaluation owner'],['evaluationPackRef','evals/invoice/v2'],['evaluationMaxCost',.3],['model','fireworks'],['erpName','Updated ERP']]){
    setup();review();const prior=draft().evaluation,oldKey=w.__onboardingTest.evaluationKey();w.__onboardingTest.setField(key,value);
    assert.equal(draft().evaluation,null);assert.equal(draft().rehearsal,null);assert.notEqual(w.__onboardingTest.evaluationKey(),oldKey);
    w.__onboardingTest.tamper({evaluation:prior,completed:[0,1,2,3,4,5],step:6});assert(w.__onboardingTest.validate(5).some(error=>error.includes('workload evaluation')));
    const count=snapshot().deployments.length;w.__onboardingTest.launch();assert.equal(snapshot().deployments.length,count);
  }
});

check('Legacy completed or launched drafts cannot inherit evaluation readiness',()=>{
  setup();review();action('launch');const saved=snapshot(),store=JSON.parse(savedDrafts()),old=store.drafts[store.active],revision=old.revision;
  delete old.evaluationSchema;delete old.evaluationOwner;old.evaluation={passed:true};
  setup({saved,onboarding:JSON.stringify(store)});action('start');assert.equal(draft().step,5);assert.equal(draft().launchId,null);assert.equal(draft().evaluation,null);assert.equal(draft().rehearsal,null);assert(draft().revision>revision);assert(!draft().completed.includes(5));
  const count=snapshot().deployments.length;w.__onboardingTest.launch();assert.equal(snapshot().deployments.length,count);assert.equal(draft().evaluationOwner,'');
});

check('Alfred and legacy connector handoffs carry proposed plans and synthetic evidence without production metrics',()=>{
  setup();action('start');field('productPath','alfred');field('organization','Alfred evaluation');field('owner','Product owner');action('next');connection('soap');workflow('onboarding');safeguards();runtime();rehearsal();
  assert(text('#onboarding-root').includes('For Alfred'));assert(text('#onboarding-root').includes('SOAP fault'));
  assert.equal(w.__onboardingTest.evaluationPlan().acceptedOutcome,draft().acceptedOutcome);assert.equal(draft().evaluation.metrics.p95Seconds,6.4);
  action('next');assert(text('.ob-review-grid').includes('evals/onboarding/v1'));action('launch');const candidate=snapshot().deployments.find(x=>x.id===draft().launchId);
  assert.equal(candidate.evaluationPending,true);assert.equal(candidate.onboarding.evaluationEvidence.productionQualified,false);assert.equal(candidate.onboarding.evaluationEvidence.simulation,true);assert.equal(candidate.onboarding.evaluationPlan.maximumSafetyViolations,0);assert.equal(candidate.acceptance,0);assert.equal(candidate.cpo,0);
  assert.equal(candidate.onboarding.evaluationEvidence.configurationKey,draft().evaluation.configurationKey);assert.equal(candidate.onboarding.evaluationPlan.testPackReference,'evals/onboarding/v1');
});

check('Delphi evaluation exposes separate synthetic cold and warm latency at its operation boundary',()=>{
  setup();organization();field('erpName','L1 evaluation');field('connector','delphi');field('secretRef','l1/read-only');field('operationRef','l1/read-starter/v1');action('check-connector');action('next');workflow();safeguards();runtime('v2');rehearsal();
  assert.equal(draft().evaluation.metrics.coldStartSeconds,8.4);assert.equal(draft().evaluation.metrics.warmSeconds,3.2);assert(text('.ob-evaluation-result').includes('8.4s cold / 3.2s warm'));
  assert.equal(w.__onboardingTest.evaluationPlan().operationContract,'l1/read-starter/v1');evaluation('contract');assert.equal(draft().evaluation.passed,false);
});

check('Audit projections include selected evaluation metadata and exclude raw fixture contents',()=>{
  setup({audit:true});review();const result=draft().evaluation;w.__onboardingTest.tamper({evaluation:{...result,rawFixtureData:'PRIVATE-FIXTURE-CONTENT',modelPrompt:'PRIVATE-PROMPT-CONTENT'}});
  const projected=w.__onboardingTest.evaluationAudit().draft,prefix='onboarding.europe:de.';
  assert.equal(projected['europe:de'].fields[prefix+'evaluationOwner'],'Workflow evaluation owner');assert.equal(projected['europe:de'].fields[prefix+'evaluationOutcome'],'synthetic-pass');assert.equal(projected['europe:de'].fields[prefix+'evaluationConfiguration'],result.configurationKey);
  action('launch');const id=draft().launchId,fields=w.__onboardingTest.evaluationAudit().state;assert.equal(fields['deployments.'+id+'.setup.evaluationPlan.testPackReference'],'evals/invoice/v1');assert.equal(fields['deployments.'+id+'.setup.evaluationEvidence.productionQualified'],false);
  assert(!JSON.stringify([projected,fields]).includes('PRIVATE-'));
});

check('Evaluation plans and receipts persist while tenant switching keeps them isolated',()=>{
  setup();review();const before=draft(),saved=snapshot(),onboarding=savedDrafts();setup({saved,onboarding,bundle:true});action('start');assert.equal(draft().evaluationOwner,before.evaluationOwner);assert.deepEqual(draft().evaluation,before.evaluation);
  stage(0);field('tenant','nl');assert.equal(draft().evaluationOwner,'');assert.equal(draft().evaluation,null);field('tenant','de');assert.deepEqual(draft().evaluation,before.evaluation);
});

dom?.window.close();
console.log(JSON.stringify({passed,failures},null,2));
process.exitCode=failures.length?1:0;
