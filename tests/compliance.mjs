import { JSDOM } from 'jsdom';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const root = new URL('../', import.meta.url);
const html = readFileSync(new URL('dist/index.html', root), 'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
const files = ['app.js', 'model-platform.js', 'v2-runtime.js', 'agent-memory.js', 'operations.js', 'compliance-engine.js', 'compliance.js','architecture.js'];
const source = files.map(file => readFileSync(new URL('dist/' + file, root), 'utf8')).join('\n');
const inspect = `
window.__aos = {
 snapshot: () => structuredClone(state),
 gate: (stage, subject = 'workspace', override = null) => complianceGate(stage, subject, override),
 assessment: (subject = 'workspace') => complianceAssessment(subject),
 record: (stage, subject = 'workspace') => complianceRecord(stage, subject),
 setProfile: (subject, changes = {}, approved = false) => {
   Object.assign(complianceProfile(subject), changes);
   const profile = complianceProfile(subject);
   if (approved) profile.evidence = Object.fromEntries(Object.keys(COMPLIANCE_EVIDENCE).map(key => [key, true]));
   save();
   return structuredClone(profile);
 },
 setEvidence: (subject, key, value) => { complianceProfile(subject).evidence[key] = value; save(); },
 rulesetChange: () => { ensureCompliance().ruleset = 'superseded-test-ruleset'; ensureCompliance(); save(); },
 stages: () => Object.keys(COMPLIANCE_STAGES),
 evidenceKeys: () => Object.keys(COMPLIANCE_EVIDENCE),
 local: (id, action) => localExecutionDecision(ensureV2().sites.find(site => site.id === id), action),
 mutateSite: (id, changes) => Object.assign(ensureV2().sites.find(site => site.id === id), changes),
 eligibility: id => memoryEligibility(memoryPattern(id)),
 rerender: () => render()
};`;

let dom, w, d, passed = 0;
const failures = [];
function setup(saved, bundled = false) {
  dom?.window.close();
  dom = new JSDOM(bundled ? readFileSync(new URL('preview.html', root), 'utf8') : html,
    { url: 'https://prototype.invalid/', runScripts: 'outside-only' });
  w = dom.window; d = w.document;
  w.structuredClone = structuredClone; w.scrollTo = () => {};
  w.URL.createObjectURL = () => 'blob:test'; w.URL.revokeObjectURL = () => {};
  w.addEventListener('error', event => failures.push(event.error?.stack || event.message));
  if (saved) w.localStorage.setItem('zvoove-aos-v1', JSON.stringify(saved));
  const js = bundled ? [...d.querySelectorAll('script')].map(script => script.textContent).join('\n') : source;
  w.sessionStorage.setItem('zos-demo-session-v2','1');w.eval(js + inspect);
}
const snap = () => w.__aos.snapshot();
const select = selector => { const element = d.querySelector(selector); assert(element, 'Missing ' + selector); return element; };
const click = selector => select(selector).click();
const text = selector => select(selector).textContent;
function input(selector, value, event = 'change') { const element = select(selector); element.value = value; element.dispatchEvent(new w.Event(event, { bubbles: true })); }
function nav(page) { w.location.hash = page; w.dispatchEvent(new w.HashChangeEvent('hashchange')); }
function check(name, fn) {
  if (process.env.CHECK_MATCH && !name.includes(process.env.CHECK_MATCH)) return;
  try { fn(); passed++; console.log('PASS ' + name); }
  catch (error) { failures.push(name + ': ' + error.stack); console.log('FAIL ' + name + ' — ' + error.message); }
}
function review(subject = 'workspace', changes = {}) {
  return w.__aos.setProfile(subject, { nexus: 'eu', purpose: 'employment', role: 'both', ...changes }, true);
}

setup();
check('unassessed territorial scope holds every lifecycle stage', () => {
  for (const stage of w.__aos.stages()) {
    const result = w.__aos.gate(stage);
    assert.equal(result.allowed, false, stage);
    assert.equal(result.status, 'review', stage);
    assert(result.missing.includes('classification'), stage);
  }
});
check('unknown lifecycle stage cannot default to allowance', () => {
  review(); const result = w.__aos.gate('unregistered-tool-action');
  assert.equal(result.allowed, false); assert.equal(result.status, 'blocked');
});
check('outside-EU assessment retains internal safeguards and does not certify exemption', () => {
  setup(); w.__aos.setProfile('workspace', { nexus: 'outside' });
  let result = w.__aos.gate('action');
  assert.equal(result.allowed, false); assert(result.missing.includes('classification'));
  review('workspace', { nexus: 'outside' }); result = w.__aos.gate('action');
  assert.equal(result.allowed, true); assert(result.applicability.includes('reassess if outputs enter the EU'));
  assert(result.obligation.includes('recorded assessment'));
});
check('prohibited purposes remain blocked despite every evidence flag', () => {
  for (const purpose of ['workplace-emotion', 'social-scoring', 'sensitive-biometric']) for (const nexus of ['eu', 'outside']) {
    review('workspace', { nexus, purpose });
    for (const stage of w.__aos.stages()) {
      const result = w.__aos.gate(stage);
      assert.equal(result.allowed, false, nexus + '/' + stage);
      assert.equal(result.status, 'blocked');
      assert(result.obligation.includes(nexus === 'eu' ? 'Article 5' : 'Internal prohibited-use'));
    }
  }
});
check('Annex III exception requires review and profiling remains high-risk', () => {
  setup(); review('workspace', { exceptionClaim: true, exceptionRationale: 'A recruiter reviews the output.' });
  let result = w.__aos.gate('release');
  assert.equal(result.allowed, false); assert(result.reason.includes('documented legal assessment'));
  review('workspace', { profiling: true });
  result = w.__aos.assessment(); assert.equal(result.highRisk, true); assert(result.reason.includes('keeps an Annex III system high-risk'));
  result = w.__aos.gate('release'); assert.equal(result.allowed, true); assert(result.obligation.includes('2 December 2027'));
});
check('current transparency gaps and future high-risk readiness gaps have distinct statuses', () => {
  setup(); review(); w.__aos.setEvidence('workspace', 'quality', false);
  let result = w.__aos.gate('release');
  assert.equal(result.status, 'readiness-hold'); assert(result.obligation.includes('2 December 2027'));
  w.__aos.setEvidence('workspace', 'transparency', false); result = w.__aos.gate('release');
  assert.equal(result.status, 'review'); assert(result.obligation.includes('Current requirements'));
});
check('FRIA and provider-registration reviews are conditional on operator role', () => {
  setup(); review('workspace', { role: 'deployer', publicService: false });
  w.__aos.setEvidence('workspace', 'registration', false); w.__aos.setEvidence('workspace', 'fria', false);
  let result = w.__aos.gate('release'); assert.equal(result.allowed, true); assert(!result.required.includes('fria')); assert(!result.required.includes('registration'));
  review('workspace', { publicService: true }); w.__aos.setEvidence('workspace', 'fria', false);
  result = w.__aos.gate('release'); assert.equal(result.allowed, false); assert(result.missing.includes('fria'));
});
check('scope changes invalidate prior evidence and increment review revision', () => {
  setup(); const initial = review();
  const changed = w.__aos.setProfile('workspace', { nexus: 'outside' });
  assert(changed.revision > initial.revision);
  assert(Object.values(changed.evidence).every(value => value === false));
  assert.equal(w.__aos.gate('action').allowed, false);
});
check('ruleset changes invalidate evidence and receipts preserve historical scope', () => {
  setup(); review(); const receipt = w.__aos.record('action');
  w.__aos.rulesetChange(); const result = w.__aos.gate('action');
  assert.equal(result.allowed, false); assert(result.missing.includes('classification'));
  assert.equal(snap().compliance.receipts[0].allowed, true);
  assert.equal(snap().compliance.receipts[0].ruleset, receipt.ruleset);
  assert.equal(snap().compliance.receipts[0].profile.nexus, 'eu');
});
check('tampered pinned scope cannot reuse a previously approved profile', () => {
  setup(); const profile = review(); profile.nexus = 'outside';
  const result = w.__aos.gate('action', 'workspace', profile);
  assert.equal(result.allowed, false); assert(result.reason.includes('no longer matches'));
});

check('legal control page is available in both versions and review records need explicit acknowledgment', () => {
  setup();
  for (const version of ['v1', 'v2']) {
    click('[data-experience=' + version + ']'); nav('eu-ai-act');
    assert.equal(d.querySelectorAll('[data-legal-stage]').length, 12);
    assert(text('main').includes('2 Dec 2027'));
    assert.equal(select('nav [aria-current=page]').getAttribute('href'), '#eu-ai-act');
  }
  input('#legal-nexus', 'eu'); input('#legal-rationale', 'EU output use assessed for this synthetic workflow.', 'input');
  click('[data-legal-action=save-profile]');
  click('[data-legal-evidence=classification]'); click('[data-legal-attach=classification]');
  assert.equal(snap().compliance.profiles.workspace.evidence.classification, false);
  assert(text('#legal-evidence-error').includes('acknowledgment'));
  select('#legal-evidence-reviewed').checked = true; click('[data-legal-attach=classification]');
  assert.equal(snap().compliance.profiles.workspace.evidence.classification, true);
  assert(snap().compliance.profiles.workspace.evidenceRecords.classification.owner);
  click('[data-legal-evidence=classification]'); click('[data-legal-withdraw=classification]');
  assert.equal(w.__aos.gate('intake').allowed, false);
});
check('V1 intake and release cannot mutate deployment state before their agent assessments pass', () => {
  setup(); click('[data-experience=v1]'); nav('deployments');
  const count = snap().deployments.length;
  click('[data-action=deploy]'); input('#deploy-version', 'v-legal-test', 'input'); click('[data-action=confirm-deploy]');
  assert.equal(snap().deployments.length, count);
  assert.equal(snap().compliance.receipts[0].stage, 'intake');
  assert.equal(snap().compliance.receipts[0].subject, 'agent:talent');
  click('[data-action=close]'); review('agent:talent');
  click('[data-action=deploy]'); input('#deploy-version', 'v-legal-test', 'input'); click('[data-action=confirm-deploy]');
  const release = snap().deployments[0]; assert.equal(release.stage, 0);
  w.__aos.setEvidence('agent:talent', 'risk', false);
  click(`[data-promote="${release.id}"]`); click(`[data-confirm-promote="${release.id}"]`);
  assert.equal(snap().deployments[0].stage, 0); assert.equal(snap().compliance.receipts[0].stage, 'release');
  assert.equal(snap().compliance.receipts[0].status, 'readiness-hold');
  click('[data-action=close]'); w.__aos.setEvidence('agent:talent', 'risk', true);
  click(`[data-promote="${release.id}"]`); click(`[data-confirm-promote="${release.id}"]`);
  assert.equal(snap().deployments[0].stage, 1);
  w.__aos.setProfile('agent:talent', { nexus: 'unknown' }); click(`[data-rollback="${release.id}"]`);
  assert.equal(snap().deployments[0].rolledBack, true);
});
check('V1 approval holds without removing the request while rejection stays available', () => {
  setup(); click('[data-experience=v1]'); nav('overview');
  click('[data-review=payroll]'); click('[data-decision=approve]');
  assert.equal(snap().approvals.length, 2); assert.equal(snap().compliance.receipts[0].stage, 'action');
  assert.equal(snap().compliance.receipts[0].subject, 'agent:payroll');
  click('[data-action=close]'); click('[data-review=payroll]'); click('[data-decision=reject]');
  assert.equal(snap().approvals.length, 1);
  review('agent:shift'); click('[data-review=shift]'); click('[data-decision=approve]');
  assert.equal(snap().approvals.length, 0);
});
check('model onboarding and inference use the platform assessment and stop before side effects', () => {
  setup(); nav('onboarding'); const count = snap().modelPlatform.models.length;
  click('[data-model-action=register]'); click('[data-model-action=confirm-register]');
  assert.equal(snap().modelPlatform.models.length, count); assert.equal(snap().compliance.receipts[0].stage, 'intake');
  click('[data-action=close]'); review();
  click('[data-model-action=register]'); input('#model-template', 'mistral'); click('[data-model-action=confirm-register]');
  const id = snap().modelPlatform.models[0].id;
  w.__aos.setEvidence('workspace', 'technical', false);
  click(`[data-model-gate="${id}"]`); click(`[data-confirm-model-gate="${id}"]`);
  assert.equal(snap().modelPlatform.models[0].stage, 0); assert.equal(snap().compliance.receipts[0].stage, 'onboarding');
  click('[data-action=close]'); review(); nav('models'); click('[data-model-tab=routing]');
  w.__aos.setEvidence('workspace', 'transparency', false); click('[data-model-action=route]');
  assert(text('.route-verdict').includes('QUEUED')); assert.equal(snap().compliance.receipts[0].stage, 'inference');
  w.__aos.setEvidence('workspace', 'transparency', true); click('[data-model-action=route]');
  assert(text('.route-verdict h2').includes('Qwen3-32B'));
});
check('V2 runtime preparation, validation and enrollment each enforce their lifecycle gate', () => {
  setup(); nav('runtimes'); const count = snap().v2.sites.length;
  click('[data-runtime-action=new]'); click('[data-runtime-action=prepare]');
  assert.equal(snap().v2.sites.length, count); assert.equal(snap().compliance.receipts[0].stage, 'intake');
  click('[data-action=close]'); review();
  click('[data-runtime-action=new]'); click('[data-runtime-action=prepare]');
  const id = snap().v2.sites.at(-1).id;
  w.__aos.setEvidence('workspace', 'quality', false); click(`[data-runtime-enroll="${id}"]`);
  assert.equal(snap().v2.sites.at(-1).phase, 'prepared'); assert.equal(snap().compliance.receipts[0].stage, 'evaluation');
  click('[data-action=close]'); review(); click(`[data-runtime-id="${id}"]`); click(`[data-runtime-enroll="${id}"]`);
  assert.equal(snap().v2.sites.at(-1).phase, 'validated');
  w.__aos.setEvidence('workspace', 'monitoring', false); click(`[data-runtime-enroll="${id}"]`);
  assert.equal(snap().v2.sites.at(-1).phase, 'validated'); assert.equal(snap().compliance.receipts[0].stage, 'deployment');
  click('[data-action=close]'); review(); click(`[data-runtime-id="${id}"]`); click(`[data-runtime-enroll="${id}"]`);
  assert.equal(snap().v2.sites.at(-1).phase, 'active');
  assert(snap().v2.sites.at(-1).complianceLease);
  assert.equal(snap().v2.sites.at(-1).plan.governance.aiAct.territorialAssessment, 'eu');
});
check('held runtime execution and signal capture do not spend or create memory candidates', () => {
  setup(); nav('runtimes'); const before = snap().v2.sites.find(site => site.id === 'fra');
  click('[data-runtime-id=fra]'); click('[data-runtime-task=fra]'); click('[data-run-local-task=fra]');
  assert(text('#local-execution-result').includes('Blocked'));
  assert.equal(snap().v2.sites.find(site => site.id === 'fra').spent, before.spent);
  click('[data-action=close]'); nav('memory'); const count = snap().v2.memory.tenants.de.patterns.length;
  nav('runtimes'); click('[data-runtime-id=fra]'); click('[data-runtime-signal=fra]'); click('[data-confirm-runtime-signal=fra]');
  assert.equal(snap().v2.memory.tenants.de.patterns.length, count);
  assert.equal(snap().compliance.receipts[0].stage, 'memory-capture');
});
check('V2 memory capture validation activation and retrieval each respond to missing evidence', () => {
  setup(); nav('memory'); const count = snap().v2.memory.tenants.de.patterns.length;
  click('[data-memory-action=capture]'); input('#memory-capture-kind', 'invoiceCorrection'); click('[data-memory-action=confirm-capture]');
  assert.equal(snap().v2.memory.tenants.de.patterns.length, count);
  assert.equal(snap().compliance.receipts[0].stage, 'memory-capture');
  click('[data-action=close]'); review();
  click('[data-memory-action=capture]'); input('#memory-capture-kind', 'invoiceCorrection'); click('[data-memory-action=confirm-capture]');
  const id = snap().v2.memory.tenants.de.patterns[0].id;
  w.__aos.setEvidence('workspace', 'quality', false);
  click(`[data-memory-action=validate][data-memory-id="${id}"]`); click(`[data-memory-action=confirm-validate][data-memory-id="${id}"]`);
  assert.equal(snap().v2.memory.tenants.de.patterns[0].stage, 'captured'); assert.equal(snap().compliance.receipts[0].stage, 'memory-validation');
  click('[data-action=close]'); review();
  click(`[data-memory-action=validate][data-memory-id="${id}"]`); click(`[data-memory-action=confirm-validate][data-memory-id="${id}"]`);
  assert.equal(snap().v2.memory.tenants.de.patterns[0].stage, 'validated');
  w.__aos.setEvidence('workspace', 'oversight', false);
  click(`[data-memory-action=review][data-memory-id="${id}"]`); select('#memory-review-approved').checked = true;
  click(`[data-memory-action=confirm-review][data-memory-id="${id}"]`);
  assert.equal(snap().v2.memory.tenants.de.patterns[0].stage, 'validated'); assert.equal(snap().compliance.receipts[0].stage, 'memory-activation');
  click('[data-action=close]'); review();
  click(`[data-memory-action=review][data-memory-id="${id}"]`); select('#memory-review-approved').checked = true;
  click(`[data-memory-action=confirm-review][data-memory-id="${id}"]`);
  assert.equal(w.__aos.eligibility(id).eligible, true);
  w.__aos.setEvidence('workspace', 'memory', false);
  assert.equal(w.__aos.eligibility(id).eligible, false);
  nav('workflows'); assert(text('main').includes('retrieval is held'));
});
check('offline runtime uses its acknowledged profile until expiry and failed sync withholds a fresh lease', () => {
  setup(); assert.equal(w.__aos.local('rtm', 'read')[0], 'Blocked');
  review(); nav('runtimes'); click('[data-runtime-id=rtm]'); click('[data-runtime-sync=rtm]');
  let site = snap().v2.sites.find(site => site.id === 'rtm');
  assert(site.complianceLease); assert.equal(site.lease, 60);
  click('[data-runtime-connect=rtm]'); assert.equal(snap().v2.sites.find(site => site.id === 'rtm').connection, 'offline');
  w.__aos.setProfile('workspace', { nexus: 'unknown' });
  assert.equal(w.__aos.gate('action').allowed, false);
  assert.equal(w.__aos.local('rtm', 'read')[0], 'Allowed');
  w.__aos.mutateSite('rtm', { lease: 0 }); assert.equal(w.__aos.local('rtm', 'read')[0], 'Blocked');
  click('[data-runtime-sync=rtm]'); site = snap().v2.sites.find(site => site.id === 'rtm');
  assert.equal(site.lease, 0); assert.equal(site.complianceLease, null);
});
check('scope switches isolate legal evidence roster model qualification metrics and memory', () => {
  setup(); review(); w.__aos.record('action'); click('[data-experience=v1]'); nav('tokenomics');
  input('#budget-slider', '5000', 'input'); click('[data-action=save-budget]');
  nav('memory'); click('[data-experience=v2]'); nav('memory');
  click('[data-memory-action=capture]'); input('#memory-capture-kind', 'invoiceCorrection'); click('[data-memory-action=confirm-capture]');
  const euMemoryCount = snap().v2.memory.tenants.de.patterns.length;
  input('#operations-scope', 'latam');
  assert.equal(snap().operations.active, 'latam'); assert.equal(snap().experience, 'v2');
  assert.equal(snap().budget, 2200); assert(snap().agents.every(agent => agent.id.startsWith('latam-')));
  assert.equal(snap().compliance.profiles.workspace.nexus, 'unknown'); assert.equal(snap().compliance.receipts.length, 0);
  assert(snap().modelPlatform.models.every(model => !model.governed));
  assert.deepEqual(Object.keys(snap().v2.memory.tenants).sort(), ['co', 'mx']);
  assert.deepEqual([...select('#memory-tenant').options].map(option => option.value), ['mx', 'co']);
  review('workspace', { nexus: 'outside' }); w.__aos.record('action');
  click('[data-memory-action=capture]'); input('#memory-capture-kind', 'invoiceCorrection'); click('[data-memory-action=confirm-capture]');
  const mxMemoryCount = snap().v2.memory.tenants.mx.patterns.length;
  click('[data-experience=v1]'); nav('overview');
  const outcomes = [...d.querySelectorAll('.metric')].find(metric => metric.textContent.includes('Verified outcomes'));
  assert(outcomes.textContent.includes('8,600'));
  nav('tokenomics'); input('#budget-slider', '3000', 'input'); click('[data-action=save-budget]');
  input('#operations-scope', 'europe'); assert.equal(snap().experience, 'v1');
  assert.equal(snap().budget, 5000); assert.equal(snap().compliance.profiles.workspace.nexus, 'eu');
  assert.equal(snap().v2.memory.tenants.de.patterns.length, euMemoryCount);
  const saved = snap(); setup(saved); assert.equal(select('#operations-scope').value, 'europe');
  input('#operations-scope', 'latam'); assert.equal(snap().budget, 3000);
  assert.equal(snap().compliance.profiles.workspace.nexus, 'outside');
  assert.equal(snap().v2.memory.tenants.mx.patterns.length, mxMemoryCount);
  assert(snap().compliance.receipts.every(receipt => receipt.operations === 'latam'));
});
check('standalone preview contains operations and compliance controls with unresolved default scope', () => {
  setup(undefined, true); nav('eu-ai-act');
  assert.equal(d.querySelectorAll('script[src]').length, 0);
  assert(select('#operations-scope')); assert(select('#legal-nexus'));
  assert.equal(w.__aos.gate('action').allowed, false);
});
check('reset clears only the active regional workspace including legal evidence', () => {
  setup(); review(); nav('tokenomics'); input('#budget-slider', '5000', 'input'); click('[data-action=save-budget]');
  input('#operations-scope', 'latam'); review('workspace', { nexus: 'outside' });
  input('#budget-slider', '3000', 'input'); click('[data-action=save-budget]');
  nav('audit'); click('[data-action=reset-demo]'); click('[data-action=confirm-reset]');
  assert.equal(snap().budget, 2200); assert.equal(snap().operations.active, 'latam');
  assert.equal(snap().compliance.profiles.workspace.nexus, 'unknown');
  input('#operations-scope', 'europe'); assert.equal(snap().budget, 5000); assert.equal(snap().compliance.profiles.workspace.nexus, 'eu');
});
check('incident monitoring suspends online work preserves offline observed state and holds resume', () => {
  setup(); review(); nav('eu-ai-act');
  click('[data-legal-action=incident]'); click('[data-legal-action=confirm-incident]');
  const snapshot = snap();
  assert.equal(snapshot.fleetPaused, true);
  assert.equal(snapshot.compliance.profiles.workspace.evidence.monitoring, false);
  assert.equal(snapshot.compliance.receipts[0].stage, 'monitoring');
  assert.equal(snapshot.v2.sites.find(site => site.id === 'fra').observed, 'paused');
  assert.equal(snapshot.v2.sites.find(site => site.id === 'rtm').observed, 'running');
  assert.equal(snapshot.events[0].decision, 'Suspended');
  click('[data-experience=v1]'); nav('overview');
  click('[data-action=pause-fleet]'); click('[data-action=confirm-pause]');
  assert.equal(snap().fleetPaused, true);
  assert.equal(snap().compliance.receipts[0].allowed, false);
  assert(snap().compliance.receipts[0].missing.includes('monitoring'));
});

dom.window.close();
console.log(JSON.stringify({ passed, failures }, null, 2));
process.exitCode = failures.length ? 1 : 0;
