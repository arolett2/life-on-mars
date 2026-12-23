// Which of two builds is slower? Both are open at once and draw the same views in turn, so whatever else the computer does hits both alike.
// node tools/duel.mjs <folder a> <folder b> <scene> [view,view] [--n 30] [--w 2560] [--h 1440] [--q "phase=day97"]
import { serve, launch, args } from './browser.mjs';
const a = args(), [A, B, scene = 'earth', want] = a._, N = +(a.n || 30), W = +(a.w || 2560), H = +(a.h || 1440), sides = [], { b, p } = await launch({ w: W, h: H, unlocked: true });
try {
  for (const root of [A, B]) { const S = await serve({ root: (await import('node:path')).resolve(root) }), q = sides.length ? await p.context().newPage() : p; await q.goto(`${S.url}/index.html?test&w=${W}&h=${H}&scene=${scene}&quality=${a.quality || 'high'}&${a.q || ''}`, { waitUntil: 'domcontentloaded' }); sides.push({ root, q, S }); }
  await Promise.all(sides.map((s) => s.q.waitForFunction('window.__ready || window.__fail', null, { timeout: 90000, polling: 200 })));
  const names = await Promise.all(sides.map((s) => s.q.evaluate(() => Object.keys(window.__g.inst.views)))), views = (want ? want.split(',') : names[1]).filter((v) => names[0].includes(v) && names[1].includes(v));
  const burst = (s, v, n) => s.q.evaluate(([v, n]) => { const g = window.__g, gl = g.engine.renderer.getContext(), px = new Uint8Array(4), done = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }; g.view(v); for (let i = 0; i < 4; i++) { g.draw(); done(); } const r = []; let info; for (let i = 0; i < n; i++) { const t = performance.now(); g.inst.update?.(1 / 60, 1 + i / 60); info = g.draw(); done(); r.push(performance.now() - t); } return { r, calls: info.calls, tris: info.tris }; }, [v, n]);
  const mid = (r) => r.sort((x, y) => x - y)[r.length >> 1], sum = [0, 0];
  for (const v of views) { const got = [{ r: [] }, { r: [] }]; for (let k = 0; k < 3; k++) for (const i of k % 2 ? [1, 0] : [0, 1]) { await sides[i].q.bringToFront(); const x = await burst(sides[i], v, Math.ceil(N / 3)); got[i].r.push(...x.r); got[i].calls = x.calls; got[i].tris = x.tris; } const m = got.map((x) => mid(x.r)); m.forEach((x, i) => { sum[i] += x; }); console.log(`${scene} ${v.padEnd(16)} ${m.map((x) => x.toFixed(1).padStart(6)).join(' → ')} ms  ${(m[1] / m[0]).toFixed(2)}x   calls ${got.map((x) => x.calls).join(' → ')}   triangles ${got.map((x) => (x.tris / 1e6).toFixed(2)).join(' → ')} M`); }
  console.log(`${scene} all together ${(sum[1] / sum[0]).toFixed(2)}x`);
} finally { await b.close(); } process.exit(0);
