// Reasons to drive. The lines themselves are in trails_ground.js; here is what one sees of them from afar and what happens on them:
// old wheel tracks, stakes made from scrap with a strip of rag, a cairn at the top of the climb, Anton's round with its time on the dash, and two small jobs.
// Nothing asks for anything. The round starts when one drives through the first pair of stakes and is forgotten when one drives off; a stake one runs over lies down and can be set up again.
//
//   flags (all in story, so they outlive a reload):  round.best, round.last (seconds), round.runs, round.beat (the best it replaced), round.stakes (how many were run over on the last round)
//          round.down (list of stakes that lie down), round.up (how many one has set up by hand), round.known (Anton spoke of it, or one has driven it)
//          crate.at 'field' | 'rover' | 'gate' | 'bar', crate.jolts (hard knocks on the way)
import * as THREE from 'three';
import { mergeGeometries } from '../../../vendor/addons/utils/BufferGeometryUtils.js';
import { basePatch, cloneMaterial } from '../../core/shading.js';
import { LOOP, nearest } from './trails_ground.js';

const clamp = THREE.MathUtils.clamp, L = LOOP.length, ease = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); }, seeded = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
export const clock = (s) => `${Math.floor(s / 60)}:${(Math.floor(s) % 60).toString().padStart(2, '0')}`;
const LOST = 55; // whoever comes out of a bend far outside is still on the round; metres off the line: that is driving somewhere else

// [x, z] where a pair stands: 0 is the first one. The others mark where a line begins that is worth taking.
const PAIRS = [[-66, 227], [-240, 192.5], [-303, 344], [-236, 352], [-172, 369], [-100, 398], [262, 427], [351, 390], [303, 58], [230, -108], [95, 0]];
const STORM = [11, 24, 39]; // these the last storm has laid down

/** Where the stakes stand: { x, z, big, tone }. Pairs across the line, single ones on the outside of the bends in between. */
function plan() {
  const out = [], at = (i, side, o) => { const p = LOOP[(i + L) % L], q = LOOP[(i + 2 + L) % L], d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, dx = (q[0] - p[0]) / d, dz = (q[1] - p[1]) / d; out.push({ x: p[0] - dz * side, z: p[1] + dx * side, i: (i + L) % L, dx, dz, ...o }); };
  const pairs = PAIRS.map(([x, z]) => nearest(x, z)[0]); pairs.forEach((i, k) => { for (const s of [-1, 1]) at(i, s * (k ? 4.7 : 4.4), { big: 1, tone: k ? 1 : 0 }); });
  for (let i = 40; i < L - 25; i += 58) { if (pairs.some((p) => Math.abs(p - i) < 30)) continue; const a = LOOP[i], b = LOOP[(i + 14) % L], c = LOOP[(i - 14 + L) % L], turn = (a[0] - c[0]) * (b[1] - a[1]) - (a[1] - c[1]) * (b[0] - a[0]); at(i, turn > 0 ? -4.4 : 4.4, { tone: 1 + (i % 3) }); }
  return out;
}

function pole(r, h, bend, seg = 6) { const g = new THREE.CylinderGeometry(r * 0.96, r, h, 9, seg, true), p = g.attributes.position; g.translate(0, h / 2, 0); for (let i = 0; i < p.count; i++) { const k = p.getY(i) / h; p.setX(i, p.getX(i) + bend * k * k); p.setZ(i, p.getZ(i) + bend * 0.4 * Math.sin(k * 5)); } g.computeVertexNormals(); return g; }
const turned = (pts, n = 20) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n);
const paintIt = (g, hex) => { const c = new THREE.Color(hex), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) c.toArray(a, i); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
function hub(r) { // an old wheel hub: dished flange, bearing seat, bolts
  const k = r / 0.2, l = [turned([[0.03, 0.105], [0.052, 0.105], [0.06, 0.098], [0.062, 0.05], [0.085, 0.04], [0.17, 0.036], [0.19, 0.044], [0.2, 0.04], [0.2, 0.004], [0.19, -0.02]].map(([a, b]) => [a * k, b * k]))];
  for (let i = 0; i < 6; i++) { if (i === 4) continue; const a = i * Math.PI / 3, b = new THREE.CylinderGeometry(0.011 * k, 0.012 * k, 0.022 * k, 6); b.translate(Math.cos(a) * 0.125 * k, 0.047 * k, Math.sin(a) * 0.125 * k); l.push(b); } return l;
}
function rim(R) { // the bare rim of a rover wheel with its spokes, hung on top of the tall ones
  const l = [turned([[R * 0.86, -0.075], [R * 0.99, -0.085], [R, -0.075], [R * 0.93, -0.055], [R * 0.90, 0], [R * 0.93, 0.055], [R, 0.075], [R * 0.99, 0.085], [R * 0.86, 0.075], [R * 0.84, 0], [R * 0.86, -0.075]], 30), turned([[0.02, 0.06], [0.055, 0.055], [0.06, 0], [0.055, -0.055], [0.02, -0.06]], 10)];
  for (let i = 0; i < 9; i++) { if (i === 6) continue; const s = new THREE.BoxGeometry(R * 0.82, 0.012, 0.034); s.translate(R * 0.45, 0, 0); s.rotateY(i * Math.PI * 2 / 9); l.push(s); } return l.map((g) => { g.rotateX(Math.PI / 2); return g; });
}
const flat = (list) => { const m = mergeGeometries(list.map((g) => { const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) q.deleteAttribute(k); return q; })); list.forEach((g) => g.dispose()); return m; };

function ragTexture() { // a strip torn from an overall: weave, a seam, dirt, two holes, threads at the end
  const c = document.createElement('canvas'), W = 512, H = 128, g = c.getContext('2d'), r = seeded(4711); c.width = W; c.height = H; g.fillStyle = '#e4ddd0'; g.fillRect(0, 0, W, H);
  for (let y = 0; y < H; y += 2) { g.fillStyle = `rgba(70,52,38,${0.05 + 0.09 * r()})`; g.fillRect(0, y, W, 1); } for (let x = 0; x < W; x += 2) { g.fillStyle = `rgba(70,52,38,${0.04 + 0.08 * r()})`; g.fillRect(x, 0, 1, H); }
  for (let i = 0; i < 90; i++) { const x = r() * W, y = r() * H, q = 8 + r() * 46, e = g.createRadialGradient(x, y, 0, x, y, q); e.addColorStop(0, `rgba(122,74,44,${0.05 + r() * 0.16})`); e.addColorStop(1, 'rgba(122,74,44,0)'); g.fillStyle = e; g.fillRect(x - q, y - q, q * 2, q * 2); }
  g.strokeStyle = 'rgba(60,44,34,.55)'; g.lineWidth = 1.5; g.setLineDash([5, 4]); g.beginPath(); g.moveTo(0, 17); g.lineTo(W, 20); g.stroke(); g.setLineDash([]); g.fillStyle = 'rgba(60,40,28,.25)'; g.fillRect(0, 21, W, 3);
  g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; for (let y = 0; y < H; y += 3) { const q = 10 + r() * r() * 70 + 18 * Math.abs(Math.sin(y * 0.09)); g.fillRect(W - q, y, q, r() < 0.75 ? 3 : 1); } for (let x = 0; x < W; x += 5) { g.fillRect(x, H - 2 - r() * r() * 12, 5, 16); if (r() < 0.3) g.fillRect(x, 0, 5, 1 + r() * 3); } g.beginPath(); g.ellipse(W * 0.62, H * 0.6, 11, 6, 0.5, 0, 7); g.ellipse(W * 0.31, H * 0.82, 6, 4, 0, 0, 7); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export async function createTrails(ctx, { scene, T, tracks, rocks, rover, padH }) {
  const { story, interact, ui, player, audio, mats } = ctx, flag = (k) => story?.flag?.(k), set = (k, v) => story?.set?.(k, v), group = new THREE.Group(), own = [], keep = (x) => { own.push(x); return x; }; group.name = 'trails'; scene.add(group);
  await mats.preload(['metal_rust', 'metal_painted@FFFFFF~dust=.5,wear=.6', 'wood_oak', 'glass']);
  const ground = (x, z) => T.heightAt(x, z) + padH(x, z), hid = keep(new THREE.MeshBasicMaterial({ visible: false })), play = (id, pos, vol = 1, rate = 1) => audio.play?.(id, { pos: pos && [pos.x, pos.y ?? 0, pos.z], vol, rate });

  // ---- old wheel tracks round the whole line, a second pair where everybody takes it a little differently
  tracks.road([...LOOP.map((p) => [p[0], p[1]]), [LOOP[0][0], LOOP[0][1]]], [{ off: 0, w: 0.35, from: 0, to: 1 }, { off: 0.9, w: 0.9, from: 1480, to: 3 }]);

  // ---- stakes
  const st = plan(), n = st.length, big = st.map((s, i) => (s.big ? i : -1)).filter((i) => i >= 0), small = st.map((s, i) => (s.big ? -1 : i)).filter((i) => i >= 0), metal = keep(cloneMaterial(mats.getMat('metal_painted@FFFFFF~dust=.5,wear=.6', { local: true }))); metal.vertexColors = true; metal.side = THREE.DoubleSide;
  const RUST = '#7d4a2e', GREY = '#8f8a7e', DARK = '#4a423b', stakeG = keep(flat([paintIt(pole(0.021, 2.05, 0.05), RUST), ...hub(0.2).map((g) => paintIt(g, DARK)), paintIt(turned([[0.021, 0.86], [0.03, 0.865], [0.03, 0.95], [0.021, 0.955]], 12), GREY)]));
  const tallG = keep(flat([paintIt(pole(0.03, 3.05, 0.06), GREY), ...hub(0.27).map((g) => paintIt(g, DARK)), paintIt(turned([[0.03, 1.3], [0.042, 1.306], [0.042, 1.42], [0.03, 1.426]], 12), RUST), ...rim(0.30).map((g) => { g.translate(0.06, 3.05 + 0.02, 0.0); return paintIt(g, '#aaa59a'); })]));
  const im = (g, m, c) => { const o = new THREE.InstancedMesh(g, m, c); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; group.add(o); return o; }, mSmall = im(stakeG, metal, small.length + 1), mBig = im(tallG, metal, big.length);
  const uW = { value: 0 }, ragT = keep(ragTexture()), ragM = keep(new THREE.MeshStandardMaterial({ map: ragT, side: THREE.DoubleSide, alphaTest: 0.5, roughness: 0.95 })), ragG = keep(new THREE.PlaneGeometry(1, 0.21, 14, 2)); ragG.translate(0.5, 0, 0);
  const wave = `{ float k = clamp(position.x, 0., 1.), ph = instanceMatrix[3].x * 1.7 + instanceMatrix[3].z * .9, gust = .55 + .45 * sin(uW * .43 + ph * .2) * sin(uW * .17 + ph); transformed.z += (sin(k * 7. - uW * (3.2 + gust) + ph) * .10 + sin(k * 15. - uW * 6.1 + ph) * .03) * k * (.4 + gust); transformed.y -= k * k * (.52 - .34 * gust) + k * .05 + sin(position.y * 20. + k * 4.) * .02 * k; transformed.x -= k * k * (.20 - .12 * gust); }`;
  ragM.onBeforeCompile = function (s, r) { basePatch.call(this, s, r); s.uniforms.uW = uW; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uW;').replace('#include <begin_vertex>', '#include <begin_vertex>\n' + wave); }; ragM.customProgramCacheKey = () => 'mars-rag';
  const rag = im(ragG, ragM, n + 1); rag.castShadow = false; const TONES = ['#c4472a', '#c98a5a', '#b9563a', '#d9cfba'];
  let down = new Set(flag('round.down') || STORM.filter((i) => i < n)); const m4 = new THREE.Matrix4(), mP = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3(), WIND = Math.atan2(0.503, 0.864), r0 = seeded(977);
  st.forEach((s, i) => { s.y = ground(s.x, s.z); s.yaw = r0() * 6.28; s.tilt = [(r0() - 0.5) * 0.14, (r0() - 0.5) * 0.14]; s.fall = r0() * 6.28; s.k = down.has(i) ? 1 : 0; s.to = s.k; s.h = s.big ? 2.62 : 1.86; });
    const lay = (i) => { const s = st[i], a = s.k * 1.50; // standing askew, or down along `fall`; the foot stays where it is
    e.set(s.tilt[0] * (1 - s.k), 0, s.tilt[1] * (1 - s.k)); q.setFromAxisAngle(v.set(Math.cos(s.fall), 0, -Math.sin(s.fall)), a).multiply(new THREE.Quaternion().setFromEuler(e)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), s.big ? Math.atan2(-s.dx, -s.dz) + (s.yaw - 3.14) * 0.12 : s.yaw)); mP.compose(v.set(s.x, s.y + 0.02 + s.k * 0.05, s.z), q, one); (s.m ??= new THREE.Matrix4()).copy(mP);
    v.set(s.big ? 0.05 : 0.04, s.h, 0).applyMatrix4(mP); const len = s.big ? 1.45 : 0.85, up = 1 - s.k; m4.compose(v, new THREE.Quaternion().setFromEuler(new THREE.Euler(0, WIND + s.tilt[0] * 2, 0)), new THREE.Vector3(len, (s.big ? 1.35 : 1) * (0.35 + 0.65 * up), 0.3 + 0.7 * up)); if (s.k > 0.5) m4.multiply(new THREE.Matrix4().makeRotationX(-1.3)); (s.r ??= new THREE.Matrix4()).copy(m4); };
  st.forEach((s, i) => { lay(i); s.c = new THREE.Color(TONES[s.tone % 4]); });
  const saveDown = () => set('round.down', [...down]);
  const spot = new THREE.Mesh(keep(new THREE.BoxGeometry(1.1, 0.7, 1.1)), hid); group.add(spot); let lying = -1; // one handle for all of them: it goes to the nearest one that lies down
  const handles = [];

  // ---- a cairn on the shoulder of the butte, with the same rag on a stick: one sees it from the blocks below
  const C = { x: 237.5, z: -167.5 }; C.y = ground(C.x, C.z); { const rows = [[8, 0.72, 0.34], [7, 0.52, 0.30], [5, 0.38, 0.27], [4, 0.24, 0.23], [1, 0, 0.24]], list = []; let y = 0.02, k = 0; for (const [m, R, r] of rows) { for (let i = 0; i <= m; i++) { const a = i / m * 6.283 + R * 7, x = i === m ? C.x : C.x + Math.cos(a) * R, z = i === m ? C.z : C.z + Math.sin(a) * R; e.set(Math.sin(k * 7.3) * 0.3, k * 2.4, Math.cos(k * 4.1) * 0.3); list.push(new THREE.Matrix4().compose(new THREE.Vector3(x, C.y + y, z), new THREE.Quaternion().setFromEuler(e), new THREE.Vector3(r, r * 0.72, r * 0.92))); k++; } y += r * 0.98; }
    const c = new THREE.InstancedMesh(rocks.geo[2][Math.min(1, rocks.geo[2].length - 1)], rocks.mat, list.length); list.forEach((x, i) => c.setMatrixAt(i, x)); c.computeBoundingSphere(); c.castShadow = c.receiveShadow = true; group.add(c); C.mesh = c;
    C.r = new THREE.Matrix4().compose(new THREE.Vector3(C.x, C.y + 2.15, C.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, WIND, 0)), new THREE.Vector3(1.3, 1.3, 1)); C.m = new THREE.Matrix4().makeTranslation(C.x, C.y + 0.35, C.z); C.c = new THREE.Color(TONES[0]); }
  // drawn are only those one can make out: the tall ones to four hundred metres, the others to half of that
  const eye = new THREE.Vector3(); function fill() { let a = 0, b = 0, c = 0; const one = (o, m, k, far) => { const t = o.m.elements, d = Math.hypot(t[12] - eye.x, t[14] - eye.z); if (d > far) return k; m.setMatrixAt(k, o.m); rag.setMatrixAt(c, o.r); rag.setColorAt(c++, o.c); return k + 1; }; for (const o of st) if (o.big) b = one(o, mBig, b, 400); else a = one(o, mSmall, a, 210); a = one(C, mSmall, a, 420); mSmall.count = a; mBig.count = b; rag.count = c; for (const m of [mSmall, mBig, rag]) { m.instanceMatrix.needsUpdate = true; m.visible = m.count > 0; } if (rag.instanceColor) rag.instanceColor.needsUpdate = true; crate.visible = where !== 'bar' && crate.getWorldPosition(v).distanceTo(eye) < 70; }

  // ---- the round
  const R = { on: false, t: 0, i: 0, off: 0, hit: 0, show: 0, last: 0, best: flag('round.best') || 0, px: NaN, pz: 0 }, g0 = LOOP[0], g1 = LOOP[3], gd = Math.hypot(g1[0] - g0[0], g1[1] - g0[1]), D = [(g1[0] - g0[0]) / gd, (g1[1] - g0[1]) / gd];
  const through = (ax, az, bx, bz, w = 4.4) => { const a = (ax - g0[0]) * D[0] + (az - g0[1]) * D[1], b = (bx - g0[0]) * D[0] + (bz - g0[1]) * D[1]; if (!(a < 0 && b >= 0) || b - a > 6) return -1; const k = -a / (b - a), side = Math.abs((ax + (bx - ax) * k - g0[0]) * -D[1] + (az + (bz - az) * k - g0[1]) * D[0]); return side < w ? k : -1; }; // westwards, between the stakes
  function finish(part) { const t = R.t + part; R.last = t; R.show = 14; const best = flag('round.best'); set('round.last', Math.round(t * 10) / 10); set('round.runs', (flag('round.runs') || 0) + 1); set('round.stakes', R.hit); set('round.known'); R.new = !best || t < best; if (R.new) { set('round.beat', best || null); set('round.best', Math.round(t * 10) / 10); R.best = t; } else set('round.beat', null); play('relay', null, 0.5); }
  function roundStep(dt) {
    const x = rover.pos.x, z = rover.pos.z, PX = R.px, PZ = R.pz, k = through(PX, PZ, x, z), jump = Math.hypot(x - R.px, z - R.pz) > 12; R.px = x; R.pz = z; if (R.show > 0) R.show -= dt; if (jump) return;
    if (R.on) { R.t += dt; const [i, d] = nearest(x, z, R.i - 30, 160), step = ((i - R.i) % L + L) % L; if (d < LOST && step < 130) R.i = i; R.off = d > LOST ? R.off + dt : 0; if (R.off > 4) { R.on = false; R.show = 0; return; } }
    const round = R.on && R.t > 40 && (R.i > L - 40 || R.i < 20), wide = round && k < 0 ? through(PX, PZ, x, z, 24) : -1;
    if (wide >= 0) { finish(-dt * (1 - wide)); R.on = false; return; } // home, but past the stakes: the round counts all the same, the next one does not begin
    if (k >= 0 && rover.driving) { if (round) finish(-dt * (1 - k)); R.on = true; R.t = dt * (1 - k); R.i = 0; R.off = 0; R.hit = 0; play('count_beep', null, 0.12); }
  }
  // one line on the rover's own screen, across the map: the dash lip hides what is higher, the wheel what is lower
  rover.dash = (g) => { if (!R.on && R.show <= 0) return; g.fillStyle = 'rgba(10,15,16,.86)'; g.fillRect(250, 64, 250, 34); g.textAlign = 'left'; g.font = '600 24px "Oswald","Arial Narrow",Arial'; const done = R.show > 0; g.fillStyle = done ? '#ffb45a' : '#9fd8c4'; g.fillText(clock(done ? R.last : R.t), 262, 90); g.font = '500 17px Arial'; g.fillStyle = '#7fa79a'; g.textAlign = 'right'; const b = flag('round.best'); g.fillText(done && R.new ? 'YOUR BEST' : b ? 'BEST ' + clock(b) : 'ROUND', 420, 87); g.textAlign = 'left'; };

  // ---- a crate of empty bottles for Lida, beside the road at the field. It rides behind the seats and says what it thinks of the driving.
  const wood = keep(cloneMaterial(mats.getMat('wood_oak', { local: true }))), crate = new THREE.Group(), slats = [], W = 0.52, DD = 0.38, HH = 0.27; crate.name = 'crate';
  for (const y of [0.045, 0.135, 0.225]) { for (const s of [-1, 1]) { const a = new THREE.BoxGeometry(W, 0.075, 0.014); a.translate(0, y, s * DD / 2); slats.push(a); const b = new THREE.BoxGeometry(0.014, 0.075, DD); b.translate(s * W / 2, y, 0); slats.push(b); } } for (const a of [-1, 1]) for (const b of [-1, 1]) { const p = new THREE.BoxGeometry(0.03, HH, 0.03); p.translate(a * (W / 2 - 0.022), HH / 2, b * (DD / 2 - 0.022)); slats.push(p); } for (let i = 0; i < 4; i++) { const b = new THREE.BoxGeometry(W, 0.012, 0.082); b.translate(0, 0.006, -DD / 2 + 0.05 + i * 0.093); slats.push(b); }
  wood.color.set(0xa08a70); wood.roughness = 1; /* years of dust and hands */ const box = new THREE.Mesh(keep(flat(slats)), wood); box.castShadow = box.receiveShadow = true; crate.add(box);
  const glassM = keep(new THREE.MeshStandardMaterial({ color: 0x27402a, roughness: 0.14, metalness: 0.0, envMapIntensity: 1.4 })), bottleG = keep(turned([[0, 0.004], [0.034, 0], [0.037, 0.006], [0.037, 0.17], [0.034, 0.195], [0.017, 0.235], [0.0135, 0.25], [0.0135, 0.292], [0.0165, 0.294], [0.0165, 0.306], [0.011, 0.307], [0.011, 0.25]], 16)), bottles = new THREE.InstancedMesh(bottleG, glassM, 12); bottles.castShadow = true; bottles.frustumCulled = false; crate.add(bottles);
  const nod = Array.from({ length: 12 }, (_, i) => ({ x: -0.185 + (i % 4) * 0.123, z: -0.118 + Math.floor(i / 4) * 0.118, a: 0, b: 0, va: 0, vb: 0, s: 0.8 + r0() * 0.5, k: r0() < 0.5 ? -1 : 1, m: r0() < 0.5 ? -1 : 1 })), setBottles = () => { nod.forEach((o, i) => { e.set(o.a, i * 2.1, o.b); m4.compose(v.set(o.x, 0.014, o.z), q.setFromEuler(e), one); bottles.setMatrixAt(i, m4); }); bottles.instanceMatrix.needsUpdate = true; }; setBottles();
  const crateHot = new THREE.Mesh(keep(new THREE.BoxGeometry(0.62, 0.5, 0.5)), hid); crateHot.position.y = 0.2; crate.add(crateHot); const HOME = [15.6, 259.6, 0.5], GATE = [66.6, -340.6, 0.25]; let scan = 0, where = flag('crate.at') || 'field', jolts = flag('crate.jolts') || 0, quiet = 0, lastV = 0, lastY = NaN, lastU = 0, rings = 0;
  const stand = ([x, z, yaw]) => { group.add(crate); crate.position.set(x, ground(x, z) + 0.01, z); crate.rotation.set(0, yaw, 0); };
  const putCrate = () => { crate.visible = where !== 'bar'; if (where === 'rover') { rover.body.add(crate); crate.position.set(0.22, 1.145, 1.655); crate.rotation.set(0, 0.03, 0); } else if (where === 'gate') stand(GATE); else if (where === 'field') stand(HOME); };
  const to = (w) => { where = w; set('crate.at', w); putCrate(); }, reach = (d) => Math.hypot(rover.pos.x - crate.position.x, rover.pos.z - crate.position.z) < d, atGate = () => Math.hypot(rover.pos.x - 60, rover.pos.z + 334) < 22;
  function crateStep(dt) {
    if (where !== 'rover') return; const a = dt > 0 ? (rover.v - lastV) / dt : 0, y = crate.getWorldPosition(v).y, up = clamp((y - lastY) / Math.max(dt, 0.004) || 0, -12, 12), ay = clamp((up - lastU) / Math.max(dt, 0.004), -30, 30); lastV = rover.v; lastY = y; lastU = up; /* felt by the crate itself, whatever carries it */ if (Math.abs(rover.v) < 0.05 && nod.every((o) => Math.abs(o.va) + Math.abs(o.vb) + Math.abs(o.a) + Math.abs(o.b) < 0.002)) return; quiet -= dt; let knock = 0;
    for (const o of nod) { const d = Math.min(dt, 0.033); o.va += (-190 * o.a * o.s - 5 * o.va + (a * 0.9 + ay * (o.k + Math.random() - 0.5) * 1.6)) * d; o.vb += (-190 * o.b * o.s - 5 * o.vb + (rover.v * (rover.st || 0) * 2.2 + ay * (o.m + Math.random() - 0.5) * 1.6)) * d; o.a += o.va * d; o.b += o.vb * d; for (const [k, w] of [['a', 'va'], ['b', 'vb']]) if (Math.abs(o[k]) > 0.10) { knock = Math.max(knock, Math.abs(o[w])); o[k] = Math.sign(o[k]) * 0.10; o[w] *= -0.45; } } setBottles();
    if (knock > 0.5 && quiet <= 0) { quiet = 0.07 + Math.random() * 0.16; rings++; play('glass', rover.pos, clamp(knock * 0.10, 0.05, 0.4), 1.15 + Math.random() * 0.5); } if (Math.abs(ay) > 17 && R.jolt !== true) { R.jolt = true; jolts++; } else if (Math.abs(ay) < 4) R.jolt = false; }

  // ---- what hands can do
  function enter() {
    handles.length = 0; where = flag('crate.at') || 'field'; jolts = flag('crate.jolts') || 0; if (where === 'gate' && flag('crate.fetched')) where = 'bar'; putCrate(); R.on = false; R.show = 0; R.px = NaN; R.best = flag('round.best') || 0;
    down = new Set(flag('round.down') || STORM.filter((i) => i < n)); st.forEach((s, i) => { s.k = s.to = down.has(i) ? 1 : 0; lay(i); }); lying = -1; scan = 0;
    handles.push(interact.add(spot, { label: 'Set the stake up again', range: 3.0, through: true, enabled: () => lying >= 0 && player.mode === 'walk' && !rover.driving, onUse() { const i = lying; if (i < 0) return; down.delete(i); st[i].to = 0; saveDown(); set('round.up', (flag('round.up') || 0) + 1); set('round.known'); play('tool_hammer', st[i], 0.6); play('suit_thud', null, 0.4); const left = down.size; if ((flag('round.up') || 0) === 1) ui.subtitle('', 'A wheel hub, a length of pipe, half a sleeve. On the pipe, in paint: A.G., STAND UP STRAIGHT.', 6); else if (!left) { set('round.whole'); ui.subtitle('', 'That was the last one. They all stand.', 4); } lying = -1; } }));
    handles.push(interact.add(crateHot, { range: 2.8, through: true, enabled: () => where !== 'bar' && !rover.driving && player.mode === 'walk' && (where !== 'gate') && (where !== 'rover' || atGate()), label: () => (where === 'rover' ? 'Set the crate down by the gate' : 'Load the crate, empties for Bar Prichal'), onUse() {
      if (where === 'field') { if (!reach(9)) { ui.subtitle('', 'Twelve empty bottles for Lida, in the city. It would ride well behind the seats, if the rover stood here.', 6); return; } play('glass', crate.position, 0.5); play('tool_drop', crate.position, 0.4); jolts = 0; set('crate.jolts', 0); to('rover'); ui.subtitle('', 'A label on the side: "PRICHAL. EMPTY. I count them. L."', 5); }
      else { play('glass', rover.pos, 0.4); set('crate.jolts', jolts); to('gate'); ui.subtitle('', 'Twelve went on, twelve come off. Somebody from the lock will carry them down.', 5); } } }));
  }
  function exit() { if (where === 'rover') set('crate.jolts', jolts); R.on = false; handles.forEach((h) => h.remove()); if (where === 'gate') set('crate.fetched'); }

  const near = (x, z, r) => { let b = -1, bd = r * r; for (const i of down) { const s = st[i], d = (s.x - x) ** 2 + (s.z - z) ** 2; if (d < bd) { bd = d; b = i; } } return b; };
  function update(dt, t) {
    uW.value = t; if (rover.driving || R.on) roundStep(dt); crateStep(dt);
    if (Math.abs(rover.v) > 0.6 || (rover.vel && rover.vel.lengthSq?.() > 0.4)) { const s = Math.sin(rover.yaw), c = Math.cos(rover.yaw); for (let i = 0; i < n; i++) { const o = st[i]; if (o.to || Math.abs(o.x - rover.pos.x) > 3 || Math.abs(o.z - rover.pos.z) > 3) continue; const dx = o.x - rover.pos.x, dz = o.z - rover.pos.z, lx = dx * c - dz * s, lz = dx * s + dz * c; if (Math.abs(lx) < 1.2 && Math.abs(lz) < 2.0 && Math.abs(rover.y - o.y) < 1.2) { o.to = 1; const w = Math.sign(rover.v); o.fall = Math.atan2(-s * w, -c * w); down.add(i); R.hit++; saveDown(); set('round.whole', null); play('tool_drop', o, 0.8); } } }
    let moved = false; for (let i = 0; i < n; i++) { const o = st[i]; if (o.k !== o.to) { moved = true; o.k = o.to > o.k ? Math.min(1, o.k + dt * (1.2 + 3 * o.k)) : Math.max(0, o.k - dt * 1.6); lay(i); } }
    if ((scan -= dt) <= 0 || moved) { eye.copy(ctx.engine.camera.position); fill(); } if (scan <= 0) { scan = 0.25; const i = player.mode === 'walk' ? near(player.pos.x, player.pos.z, 5) : -1; lying = i >= 0 && st[i].k === 1 ? i : -1; if (lying >= 0) { spot.position.set(st[i].x, st[i].y + 0.3, st[i].z); spot.updateMatrixWorld(true); } }
  }
  const mid = new THREE.Vector3(C.x, C.y, C.z);
  return { group, R, stakes: st, crate: { get at() { return where; }, get rings() { return rings; }, get jolts() { return jolts; }, group: crate, HOME, GATE }, enter, exit, update, fallen: () => { const i = near(player.pos.x, player.pos.z, 1e5); return i < 0 ? null : [st[i].x, st[i].z, st[i].y]; },
    fine: [[mid, 420, [C.mesh]]], dispose() { rover.dash = null; [mSmall, mBig, rag, bottles, C.mesh].forEach((m) => m.dispose()); own.forEach((x) => x.dispose()); } };
}
