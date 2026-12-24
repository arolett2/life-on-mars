// Everything one can see from the ship on the way home and of the ship from outside: the night side of the Earth and its air, the coast, Port Meridian before sunrise, the round pad on the shore, and the ship herself.
// The port is the set of the launch (launch/stage.js) in the hour before the hall opens, the ship the one that landed on Mars (landing/vessel.js), the fire the one of both planets (landing/entry.js).
import * as THREE from 'three';
import { loadSet } from '../../core/set.js';
import { applyProbe, basePatch } from '../../core/shading.js';
import * as S from '../../lib/space.js';
import { groundMaterial, apronMaterial, createSurf, layGround, heightField } from '../earth/ground.js';
import { mergeTints } from '../earth/merge.js';
import { createRoundPad, roadAt } from '../earth/roundpad.js';
import { clearPad } from '../earth/trim.js';
import { farLamps, softLamps } from '../launch/lamps.js';
import { shoreMap } from '../launch/shore.js';
import { flameLit, FLAME } from '../launch/stage.js';
import { createVessel } from '../landing/vessel.js';
import { createDust } from '../landing/dust.js';
import { createEntry, EARTH } from '../landing/entry.js';
import { createNight } from './night.js';
import { countryLamps, createCars } from './lamps.js';
import { createWater } from './water.js';
import { createSpark } from './spark.js';
import { createBirds } from '../earth/fx.js';
import { AT, BACK, PAD, PADY, SEAY, SITE, clamp, geo, lerp, smooth, sunAt, sunPort } from './flight.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), breathe = () => new Promise((r) => setTimeout(r, 0));
// Light before sunrise is some three hundred times weaker than by day. Everything here is computed in that light, brought up by this factor, so that lamps, dawn and engines share one scale and the picture keeps its numbers.
export const NIGHT = 260, DAY = 8.5, CLOUDS = { clouds: 0.10, cirrus: 0.42, haze: 1.25, dawn: 0, alto: 0, veil: 0 };

const low14 = (o) => o.height < 20000;
export async function createField(ctx, sky, progress = () => {}) {
  const { engine, mats } = ctx, scene = new THREE.Scene(), own = [], live = []; scene.name = 'home'; scene.fog = new THREE.FogExp2(0xffffff, 0.0001); scene.userData.film = true;
  const [ext, pad] = await Promise.all([loadSet(ctx.assetURL('sets/earth_ext.glb'), ctx), loadSet(ctx.assetURL('sets/earth_pad.glb'), ctx), S.preloadSpace(['sky', 'stars', 'fx'])]); progress(0.4); await breathe(); clearPad(ext.root); scene.add(ext.root, pad.root);
  // ------------------------------------------------------------- the sky is the ship's own live one, lent for the time of the flight
  const su = sky.uniforms, home = sky.object3D.parent, stars = sky.object3D.children[1], amb = new THREE.Color(), lent = { uniforms: su, sunColor: new THREE.Color(1, 0.6, 0.4), sunIntensity: 0, get ambient() { return amb; } };
  const night = createNight(); scene.add(night.mesh);
  const g0 = new THREE.Matrix3(), sun = V(0, -1, 0), sunE = V(0, 0, 0), M4 = new THREE.Matrix4(), M5 = new THREE.Matrix4(); let was = { h: -9, sun: V(0, 0, 0) };
  function air(o, h, low) { // the sky for an eye h metres up
    if (low) { sunPort(o.m, sun); geo(...SITE, g0); } else { sunAt(o.m, o.lat, o.lon, sun); if (o.m > 600) { sun.y += 0.021 * smooth(o.m, 650, 676); sun.normalize(); } /* the air at the edge of the world bends the light of the sun up by more than a degree: that is the red sliver */ geo(o.lat, o.lon, g0); } const a = Math.max(0.006, h / 1000);
    if (Math.abs(a - was.h) > Math.max(0.004, a * 0.004) || was.sun.distanceToSquared(sun) > 1e-7) { was.h = a; was.sun.copy(sun); sky.set({ sunDir: sun, altitude: a }); }
    { const e = Math.asin(sun.y) * 57.3, k = Math.min(2, 10 ** (0.37 * (e + 5.1))) * Math.exp(-h / 9000); amb.setRGB(0.026 * k, 0.042 * k, 0.082 * k); } // the measured fall of light through dawn: ten times less for every 2.7 degrees
    su.uTo.value.set(amb.r, amb.g, amb.b); night.u.uGlare.value = low ? 0 : smooth(o.m, 666, 678); su.uGeo.value.copy(g0); // the stars turn with the Earth: late in September, Orion high in the south-east before sunrise
    sunE.copy(sun).applyMatrix3(g0); const th = Math.atan2(-sunE.z, sunE.x) - Math.PI; M4.setFromMatrix3(g0).transpose(); stars.quaternion.setFromRotationMatrix(M4.multiply(M5.makeRotationY(th))); const N = night.u; N.uGeo.value.copy(g0); N.uH.value = a; N.uSun.value.copy(sun); N.uNear.value = low ? 34 : 0; }
  // ------------------------------------------------------------- ground
  const landMat = await groundMaterial(mats, ctx.assetURL), slab = apronMaterial(mats); let land = null, surf = null; layGround(ext.root); own.push({ dispose() {} });
  ext.root.traverse((o) => { if (!o.isMesh) return; const n = o.material.name || ''; if (/^plaster@FFFFFE/.test(n)) surf = o; else if (/^grass~/.test(n)) { land = o; o.material = landMat; } else if (/^concrete_apron/.test(n)) o.material = slab; });
  const uSeat = { value: 0 }; { const prev = landMat.onBeforeCompile, key = landMat.customProgramCacheKey(); landMat.onBeforeCompile = function (s, r) { prev.call(this, s, r); s.uniforms.uSeat = uSeat; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSeat;').replace(/void main\(\)\s*{/, 'void main() { if (uSeat > .5 && (vLwp.y < -2.3 || vLwp.x < -1180.)) discard;'); }; landMat.customProgramCacheKey = () => 'home-' + key; } // from the ship the sea and the country beyond are the dome's own (region.js)
  const H = heightField(land), T = { base(x, z) { const d = Math.hypot(x - PAD[0], z - PAD[1]); let h = x > 340 || z < -560 ? -9 : H(x, z); if (d < PAD[2] + 5) h = PADY; else if (d < PAD[2] + 11) h = Math.max(h, PADY - (d - PAD[2] - 5) * 0.8); if (d >= PAD[2]) h = Math.max(h, roadAt(x, z, 5)); if (x > -76 && x < 76 && z > -263 && z < 11) h = Math.max(h, 0); return Math.max(h, SEAY); } }; // a little wider than pad, causeway and apron are: what lies on them must not sink into them where the grid of the dust is coarse
  const shore = shoreMap(); own.push(shore); const reg = { tMac: landMat.maps.mac, tMask: landMat.maps.mask, tShore: shore };
  const lamps = farLamps(ext.root, engine); if (lamps) { scene.add(lamps.object3D); live.push(lamps); }
  const L = countryLamps(), towns = softLamps(L.P, L.C, engine, 'country lamps', { reach: 16000, far: 1.6e7, size: 0.5 }); scene.add(towns.object3D); live.push(towns); const cars = createCars(softLamps, engine); scene.add(...cars.group); live.push(cars);
  for (const s of [ext, pad]) mergeTints(s.root, { filter: (x) => x !== land && x !== surf && !/^concrete_apron/.test(x.material.name), zone: (x) => (/^emissive/.test(x.material.name) ? 'glow' : '') }); // one mesh for all that differs in colour only
  const seven = createRoundPad(ctx, { material: slab }); scene.add(seven.group); live.push(seven); progress(0.6); await breathe();
  const sea = S.createSea({ sky: lent, size: 9000, waveHeight: 0.5 }); sea.object3D.position.y = SEAY; scene.add(sea.object3D); live.push(sea); { const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); t.needsUpdate = true; own.push(t); sea.object3D.children[0].material.uniforms.tCl = { value: t }; }
  const breakers = surf ? createSurf(surf, lent) : null; if (breakers) live.push(breakers);
  const water = createWater(); scene.add(water.mesh); own.push(water); const spark = createSpark(); scene.add(spark.mesh); own.push(spark); const birds = createBirds(34); birds.object3D.position.set(0, 0, 0); scene.add(birds.object3D); live.push(birds);
  // ------------------------------------------------------------- light: a weak glow from the east that gives things a side, the lamps' own, and the engines
  const dawn = new THREE.DirectionalLight(new THREE.Color(1, 0.72, 0.58), 0.055); dawn.position.copy(sunPort(0)).setY(0.30).multiplyScalar(500); scene.add(dawn, dawn.target);
  const floods = [[36, 27, -92], [-36, 27, -92]].map(([x, y, z]) => { const l = new THREE.SpotLight(0xfff0d8, 5200, 0, 0.40, 0.8, 2); l.position.set(x, y, z); l.target.position.set(0, 44, -190); scene.add(l, l.target); return l; });
  // The baked light of the port was made for the dawn of the launch: here it goes down with the light that is left. The two floods of the tower are lent where the picture needs a lamp one can believe in: at the foot of the great hall for the camera on the grass, under the hull while the shield falls
  const baked = []; for (const s of [ext, pad]) s.root.traverse((o) => { const m = o.isMesh && o.material; if (m && m.lightMap && !baked.some((b) => b[0] === m)) baked.push([m, m.lightMapIntensity]); }); let dim = -1, lent_ = ''; const up = V(0, 1, 0);
  function lighting(o, set) {
    if (!set) return; const k = Math.min(1.15, amb.b / 0.076), d = 0.55 * k; if (Math.abs(d - dim) > 0.012) { dim = d; for (const [m, i] of baked) m.lightMapIntensity = i * d; scene.environmentIntensity = Math.max(0.02, k); landMat.envMapIntensity = slab.envMapIntensity = Math.max(0.02, k); dawn.intensity = 0.055 * k; }
    const fall = o.low && o.m > AT.shield - 5 && o.m < AT.shield + 14, w = F.eye != null && !low14(o) ? 'hall' : fall ? 'hull' : 'tower'; if (w === lent_ && !fall) return; lent_ = w; up.set(0, 1, 0).applyQuaternion(o.quat);
    floods.forEach((l, i) => { if (w === 'hall') { l.color.setRGB(1, 0.70, 0.40); l.intensity = 60000; l.angle = 0.95; l.position.set(-392, 2, i ? -262 : -172); l.target.position.set(-459, 34, i ? -258 : -178); } else if (w === 'hull') { l.color.setRGB(1, 0.96, 0.88); l.intensity = 1300 * smooth(o.m, AT.shield - 4, AT.shield - 2.5) * (1 - smooth(o.m, AT.shield + 11, AT.shield + 14)); l.angle = 0.62; l.position.copy(o.pos).addScaledVector(up, 9).add(M3.set(i ? 5.2 : -5.2, 0, i ? 2 : -2).applyQuaternion(o.quat)); l.target.position.copy(l.position).addScaledVector(up, -60); } else { l.color.set(0xfff0d8); l.intensity = 5200; l.angle = 0.40; l.position.set(i ? -36 : 36, 27, -92); l.target.position.set(0, 44, -190); } l.target.updateMatrixWorld(); l.updateMatrixWorld(); }); }
  const M3 = V(0, 0, 0);
  // ------------------------------------------------------------- she
  const light = { dir: V(0, 1, 0), sun: { color: new THREE.Color(1, 0.7, 0.5), intensity: 0 }, fog: null };
  const vessel = await createVessel(ctx, scene, { AT, BACK, burn: [0, 3], cloth: 0.5, flame: [1, 0.52, 0.26], reach: 2.1, bright: 4.5, fire: () => createEntry(EARTH) }); vessel.body.traverse((x) => { if (x.isMesh && x.renderOrder === 38) x.renderOrder = 960; }); /* the sky is drawn late here, and would paint over the flames */ { const r = vessel.chute.children.find((x) => x.isMesh); if (r) r.scale.x = r.scale.z = 2.2; } progress(0.8); await breathe();
  const dust = createDust(ctx, T, light, vessel, { at: PAD, tint: [0.80, 0.84, 0.88], glow: [520, 330, 190], pace: 0.42, lift: 0.5, stones: false }); scene.add(dust.object3D);
  // ------------------------------------------------------------- once: the light of the sky on everything
  const fog = { density: 0, height: 700, base: 0, color: [0, 0, 0], sun: [0, 0, 0], g: 9, max: 0.96 }, F = {
    scene, ctx, sky, night, vessel, dust, T, fog, light, sea, water, seven, spark, birds, lamps, sun: null, near: 0.5, far: 60000, state: null, small: false, eye: null, seat: false, amb,
    borrow() { scene.add(sky.object3D); sky.object3D.visible = true; sky.object3D.traverse((x) => { if (x.isMesh) { x.userData.ro ??= x.renderOrder; if (x.userData.ro === -1000) x.renderOrder = 900; } }); su.uE.value = DAY * NIGHT; su.uReg.value = 1; su.uSet.value = 1; for (const k in reg) su[k].value = reg[k]; su.uAt.value.set(0, 0); was.h = -9; sky.set({ ...CLOUDS, altitude: 0.01, sunDir: sunPort(1100) }); },
    giveBack() { (home || F.home)?.add(sky.object3D); sky.object3D.traverse((x) => { if (x.userData.ro != null) x.renderOrder = x.userData.ro; }); su.uE.value = DAY; stars.quaternion.identity(); was.h = -9; },
    before(cam, t, dt) {
      const o = F.state, high = !o.low, e = cam.matrixWorld.elements, ey = F.eye ?? (high ? o.height : e[13]), low = !high || F.eye != null, set = low && ey < 3400; F.lowNow = low;
      air(o, ey, low); su.uE.value = DAY * NIGHT * (low ? 1 : 10 ** (-0.062 * Math.max(0, o.sunShip + 21))); /* the edge of the world grows brighter from leg to leg, and the cameras stop down for it */ su.uAt.value.set(e[12] / 1000, e[14] / 1000); if (!low) su.uAt.value.set(500, 0); su.uRegL.value.set(amb.r * 2.6, amb.g * 2.4, amb.b * 2.2); su.uTime.value = t; night.u.uT.value = t; { const f = vessel.entry, v = f.now.veil, k = v && !low ? 0.14 * (o.heat || 0) * (f.fl || 1) : 0; night.u.uFire.value.set(...(v || [0, 0, 0])).multiplyScalar(k); night.u.uCalm.value = Math.min(v ? Math.max(0, 1 - 12 * k * Math.max(...v)) : 1, 1 - smooth(o.heat || 0, 0.001, 0.012)); // no storm outshines her fire
 } night.u.uPx.value = 2 * Math.tan(cam.fov * Math.PI / 360) / (engine.H || 1080);
      const near = set && !F.seat && ey < 260; ext.root.visible = pad.root.visible = seven.group.visible = set; if (lamps) lamps.object3D.visible = set; towns.object3D.visible = low; for (const c of cars.group) c.visible = set && !F.seat; lighting(o, low); sea.object3D.visible = near; if (surf) surf.visible = near; uSeat.value = near ? 0 : 1; if (near) su.uSurf.value = 1;
      { const k = 0.00010 * (ey < 50 ? 1 : 2200 / ey * (1 - Math.exp(-ey / 2200))); fog.density = low ? k : 0; fog.height = 1e6; fog.color[0] = amb.r * 1.7 + 0.004; fog.color[1] = amb.g * 1.4; fog.color[2] = amb.b * 1.15; fog.sun[0] = amb.b * 0.9; fog.sun[1] = amb.b * 0.42; fog.sun[2] = amb.b * 0.16; fog.sunDir = light.dir.copy(sun).setY(0.02).normalize().toArray(); light.fog = fog; } // the haze near by lies in the shadow of the Earth: it has the light of the sky, not the red of the horizon a hundred kilometres off
      const fl = 0.96 + 0.04 * Math.sin(t * 61) * Math.sin(t * 37), A = FLAME.uFlA.value.set(0, 1.4, 0).applyQuaternion(o.quat).add(o.pos), k = low ? o.thrust * fl : 0; FLAME.uFlB.value.set(0, -9, 0).applyQuaternion(o.quat).add(o.pos); FLAME.uFlB.value.y = Math.max(FLAME.uFlB.value.y, T.base(o.pos.x, o.pos.z) + 0.5); A.y = Math.max(A.y, FLAME.uFlB.value.y + 0.2); FLAME.uFlC.value.set(1, 0.66, 0.40).multiplyScalar(9000 * k);
      breakers?.relight(); for (const x of live) x.update?.(dt, t, cam); vessel.update(o, cam, t, dt); vessel.root.visible = !(F.eye != null && !low14(o)); if (!vessel.root.visible) vessel.chute.visible = false; birds.object3D.visible = near; spark.update(cam, o, F.eye != null || (near && o.pos.y > 300), F.eye != null && !low14(o), engine.H || 1080, t, PAD); water.update(t, o, FLAME, amb, low && ey < 3400); F.aim(cam, t); },
    aim(cam, t) { dust.before(cam, t, F.state, F.small); },
    dispose() { [ext, pad].forEach((s) => s.dispose()); live.forEach((l) => l.dispose?.()); own.forEach((x) => x.dispose()); night.dispose(); vessel.dispose(); dust.dispose(); } };
  F.borrow(); const o = { m: 1090, low: true }; air(o, 6, true); sky.refresh(engine.renderer); scene.environment = sky.envMap(engine); scene.environmentIntensity = 1; landMat.envMap = scene.environment; void applyProbe; void basePatch; flameLit(scene);
  scene.traverse((x) => { if (x.isMesh && x.material?.colorWrite === false) x.castShadow = x.receiveShadow = false; }); await night.ready; F.giveBack(); scene.updateMatrixWorld(true); return F;
}
export { PADY };
