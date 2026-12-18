'use strict';
// Product orientation only: the tour never navigates, qualifies or changes a workflow.
// Version 1 could not distinguish an explicit skip from an ordinary close.
const WALKTHROUGH_VERSION=2;
const WALKTHROUGH_STORAGE_PREFIX='zos-walkthrough-v'+WALKTHROUGH_VERSION+':';
const walkthroughMemory=new Map();
const walkthroughEntry={key:null,shown:false,pending:false,generation:0};
const walkthroughView={open:false,index:0,userId:null,sessionId:null};
const WALKTHROUGH_STEPS=[
 {id:'workspace',label:'Your workspace',title:'Choose where you operate.',summary:'Start in the command center, then choose the operating scope and the model of control that fits your environment.',points:[['Scope','European and non-European workspaces retain their own operating context.'],['V1 / V2','V1 brings controls together. V2 adds independent on-prem runtimes tied back to the control plane.']],places:['Control plane','Operating scope','V1 / V2'],picture:'control',pictureTitle:'A central control plane connects regional workspaces and two operating models.'},
 {id:'agents',label:'Agents & authority',title:'Give every agent a bounded job.',summary:'Use the fleet to inspect agent passports, owners and permitted tools. Governance checks and human approvals define what can happen next.',points:[['Governance & approvals','Inspect holds, test policy scenarios and review consequential proposals.'],['Fleet supervision','A pause expresses desired state. A disconnected runtime may still be awaiting acknowledgment.']],places:['Agent fleet','Governance','Approvals'],picture:'authority',pictureTitle:'An agent is bounded by identity, tool scope and a human approval gate.'},
 {id:'models',label:'Models & Evals',title:'Qualify the route before the work.',summary:'Compare Bedrock Claude, Fireworks and private open-weight candidates against a defined workload contract.',points:[['ERP setup · stage 6','Name an owner, version the test pack and define acceptance criteria.'],['Separate gates','Technical readiness and synthetic workload Evals are separate checks. A rehearsal pass does not qualify a live endpoint.']],places:['Model fabric','Model onboarding','Setup · stage 6'],picture:'qualification',pictureTitle:'Model registration progresses through technical checks, workload Evals and independent review.'},
 {id:'economics',label:'Cost & value',title:'Connect spending to accepted outcomes.',summary:'Tokenomics manages allocations and routing. Efficiency compares baseline effort with execution, review and rework costs.',points:[['See the full cost','Inspect input, cached and output tokens alongside tools and attributable serving costs.'],['Measure the outcome','Use accepted outcomes and a matched baseline. The sample values demonstrate the calculation.']],places:['Tokenomics','Efficiency'],picture:'economics',pictureTitle:'Illustrative cost bars include inference, tools, human review and rework before measuring accepted outcomes.'},
 {id:'deployment',label:'Release & runtime',title:'Release gradually. Keep the site in view.',summary:'Move releases through sandbox, shadow and canary gates. V2 keeps runtime authority beside the ERP while central supervision remains visible.',points:[['Deployment controls','Inspect evaluation gates, leases, budgets and rollback boundaries.'],['Runtime state','Compare desired and observed state. On-prem preparation here creates a blueprint; it installs no runtime.']],places:['Deployments','On-prem runtimes'],picture:'runtime',pictureTitle:'A staged release feeds a connected runtime and an offline site with pending acknowledgment.'},
 {id:'memory',label:'Shared intelligence',title:'Turn signals into reviewed memory.',summary:'Agent Memory connects permitted source facts, workflow context and learned guidance in a tenant-scoped knowledge graph.',points:[['Govern the learning','Signals enter a queue. Freshness, validation and owner review control activation and workflow use.'],['Keep storage replaceable','Separate authoritative records, graph/vector projections and data-lake adapters so backends can evolve.']],places:['Agent Memory','Workflow decisions','Storage design'],picture:'memory',pictureTitle:'ERP facts and outcome signals connect to reviewed guidance and workflow decisions above replaceable storage layers.'},
 {id:'trust',label:'Trust & accountability',title:'Keep every action explainable.',summary:'The Trust Layer and EU AI Act controls check authority, evidence and proposed actions at the relevant lifecycle stage.',points:[['Evidence before admission','Unresolved evidence remains a hold. Prototype checks do not certify legal compliance.'],['Trace access and changes','Use Audit trail for change details. Your sidebar name opens personal history, with the browser-local or SQLite receipt source identified.']],places:['Trust Layer','EU AI Act','Audit trail','My activity'],picture:'trust',pictureTitle:'Identity, policy and action checks lead to an inspectable audit receipt with a before-and-after record.'},
 {id:'architecture',label:'System & Alfred',title:'See the whole system. Explore Alfred.',summary:'System architecture maps the current simulated state. Select nodes and dependencies, then pan or zoom to inspect how the building blocks fit together.',points:[['Alfred foundations','Separate supplied product evidence from the proposed target architecture.'],['Alfred V3','Explore the proposed outcome workbench: Plan → Rehearse → Prove. Its scenarios are synthetic.']],places:['System architecture','Alfred foundations','Alfred V3'],picture:'architecture',pictureTitle:'An inspectable system map connects control, runtime and memory beside Alfred’s Plan, Rehearse and Prove workbench.'}
];
function walkthroughIdentity(){
 if(typeof loginAuthenticated!=='function'||!loginAuthenticated()||document.body.dataset.auth!=='signed-in')return null;
 const actor=loginActor(),sessionId=loginAuditSessionId();
 return actor?.id&&sessionId?{userId:actor.id,sessionId}:null;
}
function walkthroughKey(userId){return WALKTHROUGH_STORAGE_PREFIX+encodeURIComponent(userId)}
function walkthroughStored(userId){
 let value=walkthroughMemory.get(userId);
 if(value&&value.version===WALKTHROUGH_VERSION&&value.userId===userId&&value.status==='skipped')return value;
 try{const raw=localStorage.getItem(walkthroughKey(userId));if(raw)value=JSON.parse(raw)}catch{}
 return value&&value.version===WALKTHROUGH_VERSION&&value.userId===userId&&value.status==='skipped'?value:null;
}
function walkthroughRemember(userId,status){
 if(status!=='skipped')return;
 const value={version:WALKTHROUGH_VERSION,userId,status,at:new Date().toISOString()};walkthroughMemory.set(userId,value);
 try{localStorage.setItem(walkthroughKey(userId),JSON.stringify(value))}catch{}
}
function walkthroughCurrent(){const identity=walkthroughIdentity();return walkthroughView.open&&identity&&identity.userId===walkthroughView.userId&&identity.sessionId===walkthroughView.sessionId&&document.body.dataset.entry==='command'}
function walkthroughObserve(kind='view'){
 if(!walkthroughCurrent()||typeof auditRecord!=='function'||typeof auditReady==='undefined'||!auditReady)return;
 const step=WALKTHROUGH_STEPS[walkthroughView.index];
 auditRecord({action:'access.walkthrough',title:kind==='view'?'Viewed walkthrough · '+step.label:kind==='completed'?'Completed quick walkthrough':kind==='skipped'?'Skipped quick walkthrough':'Closed quick walkthrough',target:'walkthrough:'+step.id+(kind==='view'?'':':'+kind),scope:{operations:'global',tenant:null,experience:null},outcome:'nochange',changes:[],enforcement:'Help content viewed; no operating configuration or external action changed.',reason:'Product orientation metadata only. The walkthrough does not perform the actions it describes.'});
}
function walkthroughIllustration(step){
 const box=(x,y,width,height,label,sub='',accent=false)=>`<g><rect class="${accent?'wt-svg-accent':'wt-svg-box'}" x="${x}" y="${y}" width="${width}" height="${height}" rx="11"/><text class="wt-svg-label" x="${x+width/2}" y="${y+(sub?height/2-3:height/2+4)}" text-anchor="middle">${label}</text>${sub?`<text class="wt-svg-small" x="${x+width/2}" y="${y+height/2+14}" text-anchor="middle">${sub}</text>`:''}</g>`;
 const line=(path,dashed=false)=>`<path class="wt-svg-line${dashed?' wt-svg-dashed':''}" d="${path}"/>`;
 const dot=(x,y,label,accent=false)=>`<g><circle class="${accent?'wt-svg-accent':'wt-svg-box'}" cx="${x}" cy="${y}" r="22"/><text class="wt-svg-label" x="${x}" y="${y+4}" text-anchor="middle">${label}</text></g>`;
 let drawing='';
 if(step.picture==='control')drawing=line('M170 74V103M90 103H250M90 103V126M250 103V126')+box(108,24,124,50,'Control plane','Policy · budget',true)+box(30,126,120,50,'European','workspace')+box(190,126,120,50,'Non-European','workspace')+`<text class="wt-svg-small" x="170" y="215" text-anchor="middle">V1 · central  /  V2 · distributed</text>`;
 if(step.picture==='authority')drawing=line('M170 74V103M60 103H280M60 103V130M170 103V130M280 103V130')+box(110,24,120,50,'Agent passport','Named owner',true)+box(16,130,88,48,'Identity')+box(126,130,88,48,'Tool scope')+box(236,130,88,48,'Approval')+`<text class="wt-svg-small" x="170" y="215" text-anchor="middle">Authority is checked before action</text>`;
 if(step.picture==='qualification')drawing=line('M66 73H274M66 165H274',true)+dot(66,73,'01',true)+dot(170,73,'02')+dot(274,73,'03')+`<text class="wt-svg-small" x="66" y="116" text-anchor="middle">Register</text><text class="wt-svg-small" x="170" y="116" text-anchor="middle">Technical</text><text class="wt-svg-small" x="274" y="116" text-anchor="middle">Evals</text>`+box(93,147,154,40,'Independent review', '',true)+`<text class="wt-svg-small" x="170" y="220" text-anchor="middle">Shadow → canary → activate</text>`;
 if(step.picture==='economics')drawing=`<text class="wt-svg-small" x="24" y="30">ILLUSTRATIVE COST MIX</text>${[['Inference',118],['Tools',58],['Review',90],['Rework',40]].map(([label,width],index)=>`<text class="wt-svg-small" x="24" y="64" transform="translate(0 ${index*33})">${label}</text><rect class="wt-svg-track" x="104" y="51" width="208" height="16" rx="5" transform="translate(0 ${index*33})"/><rect class="wt-svg-bar" x="104" y="51" width="${width}" height="16" rx="5" transform="translate(0 ${index*33})"/>`).join('')}<path class="wt-svg-line" d="M24 188H312"/><text class="wt-svg-label" x="170" y="217" text-anchor="middle">Cost / accepted outcome</text>`;
 if(step.picture==='runtime')drawing=line('M48 49H292')+[48,129,210,292].map((x,index)=>`<circle class="${index<2?'wt-svg-accent':'wt-svg-box'}" cx="${x}" cy="49" r="12"/><text class="wt-svg-small" x="${x}" y="82" text-anchor="middle">${['Sandbox','Shadow','Canary','Release'][index]}</text>`).join('')+line('M170 97V118M89 118H251M89 118V137M251 118V137',true)+box(25,137,128,62,'Connected site','Observed state',true)+box(187,137,128,62,'Offline site','ACK pending')+`<text class="wt-svg-small" x="170" y="226" text-anchor="middle">Desired state ≠ confirmed execution</text>`;
 if(step.picture==='memory')drawing=line('M64 67L166 116M273 64L166 116M166 116L65 165M166 116L278 165')+dot(64,67,'ERP')+dot(273,64,'Signal')+box(110,91,112,50,'Reviewed','guidance',true)+box(18,152,95,34,'Context')+box(230,152,95,34,'Decision')+`<rect class="wt-svg-track" x="24" y="207" width="292" height="24" rx="7"/><text class="wt-svg-small" x="170" y="224" text-anchor="middle">Authority  ·  Graph / vector  ·  Lake</text>`;
 if(step.picture==='trust')drawing=line('M70 52H270')+dot(70,52,'ID',true)+dot(170,52,'Policy')+dot(270,52,'Action')+line('M170 75V104')+`<rect class="wt-svg-box" x="73" y="104" width="194" height="115" rx="12"/><text class="wt-svg-label" x="94" y="131">Decision receipt</text><path class="wt-svg-line" d="M94 145H245"/><text class="wt-svg-small" x="94" y="166">Actor · scope · evidence</text><text class="wt-svg-small" x="94" y="189">Before → after</text><circle class="wt-svg-bar" cx="240" cy="187" r="5"/>`;
 if(step.picture==='architecture')drawing=line('M84 68H170V134M256 68H170M98 160H242',true)+box(22,34,124,52,'Control plane','Rules & evidence',true)+box(194,34,124,52,'Runtime','Local enforcement')+box(110,134,120,48,'Agent Memory')+`<rect class="wt-svg-track" x="24" y="204" width="292" height="28" rx="8"/><text class="wt-svg-small" x="170" y="223" text-anchor="middle">Alfred V3 · Plan → Rehearse → Prove</text>`;
 return `<svg class="walkthrough-illustration" viewBox="0 0 340 250" role="img" aria-labelledby="walkthrough-picture-title"><title id="walkthrough-picture-title">${esc(step.pictureTitle)}</title><rect class="wt-svg-canvas" x="0" y="0" width="340" height="250" rx="16"/>${drawing}</svg>`;
}
function walkthroughMarkup(){
 const step=WALKTHROUGH_STEPS[walkthroughView.index],last=walkthroughView.index===WALKTHROUGH_STEPS.length-1;
 return `<div id="walkthrough-card" class="walkthrough-card"><div class="wt-top"><span class="wt-kicker"><span aria-hidden="true"></span>QUICK WALKTHROUGH</span><span class="wt-count" aria-live="polite">${String(walkthroughView.index+1).padStart(2,'0')} <span>/ ${String(WALKTHROUGH_STEPS.length).padStart(2,'0')}</span></span><button type="button" class="wt-close" data-action="close" aria-label="Close walkthrough" title="Close for this visit">${icon('plus')}</button></div><ol class="wt-progress" aria-label="Walkthrough progress">${WALKTHROUGH_STEPS.map((item,index)=>`<li class="${index<walkthroughView.index?'done':index===walkthroughView.index?'current':''}" ${index===walkthroughView.index?'aria-current="step"':''}><span class="wt-sr-only">${index+1}. ${esc(item.label)}</span></li>`).join('')}</ol><div class="wt-body"><div class="wt-copy"><span class="wt-step-label">${esc(step.label)}</span><h2 id="modal-title" tabindex="-1">${esc(step.title)}</h2><p id="walkthrough-summary" class="wt-summary">${esc(step.summary)}</p><ul class="wt-points">${step.points.map(([title,body])=>`<li><strong>${esc(title)}</strong><span>${esc(body)}</span></li>`).join('')}</ul></div><figure class="wt-figure">${walkthroughIllustration(step)}<figcaption>Find it in your workspace</figcaption><div class="wt-places">${step.places.map(place=>`<span>${esc(place)}</span>`).join('')}</div></figure></div><div class="wt-note">${icon('info')}<span>Business operations are simulated. No live ERP or inference service is connected.</span></div><div class="wt-footer"><button type="button" class="wt-button wt-skip" data-walkthrough-action="skip" aria-label="Skip tour and stop showing it automatically" title="Stop showing automatically; replay anytime from Guide">Skip tour</button><div class="wt-step-actions"><button type="button" class="wt-button" data-walkthrough-action="back" ${walkthroughView.index===0?'disabled':''}>Back</button><button type="button" class="wt-button wt-primary" data-walkthrough-action="${last?'finish':'next'}">${last?'Start exploring':'Next'} ${icon('arrow')}</button></div></div></div>`;
}
function walkthroughRender(first=false){
 if(!walkthroughCurrent())return false;
 const overlay=document.getElementById('overlay');
 if(first)openModal(walkthroughMarkup());else{const modal=overlay.querySelector('.walkthrough-modal');if(!modal)return false;modal.innerHTML=walkthroughMarkup()}
 overlay.classList.add('walkthrough-overlay');const modal=overlay.querySelector('.modal');modal.classList.add('walkthrough-modal');modal.setAttribute('aria-describedby','walkthrough-summary');
 document.getElementById('modal-title')?.focus();return true;
}
function walkthroughClear(){walkthroughView.open=false;walkthroughView.index=0;walkthroughView.userId=null;walkthroughView.sessionId=null;document.getElementById('overlay')?.classList.remove('walkthrough-overlay')}
const walkthroughOriginalCloseModal=closeModal;
closeModal=function(...args){
 if(walkthroughView.open){if(walkthroughCurrent()&&document.getElementById('walkthrough-card'))walkthroughObserve('dismissed');walkthroughClear()}
 const result=walkthroughOriginalCloseModal.apply(this,args);walkthroughCheckEntry();return result;
};
function walkthroughDismiss(status=null){
 if(!walkthroughView.open)return false;
 if(status&&walkthroughCurrent()){walkthroughObserve(status);if(status==='skipped')walkthroughRemember(walkthroughView.userId,status)}
 const ownsModal=!!document.getElementById('walkthrough-card');walkthroughClear();if(ownsModal)walkthroughOriginalCloseModal();return true;
}
function walkthroughVisitKey(){const identity=walkthroughIdentity();return identity&&document.body.dataset.entry==='command'?JSON.stringify([identity.userId,identity.sessionId]):null}
function walkthroughUtilityRoute(){return location.hash==='#activity-history'||typeof currentPage!=='undefined'&&currentPage==='activity-history'}
function walkthroughOpen({automatic=false}={}){
 const identity=walkthroughIdentity();if(!identity||document.body.dataset.entry!=='command')return false;
 if(automatic&&walkthroughStored(identity.userId)?.status==='skipped')return false;
 // A manual replay also consumes a queued automatic opening for this visit.
 Object.assign(walkthroughEntry,{key:walkthroughVisitKey(),shown:true,pending:false,generation:walkthroughEntry.generation+1});
 if(walkthroughView.open)walkthroughDismiss();
 Object.assign(walkthroughView,{open:true,index:0,...identity});
 if(!walkthroughRender(true)){walkthroughClear();return false}walkthroughObserve();return true;
}
function walkthroughGuard(){if(walkthroughView.open&&!walkthroughCurrent())walkthroughDismiss()}
function walkthroughCheckEntry(){
 walkthroughGuard();const key=walkthroughVisitKey();
 if(key!==walkthroughEntry.key)Object.assign(walkthroughEntry,{key,shown:false,pending:false,generation:walkthroughEntry.generation+1});
 if(!key||walkthroughEntry.shown||walkthroughEntry.pending||walkthroughUtilityRoute())return;
 const generation=walkthroughEntry.generation;walkthroughEntry.pending=true;
 queueMicrotask(()=>{
  if(generation!==walkthroughEntry.generation)return;
  walkthroughEntry.pending=false;
  if(walkthroughVisitKey()!==key||walkthroughEntry.shown||walkthroughUtilityRoute())return;
  const overlay=document.getElementById('overlay');
  // Wait for another inspector to close rather than replacing its content.
  if(overlay&&!overlay.classList.contains('hidden')&&!document.getElementById('walkthrough-card'))return;
  walkthroughEntry.shown=true;walkthroughOpen({automatic:true});
 });
}
document.addEventListener('click',event=>{
 const button=event.target.closest?.('[data-walkthrough-action]');if(!button||button.disabled||!walkthroughCurrent())return;
 const action=button.dataset.walkthroughAction;
 if(action==='skip'){walkthroughDismiss('skipped');return}
 if(action==='finish'&&walkthroughView.index===WALKTHROUGH_STEPS.length-1){walkthroughDismiss('completed');return}
 if(action==='back'&&walkthroughView.index>0)walkthroughView.index--;
 else if(action==='next'&&walkthroughView.index<WALKTHROUGH_STEPS.length-1)walkthroughView.index++;
 else return;
 walkthroughRender();walkthroughObserve();
});
const walkthroughHelpButton=document.getElementById('help-button');
if(walkthroughHelpButton){walkthroughHelpButton.removeEventListener('click',showGuide);walkthroughHelpButton.addEventListener('click',()=>walkthroughOpen())}
document.addEventListener('zos:auth-changed',walkthroughCheckEntry);
document.addEventListener('zos:session-expired',()=>walkthroughDismiss());
const walkthroughOriginalLoginRender=loginRender;
loginRender=function(...args){const result=walkthroughOriginalLoginRender.apply(this,args);walkthroughCheckEntry();return result};
const walkthroughOriginalOnboardingShow=onboardingShow;
onboardingShow=function(...args){const result=walkthroughOriginalOnboardingShow.apply(this,args);walkthroughCheckEntry();return result};
window.addEventListener('hashchange',walkthroughCheckEntry);
window.addEventListener('popstate',walkthroughCheckEntry);
walkthroughCheckEntry();
