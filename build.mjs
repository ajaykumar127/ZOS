import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const root = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(root, 'dist/index.html'), 'utf8');
const css = readFileSync(join(root, 'dist/styles.css'), 'utf8');
const js = readFileSync(join(root, 'dist/app.js'), 'utf8');
const modelJs = readFileSync(join(root, 'dist/model-platform.js'), 'utf8');
const v2Js = readFileSync(join(root, 'dist/v2-runtime.js'), 'utf8');
const memoryJs = readFileSync(join(root, 'dist/agent-memory.js'), 'utf8');
const memoryCss = readFileSync(join(root, 'dist/agent-memory.css'), 'utf8');
const extensionJs = ['operations.js','compliance-engine.js','compliance.js','architecture.js','memory-storage.js','onboarding.js','audit-client.js','login.js','audit-trail.js','audit-ui.js','theme.js','trust-engine.js','trust-layer.js','trust-integration.js','deployed-agents.js','alfred-blueprint.js','alfred-v3.js','account-history.js','audit-access.js','walkthrough.js'].map(f=>readFileSync(join(root,'dist',f),'utf8')).join('\n');
const fontData = readFileSync(join(root,'assets/brand/overpass.woff2')).toString('base64');
const extensionCss = ['operations.css','compliance.css','architecture.css','memory-storage.css','onboarding.css','login.css','audit-ui.css','theme.css','login-polish.css','trust-layer.css','deployed-agents.css','alfred-blueprint.css','alfred-v3.css','account-history.css','header-controls.css','walkthrough.css'].map(f=>readFileSync(join(root,'dist',f),'utf8')).join('\n')
  .replace(/url\(['"]?\.\.\/assets\/brand\/overpass\.woff2['"]?\)/g, () => `url("data:font/woff2;base64,${fontData}")`);
const preview = html.replace('<link rel="stylesheet" href="styles.css">', () => `<style>\n${css}\n</style>`)
  .replace('<link rel="stylesheet" href="agent-memory.css">', () => `<style>\n${memoryCss}\n</style>`)
  .replace('  <script defer src="app.js"></script>\n', '')
  .replace('  <script defer src="model-platform.js"></script>\n', '')
  .replace('  <script defer src="v2-runtime.js"></script>\n', '')
  .replace('  <script defer src="agent-memory.js"></script>\n', '')
  .replace(/  <script defer src="(?:operations|compliance-engine|compliance|architecture|memory-storage|onboarding|login|audit-trail|audit-ui|theme|trust-engine|trust-layer|trust-integration|deployed-agents|alfred-blueprint|alfred-v3|login-polish|audit-client|account-history|audit-access|walkthrough)\.js"><\/script>\n/g, '')
  .replace(/  <link rel="stylesheet" href="(?:operations|compliance|architecture|memory-storage|onboarding|login|audit-trail|audit-ui|theme|trust-engine|trust-layer|trust-integration|deployed-agents|alfred-blueprint|alfred-v3|login-polish|audit-client|account-history|audit-access|header-controls|walkthrough)\.css">\n/g, '')
  .replace('</head>', () => `<style>\n${extensionCss}\n</style>\n</head>`)
  .replace('</body>', () => `<script>\n${js}\n${modelJs}\n${v2Js}\n${memoryJs}\n${extensionJs}\n</script>\n</body>`);
writeFileSync(join(root, 'preview.html'), preview);
console.log('Built preview.html — self-contained, no network dependencies.');
