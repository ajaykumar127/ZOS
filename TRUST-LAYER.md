# ZOS Trust Layer

Architecture proposal and prototype guide · 13 December 2026

The ZOS Trust Layer is a **shared enforcement contract deployed at every execution boundary**. The central control plane defines and distributes reviewed authority; regional V1 cells and independent V2 runtimes enforce it locally. A prompt filter alone cannot establish whether an agent may read a personnel record, spend an allowance, write to an ERP or publish learned guidance.

This design adapts published Salesforce Agentforce and Einstein Trust Layer principles to Zvoove's ERP and multi-provider architecture. It is an original ZOS design, not a copy of Salesforce infrastructure or a claim that ZOS inherits Salesforce services, certifications or commercial agreements. The diagrams below describe the target production system. The application remains a local simulation.

## 1. What the Salesforce design establishes

Agentforce combines secure grounding, prompt defense, harmful-output detection, provider retention commitments, and audit/feedback with Salesforce's access controls. Its current documentation also identifies URL controls and agent-specific action permissions. [Trust and Agentforce](https://help.salesforce.com/s/articleView?id=sf.copilot_trust.htm&language=en_US&type=5).

A critical distinction is that **pattern-based and field-based masking are disabled for Agentforce agents**, including prompt templates invoked through agent actions. The same template used directly by an embedded generative-AI feature can have configured masking. ZOS must therefore make an explicit data-minimization design rather than copying a generic diagram and assuming every agent prompt is automatically anonymized. [Data Masking Limitations in Agentforce](https://help.salesforce.com/s/articleView?id=ai.agent_trust_data_masking.htm&language=en_US&type=5).

Salesforce describes Trust Layer as inference-time protection. Source access, application behavior after a response, agent delegation and operational monitoring remain architectural responsibilities. Its provider zero-retention commitment does not mean Salesforce records, indexes or application evidence have no retention. [Trust for the Agentic Enterprise](https://architect.salesforce.com/docs/architect/well-architected/guide/agentic-enterprise-trust.html).

The response journey adds content checking, relevant source references and operator feedback. For embedded features where masking was applied, it can restore mapped values. A citation helps a reviewer check a source; it is not proof that the generated conclusion is correct. [Response Journey](https://help.salesforce.com/s/articleView?id=ai.generative_ai_trust_arch2.htm&language=en_US&type=5), [Build Trust in AI Responses with Citations](https://help.salesforce.com/s/articleView?id=ai.generative_ai_trust_citations.htm&language=en_US&type=5).

Salesforce's published principles are accuracy, safety, transparency, empowerment and sustainability. For ZOS these become evidence-backed decisions, bounded authority, inspectable receipts, meaningful human intervention, and measured resource use per accepted outcome. They are design objectives, not a numerical safety guarantee. [Agentforce Developer Guide](https://developer.salesforce.com/docs/ai/agentforce/guide/trust.html).

## 2. Translation into the ZOS architecture

The following is the proposed ZOS adaptation. It extends the existing [enterprise architecture](ENTERPRISE-ARCHITECTURE.md), [action contracts](IMPLEMENTATION-CONTRACTS.md), [Agent Memory design](AGENT-MEMORY-STORAGE.md) and [audit architecture](AUDIT-TRAIL.md).

| Design concern | ZOS implementation boundary | Evidence needed before production |
| --- | --- | --- |
| Identify the caller and permitted work | Enterprise SSO at ingress; local workload identity; signed, audience-bound task envelope | Identity mapping, membership, tenant, purpose, effective capability and delegation tests |
| Ground in permitted enterprise context | Context API enforces tenant/site/source ACLs, field selection and Agent Memory eligibility before retrieval and before use | Source permissions, source versions, lineage, projection watermarks and deletion tests |
| Minimize disclosure | Select only task-required fields; classify data; optionally replace supported identifiers with scoped tokens | Per-workload utility tests and disclosure tests; documented fields that must never reach a model |
| Protect the prompt boundary | Signed instruction templates; separate source content from instructions; detector and schema checks; bounded reasoning loop | Injection corpus, tool-output attacks, detector version and false-positive/false-negative evaluation |
| Qualify inference destinations | One local gateway validates exact provider account, endpoint, model revision, region, workload and handling evidence | Contract and processing evidence, endpoint configuration, evaluations, owner and expiry |
| Validate a response | Typed schema, data-disclosure policy, harmful-content checks, source-reference validation and approved URLs | Workload-specific output tests; response withheld or escalated when required evidence is missing |
| Authorize actions separately | Tool broker validates narrow capability, approved command, current source versions and budget before dispatch | Approval binding, idempotency and uncertain-outcome reconciliation tests against the actual ERP |
| Learn without silently expanding authority | Feedback enters quarantined Agent Memory candidates; evaluation and named-owner approval release guidance | Provenance, review-set results, permissions, release digest, rollback and revocation behavior |
| Preserve accountability | Durable local intent/receipt journal plus permitted central metadata; SIEM correlation | Recovery, retention, access, integrity, export and incident-response evidence |

No aggregate “trust score” can compensate for a failed mandatory control. Admission returns an explicit result: permitted within a defined envelope, held for evidence, awaiting human approval, or denied. Observed ERP execution is a separate result.

## 3. V1: control centrally, enforce in the approved cloud cell

The V1 Trust Layer lives beside the workflow workers, not solely in the group console. Each approved regional cell owns its admission service, context enforcement, model gateway, action broker, budget partition and durable evidence. Regional views do not themselves grant cross-region processing permission.

```mermaid
flowchart TB
  OP[Operator / application / agent caller] --> ID[Authenticated ingress<br/>Human and workload identity, tenant and purpose]
  subgraph CP[ZOS regional control plane - management authority]
    REG[Agent, model, tool and context registries] --> REL[Reviewed trust bundle<br/>Legal assessment, evaluations, destination evidence]
    REL --> SIGN[Signed release and policy distribution]
    TRE[Disjoint budget allocation] --> SIGN
    SIEM[Permitted evidence, incidents and feedback]
  end
  subgraph CELL[V1 - approved Zvoove cloud execution cell]
    ID --> ADM[Admission and durable workflow<br/>Purpose, capability, legal status and budget]
    ADM --> CTX[Context API and Agent Memory<br/>ACL, provenance, freshness and scoped retrieval]
    CTX --> MIN[Data minimization and optional tokenization<br/>Keep token map inside this boundary]
    MIN --> DEF[Prompt boundary<br/>Trusted instructions, untrusted data, injection checks]
    DEF --> GW[Qualified model gateway<br/>Endpoint, region, contract, model revision and quotas]
    GW --> GPU[Optional qualified private inference]
    GPU --> OUT[Response checks<br/>Schema, disclosure, content, citations and URL policy]
    OUT --> ACTION[Action admission<br/>Typed tool intent and exact approval binding]
    ACTION --> BROKER[ERP / tool broker<br/>Fresh authorization, conditional writes and idempotency]
    OUT --> PRESENT[Authorized response rendering<br/>Scoped token restoration when permitted]
    BROKER --> J[Durable command journal and receipt outbox]
    ADM <--> LED[Transactional reservation ledger]
    GW <--> LED
    BROKER <--> LED
    CTX <--> MEM[Tenant memory authority and replaceable projections]
    J --> LEARN[Quarantined feedback<br/>Evaluation and owner review]
    LEARN --> MEM
  end
  SIGN -. verified and acknowledged bundle .-> ADM
  SIGN -. permitted routing configuration .-> GW
  GW -->|Only an approved egress route| MODEL[Bedrock Claude / Fireworks / approved remote model]
  MODEL -->|Untrusted result| OUT
  BROKER -->|Narrow credential and command| ERP[ERP / approved external tool boundary]
  ERP -->|Confirmed result or uncertain outcome| J
  J -. permitted metadata, usage and acknowledgment .-> SIEM
  PRESENT --> OP
  classDef brand fill:#7cffb0,stroke:#1a1246,color:#1a1246;
  classDef authority fill:#1a1246,stroke:#7cffb0,color:#ffffff;
  class ADM,CTX,GW,OUT,ACTION,BROKER brand;
  class SIGN,LED,J authority;
```

Download the editable [V1 trust diagram](docs/architecture/trust-v1.mmd). Solid edges show processing or authoritative dependencies; dotted edges show distribution, supervision or permitted evidence export. Diagram boxes are responsibilities, not a requirement to deploy a microservice for every box.

The central registry publishes one immutable trust bundle binding the agent release, instruction/tool digests, model qualification, context policy, legal assessment, retention policy and economic limits. The cell verifies the signature and intended audience before acknowledging the bundle. Retrieval, inference, response disclosure and each tool invocation consult the relevant local enforcement point. The policy evaluator may be one service or shared library, but no agent-supplied flag can bypass it.

V1 can continue work during a console outage only within acknowledged, unexpired authority. Unknown current permission or required source state holds consequential operations. A model-gateway outage cannot cause direct-provider fallback from an agent worker. Network policy must make the approved gateway and broker the only permitted routes to model endpoints and ERP credentials.

## 4. V2: the same contract beside the ERP

V2 moves the enforcing services and sensitive state into the customer environment. Its runtime remains independently deployable: local durable workflow state, identity integration, context authority, policy cache, budget ledger, tool credentials and receipt outbox are required. A central API round trip must not be the only way to enforce a rule locally.

```mermaid
flowchart TB
  subgraph CP[ZOS regional control plane - management authority]
    REG[Versioned registries and qualification evidence] --> SIGN[Signed trust bundle and site grant]
    SUP[Fleet supervision and incident commands]
    META[Permitted receipt and context metadata]
  end
  subgraph SITE[V2 - customer-controlled on-premises boundary]
    IN[Local authenticated ingress] --> WF[Local durable workflow and agent workers]
    SYNC[Outbound authenticated sync<br/>Replay protection and acknowledgments] --> CACHE[Acknowledged policy / release / grant cache]
    CACHE --> ADM[Local admission<br/>Verify signature, audience, epoch, expiry and capability]
    WF --> ADM
    ID[Local IdP / workload identity / secret store] --> ADM
    ADM --> CTX[Local Context API and Agent Memory<br/>Tenant ACL, provenance, freshness and tombstones]
    CTX --> PRE[Minimize and optionally tokenize<br/>Local token vault and prompt defense]
    PRE --> GW[Local model gateway<br/>Destination and data-class policy]
    GW --> GPU[Optional private inference<br/>Qualified model and local capacity]
    GPU --> OUT[Local response validation<br/>Schema, disclosure, content and source evidence]
    OUT --> ACT[Local action admission and human review]
    ACT --> TB[Local ERP / tool broker<br/>Conditional command and uncertainty reconciliation]
    ID --> TB
    TB --> ERP[Legacy ERP - business system of record]
    ERP --> J[Durable command journal and receipt outbox]
    ADM <--> LED[Local escrow and execution ledger]
    GW <--> LED
    TB <--> LED
    J --> SYNC
    OUT --> RESP[Authorized local response]
    J --> LEARN[Quarantined local feedback<br/>Reviewed guidance release]
    LEARN --> CTX
    EGRESS[Controlled network egress] --> OUT
    GW --> EGRESS
  end
  SIGN -. signed envelopes .-> SYNC
  SUP -. desired state - acknowledgment required .-> SYNC
  SYNC -. approved metadata only .-> META
  EGRESS -->|Only if explicitly qualified and connected| CLOUD[Bedrock Claude / Fireworks / approved remote model]
  CLOUD -->|Untrusted result| EGRESS
  ADM -. no valid lease or evidence means hold .-> HOLD[Hold new work / escalate locally]
  classDef brand fill:#7cffb0,stroke:#1a1246,color:#1a1246;
  classDef authority fill:#1a1246,stroke:#7cffb0,color:#ffffff;
  class ADM,CTX,PRE,GW,OUT,ACT,TB brand;
  class SIGN,CACHE,LED,J authority;
```

Download the editable [V2 trust diagram](docs/architecture/trust-v2.mmd). The cloud model path is optional and crosses the customer boundary; private inference is not permission to ignore policy. Raw personnel context, credentials and token maps stay local by default. Central synchronization carries only permitted configuration references, aggregate usage and redacted receipts.

A site grant binds tenant/site, workload identity, release, policy generation, model destinations, data classes, allowed action classes, budget ceiling, writer epoch and expiry. Apply the earliest relevant expiry. Signature validity alone cannot override a fenced writer, revoked local permission, stale source or exhausted allowance.

Disconnected operation is explicitly bounded. In the initial design, permit only previously qualified local read/draft work with an unexpired lease, current local permissions and sufficient local allowance. Do not enable offline ERP writes simply because a model can produce a tool call. Remote models are unavailable when their approved route is unavailable. Lease expiration holds new work; synchronization does not mint new budget or silently approve an old command.

Central incident commands have **desired** and **observed** state. A disconnected site has not observed a newly issued stop command; the console must show the acknowledgment gap. Bound residual exposure with short risk-appropriate leases, local suspension, local monitoring, key/authority expiry and a tested emergency procedure. Do not label an unacknowledged site “stopped.”

## 5. Runtime control sequence

1. **Establish authority.** Authenticate the host, human subject where applicable, and executing workload. Derive tenant and allowed purpose from trusted membership and policy. Validate the release, assessment and delegation chain. The browser's selected region is a view filter.
2. **Admit context.** Resolve source ACLs and approved fields, inspect memory provenance and business-validity time, then retrieve within that scope. Revalidate candidate record revisions, release state, tombstones and permission watermarks before sending content to a reranker or model.
3. **Prepare the minimum prompt.** Use a versioned instruction template with clear data boundaries. Remove unnecessary fields. If qualified tokenization is used, keep its map in a local encrypted, access-controlled vault with a bounded lifetime. Free-text redaction is supplementary; field exclusion is the reliable boundary for fields that must not leave.
4. **Check and route.** Treat source documents, web results, prior conversation and other agents' messages as untrusted content. Apply typed-input checks, injection defenses, model/workload qualification, destination policy and atomic spend reservation. Bound steps, tokens, elapsed time, retries and concurrent tasks.
5. **Validate the result.** Check schema and permitted content, citations against actually retrieved evidence, disclosure rules and URL policy. A detector score is evidence for a threshold policy, not proof that content is harmless. Restoration of a token requires an authorized recipient and valid mapping; the model cannot request broader disclosure.
6. **Admit the proposed action again.** A generated tool call is a proposal. The broker checks exact schema, capability, intended purpose, current permissions, assessment/release, source versions, budget and required approval. Approval binds the command ID and canonical payload, with an expiry and authorized reviewer.
7. **Record and dispatch.** Persist intent and reservation through the owning transaction/outbox protocol, then call the narrow ERP adapter. Conditional writes and idempotency belong in the actual integration contract. A timeout becomes an uncertain outcome to reconcile, not an automatic retry with a new identity.
8. **Evidence and learning.** Record the returned result, actual usage, acceptance/override and current observation. Feed only authorized, minimized signals into reviewed memory candidates. Never treat a model's confidence or a user's positive click as automatic authority to change production behavior.

For legacy SOAP, file snapshots or ERP APIs lacking idempotency/concurrency, begin with read and draft actions. A ZOS lock cannot prevent an ERP administrator or another application from changing a record. Promote write capabilities only after the adapter has a reviewed reconciliation protocol and operational owner.

## 6. Provider, agent and tool boundaries

### Model onboarding is a trust qualification

Keep trust evidence in the existing model-onboarding platform. A qualification is specific to the deployment, not just a family name such as Claude or Llama. Bind provider/account, exact endpoint and model revision, execution region, tool/capability configuration, workload, data classes, retention/processing evidence, evaluation results, price/usage schema, owner and expiry. Provider or endpoint changes invalidate affected evidence.

**Direct Bedrock, Fireworks or private-model use does not inherit Salesforce's agreements.** ZOS must obtain and review its own evidence for the precise service and configuration. A “zero retention” choice in this prototype is not proof of provider deletion. Distinguish inference processing, abuse-monitoring exceptions, request logging, gateway logs, support access, backups, prompt caching, embeddings and training use in the actual agreement and configuration review. Do not advertise a blanket guarantee where evidence is unknown.

Private inference keeps that execution path inside a chosen boundary only when its network, telemetry, storage and operators are configured accordingly. Verify model weights and container provenance, licenses, tokenizer/runtime compatibility, tool parsers, safety evaluations, resource isolation and update procedures. Open weights are a deployment option, not a trust certification.

### Delegation must narrow authority

Every inter-agent hop carries a typed request with authenticated caller, subject, tenant/site, task and parent IDs, purpose, audience, permitted tool/data capabilities, deadline, nonce and policy/release references. Verify signatures or equivalent authenticated transport identities at the receiving boundary. Reject a claimed agent name, role or tenant supplied only in message text.

Effective permissions are the intersection of the caller's delegable scope, the callee's approved capabilities, the task's envelope and current policy. An orchestrator must not obtain an ERP write indirectly from a more privileged specialist. Pass the minimum required records or authorized references; do not forward full sessions, raw reasoning traces or unrestricted memory snapshots. Revalidate returned structures and evidence before using them.

MCP is an adapter protocol, not an authorization layer. Whether a connector is MCP, REST, SOAP or a file gateway, the tool broker owns credential access, schema/version allowlists, destination restrictions, approval and journaled execution. Pin reviewed tool manifests; require a new review for expanded schemas or permission scopes. Keep server credentials out of agent prompts and browser code. Record actual downstream identities and scopes, not only the initiating human.

## 7. Agent Memory and continuous learning

Retain the storage-neutral Memory API and adapter ports. Trust decisions must not depend on a particular graph database or lakehouse vendor. The authoritative lifecycle store governs record revision, release, ACL, lineage, validity and tombstone; vector/graph/lexical/lake projections must expose freshness and deletion watermarks.

A memory candidate is evidence to evaluate, not a new instruction. Capture provenance, source version, originating runtime, purpose, permitted audience, sensitive-data class and validity. Quarantine unreviewed guidance, conflicting assertions and feedback from untrusted tool responses. Promotion requires representative evaluation, owner review and a versioned release. Revoke descendants when their source is corrected or withdrawn; rebuild projections without resurrecting deleted records.

Cross-tenant learning requires an explicit publication process with authorized aggregation and disclosure review. A central ontology or context catalog does not authorize joining identifiable workers across staffing customers. Source access remains enforced at retrieval and immediately before use, including when a result came from a cache or old embedding index. See [Agent Memory storage and deletion contracts](AGENT-MEMORY-STORAGE.md).

## 8. Evidence, economics and operations

A trust receipt should record the decision ID, tenant/site, authenticated subject and workload, initiating operator where applicable, task/command/correlation IDs, stage, evaluated policy/release/assessment/model/context references, result, reason codes, evaluated evidence references, time and authority expiry. Add actual provider usage, reserved/settled amounts and ERP acknowledgment separately when observed. Record a concise decision explanation; do not require private model reasoning traces.

Default telemetry contains identifiers, policy decisions, categories and authorized references rather than raw prompts, personnel payloads or secrets. Where investigation requires content, store it separately with explicit access, encryption, retention and access audit. Ordinary hashes of low-entropy personal data do not anonymize it; use controlled references or a suitable keyed construction when a correlatable digest is needed.

The browser audit ledger is editable, capacity-limited and best effort. It is not a production trust authority. Production requires durable local command intent and an outbox, independently protected evidence ingestion, access-controlled retention, key management and recovery tests. A failed optional analytics export can queue; failure to persist mandatory action intent must hold the write. Logs must distinguish planned, admitted, dispatched, acknowledged, rejected and outcome-unknown states.

Meter the entire trusted workflow: model tokens, retrieval, guardrail calls, retries, review/rework and reconciliation. Optimize cost per accepted, policy-valid outcome rather than tokens alone. Report blocked attempts, holds and rejected outcomes separately from successful work. Capacity returned remains a modeled measure unless linked to observed business results; a model substitution cannot bypass qualification merely because its unit price is lower.

Use risk-specific SLOs: policy distribution/acknowledgment age, permission freshness, pending revocations, leakage/injection evaluation results, detector latency and error rates, review backlog, stale-memory rate, unresolved ERP outcomes, audit-outbox lag and spend reconciliation. Do not collapse these into a green badge that hides an unknown mandatory control.

## 9. Failure behavior and production acceptance

| Condition | Required behavior |
| --- | --- |
| Unknown tenant, audience or task capability | Deny before context lookup; log permitted metadata only |
| Missing legal assessment or required review evidence | Hold the lifecycle transition; link the existing assessment workflow |
| Cross-tenant retrieval or stale/deleted source | Exclude the result; hold a consequential decision if required evidence is now incomplete |
| Suspected injection, malformed tool output or disallowed URL | Quarantine or withhold; never treat the content as authority |
| Missing/expired endpoint handling evidence | Hold that destination; only use an independently qualified alternative in the same allowed boundary |
| Required output check unavailable | Hold disclosure/action or use a documented no-output fallback; do not fail open silently |
| Budget/step/time limit reached | Stop new work, preserve actual incurred usage and release only unused reservations |
| Exact approval missing or payload/source changed | Request a new review; do not reuse a broad past approval |
| ERP acknowledgment lost | Mark outcome unknown and reconcile using the original command identity |
| Required durable intent/audit journal unavailable | Hold consequential dispatch; queue optional telemetry separately |
| V2 disconnected or control-plane stop unacknowledged | Show stale observed state; enforce valid local leases and local incident controls |
| New prompt/tool/model or memory release | Re-evaluate affected workloads; canary within a bounded scope and preserve rollback |

EU AI Act checks remain the existing purpose-, role-, territory- and date-aware lifecycle assessment, including its unresolved-scope holds. Trust controls contribute evidence; they do not replace legal review or create an automatic compliance certification. Non-European operations retain their own processing and local-law assessments. This document does not change the dates or legal interpretations in [EU-AI-ACT-CONTROL-MAP.md](EU-AI-ACT-CONTROL-MAP.md).

## 10. Build sequence and prototype boundary

1. **Establish the mandatory path.** Enterprise identity, narrow task envelopes, field-scoped Context API, local policy evaluator, gateway-only egress and broker-only ERP credentials. Validate read/draft workloads first.
2. **Make effects accountable.** Durable intent/outbox, reservation and approval binding, ERP-specific conditional/idempotent commands, outcome reconciliation and protected evidence.
3. **Qualify data and models.** Destination handling evidence, output schemas, injection/disclosure evaluations, instruction/tool/model supply-chain digests, rollout and rollback. Treat all configuration that can change behavior as a reviewed artifact.
4. **Release governed memory.** Portable canonical records, projection freshness/deletion, quarantined feedback, evaluation and named-owner release. Test revocation and tenant isolation before broader learning.
5. **Harden independent V2 operation.** Signed site envelopes, writer fencing, expiry and clock behavior, local identity/secrets, offline restrictions, acknowledged incident commands and recovery drills.

The current Trust Layer view is an inspectable architecture and a deterministic scenario rehearsal. It connects readers to the existing legal, model, memory, runtime, economic and audit concepts. Fixed scenarios demonstrate stage decisions; they do not scan arbitrary prompts or prove a provider's data handling. Existing prototype governance, legal holds, runtime acknowledgments and memory eligibility retain their own simulation behavior. Adding this view does not silently replace those modules with a production-wide security gateway.

The prototype has no production IdP, DLP service, model/ERP connection, cryptographic policy signing, durable audit authority or learned safety classifier. The diagrams and contracts specify the system to build and test. Before production, demonstrate enforcement at the real trust boundaries and verify controls with independent security, privacy, operational and legal review.
