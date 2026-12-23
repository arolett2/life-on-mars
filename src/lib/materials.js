// Material library.
//   getMat('slot@RRGGBB~k=v,k=v', opts?)  -> THREE.Material, cached
//     options (in the name or in opts): rough (sets average roughness), metal, scale (pattern size x), dust, wear, wet 0..1,
//     streak 0..1 (water runs on walls), macro (large scale variation, 1 = normal), n (normal strength),
//     con (contrast of the pattern around its own mean colour, 1 = as drawn),
//     triplanar (world-space projection: terrain, rock, meshes without metre UVs), local (noise follows the object: vehicles, props that move),
//     e (emission), opacity, map / emissiveMap (textures; for screen), side, dustColor (THREE.Color)
//   Average albedo = slot texture x tint. Paint, cloth, plastic and carpet textures are near neutral, so there a tint is close to the final colour.
//   preload([...names]) resolves when the textures of those slots are on the CPU side and ready to upload.
// How repetition is broken: slots with `cell` shuffle whole formwork panels / slabs / tiles, slots with `stoch` blend two shifted copies.
import * as THREE from 'three';
import { basePatch } from '../core/shading.js';

const BASE = new URL('../../assets/tex/', import.meta.url).href;
let SLOTS = null, MAX_ANISO = 8;
const cache = new Map(), slotTex = new Map(), shared = {};
const loader = new THREE.TextureLoader();
const MARS_DUST = new THREE.Color(0.375, 0.215, 0.130);

function pixel(r, g, b, srgb) {
  const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255].map((v) => Math.max(0, Math.min(255, Math.round(v))))), 1, 1);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t;
}
function loadInto(uniform, file, srgb) {
  return new Promise((done) => loader.load(BASE + file, (t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = MAX_ANISO; t.name = file;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    const old = uniform.value; uniform.value = t; if (old && old.isDataTexture) old.dispose(); done(t);
  }, undefined, () => { console.warn('texture missing', file); done(null); }));
}
const toSRGB = (v) => 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);

// textures of one slot; the uniform objects are shared by every material and clone, so a finished download shows up everywhere
function texturesOf(slot) {
  let s = slotTex.get(slot);
  if (s) return s;
  const d = SLOTS[slot];
  s = { tC: { value: pixel(...d.color.map(toSRGB), true) }, tN: { value: pixel(128, 128, 255) }, tO: { value: pixel(255, d.rough * 255, d.metal * 255) }, ready: Promise.resolve() };
  if (d.maps) s.ready = Promise.all([['tC', 'c', true], ['tN', 'n'], ['tO', 'orm']].filter((k) => d.maps[k[1]]).map(([u, k, srgb]) => loadInto(s[u], d.maps[k], srgb)));
  slotTex.set(slot, s); return s;
}
function detailTex(name) {
  const k = 'd_' + name;
  if (!shared[k]) { shared[k] = { value: pixel(128, 128, 128) }; shared[k].ready = loadInto(shared[k], `_detail_${name}.webp`); }
  return shared[k];
}

export async function initMaterials(engine) {
  const r = engine && (engine.renderer || engine);
  if (r && r.capabilities) MAX_ANISO = Math.min(8, r.capabilities.getMaxAnisotropy());
  SLOTS = await (await fetch(BASE + 'slots.json')).json();
  shared.tG = { value: pixel(128, 0, 0) };
  shared.tG.ready = loadInto(shared.tG, '_grunge.webp');
}
export const slotInfo = (slot) => SLOTS && SLOTS[slot];

export function parseName(name) {
  const [head, tail = ''] = name.split('~'), [slot, tint] = head.split('@'), k = {};
  for (const p of tail.split(',')) { const [a, b] = p.split('='); if (a) k[a.trim()] = b === undefined ? 1 : parseFloat(b); }
  return { slot: slot.replace(/\.\d+$/, ''), tint: tint && tint.replace(/\.\d+$/, ''), k };
}

const VERT_PARS = `
flat varying vec3 vMeanC, vMeanO; uniform sampler2D tC, tO; uniform float uCon;
varying vec2 vLuv; varying vec3 vLwp;
#ifdef LOM_LOCAL
varying vec3 vLn;
#endif
`;
const VERT_MAIN = `
vLuv = uv; vMeanC = vMeanO = vec3(0.5); if (uCon != 1.0) { vMeanC = max(textureLod(tC, vec2(.5), 14.0).rgb, vec3(.002)); vMeanO = textureLod(tO, vec2(.5), 14.0).xyz; }
#if defined( USE_SKINNING ) || defined( LOM_LOCAL )
  vLwp = position;
#else
  vLwp = (inverse(viewMatrix) * mvPosition).xyz;
#endif
#ifdef LOM_LOCAL
  vLn = normal;
#endif
`;
const FRAG_PARS = `
flat varying vec3 vMeanC, vMeanO; // mean colour and shine of the texture, looked up once per corner and not per pixel
varying vec2 vLuv; varying vec3 vLwp;
#ifdef LOM_LOCAL
varying vec3 vLn;
#endif
uniform sampler2D tC, tN, tO, tG;
#ifdef LOM_DETAIL
uniform sampler2D tD; uniform vec2 uDetail;            // metres per repeat, strength
#endif
uniform float uTile, uRough, uMetal, uN, uMacro, uStreak, uDust, uWear, uWet, uCon;
uniform vec3 uDustColor, uWearColor; uniform vec2 uWearRM; uniform vec4 uCell; // cell size (m), cells per tile
#ifdef LOM_FOOT
uniform vec4 uFoot; uniform float uFootK;               // floor heights, strength: shoes and mops darken the foot of a wall
#endif
#ifdef LOM_CONTACT
uniform sampler2D tCt; uniform vec4 uCt; uniform vec3 uCtY;  // shade where things stand on the floor, see contact.js: picture, its place on the floor; floor height, height of kerbs and rugs, strength
#endif
float lomAO = 1.0;
float hash12(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
struct LomS { vec3 c; vec3 n; vec3 o; };
// p in metres; px, py its screen derivatives
LomS lomSample(vec2 p, vec2 px, vec2 py) {
  LomS s; float it = 1.0 / uTile; vec2 u = p * it, gx = px * it, gy = py * it;
  #if defined( LOM_CELL )
    vec2 id = floor(p / uCell.xy);
    u += floor(vec2(hash12(id), hash12(id + 71.7)) * uCell.zw) / uCell.zw;
    s.c = textureGrad(tC, u, gx, gy).rgb; s.n = textureGrad(tN, u, gx, gy).xyz; s.o = textureGrad(tO, u, gx, gy).xyz;
    float t = hash12(id + 13.1) - .5; s.c *= 1.0 + t * .16;
  #elif defined( LOM_STOCH )
    float k = textureLod(tG, p * (0.17 * it), 5.0).r * 11.0; float i = floor(k), f = k - i;
    vec2 oa = fract(sin(vec2(3.0, 7.0) * i) * 43.7), ob = fract(sin(vec2(3.0, 7.0) * (i + 1.0)) * 43.7);
    vec3 ca = textureGrad(tC, u + oa, gx, gy).rgb, cb = textureGrad(tC, u + ob, gx, gy).rgb;
    float w = smoothstep(.3, .7, f - .25 * dot(ca - cb, vec3(1.0)));
    s.c = mix(ca, cb, w);
    s.n = mix(textureGrad(tN, u + oa, gx, gy).xyz, textureGrad(tN, u + ob, gx, gy).xyz, w);
    s.o = mix(textureGrad(tO, u + oa, gx, gy).xyz, textureGrad(tO, u + ob, gx, gy).xyz, w);
  #else
    s.c = textureGrad(tC, u, gx, gy).rgb; s.n = textureGrad(tN, u, gx, gy).xyz; s.o = textureGrad(tO, u, gx, gy).xyz;
  #endif
  if (uCon != 1.0) { // calm surfaces: the pattern keeps its mean colour and shine and loses contrast. Highest mip = mean
    vec3 mc = vMeanC; s.c = mc * pow(max(s.c, vec3(.0005)) / mc, vec3(uCon)); vec3 mo = vMeanO; s.o.xy = mix(mo.xy, s.o.xy, uCon);
  }
  s.n = s.n * 2.0 - 1.0; return s;
}
`;
const FRAG_MAIN = `
{
  vec3 Ng = normalize(nonPerturbedNormal);
  vec3 Vp = -vViewPosition; float dist = length(Vp);
  vec3 dpx = dFdx(Vp), dpy = dFdy(Vp);
  #ifdef LOM_LOCAL
    vec3 Nw = normalize(vLn); if (gl_FrontFacing == false) Nw = -Nw;
  #else
    vec3 Nw = inverseTransformDirection(Ng, viewMatrix);
  #endif
  vec3 aw = abs(Nw);
  LomS S; vec3 nrm; float nLen;
  // face-aligned metre coordinates, used by grime, detail and triplanar
  vec2 wq = aw.y > .62 ? vLwp.xz : (aw.x > aw.z ? vec2(vLwp.z, vLwp.y) : vec2(vLwp.x, vLwp.y));
  #ifdef LOM_TRI
    vec3 dwx = dFdx(vLwp), dwy = dFdy(vLwp);
    vec3 w = pow(aw, vec3(6.0)); w /= w.x + w.y + w.z;
    w = max(w - .06, 0.0); w /= w.x + w.y + w.z;
    S.c = S.o = vec3(0.0); vec3 nw = vec3(0.0); nLen = 0.0;
    if (w.y > 0.0) { LomS a = lomSample(vec2(vLwp.x, -vLwp.z), vec2(dwx.x, -dwx.z), vec2(dwy.x, -dwy.z)); float l = length(a.n); S.c += a.c * w.y; S.o += a.o * w.y; nLen += l * w.y; a.n.xy *= uN;
      nw += w.y * vec3(a.n.x + Nw.x, (a.n.z) * Nw.y, -a.n.y + Nw.z); }
    if (w.x > 0.0) { float sx = Nw.x < 0.0 ? -1.0 : 1.0; LomS a = lomSample(vec2(-vLwp.z * sx, vLwp.y) + 17.3, vec2(-dwx.z * sx, dwx.y), vec2(-dwy.z * sx, dwy.y)); float l = length(a.n); S.c += a.c * w.x; S.o += a.o * w.x; nLen += l * w.x; a.n.xy *= uN;
      nw += w.x * vec3(a.n.z * Nw.x, a.n.y + Nw.y, -a.n.x * sx + Nw.z); }
    if (w.z > 0.0) { float sz = Nw.z < 0.0 ? -1.0 : 1.0; LomS a = lomSample(vec2(vLwp.x * sz, vLwp.y) + 41.9, vec2(dwx.x * sz, dwx.y), vec2(dwy.x * sz, dwy.y)); float l = length(a.n); S.c += a.c * w.z; S.o += a.o * w.z; nLen += l * w.z; a.n.xy *= uN;
      nw += w.z * vec3(a.n.x * sz + Nw.x, a.n.y + Nw.y, a.n.z * Nw.z); }
    nrm = normalize((viewMatrix * vec4(nw, 0.0)).xyz);
    vec2 duv = wq; vec3 T = normalize(dFdx(Vp)), B = cross(Ng, T);
  #else
    // tangent frame from derivatives (same construction as three's getTangentFrame)
    vec2 uv_ = vLuv, ux = dFdx(vLuv), uy = dFdy(vLuv);
    vec3 q1p = cross(dpy, Ng), q0p = cross(Ng, dpx);
    vec3 T = q1p * ux.x + q0p * uy.x, B = q1p * ux.y + q0p * uy.y;
    float det = max(dot(T, T), dot(B, B)); float sc = det == 0.0 ? 0.0 : inversesqrt(det); T *= sc; B *= sc;
    // glTF meshes carry a flipped V. Rain must run downwards on both kinds of walls.
    #ifndef LOM_LOCAL
      if (inverseTransformDirection(B, viewMatrix).y < -.5) { uv_.y = -uv_.y; ux.y = -ux.y; uy.y = -uy.y; B = -B; }
    #endif
    S = lomSample(uv_, ux, uy); nLen = length(S.n);
    vec2 nn = S.n.xy * uN;
    nrm = normalize(T * nn.x + B * nn.y + Ng * max(S.n.z, .05));
    vec2 duv = uv_;
  #endif

  vec3 alb = S.c; float ao = S.o.x, ro = clamp(S.o.y * uRough, .03, 1.0), me = clamp(S.o.z * uMetal, 0.0, 1.0);
  #ifdef LOM_KEEP_METAL
    vec3 tint = mix(diffuseColor.rgb, vec3(.62), clamp(me * 1.2, 0.0, 1.0));  // paint is tinted, bare metal is not
  #else
    vec3 tint = diffuseColor.rgb;
  #endif

  #ifdef LOM_DETAIL
    float df = 1.0 - smoothstep(1.2, 5.0, dist);
    if (df > 0.0) {
      vec2 dq = duv / uDetail.x; vec3 d = textureGrad(tD, dq, dFdx(dq), dFdy(dq)).xyz; d.xy = (d.xy * 2.0 - 1.0) * uDetail.y * df;
      nrm = normalize(nrm + T * d.x + B * d.y); alb *= mix(1.0, .35 + d.z * 1.3, df * min(uDetail.y, 1.0));
    }
  #endif

  // large scale: nothing in the real world has one even tone
  vec3 g1 = texture2D(tG, wq * .137).rgb, g2 = texture2D(tG, wq.yx * .041 + .37).rgb;
  float cloud = (g1.r - .5) * .55 + (g2.r - .5) * .9, wall = 1.0 - smoothstep(.35, .75, aw.y), mm = uMacro * (1.0 - .75 * me);
  alb *= 1.0 + cloud * .34 * mm; ro = clamp(ro * (1.0 + cloud * .30 * mm), .03, 1.0);

  #ifdef LOM_STREAK
    vec2 sq = vec2(wq.x * .31, wq.y * .19); vec3 st = texture2D(tG, sq).rgb;
    float s = st.g * wall * uStreak * smoothstep(.30, .62, g2.r + (g1.r - .5) * .4);
    alb *= mix(vec3(1.0), vec3(.50, .455, .40), s); ro = mix(ro, ro * .82, s);
  #endif

  #ifdef LOM_FOOT
    { vec4 hv = vLwp.yyyy - uFoot; hv += step(hv, vec4(-.03)) * 1e3; float hf = max(min(min(hv.x, hv.y), min(hv.z, hv.w)), 0.);
      alb *= 1.0 - uFootK * wall * exp(-hf * 6.5) * clamp(.25 + g1.r * 1.1 + (g2.r - .5) * .8, 0., 1.); }
  #endif

  #ifdef LOM_WEAR
    vec3 dN = fwidth(Nw); float curv = length(dN) / max(length(fwidth(vLwp)), 1e-5);     // 1/m: rounded edges only
    float ed = smoothstep(18.0, 90.0, curv) * (1.0 - smoothstep(4.0, 14.0, dist));
    float gr = texture2D(tG, wq * 1.31 + .2).r, scr = texture2D(tG, wq * .83).b;
    float wr = smoothstep(.62, .70, ed * (.25 + uWear * .45) + (gr - .5) * 1.1 + .30) * step(.02, ed);
    wr = max(wr, smoothstep(1.02, 1.12, gr * .85 + scr * .35 + uWear * .42));
    wr *= smoothstep(0.0, .15, uWear);
    alb = mix(alb, mix(alb * 1.35, uWearColor, uWearRM.y), wr); tint = mix(tint, vec3(1.0), wr * uWearRM.y);
    ro = mix(ro, uWearRM.x, wr * .8); me = mix(me, uWearRM.y, wr);
    alb *= 1.0 - .25 * scr * uWear * (1.0 - wr);
  #endif

  alb *= tint;
  #ifdef LOM_WET
    float pud = uWet * mix(1.0, smoothstep(.35, .62, g1.r + uWet * .35), smoothstep(.5, .9, Nw.y));
    alb *= mix(1.0, .52, pud * (1.0 - me)); ro = mix(ro, .10, pud * .92); nrm = normalize(mix(nrm, Ng, pud * .75 * smoothstep(.6, .95, Nw.y)));
  #endif
  #ifdef LOM_DUST
    vec3 nwp = inverseTransformDirection(nrm, viewMatrix);
    float up = clamp(Nw.y * .75 + nwp.y * .25, 0.0, 1.0), dn = texture2D(tG, wq * .71).r;
    float dm = smoothstep(.98 - uDust * .95, 1.52 - uDust * .95, up * .85 + (dn - .5) * .75 + (1.0 - ao) * .9 + uDust * .06) * smoothstep(0.0, .04, uDust);
    float film = uDust * (.10 + .30 * dn) * (.45 + .55 * up);
    float dd = clamp(max(dm * .94, film), 0.0, 1.0);
    alb = mix(alb, uDustColor * (.86 + .28 * dn), dd); ro = mix(ro, .96, dd); me *= 1.0 - dd; nrm = normalize(mix(nrm, Ng, dm * .55));
  #endif

  // distant bumps become roughness instead of sparkle (Toksvig)
  float va = max(.985 - nLen, 0.0) / max(nLen, .2) * uN * uN; float a2 = ro * ro; ro = pow(min(a2 * a2 + va * .9, 1.0), .25);
  diffuseColor.rgb = clamp(alb, 0.0, .95); roughnessFactor = clamp(ro, .03, 1.0); metalnessFactor = me; normal = nrm; lomAO = ao;
  #ifdef LOM_CONTACT
    { float hc = vLwp.y - uCtY.x; if (hc > -.16 && hc < uCtY.y + .30) { vec2 cq = (vLwp.xz + Nw.xz * .035 - uCt.xy) * uCt.zw; float kc = pow(texture2D(tCt, cq).r, 1.7 * max(uCtY.z, 1.)), up = smoothstep(.6, .9, Nw.y);
        kc = mix(1., kc, min(uCtY.z, 1.) * mix((1. - smoothstep(.0, .30, hc)) * .8, 1. - smoothstep(uCtY.y, uCtY.y + .02, hc), up) * step(0., min(min(cq.x, cq.y), min(1. - cq.x, 1. - cq.y)))); diffuseColor.rgb *= kc; lomAO *= kc; } }
  #endif
  #ifdef LOM_GLASS
    lomFilm = S.o.z;
  #endif
}
`;
const FRAG_AO = `
reflectedLight.indirectDiffuse *= lomAO;
#if defined( USE_ENVMAP ) && defined( STANDARD )
  { float dNV = saturate(dot(geometryNormal, geometryViewDir)); reflectedLight.indirectSpecular *= clamp(pow(dNV + lomAO, exp2(-16.0 * material.roughness - 1.0)) - 1.0 + lomAO, 0.0, 1.0); }
#endif
`;

function surfacePatch(shader, renderer) {
  basePatch.call(this, shader, renderer);
  Object.assign(shader.uniforms, this.userData.lom);
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>' + VERT_PARS).replace('#include <project_vertex>', '#include <project_vertex>' + VERT_MAIN);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>' + FRAG_PARS + (this.defines.LOM_GLASS !== undefined ? 'float lomFilm = 0.0;\n' : ''))
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + FRAG_MAIN)
    .replace('#include <aomap_fragment>', FRAG_AO);
  if (this.defines.LOM_GLASS !== undefined) glassOut(shader, 'lomFilm');
}
// Glass: reflections stay at full strength however clear the pane is (premultiplied output), and fresnel hides what is behind.
function glassOut(shader, film) {
  shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
    float gFr = pow(max(1.0 - saturate(abs(dot(normalize(normal), normalize(vViewPosition)))), 0.), 5.0) * .9;
    float gA = clamp(max(opacity, ${film}) + gFr * (1.0 - opacity), 0.0, 1.0);
    gl_FragColor = vec4(totalDiffuse * gA + totalSpecular + totalEmissiveRadiance, gA);`)
    .replace('#include <fog_fragment>', `#ifdef USE_FOG
      { vec4 hf = heightFog(vFogWorld); gl_FragColor.rgb = mix(gl_FragColor.rgb, hf.rgb * gl_FragColor.a, hf.a); }
    #endif`);
}
function glassPatch(shader, renderer) { basePatch.call(this, shader, renderer); glassOut(shader, '0.0'); }
function premultiplied(m) {
  m.transparent = true; m.depthWrite = false; m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor;
  m.blendSrcAlpha = THREE.OneFactor; m.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
}

const DETAIL = { grit: [0.42, 0.55], sand: [0.30, 0.6], rock: [0.55, 0.7] };
const BARE = { metal_painted: [[0.40, 0.39, 0.37], 0.42, 1], thermal_tile: [[0.5, 0.48, 0.45], 0.9, 1] };

export function getMat(name, opts = {}) {
  if (!SLOTS) throw new Error('initMaterials() first');
  const keyed = Object.keys(opts).length ? name + '|' + Object.entries(opts).map(([k, v]) => k + ':' + (v && v.uuid ? v.uuid : v && v.isColor ? v.getHexString() : v)).sort().join() : name;
  const hit = cache.get(keyed); if (hit) return hit;
  let { slot, tint, k } = parseName(name);
  if (!SLOTS[slot]) { console.warn('unknown material slot', name); slot = 'plaster'; }
  const s = SLOTS[slot], o = { ...k, ...opts }, col = new THREE.Color(1, 1, 1);
  if (tint || s.tint) col.set('#' + (tint || s.tint));
  let m;
  if (s.kind === 'emissive') {
    m = new THREE.MeshStandardMaterial({ color: col.clone().multiplyScalar(0.25), emissive: col, emissiveIntensity: o.e ?? s.e, roughness: 0.5 });
    if (o.map) m.emissiveMap = o.map;
  } else if (s.kind === 'screen') {
    m = new THREE.MeshStandardMaterial({ color: new THREE.Color(...s.color), roughness: o.rough ?? s.rough, emissive: o.map || tint ? col : 0x000000, emissiveIntensity: o.e ?? s.e, emissiveMap: o.map || o.emissiveMap || null });
  } else if (s.kind === 'glass' && !s.maps) {
    m = new THREE.MeshPhysicalMaterial({ color: col.multiply(new THREE.Color(...s.color)), roughness: o.rough ?? s.rough, metalness: 0, opacity: o.opacity ?? s.opacity });
    premultiplied(m); m.onBeforeCompile = glassPatch; m.customProgramCacheKey = () => 'lom-glass';
  } else {
    const t = texturesOf(slot), P = { color: col, roughness: 1, metalness: 1 }, D = {};
    if (s.sheen) { m = new THREE.MeshPhysicalMaterial({ ...P, sheen: s.sheen, sheenRoughness: 0.55, sheenColor: col.clone().lerp(new THREE.Color(0.7, 0.7, 0.7), 0.15) }); } else m = new THREE.MeshStandardMaterial(P);
    const streak = o.streak ?? s.streak ?? 0, wear = o.wear ?? (slot === 'metal_painted' ? 0.22 : 0), dust = o.dust ?? 0, wet = o.wet ?? 0, bare = BARE[slot] || [[0.5, 0.5, 0.5], 0.7, 0], scale = o.scale ?? 1;
    if (o.triplanar) D.LOM_TRI = '';
    if (o.local) D.LOM_LOCAL = '';
    if (s.cell && !o.triplanar && !o.whole) D.LOM_CELL = ''; else if (s.stoch) D.LOM_STOCH = '';
    if (streak > 0 && !o.local) D.LOM_STREAK = '';
    if (wear > 0) D.LOM_WEAR = '';
    if (dust > 0) D.LOM_DUST = '';
    if (wet > 0) D.LOM_WET = '';
    if (s.detail) D.LOM_DETAIL = '';
    if (slot === 'metal_painted') D.LOM_KEEP_METAL = '';
    const tile = s.tile * scale, cell = s.cell || [1, 1], det = DETAIL[s.detail] || [1, 0];
    m.userData.lom = {
      tC: t.tC, tN: t.tN, tO: t.tO, tG: shared.tG, uTile: { value: tile }, uRough: { value: o.rough !== undefined ? o.rough / s.rough : 1 }, uMetal: { value: o.metal !== undefined ? (s.metal > 0.05 ? o.metal / s.metal : 1) : 1 },
      uN: { value: o.n ?? 1 }, uMacro: { value: (o.macro ?? 1) * (s.macro ?? (s.big ? 1 : 0.4)) }, uStreak: { value: streak }, uDust: { value: dust }, uWear: { value: wear }, uWet: { value: wet }, uCon: { value: o.con ?? 1 },
      uDustColor: { value: o.dustColor || MARS_DUST }, uWearColor: { value: new THREE.Color(...bare[0]) }, uWearRM: { value: new THREE.Vector2(bare[1], bare[2]) },
      uCell: { value: new THREE.Vector4(cell[0] * scale, cell[1] * scale, Math.round(s.tile / cell[0]), Math.round(s.tile / cell[1])) }, uDetail: { value: new THREE.Vector2(det[0], det[1]) },
    };
    if (s.detail) m.userData.lom.tD = detailTex(s.detail);
    if (s.kind === 'glass') { D.LOM_GLASS = ''; m.opacity = o.opacity ?? s.opacity; premultiplied(m); }
    m.defines = { ...(m.defines || {}), ...D }; m.userData.ready = t.ready;
    m.onBeforeCompile = surfacePatch; m.customProgramCacheKey = () => 'lom-surface';
  }
  if (o.side !== undefined) m.side = o.side;
  m.name = name; m.userData.slot = slot; cache.set(keyed, m); return m;
}

export async function preload(names) {
  const w = [shared.tG.ready];
  for (const n of names) { const m = getMat(n); if (m.userData.ready) w.push(m.userData.ready); const d = m.userData.lom && m.userData.lom.tD; if (d) w.push(d.ready); }
  await Promise.all(w);
}

// ---------------------------------------------------------------- decals
function decalPatch(shader, renderer) {
  basePatch.call(this, shader, renderer); Object.assign(shader.uniforms, this.userData.lom);
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLwp;').replace('#include <project_vertex>', '#include <project_vertex>\nvLwp = (inverse(viewMatrix) * mvPosition).xyz;');
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLwp; uniform sampler2D tG; uniform float uWear;')
    .replace('#include <alphamap_fragment>', `#include <alphamap_fragment>
      { vec2 q = vec2(vLwp.x + vLwp.z, abs(vNormal.y) > 2.0 ? vLwp.z : vLwp.y + vLwp.z * .37); float a = texture2D(tG, q * .9).r, b = texture2D(tG, q * 3.1 + .3).r, s = texture2D(tG, q * .6).b;
        float w = a * .55 + b * .45 + s * .25; diffuseColor.a *= 1.0 - smoothstep(1.02 - uWear * .75, 1.10 - uWear * .75, w); diffuseColor.rgb *= 1.0 - .22 * (b - .3) * uWear; }`);
}
// makeDecal(canvas | texture | url, {rough, metal, wear 0..1 (flaking paint), opacity, normalMap, emissive, e, order}) for a plane with 0..1 UVs laid on a surface
export function makeDecal(src, o = {}) {
  const map = typeof src === 'string' ? loader.load(src) : src.isTexture ? src : new THREE.CanvasTexture(src);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = MAX_ANISO;
  const m = new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 - (o.order || 0), polygonOffsetUnits: -4 - 4 * (o.order || 0), roughness: o.rough ?? 0.7, metalness: o.metal ?? 0, opacity: o.opacity ?? 1, normalMap: o.normalMap || null, side: o.side ?? THREE.FrontSide });
  if (o.emissive) { m.emissive.set(o.emissive === true ? 0xffffff : o.emissive); m.emissiveMap = map; m.emissiveIntensity = o.e ?? 1; }
  m.userData.lom = { tG: shared.tG || { value: pixel(128, 0, 0) }, uWear: { value: o.wear ?? 0.25 } };
  m.onBeforeCompile = decalPatch; m.customProgramCacheKey = () => 'lom-decal'; m.name = o.name || 'decal'; return m;
}
export function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; }
// stencilled text: bridges in the letters, slight overspray. lines: string or array. Returns {material, aspect}
export function makeStencil(lines, o = {}) {
  const L = [].concat(lines), fs = o.px ?? 180, font = `${o.weight ?? 700} ${fs}px ${o.font ?? '"Oswald","Bahnschrift","DIN Condensed","Arial Narrow",Arial,sans-serif'}`;
  const probe = document.createElement('canvas').getContext('2d'); probe.font = font; if ('letterSpacing' in probe) probe.letterSpacing = (o.spacing ?? 6) + 'px';
  const pad = fs * 0.3, W = Math.ceil(Math.max(...L.map((t) => probe.measureText(t).width)) + pad * 2), H = Math.ceil(L.length * fs * 1.12 + pad * 2);
  const c = canvas(W, H, (g) => {
    g.font = font; if ('letterSpacing' in g) g.letterSpacing = (o.spacing ?? 6) + 'px'; g.textBaseline = 'middle'; g.textAlign = o.align ?? 'center'; g.fillStyle = o.color ?? '#e9e4d6';
    const x = o.align === 'left' ? pad : W / 2;
    if (o.overspray !== false) { g.save(); g.globalAlpha = 0.18; g.shadowColor = g.fillStyle; g.shadowBlur = fs * 0.10; L.forEach((t, i) => g.fillText(t, x, pad + (i + 0.55) * fs * 1.12)); g.restore(); }
    L.forEach((t, i) => g.fillText(t, x, pad + (i + 0.55) * fs * 1.12));
    if (o.bridges !== false) { g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < L.length; i++) g.fillRect(0, pad + (i + 0.55) * fs * 1.12 - fs * 0.03, W, fs * 0.045); g.globalCompositeOperation = 'source-over'; }
  });
  return { material: makeDecal(c, { wear: 0.45, rough: 0.75, ...o }), aspect: W / H };
}
// soft grime: 'leak' (runs down from the top edge), 'pool' (floor stain), 'scuff' (kick marks), 'soot'
const rnd = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
export function makeGrime(kind = 'leak', o = {}) {
  const r = rnd((o.seed ?? 1) * 7919 + 13), base = o.color ?? { leak: '58,42,30', pool: '38,30,24', scuff: '24,22,21', soot: '16,14,13' }[kind];
  const c = canvas(512, 512, (g, W, H) => {
    if (kind === 'leak') for (let i = 0; i < 90; i++) {
      const x = W * (0.5 + (r() + r() + r() - 1.5) * 0.52), l = H * (0.15 + r() ** 1.6 * 0.82), w = 2 + r() ** 2 * 26, a = 0.03 + r() * 0.13, gr = g.createLinearGradient(0, 0, 0, l);
      gr.addColorStop(0, `rgba(${base},${a})`); gr.addColorStop(0.5, `rgba(${base},${a * 0.7})`); gr.addColorStop(1, `rgba(${base},0)`); g.fillStyle = gr; g.filter = `blur(${1 + w * 0.12}px)`; g.beginPath(); g.moveTo(x - w / 2, 0); g.quadraticCurveTo(x - w * 0.3 + (r() - 0.5) * 8, l / 2, x, l); g.quadraticCurveTo(x + w * 0.3, l / 2, x + w / 2, 0); g.fill();
    } else for (let i = 0; i < (kind === 'scuff' ? 60 : 70); i++) {
      const a = r() * 6.28, d = (r() + r()) / 2 * W * 0.30, x = W / 2 + Math.cos(a) * d, y = H / 2 + Math.sin(a) * d, s = 8 + r() * W * 0.13;
      if (kind === 'scuff') { g.filter = 'blur(1.2px)'; g.strokeStyle = `rgba(${base},${0.1 + r() * 0.35})`; g.lineWidth = 1 + r() * 7; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 20, y + (r() - 0.5) * 20, x + 20 + r() * 90, y + (r() - 0.5) * 26); g.stroke(); } else { g.filter = 'none'; const gr = g.createRadialGradient(x, y, 0, x, y, s); gr.addColorStop(0, `rgba(${base},.16)`); gr.addColorStop(0.7, `rgba(${base},.10)`); gr.addColorStop(1, `rgba(${base},0)`); g.fillStyle = gr; g.fillRect(x - s, y - s, 2 * s, 2 * s); }
    }
  });
  return makeDecal(c, { wear: 0.30, rough: kind === 'pool' ? 0.35 : 0.85, ...o });
}

// Frees GPU memory of slots a new scene does not use (images stay cached; a texture re-uploads by itself if it is drawn again).
export function releaseTextures(keepNames = []) {
  const keep = new Set(keepNames.map((n) => parseName(n).slot));
  slotTex.forEach((t, slot) => { if (!keep.has(slot)) for (const k of ['tC', 'tN', 'tO']) t[k].value.dispose(); });
}
