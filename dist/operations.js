'use strict';
// Regional workspaces contain isolated synthetic data. Geography does not decide legal applicability.
function operationsScopeId(){return state.operations?.active==='latam'?'latam':'europe'}
function operationsLabel(){return operationsScopeId()==='latam'?'Latin American operations':'European operations'}
function operationsCountries(){return operationsScopeId()==='latam'?['Mexico','Colombia']:['Germany','Netherlands']}
function operationsTenantIds(){return operationsScopeId()==='latam'?['mx','co']:['de','nl']}
function operationsFootprint(){return operationsScopeId()==='latam'?['Mexico','Colombia']:['Germany','Netherlands','United Kingdom','Switzerland','Austria','Spain','France','Denmark']}
function operationsCohort(){return operationsScopeId()==='latam'?{accepted:8600,attempted:9600,baseline:.7,review:980,rework:210}:{accepted:18640,attempted:20000,baseline:.6,review:1800,rework:360}}
function operationsEconomics(){return operationsScopeId()==='latam'?{uncached:40,cached:25,output:16.75,model:470,tools:105,runtime:75}:{uncached:120,cached:80,output:42,model:1248,tools:216,runtime:180}}
function operationsSnapshot(source=state){const {operations,experience,...workspace}=source;return structuredClone(workspace)}
function ensureOperations(){
 if(!state.operations||state.operations.version!==1)state.operations={version:1,active:'europe',workspaces:{}};
 if(!['europe','latam'].includes(state.operations.active))state.operations.active='europe';
 if(!state.operations.workspaces||typeof state.operations.workspaces!=='object')state.operations.workspaces={};
 for(const a of state.agents)a.roleId=a.roleId||a.id.replace(/^latam-/,'');
 return state.operations;
}
function seedOperationsWorkspace(id){
 const sample=defaults();
 sample.agents.forEach(a=>a.roleId=a.id);
 sample.v2=seedV2();
 sample.modelPlatform=seedModelPlatform();
 if(id!=='latam'){sample.v2.memory=seedMemory(['de','nl']);return sample}
 const outcomes=[2420,1260,2050,980,1110,780],costs=[168,114,151,68,92,57],caps=[520,360,480,230,350,260],qualities=[94.8,92.7,97.4,96.1,90.6,95.2];
 sample.agents=sample.agents.map((a,i)=>({...a,id:'latam-'+a.id,roleId:a.id,region:[0,2,3].includes(i)?'Mexico':'Colombia',outcomes:outcomes[i],cost:costs[i],budget:caps[i],quality:qualities[i],status:i===2?'review':'active'}));
 sample.budget=2200;sample.reserved=65;sample.baseline=.7;sample.review=980;sample.rework=210;
 sample.approvals=[{id:'latam-payroll',title:'Mexico payroll evidence needs review',agent:'Payroll validator',detail:'A synthetic 3.1% input variance needs the Mexico payroll owner. Approval allows an exception draft only; payment release stays blocked.',time:'8 min ago',scope:'payroll.exception.draft'},{id:'latam-shift',title:'Colombia scheduling proposal',agent:'Shift planner',detail:'A proposed amendment affects 6 assigned shifts in the Colombia sample. A workforce owner must review the specific proposal.',time:'19 min ago',scope:'schedule.write:approved'}];
 sample.events=[{id:'LAT-EVT-0084',title:'Mexico exception routed to its owner',detail:'Payroll validator · synthetic source variance requires local review.',type:'alert',time:'09:48',decision:'Approval required',policy:'latam-1.0'},{id:'LAT-EVT-0083',title:'Colombia receipt queued locally',detail:'Bogotá workforce · offline evidence retained inside the tenant.',type:'globe',time:'09:42',decision:'Queued',policy:'latam-2.0'},{id:'LAT-EVT-0082',title:'Model onboarding awaiting destination evidence',detail:'Latin America configurations require their own deployment and workload qualification.',type:'shield',time:'09:34',decision:'Held',policy:'model-gate-1.2'},{id:'LAT-EVT-0081',title:'Cross-tenant context request blocked',detail:'Mexico sample cannot retrieve Colombia source records.',type:'lock',time:'09:21',decision:'Blocked',policy:'latam-1.0'}];
 sample.deployments=[{id:'latam-invoice-v13',agent:'Invoice reconciler',version:'v1.3',stage:1,acceptance:95.8,cpo:.09,violations:0,rolledBack:false}];
 sample.v2={version:1,allowancePool:700,sites:[
  {id:'mex',name:'Mexico City services',tenant:'mx',location:'Mexico',erp:'Services ERP adapter',packaging:'Kubernetes bundle',inference:'Private models only',phase:'active',connection:'online',observed:'running',localHold:false,lease:60,budget:70,spent:14.2,queued:0,policy:'latam-2.0',runtime:'2.0.0-demo',plan:null},
  {id:'bog',name:'Bogotá workforce',tenant:'co',location:'Colombia',erp:'Workforce ERP adapter',packaging:'Container bundle',inference:'Private models only',phase:'active',connection:'offline',observed:'running',localHold:false,lease:22,budget:50,spent:8.4,queued:4,policy:'latam-2.0',runtime:'2.0.0-demo',plan:null},
  {id:'mty',name:'Monterrey payroll',tenant:'mx',location:'Mexico',erp:'Payroll ERP adapter',packaging:'Container bundle',inference:'Governed hybrid inference',phase:'active',connection:'online',observed:'running',localHold:false,lease:60,budget:40,spent:6.8,queued:0,policy:'latam-2.0',runtime:'2.0.0-demo',plan:null}
 ],plans:[],protocol:'control-link-v2',activePolicy:'latam-2.0',memory:seedMemory(['mx','co'])};
 // European qualification never grants eligibility to another regional workspace.
 sample.modelPlatform.models=sample.modelPlatform.models.map(m=>({...m,id:'latam-'+m.id,label:catalogByKey(m.key).name+' · Latin America candidate',region:'Unverified',stage:m.key==='qwen'?2:m.key==='sonnet46'?1:0,owner:'Latin America AI Platform Operations',connection:'demo/latam/'+catalogByKey(m.key).provider+'/connection-01',revision:'latam-sample-config-r1',governed:false,evaluation:m.key==='qwen'?{acceptance:96.8,schema:99.5,violations:0,cost:.007,latency:1150,cohort:'latam-synthetic-500-v1'}:null,blocked:null}));
 sample.modelPlatform.capacity={rpm:70,seconds:7,replicas:5,quota:300000,daily:240};
 return sample;
}
function setOperationsScope(id){
 if(!['europe','latam'].includes(id)||id===operationsScopeId())return;
 const store=ensureOperations(),previous=operationsScopeId(),experience=state.experience;
 store.workspaces[previous]=operationsSnapshot();
 const target=store.workspaces[id]?operationsSnapshot(store.workspaces[id]):seedOperationsWorkspace(id);
 store.active=id;
 state={...target,experience,operations:store};
 ensureOperations();ensureMemory();
 filterText='';filterRegion='all';providerFilter='all';modelTab='registry';
 closeModal();save();render();
 document.getElementById('operations-scope')?.focus();
 notify(operationsLabel()+' · isolated sample workspace');
}
function resetOperationsWorkspace(){
 const store=ensureOperations(),id=operationsScopeId(),experience=state.experience;
 state={...seedOperationsWorkspace(id),experience,operations:store};
 delete store.workspaces[id];
 closeModal();save();render();notify(operationsLabel()+' reset; other workspaces preserved');
}
function renderOperationsChrome(){
 const workspace=document.querySelector('.workspace');
 if(workspace){workspace.classList.add('operations-workspace');workspace.innerHTML=`<div class="operations-workspace-heading"><span class="workspace-avatar" aria-hidden="true">z</span><strong>zvoove group</strong><span class="operations-scope-dot" aria-hidden="true"></span></div><label class="operations-selector-label" for="operations-scope">OPERATING SCOPE</label><select id="operations-scope" aria-label="Operational workspace"><option value="europe" ${operationsScopeId()==='europe'?'selected':''}>European operations</option><option value="latam" ${operationsScopeId()==='latam'?'selected':''}>Latin American operations</option></select><small>${operationsCountries().join(' · ')} <span>demo</span></small>`}
 const main=document.getElementById('main');
 if(main){main.querySelector('.operations-context')?.remove();const context=document.createElement('div');context.className='operations-context';context.innerHTML=`<label class="operations-compact" for="operations-scope-compact">OPERATIONS<select id="operations-scope-compact" aria-label="Operational workspace compact"><option value="europe" ${operationsScopeId()==='europe'?'selected':''}>European operations</option><option value="latam" ${operationsScopeId()==='latam'?'selected':''}>Latin American operations</option></select></label><div><span class="operations-context-dot"></span><strong>${operationsLabel()}</strong><span>${operationsCountries().join(' · ')} sample tenants</span></div><details><summary>Scope &amp; source</summary><div class="operations-scope-detail"><strong>${operationsFootprint().join(' · ')}</strong><p>Country presence follows <a href="https://zvoove.com/countries" target="_blank" rel="noopener noreferrer">Zvoove’s official footprint</a>. Runtime names, agents, metrics and ERP profiles are illustrative. Each workspace preserves its own changes.</p><p>Geography is separate from data residency and legal applicability. EU AI Act review remains a lifecycle control in both operating models.</p></div></details>`;main.prepend(context)}
 const filter=document.getElementById('region-filter');if(filter)filter.innerHTML='<option value="all">All regions</option>'+operationsCountries().map(country=>`<option ${filterRegion===country?'selected':''}>${country}</option>`).join('');
 document.body.dataset.operations=operationsScopeId();
}
const renderBeforeOperations=render;
render=function(){ensureOperations();renderBeforeOperations();renderOperationsChrome()};
document.addEventListener('change',e=>{if(e.target.id==='operations-scope'||e.target.id==='operations-scope-compact')setOperationsScope(e.target.value)});
document.addEventListener('click',e=>{if(e.target.closest('[data-action="confirm-reset"]')){e.preventDefault();e.stopImmediatePropagation();resetOperationsWorkspace()}},true);
ensureOperations();render();save();
