// Small things in the air: cold vapour sliding down the tanks, deluge water, plates of ice shaken off the frost bands. All paths are worked out in the vertex shader from the clock alone.
import * as THREE from 'three';
import { rng } from './lobes.js';
const v = (value = null) => ({ value });

export function createBits(st, billow, motion) {
  const { scene, rocket } = st, R = rng(1931), root = new THREE.Group(); root.name = 'launch bits'; scene.add(root);
  const L = { uT: v(0), uTime: v(0), uSun: v(st.light.sunDir), uSunC: v(new THREE.Vector3()), uAmb: v(new THREE.Vector3()), uFA: v(new THREE.Vector3()), uFB: v(new THREE.Vector3()), uFC: v(new THREE.Vector3()), tB: v(billow), uFoot: v(new THREE.Vector3()), uUp: v(new THREE.Vector3(0, 1, 0)) };
  const LIT = `uniform vec3 uSun, uSunC, uAmb, uFA, uFB, uFC; vec3 fire(vec3 p, vec3 n, float wrap){ float e = 0.; for (int i = 0; i < 3; i++) { vec3 l = mix(uFA, uFB, (float(i) + .5) / 3.) - p; float d2 = dot(l, l); e += max(dot(n, l) / sqrt(d2) * (1. - wrap) + wrap, 0.) / (d2 + 40.); } return uFC * e / 3.; }`;
  const quads = (n, fill) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const A = [0, 1, 2].map(() => new Float32Array(n * 4)); for (let i = 0; i < n; i++) { const q = fill(i); q.forEach((x, k) => A[k].set(x, i * 4)); } A.forEach((a, k) => g.setAttribute('i' + 'ABC'[k], new THREE.InstancedBufferAttribute(a, 4))); g.instanceCount = n; return g; };
  const soft = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide };
  const mesh = (g, m, order) => { const o = new THREE.Mesh(g, m); m.onBeforeCompile = () => {}; o.frustumCulled = false; o.castShadow = o.receiveShadow = false; o.renderOrder = order; root.add(o); return o; };

  // vapour: thin sheets that form on the cold tanks, slide down them, lift off and thin out
  const vap = quads(240, () => { const core = R() < 0.55, a = R() * 6.283, b = Math.floor(R() * 4), ba = (45 + 90 * b) * Math.PI / 180, r = core ? 4.3 : 2.1, cx = core ? 0 : 6.35 * Math.cos(ba), cz = core ? 0 : -6.35 * Math.sin(ba), y = core ? 34 + 42 * R() : 14 + 32 * R(); return [[cx, y, cz, a], [r, 3.4 + 3 * R(), R() * 7, 2.4 + 2.4 * R()], [R(), R(), R(), 1.1 + 1.6 * R()]]; });
  const vapM = new THREE.ShaderMaterial({ ...soft, uniforms: L, vertexShader: `attribute vec4 iA, iB, iC; uniform float uTime, uT; uniform vec3 uFoot, uUp; varying vec2 vQ; varying vec3 vW, vN, vS; varying float vA;
      void main(){ float life = iB.y, a = fract((uTime + iB.z * 3.1) / life), fall = max(uT, 0.); vec3 n = vec3(cos(iA.w), 0., sin(iA.w)); float s = iC.w * (.6 + 1.3 * a); vec3 l = vec3(iA.x, iA.y - a * life * (2.6 + fall * 5.), iA.z) + n * (iB.x + .1 + a * a * 1.6); vec3 c = uFoot + uUp * l.y + vec3(l.x, 0., l.z) + vec3(1.2, 0., 1.4) * a * a * life * .8;
        vec3 f = normalize(cameraPosition - c), r = normalize(cross(vec3(0., 1., 0.), f) + 1e-5), u = cross(f, r); vec3 w = c + (r * position.x + u * position.y * 1.9) * s; vQ = position.xy; vW = w; vN = normalize(n + f * .6); vS = iC.xyz * 3. + vec3(0., a * .25, a * .06); vA = smoothstep(0., .25, a) * smoothstep(1., .45, a) * smoothstep(-.3, .35, dot(n, f)) * (1. - .55 * smoothstep(3.5, 8., uT)) * smoothstep(14., 48., length(cameraPosition - c)) * smoothstep(7., 14., l.y); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
    fragmentShader: `precision highp sampler3D; uniform sampler3D tB; varying vec2 vQ; varying vec3 vW, vN, vS; varying float vA; ${LIT}
      void main(){ float r = dot(vQ, vQ); if (r > 1. || vA < .01) discard; vec3 c = vec3(vQ * vec2(.16, .22), 0.) + vS; vec4 n = texture(tB, c), m = texture(tB, c * 3.1 + n.a * .3); float h = n.r * .4 + n.g * .3 + m.g * .2 + m.b * .1; float a = smoothstep(.42, .86, h + (1. - r) * .42 - .22) * (1. - r) * vA; if (a < .004) discard; float l = max(dot(vN, uSun) * .6 + .4, 0.) * (.6 + .7 * h);
        vec3 C = .85 * (uSunC * l * .75 + uAmb * 1.1 + fire(vW, vN, .35) * .30); a = min(a * .32, .4); gl_FragColor = vec4(min(C, vec3(40.)) * a, a); }` });
  mesh(vap, vapM, 40);

  // deluge: white jets from the table's edge and the trench walls
  const jets = []; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283 + 0.13; jets.push([13 * Math.cos(a), 5.2, -190 + 13 * Math.sin(a), -9 * Math.cos(a), 1.5, -9 * Math.sin(a)]); } for (let i = 0; i < 9; i++) for (const s of [-1, 1]) jets.push([s * 6.6, 0.8, -200 - i * 5, -s * 7, 3.2, -1.5]); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; jets.push([10 * Math.cos(a), 0.6, -190 + 10 * Math.sin(a), 4 * Math.cos(a), 7.5, 4 * Math.sin(a)]); }
  const wat = quads(5200, (i) => { const j = jets[i % jets.length], k = 0.12; return [[j[0], j[1], j[2], R()], [j[3] * (1 + (R() - 0.5) * k * 3), j[4] + (R() - 0.5) * 3.2, j[5] + (R() - 0.5) * 3.0, 0.07 + 0.16 * R()], [R(), R(), R(), 1.0 + 0.5 * R()]]; });
  const watM = new THREE.ShaderMaterial({ ...soft, uniforms: L, vertexShader: `attribute vec4 iA, iB, iC; uniform float uTime, uT; varying vec2 vQ; varying vec3 vW, vS; varying float vA;
      void main(){ float life = iC.w, a = fract(uTime / life + iA.w), t = a * life; float born = uT - t; vec3 vel = iB.xyz + vec3(0., -9.81 * t, 0.); vec3 c = iA.xyz + iB.xyz * t + vec3(0., -4.9 * t * t, 0.); float on = smoothstep(-3.6, -3.0, born) * smoothstep(.6, -1.2, uT); if (on <= 0.) { gl_Position = vec4(2., 2., 2., 1.); return; }
        vec3 f = normalize(cameraPosition - c), x = normalize(vel - f * dot(vel, f) + 1e-4), y = cross(f, x); float s = iB.w * (.7 + 4.2 * a); vec3 w = c + x * position.x * s * 2.6 + y * position.y * s; vQ = position.xy; vW = w; vS = iC.xyz * 5.; vA = on * smoothstep(0., .05, a) * smoothstep(1., .6, a); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
    fragmentShader: `precision highp sampler3D; uniform sampler3D tB; varying vec2 vQ; varying vec3 vW, vS; varying float vA; ${LIT}
      void main(){ float r = dot(vQ, vQ); if (r > 1.) discard; float h = texture(tB, vec3(vQ * vec2(.10, .2), 0.) + vS).b; float a = smoothstep(.35, .8, h + (1. - r) * .35 - .1) * (1. - r) * vA * .42; if (a < .004) discard; vec3 C = uSunC * .55 * (.5 + h) + uAmb * 1.7 + fire(vW, vec3(0., 1., 0.), .5) * .3; gl_FragColor = vec4(min(C, vec3(40.)) * a, a); }` });
  const water = mesh(wat, watM, 41);

  // ice: thin plates that let go as the engines shake the vehicle, keep its speed for a moment, then fall and tumble
  const n = 900, ig = new THREE.InstancedBufferGeometry(), box = new THREE.IcosahedronGeometry(1, 0); ig.setAttribute('position', box.attributes.position); ig.setAttribute('normal', box.attributes.normal); const P = new Float32Array(n * 4), Q = new Float32Array(n * 4), S = new Float32Array(n * 4), m = {};
  for (let i = 0; i < n; i++) { const core = R() < 0.6, a = R() * 6.283, b = (45 + 90 * Math.floor(R() * 4)) * Math.PI / 180, r = core ? 4.35 : 2.15, t0 = -1.6 + 6.6 * R() ** 1.4, big = R() ** 5; motion(t0, m); const y = core ? 32 + 45 * R() : 12 + 34 * R(), out = 0.8 + 2.4 * R();
    P.set([(core ? 0 : 6.35 * Math.cos(b)) + r * Math.cos(a), m.h + y, -190 - (core ? 0 : 6.35 * Math.sin(b)) + r * Math.sin(a), t0], i * 4); Q.set([out * Math.cos(a) + 0.8, m.v - 1, out * Math.sin(a) + 0.6, 0.04 + 0.07 * R() + 0.16 * big], i * 4); S.set([R() * 6.283, 2 + 7 * R(), R() * 6.283, 0.12 + 0.3 * R()], i * 4); }
  ig.setAttribute('iA', new THREE.InstancedBufferAttribute(P, 4)); ig.setAttribute('iB', new THREE.InstancedBufferAttribute(Q, 4)); ig.setAttribute('iC', new THREE.InstancedBufferAttribute(S, 4)); ig.instanceCount = n;
  const iceM = new THREE.ShaderMaterial({ uniforms: L, vertexShader: `attribute vec4 iA, iB, iC; uniform float uT; varying vec3 vW, vN;
      mat3 ro(float a, float b){ float c = cos(a), s = sin(a), d = cos(b), e = sin(b); return mat3(c, 0., -s, 0., 1., 0., s, 0., c) * mat3(1., 0., 0., 0., d, e, 0., -e, d); }
      void main(){ float t = uT - iA.w; if (t <= 0. || t > 7.) { gl_Position = vec4(2., 2., 2., 1.); return; } float k = .22; float e = (1. - exp(-k * t)) / k; vec3 c = iA.xyz + vec3(iB.x, 0., iB.z) * t; c.y += (iB.y + 9.81 / k) * e - 9.81 / k * t; if (c.y < .2) { gl_Position = vec4(2., 2., 2., 1.); return; }
        mat3 M = ro(iC.x + iC.y * t, iC.z + iC.y * .7 * t); vec3 w = c + M * (position * vec3(1., iC.w, .7) * iB.w); vW = w; vN = M * normalize(normal / vec3(1., iC.w, .7)); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
    fragmentShader: `varying vec3 vW, vN; ${LIT}
      void main(){ vec3 n = normalize(vN); vec3 v = normalize(cameraPosition - vW); float s = pow(max(dot(reflect(-v, n), uSun), 0.), 24.); vec3 C = vec3(.80, .86, .92) * (uSunC * (max(dot(n, uSun), 0.) * .8 + .12) + uAmb * (1.2 + .5 * n.y) + fire(vW, n, .25) * .32) + uSunC * s * 1.2; gl_FragColor = vec4(min(C, vec3(30.)), 1.); }` });
  const ice = mesh(ig, iceM, 0); void rocket;
  return { L, update(T, t, m1) { L.uT.value = T; L.uTime.value = t % 512; L.uFoot.value.copy(m1.foot); L.uUp.value.copy(m1.up); water.visible = T > -3.7 && T < 0.6; ice.visible = T > -1.6 && T < 10; root.children[0].visible = T < 12; }, dispose() { scene.remove(root); root.children.forEach((o) => { o.geometry.dispose(); o.material.dispose(); }); } };
}
