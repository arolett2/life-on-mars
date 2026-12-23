// Knows where the player is, where the story wants them, and the next door on the way. Feeds the map and the direction strip; draws nothing.
import * as THREE from 'three';
import { placeOf } from '../lib/places.js';
const O = new THREE.Vector3(), D = new THREE.Vector3(), quiet = (f, d) => { try { return f() ?? d; } catch { return d; } };

const seg = (x, z, p, q) => { const dx = q[0] - p[0], dz = q[1] - p[1], t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (z - p[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(p[0] + dx * t - x, p[1] + dz * t - z); }; // distance from a point to a piece of road

export class Guide {
  constructor(ctx) { this.ctx = ctx; this.place = null; this.id = null; this.goals = []; this.marks = []; this.at = { x: 0, y: 0, z: 0, yaw: 0, look: 0, pitch: 0, driving: false }; this.t = 0; this.key = ''; this.changed = 0; this.lostAt = 0; this.sights = []; this.led = null; this.spots = []; this.how = {}; }
  get inst() { return this.ctx.instance; }

  enter(id) {
    this.id = id; const P = this.place = placeOf(id); this.goals = []; this.marks = []; this.key = ''; this.t = 0; this.best = null; this.cool = 60; this.sights = []; this.led = null; this.spots = []; this.how = {}; this.road = []; if (!P) return;
    const N = this.nodes = {}, L = this.links = {}; const add = (k, v) => { N[k] = { id: k, x: v[0], z: v[1], y: v[2] ?? 0, name: typeof v[3] === 'string' ? v[3] : null, to: v[4]?.to || null }; L[k] ||= new Set(); }, tie = (a, b) => { L[a].add(b); L[b].add(a); };
    for (const k in P.nodes) add(k, P.nodes[k]);
    if (P.road) { const [a, b] = P.road.split(' '), R = quiet(() => this.inst.terrain.meta.road, []); let last = a; for (let i = 2; i < R.length - 1; i += 2) { add('r' + i, R[i]); tie(last, 'r' + i); last = 'r' + i; } tie(last, b); this.road = R; }
    for (const s of P.links) s.split(' ').reduce((a, b) => (tie(a, b), b));
    for (const j of P.join || []) { const o = N[j], r = Object.values(N).filter((n) => /^r\d/.test(n.id)).sort((p, q) => Math.hypot(p.x - o.x, p.z - o.z) - Math.hypot(q.x - o.x, q.z - o.z))[0]; if (r) tie(j, r.id); }
    for (const n of Object.values(N)) for (const k in n.to || {}) if (!N[k]) console.warn('places: no node ' + k);
    this.dist = {}; this.look();
  }

  // where the player stands and faces, on foot, floating or driving
  look() {
    const { player, engine } = this.ctx, c = engine.camera, a = this.at, R = this.inst?.rover; a.driving = !!R?.driving; D.set(0, 0, -1).applyQuaternion(c.quaternion);
    a.look = Math.hypot(D.x, D.z) > 0.05 ? Math.atan2(-D.x, -D.z) : a.look; a.pitch = Math.asin(Math.max(-1, Math.min(1, D.y)));
    if (a.driving) { a.x = R.pos.x; a.z = R.pos.z; a.y = R.pos.y; a.yaw = R.yaw; } else if (this.place?.float) { a.x = c.position.x; a.y = c.position.y; a.z = c.position.z; a.yaw = a.look; } else { a.x = player.pos.x; a.y = player.pos.y; a.z = player.pos.z; a.yaw = player.mode === 'none' ? a.look : player.yaw; }
    return a;
  }

  // nothing solid between two points: at the height of a chair seat (not on stairs), of a table and of a chest
  clear(x0, y0, z0, x1, y1, z1, stop = 0.5) {
    const P = this.ctx.player, L = Math.hypot(x1 - x0, y1 - y0, z1 - z0); if (L < stop + 0.05 || !P.bvh) return true;
    D.set(x1 - x0, y1 - y0, z1 - z0).divideScalar(L); const l = Math.hypot(D.x, D.z) || 1, sx = -D.z / l * 0.27, sz = D.x / l * 0.27; // as wide as a pair of shoulders
    for (const h of this.place.float ? [0] : this.place.flat || Math.abs(y1 - y0) > 0.3 ? [0.6, 1.3] : [0.42, 0.6, 1.3]) for (const k of [-1, 1]) { O.set(x0 + sx * k, y0 + h, z0 + sz * k); if (P.raycast(O, D, L - stop)) return false; } return true;
  }

  // Open country. 'line': straight at the goal. 'road': along the road, when the player is on it and it leads there. 'ramp': the pit lies between, so by the ramp. 'way': point to point as in a building, out of the streets behind the city and round the pit.
  _how(goal, a) {
    const o = this.place.open; if (!o) return 'way'; const [gx, gz] = goal.pos, [px, pz, pr] = o.pit, gi = Math.hypot(gx - px, gz - pz) < pr, ai = this.inPit(a.x, a.z), b = o.behind, back = a.x > b[0] && a.x < b[2] && a.z > b[1] && a.z < b[3]; if (gi && ai) return 'way';
    if (goal.road) { const d = Math.min(Math.hypot(a.x - o.home[0], a.z - o.home[1]) - o.home[2], this.off(a.x, a.z) - (a.driving ? o.drive : o.road)); if (d < (this.how[goal.id] === 'road' ? 12 : 0)) return 'road'; }
    if (ai || gi && (Math.hypot(a.x - px, a.z - pz) < o.near || back)) return 'ramp'; return !gi && (back || seg(px, pz, [a.x, a.z], [gx, gz]) < pr) ? 'way' : 'line';
  }
  inPit(x, z) { const o = this.place.open, p = o?.pit; return !!p && Math.hypot(x - p[0], z - p[1]) < p[2] && !(z > o.mouth[0] && this.off(x, z) > o.mouth[1]); } // beside the ramp one is still up on the plain, with a wall of rock in between
  // the rim of the pit is no wall, but nobody should be led over it: only along the road
  rim(a, n) { const p = this.place.open?.pit; if (!p) return false; const ai = this.inPit(a.x, a.z), ni = this.inPit(n.x, n.z); if (ai && ni) return false; if (seg(p[0], p[1], [a.x, a.z], [n.x, n.z]) >= p[2]) return false; return this.off(a.x, a.z) > this.place.open.mouth[1] || this.off(n.x, n.z) > 14; }
  off(x, z) { let d = 1e9; for (let i = 1; i < this.road.length; i++) d = Math.min(d, seg(x, z, this.road[i - 1], this.road[i])); return d; } // metres from the road

  // walking distance of every node from a goal (Dijkstra, a few dozen nodes)
  _dist(goal) {
    const key = goal.id + goal.pos.map((v) => Math.round(v)).join(); if (this.dist[key]) return this.dist[key]; const N = this.nodes, d = {}, next = {}, open = new Set(Object.keys(N)); for (const k in N) d[k] = Infinity;
    if (goal.near && N[goal.near]) d[goal.near] = Math.hypot(goal.pos[0] - N[goal.near].x, goal.pos[1] - N[goal.near].z);
    while (open.size) { let b = null; for (const k of open) if (b === null || d[k] < d[b]) b = k; open.delete(b); if (d[b] === Infinity) break; for (const k of this.links[b]) { const v = d[b] + Math.max(0.1, Math.hypot(N[k].x - N[b].x, N[k].z - N[b].z)); if (v < d[k]) { d[k] = v; next[k] = b; } } }
    return (this.dist[key] = { d, next });
  }

  // points from the player to the goal: [{x, z, y, name}]. The first is the next one to walk to.
  route(goal, a = this.at) {
    if (this.place.open && (this.how[goal.id] = this._how(goal, a)) === 'line') return [{ x: goal.pos[0], z: goal.pos[1], y: goal.pos[2], goal: true }];
    const see = (y, n, Yn) => !this.rim(a, n) && this.clear(a.x, y, a.z, n.x, Yn, n.z, 0.35); const P = this.place, N = this.nodes, [gx, gz, gy] = goal.pos, end = { x: gx, z: gz, y: gy, goal: true }, y = P.flat ? 0 : a.y, Y = (n) => (P.flat ? y : n.y), reach = P.reach || 1e9, level = P.float ? 9 : 2.6;
    const direct = Math.hypot(gx - a.x, gz - a.z); if (Math.abs(Y(end) - y) < level && direct < reach && (goal.stand ? direct < 3.1 || Math.hypot(N[goal.near].x - a.x, N[goal.near].z - a.z) < 1 : !this.rim(a, end) && this.clear(a.x, y, a.z, gx, Y(end), gz, 1.1))) return [end];
    if (!goal.near) return [end];
    const { d, next } = this._dist(goal), all = Object.values(N).filter((n) => d[n.id] < 1e8), chain = (id) => { const l = []; for (let k = id; k; k = next[k]) l.push(N[k]); return l; };
    for (const l of P.lifts || []) { const lo = N[l.low], hi = N[l.high]; if (Math.hypot(a.x - lo.x, a.z - lo.z) < l.r && a.y > lo.y - 1 && a.y < hi.y + 1) { const up = next[l.low] === l.high, to = up ? hi : lo; if (up ? a.y < hi.y - 0.1 : next[l.high] === l.low && a.y > lo.y + 0.3) return [{ ...to, lift: up ? 1 : -1, name: null }, ...chain(to.id).slice(1), end]; } }
    const near = all.filter((n) => Math.abs(Y(n) - y) < level).map((n) => { const s = Math.hypot(n.x - a.x, n.z - a.z); return { n, s, c: s + d[n.id] }; }).sort((p, q) => (p.s > reach) - (q.s > reach) || (p.s > reach ? p.s - q.s : p.c - q.c)); let pick = null;
    for (const { n } of near) if (see(y, n, Y(n))) { pick = n; break; }
    pick ||= [...near].sort((p, q) => p.s - q.s)[0]?.n || all.sort((p, q) => Math.hypot(p.x - a.x, p.z - a.z) - Math.hypot(q.x - a.x, q.z - a.z))[0]; if (!pick) return [end];
    // look further along the way for as long as it can be seen; standing on a point counts as having passed it (on stairs the flights lie side by side, so there one has to stand right on it)
    let l = chain(pick.id); const liftAt = (n) => (P.lifts || []).some((q) => q.low === n.id && next[n.id] === q.high || q.high === n.id && next[n.id] === q.low);
    while (l.length > 1 && !liftAt(l[0])) { const n = l[1], far = Math.hypot(n.x - a.x, n.z - a.z), here = Math.hypot(l[0].x - a.x, l[0].z - a.z) < (P.float ? 0.5 : Math.abs(n.y - l[0].y) > 0.5 && !P.flat ? 0.4 : 1); if (Math.abs(Y(n) - y) >= level) break; if (here || (far < reach && see(y, n, Y(n)))) l = l.slice(1); else break; }
    if (l.length === 1 && !goal.stand && !liftAt(l[0]) && Math.hypot(l[0].x - a.x, l[0].z - a.z) < (P.float ? 0.5 : 0.9)) return [end];
    // a door seen right through is on the way too, although nobody has to turn there
    const s = l[0], sx = s.x - a.x, sz = s.z - a.z, sl = sx * sx + sz * sz, through = sl < 1 ? [] : all.filter((n) => n.name && n.id !== s.id && Math.abs(Y(n) - y) < level).map((n) => ({ n, t: ((n.x - a.x) * sx + (n.z - a.z) * sz) / sl })).filter(({ n, t }) => t > 0.02 && t < 1 && Math.hypot(a.x + sx * t - n.x, a.z + sz * t - n.z) < 1.1).sort((p, q) => p.t - q.t).map(({ n, t }) => { const c = chain(n.id); return { ...n, x: a.x + sx * t, z: a.z + sz * t, name: n.to?.[c[1]?.id] || n.name, pass: true }; });
    return [...through, ...l.map((n, i) => ({ ...n, name: n.to?.[l[i + 1]?.id] || n.name })), end];
  }

  _goals() {
    const P = this.place, c = this.ctx, f = quiet(() => (c.story.flags ? c.story.flags : {}), {}), ids = quiet(() => P.goal(f, this.inst, c), []), out = [];
    for (const id of ids) { const g = P.goals[id]; const pos = quiet(() => (g.exact ? g.exact : g.at(this.inst, c)), null); if (pos) out.push({ id, label: g.label, pos: [pos[0], pos[1], pos[2] ?? 0], near: g.near, stand: !!g.stand, road: !!g.road }); }
    return out;
  }
  // The optional places: what has been seen, which one the player chose, and the nearest ones still to see. Arriving is all it takes; nothing in the story waits for it.
  _sights() {
    const P = this.place, a = this.at, c = this.ctx, f = c.story.flags || {}, set = (k, v) => { quiet(() => c.story.set(k, v)); }, ids = this.goals.map((g) => g.id); if (!P.visit) return; if (P.float && c.player.mode !== 'float') { this.sights = []; this.spots = []; this.led = null; return; } // strapped in
    this.sights = P.visit.map((v) => { const dy = P.flat ? 0 : Math.abs(v.at[2] - a.y), d = Math.hypot(v.at[0] - a.x, v.at[1] - a.z, P.float ? dy : 0), here = d < v.r && dy < 2 && (P.flat || this.clear(a.x, a.y, a.z, v.at[0], v.at[2], v.at[1], 0.9)), k = `been.${this.id}.${v.id}`;
      if (here && this.seeing()) { if (!f[k]) set(k, true); if (f['led.' + this.id] === v.id) set('led.' + this.id, null); } return { ...v, d, been: !!f[k], goal: ids.includes(v.is) }; });
    const to = (v) => ({ ...this.mark({ id: 'v.' + v.id, label: v.name, pos: v.at, near: v.near }), sight: v }), led = this.sights.find((v) => v.id === f['led.' + this.id]); this.led = led ? to(led) : null;
    this.spots = this.sights.filter((v) => !v.been && !v.goal && !v.only && v !== led && v.d < P.far).sort((p, q) => p.d - q.d).slice(0, 3).map(to);
  }
  seeing() { const c = this.ctx, m = c.player.mode; return !c.isBusy() && (m === 'walk' || m === 'float' || this.at.driving); }
  // choose a place on the map, or let go of it again
  lead(id) { const k = 'led.' + this.id, s = this.ctx.story; quiet(() => s.set(k, s.flags[k] === id ? null : id)); this.update(0, true); }
  mark(goal) {
    const a = this.at, way = this.route(goal), n = way.find((p) => !p.pass), via = way.find((p) => p.name && Math.hypot(p.x - a.x, p.z - a.z) > 0.8), len = way.reduce((s, p, i) => s + (i ? Math.hypot(p.x - way[i - 1].x, p.z - way[i - 1].z) : Math.hypot(p.x - a.x, p.z - a.z)), 0);
    const o = this.place.open; let how = o ? this.how[goal.id] : null;
    if (how === 'way' && way.some((p) => p.id === o.down)) { const w = Math.atan2(n.x - a.x, n.z - a.z) - Math.atan2(goal.pos[0] - a.x, goal.pos[1] - a.z); if (Math.cos(w) < 0.94) how = 'ramp'; } // on the edge of the pit the mark points along the edge: say why
    return { id: goal.id, label: goal.label, by: how === 'road' ? 'by the road' : how === 'ramp' ? 'by the ramp' : null, x: n.x, z: n.z, y: n.y, lift: n.lift || 0, via: via && via.name !== goal.label ? via.name : null, left: len, way, goal };
  }

  update(dt, force = false) {
    if (!this.place || !this.inst) return; const a = this.look(); this.t -= dt; if (this.t > 0 && !force) return; const step = 0.2; this.t = step;
    this.goals = this._goals(); this.marks = this.goals.map((g) => this.mark(g)); this._sights(); const key = this.id + this.goals.map((g) => g.id).join();
    if (key !== this.key) { if (this.goals.length) this.changed++; this.key = key; this.best = null; this.cool = 45; }
    // lost: walked a good way without getting any closer, or standing about for long. Said once, then not again for a while.
    const m = this.led || this.marks[0]; if (!m) return; if (m.id + m.by !== this.bestOf) { this.bestOf = m.id + m.by; this.best = null; } this.cool -= step; const b = this.best; if (!b || m.left < b.left - 2) { this.best = { left: m.left, x: a.x, z: a.z, t: 0, went: 0 }; return; }
    const d = Math.hypot(a.x - b.x, a.z - b.z); b.x = a.x; b.z = a.z; b.t += step; if (d < 20) b.went += d; if (this.cool <= 0 && m.left > 6 && (b.went > 45 && m.left > b.left + 6 || b.t > 75)) { this.lostAt++; this.cool = 90; this.best = null; }
  }
}
