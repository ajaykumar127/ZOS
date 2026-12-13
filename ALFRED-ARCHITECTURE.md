# Alfred · architecture, evidence and ZOS integration

**Alfred is a full front-to-back ERP product in development, with AI capabilities inside it.** The CPO reports expert and co-creation testing and no active customers. ZOS should register the product, then govern its individual agent surfaces and workflows. It should retain Alfred’s ERP authority and orchestration boundaries while adding a common operating contract, identity, inference governance, evidence and economics.

This document records inputs supplied in the workspace on 13 December 2026 and a proposed integration design. It is not an inspection of deployed infrastructure. See [Alfred onboarding](ALFRED-ONBOARDING.md), [enterprise architecture](ENTERPRISE-ARCHITECTURE.md), [V2 architecture](V2-ARCHITECTURE.md), [Trust Layer](TRUST-LAYER.md) and [Agent Memory](AGENT-MEMORY-STORAGE.md) for related contracts.

## 1. Evidence and limits

| Evidence class | What was supplied | What it establishes |
| --- | --- | --- |
| CPO statement | Full front-to-back ERP; development and expert/co-creation testing; no active customers | Product scope and reported maturity; no numerical adoption or performance baseline |
| Workspace owner statement | Alfred targets the DACH market | Market registration, not processing location or rollout authorization |
| CTO C1/C2 diagram | Elevate Agentic ERP, CoWork, AWS components, tenant data and channels | Reported implementation architecture, not verified running topology or security tests |
| Alfred’s repository report | Description tied to commit `80d8c1f0244260f031103160c028795c1ea60b88` | Reported code defaults and design; source code and live overrides were not independently inspected here |
| CTO target | Kong gateway, Bedrock and Fireworks before Christmas; all AI calls identified and routed through the gateway | Intended direction and relative target, not delivered capability |
| ZOS proposal | The integration, evidence gates, identity model and measurement design below | A design for review and implementation, not existing infrastructure |

The CPO says work began at the end of July “this year” and Q1 is the planned go-to-market start. The CTO says “before Christmas” for the gateway/providers. Calendar years and committed dates were not explicitly supplied. Interpreting these as July 2026, Q1 2027 and Christmas 2026 would be an inference from this conversation’s date and requires confirmation.

## 2. Product scope and current adoption

Alfred covers recruiting and CRM, contracts, onboarding, scheduling, time tracking, gross payroll and supporting operational detail. The CPO identifies complete front-to-back integration as a central differentiator. Gross payroll should not be silently relabeled as every statutory or net-payroll capability. Invoicing appears in the discovery question; its precise Alfred scope still needs confirmation.

There are no active customers according to the CPO. Expert and co-creation participation should be recorded separately from active customer adoption. No participant count, accepted-outcome rate, response time, workload volume or measured ROI was supplied. The particular friction preventing broader rollout was not identified; development stage alone does not establish a ranked root cause.

## 3. Supplied current architecture

The following is an original reconstruction of the [supplied C1/C2 diagram](assets/reference/alfred-c1-c2.png). Every component and connection in this section is **reported**, not live-verified. Its caption distinguishes the pooled implementation view from production-readiness gates.

```mermaid
flowchart LR
  Staff[Staffing agency staff] --> ERP[Elevate Agentic ERP<br/>CoWork UI and AI staffing workflows]
  People[Candidates and customer contacts] <--> Channels[Email / WhatsApp / Telegram]
  Channels <--> ERP
  ERP <--> Models[AI model APIs]
  ERP <--> Cognito[Amazon Cognito identity]
  ERP <--> ELDA[Austrian ELDA]
```

```mermaid
flowchart TB
  Users[Public users] --> PublicALB[Route 53 / HTTPS / public ALB]
  subgraph AWS[Reported AWS cloud implementation]
    subgraph Public[Public entry tier]
      PublicALB -.-> Auth[Auth broker]
    end
    subgraph Private[Private application tier]
      Cowork[CoWork backend<br/>ECS Fargate x2<br/>UI / BFF / chat / orchestration]
      Internal[Internal ALB]
      subgraph Core[ERP Core - private ECS task]
        SoR[SoR Gateway<br/>Tenant-aware domain API]
        MCP[ERP MCP<br/>Tool and API facade]
        Tenants[Tenant Control Plane<br/>Lifecycle / routing / membership]
      end
      DB[(Aurora PostgreSQL<br/>Pooled tenants / forced RLS<br/>Separate control schema)]
      Cowork --> Internal --> Core --> DB
    end
    PublicALB --> Cowork
    Cowork --> Auth
    Auth -.-> Cowork
    Inbound[SES / Meta / Telegram] --> FIFO[Shared FIFO queue]
    FIFO --> Bridge[Bridge Lambda] --> Cowork
    Outbox[SoR transactional outbox] --> Events[EventBridge]
    Events --> Queue[SQS and DLQ] --> Workers[Integration workers<br/>Channel send / ELDA / documents]
  end
  Workers --> External[Email / WhatsApp / Telegram / ELDA]
```

The `x2` replica count and forced row-level security are diagram claims. They need infrastructure/configuration evidence and isolation tests. The separate tenant control schema is Alfred’s product concern; it is not the ZOS group-wide control plane. Cognito identity in C1 also does not by itself prove end-to-end user delegation, queue identity propagation or tool-level authorization.

For enterprise qualification, verify public/private ingress, service-to-service authentication, per-tenant authorization, background worker context, privileged database roles, backup/restore isolation, queue fairness and poison-message handling. Outbox delivery and execution require idempotency and reconciliation; asynchronous delivery should not be presented as guaranteed exactly-once business effects.

## 4. Reported model and orchestration design

The supplied pinned-code report describes the CoWork production-oriented path as OpenAI-backed through the Vercel AI SDK. An `amazon-bedrock/<id>` prefix selects Bedrock; an unprefixed model ID selects OpenAI. Server-side surface configuration chooses the model; the SPA model field is ignored. Environment overrides may change the defaults. These statements were not independently confirmed against the running pilot.

| Surface | Supplied default model identifier | Supplied reasoning setting |
| --- | --- | --- |
| Chat | `gpt-6-luna` | Low |
| Planner | `gpt-6-luna` | High |
| Execution | `gpt-6-luna` | Medium |
| Matcher | `gpt-6-luna` | Low |
| Media analysis | `gpt-6-luna` | None |
| Transcription | `gpt-4o-mini-transcribe` | Not supplied |

These are reported identifier strings, not an assertion of official catalog availability, access rights or a recommended procurement choice. The report describes Bedrock for local/QA CoWork paths and separate Signature document-recognition, comparison and reading-aid calls. Signature must therefore be included in gateway discovery even though it is outside the main chat/planner route. Scripted tests can use deterministic provider stubs; those results must be distinguished from real-provider qualification.

**Interactive path.** One bounded in-process chat model/tool loop uses ERP MCP reads and local tools. Writes go through deterministic command handling and human approval where required. Tool outcomes return to the model before a schema-bound `{reply, asksFor}` result.

**Durable path.** A read-only planner produces a structured persisted plan. Background execution processes its steps using leases and SoR approval rules. The planner cannot perform ERP writes or approve its own work. ZOS should observe and enforce these boundaries, not introduce a second planner that bypasses them.

**Prompt/context path.** Central prompts follow Identity → Instructions → Examples → Context, with payload building separate from instruction text. Chat loads process modules on demand using `read_module`; the planner preloads relevant guidance. Task context is scoped to the task and general chat to its open request when present. ERP facts are fetched through tools. Attachments and externally authored content are wrapped as untrusted data. ZOS should version these artifacts and test the isolation boundary; prompt wrapping alone is not an authorization control.

## 5. Proposed ZOS integration

The product remains the system of record. ZOS supplies a signed operating contract and a common view of desired versus observed state. Enforcement runs near the workload, and server-side ERP checks remain authoritative for business changes.

```mermaid
flowchart TB
  subgraph Central[Proposed ZOS control plane]
    Registry[Product / workflow / model registry]
    Policy[Versioned policy and evidence<br/>Approvals / rollout / revocation]
    Budget[Budget authority<br/>Reservation / settlement ledger]
    Ops[Command center<br/>Observed state / audit / value metrics]
  end
  subgraph Region[V1 regional enforcement - proposed]
    Connector[Alfred connector<br/>Authenticated workload and delegation]
    Runtime[Existing CoWork chat loop<br/>and durable planner / executor]
    Trust[Context and action enforcement]
    Gateway[Kong inference gateway<br/>Edition and configuration to qualify]
    Memory[Agent Memory service<br/>ACL / provenance / review / storage ports]
    Broker[Deterministic command and approval boundary]
    SoR[Existing ERP MCP / SoR Gateway]
  end
  Registry --> Policy --> Connector
  Connector --> Runtime
  Runtime --> Trust
  Trust --> Memory
  Trust --> Gateway
  Gateway <--> Budget
  Gateway --> Providers[Approved Bedrock / Fireworks endpoints<br/>Other routes only after qualification]
  Trust --> Broker --> SoR
  SoR --> Outcome[Authoritative outcome events]
  Outcome --> Ops
  Connector -.observed state.-> Ops
  Gateway -.usage by attempt.-> Ops
  Memory -.reviewed signals.-> Ops
```

### Identity and delegation

Use a mandatory workload identity and an initiating/on-behalf-of identity when applicable. A user request should identify the user and the agent/service that executes it. A scheduled task should identify the scheduler/service, with any genuine prior delegation recorded; do not invent a human identity. External channel addresses require verified mapping and must not become trusted principals just because they arrive through a supported channel.

The proposed request envelope binds tenant, legal entity/product, environment, workflow/task/run, surface, request and attempt IDs, acting workload, initiator/delegation, policy version, route/model version and cost center. Validate claims on the server using short-lived credentials or signed delegation; never authorize from arbitrary client headers. Do not include raw prompts or personal data in identity claims. Preserve correlation across queues and retries without silently extending expired authority.

Kong’s current AI Gateway 2.0 identity guide describes authenticated consumer attribution, but the specific Konnect/Kong Identity tutorial explicitly excludes on-prem. It is a reference for capability discovery, not a V2 deployment recipe. Confirm edition, version, supported authentication, identity mapping and telemetry before adopting it. [Kong identity guide](https://developer.konghq.com/ai-gateway/identify-ai-consumers-with-kong-identity/)

### Token and spend governance

The gateway should mediate every qualified model path, with restricted provider egress and centrally managed credential references. An SDK route change alone does not prove complete coverage. Trace chat, planning, execution, matching, media, transcription, Signature calls, retries, fallbacks and failed/aborted requests that may still be billable.

Kong documents provider-returned token accounting and local, cluster or Redis counter strategies. Per-node local counters can diverge; synchronization affects shared-counter accuracy, and cluster mode has topology restrictions. These controls should be qualified in the selected topology. Do not treat a token window as an atomic enterprise spend ceiling. [Kong AI rate limiting](https://developer.konghq.com/ai-gateway/policies/ai-rate-limiting-advanced/)

The proposed ZOS budget service reserves a bounded worst-case amount before each attempt, then settles actual provider usage against a versioned rate card. Retain input/output/cache and any other billable dimensions separately. Include tool, orchestration, storage, evaluation and human-review costs in workflow economics. Unknown usage stays pending for reconciliation rather than becoming zero. Apply idempotent ledger updates and account for retries separately. Where a provider cannot bound cost in advance, disallow that route under a strict cap or require an explicit bounded allocation policy.

### Agent Memory and continuous learning

Keep source records in their ERP. Agent Memory stores governed references, observations, decisions, outcomes and reviewed relationships through the existing backend-neutral contracts. Its logical graph can use different physical graph, relational, vector and object/lake stores without changing the product contract. Every fact needs tenant scope, provenance, source version, confidence, validity/expiry, ACL and deletion behavior. Retrieval must recheck source authorization and freshness.

Learning should be a reviewed sequence: capture minimized signal → propose a relationship or process improvement → evaluate → obtain required approval → publish a versioned memory/prompt/policy update → monitor and roll back. It is not automatic model training, cross-tenant learning or self-approval. Worker absence/sickness conversations require carefully limited data use and purpose-specific review; raw conversations should not become shared organizational knowledge by default.

## 6. V1 and V2 dependencies

**V1: regional managed integration.** Place enforcement in the approved region near Alfred’s cloud services. Integrate with the existing CoWork loops and SoR APIs. Establish trusted identity propagation, a gateway route for every surface, event-based outcome attribution, a regional memory endpoint and policy acknowledgment. The central plane receives allowed operational evidence; minimize content and keep residency boundaries explicit. This is a proposed integration with the reported architecture, not a statement that Alfred already runs under ZOS.

**V2: independently deployable runtime.** Package the runtime connector, compatible gateway/enforcement components, action broker, memory adapter and telemetry buffer for the customer’s approved environment. A local ERP adapter handles the customer’s actual interfaces. Local enforcement uses a signed, time-limited policy and a bounded budget allocation. Outbound authenticated synchronization reports observed state and retrieves approved changes. During disconnection, only explicitly permitted actions continue within local limits; expiry fails closed for restricted work. Central pause remains pending until received, unless the local lease expires first.

```mermaid
flowchart LR
  CP[ZOS central control plane<br/>Signed policy / bounded allocations / rollout]
  subgraph Local[V2 customer environment - proposed]
    Link[Outbound authenticated connector<br/>Acknowledgment / telemetry buffer]
    Enforcement[Local policy / identity / budget lease]
    Runtime[Independently deployed agent runtime]
    Gateway[Qualified local model gateway]
    Adapter[Capability-scoped ERP adapter]
    ERP[Local ERP / approved APIs]
    Memory[Local Agent Memory adapters]
    Model[Qualified local model endpoint]
    Link --> Enforcement --> Runtime
    Runtime --> Gateway --> Model
    Runtime --> Adapter --> ERP
    Runtime --> Memory
  end
  Link <--> CP
  Gateway -.only if approved.-> Cloud[Allowed external inference endpoints]
```

V2 does not imply that the full Alfred ERP can already run on-prem, nor that cloud Cognito, Fargate or managed Aurora can be transferred unchanged. Decide whether a particular deployment contains Alfred, an agent beside a legacy ERP, or both. Qualify the local runtime packaging, identity issuer, database/storage, model runtime, patching, secrets, backup and disaster recovery. No current Kong tutorial establishes all of these dependencies. Also distinguish an on-prem runtime using approved cloud inference from a fully local inference deployment.

## 7. ERP estate and adapter qualification

The CTO reports no harmonized hosting, database or tenancy model. L1 is on-prem with AWS app streaming; NoCore is described similarly. Most other products are web applications hosted by local providers. MS SQL and Oracle are examples, with database structures ranging across normalization levels. Most customer separation is at database level, some at server level. The evidence does not map individual products to exact engines or tenancy rules; do not manufacture that inventory.

Most products have some API capability, generally REST or SOAP, with differing maturity and no GraphQL known to the CTO. No percentage is supplied. Record capability **per operation and product version**, not merely “has API.” For each operation capture authentication, schema, permissions, tenant binding, read/write semantics, pagination, throughput, latency, idempotency, acknowledgment, errors, availability and support ownership. An MCP facade is optional; it does not create missing business APIs or safe write semantics.

L1’s new Headless Delphi API supports a first AI use case, with less than 1% feature coverage and reported DLL startup latency. Begin with that narrow supported contract. Measure cold/warm p50/p95/p99 latency, concurrency and failure behavior. Validate lifecycle, thread/process safety and isolation before proposing warm workers or pooling. Add bounded queues, timeouts, backpressure and circuit breaking. Agents must not choose arbitrary DLL entry points or issue unrestricted SQL. Prefer supported domain commands for writes; any exceptional database access needs its own reviewed, constrained interface.

## 8. Customer value and rollout evidence

The CPO reports manual friction across the staffing value chain and specifically includes worker conversations such as absence notifications. This is not a ranked opportunity list. Use workflow discovery to compare frequency, effort, operational risk, integration readiness, controllable outcome quality and customer willingness to pay. Recruiting support, schedule changes, time exceptions and worker conversations are candidate investigations, not confirmed top priorities.

The CPO states that **none of the units uses seat-based pricing**. The commercial issue is proof of incremental value when asking customers to pay more, rather than a reported objection to departing from seats. Do not assume an outcome price or a savings guarantee from this evidence.

For each agreed workflow, define an authoritative accepted outcome and compare matched cohorts or an appropriately controlled baseline with comparable case complexity. Measure eligible volume, adoption among eligible users, completion/acceptance, exceptions, review and rework time, quality, latency and customer-visible impact. Capture the full delivery cost. Distinguish elapsed cycle-time reduction from productive human capacity and from cash savings; those are different claims.

Proposed measures include:

- **Cost per accepted outcome:** all attributable delivery costs divided by accepted outcomes, with the cohort, observation window and attribution rules disclosed.
- **Net human effort change:** comparable baseline effort minus assisted execution, review and rework effort. Do not count parallel waiting time as labor saved.
- **Customer net value:** validated financial value of observed benefits minus incremental customer cost, with unmonetized benefits shown separately.
- **Quality-constrained efficiency:** report cost/time alongside acceptance, errors, reversals and oversight load; a lower unit cost is not a win if quality deteriorates.

Where accepted outcomes or baseline evidence are absent, display “not measured” rather than an efficiency score. Separate product adoption, agent usage and customer value. Keep development/co-creation data separate from future active-customer results.

## 9. Decisions and evidence still needed

Before a managed rollout, establish named owners, the first workflow/cohort, exact milestone dates, live runtime/model configuration, provider contracts, gateway edition/version and current key/spend inventory. Confirm data locations, identity/delegation, tenant isolation, approval rules, retention and applicable review evidence. Measure performance and baseline outcomes; identify actual rollout blockers through the product team rather than inferring them.

Reapply the [EU AI Act control map](EU-AI-ACT-CONTROL-MAP.md) to each intended use, model/tool change and deployment scope in V1 and V2. Required reviews and evidence gates must be owned and recorded; a green UI badge, geographical label or gateway deployment cannot establish legal compliance. This document introduces no independent legal determination or revised statutory timeline.

## 10. Source record

**Stakeholder evidence:** CTO responses to the four technical questions, the user-supplied C1/C2 image `alfred-image-1 (2).png`, and CPO responses to scope, workflow friction and commercial questions. These are supplied statements, not independently inspected systems. The repository links below are provenance from Alfred’s supplied report; access and running settings were not established here.

- [Provider adapter](https://github.com/zvoove-org/elevate-alfred/blob/80d8c1f0244260f031103160c028795c1ea60b88/services/cowork-backend/src/llm/provider.ts#L1) and [surface configuration](https://github.com/zvoove-org/elevate-alfred/blob/80d8c1f0244260f031103160c028795c1ea60b88/services/cowork-backend/src/config/llm-surfaces.ts#L1).
- [Model-routing report source](https://github.com/zvoove-org/elevate-alfred/blob/80d8c1f0244260f031103160c028795c1ea60b88/docs/concepts/agent-model-routing.md#L1).
- [Chat turn](https://github.com/zvoove-org/elevate-alfred/blob/80d8c1f0244260f031103160c028795c1ea60b88/services/cowork-backend/src/chat/turn.ts#L1), [planner session](https://github.com/zvoove-org/elevate-alfred/blob/80d8c1f0244260f031103160c028795c1ea60b88/services/cowork-backend/src/planner/session.ts#L1) and [durable plan runtime](https://github.com/zvoove-org/elevate-alfred/blob/80d8c1f0244260f031103160c028795c1ea60b88/docs/concepts/agent-plan-runtime.md#L1).
- [Prompt definitions](https://github.com/zvoove-org/elevate-alfred/blob/80d8c1f0244260f031103160c028795c1ea60b88/services/cowork-backend/src/llm/prompts.ts#L1), [context/orchestration separation](https://github.com/zvoove-org/elevate-alfred/blob/80d8c1f0244260f031103160c028795c1ea60b88/docs/concepts/chat-orchestration-separation.md#L645) and [context composer](https://github.com/zvoove-org/elevate-alfred/blob/80d8c1f0244260f031103160c028795c1ea60b88/services/cowork-backend/src/chat/context-composer.ts#L1).

**Independently consulted public documentation:** the two Kong pages cited in section 5, reviewed on 13 December 2026. Their product/version restrictions are evidence for qualification questions, not proof of the selected Zvoove deployment.
