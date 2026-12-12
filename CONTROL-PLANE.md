# Agentic Operating System — control-plane design

**Status: design prototype.** All agents, events, budgets, outcomes, and calculations are illustrative. The interface runs locally with simulated state. It has no connection to deployed agents, payroll, customer records, model providers, or production infrastructure. Proposed controls below describe the intended production architecture, not capabilities already implemented.

The purpose is to make every field agent accountable to an owner, a clear mandate, a bounded budget, and a measurable outcome. Operators should be able to understand what an agent may do, why an action was permitted, what it cost, and whether it produced an accepted result.

## System design

```text
Operator command center
        │ authenticated commands, roles, approvals
        ▼
Central control plane
├── Agent registry: owner, purpose, tenant, identity, version, region
├── Policy service: inheritance, versioning, simulation, decision records
├── Budget ledger: allocation, reservations, metered costs, reconciliation
├── Deployment controller: release gates, canaries, rollback, pause
└── Evidence service: action traces, outcomes, incident records
        │ signed, short-lived execution leases
        ▼
Runtime broker / enforcement gateway
        │ validates permission and reserves budget before each action
        ▼
Field agents → approved models, tools, retrieval sources, business systems
        │ metering, outcomes, heartbeats, policy decisions
        └───────────────────────────────→ evidence and budget services
```

An execution lease binds the agent identity, tenant, approved version, policy version, allowed tools, data region, task budget, and expiry. Field agents cannot grant themselves broader access. Business-system credentials belong to scoped service identities and are brokered by the runtime; the browser never receives production secrets.

Policy precedence is **organization → region → tenant → agent → task**. Lower levels can tighten restrictions. Relaxing an organization restriction requires an explicit, versioned exception with an owner, justification, expiry, and designated approval. Deny rules take precedence over ordinary allow rules.

The control plane is separated from the execution path. If it becomes unavailable, expired leases and unknown permissions block new consequential actions. Existing work follows its defined lease and recovery policy. A pause blocks new leases and new tool actions; the console separately reports in-flight operations and acknowledgment status. A pause must not be presented as proof that an already submitted external operation was canceled.

## Field-agent roster

| Agent | Bounded mandate | Example decision boundary |
| --- | --- | --- |
| Talent matcher | Suggest candidate matches using approved job-relevant information | Recruiters retain employment decisions; proposed matches include supporting evidence |
| Shift planner | Propose staffing coverage within configured constraints | Changes beyond assigned limits require an authorized operator |
| Payroll validator | Detect inconsistencies and prepare review items | Cannot release payroll, change bank details, or execute payments |
| Compliance monitor | Check configured document requirements and flag gaps | Findings route to a responsible reviewer; the agent does not certify legal compliance |
| Onboarding concierge | Guide approved onboarding steps and identify missing information | Sensitive data access is scoped; exceptions and unapproved commitments escalate |
| Invoice reconciler | Compare approved invoice and transaction records | Cannot change payment destinations, execute refunds, or settle invoices |

Each agent has a visible passport: owner, mandate, version, autonomy level, tenant, region, tool scopes, budget, policy version, and last heartbeat. These are proposed operational boundaries, not a statement of compliance with any jurisdiction's requirements.

## Governance and guardrails

| Layer | Proposed control | Operator evidence |
| --- | --- | --- |
| Identity | Agent-specific identities, scoped tools, tenant isolation, short-lived credentials | Identity, tenant, and authorized scope on each action |
| Data | Approved retrieval sources, field minimization, sensitive-log redaction, retention and region rules | Source references and policy outcomes without exposing restricted content |
| Action | Separate read, draft, write, and consequential actions; check approvals immediately before execution | Requested action, approver, policy version, decision, and timestamp |
| Quality | Validate outputs, require supporting evidence where appropriate, detect repeated failures, escalate uncertainty | Validation results and independent outcome acceptance |
| Economics | Reserve spend, cap task cost and retries, limit context and concurrency, prevent unbounded loops | Actual and reserved cost attributed to task and agent |
| Operations | Heartbeat, lease expiry, circuit breakers, quarantine, staged deployment, rollback | State transitions, acknowledgments, incident ownership |
| Accountability | Named owners, versioned exceptions, trace IDs, audit retention | Reconstructable action history with sensitive fields protected |

The proposed autonomy ladder is **Observe → Recommend → Act with approval → Bounded autonomy**. Raising autonomy changes a specific permission set and requires evaluation against that set; a single global slider must not silently grant every capability. Production approvals require role enforcement and, for designated sensitive operations, separation of proposer and approver.

## Token treasury

Track allocations and costs by organization, tenant, team, agent, task, model, and tool. Token counts explain consumption; currency costs allow comparison across providers and operations.

```text
Available budget = allocation − actual spend − active reservations
Execution cost = model cost + tool/retrieval fees + attributable runtime cost
All-in cost = execution cost + human review and rework cost
```

Before an action, atomically reserve a conservative allowance for the next bounded step. Reconcile metered usage on completion and release unused reservations. Failed attempts, retries, and rejected outputs retain their costs. Idempotency keys prevent duplicate reservations and duplicate execution when requests are retried. Concurrent workers must share the same authoritative budget ledger.

Model accounting separates uncached input, cached input, and output so that cached tokens are not counted twice. Store provider, model version, effective price schedule, quantity, currency, and any exchange-rate reference. Include retrieval, external-tool, and attributable runtime costs. Reconcile provisional estimates against provider billing; label estimates until reconciliation succeeds.

Routing modes such as Economy, Balanced, and Quality-first should retain explicit quality and policy thresholds. Budget pressure can reduce concurrency, select an evaluated cheaper model, or queue work. It must not disable mandatory controls. Runway forecasts show their observation window and assumptions; they are estimates, not guaranteed spend limits.

## Measuring efficiency

Use three separate measures instead of an opaque blended score:

1. **Acceptance rate:** independently verified outcomes divided by attempted tasks.
2. **Human effort reduction:** baseline effort for accepted outcomes minus all attributable review and rework, divided by that baseline effort.
3. **Cost per verified outcome:** all execution and human review/rework costs divided by accepted outcomes.

These metrics describe different tradeoffs. A cheaper run that produces fewer accepted outcomes is not automatically more efficient. Baselines must describe equivalent work at comparable quality. Outcome acceptance must be defined per task type and should not rely solely on an agent declaring its own success.

### Illustrative 30-day microtask sample

This deliberately synthetic example concerns short experimental microtasks. The **0.6-minute baseline is an assumption**, not an observed staffing or payroll benchmark. It does not establish financial savings, production reliability, or the suitability of an agent for any employment decision.

| Input or result | Value |
| --- | ---: |
| Attempted tasks | 20,000 |
| Verified accepted outcomes | 18,640 |
| Acceptance rate | 93.2% |
| Assumed baseline per accepted outcome | 0.6 minutes |
| Baseline effort for accepted outcomes | 11,184 minutes / 186.4 hours |
| Human review, across all attempts | 1,800 minutes |
| Human rework, across all attempts | 360 minutes |
| Total review and rework | 2,160 minutes / 36 hours |
| Net capacity returned | **9,024 minutes / 150.4 hours** |
| Human effort reduction | **80.7%** |
| Model cost, including failed/rejected attempts | €1,248 |
| Tool cost | €216 |
| Attributable runtime cost | €180 |
| Total execution cost | **€1,644** |
| Assumed human labor rate | €20/hour |
| Review and rework cost | €720 |
| All-in cost | **€2,364** |
| Cost per verified outcome | **€0.126824**, displayed as **€0.127** |

```text
Acceptance rate = 18,640 / 20,000 = 93.2%
Baseline effort = 18,640 × 0.6 = 11,184 minutes
Capacity returned = 11,184 − 1,800 − 360 = 9,024 minutes = 150.4 hours
Effort reduction = 9,024 / 11,184 = 80.6867…% ≈ 80.7%
Execution cost = €1,248 + €216 + €180 = €1,644
Human cost = (1,800 + 360) / 60 × €20 = €720
All-in cost = €1,644 + €720 = €2,364
Cost per verified outcome = €2,364 / 18,640 = €0.126824…
```

Capacity returned is potential capacity, not realized payroll savings. The sample covers the stated execution, review, and rework cost categories; a production financial assessment would also identify relevant platform, implementation, supervision, and other overhead. Keep task-level records so baselines, acceptance, costs, and time use the same cohort and measurement window. Report missing measurements explicitly. For zero accepted outcomes, cost per outcome is undefined; show “No accepted outcomes” rather than zero. Negative capacity returned remains negative. Aggregate using sums and matched baselines, not an average of percentages.

## Deployment command center

| Stage | Entry and promotion evidence |
| --- | --- |
| Sandbox | Synthetic inputs, scoped test tools, policy checks, cost estimates, failure-path tests |
| Shadow | Compare proposed actions with the existing workflow; no autonomous external writes |
| Canary | Explicitly selected small cohort, bounded permissions and spend, named operator, rollback path |
| Production | Agreed task-specific quality, safety, latency, cost, and observability thresholds satisfied |
| Pause / quarantine | Stop new actions, surface in-flight acknowledgments, preserve evidence, assign incident owner |
| Rollback / retirement | Restore an approved version, revoke obsolete leases and credentials, resolve queued work |

Promotion gates are versioned and task-specific. A release cannot pass merely because its aggregate acceptance rate looks healthy while a critical policy test fails. Rollback restores approved executable and policy versions; it does not undo already completed external transactions. External writes need appropriate idempotency and compensating workflows.

The interface can make these controls tangible through a policy simulator, budget allocation editor, agent passport, canary progress view, approval queue, and evidence replay. Prototype interactions must remain labeled as simulations and distinguish a requested command from an acknowledged runtime change.

## Production integration gaps

The local prototype supplies an experience and design vocabulary. A deployable operating system still requires:

- An authenticated server, organizational roles, tenant isolation, and approval enforcement.
- A real agent registry, runtime broker, signed leases, credential management, model/tool adapters, and controlled network access.
- Durable policy storage, atomic budget reservations, billing ingestion, cost reconciliation, and idempotent execution.
- Reliable metering, independent outcome verification, measured baselines, trace storage, retention controls, and incident alerting.
- Deployment infrastructure, version provenance, task queues, canary routing, health gates, and tested recovery procedures.
- Organization-approved privacy, security, employment, contractual, and operational requirements translated into tested policies.
- Explicit integration contracts for Zvoove business systems and providers, with credentials and access granted through approved channels.

The next implementation decision is which narrowly scoped agent and microtask to connect first. Establish its owner, authorized tools, outcome acceptance rule, baseline measurement, budget, and recovery behavior before allowing production actions.

## Model-platform extension

The prototype now includes a model registry, onboarding studio, routing lab and capacity planner. Agent passports expose a workload alias rather than an unrestricted provider endpoint. The proposed platform qualifies each deployment for its workload and policy, then filters routing by lifecycle, region, evaluation and budget.

See [MODEL-PLATFORM.md](MODEL-PLATFORM.md) for the provider portfolio, durable onboarding architecture, immutable release evidence, qualified failover, quota admission and open-weight serving strategy. These remain local simulations and architecture proposals; no inference providers are connected.

## V2 distributed operating model

The V1/V2 switch preserves the central experience while adding independently deployed on-prem runtime plans and Agent Memory. Each site retains local enforcement, scoped ERP access, a disjoint budget allowance and an expiring execution lease. The central graph exposes authorized tenant context and reviewed guidance with source freshness and runtime reachability checks. See [V2-ARCHITECTURE.md](V2-ARCHITECTURE.md) for the proposed runtime packaging, control link, ERP integration, memory lifecycle and production rollout.
