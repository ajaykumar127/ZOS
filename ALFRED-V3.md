# Alfred V3 · the ERP-native outcome runtime

**Proposal:** build Alfred around operational commitments that must be fulfilled, not around a chat window waiting for instructions. A worker must arrive, a shift must remain covered, an approved time record must reach gross payroll, and the customer must receive a clear answer. Alfred V3 detects threats to those commitments, assembles a bounded response, asks for the right decision and proves what actually happened.

This is a proposed Alfred-specific product direction. It is not a description of existing functionality, a deployed release or a confirmed roadmap. V3 is a product architecture that can use either ZOS V1 regional infrastructure or qualified V2 customer infrastructure; it is not a third mandatory hosting model.

The separate [Alfred evidence and current architecture](ALFRED-ARCHITECTURE.md) records stakeholder facts. This proposal builds on the shared [Trust Layer](TRUST-LAYER.md), [Agent Memory contracts](AGENT-MEMORY-STORAGE.md) and [EU AI Act control process](EU-AI-ACT-CONTROL-MAP.md).

## The product bet

Alfred’s opportunity is to own the journey from a staffing event to an accepted business outcome across its integrated ERP. The distinctive experience is **“what needs attention, what can safely proceed, and what value was delivered?”** Chat becomes one way to start or clarify work. It is not the organizing structure of the product.

Make three surfaces the core experience:

- **Frontline conversation:** a worker or customer describes an issue through an approved channel. Alfred clarifies only what is necessary, confirms what it understood and opens a tracked case. It never promises that a schedule or payroll change has happened before the ERP acknowledges it.
- **Supervisor attention queue:** show exceptions ordered by explicit operational criteria, deadlines and uncertainty. Each item presents the threatened commitment, relevant facts, proposed actions, alternatives and the decision required. Avoid asking supervisors to read raw agent transcripts.
- **Outcome ledger:** show the authoritative result, elapsed time, human effort, incurred cost and evidence. Separate “message sent,” “replacement accepted,” “assignment confirmed” and “worked time approved”; these are different outcomes.

The first product wedge should be **absence-to-coverage continuity**. This is a design choice to test, not a stakeholder-confirmed priority. It joins worker communication, staffing, scheduling and downstream time/payroll integrity in one measurable workflow. It is narrow enough to evaluate while demonstrating why an integrated ERP matters.

## 1. The operational twin: a graph of commitments

Create a **derived operational twin** of the facts and commitments needed by active cases. The ERP remains the system of record. The twin is a projection that can be rebuilt, compared with source state and discarded without losing business authority.

Example nodes include worker, assignment, shift, customer, qualification reference, approved availability, attendance exception, time record, payroll period, case, approval and outcome. Edges express relationships such as `assigned_to`, `requires`, `covers`, `depends_on`, `blocked_by` and `confirmed_by`. A commitment is a typed record: **who owes which outcome, to whom, by when, subject to which constraints**.

Each node and edge carries tenant, source identity/version, observation time, validity interval, provenance and access scope. Unknown or stale facts remain explicit. The twin must not infer that a worker is available from a lack of recorded absence, or that a notification constitutes acceptance.

Start with ordinary relational projection tables and indexed relationships beside Alfred’s reported PostgreSQL environment. Keep a graph-shaped query contract so a specialized graph store can be introduced if measured traversal or scale demands it. A vector index may retrieve approved guidance; it is not authoritative for shift coverage, employment status or payroll state. This starting choice minimizes new infrastructure while preserving the backend-neutral Agent Memory direction.

Keep two logical stores distinct:

| Store | Purpose | Authority |
| --- | --- | --- |
| Operational twin | Current, scoped facts and dependencies for cases; short-lived scenario branches | Derived from the ERP and confirmed external acknowledgments |
| Agent Memory | Provenance-backed lessons, reviewed process knowledge, decisions and evaluated improvements | Informative; never overrides ERP state, policy or a current approval |

The twin tells Alfred **what is true enough to act on now**. Memory suggests **what has worked under comparable, permitted conditions**. Both must recheck access and freshness at use time.

## 2. Outcome contracts replace open-ended instructions

Register a versioned outcome contract for each supported workflow. A contract defines the business target and permitted execution envelope. Prompts help interpret language within that envelope; they do not define authority.

For an absence-continuity contract, specify:

| Contract element | Concrete example |
| --- | --- |
| Trigger | Authenticated absence report linked to an existing assignment |
| Intended result | A verified coverage decision before the shift deadline, with downstream records consistent |
| Preconditions | Correct tenant/worker mapping, current assignment version, authorized supervisor and supported ERP commands |
| Permitted operations | Read assigned shift, open exception case, prepare options, request approval, execute approved domain commands |
| Decision boundary | Supervisor approves staffing changes; additional required approvals remain intact |
| Constraints | Applicable qualifications, availability, assignment rules, contact preferences and purpose-limited data access |
| Completion evidence | Authoritative assignment/exception acknowledgments and separately confirmed downstream updates |
| Stop conditions | Conflicting facts, missing authority, exhausted budget, missed deadline, changed source version or ambiguous write result |
| Economics | Bounded per-case allocation, full cost attribution and a measurable accepted-outcome definition |
| Recovery | Reconcile unknown writes; route unresolved coverage to a named supervisor; use approved compensating commands where available |

Do not equate a successfully executed plan with a successful staffing outcome. A plan may finish while a shift remains uncovered. The case remains visible until its outcome is accepted or explicitly closed with a reason.

## 3. Architecture and execution flow

```mermaid
flowchart TB
  Entry[Frontline conversation<br/>Verified worker or customer context] --> Intake[Event intake and case router]
  ERP[Alfred ERP system of record] --> Outbox[Versioned domain events<br/>Outbox / replay / deduplication]
  Outbox --> Intake
  Outbox --> Twin[(Operational twin<br/>Commitments and dependency projection)]
  Intake --> Cases[Durable case runtime<br/>Outcome contract / deadline / budget]
  Twin --> Cases
  Cases --> Planner[Bounded planner<br/>Approved specialist capabilities]
  Memory[Agent Memory<br/>Scoped retrieval / reviewed learning] --> Planner
  Planner --> Rehearsal[Scenario rehearsal<br/>Constraints / assumptions / proposed effects]
  Rehearsal --> Attention[Supervisor attention queue<br/>Decision and approval scope]
  Attention --> Action[Deterministic action broker<br/>Revalidate / authorize / deduplicate]
  Action --> ERP
  ERP --> Evidence[Authoritative acknowledgments<br/>Reconciliation and accepted outcomes]
  Evidence --> Cases
  Evidence --> Value[Outcome ledger<br/>Quality / human effort / full cost]
  Evidence --> Review[Learning proposal<br/>Evaluation and owner review]
  Review -.approved version only.-> Memory
  subgraph ZOS[ZOS shared control services]
    Policy[Signed policy and model registry]
    Identity[Workload identity and delegation]
    Budget[Reservation and settlement]
    Audit[Audit / observed state / rollout]
    Gateway[Kong inference gateway<br/>Qualified providers and routes]
  end
  Policy --> Cases
  Identity --> Action
  Planner --> Gateway
  Gateway <--> Budget
  Action -.decision evidence.-> Audit
  Value -.minimized metrics.-> Audit
```

The path is **event → case → bounded plan → scenario rehearsal → approval-bound deterministic action → authoritative outcome → value proof**. Every transition has an observable state and an owner for failure. A model response cannot skip directly from planning to an ERP write.

### Building blocks and dependencies

| Building block | Responsibility | Required dependency or evidence |
| --- | --- | --- |
| Domain event intake | Normalize supported events, map tenant/context, deduplicate and open or update a case | Stable event IDs, supported schema versions, outbox/replay semantics and channel identity |
| Commitment projection | Maintain the minimal operational twin and identify affected commitments | Source versions, reconciliation jobs, ACL propagation, freshness bounds and rebuild procedure |
| Outcome contract registry | Version intended result, permissions, approvals, stop rules and evaluation criteria | Product owner, ERP domain owner, policy review and supported command inventory |
| Durable case runtime | Persist state, timers, leases, pending decisions, budgets and recoverable steps | Existing Alfred planning/execution machinery qualified for these case semantics |
| Specialist capabilities | Perform bounded interpretation, explanation, matching support and communication tasks | Typed inputs/outputs, allowed tools, model qualification, time/token bounds and tests |
| Scenario rehearsal | Compare proposed effects against known constraints without committing them | Deterministic validators, explicit assumptions and side-effect-free interfaces |
| Attention queue | Collect required decisions and explain why a case is blocked or urgent | Verified supervisor authorization, deadline rules and auditable approval UX |
| Action broker | Translate approved intent into exact ERP commands and reconcile results | Source-version checks, scoped approval, idempotency, SoR authorization and compensation rules |
| Outcome/value ledger | Separate execution events from accepted business outcomes and calculate attributable cost | Authoritative evidence, agreed baseline, review/rework capture and accounting reconciliation |
| Reviewed learning pipeline | Suggest improvements and publish only evaluated, approved versions | Tenant/purpose boundaries, provenance, retention, evaluation datasets and change approval |

Reuse Alfred’s existing bounded chat loop and durable planner/executor where they satisfy these contracts. Add missing case, event and evidence semantics incrementally. A wholesale orchestration rewrite would postpone the product value while introducing another failure boundary.

## 4. Specialist capabilities, not an unrestricted agent swarm

Give each capability a narrow job and an explicit contract. Initial capabilities could include conversation intake, assignment context assembly, coverage-option preparation, worker/customer message drafting, time-record consistency checking and outcome explanation. These are independently testable components, not necessarily independent autonomous agents or separate model calls.

Use deterministic code for permissions, deadlines, eligibility rules, arithmetic, state transitions and ERP command execution. Use a qualified model where language interpretation or synthesis adds value. Assign models by capability and measured workload quality through ZOS; do not route important decisions to a model merely because it is cheaper or larger. Fallbacks must preserve the approved data, region, capability and quality envelope.

An agent may prepare eligible options and explain their documented tradeoffs. The supervisor remains responsible for staffing decisions in the initial design. Do not introduce inferred worker desirability, health scoring or opaque candidate ranking as a side effect of the architecture.

## 5. A complete absence-to-coverage example

1. **Receive and clarify.** A worker reports that they cannot attend an assigned shift. Verify identity and the relevant assignment. Capture the absence and operational availability information necessary for the case. Avoid soliciting a diagnosis; minimize or redact unnecessary health details from model context, notifications, memory and telemetry.
2. **Open the commitment case.** Create an absence exception linked to the shift and its coverage commitment. Read authoritative assignment state and deadlines. If identity or assignment is ambiguous, request clarification or send the case to a human before changing records.
3. **Prepare bounded options.** Assemble permitted availability and qualification facts. Deterministic constraints eliminate invalid options. Alfred can draft options such as an approved replacement workflow, a customer-approved schedule change or explicit uncovered status. It cannot manufacture consent or availability.
4. **Rehearse effects.** Show the proposed shift/assignment changes, communications, expected time-record treatment and gross-payroll dependencies. Flag missing facts and policy questions. This is a conditional scenario, not a prediction that people will accept or attend.
5. **Obtain the right decision.** The supervisor sees the case, options, assumptions, deadline and exact commands requiring approval. Worker or customer acceptance is obtained separately where the process requires it. Approval is tied to the case, source versions and proposed effects; a material change invalidates it.
6. **Execute and reconcile.** Recheck live state and authorization immediately before each deterministic ERP command. Use idempotency and authoritative acknowledgments. If the response is uncertain, reconcile before retrying. Sending a message does not mark a shift covered.
7. **Protect downstream continuity.** Confirm that absence, replacement assignment and approved time information remain consistent. Route exceptions to the responsible team. Gross-payroll inputs follow existing validation and approval; Alfred does not invent payable hours, deduct pay from a conversation or claim payroll completion from a coverage update.
8. **Close with proof.** Record what was resolved, what remains open, who approved it, actual review/rework effort and full delivery cost. Learn only from reviewed, purpose-appropriate signals. Do not retain the worker’s sensitive narrative as a reusable lesson.

A useful customer result might be a faster, auditable coverage decision with fewer downstream corrections. Whether it saves labor, improves fill rate or supports a higher price must be measured; the workflow does not guarantee those benefits.

## 6. Non-negotiable invariants

- **The ERP owns business truth.** Projections, model output and memory cannot authorize a write or override a current source record.
- **Tenant and delegation scope survive every hop.** User, workload, case and request/attempt identities propagate through messages, tools, model calls and audit. Background work has an authentic service identity.
- **Plans are bounded and proposals are inert.** Time, steps, tools, cost and action scope are explicit. Scenario rehearsal has no business side effects.
- **Approval binds the actual action.** Check source versions and authorization at execution. Changed facts or commands require a new decision where the approved scope no longer applies.
- **Unknown means unresolved.** Missing telemetry is not zero cost; ambiguous writes are not success; stale projections are not current facts.
- **Learning cannot activate itself.** New prompts, memory guidance, routing or permissions require evaluation and the applicable review before publication.
- **Each intended workflow is reviewed.** Apply the existing EU AI Act control process and other applicable governance to the actual purpose and affected people in V1, V2 and V3. This proposal makes no new legal classification or timeline claim.
- **Offline authority is bounded.** A V2 runtime uses acknowledged policy and allocated budget leases. It cannot obtain broader permissions from an unavailable central plane.

ZOS provides policy distribution, model qualification, workload/delegation identity, spend reservations, audit and rollout controls. Kong mediates qualified inference routes; it does not decide staffing authority, settle ERP outcomes or replace the outcome ledger. Agent Memory provides scoped knowledge and reviewed learning, not an alternative system of record. These shared services make Alfred’s specialist product runtime governable without flattening it into a generic fleet agent.

## 7. V1, V2 and Alfred-specific V3

| Dimension | ZOS V1 | ZOS V2 | Alfred V3 proposal |
| --- | --- | --- | --- |
| Primary problem | Govern workloads through a regional managed control/data-plane design | Run agents independently near customer/legacy systems under central policy | Deliver end-to-end staffing outcomes inside an integrated ERP |
| Organizing unit | Agent/workflow deployment and operating contract | Local runtime, adapters, policy and bounded allocation | Commitment, case, decision and accepted outcome |
| Product experience | Fleet, policy, trust, budgets and deployment operations | Local operation with central visibility and acknowledged control | Frontline conversation, supervisor attention queue and outcome ledger |
| Data approach | Regional governed context and memory | Local adapters/memory with approved synchronization | Derived operational twin plus reviewed memory; ERP retains authority |
| Dependency | Qualified regional services and runtime connector | Qualified local packaging, identity, storage and offline policy | Reliable ERP events/commands and clear outcome contracts |
| Relationship | Shared platform foundation | Alternative/extended deployment foundation | Alfred product layer deployable on a qualified V1 or V2 foundation |

V3 should not fork the identity, policy, inference or memory contracts. Its specialization belongs in staffing commitments, domain validators, case UX and authoritative outcome measurement. This lets other ERP products adopt the platform without pretending they share Alfred’s exact domain model or integration depth.

## 8. Staged build roadmap

These stages are a proposed sequence with exit evidence, not date commitments.

| Stage | Build | Exit evidence |
| --- | --- | --- |
| 1 — Instrument one case | Select one absence scenario; map authoritative events/commands; define outcome contract and baseline; add case correlation | Owner-approved scope, traceable events and an accepted-outcome definition; no live staffing automation |
| 2 — Observe and explain | Build the minimal commitment projection and read-only attention queue; use recorded or approved test cases | Projection reconciliation, access/freshness tests, useful supervisor explanations and measured baseline effort |
| 3 — Rehearse with supervisors | Add bounded options, deterministic validators and side-effect-free scenario comparison | Scenario accuracy, documented failure modes, measured review burden and workflow-specific governance evidence |
| 4 — Execute approved commands | Introduce approval-bound action broker for a small authorized cohort; test interruption, duplication and rollback | Authoritative acknowledgments, safe recovery, reliable audit and explicit owner acceptance |
| 5 — Demonstrate value | Add outcome/cost ledger and controlled comparison; publish evaluated learning updates | Quality maintained, credible net effort/cost evidence and customer acceptance of the value proposition |
| 6 — Extend by contract | Add the next workflow or customer environment using the same shared contracts | New domain qualification and governance evidence; no inherited blanket approval |

Do not begin by building an exhaustive enterprise graph, a general-purpose multi-agent marketplace or self-modifying workflows. The first operational twin needs only the relationships required by one outcome contract. Expand when an observed use case justifies the extra data and maintenance cost.

## Decisions to settle first

Confirm the first supported absence/coverage scenario and its product owner; which ERP events and idempotent commands exist; the exact staffing approvals; the authoritative definition of coverage and closure; and which test/co-creation cohort can support a baseline. Those answers determine the first contract and projection. Model/provider selection, gateway edition and hosting qualification follow the shared ZOS process rather than becoming an Alfred-specific shortcut.

The investment thesis is practical: a chatbot can describe a problem, and a generic agent can attempt a task. Alfred V3 should preserve the business commitment across communication, decisions and ERP records—and produce evidence that it was fulfilled.
