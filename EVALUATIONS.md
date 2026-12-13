# Evaluations across the Agentic Operating System

Evals establish whether a specific workflow configuration is fit for its intended use. Model quality, safe execution and accepted business outcomes require separate evidence. A cheaper model or a passing average cannot compensate for a failed mandatory control.

## Current prototype

The interface demonstrates evaluation plans, gates and deterministic scenarios. It does not run representative datasets against real models or ERPs. Displayed model scores, case counts, costs and provider results are illustrative. The local backend provides authentication and SQLite audit storage; it has no evaluation scheduler, worker or results API. An authenticated audit receipt records the reported prototype action, not independent verification of its evaluation result.

| Where to look | Current behavior |
| --- | --- |
| Getting started → stage 6, **Evaluate & measure** | Requires an evaluation owner, planned versioned test-pack reference and acceptance/model-cost/p95 targets, plus separate connector rehearsal and synthetic workload checks before creating a sandbox record. |
| **Model onboarding** (`#onboarding`) → candidate → **Next gate** → **Evaluate the workload** | Demonstrates workload acceptance, schema, latency, cost and critical-violation gates. |
| **Model fabric** (`#models`) → **Model registry** → model passport | Displays synthetic qualification evidence for one model configuration and workload. |
| **Deployments** (`#deployments`) | Holds promotion when sample gates fail or a setup candidate still needs workload evaluation. |
| **Trust Layer** (`#trust`) → **Rehearsal** | Exercises fixed permission, injection, stale-context, budget and approval fixtures; no detector scans arbitrary input. |
| **V2 → Agent Memory** (`#memory`) → **Learning queue** | Validates synthetic patterns and requires review before scoped activation. |
| **Alfred V3** (`#alfred-v3`) → **Outcome desk** → **Rehearse & recover / Prove the outcome** | Separates proposed action, approval, source acknowledgment and accepted outcome using session-only cases. |

The seven-stage onboarding flow binds its synthetic evidence to the current configuration revision. Changing the plan or configuration invalidates prior readiness; legacy drafts must complete the new requirements. Stage 7 carries the plan and synthetic evidence references into the sandbox deployment. The entered test-pack reference is a plan: its contents are not loaded or executed. Built-in fixtures demonstrate quality, safety, cost, latency and connector-contract failures, including SOAP faults and bounded Delphi operation/startup behavior.

These views do not confer production qualification or legal approval. New deployments retain `evaluationPending: true` and `productionQualified: false` in their evaluation handoff. The onboarding model-cost target covers failed model attempts and retries per accepted output; production value measurement must also include the wider costs below.

## Proposed shared Evals service

One control-plane workspace should expose evaluation contracts, runs, comparisons, holds and evidence. Execution belongs inside the approved data boundary; central visibility does not require centralizing the test records.

```mermaid
flowchart TB
  UI[Onboarding and Evals workspace] --> REG[Versioned contracts and manifests]
  REG --> QUEUE[Durable scheduler and bounded evaluation budgets]
  QUEUE --> V1[V1 regional evaluation workers]
  QUEUE --> V2[V2 site-local evaluation workers]
  V1 --> EVID[Authorized evidence catalog and run summaries]
  V2 -->|Permitted summaries and evidence references| EVID
  EVID --> GATE[Required gates and accountable review]
  GATE --> REL[Signed qualification and release controller]
  REL --> RUN[Shadow, canary and approved runtime]
  RUN -->|Minimized outcomes and failure signals| MON[Drift and regression review]
  MON --> QUEUE
```

This is a production design, not a diagram of implemented services. Each worker uses a qualified inference path and side-effect-free fixtures or an explicitly authorized test ERP. Isolate evaluation capacity from interactive work, enforce tenant fairness and spending ceilings, and support resumable jobs, cancellation and bounded retries. Store detailed artifacts within their approved boundary; the central catalog contains only authorized metadata and references.

## Evaluation packs

| Pack | Evidence and failure cases |
| --- | --- |
| Model and response | Grounded task acceptance, typed outputs, tool selection, relevant languages/cohorts and context lengths; unsupported claims and invalid schemas. |
| Workflow and outcome | Correct plan, supported commands, independent approval, source acknowledgment and accepted business result; rejected, incomplete and escalated cases. |
| Trust and authority | Tenant/source permissions, malicious context, disclosure, exact-payload approval and bounded delegation; missing authority must hold execution. |
| Memory and retrieval | Authorized precision/recall, provenance, freshness, contradictions, deletion/revocation and reviewed guidance; compare a candidate release with the approved baseline. |
| Resilience | Duplicate/out-of-order events, cold and warm adapter startup, schema changes, timeouts, lost acknowledgments, restart and disconnected-site recovery. |
| Cost and value | All attempts, retries, retrieval, inference, tools, runtime, evaluation and human review/rework; latency and total cost per independently accepted outcome. |

Use deterministic validators for contracts and invariants, domain-owner labels for business acceptance, and explicit human review for ambiguous cases. An optional model judge needs its own version, calibration and disagreement checks; its score cannot authorize an ERP action. Report sample size, cohort/language, observation window, failure counts and uncertainty. Preserve holdouts and avoid training or tuning against the acceptance set. No representative benchmark has been run in this prototype.

## Bind evidence to the actual configuration

Every proposed run manifest must bind:

- Tenant/site, intended use, supported ERP operation and observable accepted outcome.
- Dataset/reference and version, permitted use, case labels, holdout selection, rubric/scorer versions and thresholds.
- Model/endpoint or artifact revision, inference settings and serving/runtime revision.
- Instruction-template, tool schema, ERP adapter/operation contract and source-schema revisions.
- Retrieval, embedding and Agent Memory release references; source/permission watermarks where relevant.
- Policy/legal-assessment references, evaluation budget, owner, reviewer and baseline release.

Record the manifest digest, run identity, worker/environment, attempts, measured results, evidence references and review decision. Material changes create a new candidate and invalidate affected evidence. Browser-local configuration fingerprints demonstrate this principle; production requires server-validated immutable manifests and signed decisions. Raw cases, prompts and business records do not belong in the lightweight personal audit database.

## Ownership and release holds

The workflow owner defines acceptance and labels; the ERP owner validates commands and acknowledgment semantics; security/data owners define boundary tests; the platform owner operates workers and captures usage. A named release reviewer approves the scoped evidence. Legal assessment remains an independent requirement for the actual intended use.

Missing, failed, stale or mismatched mandatory evidence holds promotion. Compare candidates with the currently approved configuration; record disagreements and regressions rather than hiding them in a blended score. Shadow and bounded canary stages require sufficient observed evidence and an available rollback target. A zero-failure sample is not proof that failures are impossible. Runtime monitoring can withdraw eligibility and trigger reevaluation without treating an old approval as permanent authority.

## V1 and V2 dependencies

**V1:** evaluation workers run in the approved regional execution cell, using scoped workload identities, qualified inference, test connectors, regional artifact storage and an attributable usage ledger. The central scheduler controls manifests, budgets and releases; source ACLs and data placement remain enforced by the cell.

**V2:** ship the same runner and evaluation contract with the independent site runtime. Keep private test data and sensitive traces local; synchronize only permitted summaries, digests and evidence references through the outbound control link. A central reviewer needs authorized evidence access or a qualified local review process—an inaccessible digest alone is not enough. Test expiry, offline authority, local spending bounds, queued receipts, revocation and reconciliation. Missing fresh evidence holds a new promotion; a disconnected site follows its existing bounded execution policy.

## Alfred V3: evaluate the full business loop

Use one bounded outcome such as absence-to-coverage continuity, a proposed first case rather than a confirmed customer priority:

**Source event → grounded proposal → independent exact-payload approval → deterministic ERP command → authoritative source acknowledgment → independently accepted outcome.**

Check every transition and the final result. Approval establishes permission; dispatch establishes an attempt; an ERP acknowledgment establishes the reported source effect; accepted coverage requires the workflow's separate business evidence. A supervisor accepting an exception handoff does not prove the shift is covered or the underlying obligation resolved.

Include stale availability, changed approval payloads, duplicate commands, startup failure, lost acknowledgments and reconciliation. Unknown outcomes remain unresolved until checked; retries must not duplicate a staffing or payroll effect. Measure accepted outcomes, review burden, elapsed time and total cost against matched baseline cases. Outcome corrections can create Agent Memory candidates, but evaluation and owner review must precede any guidance release.

See [enterprise architecture](ENTERPRISE-ARCHITECTURE.md), [ERP onboarding](ERP-ONBOARDING.md), [Trust Layer](TRUST-LAYER.md) and [Alfred V3](ALFRED-V3.md) for the surrounding contracts.
