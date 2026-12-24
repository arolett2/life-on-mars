// Physically based skies (Hillaire 2020 look-up tables: transmittance, multiple scattering, sky view) + volumetric cloud deck, cirrus, sea or ground, sun, moons.
import * as THREE from 'three';
import { U, v3, load, NOISE, noopCompile } from './common.js';
import { createStarfield } from './stars.js';
import { EARTH_TOP } from './earthtop.js';
import { REGION } from './region.js';

// lengths in km, coefficients per km. ray: gas, mie: aerosol or dust; dust phase functions differ per colour channel, which is what makes Martian sunsets blue
const EARTH = { R: 6360, top: 6460, ray: [0.0058, 0.01356, 0.0331], Hr: 8, mieS: [0.0040, 0.0040, 0.0041], mieA: [0.00044, 0.00044, 0.00044], Hm: 1.2, abs: [0.00065, 0.00188, 0.000085],
  g1: [0.8, 0.8, 0.8], g2: [0.2, 0.2, 0.2], gw: [0.85, 0.85, 0.85], ground: [0.10, 0.11, 0.12], E: 8.5, sunR: 0.00467 };
const MARS = { R: 3389.5, top: 3469.5, ray: [0.00001, 0.00002, 0.00005], Hr: 10.5, mieS: [0.0386, 0.0298, 0.0214], mieA: [0.0008, 0.0098, 0.0180], Hm: 10.5, abs: [0, 0, 0],
  g1: [0.78, 0.87, 0.925], g2: [0.38, 0.33, 0.25], gw: [0.42, 0.46, 0.62], ground: [0.30, 0.16, 0.085], E: 7.5, sunR: 0.0031 };

const ATM = `
precision highp float; precision highp sampler3D;
uniform float uR, uTop, uHr, uHm, uDust; uniform vec3 uRay, uMieS, uMieA, uAbs, uG1, uG2, uGw, uGround;
const float PI = 3.14159265;
float hgx(float c, float g){ float g2 = g*g; return .0795775 * (1. - g2) / pow(max(1. + g2 - 2.*g*c, 1e-5), 1.5); }
vec3 phaseM(float c){ return vec3(mix(hgx(c,uG2.r),hgx(c,uG1.r),uGw.r), mix(hgx(c,uG2.g),hgx(c,uG1.g),uGw.g), mix(hgx(c,uG2.b),hgx(c,uG1.b),uGw.b)); }
float phaseR(float c){ return .0596831 * (1. + c*c); }
void medium(float h, out vec3 sR, out vec3 sM, out vec3 ext){ float dr = exp(-h / uHr), dm = exp(-h / uHm) * uDust; sR = uRay * dr; sM = uMieS * dm; ext = sR + sM + uMieA * dm + uAbs * max(0., 1. - abs(h - 25.) / 15.); }
// distance to sphere of radius r; o = height above centre along +y
float sph(float ro, float mu, float r, float side){ float k = (ro - r) * (ro + r), d = ro*ro*mu*mu - k; if (d < 0.) return -1.; float s = sqrt(d), b = ro*mu; /* stable near the horizon */ if (side > 0.) return b <= 0. ? s - b : -k / (b + s); return b >= 0. ? -b - s : k / (s - b); }
`;
const FS_V = `out vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
const T_LUT = `in vec2 vUv; layout(location=0) out vec4 o;
void main(){ float r = uR + (uTop - uR) * vUv.y * vUv.y + .001; float mu = mix(-1., 1., vUv.x); mu = sign(mu) * mu * mu; // more precision near the horizon
  float L = sph(r, mu, uTop, 1.); vec3 od = vec3(0.); const int N = 48; float dt = L / float(N);
  for (int i = 0; i < N; i++) { float t = (float(i) + .5) * dt; float rr = sqrt(r*r + t*t + 2.*r*mu*t); vec3 a, b, e; medium(max(rr - uR, 0.), a, b, e); od += e * dt; }
  o = vec4(exp(-od), 1.); }`;
const T_FN = `uniform sampler2D tT;
vec3 trans(float r, float mu){ float x = sign(mu) * sqrt(abs(mu)); return texture(tT, vec2(x * .5 + .5, sqrt(clamp((r - uR) / (uTop - uR), 0., 1.)))).rgb; }
vec3 sunT(float r, float mu){ float hz = -sqrt(max(0., 1. - uR*uR/(r*r))); return trans(r, mu) * smoothstep(hz - .006, hz + .006, mu); }`;
const MS_LUT = `in vec2 vUv; layout(location=0) out vec4 o;
void main(){ float r = uR + (uTop - uR) * vUv.y * vUv.y + .01, muS = vUv.x * 2. - 1.; vec3 Lsum = vec3(0.), F = vec3(0.); vec3 sd = vec3(sqrt(max(1. - muS*muS, 0.)), muS, 0.);
  for (int i = 0; i < 64; i++) { float ct = 1. - (float(i) + .5) / 32., ph = float(i) * 2.399963, st = sqrt(max(1. - ct*ct, 0.)); vec3 d = vec3(st*cos(ph), ct, st*sin(ph));
    float tg = sph(r, d.y, uR, -1.), tt = sph(r, d.y, uTop, 1.); bool g = d.y < 0. && tg > 0.; float L = g ? tg : tt; vec3 T = vec3(1.); const int N = 20; float dt = L / float(N);
    for (int j = 0; j < N; j++) { float t = (float(j) + .3) * dt; vec3 p = vec3(0., r, 0.) + d * t; float rr = length(p); vec3 sR, sM, e; medium(max(rr - uR, 0.), sR, sM, e);
      vec3 st2 = exp(-e * dt), s = sR + sM, Sint = (s - s * st2) / max(e, 1e-7); F += T * Sint; Lsum += T * Sint * sunT(rr, dot(p, sd) / rr) * .0795775; T *= st2; }
    if (g) { vec3 p = vec3(0., r, 0.) + d * L; float m = dot(normalize(p), sd); Lsum += T * sunT(uR + .01, m) * max(m, 0.) * uGround / PI; } }
  Lsum /= 64.; F /= 64.; o = vec4(Lsum / (1. - F * .985), 1.); }`;
// sky view: x = azimuth from the sun (squared), y = elevation about the horizon (squared)
const SV_LUT = `in vec2 vUv; layout(location=0) out vec4 o; layout(location=1) out vec4 oM; layout(location=2) out vec4 oT; uniform sampler2D tMS; uniform float uAlt, uMuS, uE; ${T_FN}
void main(){ float r = uR + uAlt; float hz = acos(sqrt(max(0., 1. - uR*uR/(r*r)))) ; // angle of horizon from zenith = pi - asin(R/r)
  float zh = PI - asin(min(uR / r, 1.)); float y = vUv.y * 2. - 1.; float zen = y >= 0. ? zh - zh * y*y : zh + (PI - zh) * y*y; float az = vUv.x * vUv.x * PI;
  vec3 d = vec3(sin(zen) * cos(az), cos(zen), sin(zen) * sin(az)), sd = vec3(sqrt(max(1. - uMuS*uMuS, 0.)), uMuS, 0.);
  float mu = d.y, t0 = 0.; o = oM = vec4(0.); oT = vec4(1.); float tt = sph(r, mu, uTop, 1.); if (r > uTop) { float a = sph(r, mu, uTop, -1.); if (mu >= 0. || a < 0.) return; t0 = a; }
  float tg = sph(r, mu, uR, -1.); bool g = y < 0. && tg > 0.; float L = (g ? tg : tt) - t0; vec3 T = vec3(1.), Lr = vec3(0.), Lm = vec3(0.); float c = dot(d, sd), pr = phaseR(c); const float N = 40.; float tp = 0.;
  for (float i = 0.; i < N; i++) { float k = (i + 1.) / N; float tn = L * (r > uTop ? k : k * k), dt = tn - tp, t = t0 + tp + dt * .4; tp = tn; vec3 p = vec3(0., r, 0.) + d * t; float rr = length(p); vec3 sR, sM, e; medium(max(rr - uR, 0.), sR, sM, e);
    float m = dot(p, sd) / rr; vec3 S = sunT(rr, m), ms = texture(tMS, vec2(m * .5 + .5, sqrt(clamp((rr - uR) / (uTop - uR), 0., 1.)))).rgb;
    vec3 st = exp(-e * dt), ie = (1. - st) / max(e, 1e-7); Lr += T * ie * (sR * pr * S + (sR + sM) * ms); Lm += T * ie * sM * S; T *= st; }
  o = vec4(Lr * uE, 1.); oM = vec4(Lm * uE, 1.); oT = vec4(T, 1.); }`;

// ---------- shared by the dome and the cloud bake
const SKY = `
uniform sampler2D tSV, tSM, tST; uniform vec3 uSun, uTo; uniform float uAlt, uE; ${T_FN}
vec2 svUv(vec3 d){ float r = uR + uAlt, zh = PI - asin(min(uR / r, 1.)), zen = acos(clamp(d.y, -1., 1.)); bool gd = d.y < 0. && sph(r, d.y, uR, -1.) > 0.; float y = !gd ? .5 + .5 * sqrt(max(zh - zen, 0.) / zh) : .5 - .5 * sqrt(max(zen - zh, 0.) / (PI - zh));
  vec2 a = normalize(d.xz + 1e-6), b = normalize(uSun.xz + 1e-6); float az = acos(clamp(dot(a, b), -1., 1.)); float hy = .5 / 192.; y = !gd ? max(y, .5 + hy) : min(y, .5 - hy); return vec2(sqrt(az / PI), y); }
vec3 skyAt(vec3 d){ vec2 uv = svUv(d); return texture(tSV, uv).rgb + texture(tSM, uv).rgb * phaseM(dot(d, uSun)); }
vec3 skyBroad(vec3 d){ vec2 uv = svUv(d); return texture(tSV, uv).rgb + texture(tSM, uv).rgb * min(phaseM(dot(d, uSun)), vec3(.6)); }
`;
const CLOUD = `
uniform highp sampler3D tN3; uniform sampler2D tN2; uniform float uCov, uCir, uAlto, uSeed, uT, uHaze; uniform vec2 uDeck;
float remap(float v, float a, float b){ return clamp((v - a) / (b - a), 0., 1.); }
vec3 warm(vec3 c){ float y = dot(c, vec3(.34, .50, .16)); return mix(y * vec3(1.55, .92, .60), c, smoothstep(.10, .55, c.g / max(c.r, 1e-4)) * .75 + .22); } // light that has crossed the whole limb is almost pure red by the numbers; real cloud mixes it with sky glow and reads salmon to gold
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
// ---------- the low deck: broken cumulus and stratocumulus, ray-marched
float dens(vec3 p, float h, float lod){ // p km, h 0..1 through the deck
  vec2 w = p.xz + uSeed * 37.; float big = textureLod(tN2, w * .0137, 0.).r * .40 + textureLod(tN2, w * .041 + .3, 0.).r * .27 + textureLod(tN2, w * .135 + .6, 0.).r * .33; float cov = remap(big, 1. - uCov * 1.12, 1. - uCov * 1.12 + .34);
  if (cov <= .01) return 0.; float top = .16 + .84 * cov * cov; float prof = smoothstep(0., .07, h) * smoothstep(top, top * .35, h);
  vec3 q = vec3(w.x, p.y * 1.25, w.y); float base = textureLod(tN3, q * .23, 0.).r; float d = remap(base * prof, 1. - cov * .84, 1.); if (d <= 0.) return 0.;
  if (lod < .5) { vec3 cu = q + (textureLod(tN3, q * .9, 0.).bar - .5) * .16; float e = textureLod(tN3, cu * .95 + .37, 0.).g * .50 + textureLod(tN3, cu * 2.7, 0.).g * .30 + textureLod(tN3, cu * 7.1 + .7, 0.).g * .20; d = remap(d, mix(e, 1. - e, clamp(h * 4., 0., 1.)) * mix(.88, .40, clamp(d * 1.5, 0., 1.)), 1.); }
#ifdef LIVE
  d *= smoothstep(.02, .20, cov); // shreds too thin for the march melt away
#endif
  return d; }
// returns premultiplied radiance and transmittance
vec4 cloudDeck(vec3 d, float jit){ float r = uR + uAlt, a0 = uR + uDeck.x, a1 = uR + uDeck.y; float t0, t1;
  float gA = sph(r, d.y, a0, 1.), gB = sph(r, d.y, a1, 1.);
  if (r < a0) { if (sph(r, d.y, uR, -1.) > 0. && d.y < 0.) return vec4(0.,0.,0.,1.); t0 = gA; t1 = gB; }
  else if (r > a1) { float n1 = sph(r, d.y, a1, -1.); if (n1 < 0. || d.y >= 0.) return vec4(0.,0.,0.,1.); t0 = n1; float n0 = sph(r, d.y, a0, -1.); t1 = n0 > 0. ? n0 : gB; }
  else { t0 = 0.; float n0 = sph(r, d.y, a0, -1.); t1 = (n0 > 0. && d.y < 0.) ? n0 : gB; }
  float farK = 1. - (uAlt > 8. ? smoothstep(150., 340., t0) : smoothstep(90., 165., t0)); if (farK <= 0.) return vec4(0.,0.,0.,1.); // beyond that earthTop() or the haze takes over
  t1 = min(t1, t0 + 26.); vec3 o = vec3(0., r, 0.); float c = dot(d, uSun);
  float ph = mix(hgx(c, -.18), hgx(c, .62), .62) + .4 * hgx(c, .93) * .25, phw = mix(hgx(c, -.1), hgx(c, .3), .6), farC = smoothstep(9., 40., t0) * (1. - smoothstep(6., 14., uAlt)); ph = mix(ph, ph / (1. + 2.6 * ph), smoothstep(5., 25., t0));
  vec3 toSun = normalize(uSun + (uSun - d * c) * 5. * smoothstep(.80, 1., c)); // with the sun behind a cloud every thin edge would shine alike; the eye reads the side that is turned to it
  vec3 Pm = normalize(o + d * t0); vec3 sunC = warm(sunT(uR + mix(uDeck.x, uDeck.y, .6), dot(Pm, uSun))) * uE; sunC *= mix(vec3(1.), vec3(.92, .66, .42), smoothstep(.70, 1., c) * smoothstep(6., 16., t0) * (1. - smoothstep(6., 14., uAlt)) * smoothstep(.12, .02, uSun.y)); vec3 lowGlow = skyBroad(normalize(vec3(uSun.x, .06, uSun.z))); vec3 amT = uTo, amB = uTo * .5 + lowGlow * .22 * (.6 + .4 * dot(normalize(d.xz + 1e-5), normalize(uSun.xz + 1e-5)));
  float hi = smoothstep(14., 24., uAlt), N = floor(STEPS * mix(mix(1., .4, smoothstep(12., 45., t0)), .3, hi)), span = t1 - t0, dt = span / N, t = t0 + dt * jit, T = 1.; vec3 L = vec3(0.); float tw = 0., ww = 0.;
  for (float i = 0.; i < N; i++) {
#ifdef LIVE
    if (r < a0) { float k = (i + .3 + .4 * jit) / N; t = t0 + span * k * k; dt = span * 2. * k / N; } // from below: short steps through the flat bases, so thin cloud does not break up into dots
#endif
    vec3 p = o + d * t; float R = length(p), h = (R - a0) / (a1 - a0); float dn = dens(vec3(p.x, R - uR, p.z), h, 0.);
    if (dn > 0.) { float od = 0., s = .05; vec3 q = p; for (int j = 0; j < 5; j++) { if (hi > .5 && j > 2) break; q += toSun * s; float hr = (length(q) - a0) / (a1 - a0); if (hr > 1. || hr < 0.) break; od += dens(vec3(q.x, length(q) - uR, q.z), hr, float(j)) * s; s *= 1.9; }
      float ex = dn * mix(19., 9., farC); float tau = od * mix(19., 13., farC); float lt = exp(-tau) * ph * (1. - .75 * exp(-ex * .14)) * 1.6 + exp(-tau * .22) * phw * .70 + exp(-tau * .06) * .028; vec3 S = sunC * lt * 3.2 + mix(amB, amT, h) * (.35 + .65 * h) * .85;
      float st = exp(-ex * dt); L += T * (1. - st) * S; tw += t * T * (1. - st); ww += T * (1. - st); T *= st; if (T < .01) break; }
    t += dt; }
  if (ww < 1e-4) return vec4(0.,0.,0.,1.); float dist = tw / ww; float al = 1. - T; // aerial perspective
  float lowAir = exp(-min(uAlt, uDeck.x) / 4.); vec3 ax = exp(-dist * vec3(.010, .015, .024) * mix(1., 1.7, farC) * uHaze * (.4 + lowAir)); L = L * ax + skyBroad(normalize(vec3(d.x, max(d.y, uAlt > uDeck.y ? -1. : .012), d.z))) * al * (1. - ax);
  return vec4(L * farK, 1. - al * farK); }
// ---------- thin layers on a shell hkm above the ground
bool shell(vec3 d, float hkm, out float t, out vec3 Nn){ float r = uR + uAlt; t = r < uR + hkm ? sph(r, d.y, uR + hkm, 1.) : (d.y < 0. ? sph(r, d.y, uR + hkm, -1.) : -1.); if (t < 0. || (r < uR + hkm && d.y < 0. && sph(r, d.y, uR, -1.) > 0.)) return false; Nn = normalize(vec3(0., r, 0.) + d * t); return true; }
vec4 thin(vec3 d, float t, float k, vec3 S, float solid){ vec3 ax = exp(-t * vec3(.0016, .0026, .0045) * uHaze); S = S * ax + skyBroad(d) * (1. - ax); return vec4(S * k, 1. - k * solid); }
// ice: long fall streaks combed by one wind, in separate banks. The bend is much gentler than the streaks are long, so they never fold or pinch
vec4 cirrus(vec3 d, float hkm){ float t; vec3 Nn; if (uCir <= 0. || !shell(d, hkm, t, Nn)) return vec4(0.,0.,0.,1.);
  vec2 p = (d * t).xz * (9. / hkm) + uSeed * 91. + vec2(uT * .02, 0.); mat2 ro = mat2(.906, .423, -.423, .906); vec2 q = ro * p; float b0 = textureLod(tN2, p * .0021, 4.).r - .5, b1 = textureLod(tN2, p * .0052 + .31, 3.).r - .5; q.y += b0 * 34. + b1 * 7.; q.x += b1 * 10.;
  float bank = textureLod(tN2, p * .0031 + .4, 1.).r * .62 + textureLod(tN2, q * vec2(.006, .013) + .7, 0.).r * .38; float a = bank + (uCir - .5) * .5; bank = smoothstep(.50, .86, a);
  float s1 = texture(tN2, q * vec2(.0050, .024)).g, s2 = texture(tN2, (q + vec2(q.y * .10, 0.)) * vec2(.013, .071) + .2).g, s3 = texture(tN2, (q - vec2(q.y * .16, 0.)) * vec2(.040, .21) + .6).b, soft = textureLod(tN2, p * .024 + .8, 0.).r;
  float fib = s1 * .40 + s2 * .33 + s3 * .27; float k = bank * smoothstep(.30, .80, fib * .72 + soft * .28 + (bank - .5) * .22); k = (k * .85 + bank * bank * .14) * min(uCir * 1.5, 1.); k = clamp(k, 0., .8) * clamp(4. * abs(d.y) + .12, 0., 1.) * exp(-t * .0032);
  float c = dot(d, uSun); vec3 S = warm(sunT(uR + hkm, dot(Nn, uSun))) * uE * (mix(hgx(c, .1), hgx(c, .72), .5) * 1.4 + .035) + uTo * .6; return thin(d, t, k, S, .8); }
// altocumulus: a sheet of cells that hang together, lit from below when the sun sits on the horizon
// k is how thick the sheet is. One field with detail at every scale (cells of a kilometre, lumps in them, torn shreds down to twenty metres) is cut at a height that falls towards the middle of a bank:
// so the middle is closed cloud with folds in it, and outwards it opens into lanes and frays, instead of a smooth middle beside loose flakes of one size
float altoK(vec2 p){ vec2 w = p + (textureLod(tN2, p * .0041, 4.).rg - .5) * 9.; float bank = textureLod(tN2, w * .0044 + .15, 0.).r * .62 + textureLod(tN2, w * .013 + .5, 0.).r * .38; float m = smoothstep(.63 - uAlto * .34, 1.15 - uAlto * .34, bank); if (m <= 0.) return 0.;
  vec2 rw = mat2(.55, .835, -.835, .55) * w; vec3 t1 = textureLod(tN2, rw * .19 + .1, 0.).rgb; vec2 cu = rw + (t1.gb - .5) * vec2(.34, .20); // the wind pulls the shreds out along itself
  float cell = clamp((textureLod(tN3, vec3(cu * vec2(.105, .150), .3), 0.).g - .28) * 2.6, 0., 1.), lump = textureLod(tN2, cu * vec2(.17, .26) + .4, 0.).g, shred = textureLod(tN2, cu * vec2(.30, .52) + .7, 0.).b, roll = textureLod(tN2, w * vec2(.047, .031) + .2, 0.).r;
  float f = cell * .32 + lump * .32 + roll * .27 + shred * .09, cut = mix(.84, .16, pow(m, .62)), q = smoothstep(cut, cut + .52, f); return q * mix(.55, 1.3, m) * (.35 + 1.05 * f); }
vec4 alto(vec3 d, float hkm){ float t; vec3 Nn; if (uAlto <= 0. || !shell(d, hkm, t, Nn) || t > 260.) return vec4(0.,0.,0.,1.); vec2 p = (d * t).xz + uSeed * 53. + vec2(uT * .012, 0.); float k = altoK(p); if (k <= .002) return vec4(0.,0.,0.,1.);
  vec2 sd = normalize(uSun.xz + 1e-5); float k1 = altoK(p + sd * .16), k2 = altoK(p + sd * .75), k3 = altoK(p + sd * 3.4); float mu = dot(Nn, uSun), c = dot(d, uSun); float lit = exp(-1.25 * (k1 * .55 + k2 * .55 + k3 * .5)) * (1. + 1.5 * clamp(k - k1, -.5, .7)); // what lies towards the sun takes its light: bright flank, dull lee, heavy middles slate
  vec3 S = warm(sunT(uR + hkm, mu)) * uE * max(lit, .03) * (mix(hgx(c, .05), hgx(c, .62), .55) * 2.5 * (1. - .35 * min(k, 1.)) + .07) + uTo * .52 * (1. - .42 * min(k, 1.2)); float al = 1. - exp(-k * 2.7); al *= clamp(6. * abs(d.y), 0., 1.) * exp(-t * .006); return thin(d, t, al, S, .96); }
vec4 over(vec4 back, vec4 front){ return vec4(back.rgb * front.a + front.rgb, back.a * front.a); }
`;
const CLOUD_BAKE = `in vec2 vUv; layout(location=0) out vec4 o;
void main(){ float az = vUv.x * 2. * PI, el = vUv.y * vUv.y * PI * .5; vec3 d = vec3(cos(el) * cos(az), sin(el), cos(el) * sin(az));
  o = over(over(cirrus(d, 9.), alto(d, 4.6)), cloudDeck(d, ign(gl_FragCoord.xy))); }`;

const DOME_V = `out vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * mat3(modelMatrix) * position, 1.); gl_Position = p.xyww; gl_Position.z = p.w * .99999; /* not closer to 1: Apple chips round it past the far plane and drop whole faces of the sky; it is drawn first and writes no depth, so the exact value hides nothing */ }`;
const DOME_F = `in vec3 vDir; layout(location=0) out vec4 o; uniform float uSunR, uSurf, uTime, uDisc; uniform vec2 uClW; uniform sampler2D tCl;
#ifdef MARS
uniform sampler2D tPh; uniform vec3 uPhD, uDeD, uEaD, uPhX; uniform float uMoons;
#endif
${NOISE}
#ifdef LIVE
uniform sampler2D tA, tC, tD; uniform mat3 uGeo; uniform float uTopK, uVeil;
vec2 g_dx, g_dy; vec2 dirUv(vec3 n){ return vec2(.5 + atan(-n.z, n.x) / 6.2831853, .5 + asin(clamp(n.y, -1., 1.)) / 3.14159265); }
#define TX(t, uv) textureGrad(t, uv, g_dx, g_dy)
${EARTH_TOP}
#endif
#ifdef REGION
${REGION}
#endif
float glint(float x){ return x / (1. + x * mix(.8, 14., clamp(uAlt / 15., 0., 1.))); } // the eye never sees one flat white slab: from high up the path spreads and dims
#ifdef REGION
// the sea from a few kilometres up, in its place on the map: a swell from the open ocean, wind waves across it, and the lanes the wind draws. w: km, px: size of a pixel on the water in km. xy: slope, z: how steep the waves are that are too small to see, w: lanes
vec4 seaNear(vec2 w, float px, vec3 d){ float gz = clamp(-d.y, .012, 1.), pa = px / gz; vec2 va = normalize(d.xz + 1e-6); /* seen flat, a pixel covers a long strip of water: waves along the line of sight are averaged much sooner than waves across it, or they shimmer */ vec2 g = vec2(0.); float lost = 0.; vec2 wob = (textureLod(tN2, w * .9 + .2, 4.).rg - .5) * 4. + (textureLod(tN2, w * 3.1 + .6, 3.).gb - .5) * 3.; float L = .132, a = .55, s = .0125;
  for (int i = 0; i < 6; i++) { float k = 6.2832 / L, fi = float(i); vec2 D = vec2(cos(a), sin(a)); float ca = dot(D, va), x = px / L * length(vec2(ca / gz, sqrt(max(1. - ca * ca, 0.)))), fd = exp(-x * x * 9.); if (fd > .04) { float set = smoothstep(.25, .75, vn(w * (1.7 / L) * .16 + fi * 7.3 - D * uTime * .012)); float p = dot(w, D) * k - sqrt(.00981 * k) * uTime + dot(wob, vec2(1., -.6)) * (.5 + .12 * fi) + fi * 1.9; g += D * cos(p) * exp(sin(p) - 1.) * 1.6 * s * (.35 + .9 * set) * fd; } lost += s * s * (1. - fd * fd); L *= .60; s *= 1.38; a += i % 2 == 0 ? .75 : -1.05; }
  mat2 R = mat2(.83, .56, -.56, .83); vec2 z = R * w; float f = 14.; for (int i = 0; i < 3; i++) { vec2 q = z * f * vec2(1., .5) + uTime * vec2(.010, .004) * float(i + 1); float e = 1. / 256., c = texture(tN2, q).g; g += (vec2(texture(tN2, q + vec2(e, 0.)).g - c, texture(tN2, q + vec2(0., e)).g - c) * R) * .42 / (1. + px * f * 14. + pa * pa * f * f * 14.); f *= 2.6; z = R * z; }
  float ln = textureLod(tN2, z * vec2(.21, .62) + .1, 2.).g * .55 + textureLod(tN2, z * vec2(.9, 3.3) + .4, 1.5).r * .45; return vec4(g, lost, .5 + (ln - .5) / (1. + px * 700.)); }
#endif
vec3 seaCol(vec3 d, float t, vec3 T, vec3 S){ // open water from the beach to orbit
  vec3 P = vec3(0., uR + uAlt, 0.) + d * t, N = normalize(P); vec2 q = P.xz; float px = t * .0008;
  float fine = 1., lane = .5, low = 0.;
#ifdef REGION
  q += uAt; low = uReg * (1. - smoothstep(2.5, 5.2, uAlt)); // the water stays where it is while the eye flies over it
#endif
  vec2 g = vec2(0.); float f = 9., am = .030; if (low < 1.) { vec2 q0 = q;
#ifdef REGION
  q += (textureLod(tN2, q * .11 + .3, 2.).rg - .5) * 1.7 + (textureLod(tN2, q.yx * .37, 1.).gb - .5) * .5; // from a kilometre up the repeats of the wave picture would show
#endif
  for (int i = 0; i < 4; i++) { float fd = 1. / (1. + px * f * 3.); vec2 z = q * f * mat2(.8, .6, -.6, .8) + uTime * .02 * float(i + 1); g += (texture(tN2, z * .2).gb - .5) * am * 8. * fd; f *= 3.1; am *= .72; } q = q0; }
#ifdef REGION
  if (low > 0.) { vec4 w = seaNear(q, t * clamp(length(dFdx(d)), .00015, .0015), d); g = mix(g, w.xy / .32, low); fine = sqrt(w.z); lane = mix(.5, w.w, low); }
#endif
  vec3 n = normalize(N + vec3(g.x, 0., g.y) * .32); float cv = max(dot(-d, n), .02); float F = .02 + .98 * pow(max(1. - cv, 0.), 5.) * .72; vec3 r = reflect(d, n); r.y = abs(r.y) + .02 + low * (.04 + .8 * lane * fine) * (1. + cv); F *= 1. + low * (.5 - lane) * .9; r = normalize(r); vec3 h = normalize(uSun - d); float nh = clamp(dot(mix(N, n, .5), h), .05, 1.); float ro = mix(.012, .045, clamp(uAlt / 20., 0., 1.)); float gl = exp((nh*nh - 1.) / (nh*nh * ro)) / (3.14 * ro * pow(nh, 4.)) ;
  float sm = max(dot(N, uSun), 0.); vec3 sun = S * uE; vec3 deep = vec3(.0045, .017, .030) * (sun * sm + uTo * 3.); return (deep + skyBroad(r) * F + sun * glint(min(gl, 400.) * (.02 + .98 * pow(max(1. - max(dot(uSun, h), 0.), 0.), 5.)) * .25) * smoothstep(-.02, .05, uSun.y)) * T; }
void main(){ vec3 d = normalize(vDir); vec2 uv = svUv(d); vec3 Lr = texture(tSV, uv).rgb, Lm = texture(tSM, uv).rgb, T = texture(tST, uv).rgb; float c = dot(d, uSun); vec3 L = Lr + Lm * phaseM(c); float r = uR + uAlt;
#ifndef MARS
  { float an = smoothstep(.35, -.55, c) * smoothstep(.14, .03, uSun.y) * smoothstep(-.10, -.055, uSun.y) * smoothstep(12., 2., uAlt); float l = dot(L, vec3(.2126, .7152, .0722)); vec3 pk = l * vec3(1.32, .90, 1.05); L = mix(L, pk, an * smoothstep(1.35, 2.6, L.r / max(l, 1e-6)) * .8); } // opposite the sun: the soft rose band above the earth's shadow, not crimson
  L *= mix(vec3(1.), vec3(.74, .97, 1.10), smoothstep(.06, .55, d.y) * smoothstep(.17, .05, uSun.y) * smoothstep(12., 2., uAlt)); // ozone takes the red out of the high twilight sky: deep blue overhead
  { float dp = smoothstep(-.050, -.085, uSun.y) * smoothstep(40., 8., uAlt); if (dp > 0.) { float w = max(smoothstep(.03, .32, d.y), smoothstep(.35, -.45, c)); L *= mix(vec3(1.), vec3(.50, .86, 1.08), w * dp); } } // with the sun three degrees and more below the horizon the ozone makes the whole sky blue but for the bow over the place where it will rise
#endif
  float tg = d.y < 0. ? sph(r, d.y, uR, -1.) : -1.; bool gr = tg > 0.;
  vec4 cl = vec4(0.,0.,0.,1.);
#ifdef MARS
  if (!gr) cl = cirrus(d, 32.);
#else
#ifdef LIVE
  { vec4 b = uTopK < 1. ? cloudDeck(d, ign(gl_FragCoord.xy)) : vec4(0.,0.,0.,1.); b = mix(b, vec4(0.,0.,0.,1.), uTopK); vec4 m = alto(d, 4.6), a = cirrus(d, 9.); if (uAlt > 60.) { m = mix(m, vec4(0.,0.,0.,1.), uTopK); a = mix(a, vec4(0.,0.,0.,1.), uTopK * .75); }
    cl = uAlt < 1.8 ? over(over(a, m), b) : uAlt < 4.6 ? over(over(a, m), b) : uAlt < 9. ? over(over(a, b), m) : over(over(b, m), a); }
#else
  if (d.y > 0.) { float az = atan(d.z, d.x) / 6.2831853; // the stored picture is coarse: shift the lookup by a fractal a texel or three wide, in the plane of the deck, so every edge stays ragged when magnified
    vec2 dp = d.xz / (d.y + .07); vec2 wv = (texture(tN2, dp * .55).gb - .5) * 1.0 + (texture(tN2, dp * 1.9 + .3).gb - .5) * .7 + (texture(tN2, dp * 6.1 + .7).gb - .5) * .45;
    vec2 cu = vec2(fract(az), sqrt(asin(d.y) / 1.5707963)); cl = textureGrad(tCl, cu + wv * vec2(2.4 / max(length(d.xz), .16), 1.8) / uClW * smoothstep(0., .05, d.y), vec2(0.), vec2(0.)); }
#endif
#endif
  if (gr) { vec3 P = vec3(0., r, 0.) + d * tg; vec3 N = normalize(P); vec3 S = sunT(uR + .01, dot(N, uSun));
#ifdef MARS
    vec2 q = P.xz; float px = tg * .001; float a = vn(q * .7) * .5 + vn(q * 2.3 + 9.) * .3 + vn(q * .13) * .6; vec3 al = uGround * (.72 + .45 * a); L += al * T * (S * uE * max(dot(N, uSun), 0.) / PI + uTo) * uSurf;
#else
#ifdef LIVE
    bool low = uAlt < 12.; // from there up earthTop() below is all of the ground
#else
    bool low = true;
#endif
    vec3 sea = uSurf > 0. && low ? seaCol(d, tg, T, S) * uSurf : vec3(0.);
#ifdef LIVE
    if (uAlt > 3.) { vec3 ng = normalize(uGeo * N), sg = normalize(uGeo * uSun), vg = normalize(uGeo * -d); vec2 ga = dirUv(ng); g_dx = dFdx(ga); g_dy = dFdy(ga); if (abs(g_dx.x) > .4) g_dx = vec2(0.); if (abs(g_dy.x) > .4) g_dy = vec2(0.); float fp = tg * .0011 / sqrt(max(dot(N, -d), .06)); // km per pixel, between along and across the view
      vec3 top = earthTop(ng, sg, vg, fp, S * uE, uTo, vec2(0.), max(uTopK, smoothstep(80., 160., tg)), uTime); sea = mix(sea, top * T, smoothstep(3., 12., uAlt)); }
#endif
#ifdef REGION
    if (uReg > 0. && tg < 130.) { float px = tg * .0009 / sqrt(max(dot(N, -d), .02)); vec4 g = regionLand(P.xz + uAt, px, uRegL, sea / max(T, vec3(1e-3))); sea = mix(sea, g.rgb * T, g.a * uReg * (1. - smoothstep(80., 130., tg))); }
#endif
    L += sea;
#endif
  }
#ifdef LIVE
  if (uVeil > 0. && !gr && uAlt < 11.) { // a milky veil of very high ice cloud: no edges, only paler and less pale places
    vec2 q = d.xz * (9. / (abs(d.y) + .16)); float k = textureLod(tN2, q * .009 + .21, 3.).r * .6 + textureLod(tN2, q * vec2(.021, .034) + .6, 2.).r * .4; k = uVeil * (.45 + .9 * smoothstep(.34, .66, k)) * smoothstep(11., 8., uAlt); float w = dot(uTo, vec3(.3333)); vec3 vc = mix(uTo, vec3(w), .12) * 1.55 + sunT(uR + 9., uSun.y) * uE * (.006 + .03 * hgx(c, .6)); L = mix(L, vc, clamp(k, 0., .9)); }
#endif
  L = L * cl.a + cl.rgb;
  float vis = cl.a * (gr ? 0. : 1.); float ang = acos(clamp(c, -1., 1.)); if (c < .99) ang = 1.;
#ifdef MARS
  { // moons: Phobos about a third of our Moon across and potato-shaped, Deimos a bright star, Earth the evening star
    vec3 y = normalize(cross(uPhD, uPhX)); vec2 m = vec2(dot(d, uPhX), dot(d, y)) / .0030; float rr = length(m * vec2(.86, 1.12)) ; if (dot(d, uPhD) > .99 && rr < 1.15) { vec3 n = normalize(vec3(m * vec2(.86, 1.12), sqrt(max(0., 1. - rr*rr)))); vec3 W = n.x * uPhX + n.y * y - n.z * uPhD; float tx = texture(tPh, n.xy * vec2(.16, .3) + vec2(.33, .5)).r; float li = smoothstep(-.05, .5, dot(W, uSun)) * (.6 + .9 * tx); float al = 1. - smoothstep(.94, 1.06, rr); L += al * vis * T * uE * li * .055 * uMoons; }
    float a2 = length(cross(d, uDeD)) / .00055; if (dot(d, uDeD) > 0.) L += exp(-a2 * a2) * vis * T * vec3(1., .95, .88) * .55 * uMoons;
    a2 = length(cross(d, uEaD)) / .00048; if (dot(d, uEaD) > 0.) L += exp(-a2 * a2) * vis * T * vec3(.80, .92, 1.1) * 1.1 * uMoons; }
#endif
  float x = ang / uSunR; if (x < 1.06) { float mu = sqrt(max(0., 1. - min(x*x, 1.))); vec3 disc = vec3(1., .97, .92) * (.45 + .55 * mu); vec3 Td = trans(r, uSun.y); if (r > uTop) Td = T; float w = 1. - smoothstep(.96, 1.06, x); L = mix(L, min(L + disc * Td * uDisc, vec3(190.)), w * vis); }
  o = vec4(min(max(L, 0.), vec3(200.)), 1.); }`;

let soft = null; // software renderers (our test browser) get half-size cloud maps
let fsScene, fsCam, fsMesh;
function pass(r, mat, target, scissor) {
  if (!fsScene) { fsScene = new THREE.Scene(); fsCam = new THREE.Camera(); fsMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); fsMesh.frustumCulled = false; fsScene.add(fsMesh); }
  fsMesh.material = mat; if (scissor) { target.scissorTest = true; target.scissor.set(...scissor); } else target.scissorTest = false; r.setRenderTarget(target); r.render(fsScene, fsCam);
}
const RT = (w, h, count = 1, wrap) => { const t = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, count, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); if (wrap) t.textures.forEach((x) => { x.wrapS = THREE.RepeatWrapping; }); return t; };

function makeSky(A, mars, opts) {
  const p = { altitude: 0, clouds: 0.45, cirrus: mars ? 0.16 : 0.4, haze: 1, dust: 1, sea: true, stars: 1, cloudMode: 'bake', quality: 1, seed: 0, dawn: 0.8, alto: null, site: [20.5, -74], moons: true, earthStar: true, deck: [1.1, 2.9], region: false, ...opts };
  const sunDir = v3(opts.sunDir, [0.5, 0.5, 0.5]).normalize(), sunSky = sunDir.clone(); // sunSky: where the sky itself puts the sun, see lowSun()
  const n3 = load('noise3.bin'), n2 = load('noise.png'), ph = mars ? load('phobos.webp') : null;
  const V = (a) => U(new THREE.Vector3(...a));
  const u = { uR: U(A.R), uTop: U(A.top), uHr: U(A.Hr), uHm: U(A.Hm), uDust: U(p.dust), uRay: V(A.ray), uMieS: V(A.mieS), uMieA: V(A.mieA), uAbs: V(A.abs), uG1: V(A.g1), uG2: V(A.g2), uGw: V(A.gw), uGround: V(A.ground),
    tT: U(null), tMS: U(null), tSV: U(null), tSM: U(null), tST: U(null), tCl: U(null), uSun: U(sunSky), uMuS: U(0), uAlt: U(0.006), uE: U(A.E), uTo: U(new THREE.Vector3()), tN3: U(n3.tex), tN2: U(n2.tex), uCov: U(0), uCir: U(0), uAlto: U(0), uClW: U(new THREE.Vector2(3584, 1280)), uSeed: U(p.seed), uT: U(0), uTime: U(0), uHaze: U(1), uDeck: U(new THREE.Vector2(...p.deck)),
    tA: U(null), tC: U(null), tD: U(null), uGeo: U(new THREE.Matrix3()), uTopK: U(0), uVeil: U(p.veil || 0), uAt: U(new THREE.Vector2()), uReg: U(p.region ? 1 : 0), uSet: U(0), tMac: U(null), tMask: U(null), tShore: U(null), uRegL: U(new THREE.Vector3(1, 1, 1)),
    uSunR: U(A.sunR), uSurf: U(1), uDisc: U(185), tPh: U(ph && ph.tex), uPhD: V([0.35, 0.62, -0.7]), uPhX: V([1, 0, 0]), uDeD: V([-0.55, 0.5, -0.67]), uEaD: V([0, 0.3, -1]), uMoons: U(p.moons ? 1 : 0) };
  const mk = (fs, extra = {}) => { const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, vertexShader: FS_V, fragmentShader: ATM + fs, depthTest: false, depthWrite: false, ...extra }); m.onBeforeCompile = noopCompile; return m; };
  const m = { t: mk(T_LUT), ms: mk(T_FN + MS_LUT), sv: mk(SV_LUT) };
  if (!mars) m.cl = mk(SKY + CLOUD + CLOUD_BAKE, { defines: { STEPS: '80.' } });
  const dome = (live) => mk(SKY + CLOUD + DOME_F, { vertexShader: DOME_V, side: THREE.BackSide, depthTest: true, defines: { STEPS: '30.', ...(mars ? { MARS: '' } : {}), ...(live ? { LIVE: '' } : {}), ...(live && p.region ? { REGION: '' } : {}) } });
  const rt = { t: RT(256, 64), ms: RT(32, 32), sv: RT(256, 192, 3), cl: null }; u.tT.value = rt.t.texture; u.tMS.value = rt.ms.texture; [u.tSV.value, u.tSM.value, u.tST.value] = rt.sv.textures;
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), dome(!mars && p.cloudMode === 'live')); mesh.frustumCulled = false; mesh.renderOrder = -1000; mesh.castShadow = mesh.receiveShadow = false; mesh.userData.noCollide = true;
  const object3D = new THREE.Group(); object3D.add(mesh); const stars = createStarfield({ brightness: 1 }); object3D.add(stars.object3D);
  const dirty = { air: true, view: true, cloud: true }; let env = null, envKey = '', ver = 0, loaded = false, rows = 0;
  const maps = () => { if (mars || p.cloudMode !== 'live' || u.tA.value) return null; const f = ['earth_day.webp', 'earth_clouds.webp', 'earth_relief.webp'].map((x) => load(x)); [u.tA.value, u.tC.value, u.tD.value] = f.map((x) => x.tex); return Promise.all(f.map((x) => x.ready)); }; // the live dome shows land and real weather from high up
  const ready = Promise.all([n3.ready, n2.ready, stars.ready, ph && ph.ready, maps()]).then(() => { loaded = true; dirty.cloud = true; ver++; });

  const api = { object3D, ready, sunDir, sunColor: new THREE.Color(), sunIntensity: 1, ambient: new THREE.Color(), exposure: 1, tint: [1, 1, 1],
    update(dt, t, camera) { u.uT.value = u.uTime.value = t; if (u.uTopK.value > 0.2) { along += Math.min(dt, 0.1) * u.uTopK.value; geo(); } if (camera) stars.update(dt, t, camera); },
    set(o) { const was = { ...p }; Object.assign(p, o); if (o.sunDir) { const s = v3(o.sunDir).normalize(); if (s.distanceToSquared(sunDir) > 1e-10) { sunDir.copy(s); dirty.view = dirty.cloud = true; } }
      if (p.dust !== was.dust || p.haze !== was.haze) dirty.air = dirty.view = dirty.cloud = true; if (p.altitude !== was.altitude) dirty.view = true; if (p.clouds !== was.clouds || p.cirrus !== was.cirrus || p.seed !== was.seed || p.alto !== was.alto || p.dawn !== was.dawn) dirty.cloud = dirty.view = true;
      if (!mars && p.cloudMode !== was.cloudMode) { mesh.material.dispose(); mesh.material = dome(p.cloudMode === 'live'); maps(); dirty.cloud = true; } sync(); ver++; },
    fog(density = 1) { const f = api._fog; return { density: (mars ? 0.00032 : 0.00016) * density, height: mars ? 900 : 700, base: 0, color: f.color.slice(), sun: f.sun.slice(), g: mars ? 6 : 9, max: 0.96, sunDir: sunDir.toArray() }; },
    light({ shadow = true, size = 60, map = 2048, distance = 200 } = {}) { const l = new THREE.DirectionalLight(); l.castShadow = shadow; l.userData.distance = distance; l.shadow.mapSize.set(map, map); Object.assign(l.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 1, far: distance * 2 }); l.shadow.bias = -0.0004; l.shadow.normalBias = 0.03; api.syncLight(l); return l; },
    syncLight(l) { l.color.copy(api.sunColor); l.intensity = api.sunIntensity; l.position.copy(l.target.position).addScaledVector(sunDir, l.userData.distance || 200); },
    envScene() { const s = new THREE.Scene(), c = new THREE.Mesh(mesh.geometry, mesh.material); c.frustumCulled = false; c.onBeforeRender = mesh.onBeforeRender; s.add(c); return s; },
    envMap(engine) { const k = ver + '|' + loaded; if (env && envKey === k) return env.texture; const d = u.uDisc.value; u.uDisc.value = 0; const old = env; env = engine.pmrem.fromScene(api.envScene(), 0, 0.01, 10); u.uDisc.value = d; envKey = k; if (old) old.dispose(); return env.texture; },
    dispose() { Object.values(m).forEach((x) => x.dispose()); mesh.material.dispose(); mesh.geometry.dispose(); Object.values(rt).forEach((x) => x && x.dispose()); stars.dispose(); env && env.dispose(); } };

  // CPU copies of the light: sun through the air, and sky irradiance from a coarse single-scatter integral
  const ext = (h) => { const a = Math.exp(-h / A.Hr), b = Math.exp(-h / A.Hm) * u.uDust.value, oz = Math.max(0, 1 - Math.abs(h - 25) / 15); return [0, 1, 2].map((i) => A.ray[i] * a + (A.mieS[i] + A.mieA[i]) * b + A.abs[i] * oz); };
  const T = (h, mu) => { const r = A.R + h; if (h > A.top - A.R) return mu < -Math.sqrt(1 - (A.R / r) ** 2) ? [0, 0, 0] : [1, 1, 1]; const L = -r * mu + Math.sqrt(A.top ** 2 - r * r * (1 - mu * mu)), od = [0, 0, 0], N = 40; if (mu < 0 && A.R ** 2 - r * r * (1 - mu * mu) > 0) return [0, 0, 0];
    let tp = 0; for (let i = 0; i < N; i++) { const tn = L * ((i + 1) / N) ** 2, t = (tn + tp) / 2, e = ext(Math.sqrt(r * r + t * t + 2 * r * mu * t) - A.R); for (let k = 0; k < 3; k++) od[k] += e[k] * (tn - tp); tp = tn; } return od.map((x) => Math.exp(-x)); };
  const scat = (h, d, broad) => { const L = [0, 0, 0], Tv = [1, 1, 1]; const len = Math.min(d.y > 0.02 ? 60 / d.y : 700, 900), N = 18; let tp = 0; const c = d.dot(sunSky), pr = 0.0597 * (1 + c * c), hg = (g) => 0.0796 * (1 - g * g) / (1 + g * g - 2 * g * c) ** 1.5;
    for (let i = 0; i < N; i++) { const tn = len * ((i + 1) / N) ** 2, dt = tn - tp, t = tp + dt / 2; tp = tn; const y = A.R + h + d.y * t, x = Math.hypot(d.x, d.z) * t, rr = Math.hypot(x, y), hh = Math.max(rr - A.R, 0), S = T(hh, Math.max(-0.2, (sunSky.y * y + (d.x * sunSky.x + d.z * sunSky.z) * t) / rr)), e = ext(hh), a = Math.exp(-hh / A.Hr), b = Math.exp(-hh / A.Hm) * u.uDust.value;
      for (let k = 0; k < 3; k++) { const pm = broad ? 0.1 : Math.min(A.gw[k] * hg(A.g1[k]) + (1 - A.gw[k]) * hg(A.g2[k]), 0.5), sR = A.ray[k] * a, sM = A.mieS[k] * b, alb = (sR + sM) / Math.max(e[k], 1e-9), st = Math.exp(-e[k] * dt); L[k] += Tv[k] * (1 - st) / Math.max(e[k], 1e-9) * ((sR * pr + sM * pm) * S[k] + (sR + sM) * 0.05 * S[k] * alb * (mars ? 1.5 : 1)) * A.E; Tv[k] *= st; } } return L; };
  // First light. A sun a few degrees up (the direction the scene's shadows use) already gives a plain day sky, so for low suns the sky itself is computed with
  // the sun on the horizon: deep blue overhead, an orange band, clouds lit from below. Climbing brings the sun up again, as it does on a real ascent. dawn: 0 = exactly the sun you gave, 0.5 = just risen, 0.8 (default) = the last minute before it, 1 = five minutes before.
  const lowSun = (h) => { const e = Math.asin(THREE.MathUtils.clamp(sunDir.y, -1, 1)) * 57.2958, S = THREE.MathUtils.smoothstep, L = THREE.MathUtils.lerp; let g = e; if (!mars && p.dawn > 0 && e > 0 && e < 18) g = L(e, L(L(-1.1 * S(e, 0, 2), e, S(e, 9, 18)), Math.max(e, 15), S(h, 12, 130)), p.dawn);
    const el = g / 57.2958, k = Math.hypot(sunDir.x, sunDir.z) || 1; sunSky.set(sunDir.x / k * Math.cos(el), Math.sin(el), sunDir.z / k * Math.cos(el)); api.lowSun = !mars && h < 30 ? 1 - S(g, 0.8, 6) : 0; return Math.sin(Math.max(g, Math.min(e, 3.2)) / 57.2958); };
  let along = 0; const geo = () => { const a = (p.site[0] + along * 0.035) / 57.2958, b = (p.site[1] + along * 0.045) / 57.2958, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b); u.uGeo.value.set(-sb, ca * cb, sa * cb, 0, sa, -ca, -cb, -ca * sb, -sa * sb); }; // local east, up, south -> the map; along: seconds in orbit
  function sync() {
    const h = Math.max(0.006, p.altitude), muL = lowSun(h); geo(); u.uTopK.value = mars ? 0 : THREE.MathUtils.smoothstep(h, 28, 65); u.uAlto.value = mars ? 0 : p.alto ?? 0.27 * api.lowSun * (1 - 0.6 * p.cirrus);
    u.uDust.value = mars ? p.dust : p.haze; u.uHaze.value = p.haze; u.uAlt.value = Math.max(0.006, p.altitude); u.uMuS.value = sunSky.y; u.uCov.value = p.clouds * (1 - 0.14 * api.lowSun); u.uCir.value = p.cirrus; u.uVeil.value = p.veil || 0; u.uSeed.value = p.seed; u.uDeck.value.set(...p.deck); u.uSurf.value = p.sea || mars ? 1 : 0;
    const s = T(h, Math.max(muL, h < 1 ? -0.004 : -1)), mx = Math.max(...s, 1e-5); api.sunColor.setRGB(...s.map((x) => x / mx)); api.sunIntensity = A.E * mx * (muL > -0.01 || h > 5 ? 1 : 0) * (1 - 0.45 * api.lowSun * p.dawn);
    const am = [0, 0, 0]; let w = 0; const d = new THREE.Vector3(); for (let i = 0; i < 10; i++) { const ct = 0.12 + 0.86 * (i + 0.5) / 10, f = i * 2.4, st = Math.sqrt(1 - ct * ct); d.set(st * Math.cos(f), ct, st * Math.sin(f)); const L = scat(Math.min(h, 60), d, false); am[0] += L[0] * ct; am[1] += L[1] * ct; am[2] += L[2] * ct; w += ct; } am.forEach((x, i) => { am[i] = x / w; }); api.ambient.setRGB(...am); u.uTo.value.set(...am);
    const e = api.sunIntensity * Math.max(sunSky.y, 0.05) * 0.3 + (am[0] + am[1] + am[2]) / 3; const near = scat(Math.min(h, 200), new THREE.Vector3(sunSky.x, 0.12, sunSky.z).normalize(), true).reduce((x, y) => x + y) / 3; api.exposure = Math.min(mars ? 5 : 9, (mars ? 0.24 * (0.42 + 0.58 * THREE.MathUtils.smoothstep(sunSky.y, 0, 0.35)) : 0.40 * (1 + 0.7 * THREE.MathUtils.smoothstep(sunSky.y, 0.15, 0.6))) / Math.max((am[0] + am[1] + am[2]) / 3 * 0.5 + near * 0.3 + api.sunIntensity * (0.03 + Math.max(sunSky.y, 0) * 0.08 + THREE.MathUtils.smoothstep(h, 5, 60) * 0.07), 1e-3));
    { const c = s.map((x) => Math.max(x / mx, 0.05)), g = c[1], k = 0.16 * THREE.MathUtils.smoothstep(sunSky.y, -0.12, 0.0) * (1 - THREE.MathUtils.smoothstep(sunSky.y, 0.05, 0.5)); api.tint = mars ? [1, 1, 1] : c.map((x) => Math.min(1.7, (g / x) ** k)); }
    const side = new THREE.Vector3(-sunSky.z, 0.04, sunSky.x).normalize(), tow = new THREE.Vector3(sunSky.x, 0.05, sunSky.z).normalize(); const a = scat(0.003, side), b = scat(0.003, tow); api._fog = { color: a, sun: b.map((x, i) => Math.max(0, x - a[i])) };
    const vis = (1 - THREE.MathUtils.smoothstep(sunSky.y, mars ? -0.18 : -0.2, mars ? -0.02 : -0.05)); const sp = THREE.MathUtils.smoothstep(p.altitude, mars ? 25 : 35, mars ? 70 : 90); // dawn keeps its brightest dozen; above the air in full sun a camera sees next to none
    const few = api.lowSun * (sunSky.y > -0.05 ? 1 : 0) * 0.10 * (1 - THREE.MathUtils.smoothstep(h, 3, 20)), sunUp = mars ? 1 : 0.08, B = Math.max(vis * (mars ? 0.8 : 1), sp * sunUp, few); stars.set({ brightness: p.stars * B * 0.9, milkyWay: Math.max(vis, sp * sunUp) > few ? 1 : 0, horizon: -Math.sqrt(1 - (A.R / (A.R + h)) ** 2) + (h < 10 ? (few > vis ? 0.2 : 0.03) : 0.012) }); stars.object3D.visible = p.stars > 0 && B > 0.01;
    if (mars) { u.uMoons.value = p.moons ? 1 : 0; const sx = new THREE.Vector3(sunDir.x, 0, sunDir.z).normalize(), r = new THREE.Vector3(-sx.z, 0, sx.x); u.uPhD.value.copy(sx).multiplyScalar(0.62).addScaledVector(r, -0.36).addScaledVector(new THREE.Vector3(0, 1, 0), 0.55).normalize(); u.uPhX.value.copy(r).addScaledVector(u.uPhD.value, -r.dot(u.uPhD.value)).normalize(); u.uDeD.value.copy(sx).multiplyScalar(0.8).addScaledVector(r, 0.5).setY(0.42).normalize(); u.uEaD.value.copy(sx).addScaledVector(r, 0.22).setY(Math.max(0.12, sunDir.y + 0.26)).normalize(); if (p.phobosDir) u.uPhD.value.copy(v3(p.phobosDir).normalize()); }
  }
  sync();
  function refresh(r) {
    if (!dirty.air && !dirty.view && !(dirty.cloud && !mars && loaded && p.cloudMode === 'bake')) return;
    const old = r.getRenderTarget(), face = r.getActiveCubeFace(), ac = r.autoClear, sh = r.shadowMap.autoUpdate; r.autoClear = false; r.shadowMap.autoUpdate = false;
    if (dirty.air) { pass(r, m.t, rt.t); pass(r, m.ms, rt.ms); dirty.air = false; dirty.view = true; } if (dirty.view) { pass(r, m.sv, rt.sv); dirty.view = false; }
    if (dirty.cloud && !mars && loaded && p.cloudMode === 'bake') { // first bake in one go (while loading); in strips so no single draw is long
      if (soft == null) { const gl = r.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'); soft = x && /swiftshader|llvmpipe/i.test(gl.getParameter(x.UNMASKED_RENDERER_WEBGL)) ? 0.6 : 1; }
      const Qc = Math.min(p.quality, soft), W = Math.round(4096 * Qc / 64) * 64, H = Math.round(1408 * Qc); u.uClW.value.set(W, H); if (!rt.cl || rt.cl.width !== W) { rt.cl && rt.cl.dispose(); rt.cl = RT(W, H, 1, true); u.tCl.value = rt.cl.texture; } u.uAlt.value = 0.006;
      for (let i = 0; i < 16; i++) pass(r, m.cl, rt.cl, [i * W / 16, 0, W / 16, H]); u.uAlt.value = Math.max(0.006, p.altitude); dirty.cloud = false; }
    r.autoClear = ac; r.shadowMap.autoUpdate = sh; r.setRenderTarget(old, face);
  }
  mesh.onBeforeRender = (r) => refresh(r); api.refresh = refresh; api.uniforms = u; api.params = p;
  return api;
}
export const createEarthSky = (o = {}) => makeSky(EARTH, false, o);
export const createMarsSky = (o = {}) => makeSky(MARS, true, o);
