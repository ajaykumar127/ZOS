'use strict';
// The served app uses authenticated HTTP receipts. File previews remain browser-local.
window.zosAuditClient=(()=>{
 const enabled=window.ZOS_SERVER?.enabled===true,prefix='zos-audit-outbox-v1:';
 const memory=new Map(),delivered=new Set();let active=null,inFlight=null,retryTimer=null,lastError='',volatileError='',connected=false;
 const reserved=action=>/^auth\./.test(action)||['access.login','access.logoff','access.logout'].includes(action);
 const emit=()=>document.dispatchEvent(new CustomEvent('zos:audit-delivery',{detail:{pending:pendingRows().length,error:lastError||volatileError,connected}}));
 function pendingRows(){const rows=new Map(memory);try{for(let i=0;i<localStorage.length;i++){const key=localStorage.key(i);if(!key?.startsWith(prefix))continue;try{const row=JSON.parse(localStorage.getItem(key));if(row&&typeof row.userId==='string'&&row.event&&typeof row.event.id==='string')rows.set(row.event.id,row)}catch{}}}catch{volatileError='Pending audit receipts are held in this tab because browser storage is unavailable.'}return [...rows.values()].filter(row=>active&&row.userId===active.user.id&&!delivered.has(row.event.id)&&!reserved(row.event.action));}
 function persist(row){memory.set(row.event.id,row);try{localStorage.setItem(prefix+row.event.id,JSON.stringify(row));volatileError=''}catch{volatileError='Audit delivery is pending in memory; keep this tab open until the database acknowledges it.'}}
 function forget(id){delivered.add(id);memory.delete(id);try{localStorage.removeItem(prefix+id)}catch{volatileError='A delivered outbox item could not be removed; a later retry will be deduplicated.'}}
 async function request(path,{method='GET',body,allowUnauthenticated=false}={}){
  if(!enabled)throw new Error('Database storage is available only when the local server is running.');
  if(typeof fetch!=='function')throw new Error('The browser HTTP client is unavailable.');
  const controller=typeof AbortController==='function'?new AbortController():null;
  const timeout=controller?setTimeout(()=>controller.abort(),8000):null;
  try{const response=await fetch(path,{method,credentials:'same-origin',cache:'no-store',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined,signal:controller?.signal});let result;try{result=await response.json()}catch{throw new Error('The audit server returned an unreadable response.')}
   if(!response.ok){if(response.status===401&&!allowUnauthenticated){active=null;document.dispatchEvent(new CustomEvent('zos:session-expired'))}const error=new Error(result.error?.message||'The audit server could not complete the request.');error.status=response.status;throw error}connected=true;return result;
  }catch(error){connected=false;throw error}finally{if(timeout!==null)clearTimeout(timeout)}
 }
 function schedule(delay=100){if(!enabled||!active||retryTimer||!pendingRows().length)return;retryTimer=setTimeout(()=>{retryTimer=null;void flush()},delay)}
 function capture(event){if(!enabled||!active||!event||event.actor?.id!==active.user.id||reserved(event.action))return false;const row={userId:active.user.id,event:JSON.parse(JSON.stringify(event))};persist(row);emit();schedule();return true}
 async function flush(){if(!enabled||!active)return {pending:pendingRows().length,connected};if(inFlight)return inFlight;if(!pendingRows().length)return {pending:0,connected};
  inFlight=Promise.resolve().then(async()=>{try{while(active){const available=pendingRows(),batch=[];if(!available.length)break;for(const row of available.slice(0,50)){const candidate=[...batch,row];const json=JSON.stringify({events:candidate.map(item=>item.event)}),bytes=typeof TextEncoder==='function'?new TextEncoder().encode(json).length:new Blob([json]).size;if(bytes>120*1024){if(!batch.length)throw new Error('An audit event exceeds the delivery limit; it remains queued for review.');break}batch.push(row);}const result=await request('/api/audit/events',{method:'POST',body:{events:batch.map(row=>row.event)}});const accepted=new Set((result.accepted||[]).map(row=>row.clientEventId));if(batch.some(row=>!accepted.has(row.event.id)))throw new Error('The server did not acknowledge every audit item; pending items were retained.');batch.forEach(row=>forget(row.event.id));lastError=''}return {pending:pendingRows().length,connected};}catch(error){lastError=error.message;return {pending:pendingRows().length,connected:false,error:lastError};}finally{inFlight=null;emit();if(active&&pendingRows().length)schedule(5000)}});return inFlight;
 }
 async function session(){if(!enabled)return {authenticated:false};try{const result=await request('/api/auth/session',{allowUnauthenticated:true});active=result.authenticated?result:null;lastError='';if(active)schedule();return result}catch(error){active=null;lastError=error.message;throw error}}
 async function login(username,password){const result=await request('/api/auth/login',{method:'POST',body:{username,password},allowUnauthenticated:true});if(!result.authenticated||!result.user||!result.session)throw new Error('The server did not establish a session.');active=result;lastError='';schedule();return result}
 async function logout(){await flush();try{const result=await request('/api/auth/logout',{method:'POST',body:{}});active=null;lastError='';return result}finally{active=null;if(retryTimer){clearTimeout(retryTimer);retryTimer=null}emit()}}
 async function history({cursor,limit=25,kind='all',operations='all'}={}){const query=new URLSearchParams({limit:String(limit),kind,operations});if(cursor!==null&&cursor!==undefined&&cursor!=='')query.set('cursor',String(cursor));return request('/api/audit/events?'+query)}
 async function status(){if(!enabled){const local=typeof auditStatus==='function'?auditStatus():{};return {...local,storage:'browser',connected:false,pending:0}}try{const result=await request('/api/audit/status');return {...result,storage:'sqlite',persistent:true,connected:true,pending:pendingRows().length,error:lastError||volatileError}}catch(error){return {storage:'sqlite',persistent:false,connected:false,pending:pendingRows().length,error:error.message,integrity:'Server connection unavailable'}}}
 document.addEventListener('zos:audit-recorded',event=>capture(event.detail));
 document.addEventListener('zos:auth-changed',event=>{if(!event.detail?.authenticated){if(!event.detail?.logoutPending)active=null;return}if(event.detail.user&&event.detail.session){active={authenticated:true,user:event.detail.user,session:event.detail.session};schedule()}});
 window.addEventListener('online',()=>schedule());
 window.addEventListener('storage',event=>{if(event.key?.startsWith(prefix))schedule()});
 return Object.freeze({mode:()=>enabled?'sqlite':'browser',login,logout,session,history,status,flush,capture});
})();
document.dispatchEvent(new CustomEvent('zos:client-ready'));
