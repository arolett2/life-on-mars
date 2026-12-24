// The spaceport as the outside cameras see it at launch: pad, vehicle, plain, sea and dawn. No people, no hall interior.
// World metres, Y up, -Z north. Vehicle axis at (0, -190), nozzles about 6 m up on the table. Flame trench x -6..6, z -176 (closed) to -236, then a ramp up to -262; floor at y -8, deflector ridge under the vehicle.
import * as THREE from 'three';
import { loadSet } from '../../core/set.js';
import { applyProbe, cloneMaterial } from '../../core/shading.js';
import { createBirds, createMist } from '../earth/fx.js';
import { groundMaterial, apronMaterial, createSurf, layGround } from '../earth/ground.js';
import { farLamps } from './lamps.js';
import * as S from '../../lib/space.js';
import { joinShadows } from './shadowcast.js';

export const AXIS = new THREE.Vector3(0, 0, -190), clamp = THREE.MathUtils.clamp, smooth = THREE.MathUtils.smoothstep;
export const dir = (az, el) => { const a = az * Math.PI / 180, e = el * Math.PI / 180; return new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); };
export const SUN = dir(28, 6); // half an hour after the walk to the pad
// engine bells, relative to the vehicle's foot at (0, 0, -190): exit plane height, exit radius. Five on the core, one on each of four strap-ons.
export const NOZZLES = [...[0, 1, 2, 3, 4].map((k) => { const a = (72 * k + 18) * Math.PI / 180; return { pos: new THREE.Vector3(2.35 * Math.cos(a), 6.4, -2.35 * Math.sin(a)), r: 1.05, core: true }; }),
  ...[0, 1, 2, 3].map((k) => { const a = (45 + 90 * k) * Math.PI / 180; return { pos: new THREE.Vector3(6.35 * Math.cos(a), 5.9, -6.35 * Math.sin(a)), r: 1.25, core: false }; })];

// The flame lights the pad, the tower and its own vehicle as a tall glowing column, not a point: diffuse from four places along it (facet normals, wrapped, so skin panels do not turn into scales), one highlight from the nearest point.
export const FLAME = { uFlA: { value: new THREE.Vector3(0, 6, -190) }, uFlB: { value: new THREE.Vector3(0, 0, -190) }, uFlC: { value: new THREE.Vector3() } };
export function flameLit(root) {
  const seen = new Set(); root.traverse((o) => { const m = o.isMesh && o.material; if (!m || !m.isMeshStandardMaterial || seen.has(m)) return; seen.add(m); const prev = m.onBeforeCompile, key = m.customProgramCacheKey?.() || ''; if (key.startsWith('flame-')) return; // the library's materials outlive the stage: a second flight finds them done already, and twice does not compile
    m.onBeforeCompile = function (s, r) { prev.call(this, s, r); if (s.fragmentShader.includes('uniform vec3 uFlA')) return; /* shared materials outlive the scene: once is enough, however often he steps out and back in */ Object.assign(s.uniforms, FLAME); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uFlA, uFlB, uFlC;').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #ifdef USE_FOG
      if (uFlC.x > 0.) { vec3 fw = vFogWorld, fn = normalize(cross(dFdx(fw), dFdy(fw))); if (dot(fn, cameraPosition - fw) < 0.) fn = -fn; float fe = 0.; for (int i = 0; i < 4; i++) { vec3 fl = mix(uFlA, uFlB, (float(i) + .5) * .25) - fw; float f2 = dot(fl, fl); fe += max(dot(fn, fl) / sqrt(f2) + .22, 0.) / 1.22 / (f2 + 30.); }
        reflectedLight.directDiffuse += uFlC * fe * .25 * BRDF_Lambert(material.diffuseColor);
        vec3 fv = normalize(cameraPosition - fw), fN = inverseTransformDirection(normal, viewMatrix), fr = reflect(-fv, fN), fab = uFlB - uFlA; float ft = clamp(dot(uFlA - fw + fab * .5, fr), 1., 1e4); vec3 fq = fw + fr * ft; ft = clamp(dot(fq - uFlA, fab) / max(dot(fab, fab), 1e-3), 0., 1.); vec3 fL = uFlA + fab * ft - fw; float fd = dot(fL, fL); fL /= sqrt(fd); float fnl = max(dot(fN, fL), 0.);
        if (fnl > 0.) reflectedLight.directSpecular += uFlC * fnl / (fd + 30.) * BRDF_GGX((viewMatrix * vec4(fL, 0.)).xyz, geometryViewDir, normal, material); }
      #endif`); };
    m.customProgramCacheKey = () => 'flame-' + key; m.needsUpdate = true; });
}

// Moves triangles into named groups: pick(x, y, z) gets each triangle's centre and returns a group name or null.
export function carve(root, pick, parent = root) {
  const groups = {}, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), list = []; root.updateMatrixWorld(true); root.traverse((o) => { if (o.isMesh && o.visible) list.push(o); });
  for (const o of list) { const g = o.geometry, P = g.attributes.position, I = g.index, out = {}, keep = []; let moved = false;
    for (let i = 0; i < I.count; i += 3) { const t = [I.getX(i), I.getX(i + 1), I.getX(i + 2)]; a.fromBufferAttribute(P, t[0]); b.fromBufferAttribute(P, t[1]); c.fromBufferAttribute(P, t[2]); a.add(b).add(c).divideScalar(3).applyMatrix4(o.matrixWorld); const k = pick(a.x, a.y, a.z); if (k) { (out[k] ||= []).push(...t); moved = true; } else keep.push(...t); }
    if (!moved) continue;
    for (const k in out) { const ng = new THREE.BufferGeometry(); for (const n in g.attributes) ng.setAttribute(n, g.attributes[n]); ng.setIndex(out[k]); const m = new THREE.Mesh(ng, o.material); m.castShadow = o.castShadow; m.receiveShadow = o.receiveShadow; m.name = o.name; m.applyMatrix4(o.matrixWorld); (groups[k] ||= new THREE.Group()).add(m); }
    if (keep.length) { const ng = new THREE.BufferGeometry(); for (const n in g.attributes) ng.setAttribute(n, g.attributes[n]); ng.setIndex(keep); o.geometry = ng; } else o.visible = false; }
  for (const k in groups) { groups[k].name = k; parent.add(groups[k]); } return groups;
}

// Nobody plants palms where the flame trench blows, and two of them stood in front of the camera beside it: their triangles go.
function fell(root) { root.updateMatrixWorld(true); const c = new THREE.Vector3(), p = new THREE.Vector3(); root.traverse((o) => { if (!o.isMesh || !/^(plastic|concrete_worn|wood_oak)/.test(o.material.name)) return; const P = o.geometry.attributes.position, I = o.geometry.index, keep = []; for (let i = 0; i < I.count; i += 3) { c.set(0, 0, 0); for (let k = 0; k < 3; k++) c.add(p.fromBufferAttribute(P, I.getX(i + k))); c.divideScalar(3).applyMatrix4(o.matrixWorld); if (!(c.x > -75 && c.x < 5 && c.z > -330 && c.z < -262 && c.y > 0.1 && c.y < 17)) keep.push(I.getX(i), I.getX(i + 1), I.getX(i + 2)); }
  if (keep.length < I.count) { const g = new THREE.BufferGeometry(); for (const n in o.geometry.attributes) g.setAttribute(n, o.geometry.attributes[n]); g.setIndex(keep); o.geometry = g; } }); }

// Flight path of the outside film, after a Falcon Heavy (reference/launch/MEASURED.md): 6.5 m/s2 from the first moment, less when the engines throttle back. T in seconds from lift-off. Leans north-east over the sea; after the last outside camera (17 s) the lean grows more slowly, as real ones do.
const HEAD = dir(48, 0), STEP = 1 / 120, PATH = (() => { const P = []; let h = 0, x = 0, v = 0; for (let i = 0; i <= 40 / STEP; i++) { const T = i * STEP, th = T < 17 ? 0.0021 * Math.max(0, T - 6.5) ** 1.9 : 0.183 + 0.007 * (T - 17) + 0.14 * (1 - Math.exp((17 - T) / 5.4)), acc = 6.5 - 1.9 * smooth(T, 9, 12) + 0.05 * T; P.push([h, x, v, th, acc]); v += acc * STEP; h += v * Math.cos(th) * STEP; x += v * Math.sin(th) * STEP; } return P; })();
export function motion(T, out = {}) {
  const q = clamp(T, 0, 39.9) / STEP, i = Math.floor(q), f = q - i, A = PATH[i], B = PATH[i + 1], m = (k) => A[k] + (B[k] - A[k]) * f; out.T = T; out.h = m(0); out.down = m(1); out.v = T > 0 ? m(2) : 0; out.tilt = m(3); out.acc = T > 0 ? m(4) : 0;
  out.throttle = T < -2.7 ? 0 : T < 0 ? 0.55 * smooth(T, -2.7, -2.1) + 0.45 * smooth(T, -1.6, -0.3) : 1; // the engines light, settle, then come up to full thrust before the clamps let go
  out.foot = (out.foot || new THREE.Vector3()).set(HEAD.x * out.down, out.h, AXIS.z + HEAD.z * out.down); out.up = (out.up || new THREE.Vector3()).set(HEAD.x * Math.sin(out.tilt), Math.cos(out.tilt), HEAD.z * Math.sin(out.tilt)); return out;
}

// From the seat the sky dome draws the sea and the country beyond the set (region.js). uSeat 1: the set's land stops at the water's edge, and fades out towards its western end, where the same painted land runs on underneath.
// The western strip is a piece of its own, drawn after the dome, so that it can fade like glass: a fade made of dots crawls as soon as the camera moves.
function seatLand(m) {
  const u = { uSeat: { value: 0 } }, prev = m.onBeforeCompile, key = m.customProgramCacheKey(); m.onBeforeCompile = function (s, r) { prev.call(this, s, r); Object.assign(s.uniforms, u); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSeat;').replace(/void main\(\)\s*{/, `void main() {
    if (uSeat > .5) { vec2 sq = vLwp.xz; if (vLwp.y < -.9) discard; }`).replace('#include <dithering_fragment>', `#include <dithering_fragment>
    if (uSeat > .5) { vec2 sq = vLwp.xz; float sn = texture2D(tG, sq * .0031).r * .6 + texture2D(tG, sq * .017 + .4).r * .4; gl_FragColor.a = smoothstep(-1440., -1040., sq.x + (sn - .5) * 500.); }`)
      .replace('alb = mix(alb, vec3(.016, .019, .016), w);', 'alb = mix(alb, uSeat > .5 ? vec3(.028, .055, .068) : vec3(.016, .019, .016), w);'); /* from the air the ponds have the colour of the ponds beyond */ };
  m.customProgramCacheKey = () => 'seat-' + key; return u;
}
// second stage engines, only ever seen by the camera on the hull after staging: four bells under a dark bulkhead
export const SPLIT = 60.4;
function upperEngines(mats) {
  const g = new THREE.Group(), bell = new THREE.LatheGeometry(Array.from({ length: 14 }, (_, i) => new THREE.Vector2(0.34 + 0.86 * Math.sqrt(i / 13), -2.9 * i / 13)), 96), m = mats.getMat('metal_dark'), b = mats.getMat('metal_brushed'); const plate = new THREE.Mesh(new THREE.CylinderGeometry(4.1, 3.7, 0.5, 64), m); plate.position.y = SPLIT - 0.1; g.add(plate);
  for (let i = 0; i < 4; i++) { const n = new THREE.Mesh(bell, b.clone()); n.material.side = THREE.DoubleSide; n.material.onBeforeCompile = b.onBeforeCompile; n.position.set(1.75 * Math.cos(i * Math.PI / 2 + 0.785), SPLIT - 0.3, 1.75 * Math.sin(i * Math.PI / 2 + 0.785)); g.add(n); } return g;
}

export async function buildStage(ctx, progress = () => {}) {
  const { engine, mats } = ctx, scene = new THREE.Scene(), live = []; scene.userData.film = true;
  const [ext, pad, rocketSet] = await Promise.all([loadSet(ctx.assetURL('sets/earth_ext.glb'), ctx), loadSet(ctx.assetURL('sets/earth_pad.glb'), ctx), loadSet(ctx.assetURL('sets/earth_rocket.glb'), ctx), S.preloadSpace(['sky', 'stars', 'fx'])]); progress(0.7);
  scene.add(ext.root, pad.root); const M = { ...ext.markers, ...pad.markers, ...rocketSet.markers };
  // the vehicle hangs in its own group, foot at the origin, so the flight path only sets position and lean
  const rocket = new THREE.Group(); rocket.position.copy(AXIS); scene.add(rocket); rocketSet.root.position.sub(AXIS); rocket.add(rocketSet.root); scene.updateMatrixWorld(true);
  const cuts = carve(rocketSet.root, (x, y) => (y < SPLIT ? 'lower' : y > 85.9 ? 'nose' : null), rocketSet.root), lower = cuts.lower || new THREE.Group(), nose = cuts.nose || new THREE.Group(), engines = upperEngines(mats); engines.visible = false; rocket.add(engines); // what stays behind at staging, and what it uncovers; the nose is hidden while we look out of it
  // swing arms: crew arm at 78 m goes first, the four umbilical arms at engine start
  const arms = carve(pad.root, (x, y, z) => (x > -15.7 && x < -3 && Math.abs(z + 190) < 4.6 ? (y > 74 && y < 84 ? 'arm78' : y > 33 && y < 41 ? 'arm35' : y > 44.5 && y < 53 ? 'arm47' : y > 55 && y < 62.5 ? 'arm58' : y > 63 && y < 71 ? 'arm66' : null) : null), scene);
  for (const [k, hz, side, at, len] of [['arm78', -190, 1, -11, 4.5], ['arm35', -192.4, -1, -1.2, 2.2], ['arm47', -192.4, -1, -1.0, 2.2], ['arm58', -187.6, 1, -0.8, 2.2], ['arm66', -192.6, -1, -0.7, 2.2]]) if (arms[k]) { const g = arms[k], piv = new THREE.Group(); piv.position.set(-15.9, 0, hz); scene.add(piv); piv.add(g); g.position.set(15.9, 0, -hz); Object.assign(piv.userData, { side, at, len }); arms[k] = piv; }

  const sky = S.createEarthSky({ sunDir: SUN, clouds: 0.17, cirrus: 0.25, haze: 1.5, dawn: 0.4, alto: 0, sea: true, quality: ctx.quality === 'low' ? 0.5 : 0.8 }); scene.add(sky.object3D); live.push(sky); await sky.ready;
  const sun = new THREE.DirectionalLight(), map = engine.q.shadow; sun.castShadow = true; sun.shadow.mapSize.set(map, map); sun.shadow.bias = -0.0004; sun.shadow.radius = 2; scene.add(sun, sun.target); sun.color.copy(sky.sunColor).lerp(new THREE.Color(1, 0.80, 0.62), 0.16); sun.intensity = sky.sunIntensity;
  const frameSun = (cx, cy, cz, half, far = 900) => { const tex = 2 * half / map, c = sun.shadow.camera, s = (v) => Math.round(v / tex) * tex; sun.shadow.normalBias = tex * 2.6; Object.assign(c, { left: -half, right: half, top: half, bottom: -half, near: 1, far }); c.updateProjectionMatrix(); sun.target.position.set(s(cx), s(cy), s(cz)); sun.position.copy(sun.target.position).addScaledVector(SUN, 500); sun.target.updateMatrixWorld(); sun.updateMatrixWorld(); };
  const sea = S.createSea({ sky, size: 9000, waveHeight: 0.55 }); sea.object3D.position.y = -2.6; scene.add(sea.object3D); live.push(sea);
  const landMat = await groundMaterial(mats, ctx.assetURL), landMaps = landMat.maps, landCut = seatLand(landMat), slabMat = apronMaterial(mats); let land = null;
  layGround(ext.root); fell(ext.root); const lamps = farLamps(ext.root, engine); if (lamps) { scene.add(lamps.object3D); live.push(lamps); }
  let surf = null; ext.root.traverse((o) => { if (o.isMesh && /^plaster@FFFFFE/.test(o.material.name)) surf = o; }); if (surf) live.push(createSurf(surf, sky));
  ext.root.traverse((o) => { if (!o.isMesh || !o.visible) return; if (/^grass~/.test(o.material.name)) { land = o; o.material = landMat; o.castShadow = false; } else if (/^concrete_apron/.test(o.material.name)) { o.material = slabMat; o.castShadow = false; } else if (/^(asphalt|soil|plaster@CD|emissive|screen)/.test(o.material.name)) o.castShadow = false; });
  const L = { sunDir: SUN, sunColor: sky.sunColor, sunI: sky.sunIntensity, ambient: sky.ambient };
  const mist = createMist(L); scene.add(mist.object3D); live.push(mist); const birds = createBirds(26); scene.add(birds.object3D); live.push(birds);
  const beacons = Object.keys(M).filter((k) => k.startsWith('beacon')).map((k) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), new THREE.MeshStandardMaterial({ color: 0x400500, emissive: 0xff2a10, emissiveIntensity: 1 })); m.position.copy(M[k].pos); scene.add(m); return m; });
  const floods = [[36, 92, 27], [-36, 92, 27]].map(([x, y, z], i) => { const l = new THREE.SpotLight(0xfff0d8, i ? 25000 : 18000, 0, 0.36, 0.8, 2); l.position.set(x, z, -y); l.target.position.set(0, 44, -190); scene.add(l, l.target); return l; });

  const fog = sky.fog(1.1); scene.environment = sky.envMap(engine); scene.environmentIntensity = 1; engine.look = { ...engine.look, fog }; frameSun(0, 40, -190, 120);
  const disc = sky.uniforms.uDisc.value; sky.uniforms.uDisc.value = 0; const probe = await engine.captureProbe(scene, { pos: [14, 5, -110], near: 0.5, size: 128, hide: [mist.object3D] }); sky.uniforms.uDisc.value = disc;
  [rocketSet.root, ext.root, pad.root, ...Object.values(arms)].forEach((r) => applyProbe(r, probe)); landMat.envMap = scene.environment; if (land) land.material = landMat;
  if (land) { const w = carve(land, (x) => (x < -770 ? 'west' : null), ext.root).west; if (w) { const m = cloneMaterial(landMat); m.envMap = scene.environment; m.transparent = true; w.children.forEach((o) => { o.material = m; o.castShadow = false; o.renderOrder = -500; }); } }
  scene.traverse((o) => { if (o.isMesh && o.material?.colorWrite === false) o.castShadow = o.receiveShadow = false; }); progress(0.95);

  [ext.root, pad.root, ...Object.values(arms), lower, nose, rocketSet.root].forEach(joinShadows);
  flameLit(scene); // strength, colour and ends of the column belong to the effects: st.flame.uFlA (nozzles), uFlB (lower end), uFlC (colour x candela)
  const st = { ctx, engine, scene, sky, sun, sea, surf, S, M, rocket, rocketSet, lower, nose, engines, landCut, landMaps, pad, ext, arms, mist, floods, flame: FLAME, fog, probe, light: L, nozzles: NOZZLES, frameSun, m: motion(-12),
    // everything whose state depends only on the clock
    pose(T) { const m = motion(T, st.m); rocket.position.copy(m.foot); rocket.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), m.up); for (const k in arms) { const p = arms[k], u = p.userData; if (!u.len) continue; const f = smooth(T, u.at, u.at + u.len); p.rotation.y = -u.side * f * 1.75; } floods.forEach((l, i) => { l.intensity = (i ? 25000 : 18000) * (T < 0.15 ? 1 : 0); }); return m; },
    update(dt, t, T, cam) { live.forEach((l) => l.update?.(dt, t, cam)); beacons.forEach((b, i) => { b.material.emissiveIntensity = (Math.sin(t * 2.1) > 0.2 ? 1 : 0.04) * 14; }); return st.pose(T); },
    dispose() { [ext, pad, rocketSet].forEach((s) => s.dispose()); probe.dispose(); live.forEach((l) => l.dispose?.()); sun.shadow.map?.dispose(); scene.traverse((o) => { o.geometry?.dispose?.(); }); } };
  return st;
}
