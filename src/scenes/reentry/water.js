// What the engines do to the sea under her: their light in the waves as a long broken path towards whoever looks, a pale disc of torn water where the jet strikes, rings running out. Laid over the sea of the dome and of the ground cameras alike.
import * as THREE from 'three';
import { load } from '../../lib/space/common.js';
import { SEAY } from './flight.js';
export function createWater() {
  const v = (x) => ({ value: x }), V = () => new THREE.Vector3(), u = { tN: v(load('noise.png').tex), uT: v(0), uA: v(V()), uC: v(V()), uK: v(0), uAm: v(V()), uH: v(100) };
  const m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -20,
    vertexShader: 'uniform vec3 uA; varying vec3 vW; void main(){ vec2 q = position.xy; float r = length(q); vec3 w = vec3(uA.x + q.x * r * 2600., 0., uA.z + q.y * r * 2600.); w.y = ' + (SEAY + 0.25).toFixed(2) + '; vW = w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }',
    fragmentShader: `varying vec3 vW; uniform sampler2D tN; uniform float uT, uK, uH; uniform vec3 uA, uC, uAm;
      void main(){ vec3 v = cameraPosition - vW; float dist = length(v); v /= dist; vec2 q = vW.xz; vec3 l = uA - vW; float d2 = dot(l, l), r = length(l.xz); l /= sqrt(d2); vec2 g = vec2(0.); float f = .021, am = 1., px = dist * .0011; const float e = 1. / 512.;
        for (int i = 0; i < 4; i++) { vec2 z = q * f + uT * vec2(.031, .023) * (i == 1 ? -1.4 : 1.) + float(i) * .37; float c = texture2D(tN, z).g; g += vec2(texture2D(tN, z + vec2(e, 0.)).g - c, texture2D(tN, z + vec2(0., e)).g - c) * am * 1.5 / (1. + px * f * 60.); f *= 2.7; am *= .85; }
        float wash = uK * smoothstep(150., 20., uH) * smoothstep(110., 10., r); vec3 n = normalize(vec3(-g.x * (1. + 2. * wash), 1., -g.y * (1. + 2. * wash))), h = normalize(l + v); float lost = clamp(px * 1.2, 0., 1.), a = mix(.012, .035, lost), nh = max(dot(n, h), .05), D = exp((nh * nh - 1.) / (nh * nh * a)) / (3.1416 * a * nh * nh * nh * nh), F = .02 + .98 * pow(max(1. - max(dot(v, h), 0.), 0.), 5.); float cv = max(dot(n, v), .08);
        vec3 E = uC * max(l.y, 0.) / (d2 + 25.); float s = D * F * .25 / cv; s = s / (1. + s * .02); vec3 L = E * s;
        // torn water: streaks blown outwards, rings
        vec2 a2 = (q - uA.xz) / max(r, .5); float st = texture2D(tN, a2 * .9 + vec2(r * .004 - uT * .35, .3)).r * .6 + texture2D(tN, q * .06 + a2 * -uT * .8).g * .4, ring = .5 + .5 * sin(r * .55 - uT * 9. + st * 5.); float foam = wash * smoothstep(.30, .62, st + .22 * ring + .25 * smoothstep(40., 5., r)); L += (E * .22 + uAm * .5) * foam;
        float edge = smoothstep(2600., 900., r); gl_FragColor = vec4(min(L, vec3(40.)) * edge, foam * .8 * edge); }` }); m.onBeforeCompile = () => {};
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(1, 96), m), g = mesh.geometry; { const P = [0, 0, 0], I = [], R = 40, S = 72; for (let i = 1; i <= R; i++) for (let j = 0; j < S; j++) { const a = j / S * Math.PI * 2; P.push(Math.cos(a) * i / R, Math.sin(a) * i / R, 0); } for (let j = 0; j < S; j++) I.push(0, 1 + j, 1 + (j + 1) % S); for (let i = 0; i < R - 1; i++) for (let j = 0; j < S; j++) { const a = 1 + i * S + j, b = 1 + i * S + (j + 1) % S; I.push(a, a + S, b, b, a + S, b + S); } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.deleteAttribute('normal'); g.deleteAttribute('uv'); }
  m.side = THREE.DoubleSide; mesh.frustumCulled = false; mesh.renderOrder = 910; mesh.name = 'light on the water';
  return { mesh, u, update(t, o, flame, amb, yes) { mesh.visible = yes && o.thrust > 0.01; if (!mesh.visible) return; u.uT.value = t % 900; u.uA.value.copy(flame.uFlA.value); u.uC.value.copy(flame.uFlC.value).multiplyScalar(2.2); u.uK.value = o.thrust; u.uH.value = o.pos.y; u.uAm.value.set(amb.r, amb.g, amb.b); }, dispose() { g.dispose(); m.dispose(); } };
}
