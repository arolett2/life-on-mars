// What a microphone beside the camera hears of the launch: light first, sound later. The roar left the engines distance / 340 s ago, is dull and soft from afar, and sinks in pitch as she flies away from it.
// It has its own rumble and crackle, because the ship's own loops follow what is heard in the seat. Those run on, silent, while the picture is outside (tame), so that coming back is seamless.
import { motion } from './stage.js';
const C = 340, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), old = {};
const power = (T) => motion(T, old).throttle * (T > 0 ? 1 : 0.8);
// single sounds the script plays for the seat. [how loud it is next to the engines, does it travel through the air]. Everything not named here belongs to the cabin and is not heard outside
const LOUD = { count_beep: [0.35], count_zero: [0.5], launch_ignition: [1, true], stage_bang: [0.7, false, true], stage_bang_2: [0.6, false, true], engine_cutoff: [0.5, false, true] };

export function createEars(ctx) {
  const { audio } = ctx, seat = new Map(), quiet = (f) => { try { return f(); } catch { return null; } }; let on = false, h = null, last = {}, d0 = null, vr = 0, bed = '', at = { d: 500, aboard: false, air: 1 };
  const put = (k, v, f, r) => { const l = (last[k] ||= { v: -1, f: -1, r: -1 }), x = h[k]; if (Math.abs(l.v - v) > 0.012 || (v === 0 && l.v !== 0)) x.setVolume((l.v = v), 0.08); if (Math.abs(l.f - f) > f * 0.03) x.setFilter?.((l.f = f)); if (Math.abs(l.r - r) > 0.006) x.setRate?.((l.r = r), 0.12); };
  return {
    start() { if (on) return; on = true; d0 = null; last = {}; bed = ''; for (const x of seat.values()) quiet(() => x.h?.setVolume?.(0, 0.1)); h = quiet(() => ({ rumble: audio.play('launch_rumble', { loop: true, arc: false, vol: 0, filter: 8000 }), crackle: audio.play('launch_crackle', { loop: true, arc: false, vol: 0, filter: 12000 }) })); },
    stop() { if (!on) return; on = false; for (const k in h || {}) quiet(() => h[k].stop(0.25)); h = null; for (const x of seat.values()) quiet(() => x.h?.setVolume?.(x.v, 0.15)); },
    // the ship's looping sounds, as the script sets them
    tame(id, x, v) { if (!x || v <= 0) { seat.delete(id); return; } seat.set(id, { h: x, v }); if (on) quiet(() => x.setVolume?.(0, 0.05)); },
    // a single sound of the script, as it is heard here: options for play(), or null for nothing
    hear(id, o = {}) { if (!on || o.loop) return o; const l = LOUD[id]; if (!l) return null; if (l[2] && !at.aboard) return null; const g = l[1] && !at.aboard ? gain(at.d) : 1; return { ...o, pos: undefined, vol: (o.vol ?? 1) * l[0] * g, delay: (o.delay || 0) + (l[1] && !at.aboard ? at.d / C : 0), late: true }; },
    // cam: which camera; d: metres to the engines; T: seconds from lift-off; thrust 0..1 and alt km for the cameras that ride along
    update(dt, { cam, d, T, thrust, alt, cut }) {
      if (!on || !h) return; const aboard = cam >= 5, thin = Math.exp(-alt / 9); at = { d, aboard, air: thin }; if (cut || d0 == null || aboard) { vr = 0; } else if (dt > 0) vr += (clamp((d - d0) / dt, -300, 300) - vr) * Math.min(1, dt * 6); d0 = d;
      const want = aboard || alt > 3 ? null : 'earth_dawn'; if (want !== bed) { bed = want; quiet(() => audio.ambience?.(want, 0.4)); }
      quiet(() => { if (aboard) { const k = thrust; put('rumble', k * (0.36 + 0.5 * thin), 420 + 2600 * thin, 0.94); put('crackle', k * 0.5 * thin, 5000, 1); return; } // through the metal, and through the air while there is some
        if (alt > 3) { put('rumble', thrust * 0.05, 160, 0.8); put('crackle', 0, 400, 1); return; } // too far for any sound; what is left is the hum of the line
        const p = power(T - d / C), g = gain(d), near = Math.exp(-d / 1500); put('rumble', p * g, 700 + 9000 * near * near, clamp(1 - vr / C * 0.5, 0.72, 1.1)); put('crackle', p * g * (0.75 + 0.35 * clamp(d / 600)), 1500 + 14000 * near, clamp(1 - vr / C * 0.5, 0.72, 1.1)); });
    },
    get hearing() { return { ...at, bed, rumble: last.rumble?.v, crackle: last.crackle?.v }; },
  };
  function gain(d) { return clamp(1.12 * (140 / (d + 90)) ** 0.33, 0.12, 1.12); }
}
