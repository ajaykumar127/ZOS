import { ApiError } from './audit-store.mjs';

export const SESSION_COOKIE='zos_local_session';
const BODY_LIMIT=128*1024;
const cookieValue=request=>{
  const cookie=String(request.headers.cookie||'').split(';').map(part=>part.trim()).find(part=>part.startsWith(SESSION_COOKIE+'='));
  return cookie?cookie.slice(SESSION_COOKIE.length+1):null;
};
const cookieHeader=(token,maxAge)=>`${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}`;
export function securityHeaders(response) {
  response.setHeader('Cache-Control','no-store');response.setHeader('X-Content-Type-Options','nosniff');response.setHeader('Referrer-Policy','no-referrer');response.setHeader('X-Frame-Options','DENY');
}
export function validateHost(request) {
  const port=request.socket.localPort,host=String(request.headers.host||'');
  if(![`127.0.0.1:${port}`,`localhost:${port}`].includes(host))throw new ApiError(403,'invalid_host','This service accepts its local loopback host only.');
  return host;
}
function sameOrigin(request) {
  const host=validateHost(request);
  if(request.headers.origin!==`http://${host}`)throw new ApiError(403,'invalid_origin','A same-origin request is required.');
  if(String(request.headers['content-type']||'').split(';')[0].trim().toLowerCase()!=='application/json')throw new ApiError(415,'content_type','Use application/json.');
}
export function sendJSON(response,status,payload,headers={}) {
  securityHeaders(response);response.writeHead(status,{'Content-Type':'application/json; charset=utf-8',...headers});response.end(JSON.stringify(payload));
}
async function bodyJSON(request) {
  const declared=Number(request.headers['content-length']);
  if(Number.isFinite(declared)&&declared>BODY_LIMIT)throw new ApiError(413,'body_too_large','The request body exceeds 128 KiB.');
  const chunks=[];let size=0;
  for await(const chunk of request){size+=chunk.length;if(size>BODY_LIMIT)throw new ApiError(413,'body_too_large','The request body exceeds 128 KiB.');chunks.push(chunk);}
  let body;try{body=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{throw new ApiError(400,'invalid_json','Invalid JSON body.');}
  if(!body||typeof body!=='object'||Array.isArray(body))throw new ApiError(400,'invalid_json','A JSON object is required.');
  return body;
}
function method(request,response,allowed) {
  if(allowed.includes(request.method))return true;
  sendJSON(response,405,{error:{code:'method_not_allowed',message:'Method not allowed.'}},{Allow:allowed.join(', ')});return false;
}
function queryOptions(url) {
  const known=new Set(['cursor','limit','kind','operations']);
  for(const key of url.searchParams.keys())if(!known.has(key)||url.searchParams.getAll(key).length!==1)throw new ApiError(400,'invalid_query','Unknown or repeated audit filter.');
  const integer=(key,fallback)=>{const raw=url.searchParams.get(key);if(raw===null)return fallback;if(!/^[1-9][0-9]{0,14}$/.test(raw))throw new ApiError(400,'invalid_query','Invalid numeric audit filter.');return Number(raw);};
  return {cursor:integer('cursor',null),limit:integer('limit',50),kind:url.searchParams.get('kind')||'all',operations:url.searchParams.get('operations')||'all'};
}
export function createApiHandler(store,{loginLimit=10,loginWindowMs=5*60*1000}={}) {
  const attempts=new Map();
  return async(request,response,url)=>{
    if(!url.pathname.startsWith('/api/'))return false;
    try {
      validateHost(request);
      if(request.method==='POST')sameOrigin(request);
      const auth=()=>{const value=store.session(cookieValue(request));if(!value)throw new ApiError(401,'authentication_required','Sign in to access this history.');return value;};
      if(url.pathname==='/api/auth/session') {
        if(!method(request,response,['GET']))return true;
        const value=store.session(cookieValue(request));sendJSON(response,200,value?{authenticated:true,...value}:{authenticated:false});return true;
      }
      if(url.pathname==='/api/auth/login') {
        if(!method(request,response,['POST']))return true;
        const key=request.socket.remoteAddress||'local',now=Date.now();
        for(const [address,bucket]of attempts)if(now-bucket.startedAt>=loginWindowMs)attempts.delete(address);
        if(attempts.size>128)attempts.delete(attempts.keys().next().value);
        const bucket=attempts.get(key)||{startedAt:now,count:0};attempts.set(key,bucket);
        const body=await bodyJSON(request);
        if(bucket.count>=loginLimit){store.recordLoginFailure(body.username,'rate_limited');sendJSON(response,429,{error:{code:'login_throttled',message:'Too many sign-in attempts. Try again shortly.'}},{'Retry-After':String(Math.ceil((loginWindowMs-(now-bucket.startedAt))/1000))});return true;}
        bucket.count++;
        const result=store.authenticate(body.username,body.password);
        if(!result){sendJSON(response,401,{error:{code:'invalid_credentials',message:'The username or password is incorrect.'}});return true;}
        attempts.delete(key);const {token,...value}=result;
        sendJSON(response,200,{authenticated:true,...value},{'Set-Cookie':cookieHeader(token,Math.max(1,Math.floor(store.sessionTtlMs/1000)))});return true;
      }
      if(url.pathname==='/api/auth/logout') {
        if(!method(request,response,['POST']))return true;
        await bodyJSON(request);store.logout(cookieValue(request));sendJSON(response,200,{ok:true},{'Set-Cookie':cookieHeader('',0)});return true;
      }
      if(url.pathname==='/api/audit/events') {
        if(!method(request,response,['GET','POST']))return true;
        const current=auth();
        if(request.method==='GET')sendJSON(response,200,store.list(current.user.id,queryOptions(url)));
        else {const body=await bodyJSON(request);const accepted=store.ingest(body.events,current);sendJSON(response,200,{ok:true,accepted,storage:'sqlite'});}
        return true;
      }
      if(url.pathname==='/api/audit/status') {
        if(!method(request,response,['GET']))return true;
        const current=auth();sendJSON(response,200,store.status(current.user.id));return true;
      }
      sendJSON(response,404,{error:{code:'not_found',message:'API route not found.'}});return true;
    } catch(error) {
      if(!response.headersSent)sendJSON(response,error instanceof ApiError?error.status:500,{error:{code:error instanceof ApiError?error.code:'storage_error',message:error instanceof ApiError?error.message:'The local audit service could not complete this request.'}});
      else response.end();
      return true;
    }
  };
}
