// The way home seen from outside: the port's cameras on the shore, and two that fly with her. Same keys and same display as the launch and the landing on Mars (launch/broadcast.js):
// V goes round cockpit, ground, ship. E changes between broadcast and cockpit. 1 to 6, wheel or arrows choose a camera, 0 gives it back to the director. What was chosen stays, through every jump of the clock.
// Nothing is flown here: one flight (port.js), whoever is watching. The seat has the picture first.
import * as THREE from 'three';
import { createBroadcast } from '../launch/broadcast.js';
import { AT, BACK, PAD, SEAY, bearing, clamp, lerp, smooth } from './flight.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), Y = V(0, 1, 0), SOUND = 340;

export const EVENTS = [{ M: 0, name: 'Entry' }, { M: 70, name: 'Peak heating' }, { M: 80, name: 'Peak load' }, { M: 404, name: 'Coast' }, { M: 555, name: 'Second entry' }, { M: 585, name: 'Signal' }, { M: AT.shield, name: 'Heat shield away' }, { M: AT.engines, name: 'Landing burn' }, { M: AT.down, name: 'Home' }];
export const CAMERAS = [{ n: 1, name: 'Shore', place: 'Beside pad seven' }, { n: 2, name: 'Roof', place: 'Roof of the hall' }, { n: 3, name: 'Long lens', place: 'Long lens, south beach' }, { n: 4, name: 'Sky', place: 'Port Meridian, looking west' }, { n: 5, name: 'Alongside', place: 'Companion, flying alongside' }, { n: 6, name: 'Hull', place: 'On the hull, looking down' }];
const PLACE = { 1: [112, 3.0, -238], 2: [22, 15.5, -6], 3: [212, 4.6, 150] }, WATCH = V(-52, 2.2, 34);

export function createHomeCut(ctx, S, port, ship) {
  const { engine, audio, ui, input, store } = ctx, quiet = (f) => { try { return f(); } catch { return null; } }, cam = engine.camera, o = port.state;
  let cast = null, on = false, kept = null, want = null, kind = null, pick = 0, shown = 0, side = 0, told = false, K = null, ended = 0, azT = 0, head = null, fov = 40, raise = 0; const was = V(0, 0, 0); const aim = V(0, 0, 0), to = V(0, 0, 0), at = V(0, 0, 0), a = V(0, 0, 0), q = new THREE.Quaternion();
  const high = () => o.height > 20000, over = () => o.height > 9000 && !high(), able = (n) => (n >= 5 ? true : n === 4 ? high() || over() : !high());
  // the director: which camera when nobody chooses
  const plan = () => { const h = o.height, m = o.m; if (high()) return m > 566 && m < 584 ? 4 : m > 668 && m < 679 ? 4 : 5; if (over()) return m < 896 ? 5 : 4; if (m < 1020) return m < AT.shield + 3.5 ? 5 : 6; if (m < AT.engines + 5) return 5; if (h > 620) return 2; if (h > 240) return 5; if (h > 42) return 1; if (h > 6) return 3; return m < AT.down + 5 ? 1 : m < AT.down + 13 ? 5 : 3; };
  const ground = () => (high() || over() ? 4 : o.height > 900 ? 3 : o.height > 120 ? 2 : 1), aboard = () => (o.m > AT.shield + 0.5 && o.m < AT.shield + 9 ? 6 : o.height < 260 && o.height > 12 && o.low ? 6 : 5), now = () => (!on ? 'seat' : choice() > 4 ? 'ship' : 'ground');
  function choice() { if (pick && able(pick)) return pick; /* a camera that cannot see her now has her back as soon as it can */ const n = kind === 'ground' ? ground() : kind === 'ship' ? aboard() : plan(); return able(n) ? n : 5; }

  // ------------------------------------------------------------- the shots: place, aim, width; cut: the first picture of a shot
  const floor = (x, z) => port.stage.T.base(x, z), fit = (size, d, part) => 2 * Math.atan(size / (2 * part * d)) * 57.29578;
  function shot(n, dt, cut, t) {
    const F = port.stage, sway = (k, s) => k * (Math.sin(t * 0.7 * s) + 0.6 * Math.sin(t * 1.9 * s + 1) + 0.3 * Math.sin(t * 4.3 * s + 2)), U = F.vessel.up, chutes = o.m > AT.chute + 0.8 && o.m < AT.lines + 5 && o.low && o.height < 9000; F.eye = null; let follow = 5, w = 40; cam.up.copy(Y); const high_ = n === 1 ? 0.12 : n === 2 ? 0.05 + 0.06 * smooth(-o.height, -400, -60) : n === 3 ? 0.09 : n === 5 && o.low ? lerp(chutes ? 0.12 : 0.10, 0.12, smooth(-o.height, -700, -60)) : 0;
    if (n <= 3) { // somebody's hand on a tripod
      const [x, y, z] = PLACE[n]; at.set(x, Math.max(floor(x, z), n === 2 ? 0 : SEAY) + y, z); const d = at.distanceTo(o.pos); to.copy(o.pos).addScaledVector(Y, 11).addScaledVector(U, chutes ? 16 : 0);
      w = n === 1 ? clamp(fit(27, d, 0.40), 14, 46) : n === 2 ? clamp(fit(27, d, 0.13), 7, 42) : clamp(fit(chutes ? 62 : 27, d, 0.32), 0.7, 11); if (n === 2) to.lerp(a.set(PAD[0], 16, PAD[1]), 0.30 * smooth(-o.height, -900, -120)); else if (n === 1) to.y = lerp(to.y, 11, smooth(-o.height, -60, 0) * 0.4); follow = n === 3 ? 6 : 3.6; const j = w * 0.00030, h = w * 0.00042; to.addScaledVector(Y, sway(j * d, 1) + h * d * Math.sin(t * 0.31)); to.addScaledVector(a.set(at.z - o.pos.z, 0, o.pos.x - at.x).normalize(), sway(j * d, 0.83) + h * d * Math.sin(t * 0.23 + 1)); // a hand: it wanders, and is a little late
    } else if (n === 4) { // somebody on the grass who looks up: the port in the dark, and what comes over the west
      at.copy(WATCH); at.y += Math.max(0, floor(at.x, at.z)); F.eye = 6; const el = o.el > 0 ? o.el : 0, k = high() ? smooth(o.el, 0.2, 2) : 1; if (high()) { bearing(lerp(lerp(278, 296, smooth(o.m, 10, 100)), o.az, k * 0.8), a).setY(Math.tan(lerp(9, Math.max(9, el * 0.72 + 2.5), k) / 57.3)); w = 46; } else { bearing(40, a).setY(0.36); w = 54; } to.copy(at).addScaledVector(a.normalize(), 1000); to.y += sway(1.2, 0.6); to.x += sway(1.2, 0.5); follow = 2;
    } else if (n === 5) { // a small companion that flies the same path
      azT += dt * (o.height < 70 ? 0.4 : 1); const up = high(), az = up ? 0.26 * Math.sin(side * 2.2) + 0.24 * Math.sin(azT * 0.045) /* never into the wake */ : side + azT * 0.011; let d = 66, e = 8, l = 10;
      if (up) { bearing(o.heading, a); const look = V(0, 0, 0).copy(a).applyAxisAngle(Y, (o.m > 100 && o.m < 500 ? 2.2 : o.m > 600 ? 1.9 + 0.86 * smooth(o.m, 645, 668) : 1.75) + az * (1 - smooth(o.m, 645, 668))); a.copy(look); d = 74; e = o.m < 0 ? 16 : o.m < 500 && o.m > 300 ? 6 : 12; l = 8; w = 50; if (o.m > 640) { e = -5; } }
      else { a.copy(BACK).applyAxisAngle(Y, 2.35 + az); if (over()) { d = 60; e = 26; l = 8; w = 54; } else if (chutes) { d = 142; e = 4; l = 34; w = 45; } else { const k = smooth(-o.height, -700, -90); d = lerp(70, 92, k); e = lerp(30, 9, k); l = lerp(3, 9, k); w = 42; } l -= 12 * smooth(o.m, AT.shield - 1.5, AT.shield + 0.8) * (1 - smooth(o.m, AT.shield + 3, AT.shield + 6)); }
      at.copy(o.pos).addScaledVector(a, d); at.y += e; if (!up) at.y = Math.max(at.y, floor(at.x, at.z) + 5); to.copy(o.pos).addScaledVector(U, l); at.x += sway(0.25, 0.5); at.y += sway(0.2, 0.6); follow = 9;
    } else { // bolted to the hull, looking down past the feet
      const r = 2.05, s = Math.sin(r), c = Math.cos(r), h = smooth(o.height, 20, 500); q.copy(o.quat); at.set(s * 4.75, 14.2, -c * 4.75).applyQuaternion(q).add(o.pos); to.set(s * lerp(8.5, 5.6, h), -14, -c * lerp(8.5, 5.6, h)).applyQuaternion(q).add(o.pos); cam.up.set(s, 0, -c).applyQuaternion(q); follow = 0; w = 78; }
    if (n <= 3) { if (!cut && dt > 0) { a.subVectors(o.pos, was).multiplyScalar(0.8 / (dt * follow)); if (a.length() < at.distanceTo(o.pos) * 0.1) to.add(a); } was.copy(o.pos); } /* whoever follows something fast holds a little ahead of it */ if (cut || !follow) { aim.copy(to); fov = w; } else { const k = 1 - Math.exp(-dt * follow); if (n <= 3 && aim.distanceTo(to) > at.distanceTo(to) * 0.2) aim.copy(to); aim.lerp(to, k); if (n >= 5) aim.copy(to); fov += (w - fov) * (1 - Math.exp(-dt * 1.4)); }
    cam.position.copy(at); cam.lookAt(aim); if (cut) raise = high_; else raise += (high_ - raise) * (1 - Math.exp(-dt * 1.2)); if (raise > 1e-4) cam.rotateX(-raise * fov / 57.29578); /* the lower third belongs to the words and the numbers: what burns and where it lands stays above them */ cam.fov = fov; port.film.fov = fov; engine.look.fov = fov; cam.near = port.film.near; cam.far = port.film.far; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); return at.distanceTo(o.pos);
  }

  // ------------------------------------------------------------- what the microphone there hears: the engines d / 340 s late, dull from afar; and long before them, out of a silent sky, two dull bangs
  const ears = (() => { let h = null, last = {}, hist = [], bed = '', d = 1e4, n = 1, m0 = 0; const seat = new Map(), LOUD = { stage_bang: 0.7, stage_bang_2: 0.5, launch_ignition: 0.5, touchdown: 0.8, land: 0.6, engine_cutoff: 0.5 };
    const put = (k, v, f) => { const l = (last[k] ||= { v: -1, f: -1 }), x = h[k]; if (Math.abs(l.v - v) > 0.012) x.setVolume((l.v = v), 0.08); if (Math.abs(l.f - f) > f * 0.04) x.setFilter?.((l.f = f)); }, gain = () => clamp(1.0 * (110 / (d + 90)) ** 0.62, 0, 1);
    return { get boom() { return m0; }, start() { last = {}; hist = []; bed = ''; m0 = o.m; for (const x of seat.values()) quiet(() => x.h?.setVolume?.(0, 0.1)); h = quiet(() => ({ burn: audio.play('retro_burn', { loop: true, arc: false, vol: 0, filter: 3000 }), fire: audio.play('reentry_roar', { loop: true, arc: false, vol: 0, filter: 900 }) })); },
      stop() { for (const k in h || {}) quiet(() => h[k].stop(0.25)); h = null; for (const x of seat.values()) quiet(() => x.h?.setVolume?.(x.v, 0.15)); },
      tame(id, x, v) { if (!x || v <= 0) { seat.delete(id); return; } seat.set(id, { h: x, v }); if (on) quiet(() => x.setVolume?.(0, 0.05)); },
      hear(id, p = {}) { if (!on || p.loop) return p; const l = LOUD[id]; if (!l) return null; const near = n > 4; if (!near && (o.height > 3000 || id.startsWith('stage_bang'))) return null; return { ...p, pos: undefined, vol: (p.vol ?? 1) * l * (near ? 0.6 : gain()), delay: (p.delay || 0) + (near ? 0 : d / SOUND), filter: near ? 900 : 1700, late: true }; },
      update(t, cam_, dist) { if (!h) return; d = dist; n = cam_; hist.push([t, o.thrust]); while (hist.length > 2 && hist[0][0] < t - 40) hist.shift(); const near = n > 4; let th = o.thrust; if (!near) { th = 0; for (let i = hist.length - 1; i >= 0; i--) if (hist[i][0] <= t - d / SOUND) { th = hist[i][1]; break; } }
        quiet(() => { put('burn', near ? th * (n === 6 ? 0.9 : 0.4) : Math.min(1, th * 1.7) * gain(), near ? 800 : 380 + 3200 * Math.exp(-d / 500)); put('fire', near ? o.glow * (o.m < 300 ? smooth(o.m, 44, 58) : 0.7) * 0.5 : 0, 500); }); const want_ = near ? null : 'shore_night'; if (want_ !== bed) { bed = want_; quiet(() => (audio.ambience?.(want_ ? 'earth_outside' : null, 0.5))); }
        // the bow and the stern of her own wave: seven tenths of a second apart, dull, and every window in the port answers
        if (!near && m0 < 896 && o.m >= 896 && o.m < 900) quiet(() => { audio.play('stage_bang', { vol: 0.75, filter: 260 }); audio.play('stage_bang', { vol: 0.62, filter: 230, delay: 0.7 }); audio.play('rattle', { vol: 0.22, filter: 2400, delay: 0.1 }); K.birds?.(); }); m0 = o.m; } }; })();

  function enter() { on = true; head = [ctx.player.yaw, ctx.player.pitch, ctx.player.roll]; kept = engine.look; engine.shakeAmt = 0; ears.start(); port.outside(cam); cast.show(true); cast.keys(told ? 4 : 9); told = true; ui.hint(''); shown = 0; ui.inst.style.visibility = 'hidden'; engine.resetExposure = true; }
  function leave() { if (!on) return; on = false; ears.stop(); cast.show(false); engine.shakeAmt = 0; engine.setScene(ship.scene, kept, ship.sun); port.stage.eye = null; cam.up.set(0, 1, 0); S.jump = true; if (head) [ctx.player.yaw, ctx.player.pitch] = head; ui.inst.style.visibility = ''; engine.resetExposure = true; quiet(() => { audio.setMuffle?.(0, 0.1); audio.ambience?.('ship_cabin', 0.3); }); }
  function keys() {
    const mine = !ui.choosing && !ctx.story.talking; if (!ui.docOpen && input.pressed('KeyV')) { store.set('viewkey', true); const w = now(); pick = 0; side += 0.7; if (w === 'seat') { want = 'out'; kind = 'ground'; } else if (w === 'ground') kind = 'ship'; else { want = 'seat'; kind = null; } if (on) cast.keys(4); return; }
    if (!mine) return; if (input.pressed('KeyE') && (on || (!ctx.interact.cur && S.phase !== 'down'))) { input.hits?.delete('KeyE'); want = on ? 'seat' : 'out'; kind = null; pick = 0; return; } if (!on) return;
    let n = 0; for (let i = 0; i <= 6; i++) if (input.pressed('Digit' + i) || input.pressed('Numpad' + i)) n = i || -1; const step = Math.sign(input.wheel) || (input.pressed('ArrowRight') ? 1 : 0) - (input.pressed('ArrowLeft') ? 1 : 0); if (step) { let c = shown || 5; do c = ((c - 1 + step + 6) % 6) + 1; while (!able(c)); n = c; }
    if (n === -1 || (n && n === pick && !step)) { pick = 0; kind = null; } else if (n && able(n)) pick = n; if (n) cast.keys(5);
  }
  const api = {
    get on() { return on; }, get camera() { return on ? shown : 0; }, tame: ears.tame, hear: ears.hear, bind(k) { K = k; }, show(x) { pick = 0; kind = null; if (x === 'seat') want = 'seat'; else { want = 'out'; if (x === 'ground' || x === 'ship') kind = x; else pick = +x || 0; } },
    // a jump of the clock: the broadcast says so in its own words
    jump(text) { shown = 0; if (on && text) cast.caption(text); return on; },
    // one frame. True: the picture is outside, the cabin may rest
    run(dt, t) {
      if (!port.on || !port.stage) { if (on) leave(); return false; } cast ||= createBroadcast(ctx, { title: 'Port Meridian', events: EVENTS, kinds: ['Cockpit', 'Ground', 'Ship'], range: 'To the pad', engines: 'Fuel left' }); keys(); const down = S.phase === 'down'; ended = down ? ended + dt : 0; if (down && ended > 22 && ended - dt <= 22 && on) cast.keys(8); // nobody is put back into the seat: the keys show themselves once more
      const out = want === 'out'; if (out && !on) enter(); else if (!out && on) leave(); cast.view(dt, now(), !store.get('viewkey', false)); if (!on) return false;
      const n = choice(), cut = n !== shown; shown = n; if (cut) engine.resetExposure = true; const d = shot(n, dt, cut, t); S.acc.copy(K.feel()); if (n <= 4) engine.shakeAmt = 0; /* what shakes her does not shake a tripod on the ground */ if (n === 6 && dt > 0) { const j = o.thrust * 0.35 + o.glow * 0.4; if (j > 0.02) engine.shake(j); } else if (n === 1 && dt > 0 && o.height < 90) engine.shake(o.thrust * 0.22);
      port.outside(cam); ears.update(t, n, d); const hi = o.height > 20000, unseen = n === 4 && hi && o.el < 0.5; cast.update(dt, { M: o.m, held: false, v: o.speed, alt: o.height / 1000, stage: 1, lit: [0, o.thrust > 0.01 ? 2 : 0], fuel: [1, 0.24 - 0.20 * clamp((o.m - AT.engines) / (AT.down - AT.engines), 0, 1)], range: o.toGo, load: o.toGo > 40000 ? o.felt : null, cams: CAMERAS.map((x) => ({ n: x.n, name: x.name, on: x.n === n, able: able(x.n) })), auto: !pick && !kind, digits: true, place: unseen ? 'Port Meridian, waiting. She is still below the horizon' : CAMERAS[n - 1].place, pair: null }); return true;
    },
    stop() { leave(); cast?.view(9, null); want = kind = null; pick = 0; ended = 0; }, dispose() { api.stop(); cast?.dispose(); cast = null; } };
  return api;
}
