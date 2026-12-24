// The fire under the bells, as a light that fills a space and is added up along the line of sight: no tube, no edge.
// In the air of the Earth: a short core brighter than any film can hold, under it the flames of all bells run into one, torn and trembling at the edge and worn away lower down; the shock diamonds are few, shiver and grow weaker with each step.
// In the thin air of Mars the jet swells to more than twice its width at once, and all one sees of it is a faint blue violet in the bells and a few metres below.
import * as THREE from 'three';
export function createFlames(bells, { dense = false } = {}) {
  const L = dense ? 17 : 9, R = 1.32 + (dense ? 2.1 : 2.6), u = { uT: { value: 0 }, uK: { value: 0 }, uP: { value: 0 }, uFloor: { value: -1e4 }, uJ: { value: bells.map(([x, z]) => new THREE.Vector2(x, z)) } };
  const g = new THREE.CylinderGeometry(R * 1.03, R * 1.03, L, 20, 1).translate(0, -L / 2, 0), m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, premultipliedAlpha: true,
    vertexShader: 'varying vec3 vL; flat varying vec3 vC; flat varying vec4 vU; void main(){ vL = position; vC = (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz; vU = vec4(transpose(mat3(modelMatrix)) * vec3(0., 1., 0.), modelMatrix[3].y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `#define N ${bells.length}
varying vec3 vL; flat varying vec3 vC; flat varying vec4 vU; uniform float uT, uK, uP, uFloor; uniform vec2 uJ[N];
float h13(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 e = vec2(0., 1.); return mix(mix(mix(h13(i), h13(i + e.yxx), f.x), mix(h13(i + e.xyx), h13(i + e.yyx), f.x), f.y), mix(mix(h13(i + e.xxy), h13(i + e.yxy), f.x), mix(h13(i + e.xyy), h13(i + 1.), f.x), f.y), f.z); }
void main(){ vec3 d = normalize(vL - vC); float a = dot(d.xz, d.xz), b = dot(vC.xz, d.xz), c = dot(vC.xz, vC.xz) - ${(R * R).toFixed(3)}, q = b * b - a * c; if (q <= 0.) discard; q = sqrt(q); float t0 = max((-b - q) / max(a, 1e-6), 0.), t1 = (-b + q) / max(a, 1e-6);
  float s0 = -vC.y / d.y, s1 = (-${L.toFixed(1)} - vC.y) / d.y; t0 = max(t0, min(s0, s1)); t1 = min(t1, max(s0, s1));
  float hc = dot(vC, vU.xyz) + vU.w - uFloor, hd = dot(d, vU.xyz); if (hd < 0.) t1 = min(t1, hc / -hd); if (t1 <= t0) discard;
  float n = ${dense ? '26.' : '16.'}, dt = (t1 - t0) / n, j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); vec3 o = vec3(0.);
  for (float i = 0.; i < n; i++) { vec3 p = vC + d * (t0 + (i + .25 + .5 * j) * dt); float s = -p.y, gh = dot(p, vU.xyz) + vU.w - uFloor;
${dense ? `    float w = vn(vec3(p.xz * 1.5, s * .62 - uT * 19.)) - .5, w2 = vn(vec3(p.xz * 3.7 + 9., s * 1.5 - uT * 41.)) - .5, lk = .45 + .55 * uP, tear = (w * 1.5 + w2 * .8) * min(s * .20, 1.15), low = 1. + 1.6 * exp(-max(gh, 0.) * 1.6), sum = 0., dia = 0.;
    for (int k = 0; k < N; k++) { float r = length(p.xz - uJ[k] * (1. - .055 * min(s, 9.))), e = max(r / ((.56 + .085 * s) * low) + tear, 0.); sum += exp(-e * e * 1.7);
      float z = s / 1.55 - .55 + .10 * sin(uT * 83. + float(k) * 2.) * sin(uT * 47.) + w * .35, f = z - floor(z + .5); dia += exp(-f * f * 26. - r * r * 9.) * step(-.4, z) * exp(-s * .42) * (1. - smoothstep(3., 6., s)); }
    float y = s / lk, core = exp(-y * .75) * 4.5, tail = (exp(-y * .38) + .07 * exp(-y * .16)) * (1. - smoothstep(4., 14., y + w * 7. + w2 * 3.)) * (1. - smoothstep(8., 16.5, s)); vec3 hue = mix(vec3(1., .24, .045), vec3(1., .50, .20), clamp(sum * exp(-y * .30), 0., 1.));
    o += (hue * tail * sum * max(.75 + 1.1 * w + .5 * w2, .1) * .95 + vec3(1., .80, .58) * (core * sum * sum + dia * 1.3)) * dt;` : `    float e2 = 0., dia = 0., w = vn(vec3(p.xz * .9, s * .5 - uT * 23.)) - .5;
    for (int k = 0; k < N; k++) { float r = length(p.xz - uJ[k]), R_ = .58 + 1.25 * (1. - exp(-s * .75)) + .06 * s, x = r / R_; e2 += exp(-x * x * 2.4) / (R_ * R_); float f = s - 1.05 - .05 * sin(uT * 71. + float(k)); dia += exp(-f * f * 9. - r * r * 7.); }
    o += (mix(vec3(.26, .25, 1.), vec3(.60, .55, 1.), exp(-s * 1.6)) * e2 * exp(-s * .62) * (1. + w * .5) * (1. - smoothstep(4.5, 9., s)) * .34 + vec3(.55, .48, .95) * dia * .12) * dt;`} }
  gl_FragColor = vec4(o * uK * (.95 + .05 * sin(uT * 91.)), 0.); }` }); m.onBeforeCompile = () => {}; // written with alpha 0, so that it is added to the picture
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 38; mesh.name = 'flames';
  return { mesh, set(push, bright, t, floor) { u.uK.value = Math.min(1, push / 0.3) ** 2 * (0.5 + 0.5 * push) * bright; u.uP.value = push; u.uT.value = t % 60; u.uFloor.value = floor; }, dispose() { g.dispose(); m.dispose(); } };
}
