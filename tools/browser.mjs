// Shared by every tool: a static server plus hidden Chromium. On a Mac it draws with the real graphics chip (Metal); LOM_GPU=soft forces software drawing.
// Playwright lives beside the checkout in ../dev (npm install there), so every worktree shares it.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), DEV = process.env.LOM_DEV || path.resolve(ROOT, '..', 'dev');
const SERVE = path.resolve(process.env.LOM_DIST || ROOT); // LOM_DIST=<folder made by tools/dist.sh> tests the published files
const T = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.wasm': 'application/wasm', '.bin': 'application/octet-stream' };
const IGNORE = /fonts.googleapis|ERR_TUNNEL|ERR_CONNECTION|favicon|GPU stall/;
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export async function serve({ root = SERVE, patch = {} } = {}) {
  const reqs = [], srv = http.createServer((q, s) => { const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(root, u === '/' ? 'index.html' : u), rec = { u }; reqs.push(rec);
    if (!f.startsWith(root + path.sep)) return s.writeHead(403).end();
    fs.stat(f, (e, st) => { if (e || !st.isFile()) { rec.s = 404; return s.writeHead(404).end(); } rec.n = st.size; s.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); if (patch[u]) return s.end(patch[u](fs.readFileSync(f, 'utf8'))); fs.createReadStream(f).pipe(s); }); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r)); return { srv, reqs, url: `http://127.0.0.1:${srv.address().port}` };
}
export async function launch({ w = 960, h = 540, dpr = 1, unlocked = false } = {}) {
  const { chromium } = createRequire(DEV + '/')('playwright-core'), soft = process.env.LOM_GPU === 'soft';
  const b = await chromium.launch({ channel: 'chromium', headless: true, args: [...(soft ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--use-angle=metal']), '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--enable-precise-memory-info', '--js-flags=--expose-gc', ...(unlocked ? ['--disable-frame-rate-limit', '--disable-gpu-vsync'] : [])] });
  const p = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr })).newPage(); p.setDefaultTimeout(400000); return { b, p };
}
export function watch(p, { verbose = false, errors = [] } = {}) {
  p.on('console', (m) => { const t = m.text(); if (['error', 'warning'].includes(m.type()) || verbose) { if (errors.length < 60 && !IGNORE.test(t)) { errors.push(t); console.log(`[${m.type()}]`, t.slice(0, 900)); } } });
  p.on('pageerror', (e) => { errors.push(String(e)); console.log('[pageerror]', e.stack || e); });
  p.on('requestfailed', (r) => { if (r.url().includes('127.0.0.1')) console.log('[failed]', r.url(), r.failure()?.errorText); });
  return errors;
}
export async function open({ w = 960, h = 540, query = '', verbose = false, unlocked = false, patch = {} } = {}) {
  const S = await serve({ patch }), { b, p } = await launch({ w, h, unlocked }), errors = watch(p, { verbose });
  await p.goto(`${S.url}/index.html?test&w=${w}&h=${h}&${query}`, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction('window.__ready || window.__fail', null, { timeout: 400000, polling: 200 });
  const fail = await p.evaluate(() => window.__fail); if (fail) console.log('SCENE FAILED', fail);
  const shot = async (file, { dom = false } = {}) => { const info = await p.evaluate(() => { const i = window.__g.draw(); return { ...i, url: document.querySelector('#gl').toDataURL('image/jpeg', 0.92) }; });
    fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, Buffer.from(info.url.split(',')[1], 'base64')); if (dom) await p.screenshot({ path: file, type: 'jpeg', quality: 88 }); return { calls: info.calls, mtris: +(info.tris / 1e6).toFixed(2) }; };
  return { p, shot, errors, fail, reqs: S.reqs, close: async () => { await b.close(); S.srv.close(); } };
}
export function args() { const a = process.argv.slice(2), o = { _: [] }; for (let i = 0; i < a.length; i++) a[i].startsWith('--') ? (o[a[i].slice(2)] = a[i + 1] && !a[i + 1].startsWith('--') ? a[++i] : true) : o._.push(a[i]); return o; }
