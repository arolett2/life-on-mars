// The works tram of Novy Rassvet: a cab one can look into with somebody at the lever, wheels that run on the rail, and a driver who stops for people on the track.
// The body and the load come from the baked set; windows are cut into its cab here. Local axes: the cab is at -z, y up, rails at x = -/+ .72.
import * as THREE from 'three';
import { applyProbe, cloneMaterial } from '../core/shading.js';
import { sink, inkMaterial } from './earth/yard.js';
import { tube } from './earth/props.js';
import { notch } from './city_doors.js';
import { wear } from '../lib/people/wardrobe.js';

const TAU = Math.PI * 2, HALF = 2.68, RUB = ['0d0d0e', .85], DK = ['191a1b', .75], ST = ['6f7376', 1.42], CREAM = ['b9ae92', .55];
// openings of the cab: [x0, y0, z0, x1, y1, z1] through its walls (outer skin at x = 1.02, z = -2.55 and -.90)
const FRONT = [[-.86, 1.40, -.05, 2.16], [.05, 1.40, .86, 2.16]], SIDE = [[-2.30, 1.38, -1.72, 2.14], [-1.64, 1.38, -1.12, 2.14]], BACK = [[-.72, 1.55, -.05, 2.12], [.05, 1.55, .72, 2.12]];

function cab(g, pane) {
  const x = .965, z0 = -2.495, z1 = -.955, y0 = .66, y1 = 2.33, wall = [.52, .50, .47];
  // lining: every wall is a grid with its openings left out, darker towards the floor and the corners
  const lining = (at, us, vs, open, ink) => { g.ink(...ink); for (let i = 0; i + 1 < us.length; i++) for (let j = 0; j + 1 < vs.length; j++) { const u = (us[i] + us[i + 1]) / 2, v = (vs[j] + vs[j + 1]) / 2; if (open.some((o) => u > o[0] && u < o[2] && v > o[1] && v < o[3])) continue; const k = (y) => wall.map((c) => c * (.34 + .66 * Math.min(1, Math.max(0, (y - y0) / 1.1)))); g.quad(at(us[i], vs[j]), at(us[i + 1], vs[j]), at(us[i + 1], vs[j + 1]), at(us[i], vs[j + 1]), k(vs[j]), k(vs[j + 1])); } };
  const grid = (a, b, open, k) => [...new Set([a, b, ...open.flatMap((o) => [o[k], o[k + 2]])])].sort((p, q) => p - q), low = ['5c6a5c', .5];
  const walls = [[(u, v) => [u, v, z0], -x, x, FRONT, 0], [(u, v) => [u, v, z1], x, -x, BACK, 1], [(u, v) => [-x, v, u], z1, z0, SIDE, 1], [(u, v) => [x, v, u], z0, z1, SIDE, 0]];
  for (const [at, a, b, open, back] of walls) { const us = grid(Math.min(a, b), Math.max(a, b), open, 0); if (back) us.reverse(); lining(at, us, [y0, 1.18, ...grid(1.18, y1, open, 1).slice(1)], open, CREAM); }
  g.ink(...low); for (const s of [-1, 1]) { const q = s * (x - .004); s > 0 ? g.quad([q, y0, z0], [q, y0, z1], [q, 1.18, z1], [q, 1.18, z0], .3, .55) : g.quad([q, y0, z1], [q, y0, z0], [q, 1.18, z0], [q, 1.18, z1], .3, .55); }
  g.ink('3a3733', .8); g.quad([-x, y0, z1], [x, y0, z1], [x, y0, z0], [-x, y0, z0], .5); g.ink('c4bca8', .6); g.quad([-x, y1, z0], [x, y1, z0], [x, y1, z1], [-x, y1, z1], .62);
  // reveals 6 cm deep, a rubber round every pane outside and in
  const frame = (at, o, d) => { const [a, b, c, e] = o, W = .02, ring = (k, h) => [[a - k, b - k], [c + k, b - k], [c + k, e + k], [a - k, e + k], [a - k, b - k]].map(([u, v]) => at(u, v, h)); g.ink(...RUB); const R = [ring(W, -.008), ring(W * .6, -.014), ring(-.004, -.012), ring(-.012, .004), ring(-.012, d - .004), ring(-.004, d + .012), ring(W, d + .006)]; for (let i = 0; i + 1 < R.length; i++) for (let j = 0; j < 4; j++) g.quad(R[i][j], R[i][j + 1], R[i + 1][j + 1], R[i + 1][j], 1); pane([[a, b], [c, b], [c, e], [a, e]].map(([u, v]) => at(u, v, d * .4))); };
  for (const o of FRONT) frame((u, v, d) => [-u, v, -2.552 + d], o, .06); for (const o of BACK) frame((u, v, d) => [u, v, -.898 - d], o, .06);
  for (const o of SIDE) { frame((u, v, d) => [1.022 - d, v, -3.42 - u + 0], [-3.42 - o[2], o[1], -3.42 - o[0], o[3]], .06); frame((u, v, d) => [-1.022 + d, v, u], o, .06); }
  // desk along the front: gauges, a drum controller with its lever, brake wheel, a clipboard and a mug
  g.ink('3f4a44', .5); g.box(-.94, .66, -2.49, .94, 1.12, -2.20, .55); g.ink('23282a', .55); g.quad([-.94, 1.12, -2.18], [.94, 1.12, -2.18], [.94, 1.26, -2.485], [-.94, 1.26, -2.485], .9); g.box(-.94, 1.09, -2.20, .94, 1.12, -2.17, .7);
  for (const [gx, r, a] of [[-.42, .062, .8], [-.26, .062, 2.0], [-.10, .045, .3]]) { const c = [gx, 1.196, -2.342], n = new THREE.Vector3(0, .909, .417), e = new THREE.Vector3(0, .417, -.909), p = (q, t, h) => [c[0] + Math.cos(t) * q, c[1] + e.y * Math.sin(t) * q + n.y * h, c[2] + e.z * Math.sin(t) * q + n.z * h], ring = (q, h) => Array.from({ length: 21 }, (_, i) => p(q, i / 20 * TAU, h)); g.ink(...ST); g.skin([ring(r * 1.14, 0), ring(r * 1.1, .016), ring(r, .016), ring(r, .008)]); g.ink('d8d2bd', .4); g.skin([ring(r, .008), ring(.001, .008)]); g.ink('111111', .5); for (let i = 0; i < 9; i++) { const t = -.6 + i * .54; g.quad(p(r * .74, t - .03, .009), p(r * .92, t - .02, .009), p(r * .92, t + .02, .009), p(r * .74, t + .03, .009)); } g.quad(p(.006, a - 1.57, .011), p(r * .8, a, .011), p(r * .8, a + .02, .011), p(.006, a + 1.57, .011)); }
  g.ink('7d1410', .3); g.box(.52, 1.19, -2.37, .56, 1.225, -2.33); g.ink('2f7a3c', .3); g.box(.62, 1.19, -2.37, .66, 1.225, -2.33); g.ink('c9921e', .3); g.box(.72, 1.19, -2.37, .76, 1.225, -2.33); g.ink('d9d2c0', .8); g.quad([.10, 1.205, -2.24], [.31, 1.205, -2.24], [.31, 1.262, -2.44], [.10, 1.262, -2.44], .8);
  g.at(new THREE.Matrix4().makeTranslation(.34, 0, -2.0)); const cyl = (r, h0, h1, k = 1) => { const ring = (q, y) => Array.from({ length: 19 }, (_, i) => [Math.cos(-i / 18 * TAU) * q, y, Math.sin(-i / 18 * TAU) * q]); g.skin([ring(r, h0), ring(r, h1), ring(r * .92, h1 + .012), ring(.001, h1 + .014)], (p) => k * (.5 + .5 * Math.min(1, (p.y - .6) / .5))); };
  g.ink('2c3a35', .4); cyl(.115, .66, 1.02); g.ink('9a7b3a', 1.35); cyl(.05, 1.02, 1.05); tube(g, [[0, 1.05, 0], [-.05, 1.07, .06], [-.13, 1.075, .11]], .011, 7); g.ink('101010', .5); tube(g, [[-.13, 1.07, .11], [-.13, 1.16, .11]], .017, 8); g.at(new THREE.Matrix4());
  // seat on a post, a coat hook with a jacket's worth of shade behind it, the lamp in the ceiling
  g.ink(...DK); g.box(-.05, .66, -1.52, .05, 1.06, -1.42, .6); g.ink('4a2a1e', .55); g.box(-.21, 1.06, -1.69, .21, 1.125, -1.27, .8); g.ink(...DK); for (const y of [1.24, 1.34]) g.box(-.97, y, -1.09, .97, y + .02, -1.07, .8);
  g.ink('0f0f10', .6); g.box(-.35, 2.30, -2.05, .35, 2.33, -1.35);
  // outside: gutter, wipers, grab rails, steps, mirrors, air horn
  g.ink(...DK); for (const s of [-1, 1]) { const c = s * .46; g.box(c - .006, 1.44, -2.578, c + .006, 1.92, -2.57); g.box(c - .012, 1.40, -2.585, c + .012, 1.43, -2.556); const X = [s * 1.02, s * 1.09].sort((a, b) => a - b); tube(g, [[s * 1.02, 1.06, -1.02], [s * 1.075, 1.08, -1.02], [s * 1.075, 1.9, -1.02], [s * 1.02, 1.92, -1.02]], .012, 7); g.box(X[0] - (s < 0 ? .06 : 0), .40, -1.46, X[1] + (s > 0 ? .06 : 0), .415, -1.10, .8); g.box(X[0], .40, -1.46, X[1], .64, -1.44, .7); g.box(X[0], .40, -1.12, X[1], .64, -1.10, .7); tube(g, [[s * 1.0, 1.95, -2.50], [s * 1.16, 1.97, -2.62], [s * 1.2, 1.94, -2.64]], .009, 6); const m = [s * 1.12, s * 1.27].sort((a, b) => a - b); g.box(m[0], 1.68, -2.66, m[1], 1.95, -2.635); }
  g.ink('8d979d', .06); for (const s of [-1, 1]) { const m = [s * 1.13, s * 1.26].sort((a, b) => a - b); g.quad([m[0], 1.69, -2.633], [m[1], 1.69, -2.633], [m[1], 1.94, -2.633], [m[0], 1.94, -2.633]); }
  // door seams in the sides, the works number, buffer beam with a hook
  for (const s of [-1, 1]) for (const z of [-1.69, -1.09]) { g.ink('120d0b', .9); const X = s * 1.0235; const q = [z - .005, z + .005]; s > 0 ? g.quad([X, .66, q[1]], [X, .66, q[0]], [X, 2.30, q[0]], [X, 2.30, q[1]]) : g.quad([X, .66, q[0]], [X, .66, q[1]], [X, 2.30, q[1]], [X, 2.30, q[0]]); }
  for (const [z, s] of [[-2.6, -1], [2.6, 1]]) { g.ink('26221f', .7); const Z = [z, z + s * .05].sort((a, b) => a - b); g.box(-1.0, .36, Z[0], 1.0, .58, Z[1], .8); g.ink(...ST); const H = [z + s * .05, z + s * .14].sort((a, b) => a - b); g.box(-.05, .42, H[0], .05, .50, H[1], .7); g.ink('b8862c', .5); for (let i = 0; i < 9; i++) { const a = -.98 + i * .22, zz = z + s * .0505; const P = [[a, .37, zz], [a + .10, .37, zz], [a + .17, .57, zz], [a + .07, .57, zz]]; s > 0 ? g.quad(...P) : g.quad(...P.reverse()); } }
}
// one axle with two flanged wheels, its middle at the origin: worn bright where it runs, greasy black elsewhere
function axle(g) {
  const seg = 40; for (const s of [-1, 1]) { const ring = (r, x) => Array.from({ length: seg + 1 }, (_, i) => { const t = i / seg * TAU * s; return [s * x, Math.cos(t) * r, Math.sin(t) * r]; }), S = (P, k) => g.skin(P.map(([r, x]) => ring(r, x)), k);
    g.ink('3a3531', .62); S([[.045, .60], [.09, .60], [.10, .63], [.265, .655], [.315, .652]]); g.ink('6d6a66', 1.3); S([[.315, .652], [.322, .662], [.315, .674], [.298, .682], [.293, .76], [.288, .775]]); g.ink('3a3531', .62); S([[.288, .775], [.245, .778], [.235, .755], [.215, .738]]); g.ink('2f2a27', .7); S([[.215, .738], [.12, .728], [.105, .765], [.085, .79], [.05, .795], [.001, .796]]);
    g.ink('0a0908', .95); for (let i = 0; i < 6; i++) { const t = (i + .5) / 6 * TAU, c = [Math.cos(t) * .168, Math.sin(t) * .168], id = [g.vert([s * .7355, ...c], [s, 0, 0])]; for (let j = 0; j <= 10; j++) { const u = j / 10 * TAU * s; id.push(g.vert([s * .7355, c[0] + Math.cos(u) * .032, c[1] + Math.sin(u) * .032], [s, 0, 0])); } for (let j = 1; j <= 10; j++) g.tri(id[0], id[j], id[j + 1]); } }
  g.ink('2a2623', .7); const r0 = (x) => Array.from({ length: 13 }, (_, i) => [x, Math.cos(i / 12 * TAU) * .045, Math.sin(i / 12 * TAU) * .045]); g.skin([r0(-.62), r0(.62)]);
}
// axle boxes, leaf springs and brake blocks between wheel and frame
function gear(g, z) {
  for (const s of [-1, 1]) { const X = (a, b) => [s * a, s * b].sort((p, q) => p - q), b = (x, y, zz, h, d, k = 1) => g.box(x[0], y, z + zz - d, x[1], y + h, z + zz + d, k); g.ink('2b2622', .7); b(X(.80, .90), .22, 0, .16, .085, .9); b(X(.90, .925), .245, 0, .11, .055); g.ink('241f1c', .6); for (let i = 0; i < 5; i++) b(X(.815, .885), .385 + i * .013, 0, .011, .34 - i * .058, .9 - i * .06); b(X(.80, .90), .38, 0, .075, .025); for (const q of [-.35, .35]) b(X(.82, .88), .38, q, .05, .018); g.ink('4a3a30', .85); for (const q of [-1, 1]) { b(X(.68, .765), .22, q * .325, .16, .018, .8); g.ink('241f1c', .7); b(X(.70, .74), .36, q * .345, .10, .012); } }
}

export async function createTram(ctx, scene, { tram, path, probe, folk, player, V }) {
  const own = [], keep = (m) => { own.push(m); return m; }, C = (l, b) => l.concat(b);
  const holes = [...FRONT.map(([a, b, c, d]) => [a, b, -2.7, c, d, -2.4]), ...BACK.map(([a, b, c, d]) => [a, b, -1.05, c, d, -.8]), ...SIDE.flatMap(([a, b, c, d]) => [[.9, b, a, 1.1, d, c], [-1.1, b, a, -.9, d, c]])];
  for (const o of [...tram.children]) { const n = o.material.name || '', k = o.name + n; if (/glass/.test(k)) { o.removeFromParent(); continue; } if (/metal_painted/.test(k)) notch(o, holes); if (/metal_dark/.test(k)) notch(o, [-1.8, 1.8].flatMap((z) => [-1, 1].map((s) => [Math.min(s * .64, s * .80), -.05, z - .32, Math.max(s * .64, s * .80), .41, z + .32]))); }
  const g = sink(), P = []; cab(g, (q) => P.push(q)); for (const z of [-1.8, 1.8]) gear(g, z); const mat = keep(inkMaterial(probe.texture)); const body = new THREE.Mesh(g.geometry(), mat); body.name = 'tram_cab'; body.receiveShadow = true; tram.add(body);
  const a = sink(); axle(a); const ag = a.geometry(), axles = [-1.8, 1.8].map((z) => { const m = new THREE.Mesh(ag, mat); m.position.set(0, .295, z); m.name = 'tram_axle'; m.receiveShadow = true; tram.add(m); return m; });
  const pg = new THREE.BufferGeometry(), pp = [], pn = [], pu = [], e1 = new THREE.Vector3(), e2 = new THREE.Vector3(); for (const q of P) { const [A, B, D, E] = q; e1.fromArray(B).sub(e2.fromArray(A)); e2.fromArray(E).sub(new THREE.Vector3(...A)); e1.cross(e2).normalize(); pp.push(...A, ...B, ...D, ...A, ...D, ...E); pu.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1); for (let i = 0; i < 6; i++) pn.push(...e1.toArray()); }
  pg.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3)); pg.setAttribute('normal', new THREE.Float32BufferAttribute(pn, 3)); pg.setAttribute('uv', new THREE.Float32BufferAttribute(pu, 2)); const gm = keep(cloneMaterial(ctx.mats.getMat('glass'))); gm.side = THREE.DoubleSide; gm.envMap = probe.texture; const panes = new THREE.Mesh(pg, gm); panes.name = 'tram_glass'; panes.renderOrder = 2; panes.receiveShadow = true; tram.add(panes);
  const lamp = new THREE.Mesh(new THREE.PlaneGeometry(.6, .5).rotateX(Math.PI / 2).translate(0, 2.298, -1.7), keep(new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.5, 1.6) }))); lamp.name = 'tram_lamp'; tram.add(lamp);
  // ---- the driver, turned to where the tram is going
  let man = null; try { man = await ctx.people.spawnPerson(ctx, 'crew_03', { pos: [0, .66, -1.46], yaw: 0, anim: 'sit', seat: .465, parent: tram, probe, shadow: false }); wear(man, 1); } catch (e) { console.warn('tram driver', e.message); }

  const rail = new THREE.CatmullRomCurve3(path.filter((_, i) => i % 3 === 0 || i === path.length - 1).map((p) => V(...p))), len = rail.getLength(), S = { s: 74, v: 0, dir: -1, wait: 0, stopped: 0, ring: 0 }; rail.arcLengthDivisions = 900; rail.updateArcLengths();
  const TAB = Array.from({ length: Math.ceil(len / .4) + 1 }, (_, i) => rail.getPointAt(Math.min(1, i * .4 / len))), at = (s) => TAB[Math.max(0, Math.min(TAB.length - 1, Math.round(s / .4)))], t0 = new THREE.Vector3(), cam = ctx.engine.camera;
  // metres of free track in front of whichever end leads; somebody beside the rails does not count
  const free = () => { let best = 99, who = null; const nose = S.s + HALF * S.dir; const test = (p, r) => { const dx = p.x - tram.position.x, dz = p.z - tram.position.z; if (dx * dx + dz * dz > 170 || Math.abs(p.y - tram.position.y) > 1.6) return; for (let k = -1.2; k < 10; k += .4) { const q = at(nose + k * S.dir); if ((q.x - p.x) ** 2 + (q.z - p.z) ** 2 < r * r) { if (k < best) { best = k; who = p; } return; } } };
    if (player.mode === 'walk') test(player.pos, 1.45); for (const p of folk) if (p !== man && p.root.visible !== undefined) test(p.root.position, 1.3); return [best, who]; };
  let bell = null;
  const api = { state: S, body: tram, man,
    move(dt) { const T = S; let vt = 0; const end = T.dir > 0 ? len - 4 : 24, left = Math.abs(end - T.s), [gap, who] = free();
      if (T.wait > 0) { T.wait -= dt; T.v = 0; if (T.wait <= 0 && gap < 6) T.wait = .5; } else {
        vt = Math.min(3.2, .25 + left * .35, Math.sqrt(2 * .9 * Math.max(0, gap - 1.5))); if (gap < 1.7) vt = 0; T.v += Math.max(-(gap < 1 ? 7 : 2.4) * dt, Math.min((T.stopped > 0 ? .35 : .7) * dt, vt - T.v)); if (T.v < .02 && vt === 0) { T.v = 0; T.stopped = 1.2; } else if (T.stopped > 0) { T.stopped -= dt; }
        if (gap < 8 && who === player.pos && T.ring <= 0 && T.v > .3) { T.ring = 9; bell?.(tram.position); } T.s += T.v * dt * T.dir; if (left < .15) { T.wait = T.dir > 0 ? 16 : 11; T.dir *= -1; T.v = 0; } }
      T.ring -= dt; if (man) { const y = T.dir > 0 ? 0 : Math.PI; if (T.wait > 0 && T.wait < 6 && man.wantYaw == null && Math.abs(Math.cos(man.yaw) - Math.cos(y)) > .01) man.face(y); else if (T.wait <= 0 && T.first === undefined) { man.place(null, y); } T.first = 1; const d = cam.position.distanceToSquared(tram.position); man.root.visible = d < 2000; if (gap < 7 && who && T.v < 2.5) { if (!T.eye) { T.eye = 1; man.lookAt([who.x, who.y + 1.5, who.z]); } } else if (T.eye) { T.eye = 0; man.lookAt(null); } }
      const u = T.s / len; rail.getPointAt(u, tram.position); rail.getTangentAt(u, t0); tram.rotation.set(0, Math.atan2(-t0.x, -t0.z), 0); T.roll = (T.roll || 0) - T.v * dt * T.dir / .295; for (const m of axles) m.rotation.x = T.roll; },
    // for somebody on foot at p, heading `yaw`: true while the tram is about to pass where the next steps lead
    crossing(p, yaw) { if (S.wait > 0 || S.v < .15) return false; const dx = p.x - tram.position.x, dz = p.z - tram.position.z; if (dx * dx + dz * dz > 260) return false; const x = p.x - Math.sin(yaw) * 1.3, z = p.z - Math.cos(yaw) * 1.3; let here = 9, next = 9; for (let k = -3; k < 13; k += .4) { const q = at(S.s + k * S.dir + (k > 0 ? HALF * S.dir : 0)); here = Math.min(here, Math.hypot(q.x - p.x, q.z - p.z)); next = Math.min(next, Math.hypot(q.x - x, q.z - z)); } return here > 1.25 && next < 1.75 && next < here; },
    onBell(f) { bell = f; },
    dispose() { own.forEach((m) => m.dispose()); [body, panes, lamp].forEach((m) => m.geometry.dispose()); ag.dispose(); man?.dispose?.(); } };
  return api;
}
