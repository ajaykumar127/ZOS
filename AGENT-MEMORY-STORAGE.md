# Agent Memory: portable storage architecture

## Trust Layer integration

Trust is enforced above the storage adapter boundary: retrieval requires tenant, user and purpose authorization against current authority; masking tokens remain scoped; revoked or expired sources cannot be restored through a stale projection. Feedback becomes a review proposal, never automatic retrieval eligibility or model training. See [Trust Layer and memory lifecycle](TRUST-LAYER.md).


Design recommendation · 13 December 2026 · Applies to V1 and V2

Agent Memory should be a governed service with a stable domain contract and replaceable storage adapters. Agents should never depend directly on a database SDK, storage URL, SQL dialect, graph query language or lakehouse catalog. Portability belongs at the service boundary and in the data model; it does not require every backend to provide identical behavior.

**Recommended first deployment: PostgreSQL with pgvector, plus regional object storage. Add Apache Iceberg over Parquet for historical analytics and evaluation when that workload justifies it.** Keep specialist graph/vector engines optional. This minimizes the number of systems that must be operated, secured, reconciled and recovered while preserving future technology choices. These are proposed production components; the browser prototype does not connect to them.

## 1. One logical memory, several storage responsibilities

Preserve the four existing memory namespaces: source facts, derived assertions, decisions/outcomes and reviewed reusable guidance. ERP remains the authoritative source for business records. The memory record store is authoritative for ZOS memory revisions, provenance and lifecycle, not for payroll or employment records.

| Storage role | Responsibility | Initial implementation | Replaceability boundary |
| --- | --- | --- | --- |
| Canonical record store | Memory identities, revisions, relationships, lineage, approval/release state, tombstones and durable change journal | PostgreSQL relational tables with bounded JSON fields | A qualified transactional adapter; never a silent downgrade to eventual lifecycle decisions |
| Object store | Documents, extracts and larger payloads, referenced by object version and checksum | Regional S3; approved site object store for V2 | S3, Azure Blob, GCS or customer object APIs through an adapter; verify actual semantics |
| Graph projection | Bounded relationship traversal and lineage queries | Indexed PostgreSQL node/edge tables | Neo4j or another qualified graph engine when graph workloads warrant it |
| Vector and lexical projections | Semantic candidates and exact terminology retrieval | pgvector and PostgreSQL full-text search | Qdrant, OpenSearch or other qualified indexes, independently of canonical storage |
| Analytical history | Cohort analysis, replay, evaluation and approved learning datasets | Initially governed exports; optional Iceberg/Parquet | Customer lakehouse or warehouse through a separate sink/query adapter |

A graph is the knowledge representation; it need not initially be stored in a dedicated graph database. Embeddings and search indexes are rebuildable projections. Preserve source references and derivation lineage so changing an embedding model or vector engine does not lose meaning. The financial ledger, workflow engine state and ERP action journal remain separate owning services.

```mermaid
flowchart TB
    AG[Agents and workflow activities] --> API[Agent Memory API\nTyped requests and evidence responses]
    SRC[ERP events and approved sources] --> ING[Ingestion and review\nProvenance, schema and version checks]
    ING --> API
    CP[Control plane\nSigned storage profiles and qualifications] -.-> GOV
    API --> GOV[Memory service\nIdentity, purpose, ACL, legal policy and freshness]
    GOV --> PORTS[Storage ports\nCapability checks and scoped adapter registry]
    subgraph CELL[One authorized region or customer site]
        PORTS --> REC[RecordStore\nCanonical memory records, revisions and tombstones]
        PORTS --> OBJ[ObjectStore\nDocuments and payload versions]
        PORTS --> QUERY[Graph, vector and lexical query adapters\nAuthorized candidates with projection watermarks]
        REC --> OUT[Transactional outbox\nReplayable changes and revocations]
        OUT --> PROJ[Projection workers\nIdempotent updates and deletion propagation]
        PROJ --> QUERY
        PROJ --> LAKE[LakeSink\nHistorical analytics and evaluation datasets]
        OBJ --> PROJ
        QUERY --> VERIFY[Current eligibility check\nProvenance, release, ACL and completeness]
        REC --> VERIFY
    end
    VERIFY --> RESPONSE[Scoped evidence response\nReferences, freshness and conflicts]
    RESPONSE --> AG
    LAKE --> LEARN[Learning candidates\nEvaluation and owner review]
    LEARN --> ING
    REC -. permitted metadata and acknowledgments .-> CP
    PG[Initial implementation\nPostgreSQL and pgvector] -. implements .-> REC
    PG -. implements .-> QUERY
    S3[Regional or site object storage] -. implements .-> OBJ
    ICE[Optional Iceberg and Parquet] -. implements .-> LAKE
```

The diagram repeats per authorized regional cell or customer site. Dashed implementation links show the starting stack, not required vendor dependencies. A control-plane profile contains references and qualification metadata, never database passwords or personnel payloads.

## 2. Stable API and portable records

The public API expresses domain operations: capture a source revision, propose an assertion, record an outcome, release guidance, retrieve scoped context, inspect lineage, revoke a record and export an authorized snapshot. Agents cannot activate guidance by writing directly to a database. Use versioned OpenAPI/JSON Schema contracts; typed SDKs are generated conveniences rather than the compatibility boundary.

Every record and edge carries a stable ZOS identifier; tenant, region and site; namespace; source identity/version; business-valid and observed times; schema version; payload reference/hash; ACL and purpose references; classification; provenance dependencies; review/release status; retention/deletion status; and record revision. Edges must preserve endpoint identifiers and their own provenance and access conditions. Do not assume a timestamp resolves concurrent source edits or that matching names establish an entity identity.

Keep provider-native row IDs and URIs inside adapter mappings. Use explicit types for time zones, decimals, nulls, identifiers and relationship direction. The export format includes schema, records, edges, tombstones, source/version references, ACL references, payload manifests and a consistent high-water mark. JSON Lines is suitable for interchange; Parquet suits bulk analytical export. Neither format alone supplies authorization, transactions or lineage semantics.

Embedding metadata includes model/version, dimension, distance metric, normalization, chunking version and source revision. Different embedding spaces must not share an index as if their distances were comparable. Re-embedding creates a new projection generation that is evaluated before promotion.

## 3. Adapter ports and capability qualification

Implement separate `RecordStore`, `ObjectStore`, `GraphIndex`, `VectorIndex`, `LexicalIndex` and `LakeSink` ports. One product may implement several ports. A customer can therefore retain their lakehouse while replacing the vector index, or deploy local PostgreSQL while keeping the same agents.

| Port | Required contract |
| --- | --- |
| RecordStore | Scoped reads; conditional revision writes; idempotency keys; atomic memory lifecycle change plus outbox record; tombstones; durable checkpointed export; enforced writer generation |
| ObjectStore | Versioned put/get references; checksum validation; scoped authorization; declared retention, deletion, encryption and residency behavior |
| Query indexes | Bounded queries; mandatory scope filters; result IDs/revisions; index generation and applied event/ACL watermarks; documented recall/consistency behavior |
| LakeSink | Idempotent batch manifests; schema mapping; checkpointed ingestion; retention/deletion propagation and verifiable job status |

An adapter advertises capabilities, but deployment requires conformance evidence for the exact backend/version/configuration. Include consistency level, transaction boundary, conditional-write semantics, filtering support, deletion behavior, maximum query bounds, checkpoint/export guarantees and deployment constraints. Feature availability is not sufficient evidence of correct implementation.

The planner matches a workload's requirements to qualified adapters. If a store lacks transactional lifecycle changes, it may qualify as a projection or lake sink while a separate record store retains authority. If a graph engine cannot enforce scope during traversal, reject that execution path. Optional semantic search may degrade to qualified lexical retrieval only when the workflow permits it; consequential workflows requiring missing facts remain held. Never silently drop tenant filters, freshness requirements or approval checks to make a query succeed.

Adapters translate a bounded query plan rather than exposing arbitrary SQL, Cypher or vendor expressions to agents. Declare maximum graph depth, node/edge budget, result limit, timeout and permissible predicates. Advanced capabilities can be optional extensions without expanding the portable baseline.

## 4. Write, read and deletion semantics

The write path validates source authority, schema, expected revision and applicable governance gates. Within the owning transactional store, commit the record change and outbox event together. External projection updates are asynchronous, idempotent and checkpointed; this is not a transaction spanning PostgreSQL, object storage and every index. Stage a large payload first, verify its checksum, then commit its reference. Garbage-collect abandoned staged objects conservatively.

On retrieval, authenticate caller and purpose, derive allowed tenant/site/source scope, and apply authorization in graph/vector/lexical queries. Revalidate candidate revisions against current tombstones, releases and permission watermarks before passing content to a reranker or model. This final check complements filtering; it does not authorize a global unrestricted search. Authorization constraints belong in the query contract. This does not mean every approximate-nearest-neighbor engine physically filters before internal index traversal; qualify filtered recall and use separate indexes or partitions when the isolation policy requires that boundary. Return evidence references, source completeness, conflicts, freshness, applied memory release and projection lag. Do not disguise an incomplete response as complete context.

PostgreSQL row security provides useful defense in depth, but table owners and privileged roles require particular care; use non-bypass application roles and test administrative boundaries. [PostgreSQL row security](https://www.postgresql.org/docs/current/ddl-rowsecurity.html).

A revocation creates a durable tombstone or ACL generation change. Enforcement points that have received it exclude affected material immediately; projection workers invalidate dependent edges, summaries, embeddings, caches and learning candidates. Physical purge follows the approved retention policy with acknowledgments for each store, replica and site. Backups, legal evidence retention and object versions require explicit handling rather than a misleading single “deleted” flag.

Lakehouse deletion also needs snapshot and file-lifecycle handling. Iceberg snapshots remain until expired; deleting from the current table view does not by itself remove every historical file. Apply retention-aware snapshot expiry and orphan-file maintenance, and prevent historical query access from bypassing current permissions. [Iceberg maintenance](https://iceberg.apache.org/docs/latest/maintenance/).

## 5. Best technology fit

| Technology | Recommended use for ZOS | Tradeoff and adoption condition |
| --- | --- | --- |
| PostgreSQL + pgvector | Default operational memory, source lineage, basic graph and semantic retrieval | Fewer failure boundaries and deployable in cloud/site profiles. Benchmark tenant filters, index maintenance and recovery; avoid assuming one shared index fits every tenant. |
| Object storage | Default document/payload foundation | Keep metadata/lifecycle authority elsewhere. Qualify versioning, encryption, residency and deletion for the actual storage service. |
| Apache Iceberg + Parquet | Preferred new analytical history format when portability across engines matters | Requires a compatible catalog, query engine and maintenance. Keep live permission/release decisions in the operational service. |
| Neo4j | Optional graph projection for complex repeated multi-hop questions | Adds a second service and projection consistency work; adopt after measured graph performance or developer productivity justifies it. |
| Qdrant | Optional specialist vector projection | Useful when vector retrieval needs independent capacity and tuning; qualify tenant filtering, backup and deletion paths. |
| Databricks / Delta Lake | Integrate where the customer already has a governed Databricks estate | Keep the existing analytical investment through an adapter; do not require migration to Iceberg solely for ZOS. |
| Snowflake / Iceberg tables | Integrate with a customer warehouse for analysis and approved data products | Qualify catalog, reader/writer and retention behavior; keep the interactive memory authority contract independent. |

pgvector documents exact and approximate search, filtering and tenant partitioning tradeoffs. Evaluate recall against exact authorized results using the actual source ACL selectivity; document counts alone do not establish a capacity threshold. [pgvector](https://github.com/pgvector/pgvector).

Neo4j supports bounded variable-length graph patterns; broad traversals can still generate expensive path searches. Qdrant offers payload partitioning and shard-based tenant placement, which remain configuration and enforcement responsibilities. [Neo4j paths](https://neo4j.com/docs/cypher-manual/current/patterns/variable-length-paths/), [Qdrant multitenancy](https://qdrant.tech/documentation/manage-data/multitenancy/).

Iceberg supplies table snapshots and optimistic concurrency through atomic metadata commits. This supports the proposed historical layer; it does not establish the ZOS cross-service authorization or workflow transaction contract. [Iceberg reliability](https://iceberg.apache.org/docs/latest/reliability/). Delta Lake and Snowflake Iceberg tables provide alternative integrations for existing enterprise estates. [Delta Lake](https://docs.databricks.com/aws/en/delta/), [Snowflake Iceberg](https://docs.snowflake.com/en/user-guide/tables-iceberg).

For an AWS-first V1, use a supported managed PostgreSQL deployment and regional S3, with pinned, tested extension versions. Evaluate Aurora PostgreSQL against ordinary managed PostgreSQL on compatibility, recovery, cost and workload results; it is an option, not a platform dependency. For V2, ship the same service contracts with a supported local PostgreSQL deployment and customer-approved object storage. Do not make a cloud warehouse or remotely hosted graph database mandatory for local operation.

## 6. V1, V2 and governance boundaries

Each tenant/site storage profile binds logical roles to physical adapters, approved regions, credential references, retention policy, capability qualification and a profile generation. V1 profiles live within regional execution cells. V2 receives signed profiles and uses local identities, storage and journals; outbound synchronization publishes only permitted events, metadata or aggregates.

The central directory is a locator and governance catalog, not an unrestricted global employee graph. Federation requires explicit authorization at each source and records which sites were unavailable. A disconnected site cannot know an unseen revocation: bounded offline authority and freshness windows remain mandatory. Process revocation watermarks before accepting stale learning events after reconnect.

Changing storage placement or processing purpose triggers the existing legal/privacy and security reassessment gates. Preserve access controls, lineage, human review, evidence export and incident suspension in both modes. No database choice, local deployment or regional dropdown establishes legal compliance by itself. The existing [EU AI Act control map](EU-AI-ACT-CONTROL-MAP.md) owns the legal duty mapping; this design provides implementation controls rather than a new legal interpretation.

## 7. Migration without rewriting agents

1. **Qualify the destination.** Pin the adapter/configuration and run contract, isolation, deletion, recovery and workload tests. Confirm type mappings and allowed placement.
2. **Create a consistent baseline.** Export at a named checkpoint with records, edges, tombstones, payload manifests, permissions and lineage. Continue changes through the durable journal.
3. **Backfill and replay.** Populate the destination idempotently, apply changes in scoped revision order, and track lag. Preserve delete precedence; later-arriving old revisions must not resurrect records.
4. **Shadow read.** Compare authorized facts, lineage, recall, latency, conflicts and watermark behavior. Differences in approximate rankings are evaluated rather than assumed identical.
5. **Fence and cut over.** Briefly quiesce affected writes if needed, drain to a checkpoint, enforce the new writer generation at the actual write boundary, then switch the tenant/site profile. A central generation bump alone cannot fence an offline old writer.
6. **Observe, then retire.** Retain a qualified rollback path only while current revocations and changes can be applied safely. Retirement includes credentials, old replicas, snapshots and evidence of purge.

For most migrations, the source remains the sole writer while the destination is a shadow projection. Independent application dual writes introduce partial failure and conflicting authority. A canonical-store migration needs controlled writer transfer; an index replacement usually needs only projection generation promotion.

## 8. Production acceptance and build sequence

Begin with the typed contracts and PostgreSQL/object adapters. Prove one tenant's source correction, reviewed guidance release, context retrieval and revocation end to end. Then certify a second backend for one role—such as a different object store or vector index—to prove the abstraction through an actual migration. Add analytical exports and specialist engines based on measured demand.

Conformance covers duplicate/out-of-order writes, conflicting revisions, missing dependencies, stale ACLs, deleted evidence, unauthorized endpoints on graph edges, filter selectivity, partial projection failure, crash recovery, checkpoint replay, schema upgrades, embedding changes and disconnected-site synchronization. Include negative tests for cross-tenant and revoked retrieval.

Measure p95/p99 retrieval latency, authorized recall, index lag, revocation propagation, purge backlog, recovery time, storage growth and cost per accepted workflow. Establish targets from representative workflows and data sizes rather than vendor headline benchmarks. Preserve the original ability to explain which evidence, authority, memory release and storage generation informed a decision.

## 9. Included design scaffold

The interactive prototype exposes **Agent Memory → Storage architecture** with tenant-scoped design profiles, custom adapter candidates and an exportable manifest. Every candidate remains unqualified; selecting one does not move data or change legal or memory eligibility.

[`contracts/agent-memory/`](contracts/agent-memory/) contains an executable contract scaffold with a non-durable reference authority, capability checks, portable envelopes, snapshots and retrieval admission. See its [README](contracts/agent-memory/README.md) for boundaries and usage. It is separate from browser local storage and does not implement PostgreSQL, lakehouse or other production drivers. The next implementation milestone is a PostgreSQL adapter plus a second qualified projection or object adapter, verified against the same contracts.
