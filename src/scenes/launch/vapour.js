// Cold vapour from the tank vents, sinking past the cabin windows before launch. A few soft sheets close to the hull on the tower side; seen only from the seat and the tower cameras.
import * as THREE from 'three';
const N = 14;
export function createVapour(sky, light) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = N;
  const a = new Float32Array(N * 4); for (let i = 0; i < N; i++) { const r = (k) => { const s = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return s - Math.floor(s); }; a.set([-6.2 - 7 * r(1), r(2), -9 + 17 * r(3), r(4)], i * 4); } g.setAttribute('aS', new THREE.InstancedBufferAttribute(a, 4));
  const u = { uT: { value: 0 }, uK: { value: 1 }, uSun: { value: new THREE.Color() }, uAmb: { value: new THREE.Color() }, uL: { value: light.sunDir.clone() } };
  u.uSun.value.copy(sky.sunColor).multiplyScalar(sky.sunIntensity * 0.09); { const c = u.uSun.value, l = c.r * 0.3 + c.g * 0.6 + c.b * 0.1; c.lerp(new THREE.Color(l, l, l), 0.6); } // cold white vapour: it scatters the whole sky, so it takes only part of the warm colour of the low sun
  u.uAmb.value.copy(sky.ambient).multiplyScalar(0.9);
  const m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, vertexShader: `attribute vec4 aS; uniform float uT; varying vec2 vQ; varying float vA, vS;
    void main(){ float life = fract(aS.y + uT * (.055 + .03 * aS.w)); vec3 c = vec3(aS.x - 1.5 * life, 99. - 20. * life, -190. + aS.z + 5. * life); float r = 2.2 + 4.2 * life + 1.5 * aS.w; vec4 v = viewMatrix * vec4(c, 1.); vA = smoothstep(0., .18, life) * smoothstep(1., .55, life) * smoothstep(1.2, 5., -v.z - r * .3); vS = aS.w * 37. + aS.x; vQ = position.xy; v.xy += position.xy * r; gl_Position = projectionMatrix * v; }`,
    fragmentShader: `uniform vec3 uSun, uAmb; uniform float uT, uK; varying vec2 vQ; varying float vA, vS; float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
    void main(){ float d = 1. - dot(vQ, vQ); if (d <= 0. || uK <= 0.) discard; vec2 p = vQ * 1.7 + vS; p += .6 * vec2(n(p * 1.3 + uT * .25), n(p * 1.3 + 9. - uT * .2)); float f = n(p * 1.4) * .5 + n(p * 3.1 + uT * .1) * .3 + n(p * 6.7) * .2; float k = smoothstep(.34, .78, f) * d * d * vA * uK * .52; gl_FragColor = vec4(uAmb + uSun * (.55 + .6 * f), clamp(k, 0., 1.)); }` });
  m.onBeforeCompile = () => {}; const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 950;
  return { object3D: mesh, update(t, k) { u.uT.value = t % 4000; u.uK.value = k; mesh.visible = k > 0.01; }, dispose() { g.dispose(); m.dispose(); } };
}
