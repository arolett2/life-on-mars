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
// Pipes and lattice far away are thinner than a pixel and blink as one walks. There they are drawn half a pixel fatter and without a gloss of their own
export function steady(root, re) {
  const PANEL = `if (vLwp.y > 77. && vLwp.y < 84.5 && vLwp.x > -17. && vLwp.x < -1. && aw.y < .5 && min(alb.r, min(alb.g, alb.b)) > .34) { float u = aw.x > aw.z ? vLwp.z : vLwp.x, f = abs(fract(u / 1.24) - .5) * 1.24, w = max(fwidth(u), 1e-4), se = (1. - smoothstep(.0025, .0035 + w, f)) * clamp(.006 / w, 0., 1.); vec2 rv = vec2(abs(f - .035), (fract(vLwp.y / .115) - .5) * .115); float rr = length(rv), ri = (1. - smoothstep(.0065, .0085 + w, rr)) * clamp(.014 / w, 0., 1.), sh = (1. - smoothstep(.0085, .013 + w, rr)) * (1. - ri);
      float st = texture2D(tG, vec2(u * 1.7, vLwp.y * .05)).r, wob = texture2D(tG, vec2(u, vLwp.y) * .55).r; alb *= 1. - .62 * se - .35 * sh * clamp(.014 / w, 0., 1.); alb = mix(alb, alb * vec3(.74, .66, .56), smoothstep(.56, .74, st) * .42); alb *= .93 + .14 * wob; ro = clamp(ro + (wob - .5) * .24, .1, 1.); nrm = normalize(nrm + (wob - .5) * .05 * Ng.zxy); }`;   // the arm is made of sheets riveted to frames: seams, rivets, run-off below them, and the slight waves of thin plate
  const done = new Map(); root.traverse((o) => { const m = o.material; if (!o.isMesh || o.isInstancedMesh || !m?.userData?.lom || !re.test(m.name)) return; if (!done.has(m)) { const q = patched(m, 'steady' + (/^metal_painted/.test(m.name) ? 'arm' : ''), '', {}, (/^metal_painted/.test(m.name) ? PANEL : '') + 'if (vLwp.x < -13.5 && vLwp.x > -18. && vLwp.z < -187. && vLwp.z > -198. && alb.r < alb.g * 2.2) { float fp = smoothstep(45., 95., dist); alb = mix(alb, vec3(.21, .195, .18), .85 * fp); nrm = normalize(mix(nrm, normalize(vViewPosition), .75 * fp)); } ro = max(ro, .80 * smoothstep(40., 150., dist)); me *= 1. - .7 * smoothstep(40., 150., dist); nrm = normalize(mix(nrm, Ng, smoothstep(30., 90., dist)));'), prev = q.onBeforeCompile; q.name = m.name; q.userData = { ...m.userData, ...q.userData };
    q.onBeforeCompile = function (s, r) { prev.call(this, s, r); s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n{ float dd = distance((modelMatrix * vec4(position, 1.)).xyz, cameraPosition); float ln = length(normal), sc = length(modelMatrix[0].xyz); if (ln > 1e-4 && sc > 1e-6) transformed += normal / ln / sc * min(dd * .00085, .12) * smoothstep(25., 70., dd); }'); }; done.set(m, q); } o.material = done.get(m); });
}
