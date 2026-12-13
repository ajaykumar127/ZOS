import {JSDOM} from 'jsdom';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

// CSS-cascade checks against real application controls. jsdom does not measure
// rendered browser geometry; matching viewport media rules are folded in order.
const root=new URL('../',import.meta.url);
let dom,w,d,passed=0;
const failures=[];
function mediaMatches(query,width,height){
 return query.split(',').some(branch=>{
  if(/prefers-reduced-motion/.test(branch))return false;
  const bounds=[...branch.matchAll(/\((min|max)-(width|height)\s*:\s*(\d+)px\)/g)];
  assert(bounds.length,'Unrecognized viewport query: '+branch);
  return bounds.every(([,kind,axis,limit])=>kind==='max'?(axis==='width'?width:height)<=Number(limit):(axis==='width'?width:height)>=Number(limit));
 });
}
function viewportRules(rules,width,height){
 return [...rules].map(rule=>rule.type===4?(mediaMatches(rule.conditionText||rule.media.mediaText,width,height)?viewportRules(rule.cssRules,width,height):''):rule.cssText).join('\n');
}
function setup({bundle=false,width=1440,height=1000}={}){
 dom?.window.close();
 let markup=readFileSync(new URL(bundle?'preview.html':'dist/index.html',root),'utf8');
 if(!bundle)markup=markup.replace(/<link\b[^>]*href="([^"]+\.css)"[^>]*>/g,(_,file)=>'<style>'+readFileSync(new URL('dist/'+file,root),'utf8')+'</style>');
 dom=new JSDOM(markup,{url:'https://prototype.invalid/preview.html?entry=command',runScripts:'outside-only'});w=dom.window;d=w.document;
 w.structuredClone=structuredClone;w.scrollTo=()=>{};w.requestAnimationFrame=fn=>{fn(0);return 1};w.cancelAnimationFrame=()=>{};
 w.sessionStorage.setItem('zos-demo-session-v2','1');w.localStorage.setItem('zvoove-aos-theme','light');
 w.addEventListener('error',event=>failures.push(event.error?.stack||event.message));
 const source=[...d.scripts].map(script=>script.getAttribute('src')?readFileSync(new URL('dist/'+script.getAttribute('src'),root),'utf8'):script.textContent).join('\n');
 w.eval(source+'\nwindow.__headerTest={render:()=>render(),chrome:()=>{loginRender();themeMount()},theme:value=>themeApply(value)};');
 for(const style of [...d.querySelectorAll('style')])if(style.sheet)style.textContent=viewportRules(style.sheet.cssRules,width,height);
}
function controls(){return [...d.querySelectorAll('.topbar-right button')]}
function verifyToolbar(){
 const buttons=controls();assert.equal(buttons.length,4);
 assert.deepEqual(buttons.map(button=>button.textContent.trim()),['Setup','Guide',d.documentElement.dataset.theme==='dark'?'Light mode':'Dark mode','Log off']);
 const expected={width:'110px',minWidth:'110px',maxWidth:'110px',height:'40px',minHeight:'40px',maxHeight:'40px',fontSize:'13px',lineHeight:'18px',boxSizing:'border-box',borderRadius:'8px'};
 for(const button of buttons){const style=w.getComputedStyle(button);for(const [property,value]of Object.entries(expected))assert.equal(style[property],value,button.textContent.trim()+': '+property);assert(button.querySelector('svg'),'Expected icon for '+button.textContent.trim());assert(button.getAttribute('aria-label'));}
 const label=d.querySelector('.topbar-right .theme-toggle-label'),labelStyle=w.getComputedStyle(label);assert.equal(labelStyle.fontSize,'13px');assert.equal(labelStyle.lineHeight,'18px');assert.notEqual(labelStyle.display,'none');
 const status=d.querySelector('.breadcrumb .command-environment');assert(status);assert.equal(d.querySelectorAll('.command-environment').length,1);assert.match(status.textContent,/SANDBOX/i);assert.equal(status.tagName,'SPAN');assert(!status.matches('button,[role="button"]'));
 assert.equal(d.querySelectorAll('.topbar-right .demo-pill,.topbar-right .command-environment,.topbar-right .avatar,.topbar-right #login-identity').length,0);
 const statusStyle=w.getComputedStyle(status);assert.equal(statusStyle.borderTopWidth,'0px');assert.equal(statusStyle.backgroundColor,'rgba(0, 0, 0, 0)');
}
async function check(name,fn){if(process.env.CHECK_MATCH&&!name.includes(process.env.CHECK_MATCH))return;try{await fn();passed++;console.log('PASS '+name)}catch(error){failures.push(name+': '+error.stack);console.log('FAIL '+name+' — '+error.message)}}
for(const bundle of [false,true]){
 const label=bundle?'Standalone':'Source';
 for(const width of [1440,390])await check(label+' command controls have equal computed sizes at '+width+'px media rules',()=>{setup({bundle,width,height:width===390?844:1000});for(const theme of ['light','dark']){w.__headerTest.theme(theme);verifyToolbar()}});
 await check(label+' header redraws preserve one set of controls and plain environment status',()=>{setup({bundle});const before=controls();before[2].focus();for(let i=0;i<4;i++){w.__headerTest.chrome();w.__headerTest.render()}assert.deepEqual(controls(),before);assert.equal(d.activeElement,before[2]);verifyToolbar()});
}
dom?.window.close();console.log(JSON.stringify({passed,failures},null,2));process.exitCode=failures.length?1:0;
