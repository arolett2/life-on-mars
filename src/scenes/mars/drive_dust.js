// What the wheels throw up. There is almost no air here: grains leave the tyre in clean arcs, all of them the same shape, and are down again a second later. Only the finest dust hangs about, low and thin.
// Two buffers, each one draw call, moved by the graphics card: sheets of grains (every quad a handful of them) and the fine haze.
import * as THREE from 'three';
import { FOG_GLSL } from './light.js';
const HASH = 'float h1(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); } vec2 h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }';
const NOISE = 'float n1(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); }';

export function createDust(ctx, light) {
  const low = ctx.quality === 'low', group = new THREE.Group(); group.name = 'drive_dust'; const uni = { uSunC: { value: new THREE.Color() }, uAmb: { value: new THREE.Color() } };
  const pool = (n, vert, frag, order) => {
    const g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1)); g.instanceCount = 0; const A = ['aP', 'aV', 'aS'].map((k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; });
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: uni, vertexShader: vert, fragmentShader: frag }), m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = order; m.visible = false; group.add(m);
    let head = 0, used = 0, from = -1, count = 0, last = -99; return { m, g, mat, put(P, Q, S, t) { A[0].array.set(P, head * 4); A[1].array.set(Q, head * 4); A[2].array.set(S, head * 4); if (from < 0) from = head; count++; head = (head + 1) % n; used = Math.min(n, used + 1); last = Math.max(last, t + S[1]); },
      flush(t) { m.visible = t < last; g.instanceCount = used; if (from < 0) return; for (const a of A) { a.clearUpdateRanges(); if (count >= n) a.addUpdateRange(0, n * 4); else { const e = Math.min(count, n - from); a.addUpdateRange(from * 4, e * 4); if (count > e) a.addUpdateRange(0, (count - e) * 4); } a.needsUpdate = true; } from = -1; count = 0; } }; };
  // aP: start, time. aV: speed, seed. aS: size, life, ground height, how thick
  const grains = pool(low ? 700 : 2600, `attribute vec4 aP, aV, aS; varying vec2 vU; varying vec4 vK; varying vec3 vW; uniform float uTime;
    void main(){ float t = uTime - aP.w, k = t / aS.y; if (t < 0. || k > 1.) { gl_Position = vec4(2., 2., 2., 1.); return; } vec3 p = aP.xyz + aV.xyz * t; p.y -= 1.855 * t * t; vec3 v = aV.xyz; v.y -= 3.71 * t;
      vec4 mv = viewMatrix * vec4(p, 1.); vec2 d = (viewMatrix * vec4(v, 0.)).xy; float sp = length(d); d = sp > .05 ? d / sp : vec2(0., 1.); float s = aS.x * (.7 + 2.3 * min(t, 1.4)), st = 1. + min(sp * .16, 1.8); vec2 q = position.xy * s; q.y *= st; mv.xy += vec2(d.y, -d.x) * q.x + d * q.y;
      vU = position.xy + .5; vW = p; float g = smoothstep(-.03, .10, p.y - aS.z); vK = vec4(aV.w, smoothstep(0., .03, t) * g * smoothstep(.25, 1.1, -mv.z), aS.w, clamp(s / max(-mv.z, .1), 0., 1.)); gl_Position = projectionMatrix * mv; }`,
    `varying vec2 vU; varying vec4 vK; varying vec3 vW; uniform vec3 uSunC, uAmb; ${FOG_GLSL} ${HASH}
    void main(){ vec2 c = vU - .5; float r = length(c) * 2.; if (r > 1.) discard; // specks, and between them the veil of those too small to see
      float a = 0., N = 19.; for (int l = 0; l < 2; l++) { vec2 q = vU * N + vK.x * 91.7, i = floor(q), o = h2(i + vK.x * 37.), f = fract(q) - .25 - o * .5; float big = .10 + .20 * h1(i + 7.3); a += (1. - smoothstep(big * .55, big, length(f))) * step(h1(i + 3.1), .62 * (1. - r * r)); N = 37.; }
      float veil = (1. - r) * (1. - r) * .34, far = smoothstep(.16, .05, vK.w); a = mix(min(a, 1.) * .42 * (1. - r) + veil * 1.1, veil * 1.9, far) * vK.y * vK.z; if (a < .004) discard;
      vec3 v = normalize(vW - cameraPosition); float mu = max(dot(v, uFogSunDir), 0.); vec3 col = vec3(.33, .215, .148) * (uSunC * (.08 + .12 * pow(mu, 5.)) + uAmb * .75); vec4 fg = fogAt(vW); gl_FragColor = vec4(mix(col, fg.rgb, fg.a), a); }`, 7);
  const haze = pool(low ? 90 : 260, `attribute vec4 aP, aV, aS; varying vec2 vU; varying vec4 vK; varying vec3 vW; uniform float uTime;
    void main(){ float t = uTime - aP.w, k = t / aS.y; if (t < 0. || k > 1.) { gl_Position = vec4(2., 2., 2., 1.); return; } vec3 p = aP.xyz + aV.xyz * (1. - exp(-1.9 * t)) / 1.9 + vec3(.32, 0., -.18) * t * .5; p.y = max(aS.z + .12, p.y - .035 * t * t); float s = aS.x * (.5 + 1.5 * sqrt(k)); vec4 mv = viewMatrix * vec4(p, 1.); mv.xy += position.xy * s * vec2(1., .55);
      vU = position.xy; vW = p; vK = vec4(aV.w, smoothstep(0., .10, k) * pow(1. - k, 1.4) * smoothstep(.8, 3.2, -mv.z), aS.w, clamp((p.y - aS.z) / (s * .3), 0., 1.)); gl_Position = projectionMatrix * mv; }`,
    `varying vec2 vU; varying vec4 vK; varying vec3 vW; uniform vec3 uSunC, uAmb; ${FOG_GLSL} ${HASH} ${NOISE}
    void main(){ float r = length(vU) * 2., n = n1(vU * 2.6 + vK.x * 40.) * .65 + n1(vU * 7. + vK.x * 80.) * .35, a = smoothstep(1., .0, r + (n - .5) * .7) * vK.y * vK.z; if (a < .003) discard; vec3 v = normalize(vW - cameraPosition); float mu = max(dot(v, uFogSunDir), 0.); vec3 col = vec3(.40, .26, .17) * (uSunC * (.13 + .22 * pow(mu, 6.)) + uAmb); vec4 fg = fogAt(vW); gl_FragColor = vec4(mix(col, fg.rgb, fg.a), a); }`, 6);
  const rnd = (a = 1) => (Math.random() - 0.5) * 2 * a, owe = [0, 0, 0, 0], oweH = [0, 0, 0, 0], M = low ? 0.35 : 1;

  /** One wheel for one picture. at: where it stands; v: how the axle moves; f: the way the wheel points; go: speed of the rim against the ground */
  function wheel(i, w, v, fx, fz, dt, t) {
    const L = w.g.loose, sp = Math.hypot(v.x, v.z), rim = Math.abs(w.turn) * 0.46, dig = w.dig, side = w.slide; if (w.air || L < 0.03) return; const rate = L * (Math.max(0, sp - 1.5) * 6.5 + side * 34 + dig * 60) * M; owe[i] += Math.min(rate, 330) * dt; const y = w.at.y; let n = Math.min(26, Math.floor(owe[i])); owe[i] -= Math.floor(owe[i]);
    const dir = Math.sign(w.turn) || 1, out = Math.hypot(v.x, v.z) || 1; for (; n > 0; n--) { const back = dt * Math.random(), k = Math.random(), a = 0.35 + 0.75 * k; // up the back of the tyre, each grain at its own angle
      const e = (0.10 + 0.30 * Math.random()) * Math.max(rim, 1.5) + dig * 2.2 * Math.random(), up = Math.sin(a) * e + side * 0.13 * Math.random() + 0.15, bk = Math.cos(a) * e * dir, sw = side * (0.15 + 0.5 * Math.random()), vx = v.x * (0.55 + 0.25 * k) - fx * bk + (v.x / out) * sw + fz * rnd(0.35), vz = v.z * (0.55 + 0.25 * k) - fz * bk + (v.z / out) * sw - fx * rnd(0.35);
      const s = 0.13 + 0.17 * Math.random(), life = Math.min(2.2, 2 * up / 3.71 + 0.12); grains.put([w.at.x - v.x * back + fz * rnd(0.17) - fx * 0.25 * dir, y + 0.05 + 0.1 * k, w.at.z - v.z * back - fx * rnd(0.17) - fz * 0.25 * dir, t - back], [vx, up, vz, Math.random()], [s, life, y, 0.34 + 0.40 * Math.random()], t); }
    oweH[i] += L * (Math.max(0, sp - 2.5) * 0.22 + side * 1.9 + dig * 3) * dt * (low ? 0.4 : 1); if (oweH[i] >= 1) { oweH[i] %= 1; haze.put([w.at.x + rnd(0.2), y + 0.22, w.at.z + rnd(0.2), t], [v.x * 0.30 - fx * 0.5 + rnd(0.5), 0.25 + 0.5 * Math.random(), v.z * 0.30 - fz * 0.5 + rnd(0.5), Math.random()], [0.9 + 0.07 * sp + 0.6 * Math.random(), 2.6 + 2.6 * Math.random(), y, 0.075 + 0.008 * Math.min(sp, 12) + 0.024 * Math.min(side, 5)], t); } }
  /** A landing: a low ring of grains out from under every wheel */
  function burst(w, v, k, t) { if (w.g.loose < 0.03) return; const y = w.at.y, n = Math.round((26 + 70 * k) * w.g.loose * M); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, e = (0.5 + 2.6 * Math.random()) * (0.5 + k), up = (0.3 + 1.5 * Math.random() * Math.random()) * (0.5 + 0.9 * k); grains.put([w.at.x + Math.cos(a) * 0.25, y + 0.04, w.at.z + Math.sin(a) * 0.25, t], [Math.cos(a) * e + v.x * 0.55, up, Math.sin(a) * e + v.z * 0.55, Math.random()], [0.15 + 0.2 * Math.random(), 2 * up / 3.71 + 0.12, y, 0.4 + 0.35 * Math.random()], t); }
    for (let i = 0; i < 2; i++) haze.put([w.at.x + rnd(0.4), y + 0.2, w.at.z + rnd(0.4), t], [v.x * 0.35 + rnd(1.2), 0.3, v.z * 0.35 + rnd(1.2), Math.random()], [1.3 + k, 3 + 2 * Math.random(), y, 0.10 + 0.06 * k], t); }
  const update = (t) => { uni.uSunC.value.copy(light.sun.color).multiplyScalar(light.sun.intensity); uni.uAmb.value.setRGB(...light.fog.color).multiplyScalar(0.55); grains.flush(t); haze.flush(t); };
  return { group, wheel, burst, update, dispose() { for (const p of [grains, haze]) { p.g.dispose(); p.mat.dispose(); } } };
}
