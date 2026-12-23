// What lies under the dust, everywhere on the plain. Pure functions of the place, so a spot gives the same answer today and tomorrow.
// Round Core hole 17 there is old ice in lenses a few metres wide. Away from there the ground is dry, and a dry hole is an honest answer too.
const hs = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }, sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = sm(0, 1, x - i), g = sm(0, 1, y - j); return (hs(i, j) * (1 - f) + hs(i + 1, j) * f) * (1 - g) + (hs(i, j + 1) * (1 - f) + hs(i + 1, j + 1) * f) * g; };
export const DEPTH = 1.5, HOLE = [214, -70];
const LENSES = [[237, -95, 10], [194, -99, 8], [233, -40, 8.5], [189, -48, 7], [262, -72, 7]];
/** 0 bone dry .. 1 clean ice just under the dust */
export function wet(x, z) {
  const d = Math.hypot(x - HOLE[0], z - HOLE[1]), field = 1 - sm(34, 112, d); if (field <= 0) return 0.05 * vn(x / 31, z / 31); let q = 0.16 + 0.34 * vn(x / 19 + 3.1, z / 19 + 7.7);
  for (const [lx, lz, r] of LENSES) { const e = Math.hypot(x - lx, z - lz) / r; q = Math.max(q, 1.02 * Math.exp(-e * e * 0.62), 0.66 * Math.exp(-e * e * 0.14)); } return Math.min(1, q * field + 0.04 * vn(x / 9, z / 9));
}
export const iceTop = (q) => (q < 0.12 ? 9 : 2.15 - 1.78 * Math.min(1, q)); // metres down to the ice
/** What the counter on the drill reads, per cent of water in the ground below it. */
export const reading = (x, z) => { const q = wet(x, z); return 1.4 + 3 * q + 44 * Math.pow(q, 1.7); };

// hardness 0..1.3: how the bit feels it. ice: kilos of water per metre of core
export const KIND = { dust: { h: 0.10, c: '#9c6b4b', loose: 1 }, crust: { h: 0.48, c: '#805845' }, sand: { h: 0.22, c: '#967051', loose: 1 }, gravel: { h: 0.95, c: '#7a5140' }, cement: { h: 0.74, c: '#857264', ice: 4.4 }, ice: { h: 0.50, c: '#d3dcdd', ice: 12.4 }, dirty: { h: 0.60, c: '#a7a7a2', ice: 8.6 }, stone: { h: 1.22, c: '#7d6a5c' } };
/** Layers from the top: [{ kind, from, to }], down to DEPTH. */
export function layers(x, z) {
  const q = wet(x, z), top = iceTop(q), r = (k) => hs(Math.round(x * 2) + k * 17.3, Math.round(z * 2) - k * 9.1), L = []; let d = 0; const add = (kind, thick) => { const to = Math.min(DEPTH, d + thick); if (to - d > 0.004) L.push({ kind, from: d, to }); d = to; };
  add('dust', 0.05 + 0.06 * r(1)); add('crust', 0.04 + 0.04 * r(2)); let i = 3;
  while (d < Math.min(top - 0.14, DEPTH)) { const left = top - 0.14 - d, k = r(i++); add(k < 0.55 ? 'sand' : k < 0.75 ? 'dust' : 'gravel', Math.min(left, k < 0.75 ? 0.10 + 0.22 * r(i++) : 0.05 + 0.05 * r(i++))); if (top > 5 && d > 0.75 + 0.3 * r(40)) break; }
  if (top > 5) add('stone', 9); else { add('cement', 0.14); while (d < DEPTH) { add('ice', 0.16 + 0.30 * r(i++) * (0.6 + q)); if (d < DEPTH) add(r(i++) < 0.75 ? 'dirty' : 'sand', 0.02 + 0.07 * r(i++) * (1.3 - q)); } }
  return L;
}
export const layerAt = (L, d) => L.find((l) => d < l.to) || L[L.length - 1];
export const water = (L, depth) => L.reduce((s, l) => s + Math.max(0, Math.min(l.to, depth) - l.from) * (KIND[l.kind].ice || 0), 0);
