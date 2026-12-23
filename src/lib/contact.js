// Shade where things stand on the ground. The light maps hold the broad light, but a chair leg, a tyre or a kerb needs shade a few centimetres wide, finer than their texels,
// and outdoors there is no light map at all. So at load time the scene is looked at once from below: a picture of how high above the ground the nearest thing hangs, and one of the
// ground's own height (rugs, kerbs, foot plates). Rays from every spot of the floor through these two pictures say how much of the light above is covered.
//   const c = contactMap(engine, scene, { roots, y, min: [x, z], max: [x, z], res: metres per texel, top: how far up to look, cut: lower things count as ground })
//   low: how far below y the ground may lie (a sunken street)
//   useContact(root, c)      surfaces of the material library under `root` take it into account; call it before their first drawing
import * as THREE from 'three';
import { cloneMaterial } from '../core/shading.js';

const LAYER = 7;
export function contactMap(engine, scene, { roots, y = 0, min, max, res = 0.02, top = 0.9, cut = 0.1, strength = 1, skip = null, low = 0.02 }) {
  const r = engine.renderer, W = Math.min(4096, Math.ceil((max[0] - min[0]) / res)), H = Math.min(4096, Math.ceil((max[1] - min[1]) / res)), cx = (min[0] + max[0]) / 2, cz = (min[1] + max[1]) / 2, hx = (max[0] - min[0]) / 2, hz = (max[1] - min[1]) / 2;
  const F = { type: THREE.HalfFloatType, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }, base = new THREE.WebGLRenderTarget(W, H, { ...F, depthBuffer: true }), over = new THREE.WebGLRenderTarget(W, H, { ...F, depthBuffer: true });
  const picked = []; for (const root of roots) root.traverse((o) => { if (!o.isMesh || o.isSkinnedMesh || !o.visible || o.userData.noContact) return; for (let u = o; u; u = u.parent) if (!u.visible) return; const m = o.material; if (Array.isArray(m) || m.transparent || m.colorWrite === false || m.visible === false || /^(glass|glow|grass|shadow)/.test(m.name) || skip?.(o)) return; o.layers.enable(LAYER); picked.push(o); });
  const pars = `varying float vY; void main() { vec4 p = vec4(position, 1.);\n#ifdef USE_INSTANCING\n p = instanceMatrix * p;\n#endif\n p = modelMatrix * p; vY = p.y; gl_Position = projectionMatrix * viewMatrix * p; }`;
  const mk = (fs, side) => { const m = new THREE.ShaderMaterial({ vertexShader: pars, fragmentShader: fs, side, uniforms: { uY: { value: y }, tB: { value: base.texture }, uR: { value: new THREE.Vector2(W, H) } } }); m.onBeforeCompile = () => {}; return m; };
  const cam = new THREE.OrthographicCamera(-hx, hx, hz, -hz, 0, 1); cam.layers.set(LAYER); const keep = { a: r.shadowMap.autoUpdate, n: r.shadowMap.needsUpdate, bg: scene.background, om: scene.overrideMaterial, br: scene.onBeforeRender, ar: scene.onAfterRender, c: r.getClearColor(new THREE.Color()), al: r.getClearAlpha(), rt: r.getRenderTarget() };
  r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = false; scene.background = null; scene.onBeforeRender = scene.onAfterRender = () => {};
  const shoot = (m, rt, clear) => { scene.overrideMaterial = m; r.setRenderTarget(rt); r.setClearColor(new THREE.Color(clear, 0, 0), 1); r.clear(); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); r.render(scene, cam); };
  // the ground: seen from above, from no higher than `cut`; what passes through that plane is open on top and shows the floor below it
  cam.position.set(cx, y + cut, cz); cam.up.set(0, 0, -1); cam.lookAt(cx, y - 1, cz); cam.near = 0; cam.far = cut + 0.3; const mB = mk('varying float vY; uniform float uY; void main() { gl_FragColor = vec4(vY - uY, 0., 0., 1.); }', THREE.FrontSide); shoot(mB, base, 0);
  // what stands or hangs over it: seen from below. x is mirrored back in the matrix, so both pictures lie on top of one another
  cam.position.set(cx, y - low, cz); cam.up.set(0, 0, -1); cam.lookAt(cx, y + 1, cz); cam.left = hx; cam.right = -hx; cam.near = 0; cam.far = top + 0.03 + low; const mO = mk('varying float vY; uniform float uY; uniform sampler2D tB; uniform vec2 uR; void main() { float b = texture2D(tB, gl_FragCoord.xy / uR).r, h = vY - uY; if (h < b + .004) discard; gl_FragColor = vec4(h, 0., 0., 1.); }', THREE.DoubleSide); shoot(mO, over, 9);
  picked.forEach((o) => o.layers.disable(LAYER)); scene.overrideMaterial = keep.om; scene.background = keep.bg; scene.onBeforeRender = keep.br; scene.onAfterRender = keep.ar; r.shadowMap.autoUpdate = keep.a; r.shadowMap.needsUpdate = keep.n; r.setClearColor(keep.c, keep.al);
  const out = [0, 1].map((i) => new THREE.WebGLRenderTarget(W, H, { type: THREE.UnsignedByteType, format: THREE.RedFormat, depthBuffer: false, minFilter: i ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: !i, anisotropy: 4 }));
  const ray = engine.passMaterial(`uniform sampler2D tB, tO; uniform vec2 uM; uniform float uTop;
    void main() { float b = texture2D(tB, vUv).r, j = hash(gl_FragCoord.xy), open = 0.; const float N = 40.;
      for (float i = 0.; i < N; i++) { float u = (i + .5) / N, s = sqrt(u) * .985, tn = s / sqrt(1. - s * s), a = (i + j) * 2.39996; vec2 d = vec2(cos(a), sin(a)); float hit = 0.;   // directions as the floor receives light: most from above, little from the side
        for (float k = 0.; k < 11.; k++) { float q = (k + .3 + .7 * fract(j * 7.31 + i * .618)) / 11., z = .006 + uTop * q * q; float w = z * tn; if (w > 1.4) break; vec2 p = vUv + d * w / uM; float zb = z + b; if (texture2D(tO, p).r < zb || texture2D(tB, p).r > zb) { hit = 1. - .55 * smoothstep(.25, 1., z / uTop); break; } }
        open += 1. - hit; }
      gl_FragColor = vec4(open / N, 0., 0., 1.); }`, { tB: { value: base.texture }, tO: { value: over.texture }, uM: { value: new THREE.Vector2(hx * 2, hz * 2) }, uTop: { value: top } });
  const soft = engine.passMaterial(`uniform sampler2D tA, tB; void main() { float s = 0., w = 0., b = texture2D(tB, vUv).r; for (int x = -2; x <= 2; x++) for (int y = -2; y <= 2; y++) { vec2 o = vUv + vec2(x, y) / uRes; float k = exp(-float(x * x + y * y) * .22) * step(abs(texture2D(tB, o).r - b), .02); s += texture2D(tA, o).r * k; w += k; } gl_FragColor = vec4(s / max(w, 1e-4), 0., 0., 1.); }`, { tA: { value: out[1].texture }, tB: { value: base.texture } });
  engine.pass(ray, out[1]); engine.pass(soft, out[0]); r.setRenderTarget(keep.rt); [base, over, out[1]].forEach((t) => t.dispose()); [mB, mO, ray, soft].forEach((m) => m.dispose());
  // the pictures' top row is north (small z)
  return { tCt: { value: out[0].texture }, uCt: { value: new THREE.Vector4(min[0], max[1], 1 / (max[0] - min[0]), -1 / (max[1] - min[1])) }, uCtY: { value: new THREE.Vector3(y, cut, strength) }, texture: out[0].texture, size: [W, H], dispose() { out[0].dispose(); } };
}

// The materials under root get their own copies, unless they are this place's own already (own: true)
export function useContact(root, c, { own = false, only = null } = {}) {
  const map = new Map(); root.traverse((o) => { if (!o.isMesh || !o.material.userData?.lom || only && !only(o.material)) return; const s = o.material; if (map.has(s)) { o.material = map.get(s); return; } const m = own ? s : cloneMaterial(s); map.set(s, m); m.userData = { ...m.userData, lom: { ...s.userData.lom, tCt: c.tCt, uCt: c.uCt, uCtY: c.uCtY } }; m.defines = { ...m.defines, LOM_CONTACT: '' }; m.needsUpdate = true; o.material = m; });
}
