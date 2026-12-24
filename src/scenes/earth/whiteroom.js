// The white room at the end of the arm, the crew hatch of Perihelion and the airlock behind it. Model: tools/bl/earth_white.py.
// The hatch opens for whoever comes to it. Inside the airlock the way on goes through a second door: the outer one swings shut first, the lamp goes down, and in that dark the ship is loaded.
import * as THREE from 'three';
import { loadSet } from '../../core/set.js';
import { applyProbe } from '../../core/shading.js';
import { mergeTints } from './merge.js';
import { trim } from './trim.js';
import { patched, whitePaint } from './surfaces.js';
// coated cloth: a coarse weave, a double seam along every fold, creases that run from fold to fold, grey in the valleys and where hands and suits go past
const BOOT = `{ float w = max(abs(vLwp.z + 190.), vLwp.y - 79.53), px = max(length(dFdx(vLwp)), length(dFdy(vLwp))), near = 1. - smoothstep(.0012, .006, px), run = abs(vLwp.z + 190.) > vLwp.y - 79.53 ? vLwp.y : vLwp.z; vec4 d4 = abs(w - vec4(.92, .85, .77, .70)); float d = min(min(d4.x, d4.y), min(d4.z, d4.w)), valley = smoothstep(-4.56, -4.44, vLwp.x);
  float cr = texture2D(tG, vec2(run * .9, w * .45), 3.5).r, c2 = texture2D(tG, vec2(run * .9 + .012, w * .45), 3.5).r, big = texture2D(tG, vec2(run * .31 + .2, w * .6)).g; vec2 t = vec2(run, w) * 330.; float wv = sin(t.x) * sin(t.y);
  float seam = smoothstep(.0035, .0015, abs(d - .012)) * step(.38, fract(run * 95.)) * near; vec3 along = abs(vLwp.z + 190.) > vLwp.y - 79.53 ? vec3(0., 1., 0.) : vec3(0., 0., 1.);
  alb = vec3(.47, .475, .46) * (.94 + .10 * cr) * (1. + .10 * wv * near); alb *= mix(vec3(1.), vec3(.62, .60, .56), valley * .75); alb *= mix(vec3(1.), vec3(.74, .70, .64), smoothstep(.50, .72, big) * .55 + .35 * smoothstep(78.35, 78., vLwp.y)); alb = mix(alb, vec3(.72, .71, .66), seam * .8); alb *= 1. - .22 * smoothstep(.007, .0, abs(d - .012)) * near;
  nrm = normalize(Ng + (viewMatrix * vec4(along * clamp((cr - c2) * 1.1, -.06, .06), 0.)).xyz); ro = .62 + .2 * big; me = 0.; }`;
const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, ease = (k) => k * k * k * (k * (6 * k - 15) + 10), DEG = Math.PI / 180;
export const LOCK = { pos: [-3.05, 78, -190], yaw: Math.PI / 2 };

export const loadWhite = (ctx) => loadSet(ctx.assetURL('sets/earth_white.glb'), ctx);
// the first white room and the painted-on hatch go
export function makeRoom(pad, rocket) { pad.markers.wr_panel.pos.set(-6.32, 80.2, -191.86); trim(pad.root, [-7.72, 77.6, -192.2], [-4.1, 81.2, -187.8]); trim(rocket.root, [-5.3, 76.75, -190.895], [-4.04, 81.45, -189.105]); }

export function createWhiteRoom(ctx, set, { pApron }) {
  const { player, audio, interact, ui, story, engine } = ctx, M = set.markers, root = set.root, sfx = (id, o) => { try { return audio.play(id, o); } catch { return null; } };
  const node = (n) => { let r = null; root.traverse((o) => { if (!r && (o.userData.name === n || o.name === n)) r = o; }); return r; };
  // things that turn: a group at the hinge, the model hung into it
  const pivot = (name, marker, more = []) => { const g = new THREE.Group(); g.position.copy(M[marker].pos); root.add(g); g.updateMatrixWorld(true); for (const n of [name, ...more]) { const o = node(n); if (o) g.attach(o); } return g; };
  const wheel = pivot('DYN_hatchwheel', 'hatch_wheel'), hatch = pivot('DYN_hatch', 'hatch_hinge'); hatch.attach(wheel); const lockWheel = pivot('DYN_lockwheel', 'lock_wheel'), leaf = [pivot('DYN_wr_doorS', 'wr_doorS'), pivot('DYN_wr_doorN', 'wr_doorN')];
  const swung = whitePaint(root, [hatch]);
  // between the end of the room and the hull hangs a boot of cloth in two folds: without it one looked past the open hatch at the dark outside of the ship
  const boot = (() => { const rings = [[1.00, 77.96, 80.50, -4.60], [.92, 77.97, 80.43, -4.47], [.85, 77.975, 80.37, -4.57], [.77, 77.98, 80.31, -4.43], [.70, 77.985, 80.25, -4.51], [.605, 77.99, 80.17, -4.335], [.597, 77.985, 80.062, -4.283]], P = [], q = ([w, lo, hi, x]) => [[x, lo, -190 - w], [x, hi, -190 - w], [x, hi, -190 + w], [x, lo, -190 + w]]; for (let i = 0; i + 1 < rings.length; i++) { const a = q(rings[i]), b = q(rings[i + 1]); for (let k = 0; k < 3; k++) P.push(...a[k], ...b[k], ...a[k + 1], ...a[k + 1], ...b[k], ...b[k + 1]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.computeVertexNormals(); const o = new THREE.Mesh(g, patched(ctx.mats.getMat('fabric@a3a6a5'), 'boot', '', {}, BOOT)); o.material.side = THREE.DoubleSide; o.receiveShadow = true; o.userData.noCollide = true; root.add(o); return o; })();
  const cols = [], blind = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, visible: false }), solid = (par, size, pos) => { const m = new THREE.Mesh(new THREE.BoxGeometry(...size), blind); m.position.set(...pos); m.castShadow = m.receiveShadow = false; par.add(m); cols.push(m); return m; };
  const hatchCol = solid(hatch, [0.1, 2.0, 1.14], [0, 1.01, -0.6]); void hatchCol; const leafCol = leaf.map((g, i) => solid(g, [0.05, 2.0, 0.62], [0, 1.05, (i ? 1 : -1) * 0.32]));
  // small things written on walls
  const cv = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }, own = [];
  const put = (marker, w, h, tex, { face, off = 0.002, par = root, rough = 0.6, clear = false, glow = 0, pos } = {}) => { const m = new THREE.MeshStandardMaterial(glow ? { color: 0x050505, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: glow, roughness: 0.3 } : { map: tex, roughness: rough, transparent: clear, alphaTest: clear ? 0.02 : 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.copy(pos || M[marker].pos); o.rotation.y = face; o.translateZ(off); o.receiveShadow = !clear; root.add(o); if (par !== root) { o.updateMatrixWorld(true); par.attach(o); } own.push(o); return o; };
  const T = (g, s, x, y, px, col, o = {}) => { g.fillStyle = col; g.font = `${o.w ?? 700} ${px}px ${o.f ?? '"Avenir Next Condensed","Helvetica Neue",Arial,sans-serif'}`; g.textAlign = o.a ?? 'left'; g.textBaseline = 'middle'; if ('letterSpacing' in g) g.letterSpacing = (o.s ?? 0) + 'px'; g.fillText(s, x, y); };
  const S = 0, N = Math.PI, E = Math.PI / 2, W = -Math.PI / 2; // a plane turned so looks: south, north, east, west
  put('hatch_face', 0.62, 0.3, cv(620, 300, (g) => { T(g, 'PERIHELION', 310, 58, 74, '#1d3557', { a: 'center', s: 8 }); T(g, 'CREW HATCH', 310, 126, 42, '#1d3557', { a: 'center', s: 10 }); g.fillStyle = '#c4432a'; g.fillRect(60, 170, 500, 5); T(g, 'TURN WHEEL LEFT  ·  STAND CLEAR OF THE SWING', 310, 206, 23, '#c4432a', { a: 'center', s: 1 }); T(g, 'DOOR OPENS TOWARDS YOU', 310, 242, 23, '#c4432a', { a: 'center', s: 1 }); }), { face: W, clear: true, par: hatch });
  const HAND = '"Bradley Hand","Noteworthy","Marker Felt","Comic Sans MS",cursive', names = ['Hollis + Okafor', 'M. Vance', 'Vance again', 'Lark was here', 'R. Adeyemi', 'Not Lark', 'J. Sorensen 1998', 'Ita & Per', 'D. Lindqvist', 'Vance, third time', 'T. Brandt (only looking)', 'S. Moreau', 'Come back with my pen', 'Aiko', 'K. Osei', 'Good room. No windows. Fixed.', 'E. Whitcombe 2004', 'Bringing cake'];
  const wall = put('wr_names', 0.86, 0.96, cv(860, 960, (g, w, h) => { T(g, 'EVERYBODY WHO GOES THROUGH THE DOOR SIGNS THE WALL', w / 2, 40, 25, '#7a7768', { a: 'center', s: 2 }); names.forEach((s, i) => { g.save(); const x = 40 + (i % 3) * 268 + ((i * 53) % 30), y = 120 + Math.floor(i / 3) * 138 + ((i * 37) % 50); g.translate(x, y); g.rotate(((i * 71) % 17 - 8) * DEG); T(g, s.length > 20 ? s.slice(0, 20) : s, 0, 0, 30 + (i * 29) % 12, ['#22304a', '#1f1f22', '#8c2f20'][i % 3], { f: HAND, w: 600 }); if (s.length > 20) T(g, s.slice(20), 8, 34, 28, ['#22304a', '#1f1f22', '#8c2f20'][i % 3], { f: HAND, w: 600 }); g.restore(); }); }), { face: E, clear: true });
  let signed = false; const sign = (on) => { if (!on || signed) return; signed = true; const t = wall.material.map, g = t.image.getContext('2d'); g.save(); g.translate(330, 905); g.rotate(-0.07); T(g, 'Lark, again', 0, 0, 44, '#22304a', { f: HAND, w: 600 }); g.restore(); t.needsUpdate = true; };
  put('wr_list', 0.62, 0.84, cv(620, 840, (g, w, h) => { g.fillStyle = '#f2efe4'; g.fillRect(0, 0, w, h); g.fillStyle = '#1d3557'; g.fillRect(0, 0, w, 92); T(g, 'WHITE ROOM', 30, 48, 46, '#f2efe4', { s: 5 }); ['Overshoes off, or on, but the same on both feet', 'Pockets. Then the other pockets', 'Watch, ring, chain: say so if they stay', 'Helmet ring wiped, seal wiped, seal looked at', 'Gloves: pull each finger', 'Suit on the cart for one minute, needle does not move', 'Sign the wall', 'Shake hands', 'Go'].forEach((s, i) => { const y = 142 + i * 72; g.strokeStyle = '#33343a'; g.lineWidth = 3; g.strokeRect(32, y - 15, 30, 30); T(g, s, 82, y, 25, '#2a2b30', { w: 500 }); }); T(g, 'Nobody is late up here.', 32, h - 34, 27, '#8c2f20', { f: HAND, w: 600 }); }), { face: E, off: 0.006 });
  put('wr_sign', 1.5, 0.15, cv(1500, 150, (g, w, h) => { g.fillStyle = '#1d3557'; g.fillRect(0, 0, w, h); T(g, 'MIND YOUR HEAD, YOUR TETHER AND THE STEP', w / 2, 78, 62, '#f0ead8', { a: 'center', s: 5 }); }), { face: S, off: 0.055 });
  for (let i = 0; i < 3; i++) put('wr_clip' + i, 0.17, 0.24, cv(340, 480, (g, w, h) => { g.fillStyle = '#f4f1e6'; g.fillRect(0, 0, w, h); T(g, ['CLOSEOUT', 'WEATHER', 'WHO HAS WHAT'][i], 20, 40, 30, '#1f1f22', { s: 2 }); g.strokeStyle = '#a7a294'; for (let k = 0; k < 13; k++) { g.beginPath(); g.moveTo(20, 84 + k * 29); g.lineTo(w - 20, 84 + k * 29); g.stroke(); if (k < 9 + i) T(g, ['ok', '06:12', 'yes', '4 kt', 'see Per', 'ok', 'torch', 'clear', 'mirror'][(k * (i + 2)) % 9], 26, 74 + k * 29, 22, '#22304a', { f: HAND, w: 500 }); } }), { face: S, off: 0.003 });
  put('lock_label', 0.2, 0.12, cv(400, 240, (g, w, h) => { g.fillStyle = '#c4432a'; g.fillRect(0, 0, w, h); T(g, 'ONE DOOR', w / 2, 60, 50, '#fff4e0', { a: 'center' }); T(g, 'AT A TIME', w / 2, 116, 50, '#fff4e0', { a: 'center' }); T(g, 'CLOSE OUTER FIRST', w / 2, 184, 34, '#fff4e0', { a: 'center' }); }), { face: W });
  const scr = document.createElement('canvas'); scr.width = 512; scr.height = 360; const scrT = new THREE.CanvasTexture(scr); scrT.colorSpace = THREE.SRGBColorSpace; put('wr_scr', 0.5, 0.35, scrT, { face: N, glow: 0.9, off: 0.004 }); let scrAt = -9;
  const paint = (t) => { if (t - scrAt < 1) return; scrAt = t; const g = scr.getContext('2d'); g.fillStyle = '#071015'; g.fillRect(0, 0, 512, 360); T(g, 'PAD 2', 24, 40, 34, '#8fd0c8', { s: 4 }); T(g, state.count, 488, 40, 34, '#ffc65c', { a: 'right', s: 2 }); [['CREW ACCESS', dusk ? 'MIND THE BAR' : 'OPEN'], ['OUTER HATCH', dusk ? 'AWAY' : hatchV > 0.02 ? 'OPEN' : 'SHUT'], ['CABIN', dusk ? '--' : '1013'], ['WIND', (4 + Math.sin(t * 0.21) * 1.4).toFixed(1) + ' KT'], ['LOX', dusk ? 'DRAINED' : 'TOPPING']].forEach(([a, b], i) => { T(g, a, 24, 104 + i * 48, 28, '#7fa6a8', { w: 500 }); T(g, b, 488, 104 + i * 48, 30, i === 1 && hatchV > 0.02 ? '#ffc65c' : '#d5efe6', { a: 'right' }); }); scrT.needsUpdate = true; };
  // the lamp of the airlock, and the light beside its inner door
  const lamp = new THREE.PointLight(0xffeedd, 0, 4.5, 1.9); lamp.position.copy(M.lock_lamp.pos); root.add(lamp); const signal = new THREE.Mesh(new THREE.SphereGeometry(0.028, 16, 10), new THREE.MeshStandardMaterial({ color: 0x120302, emissive: 0xff2a14, emissiveIntensity: 5 })); signal.position.copy(M.lock_light.pos); root.add(signal);
  const lit = []; root.traverse((o) => { if (o.isMesh && /^emissive@FFD6A0/.test(o.material.name)) { o.material = o.material.clone(); o.userData.solo = 1; lit.push([o.material, o.material.emissiveIntensity]); } });
  let probe = null, joined = false; const state = { count: 'HOLDING' };

  // ------------------------------------------------------------- doors
  let hatchV = 0, want = 0, spin = 0, spinTo = 0, delay = 0, leafV = 0, rang = 0, going = false, dark = 0, darkTo = 0; const lampK = () => 1 - dark;
  const shut = () => { if (want) { want = 0; sfx('hull_creak', { pos: M.hatch_wheel.pos.toArray(), vol: 0.6 }); } }, open = () => { if (!want) { want = 1; spinTo = 1; delay = hatchV > 0.02 ? 0 : 1.25; if (delay) sfx('lever', { pos: M.hatch_wheel.pos.toArray() }); sfx('hatch_open', { pos: M.hatch_wheel.pos.toArray(), delay: delay * 0.75 }); } };
  let side = 1, dusk = false; const swingLeaves = (near, dt, t) => { const p = player.pos;
    const atDoor = near && Math.abs(p.x + 7.63) < 1.7 && Math.abs(p.z + 190) < 1.4; if (atDoor && !rang) { rang = 1; if (leafV < 0.1) sfx('door_wood_1', { pos: [-7.6, 79, -190], vol: 0.35 }); } if (!atDoor) rang = 0;
    leafV += ((atDoor ? 1 : 0) - leafV) * (1 - Math.exp(-dt * (atDoor ? 5 : 2.4))); if (!atDoor && leafV < 0.004) leafV = 0; const swing = leafV * 1.62 + (atDoor ? 0 : Math.sin(t * 5) * 0.03 * leafV); leaf[0].rotation.y = -swing * side; leaf[1].rotation.y = swing * side; leafCol.forEach((c) => { c.visible = leafV < 0.25; }); if (leafV < 0.02) side = p.x < -7.6 ? 1 : -1; };
  const inLock = () => player.pos.x > -4.05 && player.pos.x < -2.2 && Math.abs(player.pos.z + 190) < 1.1 && player.pos.y > 77 && player.pos.y < 80, inRoom = () => player.pos.x > -7.7 && player.pos.x < -2.2 && Math.abs(player.pos.z + 190) < 2.1 && player.pos.y > 77 && player.pos.y < 81;
  const wait = (sec) => new Promise((r) => { timers.push([sec, r]); }), timers = [];
  // one door at a time: the outer one closes, the lamp goes down with the pressure pump, and then the other place is there. Whoever steps back out before it has closed stops it.
  async function through() {
    if (going) return; going = true; shut(); while (hatchV > 0.004) { await wait(0.05); if (!inLock()) { going = false; open(); return; } }
    sfx('hatch_close', { pos: M.hatch_wheel.pos.toArray(), vol: 1 }); engine.shake(0.25); await wait(0.5); sfx('airlock_cycle', { vol: 0.5 }); darkTo = 1; await wait(0.9); await ui.fade(1, 1.1); ctx.goto('ship', { phase: 'launch', board: true, veil: true });
  }
  return {
    root, wall, sign, markers: M, colliders: set.colliders, dynamic: cols, inRoom, inLock, open, shut, state, get hatch() { return hatchV; }, set far(v) { root.visible = !v; },
    async probe(cap) { root.visible = true; const p0 = lit.map(([m]) => m.emissiveIntensity); probe = await cap({ pos: [-6.0, 79.5, -190], min: [-7.6, 78, -191.95], max: [-4.6, 80.52, -188.05], near: 0.1, size: 256 }); void p0; lamp.intensity = 2.2; const pl = await cap({ pos: [-3.1, 79.2, -190], min: [-4.3, 78, -190.8], max: [-2.36, 80.14, -189.2], near: 0.05, size: 128 }); this.probes = [probe, pl];
      const bb = new THREE.Box3(), c = V(0, 0, 0); root.updateMatrixWorld(true); root.traverse((o) => { if (!o.isMesh) return; bb.setFromObject(o).getCenter(c); const lm = !!o.material.lightMap, out = bb.min.x < -7.62 && !lm || c.y > 80.6, k = o.children; o.children = []; applyProbe(o, out ? pApron : c.x > -4 ? pl : probe, 1); o.children = k; }); },
    join() { // few draw calls: the room, its small clutter, and each moving part for itself
      if (joined) return; joined = true; const turning = [hatch, wheel, lockWheel, ...leaf], still = (o) => { for (let u = o; u && u !== root; u = u.parent) if (turning.includes(u)) return false; return !own.includes(o) && o !== signal && !o.userData.solo && !cols.includes(o); };
      mergeTints(root, { filter: still, zone: (o) => (o.position.x > -4 ? 'l' : '') + (/^emissive/.test(o.material.name) ? 'g' : '') }); turning.forEach((g) => mergeTints(g, { filter: (o) => { for (let u = o; u && u !== g; u = u.parent) if (turning.includes(u)) return false; return !own.includes(o) && !cols.includes(o); } })); },
    enter(from) { // from: 'lock' when somebody steps out of the ship again
      going = false; dark = darkTo = 0; timers.length = 0; hatchV = want = spin = spinTo = 0;
      const h = solid(root, [0.3, 1.5, 1.5], [M.lock_hatch.pos.x - 0.1, M.lock_hatch.pos.y, M.lock_hatch.pos.z]); cols.pop(); interact.add(h, { label: 'Go aboard', range: 2.0, through: true, enabled: () => inLock() && !going, onUse: through });
      if (from === 'lock') { dark = darkTo = 1; engine.setFade(1); ui.fade(0, 1.6); darkTo = 0; sfx('suit_pressurise', { vol: 0.4 }); timers.push([1.1, open]); }
    },
    // months later the arm still stands there, the room at its end and the lamps in it. The ship is gone: a bar hangs where the hatch was, and behind it is the sky before sunrise
    after() {
      dusk = true; for (const o of [hatch, lockWheel, signal, boot]) o.visible = false; lit.forEach(([m]) => { m.emissiveIntensity = 0; }); lamp.intensity = 0; trim(root, [-4.5, 76, -193], [0, 83, -187]); own.forEach((o) => { if (o.position.x > -4.4) o.visible = false; }); state.count = 'FLOWN'; sign(!!story.flag('white.signed')); leaf.forEach((g, i) => player.addDynamic(leafCol[i]));
      interact.add(wall, { label: 'Look at the wall', range: 1.9, through: true, onUse: () => ui.subtitle('', story.flag('white.signed') ? 'Your name, and next to it, in somebody else\'s hand: back. With the date.' : 'Forty-one names. You never signed. Somebody has left a space, and hung the pen beside it.', 7) });
    },
    dusk(dt, t) { const p = player.pos, near = p.y > 70 && p.x > -13 && p.x < -1; root.visible = p.y > 40 || p.z < -40; swingLeaves(near, dt, t); if (near) paint(t); },
    update(dt, t) {
      for (const w of [...timers]) if ((w[0] -= dt) <= 0) { timers.splice(timers.indexOf(w), 1); w[1](); }
      const p = player.pos, near = p.y > 70 && p.x > -13 && p.x < -1; root.visible = p.y > 40 || p.z < -40; if (!near && hatchV === 0 && leafV === 0 && !want) { lamp.intensity = 0; return; }
      swingLeaves(near, dt, t);
      if (!going && near && p.x > -10.6 && p.x < -4.0 || !going && inRoom()) open(); if (!going && want && !inRoom() && (p.x < -12 || !near)) shut();
      if (delay > 0) delay -= dt; const target = want && delay <= 0 ? 1 : want ? 0 : 0, sp = want ? 0.42 : 0.5; hatchV = clamp(hatchV + clamp(target - hatchV, -dt * sp, dt * sp), 0, 1); hatch.rotation.y = 1.94 * ease(hatchV); if (!want && hatchV === 0) spinTo = 0; spin += (spinTo - spin) * (1 - Math.exp(-dt * 2.6)); wheel.rotation.x = -spin * 5.2; swung();
      dark += clamp(darkTo - dark, -dt * 0.8, dt * 1.1); lamp.intensity = 2.2 * lampK(); lit.forEach(([m, e]) => { m.emissiveIntensity = e * lampK(); }); const free = hatchV < 0.004; signal.material.emissive.setRGB(free ? 0.1 : 1, free ? 1 : 0.14, free ? 0.3 : 0.06); lockWheel.rotation.x = 0; paint(t);
    },
    dispose() { set.dispose(); own.forEach((o) => { o.geometry.dispose(); o.material.map?.dispose(); o.material.dispose(); }); scrT.dispose(); this.probes?.forEach((p) => p.dispose()); },
  };
}
