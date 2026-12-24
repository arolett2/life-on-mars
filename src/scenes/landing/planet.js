// Mars all round, from the edge of the air down to the ground: a true sphere under the eye, its craters, plains and dust streaks, the air over it, and the sky.
// Near the ground the sky is the one of scenes/mars/light.js; it thins with height, by a factor of e every 10.5 km. The real terrain is drawn over the middle of it (stage.js).
import * as THREE from 'three';
import { G } from '../../core/shading.js';
import { load } from '../../lib/space/common.js';

const FS = `precision highp float; varying vec3 vD; uniform vec3 uSun, uE, uAmb; uniform float uLow, uH, uPx, uHaze, uDisc; uniform vec2 uAt; uniform sampler2D tN, tA, tC; uniform vec3 uFogColor, uFogSun, uFogSunDir; uniform float uFogG;
const float R = 3389.5, HS = 10.5, TAU = .41;
float sn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); vec4 a = vec4(0.,1.,57.,58.) + dot(i, vec3(1.,57.,113.)); vec4 h0 = fract(sin(a)*43758.5453), h1 = fract(sin(a+113.)*43758.5453); vec4 h = mix(h0,h1,f.z); vec2 g = mix(h.xz,h.yw,f.x); return mix(g.x,g.y,f.y); }
// the sky as one sees it standing there: the same formula as light.js
vec3 marsSky(vec3 d) {
  float y = d.y, mu = dot(d, uSun), up = max(y, 0.); vec3 hor = mix(vec3(1.16, .835, .535), vec3(.30, .225, .18), uLow), zen = mix(vec3(.40, .272, .178), vec3(.055, .048, .05), uLow);
  vec3 c = mix(hor, zen, 1. - exp(-up * mix(2.6, 4.2, uLow))); c *= mix(1., .80 + .28 * mu, .55); float a = acos(clamp(mu, -1., 1.));
  c += mix(vec3(.62, .50, .39), vec3(.34, .33, .34), uLow) * exp(-a * 3.6) * .85; vec3 blue = mix(vec3(.66, .74, .86), vec3(.34, .60, 1.0), uLow); float core = exp(-a * mix(8.5, 5.4, uLow));
  c = mix(c, blue * mix(2.1, .95, uLow), clamp(core * mix(.75, .95, uLow), 0., 1.)); c += blue * exp(-a * 40.) * mix(5., 2.4, uLow);
  vec2 q = d.xz / (up + .16); float cl = sn(vec3(q * vec2(1.1, 3.2), 1.)) * .55 + sn(vec3(q * vec2(2.7, 8.), 4.)) * .3 + sn(vec3(q * vec2(6., 19.), 9.)) * .15; return c * (1. + (cl - .5) * .05 * smoothstep(.03, .3, y)); }
float mass(float x, float c){ c = max(c, 0.); float a = 1.2533 * sqrt(x); return a / ((a - 1.) * c + 1.); } // air along a slant, for a round planet
vec4 h4(vec2 p){ vec4 q = fract(p.xyxy * vec4(.1031, .1030, .0973, .1099)); q += dot(q, q.wzxy + 33.33); return fract((q.xxyz + q.yzzw) * q.zywx); }
vec3 nz(vec2 p, float f, float px){ return textureLod(tN, p * f, max(log2(px * f * 512.), 0.)).rgb; }
// two turned copies, so that no tile is ever seen twice in the same way
vec3 nr(vec2 p, float f, float px){ return clamp((nz(p, f, px) + nz(mat2(.788, .616, -.616, .788) * p + 17.3, f * .73, px) - 1.) * .72 + .5, 0., 1.); }
// one size of craters: slope in xy, brightness of floor, rim and the streak the wind has drawn behind it in z
vec3 crat(vec2 p, float cell, float keep, float px, float age) { float vis = 1. - smoothstep(.10, .30, px / cell); if (vis <= 0.) return vec3(0.); vec2 q = p / cell, b = floor(q - .5); vec3 o = vec3(0.); const vec2 W = vec2(.86, -.5);
  for (int i = 0; i < 4; i++) { vec2 c = b + vec2(i & 1, i >> 1); vec4 h = h4(c + cell * 13.7); if (h.x > keep) continue; vec2 d = q - (c + .5 + (h.yz - .5) * .5); float r = .075 + .37 * h.w * h.w, x = length(d) / r; float al = dot(d, W) / r, ac = abs(dot(d, vec2(.5, .86))) / r;
    if (al > .6 && h.y > .45) o.z += (h.z > .5 ? .30 : -.34) * exp(-pow(ac / (.75 + al * .10), 2.)) * smoothstep(.6, 1.3, al) * exp(-al * .28); // streak
    if (x > 2.2) continue; vec2 dir = d / max(length(d), 1e-4); float fresh = mix(.35, 1., fract(h.x * 57.)) * age; x += (fract(h.z * 31.) - .5) * .10 * sin(atan(d.y, d.x) * 3. + h.w * 40.);
    float s = x < 1. ? smoothstep(.45, .92, x) * smoothstep(1.03, .95, x) * .85 : -.34 * exp(-(x - 1.) * 4.5) * smoothstep(1., 1.06, x); o.xy += dir * s * fresh; o.z += (x < .7 ? -.13 * smoothstep(.7, .4, x) : .20 * exp(-pow((x - 1.05) * 5., 2.))) * fresh; }
  return o * vis; }
vec3 land(vec2 g, float px, vec3 n) { // g: km east and south of the field
  vec2 warp = (nr(g, 1. / 37., px).rg - .5) * 1.4, p = g + warp; vec2 uv = vec2(.5 + (-9.5 + g.x / 59.) / 360., .5 + (3.5 - g.y / 59.16) / 180.); float lod = max(log2(px / 5.2), 0.);
  vec3 a = pow(textureLod(tA, uv, max(lod - 1., 0.)).rgb, vec3(2.2)); float l = dot(a, vec3(.35, .45, .2)); vec2 gr = textureLod(tC, uv, lod).rg * 2. - 1.004; vec2 slope = sign(gr) * pow(abs(gr), vec2(1.667)) * .55 * vec2(1., -1.);
  float n0 = nr(g, 1. / 610., px).r, n1 = nr(g + 91., 1. / 143., px).g, n2 = nr(p, 1. / 31., px).r, n3 = nr(p.yx, 1. / 7.3, px).g, n4 = nr(p, 1. / 1.9, px).r, n5 = nr(p.yx, 1. / .43, px).b, n6 = nr(p, 1. / .09, px).r;
  float dark = smoothstep(.50, .74, n0 * .30 + n1 * .34 + n2 * .24 + n3 * .12 + .10 - l * .6), pale = smoothstep(.52, .72, n1 * .3 + n3 * .3 + n4 * .2 + (1. - n2) * .2);
  vec3 alb = mix(vec3(.262, .152, .094), vec3(.345, .218, .138), pale * .8); alb = mix(alb, vec3(.128, .084, .062), dark * .85); alb *= 1. + (n2 - .5) * .34 + (n3 - .5) * .30 + (n4 - .5) * .24 + (n5 - .5) * .22 + (n6 - .5) * .26;
  float old = .6 + .5 * smoothstep(.35, .65, n1); vec3 c = crat(p, 61., .55, px, old) + crat(p + 7.7, 23., .60, px, old) + crat(p + 3.1, 8.3, .62, px, 1.) + crat(p + 1.3, 2.9, .55, px, 1.) + crat(p, 1.05, .45, px, 1.) + crat(p + .4, .37, .38, px, 1.) + crat(p, .13, .30, px, 1.);
  slope += c.xy; alb *= max(1. + c.z, .3);
  vec2 e = vec2(1., 0.); // valleys, ridges and wrinkles: slopes from the difference of the same noise a step away
  float w0 = nr(p, 1. / 43., px).b, w1 = nr(p, 1. / 9.7, px).r, w2 = nr(p, 1. / 1.9, px).g, w3 = nr(p, 1. / .31, px).r, rough = .35 + 1.1 * smoothstep(.42, .7, n1); vec2 q = vec2(0.);
  q += vec2(nr(p + e * 1.3, 1. / 43., px).b - w0, nr(p + e.yx * 1.3, 1. / 43., px).b - w0) * .75 + vec2(nr(p + e * .30, 1. / 9.7, px).r - w1, nr(p + e.yx * .30, 1. / 9.7, px).r - w1) * .42 + vec2(nr(p + e * .06, 1. / 1.9, px).g - w2, nr(p + e.yx * .06, 1. / 1.9, px).g - w2) * .30 + vec2(nr(p + e * .01, 1. / .31, px).r - w3, nr(p + e.yx * .01, 1. / .31, px).r - w3) * .35; slope += q * rough;
  slope *= min(1., 1.1 / max(length(slope), .01)); vec3 N = normalize(n - vec3(slope.x, 0., slope.y)); float mu = dot(n, uSun), nl = max(dot(N, uSun), 0.) * smoothstep(-.02, .06, mu); return alb * (uE * nl + uAmb * (.55 + .45 * N.y)); }
// thin high ice cloud, fourteen kilometres up: most of the sky is even with dust, here and there lie a few soft streaks without an edge. They have their place over the ground: a camera that follows a falling ship sees them slide past behind her
float ice(vec3 d) { if (d.y < .02 || uH > 13.) return 0.; float t = (14. - uH) / (d.y + .02), px = t * uPx; vec2 g = uAt + d.xz * t, w = mat2(.86, .5, -.5, .86) * g; w.y += 1.1 * sin(w.x * .13 + 1.); vec2 s = w * vec2(.16, 1.); px *= 1.5;
  float sheet = smoothstep(.46, .66, nz(g, 1. / 97., max(px, 3.)).g * .65 + nz(g + 40., 1. / 31., max(px, 1.5)).r * .35), f = nz(s, 1. / 21., max(px, .5)).r * .50 + nz(s + 3.7, 1. / 7.9, max(px, .25)).g * .34 + nz(s * vec2(1.6, 1.) + 9.1, 1. / 2.6, max(px, .10)).r * .16;
  return sheet * smoothstep(.40, .80, f) * smoothstep(.05, .35, d.y) * .55; }
void main(){ vec3 d = normalize(vD); float b = -d.y * (R + uH), c = uH * (2. * R + uH), disc = b * b - c; vec3 L; float dip = sqrt(max(c, 0.)) / (R + uH); vec2 hd = d.xz / max(length(d.xz), 1e-5);
  float thin = exp(-uH / HS);
  if (b > 0. && disc > 0.) { float t = c / (b + sqrt(disc)), cx = length(d.xz) * t, phi = atan(cx, R + uH + d.y * t); vec2 g = uAt + hd * phi * R; vec3 n = vec3(sin(phi) * hd.x, cos(phi), sin(phi) * hd.y); float ct = max(-dot(d, n), .004), px = t * uPx;
    vec3 col = land(g, px / sqrt(ct), n); float hi = smoothstep(4., 60., uH), od = TAU * (1. - thin) * min(mix(t / max(uH, 1e-4), 1. / (ct + .025), smoothstep(6., 30., uH)), 70.) * uHaze * mix(1., .42, hi); float a = 1. - exp(-od); float se = clamp(-d.y / max(dip + .02, .02) * .12, 0., 1.);
    vec3 air = (uFogColor + uFogSun * pow(max(dot(d, uFogSunDir), 0.), uFogG)) * mix(1., mix(.52, .20, smoothstep(0., .40, ct)), smoothstep(1.5, 45., uH)); air = mix(air, dot(air, vec3(.3, .55, .15)) * vec3(1.16, .98, .80), hi * .4); L = mix(col, air, min(a, .985)); }
  else { float X = (R + uH) / HS, up = TAU * thin * mass(X, abs(d.y)), od = up, zt = uH; if (d.y < 0.) { zt = max((R + uH) * length(d.xz) - R, 0.); od = max(TAU * exp(-zt / HS) * 2. * 1.2533 * sqrt((R + zt) / HS) - up, 0.); }
    vec3 q = normalize(vec3(d.x, max(d.y + dip, 0.), d.z)); float od0 = TAU * mass(R / HS, q.y), k = (1. - exp(-od)) / (1. - exp(-od0)); L = marsSky(q) * k; { float i = ice(d) * mix(1., .4, uLow); L = mix(L, L * 1.10 + vec3(.115, .125, .135) * (.6 + .8 * max(dot(d, uSun), 0.)), i); } float hi = smoothstep(4., 60., uH); L *= mix(1., .52, hi); L = mix(L, dot(L, vec3(.3, .55, .15)) * vec3(1.03, 1., .93), hi * .30);
    if (d.y < 0. && uH > 55.) { float az = atan(d.z, d.x), nn = .5 + .28 * sin(az * 5. + 1.) + .2 * sin(az * 13. + 2.4), m2 = .5 + .2 * sin(az * 3.1); L += vec3(.40, .47, .60) * .20 * (.35 + .65 * smoothstep(.35, .62, m2)) * (.6 + .6 * nn) * exp(-pow((zt - 43. - 6. * nn) / 3.8, 2.)) * smoothstep(55., 80., uH); } // thin ice haze over the dust
    float a = acos(clamp(dot(d, uSun), -1., 1.)); L += mix(vec3(260., 235., 205.), vec3(26., 30., 38.), uLow) * smoothstep(.0036, .0029, a) * uDisc * mix(1., 2.2, hi); if (hi > .01) L += vec3(1., .97, .92) * (3. * exp(-a * 60.) + .05 * exp(-a * 7.)) * hi; }
  gl_FragColor = vec4(clamp(L, 0., 900.), 1.); }`;

export function createPlanetView(light) {
  const s = light.sky.u, u = { uSun: s.uSun, uLow: s.uLow, uDisc: { value: 1 }, uE: { value: new THREE.Vector3() }, uAmb: { value: new THREE.Vector3(0.30, 0.21, 0.15) }, uH: { value: 0 }, uPx: { value: 0.001 }, uHaze: { value: 1 }, uAt: { value: new THREE.Vector2() }, tN: { value: load('noise.png').tex }, tA: { value: load('mars.webp').tex }, tC: { value: load('mars_relief.webp').tex }, uFogColor: G.uFogColor, uFogSun: G.uFogSun, uFogSunDir: G.uFogSunDir, uFogG: G.uFogG };
  // drawn last of the solid things, on the far plane: only where nothing else is
  const m = new THREE.ShaderMaterial({ uniforms: u, depthWrite: false, fog: false, vertexShader: 'varying vec3 vD; void main(){ vec4 v = inverse(projectionMatrix) * vec4(position.xy, 1., 1.); vD = transpose(mat3(viewMatrix)) * (v.xyz / v.w); gl_Position = vec4(position.xy, .999999, 1.); }', fragmentShader: FS }); m.onBeforeCompile = () => {};
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); mesh.frustumCulled = false; mesh.renderOrder = 30; mesh.name = 'planet';
  return { mesh, u, ready: Promise.all(['noise.png', 'mars.webp', 'mars_relief.webp'].map((f) => load(f).ready)), dispose() { mesh.geometry.dispose(); m.dispose(); } };
}
