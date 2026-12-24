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
  c += mix(vec3(.62, .575, .510), vec3(.110, .140, .180), uLow) * exp(-a * mix(2.9, 2.4, uLow)) * mix(.46, .85, uLow);         // broad pale glow
  vec3 blue = mix(vec3(1.10, 1.20, 1.34), vec3(.150, .330, .640), uLow); float core = exp(-a * mix(7.5, 3.6, uLow));
  c = mix(c, blue * mix(.92, .95, uLow), clamp(core * mix(.60, .92, uLow), 0., 1.));                          // blue-white round the sun, truly blue when it is low
  c += blue * (exp(-a * mix(30., 16., uLow)) * mix(.62, 1.3, uLow) + exp(-a * 130.) * mix(5., 0., uLow));
  // thin high ice cloud: long hooked threads along the wind up there, in a few loose fields with clear sky between them
  if (y > .02) { vec2 q = mat2(.83, .56, -.56, .83) * d.xz / (y + .10); q += .55 * vec2(sn(vec3(q * .55, 2.)), sn(vec3(q * .55, 5.))); float fi = sn(vec3(q * vec2(.42, .62), 11.)) * .65 + sn(vec3(q * vec2(1.1, 1.7), 17.)) * .35;
    if (fi > .40) { float w = q.y + .30 * sn(vec3(q.x * .9, q.y * 1.3, 23.)), th = sn(vec3(q.x * .7, w * 5.5, 1.)) * .46 + sn(vec3(q.x * 1.5, w * 13., 4.)) * .30 + sn(vec3(q.x * 4.2, w * 34., 9.)) * .24, cl = smoothstep(.40, .74, fi) * smoothstep(.34, .80, th) + .20 * smoothstep(.45, .85, fi);
    vec3 ice = mix(vec3(.93, .885, .82) + .55 * exp(-a * 2.6), vec3(.250, .232, .225) + vec3(.16, .22, .30) * exp(-a * 3.), uLow); c = mix(c, max(ice, c), cl * mix(.50, .55, uLow) * smoothstep(.02, .17, y)); } }
  return c;
}`;

export function createSky() {
  const u = { uSun: { value: new THREE.Vector3() }, uLow: { value: 0 }, uDisc: { value: 1 }, uFill: { value: new THREE.Vector3(1.85, 1.95, 2.10) } };
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: u, vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * viewMatrix * vec4(position * 9000. + cameraPosition, 1.); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 vD; uniform float uDisc; uniform vec3 uFill; ${SKY_FN}
    void main(){ vec3 d = normalize(vD); vec3 c = marsSky(d); float a = acos(clamp(dot(d, uSun), -1., 1.)); c += mix(vec3(260., 235., 205.), vec3(26., 30., 38.), uLow) * smoothstep(.0036, .0029, a) * uDisc; if (uDisc < .5) c = mix(vec3(dot(c, vec3(.3, .55, .15))), c, .28) * uFill; gl_FragColor = vec4(c, 1.); }` });
  const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 4), m); mesh.frustumCulled = false; mesh.renderOrder = 90; mesh.name = 'sky'; // after everything solid, at the very back: only what is really sky is worked out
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

// Dust devils far away. Each has a foot where it tears dust from the ground, a dense twisting rope that leans over with the wind and frays out at the top, and a shadow that travels with it.
export function createDevils(terrain, light) {
  const N = 4, D = [[-620, -240, 170, 17], [430, 40, 120, 11], [-380, -720, 240, 24], [1250, -1350, 420, 46]], geo = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1, 1, 1)), P = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4), Q = new THREE.InstancedBufferAttribute(new Float32Array(N * 2), 2); geo.instanceCount = N; geo.setAttribute('aP', P); geo.setAttribute('aQ', Q);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: `attribute vec4 aP; attribute vec2 aQ; varying vec2 vU; varying vec3 vW, vR; varying float vS, vK; // aP: foot, height. aQ: width, chance
    void main(){ vec3 e = cameraPosition - aP.xyz; e.y = 0.; vec3 r = normalize(cross(vec3(0., 1., 0.), e)); vR = r; vS = aQ.y; vK = aP.w / aQ.x; vU = vec2((uv.x - .5) * 14., uv.y); vec3 w = aP.xyz + r * vU.x * aQ.x + vec3(0., (uv.y * 1.02 - .02) * aP.w, 0.); vW = w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
    fragmentShader: `varying vec2 vU; varying vec3 vW, vR; varying float vS, vK; uniform float uLight; uniform vec3 uSun; ${FOG_GLSL}
    float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); } float fb(vec2 p){ return n(p) * .5 + n(p * 2.1 + 7.) * .28 + n(p * 4.3 + 3.) * .15 + n(p * 9. + 5.) * .07; }
    void main(){ float y = clamp(vU.y, 0., 1.), t = uTime, H = y * vK; float lean = dot(vR, vec3(.92, 0., .39)) * vK * .30 * pow(y, 1.35) + (sin(y * 5. - t * .35 + vS * 20.) * .7 + sin(y * 13. - t * .8 + vS * 7.) * .22) * smoothstep(0., .25, y);
      float w = .34 + 1.15 * pow(y, .85), x = (vU.x - lean) / w, rough = fb(vec2(vU.x * .8 - t * .5, H * .9 - t * .7) + vS * 31.);
      // the wall of a turning tube: seen edge on at the sides it is thicker, and its threads climb round it
      float ax = asin(clamp(x, -.98, .98)), th = fb(vec2(ax * 1.7 + H * .55 - t * 1.9, H * .9 - t * .5) + vS * 13.), th2 = fb(vec2(-ax * 1.7 + H * .55 - t * 1.9 + 9., H * .9 - t * .5) + vS * 13.);
      float edge = 1. - smoothstep(.55, 1.45, abs(x) + (rough - .5) * 1.5), a = edge * (.40 + .62 * smoothstep(.30, .72, th) + .25 * smoothstep(.35, .7, th2)) * mix(1.05, .42, smoothstep(0., .9, y)) * smoothstep(1., .52, y + (rough - .5) * .5);
      // the foot
      float fx = vU.x / 3.1, fr = fb(vec2(vU.x * .55 + t * .35 * sign(vU.x), H * .8 - t * .4) + vS * 5.), foot = smoothstep(1., .15, length(vec2(fx, H / 1.9)) + (fr - .5) * 1.1); a = 1. - (1. - clamp(a, 0., 1.)) * (1. - foot * .72);
      a *= smoothstep(0., .5, H + .15) * (1. - smoothstep(6., 7., abs(vU.x))) * .80;
      float side = dot(vR, uSun) * clamp(x, -1., 1.); vec3 e = normalize(vW - cameraPosition); float fw = pow(max(dot(e, uSun), 0.), 4.); vec3 c = mix(vec3(.40, .285, .195), vec3(.50, .385, .285), y) * uLight * (.80 + .38 * side + .22 * (th - .5) + .55 * fw); vec4 f = fogAt(vW); c = mix(c, f.rgb, f.a); if (a < .004) discard; gl_FragColor = vec4(c, a); }`, uniforms: { uLight: { value: 1 }, uSun: { value: light.dir } } });
  const S = 28, sg = new THREE.BufferGeometry(), sp = new Float32Array(N * (S + 1) * 6), su = new Float32Array(N * (S + 1) * 4), si = []; for (let k = 0; k < N; k++) for (let i = 0; i <= S; i++) for (let j = 0; j < 2; j++) { const o = (k * (S + 1) + i) * 2 + j; su[o * 2] = j * 2 - 1; su[o * 2 + 1] = i / S; if (j && i < S) si.push(o - 1, o, o + 1, o, o + 2, o + 1); } sg.setAttribute('position', new THREE.BufferAttribute(sp, 3).setUsage(THREE.DynamicDrawUsage)); sg.setAttribute('uv', new THREE.BufferAttribute(su, 2)); sg.setIndex(si);
  const sm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, vertexShader: 'varying vec2 vU; varying vec3 vW; void main(){ vU = uv; vW = position; vec3 e = cameraPosition - position; gl_Position = projectionMatrix * viewMatrix * vec4(position + e * .012, 1.); }', fragmentShader: `varying vec2 vU; varying vec3 vW; uniform float uK; ${FOG_GLSL} void main(){ float a = (1. - smoothstep(740., 790., max(abs(vW.x), abs(vW.z)))) * exp(-vU.x * vU.x * 3.2) * smoothstep(0., .03, vU.y) * pow(clamp(1. - vU.y, 0., 1.), 1.3) * uK * (1. - fogAt(vW).a) * (1. - smoothstep(.8, 1., abs(vU.x))); gl_FragColor = vec4(.10, .055, .035, a); }`, uniforms: { uK: { value: 0 } } });
  const mesh = new THREE.Group(), col = new THREE.Mesh(geo, m), sh = new THREE.Mesh(sg, sm); col.frustumCulled = sh.frustumCulled = false; col.renderOrder = 4; sh.renderOrder = 3; col.name = 'devils'; sh.name = 'devil_shadows'; mesh.add(sh, col);
  const ground = (x, z) => Math.abs(x) < 795 && Math.abs(z) < 795 ? terrain.base(x, z) : terrain.base(Math.max(-795, Math.min(795, x)), Math.max(-795, Math.min(795, z)));
  return { mesh, update(t) { const el = Math.max(light.el, 0.05), l = Math.hypot(light.dir.x, light.dir.z) || 1, dx = -light.dir.x / l, dz = -light.dir.z / l;
    D.forEach(([x0, z0, h, w], k) => { let x = x0 + Math.sin(t * 0.021 + z0) * 60 + t * 0.9; x = ((x + 1700) % 3400 + 3400) % 3400 - 1700; const z = z0 + Math.cos(t * 0.017 + x0) * 45, y = ground(x, z); P.setXYZW(k, x, y, z, h); Q.setXY(k, w, (k * 0.37 + 0.13) % 1); const L = Math.min(h * 0.8 / Math.tan(el), 520);
      for (let i = 0; i <= S; i++) { const q = i / S, r = w * (1.6 + 2.2 * q), px = x + dx * L * q, pz = z + dz * L * q; for (let j = 0; j < 2; j++) { const e = (j * 2 - 1) * r, X = px - dz * e, Z = pz + dx * e, o = ((k * (S + 1) + i) * 2 + j) * 3; sp[o] = X; sp[o + 1] = ground(X, Z) + 0.35; sp[o + 2] = Z; } } });
    P.needsUpdate = Q.needsUpdate = sg.attributes.position.needsUpdate = true; m.uniforms.uLight.value = 0.35 + light.sun.intensity * 0.17; sm.uniforms.uK.value = 0.55 * Math.min(1, light.sun.intensity / 6); } };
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
  for (const l of [light.sun, light.wide]) { const f = l.shadow.updateMatrices; l.shadow.updateMatrices = function (x) { for (const p of list) p.visible = p.userData.on ?? true; return f.call(this, x); }; }
  return { hide() { for (const p of list) p.visible = false; }, take(l) { list.push(...l); }, /* meshes that are nothing but shadow; userData.on: wanted at the moment */
    add(root, skip = () => false) { root.updateWorldMatrix(true, true); inv.copy(root.matrixWorld).invert(); const src = []; let n = 0, k = 0; root.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && o.castShadow && o.visible && !skip(o)) { src.push(o); n += o.geometry.attributes.position.count; k += o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count; } }); if (!src.length) return;
      const pos = new Float32Array(n * 3), idx = new Uint32Array(k); let a = 0, b = 0; for (const o of src) { const p = o.geometry.attributes.position, ix = o.geometry.index; m.multiplyMatrices(inv, o.matrixWorld); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); pos[(a + i) * 3] = v.x; pos[(a + i) * 3 + 1] = v.y; pos[(a + i) * 3 + 2] = v.z; } const c = ix ? ix.count : p.count; for (let i = 0; i < c; i++) idx[b + i] = a + (ix ? ix.getX(i) : i); a += p.count; b += c; o.castShadow = false; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); const q = new THREE.Mesh(g, mat); q.castShadow = true; q.visible = false; q.name = 'shadow_proxy'; root.add(q); list.push(q); } };
}
