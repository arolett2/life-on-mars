// The live broadcast: hands the picture from the pilot's seat to the cameras outside and back. The ship scene stays loaded; only what is drawn changes.
// Near the ground the pictures come from film.js, above the cloud from high.js; both show the one flight of ship/ascent.js. broadcast.js writes the figures, sound.js is the microphone.
// The director (PLAN in cut.js) decides until the viewer does. V goes round the three kinds of view: cockpit, from the ground, on the rocket. E changes between broadcast and cockpit (in the cockpit only when nothing is under the hand).
// 1 to 7, the mouse wheel or the arrow keys choose a camera; 0 gives everything back to the director, also the moments that belong to the cockpit. What was chosen stays until it is changed.
import { createFilm } from './film.js';
import { createHigh } from './high.js';
import { createBroadcast } from './broadcast.js';
import { createEars } from './sound.js';
import { later } from './events.js';
import { CAMERAS, PLAN, LOW, lowShot, planAt, START } from './cut.js';
import { AT, JUMPS, flight } from '../ship/ascent.js';
void PLAN; void START;
const nofilm = new URLSearchParams(location.search).has('nofilm');

// a camera the viewer keeps through a jump in time blinks for a moment, like an edit in a broadcast. The director changes the camera there, and the first jump is inside the cloud for the cameras on the rocket
const blink = (p, n) => Math.max(0, ...JUMPS.map((at, i) => (i === 0 && n !== 4 ? 0 : 1 - Math.min(1, Math.max(0, (Math.abs(p - at) - 0.08) / 0.24)))));

export function createCutaway(ctx, ship) {
  const { engine, audio, ui, input, store } = ctx, quiet = (f) => { try { return f(); } catch { return null; } };
  let thin = null, smoke = 50, film = null, high = null, cast = null, on = false, up = false, kept = null, K = null, want = null, kind = null, pick = 0, plan = null, shown = '', head = null, last = { p: null, M: 0 }, jump = null, ended = 0, looked = false, told = false, card = false, blinked = false; const ears = createEars(ctx);
  const place = (n, S) => (n === 4 ? (S.t < LOW ? 'Long lens, western plain' : S.met < 100 ? 'Long lens, from the beach' : 'Long lens, from an aircraft at 14 km') : CAMERAS[n - 1].place), SPLIT_NAMES = { 5: 'From the ship, looking back', 6: 'From the first stage, looking ahead' };
  const early = (S) => S.t < LOW, able = (n, S) => (early(S) ? n >= 1 && n <= 6 : high.able(n, S)), low = (S, n) => S.t < LOW && n < 5; // low: the picture is film.js's. The cameras on the rocket need the wide country under her, which only the seat's stage has
  // want: 'seat', 'out' or nobody has said; kind: 'ground' or 'ship' when only those cameras were asked for; pick: one camera
  const cam = (S) => { if (pick && !able(pick, S)) { pick = 0; if (on) cast.keys(4); } if (pick) return { n: pick, pair: null }; const p = planAt(S.t); if (kind === 'ground' && p.cam > 4 && able(4, S)) return { n: 4, pair: null }; if (kind === 'ship' && p.cam < 5) return { n: 5, pair: null }; return able(p.cam, S) ? { n: p.cam, pair: p.pair || null } : { n: 5, pair: null }; };
  const now = (S) => (!on ? 'seat' : cam(S).n > 4 ? 'ship' : 'ground');

  function enter(S) {
    api.seat?.release(); on = true; head = [ctx.player.yaw, ctx.player.pitch]; kept = engine.look; engine.shakeAmt = 0; up = false; ears.start(); film.pick = (T) => lowShot(cam(S).n, T);
    if (low(S, cam(S).n)) { engine.setScene(film.scene, film.look, film.sun); film.fx.seek ? film.seek(S.t) : film.reset(S.t); } else rise(S); cast.show(true); ui.ttl?.classList.remove('on'); cast.keys(told ? 4 : 9); told = true; ui.hint(''); if (jump && S.t - jump.p < 1.2) cast.caption(jump.text); }
  // above the cloud: the same stage, but in the state the seat sees (outside.update keeps flying it)
  function rise(S) { up = true; film.stage.frameSun(0, 60, -190, 150); api.seat.take(); api.seat.hull(true); engine.setScene(film.scene, { ...film.look, over: null, exposure: 0.8, near: 0.4, far: 40000, vignette: 0.3, bloom: 0.09, fog: api.seat.fog }, film.sun); high.enter(); film.fx.cut?.({ id: 'hull' }); }
  // Every kind of picture of the climb once, small steps behind the loading screen: the cabin at each stage, its monitor, the cameras on the rocket and above the cloud.
  // What is drawn for the first time in the middle of the climb has to be built and sent to the graphics chip there and then, and the picture stands still for up to a second.
  // It borrows the ship's state and gives it back; the launch sets the scene again before it begins.
  async function rehearse(cabin) {
    const S = K.S, kept = { ...S, acc: S.acc.clone() }, acc = S.acc, c = engine.camera, p0 = c.position.clone(), q0 = c.quaternion.clone(), fov = cabin[1].fov, rest = () => new Promise((r) => setTimeout(r, 0)), eye = c.position.clone().set(-0.62, 1.34, -0.84), turn = (yaw, pitch = 0) => { c.position.copy(eye); c.rotation.set(pitch, yaw, 0, 'YXZ'); };
    const at = (T) => { S.t = T; S.phase = T < 0 ? 'launch' : 'ascent'; S.stage = T > AT.staging ? 2 : 1; S.thrust = 1; flight(S, 0); }, clock = 100;
    api.seat.attach(film.stage); K.outside.scene('launch', 0); high ||= createHigh(ctx, film.stage, api.seat);
    try {
      for (const T of [-6, 4.6, 14, 27.6, 32, AT.staging + 0.4, 66]) { at(T); engine.setScene(...cabin); S.fire = T > AT.staging && T < 60 ? 0.9 : 0;
        for (const [yaw, pitch] of [[0.16, 0.13], [1.7, 0.1]]) { turn(yaw, pitch); K.outside.update(0, clock, c); engine.render(0, clock); await rest(); }
        for (let i = 0; i < K.cams.count; i++) { K.cams.setCamera(i); K.cams.update(1, clock); } await rest(); S.fire = 0; }
      for (const [T, n, two] of [[13, 5], [17, 5], [24, 6], [27.4, 5], [30, 4], [36, 5], [44, 4], [47, 6], [51, 5, [5, 6]], [AT.staging + 0.4, 5, [5, 6]], [AT.staging + 1, 6], [58, 7], [62, 5]]) { at(T); const pair = two || null; rise(S); K.outside.update(0, clock, c); high.fly(0, S, n, pair);
        if (early(S)) { if (api.seat.plume) api.seat.plume.object3D.visible = false; film.fx.update(0, clock, T, c, film.stage.m); engine.look.over = film.look.over && (thin ||= high.thinned(film.look.over)); } high.veil(S); engine.render(0, clock); high.leave(S); api.seat.hull(false); up = false; await rest(); }
      for (const p of engine.renderer.info.programs) p.getUniforms(); // waits for those that are still being built
    } finally { up = false; api.seat.release(); film.reset(); K.cams.reset(); engine.shakeAmt = 0; for (const k in S) if (!(k in kept)) delete S[k]; Object.assign(S, kept, { acc: acc.copy(kept.acc) }); c.position.copy(p0); c.quaternion.copy(q0); cabin[1].fov = fov; }
  }
  // once more round the cabin when everybody sits in it: in the first moment, while the picture is still dark
  function lookRound(t) { looked = true; const c = engine.camera, p = c.position.clone(), q = c.quaternion.clone(); for (const [yaw, pitch] of [[0.16, 0.13], [1.7, 0.1], [3.1, 0], [-1.6, 0], [0, -0.7], [0, 0.8]]) { c.position.set(-0.62, 1.34, -0.84); c.rotation.set(pitch, yaw, 0, 'YXZ'); c.updateMatrixWorld(true); engine.render(0, t); } c.position.copy(p); c.quaternion.copy(q); c.updateMatrixWorld(true); engine.resetExposure = true; }
  function stop() { if (!on) return; on = false; if (blinked) engine.setFade(0); blinked = false; if (up) { high.leave(K.S); api.seat.hull(false); } up = false; shown = ''; film.pick = null; ears.stop(); cast.show(false); engine.shakeAmt = 0; engine.setScene(ship.scene, kept, ship.sun); api.seat?.take(); quiet(() => { audio.setMuffle?.(0, 0.1); audio.ambience?.('ship_cabin', 0.3); }); }
  function toSeat(S, byHand) { stop(); S.jump = true; if (head) [ctx.player.yaw, ctx.player.pitch] = head; if (byHand && S.phase === 'ascent' && S.t < 24) K.lean.glance(S.t < 6 ? 9 - S.t : 5, ctx.player, S); if (S.t > 6 && S.t < LOW) K.cams.auto(3); }

  function keys(S) {
    const mine = !ui.choosing && !ctx.story.talking, E = input.pressed('KeyE'); if (!ui.docOpen && input.pressed('KeyV')) { store.set('viewkey', true); const w = now(S); pick = 0; if (w === 'seat') { want = 'out'; kind = able(4, S) ? 'ground' : 'ship'; } else if (w === 'ground') { want = 'out'; kind = 'ship'; } else { want = 'seat'; kind = null; } if (on) cast.keys(4); return; }
    if (mine && (on ? E : E && S.count && !ctx.interact.cur)) { input.hits.delete('KeyE'); want = on ? 'seat' : 'out'; kind = null; pick = 0; return; } if (!on || !mine) return; // used up here: it must not press a button in the cabin as well
    let n = 0; if (!card && !K.ops.list.on) for (let i = 0; i <= 7; i++) if (input.pressed('Digit' + i) || input.pressed('Numpad' + i)) n = i || -1;
    const step = Math.sign(input.wheel) || (input.pressed('ArrowRight') ? 1 : 0) - (input.pressed('ArrowLeft') ? 1 : 0); if (step) { let c = cam(S).n; do c = ((c - 1 + step + 7) % 7) + 1; while (!able(c, S)); n = c; }
    if (n === -1 || n && n === pick && !step) { pick = 0; kind = null; want = store.get('outside', true) && !nofilm ? null : 'out'; } else if (n && able(n, S)) { pick = n; want = 'out'; } // a choice holds until the next one, also where the director would go to the cockpit
    if (n) cast.keys(5);
  }
  function figures(S, c) {
    const T = S.t, thr = film.stage.m.throttle, burning = S.thrust > 0.02, one = S.stage === 1, lit = T < 0 ? Math.min(9, Math.ceil(9 * Math.min(1, thr / 0.55))) : burning && one ? 9 : 0, held = !S.count; // before lift-off the engines light one after the other
    return { M: S.met, held, v: Math.max(0, S.vel), alt: S.alt, stage: S.stage, lit: [T < 0 && T > -2.7 ? lit : T < 0 ? 0 : lit, !one && burning ? 4 : 0], fuel: S.met < 150 ? [Math.min(1, S.fuel), 1] : [0.02, S.fuel], cams: CAMERAS.map((x) => ({ n: x.n, name: x.name, on: x.n === c.n || !!c.pair?.includes(x.n), able: able(x.n, S) })), auto: !pick && !kind, digits: !K.ops.list.on && !card, place: c.pair ? '' : place(c.n, S), pair: c.pair ? c.pair.map((n) => SPLIT_NAMES[n]) : null };
  }

  const api = {
    seat: null, // the view from the windows (seatview.js): it borrows the same stage whenever the film does not need it
    get ready() { return !!film; }, get stays() { return want === 'seat'; }, get on() { return on; }, get film() { return film; }, get high() { return high; }, get ears() { return ears; }, get camera() { return on ? shown : ''; }, tame: ears.tame, hear: ears.hear,
    // k: what the ship scene lends: S, ops, lean, cams, feel(), outside
    bind(k) { K = k; },
    async prepare(progress) { if (film) return true; const s = [engine.scene, engine.look, engine.sun]; try { film = await createFilm(ctx, progress); await film.warm(); cast = createBroadcast(ctx); } catch (e) { console.warn('no outside cameras: ' + e.message); film = null; } if (film) try { await rehearse(s); } catch (e) { console.warn('no rehearsal: ' + e.message); } engine.setScene(...s); return !!film; },
    // for tools and tests: 'seat', 'out', 0 (director) or a camera
    show(x) { if (x === 'seat' || x === 'out') want = x; else if (x === 'ground' || x === 'ship') { want = 'out'; kind = x; pick = 0; } else { want = 'out'; kind = null; pick = +x || 0; } },
    // one frame of the launch. True when the outside had the picture, so that the ship scene leaves the cabin alone
    run(dt, t) {
      const S = K.S, p = S.t, M = S.met ?? p, flying = S.phase === 'launch' || S.phase === 'ascent'; high ||= api.seat?.on ? createHigh(ctx, film.stage, api.seat) : null; if (!high) return false; if (!looked && !on) lookRound(t);
      if (last.p != null && p >= last.p) { const w = later(M - last.M - (p - last.p)); if (w) { jump = { p, text: w }; if (on) cast.caption(w); } else if (S.count && p - last.p > 20) { jump = null; if (on) cast.caption(later(p - last.p)); } } last = { p, M };
      if (flying) { ended = 0; keys(S); } card = K.ops.card.open; const next = planAt(p); if (next !== plan) plan = next;
      let out = want ? want === 'out' : store.get('outside', true) && !nofilm && !plan.seat; if (!flying) { if (on && !ended) { ended = 1e-6; cast.caption('In orbit. Good morning from Port Meridian', 5); } ended += dt; if (on && (input.pressed('KeyE') || input.pressed('KeyV'))) { input.hits.delete('KeyE'); ended = 99; } out = on && ended < 5.5; if (!out) want = kind = null; } // the broadcast ends with the engines, and there is work in the cabin
      if (out && !on) enter(S); else if (!out && on) toSeat(S, want === 'seat'); cast.view(dt, on || flying && S.count ? now(S) : null, !store.get('viewkey', false)); if (!on) return false;
      S.fire = Math.max(0, (S.fire || 0) - dt * 0.75); S.flash = Math.max(0, (S.flash || 0) - dt * 1.5); S.kick = (S.kick || 0) * Math.exp(-dt * 6); // what the cabin does with these every frame: they must not wait for it and burn when the picture comes back
      const c = cam(S), key = c.n + '|' + (c.pair || ''), cutNow = key !== shown; shown = key; if (up === low(S, c.n)) { if (up) { high.leave(S); api.seat.hull(false); api.seat.release(); up = false; engine.setScene(film.scene, film.look, film.sun); film.reset(p); } else rise(S); }
      let d = 60; if (!up) { if (Math.abs(film.T + (S.count ? dt : 0) - p) > 0.06) film.reset(p); else film.step(dt, !S.count); d = engine.camera.position.distanceTo(film.stage.m.foot); }
      else { S.acc.copy(K.feel()); K.outside.update(dt, t, engine.camera); high.fly(cutNow ? 0 : dt, S, c.n, c.pair); if (early(S)) { smoke += dt; if (api.seat.plume) api.seat.plume.object3D.visible = false; film.fx.update(S.count ? dt : 0, smoke, p, engine.camera, film.stage.m); if (!c.pair) engine.look.over = film.look.over && (thin ||= high.thinned(film.look.over)); } high.veil(S); d = high.distance; }
      ears.update(dt, { cam: c.n, d, T: p, thrust: S.thrust || 0, alt: S.alt, cut: cutNow }); cast.update(dt, figures(S, c)); const b = flying && (pick || kind) ? blink(p, c.n) : 0; if (b > 0 || blinked) engine.setFade(b); blinked = b > 0; return true;
    },
    stop() { stop(); cast?.view(9, null); want = kind = null; pick = 0; plan = null; jump = null; last = { p: null, M: 0 }; ended = 0; },
    dispose() { api.stop(); high?.dispose(); cast?.dispose(); film?.dispose(); film = high = cast = null; } };
  return api;
}
