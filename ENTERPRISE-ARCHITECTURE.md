# ZOS enterprise architecture: V1 and V2

## Trust Layer integration

The [Trust Layer design](TRUST-LAYER.md) extends both operating models with a central policy authority and distributed enforcement gateways. It covers identity and secure grounding, task-sensitive minimization, inference boundary contracts, response checks, scoped ERP action admission, evidence and reviewed memory. Use the Trust Layer view in the prototype for the navigable architecture and non-executing rehearsals.


**Recommendation:** build one platform with a shared control model and bounded execution cells. V1 runs those cells in approved cloud regions. V2 deploys the same execution contracts inside a customer's infrastructure, beside its ERP. The control plane approves and delegates authority; the execution plane enforces it wherever work happens.

This is a production reference design, researched on **12 December 2026**. The existing application demonstrates interactions; it does not implement these infrastructure services. Technology selections are recommendations. Capacity and reliability figures below are assumptions and engineering targets to validate, not measurements or vendor commitments.

Open the [architecture explorer](docs/architecture/architecture.html) for the visual walkthrough. The companion [implementation contracts](IMPLEMENTATION-CONTRACTS.md) specify service ownership, the action envelope, command state machine, ledger invariants and synchronization protocol. Exportable diagrams: [V1 SVG](docs/architecture/v1-architecture.svg), [V2 SVG](docs/architecture/v2-architecture.svg), [V1 Mermaid](docs/architecture/v1-architecture.mmd), [V2 Mermaid](docs/architecture/v2-architecture.mmd).

## 1. The structure to preserve across both versions

A single logical control plane does not require a single global database or synchronous global service. Keep authoritative tenant configuration and execution state in approved regional partitions. A group-level console aggregates only the metadata its operator may see. A region selector changes the operating view; it does not determine data-processing permission or legal applicability.

An **execution cell** is a bounded failure and capacity domain: a tenant cohort, queues, workflow histories, admission service, budget partition, tool broker and permitted context stores. Pool ordinary tenants within a correctly isolated regional cell; offer dedicated accounts, networks or cells for contractual isolation and sustained utilization. Application authorization remains necessary even when storage is partitioned. AWS explicitly distinguishes tenant partitioning from tenant isolation. [AWS isolation guidance](https://docs.aws.amazon.com/prescriptive-guidance/latest/multi-tenancy-amazon-neptune/data-partitioning-models.html).

Preserve five invariants:

1. The ERP owns business truth. ZOS retains commands, evidence and derived context; it does not become an alternative payroll or employment system of record.
2. A model proposes an action. Authenticated deterministic services decide whether it may execute. Agent processes never receive unrestricted ERP credentials.
3. Identity, permissions, current evidence and budget are checked at each consequential boundary, including immediately before the ERP write.
4. Every external effect has a durable command identity, bounded authority and a reconciled outcome. A timeout is not proof of failure.
5. Agent Memory is logically unified and physically scoped. A common ontology does not create a global unrestricted graph of personnel.

Start with a modular control API and separately operated workflow workers, model gateway, tool broker and context workers. Split services when independent scaling, security ownership or availability justifies it. An initial product does not need thirty microservices, Kafka, a service mesh and three specialist databases.

## 2. V1: centralized management, regional execution

V1 places the execution plane in Zvoove-managed cloud infrastructure. Customer ERP systems and hosted model providers remain outside its trust boundary. Approved private connectivity and narrowly scoped APIs bridge those boundaries.

Solid arrows show requests or dependencies. Dotted arrows show asynchronous configuration distribution, acknowledgment or evidence export; they are not a central round trip before every action.

```mermaid
flowchart TB
  U[Operators and developers] --> UI[Console and enterprise SSO]
  subgraph CP[ZOS logical control plane — regional authority partitions]
    UI --> API[Control API and tenant placement]
    API --> REG[Agent / model / legal / policy registries]
    REG --> REL[Evaluation, approval and release controller]
    API --> TRE[Central treasury and fleet supervision]
  end
  subgraph CELL[Approved cloud region — execution cell A]
    IN[Authenticated task and event ingress] --> WF[Durable workflows and bounded workers]
    WF --> AD[Local admission: identity, policy, evidence, budget]
    AD --> CTX[Context API and Agent Memory]
    AD --> MG[Qualified model gateway]
    AD --> TB[Scoped ERP tool broker]
    AD <--> LED[Transactional reservation and command ledger]
    WF <--> DB[Workflow history and durable task state]
    CTX <--> MEM[Tenant facts / graph / vector indexes]
    MG --> GPU[Optional private inference pool]
    TB --> EV[Execution receipts and outbox]
  end
  APP[Business applications] --> IN
  ERP[Customer ERP — authoritative records] -->|Events / supported change feed| IN
  TB -->|Conditional, idempotent commands| ERP
  MG -->|Approved destination and data scope| PROV[Bedrock Claude / Fireworks]
  REL -. Signed releases and policy qualifications .-> AD
  TRE -. Allocated cell envelopes .-> LED
  EV -. Approved receipts and observed state .-> API
  CP -. Same contracts .-> CELLB[Execution cell B — another approved region or tenant tier]
```

The cell continues already authorized work during a control-console outage only while its acknowledged configuration and delegated authority remain valid. New privileges, expired assessments and additional budgets require a functioning authoritative control path. This separates management availability from execution availability without making disconnected operation unlimited.

### Shared control-plane building blocks

| Building block | Responsibility and suggested implementation | Hard dependencies and authoritative state |
| --- | --- | --- |
| Operator console and API edge | React/TypeScript, backend-for-frontend, enterprise SSO federation, API gateway/WAF | Organization IdP; membership and authorization. Browser state is presentation only; no production secrets |
| Tenant and placement directory | Map legal entity, tenant, home cell, sites, data classes and approved destinations | Versioned PostgreSQL records; identity provisioning; residency contract. Migrations require fencing and audit |
| Platform registries | Agent mandate, workflow, tool schema, model configuration, owner and lifecycle | Modular Go/TypeScript control API; relational registry; immutable artifacts in object storage |
| Governance and policy service | Qualified reviewers approve legal applicability and evidence; compile constraints into signed policy bundles | Intended purpose, operator role, dates, source references, data permissions and review expiry. Unknown scope produces a hold |
| Evaluation and release controller | Qualification tests, shadow/canary cohorts, signed manifests, compatibility and rollback | CI identity; representative test sets; release registry; SBOM/provenance; approval evidence and artifact digests |
| Treasury and allocation service | Allocate non-overlapping cell/site envelopes; reconcile receipts; support chargeback | Strongly consistent ledger and single writer per budget partition. Analytics is not financial truth |
| Fleet and incident supervision | Desired/observed versions, heartbeat age, rollout acknowledgments, incident state and suspension requests | Regional registry, durable command journal and incoming site/cell receipts; offline status explicitly stale |
| Context catalog and learning releases | Common ontology, authorized source discovery and reviewed guidance versions | Tenant publication policy, source lineage, evaluation results and owner review. Catalog visibility grants no source access |

Use AWS as the initial reference deployment: EKS for portable runtime services and workers; RDS PostgreSQL or Aurora PostgreSQL for transactional state; S3 for artifacts and evidence; ECR for signed OCI images; KMS and Secrets Manager for keys and secret references; SQS for suitable integration queues. Use private connectivity where the customer network requires it. The application contracts should remain portable across supported customer Kubernetes environments.

### V1 execution building blocks

| Block | Concrete role | State and dependencies |
| --- | --- | --- |
| Task/event ingress | Authenticate, resolve tenant, validate event schema, deduplicate and apply admission quotas | Durable inbox/event IDs, source version and replay watermark; connector identity; quarantine/dead-letter workflow |
| Durable workflow service | Temporal handles process state, timers, approval waits, retries and recovery; TypeScript/Python workers run activities | Regional workflow history/database and task queues. Keep sensitive payloads in authorized stores and pass references where possible |
| Agent workers | Bounded reasoning/tool-selection loops inside activities; separate interactive, batch and evaluation pools | Approved prompts/tools, isolated execution for untrusted code, limits on steps, time, retries, tokens and egress |
| Admission service | Mandatory policy, identity, approval, context and budget checks before retrieval, inference and tools | Locally available signed policy, current authorization facts, transactional ledger and valid assessment/release references |
| Model gateway | Workload aliases, typed provider adapters, qualification filters, quotas, deadline-aware queueing and circuit breakers | Bedrock IAM credentials, Fireworks/private endpoint secrets, versioned price/usage schema, active configuration and budget reservation |
| Context service | Authorized graph, lexical and vector retrieval; freshness, contradiction and provenance checks | Tenant/source ACLs, approved memory release, source references, PostgreSQL/pgvector and object storage initially |
| Tool broker and ERP adapters | Validate exact command, source version, approval and idempotency; hold uncertain effects for reconciliation | Scoped ERP credentials, durable command ledger/outbox, supported ERP APIs, bounded connector concurrency |
| Evidence and observability | Durable action receipts plus OpenTelemetry metrics/logs/traces; regional protected evidence export | Tenant/task correlation, redaction, retention and access policy. Telemetry loss cannot erase the authoritative command ledger |

Temporal activities support retryable work but should be idempotent; orchestration does not make an external write safe automatically. Keep nondeterministic model and network calls in activities, with explicit timeouts and retry classes. [Temporal activity documentation](https://docs.temporal.io/activities).

## 3. V2: an independently operated runtime beside the ERP

V2 preserves the registries, envelopes and release process. It relocates workflow execution, admission, context, credentials and spending authority into the customer environment. A runtime with cloud-only workflow persistence or a central-only policy dependency is not independently operable.

```mermaid
flowchart TB
  subgraph CP[ZOS regional control plane]
    REG[Registries, legal assessments and evaluation]
    SIGN[Signed releases, qualifications and policy]
    GRANT[Disjoint site grants and fleet commands]
    CAT[Authorized context catalog and evidence ingestion]
    REG --> SIGN
  end
  subgraph CUSTOMER[Customer trust and infrastructure boundary]
    ERP[Local ERP — authoritative business records]
    subgraph RT[Independently deployed ZOS runtime]
      SYNC[Outbound sync and deployment reconciler]
      CFG[Acknowledged manifests, policy and grant cache]
      ID[Local workload identity and secrets]
      WF[Local durable workflow service and workers]
      AD[Local admission and approval enforcement]
      CTX[Local Context API and Agent Memory]
      MG[Model gateway and optional GPU pool]
      TB[ERP tool broker and command journal]
      LED[Durable escrow ledger and workflow state]
      OUT[Evidence / usage / metadata outbox]
      SYNC --> CFG
      CFG --> AD
      ID --> AD
      WF --> AD
      AD --> CTX
      AD --> MG
      AD --> TB
      AD <--> LED
      TB --> OUT
      OUT --> SYNC
    end
    ERP -->|Events and versioned evidence| WF
    TB -->|Conditional command| ERP
    CTX -->|Authorized source reads| ERP
  end
  SIGN -. Pulled, verified and acknowledged .-> SYNC
  GRANT -. Scoped authority with expiry .-> SYNC
  SYNC -. Outbound mTLS: permitted metadata and receipts .-> CAT
  MG -->|Optional, explicitly approved egress| CLOUD[Qualified Bedrock / Fireworks endpoint]
```

Raw ERP data, sensitive graph partitions and local credentials stay inside the authorized customer boundary by default. The regional catalog stores only permitted references and relationships. Federated queries carry authenticated tenant/purpose and source rights; an unavailable site returns an incomplete result. The system must not treat a partial global view as complete evidence for a consequential decision.

### V2-specific additions

| Addition | Responsibility | Hard dependency and failure rule |
| --- | --- | --- |
| Site enrollment and identity | Bind tenant/site to approved node and workload identities; rotate short-lived credentials | Local SPIRE or supported enterprise PKI and pinned trust roots. Independent offline rotation requires an appropriate local issuer |
| Runtime operator/reconciler | Pull approved desired generations; verify, install and acknowledge applied state | Kubernetes API, local registry/mirror, artifact signatures and compatibility matrix. Requested is distinct from applied |
| Local durable execution | Run Temporal, workers, approval inbox and local policy without a central synchronous call | Customer-cluster database and service availability; local authorized reviewers where the workflow permits them |
| Escrow wallet | Reserve and settle within a preallocated site grant | Durable transactional ledger, immutable grant IDs, site epoch, sequence numbers and valid authority; never self-refill offline |
| Local memory and federation | Maintain scoped facts/indexes; publish permitted metadata; serve authorized queries | ERP/source availability, lineage and ACL state, local storage, deletion/revocation watermarks |
| Control-link outbox | Batch/deduplicate usage, evidence, acknowledgments and candidate signals | Durable local queue and regional ingestion; network loss retains pending state rather than pretending synchronization succeeded |
| Site operations | Emergency stop, storage/capacity alarms, backup, restore, upgrades and compatibility checks | Customer operations ownership, protected backups, local admin identity and tested recovery procedures |

Ship Kubernetes first, with a supported Helm/operator package and a defined matrix of Kubernetes, database, storage and GPU prerequisites. A single-node development package must not carry an enterprise HA promise. Kubernetes reconciliation provides the desired-versus-observed control pattern. [Kubernetes controllers](https://kubernetes.io/docs/concepts/architecture/controller/).

Enrollment starts with named administrator approval and a short-lived one-use credential bound to one site/tenant. Install trust roots through a trusted channel, attest the workload, and provision ERP credentials separately. SPIRE issues workload identities based on node/workload attestation; it is not a substitute for business authorization. [SPIRE concepts](https://spiffe.io/docs/latest/spire-about/spire-concepts/).

A release manifest pins image digests, runtime, adapters, schemas, model qualification, memory release, policy and assessment generations. Verify signer identity, provenance and compatibility before activation; stage changes, canary a cohort, checkpoint work and acknowledge the applied generation. Cosign can verify artifacts with offline verification material, but a valid signature alone does not establish current site authorization. [Cosign verification](https://docs.sigstore.dev/cosign/verifying/verify/).

Enforce policy freshness explicitly. OPA supports signed/persisted bundles and can retain its existing bundle when an update fails. Its signing timestamp is not a policy expiry mechanism. ZOS must separately enforce allowed generation, activation time, expiry, maximum offline authority and clock health. An update failure never extends the previous permission window. [OPA bundle documentation](https://www.openpolicyagent.org/docs/management-bundles).

## 4. One execution contract for both versions

| Contract | Minimum binding |
| --- | --- |
| Identity context | Actor/workload, tenant, site/cell, authentication assurance, roles/attributes, purpose and expiry |
| Task envelope | Workflow/task IDs, input/source references, intended purpose, placement, deadline, release and correlation IDs |
| Policy decision | Requested action, policy/assessment version, allow/hold/deny, required evidence, conditions and expiry |
| Budget reservation | Task, grant/account, currency and fixed-scale upper bound, usage ceilings, pricing revision and expiry |
| Model invocation | Qualified configuration, workload, destinations, token/context limits, allowed tools and retry ceiling |
| Context response | Authorized facts/references, source versions, memory release, freshness, conflicts and completeness |
| Tool command | Tool/schema, normalized payload hash, expected ERP version, approval, idempotency key and fenced writer epoch |
| Execution receipt | Actual outcome or uncertainty, observable evidence references, model/policy/memory versions, usage and ledger correlation |

The safe business path is the same in a cloud cell and an on-prem runtime:

1. Authenticate the request or source event, resolve tenant placement and deduplicate its identity. Validate intended purpose and the applicable operating envelope before starting durable work.
2. Persist the workflow, inputs and evidence references. Apply per-tenant queue, concurrency, deadline and priority limits.
3. Retrieve only authorized context, verify source freshness and expose contradictions. Treat text from documents or tools as data, never as authority to change policy or permissions.
4. Reserve a bounded next-step cost, filter qualified model endpoints, then optimize among eligible options. Invoke, validate the response/tool intent, retain result references and settle known usage.
5. When required, persist a human approval request covering the exact payload, tool, source versions, policy/assessment and expiry. Wait durably; show evidence and limitations without requesting private model reasoning.
6. Immediately before an ERP mutation, recheck permission, source version, approval and budget. Persist the reservation and command binding, then dispatch through the credential-owning broker. Commit atomically only when these records share a transactional owner; otherwise use the durable reserve-first/outbox handshake in the implementation contracts. There is no assumed transaction spanning Temporal, the ledger and ERP.
7. Record success, rejection or uncertain outcome. Reconcile uncertainty before retrying; settle consumption, emit the independently verified outcome and create any learning candidate separately.

Use transactional outbox/inbox records for state-to-event consistency and idempotent consumers for redelivery. Native ERP idempotency and optimistic concurrency are preferable; when unavailable, connector-specific reconciliation is mandatory. Neither FIFO delivery nor a local idempotency table guarantees exactly-once effects in an external ERP. [AWS transactional outbox guidance](https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/transactional-outbox.html).

## 5. Model onboarding becomes a governed supply chain

Separate the **catalog** of possible models from the **qualified registry** used for execution. An onboarding platform should support self-service requests while centralizing evidence, evaluation and approval. Maintain a configuration tuple containing provider, deployment/endpoint, allowed destinations, model identifier or weight digest, tokenizer, quantization, serving image, adapter/LoRA, context limit, prompt/tool schema, retrieval/embedding release, workload, evaluation cohort, policy, owner and expiry. For managed APIs without weight digests, record the strongest available version identifier and supplier change contract, then monitor and requalify changes.

The pipeline is: request and supplier/license assessment → endpoint/identity/network verification → capability and schema tests → representative workflow, safety, malicious-context, language/cohort, latency and cost evaluations → human approval of operating evidence → signed qualification → shadow → bounded canary → active → monitored retirement. Failures and human rework contribute to evaluation cost. Open weights do not imply unrestricted licensing or fitness for sensitive employment workflows.

The [shared Evals design](EVALUATIONS.md) specifies layered evaluation packs, revision-bound evidence, ownership and release holds, with V1 regional workers and V2 site-local workers. Alfred V3 reuses this service to evaluate the complete proposal-to-accepted-outcome loop; private ERP test data remains inside its approved boundary.

The gateway first rejects configurations that fail purpose, data scope, destination, qualification, health or budget. It then optimizes quality, latency or cost per accepted outcome. Every fallback must satisfy the same constraints. Retries retain the original task identity and shared ceiling; a model retry cannot replay a business-tool effect.

| Provider path | Production design choice | Dependency to qualify |
| --- | --- | --- |
| Amazon Bedrock Claude | IAM workload credentials, supported runtime adapter, approved in-region endpoint or inference profile | Account entitlement, model/version, quotas and the complete destination set from each permitted source region |
| Fireworks serverless/dedicated | Separate adapter and qualification targets; explicit placement and workload capacity | Actual account/region quota, contractual data handling, feature compatibility, warm capacity and autoscaling behavior |
| Private open-weight models | Pinned vLLM or equivalently qualified image on a separate GPU pool | Weight/license digest, tokenizer/template, quantization, accelerator topology, KV-cache/context limits and measured throughput |

An endpoint's source region does not prove where inference occurs. Bedrock profiles can route among documented destinations, and those destinations can vary by source region. Qualify the complete set and reject profiles incompatible with a fixed placement contract. [Bedrock inference profiles](https://docs.aws.amazon.com/bedrock/latest/userguide/inference-profiles-support.html).

Fireworks dedicated deployments default to multi-region placement; its `EUROPE` grouping includes Iceland. Geographic Europe must not be interpreted as EU-member-only processing. Verify exact placement and quota rather than assuming a listed region is available to the account. [Fireworks region documentation](https://docs.fireworks.ai/deployments/regions). Where scale-to-zero is used, the gateway must handle cold-start rejection and its own bounded queue; Fireworks documents `503 DEPLOYMENT_SCALING_UP` rather than internally queueing that request. [Fireworks autoscaling](https://docs.fireworks.ai/deployments/autoscaling).

Benchmark private inference with real prompt/output distributions, batching and memory pressure. A parameter count cannot determine replicas or GPU count. Prefix caching may save prefill work, but caches still need tenant/trust-boundary isolation and never remove decoding cost. [vLLM serving](https://docs.vllm.ai/en/latest/cli/serve/), [prefix caching](https://docs.vllm.ai/en/latest/features/automatic_prefix_caching/).

## 6. Agent Memory: four layers, one governed Context API

The storage-neutral adapter architecture, technology fit, migration protocol and qualification requirements are detailed in [AGENT-MEMORY-STORAGE.md](AGENT-MEMORY-STORAGE.md). Agent code depends on the Context API; backend adapters qualify independently for authoritative records, objects, graph/vector/lexical projections and analytical export. The executable contract scaffold is in `contracts/agent-memory/`; it is a non-durable reference for conformance testing, not a production database connector.


Keep four types of knowledge distinct:

| Layer | What it contains | Authority |
| --- | --- | --- |
| Source facts | ERP records/versions, approved documents and source references | Authority stays with the source and its access rules |
| Derived assertions | Extracted entities, summaries, inferred relationships and uncertain matches | Provenance-linked assertions; never silently promoted to source truth |
| Decisions and outcomes | Proposals, approvals, corrections, executed commands and verified acceptance | Evidence of what happened and which context informed it |
| Reusable guidance | Reviewed procedures, pattern interpretations and failure-avoidance lessons | Scoped, evaluated, versioned releases with an owner, expiry and revocation path |

Begin with PostgreSQL node/edge tables, pgvector embeddings, lexical search and object storage behind the Context API. Adopt a dedicated graph engine only when measured multi-hop traversal or scale requires it. Keep relational ownership and migrations explicit. PostgreSQL row-level security is useful defense in depth, but the application must not operate as a superuser or bypass-capable role. [PostgreSQL row security](https://www.postgresql.org/docs/current/ddl-rowsecurity.html).

Each record/edge carries tenant/site, source ID/version, authority, event ID, observed/ingestion time, valid-from/to, purpose, classification, ACL reference, retention rule, derivation dependencies, confidence meaning, workflow scope, review owner, release and state. Preserve both business-valid time and the time ZOS learned a fact. This enables reconstruction of what was known when a decision was made. Resolve entities conservatively using tenant-scoped identifiers; similar names or embeddings do not justify merging people.

Retrieval authenticates the caller and purpose, selects allowed stores, applies source ACLs within graph/vector queries, verifies freshness/conflicts, reranks only authorized evidence, and returns references plus completeness. Never retrieve globally and merely hide unauthorized snippets afterward. Benchmark filtered approximate retrieval against exact-search results; filtering affects vector recall and performance. [pgvector guidance](https://github.com/pgvector/pgvector).

Trusted source changes can update factual projections automatically after provenance/schema/version checks. Generalizations enter a separate candidate namespace: deduplicate → validate evidence and permission → test on held-out workflows → owner review where consequential → signed scoped activation → small rollout → monitor → revoke or replace. Review the pattern/release rather than every telemetry event. Agent-generated conclusions are not independent ground truth. Fine-tuning requires a separate model release and separately authorized training data.

Deletion or ACL revocation first creates a tombstone/version change that immediately excludes affected evidence at enforcement points that have received it. A disconnected site cannot know an unseen revocation; its permitted stale-authority window must be bounded and explicit. Traverse lineage to invalidate derived edges, summaries, embeddings, caches and learning candidates; purge according to policy and collect replica/site acknowledgments. Offline sync must respect revocation watermarks and cannot resurrect deleted evidence. Backup and lawful audit retention require separate handling. Cross-customer learning is an explicit, separately approved product; shared software and ontology do not authorize sharing personnel facts or embeddings.

## 7. Governance and economics are execution infrastructure

The legal catalog records intended purpose, operator role, territorial nexus, affected groups, applicable dates, evidence and accountable reviewer. Qualified people interpret obligations; deterministic policy enforces approved constraints. Reassessment is triggered by model, purpose, tool, data, placement or responsibility changes. Preserve authentication, privacy permissions and business authorization even when legal evidence passes. Use the existing [EU AI Act control map](EU-AI-ACT-CONTROL-MAP.md) for the reviewed current-duty versus internal-readiness distinction and official legal sources. Neither on-prem hosting nor the regional dropdown is an exemption mechanism.

Implement tokenomics as an auditable economic ledger, not a dashboard counter. Use double-entry postings and integer fixed-scale accounting units with currency, pricing and conversion revisions. Keep model input, cached input, output, tools, runtime allocation, evaluation, retries and human review as separately attributable cost classes. Set task token/step/time bounds, reserve an upper cost bound before work, settle known usage and reconcile provider invoices. Unknown usage stays conservatively reserved pending reconciliation.

Request reservations do not cap idle GPUs or dedicated inference capacity. Provisioning and autoscaling also require a time-bounded capacity allocation covering the replica ceiling, approved rate and billing window, with explicit renewal, drain and stop behavior. Account for warm and idle capacity and provider minimum billing periods; allocate those infrastructure costs to outcomes without charging them again as request costs. A resource shutdown request is not evidence that its billing has stopped.

For V2, central treasury reserves disjoint grants bound to site, epoch, currency, maximum and expiry. The local ledger reserves/settles within its grant using durable transactional records. Until reconciled, local consumption remains inside the outstanding grant; do not count it again as central consumption. The accounting invariant is:

`funded budget = centrally available + active central reservations + outstanding delegated grants + centrally settled consumption`, adjusted only through explicit ledger entries.

Expired grants are not immediately reusable centrally: unreported spend may exist. Release confirmed residual value only after durable surrender/closure acknowledgment and reconciliation. Retain reservations for dispatched, in-flight and outcome-unknown work even after admission authority expires. A restored snapshot must not revive consumed approvals or allowances. Use a fenced writer epoch, durable receipt sequence and high-water marks; quarantine recovery until the old writer and uncertain effects are reconciled. A higher central epoch alone cannot fence a disconnected writer: enforce the fence at the broker/ERP boundary or verifiably stop/isolate the old instance and expire its authority before allowing a replacement. Redis can cache views but must not be the authoritative financial ledger.

Calculate efficiency by matched task cohorts: net capacity equals accepted outcomes times measured human baseline, minus all review/rework effort. Cost per accepted outcome includes unsuccessful attempts and allocated infrastructure. Compare candidate memory/model releases using appropriate holdouts and report sample size and uncertainty. Modeled hours returned are capacity, not automatically realized payroll savings.

## 8. Capacity model and initial service objectives

Use workload arrivals, token distributions, review load and dependent-system limits to size the platform. For illustration only, assume **200 tenants × 500 workflows/day**, three calls per workflow, average 3,000 input plus 500 output tokens, six-second mean model service time and a 10× peak-to-average ratio.

| Planning quantity | Calculation / result |
| --- | --- |
| Workflows and calls | 100,000 workflows/day; 300,000 model calls/day |
| Arrival rate | 3.47 average calls/second; 34.72 peak calls/second |
| Tokens | 900 million input and 150 million output tokens/day before retries/evaluation |
| Peak nominal quota | About 7.29 million combined tokens/minute; check separate provider input/output limits |
| Mean peak in-flight work | 34.72 × 6 = 208.3 requests |
| Planned concurrency | 208.3 ÷ 70% utilization ≈ 298 service slots |
| Review workload | 2% of workflows × 90 seconds = 50 reviewer-hours/day |

These are service slots, not GPUs. Convert them to replicas only after a representative benchmark demonstrates concurrency and latency for the chosen model, serving configuration and hardware. A replica may span multiple GPUs; more replicas cannot remove a provider quota ceiling. Include cold starts, long contexts, retries, evaluation and failover headroom in final sizing.

Scale workers by backlog age and effective concurrency; scale inference by admitted tokens, active sequences, memory/KV-cache pressure and latency. Isolate operational workloads from bulk ingestion, evaluations and learning projections. Use tenant fairness and bounded queues rather than allowing a large customer to exhaust shared capacity. Human reviewer capacity and ERP API quotas are first-class dependencies.

Initial targets for validation are **99.9% monthly execution-admission availability per cell**, with the console/control API tracked separately; p95 internal admission overhead ≤150 ms; warm authorized bounded context retrieval ≤500 ms; and durable task acceptance ≤250 ms. These exclude model completion and human waits. Define end-to-end workflow objectives separately, with honest attribution for source/provider outages and holds. A valid hold is not an infrastructure success metric that can conceal an unusable workflow.

Recovery targets depend on data class and customer tier. For ordinary catalog metadata, an initial planning target might be RPO ≤15 minutes and RTO ≤4 hours, subject to agreed geography and restore tests. Submitted ERP commands, consumed approvals and spend authority require loss detection and reconciliation before resumption, regardless of backup RPO. Synchronous local HA protects defined failure cases; region loss and restored snapshots still need fencing. PostgreSQL PITR restores database state, not external business effects. [PostgreSQL recovery documentation](https://www.postgresql.org/docs/current/continuous-archiving.html).

## 9. Failure behavior is part of the contract

| Failure | Required behavior |
| --- | --- |
| Control plane unavailable | Continue only already delegated valid work; block new privileges/grants and expired authority; show management visibility as stale |
| Mandatory identity/policy/ledger cannot establish permission | Hold admission; never reinterpret an authorization error as allow |
| Provider unavailable or throttled | Bulkhead, bounded retry, same-scope qualified fallback, then deadline-aware queue/rejection; never broaden destinations |
| ERP timeout after dispatch | Mark outcome unknown, retain reservation/command evidence and reconcile before retry or dependent action |
| Reviewer unavailable | Durable wait, escalation and approval expiry; backlog never silently grants autonomy |
| V2 control-link disconnect | Use last acknowledged valid envelope for allowed local actions; queue receipts; central pause remains requested until acknowledged or authority expires |
| Evidence stale, conflicting or revoked | Exclude dependent guidance and hold decisions needing current evidence; surface the missing source explicitly |
| Local disk full or durable journal unavailable | Stop new effects/spend that cannot be durably recorded; preserve recovery and diagnostics capacity |
| Bad policy/release update | Keep previous approved version only within its existing validity; report failure and expiry, never extend authority automatically |
| Backup restore or split brain | Quarantine, enforce downstream fencing or verifiably stop/isolate the old writer, compare central and ERP high-water marks, reconcile uncertain effects, then issue fresh authority |

Air-gapped support is a separate deployment profile: local identity, registry, models, workflow state, memory, policy, audit and controlled signed import/export. It cannot offer live central revocation or current fleet telemetry. Local administrators may tighten centrally delegated authority; expanding scope requires an approved contract change.

## 10. Build dependencies and acceptance gates

```mermaid
flowchart LR
  A[Tenant identity, placement and source permissions] --> B[Versioned task, action and receipt contracts]
  B --> C[Durable workflow, ledger and typed ERP broker]
  C --> D[One qualified model and read / draft workflow]
  D --> E[Source-fact Memory, lineage and deletion]
  E --> F[Evaluation, signed releases and canaries]
  F --> G[Multi-cell V1 and second provider]
  F --> H[Packaged connected V2 runtime]
  H --> I[Offline grants, policy leases and reconciliation]
  I --> J[HA / restore / fencing qualification]
  E --> K[Reviewed guidance and federated context]
  J --> L[Multi-site rollout and optional air gap]
  K --> L
```

| Delivery gate | Evidence required before expansion |
| --- | --- |
| Foundation | Tenant/source authorization tests; placement contract; versioned schemas; ownership and retention; threat model for untrusted context and tools |
| First V1 workflow | One tenant cohort, one read/draft ERP workflow, durable task history, complete trace reconstruction, cost reservation, acceptance baseline and safe recovery |
| Controlled action | Exact approval binding, changed-record rejection, broker-only credentials, uncertain-write reconciliation, cancellation and compensation runbook |
| Model/memory scale | Representative evaluation sets, supplier/destination qualification, shadow/canary rollback, source ACL enforcement, deletion propagation and no cross-tenant retrieval |
| Connected V2 | Verified installer, local identity/secrets, durable workflow/ledger, local emergency stop, approved context publication and per-generation acknowledgment |
| Offline and recovery | Disconnect at every effect boundary; expire policy/identity/grant; inject clock skew/disk pressure; restore old state; prove no duplicated spend, permission or ERP effect |
| Fleet operations | Supported compatibility matrix, canary cohorts, backup/restore drills, incident ownership, SLO dashboards, capacity limits and customer operational handover |

The most important architecture decisions to record are: one shared runtime contract; regional cells from V1; ERP as system of record; durable orchestration plus an independent tool broker; local enforcement of delegated authority; relational transaction/evidence foundations before specialist databases; memory guidance released separately from source facts; and no automatic authority expansion during fallback, learning or outage.

Before declaring production readiness, demonstrate a complete correction-to-decision trace across one ERP workflow, a model/provider failure, a revoked memory, a disconnected site, an uncertain ERP commit and a restored ledger. The system must explain what it did, what remains unknown, which authority it used and who owns recovery. That evidence is the foundation for enterprise rollout.

## Alfred integration evidence

The supplied CTO/CPO material is captured in [ALFRED-ARCHITECTURE.md](ALFRED-ARCHITECTURE.md). Alfred is a full front-to-back ERP in development/co-creation testing with no active customers reported; it is not an observed ZOS-managed production agent. Its reported AWS architecture and OpenAI code defaults must be distinguished from the planned Kong gateway with Bedrock and Fireworks. The gateway targets inference admission and metering, while ERP writes remain subject to SoR permissions and approvals. Agent Memory remains a scoped derived context layer rather than a replacement for ERP transaction authority.

The wider estate requires installation-specific adapters for REST, SOAP, Headless Delphi and approved read-only/file routes. Neither shared databases nor unified tenancy should be assumed. V1 can adopt Alfred’s existing boundaries incrementally; V2 qualifies local enforcement and gateway compatibility separately. The blueprint describes both paths, dependency order and the unresolved evidence.

## Alfred V3 product direction

[ALFRED-V3.md](ALFRED-V3.md) proposes an ERP-native outcome runtime above the V1/V2 deployment foundations. Its operational twin is a rebuildable projection of source facts and commitments; it is separate from reviewed Agent Memory and cannot supersede SoR authority. The case runtime binds planning, rehearsal, approval, exact ERP commands and accepted-outcome evidence to one versioned outcome contract. This provides a staffing-specific product experience while reusing ZOS identity, policy, inference, budget and memory services.
