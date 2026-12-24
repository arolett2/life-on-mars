// The look of the Mars ground: which soil lies where, how it is lit, how grains and ripples shade each other. Changes nothing about where the ground is.
// Layers come from tools/bl/mars_layers.py: 0 soil, 1 broken crust, 2 bedded rock, 3 gravel on dark sand, 4 cobbles, 5 bedrock plates, 6 and 7 wind ripples, 8 basalt, 9 broken rock, 10 single grains of sand.
// Every texel knows the height of its own horizon towards the sun, so stones, cracks and ripples cast real shadows that grow towards evening.
// Near the eye the line of sight is followed into the relief: plates, crusts and cobbles stand up and hide what is behind them.
// The same code draws what lies on the ground: DRIFT, the sand blown against a stone, and RELIEF, everything pressed into the soil (feet, wheels, the rake).
export const LAYER_GLSL = `
precision highp sampler2DArray;
uniform sampler2DArray tLC, tLD; uniform vec2 uLR[10];         // colour + height; slopes, horizon, open sky; height range in metres and where in it the ground lies
struct Ly { vec3 c; float h; vec2 s; float z, a; };            // colour, height 0..1, slope dh/dx dh/dz, horizon towards the sun, open sky
vec2 unS(vec2 q){ vec2 n = q * 2. - 1.; return n / sqrt(max(1. - dot(n, n), .10)); }
void tap(float L, vec2 q, vec2 dx, vec2 dy, float w, inout Ly o){ vec4 c = textureGrad(tLC, vec3(q, L), dx, dy), d = textureGrad(tLD, vec3(q, L), dx, dy); o.c += c.rgb * w; o.h += c.a * w; o.s += unS(d.xy) * w; o.z += d.z * .8 * w; o.a += d.a * w; }
// rough dry ground does not darken towards evening like a painted wall, and looks brightest at a flat angle and with the sun behind you (Lommel and Seeliger)
float regolith(float mu0, float mu, float face){ return mix(1., clamp(.92 / (max(mu0, 0.) + max(mu, 0.) + .10), .62, 4.2), .62) * (.84 + .30 * pow(clamp(.5 + .5 * face, 0., 1.), 2.2)); }
`;
export const GROUND_PARS = `
${LAYER_GLSL}
uniform sampler2D tSlope, tSlopeF, tDet, tDH, tS1v, tS2v, tS3, tG; // sixteen textures is the limit of the chip, with the sky and two shadow maps among them
uniform float uSunEl, uTime2, uWind; varying vec3 vWp; float gAO = 1.0;
#ifdef DRIFT
varying vec4 vDr;                                             // slope, how near the stone, how much sand is there
#endif
#ifdef RELIEF
uniform sampler2DArray tM; varying vec2 vMuv; varying vec4 vMt, vMw; // where in the picture; how the picture lies on the ground; which picture, depth in metres, freshness, chance
vec2 mGx, mGy; vec4 mk(vec2 u){ return textureGrad(tM, vec3(u, vMw.x), mGx, mGy); }
#endif
const float T9 = 3.4; const vec3 DUST = vec3(.345, .200, .114), DARK = vec3(.080, .060, .048), LUM = vec3(.35, .45, .20);
// a tile laid down again and again with another offset from place to place: no repeat, no seam
vec2 spot(float L, vec2 p, out float f){ float k = textureLod(tG, p * .037 + L * .17, 3.).r * 9., i = floor(k); f = smoothstep(.32, .68, k - i); return vec2(i, L); }
vec2 shift(vec2 s){ return fract(sin(vec2(3., 7.) * s.x + s.y) * 43.7); }
Ly lay(float L, vec2 p, vec2 dx, vec2 dy, float t){ Ly o; o.c = vec3(0.); o.h = 0.; o.s = vec2(0.); o.z = 0.; o.a = 0.; p /= t; dx /= t; dy /= t; float f; vec2 s = spot(L, p, f);
  if (f < .99) tap(L, p + shift(s), dx, dy, 1. - f, o); else f = 1.; if (f > .01) tap(L, p + shift(s + vec2(1., 0.)), dx, dy, f, o); return o; }
Ly mixL(Ly a, Ly b, float k){ a.c = mix(a.c, b.c, k); a.h = mix(a.h, b.h, k); a.s = mix(a.s, b.s, k); a.z = mix(a.z, b.z, k); a.a = mix(a.a, b.a, k); return a; }
const float TILE[6] = float[6](1.4, 1.6, 4., 1., 2., 6.);
#if !defined( RELIEF ) && !defined( DRIFT )
#define STONES
// Small stones that stand up. A picture laid flat on the ground is squeezed to streaks a few steps away; a stone is not, it hides what lies behind it. So beyond the stones made of triangles
// the line of sight is followed over a grid of rounded blocks, at most one a square, each always in its place: a true outline, a lit and a shaded side, a shadow on the ground.
vec4 h42(vec2 c){ vec4 q = fract(vec4(c.xyxy) * vec4(.1031, .1030, .0973, .1099)); q += dot(q, q.wzxy + 33.33); return fract((q.xxyz + q.yzzw) * q.zywx); }
struct St { float cov; vec3 n; vec4 id; float r, up; };
// the block in square i; the line passes over p at height 0 and rises t for every metre towards d. Returns how much of the picture point it covers (e: size of that point) and where the line meets it
float block(vec2 i, float cell, float much, vec2 p, vec2 d, float t, float e, out vec3 n, out vec4 id, out float r, out float at_){ id = h42(i); n = vec3(0., 1., 0.); at_ = 0.; r = 0.; if (id.x > much) return 0.;
  vec4 j = h42(i + 71.3); r = cell * (.075 + .34 * id.y * id.y * id.y * id.y); vec2 c = (i + .5 + (j.xy - .5) * (1. - 2.4 * r / cell)) * cell, o = p - c; if (abs(o.x * d.y - o.y * d.x) > r * 1.2 + e) return 0.; float an = j.z * 6.283, ca = cos(an), sa = sin(an), hh = r * (.50 + .45 * j.w), zc = hh * .12; mat2 R = mat2(ca, -sa, sa, ca); vec3 k = 1. / vec3(r * 1.18, r * .84, hh), O = vec3(R * o, -zc) * k, D = vec3(R * d, t) * k;
  float A = dot(D, D), B = dot(O, D), s = -B / A; vec3 q = O + D * s; float m = length(q), w = e / r, cv = 1. - smoothstep(1. - w, 1. + w * .6, m); if (cv <= 0.) return 0.; s += sqrt(max(1. - m * m, 0.) / A); at_ = s; if (s < 0.) return 0.;
  q = (O + D * s) * k; q /= length(q); float a = atan(q.y, q.x) * .7958 + id.w, f = (floor(a) + .5 - id.w) / .7958, up = smoothstep(.45, .75, q.z); vec3 g = normalize(mix(vec3(cos(f), sin(f), .42), vec3((id.zw - .5) * .5, 1.), up)); q = normalize(mix(q, g, .72)); n = vec3(q.xy * R, q.z).xzy; return cv; }
void stones(vec2 p, vec2 d, float t, float cell, float much, float e, inout St o){ vec2 u = p / cell; float far = min(.36 * cell / max(t, .012), cell * 6.); vec2 a = (p + d * far) / cell, i = floor(a), st = -sign(d), id = 1. / max(abs(d), vec2(1e-4)) , tm = (st * (i - a) + max(st, 0.)) * id; vec3 n; vec4 h; float r, at_;
  for (int k = 0; k < 9; k++) { float cv = block(i, cell, much, p, d, t, e, n, h, r, at_); if (cv > 0.) { float w = cv * (1. - o.cov); o.n += n * w; o.id += h * w; o.r += r * w; o.up += at_ * t * w; o.cov += w; if (o.cov > .97) break; } if (min(tm.x, tm.y) * cell > far) break; if (tm.x < tm.y) { tm.x += id.x; i.x += st.x; } else { tm.y += id.y; i.y += st.y; } } }
float shade(vec2 p, vec2 d, float t, float cell, float much, float e){ vec2 a = p / cell, i = floor(a), st = sign(d), id = 1. / max(abs(d), vec2(1e-4)), tm = (st * (i - a) + max(st, 0.)) * id; vec3 n; vec4 h; float r, at_, o = 0.; for (int k = 0; k < 4; k++) { o = max(o, block(i, cell, much, p, d, t, e, n, h, r, at_)); if (tm.x < tm.y) { tm.x += id.x; i.x += st.x; } else { tm.y += id.y; i.y += st.y; } } return o; }
#endif
`;
export const GROUND_MAIN = `
{
  vec2 p = vWp.xz, dx = dFdx(p), dy = dFdy(p); float dist = length(vWp - cameraPosition), e = max(abs(p.x), abs(p.y)), inn = 1. - smoothstep(770., 799., e);
  { float m = .06 * dist + .02; dx = clamp(dx, -m, m); dy = clamp(dy, -m, m); }                                          // a sliver of a triangle at the edge of a patch has no usable size
  float px = max(length(dx), length(dy)); vec3 ev = normalize(cameraPosition - vWp); vec2 uv = (p + 800.5) / 1601.;
  vec3 g3 = textureGrad(tG, p * .0031 + .7, dx * .0031, dy * .0031).rgb, g2 = textureGrad(tG, p.yx * .0137 + .3, dx * .0137, dy * .0137).rgb, g1 = textureGrad(tG, p * .061, dx * .061, dy * .061).rgb;
  float im = 1. - smoothstep(500., 690., e + (g3.r - .5) * 190. + (g2.g - .5) * 60.);                             // the drawn map runs out without a line
  vec3 s1 = texture2D(tS1v, uv).rgb * im, s2 = mix(vec3(0., 1., 0.), texture2D(tS2v, uv).rgb, inn), s3 = texture2D(tS3, uv).rgb * inn;
  vec2 bs = mix(texture2D(tSlopeF, p / 16384. + .5).rg, texture2D(tSlope, uv).rg, inn);
  s1.r = max(s1.r, (1. - im) * smoothstep(.56, .72, g3.b * .5 + g2.r * .5));                                              // bare rock beyond the map too
  float rip = s1.b, road = s2.r, slope = length(bs), hk = (1. - .7 * road) * (1. - .88 * rip); vec4 det = texture2D(tDet, p / 32.); vec2 ds = det.rg * rip + det.ba * hk;
  float cliff = smoothstep(1.20, 1.75, slope - s3.r * .45 + (g1.r - .5) * mix(.45, .9, s3.r) + (g1.g - .5) * mix(.30, .6, s3.r)), lee = smoothstep(.27, .42, slope) * smoothstep(.10, .32, s3.b) * (1. - s3.r); ds *= 1. - lee * .97;
  float rub = smoothstep(.15, .75, s3.r + (g1.r - .5) * .5) * (1. - road), dn = s3.b, dkm = s3.g;
  // dark basalt sand lies in sheets blown out along the wind; inside a sheet it is thick here and gone there
  float dk = smoothstep(.24, .60, dkm * .80 + (g1.g - .45) * .7 + (g2.b - .45) * .5) * (1. - road * .9); dk = mix(smoothstep(.50, .68, g3.g * .6 + g2.b * .4), dk, im);
  float lie = smoothstep(.07, .44, clamp(ev.y - dot(bs, ev.xz), 0., 1.));                                                 // 1: looked down upon. Towards 0 one looks along the ground: hollows hide behind what is before them, and what lies flat runs together
  float soft = clamp(max(smoothstep(.22, .70, rip + (g1.g - .5) * .35), smoothstep(.15, .45, s3.b + (g1.g - .5) * .2)) + lee, 0., 1.), pr = 0., old = 0.;
  #ifdef DRIFT
    float dw = clamp(vDr.w, 0., 1.), dl = dw * (1. - soft); dk *= 1. - dl * .8; ds *= 1. - dw * .75;
  #endif
  // ---- which soil, before the relief of the soils themselves has its say
  float w[6]; w[0] = .46 + (g2.r - .5) * 1.0 + road * .9 - dk * .5; w[1] = .38 + (g2.g - .5) * 1.5 + (g1.r - .5) * .7 - dk * .7 - road * .55; w[2] = -9.; w[3] = dk * 1.15 + s1.g * .18 + (g1.g - .5) * .6 - .30 - road * .6; w[4] = .34 + s1.g * .36 + (g1.b - .5) * .9 - road * .7; w[5] = s1.r * (1. - rub) * 1.7 * (1. - im * smoothstep(.50, .85, slope)) - .22 - dk * .2 + (g1.g - .5) * .7 + (g2.b - .5) * .5;
  #ifdef DRIFT
    w[0] += dl * 1.3;
  #endif
  #ifdef RELIEF
    // what was pressed in: read once along the line of sight, then its slopes
    vec2 mu = vMuv; { float gk = mix(1.3, 2.6, smoothstep(1.8, 5., dist)); mGx = dFdx(mu) * gk; mGy = dFdy(mu) * gk; } vec2 mfw = abs(mGx) + abs(mGy); { float pd = 1. - smoothstep(5., 10., dist); if (pd > .01) { vec2 o = ev.xz / max(ev.y, .22) * vMw.y * pd, E = vec2(dot(o, vMt.xy), dot(o, vMt.zw)); float h_ = 1., hh = 0., ph = 1., pp = 0.; for (int i = 0; i < 13; i++) { hh = mk(mu + E * (h_ - .6)).r; if (hh >= h_) break; ph = h_; pp = hh; h_ -= .08; } h_ = mix(ph, h_, clamp((ph - pp) / max(ph - pp + hh - h_, 1e-4), 0., 1.)); mu += E * (h_ - .6); } }
    float worn = mix(.66, .04, vMw.z) + smoothstep(.35, .75, g1.r * .5 + textureLod(tG, p * .31 + vMw.w, 1.).g * .5) * mix(.60, .34, vMw.z); // crumbled here, filled with dust there
    vec4 m0 = mk(mu); vec2 me = max(vec2(1. / 256., 1. / 512.), mfw * .5); vec2 md = vec2(mk(mu + vec2(me.x, 0.)).r - mk(mu - vec2(me.x, 0.)).r, mk(mu + vec2(0., me.y)).r - mk(mu - vec2(0., me.y)).r) / (2. * me);
    float md0 = vMw.y * (1. - worn * .8); vec2 ms = (md.x * vMt.xy + md.y * vMt.zw) * md0; ms *= .50 / max(.50, length(ms)) * (1. + .15 * min(length(ms), 2.)); pr = m0.g; old = 1. - vMw.z;
    ds *= 1. - pr * .85; w[0] += pr * 1.2; w[4] -= pr * 2.; w[5] -= pr * 2.; w[3] -= pr * 1.; w[1] -= pr * 1.; float sandy = smoothstep(.35, .85, soft); soft *= 1. - pr * .9 * (1. - sandy); rub *= 1. - pr; // on a dune it is still the sand of the dune
  #endif
  // ---- on a steep slope of rubble the picture would be drawn out downhill: there it is laid along the slope, in eight directions, each with its own way of reckoning, and where two meet the higher stone wins
  vec2 g9 = vec2(0.), g8 = vec2(0.); float b9 = 0.;
  #ifndef RELIEF
  if (rub > .2) { vec2 o9 = vec2(.0045, 0.), a9 = (texture2D(tSlope, uv + o9).rg + texture2D(tSlope, uv - o9).rg + texture2D(tSlope, uv + o9.yx).rg + texture2D(tSlope, uv - o9.yx).rg) * .25 * inn; float s9 = length(a9) + (g1.b - .5) * .25, u9 = atan(a9.y, a9.x) / .785398 + (g1.g - .5) * .5, i9 = floor(u9 + .5), f9 = u9 - i9, st9 = smoothstep(.42, .46, s9);
    vec2 na = vec2(cos(i9 * .785398), sin(i9 * .785398)), nb = (i9 + sign(f9 + 1e-5)) * .785398 * vec2(1.); nb = vec2(cos(nb.x), sin(nb.x)); float e9 = max(smoothstep(.40, .5, abs(f9)) * .5, 0.); if (s9 > .56) { g9 = na; g8 = nb; b9 = e9; } else if (s9 > .44) { g9 = na; b9 = .5 * (1. - smoothstep(.44, .56, s9)); } else if (s9 > .32) { g8 = na; b9 = .5 * smoothstep(.32, .44, s9); } g9 *= .40; g8 *= .40; }
  #endif
  // ---- follow the line of sight into the relief of the soil that rules here
  #ifndef RELIEF
  if (dist < 24. && soft < .9 && cliff < .5) {
    float a = -9., b = -9.; int j = 0; for (int i = 0; i < 6; i++) { if (w[i] > a) { b = a; a = w[i]; j = i; } else if (w[i] > b) b = w[i]; } if (rub > .55) j = 9;
    bool big = j == 9 || j == 5; if (big || dist < 9.) { float L = float(j), t = j == 9 ? T9 : TILE[j == 9 ? 0 : j], f; vec2 q = (j == 9 ? p + g9 * vWp.y : p) / t, s = spot(L, q, f); float k = abs(f - .5) * 2.; q += shift(s + vec2(step(.5, f), 0.));
    float D = (j == 9 ? .10 : j == 5 ? .085 : min(uLR[j].x * .55, .020)) * (big ? 1. - smoothstep(9., 24., dist) : 1. - smoothstep(4., 9., dist)) * smoothstep(.0, .5, k) * (j == 9 ? 1. - smoothstep(.0, .25, b9) : 1.) * (j == 9 ? smoothstep(.55, .8, rub) : smoothstep(.02, .22, a - b)) * (1. - soft) * (1. - cliff), H = D / t;
    vec2 gs = bs + ds; float en = ev.y - dot(gs, ev.xz);                                                               // how steeply the eye looks down on the slope it stands on
    if (D > .002 && en > .02) { vec2 sw = ev.xz / max(en, .16) * H, st = j == 9 ? sw + g9 * dot(bs, sw) : sw; float h0 = uLR[j].y, lod = max(log2(px / t * 1024.) - .5, 0.), n = floor(big ? mix(16., 6., smoothstep(.1, .7, en)) : mix(10., 5., smoothstep(.1, .7, en))), h = 1., hh = 0., ph = 1., pp = 0.; vec2 q0 = q + st * (1. - h0);
      for (float i = 0.; i < 17.; i++) { hh = textureLod(tLC, vec3(q0 - st * (1. - h), L), lod).a; if (hh >= h || i >= n) break; ph = h; pp = hh; h -= 1. / n; }
      for (int i = 0; i < 3; i++) { float m = (h + ph) * .5, v = textureLod(tLC, vec3(q0 - st * (1. - m), L), lod).a; if (v >= m) h = m; else ph = m; } p += sw * (h - h0) * t; } }
  }
  #endif
  lie = mix(lie, 1., clamp(soft * 1.3, 0., 1.)); { float m = mix(.5, .0, lie) * px, a = length(dx), b = length(dy); if (a < m) dx *= m / max(a, 1e-6); if (b < m) dy *= m / max(b, 1e-6); }
  // ---- the soils
  Ly S; S.c = vec3(0.); S.h = 0.; S.s = vec2(0.); S.z = 0.; S.a = 0.;
  if (soft < .995 && cliff < .995) {
    float mx = -9.; for (int i = 0; i < 6; i++) mx = max(mx, w[i]);
    Ly l[6]; float m2 = -9.; for (int i = 0; i < 6; i++) { if (w[i] < mx - .42) { w[i] = -9.; continue; } l[i] = lay(float(i), p, dx, dy, TILE[i]);
      if (i == 5 && px > .012) { Ly m = lay(5., mat2(.8, .6, -.6, .8) * p, mat2(.8, .6, -.6, .8) * dx, mat2(.8, .6, -.6, .8) * dy, 43.); float k = smoothstep(.012, .06, px) * .85; m.s *= .5; l[5] = mixL(l[5], m, k); } // from afar only the big cracks remain
      w[i] += l[i].h * .42; m2 = max(m2, w[i]); }
    float ws = 0.; for (int i = 0; i < 6; i++) { float k = max(w[i] - m2 + .13, 0.); if (w[i] < -5. || k <= 0.) continue; ws += k; S.c += l[i].c * k; S.h += l[i].h * k; S.s += l[i].s * k; S.z += l[i].z * k; S.a += l[i].a * k; }
    ws = 1. / max(ws, 1e-4); S.c *= ws; S.h *= ws; S.s *= ws; S.z *= ws; S.a *= ws;
    if (rub > .01) { float y9 = vWp.y + dot(bs, p - vWp.xz); Ly a = lay(9., p + g9 * y9, dx + g9 * dot(bs, dx), dy + g9 * dot(bs, dy), T9); if (b9 > .01) { Ly a2 = lay(9., p + g8 * y9, dx + g8 * dot(bs, dx), dy + g8 * dot(bs, dy), T9); a = mixL(a, a2, smoothstep(.42, .58, b9 + (a2.h - a.h) * .8)); } a.c *= .96;
      { float k = (1. - smoothstep(7., 18., dist)) * smoothstep(.16, .40, a.h); if (k > .01) { mat2 R = mat2(.6, .8, -.8, .6); Ly f = lay(8., R * p, R * dx, R * dy, .85); a.c *= mix(1., clamp(dot(f.c, LUM) / .085, .45, 1.7), k * .75); f.s = f.s * R; a.s += f.s * 1.3 * k; a.a *= mix(1., f.a, k * .6); } } /* the skin of the broken stone itself: the big picture is too coarse for a near eye */ S = mixL(S, a, smoothstep(.30, .62, rub + (a.h - .45) * .8)); }
  }
  // ---- wind-sorted sand: ripples of two sizes that fork, turn, die out and begin again
  if (soft > .005) {
    float v = textureLod(tG, p * .017 + .11, 3.).g + (textureLod(tG, p * .06, 3.).r - .5) * .25, mB = smoothstep(.46, .54, v), am = smoothstep(.26, .50, textureLod(tG, p * .029 + .53, 3.).r + (textureLod(tG, p * .11, 3.).b - .5) * .3) * smoothstep(.25, .75, rip) * (1. - lee); am = max(am, dn * .75 * (1. - lee));
    Ly r; if (mB < .99) { r = lay(6., p, dx, dy, 3.2); if (mB > .01) r = mixL(r, lay(7., p, dx, dy, 4.), mB); } else r = lay(7., p, dx, dy, 4.);
    vec3 plain = vec3(.238, .135, .079) * (.90 + .2 * r.h); r.c = mix(plain, r.c, .18 + .82 * am); r.s *= am; r.z *= am; r.a = mix(1., r.a, am);
    float tr = (1. - smoothstep(.004, .046, texture2D(tDH, p / 32.).r)) * smoothstep(.3, .7, rip) * (1. - lee); // the heavy dark grains stay behind in the troughs of the big ones
    float bas = dn * (.62 + .38 * smoothstep(.35, .6, g2.r)); vec3 sand = mix(vec3(.066, .052, .043), vec3(.150, .108, .080), smoothstep(.25, .85, r.h)); r.c = mix(r.c, sand, bas * .84); r.c = mix(r.c, DUST * .95, (1. - bas) * .16 + bas * smoothstep(.52, .78, g3.r * .5 + g1.r * .5) * .35);
    r.c = mix(r.c, DARK * .95, tr * mix(.62, .80, bas) * (.75 + .5 * (g1.b - .5)));
    if (lee > .01) { // grain flows down the slip face: tongues that start under the crest, run out and lie over one another
      vec2 dn_ = normalize(bs + vec2(1e-4)), ac = vec2(-dn_.y, dn_.x); float u = dot(p, vec2(-.5, .86)), h = vWp.y; vec2 a = vec2(u * .16 + (textureLod(tG, p * .02, 2.).r - .5) * .3, h * .055), b = vec2(u * .047 + .3, h * .021); float e0 = texture2D(tG, a).r, e1 = texture2D(tG, a + vec2(.012, 0.)).r, f0 = texture2D(tG, b).g, f1 = texture2D(tG, b + vec2(.006, 0.)).g;
      float run = smoothstep(.46, .54, f0 + (e0 - .5) * .35), rq = (f0 + (e0 - .5) * .35 - .50) / .025, rm = exp(-min(rq * rq, 40.)); r.s += ac * ((e1 - e0) * 2.2 + (f1 - f0) * 5.) * lee;
      { vec2 bw = (texture2D(tSlope, uv + vec2(.0016, 0.)).rg + texture2D(tSlope, uv - vec2(.0016, 0.)).rg + texture2D(tSlope, uv + vec2(0., .0016)).rg + texture2D(tSlope, uv - vec2(0., .0016)).rg) * .25;
        vec2 p0 = p - bw / max(dot(bw, bw), .06) * clamp(h - 3., -6., 6.); float ut = dot(p0, vec2(-.5, .86)), en_ = (e0 - .5) * .22 + (textureLod(tG, vec2(ut * .11, h * .5), 1.).g - .5) * .30; // straight down the face, wherever it turns
        for (int k = 0; k < 3; k++) { float fk = float(k), W = k == 0 ? 2.1 : k == 1 ? 1.15 : .60, U = ut / W + fk * 7.3 + .37, ci = floor(U), cx = fract(U) - .5; vec3 rn = fract(sin(vec3(12.9, 78.2, 37.7) * (ci + 3. + fk * 31.)) * 43758.5); cx += (rn.y - .5) * .34; float yb = h / (5.4 - 1.1 * fk) + rn.y * 3., cy = fract(yb); vec2 rk = fract(sin(vec2(41.3, 17.9) * (floor(yb) + ci * 1.7 + fk)) * 9631.7);
          float en2 = smoothstep(0., .14, cy), half_ = (.13 + .17 * rk.x) * mix(1.15, .40, cy) * sqrt(max(1. - (1. - en2) * (1. - en2), 0.)), ed = (half_ - abs(cx)) * W + en_ * min(W * .22, .2), on = step(.45, rk.y) * lee * (1. - smoothstep(.55, .95, cy)) * smoothstep(0., .05, cy), sh = smoothstep(-.05, .10, ed) * on;
          r.c *= 1. + .13 * sh; r.c *= 1. - .13 * on * smoothstep(-.26, -.03, ed) * (1. - smoothstep(-.03, .06, ed)); r.s += (ac * -sign(cx) * .16 * smoothstep(-.05, .04, ed) * (1. - smoothstep(.04, .22, ed)) - dn_ * .22 * (1. - en2) * smoothstep(-.03, .08, ed)) * on; } } r.c = mix(r.c, r.c * mix(vec3(.70, .69, .68), vec3(1.36, 1.28, 1.20), run), lee); r.c *= 1. - rm * .34 * lee; Ly g = lay(0., p, dx, dy, .7); r.c *= mix(1., dot(g.c, LUM) / .176, .5 * lee); r.s += g.s * .4 * lee; }
    #ifdef RELIEF
      r.s *= 1. - pr * .85 * sandy; // its ripples are pressed flat
    #endif
    S = mixL(S, r, soft);
  }
  vec3 c = S.c; vec2 ls = S.s * mix(1., .55, smoothstep(10., 70., dist)) * mix(.16, 1., lie); S.z *= mix(.16, 1., lie); S.a = mix(mix(.90, S.a, .25), S.a, lie); ds *= mix(.38, 1., lie);
  // ---- the grains themselves, for a kneeling eye
  float nk = (1. - smoothstep(1.6, 5.5, dist)) * (1. - cliff);
  if (nk > .01) { float t = .30; mat2 R = mat2(.8, .6, -.6, .8); vec2 q = R * p / t, qx = R * dx / t, qy = R * dy / t; float cl = smoothstep(.3, .7, textureLod(tG, p * .7, 1.).g); vec4 a = textureGrad(tLD, vec3(q, 10.), qx, qy); vec3 b = textureGrad(tLC, vec3(q, 10.), qx, qy).rgb; float k = nk * mix(.35, .95, cl) * (1. - .55 * smoothstep(.55, .85, S.h) * (1. - soft)); ls += unS(a.xy) * R * k * .85; c *= mix(vec3(1.), clamp(b / vec3(.146, .096, .069), .25, 2.2), k * .85); S.a *= mix(1., a.a, k * .6); }
  // ---- large tones: nothing outdoors is one colour
  { float t1 = (g1.r - .5) * .35 + (g2.r - .5) * .8 + (g3.r - .5) * .9; c *= 1. + t1 * .46; float du = smoothstep(.50, .80, g2.b * .55 + g3.b * .6 + (g1.r - .5) * .3) * (1. - dk) * (1. - lee) * (1. - dn * .7) * (1. - rub * .5); c = mix(c, DUST * (.88 + .24 * g1.r), du * .45); c = mix(c, DUST * (.80 + .3 * g1.r), road * .36);
    c = mix(c, mix(DARK * 1.7, vec3(dot(c, vec3(.33))) * vec3(1.10, .97, .88), .45), dk * smoothstep(12., 90., dist) * .72); }
  #ifdef DRIFT
    c = mix(c, mix(c, DUST * (.86 + .2 * g1.r) * clamp(dot(S.c, LUM) / .18, .7, 1.25), .35), dl); ls *= 1. - .25 * dw; bs += vDr.xy;
  #endif
  #ifdef RELIEF
    { float cr = (S.h - .5); vec3 fine = c * mix(1., clamp(.176 / max(dot(c, LUM), .03), .75, 1.5), .5 * (1. - sandy)); c = mix(c, fine * vec3(.86, .85, .84) * (1. + cr * .25), pr * mix(.72, .30, old)); c *= 1. + (m0.b - .5) * .25 * (1. - old); ls *= 1. - pr * .45; ls = ls * (1. + .8 * (1. - pr) * smoothstep(.1, .5, length(ms))) + ms; S.z *= 1. - pr * .7; }
  #endif
  c = mix(vec3(dot(c, LUM)), c, .87) * mix(vec3(1.20, .98, .80), vec3(1.01, .99, .97), smoothstep(.10, .45, (c.r - c.b) / max(c.r, .02))) * mix(.90, .70, dk * (1. - rub));
  #ifdef STONES
    St so; so.cov = 0.; so.n = vec3(0.); so.id = vec4(0.); so.r = so.up = 0.; float ssh = 0.; { float full = (1. - soft) * (1. - cliff) * (1. - road * .93) * im, e = min(length(dFdx(p)), length(dFdy(p))) * .6 + .0004, k = smoothstep(7., 12., dist) * (1. - smoothstep(48., 62., dist)), k2 = smoothstep(38., 54., dist) * (1. - smoothstep(170., 230., dist));
      if (full > .02 && k + k2 > .01) { vec2 d = normalize(ev.xz), sh = normalize(inverseTransformDirection(directionalLights[0].direction, viewMatrix).xz); float t = max((ev.y - dot(bs, ev.xz)) / length(ev.xz), .012), ts = max(tan(clamp(uSunEl, .06, 1.4)) - dot(bs, sh), .05), much = full * clamp(.10 + s1.g * .42 + dk * .30 + rub * .35 + (g1.b - .5) * .9 + (g2.r - .5) * .5, .03, .85), cell = k > k2 ? .17 : .62; much *= max(k, k2);
        stones(p, d, t, cell, much, e, so); if (so.cov > 0.) { so.n /= so.cov; so.id /= so.cov; so.r /= so.cov; so.up /= so.cov; } if (so.cov < .97 && dist < 130.) ssh = shade(p, sh, ts, cell, much, e * 1.5) * (1. - so.cov) * (1. - smoothstep(95., 130., dist)); } }
  #endif
  vec2 tot = bs + ds + ls; vec3 N = normalize(vec3(-tot.x, 1., -tot.y));
  // ---- hills: rock ribs and beds, dust on what is flat; the plain runs up to them in its own colours
  float out1 = 1. - im; if (out1 > .01) { float rk = smoothstep(.16, .62, slope + (g1.r - .5) * .16 + (g2.r - .5) * .30), y = vWp.y + (g2.g - .5) * 26. + (g3.r - .5) * 60.; float b = texture2D(tG, vec2(y * .0061, .31)).r * .55 + texture2D(tG, vec2(y * .023, .77)).r * .45; vec3 rc = mix(vec3(.082, .058, .045), vec3(.168, .103, .067), smoothstep(.36, .64, b)); c = mix(c, rc * (.75 + .5 * g1.g), out1 * rk * smoothstep(150., 700., dist) * .9); c = mix(c, c * mix(.80, 1.08, smoothstep(.35, .65, g3.r)), out1); }
  if (cliff > .01) { // earth walls too steep to be seen from above: soil and stones laid on from the side; bare rock where it is steepest
    vec3 Gn = normalize(vec3(-bs.x, 1., -bs.y)); vec2 ww = pow(max(abs(Gn.xz), vec2(1e-3)), vec2(4.)); ww /= ww.x + ww.y; vec3 X = dFdx(vWp), Y = dFdy(vWp); vec2 f = vec2(1., -1.); float bare = smoothstep(1.5, 1.9, slope + (g1.g - .5)), L = bare > .5 ? 2. : 4., t = bare > .5 ? 4. : 2.3; Ly a, b; a.c = b.c = vec3(0.); a.h = b.h = 0.; a.s = b.s = vec2(0.); a.z = b.z = 0.; a.a = b.a = 1.;
    if (ww.x > .03) a = lay(L, vWp.zy * f, X.zy * f, Y.zy * f, t); if (ww.y > .03) b = lay(L, vWp.xy * f, X.xy * f, Y.xy * f, t); Ly r = mixL(b, a, ww.x); r.c *= bare > .5 ? vec3(.80, .76, .72) : vec3(.72, .69, .67) * (.75 + .5 * g1.g);
    vec3 Nr = normalize(Gn + vec3(-b.s.x * ww.y, r.s.y, -a.s.x * ww.x) * .8); float ck = clamp(cliff * 1.5 - (1. - r.h) * .7 * (1. - cliff), 0., 1.); N = normalize(mix(N, Nr, ck)); c = mix(c, r.c, ck); S.a = mix(S.a, r.a, ck); S.z *= 1. - ck; }
  // ---- sand streamers: thin veils running down-wind just above the ground
  { vec2 wd = vec2(.86, -.5), sp = vec2(dot(p, wd), dot(p, vec2(.5, .86))); vec2 su = vec2(sp.x * .010 - uTime2 * .045, sp.y * .075 + sin(sp.x * .05 - uTime2 * .3) * .05); float v = texture2D(tG, su).r * texture2D(tG, su * vec2(1.9, 2.3) + .37 - vec2(uTime2 * .03, 0.)).r; float gst = smoothstep(.35, .7, texture2D(tG, p * .0022 - wd * uTime2 * .004).r); v = smoothstep(.24, .52, v) * uWind * gst * (1. - smoothstep(.14, .32, slope)) * smoothstep(3., 25., dist) * (1. - smoothstep(180., 600., dist)); c = mix(c, vec3(.36, .23, .145), v * .34); N = normalize(mix(N, vec3(0., 1., 0.), v * .4)); }
  // ---- light. Shadows of the big ripples and hummocks, then of every stone, measured against the slope they stand on. With a low sun half-shadows are wide and the bright air fills them
  vec3 sw = inverseTransformDirection(directionalLights[0].direction, viewMatrix); vec2 sd = normalize(sw.xz + vec2(1e-5, 0.)); float te = tan(clamp(uSunEl, .0, 1.4)), eve = 1. - smoothstep(.09, .29, te), rise = dot(bs, sd) * (1. - cliff), w1 = mix(.045, .22, smoothstep(3., 60., dist)) * (1. + eve); vec2 hz = texture2D(tDH, p / 32.).ba * mix(1., .42, eve);
  float k1 = smoothstep(-.045 - .05 * eve, .045 + .03 * eve, te - rise - (hz.r * rip + hz.g * hk) * (1. - lee)), sz = S.z * mix(.85, .50, eve), k2 = smoothstep(-w1, w1, te - rise * .8 - dot(ds, sd) * mix(.5, .25, eve) - sz), sunK = k1 * mix(mix(k2, smoothstep(-.02 - .12 * eve, .5 - .2 * eve, te - rise * .8 - sz * .6), smoothstep(6., 45., dist) * .75), .56, cliff);
  #ifdef RELIEF
    { vec2 d = vec2(dot(sd, vMt.xy), dot(sd, vMt.zw)); float bl = -1.; for (int i = 1; i < 9; i++) { float q = float(i) * float(i) * .0016 + .004; bl = max(bl, (mk(mu + d * q).r - m0.r) * md0 - te * q); } float sf = .004 + px * 1.6; sunK *= 1. - smoothstep(-.001 - sf * .5, sf, bl) * .90; S.a *= mix(1., clamp(1. - (.6 - m0.r) * 1.1, .35, 1.), pr * (1. - worn * .6)); }
    diffuseColor.a = m0.a * (1. - smoothstep(60., 170., dist) * .7) * mix(1., 1. - smoothstep(.35, .95, worn) * .8, old);
  #endif
  #ifdef DRIFT
    S.a *= 1. - .55 * clamp(vDr.z, 0., 1.); // little sky under the edge of a stone
  #endif
  sunK = mix(sunK, mix(.80, 1.10, sunK), eve * (1. - cliff)); // the low sun is a wide dim patch in the dust, not a spot
  N = normalize(mix(N, normalize(vec3(-bs.x, 1., -bs.y)), eve * .40) + sw * eve * .16 * (1. - cliff)); // and lights round the grains
  #ifdef STONES
    if (so.cov > 0.) { vec3 sn = normalize(vec3(so.n.x - bs.x * so.n.y, so.n.y, so.n.z - bs.y * so.n.y)); vec3 sc = mix(vec3(.105, .080, .064), vec3(.190, .125, .085), so.id.z) * (.55 + .55 * so.id.w); sc = mix(sc, DUST * (.58 + .26 * so.id.z), clamp(smoothstep(.35, .95, sn.y) * .75 + .20 + .35 * (1. - smoothstep(0., .5 * so.r, so.up)), 0., .92)); N = normalize(mix(N, sn, so.cov)); c = mix(c, sc, so.cov); S.a = mix(S.a, .55 + .45 * smoothstep(0., .8 * so.r, so.up), so.cov); sunK = mix(sunK, k1, so.cov); }
    sunK *= 1. - ssh * .86; S.a *= 1. - ssh * .25;
  #endif
  gAO = (1. + .30 * eve) * s2.g * mix(1., S.a, .85) * mix(1., .72 + .28 * k1, .6); diffuseColor.rgb = clamp(c, 0., .9); roughnessFactor = .97; metalnessFactor = 0.;
  normal = normalize((viewMatrix * vec4(N, 0.)).xyz); vec3 Nb = normalize(vec3(-bs.x, 1., -bs.y));
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1
    gSunVis = smoothstep(-.055, .050, uSunEl - s2.b * .8 * step(.004, s2.b)) * sunK * regolith(dot(Nb, sw), dot(Nb, ev), dot(ev, sw)) * smoothstep(-.03, .07, dot(Nb, sw)); // a slope turned from the sun gets none, however rough it is
  #endif
}`;
// dry dust has no sheen, not even against the light
export const MATTE = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor *= .35; material.specularF90 = .10;'); };
