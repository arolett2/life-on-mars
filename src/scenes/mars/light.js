// Sun with two shadow cascades, sky dome, haze, environment light, dust devils.
import * as THREE from 'three';
import { G } from '../../core/shading.js';

// Two shadow-casting directional lights with the same colour are one sun: the first shades a crisp box round the player, the second everything outside it.
// Guarded by NUM_DIR_LIGHT_SHADOWS > 1, so scenes with one sun are untouched.
let patched = false;
export function patchCascades() {
  if (patched) return; patched = true; const C = THREE.ShaderChunk;
  C.shadowmap_pars_fragment += `
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1
  float gSunVis = 1.0;
  float marsCasc(int i) { vec3 c = vDirectionalShadowCoord[ 0 ].xyz / vDirectionalShadowCoord[ 0 ].w; vec2 e = abs(c.xy - .5) * 2.; float m = 1. - smoothstep(.86, .985, max(e.x, e.y)); return (i == 0 ? m : 1. - m) * gSunVis; }
#endif`;
  C.lights_fragment_begin = C.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', `getDirectionalLightInfo( directionalLight, directLight );
		#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1
		directLight.color *= marsCasc( UNROLLED_LOOP_INDEX );
		#endif`);
}

export const SKY_FN = `
uniform vec3 uSun; uniform float uLow; // uLow: 0 afternoon, 1 sun on the horizon
float sn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); vec4 a = vec4(0.,1.,57.,58.) + dot(i, vec3(1.,57.,113.)); vec4 h0 = fract(sin(a)*43758.5453), h1 = fract(sin(a+113.)*43758.5453); vec4 h = mix(h0,h1,f.z); vec2 g = mix(h.xz,h.yw,f.x); return mix(g.x,g.y,f.y); }
vec3 marsSky(vec3 d) {
  float y = d.y, mu = dot(d, uSun), up = max(y, 0.);
  // dust in the air takes the blue out of everything that is not near the sun: butterscotch overhead, paler at the horizon where the air is deep. Near the sun the same dust throws the blue light forwards
  vec3 hor = mix(vec3(.86, .715, .570), vec3(.300, .226, .168), uLow), zen = mix(vec3(.395, .288, .205), vec3(.082, .066, .056), uLow);
  vec3 c = mix(hor, zen, 1. - exp(-up * mix(2.6, 3.6, uLow))); c = mix(c, hor * vec3(1.05, 1.04, 1.03), exp(-up * 22.) * .6);
  c *= .90 + .20 * mu; float a = acos(clamp(mu, -1., 1.));
  c += mix(vec3(.62, .575, .510), vec3(.110, .140, .180), uLow) * exp(-a * mix(2.9, 2.4, uLow)) * .85;         // broad pale glow
  vec3 blue = mix(vec3(1.10, 1.20, 1.34), vec3(.150, .330, .640), uLow); float core = exp(-a * mix(7.5, 3.6, uLow));
  c = mix(c, blue * mix(1.45, .95, uLow), clamp(core * mix(.70, .92, uLow), 0., 1.));                          // blue-white round the sun, truly blue when it is low
  c += blue * exp(-a * mix(38., 16., uLow)) * mix(3.2, 1.3, uLow);
  // thin high ice cloud, almost nothing
  vec2 q = d.xz / (up + .16); float cl = sn(vec3(q * vec2(1.1, 3.2), 1.)) * .55 + sn(vec3(q * vec2(2.7, 8.), 4.)) * .3 + sn(vec3(q * vec2(6., 19.), 9.)) * .15; c *= 1. + (cl - .5) * .10 * smoothstep(.03, .3, y);
  return c;
}`;

export function createSky() {
  const u = { uSun: { value: new THREE.Vector3() }, uLow: { value: 0 }, uDisc: { value: 1 }, uFill: { value: new THREE.Vector3(1.85, 1.95, 2.10) } };
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: u, vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * viewMatrix * vec4(position * 9000. + cameraPosition, 1.); gl_Position = p; }',
    fragmentShader: `varying vec3 vD; uniform float uDisc; uniform vec3 uFill; ${SKY_FN}
    void main(){ vec3 d = normalize(vD); vec3 c = marsSky(d); float a = acos(clamp(dot(d, uSun), -1., 1.)); c += mix(vec3(260., 235., 205.), vec3(26., 30., 38.), uLow) * smoothstep(.0036, .0029, a) * uDisc; if (uDisc < .5) c = mix(vec3(dot(c, vec3(.3, .55, .15))), c, .28) * uFill; gl_FragColor = vec4(c, 1.); }` });
  const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 4), m); mesh.frustumCulled = false; mesh.renderOrder = -10; mesh.name = 'sky';
  return { mesh, u };
}
const lerp = THREE.MathUtils.lerp, sstep = THREE.MathUtils.smoothstep;

export function createLight(ctx, scene, q) {
  patchCascades();
  const sky = createSky(), el0 = { el: 0.3 }, dir = new THREE.Vector3(), AZ = Math.atan2(0.34, -0.94); scene.add(sky.mesh);
  const mk = (size, half, far, bias, nb) => { const l = new THREE.DirectionalLight(0xffffff, 5); l.castShadow = true; l.shadow.mapSize.set(size, size); Object.assign(l.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far }); l.shadow.bias = bias; l.shadow.normalBias = nb; l.shadow.radius = 1.4; scene.add(l, l.target); l.userData = { half, size, far }; return l; };
  const sun = mk(q === 'low' ? 1024 : q === 'medium' ? 2048 : 4096, 34, 420, -0.00001, 0.02), wide = mk(2048, 230, 1100, -0.0006, 0.10); wide.shadow.autoUpdate = false; wide.shadow.needsUpdate = true;
  // small scene for the environment light: sky over a disc of sunlit regolith
  const envScene = new THREE.Scene(), eSky = createSky(); eSky.u.uDisc.value = 0; envScene.add(eSky.mesh); const gm = new THREE.MeshBasicMaterial({ color: 0x000000 }), disc = new THREE.Mesh(new THREE.CircleGeometry(4000, 48), gm); disc.rotation.x = -Math.PI / 2; disc.position.y = -2; envScene.add(disc);
  let probe = null, envEl = 9; const fog = { density: 0.00019, height: 900, base: -20, color: [0, 0, 0], sun: [0, 0, 0], g: 5, max: 0.97 };
  const L = { sun, wide, sky, fog, dir, get el() { return el0.el; }, terrainU: null,
    async setElevation(el, force) {
      el0.el = el; dir.set(Math.cos(AZ) * Math.cos(el), Math.sin(el), Math.sin(AZ) * Math.cos(el)); const low = 1 - sstep(el, 0.085, 0.28); L.low = low;
      for (const s of [sky, eSky]) { s.u.uSun.value.copy(dir); s.u.uLow.value = low; }
      const i = 9.6 * sstep(el, -0.035, 0.12) * lerp(1, 0.38, low), c = new THREE.Color(1, 0.925, 0.815).lerp(new THREE.Color(0.95, 0.82, 0.70), low * 0.75); for (const l of [sun, wide]) { l.intensity = i; l.color.copy(c); }
      fog.color = [lerp(0.82, 0.262, low), lerp(0.685, 0.200, low), lerp(0.55, 0.152, low)]; fog.sun = [lerp(0.46, 0.08, low), lerp(0.45, 0.165, low), lerp(0.43, 0.30, low)]; fog.g = lerp(5, 7, low);
      if (force || Math.abs(envEl - el) > 0.03) { envEl = el; const e = Math.max(Math.sin(el), 0) * i / Math.PI; gm.color.setRGB(0.225 * (e * c.r + 0.30), 0.170 * (e * c.g + 0.28), 0.130 * (e * c.b + 0.28)); const old = probe; probe = await ctx.engine.captureProbe(envScene, { pos: [0, 0, 0], size: 128, near: 0.1, far: 12000 }); scene.environment = probe.texture; old?.dispose(); }
    },
    n: 0, last: new THREE.Vector3(1e9, 0, 0), _place(l, c) { // snap to texels so shadow edges do not crawl
      const { half, size, far } = l.userData, st = 2 * half / size, z = dir, x = new THREE.Vector3(0, 1, 0).cross(z).normalize(), y = z.clone().cross(x); const a = Math.round(c.dot(x) / st) * st, b = Math.round(c.dot(y) / st) * st, w = c.dot(z);
      l.target.position.set(0, 0, 0).addScaledVector(x, a).addScaledVector(y, b).addScaledVector(z, w); l.position.copy(l.target.position).addScaledVector(z, far * 0.55); l.target.updateMatrixWorld(); l.updateMatrixWorld(); },
    update(cam) { const f = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion); f.y = 0; if (f.lengthSq() > 1e-6) f.normalize(); const c = cam.getWorldPosition(new THREE.Vector3()); L._place(sun, c.clone().addScaledVector(f, 22));
      if (L.last.distanceTo(c) > 25 || Math.abs(L.lastEl - el0.el) > 0.004 || L.n++ < 2) { L.last.copy(c); L.lastEl = el0.el; L._place(wide, c); wide.shadow.needsUpdate = true; } },
    dispose() { probe?.dispose(); sun.shadow.dispose(); wide.shadow.dispose(); } };
  return L;
}

export const FOG_GLSL = `uniform float uFogDensity, uFogHeight, uFogBase, uFogG; uniform vec3 uFogColor, uFogSun, uFogSunDir; uniform float uTime;
vec4 fogAt(vec3 wp){ vec3 d = wp - cameraPosition; float L = length(d); vec3 v = d / L; float a = 1. - exp(-uFogDensity * L * exp(-clamp((cameraPosition.y - uFogBase) / uFogHeight, -20., 40.))); return vec4(uFogColor + uFogSun * pow(max(dot(v, uFogSunDir), 0.), uFogG), a); }`;

export function createDevils(terrain, light) { // tall thin columns of dust far away, turning and wandering
  const N = 4, geo = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1, 1, 1)); geo.instanceCount = N; const p = new Float32Array(N * 4); [[-620, -240, 170, 17], [430, 40, 120, 11], [-380, -720, 240, 24], [1250, -1350, 420, 46]].forEach((a, i) => p.set(a, i * 4)); geo.setAttribute('aP', new THREE.InstancedBufferAttribute(p, 4));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: `attribute vec4 aP; varying vec2 vU; varying vec3 vW; varying float vS; uniform float uTime; uniform sampler2D tG;
    void main(){ vU = uv; vS = aP.x; vec3 b = vec3(aP.x + sin(uTime * .021 + aP.y) * 60. + uTime * .9, 0., aP.y + cos(uTime * .017 + aP.x) * 45.); b.x = mod(b.x + 1700., 3400.) - 1700.; vec3 r = normalize(cross(vec3(0., 1., 0.), cameraPosition - b)); b.y = -4.;
      vec3 w = b + r * (uv.x - .5) * aP.w * 7. + vec3(0., uv.y * aP.z, 0.) + r * (sin(uv.y * 3. + uTime * .3 + aP.x) * uv.y * aP.w * .8); vW = w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
    fragmentShader: `varying vec2 vU; varying vec3 vW; varying float vS; uniform float uLight; ${FOG_GLSL}
    float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
    void main(){ float y = vU.y, w = mix(.055, .20, pow(y, .8)) + .16 * exp(-y * 16.); float x = (vU.x - .5) / w; float a = exp(-x * x * 1.6); float t = uTime * 1.3; float tw = n(vec2(x * 1.6 + t * 1.4 + y * 7., y * 9. - t * .5) + vS) * .6 + n(vec2(x * 3.7 + t * 2.6 + y * 15., y * 24. - t) + vS) * .4;
      a *= smoothstep(.18, .75, tw + .25 * exp(-x * x * 4.)) * smoothstep(1., .45, y) * smoothstep(0., .02, y); a *= .50; vec3 c = vec3(.46, .36, .27) * uLight * (.92 + .22 * x); vec4 f = fogAt(vW); c = mix(c, f.rgb, f.a); gl_FragColor = vec4(c, a); }`, uniforms: { uLight: { value: 1 } } });
  const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; mesh.renderOrder = 4; void terrain; return { mesh, update() { m.uniforms.uLight.value = 0.35 + light.sun.intensity * 0.17; } };
}
// Lamps seen from far away: camera-facing glows that never shrink below a pixel or two. list: {pos, size m, color, mode 0 steady 1 blink 2 turning beam, phase}
export function createGlows(list, light) {
  const g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1)), n = list.length, P = new Float32Array(n * 4), C = new Float32Array(n * 3), B = new Float32Array(n * 2); g.instanceCount = n;
  list.forEach((l, i) => { P.set([...l.pos, l.size], i * 4); C.set(l.color, i * 3); B.set([l.mode || 0, l.phase || 0], i * 2); }); g.setAttribute('aP', new THREE.InstancedBufferAttribute(P, 4)); g.setAttribute('aC', new THREE.InstancedBufferAttribute(C, 3)); g.setAttribute('aB', new THREE.InstancedBufferAttribute(B, 2));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uK: { value: 1 }, uTime: G.uTime }, vertexShader: `attribute vec4 aP; attribute vec3 aC; attribute vec2 aB; varying vec2 vU; varying vec3 vC; uniform float uTime, uK;
    void main(){ vec4 mv = viewMatrix * vec4(aP.xyz, 1.); float d = length(mv.xyz), s = max(aP.w, d * .010) ; float k = 1.; if (aB.x > 1.5) { float a = fract(uTime / 6. + aB.y); k = .30 + 2.4 * exp(-pow((a - .5) * 13., 2.)); } else if (aB.x > .5) k = smoothstep(.0, .08, fract(uTime / 2.4 + aB.y)) * smoothstep(.55, .42, fract(uTime / 2.4 + aB.y)) + .05;
      mv.xyz *= 1. - min(.5, (aP.w * 1.2 + 1.5) / d); mv.xy += (uv - .5) * s * (d > 0. ? length(mv.xyz) / d : 1.) * mix(1., 1.35, min(k, 1.5) - .5); vU = uv * 2. - 1.; vC = aC * k * uK * exp(-d * .00016) * smoothstep(1.5, 8., d); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec2 vU; varying vec3 vC; void main(){ float r = length(vU); float a = exp(-r * r * 60.) * 9. + .42 * exp(-r * 5.) * smoothstep(1., .3, r); gl_FragColor = vec4(vC * a, 1.); }` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 5; return { mesh, update() { m.uniforms.uK.value = 0.55 + 0.25 * (1 - (light.low ?? 0)); } };
}
export { G };

// One merged, position-only mesh per set draws its shadow. It is shown only while the shadow maps are rendered:
// shadow.updateMatrices runs after the frame's draw list is built, so the proxies never reach the colour pass.
export function createShadowProxies(scene, light) {
  const list = [], v = new THREE.Vector3(), m = new THREE.Matrix4(), inv = new THREE.Matrix4(), mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  for (const l of [light.sun, light.wide]) { const f = l.shadow.updateMatrices; l.shadow.updateMatrices = function (x) { for (const p of list) p.visible = true; return f.call(this, x); }; }
  return { hide() { for (const p of list) p.visible = false; },
    add(root, skip = () => false) { root.updateWorldMatrix(true, true); inv.copy(root.matrixWorld).invert(); const src = []; let n = 0, k = 0; root.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && o.castShadow && o.visible && !skip(o)) { src.push(o); n += o.geometry.attributes.position.count; k += o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count; } }); if (!src.length) return;
      const pos = new Float32Array(n * 3), idx = new Uint32Array(k); let a = 0, b = 0; for (const o of src) { const p = o.geometry.attributes.position, ix = o.geometry.index; m.multiplyMatrices(inv, o.matrixWorld); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); pos[(a + i) * 3] = v.x; pos[(a + i) * 3 + 1] = v.y; pos[(a + i) * 3 + 2] = v.z; } const c = ix ? ix.count : p.count; for (let i = 0; i < c; i++) idx[b + i] = a + (ix ? ix.getX(i) : i); a += p.count; b += c; o.castShadow = false; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); const q = new THREE.Mesh(g, mat); q.castShadow = true; q.visible = false; q.name = 'shadow_proxy'; root.add(q); list.push(q); } };
}
