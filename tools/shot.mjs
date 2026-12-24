// node tools/shot.mjs <scene> <view|all|v1,v2> [--w 960 --h 540] [--t secondsToSimulateFirst] [--q 'k=v&k=v'] [--quality high] [--cam x,y,z,yaw,pitch[,fov]] [--js "code run before shooting; g = window.__g"] [--out name]
import { open, args, ROOT } from './browser.mjs';
const a = args(), [scene, view = 'all'] = a._; const W = +(a.w || 960), H = +(a.h || 540); const t0 = Date.now();
const B = await open({ w: W, h: H, query: `scene=${scene}&quality=${a.quality || 'high'}&${a.q || ''}`, verbose: !!a.verbose });
try { if (!B.fail) {
  console.log('loaded in', ((Date.now() - t0) / 1000).toFixed(1), 's');
  if (a.t) await B.p.evaluate((t) => window.__g.steps(t, 1 / 20), +a.t);
  if (a.js) console.log('js ->', JSON.stringify(await B.p.evaluate(`(async()=>{const g=window.__g; ${a.js}})()`)));
  const names = a.cam ? ['cam'] : view === 'all' ? await B.p.evaluate(() => Object.keys(window.__g.inst.views)) : view.split(',');
  if (view === 'all' && /phase=landing/.test(a.q || '')) names.reverse(); // the launch views let go of the landing's ground, so its own views come first
  let wrong = false, skipped = []; B.p.on('console', (m) => { if (/open with \?phase/.test(m.text())) wrong = true; });
  for (const n of names) { wrong = false;
    if (a.cam) await B.p.evaluate((c) => { window.__g.inst.views.cam = { pos: c.slice(0, 3), yaw: c[3] || 0, pitch: c[4] || 0, fov: c[5] }; }, a.cam.split(',').map(Number));
    if (n !== 'player') await B.p.evaluate((v) => { window.__g.view(v); }, n);
    if (wrong) { skipped.push(n); continue; } // it would have been a picture of the cabin under a false name
    const f = `${process.env.LOM_SHOTS || ROOT + '/shots'}/${a.out || scene}_${n}.jpg`; const i = await B.shot(f); console.log(f, JSON.stringify(i)); } if (skipped.length) console.log('NOT TAKEN, they need another ?phase (--q phase=landing or --q phase=reentry):', skipped.join(' ')); }
} finally { await B.close(); } console.log('total', ((Date.now() - t0) / 1000).toFixed(1), 's'); process.exit(B.fail ? 1 : 0);
