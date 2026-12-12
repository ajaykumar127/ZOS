# Zvoove Agentic Operating System — EU AI Act control map

**Ruleset:** consolidated AI Act dated 27 July 2026. **Sources checked:** 12 December 2026. **Purpose:** product architecture and policy-simulator specification for V1 and V2. The preview demonstrates controls with sample evidence; it does not establish compliance for a deployed system.

## Apply the correct legal clock

The Digital Omnibus on AI is enacted: Regulation (EU) 2026/1744 entered into force on 27 July 2026. The dashboard must use the amended timetable, rather than treating the original August 2026 employment deadline as current. [Official amendment](https://eur-lex.europa.eu/eli/reg/2026/1744/oj/eng), [Commission announcement](https://digital-strategy.ec.europa.eu/en/news/ai-omnibus-enters-force).

| Control family | Position on 12 December 2026 |
| --- | --- |
| AI literacy and original prohibited practices | Applicable since 2 February 2025; use the amended wording now. |
| Article 50 transparency | Applicable since 2 August 2026; the limited Article 50(2) transition for systems marketed before that date ended on 2 December 2026. |
| New prohibitions on specified non-consensual intimate material and child sexual abuse material | Applicable since 2 December 2026. |
| Annex III high-risk employment systems | Chapter III classification, requirements and operator duties apply from **2 December 2027**. Show relevant controls today as **internal readiness policy**. |
| Annex I regulated-product high-risk systems | Corresponding milestone is **2 August 2028**; an ERP integration does not itself make a system an Annex I product. |

These are the Commission's updated milestones. [Official implementation timeline](https://ai-act-service-desk.ec.europa.eu/en/ai-act/timeline/timeline-implementation-eu-ai-act).

Record the original market/service date and subsequent design changes. Article 111 contains transitional treatment for existing high-risk systems, including a significant-design-change trigger; systems intended for public authorities have a separate 2030 backstop. Existing GPAI models marketed before 2 August 2025 also have a 2 August 2027 transition. A release-date field is therefore necessary; one global deadline cannot resolve every deployment. [Article 111](https://ai-act-service-desk.ec.europa.eu/en/ai-act/article-111).

## Resolve scope before showing a verdict

**Region is an operational filter, not a legal exemption.** Capture provider and deployer legal entities, establishment, market, affected people, and where the output will be used. Article 2 covers EU deployment and market placement, and providers/deployers outside the EU when system outputs are used in the EU. On-premises hosting and open weights do not independently remove these obligations. Free/open-source system exclusions retain exceptions for high-risk systems and systems under Articles 5 or 50. Other privacy and employment laws remain relevant. [Article 2](https://ai-act-service-desk.ec.europa.eu/en/ai-act/article-2).

Suggested scope results: `EU scope established`, `EU scope unresolved`, and `No EU nexus evidenced — local-law review pending`. The latter must not become `Unregulated`. Every result stores its facts, owner, reasoning summary, evidence references, ruleset version, and review date. These are proposed product controls.

Zvoove employment classification must examine the **system's intended use**, not the model brand. Annex III point 4 includes targeted job advertisements, application analysis/filtering, candidate evaluation, decisions affecting work terms, promotion or termination, task allocation based on personal behaviour/traits, and performance or behaviour monitoring. A payroll document summariser and a candidate ranking engine consequently require different assessments. [Annex III](https://ai-act-service-desk.ec.europa.eu/en/ai-act/annex-3).

An Article 6(3) exception requires the absence of significant harm risk, including material influence on decision outcomes, and one of the stated narrow/procedural, completed-human-work, reviewed-pattern-detection, or preparatory conditions. **Annex III profiling remains high-risk.** A provider claiming the exception must document the assessment and register under Article 49(2) when these provisions apply. Human involvement alone is not an automatic exception. [Article 6](https://ai-act-service-desk.ec.europa.eu/en/ai-act/article-6).

## Gates at every stage

The following enforcement mechanics are proposed Zvoove controls. Their cited obligations are applied only after scope, role and effective-date evaluation.

| Stage | Gate and reviewable evidence | Legal mapping / status |
| --- | --- | --- |
| 1. Register workflow | Capture purpose, decision impact, affected groups, profiling, legal entities, deployment/output destinations and release history. Unresolved scope holds production promotion. | Articles 2, 6 and Annex III; high-risk classification readiness until the applicable date. |
| 2. Screen prohibited use | Inspect intended features and foreseeable misuse. Block prohibited employment emotion inference and prohibited sensitive biometric inference; refer claimed exceptions for qualified review. | Article 5; applicable now. |
| 3. Onboard model/provider | Record model revision, licensing, supplier, limitations, supported geography, contractual evidence, evaluation scope and who provides the resulting system. A model change invalidates the relevant evaluation. | Articles 13, 16 and 25; role-specific high-risk readiness. Model vendor approval does not certify the complete agent workflow. |
| 4. Admit context | Check provenance, intended purpose, access boundaries, representativeness, data gaps and bias risks. Preserve dataset and context versions. | Article 10; high-risk readiness. Article 4a is a narrowly conditioned permission for sensitive-data bias work, not a general memory-ingestion permission. |
| 5. Evaluate and release | Attach risk register, use-case evaluations, technical documentation, accuracy/robustness/security results and deployment instructions. Freeze evidence against the release digest. | Articles 9–15; high-risk readiness. |
| 6. Run and decide | Execute applicable policy before tool actions. Show AI interaction notices where required. Route consequential employment actions to a named reviewer under internal policy; retain their actual decision and override. | Article 50 applies now. Articles 14/26 oversight and worker-notification controls are high-risk readiness. |
| 7. Learn and change | Quarantine candidate memory updates; check source, permission and feedback-loop risks. Evaluate changed behaviour before promotion; reassess purpose and role changes. | Articles 15 and 25; high-risk readiness. |
| 8. Monitor and respond | Collect outcome, override, drift, complaint and incident signals. Support local suspension, rollback, investigation and role-specific notification. Retain only the evidence required for its approved purpose. | Articles 19, 20, 26, 72 and 73; relevant high-risk duties/readiness. |

Article 5's workplace emotion-inference prohibition has medical/safety exceptions. Prohibited biometric categorisation concerns specified sensitive attributes; social-scoring prohibition requires the statutory harmful-treatment conditions. The checker must not mislabel every sentiment tool or every candidate score as prohibited. The two new intimate-material prohibitions also have precisely scoped conditions. [Article 5](https://ai-act-service-desk.ec.europa.eu/en/ai-act/article-5).

For data evaluations, use relevant, sufficiently representative datasets and address contextual/geographical differences and possible bias. For systems without model training, Article 10's specified requirements apply to testing data. [Article 10](https://ai-act-service-desk.ec.europa.eu/en/ai-act/article-10).

Article 4a permits certain sensitive-data processing for bias detection/correction only under strict necessity and cumulative safeguards: alternatives cannot effectively achieve the purpose, reuse is limited, security/access are controlled, other parties cannot receive/access the data, deletion is timely, and the necessity is documented. Its second paragraph does not create a new duty to perform bias detection. Keep such material outside a generally shared knowledge graph. [Article 4a](https://ai-act-service-desk.ec.europa.eu/en/ai-act/article-4a).

## Keep provider and deployer responsibilities separate

For a high-risk **system provider**, the evidence pack needs lifecycle risk management, suitable datasets, current technical documentation, automatic logging, deployer instructions, effective human oversight and appropriate accuracy, robustness and cybersecurity. Technical documentation must exist before release and remain current. [Consolidated Act, Articles 9–15](https://eur-lex.europa.eu/eli/reg/2024/1689/2026-07-27/eng), [Article 11](https://ai-act-service-desk.ec.europa.eu/en/ai-act/article-11), [Article 12](https://ai-act-service-desk.ec.europa.eu/en/ai-act/article-12).

The provider's release process also covers quality management, required document/log retention, applicable conformity assessment, EU declaration, CE marking, registration, corrective actions and cooperation with authorities. These are distinct records; a completed checklist cannot substitute for them. [Article 16](https://ai-act-service-desk.ec.europa.eu/en/ai-act/article-16).

For a high-risk **deployer**, track use according to instructions, competent and authorised human oversight, relevant/representative input where controlled, monitoring, risk-triggered suspension and incident notification. Before workplace use, employers inform affected workers and representatives. Natural persons subject to relevant Annex III decision systems must be informed. Support the DPIA where applicable. These are conditional high-risk duties, not a claim that every workflow currently needs every item. [Article 26](https://ai-act-service-desk.ec.europa.eu/en/ai-act/article-26).

Article 27's mandatory fundamental-rights impact assessment covers public-law bodies, private entities providing public services, and specified creditworthiness/life-and-health-insurance deployers; it is **not a universal mandate for all private staffing employers**. The assessment is distinct from a GDPR DPIA, although the amended text allows cross-references. Zvoove may adopt a wider internal impact-review policy, explicitly labelled as such. [Article 27](https://ai-act-service-desk.ec.europa.eu/en/ai-act/article-27).

Provider status can change through rebranding, substantial modification or changing intended purpose into high-risk use. Record who assumes obligations when Zvoove or an on-premises customer modifies an agent. Supplier agreements should provide the information and technical assistance needed by the system provider. [Article 25](https://ai-act-service-desk.ec.europa.eu/en/ai-act/article-25).

## Notices, people and evidence

**AI literacy:** amended Article 4 still requires providers and deployers to support staff literacy development in context. It expressly does not require guaranteeing an individual's specific literacy level. Track support measures and role-relevant materials; do not label a mandatory exam/certificate as an Article 4 requirement. [Article 4](https://ai-act-service-desk.ec.europa.eu/en/ai-act/article-4).

**Transparency:** Article 50 distinguishes provider notices for direct AI interaction, provider machine-readable marking/detectability of synthetic content, and deployer disclosure for deepfakes and specified public-interest text. Exceptions differ by paragraph. Deliver applicable notices by first interaction/exposure and support accessibility. This is not a requirement to attach the same visible label to every ERP record. [Article 50](https://ai-act-service-desk.ec.europa.eu/en/ai-act/article-50).

**Logging:** provider Article 19 and deployer Article 26(6) concern automatically generated logs **under their control**, retained for a purpose-appropriate period of at least six months unless applicable Union/national law provides otherwise, particularly data-protection law. This does not require indefinite storage of every prompt or personal record. [Article 19](https://ai-act-service-desk.ec.europa.eu/en/ai-act/article-19), [Article 26](https://ai-act-service-desk.ec.europa.eu/en/ai-act/article-26).

**Human oversight:** give reviewers understandable limitations, interpretation tools, ability to disregard/override/reverse output and a safe stop mechanism proportionate to risk. Do not equate a person clicking an approval button with effective oversight. [Article 14](https://ai-act-service-desk.ec.europa.eu/en/ai-act/article-14), [Article 13](https://ai-act-service-desk.ec.europa.eu/en/ai-act/article-13).

## V2 Agent Memory and on-premises runtime

Use the same signed policy bundle in the control plane and each runtime. Carry purpose, source, tenant, jurisdiction, confidence, expiry and permitted-use metadata on memory nodes and edges. Synchronise approved aggregate signals and evidence references; raw personnel records remain within authorised boundaries. Route scope changes and stale policy evidence to a hold state. These are architecture choices for a consistent control model, rather than prescribed statutory implementation details.

Learning must not silently amplify earlier errors. Article 15 specifically addresses biased outputs feeding future inputs in continuously learning high-risk systems, alongside robustness and cybersecurity. Version candidate memories, test for feedback effects and poisoning, and approve promotion separately from observation. [Article 15](https://ai-act-service-desk.ec.europa.eu/en/ai-act/article-15).

A provider's post-market plan should collect and analyse relevant lifetime performance evidence, including interactions with other systems where relevant. Operational signals can support this plan without granting unrestricted reuse of personal information. [Article 72](https://ai-act-service-desk.ec.europa.eu/en/ai-act/article-72).

Use separate simulator statuses: **Blocked — applicable prohibition**, **Held — evidence missing**, **Ready under internal policy**, **Future obligation — readiness gap**, and **Out of this rule's scope — rationale recorded**. Show the source article, legal role, effective date and evidence owner beside each result. A pass applies to that control and evidence version; it is never a blanket “EU AI Act compliant” certification.
