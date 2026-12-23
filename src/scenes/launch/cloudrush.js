// Cloud going past the ship: three sheets of torn vapour at different distances round the hull, all streaming aft. Thin, they are wisps that whip past the glass; thick, a moving, uneven white that gets brighter and darker.
// Drawn from inside the cabin only. set(k 0..1 thickness, speed m/s), colours: uSun (sunlit cloud), uSky (shaded cloud).
import * as THREE from 'three';
import { load, U, noopCompile } from '../../lib/space/common.js';
export function createCloudRush() {
  const u = { tN: U(load('noise3.bin').tex), uZ: U(0), uK: U(0), uT: U(0), uHole: U(0), /* 1: seen from outside, where one looks straight along the stream: no even haze there until the cloud is thick */ uSun: U(new THREE.Color(1, 1, 1)), uSky: U(new THREE.Color(0.6, 0.65, 0.72)), uL: U(new THREE.Vector3(0, 1, 0)) };
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, side: THREE.BackSide, transparent: true, depthWrite: false,
    vertexShader: 'out vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `precision highp sampler3D; in vec3 vD; layout(location=0) out vec4 o; uniform sampler3D tN; uniform float uZ, uK, uT, uHole; uniform vec3 uSun, uSky, uL;
      // a sheet at r metres from the hull axis; the stream runs along z
      vec2 sheet(vec3 d, float s, float r, float seed){ float along = -d.z / s * r; vec3 p = vec3(d.xy / s * r, along + uZ); p.xy += .22 * r * (texture(tN, vec3(p.xy / r * .31, p.z / r * .05) + seed).gb - .5); vec3 q = p / r;
        float a = texture(tN, q * vec3(.26, .26, .15) + seed).r * .56 + texture(tN, q * vec3(.62, .62, .34) + seed * 2.).g * .29 + texture(tN, q * vec3(1.5, 1.5, .75) + seed * 3.).g * .15; return vec2(a, texture(tN, vec3(seed, .3, p.z / r * .045)).r); }
      void main(){ vec3 d = normalize(vD); float s = max(length(d.xy), .04), end = mix(smoothstep(.16, .52, s), smoothstep(.02, .60, s), uHole); // straight ahead the streaks shrink to a point: only even haze there
        float T = 1.; vec3 C = vec3(0.); float toSun = .5 + .5 * dot(d, uL);
        for (int i = 0; i < 3; i++) { float r = i == 0 ? 34. : i == 1 ? 15. : 6.5; vec2 a = sheet(d, s, r, .17 + .31 * float(i)); a.y = mix(.5, a.y, end); float n = mix(.5, a.x, end), gate = smoothstep(.36, .62, a.y + uK * .55 - .22);
          float lo = mix(.60, .02, uK), k = smoothstep(lo, lo + .30 + .22 * uK, n) * gate * (i == 2 ? .55 : .8) * min(1., uK * 2.2); if (uK > .8) k = mix(k, 1., smoothstep(.8, 1., uK) * (i == 0 ? .97 : .25)); k *= mix(1., mix(smoothstep(.72, .97, uK), 1., smoothstep(.12, .75, s)), uHole);
          float lit = clamp(.30 + 1.5 * (n - .38) + .45 * toSun + .5 * (a.y - .45), .05, 1.35); vec3 c = uSky * (.62 + .5 * n) + uSun * lit * (1. - .38 * smoothstep(.5, 1., uK)); C = mix(C, c, k); T *= 1. - k; }
        float al = 1. - T; o = vec4(C / max(al, 1e-3) * step(1e-3, al), clamp(al, 0., 1.)); }` });
  m.onBeforeCompile = noopCompile; const g = new THREE.SphereGeometry(9, 48, 32), mesh = new THREE.Mesh(g, m); mesh.renderOrder = 50; mesh.position.set(0, 1.2, -0.8); mesh.visible = false; let z = 0;
  return { mesh, u, update(dt, t, k, speed) { z = (z + dt * speed) % 40000; u.uZ.value = z; u.uK.value = k; u.uT.value = t % 600; mesh.visible = k > 0.004; }, dispose() { g.dispose(); m.dispose(); } };
}
