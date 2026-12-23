// The naked-eye sky: Yale Bright Star Catalogue positions, magnitudes and colours, drawn as small Gaussian points of equal size whose energy
// follows the magnitude (bright ones bloom, faint ones sink into black), plus fainter synthetic field stars and a synthesised Milky Way.
import * as THREE from 'three';
import { U, load, noopCompile } from './common.js';

const bvRGB = (bv) => { // B-V -> temperature (Ballesteros) -> linear RGB
  const T = 4600 * (1 / (0.92 * bv + 1.7) + 1 / (0.92 * bv + 0.62)), t = Math.min(Math.max(T, 2500), 25000) / 100;
  const s = [t <= 66 ? 255 : 329.7 * (t - 60) ** -0.1332, t <= 66 ? 99.47 * Math.log(t) - 161.1 : 288.1 * (t - 60) ** -0.0755, t >= 66 ? 255 : t <= 19 ? 0 : 138.5 * Math.log(t - 10) - 305].map((x) => Math.min(Math.max(x, 0), 255) / 255);
  const l = s.map((x) => x ** 2.2), y = 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2]; return l.map((x) => x / y); };
// galactic frame in the same axes as stars.bin (celestial north = +Y, RA 0 = +X, RA 90 deg = -Z)
const eq = (ra, de) => { const a = ra * Math.PI / 180, d = de * Math.PI / 180; return new THREE.Vector3(Math.cos(d) * Math.cos(a), Math.sin(d), -Math.cos(d) * Math.sin(a)); };
const GP = eq(192.859, 27.128), GC = eq(266.405, -28.936), GY = new THREE.Vector3().crossVectors(GP, GC);

export function createStarfield(opts = {}) {
  const p = { brightness: 1, milkyWay: 1, rotation: null, horizon: -2, ...opts };
  const u = { uB: U(1), uM: U(1), uPx: U(1), tM: U(load('milkyway.webp', { srgb: true }).tex), uHz: U(-2), uGP: U(GP), uGC: U(GC), uGY: U(GY) };
  const object3D = new THREE.Group(), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 0], 3)); geo.setAttribute('aC', new THREE.Float32BufferAttribute([0, 0, 0], 3));
  const mat = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 aC; uniform float uPx, uB, uHz; varying vec3 vC; void main(){ vec3 w = mat3(modelMatrix) * position; vec4 q = projectionMatrix * vec4(mat3(viewMatrix) * w, 1.); gl_Position = q.xyww; gl_Position.z = q.w * .999998;
      float s = uPx; gl_PointSize = 7. * s; vC = aC * uB * smoothstep(uHz, uHz + .06, w.y) / (s * s); if (max(vC.r, max(vC.g, vC.b)) < 1e-6) gl_Position = vec4(2., 2., 2., 1.); }`,
    fragmentShader: `varying vec3 vC; void main(){ vec2 q = (gl_PointCoord - .5) * 7.; float r2 = dot(q, q); gl_FragColor = vec4(min(vC * (exp(-r2 * 1.15) + .0045 / (.25 + r2 * r2 * .10)) * smoothstep(12., 8., r2), vec3(60.)), 1.); }` });
  const mw = new THREE.ShaderMaterial({ uniforms: u, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec3 vD; varying float vH; void main(){ vD = position; vec3 w = mat3(modelMatrix) * position; vH = w.y; vec4 q = projectionMatrix * vec4(mat3(viewMatrix) * w, 1.); gl_Position = q.xyww; gl_Position.z = q.w * .999999; }`,
    fragmentShader: `varying vec3 vD; varying float vH; uniform sampler2D tM; uniform vec3 uGP, uGC, uGY; uniform float uB, uM, uHz; void main(){ vec3 d = normalize(vD); float b = asin(clamp(dot(d, uGP), -1., 1.)), l = atan(dot(d, uGY), dot(d, uGC)); vec3 c = textureGrad(tM, vec2(.5 - l / 6.2831853, .5 + b / 3.14159265), vec2(0.), vec2(0.)).rgb;
      gl_FragColor = vec4(c * c / (c + .16) * .16 * uB * uM * smoothstep(uHz, uHz + .1, normalize(vD).y * 0. + vH), 1.); }` });
  mat.onBeforeCompile = mw.onBeforeCompile = noopCompile;
  const pts = new THREE.Points(geo, mat), sky = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), mw); pts.frustumCulled = sky.frustumCulled = false; sky.renderOrder = -999; pts.renderOrder = -998; object3D.add(sky, pts);
  pts.onBeforeRender = (r) => { const h = r.getRenderTarget()?.height || r.domElement.height; u.uPx.value = Math.max(0.8, Math.min(2.2, h / 1080)); };
  const ready = Promise.all([load('stars.bin').ready, load('milkyway.webp').ready]).then(([b]) => {
    const a = new Int16Array(b), n = a.length / 5, F = 14000, P = [], C = []; const add = (x, y, z, mag, bv) => { const e = 0.62 * 10 ** (-0.4 * (mag - 2.0)), c = bvRGB(bv); P.push(x, y, z); C.push(c[0] * e, c[1] * e, c[2] * e); };
    for (let i = 0; i < n; i++) add(a[i * 5] / 32000, a[i * 5 + 1] / 32000, a[i * 5 + 2] / 32000, a[i * 5 + 3] / 100, a[i * 5 + 4] / 100);
    let s = 1; const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; const v = new THREE.Vector3(); // magnitudes 6.0 to 7.6, N ~ 10^(0.5 m), crowded towards the galactic plane
    for (let i = 0; i < F; i++) { const z = R() * 2 - 1, f = R() * 6.2832, k = Math.sqrt(1 - z * z); v.set(k * Math.cos(f), z, k * Math.sin(f)); if (R() > 0.22 + 0.78 * Math.exp(-Math.abs(v.dot(GP)) / 0.2)) continue; add(v.x, v.y, v.z, 5.9 + 2 * Math.log10(1 + R() * 9), 0.1 + R() * 1.3); }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('aC', new THREE.Float32BufferAttribute(C, 3)); });
  const api = { object3D, ready, update() {}, set(o) { Object.assign(p, o); u.uB.value = p.brightness; u.uM.value = p.milkyWay; u.uHz.value = p.horizon; if (o.rotation) (o.rotation.isQuaternion ? object3D.quaternion.copy(o.rotation) : object3D.rotation.copy(o.rotation)); }, dispose() { geo.dispose(); mat.dispose(); mw.dispose(); sky.geometry.dispose(); } };
  api.set(p); return api;
}
