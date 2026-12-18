import assert from 'node:assert/strict';
import {InMemoryAuthority, qualifyAdapter, validateRecord, embeddingSpaceKey, planRetrieval, admitCandidates} from '../contracts/agent-memory/index.mjs';

const partition = {tenantId:'tenant-a', regionId:'eu-de', siteId:'cloud-1'};
const other = {...partition, tenantId:'tenant-b'};
const nowMs = Date.parse('2026-12-13T12:00:00Z');
const space = {provider:'private', model:'embedding-fixture', revision:'immutable-digest-1', dimensions:3, metric:'cosine', normalized:true, chunker:{name:'sentence-window',revision:'1',configDigest:'sha256:fixture-1'}};
const record = (id='fact-1', extra={}) => ({schemaVersion:1, partition, id, revision:1, kind:'fact', state:'active', source:{system:'erp', id:'source-1', version:'1'}, acl:{reference:'erp-acl-1', watermark:1}, purposes:['scheduling'], observedAt:'2026-12-13T10:00:00Z', validFrom:'2026-12-13T00:00:00Z', expiresAt:'2026-12-14T00:00:00Z', retentionClass:'operational-30d', provenance:[], payload:{text:'Approved scheduling constraint'}, embedding:{space, values:[1,0,0]}, ...extra});
const context = {partition, subjectId:'workload-1', purpose:'scheduling', requiredSequence:1, minimumAclWatermark:1, nowMs, authorityExpiresAtMs:nowMs+60000};
const projection = {partition, appliedSequence:1, aclWatermark:1};
const authorize = (r,c) => r.acl.reference === 'erp-acl-1' && c.subjectId === 'workload-1';
const candidate = (r) => ({id:r.id, revision:r.revision, aclWatermark:r.acl.watermark});
const put = (a, r, key=r.id+'-'+r.revision) => a.commit({idempotencyKey:key, expectedRevision:r.revision-1, writerGeneration:a.writerGeneration, record:r});
const fresh = () => {const a=new InMemoryAuthority(partition);put(a,record());return a;};
const retrieve = (authority, extra={}) => admitCandidates({authority, context, projection, candidates:[candidate(record())], authorize, embeddingSpace:space, ...extra});
let checks=0;
function check(name, fn) {fn();checks++;console.log('PASS memory contract: '+name);}

check('capability qualification rejects lake-only and non-durable authority', () => {
  const lake={capabilities:{snapshotReads:true,schemaEvolution:true,deletionPropagation:true}};
  assert.equal(qualifyAdapter(lake,'lake'),true);
  assert.throws(()=>qualifyAdapter(lake,'authority'),/conditionalWrites/);
  assert.throws(()=>qualifyAdapter(new InMemoryAuthority(partition),'authority'),/durable/);
  assert.equal(qualifyAdapter(new InMemoryAuthority(partition),'authority',{production:false}),true);
});
check('conditional revisions, atomic outbox and request idempotency', () => {
  const a=new InMemoryAuthority(partition), r=record();
  assert.deepEqual(put(a,r),{revision:1,sequence:1});
  assert.deepEqual(put(a,r),{revision:1,sequence:1});
  assert.equal(a.outbox(partition).length,1);
  assert.throws(()=>put(a,{...r,payload:{text:'different'}}),/Idempotency/);
  const second={...r,revision:2,payload:{text:'new'}};
  put(a,second);
  assert.throws(()=>put(a,{...second,payload:{text:'competing writer'}},'competitor'),/Revision conflict/);
  assert.equal(a.read(partition,r.id).payload.text,'new');
  assert.equal(a.outbox(partition).length,2);
  assert.throws(()=>put(a,{...second,revision:3,acl:{reference:'x',watermark:0}}),/watermark regression/);
  assert.throws(()=>put(a,{...second,revision:3,kind:'assertion'}),/immutable/);
  assert.equal(a.sequence,2);
});
check('partition isolation and detached caller values', () => {
  const a=fresh();
  assert.throws(()=>a.read(other,'fact-1'),/Partition denied/);
  assert.throws(()=>a.outbox(other),/scope/);
  assert.throws(()=>put(a,record('foreign',{partition:other})),/Partition denied/);
  const value=a.read(partition,'fact-1');value.payload.text='mutated';
  assert.notEqual(a.read(partition,'fact-1').payload.text,'mutated');
  assert.equal(a.sequence,1);
});
check('writer fencing rejects stale replay and survives snapshot transfer', () => {
  const a=fresh(), request={idempotencyKey:'fact-1-1',expectedRevision:0,writerGeneration:1,record:record()};
  assert.equal(a.advanceFence({expectedGeneration:1,nextGeneration:2}),2);
  assert.throws(()=>a.commit(request),/writer generation/);
  assert.throws(()=>a.commit({...request,writerGeneration:undefined}),/writer generation/);
  assert.deepEqual(a.commit({...request,writerGeneration:2}),{revision:1,sequence:1});
  assert.throws(()=>a.advanceFence({expectedGeneration:1,nextGeneration:3}),/fence conflict/);
  assert.throws(()=>a.advanceFence({expectedGeneration:2,nextGeneration:1}),/regression/);
  put(a,record('second'));assert.equal(a.outbox(partition).at(-1).writerGeneration,2);
  const b=new InMemoryAuthority(partition);b.importSnapshot(a.exportSnapshot());
  assert.equal(b.writerGeneration,2);assert.throws(()=>b.commit(request),/writer generation/);
  assert.deepEqual(b.exportSnapshot(),a.exportSnapshot());
});
check('portable schema requires valid provenance, embedding and reviewed guidance', () => {
  assert.equal(validateRecord(record()),true);
  assert.throws(()=>validateRecord(record('x',{embedding:{space,values:[1,0]}})),/vector/);
  assert.throws(()=>validateRecord(record('x',{kind:'guidance'})),/approved release/);
  assert.throws(()=>validateRecord(record('x',{kind:'guidance',review:{approved:'yes',release:'r1'}})),/approved release/);
  assert.throws(()=>validateRecord(record('x',{provenance:[{id:'y',revision:0}]})),/provenance/);
  assert.throws(()=>validateRecord(record('x',{payload:{value:NaN}})),/finite JSON/);
  assert.equal(validateRecord(record('x',{kind:'guidance',review:{approved:true,release:'reviewed-release-1'}})),true);
});
check('query planning fails without prefilter capability or fresh authority', () => {
  const adapter={capabilities:{scopedPrefilter:true,watermarks:true,embeddingSpaceIsolation:true}};
  const plan=planRetrieval({adapter,role:'vector',context,embeddingSpace:space});
  assert.deepEqual(plan.partition,partition);assert.equal(plan.subjectId,'workload-1');
  assert.throws(()=>planRetrieval({adapter:{capabilities:{...adapter.capabilities,scopedPrefilter:false}},role:'vector',context,embeddingSpace:space}),/scopedPrefilter/);
  assert.throws(()=>planRetrieval({adapter,role:'vector',context:{...context,authorityExpiresAtMs:nowMs},embeddingSpace:space}),/expired/);
});
check('lexical retrieval declares scoped query and watermark capabilities', () => {
  const adapter={capabilities:{scopedPrefilter:true,watermarks:true,lexicalSearch:true}};
  assert.equal(planRetrieval({adapter,role:'lexical',context}).purpose,'scheduling');
  assert.throws(()=>planRetrieval({adapter:{capabilities:{...adapter.capabilities,watermarks:false}},role:'lexical',context}),/watermarks/);
  assert.throws(()=>planRetrieval({adapter:{capabilities:{...adapter.capabilities,scopedPrefilter:false}},role:'lexical',context}),/scopedPrefilter/);
});
check('retrieval enforces current revision, permission and projection watermarks', () => {
  const a=fresh();
  assert.equal(retrieve(a).records.length,1);
  assert.throws(()=>retrieve(a,{projection:{...projection,appliedSequence:0}}),/watermark/);
  assert.throws(()=>retrieve(a,{projection:{...projection,aclWatermark:0}}),/watermark/);
  assert.throws(()=>retrieve(a,{projection:{...projection,partition:other}}),/scope/);
  assert.equal(retrieve(a,{authorize:()=>false}).records.length,0);
  assert.equal(retrieve(a,{authorize:()=>Promise.resolve(true)}).records.length,0);
  assert.throws(()=>retrieve(a,{authorize:null}),/authorization/);
  put(a,record('fact-1',{revision:2,acl:{reference:'revoked-acl',watermark:2}}));
  assert.equal(retrieve(a).records.length,0);
});
check('purpose, validity and source expiry cannot be bypassed by projections', () => {
  const a=fresh();
  assert.equal(retrieve(a,{context:{...context,purpose:'recruitment'}}).records.length,0);
  assert.equal(retrieve(a,{context:{...context,nowMs:Date.parse('2026-12-12T12:00:00Z')}}).records.length,0);
  assert.equal(retrieve(a,{context:{...context,nowMs:nowMs+86400000,authorityExpiresAtMs:nowMs+172800000}}).records.length,0);
  const result=retrieve(a);assert.equal(result.completeness,'candidate-set-only');
});
check('embedding model, chunker, configuration, dimensions and metric are distinct spaces', () => {
  const a=fresh();
  for(const diff of [{model:'other'},{revision:'2'},{dimensions:4},{metric:'dot'},{normalized:false},{provider:'other'},{chunker:{...space.chunker,name:'other'}},{chunker:{...space.chunker,revision:'2'}},{chunker:{...space.chunker,configDigest:'sha256:fixture-2'}}]) {
    assert.notEqual(embeddingSpaceKey(space),embeddingSpaceKey({...space,...diff}));
    assert.equal(retrieve(a,{embeddingSpace:{...space,...diff}}).records.length,0);
  }
  assert.throws(()=>embeddingSpaceKey({...space,chunker:undefined}),/chunker/);
});
check('derived assertions lose eligibility after source correction or revocation', () => {
  const a=fresh(), derived=record('summary',{kind:'assertion',provenance:[{id:'fact-1',revision:1}]});
  put(a,derived);
  const query={candidates:[candidate(derived)],projection:{...projection,appliedSequence:2}};
  assert.equal(retrieve(a,query).records.length,1);
  put(a,record('fact-1',{revision:2,payload:{text:'source corrected'}}));
  assert.equal(retrieve(a,query).records.length,0);
});
check('cycles and unauthorized graph endpoints are ineligible', () => {
  const a=fresh(), hidden=record('hidden',{acl:{reference:'private-acl',watermark:1}}), edge=record('edge',{kind:'assertion',provenance:[{id:'fact-1',revision:1},{id:'hidden',revision:1}]});
  put(a,hidden);put(a,edge);
  assert.equal(retrieve(a,{candidates:[candidate(edge)]}).records.length,0);
  const cycle=record('cycle',{kind:'assertion',provenance:[{id:'cycle',revision:1}]});put(a,cycle);
  assert.equal(retrieve(a,{candidates:[candidate(cycle)]}).records.length,0);
});
check('tombstones block stale retrieval and cannot be resurrected', () => {
  const a=fresh(), tombstone=record('fact-1',{revision:2,state:'tombstone',deletionReason:'source withdrawal'});
  delete tombstone.payload;delete tombstone.embedding;
  put(a,tombstone);
  assert.equal(retrieve(a).records.length,0);
  assert.throws(()=>put(a,record('fact-1',{revision:3})),/resurrected/);
  assert.throws(()=>validateRecord({...tombstone,payload:{text:'retained'}}),/exclude payload/);
  assert.equal(a.sequence,2);
});
check('portable snapshots preserve embeddings, provenance, tombstones and receipts', () => {
  const a=fresh(), second=record('second',{provenance:[{id:'fact-1',revision:1}]});put(a,second);
  const tombstone=record('fact-1',{revision:2,state:'tombstone',deletionReason:'source withdrawal'});delete tombstone.payload;delete tombstone.embedding;put(a,tombstone);
  const snapshot=a.exportSnapshot(), b=new InMemoryAuthority(partition);b.importSnapshot(snapshot);
  assert.deepEqual(b.exportSnapshot(),snapshot);
  assert.deepEqual(put(b,tombstone),{revision:2,sequence:3});
  assert.equal(b.read(partition,'fact-1').state,'tombstone');
  assert.equal(b.read(partition,'second').embedding.space.revision,space.revision);
  assert.throws(()=>b.importSnapshot(snapshot),/empty authority/);
  assert.throws(()=>put(b,record('fact-1',{revision:3})),/resurrected/);
  assert.equal(JSON.stringify(snapshot.receipts).includes('Approved scheduling constraint'),false);
});
check('invalid imports are atomic and cannot rewrite deleted history', () => {
  const snapshot=fresh().exportSnapshot(), a=new InMemoryAuthority(partition);
  const bad=structuredClone(snapshot);bad.outbox[0].revision=9;
  assert.throws(()=>a.importSnapshot(bad),/history/);assert.equal(a.sequence,0);
  assert.equal(a.read(partition,'fact-1'),null);
  const missing=structuredClone(snapshot);missing.receipts=[];
  assert.throws(()=>a.importSnapshot(missing),/receipt is missing/);assert.equal(a.sequence,0);
  const foreign=structuredClone(snapshot);foreign.records[0].partition=other;
  assert.throws(()=>a.importSnapshot(foreign),/partition/);assert.equal(a.sequence,0);
  const resurrected=structuredClone(snapshot);
  resurrected.sequence=2;
  resurrected.records[0].revision=2;
  resurrected.outbox=[{...snapshot.outbox[0],state:'tombstone'},{...snapshot.outbox[0],sequence:2,revision:2}];
  assert.throws(()=>a.importSnapshot(resurrected),/history regresses/);assert.equal(a.sequence,0);
  a.importSnapshot(snapshot);assert.equal(a.sequence,1);
});
console.log(`${checks} Agent Memory contract checks passed.`);
