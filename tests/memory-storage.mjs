import { JSDOM } from 'jsdom';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const root = new URL('../', import.meta.url);
const files = ['app.js','model-platform.js','v2-runtime.js','agent-memory.js','operations.js','compliance-engine.js','compliance.js','architecture.js','memory-storage.js'];
const source = files.map(file => readFileSync(new URL('dist/' + file, root), 'utf8')).join('\n');
const html = readFileSync(new URL('dist/index.html', root), 'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
const hooks = `window.__storageTest = {
 snapshot: () => structuredClone(state),
 plan: () => structuredClone(memoryStoragePlan()),
 manifest: () => structuredClone(memoryStorageManifest()),
 memory: () => structuredClone(memoryScope()),
 eligibility: () => structuredClone(memoryScope().patterns.map(p => ({id:p.id,...memoryEligibility(p)}))),
 doc: () => memoryStorageDocUrl()
};`;
let dom, w, d, exportedBlob, download, passed = 0;
const failures = [];
function setup(saved = null, bundle = false, url = 'https://prototype.invalid/preview.html') {
  dom?.window.close(); exportedBlob = null; download = null;
  const markup = bundle ? readFileSync(new URL('preview.html', root), 'utf8') : html;
  dom = new JSDOM(markup, { url, runScripts: 'outside-only' });
  w = dom.window; d = w.document;
  w.structuredClone = structuredClone; w.scrollTo = () => {};
  w.Blob = class { constructor(parts, options) { this.parts = parts; this.type = options.type; } };
  w.URL.createObjectURL = blob => { exportedBlob = blob; return 'blob:test'; };
  w.URL.revokeObjectURL = () => {};
  w.HTMLAnchorElement.prototype.click = function () { download = { href: this.href, filename: this.download }; };
  w.requestAnimationFrame = callback => { callback(0); return 1; };
  w.cancelAnimationFrame = () => {};
  w.addEventListener('error', event => failures.push(event.error?.stack || event.message));
  if (saved) w.localStorage.setItem('zvoove-aos-v1', JSON.stringify(saved));
  const js = bundle ? [...d.querySelectorAll('script')].map(script => script.textContent).join('\n') : source;
  w.sessionStorage.setItem('zos-demo-session-v2','1');w.eval(js + hooks);
}
const snapshot = () => w.__storageTest.snapshot();
const plan = () => w.__storageTest.plan();
const select = selector => { const element = d.querySelector(selector); assert(element, 'Missing ' + selector); return element; };
const click = selector => select(selector).click();
const text = selector => select(selector).textContent;
function change(selector, value) { const element = select(selector); element.value = value; element.dispatchEvent(new w.Event('change', { bubbles: true })); }
function nav(page) { w.location.hash = page; w.dispatchEvent(new w.HashChangeEvent('hashchange')); }
function storage() { click('[data-experience="v2"]'); nav('memory'); click('[data-memory-tab="storage"]'); }
function evidence() { const {patterns,sources} = w.__storageTest.memory(); return {patterns,sources,eligibility:w.__storageTest.eligibility(),compliance:snapshot().compliance}; }
function check(name, fn) {
  if (process.env.CHECK_MATCH && !name.includes(process.env.CHECK_MATCH)) return;
  try { fn(); passed++; console.log('PASS ' + name); }
  catch (error) { failures.push(name + ': ' + error.stack); console.log('FAIL ' + name + ' — ' + error.message); }
}

check('Storage design is reachable beside the graph without changing memory evidence', () => {
  setup(); nav('memory'); const before = evidence();
  click('[data-memory-tab="storage"]');
  assert.equal(select('[data-memory-tab="storage"]').getAttribute('aria-pressed'), 'true');
  assert.equal(select('#memory-storage-authority').value, 'postgres');
  assert.equal(select('#memory-storage-vector').value, 'pgvector');
  assert.equal(select('#memory-storage-lake').value, 'none');
  assert(/no services connected/i.test(text('main')));
  assert.deepEqual(evidence(), before);
});

check('Preset selection edits the design without activating guidance or changing legal gates', () => {
  setup(); storage(); const before = evidence();
  change('#memory-storage-preset', 'specialist');
  assert.equal(plan().graph, 'neo4j'); assert.equal(plan().vector, 'qdrant');
  assert.equal(plan().authority, 'postgres'); assert.equal(plan().lake, 'iceberg');
  assert.deepEqual(evidence(), before);
  assert.equal(d.activeElement.id, 'memory-storage-preset');
});

check('Custom role selection retains unrelated choices and cannot use a lake as authority', () => {
  setup(); storage(); change('#memory-storage-preset', 'aws');
  change('#memory-storage-authority', 'sqlserver');
  assert.equal(plan().preset, 'custom'); assert.equal(plan().authority, 'sqlserver');
  assert.equal(plan().lake, 'iceberg'); assert.equal(plan().vector, 'pgvector');
  assert.equal(select('#memory-storage-preset').value, 'custom');
  const authority = select('#memory-storage-authority');
  assert(![...authority.options].some(option => option.value === 'iceberg'));
  const before = plan(); change('#memory-storage-authority', 'iceberg');
  assert.deepEqual(plan(), before);
});

check('Each tenant retains an independent storage plan', () => {
  setup(); storage(); change('#memory-storage-preset', 'private');
  assert.equal(plan().objects, 'private');
  change('#memory-tenant', 'nl');
  assert.equal(plan().preset, 'core'); assert.equal(plan().objects, 's3');
  change('#memory-storage-preset', 'lakehouse');
  change('#memory-tenant', 'de');
  assert.equal(plan().preset, 'private'); assert.equal(plan().lake, 'none');
  change('#memory-tenant', 'nl');
  assert.equal(plan().preset, 'lakehouse'); assert.equal(plan().objects, 'azure');
});

check('Regional switching preserves plans without exposing another region’s tenants', () => {
  setup(); storage(); change('#memory-storage-preset', 'specialist');
  change('#operations-scope', 'latam');
  click('[data-memory-tab="storage"]');
  assert.equal(plan().preset, 'core');
  assert.deepEqual([...select('#memory-tenant').options].map(option => option.value), ['mx','co']);
  change('#memory-storage-preset', 'private');
  const manifest = w.__storageTest.manifest();
  assert.equal(manifest.scope.operations, 'latam'); assert.equal(manifest.scope.tenant, 'mx');
  change('#operations-scope', 'europe');
  assert.equal(plan().preset, 'specialist'); assert.equal(plan().graph, 'neo4j');
  change('#operations-scope', 'latam');
  assert.equal(plan().preset, 'private');
});

check('Saved design survives reload while memory evidence stays unchanged', () => {
  setup(); storage(); change('#memory-storage-preset', 'private');
  change('#memory-storage-vector', 'opensearch');
  const expected = plan(), before = evidence(), saved = snapshot();
  setup(saved, true); nav('memory');
  assert.equal(select('[data-memory-tab="storage"]').getAttribute('aria-pressed'), 'true');
  assert.deepEqual(plan(), expected); assert.deepEqual(evidence(), before);
  assert.equal(select('#memory-storage-vector').value, 'opensearch');
});

check('Adapter review exposes requirements and cannot mark a provider qualified', () => {
  setup(); storage(); change('#memory-storage-authority', 'oracle');
  const before = snapshot(); click('[data-memory-storage-action="review"]');
  const review = select('.memory-storage-review');
  assert.equal(review.querySelectorAll('.pill').length, 4);
  assert([...review.querySelectorAll('.pill')].every(pill => pill.textContent === 'Evidence required'));
  assert(/Oracle Database/.test(text('.modal-copy')));
  assert(/tombstone|deletion/.test(review.textContent));
  assert(/fencing/.test(review.textContent));
  assert.deepEqual(snapshot(), before);
  assert(!d.querySelector('[data-memory-storage-action="qualify"]'));
});

check('Manifest export contains a scoped unqualified design and no memory payload', () => {
  setup(); storage(); change('#memory-tenant', 'nl');
  change('#memory-storage-preset', 'private');
  click('[data-memory-storage-action="export"]');
  assert.equal(exportedBlob.type, 'application/json');
  const manifest = JSON.parse(exportedBlob.parts.join(''));
  assert.equal(manifest.schema, 'zos.memory.storage-plan/v1');
  assert.equal(manifest.status, 'design-only-unqualified');
  assert.equal(manifest.productionConnected, false);
  assert.equal(manifest.scope.tenant, 'nl');
  assert(Object.values(manifest.roles).every(role => role.qualification === 'required'));
  assert(!Object.hasOwn(manifest, 'patterns')); assert(!Object.hasOwn(manifest, 'sources'));
  assert.equal(download.filename, 'zos-memory-storage-nl.json');
  assert.equal(download.href, 'blob:test');
});

check('Bring-your-own adapter remains unqualified and region does not imply approved placement', () => {
  setup(); storage(); const before = evidence();
  change('#memory-storage-authority', 'custom');
  change('#memory-storage-lake', 'custom');
  const manifest = w.__storageTest.manifest();
  assert.equal(manifest.roles.RecordStore.adapterCandidate, 'custom');
  assert.equal(manifest.roles.RecordStore.qualification, 'required');
  assert.equal(manifest.roles.LakeSink.adapterCandidate, 'custom');
  assert.equal(manifest.placement.region, null); assert.equal(manifest.placement.site, null);
  assert(/assessment required/.test(manifest.placement.qualification));
  assert.equal(manifest.productionConnected, false);
  assert.deepEqual(evidence(), before);
});

check('Storage architecture link resolves from source and standalone preview', () => {
  for (const path of ['/dist/index.html','/preview.html','/']) {
    setup(null, false, 'https://prototype.invalid' + path); storage();
    assert.equal(w.__storageTest.doc(), 'https://prototype.invalid/AGENT-MEMORY-STORAGE.md');
    assert.equal(select('.memory-storage-actions a').href, w.__storageTest.doc());
  }
});

check('Standalone bundle contains functional storage design and existing graph navigation', () => {
  setup(null, true); storage(); change('#memory-storage-preset', 'private');
  assert.equal(select('#memory-storage-objects').value, 'private');
  click('[data-memory-tab="graph"]');
  assert.equal(d.querySelectorAll('.memory-node').length, 8);
  click('[data-memory-tab="storage"]');
  assert.equal(plan().preset, 'private');
  assert(/does not move memory/.test(text('main')));
});

check('Initial memory deep link renders the storage tab without a navigation refresh', () => {
  setup(null, true, 'https://prototype.invalid/preview.html#memory');
  assert(select('[data-memory-tab="storage"]'));
  click('[data-memory-tab="storage"]');
  assert(select('#memory-storage-preset'));
});

check('Storage deep link opens V2 design directly even from a saved V1 workspace', () => {
  setup(); click('[data-experience="v1"]'); const saved = snapshot();
  setup(saved, true, 'https://prototype.invalid/preview.html?memoryView=storage#memory');
  assert.equal(snapshot().experience, 'v2');
  assert.equal(select('[data-memory-tab="storage"]').getAttribute('aria-pressed'), 'true');
  assert.equal(select('#memory-storage-preset').value, 'core');
});

dom?.window.close();
console.log(JSON.stringify({ passed, failures }, null, 2));
process.exitCode = failures.length ? 1 : 0;
