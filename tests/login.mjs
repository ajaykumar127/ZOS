import { JSDOM } from 'jsdom';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const root = new URL('../', import.meta.url);
const key = 'zos-demo-session-v2';
const metaKey = 'zos-demo-session-meta-v2';
const files = ['app.js','model-platform.js','v2-runtime.js','agent-memory.js','operations.js','compliance-engine.js','compliance.js','architecture.js','memory-storage.js','onboarding.js','login.js'];
const source = files.map(file => readFileSync(new URL('dist/' + file, root), 'utf8')).join('\n');
const html = readFileSync(new URL('dist/index.html', root), 'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
const hooks = `window.__loginTest = {
 snapshot: () => structuredClone(state),
 draft: () => structuredClone(onboardingDraft()),
 authenticated: () => loginAuthenticated(),
 directCommand: () => onboardingShow('command'),
 rerenderOnboarding: () => onboardingRender(),
 renderOS: () => render(),
 logout: () => loginLogout(),
 actor: () => structuredClone(loginActor()),
 sessionId: () => loginAuditSessionId()
};`;
let dom, w, d, sessionRef, passed = 0;
const failures = [];
function setup({saved=null,onboarding=null,session=null,sessionMetadata=null,legacySession=null,localSession=null,bundle=false,url='https://prototype.invalid/preview.html',storageFailure=null}={}) {
  dom?.window.close();
  const markup=bundle?readFileSync(new URL('preview.html',root),'utf8'):html;
  dom=new JSDOM(markup,{url,runScripts:'outside-only'});w=dom.window;d=w.document;
  w.structuredClone=structuredClone;w.scrollTo=()=>{};
  w.URL.createObjectURL=()=> 'blob:test';w.URL.revokeObjectURL=()=>{};
  w.requestAnimationFrame=fn=>{fn(0);return 1};w.cancelAnimationFrame=()=>{};
  w.addEventListener('error',event=>failures.push(event.error?.stack||event.message));
  if(saved)w.localStorage.setItem('zvoove-aos-v1',JSON.stringify(saved));
  if(onboarding)w.localStorage.setItem('zos-onboarding-v1',onboarding);
  if(localSession!==null)w.localStorage.setItem(key,localSession);
  sessionRef=w.sessionStorage;if(session!==null)sessionRef.setItem(key,session);if(sessionMetadata!==null)sessionRef.setItem(metaKey,sessionMetadata);if(legacySession!==null)sessionRef.setItem('zos-demo-session-v1',legacySession);
  if(storageFailure==='read')Object.defineProperty(w,'sessionStorage',{configurable:true,get(){throw new w.DOMException('Session access unavailable','SecurityError')}});
  if(storageFailure==='write') {
    const original=w.Storage.prototype.setItem;
    w.Storage.prototype.setItem=function(name,value){if(this===sessionRef&&name===key)throw new w.DOMException('Session write unavailable','QuotaExceededError');return original.call(this,name,value)};
  }
  if(storageFailure==='remove') {
    const original=w.Storage.prototype.removeItem;
    w.Storage.prototype.removeItem=function(name){if(this===sessionRef&&name===key)throw new w.DOMException('Session removal unavailable','SecurityError');return original.call(this,name)};
  }
  const js=bundle?[...d.querySelectorAll('script')].map(s=>s.textContent).join('\n'):source;
  w.eval(js+hooks);
}
const select=selector=>{const element=d.querySelector(selector);assert(element,'Missing '+selector);return element};
const click=selector=>select(selector).click();
const text=selector=>select(selector).textContent;
const snapshot=()=>w.__loginTest.snapshot();
function field(name,value){const input=select(name);input.value=value;input.dispatchEvent(new w.Event('input',{bubbles:true}))}
function submit(username='ajaykumar',password='Admin01!') {
  field('#login-username',username);field('#login-password',password);
  select('#login-form').dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));
}
function action(name){click(`[data-onboarding-action="${name}"]`)}
function logout(){const button=[...d.querySelectorAll('[data-login-action="logout"]')].find(el=>!el.closest('[hidden]'));assert(button,'Missing visible sign out');button.click()}
function nav(page){w.location.hash=page;w.dispatchEvent(new w.HashChangeEvent('hashchange'))}
function editDraft(name,value){const input=select(`[data-onboarding-field="${name}"]`);input.value=value;input.dispatchEvent(new w.Event('change',{bubbles:true}))}
function protectedHidden(){for(const selector of ['#onboarding-root','.sidebar','.app-shell']){const el=select(selector);assert.equal(el.hidden,true,selector+' must be hidden');assert.equal(!!el.inert,true,selector+' must be inert')}}
function signedOut(){assert.equal(d.body.dataset.auth,'signed-out');assert.equal(w.__loginTest.authenticated(),false);assert.equal(select('#login-root').hidden,false);protectedHidden()}
function check(name,fn){if(process.env.CHECK_MATCH&&!name.includes(process.env.CHECK_MATCH))return;try{fn();passed++;console.log('PASS '+name)}catch(error){failures.push(name+': '+error.stack);console.log('FAIL '+name+' — '+error.message)}}
function storedValues(){return [...Object.keys(w.localStorage).map(k=>w.localStorage.getItem(k)),...Object.keys(sessionRef).map(k=>sessionRef.getItem(k))].join('\n')}

check('Fresh visits show login before onboarding and hide every protected surface',()=>{
  setup();signedOut();
  assert.equal(select('#login-username').value,'ajaykumar');assert.equal(select('#login-username').readOnly,false);assert.equal(select('#login-password').value,'');
  assert.equal(select('#login-password').type,'password');
  assert(select('#login-username').labels.length>0);assert(select('#login-password').labels.length>0);
  assert.equal(select('#login-error').getAttribute('role'),'alert');
  assert.equal(sessionRef.getItem(key),null);
});

check('Invalid or differently cased credentials remain signed out with feedback',()=>{
  for(const [username,password] of [['',''],['Admin','Admin'],['Ajay Kumar','Admin01!'],['AjayKumar','Admin01!'],['ajaykumar','admin01!'],['ajaykumar','Wrong-password-value'],[' ajaykumar','Admin01!'],['ajaykumar','Admin01! ']]) {
    setup();submit(username,password);signedOut();
    assert(text('#login-error').trim().length>0);assert.equal(sessionRef.getItem(key),null);
    assert.equal(select('#login-username').value,username);assert.equal(select('#login-password').value,'');
    assert(!storedValues().includes('Wrong-password-value'));
  }
});

check('Exact demo credentials open the welcome screen without persisting credentials',()=>{
  setup();submit();assert.equal(w.__loginTest.authenticated(),true);
  assert.equal(d.body.dataset.auth,'signed-in');assert.equal(d.body.dataset.entry,'landing');
  assert.equal(select('#login-root').hidden,true);assert.equal(!!select('#login-root').inert,true);
  assert.equal(select('#onboarding-root').hidden,false);assert.equal(!!select('#onboarding-root').inert,false);
  assert(select('[data-onboarding-action="start"]'));assert(select('[data-onboarding-action="command"]'));
  assert.equal(sessionRef.getItem(key),'1');assert.equal(w.localStorage.getItem(key),null);
  assert.equal(select('#login-username').value,'');assert.equal(select('#login-password').value,'');
  assert(!storedValues().includes('Admin01!'));
});

check('Password visibility changes only the input display and preserves typed values',()=>{
  setup();field('#login-username','ajaykumar');field('#login-password','Test-secret-123');
  click('[data-login-action="toggle-password"]');assert.equal(select('#login-password').type,'text');
  assert.equal(select('[data-login-action="toggle-password"]').getAttribute('aria-pressed'),'true');
  assert.equal(select('#login-password').value,'Test-secret-123');assert.equal(select('#login-username').value,'ajaykumar');
  click('[data-login-action="toggle-password"]');assert.equal(select('#login-password').type,'password');
  assert.equal(select('[data-login-action="toggle-password"]').getAttribute('aria-pressed'),'false');
  assert(!storedValues().includes('Test-secret-123'));signedOut();
});

check('Command deep links are held until login and honor the requested page afterward',()=>{
  setup({url:'https://prototype.invalid/preview.html?entry=command#architecture'});signedOut();
  submit();assert.equal(d.body.dataset.entry,'command');assert.equal(select('.app-shell').hidden,false);
  assert.equal(w.location.hash,'#architecture');assert.equal(select('[aria-current="page"]').getAttribute('href'),'#architecture');
  assert(select('[data-experience="v1"]'));assert(select('[data-experience="v2"]'));
  logout();signedOut();submit();assert.equal(d.body.dataset.entry,'landing');
});

check('Hash and onboarding callbacks cannot reveal command screens without a session',()=>{
  setup();w.__loginTest.directCommand();signedOut();
  nav('fleet');signedOut();w.__loginTest.rerenderOnboarding();signedOut();
  w.__loginTest.renderOS();signedOut();
});

check('Signing out from welcome clears the session and retains business state',()=>{
  setup();submit();const before=snapshot();logout();signedOut();
  assert.equal(sessionRef.getItem(key),null);assert.deepEqual(snapshot(),before);
  assert.equal(select('#login-username').value,'ajaykumar');assert.equal(select('#login-password').value,'');
});

check('Signing out from the wizard preserves its scoped draft and restores welcome after login',()=>{
  setup();submit();action('start');editDraft('organization','Tenant Alpha');editDraft('owner','Operations owner');
  const before=snapshot(),draftBefore=w.__loginTest.draft(),saved=w.localStorage.getItem('zos-onboarding-v1');
  logout();signedOut();assert.deepEqual(snapshot(),before);assert.equal(w.localStorage.getItem('zos-onboarding-v1'),saved);
  submit();assert.equal(d.body.dataset.entry,'landing');action('start');assert.deepEqual(w.__loginTest.draft(),draftBefore);
});

check('Signing out from a command modal closes the overlay and prevents hidden-screen focus',()=>{
  setup();submit();action('command');click('#help-button');
  assert(!select('#overlay').classList.contains('hidden'));
  const before=snapshot();w.__loginTest.logout();signedOut();
  assert(select('#overlay').classList.contains('hidden'));assert(!d.querySelector('#overlay .modal'));
  assert.deepEqual(snapshot(),before);assert(select('#login-root').contains(d.activeElement));
});

check('An existing per-tab session survives reload while a new tab starts signed out',()=>{
  setup();submit();const saved=snapshot(),session=sessionRef.getItem(key),sessionMetadata=sessionRef.getItem(metaKey),sessionId=w.__loginTest.sessionId();
  setup({saved,session,sessionMetadata,bundle:true});assert.equal(w.__loginTest.sessionId(),sessionId);assert.equal(w.__loginTest.authenticated(),true);
  assert.equal(d.body.dataset.entry,'landing');assert.equal(select('#login-root').hidden,true);
  setup({saved,bundle:true});signedOut();
});

check('Local storage and malformed session markers do not authenticate a visit',()=>{
  setup({localSession:'1'});signedOut();setup({legacySession:'1'});signedOut();
  for(const session of ['true','Admin','0','{"authenticated":true}']){setup({session});signedOut()}
});

check('Unavailable session reads fail closed without exposing stored workspace data',()=>{
  setup({session:'1',storageFailure:'read',url:'https://prototype.invalid/preview.html?entry=command#fleet'});signedOut();
  submit();signedOut();assert(text('#login-error').trim().length>0);
});

check('Failed session writes keep valid credentials on the login screen',()=>{
  setup({storageFailure:'write'});submit();signedOut();
  assert.equal(sessionRef.getItem(key),null);assert(/storage|session|browser|access/i.test(text('#login-error')));
});

check('Sign out remains closed when session removal fails',()=>{
  setup({session:'1',storageFailure:'remove'});assert.equal(w.__loginTest.authenticated(),true);
  w.__loginTest.logout();signedOut();w.__loginTest.directCommand();signedOut();
});

check('Standalone preview includes a working login gate and both authenticated paths',()=>{
  setup({bundle:true,url:'https://prototype.invalid/preview.html#memory'});signedOut();submit();
  action('start');assert.equal(d.body.dataset.entry,'onboarding');assert.equal(select('#onboarding-root').hidden,false);
  action('home');action('command');assert.equal(d.body.dataset.entry,'command');
  assert.equal(w.location.hash,'#memory');assert(select('[data-memory-tab="storage"]'));
  logout();signedOut();
});


check('The command panel identifies the signed-in actor and exposes Log off',()=>{
  setup();submit();action('command');
  assert.equal(select('#about-button strong').textContent,'Ajay Kumar');assert.equal(select('#about-button').tagName,'BUTTON');assert(select('#about-button').getAttribute('aria-label').includes('activity history'));assert(!d.querySelector('#login-identity'));assert(!d.querySelector('.topbar-right [data-account-history]'));
  assert.equal(select('#login-logout-command').textContent,'Log off');
  assert.equal(w.__loginTest.actor().name,'Ajay Kumar');assert.equal(w.__loginTest.actor().type,'demo-user');
  const sessionId=w.__loginTest.sessionId();assert(sessionId);w.__loginTest.renderOS();assert.equal(w.__loginTest.sessionId(),sessionId);
  click('#login-logout-command');signedOut();assert.equal(w.__loginTest.actor().type,'anonymous');assert.equal(w.__loginTest.sessionId(),null);
  assert.equal(sessionRef.getItem(metaKey),null);
});

check('Actor metadata contains only the configured demo identity and renews after logoff',()=>{
  setup();submit();const first=w.__loginTest.sessionId(),meta=JSON.parse(sessionRef.getItem(metaKey));
  assert.deepEqual(Object.keys(meta).sort(),['id','name','startedAt','userId']);assert.equal(meta.name,'Ajay Kumar');
  assert.equal(meta.id,first);assert(Number.isFinite(Date.parse(meta.startedAt)));assert(!JSON.stringify(meta).includes('Admin01!'));
  logout();submit();assert.notEqual(w.__loginTest.sessionId(),first);
});

check('Access audit hooks capture verified actors and never capture submitted credentials',()=>{
  setup();w.eval(`window.__accessEvents=[];window.auditReady=true;window.auditRecord=record=>window.__accessEvents.push(structuredClone(record));`);
  submit('Unknown-person-label','Wrong-password-value');assert.equal(w.__accessEvents.length,1);
  assert.equal(w.__accessEvents[0].action,'access.login');assert.equal(w.__accessEvents[0].outcome,'blocked');assert.equal(w.__accessEvents[0].actor.type,'anonymous');
  submit();const sessionId=w.__loginTest.sessionId();assert.equal(w.__accessEvents[1].actor.name,'Ajay Kumar');assert.equal(w.__accessEvents[1].sessionId,sessionId);
  logout();const end=w.__accessEvents.at(-1);assert.equal(end.action,'access.logoff');assert.equal(end.actor.name,'Ajay Kumar');assert.equal(end.sessionId,sessionId);assert.equal(end.scope.operations,'global');
  const payload=JSON.stringify(w.__accessEvents);for(const excluded of ['Unknown-person-label','Wrong-password-value','Admin01!'])assert(!payload.includes(excluded));
});

dom?.window.close();console.log(JSON.stringify({passed,failures},null,2));process.exitCode=failures.length?1:0;
