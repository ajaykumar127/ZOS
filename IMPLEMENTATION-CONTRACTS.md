# ZOS implementation contracts

Companion to [ENTERPRISE-ARCHITECTURE.md](ENTERPRISE-ARCHITECTURE.md). These are proposed production interfaces and invariants, not implemented APIs. Their purpose is to let V1 regional execution cells and V2 customer runtimes use the same tested contracts.

## 1. Define service boundaries before deployment boundaries

Begin with a modular control API and separately operated execution components. A module does not need its own microservice merely because it has a box in the diagram.

| Contract | Authority and state owner | Consumers | Availability behavior |
| --- | --- | --- | --- |
| Tenant placement | Tenant directory; one current home cell and placement generation | Ingress, control API, context federation | Cache signed mappings with explicit validity; freeze migration rather than route to an arbitrary region |
| Release and assessment | Control service; approved immutable manifests and evidence references | Cell/site reconciler and admission service | Existing valid releases continue under their envelope; new privileges require a valid approved generation |
| Workflow | Regional or site-local durable orchestration service | Ingress, workers, reviewer UI | Persist work before acknowledging acceptance; retries do not grant new authority |
| Admission | Cell/site policy evaluator; deterministic decision using current identity and local authority | Context API, model gateway, tool broker | Missing mandatory evidence or expired authority denies the requested action |
| Economic reservation | Transactional ledger for the relevant cell/site budget partition | Model gateway, tool broker, task scheduler | Atomically reserve or reject; no cache-only financial decisions |
| Model invocation | Local gateway with an active workload qualification | Agent activities | No eligible destination means bounded queueing or rejection |
| Context retrieval | Local Context API; source ACLs and memory-release status | Agent activities and authorized federation | Return provenance and completeness; required missing facts hold a consequential decision |
| Business command | Tool broker and ERP adapter; durable command journal | Workflow activity | Persist command identity and authority before dispatch; reconcile uncertain effects |
| Execution receipt | Local journal, then permitted regional evidence ingestion | Treasury, operations, learning, analytics | Deduplicate by producer epoch and sequence; never infer a missing receipt means zero spend |

Generate HTTP schemas from OpenAPI and version event payloads independently. Carry explicit schema versions, idempotency keys, deadlines and trace correlation. Use a documented compatibility window—for example, current and previous supported runtime protocol—and test it before a fleet rollout. Do not interpret that example as a guarantee of backward compatibility for every database migration.

## 2. Authenticated context and action envelope

The browser or an agent cannot choose its own tenant by supplying a header. The trusted ingress derives identity and allowed scope from enterprise membership and authenticated workload identity. Downstream services verify audience, issuer and identity binding and narrow the scope again.

An action envelope should bind at least:

```json
{
  "schema": "zos.action-envelope.v1",
  "tenant_id": "tenant-reference",
  "cell_or_site_id": "installation-reference",
  "writer_epoch": "fenced-generation",
  "task_id": "durable-task-reference",
  "command_id": "stable-idempotency-reference",
  "subject_identity": "authenticated-workload-identity",
  "purpose": "timesheet.exception.draft",
  "release_digest": "approved-manifest-digest",
  "policy_generation": "approved-policy-generation",
  "assessment_reference": "reviewed-assessment-and-revision",
  "model_qualification": "deployment-workload-configuration-reference",
  "memory_release": "scoped-guidance-release-reference",
  "tool": "erp.timesheet.exception.create",
  "payload_digest": "hash-of-canonical-approved-command",
  "expected_source_versions": [{"record": "source-reference", "version": "expected-version"}],
  "approval_reference": "approval-bound-to-this-command-or-explicit-not-required-decision",
  "reservation_reference": "ledger-reservation-reference",
  "not_before": "issuer-set-time",
  "expires_at": "issuer-set-time",
  "allowed_processing_destinations": ["explicit-approved-destination"]
}
```

This is a conceptual payload; production must define canonical serialization, signature verification, key rotation, audience, replay protection and key binding. A valid signature is insufficient if the authorization has expired, the writer epoch is fenced, the source changed, or the assessment was revoked. Evaluate the earliest applicable identity, policy, approval and economic expiry before dispatch.

Keep provider and ERP credentials in server/site secret stores. The model receives only the task data and allowed tool schema it needs. A proposed tool call is untrusted input until the broker validates it. A model content guardrail supplements these controls; it cannot replace identity, authorization or conditional ERP writes.

## 3. Business command state machine

```mermaid
stateDiagram-v2
  [*] --> Proposed
  Proposed --> AwaitingApproval: Consequential action
  Proposed --> Validating: Approval not required by policy
  AwaitingApproval --> Validating: Exact payload approved
  AwaitingApproval --> Rejected: Declined or expired
  Validating --> Held: Authority, source or budget failed
  Validating --> IntentRecorded: Durable reservation and command binding
  IntentRecorded --> Dispatching: Fresh admission check
  Dispatching --> Committed: ERP confirms effect
  Dispatching --> Failed: Definitive no-effect response
  Dispatching --> OutcomeUnknown: Timeout or lost acknowledgment
  OutcomeUnknown --> Committed: Reconciliation finds committed effect
  OutcomeUnknown --> Failed: Reconciliation proves no effect
  OutcomeUnknown --> ManualReview: Outcome cannot be established
  Committed --> Settled: Usage and acceptance recorded
  Failed --> Settled: Actual failure costs retained
  Held --> Proposed: Revised request and evidence
  Rejected --> [*]
  Settled --> [*]
```

Bind one approval to one command ID in durable state. Retries of that same command use the original idempotency identity; the approval cannot fund a different payload or task. Changed source versions require revalidation and, where material, new approval. Enforce optimistic concurrency in the ERP itself where supported. A read-then-write check in the broker cannot prevent a concurrent change made by another ERP user.

When approval consumption, reservation and command intent share one transactional owner, commit them in one database transaction. If they belong to separate stores, use a durable reserve-first protocol: idempotently reserve against the command ID, bind the approval and intent, then dispatch from a transactional outbox only after the reservation is confirmed. Recover orphan reservations through explicit reconciliation. This is a recoverable handshake, not an atomic transaction spanning the workflow engine, ledger and ERP.

For an ERP without suitable idempotency or concurrency support, keep the initial integration at read/draft level or use a specifically reviewed adapter protocol with reconciliation and operational ownership. Per-record locks inside ZOS do not lock external ERP writers.

Workflow durability also does not guarantee exactly-once ERP effects. Put nondeterministic model and external API calls in activities, retain their results, and make retries idempotent or explicitly reconcile them. [Temporal activity semantics](https://docs.temporal.io/activities), [transactional outbox pattern](https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/transactional-outbox.html).

## 4. Economic authority and offline reconciliation

Store monetary amounts as defined integer minor/micro-units or exact decimals with a currency code. Never use binary floating point as the financial source of truth. Keep an append-only journal with uniquely keyed balanced movements, then derive balances. Budget accounts, reservations, grants, settlements and adjustments are distinct entities.

For a ledger partition, maintain:

```text
Funded budget = available + active reservations + outstanding delegated grants + settled consumption
```

Each event moves value between states; it must not independently decrement several balances for the same consumption. A delegated site's unreported local spend remains inside the parent's outstanding grant until settlement is acknowledged.

Example, with EUR units for readability:

| State | Central available | Outstanding grant | Centrally settled spend | Site available |
| --- | ---: | ---: | ---: | ---: |
| Fund 10,000; grant site 1,000 | 9,000 | 1,000 | 0 | 1,000 |
| Site spends 70 while disconnected | 9,000 | 1,000 | 0 | 930 |
| Receipt batch for 70 reconciled | 9,000 | 930 | 70 | 930 |
| Site surrenders authority; closure reconciled; 930 returned | 9,930 | 0 | 70 | 0 |

The site balance is a subordinate view of the grant, not additional money. At intermediate reconciliation, ensure any confirmed spend is removed from outstanding authority exactly once. New reservations at the site still respect the original grant maximum and locally consumed amount.

Every grant and receipt carries `grant_id`, tenant/site, writer epoch, currency, amount, expiry, monotonic producer sequence and idempotency key. Reconciliation validates identity, gaps, duplicates, bounds and epoch before recording acknowledgment. Quarantine impossible sequences or spending beyond a grant. Do not reissue an expired but unreconciled balance: expiry stops new authority; it does not prove that no prior consumption occurred.

Grant closure requires durable surrender/closure acknowledgment from the site, or a controlled recovery procedure proving that the old authority cannot execute and accounting for its outstanding effects. Keep reservations for dispatched, in-flight and outcome-unknown work until settlement or verified no-effect reconciliation, even after their admission permission expires. Authorization expiry neither cancels an external operation nor erases its potential cost.

Reserve a conservative next-step upper bound, including input/output limits, permitted retries and known ancillary fees. Meter failures and cancellations too. Preserve provider-native usage categories and the effective price revision. Foreign-exchange assumptions and estimated costs remain explicit until invoice reconciliation. Where a provider does not supply a reliable bound, do not market the estimate as a guaranteed monetary cap.

During disaster recovery, a stale backup can resurrect spent grants and consumed approvals. Keep a restored cell/site quarantined until the previous writer is fenced, authority epochs are reconciled and uncertain ERP commands are resolved. Database restoration and business recovery are separate operations.

A higher central epoch alone does not fence a disconnected old writer. The fence must be enforced at the relevant broker/ERP boundary, or the old instance must be verifiably stopped/isolated and its authority expired. Where the ERP cannot enforce epochs, use the supported operational isolation procedure before permitting a replacement writer; do not issue duplicate authority while both could still act.

## 5. Runtime synchronization protocol

Use outbound authenticated connectivity with bounded retries and jitter. Control messages and evidence receipts have separate channels/queues and backpressure so large evidence uploads cannot starve stop commands or policy updates.

```mermaid
sequenceDiagram
  participant C as Regional control plane
  participant R as Site reconciler
  participant A as Local admission and ledger
  participant E as Local execution
  R->>C: Outbound mTLS connect + site epoch + watermarks
  C-->>R: Desired generation, signed release, policy, grant
  R->>R: Verify signature, generation, expiry and compatibility
  R->>A: Stage validated authority and configuration
  A-->>R: Active generation + health + durable acknowledgment
  R->>C: Applied generation and observed state
  E->>A: Request scoped action + reservation
  A-->>E: Allow within current local authority, or deny
  E->>A: Persist outcome and usage receipt
  Note over C,R: Control-link outage: no new central authority reaches the site
  E->>A: Further local request
  A-->>E: Bounded allowance only until earliest applicable expiry
  R->>C: Reconnect; upload permitted ordered receipts
  C-->>R: Deduplicated acknowledgment + eligible renewed authority
```

Command states are `requested`, `received`, `applied`, `failed` and `superseded`. Receiving a manifest is not proof that it was installed. A cloud UI must show last-observed time and generation, outstanding commands and authority expiry. Clock health and restart behavior are part of the offline contract. A local emergency stop must work without cloud access.

A fully air-gapped installation needs local identity issuance, inference, artifact verification materials, operational monitoring, backups and an approved signed transfer process. It is a distinct support profile; its control-plane status is necessarily delayed.

## 6. Agent Memory contract and deletion

The storage-neutral adapter architecture, technology fit, migration protocol and qualification requirements are detailed in [AGENT-MEMORY-STORAGE.md](AGENT-MEMORY-STORAGE.md). Agent code depends on the Context API; backend adapters qualify independently for authoritative records, objects, graph/vector/lexical projections and analytical export. The executable contract scaffold is in `contracts/agent-memory/`; it is a non-durable reference for conformance testing, not a production database connector.


Use separate namespaces and state machines for source facts, derived assertions, decision/outcome records and reusable guidance. A source correction can update a fact projection automatically after source/schema/version validation. Generalizing that correction into guidance requires qualification; a reviewer need not approve every raw ERP event.

Every fact and edge carries tenant/site, source identity and version, business-valid time, observed/ingested time, source ACL version, permitted purpose, provenance dependencies, authority class, retention and deletion status. A retrieval response includes the evidence references, applied memory release, freshness, conflicts, source completeness and permission watermark.

Authorize graph traversal and lexical/vector retrieval before information reaches the model or reranker. An edge must not reveal an unauthorized endpoint or relationship. Derived material inherits the most restrictive relevant source conditions unless a separately authorized transformation establishes a different permitted use. Sensitive tenants may need separate indexes, databases and inference caches; a shared schema alone is not isolation. PostgreSQL row security needs non-bypass service roles and explicit administrative boundaries. [PostgreSQL row security](https://www.postgresql.org/docs/current/ddl-rowsecurity.html).

For deletion or access revocation: block retrieval immediately using a tombstone/ACL watermark; invalidate dependent summaries, edges, vectors, caches and candidate datasets; purge according to the approved retention policy; collect replica/site acknowledgments. A disconnected site cannot claim receipt of a new revocation. Its local authority and freshness window bound continued use; workflows requiring immediate online revocation must not be authorized offline. On reconnect, process deletion watermarks before publishing stale learned material.

A memory rollback changes future retrieval. It does not reverse employment decisions, payroll records or messages already acted upon. Trace those dependent decisions and route any required correction through the owning business workflow.

## 7. Release compatibility and ownership

Each release manifest references runtime image digest, agent/workflow implementation, model qualification, prompts/tool schemas, ERP adapter capabilities, policy and legal assessment generation, memory schema/release, database migration compatibility, and rollback target. Changing a dependency invalidates only the affected qualification evidence according to a reviewed dependency graph; changing purpose or authorization scope forces explicit reassessment.

Separate these ownership roles: business workflow owner, platform/runtime owner, model and evaluation owner, data/ERP owner, security/legal reviewer, and incident commander. Require separation of duties for designated releases and consequential approvals. No single dashboard administrator should automatically gain authority to change employment policy, approve their own action and rewrite its audit record.

The production acceptance exercise should replay the same approved workflow in a V1 cell and a V2 installation, then inject provider failure, a stale ERP version, a missing approval, policy expiry, an unknown write outcome, an offline stop, duplicate receipts, a deleted memory and a restored stale ledger. Passing ordinary happy-path requests is insufficient evidence that these contracts hold.
