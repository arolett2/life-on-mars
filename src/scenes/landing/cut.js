// The landing seen from outside: Concord Field's cameras on the ground, and two that fly with her. Same keys and same display as the launch (launch/cutaway.js, launch/broadcast.js):
// V goes round cockpit, ground, ship. E changes between broadcast and cockpit. 1 to 6, wheel or arrows choose a camera, 0 gives it back to the director. What was chosen stays, through every jump of the clock.
// Nothing is flown here: one flight (land.js), whoever is watching. The seat has the picture first.
import * as THREE from 'three';
import { createBroadcast } from '../launch/broadcast.js';
import { AT, BACK, PADS, clamp, lerp, smooth } from './flight.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), Y = V(0, 1, 0), C = 240; // sound on Mars, m/s

export const EVENTS = [{ M: 0, name: 'Orbit' }, { M: 64, name: 'First air' }, { M: 112, name: 'Hottest' }, { M: AT.chute, name: 'Parachutes' }, { M: AT.shield, name: 'Shield away' }, { M: AT.engines, name: 'Engines' }, { M: AT.legs, name: 'Legs' }, { M: AT.down, name: 'Concord Field' }];
const RISE = [{ M: -4, name: 'Count' }, { M: 0, name: 'Lift-off' }, { M: 4, name: 'Leaning over' }, { M: 14, name: 'Legs in' }, { M: 453.8, name: 'Engines off' }, { M: 480, name: 'Orbit' }];
export const CAMERAS = [{ n: 1, name: 'Pad', place: 'On the ground, 110 metres off' }, { n: 2, name: 'Mast', place: 'Field mast, south-east' }, { n: 3, name: 'Long lens', place: 'Long lens, 1,400 metres off' }, { n: 4, name: 'Sky', place: 'Sky watch, 700 km up the path' }, { n: 5, name: 'Alongside', place: 'Companion, flying alongside' }, { n: 6, name: 'Hull', place: 'On the hull, looking down' }];
export const PLACE = { 1: [100, 4.6, 46], 2: [96, 13, 478], 3: [-700, 9, 1512] };

export function createLandCut(ctx, S, land, ship) {
  const { engine, audio, ui, input, store } = ctx, quiet = (f) => { try { return f(); } catch { return null; } }, cam = engine.camera;
  let LINE = null, cast = null, on = false, kept = null, want = null, kind = null, pick = 0, shown = 0, side = 0, told = false, K = null, ended = 0, t0 = 0, azT = 0, head = null; const aim = V(0, 0, 0), to = V(0, 0, 0), at = V(0, 0, 0), a = V(0, 0, 0), b = V(0, 0, 0), q = new THREE.Quaternion(); let fov = 40;
  // the person behind a camera on the ground: turns the head of the tripod after her, a fifth of a second late, a little too far, never quite still, and keeps her in the middle of the picture, above the captions
  const man = { yaw: 0, pitch: 0, vy: 0, vp: 0, log: [], fresh: true, zoom: 40, blur: 0, seen: 0, wall: false }, wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
  function hand(dt, t, d, w, cut, n_) {
    a.copy(to).sub(at); const ty = Math.atan2(a.x, -a.z), tp = Math.atan2(a.y, Math.hypot(a.x, a.z)); if (cut) { man.log.length = 0; Object.assign(man, { yaw: ty, pitch: tp, vy: 0, vp: 0, zoom: w * 1.12, blur: 1, wall: o.dust.wall > d }); }
    man.log.push([t, ty, tp]); while (man.log.length > 2 && man.log[1][0] <= t - 0.2) man.log.shift(); const [t0_, y0, p0] = man.log[0], n = man.log[man.log.length - 1], span = Math.max(n[0] - t0_, 1e-3), sy = man.log.length > 1 ? wrap(n[1] - y0) / span : 0, sp = man.log.length > 1 ? (n[2] - p0) / span : 0;
    man.zoom += (w - man.zoom) * (1 - Math.exp(-dt * 0.9)); const F = man.zoom * Math.PI / 180, W2 = 3.6 ** 2, Z = 2 * 0.62 * 3.6; let left = dt; while (left > 1e-5) { const h = Math.min(left, 1 / 60); left -= h; man.vy += (wrap(y0 + sy * 0.12 - man.yaw) * W2 + (sy - man.vy) * Z) * h; man.vp += ((p0 + sp * 0.12 - man.pitch) * W2 + (sp - man.vp) * Z) * h; man.yaw += man.vy * h; man.pitch += man.vp * h; }
    const ey = wrap(ty - man.yaw), ep = tp - man.pitch, my = F * 0.17, mp = F * 0.085; if (Math.abs(ey) > my) { man.yaw = ty - Math.sign(ey) * my; man.vy = sy; } if (Math.abs(ep) > mp) { man.pitch = tp - Math.sign(ep) * mp; man.vp = sp; }
    const g = (k, s) => Math.sin(t * k + s) * 0.55 + Math.sin(t * k * 2.23 + s * 2.7) * 0.3 + Math.sin(t * k * 5.1 + s * 1.3) * 0.15, still = F * 0.010, buzz = F * 0.0016 * (1 + (n_ === 1 ? 1.6 * o.thrust * smooth(-o.height, -70, -10) : 0) + 2.5 * smooth(o.dust.wall - d, -5, 25) * Math.exp(-3 * Math.max(0, o.dust.age))); const y = man.yaw + g(0.61, 1) * still + g(9.3, 4) * buzz, p = man.pitch - F * 0.085 + g(0.53, 3) * still * 0.8 + g(8.1, 2) * buzz;
    // focus: found in the first half second of a shot, lost and found again when the wall of dust comes between
    if (!man.wall && o.dust.wall > d && o.dust.age < 0) { man.wall = true; man.seen = t; } const hunt = man.wall && man.seen ? Math.max(0, 1 - Math.abs(t - man.seen - 0.9) / 0.9) : 0; man.blur = Math.max(man.blur * Math.exp(-dt * 3.2), 0.85 * hunt); land.focus = man.blur > 0.04 ? man.blur : 0;
    aim.set(at.x + Math.sin(y) * Math.cos(p) * d, at.y + Math.sin(p) * d, at.z - Math.cos(y) * Math.cos(p) * d); fov = man.zoom;
  }
  const o = land.state, high = () => o.m > 0 && o.m < 400, able = (n) => (S.high ? n === 5 || n === 6 : o.m === 0 && !up() ? n >= 5 : n === 4 ? high() : n < 4 ? !high() : true), up = () => o.mode === 'rise';
  // the director: which camera when nobody chooses
  const plan = () => { const h = o.height; if (up()) return h < 60 ? 1 : h < 420 ? 2 : 3; if (o.m === 0) return 5; if (high()) return o.m < 100 ? 5 : o.m < 112 ? 4 : 5; if (o.m < AT.jerk + 5) return 5; if (o.m < AT.lines - 6) return o.m < AT.shield + 4 ? 6 : 3; if (h > 500) return 5; if (h > 130) return 3; if (h > 40) return 2; return o.dust.age < 17 ? 1 : 5; };
  const ground = () => (high() ? 4 : o.height > 420 ? 3 : o.height > 60 ? 2 : 1), aboard = () => (o.m > AT.jerk + 6 && o.m < AT.shield + 7 ? 6 : o.height < 330 && o.height > 14 && o.m > 400 ? 6 : 5);
  const now = () => (!on ? 'seat' : choice() > 4 ? 'ship' : 'ground');
  function choice() { if (pick && !able(pick)) pick = 0; if (pick) return pick; let n = kind === 'ground' ? ground() : kind === 'ship' ? aboard() : plan(); if (!able(n)) n = 5; return n; }

  // the lamp masts round the pads (12 to 16 m high): the companion swings a little so that none stands before the ship or close in front of the lens
  const MASTS = [[-24, 276], [27, 282], [-24, 330], [45, 354], [102, 306], [-66, 330]]; let nudge = 0, nudgeTo = null;
  const clearOf = (az) => { const P = PADS[o.pad]; let best = 0, low = 1e9; for (let k = -16; k <= 16; k++) { const e = az + k * 0.08; a.copy(BACK).applyAxisAngle(Y, e); let c = Math.abs(k) * 0.06; for (const [mx, mz] of MASTS) { const x = mx - P[0] - a.x * 92, z = mz - P[1] - a.z * 92, d = Math.hypot(x, z), off = Math.acos(clamp((x * -a.x + z * -a.z) / Math.max(d, 1), -1, 1)); if (d < 62 && off < 0.78) c += 2.2 * (1 - d / 90); if (d < 100 && off < 0.10) c += 1.6; } if (c < low) { low = c; best = k * 0.08; } } return best; };
  // ------------------------------------------------------------- the shots: place, aim, width; cut: the first picture of a shot
  const floor = (x, z) => land.stage.T.base(x, z), fit = (size, d, part) => 2 * Math.atan(size / (2 * part * d)) * 57.29578;
  function shot(n, dt, cut, t) {
    const sway = (k, s) => k * (Math.sin(t * 0.7 * s) + 0.6 * Math.sin(t * 1.9 * s + 1) + 0.3 * Math.sin(t * 4.3 * s + 2)), U = land.stage.vessel.up, ck = o.m < 400 ? 0 : smooth(o.m, AT.chute + 0.2, AT.chute + 2.4) * (1 - smooth(o.m, AT.lines + 0.8, AT.lines + 6.5)), chutes = ck > 0.02; land.stage.eye = null; land.stage.clear = null; let follow = 5, w = 40; cam.up.copy(Y);
    if (n <= 3) { // on the ground, a hand on the tripod
      const P = PADS[o.pad], own_ = n === 1, x = PLACE[n][0] + (own_ ? P[0] : 0), y = PLACE[n][1], z = PLACE[n][2] + (own_ ? P[1] : 0); at.set(x, Math.max(floor(x, z), 0) + y, z); const d = at.distanceTo(o.pos), size = lerp(27, 110, ck); to.copy(o.pos).addScaledVector(Y, 11).addScaledVector(U, 34 * ck); land.stage.clear = o.pos;
      w = n === 1 ? clamp(fit(size, d, 0.46), 14, 34) : n === 2 ? clamp(fit(size, d, 0.36), 5, 24) : clamp(fit(size, d, lerp(0.30, 0.5, ck)), 0.8, 9); follow = -1;
    } else if (n === 4) { // the fireball from below: 77 km away in truth; shown from nearer with a longer lens, but with the eye on the ground for the sky
      const D = 3000; at.copy(o.pos).addScaledVector(BACK, -D * 0.30).addScaledVector(Y, -D * 0.60).add(a.set(-BACK.z, 0, BACK.x).multiplyScalar(D * 0.74)); land.stage.eye = 1600; to.copy(o.pos).addScaledVector(U, 95); w = 6.5; follow = 3; to.addScaledVector(Y, sway(1.6, 1.3)); to.x += sway(1.6, 1.1);
    } else if (n === 5) { // a small companion that left her in orbit and flies the same path
      azT += dt * (o.height < 70 && o.m > 400 ? 0.12 : 1); let az = side + azT * 0.012; const low = o.m > 400 || (up() && !S.high); if (low && !chutes && o.height < 160) { const fresh = nudgeTo === null; if (fresh || cut) nudgeTo = clearOf(1.3 + az); nudge = cut ? nudgeTo : nudge + (nudgeTo - nudge) * (1 - Math.exp(-dt * 0.35)); az += nudge; } else { nudge = 0; nudgeTo = null; } a.copy(BACK).applyAxisAngle(Y, (o.m === 0 && !up()) || S.high ? 3.6 + az : high() ? 1.85 + az * 0.6 : 1.3 + az); let d = 62, e = 7, l = 10; if (high()) { d = 74; e = -10; l = 14; } if (o.m === 0 && (!up() || S.high)) { d = 58; e = 15; }
      if (low) { const k = smooth(-o.height, -700, -120); d = lerp(lerp(66, 92, k), 158, ck); e = lerp(lerp(24, 17, k), -8, ck); l = lerp(lerp(4, 9, k), 42, ck); if (up()) e = lerp(e, 47, smooth(o.height, 4, 95) * (1 - smooth(o.height, 420, 1000))); /* looking down on the cloud she leaves behind */ w = lerp(42, 52, ck); } if (o.shield && o.m > AT.shield && o.m < AT.shield + 4) l -= 12;
      at.copy(o.pos).addScaledVector(a, d); at.y += e; if (low) at.y = Math.max(at.y, floor(at.x, at.z) + 13); to.copy(o.pos).addScaledVector(U, l); at.x += sway(0.25, 0.5); at.y += sway(0.2, 0.6); follow = 9; if (high()) w = 50;
    } else { // bolted to the hull below the windows, on the side away from the ladder
      const look = o.m > AT.chute - 0.5 && o.m < AT.shield - 2.5 ? 1 : 0, r = 2.05, s = Math.sin(r), c = Math.cos(r); q.copy(o.quat); at.set(s * 4.75, look ? 15 : 14.2, -c * 4.75).applyQuaternion(q).add(o.pos); if (look) to.set(s * 1.5, 90, -c * 1.5); else to.set(s * lerp(8.5, 5.6, smooth(o.height, 20, 500)), -14, -c * lerp(8.5, 5.6, smooth(o.height, 20, 500))); to.applyQuaternion(q).add(o.pos); cam.up.set(s, 0, -c).applyQuaternion(q); follow = 0; w = 78;
    }
    land.focus = 0; if (follow < 0) hand(dt, t, at.distanceTo(to), w, cut, n); else if (cut || !follow) { aim.copy(to); fov = w; } else { const k = 1 - Math.exp(-dt * follow); aim.lerp(to, k); if (n >= 4) aim.copy(to); fov += (w - fov) * (1 - Math.exp(-dt * 1.4)); }
    cam.position.copy(at); cam.lookAt(aim); cam.fov = fov; land.film.fov = fov; engine.look.fov = fov; cam.near = land.film.near; cam.far = land.film.far; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); return at.distanceTo(o.pos);
  }

  // ------------------------------------------------------------- what the microphone there hears: the engines d / 240 s late, dull from afar; the two claps of the entry long after the parachutes are open
  const ears = (() => { let h = null, last = {}, hist = [], boomed = true, bed = ''; const seat = new Map(); let d = 1e4, n = 1; const LOUD = { stage_bang: 0.8, stage_bang_2: 0.5, parachute: 0.7, launch_ignition: 0.5, touchdown: 0.8, land: 0.6, engine_cutoff: 0.5 };
    const put = (k, v, f) => { const l = (last[k] ||= { v: -1, f: -1 }), x = h[k]; if (Math.abs(l.v - v) > 0.012) x.setVolume((l.v = v), 0.08); if (Math.abs(l.f - f) > f * 0.04) x.setFilter?.((l.f = f)); }, gain = () => clamp(0.95 * (90 / (d + 70)) ** 0.7, 0, 1);
    return { start() { last = {}; hist = []; bed = ''; boomed = o.m < 440 || o.m > 500; for (const x of seat.values()) quiet(() => x.h?.setVolume?.(0, 0.1)); h = quiet(() => ({ burn: audio.play('retro_burn', { loop: true, arc: false, vol: 0, filter: 3000 }), fire: audio.play('reentry_roar', { loop: true, arc: false, vol: 0, filter: 900 }) })); boomed = false; },
      stop() { for (const k in h || {}) quiet(() => h[k].stop(0.25)); h = null; for (const x of seat.values()) quiet(() => x.h?.setVolume?.(x.v, 0.15)); },
      tame(id, x, v) { if (!x || v <= 0) { seat.delete(id); return; } seat.set(id, { h: x, v }); if (on) quiet(() => x.setVolume?.(0, 0.05)); },
      hear(id, p = {}) { if (!on || p.loop) return p; const l = LOUD[id]; if (!l) return null; const near = n > 4; if (!near && (id === 'stage_bang' || id === 'stage_bang_2' || high())) return null; return { ...p, pos: undefined, vol: (p.vol ?? 1) * l * (near ? 0.6 : gain()), delay: (p.delay || 0) + (near ? 0 : d / C), filter: near ? 900 : 1400, late: true }; },
      update(t, cam_, dist) { if (!h) return; d = dist; n = cam_; hist.push([t, o.thrust]); while (hist.length > 2 && hist[0][0] < t - 40) hist.shift(); const near = n > 4; let th = o.thrust; if (!near) { th = 0; for (let i = hist.length - 1; i >= 0; i--) if (hist[i][0] <= t - d / C) { th = hist[i][1]; break; } }
        quiet(() => { put('burn', near ? th * (n === 6 ? 0.9 : 0.35) : Math.min(1, th * 1.6) * gain(), near ? 700 : 350 + 2600 * Math.exp(-d / 500)); put('fire', near ? o.glow * 0.5 : 0, 500); }); const want_ = near || high() ? null : 'mars'; if (want_ !== bed) { bed = want_; quiet(() => (audio.ambience?.(want_ ? 'mars_outside' : null, 0.5))); }
        if (!boomed && !near && o.m > 487 && o.m < 490) { boomed = true; quiet(() => { audio.play('stage_bang', { vol: 0.35, filter: 500 }); audio.play('stage_bang', { vol: 0.3, filter: 420, delay: 0.16 }); }); } } }; })();

  function enter() { on = true; head = [ctx.player.yaw, ctx.player.pitch]; kept = engine.look; engine.shakeAmt = 0; t0 = 0; ears.start(); land.outside(cam); cast.show(true); cast.keys(told ? 4 : 9); told = true; ui.hint(''); shown = 0; engine.resetExposure = true; }
  function leave() { if (!on) return; on = false; ears.stop(); cast.show(false); engine.shakeAmt = 0; engine.setScene(ship.scene, kept, ship.sun); land.stage.eye = land.stage.clear = null; cam.up.set(0, 1, 0); S.jump = true; ui.inst.style.visibility = 'hidden'; if (head) [ctx.player.yaw, ctx.player.pitch] = head; engine.resetExposure = true; quiet(() => { audio.setMuffle?.(0, 0.1); audio.ambience?.('ship_cabin', 0.3); }); }
  function keys() {
    const mine = !ui.choosing && !ctx.story.talking; if (!ui.docOpen && input.pressed('KeyV')) { store.set('viewkey', true); const w = now(); pick = 0; side += 0.9; if (w === 'seat') { want = 'out'; kind = able(ground()) ? 'ground' : 'ship'; } else if (w === 'ground') kind = 'ship'; else { want = 'seat'; kind = null; } if (on) cast.keys(4); return; }
    if (!mine) return; if (input.pressed('KeyE') && (on || (!ctx.interact.cur && S.phase !== 'down'))) { input.hits?.delete('KeyE'); want = on ? 'seat' : 'out'; kind = null; pick = 0; return; } if (!on) return;
    let n = 0; for (let i = 0; i <= 6; i++) if (input.pressed('Digit' + i) || input.pressed('Numpad' + i)) n = i || -1; const step = Math.sign(input.wheel) || (input.pressed('ArrowRight') ? 1 : 0) - (input.pressed('ArrowLeft') ? 1 : 0); if (step) { let c = shown || 5; do c = ((c - 1 + step + 6) % 6) + 1; while (!able(c)); n = c; }
    if (n === -1 || (n && n === pick && !step)) { pick = 0; kind = null; } else if (n && able(n)) pick = n; if (n) cast.keys(5);
  }
  const api = {
    get on() { return on; }, get camera() { return on ? shown : 0; }, ears, tame: ears.tame, hear: ears.hear, bind(k) { K = k; }, show(x) { pick = 0; kind = null; if (x === 'seat') want = 'seat'; else { want = 'out'; if (x === 'ground' || x === 'ship') kind = x; else pick = +x || 0; } },
    // a jump of the clock: the broadcast says so in its own words
    jump(text) { shown = 0; if (on && text) cast.caption(text); return on; },
    // one frame. True: the picture is outside, the cabin may rest
    run(dt, t) {
      if (!land.on || !land.stage) { if (on) leave(); return false; } if (cast && cast.mode !== o.mode) { cast.dispose(); cast = null; } cast ||= createBroadcast(ctx, { title: 'Concord Field', events: (LINE = (up() ? RISE : EVENTS).map((e) => ({ ...e }))), kinds: ['Cockpit', 'Ground', 'Ship'], range: up() ? 'From the pad' : 'To the pad', engines: 'Fuel left' }); cast.mode = o.mode; const down = S.phase === 'down'; keys(); ended = down ? ended + dt : 0; if (down && ended > 24 && ended - dt <= 24 && on) { want = 'seat'; kind = null; }
      const out = want === 'out'; if (out && !on) enter(); else if (!out && on) leave(); cast.view(dt, now(), !store.get('viewkey', false)); if (!on) return false;
      { const s = ui.inst.style; s.visibility = S.manual ? 'visible' : 'hidden'; s.bottom = ''; } // flying her from outside: the small steering picture, above the figures. In the seat the screen on the shelf shows it
      const n = choice(), cut = n !== shown; shown = n; if (cut) { if (!pick || !t0) { t0 = t; azT = 0; } engine.resetExposure = true; } const d = shot(n, dt, cut, t); S.acc.copy(K.feel()); if (n === 6 && dt > 0) { const j = o.thrust * 0.35 + o.glow * 0.5 + (o.m > AT.jerk && o.m < AT.jerk + 1 ? 1.2 : 0); if (j > 0.02) engine.shake(j); } /* what shakes the cabin does not shake a camera that stands on the ground or flies by itself; the one beside the pad feels the ground tremble */ land.film.shake = n === 6 ? 1 : n === 1 ? 0.1 : 0;
      land.outside(cam); ears.update(t, n, d); const P = o.m === 0; if (LINE && !up()) { const own = land.own; LINE[LINE.length - 1].M = own.on ? (own.down ? AT.manual + own.t : o.m + own.h / Math.max(own.h > 60 ? 7 : own.h > 14 ? 3 : 1.4, own.v, 0.4)) : AT.down; } /* by hand nobody knows when she will be down: the line says what it takes from here */ cast.update(dt, { M: up() ? (S.high ? 447 + S.flown : S.t) : o.m, held: P && !up(), v: o.speed, alt: o.height / 1000, stage: 1, lit: [0, o.thrust > 0.01 ? 4 : 0], fuel: [1, up() ? 1 - 0.8 * clamp((S.t || 0) / 420, 0, 1) : 0.62 - 0.45 * clamp((o.m - AT.engines) / (AT.down - AT.engines), 0, 1)], range: up() && S.high ? 620000 + 3400 * S.flown : o.toGo, cams: CAMERAS.map((x) => ({ n: x.n, name: x.name, on: x.n === n, able: able(x.n) })), auto: !pick && !kind, digits: true, place: n === 4 ? 'Sky watch, below the path' : CAMERAS[n - 1].place, pair: null }); return true;
    },
    stop() { leave(); cast?.view(9, null); want = kind = null; pick = 0; ended = 0; }, dispose() { api.stop(); cast?.dispose(); cast = null; } };
  void b; return api;
}
