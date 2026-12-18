# ZOS · Agentic Operating System

A Zvoove-inspired interactive prototype for governing agents, models, economics and distributed ERP workflows. The project includes editable source, a standalone preview, architecture documents, an EU AI Act control map and automated interaction checks.

**Run `npm start` for SQLite-backed login and personal activity history.** Open `preview.html` directly for the browser-local design preview. Operating metrics are synthetic. Alfred’s separate product profile records supplied CTO/CPO evidence; no provider, ERP or production runtime is connected.

## Architecture and system map

Sign in with the prototype credentials **ajaykumar / Admin01!**, then start at the welcome screen: **Getting Started, Click Here** opens a seven-stage ERP-to-agent onboarding journey; **Agents Already Deployed Click here** opens the existing V1/V2 command center. Setup supports REST, SOAP, bounded Headless Delphi operations, read-only database views, SFTP/file snapshots and manual fixtures without requiring MCP. Discovery records the product path, installation constraints, one accepted outcome, workload/initiator identity design and a measurement owner/baseline plan. Choosing Alfred starts a bounded onboarding workflow with development status; it grants no product-wide release authority. See [ERP-ONBOARDING.md](ERP-ONBOARDING.md). Use `?entry=command` only for intentional direct links into the command center; login still applies. Entering the command center opens an illustrated walkthrough, including direct sign-in and restored sessions. Only **Skip tour** stops automatic display for that account in this browser; closing or finishing dismisses it for the current visit. Ordinary page navigation does not restart it. **Guide** in the toolbar always replays it. Older ambiguous dismissal preferences are ignored. Stage 6, **Evaluate & measure**, requires an evaluation plan plus independent connector and synthetic workload passes. Results are invalidated by configuration changes; real workload qualification remains pending. See [EVALUATIONS.md](EVALUATIONS.md) for the current gates and proposed shared evaluation service. The command center has one account entry: **Ajay Kumar** in the bottom-left sidebar; click it to open personal access and change history as a full page in the application pane. The Back button returns to the previous screen. The local server authenticates the account and stores audit receipts in SQLite. Personal history also includes new failed sign-ins targeting the account, clearly separated from authenticated actions; submitted passwords are never retained. Older anonymous failures cannot be retrospectively assigned to an account. File previews retain the separate browser-local demo gate. See [AUDIT-DATABASE.md](AUDIT-DATABASE.md) for setup, provenance, backups and Git exclusions.

Open **System architecture** in the sidebar in either V1 or V2. The map derives its nodes from the selected regional workspace: agents, legal holds, budgets, model configurations, releases, runtime leases/observed state, tenant memory and evidence. Drag to pan, use the zoom and fit controls, or select a component from the list. Inspectors link directly to agent passports, runtime installations and the correct memory tenant. This is current sandbox state, not live infrastructure telemetry.

Open the [production architecture explorer](docs/architecture/architecture.html) for independent V1/V2 reference diagrams and 36 component inspectors. Read [ENTERPRISE-ARCHITECTURE.md](ENTERPRISE-ARCHITECTURE.md) for building blocks, concrete technologies, dependencies, data boundaries, model onboarding, Agent Memory, economics, sizing, failure behavior and build order. [IMPLEMENTATION-CONTRACTS.md](IMPLEMENTATION-CONTRACTS.md) defines the action envelope, command state machine, offline ledger and synchronization contract. Both diagrams are included as editable Mermaid and exportable SVG files.

## Explore

Use the **operations dropdown at the top of the sidebar** to switch between European and Latin American operations. A compact selector appears above the content on smaller screens. Each region retains its own fleet, budget, releases, model qualifications, evidence and runtime state. Mexico and Colombia follow [Zvoove’s published footprint](https://zvoove.com/countries); the example deployments are illustrative.

The **V1 / V2 switch at the bottom of the sidebar** preserves the selected region:

- **V1:** central command center, agent passports, governance, approval queues, model onboarding, routing, tokenomics, efficiency and release control.
- **V2:** the same controls plus independent on-prem runtime blueprints, local budget allowances, observed versus desired state, offline leases, tenant-scoped Agent Memory and workflow decision replay.

### Alfred V3 · an outcome workbench

Open **Alfred V3** from the dedicated launcher below V1/V2. Contextual links also connect Alfred’s evidence and architecture to the workbench. V3 proposes an ERP experience organized around operational commitments: coverage, starter readiness and time/payroll consistency. A derived operational graph connects the affected records; a supervisor can compare response strategies, rehearse constraints and inspect the evidence needed to accept an outcome.

This is an Alfred-specific product layer that can use a qualified V1 or V2 deployment foundation. Its proposed cycle is **event → bounded case → consequence preview → scoped approval → deterministic ERP command → authoritative outcome → value proof**. ZOS supplies identity, policy, gateway governance, budgets and reviewed memory. V3 does not establish a third hosting stack or automatically activate business authority.

The interactive cases are synthetic, with local rehearsal state. They do not call an ERP, assign a worker, change payroll or generate production audit evidence. Read [ALFRED-V3.md](ALFRED-V3.md) for the original architecture, outcome contracts, operational twin, dependencies and staged implementation path.

### Alfred · evidence and integration foundations

Alfred is featured first in European operations as a **full front-to-back ERP in development and co-creation testing**, with **no active customers** according to the CPO. Its scope runs from recruiting and CRM through contracts, onboarding, scheduling, time tracking and gross payroll. The six sample agents remain a separate simulated cohort. Owner, live runtime settings, usage and outcome metrics remain unverified.

Open **Alfred blueprint** for product scope, an inspectable current/target architecture, the planned Kong/Bedrock/Fireworks gateway and a workflow value-proof framework. The supplied repository report describes OpenAI defaults; the planned gateway does not imply a completed migration. Each proposed call carries both workload identity and initiating user/system identity. Model calls, tool commands and memory access retain separate authorization boundaries.

Read [ALFRED-ARCHITECTURE.md](ALFRED-ARCHITECTURE.md) and [ALFRED-ONBOARDING.md](ALFRED-ONBOARDING.md) for the evidence, integration sequence and open decisions. The original [C1/C2 image](assets/reference/alfred-c1-c2.png) is included. July and Q1 references are reported timing, not independently confirmed launch commitments. Value proof uses accepted workflow outcomes, review/rework effort and full delivery costs. No seat-based pricing assumption or measured customer ROI is asserted.

### Trust Layer

Open **Trust Layer** in either V1 or V2 for the enforcement architecture, control coverage and staged rehearsals. The ZOS Trust Layer governs ERP access, model inference, business actions and portable Agent Memory through a shared control contract. Central policy authority is separate from the regional V1 or on-prem V2 enforcement gateway. The live-state architecture map links to both components.

Rehearsals distinguish the current workspace’s incomplete evidence from explicitly synthetic reference fixtures. They inspect the admission path without executing an agent, calling a provider, changing business state or activating memory. Missing evidence holds a transition. Audit records describe the operator and rehearsal decision; authenticated server sessions deliver new records to SQLite, while file previews retain browser-local history. No provider zero-retention agreement, prompt-injection detector, data-loss prevention service or production identity system is connected.

Read [TRUST-LAYER.md](TRUST-LAYER.md) for the source-to-design mapping, request and response controls, action broker, provider contracts, memory lifecycle, failure paths and enterprise implementation order. Editable [V1](docs/architecture/trust-v1.mmd) and [V2](docs/architecture/trust-v2.mmd) trust diagrams are included.

### EU AI Act controls

Open **EU AI Act** in either version. Select the platform envelope or an individual agent, record the intended purpose and EU nexus, then attach explicitly simulated review evidence. All profiles begin unresolved. A model's technical qualification is separate from the deployed system's legal assessment.

The prototype checks intake, onboarding, evaluation, release, deployment, routing, agent actions, memory capture/validation/activation/retrieval, and monitoring. Missing evidence holds the transition. Prohibited test purposes remain blocked even if evidence is attached. Scope changes invalidate prior evidence. Incident reporting suspends new work and withdraws monitoring evidence while preserving offline acknowledgment semantics.

Online runtimes evaluate the current assessment. Offline execution requires a previously acknowledged assessment snapshot and an unexpired lease. Reconciliation can succeed while lease renewal remains held. Pausing, rejecting, revoking and rolling back remain available during a hold.

Rules were checked on **12 December 2026** against the consolidated Act and enacted 2026 amendment. The interface distinguishes applicable prohibitions, literacy support and transparency requirements from internal readiness gates for future high-risk duties. See [EU-AI-ACT-CONTROL-MAP.md](EU-AI-ACT-CONTROL-MAP.md) for the official sources, dates, role distinctions and limitations. This is a control-design simulation, not a legal compliance certification.

### Model platform and Agent Memory

The registry covers Amazon Bedrock Claude, Fireworks inference, and private open-weight model candidates. Qualification is specific to the model configuration, workload and destination. Routing respects evaluation, policy, residency and budget constraints; regional switching does not transfer a qualification.

Open **Agent Memory → Storage architecture** to explore tenant-scoped storage plans, choose adapter candidates and export a design manifest. Read [AGENT-MEMORY-STORAGE.md](AGENT-MEMORY-STORAGE.md) for the production design and technology recommendation. The `contracts/agent-memory/` scaffold demonstrates portable record, authority and projection contracts without connecting a database.

Agent Memory connects scoped source references, workflow evidence and reviewed guidance. Signals progress through capture, validation, review and activation. Stale, contradictory, revoked, unreviewed or legally held guidance cannot enter retrieval. Learning updates guidance rather than automatically training model weights.

## Run and develop

Use Node **24.15 or later in the 24.x LTS line**, Node 22.22.2 or later in 22.x, or Node 26+. The test dependencies declare these supported versions. Opening `preview.html` requires only a browser.

```sh
npm ci --ignore-scripts
npm run check
npm run build
npm test
npm start
```

`npm start` serves the editable version on `http://127.0.0.1:4187` using Node's built-in HTTP server. Set `PORT` to use a different port. `npm run build` regenerates the self-contained `preview.html` from `dist/`; keep that generated preview in sync with the source.

| Files | Purpose |
| --- | --- |
| `dist/index.html`, `dist/styles.css` | Application shell and visual system |
| `dist/app.js` | V1 fleet, economics, approvals and releases |
| `dist/model-platform.js` | Provider registry, model onboarding, routing and scaling |
| `dist/v2-runtime.js` | Distributed runtime and deployment blueprint simulation |
| `dist/agent-memory.js`, `dist/agent-memory.css` | Tenant context graph and reviewed learning |
| `dist/memory-storage.js`, `dist/memory-storage.css` | Storage adapter plans, scoped manifests and qualification requirements |
| `dist/onboarding.js`, `dist/onboarding.css` | Welcome screen, ERP setup, intake review, rehearsal and sandbox handoff |
| `dist/login.js`, `dist/login.css` | Username/display-name separation, local-server and file-preview sessions, Log off |
| `dist/account-history.js`, `dist/account-history.css` | Personal access and change history from the account name |
| `dist/audit-client.js`, `dist/audit-access.js` | Acknowledged delivery and declared UI access observations |
| `server/`, `scripts/audit-backup.mjs` | SQLite migrations, authenticated audit API and consistent backups |
| `dist/deployed-agents.js`, `dist/deployed-agents.css` | Reported product inventory, Alfred passport and integration boundary |
| `dist/alfred-blueprint.js`, `dist/alfred-blueprint.css` | Alfred evidence, inspectable architecture, gateway plan and value proof |
| `dist/alfred-v3.js`, `dist/alfred-v3.css` | Proposed outcome workbench, synthetic cases, consequence rehearsals and V3 architecture |
| `dist/login-polish.css` | Enlarged landing illustration and aligned principle labels |
| `dist/trust-engine.js`, `dist/trust-layer.js`, `dist/trust-layer.css`, `dist/trust-integration.js` | Trust architecture, coverage, read-only rehearsals and system-map integration |
| `dist/theme.js`, `dist/theme.css`, `assets/brand/` | Official website mint and Overpass font, readable typography and persistent light/dark preference |
| `dist/audit-trail.js`, `dist/audit-ui.js`, `dist/audit-ui.css` | Persistent local change history, enforcement records, filters and exports |
| `contracts/agent-memory/` | Backend-neutral contracts and non-durable reference adapter |
| `dist/operations.js`, `dist/operations.css` | Isolated regional workspaces and selectors |
| `dist/compliance-engine.js` | Scope assessment, evidence requirements and gate evaluation |
| `dist/compliance.js`, `dist/compliance.css` | Legal control map, lifecycle integration, receipts and incident handling |
| `dist/architecture.js`, `dist/architecture.css` | Navigable map of current regional sandbox state |
| `docs/architecture/` | Production V1/V2 diagram explorer and SVG/Mermaid sources |
| `tests/` | Portable DOM interaction suites and explicit reviewed fixtures |
| `.github/workflows/validate.yml` | Syntax, build, interaction and generated-preview checks |

State is stored locally under `zvoove-aos-v1` when browser storage is available. Reset clears the selected regional workspace and preserves the other workspace. Exports contain synthetic scenario data and local interactions. No API keys or production credentials are required.

## Architecture and implementation boundaries

- [CONTROL-PLANE.md](CONTROL-PLANE.md): governance and economic accounting.
- [MODEL-PLATFORM.md](MODEL-PLATFORM.md): providers, qualification, scaling and implementation roadmap.
- [V2-ARCHITECTURE.md](V2-ARCHITECTURE.md): on-prem runtime, ERP contracts, offline behavior and Agent Memory.
- [EU-AI-ACT-CONTROL-MAP.md](EU-AI-ACT-CONTROL-MAP.md): legal source mapping and stage controls.

The runtime export is a **design blueprint, not an executable deployment package**. Production still needs server-side identity and authorization, signed artifacts and policies, verified evidence, encrypted persistent stores, connectors, model credentials, reliable metering, incident operations and an independently reviewed legal implementation. Browser-side controls demonstrate behavior; they are not a security boundary.

This rule catalog demonstrates staffing-relevant cases and does not implement the whole AI Act. It does not establish local-law compliance in Latin America, a GDPR lawful basis, conformity assessment or registration. Transition rules, provider roles and actual use cases require further assessment.

## Detailed audit trail

Open **Audit trail** in either operating model to inspect who acted, what changed and what was enforced. Records include the demo actor and session, UTC timestamp, regional/tenant scope, before/after fields, policy versions and applied/blocked/pending outcomes. Filter by actor, outcome, date and search; inspect a record or export the current view as JSON. Login attempts and logoff are recorded without submitted credentials.

The audit ledger is stored separately from workspace state, so a sample-workspace reset retains its history. Browser storage remains editable and is not a production audit authority; [AUDIT-TRAIL.md](AUDIT-TRAIL.md) describes coverage, retention and the production implementation boundary. Earlier sample events keep unknown attribution.

## Validation

The automated suite covers V1/V2 behavior, model qualification, legal holds, memory eligibility and storage contracts, offline leases, regional isolation, architecture navigation, ERP onboarding, Alfred V3, light/dark appearance and Trust Layer rehearsals. Login, account-history, access-capture, HTTP/SQLite and backup checks verify identity binding, receipt delivery, persistence and session revocation. Tests include the self-contained bundle and use temporary databases without calling model providers or ERP systems.

Rendered layout has not been visually verified in this environment because local browser inspection was unavailable. Sites hosting is not enabled for this workspace; the local prototype is not deployed to a public site.

## Design

The visual system uses the current [Zvoove website](https://zvoove.com/) mint **#7CFFB0**, ink **#1A1246**, neutral **#F2F4F5** and **Overpass** variable font. The official font file is bundled under its SIL Open Font License and embedded in the standalone preview; no font service is contacted. See [BRAND-SYSTEM.md](BRAND-SYSTEM.md) for source URLs and attribution.

Use the **Light mode / Dark mode** button on login, welcome, onboarding or the command-center toolbar. The initial theme follows the operating system; an explicit choice persists separately from operational state and synchronizes across tabs when storage is available. Overpass remains on the brand and key headings; a neutral system sans-serif with a compact 15px body and 14px controls/tables keeps the operational interface readable. Labels and supporting text use 12–13px; the current-state architecture map starts at 100% zoom, with Fit available for an overview.

This is an independent prototype using public website references, not an official product or certified brand asset.
