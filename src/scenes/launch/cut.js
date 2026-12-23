// The edit: which camera, when, with which lens and exposure. T is seconds from lift-off. Each camera is a real one: fixed to something, panned by a person or a motor.
// CAMERAS are the ones a viewer can choose, at any time; PLAN is what the director shows to a viewer who does not choose. The high part of the climb is in high.js.
import * as THREE from 'three';
import { smooth, clamp } from './stage.js';
import { hullMount, HULL, TAIL } from './mounts.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), lerp = THREE.MathUtils.lerp, DEG = 180 / Math.PI;
const aim = V(0, 0, 0), sway = (t, a, s = 1) => a * (Math.sin(t * 0.9 * s) * 0.6 + Math.sin(t * 2.3 * s + 1) * 0.3 + Math.sin(t * 4.1 * s + 2) * 0.1);
const look = (cam, x, y, z, roll = 0) => { cam.up.set(0, 1, 0); cam.lookAt(x, y, z); if (roll) cam.rotateZ(roll); };
const mid = (m, up) => aim.copy(m.foot).addScaledVector(m.up, up);

// at(T, m, cam, t, stage): place the camera; m is the flight state (foot, up, h, v, throttle). Returns the vertical field of view in degrees. id: what the smoke and the sound go by.
const shore = (T, m, c, t) => { // framed by hand: the nose near the top, the shore near the bottom, letting the ground go as the climb gets fast
  c.position.set(470, -0.9 + sway(t, 0.06), -20); const k = smooth(T, 0, 4.7), D = Math.max(1, Math.hypot(m.foot.x - 470, m.foot.z + 20)), y = m.foot.y, hi = Math.atan((y + lerp(112, 132, smooth(T, 2, 6))) / D), lo = Math.atan((lerp(-40, 0.30 * y - 40, smooth(T, 6.5, 10.2)) + 0.5 * y * smooth(T, 11, 17)) / D);
  look(c, lerp(-6, m.foot.x - 2, k), lerp(44, D * Math.tan((hi + lo) / 2), k), m.foot.z); return lerp(17, (hi - lo) * DEG, k); };
export const SHOT = {
  // across the water from the south-east: side light, the vehicle small and still, vapour drifting; then panning up with it: the column, the cloud, the light on the water
  quiet: { id: 'quiet', cam: 1, exposure: 1.5, shadow: [0, 45, -190, 120], at: shore },
  wide: { id: 'wide', cam: 1, exposure: (T) => lerp(1.5, 1.0, smooth(T, -2.6, -0.4)), shadow: [0, 60, -190, 150], at: shore },
  // beside the ramp at the end of the trench: water, light, then the cloud comes at the lens
  trench: { id: 'trench', cam: 2, exposure: 1.05, shadow: [0, 20, -205, 90], at(T, m, c, t) { const k = smooth(T, -1.8, 0.2) * (1 - smooth(T, 5, 14)); c.position.set(-60, 4.2, -290); look(c, -5 + sway(t, 0.5 * k, 9), 27 + sway(t + 3, 0.6 * k, 11), -224); return 46; } },
  // bolted to the tower at 44 m, looking down the vehicle: clamps, ice, engines climbing past; then down again at the table
  tower: { id: 'tower', cam: 3, exposure: (T) => lerp(0.42, 0.95, smooth(T, 3, 6.4)), /* stopped down for the glare below */ shadow: [0, 45, -190, 75], at(T, m, c, t) { c.position.set(-14.6, 47, -176.5); const s = 1 - smooth(T, 6, 16), y = lerp(lerp(20, Math.min(m.foot.y + 1, 70), smooth(T, 0.8, 3.4)), 12, smooth(T, 6.2, 9.5)); look(c, lerp(-1, 0, smooth(T, 0, 3)) + sway(t, 0.05 * s, 13), y + sway(t + 1, 0.08 * s, 15), -190, 0.03); return 62; } },
  // a long lens a mile away on the western plain, sun behind the vehicle, the assembly hall just out of the picture. It stays with her up to the cloud
  long: { id: 'long', cam: 4, exposure: 0.85, shadow: [0, 100, -190, 150], at(T, m, c, t) { c.position.set(-1000, 7, -1120); const a = mid(m, lerp(46, 2 - 30 * smooth(T, 10, 14), smooth(T, 1, 9))), d = c.position.distanceTo(a), k = d / 1215; look(c, a.x + sway(t, 2.2 * k, 2) * smooth(T, -1, 3), a.y + sway(t + 5, 2.0 * k, 2.3) * smooth(T, -1, 3), a.z); return T < 10.2 ? 9.5 : 2 * Math.atan(Math.tan(lerp(9.5, 12.5, smooth(T, 10.2, 15)) / 2 / DEG) * Math.min(1, 1500 / d)) * DEG; } },
  // under a small fairing on the side of the ship, looking back along the hull at the engines and at everything that is left behind
  hull: { id: 'hull', cam: 5, exposure: 1.0, shadow: null, at(T, m, c, t, st) { hullMount(c, st, HULL); return HULL.fov; } },
  // on the rim of the first stage, looking forward along the ship
  tail: { id: 'tail', cam: 6, exposure: 1.0, shadow: null, at(T, m, c, t, st) { hullMount(c, st, TAIL); return TAIL.fov; } },
};
export const CAMERAS = [{ n: 1, name: 'Shore', place: 'Far shore' }, { n: 2, name: 'Trench', place: 'Flame trench' }, { n: 3, name: 'Tower', place: 'Tower, 47 metres up' }, { n: 4, name: 'Long lens', place: 'Long lens' }, { n: 5, name: 'Hull', place: 'On the ship, looking back' }, { n: 6, name: 'First stage', place: 'On the first stage, looking ahead' }, { n: 7, name: 'Engines', place: 'Under the second stage' }];
export const lowShot = (n, T) => [null, T < -3.1 ? SHOT.quiet : SHOT.wide, SHOT.trench, SHOT.tower, SHOT.long, SHOT.hull, SHOT.tail][n] || SHOT.wide;

// What the director shows. p: from this second of play on. seat: true where the picture belongs to the pilot, unless she chose to stay outside. pair: two cameras side by side.
export const PLAN = [{ p: -1e9, cam: 1, seat: true }, { p: -6.2, cam: 1 }, { p: -3.1, cam: 2 }, { p: 0.15, cam: 3 }, { p: 4.7, cam: 1 }, { p: 10.2, cam: 4 }, { p: 16.6, cam: 5 }, { p: 21.8, cam: 4 },
  { p: 28.6, cam: 4, seat: true }, { p: 34.6, cam: 5, seat: true }, { p: 41.5, cam: 4 }, { p: 46, cam: 6 }, { p: 49.6, cam: 5, pair: [5, 6] }, { p: 56.4, cam: 7 }, { p: 61, cam: 5 }, { p: 65, cam: 7, seat: true }];
export const planAt = (p) => { let i = PLAN.length - 1; while (p < PLAN[i].p) i--; return PLAN[i]; };
// the low part as a list of shots, for the test scene and tools/film.mjs
export const LOW = 28.6, SHOTS = PLAN.filter((x) => x.p >= -7 && x.p < LOW).map((x, i, l) => ({ ...lowShot(x.cam, x.p), from: x.p, to: l[i + 1]?.p ?? LOW }));
export const START = SHOTS[0].from, END = LOW;
export const shotAt = (T) => SHOTS.find((s) => T < s.to) || SHOTS.at(-1);
void clamp;
