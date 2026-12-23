// The coastline of the spaceport set as numbers, so that the country drawn from the air (region.js) has the same coast in the same place. The same sums as coast() in tools/bl/earth_ground.py.
// shoreMap(): a small texture over the set's own map (x -1500..380 m, north 520..-620 m), red = metres inland from the water's edge, in km.
import * as THREE from 'three';
const X0 = -1500, X1 = 380, Y0 = -620, Y1 = 520, W = 376, H = 228;
const hash = (ix, iy, s) => { let n = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + s * 974711) >>> 0; n = Math.imul(n ^ (n >>> 13), 1274126177) >>> 0; return ((n ^ (n >>> 16)) & 0xffff) / 65535; };
const vn = (x, y, s) => { const ix = Math.floor(x), iy = Math.floor(y), q = (f) => f * f * f * (f * (f * 6 - 15) + 10), fx = q(x - ix), fy = q(y - iy); return (hash(ix, iy, s) * (1 - fx) + hash(ix + 1, iy, s) * fx) * (1 - fy) + (hash(ix, iy + 1, s) * (1 - fx) + hash(ix + 1, iy + 1, s) * fx) * fy; };
const fbm = (x, y, s, o) => { let a = 1, t = 0, r = 0; for (let i = 0; i < o; i++) { r += a * vn(x, y, s + i * 17); t += a; a *= 0.5; [x, y] = [x * 1.72 + y * 1.03 + 5.1, y * 1.72 - x * 1.03 + 9.7]; } return r / t; };
const coast = (x, y) => { const n = (fbm(x / 210, y / 210, 3, 5) - 0.5) * 150 + (fbm(x / 46, y / 46, 9, 3) - 0.5) * 16; return Math.min(232 - x + n * 0.55, 338 - y + n * 0.5, y + 545 + n * 1.2); };
export const WATERLINE = 39; // the set's beach goes under the water (2.6 m below the pavement) this far outside the painted line
export function shoreMap() {
  const d = new Float32Array(W * H); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) d[j * W + i] = (coast(X0 + (i + 0.5) / W * (X1 - X0), Y0 + (j + 0.5) / H * (Y1 - Y0)) + WATERLINE) / 1000;
  const h = new Uint16Array(d.length); for (let i = 0; i < h.length; i++) h[i] = THREE.DataUtils.toHalfFloat(d[i]);
  const t = new THREE.DataTexture(h, W, H, THREE.RedFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true; return t;
}
