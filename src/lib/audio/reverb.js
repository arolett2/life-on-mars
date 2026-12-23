// Synthesised room impulse responses: early reflections from a box of the room's size, then a diffuse tail with separate low / mid / high decay.
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function makeIR(ac, s, name = '') {
  const sr = ac.sampleRate, len = Math.ceil(sr * (s.pre + Math.max(s.lo, s.mid) * 1.05 + 0.05)), buf = ac.createBuffer(2, len, sr), seed = [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7);
  for (let ch = 0; ch < 2; ch++) {
    const R = rng(seed + ch * 7919), d = buf.getChannelData(ch), pre = Math.floor(s.pre * sr), aL = 1 - Math.exp((-6.283 * 280) / sr), aH = 1 - Math.exp((-6.283 * 2600) / sr);
    const kL = Math.exp(-6.91 / (s.lo * sr)), kM = Math.exp(-6.91 / (s.mid * sr)), kH = Math.exp(-6.91 / (s.hi * sr)), build = Math.max(1, (s.size / 343) * 1.6 * sr); // echo density builds up over about two crossings
    let eL = 1, eM = 1, eH = 1, l = 0, l2 = 0, h = 0, e = 0;
    for (let i = pre; i < len; i++) { const n = i - pre, on = n < build ? n / build : 1, w = (R() * 2 - 1) * (on < 1 && R() > on * on + 0.02 ? 0 : 1); l += aL * (w - l); l2 += aL * (l - l2); h += aH * (w - h); d[i] = l2 * 2.2 * eL + (h - l) * eM + (w - h) * 0.55 * eH; eL *= kL; eM *= kM; eH *= kH; }
    for (let i = pre; i < len; i++) e += d[i] * d[i]; const g = 1 / Math.sqrt(e || 1); for (let i = pre; i < len; i++) d[i] *= g; // unit energy
    for (let k = 0; k < s.refl; k++) { const t = s.pre * 0.5 + (s.size / 343) * (0.35 + 2.4 * Math.pow(R(), 0.8)), i = Math.floor(t * sr), a = (0.42 / Math.sqrt(s.refl)) * (0.5 + R()) * Math.exp(-t / (0.35 * s.mid + 0.02)) * (R() < 0.5 ? -1 : 1); for (let j = -3; j <= 3; j++) if (d[i + j] !== undefined) d[i + j] += a * (1 - Math.abs(j) / 4) * 0.6; } // slightly blurred by the wall
    const fo = Math.min(len, Math.floor(sr * 0.03)); for (let i = 0; i < fo; i++) d[len - 1 - i] *= i / fo;
  }
  return buf;
}
