// The upper half of the climb as the cameras outside see it, from the cloud to engine stop: the rocket parts, the second engines light and glow, the first stage falls away behind.
// The stage is the one the seat looks at (seatview.js keeps flying it); this adds what no window shows, places the cameras and can put two of their pictures side by side.
// createHigh(ctx, st, seat) -> { enter(look), leave(), fly(dt, S, cam, pair), able(cam, S), distance, dispose }
import * as THREE from 'three';
import { AXIS, SPLIT, smooth, clamp } from './stage.js';
import { hullMount, HULL, TAIL } from './mounts.js';
import { createExhaust } from './exhaust.js';
import { createFarSky } from './farsky.js';
import { createCloudRush } from './cloudrush.js';
import { createGroundCloud } from './groundcloud.js';
import { AT } from '../ship/ascent.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), lerp = THREE.MathUtils.lerp, DEG = 180 / Math.PI, v = (value) => ({ value });
const LETGO = AT.staging + 0.25, LIGHT = AT.staging + 1.1, GONE = 200; // seconds of play: clamps open, second engines light. Mission second after which the first stage is out of sight
// metres between the two stages: springs push them apart, then the second engines pull away
export const gap = (p) => { const a = Math.max(0, p - LETGO), b = Math.max(0, p - LIGHT - 0.35); return 3.3 * a + 4.2 * b * b; };
// kilometres flown over the ground, at a few mission seconds
const RANGE = [[50, 2.4], [62, 4.6], [70, 7.4], [136, 60], [150, 84], [160, 104], [310, 620], [510, 1750]], range = (M) => { let i = 0; while (i < RANGE.length - 2 && M > RANGE[i + 1][0]) i++; const a = RANGE[i], b = RANGE[i + 1]; return lerp(a[1], b[1], clamp((M - a[0]) / (b[0] - a[0]), 0, 1)); };
const AHEAD = V(Math.sin(48 / DEG), 0, -Math.cos(48 / DEG)), SIDE = V(Math.cos(48 / DEG), 0, Math.sin(48 / DEG)); // along the flight, and to its right

// Gas that was held between the stages, let go into nothing: it flies apart in straight lines, thins out within two seconds, and takes flakes of ice with it.
function puff(light) {
  const N = 46, NI = 170, u = { uT: v(-1), uSun: v(new THREE.Color(1, 1, 1)), uL: v(light.sunDir.clone()) }, R = ((s) => () => (s = (s * 16807) % 2147483647) / 2147483647)(4711), root = new THREE.Group();
  const quad = (n, fill) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const A = new Float32Array(n * 4), B = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const [a, b] = fill(i); A.set(a, i * 4); B.set(b, i * 4); } g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4)); g.instanceCount = n; return g; };
  const add = (g, vs, fs) => { const m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: vs, fragmentShader: fs, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }); m.onBeforeCompile = () => {}; const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.castShadow = o.receiveShadow = false; o.renderOrder = 45; root.add(o); return o; };
  const gas = quad(N, () => { const a = R() * 6.283; return [[a, 2 + 34 * Math.sqrt(R()), -26 + 46 * R(), R()], [0.8 + 1.6 * R(), 7 + 9 * R(), R() * 6.283, 0.5 + R()]]; });
  add(gas, `attribute vec4 iA, iB; uniform float uT; varying vec2 vQ; varying float vA, vS; void main(){ float t = max(uT, 0.); vec3 n = vec3(cos(iA.x), 0., sin(iA.x)); vec3 c = n * (3.9 + iA.y * t) + vec3(0., ${(SPLIT - 0.4).toFixed(1)} + iA.z * t, 0.); float r = iB.x + iB.y * t; vec4 w = modelViewMatrix * vec4(c, 1.); vA = .55 * iB.w * exp(-t * 2.3) * smoothstep(0., .05, uT) * smoothstep(1., 16., -w.z - r * .3) / (1. + t * 1.4); vS = iA.w * 40.; vQ = position.xy; float s = sin(iB.z), k = cos(iB.z); w.xy += mat2(k, s, -s, k) * position.xy * r; gl_Position = projectionMatrix * w; }`,
    `uniform vec3 uSun; varying vec2 vQ; varying float vA, vS; float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
      void main(){ float d = 1. - dot(vQ, vQ); if (d <= 0. || vA < .003) discard; float f = .5 + .5 * n(vQ * 2.2 + vS) + .35 * (n(vQ * 5.1 + vS) - .5); float a = clamp(vA * d * d * f, 0., 1.); gl_FragColor = vec4(uSun * .34 * a, a * .7); }`);
  const ice = quad(NI, () => { const a = R() * 6.283, q = R(); return [[a, 2 + 15 * q * q, -8 + 15 * R(), R()], [0.02 + 0.07 * R() ** 2, 6 + 22 * R(), R() * 6.283, R()]]; });
  add(ice, `attribute vec4 iA, iB; uniform float uT; uniform vec3 uL; varying float vK; varying vec2 vQ; void main(){ float t = max(uT, 0.); vec3 c = vec3(cos(iA.x), 0., sin(iA.x)) * (3.9 + iA.y * t) + vec3(0., ${(SPLIT - 0.4).toFixed(1)} + iA.z * t, 0.); vec4 w = modelViewMatrix * vec4(c, 1.); float turn = sin(uT * iB.y + iB.z); vK = (.12 + .88 * pow(abs(turn), 6.)) * step(0., uT) * exp(-t * .22); float s = 1.6 * max(iB.x, -w.z * .0011); vK *= min(1., iB.x * iB.x / (s * s) * 4.); w.xy += position.xy * vec2(1., .35 + .65 * abs(turn)) * s; vQ = position.xy; gl_Position = uT < 0. ? vec4(2., 2., 2., 1.) : projectionMatrix * w; }`,
    'uniform vec3 uSun; varying float vK; varying vec2 vQ; void main(){ float d = 1. - dot(vQ, vQ); if (d <= 0.) discard; float a = d * d * d; gl_FragColor = vec4(uSun * .6 * vK * a, a * min(1., vK * 1.5)); }');
  root.visible = false; return { root, u, dispose() { root.children.forEach((o) => { o.geometry.dispose(); o.material.dispose(); }); } };
}

// The open end of the first stage: the inside of the ring that held the second engines, and the round top of the tank under it
function openEnd(mats, r) {
  const g = new THREE.Group(), dark = mats.getMat('metal_dark'), pale = mats.getMat('metal_brushed'), tank = mats.getMat('metal_painted@8A7A5C~wear=.7'), wall = dark.clone(); wall.side = THREE.BackSide; wall.onBeforeCompile = dark.onBeforeCompile; const add = (geo, m, y) => { const o = new THREE.Mesh(geo, m); o.position.set(AXIS.x, y, AXIS.z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  add(new THREE.CylinderGeometry(r - 0.08, r - 0.08, 6.4, 72, 1, true), wall, SPLIT - 3.2); add(new THREE.SphereGeometry(r - 0.1, 56, 20, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.34, 1), tank, SPLIT - 6.4); add(new THREE.TorusGeometry(r - 0.07, 0.09, 8, 90).rotateX(Math.PI / 2), pale, SPLIT); for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, o = add(new THREE.BoxGeometry(0.09, 5.6, 0.16), dark, SPLIT - 3); o.position.x += Math.cos(a) * (r - 0.18); o.position.z += Math.sin(a) * (r - 0.18); o.rotation.y = -a; } return g;
}

export function createHigh(ctx, st, seat) {
  const { engine, mats } = ctx, R0 = ring(st.lower), end = openEnd(mats, R0), gas = puff(st.light), fire = createExhaust(), left = createGroundCloud(st.light), frame = new THREE.Object3D(), shiftA = new THREE.Matrix4().makeTranslation(AXIS.x, AXIS.y, AXIS.z), shiftB = shiftA.clone().invert(), piv = V(0, 26, 0), q = new THREE.Quaternion(), m = new THREE.Matrix4();
  st.lower.add(end); end.visible = false; const trails = st.rocket.children.filter((o) => o.renderOrder === 40); st.rocket.add(gas.root, frame, fire.mesh); st.scene.add(left.mesh); frame.matrixAutoUpdate = false;
  // the bells of the second engines: brightest below the throat, dull red at the rim, with cooling tubes and stiffening bands
  const bells = st.engines.children.filter((o) => o.material !== st.engines.children[0].material), ramp = document.createElement('canvas'); ramp.width = 1024; ramp.height = 256; { const g = ramp.getContext('2d'), l = g.createLinearGradient(0, 256, 0, 0); l.addColorStop(0, '#6a2a12'); l.addColorStop(0.16, '#e07434'); l.addColorStop(0.32, '#b54a1c'); l.addColorStop(0.55, '#6c2812'); l.addColorStop(0.78, '#30140c'); l.addColorStop(1, '#141012'); g.fillStyle = l; g.fillRect(0, 0, 1024, 256); let s = 77; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 4; i++) { const c = 256 * i + 128, w = g.createLinearGradient(c - 128, 0, c + 128, 0); w.addColorStop(0, 'rgba(0,0,0,.55)'); w.addColorStop(0.5, 'rgba(0,0,0,0)'); w.addColorStop(1, 'rgba(0,0,0,.55)'); g.fillStyle = w; g.fillRect(c - 128, 0, 256, 256); } for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(0,0,0,${(0.05 + 0.13 * rnd()).toFixed(2)})`; g.fillRect(rnd() * 1024, 0, 1 + 3 * rnd(), 256); } for (let i = 0; i < 90; i++) { const x = rnd() * 1024, y = rnd() * 256, r = 10 + 34 * rnd(), q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(0,0,0,${(0.22 * rnd()).toFixed(2)})`); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); } g.fillStyle = 'rgba(0,0,0,.5)'; for (const y of [2, 84, 158]) g.fillRect(0, y, 1024, 4); } const heatMap = new THREE.CanvasTexture(ramp); heatMap.colorSpace = THREE.SRGBColorSpace;
  bells.forEach((b) => { b.material.emissive = new THREE.Color(1, 1, 1); b.material.emissiveMap = heatMap; b.material.emissiveIntensity = 0; b.material.needsUpdate = true; }); let heat = 0;
  const c2 = new THREE.PerspectiveCamera(60, 1, 0.4, 40000), a7 = V(0, 0, 0), b7 = V(0, 0, 0), u7 = V(0, 0, 0), aim = V(0, 0, 0), dir = V(0, 0, 0), sun0 = { c: new THREE.Color(), i: 1 }; let on = false, pair = null, rt2 = null, skyAt = null, dist = 0, look = null;
  const mix = engine.passMaterial(`uniform sampler2D tA, tB; uniform float uGap; void main(){ vec3 c = vUv.x < .5 ? texture2D(tA, vec2(vUv.x + .25, vUv.y)).rgb : texture2D(tB, vec2(vUv.x * 2. - 1., vUv.y)).rgb; gl_FragColor = vec4(c * step(uGap, abs(vUv.x - .5)), 1.); }`, { tA: v(null), tB: v(null), uGap: v(0.001) });
  const f0 = seat.fog, haze = { ...f0, density: f0.density * 0.5, color: [0.30, 0.42, 0.62].map((x) => x * (f0.color[0] + f0.color[1] + f0.color[2]) / 3 * 1.6), sun: f0.sun.map((x) => x * 0.25) };
  function ring(o) { let r = 0; const p = V(0, 0, 0); st.rocket.updateMatrixWorld(true); o.traverse((x) => { if (!x.isMesh) return; const P = x.geometry.attributes.position, I = x.geometry.index; for (let i = 0; i < I.count; i += 7) { p.fromBufferAttribute(P, I.getX(i)).applyMatrix4(x.matrixWorld); st.rocket.worldToLocal(p); if (p.y > SPLIT - 2.5 && p.y < SPLIT + 0.2) { const d = Math.hypot(p.x, p.z); if (d < 5) r = Math.max(r, d); } } }); return r || 4; }

  // ---- the cameras
  const view = {
    4(c, S) { // from the sunny side: from the shore while she is low, then from an aircraft at 14 km: the line of sight is true, the distance is not (a 90 m rocket 60 km away has no perspective left to see)
      const M = S.met, high = M > 100, x = range(M), cross = high ? 52 : 13, along = x - (high ? 112 : 9), up = S.alt - (high ? 14 : 0), D = 3000; dir.copy(SIDE).multiplyScalar(cross).addScaledVector(AHEAD, along); dir.y = up; dist = dir.length() * 1000; dir.normalize();
      const tall = high ? lerp(275, 340, smooth(M, 136.4, 146)) + 180 * smooth(M, 151, 157) : lerp(330, 300, smooth(M, 56, 69)), t = S.t; aim.set(0, high ? -60 : -20, 0); st.rocket.localToWorld(aim); const w = tall * 0.012; aim.x += w * (Math.sin(t * 1.9) + 0.5 * Math.sin(t * 5.3 + 1)); aim.y += w * (Math.sin(t * 2.3 + 2) + 0.5 * Math.sin(t * 4.7)); c.position.copy(aim).addScaledVector(dir, -D); c.up.set(0, 1, 0); c.lookAt(aim); return 2 * Math.atan(tall / 2 / D) * DEG; },
    5(c) { hullMount(c, st, HULL); dist = 60; return HULL.fov; },
    7(c) { a7.set(Math.sin(3.2) * 4.0, SPLIT - 0.62, -Math.cos(3.2) * 4.0); b7.set(0.1 * a7.x, SPLIT - 6.2, 0.1 * a7.z); u7.set(a7.x, 0, a7.z).normalize().transformDirection(st.rocket.matrixWorld); st.rocket.updateMatrixWorld(true); st.rocket.localToWorld(a7); st.rocket.localToWorld(b7); c.position.copy(a7); c.up.copy(u7); c.lookAt(b7); c.up.set(0, 1, 0); dist = 55; return 82; },
    6(c) { hullMount(c, st, { ...TAIL, on: frame }); dist = 50; return TAIL.fov; },
  };
  const eye = (n) => (n === 4 ? (n && st.rocket.position.y > 0 && lastM < 100 ? 0.02 : 14) : null); let lastM = 0;
  function sky(S, n) { // the air between this camera and the ship is not the air around the ship
    const k = seat.live, want = eye(n); if (k.params.altitude !== skyAt) { sun0.c.copy(k.sunColor); sun0.i = k.sunIntensity; } if (want == null) { if (skyAt != null) { k.set({ altitude: Math.max(0, S.alt) }); skyAt = null; sun0.c.copy(k.sunColor); sun0.i = k.sunIntensity; } return; }
    if (k.params.altitude !== want) k.set({ altitude: want }); skyAt = want; st.sun.color.copy(sun0.c); st.sun.intensity = sun0.i; }
  function over(e, { color }) { // two pictures side by side: the first is the middle of the whole picture, the second is drawn here
    if (!pair) return null; const r = e.renderer, w = Math.max(2, e.W >> 1), h = e.H, s = e.q.msaa; if (!rt2 || rt2.width !== w || rt2.height !== h || rt2.samples !== s) { rt2?.dispose(); rt2 = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: s, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); }
    c2.fov = view[pair[1]](c2); c2.aspect = w / h; c2.near = 0.4; c2.updateProjectionMatrix(); c2.updateMatrixWorld(true); const a = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.setRenderTarget(rt2); r.render(st.scene, c2); r.shadowMap.autoUpdate = a;
    const out = e.surface('launch', 1); mix.uniforms.tA.value = color.texture; mix.uniforms.tB.value = rt2.texture; mix.uniforms.uGap.value = 1.5 / e.W * Math.max(1, e.H / 720); e.pass(mix, out); return out; }

  // near the pad the smoke and the flame are those of the film. They light the air so strongly that from a kilometre up everything under the ship turns brown: by then they have given way to the exhaust above
  const blend = engine.passMaterial('uniform sampler2D tA, tB; uniform float uK; void main(){ gl_FragColor = vec4(mix(texture2D(tA, vUv).rgb, texture2D(tB, vUv).rgb, uK), 1.); }', { tA: v(null), tB: v(null), uK: v(0) });
  const thinned = (film) => (e, a) => { const w = blend.uniforms.uK.value = smooth(lastM, 11.5, 15.5); if (w >= 1) return null; const x = film(e, a); if (!x || w <= 0) return x; const out = e.surface('launch2', 1); blend.uniforms.tA.value = x.texture; blend.uniforms.tB.value = a.color.texture; e.pass(blend, out); return out; };

  // the cloud she climbs through, as in the cabin: near parts of the hull stay clear, the rest and the ground go white. It hides the jump in time
  const rush = createCloudRush(); rush.u.uHole.value = 1; const FWD = V(0, 0, -1), up1 = V(0, 1, 0); st.scene.add(rush.mesh);
  function cloud(dt, S, n) { const w = n === 4 ? 0 : (S.white || 0) * (S.t < 25 ? 0.6 : 1); rush.update(dt, S.t + 100, w, THREE.MathUtils.clamp(S.vel || 0, 40, 190) * 0.55); if (w <= 0.004) return; const thick = smooth(w, 0.55, 1); st.sun.intensity *= 1 - thick; engine.look.exposure = lerp(engine.look.exposure, 1.5, thick); /* no sun in there, and the hull as grey as on the other side */ const c = engine.camera, k = 1 / engine.look.exposure, A = st.light.ambient; rush.mesh.position.copy(c.position); up1.set(0, 1, 0).applyQuaternion(st.rocket.quaternion); rush.mesh.quaternion.setFromUnitVectors(FWD, up1);
    const a = (A.r + A.g + A.b) / 3; rush.u.uL.value.copy(st.light.sunDir).applyQuaternion(rush.mesh.quaternion.clone().invert()); rush.u.uSun.value.setRGB(1, 0.95, 0.88).multiplyScalar(0.62 * k); rush.u.uSky.value.setRGB(A.r, A.g, A.b).multiplyScalar(0.42 * k / a); }
  const farsky = createFarSky(st.scene, seat.live.object3D.children.find((o) => o.isMesh), { when: () => on && !longNow }); let longNow = false;

  const api = {
    veil(S) { st.flame.uFlC.value.multiplyScalar(1 - smooth(S.white || 0, 0.55, 1)); }, // after the effects: the fire does not light the hull through the thick of the cloud
    thinned, get distance() { return dist; }, able: (n, S) => (n === 5 ? true : n === 4 || n === 6 ? S.met < GONE : n === 7 ? S.t > LIGHT - 0.2 : false),
    enter() { on = true; st.sea.set({ color: [0.016, 0.060, 0.090] }); heat = AT.staging + 1.1 < 0 ? 0 : heat; look = engine.look; end.visible = true; }, leave(S) { if (!on) return; on = false; if (S.alt < 3.2) st.mist.object3D.visible = true; pair = null; st.sea.set({ color: [0.004, 0.022, 0.032] }); if (skyAt != null) sky(S, 0); skyAt = null; end.visible = gas.root.visible = fire.mesh.visible = rush.mesh.visible = left.mesh.visible = false; st.lower.matrixAutoUpdate = true; st.lower.position.set(0, 0, 0); st.lower.quaternion.identity(); st.lower.scale.setScalar(1); st.lower.updateMatrix(); },
    // after outside.update(): S is the ship's state, n the camera, two: the camera whose picture stands beside it
    fly(dt, S, n, two) {
      const p = S.t, g = gap(p), far = S.met > GONE, c = engine.camera; look = engine.look; lastM = S.met; st.lower.visible = !far; st.engines.visible = p > LETGO - 0.3;
      // the first stage keeps its speed, turns a little, and is left behind
      const a = 0.010 * Math.max(0, p - LETGO) ** 1.7; q.setFromAxisAngle(aim.set(0.8, 0, 0.6), a); frame.matrix.makeTranslation(0, -g, 0).multiply(m.makeTranslation(piv.x, piv.y, piv.z)).multiply(m.makeRotationFromQuaternion(q)).multiply(m.makeTranslation(-piv.x, -piv.y, -piv.z)); st.lower.matrixAutoUpdate = false; st.lower.matrix.copy(shiftA).multiply(frame.matrix).multiply(shiftB); st.lower.matrixWorldNeedsUpdate = true;
      const th = S.stage === 2 ? S.thrust || 0 : 0, was = p > LIGHT + 4 ? 1 : 0; heat = dt === 0 && was && th > 0.2 ? th : heat + (th - heat) * (1 - Math.exp(-dt * (th > heat ? 0.9 : 0.28))); bells.forEach((b) => { b.material.emissiveIntensity = 3.2 * heat * heat; });
      gas.root.visible = p > LETGO && p < LETGO + 7; gas.u.uT.value = p - LETGO; gas.u.uSun.value.copy(st.sun.color).multiplyScalar(st.sun.intensity);
      if (S.alt < 3.2) { const f = st.rocket.position; st.frameSun(f.x, f.y + 60, f.z, 62); }
      // the exhaust: from the rocket one looks along it, through ten times as much, so it is made thinner there
      sky(S, n); engine.look.fov = view[n](c, S); const low = S.alt < 3.2, away = low ? smooth(S.t, 11.5, 15.5) : 1; fire.mesh.visible = false; if (low) st.mist.object3D.visible = S.t < 10; if (!low || away > 0) { trails.forEach((o) => { o.visible = false; }); fire.set({ alt: S.alt, stage: S.stage, thrust: S.thrust || 0, t: S.t + 100, gain: n === 4 ? (S.stage === 2 ? 0.75 : 0.9) : S.stage === 2 ? 0.05 : low ? 0.5 * away : 0.17, axis: n === 4 || S.stage === 1 ? 1 : n === 7 ? 0.22 : 0.6, steps: n === 4 ? 44 : 15 }); } left.set(S.t, low && n > 4 ? smooth(S.t, 11.5, 14.5) : 0, st.sun); const long = longNow = n === 4; look.near = long ? 400 : n === 7 ? 0.12 : 0.4; look.fog = low ? haze : seat.fog; look.bloom = low ? 0.035 : 0.09; look.exposure = long ? (S.met > 100 ? 0.9 : 0.8) : low ? 0.9 * (1 - smooth(S.t, -2.6, -0.8)) + lerp(0.8, 1.3, smooth(S.t, 3, 9)) + 1.3 * smooth(S.t, 12, 17) : 0.8; pair = two || null; look.over = pair ? over : null; if (!long) engine.shake(0.10 * (S.thrust || 0)); c.updateMatrixWorld(true); cloud(dt, S, n);
    },
    dispose() { rush.dispose(); rush.mesh.removeFromParent(); rt2?.dispose(); mix.dispose(); blend.dispose(); gas.dispose(); fire.dispose(); left.dispose(); farsky.dispose(); heatMap.dispose(); end.traverse((o) => o.geometry?.dispose()); },
  };
  { // build the shaders now: the first separation must not stall the picture
    const r = engine.renderer, was = r.getRenderTarget(), L = [end, gas.root, fire.mesh, left.mesh, st.engines, st.lower], vis = L.map((o) => o.visible); L.forEach((o) => { o.visible = true; }); if (engine.rt?.main) r.setRenderTarget(engine.rt.main); try { r.compile(st.scene, c2); } catch { /* they are built when first seen */ } r.setRenderTarget(was); L.forEach((o, i) => { o.visible = vis[i]; }); for (const m of [mix, blend]) try { engine.pass(m, engine.surface('launch2', 1)); } catch { /* the same */ } }
  return api;
}
