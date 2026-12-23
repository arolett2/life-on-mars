// The lines that are good to drive, as numbers only: where Anton's round goes, how the land was helped along a little, which stones had to go and which rolled in.
// No three.js here, so tools can use it as well. terrain.js calls shapeGround() on the freshly read heights, before anything else looks at them:
// picture, feet, wheels, stones and light all see the same ground. Nothing within 20 m of an existing place is touched (tools/dev/trailground.mjs checks it).

// ---- the round, one loop, driven westwards out of the first pair of stakes: rim hills, three dunes, the flat, the bowl, the long rise, the blocks, the climb, home
const ROUND = [[-66, 227], [-120, 214], [-180, 196], [-228, 190], [-275, 206], [-322, 238], [-354, 282], [-356, 318], [-338, 337], [-304, 344], [-270, 347], [-236, 352], [-204, 360], [-172, 369], [-140, 382], [-100, 398], [-40, 409], [40, 412], [120, 415], [200, 418], [258, 426], [284, 437], [306, 442], [330, 443], [347, 436], [353, 420], [353, 402], [349, 380], [340, 340], [330, 300], [326, 250], [318, 170], [309, 104], [303, 58], [291, 30], [278, 6], [280, -20], [270, -44], [250, -64], [242, -88], [230, -108], [229, -122], [231, -142], [234, -156], [230, -167], [219, -173], [202, -179], [180, -177], [156, -154], [125, -90], [95, 0], [78, 100], [60, 175], [34, 208], [-6, 221]];
function curve(P, closed, step = 1) { // Catmull-Rom through the points, about a metre apart; extra numbers in a point ride along
  const o = [], m = P.length, e = closed ? m : m - 1, at = (i) => P[closed ? (i + m) % m : Math.max(0, Math.min(m - 1, i))];
  for (let i = 0; i < e; i++) { const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), k = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / step)); for (let j = 0; j < k; j++) { const t = j / k; o.push(b.map((_, q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t))); } }
  if (!closed) o.push(P[m - 1].slice()); return o;
}
export const LOOP = curve(ROUND, true);
/** Index on the loop of the point nearest to x, z, and how far off it is. from, span: look only near an index. */
export function nearest(x, z, from = 0, span = LOOP.length) { let b = 1e9, k = 0; for (let j = 0; j < span; j++) { const i = (from + j + LOOP.length) % LOOP.length, p = LOOP[i], d = (p[0] - x) ** 2 + (p[1] - z) ** 2; if (d < b) { b = d; k = i; } } return [k, Math.sqrt(b)]; }

// ---- lanes that were helped: [x, z, height], half width of the even part, how far the edge runs out
const LANES = [
  { w: 5, f: 7, p: [[-246, 194, 3.5], [-258, 198, 3.9], [-272, 204.5, 4.8], [-286, 212, 5.5], [-300, 221, 5.7], [-312, 230, 5.6], [-322, 238, 4.9], [-332, 249, 3.6], [-341, 261, 2.9]] }, // along the hills under the crater rim: a shelf instead of three knees
  { w: 6, f: 9, p: [[-357, 298, 2.0], [-357, 312, 1.4], [-350, 328, 1.0], [-338, 337, 1.0], [-330, 338.5, 1.9], [-320, 341, 3.3], [-312, 342.5, 4.3], [-306, 343.5, 4.7], [-301, 344, 4.6], [-294, 344.7, 3.9], [-284, 345.8, 2.6], [-274, 346.8, 1.4], [-265, 347.7, 0.8], [-256, 348.8, 1.7], [-247, 350.4, 3.3], [-241, 351.4, 4.2], [-236, 352, 4.6], [-231.5, 353, 4.5], [-224, 354.8, 3.7], [-214, 357.4, 2.3], [-205, 360, 1.2], [-197, 362, 1.0], [-188, 364.2, 2.1], [-180, 366.5, 3.3], [-174.5, 368.2, 3.7], [-170, 369.6, 3.6], [-162, 372.6, 2.7], [-152, 377, 1.4], [-143, 381, 0.6]] }, // gaps blown through three dunes: a level lip, and the sand lies behind it as a long slope
  { w: 5, f: 6, p: [[258, 426, 2.5], [270, 432, 2.3], [282, 436.5, 1.5], [294, 440, 0.1], [304, 442, -1.1], [314, 443, -1.75], [324, 443.5, -1.8]] }, // dug into the bowl
  { w: 5, f: 6, p: [[353.5, 424, -1.7], [353.5, 414, -1.3], [353, 405, 0.1], [351.5, 397, 1.6], [350, 390, 2.8], [348.5, 383, 2.9], [347, 376, 2.3]] }, // and out of it again, over a lip
  { w: 4.2, f: 6, bank: [40, 98, -6.1, 1.35], p: [[229.5, -110, 5.0], [229, -120, 5.7], [230, -132, 7.5], [231.5, -142, 9.9], [233, -150, 12.4], [234, -157, 14.9], [232.5, -163.5, 16.4], [227, -169.5, 16.3], [219, -173, 14.0], [210.5, -176, 10.6], [201.5, -179, 7.9], [192, -179.5, 6.4]] }, // the old haul road over the shoulder of the butte, with the bank of spoil such roads have where the ground falls away: from, to (metres along), how far to the side, how high
];
export const BOWL = [330, 420, 32]; // middle and rim; the wall gets steeper outwards like the side of a cup
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, SUN = [-0.9404, 0.3401];

/** H: n x n heights a metre apart, the middle of the map in the middle. s2: picture whose blue holds the height of the horizon towards the sun (angle / 0.8). */
export function shapeGround(H, n, s2) {
  const h = (n - 1) / 2, was = new Map(), put = (k, y) => { if (!was.has(k)) was.set(k, H[k]); H[k] = y; };
  { const [cx, cz, R] = BOWL; for (let z = cz - 40; z <= cz + 40; z++) for (let x = cx - 40; x <= cx + 40; x++) { const r = Math.hypot(x - cx, z - cz), w = ss(9, 15, r) * (1 - ss(R - 1.5, R + 5, r)); if (w <= 0) continue; const k = (z + h) * n + x + h, q = Math.max(0, r - 13) / 19; put(k, H[k] * (1 - w) + w * (-3.5 + 6.3 * q * q)); } }
  for (const L of LANES) {
    const c = curve(L.p, false, 0.5), m = c.length, W = L.w + L.f, x0 = Math.floor(Math.min(...c.map((p) => p[0])) - W), x1 = Math.ceil(Math.max(...c.map((p) => p[0])) + W), z0 = Math.floor(Math.min(...c.map((p) => p[1])) - W), z1 = Math.ceil(Math.max(...c.map((p) => p[1])) + W);
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { let b = 1e9, i = 0; for (let j = 0; j < m; j++) { const d = (c[j][0] - x) ** 2 + (c[j][1] - z) ** 2; if (d < b) { b = d; i = j; } } const wob = 1 + 0.22 * Math.sin(x * 0.21 + z * 0.13) + 0.13 * Math.sin(z * 0.47 - x * 0.31), d = Math.sqrt(b); if (d >= W * 1.35) continue; // the edge wanders: wind and spades do not draw lines
      const w = (1 - ss(L.w, L.w + L.f * wob, d)) * ss(-1, 14, i) * ss(-1, 14, m - 1 - i); if (w > 0) { const k = (z + h) * n + x + h; let y = H[k] * (1 - w) + w * c[i][2]; if (L.bank) { const [a, e, off, up] = L.bank, q = c[Math.min(m - 1, i + 1)], o = c[Math.max(0, i - 1)], side = Math.sign((q[0] - o[0]) * (z - c[i][1]) - (q[1] - o[1]) * (x - c[i][0])) * d; y += up * (0.55 + 0.3 * wob + 0.15) * Math.exp(-(((side - off) / 1.6) ** 2)) * ss(a, a + 7, i / 2) * ss(e, e - 7, i / 2); } put(k, y); } }
  }
  if (!s2) return was; // the light was reckoned for the old ground: again for what has changed, and for what lies in its shadow
  const todo = new Set(); for (const [k, y] of was) if (Math.abs(H[k] - y) > 0.03) for (let q = 0; q <= 44; q++) { const x = Math.round(k % n - SUN[0] * q), z = Math.round(Math.floor(k / n) - SUN[1] * q); todo.add(z * n + x); }
  const at = (x, z) => { x = Math.max(0, Math.min(n - 1.001, x)); z = Math.max(0, Math.min(n - 1.001, z)); const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, k = j * n + i; return (H[k] * (1 - f) + H[k + 1] * f) * (1 - g) + (H[k + n] * (1 - f) + H[k + n + 1] * f) * g; };
  for (const k of todo) { const x = k % n, z = Math.floor(k / n), y = H[k]; let m = -0.05, st = 1.5; for (let i = 0; i < 56; i++) { m = Math.max(m, (at(x + SUN[0] * st, z + SUN[1] * st) - y) / st); st = st * 1.06 + 0.6; } s2.data[k * 4 + 2] = Math.max(0, Math.min(255, Math.atan(m) / 0.8 * 255)); }
  return was;
}

// ---- stones. Only what lies in the way goes; the big ones beside it stay. c: size class (0 blocks, 1 boulders).
// Where one drives fast the edges are open wider, for whoever comes out of a bend sideways; among the blocks and on the butte one goes slowly and they stay close.
const cells = new Set(), wide = new Set(), slow = [nearest(303, 58)[0], nearest(156, -154)[0]]; LOOP.forEach(([x, z], i) => { const w = i > slow[0] && i < slow[1] ? 0 : 2.6; for (let a = -8; a <= 8; a++) for (let b = -8; b <= 8; b++) { const r = Math.hypot(a, b), k = Math.round(x + a) * 4096 + Math.round(z + b); if (r <= 3.4 + w) cells.add(k); if (r <= 4.9 + w) wide.add(k); } });
const [BX, BZ, BR] = BOWL, inBowl = (x, z) => (x - BX) ** 2 + (z - BZ) ** 2 < (BR + 1) ** 2;
export const cleared = (x, z, c = 0) => { if (c > 1) return false; const k = Math.round(x) * 4096 + Math.round(z); return (c ? cells : wide).has(k) || inBowl(x, z); };
/** Blocks that came down from the butte and lie where one has to steer: [x, y, z, radius, chance], the form in which cliffs.js hands over its fallen ones. */
export const ROLLED = [[288, 0, 5, 1.9, 0.13], [292, 0, 12, 0.9, 0.71], [269.5, 0, -14, 2.2, 0.42], [267, 0, -8, 1.0, 0.88], [281.5, 0, -42, 1.7, 0.27], [286, 0, -37, 0.8, 0.55], [252.5, 0, -48, 2.4, 0.93], [247, 0, -52, 1.1, 0.36], [252.5, 0, -82, 1.6, 0.64], [303.5, 0, 32, 1.4, 0.05], [280, 0, 34, 1.5, 0.49], [311.5, 0, 62, 1.2, 0.8]];
