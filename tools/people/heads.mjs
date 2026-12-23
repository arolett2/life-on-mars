// Walks round the heads of a scene and photographs them from as near as a player gets.
//   node tools/people/heads.mjs <scene> <id,id|all> [--mode front,three,side,back,top,eye,walk] [--out prefix] [--w 1920 --h 1080] [--n 3 --every .3] [--each 1 (every copy, not one per id)] [--pre "js"] [--q ..] [--light day|lamp]
// LOM_SHOTS is the folder. Angles are taken from where the head really points, not from the body; the eyes follow the camera as in play.
import { open, args, ROOT } from '../browser.mjs';
const a = args(), [scene, ids = 'all'] = a._, W = +(a.w || 1920), H = +(a.h || 1080), OUT = process.env.LOM_SHOTS || ROOT + '/shots', t0 = Date.now(), T = () => ((Date.now() - t0) / 1000).toFixed(0) + 's';
const B = await open({ w: W, h: H, query: `scene=${scene}&quality=${a.quality || 'high'}&${a.q || ''}`, verbose: !!a.verbose }); console.log('loaded', T());
try { if (!B.fail) {
  if (a.view) await B.p.evaluate((v) => window.__g.view(v), a.view);
  await B.p.evaluate(() => window.__g.steps(1, 1 / 20));
  if (a.pre) console.log(JSON.stringify(await B.p.evaluate(`(async()=>{const g=window.__g,P=g.ctx.people;${a.pre}})()`)));
  await B.p.waitForFunction((ids) => { const h = window.__g.ctx.people.all().map((p) => p.id); return ids === 'all' ? h.length : ids.split(',').every((i) => h.includes(i)); }, ids, { timeout: 60000 }).catch(() => console.log('MISSING: not all of ' + ids + ' ever came into the scene'));
  const list = await B.p.evaluate((ids) => { const all = window.__g.ctx.people.all(); return all.map((p, k) => ({ id: p.id, k })).filter((p) => ids === 'all' || ids.split(',').includes(p.id)); }, ids), seen = {};
  for (const { id, k } of list) { if (seen[id] && !a.each) continue; seen[id] = (seen[id] || 0) + 1;
    for (const mode of (a.mode || 'front,three,side,back').split(',')) {
      const info = await B.p.evaluate(async ({ k, mode, fov }) => {
        const g = window.__g, p = g.ctx.people.all()[k], V = g.ctx.THREE.Vector3, Q = g.ctx.THREE.Quaternion; if (!p) return null; for (let o = p.root; o; o = o.parent) o.visible = true;
        const M = { front: [0, .62, .02, 32], three: [.75, .62, .03, 32], threeL: [-.75, .62, .03, 32], side: [1.57, .62, .02, 32], sideL: [-1.57, .62, .02, 32], back: [3.05, .62, .04, 32], rear: [2.35, .62, .05, 32], top: [.5, .60, .30, 34], low: [.4, .6, -.12, 34], eye: [.12, .30, .0, 26], bust: [.35, 1.15, .0, 48, -.17], full: [.3, 2.6, -.1, 48, -.75], fullside: [1.4, 2.6, -.1, 48, -.75], hands: [.45, 1.0, -.15, 40, -.62], neck: [.6, .5, -.05, 34, -.13], neckback: [2.7, .5, .02, 34, -.12] }[mode];
        const aim = () => { p.root.updateMatrixWorld(true); const h = p.headPos(new V()), q = p.root.getWorldQuaternion(new Q()), f = new V(0, 0, -1).applyQuaternion(q), r = new V(1, 0, 0).applyQuaternion(q), e = h.clone().addScaledVector(f, Math.cos(M[0]) * M[1]).addScaledVector(r, Math.sin(M[0]) * M[1]); e.y += M[2]; const at = h.clone(); at.y += (M[4] || 0) + (mode === 'eye' ? -.01 : 0); const d = at.sub(e); g.inst.views.cam = { pos: e.toArray(), yaw: Math.atan2(-d.x, -d.z), pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)), fov: fov || M[3] }; g.view('cam'); };
        aim(); await g.steps(1.4, 1 / 30); aim(); await g.steps(0.4, 1 / 30); aim(); window.__aim = aim; let tr = 0, dc = 0; p.root.traverseVisible((m) => { if (m.isMesh) { dc++; tr += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3 * (m.count ?? 1); } }); return { anim: p.clip.name, pose: p.pose, tr, dc };
      }, { k, mode, fov: +a.fov || 0 });
      for (let i = 0; i < +(a.n || 1); i++) { if (i) await B.p.evaluate(async (d) => { await window.__g.steps(d, 1 / 60); window.__aim(); }, +(a.every || .3)); const f = `${OUT}/${a.out || scene}_${id}${seen[id] > 1 ? seen[id] : ''}_${mode}${a.n ? '_' + i : ''}.jpg`, s = await B.shot(f); console.log(f.split('/').pop(), JSON.stringify({ ...info, ...s }), T()); }
    } }
} } finally { await B.close(); } console.log('errors', B.errors.length, T()); process.exit(0);
