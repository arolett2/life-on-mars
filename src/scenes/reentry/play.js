// The way home as it is played: from the last night in the ship to the round pad on the shore of Port Meridian. The clock runs true inside a leg and jumps openly between legs (table.js, LEGS). Nothing hurries whoever sits in the seat; on the pad the belt is theirs.
// k: what the ship scene lends (ship.js, end of the script part), the same as for the landing on Mars (landing/play.js).
import * as THREE from 'three';
import { AT, LEGS, clamp, lerp, numbers, smooth } from './flight.js';
import { later } from '../launch/events.js';
import { EVENTS } from './cut.js';

// what the display in front of the seats draws: the height over the time, and the names of the parts
const WAY = { line: Array.from({ length: 116 }, (_, i) => [i * 10, numbers(i * 10, {}).height / 1000]), end: AT.down, marks: EVENTS.map((e) => [e.M, e.name]), now: '', pad: 'PAD 7', low: false };

export function createPlay(k) {
  const { S, port, seats, ctx, cue, sfx, loop, wait, until } = k, { engine, ui, audio, story } = ctx, f = new THREE.Vector3(), r = new THREE.Vector3(); let run = false;
  // the one state of the flight, put where the displays and the cabin look for it
  function sync() { const o = port.state; f.set(0, 0, -1).applyQuaternion(o.quat); r.set(1, 0, 0).applyQuaternion(o.quat); S.height = o.height; S.alt = o.height / 1000; S.vel = o.speed; S.g = o.felt; S.range = o.toGo; S.thrust = o.thrust * 0.8; S.plasma = o.glow; S.dust = 0; S.gear = o.legs > 0.95; S.pitch = Math.asin(clamp(f.y, -1, 1)); S.roll = Math.atan2(r.y, Math.hypot(r.x, r.z)); S.yaw = 0; S.edge = o.edge; S.m = o.m; S.met = o.m; S.way = WAY; WAY.low = o.low; let i = 0; while (i < EVENTS.length - 1 && EVENTS[i + 1].M <= o.m) i++; WAY.now = o.m < 0 ? 'Entry in ' + Math.ceil(-o.m) + ' s' : o.m > 30 && i === 0 ? 'No radio' : EVENTS[i].name; }
  function pose(m, dt = 0) { S.m = m; port.pose(m, dt); sync(); }
  function fly(dt) { if (run && port.on) pose(S.m + dt, dt); }
  // a cut: the picture dips, the clock jumps, a line says by how much
  async function cut(m, first = 0.22) { const from = S.m; await ui.fade(1, first); pose(m); const w = later(m - from); if (!k.views.jump(w) && w) ui.hint(w, 3); S.jump = true; await wait(0.12); ui.fade(0, 0.5); }
  const till = (m) => until(() => S.m >= m);
  // the fire is silent until the air is thick enough to carry it to the hull, then it fills everything, and sinks as she slows
  // First a rush, strongest at 1 to 2 kHz; as she slows it sinks and thumps come into it, one about every two seconds (docs/REENTRY_LOOK.md, 7)
  let beat = 0; const roar = (to, gain, low = () => 0) => until(() => { const g = S.plasma, a = gain(S.m), n = low(S.m); loop('reentry_roar', 0.02 + a * (0.25 + 0.75 * g), 0.6, 9000 * (1700 / 9000) ** n); if (n > 0.1 && a > 0.1 && S.m > beat) { beat = S.m + 1.5 + Math.random() * 1.1; sfx('suit_thud', { vol: (0.7 + 0.5 * Math.random()) * Math.min(1, 1.6 * n), rate: 0.5, filter: 90 }); engine.shake(0.25 * n); } if (a * g > 0.12) loop('rattle', 0.75 * a * g); else loop('rattle', 0, 0.8); S.lamps = lerp(0.55, 0.38, g); return S.m >= to; });

  async function home() {
    const ok = k.guard(); run = false; k.reset('reentry'); S.power = 1; k.seat(); k.crew.at('seat'); seats.set(0); audio.ambience?.('ship_cabin', 2); audio.music?.('home', 5); ui.fade(1, 0.01); ui.title('Day 420', 'Home, before sunrise', 5); ui.objective(''); await wait(0.6);
    if (!port.stage) await port.prepare(); ok(); port.take(); run = true; pose(-52); S.jump = true; await wait(0.2); ui.fade(0, 2.2);
    // the last minute before the air: the night side of the Earth, and the seats go over on their backs
    await wait(3); cue('home_earth'); await till(AT.flat - 8); cue('home_back'); await till(AT.flat); seats.go(1); await till(0);
    // A: the fire. 41,800 km/h; the white knot after a minute and ten
    S.phase = 'reentry'; if (S.m < LEGS.A[0] - 6) await cut(LEGS.A[0]); cue('home_entry'); const full = (m) => smooth(m, 46, 57) * lerp(1, 0.35, smooth(m, 92, 120)); sfx('hull_creak', { delay: 26 }); sfx('hull_creak', { delay: 47, vol: 0.8 }); beat = 0; await roar(LEGS.A[1], full, (m) => smooth(m, 78, 94));
    // B: thrown out again, for a while: silence, stars, a thin blue line
    loop('rattle', 0, 0.3); loop('reentry_roar', 0, 0.3); await cut(LEGS.B[0]); S.lamps = 0.3; cue('home_coast'); sfx('hull_creak', { delay: 2.5, vol: 0.5 }); sfx('hull_creak', { delay: 9, vol: 0.35 }); await till(LEGS.B[1]);
    // C and D: the second fire, weaker, amber; it dies over the sea with the day behind it
    await cut(LEGS.C[0]); cue('home_second'); beat = 0; await roar(LEGS.C[1], (m) => 1.3 * smooth(m, 553, 572), () => 0.35); await cut(LEGS.D[0]); await roar(LEGS.D[1], (m) => 1.15 * (1 - 0.85 * smooth(m, 662, 686)), (m) => 0.6 + 0.4 * smooth(m, 655, 685));
    // E: hanging over the lights of the coast
    loop('rattle', 0, 0.4); loop('reentry_roar', 0, 0.5); /* slower than sound: only a deep rumble */ loop('maxq_buffet', 0.42, 0.6, 320); await cut(LEGS.E[0]); S.lamps = 0.34; cue('home_contact'); await till(LEGS.E[1]);
    // F: three small parachutes have her; the shield goes
    loop('maxq_buffet', 0.20, 0.5, 260); await cut(LEGS.F[0]); seats.go(0); await till(AT.shield); for (const d of [0, 0.07, 0.13, 0.22]) sfx('stage_bang_2', { vol: 0.4, delay: d }); engine.shake(0.7); await till(LEGS.F[1]);
    // G: no cut from here until she stands
    loop('maxq_buffet', 0.03, 0.8, 200); /* under the cloth it is quieter than anywhere before */ await cut(LEGS.G[0]); cue('home_visual'); await till(AT.lines); sfx('stage_bang', { vol: 0.7 }); engine.shake(1.1); loop('maxq_buffet', 0, 0.3); loop('reentry_roar', 0.04, 0.3, 900); S.kick = -0.6; await till(AT.engines); sfx('launch_ignition', { vol: 0.5 }); loop('retro_burn', 0.9, 0.5); loop('rattle', 0.4); engine.shake(1.6); S.kick = 0.8;
    await till(AT.legs); [0, 1.7, 3.1, 5.2].forEach((d) => sfx('land', { vol: 0.8, delay: 1.2 + d })); await till(AT.legsDown); cue('home_legs'); loop('rattle', 0.22, 2);
    let spray = false; await until(() => { if (!spray && S.height < 60) { spray = true; loop('dust_visor', 0.3, 4); cue('home_sea'); } loop('retro_burn', 0.6 + 0.4 * S.thrust); return S.m >= AT.down; });
    // down: the engines stop, the whole weight stays, and it is quiet
    S.phase = 'down'; S.thrust = 0; S.kick = 1; engine.shake(1.6); sfx('touchdown'); sfx('land', { vol: 0.9, delay: 0.24 }); loop('retro_burn', 0, 0.25); loop('rattle', 0, 0.5); loop('dust_visor', 0.1, 3); audio.music?.(null, 4); cue('home_touch');
    sfx('hull_creak', { delay: 1.4 }); sfx('vent', { delay: 2.6, vol: 0.35 }); [4.2, 7.5, 12, 18, 27, 39].forEach((d) => sfx('hull_creak', { delay: d, vol: 0.5 * Math.exp(-d / 30) })); wait(6).then(() => loop('dust_visor', 0, 8), () => {});
    await wait(8); cue('home_welcome'); await wait(4); ok(); ui.objective('Home. Unstrap when you like'); ui.hint('E to unstrap', 8); await Promise.race([k.unstrap(), until(() => !k.views.on && !ctx.interact.cur && !story.talking && !ui.choosing && !ui.docOpen && ctx.input.pressed('KeyE'))]); ok(); sfx('seatbelt'); await wait(0.8); ok(); story.set?.('ship.day', null); k.leave('earth', { spawn: 'return', at: 'seven' });
  }
  return { home, fly, pose: (m) => { run = true; pose(m); }, stop() { run = false; port.release(); }, get busy() { return run; } };
}
