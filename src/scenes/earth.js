// PORT MERIDIAN, dawn. Hall -> suit room -> covered walkway -> apron -> tower lift -> access arm -> Perihelion.
// Geometry: tools/bl/earth_hall.py, earth_ext.py, earth_pad.py. Blender (x, y, z) is (x, z, -y) here; b() converts.
import * as THREE from 'three';
import { loadSet, loadLightmap } from '../core/set.js';
import { contactMap, useContact } from '../lib/contact.js';   // LOOK
import { outdoorBed, hallPlants } from './earth/garden.js';   // LOOK
import { applyProbe } from '../core/shading.js';
import { calm } from './calm.js';   // LOOK
import { makeArt } from './earth/art.js';
import { createBirds, createMist, createVapour } from './earth/fx.js';
import { mergeTints, shadowProxies } from './earth/merge.js';
import { groundMaterial, apronMaterial, createPlants, createScrub, createSurf, floodPools, heightField, landPaint, layGround } from './earth/ground.js';
import { createYard, yardSolid, halve, meshFence, cutOut } from './earth/yard.js';
import { guardDesk, lampGlass } from './room_props.js';   // LOOK
import { suitRoom, SUIT_CUT } from './earth/props.js';
import { calmAir, calmSlats, castUnder, greyOutside, jetSkin, patched, softHorizon, steady } from './earth/surfaces.js';
import { createGhosts, waxed } from './earth/reflect.js';
import { LAMPS, lampLit } from './earth/lamplight.js';
import { createShore, palmsOut } from './earth/shore.js';
import { createHallFront, splitFront, shiftZ } from './earth/hallfront.js';
import { loadWhite, makeRoom, createWhiteRoom, LOCK } from './earth/whiteroom.js';
import { createSuitUp } from './earth/suitup.js';
import { clearRack, hangSuits } from './earth/hungsuits.js';
import { createMirror } from './earth/mirror.js';
import { createCrew } from './earth/crew.js';
import { createSwingDoor } from './earth/doors.js';
import { createLiftGates } from './earth/lift.js';
import { createFixtures } from './earth/fixtures.js';
import { loadWork, createPadWork } from './earth/padwork.js';
import { firmGround, openWalls, fence } from './edges.js';
import { createRoundPad, PAD, PADY } from './earth/roundpad.js';
import { clearPad } from './earth/trim.js';
import { createHomeShip } from './earth/homeship.js';
import { openBunker, createEarthFinds } from './earth/finds.js';

const b = (x, y, z) => [x, z, -y];
const dir = (az, el) => { const a = az * Math.PI / 180, e = el * Math.PI / 180; return new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); }; // degrees east of north, above the horizon; the morning of the start has the same numbers in tools/bl/earth_lib.py
const rc = new THREE.Raycaster();
const DAWN = dir(28, 3.4), EAST = 87, FIRST = -2.8, SUN = DAWN.clone();
const LIFT = { x: -20.5, z: -187.2, y0: 0.13, y1: 78, speed: 3.6 };
const clamp = THREE.MathUtils.clamp, ease = (k) => k * k * (3 - 2 * k);

export default { id: 'earth', async load(ctx, progress = () => {}) {
  const { engine, player, interact, audio, story, mats, people } = ctx, scene = new THREE.Scene(), live = [], quiet = (f) => { try { return f(); } catch (e) { console.warn('earth:', e.message); return undefined; } };
  SUN.copy(DAWN); const flag = (k) => { const v = quiet(() => story.flag(k)); return v && typeof v === 'object' && v.stop ? undefined : v; };
  const S = await import('../lib/space.js').catch(() => null);
  progress(0.05, 'Port Meridian');
  let done = 0; const step = (p) => p.then((r) => { progress(0.05 + 0.6 * (++done / 5)); return r; });
  const [white, workSet, hall, ext, pad, rocket] = await Promise.all([loadWhite(ctx), loadWork(ctx), step(loadSet(ctx.assetURL('sets/earth_hall.glb'), ctx)), step(loadSet(ctx.assetURL('sets/earth_ext.glb'), ctx)), step(loadSet(ctx.assetURL('sets/earth_pad.glb'), ctx)), step(loadSet(ctx.assetURL('sets/earth_rocket.glb'), ctx)), S ? step(S.preloadSpace(['sky', 'stars', 'fx'])) : 0]);
  const M = { ...ext.markers, ...pad.markers, ...rocket.markers, ...hall.markers }, sets = [hall, ext, pad, rocket]; makeRoom(pad, rocket); clearPad(ext.root); openBunker(ext.root);
  const exterior = new THREE.Group(), interior = new THREE.Group(); exterior.add(ext.root, pad.root, rocket.root); interior.add(hall.root); scene.add(exterior, interior); [hall, ext, pad].forEach((s) => castUnder(s.root));
  calm(hall.root, { floors: [0], foot: 0.2 }); [ext, pad, rocket].forEach((s) => calm(s.root));   // LOOK: quiet surfaces, see calm.js

  // ---------------------------------------------------------------- sky, sun, sea
  const sky = S.createEarthSky({ sunDir: SUN, clouds: 0.30, cirrus: 0.34, haze: 1.7, sea: true, quality: ctx.quality === 'low' ? 0.5 : 0.8 }); scene.add(sky.object3D); live.push(sky); await sky.ready; softHorizon(sky.object3D);   // LOOK
  const sun = new THREE.DirectionalLight(); sun.castShadow = true; const map = engine.q.shadow; sun.shadow.mapSize.set(map, map); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 2; scene.add(sun, sun.target);
  const warm = () => { sun.color.copy(sky.sunColor).lerp(new THREE.Color(1, 0.80, 0.62), 0.16); sun.intensity = sky.sunIntensity; }; warm(); // the eye forgives a low sun more than a sensor does
  const sea = S.createSea({ sky, size: 9000, waveHeight: 0.55, wind: 1 }); if (sea.object3D.children.length || sea.object3D.isMesh) live.push(sea); else { // until the library sea exists
    const m = new THREE.MeshStandardMaterial({ color: 0x0b1c24, roughness: 0.22, metalness: 0 }); sea.object3D.add(new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), m)); }
  sea.object3D.position.y = -2.6; exterior.add(sea.object3D);
  const area = { cx: 0, cz: 0, half: 0 };
  const frameSun = (p) => { // shadow box follows the player, snapped to texels
    const inside = p.z > -22.6 && p.x < 31 && p.y < 8, high = p.y > 20, half = inside ? 25 : high ? 112 : 62, cy = inside ? 4 : high ? 48 : 12; const cx = inside ? (p.x > 18.3 ? 20 : 0) : high ? 42 : p.x, cz = inside ? -13 : high ? -150 : p.z - 22; // from the tower the box takes in arm, pad, apron and hall: the sun is so low that depth is free
    const tex = (2 * half) / map; if (area.half === half && Math.hypot(cx - area.cx, cz - area.cz) < half * 0.12 && Math.abs(cy - (area.cy || 0)) < 4) return; Object.assign(area, { cx, cz, cy, half });
    sun.shadow.normalBias = tex * 2.6; const c = sun.shadow.camera; Object.assign(c, { left: -half, right: half, top: half, bottom: -half, near: 1, far: 760 }); c.updateProjectionMatrix(); const s = (v) => Math.round(v / tex) * tex;
    sun.target.position.set(s(cx), s(cy), s(cz)); sun.position.copy(sun.target.position).addScaledVector(SUN, 420); sun.target.updateMatrixWorld(); sun.updateMatrixWorld(); sun.shadow.needsUpdate = true; };
  // tower, rocket and buildings stand still, so their shadow is not drawn anew in every frame: thirty times a second beside something that moves, else fifteen
  let shade = 0; const reshade = (dt) => { if (inst.back) return; shade -= dt; if (shade > 0) return; shade = (lift.state !== 'idle' || swing.open > 0.01 || suit.wearing ? 1 / 30 : 1 / 15) - 0.004; sun.shadow.needsUpdate = true; };

  // ---------------------------------------------------------------- signs, screens, posters, decals
  const art = makeArt(ctx, { hall: interior, ext: exterior, rocket: rocket.root, pad: exterior }, M, { flag });
  live.push(art);

  let room = null; // the white room and the hatch: earth/whiteroom.js
  // ---------------------------------------------------------------- ground: terrain, apron, grass
  layGround(ext.root); { let road = null; ext.root?.traverse((o) => { if (o.isMesh && /^asphalt@d8d0c4/.test(o.material.name)) o.material = road ||= patched(o.material, 'road', '', {}, 'alb = mix(vec3(dot(alb, vec3(.33))), alb, .5) * 2.6 + .012; nrm = normalize(mix(nrm, Ng, .72));'); }); } const landMat = await groundMaterial(mats, ctx.assetURL), slabMat = apronMaterial(mats), poolK = floodPools(slabMat, [[36, -92, 24, .55], [-36, -92, 24, .5], [37, -152, 24, .5], [-46, -152, 24, .45], [40, -228, 24, .45], [20.5, -71, 9, .5], [24, -160, 9, .45], [-27.5, -153, 9, .45], [44, -36, 15, .4], [62, -80, 16, .32], [-28, -17, 10, .4]]); lampLit(slabMat); lampLit(landMat); LAMPS.value.set(.5, 0, .10, 0); let land = null; ext.root.traverse((o) => { if (!o.isMesh || !o.visible) return; if (/^grass~/.test(o.material.name)) { if (!land || o.geometry.attributes.position.count > land.geometry.attributes.position.count) land = o; o.material = landMat; o.castShadow = false; } else if (/^concrete_apron/.test(o.material.name)) { o.material = slabMat; o.castShadow = false; } });

  const seven = createRoundPad(ctx, { material: slabMat, glow: 0.5 }); exterior.add(seven.group); live.push(seven); let home = null; // the round pad on the shore: ships that come home stand there
  const surfMesh = Object.values(ext.byName).find((o) => o.isMesh && /^plaster@FFFFFE/.test(o.material.name)), landMesh = Object.values(ext.byName).find((o) => o.isMesh && /^grass~/.test(o.material.name)), surf = surfMesh && createSurf(surfMesh, sky, landMesh && { H: heightField(landMesh), x0: -330, x1: 124, z0: -480, z1: -326 }); if (surf) live.push(surf); live.push({ update(dt, t) { landMat.time.value = t; }, dispose() {} }); // the waves run up the sand

  // ---------------------------------------------------------------- effects
  const amb = [sky.ambient.r * 2.2, sky.ambient.g * 2.2, sky.ambient.b * 2.2].map((v) => Math.min(v, 1)), rocketFx = new THREE.Group(); exterior.add(rocketFx);
  const TANK = [3.5, 1.95, -171, 9.9, 1.95, -171, 1.13], mist = createMist({ tank: TANK, sunDir: SUN, sunColor: sky.sunColor, sunI: sky.sunIntensity, ambient: sky.ambient }); exterior.add(mist.object3D); live.push(mist);
  const vents = [[...b(3.4, 187.2, 53.5), 10.5, .74, 76], [...b(-3.2, 186.6, 45), 8, .70, 60], [...b(-3.6, 187.6, 58.6), 8.5, .66, 54], [...b(-4.4, 192.8, 66.4), 6, .6, 40], [...b(2.8, 186.6, 36), 7.5, .62, 52], [...b(-3, 181, 4.5), 5.6, .30, 40, 0], [...b(5, 180, 3.5), 5.2, .27, 36, 0], [...b(-1.1, 171.6, 0.5), 2.4, .5, 24, 0], [...b(1.3, 170.6, 0.7), 2.1, .5, 22, 0]];
  const vapour = createVapour({ tank: TANK, emitters: vents, sunDir: SUN, sunColor: sky.sunColor, sunI: sky.sunIntensity, ambient: sky.ambient }); rocketFx.add(vapour.object3D); live.push(vapour);
  const birds = createBirds(26); exterior.add(birds.object3D); live.push(birds);
  const beacons = Object.keys(M).filter((k) => k.startsWith('beacon')).map((k, i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), new THREE.MeshStandardMaterial({ color: 0x400500, emissive: 0xff2a10, emissiveIntensity: 1 })); m.position.copy(M[k].pos); exterior.add(m); return { m, i }; });
  // xenon floods still on the vehicle from the night shift (no shadows: one sun casts, nothing else)
  const floods = [[36, 92, 27], [-36, 92, 27]].map(([x, y, z], i) => { const l = new THREE.SpotLight(0xfff0d8, i ? 25000 : 18000, 0, 0.36, 0.8, 2); l.position.set(...b(x, y, z)); l.target.position.set(...b(0, 190, 44)); exterior.add(l, l.target); return l; });

  // ---------------------------------------------------------------- probes
  progress(0.72, 'Light'); await mats.preload(['metal_painted', 'fabric', 'leather', 'brass']);
  const cap = async (o) => { const d = sky.uniforms.uDisc.value; sky.uniforms.uDisc.value = 0; const p = await engine.captureProbe(scene, { size: 128, ...o }); sky.uniforms.uDisc.value = d; return p; };
  let probes = null; const reprobe = async () => { // first pass gives the exterior an environment, second pass sees it
    scene.environment = sky.envMap(engine); scene.environmentIntensity = 1; engine.look = { ...engine.look, fog: look.fog }; interior.visible = true; };
  // The haze of a low sun is a burnt orange by the numbers, in every direction. Before the sun that is right; with the sun behind one it laid the whole island under mustard while sea and sky beside it were grey and mauve.
  const haze = (k) => { const f = sky.fog(k), L = f.color[0] * .3 + f.color[1] * .55 + f.color[2] * .15; f.color = f.color.map((c, i) => c * .18 + L * [1.20, .93, 1.0][i] * .82); return f; };
  const look = { exposure: 1, auto: [-1.0, 1.05], tint: [0.96, 1, 1.06], bloom: 0.05, ao: 0.7, aoRadius: 0.35, contrast: 1.04, saturation: 0.92, sharp: 0.2, vignette: 0.2, grain: 0.014, near: 0.12, far: 6000, fov: 68, fog: haze(1.1), shafts: { strength: .5, density: 0.002, height: 26, base: 0, g: 0.72, maxDist: 70 } };
  await reprobe(); sun.target.position.set(0, 0, 0); frameSun(new THREE.Vector3(...b(-3, 5, 0)));
  const pools = [], small = { hall: [], suit: [] };
  const pApron = await cap({ pos: b(14, 110, 5), near: 0.5 }), pTop = await cap({ pos: b(-13, 184, 80), near: 0.3, hide: [rocketFx] });
  applyProbe(rocket.root, pApron); applyProbe(ext.root, pApron); applyProbe(pad.root, pApron); void pTop;
  const pHall = await cap({ pos: b(0, 11, 4), min: b(-18, 22, 0).map((v, i) => [-18, 0, -22.4][i]), max: [18, 11.6, 0], size: 256 });
  clearRack(hall.root); // the suits on the pegs come from the suit itself, further down
  const isSuit = (o) => { const bb = new THREE.Box3().setFromObject(o); return bb.min.x > 18; };
  hall.root.traverse((o) => { if (o.isMesh) o.userData.suit = isSuit(o); });
  const globes = []; hall.root.traverse((o) => { if (o.isMesh && /^emissive@FFE2C0~e=10/.test(o.material.name)) globes.push(o); }); scene.traverse((o) => { if (!o.isMesh || !o.material.emissiveMap) return; const bb = new THREE.Box3().setFromObject(o); if (bb.min.x > -17 && bb.max.x < 17 && bb.min.z > -22 && bb.max.z < -2 && bb.max.y < 4) globes.push(o); }); /* and the lit signs: their blue lay on the floor a stride beside them */ const floorCam = () => ({ pos: b(0, 11, 1.7), min: [-18, 0, -22.4], max: [18, 11.6, 0], size: 256, hide: globes }), pFloor = await cap(floorCam());
  const pSuit = await cap({ pos: b(25, 12.8, 1.7), min: [18.6, 0, -16], max: [30.6, 3.1, -9] });
  // narrow boards and upholstery get only a few lightmap texels each: the room probe plus AO reads cleaner there
  hall.root.traverse((o) => { if (o.isMesh && o.visible && o.material.lightMap && /^(wood_oak|leather|plastic|brass|metal_painted@(2B2926|8FA39A|75877F|D8D8D0))/.test(o.material.name)) { o.material = mats.getMat(o.material.name); o.userData.soft = 1; } }); calm(hall.root, { floors: [0], foot: 0.2 });   // LOOK
  { const high = (v) => v.y > 5 && v.y < 9 && Math.abs(v.x) < 17; shiftZ(hall.root, /^emissive/, (v) => high(v) && v.z < -.055 && v.z > -.0605, .016); shiftZ(hall.root, /^metal_painted@2B2926/, (v) => high(v) && v.z < -.0595 && v.z > -.0605, (v) => (Math.abs(v.x * 2 - Math.round(v.x * 2)) > .1 ? .034 : 0)); shiftZ(hall.root, /^plastic@31465C/, (v) => high(v) && v.z < -.055 && v.z > -.0605, .006); shiftZ(hall.root, /^glass_frosted@F0E2C6/, (v) => high(v) && v.z < -.055, -.008); }   // the lit panes behind the blinds, their box and the frosted glass lay a millimetre apart and took turns in front as one came nearer
  cutOut(hall.root, SUIT_CUT); const green = hallPlants(hall.root); interior.add(green); const suitThings = suitRoom(null); interior.add(suitThings);   // LOOK: helmets, bench frames, console
  lampGlass(hall.root, /^emissive@FFE2C0~e=10/, { gain: .13, at: .5, reach: .9, low: .6, rim: .28 }); lampGlass(hall.root, /^emissive@FFDDB6/, { gain: .8, at: .3, reach: .4, low: .34, rim: .7 }); const desk = guardDesk(hall.root, null); interior.add(desk);   // LOOK: lamps with a body, desk
  const shadeIn = contactMap(engine, scene, { roots: [hall.root, suitThings, desk], y: 0, min: [-18, -22.4], max: [31, 0], res: 0.014 }); useContact(hall.root, shadeIn, { own: true });   // LOOK: fine shade under chairs and feet, see contact.js
  hall.root.traverse((o) => { if (o.isMesh) applyProbeOne(o, o.userData.suit ? pSuit : pHall); }); waxed(hall.root, pFloor); art.probe({ hall: pHall, suit: pSuit, ext: pApron });
  applyProbeOne(suitThings, pSuit); small.suit.push(suitThings); green.material.envMap = pHall.texture; small.hall.push(green); desk.material.envMap = pHall.texture; small.hall.push(desk);
  function applyProbeOne(o, p) { const kids = o.children; o.children = []; applyProbe(o, p, o.userData.soft ? 0.72 : 1); o.children = kids; }

  const yard = ext.root ? createYard(ext.root, pApron.texture) : null; if (yard) exterior.add(yard); if (ext.root) halve(ext.root, /^plastic@(4F7E40|7a6238|6B8C44|43703E|858F48)/, (v) => Math.hypot(v.x - 40, v.z + 110) > 165); if (ext.root) exterior.add(outdoorBed(ext.root, mats, pApron), meshFence(74, -8, 258, 2.45, pApron.texture));   // LOOK: cars and containers
  exterior.updateMatrixWorld(true); const shadeOut = contactMap(engine, scene, { roots: [ext.root, yard].filter(Boolean), y: 0, min: [4, -140], max: [74, -48], res: 0.025, top: 1.5, cut: 0.12, strength: 1.6 }); useContact(ext.root, shadeOut, { own: true, only: (m) => /^concrete_apron/.test(m.name) }); live.push(shadeIn, shadeOut);   // LOOK
  room = createWhiteRoom(ctx, white, { pApron }); exterior.add(room.root); await room.probe(cap);
  landMat.envMap = scene.environment; const scrub = await createScrub(ctx.assetURL('sets/earth_scrub.bin'), pApron.texture, ctx.quality === 'low'); if (scrub) exterior.add(scrub.object3D); if (land) land.material = landMat; const plants = land && createPlants(land, pApron, ctx.quality === 'low'); if (plants) { exterior.add(plants.object3D); live.push(plants); }
  const shore = scrub && land && ext.root && createShore({ list: scrub.list, trees: scrub.trees, palms: palmsOut(ext.root), H: heightField(land), env: scene.environment, paint: landPaint(landMat.maps), low: ctx.quality === 'low' }); if (shore) { exterior.add(shore.object3D); live.push(shore); }

  // window panes: a room probe taken with every lamp hidden gives the soft sheen; the globes themselves come back as faint true mirror images behind the glass
  const paneCam = () => { const lampsLit = []; interior.traverse((o) => { if (o.isMesh && o.visible && /^(emissive|screen|glow)/.test(o.material.name)) lampsLit.push(o); }); return { pos: b(0, 15, 3), min: [-18, 0, -22.4], max: [18, 11.6, 0], size: 128, hide: [...lampsLit, exterior, sky.object3D] }; };
  const pPane = await cap(paneCam()), panes = []; hall.root.traverse((o) => { if (o.isMesh && /^glass(~|@|$)/.test(o.material.name)) { const bb = new THREE.Box3().setFromObject(o); if (bb.min.z < -21) { applyProbeOne(o, pPane); o.material.envMapIntensity = 0.55; panes.push(o); } else o.material.envMapIntensity = 0.16; } });
  const ghosts = createGhosts(-22.07); exterior.add(ghosts.object3D);
  let poolObj = null;
  // standing water on the apron: irregular pools with a sharp reflection of the vehicle, taken from where most people stand
  { const rnd = ((s) => () => (s = (s * 16807) % 2147483647) / 2147483647)(41), at = [[25.6, -73, 1.5], [30, -79, 2.2], [22.5, -84, 2.6], [17, -90, 1.6], [13.2, -101.5, 3.0], [19.5, -106, 2.2], [7.5, -108, 2.4], [2.5, -115.5, 3.4], [8.5, -121, 2.0], [-3.5, -127, 2.6], [-1, -137, 1.8], [-9.5, -138, 3.0], [-15.5, -149, 2.2], [-9, -158, 3.4], [-23, -158, 2.0], [-16.5, -169, 1.7], [-26, -171, 2.4], [32, -98, 3.4], [36, -118, 3], [-24, -120, 3.6], [-34, -98, 3], [4, -66, 3], [-10, -48, 3.4], [12, -40, 2.4]];
    // each pool is a fan whose alpha falls to nothing at the rim, so the shoreline follows the texture of the slab instead of a drawn outline
    const pools2 = [[], []], shapes = (list) => { const PP = [], PC = [], PI = []; for (const [x, z, r] of list) { const a0 = rnd() * 6.3, a1 = rnd() * 6.3, sx = 1.0 + rnd() * .9, rot = rnd() * 3, k0 = PP.length / 3, n = 40; PP.push(x, 0, z); PC.push(1, 1, 1, 1); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, q = r * (1.0 + .20 * Math.sin(a * 2 + a0) + .11 * Math.sin(a * 3 + a1)), u = Math.cos(a) * q * sx, v = Math.sin(a) * q; PP.push(x + u * Math.cos(rot) - v * Math.sin(rot), 0, z - u * Math.sin(rot) - v * Math.cos(rot)); PC.push(1, 1, 1, 0); PI.push(k0, k0 + 1 + i, k0 + 1 + (i + 1) % n); } }
    const poolGeo = new THREE.BufferGeometry(); poolGeo.setAttribute('position', new THREE.Float32BufferAttribute(PP, 3)); poolGeo.setAttribute('normal', new THREE.Float32BufferAttribute(PP.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); poolGeo.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(PP.length / 3 * 2).fill(0), 2)); poolGeo.setAttribute('color', new THREE.Float32BufferAttribute(PC, 4)); poolGeo.setIndex(PI); return poolGeo; };
    at.forEach((q) => pools2[q[1] < -135 ? 1 : 0].push(q)); poolObj = new THREE.Group(); exterior.add(poolObj);
    // two pictures of the surroundings, one out on the apron and one at the foot, each set into a room of its own size: with one picture for all, the pools at the foot showed a booster where the red tower stands, and lamps ran along with whoever walked past
    for (const [k, pos, min, max] of [[0, [7, 1.2, -112], [-75, -2, -190], [95, 170, -22]], [1, [-15, 1.2, -163], [-75, -2, -188], [75, 150, -60]]]) {
    const pPool = await cap({ pos, min, max, near: 0.3, size: 512, hide: [mist.object3D, poolObj] }); pools.push(pPool); const pool = S.createWater({ shape: shapes(pools2[k]), color: [0.05, 0.047, 0.042], depth: 0.16, ripple: 0.16, envMap: pPool.texture }); if (pool.mesh) { const pm = pool.mesh.material, prev = pm.onBeforeCompile; pm.defines = { ...pm.defines, BOX_PROJ: '' }; pm.userData.probeBox = pPool.box; pm.vertexColors = true; pm.side = THREE.DoubleSide; pm.forceSinglePass = true; pm.customProgramCacheKey = () => 'earth-pool2'; pm.onBeforeCompile = function (q, r) { prev.call(this, q, r); /* a lamp of the masts is one white texel in the picture: every ripple threw it back as a hard dash. It stays a gleam, no brighter than the sky by the sun */ q.fragmentShader = q.fragmentShader.replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n{ float lm = max(radiance.r, max(radiance.g, radiance.b)); radiance *= lm > .42 ? (.42 + .16 * (1. - exp(-(lm - .42) * 1.5))) / lm : 1.; }').replace('#include <opaque_fragment>', '{ float nz = texture2D(tWN, vWW.xz * .043).r * .6 + texture2D(tWN, vWW.xz * .17).g * .3 + texture2D(tWN, vWW.xz * .61).r * .1; diffuseColor.a *= smoothstep(.30, .52, vColor.a + (nz - .5) * 1.1) * smoothstep(0., .12, vColor.a); }\n#include <opaque_fragment>'); }; pool.object3D.position.y = 0.013; pool.mesh.renderOrder = 2; pool.mesh.userData.noCollide = true; poolObj.add(pool.object3D); live.push(pool); } } }
  const facade = splitFront(hall.root, (o) => !o.material.lightMap, (v) => v.z < -21.6 && Math.abs(v.x) < 18.7 || v.z > .02); hall.colliders.push(...facade.filter((o) => !hall.colliders.includes(o) && !o.material.transparent)); facade.forEach((o) => { if (/^glass/.test(o.material.name)) o.renderOrder = 1.6; });
  // small clutter keeps its contact shadow from the bake and AO, not from the sun map
  hall.root.traverse((o) => { if (!o.isMesh || !o.visible) return; const lit = !!o.material.lightMap, leaf = /plastic@(5C8F48|74A052|4C7E44)/.test(o.material.name); if (!lit && !leaf) o.castShadow = false; if (!lit && !o.userData.front) (o.userData.suit ? small.suit : small.hall).push(o); });
  ext.root.traverse((o) => { if (o.isMesh) { o.geometry.computeBoundingSphere(); if (/^(grass|asphalt|soil|plaster@CD|emissive|screen)/.test(o.material.name)) o.castShadow = false; } });

  calmSlats(hall.root);
  // specular partners of the baked lamps (hall globes, suit room tubes)
  const lamps = [[-4.5, 9, 6.4, 9, 22], [10.4, 12.2, 2.7, 5, 8]].map(([x, y, z, k, r]) => { const l = new THREE.PointLight(0xffe2c4, k, r, 1.8); l.position.set(...b(x, y, z)); interior.add(l); return l; }); const sl = new THREE.PointLight(0xeaf4ff, 7, 9, 1.8); sl.position.set(...b(25, 12.6, 2.9)); interior.add(sl);

  // ---------------------------------------------------------------- case and people
  const kase = art.makeCase(); kase.position.copy(M.case.pos); kase.rotation.y = -Math.PI / 2 + 0.12; interior.add(kase); applyProbe(kase, pHall);
  const folk = {}; const spawn = async (id, o, key = id) => { try { const p = await people.spawnPerson(ctx, id, { probe: pHall, parent: scene, dust: 0, ...o }) /* the red dust on boots and trousers belongs to the other planet */; if (p && p.root) { if (!p.root.parent) scene.add(p.root); folk[key] = p; } return p; } catch (e) { console.warn('person', id, e.message); return null; } };
  progress(0.85, 'People'); const rack = new THREE.Group(), shelf = new THREE.Group(), suit = await createSuitUp(ctx, { scene, probe: pSuit, rack, helmetOnShelf: shelf }), hung = hangSuits(ctx, suit.own, { scene, probe: pSuit }); rack.add(hung.own); shelf.add(hung.ownHelmet); interior.add(hung.root, rack, shelf); suit.own.show(false); const mirror = createMirror(ctx, { scene, suit, probe: pSuit, applyProbe });
  const seatAt = (x, y, yaw) => ({ pos: b(x, y, 0), yaw, seat: 0.46, anim: 'sit' });
  await Promise.all([
    spawn('teo', { pos: b(12.33, 13.12, 0), yaw: Math.PI / 2, anim: 'idle' }),
    spawn('crew_01', { pos: b(-1.2, 19.9, 0), yaw: 0.35, anim: 'talk' }), spawn('crew_02', { pos: b(-0.1, 20.5, 0), yaw: 1.6, anim: 'listen' }),
    spawn('citizen_01', seatAt(-5.4, 14.68, 0)), spawn('citizen_02', seatAt(-12.3, 11.28, 0)), spawn('citizen_04', seatAt(5.6, 8.38, 0)), spawn('citizen_06', { pos: b(7.4, 20.3, 0), yaw: 0.1, anim: 'idle' }), spawn('citizen_03', { pos: b(-0.4, 2.62, 0), yaw: Math.PI, anim: 'drink' }),
    spawn('crew_03', { pos: b(26.0, 74, 0), yaw: 2.6, anim: 'clipboard', probe: pApron }), spawn('crew_04', { pos: b(-15.9, 181, 0.02), yaw: -2.6, anim: 'idle', probe: pApron }),
  ]);
  const closeout = await createCrew(ctx, { scene, room, folk }), swing = createSwingDoor(ctx, { at: [18.5, 0, -12.8], w: 1.6, h: 2.3, probe: pSuit, label: 'SUIT ROOM', lining: [-0.56, 0.19, pHall] }); interior.add(swing.group); const fixtures = createFixtures(ctx, { probe: pSuit }); interior.add(fixtures.group);
  const work = await createPadWork(ctx, workSet, { scene, probe: pApron }); exterior.add(work.root);
  const teoBox = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.8, 0.6), new THREE.MeshBasicMaterial({ visible: false })); teoBox.position.set(...b(12.62, 13.12, 0.92)); scene.add(teoBox);

  // ---------------------------------------------------------------- doors and lift
  const doors = [0, 1].map((k) => ({ o: findNode(hall, 'DYN_door' + k), k })), door = { v: 0, col: null };
  doors.forEach((d) => { d.x0 = d.o ? d.o.position.x : 0; }); const doorCol = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.3, 0.06)); doorCol.position.set(...b(27.5, 16.12, 1.15)); scene.add(doorCol); doorCol.visible = true; doorCol.material = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  const cageGrp = new THREE.Group(); ['DYN_cage', 'DYN_gateS', 'DYN_gateN'].forEach((n) => { const o = findNode(pad, n); if (o) cageGrp.attach(o); }); cageGrp.position.set(LIFT.x, LIFT.y0, LIFT.z); exterior.add(cageGrp); applyProbe(cageGrp, pApron); const gates = createLiftGates({ cage: cageGrp, pad: pad.root, parent: exterior, at: LIFT, mats, probe: pApron });
  const hidden = () => new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), dyn = (w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), hidden()); m.position.set(x, y, z); cageGrp.add(m); return m; };
  const floor = dyn(2.56, 0.12, 2.84, 0, -0.06, 0); floor.userData.floor = true; const cageCol = [dyn(0.08, 2.4, 2.84, -1.3, 1.2, 0), dyn(0.08, 2.4, 2.84, 1.3, 1.2, 0)], gateCol = [dyn(2.6, 2.2, 0.08, 0, 1.1, 1.42), dyn(2.6, 2.2, 0.08, 0, 1.1, -1.42)];
  // fixed gates: nobody walks into the open shaft while the cage is away
  const shaftLow = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.2, 0.1), hidden()), shaftTop = shaftLow.clone(); shaftLow.position.set(LIFT.x, 1.2, LIFT.z + 1.62); shaftTop.position.set(LIFT.x, 79.1, LIFT.z - 1.72); scene.add(shaftLow, shaftTop);
  const lift = { at: 0, y: LIFT.y0, v: 0, state: 'idle', gate: [1, 0], t: 0 }; let motor = null;
  const travel = LIFT.y1 - LIFT.y0;
  const startLift = (to) => { if (lift.state === 'moving') { lift.to = to; return; } if (lift.state === 'closing') { if (lift.at === to) lift.state = 'idle'; return; } if (lift.at === to) return; lift.state = 'closing'; lift.to = to; lift.t = 0; lift.v = 0; quiet(() => audio.play('lift_start', { pos: cageGrp })); };
  const panel = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.4, 0.34), hidden()); panel.position.set(1.12, 1.24, -0.5); cageGrp.add(panel);
  const call0 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.5, 0.3), hidden()), call1 = call0.clone(); call0.position.set(...b(-18.5, 185.35, 1.25)); call1.position.set(-18.7, 79.2, -189.1); scene.add(call0, call1);
  const inCage = () => Math.abs(player.pos.x - LIFT.x) < 1.35 && Math.abs(player.pos.z - LIFT.z) < 1.45 && Math.abs(player.pos.y - lift.y) < 1.2;
  function updateLift(dt) {
    const L = lift; let sp = 0; const top = L.at === 1; const want = L.state === 'idle' ? [top ? 0 : 1, top ? 1 : 0] : [0, 0]; L.gate = L.gate.map((g, i) => { const n = g + clamp(want[i] - g, -dt * 0.95, dt * 0.95); /* the gate runs in its rails with a rattle and lands with a clank */ if (n !== g && (g === 0 || g === 1)) quiet(() => audio.play('door_slide', { pos: cageGrp, vol: 0.5, rate: 0.85 })); if (n !== g && n === want[i]) quiet(() => audio.play(n ? 'door_metal_1' : 'door_metal_2', { pos: cageGrp, vol: n ? 0.35 : 0.6, rate: n ? 1.2 : 0.95 })); return n; });
    if (L.state === 'closing') { L.t += dt; if (L.t > 1.25) { L.state = 'moving'; L.t = 0; motor = quiet(() => audio.play('lift_motor', { pos: cageGrp, loop: true, vol: 0.9 })); } }
    else if (L.state === 'moving') { const goal = L.to ? LIFT.y1 : LIFT.y0, way = Math.sign(goal - L.y) || 1, d = Math.abs(goal - L.y); let u = L.v * way; u = u < 0 ? Math.min(0.01, u + dt * 1.6) : Math.min(LIFT.speed, u + dt * 1.2, Math.sqrt(2 * 1.0 * d) + 0.04); L.v = u * way; sp = Math.abs(u); const dy = Math.min(d, u * dt) * way, ride = inCage(); L.y += dy; /* pressed again on the way: it slows, and goes back */ if (ride) { player.pos.y = L.y; player.vel.y = 0; }
      engine.shake(0.012 * Math.min(1, sp / 3)); if (d < 0.004) { L.y = goal; L.at = L.to; L.state = 'idle'; L.v = 0; quiet(() => motor?.stop?.(0.4)); quiet(() => audio.play('lift_stop', { pos: cageGrp })); engine.shake(0.1); if (ride) { quiet(() => audio.ambience(L.at ? 'earth_tower' : 'earth_dawn')); if (L.at) quiet(() => story.set('went.up')); } } }
    cageGrp.position.y = L.y; cageGrp.updateMatrixWorld(true); gates.set(L.y, L.gate); gateCol.forEach((g, i) => { g.visible = L.gate[i] < 0.75; }); shaftLow.visible = !(L.at === 0 && L.gate[0] > 0.75 && L.state === 'idle'); shaftTop.visible = !(L.at === 1 && L.gate[1] > 0.75 && L.state === 'idle'); void travel; }
  function findNode(set, name) { let r = null; set.root.traverse((o) => { if (!r && (o.userData.name === name || o.name === name)) r = o; }); return r; }

  // ---------------------------------------------------------------- join meshes by material, one shadow caster per zone
  jetSkin(ext.root);
  room.join(); const small2 = new Set([...small.hall, ...small.suit]), zoneH = (o) => (o.userData.front ? 'front' : o.userData.suit ? 'suit' : 'hall') + (small2.has(o) ? '-small' : ''), isGlow = (o) => /^emissive/.test(o.material.name);
  const notLift = (o) => { for (let u = o; u; u = u.parent) if (/^DYN_/.test(u.userData.name || u.name || '')) return false; return true; };
  [hall.root, ext.root, pad.root].forEach((q) => q?.traverse((o) => { if (o.isMesh && o.geometry.index?.count === 0) o.visible = false; })); // cut up into other meshes, nothing left
  const jHall = mergeTints(hall.root, { filter: (o) => notLift(o) && !o.geometry.attributes.aShade /* LOOK: lamps with a body */, zone: zoneH }), jExt = mergeTints(ext.root, { filter: notLift, zone: (o) => (/^emissive@FFF0D2~e=60/.test(o.material.name) ? 'flood' : isGlow(o) ? 'glow' : '') }), jPad = mergeTints(pad.root, { filter: notLift, zone: (o) => (isGlow(o) ? 'glow' : '') }), jRocket = mergeTints(rocket.root);
  mergeTints(cageGrp, { filter: (o) => o !== floor && !cageCol.includes(o) && !gateCol.includes(o) && o !== panel && !/^DYN_gate/.test(o.parent.userData.name || o.parent.name || '') }); mergeTints(kase);
  for (const q of ['hall', 'suit']) small[q] = small[q].filter((o) => o.visible).concat(jHall.filter((o) => o.userData.zone === q + '-small'));
  const meshesOf = (r, f = () => true) => { const l = []; r.traverse((o) => { if (o.isMesh && !o.isSkinnedMesh && !o.isInstancedMesh && (o.visible || o.castShadow) && notLift(o) && f(o) && !/^COL_/.test(o.userData.name || '')) l.push(o); }); return l.filter((o) => o.visible); };
  shadowProxies(scene, sun, { hall: { top: hall.root, meshes: meshesOf(hall.root, (o) => !o.userData.suit) }, suit: { top: hall.root, meshes: meshesOf(hall.root, (o) => o.userData.suit) }, ext: { top: ext.root, meshes: meshesOf(ext.root) }, pad: { top: pad.root, meshes: meshesOf(pad.root) }, rocket: { top: rocket.root, meshes: meshesOf(rocket.root) }, white: { top: room.root, meshes: meshesOf(room.root) }, work: { top: work.root, meshes: meshesOf(work.root) } }); void jExt; void jPad; void jRocket;
  [ext, pad].forEach((q) => steady(q.root, /^(metal_painted|plastic_black|thermal_blanket|chrome|metal_dark|metal_brushed|metal_rust|aluminium|metal_plate)/));   // LOOK
  Object.entries(folk).forEach(([k, f]) => { f.casts = []; f.root.traverse((o) => { if (o.isMesh && o.castShadow) f.casts.push(o); }); void k; });

  // the window wall is solid from floor to roof, whatever the sill bench lets a jumper reach
  const wallOfGlass = new THREE.Mesh(new THREE.BoxGeometry(37.2, 12.6, 0.5)); wallOfGlass.position.set(0, 6.2, -22.24); wallOfGlass.visible = false; wallOfGlass.name = 'COL_glass'; scene.add(wallOfGlass);
  // The field is open: down to the water in the north and east, over the grass to the hangars and behind the hall. A wire fence closes it to the south and west,
  // where the runway and the assembly building are at work; the crawler way has a gate in it. The invisible walls of the first build are taken out here.
  openWalls(ext.colliders, [[-74.8, -1, -262, -74.2, 4, 8], [-75, -1, -262, 75, 4, -261], [74.25, -1, -262, 74.95, 4, 8], [31, -1, 8, 75, 4, 9], [-75, -1, -15, -18.5, 4, -14]]);
  const lie = (x, z) => landAt(x, z) ?? 0, wire = mats.getMat('metal_painted@6F7470~rough=.6');
  function landAt(x, z) { if (!land) return 0; rc.ray.origin.set(x, 60, z); rc.ray.direction.set(0, -1, 0); return rc.intersectObject(land, false)[0]?.point.y; }
  const rim = fence([[[-165, -374], [-165, -203]], [[-165, -177], [-165, 72], [264, 72]]], { mat: wire, every: 2, ground: lie }), gate = fence([[[-165, -203], [-165, -177]]], { mat: mats.getMat('metal_painted@D8D8D0~wear=.4'), railMat: mats.getMat('metal_painted@B5432C~wear=.5'), step: 4.4, post: [0.14, 1.35, 0.14], rails: [[1.1, 0.13], [0.55, 0.06]], ground: lie });
  exterior.add(rim.group, gate.group); applyProbe(rim.group, pApron); applyProbe(gate.group, pApron);
  // the stairs in the tower are for the crew that built it: a chain and a board at the foot and at the top
  const chains = fence([[[-24.95, -193.62], [-23.3, -193.62]], [[-24.95, -189.62], [-23.3, -189.62]], [[-22.0, -189.02], [-19.0, -189.02]]], { mat: mats.getMat('metal_painted@B5432C~wear=.5'), step: 9, post: [0.05, 1.1, 0.05], rails: [[1.0, 0.03], [0.55, 0.03]], high: 1.4 }); exterior.add(chains.group); applyProbe(chains.group, pApron);
  const finds = await createEarthFinds(ctx, { scene, exterior, probe: pApron, cap });
  // vehicles, containers, tank legs and the pipe rack stop a walker as they should; so do the standing lamps of the hall
  const solids = [yardSolid(), ...(shore ? [shore.trunks()] : []), ...[[-15.2, -14.3], [-9.4, -16.6], [7.4, -8.4]].map(([x, z]) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(.13, .13, 1.8, 8)); m.position.set(x, .9, z); m.visible = false; m.name = 'COL_lamp'; return m; })]; solids.forEach((m) => { scene.add(m); m.updateMatrixWorld(true); });
  const ground = [...solids, ...hall.colliders, ...ext.colliders, ...seven.colliders, ...pad.colliders, ...rim.colliders, ...gate.colliders, ...chains.colliders, ...finds.colliders, wallOfGlass], colliders = [...ground, ...rocket.colliders, ...room.colliders, ...work.colliders];
  // after the return the arm ends in the air: the crew hangs a bar across it
  const bar = fence([[[-4.86, -190.72], [-4.86, -189.28]]], { mat: mats.getMat('metal_painted@B5432C~wear=.5'), step: 9, post: [0.05, 1.15, 0.05], rails: [[1.05, 0.06], [0.55, 0.04]], ground: () => 78, high: 2 }); bar.colliders.forEach((c) => { c.position.y = 79; c.updateMatrixWorld(true); }); exterior.add(bar.group); applyProbe(bar.group, pApron); bar.group.visible = false; let safe = null;
  progress(0.92);

  const roomy = new Set(); room.root.traverse((o) => roomy.add(o)); calmAir(exterior, (o) => roomy.has(o));   // LOOK
  const HIGH_EV = [-1, 1.25], AIR = haze(3.2), duskMaps = [], EARLY_EV = [-0.6, 2.3]; const inst = { scene, look, gravity: 9.81, sun, colliders, lift, startLift, room, suit, work, rocket: rocket.root,
    views: {
      spawn: { pos: b(-11.5, 5.0, 1.68), yaw: -0.5, pitch: 0.12 }, hall_wide: { pos: b(-14.8, 5.4, 1.68), yaw: -0.72, pitch: 0.12, fov: 70 }, hall_teo: { pos: b(9.2, 11.2, 1.68), yaw: -1.15, pitch: -0.08, fov: 58 }, hall_from_teo: { pos: b(14.6, 12.2, 1.7), yaw: 0.98, pitch: 0.08, fov: 66 }, window: { pos: b(-3.2, 9.6, 1.68), yaw: -0.03, pitch: 0.2, fov: 62 },
      board: { pos: b(6.4, 6.2, 1.68), yaw: -1.5, pitch: 0.24, fov: 60 }, corridor: { pos: b(19.6, 13.4, 1.68), yaw: -1.85, pitch: -0.08, fov: 66 }, walkway: { pos: b(27.0, 22, 1.78), yaw: 0.16, pitch: 0.06 }, apron: { pos: b(23.5, 78, 1.68), yaw: 0.22, pitch: 0.2, fov: 66 }, apron_low: { pos: b(2, 118, 0.9), yaw: 0.03, pitch: 0.34, fov: 72 },
      base: { pos: b(-13.6, 172.5, 1.7), yaw: -0.62, pitch: 0.72, fov: 78 }, tower: { pos: b(-17.6, 170, 1.68), yaw: 0.17, pitch: 0.24, fov: 66 }, lift: { pos: b(-20.9, 187.5, 45.2), yaw: -2.35, pitch: -0.12, fov: 74, setup() { lift.y = 43.52; cageGrp.position.y = lift.y; } }, arm: { pos: b(-15.4, 189.9, 79.68), yaw: -1.57, pitch: -0.02, fov: 66 }, top: { pos: b(-15.9, 191.2, 79.68), yaw: -0.86, pitch: -0.1, fov: 70 }, coast: { pos: b(-11.6, 190.1, 79.68), yaw: -2.45, pitch: -0.2, fov: 70 }, sunrise: { pos: b(-11.8, 189.9, 79.68), yaw: -0.62, pitch: -0.06, fov: 72 }, case: { pos: b(10.55, 12.75, 1.55), yaw: -1.2, pitch: -0.55, fov: 48, setup() { kase.visible = true; } }, kiosk: { pos: b(-5.2, 6.6, 1.68), yaw: 3.7, pitch: -0.02, fov: 66 }, back: { pos: b(6, 80, 1.68), yaw: 3.0, pitch: 0.08, fov: 66 }, white: { pos: b(-7.3, 190.6, 79.66), yaw: -1.85, pitch: -0.12, fov: 74 }, white_back: { pos: b(-4.9, 189.9, 79.6), yaw: 1.7, pitch: -0.12, fov: 74 }, lock: { pos: b(-3.9, 190, 79.6), yaw: -1.57, pitch: -0.06, fov: 72 }, return: { pos: b(15.6, 12.8, 1.68), yaw: 0.72, pitch: 0.06 }, seven: { pos: b(-13.5, 20.4, 1.68), yaw: -0.62, pitch: 0.06, fov: 34 }, sevennear: { pos: [120, 1.7, -262], yaw: -1.1, pitch: 0.14, fov: 62 }, sevenfoot: { pos: [172.4, PADY + 1.68, -294], yaw: 1.974, pitch: 0.02 }, sevenback: { pos: [150, 4.6, -281], yaw: -1.17, pitch: 0.2, fov: 70 }, plain: { pos: b(62, 60, 1.68), yaw: -1.0, pitch: 0.0, fov: 60 }, lounge: { pos: b(-8.6, 9.4, 1.6), yaw: 0.62, pitch: -0.16, fov: 58 },
    },
    spawns: { default: { pos: M.spawn.pos, yaw: -0.5 }, arm: { pos: [-9.4, 78.05, -190], yaw: Math.PI / 2 }, lock: LOCK, return: { pos: M.return.pos, yaw: 0.72 } },
    async enter(from, o = {}) {
      const back = o.spawn === 'return'; inst.back = back; player.surface = (p) => (p.y > 1 || (p.x < -15 && p.z < -184 && p.y > 0.05) ? 'metal' : 'concrete'); player.setColliders(back ? [...ground, ...room.colliders, ...bar.colliders] : colliders); safe = firmGround(ctx); if (o.spawn === 'arm' || o.spawn === 'lock') { Object.assign(lift, { at: 1, y: LIFT.y1, state: 'idle', gate: [0, 1] }); updateLift(0); } [floor, ...cageCol, ...gateCol, shaftLow, shaftTop, doorCol].forEach((m) => player.addDynamic(m)); if (!back) { player.pitch = 0.12; if (!ctx.test) ctx.ui.hint('Mouse to look, W A S D to walk, E to use or talk. M for the map. Tab reminds you where you were going', 12); }
      const have = inst.have = () => !!flag('case.have') || !!flag('case.gone'); kase.visible = !back && !have(); if (back) { teoBox.position.set(...b(12.4, 12.0, 0.92)); teoBox.updateMatrixWorld(true); }
      interact.add(teoBox, { label: 'Talk to Teo Brandt', range: 3.2, through: true, onUse: () => story.talk('teo', folk.teo) });
      if (!back) interact.add(kase, { label: 'Pick up the sealed case', range: 2.8, through: true, enabled: () => kase.visible, onUse: () => story.talk('case') });
      interact.add(panel, { label: () => (lift.state === 'idle' ? lift.at ? 'Down to the pad' : 'Up to the crew arm' : lift.to ? 'Back down to the pad' : 'Back up to the crew arm'), range: 2.6, through: true, enabled: inCage, onUse: () => startLift(lift.state === 'idle' ? (lift.at ? 0 : 1) : lift.to ? 0 : 1) });
      interact.add(call0, { label: 'Call the lift', range: 2.4, through: true, enabled: () => lift.state === 'idle' && lift.at === 1, onUse: () => startLift(0) }); interact.add(call1, { label: 'Call the lift', range: 2.4, through: true, enabled: () => lift.state === 'idle' && lift.at === 0 && player.pos.y > 60, onUse: () => startLift(1) });
      if (!back) { room.dynamic.forEach((m) => player.addDynamic(m)); room.enter(o.spawn); suit.enter(); closeout.enter(); work.dynamic.forEach((m) => player.addDynamic(m)); work.enter(); } else { suit.reset(); closeout.hide(); work.hide(); room.after(); } swing.colliders.forEach((m) => player.addDynamic(m));
      const spot = (pos, size, label, fn) => { const m = new THREE.Mesh(new THREE.BoxGeometry(...size), hidden()); m.position.set(...pos); scene.add(m); interact.add(m, { label, range: 2.6, through: true, onUse: fn }); };
      spot(b(3.9, 17.75, 0.55), [1, 0.5, 0.2], 'Read the plaque', () => ctx.ui.subtitle('Plaque', '19 November 1971. First landing, Mars. Whose? Ask at either desk.', 6));
      spot(b(1.6, 1.78, 1.12), [0.5, 0.22, 0.3], 'Take a coffee', () => { quiet(() => audio.play('pour', { pos: b(1.6, 1.78, 1.1) })); ctx.ui.subtitle('', 'Hot, bitter, free for crew. The next one is seven months away.', 5); });
      finds.enter(back);
      if (back) homeCol.forEach((m) => player.addDynamic(m)); if (back && o.at === 'seven') { player.place([172.4, PADY, -294], 1.974, 0.02); ctx.ui.subtitle('', 'The last rung, and then concrete. It smells of salt and wet grass. Follow the blue lamps, past the white tanks and round the end of the rail. The hall is behind the tower, and nobody is waiting with a watch.', 9); } // whoever climbs out of her stands under her first: the way in over the causeway is his own
      if (back) spot(b(5, 14.68, 0.45), [2.2, 0.5, 0.6], 'Wait here for tomorrow\'s 06:10', async () => { ctx.ui.subtitle('', 'You put your feet up. The sun comes round the building, and goes, and somebody turns the lamps down.', 5); await ctx.goto('earth', { spawn: 'default' }); });
      const who = { teo: null, crew_01: 'crew_01', crew_02: 'crew_02', crew_03: 'padcrew', crew_04: 'liftman', ita: null, per: null }; Object.entries(folk).forEach(([k, f]) => { const node = k in who ? who[k] : 'passenger'; if (f?.root && node) interact.add(f.root, { label: 'Talk', range: 2.6, through: true, onUse: () => story.talk(node, f) }); });
      if (folk.citizen_06) quiet(() => folk.citizen_06.walkTo([[7.4, 20.3], [8.5, 19.3], [8.5, 15.8], [-3.4, 15.6], [-8.6, 15.8], [-8.6, 19.3], [-11.6, 19.6], [-8.6, 19.3], [-8.6, 15.8], [-3.4, 15.6], [8.5, 15.8], [8.5, 19.3]].map(([x, y]) => b(x, y, 0)) /* round the two who are talking, along the free aisle */, { speed: 0.9, loop: true }));
      interact.zone({ min: [-19, -1, -22.5], max: [18.4, 12, 0] }, { onEnter: () => quiet(() => audio.ambience('earth_hall')) }); interact.zone({ min: [18.8, -1, -16.2], max: [31, 5, -4] }, { onEnter: () => quiet(() => audio.ambience('earth_rooms')) }); interact.zone({ min: [24, -1, -70], max: [31, 5, -16.6] }, { onEnter: () => quiet(() => audio.ambience('earth_dawn')) });
      if (o.spawn === 'arm' || o.spawn === 'lock') quiet(() => audio.ambience('earth_tower'));
      art.cull({ hall: true, suit: true }); art.refresh(back); art.update(0, 0); await applyMood(back); rocket.root.visible = !back; rocketFx.visible = !back; bar.group.visible = back; sun.shadow.autoUpdate = false; sun.shadow.needsUpdate = true; frameSun(player.pos);
      if (!back) { inst.ventSound = quiet(() => audio.play('lox_vent', { pos: b(-3, 188, 20), loop: true, vol: 0.8 })); quiet(() => audio.music?.('dawn')); } else { quiet(() => audio.music?.('home', 6, { vol: 0.7 })); folk.teo?.root && quiet(() => folk.teo.place?.(b(12.4, 12.0, 0), 1.6)); quiet(() => { if (!flag('end.done') && o.at !== 'seven') { /* from the pad he is 430 metres away, and says it at the desk */ story.set('once.teo.counted'); story.cue({ who: 'Teo', text: 'Lark. Counted out, counted in.' }); } }); }
    },
    update(dt, t) {
      inst.t = t; const c = engine.camera; if (!picture.taken && ++frames > 2) photograph(); live.forEach((l) => l.update?.(dt, t, c)); updateLift(dt); inst.back ? (room.dusk(dt, t), morning(dt)) : (room.update(dt, t), suit.update(dt), closeout.update(), work.update(dt, t, c)); mirror.update(dt); swing.update(dt); kase.visible = !inst.back && !!inst.have && !inst.have(); safe?.(dt); wade(dt); frameSun(player.mode === 'none' || c.position.distanceTo(player.pos) > 4 ? c.position : player.pos); reshade(dt); fixtures.group.visible = player.pos.x > 14 && player.pos.z > -30;
      const near = Math.hypot(player.pos.x - 27.5, player.pos.z + 16.1) < 2.6 && player.pos.y < 3; door.v += clamp((near ? 1 : 0) - door.v, -dt * 1.4, dt * 1.4); if (near && door.v < 0.05 && !door.rang) { door.rang = 1; quiet(() => audio.play('door_slide', { pos: doorCol.position.toArray() })); } if (!near && door.rang) { door.rang = 0; quiet(() => audio.play('door_slide', { pos: doorCol.position.toArray(), vol: 0.6, rate: 0.94 })); } doors.forEach((d) => { if (d.o) d.o.position.x = d.x0 + (d.k ? 1 : -1) * 0.86 * ease(door.v); }); doorCol.visible = door.v < 0.6;
      const f = (Math.sin(t * 2.1) > 0.2 ? 1 : 0.04) * 14; beacons.forEach(({ m, i }) => { m.material.emissiveIntensity = i === 4 ? 14 - f : f; });
      const p = c.position, inside = p.z > -22.4 && p.z < 0.5 && p.x > -18.5 && p.x < 30.8 && p.y < 12; exteriorCull(p, inside); finds.update(p); engine.look.ao = p.y > 20 ? 0 : look.ao; if (!inst.back) { engine.look.auto = p.y > 20 ? HIGH_EV : look.auto; if (engine.look.fog) engine.look.fog = p.y > 20 ? AIR : look.fog; } ghosts.object3D.visible = inside && p.x < 18.3; // the AO pass draws bands on ground 100 m below
      engine.look.shafts && (engine.look.shafts.density += ((inside ? 0.0014 : 0.0008) - engine.look.shafts.density) * Math.min(1, dt * 2));
    },
    exit() { quiet(() => inst.ventSound?.stop?.(1)); quiet(() => work.exit()); quiet(() => motor?.stop?.(0.2)); Object.values(folk).forEach((p) => quiet(() => p.dispose?.())); },
    dispose() { finds.dispose(); room.dispose(); hung.dispose(); mirror.dispose(); suit.dispose(); swing.dispose(); fixtures.dispose(); work.dispose(); sets.forEach((s) => s.dispose()); [pApron, pTop, pHall, pFloor, pSuit, pPane, ...pools, ...duskMaps].forEach((p) => p.dispose()); live.forEach((l) => quiet(() => l.dispose?.())); scrub?.dispose(); ghosts.dispose(); home?.dispose(); quiet(() => sky.dispose()); sun.shadow.map?.dispose(); },
  };
  // into the sea as far as the waist, slower with every step; after that a suit that keeps air in also keeps you up
  let wet = 0; const dry = new THREE.Vector3(); function wade() {
    const p = player.pos, deep = -2.6 - p.y; if (player.mode !== 'walk' || deep < 0.05 || (p.z > -300 && p.x < 200)) { if (wet) { wet = 0; player.speedScale = 1; } if (player.grounded) dry.copy(p); return; }
    if (!wet) quiet(() => { wet = 1; if (!inst.waded) { inst.waded = 1; ctx.ui.subtitle('', 'The water is as warm as the air. From here she looks no bigger than a pencil.', 6); } });
    if (wet === 1 && deep > 0.55) { wet = 2; ctx.ui.subtitle('', 'It gets deep here, and the boots are filling.', 5); }
    player.speedScale = THREE.MathUtils.clamp(1 - deep * 0.75, 0.25, 1); // dry: the last place where the feet stood on the bottom with the head out. Only such a place: a leap over deep water does not count
    if (deep > 1.05) { if (dry.lengthSq()) { p.x = dry.x; p.z = dry.z; p.y = Math.max(p.y, dry.y); player.vel.x = player.vel.z = 0; } } else if (player.grounded) dry.copy(p);
  }
  // LOOK: small things far off (bolts, plates, lamps under about six pixels) are not drawn; `layers`, because `visible` belongs to the game
  const specks = [], speckFrom = new THREE.Vector3(1e6, 0, 0); let speckAt = 0; const ball = new THREE.Sphere(); exterior.updateMatrixWorld(true);
  exterior.traverse((o) => { if (!o.isMesh || o.isSkinnedMesh || o.isInstancedMesh || !o.frustumCulled || !o.geometry || /^emissive/.test(o.material.name)) return; if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); ball.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld); if (ball.radius < 1.9) specks.push([o, o.geometry.boundingSphere, Math.max(ball.radius, .02) / .0052, o.layers.mask]); });
  scene.updateMatrixWorld(true); scene.traverse((o) => { if (!o.isMesh || o.isSkinnedMesh || !o.geometry) return; const m = o.material; if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); const s = o.geometry.boundingSphere; if (m.isMeshBasicMaterial && m.colorWrite === false && !/shadow/.test(m.name + o.name) && !o.castShadow && s.radius < 3 && !specks.some((q) => q[0] === o)) specks.push([o, s, 40, o.layers.mask]); if (o.castShadow && ball.copy(s).applyMatrix4(o.matrixWorld).radius < .45 && interior.visible && !m.name && !o.children.length) { for (let u = o; u; u = u.parent) if (u === interior) { o.castShadow = false; break; } } });   // solid but unseen boxes far away; clock hands and the locks of a case throw no shadow anyone could find
  kase.updateMatrixWorld(true); kase.traverse((o) => { if (!o.isMesh || o === kase || o.isSkinnedMesh || o.material.colorWrite === false) return; o.geometry.computeBoundingSphere(); ball.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld); if (ball.radius < .13) specks.push([o, o.geometry.boundingSphere, Math.max(ball.radius, .02) / .0052, o.layers.mask]); });   // seals and label of the case on the desk
  let speckIn = 1; function cullSpecks(p, inside) { const k = inside && p.x < 18 ? .45 : 1; if (speckAt++ % 12 && speckFrom.distanceToSquared(p) < 1 && k === speckIn) return; speckFrom.copy(p); speckIn = k; /* behind the glass of the hall the pad is 130 m off, and what is small there is lost */ cageGrp.updateMatrixWorld(true); specks.forEach(([o, s, far, mask]) => { ball.copy(s).applyMatrix4(o.matrixWorld); o.layers.mask = ball.center.distanceTo(p) > (far > 40 ? far * k : far) ? 0 : mask; }); }
  // the front of the hall is always there; the room behind it, or its picture (earth/hallfront.js)
  const roomLamps = []; hall.root.traverse((o) => { if (o.isMesh && o.visible && !o.userData.suit && /^emissive@FF(E2C0~e=10|DDB6)/.test(o.material.name)) roomLamps.push(o); }); const picture = createHallFront(engine, scene, roomLamps), inner = [], roomNow = [true, true], outerWall = new THREE.Vector3(), house = new Set(); live.push(picture); picture.update = () => {}; hall.root.updateMatrixWorld(true);
  hall.root.traverse((o) => { if (!o.isMesh || !o.visible || !o.material.lightMap) return; const P = o.geometry.attributes.position; for (let i = 0; i < P.count; i++) { outerWall.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); if (outerWall.y > -.1 && (outerWall.z > .25 || outerWall.y > 12 || outerWall.z < -22.3 || Math.abs(outerWall.x) > 18.3 && outerWall.x < 18.8)) { house.add(o); return; } } });
  interior.traverse((o) => { if (!o.isMesh || !o.visible || o.userData.front || house.has(o) || /shadow/.test(o.material.name) || o.material.colorWrite === false) return; for (let u = o; u; u = u.parent) if (u === rack || u === shelf || u === kase || u === swing.group || u === fixtures.group) return; const bb = new THREE.Box3().setFromObject(o); inner.push([o, o.layers.mask, bb.min.x < 17.9, bb.max.x > 19.5]); });   // hall, suit room, or (the floor covering and the ceiling run on under the wall between them) both
  function roomOn(...on) { if (on[0] === roomNow[0] && on[1] === roomNow[1]) return; roomNow[0] = on[0]; roomNow[1] = on[1]; inner.forEach(([o, m, hall, suit]) => { o.layers.mask = hall && on[0] || suit && on[1] ? m : 0; }); kase.layers.mask = on[0] ? 1 : 0; [rack, shelf].forEach((g) => g.traverse((o) => { if (o.isMesh) o.layers.mask = on[1] ? 1 : 0; })); }
  let frames = 0; function photograph() { const vis = Object.values(folk).map((f) => f.root?.visible); Object.values(folk).forEach((f) => { if (f.root) f.root.visible = f !== folk.citizen_06; }); const was = roomNow.slice(); roomOn(true, false); area.half = 0; frameSun(new THREE.Vector3(0, 1.7, -11)); picture.take([...facade, ghosts.object3D]); roomOn(...was); Object.values(folk).forEach((f, i) => { if (f.root) f.root.visible = vis[i]; }); area.half = 0; frameSun(player.pos); }
  function exteriorCull(p, inside) {
    cullSpecks(p, inside);
    const seen = picture.see(p, inside), nearSuit = p.x > 14 && p.z > -30 || p.x > 23.5 && p.x < 31.5 && p.z > -74 && p.y < 8; roomOn(seen && !(inside && p.x > 20.6), nearSuit);
    if (plants) { plants.object3D.visible = p.y < 25; plants.away(inside, p); } /* LOOK: the verge is 75 m from the glass */ scrub?.thin(p.y < 20); if (shore) { shore.show(!inside && p.y < 14, p.y < 20); shore.see(p.x, p.z); scrub.eye.value.copy(shore.eye.value); }
    Object.values(folk).forEach((f) => { if (!f.root || inst.back && (f === folk.ita || f === folk.per)) return; const d = p.distanceTo(f.root.position), q = f.root.position; f.root.visible = d < 60 && (seen || q.z < -22.4 || q.x > 18.4 || q.y > 9); const near = d < 17; if (f.casts && f.near !== near) { f.near = near; f.casts.forEach((o) => { o.castShadow = near; }); } });
  }
  // homecoming, months later: twelve minutes past six, and the sun still under the sea in the east. Its own bake, sky and reflections; the lamps carry the room, pad two is empty, and she stands on pad seven.
  // While the player is about it rises, half as fast again as it would; it waits for nobody and hurries nobody.
  let el = FIRST, seen = FIRST, lit = FIRST; inst.sunrise = (v) => { el = v; seen = lit = -99; morning(0); }; function morning(dt) {
    el = Math.min(1.6, el + dt * 0.0055); if (el - seen < 0.02) return; seen = el; eager(el); sky.set({ sunDir: dir(EAST, el) }); const f = haze(1.0); if (engine.look.fog) Object.assign(engine.look.fog, f); inst.look.fog = engine.look.fog;
    if (el > -0.3) { const k = THREE.MathUtils.smoothstep(el, -0.3, 1.2); SUN.copy(dir(EAST, Math.max(el, 0.9))); warm(); sun.intensity = 2.4 * k; sun.color.setRGB(1, 0.52 + 0.14 * k, 0.26 + 0.2 * k); area.half = 0; sun.shadow.needsUpdate = true; }
    if (el - lit > 0.4) { lit = el; const was = scene.environment, now = sky.envMap(engine); scene.traverse((o) => { const m = o.isMesh && o.material; if (m && m.envMap === was) m.envMap = now; }); scene.environment = now; surf?.relight(); }
  }
  const homeCol = [[0, 0, 2.5, 1.1, 6], ...[45, 135, 225, 315].map((a) => [Math.sin(a / 57.3 - 0.35) * 7.0, Math.cos(a / 57.3 - 0.35) * 7.0, 0.7, 0, 2.6])].map(([x, z, r, y0, y1]) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, y1 - y0, 12), new THREE.MeshBasicMaterial({ visible: false })); m.position.set(PAD[0] + x, PADY + (y0 + y1) / 2, PAD[1] + z); m.updateMatrixWorld(true); m.name = 'COL_home'; return m; }); // her feet and her bells, to walk round
  // she came down under a sky as bright as this: with the sun this low the air alone would give an eye in a lit room next to nothing
  const eager = (e) => { sky.uniforms.uE.value = DAY_E * (1 + 5.5 * (1 - THREE.MathUtils.smoothstep(e, -3.2, 0.4))); }, DAY_E = sky.uniforms.uE.value;
  async function applyMood(back) {
    if (!back) { eager(9); return; } el = seen = lit = FIRST; const LOW = dir(EAST, FIRST); SUN.copy(dir(EAST, 0.9)); eager(FIRST); sky.set({ sunDir: LOW, clouds: 0.14, cirrus: 0.42, haze: 1.3, stars: 0.12 }); sun.intensity = 0; area.half = 0; frameSun(new THREE.Vector3(...b(0, 11, 0))); sun.shadow.autoUpdate = false; sun.shadow.needsUpdate = true; engine.look.shafts = null;
    const key = Object.keys(M).find((k) => k.startsWith('lmset_earth_hall_dusk_'));
    if (key) { const day = hall.lightmaps['earth_hall_lm.webp'], tex = await loadLightmap(engine, ctx.assetURL('sets/earth_hall_dusk_lm.webp')); /* LOOK */ duskMaps.push(tex); hall.root.traverse((o) => { const m = o.isMesh && o.material; if (m && m.lightMap === day) { m.lightMap = tex; m.lightMapIntensity = +key.split('_').pop() / 1e4 * Math.PI; } }); }
    greyOutside(hall.root); slabMat.envMapIntensity = 2.6;
    ext.root.traverse((o) => { const m = o.isMesh && o.material; if (m && m.lightMap && !m.userData.dusk) { m.userData.dusk = 1; m.lightMapIntensity *= /^asphalt/.test(m.name) ? .34 : 0.10; if (/^concrete_(floor|worn)/.test(m.name) && m.userData.lom) lampLit(m); } });
    home ||= await createHomeShip(ctx, { pad: PAD, y: PADY, join: mergeTints }); if (home && !home.group.parent) { exterior.add(home.group); live.push(home); } const L = { sunDir: LOW, sunColor: sky.sunColor, sunI: sky.sunIntensity, ambient: sky.ambient }; mist.relight(L); vapour.relight(L); const env0 = scene.environment; scene.environment = sky.envMap(engine); landMat.envMap = scene.environment; landMat.envMapIntensity = 4.5; seven.side.envMap = scene.environment; seven.side.envMapIntensity = 3; void env0;
    inst.look = { ...inst.look, fog: haze(1.0), auto: EARLY_EV, tint: [0.95, 1, 1.05], shafts: null }; engine.look = { ...engine.look, ...inst.look }; rocket.root.visible = rocketFx.visible = false; floods.forEach((l) => { l.intensity *= 0.45; l.target.position.set(...b(-20.5, 187, 46)); l.target.updateMatrixWorld(); });
    const swap = async (old, at) => { const p = await cap(at); duskMaps.push(p); scene.traverse((o) => { const m = o.isMesh && o.material; if (m && m.envMap === old.texture) m.envMap = p.texture; }); return p; };
    surf?.relight(); poolK.value = .30; LAMPS.value.set(1, 1, .4, 0); if (poolObj) poolObj.visible = false; /* the apron has dried out, and its reflection was taken by day */ if (scrub) scrub.material.envMap = scene.environment; shore?.relight(scene.environment); if (plants) plants.material.envMap = scene.environment; room.root.visible = false; await swap(pApron, { pos: b(14, 110, 5), near: 0.5 }); await swap(pHall, { pos: b(0, 11, 4), size: 256 }); await swap(pFloor, floorCam()); await swap(pPane, paneCam());
  }
  Object.values(inst.views).forEach((v) => { const f = v.setup; v.setup = () => { f?.(); inst.update(0, engine.scene === scene ? inst.t || 0 : 0); }; }); // a still from any view gets the same culling, shadow box and exposure range as a walker standing there
  scene.traverse((o) => { if (o.isMesh && o.material && o.material.colorWrite === false && o.material.name !== 'shadow-proxy') { o.castShadow = o.receiveShadow = false; } });
  return inst;
} };
