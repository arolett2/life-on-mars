// node tools/maps.mjs [scene,..] [--raw <folder>]: draws the map pictures (assets/maps/*.webp) from the scenes themselves. Run it again after moving walls or buildings.
// Every plan is a real cut: a camera straight above looks at everything below the cut height. Solid things that are cut open show their inside faces and become walls,
// steps in height become lines, height above the floor becomes a tone. The result is two grey pictures side by side: ink (walls and lines) | tone. src/core/map.js prints them in the style of each place.
import fs from 'node:fs'; import path from 'node:path'; import { open, args, ROOT } from './browser.mjs';
const a = args(), OUT = path.join(ROOT, 'assets/maps'); fs.mkdirSync(OUT, { recursive: true });
// rect: x0, z0, x1, z1 in the scene's own metres; ppm: pixels per metre; cut: height of the cut; floor: height the tone starts from; patches: other rooms with their own cut
export const PLANS = {
  earth: [
    { id: 'earth', rect: [-48, -210, 48, 10], ppm: 8, cut: 1.5, floor: 0, land: /^(grass|soil)/, patches: [[-6.5, -196.5, 6.5, -183.5, 30, 28]] },
    { id: 'earth_hall', rect: [-21, -25, 33, 3], ppm: 26, cut: 1.5, floor: 0, land: /^(grass|soil)/ },
    { id: 'earth_arm', rect: [-26, -198, 6, -178], ppm: 26, cut: 79.4, floor: 78, depth: 3 },
  ],
  ship: [
    { id: 'ship_plan', rect: [-1.95, -3.0, 1.95, 7.7], ppm: 130, cut: 1.3, floor: 0, small: 0.05 },
    { id: 'ship_side', side: true, rect: [-3.0, -0.15, 7.7, 2.5], ppm: 130, cut: -0.25, floor: -1.1, small: 0.05 },
  ],
  mars: [
    { id: 'mars', rect: [-600, -440, 600, 400], ppm: 1.7, cut: 90, depth: 130, floor: 0, terrain: true },
  ],
  city: [
    { id: 'city', rect: [-37, -123, 37, 14], ppm: 15, cut: 1.5, floor: 0, patches: [[-31.6, -64, -22.2, -54, 7.6, 6.2]] },
  ],
};
const page = async ({ P, id }) => {
  const g = window.__g, T = g.ctx.THREE, e = g.engine, R = e.renderer, scene = g.inst.scene, S = 2, seen = [];
  scene.traverse((o) => { seen.push([o, o.visible]); });
  scene.traverse((o) => { const n = (o.userData.name || o.name || ''); if (!o.isMesh && !o.isPoints && !o.isSprite && !/^COL_/.test(n)) { if (o.isGroup || o.isObject3D) o.visible = true; return; }
    const m = [].concat(o.material)[0]; if (o.isPoints || o.isSprite || o.isSkinnedMesh || !m || m.visible === false || m.colorWrite === false || (m.transparent && !(P.keep && P.keep.test(m.name || ''))) || m.isShaderMaterial || o.geometry.isInstancedBufferGeometry || (P.land && P.land.test(m.name || '')) || /cloud|sky|star|sea|puff|glow/i.test(n)) o.visible = false; });
  for (const f of g.ctx.people.all?.() || []) if (f.root) f.root.visible = false;
  const mat = new T.ShaderMaterial({ side: T.DoubleSide, vertexShader: `varying vec3 vP; void main(){ vec4 p = vec4(position, 1.);
#ifdef USE_INSTANCING
 p = instanceMatrix * p;
#endif
 p = modelMatrix * p; vP = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`, fragmentShader: `varying vec3 vP; uniform float uSide; void main(){ gl_FragColor = vec4(uSide > .5 ? -vP.x : vP.y, gl_FrontFacing ? 0. : 1., 0., 1.); }`, uniforms: { uSide: { value: P.side ? 1 : 0 } } });
  const shoot = (rect, cut, ppm, depth) => { // -> Float32 height and cut flag, row 0 at the top (north)
    const [x0, z0, x1, z1] = rect, w = Math.round((x1 - x0) * ppm * S), h = Math.round((z1 - z0) * ppm * S), far = depth || 60, H = new Float32Array(w * h), B = new Uint8Array(w * h), TILE = 2048;
    for (let ty = 0; ty < h; ty += TILE) for (let tx = 0; tx < w; tx += TILE) { const tw = Math.min(TILE, w - tx), th = Math.min(TILE, h - ty), rt = new T.WebGLRenderTarget(tw, th, { type: T.FloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter });
      const k = 1 / (ppm * S), ax = x0 + tx * k, bx = ax + tw * k, az = z0 + ty * k, bz = az + th * k, cam = new T.OrthographicCamera(-(bx - ax) / 2, (bx - ax) / 2, (bz - az) / 2, -(bz - az) / 2, 0, far);
      if (P.side) { cam.position.set(cut, 2 * 0 + (z0 + z1) - (az + bz) / 2, (ax + bx) / 2); cam.up.set(0, 1, 0); cam.lookAt(cut + 1, cam.position.y, cam.position.z); } // from port, looking to starboard: bow at the left
      else { cam.position.set((ax + bx) / 2, cut, (az + bz) / 2); cam.up.set(0, 0, -1); cam.lookAt(cam.position.x, cut - 1, cam.position.z); }
      cam.updateMatrixWorld(true); const cc = new T.Color(); R.getClearColor(cc); const ca = R.getClearAlpha(), sh = R.shadowMap.autoUpdate, bg = scene.background, om = scene.overrideMaterial, fog = scene.fog, un = scene.updateMatrixWorld; scene.background = null; scene.fog = null; scene.overrideMaterial = mat; R.shadowMap.autoUpdate = false; R.setClearColor(0x000000, 0); R.setRenderTarget(rt); R.clear(); scene.updateMatrixWorld = T.Object3D.prototype.updateMatrixWorld; R.render(scene, cam); scene.updateMatrixWorld = un;
      const px = new Float32Array(tw * th * 4); R.readRenderTargetPixels(rt, 0, 0, tw, th, px); R.setRenderTarget(null); rt.dispose(); scene.background = bg; scene.fog = fog; scene.overrideMaterial = om; R.shadowMap.autoUpdate = sh; R.setClearColor(cc, ca);
      for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) { const i = ((th - 1 - y) * tw + x) * 4, j = (ty + y) * w + tx + x; if (px[i + 3] > 0) { H[j] = px[i]; B[j] = px[i + 1] > 0.5 ? 1 : 0; } else H[j] = NaN; } }
    return { w, h, H, B }; };
  const M = shoot(P.rect, P.cut, P.ppm, P.depth), { w, h, H, B } = M, floor = new Float32Array(w * h).fill(P.floor), top = new Float32Array(w * h).fill(P.cut);
  for (const [x0, z0, x1, z1, cut, fl] of P.patches || []) { const q = shoot([x0, z0, x1, z1], cut, P.ppm, cut - fl + 0.4), ox = Math.round((x0 - P.rect[0]) * P.ppm * S), oy = Math.round((z0 - P.rect[1]) * P.ppm * S); for (let y = 0; y < q.h; y++) for (let x = 0; x < q.w; x++) { const j = (oy + y) * w + ox + x, i = y * q.w + x; H[j] = q.H[i]; B[j] = q.B[i]; floor[j] = fl; top[j] = cut; } }
  const ink = new Float32Array(w * h), tone = new Float32Array(w * h), small = P.small || 0.07;
  if (P.terrain) { // ground from the height map: contours every 2 m, every fifth stronger; tone is a relief lit from the north-west
    const Te = g.inst.terrain, hh = new Float32Array(w * h), k = 1 / (P.ppm * S); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) hh[y * w + x] = Te.base(P.rect[0] + x * k, P.rect[1] + y * k);
    for (let pass = 0; pass < 3; pass++) for (const [dx, dy] of [[1, 0], [0, w]]) { const s = dx || dy, o = hh.slice(); for (let i = 3 * s; i < w * h - 3 * s; i++) hh[i] = (o[i - 3 * s] + o[i - 2 * s] + o[i - s] + o[i] + o[i + s] + o[i + 2 * s] + o[i + 3 * s]) / 7; }
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x, gx = (hh[i + 1] - hh[i - 1]) / (2 * k), gz = (hh[i + w] - hh[i - w]) / (2 * k), gm = Math.hypot(gx, gz) + 1e-4; tone[i] = Math.min(1, Math.max(0, 0.5 + (gx * 0.7 + gz * 0.7) * 0.9));
      for (const [step, wd, st] of [[2, 0.55, 0.42], [10, 0.95, 0.8]]) { const q = (hh[i] - 1) / step, d = Math.abs(q - Math.round(q)) * step / gm / k; ink[i] = Math.max(ink[i], st * Math.min(1, Math.max(0, wd * S - d + 0.5)) * Math.min(1, Math.max(0, gm * 30 - 0.25))); }
      if (!Number.isNaN(H[i]) && H[i] > Te.base(P.rect[0] + x * k, P.rect[1] + y * k) + 0.35) { const up = H[i - w], le = H[i - 1], e_ = [up, le, H[i + 1], H[i + w]].some((v) => Number.isNaN(v) || Math.abs(v - H[i]) > 1.2); ink[i] = e_ ? 1 : 0.72; } }
  } else for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; if (B[i]) { ink[i] = 1; continue; } let d = 0; const v = Number.isNaN(H[i]) ? floor[i] - 0.4 : H[i];
      for (const j of [i - 1, i + 1, i - w, i + w]) { if (B[j]) continue; const q = Number.isNaN(H[j]) ? floor[j] - 0.4 : H[j]; d = Math.max(d, v - q); } // the higher side carries the line
      if (d > small) ink[i] = Math.min(0.85, 0.34 + d * 0.8); tone[i] = Number.isNaN(H[i]) ? 0 : Math.min(1, Math.max(0, (v - floor[i] - 0.03) / Math.max(0.5, top[i] - floor[i]))) ; }
  const W = w / S | 0, HH = h / S | 0, c = document.createElement('canvas'); c.width = W * 2; c.height = HH; const x2 = c.getContext('2d'), im = x2.createImageData(W * 2, HH), Q = (v) => Math.round(Math.min(1, v) * 15) * 17;
  for (let y = 0; y < HH; y++) for (let x = 0; x < W; x++) { let s = 0, t = 0; for (let b = 0; b < S; b++) for (let q = 0; q < S; q++) { const i = (y * S + b) * w + x * S + q; s += ink[i]; t += tone[i]; } s /= S * S; t /= S * S; for (const [ox, v] of [[0, s], [W, t]]) { const i = (y * W * 2 + ox + x) * 4, z = Q(v); im.data[i] = im.data[i + 1] = im.data[i + 2] = z; im.data[i + 3] = 255; } }
  x2.putImageData(im, 0, 0); seen.forEach(([o, v]) => { o.visible = v; });
  const blob = await new Promise((r) => c.toBlob(r, 'image/webp', 1)), buf = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < buf.length; i += 32768) s += String.fromCharCode(...buf.subarray(i, i + 32768)); return { b64: btoa(s), W, H: HH, png: null };
};
const only = a._[0] ? a._[0].split(',') : Object.keys(PLANS);
for (const scene of only) { const B = await open({ w: 320, h: 180, query: `scene=${scene}&quality=low&nofilm` });
  try { await B.p.evaluate(() => window.__g.steps(0.2)); for (const P of PLANS[scene]) { const r = await B.p.evaluate(`(${page.toString()})({P:${JSON.stringify(P, (k, v) => (v instanceof RegExp ? { re: v.source } : v)).replace(/\{"re":"((?:[^"\\]|\\.)*)"\}/g, (_, s) => `/${JSON.parse(`"${s}"`)}/`)}})`); const f = path.join(OUT, P.id + '.webp'); fs.writeFileSync(f, Buffer.from(r.b64, 'base64')); console.log(P.id, r.W + ' x ' + r.H, (fs.statSync(f).size / 1024).toFixed(0) + ' KB'); } } finally { await B.close(); } }
process.exit(0);
