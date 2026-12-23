// The exhaust in thin air, seen whole from many kilometres away: a flame that keeps its width low down opens into a wide, faint bell as the air goes. A glowing volume, marched through in the rocket's own axes.
// createExhaust() -> { mesh (child of the rocket), set({ alt, stage, thrust, t }), dispose }
import * as THREE from 'three';
const lerp = THREE.MathUtils.lerp, smooth = THREE.MathUtils.smoothstep, v = (value) => ({ value });
export function createExhaust() {
  const u = { uCam: v(new THREE.Vector3()), uInv: v(new THREE.Matrix4()), uY: v(6), uL: v(300), uR0: v(6), uR1: v(60), uK: v(0), uT: v(0), uCore: v(new THREE.Color()), uBody: v(new THREE.Color()), uRim: v(new THREE.Color()), uOpen: v(0), uN: v(44) };
  const m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.BackSide, // the shape is drawn upside down, so this is its outside
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: 'varying vec3 vP; uniform float uY, uL, uR1; void main(){ vP = vec3(position.x * uR1 * 1.25, uY - position.y * uL, position.z * uR1 * 1.25); gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 1.); }',
    fragmentShader: `varying vec3 vP; uniform vec3 uCam, uCore, uBody, uRim; uniform float uY, uL, uR0, uR1, uK, uT, uOpen, uN;
      float h1(float n){ return fract(sin(n) * 43758.5453); } float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); } float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
      void main(){ vec3 d = normalize(vP - uCam); float B = uR1 * 1.25, a = dot(d.xz, d.xz), b = dot(uCam.xz, d.xz), c = dot(uCam.xz, uCam.xz) - B * B, q = b * b - a * c; if (q <= 0. || a < 1e-9) discard; q = sqrt(q); float t0 = max((-b - q) / a, 0.), t1 = (-b + q) / a;
        float iy = abs(d.y) < 1e-5 ? 1e5 : 1. / d.y, ya = (uY - uCam.y) * iy, yb = (uY - uL - uCam.y) * iy; t0 = max(t0, min(ya, yb)); t1 = min(t1, max(ya, yb)); if (t1 <= t0) discard;
        float N = uN, st = (t1 - t0) / N, t = t0 + st * (.3 + .4 * h(gl_FragCoord.xy + fract(uT) * 61.)); vec3 L = vec3(0.); float A = 0.;
        for (float i = 0.; i < 44.; i++) { if (i >= uN) break; vec3 p = uCam + d * t; t += st; float y = uY - p.y, k = clamp(y / uL, 0., 1.), r = length(p.xz), R = mix(uR0, uR1, pow(k, mix(.8, .52, uOpen))), s = r / max(R, .1); if (s > 1.25) continue;
          float an = (abs(p.x) + abs(p.z) < 1e-4) ? 0. : atan(p.z, p.x), w = n2(vec2(an * 5., y * .012 - uT * 5.)), w2 = n2(vec2(an * 13. + 7., y * .03 - uT * 11.)), tail = pow(max(1. - k, 0.), 1.7), thin = uR0 / R;
          float body = pow(max(1. - s * s, 0.), 1.3) * tail * (.55 + .9 * w) * thin, rim = exp(-pow((s - .86) / .13, 2.)) * tail * (.35 + 1.1 * w * w2) * thin * uOpen;
          L += (uBody * body / uR0 + uRim * rim / uR0) * st; A += body * .10 / uR0 * st; }
        // the bright stream in the middle is too thin to march through: its light along the ray is worked out where the ray passes the axis
        float tc = clamp(-b / a, 0., 1e6), yc = uY - (uCam.y + d.y * tc), kc = yc / uL; if (kc > -.02 && kc < 1.) { vec2 pc = uCam.xz + d.xz * tc; kc = max(kc, 0.); float w0 = uR0 * uR0 * (.25 + 5. * kc * uOpen + .35 * kc), cr = exp(-dot(pc, pc) / w0) * exp(-kc * mix(5., 15., uOpen)) * smoothstep(1., .55, kc) * smoothstep(-.02, .004, yc / uL) * 1.77 * sqrt(w0) / max(sqrt(a), .2) * (.85 + .3 * n2(vec2(1.3, yc * .05 - uT * 14.))) / uR0; L += uCore * cr; A += .5 * cr; }
        gl_FragColor = vec4(L * uK, clamp(A * uK, 0., .92)); }` });
  m.onBeforeCompile = () => {}; const g = new THREE.CylinderGeometry(1, 1, 1, 40, 1).translate(0, 0.5, 0), mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 41; mesh.castShadow = mesh.receiveShadow = false; mesh.visible = false;
  mesh.onBeforeRender = (r, s, cam) => { u.uCam.value.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(u.uInv.value.copy(mesh.matrixWorld).invert()); const c = u.uCam.value; m.side = c.y < u.uY.value && Math.hypot(c.x, c.z) < 1.25 * u.uR1.value ? THREE.FrontSide : THREE.BackSide; }; // a camera in the middle of it needs the far wall
  return { mesh, set({ alt, stage, thrust, t, y = 0, gain = 1, steps = 44 }) { const w = smooth(alt, 8, 62), two = stage === 2; mesh.visible = thrust > 0.01; u.uK.value = thrust * gain; u.uN.value = steps; u.uT.value = t % 60; u.uOpen.value = w; u.uY.value = (two ? 57.0 : 6.2) + y; // pale and wide for the second engines: nothing left to push against
      if (two) { u.uL.value = 760; u.uR0.value = 3; u.uR1.value = 210; u.uCore.value.setRGB(3.4, 3.2, 3.6).multiplyScalar(1.3); u.uBody.value.setRGB(0.50, 0.60, 0.92).multiplyScalar(0.8); u.uRim.value.setRGB(0.45, 0.55, 1.0).multiplyScalar(1.1); }
      else { u.uL.value = lerp(260, 980, w); u.uR0.value = lerp(7, 8, w); u.uR1.value = lerp(15, 190, w); u.uCore.value.setRGB(1, 0.72, 0.42).multiplyScalar(lerp(26, 13, w)); u.uBody.value.setRGB(1, 0.60, 0.34).multiplyScalar(lerp(3.2, 0.95, w)); u.uRim.value.setRGB(0.95, 0.72, 0.62).multiplyScalar(1.5); } },
    dispose() { g.dispose(); m.dispose(); } };
}
