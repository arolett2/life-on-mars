// Photographs people where they stand.  node tools/people/look.mjs <scene> <id,id..> [--mode face,full,three,side,bust] [--t s] [--talk 1] [--out prefix] [--q ..] [--n frames --every s] [--pre "js"]
import { open, args, ROOT } from '../browser.mjs';
const a = args(), [scene, ids = 'all'] = a._; const W = +(a.w || 960), H = +(a.h || 540), t0 = Date.now(), T = () => ((Date.now() - t0) / 1000).toFixed(0) + 's';
const B = await open({ w: W, h: H, query: `scene=${scene}&quality=${a.quality || 'high'}&${a.q || ''}`, verbose: !!a.verbose }); console.log('loaded', T());
try { if (!B.fail) {
  if (a.t) await B.p.evaluate((t) => window.__g.steps(t, 1 / 20), +a.t);
  if (a.pre) console.log(JSON.stringify(await B.p.evaluate(`(async()=>{const g=window.__g,P=g.ctx.people;${a.pre}})()`)));
  const list = await B.p.evaluate((ids) => window.__g.ctx.people.all().filter((p) => ids === 'all' || ids.split(',').includes(p.id)).map((p, i) => ({ id: p.id, k: window.__g.ctx.people.all().indexOf(p) })), ids);
  const seen = {};
  for (const { id, k } of list) { if (seen[id] && !a.every_one) continue; seen[id] = 1;
    for (const mode of (a.mode || 'face').split(',')) {
      const info = await B.p.evaluate(({ k, mode, talk, dist }) => {
        const g = window.__g, p = g.ctx.people.all()[k], V = g.ctx.THREE.Vector3; if (!p) return null; let hide = p.root; while (hide) { hide.visible = true; hide = hide.parent; } p.root.updateMatrixWorld(true);
        const h = p.headPos(new V()), q = p.root.getWorldQuaternion(new g.ctx.THREE.Quaternion()), f = new V(0, 0, -1).applyQuaternion(q), r = new V(1, 0, 0).applyQuaternion(q);
        const M = { face: [1.2, .18, 0, 30, 0], close: [.55, .1, 0, 30, 0], bust: [1.2, .35, .03, 55, -.18], three: [.95, .75, 0, 34, 0], side: [.1, 1.1, 0, 34, 0], hair: [.5, .15, .28, 34, 0], full: [2.5, .7, -.15, 48, -.85], fullside: [.6, 2.6, -.15, 48, -.85], back: [-2.4, .9, 0, 48, -.8], eye: [.33, .05, .0, 26, .03] }[mode];
        const at = h.clone(); at.y += M[4]; const base = Math.atan2(M[1], M[0]), D = Math.hypot(M[0], M[1]), ray = new g.ctx.THREE.Raycaster(), wall = []; g.inst.scene.traverseVisible((o) => { if (o.isMesh && !o.isSkinnedMesh && o.material && !o.material.transparent) { let q = o; while (q) { if (q.userData.person) return; q = q.parent; } wall.push(o); } });
        const others = g.ctx.people.all().filter((x) => x !== p).map((x) => x.headPos(new V())); let c = null, best = -1; // nearest clear angle
        for (const k of [1, .8]) for (const da of [0, .3, -.3, .6, -.6, .9, -.9, 1.3, -1.3]) { const a = base + da, e = h.clone().addScaledVector(f, Math.cos(a) * D * k).addScaledVector(r, Math.sin(a) * D * k); e.y += M[2]; let n = 0; for (const y of mode.startsWith('full') ? [0, -.4, -.8, -1.2] : [0]) { const to = h.clone(); to.y += y; const dir = to.sub(e), L = dir.length(); ray.set(e, dir.normalize()); ray.far = L - .12; ray.near = .02; if (!ray.intersectObjects(wall, false).length) n += y ? 1 : 3; } for (const o of others) if (o.distanceTo(e) < .7) n -= 2; if (n > best) { best = n; c = e; } }
        const d = at.clone().sub(c);
        g.inst.views.cam = { pos: c.toArray(), yaw: Math.atan2(-d.x, -d.z), pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)), fov: M[3] };
        g.view('cam'); if (talk) p.talk('and then we walked out, all four of us'); g.steps(talk ? .9 : 1.2, 1 / 30); g.view('cam');
        let tr = 0, dc = 0, dv = 0; p.root.traverseVisible((m) => { if (m.isMesh) { dc++; tr += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3; } }); return { anim: p.anim, clip: p.clip.name, tr, dc, lod: p.lod };
      }, { k, mode, talk: a.talk });
      for (let i = 0; i < +(a.n || 1); i++) { if (i) await B.p.evaluate((d) => { window.__g.steps(d, 1 / 30); window.__g.view('cam'); }, +(a.every || .5)); const f = `${ROOT}/shots/r3/people/${a.out || scene}_${id}_${mode}${a.n ? '_' + i : ''}.jpg`; const s = await B.shot(f); console.log(f.replace(ROOT + '/shots/r3/people/', ''), JSON.stringify({ ...info, ...s }), T()); }
    } }
} } finally { await B.close(); } console.log('errors', B.errors.length, T()); process.exit(0);
