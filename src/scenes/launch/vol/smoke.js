// Draws the smoke field: marches through its soft skin at half size, a different quarter of the pixels every frame, and builds the full picture from the frames before, moved along with the smoke and the camera.
import * as THREE from 'three';
import { volGLSL, ROT, ONTO, BIGF, BULGE, BUMP, SINK } from './volume.js';
const v = (value = null) => ({ value });

// light on a point of smoke. Shared with nothing else, but kept apart from the marching so it can be read.
const FIELD = `uniform sampler3D tB; uniform float uHoleR, uHoleL, uT, uWet; uniform vec3 uHoleA, uHoleD; ${ROT} ${ONTO} ${BULGE} ${BUMP}
${volGLSL('H', true)}
// the flame keeps a tube open
float hole(vec3 p){ if (uHoleR <= 0.) return -1e3; vec3 h = p - uHoleA; float s = dot(h, uHoleD); if (s < -6.) return -1e3; return uHoleR * smoothstep(uHoleL + 22., uHoleL - 22., s) * 1.3 - .3 * uHoleR - length(h - uHoleD * s); }
vec4 D4(vec3 p){ vec4 a = vec4(1e3, 0., 5., .5); if (uHOn > .5) a = HD(p); a.x = max(a.x, hole(p)); return a; }
float D1(vec3 p){ return D4(p).x; }
// ground mist: thick at the foot of the cloud, gone some twenty metres ahead of it, and over the wet trench and table from the first steam on. [per metre at the ground, height in metres]
// the sheet of mist spreads evenly from the pad, so its pattern grows with it: pushed outwards along the radius instead, it would run together into rings
float spread(){ return 3.6 / pow(max(uT - 16., 1.5), .8); }
uniform float uReach; vec2 mistAt(vec3 at){ vec2 xz = at.xz; float hy = clamp(at.y, 0., 13.); vec3 q = vec3(xz.x, 2., xz.y); float D = Hbox((q - uHO) / uHN.w) > 0. ? 99. : Hfar((q - uHO) / uHC.w); vec2 a = xz - vec2(0., clamp(xz.y, -258., -176.)); float wet = (length(a) - 4.) / max(uWet, .01); float sk = step(.01, uWet) * smoothstep(1., .45, wet), k = max(smoothstep(min(uReach, 23.), 2., D), sk * .95); if (k <= 0.) return vec2(0., 1.);
  vec2 o = xz - vec2(0., -190.); float r = length(o); vec2 dr = o / max(r, 1.); o *= spread(); vec4 n = textureLod(tB, vec3(o * .021, uT * .035), 0.), n2 = textureLod(tB, vec3(o * .083 - dr * hy * .05, uT * .06 + hy * .085), 0.);
  return vec2(k * mix(k, 1., .35) * smoothstep(.30, .62, n.a * .50 + n2.a * .50 + k * .20 - .08) * .85, .4 + (3.6 * k * n.a * min(.15 + uWet * .1 + smoothstep(12., 4., D), 1.) + smoothstep(16., 48., uWet) * 1.7 * k * smoothstep(.2, .7, n.a)) * mix(.35, 1.15, n2.a)); }
// height of the cauliflower over a lobe, in lobe radii, and how deep in a crease (0) or on a top (1) the place is. px: size of a pixel in noise tiles; so: 1 exhaust, 0 steam
vec2 heap(vec3 c, float px, float so, float far){ float l0 = max(log2(max(px * 128., 1e-3)), 0.);
  vec4 a = textureLod(tB, c, l0); vec4 b = l0 > 3.2 || far > .16 + .22 * a.r + .12 * a.g /* too far out for the finest lumps to matter */ ? vec4(.58, .6, .6, .5) : textureLod(tB, c * 3.7 + a.a * .25, l0 + 1.9);
  float h = ${BIGF('c').replaceAll('tN', 'tB')} + .20 * (a.r - .58) + (.17 - .03 * so) * (a.g - .6) * (.35 + .9 * a.r) + (.088 - .032 * so) * (a.b - .6) * (.3 + a.g) + (.044 - .018 * so) * (b.g - .6) * (.3 + a.b) + .020 * (1. - so * .4) * (b.b - .6);
  return vec2(h, clamp((a.r * .30 + a.g * .34 + a.b * .24 + b.g * .12 - .30) * 1.7, 0., 1.)); }
struct Hit { float d, cav, r, so, th; int id; };
void one(sampler2D tL, int i, vec3 p, float px, inout Hit h){ if (i < 0) return; vec4 A = texelFetch(tL, ivec2(0, i), 0); vec3 R = p - A.xyz; float l = length(R) - A.w; if (l - A.w * .40 > h.d + 1.2) return; vec4 Q = texelFetch(tL, ivec2(1, i), 0), S = texelFetch(tL, ivec2(2, i), 0); float so = step(1.5, mod(S.w, 4.)), thin = floor(S.w * .25) / 31.;
  float E = bump(A.w); vec2 e = heap(rot(vec4(-Q.xyz, Q.w), R) * onto(length(R) / A.w) / E * .5 + S.xyz, px / (E * 2.), so, l / E); l -= e.x * E - thin * (${SINK.toFixed(2)} + .28 * (1. - e.y)) * A.w; float K = .45 + .05 * A.w; float b = clamp(.5 + .5 * (h.d - l) / K, 0., 1.); if (b <= 0.) return; float dm = mix(h.d, l, b) - K * b * (1. - b); if (b > .5) { h.r = A.w; h.id = i; } h.so = mix(h.so, so, b); h.th = mix(h.th, thin, b); h.cav = mix(h.cav, e.y, b) - .5 * b * (1. - b); h.d = dm; }
// the exact field: the few lobes nearest to p, with all their detail
Hit exact(vec3 p, float px){ Hit h = Hit(1e3, .5, 5., 1., 0., -1);
  if (uHOn > .5 && Hbox((p - uHO) / uHN.w) <= 0.) { ivec4 n = Hnear(p); one(tHL, n.x, p, px, h); if (n.y != n.x) one(tHL, n.y, p, px, h); if (n.z != n.x && n.z != n.y) one(tHL, n.z, p, px, h); if (n.w != n.x && n.w != n.y && n.w != n.z) one(tHL, n.w, p, px, h);
    // where many lobes meet, the four across the corners too, or a cell shows as an angular patch
    ivec4 m = Hrest(p); for (int i = 0; i < 4; i++) { int k = m[i]; if (k == n.x || k == n.y || k == n.z || k == n.w || i > 0 && k == m[0] || i > 1 && k == m[1] || i > 2 && k == m[2]) continue; one(tHL, k, p, px, h); } }
  h.d = max(h.d, hole(p) + h.r * .2 * (h.cav - .5)); return h; }
// the same from two of them: enough on the way in
Hit quick(vec3 p, float px){ Hit h = Hit(1e3, .5, 5., 1., 0., -1);
  if (uHOn > .5 && Hbox((p - uHO) / uHN.w) <= 0.) { ivec2 n = Htwo(p); one(tHL, n.x, p, px, h); if (n.y != n.x) one(tHL, n.y, p, px, h); }
  h.d = max(h.d, hole(p) + h.r * .2 * (h.cav - .5)); return h; }`;

const SPAN = `vec2 hit(vec3 ro, vec3 inv, vec3 a, vec3 b){ vec3 t0 = (a - ro) * inv, t1 = (b - ro) * inv, mn = min(t0, t1), mx = max(t0, t1); return vec2(max(mn.x, max(mn.y, mn.z)), min(mx.x, min(mx.y, mx.z))); }
  vec2 span(vec3 ro, vec3 rd){ vec3 inv = 1. / (rd + vec3(equal(rd, vec3(0.))) * 1e-6); float t0 = 1e6, t1 = -1.;
    if (uHOn > .5) { vec2 h = hit(ro, inv, uHO, uHO + uHN.xyz * uHN.w); if (h.y > max(h.x, 0.)) { t0 = min(t0, h.x); t1 = max(t1, h.y); } }
    return vec2(max(t0, .3), t1); }`;

export function createSmokePass(engine, H, pad, light) {
  const U = { uHoleR: v(0), uHoleL: v(0), uHoleA: v(new THREE.Vector3()), uHoleD: v(new THREE.Vector3(0, -1, 0)), tB: v(), tD: v(), tP: v(), uCamW: v(new THREE.Matrix4()), uCam: v(new THREE.Vector3()), uFull: v(new THREE.Vector2()), uJ: v(new THREE.Vector2()), uPx: v(0.001), uSun: v(light.sunDir), uSunC: v(new THREE.Vector3()), uAmbT: v(new THREE.Vector3()), uAmbB: v(new THREE.Vector3()), uFA: v(new THREE.Vector3()), uFB: v(new THREE.Vector3()), uFC: v(new THREE.Vector3()), uTP: v(new THREE.Vector3(0, -3, -243)), uTC: v(new THREE.Vector3()), uFR: v(0), uDbg: v(0), uGl: v(0), uBur: v(0), uLens: v(1), uReach: v(23), uT: v(0), uWet: v(0), uFr: v(0), ...H.uniforms('H', pad) };
  const march = engine.passMaterial(`layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
    uniform sampler2D tD, tP; uniform mat4 uCamW; uniform vec3 uCam, uSun, uSunC, uAmbT, uAmbB, uFA, uFB, uFC, uTP, uTC; uniform vec2 uFull, uJ; uniform float uPx, uFR, uDbg, uFr, uGl, uBur, uLens;
    ${FIELD}
    ${SPAN}
    // torn wisps close to the lens: finer than the lobes carry, and drifting past on their own
    float wisp(vec3 p){ vec3 q = p - vec3(1.9, 1.6, 2.2) * uT; vec4 a = textureLod(tB, q * .034, 0.), b = textureLod(tB, q * .13 + a.a * .3, 0.), c = textureLod(tB, q * .47 + b.a * .2, 0.); return a.a * .40 + b.a * .30 + b.r * .16 + c.a * .14; }
    // light on the smoke at p. foot: size of a pixel there; w: depth of the soft skin; nk: 1 close to the lens; skin: 1 where one sees through its edge
    vec3 shade(vec3 p, vec3 rd, float th, float foot, float w, float nk, float skin, out vec3 mv){
      float e = max(foot * 1.3, .24 + .30 * min(w, 1.)); foot = max(foot, .05); Hit h0 = exact(p, foot); vec2 k = vec2(e, 0.); vec3 n = vec3(exact(p + k.xyy, foot).d, exact(p + k.yxy, foot).d, exact(p + k.yyx, foot).d) - h0.d; float nl = length(n); n = nl > 1e-5 ? n / nl : -rd; float cav = h0.cav; vec4 dc = D4(p);
      // broad shape: normal of the lobes alone, for the light that has wandered through the smoke
      k.x = 2.8; vec3 g = vec3(D1(p + k.xyy), D1(p + k.yxy), D1(p + k.yyx)) - dc.x; float gn = length(g); g = gn > 1e-5 ? g / gn : n; n = normalize(mix(n, g, nk * .9) + 1e-5); cav = mix(cav, .62, nk * .85);
      float r = h0.r; vec4 mo = h0.id < 0 ? vec4(0.) : texelFetch(tHL, ivec2(3, h0.id), 0); mv = mo.xyz; if (h0.id >= 0) mv += cross(texelFetch(tHL, ivec2(4, h0.id), 0).xyz, p - texelFetch(tHL, ivec2(0, h0.id), 0).xyz); mv *= 1. - nk;
      // sun: a march through the lobes for the big shadows, a short one through the detail for the creases
      float vis = 1., s = 1.2; vec3 so = p + g * .8 + n * .4; for (int i = 0; i < 7; i++) { float D = D1(so + uSun * s) + .06 * r; vis = min(vis, .5 + .5 * D / (.12 * s + .7)); if (vis < 0.) break; s += clamp(D, .9 + .20 * s, 30.); if (s > 170.) break; } vis = clamp(vis, 0., 1.); vis = vis * vis * (3. - 2. * vis);
      vec3 ps = p + n * (foot - min(h0.d, 0.) * 1.2 + .012 * r); float fine = 1., fs = max(.05 * r, foot * 2.) + .5 * w; for (int i = 0; i < 3; i++) { float D = quick(ps + uSun * fs, foot).d; fine = min(fine, .5 + .5 * D / (.22 * fs + foot + .5 * w)); fs *= 2.6; } fine = mix(clamp(fine, 0., 1.), .8, nk);
      // sky: how open the place is, at the scale of lobes and of creases
      float ao = 1.; { float o = 0., wt = 1.; for (int i = 1; i <= 3; i++) { float q2 = float(i * i) * 1.9; o += wt * max(q2 - D1(p + mix(g, vec3(0., 1., 0.), .25) * q2), 0.) / q2; wt *= .72; } ao = exp(-o * 1.05); }
      float crease = mix(.18, 1., smoothstep(.14, .80, cav)); // light is lost in the folds, whatever it comes from
      float ndl = dot(normalize(mix(n, g, .28 + .25 * h0.so) + 1e-4), uSun), gdl = dot(g, uSun);
      float tone = dc.w; vec3 alb = mix(vec3(.64, .55, .47), vec3(.86, .83, .84), tone);
      float direct = max(ndl * .86 + .14, 0.) * vis * mix(.22, 1., fine); float wander = (.5 + .5 * gdl) * mix(.10, 1., vis);
      float rim = skin * pow(max(dot(rd, uSun), 0.), 4.) * mix(.2, 1., vis); // the sun through a thin edge
      vec3 L = alb * uSunC * (direct * .88 * crease + wander * .13 * crease + rim * .55); vec3 up = mix(uAmbB, uAmbT, n.y * .35 + g.y * .15 + .5); L += alb * up * ao * crease * 1.15;
      // the flame inside: four places along it, wrapped. On its way through other smoke the light is lost quickly, blue first
      float fe = 0.; vec3 sn = normalize(mix(n, g, .42) + 1e-4); for (int i = 0; i < 4; i++) { vec3 fl = mix(uFA, uFB, (float(i) + .5) * .25) - p; float f2 = dot(fl, fl); fl /= sqrt(f2); fe += max(dot(sn, fl) * .70 + .30, 0.) / (f2 + 50.); }
      vec3 ab = uFB - uFA; float al = clamp(dot(p - uFA, ab) / max(dot(ab, ab), 1e-3), 0., 1.); vec3 fv = uFA + ab * al - p; float fn = length(fv); fv /= max(fn, 1e-3); float way = max(fn - 9., 0.);
      float thick = 0.; if (uFC.x > 1.) { float a0 = .8, L1 = min(way, 60.); for (int i = 0; i < 5; i++) { if (a0 > L1) break; float a1 = min(a0 * 2.2 + .6, L1 + .01), m = (a0 + a1) * .5; thick += clamp(.55 - D1(p + g * .9 + fv * m) * .45, 0., 1.) * (a1 - a0); a0 = a1; } }
      float bur = uBur * min(way, 24.) * smoothstep(75., 35., fn); // while the flame is buried, only the smoke right beside it is white-hot, then orange, then brown
      vec3 lost = exp(-thick * vec3(.044, .064, .095) - way * vec3(.013, .020, .031) - bur * vec3(.040, .062, .085)); L += uFC * lost * fe * .25 * .32 * mix(.13, 1.9, smoothstep(12., 84., fn)) * crease * sqrt(crease) * alb; // a column of fire falls off more slowly than a point
      // glow through the smoke itself. The folds stay dark, or a look down on it from the tower has no relief at all
      L += uFC * vec3(1., .66, .36) * exp(-way * vec3(.066, .090, .125) - bur * vec3(.030, .045, .060)) / (fn * fn + 160.) * .050 * mix(.34, 1.25, smoothstep(.16, .80, cav));
      // once the flame stands free over the cloud, its light goes in from all sides and wanders: the whole heap glows, and goes dark within three seconds as she leaves
      L += uFC * vec3(1., .80, .72) * uGl * exp(-way * vec3(.007, .0105, .015)) / (fn * fn + 1100.) * alb * mix(.45, 1., crease) * mix(.55, 1., .5 + .5 * dot(sn, fv));
      // the mouth of the trench, a second furnace low on the north side
      if (uTC.x > 30.) { vec3 fl = uTP - p; float f2 = dot(fl, fl), fd = sqrt(f2); fl /= fd; float th2 = 0., a0 = 1.; for (int i = 0; i < 3; i++) { th2 += clamp(.55 - D1(p + g * .9 + fl * a0) * .45, 0., 1.) * a0 * 1.3; a0 *= 2.6; if (a0 > fd) break; } float w2 = max(dot(sn, fl) * .55 + .45, 0.); L += uTC * exp(-max(fd - 6., 0.) * vec3(.020, .030, .044) - th2 * vec3(.035, .050, .075)) * w2 / (f2 + 320.) * 1.12 * crease * alb; }
      // exhaust still burning as it comes out
      float ht = clamp(mo.w * 1.5 - .35 * cav - .1, 0., 1.); L += vec3(1., .42, .11) * 20. * ht * ht * ht * uFR + vec3(1., .60, .26) * 10. * pow(ht, 6.) * uFR;
      if (nk > 0.) { vec3 q = p - vec3(1.6, 1.2, 1.8) * uT; vec4 a = textureLod(tB, q * .11, 0.), b = textureLod(tB, q * .43 + a.a * .25, 0.); vec3 q2 = q + normalize(uSun * .7 + vec3(0., .5, 0.)) * .9; vec4 a2 = textureLod(tB, q2 * .11, 0.), b2 = textureLod(tB, q2 * .43 + a2.a * .25, 0.); float h1 = a.g * .40 + a.a * .40 + b.r * .12 + b.a * .08, h2 = a2.g * .40 + a2.a * .40 + b2.r * .12 + b2.a * .08; L *= mix(1., clamp(mix(.66, 1.28, smoothstep(.38, .66, h1)) + 2.4 * (h1 - h2), .55, 1.6), smoothstep(0., .45, nk)); } // small creases that only a near lens sees
      return min(L, vec3(80.)); }
    // light that has wandered into the thick of the smoke, where the camera itself is: no surface, only brighter and darker drifts, three depths of them that pass at their own pace
    float drift(vec3 rd, float r, float f){ vec3 q = (uCam + rd * r - vec3(2.6, 3.4, 3.1) * uT) * f; vec4 a = textureLod(tB, q, 1.), b = textureLod(tB, q * 2.7 + a.a * .35, 1.); return smoothstep(.40, .66, a.a * .55 + b.a * .20 + b.r * .25); }
    vec3 inside(vec3 p, vec3 rd){ vec3 fv = p - (uFA + uFB) * .5; float d2 = dot(fv, fv), d = sqrt(d2), h = clamp(p.y / 70., 0., 1.), q = drift(rd, 3.2, .085) * .34 + drift(rd, 7., .046) * .38 + drift(rd, 15., .026) * .28; vec3 day = uAmbT * mix(.7, 1.5, h) + uSunC * mix(.03, .10, h); return (day + uFC * vec3(1., .74, .48) * exp(-d * vec3(.020, .024, .030)) / (d2 + 900.) * .30) * mix(.34, 1.62, q); }
    void main(){ vec2 px = floor(gl_FragCoord.xy) * 2. + uJ; vec2 uv = (px + .5) / uFull; vec4 q = uProjInv * vec4(uv * 2. - 1., 1., 1.); vec3 rd = normalize((uCamW * vec4(q.xyz / q.w, 0.)).xyz), ro = uCam;
      o0 = vec4(0., 0., 0., 1.); o1 = vec4(1e4, 0., 0., 0.); vec2 pre = texelFetch(tP, ivec2(px) / 8, 0).xy; if (pre.x > 9e4 && pre.y < .5) return; vec2 sp2 = span(ro, rd); float t0 = max(sp2.x, pre.x), t1 = sp2.y;
      // solid things end the ray: the farthest of the neighbours, so that thin bars leave the smoke behind them whole
      float zs = 0.; for (int i = 0; i < 4; i++) { vec2 o = (vec2(i & 1, i >> 1) * 2. - 1.) * 2.5; zs = max(zs, texture2D(tD, uv + o / uFull).x); } zs = max(zs, texture2D(tD, uv).x);
      vec4 sp = uProjInv * vec4(uv * 2. - 1., zs * 2. - 1., 1.); float ts = length(sp.xyz / sp.w); t1 = min(t1, ts + 1.);
      float jit = mix(.3, .7, fract(ign(gl_FragCoord.xy) + uFr * .618034)), t = max(t0, .3), Tr = 1.;
      // through the soft skin of the smoke: every layer that is met keeps its own depth, so the edge of a near lobe does not mix with the far one behind it
      vec2 L1 = vec2(0.), L2 = vec2(0.); vec4 I1 = vec4(0.), I2 = vec4(0.); float a = 0., td = 0., wd = 0., nd = 0., first = 1.; bool in1 = false;
      if (t < t1) for (int i = 0; i < 84; i++) { bool out1 = t > t1; // a ray that grazes a heap takes longer and longer steps: one that ran out of them showed sky through the cloud behind
        float w = .3, nk = 0., s = 1e3, thn = 0.; vec3 p = ro + rd * t; float foot = uPx * t, M = 0.; vec4 d = vec4(1e3);
        if (!out1) { d = D4(p); nk = uLens * smoothstep(22., 5., t); M = .17 * d.z + .3; if (d.x < M + 1.8 + nk * 2.) { Hit h; if (t < 60.) h = exact(p, foot); else h = quick(p, foot); s = min(h.d, d.x + .10 * d.z + .3); float lee = .5 + .5 * dot(p - uHO - uHN.xyz * uHN.w * .5, vec3(.0045, 0., .0045)); w = mix(.20, .62, h.so) * (.8 + .5 * clamp(lee, 0., 1.)) + .012 * h.r + foot * 1.1 + nk * 1.1; thn = h.th; w *= 1. + 1.6 * thn; if (nk > 0.) s = mix(s, d.x - .4, nk) + nk * (wisp(p) - .5) * 5.5; } }
        bool on = s < w; if (in1 && !on) { if (a > .03) { if (L1.x == 0.) { L1 = vec2(a, td / a); I1 = vec4(wd / a, nd / a, 0., 0.); } else { L2 = vec2(L2.x + a, (L2.x * L2.y + td) / (L2.x + a)); I2 = vec4(wd / a, nd / a, 0., 0.); } a = td = wd = nd = 0.; } in1 = false; }
        if (out1 || Tr < .05) break;
        if (on) { if (!in1) { in1 = true; } float ds = max(w * .62, foot * .8), rho = smoothstep(w, -w * .5, s), sg = rho * mix(2.8 / w, .42, nk) * (1. - smoothstep(0., .72, thn)), al = 1. - exp(-sg * ds), k = Tr * al; a += k; td += k * (t + (jit - .5) * ds); wd += k * w; nd += k * nk; Tr *= 1. - al; t += ds * (first > .5 ? .4 + .6 * jit : 1.); first = 0.; }
        else { first = 1.; t += d.x > M + 1.8 + nk * 2. ? max(d.x - M - 1.4 - nk * 2., .5) : max((s - w) * .85, max(foot * 1.1, .12 + .02 * d.z) * (1. + .10 * float(i))); } }
      if (a > .03) { if (L1.x == 0.) { L1 = vec2(a, td / a); I1.xy = vec2(wd, nd) / a; } else { L2 = vec2(L2.x + a, (L2.x * L2.y + td) / (L2.x + a)); I2.xy = vec2(wd, nd) / a; } }
      if (Tr < .055) Tr = 0.; float A = 1. - Tr; vec3 col = vec3(0.), mv = vec3(0.), m2; float th = 1e4; if (L1.x + L2.x > 0.) { if (uDbg > 8.5) { o0 = vec4(vec3(A), Tr); o1 = vec4(L1.y, 0., 0., 0.); if (uDbg < 9.5) return; } float norm = A / (L1.x + L2.x), deep = smoothstep(2.5, -3.5, D1(ro)); L1.x *= norm; L2.x *= norm;
        if (L1.x > 0.) { vec3 p = ro + rd * L1.y; vec3 c = shade(p, rd, L1.y, uPx * L1.y, I1.x, I1.y, 1. - L1.x, mv); float k = max(deep * smoothstep(26., 7., L1.y), .45 * smoothstep(17., 5., L1.y)); if (k > 0.) c = mix(c, inside(p, rd), k); col += c * L1.x; th = L1.y; }
        if (L2.x > .16) { vec3 p = ro + rd * L2.y; vec3 c = shade(p, rd, L2.y, uPx * L2.y, I2.x, I2.y, 1. - L2.x, m2); float k = max(deep, .5) * smoothstep(46., 12., L2.y); if (k > 0.) c = mix(c, inside(p, rd), k); col += c * L2.x; if (L2.x > L1.x) { th = L2.y; mv = m2; } } else col += col / max(L1.x, 1e-3) * L2.x; }
      // the mist on the ground, that runs ahead of the lobes and hides their foot
      if (uDbg > 9.5 && uDbg < 10.5) return; if (pre.y > .5) { float te = Tr <= 0. ? min(th, ts) : ts, iy = 1. / (abs(rd.y) < 1e-5 ? 1e-5 : rd.y), ya = (13. - ro.y) * iy, yb = (-1. - ro.y) * iy, ma = max(min(ya, yb), .4), mb = min(max(ya, yb), te); ma = max(ma, sp2.x); mb = min(mb, sp2.y);
        if (mb > ma) { bool low = ro.y < 9.; float N = low ? 9. : 3.; float Tm = 1., tm = 0., wm = 0.; for (float i = 0.; i < N; i++) { float ta, tb; if (low) { vec2 g = vec2(i, i + 1.) / N; g = ma < 20. ? 3. + 260. * g * sqrt(g) : ma + min(mb - ma, 330.) * g; ta = i < .5 ? ma : clamp(g.x, ma, mb); tb = i > N - 1.5 ? mb : clamp(g.y, ma, mb); } else { ta = mix(ma, mb, i / N); tb = mix(ma, mb, (i + 1.) / N); } float ds = tb - ta; if (ds < .01) continue; vec2 D = mistAt((ro + rd * (ta + ds * (low ? .5 : .35 + .3 * jit)))); if (D.x <= 0.) continue; float y0 = max(ro.y + rd.y * ta, 0.), y1 = max(ro.y + rd.y * tb, 0.), od = abs(y1 - y0) < .02 ? ds * exp(-y0 / D.y) : ds * D.y * abs(exp(-y0 / D.y) - exp(-y1 / D.y)) / abs(y1 - y0); od *= 1. - smoothstep(4., 12.5, min(y0, y1)); float al = 1. - exp(-D.x * od); tm += Tm * al * (ta + ds * .5); wm += Tm * al; Tm *= 1. - al; }
          if (wm > .004) { tm /= wm; vec3 p = ro + rd * tm; float v = smoothstep(-1., 5., D1(p + uSun * 5. + vec3(0., 1., 0.))) * smoothstep(-2., 8., D1(p + uSun * 22.)); vec3 fv = uFA + (uFB - uFA) * clamp(dot(p - uFA, uFB - uFA) / max(dot(uFB - uFA, uFB - uFA), 1e-3), 0., 1.) - p; float f2 = dot(fv, fv); vec3 ft = uTP - p; float g2 = dot(ft, ft);
            vec3 c = vec3(.86, .82, .80) * (uSunC * .30 * v + mix(uAmbB, uAmbT, .75)) + uFC * vec3(1., .80, .58) * exp(-sqrt(f2) * vec3(.012, .016, .022)) / (f2 + 60.) * .085 + uTC * vec3(1., .8, .6) * exp(-sqrt(g2) * vec3(.018, .024, .034)) / (g2 + 420.) * .36; { vec2 o = (p.xz - vec2(0., -190.)) * spread(); vec4 q = textureLod(tB, vec3(o * .047, uT * .07), max(log2(uPx * tm * .047 * 128.), 0.)), q2 = textureLod(tB, vec3(o * .15 + q.a * .3, uT * .11), max(log2(uPx * tm * .15 * 128.), 0.)); c *= mix(.52, 1.35, smoothstep(.30, .78, q.r * .45 + q2.g * .35 + q2.a * .20)); } /* billows of it, that run outward */ float am = 1. - Tm;
            if (tm < th) { col = c * am + col * Tm; } else { col += c * am * Tr; } Tr *= Tm; if (th > 9e3 || (am > .5 && tm < th)) { th = tm; mv = vec3(0.); } } } }
      if (Tr > .996) return; if (uDbg > .5) col = (uDbg < 1.5 ? vec3(1. - Tr) : uDbg < 2.5 ? vec3(L1.x, L2.x, 0.) : uDbg < 3.5 ? vec3(I1.y) : vec3(th * .01)) * (1. - Tr) * 2.; o0 = vec4(col, Tr); o1 = vec4(th, mv); }`, U, { glslVersion: THREE.GLSL3 });

  // one thick ray for every 8 x 8 pixels finds how far the thin ones may jump at once
  const scout = engine.passMaterial(`uniform mat4 uCamW; uniform vec3 uCam; uniform vec2 uFull; uniform float uPx; ${FIELD} ${SPAN}
    void main(){ vec2 uv = floor(gl_FragCoord.xy) * 8. + 4.; vec4 q = uProjInv * vec4(uv / uFull * 2. - 1., 1., 1.); vec3 rd = normalize((uCamW * vec4(q.xyz / q.w, 0.)).xyz); vec2 s = span(uCam, rd); if (s.y <= s.x) { gl_FragColor = vec4(1e5, 0., 0., 1.); return; }
      float t = max(s.x - 1., .3), k = uPx * 6.2, mist = 0.; for (int i = 0; i < 70; i++) { vec4 d = D4(uCam + rd * t); float f = d.x - .22 * d.z - 3.4 * smoothstep(60., 10., t) - 1.9 - 3. * k * t; if (f < .3) break; t += f * .96; if (t > s.y) { t = 1e5; break; } }
      // is there mist on the ground along this ray?
      { float iy = 1. / (abs(rd.y) < 1e-4 ? 1e-4 : rd.y), pad = k * 1.5, ya = (13. - uCam.y) / (abs(rd.y) < 1e-4 ? 1e-4 : rd.y), yb = (-1. - uCam.y) * iy; if (abs(rd.y) < pad) { ya = 0.; yb = s.y; } float a = max(max(min(ya, yb), s.x), .3), b = min(max(ya, yb) + 12., s.y); if (b > a) for (int i = 0; i < 6; i++) { vec3 p = uCam + rd * mix(a, b, (float(i) + .5) / 6.); vec2 q = p.xz - vec2(0., clamp(p.z, -258., -176.)); if (Hfar((vec3(p.x, 2., p.z) - uHO) / uHC.w) < min(uReach, 22.) + (b - a) / 9. || uWet > 0. && length(q) < 5. + uWet + (b - a) / 9.) mist = 1.; } }
      gl_FragColor = vec4(t > 9e4 ? t : max(t - 1., .3), mist, 0., 1.); }`, U);

  // full-size picture: this frame's quarter of the pixels over the earlier ones
  const RU = { tP: U.tP, tS: v(), tSd: v(), tH0: v(), tH1: v(), uHalf: v(new THREE.Vector2()), uJ: U.uJ, uCamW: U.uCamW, uCam: U.uCam, uPrev: v(new THREE.Matrix4()), uFirst: v(0) };
  const resolve = engine.passMaterial(`layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; uniform sampler2D tS, tSd, tH0, tH1, tP; uniform vec2 uHalf, uJ; uniform mat4 uCamW, uPrev; uniform vec3 uCam; uniform float uFirst;
    vec4 cr(sampler2D t, vec2 uv){ vec2 p = uv * uRes - .5, f = fract(p), i = floor(p) + .5; vec2 w0 = f * (-.5 + f * (1. - .5 * f)), w1 = 1. + f * f * (-2.5 + 1.5 * f), w2 = f * (.5 + f * (2. - 1.5 * f)), w3 = f * f * (-.5 + .5 * f), w12 = w1 + w2; vec2 a = (i - 1.) / uRes, b = (i + w2 / w12) / uRes, c = (i + 2.) / uRes;
      vec4 s = texture2D(t, vec2(b.x, a.y)) * w12.x * w0.y + texture2D(t, vec2(a.x, b.y)) * w0.x * w12.y + texture2D(t, b) * w12.x * w12.y + texture2D(t, vec2(c.x, b.y)) * w3.x * w12.y + texture2D(t, vec2(b.x, c.y)) * w12.x * w3.y; float w = w12.x * w0.y + w0.x * w12.y + w12.x * w12.y + w3.x * w12.y + w12.x * w3.y; return max(s / w, 0.); }
    vec4 tm(vec4 c){ return vec4(c.rgb / (1. + max(c.r, max(c.g, c.b))), c.a); } vec4 itm(vec4 c){ return vec4(c.rgb / max(1. - max(c.r, max(c.g, c.b)), .008), c.a); }
    void main(){ ivec2 P = ivec2(gl_FragCoord.xy); vec2 pre = texelFetch(tP, P / 8, 0).xy; if (pre.x > 9e4 && pre.y < .5) { o0 = vec4(0., 0., 0., 1.); o1 = vec4(1e4, 0., 0., 0.); return; } ivec2 hs = ivec2(uHalf) - 1; vec2 rel = (gl_FragCoord.xy - .5 - uJ) * .5; ivec2 h0 = ivec2(floor(rel + .5)); bool mine = all(equal(h0 * 2 + ivec2(uJ), P));
      if (uFirst > .5) { if (mine) { o0 = texelFetch(tS, clamp(h0, ivec2(0), hs), 0); o1 = texelFetch(tSd, clamp(h0, ivec2(0), hs), 0); } else { o0 = texelFetch(tH0, P, 0); o1 = texelFetch(tH1, P, 0); } return; }
      vec4 mn = vec4(1e9), mx = vec4(-1e9), m1 = vec4(0.), m2 = vec4(0.), near = vec4(1e4, 0., 0., 0.), sum = vec4(0.); float ws = 0.; float soft = smoothstep(24., 5., texelFetch(tSd, clamp(h0, ivec2(0), hs), 0).x); // close to the lens nothing is sharp: a wider average hides the grain of the marching
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { ivec2 h = clamp(h0 + ivec2(x, y), ivec2(0), hs); vec4 c = tm(texelFetch(tS, h, 0)); vec4 d = texelFetch(tSd, h, 0); mn = min(mn, c); mx = max(mx, c); m1 += c; m2 += c * c; if (d.x < near.x) near = d; vec2 o = vec2(h0 + ivec2(x, y)) - rel; float w = exp(-dot(o, o) * mix(2.6, .8, soft)); sum += c * w; ws += w; }
      vec4 cur = sum / ws; m1 /= 9.; vec4 sd = sqrt(max(m2 / 9. - m1 * m1, 0.)); vec4 own = texelFetch(tSd, clamp(h0, ivec2(0), hs), 0); if (own.x < 9e3) near = own;
      vec4 q = uProjInv * vec4(vUv * 2. - 1., 1., 1.); vec3 rd = normalize((uCamW * vec4(q.xyz / q.w, 0.)).xyz); vec3 w = uCam + rd * min(near.x, 5e3) - near.yzw; vec4 pc = uPrev * vec4(w, 1.); vec2 pu = pc.xy / max(pc.w, 1e-4) * .5 + .5;
      if (pc.w <= 0. || any(lessThan(pu, vec2(0.))) || any(greaterThan(pu, vec2(1.)))) { o0 = itm(cur); o1 = near; return; }
      vec4 hi = tm(cr(tH0, pu)); vec4 lo = max(mn, m1 - 1.6 * sd) - .004, up = min(mx, m1 + 1.6 * sd) + .004; lo = min(lo, cur); up = max(up, cur); vec4 hc = clamp(hi, lo, up);
      // where the old picture does not fit, all four pixels lean on this one alike, or their pattern would show
      float sp = smoothstep(.25, 1.6, length((pu - vUv) * uRes)), off = smoothstep(.01, .10, length((hi - hc).rgb) + abs(hi.a - hc.a)); vec4 mineC = tm(texelFetch(tS, clamp(h0, ivec2(0), hs), 0)); o0 = itm(mix(hc, mine ? mix(mineC, cur, max(max(off * .7, soft), sp)) : cur, mix(mine ? mix(.5, .14, sp) : mix(.05, .14, sp), .45, off))); if (near.x < 40.) { float od = texture2D(tH1, pu).x; if (od < 90.) near.x = mix(od, near.x, .18); } o1 = near; }`, RU, { glslVersion: THREE.GLSL3 });
  // the order never repeats every second frame, or a camera that pans by a pixel a frame would leave stripes
  const J = [[0, 0], [1, 1], [0, 1], [1, 0], [1, 1], [0, 0], [1, 0], [0, 1]]; let frame = 0, cur = 0; const prev = new THREE.Matrix4(), vp = new THREE.Matrix4();
  return { U, march, resolve, fresh: true, fire(a, b, c, k) { U.uFA.value.copy(a); U.uFB.value.copy(b); U.uFC.value.copy(c); U.uFR.value = k; },
    // returns { color (premultiplied smoke light, a = what still shows through), dist }
    draw(depth, dbg, sc = 1) { U.uDbg.value = +dbg || 0; const cam = engine.camera, half = engine.surface('smoke', 0.5 * sc, { count: 2, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), hs = [0, 1].map((i) => engine.surface('smokeH' + i, sc, { count: 2 })), W = hs[0].width, HH = hs[0].height; if (hs[0].fresh || hs[1].fresh) { this.fresh = true; hs[0].fresh = hs[1].fresh = false; }
      U.tD.value = depth; U.uCamW.value.copy(cam.matrixWorld); U.uCam.value.setFromMatrixPosition(cam.matrixWorld); U.uFull.value.set(W, HH); U.uPx.value = 2 * Math.tan(cam.fov * Math.PI / 360) / HH; RU.uHalf.value.set(half.width, half.height); RU.uPrev.value.copy(prev); RU.tS.value = half.textures[0]; RU.tSd.value = half.textures[1]; RU.uFirst.value = this.fresh ? 1 : 0;
      const pre = engine.surface('smokeP', 0.125 * sc, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); U.tP.value = pre.texture; if (dbg !== 'nomarch') engine.pass(scout, pre); const n = this.fresh ? 4 : 1; if (this.fresh) frame = (frame + 7) & ~7; for (let i = 0; i < n; i++) { const j = J[frame++ % 8]; U.uJ.value.set(j[0], j[1]); U.uFr.value = frame % 64; if (dbg !== 'nomarch') engine.pass(march, half); RU.tH0.value = hs[cur].textures[0]; RU.tH1.value = hs[cur].textures[1]; cur ^= 1; if (dbg !== 'noresolve') engine.pass(resolve, hs[cur]); }
      this.fresh = false; prev.copy(vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); return hs[cur]; },
    dispose() { march.dispose(); scout.dispose(); resolve.dispose(); } };
}
