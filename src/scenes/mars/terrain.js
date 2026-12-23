// Mars ground. 1601 x 1601 heights at 1 m, a 16 km far map, a 32 m tiling relief (ripples, hummocks) that is real geometry near the eye.
// Drawn as a CDLOD quadtree: one instanced 32 x 32 patch, vertices slide onto the next coarser grid before a level changes, so there are no cracks or pops.
import * as THREE from 'three';
import { basePatch } from '../../core/shading.js';
import { GROUND_PARS, GROUND_MAIN } from './ground.js';
import { shapeGround } from './trails_ground.js';

const HALF = 800, N = 1601, FN = 1024, FS = 16, DN = 1024, DT = 32, GR = 32, LEAF = 1, LEVELS = 15, RHO = 3.75;
async function unpack(url, n, [lo, hi]) {
  const r = await fetch(url), s = r.body.pipeThrough(new DecompressionStream('gzip')), b = new Uint8Array(await new Response(s).arrayBuffer()), M = n * n, o = new Float32Array(M), k = (hi - lo) / 65535;
  for (let y = 0; y < n; y++) { let a = 0; for (let x = 0, i = y * n; x < n; x++, i++) { a = (a + b[i] + (b[i + M] << 8)) & 65535; o[i] = lo + a * k; } } return o;
}
async function pixels(url, w = 0) { const im = await createImageBitmap(await (await fetch(url)).blob(), { colorSpaceConversion: 'none' }), c = document.createElement('canvas'); const k = w ? w / im.width : 1; c.width = im.width * k; c.height = im.height * k; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, c.width, c.height); return g.getImageData(0, 0, c.width, c.height); }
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
export async function createTerrain(ctx, progress) {
  const U = (f) => ctx.assetURL('sets/' + f), meta = await (await fetch(U('mars_meta.json'))).json();
  const [H, HF, rip, hum, s1, s2, dn, lc, ld, lz, lh, le, s3, dhz, nz] = await Promise.all([unpack(U('mars_height.bin'), N, meta.near), unpack(U('mars_far.bin'), FN, meta.far), unpack(U('mars_det0.bin'), DN, meta.detail[0]), unpack(U('mars_det1.bin'), DN, meta.detail[1]), pixels(U('mars_s1.webp')), pixels(U('mars_s2.webp')), pixels(U('mars_dens.webp')), pixels(U('mars_layers_c.webp')), ...['x', 'z', 'h'].map((k) => pixels(U(`mars_layers_${k}.webp`))), pixels(U('mars_layers_e.webp'), 1024), pixels(U('mars_s3.webp')), pixels(U('mars_dhor.webp')), pixels(U('mars_noise.webp'))]);
  shapeGround(H, N, s2); // crests, a bowl and a climb that are good to drive
  progress?.(); const clods = addClods(hum), hl = new Float32Array(hum.length); for (let i = 0; i < hl.length; i++) hl[i] = hum[i] - clods[i] * 0.72; // the light sees the clods softened: their fine shape is in the layers
  for (let i = 0, n = lc.data.length; i < n; i += 4) { lc.data[i + 3] = le.data[i]; ld.data[i + 1] = lz.data[i]; ld.data[i + 2] = lh.data[i]; ld.data[i + 3] = le.data[i + 1]; } // height and open sky ride in the alpha channels
  const dh = new Uint16Array(DN * DN * 4), ds = new Uint16Array(DN * DN * 4), st = DT / DN; for (let y = 0; y < DN; y++) for (let x = 0; x < DN; x++) { const i = y * DN + x, xa = y * DN + ((x + DN - 1) & 1023), xb = y * DN + ((x + 1) & 1023), ya = ((y + DN - 1) & 1023) * DN + x, yb = ((y + 1) & 1023) * DN + x; dh[i * 4] = half(rip[i]); dh[i * 4 + 1] = half(hum[i]); const hq = ((y >> 1) * 512 + (x >> 1)) * 4; dh[i * 4 + 2] = half(dhz.data[hq] / 510); dh[i * 4 + 3] = half(dhz.data[hq + 1] / 510); // ba: horizon towards the sun
     ds[i * 4] = half((rip[xb] - rip[xa]) / (2 * st)); ds[i * 4 + 1] = half((rip[yb] - rip[ya]) / (2 * st)); ds[i * 4 + 2] = half((hl[xb] - hl[xa]) / (2 * st)); ds[i * 4 + 3] = half((hl[yb] - hl[ya]) / (2 * st)); }
  const arr = (im, srgb) => { const t = new THREE.DataArrayTexture(new Uint8Array(im.data.buffer), 1024, 1024, im.height / 1024); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  const mask = (im) => tex(new Uint8Array(im.data.buffer), im.width, im.height, THREE.RGBAFormat, THREE.UnsignedByteType);
  const tS1 = mask(s1), tS2 = mask(s2), tLC = arr(lc, true), tLD = arr(ld), tG = mask(nz); tG.wrapS = tG.wrapT = THREE.RepeatWrapping;
  const uniforms = { tH: { value: tex(H, N, N, THREE.RedFormat, THREE.FloatType, false, true) }, tHF: { value: tex(HF, FN, FN, THREE.RedFormat, THREE.FloatType, false, true) }, tDH: { value: tex(dh, DN, DN, THREE.RGBAFormat, THREE.HalfFloatType, true) }, tS1v: { value: tS1 }, tS2v: { value: tS2 }, tS2: { value: tS2 }, tS3: { value: mask(s3) }, uEye: { value: new THREE.Vector3() }, uDetAmp: { value: 1 },
    tSlope: { value: slopeTex(H, N, 1) }, tSlopeF: { value: slopeTex(HF, FN, FS) }, tDet: { value: tex(ds, DN, DN, THREE.RGBAFormat, THREE.HalfFloatType, true) }, tLC: { value: tLC }, tLD: { value: tLD }, tG, uSunEl: { value: 0.3 }, uTime2: { value: 0 }, uWind: { value: 1 } };

  // ---- height queries, identical to the vertex shader at full detail
  const bil = (a, n, x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, k = j * n + i; return (a[k] * (1 - f) + a[k + 1] * f) * (1 - g) + (a[k + n] * (1 - f) + a[k + n + 1] * f) * g; };
  const wrapB = (a, x, y) => { x = (x / DT) * DN - 0.5; y = (y / DT) * DN - 0.5; const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, i0 = i & 1023, i1 = (i + 1) & 1023, j0 = (j & 1023) * DN, j1 = ((j + 1) & 1023) * DN; return (a[j0 + i0] * (1 - f) + a[j0 + i1] * f) * (1 - g) + (a[j1 + i0] * (1 - f) + a[j1 + i1] * f) * g; };
  const cl = (v, a, b) => Math.max(a, Math.min(b, v)), px = (im, ch, x, z) => { const X = cl(x + 800, 0, 1599.9), Y = cl(z + 800, 0, 1599.9), i = Math.floor(X), j = Math.floor(Y), f = X - i, g = Y - j, d = im.data, k = (j * im.width + i) * 4 + ch, r = im.width * 4; return ((d[k] * (1 - f) + d[k + 4] * f) * (1 - g) + (d[k + r] * (1 - f) + d[k + r + 4] * f) * g) / 255; };
  const base = (x, z) => { const e = Math.max(Math.abs(x), Math.abs(z)), k = THREE.MathUtils.smoothstep(e, 770, 799), a = k < 1 ? bil(H, N, cl(x + 800, 0, 1599.99), cl(z + 800, 0, 1599.99)) : 0; return k <= 0 ? a : a * (1 - k) + k * bil(HF, FN, cl(x / 16 + 511.5, 0, 1022.9), cl(z / 16 + 511.5, 0, 1022.9)); };
  const heightAt = (x, z) => base(x, z) + wrapB(rip, x, z) * px(s1, 2, x, z) + wrapB(hum, x, z) * (1 - 0.7 * px(s2, 0, x, z)) * (1 - 0.88 * px(s1, 2, x, z));
  const T = { meta, uniforms, heightAt, base, mask: { rock: (x, z) => px(s1, 0, x, z), gravel: (x, z) => px(s1, 1, x, z), ripple: (x, z) => px(s1, 2, x, z), road: (x, z) => px(s2, 0, x, z) },
    density: (x, z) => { const i = cl(Math.round((x + 800) / 2), 0, 800), j = cl(Math.round((z + 800) / 2), 0, 800); return dn.data[(j * dn.width + i) * 4] / 255; },
    normalAt(x, z, out = new THREE.Vector3(), r = 0.25) { return out.set(heightAt(x - r, z) - heightAt(x + r, z), 2 * r, heightAt(x, z - r) - heightAt(x, z + r)).normalize(); } };

  // ---- quadtree
  const B = 100, mm = new Float32Array(B * B * 2); for (let j = 0; j < B; j++) for (let i = 0; i < B; i++) { let a = 1e9, b = -1e9; for (let y = j * 16; y <= j * 16 + 16; y += 2) for (let x = i * 16; x <= i * 16 + 16; x += 2) { const v = H[y * N + x]; if (v < a) a = v; if (v > b) b = v; } mm[(j * B + i) * 2] = a; mm[(j * B + i) * 2 + 1] = b; }
  const range = Array.from({ length: LEVELS }, (_, i) => LEAF * 2 ** i * RHO), g = new THREE.InstancedBufferGeometry(), pos = [], idx = []; for (let j = 0; j <= GR; j++) for (let i = 0; i <= GR; i++) pos.push(i, 0, j); for (let j = 0; j < GR; j++) for (let i = 0; i < GR; i++) { const a = j * (GR + 1) + i, b = a + 1, c = a + GR + 1, d = c + 1; (i + j) & 1 ? idx.push(a, c, b, b, c, d) : idx.push(a, c, d, a, d, b); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const MAXN = 1400, nodes = new THREE.InstancedBufferAttribute(new Float32Array(MAXN * 3), 3).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aNode', nodes); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const mat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  mat.onBeforeCompile = function (s, r) { basePatch.call(this, s, r); Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aNode; varying vec3 vWp;' + TERRAIN_VERT).replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0., 1., 0.);').replace('#include <begin_vertex>', `
      float cs = aNode.z / ${GR}.; vec2 gi = position.xz, pw = aNode.xy + gi * cs; float R = aNode.z * ${RHO.toFixed(2)}, k = clamp((distance(pw, uEye.xz) / R - .80) / .17, 0., 1.); pw -= fract(gi * .5) * 2. * cs * k;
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
