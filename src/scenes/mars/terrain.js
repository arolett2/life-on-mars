// Mars ground. 1601 x 1601 heights at 1 m, a 16 km far map, a 32 m tiling relief (ripples, hummocks) that is real geometry near the eye.
// Drawn as a CDLOD quadtree: one instanced 32 x 32 patch, vertices slide onto the next coarser grid before a level changes, so there are no cracks or pops.
// The slide starts at .885 of the range: a finer patch can reach to 1.75 / 2 = .877 of its coarser neighbour's range, and up to there the edges must agree (at .80 there were pinholes).
import * as THREE from 'three';
import { basePatch } from '../../core/shading.js';
import { GROUND_PARS, GROUND_MAIN, MATTE } from './ground.js';
import { shapeGround } from './trails_ground.js';

const HALF = 800, N = 1601, FN = 1024, FS = 16, DN = 1024, DT = 32, GR = 32, LEAF = 1, LEVELS = 15, RHO = 3.75;
async function unpack(url, n, [lo, hi]) {
  const r = await fetch(url), s = r.body.pipeThrough(new DecompressionStream('gzip')), b = new Uint8Array(await new Response(s).arrayBuffer()), M = n * n, o = new Float32Array(M), k = (hi - lo) / 65535;
  const v = new Uint16Array(M); // see tools/bl/mars_repack.py: byte 0 is a mark, then low bytes, then high bytes
  for (let y = 0; y < n; y++) { let row = 0; for (let x = 0, i = y * n; x < n; x++, i++) { const z = b[i + 1] | (b[i + 1 + M] << 8); row = (row + (z & 1 ? 65535 - (z >> 1) : z >> 1)) & 65535; v[i] = row + (y ? v[i - n] : 0); o[i] = lo + v[i] * k; } } return o;
}
async function pixels(url, w = 0) { const im = await createImageBitmap(await (await fetch(url)).blob(), { colorSpaceConversion: 'none' }), c = document.createElement('canvas'); const k = w ? w / im.width : 1; c.width = im.width * k; c.height = im.height * k; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, c.width, c.height); return g.getImageData(0, 0, c.width, c.height); }
const gunzip = async (url) => new Response((await fetch(url)).body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
// The layers come as heights (tools/bl/mars_layers.py): a coarse part of 16 bits and a fine part as signed roots. Their slopes are taken here. Returns the height range of each layer in metres.
const soften = (z) => { const M = 1024, r = new Float32Array(M), f = new Float32Array(M); for (let y = 0; y < M; y++) { const o = y * M; for (let x = 0; x < M; x++) r[x] = z[o + x]; for (let x = 0; x < M; x++) z[o + x] = r[x] * 0.5 + (r[(x + 1) & 1023] + r[(x + 1023) & 1023]) * 0.25; }
  const pr = z.slice((M - 1) * M), cu = new Float32Array(M); f.set(z.subarray(0, M)); for (let y = 0; y < M; y++) { const o = y * M, n = y === M - 1 ? null : o + M; for (let x = 0; x < M; x++) { cu[x] = z[o + x]; z[o + x] = cu[x] * 0.5 + (pr[x] + (n === null ? f[x] : z[n + x])) * 0.25; } pr.set(cu); } return z; };
function layerSlopes(C, D, buf, lh, le, gr) { soften(gr = gr.slice()); // gr: grains of sand, laid over every layer. They hide the squares of the picture compression, which show as a weave
  const M = 1024, Q = 256, hl = new Uint32Array(buf, 0, 1)[0], R = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))), L = R.length, b = new Uint8Array(buf, 4 + hl), n = L * Q * Q, lo = new Uint16Array(n), z = new Float32Array(M * M), out = []; for (let i = 0, a = 0; i < n; i++) { a = (a + b[i] + (b[i + n] << 8)) & 65535; lo[i] = a; }
  for (let l = 0; l < L; l++) { const [a, e, s, px] = R[l], k = (e - a) / 65535, o = l * Q * Q, w = l * M * M; let mn = 1e9, mx = -1e9;
    for (let y = 0, i = 0; y < M; y++) { const fy = (y + 0.5) / 4 - 0.5, y0 = Math.floor(fy), ty = fy - y0, r0 = o + (y0 & 255) * Q, r1 = o + ((y0 + 1) & 255) * Q; for (let x = 0; x < M; x++, i++) { const fx = (x + 0.5) / 4 - 0.5, x0 = Math.floor(fx), tx = fx - x0, c0 = x0 & 255, c1 = (x0 + 1) & 255, d = D[(w + i) * 4] / 127.5 - 1, v = (l === 2 || l === 5 || l > 7 ? 0 : Math.min(gr[i], 2.4) * px * 0.17) + a + k * ((lo[r0 + c0] * (1 - tx) + lo[r0 + c1] * tx) * (1 - ty) + (lo[r1 + c0] * (1 - tx) + lo[r1 + c1] * tx) * ty) + s * d * Math.abs(d); z[i] = v; if (v < mn) mn = v; if (v > mx) mx = v; } }
    if (l !== 2 && l !== 5) soften(z); // detail as fine as the texels themselves shows their grid as a weave when it is seen one to one
    const q = 1 / (2 * px), h = 255 / (mx - mn); out.push([mx - mn, -mn / (mx - mn)]);
    for (let y = 0, i = 0; y < M; y++) { const u = ((y + M - 1) & 1023) * M, d = ((y + 1) & 1023) * M, c = y * M; for (let x = 0; x < M; x++, i++) { const gx = (z[c + ((x + 1) & 1023)] - z[c + ((x + M - 1) & 1023)]) * q, gz = (z[d + x] - z[u + x]) * q, g = 127.5 / Math.sqrt(gx * gx + gz * gz + 1), j = (w + i) * 4; C[j + 3] = (z[i] - mn) * h; const t = l === 2 || l === 5 || l > 7 ? 1 : 0.88 + Math.min(gr[i], 2.4) * 0.08; C[j] = Math.min(255, C[j] * t); C[j + 1] = Math.min(255, C[j + 1] * t); C[j + 2] = Math.min(255, C[j + 2] * t); D[j] = 127.5 + gx * g; D[j + 1] = 127.5 + gz * g; D[j + 2] = lh[j]; D[j + 3] = le[j]; } } }
  return out;
}
// One more layer, made here: the single grains of sand that a kneeling eye sees. 0.30 m wide, grains of 0.4 to 3 mm lying on one another, each with a colour of its own.
function grains(C, D, l) {
  const M = 1024, h = new Float32Array(M * M), t = new Uint8Array(M * M), w = l * M * M; let seed = 4711; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647, TINT = [[122, 101, 86], [136, 112, 95], [112, 90, 75], [146, 121, 103], [96, 78, 67], [128, 98, 76], [60, 52, 48], [168, 146, 128]];
  for (let k = 0; k < 150000; k++) { const u = R(), r = 1.3 + 0.9 * R() + (u > 0.93 ? 2.2 * R() : 0) + (u > 0.994 ? 5 * R() : 0), cx = Math.floor(R() * M), cy = Math.floor(R() * M), sq = 0.65 + 0.35 * R(), a = R() * 3.1416, co = Math.cos(a), si = Math.sin(a), q = Math.ceil(r), up = R() * 1.1, v = R(), c = v < 0.09 ? 6 : v < 0.12 ? 7 : Math.floor(R() * 6), sx = (R() - 0.5) * 0.5, sy = (R() - 0.5) * 0.5;
    for (let y = -q; y <= q; y++) for (let x = -q; x <= q; x++) { const m = (x * co + y * si) / r, n = (y * co - x * si) / (r * sq), d = m * m + n * n; if (d >= 1) continue; const i = ((cy + y) & 1023) * M + ((cx + x) & 1023), z = up + r * 0.75 * Math.sqrt(1 - d) * (1 + sx * m + sy * n); if (z > h[i]) { h[i] = z; t[i] = c; } } }
  for (let y = 0, i = 0; y < M; y++) { const u = ((y + 1023) & 1023) * M, d = ((y + 1) & 1023) * M, o = y * M; for (let x = 0; x < M; x++, i++) { const gx = (h[o + ((x + 1) & 1023)] - h[o + ((x + 1023) & 1023)]) * 0.5, gy = (h[d + x] - h[u + x]) * 0.5, g = 127.5 / Math.sqrt(gx * gx + gy * gy + 1), j = (w + i) * 4, k = Math.min(1, 0.52 + h[i] * 0.17), T = TINT[t[i]]; C[j] = T[0] * k; C[j + 1] = T[1] * k; C[j + 2] = T[2] * k; C[j + 3] = Math.min(255, h[i] * 40); D[j] = 127.5 + gx * g; D[j + 1] = 127.5 + gy * g; D[j + 2] = 0; D[j + 3] = Math.min(255, 110 + h[i] * 55); } } return h;
}
const half = THREE.DataUtils.toHalfFloat;
function slopeTex(h, n, step, wrap) { // rg = dh/dx, dh/dz
  const a = new Uint16Array(n * n * 2); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const xa = wrap ? (x + n - 1) % n : Math.max(x - 1, 0), xb = wrap ? (x + 1) % n : Math.min(x + 1, n - 1), ya = wrap ? (y + n - 1) % n : Math.max(y - 1, 0), yb = wrap ? (y + 1) % n : Math.min(y + 1, n - 1); a[(y * n + x) * 2] = half((h[y * n + xb] - h[y * n + xa]) / (2 * step)); a[(y * n + x) * 2 + 1] = half((h[yb * n + x] - h[ya * n + x]) / (2 * step)); }
  return tex(a, n, n, THREE.RGFormat, THREE.HalfFloatType, wrap);
}
function tex(a, w, h, f, t, wrap, near) { const x = new THREE.DataTexture(a, w, h, f, t); x.magFilter = near ? THREE.NearestFilter : THREE.LinearFilter; x.minFilter = near ? THREE.NearestFilter : THREE.LinearMipmapLinearFilter; x.generateMipmaps = !near; x.wrapS = x.wrapT = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; x.anisotropy = near ? 1 : 8; x.needsUpdate = true; return x; }

// Crumbled crust: loose clods 4 to 12 cm wide pressed into one another, added to the hummock relief so that feet, wheels, stones and light all agree on it.
function addClods(hum) {
  let seed = 9173; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647, px = DT / DN, f = new Float32Array(DN * DN);
  for (let k = 0; k < 52000; k++) {
    const u = R(), r = (0.035 + 0.085 * u * u * u) / px, a = 0.06 + 0.07 * R(), cx = R() * DN, cy = R() * DN, sq = 0.65 + 0.35 * R(), t = R() * 3.1416, c = Math.cos(t), s = Math.sin(t), q = Math.ceil(r);
    for (let y = -q; y <= q; y++) for (let x = -q; x <= q; x++) {
      const dx = Math.floor(cx) + x - cx, dy = Math.floor(cy) + y - cy, m = (dx * c + dy * s) / r, n = (dy * c - dx * s) / (r * sq), d = m * m + n * n; if (d >= 1) continue;
      const i = ((Math.floor(cy) + y) & 1023) * DN + ((Math.floor(cx) + x) & 1023), h = a * r * px * Math.min(1, (1 - d) * 1.7); if (h > f[i]) f[i] = h;
    }
  }
  for (let i = 0; i < f.length; i++) { f[i] -= 0.004; hum[i] += f[i]; } return f;
}

export const TERRAIN_VERT = `
uniform sampler2D tH, tHF, tDH, tS1v, tS2v; uniform vec3 uEye; uniform float uDetAmp;
float hNear(vec2 p){ vec2 q = clamp(p + 800., 0., 1599.99); ivec2 i = ivec2(floor(q)); vec2 f = q - vec2(i); return mix(mix(texelFetch(tH, i, 0).r, texelFetch(tH, i + ivec2(1,0), 0).r, f.x), mix(texelFetch(tH, i + ivec2(0,1), 0).r, texelFetch(tH, i + ivec2(1,1), 0).r, f.x), f.y); }
float hFar(vec2 p){ vec2 q = clamp(p / 16. + 511.5, 0., 1022.99); ivec2 i = ivec2(floor(q)); vec2 f = q - vec2(i); return mix(mix(texelFetch(tHF, i, 0).r, texelFetch(tHF, i + ivec2(1,0), 0).r, f.x), mix(texelFetch(tHF, i + ivec2(0,1), 0).r, texelFetch(tHF, i + ivec2(1,1), 0).r, f.x), f.y); }
float hBase(vec2 p){ float e = max(abs(p.x), abs(p.y)); float k = smoothstep(770., 799., e); return k <= 0. ? hNear(p) : k >= 1. ? hFar(p) : mix(hNear(p), hFar(p), k); }
float hDet(vec2 p){ vec2 uv = (p + 800.5) / 1601.; vec2 d = textureLod(tDH, p / 32., 0.).rg; return d.r * textureLod(tS1v, uv, 0.).b + d.g * (1. - .7 * textureLod(tS2v, uv, 0.).r) * (1. - .88 * textureLod(tS1v, uv, 0.).b); }
`;
// The plain beyond the drawn map was as flat as a table and ended in a ruled line. It gets what a flood plain has: long low rises, higher the farther out, that lie before and behind one another. The hills keep their shape
function swells(HF) {
  const at = (i, j, s) => { let h = Math.imul(i + s * 131, 374761393) + Math.imul(j - s * 57, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }, ease = (t) => t * t * (3 - 2 * t), sm = (a, b, v) => ease(Math.max(0, Math.min(1, (v - a) / (b - a))));
  const noise = (x, z, s) => { const i = Math.floor(x), j = Math.floor(z), f = ease(x - i), g = ease(z - j); return (at(i, j, s) * (1 - f) + at(i + 1, j, s) * f) * (1 - g) + (at(i, j + 1, s) * (1 - f) + at(i + 1, j + 1, s) * f) * g; }, add = new Float32Array(HF.length);
  for (let j = 1; j < FN - 1; j++) for (let i = 1; i < FN - 1; i++) { const x = (i - 511.5) * FS, z = (j - 511.5) * FS, e = Math.max(Math.abs(x), Math.abs(z)); if (e < 830 || e > 4600) continue; const k = j * FN + i, sl = Math.hypot(HF[k + 1] - HF[k - 1], HF[k + FN] - HF[k - FN]) / (2 * FS), a = sm(830, 1250, e) * (1 - sm(3400, 4600, e)) * (1 - sm(0.05, 0.16, sl)); if (a <= 0) continue;
    const r = noise(x / 390 + z / 1500, z / 390, 1), q = noise(x / 150, z / 150 + x / 700, 2), v = noise(x / 62, z / 62, 3); add[k] = a * (Math.max(0, r - 0.34) * 17 + (q - 0.5) * 4.2 * (0.4 + r) + (v - 0.5) * 1.5 - 1.2); }
  for (let k = 0; k < HF.length; k++) HF[k] += add[k];
}
export async function createTerrain(ctx, progress) {
  const U = (f) => ctx.assetURL('sets/' + f), meta = await (await fetch(U('mars_meta.json'))).json();
  const [H, HF, rip, hum, s1, s2, dn, lc, ld, ll, lh, le, s3, dhz, nz] = await Promise.all([unpack(U('mars_height.bin'), N, meta.near), unpack(U('mars_far.bin'), FN, meta.far), unpack(U('mars_det0.bin'), DN, meta.detail[0]), unpack(U('mars_det1.bin'), DN, meta.detail[1]), pixels(U('mars_s1.webp')), pixels(U('mars_s2.webp')), pixels(U('mars_dens.webp')), pixels(U('mars_layers_c.webp')), pixels(U('mars_layers_d.webp')), gunzip(U('mars_layers_l.bin')), pixels(U('mars_layers_h.webp'), 1024), pixels(U('mars_layers_e.webp'), 1024), pixels(U('mars_s3.webp')), pixels(U('mars_dhor.webp')), pixels(U('mars_noise.webp'))]);
  progress?.(); const clods = addClods(hum), hl = new Float32Array(hum.length); for (let i = 0; i < hl.length; i++) hl[i] = hum[i] - clods[i] * 0.72; // the light sees the clods softened: their fine shape is in the layers
  for (const im of [lc, ld]) { im.n = im.height / 1024; const a = new Uint8Array((im.n + 1) * 4194304); a.set(im.data); im.a = a; } const relief = layerSlopes(lc.a, ld.a, ll, lh.data, le.data, grains(lc.a, ld.a, lc.n));
  swells(HF); shapeGround(H, N, s2); // crests, a bowl and a climb that are good to drive
  const dh = new Uint16Array(DN * DN * 4), ds = new Uint16Array(DN * DN * 4), st = DT / DN; for (let y = 0; y < DN; y++) for (let x = 0; x < DN; x++) { const i = y * DN + x, xa = y * DN + ((x + DN - 1) & 1023), xb = y * DN + ((x + 1) & 1023), ya = ((y + DN - 1) & 1023) * DN + x, yb = ((y + 1) & 1023) * DN + x; dh[i * 4] = half(rip[i]); dh[i * 4 + 1] = half(hum[i]); const hq = ((y >> 1) * 512 + (x >> 1)) * 4; dh[i * 4 + 2] = half(dhz.data[hq] / 510); dh[i * 4 + 3] = half(dhz.data[hq + 1] / 510); // ba: horizon towards the sun
     ds[i * 4] = half((rip[xb] - rip[xa]) / (2 * st)); ds[i * 4 + 1] = half((rip[yb] - rip[ya]) / (2 * st)); ds[i * 4 + 2] = half((hl[xb] - hl[xa]) / (2 * st)); ds[i * 4 + 3] = half((hl[yb] - hl[ya]) / (2 * st)); }
  const arr = (im, srgb) => { const t = new THREE.DataArrayTexture(im.a, 1024, 1024, im.n + 1); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  const mask = (im) => tex(new Uint8Array(im.data.buffer), im.width, im.height, THREE.RGBAFormat, THREE.UnsignedByteType);
  const tS1 = mask(s1), tS2 = mask(s2), tLC = arr(lc, true), tLD = arr(ld), tG = mask(nz); tG.wrapS = tG.wrapT = THREE.RepeatWrapping;
  const uniforms = { tH: { value: tex(H, N, N, THREE.RedFormat, THREE.FloatType, false, true) }, tHF: { value: tex(HF, FN, FN, THREE.RedFormat, THREE.FloatType, false, true) }, tDH: { value: tex(dh, DN, DN, THREE.RGBAFormat, THREE.HalfFloatType, true) }, tS1v: { value: tS1 }, tS2v: { value: tS2 }, tS2: { value: tS2 }, tS3: { value: mask(s3) }, uEye: { value: new THREE.Vector3() }, uDetAmp: { value: 1 },
    tSlope: { value: slopeTex(H, N, 1) }, tSlopeF: { value: slopeTex(HF, FN, FS) }, tDet: { value: tex(ds, DN, DN, THREE.RGBAFormat, THREE.HalfFloatType, true) }, tLC: { value: tLC }, tLD: { value: tLD }, tG, uLR: { value: relief.map(([h, z]) => new THREE.Vector2(h, z)) }, uSunEl: { value: 0.3 }, uTime2: { value: 0 }, uWind: { value: 1 } };

  // ---- height queries, identical to the vertex shader at full detail
  const bil = (a, n, x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, k = j * n + i; return (a[k] * (1 - f) + a[k + 1] * f) * (1 - g) + (a[k + n] * (1 - f) + a[k + n + 1] * f) * g; };
  const wrapB = (a, x, y) => { x = (x / DT) * DN - 0.5; y = (y / DT) * DN - 0.5; const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, i0 = i & 1023, i1 = (i + 1) & 1023, j0 = (j & 1023) * DN, j1 = ((j + 1) & 1023) * DN; return (a[j0 + i0] * (1 - f) + a[j0 + i1] * f) * (1 - g) + (a[j1 + i0] * (1 - f) + a[j1 + i1] * f) * g; };
  const cl = (v, a, b) => Math.max(a, Math.min(b, v)), px = (im, ch, x, z) => { const X = cl(x + 800, 0, 1599.9), Y = cl(z + 800, 0, 1599.9), i = Math.floor(X), j = Math.floor(Y), f = X - i, g = Y - j, d = im.data, k = (j * im.width + i) * 4 + ch, r = im.width * 4; return ((d[k] * (1 - f) + d[k + 4] * f) * (1 - g) + (d[k + r] * (1 - f) + d[k + r + 4] * f) * g) / 255; };
  const base = (x, z) => { const e = Math.max(Math.abs(x), Math.abs(z)), k = THREE.MathUtils.smoothstep(e, 770, 799), a = k < 1 ? bil(H, N, cl(x + 800, 0, 1599.99), cl(z + 800, 0, 1599.99)) : 0; return k <= 0 ? a : a * (1 - k) + k * bil(HF, FN, cl(x / 16 + 511.5, 0, 1022.9), cl(z / 16 + 511.5, 0, 1022.9)); };
  const heightAt = (x, z) => base(x, z) + wrapB(rip, x, z) * px(s1, 2, x, z) + wrapB(hum, x, z) * (1 - 0.7 * px(s2, 0, x, z)) * (1 - 0.88 * px(s1, 2, x, z));
  // a second mesh that lies on the ground and looks like it: drifts behind stones, footprints, wheel tracks. vert sets pw (place), up (how far above the ground) and its own varyings
  const skin = (def, vert, { pull = ".06 + .006 * dl", ...o } = {}) => { const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8, ...o });
    m.onBeforeCompile = function (s, r) { basePatch.call(this, s, r); Object.assign(s.uniforms, uniforms, this.userData.uniforms); MATTE(s); s.vertexShader = `#define ${def}\n` + s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;' + TERRAIN_VERT + vert[0]).replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0., 1., 0.);').replace('#include <begin_vertex>', `vec2 pw = vec2(0.); float up = 0.; ${vert[1]} vec3 transformed = vec3(pw.x, hBase(pw) + hDet(pw) + up, pw.y); vWp = transformed;`).replace('#include <project_vertex>', `vec4 mvPosition = viewMatrix * vec4(transformed, 1.); { float dl = length(mvPosition.xyz); gl_Position = projectionMatrix * vec4(mvPosition.xyz * (1. - min(${pull}, dl * .2) / dl), 1.); } // drawn a hand nearer along the same ray: clods never poke through`).replace('#include <worldpos_vertex>', '#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0\nvec4 worldPosition = vec4(transformed, 1.);\n#endif');
      s.fragmentShader = `#define ${def}\n` + s.fragmentShader.replace('void main() {', GROUND_PARS + 'void main() {').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + GROUND_MAIN).replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= gAO; reflectedLight.indirectSpecular *= gAO * .5;'); };
    m.customProgramCacheKey = () => 'mars-skin-' + def; return m; };
  const T = { meta, uniforms, heightAt, base, skin, mask: { rock: (x, z) => px(s1, 0, x, z), gravel: (x, z) => px(s1, 1, x, z), ripple: (x, z) => px(s1, 2, x, z), road: (x, z) => px(s2, 0, x, z) },
    density: (x, z) => { const i = cl(Math.round((x + 800) / 2), 0, 800), j = cl(Math.round((z + 800) / 2), 0, 800); return dn.data[(j * dn.width + i) * 4] / 255; },
    rubble: (x, z) => { const w = s3.width, i = cl(Math.round((x + 800) / 1601 * w), 0, w - 1), j = cl(Math.round((z + 800) / 1601 * w), 0, w - 1); return s3.data[(j * w + i) * 4] / 255; },   // broken rock under the cliffs
    normalAt(x, z, out = new THREE.Vector3(), r = 0.25) { return out.set(heightAt(x - r, z) - heightAt(x + r, z), 2 * r, heightAt(x, z - r) - heightAt(x, z + r)).normalize(); } };

  // ---- quadtree
  const B = 100, mm = new Float32Array(B * B * 2); for (let j = 0; j < B; j++) for (let i = 0; i < B; i++) { let a = 1e9, b = -1e9; for (let y = j * 16; y <= j * 16 + 16; y += 2) for (let x = i * 16; x <= i * 16 + 16; x += 2) { const v = H[y * N + x]; if (v < a) a = v; if (v > b) b = v; } mm[(j * B + i) * 2] = a; mm[(j * B + i) * 2 + 1] = b; }
  const range = Array.from({ length: LEVELS }, (_, i) => LEAF * 2 ** i * RHO), g = new THREE.InstancedBufferGeometry(), pos = [], idx = []; for (let j = 0; j <= GR; j++) for (let i = 0; i <= GR; i++) pos.push(i, 0, j); for (let j = 0; j < GR; j++) for (let i = 0; i < GR; i++) { const a = j * (GR + 1) + i, b = a + 1, c = a + GR + 1, d = c + 1; (i + j) & 1 ? idx.push(a, c, b, b, c, d) : idx.push(a, c, d, a, d, b); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const MAXN = 1400, nodes = new THREE.InstancedBufferAttribute(new Float32Array(MAXN * 3), 3).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aNode', nodes); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const mat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  mat.onBeforeCompile = function (s, r) { basePatch.call(this, s, r); Object.assign(s.uniforms, uniforms); MATTE(s);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aNode; varying vec3 vWp;' + TERRAIN_VERT).replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0., 1., 0.);').replace('#include <begin_vertex>', `
      float cs = aNode.z / ${GR}.; vec2 gi = position.xz, pw = aNode.xy + gi * cs; float R = aNode.z * ${RHO.toFixed(2)}, k = clamp((distance(pw, uEye.xz) / R - .885) / .10, 0., 1.); pw -= fract(gi * .5) * 2. * cs * k;
      float dd = distance(pw, uEye.xz), y = hBase(pw); if (dd < 90.) y += hDet(pw) * (1. - smoothstep(45., 85., dd)); vec3 transformed = vec3(pw.x, y, pw.y); vWp = transformed;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n').replace('void main() {', GROUND_PARS + 'void main() {').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + GROUND_MAIN).replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= gAO; reflectedLight.indirectSpecular *= gAO * .5;'); };
  mat.customProgramCacheKey = () => 'mars-terrain'; const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.name = 'terrain'; T.mesh = mesh;
  const fr = new THREE.Frustum(), box = new THREE.Box3(), pm = new THREE.Matrix4(); let n = 0;
  const rec = (x, z, s, lv, ex, ez) => { let lo = -40, hi = 1700; if (s <= 512 && Math.abs(x + s / 2) < 700 && Math.abs(z + s / 2) < 700) { lo = 1e9; hi = -1e9; const a = cl(Math.floor((x + 800) / 16), 0, 99), b = cl(Math.ceil((x + s + 800) / 16) - 1, 0, 99), c = cl(Math.floor((z + 800) / 16), 0, 99), d = cl(Math.ceil((z + s + 800) / 16) - 1, 0, 99); for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) { lo = Math.min(lo, mm[(j * B + i) * 2]); hi = Math.max(hi, mm[(j * B + i) * 2 + 1]); } lo -= 0.5; hi += 0.5; }
    box.min.set(x, lo, z); box.max.set(x + s, hi, z + s); if (!fr.intersectsBox(box)) return;
    const qx = cl(ex, x, x + s) - ex, qz = cl(ez, z, z + s) - ez; if (lv > 0 && qx * qx + qz * qz < range[lv - 1] ** 2) { const h = s / 2; rec(x, z, h, lv - 1, ex, ez); rec(x + h, z, h, lv - 1, ex, ez); rec(x, z + h, h, lv - 1, ex, ez); rec(x + h, z + h, h, lv - 1, ex, ez); } else if (n < MAXN) nodes.setXYZ(n++, x, z, s); };
  T.update = (cam, t) => { uniforms.uEye.value.setFromMatrixPosition(cam.matrixWorld); uniforms.uTime2.value = t; pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); fr.setFromProjectionMatrix(pm); n = 0; const S = LEAF * 2 ** (LEVELS - 1) , e = uniforms.uEye.value; rec(-S / 2, -S / 2, S, LEVELS - 1, e.x, e.z); g.instanceCount = n; nodes.clearUpdateRanges(); nodes.addUpdateRange(0, n * 3); nodes.needsUpdate = true; T.nodes = n; };
  T.dispose = () => { Object.values(uniforms).forEach((u) => { u.value?.dispose?.(); }); g.dispose(); mat.dispose(); };
  return T;
}
