// What one hears in the seat. Hardly any of it comes through the air: it comes up through the frame, the seat and the suit. So when the wheels leave the ground, it goes quiet.
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const GROUND = { concrete: [0.18, 1.25, 5200], road: [0.62, 0.95, 2600], rock: [0.85, 1.35, 5200], gravel: [1.15, 1.0, 4200], sand: [0.75, 0.55, 900], dust: [0.72, 0.78, 1700] }; // how loud, how fast, how bright

export function createSound(ctx) {
  const A = ctx.audio; let L = null, whine = null, tape = null, chain = null, on = false, lastBump = 0, load = 0, rate = 0, rough = 0, mix = null, sus = [0, 0, 0, 0], t = 0;
  const layer = (id, filter, o = {}) => A.play?.(id, { loop: true, vol: 0, filter, bus: 'body', wet: 0, ...o });
  const S = { tape: false,
    start() {
      if (on) return; on = true; A.play?.('rover_start', { vol: 0.6 }); L = { motor: layer('rover_motor', 1200), gravel: layer('rover_gravel', 2000), grains: layer('dust_visor', 5000), rattle: layer('rattle', 2400) }; load = rate = rough = 0;
      const ac = A.ac; if (ac && A.bus?.body) try { // the gears: two teeth a hair apart, soft
        const g = ac.createGain(), bp = ac.createBiquadFilter(), o = [1, 2.013].map((k, i) => { const x = ac.createOscillator(), y = ac.createGain(); x.type = i ? 'sine' : 'triangle'; x.frequency.value = 60 * k; y.gain.value = i ? 0.35 : 1; x.connect(y); y.connect(bp); x.start(); return [x, k, y]; }); g.gain.value = 0; bp.type = 'lowpass'; bp.frequency.value = 1400; bp.connect(g); g.connect(A.bus.body); whine = { g, bp, o }; } catch { whine = null; }
      if (S.tape) roll(); },
    stop() { if (!on) return; on = false; for (const k in L) L[k]?.stop?.(0.5); L = null; if (whine) { const w = whine, c = A.ac.currentTime; w.g.gain.setTargetAtTime(0, c, 0.12); w.o.forEach(([x]) => x.stop(c + 0.8)); setTimeout(() => { w.g.disconnect(); }, 1200); whine = null; } tape?.stop?.(0.4); tape = null; A.play?.('rover_stop', { vol: 0.5 }); },
    /** The deck in the dash: the tune of the plain, small and thin, as from a speaker the size of a biscuit */
    deck() { S.tape = !S.tape; A.play?.('switch_4', { vol: 0.5 }); if (S.tape) { A.play?.('tape_start', { vol: 0.5 }); roll(); } else { A.play?.('tape_stop', { vol: 0.5 }); tape?.stop?.(0.15); tape = null; } return S.tape; },
    guard(open) { A.play?.('switch_6', { vol: open ? 0.7 : 0.45, rate: open ? 1 : 0.9 }); },
    event(e) { if (e.kind === 'land') { A.play?.('rover_suspension', { vol: 0.5 + 0.9 * e.k, rate: 0.95 - 0.2 * e.k, bus: 'body' }); A.play?.('suit_thud', { vol: 0.4 + 0.9 * e.k, rate: 0.8 }); if (e.k > 0.45) A.play?.('land', { vol: 0.7 * e.k, filter: 420, bus: 'body' }); } else { A.play?.('rover_suspension', { vol: 0.4 + 0.8 * e.k, bus: 'body' }); if (e.k > 0.3) A.play?.('tool_drop', { vol: 0.35 * e.k, filter: 1400, bus: 'body' }); } },
    update(dt, D, v, out) {
      if (!on || !L) return; t += dt; const sp = Math.abs(v), W = D.wheels; let turn = 0, slide = 0, dig = 0, down = 0, jolt = 0, stone = 0; const G = [0, 0, 0]; for (const w of W) { turn += Math.abs(w.turn) * 0.46 / 4; slide = Math.max(slide, w.slide); dig = Math.max(dig, w.dig); const ds = Math.abs(w.sus - sus[w.i]) / Math.max(dt, 1e-3); sus[w.i] = w.sus; if (w.air) continue; down++; jolt = Math.max(jolt, ds); stone = Math.max(stone, w.stone); const q = GROUND[w.g.kind] || GROUND.dust; q.forEach((x, i) => { G[i] += x; }); }
      if (down) mix = G.map((x) => x / down); mix ||= GROUND.dust; const k = down / 4; load += ((D.load * 0.85 + (D.air ? 0.06 : 0) + 0.12 * dig) - load) * (1 - Math.exp(-7 * dt)); rate += (clamp(turn / 26, 0, 1.25) - rate) * (1 - Math.exp(-9 * dt)); rough += (clamp((jolt - 0.25) / 1.8) * k - rough) * (1 - Math.exp(-(jolt > 0.5 ? 14 : 4) * dt)); const far = out ? 0.6 : 1;
      L.motor?.setVolume?.((0.10 + 0.42 * load + 0.12 * rate) * far, 0.08); L.motor?.setRate?.(0.45 + 1.2 * rate + 0.10 * load, 0.10); L.motor?.setFilter?.(700 + 3600 * load + 900 * rate);
      L.gravel?.setVolume?.(k * mix[0] * (0.75 * Math.pow(clamp(sp / 21), 0.75) + 0.09 * Math.min(slide, 6) + 0.3 * dig) * far, k < 0.3 ? 0.03 : 0.07); L.gravel?.setRate?.(mix[1] * (0.65 + 0.55 * clamp(sp / 21)), 0.12); L.gravel?.setFilter?.(mix[2] * (0.7 + 0.5 * clamp(sp / 20)));
      L.grains?.setVolume?.(k * (0.10 * clamp((sp - 5) / 15) + 0.14 * clamp(slide / 5) + 0.12 * dig) * (mix[2] > 5000 ? 0.4 : 1) * far, 0.10); L.rattle?.setVolume?.(rough * 0.42 * far, 0.05); L.rattle?.setRate?.(0.85 + 0.3 * rough);
      if (whine) { const c = A.ac.currentTime, f = 48 + 620 * rate; whine.o.forEach(([x, q]) => x.frequency.setTargetAtTime(f * q, c, 0.05)); whine.bp.frequency.setTargetAtTime(500 + 1500 * rate, c, 0.08); whine.g.gain.setTargetAtTime((0.004 + 0.030 * load) * clamp(turn / 3) * far, c, 0.06); }
      if (jolt > 1.1 && t - lastBump > 0.22) { lastBump = t; A.play?.('rover_suspension', { vol: clamp((jolt - 0.8) / 2.6, 0.12, 0.8) * far, rate: 0.95 + 0.25 * Math.random(), bus: 'body' }); if (stone > 0.5) A.play?.('step_rock', { vol: 0.5, filter: 1100, bus: 'body', rate: 0.7 }); } } };
  function roll() { const ac = A.ac; if (!ac || !A.bus?.music) return; A.music?.(null, 1.5); if (!chain) { const hp = ac.createBiquadFilter(), pk = ac.createBiquadFilter(), lp = ac.createBiquadFilter(), g = ac.createGain(); hp.type = 'highpass'; hp.frequency.value = 340; hp.Q.value = 0.8; pk.type = 'peaking'; pk.frequency.value = 1500; pk.gain.value = 5; lp.type = 'lowpass'; lp.frequency.value = 3400; g.gain.value = 0.34; hp.connect(pk); pk.connect(lp); lp.connect(g); g.connect(A.bus.music); chain = hp; } tape?.stop?.(0.1); tape = A.play('music_mars', { loop: true, vol: 2.9, fade: 0.25, dest: chain, wet: 0 }); }
  return S;
}
