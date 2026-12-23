// One browser, many stills. node tools/bl/earth_shots.mjs --views a,b --out dir/prefix [--spawn return] [--w 960 --h 540] [--cam 'name:x,y,z,yaw,pitch,fov;...'] [--js "code, g = window.__g"]
import { open, args, ROOT } from '../browser.mjs';
const a = args(), B = await open({ w: +(a.w || 960), h: +(a.h || 540), query: `scene=earth&quality=${a.quality || 'high'}${a.spawn ? '&spawn=' + a.spawn : ''}` }); if (B.fail) { await B.close(); process.exit(1); }
const names = a.views ? a.views === 'all' ? await B.p.evaluate(() => Object.keys(window.__g.inst.views)) : a.views.split(',') : [];
if (a.cam) for (const c of a.cam.split(';')) { const [n, v] = c.split(':'), q = v.split(',').map(Number); await B.p.evaluate((n, q) => { const V = window.__g.inst.views; V[n] = { pos: q.slice(0, 3), yaw: q[3], pitch: q[4], fov: q[5] }; }, n, q); names.push(n); }
await B.p.evaluate(() => window.__g.steps(.3, .1)); if (a.js) console.log('js', JSON.stringify(await B.p.evaluate(`(async()=>{const g=window.__g;${a.js}})()`)));
for (const n of names) { await B.p.evaluate(async (v) => { const g = window.__g; g.view(v); await g.steps(.1, .05); g.view(v); g.engine.resetExposure = true; }, n); console.log(n, JSON.stringify(await B.shot(`${ROOT}/shots/${a.out || 'earth'}_${n}.jpg`))); }
await B.close(); process.exit(0);
