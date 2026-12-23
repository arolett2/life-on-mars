// node tools/tex/shoot.mjs view,view... [w h]  -> /tmp/mt_<view>.jpg  (stand-alone material review, no engine needed)
import { createRequire } from 'module'; import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), mime = { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.webp': 'image/webp' };
const srv = http.createServer((q, s) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { s.writeHead(e ? 404 : 200, { 'content-type': mime[path.extname(f)] || 'application/octet-stream' }); s.end(d); }); }).listen(0);
const [, , vs, w = 1100, h = 620] = process.argv, b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const p = await b.newPage({ viewport: { width: +w, height: +h } }); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader/i.test(m.text()) && console.log(m.text().slice(0, 900))); p.on('pageerror', (e) => console.log('PAGEERR', e.stack));
  await p.goto(`http://localhost:${srv.address().port}/tools/tex/mattest.html`); await p.waitForFunction('window.ready', null, { timeout: 200000 });
  for (const v of vs === 'list' ? (console.log(await p.evaluate('views')), []) : vs.split(',')) { const t = Date.now(); const c = await p.evaluate((v) => window.go(v), v); await p.screenshot({ path: `/tmp/mt_${v}.jpg`, quality: 90, type: 'jpeg', timeout: 200000 }); console.log(v, 'calls', c, Date.now() - t, 'ms'); if (await p.evaluate('window.err')) break; }
} finally { await b.close(); srv.close(); }
