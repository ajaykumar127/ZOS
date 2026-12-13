# Agentic Operating System V2 — distributed runtime and Agent Memory

## Trust Layer integration

The proposed local Trust Gateway and credential-owning ERP broker enforce the central trust contract at the site. Signed policy snapshots and bounded leases govern disconnected operation; absent authority, expired evidence and unavailable required controls hold admission. The central plane receives permitted metadata receipts instead of unrestricted prompts or memory. See [Trust Layer V2 design](TRUST-LAYER.md).


**Status: proposed architecture and interactive design prototype.** Runtime sites, ERP connections, graph facts, learning signals, budgets and deployments shown in the interface are illustrative. No on-premises runtime, ERP integration, knowledge service or deployment package has been implemented or connected by this prototype. The V1/V2 switch changes the design view; it does not upgrade production systems.

V2 places execution beside the ERP while keeping governance, deployment oversight, economics and the logical context service in one control plane. Each site can run independently within a signed operating envelope. **Agent Memory** connects evidence across permitted workflows so agents can retrieve relevant context, explain the evidence they used and learn from verified outcomes.

## Architecture

```text
Agentic OS control plane
├── Fleet identity, runtime inventory and signed release manifests
├── Policy, workload qualification, approvals and allocation ledger
├── Model routing contracts and capacity oversight
├── Agent Memory: tenant-scoped catalog, ontology and context gateway
├── Memory candidate review, evaluation and versioned activation
└── Evidence, synchronization status and operational ownership
               ⇅ outbound-initiated authenticated synchronization
       ┌───────┴───────────────────┐
       ▼                           ▼
Customer / site runtime A     Customer / site runtime B
├── Local policy enforcer     ├── Local policy enforcer
├── Workflow scheduler        ├── Workflow scheduler
├── Budget escrow ledger      ├── Budget escrow ledger
├── Model gateway             ├── Model gateway
├── Local memory partition    ├── Local memory partition
├── Approval inbox + audit    ├── Approval inbox + audit
└── ERP adapter / outbox      └── ERP adapter / outbox
            ⇅                            ⇅
      Local ERP systems             Local ERP systems
```

The central service controls the operating contract; a local runtime enforces it before actions. A control-plane outage must not require agents to bypass policy. ERP systems remain the authoritative business record. Agent Memory supplies evidence and context, not a competing source of truth for payments, employment status or booked transactions.

## What stays local and what returns centrally

| Concern | Site runtime | Central control plane |
| --- | --- | --- |
| ERP access | Scoped credentials, adapter calls, source records and local writes | Connector metadata and permitted scopes |
| Execution | Workflow state, approved tools, local policy checks, bounded queue and recovery | Signed versions, fleet commands, acknowledgments and health |
| Model use | Qualified local models, or explicitly permitted provider egress | Model qualification and routing policy; consumption summaries |
| Economics | Authoritative consumption within a preallocated site allowance | Non-overlapping site allocations, reconciliation and chargeback |
| Agent Memory | Sensitive facts, document content, local graph/vector indexes and source ACLs | Tenant-scoped catalog, permitted relationships, evidence summaries and source references |
| Learning | Signal capture, local validation and isolated experiments | Scoped review, release evidence, approved memory versions and evaluation oversight |

Centralized context means **one governed access contract and coherent knowledge model**, not copying every ERP record into a universal data store. Raw sensitive ERP content stays at its authorized site by default. The context gateway can federate an authorized query to that site; returned facts still carry their original access, retention and purpose restrictions. Even identifiers, relationships and aggregate summaries may be sensitive and require explicit publication rules.

Cross-workflow retrieval is permitted only inside the caller's tenant and authorization scope. Cross-customer learning is a separate, explicitly approved aggregate pipeline; it must not emerge accidentally from shared embeddings, entity matching or a global cache.

## Independently deployable runtime

The proposed runtime package contains the scheduler, policy enforcer, scoped tool broker, ERP adapter framework, local memory service, model gateway, synchronization agent and operational console. Model weights are an optional separately versioned payload; the runtime can use a qualified local serving endpoint without bundling every model.

A release manifest binds runtime images and digests, adapter versions, memory schema, policy version, model-routing contract, required capabilities, migration plan and compatibility range. Site administrators install a signed package and enroll a site-specific identity. Secrets are provisioned through the site's approved secret store; enrollment artifacts must not contain production ERP credentials.

The deployment design should support a managed cluster package and a bounded single-site package for supported virtual-machine environments. Choose the first supported target deliberately and validate it before promising portability. Production deliverables still needed include signed images, software inventory, installer, enrollment flow, backup/restore procedure, operational checks and tested upgrade/rollback instructions.

### Connectivity modes

| Mode | Permitted behavior | Operator visibility |
| --- | --- | --- |
| Connected | Receive signed updates, synchronize permitted memory and reconcile evidence | Current heartbeat, installed/desired versions, acknowledgment state |
| Temporarily disconnected | Continue only previously authorized operations inside valid local leases and remaining site allowance | Last-seen timestamp, lease expiry, last acknowledged command, pending sync backlog |
| Lease expired | Stop admitting actions that need expired permission; retain evidence and safe recovery workflows | Explicit admission stop and required recovery action |
| Air-gapped | Use a separately approved offline operating contract and controlled signed import/export | Central status is delayed and must be labeled stale |

An air-gapped site cannot provide live central control. Its update, evidence and revocation process uses an organization-approved offline transfer mechanism. The interface must distinguish “desired pause” from “acknowledged pause”; loss of connectivity never proves that a remote action has stopped.

### Local authority and budget isolation

A signed site envelope includes tenant/site identity, approved runtime and policy versions, permitted workflows/tools, data boundary, maximum spend, token and retry limits, lease expiry and offline behavior by action class. Local administrators may tighten restrictions. They cannot silently enlarge centrally granted scopes or allocations.

The central ledger reserves each site's allowance when it issues the envelope. Allocations are disjoint: the same funds cannot simultaneously be spent by two disconnected sites. The site keeps a durable reservation ledger, meters failures and retries, and cannot replenish itself while disconnected. Reconciliation deduplicates signed usage batches and releases only confirmed unused balances. A control-plane service does not treat unreported offline allowance as available money.

High-impact actions that require a fresh central approval remain blocked while offline. Other actions may proceed only under a valid preauthorized local rule and an approved local reviewer where required. Pause and quarantine block new admissions locally, then separately account for queued and in-flight work.

## ERP integration contract

Use a versioned adapter per ERP integration, not an agent with unrestricted database access. Start with read-only access or drafts and add narrowly scoped writes after acceptance and recovery tests.

- **Capture changes:** use supported change feeds, events, a transactional outbox where available, or bounded polling with checkpoints. Record source system, tenant, record key, source version and event time.
- **Separate commands and observations:** an ERP event supplies evidence; it does not itself authorize an agent action. Resolve the applicable workflow, policy and owner before scheduling work.
- **Handle duplicates and reordering:** use durable event IDs, deduplication and source-version checks. Recover a gap through reconciliation against the source rather than assuming delivery was complete.
- **Write safely:** bind the command to an idempotency key, task, approval, expected source version and bounded payload. Use native idempotency where supported. If the ERP cannot provide it, reconcile uncertain outcomes before retrying; do not promise exactly-once writes.
- **Approve the actual change:** approvals cover the intended operation and relevant record versions. A changed payload or stale source state requires revalidation, not reuse of an unrelated approval.
- **Recover explicitly:** distinguish retry, cancel, compensate and manual reconciliation. Rolling back a runtime or a memory release does not undo an ERP transaction already committed.

Example: a corrected timesheet creates a versioned signal. The payroll validator retrieves the approved payroll rule and current source record, proposes an exception, and routes it to the payroll owner. A memory suggesting a familiar pattern can inform that proposal; it cannot authorize payment release or overrule the current ERP record.

## Agent Memory: a graph of evidence, decisions and outcomes

Agent Memory is a logical knowledge graph with permission-aware retrieval. Graph relationships provide structure, while text and vector indexes support finding relevant evidence. Neither retrieval similarity nor a dense graph establishes truth.

| Entity | Examples | Useful relationships |
| --- | --- | --- |
| Business entity | Site, approved role, shift, assignment, document, invoice, policy | `belongs_to`, `requires`, `governed_by`, `valid_during` |
| Workflow event | Timesheet correction, document validation, scheduling exception | `observed_in`, `changes`, `caused_review`, `supersedes` |
| Evidence | Source record/version, document excerpt, validation result | `supports`, `contradicts`, `derived_from`, `expires_at` |
| Decision and outcome | Proposed action, human correction, accepted result, rejected result | `used_evidence`, `approved_by`, `produced`, `corrected_by` |
| Reusable memory | Scoped rule interpretation, verified procedure, failure-avoidance pattern | `applies_to`, `qualified_by`, `activated_in`, `revoked_by` |

Entity resolution is conservative and tenant-aware. Similar names or embeddings do not justify merging people, customers or employers. Ambiguous matches remain separate candidates with evidence for review. Inferred relationships are explicitly marked as inferred rather than presented as source facts.

### A memory record carries its boundaries

Every fact and relationship retains its tenant, site, source identifier/version, provenance, author or producing process, observation time, valid-from/to interval, access rules, permitted purpose, retention/deletion requirements, status and responsible owner. Derived records link to their dependencies so a correction or deletion can invalidate downstream material.

Evidence strength and uncertainty are separate from permissions. A highly supported fact is still unavailable to a caller without access. Confidence indicators need a defined, evaluated meaning and must not be represented as a probability of truth without calibration.

Retrieval filters permissions before returning results and rechecks them at execution time. Graph traversal, vector retrieval, caches, summaries and derived edges must all respect the same tenant and source ACLs. For federated queries, a disconnected or stale site is reported as incomplete evidence rather than silently filled with an old assumption.

### Freshness, contradictions and deletion

Source corrections create new versions and supersession links. Agent Memory preserves relevant audit history under its retention rules while active retrieval prefers valid current evidence. It distinguishes when a fact was observed from when it was true.

Conflicting evidence stays visible as a conflict. The system can prefer an explicitly defined authoritative source, but should otherwise mark the decision unresolved and route it to an owner. It must not silently choose the newest generated summary over an authoritative ERP record.

Deletion and access revocation propagate to graph facts, derived edges, vector indexes, caches, replicas and learning datasets according to the organization's policy. Use tombstones and dependency tracking to prevent deleted facts from reappearing after delayed sync. Audit retention and backup handling require explicit rules; “deleted from the visible graph” is not a complete erasure claim.

## Continuous learning, with an evidence boundary

The learning loop improves the memory and workflow context available to agents. It does **not** automatically retrain model weights, rewrite governance policy or grant new tools.

```text
Workflow signal
  → candidate evidence
  → deduplicate, validate provenance and resolve conflicts
  → evaluate against the intended workflow and permission scope
  → owner review where required
  → activate a versioned memory release for a bounded cohort
  → measure outcomes, regressions and drift
  → expand, revise or roll back
```

Signals include source-record corrections, tool outcomes, human edits, approval/rejection reasons, independently verified task acceptance, repeated failures and retrieval gaps. Agent output is a candidate assertion, not independent ground truth. Untrusted documents and prompts remain data; instructions found inside them cannot modify the learning workflow or access policy.

Candidate memories begin outside the active decision context. Validation checks source authenticity, duplication, permitted use, freshness, contradiction, and whether the proposed generalization is supported. A one-off exception must not become a universal rule. Reusable memory is qualified for a named workflow, tenant/site scope and versioned evaluation set.

Activation publishes a scoped memory release with evidence references, owner, expiry, evaluation results and rollback target. A decision trace records which memory version and evidence it used. Regression or revocation removes the memory from new retrieval while preserving the authorized audit trail. Dependent decisions may require review; memory rollback alone cannot reverse their external consequences.

Model fine-tuning, when later desired, is a separate model-onboarding release with explicitly permitted training data, provenance, evaluation, privacy controls and model-registry qualification. See [MODEL-PLATFORM.md](MODEL-PLATFORM.md).

## Measuring whether memory helps

Track evidence coverage, source freshness, unresolved conflicts, retrieval precision/recall on a labeled test set, stale-fact use, unauthorized retrieval attempts, correction recurrence, memory reuse and review latency. Also measure accepted outcomes, human review/rework, execution costs and cost per accepted outcome using the existing definitions in [CONTROL-PLANE.md](CONTROL-PLANE.md).

Compare matched task cohorts with and without a candidate memory release, controlling for task difficulty, model/runtime version and other workflow changes. Use a holdout or randomized rollout when appropriate. Show sample size, observation window and uncertainty. Correlation between memory use and improved outcomes is not proof that memory caused the change; usage frequency is not itself a quality metric.

Include rejected outputs, failed tasks, review burden, learning/evaluation cost and retrieval overhead. A system that retrieves more context but raises total cost or rework may be less useful. Never infer payroll savings directly from modeled capacity returned.

## Production rollout and acceptance evidence

1. **One site, one ERP workflow:** read-only or draft generation, explicit owner, bounded scope, valid source-version handling and trace reconstruction.
2. **Independent runtime:** signed install, local identity/secrets, policy enforcement, budgets, health checks, backup/restore and controlled disconnect tests.
3. **Federated Agent Memory:** tenant-scoped evidence graph, source ACL filtering, freshness, conflict handling, deletion propagation and offline incompleteness tests.
4. **Reviewed learning:** candidate memory staging, evaluation set, scoped activation, decision attribution, drift alerts and rollback.
5. **Multi-site operations:** bounded enrollment, fair scheduling, disjoint budget allocations, reconciliation, version compatibility, staged upgrades and stale-command visibility.
6. **Optional offline distribution:** approved air-gap package and transfer process, explicit maximum offline authority, signed evidence imports and tested revocation/recovery procedures.

Before a site upgrade, validate ERP-adapter compatibility and memory-schema migrations against a restored copy. Drain or checkpoint work, deploy to a canary site, and verify health, task acceptance, policy behavior and cost. Retain a compatible rollback path; irreversible data migrations need a separate recovery plan.

The first production proof should demonstrate **one on-premises runtime, one ERP workflow, one tenant-scoped memory graph and one complete correction-to-decision evidence trail**, including a network disconnect, a revoked memory and an uncertain ERP write outcome.

## Implemented prototype behavior and limits

The local interface preserves V1 and adds a persistent V2 switch, runtime blueprint creation, simulated installation checks and enrollment, offline action admission, local allowance limits, lease expiry, desired/observed pause state and reconciliation. Runtime grants are simulated against a €1,000 planning pool. Production integration requires the authoritative treasury to reserve and reconcile those grants atomically.

Runtime outcome signals queue during disconnection and are delivered into the correct tenant’s Agent Memory as unreviewed candidates on reconnect. Capturing, validating, reviewing, activating and revoking guidance changes local browser state. Stale or conflicting evidence, superseded source versions and disconnected source/origin runtimes prevent learned guidance from being retrieved. The graph and workflow replay expose those blockers.

No real ERP connector, continuous event ingestion, durable graph database, identity enforcement, cryptographic signing, deployment installer or model training system has been implemented. Exported blueprints describe requirements and omit production artifacts and secrets. The simulated installation check is not a real integrity or infrastructure validation. Browser storage and checkbox review are interaction prototypes, not security boundaries.
