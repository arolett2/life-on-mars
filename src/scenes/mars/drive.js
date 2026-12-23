// How the rover drives. One heavy body, four wheels that each have their own long spring, damper, load and grip, in 3.71 m/s2.
// Nothing here draws: rover.js hands over the ground and the stones, takes back where she is, and drive_*.js look at the wheels to make dust, marks and sound.
//   const D = createDrive({ height(x, z), ground(x, z) -> { mu, roll, kind, loose }, stones(x, z, r, fn), solids })
//   D.place(x, z, yaw)     D.step(dt, { thr, str, hand, boost })  thr and str -1..1, str + is left     D.pose -> where to draw her, between two steps
// The step is always 1/120 s, whatever the picture does, so she behaves the same at 30 and at 120 frames a second.
import * as THREE from 'three';
const clamp = THREE.MathUtils.clamp, ss = THREE.MathUtils.smoothstep, V = () => new THREE.Vector3(), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const WR = 0.46, WX = 1.02, WZ = 1.18, H = 1 / 120, DROOP = 0.24, BUMP = 0.20;
const G = 3.71, HC = 0.50, IN = [1.05, 1.15, 0.85]; // height of the middle of mass over the wheels' feet; inertia for one unit of mass, about x (pitch), y (turning), z (roll)
const TOP = 23.2, TOP_BOOST = 29.4, PULL = 5.3;   // where the motors have nothing left to give, m/s, and how hard they pull off the mark, m/s2
const SOFT = 0.62;                                // a stone that stands lower than this is driven over, a higher one goes to one side of her

export function createDrive({ height, ground, stones, bvh = () => null, extra = () => [], outward = null, held = null }) {
  const wheels = [[-WX, -WZ], [WX, -WZ], [-WX, WZ], [WX, WZ]].map(([x, z], i) => ({ i, x, z, front: i < 2, s: 0, was: 0, sus: 0, air: false, load: G / 4, spin: 0, turn: 0, slide: 0, dig: 0, at: V(), n: new THREE.Vector3(0, 1, 0), g: { mu: 1.2, roll: 0.35, kind: 'dust', loose: 1 }, stone: 0 }));
  const D = { p: V(), q: new THREE.Quaternion(), v: V(), w: V(), wheels, st: 0, heat: 38, load: 0, air: 0, flight: 0, slip: 0, up: 1, awake: true, help: 0, bodyAcc: V(), odo: 0, events: [], good: null };
  const f = V(), r = V(), u = V(), com = V(), F = V(), Tq = V(), a = V(), b = V(), c = V(), t1 = V(), t2 = V(), n0 = V(), p0 = V(), q0 = new THREE.Quaternion(), s0 = [0, 0, 0, 0], qi = new THREE.Quaternion(), mean = V();
  let acc = 0, tick = 0, near = [], nearAt = V().set(1e9, 0, 0), stuck = 0, free = 0, freeYaw = 0, freeSign = 1, over = 0, still = 0, airT = 0, fall = 0, rolled = 0, lift = 0, shove = 0, ax = 1e9, az = 0, noway = 0, out = null, hitAt = -99, swing = null, due = NaN;
  const axes = () => { f.set(0, 0, -1).applyQuaternion(D.q); r.set(1, 0, 0).applyQuaternion(D.q); u.set(0, 1, 0).applyQuaternion(D.q); };
  const yawOf = () => Math.atan2(-f.x, -f.z);

  // ---- the ground as a wheel feels it: it bridges what is smaller than itself and rolls over a stone in one smooth arc
  function gather() { if (Math.abs(D.p.x - nearAt.x) + Math.abs(D.p.z - nearAt.z) < 1.3) return; nearAt.copy(D.p); near = []; stones(D.p.x, D.p.z, 7.5, (s) => near.push(s)); }
  function stoneTop(x, z, lift) { let h = -1e9, hit = null; for (const s of near) { if (s.tall > SOFT + lift) continue; const dx = x - s.x, dz = z - s.z, q = s.rho + WR, d2 = dx * dx + dz * dz; if (d2 >= q * q) continue; const y = s.cy + Math.sqrt(q * q - d2) - WR; if (y > h) { h = y; hit = s; } } D._stone = hit; return h; }
  const raw = (x, z, dx, dz) => { let h = height(x, z); for (const k of [0.17, 0.33]) { const drop = WR - Math.sqrt(WR * WR - k * k); h = Math.max(h, height(x + dx * k, z + dz * k) - drop, height(x - dx * k, z - dz * k) - drop); } return h; };
  D.gather = gather; D.held = held;

  D.place = (x, z, yaw) => {
    D.p.set(x, 0, z); D.v.set(0, 0, 0); D.w.set(0, 0, 0); D.st = 0; D.q.setFromAxisAngle(a.set(0, 1, 0), yaw); axes(); gather();
    const y = wheels.map((w) => raw(x + r.x * w.x - f.x * w.z, z + r.z * w.x - f.z * w.z, f.x, f.z)), pitch = Math.atan2((y[0] + y[1] - y[2] - y[3]) / 2, 2 * WZ), roll = Math.atan2((y[1] + y[3] - y[0] - y[2]) / 2, 2 * WX);
    D.p.y = (y[0] + y[1] + y[2] + y[3]) / 4; D.q.setFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ')); for (const w of wheels) { w.s = w.was = w.sus = 0; w.turn = 0; w.air = false; }
    swing = null; due = NaN; p0.copy(D.p); q0.copy(D.q); s0.fill(0); acc = 0; stuck = free = over = still = airT = rolled = noway = 0; out = null; ax = 1e9; D.awake = true; D.events.length = 0; axes(); nearAt.x = 1e9; };
  D.setYaw = (yaw) => { axes(); const d = wrap(yaw - yawOf()); if (Math.abs(d) < 1e-5) return; qi.setFromAxisAngle(a.set(0, 1, 0), d); D.q.premultiply(qi); q0.premultiply(qi); D.w.y = 0; axes(); };
  D.setSpeed = (v) => { axes(); due = NaN; if (!v) { D.v.set(0, 0, 0); D.w.set(0, 0, 0); } else D.v.copy(f).multiplyScalar(v); };
  D.speed = () => { axes(); return D.v.dot(f); };

  // ---- things she cannot drive over. Everything is resolved flat, along the ground: what is hit from the side turns her and lets her by, only a square hit stops her
  // soft: a stone that is not much higher than her axles throws her to one side, it does not stand like a wall
  function push(x, z, nx, nz, deep, give = 0.12, soft = 0) {
    if (!(deep > 0)) return; if (soft > 0) { const g = Math.hypot(D.v.x, D.v.z), dx = D.v.x / (g || 1), dz = D.v.z / (g || 1), into = -(nx * dx + nz * dz); if (g > 2 && into > 0.25) { const side = Math.sign(nx * -dz + nz * dx) || 1; nx += -dz * side * soft * 1.7; nz += dx * side * soft * 1.7; const m = Math.hypot(nx, nz); nx /= m; nz /= m; } }
    const k = Math.min(deep, 0.06, Math.max(0, 0.07 - shove)); shove += k; D.p.x += nx * k; D.p.z += nz * k; const rx = x - D.p.x, rz = z - D.p.z, vx = D.v.x + D.w.y * rz, vz = D.v.z - D.w.y * rx, vn = vx * nx + vz * nz; if (vn >= 0) return;
    const arm = rz * nx - rx * nz, j = -(1 + give) * (1 - 0.3 * soft) * vn / (1 + arm * arm / IN[1] * 0.55), go = Math.hypot(D.v.x, D.v.z); D.v.x += nx * j; D.v.z += nz * j; D.w.y += clamp(arm * j / IN[1] * 0.55, -1.6, 1.6);
    // the nose is led along the face of the thing, so that a glancing hit becomes a turn
    const hx = f.x * Math.sign(D.v.dot(f) || 1), hz = f.z * Math.sign(D.v.dot(f) || 1), into = -(hx * nx + hz * nz); if (into > 0.15 && into < 0.93 && go > 0.6) { const side = Math.sign(hz * nx - hx * nz) || 1; D.w.y = clamp(D.w.y + side * 0.22 * into, -1.8, 1.8); const dn = hx * nx + hz * nz; D.v.x += (hx - dn * nx) * 0.02 * go; D.v.z += (hz - dn * nz) * 0.02 * go; }
    if (vn < -1.1 && tick - hitAt > 24) hitAt = tick, D.events.push({ kind: 'hit', k: clamp(-vn / 9, 0.08, 1), x, z });
  }
  const RING = [[-0.8, -1.5], [0, -1.55], [0.8, -1.5], [-0.8, 0], [0.8, 0], [-0.8, 1.5], [0, 1.55], [0.8, 1.5]], hit = { point: V(), distance: 0, faceIndex: 0 };
  function solids(lift) {
    const list = extra(); for (const L of [near, list]) for (const s of L) { if (L === near && (s.tall <= SOFT + lift || lift >= 2)) continue;
      const dx = s.x - D.p.x, dz = s.z - D.p.z; if (dx * dx + dz * dz > (s.r + 2.6) ** 2) continue; const lx = dx * r.x + dz * r.z, lz = -(dx * f.x + dz * f.z), qx = clamp(lx, -1.12, 1.12), qz = clamp(lz, -1.72, 1.72); let ex = qx - lx, ez = qz - lz, d = Math.hypot(ex, ez), R = s.r * 0.82;
      if (d > R) continue; if (d < 1e-4) { const sx = 1.12 - Math.abs(lx), sz = 1.72 - Math.abs(lz); if (sx < sz) { ex = -Math.sign(lx || 1); ez = 0; d = -sx; } else { ex = 0; ez = -Math.sign(lz || 1); d = -sz; } } else { ex /= d; ez /= d; }
      const nx = r.x * ex - f.x * ez, nz = r.z * ex - f.z * ez, m = Math.hypot(nx, nz) || 1; push(D.p.x + r.x * qx - f.x * qz, D.p.z + r.z * qx - f.z * qz, nx / m, nz / m, R - d, 0.12, L === near ? 1 - 0.75 * ss(s.r, 0.6, 1.9) : 0); }
    // ground that stands up like a wall
    if (u.y > 0.45) for (const [x, z] of RING) { const X = D.p.x + r.x * x - f.x * z, Z = D.p.z + r.z * x - f.z * z, up = height(X, Z) - (D.p.y + r.y * x - f.y * z); if (up < 0.8) continue; const gx = height(X - 0.6, Z) - height(X + 0.6, Z), gz = height(X, Z - 0.6) - height(X, Z + 0.6), m = Math.hypot(gx, gz); if (m > 0.9) push(X, Z, gx / m, gz / m, 0.06); }
    { const gx = height(D.p.x - 0.8, D.p.z) - height(D.p.x + 0.8, D.p.z), gz = height(D.p.x, D.p.z - 0.8) - height(D.p.x, D.p.z + 0.8), m = Math.hypot(gx, gz); if (m > 2.2) { push(D.p.x, D.p.z, gx / m, gz / m, 0.06); D.v.x += gx / m * 9 * H; D.v.z += gz / m * 9 * H; } } // on a cliff she slides down, she does not cling
    const B = bvh(); if (!B) return; b.set(D.p.x, D.p.y + 1.1, D.p.z); if (tick % 12 === 0) { const h = B.closestPointToPoint(b, hit, 0, 4.2 + D.v.length() * 0.12); D.close = !!h; } if (!D.close) return;
    for (const y of [0.92, 1.5]) for (const [x, z] of RING) { b.copy(D.p).addScaledVector(r, x).addScaledVector(f, -z).addScaledVector(u, y); if (!B.closestPointToPoint(b, hit, 0, 0.45)) continue; a.subVectors(b, hit.point); const d = a.length(), fl = Math.hypot(a.x, a.z); if (d < 1e-4 || fl < d * 0.45) continue;
      if (near.some((s) => s.tall > SOFT + lift && Math.hypot(s.x - hit.point.x, s.z - hit.point.z) < s.r * 1.4 + 0.15)) continue; /* a stone she has met already; a pebble beside a wall does not take the wall away */ push(hit.point.x, hit.point.z, a.x / fl, a.z / fl, (0.45 - d)); }
  }

  // ---- nobody gets stuck. Four motors can turn her on the spot; then she looks for the side that is open
  function open(yaw) { let d = 0; const sx = -Math.sin(yaw), sz = -Math.cos(yaw), y0 = D.p.y; let h = y0; for (d = 1; d < 7.5; d += 0.75) { const x = D.p.x + sx * d, z = D.p.z + sz * d, y = height(x, z); if (Math.abs(y - h) > 0.75) return d; h = y; for (const s of near) if (s.tall > SOFT && Math.hypot(s.x - x, s.z - z) < s.r + 1.25) return d; }
    const B = bvh(); if (B) for (const o of [-1, 0, 1]) { a.set(D.p.x + sz * o, y0 + 1, D.p.z - sx * o); const q = B.raycastFirst(new THREE.Ray(a.clone(), new THREE.Vector3(sx, 0.02, sz).normalize()), THREE.DoubleSide); if (q && q.distance < d + 1.5 && Math.abs(q.face?.normal.y ?? 0) < 0.75) d = Math.min(d, Math.max(0, q.distance - 1.5)); } return d; }
  D.open = open;
  // and if there is no such side: the nearest piece of ground where she can stand, with nothing built in between. She works her way there, wheels turning, at a walk
  const level = (x, z) => { const h = height(x, z); let lo = h, hi = h; for (const [i, j] of [[1.4, 1.6], [-1.4, 1.6], [1.4, -1.6], [-1.4, -1.6]]) { const y = height(x + i, z + j); lo = Math.min(lo, y); hi = Math.max(hi, y); } return hi - lo; };
  function wayOut(sign) { const B = bvh(); let best = null, cost = 1e9; stones(D.p.x, D.p.z, 16, (s) => { if (s.tall > SOFT) big.push(s); }); for (let R = 3; R < 14; R += 1.8) for (let k = 0; k < 16; k++) { const an = k * Math.PI / 8, x = D.p.x + Math.sin(an) * R, z = D.p.z + Math.cos(an) * R, l = level(x, z); if (l > 1.6 || big.some((s) => Math.hypot(s.x - x, s.z - z) < s.r + 1.9)) continue;
      const y = height(x, z), c0 = R + l * 2 + Math.abs(y - D.p.y) * 0.8 - 1.5 * sign * ((x - D.p.x) * f.x + (z - D.p.z) * f.z) / R; if (c0 >= cost) continue; if (B) { a.set(x, y + 1.2, z); if (B.closestPointToPoint(a, hit, 0, 1.7)) continue; b.set(D.p.x, D.p.y + 1.6, D.p.z); c.set(x, y + 1.6, z).sub(b); const L = c.length(); if (built(B, b, c.divideScalar(L), L)) continue; } cost = c0; best = { x, z, t: 6 }; } big.length = 0; if (!best && D.good && Math.hypot(D.good[0] - D.p.x, D.good[1] - D.p.z) < 25) best = { x: D.good[0], z: D.good[1], t: 9 }; return best; }
  const big = [], built = (B, o, d, L) => { const q = B.raycastFirst(new THREE.Ray(o, d), THREE.DoubleSide); return !!q && q.distance < L && !big.some((s) => Math.hypot(s.x - q.point.x, s.z - q.point.z) < s.r * 1.4 + 0.2); };
  function lookForAWay(sign) { const y = yawOf() + (sign < 0 ? Math.PI : 0); let best = -1e9, at = y; for (let k = 0; k < 24; k++) { const o = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI / 12, s = open(y + o) - Math.abs(o) * 1.15; if (s > best) { best = s; at = y + o; } } freeYaw = at + (sign < 0 ? Math.PI : 0); freeSign = sign; free = 1.6; }

  function step(I) {
    p0.copy(D.p); q0.copy(D.q); for (const w of wheels) s0[w.i] = w.sus; tick++; lift = shove = 0; axes(); gather();
    let thr = clamp(I.thr || 0, -1, 1), str = clamp(I.str || 0, -1, 1); const hand = !!I.hand, stop = !!I.stop; if (stop) thr = 0; const vf = D.v.dot(f), vr = D.v.dot(r), vv = Math.abs(vf), go = Math.hypot(D.v.x, D.v.z), slip = go > 1.5 ? Math.atan2(vr, vv) : 0; D.slip = slip;
    // ---- wanting to go and not going
    if (Math.abs(thr) > 0.3 && !hand && go < 0.55) stuck += H; else if (go > 1.2 || !thr) stuck = Math.max(0, stuck - H * 3); if (D.held && D.held(D, Math.sign(thr))) { stuck = noway = free = 0; out = null; } // the edge of the plain holds her: that is not being stuck
    if (Math.hypot(D.p.x - ax, D.p.z - az) > 1.6 || Math.abs(thr) < 0.3 || hand) { ax = D.p.x; az = D.p.z; noway = 0; } else noway += H; // rocking to and fro is not going
    if (noway > 1.4 && !out) out = wayOut(Math.sign(thr)); if (out && ((out.t -= H) < 0 || Math.abs(thr) < 0.3 || Math.hypot(out.x - D.p.x, out.z - D.p.z) < 0.7)) { out = null; noway = stuck = 0; ax = 1e9; }
    if (stuck > 0.3 && free <= 0 && !out) lookForAWay(Math.sign(thr)); over = stuck > 1.7 ? 1.6 : Math.max(0, over - H * 1.2); D.help = stuck; if (free > 0) { free -= H; if (!thr || Math.sign(thr) !== freeSign) free = 0; }
    // ---- the handbrake swings her round, and the swing has an end: let go past a quarter turn and she comes to rest facing back the way she came
    const drift = hand && Math.abs(str) > 0.15 && go > 2.5, spin = D.w.dot(u); if (drift) { swing ||= { a: 0, to: null, t: 0 }; swing.to = null; swing.t = 0; } else if (swing && swing.to === null) { const p = swing.a + spin * 0.22; if (Math.abs(p) < 1.5) swing = null; else { swing.to = Math.sign(p) * Math.max(1, Math.round(Math.abs(p) / Math.PI)) * Math.PI; swing.dir = Math.sign(spin); } }
    if (swing) { swing.a += spin * H; if (swing.to !== null) { swing.t += H; if (str && Math.sign(str) !== swing.dir && !swing.held) { swing.held = 1; swing.to = swing.a + spin * 0.15; } /* steering against it stops it where she is */ const e = Math.abs(swing.to - swing.a); if (swing.t > 4.5 || go < 0.8 || (swing.held && e < 0.15 && Math.abs(spin) < 0.4) || (e < 0.25 && vf > 1.5)) swing = null; else str = 0; } }
    const settling = !!swing && swing.to !== null; D.settling = settling;
    // ---- the wheel in the hands: full lock when slow, a little when fast, more again to catch a slide
    { const catching = Math.abs(slip) > 0.10 && Math.sign(str) === -Math.sign(slip) * Math.sign(vf || 1) , lim = Math.max(0.60 / (1 + Math.pow(vv / 9.5, 1.5)), catching ? Math.min(0.55, Math.abs(slip) * 0.95 + 0.05) : 0), to = str * lim, holds = Math.min(lim, 13 / Math.max(vv * vv, 1)), more = str && !catching && !hand && Math.abs(D.st) >= holds && D.st * str > 0, tap = 0.10 + 0.05 * ss(vv, 6, 18);
      const rate = catching ? 3.5 : !str ? 2.6 : more ? (lim - holds) / 1.0 + 0.02 : Math.min(1.9, holds / tap) + (D.st * str < 0 ? 1.2 : 0); D.st += clamp(to - D.st, -rate * H, rate * H); } // a key is pressed or it is not: a tap turns her as far as the ground will hold, only a key held down goes on into a slide
    // ---- motors
    const lim = I.boost ? TOP + (TOP_BOOST - TOP) * (1 - ss(D.heat, 101, 109)) : TOP, k = clamp(1 - (vv / lim) ** 2, -1, 1); let pull = 0, brake = 0;
    if (thr > 0) { if (vf < -0.4) brake = 5.2 * thr; else pull = thr * PULL * (I.boost ? 1 + 0.6 * (1 - ss(D.heat, 101, 109)) : 1) * Math.max(k, 0); } else if (thr < 0) { if (vf > 0.4) brake = -5.0 * thr; else pull = thr * 4.2 * Math.max(0, 1 - (vv / 6.5) ** 2); }
    if (k < 0) brake = Math.max(brake, -k * 3); if (stuck > 0.3 || (vv < 4 && wheels.some((w) => w.stone > 0.5))) pull *= 1.6; if ((hand && !drift) || stop) brake = 5.6; const coast = !thr && !hand; if (coast && vv < 1.2) brake = Math.max(brake, 1.6); // motors hold her when she has almost stopped
    const work = Math.min(1.2, Math.abs(pull) / PULL), over_ = I.boost && thr > 0 && vv > 8; D.load = work; { const to = 38 + 34 * Math.min(1, vv / 20) + 14 * work + (over_ ? 66 * (1 - ss(D.heat, 104, 114)) : 0); D.heat += (to - D.heat) * H / (to > D.heat ? 22 : 26); }

    // ---- wheels
    F.set(0, -G, 0); Tq.set(0, 0, 0); com.copy(D.p).addScaledVector(u, HC); let down = 0, digs = 0; mean.set(0, 0, 0); const cs = Math.cos(D.st), sn = Math.sin(D.st), wasDown = airT;
    for (const w of wheels) {
      a.copy(D.p).addScaledVector(r, w.x).addScaledVector(f, -w.z); const cosU = Math.max(u.y, 0.35); let h = raw(a.x, a.z, f.x, f.z), st = stoneTop(a.x, a.z, over); w.stone = Math.max(0, w.stone - H * 6); let nx, nz;
      const e = 0.35; nx = height(a.x - e, a.z) - height(a.x + e, a.z); nz = height(a.x, a.z - e) - height(a.x, a.z + e); n0.set(nx, 2 * e, nz).normalize();
      if (st > h) { const s = D._stone, dx = a.x - s.x, dz = a.z - s.z, m = Math.hypot(dx, dz) || 1, tilt = Math.min(0.42, m / Math.sqrt(Math.max(0.05, (s.rho + WR) ** 2 - m * m))); n0.set(dx / m * tilt, 1, dz / m * tilt).normalize(); h = st; w.stone = 1; }
      if ((tick + w.i) % 4 === 0) w.g = ground(a.x, a.z, w.stone);
      let s = u.y > 0.2 ? (h - a.y) / cosU : -1; if (s < -DROOP) { s = -DROOP; w.air = true; w.was = s; w.sus += (-DROOP - w.sus) * (1 - Math.exp(-14 * H)); w.load = 0; w.slide = 0; w.at.set(a.x, h, a.z); const to = thr ? thr * (18 + 10 * w.front) / WR * 0.8 : w.turn; w.turn += (to - w.turn) * (hand ? 0.05 : 0.02); w.spin += w.turn * H; w.dig = 0; continue; }
      if (w.was > -DROOP + 0.001 && Math.abs(s - w.was) < 0.5) s = w.was + (s - w.was) * 0.42; const rate = clamp((s - w.was) / H, -2.4, 2.4); w.was = s; /* the tyre gives a little, so clods do not hammer */ w.sus += (clamp(s, -DROOP, BUMP + 0.03) - w.sus) * (1 - Math.exp(-70 * H)); w.air = false; mean.add(n0);
      let N = G / 4 * Math.pow((s + DROOP) / DROOP, 1.6) + (s > 0.08 ? 110 * (s - 0.08) : 0) + rate * (rate > 0 ? 1.25 : 1.65); const mate = wheels[w.i ^ 1]; if (!mate.air) N += 2.2 * (s - mate.was); N = clamp(N, 0, 11); w.load = N; w.n.copy(n0); w.at.set(a.x, h, a.z); if (N <= 0) { w.slide = 0; w.dig = 0; continue; } down++;
      if (s > 0.34 && n0.y > 0.6) { lift = Math.max(lift, Math.min((s - 0.34) * 0.6, 0.05)); const vn = D.v.dot(n0); if (vn < 0) D.v.addScaledVector(n0, -vn * 0.25); }
      b.set(a.x, h, a.z).sub(com); c.crossVectors(D.w, b).add(D.v); // how fast the ground goes by under this wheel
      t1.copy(f); if (w.front) t1.multiplyScalar(cs).addScaledVector(r, -sn); t1.addScaledVector(n0, -t1.dot(n0)).normalize(); t2.crossVectors(t1, n0); const vl = c.dot(t2), vx = c.dot(t1), g = w.g;
      const Ne = Math.min(N, G * 0.75), max = g.mu * Ne * (stuck > 0.3 || (w.stone && vv < 4) ? 1.4 : 1), rear = !w.front; let fx = pull * (rear ? 0.29 : 0.21) * clamp(N / (G / 4), 0.25, 1.6), locked = false;
      const br = brake / 4 + (g.roll / 4 + 0.0072 * Math.abs(vx)) * (vv > 0.05 ? 1 : 0); if (drift && rear) { locked = true; fx = -Math.sign(vx) * Math.min(Math.abs(vx) / H * 0.2, max * 0.55); } else fx -= Math.sign(vx) * Math.min(Math.abs(vx) / H * 0.22, br);
      const want = Math.abs(fx); fx = clamp(fx, -max, max); const al = Math.atan2(vl, Math.abs(vx) + 0.7), curve = Math.sin(1.42 * Math.atan(5.2 * al)), side = max * (rear ? 0.92 : 1) * (locked ? 0.42 : 1) * Math.sqrt(Math.max(0.12, 1 - 0.8 * (fx / (max || 1)) ** 2)); let fy = -side * curve; const cap = Math.abs(vl) / H * 0.2; fy = clamp(fy, -cap, cap);
      F.addScaledVector(n0, N).addScaledVector(t1, fx).addScaledVector(t2, fy); b.y *= 0.8; a.copy(t1).multiplyScalar(fx).addScaledVector(t2, fy).addScaledVector(n0, N); Tq.add(c.crossVectors(b, a));
      w.slide = Math.hypot(Math.abs(vl), locked ? vx : 0); w.dig = clamp((want - max * 0.92) / (max * 0.5 + 0.1), 0, 1) + (pull && vv < 5 ? work * (1 - vv / 5) * 0.8 : 0); digs = Math.max(digs, w.dig); const roll = locked ? 0 : vx / WR + Math.sign(pull) * w.dig * 6; w.turn += (roll - w.turn) * (1 - Math.exp(-30 * H)); w.spin += w.turn * H;
    }
    if (down) mean.normalize(); else { mean.set(height(D.p.x - 1, D.p.z) - height(D.p.x + 1, D.p.z), 2, height(D.p.x, D.p.z - 1) - height(D.p.x, D.p.z + 1)).normalize(); }
    if (mean.y < 0.72) { const m = Math.hypot(mean.x, mean.z) || 1; mean.set(mean.x / m * 0.694, 0.72, mean.z / m * 0.694); } // she never leans further than a slope she could stand on
    // ---- a hand on her shoulder. Nobody sees it: it keeps a slide a slide, brings her level in the air, and never lets her lie on her roof
    const tilt = Math.acos(clamp(u.dot(mean), -1, 1)); a.crossVectors(u, mean); const al = a.length(); if (al > 1e-4) a.divideScalar(al); else a.copy(f);
    if (settling && down && vf < 0 && thr >= 0) F.addScaledVector(D.v, -Math.min(3.5, go * 2) / Math.max(go, 0.1)); // the wheels dig in while she rolls backwards out of it
    if (settling && down) Tq.addScaledVector(u, clamp((swing.to - swing.a) * 11 - D.w.dot(u) * 6, -10, 10));
    if (settling && down >= 2) { if (tilt > 0.42) Tq.addScaledVector(a, Math.min(16, (tilt - 0.42) * 28)); } else if (down >= 2) { const max = drift ? 9 : 0.36, ex = Math.max(0, Math.abs(slip) - max); if (vf > 2) Tq.y -= Math.sign(slip) * Math.min(ex * 16, 9); const wy = D.w.dot(u); if (vf > 2 && !drift) { const top = 0.55 + 7 / Math.max(vv, 5); if (Math.abs(wy) > top) Tq.addScaledVector(u, -(wy - Math.sign(wy) * top) * 5); if (!drift) { const hold = 4.3 / Math.max(vf, 3) * (1 + 0.9 * ss(Math.abs(D.st) * vv * vv, 13, 34)), to = clamp(vf * D.st / 2.36, -hold, hold); Tq.addScaledVector(u, clamp((to - wy) * 3.2, -4, 4) * ss(vf, 4, 9)); } if (!str) Tq.addScaledVector(u, -wy * 1.1); }
      if (drift && go > 2.5) { const to = str * 2.5 * ss(go, 2, 6); Tq.addScaledVector(u, clamp((to - wy) * 3.4, -5, 5)); } if (tilt > 0.42) Tq.addScaledVector(a, Math.min(16, (tilt - 0.42) * 28)); }
    else { Tq.addScaledVector(a, clamp(tilt * 5.0 + Math.max(0, tilt - 0.7) * 10, 0, 14)); b.copy(D.w).addScaledVector(u, -D.w.dot(u) * 0.55); Tq.addScaledVector(b, -2.6); }
    if (u.y < 0.45) { rolled += H; if (rolled > 0.15) { Tq.addScaledVector(a, 12); F.y += G * 0.8; Tq.addScaledVector(D.w, -2.2); } } else rolled = 0;
    // ---- body against the ground
    for (const [x, y, z] of [[-0.95, 0.62, -1.8], [0.95, 0.62, -1.8], [-0.95, 0.62, 1.8], [0.95, 0.62, 1.8], [-0.62, 2.1, -0.5], [0.62, 2.1, -0.5], [-0.62, 2.1, 0.8], [0.62, 2.1, 0.8]]) { b.set(0, 0, 0).addScaledVector(r, x).addScaledVector(u, y).addScaledVector(f, -z); const d = height(D.p.x + b.x, D.p.z + b.z) - (D.p.y + b.y); if (d <= 0 || (d > 0.7 && u.y > 0.45)) continue; /* that is a wall, not the ground: see solids() */ b.addScaledVector(u, -HC); c.crossVectors(D.w, b).add(D.v); const up = c.y > 0.4 ? 0 : clamp(50 * d - 7 * c.y, 0, 14); a.set(-c.x * 0.5, up, -c.z * 0.5); F.add(a); Tq.add(c.crossVectors(b, a)); if (d > 0.25) lift = Math.max(lift, Math.min((d - 0.25) * 0.3, 0.04)); }
    // ---- looking for a way out
    if (free > 0 && down) { const e = wrap(freeYaw - yawOf()); Tq.addScaledVector(u, clamp(e * 12 - D.w.dot(u) * 5, -8, 8)); if (Math.abs(e) < 0.9 || stuck > 2) { const sp = D.v.dot(f) * freeSign; if (sp < 1.8) F.addScaledVector(f, freeSign * 3.2 * (1 - Math.abs(e) / 3.2)); } if (stuck > 1.6) F.y += 1.4; }
    if (I.face != null && down) { const e = wrap(I.face - yawOf()); Tq.addScaledVector(u, clamp(e * 7 - D.w.dot(u) * 5, -5, 5)); } // four motors turn her on the spot
    // ---- move
    D.v.addScaledVector(F, H); qi.copy(D.q).invert(); Tq.applyQuaternion(qi); Tq.set(Tq.x / IN[0], Tq.y / IN[1], Tq.z / IN[2]).applyQuaternion(D.q); D.w.addScaledVector(Tq, H); D.w.multiplyScalar(1 - 0.35 * H); const wl = D.w.length(); if (wl > 4) D.w.multiplyScalar(4 / wl); D.bodyAcc.copy(F); D.bodyAcc.y += G;
    if (out) { const dx = out.x - D.p.x, dz = out.z - D.p.z, m = Math.hypot(dx, dz) || 1, y = Math.max(height(D.p.x, D.p.z), height(D.p.x + dx / m, D.p.z + dz / m)) + 0.15 - D.p.y; D.v.x += (dx / m * 2.6 - D.v.x) * 5 * H; D.v.z += (dz / m * 2.6 - D.v.z) * 5 * H; D.v.y += (clamp(y * 3, -2.5, 2.6) - D.v.y) * 8 * H; D.w.multiplyScalar(1 - 3 * H); }
    outward?.(D, H); if (!out) solids(over);
    // the ground can turn her upwards, it cannot make her faster: what she has in speed and height together comes from the motors, but for the little the springs give back
    if (down && D.v.y > 6.5) D.v.y -= (D.v.y - 6.5) * 0.25; { const vv2 = D.v.lengthSq(), e = 0.5 * vv2 + G * D.p.y; if (due !== due || go < 4 || out || free > 0 || stuck > 0.3) due = e + 5; else { due = Math.min(due + (Math.abs(pull) * 1.3 * go + 1) * H, e + 5); if (e > due) { const k = Math.sqrt(Math.max(0.6, 1 - 2 * (e - due) / vv2)); D.v.multiplyScalar(k); } } }
    D.p.addScaledVector(D.v, H); // the middle of mass moves; the feet turn round it
    a.copy(u).multiplyScalar(HC); D.p.add(a); qi.set(D.w.x * H / 2, D.w.y * H / 2, D.w.z * H / 2, 0).multiply(D.q); D.q.set(D.q.x + qi.x, D.q.y + qi.y, D.q.z + qi.z, D.q.w + qi.w).normalize(); axes(); D.p.addScaledVector(u, -HC);
    if (u.y < 0.5) { a.set(u.z * -1, 0, u.x); if (a.lengthSq() < 1e-4) a.copy(f); a.normalize(); const k = Math.min((0.5 - u.y) * 14, 5) * H; qi.setFromAxisAngle(a, k); D.q.premultiply(qi); const wa = D.w.dot(a); if (wa < 0) D.w.addScaledVector(a, -wa * 0.3); axes(); } // sixty degrees is as far as she tips; past that something always brings her back
    if (rolled > 0.9) { a.crossVectors(u, mean); if (a.lengthSq() < 1e-4) a.copy(f); a.normalize(); qi.setFromAxisAngle(a, 1.7 * H); D.q.premultiply(qi); D.w.multiplyScalar(0.9); D.v.multiplyScalar(0.97); lift = Math.max(lift, clamp(height(D.p.x, D.p.z) + 0.3 + 1.1 * Math.max(0, 0.6 - u.y) - D.p.y, 0, 0.02)); axes(); } // still on her side: she is rolled back, slowly, as four people would
    if (D.p.y < height(D.p.x, D.p.z) - 0.6) lift = Math.max(lift, 0.045); D.p.y += lift;
    D.odo += go * H; D.up = u.y; D.down = down;
    // ---- flight and landing
    if (!down) { if (airT < 0.3 && D.v.y > 2.0) D.v.y -= (D.v.y - 2.0) * 8 * H; if (airT > 0.75) D.v.y -= 2.8 * Math.min(1, (airT - 0.75) * 1.6) * H; else if (D.p.y - height(D.p.x, D.p.z) < 0.5 && Math.abs(D.v.y) < 1.1) D.v.y -= 2.2 * H; airT += H; /* long flights are made a little shorter, nobody sees by whom */ fall = D.v.y; D.flight = airT; } else { if (wasDown > 0.12) D.events.push({ kind: 'land', k: clamp((-fall + wasDown) / 4.5, 0.1, 1), t: wasDown }); airT = 0; D.flight = 0; } D.air = airT;
    // ---- asleep when parked
    if (coast && !free && go < 0.12 && D.w.lengthSq() < 0.004 && down >= 3 && (u.y > 0.8)) { still += H; D.v.multiplyScalar(0.9); D.w.multiplyScalar(0.9); if (still > 0.5) { D.awake = false; D.v.set(0, 0, 0); D.w.set(0, 0, 0); } } else still = 0;
    if (!(D.p.y > -1e4 && D.p.y < 1e4)) { const g = D.good || [10, 264, 0]; D.place(...g); }
    if (down === 4 && tilt < 0.3 && go > 1 && !near.some((s) => s.tall > SOFT && Math.hypot(s.x - D.p.x, s.z - D.p.z) < s.r + 3)) D.good = [D.p.x, D.p.z, yawOf()];
  }
  D.step = (dt, I) => { if (!D.awake) { if (!I.thr && !I.str && I.face == null) { acc = 0; p0.copy(D.p); q0.copy(D.q); for (const w of wheels) s0[w.i] = w.sus; return; } D.awake = true; still = 0; } acc = Math.min(acc + dt, 0.25); while (acc >= H - 1e-9) { step(I); acc -= H; } acc = Math.max(acc, 0); };
  const P = (D.pose = { p: V(), q: new THREE.Quaternion(), s: [0, 0, 0, 0], yaw: 0, pitch: 0, roll: 0 }), eul = new THREE.Euler();
  D.draw = () => { const k = clamp(acc / H, 0, 1); P.p.lerpVectors(p0, D.p, k); P.q.slerpQuaternions(q0, D.q, k); for (const w of wheels) P.s[w.i] = s0[w.i] + (w.sus - s0[w.i]) * k; eul.setFromQuaternion(P.q, 'YXZ'); P.yaw = eul.y; P.pitch = eul.x; P.roll = eul.z; return P; };
  return D;
}

/** What the wheels stand on, from the masks the ground is painted with. */
export function groundOf(T, padH) {
  const K = { pad: { mu: 1.38, roll: 0.16, kind: 'concrete', loose: 0 }, road: { mu: 1.30, roll: 0.24, kind: 'road', loose: 0.55 }, rock: { mu: 1.42, roll: 0.28, kind: 'rock', loose: 0.12 }, gravel: { mu: 1.18, roll: 0.36, kind: 'gravel', loose: 0.7 }, dune: { mu: 1.04, roll: 0.62, kind: 'sand', loose: 1.25 }, dust: { mu: 1.20, roll: 0.36, kind: 'dust', loose: 1 }, stone: { mu: 1.3, roll: 0.3, kind: 'rock', loose: 0.05 } };
  return (x, z, stone) => (stone ? K.stone : padH(x, z) > 0.03 ? K.pad : T.mask.road(x, z) > 0.45 ? K.road : T.mask.rock(x, z) > 0.6 ? K.rock : T.mask.ripple(x, z) > 0.45 ? K.dune : T.mask.gravel(x, z) > 0.55 ? K.gravel : K.dust);
}
/** Stones as drive.js wants them: how high one stands, and the ball whose top it is. */
export function stonesOf(rocks) {
  const ex = rocks.geo.map((l) => { const g = l[l.length - 1]; g.computeBoundingBox(); const b = g.boundingBox; return { top: b.max.y, r: (b.max.x - b.min.x + b.max.z - b.min.z) / 4 }; }), known = new WeakMap();
  const of = (s) => { let o = known.get(s); if (o) return o; const m = s.m, e = ex[s.s], sy = Math.hypot(m[4], m[5], m[6]), t0 = Math.max(0.01, m[13] + e.top * sy * 0.97 - s.y), tall = s.r < 0.5 ? Math.min(t0, 0.5) : t0, top = s.y + tall, r = Math.max(0.05, s.r * e.r, s.r < 0.5 ? tall * 1.15 : 0), rho = (r * r + tall * tall) / (2 * tall); o = { x: s.x, z: s.z, r, tall, rho, cy: top - rho, src: s }; known.set(s, o); return o; };
  return (x, z, far, fn) => { for (const c of [0, 1, 2]) rocks.near(c, x, z, c === 0 ? far + 2 : c === 1 ? far : 4.5, (s) => { if (s.r < 0.08) return; const dx = s.x - x, dz = s.z - z, q = far + s.r; if (dx * dx + dz * dz < q * q) fn(of(s)); }); };
}
