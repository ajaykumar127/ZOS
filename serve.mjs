import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve, extname, sep } from 'node:path';

const root = fileURLToPath(new URL('./dist/', import.meta.url));
const projectRoot = fileURLToPath(new URL('./', import.meta.url));
const architectureRoot = fileURLToPath(new URL('./docs/architecture/', import.meta.url));
const brandRoot = fileURLToPath(new URL('./assets/brand/', import.meta.url));
const referenceRoot = fileURLToPath(new URL('./assets/reference/', import.meta.url));
const documents = new Set(['/preview.html','/ENTERPRISE-ARCHITECTURE.md','/IMPLEMENTATION-CONTRACTS.md','/AGENT-MEMORY-STORAGE.md','/ERP-ONBOARDING.md','/AUDIT-TRAIL.md','/BRAND-SYSTEM.md','/TRUST-LAYER.md','/ALFRED-ONBOARDING.md','/ALFRED-ARCHITECTURE.md','/ALFRED-V3.md','/EU-AI-ACT-CONTROL-MAP.md','/README.md']);
const port = Number(process.env.PORT || 4187);
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png':'image/png', '.svg':'image/svg+xml', '.md':'text/plain; charset=utf-8', '.mmd':'text/plain; charset=utf-8', '.woff2':'font/woff2', '.txt':'text/plain; charset=utf-8' };
const server = createServer(async (request, response) => {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' });
    return response.end('Method not allowed');
  }
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    const isDiagram = pathname.startsWith('/docs/architecture/');
    const isBrand = pathname.startsWith('/assets/brand/');
    const isReference = pathname.startsWith('/assets/reference/');
    const base = documents.has(pathname) ? projectRoot : isDiagram ? architectureRoot : isBrand ? brandRoot : isReference ? referenceRoot : root;
    const relative = isDiagram ? pathname.slice('/docs/architecture'.length) : isBrand ? pathname.slice('/assets/brand'.length) : isReference ? pathname.slice('/assets/reference'.length) : pathname === '/' ? '/index.html' : pathname;
    const file = resolve(base, '.' + relative);
    if (!file.startsWith(resolve(base) + sep)) {
      response.writeHead(403);
      return response.end('Forbidden');
    }
    const content = await readFile(file);
    response.writeHead(200, { 'Content-Type': mime[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    response.end(request.method === 'HEAD' ? undefined : content);
  } catch {
    response.writeHead(404);
    response.end('Not found');
  }
});
server.listen(port, '127.0.0.1', () => console.log(`Agentic OS preview: http://127.0.0.1:${port}`));
