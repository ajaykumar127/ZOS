import { createServer } from 'node:http';
import { readFile, realpath } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve, extname, sep } from 'node:path';
import { AuditStore, ApiError } from './server/audit-store.mjs';
import { createApiHandler, securityHeaders, validateHost, sendJSON } from './server/http-api.mjs';

const projectRoot=fileURLToPath(new URL('./',import.meta.url));
const documents=new Set(['/preview.html','/ENTERPRISE-ARCHITECTURE.md','/IMPLEMENTATION-CONTRACTS.md','/AGENT-MEMORY-STORAGE.md','/ERP-ONBOARDING.md','/EVALUATIONS.md','/AUDIT-TRAIL.md','/AUDIT-DATABASE.md','/BRAND-SYSTEM.md','/TRUST-LAYER.md','/ALFRED-ONBOARDING.md','/ALFRED-ARCHITECTURE.md','/ALFRED-V3.md','/EU-AI-ACT-CONTROL-MAP.md','/README.md']);
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.svg':'image/svg+xml','.md':'text/plain; charset=utf-8','.mmd':'text/plain; charset=utf-8','.woff2':'font/woff2','.txt':'text/plain; charset=utf-8'};
function staticTarget(pathname) {
  if(documents.has(pathname))return {base:projectRoot,relative:pathname.slice(1)};
  for(const [prefix,extensions]of [['/assets/brand/',['.woff2','.txt']],['/assets/reference/',['.png']],['/docs/architecture/',['.html','.svg','.mmd','.js','.css']]]) {
    if(pathname.startsWith(prefix)){
      const relative=pathname.slice(prefix.length);
      if(!/^[A-Za-z0-9_.-]+$/.test(relative)||!extensions.includes(extname(relative)))return null;
      return {base:resolve(projectRoot,'.'+prefix),relative};
    }
  }
  if(pathname==='/')return {base:resolve(projectRoot,'dist'),relative:'index.html'};
  if(/^\/[A-Za-z0-9_-]+\.(?:js|css|html)$/.test(pathname))return {base:resolve(projectRoot,'dist'),relative:pathname.slice(1)};
  return null;
}
export function createZosServer({dbPath=process.env.ZOS_AUDIT_DB||resolve(projectRoot,'data/audit.sqlite'),bootstrapPassword=process.env.ZOS_BOOTSTRAP_PASSWORD,sessionTtlMs,loginLimit,loginWindowMs}={}) {
  const store=new AuditStore({path:dbPath,...(bootstrapPassword===undefined?{}:{bootstrapPassword}),...(sessionTtlMs===undefined?{}:{sessionTtlMs})});
  const api=createApiHandler(store,{loginLimit,loginWindowMs});
  const server=createServer(async(request,response)=>{
    try {
      const host=validateHost(request);
      if(!request.url?.startsWith('/'))throw new ApiError(400,'invalid_url','Invalid request URL.');
      const url=new URL(request.url,`http://${host}`);
      if(await api(request,response,url))return;
      securityHeaders(response);
      if(!['GET','HEAD'].includes(request.method)){response.writeHead(405,{Allow:'GET, HEAD'});response.end('Method not allowed');return;}
      let pathname;try{pathname=decodeURIComponent(url.pathname);}catch{throw new ApiError(400,'invalid_url','Invalid request URL.');}
      const target=staticTarget(pathname);
      if(!target){response.writeHead(404);response.end('Not found');return;}
      const base=await realpath(target.base),file=await realpath(resolve(base,target.relative));
      if(!file.startsWith(base+sep)){response.writeHead(403);response.end('Forbidden');return;}
      let content=await readFile(file);
      if(extname(file)==='.html'&&(pathname==='/'||pathname==='/index.html'||pathname==='/preview.html')){
        content=Buffer.from(content.toString('utf8').replace('</head>','<script>window.ZOS_SERVER=Object.freeze({enabled:true});</script>\n</head>'));
      }
      response.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream'});response.end(request.method==='HEAD'?undefined:content);
    } catch(error) {
      if(response.headersSent){response.end();return;}
      if(error instanceof ApiError)sendJSON(response,error.status,{error:{code:error.code,message:error.message}});
      else {securityHeaders(response);response.writeHead(error?.code==='ENOENT'?404:500);response.end(error?.code==='ENOENT'?'Not found':'Local server error');}
    }
  });
  server.requestTimeout=15000;server.headersTimeout=10000;
  server.on('close',()=>store.close());
  return {server,store};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  const port=Number(process.env.PORT||4187);
  if(!Number.isInteger(port)||port<1||port>65535)throw new Error('PORT must be an integer from 1 to 65535.');
  const {server}=createZosServer();
  server.listen(port,'127.0.0.1',()=>console.log(`Agentic OS with SQLite audit: http://127.0.0.1:${port}`));
  for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>{server.close(()=>process.exit(0));server.closeIdleConnections();});
}
