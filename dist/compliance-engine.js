'use strict';
// A deterministic prototype policy evaluator. Evidence flags represent simulated
// review records; they do not determine legal compliance or replace legal advice.
const COMPLIANCE_RULESET = 'eu-ai-act-2026-07-27-r1';
const COMPLIANCE_REVIEW_DATE = '2026-12-12';
const COMPLIANCE_HIGH_RISK_DATE = '2027-12-02';
const COMPLIANCE_PURPOSES = {
  employment:'Recruitment / employment decision support',
  administrative:'Administrative assistance',
  'workplace-emotion':'Workplace emotion inference',
  'social-scoring':'Prohibited cross-context social scoring',
  'sensitive-biometric':'Sensitive-attribute biometric categorization'
};
const COMPLIANCE_EVIDENCE = {
  classification: {label:'Intended purpose & territorial assessment',article:'Articles 2, 5, 6; Annex III',kind:'assessment'},
  literacy: {label:'Role-aware AI literacy support',article:'Article 4, as amended',kind:'current'},
  transparency: {label:'Interaction / output transparency assessment',article:'Article 50; applicable notices and marking',kind:'current'},
  risk: {label:'Risk management & misuse evaluation',article:'Article 9',kind:'readiness'},
  data: {label:'Data suitability, provenance & authorized access',article:'Articles 10, 26; separate data protection review',kind:'readiness'},
  technical: {label:'System documentation & operating instructions',article:'Articles 11, 13, 26',kind:'readiness'},
  logging: {label:'Traceability & retention policy',article:'Articles 12, 19, 26',kind:'readiness'},
  oversight: {label:'Human oversight, worker notice & escalation',article:'Articles 14, 26',kind:'readiness'},
  quality: {label:'Accuracy, robustness & cybersecurity evaluation',article:'Articles 15, 17',kind:'readiness'},
  registration: {label:'Conformity / registration applicability review',article:'Articles 16, 43, 49',kind:'readiness'},
  monitoring: {label:'Monitoring, incident handling & suspension',article:'Articles 26, 72, 73',kind:'readiness'},
  memory: {label:'Memory purpose, source scope & change review',article:'Articles 9, 10, 14, 25; internal memory policy',kind:'readiness'},
  fria: {label:'Fundamental rights impact assessment where required',article:'Article 27; specified deployers only',kind:'readiness'}
};
const COMPLIANCE_STAGES = {
  intake:'Purpose & intake',onboarding:'Model onboarding',evaluation:'Evaluation',release:'Release promotion',deployment:'Runtime deployment',inference:'Inference routing',action:'ERP / agent action',
  'memory-capture':'Memory signal capture','memory-validation':'Memory validation','memory-activation':'Memory activation','memory-retrieval':'Memory retrieval',monitoring:'Continuous monitoring'
};
const COMPLIANCE_STAGE_EVIDENCE = {
  intake:['classification'],
  onboarding:['classification','literacy','data','technical'],
  evaluation:['classification','literacy','risk','data','quality','oversight'],
  release:['classification','literacy','transparency','risk','data','technical','logging','oversight','quality','registration','monitoring'],
  deployment:['classification','literacy','transparency','risk','data','technical','logging','oversight','quality','registration','monitoring'],
  inference:['classification','literacy','transparency','data','logging','quality','monitoring'],
  action:['classification','literacy','transparency','data','logging','oversight','monitoring'],
  'memory-capture':['classification','literacy','data','logging','memory'],
  'memory-validation':['classification','literacy','risk','data','quality','memory'],
  'memory-activation':['classification','literacy','risk','data','logging','oversight','quality','monitoring','memory'],
  'memory-retrieval':['classification','literacy','data','logging','oversight','memory'],
  monitoring:['classification','literacy','logging','oversight','monitoring']
};
function complianceProfileBasis(profile){
  return JSON.stringify(['nexus','purpose','role','profiling','exceptionClaim','exceptionRationale','publicService'].map(key=>profile[key]));
}
function complianceSeedProfile(subject){
  const agentId=String(subject).replace(/^agent:/,'');
  const employment=subject==='workspace'||/talent|shift/.test(agentId);
  const profile={nexus:'unknown',purpose:employment?'employment':'administrative',role:'both',profiling:false,exceptionClaim:false,exceptionRationale:'',publicService:false,revision:1,evidence:Object.fromEntries(Object.keys(COMPLIANCE_EVIDENCE).map(key=>[key,false]))};
  profile.basis=complianceProfileBasis(profile);
  return profile;
}
function ensureCompliance(){
  if(!state.compliance||state.compliance.version!==1)state.compliance={version:1,ruleset:COMPLIANCE_RULESET,profiles:{},receipts:[]};
  const compliance=state.compliance;
  if(!compliance.profiles||typeof compliance.profiles!=='object')compliance.profiles={};
  if(!Array.isArray(compliance.receipts))compliance.receipts=[];
  if(!compliance.profiles.workspace)compliance.profiles.workspace=complianceSeedProfile('workspace');
  if(compliance.ruleset!==COMPLIANCE_RULESET){
    Object.values(compliance.profiles).forEach(profile=>{profile.evidence=Object.fromEntries(Object.keys(COMPLIANCE_EVIDENCE).map(key=>[key,false]));profile.revision=(Number(profile.revision)||1)+1;profile.invalidatedReason='Policy ruleset changed; reassessment required.'});
    compliance.ruleset=COMPLIANCE_RULESET;
  }
  return compliance;
}
function complianceProfile(subject='workspace'){
  const compliance=ensureCompliance();
  const key=typeof subject==='string'&&subject?subject:'workspace';
  if(!compliance.profiles[key])compliance.profiles[key]=complianceSeedProfile(key);
  const profile=compliance.profiles[key];
  if(!profile.evidence||typeof profile.evidence!=='object')profile.evidence={};
  const basis=complianceProfileBasis(profile);
  if(profile.basis&&profile.basis!==basis){
    profile.evidence=Object.fromEntries(Object.keys(COMPLIANCE_EVIDENCE).map(evidence=>[evidence,false]));
    profile.revision=(Number(profile.revision)||1)+1;
    profile.invalidatedReason='Scope, purpose or responsibility changed; evidence must be reviewed again.';
  }
  profile.basis=basis;
  return profile;
}
function complianceSubjectForAgent(id){
  const agent=(state.agents||[]).find(item=>item.id===id||item.name===id);
  return agent?'agent:'+agent.id:'workspace';
}
function complianceAssessment(subject='workspace',profileOverride=null){
  const profile=profileOverride?JSON.parse(JSON.stringify(profileOverride)):complianceProfile(subject);
  const eu=profile.nexus==='eu',outside=profile.nexus==='outside';
  const highRisk=profile.purpose==='employment';
  const applicability=eu?'EU nexus recorded — assess the deployed system and its intended use.':outside?'No EU nexus recorded — internal safeguards remain; reassess if outputs enter the EU.':'Territorial assessment unresolved — operating geography alone does not decide EU scope.';
  const result={subject,profile,allowed:true,status:'assessed',reason:'Scope recorded; stage-specific evidence still required.',missing:[],highRisk,applicability,obligation:eu?'Current requirements and future high-risk readiness':'Internal operating policy',ruleset:COMPLIANCE_RULESET,reviewDate:COMPLIANCE_REVIEW_DATE,highRiskDate:COMPLIANCE_HIGH_RISK_DATE};
  const prohibited={
    'workplace-emotion':'Workplace emotion inference is blocked. This prototype does not model the narrow medical or safety exception.',
    'social-scoring':'Social scoring leading to detrimental treatment in unrelated contexts, or unjustified / disproportionate treatment, is blocked.',
    'sensitive-biometric':'Biometric categorization to infer sensitive attributes such as race, political opinions or sexual orientation is blocked. Statutory dataset exceptions are not modeled.'
  };
  if(prohibited[profile.purpose])return {...result,allowed:false,status:'blocked',reason:prohibited[profile.purpose]+(!eu?' The organization-wide prohibited-use policy also applies outside the EU.':''),missing:[],highRisk:false,obligation:eu?'Current prohibition · Article 5':'Internal prohibited-use policy'};
  if(!['eu','outside','unknown'].includes(profile.nexus)||profile.nexus==='unknown')return {...result,allowed:false,status:'review',reason:'Record whether this system is placed or used in the EU, or its outputs are used in the EU, before proceeding.',missing:['classification'],obligation:'Territorial scope review · Article 2'};
  if(!Object.prototype.hasOwnProperty.call(COMPLIANCE_PURPOSES,profile.purpose)||!['provider','deployer','both'].includes(profile.role))return {...result,allowed:false,status:'review',reason:'A supported intended purpose and provider / deployer responsibility assessment are required.',missing:['classification'],obligation:'Purpose and responsibility review'};
  if(profileOverride&&(!profile.basis||profile.basis!==complianceProfileBasis(profile)))return {...result,allowed:false,status:'review',reason:'The pinned assessment no longer matches its scope or purpose. Reconcile a reviewed policy package before execution.',missing:['classification'],obligation:'Pinned policy integrity review'};
  if(highRisk&&profile.exceptionClaim&&!profile.profiling)return {...result,allowed:false,status:'review',reason:'An Article 6(3) exception claim needs a documented legal assessment of impact and a qualifying condition. A rationale or human approval alone cannot exempt this workflow.',missing:['classification'],obligation:'Classification review · Article 6(3)–(4)'};
  if(highRisk&&profile.profiling)result.reason='Profiling of natural persons keeps an Annex III system high-risk. Human approval or an exception claim does not remove that classification.';
  else if(highRisk)result.reason='Employment decision support is assessed as Annex III high-risk; human review does not automatically remove that classification.';
  else result.reason='Administrative purpose recorded. Reassess if the system begins influencing recruitment, work allocation, performance or employment decisions.';
  return result;
}
function complianceGate(stage,subject='workspace',profileOverride=null){
  const assessment=complianceAssessment(subject,profileOverride);
  const base={...assessment,stage,stageLabel:COMPLIANCE_STAGES[stage]||'Unknown stage'};
  if(!Object.prototype.hasOwnProperty.call(COMPLIANCE_STAGES,stage))return {...base,allowed:false,status:'blocked',reason:'This lifecycle stage has no approved gate definition.',missing:[],obligation:'Internal policy configuration'};
  if(!assessment.allowed)return base;
  const profile=assessment.profile,eu=profile.nexus==='eu';
  let required=[...COMPLIANCE_STAGE_EVIDENCE[stage]];
  // Registration and conformity do not apply equally to every operator. Review
  // those duties for providers and covered public-service deployments, rather
  // than claiming all private employers must register or perform an FRIA.
  if(!assessment.highRisk||(profile.role==='deployer'&&!profile.publicService))required=required.filter(key=>key!=='registration');
  if(assessment.highRisk&&profile.publicService&&['release','deployment','action'].includes(stage))required.push('fria');
  const missing=required.filter(key=>profile.evidence?.[key]!==true);
  const assessmentMissing=missing.includes('classification');
  const currentMissing=eu?missing.filter(key=>['literacy','transparency'].includes(key)):[];
  const internalReadiness=assessment.highRisk&&eu&&COMPLIANCE_REVIEW_DATE<COMPLIANCE_HIGH_RISK_DATE;
  if(missing.length){
    const labels=missing.map(key=>COMPLIANCE_EVIDENCE[key].label).join('; ');
    const status=assessmentMissing||currentMissing.length?'review':internalReadiness?'readiness-hold':'review';
    const obligation=assessmentMissing?'Territorial / prohibition assessment and internal classification review':currentMissing.length?'Current requirements + internal safeguards: evidence review':internalReadiness?'Internal readiness gate · Annex III obligations apply 2 December 2027':'Internal operating safeguards';
    return {...base,allowed:false,status,missing,required,reason:`${COMPLIANCE_STAGES[stage]} is on hold: ${labels}.`,obligation};
  }
  return {...base,allowed:true,status:'passed',missing:[],required,reason:`${COMPLIANCE_STAGES[stage]} passed its simulated evidence checks. This is not a legal compliance certification.`,obligation:eu?(assessment.highRisk?'Current checks + internal Annex III readiness (2 December 2027)':'Applicable current checks + internal operating safeguards'):'Internal safeguards passed; EU applicability remains subject to the recorded assessment'};
}
function complianceRecord(stage,subject='workspace',decision=null){
  const result=decision||complianceGate(stage,subject);
  const profile=result.profile||complianceProfile(subject);
  const operations=typeof operationsScopeId==='function'?operationsScopeId():state.operationsScope||'europe';
  const receipt={id:'ACT-'+Date.now().toString(36)+'-'+(ensureCompliance().receipts.length+1),at:new Date().toISOString(),reviewDate:COMPLIANCE_REVIEW_DATE,ruleset:COMPLIANCE_RULESET,operations,experience:state.experience||'v1',subject,profileRevision:profile.revision||1,stage,status:result.status,allowed:result.allowed,reason:result.reason,obligation:result.obligation,missing:[...(result.missing||[])],required:[...(result.required||[])],profile:JSON.parse(JSON.stringify(profile)),simulation:true};
  ensureCompliance().receipts.unshift(receipt);
  ensureCompliance().receipts=ensureCompliance().receipts.slice(0,250);
  if(typeof save==='function')save();
  return receipt;
}
