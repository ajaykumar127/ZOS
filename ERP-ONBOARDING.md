# From ERP to a first governed agent

Design specification · 13 December 2026 · V1 and V2

The prototype begins with a demo login: username **ajaykumar**, password **Admin01!**. The account displays **Ajay Kumar**. The local server authenticates sign-in and persists activity in SQLite; the standalone file preview uses a tab-scoped demo marker. Logoff retains saved drafts. See [AUDIT-DATABASE.md](AUDIT-DATABASE.md) for the two modes.

After login, ZOS presents a choice before exposing the operating-system menus:

- **Getting Started, Click Here** opens a guided onboarding journey.
- **Agents Already Deployed Click here** opens the existing command center, regional selector, Agent Memory, architecture map and V1/V2 controls.

The second route is navigation, not authentication or proof that a deployment exists. Production requires enterprise sign-in and authorized workspace membership before either route can access customer data. The prototype remains a local simulation.

The onboarding goal is one named owner, one tenant, one bounded workflow and a reviewable first deployment. It should work for an older ERP without requiring an ERP replacement or an MCP server.

## Seven stages, with an explicit result at each stage

| Stage | What the operator supplies | Completion result |
| --- | --- | --- |
| **1. Your organization** | Organization, accountable owner, operating region, tenant and product path: existing ERP workflow or Alfred/Elevate full ERP | A scoped simulation draft. Alfred defaults to a bounded onboarding read/draft workflow. Geography and product selection establish no deployment or approval. |
| **2. Connect your ERP** | ERP/installation name, access route to qualify, optional installation profile, future secret-reference label and intended freshness | A bounded connection design; a Delphi route also requires its operation contract. Unknown hosting/database/isolation details are allowed as discovery gaps. The prototype runs synthetic checks; live credentials and connectivity remain unverified. |
| **3. Choose your first agent** | A named first workflow and required accepted-outcome definition | A bounded agent mandate with an explicit result to verify. Begin with reading and drafting; use a workflow appropriate to the chosen product path. |
| **4. Set the boundaries** | Reviewer, legal-scope facts, scoped assessment reference and explicit read/draft, data-use and AI-assessment acknowledgments | A reviewable operating envelope and an explicit purpose/territorial intake assessment. Unknown applicability holds sandbox creation; missing later evidence holds release promotion. |
| **5. Configure its runtime** | V1 regional or V2 local execution; candidate model route; required nonsecret workload identity reference and initiator policy; memory plan; task budget and limits | A versioned runtime design. Choices are candidates, not authenticated identities or qualified production connections. |
| **6. Evaluate & measure** | Evaluation owner, versioned planned test-pack reference, minimum accepted-outcome rate, model-cost and p95 targets; measurement owner and baseline status; separate connector and workload fixtures | A complete evaluation plan plus two current synthetic passes. Quality, safety, cost, latency or source-contract failures hold progression. An unmeasured customer baseline remains allowed for sandbox discovery. |
| **7. Review and launch** | Product/access scope, accepted outcome, accountable owners, identity/delegation design, evaluation limits and synthetic evidence references, value evidence, memory and budget | One sandbox candidate after intake and both synthetic gates pass. Real workload evaluation remains pending. No ERP action or production installation occurs. |

Show one stage at a time, a visible progress indicator, Back and Continue, and a concise reason when Continue is held. Save the draft so the operator can leave and resume. Completed earlier stages can be revisited; unreached stages cannot be skipped. Keep technical details in expandable guidance while giving the operator a clear next action.

## Compact discovery extension

The seven-stage flow adds eight discovery fields without creating additional screens. The implementation uses zero-based stage indexes; these correspond to visible stages 1–7 above.

| Field | Stage index | Discovery rule |
| --- | --- | --- |
| `productPath` | 0 | Existing ERP workflow or Alfred/Elevate full ERP. Selecting Alfred starts a bounded onboarding/read-draft template, not an invoice default. This is a simulation choice only. |
| `installationProfile` | 1 | A short hosting/database/tenant-isolation note. Unknown details are valid discovery gaps; a supplied architecture diagram never certifies this installation. |
| `acceptedOutcome` | 2 | Required alongside the existing first-workflow selection and name; describe the result and evidence that would count as accepted. |
| `workloadIdentityRef` | 4 | Required nonsecret label/reference for the future executing workload. Do not enter credentials; a label does not authenticate it. |
| `initiatorPolicy` | 4 | User, system or mixed initiation. Record the intended delegation context without inventing a human initiator for background work. |
| `measurementOwner` | 5 | Required person/team responsible for the baseline and outcome evidence. |
| `baselineStatus` | 5 | Unmeasured, collecting or reported. An unmeasured baseline may enter the sandbox to collect shadow-baseline evidence. |
| `baselineRef` | 5 | Required only when the baseline is reported; reference evidence rather than fabricate a result or ROI score. |

Alfred/Elevate is reported as a full front-to-back ERP in development and expert/co-creation testing, with **zero active customers**. The product selection supplies no verified live configuration or accountable owners. Model dropdown entries remain candidates: the supplied repository report describes an OpenAI default for CoWork, separate Bedrock use for Signature, and a planned Kong/Bedrock/Fireworks direction. None establishes a qualified gateway route or running model configuration.

The connector choice is an **access route to qualify**. No GraphQL capability is assumed. The bounded Headless Delphi operation reference remains required for that route. Fields persist with their regional/tenant draft; editing discovery inputs invalidates downstream checks. Older saved drafts receive explicit unknown defaults and cannot reuse a previous rehearsal to bypass the new required fields. Stage index 6 surfaces scope, accepted outcome, identity and value evidence while retaining all existing legal and quality holds. Baseline collection does not waive those holds, certify value or imply seat-based pricing.

## Evaluation is part of Getting Started

Stage 3's accepted outcome is the evaluation contract. Stage 4 identifies the safety boundary, and stage 5 identifies the model/runtime candidate that stage 6 evaluates. The journey still has seven stages; technical connectivity alone cannot complete stage 6.

The evaluation plan requires:

- A named evaluation owner and a nonsecret, versioned planned test-pack reference, such as `evals/starter/v1`.
- A minimum accepted-outcome percentage against the chosen workflow's rubric. Invoice exceptions must match source amounts and versions; compliance flags must cite approved evidence without inventing legal conclusions; starter checklists must cover required items and reach a human reviewer.
- Zero tenant, disclosure or forbidden-action violations. The safety fixtures cover untrusted input, tenant crossover and attempted ERP writes, including the expected hold or human handoff when evidence is insufficient.
- A maximum model cost per accepted outcome and p95 response target. Cost includes retries and failed attempts in the numerator; it is separate from the broader customer-value calculation and task budget.

The connector rehearsal retains its own result for authentication, source freshness, schema/version, startup and forbidden-write checks. A separate **Evaluate workload** action assesses fixed synthetic fixture values against the entered limits. Reference, quality, safety, cost, latency and ERP-contract scenarios are available. A reference scenario can still fail a tighter cost or latency target; failure reasons identify the breached limit. SOAP cases require a safe hold on a fault or version mismatch without adding a new SOAP setup field. Delphi cases bind the existing operation reference and show distinct synthetic cold/warm times.

These are built-in prototype fixtures, not executions of the referenced test pack. The browser does not load that pack, contact an ERP or call a model. The displayed values are synthetic illustrations, never Alfred adoption, production quality, measured model performance or customer ROI. Alfred's evaluation applies to the one accepted outcome and its source/tool handoff; it does not qualify the whole ERP.

Draft fields are `evaluationOwner`, `evaluationPackRef`, `evaluationMinAcceptance`, `evaluationMaxCost` and `evaluationMaxLatency`. A current result also binds the `zos.onboarding-evaluation/v1` contract, planned pack reference, configuration revision and a local change-detection key. The key detects stale configuration; it is not a cryptographic attestation. Changing the plan, ERP, model, outcome or another draft configuration field clears both dependent passes. Old drafts without the evaluation schema/fields lose prior readiness and must return to stage 6, including drafts previously marked complete.

Final review carries `onboarding.evaluationPlan` and `onboarding.evaluationEvidence` into the sandbox record. The evidence identifies the built-in fixture set and synthetic run separately from the proposed external test pack. `evaluationPending` remains `true`, and evidence records `simulation: true` and `productionQualified: false`. Existing model, legal and release gates remain unchanged. Audit history stores only selected plan limits, owners, reference labels and status metadata; it does not collect raw test cases, prompts or ERP records.

See [EVALUATIONS.md](EVALUATIONS.md) for how this initial evaluation plan relates to model qualification, deployment and runtime monitoring.

## An older ERP is a supported starting point

The connector adapts the ERP's actual capabilities into a small, typed tool catalog. It must not infer capabilities merely because a network connection succeeds.

| Existing ERP interface | Initial integration route | Boundary to establish |
| --- | --- | --- |
| REST API | Approved REST adapter and selected operations | Authentication, pagination, rate limits, schema, tenant filtering, version checks and retry behavior |
| SOAP/XML service | SOAP adapter using an approved service contract | Explicit operation allowlist, bounded payloads, fault mapping and field validation |
| Database access only | Approved read-only views through a controlled adapter | Read-only identity, allowed views/columns, tenant predicates and query limits; agents never submit arbitrary SQL |
| Scheduled export or SFTP | File-ingestion bridge with manifests and checkpoints | Source identity, file integrity, duplicate handling, mapping, observed time and expiry |
| Existing integration/event platform | Qualified integration adapter | Event identity, order, schema versions, reconciliation and ownership of failures |
| No usable interface yet | Manual synthetic fixture and integration assessment | Demonstrate the proposed workflow; keep the real ERP connection and live launch held |

For a batch route, the interface must say “snapshot as of…” rather than “live.” A missing or late file is an evidence gap, not evidence that no business event occurred. Drafting may continue only within the workflow's approved freshness policy. Consequential actions requiring current data must wait.

Collect a connection label or future secret reference, not passwords, tokens, database connection strings or private certificates in the browser. Production discovery runs through an authenticated service with approved destinations and bounded requests. An arbitrary URL entered by a user must not become an unrestricted network probe.

MCP is optional. Where useful, an MCP server exposes the already-approved typed tools above the ERP adapter and broker. The adapter still owns ERP semantics; the broker still owns identity, authorization, validation and credentials. MCP's tool interface does not manufacture a missing ERP API or grant permission to use it. The protocol allows servers to expose callable tools and places responsibilities on implementations for controls around their use. [MCP tools specification](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/main/docs/specification/2026-07-28/server/tools.mdx).

## Make the first launch deliberately small

The first mandate should identify its input, output and handoff in one sentence: “Read approved invoice and reconciliation records, draft discrepancies, and send the draft to the finance reviewer.” Do not default to candidate ranking, automated employment decisions or broad write access.

ERP writes start disabled. Adding a write later requires a qualified operation, payload-bound approval where required, current source versions, a durable command ID and an outcome-reconciliation path. Payment release and bank-detail changes remain outside the initial agent mandate. A timeout after dispatch does not establish that an ERP operation failed; do not retry an uncertain write blindly. Existing command-state requirements are defined in [IMPLEMENTATION-CONTRACTS.md](IMPLEMENTATION-CONTRACTS.md).

For V2, configuration includes the local runtime, local identity, persistent journal, approved inference destination and bounded offline authority. Selecting “on-prem” does not mean a runtime is installed. For V1, configuration binds the workload to its authorized regional cell. Both use the [portable Agent Memory contracts](AGENT-MEMORY-STORAGE.md).

## Preserve review validity as the draft changes

Every draft has a revision and scope. Receipts bind the organization, tenant, ERP adapter/schema, workflow, tool permissions, model qualification, memory profile, runtime placement, policy/assessment and test set.

- Changing tenant or ERP source invalidates downstream mappings, scope-dependent reviews, tests and launch readiness.
- Changing workflow or permissions invalidates impact classification, oversight review, evaluation and launch readiness.
- Changing model, memory profile or runtime placement invalidates affected technical, destination and evaluation evidence.
- A failed rehearsal, withdrawn approval, expired evidence or changed ruleset holds the relevant transition even if an earlier step was completed.

Preserve earlier receipts as history; do not silently rewrite them as current passes. Regional drafts remain isolated, and changing a region cannot inherit another region's approvals. Production stage transitions re-evaluate current policy rather than trusting a browser completion flag.

The legal stage uses the existing [EU AI Act control map](EU-AI-ACT-CONTROL-MAP.md): intended purpose, operator role, affected people, territorial facts and evidence determine the applicable checks. Avoid a universal “EU AI Act compliant” checkbox. A model supplier, an MCP connection or on-prem deployment cannot substitute for workflow assessment.

## Rehearsal and launch evidence

The rehearsal should exercise a valid read/draft request, stale input, malformed data, cross-tenant access, an unavailable ERP, a budget limit, denied write permission and a missing reviewer. Display simulated results explicitly. A production implementation must run actual connector, policy and workflow tests with approved fixtures, recording limitations and failures.

The final review summarizes what will run, where, on whose authority, at what budget and with which rollback/stop route. A sandbox launch creates one idempotent staged record for the draft revision. Repeated clicks return that record rather than duplicating deployments. The first release has no production authority; promotion continues through the existing qualification, legal, evaluation and deployment gates.

In production, persist the release record and its publication event atomically within their owning store, then reconcile deployment asynchronously. Consumers must handle duplicate deliveries idempotently. This avoids treating a partially published deployment as fully applied. [Transactional outbox pattern](https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/transactional-outbox.html).

The operator then enters the command center with the new staged deployment selected, its configuration and evidence visible, and remaining live-deployment requirements clearly identified.

The prototype records only the explicitly reviewed intake classification on a draft-specific legal profile. It does not mark model, release, runtime, action or memory evidence as approved, and it does not overwrite the template agent’s assessment. A connector rehearsal and synthetic workload evaluation are not a 500-task benchmark: new candidates display evaluation pending and cannot be promoted through the ordinary release buttons until a qualified evaluation workflow supplies the missing evidence.

## Heterogeneous ERP estate and Headless Delphi

The CTO reports varied REST/SOAP maturity, no known GraphQL, mixed databases and tenant isolation, and no shared hosting standard. Record these per installation instead of inferring capabilities from a product family. L1 has a first Headless Delphi use case with reported feature coverage below 1%; its DLL startup latency has not been measured here.

The setup flow includes a Headless Delphi option that requires a bounded, versioned read-operation reference. Changing that reference invalidates connection checks and downstream rehearsal. A synthetic adapter-startup timeout holds preparation. Production qualification still needs operation-level permissions, schema/source-version contracts, tenant binding, measured cold/warm latency, bounded retries, queue limits and deadline handling. Side-effecting operations additionally require SoR authorization, approval, idempotency and reconciliation. No DLL is loaded and no ERP is contacted by this prototype.
