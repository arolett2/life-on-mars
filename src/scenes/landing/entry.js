// The fire of an entry, for two planets: what the windows show, what a companion beside the ship sees, what is left of it from the ground, and the light it throws into the cabin.
//
//   import { createEntry, MARS, EARTH } from './entry.js';
//   const fire = createEntry(EARTH);            // MARS if nothing is given
//   hull.add(fire.object3D);                    // metres; y runs along the hull from the shield (y = 0 at the feet) to the nose (24.4), the flight deck's windows look along +z.
//                                               // Shown far away in a shallow stage: scale the parent down, everything in here follows
//   fire.panes(meshes, matrix);                 // optional: the glass of the cabin and the matrix from the cabin to the hull group. The seat's fire is drawn on it, with its dirt. Without it: on a ball round the eye, clean
//   each frame:  fire.update(t, o, inside);     // t seconds of the running picture, o the state of the flight, inside: the picture is taken from the seat
//   last thing:  fire.before(camera);           // may be left out: whatever hangs on the line of sight is worked out again at the moment of drawing, jolts included
//   fire.planet(EARTH)                          // the same object for the other planet
//   fire.cabin(out)                             // the light in the cabin, see below
//   fire.dispose()
//
// o, the state of the flight. Everything is worked out from it, nothing is remembered: the clock may jump, stand still or run back.
//   o.heat   0..1  heating now / the highest of this flight (Earth: contact and light of the gas together, 179 W/cm2 = 1). Missing: o.glow is taken
//   o.speed  m/s   over the ground. How much of it is already spent says how far the fire has come: fog, cream, white, salmon, gold, embers
//   o.edge   deg C of the shield's rim (from outside only)
//   o.m      s     since the edge of the air; 0 or less: before it, the glass is still clean
//   o.dirt   0..1  optional: how dirty the glass is. Missing: grows with the fire and stays
// Both fires of a return from Mars come out of the same numbers: at 12 km/s the white one, at 5.5 km/s the weak amber one.
//
// fire.cabin(out) fills and returns out = {
//   color     THREE.Color, linear, the largest part 1: the mean of what the windows show
//   strength  0 to about 1, 1 = the brightest moment of this planet's fire. Already flickers, together with the picture, and so may pass 1 by a few hundredths
//   dir       THREE.Vector3, unit, in the hull's frame: where the bright place stands, seen from the seat
//   knot      THREE.Color, linear: the narrow light of the bright place, for a lamp that throws shadows
//   knotK     0..1, its strength
//   flicker   about 1: the quick part alone, for sounds and lamps
//   stops     how many stops a camera in the cabin would close now (0 to 3.5): a hint for the exposure }
import * as THREE from 'three';
import { load } from '../../lib/space/common.js';
import { HASH, seatMaterial, paneGeometry, ballGeometry } from './fire_seat.js';
import { outside } from './fire_out.js';
const { clamp, lerp, smoothstep: smooth } = THREE.MathUtils, V = (x, y, z) => new THREE.Vector3(x, y, z);

// The stages of a fire, by x: 0 nothing, 0.15 fog, 0.3 a soft ball, 0.45 a bent rim, 0.62 loops, 0.8 the burst of streaks, 1 the white peak, 1.35 salmon, 1.85 torn gold, 2.5 broken up, 3 the last tongue, 4 the weak second fire.
// h: heating that belongs to the stage. With less of it the whole stage is fainter, so a fire goes out by itself.
// Colours are linear light in the scene, worked back through the game's film curve from the colours measured on the films. seat: veil; cover, how much of the view it takes; core and edge of the knot; s its half width in radians; soft 1 a ball of fog, 0 with a shape; hook, str(eaks), sh(afts), tear 0..1; beat: how strongly the light jumps
const K = ['x', 'h', 'veil', 'cover', 'core', 'edge', 's', 'soft', 'hook', 'str', 'strC', 'sh', 'tear', 'beat', 'gas', 'halo', 'sheet', 'knot', 'wake', 'cool'];
const EARTH_ROWS = [
  [0.00, 0.00, [0, 0, 0], 0, [0, 0, 0], [0, 0, 0], 0.13, 1, 0, 0, [1, 0.6, 0.6], 0, 0, 0.006, [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]],
  [0.15, 0.15, [0.085, 0.054, 0.044], 0.06, [0.14, 0.09, 0.07], [0.05, 0.032, 0.024], 0.13, 1, 0, 0, [1, 0.6, 0.6], 0, 0, 0.007, [0.45, 0.13, 0.11], [0.16, 0.05, 0.05], [0.20, 0.06, 0.05], [0.1, 0.05, 0.04], [0.06, 0.03, 0.02], [0.03, 0.01, 0.01]],
  [0.30, 0.30, [0.130, 0.084, 0.073], 0.14, [0.62, 0.41, 0.30], [0.12, 0.08, 0.06], 0.095, 0.92, 0.1, 0, [1, 0.6, 0.6], 0, 0, 0.008, [1.7, 0.62, 0.62], [0.50, 0.15, 0.17], [0.7, 0.24, 0.24], [0.8, 0.5, 0.4], [0.3, 0.13, 0.10], [0.12, 0.04, 0.03]],
  [0.45, 0.45, [0.205, 0.137, 0.130], 0.24, [3.4, 1.8, 1.05], [0.42, 0.27, 0.18], 0.060, 0.55, 0.9, 0.05, [1.8, 0.75, 0.7], 0, 0, 0.010, [3.0, 1.5, 1.6], [0.62, 0.24, 0.34], [1.3, 0.55, 0.62], [2.4, 1.6, 1.2], [0.7, 0.34, 0.32], [0.24, 0.08, 0.08]],
  [0.62, 0.64, [0.36, 0.245, 0.285], 0.32, [9.0, 4.3, 2.5], [1.1, 0.66, 0.42], 0.052, 0.20, 1, 0.45, [2.3, 1.05, 0.95], 0, 0.05, 0.012, [4.6, 2.9, 3.2], [0.62, 0.30, 0.52], [2.0, 1.0, 1.3], [5, 3.6, 3.0], [1.1, 0.6, 0.7], [0.35, 0.12, 0.16]],
  [0.80, 0.82, [0.62, 0.41, 0.54], 0.42, [17, 10, 7], [1.5, 0.95, 0.80], 0.050, 0.06, 0.6, 1, [2.7, 1.30, 1.25], 0.02, 0.08, 0.014, [6.0, 4.4, 4.8], [0.62, 0.36, 0.74], [2.6, 1.5, 2.2], [8, 6.4, 5.8], [1.6, 0.9, 1.3], [0.5, 0.16, 0.28]],
  [1.00, 1.00, [0.64, 0.475, 0.62], 0.44, [30, 20, 15], [1.9, 1.35, 1.25], 0.050, 0, 0.15, 0.12, [2.0, 1.3, 1.6], 0.05, 0.15, 0.016, [7.5, 5.6, 5.8], [0.62, 0.42, 0.95], [3.0, 1.9, 2.9], [11, 8.6, 7.6], [2.1, 1.05, 1.5], [0.75, 0.20, 0.34]],
  [1.35, 0.83, [0.56, 0.32, 0.24], 0.42, [22, 12, 6], [2.1, 1.0, 0.50], 0.090, 0, 0, 0.05, [1.9, 1.1, 0.7], 0.55, 0.45, 0.035, [6.4, 4.4, 3.4], [0.60, 0.34, 0.48], [2.6, 1.35, 1.2], [9, 6, 3.4], [2.3, 0.95, 0.42], [0.85, 0.22, 0.10]],
  [1.85, 0.50, [0.24, 0.13, 0.044], 0.22, [15, 7.0, 1.5], [2.6, 1.05, 0.23], 0.155, 0, 0, 0.03, [1.7, 1.1, 0.4], 1, 0.80, 0.07, [3.2, 1.7, 0.9], [0.46, 0.24, 0.14], [1.7, 0.75, 0.32], [6.5, 3.4, 0.9], [2.1, 0.80, 0.18], [0.75, 0.19, 0.04]],
  [2.50, 0.18, [0.13, 0.074, 0.028], 0.12, [9.5, 4.6, 1.2], [1.7, 0.72, 0.18], 0.125, 0, 0, 0.0, [1.3, 0.8, 0.35], 0.55, 1, 0.17, [1.1, 0.48, 0.24], [0.24, 0.12, 0.07], [0.8, 0.30, 0.11], [3.4, 1.7, 0.5], [1.2, 0.42, 0.09], [0.4, 0.1, 0.02]],
  [3.00, 0.12, [0.075, 0.042, 0.020], 0.09, [4.2, 2.1, 0.85], [0.7, 0.30, 0.11], 0.055, 0.15, 0, 0, [1, 0.6, 0.3], 0, 0.9, 0.16, [0.70, 0.27, 0.13], [0.17, 0.08, 0.045], [0.5, 0.17, 0.06], [2.0, 0.95, 0.30], [0.7, 0.23, 0.05], [0.22, 0.05, 0.01]],
  [4.00, 0.055, [0.029, 0.0142, 0.0064], 0.04, [0.52, 0.225, 0.085], [0.13, 0.052, 0.019], 0.055, 0.80, 0, 0, [1, 0.6, 0.3], 0, 0.7, 0.10, [0.42, 0.17, 0.09], [0.10, 0.045, 0.024], [0.20, 0.070, 0.028], [0.62, 0.25, 0.08], [0.30, 0.10, 0.025], [0.12, 0.035, 0.008]],
];
// Mars: carbon dioxide at 4.5 km/s. Violet and blue-white from CN and C2, orange only where it is burnt shield; weaker and shorter; the ground stays in sight through it
const MARS_ROWS = [
  [0.00, 0.00, [0, 0, 0], 0, [0, 0, 0], [0, 0, 0], 0.13, 1, 0, 0, [1, 0.9, 1.4], 0, 0, 0.006, [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]],
  [0.15, 0.15, [0.085, 0.066, 0.110], 0.06, [0.10, 0.075, 0.10], [0.03, 0.025, 0.04], 0.12, 1, 0, 0, [1, 0.9, 1.4], 0, 0, 0.007, [0.16, 0.10, 0.20], [0.05, 0.035, 0.085], [0.08, 0.05, 0.10], [0.05, 0.04, 0.05], [0.03, 0.02, 0.03], [0.02, 0.01, 0.01]],
  [0.45, 0.45, [0.20, 0.158, 0.275], 0.16, [1.7, 1.2, 1.35], [0.24, 0.18, 0.26], 0.058, 0.5, 0.4, 0.06, [1.0, 0.8, 1.35], 0, 0, 0.010, [0.95, 0.72, 1.30], [0.19, 0.15, 0.38], [0.42, 0.32, 0.62], [1.1, 0.85, 1.0], [0.36, 0.22, 0.30], [0.14, 0.06, 0.06]],
  [0.75, 0.90, [0.36, 0.285, 0.48], 0.28, [8, 5.6, 5.6], [0.75, 0.55, 0.70], 0.047, 0.10, 0.35, 0.45, [1.25, 0.95, 1.6], 0, 0.10, 0.014, [2.3, 1.85, 2.7], [0.32, 0.27, 0.66], [0.95, 0.76, 1.35], [4.2, 3.2, 3.4], [0.95, 0.50, 0.50], [0.36, 0.12, 0.08]],
  [1.00, 1.00, [0.41, 0.315, 0.50], 0.33, [17, 11.5, 10.5], [1.30, 0.86, 0.90], 0.047, 0, 0.12, 0.12, [1.3, 0.95, 1.5], 0, 0.20, 0.020, [2.9, 2.35, 3.2], [0.34, 0.29, 0.72], [1.15, 0.90, 1.50], [6.4, 4.7, 4.4], [1.35, 0.62, 0.45], [0.48, 0.14, 0.07]],
  [1.40, 1.00, [0.36, 0.250, 0.315], 0.30, [13, 6.4, 3.0], [1.60, 0.72, 0.36], 0.066, 0, 0, 0.18, [1.6, 0.95, 1.0], 0.12, 0.55, 0.050, [2.5, 1.8, 2.2], [0.30, 0.23, 0.50], [1.0, 0.66, 0.85], [5.4, 2.9, 1.6], [1.35, 0.50, 0.18], [0.44, 0.11, 0.03]],
  [1.90, 0.95, [0.25, 0.155, 0.135], 0.24, [8, 3.3, 0.95], [1.35, 0.48, 0.13], 0.080, 0, 0, 0.10, [1.5, 0.7, 0.35], 0.10, 0.85, 0.11, [1.5, 0.88, 0.80], [0.22, 0.14, 0.20], [0.7, 0.36, 0.30], [3.6, 1.5, 0.45], [1.05, 0.34, 0.07], [0.32, 0.075, 0.015]],
  [2.60, 0.50, [0.10, 0.052, 0.036], 0.12, [2.6, 0.95, 0.24], [0.5, 0.16, 0.04], 0.055, 0.2, 0, 0, [1, 0.5, 0.2], 0, 1, 0.16, [0.5, 0.20, 0.12], [0.10, 0.05, 0.045], [0.25, 0.10, 0.06], [1.2, 0.42, 0.10], [0.4, 0.11, 0.02], [0.12, 0.03, 0.005]],
  [4.00, 0.30, [0.03, 0.014, 0.009], 0.04, [0.7, 0.22, 0.05], [0.15, 0.04, 0.01], 0.045, 0.6, 0, 0, [1, 0.5, 0.2], 0, 1, 0.16, [0.12, 0.04, 0.02], [0.03, 0.013, 0.010], [0.06, 0.02, 0.01], [0.3, 0.09, 0.02], [0.1, 0.03, 0.005], [0.03, 0.007, 0.001]],
];
// v0: speed before the air. spent: [share of it lost, stage]. rise: stages that the heating alone can reach on the way up. lean: how far the wind blows across the hull. l1, l2: the wake's bright part and its thread, in metres. tau: what the air takes from red, green, blue straight up. bright, air, iris: for a camera beside her in daylight: how much stronger the fire is than its row says, how much of that goes into the wide glow of the air, and how many stops the camera closes at the peak. day: is there daylight on the glass. far: how much wider a camera on the ground is open than one beside her
export const EARTH = { name: 'earth', v0: 11600, rows: EARTH_ROWS, rise: 0.62, spent: [[0.012, 0.62], [0.029, 0.84], [0.060, 1], [0.095, 1.35], [0.145, 1.85], [0.206, 2.46], [0.27, 3], [0.40, 4]], lean: 0.20, far: 60, l1: 150, l2: 15000, thread: 1, tau: [0.07, 0.115, 0.23], day: 0, chips: 1, bright: 1, air: 1, iris: 0 };
export const MARS = { name: 'mars', v0: 4531, rows: MARS_ROWS, rise: 0.62, spent: [[0.034, 0.62], [0.050, 0.72], [0.068, 0.92], [0.082, 1], [0.106, 1.38], [0.136, 1.9], [0.20, 2.6], [0.40, 4]], lean: 0.20, far: 260, l1: 48, l2: 700, thread: 0.45, tau: [0.36, 0.41, 0.50], day: 1, chips: 0.6, bright: 9.5, air: 0.13, iris: 4.9 };
const PLANETS = { mars: MARS, earth: EARTH }, REST = { };

const line = (T, x) => { let i = 1; while (i < T.length - 1 && T[i][0] < x) i++; const a = T[i - 1], b = T[i]; return lerp(a[1], b[1], clamp((x - a[0]) / (b[0] - a[0]), 0, 1)); };
export function stageOf(A, heat, speed) { const s = 1 - speed / A.v0, up = Math.min(heat, A.rise); return s < A.spent[0][0] ? up : Math.max(Math.min(up, A.rise), line(A.spent, s)); }
function mixRows(rows, x, out) { let i = 1; while (i < rows.length - 1 && rows[i][0] < x) i++; const a = rows[i - 1], b = rows[i], k = clamp((x - a[0]) / (b[0] - a[0]), 0, 1); for (let j = 1; j < K.length; j++) { const p = a[j], q = b[j]; if (Array.isArray(p)) { const o = (out[K[j]] ||= [0, 0, 0]); for (let c = 0; c < 3; c++) o[c] = lerp(p[c], q[c], k); } else out[K[j]] = lerp(p, q, k); } return out; }
// uneven beat of the light: two to four a second, with a little quick on top. -1..1
const rnd = (i, s) => { const x = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453; return x - Math.floor(x); }, wob = (t, s) => { const i = Math.floor(t), f = t - i, k = f * f * (3 - 2 * f); return lerp(rnd(i, s), rnd(i + 1, s), k) * 2 - 1; };
const beat = (t) => 0.62 * wob(t * 5.2, 1) + 0.42 * wob(t * 8.9, 2) + 0.24 * wob(t * 21, 3) + 0.25 * wob(t * 1.7, 4);

export function createEntry(planet = MARS) {
  let A = PLANETS[planet] || planet; const v3 = (x = 0, y = 0, z = 0) => ({ value: V(x, y, z) }), f1 = (x = 0) => ({ value: x }), now = {}, object3D = new THREE.Group(); object3D.name = 'entry fire';
  const u = { tN: { value: load('noise3.bin').tex }, uT: f1(), uTick: f1(), uCam: v3(), uPx: f1(0.001), uFl: f1(1), uFlV: f1(1), uTear: f1() },
    s = { ...u, uKd: v3(0, 0, 1), uE1: v3(1), uE2: v3(0, 1), uVeil: v3(), uCore: v3(), uEdge: v3(), uStrC: v3(), uShC: v3(2.0, 1.42, 0.26), uFringe: v3(), uCover: f1(), uS: f1(0.05), uSoft: f1(), uTear: f1(), uHook: f1(), uStr: f1(), uSh: f1(), uDirt: f1(), uDay: f1(), uLow: f1(), uOn: f1(1), uBall: f1(1) },
    x = { ...u, uGas: v3(), uHalo: v3(), uSheet: v3(), uKnotC: v3(), uWake: v3(), uCool: v3(), uTr: v3(1, 1, 1), uLean: f1(), uL1: f1(100), uL2: f1(1000), uThread: f1(1) };
  // where the knot stands: from the pilot's eye at the upper edge of the middle panes, 26 m off. Whoever leans sees it move a little
  const EYE = V(0.62, 18.65, 0), KN = V(-0.174, 0.222, 0.950).normalize().multiplyScalar(26).add(EYE), kd = V(0, 0, 1), inv = new THREE.Matrix4(), tmp = V(0, 0, 0), size = new THREE.Vector2(), m3 = new THREE.Matrix3(), P = new THREE.Matrix3();
  let glass = ballGeometry(); const seat = new THREE.Mesh(glass, seatMaterial(s)); seat.frustumCulled = false; seat.renderOrder = 60; const out = outside(x); object3D.add(seat, ...out.meshes);

  // ---- single things. Sparks: flecks of shield and sealant with the wind, bright, gone in a tenth to a third of a second. Chips: black, slow, turning over close to the glass
  const quad = (n, pos) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = n; g.setAttribute('aI', new THREE.InstancedBufferAttribute(Float32Array.from({ length: n }, (_, i) => i), 1)); return g; };
  const b = { uT: u.uT, uCam: u.uCam, uPx: u.uPx, uKnot: { value: KN }, uK: f1(), uIn: f1(1), uTr: x.uTr, uLean: x.uLean, uC1: v3(20, 11, 4.5), uC2: v3(9, 2.6, 0.4), uLit: v3() };
  const sg = quad(90, [-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), sm = new THREE.ShaderMaterial({ uniforms: b, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, premultipliedAlpha: true, vertexShader: `attribute float aI; uniform float uT, uK, uIn, uPx, uLean; uniform vec3 uCam, uKnot, uC1, uC2, uTr; varying vec3 vC; varying vec2 vU; ${HASH}
    void main(){ float per = 1.1 + 1.9 * h1(aI), life = .11 + .24 * h1(aI + 5.), c = uT / per + h1(aI + 9.), n = floor(c), a = fract(c) * per / life, s = n * 7.13 + aI * 13.7; vec3 p0, dir; float len;
      if (uIn > .5) { float an = (h1(s) - .5) * 3.3 - .1; vec3 f = vec3(sin(-an), 0., cos(an)); p0 = vec3(.6, 0., 0.) + f * (4.2 + 6.5 * h1(s + 1.)); p0.y = 16. + 5. * h1(s + 2.); dir = normalize(uKnot - p0); p0 += dir * a * (5. + 7. * h1(s + 3.)); len = .025 + .20 * h1(s + 7.) * h1(s + 8.) * h1(s + 13.); }
      else { float an = h1(s) * 6.2832; vec2 e = vec2(cos(an), sin(an)); float y = .8 + 16. * h1(s + 2.) * h1(s + 4.) + a * (9. + 16. * h1(s + 3.)); p0 = vec3(e * (10.9 - .2 * (y - .8) + .9 * (h1(s + 1.) - .3)), 0.).xzy; p0.y = y; p0.z += uLean * (y - .8); dir = normalize(vec3(-e.x * .2, 1., -e.y * .2 + uLean)); len = .15 + 1.3 * h1(s + 7.) * h1(s + 8.); }
      vec3 side = normalize(cross(dir, uCam - p0) + 1e-5); float d = distance(uCam, p0), w = .004 + .012 * h1(s + 6.), we = max(w, uPx * d * 1.6); vec3 p = p0 + side * position.x * we + dir * position.y * len; vU = position.xy; vC = a < 1. ? mix(uC1, uC2, a) * (1. - a * a) * (w / we) * uK * uTr * (.4 + .6 * h1(s + 11.)) * smoothstep(1200., 300., d) : vec3(0.); gl_Position = a < 1. && uK > .01 ? projectionMatrix * modelViewMatrix * vec4(p, 1.) : vec4(2., 2., 2., 1.); }`,
  fragmentShader: 'varying vec3 vC; varying vec2 vU; void main(){ gl_FragColor = vec4(max(vC, 0.) * max(1. - vU.x * vU.x, 0.) * smoothstep(0., .8, vU.y) * smoothstep(1., .88, vU.y), 0.); }' }); sm.onBeforeCompile = () => {}; const sparks = new THREE.Mesh(sg, sm); sparks.frustumCulled = false; sparks.renderOrder = 61;
  const cg = quad(26, [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), cm = new THREE.ShaderMaterial({ uniforms: b, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.NormalBlending, vertexShader: `attribute float aI; uniform float uT, uIn; uniform vec3 uCam, uKnot; uniform float uK2; varying vec2 vU; varying float vA, vS; ${HASH}
    void main(){ float per = 1.4 + 2.4 * h1(aI + 3.), c = uT / per + h1(aI + 7.), n = floor(c), a = fract(c), s = n * 5.77 + aI * 11.3, an = (h1(s) - .5) * 2.9 - .1; vec3 f = vec3(sin(-an), 0., cos(an)), p0 = vec3(.4, 18.2, 0.) + f * (2.7 + 1.1 * h1(s + 1.)); p0.y += -.75 + 1.1 * h1(s + 2.) + a * (.9 + .9 * h1(s + 3.)); p0.xz += (normalize(uKnot - p0)).xz * a * .7;
      float sz = .0032 + .0095 * h1(s + 4.) * h1(s + 5.), r1 = uT * (2. + 5. * h1(s + 6.)) + s, r2 = uT * (1. + 6. * h1(s + 8.)); vec2 q = position.xy * vec2(1., .45 + .5 * h1(s + 9.)) * vec2(1., .25 + .75 * abs(cos(r2))); q = mat2(cos(r1), sin(r1), -sin(r1), cos(r1)) * q * sz; vec3 z = normalize(uCam - p0), X = normalize(cross(vec3(0., 1., 0.), z)), Y = cross(z, X); vU = position.xy; vS = s; vA = smoothstep(0., .06, a) * smoothstep(1., .92, a); gl_Position = h1(s + 12.) < uK2 ? projectionMatrix * modelViewMatrix * vec4(p0 + X * q.x + Y * q.y, 1.) : vec4(2., 2., 2., 1.); }`,
  fragmentShader: 'varying vec2 vU; varying float vA, vS; uniform vec3 uLit; void main(){ float a = atan(vU.y, vU.x), r = length(vU) / (.72 + .16 * sin(a * 3. + vS) + .10 * sin(a * 5. + vS * 2.)); gl_FragColor = vec4(uLit * .12, smoothstep(1., .82, r) * .92 * vA); }' }); b.uK2 = f1(); cm.onBeforeCompile = () => {}; const chips = new THREE.Mesh(cg, cm); chips.frustumCulled = false; chips.renderOrder = 62; object3D.add(sparks, chips);

  const set = (q, a, k = 1) => q.value.set(a[0] * k, a[1] * k, a[2] * k);
  function look(cam, W = 1920, H = 1080) { // everything that hangs on the line of sight
    inv.copy(object3D.matrixWorld).invert(); u.uCam.value.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(inv); const e = cam.projectionMatrix.elements; u.uPx.value = 2 / (e[5] * H); void W;
    kd.copy(KN).sub(u.uCam.value).normalize(); s.uKd.value.copy(kd); s.uE2.value.set(0, 1, 0).addScaledVector(kd, -kd.y).normalize(); s.uE1.value.crossVectors(kd, s.uE2.value);
    P.set(1 / e[0], 0, e[8] / e[0], 0, 1 / e[5], e[9] / e[5], 0, 0, -1); x.uRay.value.setFromMatrix4(inv).multiply(m3.setFromMatrix4(cam.matrixWorld)).multiply(P); // from the picture straight into the hull's frame
    const c = tmp.setFromMatrixPosition(cam.matrixWorld), sc = object3D.matrixWorld.getMaxScaleOnAxis(), oy = object3D.matrixWorld.elements[13], ox = object3D.matrixWorld.elements[12], oz = object3D.matrixWorld.elements[14], D = Math.hypot(ox - c.x, oy - c.y, oz - c.z), z = D + 60 * sc; x.uZ.value = Math.min(0.99999, (-e[10] * z + e[14]) / z);
    const below = oy - c.y, sinE = below / Math.max(D, 1); if (below > 600 * sc && D > 600 * sc && sinE > 0) { const am = 1 / (sinE + 0.05); x.uTr.value.set(Math.exp(-A.tau[0] * am), Math.exp(-A.tau[1] * am), Math.exp(-A.tau[2] * am)); } else x.uTr.value.setScalar(F.gain()); x.uTr.value.multiplyScalar(1 + (A.far - 1) * smooth(D / sc, 8e3, 1.2e5)); } // seen from the ground: through all of the air, by a camera that is open for the night
  const drawn = (r, sc, cam) => { const t = r.getRenderTarget(); if (t) size.set(t.width, t.height); else r.getDrawingBufferSize(size); look(cam, size.x, size.y); };
  for (const m of [seat, ...out.meshes, sparks, chips]) m.onBeforeRender = (r, sc, cam, g, mat) => { drawn(r, sc, cam); mat.uniformsNeedUpdate = true; };

  const F = { object3D, now, stage: 0,
    planet(p) { A = PLANETS[p] || p; }, get air() { return A; }, gain() { return lerp(1, A.bright, smooth(F.X || 0, 0, 0.9)); }, iris() { return (F.amp || 0) * A.iris * smooth(F.X || 0, 0, 0.9); },
    panes(meshes, matrix, eye = V(0, 1.4, 0)) { glass.dispose(); glass = paneGeometry(meshes, matrix, eye); seat.geometry = glass; s.uBall.value = 0; },
    update(t, o, inside) {
      const heat = clamp(o.heat ?? o.glow ?? 0, 0, 1), flown = !(o.m <= 0), X = heat > 0.0005 ? stageOf(A, heat, o.speed ?? A.v0) : 0; F.stage = X; mixRows(A.rows, X, now); F.X = X; const amp = X < 0.62 ? 1 : clamp(heat / Math.max(now.h, 0.02), 0, 1) ** 0.8, on = heat > 0.0005 && amp > 0.004; F.amp = on ? amp : 0;
      const dirt = clamp(o.dirt ?? (flown ? smooth(1 - (o.speed ?? A.v0) / A.v0, A.spent[1][0], A.spent[5][0]) : 0), 0, 1), day = clamp(o.day ?? A.day, 0, 1);
      const w = beat(t), fl = 1 + now.beat * 1.9 * w; F.fl = fl; u.uT.value = t % 240; u.uTick.value = Math.floor(t * 30) % 4093; u.uFl.value = fl * amp; u.uFlV.value = (1 + now.beat * 0.35 * w) * amp; u.uTear.value = now.tear;
      s.uOn.value = on ? 1 : 0; set(s.uVeil, now.veil); set(s.uCore, now.core); set(s.uEdge, now.edge); set(s.uStrC, now.strC, amp); s.uFringe.value.set(0.35, 1.0, 0.85).multiplyScalar(0.55 * smooth(X, 0.7, 1) * (1 - smooth(X, 1.3, 2.2)) * (A === MARS ? 0.6 : 1)); s.uCover.value = now.cover * amp; s.uS.value = now.s; s.uSoft.value = now.soft; s.uTear.value = now.tear * (1 - 0.7 * smooth(X, 3, 3.8)); /* seen from the seat the weak second fire is a haze, not a torn flame */ s.uHook.value = now.hook; s.uStr.value = now.str; s.uLow.value = Math.max(0.55 * (1 - smooth(X, 0.15, 0.5)), smooth(X, 2.7, 3.5)); s.uSh.value = now.sh * amp; s.uDirt.value = dirt; s.uDay.value = on ? day * (1 - 0.8 * heat) : day;
      set(x.uGas, now.gas); set(x.uHalo, now.halo, lerp(1, A.air, smooth(X, 0, 0.9))); set(x.uSheet, now.sheet); set(x.uKnotC, now.knot); set(x.uWake, now.wake); set(x.uCool, now.cool); x.uLean.value = A.lean; x.uL1.value = A.l1; x.uL2.value = A.l2; x.uThread.value = A.thread * amp;
      b.uK.value = on ? smooth(X, 0.5, 1) * amp * (inside ? lerp(0.55, 0, smooth(X, 1.4, 2.6)) : 0.8) : 0; b.uIn.value = inside ? 1 : 0; b.uK2.value = on && inside ? A.chips * smooth(X, 1.02, 1.3) * (1 - 0.8 * smooth(X, 2.6, 3.4)) : 0; set(b.uLit, now.veil, amp);
      seat.visible = inside && (on || dirt > 0.01); for (const m of out.meshes) m.visible = on && !inside; sparks.visible = b.uK.value > 0.01; chips.visible = b.uK2.value > 0.01; object3D.visible = seat.visible || on; },
    before(cam) { object3D.updateWorldMatrix(true, false); look(cam); },
    cabin(out_ = {}) { const c = (out_.color ||= new THREE.Color()), k = (out_.knot ||= new THREE.Color()), d = (out_.dir ||= V(0, 0, 0)), L = (a) => 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2], amp = F.amp || 0; if (!now.veil || amp <= 0) { c.setRGB(1, 0.8, 0.7); k.setRGB(1, 0.9, 0.8); d.copy(KN).sub(EYE).normalize(); out_.strength = out_.knotK = 0; out_.flicker = 1; out_.stops = 0; return out_; }
      const share = 9 * now.s * now.s, mean = [0, 1, 2].map((i) => now.veil[i] + share * now.core[i] + 0.10 * now.edge[i]), top = (REST[A.name] ||= Math.max(...A.rows.map((r) => L(r[2]) + 9 * r[6] * r[6] * L(r[4]) + 0.10 * L(r[5])))), topK = (REST[A.name + 'k'] ||= Math.max(...A.rows.map((r) => r[6] * r[6] * L(r[4])))), one = (o_, a) => { const m = Math.max(...a, 1e-4), g = 0.22 * L(a) / m; o_.setRGB(g + (1 - g) * a[0] / m, g + (1 - g) * a[1] / m, g + (1 - g) * a[2] / m); };
      one(c, mean); one(k, now.core); d.copy(KN).sub(EYE).normalize(); out_.flicker = 1 + (F.fl - 1) * 0.7; out_.strength = clamp(L(mean) / top, 0, 1) * amp * out_.flicker; out_.knotK = clamp(now.s * now.s * L(now.core) / topK, 0, 1) * amp * F.fl; out_.stops = (A === MARS ? 3.5 : 5.4) * Math.sqrt(clamp(L(mean) / top, 0, 1) * amp) * (A === MARS ? 0.5 : 1); return out_; },
    dispose() { glass.dispose(); seat.material.dispose(); out.dispose(); sg.dispose(); sm.dispose(); cg.dispose(); cm.dispose(); } };
  return F;
}
