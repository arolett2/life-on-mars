// The landing and the start from Mars as they are played: what is said, heard and felt, and when. The clock runs true inside a leg and jumps openly between legs (flight.js, LEGS). Nothing hurries whoever sits in the seat: before the entry she waits in orbit, after touchdown the belt is theirs.
// k: what the ship scene lends (ship.js, end of the script part).
import * as THREE from 'three';
import { AT, LEGS, clamp, lerp, smooth } from './flight.js';
import { later } from '../launch/events.js';

export function createPlay(k) {
  const { S, land, ctx, cue, say, sfx, loop, quiet, wait, until, tween } = k, { engine, ui, audio, story } = ctx, f = new THREE.Vector3(), r = new THREE.Vector3(); let run = '', turn = 0, drift = 0, swayT = 0;
  // the one state of the flight, put where the displays and the cabin look for it
  function sync() { const o = land.state; f.set(0, 0, -1).applyQuaternion(o.quat); r.set(1, 0, 0).applyQuaternion(o.quat); S.height = o.height; S.alt = o.height / 1000; S.vel = o.speed; S.g = o.felt; S.range = o.toGo; S.thrust = o.thrust; S.plasma = o.glow; S.dust = o.dust.age < 0 ? o.dust.k : o.dust.k * Math.exp(-o.dust.age / 6); S.gear = o.legs > 0.95; S.pitch = Math.asin(clamp(f.y, -1, 1)); S.roll = Math.atan2(r.y, Math.hypot(r.x, r.z)); S.yaw = 0; land.mark(S.drift); S.edge = o.edge; }
  function pose(m, dt = 0) { S.m = m; S.met = m; land.pose(m, dt); sync(); }
  // called by the ship scene every frame while one of the two scripts runs
  function fly(dt) {
    if (!land.on) return; swayT += dt;
    if (run === 'orbit') { drift += dt; land.orbit(turn, drift); sync(); S.g = 0; S.met = null; S.t = 0; }
    else if (run === 'down') { if (land.own.on) land.hands(dt, ctx.input); pose(land.own.on ? AT.manual + land.own.t + (land.own.down ? land.own.age : 0) : S.m + dt, dt); if (S.manual) k.reticle(); }
    else if (run === 'up') { const t = S.t; if (S.high) { drift += dt; S.flown = drift; land.orbit(0, drift); sync(); S.g = S.phase === 'coast2' ? 0 : 0.8 * S.thrust; S.alt = 158; S.vel = S.phase === 'coast2' ? 3420 : 3380 + 5 * Math.max(0, t); } else { const u = Math.max(0, t), h = 2.4 * u * u + 0.12 * u ** 3; S.vel = 4.8 * u + 0.36 * u * u; const th = S.thrust; land.rise(t, h, 0.44 * smooth(u, 2.5, 19), 0.02 * Math.sin(swayT * 0.8) * th, th, dt); sync(); S.g = 0.38 + (u > 0 ? (4.8 + 0.72 * u) / 9.81 : 0); S.thrust = th; } S.met = t; }
  }
  // a cut: the picture dips, the clock jumps, a line says by how much
  async function cut(m) { const from = S.m; await ui.fade(1, 0.22); pose(m); const w = later(m - from); if (!k.views.jump(w) && w) ui.hint(w, 3); S.jump = true; await wait(0.12); ui.fade(0, 0.5); }
  const ground = async () => { if (!land.stage) await land.prepare(); return !!land.stage; };

  async function landing() {
    const ok = k.guard(); run = ''; k.reset('landing'); story.set?.('landing.off', null); k.seat(); k.crew.at('seat'); audio.ambience?.('ship_cabin', 2); audio.music?.('mars', 5); ui.fade(1, 0.01); ui.title('Day 214', 'Concord Field, Mars', 5); ui.objective(''); await wait(0.9); // the ground is built behind the title: two or three seconds, on black
    await ground(); ok(); land.take('land'); land.drop(); turn = drift = 0; run = 'orbit'; S.mode = 'auto'; S.m = 0; fly(0); S.jump = true; await wait(0.3); ui.fade(0, 2);
    // in orbit: both questions, and all the time in the world
    await cue('approach'); const site = (await cue('choose_site')) || story.flag?.('landing.site') || 'pad'; ok(); S.site = site; land.site(site); const mode = (await cue('choose_mode')) || story.flag?.('landing.mode') || 'auto'; ok(); S.mode = mode;
    sfx('rcs'); await wait(0.6); sfx('rcs', { vol: 0.7 }); k.couch?.go(1, () => S.m > AT.shield + 3); await tween(8, (q) => { turn = q; }); sfx('rcs', { vol: 0.6 });
    // A: the first glow, the first weight
    S.phase = 'entry'; await ui.fade(1, 0.3); run = 'down'; pose(LEGS.A[0]); ui.hint('One minute after the first air', 3); await wait(0.1); ui.fade(0, 0.6); cue('entry'); const roar = async (to) => until(() => { const g = S.plasma, a = smooth(S.m, 71, 106); /* the light comes first, the rush half a minute after it */ loop('reentry_roar', 0.02 + a * (0.05 + g * 0.95)); if (a * g > 0.15) loop('rattle', 0.15 + 0.7 * a * g); S.lamps = lerp(0.6, 0.32, g); return S.m >= to; }); sfx('hull_creak', { delay: 3 }); await roar(LEGS.A[1]);
    // B: the full sheath, up to three times the weight of home
    await cut(LEGS.B[0]); cue('plasma'); sfx('hull_creak', { delay: 5 }); await roar(LEGS.B[1]);
    // C: parachute, jerk, swing, shield
    loop('rattle', 0, 0.3); loop('reentry_roar', 0.12, 0.4); await cut(LEGS.C[0]); S.phase = 'landing'; S.lamps = 0.5; await until(() => S.m >= AT.chute); sfx('stage_bang', { vol: 0.35 }); engine.shake(0.5); await until(() => S.m >= AT.jerk - 0.1); sfx('parachute'); sfx('hull_creak', { delay: 0.5 }); sfx('hull_creak', { delay: 1.6, vol: 0.7 }); engine.shake(3); S.kick = 1.5; loop('reentry_roar', 0.10, 1); cue('chute'); loop('rattle', 0.35); wait(2.5).then(() => loop('rattle', 0, 2), () => {});
    await until(() => S.m >= AT.shield); for (const d of [0, 0.07, 0.12, 0.21]) sfx('stage_bang_2', { vol: 0.4, delay: d }); engine.shake(0.8); loop('reentry_roar', 0.05, 2); await until(() => S.m >= LEGS.C[1]);
    // D: the lines go, one breath of nothing, the engines, and then no cut until she stands
    await cut(LEGS.D[0]); cue('field_visual'); await until(() => S.m >= AT.lines); sfx('stage_bang', { vol: 0.8 }); engine.shake(1.4); loop('reentry_roar', 0, 0.2); S.kick = -0.6; await until(() => S.m >= AT.engines); sfx('launch_ignition', { vol: 0.5 }); loop('retro_burn', 0.9, 0.5); loop('rattle', 0.45); engine.shake(1.6); S.kick = 0.8;
    await until(() => S.m >= AT.legs); [0, 1.7, 3.1, 5.2].forEach((d) => sfx('land', { vol: 0.8, delay: 1.6 + d })); await until(() => S.m >= AT.legsDown); cue('burn'); loop('rattle', 0.25, 2);
    await until(() => S.m >= AT.manual); if (mode === 'manual') { land.grab(); ui.root.classList.add('flying'); ui.objective('Your ship. Bring her over the cross'); ui.hint('W A S D to lean her, Space to hold her up for a while', 9); ui.inst.style.visibility = 'hidden'; ui.instrument(k.screens.reticle()); S.manual = true; }
    let said = false, grit = false, warned = false; await until(() => { const h = S.height; if (!said && h < 60) { said = true; cue('dust'); } if (land.own.on && land.own.back && !warned) { warned = true; ui.hint('Too far out: a foot would miss the pad. The computer brings her back over the lights', 6); } else if (warned === true && !land.own.back) { warned = 1; ui.hint(''); } if (!grit && h < 22) { grit = true; loop('dust_visor', 0.35, 3); } loop('retro_burn', 0.55 + 0.4 * clamp(S.thrust * 1.3, 0, 1)); return land.own.on ? land.own.down : S.m >= AT.down; });
    // down: engines off, and quiet
    const off = land.own.on ? land.own.off ?? 0 : 0; S.manual = false; ui.root.classList.remove('flying'); ui.instrument(null); ui.inst.style.visibility = ui.inst.style.bottom = ''; ui.objective(''); ui.hint(''); S.offset = off; story.set?.('landing.off', land.own.on ? [+land.own.x.toFixed(2), +land.own.z.toFixed(2)] : null); S.phase = 'down'; S.thrust = 0; S.kick = 1; engine.shake(2); sfx('touchdown'); sfx('land', { vol: 0.9, delay: 0.24 }); loop('retro_burn', 0, 0.25); loop('rattle', 0, 0.5); loop('dust_visor', 0.12, 3); audio.music?.(null, 4); if (site === 'apron') tween(0.8, () => {});
    cue(mode === 'manual' ? 'touchdown_manual' : 'touchdown_auto'); if (mode === 'manual') wait(3.2).then(() => say(off < 3 ? 'Dead centre. They will frame that.' : off < 7 ? 'Inside the lights. Nearly all of us.' : 'We are on Mars. Let us not say which part.', 4, 'Marguerite'), () => {});
    sfx('hull_creak', { delay: 1.4 }); sfx('vent', { delay: 2.6, vol: 0.35 }); [4.2, 7.5, 12, 18, 27, 39].forEach((d) => sfx('hull_creak', { delay: d, vol: 0.5 * Math.exp(-d / 30) })); tween(12, (q) => { S.lamps = lerp(0.5, 0.6, q); }); wait(9).then(() => loop('dust_visor', 0, 8), () => {});
    await wait(6.5); cue('welcome'); await wait(5); ok(); story.set?.('ship.fresh'); ui.objective('Unstrap when you like. The ship stays where it is'); ui.hint('E to unstrap', 8); await Promise.race([k.unstrap(), until(() => !k.views.on && !ctx.interact.cur && !story.talking && !ui.choosing && !ui.docOpen && ctx.input.pressed('KeyE'))]); ok(); story.set?.('ship.day', null); await ui.fade(1, 0.6); ok(); k.go('landed', 'seat');
  }

  // climbed: up from the decks below, with the photographed plain still behind the glass; the real one takes its place in the dark
  async function home(climbed = false) {
    const ok = k.guard(); run = ''; if (climbed) await ui.fade(1, 0.5); ok(); k.reset('home'); k.seat(); if (!climbed) k.crew.at('seat'); ui.fade(1, 0.01); await ground(); ok(); land.site(story.flag?.('landing.site') || 'pad', story.flag?.('landing.off')); land.take('rise'); land.drop(); run = 'up'; S.high = false; drift = 0; S.t = -90; fly(0); S.jump = true; await wait(0.1); ui.fade(0, 1.6); story.set?.('ship.phase', 'home'); audio.ambience?.('ship_cabin', 2); audio.music?.('home', 5); ui.objective(''); k.outside(true); await wait(1.2); const sat = story.flag?.('home.sat') || 0; story.set?.('home.sat', sat + 1); if (sat < 2) cue(sat ? 'home_strap_2' : 'home_strap'); // the third time nobody remarks on it
    await k.switches(ok); ui.objective(''); S.next = -1; S.count = true; S.t = -4; await until(() => S.t >= -1.6); sfx('launch_ignition', { vol: 0.8 }); loop('launch_rumble', 0.75); loop('rattle', 0.4); tween(1.4, (q) => { S.thrust = q * 0.85; }); await until(() => S.t >= 0); engine.shake(1.5); S.phase = 'marsUp'; cue('home_liftoff');
    await until(() => S.t >= 9); loop('launch_rumble', 0.6, 4); await until(() => S.t >= 17); cue('home_farewell'); await until(() => S.t >= 27);
    await ui.fade(1, 0.25); S.high = true; drift = 0; S.count = false; S.met = null; fly(0); S.jump = true; if (!k.views.jump('Seven minutes later')) ui.hint('Seven minutes later', 3); await wait(0.15); ui.fade(0, 0.6); S.thrust = 0.8; await wait(6); sfx('engine_cutoff'); quiet(0.15); S.thrust = 0; S.kick = -1; S.phase = 'coast2'; await wait(3); cue('home_cutoff'); audio.ambience?.('ship_transit', 5); await k.adrift();
  }
  return { landing, home, fly, pose: (m) => { run = 'down'; pose(m); }, orbit: (q = 0) => { run = 'orbit'; turn = q; drift = 0; fly(0); }, rise: (t) => { run = 'up'; S.high = false; S.t = t; fly(0); }, stop() { run = ''; land.drop(); land.release(); }, get busy() { return !!run; } };
}
