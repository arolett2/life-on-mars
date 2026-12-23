// The look of the Mars ground: which soil lies where, how it is lit, how grains and ripples shade each other. Changes nothing about where the ground is.
// Layers come from tools/bl/mars_layers.py: 0 soil, 1 broken crust, 2 bedded rock, 3 gravel on dark sand, 4 cobbles, 5 bedrock plates, 6 and 7 wind ripples, 8 basalt.
// Every texel knows the height of its own horizon towards the sun, so stones, cracks and ripples cast real shadows that grow towards evening.
export const LAYER_GLSL = `
precision highp sampler2DArray;
uniform sampler2DArray tLC, tLD;
struct Ly { vec3 c; float h; vec2 s; float z, a; };            // colour, height 0..1, slope dh/dx dh/dz, horizon towards the sun, open sky
vec2 unS(vec2 q){ vec2 n = q * 2. - 1.; return n / sqrt(max(1. - dot(n, n), .10)); }
void tap(float L, vec2 q, vec2 dx, vec2 dy, float w, inout Ly o){ vec4 c = textureGrad(tLC, vec3(q, L), dx, dy), d = textureGrad(tLD, vec3(q, L), dx, dy); o.c += c.rgb * w; o.h += c.a * w; o.s += unS(d.xy) * w; o.z += d.z * .8 * w; o.a += d.a * w; }
`;
export const GROUND_PARS = `
${LAYER_GLSL}
uniform sampler2D tSlope, tSlopeF, tDet, tDH, tS1v, tS2v, tS3, tG; // sixteen textures is the limit of the chip, with the sky and two shadow maps among them
uniform float uSunEl, uTime2, uWind; varying vec3 vWp; float gAO = 1.0;
const vec3 DUST = vec3(.345, .200, .114), DARK = vec3(.078, .061, .051);
// a tile laid down again and again with another offset from place to place: no repeat, no seam
Ly lay(float L, vec2 p, vec2 dx, vec2 dy, float t){ Ly o; o.c = vec3(0.); o.h = 0.; o.s = vec2(0.); o.z = 0.; o.a = 0.; p /= t; dx /= t; dy /= t; float k = textureLod(tG, p * .037 + L * .17, 3.).r * 9., i = floor(k), f = smoothstep(.32, .68, k - i);
  if (f < .99) tap(L, p + fract(sin(vec2(3., 7.) * i + L) * 43.7), dx, dy, 1. - f, o); else f = 1.; if (f > .01) tap(L, p + fract(sin(vec2(3., 7.) * (i + 1.) + L) * 43.7), dx, dy, f, o); return o; }
Ly mixL(Ly a, Ly b, float k){ a.c = mix(a.c, b.c, k); a.h = mix(a.h, b.h, k); a.s = mix(a.s, b.s, k); a.z = mix(a.z, b.z, k); a.a = mix(a.a, b.a, k); return a; }
`;
export const GROUND_MAIN = `
{
  vec2 p = vWp.xz, dx = dFdx(p), dy = dFdy(p), uv = (p + 800.5) / 1601.; float dist = length(vWp - cameraPosition), e = max(abs(p.x), abs(p.y)), inn = 1. - smoothstep(770., 799., e), px = max(length(dx), length(dy));
  vec3 s1 = texture2D(tS1v, uv).rgb * inn, s2 = mix(vec3(0., 1., 0.), texture2D(tS2v, uv).rgb, inn), s3 = texture2D(tS3, uv).rgb * inn;
  vec2 bs = mix(texture2D(tSlopeF, p / 16384. + .5).rg, texture2D(tSlope, uv).rg, inn);
  vec3 g1 = textureGrad(tG, p * .061, dx * .061, dy * .061).rgb, g2 = textureGrad(tG, p.yx * .0137 + .3, dx * .0137, dy * .0137).rgb, g3 = textureGrad(tG, p * .0031 + .7, dx * .0031, dy * .0031).rgb;
  float rip = s1.b, road = s2.r, slope = length(bs), hk = (1. - .7 * road) * (1. - .88 * rip); vec4 det = texture2D(tDet, p / 32.); vec2 ds = det.rg * rip + det.ba * hk;
  float cliff = smoothstep(.80, 1.10, slope) * mix(1., smoothstep(.08, .4, s1.r), inn), lee = smoothstep(.28, .46, slope) * smoothstep(.25, .6, s3.b); ds *= 1. - lee * .97;
  float rub = smoothstep(.15, .75, s3.r + (g1.r - .5) * .5) * (1. - road), dn = s3.b, wild = 1. - rip * .9;
  // dark basalt sand lies in sheets blown out along the wind; inside a sheet it is thick here and gone there
  float dk = smoothstep(.30, .78, s3.g * .80 + (g1.g - .45) * .7 + (g2.b - .45) * .5) * (1. - road * .9); dk = mix(dk, smoothstep(.50, .68, g3.g * .6 + g2.b * .4), 1. - inn);
  float soft = clamp(smoothstep(.05, .40, rip) + lee, 0., 1.);
  // ---- which soil
  Ly S; S.c = vec3(0.); S.h = 0.; S.s = vec2(0.); S.z = 0.; S.a = 0.; vec2 rs = vec2(0.);
  if (soft < .995 && cliff < .995) {
    float w[6]; w[0] = .46 + (g2.r - .5) * 1.0 + road * .9 - dk * .5; w[1] = .40 + (g2.g - .5) * 1.5 + (g1.r - .5) * .7 - dk * .7 - road * .55; w[2] = -9.; w[3] = dk * 1.15 + s1.g * .18 + (g1.g - .5) * .6 - .30 - road * .6; w[4] = .34 + s1.g * .36 + (g1.b - .5) * .9 - road * .7; w[5] = s1.r * (1. - rub) * 1.7 - .25 - dk * .2;
    float mx = -9.; for (int i = 0; i < 6; i++) mx = max(mx, w[i]);
    Ly l[6]; float m2 = -9.; for (int i = 0; i < 6; i++) { if (w[i] < mx - .52) { w[i] = -9.; continue; } l[i] = lay(float(i), p, dx, dy, i == 0 ? 1.5 : i == 1 ? 1.6 : i == 3 ? 1. : i == 4 ? 2. : 6.); w[i] += l[i].h * .42; m2 = max(m2, w[i]); }
    float ws = 0.; for (int i = 0; i < 6; i++) { float k = max(w[i] - m2 + .16, 0.); if (w[i] < -5. || k <= 0.) continue; ws += k; S.c += l[i].c * k; S.h += l[i].h * k; S.s += l[i].s * k; S.z += l[i].z * k; S.a += l[i].a * k; }
    ws = 1. / max(ws, 1e-4); S.c *= ws; S.h *= ws; S.s *= ws; S.z *= ws; S.a *= ws;
    if (rub > .01) { Ly a = lay(4., p, dx, dy, 5.6), b = lay(3., p, dx, dy, 2.6); a.c *= .86; Ly r = mixL(a, b, clamp(.55 + (b.h - a.h) * 1.6 + (g1.b - .5), 0., 1.)); r.c = mix(r.c, r.c * vec3(1.32, 1.18, 1.05), .6); S = mixL(S, r, smoothstep(.25, .75, rub + (S.h - .5) * -.4)); }
  }
  // ---- wind-sorted sand: ripples of two sizes that fork, turn, die out and begin again
  if (soft > .005) {
    float v = textureLod(tG, p * .017 + .11, 3.).g + (textureLod(tG, p * .06, 3.).r - .5) * .25, mB = smoothstep(.46, .54, v), am = smoothstep(.26, .50, textureLod(tG, p * .029 + .53, 3.).r + (textureLod(tG, p * .11, 3.).b - .5) * .3) * smoothstep(.25, .75, rip) * (1. - lee);
    Ly r; if (mB < .99) { r = lay(6., p, dx, dy, 3.2); if (mB > .01) r = mixL(r, lay(7., p, dx, dy, 4.), mB); } else r = lay(7., p, dx, dy, 4.);
    vec3 plain = vec3(.238, .135, .079) * (.90 + .2 * r.h); r.c = mix(plain, r.c, .18 + .82 * am); r.s *= am; r.z *= am; r.a = mix(1., r.a, am);
    float tr = (1. - smoothstep(.004, .046, texture2D(tDH, p / 32.).r)) * smoothstep(.3, .7, rip) * (1. - lee); // the heavy dark grains stay behind in the troughs of the big ones
    r.c = mix(r.c, DARK * 1.35, tr * .55);
    float bas = dn * (.62 + .38 * smoothstep(.35, .6, g2.r)); r.c = mix(r.c, r.c * vec3(.47, .58, .74), bas); r.c = mix(r.c, DUST * .95, (1. - bas) * .16 + bas * smoothstep(.52, .78, g3.r * .5 + g1.r * .5) * .35);
    if (lee > .01) { // grain flows down the slip face
      vec2 lp = vec2(dot(p, vec2(.5, .86)), dot(p, vec2(.86, -.5))); float e0 = texture2D(tG, vec2(lp.x * .055, lp.y * .011)).r, e1 = texture2D(tG, vec2((lp.x + .35) * .055, lp.y * .011)).r, e2 = texture2D(tG, vec2(lp.x * .19 + .3, lp.y * .03)).r; r.s += vec2(.5, .86) * (e1 - e0) * 1.4 * lee; r.c *= 1. + ((e0 - .5) * .28 + (e2 - .5) * .12) * lee; }
    S = mixL(S, r, soft);
  }
  vec3 c = S.c; vec2 ls = S.s;
  // ---- the grains themselves, for a kneeling eye
  float nk = (1. - smoothstep(1.2, 4.5, dist)) * (1. - cliff);
  if (nk > .01) { float t = .30; vec2 q = p / t + .37, qx = dx / t, qy = dy / t; vec4 a = textureGrad(tLD, vec3(q, 3.), qx, qy); vec3 b = textureGrad(tLC, vec3(q, 3.), qx, qy).rgb; float k = nk * mix(smoothstep(.30, .62, g1.b + (S.h - .5) * .3) * .75 + .25, .45, soft); ls += unS(a.xy) * k * .75; c *= mix(vec3(1.), clamp(vec3(dot(b, vec3(.35, .45, .20)) / .108), .45, 2.), k * .62); S.z = max(S.z, a.z * .8 * k); S.a *= mix(1., a.a, k * .7); }
  // ---- large tones: nothing outdoors is one colour
  { float t1 = (g1.r - .5) * .35 + (g2.r - .5) * .8 + (g3.r - .5) * .9; c *= 1. + t1 * .46; float du = smoothstep(.50, .80, g2.b * .55 + g3.b * .6 + (g1.r - .5) * .3) * (1. - dk) * (1. - lee) * (1. - dn * .7) * (1. - rub * .5); c = mix(c, DUST * (.88 + .24 * g1.r), du * .50); c = mix(c, DUST * (.80 + .3 * g1.r), road * .42);
    c = mix(c, mix(DARK * 1.7, vec3(dot(c, vec3(.33))) * vec3(1.10, .97, .88), .45), dk * smoothstep(20., 140., dist) * .62); }
  c = mix(vec3(dot(c, vec3(.35, .45, .20))), c, .84);
  vec2 tot = bs + ds + ls; vec3 N = normalize(vec3(-tot.x, 1., -tot.y));
  // ---- hills beyond the map: rock ribs and beds, dust on what is flat
  float out1 = 1. - inn; if (out1 > .01) { float rk = smoothstep(.30, .62, slope + (g1.r - .5) * .16 + (g2.r - .5) * .25), y = vWp.y + (g2.g - .5) * 26. + (g3.r - .5) * 60.; float b = texture2D(tG, vec2(y * .0061, .31)).r * .55 + texture2D(tG, vec2(y * .023, .77)).r * .45; vec3 rc = mix(vec3(.105, .080, .066), vec3(.285, .185, .122), smoothstep(.36, .64, b)); vec3 fl = mix(mix(DUST * .82, vec3(.215, .122, .072), smoothstep(.35, .65, g3.g)), DARK * 1.7, smoothstep(.52, .70, g3.b * .6 + g2.r * .4) * .75); c = mix(c, mix(fl, rc, rk) * (.85 + .3 * g1.g), out1 * smoothstep(200., 900., dist)); }
  if (cliff > .01) { // earth walls too steep to hold soil
    vec3 Gn = normalize(vec3(-bs.x, 1., -bs.y)); vec2 ww = pow(max(abs(Gn.xz), vec2(1e-3)), vec2(3.)); ww /= ww.x + ww.y; vec3 X = dFdx(vWp), Y = dFdy(vWp); vec2 f = vec2(1., -1.); Ly a = lay(2., vWp.zy * f, X.zy * f, Y.zy * f, 5.), b = lay(2., vWp.xy * f, X.xy * f, Y.xy * f, 5.); Ly r = mixL(b, a, ww.x);
    vec3 Nr = normalize(Gn + vec3(-b.s.x * ww.y, r.s.y, -a.s.x * ww.x) * .55); float ck = clamp(cliff * 1.3 - (1. - r.h) * .5 * (1. - cliff), 0., 1.); N = normalize(mix(N, Nr, ck)); c = mix(c, mix(r.c, DUST * .8, .25), ck); S.a = mix(S.a, r.a, ck); S.z *= 1. - ck; }
  // ---- sand streamers: thin veils running down-wind just above the ground
  { vec2 wd = vec2(.86, -.5), sp = vec2(dot(p, wd), dot(p, vec2(.5, .86))); vec2 su = vec2(sp.x * .010 - uTime2 * .045, sp.y * .075 + sin(sp.x * .05 - uTime2 * .3) * .05); float v = texture2D(tG, su).r * texture2D(tG, su * vec2(1.9, 2.3) + .37 - vec2(uTime2 * .03, 0.)).r; float gst = smoothstep(.35, .7, texture2D(tG, p * .0022 - wd * uTime2 * .004).r); v = smoothstep(.24, .52, v) * uWind * gst * (1. - smoothstep(.14, .32, slope)) * smoothstep(3., 25., dist) * (1. - smoothstep(180., 600., dist)); c = mix(c, vec3(.42, .27, .17), v * .40); N = normalize(mix(N, vec3(0., 1., 0.), v * .4)); }
  // ---- light. Shadows of the big ripples and hummocks, then of every stone, measured against the slope they stand on
  vec3 sw = inverseTransformDirection(directionalLights[0].direction, viewMatrix); vec2 sd = normalize(sw.xz + vec2(1e-5, 0.)); float te = tan(clamp(uSunEl, .0, 1.4)), rise = dot(bs, sd) * (1. - cliff), w1 = mix(.045, .22, smoothstep(3., 60., dist)); vec2 hz = texture2D(tDH, p / 32.).ba;
  float k1 = smoothstep(-.045, .045, te - rise - (hz.r * rip + hz.g * hk) * (1. - lee)), k2 = smoothstep(-w1, w1, te - rise * .8 - dot(ds, sd) * .5 - S.z * .85), sunK = k1 * mix(k2, 1., cliff);
  float face = dot(normalize(cameraPosition - vWp), sw), ph = .80 + .34 * pow(clamp(.5 + .5 * face, 0., 1.), 2.2); // rough soil looks brighter with the sun behind you, when it hides its own shadows
  gAO = s2.g * mix(1., S.a, .85) * mix(1., .72 + .28 * k1, .6); diffuseColor.rgb = clamp(c, 0., .9); roughnessFactor = .97; metalnessFactor = 0.;
  normal = normalize((viewMatrix * vec4(N, 0.)).xyz);
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1
    gSunVis = smoothstep(-.055, .050, uSunEl - s2.b * .8 * step(.004, s2.b)) * sunK * ph * smoothstep(-.03, .07, dot(normalize(vec3(-bs.x, 1., -bs.y)), sw)); // a slope turned from the sun gets none, however rough it is
  #endif
}`;
