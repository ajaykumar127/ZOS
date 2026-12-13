'use strict';
// File preview uses demo access. Served mode validates an HttpOnly server session.
const LOGIN_DEFAULT_USERNAME='ajaykumar';
const LOGIN_SESSION_KEY='zos-demo-session-v2';
const LOGIN_SESSION_META_KEY='zos-demo-session-meta-v2';
const LOGIN_SERVER_LOGOUT_PENDING_KEY='zos-server-logout-pending';
const LOGIN_DEMO_IDENTITY=Object.freeze({id:'demo-ajay-kumar',name:'Ajay Kumar',type:'demo-user'});
let loginError='',loginUsername=LOGIN_DEFAULT_USERNAME,loginRevoked=false,loginSessionMetadata=null;
let loginServerChecked=false,loginServerIdentity=null,loginServerMetadata=null,loginServerBusy=false,loginServerSerial=0,loginServerTimer=null,loginServerLogoutPending=false;
let loginRequestedCommand=new URLSearchParams(location.search).get('entry')==='command';
function loginServerMode(){return window.ZOS_SERVER?.enabled===true}
function loginServerReady(){return loginServerChecked}
function loginServerSession(){return loginServerMetadata?{...loginServerMetadata}:null}
function loginAuthenticated(){if(loginRevoked)return false;if(loginServerMode())return !!(loginServerChecked&&loginServerIdentity&&loginServerMetadata&&!loginServerLogoutPending&&Date.parse(loginServerMetadata.expiresAt)>Date.now());try{return sessionStorage.getItem(LOGIN_SESSION_KEY)==='1'}catch{return false}}
function loginNewSession(){return {id:typeof crypto.randomUUID==='function'?crypto.randomUUID():'demo-session-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2),userId:LOGIN_DEMO_IDENTITY.id,name:LOGIN_DEMO_IDENTITY.name,startedAt:new Date().toISOString()}}
function loginEnsureSession(){
 if(!loginAuthenticated())return null;
 if(loginServerMode())return {...loginServerMetadata};
 if(loginSessionMetadata)return loginSessionMetadata;
 try{let meta;try{meta=JSON.parse(sessionStorage.getItem(LOGIN_SESSION_META_KEY))}catch{}
  if(!meta||typeof meta.id!=='string'||!meta.id||meta.userId!==LOGIN_DEMO_IDENTITY.id||meta.name!==LOGIN_DEMO_IDENTITY.name||!Number.isFinite(Date.parse(meta.startedAt))){meta=loginNewSession();sessionStorage.setItem(LOGIN_SESSION_META_KEY,JSON.stringify(meta));if(JSON.parse(sessionStorage.getItem(LOGIN_SESSION_META_KEY))?.id!==meta.id)return null}
  loginSessionMetadata={id:meta.id,userId:LOGIN_DEMO_IDENTITY.id,name:LOGIN_DEMO_IDENTITY.name,startedAt:meta.startedAt};return loginSessionMetadata;
 }catch{return null}
}
function loginActor(){return loginAuthenticated()?{...(loginServerMode()?loginServerIdentity:LOGIN_DEMO_IDENTITY)}:{id:'anonymous',name:'Unauthenticated visitor',type:'anonymous'}}
function loginAuditSessionId(){return loginEnsureSession()?.id||null}
function loginAudit(action,outcome,enforcement,reason,actor,sessionId,changes=[],subjectAccount=null){if(typeof auditReady!=='undefined'&&auditReady&&typeof auditRecord==='function')auditRecord({action,target:'Demo access session',actor,sessionId,scope:{operations:'global',tenant:null,experience:null},outcome,enforcement,reason,changes,subjectAccount})}
function loginSubmit(username,password){
 if(loginServerMode())return loginServerSubmit(username,password);
 loginUsername=typeof username==='string'?username:'';
 if(username!=='ajaykumar'||password!=='Admin01!'){loginError='The username or password is incorrect. Please try again.';loginAudit('access.login','blocked','Access denied','The submitted demo credentials did not match.',{id:'anonymous',name:'Unauthenticated visitor',type:'anonymous'},null,[],username===LOGIN_DEFAULT_USERNAME?{id:LOGIN_DEMO_IDENTITY.id,name:LOGIN_DEMO_IDENTITY.name}:null);loginRender();document.getElementById('login-password')?.focus();return false}
 const meta=loginNewSession();
 try{sessionStorage.setItem(LOGIN_SESSION_META_KEY,JSON.stringify(meta));sessionStorage.setItem(LOGIN_SESSION_KEY,'1');if(sessionStorage.getItem(LOGIN_SESSION_KEY)!=='1'||JSON.parse(sessionStorage.getItem(LOGIN_SESSION_META_KEY))?.id!==meta.id)throw new Error('Session unavailable')}catch{try{sessionStorage.removeItem(LOGIN_SESSION_KEY);sessionStorage.removeItem(LOGIN_SESSION_META_KEY)}catch{}loginError='Local session storage is unavailable. Enable session storage for this prototype, then try again.';loginRevoked=true;loginSessionMetadata=null;loginAudit('access.login','blocked','Access denied','A demo session could not be persisted.',{id:'anonymous',name:'Unauthenticated visitor',type:'anonymous'},null);loginRender();return false}
 loginSessionMetadata=meta;loginRevoked=false;loginError='';loginUsername='';for(const input of document.querySelectorAll('#login-form input'))input.value='';loginAudit('access.login','applied','Demo session established','The configured demo identity signed in.',loginActor(),meta.id,[{path:'session.active',before:false,after:true}]);const target=loginRequestedCommand?'command':'landing';loginRequestedCommand=false;onboardingShow(target);loginRender();loginAuthChanged();return true;
}
function loginLogout(){
 if(loginServerMode())return loginServerLogout();
 const wasAuthenticated=loginAuthenticated(),actor=loginActor(),sessionId=loginAuditSessionId();
 loginRevoked=true;loginRequestedCommand=false;loginError='';loginUsername=LOGIN_DEFAULT_USERNAME;loginSessionMetadata=null;let cleared=true;
 try{sessionStorage.removeItem(LOGIN_SESSION_KEY);if(sessionStorage.getItem(LOGIN_SESSION_KEY)==='1')throw new Error('Session remains')}catch{try{sessionStorage.setItem(LOGIN_SESSION_KEY,'0');if(sessionStorage.getItem(LOGIN_SESSION_KEY)==='1')throw new Error('Session remains')}catch{cleared=false;loginError='This tab is logged off, but its local session could not be cleared. Close the tab to end demo access.'}}
 try{sessionStorage.removeItem(LOGIN_SESSION_META_KEY)}catch{cleared=false;loginError='This tab is logged off, but local session cleanup is incomplete. Close the tab to end demo access.'}
 if(wasAuthenticated)loginAudit('access.logoff',cleared?'applied':'pending',cleared?'Demo session ended':'Tab access revoked; stored session cleanup pending',cleared?'The signed-in user logged off.':'The tab is closed to workspace access; browser storage cleanup could not be confirmed.',actor,sessionId,[{path:'session.active',before:true,after:false}]);
 closeModal();loginUnderlyingOnboardingShow('landing');loginRender();loginAuthChanged();document.getElementById('login-username')?.focus();
}
function loginAuthChanged(){document.dispatchEvent(new CustomEvent('zos:auth-changed',{detail:{authenticated:loginAuthenticated(),logoutPending:loginServerLogoutPending,user:loginAuthenticated()?loginActor():null,session:loginAuthenticated()?loginServerMode()?loginServerSession():loginEnsureSession():null}}))}
function loginServerAccept(response){
 const user=response?.user,session=response?.session;
 if(!user||typeof user.id!=='string'||!user.id||typeof user.name!=='string'||!user.name||!session||typeof session.id!=='string'||!session.id||!Number.isFinite(Date.parse(session.startedAt))||!Number.isFinite(Date.parse(session.expiresAt))||Date.parse(session.expiresAt)<=Date.now())throw new Error('The local service returned an invalid session.');
 loginServerIdentity={id:user.id,name:user.name,type:typeof user.type==='string'?user.type:'local-user'};
 loginServerMetadata={id:session.id,userId:user.id,name:user.name,startedAt:session.startedAt,expiresAt:session.expiresAt};loginServerChecked=true;loginRevoked=false;
 clearTimeout(loginServerTimer);loginServerTimer=setTimeout(()=>loginServerExpire(),Math.min(2147483647,Math.max(1,Date.parse(session.expiresAt)-Date.now()+10)));
}
function loginServerClear(){clearTimeout(loginServerTimer);loginServerIdentity=null;loginServerMetadata=null;loginSessionMetadata=null;loginServerChecked=true;loginRevoked=true}
function loginServerExpire(){if(!loginServerMode())return;loginServerSerial++;loginServerBusy=false;loginServerLogoutPending=false;try{sessionStorage.removeItem(LOGIN_SERVER_LOGOUT_PENDING_KEY)}catch{}loginServerClear();loginUsername=LOGIN_DEFAULT_USERNAME;loginError='Your local server session has ended. Sign in again to continue.';closeModal();loginRender();loginAuthChanged()}
async function loginCheckServer(){
 if(!loginServerMode())return false;
 const request=++loginServerSerial;loginServerBusy=true;loginRender();
 try{
  if(!window.zosAuditClient?.session)throw new Error('The local audit service is unavailable. Start the server and refresh.');
  try{loginServerLogoutPending=sessionStorage.getItem(LOGIN_SERVER_LOGOUT_PENDING_KEY)==='1'}catch{}
  if(loginServerLogoutPending){await window.zosAuditClient.logout();loginServerLogoutPending=false;try{sessionStorage.removeItem(LOGIN_SERVER_LOGOUT_PENDING_KEY)}catch{}}
  const result=await window.zosAuditClient.session();if(request!==loginServerSerial)return false;
  loginServerChecked=true;loginError='';if(result?.authenticated)loginServerAccept(result);else loginServerClear();
 }catch{if(request!==loginServerSerial)return false;loginServerClear();loginError=loginServerLogoutPending?'Server logoff is still unconfirmed. Retry logoff before signing in again.':'Cannot verify your local server session. Check the running server, then try again.'}
 finally{if(request===loginServerSerial){loginServerBusy=false;loginRender();loginAuthChanged()}}
 return loginAuthenticated();
}
async function loginServerSubmit(username,password){
 if(loginServerBusy||loginServerLogoutPending)return false;
 const request=++loginServerSerial;loginServerBusy=true;loginUsername=typeof username==='string'?username:'';loginError='';
 for(const input of document.querySelectorAll('#login-password'))input.value='';loginRender();
 try{
  if(!window.zosAuditClient?.login)throw new Error('The local audit service is unavailable.');
  const result=await window.zosAuditClient.login(username,password);if(request!==loginServerSerial)return false;
  loginServerAccept(result);loginUsername='';loginError='';for(const input of document.querySelectorAll('#login-form input'))input.value='';
  const target=loginRequestedCommand?'command':'landing';loginRequestedCommand=false;onboardingShow(target);loginAuthChanged();return true;
 }catch(error){if(request!==loginServerSerial)return false;loginServerClear();loginError=error?.status===401?'The username or password is incorrect. Please try again.':'Sign-in could not be completed. Check your credentials and the local server, then try again.';return false}
 finally{password='';if(request===loginServerSerial){loginServerBusy=false;loginRender();if(!loginAuthenticated())document.getElementById('login-password')?.focus()}}
}
async function loginServerLogout(){
 if(!loginServerMode())return false;
 const request=++loginServerSerial;loginServerBusy=true;loginServerLogoutPending=true;
 try{sessionStorage.setItem(LOGIN_SERVER_LOGOUT_PENDING_KEY,'1')}catch{}
 loginServerClear();loginRequestedCommand=false;loginError='';loginUsername=LOGIN_DEFAULT_USERNAME;closeModal();loginUnderlyingOnboardingShow('landing');loginRender();loginAuthChanged();
 try{if(!window.zosAuditClient?.logout)throw new Error('Service unavailable');await window.zosAuditClient.logout();if(request!==loginServerSerial)return false;loginServerLogoutPending=false;try{sessionStorage.removeItem(LOGIN_SERVER_LOGOUT_PENDING_KEY)}catch{}return true}
 catch{if(request===loginServerSerial)loginError='This tab is locked, but server logoff could not be confirmed. Retry logoff when the local server is available.';return false}
 finally{if(request===loginServerSerial){loginServerBusy=false;loginRender();document.getElementById('login-username')?.focus()}}
}
function loginMarkup(){return `<main class="login-layout" aria-labelledby="login-title"><section class="login-story"><div class="login-brand">zvoove<sup>®</sup></div><div class="login-story-copy"><span class="eyebrow">AGENTIC OPERATING SYSTEM</span><h2>Intelligent work.<br>Human direction.</h2><p>One place to connect your systems,<br>govern your agents and shape what comes next.</p><figure class="login-story-visual"><div class="login-orbit" aria-hidden="true"><div class="login-orbit-ring ring-one"></div><div class="login-orbit-ring ring-two"></div><span class="login-orbit-core">z</span><span class="login-orbit-node node-a">${icon('branch')}</span><span class="login-orbit-node node-b">${icon('shield')}</span><span class="login-orbit-node node-c">${icon('agents')}</span></div><figcaption class="login-story-principles"><span>Connected systems</span><span>Governed agents</span><span>Shared intelligence</span></figcaption></figure></div><span class="login-story-footer">Built around people. Governed by design.</span></section><section class="login-form-side"><div class="login-form-wrap"><span class="login-demo-label"><span class="status-dot blue"></span>${loginServerMode()?' LOCAL AUDIT WORKSPACE':' DEMO WORKSPACE'}</span><h1 id="login-title">Welcome to your<br>Agentic Operating System.</h1><p class="login-intro">Sign in to get started or manage your deployed agents.</p><form id="login-form" novalidate><label for="login-username">Username</label><input id="login-username" name="username" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="Enter your username" value="${esc(loginUsername)}" required><label for="login-password">Password</label><div class="login-password-wrap"><input id="login-password" name="password" type="password" autocomplete="current-password" placeholder="Enter your password" required><button type="button" data-login-action="toggle-password" aria-label="Show password" aria-pressed="false">Show</button></div><div id="login-error" role="alert">${loginError?`<p>${esc(loginError)}</p>`:''}</div><button id="login-submit" class="button primary" type="submit" ${loginServerMode()&&(loginServerBusy||loginServerLogoutPending)?'disabled':''}>${loginServerMode()&&loginServerBusy?'Checking session…':'Sign in'} ${icon('arrow')}</button>${loginServerMode()&&loginServerLogoutPending?'<button type="button" class="button login-retry-logout" data-login-action="retry-server-logout">Retry server logoff</button>':''}</form><p class="login-credential-hint">${loginServerMode()?'Local account · server session':'Use your demo workspace credentials.'}</p><div class="login-boundary">${icon('info')}<p><strong>${loginServerMode()?'SQLite audit · local server':'Demo access · local prototype'}</strong><span>${loginServerMode()?'Sign-in is verified by the local service. The ERP and agent operations remain simulations.':'This sign-in demonstrates the experience. Production identity and access controls are not connected.'}</span></p></div></div><div class="login-form-footer">ERP intelligence. Deliberately governed.</div></section></main>`}
function loginCommandControls(holder){
 const content=(button,key,markup,label)=>{if(!button)return;if(button.dataset.commandControl!==key){button.innerHTML=markup;button.dataset.commandControl=key}button.setAttribute('aria-label',label);button.title=label};
 content(holder.querySelector('#onboarding-return'),'setup',icon('sliders')+'<span>Setup</span>','Open setup and onboarding');
 content(holder.querySelector('#help-button'),'guide',icon('info')+'<span>Guide</span>','Open quick walkthrough');
 content(holder.querySelector('[data-login-action="logout"]'),'logout','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M9 5H4v14h5M14 8l4 4-4 4M8 12h10"/></svg><span>Log off</span>','Log off');
 const status=holder.querySelector('.demo-pill'),breadcrumb=holder.closest('.topbar')?.querySelector('.breadcrumb');
 if(status&&breadcrumb){status.className='command-environment';status.setAttribute('aria-label','Environment: Sandbox');breadcrumb.append(status)}
}
// Header controls share one compact group, retaining each existing button and its listeners.
function loginHeaderSession(holder){
 const command=holder.matches('.topbar-right');
 let controls=command?holder:holder.querySelector(':scope > .header-controls');
 if(!controls){controls=document.createElement('div');controls.className='header-controls';holder.append(controls)}
 controls.classList.add('header-controls');
 let context=controls.querySelector(':scope > .header-context-actions');
 if(!context){context=document.createElement('div');context.className='header-context-actions';controls.prepend(context)}
 const contextSelector=command?':scope > .demo-pill,:scope > #onboarding-return,:scope > #help-button':':scope > .pill,:scope > .button';
 for(const item of holder.querySelectorAll(contextSelector))if(item.parentElement!==context)context.append(item);
 let session=controls.querySelector(':scope > .header-session-actions');
 if(!session){session=document.createElement('div');session.className='header-session-actions';session.setAttribute('role','group');session.setAttribute('aria-label','Account and appearance');controls.append(session)}
 const theme=holder.querySelector('[data-theme-toggle]');if(theme&&theme.parentElement!==session)session.prepend(theme);
 if(command){holder.querySelector('#login-identity')?.remove();holder.querySelector(':scope > .avatar')?.remove();loginCommandControls(holder)}
 return session;
}
function loginRender(){
 let root=document.getElementById('login-root');if(!root){root=document.createElement('div');root.id='login-root';document.body.append(root)}
 let signedIn=loginAuthenticated();if(signedIn&&!loginEnsureSession()){loginRevoked=true;loginError='Local session metadata is unavailable. Sign in again after enabling session storage.';signedIn=false}document.body.dataset.auth=signedIn?'signed-in':'signed-out';root.hidden=signedIn;root.inert=signedIn;
 if(!signedIn){root.innerHTML=loginMarkup();for(const el of document.querySelectorAll('.sidebar,.app-shell,#onboarding-root')){el.hidden=true;el.inert=true}return}
 const actor=loginActor();
 document.querySelector('.topbar-right #login-identity')?.remove();
 for(const [selector,id] of [['.ob-welcome-header','login-identity-welcome'],['.ob-wizard-top','login-identity-wizard']]){const holder=document.querySelector(selector);if(!holder)continue;const session=loginHeaderSession(holder);let identity=document.getElementById(id);if(identity&&identity.tagName!=='BUTTON'){identity.remove();identity=null}if(!identity){identity=document.createElement('button');identity.id=id;identity.type='button';identity.className='login-identity-button';identity.dataset.accountHistory='open'}if(identity.parentElement!==session)session.append(identity);identity.textContent=actor.name;identity.setAttribute('aria-label','View '+actor.name+' activity history')}
 const profile=document.getElementById('about-button');if(profile){profile.querySelector('strong').textContent=actor.name;profile.querySelector('small').textContent='View my activity';profile.setAttribute('aria-label','View '+actor.name+' activity history')}

 // Restore accessibility after the signed-out gate; the entry controller owns the mode.
 const command=document.body.dataset.entry==='command';for(const el of document.querySelectorAll('.sidebar,.app-shell')){el.hidden=!command;el.inert=!command}const onboarding=document.getElementById('onboarding-root');if(onboarding){onboarding.hidden=command;onboarding.inert=command}
 for(const [selector,id] of [['.ob-welcome-header','welcome'],['.ob-wizard-top','wizard'],['.topbar-right','command']]){const holder=document.querySelector(selector);if(!holder)continue;const session=loginHeaderSession(holder);let button=holder.querySelector('[data-login-action="logout"]');if(!button){button=document.createElement('button');button.id='login-logout-'+id;button.type='button';button.className='button small login-logout';button.dataset.loginAction='logout';button.textContent='Log off'}if(button.parentElement!==session)session.append(button);if(selector==='.topbar-right')loginCommandControls(holder)}
}
const loginUnderlyingOnboardingRender=onboardingRender;
onboardingRender=function(...args){const result=loginUnderlyingOnboardingRender(...args);loginRender();return result};
const loginUnderlyingOnboardingShow=onboardingShow;
onboardingShow=function(mode){if(!loginAuthenticated()){loginRender();return false}return loginUnderlyingOnboardingShow(mode)};
document.addEventListener('submit',event=>{if(event.target.id!=='login-form')return;event.preventDefault();const username=document.getElementById('login-username').value,password=document.getElementById('login-password').value;loginSubmit(username,password)});
document.addEventListener('click',event=>{const action=event.target.closest('[data-login-action]')?.dataset.loginAction;if(action==='logout'||action==='retry-server-logout'){loginLogout();return}if(action==='toggle-password'){const input=document.getElementById('login-password');if(!input)return;const shown=input.type==='password';input.type=shown?'text':'password';const button=event.target.closest('button');button.textContent=shown?'Hide':'Show';button.setAttribute('aria-label',shown?'Hide password':'Show password');button.setAttribute('aria-pressed',String(shown));input.focus()}});
document.addEventListener('zos:client-ready',()=>{if(loginServerMode()&&!loginServerChecked)loginCheckServer()});
document.addEventListener('zos:session-expired',()=>loginServerExpire());
loginRender();
if(loginServerMode())loginCheckServer();
