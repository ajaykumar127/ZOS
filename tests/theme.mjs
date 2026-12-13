import {JSDOM} from 'jsdom';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

// These checks verify behavior and packaged assets; they do not measure browser layout or contrast.
const root=new URL('../',import.meta.url),key='zvoove-aos-theme';
const files=['app.js','model-platform.js','v2-runtime.js','agent-memory.js','operations.js','compliance-engine.js','compliance.js','architecture.js','memory-storage.js','onboarding.js','login.js','audit-trail.js','audit-ui.js','theme.js'];
const source=files.map(file=>readFileSync(new URL('dist/'+file,root),'utf8')).join('\n');
const html=readFileSync(new URL('dist/index.html',root),'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'');
const hooks=`window.__themeTest={
 snapshot:()=>structuredClone(state),draft:()=>structuredClone(onboardingDraft()),
 audit:()=>structuredClone(auditEntries('all')),flush:()=>auditFlush(),
 render:()=>render(),renderOnboarding:()=>onboardingRender(),renderLogin:()=>loginRender(),
 login:()=>loginSubmit('Ajay Kumar','Admin01!'),logout:()=>loginLogout(),
 current:()=>themeCurrent(),apply:value=>themeApply(value)
};`;
let dom,w,d,system,passed=0;
const failures=[];
function setup({preference=null,authenticated=false,systemDark=false,stored=null,bundle=false,storageFailure=false,url='https://prototype.invalid/preview.html'}={}){
 dom?.window.close();
 const markup=bundle?readFileSync(new URL('preview.html',root),'utf8'):html;
 dom=new JSDOM(markup,{url,runScripts:'outside-only'});w=dom.window;d=w.document;
 w.structuredClone=structuredClone;w.scrollTo=()=>{};w.URL.createObjectURL=()=> 'blob:theme-test';w.URL.revokeObjectURL=()=>{};
 w.requestAnimationFrame=fn=>{fn(0);return 1};w.cancelAnimationFrame=()=>{};
 w.addEventListener('error',event=>failures.push(event.error?.stack||event.message));
 let listener=null;system={matches:systemDark,addEventListener:(type,fn)=>{if(type==='change')listener=fn},change(value){this.matches=value;listener?.({matches:value})}};
 w.matchMedia=()=>system;
 if(stored)for(const [name,value]of Object.entries(stored))w.localStorage.setItem(name,value);
 if(preference!==null)w.localStorage.setItem(key,preference);
 if(authenticated)w.sessionStorage.setItem('zos-demo-session-v2','1');
 if(storageFailure){const get=w.Storage.prototype.getItem,set=w.Storage.prototype.setItem;
  w.Storage.prototype.getItem=function(name){if(name===key)throw new w.DOMException('Unavailable preference storage','SecurityError');return get.call(this,name)};
  w.Storage.prototype.setItem=function(name,value){if(name===key)throw new w.DOMException('Unavailable preference storage','SecurityError');return set.call(this,name,value)};
 }
 w.eval((bundle?[...d.querySelectorAll('script')].map(script=>script.textContent).join('\n'):source)+hooks);
}
const select=selector=>{const el=d.querySelector(selector);assert(el,'Missing '+selector);return el};
const snap=()=>w.__themeTest.snapshot(),audit=()=>w.__themeTest.audit();
const mode=()=>d.documentElement.dataset.theme;
const saved=()=>Object.fromEntries(Object.keys(w.localStorage).map(name=>[name,w.localStorage.getItem(name)]));
const toggle=placement=>select(`[data-theme-toggle][data-theme-placement="${placement}"]`);
async function settle(){await Promise.resolve();w.__themeTest.flush();await Promise.resolve()}
async function click(selector){select(selector).click();await settle()}
async function nav(page){w.location.hash=page;w.dispatchEvent(new w.HashChangeEvent('hashchange'));await settle()}
async function check(name,fn){if(process.env.CHECK_MATCH&&!name.includes(process.env.CHECK_MATCH))return;try{await fn();passed++;console.log('PASS '+name)}catch(error){failures.push(name+': '+error.stack);console.log('FAIL '+name+' — '+error.message)}}
function assertButton(placement){
 const button=toggle(placement),dark=mode()==='dark';assert.equal(button.type,'button');assert.equal(button.getAttribute('aria-pressed'),String(dark));
 assert.equal(button.getAttribute('aria-label'),`Switch to ${dark?'light':'dark'} theme`);assert(button.textContent.includes(dark?'Light mode':'Dark mode'));
 assert(!button.closest('[hidden]'),'Theme control must be on an exposed surface');
 assert.equal(d.querySelectorAll(`[data-theme-placement="${placement}"]`).length,1);return button;
}

await check('A fresh visit follows system appearance without inventing a saved preference',async()=>{
 for(const dark of [false,true]){setup({systemDark:dark});assert.equal(mode(),dark?'dark':'light');assert.equal(w.__themeTest.current(),mode());assert.equal(w.localStorage.getItem(key),null);assertButton('login');
  system.change(!dark);assert.equal(mode(),dark?'light':'dark');assert.equal(w.localStorage.getItem(key),null);
 }
});

await check('An explicit theme survives reload and takes precedence over system changes',async()=>{
 setup({systemDark:false});assertButton('login').click();await settle();assert.equal(mode(),'dark');assert.equal(w.localStorage.getItem(key),'dark');
 system.change(false);assert.equal(mode(),'dark');const stored=saved();setup({stored,systemDark:false});assert.equal(mode(),'dark');
 assertButton('login').click();await settle();assert.equal(mode(),'light');assert.equal(w.localStorage.getItem(key),'light');
});

await check('Invalid stored preferences and invalid API values cannot create an unsupported theme',async()=>{
 setup({preference:'unexpected-theme',systemDark:true});assert.equal(mode(),'dark');
 const before=mode();assert.equal(w.__themeTest.apply('unsupported'),before);assert.equal(mode(),before);
 setup({preference:'light',systemDark:true});assert.equal(mode(),'light');system.change(true);assert.equal(mode(),'light');
});

await check('Theme controls remain available through login welcome onboarding and command transitions',async()=>{
 setup({preference:'light'});assertButton('login').click();await settle();assert.equal(mode(),'dark');
 w.__themeTest.login();await settle();assert.equal(d.body.dataset.entry,'landing');assertButton('welcome').click();await settle();assert.equal(mode(),'light');
 await click('[data-onboarding-action="start"]');assert.equal(d.body.dataset.entry,'onboarding');assertButton('onboarding').click();await settle();assert.equal(mode(),'dark');
 await click('[data-onboarding-action="home"]');assertButton('welcome');await click('[data-onboarding-action="command"]');assertButton('command').click();await settle();assert.equal(mode(),'light');
 w.__themeTest.logout();await settle();assert.equal(d.body.dataset.auth,'signed-out');assertButton('login');assert.equal(mode(),'light');
});

await check('Switching appearance preserves unsent login values and does not submit credentials',async()=>{
 setup({preference:'light'});const username=select('#login-username'),password=select('#login-password');username.value='Unsubmitted user';password.value='Unsubmitted-password-value';
 username.focus();username.setSelectionRange(2,7);const beforeAudit=audit(),before=snap();w.__themeTest.apply('dark');await settle();
 assert.equal(select('#login-username'),username);assert.equal(select('#login-password'),password);assert.equal(username.value,'Unsubmitted user');assert.equal(password.value,'Unsubmitted-password-value');
 assert.equal(d.activeElement,username);assert.equal(username.selectionStart,2);assert.equal(username.selectionEnd,7);assert.equal(d.body.dataset.auth,'signed-out');
 assertButton('login').click();await settle();assert.equal(password.value,'Unsubmitted-password-value');assert.deepEqual(audit(),beforeAudit);assert.deepEqual(snap(),before);
 assert(!JSON.stringify(saved()).includes('Unsubmitted-password-value'));
});

await check('Switching appearance preserves an unfinished onboarding field without saving it',async()=>{
 setup({authenticated:true,preference:'light'});await click('[data-onboarding-action="start"]');const field=select('[data-onboarding-field="organization"]');field.value='Uncommitted ERP organization';
 const beforeDraft=w.__themeTest.draft(),beforeAudit=audit(),beforeStorage=w.localStorage.getItem('zos-onboarding-v1');assertButton('onboarding').click();await settle();
 assert.equal(select('[data-onboarding-field="organization"]'),field);assert.equal(field.value,'Uncommitted ERP organization');assert.deepEqual(w.__themeTest.draft(),beforeDraft);
 assert.equal(w.localStorage.getItem('zos-onboarding-v1'),beforeStorage);assert.deepEqual(audit(),beforeAudit);
});

await check('Control panel theme changes preserve unapplied budgets open dialogs and operating state',async()=>{
 setup({authenticated:true,preference:'light',url:'https://prototype.invalid/preview.html?entry=command'});await nav('tokenomics');const slider=select('#budget-slider');slider.value='5300';slider.dispatchEvent(new w.Event('input',{bubbles:true}));await settle();
 const before=snap(),beforeAudit=audit();assertButton('command').click();await settle();assert.equal(select('#budget-slider'),slider);assert.equal(slider.value,'5300');assert.deepEqual(snap(),before);assert.deepEqual(audit(),beforeAudit);
 await nav('runtimes');await click('[data-runtime-action="new"]');const field=select('#runtime-name'),modal=select('#overlay .modal');field.value='Uncommitted installation';const beforeModal=snap(),beforeModalAudit=audit();
 w.__themeTest.apply(mode()==='dark'?'light':'dark');await settle();assert.equal(select('#overlay .modal'),modal);assert.equal(select('#runtime-name'),field);assert.equal(field.value,'Uncommitted installation');assert(!select('#overlay').classList.contains('hidden'));
 assert.deepEqual(snap(),beforeModal);assert.deepEqual(audit(),beforeModalAudit);
});

await check('Theme changes create no operational audit events in either operating model',async()=>{
 setup({authenticated:true,preference:'light',url:'https://prototype.invalid/preview.html?entry=command'});
 for(const version of ['v1','v2']){await click(`[data-experience="${version}"]`);for(const page of ['overview','governance','audit','architecture']){await nav(page);const before=snap(),beforeAudit=audit();assertButton('command').click();await settle();assert.deepEqual(snap(),before);assert.deepEqual(audit(),beforeAudit)}}
});

await check('Repeated surface renders retain a single synchronized accessible theme control',async()=>{
 setup({authenticated:true,preference:'dark'});
 for(let i=0;i<3;i++){w.__themeTest.renderOnboarding();w.__themeTest.render();w.__themeTest.renderLogin();await settle();assertButton('welcome')}
 await click('[data-onboarding-action="command"]');for(let i=0;i<3;i++){w.__themeTest.render();await settle();assertButton('command')}
 assertButton('command').click();await settle();for(const button of d.querySelectorAll('[data-theme-toggle]')){assert.equal(button.getAttribute('aria-pressed'),'false');assert.equal(button.getAttribute('aria-label'),'Switch to dark theme')}
});

await check('Appearance still switches when browser preference storage is unavailable',async()=>{
 setup({systemDark:false,storageFailure:true});assert.equal(mode(),'light');assertButton('login').click();await settle();assert.equal(mode(),'dark');
 assertButton('login').click();await settle();assert.equal(mode(),'light');w.__themeTest.login();await settle();assert.equal(d.body.dataset.auth,'signed-in');assertButton('welcome');
});

await check('Cross-tab preference changes update existing surfaces without rebuilding their inputs',async()=>{
 setup({preference:'light',systemDark:false});const input=select('#login-username');input.value='Still typing';const beforeAudit=audit();
 w.dispatchEvent(new w.StorageEvent('storage',{key,newValue:'dark',storageArea:w.localStorage}));await settle();assert.equal(mode(),'dark');assert.equal(select('#login-username'),input);assert.equal(input.value,'Still typing');assertButton('login');
 w.dispatchEvent(new w.StorageEvent('storage',{key,newValue:null,storageArea:w.localStorage}));await settle();assert.equal(mode(),'light');assert.deepEqual(audit(),beforeAudit);
});

await check('Standalone preview embeds the brand font and provides the same persistent theme behavior',async()=>{
 const preview=readFileSync(new URL('preview.html',root),'utf8'),font=readFileSync(new URL('assets/brand/overpass.woff2',root));
 assert(/@font-face[\s\S]*?font-family\s*:\s*['"]?Overpass/i.test(preview),'Brand font face must be included');assert(preview.includes(font.toString('base64')),'Standalone preview must embed the actual local font bytes');
 assert(!/<(?:script|link)\b[^>]*(?:src|href)=["'](?:theme\.(?:js|css)|https?:\/\/fonts\.)/i.test(preview),'Standalone preview must not depend on an external theme module or font request');
 setup({bundle:true,preference:'light'});assertButton('login').click();await settle();assert.equal(mode(),'dark');assert.equal(w.localStorage.getItem(key),'dark');w.__themeTest.login();await settle();assertButton('welcome');
});

dom?.window.close();console.log(JSON.stringify({passed,failures},null,2));process.exitCode=failures.length?1:0;
