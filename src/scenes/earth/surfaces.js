// Cast concrete and glazed tile drawn from how they are made: formwork boards, pours, tie holes, weeps under them, dirt where hands and water reach.
// Everything is in world metres, so scale is true on every wall. Switched on by `k=` in the Blender material name:
//   k=1 board-marked, 12 cm boards, 2.4 m lifts   k=4 plain cast (beams)   k=2 smooth plywood forms 2.4 x 1.2 m with four tie cones   k=3 stacked glazed tile, celadon, 10 x 20 cm   k=5 white 7.5 cm wall tile   k=6 heavy launch-mount concrete
import * as THREE from 'three';
import { cloneMaterial } from '../../core/shading.js';
export const MARK = 'diffuseColor.rgb = clamp(alb, 0.0, .95);'; // last line of the library surface shader before the values are used

// library material + extra surface code; keeps every uniform and hook of the original
export function patched(base, id, pars, uniforms, code) {
  const m = cloneMaterial(base), prev = m.onBeforeCompile; m.name = base.name + ' ' + id;
  m.onBeforeCompile = function (s, r) { prev.call(this, s, r); Object.assign(s.uniforms, uniforms); if (!s.fragmentShader.includes(MARK)) { console.warn('earth: surface shader changed, no detail on ' + id); return; } s.fragmentShader = s.fragmentShader.replace('float lomAO = 1.0;', 'float lomAO = 1.0;\nfloat hash12(vec2 p);\n' + pars).replace(MARK, code + '\n' + MARK); };
  m.customProgramCacheKey = () => 'earth-' + id; m.defines = { ...m.defines, ['EARTH_' + id.toUpperCase()]: '' }; return m;
}

const PARS = `
float eLine(float d, float w, float px) { return (1. - smoothstep(w, w + px + .0015, d)) * clamp(w * 2.5 / max(px, 1e-4), 0., 1.); } // distance to a joint of half width w, fading instead of shimmering
float eRim(float d, float w) { return clamp(1. - d / w, 0., 1.); }`;
const HEAD = `vec2 P = wq; vec2 fw = fwidth(P); float px = max(max(fw.x, fw.y), 2e-4), near = 1. - smoothstep(.004, .02, px); vec2 sl = vec2(0.);
    float side = aw.y > .62 ? 3. : (aw.x > aw.z ? floor(vLwp.x * .5 + .3) : floor(vLwp.z * .5 + .3) + 40.);
    float grit = clamp(dot(S.c, vec3(.333)) / .212, .5, 1.6), nA = texture2D(tG, P * .37 + side * .13).r, nB = texture2D(tG, P * .061 + side * .29).r, nC = texture2D(tG, P * 1.9).r;`;
const TAIL = `vec3 aU = aw.y > .62 ? vec3(1., 0., 0.) : (aw.x > aw.z ? vec3(0., 0., 1.) : vec3(1., 0., 0.)), aV = aw.y > .62 ? vec3(0., 0., 1.) : vec3(0., 1., 0.);
    nrm = normalize(nrm - (viewMatrix * vec4(aU, 0.)).xyz * sl.x - (viewMatrix * vec4(aV, 0.)).xyz * sl.y); me = 0.;`;
// tie cone: recess with a lit lower lip, sometimes a rust weep below it. q = offset from the hole centre, h = hash of the hole
const TIE = (r) => `{ float d = length(q), hole = 1. - smoothstep(${r}, ${r} + px, d); hole *= clamp(${r} * 3. / px, 0., 1.); alb *= 1. - .62 * hole; ao *= 1. - .5 * hole; sl += near * hole * q / ${r} * .5;
      float weep = step(.72, h) * eRim(abs(q.x + (nC - .5) * .008), .012 + .02 * h) * smoothstep(.0, -.03, q.y) * smoothstep(-.75 * h, -.05, q.y) * wall; alb = mix(alb, alb * vec3(.62, .47, .34), weep * .55); }`;
// water that got in at the roof edge or a pour joint and ran down; `top` metres above, only on some stretches
const RUN = `float runs(vec2 p, float top, float s) { float w = texture2D(tG, vec2(p.x * .83 + s, p.y * .021 + s * .7)).g, w2 = texture2D(tG, vec2(p.x * 3.1 + s, p.y * .05)).g; return smoothstep(.34, .72, w * .7 + w2 * .45) * exp(-max(top - p.y, 0.) * (.45 + 1.6 * w2)); }`;
const FOOT = `{ float up = P.y, ft = smoothstep(.55, .0, up) * wall; alb *= 1. - ft * (.18 + .38 * nA); alb = mix(alb, alb * vec3(.80, .74, .66), ft * .6); float scuff = smoothstep(.62, .78, texture2D(tG, vec2(P.x * .9, P.y * 5.)).b) * smoothstep(1.1, .5, up) * wall; alb *= 1. - .22 * scuff; }`;

// The patterns above were each right and together too much: every slab, board and stain at full strength on every wall. Pull all of it halfway to the mean tone of the cast, bumps with it; dirt at the foot comes after and stays.
const QUIET = (mean, k = .42, bump = .5) => `{ vec3 mn = vec3(${mean}); alb = mn * pow(max(alb, vec3(.004)) / mn, vec3(${k})); sl *= ${bump}; }`;
const CODE = {
  1: `{ ${HEAD}
    const float BW = .12, LH = 2.4; float lift = floor(P.y / LH), fy = P.y - lift * LH, pan = floor(P.x / 1.2 + .25), bi = floor(P.x / BW), fx = (P.x / BW - bi) * BW, h = hash12(vec2(bi * 1.3 + side * 7., lift)), hp = hash12(vec2(pan + side * 11., lift * 3. + 5.)), hn = hash12(vec2(bi + 1. + side * 5., lift + 2.));
    float grain = texture2D(tG, vec2(P.x * 5.3 + h * 9., P.y * .16 + h * 5.)).r, fine = texture2D(tG, vec2(P.x * 17. + h * 3., P.y * .7 + h)).r;
    float butt = h * 1.7 + .35, k1 = min(fx, BW - fx), side1 = fx < BW * .5 ? -1. : 1.;                     // boards are not one length: a butt joint somewhere in most of them
    alb = vec3(.300, .300, .296) * mix(1., grit, .75) * (.70 + .52 * hp) * (.93 + .15 * h) * (.88 + .24 * grain) * (.86 + .28 * nB); alb = mix(alb, alb * vec3(1.05, 1., .91), hash12(vec2(pan, lift + side)) * .7);
    float jb = eLine(k1, .0011, px) * (.35 + .65 * hn), bj = eLine(abs(fy - butt), .0012, px) * step(.35, h), fin = eLine(k1, .0022, px) * step(.86, hn);
    alb *= 1. - .42 * jb - .35 * bj; alb *= 1. + .30 * fin; sl.x += near * eRim(k1, .004) * side1 * (.55 * (hn - .35)); sl.x += near * (fine - .5) * .22; ao *= 1. - .25 * jb;
    float dj = min(fy, LH - fy), pj = eLine(dj, .009, px); alb *= 1. - .66 * pj; ao *= 1. - .5 * pj; sl.y += near * eRim(abs(dj - .009), .005) * (fy < LH * .5 ? 1. : -1.) * .5;   // pour joint: a 2 cm batten was left in the form
    float lait = smoothstep(.16, .0, fy - .01) * (.4 + nA) * step(.02, fy); alb = mix(alb, alb * 1.22 + .02, lait * .45);
    vec2 q = vec2(abs(P.x - (pan + .25) * 1.2) - .30, min(abs(fy - .42), abs(fy - 1.98)) * (abs(fy - .42) < abs(fy - 1.98) ? sign(fy - .42) : sign(fy - 1.98))); h = hash12(vec2(pan * 2. + step(.0, P.x - (pan + .25) * 1.2), lift * 2. + step(1.2, fy)) + side); ${TIE('.0135')}
    float r = runs(P, (lift + 1.) * LH, side * .31 + lift * .17) * step(.62, hash12(vec2(pan * .5 + lift, side + 3.))) + runs(P, 11.6, side * .7) * .9; r *= wall; alb = mix(alb, alb * vec3(.60, .57, .53), clamp(r, 0., 1.) * .75); ro = mix(.86, .7, r * .5);
    float hc = smoothstep(.74, .80, nC * .5 + texture2D(tG, P * .9 + 3.).r * .5); alb *= 1. - .35 * hc * near; ${QUIET('.300, .300, .295')} ${FOOT} ${TAIL} }`,
  2: `{ ${HEAD}
    const float PW = 2.4, PH = 1.2; vec2 id = floor(P / vec2(PW, PH)), f = P - id * vec2(PW, PH); float hp = hash12(id * 1.7 + side * 9.), h2 = hash12(id + side * 3. + 31.);
    alb = vec3(.355, .357, .356) * mix(1., grit, .45) * (.76 + .40 * hp) * (.86 + .28 * nB) * (.93 + .14 * nA); alb = mix(alb, alb * vec3(1.04, 1., .93), h2 * .8);
    float ply = texture2D(tG, vec2(P.x * .5 + h2 * 4., P.y * 6. + hp * 3.)).r; alb *= .96 + .08 * ply; float cloudy = smoothstep(.45, .75, texture2D(tG, P * .23 + hp * 5.).r); alb *= 1. - .16 * cloudy * step(.45, h2);
    vec2 e = min(f, vec2(PW, PH) - f); float ed = min(e.x, e.y), j = eLine(ed, .004, px); alb *= 1. - .58 * j; ao *= 1. - .4 * j; vec2 sg = vec2(f.x < PW * .5 ? -1. : 1., f.y < PH * .5 ? -1. : 1.); sl += near * vec2(e.x < e.y ? sg.x : 0., e.x < e.y ? 0. : sg.y) * eRim(abs(ed - .004), .005) * .45; sl += near * (vec2(h2, hp) - .5) * .02;
    alb *= 1. + .10 * smoothstep(.05, .012, ed) - .0; vec2 c = abs(f - vec2(PW, PH) * .5) - vec2(.60, .30), q = c * sign(f - vec2(PW, PH) * .5); q.x = c.x; q.y = c.y * (f.y > PH * .5 ? 1. : -1.); float h = hash12(id * 2. + step(vec2(PW, PH) * .5, f) + side); ${TIE('.016')}
    float blow = smoothstep(.70, .76, texture2D(tG, P * 2.7 + 3.).r) * smoothstep(.4, .7, nA); alb *= 1. - .4 * blow * near; ro = .62 + .16 * (nA - .5) + .1 * hp;
    float r = runs(P, 11.7, side * .37) * 1.1 + runs(P, (id.y + 1.) * PH, h2) * step(.86, hash12(id + 77.)) * .8; r *= wall; alb = mix(alb, alb * vec3(.63, .60, .56), clamp(r, 0., 1.) * .7); ro = mix(ro, .5, r * .5); ${QUIET('.345, .347, .345')} ${FOOT} ${TAIL} }`,
  3: `{ ${HEAD}
    const vec2 T = vec2(.10, .20); vec2 id = floor(P / T), f = P - id * T, e = min(f, T - f); float h = hash12(id + side * 5.), h2 = hash12(id * 1.9 + 7.), ed = min(e.x, e.y), gr = eLine(ed, .0016, px);
    alb = mix(vec3(.205, .285, .270), vec3(.270, .345, .320), h) * (.88 + .24 * nA); alb = mix(alb, vec3(.33, .37, .33), step(.985, h2)); float pool = smoothstep(.02, .0, ed); alb *= 1. - .22 * pool; float craze = smoothstep(.60, .66, nC) * near; alb *= 1. - .06 * craze;
    vec2 sg = vec2(f.x < T.x * .5 ? -1. : 1., f.y < T.y * .5 ? -1. : 1.); sl = near * (vec2(h, h2) - .5) * .045 + near * vec2(eRim(e.x, .006) * sg.x, eRim(e.y, .006) * sg.y) * .5; nrm = normalize(mix(nrm, Ng, .92));
    ro = .13 + .10 * h2 + .16 * smoothstep(.5, .7, nA); float dirt = .5 + .5 * smoothstep(.9, .0, P.y); alb = mix(alb, vec3(.21, .20, .185) * (.55 + .5 * nA) * (1.1 - .5 * dirt), gr); ro = mix(ro, .9, gr); ao *= 1. - .3 * gr; ${QUIET('.24, .31, .29', .7, .8)} ${FOOT} ${TAIL} }`,
  4: `{ ${HEAD}
    float bay = floor(P.x / 3. + .5) + floor(P.y / 3. + .5) * 7., h = hash12(vec2(bay, side)), grain = texture2D(tG, P.yx * vec2(.23, .23) + h).r;
    alb = vec3(.355, .357, .354) * mix(1., grit, .5) * (.88 + .20 * h) * (.92 + .16 * nA) * (.94 + .12 * grain); float blow = smoothstep(.70, .76, texture2D(tG, P * 2.7 + 3.).r) * smoothstep(.4, .7, nA); alb *= 1. - .35 * blow * near; ro = .78; ${QUIET('.35, .352, .35')} ${TAIL} }`,
  5: `{ ${HEAD}
    const vec2 T = vec2(.075); vec2 id = floor(P / T), f = P - id * T, e = min(f, T - f); float h = hash12(id + side * 5.), h2 = hash12(id * 1.9 + 7.), ed = min(e.x, e.y), gr = eLine(ed, .0014, px);
    alb = vec3(.62, .635, .625) * (.93 + .10 * h) * (.92 + .16 * nA); alb = mix(alb, vec3(.50, .52, .50), step(.988, h2)); alb = mix(alb, alb * vec3(.95, .92, .84), smoothstep(.5, .75, nB) * .6);
    vec2 sg = vec2(f.x < T.x * .5 ? -1. : 1., f.y < T.y * .5 ? -1. : 1.); sl = near * (vec2(h, h2) - .5) * .035 + near * vec2(eRim(e.x, .005) * sg.x, eRim(e.y, .005) * sg.y) * .45; nrm = normalize(mix(nrm, Ng, .95));
    ro = .12 + .08 * h2 + .15 * smoothstep(.5, .7, nA); float low = smoothstep(1.2, .0, P.y); alb = mix(alb, vec3(.36, .355, .335) * (.7 + .4 * nA) * (1. - .45 * low), gr); ro = mix(ro, .85, gr); ao *= 1. - .25 * gr; float r = runs(P, 2.95, side) * .5; alb = mix(alb, alb * vec3(.80, .74, .62), r * wall * .5); ${QUIET('.59, .60, .59', .7, .8)} ${FOOT} ${TAIL} }`,
  6: `{ ${HEAD}
    const float PW = 1.8, PH = 1.2; vec2 id = floor(P / vec2(PW, PH)), f = P - id * vec2(PW, PH); float hp = hash12(id * 1.7 + side * 9.), h2 = hash12(id + side * 3. + 31.);
    alb = vec3(.33, .325, .315) * mix(1., grit, .8) * (.72 + .46 * hp) * (.80 + .40 * nB) * (.9 + .2 * nA); alb = mix(alb, alb * vec3(1.07, 1., .88), h2);
    vec2 e = min(f, vec2(PW, PH) - f); float ed = min(e.x, e.y), j = eLine(ed, .008, px), big = eLine(min(fract(P.y / 2.4), 1. - fract(P.y / 2.4)) * 2.4, .014, px); alb *= 1. - .6 * max(j, big); vec2 sg = vec2(f.x < PW * .5 ? -1. : 1., f.y < PH * .5 ? -1. : 1.); sl += near * vec2(e.x < e.y ? sg.x : 0., e.x < e.y ? 0. : sg.y) * eRim(ed, .014) * .5;
    vec2 c = abs(f - vec2(PW, PH) * .5) - vec2(.45, .30), q = vec2(c.x, c.y * (f.y > PH * .5 ? 1. : -1.)); float h = hash12(id * 2. + step(vec2(PW, PH) * .5, f) + side); ${TIE('.022')}
    float spall = smoothstep(.66, .70, nA * .6 + nC * .4) * step(.55, h2); alb = mix(alb, vec3(.27, .24, .205) * (.7 + .6 * nC), spall * .7); sl += near * spall * (vec2(nC, nA) - .5) * .8;
    float r = clamp(runs(P, 7.2, side * .37) * 1.5 + runs(P, (id.y + 1.) * PH, h2) * step(.7, hash12(id + 77.)), 0., 1.) * wall; alb = mix(alb, alb * vec3(.48, .42, .36), r * .85); float lime = runs(P + vec2(3.3, 0.), 7.2, side * .11 + .5) * wall; alb = mix(alb, vec3(.46, .455, .44), smoothstep(.55, .9, lime) * .55);
    float d = length(vLwp.xz - vec2(0., -190.)), burn = smoothstep(8.6, 5.2, abs(vLwp.x) + (nB - .5) * 3.) * smoothstep(-1., 5., P.y + nA * 2.); alb = mix(alb, vec3(.045, .040, .036) * (.6 + .9 * nA), burn * .86); ro = mix(.88, .95, burn); ${QUIET('.30, .295, .285', .55, .6)} ${FOOT} ${TAIL} }`,
};
const cache = new Map();
export function cast(m) { // library material in, material with the pattern its name asks for out
  const k = /[~,]k=(\d)/.exec(m.name || '')?.[1]; if (!k || !CODE[k]) return m; const id = m.uuid + k; if (!cache.has(id)) cache.set(id, patched(m, 'cast' + k, PARS + '\n' + RUN, {}, CODE[k])); return cache.get(id);
}
export function castUnder(root) { root.traverse((o) => { if (o.isMesh && o.material?.name) o.material = cast(o.material); }); }
// Opposite the low sun the sky table ends in a crimson line at the horizon. Real air is a dull rose grey there. The open sea does the same for its reflection, see hush() in lib/space/water.js
export function softHorizon(root) { const mark = 'L *= mix(vec3(1.), vec3(.74, .97, 1.10)'; root.traverse((o) => { const m = o.material; if (!m?.fragmentShader?.includes(mark)) return; m.fragmentShader = m.fragmentShader.replace(mark, '{ float l = dot(L, vec3(.2126, .7152, .0722)); L = mix(L, l * vec3(1.10, .97, 1.06) * 1.2, smoothstep(.65, -.25, c) * exp(-max(d.y, 0.) * 16.) * smoothstep(12., 2., uAlt) * .8); }\n  ' + mark).replace('L = L * cl.a + cl.rgb;', 'if (gr) { float l = dot(L, vec3(.2126, .7152, .0722)); L = mix(L, l * vec3(1.02, .98, 1.08), smoothstep(.65, -.25, c) * smoothstep(12., 2., uAlt) * .85); }\n  L = L * cl.a + cl.rgb;'); m.needsUpdate = true; }); }
const PANEL = `if (vLwp.y > 77. && vLwp.y < 84.5 && vLwp.x > -17. && vLwp.x < -1. && aw.y < .5 && min(alb.r, min(alb.g, alb.b)) > .34) { float u = aw.x > aw.z ? vLwp.z : vLwp.x, f = abs(fract(u / 1.24) - .5) * 1.24, w = max(fwidth(u), 1e-4), se = (1. - smoothstep(.0025, .0035 + w, f)) * clamp(.006 / w, 0., 1.); vec2 rv = vec2(abs(f - .035), (fract(vLwp.y / .115) - .5) * .115); float rr = length(rv), ri = (1. - smoothstep(.0065, .0085 + w, rr)) * clamp(.014 / w, 0., 1.), sh = (1. - smoothstep(.0085, .013 + w, rr)) * (1. - ri);
      float st = texture2D(tG, vec2(u * 1.7, vLwp.y * .05)).r, wob = texture2D(tG, vec2(u, vLwp.y) * .55).r; alb *= 1. - .62 * se - .35 * sh * clamp(.014 / w, 0., 1.); alb = mix(alb, alb * vec3(.74, .66, .56), smoothstep(.56, .74, st) * .42); alb *= .93 + .14 * wob; ro = clamp(ro + (wob - .5) * .24, .1, 1.); nrm = normalize(nrm + (wob - .5) * .05 * Ng.zxy); }`;   // the arm is made of sheets riveted to frames: seams, rivets, run-off below them, and the slight waves of thin plate
// Pipes and lattice far away are thinner than a pixel and blink as one walks. There they are drawn half a pixel fatter and without a gloss of their own
export function steady(root, re) {
  const done = new Map(); root.traverse((o) => { const m = o.material; if (!o.isMesh || o.isInstancedMesh || !m?.userData?.lom || !re.test(m.name)) return; if (!done.has(m)) { const q = patched(m, 'steady' + (/^metal_painted/.test(m.name) ? 'arm' : ''), '', {}, (/^metal_painted/.test(m.name) ? PANEL : '') + 'if (vLwp.x < -13.5 && vLwp.x > -18. && vLwp.z < -187. && vLwp.z > -198. && alb.r < alb.g * 2.2) { float fp = smoothstep(45., 95., dist); alb = mix(alb, vec3(.21, .195, .18), .85 * fp); nrm = normalize(mix(nrm, normalize(vViewPosition), .75 * fp)); } ro = max(ro, .80 * smoothstep(40., 150., dist)); me *= 1. - .7 * smoothstep(40., 150., dist); nrm = normalize(mix(nrm, Ng, smoothstep(30., 90., dist)));'), prev = q.onBeforeCompile; q.name = m.name; q.userData = { ...m.userData, ...q.userData };
    q.onBeforeCompile = function (s, r) { prev.call(this, s, r); s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n{ float dd = distance((modelMatrix * vec4(position, 1.)).xyz, cameraPosition); float ln = length(normal), sc = length(modelMatrix[0].xyz); if (ln > 1e-4 && sc > 1e-6) transformed += normal / ln / sc * min(dd * .00085, .12) * smoothstep(25., 70., dd); }'); }; done.set(m, q); } o.material = done.get(m); });
}

// The light maps of the buildings were baked under a sky of the usual grey-blue; the computed sky of a low sun is salmon and violet by the numbers, and ground lit by it alone lay red-brown (in the
// morning lilac) beside grey kerbs. A camera set for the day would show both as concrete. So surfaces without a light map take the brightness of that sky and only part of its colour.
export const AIR = { value: new THREE.Vector4(.90, .99, 1.17, .14) }; // tint of the light, and how much of the sky's own colour stays
export function calmAir(root, skip = () => false) {
  const done = new Map(); root.traverse((o) => { if (!o.isMesh || skip(o)) return; const l = Array.isArray(o.material) ? o.material : [o.material]; l.forEach((m) => { if (!m.isMeshStandardMaterial || m.lightMap || done.has(m) || m.userData.air) return; done.set(m, 1); m.userData.air = 1; const prev = m.onBeforeCompile, key = m.customProgramCacheKey();
    m.onBeforeCompile = function (s, r) { prev.call(this, s, r); s.uniforms.uAir = AIR; s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform vec4 uAir;\nvoid main() {').replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
#if defined( USE_ENVMAP ) && defined( STANDARD ) && defined( ENVMAP_TYPE_CUBE_UV ) && !defined( USE_LIGHTMAP )
	iblIrradiance = mix(vec3(dot(iblIrradiance, vec3(.30, .55, .15))) * uAir.rgb, iblIrradiance, uAir.a);
#endif`); }; m.customProgramCacheKey = () => key + '-air'; m.needsUpdate = true; }); });
}

// The walls of oak slats on dark felt: across the hall a slat and its gap are three pixels wide, and turning the head made the whole wall flicker. Where they get that small both take the colour the eye would mix from them.
export function calmSlats(root) {
  const done = new Map(); root.traverse((o) => { const m = o.material; if (!o.isMesh || !m?.userData?.lom) return; const oak = /^wood_oak@9a9490/.test(m.name), felt = /^fabric@3b332b/.test(m.name); if (!oak && !felt) return;
    if (!done.has(m)) { const q = patched(m, oak ? 'slat' : 'slatgap', '', {}, `if (abs(vLwp.x) > 17.85 && vLwp.y < 3.4) { float fp = smoothstep(.09, .27, max(length(dFdx(vLwp)), length(dFdy(vLwp))) / .125); ${oak ? 'alb = mix(alb, vec3(.205, .122, .073), fp); nrm = normalize(mix(nrm, Ng, fp)); ro = mix(ro, .75, fp);' : 'alb = mix(alb, vec3(.34, .205, .124), fp); ro = mix(ro, .75, fp);'} }`); q.name = m.name; q.userData = { ...m.userData, ...q.userData }; done.set(m, q); } o.material = done.get(m); });
}

// The bake of the hall for the morning after was made under the same violet sky, and it holds the outside of the building too: a lilac frame round grey concrete. Outside the walls, and on the faces of the columns that look out through the glass, the baked light keeps its strength and loses that colour; the walls inside the glass keep the light of the lamps.
export function greyOutside(root) {
  const done = new Set(); root.traverse((o) => { const m = o.isMesh && o.material; if (!m || !m.lightMap || !m.userData.lom || done.has(m) || m.userData.outside) return; done.add(m); m.userData.outside = 1; const prev = m.onBeforeCompile, key = m.customProgramCacheKey();
    m.onBeforeCompile = function (s, r) { prev.call(this, s, r); s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
#if defined( USE_LIGHTMAP ) && defined( RE_IndirectDiffuse )
	{ float out_ = max(max(max(smoothstep(-22.02, -22.14, vLwp.z), smoothstep(-17.1, -17.3, vLwp.z) * smoothstep(.45, .85, -inverseTransformDirection(normal, viewMatrix).z)), smoothstep(.12, .22, vLwp.z)), smoothstep(-18.38, -18.46, vLwp.x)); irradiance = mix(irradiance, dot(irradiance, vec3(.30, .55, .15)) * vec3(1.05, 1., .94), .86 * out_);
	#if defined( USE_ENVMAP ) && defined( STANDARD ) && defined( ENVMAP_TYPE_CUBE_UV )
		iblIrradiance = mix(iblIrradiance, dot(iblIrradiance, vec3(.30, .55, .15)) * vec3(1.05, 1., .94), .86 * out_); radiance = mix(radiance, dot(radiance, vec3(.30, .55, .15)) * vec3(1.03, 1., .96), .7 * out_);
	#endif
	}
#endif`); }; m.customProgramCacheKey = () => key + '-outside'; m.needsUpdate = true; });
}

// The white room is painted by hand, wiped every morning and padded with cloth. The library's sheet metal has dents and chips every half metre, which on so few square metres repeats before one's eyes.
const ROOM = {
  paint: `{ float lt = dot(tint, vec3(.3, .55, .15)), rl = dot(alb, vec3(.3, .55, .15)) / max(lt, .01); vec2 P = wq; float a1 = texture2D(tG, P * .21 + .3).r, a2 = texture2D(tG, vec2(P.x * .9 + P.y * .3, P.y * .35)).g, a3 = texture2D(tG, P * 2.3).b;
    if (lt > .22) { alb = tint * clamp(rl, .86, .98) * (.92 + .13 * a1); float hand = smoothstep(.52, .74, a2) * smoothstep(1.7, 1.2, abs(vLwp.y - 79.1) * 2.); alb *= mix(vec3(1.), vec3(.93, .915, .88), hand * .7); nrm = normalize(mix(nrm, Ng, .93) + Ng.yzx * (a1 - .5) * .022); ro = clamp(mix(ro, .40, .6) + (a2 - .5) * .22 + (a3 - .5) * .06, .16, .9); alb *= mix(vec3(1.), vec3(.80, .77, .72), smoothstep(.34, .0, vLwp.y - 77.98 + (a1 - .5) * .22) * .55); }
    if (vLwp.x < -7.62 && inverseTransformDirection(Ng, viewMatrix).x < -.4) alb *= vec3(.80, .93, 1.10); }`,
  steel: `{ float lt = dot(alb, vec3(.3, .55, .15)); float br = texture2D(tG, vec2(wq.x * .7, wq.y * 9.)).r; alb = vec3(.56, .56, .55) * mix(1., clamp(lt / .56, .7, 1.2), .25) * (.97 + .06 * br); nrm = normalize(mix(nrm, Ng, .90)); ro = clamp(.36 + (br - .5) * .16 + (texture2D(tG, wq * .6).g - .5) * .16, .2, .7); if (vLwp.x > -4.6) { me *= .72; } }`,
  // padding: cloth over foam, sewn through in squares. Each square bulges, the thread pulls it down at the seams, little creases run in from there
  quilt: `{ vec3 qp = (uTurn * vec4(vLwp, 1.)).xyz, qn = mat3(uTurn) * inverseTransformDirection(Ng, viewMatrix), qa = abs(qn); vec2 P = qa.y > .62 ? qp.xz : (qa.x > qa.z ? qp.zy : qp.xy); const float C = .155; vec2 id = floor(P / C), f = P / C - id, c = f - .5, e = .5 - abs(c); float ed = min(e.x, e.y), fw_ = max(fwidth(P.x) + fwidth(P.y), 1e-4), near = 1. - smoothstep(.004, .02, fw_);
    float cr = texture2D(tG, P * 2.1 + hash12(id) * .7).r, wv = texture2D(tG, P * 21.).r, big = texture2D(tG, P * .4).g, h = hash12(id * 1.3 + 4.); vec2 pull = -sign(c) * vec2(exp(-e.x * 9.), exp(-e.y * 9.)) * .62 + -c * .16; pull += (vec2(cr, texture2D(tG, P * 2.1 + .5).g) - .5) * exp(-ed * 6.) * .55;
    vec3 U = qa.y > .62 ? vec3(1., 0., 0.) : (qa.x > qa.z ? vec3(0., 0., 1.) : vec3(1., 0., 0.)), W_ = qa.y > .62 ? vec3(0., 0., 1.) : vec3(0., 1., 0.); mat3 bk = transpose(mat3(uTurn)); nrm = normalize(Ng - (viewMatrix * vec4(bk * (U * pull.x + W_ * pull.y), 0.)).xyz);
    float seam = 1. - smoothstep(.006, .020 + fw_ / C, ed), stitch = seam * step(.42, fract((e.x < e.y ? P.y : P.x) * 130.)) * near; alb = tint * (.84 + .06 * h) * (.95 + .07 * mix(.5, wv, near)) * mix(vec3(1.), vec3(.95, .93, .88), smoothstep(.45, .75, big) * .6); alb *= 1. - .30 * seam + .16 * stitch; ao = 1. - .34 * exp(-ed * 16.); ro = .82; me = 0.; }`,
};
// the airlock was baked under an amber lamp and came out mustard: the same light, only its colour is drawn towards a warm white
const LOCK_LIGHT = THREE.ShaderChunk.lights_fragment_maps.replace('irradiance += lightMapIrradiance;', '{ float k = smoothstep(-4.05, -3.80, vLwp.x), l = dot(lightMapIrradiance, vec3(.3, .55, .15)); lightMapIrradiance = mix(lightMapIrradiance, l * vec3(1.05, 1., .90), k * .80); } irradiance += lightMapIrradiance;');
export function whitePaint(root, turning) { // turning: groups that swing; the pattern on them has to swing along
  const done = new Map(), still = { value: new THREE.Matrix4() }; root.updateMatrixWorld(true); const spun = turning.map((g) => ({ g, u: { value: new THREE.Matrix4() }, home: g.matrixWorld.clone() }));
  root.traverse((o) => { const m = o.material; if (!o.isMesh || !m?.userData?.lom) return; const kind = /^metal_painted/.test(m.name) ? 'paint' : /^quilt/.test(m.name) ? 'quilt' : /^(metal_brushed|aluminium)/.test(m.name) ? 'steel' : null; if (!kind) return; let s = null; if (kind === 'quilt') for (let u = o; u && u !== root; u = u.parent) s ||= spun.find((q) => q.g === u); const key = m.uuid + (s ? s.g.uuid : ''); if (!done.has(key)) { const q = patched(m, 'room' + kind, kind === 'quilt' ? 'uniform mat4 uTurn;' : '', kind === 'quilt' ? { uTurn: s ? s.u : still } : {}, (kind === 'paint' ? PANEL : '') + ROOM[kind]); q.name = m.name; q.userData = { ...m.userData, ...q.userData }; const own = q.onBeforeCompile; q.onBeforeCompile = function (p, r) { own.call(this, p, r); p.fragmentShader = p.fragmentShader.replace('#include <lights_fragment_maps>', () => LOCK_LIGHT); }; done.set(key, q); } o.material = done.get(key); });
  return () => spun.forEach((s) => { s.u.value.copy(s.g.matrixWorld).invert().premultiply(s.home); });
}

// The two crew jets on the east stands were bare white shells. Skins, rivets, doors, cabin windows and the pilot's panes are drawn on in the aircraft's own axes: l.x to the right wing, l.y to the nose, h above the middle line
const JET = `{ vec2 g0 = vec2(vLwp.x, -vLwp.z), o1 = vec2(55., 88.), o2 = vec2(56., 108.); bool first = distance(g0, o1) < distance(g0, o2); vec2 dq = g0 - (first ? o1 : o2); if (length(dq) < 11.5) { float an = first ? 1.0821 : 1.0123, ca = cos(an), sa = sin(an); vec2 l = vec2(ca * dq.x + sa * dq.y, -sa * dq.x + ca * dq.y); float h = vLwp.y - 1.95, rr = length(vec2(l.x, h)), px = max(fwidth(l.y) + fwidth(h) * .5, 5e-4), nearJ = 1. - smoothstep(.006, .03, px); bool body = rr < 1.09 && vLwp.y < 3.1;
    float n1 = texture2D(tG, vec2(l.y * .13, h * .4 + l.x * .1)).r, n2 = texture2D(tG, vec2(l.y * .9, h * .13 + .3)).g, line = 0.;
    if (body) { float a = atan(l.x, h) * 1.05, fr = abs(fract(l.y / 1.45 + .2) - .5) * 1.45, st = abs(fract(a / .72 + .5) - .5) * .72; fr = .725 - fr; line = max(1. - smoothstep(.003, .004 + px, fr), 1. - smoothstep(.002, .003 + px, .36 - st)) * clamp(.008 / px, 0., 1.);
      vec2 rv = vec2(abs(fr - .03), (fract(a / .06) - .5) * .06); alb *= 1. - .28 * (1. - smoothstep(.004, .006 + px, length(rv))) * nearJ;
      float k = (3.4 - l.y) / .95, kc = floor(k + .5); if (kc > -.5 && kc < 5.5 && h > 0.) { vec2 w = vec2((k - kc) * .95, h - .30); float d = length(max(abs(w) - vec2(.075, .10), 0.)) - .055, pane = 1. - smoothstep(-px, px, d), rim = (1. - smoothstep(.022 - px, .022 + px, d)) * (1. - pane); alb = mix(alb, vec3(.50, .51, .52), rim * .8); alb = mix(alb, mix(vec3(.018, .02, .022), vec3(.10, .085, .06), smoothstep(.02, -.13, w.y) * step(.4, fract(kc * .37 + .2))), pane); ro = mix(ro, .06, pane); line *= 1. - pane; }
      if (l.x < 0.) { vec2 dd = abs(vec2(l.y - 4.62, h + .06)) - vec2(.27, .60); float d = length(max(dd, 0.)) + min(max(dd.x, dd.y), 0.) - .08; line = max(line, 1. - smoothstep(.004, .006 + px, abs(d))); }
      float ck = l.y - 5.42 - .35 * smoothstep(.2, .8, h); if (ck > 0. && l.y < 6.6 && h > .34 + (l.y - 5.42) * .06 && h < .80) { float post = min(abs(abs(l.x) - .04), abs(ck - .46)); float pane = smoothstep(.028, .028 + px, post) * smoothstep(0., .02 + px, ck); alb = mix(vec3(.05), vec3(.018, .021, .025), pane); ro = mix(.6, .05, pane); line = 0.; }
      alb *= mix(vec3(1.), vec3(.62, .60, .57), smoothstep(-.35, -1., h + (n1 - .5) * .7) * .75); alb *= mix(vec3(1.), vec3(.70, .66, .60), smoothstep(.55, .8, n2) * smoothstep(.9, -.4, h) * .5); alb *= mix(vec3(1.), vec3(.42, .39, .37), smoothstep(-3.6, -6.5, l.y) * smoothstep(1.1, .2, abs(h - .3)) * (.3 + .6 * n1)); }
    else { float u = abs(fract(l.x / 1.15) - .5) * 1.15; line = (1. - smoothstep(.003, .005 + px, u)) * clamp(.01 / px, 0., 1.); if (aw.y > .6) { float fl = abs(l.y + 1.55 + .02 * abs(l.x)); line = max(line, 1. - smoothstep(.004, .006 + px, fl)); alb *= .90 + .16 * n1; } }
    alb *= 1. - .55 * line; ro = clamp(mix(ro, .24, .6) + (n1 - .5) * .14, .05, .9); nrm = normalize(nrm + Ng.yzx * (n1 - .5) * .03); } }`;
export function jetSkin(root) { const done = new Map(); root.traverse((o) => { const m = o.material; if (!o.isMesh || !m?.userData?.lom || !/^metal_painted@(E9E7DF~rough=\.3,wear=0|1D3557~rough=\.34,wear=0|B9562B~rough=\.34,wear=0)/.test(m.name)) return; if (!done.has(m)) { const q = patched(m, 'jet', '', {}, JET); q.name = m.name; q.userData = { ...m.userData, ...q.userData }; done.set(m, q); } o.material = done.get(m); }); return done.size; }
