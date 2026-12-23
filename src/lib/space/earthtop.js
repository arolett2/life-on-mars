// The Earth seen from above, shared by the planet (planet.js) and the live sky dome during ascent, orbit and re-entry (atmosphere.js).
// NASA-derived maps give the large shapes; 3D noise adds coast lines, cloud streets, cumulus cells and ground texture down to a kilometre or two.
// n, s, v are unit vectors in the geographic frame (north = +Y, lon 0 = +X, lon 90E = -Z): surface point, sun, towards the viewer. px = pixel footprint in km.
// The includer provides: uniform sampler2D tA (day) tC (clouds) tD (relief r, land g), uniform highp sampler3D tN3, macro TX(sampler, uv).
export const EARTH_TOP = `
// the noise volume has no anisotropic filter, so at grazing angles pick the mip from the shorter side of the pixel
vec4 t3(vec3 p){ return textureLod(tN3, p, max(0., log2(150. * min(length(dFdx(p)), length(dFdy(p))) + 1e-6))); }
float t3b(vec3 p){ return t3(p).b; } float t3a(vec3 p){ return t3(p).a; } float t3g(vec3 p){ return t3(p).g; }
float pf(float km, float px){ return 1. - smoothstep(.35, 1.1, px / km); } // fade an octave out before its features reach a pixel
// optical thickness 0..1.5 of the cloud above n
float eCloud(vec3 n, vec2 uv, float px, float cover){
  float c = TX(tC, uv).r; vec3 q = n + (vec3(t3b(n * 5.), t3b(n * 5. + .37), t3b(n * 5. + .71)) - .5) * .012;
  float a = (t3b(q * 11.) - .5) * .42 + (t3a(q * 37.) - .5) * .34 + (t3g(q * 74.) - .45) * .30 * pf(10., px) + (t3g(q * 230. + .2) - .45) * .22 * pf(3., px) + (t3g(q * 720. + .6) - .45) * .14 * pf(1., px);
  float body = c * 1.30 + a * (.95 * smoothstep(.02, .30, c) * (1.25 - c) + .06); float big = smoothstep(.22, 1.30, body);
  // fair-weather cumulus: cells a few km wide in clusters and streets
  float fld = smoothstep(.46, .92, t3b(n * 8.3 + .11) * .6 + t3a(n * 29.) * .4 - .15 * smoothstep(.75, .95, abs(n.y))); float cell = t3g(q * vec3(190., 240., 190.) + .3) * .40 + t3g(q * 520. + .8) * .32 + t3a(q * 90. + .1) * .28;
  float pop = smoothstep(.54, .84, cell + (fld - .5) * .16) * fld * .60; pop = mix(fld * fld * .07, pop, pf(7., px));
  return (big * 1.45 + pop * (1. - big)) * cover; }
// ground without cloud; land mask returned in a
vec4 eGround(vec3 n, vec2 uv, float px, out vec3 N){
  vec2 wob = (vec2(t3a(n * 60.), t3a(n * 60. + .5)) - .5) * .0011 + (vec2(t3a(n * 230.), t3a(n * 230. + .5)) - .5) * .0004; vec2 w = uv + wob; vec3 day = pow(TX(tA, w).rgb, vec3(2.2)); float lm = TX(tD, w).g; float land = smoothstep(.44, .56, lm);
  vec3 east = normalize(cross(vec3(0., 1., 0.), n)), north = cross(n, east); float cl = max(sqrt(max(1. - n.y * n.y, 0.)), .05); float e = 1. / 2048.;
  float hx = TX(tD, uv + vec2(e, 0.)).r - TX(tD, uv - vec2(e, 0.)).r, hy = TX(tD, uv + vec2(0., e)).r - TX(tD, uv - vec2(0., e)).r; float mt = smoothstep(.02, .30, TX(tD, uv).r);
  float ep = .0009; float r0 = t3a(n * 95.) + .5 * t3a(n * 260.), rx = t3a((n + east * ep) * 95.) + .5 * t3a((n + east * ep) * 260.), ry = t3a((n + north * ep) * 95.) + .5 * t3a((n + north * ep) * 260.);
  N = normalize(n - ((east * hx / cl + north * hy) * 2.4 + (east * (rx - r0) + north * (ry - r0)) * (.25 + 1.6 * mt) * pf(8., px)) * land);
  float f1 = t3b(n * 26.), f2 = t3a(n * 120.), f3 = t3g(n * 330.); float ice = smoothstep(.50, .72, day.b);
  vec3 soil = day * vec3(1.10, 1., .88) * 1.30; soil *= .70 + .30 * f1 + .34 * f2 * pf(8., px) + .22 * f3 * pf(3., px); soil = mix(soil, soil * vec3(.70, .82, .62), smoothstep(.45, .75, f2 * .6 + f3 * .4) * (1. - ice) * .6 * pf(6., px));
  // sea: the map's own shallows, a little plankton and depth
  float sh = smoothstep(.035, .20, day.g) * (1. - land); float shelf = smoothstep(.12, .44, lm) * (1. - land); vec3 sea = mix(vec3(.0032, .0115, .036), vec3(.012, .080, .115), clamp(sh * .75 + shelf * .16 * (.4 + f1), 0., 1.)); sea *= .82 + .36 * f1;
  return vec4(mix(sea, soil, max(land, ice)), max(land, ice)); }
// S = sunlight at the ground (already dimmed by air), sky = skylight irradiance / PI. Returns the radiance leaving the top of the clouds.
vec3 earthTop(vec3 n, vec3 s, vec3 v, float px, vec3 S, vec3 sky, vec2 drift, float cover, float t){
  vec2 uv = dirUv(n); vec3 N; vec4 g = eGround(n, uv, px, N); float mu = dot(n, s), lit = smoothstep(-.03, .05, mu); vec3 sT = s - n * mu; vec3 east = normalize(cross(vec3(0., 1., 0.), n)), north = cross(n, east); float cl = max(sqrt(max(1. - n.y * n.y, 0.)), .05);
  vec2 su = vec2(dot(sT, east) / cl / 6.2832, dot(sT, north) / 3.14159); float inv = 1. / max(mu, .10); vec2 cu = uv + drift;
  float c0 = eCloud(n, cu, px, cover); float h1 = .0009, h2 = .0036; // 6 and 23 km towards the sun: self shadow of the deck
  float c1 = eCloud(normalize(n + sT * h1), cu + su * h1, px, cover), c2 = eCloud(normalize(n + sT * h2), cu + su * h2, px, cover);
  float off = clamp(.00045 * inv, 0., .0045); float cs = eCloud(normalize(n + sT * off), cu + su * off, px, cover); float shadow = 1. - .80 * (1. - exp(-cs * 2.6));
  vec3 L = g.rgb * (S * max(mix(mu, dot(N, s), .85), 0.) * lit * shadow / 3.14159 + sky);
  // sun glint: broad and silky, broken by slicks and currents, never brighter than cloud
  if (g.a < .99 && mu > -.02) { float slick = t3b(n * vec3(21., 33., 21.) + .2), rip = t3a(n * 150. + .4); vec3 h = normalize(s + v); float nh = max(dot(n, h), 0.); float a2 = mix(.016, .055, slick * .75 + rip * .25); float D = exp((nh * nh - 1.) / (nh * nh * a2)) / (3.14159 * a2 * pow(max(nh, .05), 4.)); float F = .02 + .98 * pow(max(1. - max(dot(s, h), 0.), 0.), 5.); float x = D * F * .25 / max(max(dot(n, v), .16) + .10, .2) * smoothstep(-.02, .12, mu); x *= .35 + 1.3 * slick * slick + .5 * (rip - .5) * pf(8., px); x = .045 * (1. - exp(-x * 3.)) * (.30 + .95 * smoothstep(.34, .66, slick * .7 + rip * .3)) * mix(.4, 1., smoothstep(.1, .6, mu)); L += S * x * (1. - g.a) * shadow; }
  float al = 1. - exp(-c0 * 3.0); float slope = clamp((c0 - c1) * 1.5 + (c0 - c2) * .8, -1., 1.); float deep = clamp(c0, 0., 1.2); float cm = max(mu, 0.) * .75 + .25 * smoothstep(-.06, .25, mu);
  vec3 cc = S * cm / 3.14159 * (.62 + .22 * deep) * clamp(1. + slope * mix(1.15, .55, mu), .22, 1.55) * lit + sky * (1.5 + .5 * deep); return mix(L, cc, al); }
`;
