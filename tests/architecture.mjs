import { JSDOM } from 'jsdom';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { seedReviewedCompliance, complianceFixtureSource } from './fixtures.mjs';

const root = new URL('../', import.meta.url);
const files = ['app.js', 'model-platform.js', 'v2-runtime.js', 'agent-memory.js', 'operations.js', 'compliance-engine.js', 'compliance.js', 'architecture.js'];
const source = files.map(file => readFileSync(new URL('dist/' + file, root), 'utf8')).join('\n');
const html = readFileSync(new URL('dist/index.html', root), 'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
const hooks = `
window.__architectureTest = {
 snapshot: () => structuredClone(state),
 graph: () => structuredClone(architectureGraph()),
 view: () => structuredClone(architectureView),
 rerender: () => render(),
 pauseAgent: id => { const a = state.agents.find(a => a.id === id); if (a) a.status = 'paused'; save(); render(); },
 pauseFleet: () => { state.fleetPaused = true; for (const s of ensureV2().sites) if (s.connection === 'online') s.observed = runtimeDesired(s); save(); render(); },
 evidence: (subject, key, value) => { complianceProfile(subject).evidence[key] = value; save(); render(); },
 site: (id, changes) => { Object.assign(ensureV2().sites.find(s => s.id === id), changes); save(); render(); }
};`;
let dom, w, d, passed = 0;
const failures = [];
function setup(saved = null, bundle = false) {
  dom?.window.close();
  const markup = bundle ? readFileSync(new URL('preview.html', root), 'utf8') : html;
  dom = new JSDOM(markup, { url: 'https://prototype.invalid/', runScripts: 'outside-only' });
  w = dom.window; d = w.document;
  w.structuredClone = structuredClone; w.scrollTo = () => {};
  w.URL.createObjectURL = () => 'blob:test'; w.URL.revokeObjectURL = () => {};
  w.requestAnimationFrame = callback => { callback(0); return 1; };
  w.cancelAnimationFrame = () => {};
  w.HTMLElement.prototype.getBoundingClientRect = function () { return { x: 0, y: 0, left: 0, top: 0, right: 1000, bottom: 640, width: 1000, height: 640, toJSON() {} }; };
  w.Element.prototype.setPointerCapture = () => {};
  w.Element.prototype.releasePointerCapture = () => {};
  w.addEventListener('error', event => failures.push(event.error?.stack || event.message));
  if (saved) w.localStorage.setItem('zvoove-aos-v1', JSON.stringify(saved));
  const js = bundle ? [...d.querySelectorAll('script')].map(script => script.textContent).join('\n') : source;
  w.sessionStorage.setItem('zos-demo-session-v2','1');w.eval(js + hooks + complianceFixtureSource);
}
const snapshot = () => w.__architectureTest.snapshot();
const select = selector => { const element = d.querySelector(selector); assert(element, 'Missing ' + selector); return element; };
const click = selector => { const element = select(selector); if (typeof element.click === 'function') element.click(); else element.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); };
const text = selector => select(selector).textContent;
function change(selector, value) { const element = select(selector); element.value = value; element.dispatchEvent(new w.Event('change', { bubbles: true })); }
function nav(page) { w.location.hash = page; w.dispatchEvent(new w.HashChangeEvent('hashchange')); }
function check(name, fn) {
  if (process.env.CHECK_MATCH && !name.includes(process.env.CHECK_MATCH)) return;
  try { fn(); passed++; console.log('PASS ' + name); }
  catch (error) { failures.push(name + ': ' + error.stack); console.log('FAIL ' + name + ' — ' + error.message); }
}

const graph = () => w.__architectureTest.graph();
const view = () => w.__architectureTest.view();
const node = id => { const item = graph().nodes.find(n => n.id === id); assert(item, 'Missing graph node ' + id); return item; };
const inspectNode = id => click(`[data-arch-node="${id}"]`);

check('System Architecture is available in both V1 and V2 with valid graph dependencies', () => {
  setup();
  for (const mode of ['v1', 'v2']) {
    click(`[data-experience="${mode}"]`); nav('architecture');
    assert.equal(select('[aria-current="page"]').getAttribute('href'), '#architecture');
    assert(text('[aria-current="page"]').toLowerCase().includes('architecture'));
    assert(text('main').includes('SYSTEM ARCHITECTURE'));
    const g = graph(), ids = new Set(g.nodes.map(n => n.id));
    assert(g.nodes.length > 10); assert.equal(ids.size, g.nodes.length);
    for (const edge of g.edges) {
      assert(ids.has(edge.from || edge.source), 'Unknown edge source');
      assert(ids.has(edge.to || edge.target), 'Unknown edge destination');
    }
    assert(select('#architecture-svg')); assert(select('#architecture-inspector'));
  }
});

check('Architecture uses the regional fleet and runtime identities without crossing tenant scope', () => {
  setup(); nav('architecture');
  assert(node('agent:talent')); assert(node('site:fra')); assert(node('memory:de'));
  change('#operations-scope', 'latam');
  assert.equal(snapshot().operations.active, 'latam');
  assert(node('agent:latam-talent')); assert(node('site:mex')); assert(node('site:bog')); assert(node('memory:mx'));
  const ids = graph().nodes.map(n => n.id);
  assert(!ids.includes('agent:talent')); assert(!ids.includes('site:fra')); assert(!ids.includes('memory:de'));
  const visible = text('#architecture-svg');
  assert(/Mexico|MX|Mexico City/i.test(visible)); assert(/Colombia|CO|Bogotá/i.test(visible));
});

check('Legal holds and explicitly reviewed evidence produce different derived governance state', () => {
  setup(); nav('architecture');
  const initial = node('governance');
  seedReviewedCompliance(w);
  const qualified = node('governance');
  assert.notEqual(JSON.stringify([initial.status, initial.metric, initial.facts]), JSON.stringify([qualified.status, qualified.metric, qualified.facts]));
  w.__architectureTest.evidence('workspace', 'monitoring', false);
  const revoked = node('governance');
  assert.notEqual(JSON.stringify([revoked.status, revoked.metric, revoked.facts]), JSON.stringify([qualified.status, qualified.metric, qualified.facts]));
  assert(/simulat|sandbox|prototype/i.test(text('main')));
});

check('Agent pause and fleet suspension change the graph without losing offline observed state', () => {
  setup(); seedReviewedCompliance(w); nav('architecture');
  const before = node('agent:talent');
  w.__architectureTest.pauseAgent('talent');
  const paused = node('agent:talent');
  assert.notEqual(JSON.stringify([before.status, before.metric, before.facts]), JSON.stringify([paused.status, paused.metric, paused.facts]));
  w.__architectureTest.pauseFleet();
  assert.equal(snapshot().v2.sites.find(s => s.id === 'fra').observed, 'paused');
  assert.equal(snapshot().v2.sites.find(s => s.id === 'rtm').observed, 'running');
  const offline = node('site:rtm');
  assert(/offline|disconnect|pending|running/i.test(JSON.stringify(offline)));
  assert(/paus|pending/i.test(JSON.stringify(offline)));
});

check('Selecting a graph node updates its inspector and supports native keyboard navigation', () => {
  setup(); nav('architecture'); inspectNode('treasury');
  assert.equal(view().selected, 'treasury');
  assert(/budget|treasury|allowance/i.test(text('#architecture-inspector')));
  const target = select('[data-arch-node="models"]');
  assert.equal(target.getAttribute('role'), 'button');
  target.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
  assert.equal(view().selected, 'models');
  assert(/model/i.test(text('#architecture-inspector')));
  change('#architecture-node-select', 'governance');
  assert.equal(view().selected, 'governance');
  assert(/policy|legal|governance/i.test(text('#architecture-inspector')));
});

check('Zoom pan and fit controls alter only the navigable graph presentation', () => {
  setup(); nav('architecture');
  const initial = view(), budget = snapshot().budget;
  click('[data-arch-action="zoom-in"]'); assert(view().zoom > initial.zoom);
  click('[data-arch-action="zoom-out"]'); assert(view().zoom < initial.zoom * 1.5);
  const x = view().x; click('[data-arch-action="pan-right"]'); assert.notEqual(view().x, x);
  const y = view().y; click('[data-arch-action="pan-down"]'); assert.notEqual(view().y, y);
  click('[data-arch-action="fit"]');
  assert(Number.isFinite(view().zoom)); assert(view().zoom > 0);
  assert(select('#architecture-stage').getAttribute('transform'));
  assert.equal(snapshot().budget, budget);
});

check('Agent and runtime inspectors open from their architecture nodes', () => {
  setup(); nav('architecture'); inspectNode('agent:talent');
  click('[data-arch-open-agent="talent"]');
  assert(text('#overlay').includes('Talent matcher')); assert(text('#modal-title').includes('Agent passport'));
  click('[data-action="close"]'); inspectNode('site:fra');
  click('[data-arch-open-runtime="fra"]');
  assert(text('#modal-title').includes('Frankfurt'));
  click('[data-action="close"]');
});

check('Architecture dependencies link to the actual model and Agent Memory views', () => {
  setup(); nav('architecture'); inspectNode('models');
  const link = select('#architecture-inspector a[href="#models"]');
  nav(link.hash.slice(1));
  assert.equal(w.location.hash, '#models');
  nav('architecture'); inspectNode('memory:nl');
  click('[data-arch-open-memory="nl"]');
  assert.equal(w.location.hash, '#memory');
  assert.equal(snapshot().v2.memory.tenant, 'nl');
});

check('V1 context preview opens the actual V2 tenant graph through the existing version switch', () => {
  setup(); click('[data-experience="v1"]'); nav('architecture'); inspectNode('memory');
  click('[data-arch-switch-v2="memory"]');
  assert.equal(snapshot().experience, 'v2');
  assert.equal(w.location.hash, '#memory');
  assert(select('#memory-tenant'));
});

check('Dragging and canvas keyboard controls pan the diagram without changing business state', () => {
  setup(); nav('architecture');
  const canvas = select('#architecture-viewport'), before = view(), budget = snapshot().budget;
  canvas.dispatchEvent(new w.MouseEvent('pointerdown', { button: 0, clientX: 100, clientY: 100, bubbles: true }));
  canvas.dispatchEvent(new w.MouseEvent('pointermove', { button: 0, clientX: 145, clientY: 125, bubbles: true }));
  canvas.dispatchEvent(new w.MouseEvent('pointerup', { bubbles: true }));
  assert.equal(view().x, before.x + 45); assert.equal(view().y, before.y + 25);
  const afterDrag = view();
  canvas.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }));
  assert.notEqual(view().x, afterDrag.x);
  canvas.dispatchEvent(new w.KeyboardEvent('keydown', { key: '+', bubbles: true, cancelable: true }));
  assert(view().zoom > afterDrag.zoom);
  assert.equal(snapshot().budget, budget);
});

check('Changing region or version cannot retain an inspector for a missing node', () => {
  setup(); nav('architecture'); inspectNode('site:fra');
  change('#operations-scope', 'latam');
  assert(graph().nodes.some(n => n.id === view().selected));
  assert.notEqual(view().selected, 'site:fra');
  inspectNode('site:mex');
  click('[data-experience="v1"]'); nav('architecture');
  assert(graph().nodes.some(n => n.id === view().selected));
  assert(!graph().nodes.some(n => n.id === 'site:mex'));
});

check('Persisted region and fleet changes reappear in a fresh architecture session', () => {
  setup(); nav('architecture'); change('#operations-scope', 'latam');
  w.__architectureTest.pauseAgent('latam-talent');
  const saved = snapshot(); setup(saved); nav('architecture');
  assert.equal(snapshot().operations.active, 'latam');
  assert.equal(snapshot().agents.find(a => a.id === 'latam-talent').status, 'paused');
  assert(/paus/i.test(JSON.stringify(node('agent:latam-talent'))));
  assert(!graph().nodes.some(n => n.id === 'agent:talent'));
});

check('Standalone bundle includes the navigable architecture and truthful simulation status', () => {
  setup(null, true); nav('architecture');
  assert(select('#architecture-viewport')); assert(select('#architecture-svg'));
  assert(graph().nodes.length > 10);
  assert(/simulat|sandbox|prototype/i.test(text('main')));
  assert(!/all systems live|production connected/i.test(text('main')));
});

dom?.window.close();
console.log(JSON.stringify({ passed, failures }, null, 2));
process.exitCode = failures.length ? 1 : 0;
