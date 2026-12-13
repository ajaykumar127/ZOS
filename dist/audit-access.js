'use strict';
// Explicit UI access observations. These do not assert an ERP action or a state mutation.
let auditAccessLastView='';
function auditAccessIdentity(){
 if(typeof auditReady==='undefined'||!auditReady||typeof loginAuthenticated!=='function'||!loginAuthenticated()||document.body.dataset.auth!=='signed-in')return null;
 const actor=loginActor(),sessionId=loginAuditSessionId();
 if(!actor||['anonymous','unattributed'].includes(actor.id)||!sessionId)return null;
 return {actor,sessionId};
}
function auditAccessId(value){return typeof value==='string'&&/^[A-Za-z0-9][A-Za-z0-9._:-]{0,100}$/.test(value)?value:null}
function auditAccessRecord(action,target,title,scope,reason){
 const identity=auditAccessIdentity();if(!identity)return false;
 auditRecord({...identity,action,target,title,scope,outcome:'nochange',changes:[],enforcement:'UI observation only; no operational change or ERP execution is asserted.',reason:reason||'The signed-in operator opened this application surface. Only its declared identifier is recorded.'});
 return true;
}
function auditAccessView(){
 const entry=document.body.dataset.entry;
 if(entry==='landing')return {key:'welcome',target:'welcome',title:'Viewed welcome screen',scope:{operations:'global',tenant:null,experience:null}};
 if(entry==='onboarding'){
  const draft=typeof onboardingStore==='object'?onboardingStore.drafts?.[onboardingStore.active]:null;
  if(!draft||!Number.isInteger(draft.step)||draft.step<0||draft.step>6)return null;
  const label=typeof ONBOARDING_STEPS!=='undefined'?ONBOARDING_STEPS[draft.step]?.[0]:'Setup stage';
  return {key:'setup:'+draft.scope+':'+draft.tenant+':'+draft.step+':'+(draft.launchId?'created':'draft'),target:'onboarding:stage-'+(draft.step+1),title:'Viewed onboarding · '+label,scope:{operations:draft.scope,tenant:draft.tenant,experience:draft.mode}};
 }
 if(entry!=='command'||typeof currentPage!=='string'||typeof pages!=='object'||!Object.hasOwn(pages,currentPage))return null;
 const page=auditAccessId(currentPage);if(!page)return null;
 const parts=[page],labels=[];
 const add=(value,allowed)=>{if(allowed.includes(value)){parts.push(value);labels.push(value.replaceAll('-',' '))}};
 if(page==='models'&&typeof modelTab==='string')add(modelTab,['registry','routing','capacity']);
 if(page==='memory')add(state.v2?.memory?.tab,['graph','queue','storage']);
 if(page==='trust'&&typeof trustView==='object')add(trustView.tab,['architecture','coverage','rehearsal']);
 if(page==='alfred'&&typeof alfredBlueprintView==='object'){
  add(alfredBlueprintView.tab,['scope','architecture','gateway','value']);
  if(alfredBlueprintView.tab==='architecture')add(alfredBlueprintView.architecture,['current','target']);
 }
 if(page==='alfred-v3'&&typeof alfredV3View==='object'){
  add(alfredV3View.tab,['desk','architecture']);
  if(alfredV3View.tab==='desk'){add(alfredV3View.caseId,['coverage','time','starter']);add(alfredV3View.area,['plan','rehearse','prove'])}
 }
 const scope={operations:operationsScopeId(),tenant:page==='memory'?(state.v2?.memory?.tenant||null):null,experience:state.experience};
 const label=(typeof NAV!=='undefined'?NAV.find(item=>item[0]===page)?.[1]:null)||page;
 return {key:JSON.stringify([scope,...parts]),target:parts.join(':'),title:'Viewed '+label+(labels.length?' · '+labels.join(' / '):''),scope};
}
function auditAccessCapture(){
 const identity=auditAccessIdentity();if(!identity){auditAccessLastView='';return false}
 const view=auditAccessView();if(!view)return false;
 const key=identity.actor.id+':'+identity.sessionId+':'+view.key;
 if(key===auditAccessLastView)return false;
 auditAccessLastView=key;
 return auditAccessRecord('access.view',view.target,view.title,view.scope);
}
function auditAccessInspect(kind,id,tenant=null){const safe=auditAccessId(id);if(!safe)return false;return auditAccessRecord('access.inspect',kind+':'+safe,'Opened '+kind+' inspector',{operations:operationsScopeId(),tenant,experience:state.experience})}
const auditAccessOriginalRender=render;
render=function(...args){const result=auditAccessOriginalRender(...args);auditAccessCapture();return result};
const auditAccessOriginalLoginRender=loginRender;
loginRender=function(...args){const result=auditAccessOriginalLoginRender(...args);auditAccessCapture();return result};
const auditAccessOriginalOnboardingRender=onboardingRender;
onboardingRender=function(...args){const result=auditAccessOriginalOnboardingRender(...args);auditAccessCapture();return result};
if(typeof accountHistoryOpen==='function'){
 const original=accountHistoryOpen;
 accountHistoryOpen=function(...args){if(auditAccessIdentity())auditAccessRecord('access.profile','profile:self','Opened personal audit history',{operations:'global',tenant:null,experience:null},'The operator opened their own access and change history.');return original(...args)};
}
if(typeof agentPassport==='function'){
 const original=agentPassport;
 agentPassport=function(id,...args){const valid=state.agents.some(item=>item.id===id),result=original(id,...args);if(valid)auditAccessInspect('agent',id);return result};
}
if(typeof deployedAgentInspect==='function'){
 const original=deployedAgentInspect;
 deployedAgentInspect=function(id,...args){const result=original(id,...args);if(result===true)auditAccessInspect('product',id);return result};
}
if(typeof runtimeInspector==='function'){
 const original=runtimeInspector;
 runtimeInspector=function(id,...args){const site=state.v2?.sites?.find(item=>item.id===id),result=original(id,...args);if(site)auditAccessInspect('runtime',id,site.tenant);return result};
}
if(typeof modelPassport==='function'){
 const original=modelPassport;
 modelPassport=function(id,...args){const valid=typeof findModel==='function'&&!!findModel(id),result=original(id,...args);if(valid)auditAccessInspect('model',id);return result};
}
if(typeof memoryNodeInspector==='function'){
 const original=memoryNodeInspector;
 memoryNodeInspector=function(id,...args){const valid=typeof memoryNodes==='function'&&memoryNodes().some(item=>item.id===id),result=original(id,...args);if(valid)auditAccessInspect('memory-node',id,state.v2?.memory?.tenant||null);return result};
}
if(typeof memoryPatternInspector==='function'){
 const original=memoryPatternInspector;
 memoryPatternInspector=function(id,...args){const valid=typeof memoryPattern==='function'&&!!memoryPattern(id),result=original(id,...args);if(valid)auditAccessInspect('memory-pattern',id,state.v2?.memory?.tenant||null);return result};
}
if(typeof architectureSelect==='function'){
 const original=architectureSelect;
 architectureSelect=function(id,...args){const result=original(id,...args);if(architectureView.selected===id)auditAccessInspect('architecture',id);return result};
}
if(typeof alfredV3Act==='function'){
 const original=alfredV3Act;
 alfredV3Act=function(action,...args){const before=alfredV3View.phase,result=original(action,...args);if(result===true&&['reset','stale','rehearse','approve','execute','ack','lost-ack','reconcile','outcome'].includes(action))auditAccessRecord('activity.rehearsal','alfred-v3:'+alfredV3View.caseId+':'+action,'Alfred V3 rehearsal · '+action,{operations:operationsScopeId(),tenant:null,experience:state.experience},'Synthetic session transition '+before+' → '+alfredV3View.phase+'. This records an interface interaction, not an ERP command, business approval or production receipt.');return result};
}
document.addEventListener('click',event=>{
 const button=event.target.closest?.('[data-v3-node],[data-v3-arch],[data-alfred-node],[data-trust-stage]');if(!button||button.disabled)return;
 if(button.dataset.v3Node&&typeof alfredV3View==='object'&&alfredV3View.node===button.dataset.v3Node)auditAccessInspect('v3-commitment',button.dataset.v3Node);
 else if(button.dataset.v3Arch&&typeof alfredV3View==='object'&&alfredV3View.arch===button.dataset.v3Arch)auditAccessInspect('v3-architecture',button.dataset.v3Arch);
 else if(button.dataset.alfredNode&&typeof alfredBlueprintView==='object'&&alfredBlueprintView.node===button.dataset.alfredNode)auditAccessInspect('alfred-component',button.dataset.alfredNode);
 else if(button.dataset.trustStage&&typeof trustView==='object'&&trustView.selected===button.dataset.trustStage)auditAccessInspect('trust-stage',button.dataset.trustStage);
});
document.addEventListener('zos:auth-changed',auditAccessCapture);
document.addEventListener('zos:session-expired',()=>{auditAccessLastView=''});
auditAccessCapture();
