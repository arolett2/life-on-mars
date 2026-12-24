// Films stretches of a flight frame by frame, from any of its views; one load for all of them.   LOM_SLOT=me tools/slot node tools/flightfilm.mjs <out> <phase> <w> <h> <quality> <view>@<from>:<to>:<step>[@name] ...
//   phase  landing (coming down on Mars), reentry (coming home to Earth)      view  seat, ground, ship, out, or the number of a camera      from, to, step  seconds on the clock of the flight (inst.state.m)
//   e.g. tools/flightfilm.mjs ../shots/x reentry 1280 720 high seat@40:42:0.0167 ground@1140:1150:0.5      writes <name>_<count>_<clock>.jpg; every tenth line of the log has draw calls, triangles, camera and exposure
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const [out, phase, w, h, quality, ...segs] = process.argv.slice(2); const { open } = await import(root + '/tools/browser.mjs'); fs.mkdirSync(out, { recursive: true });
const S = segs.map((s) => { const [v, r, name] = s.split('@'); const [a, b, c] = r.split(':').map(Number); return { v, a, b, c, name: name || (v + '_' + a) }; }).sort((x, y) => x.a - y.a);
const B = await open({ w: +w, h: +h, query: `scene=ship&phase=${phase}&quality=${quality}` }); const t0 = Date.now(); let miss = 0;
await B.p.evaluate(() => { __g.ctx.keepFade = true; const s = document.createElement('style'); s.textContent = '.title,#title{display:none!important}'; document.head.append(s); const e = __g.engine, d = e.render.bind(e); e.render = (dt, t) => d(window.__dt ?? dt, t);
  window.__view = (v) => { const g = __g, i = g.inst, vv = i.port.on ? i.port.views : i.views2; if (window.__v === v) return; window.__v = v; if (v === 'seat') vv.show('seat'); else vv.show(isNaN(v) ? v : +v); }; });
const st = (step) => B.p.evaluate(`(async()=>{const g=window.__g;if(g.id!=='ship'||!g.inst)return{id:g.id};window.__dt=${step};await g.steps(${step},Math.min(${step},1/30));if(g.id!=='ship'||!g.inst)return{id:g.id};if(g.ui.choosing)g.ui._choose(0);const s=g.inst.state;return{id:g.id,m:s.m??null,ph:s.phase,h:s.height,g:+(s.g||0).toFixed(2)}})()`);
try { let r = { m: null }, guard = 0;
  for (const s of S) {
    while (guard++ < 60000) { r = await B.p.evaluate(`(async()=>{const g=window.__g;window.__dt=undefined;for(let k=0;k<30;k++){if(g.id!=='ship'||!g.inst)return{id:g.id};const m=g.inst.state.m;if(m!=null&&(g.inst.port.on||'${phase}'!=='reentry')&&m>=${s.a}-2)break;await g.steps(1/30);if(g.ui.choosing)g.ui._choose(0);}const s=g.inst?.state;return{id:g.id,m:s?.m??null,ph:s?.phase}})()`); if (r.id !== 'ship') break; if (r.m != null && r.m >= s.a - 2) break; if (r.m == null) await new Promise((q) => setTimeout(q, 30)); }
    if (r.id !== 'ship') { console.log('left ship before', s.name); break; }
    await B.p.evaluate(`window.__view('${s.v}')`); let n = 0, i = 0;
    while (r.m < s.a - 0.001) { r = await st(1 / 30); if (r.id !== 'ship') break; await B.p.evaluate('void __g.draw()'); if (++i > 200) break; }
    while (r.id === 'ship' && r.m <= s.b + 1e-3) { const inf = await B.p.evaluate(() => { const i = __g.draw(); return { c: i.calls, t: +(i.tris / 1e6).toFixed(2), cam: (__g.inst.port.on ? __g.inst.port.views : __g.inst.views2).camera, ex: __g.engine.renderer.toneMappingExposure }; }); await B.p.screenshot({ path: `${out}/${s.name}_${String(n).padStart(3, '0')}_${r.m.toFixed(2)}.jpg`, type: 'jpeg', quality: 90 }); if (n % 10 === 0) console.log(s.name, n, JSON.stringify(r), JSON.stringify(inf)); n++; const m0 = r.m; r = await st(s.c); if (r.m === m0 && ++miss > 400) break; }
  }
  console.log('errors', B.errors.length, B.errors.slice(0, 4), ((Date.now() - t0) / 1000).toFixed(0) + ' s');
} finally { await B.close(); } process.exit(0);
