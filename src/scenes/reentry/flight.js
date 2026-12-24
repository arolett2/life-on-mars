// The one flight home, for the seat, the cameras outside and the displays alike: everything here is a function of the clock m (seconds since the edge of the air). The numbers are in table.js, written by tools/entry_flight.py.
// World: metres, x east, y up, -z north, the origin of the spaceport's own set. High up she hangs still and the Earth moves under her; from the small parachutes on she is where she is over the sea off the new pad.
import * as THREE from 'three';
import { PAD } from '../earth/roundpad.js';
import { HIGH, LOW, LEGS, DOWN, SUNPORT, SUNAZ, SEA, SITE } from './table.js';
export { LEGS, SEA, SITE };
export const { clamp, lerp, smoothstep: smooth } = THREE.MathUtils;
const V = (x, y, z) => new THREE.Vector3(x, y, z), DEG = Math.PI / 180, Y = V(0, 1, 0);
export { PAD, PADY } from '../earth/roundpad.js';
export const SEAY = -2.6;
export const AT = { glow: 20, knot: 40, white: 70, load: 80, chute: 966, shield: 1009.1, lines: 1095, engines: 1096.2, legs: 1103, flat: -14, legsDown: 1111, over: 1138, down: DOWN };
export const bearing = (b, out = V(0, 0, 0)) => out.set(Math.sin(b * DEG), 0, -Math.cos(b * DEG));
export const BACK = bearing(SEA[1]); // from the pad to where she hangs over the water
// a smooth curve through the rows of the table
const pick = (T, m, last) => { let i = last.i; if (i >= T.length - 1 || T[i][0] > m) i = 0; while (i < T.length - 2 && T[i + 1][0] <= m) i++; last.i = i; return i; }, h0 = { i: 0 }, l0 = { i: 0 };
const through = (T, i, k, c) => { const a = T[i], b = T[i + 1], p = T[i - 1], q = T[i + 2], d = b[0] - a[0], sa = p && a[0] - p[0] < 2.5 * d ? (b[c] - p[c]) / (b[0] - p[0]) : (b[c] - a[c]) / d, sb = q && q[0] - b[0] < 2.5 * d ? (q[c] - a[c]) / (q[0] - a[0]) : (b[c] - a[c]) / d, k2 = k * k, k3 = k2 * k; return a[c] * (2 * k3 - 3 * k2 + 1) + sa * d * (k3 - 2 * k2 + k) + b[c] * (3 * k2 - 2 * k3) + sb * d * (k3 - k2); };
export function numbers(m, o = {}) {
  o.m = m; o.low = m > 950; o.down = m >= AT.down;
  if (o.low) { const i = pick(LOW, m, l0), a = LOW[i], b = LOW[i + 1], k = clamp((m - a[0]) / (b[0] - a[0]), 0, 1), mix = (c) => lerp(a[c], b[c], k); o.height = o.down ? 0 : Math.max(0, through(LOW, i, k, 1)); o.speed = o.down ? 0 : mix(2); o.felt = o.down ? 1 : mix(3); o.toGo = o.down ? 0 : Math.max(0, through(LOW, i, k, 4)); o.kn = o.down ? 0 : mix(5); o.tilt = o.down ? 0 : mix(6); o.edge = o.heat = 0; o.path = -90; o.bank = 0; o.sink = o.down ? 0 : -(through(LOW, i, Math.min(1, k + 0.02), 1) - through(LOW, i, k, 1)) / (0.02 * (b[0] - a[0])); o.lat = SITE[0]; o.lon = SITE[1]; o.heading = SEA[1]; o.el = 90; o.az = SEA[1]; o.slant = o.height; o.mag = 9; return o; }
  if (m < 0) { const w = o.back ||= {}; numbers(0, w); const v = numbers(2, o.back2 ||= {}); Object.assign(o, w); o.back = w; o.m = m; o.height = 120000 - 1108 * m + 6.4 * m * m; o.lat = w.lat + (v.lat - w.lat) / 2 * m; o.lon = w.lon + (v.lon - w.lon) / 2 * m; o.sunShip = w.sunShip + (v.sunShip - w.sunShip) / 2 * m; o.toGo = w.toGo - (w.toGo - v.toGo) / 2 * m; o.felt = o.heat = 0; o.edge = Math.max(0, w.edge + 12 * m); return o; } // before the air she only falls, along the same line
  const i = pick(HIGH, m, h0), a = HIGH[i], b = HIGH[i + 1], k = clamp((m - a[0]) / (b[0] - a[0]), 0, 1), mix = (c) => lerp(a[c], b[c], k), sm = (c) => through(HIGH, i, k, c); // (rolls turn at no more than ten degrees a second, so a straight line between the seconds is what she does; the ends are rounded below)
  o.height = sm(1); o.speed = mix(2); o.path = mix(3); o.felt = mix(4); let d = b[5] - a[5]; if (Math.abs(d) > 180) d -= 360 * Math.sign(d); o.bank = a[5] + d * k; o.edge = mix(6); o.toGo = sm(7); o.lat = sm(8); o.lon = sm(9); o.heading = mix(10); o.sunShip = mix(11); o.el = sm(12); o.az = mix(13); o.slant = sm(14); o.mag = mix(15); o.heat = mix(16); o.kn = o.tilt = 0; o.sink = -o.speed * Math.sin(o.path * DEG); return o;
}
// the roll, eased: the thrusters start and stop her turning within about a second
export const roll = (m) => { if (m > 380 && m < 440) return 90 * smooth(m, 402.5, 415); /* in the quiet stretch the air is too thin for the lift to matter: she turns on her side once, so that the lights, the edge of the world and the stars walk through the windows */ if (m < 14) return 90; /* before the air she is free to lie as she likes: on her side already, with the edge of the world in the big windows */ let s = 0, w = 0; const n = {}; for (let i = -3; i <= 3; i++) { const k = 4 - Math.abs(i); s += numbers(Math.max(0, m + i * 0.3), n).bank * k; w += k; } return s / w; };

// ------------------------------------------------------------- the frame of the Earth: x to the meridian of Greenwich on the equator, y north, z away from 90 degrees east. The same as the maps and the star list
const line = (T, t) => { let i = 1; while (i < T.length - 1 && T[i][0] < t) i++; const [a, b] = [T[i - 1], T[i]]; return lerp(a[1], b[1], (t - a[0]) / (b[0] - a[0])); };
export const geo = (lat, lon, out = new THREE.Matrix3()) => { const ca = Math.cos(lat * DEG), sa = Math.sin(lat * DEG), cb = Math.cos(lon * DEG), sb = Math.sin(lon * DEG); return out.set(-sb, ca * cb, sa * cb, 0, sa, -ca, -cb, -ca * sb, -sa * sb); }; // local east, up, south -> the Earth's frame
const g0 = geo(...SITE), g1 = new THREE.Matrix3();
export const sunPort = (m, out = V(0, 0, 0)) => { const e = line(SUNPORT, m) * DEG; return bearing(SUNAZ, out).multiplyScalar(Math.cos(e)).setY(Math.sin(e)); };
// where the sun stands for somebody at this place
export const sunAt = (m, lat, lon, out = V(0, 0, 0)) => sunPort(m, out).applyMatrix3(g0).applyMatrix3(geo(lat, lon, g1).transpose());

// ------------------------------------------------------------- how she lies in the air. Tail first: the shield goes ahead, the nose looks back along the way she came, 17 degrees off the wind, and that is what lifts her. The load goes along the hull, from the shield to the nose
const TRIM = Math.atan(0.30), d = V(0, 0, 0), l = V(0, 0, 0), r = V(0, 0, 0), n = V(0, 0, 0), f = V(0, 0, 0), mx = new THREE.Matrix4(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), ax = V(BACK.z, 0, -BACK.x);
export const LOOK = 35; // the big windows look away from the lift: down at the Earth when she is upright, at the edge of the world when she lies on her side; turned by this much, so that there is always a horizon in one of them
export function attitudeHigh(out, N, bank) {
  const p = N.path * DEG; bearing(N.heading, d).multiplyScalar(Math.cos(p)).setY(Math.sin(p)); bearing(N.heading + 90, r); l.crossVectors(r, d).normalize(); // l: up, square to the way; r: right
  const b = bank * DEG; f.copy(l).multiplyScalar(Math.cos(b)).addScaledVector(r, Math.sin(b)); n.copy(d).multiplyScalar(-Math.cos(TRIM)).addScaledVector(f, Math.sin(TRIM)); // n: the hull's axis
  f.addScaledVector(n, -f.dot(n)).normalize().applyAxisAngle(n, LOOK * DEG); r.crossVectors(n, f).normalize(); mx.makeBasis(r, n, f); return out.setFromRotationMatrix(mx); // the cabin looks along its -z, that is away from f
}
// from the parachutes on she stands on her tail. lean: degrees of her nose towards the pad; heading: where the big windows look
export function attitudeLow(out, lean, heading, sx = 0, sy = 0) { qa.setFromAxisAngle(ax, -lean * DEG); if (sx || sy) qa.premultiply(qb.setFromAxisAngle(ax, sx * DEG)).premultiply(qb.setFromAxisAngle(BACK, sy * DEG)); return out.copy(qa).multiply(qb.setFromAxisAngle(Y, -heading * DEG)); }
export const headingAt = (m) => lerp(238, 188, smooth(m, 1114, 1132)); // over the sea the windows look at the pad and the lamps behind it; for the last hundred metres she turns so far that the port side looks into the dawn, and the ground stays in the panes when she leans back to brake
export const rel = (o, h) => [o.pos.x - PAD[0], o.pos.z - PAD[1], h];
// how hard the exhaust works on what is under it: a mist from the water from two hundred metres, spray and sand below eighty
export const lifting = (height, thrust) => clamp(thrust * 1.4, 0, 1) * (0.06 * smooth(-height, -330, -190) + 0.27 * smooth(-height, -190, -80) + 0.67 * smooth(-height, -85, -14));
