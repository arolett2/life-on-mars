// The country round Port Meridian as seen from the air: cape, coast, lagoon, marsh, fields, roads and towns, out to about 120 km. Drawn inside the live sky dome (atmosphere.js,
// option `region`), so haze, light and curvature are the sky's own at every height. Kilometres, x east, y south, origin at the world origin of the spaceport set.
// The set itself (sets/earth_ext) covers x -1.5..0.38, z -0.52..0.62. There, and for a kilometre or two beyond its western edge, this land uses the set's own painted map and coastline
// (tMac, tMask, tShore), mirrored at the edge, so ponds, beach and colours run on without a line; then it goes over into the drawn country, in patches.
export const REGION = `
uniform vec2 uAt; uniform float uReg, uSet; uniform vec3 uRegL; uniform sampler2D tMac, tMask, tShore;
float rgN(vec2 p, float px){ return textureLod(tN2, p, max(0., log2(512. * px + 1e-6))).r; } float rgG(vec2 p, float px){ return textureLod(tN2, p, max(0., log2(512. * px + 1e-6))).g; }
// signed distance to the water's edge, roughly in km, positive on land. px: size of a pixel on the ground, km
float regNear(vec2 q, float px){ return uSet * smoothstep(-3.3, -2.1, q.x + (rgN(q * .43 + .15, px * .43) - .5) * 1.5 + (rgN(q * 2.1 + .6, px * 2.1) - .5) * .5); }
vec2 regUv(vec2 q, float px){ float w = max(-q.x - 1.5, 0.); q.y += (rgN(q * .19 + .77, px * .19) - .5) * .5 * smoothstep(.1, 1.2, w); float x = q.x < -1.5 ? -3. - q.x : q.x; return vec2((x + 1.5) / 1.88, (.62 - q.y) / 1.14); }
float regCoast(vec2 q, float px){ float w = max(-q.x - 1.5, 0.), far = smoothstep(.1, 3., w);
  float zn = -.377 - .62 * w * w / (w + 2.2) - .035 * w * w, zs = .584 + .55 * w * w / (w + 2.6) + .045 * w * w; float d = min(min(q.y - zn, zs - q.y), .271 - q.x);
  float n = (rgN(q * .021 + .13, px * .021) - .5) * 5. * smoothstep(3., 14., w) + (rgN(q * .083 + .31, px * .083) - .5) * 2.0 * smoothstep(1., 6., w) + (rgN(q * .37 + .7, px * .37) - .5) * .42 + (rgN(q * 1.7 + .2, px * 1.7) - .5) * .09; d += n * far;
  if (uSet > 0. && w < 2.) { vec2 u = regUv(q, px), o = max(abs(u - .5) - .497, 0.) * vec2(1.88, 1.14); d = mix(textureLod(tShore, clamp(u, .003, .997), 0.).r - length(o), d, smoothstep(.1, 1.6, w)); } return d; }
// the lagoon behind the outer coast, and the creeks that feed it
float regWater(vec2 q, float px){ float c = q.x + 4.6 + .16 * q.y + (rgN(vec2(q.y * .045, .37), px * .045) - .5) * 2.6 + (rgN(q * .11 + .5, px * .11) - .5) * 1.1; float d = .55 + .5 * rgN(q * .05 + .8, px * .05) - abs(c);
  float cr = abs(rgN(q * .052 + .23, px * .052) - .5) * 14.; float k = .10 - cr - max(0., -q.x - 26.) * .02; float pool = (rgN(q * .9 + .4, px * .9) * .6 + rgN(q * .23 + .1, px * .23) * .4 - .60) * 1.4 * smoothstep(-13., -6., q.x) * smoothstep(-1.4, -1.9, q.x); return max(max(d, k * smoothstep(-6., -9., q.x)), pool); }
// radiance and cover
vec4 regionLand(vec2 q, float px, vec3 light, vec3 sea){ if (uReg <= 0. || q.x > 6. || q.x < -140.) return vec4(sea, 0.);
  float c = regCoast(q, px), nk = regNear(q, px), w = regWater(q, px); vec2 nu = vec2(0.); vec3 nm = vec3(0.); if (nk > 0.) { nu = regUv(q, px); nm = textureLod(tMask, nu, max(0., log2(545. * px + 1e-6))).rgb; w = max(w - nk * 3., (smoothstep(.2, .8, nm.r) - .5) * .03 - (1. - nk) * .05); }
  float land = min(c, -w), aa = max(px * .8, .004), m = smoothstep(-aa, aa, land);
  // shallows: sand under clear water, and the lines of surf
  float shal = exp(min(land, 0.) / .16) * (1. - m) * mix(1., .12, smoothstep(-.02, .04, c)); /* only the sea has clear water, lagoon and ponds are brown */ vec3 alb = vec3(.030, .105, .100) * shal; float surf = 0.; if (c < .02 && c > -.09) { float wob = (rgN(q * 2.3 + vec2(0., uTime * .0006), px * 2.3) - .5) * .05, sl = rgG(q * 3.1 + .2, px * 3.1); surf = smoothstep(-.030, -.012, c + wob * .4) * (.45 + .55 * sl) + .75 * smoothstep(.013, .0, abs(c + .046 + wob)) * smoothstep(.42, .62, sl); } alb += vec3(.17) * clamp(.06 / max(px, .001), .15, 1.) * surf * (1. - m) * clamp(.05 / px, 0., 1.);
  if (m > 0.) { float n1 = rgN(q * .31 + .9, px * .31), n2 = rgG(q * 1.9 + .3, px * 1.9), n3 = rgN(q * 7.3, px * 7.3), n4 = rgG(q * .07 + .6, px * .07);
    vec3 g = mix(vec3(.062, .066, .018), vec3(.140, .118, .042), smoothstep(.36, .66, n1 * .55 + n3 * .3 + n2 * .15)); g = mix(g, vec3(.034, .041, .014), smoothstep(.52, .62, n2 * .6 + n4 * .4) * .8); // scrub and woods
    // farms on the mainland: squares of a few hundred metres, each its own colour
    vec2 f = q * mat2(.97, .24, -.24, .97) / vec2(.42, .33), id = floor(f), e = abs(fract(f) - .5); float h = h21(id + 3.1), farm = smoothstep(-6.5, -8.5, q.x) * smoothstep(.40, .50, n4 + (h - .5) * .16); vec3 fc = h < .3 ? vec3(.17, .135, .055) : h < .55 ? vec3(.085, .100, .028) : h < .8 ? vec3(.20, .155, .080) : vec3(.050, .062, .020); fc *= .85 + .3 * n3; fc = mix(fc, vec3(.03, .035, .016), smoothstep(.5 - .03 - px * 2., .5, max(e.x, e.y)) * clamp(.05 / px, 0., 1.)); g = mix(g, fc, farm * clamp(.9 / (px + .3), 0., 1.) * (1. - .85 * smoothstep(9., 22., uAlt)));
    // towns: streets and roofs
    vec2 tq = q - vec2(-8.6, 3.4); float tw = smoothstep(.62, .40, length(tq * vec2(.30, .16)) + (rgN(q * .6, px * .6) - .5) * .7); tq = q - vec2(-15., -9.); tw = max(tw, smoothstep(.62, .42, length(tq * .19) + (rgN(q * .5 + .2, px * .5) - .5) * .8)); tq = q - vec2(-2.7, 1.15); tw = max(tw, smoothstep(.6, .42, length(tq * vec2(1.4, 2.)) + (rgN(q * .8, px * .8) - .5) * .4));
    if (tw > 0.) { vec2 b = q / .085, bi = floor(b), be = abs(fract(b) - .5); float bh = h21(bi + 9.7), lod = clamp(.05 / px, 0., 1.); vec3 roof = mix(vec3(.13, .125, .115), bh < .35 ? vec3(.26, .24, .21) : bh < .6 ? vec3(.17, .085, .055) : bh < .75 ? vec3(.05, .07, .028) : vec3(.10, .10, .10), lod); roof = mix(roof, vec3(.085, .083, .08), smoothstep(.40, .44, max(be.x, be.y)) * lod); g = mix(g, roof, tw * .8); }
    // roads: the one from the gate, over the lagoon, and two along the coast
    float rx = q.y - .19 - .5 * sin(max(-q.x - 1.4, 0.) * .23) , rw = .006; float rd = q.x < -1.3 ? abs(rx) : 1.; rd = min(rd, abs(q.x + 8.9 + .55 * sin(q.y * .21))); rd = min(rd, abs(q.x + 19.5 + 1.4 * sin(q.y * .09 + 1.))); float road = clamp(rw / max(px, rw), 0., 1.) * (1. - smoothstep(max(rw, px * .7), max(rw, px * .7) * 1.6, rd)); 
    // the beach, and wet sand
    float sand = (1. - smoothstep(.035, .085, c + (n3 - .5) * .05)) * smoothstep(-.02, .01, c); g = mix(g, vec3(.325, .268, .200) * (.8 + .4 * n3), sand); if (nk > 0.) { vec3 mc = textureLod(tMac, nu, max(0., log2(1089. * px + 1e-6))).rgb * vec3(.56, .55, .70) * (.80 + .4 * n2); g = mix(g, mc, nk); }
    g = mix(g, vec3(.075, .070, .040), smoothstep(.10, .0, -w) * step(w, 0.) * .55 * smoothstep(-1.6, -3., q.x)); g = mix(g, vec3(.11, .105, .10), road * .85); alb = mix(alb, g, m); }
  // the causeway over the lagoon
  float cw = q.x < -1.3 && q.x > -9. ? 1. - smoothstep(max(.007, px * .7), max(.007, px * .7) * 1.6, abs(q.y - .19 - .5 * sin(max(-q.x - 1.4, 0.) * .23))) : 0.; float cwk = cw * (1. - m) * clamp(.007 / max(px, .007), 0., 1.) * step(-.2, c); alb = mix(alb, vec3(.13, .12, .11), cwk);
  float cover = max(m, cwk); return vec4(mix(sea + alb * light, alb * light, cover), 1.); }
`;
