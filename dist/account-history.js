'use strict';
// Personal history uses authenticated server receipts when served, or explicitly local records in file previews.
const ACCOUNT_HISTORY_ROUTE='activity-history';
let accountHistoryActiveSession='';
const accountHistoryView={kind:'all',operations:'all',cursor:null,previous:[],nextCursor:null,entries:[],status:null,loading:false,error:'',request:0,page:1};
function accountHistoryServer(){return loginServerMode()}
function accountHistoryDate(value){return typeof auditDate==='function'?auditDate(value):new Date(value).toLocaleString('en-GB',{timeZone:'Europe/London'})}
function accountHistoryFailedSignIn(row){return !!(row&&row.action==='access.login'&&row.outcome==='blocked'&&row.actor?.id==='anonymous'&&row.actor?.type==='anonymous'&&row.sessionId===null&&row.subjectAccount?.id===loginActor().id&&row.provenance===(accountHistoryServer()?'server-observed':'browser-local'))}
function accountHistoryOwnRows(rows){if(!loginAuthenticated())return [];const actor=loginActor();return (Array.isArray(rows)?rows:[]).filter(row=>row&&(row.actor?.id===actor.id||accountHistoryFailedSignIn(row))&&typeof row.id==='string'&&typeof row.timestamp==='string').map(row=>({...row,changes:Array.isArray(row.changes)?row.changes.filter(change=>change&&typeof change.path==='string'&&!/(password|credential|secret|prompt|payload|embedding|tokenValue)/i.test(change.path)):[]}))}
function accountHistoryLocalPage(){let rows=accountHistoryOwnRows(auditDemoDisplayEntries(auditEntries('all')));rows=rows.filter(row=>(accountHistoryView.kind==='all'||(accountHistoryView.kind==='access'?row.action?.startsWith('access.'):!row.action?.startsWith('access.')))&&(accountHistoryView.operations==='all'||row.scope?.operations===accountHistoryView.operations||row.scope?.operations==='global'));const offset=Number(accountHistoryView.cursor)||0;return {events:rows.slice(offset,offset+20),nextCursor:offset+20<rows.length?String(offset+20):null,storage:'browser'}}
function accountHistoryValue(value){return `<code>${esc(value===null||value===undefined?'None':typeof value==='object'?JSON.stringify(value,null,2):typeof auditText==='function'?auditText(value,2000):String(value))}</code>`}
function accountHistoryRow(row){const failedSignIn=accountHistoryFailedSignIn(row),access=String(row.action||'').startsWith('access.'),outcome=failedSignIn?'Failed':{applied:'Applied',blocked:'Blocked',pending:'Pending',nochange:'Viewed / no change'}[row.outcome]||String(row.outcome||'Recorded');const originalTime=row.receivedAt||row.timestamp,displayTime=accountHistoryServer()?originalTime:row.displayTimestamp||originalTime;const provenance=accountHistoryServer()?(row.provenance==='server-observed'||row.provenance==='server-auth'||row.source==='server-auth'||row.provenance==='server'?'Server-observed access':'Browser-reported activity'):'Browser-local record';return `<details class="account-event" data-account-event="${esc(row.id)}"><summary><span class="account-event-kind">${access?icon('file'):icon('sliders')}</span><span class="account-event-main"><strong>${esc(failedSignIn?'Sign-in failed':row.title||row.action||'Activity recorded')}</strong><span>${esc(failedSignIn?'Unauthenticated attempt against '+loginActor().name:row.target||'Workspace')}</span><small><time datetime="${esc(displayTime)}">${esc(accountHistoryDate(displayTime))}</time> · ${esc(row.scope?.operations||'global')}${row.scope?.tenant?' / '+esc(row.scope.tenant):''}</small></span><span class="account-event-outcome ${['blocked','pending'].includes(row.outcome)?'attention':''}">${esc(outcome)}</span><span class="account-event-count">${row.changes.length?row.changes.length+' field'+(row.changes.length===1?'':'s'):'No state change'}</span></summary><div class="account-event-detail"><p>${esc(row.enforcement||'Activity observed without a recorded business change.')}</p>${row.reason?`<p class="account-event-reason">${esc(row.reason)}</p>`:''}<dl>${failedSignIn?`<div><dt>Attempt time</dt><dd>${esc(accountHistoryDate(displayTime))}</dd></div>`:''}<div><dt>${failedSignIn?'Initiator':'Actor'}</dt><dd>${esc(row.actor.name)} · ${esc(row.actor.id)}</dd></div>${failedSignIn?`<div><dt>Targeted account</dt><dd>${esc(loginActor().name)} · ${esc(row.subjectAccount.id)}</dd></div>`:''}${displayTime!==originalTime?`<div><dt>Original UTC timestamp</dt><dd><time datetime="${esc(originalTime)}">${esc(originalTime)}</time></dd></div>`:''}<div><dt>Evidence source</dt><dd>${esc(provenance)}</dd></div><div><dt>Action</dt><dd><code>${esc(row.action||'')}</code></dd></div><div><dt>${accountHistoryServer()?'Server session':'Session'}</dt><dd><code>${esc(row.sessionId||'Not recorded')}</code></dd></div>${row.clientSessionId?`<div><dt>Browser session reference</dt><dd><code>${esc(row.clientSessionId)}</code> · browser-supplied</dd></div>`:''}${row.clientOccurredAt?`<div><dt>Browser occurrence</dt><dd>${esc(accountHistoryDate(row.clientOccurredAt))} · browser-supplied time</dd></div>`:''}<div><dt>Correlation</dt><dd><code>${esc(row.correlationId||'Not recorded')}</code></dd></div>${row.changeSet?`<div><dt>Change set</dt><dd>Part ${esc(row.changeSet.index)} of ${esc(row.changeSet.count)} · ${esc(row.changeSet.totalChanges)} fields in total<br><code>${esc(row.changeSet.id)}</code></dd></div>`:''}<div><dt>Record</dt><dd><code>${esc(row.id)}</code></dd></div></dl>${row.changes.length?`<div class="account-change-scroll"><table class="account-change-table"><thead><tr><th>Changed field</th><th>Before</th><th>After</th></tr></thead><tbody>${row.changes.map(change=>`<tr><th scope="row">${esc(change.path)}</th><td>${accountHistoryValue(change.before)}</td><td>${accountHistoryValue(change.after)}</td></tr>`).join('')}</tbody></table></div>`:`<p class="account-event-nochange">${failedSignIn?'No session was established. The person who submitted this attempt was not authenticated.':'This event records access or a decision. It does not assert that application state changed.'}</p>`}</div></details>`}
function accountHistoryContent(){const view=accountHistoryView,status=view.status,server=accountHistoryServer(),pending=Number(status?.pending)||0;const storageLabel=server?status?.persistent&&status?.connected!==false?'SQLite · received by local server':'SQLite connection not confirmed':'Browser-local history';return `<header class="account-history-heading"><div class="account-history-copy"><h1 id="account-history-title" tabindex="-1">Activity history</h1><p class="account-history-context"><span class="account-history-owner">${esc(loginActor().name)}</span><span>Access, sign-in attempts and changes · Europe/London</span></p></div><button type="button" class="button small" data-account-action="back">← ${accountHistoryBackLabel()}</button></header><div id="account-history-panel" class="account-history-panel"><div class="account-history-storage ${view.error||status?.error?'attention':''}" role="status"><span>${icon('file')}<strong>${storageLabel}</strong></span><p>${server?'History for this signed-in account. Business changes remain browser-reported simulations; database receipt does not prove an ERP action.':'Demo activity is displayed before 10 December 2026. Expand a record to see its original timestamp.'}</p>${pending?`<small>${pending} event${pending===1?'':'s'} awaiting server receipt.</small>`:''}${status?.error?`<small>${esc(status.error)}</small>`:''}</div><div class="account-history-toolbar"><div class="account-kind-filter" role="group" aria-label="Personal activity type">${[['all','All activity'],['access','Access'],['changes','Changes & decisions']].map(([kind,label])=>`<button type="button" data-account-kind="${kind}" aria-pressed="${view.kind===kind}">${label}</button>`).join('')}</div><label><span>Operating scope</span><select id="account-history-operations"><option value="all" ${view.operations==='all'?'selected':''}>All my scopes</option><option value="europe" ${view.operations==='europe'?'selected':''}>European operations</option><option value="latam" ${view.operations==='latam'?'selected':''}>Latin American operations</option></select></label><button type="button" class="button small" data-account-action="refresh" ${view.loading?'disabled':''}>${icon('refresh')} Refresh</button></div><div class="account-history-results" aria-live="polite" aria-busy="${view.loading}">${view.loading?'<p class="account-history-empty">Loading your activity…</p>':view.error?`<div class="account-history-error" role="alert"><strong>History could not be loaded.</strong><p>${esc(view.error)}</p><button type="button" class="button small" data-account-action="refresh">Try again</button></div>`:view.entries.length?view.entries.map(accountHistoryRow).join(''):'<p class="account-history-empty">No personal activity matches this view yet. New access and changes will appear here.</p>'}</div><div class="account-history-pagination"><span>${view.loading?'Loading…':view.entries.length+' record'+(view.entries.length===1?'':'s')+' on this page'} · Page ${view.page}</span><div><button type="button" class="button small" data-account-action="previous" ${!view.previous.length||view.loading?'disabled':''}>← Newer</button><button type="button" class="button small" data-account-action="next" ${!view.nextCursor||view.loading?'disabled':''}>Older →</button></div></div></div>`}
// The profile is an application route. Only the page contents change when its filters refresh.
function accountHistoryPage(){return loginAuthenticated()?`<section id="account-history-page" class="account-history-page" aria-labelledby="account-history-title">${accountHistoryContent()}</section>`:''}
function accountHistoryRouteActive(){return loginAuthenticated()&&location.hash==='#'+ACCOUNT_HISTORY_ROUTE&&currentPage===ACCOUNT_HISTORY_ROUTE&&onboardingMode==='command'}
function accountHistorySessionKey(){return loginAuthenticated()?JSON.stringify([loginActor().id,loginAuditSessionId()]):''}
function accountHistoryReset(){accountHistoryView.request++;accountHistoryActiveSession='';Object.assign(accountHistoryView,{kind:'all',operations:'all',cursor:null,previous:[],nextCursor:null,entries:[],status:null,error:'',loading:false,page:1})}
function accountHistoryReturnTarget(){const value=history.state?.zosAccountHistory?.returnTo;if(!value||!['landing','onboarding','command'].includes(value.entry))return {entry:'command',page:'overview'};return {entry:value.entry,page:typeof value.page==='string'&&value.page!==ACCOUNT_HISTORY_ROUTE&&Object.hasOwn(pages,value.page)?value.page:'overview'}}
function accountHistoryBackLabel(){const target=accountHistoryReturnTarget();return target.entry==='landing'?'Back to welcome':target.entry==='onboarding'?'Back to onboarding':'Back to '+((NAV.find(item=>item[0]===target.page)?.[1]||'workspace').toLowerCase())}
function accountHistoryState(){return history.state&&typeof history.state==='object'&&!Array.isArray(history.state)?history.state:{}}
function accountHistoryRender(){const page=document.getElementById('account-history-page');if(!page||!accountHistoryRouteActive())return;const focused=document.activeElement,id=focused?.id,kind=focused?.dataset.accountKind,action=focused?.dataset.accountAction;page.innerHTML=accountHistoryContent();if(id)document.getElementById(id)?.focus();else if(kind)page.querySelector(`[data-account-kind="${kind}"]`)?.focus();else if(action)page.querySelector(`[data-account-action="${action}"]`)?.focus()}
async function accountHistoryLoad(){
 if(!accountHistoryRouteActive())return;
 const view=accountHistoryView,request=++view.request,session=accountHistorySessionKey(),query={cursor:view.cursor,limit:20,kind:view.kind,operations:view.operations};
 const current=()=>request===view.request&&accountHistoryRouteActive()&&session===accountHistoryActiveSession&&session===accountHistorySessionKey();
 view.loading=true;view.error='';accountHistoryRender();
 try{
  let page,status;
  if(accountHistoryServer()){
   if(!window.zosAuditClient?.history)throw new Error('Local audit service unavailable.');
   try{await window.zosAuditClient.flush()}catch{}
   if(!current())return;
   [page,status]=await Promise.all([window.zosAuditClient.history(query),window.zosAuditClient.status()]);
  }else{page=accountHistoryLocalPage();status={...auditStatus(),storage:'browser',connected:false,pending:0}}
  if(!current())return;
  view.entries=accountHistoryOwnRows(page.events);view.nextCursor=page.nextCursor??null;view.status=status;view.error='';
 }catch(error){
  if(!current())return;
  view.entries=[];view.nextCursor=null;view.status=null;view.error=accountHistoryServer()?'Check that the local server is running and your session is still active. Unsaved browser events are not presented as database records.':'The browser history could not be read.';
 }finally{if(current()){view.loading=false;accountHistoryRender()}}
}
function accountHistoryOpen(){
 if(!loginAuthenticated())return false;
 if(accountHistoryRouteActive()){document.getElementById('account-history-title')?.focus();return true}
 const origin={entry:['landing','onboarding','command'].includes(onboardingMode)?onboardingMode:'command',page:currentPage===ACCOUNT_HISTORY_ROUTE?'overview':currentPage};
 history.replaceState({...accountHistoryState(),zosAccountEntry:origin.entry},'',location.href);
 history.pushState({...accountHistoryState(),zosAccountEntry:'command',zosAccountHistory:{returnTo:origin,openedHere:true}},'','#'+ACCOUNT_HISTORY_ROUTE);
 closeModal();onboardingShow('command');document.getElementById('account-history-title')?.focus();return true;
}
function accountHistoryBack(){
 if(!accountHistoryRouteActive())return;
 if(history.state?.zosAccountHistory?.openedHere){history.back();return}
 const target=accountHistoryReturnTarget();history.replaceState({...accountHistoryState(),zosAccountEntry:target.entry,zosAccountHistory:null},'','#'+target.page);onboardingShow(target.entry);navigate();
}
function accountHistoryHandleNavigation(event){
 if(location.hash==='#'+ACCOUNT_HISTORY_ROUTE){
  if(!loginAuthenticated()){loginRequestedCommand=true;accountHistoryReset();return}
  if(onboardingMode!=='command')onboardingShow('command');
  else if(currentPage!==ACCOUNT_HISTORY_ROUTE)navigate();
  return;
 }
 if(event?.type==='popstate'){
  const entry=history.state?.zosAccountEntry;
  if(loginAuthenticated()&&['landing','onboarding','command'].includes(entry)&&onboardingMode!==entry)onboardingShow(entry);
 }
}
// Register metadata in both operating models, without adding a second Workspace entry.
pages[ACCOUNT_HISTORY_ROUTE]=accountHistoryPage;
for(const nav of [NAV,BASE_NAV,V2_NAV])if(!nav.some(item=>item[0]===ACCOUNT_HISTORY_ROUTE))nav.push([ACCOUNT_HISTORY_ROUTE,'Activity history','file']);
const accountHistoryUnderlyingRender=render;
render=function(...args){
 const active=accountHistoryRouteActive(),session=active?accountHistorySessionKey():'',entering=active&&session!==accountHistoryActiveSession;
 if(!active&&accountHistoryActiveSession)accountHistoryReset();
 if(entering){closeModal();accountHistoryReset();accountHistoryActiveSession=session;accountHistoryView.loading=true}
 const result=accountHistoryUnderlyingRender(...args);
 if(entering)accountHistoryLoad();
 return result;
};
const accountHistoryUnderlyingOnboardingShow=onboardingShow;
onboardingShow=function(mode){
 if(loginAuthenticated()&&mode!=='command'&&['landing','onboarding'].includes(mode)&&location.hash==='#'+ACCOUNT_HISTORY_ROUTE){
  const target=accountHistoryReturnTarget();accountHistoryReset();history.replaceState({...accountHistoryState(),zosAccountEntry:mode,zosAccountHistory:null},'','#'+target.page);navigate();
 }
 return accountHistoryUnderlyingOnboardingShow(mode);
};
document.addEventListener('click',event=>{
 if(event.target.closest('[data-account-history="open"]')){accountHistoryOpen();return}
 const button=event.target.closest('[data-account-kind],[data-account-action]');if(!button||button.disabled||!accountHistoryRouteActive())return;
 if(button.dataset.accountAction==='back'){accountHistoryBack();return}
 const view=accountHistoryView;
 if(['all','access','changes'].includes(button.dataset.accountKind)){view.kind=button.dataset.accountKind;view.cursor=null;view.previous=[];view.page=1}
 else if(button.dataset.accountAction==='next'&&view.nextCursor){view.previous.push(view.cursor);view.cursor=view.nextCursor;view.page++}
 else if(button.dataset.accountAction==='previous'&&view.previous.length){view.cursor=view.previous.pop();view.page--}
 else if(button.dataset.accountAction!=='refresh')return;
 accountHistoryLoad();
});
document.addEventListener('change',event=>{if(!accountHistoryRouteActive()||event.target.id!=='account-history-operations'||!['all','europe','latam'].includes(event.target.value))return;Object.assign(accountHistoryView,{operations:event.target.value,cursor:null,previous:[],page:1});accountHistoryLoad()});
document.addEventListener('zos:auth-changed',event=>{
 if(event.detail?.authenticated){accountHistoryHandleNavigation();return}
 accountHistoryReset();if(document.getElementById('account-history-page'))document.getElementById('main').replaceChildren();
});
window.addEventListener('popstate',accountHistoryHandleNavigation);
window.addEventListener('hashchange',accountHistoryHandleNavigation);
const accountProfileButton=document.getElementById('about-button');if(accountProfileButton){accountProfileButton.removeEventListener('click',showGuide);accountProfileButton.addEventListener('click',()=>accountHistoryOpen())}
if(location.hash==='#'+ACCOUNT_HISTORY_ROUTE){loginRequestedCommand=true;accountHistoryHandleNavigation();if(!loginAuthenticated())navigate()}
