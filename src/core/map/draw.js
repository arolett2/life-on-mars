// Drawing tools shared by the map sheets: printed text, halos, pencil, paper and metal, and the plan pictures made by tools/maps.mjs.
export const COND = '"Oswald","DIN Condensed","Arial Narrow",Arial,sans-serif', SANS = '"PT Sans","Helvetica Neue",Helvetica,Arial,sans-serif', SERIF = 'Georgia,"PT Serif",serif', MONO = '"SF Mono",Menlo,Consolas,monospace', HAND = '"Bradley Hand","Segoe Print","Noteworthy","Comic Sans MS",cursive';
export const TAU = Math.PI * 2;
export const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); f?.(c.getContext('2d', { willReadFrequently: false }), c.width, c.height); return c; };
export const rng = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
export function text(g, s, x, y, px, col, { f = COND, w = 500, a = 'left', b = 'alphabetic', sp = 0, max, halo, hw = 0.32, it } = {}) {
  g.font = `${it ? 'italic ' : ''}${w} ${px}px ${f}`; g.textAlign = a; g.textBaseline = b; if ('letterSpacing' in g) g.letterSpacing = sp + 'px'; if (halo) { g.strokeStyle = halo; g.lineWidth = px * hw; g.lineJoin = 'round'; g.strokeText(s, x, y, max); } g.fillStyle = col; g.fillText(s, x, y, max); const m = g.measureText(s).width; if ('letterSpacing' in g) g.letterSpacing = '0px'; return Math.min(m, max || 1e9);
}
export const line = (g, P, col, w = 1, dash) => { g.strokeStyle = col; g.lineWidth = w; g.setLineDash(dash || []); g.beginPath(); P.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); g.setLineDash([]); };
export const disc = (g, x, y, r, col, stroke, lw = 1) => { g.beginPath(); g.arc(x, y, r, 0, TAU); if (col) { g.fillStyle = col; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); } };
export const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };

// grease pencil: a line that wavers a little and is not equally dark everywhere
export function pencil(g, P, col, w, seed = 3) {
  const r = rng(seed); let L = 0; const pts = []; for (let i = 1; i < P.length; i++) { const [ax, ay] = P[i - 1], [bx, by] = P[i], d = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.round(d / 7)); for (let k = i === 1 ? 0 : 1; k <= n; k++) { const t = k / n, j = (Math.sin((L + d * t) * 0.09 + seed) + Math.sin((L + d * t) * 0.21 + seed * 3)) * w * 0.22; pts.push([ax + (bx - ax) * t + j, ay + (by - ay) * t + j * 0.7]); } L += d; }
  g.lineCap = 'round'; g.lineJoin = 'round'; for (let i = 1; i < pts.length; i++) { g.strokeStyle = col; g.globalAlpha = 0.72 + 0.2 * r(); g.lineWidth = w * (0.82 + 0.3 * r()); g.beginPath(); g.moveTo(...pts[i - 1]); g.lineTo(...pts[i]); g.stroke(); } g.globalAlpha = 1; g.lineCap = 'butt';
}
export function ring(g, x, y, r, col, w, seed = 5) { const P = [], q = rng(seed), a0 = -2 + q(); for (let i = 0; i <= 34; i++) { const a = a0 + i / 34 * (TAU + 0.45), k = r * (0.95 + 0.035 * i / 34 * 2 + 0.04 * Math.sin(a * 2 + seed)); P.push([x + Math.cos(a) * k * 1.08, y + Math.sin(a) * k * 0.94]); } pencil(g, P, col, w, seed); }

const noises = {}; // a tile of fine noise for paper, board and glass
export const noise = (seed = 1, lo = 0, hi = 255, size = 256) => (noises[[seed, lo, hi, size]] ||= canvas(size, size, (g, w, h) => { const im = g.createImageData(w, h), r = rng(seed * 7919); for (let i = 0; i < w * h; i++) { const v = lo + (hi - lo) * r(); im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; } g.putImageData(im, 0, 0); }));

export function paper(w, h, base, { seed = 4, folds = [], cross = [], k = 2, stains = 1 } = {}) {
  return canvas(w * k, h * k, (g, W, H) => {
    g.fillStyle = base; g.fillRect(0, 0, W, H); const r = rng(seed * 131);
    g.globalCompositeOperation = 'multiply'; g.globalAlpha = 0.5; g.fillStyle = g.createPattern(noise(seed, 226, 255), 'repeat'); g.fillRect(0, 0, W, H); g.save(); g.scale(5, 5); g.globalAlpha = 0.35; g.fillStyle = g.createPattern(noise(seed + 1, 232, 255), 'repeat'); g.fillRect(0, 0, W / 5, H / 5); g.restore(); g.globalAlpha = 1;
    for (let i = 0; i < 900; i++) { const x = r() * W, y = r() * H, a = r() * TAU, l = (3 + r() * 14) * k / 2; g.strokeStyle = `rgba(120,96,60,${0.03 + r() * 0.06})`; g.lineWidth = 0.7; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + r() * 3, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    for (let i = 0; i < 7 * stains; i++) { const x = r() * W, y = r() * H, R = (30 + r() * 170) * k, q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, `rgba(150,112,62,${0.04 + r() * 0.05})`); q.addColorStop(1, 'rgba(150,112,62,0)'); g.fillStyle = q; g.fillRect(x - R, y - R, R * 2, R * 2); }
    const e = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.42, W / 2, H / 2, Math.hypot(W, H) * 0.56); e.addColorStop(0, 'rgba(140,100,50,0)'); e.addColorStop(1, 'rgba(120,82,40,.20)'); g.fillStyle = e; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over';
    const crease = (x0, y0, x1, y1, vert) => { const s = 26 * k, lin = vert ? g.createLinearGradient(x0 - s, 0, x0 + s, 0) : g.createLinearGradient(0, y0 - s, 0, y0 + s); lin.addColorStop(0, 'rgba(60,42,20,0)'); lin.addColorStop(0.49, 'rgba(60,42,20,.16)'); lin.addColorStop(0.5, 'rgba(255,250,235,.50)'); lin.addColorStop(0.53, 'rgba(255,250,235,.20)'); lin.addColorStop(1, 'rgba(255,250,235,0)'); g.fillStyle = lin; vert ? g.fillRect(x0 - s, 0, s * 2, H) : g.fillRect(0, y0 - s, W, s * 2); for (let i = 0; i < 60; i++) { const t = r(); g.fillStyle = `rgba(250,244,226,${0.2 + r() * 0.4})`; g.fillRect((vert ? x0 : t * W) + (r() - 0.5) * 2 * k, (vert ? t * H : y0) + (r() - 0.5) * 2 * k, (vert ? 1 : 2 + r() * 9) * k * 0.6, (vert ? 2 + r() * 9 : 1) * k * 0.6); } }; void line;
    folds.forEach((f) => crease(f * W, 0, f * W, H, true)); cross.forEach((f) => crease(0, f * H, W, f * H, false));
  });
}
export const shadow = (g, a, blur, dx, dy, f) => { g.save(); g.shadowColor = `rgba(0,0,0,${a})`; g.shadowBlur = blur; g.shadowOffsetX = dx; g.shadowOffsetY = dy; f(); g.restore(); };

// the plan pictures: left half ink, right half tone
const cache = new Map();
export function plan(url) { if (!cache.has(url)) { const im = new Image(), e = { im, ok: false, tints: {} }; e.ready = new Promise((res) => { im.onload = () => { e.ok = true; res(e); }; im.onerror = () => { console.warn('map picture missing: ' + url); res(e); }; }); im.src = url; cache.set(url, e); } return cache.get(url); }
export function tint(e, key, fn) { // fn(ink 0..1, tone 0..1, out) -> out = [r, g, b, alpha 0..255]
  if (!e.ok) return null; return (e.tints[key] ||= canvas(e.im.width / 2, e.im.height, (g, W, H) => { const c = canvas(W * 2, H), q = c.getContext('2d', { willReadFrequently: true }); q.drawImage(e.im, 0, 0); const d = q.getImageData(0, 0, W * 2, H).data, o = g.createImageData(W, H), L = new Map(), out = [0, 0, 0, 0];
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) { const a = d[(y * W * 2 + x) * 4], b = d[(y * W * 2 + W + x) * 4], k = a << 8 | b; let v = L.get(k); if (v === undefined) { fn(a / 255, b / 255, out); v = (out[0] & 255 | (out[1] & 255) << 8 | (out[2] & 255) << 16 | (out[3] & 255) << 24) >>> 0; L.set(k, v); } o.data[i] = v & 255; o.data[i + 1] = v >> 8 & 255; o.data[i + 2] = v >> 16 & 255; o.data[i + 3] = v >>> 24; } g.putImageData(o, 0, 0); }));
}
// a small thing lying on the paper that marks where you are: turned metal, with a point
export function token(g, x, y, yaw, r, col = '#c23a22') {
  g.save(); g.translate(x, y); shadow(g, 0.5, r * 0.9, r * 0.22, r * 0.45, () => { g.save(); g.rotate(-yaw); g.beginPath(); g.moveTo(0, -r * 1.75); g.quadraticCurveTo(r * 0.5, -r * 0.95, r * 0.86, -r * 0.5); g.arc(0, 0, r, -0.53, Math.PI + 0.53); g.quadraticCurveTo(-r * 0.5, -r * 0.95, 0, -r * 1.75); g.closePath(); g.fillStyle = col; g.fill(); g.restore(); });
  const q = g.createRadialGradient(-r * 0.35, -r * 0.45, r * 0.1, 0, 0, r * 1.2); q.addColorStop(0, 'rgba(255,255,255,.75)'); q.addColorStop(0.35, 'rgba(255,255,255,.12)'); q.addColorStop(1, 'rgba(0,0,0,.28)'); disc(g, 0, 0, r * 0.94, q); disc(g, 0, 0, r * 0.34, '#f6efe0'); g.restore();
}
export const meridian = (g, x, y, r, fg, star = fg) => { g.save(); g.translate(x, y); g.strokeStyle = fg; g.lineWidth = r * 0.075; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); for (const k of [0.36, 0.72]) { g.beginPath(); g.ellipse(0, 0, r * k, r, 0, -Math.PI / 2, Math.PI / 2); g.stroke(); } g.beginPath(); g.moveTo(-r, 0); g.lineTo(r, 0); g.stroke(); g.fillStyle = star; g.translate(r * 0.72, -r * 0.72); g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, q = i % 2 ? r * 0.1 : r * 0.42; g.lineTo(Math.sin(a) * q, -Math.cos(a) * q); } g.fill(); g.restore(); };
export const north = (g, x, y, r, col, label = 'N') => { g.save(); g.translate(x, y); g.fillStyle = col; g.beginPath(); g.moveTo(0, -r); g.lineTo(r * 0.36, r * 0.7); g.lineTo(0, r * 0.42); g.closePath(); g.fill(); g.strokeStyle = col; g.lineWidth = r * 0.06; g.beginPath(); g.moveTo(0, -r); g.lineTo(-r * 0.36, r * 0.7); g.lineTo(0, r * 0.42); g.closePath(); g.stroke(); text(g, label, 0, -r * 1.2, r * 0.75, col, { a: 'center' }); g.restore(); };
// scale bar: k = units per metre
export const scaleBar = (g, x, y, k, step, n, col, unit = 'm') => { for (let i = 0; i < n; i++) { g.fillStyle = col; g.globalAlpha = i % 2 ? 0.25 : 1; g.fillRect(x + i * step * k, y, step * k, 3.4); g.globalAlpha = 1; } g.strokeStyle = col; g.lineWidth = 0.7; g.strokeRect(x, y, n * step * k, 3.4); for (const i of [0, n]) text(g, i ? `${i * step} ${unit}` : '0', x + i * step * k, y - 4, 9, col, { a: 'center' }); };

// a place that has been seen
export const tick = (g, x, y, r, col, w = r * 0.3) => { g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; line(g, [[x - r * 0.6, y], [x - r * 0.12, y + r * 0.5], [x + r * 0.75, y - r * 0.65]], col, w); g.restore(); };
export const far = (d) => (d >= 995 ? (d / 1000).toFixed(1) + ' km' : (d > 200 ? Math.round(d / 10) * 10 : d > 50 ? Math.round(d / 5) * 5 : Math.max(1, Math.round(d))) + ' m');
