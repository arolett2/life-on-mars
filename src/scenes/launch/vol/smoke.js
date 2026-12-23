// Draws the smoke field: marches the distance field at half size, a different quarter of the pixels every frame, and builds the full picture from the frames before, moved along with the smoke and the camera.
import * as THREE from 'three';
import { volGLSL, ROT, ONTO, BIGF } from './volume.js';
const v = (value = null) => ({ value });

// light on a point of smoke. Shared with nothing else, but kept apart from the marching so it can be read.
const FIELD = `uniform sampler3D tB; uniform float uHoleR, uHoleL; uniform vec3 uHoleA, uHoleD; ${ROT} ${ONTO}
${volGLSL('H', true)}
// the flame keeps a tube open
float hole(vec3 p){ if (uHoleR <= 0.) return -1e3; vec3 h = p - uHoleA; float s = dot(h, uHoleD); if (s < -6.) return -1e3; return uHoleR * smoothstep(uHoleL + 22., uHoleL - 22., s) * 1.3 - .3 * uHoleR - length(h - uHoleD * s); }
vec4 D4(vec3 p){ vec4 a = vec4(1e3, 0., 5., .5); if (uHOn > .5) a = HD(p); a.x = max(a.x, hole(p)); return a; }
float D1(vec3 p){ return D4(p).x; }
// height of the cauliflower over a lobe, in lobe radii, and how deep in a crease (0) or on a top (1) the place is
vec2 heap(vec3 c, float px, float so){ float l0 = max(log2(max(px * 128., 1e-3)), 0.); // px: size of a pixel in noise tiles
  vec4 a = textureLod(tB, c, l0); vec4 b = textureLod(tB, c * 3.7 + a.a * .25, l0 + 1.9);
  float h = ${BIGF('c').replaceAll('tN', 'tB')} + .20 * (a.r - .58) + (.17 - .05 * so) * (a.g - .6) * (.35 + .9 * a.r) + (.085 - .055 * so) * (a.b - .6) * (.3 + a.g) + (.040 - .032 * so) * (b.g - .6) * (.3 + a.b) + .014 * (1. - so) * (b.b - .6);
  return vec2(h, clamp((a.r * .30 + a.g * .34 + a.b * .24 + b.g * .12 - .30) * 1.7, 0., 1.)); }
struct Hit { float d, cav, r; int id;  };
void one(sampler2D tL, int i, vec3 p, float px, inout Hit h){ if (i < 0) return; vec4 A = texelFetch(tL, ivec2(0, i), 0); vec3 R = p - A.xyz; float l = length(R) - A.w; if (l - A.w * .40 > h.d + .7) return; vec4 Q = texelFetch(tL, ivec2(1, i), 0), S = texelFetch(tL, ivec2(2, i), 0);
  vec2 e = heap(rot(vec4(-Q.xyz, Q.w), R) * onto(length(R) / A.w) / A.w * .5 + S.xyz, px / (A.w * 2.), step(1.5, S.w)); l -= e.x * A.w; const float K = .7; float b = clamp(.5 + .5 * (h.d - l) / K, 0., 1.); if (b <= 0.) return; float dm = mix(h.d, l, b) - K * b * (1. - b); if (b > .5) { h.r = A.w; h.id = i; } h.cav = mix(h.cav, e.y, b) - .5 * b * (1. - b); h.d = dm; }
// the exact field: the few lobes nearest to p, with all their detail
Hit exact(vec3 p, float px){ Hit h = Hit(1e3, .5, 5., -1);
  if (uHOn > .5 && Hbox((p - uHO) / uHN.w) <= 0.) { ivec4 n = Hnear(p); one(tHL, n.x, p, px, h); if (n.y != n.x) one(tHL, n.y, p, px, h); if (n.z != n.x && n.z != n.y) one(tHL, n.z, p, px, h); if (n.w != n.x && n.w != n.y && n.w != n.z) one(tHL, n.w, p, px, h); }
  h.d = max(h.d, hole(p) + h.r * .2 * (h.cav - .5)); return h; }
// the same from two of them: enough on the way in
float quick(vec3 p, float px){ Hit h = Hit(1e3, .5, 5., -1);
  if (uHOn > .5 && Hbox((p - uHO) / uHN.w) <= 0.) { ivec2 n = Htwo(p); one(tHL, n.x, p, px, h); if (n.y != n.x) one(tHL, n.y, p, px, h); }
  return max(h.d, hole(p) + h.r * .2 * (h.cav - .5)); }`;

const SPAN = `vec2 hit(vec3 ro, vec3 inv, vec3 a, vec3 b){ vec3 t0 = (a - ro) * inv, t1 = (b - ro) * inv, mn = min(t0, t1), mx = max(t0, t1); return vec2(max(mn.x, max(mn.y, mn.z)), min(mx.x, min(mx.y, mx.z))); }
  vec2 span(vec3 ro, vec3 rd){ vec3 inv = 1. / (rd + vec3(equal(rd, vec3(0.))) * 1e-6); float t0 = 1e6, t1 = -1.;
    if (uHOn > .5) { vec2 h = hit(ro, inv, uHO, uHO + uHN.xyz * uHN.w); if (h.y > max(h.x, 0.)) { t0 = min(t0, h.x); t1 = max(t1, h.y); } }
    return vec2(max(t0, .3), t1); }`;

export function createSmokePass(engine, H, pad, light) {
  const U = { uHoleR: v(0), uHoleL: v(0), uHoleA: v(new THREE.Vector3()), uHoleD: v(new THREE.Vector3(0, -1, 0)), tB: v(), tD: v(), tP: v(), uCamW: v(new THREE.Matrix4()), uCam: v(new THREE.Vector3()), uFull: v(new THREE.Vector2()), uJ: v(new THREE.Vector2()), uPx: v(0.001), uSun: v(light.sunDir), uSunC: v(new THREE.Vector3()), uAmbT: v(new THREE.Vector3()), uAmbB: v(new THREE.Vector3()), uFA: v(new THREE.Vector3()), uFB: v(new THREE.Vector3()), uFC: v(new THREE.Vector3()), uTP: v(new THREE.Vector3(0, -3, -243)), uTC: v(new THREE.Vector3()), uFR: v(0), uDbg: v(0), ...H.uniforms('H', pad) };
  const march = engine.passMaterial(`layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
    uniform sampler2D tD, tP; uniform mat4 uCamW; uniform vec3 uCam, uSun, uSunC, uAmbT, uAmbB, uFA, uFB, uFC, uTP, uTC; uniform vec2 uFull, uJ; uniform float uPx, uFR, uDbg;
    ${FIELD}
    ${SPAN}
    void main(){ vec2 px = floor(gl_FragCoord.xy) * 2. + uJ; vec2 uv = (px + .5) / uFull; vec4 q = uProjInv * vec4(uv * 2. - 1., 1., 1.); vec3 rd = normalize((uCamW * vec4(q.xyz / q.w, 0.)).xyz), ro = uCam;
      o0 = vec4(0., 0., 0., 1.); o1 = vec4(1e4, 0., 0., 0.); vec2 sp2 = span(ro, rd); float t0 = max(sp2.x, texelFetch(tP, ivec2(px) / 8, 0).x), t1 = sp2.y; if (t1 <= t0) return;
      // solid things end the ray: the farthest of the neighbours, so that thin bars leave the smoke behind them whole
      float zs = 0.; for (int i = 0; i < 4; i++) { vec2 o = (vec2(i & 1, i >> 1) * 2. - 1.) * 2.5; zs = max(zs, texture2D(tD, uv + o / uFull).x); } zs = max(zs, texture2D(tD, uv).x);
      vec4 sp = uProjInv * vec4(uv * 2. - 1., zs * 2. - 1., 1.); float ts = length(sp.xyz / sp.w); t1 = min(t1, ts + 1.); if (t1 <= t0) return;
      float t = max(t0, 2.4), Tr = 1., th = -1., best = 1., px1 = uPx, last = 1e3, tl = t; vec4 d;
      for (int i = 0; i < 56; i++) { if (t > t1) break; vec3 p = ro + rd * t; d = D4(p); float M = .17 * d.z + .3; if (d.x > M + .4) { last = d.x - M; tl = t; t += max(last, .4); continue; }
        float foot = px1 * t; float s = min(quick(p, foot), d.x + 3.);
        if (s < foot * .3) { th = last < 1e2 && last > s ? mix(tl, t, clamp(last / (last - s), 0., 1.)) : t; Tr = 0.; break; }
        float q = s / (.32 + .045 * d.z + foot * 1.2); if (q < best) { best = q; th = t; } last = s; tl = t; t += max(s * .85, max(foot * 1.1, .10 + .02 * d.z)); }
      if (Tr > 0. && th > 0.) { best = 1. - best; Tr = 1. - best * best * (3. - 2. * best); } float A = 1. - Tr;
      if (A < .004) return; if (uDbg > 4.5 && uDbg < 5.5) { o0 = vec4(vec3(A), Tr); o1 = vec4(th, 0., 0., 0.); return; } vec3 p = ro + rd * th; float foot = px1 * th;
      // surface: normal of the detailed field
      float close = 1. - smoothstep(.03, .12, foot); float e = max(foot * 1.2, .26 + .14 * close); foot = max(foot, .10); Hit h0 = exact(p, foot); vec2 k = vec2(e, 0.); vec3 n = vec3(exact(p + k.xyy, foot).d, exact(p + k.yxy, foot).d, exact(p + k.yyx, foot).d) - h0.d; float nl = length(n); n = nl > 1e-5 ? n / nl : -rd; float cav = h0.cav; vec4 dc = D4(p);
      // broad shape: normal of the lobes alone, for the light that has wandered through the smoke
      float E = 2.8; k.x = E; vec3 g = vec3(D1(p + k.xyy), D1(p + k.yxy), D1(p + k.yyx)) - dc.x; float gn = length(g); g = gn > 1e-5 ? g / gn : n;
      float r = h0.r; vec4 mo = h0.id < 0 ? vec4(0.) : texelFetch(tHL, ivec2(3, h0.id), 0);
      // sun: a march through the lobes for the big shadows, a short one through the detail for the creases
      float vis = 1., s = 1.2; vec3 so = p + g * .8 + n * .4; for (int i = 0; i < 10; i++) { float D = D1(so + uSun * s) + .06 * r; vis = min(vis, .5 + .5 * D / (.10 * s + .5)); if (vis < 0.) break; s += clamp(D, .9 + .12 * s, 26.); if (s > 170.) break; } vis = clamp(vis, 0., 1.); vis = vis * vis * (3. - 2. * vis);
      vec3 ps = p + n * (foot - min(h0.d, 0.) * 1.4 + .012 * r); float fine = 1., fs = max(.05 * r, foot * 2.) + .4 * close; for (int i = 0; i < 3; i++) { float D = quick(ps + uSun * fs, foot); fine = min(fine, .5 + .5 * D / (.22 * fs + foot + .55 * close)); fs *= 2.6; } fine = clamp(fine, 0., 1.);
      // sky: how open the place is, at the scale of lobes and of creases
      float ao = 1.; { float o = 0., wt = 1.; for (int i = 1; i <= 4; i++) { float q2 = float(i * i) * 1.6; o += wt * max(q2 - D1(p + mix(g, vec3(0., 1., 0.), .25) * q2), 0.) / q2; wt *= .72; } ao = exp(-o * .95); }
      float cv2 = cav * cav; float ndl = dot(normalize(mix(n, g, max(.60 * close, .28)) + 1e-4), uSun), gdl = dot(g, uSun);
      float tone = dc.w; vec3 alb = mix(vec3(.72, .61, .50), vec3(.94, .92, .90), tone * tone);
      float direct = max(ndl * .82 + .18, 0.) * vis * mix(.25, 1., fine); float wander = (.5 + .5 * gdl) * mix(.12, 1., vis) * (.35 + .65 * cav); // light that has bounced about under the skin
      vec3 L = alb * uSunC * (direct * .80 + wander * .20); vec3 up = mix(uAmbB, uAmbT, n.y * .35 + g.y * .15 + .5); L += alb * up * ao * (.30 + .70 * cav);
      // the flame inside: four places along it, wrapped; colour drains to orange and brown with the way through the smoke
      float fe = 0., fnear = 1e3; vec3 sn = normalize(mix(n, g, .62) + 1e-4); for (int i = 0; i < 4; i++) { vec3 fl = mix(uFA, uFB, (float(i) + .5) * .25) - p; float f2 = dot(fl, fl); fl /= sqrt(f2); fe += max(dot(sn, fl) * .58 + .42, 0.) / (f2 + 60.); }
      { vec3 ab = uFB - uFA; float l = clamp(dot(p - uFA, ab) / max(dot(ab, ab), 1e-3), 0., 1.); fnear = length(p - uFA - ab * l); }
      float way = max(fnear - 9., 0.), soft2 = mix(.72, 1., cav); vec3 tint = exp(-way * vec3(.026, .044, .072)); L += uFC * tint * fe * .25 * .34 * soft2 * alb;
      // glow through the smoke itself: strongest in the creases, where the skin is thinnest
      L += uFC * vec3(1., .60, .30) * exp(-way * vec3(.05, .085, .16)) / (fnear * fnear + 160.) * .10 * (1.25 - .75 * cav);
      // the mouth of the trench, a second furnace low on the north side
      { vec3 fl = uTP - p; float f2 = dot(fl, fl), fd = sqrt(f2); float w = max(dot(sn, fl / fd) * .52 + .48, 0.); L += uTC * exp(-max(fd - 6., 0.) * vec3(.022, .050, .10)) * w / (f2 + 70.) * soft2 * alb; }
      // exhaust still burning as it comes out
      float ht = clamp(mo.w * 1.5 - .35 * cav - .1, 0., 1.); L += vec3(1., .36, .07) * 34. * ht * ht * ht * uFR + vec3(1., .55, .2) * 10. * pow(ht, 6.) * uFR;
      // the camera itself is in the smoke: no surface to see, only light that has wandered in
      { float deep = smoothstep(1.5, -2.5, D1(ro)) * smoothstep(22., 6., th); if (deep > 0.) { float dl = length(ro - uFA); vec3 inl = uAmbT * 1.1 + uSunC * .05 + uFC * vec3(1., .80, .45) * exp(-dl * .012) / (dl * dl + 900.) * .32; L = mix(L, inl * (.85 + .4 * cav), deep * .92); } }
      vec3 mv = mo.xyz; float a = 1. - Tr; if (uDbg > .5) L = uDbg < 1.5 ? vec3(vis, fine, ao) * 3. : uDbg < 2.5 ? n * 2. + 2. : uDbg < 3.5 ? vec3(cav, smoothstep(1.5, -2.5, D1(ro)), h0.d) * 3. : vec3(direct, wander, fe * 1000.) * 3.; o0 = vec4(min(L, vec3(80.)) * a, Tr); o1 = vec4(th, mv); }`, U, { glslVersion: THREE.GLSL3 });

  // one thick ray for every 8 x 8 pixels finds how far the thin ones may jump at once
  const scout = engine.passMaterial(`uniform mat4 uCamW; uniform vec3 uCam; uniform vec2 uFull; uniform float uPx; ${FIELD} ${SPAN}
    void main(){ vec2 uv = floor(gl_FragCoord.xy) * 8. + 4.; vec4 q = uProjInv * vec4(uv / uFull * 2. - 1., 1., 1.); vec3 rd = normalize((uCamW * vec4(q.xyz / q.w, 0.)).xyz); vec2 s = span(uCam, rd); if (s.y <= s.x) { gl_FragColor = vec4(1e5); return; }
      float t = max(s.x - 1., .3), k = uPx * 6.2; for (int i = 0; i < 70; i++) { vec4 d = D4(uCam + rd * t); float f = d.x - .22 * d.z - 1.2 - k * t; if (f < .3) break; t += f * .96; if (t > s.y) { t = 1e5; break; } } gl_FragColor = vec4(t > 9e4 ? t : max(t - 1., .3)); }`, U);

  // full-size picture: this frame's quarter of the pixels over the earlier ones
  const RU = { tP: U.tP, tS: v(), tSd: v(), tH0: v(), tH1: v(), uHalf: v(new THREE.Vector2()), uJ: U.uJ, uCamW: U.uCamW, uCam: U.uCam, uPrev: v(new THREE.Matrix4()), uFirst: v(0) };
  const resolve = engine.passMaterial(`layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; uniform sampler2D tS, tSd, tH0, tH1, tP; uniform vec2 uHalf, uJ; uniform mat4 uCamW, uPrev; uniform vec3 uCam; uniform float uFirst;
    vec4 cr(sampler2D t, vec2 uv){ vec2 p = uv * uRes - .5, f = fract(p), i = floor(p) + .5; vec2 w0 = f * (-.5 + f * (1. - .5 * f)), w1 = 1. + f * f * (-2.5 + 1.5 * f), w2 = f * (.5 + f * (2. - 1.5 * f)), w3 = f * f * (-.5 + .5 * f), w12 = w1 + w2; vec2 a = (i - 1.) / uRes, b = (i + w2 / w12) / uRes, c = (i + 2.) / uRes;
      vec4 s = texture2D(t, vec2(b.x, a.y)) * w12.x * w0.y + texture2D(t, vec2(a.x, b.y)) * w0.x * w12.y + texture2D(t, b) * w12.x * w12.y + texture2D(t, vec2(c.x, b.y)) * w3.x * w12.y + texture2D(t, vec2(b.x, c.y)) * w12.x * w3.y; float w = w12.x * w0.y + w0.x * w12.y + w12.x * w12.y + w3.x * w12.y + w12.x * w3.y; return max(s / w, 0.); }
    vec4 tm(vec4 c){ return vec4(c.rgb / (1. + max(c.r, max(c.g, c.b))), c.a); } vec4 itm(vec4 c){ return vec4(c.rgb / max(1. - max(c.r, max(c.g, c.b)), .008), c.a); }
    void main(){ ivec2 P = ivec2(gl_FragCoord.xy); if (texelFetch(tP, P / 8, 0).x > 9e4) { o0 = vec4(0., 0., 0., 1.); o1 = vec4(1e4, 0., 0., 0.); return; } ivec2 hs = ivec2(uHalf) - 1; vec2 rel = (gl_FragCoord.xy - .5 - uJ) * .5; ivec2 h0 = ivec2(floor(rel + .5)); bool mine = all(equal(h0 * 2 + ivec2(uJ), P));
      if (uFirst > .5) { if (mine) { o0 = texelFetch(tS, clamp(h0, ivec2(0), hs), 0); o1 = texelFetch(tSd, clamp(h0, ivec2(0), hs), 0); } else { o0 = texelFetch(tH0, P, 0); o1 = texelFetch(tH1, P, 0); } return; }
      vec4 mn = vec4(1e9), mx = vec4(-1e9), m1 = vec4(0.), m2 = vec4(0.), near = vec4(1e4, 0., 0., 0.), sum = vec4(0.); float ws = 0.; vec4 dSum = vec4(0.); 
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { ivec2 h = clamp(h0 + ivec2(x, y), ivec2(0), hs); vec4 c = tm(texelFetch(tS, h, 0)); vec4 d = texelFetch(tSd, h, 0); mn = min(mn, c); mx = max(mx, c); m1 += c; m2 += c * c; if (d.x < near.x) near = d; vec2 o = vec2(h0 + ivec2(x, y)) - rel; float w = exp(-dot(o, o) * 2.6); sum += c * w; ws += w; }
      vec4 cur = sum / ws; m1 /= 9.; vec4 sd = sqrt(max(m2 / 9. - m1 * m1, 0.)); vec4 own = texelFetch(tSd, clamp(h0, ivec2(0), hs), 0); if (own.x < 9e3) near = own;
      vec4 q = uProjInv * vec4(vUv * 2. - 1., 1., 1.); vec3 rd = normalize((uCamW * vec4(q.xyz / q.w, 0.)).xyz); vec3 w = uCam + rd * min(near.x, 5e3) - near.yzw; vec4 pc = uPrev * vec4(w, 1.); vec2 pu = pc.xy / max(pc.w, 1e-4) * .5 + .5;
      if (pc.w <= 0. || any(lessThan(pu, vec2(0.))) || any(greaterThan(pu, vec2(1.)))) { o0 = itm(cur); o1 = near; return; }
      vec4 hi = tm(cr(tH0, pu)); vec4 lo = max(mn, m1 - 1.6 * sd) - .004, up = min(mx, m1 + 1.6 * sd) + .004; lo = min(lo, cur); up = max(up, cur); vec4 hc = clamp(hi, lo, up);
      // where the old picture does not fit, all four pixels lean on this one alike, or their pattern would show
      float sp = smoothstep(1.5, 9., length((pu - vUv) * uRes)), off = smoothstep(.01, .10, length((hi - hc).rgb) + abs(hi.a - hc.a)); vec4 mineC = tm(texelFetch(tS, clamp(h0, ivec2(0), hs), 0)); o0 = itm(mix(hc, mine ? mix(mineC, cur, off * .7) : cur, mix(mine ? mix(.5, .20, sp) : mix(.05, .13, sp), .45, off))); o1 = near; }`, RU, { glslVersion: THREE.GLSL3 });
  const J = [[0, 0], [1, 1], [1, 0], [0, 1]]; let frame = 0, cur = 0; const prev = new THREE.Matrix4(), vp = new THREE.Matrix4();
  return { U, march, resolve, fresh: true, fire(a, b, c, k) { U.uFA.value.copy(a); U.uFB.value.copy(b); U.uFC.value.copy(c); U.uFR.value = k; },
    // returns { color (premultiplied smoke light, a = what still shows through), dist }
    draw(depth, dbg, sc = 1) { U.uDbg.value = +dbg || 0; const cam = engine.camera, half = engine.surface('smoke', 0.5 * sc, { count: 2, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), hs = [0, 1].map((i) => engine.surface('smokeH' + i, sc, { count: 2 })), W = hs[0].width, HH = hs[0].height; if (hs[0].fresh || hs[1].fresh) { this.fresh = true; hs[0].fresh = hs[1].fresh = false; }
      U.tD.value = depth; U.uCamW.value.copy(cam.matrixWorld); U.uCam.value.setFromMatrixPosition(cam.matrixWorld); U.uFull.value.set(W, HH); U.uPx.value = 2 * Math.tan(cam.fov * Math.PI / 360) / HH; RU.uHalf.value.set(half.width, half.height); RU.uPrev.value.copy(prev); RU.tS.value = half.textures[0]; RU.tSd.value = half.textures[1]; RU.uFirst.value = this.fresh ? 1 : 0;
      const pre = engine.surface('smokeP', 0.125 * sc, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); U.tP.value = pre.texture; if (dbg !== 'nomarch') engine.pass(scout, pre); const n = this.fresh ? 4 : 1; for (let i = 0; i < n; i++) { const j = J[frame++ % 4]; U.uJ.value.set(j[0], j[1]); if (dbg !== 'nomarch') engine.pass(march, half); RU.tH0.value = hs[cur].textures[0]; RU.tH1.value = hs[cur].textures[1]; cur ^= 1; if (dbg !== 'noresolve') engine.pass(resolve, hs[cur]); }
      this.fresh = false; prev.copy(vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); return hs[cur]; },
    dispose() { march.dispose(); scout.dispose(); resolve.dispose(); } };
}
