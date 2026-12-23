// The exhaust flame: nine streams that leave the bells as bright streaked curtains, merge, and break up into torn burning lumps. Marched in the vehicle's own frame.
import * as THREE from 'three';
const v = (value = null) => ({ value });
export const FLAME_LEN = 112;
export function createFlamePass(engine, billow) {
  const U = { tB: v(billow), tD: v(), tSm: v(), tSd: v(), uCamW: v(new THREE.Matrix4()), uInv: v(new THREE.Matrix4()), uCam: v(new THREE.Vector3()), uTime: v(0), uLen: v(FLAME_LEN), uPow: v(1), uFoot: v(0), uPx: v(.001), uGlow: v(1) };
  const m = engine.passMaterial(`uniform sampler2D tD, tSm, tSd; uniform sampler3D tB; uniform mat4 uCamW, uInv; uniform vec3 uCam; uniform float uTime, uLen, uPow, uFoot, uPx, uGlow;
    const float Y0 = 6.1;
    float smin(float a, float b, float k){ float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
    // distance to the streams, and where round its own stream the point sits
    float streams(vec3 p, float s, out vec4 id){ float rho = length(p.xz), a = atan(-p.z, p.x + 1e-6); float g = 1. - exp(-max(s, 0.) / 3.2);
      float ka = floor((a - .31416 + .62832) / 1.25664), ac = a - .31416 - ka * 1.25664, kb = floor(a / 1.5708), ab = a - .7854 - kb * 1.5708;
      vec2 c = rho * vec2(cos(ac), sin(ac)) - vec2(2.35, 0.), b = rho * vec2(cos(ab), sin(ab)) - vec2(6.35, 0.); float Rc = 1.0 * (1. + .32 * g), Rb = 1.2 * (1. + .34 * g), dc = length(c) - Rc, db = length(b) - Rb;
      id = dc < db ? vec4(atan(c.y, c.x + 1e-6), 1. + dc / Rc, ka * .137, Rc) : vec4(atan(b.y, b.x + 1e-6), 1. + db / Rb, .5 + kb * .173, Rb); return smin(dc, db, .15 + max(s, 0.) * .10); }
    vec3 ramp(float h){ h = clamp(h, 0., 1.25); float h2 = h * h; return vec3(1., mix(.20, .66, smoothstep(.1, 1.1, h)), mix(.02, .34, smoothstep(.3, 1.2, h))) * (2.6 * h + 34. * h2 * h2 * h); }
    void main(){ gl_FragColor = vec4(0.); if (uPow < .003) return; vec4 q = uProjInv * vec4(vUv * 2. - 1., 1., 1.); vec3 rw = normalize((uCamW * vec4(q.xyz / q.w, 0.)).xyz); vec3 vp = viewPos(tD, vUv); float ts = length(vp); vec4 sm = texture2D(tSm, vUv); float sd0 = texture2D(tSd, vUv).x;
      vec3 ro = (uInv * vec4(uCam, 1.)).xyz, rd = (uInv * vec4(rw, 0.)).xyz; float te = ts; float veil = sm.a * sm.a; if (veil < .004) te = min(te, sd0 + 1.); // smoke in front dims the fire by as much as it hides
      // glow in the hazy air round it
      { vec3 A = vec3(0., Y0, 0.), u = vec3(0., -1., 0.); float b = dot(rd, u), c = dot(rd, ro - A), f = dot(u, ro - A), dn = max(1. - b * b, 1e-4); float tc = (b * f - c) / dn, sc = clamp(f + b * tc, 0., uLen * .8); tc = clamp(dot(A + u * sc - ro, rd), 0., te); float dm = length(ro + rd * tc - A - u * sc);
        gl_FragColor.rgb += vec3(1., .47, .13) * uGlow * uPow * (1.1 * exp(-dm / 5.) + .16 * exp(-dm / 22.)) * smoothstep(-10., 12., te - length(A + u * sc - ro) + 14.); }
      float R = 13., a = dot(rd.xz, rd.xz) + 1e-7, b = dot(ro.xz, rd.xz), c = dot(ro.xz, ro.xz) - R * R, h = b * b - a * c; if (h <= 0.) return; h = sqrt(h); float t0 = max((-b - h) / a, .2), t1 = min((-b + h) / a, te); float iy = 1. / (abs(rd.y) < 1e-5 ? 1e-5 : rd.y), ya = (Y0 - ro.y) * iy, yb = (Y0 - uLen * 1.42 - ro.y) * iy; t0 = max(t0, min(ya, yb)); t1 = min(t1, max(ya, yb)); if (t1 <= t0) return;
      float jit = ign(gl_FragCoord.xy), dt = .3, t = t0 + jit * .3, Tr = 1.; vec3 L = vec3(0.); float lod = log2(max(uPx * t0 / 20. * 128., 1e-3));
      for (int i = 0; i < 64; i++, t += dt) { if (t > t1) break; vec3 p = ro + rd * t; float s = Y0 - p.y, x = s / uLen, yw = p.y + uFoot; float rho = length(p.xz);
        float spread = 9. * exp(-max(yw - .5, 0.) / 4.5) * smoothstep(3., 12., uFoot); float Rm = 7.3 + spread; float mg = smoothstep(7., 24., s); dt = max(rho - Rm - 3., .3); if (rho > Rm + 4.) continue;
        vec4 id; float sdS = streams(p, s, id), sdM = rho - Rm; float sd = mix(sdS, sdM, mg);
        vec3 c1 = vec3(p.x, p.y * .62 + uTime * 46., p.z) / 21.; vec4 n1 = textureLod(tB, c1, max(lod, 0.)); vec4 n2 = textureLod(tB, c1 * 3.1 + n1.a * .3, max(lod + 1.6, 0.));
        float low = textureLod(tB, vec3(p.x, p.y * .5 + uTime * 40., p.z) / 58., 0.).a; float n = n1.r * .42 + n1.g * .28 + n2.g * .18 + n2.b * .12;
        // straight and solid for two thirds of its length, then torn to pieces
        float tail = smoothstep(.50, .74, x + (low - .5) * .5 + (.6 - n) * .55), turb = .22 * smoothstep(4., 24., s) + 1.5 * smoothstep(.50, 1.0, x);
        sd += turb * ((.60 - n) * 7. + (.5 - low) * 5.) + (.6 - n1.b) * .25 * smoothstep(.5, 6., s);
        dt = sd > 0. ? max(sd * .6, .14) : mix(.22, .62, mg); float den = smoothstep(.0, -.35 - turb * .9, sd); if (den <= 0.) continue;
        // streaks along the curtains
        vec4 k = textureLod(tB, vec3(cos(id.x) * .16, s * .012 - uTime * .9, sin(id.x) * .16) + id.z, 0.); float str = smoothstep(.25, .75, k.b * .6 + k.g * .25 + (k.a - .5) * .9); float cur = 1. - smoothstep(10., 34., s); vec4 k2 = s > 17. ? vec4(.6) : textureLod(tB, vec3(cos(id.x) * .47, s * .016 - uTime * 1.3, sin(id.x) * .47) + id.z * 2., 0.); float fine = smoothstep(.40, .74, k2.g * .45 + k2.b * .35 + k2.r * .2), young = smoothstep(11., 3., s + (k.a - .5) * 10.); float shell = mix(1., smoothstep(.15, .85, id.y), exp(-s / 3.));
        float heat = 1.12 - .22 * x + (.15 + turb) * ((n - .60) * 1.6 + (low - .5) * .8); heat *= mix(1., (.24 + 1.0 * str) * shell, cur * .8); heat = max(heat, 0.) * smoothstep(.0, -.8 - turb, sd) + .16 * den;
        // burnt out: first pale violet and clear, then thin tan smoke that is soon gone
        float gone = smoothstep(.92, 1.16, x), hole = smoothstep(.50 + .14 * smoothstep(.6, 1.25, x), .70 + .06 * x, n + (low - .5) * .3); vec3 gold = mix(vec3(.9, .16, .015) * .5, vec3(1., .40, .055) * 8., pow(clamp(str * .5 + fine * .8 - .15, 0., 1.), 2.)) * mix(.4, 1., shell); // the first metres: curtains of burning film, yellow threads with dark gaps between them
        vec3 cold = mix(vec3(1.5, 1.32, 2.1) * (.35 + 1.9 * hole * hole), vec3(.95, .74, .54) * 1.1, gone);
        float sig = mix(mix(1.3, .55, mg), mix(.34, .07, gone) * hole * smoothstep(1.42, 1.1, x), tail) * den * mix(.10 + .90 * smoothstep(.15, .55, heat), 1., tail); sig *= 1. + 3. * young * (1. - mg); float al = (1. - exp(-sig * dt)) * (t > sd0 + 1. ? veil : 1.); L += Tr * al * mix(mix(ramp(heat), gold, young * (1. - mg)), cold, tail); Tr *= 1. - al; if (Tr < .01) break; }
      gl_FragColor.rgb += L * uPow; gl_FragColor.a = (1. - Tr) * min(uPow * 1.5, 1.); }`, U);
  return { U, draw(target, st) { const c = engine.camera; U.uCamW.value.copy(c.matrixWorld); U.uCam.value.setFromMatrixPosition(c.matrixWorld); Object.assign(U.tD, { value: st.depth }); U.tSm.value = st.smoke.textures[0]; U.tSd.value = st.smoke.textures[1]; U.uPx.value = 2 * Math.tan(c.fov * Math.PI / 360) / target.height; engine.pass(m, target); }, dispose() { m.dispose(); } };
}
