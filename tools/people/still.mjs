// Do standing people live without sliding? Stands two metres from each and records feet, hip, chest and head for some seconds.
//   node tools/people/still.mjs <scene> <id,id|all> [--secs 14] [--view name]      prints, per person: how far each foot wandered while it bore weight, the fastest a foot moved, and how far hip, chest and head moved
import { open, args, ROOT } from '../browser.mjs';
const a = args(), [scene, ids = 'all'] = a._, W = +(a.w || 1920), H = +(a.h || 1080), OUT = process.env.LOM_SHOTS || ROOT + '/shots', t0 = Date.now(), T = () => ((Date.now() - t0) / 1000).toFixed(0) + 's';
const B = await open({ w: W, h: H, query: `scene=${scene}&quality=${a.quality || 'high'}&${a.q || ''}`, verbose: !!a.verbose }); console.log('loaded', T());
try { if (!B.fail) {
  if (a.view) await B.p.evaluate((v) => window.__g.view(v), a.view);
  await B.p.evaluate(() => window.__g.steps(1, 1 / 20));
  const list = await B.p.evaluate((ids) => { const all = window.__g.ctx.people.all(); return all.map((p, k) => ({ id: p.id, k })).filter((p) => ids === 'all' || ids.split(',').includes(p.id)); }, ids), seen = {};
  for (const { id, k } of list) { if (seen[id] && !a.each) continue; seen[id] = (seen[id] || 0) + 1;
    const r = await B.p.evaluate(async ({ k, secs }) => {
      const g = window.__g, p = g.ctx.people.all()[k], V = g.ctx.THREE.Vector3, Q = g.ctx.THREE.Quaternion; if (!p || p.def.suited) return null; for (let o = p.root; o; o = o.parent) o.visible = true;
      const aim = () => { p.root.updateMatrixWorld(true); const h = p.headPos(new V()), q = p.root.getWorldQuaternion(new Q()), e = h.clone().add(new V(.6, 0, -1.9).applyQuaternion(q)), d = h.clone().sub(e); g.inst.views.cam = { pos: e.toArray(), yaw: Math.atan2(-d.x, -d.z), pitch: 0, fov: 50 }; g.view('cam'); }; aim(); await g.steps(2, 1 / 30); aim();
      const bones = p.meshes.find((m) => m.skeleton).skeleton.bones, f = (n) => bones.find((b) => b.name.replace(/[ _]/g, '') === 'Bip01' + n), B = ['LFoot', 'RFoot', 'Pelvis', 'Spine2', 'Head', 'LHand', 'RHand'].map(f), miss = B.map((b, i) => (b ? '' : i)).join(''); if (miss) return 'no bones ' + miss + ' ' + bones.map((b) => b.name).join(' ');
      const R = [], clips = new Set(); for (let i = 0; i < secs * 30; i++) { await g.steps(1 / 30, 1 / 30); clips.add(p.clip.name); R.push(B.map((b) => b.getWorldPosition(new V()))); }
      const span = (j) => { let m = 0; for (let i = 0; i < R.length; i += 5) for (let q = 0; q < i; q += 5) m = Math.max(m, Math.hypot(R[i][j].x - R[q][j].x, R[i][j].z - R[q][j].z)); return m * 1000; };
      const slide = (j) => { const y0 = Math.min(...R.map((r) => r[j].y)); let s = 0, mx = 0, jump = 0; for (let i = 1; i < R.length; i++) { const d = Math.hypot(R[i][j].x - R[i - 1][j].x, R[i][j].z - R[i - 1][j].z); if (R[i][j].y < y0 + 0.012) { s += d; mx = Math.max(mx, d * 30); } jump = Math.max(jump, R[i][j].distanceTo(R[i - 1][j])); } return [s * 1000, mx * 100]; }; let jerk = 0; for (let i = 1; i < R.length; i++) jerk = Math.max(jerk, R[i][4].distanceTo(R[i - 1][4]) * 30);
      const a = slide(0), b = slide(1); return `walk ${p.walking ? 1 : 0} ${p.pose.padEnd(8)} feet on the floor slid ${a[0].toFixed(0)}/${b[0].toFixed(0)} mm (fastest ${Math.max(a[1], b[1]).toFixed(1)} cm/s)  hip ${span(2).toFixed(0)}  chest ${span(3).toFixed(0)}  head ${span(4).toFixed(0)}  hands ${span(5).toFixed(0)}/${span(6).toFixed(0)} mm  fastest head ${(jerk * 100).toFixed(0)} cm/s  ${[...clips].join(' ')}`;
    }, { k, secs: +(a.secs || 14) }); if (r) console.log(id.padEnd(11), r);
  }
} } finally { await B.close(); } console.log('errors', B.errors.length, T()); process.exit(0);
