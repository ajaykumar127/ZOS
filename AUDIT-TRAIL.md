# Audit trail

The application records declared page/inspector access, access attempts and control changes with the initiating operator, session, scope, selected before-and-after values, and the outcome the simulation actually reached. Open **Audit trail** in either V1 or V2 to inspect records, filter by actor, outcome, date or text, and export the current filtered view.

The original browser-local ledger remains available in file previews. Running the local server adds authenticated SQLite receipts and a personal history view reached by clicking **Ajay Kumar**. See [AUDIT-DATABASE.md](AUDIT-DATABASE.md) for database setup, delivery, backups and the distinction between server-observed sign-in and browser-reported changes. The sections below describe the browser event contract and local ledger. It is not a production security audit service. `Ajay Kumar` identifies the operator associated with the demo session; it does not identify a real ERP process, a verified enterprise identity, or an executing agent workload.

## What is recorded

The engine observes actual state transitions and semantic events from the application. It starts its baseline after existing state has loaded. Opening a page, switching operations regions, viewing an inspector or changing a declared subview records an access observation with no operational delta. Repeated redraws of the same visible surface are deduplicated. Explicit V3 rehearsals are recorded as interface activity, never as real ERP execution. Existing sample activity is kept separate and is never retrospectively attributed to the current operator.

| Area | Recorded changes and decisions |
| --- | --- |
| Access | Known page/subview and onboarding-stage visits, inspectors, personal-history views, successful sign-in, unsuccessful sign-in, and logoff. Failed sign-ins use an anonymous actor; typed usernames and passwords are not retained. Logoff retains the actor and session captured before the session is cleared. |
| Governance | Redaction and loop-control switches, lifecycle legal-control decisions, assessment fields and revisions, evidence assertions, reviewer references, and withdrawals. |
| Tokenomics and efficiency | Applied workspace budget, routing and reservations; baseline, review-time, rework-time and capacity assumptions. A slider that has not yet been saved is not presented as an applied budget. |
| Agent and release lifecycle | Agent status, approval removal after a decision, deployment configuration, stage transitions, evaluation state and rollback. |
| Model onboarding | Candidate lifecycle, qualification/evaluation fields, retirement, model routing and capacity configuration. |
| V2 runtimes | Prepared installation fields, enrollment phase, connection status, desired and observed execution state, local hold, lease, allowance and simulated spending, queued receipt counts, assessment revision and pending signal counts. |
| Agent Memory | Source freshness and revision, candidate lifecycle, validation and review state, originating runtime, and the selected storage technologies. Runtime-originated signals use the originating site's tenant rather than the currently viewed memory tenant. |
| ERP onboarding | Saved organization and owner labels, ERP and connector choices, selected agent/model/memory settings, budget, assessment and review flags, configuration revision, rehearsal outcome and launch linkage. |
| Workspace and export | Regional workspace reset and requests to export workspace evidence, legal control evidence, runtime blueprints, memory storage manifests or the filtered audit view. Only request metadata enters the audit record; export preparation does not assert that the browser completed the file download. |

For records spanning multiple tenants, the tenant field is null and the affected identifiers remain in the change paths. Operational labels such as organization, owner, runtime name and evidence reference may themselves contain personal or confidential information; these selected labels are not automatically anonymous.

## Meaning of the outcome

| Outcome | Meaning |
| --- | --- |
| `applied` | The selected change is present in the local simulation. It is not proof of a production API call or an ERP commit. Attaching reviewed evidence and saving an assessment are applied configuration changes even if additional workflow review is still required. |
| `blocked` | A policy or lifecycle decision held the requested transition. Any accompanying diagnostic or evidence changes remain visible without claiming that the business action succeeded. |
| `pending` | The central request or local work exists, but a required reconciliation or acknowledgment is outstanding. For example, pausing a disconnected runtime changes desired state while its observed state remains running. |
| `nochange` | An access-related observation, allowed policy check, export request or other event has no recorded control-state mutation. An allowed legal-check receipt does not by itself mean a business operation executed. |

The record's enforcement explanation distinguishes central desired state from simulated site acknowledgment. A disconnected site's pending pause does not make an unrelated online site's acknowledged pause pending. Signal capture while disconnected retains a pending receipt until reconciliation. Local lease expiration is an applied lease change whose effect is to block subsequent execution.

The prototype has no live ERP transaction. In production, a timeout after submitting an ERP command must remain **outcome unknown** until reconciliation establishes whether the ERP committed it. Do not translate a timeout, queued request, or an agent's natural-language claim into success or failure. The production event model should add explicit command-requested, accepted, committed, rejected and outcome-unknown states and retain the ERP acknowledgment reference.

## Event contract

Each record contains:

```text
id, sequence, timestamp (UTC)
actor { id, name, type }, sessionId
action, title, target
scope { operations, tenant, experience }
outcome, enforcement, reason
changes [ { path, before, after } ]
policyVersions { workspace, ruleset, runtime, assessmentRevision }
correlationId, simulation
```

Fields absent from the relevant policy context may be null or omitted. `correlationId` groups observations from the same UI action; a policy decision and its resulting change can be separate records. Timestamps are stored in UTC and displayed in `Europe/London`. Neither the browser clock nor demo identity is a trusted authority.

The change snapshots select declared fields rather than serializing application state. They exclude passwords, attempted login usernames, credential references, provider connection values, raw prompts, source-document contents, embeddings and arbitrary tool/ERP payloads. Sensitive-key paths are rejected, and common credential patterns are redacted as a secondary precaution. This is not a general-purpose data-loss-prevention classifier. New capture fields require a privacy review and a focused regression check.

The module exposes `auditRecord(input)`, `auditEntries(scope)`, `auditExportData(scope)`, `auditStatus()` and `auditFlush()`. Entries returned to callers are copies. The default scope is the active operations region plus shared access records. The UI export applies the active filters; the internal `all` scope is available for integration verification, not exposed as a cross-region UI permission mechanism.

## Persistence and limitations

The separate `zos-audit-v1` local-storage ledger survives resets of the European and Latin American sample workspaces. It also survives a page reload on the same browser origin. A different origin, browser profile, device, or removal of browser data has a different or missing history. There is no automatic retention deletion or silent record-count cap.

Persistence errors are visible in the audit page. When storage is unavailable or full, new observations remain in memory and can be exported before the tab closes. If an existing ledger cannot be parsed or fails schema validation, it is left untouched; the new in-memory history is not substituted over the unreadable data. The control change and audit write are not transactional, and the prototype continues operating when audit persistence fails.

Each write attempts to merge records already present in local storage. This is a best-effort read/merge/write operation, not an atomic multi-tab transaction. Overlapping writes can overwrite records, and independently created records can share a sequence value. A UUID identifies the record; sequence is a local display order, not a globally authoritative ordering guarantee. An idle tab also need not immediately display another tab's newest entries. The entire ledger is read and serialized, so browser quota and large-history performance limit this design.

Anyone able to modify this origin's browser storage or JavaScript can alter or delete the ledger and impersonate the demo actor. There are no cryptographic integrity proofs, independent timestamps, access-enforced retention, server acknowledgments or WORM guarantees. Application reset preserving the ledger does not make it immutable. A successful browser write means local persistence was observed, not durable enterprise delivery.

Instrumentation covers the current application mutation paths through action context, save/render boundaries, semantic events, compliance receipts and onboarding saves. It is not a universal observer for arbitrary JavaScript, developer-console mutations, future modules or external services. Before adding a new mutation path, select safe fields, establish its initiating context, and test the actual transition and any blocked or pending alternatives.

## Production implementation

Integrate this contract with the services described in [Enterprise architecture](ENTERPRISE-ARCHITECTURE.md), [V2 architecture](V2-ARCHITECTURE.md) and the [Agent Memory contracts](contracts/agent-memory/README.md).

1. **Establish trusted identity and authority.** Validate OIDC/SAML sessions at the control-plane API and authorize each mutation. Record the initiating human or agent, any delegation chain, and the executing workload identity as separate fields. A local runtime certificate identifies the site workload; it does not replace the human initiator. Keep raw identity tokens out of events.
2. **Commit state and evidence together.** Write the authoritative state transition and an audit outbox record in the same database transaction. An authenticated collector publishes the outbox to a regional audit service using idempotent event IDs. Make the audit-failure policy explicit for consequential actions; a production operation may need to fail closed if its mandatory evidence cannot be committed.
3. **Preserve command and acknowledgment boundaries.** Give each workflow, task, command and attempt stable IDs. Record a control-plane request independently of the site's signed acknowledgment and any downstream ERP receipt. An on-prem runtime keeps a durable local outbox while disconnected and reconciles without silently re-executing an uncertain ERP command.
4. **Protect the evidence store.** Use restricted append-only service writes, separate administrative privileges, encryption, monitored backups and an approved retention schedule. Where required, add object-lock/WORM retention, signed batches or hash-chain integrity evidence and independent time sources. These require an operational design; a browser hash alone does not make a trustworthy log.
5. **Enforce regional and tenant boundaries.** Apply server-side tenant authorization to ingestion, search and export. Route events to the approved residency boundary, minimize personal data, restrict sensitive fields and record audit access/export operations. Define lawful retention and deletion handling with the organization's governance owners rather than treating infinite retention as a default.
6. **Operate it as a dependency.** Monitor delivery lag, missing sequence/acknowledgment ranges, redaction failures, rejected schemas and dropped events. Version event schemas, test migration and restore, and reconcile control-plane, runtime and ERP evidence. Use an indexed query projection for the UI while preserving the authoritative retained records separately.

## Verification

`tests/audit-trail.mjs` exercises real UI and application mutations: actor/session attribution; exact policy and budget deltas; agent pause; blocked legal actions; evidence attachment; approval and model retirement; offline desired state followed by acknowledgment; unrelated-site isolation; memory changes; storage and onboarding redaction; regional navigation; reset and reload preservation; anonymous login failures; filtered export and inspector behavior; storage failure; and the standalone preview bundle. The suite does not certify production security, legal compliance, atomic storage or external execution.
