# Agentic Operating System — model onboarding and scale

## Trust Layer integration

Model onboarding must qualify the exact endpoint contract as well as model capability: processing boundary, permitted data classes, provider retention and training terms, logging behavior, fallback destinations and workload-specific protection requirements. Evidence must cover the exact ZOS provider account, endpoint and deployment configuration. See [Trust Layer — endpoint assurance](TRUST-LAYER.md).


**Status: proposed architecture and interactive design prototype.** Provider connections, evaluations, budgets, traffic and releases in the interface are illustrative. No endpoint, cloud account, model deployment or production agent is connected. Candidate model names identify possible configurations to assess; they are not claims of current account access, regional availability, suitability or latest-version status.

The model platform gives every agent a governed way to consume intelligence across providers. Its unit of approval is **a specific deployment, for a specific workload, under a specific policy**. A model approved for document summarization does not automatically become eligible for payroll validation or candidate matching.

## Current prototype and proposed platform

The current interface demonstrates a seven-record candidate registry, workload qualification, simulated lifecycle states, routing-pool selection and a capacity worksheet. Routing selection illustrates which deployments satisfy the chosen requirements; it does not provide manual primary/fallback assignment or send inference requests. Capacity changes are planning assumptions, not cloud scaling commands.

The product surfaces and runtime services below describe the proposed production platform. Live credential validation, benchmark execution, immutable approval signing, traffic distribution, automatic scaling, billing reconciliation and deployment retirement enforcement remain implementation work.

## Proposed product surfaces

| Surface | Operator question | Useful action |
| --- | --- | --- |
| Model registry | What can we use, where, and for which work? | Inspect model passports, ownership, qualifications and lifecycle state |
| Onboarding studio | What must happen before this candidate can serve work? | Connect a reference, run evaluations, resolve blockers and request approval |
| Routing and capacity | Where does a request go, and why? | Assign a qualified primary and fallback, set quotas, simulate failures |
| Release evidence | What changed, who approved it, and can we return? | Inspect immutable evidence, promote a canary, roll back or retire |

The registry distinguishes **catalogued**, **connected**, **qualified** and **active**. Discovery alone grants no execution permission. A model passport should show its actual allowed workloads, not a single universal “approved” badge.

## Initial candidate portfolio

| Candidate | Proposed provider / serving mode | Design role to evaluate | Official reference |
| --- | --- | --- | --- |
| Claude Sonnet 4.6 | Amazon Bedrock managed inference | A quality-oriented candidate for demanding agent workloads | [Sonnet 4.6 model card](https://docs.aws.amazon.com/bedrock/latest/userguide/model-card-anthropic-claude-sonnet-4-6.html) |
| Claude Sonnet 5.5 | Amazon Bedrock managed inference | A second managed candidate to qualify against the same workload contract | [Sonnet 5.5 model card](https://docs.aws.amazon.com/bedrock/latest/userguide/model-card-anthropic-claude-sonnet-5-5.html) |
| GLM 5.3 Flash | Fireworks serverless inference | A candidate for shared, usage-billed inference | [Fireworks serverless quickstart](https://docs.fireworks.ai/getting-started/quickstart.md) |
| Qwen3-32B | Private open-weight serving, with a validated runtime such as vLLM | A candidate for a controlled private inference pool | [Qwen3 publisher announcement and serving guidance](https://qwenlm.github.io/blog/qwen3/) |
| Llama 3.3 | Fireworks dedicated deployment | A candidate for allocated inference capacity | [Llama 3.3 70B Instruct model card](https://fireworks.ai/models/fireworks/llama-v3p3-70b-instruct) |
| gpt-oss-120b | Fireworks dedicated deployment | An additional open-weight candidate to qualify against the same workload tests | [gpt-oss-120b model card](https://fireworks.ai/models/fireworks/gpt-oss-120b) |
| Mistral Small 3.1 | Private open-weight serving, with a validated runtime such as vLLM | A second private-pool candidate for capability and economics comparison | [Mistral Small 3.1 publisher model card and vLLM guidance](https://huggingface.co/mistralai/Mistral-Small-3.1-24B-Instruct-2503) |

These are hypotheses to test, not a performance ranking. Resolve exact provider IDs or artifact revisions during onboarding. For each deployment, verify account entitlement, region, inference mode, API capabilities, context and output limits, permitted data handling, license terms, quota and price schedule. A family name cannot establish those properties.

The Fireworks connector should support **serverless and dedicated** modes as distinct deployment types. A catalog entry being available in one mode must not imply availability in the other. Fireworks describes serverless as shared infrastructure with per-token billing and dedicated deployment as a separate capacity option. [Fireworks serverless overview](https://docs.fireworks.ai/serverless/overview.md). Private open-weight serving must similarly qualify the exact model and runtime combination rather than assume API compatibility proves behavioral compatibility.

Public references were checked on 12 December 2026. Catalog evidence does not establish live account access or approved production use, and the example versions above are not described as the latest available models.

## Registry objects and relationships

| Object | Required responsibility |
| --- | --- |
| Catalog entry | Identify the model family, immutable version, documented capabilities, provenance and license metadata |
| Provider connection | Bind a cloud identity or secret reference to an account, approved regions, network policy, owner and quota scope |
| Deployment | Bind an exact model to an endpoint, provider, region, serving mode and versioned runtime configuration |
| Workload qualification | Store evaluation evidence and approval for a deployment, task contract, languages, risk class and policy version |
| Routing alias | Provide an agent-facing name, such as `talent.shortlist`, backed only by eligible deployments |
| Release | Record approved route weights, gates, fallback rules, evidence references and the previous approved release |

Agents invoke aliases. They do not select arbitrary endpoints or embed provider credentials. The gateway resolves the alias after applying the caller's tenant, policy and budget context.

For private models, identify the weights digest, tokenizer, prompt/chat template, quantization, adapters and serving-runtime version. For managed endpoints, retain the provider's model/version identifier, endpoint or inference-profile reference and the effective request configuration. Account, region and cross-region routing policy are explicit fields.

## Proposed architecture

```text
Command center / self-service onboarding API
                │ authenticated requests and approvals
                ▼
Model platform control plane
├── Registry and immutable deployment manifests
├── Provider connection and capability validation
├── Onboarding workflow engine and evaluation scheduler
├── Policy, qualification and release services
├── Budget, quota and capacity planning
└── Evidence, metering and operational ownership
                │ signed route releases and execution policy
                ▼
Inference gateway / admission controller
├── Resolve alias and validate workload qualification
├── Enforce identity, tenant, region and capabilities
├── Admit against budget, quota and concurrency
└── Route, stream, cancel, reconcile and record
                │
     ┌──────────┼──────────────────┐
     ▼          ▼                  ▼
Bedrock     Fireworks          Private serving
adapter     adapter           controller / runtime
     └──────────┴──────────────────┘
                │ measured cost and outcome evidence
                └─────────────────→ control plane
```

The gateway normalizes request contracts, errors and telemetry while preserving provider-specific capabilities. It must reject unsupported requirements rather than silently drop parameters, tools, output constraints or safety controls. An OpenAI-style API surface is an integration convenience, not proof that two deployments behave identically.

Production secrets remain in the organization's secret manager or cloud identity system. The browser stores reference names and connection status only. Credentials should be scoped to the intended deployment and workload; onboarding must not give agents permission to create or expand their own provider access.

### Provider-specific contract checks

- **Bedrock:** record the API endpoint and inference-profile contract explicitly. Supported features can depend on endpoint and model; the Sonnet 5.5 card, for example, distinguishes Runtime and Mantle capabilities. [AWS model card](https://docs.aws.amazon.com/bedrock/latest/userguide/model-card-anthropic-claude-sonnet-5-5.html). Verify actual inference-profile destination regions rather than treating a source region or an `eu.` prefix as sufficient residency evidence. [AWS inference profiles](https://docs.aws.amazon.com/bedrock/latest/userguide/inference-profiles-support.html).
- **Fireworks placement:** record the actual placement contract and region quota. A regional grouping and a specific region are different deployment choices; the platform must not convert a broad label into an unsupported residency assurance. [Fireworks deployment regions](https://docs.fireworks.ai/deployments/regions.md).
- **Fireworks compatibility:** use its documented OpenAI-compatible interface where appropriate, while testing behavior such as context-limit handling instead of assuming parameter equivalence. [Fireworks OpenAI compatibility](https://docs.fireworks.ai/tools-sdks/openai-compatibility.md).
- **Custom weights:** validate artifacts before release. Fireworks documents a custom-model upload and validation flow; a private serving pool needs an equivalent provenance, validation and readiness contract. [Fireworks custom models](https://docs.fireworks.ai/models/uploading-custom-models.md).

## Onboarding as a durable workflow

1. **Register and connect.** Select the workload template, accountable owners, provider connection reference, region and exact candidate configuration. Validate identity and endpoint access with a bounded diagnostic request.
2. **Validate the contract.** Check required capabilities, parameter handling, context/output ceilings, structured outputs, tool schemas, streaming, cancellation and error semantics. Record unsupported features as blockers.
3. **Evaluate.** Run versioned task and policy tests against both the candidate and the current approved deployment. Include the relevant languages, task lengths, failure paths and concurrency conditions.
4. **Govern.** Review evaluation evidence, data boundary, permissions, economics, operating ownership and recovery behavior. Bind approval to an immutable manifest and evidence digest.
5. **Shadow.** Generate candidate responses alongside the existing path without giving the shadow output authority to initiate business-system writes. Compare acceptance and economics using the same cohort.
6. **Canary.** Admit only an explicitly bounded portion of eligible traffic. Enforce maximum traffic share, spend, concurrency and observation window; retain the approved primary for the rest. Canary status is not equivalent to full activation.
7. **Activate.** Promote the routing release only when its task-specific gates pass and required owners approve. Keep the prior approved release available for rollback.
8. **Monitor and retire.** Re-evaluate on material configuration, policy, workload or quality changes. On retirement, remove eligibility, invalidate aliases that would resolve only to the retired deployment, stop new admission and drain in-flight work under its recovery policy.

Workflow jobs need durable state, idempotency keys, retries limited by stage, cancellation and clear ownership. Interrupted onboarding resumes from verified evidence; it does not silently skip stages. Show blockers such as connection failure, evaluation regression, missing owner, quota restriction and awaiting approval.

### Immutable approval

Approval signs a digest covering the deployment manifest, workload contract, evaluation-set version, results, policy version and release configuration. Editing a material field creates a new candidate revision. It cannot inherit the previous revision's approval by keeping the same display name.

Approval validity and current eligibility are separate. An approved deployment can become ineligible because its policy expired, its endpoint is unhealthy, capacity is unavailable or its current price exceeds an economic gate. Revalidate the relevant evidence; do not treat an old approval as an unconditional execution permit.

## Evaluation and promotion gates

The [shared Evals design](EVALUATIONS.md) connects these model gates to onboarding, complete workflows, Trust Layer checks, Agent Memory and regional or site-local evaluation workers. Its implementation boundary is explicit: current results are synthetic, and the production evaluation service remains proposed.

Use independent, workload-specific gates rather than an opaque blended score:

- Task acceptance against an independently defined outcome contract.
- Critical policy violations and unauthorized data or tool access.
- Structured-output validity and tool-call correctness.
- Grounding and source fidelity where the workload requires evidence.
- Language coverage and behavior across relevant context lengths.
- End-to-end latency, time to first token, completion rate and error rate.
- Execution, retry and human-review cost per accepted outcome.
- Performance under the intended concurrency, quota and serving configuration.

Thresholds belong to the task. Aggregate quality cannot compensate for a critical policy failure. A candidate with lower token prices may cost more per accepted outcome if it retries more often or requires more review.

The prototype's passing and failing evaluation scenarios demonstrate gate behavior using synthetic data. They are not real benchmark runs. Production gates require representative versioned samples, outcome owners and sufficient observations to support the release decision.

## Routing, failover and admission

For each request, the gateway first resolves the alias and builds an eligible pool using tenant, region, workload qualification, required capabilities, release state and health. It then checks budget, provider quota, concurrency and queue limits before choosing a route and reserving funds.

Routing may prioritize quality, latency or expected cost per accepted outcome within that eligible pool. “Economy” never bypasses mandatory policy. A canary receives only its bounded share of otherwise eligible traffic; it is not a general fallback until explicitly qualified and released for that role.

Fallbacks are separately qualified deployments. A primary-provider failure cannot authorize another region, tenant, model capability or spending envelope. Every fallback attempt consumes the same task budget, observes a bounded retry/deadline policy and gets its own reservation and trace. If no eligible route can be admitted, queue within defined limits or return a clear failure.

Use endpoint circuit breakers and backoff for transient errors. Keep model retries separate from consequential tool execution: a repeated inference request must not duplicate a payroll, scheduling or customer-system action. Tool writes remain behind the existing execution broker and its idempotency and approval rules.

Retirement must invalidate route eligibility immediately and propagate a versioned alias change. If no remaining deployment satisfies the contract, the alias fails closed rather than resolving to an unqualified model. Already submitted requests require explicit drain, cancellation and settlement handling.

## Scaling inference and the onboarding service

### Provider and request capacity

Maintain quotas at their real scope: account, region, deployment and applicable request/token units. Track request rate, input/output token rate, concurrent streams, queue length and deadline budget separately. Concurrency is not a substitute for token-rate admission.

Use bounded per-tenant queues and fair scheduling so one onboarding run or customer cannot exhaust the platform. Evaluation traffic receives an explicit pool and budget instead of competing invisibly with production. Large requests are rejected or scheduled according to declared limits before consuming scarce capacity.

### Private and dedicated serving

Scale using queued token demand, latency objectives, replica readiness and available accelerator/KV-cache memory. Observe prefill and decode behavior separately. Set maximum context, output and batch limits so a few long requests cannot consume all capacity. Keep a deliberate warm-capacity floor when the workload cannot tolerate startup delay.

KV-cache admission, eviction and reuse must respect tenant and data boundaries. Reuse cannot cross incompatible model, tokenizer or serving configurations. Cache occupancy and fragmentation are operational capacity measures; a cache hit is not evidence that a task outcome is correct.

Streaming requests retain reservations and concurrency accounting until completion or confirmed termination. Client disconnection does not prove provider work stopped. Propagate cancellation where supported, track unacknowledged termination, and retain estimated liabilities until metering or billing reconciliation settles them.

For Fireworks scale-to-zero deployments, its documented cold-start behavior returns 503 while capacity starts rather than retaining those requests in a provider queue. The platform therefore needs its own bounded queue/retry policy and a workload-specific decision about keeping warm capacity. [Fireworks autoscaling](https://docs.fireworks.ai/deployments/autoscaling.md).

### Scaling model onboarding

Offer approved provider templates and reusable workload evaluation packs. Submit onboarding through an API or command-center form into a durable queue. Separate connector validation, evaluation, artifact processing and release tasks so each can scale and retry independently.

Store immutable manifests and evaluation artifacts once, with provenance and access controls. Reuse verified evidence only when its input/configuration digest matches. Limit parallel evaluation jobs, provider spend and accelerator usage by tenant and team. Provide queue estimates, stage progress, blockers and an owner rather than a generic “processing” status.

## Tokenomics and cost attribution

Support two distinct cost bases:

| Serving economics | Cost record |
| --- | --- |
| Usage-billed inference | Separate uncached input, cached input, output and other provider charge classes using the effective rate schedule |
| Provisioned or self-managed inference | Capacity commitments, accelerator/runtime usage, replicas, idle capacity, storage and attributable operations |

Show marginal request cost separately from fully allocated operating cost. Charge idle or reserved capacity through a documented allocation rule; do not count the same capacity charge both as a fixed cost and again in per-request execution totals.

Before admission, atomically reserve a conservative bounded allowance across task, agent, team and organization budgets. Reconcile measured usage when the request completes, charge failures and retries, and release only the unused portion. Incomplete streams may remain provisional until provider reconciliation. Record pricing version, currency, exchange-rate reference and estimation status.

Token counts explain consumption; cost per independently accepted outcome explains usefulness. Keep the accepted-outcome cohort aligned with its execution, retry, review and rework costs. Reserved funds are a liability against the remaining budget, not realized spend or an efficiency benefit.

## Ownership and operational evidence

| Owner | Accountable for |
| --- | --- |
| Platform engineering | Connectors, registry, workflow engine, gateway, serving reliability and recovery |
| Workload owner | Acceptance contract, representative evaluation data, permitted agent use and business outcome verification |
| Governance owner | Policy boundaries, required approvals, exceptions and audit retention |
| Finance / operations owner | Allocation, rate schedules, provider reconciliation, capacity commitments and chargeback |

Correlate agent task → routing alias/version → eligibility decision → deployment → reservation → stream/request → metered usage → outcome. Record the rejected routes and their reasons without logging sensitive prompts by default. Monitor policy failures, acceptance drift, latency, error rate, queue delay, token demand, costs, reservation age and capacity saturation.

## Phased delivery roadmap

1. **Registry and onboarding foundation.** Implement authenticated tenant-aware records, connection references, immutable revisions, owners and durable workflow states. Exit evidence: a candidate can be registered and validated without exposing secrets or granting execution access.
2. **Workload qualification.** Implement versioned evaluations, evidence storage, task-specific gates and signed approvals. Exit evidence: passing and failing revisions behave differently, and configuration changes invalidate inherited approval.
3. **Two-deployment routing pilot.** Connect one narrowly scoped workload to two qualified endpoints. Add admission, reservations, quotas, telemetry and failover. Exit evidence: provider failure preserves policy and budget, and requests reconcile to recorded costs.
4. **Controlled release.** Add shadow comparison, bounded canaries, activation, rollback and retirement. Exit evidence: a gate failure stops promotion; a retired-only alias fails closed; in-flight work remains visible.
5. **Private serving and economic scale.** Add validated open-weight runtimes, capacity pools, bounded queues, KV-cache controls and fully allocated cost reporting. Exit evidence: load, cancellation and recovery tests demonstrate the intended behavior under saturation.
6. **Self-service platform.** Expand approved templates, automation, evaluation packs, ownership workflows and provider integrations. Exit evidence: teams can onboard repeatable configurations while the central policy and cost envelope remains enforceable.

The first production pilot should demonstrate one workload, two independently qualified deployments, one economic envelope and one complete evidence trail. Broad catalog coverage should follow a proven onboarding and operational contract.
