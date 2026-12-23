// Rocket exhaust (ray-marched, additive over the scene, with the pad cloud as lit particles) and re-entry plasma.
import * as THREE from 'three';
import { U, v3, col, load, NOISE, noopCompile } from './common.js';
import { Puffs, lightFrom } from './puffs.js';

const TYPES = {
  launch: { core: [1.0, 0.62, 0.30], edge: [1.0, 0.30, 0.07], gain: 15, len: 30, diamonds: 0.45, r: 0.9, light: [1, 0.55, 0.25], smoke: 1 },
  methalox: { core: [0.78, 0.84, 1.0], edge: [0.62, 0.42, 0.62], gain: 6, len: 20, diamonds: 1.3, r: 0.6, light: [0.8, 0.7, 1], smoke: 0.4 },
  rcs: { core: [0.85, 0.90, 1.0], edge: [0.55, 0.65, 0.9], gain: 0.6, len: 5, diamonds: 0, r: 0.05, light: [0.8, 0.9, 1], smoke: 0 } };

export function createPlume(opts = {}) {
  const K = TYPES[opts.type || 'launch'], p = { throttle: 1, altitude: 0, scale: 1, groundY: null, smoke: 1, ...opts };
  const R = p.nozzleRadius ?? K.r, noz = p.nozzles || [[0, 0, 0]], light = lightFrom(p);
  const u = { tN: U(load('noise3.bin').tex), uT: U(0), uTh: U(1), uR: U(R), uLen: U(K.len * R), uEx: U(0), uG: U(-1e4), uGain: U(K.gain), uDi: U(K.diamonds), uCore: U(new THREE.Vector3(...K.core)), uEdge: U(new THREE.Vector3(...K.edge)), uSeed: U(0) };
  const mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `out vec3 vP, vC; out vec4 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); mat4 im = inverse(modelMatrix); vP = position; vC = (im * vec4(cameraPosition, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `precision highp float; precision highp sampler3D; in vec3 vP, vC; layout(location=0) out vec4 o; uniform sampler3D tN; uniform float uT, uTh, uR, uLen, uEx, uG, uGain, uDi; uniform vec3 uCore, uEdge; ${NOISE}
    void main(){ vec3 d = normalize(vP - vC); float far = length(vP - vC); // the carrier is a frustum round the jet; march its inside
      vec2 q = d.xz; float W = RW; float a = dot(q, q), b = dot(vC.xz, q), c = dot(vC.xz, vC.xz) - W*W, h = b*b - a*c; if (h < 0.) discard; h = sqrt(h); float t0 = max((-b - h) / a, 0.), t1 = min((-b + h) / a, far);
      float ya = (.0 - vC.y) / d.y, yb = (max(-uLen, uG) - vC.y) / d.y; t0 = max(t0, min(ya, yb)); t1 = min(t1, max(ya, yb)); if (t1 <= t0) discard;
      const float N = 44.; float dt = (t1 - t0) / N, t = t0 + dt * h21(gl_FragCoord.xy + fract(uT) * 61.); vec3 L = vec3(0.); float A = 0.;
      for (float i = 0.; i < N; i++, t += dt) { vec3 p = vC + d * t; float y = max(-p.y / uR, 0.), r = length(p.xz) / uR; float x = y / (uLen / uR); // jet radius: pinched at sea level, ballooning in thin air
        float w = mix(1. + .02 * y, 1. + 1.0 * sqrt(y) * uEx + y * .10 * uEx, uEx) * mix(1., .96 + .08 * cos(y * 1.05), 1. - uEx); if (uG > -1e3) { float g = (p.y - uG) / uR; w += 2.2 * exp(-g * .9); }
        float e = r / w; if (e > 1.8) continue; float lim = smoothstep(RW / uR, RW / uR * .72, r); vec3 np = vec3(p.x, p.y + uT * uR * 34., p.z) / uR * .13; float n = texture(tN, np).r * .6 + texture(tN, np * vec3(2.6, 1.3, 2.6) + .3).g * .4; float turb = smoothstep(.5, 6., y); float edge = 1. - smoothstep(.62, 1.05 + .35 * turb, e + (n - .5) * 1.1 * turb);
        float fall = exp(-x * mix(2.6, 3.4, uEx)) * smoothstep(1., .65, x); float core = exp(-e * e * 3.2) * exp(-y * .10);
        float sp = 2.6 + uEx * 5.; float ph = fract(y / sp + .02); float dia = 0.; if (uDi > 0.) { float k = floor(y / sp); float cx = abs(ph - .5) * 2.; dia = exp(-pow(e * (1.8 + 3.2 * cx), 2.) * 1.6) * smoothstep(1., .0, cx) * exp(-y * .11) * uDi * (1. - uEx); }
        dia *= smoothstep(1., .6, x) * fall * 2.; edge *= lim; float den = edge * fall / mix(w * w, w * 1.6, uEx * .5) * (.45 + 1.1 * n * turb + .35); vec3 c2 = mix(uEdge, uCore, clamp(core * 1.5 + dia, 0., 1.)); L += c2 * (den * (.35 + 2.6 * core) + dia * edge * 2.4 + .8 * exp(-y * 2.2) * edge) * dt / uR; A += den * dt / uR; }
      o = vec4(min(L * uGain * uTh, vec3(120.)), clamp(1. - exp(-A * .5), 0., .75) * uTh); if (max(o.r, o.b) < .0005) discard; }`,
    defines: { RW: (R * 9).toFixed(4) } });
  mat.onBeforeCompile = noopCompile;
  const object3D = new THREE.Group(), geo = new THREE.CylinderGeometry(R * 9, R * 9, K.len * R, 24, 1); geo.translate(0, -K.len * R / 2, 0);
  const flames = noz.map((n) => { const m = new THREE.Mesh(geo, mat); m.position.set(...n); m.frustumCulled = false; m.renderOrder = 60; object3D.add(m); return m; }); object3D.scale.setScalar(p.scale);
  const cen = new THREE.Vector3(); noz.forEach((n) => cen.add(v3(n))); cen.divideScalar(noz.length); const spread = Math.max(R, ...noz.map((n) => v3(n).distanceTo(cen) + R));
  const smoke = K.smoke && p.smoke ? new Puffs({ count: p.count || 900, light, albedo: [0.86, 0.85, 0.84], soft: 2, sigma: 1.15 }) : null; if (smoke) { object3D.add(smoke.mesh); smoke.u.uFire.value.set(...K.light).multiplyScalar(0); }
  let th = 0, emit = 0; const api = { object3D, ready: Promise.all([load('noise3.bin').ready, load('puff.webp').ready]), light: 0, lightColor: col(K.light), smoke,
    update(dt, t, camera) { u.uT.value = t % 997; th += (p.throttle - th) * Math.min(1, dt * 3.5); const fl = 0.86 + 0.14 * Math.sin(t * 47) * Math.sin(t * 31.7) + 0.08 * Math.sin(t * 113); api.light = th * fl; u.uTh.value = th * fl; flames.forEach((m) => { m.visible = th > 0.01; });
      u.uEx.value = THREE.MathUtils.smoothstep(p.altitude, 4, 60) * (opts.type === 'rcs' ? 1 : 0.95); const g = p.groundY; u.uG.value = g == null ? -1e4 : g;
      if (smoke) { smoke.u.uFire.value.set(...K.light).multiplyScalar(th * fl * 26 * K.smoke); smoke.u.uFireR.value = spread * 5 * p.scale; object3D.localToWorld(smoke.u.uFireP.value.set(cen.x, g == null ? -K.len * R * 0.5 : Math.max(g * 0.6, -K.len * R * 0.5), cen.z));
        if (g != null && th > 0.02) { smoke.floor = object3D.localToWorld(new THREE.Vector3(0, g, 0)).y; emit += dt * th * (p.rate ?? 135); const s = p.scale, w = object3D.getWorldPosition(new THREE.Vector3()); while (emit > 1) { emit--; const a = Math.random() * 6.2832, trench = p.trench ? (Math.random() < 0.7 ? 1 : 0) : 0; const dx = trench ? Math.sign(Math.cos(a)) * p.trench[0] + (Math.random() - 0.5) * 0.5 : Math.cos(a), dz = trench ? Math.sign(Math.cos(a)) * p.trench[1] + (Math.random() - 0.5) * 0.5 : Math.sin(a); const v = (14 + 26 * Math.random()) * Math.sqrt(spread) * s * 0.75, hot = Math.random() < 0.35;
            smoke.emit({ x: w.x + (cen.x + dx * spread * 1.6) * s, y: smoke.floor + (0.5 + Math.random() * 1.2) * spread * s, z: w.z + (cen.z + dz * spread * 1.6) * s, vx: dx * v, vy: (1 + Math.random() * 5) * s * (hot ? 2.2 : 1), vz: dz * v, size: (0.7 + Math.random() * 0.9) * spread * s, grow: (1.0 + Math.random() * 1.3) * Math.sqrt(spread) * s, life: 4 + Math.random() * 4.5, drag: 0.85, lift: hot ? 2.2 : 0.9, alpha: 1, hold: 0.55, tone: 0.72 + Math.random() * 0.28 }); } }
        smoke.wind.copy(v3(p.wind, [1.2, 0, 0.4])); smoke.update(dt, t, camera, object3D); } },
    set(o) { Object.assign(p, o); if (smoke) lightFrom(p, smoke.light); }, dispose() { mat.dispose(); geo.dispose(); smoke?.dispose(); } };
  return api;
}

export function createPlasma(opts = {}) {
  const p = { width: 1.4, height: 1, depth: 1.2, intensity: 1, flow: [0.25, 1], ...opts };
  const u = { tN: U(load('noise3.bin').tex), uT: U(0), uI: U(p.intensity), uF: U(new THREE.Vector2(...p.flow).normalize()), uS: U(new THREE.Vector3(p.width, p.height, p.depth)) };
  const mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `out vec3 vP, vC; void main(){ vP = position; vC = (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `precision highp float; precision highp sampler3D; in vec3 vP, vC; layout(location=0) out vec4 o; uniform sampler3D tN; uniform float uT, uI; uniform vec2 uF; uniform vec3 uS; ${NOISE}
    void main(){ vec3 d = normalize(vP - vC); vec3 inv = 1. / d, B = vec3(uS.x * 1.5, uS.y * 1.5, 0.), A = vec3(-uS.x * 1.5, -uS.y * 1.5, -uS.z); vec3 ta = (A - vC) * inv, tb = (B - vC) * inv, mn = min(ta, tb), mx = max(ta, tb); float t0 = max(max(max(mn.x, mn.y), mn.z), 0.), t1 = min(mx.x, min(mx.y, mx.z)); if (t1 <= t0) discard;
      const float N = 26.; float dt = (t1 - t0) / N, t = t0 + dt * (.35 + .3 * h21(gl_FragCoord.xy + fract(uT * 3.) * 37.)); vec3 L = vec3(0.); vec2 g = vec2(-uF.y, uF.x); float sc = 1. / max(uS.x, uS.y);
      for (float i = 0.; i < N; i++, t += dt) { vec3 p = vC + d * t; float z = -p.z / uS.z; vec2 s = vec2(dot(p.xy, uF), dot(p.xy, g)) * sc; const float sp = 3.4; /* one speed: shear between depths would wind up into noise */ vec3 w = vec3(s.y * 1.3 + z * .15, s.x * .26 - uT * sp * .25, z * .16 + uT * .05); float wob = (texture(tN, vec3(s.x * .5 - uT * .9, z, uT * .2) * .6).b - .5) * .12;
        float f1 = texture(tN, w * vec3(1., 1., 1.) + wob).b, f2 = texture(tN, w * vec3(2.6, 1.1, 1.1) + .4 + wob * 2.).b, f3 = texture(tN, w * vec3(5.3, 1.5, 1.2) + .7).b; float fil = pow(clamp(1. - abs(f1 + (f2 - .5) * .5 + (f3 - .5) * .22 - .5) * 3.4, 0., 1.), 4.); float body = pow(smoothstep(.36, .74, f1 * .5 + f2 * .32 + f3 * .18), 1.6);
        float sheath = exp(-z * 2.6); float lead = smoothstep(1.1, -.6, s.x); // hottest at the leading edge
        vec3 hot = mix(vec3(1., .15, .02), vec3(1., .30, .13), lead), wh = vec3(1., .70, .55), pk = vec3(.95, .20, .32); vec3 c = mix(hot, pk, smoothstep(.35, .9, z) * .75); L += (c * (.07 + 1.9 * body) * (.35 + .9 * lead) + mix(c, wh, .75) * fil * (2.2 + 4.5 * lead) * smoothstep(0., .1, z)) * (sheath + .22) * dt / uS.z; }
      float I = uI * uI; float pulse = .82 + .18 * vn(vec2(uT * 9., 3.)) + .12 * vn(vec2(uT * 31., 7.)); L *= I * pulse * .30; o = vec4(min(L, vec3(60.)), clamp(I * .85, 0., .85)); }` });
  mat.onBeforeCompile = noopCompile; const geo = new THREE.BoxGeometry(p.width * 3, p.height * 3, p.depth).translate(0, 0, -p.depth / 2), mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = -100; const object3D = new THREE.Group(); object3D.add(mesh);
  const n1 = (x) => { const i = Math.floor(x), f = x - i, h = (k) => { const s = Math.sin(k * 127.1) * 43758.5453; return s - Math.floor(s); }; return h(i) + (h(i + 1) - h(i)) * f * f * (3 - 2 * f); };
  const api = { object3D, ready: load('noise3.bin').ready, light: 0, lightColor: new THREE.Color(1, 0.42, 0.22), update(dt, t) { u.uT.value = t % 500; const I = p.intensity ** 2; api.light = I * (0.55 + 0.45 * n1(t * 8) + 0.35 * n1(t * 23 + 9)); api.lightColor.setRGB(1, 0.36 + 0.14 * n1(t * 5), 0.16 + 0.16 * n1(t * 3.1 + 4)); mesh.visible = p.intensity > 0.005; },
    set(o) { Object.assign(p, o); u.uI.value = p.intensity; u.uF.value.set(...p.flow).normalize(); }, dispose() { mat.dispose(); geo.dispose(); } };
  return api;
}
