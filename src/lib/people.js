// People: Microsoft Rocketbox avatars (MIT) with our own skin, eye, hair and cloth shading and a small motion-capture animator.
//
//   const p = await spawnPerson(ctx, 'vera', { pos:[x,y,z], yaw, anim:'idle', parent: scene, probe, seat, suit, ground })
//   scene.add(p.root)                 // not needed when opts.parent is given
//   yaw follows the player's convention: 0 looks down -Z. pos is on the floor (for a seated person: the floor right under the hips).
//   anim   idle | talk | listen | think | sit | sit_table | lean | work | work_table | drink | documents | clipboard | wave | shrug | nod | crouch | walk | stroll | float,
//          or any raw clip name from assets/people/anim_*.json. Families (idle, talk, listen, sit...) pick and cross-fade variants for ever.
//   seat   true, or the seat height in metres (0.48 default): hips are put on it, feet stay on the floor.
//   probe  from engine.captureProbe: the person is lit by the room. p.setProbe(probe) later. Real-time lights add to it.
//   suit   true: the same person in a pressure suit.     ground  (x,z)=>y for terrain
//   drink  true | false | 'tea' | 'beer' | 'whisky': a glass in the right hand, sipped now and then. Default: everyone who sits at a table (sit_table) or plays 'drink'.
//   table  height of the table top above pos (0.75), where a seated drinker puts the glass down
//   pose   'clasp' | 'behind' | 'polish' | 'pockets' | 'pocket' | 'crossed' | 'hip' | 'paper' | 'counter' (hands on whatever table stands in front) | 'wall' (leaning back) | 'none'.
//          What the arms do while idle. Named people have their own; bystanders pick one that suits their clothes and what stands around them. Two people close together talk in turns.
//   p.acting  a layer over the clips that people_acting.js adds: hands that reach real places, finger poses, load on body and face, hanging free in the air
// p.play(anim,{fade,loop,once})  p.lookAt(Vector3|[x,y,z]|Object3D | null = automatic (player when near) | false = never)   p.talk(true|false|'text to lip-sync')
// p.walkTo([[x,y,z],...],{speed,loop,run,round}) -> Promise(when there); round: steps round people in the way; p.stopFor = (pos, yaw) => true makes a walker wait   p.stop()   p.face(yaw)   p.place(pos,yaw)   p.expression('smile'|'worry'|'stern'|'neutral', 0..1)
// Hair: people/hair.js draws each hair as a ribbon from the baked curves in assets/people/hair_*.bin; how many follows the size on screen. Bake again (tools/people/groom.mjs) after changing a head's shape or textures.
// People within 3 m also get a rounder outline (people/finer.js). Photograph heads all round with tools/people/heads.mjs, measure sliding feet with tools/people/still.mjs.
// p.attach(object3D,'R'|'L')  p.headPos(v)  p.dispose()      Core calls people.update(dt) every frame; scenes do not need to.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { basePatch, applyProbe } from '../core/shading.js';
import { loadHair, makeHairMesh, hairUniforms, hairDetail, hairSwing, hairVertexHead, hairProject } from './people/hair.js';
import { finer } from './people/finer.js';
import { withScalp } from './people/scalp.js';
import { HATS, hatShape } from './people/hat.js';
import { zones, suitUp } from './people/dye.js';
import { hem } from './people/billow.js';
import { Life } from './people/life.js';

const P = (name, sk, o = {}) => ({ name, sk, scale: 1, expr: {}, dust: 0, ...o });
export const PEOPLE = {
  teo: P('Teo Brandt', 'm', { scale: 0.99, pose: 'counter', side: 0.8, expr: { MouthSmileLeft: 0.12, MouthSmileRight: 0.08, EyeSquintLeft: 0.06, EyeSquintRight: 0.05 } }),
  marguerite: P('Marguerite Oyelaran', 'f', { scale: 1.0, expr: { MouthSmileLeft: 0.16, MouthSmileRight: 0.14, EyeSquintLeft: 0.08, EyeSquintRight: 0.08 } }),
  pavlenko: P('Sergeant Pavlenko', 'm', { scale: 1.02, dust: 0.4, expr: { BrowDownLeft: 0.24, BrowDownRight: 0.2, MouthPressLeft: 0.25, MouthPressRight: 0.25 }, pose: 'behind', side: 0.25 }),
  lida: P('Lida', 'f', { scale: 0.99, expr: { MouthSmileLeft: 0.2, MouthSmileRight: 0.08, BrowOuterUpLeft: 0.12 }, pose: 'polish', side: -1 }),
  whitlock: P('Daniel Whitlock', 'm', { scale: 1.0, expr: { MouthSmileLeft: 0.06, MouthSmileRight: 0.16, EyeSquintLeft: 0.10, EyeSquintRight: 0.07 }, drink: 'whisky' }),
  anton: P('Anton Gorev', 'm', { scale: 1.01, dust: 0.42, expr: { EyeSquintLeft: 0.34, EyeSquintRight: 0.36, BrowDownLeft: 0.16, BrowDownRight: 0.16 }, pose: 'counter', side: 0.6 }),
  vera: P('Vera Antonova Sokolova', 'f', { scale: 0.965, expr: { BrowInnerUp: 0.14, MouthPressLeft: 0.12, MouthPressRight: 0.12, EyeSquintLeft: 0.04, EyeSquintRight: 0.04 }, pose: 'clasp', side: 1 }),
};
['f', 'm', 'f', 'm', 'f', 'm', 'f', 'm'].forEach((s, i) => { PEOPLE['citizen_0' + (i + 1)] = P('Citizen', s, { dust: 0.25, scale: [0.98, 0.99, 1.02, 1.0, 0.97, 0.98, 0.96, 1.02][i] }); });
['m', 'f', 'm', 'm'].forEach((s, i) => { PEOPLE['crew_0' + (i + 1)] = P('Ground crew', s, { dust: 0.6 }); });
['m', 'm', 'm'].forEach((s, i) => { PEOPLE['suited_0' + (i + 1)] = P('Suited figure', s, { suited: true, v: i, dust: 1, scale: [1, 1.02, 0.97][i] }); });

const FAMILY = {
  idle: ['idle_breathe_01', 'idle_neutral_01', 'idle_breathe_02', 'idle_neutral_02', 'idle_neutral_03', 'idle_look_around_01', 'idle_neutral_05', 'idle_breathe_01', 'idle_shake_leg_01'],
  wait: ['idle_waiting_01', 'idle_neutral_01', 'idle_look_around_01', 'idle_nervous_01'],
  talk: ['gestic_talk_neutral_01', 'gestic_talk_relaxed_01', 'gestic_talk_neutral_02', 'gestic_talk_self_assured_01', 'gestic_talk_relaxed_02', 'gestic_talk_neutral_03'],
  listen: ['gestic_listen_relaxed_01', 'gestic_listen_neutral_01', 'gestic_listen_neutral_02', 'idle_breathe_01'],
  think: ['gestic_thoughtful_01', 'idle_breathe_02'],
  sit: ['sit_chair_breathe_01', 'sit_chair_idle_neutral_01', 'sit_chair_idle_relaxed_01', 'sit_chair_idle_look_around'],
  sit_think: ['sit_chair_gestic_thoughtful', 'sit_chair_breathe_01'],
  sit_table: ['sit_table_breathe_01', 'sit_table_idle_neutral_01', 'sit_table_idle_relaxed_01'],
  work: ['work_mid'], work_table: ['work_table'], drink: ['drink_idle', 'drink_drinking', 'drink_idle'], documents: ['documents_idle'], clipboard: ['documentfile_idle'],
  crouch: ['crouch_idle'], crouch_work: ['crouch_gestic'], wave: ['wave_01'], shrug: ['gestic_shrug_01'], nod: ['gestic_listen_accept_01'],
  walk: ['walk_neutral_01'], stroll: ['walk_stroll_01'], walk_slow: ['walk_slow_01'], lean: ['idle_breathe_01', 'idle_breathe_02'], float: ['idle_breathe_01'],
};
const FINGERS = [0, 1, 2, 3, 4].flatMap((k) => ['', '1', '2'].map((s) => `Finger${k}${s}`));
const STANDING = /^(idle|wait|talk|listen|think|drink|nod|shrug|wave|clipboard|documents)$/, HABIT = /^(idle|wait|listen)$/;
const ONCE = new Set(['wave', 'shrug', 'nod', 'gestic_listen_accept_01', 'gestic_shrug_01', 'wave_01']);
export const ANIMS = Object.keys(FAMILY);

const BASE = new URL('../../assets/people/', import.meta.url).href;
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
const people = new Set(), glbs = new Map(), anims = new Map();
let engine = null, ctxRef = null, clock = 0, frame = 0;
const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), sstep = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), wrapA = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
const V = () => new THREE.Vector3(), v1 = V(), v2 = V(), v3 = V(), v4 = V(), v5 = V(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);

// ---------------------------------------------------------------- animation data
function loadAnims(sk) {
  if (!anims.has(sk)) anims.set(sk, Promise.all([fetch(BASE + `anim_${sk}.json`).then((r) => r.json()), fetch(BASE + `anim_${sk}.bin`).then((r) => r.arrayBuffer())]).then(([j, b]) => {
    const I = new Int16Array(b), nb = j.bones.length;
    for (const k in j.clips) { const c = j.clips[k]; c.name = k; c.st0 = c.off / 2; c.q0 = c.st0 + c.st.length * 4; c.p0 = c.q0 + c.n * c.dyn.length * 4; c.data = I;
      let x = 0, z = 0; for (let i = 0; i < c.n; i++) { x += I[c.p0 + i * 3]; z += I[c.p0 + i * 3 + 2]; } c.cx = x / c.n / 8000; c.cz = z / c.n / 8000; }
    return { ...j, nb };
  }));
  return anims.get(sk);
}
// write clip pose at time t into Q (nb*4) and pos (3)
function sample(c, t, Q, pos) {
  const D = c.data, s = 1 / 32767, f = ((t / c.dur) % 1 + 1) % 1 * c.n, a = Math.floor(f) % c.n, b = (a + 1) % c.n, w = f - Math.floor(f), nd = c.dyn.length;
  for (let i = 0; i < c.st.length; i++) { const o = c.st[i] * 4, k = c.st0 + i * 4; Q[o] = D[k] * s; Q[o + 1] = D[k + 1] * s; Q[o + 2] = D[k + 2] * s; Q[o + 3] = D[k + 3] * s; }
  const A = c.q0 + a * nd * 4, B = c.q0 + b * nd * 4;
  for (let i = 0; i < nd; i++) {
    const o = c.dyn[i] * 4, k = A + i * 4, l = B + i * 4; let x = D[k], y = D[k + 1], z = D[k + 2], q = D[k + 3], X = D[l], Y = D[l + 1], Z = D[l + 2], W = D[l + 3];
    if (x * X + y * Y + z * Z + q * W < 0) { X = -X; Y = -Y; Z = -Z; W = -W; }
    x += (X - x) * w; y += (Y - y) * w; z += (Z - z) * w; q += (W - q) * w; const m = 1 / Math.hypot(x, y, z, q); Q[o] = x * m; Q[o + 1] = y * m; Q[o + 2] = z * m; Q[o + 3] = q * m;
  }
  for (let i = 0; i < 3; i++) pos[i] = (D[c.p0 + a * 3 + i] * (1 - w) + D[c.p0 + b * 3 + i] * w) / 8000;
}
// what people hold is lit by the same lamp as their hands and gets the same shoulder: paper and glass right under it do not burn out
function expoUniforms(shader) { const FU = engine && engine.m?.final?.uniforms; shader.uniforms.tExpo = FU ? FU.tE : { value: null }; shader.uniforms.uAutoE = FU ? FU.uAuto : { value: 0 }; shader.uniforms.uExpo = FU ? FU.uExp : { value: 1 }; }
function propPatch(shader, r) { basePatch.call(this, shader, r); expoUniforms(shader); const glass = this.name === 'person_glass'; shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tExpo; uniform float uAutoE, uExpo;').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
  { float pX = max(uAutoE > .5 ? exp2(texture2D(tExpo, vec2(.5)).x) * uExpo : uExpo, 1e-3); const vec3 lw = vec3(.3, .55, .15); float alb = max(dot(material.diffuseColor, lw), .02), L = dot(reflectedLight.directDiffuse + reflectedLight.indirectDiffuse, lw) / alb * pX, over = 1. / (1. + max(0., L - .45) * 1.6); reflectedLight.directDiffuse *= over; reflectedLight.indirectDiffuse *= over; reflectedLight.directSpecular *= over;
    ${glass ? 'float fr = pow(1. - saturate(abs(dot(geometryNormal, geometryViewDir))), 3.); reflectedLight.directDiffuse *= .25; reflectedLight.indirectDiffuse *= .35; diffuseColor.a = clamp(.05 + .55 * fr, 0., 1.); float sp = dot(reflectedLight.directSpecular + reflectedLight.indirectSpecular, lw) * pX; diffuseColor.a = clamp(diffuseColor.a + min(sp, .5) * .5, 0., .9);' : ''} }`); }
export const prop = (m) => { m.onBeforeCompile = propPatch; m.customProgramCacheKey = () => 'person_prop' + (m.name === 'person_glass' ? 'g' : '') + (m.normalMap ? 'n' : '') + (m.userData.probeBox ? 'b' : ''); return m; };
// one glass of something: revolved tumbler, liquid inside. y = 0 at the grip.
const DRINKS = { tea: ['#7a2c08', 0.088, 0.031, 0.72], beer: ['#c07a14', 0.120, 0.034, 0.80], whisky: ['#a4500c', 0.076, 0.037, 0.36] }; let glassGeo = {}, glassMat = null, ragGeo = null, ragMat = null;
function makeGlass(kind = 'tea') {
  const [col, h, r, fill] = DRINKS[kind] || DRINKS.tea, g = new THREE.Group(), y0 = -h * 0.42, L = (a) => a.map(([x, y]) => new THREE.Vector2(x, y + y0));
  glassGeo[kind] ||= [new THREE.LatheGeometry(L([[0, 0], [r * 0.80, 0], [r * 0.86, 0.004], [r, h - 0.002], [r * 0.985, h], [r * 0.94, h - 0.002], [r * 0.80, 0.012], [0, 0.010]]), 24), new THREE.LatheGeometry(L([[0, 0.0115], [r * 0.79, 0.0125], [r * (0.80 + 0.13 * fill), h * fill], [r * 0.6, h * fill - 0.0008], [0, h * fill - 0.0008]]), 20)];
  glassMat ||= prop(new THREE.MeshStandardMaterial({ name: 'person_glass', color: '#8f9a95', roughness: 0.09, metalness: 0, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false }));
  const a = new THREE.Mesh(glassGeo[kind][0], glassMat), b = new THREE.Mesh(glassGeo[kind][1], prop(new THREE.MeshStandardMaterial({ name: 'person_drink', color: col, roughness: 0.08, transparent: true, opacity: 0.9 }))); a.renderOrder = 3; b.renderOrder = 2; b.castShadow = true; g.add(b, a); g.userData.liquid = b; return g;
}
function makeRag() { // a bar towel bunched in the fist: a gathered neck, five hanging folds that die out towards the hem, a woven check
  if (!ragGeo) { const nx = 72, ny = 20, pos = [], uv = [], idx = [], N = (x) => Math.sin(x * 1.7 + 0.6) * 0.5 + Math.sin(x * 3.1 + 2.1) * 0.3 + Math.sin(x * 5.3 + 4) * 0.2;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const a = i / nx * Math.PI * 2, r = j / ny, f = Math.sin(a * 5 + 0.9 * Math.sin(a * 2 + 1)) * 0.6 + Math.sin(a * 8 + 1.3) * 0.25, k = 0.012 + 0.034 * Math.pow(r, 0.7) * (1 + 0.55 * f * (0.35 + 0.65 * r)), drop = r * (0.105 + 0.030 * N(a * 1.0)), lean = 0.020 * r * r; pos.push(Math.cos(a) * k + lean, 0.022 - drop - 0.004 * f, Math.sin(a) * k * 0.72); uv.push(i / nx * 3.2, r * 1.15); }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; idx.push(a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); ragGeo = g;
    const c = document.createElement('canvas'), h = document.createElement('canvas'); c.width = c.height = h.width = h.height = 256; const q = c.getContext('2d'), w = h.getContext('2d'); q.fillStyle = '#a9a496'; q.fillRect(0, 0, 256, 256); q.fillStyle = 'rgba(96,34,28,.62)'; for (const x of [24, 38, 152, 166]) { q.fillRect(x, 0, 7, 256); q.fillRect(0, x, 256, 7); } const im = q.getImageData(0, 0, 256, 256), hm = w.createImageData(256, 256); for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const o = (y * 256 + x) * 4, over = ((x >> 1) + (y >> 1)) & 1, t = (over ? 1 : 0.80) * (0.90 + 0.10 * Math.sin(x * 0.7 + y * 13.1) * Math.sin(y * 0.31)); for (let k = 0; k < 3; k++) { im.data[o + k] *= t; hm.data[o + k] = over ? 190 : 80; } hm.data[o + 3] = 255; } q.putImageData(im, 0, 0); w.putImageData(hm, 0, 0);
    const T = (e, srgb) => { const t = new THREE.CanvasTexture(e); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; }; ragMat = prop(new THREE.MeshStandardMaterial({ name: 'person_rag', map: T(c, true), bumpMap: T(h), bumpScale: 0.6, roughness: 0.97, side: THREE.DoubleSide })); }
  const m = new THREE.Mesh(ragGeo, ragMat); m.castShadow = m.receiveShadow = true; return m;
}
let paperGeo = null, paperMat = null;
function makePaper() { // a folded newspaper
  if (!paperGeo) { paperGeo = new THREE.PlaneGeometry(0.17, 0.25, 8, 6); const p = paperGeo.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, 0.018 * Math.cos(p.getX(i) * 14) + 0.012 * Math.sin(p.getY(i) * 11)); paperGeo.computeVertexNormals(); const c = document.createElement('canvas'); c.width = 512; c.height = 752; const g = c.getContext('2d'); g.scale(2, 2); g.fillStyle = '#a8a08b'; g.fillRect(0, 0, 256, 376); g.fillStyle = '#2a2824'; g.font = '700 34px Georgia,serif'; g.textAlign = 'center'; g.fillText('MERIDIAN', 128, 40); g.fillRect(14, 50, 228, 2); g.fillStyle = '#77716a'; g.fillRect(14, 64, 110, 92); g.fillStyle = '#201e1b'; for (let q = 0; q < 2; q++) for (let y = q ? 64 : 170; y < 360; y += 5.2) { let x = 14 + q * 118; const x1 = x + ((y * 7 | 0) % 9 === 0 ? 48 : 106); while (x < x1) { const w = 3 + ((x * 31 + y * 17 | 0) % 9); g.fillRect(x, y, Math.min(w, x1 - x), 2.2); x += w + 2.2; } } g.fillStyle = '#55504a'; g.beginPath(); g.moveTo(14, 156); g.lineTo(52, 96); g.lineTo(78, 124); g.lineTo(100, 90); g.lineTo(124, 156); g.fill(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; paperMat = prop(new THREE.MeshStandardMaterial({ name: 'person_paper', map: t, roughness: 0.92, side: THREE.DoubleSide })); }
  const m = new THREE.Mesh(paperGeo, paperMat); m.position.set(0, 0, 0); const g = new THREE.Group(); m.rotation.set(-0.5, 0.5, 0); m.position.set(-0.05, 0.06, 0.02); g.add(m); return g;
}
function mixPose(A, B, w, out, n) { // nlerp
  for (let o = 0; o < n * 4; o += 4) {
    const d = A[o] * B[o] + A[o + 1] * B[o + 1] + A[o + 2] * B[o + 2] + A[o + 3] * B[o + 3], s = d < 0 ? -w : w, k = 1 - w;
    const x = A[o] * k + B[o] * s, y = A[o + 1] * k + B[o + 1] * s, z = A[o + 2] * k + B[o + 2] * s, q = A[o + 3] * k + B[o + 3] * s, m = 1 / (Math.hypot(x, y, z, q) || 1);
    out[o] = x * m; out[o + 1] = y * m; out[o + 2] = z * m; out[o + 3] = q * m;
  }
}

// ---------------------------------------------------------------- shading
let detailTex = null;
function detail() { // tiling normals: rg = skin pores and fine creases, ba = woven cloth
  if (detailTex) return detailTex;
  const N = 256, h = new Float32Array(N * N), c = new Float32Array(N * N); let s = 7; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const pts = []; for (let i = 0; i < 900; i++) pts.push([R() * N, R() * N, 0.6 + R() * 1.1, 1.6 + R() * 2.2]);
  for (const [px, py, d, r] of pts) for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) { const X = (Math.floor(px) + x + N) % N, Y = (Math.floor(py) + y + N) % N, q = Math.hypot(x, y) / r; h[Y * N + X] -= d * Math.exp(-q * q * 1.4); }
  for (let i = 0; i < 260; i++) { let x = R() * N, y = R() * N, a = R() * 6.28; for (let k = 0; k < 26; k++) { x += Math.cos(a); y += Math.sin(a); a += (R() - 0.5) * 0.5; h[((y | 0) + N * 4) % N * N + (((x | 0) + N * 4) % N)] -= 0.35; } }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N * Math.PI * 64, w = y / N * Math.PI * 64, over = Math.sin(u / 2) * Math.sin(w / 2) > 0; c[y * N + x] = (over ? Math.abs(Math.sin(u)) : Math.abs(Math.sin(w))) * 0.9 + R() * 0.35; }
  const d = new Uint8Array(N * N * 4), g = (a, x, y) => a[((y + N) % N) * N + ((x + N) % N)];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const o = (y * N + x) * 4; [[h, 60], [c, 46]].forEach(([a, k], i) => { d[o + i * 2] = clamp(128 + (g(a, x - 1, y) - g(a, x + 1, y)) * k, 0, 255); d[o + i * 2 + 1] = clamp(128 + (g(a, x, y - 1) - g(a, x, y + 1)) * k, 0, 255); }); }
  detailTex = new THREE.DataTexture(d, N, N); detailTex.wrapS = detailTex.wrapT = THREE.RepeatWrapping; detailTex.minFilter = THREE.LinearMipmapLinearFilter; detailTex.magFilter = THREE.LinearFilter; detailTex.generateMipmaps = true; detailTex.anisotropy = 4; detailTex.needsUpdate = true;
  return detailTex;
}
function personPatch(shader, r) {
  basePatch.call(this, shader, r); const U = this.userData; shader.uniforms.tDetail = { value: detail() }; shader.uniforms.uDust = U.uDust; shader.uniforms.uAccent = U.accent || { value: new THREE.Color(1, 1, 1) }; shader.uniforms.uEyeWet = { value: 1 }; expoUniforms(shader); // the camera's own exposure, so that faces can be kept readable
  const C = THREE.ShaderChunk, head = U.part === 'head', hairCards = U.part === 'opacity', cards = U.part === 'cards', strandsOn = U.part === 'strands';
  if (strandsOn) { Object.assign(shader.uniforms, U.hair); shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAO;' + hairVertexHead).replace('#include <beginnormal_vertex>', 'hairPoint(); vec3 objectNormal = hNor;').replace('#include <begin_vertex>', 'vec3 transformed = hPos; vAO = vec3(mix(uHk.z, 1., vHq.y) * mix(.62, 1., smoothstep(0., .35, vHq.x)), 1.6, vHq.z);').replace('#include <project_vertex>', hairProject); }
  else shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 _ao; varying vec3 vAO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAO = _ao;' + (hairCards && U.uHair ? '\ntransformed += uHair.xyz * uHairC.w * smoothstep(.45, 1.15, length((position - uHairC.xyz) / max(uHairC.w, 1e-5)));' : ''));
  if (head) { shader.uniforms.uUnder = U.under || { value: new THREE.Vector2(0, 1) }; shader.uniforms.uHairC = U.hairC || { value: new THREE.Color(0, 0, 0) }; shader.uniforms.uCrown = U.crown || { value: new THREE.Vector2(0, -.05) }; shader.uniforms.uLook = U.look || { value: new THREE.Vector3(0, 1, 1) }; shader.vertexShader = shader.vertexShader.replace('attribute vec3 _ao;', 'attribute vec3 _ao; attribute float _hw; uniform vec2 uUnder; varying float vHw;').replace('vAO = _ao;', 'vAO = _ao; vHw = _hw; transformed -= objectNormal * uUnder.x * min(_hw, 1.); if (_hw > 1.5) transformed = vec3(0.);'); }
  if (head) { shader.uniforms.uEyeC = U.eyeC || { value: new THREE.Vector4(0, 0, 0, 0) }; shader.uniforms.uHeadB = U.headB || { value: 0 }; // where on the ball a point lies as the lids see it, whichever way the eye looks
    shader.vertexShader = shader.vertexShader.replace('attribute float _hw;', 'attribute float _hw; uniform vec4 uEyeC; uniform int uHeadB; varying vec3 vLid;').replace('#include <project_vertex>', `vLid = vec3(9.);
      #ifdef USE_SKINNING
        if (uEyeC.w > 0. && uv.y > .8) { mat4 hB = bindMatrixInverse * getBoneMatrix(float(uHeadB)) * bindMatrix; vec3 q0 = transpose(mat3(hB)) * (transformed - hB[3].xyz) / max(dot(hB[0].xyz, hB[0].xyz), 1e-9); vLid = (vec3(abs(q0.x - uEyeC.x), q0.y, q0.z) - vec3(uEyeC.w, uEyeC.yz)) * uUnit; }
      #endif
      #include <project_vertex>`).replace('uniform int uHeadB;', 'uniform int uHeadB; uniform float uUnit;'); shader.uniforms.uUnit = U.unit || { value: 1 }; }
  if (cards) { shader.uniforms.tStrand = { value: strands() }; shader.vertexShader = shader.vertexShader.replace('attribute vec3 _ao;', 'attribute vec3 _ao; attribute vec3 _dir; attribute vec2 _st; varying vec3 vDir; varying vec2 vSt;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vSt = _st; vDir = _dir;
      #ifdef USE_SKINNING
        vDir = vec4(skinMatrix * vec4(vDir, 0.)).xyz;
      #endif
      vDir = normalMatrix * vDir;`); }
  if (hairCards && U.uHair) { shader.uniforms.uHair = U.uHair; shader.uniforms.uHairC = U.uHairC; shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 uHair, uHairC;'); } // loose ends that lift and swing: people_acting.js
  const wrap = strandsOn ? `
    { // one hair: light runs over it three ways (B. Karis' fit of Marschner's measurements): off the surface, through it, and once round the inside
      vec3 hL = directLight.direction, hV = geometryViewDir; float sl = clamp(dot(pTan, hL), -1., 1.), sv = clamp(dot(pTan, hV), -1., 1.), cl = sqrt(max(1. - sl * sl, 1e-4)), cv = sqrt(max(1. - sv * sv, 1e-4)); vec3 Lp = hL - pTan * sl, Vp = hV - pTan * sv; float cphi = clamp(dot(Lp, Vp) / (cl * cv), -1., 1.), nl = dot(geometryNormal, hL), open = saturate(nl * .75 + .30), sh = vHq.z * .10, x = sl + sv;
      float vh = saturate(dot(normalize(hL + hV), hV)), F = .046 + .954 * pow(1. - vh, 5.); vec3 hc = max(material.diffuseColor, vec3(.002));
      float mR = exp(-pow((x + .07 + sh) / .12, 2.) * .5) * 3.32, mT = exp(-pow((x - .035 + sh) / .20, 2.) * .5) * 1.99, mI = exp(-pow((x - .14 + sh) / .30, 2.) * .5) * 1.33;
      vec3 S = vec3(mR * .25 * sqrt(max(.5 + .5 * cphi, 0.)) * F) * open + sqrt(hc) * mT * exp(-3.65 * cphi - 3.98) * .55 * saturate(nl * .5 + .55) + hc * mI * exp(17. * cphi - 16.78) * .8 * open;
      reflectedLight.directSpecular += directLight.color * S * cl * uHgloss * (1. - .55 * vHq.w);
      reflectedLight.directDiffuse += directLight.color * material.diffuseColor * RECIPROCAL_PI * open * open * mix(1., cl, .7) * 1.15;
    }` : `
    { float pV = saturate(dot(geometryNormal, geometryViewDir)); vec3 pHv = normalize(directLight.direction + geometryViewDir);
    #ifdef HAIR
      float pHr = 1.;
    #else
      float pHr = pHair;
    #endif
      if (pHr > .01) { // strands: wrapped diffuse and two shifted highlights along the hair (Kajiya-Kay / Marschner look)
        float tl = dot(pTan, pHv), s1 = pow(saturate(1. - (tl - .10) * (tl - .10)), 90.), s2 = pow(saturate(1. - (tl + .14) * (tl + .14)), 26.), nl = saturate(dot(geometryNormal, directLight.direction) * .65 + .35);
        reflectedLight.directSpecular += pHr * nl * directLight.color * (vec3(.0035) * s1 + material.diffuseColor * .075 * s2);
      }
    #ifdef HAIR
      reflectedLight.directDiffuse += (saturate(dot(geometryNormal, directLight.direction) * .7 + .3)) * .85 * directLight.color * BRDF_Lambert(material.diffuseColor);
    #else
      float pN = dot(geometryNormal, directLight.direction), pN0 = dot(pSmooth, directLight.direction); // red light travels furthest: it sees the smooth normal, blue sees the pores
      vec3 pW = vec3(.120, .072, .056) * pSkin + .03; vec3 pNs = mix(vec3(pN), vec3(pN0), vec3(.62, .42, .28) * pSkin);
      vec3 pI = clamp((pNs + pW) / ((1. + pW) * (1. + pW * .5)), 0., 1.); pI = mix(pI, pI * pI * (3. - 2. * pI), .2);
      reflectedLight.directDiffuse += pI * (1. - .10 * pSkin) * directLight.color * BRDF_Lambert( material.diffuseColor );
      reflectedLight.directDiffuse += directLight.color * material.diffuseColor * vec3(.032, .009, .005) * pSkin * exp(-pow((pN0 + .02) * 5.5, 2.)) * RECIPROCAL_PI; // blood shows where light turns to shadow
      reflectedLight.directDiffuse += directLight.color * vec3(.20, .045, .022) * pThin * pSkin * RECIPROCAL_PI * saturate(-pN0) * .5; // light through ears and nostrils
      if (pSkin > .1 && pEye < .5) { float hn = saturate(dot(geometryNormal, pHv)); reflectedLight.directSpecular += pSkin * saturate(pN) * directLight.color * .006 * pow(hn, 12.); } // oily second lobe
      reflectedLight.directDiffuse += directLight.color * material.diffuseColor * RECIPROCAL_PI * (1. - pSkin) * (1. - pMetal) * .35 * pow(max(1. - pV, 0.), 4.) * saturate(pN * .7 + .3);
    #endif
    }`;
  let phys = C.lights_physical_pars_fragment; if (strandsOn) phys = phys.replace(/reflectedLight\.directSpecular \+= irradiance \* BRDF_GGX[^;]*;/, ''); const i0 = phys.indexOf('#ifdef LM_FULL'), i1 = phys.indexOf('#endif', i0) + 6;
  phys = i0 > 0 ? phys.slice(0, i0) + wrap + phys.slice(i1) : phys;
  const nm = C.normal_fragment_maps.replace('mapN.xy *= normalScale;', `mapN.xy *= normalScale;
    { float dz = length(vViewPosition); float nearK = 1. - smoothstep(1.2, 4.0, dz);
      if (nearK > .001) { vec4 dt = texture2D(tDetail, vNormalMapUv * ${head ? '22.' : '26.'}) * 2. - 1.; vec2 dw = texture2D(tDetail, vNormalMapUv * ${head ? '9.' : '11.'}).rg * 2. - 1.;
        mapN.xy += ((dt.xy * .26 + dw * .20) * pSkin * (1. - pEye) + dt.zw * .30 * (1. - pSkin) * (1. - pEye) * (1. - pHead) * (1. - pMetal)) * nearK; } 
      mapN.xy *= 1. - pEye;${head ? ' mapN.xy *= 1. - .8 * pFlat;' : ''} pSmooth = normalize(tbn * vec3(mapN.xy * .25, 1.)); pTan = normalize(tbn[1] + tbn[0] * mapN.x * .8);
      if (pEye > .5) { float rr = length(pIris); mapN.xy = pIris * .34 * (1. - smoothstep(.75, 1.25, rr)); mapN.z = 1.; } }`);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform sampler2D tDetail, tExpo; uniform float uAutoE, uExpo; uniform float uDust; uniform vec3 uAccent; varying vec3 vAO; float pSkin = 0., pEye = 0., pMetal = 0., pHair = 0., pThin = 0., pMouth = 0., pWet = 0.; vec3 pTan = vec3(0., 1., 0.), pSmooth = vec3(0., 0., 1.); vec2 pIris = vec2(9.); const float pHead = ' + (head ? '1.' : '0.') + `;
#define LID_U .0040
#define LID_L .0052
      float ph2(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float pvn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(ph2(i), ph2(i+vec2(1,0)), f.x), mix(ph2(i+vec2(0,1)), ph2(i+vec2(1,1)), f.x), f.y); }`)
    .replace('#include <common>', strandsOn ? '#include <common>\nvarying vec3 vDir, vCol; varying vec4 vHq; uniform vec4 uHw;\n#define uHgloss uHw.w' : head ? '#include <common>\nuniform vec2 uUnder; uniform vec3 uHairC, uLook; uniform vec2 uCrown; varying float vHw; varying vec3 vLid; vec3 hairTone(vec3 c){ vec3 g = vec3(dot(c, vec3(.3, .55, .15))) * vec3(1.04, 1., .93); return mix(mix(g, c, uLook.y) * uLook.z, vec3(.30, .29, .27), uLook.x * .45); } float pLid = 1., pFlat = 0., pCloth = 0.;' : '#include <common>')
    .replace('#include <common>', cards ? '#include <common>\nuniform sampler2D tStrand; varying vec3 vDir; varying vec2 vSt;' : '#include <common>')
    .replace('#include <map_fragment>', cards ? `#include <map_fragment>
      { vec4 sq = texture2D(tStrand, vSt); diffuseColor.a = sq.a * (1. + .35 * smoothstep(.8, 3., length(vViewPosition))); diffuseColor.rgb *= (.62 + .75 * sq.r) * mix(.62, 1.12, smoothstep(1., .25, vSt.y)) * (.78 + .5 * vAO.z); pTan = normalize(vDir); }` : strandsOn ? 'diffuseColor.rgb = vCol * mix(.80, 1.06, smoothstep(0., .5, vHq.x)); pTan = normalize(vDir);' : '#include <map_fragment>')
    .replace('#include <lights_physical_pars_fragment>', phys)
    .replace('#include <metalnessmap_fragment>', strandsOn ? '#include <metalnessmap_fragment>' : `#include <metalnessmap_fragment>
      #ifdef USE_METALNESSMAP
        pMetal = metalnessFactor;
        #ifndef NOSKIN
          pSkin = texelMetalness.r;
        #endif
      #endif
      ${U.chest ? `if (abs(vMapUv.x - .5) < .05 && abs(vMapUv.y - .552) < .065) { const vec3 lw = vec3(.33); vec3 lo = texture2D(map, vec2(.5, .550), 3.).rgb; diffuseColor.rgb = mix(diffuseColor.rgb, lo * vec3(.83, .74, .66) * clamp(diffuseColor.rgb / max(texture2D(map, vMapUv, 3.).rgb, vec3(.004)), .92, 1.06), step(.5, pSkin)); } // the skin in the neckline: one colour` : ''}
      ${head ? `pEye = (1. - step(.5, vHw)) * (1. - smoothstep(.98, 1.04, length((vMapUv - vec2(.263, .932)) / vec2(.085, .095))));
        if (pEye > 0.) { vec2 e = (vMapUv - vec2(.263, .932)) / .0178; float rr = length(e); pIris = e; roughnessFactor = mix(roughnessFactor, mix(.05, .16, smoothstep(1.0, 1.3, rr)), pEye); pSkin *= 1. - pEye;
          float lx = vLid.x / .0132, arch = max(1. - lx * lx, 0.), hu = LID_U * arch - vLid.y, hl = vLid.y + LID_L * arch; // how far below the upper lid, above the lower one
          pLid = mix(.16, 1., smoothstep(-.0008, .0046, hu)) * mix(.55, 1., smoothstep(-.0005, .0022, hl)) * mix(.45, 1., smoothstep(1.02, .62, abs(lx)));
          { float li = dot(diffuseColor.rgb, vec3(.33)), in_ = pEye * (1. - smoothstep(.98, 1.08, rr)); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(li), diffuseColor.rgb, .78) * mix(1., .50, smoothstep(.04, .22, li)) * (1. - .62 * smoothstep(.70, .98, rr)), in_); diffuseColor.rgb *= 1. - .38 * pEye * smoothstep(1.22, 1.02, rr) * smoothstep(.98, 1.06, rr); } // no iris shines: light eyes are grey-blue with a dark, soft rim that runs out into the white
          vec3 ball = mix(vec3(.560, .515, .485), vec3(.50, .335, .30), smoothstep(.55, 1., abs(lx))); // never paper white; pink towards the corners
          diffuseColor.rgb *= mix(vec3(1.), mix(ball, vec3(1.), 1. - smoothstep(.92, 1.10, rr)) * mix(vec3(pLid * pLid, pLid * pLid, pLid * pLid) + vec3(.05, .012, .008) * (1. - pLid), vec3(pLid), .4), pEye); diffuseColor.rgb *= 1. - .42 * pEye * smoothstep(1.2, 2.8, length(vViewPosition)) * (1. - smoothstep(.95, 1.2, rr)); } // the upper lid shades the ball; a few pixels wide, pupil and rim run together into one dark spot
        pHair = (1. - pSkin) * (1. - pEye) * step(vMapUv.y, .6) * smoothstep(.10, .2, abs(vMapUv.x - .5) + max(0., .2 - vMapUv.y)); pThin = smoothstep(.225, .25, abs(vMapUv.x - .5)) * (1. - smoothstep(.29, .31, abs(vMapUv.x - .5))) * smoothstep(.26, .30, vMapUv.y) * (1. - smoothstep(.42, .45, vMapUv.y));
        ${U.long || U.side ? `if (vMapUv.y < .6 && pEye < .5) { // no painted hair is left on a head whose hair is grown: what the picture has there turns to skin, with its pores; under the jaw and on the neck it takes the shade of what lies round it
          vec3 ck = texture2D(map, vec2(.532, .222), 5.).rgb, md = texture2D(map, vMapUv, 2.5).rgb; float oval = length((vMapUv - vec2(.5, .335)) / vec2(.150, .165)), cw = max(smoothstep(.80, .45, pSkin) * smoothstep(.88, 1.0, oval), max(smoothstep(.248, .228, vMapUv.y), smoothstep(.100, .114, abs(vMapUv.x - .5)) * smoothstep(.33, .30, vMapUv.y))); { float sc = 1. - md.b / max(md.r, .01), sk = 1. - ck.b / max(ck.r, .01); cw = max(cw, smoothstep(.92, .72, sc / max(sk, .05)) * smoothstep(.80, .92, oval) * smoothstep(.36, .30, vMapUv.y)); } float sb = smoothstep(.100, .120, abs(vMapUv.x - .5)) * smoothstep(.200, .184, abs(vMapUv.x - .5)) * smoothstep(.46, .41, vMapUv.y) * smoothstep(1.0, .88, dot(md, vec3(.33)) / max(dot(ck, vec3(.33)), .004)); cw = ${U.long ? 'max(max(cw, sb), smoothstep(.80, .66, dot(md, vec3(.33)) / max(dot(ck, vec3(.33)), .004)) * max(smoothstep(.112, .125, abs(vMapUv.x - .5)), smoothstep(.215, .200, vMapUv.y)) * smoothstep(.36, .32, vMapUv.y))' : 'sb * smoothstep(.29, .32, vMapUv.y)'};
          cw = mix(cw, smoothstep(.08, .40, cw), smoothstep(.06, .08, abs(vMapUv.x - .5)) * smoothstep(.40, .34, vMapUv.y) * step(.80, oval)); float dt0 = mix(.05, .15, smoothstep(.5, .9, pSkin)), nk = smoothstep(.36, .44, vMapUv.y);
          vec3 lk = ck * mix(1., clamp(dot(texture2D(map, vMapUv, mix(5., 6.5, nk)).rgb, vec3(.33)) / max(dot(ck, vec3(.33)), .004) * mix(1., .80, nk), mix(.85, .45, nk), 1.1), mix(.6, 1., nk)) * clamp(diffuseColor.rgb / max(md, vec3(.002)), 1. - dt0, 1. + dt0); diffuseColor.rgb = mix(diffuseColor.rgb, lk, cw); pSkin = mix(pSkin, 1., cw); pHair *= 1. - cw; roughnessFactor = mix(roughnessFactor, mix(.52, .68, nk), cw); pFlat = cw; }` : ''}
        ${U.nape ? 'if (abs(vMapUv.x - .5) > .30 && vMapUv.y < .32) { const vec3 lw = vec3(.3, .55, .15); float lm = dot(texture2D(map, vMapUv, 4.5).rgb, lw), k = smoothstep(.30, .36, abs(vMapUv.x - .5)) * smoothstep(.32, .29, vMapUv.y); diffuseColor.rgb *= mix(1., clamp(.20 / max(lm, .01), .8, 2.1), k); } /* the band of the old hat was painted on the back of this head */' : ''}
        { float un = ${U.long ? 'smoothstep(.10, .85, vHw) * (1. - pEye)' : 'vHw * (1. - pEye) * (1. - .85 * pSkin * (1. - smoothstep(.5, .95, vHw)))'} * (1. - smoothstep(9., 20., length(vViewPosition))); if (vHw > .5 && vMapUv.x < .36 && length((vMapUv - vec2(.263, .932)) / vec2(.090, .100)) < 1.05) diffuseColor.rgb = uHairC * .9; /* a bun whose sheet lies under the eyeball's picture */ ${U.long ? `{ vec2 cd = (vMapUv - vec2(.532, .205)) * 5. - uCrown; float an = atan(cd.x, cd.y + 1e-5), st = 0.; for (int q = 0; q < 3; q++) { float fr = 40. * exp2(float(q)); st += sin(an * fr + float(q) * 7. + 3. * sin(an * fr * .37)) * .33; } st = mix(.5, .5 + .5 * st, smoothstep(.0, .012, length(cd))); // the hairs start all round the crown: streaks, not a bald colour
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(uHairC, vec3(.40, .39, .37), uLook.x * step(.55, st)) * mix(.38, .95, st), un * .92); }` : 'diffuseColor.rgb = mix(diffuseColor.rgb, uHairC * clamp(dot(diffuseColor.rgb, vec3(.33)) / max(dot(uHairC, vec3(.33)), .004), .5, 1.5), un * .75) * mix(1., uUnder.y, un); if (un > .2 && diffuseColor.g > diffuseColor.r * 1.02) diffuseColor.rgb = uHairC * .5; diffuseColor.rgb = mix(diffuseColor.rgb, hairTone(diffuseColor.rgb), max(pHair, un));'} roughnessFactor = mix(roughnessFactor, 1., un); pSkin *= 1. - un; }
        #ifdef USE_MAP
          if (vMapUv.y < .6 && pSkin > .3 && vHw < .3) { vec3 fk = texture2D(map, vec2(.532, .222), 5.).rgb; float rg = (diffuseColor.r / max(diffuseColor.g, .004)) / max(fk.r / max(fk.g, .004), .3), cheek = smoothstep(.30, .33, vMapUv.y) * smoothstep(.425, .40, vMapUv.y) * smoothstep(.07, .10, abs(vMapUv.x - .5)); diffuseColor.r *= mix(1., min(1., (1.10 + .3 * (max(rg, 1.10) - 1.10)) / max(rg, .1)), cheek); } // less rouge
        #endif
        ${U.visor ? 'if (vMapUv.x > .50 && vMapUv.x < .648 && vMapUv.y > .68 && vMapUv.y < .91) { float vn = pvn(vMapUv * 700.); diffuseColor.rgb = vec3(.010, .010, .011); roughnessFactor = .20 + .10 * vn * pvn(vMapUv * 90.); pFlat = 1.; } else if (vMapUv.x > .36 && vMapUv.y > .6 && vHw < .5) { roughnessFactor = max(roughnessFactor, .92); pCloth = 1.; }' : ''}
        if (vMapUv.x < .20 && vMapUv.y > .585 && pEye < .5 && pSkin < .5) { pMouth = 1.; vec3 o = diffuseColor.rgb; float lu = dot(o, vec3(.35, .5, .15)), side = abs(vMapUv.y - .811) / .079, arc = step(side, 1.) * step(vMapUv.x, .139); // teeth, tongue and gums, each with its own wetness; what lies further back gets less light through the lips
          float tg = 1. - smoothstep(.82, 1.02, length((vMapUv - vec2(.067, .8115)) / vec2(.031, .0285))), th = arc * (1. - tg) * smoothstep(.34, .60, o.g / max(o.r, .004)) * smoothstep(.010, .045, lu), front = 1. - .72 * smoothstep(.25, .95, side);
          vec3 gum = vec3(.27, .070, .060) * clamp(.35 + 3.2 * lu, .3, 1.) * (arc > .5 ? .85 * front : .34), tongue = vec3(.30, .098, .088) * mix(1., .22, smoothstep(.045, .094, vMapUv.x)) * (.80 + 1.6 * lu), tooth = vec3(.42, .37, .295) * clamp(.30 + 1.35 * sqrt(max(lu, 0.)), .3, 1.05) * front;
          diffuseColor.rgb = mix(mix(gum, tongue, tg), tooth, th); pWet = max(th * front, tg * .8 * (1. - smoothstep(.05, .085, vMapUv.x))); roughnessFactor = mix(.42, .22, th); }
        { vec2 ld = vec2((abs(vMapUv.x - .5) - .0705) / .0285, (vMapUv.y - .2835) / .0165); float lr = length(ld), up = smoothstep(1.6, 1.2, lr) * smoothstep(.05, -.25, ld.y); // the upper lid is dry skin: it stretches over the ball in a blink
          roughnessFactor = mix(roughnessFactor, max(roughnessFactor, .56), up); 
          #ifdef USE_MAP
            { vec3 ck = texture2D(map, vec2(.532, .222), 5.).rgb; float q = clamp(dot(diffuseColor.rgb, vec3(.3, .55, .15)) / max(dot(ck, vec3(.3, .55, .15)), .004), .002, 1.2); diffuseColor.rgb = mix(diffuseColor.rgb, ck * vec3(1., .93, .90) * pow(q, .38) * .92, up * .85); }
          #endif
          #ifdef USE_MAP
            { float ring = smoothstep(2.6, 1.6, lr) * smoothstep(.62, .85, lr) * smoothstep(.45, .0, ld.y); if (ring > .01) { vec3 ck = texture2D(map, vec2(.532, .222), 5.).rgb; const vec3 lw = vec3(.3, .55, .15); float q = clamp(dot(diffuseColor.rgb, lw) / max(dot(ck, lw), .004), .002, 1.2); diffuseColor.rgb = mix(diffuseColor.rgb, ck * pow(q, .42) * .94, ring * .85); } } // the painted black crease: skin again
          #endif
        }` : ''}
      ${U.part === 'hat' ? `{ // moulded plastic that has been worn: fine scuffs all over, a few long scratches, dirt under the ribs
        float n1 = pvn(vMapUv * 6.), n2 = pvn(vMapUv * vec2(150., 22.) + n1 * 5.), n3 = pvn(vMapUv * vec2(26., 190.)), sc = smoothstep(.80, .97, max(n2, n3) * (.72 + .4 * n1)) * vAO.z; diffuseColor.rgb *= .92 + .12 * n1; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.3, .55, .15))) * .7 + .06, sc * .30); roughnessFactor = mix(.72, .30 + .16 * n1 + .25 * sc, step(.5, vAO.z)); }` : ''}
      ${U.suit ? `{ // a worked suit: dust caked to the knee, a film above it, more in the folds and under every edge
        ${U.part === 'hard' ? `float cd = floor(vAO.z + .002), rg = fract(vAO.z + .002) ; float bScr = step(7.5, cd), bLmp = step(3.5, mod(cd, 8.)), bAcc = step(1.5, mod(cd, 4.)), bMet = mod(cd, 2.);
          diffuseColor.rgb *= mix(vec3(1.), uAccent, bAcc); metalnessFactor = bMet; pMetal = bMet; roughnessFactor = clamp(rg * (.62 + .66 * roughnessFactor), .05, 1.); totalEmissiveRadiance += vec3(1., .88, .68) * bLmp * 1.4 + vec3(.05, .16, .10) * bScr;` : ''}
        float n1 = pvn(vMapUv * 9.), n2 = pvn(vMapUv * 41.), n3 = pvn(vMapUv * 170.), y = vAO.y + (n1 - .5) * .26 + (n2 - .5) * .22 + (n3 - .5) * .10; float cav = ${U.part === 'fabric' ? 'texelMetalness.r' : '.45'};
        float low = smoothstep(.62, .16, y) * ${U.part === 'hard' ? '(.62 + .38 * n2)' : '1.'}, film = .20 + .22 * n1 + .30 * smoothstep(.75, .35, vAO.x), dk = uDust * clamp(low * (.40 + .55 * n2 + .45 * cav) + film * (.35 + .9 * smoothstep(.45, .8, cav)) + smoothstep(.72, .95, n3) * .10, 0., .86) ${U.part === 'visor' ? '* .22 + smoothstep(1.62, 1.55, vAO.y) * .20 * uDust' : ''};
        ${U.part === 'visor' ? 'float sm = smoothstep(.48, .86, pvn(vMapUv * vec2(34., 9.)) * .6 + n1 * .4); roughnessFactor = clamp(roughnessFactor + sm * .20 + smoothstep(.80, .97, n3) * .15, .05, 1.); dk = max(dk, sm * .16 * uDust);' : ''}
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.36, .175, .095) * (.75 + .5 * n2), dk); roughnessFactor = mix(roughnessFactor, .97, dk ${U.part === 'visor' ? '* .5' : ''}); metalnessFactor *= 1. - dk ${U.part === 'visor' ? '* .6' : ''}; pMetal = metalnessFactor; }` : `{ // red Martian dust settles on boots and hems
        float dn = pvn(vMapUv * 60.) * .5 + pvn(vMapUv * 14.) * .5; float dk = uDust * .62 * smoothstep(.55, .0, vAO.y) * smoothstep(.15, .75, dn + .35 * (1. - vAO.y)) * (1. - pSkin * .6) * (1. - pHead);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.33, .15, .075), dk * .8); roughnessFactor = mix(roughnessFactor, .95, dk); }`}
      roughnessFactor = clamp(roughnessFactor + pSkin * (1. - pEye) * ((pvn(vMapUv * 330.) - .5) * .12 + (pvn(vMapUv * 90.) - .5) * .12), .04, 1.);`)
    .replace('#include <normal_fragment_begin>', hairCards || strandsOn ? C.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0') : cards ? C.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0') : C.normal_fragment_begin)
    .replace('#include <normal_fragment_maps>', nm)
    .replace('#include <lights_fragment_maps>', C.lights_fragment_maps.replace('iblIrradiance += getIBLIrradiance( geometryNormal );',
      `{ vec3 e1 = getIBLIrradiance( geometryNormal ), e2 = getIBLIrradiance( normalize(nonPerturbedNormal + geometryViewDir * .15) ); iblIrradiance += mix(e1, mix(e1, vec3(dot(e2, vec3(.3333))) * e1 / max(dot(e1, vec3(.3333)), 1e-4), vec3(.40, .26, .18)), pSkin); }`))
    .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      { float a = mix(mix(clamp(vAO.x, 0., 1.), max(vAO.x, mix(.34, .72, pWet)), pMouth), vAO.x, pEye), dz = length(vViewPosition), pNear = 1. - smoothstep(3.5, 9., dz); vec3 ac = mix(vec3(a), pow(vec3(max(a, 1e-3)), vec3(.88, .98, 1.02)), pSkin); float nv = saturate(dot(geometryNormal, geometryViewDir));
        reflectedLight.indirectDiffuse *= ac; float so = saturate(pow(nv + a, exp2(-16. * material.roughness - 1.)) - 1. + a); reflectedLight.indirectSpecular *= mix(so, 1., pEye) * ${head ? 'mix(1., pLid * pLid * .62, pEye)' : '1.'};
        reflectedLight.directDiffuse *= mix(vec3(1.), ac, .45 * (1. - pEye)); { float ks = 1. - .38 * pSkin * (1. - pEye); reflectedLight.directSpecular *= ks; reflectedLight.indirectSpecular *= ks; } reflectedLight.directSpecular *= mix(1., a, .6 * (1. - pEye));
        if (pEye > .5) { vec3 rf = reflect(-geometryViewDir, geometryNormal), w0 = normalize(vec3(-.42, .50, .76)); float cl = mix(smoothstep(.950, .975, dot(rf, w0)), smoothstep(.940, .972, dot(rf, w0)), smoothstep(.5, 1.2, dz)) * step(length(pIris), 1.3) * mix(1., .45, smoothstep(1.2, 2.6, dz)); /* from across a counter a glint must stay a point: spread over the iris it made the eye look blind */ float pXe = uAutoE > .5 ? exp2(texture2D(tExpo, vec2(.5)).x) * uExpo : uExpo; cl *= 1. - smoothstep(.10, .5, dot(reflectedLight.indirectSpecular + reflectedLight.directSpecular, vec3(.3333)) * pXe); reflectedLight.indirectSpecular += iblIrradiance * cl * .06 + vec3(1., .97, .92) * cl * .42 * pNear / max(pXe, 1e-3) + iblIrradiance * .008 * smoothstep(1.3, 2.4, length(pIris)); } // a catchlight as bright as the room allows, and the tear film
        ${U.suit ? '' : `{ // readable faces: a soft light from beside the camera, only as much as the place itself leaves missing, and a shoulder for skin right under a lamp
          float pX = max(uAutoE > .5 ? exp2(texture2D(tExpo, vec2(.5)).x) * uExpo : uExpo, 1e-3); const vec3 lw = vec3(.3, .55, .15); float alb = max(dot(material.diffuseColor, lw), .004);
          float L = dot(reflectedLight.directDiffuse + reflectedLight.indirectDiffuse, lw) / alb * pX, La = L; vec3 tone = vec3(1.);
          #if defined( USE_ENVMAP ) && defined( STANDARD ) && defined( ENVMAP_TYPE_CUBE_UV )
            vec3 amb = getIBLIrradiance(geometryViewDir) * RECIPROCAL_PI; La = max(dot(amb, lw) * pX, min(L, .5) * .6); tone = mix(tone, amb / max(dot(amb, lw), 1e-4), .55);
          #endif
          float need = (1. - smoothstep(.10, .62, La)) * pNear, wr = saturate(dot(geometryNormal, normalize(vec3(-.55, .45, .75))) * .72 + .28);
          reflectedLight.directDiffuse += material.diffuseColor * tone * need * (.04 + .41 * wr * wr) * ${U.part === 'head' || hairCards || strandsOn || U.part === 'cards' ? '1.' : 'mix(.55, 1., pSkin)'} * mix(a, 1., .35) / pX;
          float over = 1. / (1. + max(0., L - .50) * ${U.part === 'head' ? '1.7' : hairCards || cards || strandsOn ? '2.4' : '(.9 + .8 * pSkin)'}); over = mix(1., over, pNear); reflectedLight.directDiffuse *= over; reflectedLight.indirectDiffuse *= over; reflectedLight.directSpecular *= mix(over, 1., pEye); reflectedLight.indirectSpecular *= mix(over, 1., pEye);${strandsOn ? ' float sheen = dot(reflectedLight.directSpecular + reflectedLight.indirectSpecular, lw) * pX, most = .040 + .9 * alb; sheen = 1. / (1. + sheen / most * mix(.5, 1., pNear)); reflectedLight.directSpecular *= sheen; reflectedLight.indirectSpecular *= sheen; /* black hair under a near lamp shines, it does not turn grey */' : ''} }`}
        ${head ? '{ float k = 1. - .75 * pCloth; reflectedLight.directSpecular *= k; reflectedLight.indirectSpecular *= k; } reflectedLight.indirectSpecular *= 1. - mix(.85, .45, pWet) * pMouth; reflectedLight.directSpecular *= 1. - mix(.6, .2, pWet) * pMouth; if (vMapUv.y < .6) { float hk = (1. - pSkin) * (1. - pEye); reflectedLight.indirectSpecular *= 1. - .6 * hk; reflectedLight.directSpecular *= 1. - .5 * hk; }' : ''}
        #ifdef HAIR
          reflectedLight.indirectSpecular *= ${strandsOn ? '.30' : '.55'}; reflectedLight.indirectDiffuse *= 1.1;
        #else
          reflectedLight.indirectDiffuse *= 1. + (1. - pSkin) * (1. - pEye) * (1. - pMetal) * .8 * pow(max(1. - nv, 0.), 4.);
        #endif
      }`);
}
function makeMaterial(src, part, uDust) {
  const hair = part === 'opacity', glasses = part.includes('glasses');
  const m = new THREE.MeshStandardMaterial({ name: 'person_' + part, map: src.map, normalMap: src.normalMap, metalnessMap: src.metalnessMap, roughnessMap: src.roughnessMap, metalness: 1, roughness: 1, normalScale: new THREE.Vector2(1, 1) });
  if (!m.metalnessMap) { m.metalness = 0; m.roughness = hair ? 0.62 : 0.5; } // the packer drops single-colour maps: hair must not fall back to bare metal
  for (const t of [m.map, m.normalMap, m.metalnessMap]) if (t) t.anisotropy = 8;
  if (hair) { m.alphaTest = 0.32; m.alphaToCoverage = true; m.side = THREE.DoubleSide; m.defines = { ...m.defines, HAIR: '' }; }
  if (glasses) { m.transparent = true; m.side = THREE.DoubleSide; m.roughness = 0.3; m.depthWrite = false; }
  m.userData = { part, uDust }; if (hair) { m.userData.uHair = { value: new THREE.Vector4() }; m.userData.uHairC = { value: new THREE.Vector4() }; } m.onBeforeCompile = personPatch; m.customProgramCacheKey = () => 'person2_' + (part === 'head' ? 'head' + (m.userData.visor ? 'v' : '') + (m.userData.long ? 'l' : m.userData.side ? 's' : '') + (m.userData.nape ? 'n' : '')   : hair ? 'hair' : m.userData.chest ? 'chest' : 'body') + (m.userData.probeBox ? 'b' : '');
  return m;
}
const hatGeo = new Map(); let white = null;
function hatMesh(id, uDust, q) { // hard hats are built, not taken from the model
  if (!hatGeo.has(id)) { const G = [[64, 22], [20, 8]].map(([a, d]) => { const h = hatShape(HATS[id], a, d), g = new THREE.BufferGeometry(), n = h.pos.length / 3, uv = new Float32Array(n * 2); for (let i = 0; i < n; i++) { uv[i * 2] = Math.atan2(h.pos[i * 3], h.pos[i * 3 + 2]) * 0.7 + 2; uv[i * 2 + 1] = h.pos[i * 3 + 1] * 7 + Math.hypot(h.pos[i * 3], h.pos[i * 3 + 2]) * 3; } g.setAttribute('position', new THREE.Float32BufferAttribute(h.pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(h.col, 3)); g.setAttribute('_ao', new THREE.Float32BufferAttribute(h.ao, 3)); g.setIndex(h.idx); g.computeVertexNormals(); return g; }); hatGeo.set(id, G); }
  if (!white) { white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); white.needsUpdate = true; } const m = new THREE.MeshStandardMaterial({ name: 'person_hat', map: white, vertexColors: true, roughness: 0.36, metalness: 0, side: THREE.DoubleSide }); m.defines = { ...m.defines, NOSKIN: '' }; m.userData = { part: 'hat', uDust }; m.onBeforeCompile = personPatch; m.customProgramCacheKey = () => 'person2_hat' + (m.userData.probeBox ? 'b' : '');
  const [near, far] = hatGeo.get(id), o = new THREE.Mesh(near, m); o.name = 'hat'; o.quaternion.copy(q).invert(); o.castShadow = o.receiveShadow = true; o.userData = { part: 'hat', baseMat: m, nearGeo: near, farGeo: far }; return o;
}
// --- hair with an outline: small cards of strands growing out of the painted scalp, coloured by the scalp under each root
let strandTex = null;
function strands() { // four tufts side by side, roots at the bottom, tips thinning out
  if (strandTex) return strandTex; const e = document.createElement('canvas'); e.width = e.height = 256; const g = e.getContext('2d'); let s = 5; const R = () => (s = (s * 16807) % 2147483647) / 2147483647; g.clearRect(0, 0, 256, 256); g.lineCap = 'round';
  for (let c = 0; c < 4; c++) for (let i = 0; i < 13; i++) { const x = c * 64 + 12 + R() * 40, x1 = clamp(x + (R() - 0.5) * 30, c * 64 + 4, c * 64 + 60), h = 90 + R() * 160, k = 150 + R() * 105, y0 = 256 - R() * 26; for (let q = 0; q < 10; q++) { const a = q / 10, b = (q + 1) / 10, X = (t) => x + (x1 - x) * t * t; g.strokeStyle = `rgba(${k},${k},${k},${1 - 0.35 * a})`; g.lineWidth = 4.4 * (1 - 0.72 * a); g.beginPath(); g.moveTo(X(a), y0 - h * a); g.lineTo(X(b), y0 - h * b); g.stroke(); } }
  const d = g.getImageData(0, 0, 256, 256).data, o = new Uint8Array(d.length); for (let i = 0; i < d.length; i += 4) { o[i] = o[i + 1] = o[i + 2] = d[i + 3] ? d[i] : 200; o[i + 3] = d[i + 3]; }
  strandTex = new THREE.DataTexture(o, 256, 256); strandTex.flipY = false; strandTex.generateMipmaps = true; strandTex.minFilter = THREE.LinearMipmapLinearFilter; strandTex.magFilter = THREE.LinearFilter; strandTex.anisotropy = 4; strandTex.needsUpdate = true; return strandTex;
}
// len mm, w mm, n cards, lift 0..1, rough 0..1 (how unruly), comb [x,y,z] adds to the direction the hair falls
const HAIR = { anton: { len: 19, w: 10, n: 1500, lift: 0.30, comb: [-0.2, 0, 0.6], beard: true } };
const pixels = (img, N) => { const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, N, N); return g.getImageData(0, 0, N, N).data; };
function makeCards(head, file, uDust) {
  const H = HAIR[file]; if (!H?.beard) return null; const g = head.geometry, P = g.attributes.position, U = g.attributes.uv, I = g.index, mt = head.material; if (!mt.map?.image || !mt.metalnessMap?.image) return null;
  const N = 256, S = pixels(mt.metalnessMap.image, N), C = pixels(mt.map.image, N), at = (D, u, v, k) => D[(clamp(v * N | 0, 0, N - 1) * N + clamp(u * N | 0, 0, N - 1)) * 4 + k], ib = head.skeleton.boneInverses[0].elements, unit = 1 / Math.hypot(ib[0], ib[1], ib[2]); // one metre in the mesh's own (packed) units
  let sd = 77; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647, uvm = (x) => x;
  const hairAt = (u, v) => { const sk = at(S, u, v, 0) / 255, l = at(C, u, v, 0) + at(C, u, v, 1) + at(C, u, v, 2); if (v < 0.6 && sk < 0.45 && l > 18 && !(Math.hypot((u - 0.5) / 0.155, (v - 0.325) / 0.165) < 0.95)) return 1; if (H.beard && Math.abs(u - 0.5) < 0.205 && v > 0.36 && v < 0.56 && Math.abs(v - 0.415) + Math.abs(u - 0.5) * 0.2 > 0.030) { const r = at(C, u, v, 0), b = at(C, u, v, 2); return r < b * 1.62 ? 2 : 0; } return 0; };
  const tri = [], v = [0, 1, 2].map(() => new THREE.Vector3()), box = new THREE.Box3(), e1 = V(), e2 = V(), n = V(); let sum = 0;
  for (let i = 0; i < I.count; i += 3) { const a = [I.getX(i), I.getX(i + 1), I.getX(i + 2)], u = (U.getX(a[0]) + U.getX(a[1]) + U.getX(a[2])) / 3, w = (U.getY(a[0]) + U.getY(a[1]) + U.getY(a[2])) / 3; if (w > 0.6) continue; let k = 0; for (const j of a) k = Math.max(k, hairAt(U.getX(j), U.getY(j))); k = Math.max(k, hairAt(u, w)); if (!k) continue; a.forEach((j, q) => { v[q].fromBufferAttribute(P, j); }); v.forEach((q) => box.expandByPoint(q)); const A = e1.subVectors(v[1], v[0]).cross(e2.subVectors(v[2], v[0])).length() * (k === 2 ? 1.5 : 1); sum += A; tri.push([a, sum]); }
  if (tri.length < 20) return null; const top = box.max.y, cx = 0, whorl = new THREE.Vector3(cx + 0.012 / unit * 0, top, box.min.z + (box.max.z - box.min.z) * 0.32); const n0 = H.n, pos = [], nor = [], uv = [], st = [], dir = [], ao = [], si = [], sw = [], idx = [], src = []; const SI = g.attributes.skinIndex, SW = g.attributes.skinWeight, AO = g.attributes._ao, NN = g.attributes.normal, d = V(), s = V(), p = V(), q = V(), nn = V();
  for (let c = 0; c < n0; c++) {
    const t = R() * sum; let lo = 0, hi = tri.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (tri[m][1] < t) lo = m + 1; else hi = m; } const a = tri[lo][0]; let b0 = R(), b1 = R(); if (b0 + b1 > 1) { b0 = 1 - b0; b1 = 1 - b1; } const b = [1 - b0 - b1, b0, b1]; let u = 0, w = 0; p.set(0, 0, 0); n.set(0, 0, 0); a.forEach((j, k) => { u += U.getX(j) * b[k]; w += U.getY(j) * b[k]; p.x += P.getX(j) * b[k]; p.y += P.getY(j) * b[k]; p.z += P.getZ(j) * b[k]; n.x += NN.getX(j) * b[k]; n.y += NN.getY(j) * b[k]; n.z += NN.getZ(j) * b[k]; }); n.normalize();
    const kind = hairAt(u, w); if (kind !== 2) continue; const beard = kind === 2, side = clamp((top - p.y) / (0.12 / unit), 0, 1); if (H.fall) d.set(n.x * 0.35, -1, n.z * 0.2 - 0.1); else { d.subVectors(p, whorl).normalize(); if (H.comb) d.addScaledVector(e1.set(...H.comb), 1 - side); d.y -= side * 1.1; d.z -= side * 0.35; } if (beard) d.set(n.x * 0.35, -1, 0.35);
    d.x += (R() - 0.5) * 0.55; d.y += (R() - 0.5) * 0.35; d.z += (R() - 0.5) * 0.55; d.addScaledVector(n, -d.dot(n)); if (d.lengthSq() < 1e-6) continue; d.normalize(); s.crossVectors(n, d).normalize(); // hairs near the edge of the hair are shorter: the hairline fades instead of stopping
    let edge = 0; for (const [x, y] of [[0.02, 0], [-0.02, 0], [0, 0.02], [0, -0.02]]) edge += hairAt(u + x, w + y) ? 0.25 : 0; const L = (beard ? 11 : H.len * (1 - 0.35 * side * (H.fall ? 0 : 1))) * 0.001 / unit * (0.65 + 0.6 * R()) * (0.45 + 0.55 * edge), W = (beard ? 6 : H.w) * 0.0005 / unit * (0.7 + 0.6 * R()) * (0.6 + 0.4 * edge), lift = H.lift * (beard ? 1.6 : 1) * (0.5 + R()), cell = Math.floor(R() * 4) * 0.25, base = pos.length / 3, R0 = 0.095 / unit, j0 = a[b.indexOf(Math.max(...b))];
    for (let k = 0; k < 3; k++) { const f = k / 2; q.copy(p).addScaledVector(n, -0.0006 / unit).addScaledVector(d, L * f).addScaledVector(n, L * lift * f * (1 - 0.35 * f) - (L * f) ** 2 / (2 * R0)); for (const e of [-1, 1]) { pos.push(q.x + s.x * W * e, q.y + s.y * W * e, q.z + s.z * W * e); nn.copy(n).addScaledVector(s, e * 0.45).addScaledVector(d, 0.15).normalize(); nor.push(nn.x, nn.y, nn.z); uv.push(u, w); st.push(cell + 0.125 + e * 0.118, 1 - f * 0.98); dir.push(d.x, d.y, d.z); ao.push(Math.max(0.35, AO.getX(j0)), AO.getY(j0), R()); for (let x = 0; x < 4; x++) { si.push(SI.getComponent(j0, x)); sw.push(SW.getComponent(j0, x)); } src.push(j0); } }
    idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2, base + 2, base + 3, base + 4, base + 3, base + 5, base + 4);
  }
  const G = new THREE.BufferGeometry(), F = (a, k) => new THREE.BufferAttribute(new Float32Array(a), k); G.setAttribute('position', F(pos, 3)); G.setAttribute('normal', F(nor, 3)); G.setAttribute('uv', F(uv, 2)); G.setAttribute('_st', F(st, 2)); G.setAttribute('_dir', F(dir, 3)); G.setAttribute('_ao', F(ao, 3)); G.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(si), 4)); G.setAttribute('skinWeight', F(sw, 4)); G.setIndex(idx);
  if (H.beard && g.morphAttributes.position) { const D = head.morphTargetDictionary, keep = Object.keys(D).filter((k) => /Jaw|Mouth|^v_/.test(k)); G.morphAttributes.position = keep.map((k) => { const m = g.morphAttributes.position[D[k]], o = new Float32Array(src.length * 3); src.forEach((j, i) => { o[i * 3] = m.getX(j); o[i * 3 + 1] = m.getY(j); o[i * 3 + 2] = m.getZ(j); }); return new THREE.BufferAttribute(o, 3); }); G.morphTargetsRelative = true; G.userData.names = keep; }
  const M = new THREE.MeshStandardMaterial({ name: 'person_cards', map: mt.map, roughness: 0.6, metalness: 0, side: THREE.DoubleSide, alphaTest: 0.30 }); M.alphaToCoverage = true; M.defines = { ...M.defines, HAIR: '' }; M.userData = { part: 'cards', uDust }; M.onBeforeCompile = personPatch; M.customProgramCacheKey = () => 'person4_cards' + (M.userData.probeBox ? 'b' : '');
  const m = new THREE.SkinnedMesh(G, M); m.name = 'cards'; m.userData.part = 'cards'; m.bind(head.skeleton, head.bindMatrix); m.position.copy(head.position); m.quaternion.copy(head.quaternion); m.scale.copy(head.scale); if (G.userData.names) { m.morphTargetDictionary = Object.fromEntries(G.userData.names.map((k, i) => [k, i])); m.morphTargetInfluences = G.userData.names.map(() => 0); } return m;
}

// --- pressure suits: one model, three liveries. Fabric comes from the shared material library, hard parts from a small scuff texture.
const LIVERY = [['#8c2f20', '01', 'ГОРЕВ', 'sun'], ['#2c4b78', '02', 'MERIDIAN', 'line'], ['#b0742c', '03', 'CONCORD', 'line']], suitCache = new Map();
let scuff = null;
function scuffs() {
  if (scuff) return scuff; const N = 512, c = [0, 1].map(() => { const e = document.createElement('canvas'); e.width = e.height = N; return e; }), g = c.map((e) => e.getContext('2d')); let s = 11; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  g[0].fillStyle = '#f2f0ea'; g[0].fillRect(0, 0, N, N); g[1].fillStyle = 'rgb(255,150,255)'; g[1].fillRect(0, 0, N, N);
  for (let i = 0; i < 260; i++) { const x = R() * N, y = R() * N, r = 10 + R() * 60, k = R() * 0.06; for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) { [['120,92,66', k], [R() < 0.5 ? '255,230,255' : '255,90,255', k * 2]].forEach(([q, a], j) => { const d = g[j].createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r); d.addColorStop(0, `rgba(${q},${a})`); d.addColorStop(1, `rgba(${q},0)`); g[j].fillStyle = d; g[j].fillRect(x + ox - r, y + oy - r, r * 2, r * 2); }); } }
  for (let i = 0; i < 420; i++) { const x = R() * N, y = R() * N, a = R() * 6.28, l = 4 + R() * R() * 60; g.forEach((q, j) => { q.strokeStyle = j ? 'rgba(255,215,255,.5)' : `rgba(${R() < 0.6 ? '70,60,52' : '255,255,255'},${0.10 + R() * 0.22})`; q.lineWidth = 0.4 + R(); q.beginPath(); q.moveTo(x, y); q.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); q.stroke(); }); }
  scuff = c.map((e, i) => { const t = new THREE.CanvasTexture(e); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.setScalar(3); t.anisotropy = 4; if (!i) t.colorSpace = THREE.SRGBColorSpace; return t; }); return scuff;
}
function suitDecals(v) { // atlas: line patch | sun patch / name tape / number (canvas y runs down, uv v runs down too in glTF)
  const e = document.createElement('canvas'); e.width = e.height = 512; const g = e.getContext('2d'), [col, num, nm] = LIVERY[v], gold = '#d8bf82';
  const disc = (x, y, bg) => { g.fillStyle = gold; g.beginPath(); g.arc(x, y, 122, 0, 7); g.fill(); g.fillStyle = bg; g.beginPath(); g.arc(x, y, 112, 0, 7); g.fill(); g.save(); g.beginPath(); g.arc(x, y, 112, 0, 7); g.clip(); };
  disc(128, 384 - 256, '#17243d'); g.strokeStyle = gold; g.lineWidth = 5; for (const w of [100, 62, 20]) { g.beginPath(); g.ellipse(128, 128, w, 108, 0, 0, 7); g.stroke(); } g.strokeStyle = '#bd4632'; g.lineWidth = 15; g.beginPath(); g.arc(128, 330, 190, 3.6, 5.85); g.stroke(); g.fillStyle = '#f2ead8'; g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 - Math.PI / 2, r = i % 2 ? 11 : 42; g.lineTo(128 + Math.cos(a) * r, 80 + Math.sin(a) * r); } g.fill(); g.restore();
  disc(384, 128, '#3b3f2c'); g.strokeStyle = gold; g.lineWidth = 7; for (let i = -5; i <= 5; i++) { const a = i * 0.27 - Math.PI / 2; g.beginPath(); g.moveTo(384 + Math.cos(a) * 58, 146 + Math.sin(a) * 58); g.lineTo(384 + Math.cos(a) * 98, 146 + Math.sin(a) * 98); g.stroke(); } g.fillStyle = '#cf4c2e'; g.beginPath(); g.arc(384, 146, 46, Math.PI, 0); g.fill(); g.fillStyle = '#3b3f2c'; g.beginPath(); g.ellipse(384, 164, 92, 22, 0, 0, 7); g.fill(); g.stroke(); g.restore();
  g.fillStyle = '#23262b'; g.fillRect(4, 260, 248, 120); g.strokeStyle = '#8d8874'; g.lineWidth = 3; g.strokeRect(10, 266, 236, 108); g.fillStyle = '#e4dcc4'; g.font = '700 46px "Arial Narrow",Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(nm, 128, 322, 220);
  g.fillStyle = col; g.font = '700 210px "Arial Narrow",Arial,sans-serif'; g.fillText(num, 384, 392, 236); g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.5})`; g.fillRect(Math.random() * 512, Math.random() * 512, Math.random() * 5, 1 + Math.random() * 2); }
  const t = new THREE.CanvasTexture(e); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function suitMaterial(part, v, uDust, src) { // fabric (baked folds) | hard (vertex colours, code in _ao.z) | visor | decal
  const key = part + v; if (suitCache.has(key)) return suitCache.get(key); const [sc, so] = scuffs(); let m;
  if (part === 'fabric') m = new THREE.MeshStandardMaterial({ map: src.map, normalMap: src.normalMap, roughnessMap: src.roughnessMap, metalnessMap: src.metalnessMap, roughness: 1, metalness: 1 });
  else if (part === 'hard') m = new THREE.MeshStandardMaterial({ map: sc, roughnessMap: so, metalnessMap: so, vertexColors: true });
  else if (part === 'visor') m = new THREE.MeshStandardMaterial({ color: '#a37b48', map: sc, roughnessMap: so, metalnessMap: so, roughness: 0.15, metalness: 1, envMapIntensity: 1 });
  else m = new THREE.MeshStandardMaterial({ map: suitDecals(v), transparent: true, alphaTest: 0.05, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, depthWrite: false, roughness: 0.85 });
  if (part === 'fabric') for (const t of [m.map, m.normalMap]) if (t) t.anisotropy = 8;
  m.name = 'suit_' + part; m.userData = { part, uDust, suit: true, accent: { value: new THREE.Color(LIVERY[v][0]) } }; m.onBeforeCompile = personPatch; m.defines = { ...m.defines, NOSKIN: '' }; m.customProgramCacheKey = () => 'person3_suit' + part + (m.userData.probeBox ? 'b' : ''); suitCache.set(key, m); return m;
}

// ---------------------------------------------------------------- loading
const hatty = (id) => id in HATS || id === 'teo'; // people whose eyes lie in the shade of a brim
// a tuft in front of the ear in the photographed skin that belongs to no hair: skin from the cheek beside it is laid over it, both sides. [centre u, v, half width, half height, from where]
const SHAVE = { citizen_05: [0.7165, 0.40, 0.030, 0.085, -0.048], citizen_04: [0.7135, 0.368, 0.020, 0.062, -0.034] };
function shave(map, u, v, a, b, from) { const im = map.image, W = im.width, H = im.height, c = document.createElement('canvas'), k = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), w = Math.ceil(a * 2 * W), h = Math.ceil(b * 2 * H); g.drawImage(im, 0, 0); k.width = w; k.height = h; const q = k.getContext('2d');
  for (const s of [1, -1]) { const x = (0.5 + s * (u - 0.5)) * W, y = v * H; q.globalCompositeOperation = 'copy'; q.setTransform(1, 0, 0, 1, 0, 0); q.drawImage(im, x + s * from * W - w / 2, y - h / 2, w, h, 0, 0, w, h); q.globalCompositeOperation = 'destination-in'; q.setTransform(w / 2, 0, 0, h / 2, w / 2, h / 2); const r = q.createRadialGradient(0, 0, 0.55, 0, 0, 1); r.addColorStop(0, '#000'); r.addColorStop(1, '#0000'); q.fillStyle = r; q.fillRect(-1, -1, 2, 2); g.drawImage(k, x - w / 2, y - h / 2); }
  map.image = c; map.needsUpdate = true; }
const LEGS = { citizen_03: 0.24, citizen_07: 0.16, citizen_05: 0.12, citizen_01: 0.12, crew_02: 0.06 }; // some of the models have legs like sticks below the knee
function fuller(o, k) { // pushes calves, ankles and boot shafts outwards from the leg's own axis
  const sk = o.skeleton, at = (n) => { const i = sk.bones.findIndex((b) => b.name === 'Bip01_' + n); return new THREE.Vector3().setFromMatrixPosition(sk.boneInverses[i].clone().invert()); }, P = o.geometry.attributes.position, out = new Float32Array(P.count * 3), p = V(), c = V();
  const L = ['L', 'R'].map((s) => [at(s + '_Thigh'), at(s + '_Calf'), at(s + '_Foot')]), flip = Math.sign(L[0][0].x - L[1][0].x) || 1, mid = (L[0][0].x + L[1][0].x) / 2;
  for (let i = 0; i < P.count; i++) { p.fromBufferAttribute(P, i); const [H, K, F] = L[(p.x - mid) * flip > 0 ? 0 : 1], len = K.y - F.y, y = (p.y - F.y) / len; // 0 ankle, 1 knee
    if (y > -0.12 && y < 1.5) { const w = sstep((y + 0.12) / 0.3) * (1 - sstep((y - 0.85) / 0.65)) * k; if (y > 1) c.lerpVectors(K, H, (p.y - K.y) / (H.y - K.y)); else c.lerpVectors(F, K, Math.max(0, y)); if (Math.abs(p.x - c.x) < len * 0.3) { p.x += (p.x - c.x) * w; p.z += (p.z - c.z) * w; } } p.toArray(out, i * 3); }
  o.geometry.setAttribute('position', new THREE.BufferAttribute(out, 3));
}
function loadBody(file) {
  if (!glbs.has(file)) glbs.set(file, Promise.all([loader.loadAsync(BASE + file + '.glb'), file === 'suit' ? null : loadHair(BASE + 'hair_' + file + '.bin').catch(() => null)]).then(([g, hair]) => {
    const uDust = { value: 0 }; g.scene.traverse((o) => { if (o.isMesh) { o.userData.part = o.material.name; if (file !== 'suit') o.material = makeMaterial(o.material, o.material.name, uDust); if (!o.geometry.attributes._ao) { const n = o.geometry.attributes.position.count, a = new Float32Array(n * 3).fill(1); o.geometry.setAttribute('_ao', new THREE.BufferAttribute(a, 3)); } } });
    if (file === 'crew_03') g.scene.traverse((o) => { if (o.isMesh && o.userData.part === 'head') o.material.userData.nape = true; });
    if (file === 'citizen_05') g.scene.traverse((o) => { if (o.isMesh && o.userData.part === 'body') o.material.userData.chest = true; });
    if (SHAVE[file]) g.scene.traverse((o) => { if (o.isMesh && o.userData.part === 'head' && o.material.map?.image) shave(o.material.map, ...SHAVE[file]); });
    if (file !== 'suit') g.scene.traverse((o) => { if (o.isSkinnedMesh && o.userData.part === 'body') { o.geometry.userData.sole = sole(o); zones(o, file); if (file === 'marguerite') hem(o); } });
    if (LEGS[file]) g.scene.traverse((o) => { if (o.isSkinnedMesh && o.userData.part === 'body') fuller(o, LEGS[file]); });
    if (file === 'suit') g.scene.traverse((o) => { if (o.isSkinnedMesh) suitUp(o, o.userData.part); });
    if (file !== 'suit') { let hd = null; g.scene.traverse((o) => { if (o.isSkinnedMesh && o.userData.part === 'head') hd = o; }); try { const c = hd && makeCards(hd, file, uDust); if (c) hd.parent.add(c); } catch (e) { console.warn('people: no hair cards for ' + file + ', ' + e.message); } }
    if (file !== 'suit') g.scene.traverse((o) => { if (!o.isSkinnedMesh) return; const G = o.geometry, n = G.attributes.position.count;
      if (o.userData.part === 'head' && hair?.scalp) { g.scene.updateMatrixWorld(true); withScalp(o, hair); } if (o.userData.part === 'head') { const ao = G.attributes._ao; if (hair?.shade && !hair.scalp) { const a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const k = hair.shade[i] / 255; a[i * 3] = ao.getX(i) * (0.12 + 0.88 * k); a[i * 3 + 1] = ao.getY(i); a[i * 3 + 2] = ao.getZ(i); } G.setAttribute('_ao', new THREE.BufferAttribute(a, 3)); } if (!hair?.scalp) { const w = hair && hair.hw.length === n ? Float32Array.from(hair.hw, (x) => x / 255) : new Float32Array(n); G.setAttribute('_hw', new THREE.BufferAttribute(w, 1)); }
        { const sk = o.skeleton, bi = (k) => sk.bones.findIndex((b) => b.name === k), at = (k) => new THREE.Vector3().setFromMatrixPosition(sk.boneInverses[bi(k)].clone().invert()).applyMatrix4(o.bindMatrixInverse), ib = sk.boneInverses[0].elements, s = Math.hypot(ib[0], ib[1], ib[2]), ud = o.material.userData; if (bi('Bip01_LEye') >= 0) { const L = at('Bip01_LEye'), R = at('Bip01_REye'); ud.eyeC = { value: new THREE.Vector4((L.x + R.x) / 2, (L.y + R.y) / 2, (L.z + R.z) / 2, Math.abs(L.x - R.x) / 2) }; ud.headB = { value: bi('Bip01_Head') }; ud.unit = { value: s }; } { const a = o.geometry.attributes._ao, u = o.geometry.attributes.uv; for (let i = 0; i < a.count; i++) if (Math.hypot((u.getX(i) - 0.263) / 0.09, (u.getY(i) - 0.932) / 0.1) < 1.05) a.setX(i, hatty(file) ? 0.34 : Math.max(0.66, a.getX(i))); } if (file === 'teo') ud.visor = true; ud.look = { value: new THREE.Vector3(...(HAIR_LOOK[file] || [hair?.meta.grey || 0, 1, 1]).slice(0, 3)) }; ud.side = file === 'citizen_05'; ud.crown = { value: new THREE.Vector2(...({ marguerite: [0.020, -0.045], lida: [0.026, -0.050], vera: [0.018, -0.050], citizen_07: [-0.016, -0.045] }[file] || [0, -0.05])) }; ud.long = !!hair?.scalp; } if (hair && !hair.scalp && hair.hw.includes(254)) { const cut = (I) => { const o = []; for (let i = 0; i < I.length; i += 3) if (!(hair.hw[I[i]] === 254 || hair.hw[I[i + 1]] === 254 || hair.hw[I[i + 2]] === 254)) o.push(I[i], I[i + 1], I[i + 2]); return o; }; G.setIndex(cut(G.index.array)); G.userData.cut = cut; } if (hair) { const ib = o.skeleton.boneInverses[0].elements, unit = 1 / Math.hypot(ib[0], ib[1], ib[2]); o.material.userData.hairC = { value: new THREE.Color(...hair.meta.mean.map((x) => x / 255)).convertSRGBToLinear() }; o.material.userData.under = { value: new THREE.Vector2(hair.meta.shrink * 1e-3 / unit, hair.meta.under) }; } }
      if (o.userData.part === 'opacity' && hair) { if (hair.lash.length) { G.setIndex(new THREE.BufferAttribute(hair.lash, 1)); G.userData.far = null; } o.userData.lash = hair.lash.length > 0; o.userData.keep = hair.meta.keep > 0; o.visible = o.userData.lash; if (o.userData.keep) o.material.color.setScalar(hair.meta.under); } });
    return { scene: g.scene, uDust, hair };
  }));
  return glbs.get(file);
}
let restGeo = null; // where a hand lies on a table: the dark between them
function makeRest() { restGeo ||= new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, uniforms: { uA: { value: new THREE.Vector4() }, uB: { value: new THREE.Vector4() }, uK: { value: new THREE.Vector2() } },
    vertexShader: 'varying vec2 vP; uniform vec4 uA, uB; void main(){ vec2 lo = min(min(uA.xy, uA.zw), min(uB.xy, uB.zw)) - .09, hi = max(max(uA.xy, uA.zw), max(uB.xy, uB.zw)) + .09; vP = mix(lo, hi, position.xz + .5); gl_Position = projectionMatrix * modelViewMatrix * vec4(vP.x, position.y, vP.y, 1.); }',
    fragmentShader: 'varying vec2 vP; uniform vec4 uA, uB; uniform vec2 uK; float s(vec4 q){ vec2 a = vP - q.xy, b = q.zw - q.xy; float h = clamp(dot(a, b) / max(dot(b, b), 1e-6), 0., 1.), d = length(a - b * h); return .62 * exp(-d * d / .0016) + .22 * exp(-d * d / .006); } void main(){ gl_FragColor = vec4(0., 0., 0., clamp(1. - (1. - s(uA) * uK.x) * (1. - s(uB) * uK.y), 0., 1.)); }' });
  const b = new THREE.Mesh(restGeo, m); b.renderOrder = 2; b.frustumCulled = false; b.visible = false; return b; }
export async function preloadPeople(ids) { await Promise.all([...new Set(ids)].flatMap((id) => { const d = PEOPLE[id] || PEOPLE.citizen_01; return [loadBody(fileOf(id)), loadAnims(d.sk)]; })); }
let lods = null; const loadLods = () => (lods ||= Promise.all([fetch(BASE + 'lod.json').then((r) => r.json()), fetch(BASE + 'lod.bin').then((r) => r.arrayBuffer())]).then(([j, b]) => { const I = new Uint16Array(b); return (file, part) => { const e = j[file]?.[part]; return e ? I.slice(e[0], e[0] + e[1]) : null; }; }).catch((e) => { console.warn('people: no far versions, ' + e.message); return () => null; }));
function farGeometry(g, file, part, get) { if (g.userData.far === null) return null; // same vertices, a fifth of the triangles, no face shapes
  if (g.userData.far !== undefined) return g.userData.far; let I = get(file, part); if (I && g.userData.cut) I = new Uint16Array(g.userData.cut(I)); if (!I) return (g.userData.far = null); const f = new THREE.BufferGeometry(); for (const k in g.attributes) f.setAttribute(k, g.attributes[k]); f.setIndex(new THREE.BufferAttribute(I, 1)); f.boundingSphere = g.boundingSphere; f.boundingBox = g.boundingBox; return (g.userData.far = f);
}
const unitOf = (o) => { const e = o.skeleton.boneInverses[0].elements; return 1 / Math.hypot(e[0], e[1], e[2]); }; // one metre in the mesh's own (packed) units
const fileOf = (id) => (/^suited/.test(id) ? 'suit' : id in PEOPLE ? id : 'citizen_01');

let blobGeo = null;
// how long and wide the sole is, counted along the line from the ankle to the ball of the foot: [behind the ankle, before it, half its width]
function sole(o) {
  const P = o.geometry.attributes.position, sk = o.skeleton, at = (k) => { const i = sk.bones.findIndex((b) => b.name === k); return i < 0 ? null : new THREE.Vector3().setFromMatrixPosition(sk.boneInverses[i].clone().invert()).applyMatrix4(o.bindMatrixInverse); }, F = at('Bip01_L_Foot'), T = at('Bip01_L_Toe0'); if (!F || !T) return null;
  const dx = T.x - F.x, dz = T.z - F.z, l2 = dx * dx + dz * dz, l = Math.sqrt(l2); let y0 = 9, a = 9, b = -9, w = 0; for (let i = 0; i < P.count; i++) y0 = Math.min(y0, P.getY(i)); for (let i = 0; i < P.count; i++) { if (P.getY(i) > y0 + 0.022 || P.getX(i) * F.x < 0) continue; const x = P.getX(i) - F.x, z = P.getZ(i) - F.z, t = (x * dx + z * dz) / l2; a = Math.min(a, t); b = Math.max(b, t); w = Math.max(w, Math.abs(x * dz - z * dx) / l); }
  return b > a ? [a, b, w] : null;
}
function makeBlob() { // soft contact shadow: one wide pool and one small dark spot under each foot
  blobGeo ||= new THREE.PlaneGeometry(1.7, 1.7).rotateX(-Math.PI / 2);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, uniforms: { uL: { value: new THREE.Vector3() }, uR: { value: new THREE.Vector3() }, uA: { value: new THREE.Vector4(9, 9, 9, 9) }, uB: { value: new THREE.Vector4(9, 9, 9, 9) }, uH: { value: new THREE.Vector4(1, 1, 1, 1) }, uS: { value: new THREE.Vector3(-0.4, 1.4, 0.04) }, uK: { value: 1 } },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vP; uniform vec3 uL, uR; uniform vec4 uA, uB, uH; uniform vec3 uS; uniform float uK; float s(vec3 f){ vec2 d = (vP - f.xz) / vec2(.115, .20); float h = clamp(1. - f.y * 7., 0., 1.); return exp(-dot(d, d) * .9) * h; }
      float sole(vec4 f, vec2 h){ vec2 a = f.xy, b = f.zw - a, p = vP - a; float l = max(length(b), 1e-3), ra = uS.z * .74, rb = uS.z * .72, t = clamp(dot(p, b) / (l * l), uS.x + ra / l, uS.y - rb / l), r = mix(ra, uS.z * .92, smoothstep(-.1, .7, t) * smoothstep(uS.y - rb / l + .05, .9, t)) , d = length(p - b * t) - r, up = max(mix(h.x, h.y, clamp(t, 0., 1.)), 0.); return .86 * exp(-max(d, 0.) / (.011 + up * .8)) * clamp(1. - up * 14., 0., 1.); } // the dark line where the sole meets the ground: from heel to toe, gone where that end is lifted
      void main(){ vec2 c = (uL.xz + uR.xz) * .5; vec2 d = (vP - c) / .34; float a = 1. - (1. - .40 * exp(-dot(d, d))) * (1. - .72 * s(uL)) * (1. - .72 * s(uR)) * (1. - sole(uA, uH.xy)) * (1. - sole(uB, uH.zw)); a *= smoothstep(.85, .6, length(vP)); gl_FragColor = vec4(0., 0., 0., a * uK); }` });
  m.onBeforeCompile = () => {}; const b = new THREE.Mesh(blobGeo, m); b.position.y = 0.006; b.renderOrder = 1; return b;
}

// ---------------------------------------------------------------- a person
// what the photographs under the hair got wrong for these people: share of grey hairs, how much of the colour is left, brightness
// how raggedly the hairs begin at the hairline (combed-up hair), and the height below which none grow (a collar)
const HAIR_LOOK = { anton: [0.42, 0.75, 1.5], citizen_06: [0, 0.45, 1.15], citizen_02: [0.55, 0.40, 1.15], teo: [0.25, 0.8, 1.0], pavlenko: [0, 0.6, 0.9, 0, 0.012], citizen_03: [0, 0.85, 1, 0.5], citizen_01: [0, 1, 1, 0.4], citizen_05: [0, 1, 1, 0.4] };
function strandMaterial(H) { const m = new THREE.MeshStandardMaterial({ name: 'person_strands', roughness: 0.5, metalness: 0, side: THREE.DoubleSide }), U = hairUniforms(H), lk = HAIR_LOOK[H.id]; if (lk) { U.uHk.value.y = lk[0]; U.uHc.value.set(lk[1], lk[2], lk[3] || 0, lk[4] ?? -1); } m.defines = { ...m.defines, HAIR: '' }; m.userData = { part: 'strands', uDust: { value: 0 }, hair: U }; m.onBeforeCompile = personPatch; m.customProgramCacheKey = () => 'person5_strands' + (m.userData.probeBox ? 'b' : ''); return m; }
class Person {
  constructor(id, def, body, A, o) {
    this.id = id; this.def = def; this.A = A; this.name = def.name; this.o = o; this.phase = rnd(100); this.t = 0; this.alive = true; this.lod = 0; this.acc = rnd(0.05);
    const root = this.root = new THREE.Group(); root.name = 'person_' + id; root.userData.person = this; this.inner = new THREE.Group(); this.inner.rotation.y = Math.PI; root.add(this.inner);
    const g = this.model = cloneSkinned(body.scene); this.inner.add(g); this.inner.scale.setScalar((def.scale || 1)); this.uDust = body.uDust; this.uDust.value = o.dust ?? def.dust ?? 0;
    this.meshes = []; const byName = {};
    g.traverse((m) => { if (m.isBone) byName[m.name] = m; if (m.isMesh) { this.meshes.push(m); m.castShadow = !/glasses|opacity|decal|cards|equipment|tools|pistol/.test(m.userData.part); m.receiveShadow = !(id === 'vera' && m.userData.part === 'opacity'); m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.35); if (def.suited) m.material = suitMaterial(m.userData.part, def.v || 0, this.uDust, m.material); m.userData.baseMat = m.material; m.userData.nearGeo = m.geometry; } });
    const n = this.n = A.nb; this.bones = A.bones.map((b) => byName['Bip01_' + b.replace(/ /g, '_')]); this.ix = Object.fromEntries(A.bones.map((b, i) => [b, i]));
    this.par = this.bones.map((b) => this.bones.indexOf(b.parent)); this.rest = new Float32Array(n * 4); this.offs = this.bones.map((b) => b.position.clone());
    this.bones.forEach((b, i) => b.quaternion.toArray(this.rest, i * 4));
    this.Q = new Float32Array(n * 4); this.F = new Float32Array(n * 4); this.O = new Float32Array(this.rest); this.pos = [0, this.offs[0].y, 0]; this.fpos = [0, this.offs[0].y, 0]; this.opos = [0, this.offs[0].y, 0];
    this.W = this.bones.map(() => new THREE.Quaternion()); this.X = this.bones.map(() => new THREE.Vector3());
    this.fk(this.rest, this.opos); this.restW = this.W.map((q) => q.clone()); this.restX = this.X.map((q) => q.clone());
    this.fb = byName; this.eyes = ['Bip01_LEye', 'Bip01_REye'].map((k) => byName[k]).filter(Boolean); this.eyeRest = this.eyes.map((e) => e.quaternion.clone());
    this.cards = this.meshes.find((m) => m.userData.part === 'cards'); this.lash = this.meshes.find((m) => m.userData.lash); this.morphs = this.meshes.filter((m) => m.morphTargetDictionary); this.mw = {}; this.mt = {}; for (const m of this.morphs) for (const k in m.morphTargetDictionary) this.mw[k] = 0;
    if (HATS[id] && !def.suited) { const old = this.meshes.find((m) => m.userData.part === 'helmet'); if (old) { old.removeFromParent(); this.meshes.splice(this.meshes.indexOf(old), 1); } this.hat = hatMesh(id, this.uDust, this.restW[this.ix.Head]); this.meshes.push(this.hat); this.bones[this.ix.Head].add(this.hat); }
    if (body.hair && !def.suited) { const hb = this.ix.Head; this.hair = makeHairMesh(body.hair, strandMaterial(body.hair), this.restW[hb]); this.hairMeta = body.hair.meta; hairDetail(this.hair, this.hair.material.userData.hair, this.hairMeta, 2, 0.0011); /* right from the first picture on, also one taken before the first update */ this.bones[hb].add(this.hair); }
    this.blob = makeBlob(); { const so = this.meshes.find((m) => m.userData.part === 'body')?.geometry.userData.sole; if (so) this.blob.material.uniforms.uS.value.set(so[0], so[1], so[2] * (def.scale || 1)); } this.blob.visible = o.shadow !== false; root.add(this.blob);
    this.look = { yaw: 0, pitch: 0, eyaw: 0, epitch: 0, w: 0, target: null, off: false, sx: 0, sy: 0, st: 0 }; this.blink = { t: rnd(0.5, 4), v: 0, on: -1 }; this.sp = { on: false, w: 0, t: 0, next: 0, text: null, i: 0, amp: 0, pause: 0 };
    this.expr = { ...def.expr }; this.ground = o.ground || null; this.path = null; this.seatH = o.seat === true ? 0.48 : typeof o.seat === 'number' ? o.seat : o.seat && o.seat.y != null ? o.seat.y : null;
    this.pose = o.pose || def.pose || 'auto'; this.floorY = 0; if (def.suited) this.pose = 'none'; this.poseW = 0; this.stW = 0; this.gT = 0; this.sh = { v: def.side ?? rnd(-1, 1), to: def.side ?? rnd(-1, 1), t: rnd(3, 9) }; this.toe = [rnd(0.04, 0.22), rnd(0.04, 0.26)]; this.step2 = [rnd(-0.03, 0.05), rnd(-0.03, 0.05)]; this.arm = {}; this.plant = [0, 1].map(() => ({ on: false, x: 0, z: 0, yaw: 0, ox: 0, oz: 0, oy: 0, st: -1, lift: 0 }));
    this.life = new Life(this); this.near0 = false; this.handRest = {}; for (const sd of ['L', 'R']) { const h = this.restX[this.ix[sd + ' Hand']], f = this.restX[this.ix[sd + ' Finger2']].clone().sub(h).normalize(), t = new THREE.Vector3(0, 0, 1).addScaledVector(f, -f.z).normalize(), nn = sd === 'L' ? f.clone().cross(t) : t.clone().cross(f), palm = this.restX[this.ix[sd + ' Finger2']].distanceTo(h); this.handRest[sd] = { f, t, n: nn, B: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(f, t, f.clone().cross(t))).invert(), grip: f.clone().multiplyScalar(palm * 0.98).addScaledVector(nn, 0.046) }; }
    this.yaw = 0; this.fade = 1; this.fadeT = 0; this.clip = null; this.ct = 0; this.family = null; this.rate = 1;
  }
  // --- pose maths, in model space (+Z is the front)
  fk(Q, pos) {
    const { W, X, par, offs } = this;
    for (let i = 0; i < this.n; i++) { const p = par[i]; q1.fromArray(Q, i * 4); if (p < 0) { W[i].copy(q1); X[i].set(pos[0], pos[1], pos[2]); } else { W[i].multiplyQuaternions(W[p], q1); X[i].copy(offs[i]).applyQuaternion(W[p]).add(X[p]); } }
  }
  setWorld(i, q, Q) { const p = this.par[i]; if (p < 0) q2.copy(q); else q2.copy(this.W[p]).invert().multiply(q); q2.normalize().toArray(Q, i * 4); }
  rot(Q, pos, name, ax, ay, az, a) { const i = this.ix[name]; this.fk(Q, pos); q3.setFromAxisAngle(v5.set(ax, ay, az).normalize(), a).multiply(this.W[i]); this.setWorld(i, q3, Q); }
  legIK(Q, pos, side, target, footQ) {
    const a = this.ix[side + ' Thigh'], b = this.ix[side + ' Calf'], c = this.ix[side + ' Foot']; this.fk(Q, pos); const H = v1.copy(this.X[a]), K = v2.copy(this.X[b]), F = v3.copy(this.X[c]);
    const la = H.distanceTo(K), lb = K.distanceTo(F), d = clamp(H.distanceTo(target), Math.abs(la - lb) + 0.01, (la + lb) * 0.9995);
    const u = v4.subVectors(K, H).normalize(), w = v5.subVectors(F, K).normalize(), ax = new THREE.Vector3().crossVectors(u, w); if (ax.lengthSq() < 1e-6) ax.set(1, 0, 0); ax.normalize();
    const cur = Math.acos(clamp(u.dot(w), -1, 1)), want = Math.PI - Math.acos(clamp((la * la + lb * lb - d * d) / (2 * la * lb), -1, 1));
    q3.setFromAxisAngle(ax, want - cur).multiply(this.W[b]); this.setWorld(b, q3, Q); this.fk(Q, pos);
    q3.setFromUnitVectors(v4.subVectors(this.X[c], this.X[a]).normalize(), v5.subVectors(target, this.X[a]).normalize()).multiply(this.W[a]); this.setWorld(a, q3, Q); this.fk(Q, pos); this.setWorld(c, footQ, Q);
  }
  // hand given by a point it holds (grip), finger direction f and thumb direction t, all in model space; w blends over the clip
  hand(Q, pos, side, grip, f, t, pole, w, curl = 0, spread = 0, off = null) {
    if (w < 0.004) return; const H = this.handRest[side], a = this.ix[side + ' UpperArm'], b = this.ix[side + ' Forearm'], c = this.ix[side + ' Hand']; const n0 = this.n; this.fk(Q, pos);
    const F = new THREE.Vector3(...f).normalize(), Th = new THREE.Vector3(...t).addScaledVector(F, -F.dot(v5.set(...t))).normalize(), R = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(F, Th, F.clone().cross(Th))).multiply(H.B);
    const goal = new THREE.Vector3(...grip).sub(v1.copy(off || H.grip).applyQuaternion(R)), S = this.X[a].clone(), la = this.X[a].distanceTo(this.X[b]), lb = this.X[b].distanceTo(this.X[c]), hq = this.W[c].clone(); if (w < 1) goal.lerpVectors(this.X[c], goal, w);
    const D = goal.clone().sub(S), d = clamp(D.length(), Math.abs(la - lb) + 0.02, (la + lb) * 0.997); D.normalize(); const e = clamp((la * la + d * d - lb * lb) / (2 * la * d), -1, 1), pl = new THREE.Vector3(...pole); if (w < 1) pl.lerpVectors(v2.copy(this.X[b]).sub(S).normalize(), pl.normalize(), w); pl.addScaledVector(D, -pl.dot(D)).normalize();
    const E = S.clone().addScaledVector(D, la * e).addScaledVector(pl, la * Math.sqrt(1 - e * e)), G = S.clone().addScaledVector(D, d);
    // upper arm: swing the bone, then twist so that the elbow hinge lies square to the arm's plane
    const swing = (i, j, from, to, hinge) => { q3.setFromUnitVectors(v1.copy(this.X[j]).sub(this.X[i]).normalize(), v2.copy(to).sub(from).normalize()).multiply(this.W[i]); if (hinge) { const ax = v2.copy(to).sub(from).normalize().clone(), h0 = this.hinge(side).clone().applyQuaternion(q3), h1 = hinge.clone(); h0.addScaledVector(ax, -h0.dot(ax)).normalize(); h1.addScaledVector(ax, -h1.dot(ax)).normalize(); const an = Math.atan2(v3.crossVectors(h0, h1).dot(ax), h0.dot(h1)); q3.premultiply(q1.setFromAxisAngle(ax, an)); } this.setWorld(i, q3, Q); this.fk(Q, pos); };
    const hin = E.clone().sub(S).cross(G.clone().sub(E)); if (hin.lengthSq() < 1e-7) hin.copy(D).cross(pl).negate(); hin.normalize();
    swing(a, b, S, E, hin); swing(b, c, this.X[b].clone(), G, null);
    const want = R.clone().multiply(this.restW[c]); // carry some of the wrist's roll in the forearm so the cuff does not wring
    { const ax = v2.copy(this.X[c]).sub(this.X[b]).normalize().clone(), rel = want.clone().multiply(this.W[c].clone().invert()), tw = 2 * Math.atan2(v3.set(rel.x, rel.y, rel.z).dot(ax), rel.w); q3.setFromAxisAngle(ax, wrapA(tw) * 0.55 * w).multiply(this.W[b]); this.setWorld(b, q3, Q); this.fk(Q, pos); }
    q3.copy(w < 1 ? hq.slerp(want, w) : want); this.setWorld(c, q3, Q);
    if (curl != null) this.fingers(Q, side, curl, w, spread);
  }
  hinge(side) { // elbow axis in the upper arm's own frame, taken from the bent bind pose
    const k = 'hin' + side; if (this[k]) return this[k]; const X = this.restX, a = X[this.ix[side + ' UpperArm']], b = X[this.ix[side + ' Forearm']], c = X[this.ix[side + ' Hand']]; return (this[k] = b.clone().sub(a).cross(c.clone().sub(b)).normalize().applyQuaternion(this.restW[this.ix[side + ' UpperArm']].clone().invert()));
  }
  fingers(Q, side, curl, w, spread = 0) {
    const H = this.handRest[side], ax = v4.crossVectors(H.f, H.n).normalize().clone(), th = v4.crossVectors(H.t, H.n).normalize().clone();
    for (let k = 0; k < 5; k++) for (const seg of ['', '1', '2']) { const i = this.ix[`${side} Finger${k}${seg}`]; if (i == null) continue; const amt = k ? curl * [0.62, 1.0, 0.75][seg === '' ? 0 : +seg] * (1 + (k - 2.2) * spread) : curl * [0.25, 0.42, 0.45][seg === '' ? 0 : +seg]; q1.copy(this.restW[i]).invert(); v1.copy(k ? ax : th).applyQuaternion(q1); q2.setFromAxisAngle(v1, amt); q1.fromArray(this.rest, i * 4).multiply(q2); q3.fromArray(Q, i * 4).slerp(q1, w).toArray(Q, i * 4); }
  }
  // a hand closed round something round: every joint gives way until the finger lies on it. r: its radius in metres. -> { C: 15 angles, thumb first, at: the middle of the thing from the wrist, in the axes of the hand at rest }
  wrap(side, r) {
    const key = side + r.toFixed(3); if ((this.wraps ||= {})[key]) return this.wraps[key]; const H = this.handRest[side], suit = !!this.def.suited, fat = suit ? 0.013 : 0.0082, at = H.grip.clone().addScaledVector(H.n, r + (suit ? 0.006 : 0) - 0.030), C = new Array(15).fill(0), T = H.t, qh = this.restW[this.ix[side + ' Hand']];
    const ax = [new THREE.Vector3().crossVectors(T, H.n).normalize(), new THREE.Vector3().crossVectors(H.f, H.n).normalize()], pts = [0, 1, 2, 3].map(() => new THREE.Vector3()), q = new THREE.Quaternion(), d = new THREE.Vector3(), e = new THREE.Vector3(), segs = ['', '1', '2'];
    const chain = (k) => { q.copy(qh); d.set(0, 0, 0); segs.forEach((sg, j) => { const i = this.ix[`${side} Finger${k}${sg}`]; if (i == null) return; d.add(e.copy(this.offs[i]).applyQuaternion(q)); pts[j].copy(d); q1.copy(this.restW[i]).invert(); q2.setFromAxisAngle(e.copy(ax[k ? 1 : 0]).applyQuaternion(q1), C[k * 3 + j]); q.multiply(q1.fromArray(this.rest, i * 4)).multiply(q2); }); pts[3].copy(d).add(e.set(0.022, 0, 0).applyQuaternion(q)); };
    const gap = (from) => { let m = 9; for (let j = from; j < 3; j++) for (const u of [0.35, 0.7, 1]) { e.lerpVectors(pts[j], pts[j + 1], u).sub(at); const x = e.dot(T); m = Math.min(m, Math.sqrt(Math.max(0, e.lengthSq() - x * x))); } return m; };
    for (let k = 0; k < 5; k++) for (let j = 0; j < 3; j++) { const lim = k ? [1.45, 1.75, 1.15][j] : [0.45, 0.75, 0.9][j], sum = C[k * 3] + C[k * 3 + 1]; let a = 0; for (; a < lim && sum + a < 3.7; a += 0.03) { C[k * 3 + j] = a; chain(k); if (gap(j) < r + fat) break; } C[k * 3 + j] = Math.max(0, a - 0.03); }
    return (this.wraps[key] = { C, at });
  }
  curlTo(Q, side, C, w) { const H = this.handRest[side], ax = v4.crossVectors(H.f, H.n).normalize().clone(), th = v4.crossVectors(H.t, H.n).normalize().clone(); for (let k = 0; k < 5; k++) for (let j = 0; j < 3; j++) { const i = this.ix[`${side} Finger${k}${j || ''}`]; if (i == null) continue; q1.copy(this.restW[i]).invert(); q2.setFromAxisAngle(v1.copy(k ? ax : th).applyQuaternion(q1), C[k * 3 + j]); q1.fromArray(this.rest, i * 4).multiply(q2); q3.fromArray(Q, i * 4).slerp(q1, w).toArray(Q, i * 4); } }
  // standing: weight on one leg, hips tilted, shoulders the other way, one foot turned out; every few seconds the weight moves over
  stance(Q, P, dt, T) {
    const s = this.sh, w = this.stW; s.t -= dt; if (s.t < 0) { s.t = rnd(3.5, 9); s.to = (Math.sign(s.to) || 1) * (rnd() < 0.75 ? -rnd(0.55, 1) : rnd(0.2, 1)); } s.vv = (s.vv || 0) + ((s.to - s.v) * 3.6 - (s.vv || 0) * 3.7) * Math.min(dt, 0.05); s.v += s.vv * Math.min(dt, 0.05);
    const v = clamp(s.v, -1.1, 1.1) * w, n = (f, p) => Math.sin(T * f + p) * 0.6 + Math.sin(T * f * 2.31 + p * 1.7) * 0.4;
    P[0] += v * 0.040 + n(0.42, 1) * 0.004 * w; P[1] -= (0.007 + 0.007 * Math.abs(v)) * w; P[2] += (n(0.37, 4) * 0.007 - 0.004) * w;
    this.rot(Q, P, 'Pelvis', 0, 0, 1, v * 0.062); this.rot(Q, P, 'Pelvis', 0, 1, 0, -v * 0.055); this.rot(Q, P, 'Spine1', 0, 0, 1, -v * 0.095); this.rot(Q, P, 'Spine2', 0, 1, 0, v * 0.075 + n(0.23, 2) * 0.02 * w); this.rot(Q, P, 'Neck', 0, 0, 1, v * 0.045 + n(0.31, 5) * 0.012 * w);
  }
  // what the arms do while the person waits
  habit(Q, P, dt, T) {
    const near = this.poseW; if (near < 0.004 && !this.held) return; const bx = this.X[this.ix.Spine2], d = v3.copy(bx).sub(this.restX[this.ix.Spine2]).clone(), y = (k) => k + d.y, x = (k) => k + d.x, z = (k) => k + d.z, n = (f, p) => Math.sin(T * f + p), w = sstep(near), hy = this.restX[this.ix.Pelvis].y;
    if (this.pose === 'clasp') { const by = y(hy + 0.115), bz = z(0.205); this.hand(Q, P, 'L', [x(0.030), by + 0.004 * n(0.6, 0), bz - 0.040], [-0.86, -0.50, 0.06], [-0.50, 0.86, 0.06], [0.85, -0.45, -0.25], w, 0.34, 0.06); this.hand(Q, P, 'R', [x(-0.022), by - 0.002 + 0.004 * n(0.6, 0), bz - 0.009], [0.90, -0.42, -0.02], [0.42, 0.90, 0.10], [-0.85, -0.45, -0.25], w, 0.40, 0.06); } // one hand laid over the back of the other
    else if (this.pose === 'behind') { const by = y(hy + 0.055), bz = z(-0.205); this.hand(Q, P, 'L', [x(-0.03), by, bz - 0.03], [-0.80, -0.55, -0.10], [-0.5, 0.8, 0], [0.80, 0.1, -0.60], w, 0.75); this.hand(Q, P, 'R', [x(0.03), by - 0.02, bz], [0.80, -0.55, -0.10], [0.5, 0.8, 0], [-0.80, 0.1, -0.60], w, 0.55); }
    else if (this.pose === 'pockets' || this.pose === 'pocket') { const one = this.pose === 'pocket'; for (const g of one ? [this.sh.v > 0 ? 1 : 1] : [1, -1]) this.hand(Q, P, g > 0 ? 'L' : 'R', [x(0.135 * g), y(hy - 0.055), z(0.062)], [-0.10 * g, -0.95, 0.30], [0.10 * g, 0.28, 0.95], [0.80 * g, 0, -0.60], w, 0.45); if (one) this.fingers(Q, 'R', 0.42, w, 0.08); }
    else if (this.pose === 'crossed') { const by = y(hy + 0.262) + 0.003 * n(1.5, 0), bz = z(0.205); this.hand(Q, P, 'R', [x(0.115), by - 0.030, bz - 0.015], [0.97, 0.10, -0.22], [-0.10, 0.93, 0.30], [-0.80, -0.62, 0.10], w, 0.42); this.hand(Q, P, 'L', [x(-0.120), by + 0.030, bz + 0.030], [-0.94, 0.14, -0.30], [0.12, 0.86, -0.45], [0.80, -0.62, 0.12], w, 0.55); }
    else if (this.pose === 'hip') { this.hand(Q, P, 'R', [x(-0.180), y(hy + 0.085), z(0.045)], [0.42, -0.42, 0.80], [-0.30, 0.55, -0.75], [-0.95, 0.05, -0.32], w, 0.62); this.fingers(Q, 'L', 0.42, w, 0.08); }
    else if (this.pose === 'paper') { const by = y(hy + 0.27), bz = z(0.30); this.hand(Q, P, 'L', [x(0.07), by, bz], [-0.52, 0.42, 0.74], [0.0, 0.88, -0.45], [0.75, -0.62, -0.20], w, 0.62); this.fingers(Q, 'R', 0.42, w, 0.08); this.rot(Q, P, 'Neck', 1, 0, 0, 0.16 * w); this.rot(Q, P, 'Head', 1, 0, 0, 0.20 * w); }
    else if (this.pose === 'counter' && this.top) { const sc = this.def.scale || 1, ty = this.top.y / sc, reach = Math.max(0.30, this.top.d / sc + 0.07), low = sstep((0.98 - ty) / 0.2), b = (0.13 + 0.21 * low) * w; this.rot(Q, P, 'Spine', 1, 0, 0, b * 0.75); this.rot(Q, P, 'Spine1', 1, 0, 0, b * 0.4); this.rot(Q, P, 'Neck', 1, 0, 0, -b * 0.7); this.fk(Q, P); // weight on the hands
      const flat = (g, fx, zz) => this.hand(Q, P, g > 0 ? 'L' : 'R', [g * fx, ty + 0.004, zz], [-0.28 * g, -0.10, 0.95], [-0.95 * g, 0.06, -0.24], [0.75 * g, 0.1, -0.65], w, 0.22, 0.05); if (ty > 1.0) { flat(1, 0.10, reach + 0.06); this.hand(Q, P, 'R', [-0.02, ty + 0.055, reach + 0.03], [0.85, -0.05, 0.45], [0.4, 0.35, -0.8], [-0.80, 0.15, -0.55], w, 0.42); } else if (this.palms) { // each palm stays where it was put down on the wood, also while the body turns to a visitor; turned too far, the hand lets go
          this.palms.forEach((W, i) => { const g = i ? -1 : 1; if (!W) return; v3.set(W.x, 0, W.z).sub(v2.set(this.root.position.x, 0, this.root.position.z)); const ca = Math.cos(this.yaw), sa = Math.sin(this.yaw), lx = -(v3.x * ca - v3.z * sa) / sc, lz = -(v3.x * sa + v3.z * ca) / sc, far = Math.hypot(lx - 0.17 * g, lz), k = w * (1 - sstep((far - 0.62) / 0.12)) * sstep((lx * g + 0.10) / 0.10) * sstep((lz - 0.05) / 0.12);
            if (k > 0.01) this.hand(Q, P, g > 0 ? 'L' : 'R', [lx, ty + 0.004, lz], [-0.28 * g, -0.10, 0.95], [-0.95 * g, 0.06, -0.24], [0.75 * g, 0.1, -0.65], k, 0.22, 0.05); });
        } else { flat(1, 0.215, reach + 0.05); flat(-1, 0.185, reach + 0.085); } this.rests = ty; }
    else if (this.pose === 'wall' && this.wall) { this.hand(Q, P, 'L', [x(0.135), y(hy - 0.055), z(0.062)], [-0.10, -0.95, 0.30], [0.10, 0.28, 0.95], [0.80, 0, -0.60], w, 0.45); this.fingers(Q, 'R', 0.42, w, 0.08); }
    else if (this.pose === 'polish') { // turning a tumbler in a towel, holding it to the light now and then
      const c = (T * 0.075) % 1, up = sstep((c - 0.66) / 0.06) * (1 - sstep((c - 0.84) / 0.07)), a = T * 4.2, k = (1 - up) * 0.017; const gy = y(1.165) + up * 0.19, gx = x(0.055), gz = z(0.30) + up * 0.03;
      this.hand(Q, P, 'L', [gx, gy, gz], [-0.70, 0.12, 0.62], [-0.30 + 0.12 * n(0.7, 0), 0.93, 0.05 + up * 0.25], [0.72, -0.62, -0.10], w, 0.78); this.hand(Q, P, 'R', [gx - 0.02 + Math.cos(a) * k - up * 0.13, gy + 0.050 + Math.sin(a * 0.5) * k * 0.5 - up * 0.20, gz + 0.012 + Math.sin(a) * k - up * 0.02], [0.62, -0.34, 0.60], [0.45, 0.80, 0.0], [-0.72, -0.62, -0.10], w, 0.62);
    }
  }
  // a seated person's idle hands: palms down along the thighs, or one hand over the other, fingers half closed
  lapHands(Q, P, dt, T) {
    const w = (this.lapW = damp(this.lapW || 0, this.clip.name.startsWith('sit_chair') ? 1 : 0, 3, dt)) * (1 - (this.gW || 0)); this.fk(Q, P); const one = this.lap ??= this.phase % 1, n = (f, p) => Math.sin(T * f + p);
    if (!this.clip.name.startsWith('sit_chair')) { for (const sd of this.dk ? ['L'] : ['L', 'R']) this.fingers(Q, sd, 0.42, 0.75 * (1 - (this.gW || 0)), 0.10); return; } if (w < 0.01) return;
    for (const sd of ['L', 'R']) { const g = sd === 'L' ? 1 : -1, H = this.X[this.ix[sd + ' Thigh']].clone(), K = this.X[this.ix[sd + ' Calf']].clone(), d = K.sub(H).normalize(); const folded = one > 0.5; let p, f, t, curl;
      if (folded) { const c = this.X[this.ix['L Calf']].clone().add(this.X[this.ix['R Calf']]).multiplyScalar(0.5), hp = this.X[this.ix.Pelvis]; p = [0.03 * g * (sd === 'L' ? 1 : 0.6) + hp.x, H.y + d.y * 0.20 + (sd === 'L' ? 0.085 : 0.118), hp.z + (c.z - hp.z) * 0.42]; f = [-0.80 * g, -0.22, 0.50]; t = [-0.35 * g, 0.72, 0.52]; curl = sd === 'L' ? 0.46 : 0.58; }
      else { const k = 0.215 + 0.03 * g * (one - 0.25); p = [H.x + d.x * k + 0.006 * g, H.y + d.y * k + 0.088 + 0.002 * n(0.5, g), H.z + d.z * k]; f = [d.x - 0.20 * g, d.y - 0.10, d.z]; t = [-0.92 * g, 0.12, 0.05]; curl = 0.44 + 0.05 * g; }
      this.hand(Q, P, sd, p, f, t, [0.80 * g, -0.35, -0.55], w, curl, 0.10); }
  }
  drinking(Q, P, dt, T, sit) {
    const D = this.dk; D.w = damp(D.w, this.path || this.walking ? 0 : 1, 3, dt); D.t -= dt; const talking = this.sp.on || this.sp.w > 0.3; if (D.t < 0 && D.ph < 0 && !talking) { D.ph = 0; } let k = 0, tip = 0;
    if (D.ph >= 0) { D.ph += dt; const p = D.ph; k = sstep(p / 1.25) * (1 - sstep((p - 2.9) / 1.35)); tip = sstep((p - 1.05) / 0.55) * (1 - sstep((p - 2.55) / 0.45)); if (p > 4.4) { D.ph = -1; D.t = rnd(9, 22); D.left = Math.max(0.35, D.left - 0.08); } }
    if (!sit && this.top) { const sc = this.def.scale || 1, ty = this.top.y / sc, z = Math.max(0.30, this.top.d / sc + 0.07), w = D.w; this.rot(Q, P, 'Spine', 1, 0, 0, 0.11 * w); this.rot(Q, P, 'Spine1', 0, 0, 1, -0.05 * w); this.hand(Q, P, 'L', [0.12, ty + 0.052, z + 0.04], [-0.75, -0.08, 0.60], [-0.60, 0.05, -0.75], [0.78, 0.05, -0.60], w, 0.30, 0.05); } // an elbow on the bar
    this.fk(Q, P); const ih = this.ix.Head, hw = this.W[ih], m = v1.set(0, 0.020, 0.108 + 0.012).applyQuaternion(q1.copy(hw).multiply(q2.copy(this.restW[ih]).invert())).add(this.X[ih]).clone(); const sc = this.def.scale || 1, ty = (this.o.table ?? 0.75) / sc, h = this.glassH / sc;
    const S = this.X[this.ix['R UpperArm']], low = sit ? [S.x + 0.045, ty + h * 0.42 + 0.004, S.z + 0.36] : [S.x + 0.05, S.y - 0.30, S.z + 0.24], ang = 0.10 + tip * 1.12, e = k * k * (3 - 2 * k), arc = Math.sin(Math.min(1, k) * Math.PI) * 0.05;
    const rim = h * 0.57, rr = this.glassR / sc, hi = [m.x - 0.004, m.y - Math.cos(ang) * rim + 0.002, m.z + Math.sin(ang) * rim + rr * Math.cos(ang) + 0.012]; const g = low.map((a, i) => a + (hi[i] - a) * e); g[2] += arc; if (!sit) g[1] += 0.006 * Math.sin(T * 0.7);
    const f = [0.32 + 0.45 * e, 0.02 + 0.10 * e, 0.92 - 0.42 * e], t = [0.0, Math.cos(ang * e), -Math.sin(ang * e) + 0.0]; const wr = this.wrap('R', this.glassR * 0.9); this.hand(Q, P, 'R', g, f, t, [-0.62, -0.72, -0.12], D.w, null, 0, wr.at); this.curlTo(Q, 'R', wr.C, 1); this.sip = tip;
    if (sit && this.clip.name.startsWith('sit_table')) { const H = this.X[this.ix['L Thigh']].clone(), d = this.X[this.ix['L Calf']].clone().sub(H).normalize(); this.hand(Q, P, 'L', [H.x + d.x * 0.225 + 0.004, H.y + d.y * 0.225 + 0.088, H.z + d.z * 0.225], [d.x - 0.22, d.y - 0.10, d.z], [-0.92, 0.12, 0.05], [0.80, -0.35, -0.55], D.w * (1 - (this.gW || 0)), 0.46, 0.10); } // the free hand lies on the thigh: how far the table reaches differs from seat to seat
    if (tip > 0.01) this.rot(Q, P, 'Head', 1, 0, 0, -0.13 * tip); const lq = this.glass.userData.liquid; if (lq) lq.scale.y = 0.35 + 0.65 * D.left;
  }
  // hands of a seated speaker: borrow the arms of a standing talk clip
  gesture(Q, dt) {
    const w = this.gW = damp(this.gW || 0, this.sp.on ? 1 : 0, 3, dt); if (w < 0.01) { this.gc = null; return; } if (!this.gc) { const f = FAMILY.talk; this.gc = this.A.clips[f[Math.floor(rnd(f.length))]] || this.A.clips.gestic_talk_neutral_01; this.gt = rnd(this.gc.dur); this.GQ ||= new Float32Array(this.n * 4); this.gp = [0, 0, 0]; }
    this.gt += dt; sample(this.gc, this.gt, this.GQ, this.gp); const A = this.GQ; for (const sd of this.dk ? ['L'] : ['L', 'R']) for (const nm of ['Clavicle', 'UpperArm', 'Forearm', 'Hand', ...FINGERS]) { const i = this.ix[sd + ' ' + nm]; if (i == null) continue; q1.fromArray(Q, i * 4).slerp(q2.fromArray(A, i * 4), w * (nm === 'UpperArm' ? 0.85 : 0.95)).toArray(Q, i * 4); }
    for (const nm of ['Spine1', 'Spine2', 'Neck']) { const i = this.ix[nm]; q1.fromArray(Q, i * 4).slerp(q2.fromArray(A, i * 4), w * 0.35).toArray(Q, i * 4); }
    this.fk(Q, this.pos); for (const sd of ['L', 'R']) { if (this.dk) continue; const ty = (this.o.table ?? 0.75) / (this.def.scale || 1) + 0.06, hx = this.X[this.ix[sd + ' Hand']]; if (hx.y < ty && this.clip.name.startsWith('sit_table')) this.rot(Q, this.pos, sd + ' Forearm', ...(() => { const e = this.X[this.ix[sd + ' Forearm']]; v1.subVectors(hx, e); return [-v1.z, 0, v1.x]; })(), clamp((ty - hx.y) / 0.26, 0, 0.7) * w); }
  }
  // feet stay where they were put: a planted foot is locked to the ground until the clip lifts it, or until it is so far off that a small step puts it right
  feet(Q, P, dt) {
    const sc = this.def.scale || 1, a = this.yaw + Math.PI, ca = Math.cos(a), sa = Math.sin(a), rx = this.root.position.x, rz = this.root.position.z, moving = this.walking || (this.path && this.v > 0.15); const G = this.F0, out = [];
    for (let i = 0; i < 2; i++) {
      const L = this.plant[i], g = G[i], sd = i ? 'R' : 'L'; let x = g.x.x, z = g.x.z; const tx0 = g.toe.x, tz0 = g.toe.z; let ty = 0; if (!moving) { const w = this.stW, sg = i ? -1 : 1; ty = this.toe[i] * sg * w; z += this.step2[i] * w; x += sg * 0.012 * w; }
      const ox = tx0 - g.x.x, oz = tz0 - g.x.z, wx = rx + (( x + ox) * ca + (z + oz) * sa) * sc, wz = rz + (-(x + ox) * sa + (z + oz) * ca) * sc, down = g.toe.y < 0.045 && g.x.y < (moving ? 0.19 : 0.135); // toe in the world
      const far = Math.hypot(L.x - wx, L.z - wz), turn = Math.abs(wrapA(L.yaw - (a + ty)));
      if (!L.on) { if (down) { L.on = true; L.x = wx + L.ox; L.z = wz + L.oz; L.yaw = a + ty + L.oy; } }
      else if (!down || far > 0.45) { L.on = false; }
      else if (!moving && L.st < 0 && (far > (this.stW > 0.5 ? 0.07 : 0.10) || turn > 0.34) && this.plant[1 - i].st < 0) { L.st = 0; L.fx = L.x; L.fz = L.z; L.fy = L.yaw; }
      else if (moving && (far > 0.13)) { L.on = false; }
      if (L.st >= 0) { L.st += dt / 0.36; const k = sstep(L.st); L.x = L.fx + (wx - L.fx) * k; L.z = L.fz + (wz - L.fz) * k; L.yaw = L.fy + wrapA(a + ty - L.fy) * k; L.lift = Math.sin(Math.min(1, L.st) * Math.PI) * 0.045; if (L.st >= 1) { L.st = -1; L.lift = 0; } }
      if (L.on) { L.ox = L.x - wx; L.oz = L.z - wz; L.oy = wrapA(L.yaw - (a + ty)); } else { const k = Math.exp(-11 * dt); L.ox *= k; L.oz *= k; L.oy *= k; L.lift *= k; if (L.st >= 0) L.st = -1; }
      const mx = (L.ox * ca - L.oz * sa) / sc, mz = (L.ox * sa + L.oz * ca) / sc, ry = ty + L.oy, c = Math.cos(ry), s = Math.sin(ry); // back to model space; the foot turns about its toe
      const hx = -ox, hz = -oz; out.push({ sd, t: new THREE.Vector3(x + ox + mx + hx * c + hz * s, g.x.y + L.lift, z + oz + mz - hx * s + hz * c), q: new THREE.Quaternion().setFromAxisAngle(UP, ry).multiply(g.q) });
    }
    for (const o of out) this.legIK(Q, P, o.sd, o.t, o.q);
  }
  special(name) { // poses the capture library does not have, built once per skeleton from a neutral stance
    const key = this.def.sk + name; if (Person.cache.has(key)) return Person.cache.get(key);
    const Q = new Float32Array(this.n * 4), p = [0, 0, 0]; sample(this.A.clips.idle_breathe_01, 0, Q, p); p[0] = p[2] = 0; const R = (...a) => this.rot(Q, p, ...a), b = (s) => (s === 'L' ? 1 : -1);
    if (name === 'float') { // neutral body posture measured in weightlessness: hips and knees half bent, arms drifting up in front
      R('Spine1', 1, 0, 0, 0.10); R('Neck', 1, 0, 0, 0.10); R('Head', 1, 0, 0, -0.16);
      for (const s of 'LR') { const k = b(s), j = s === 'L' ? 0.06 : -0.05; R(s + ' Thigh', 1, 0, 0, -0.95 + j); R(s + ' Thigh', 0, 0, 1, 0.13 * k); R(s + ' Calf', 1, 0, 0, 1.28 - j * 2); R(s + ' Foot', 1, 0, 0, 0.42); 
        R(s + ' UpperArm', 0, 0, 1, 0.42 * k); R(s + ' UpperArm', 1, 0, 0, -0.85 - j); R(s + ' Forearm', 1, 0, 0, -0.75 + j); R(s + ' Forearm', 0, 1, 0, -0.35 * k); R(s + ' Hand', 1, 0, 0, 0.25); }
    }
    const out = { Q, p }; Person.cache.set(key, out); return out;
  }
  // --- public
  get position() { return this.root.position; }
  place(pos, yaw) { if (pos) this.root.position.set(...(pos.toArray ? pos.toArray() : pos)); if (yaw != null) { this.yaw = yaw; this.wantYaw = null; } this.root.rotation.y = this.yaw; return this; }
  face(yaw) { this.wantYaw = yaw; return this; }
  setProbe(probe, k = 1) { this.probe = probe; for (const m of this.meshes) { m.material = m.userData.baseMat; } if (probe) { const h = this.hair, hp = h?.parent; h?.removeFromParent(); applyProbe(this.model, probe, k); if (h) { hp.add(h); const m = h.material; m.envMap = probe.texture; m.envMapIntensity = k; if (probe.box) { m.defines = { ...m.defines, BOX_PROJ: '' }; m.userData.probeBox = probe.box; } m.needsUpdate = true; } } return this; }
  lookAt(t) { this.look.off = t === false; this.look.target = !t ? null : t.isObject3D ? t : t.toArray ? t : new THREE.Vector3(...t); return this; }
  expression(name, k = 1) {
    const E = { smile: { MouthSmileLeft: 0.55, MouthSmileRight: 0.5, CheekSquintLeft: 0.35, CheekSquintRight: 0.35, EyeSquintLeft: 0.25, EyeSquintRight: 0.25 }, worry: { BrowInnerUp: 0.7, MouthFrownLeft: 0.3, MouthFrownRight: 0.3 }, stern: { BrowDownLeft: 0.6, BrowDownRight: 0.6, MouthPressLeft: 0.4, MouthPressRight: 0.4 }, sad: { BrowInnerUp: 0.6, MouthFrownLeft: 0.5, MouthFrownRight: 0.5, EyeLookDownLeft: 0.2, EyeLookDownRight: 0.2 }, surprise: { BrowInnerUp: 0.7, BrowOuterUpLeft: 0.7, BrowOuterUpRight: 0.7, JawOpen: 0.12 } }[name] || {};
    this.expr = { ...this.def.expr }; for (const m in E) this.expr[m] = Math.max(this.expr[m] || 0, E[m] * k); return this;
  }
  talk(on) {
    const s = this.sp; this.chat = false; s.user = !!on; if (!!on === s.on && typeof on !== 'string') return this; s.on = !!on; s.text = typeof on === 'string' ? on.toLowerCase() : null; s.i = 0; s.next = 0; s.pause = 0;
    const still = this.family === 'float' || /^(sit|crouch)/.test(this.anim || ''), cam = engine && engine.camera;
    if (on && !still && cam) { const dx = cam.position.x - this.root.position.x, dz = cam.position.z - this.root.position.z; if (Math.hypot(dx, dz) < 4 && !this.look.target) { this.homeYaw ??= this.yaw; this.wantYaw = Math.atan2(-dx, -dz); } } // turn to the player
    if (!on && this.homeYaw != null) { if (!this.path) this.wantYaw = this.homeYaw; this.homeYaw = null; }
    if (this.path && on) { this.paused = true; this.walking = false; this.play('talk', { fade: 0.4 }); return this; } if (this.path) { this.paused = false; return this; }
    if (this.family === 'float' || /^(sit|crouch)/.test(this.anim || '')) return this;
    if (on) { if (this.family !== 'talk') { this.before = this.anim; this.play('talk', { fade: 0.7 }); } } else if (this.family === 'talk') this.play(this.before && this.before !== 'talk' ? this.before : 'idle', { fade: 0.9 });
    return this;
  }
  play(anim = 'idle', { fade = 0.5, loop, once } = {}) {
    const fam = FAMILY[anim] ? anim : this.A.clips[anim] ? null : 'idle'; this.anim = anim; this.family = fam; this.once = once ?? (loop === false || (loop === undefined && ONCE.has(anim)));
    if (!this.once) this.baseAnim = anim; this.vi = fam ? Math.floor(rnd(FAMILY[fam].length)) : 0; if (fam === 'think' || fam === 'sit' || fam === 'sit_think') this.vi = 0;
    if (fam === 'sit_table') this.vi %= 2; this.start(fam ? FAMILY[fam][this.vi] : anim, fade); return this;
  }
  start(name, fade) {
    const c = this.A.clips[name] || this.A.clips.idle_breathe_01; this.F.set(this.O0 || this.rest); this.fpos = [...(this.pos0 || this.opos)]; this.fade = 0; this.fadeT = this.clip ? Math.max(0.05, fade) : 0.001; this.clip = c;
    this.ct = this.once || !this.started ? (this.once ? 0 : rnd(c.dur)) : 0; if (name.startsWith('walk')) this.ct = 0; this.started = true; this.hold = this.once ? c.dur : c.dur * (c.dur < 14 ? Math.max(1, Math.round(rnd(1, 2.4))) : 1);
  }
  stop() { this.path = null; this.pathDone?.(false); this.pathDone = null; if (this.clip && this.clip.name.startsWith('walk')) this.play(this.after || 'idle', { fade: 0.35 }); return this; }
  // somebody stands or comes along where the next steps lead: the angle by which to turn aside (right is positive)
  aside(yaw, d) {
    const r = this.root.position, fx = -Math.sin(yaw), fz = -Math.cos(yaw), B = [], M = [];
    for (const q of people) { if (q === this || !q.root.parent || q.home0 !== this.home0) continue; const o = q.root.parent === this.root.parent ? q.root.position : q.root.getWorldPosition(v1), dx = o.x - r.x, dz = o.z - r.z, a = dx * fx + dz * fz; if (a < -0.15 || a > 2.8 || a > d + 0.2 || Math.abs(o.y - r.y) > 1) continue; const s = -dx * fz + dz * fx, on = q.walking && Math.cos(q.yaw - yaw) < 0, w = on ? 0.52 : q.walking ? 0.6 : 0.70; if (q.walking && !on && a > 1.2) continue; const k = on ? 0.12 : 0; if (Math.abs(s) < w + 0.75) B.push([s - w - k, s + w - k, a]); }
    if (!B.length) return 0; B.sort((a, b) => a[0] - b[0]); for (const b of B) { const l = M[M.length - 1]; if (l && b[0] < l[1] + 0.05) { l[1] = Math.max(l[1], b[1]); l[2] = Math.min(l[2], b[2]); } else M.push([...b]); }
    const h = M.find((m) => m[0] < 0 && m[1] > 0); if (!h) return 0; const near = Math.abs(h[1] + h[0]) < 0.5; let to = near && this.lean0 ? h[this.lean0 > 0 ? 1 : 0] : h[1] < -h[0] ? h[1] : h[0]; if (this.lane && !this.lane(r.x + fx * h[2] - fz * to, r.z + fz * h[2] + fx * to)) to = h[to > 0 ? 0 : 1]; this.lean0 = Math.sign(to); return clamp(Math.atan2(to, Math.max(0.6, h[2])), -1.15, 1.15);
  }
  walkTo(pts, { speed, loop = false, anim = 'walk', then, round = false } = {}) {
    if (!pts || !pts.length) return Promise.resolve(false); if (!Array.isArray(pts) || typeof pts[0] === 'number') pts = [pts]; this.pathDone?.(false);
    this.after = then || (this.baseAnim && !/^walk|stroll|^sit|talk/.test(this.baseAnim) ? this.baseAnim : 'idle'); this.paused = false; this.path = pts.map((p) => (p.toArray ? p.clone() : new THREE.Vector3(...p))); this.pi = 0; this.loop = loop; this.walkAnim = anim; this.v = 0; this.wait = 0; this.round = round; this.lean = 0;
    this.wspeed = speed || this.A.clips[FAMILY[anim]?.[0] || 'walk_neutral_01'].speed * (this.def.scale || 1) * rnd(0.96, 1.05); return new Promise((r) => { this.pathDone = r; });
  }
  attach(obj, hand = 'R') { const b = this.bones[this.ix[hand + ' Hand']]; b.add(obj); return obj; }
  headPos(v = new THREE.Vector3()) { return this.bones[this.ix.Head].getWorldPosition(v).add(v1.set(0, 0.08, 0)); }
  setFine(k) { if (k === !!this.fine) return; if (!k) { this.fine = false; for (const m of this.meshes) if (m.userData.fine && m.geometry === m.userData.fine) m.geometry = m.userData.nearGeo; return; }
    for (const m of this.meshes) { const p = m.userData.part, g = m.userData.nearGeo; const hat = p === 'head' && /^(teo|pavlenko)$/.test(this.id); if (!/^(head|body)$/.test(p) || (g.index.count > 21000 && !hat)) continue; if (!g.userData.finer) { if (fineBusy) return; fineBusy = true; const U = g.attributes.uv; g.userData.finer = finer(g, hat ? (i) => U.getX(i) > 0.36 && U.getY(i) > 0.6 && !(this.id === 'teo' && U.getX(i) > 0.495 && U.getX(i) < 0.655 && U.getY(i) > 0.66 && U.getY(i) < 0.93) : null, g.userData.own, 0.00028 * unitOf(m)); } m.userData.fine = g.userData.finer; } this.fine = true; for (const m of this.meshes) if (m.userData.fine) m.geometry = m.userData.fine; }
  setLod(k) { if (k === this.lod) return; this.lod = k; for (const m of this.meshes) { if (/decal|pistol/.test(m.userData.part)) m.visible = !k; if (m.userData.part === 'visor') m.castShadow = !k; if (m.userData.part === 'opacity' && m.userData.lash !== undefined) m.visible = !!m.userData.keep; if (m.userData.part === 'cards') m.visible = false; if (m.userData.farGeo) m.geometry = k ? m.userData.farGeo : m.userData.nearGeo; } }
  setSmall(on) { if (on === this.small) return; this.small = on; for (const m of this.meshes) if (/glasses/.test(m.userData.part)) m.visible = on; for (const g of [this.glass, this.paper, ...(this.held || [])]) if (g) g.visible = on; } // spectacles and what the hands hold: gone only where they are a pixel wide
  update() { /* driven by people.update */ }
  dispose() { if (!this.alive) return; this.alive = false; people.delete(this); this.pathDone?.(false); this.root.removeFromParent(); this.blob.material.dispose(); this.restM?.material.dispose(); if (this.hair) { this.hair.material.dispose(); this.hair.geometry.dispose(); } for (const m of this.meshes) m.skeleton?.dispose(); }

  // --- per frame
  move(dt) {
    const r = this.root.position, cam = engine && engine.camera; let want = 0;
    if (this.path && !this.paused) {
      const t = this.path[this.pi], dx = t.x - r.x, dz = t.z - r.z, d = Math.hypot(dx, dz), last = this.pi === this.path.length - 1 && !this.loop;
      if (d < (last ? 0.06 : 0.35) || (last && d < 0.25 && this.v < 0.12 && this.walking)) { if (last) { const f = this.pathDone; this.path = null; this.pathDone = null; this.walking = false; this.play(this.after, { fade: 0.4 }); f?.(true); } else this.pi = (this.pi + 1) % this.path.length; }
      else {
        let ty = Math.atan2(-dx, -dz); this.block = 0;
        if (cam) { const px = cam.position.x - r.x, pz = cam.position.z - r.z, pd = Math.hypot(px, pz); if (pd < 1.7 && pd < d + 0.4) { const a = wrapA(Math.atan2(-px, -pz) - ty); if (Math.abs(a) < 1.0) { if (pd < 0.75) this.block = 1; else ty -= (a >= 0 ? 1 : -1) * 0.75 * (1 - Math.abs(a)) * (1.9 - pd); } } }
        if (this.round) { const g = this.aside(ty, d); if (!g && Math.abs(this.lean) < 0.03) this.lean0 = 0; this.lean = damp(this.lean, g, g ? 5 : 2.5, dt); ty -= this.lean; if (Math.abs(this.lean) > 0.12 && d < 1.1) this.pi = (this.pi + 1) % this.path.length; } if (this.stopFor?.(r, ty)) this.block = 1;
        const dy = wrapA(ty - this.yaw), turnFirst = Math.abs(dy) > (this.v > 0.2 ? 1.9 : 0.7);
        this.yaw = wrapA(this.yaw + clamp(dy * 5, -2.6, 2.6) * dt); want = this.block || turnFirst ? 0 : this.wspeed * (last ? clamp(d / 0.45, 0.3, 1) : 1); this.turning = turnFirst;
        const mv = want > 0 || turnFirst; if (mv && !this.walking) { this.walking = true; this.once = false; this.family = this.walkAnim; this.anim = this.walkAnim; this.start(FAMILY[this.walkAnim]?.[0] || 'walk_neutral_01', 0.3); } else if (!mv && this.walking) { this.walking = false; this.family = 'idle'; this.start('idle_breathe_01', 0.3); }
      }
    } else if (this.wantYaw != null) { const dy = wrapA(this.wantYaw - this.yaw); this.yaw = wrapA(this.yaw + clamp(dy * 4, -2, 2) * dt); if (Math.abs(dy) < 0.02) this.wantYaw = null; }
    this.v = damp(this.v || 0, want, 6, dt); if (this.v > 0.01 && this.path && !this.paused) { r.x -= Math.sin(this.yaw) * this.v * dt; r.z -= Math.cos(this.yaw) * this.v * dt; const g = this.ground; if (g) r.y = damp(r.y, g(r.x, r.z), 14, dt); else if (this.path) r.y += (this.path[this.pi].y - r.y) * Math.min(1, this.v * dt / Math.max(0.2, Math.hypot(this.path[this.pi].x - r.x, this.path[this.pi].z - r.z))); }
    this.root.rotation.y = this.yaw;
    this.rate = this.clip && this.clip.speed ? (this.turning && this.v < 0.2 ? 0.75 : Math.max(0.25, this.v / (this.clip.speed * (this.def.scale || 1)))) : 1;
  }
  step(dt, dist) {
    const n = this.n, c = this.clip, float = this.family === 'float', near = dist < 24; this.t += dt; const T = this.t + this.phase;
    this.ct += dt * this.rate; this.hold -= dt;
    if (this.hold <= 0 && !this.walking) { if (this.once) { this.once = false; this.play(this.baseAnim || 'idle', { fade: 0.5 }); } else if (this.family && FAMILY[this.family].length > 1) { const f = FAMILY[this.family]; this.vi = (this.vi + 1 + Math.floor(rnd(f.length - 1))) % f.length; if (this.dk && f[this.vi] === 'sit_table_idle_relaxed_01') this.vi = 0; this.start(f[this.vi], 0.9); } else this.hold = 5; }
    sample(this.clip, this.ct, this.Q, this.pos); const P = this.pos, sit = this.clip.name.startsWith('sit');
    if (sit || float || this.clip.name.startsWith('crouch')) { P[0] -= this.clip.cx; P[2] -= this.clip.cz; }
    if (float) { const s = this.special('float'); mixPose(s.Q, this.Q, 0.10, this.Q, n); P[0] = P[2] = 0; P[1] = this.offs[0].y; }
    if (this.fade < 1) { this.fade = Math.min(1, this.fade + dt / this.fadeT); const w = sstep(this.fade); mixPose(this.F, this.Q, w, this.Q, n); for (let i = 0; i < 3; i++) P[i] = this.fpos[i] + (P[i] - this.fpos[i]) * w; }
    (this.O0 ||= new Float32Array(n * 4)).set(this.Q); this.pos0 = [...P]; const Q = this.Q;
    const std = !sit && !float && dist < 26 && !this.def.suited, stand = std && !this.walking && (STANDING.test(this.family || '') || !this.family); if (stand && !this.near0 && this.home0) this.settle(); this.stW = damp(this.stW, stand ? 1 : 0, 3, dt); const plant = !float && dist < 26 && this.family !== 'lean' && !((this.pose === 'wall' || this.dk) && this.wall && stand) && !this.clip.name.startsWith('crouch');
    if (plant) { this.fk(Q, P); this.F0 = ['L', 'R'].map((s) => ({ x: this.X[this.ix[s + ' Foot']].clone(), toe: this.X[this.ix[s + ' Toe0']].clone(), q: this.W[this.ix[s + ' Foot']].clone() })); if (this.stW > 0.01) this.stance(Q, P, dt, T); } else this.plant.forEach((l) => { l.on = false; l.ox = l.oz = l.oy = 0; l.st = -1; });
    if (sit && near) { const sw = (f, p) => Math.sin(T * f + p) * 0.6 + Math.sin(T * f * 1.83 + p * 2) * 0.4; this.rot(Q, P, 'Spine', 1, 0, 0, 0.055 * sw(0.21, 1) + 0.03); this.rot(Q, P, 'Spine1', 0, 0, 1, 0.050 * sw(0.17, 3) + 0.03 * (this.def.side ?? this.toe[0] * 5 - 0.6)); this.rot(Q, P, 'Spine2', 0, 1, 0, 0.06 * sw(0.13, 5)); }
    if (near && sit && !this.acting) this.life.seat(Q, P, dt); if (near && sit) this.lapHands(Q, P, dt, T); if (near && (sit || this.family === 'float')) this.gesture(Q, dt);
    if (float) { // slow drift of loose limbs
      const o = (nm, x, y, z, a) => { const i = this.ix[nm] * 4; q1.fromArray(Q, i); q2.setFromAxisAngle(v5.set(x, y, z), a); q1.multiply(q2).toArray(Q, i); }, s = (f, p) => Math.sin(T * f + p);
      o('L UpperArm', 0, 0, 1, s(0.31, 1) * 0.09); o('R UpperArm', 0, 0, 1, s(0.27, 3) * 0.09); o('L Forearm', 0, 0, 1, s(0.41, 2) * 0.10); o('R Forearm', 0, 0, 1, s(0.37, 5) * 0.10); o('L Thigh', 0, 0, 1, s(0.23, 1) * 0.05); o('R Thigh', 0, 0, 1, s(0.21, 4) * 0.05); o('L Calf', 0, 0, 1, s(0.29, 2) * 0.07); o('R Calf', 0, 0, 1, s(0.26, 6) * 0.07); o('L Hand', 0, 0, 1, s(0.5, 0) * 0.12); o('R Hand', 0, 0, 1, s(0.46, 2) * 0.12);
      this.inner.position.set(s(0.17, 0) * 0.05, s(0.23, 2) * 0.045, s(0.13, 4) * 0.05); this.inner.rotation.set(s(0.15, 1) * 0.06, Math.PI + s(0.11, 3) * 0.10, s(0.19, 5) * 0.05);
    }
    const lean = this.family === 'lean' ? 1 : stand && (this.pose === 'wall' || this.dk) && this.wall && !this.sp.on ? clamp((this.wall - 0.10) / 0.17, 0, 1.3) : 0; this.leanW = damp(this.leanW || 0, lean, 3, dt); const seatOff = sit && this.seatH != null ? (this.seatH - 0.485) / (this.def.scale || 1) : 0; this.seatO = damp(this.seatO ?? seatOff, seatOff, 4, dt);
    if (this.leanW > 0.01 || Math.abs(this.seatO) > 0.004) {
      this.fk(Q, P); const f = ['L', 'R'].map((s) => ({ s, x: this.X[this.ix[s + ' Foot']].clone(), q: this.W[this.ix[s + ' Foot']].clone() })); const w = this.leanW;
      P[1] += this.seatO - 0.035 * w; P[2] -= 0.17 * w; if (w > 0.01) { this.rot(Q, P, 'Spine', 1, 0, 0, -0.10 * w); this.rot(Q, P, 'Neck', 1, 0, 0, 0.13 * w); } for (const k of f) this.legIK(Q, P, k.s, k.x, k.q);
    }
    const bp = T * (this.sp.on ? 1.9 : 1.5), br = (Math.sin(bp) + 0.22 * Math.sin(bp * 2 + 0.6)) * 0.015; if (near) { this.addX('Spine2', br); this.addX('Spine1', br * 0.5); this.addX('Neck', -br * 1.1); this.fk(Q, P); this.rot(Q, P, 'L Clavicle', 0, 0, 1, br * 1.1); this.rot(Q, P, 'R Clavicle', 0, 0, 1, -br * 1.1); }
    if (near && !this.def.suited) { this.sip = 0; const wantH = this.pose !== 'none' && stand && !this.dk && HABIT.test(this.family || '') && !this.sp.on && (this.fade > 0.5 || (this.pose === 'counter' && this.poseW > 0.5)); /* hands on a desk stay there while one idle runs into the next */ this.poseW += clamp((wantH ? 1 : 0) - this.poseW, -dt / 0.7, dt / 0.9); this.fk(Q, P); if (this.pose !== 'none') { this.habit(Q, P, dt, T); if (this.poseW > 0.3 && this.pose === 'polish') this.holdThings(); if (this.poseW > 0.2 && this.pose === 'paper' && !this.paper) { this.paper = this.grip(makePaper(), 'L'); } if (this.paper) this.paper.visible = this.poseW > 0.2; } if (this.held && this.poseW < 1) for (const sd of 'LR') this.fingers(Q, sd, sd === 'L' ? 0.78 : 0.70, 1 - this.poseW); if (this.dk) this.drinking(Q, P, dt, T, sit); else if (stand && this.pose === 'none') for (const sd of 'LR') this.fingers(Q, sd, 0.36, 0.6 * (1 - this.sp.w), 0.08); }
    if (plant) this.feet(Q, P, dt); this.acting?.body(Q, P, dt, T);
    if (dist < 20 && !this.def.suited) this.gaze(dt, dist, T); else if (this.def.suited && near) this.gaze(dt, dist, T); if (this.acting) this.acting.arms(Q, P, dt); else if (near && dist < 14 && !float && !this.def.suited && !this.job) this.life.hands(Q, P, dt, T, sit); // after the turn of the shoulders, so that hands stay where they hold
    for (let i = 0; i < n; i++) this.bones[i].quaternion.fromArray(Q, i * 4); this.bones[0].position.set(P[0], P[1], P[2]);
    this.acting?.settle(P); if (dist < 16) this.face_(dt, dist, T);
    if (this.rests !== undefined && dist < 12 && !float) { this.fk(Q, P); if (!this.restM) this.root.add(this.restM = makeRest()); const M = this.restM, u = M.material.uniforms, k = this.def.scale || 1, y = this.rests; let any = 0; M.visible = true; M.position.y = y * k + 0.002;
      ['L', 'R'].forEach((s, i) => { const h = this.X[this.ix[s + ' Hand']], f = this.X[this.ix[s + ' Finger21']] || h, w = Math.max(0, 1 - Math.max(0, f.y - y - 0.035) / 0.05); any += w; u[i ? 'uB' : 'uA'].value.set(-h.x * k, -h.z * k, -f.x * k, -f.z * k); u.uK.value[i ? 'y' : 'x'] = w; }); M.visible = any > 0.02; } else if (this.restM) this.restM.visible = false;
    if (this.blob.visible) { if (float && !this.acting) this.blob.visible = false; else if (dist < 25) { this.fk(Q, P); const k = this.def.scale || 1, u = this.blob.material.uniforms; const L = this.X[this.ix['L Foot']], R = this.X[this.ix['R Foot']]; u.uL.value.set(-L.x * k, Math.max(0, L.y - 0.12), -(L.z + 0.06) * k); u.uR.value.set(-R.x * k, Math.max(0, R.y - 0.12), -(R.z + 0.06) * k); const l = this.X[this.ix['L Toe0']], r = this.X[this.ix['R Toe0']], y0 = this.restX, a = this.ix['L Foot'], b = this.ix['L Toe0']; if (l && r) { u.uA.value.set(-L.x * k, -L.z * k, -l.x * k, -l.z * k); u.uB.value.set(-R.x * k, -R.z * k, -r.x * k, -r.z * k); u.uH.value.set(L.y - y0[a].y, l.y - y0[b].y, R.y - y0[a].y, r.y - y0[b].y); } } }
  }
  settle() { // once, when somebody can see it: look at what is around and choose how to stand
    this.near0 = true; const pl = ctxRef?.player, r = this.root.position, f = v1.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)).clone(), ray = (h, k, far) => { try { return pl?.raycast?.(new THREE.Vector3(r.x, r.y + h, r.z), f.clone().multiplyScalar(k), far) || null; } catch { return null; } };
    this.top = null; for (const d of [0.34, 0.44, 0.56]) { if (this.top) break; let h = null; try { h = pl?.raycast?.(new THREE.Vector3(r.x + f.x * d, r.y + 1.42, r.z + f.z * d), new THREE.Vector3(0, -1, 0), 0.75); } catch { h = null; } if (h && h.distance > 0.2) { const y = 1.42 - h.distance; if (y > 0.7 && y < 1.2) this.top = { y, d }; } }
    this.palms = null; if (this.top && this.top.y <= (this.def.scale || 1)) { const yT = this.top.y, at = (x, d) => { const px = r.x + f.x * d + f.z * x, pz = r.z + f.z * d - f.x * x; let h = null; try { h = pl?.raycast?.(new THREE.Vector3(px, r.y + 1.42, pz), new THREE.Vector3(0, -1, 0), 0.75); } catch { h = null; } return h && Math.abs(1.42 - h.distance - yT) < 0.012 ? { x: px, z: pz } : null; };
      this.palms = [1, -1].map((g) => { let any = null; for (const x of [0.20, 0.16, 0.24, 0.12]) for (let d = 0.26; d < 0.56; d += 0.03) if (at(x * g, d)) { const q = at(x * g, d + 0.085 + (g > 0 ? 0 : 0.03)); if (q) { any ||= q; if (at(x * g, d + 0.22) && at(x * g + 0.05, d + 0.16) && at(x * g - 0.05, d + 0.16)) return q; } break; } return any; }); if (!this.palms[0] && !this.palms[1]) this.palms = null; }
    const back = ray(1.2, -1, 0.42) || (this.dk ? ray(0.9, -1, 0.5) : null); this.wall = back ? back.distance : null; if (back && !this.dk) { const sd = (k) => { try { const h = pl.raycast(new THREE.Vector3(r.x + f.z * k, r.y + 1.2, r.z - f.x * k), f.clone().multiplyScalar(-1), 0.7); return h ? h.distance : 9; } catch { return back.distance; } }; if (Math.max(Math.abs(sd(0.24) - back.distance), Math.abs(sd(-0.24) - back.distance)) > 0.07) this.wall = null; } /* a wall that runs past at an angle is not one to lean on: the arm would be in it */ const auto = this.pose === 'auto', id = this.id; if (this.pose === 'counter' && !this.top) this.pose = id === 'teo' ? 'behind' : 'none'; if (!auto) return;
    if (this.top && this.family !== 'listen') this.pose = 'counter'; else if (this.wall && this.family !== 'talk') this.pose = 'wall';
    else { const L = { citizen_01: ['crossed', 'clasp'], citizen_02: ['pockets', 'crossed', 'pocket'], citizen_03: ['pockets', 'crossed', 'paper'], citizen_04: ['pockets', 'pocket', 'crossed'], citizen_05: ['crossed', 'clasp', 'paper'], citizen_06: ['pocket', 'paper', 'pockets'], citizen_07: ['crossed', 'pockets', 'clasp'], citizen_08: ['behind', 'pockets', 'crossed'], crew_01: ['hip', 'crossed'], crew_02: ['crossed', 'hip'], crew_03: ['hip', 'crossed'], crew_04: ['crossed', 'hip'] }[id] || ['none']; this.pose = L[Math.floor(Math.abs(Math.sin(r.x * 12.9 + r.z * 78.2)) * 997) % L.length]; }
  }
  holdThings() { // things in the hands of a barkeeper
    if (this.held) return; const g = makeGlass('tea'); g.userData.liquid.visible = false; this.held = [this.grip(g, 'L'), this.grip(makeRag(), 'R')];
  }
  grip(o, sd, r = 0) { // put an object upright into a closed hand; r: how thick it is there
    const H = this.handRest[sd], c = this.ix[sd + ' Hand'], inv = this.restW[c].clone().invert(), s = 1 / (this.def.scale || 1); o.position.copy(r ? this.wrap(sd, r).at : H.grip).applyQuaternion(inv); o.quaternion.copy(inv).multiply(new THREE.Quaternion().setFromUnitVectors(UP, H.t)); o.scale.setScalar(s); this.bones[c].add(o); if (this.probe) applyProbe(o, this.probe, 1); return o;
  }
  drinks(kind) { const k = typeof kind === 'string' ? kind : 'tea'; if (this.dk) return; this.glassH = (DRINKS[k] || DRINKS.tea)[1]; this.glassR = (DRINKS[k] || DRINKS.tea)[2]; this.glass = this.grip(makeGlass(k), 'R', this.glassR * 0.9); this.dk = { w: 1, t: rnd(1, 12), ph: -1, left: 1 }; }
  addX(name, a) { const i = this.ix[name] * 4, Q = this.Q; q1.fromArray(Q, i); q2.setFromAxisAngle(v5.set(0, 0, 1), a); q1.multiply(q2).toArray(Q, i); }
  gaze(dt, dist, T) {
    const L = this.look, Q = this.Q, ih = this.ix.Head, inn = this.ix.Neck; this.fk(Q, this.pos);
    // where the clip points the head
    q1.copy(this.W[ih]).multiply(q2.copy(this.restW[ih]).invert()); v1.set(0, 0, 1).applyQuaternion(q1); const by = Math.atan2(v1.x, v1.z), bp = Math.asin(clamp(v1.y, -1, 1));
    let tgt = null; if (!L.off) { if (this.mate && dist > 2.3) tgt = this.mate.headPos(v2); else if (L.target) tgt = L.target.isObject3D ? L.target.getWorldPosition(v2) : v2.copy(L.target); else if (engine && dist < 4.6 && !this.def.suited) tgt = v2.copy(engine.camera.position); }
    let ty = 0, tp = 0, w = 0;
    if (tgt) { this.inner.updateWorldMatrix(true, false); this.inner.worldToLocal(tgt); v3.copy(this.X[ih]); v3.y += 0.09; tgt.sub(v3); const y = Math.atan2(tgt.x, tgt.z), p = Math.atan2(tgt.y, Math.hypot(tgt.x, tgt.z)); const lim = this.path ? 1.0 : 1.5; w = 1 - sstep((Math.abs(y) - lim) / 0.35); ty = wrapA(y - by); tp = p - bp; }
    let away = null; if (!this.path && !L.off && !L.target && !this.acting && !this.job && !this.def.suited && !(this.mate && dist > 2.3)) { away = this.life.regard(dt, w > 0.4, people); if (away) { ty = wrapA(clamp(away[0], -1.2, 1.2) - by); tp = away[1] - bp; w = 0.85; } }
    if (w > 0.4 && !this.path && !away) { L.keep = (L.keep ?? rnd(2, 6)) - dt; if (L.keep < 0) { L.glance = rnd(0.5, 1.4); L.gy = rnd(-0.5, 0.5); L.gp = rnd(-0.25, 0.08); L.keep = rnd(4, 11); } }
    if (this.sip > 0.05) w *= 1 - this.sip; if (this.sp.on && this.sp.v === 'Sil' && !(L.glance > 0) && rnd() < dt * 0.9) { L.glance = rnd(0.35, 0.9); L.gy = rnd(-0.32, 0.32); L.gp = rnd(-0.16, 0.12); }
    let ey = ty, ep = tp; if (L.glance > 0) { L.glance -= dt; ey += L.gy; ep += L.gp; }
    const nk = this.acting ? this.acting.neck : 1, hy = clamp(ty, -1.15, 1.15) * w * 0.88 * nk, hp = clamp(tp, -0.55, 0.62) * w * 0.88 * nk; // head eases, eyes jump
    const s = 5.2; L.vy = (L.vy || 0) + ((hy - L.yaw) * s * s - (L.vy || 0) * 2 * s) * Math.min(dt, 0.05); L.yaw += L.vy * Math.min(dt, 0.05); L.vp = (L.vp || 0) + ((hp - L.pitch) * s * s - (L.vp || 0) * 2 * s) * Math.min(dt, 0.05); L.pitch += L.vp * Math.min(dt, 0.05);
    const nodY = this.sp.w * (Math.sin(T * 2.3) * 0.022 + Math.sin(T * 5.1) * 0.012), nodP = this.sp.w * (Math.sin(T * 3.1) * 0.024 + this.sp.amp * 0.045 - (this.sp.beat || 0) * 0.05), roll = this.sp.w * Math.sin(T * 1.3) * 0.03;
    const turn = (name, k) => { const i = this.ix[name]; v4.set(0, 0, 1); q3.setFromAxisAngle(UP, (L.yaw + nodY) * k); const a = by + L.yaw; v5.set(Math.cos(a), 0, -Math.sin(a)); q2.setFromAxisAngle(v5, -(L.pitch + nodP) * k); q3.premultiply(q2); if (roll) q3.premultiply(q2.setFromAxisAngle(v5.set(Math.sin(a), 0, Math.cos(a)), roll * k)); q3.multiply(this.W[i]).normalize(); q1.copy(this.W[this.par[i]]).invert().multiply(q3).normalize().toArray(Q, i * 4); this.fk(Q, this.pos); };
    if (Math.abs(L.yaw) + Math.abs(L.pitch) > 0.002 || this.sp.w > 0.01) { turn('Spine2', 0.14); turn('Neck', 0.36); turn('Head', 0.50 / 1); }
    if (dist < 9 && this.eyes.length) {
      L.st -= dt; if (L.st < 0) { L.st = rnd(0.25, 1.6); L.sx = rnd(-0.035, 0.035); L.sy = rnd(-0.02, 0.02); if (w < 0.4 && rnd() < 0.35) { L.wx = rnd(-0.3, 0.3); L.wy = rnd(-0.12, 0.05); } }
      const vx = w > 0.4 ? ey - L.yaw : L.wx || 0, vy = w > 0.4 ? ep - L.pitch : L.wy || 0; const ek = this.acting ? 0.4 + 0.42 * nk : 1, ax = clamp(vx, -0.52 * ek, 0.52 * ek) + L.sx, ay = clamp(vy, -0.35 * ek, 0.13 * ek) + L.sy - (this.acting ? 0.17 * (1 - nk) : 0); /* a head that cannot turn does not roll its eyes to the corners either */
      const k = 1 - Math.exp(-28 * dt); if (Math.abs(ax - L.eyaw) > 0.3 && this.blink.on < 0 && rnd() < 0.3) this.blink.t = 0; L.eyaw += (ax - L.eyaw) * k; L.epitch += (ay - L.epitch) * k;
      const HW = this.W[ih], a = by + L.yaw; this.eyes.forEach((e, i) => { const conv = (i ? 1 : -1) * clamp(0.032 / Math.max(0.5, dist), 0, 0.05) * (w > 0.4 ? 1 : 0.2); q3.setFromAxisAngle(UP, L.eyaw + conv); q2.setFromAxisAngle(v5.set(Math.cos(a), 0, -Math.sin(a)), -L.epitch); q3.premultiply(q2); q1.copy(HW).invert().multiply(q3).multiply(HW).multiply(this.eyeRest[i]); e.quaternion.copy(q1.normalize()); });
    }
  }
  face_(dt, dist, T) {
    if (!this.morphs.length) return; const t = this.mt; for (const k in this.mw) t[k] = 0; for (const k in this.expr) t[k] = this.expr[k] * (0.8 + 0.2 * Math.sin(T * 0.35 + k.length)); { const u = sstep(Math.sin(T * 0.19 + 1) * 3 - 2), q = sstep(Math.sin(T * 0.143 + 4) * 3 - 2); t.MouthPressLeft = (t.MouthPressLeft || 0) + 0.22 * u; t.MouthPressRight = (t.MouthPressRight || 0) + 0.16 * u; t.BrowInnerUp = (t.BrowInnerUp || 0) + 0.16 * q; if (!this.acting) this.life.face(t, dt); if (this.sip > 0) t.v_U = 0.35 * this.sip; }
    // speech
    const s = this.sp; s.w = damp(s.w, s.on ? 1 : 0, 6, dt);
    if (s.on) { s.next -= dt; if (s.next <= 0) this.phoneme(); }
    if (s.w > 0.01 && s.v) { const c = (s.on ? s.str : 0) * (this.acting ? 0.56 : 1), bw = this.acting ? 0.5 : 1; t['v_' + s.v] = c * s.w; if (s.pv) t['v_' + s.pv] = Math.max(t['v_' + s.pv] || 0, 0.25 * c * s.w); s.beat = damp(s.beat || 0, s.hit > 0 ? 1 : 0, 7, dt); s.hit = (s.hit || 0) - dt; t.JawOpen = (t.JawOpen || 0) + (this.acting ? 0.13 : 0.20) * s.w * s.amp; { const wide = /^(E|I|SS)$/.test(s.v) ? 1 : 0, open = /^(aa|O)$/.test(s.v) ? 1 : 0, u = c * s.w; s.wd = damp(s.wd || 0, wide * u, 9, dt); s.op = damp(s.op || 0, open * u, 9, dt); const add = (k, x) => { t[k] = (t[k] || 0) + x * bw; }; add('MouthSmileLeft', 0.24 * s.wd); add('MouthSmileRight', 0.17 * s.wd); add('CheekSquintLeft', 0.34 * s.wd + 0.14 * s.beat * s.w); add('CheekSquintRight', 0.26 * s.wd + 0.14 * s.beat * s.w); add('EyeSquintLeft', 0.16 * s.wd + 0.12 * s.beat * s.w); add('EyeSquintRight', 0.20 * s.wd + 0.12 * s.beat * s.w); add('MouthFrownLeft', 0.10 * s.op); add('MouthFrownRight', 0.13 * s.op); add('BrowDownLeft', 0.20 * s.w * sstep(Math.sin(T * 0.77 + 2) * 2 - 1)); add('BrowDownRight', 0.24 * s.w * sstep(Math.sin(T * 0.77 + 2) * 2 - 1)); } t.BrowInnerUp = (t.BrowInnerUp || 0) + bw * 0.38 * s.beat * s.w; t.BrowOuterUpLeft = (t.BrowOuterUpLeft || 0) + bw * 0.32 * s.beat * s.w; t.BrowOuterUpRight = (t.BrowOuterUpRight || 0) + bw * 0.22 * s.beat * s.w; s.amp = damp(s.amp, c * ('aEOIU'.includes(s.v[0]) ? 1 : 0.2), 8, dt); t.BrowInnerUp = (t.BrowInnerUp || 0) + bw * 0.25 * s.w * sstep(Math.sin(T * 0.9) * 2 - 0.8); t.BrowOuterUpLeft = (t.BrowOuterUpLeft || 0) + bw * 0.18 * s.w * sstep(Math.sin(T * 0.63 + 1) * 2 - 0.9); }
    this.acting?.face(t, dt, T); const kk = 1 - Math.exp(-16 * dt), ks = 1 - Math.exp(-5 * dt); for (const k in this.mw) this.mw[k] += ((t[k] || 0) - this.mw[k]) * (k[1] === '_' ? kk : ks);
    // blinks and lids that follow the eyes
    const b = this.blink; b.t -= dt; if (b.t <= 0 && b.on < 0) { b.on = 0; b.t = rnd() < 0.15 ? 0.32 : rnd(2, 6.5) * (s.on ? 0.7 : 1); } let bl = 0; if (b.on >= 0) { b.on += dt; const x = b.on; bl = x < 0.07 ? x / 0.07 : x < 0.10 ? 1 : 1 - (x - 0.10) / 0.15; if (x > 0.25) b.on = -1; bl = sstep(bl); }
    const dn = clamp(-this.look.epitch / 0.45, 0, 1), up = clamp(this.look.epitch / 0.45, 0, 1); const lid = 0.075 + 0.03 * Math.sin(T * 0.21); const set = { EyeBlinkLeft: Math.max(bl, lid), EyeBlinkRight: Math.max(bl, lid * 0.85), EyeLookDownLeft: sstep(dn * 1.15 - 0.15) * (1 - bl) * 0.75, EyeLookDownRight: sstep(dn * 1.15 - 0.15) * (1 - bl) * 0.75, EyeLookUpLeft: up * (1 - bl), EyeLookUpRight: up * (1 - bl) }; this.acting?.lids(set, bl);
    for (const m of this.morphs) { const d = m.morphTargetDictionary, I = m.morphTargetInfluences; for (const k in d) I[d[k]] = k in set ? set[k] : this.mw[k]; }
  }
  phoneme() {
    const s = this.sp; s.pv = s.v; let ch = null;
    if (s.text) { ch = s.text[s.i++]; if (ch === undefined) { s.i = 0; ch = '.'; } } else { if (s.pause-- <= 0) { ch = '.'; s.pause = Math.floor(rnd(10, 34)); } else ch = (s.vow = !s.vow) ? 'aeiouaaeio'[Math.floor(rnd(10))] : 'pbmfdtnlkgsrshwv'[Math.floor(rnd(16))]; }
    const M = { a: 'aa', e: 'E', i: 'I', y: 'I', o: 'O', u: 'U', w: 'U', p: 'PP', b: 'PP', m: 'PP', f: 'FF', v: 'FF', t: 'DD', d: 'DD', l: 'nn', n: 'nn', k: 'KK', g: 'KK', q: 'KK', c: 'KK', s: 'SS', z: 'SS', x: 'SS', h: 'aa', j: 'CH', r: 'RR', 'а': 'aa', 'я': 'aa', 'е': 'E', 'э': 'E', 'и': 'I', 'о': 'O', 'у': 'U', 'ю': 'U', 'м': 'PP', 'б': 'PP', 'п': 'PP' }[ch];
    if (ch === ' ') { s.next = 0.03; return; } if (!M && /[.,;:!?]/.test(ch || '.')) { s.v = 'Sil'; s.str = 0; s.next = rnd(0.25, 0.6); s.hit = -1; if (rnd() < 0.4) this.blink.t = 0; return; }
    s.v = M || 'DD'; const vow = /^(aa|E|I|O|U)$/.test(s.v); s.str = vow ? rnd(0.5, 0.95) : s.v === 'PP' || s.v === 'FF' ? 0.8 : rnd(0.3, 0.55); if (vow && s.str > 0.72 && !(s.hit > -0.9)) s.hit = 0.28; s.next = vow ? rnd(0.085, 0.16) : rnd(0.05, 0.09);
  }
}
Person.cache = new Map();

// ---------------------------------------------------------------- API
export async function spawnPerson(ctx, id, o = {}) {
  if (ctx && ctx.engine) { engine = ctx.engine; ctxRef = ctx; } let def = PEOPLE[id], file = fileOf(id);
  if (!def) { console.warn('people: unknown id ' + id); def = PEOPLE.citizen_01; }
  if (o.suit && !def.suited) { file = 'suit'; def = { ...PEOPLE.suited_01, name: def.name, v: id === 'anton' ? 0 : 1, scale: def.sk === 'f' ? 0.95 : 1 }; }
  const [body, A, far] = await Promise.all([loadBody(file), loadAnims(def.sk), loadLods()]);
  const p = new Person(id, def, body, A, o); for (const m of p.meshes) if (m.userData.part !== 'hat' && !(file === 'citizen_07' && m.userData.part === 'head')) /* her coarse head tears open at the temple under the grown hair */ m.userData.farGeo = farGeometry(m.geometry, file, m.userData.part, far); p.place(o.pos || [0, 0, 0], o.yaw || 0); if (o.probe) p.setProbe(o.probe);
  let anim = o.anim || (p.seatH != null ? 'sit' : 'idle'); if (p.seatH != null && !/^sit/.test(anim)) anim = 'sit'; p.play(anim, { fade: 0 }); const dk = o.drink ?? (/^(sit_table|drink)$/.test(anim) ? def.drink || true : false); if (dk && !def.suited) p.drinks(dk); if (p.pose === 'polish') p.holdThings(); if (o.look !== undefined) p.lookAt(o.look);
  for (const m of p.meshes) coarseShadow(m, p); people.add(p); p.step(0.001, 1); p.step(0.02, 1); (o.parent || o.scene)?.add(p.root); return p;
}
// the shadow map gets a fifth of the triangles as soon as you are two steps away: same corners, so the outline on the ground is the same
function coarseShadow(m, p) { let was = null; m.onBeforeShadow = (r, o, c, sc, g) => { const f = m.userData.farGeo; if (was || !f || p.dist < 1.9 || g === f || g.attributes.position !== f.attributes.position) return; was = g.index; g.index = f.index; }; m.onAfterShadow = (r, o, c, sc, g) => { if (was) { g.index = was; was = null; } }; }
let pairT = 0, fineBusy = false;
function converse(list, cam) { // neighbours face each other and take turns; both notice a player who steps up
  const free = list.filter((p) => !p.path && !p.walking && !p.def.suited && !p.sp.user && !PEOPLE[p.id]?.pose && /^(talk|listen|idle|wait)$/.test(p.family || '')); for (const p of free) p.mate = null;
  for (const p of free) { if (p.mate) continue; let b = null, bd = 1.75; for (const q of free) if (q !== p && !q.mate) { const d = p.root.position.distanceTo(q.root.position); if (d < bd) { bd = d; b = q; } } if (!b) continue; p.mate = b; b.mate = p; const a = p.speaks || b.speaks ? null : p; if (a) { a.speaks = true; a.turnT = clock + rnd(4, 9); }
    const s = p.speaks ? p : b, l = s === p ? b : p, pd = Math.min(p.root.position.distanceTo(cam), b.root.position.distanceTo(cam)); for (const q of [p, b]) if (!q.faced) { q.faced = true; const o = q.mate.root.position, r = q.root.position, y = Math.atan2(r.x - o.x, r.z - o.z), k = wrapA(y - q.yaw); if (Math.abs(k) > 0.35) q.wantYaw = q.yaw + k * 0.75; }
    if (pd < 1.9) { for (const q of [p, b]) if (q.chat) { q.chat = false; q.sp.on = false; } if (s.family === 'talk') s.play('listen', { fade: 0.9 }); continue; }
    if (clock > (s.turnT || 0)) { s.speaks = false; l.speaks = true; l.turnT = clock + rnd(4, 10); s.sp.on = s.chat = false; if (s.family !== 'listen') s.play('listen', { fade: 0.9 }); l.play('talk', { fade: 0.8 }); if (pd < 9) { l.sp.on = l.chat = true; l.sp.text = null; } } else if (s.family !== 'talk') s.play('talk', { fade: 0.8 });
  }
}
const camDir = V(), camPos = V();
export function update(dt) {
  if (!engine) return; dt = Math.min(dt, 0.1); fineBusy = false; clock += dt; frame++; const cam = engine.camera, scene = engine.scene; if (scene.userData.film) return; /* a camera outside is showing: nobody has left, they wait where they are */ const px = 2 / (cam.projectionMatrix.elements[5] * (engine.H || 1080)); cam.getWorldDirection(camDir); camPos.setFromMatrixPosition(cam.matrixWorld);
  const list = [...people]; pairT -= dt; if (pairT < 0) { pairT = 0.5; converse(list.filter((p) => p.home0 === scene), camPos); }
  for (const p of list) {
    let top = p.root; while (top.parent) top = top.parent; if (top !== scene) { if (p.home0 && p.home0 !== scene) p.dispose(); continue; } p.home0 = scene; let vis = true; for (let q = p.root; q; q = q.parent) if (!q.visible) vis = false;
    p.root.getWorldPosition(v3); const dx = v3.x - camPos.x, dy = v3.y + 1 - camPos.y, dz = v3.z - camPos.z, d = Math.hypot(dx, dy, dz), behind = d > 3 && (dx * camDir.x + dy * camDir.y + dz * camDir.z) / d < 0.15;
    p.dist = d; p.setLod(d > (p.lod ? 14 : 15.5) ? 1 : 0); p.setSmall(d < (p.small ? 30 : 28)); if (!p.lod && !p.def.suited) p.setFine(vis && d < (p.fine ? 3.4 : 3.0));  if (p.cards) p.cards.visible = !p.lod && d < (p.cards.visible ? 6.5 : 6); if (p.lash) p.lash.visible = p.lash.userData.keep || !p.lod && d < 3.5;
    if (p.hair) { const hd = p.hair; hd.visible = vis && d < 40; if (hd.visible) { const hs = hd.material.userData.hair.uHs.value; const ac = p.acting, free = Math.max(p.family === 'float' ? 1 : 0, ac?.none || 0); hs.w = p.hairSeen ? damp(hs.w, free, 1.5, dt) : free; p.hairSeen = true; hs.set(Math.sin(clock * 0.31 + p.phase) * 0.006 * hs.w, Math.sin(clock * 0.23 + 1) * 0.005 * hs.w, Math.sin(clock * 0.27 + 3) * 0.006 * hs.w, hs.w); if (ac?.hairOff) { hs.x += ac.hairOff.x; hs.y += ac.hairOff.y; hs.z += ac.hairOff.z; } /* pressed back by the thrust, let go when it ends */ if (d < 14 && p.hairMeta.long) hairSwing(hd, hd.material.userData.hair, dt, hs.w); v3.setFromMatrixPosition(p.bones[p.ix.Head].matrixWorld); hairDetail(hd, hd.material.userData.hair, p.hairMeta, Math.max(0.15, v3.distanceTo(camPos) - 0.1), px); } } if (p.job && vis && d < 45) p.job.update(Math.min(dt, 0.1)); p.move(dt); p.acc += dt; const every = !vis ? 0.5 : behind ? 0.2 : d > 45 ? 0.125 : d > 22 ? 0.05 : d > 13 ? 0.033 : 0; if (p.acc >= every) { p.step(Math.min(p.acc, 0.5), d); p.acc = 0; }
  }
}
export const all = () => [...people];
export default { spawnPerson, preloadPeople, update, PEOPLE, ANIMS, all };
