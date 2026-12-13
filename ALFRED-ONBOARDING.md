# Alfred · adopt an existing DACH agent

Alfred is registered as an existing deployment reported by the workspace owner. The known facts are its name, DACH market and reported deployed status. Its business purpose, accountable owner, ERP, model/provider, hosting location, runtime endpoint, version and production telemetry have not been provided or independently verified.

## What the prototype shows

Alfred appears first in the European control plane and agent inventory. Its record is separate from the six sample agents. Spend, outcomes, autonomy and connection health are not invented; the operating metrics continue to describe the sample cohort. Opening its passport shows the information needed to bring the existing deployment under ZOS management. Latin American operations do not inherit the DACH registration.

A reported deployed state does not mean the ZOS control plane can observe, pause, update or govern the running agent. This prototype has no connector to Alfred. The global fleet controls operate on the existing simulation only.

## Adoption path

1. **Register ownership and scope.** Confirm Alfred’s purpose, owner, permitted users, legal entity, tenant IDs, version, runtime location and ERP tools. Distinguish its DACH market from actual processing/storage jurisdictions. Complete its own EU AI Act and data-protection assessment; neither the market nor an existing deployment establishes approval.
2. **Establish identity and discovery.** Enroll an Alfred workload identity and a tenant-bound, authenticated outbound control-plane link. Inventory existing permissions and tool integrations. Use least privilege and keep credentials in its existing secret store or ERP broker. Choose a compatible V1 regional connector or V2 local gateway.
3. **Attach read-only observation.** Connect heartbeat, version, model endpoint IDs, token/cost units, request correlation IDs and authoritative business outcome acknowledgments. Report missing or stale data as unknown. Do not backfill invented metrics or imply that imported history was observed by ZOS.
4. **Qualify the operating contract.** Review the model/endpoint, residency, retention and training terms; allowed context fields; source ACLs; exact ERP tool schemas; budget limits; human approval points; and the [Trust Layer](TRUST-LAYER.md). Register the policy/model/tool digests and required evidence. Import existing memory only through tenant-scoped portable contracts, provenance checks and deletion semantics.
5. **Rehearse in shadow.** Evaluate sampled, minimized requests without changing Alfred’s production decisions. Measure false holds, missed violations, accepted outcomes, costs, latency and reviewer effort. Test prompt injection, excess disclosure, cross-tenant access, stale context, unapproved writes, offline expiry and uncertain ERP acknowledgments. A successful rehearsal is evidence for review, not automatic qualification.
6. **Approve managed control.** A named owner approves the exact versioned contract and rollout scope. The runtime must acknowledge that contract before ZOS labels it managed. Start with a limited cohort, explicit rollback and reversible controls. Only then expose real pause, release, budget and tool actions, backed by server authorization and durable audit.

## Production state progression

`Reported deployment → Identity verified → Read-only telemetry connected → Contract reviewed → Shadow accepted → Managed and acknowledged`

These states require evidence, not a click-through checklist. Retain the distinction between desired and observed state. Disconnection can leave a central pause pending until the runtime receives it, subject to the last acknowledged lease and local policy. Unknown ERP write outcomes require reconciliation rather than blind retries.

## Minimum adoption record

| Field group | Required information |
| --- | --- |
| Identity | Stable agent ID (`alfred-dach` in this prototype), workload identity, owner, legal entity, tenant and environment |
| Purpose and legal basis | Intended tasks, affected people, territorial applicability, risk assessment, required review and evidence references |
| Runtime | Build/artifact digest, runtime version, hosting/processing locations, heartbeat contract and approved connection mode |
| Models | Provider, exact model/revision/endpoint, workload qualification, retention/training evidence and approved fallback boundaries |
| Context and tools | ERP/source identities, object/field/record scopes, current source versions, tool schemas, permitted arguments and approval rules |
| Economics | Token units, versioned pricing reference, request limits, reservations, authoritative outcome and settlement signals |
| Trust and change control | Signed policy contract, validators, evaluation set, known limitations, rollback plan, incident owner and acknowledgment |
| Audit | Initiating actor, executing workload, correlation, evidence versions, desired/observed outcome and retention policy |

The current UI does not perform these integrations. It makes Alfred visible now and provides a concrete path to adopting the deployment without pretending that an inventory entry establishes control.
