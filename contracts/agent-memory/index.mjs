/** Executable design contract. No network, durable storage or authentication. */
import {createHash} from 'node:crypto';
export const CONTRACT_VERSION = 1;
export const ROLE_CAPABILITIES = Object.freeze({
  authority: ['conditionalWrites', 'idempotency', 'transactionalOutbox', 'scopedReads', 'writerFencing'],
  graph: ['scopedPrefilter', 'watermarks', 'boundedTraversal'],
  lexical: ['scopedPrefilter', 'watermarks', 'lexicalSearch'],
  vector: ['scopedPrefilter', 'watermarks', 'embeddingSpaceIsolation'],
  blob: ['versionedReferences', 'contentChecksums', 'deletion'],
  lake: ['snapshotReads', 'schemaEvolution', 'deletionPropagation']
});
const kinds = new Set(['fact', 'assertion', 'decision', 'guidance']);
const states = new Set(['candidate', 'active', 'tombstone']);
const fail = message => { throw new Error(message); };
const isObject = value => !!value && typeof value === 'object' && [Object.prototype, null].includes(Object.getPrototypeOf(value));
const nonempty = value => typeof value === 'string' && value.trim().length > 0;
const integer = value => Number.isSafeInteger(value) && value >= 0;
const clone = value => JSON.parse(canonical(value));
export function canonical(value) {
  if (value === null || typeof value === 'boolean' || typeof value === 'string') return JSON.stringify(value);
  if (typeof value === 'number' && Number.isFinite(value)) return JSON.stringify(value);
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (isObject(value)) return '{' + Object.keys(value).sort().map(k => JSON.stringify(k) + ':' + canonical(value[k])).join(',') + '}';
  fail('Only finite JSON values are portable');
}
export function partitionKey(partition) {
  if (!isObject(partition) || !['tenantId', 'regionId', 'siteId'].every(k => nonempty(partition[k]))) fail('Invalid tenant/region/site partition');
  return canonical({tenantId: partition.tenantId, regionId: partition.regionId, siteId: partition.siteId});
}
export function qualifyAdapter(adapter, role, {production = true} = {}) {
  const required = ROLE_CAPABILITIES[role];
  if (!required) fail('Unknown adapter role');
  const missing = required.filter(k => adapter?.capabilities?.[k] !== true);
  if (production && role === 'authority' && adapter?.capabilities?.durable !== true) missing.push('durable');
  if (missing.length) fail(`${role} adapter missing: ${missing.join(', ')}`);
  return true;
}
export function embeddingSpaceKey(space) {
  if (!isObject(space) || !['provider', 'model', 'revision'].every(k => nonempty(space[k])) || !integer(space.dimensions) || space.dimensions < 1 || !['cosine', 'dot', 'l2'].includes(space.metric) || typeof space.normalized !== 'boolean' || !isObject(space.chunker) || !['name', 'revision', 'configDigest'].every(k => nonempty(space.chunker[k]))) fail('Invalid embedding space or chunker specification');
  return canonical({provider:space.provider, model:space.model, revision:space.revision, dimensions:space.dimensions, metric:space.metric, normalized:space.normalized, chunker:{name:space.chunker.name, revision:space.chunker.revision, configDigest:space.chunker.configDigest}});
}
export function validateRecord(record) {
  canonical(record);
  partitionKey(record.partition);
  if (record.schemaVersion !== CONTRACT_VERSION || !nonempty(record.id) || !integer(record.revision) || record.revision < 1 || !kinds.has(record.kind) || !states.has(record.state)) fail('Invalid record identity/state');
  if (!isObject(record.source) || !['system', 'id', 'version'].every(k => nonempty(record.source[k]))) fail('Source identity and version required');
  if (!isObject(record.acl) || !nonempty(record.acl.reference) || !integer(record.acl.watermark)) fail('ACL reference and watermark required');
  if (!Array.isArray(record.purposes) || !record.purposes.length || !record.purposes.every(nonempty)) fail('Permitted purposes required');
  if (!['observedAt', 'validFrom', 'expiresAt'].every(k => nonempty(record[k]) && Number.isFinite(Date.parse(record[k]))) || Date.parse(record.expiresAt) <= Date.parse(record.validFrom)) fail('Valid time and expiry required');
  if (!nonempty(record.retentionClass) || !Array.isArray(record.provenance) || record.provenance.some(p => !nonempty(p.id) || !integer(p.revision) || p.revision < 1)) fail('Retention and versioned provenance required');
  if (record.state === 'tombstone') {
    if ('payload' in record || 'embedding' in record || !nonempty(record.deletionReason)) fail('Tombstones exclude payload/embedding and require a reason');
  } else if (!isObject(record.payload)) fail('Record payload required');
  if (record.kind === 'guidance' && record.state === 'active' && (record.review?.approved !== true || !nonempty(record.review.release))) fail('Active guidance requires approved release');
  if (record.embedding) {
    embeddingSpaceKey(record.embedding.space);
    const vector = record.embedding.values;
    if (!Array.isArray(vector) || vector.length !== record.embedding.space.dimensions || vector.some(v => !Number.isFinite(v))) fail('Embedding vector does not match its space');
  }
  return true;
}

/** One process, one partition; mutation commits before returning. Not a database. */
export class InMemoryAuthority {
  constructor(partition) {
    this.partition = clone(partition);
    this.key = partitionKey(partition);
    this.capabilities = {conditionalWrites:true, idempotency:true, transactionalOutbox:true, scopedReads:true, writerFencing:true, durable:false};
    this.records = new Map(); this.receipts = new Map(); this.events = []; this.sequence = 0; this.writerGeneration = 1;
  }
  read(partition, id) {
    if (partitionKey(partition) !== this.key) fail('Partition denied');
    const record = this.records.get(id);
    return record ? clone(record) : null;
  }
  /** Trusted authority transfer; production must fence old writers at the store. */
  advanceFence({expectedGeneration, nextGeneration}) {
    if (!integer(expectedGeneration) || expectedGeneration !== this.writerGeneration || !integer(nextGeneration) || nextGeneration <= this.writerGeneration) fail('Writer fence conflict or regression');
    this.writerGeneration = nextGeneration;
    return this.writerGeneration;
  }
  /** Call only after trusted Context API authorization. expectedRevision=0 creates. */
  commit({idempotencyKey, expectedRevision, writerGeneration, record}) {
    // Even a previously successful operation cannot be acknowledged to a stale writer.
    if (!integer(writerGeneration) || writerGeneration !== this.writerGeneration) fail('Stale or missing writer generation');
    if (!nonempty(idempotencyKey) || !integer(expectedRevision)) fail('Idempotency key and expected revision required');
    validateRecord(record);
    if (partitionKey(record.partition) !== this.key) fail('Partition denied');
    const fingerprint = createHash('sha256').update(canonical({expectedRevision, record})).digest('hex');
    const prior = this.receipts.get(idempotencyKey);
    if (prior) {
      if (prior.fingerprint !== fingerprint) fail('Idempotency key reuse with different request');
      return clone(prior.result);
    }
    const current = this.records.get(record.id);
    if ((current?.revision || 0) !== expectedRevision || record.revision !== expectedRevision + 1) fail('Revision conflict');
    if (current && (current.kind !== record.kind || current.source.system !== record.source.system || current.source.id !== record.source.id)) fail('Record kind and source identity are immutable');
    if (current?.state === 'tombstone' && record.state !== 'tombstone') fail('Tombstone cannot be resurrected; create a separately authorized identity');
    if (current && record.acl.watermark < current.acl.watermark) fail('ACL watermark regression');
    // All validation precedes a single synchronous mutation. A production adapter
    // must transact record, receipt and outbox in one durable database transaction.
    const sequence = this.sequence + 1;
    const event = {sequence, writerGeneration, id:record.id, revision:record.revision, state:record.state, aclWatermark:record.acl.watermark};
    const result = {revision:record.revision, sequence};
    this.records.set(record.id, clone(record));
    this.events.push(event); this.sequence = sequence;
    this.receipts.set(idempotencyKey, {fingerprint, result});
    return clone(result);
  }
  outbox(partition, afterSequence = 0) {
    if (partitionKey(partition) !== this.key || !integer(afterSequence)) fail('Invalid outbox scope/cursor');
    return clone(this.events.filter(e => e.sequence > afterSequence));
  }
  /** Trusted administrative export. Contains personal data; encrypt and authorize. */
  exportSnapshot() {
    return clone({contractVersion:CONTRACT_VERSION, partition:this.partition, sequence:this.sequence, writerGeneration:this.writerGeneration, records:[...this.records.values()], outbox:this.events, receipts:[...this.receipts.entries()]});
  }
  /** Bootstrap only: never merge an old snapshot into an active authority. */
  importSnapshot(snapshot) {
    if (this.sequence || this.records.size || this.receipts.size || this.writerGeneration !== 1) fail('Import requires an empty authority');
    const data = clone(snapshot);
    if (data.contractVersion !== CONTRACT_VERSION || partitionKey(data.partition) !== this.key || !integer(data.sequence) || !integer(data.writerGeneration) || data.writerGeneration < 1 || !Array.isArray(data.records) || !Array.isArray(data.outbox) || !Array.isArray(data.receipts)) fail('Invalid snapshot envelope');
    const records = new Map(); const receipts = new Map();
    for (const record of data.records) {
      validateRecord(record);
      if (partitionKey(record.partition) !== this.key || records.has(record.id)) fail('Invalid snapshot partition/duplicate record');
      records.set(record.id, record);
    }
    if (data.outbox.length !== data.sequence) fail('Snapshot outbox is incomplete');
    const previous = new Map();
    data.outbox.forEach((event, i) => {
      if (event.sequence !== i + 1 || !records.has(event.id) || !integer(event.revision) || event.revision < 1 || !states.has(event.state) || !integer(event.aclWatermark) || !integer(event.writerGeneration) || event.writerGeneration < 1 || event.writerGeneration > data.writerGeneration || (i > 0 && event.writerGeneration < data.outbox[i - 1].writerGeneration)) fail('Invalid snapshot outbox');
      const prior = previous.get(event.id);
      if (event.revision !== (prior?.revision || 0) + 1 || (prior?.state === 'tombstone' && event.state !== 'tombstone') || (prior && event.aclWatermark < prior.aclWatermark)) fail('Snapshot history regresses');
      previous.set(event.id, event);
    });
    for (const record of records.values()) {
      const last = data.outbox.filter(e => e.id === record.id).at(-1);
      if (!last || last.revision !== record.revision || last.state !== record.state || last.aclWatermark !== record.acl.watermark) fail('Snapshot latest record differs from journal');
    }
    const receivedSequences = new Set();
    for (const entry of data.receipts) {
      if (!Array.isArray(entry) || entry.length !== 2 || !nonempty(entry[0]) || receipts.has(entry[0]) || !/^[a-f0-9]{64}$/.test(entry[1]?.fingerprint) || !integer(entry[1]?.result?.sequence) || entry[1].result.sequence < 1 || entry[1].result.sequence > data.sequence || !integer(entry[1].result.revision)) fail('Invalid snapshot receipt');
      const result = entry[1].result;
      if (receivedSequences.has(result.sequence) || data.outbox[result.sequence - 1].revision !== result.revision) fail('Snapshot receipt does not match event');
      receivedSequences.add(result.sequence);
      receipts.set(entry[0], entry[1]);
    }
    if (receivedSequences.size !== data.sequence) fail('Snapshot receipt is missing');
    this.records = records; this.receipts = receipts; this.events = data.outbox; this.sequence = data.sequence; this.writerGeneration = data.writerGeneration;
  }
}

function validateContext(context) {
  partitionKey(context.partition);
  if (!nonempty(context.subjectId) || !nonempty(context.purpose) || !integer(context.requiredSequence) || !integer(context.minimumAclWatermark) || !Number.isFinite(context.nowMs) || !Number.isFinite(context.authorityExpiresAtMs) || context.nowMs >= context.authorityExpiresAtMs) fail('Invalid or expired retrieval authority');
}
/** Query-scoped authorization must hold before candidate emission/external reranking.
 * This is not a promise about an ANN engine's internal physical filter order. */
export function planRetrieval({adapter, role, context, embeddingSpace}) {
  if (!['graph', 'vector', 'lexical'].includes(role)) fail('Unsupported retrieval role');
  qualifyAdapter(adapter, role);
  validateContext(context);
  if (role === 'vector') embeddingSpaceKey(embeddingSpace);
  return clone({partition:context.partition, subjectId:context.subjectId, purpose:context.purpose, requiredSequence:context.requiredSequence, minimumAclWatermark:context.minimumAclWatermark, ...(embeddingSpace ? {embeddingSpace} : {})});
}
/** Recheck authorized, prefiltered candidates before any model or reranker sees them.
 * authorize must implement current source ACL/release policy using trusted identity.
 * This helper does not authenticate callers or establish upstream completeness.
 */
export function admitCandidates({authority, context, projection, candidates, authorize, embeddingSpace}) {
  validateContext(context);
  if (typeof authorize !== 'function') fail('Trusted authorization evaluator required');
  if (partitionKey(projection.partition) !== partitionKey(context.partition) || !integer(projection.appliedSequence) || projection.appliedSequence < context.requiredSequence || !integer(projection.aclWatermark) || projection.aclWatermark < context.minimumAclWatermark) fail('Projection is outside scope or behind required watermark');
  const allowed = [], rejected = [];
  const check = (record, seen = new Set()) => {
    if (!record || seen.has(record.id)) return false;
    const next = new Set(seen).add(record.id);
    if (record.state !== 'active' || !record.purposes.includes(context.purpose) || Date.parse(record.validFrom) > context.nowMs || Date.parse(record.expiresAt) <= context.nowMs || authorize(clone(record), clone(context)) !== true) return false;
    return record.provenance.every(ref => {
      const parent = authority.read(context.partition, ref.id);
      return parent?.revision === ref.revision && check(parent, next);
    });
  };
  for (const candidate of candidates) {
    const record = authority.read(context.partition, candidate.id);
    let valid = record?.revision === candidate.revision && record.acl.watermark === candidate.aclWatermark && check(record);
    if (embeddingSpace) valid = valid && !!record.embedding && embeddingSpaceKey(record.embedding.space) === embeddingSpaceKey(embeddingSpace);
    if (valid) allowed.push(clone(record)); else rejected.push(candidate.id);
  }
  return {records:allowed, rejectedIds:rejected, appliedSequence:projection.appliedSequence, completeness:'candidate-set-only'};
}
