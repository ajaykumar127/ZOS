# Alfred · onboard the product and its agent surfaces

Alfred is a full front-to-back ERP in development, being tested with experts and co-creation customers. The CPO reports **no active customers yet**. Its scope spans recruiting and CRM, contracts, onboarding, scheduling, time tracking and gross payroll. This supersedes the earlier description of Alfred as an already deployed customer agent. The DACH market is supplied by the workspace owner; deployment owner and actual processing locations remain unconfirmed.

The CPO describes development starting at the end of July “this year” and a planned Q1 go-to-market start. The years and committed dates have not been confirmed. Neither a target date nor participation in co-creation establishes production readiness or active adoption.

Read the [Alfred architecture and evidence record](ALFRED-ARCHITECTURE.md) for the supplied CTO architecture, model-routing report, ERP estate, planned Kong gateway and proposed V1/V2 integration.

## What the prototype represents

Alfred is a product registration that can contain multiple agent surfaces and workflow deployments. The stable record ID `alfred-dach` is an inventory identifier; it is not an authenticated workload identity. Chat, planning, execution, matching and media analysis must have individually attributable execution contexts and policy boundaries. Their precise deployment identities and approved workflow scopes still require confirmation.

The CPO’s development status, the CTO’s architecture diagram and Alfred’s pinned-code report are evidence with different limits. The supplied diagram describes an AWS-hosted pooled implementation; it does not prove that the depicted infrastructure is running, configured securely or observed by ZOS. The reported model defaults are not verified live settings. Kong, Bedrock and Fireworks are a stated target, not an observed completed migration.

This prototype has no live Alfred connector, telemetry, budget enforcement or deployment authority. It must not invent spend, customer counts, efficiency, connection health or compliance status. Any sample fleet metrics remain separate. The DACH registration does not imply a Latin American deployment.

## Stage-by-stage onboarding

1. **Register the product and accountable owners.** Confirm product owner, technical owner, incident owner, legal entity, DACH market scope, environments and customer/co-creation tenant inventory. Record the actual hosting, processing and storage locations separately from market. Select the first workflow to qualify rather than treating the entire front-to-back ERP as one approved agent.
2. **Inventory capabilities and evidence.** Import a versioned architecture record, runtime/artifact digests, model surface configuration and existing permissions. Confirm the distinction between the CoWork bounded chat loop and durable planner/executor. Record the SoR command and human-approval boundaries. Preserve the supplied diagram and code-report provenance without marking either runtime-verified.
3. **Establish identity and read-only observation.** Authenticate the product/runtime and its executing workload. Include an initiating or on-behalf-of user identity when one exists; background work uses a real service or scheduler identity. Bind tenant, environment, workflow, task, run, surface and request/attempt correlation through trusted server claims. Attach read-only version, heartbeat, usage and business outcome telemetry; label gaps and stale data explicitly.
4. **Qualify models, tools and the gateway.** Confirm live model IDs, endpoint revisions, override configuration, allowed regions, data terms and provider credentials. Assess the intended Kong edition/version and deployment mode. Inventory every inference surface, including transcription and Signature document calls. Test mandatory gateway routing and egress restrictions before claiming full coverage. Do not assume a cloud Kong identity tutorial also applies to V2 on-prem.
5. **Qualify the workflow operating contract.** Define permitted context, source ACLs, exact tools and arguments, approval points, action reconciliation, budget reservations, memory retention/deletion and fallback boundaries. Use the [Trust Layer](TRUST-LAYER.md), [Agent Memory contracts](AGENT-MEMORY-STORAGE.md) and [EU AI Act control map](EU-AI-ACT-CONTROL-MAP.md) to collect applicable evidence. Risk and legal review are specific to intended use and affected people; registering a product or passing technical tests is not legal approval.
6. **Run supervised evaluation and shadow observation.** Use consented, minimized test or co-creation data with explicit scope. Measure accepted outcomes, review/rework effort, failures, latency and full cost against a comparable baseline. Exercise cross-tenant isolation, prompt injection, unapproved writes, stale context, gateway bypass, interrupted execution and uncertain ERP acknowledgments. Do not shadow production customer traffic that does not yet exist.
7. **Authorize the first customer rollout.** The accountable owner approves the exact product/workflow version, cohort, operating contract and rollout gates after required reviews. The runtime must acknowledge the signed contract before it is marked managed. Start with bounded authority, rollback and reconciliation procedures. Broader rollout requires new evidence; Q1 remains a plan until confirmed.

## Keep four readiness tracks separate

| Track | Evidence needed | Current evidence boundary |
| --- | --- | --- |
| Product readiness | Accepted workflow behavior, supported customer cohort, release criteria and accountable sign-off | Development and expert/co-creation testing reported; no active customers |
| Connection readiness | Authenticated runtime, current telemetry, configuration attestation and acknowledged control link | No live ZOS connection established |
| Governance readiness | Reviewed policy, model, tool, data and legal evidence; tested enforcement and rollback | Architecture and design inputs supplied; no inherited approval |
| Value readiness | Comparable baseline, accepted outcomes, review/rework, total cost and customer value evidence | No quantitative adoption, performance or ROI baseline supplied |

Product maturity and control-plane connection can progress independently. A connected test environment is not a customer deployment. A product released to customers is not automatically governed by ZOS.

## Management state progression

`Product registered → Owner and scope confirmed → Identity verified → Read-only observation connected → Workflow contract reviewed → Evaluation accepted → Managed contract acknowledged`

The current evidence supports registration and architectural discovery only. Each later transition needs evidence and accountable review, not a click-through checklist. Desired and observed state remain distinct: a remote pause may be pending until the runtime receives it, subject to its last acknowledged lease and local policy. Unknown ERP write outcomes require reconciliation rather than blind retry.

## Minimum onboarding record

| Field group | Required information |
| --- | --- |
| Product and workload identity | Product ID, child surface/workflow IDs, workload credentials, initiating actor or service, tenant and environment |
| Ownership and scope | Product/technical/incident owners, legal entity, intended tasks, affected people, cohort and explicit exclusions |
| Product status | Development/testing/release evidence, active-customer definition, dated source and confirmed milestone dates |
| Runtime | Build/artifact digest, runtime version, processing/storage locations, heartbeat contract and V1/V2 connection mode |
| Models | Server-side surface config, exact model/revision/endpoint, allowed fallback, terms and qualification evidence |
| Context and tools | ERP/source IDs, object/field/record permissions, source freshness, schemas, approval and reconciliation rules |
| Economics | Request/attempt IDs, all token categories, versioned rates, reservations, settled usage, full workflow cost and accepted-outcome signals |
| Trust and memory | Signed policy, source ACL enforcement, reviewed memory writes, provenance, expiry/deletion and tenant-isolation tests |
| Change and audit | Requesting/approving/executing actors, before/after versions, desired/observed state, evidence, retention and rollback |

## Questions still required before managed rollout

- Who owns the product, each deployed workflow and the first customer rollout? Which Q1 and July dates were intended?
- Which first workflow and customer/co-creation cohort are in scope? What release blocker and acceptance criteria have been established?
- What is the actual running configuration, model routing, provider contract and current credential/cost inventory?
- Which Kong edition, version and operating mode will be used, and what evidence proves all inference paths pass through it?
- Which identity/delegation scheme applies to users, planners, background workers and external channel messages?
- What are the actual processing jurisdictions, tenant isolation controls and access/deletion rules?
- What measured baseline, review effort, accepted outcomes and total costs will support customer ROI claims?

The next concrete step is a product and workflow evidence review with the named owners, followed by a read-only connector to a confirmed test environment. No supplied answer establishes live control or authorizes a customer launch.
