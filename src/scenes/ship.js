// MV PERIHELION. Launch, transit, landing, and the way home, all from inside the cabin.
// Three axes: bow = -Z, starboard = +X, up = +Y. The ship never moves: everything outside hangs in `outside`, which turns with the ship's attitude.
// Phases are plain async scripts; `wait`, `until` and the `skip` token make them safe to abandon at any point (hold Enter).
import { createCutaway } from './launch/cutaway.js';
import * as THREE from 'three';
import { loadSet } from '../core/set.js';
import { applyProbe, basePatch, cloneMaterial } from '../core/shading.js';
import { createScreens } from './ship/screens.js';
import { createOutside } from './ship/outside.js';
import { createMascot } from './ship/mascot.js';
import { createCameras } from './launch/cameras.js';
import { createMonitor } from './ship/monitor.js';
import * as ascent from './ship/ascent.js';
import { createBoarding } from './ship/boarding.js';
import { createCrew } from './ship/crew.js';
import { createOps } from './ship/ops.js';
import { createCouches } from './ship/couch.js';
import { createCabin } from './ship/cabin.js';
import { createLanding } from './landing/land.js';
import { createLandCut } from './landing/cut.js';
import { createPlay } from './landing/play.js';
import { createHome } from './reentry/index.js';
import { createLanded } from './ship/landed.js';
import { createChair } from './ship/chair.js';
import { createHull, createLoose } from './ship/loose.js';
import { createCasters, createFar } from './ship/batch.js';
import { createYard } from './ship/yard.js';
import { HEADING } from './ship/plain.js';
import * as goals from './ship/goals.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp, smooth = THREE.MathUtils.smoothstep;
const SKIP = Symbol('skip'), SEAT = [-0.62, 1.34, -0.84], G0 = 9.81;
const STEPS = [
  { id: 'sw_batt', label: 'Main battery', say: 'Main battery first. Wake her up gently.', ann: 'MAIN BUS' },
  { id: 'sw_pump', label: 'Fuel pumps', say: 'Pumps. You should hear them in your feet.', ann: 'FUEL PRESS' },
  { id: 'sw_guid', label: 'Guidance to internal', say: 'Guidance to internal. From now on nobody else is holding her.', ann: 'GUIDANCE' },
  { id: 'sw_arm', label: 'Arm ascent engines', say: 'Arm the engines.', ann: 'ENG ARM' },
  { id: 'sw_ign', label: 'Commit to launch', say: 'And the red one. That one is yours.', ann: 'COMMIT' },
];

async function load(ctx, progress) {
  const { engine, player, interact, ui, audio } = ctx, scene = new THREE.Scene(), story = ctx.story, test = ctx.test;
  progress(0.05, 'MV Perihelion');
  // ------------------------------------------------------------- materials that only exist here
  const S = { phase: 'idle', power: 0, lamps: 0, alt: 0, vel: 0, g: 1, t: -90, pitch: Math.PI / 2, roll: 0, yaw: 0, day: 0, thrust: 0, rate: 0, ann: {}, fuel: 1, height: 0, drift: [0, 0], tape: false, stage: 1, acc: V(0, 0, G0), master: 0 };
  const screens = createScreens(S), own = {}, vc = (n) => (n.startsWith('vc_') ? n.slice(3).replace(/^([a-z_]+)/, '$1@FFFFFF') : n);
  const artTex = await new THREE.TextureLoader().loadAsync(ctx.assetURL('sets/ship_art.webp')); artTex.colorSpace = THREE.SRGBColorSpace; artTex.flipY = false; artTex.anisotropy = 8; artTex.generateMipmaps = true;
  const LED = { led_g: [0.15, 1, 0.3], led_a: [1, 0.55, 0.08], led_off: [0.25, 0.2, 0.15] }, std = (o) => { const m = new THREE.MeshStandardMaterial(o); m.onBeforeCompile = basePatch; return m; };
  own.art_panel = std({ map: artTex, roughness: 0.52, metalness: 0.15 }); own.art_paper = std({ map: artTex, roughness: 0.82, side: THREE.FrontSide });
  // window panes: only reflections, plus thirty years of scratches and nose prints that light up when the sun hits them
  const smudge = ctx.mats.canvas(1024, 1024, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 70; i++) { const x = r() * w, y = r() * h, R = 20 + r() * 110, q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, `rgba(255,250,240,${0.03 + r() * 0.07})`); q.addColorStop(1, 'rgba(255,250,240,0)'); g.fillStyle = q; g.fillRect(x - R, y - R, 2 * R, 2 * R); } g.lineCap = 'round'; for (let i = 0; i < 900; i++) { const x = r() * w, y = r() * h, a = r() * 6.28, l = 4 + r() ** 3 * 160; g.strokeStyle = `rgba(255,255,255,${0.05 + r() ** 3 * 0.5})`; g.lineWidth = 0.5 + r() * 0.8; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + r() * 9, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(255,255,255,${r() * 0.5})`; g.beginPath(); g.arc(r() * w, r() * h, 0.5 + r() ** 4 * 3, 0, 7); g.fill(); } });
  const smT = new THREE.CanvasTexture(smudge); smT.wrapS = smT.wrapT = THREE.RepeatWrapping; smT.colorSpace = THREE.SRGBColorSpace; smT.repeat.set(1.6, 1.6);
  const pane = (map) => std({ color: map ? 0x5c5850 : 0x000000, map, roughness: 0.06, metalness: 0, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, side: THREE.FrontSide });
  // the two soft helper lights in the cabin have no lamp to mirror: in the glass they would hang outside like two suns
  const noLamps = function (sh, r) { basePatch.call(this, sh, r); sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('NUM_POINT_LIGHTS > 0', '0 > 1')); };
  own.seal = std({ color: 0x101112, roughness: 0.9 }); own.visor = std({ color: 0xc9923c, roughness: 0.09, metalness: 1 });
  // thirty years of hands, boots and soot over every painted, moulded and sewn part: greasy patches, dark rub marks, bright hairlines
  const aged = (m, k) => { const base = m.onBeforeCompile, key = m.customProgramCacheKey?.() || ''; m.onBeforeCompile = function (sh, r) { base.call(this, sh, r); sh.fragmentShader = sh.fragmentShader.replace('lomAO = ao;', `lomAO = ao; {
      vec2 gq = wq + vec2(Nw.x * .31, Nw.z * .17); float ga = texture2D(tG, gq * .83 + .13).r, gb = texture2D(tG, gq.yx * 2.9 + .5).r, gc = texture2D(tG, gq * vec2(.55, 3.7) + .7).r, gd = texture2D(tG, gq * 1.7 + .31).b, ge = texture2D(tG, gq * .29 + .61).r;
      float hand = smoothstep(.50, .78, ga * .62 + gb * .34 + (ge - .5) * .30), rub = smoothstep(.66, .80, gc * .72 + gb * .30) * smoothstep(.45, .65, ge), low = 1.0 - smoothstep(.1, .9, vLwp.y);
      float GK = ${k.toFixed(2)}, GR = ${(k > 0.5 ? k : k * 0.3).toFixed(2)}; diffuseColor.rgb *= mix(vec3(1.0), vec3(.66, .60, .51), hand * (.62 + .3 * low) * GK); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.055, .052, .048), rub * (.42 + .3 * low) * GR);
      diffuseColor.rgb *= 1.0 + gd * .16 * GK; roughnessFactor = clamp(roughnessFactor + (hand * .16 + rub * .22 - gd * .10) * GK, .05, 1.0); }`); }; m.customProgramCacheKey = () => key + '-aged' + k; return m; };
  const AGE = { metal_painted: 0.55, plastic: 0.4, fabric: 0.3, leather: 0.4 };
  const getMat = (n) => {
    if (own[n]) return own[n];
    if (n.startsWith('glass')) { own[n] = pane(n.startsWith('glass_dirty') ? smT : null); own[n].name = n; own[n].onBeforeCompile = noLamps; return own[n]; }
    if (n.startsWith('vc_')) { const m = cloneMaterial(ctx.mats.getMat(vc(n))); m.vertexColors = true; m.name = n; if (/^vc_metal_painted/.test(n) && !/[~,]n=/.test(n)) m.userData.lom = { ...m.userData.lom, uN: { value: 0.4 } }; /* old paint, not melted wax: seen flat in low sun the full relief looks like lumps */ return (own[n] = aged(m, AGE[n.slice(3).split('~')[0]] ?? 0.6)); } // shared paint, cloth and plastic; the tint is in the vertices
    if (n.startsWith('scr_')) return (own[n] = std({ name: n, color: 0x050607, roughness: 0.16, metalness: 0, emissive: 0xffffff, emissiveIntensity: 0, emissiveMap: screens.texture(n) }));
    if (n.startsWith('led_')) { const c = LED[n] || [0.15, 1, 0.3]; return (own[n] = std({ name: n, color: new THREE.Color(c[0] * 0.3 + 0.04, c[1] * 0.3 + 0.04, c[2] * 0.3 + 0.04), roughness: 0.25, emissive: new THREE.Color(...c), emissiveIntensity: 0 })); }
    if (n.startsWith('quilt')) return ctx.mats.getMat(n + (n.includes('~') ? ',' : '~') + 'n=.3'); // the stuffing is modelled already; its painted relief on top smears when seen along the wall
    return ctx.mats.getMat(n);
  };
  const custom = (n) => /^(art_|scr_|led_|glass|visor|seal)/.test(n), for_ = Object.assign(Object.create(ctx), { mats: { getMat, preload: (l) => ctx.mats.preload(l.filter((n) => !custom(n)).map(vc)) } });
  Object.entries(own).forEach(([k, m]) => { m.name = k; });
  const set = await loadSet(ctx.assetURL('sets/ship.glb'), for_, { full: false, lmIntensity: 4 }); scene.add(set.root); const hull = createHull(set, getMat); progress(0.6, 'Strapping in');
  const ops = createOps({ ctx, S, set, scene, screens }), things = createCabin({ ctx, S, set, scene, ops }), crew = createCrew({ ctx, S, set, scene, ops, things }), couch = createCouches({ ctx, carver: ops.carver, crew }), loose = createLoose({ ctx, set, ops }); things.pens = loose.pens; ops.carver.finish(); // takes switches, needles and loose things out of the big meshes: before the probes sort them by room
  const M = set.markers, shell = []; set.root.updateMatrixWorld(true); set.root.traverse((o) => { if (o.isMesh && o.material.name === 'seal') shell.push(o); else if (o.isMesh && o.material.name?.startsWith('glass')) o.receiveShadow = true; }); // panes in the shade of the hull mirror no sun
  const outside = createOutside(ctx, S, scene, shell); scene.add(outside.object3D); await Promise.race([outside.ready, new Promise((r) => setTimeout(r, 15000))]);

  const yard = createYard(ctx, outside.plain, set); scene.add(yard.root); // people and rover on the plain, dust on the panes

  // ------------------------------------------------------------- light
  const sun = new THREE.DirectionalLight(0xffffff, 0); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -5.2, right: 5.2, top: 5.2, bottom: -5.2, near: 1, far: 30 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.012; sun.target.position.set(0, 1.1, 2.6); scene.add(sun, sun.target);
  const glow = new THREE.PointLight(0xffa060, 0, 7, 1.6); glow.position.set(0, 1.45, -1.9); const bounce = new THREE.PointLight(0xfff0dd, 0, 6, 1.4); scene.add(glow, bounce);
  const lampMats = new Set(), lmMats = new Set(), byMat = {}, envMats = new Set(), probes = [];
  // probes: flight deck, node, wardroom. Meshes are split by module (NC_f_, NC_n_, NC_w_)
  const roots = { f: [], n: [], w: [], b: [] }; set.root.traverse((o) => { if (!o.isMesh) return; let p = o, nm = ''; while (p && p !== set.root) { nm = (p.userData.name || p.name || '') + '|' + nm; p = p.parent; } const m = nm.match(/NC_([fnwb])_/); const k = m ? m[1] : /sw_|mascot/.test(nm) ? 'f' : 'w'; roots[k].push(o); if (/scr_|led_|emissive/.test(o.material.name) || /NC_[fnwb]_x_/.test(nm)) o.castShadow = o.material.name === 'seal'; });
  const lampRefs = () => { lampMats.clear(); lmMats.clear(); for (const k in byMat) delete byMat[k]; set.root.traverse((o) => { if (!o.isMesh) return; const m = o.material; (byMat[m.name] ||= new Set()).add(m); if (m.lightMap) { m.userData.lm0 ??= m.lightMapIntensity; lmMats.add(m); } if (m.name.startsWith('emissive')) { m.userData.e0 ??= m.emissiveIntensity; lampMats.add(m); } if (m.envMap) m.userData.env0 ??= m.envMapIntensity; }); };
  lampRefs(); applyLamps(1); glow.intensity = 0; outside.object3D.visible = false; // the probes see the cabin only: a lit sky in them would hang in every pane for the whole trip
  
  for (const [k, pos, min, max] of [['f', [0, 1.45, -0.75], [-1.75, 0, -2.7], [1.75, 2.22, 0]], ['n', [0, 1.2, 1.0], [-1.1, 0, 0.1], [1.1, 2.25, 1.9]], ['w', [-0.1, 1.25, 4.4], [-1.1, 0, 1.9], [1.1, 2.25, 7.4]], ['b', [-0.62, 1.35, 6.75], [-1.1, 0, 6.42], [-0.16, 2.0, 7.4]]]) {
    const p = await engine.captureProbe(scene, { pos, min, max, size: 256 }); probes.push([k, p]); }
  outside.object3D.visible = true;
  for (const [k, p] of probes) roots[k].forEach((o) => { if (k === 'b') { o.material = cloneMaterial(o.material); o.material.userData.own = true; } applyProbe(o, p); if (o.material.envMap) envMats.add(o.material); });
  lampRefs();
  let paneK = 1, paneR = 0.06; // lamps mirrored in the panes: hardly there against a bright sky
  const casters = createCasters(set.root, scene), deckFar = createFar(ops.carver.parts, scene);
  function applyLamps(k0, color) { const f = (m) => (m.userData.own ? Math.max(k0, 0.9 * S.power) : k0); lampMats.forEach((m) => { const garden = m.name.startsWith('emissive@FFD0E8'); m.emissiveIntensity = (m.userData.e0 ?? 1) * (garden ? lerp(f(m), 0.75 * S.power, S.dark || 0) : m.userData.own ? f(m) : f(m) * (1 - 0.985 * smooth(S.dark || 0, 0, 1))); }); lmMats.forEach((m) => { m.lightMapIntensity = (m.userData.lm0 ?? 1) * f(m); }); envMats.forEach((m) => { m.envMapIntensity = (m.userData.env0 ?? 1) * (f(m) * 0.92 + 0.03) * (m.name.startsWith('glass') ? (m.name.startsWith('glass_dirty') ? 0.5 : 0.10) /* the inner pane mirrors the cabin, the outer one hardly */ * paneK * (1 - 0.6 * (S.dark || 0)) : m.name.startsWith('scr_') ? 0.28 /* coated glass: the lamps are no white blots on it */ : m.userData.dim ?? 1); }); if (color) bounce.color.set(color); }
  player.setColliders(set.colliders);

  // ------------------------------------------------------------- things to touch
  const node = (n) => set.byName['DYN_' + n] || Object.values(set.byName).find((o) => (o.userData.name || '') === 'DYN_' + n);
  const levers = STEPS.map((s) => { const o = node(s.id); if (o) { o.userData.q0 = o.quaternion.clone(); o.userData.a = -0.45; o.userData.to = -0.45; } return o; });
  const hidden = new THREE.MeshBasicMaterial({ visible: false }), proxy = (pos, size) => { const m = new THREE.Mesh(new THREE.BoxGeometry(...size), hidden); m.position.set(...pos); scene.add(m); return m; };
  const mascot = createMascot(scene, node('mascot'), M.mascot?.pos || V(0, 2.255, -1.887), S);
  const reels = [node('reel_l'), node('reel_r')], caseObj = node('case');
  const P = { unstrap: proxy([-0.62, 0.66, -0.9], [0.5, 0.3, 0.6]), seat: proxy([-0.62, 0.95, -0.7], [0.55, 0.9, 0.6]), berth: proxy([-0.63, 1.2, 6.55], [0.8, 1.6, 0.2]), bag: proxy([-0.63, 1.0, 7.24], [0.6, 1.3, 0.1]), tape: proxy([1.0, 1.60, 2.42], [0.12, 0.40, 0.9]), radio: proxy([1.0, 1.92, 2.42], [0.12, 0.22, 0.9]), cupola: proxy([1.55, 1.16, 4.55], [0.5, 0.9, 0.9]), suit: proxy([-0.85, 1.3, 1.0], [0.2, 1.3, 0.7]), photos: proxy([-1.0, 1.5, 3.42], [0.12, 0.36, 0.9]), letter: proxy([-0.21, 1.02, 6.9], [0.05, 0.22, 0.2]), hatch: proxy([1.0, 1.16, 1.0], [0.1, 1, 1]), out: proxy([0.02, 1.2, -0.62], [0.16, 0.2, 0.16]) };
  const on = {}; const add = (k, obj, o) => interact.add(obj, { through: true, range: 1.7, ...o, enabled: () => !!on[k] && !(story.talking) });
  let goal = null; const aim = (f) => { goal = f; ui.objective(f(story.flags || {})); }; // a goal line that is worked out from the flags stays true when they change
  let useStep = null, unstrap = null, sleep = null;
  const say = (t, sec = 4, who = '') => ui.subtitle(who, t, sec);

  const land = outside.land = createLanding(ctx, S, scene, shell); // the real Mars behind the windows, for the landing and the start: landing/
  const cut = createCutaway(ctx, { scene, sun }); cut.seat = outside.seat; const views2 = createLandCut(ctx, S, land, { scene, sun }), ear = () => (land.on ? views2 : port.on ? port.views : cut); const port = createHome(ctx, S, { scene, sun }, shell, outside); // and the way home to Earth: reentry/
  // the camera monitor on the shelf, and leaning over to the window
  const cams = createCameras(ctx, outside.seat, S), monitor = createMonitor(ctx.mats, cams.texture, probes[0][1], applyProbe), lean = ascent.createLean(); cams.extra = { get on() { return land.belly.on || port.port.belly.on; }, name: 'KEEL', get exposure() { return (port.on ? port.port : land).belly.exposure; }, draw: (rt, c) => (port.on ? port.port : land).belly.draw(rt, c) }; monitor.object3D.position.set(-0.965, 1.250, -1.80); monitor.object3D.lookAt(-0.62, 1.40, -0.84); monitor.object3D.scale.setScalar(1.2); scene.add(monitor.object3D);
  // ------------------------------------------------------------- script machinery (everything runs on the game clock)
  let was = null, token = 0, waits = [], clock = 0, holdEnter = 0, busyGoto = false; const loops = new Map();
  const mute = (p) => { p.catch(() => {}); return p; }; // a chapter may be left while things are still running
  const wait = (sec) => { const tk = token, at = clock + sec; return mute(new Promise((res, rej) => waits.push({ tk, at, res, rej }))); };
  const until = (fn, max = 1e9) => { const tk = token, at = clock + max; return mute(new Promise((res, rej) => waits.push({ tk, fn, at, res, rej }))); };
  const alive = (tk) => { if (tk !== token) throw SKIP; };
  const cue = (id) => { try { return Promise.resolve(story.cue?.(id)); } catch { return Promise.resolve(); } };
  const sfx = (id, o) => { try { o = ear().hear(id, o); return o === null ? null : audio.play?.(id, o); } catch { return null; } }; // outside, only what a camera there would hear
  const loop = (id, vol = 1, fade = 0.6, filter = 0) => { const h = loops.get(id); if (vol <= 0) { h?.stop?.(fade); loops.delete(id); ear().tame(id); return; } if (h) { h.setVolume?.(vol, 0.2); if (filter) h.setFilter?.(filter); } else loops.set(id, sfx(id, { vol, loop: true, fade, ...(filter ? { filter } : {}) })); ear().tame(id, loops.get(id), vol); };
  const quiet = (f = 0.4) => { for (const id of [...loops.keys()]) loop(id, 0, f); };
  const tween = (sec, fn) => mute((async () => { const t0 = clock; for (;;) { const k = Math.min(1, (clock - t0) / sec); fn(k); if (k >= 1) return; await wait(0); } })());
  const go = (name, ...a) => { token++; was = a[0]; for (const w of waits) w.rej(SKIP); waits = []; useStep = unstrap = sleep = null; goal = null; Object.keys(on).forEach((k) => { on[k] = false; }); ui.hint(''); const f = scripts[name]; S.script = name; ctx.checkpoint?.({ phase: name === 'transit' ? 'day' + [3, 97, 201][a[0] || 0] : name }); f(...a).catch((e) => { if (e !== SKIP) console.error('ship ' + name, e); }); };
  const leave = (id, o) => { if (busyGoto) return; busyGoto = true; story.set?.('ship.fresh', null); /* the landing is over, whichever way one went out */ quiet(1); try { audio.ambience?.(null, 1); audio.setMuffle?.(0); } catch { /* stub */ } ctx.goto(id, o); };

  const L = { fov: 68, exposure: 1, vignette: 0.25 }; // eased towards by update()
  const seat = (yaw = 0) => { player.mode = 'seat'; player.gravity = 9.81; player.seat = { pos: [...SEAT], yaw, limitYaw: 2.0, limitPitch: 1.38 }; player.yaw = yaw; player.pitch = -0.12; };
  const freeFloat = (p, yaw, pitch = 0) => { player.mode = 'float'; player.gravity = 0; player.place([p[0], p[1] - 1.68, p[2]], yaw, pitch); player.eye = 1.68; };
  const setLever = (i, up, now) => { const o = levers[i]; if (!o) return; o.userData.to = up ? 0.45 : -0.45; if (now) o.userData.a = o.userData.to; };
  const cabin = { floats: { free: ['tape', 'radio', 'cupola', 'suit', 'photos', 'letter', 'hatch', 'mg', 'case', 'berth', 'sit'] } };
  const openCabin = () => cabin.floats.free.forEach((k) => { on[k] = true; }); 

  const board = createBoarding({ ctx, scene, S, seat, leave, sfx, ops: () => ops }); // on foot in the node, before the count
  const landed = createLanded({ ctx, scene, S, crew, sfx, sitDown: () => go('home', true), out: () => mute((async () => { if (story.flag?.('ship.fresh')) await board.dress(wait); sfx('hatch_open'); sfx('airlock_cycle', { vol: 0.4, delay: 0.5 }); await ui.fade(1, 1.3); ashore(); })()) }); // on foot in the standing ship on Mars
  const chair = createChair({ ctx, scene, S, add, sfx, seat, freeFloat, busy: () => ops.holding }); // sit down and get up in flight
  const ashore = () => { const fresh = !!story.flag?.('ship.fresh'); story.set?.('ship.fresh', null); story.set?.('ship.day', null); leave('mars', fresh ? { spawn: 'ladder', fresh: true } : { spawn: 'ladder' }); };
  // one of the five launch switches goes over
  const step = (i) => { const s = STEPS[i]; useStep = null; S.next = -1; S.ann[s.ann] = 1; setLever(i, true); sfx(i === 4 ? 'switch_6' : 'switch_2', { pos: levers[i] }); sfx('relay', { delay: 0.15, vol: 0.7 });
    if (i === 0) { tween(1.8, (k) => { S.power = k; }); tween(0.9, (k) => { S.lamps = k < 0.25 ? 0.12 : k < 0.32 ? 0.5 : k < 0.45 ? 0.18 : lerp(0.18, 0.62, (k - 0.45) / 0.55); }); }
    if (i === 1) { loop('pump', 0.8); S.rate = 1; engine.shake(0.12); } if (i === 3) { S.master = 1; sfx('alarm_caution', { vol: 0.4, loop: false }); wait(0.9).then(() => { S.master = 0; }, () => {}); } };

  // Days end when the player goes to bed, and belts open when the player opens them: never by a clock (docs/PLAN.md, free to explore).
  const buckle = () => new Promise((r, j) => { unstrap = r; until(() => false).then(r, j); });
  const bed = async (told = 14) => { let done = false; const t0 = clock; on.berth = true; sleep = () => { done = true; }; mute(until(() => done || (clock - t0 > told && player.pos.z > 2.4)).then(() => { if (!done) ui.hint('The berth is at the back, whenever you like', 8); })); await until(() => done); on.berth = false; };
  // after the start from Mars: out of the belts, and four hours later all of Mars in one window
  async function adrift() { const tk = token; ctx.checkpoint?.({ phase: 'above' }); /* from here on Continue leads back above Mars, not onto the pad */ ui.objective('Unstrap when you like. Mars is in the big window'); on.unstrap = true; await buckle(); alive(tk); on.unstrap = false; sfx('seatbelt'); await ui.fade(1, 0.9); alive(tk); go('above'); }
  const scripts = {
    // ======================================================= LAUNCH
    async launch() {
      const tk = token; reset('launch'); seat(); crew.at('seat'); story.set?.('ship.phase', 'launch'); story.set?.('home.sat', null); audio.ambience?.('ship_cabin', 2); audio.music?.('dawn', 4); loop('fan', 0.4); board.begin(); await until(board.seated);
      ui.hint('Hold Enter to skip a chapter of the flight', 7); if (outside.seat.on) lean.glance(8, player, S, true); await wait(1.5); await ops.prepare(); alive(tk); await until(board.seated); // short list, full list or Marguerite's: ship/ops.js
      ui.objective('Sit back'); S.count = true; S.t = -12; S.eyes = [player.yaw, player.pitch]; S.next = -1; if (!lean.used && outside.seat.on) ui.hint('Hold A to look out of the window', 6); tween(3, (k) => { S.lamps = lerp(0.62, 0.45, k); });
      ops.armsBack(); let last = 99; let saidT = false; await until(() => { const n = Math.ceil(-S.t); if (n !== last && n <= 10 && n > 0) { last = n; sfx('count_beep', { vol: 0.5 }); if (n === 10 && !saidT) { saidT = true; cue('t10'); } } return S.t >= -3; });
      cue('ignition'); sfx('launch_ignition'); tween(3, (k) => { S.thrust = 0.35 * k; }); loop('launch_rumble', 0.5); loop('rattle', 0.5); await until(() => S.t >= 0); sfx('count_zero');
      S.phase = 'ascent'; engine.shake(1.6); loop('launch_rumble', 1); loop('launch_crackle', 0.8); tween(1.2, (k) => { S.thrust = lerp(0.35, 1, k); }); cue('liftoff'); audio.music?.('ascent', 2); ui.objective('');
      await until(() => S.t >= ascent.AT.maxq); cue('maxq'); loop('maxq_buffet', 0.9, 2); await until(() => S.t >= ascent.AT.calm); loop('maxq_buffet', 0, 3); loop('launch_crackle', 0.25);
      await until(() => S.t >= ascent.AT.stagingCall); cue('staging'); await until(() => S.t >= ascent.AT.staging); // staging: a second of nothing, a bang, and the shove again
      S.thrust = 0; loop('launch_rumble', 0.1); sfx('stage_bang'); engine.shake(3); S.flash = 1; S.fire = 1; S.kick = 1; await wait(1.1); S.stage = 2; sfx('stage_bang_2', { vol: 0.8 }); engine.shake(1.8); S.fire = Math.max(S.fire, 0.6); await tween(0.8, (k) => { S.thrust = 0.85 * k; }); loop('launch_crackle', 0); loop('launch_rumble', 0.55);
      await until(() => S.t >= ascent.AT.handover); cue('handover'); await until(() => S.t >= ascent.AT.cutoff); sfx('engine_cutoff'); S.thrust = 0; S.kick = -1; engine.shake(0.7); quiet(0.15); audio.ambience?.(null, 0.2); audio.music?.(null, 0.5); S.phase = 'coast';
      await wait(3.5); audio.ambience?.('ship_transit', 6); tween(5, (k) => { S.lamps = lerp(0.45, 0.6, k); }); const p0 = S.pitch; mute(tween(9, (k) => { S.pitch = lerp(p0, -0.28, smooth(k, 0, 1)); })); await cue('cutoff'); alive(tk); cue('float'); ui.objective('Unstrap. Look down at the buckle.'); ui.hint('The stick between the seats turns the ship, if you like', 9);
      on.unstrap = true; await buckle(); alive(tk); await go3();
      async function go3() { sfx('seatbelt'); on.unstrap = false; ui.objective('Float back through the hatch. The big window is on the right.'); ui.hint('W A S D to drift, Space and C for up and down', 9); freeFloat([-0.3, 1.5, -0.45], 0); openCabin(); on.berth = false; audio.music?.('transit', 6); crew.release(); story.set?.('ship.day', 1); await bed(25); alive(tk); sfx('cloth'); await ui.fade(1, 1.6); go('transit', 0); }
    },
    // ======================================================= TRANSIT: three days
    async transit(i = 0) {
      const tk = token, D = [3, 97, 201][i]; reset('transit', D); ui.objective(''); story.set?.('ship.day', D); if (i === 0 || player.mode !== 'float') freeFloat([-0.15, 1.35, 3.4], -1.2, 0.0); else freeFloat([-0.1, 1.35, 5.9], i === 1 ? 0 : -0.35);
      crew.at('cabin', D); if (D === 201) land.prefetch(); audio.ambience?.('ship_transit', 3); audio.music?.('transit', 5); loop('fan', 0.35); openCabin(); on.berth = false; ui.fade(1, 0.01); await wait(0.3); ui.fade(0, 2.4);
      ui.title(`Day ${D}`, ['Earth is small enough to cover with a thumb', 'Nothing ahead, nothing behind', 'Mars has a face now'][i], 5); const night = bed(); mute(night); await wait(6); if (on.berth) aim(goals.day[D]);
      await night; alive(tk);
      sfx('cloth'); await ui.fade(1, 2.2); alive(tk); go(...(i < 2 ? ['transit', i + 1] : ['landing']));
    },
    // ======================================================= LANDING
    landing: () => play.landing(), // landing/play.js
    // ======================================================= ON MARS: as long as one likes, and as often
    async landed(from) {
      const tk = token, seated = from === 'home'; if (seated) await ui.fade(1, 0.35); alive(tk); /* the real ground goes, the photographed one comes */ reset('landed'); aim(goals.landed); if (!seated) crew.at('seat'); story.set?.('ship.phase', 'landed'); audio.ambience?.('ship_cabin', 2); if (!seated) audio.music?.('mars', 5); loop('fan', 0.3); ['tape', 'radio', 'photos', 'letter', 'suit', 'case', 'cupola'].forEach((k) => { on[k] = true; });
      if (from === 'seat') { ui.fade(1, 0.01); seat(); await wait(0.25); ui.fade(0, 1.4); landed.down(); } else if (seated) { landed.down(); ui.fade(0, 0.7); } else { ui.fade(1, 0.01); landed.enter(); await wait(0.25); ui.fade(0, 1.4); }
      await until(() => !landed.moving); alive(tk); if (from === 'seat') { cue({ who: 'Marguerite', text: 'Mind the ladder. Everything that was a wall is a floor again.' }); if (S.site === 'apron') { await wait(8); cue({ who: 'Marguerite', text: 'The hose does not reach the old apron, by the way. Somebody is sewing two together.' }); } }
    },
    // ======================================================= HOME: strapped in again; up to the red switch one can always get out (landing/play.js)
    home: (climbed = false) => play.home(climbed),
    // ======================================================= ABOVE MARS: for as long as one likes, also after closing the game
    async above() {
      const tk = token; reset('coast2', 220); story.set?.('ship.phase', 'home'); crew.at('seat'); audio.ambience?.('ship_transit', 3); loop('fan', 0.35); Object.assign(S, { g: 0, pitch: -0.1 }); outside.scene('above', 220); freeFloat([-0.3, 1.5, -0.45], 0); ui.fade(1, 0.01); await wait(0.25); ui.fade(0, 1.4); ui.title('Above Mars', 'Everybody you met is under that dust', 5); openCabin(); on.berth = false; crew.release(); aim(goals.above); await bed(25); alive(tk); sfx('cloth'); await ui.fade(1, 1.8); alive(tk); go('homeTransit');
    },
    async homeTransit() {
      const tk = token; reset('transit', 402); ui.objective(''); freeFloat([-0.15, 1.35, 3.4], -1.2); crew.at('cabin', 402); audio.ambience?.('ship_transit', 3); audio.music?.('home', 5); openCabin(); on.berth = false; ui.fade(1, 0.01); await wait(0.3); ui.fade(0, 2.4); ui.title('Day 402', 'The blue one gets bigger every morning', 5); const night = bed(); mute(night); await wait(6);
      if (on.berth) aim(goals.day[402]); await night; alive(tk); await ui.fade(1, 2); alive(tk); go('reentry');
    },
    reentry: () => port.play(), // reentry/play.js
  };
  // Enter: where each chapter leads. On Mars there is nothing to skip: only the red switch leaves it
  const skippable = () => !!skipTo[S.script] && (S.script !== 'home' || S.count || S.phase !== 'home');
  const skipTo = { launch: () => go('transit', 0), transit: () => go(...(S.day === 3 ? ['transit', 1] : S.day === 97 ? ['transit', 2] : ['landing'])), landing: () => leave('mars', { spawn: 'landing' }), home: () => go('above'), above: () => go('homeTransit'), homeTransit: () => go('reentry'), reentry: () => leave('earth', { spawn: 'return' }) };

  // ------------------------------------------------------------- put everything in the state a chapter starts from
  function reset(phase, day = 0) {
    views2.stop(); play.stop(); port.stop(); landed.stop(); chair.reset(); cut.stop(); if ((phase === 'transit' || phase === 'coast2') && land.stage) land.dispose(); lean.reset(player); couch.set(0); cams.reset(); S.met = null; S.white = 0; quiet(0.5); Object.assign(S, { phase, day, fire: 0, t: -90, count: false, thrust: 0, plasma: 0, dust: 0, kick: 0, flash: 0, roll: 0, yaw: 0, manual: false, height: 0, next: -1, master: 0, stage: 1, vel: 0, range: 0, rate: 0, ann: {}, way: null }); ui.instrument(null); engine.setFade(['transit', 'landing', 'reentry', 'landed', 'home', 'coast2'].includes(phase) ? 1 : 0); L.fov = 68; L.vignette = 0.25;
    const done = phase === 'launch' ? 0 : 5; const parked = phase === 'home' || phase === 'landed'; STEPS.forEach((s, i) => { const up = i < done && !(parked && i > 2); setLever(i, up, true); if (up) S.ann[s.ann] = 1; }); // on Mars nothing is armed until somebody arms it
    S.power = done ? 1 : 0; S.lamps = done ? 0.6 : 0.10; S.alt = 0; S.g = 1; S.pitch = 0;
    if (phase === 'launch') ascent.flight(S, 0); if (phase === 'transit') { S.g = 0; S.lamps = { 3: 0.95, 97: 0.5, 201: 0.8, 402: 0.9 }[day]; } if (phase === 'landing') { S.g = 0; S.alt = 160; S.pitch = -0.32; } if (phase === 'home' || phase === 'landed') { S.g = 0.38; S.pitch = Math.PI / 2; S.yaw = HEADING; S.day = phase === 'landed' ? 214 : day; S.el = sunNow(); S.lamps = S.el > 0.2 ? 0.6 : 0.85; } if (phase === 'reentry') { S.g = 0; S.alt = 330; S.pitch = -0.4; }
    outside.scene(phase, day); yard.set(phase, story.flag?.('ship.fresh') ? null : ctx.store.get('mars.kept', null) || { rover: [55.5, -322, Math.PI] }).catch((e) => console.warn('yard: ' + e.message)); S.cams = cams; ops.reset(phase, day); things.reset(phase, day); loose.reset(phase); mascot.reset(); showCase(); S.acc.copy(feel()); player.pos && (S.jump = true);
  }
  // a case that was left aboard lies on the table under its strap; one that was taken along is in the bag
  function showCase() { const v = (!!story.flag?.('case.aboard') && !story.flag?.('case.have')) || test === 'case'; if (caseObj) caseObj.visible = v; landed.strap(v); }
  // the hour outside: that of the Mars scene, as it was left
  function sunNow() { if (story.flag?.('ship.fresh')) return 0.295; const k = ctx.store.get('mars.kept', null); return k ? Math.max(0.10, k.el - Math.max(0, Date.now() - k.t) / 1000 * 0.0005) : 0.125; }
  // what the body feels, in ship axes (which way things fall)
  function feel() {
    const v = V(0, 0, 0); if (S.phase === 'launch') v.set(0, 0, G0); else if (S.phase === 'ascent') v.set(0, 0, S.thrust * (S.felt || 1.6) * G0); // the engines push along the hull; that is all a body feels
    else if (S.phase === 'marsUp') v.set(0, 0, S.g).multiplyScalar(G0); else if (['home', 'landed', 'down'].includes(S.phase)) v.set(0, 0, 0.38 * G0); else if (['landing', 'entry', 'reentry'].includes(S.phase)) v.set(0, -S.g * 0.96, -S.g * 0.2 * (S.plasma || 0)).multiplyScalar(G0);
    return v;
  }

  // ------------------------------------------------------------- interactions
  STEPS.forEach((s, i) => { const o = levers[i]; if (o) interact.add(o, { label: s.label, range: 1.6, pad: 0.028, through: true, enabled: () => useStep === i && ops.meant(i), onUse: () => { useStep = null; ops.used(i); } }); });
  add('unstrap', P.unstrap, { label: 'Unstrap', range: 1.4, onUse: () => { const f = unstrap; unstrap = null; f?.(); } });
  add('berth', P.berth, { label: () => (S.day === 201 ? 'Sleep until landing' : 'Sleep'), range: 1.9, onUse: () => sleep?.() });
  add('berth', P.bag, { label: () => (S.day === 201 ? 'Sleep until landing' : 'Sleep'), range: 1.0, onUse: () => sleep?.() });
  add('tape', P.tape, { label: 'Tape deck', onUse: () => story.talk?.('tape_deck') }); add('radio', P.radio, { label: 'Radio', onUse: () => { sfx('switch_5', { vol: 0.5 }); story.talk?.('radio_ship'); } });
  add('mg', { get visible() { return crew.talkable; }, isObject3D: true, updateWorldMatrix() {}, getWorldPosition: (v) => v.copy(crew.torso), children: [], geometry: undefined }, { label: 'Talk to Marguerite', onUse: () => crew.use() });
  if (caseObj) add('case', caseObj, { label: 'The case', onUse: () => story.talk?.('case') });
  add('suit', P.suit, { label: 'Pressure suit', onUse: () => say('Your suit. The left knee has been patched so often it is mostly patch.', 5) }); add('photos', P.photos, { label: 'Photographs', onUse: () => say('Fifty crews. Somebody has drawn a moustache on every captain, including you.', 5) });
  add('letter', P.letter, { label: 'Letter from home', onUse: () => ui.document({ title: 'Letter, folded many times', html: '<p>Dear Lark,</p><p>The mango tree came down in the storm. We made a table of it. There is a place at it for you, on the side by the window, and nobody is allowed to sit there.</p><p>Look up on the fourteenth. We will be looking back.</p><p>Come home.</p>' }) });
  interact.add(P.out, { label: 'Climb out of the seat', range: 1.7, through: true, enabled: () => !!on.out && player.mode === 'seat' && !S.count && !story.speaking, onUse: () => { on.out = false; go('landed', 'home'); } });
  add('hatch', P.hatch, { label: 'Airlock', onUse: () => { sfx('hull_creak', { pos: P.hatch }); say('Pressure on the other side: none at all.', 4); } });
  P.cupola.visible = false;
  const link = { levers, say, cue, sfx, loop, wait, until, outside, P, on, scene, probes, step, arm: (i) => { useStep = i; S.next = i; }, disarm: () => { useStep = null; }, busy: () => cut.on || views2.on || busyGoto, person: () => crew.body(), fan: (k) => { if (loops.has('fan')) loops.get('fan').setVolume?.(0.4 * k, 0.4); } }; link.landed = landed; ops.bind(link); things.bind(link); landed.bind(probes, caseObj); loose.bind(probes); cut.bind({ S, ops, lean, cams, outside, feel }); views2.bind({ feel }); await crew.bind(link);
  const lent = { S, ctx, couch, cue, say, sfx, loop, quiet, wait, until, tween, reset, seat, crew, leave, go, screens, reticle: () => screens.drawReticle(), guard: () => { const tk = token; return () => alive(tk); }, unstrap: () => { on.unstrap = true; return buckle(); }, dress: () => board.dress(wait), adrift,
    switches: async (ok) => { for (const i of [3, 4]) { await wait(1.2); ok(); ui.objective(i === 3 ? 'Arm the ascent engines, or climb out again' : 'Commit, or climb out again. After the red switch she goes'); S.next = i; useStep = i; await until(() => useStep === null); S.ann[STEPS[i].ann] = 1; setLever(i, true); sfx(i === 4 ? 'switch_6' : 'switch_2', { pos: levers[i] }); } on.out = false; story.set?.('ship.fresh', null); }, outside: (yes) => { on.out = yes; } }, play = createPlay({ ...lent, land, views: views2 }); port.bind({ ...lent, feel, crew, set, link });

  // ------------------------------------------------------------- frame
  const tmpS = V(0, 0, 0), look = { exposure: 1.0, auto: [-1.6, 2.1], bloom: 0.09, ao: 1, aoRadius: 0.35, vignette: 0.25, grain: 0.02, fov: 68, near: 0.03, far: 20000, shafts: null, fog: { density: 0, height: 1000, base: 0, color: [0, 0, 0], sun: [0, 0, 0] } };
  let shown = -1, stillT = 0, tapeOn = false; const offs = [story.on?.('tape', (d) => { tapeOn = d?.state === 'start'; }), story.on?.('talk', (d) => { if (d?.id === 'tape_deck') tapeOn = d.state === 'start'; }), story.on?.('flag', () => { showCase(); if (goal) { const s = goal(story.flags || {}); if (s !== ui.objText) ui.objective(s); } })];
  function update(dt, t) {
    clock += dt; const due = waits; waits = []; for (const w of due) { if (w.tk !== token) w.rej(SKIP); else if (w.fn ? w.fn() || clock >= w.at : clock >= w.at) w.res(); else waits.push(w); }
    // skip
    if (ctx.input.down('Enter') && skippable() && !busyGoto) { holdEnter += dt; const long = S.script === 'reentry' || S.script === 'landing' ? 2.2 : 1.3; if (holdEnter > 0.3) ui.prompt(long > 2 ? 'Keep holding Enter to skip the way down' : null, holdEnter / long); /* a whole landing is not lost by a thumb that lies on the key */ if (holdEnter > long) { ui.prompt(null); holdEnter = -1e9; ui.subtitle('', ''); skipTo[S.script](); } } else if (!ctx.input.down('Enter')) holdEnter = 0;
    if (S.count) S.t += dt; flight(dt); ops.update(dt, t); things.update(dt, t);
    if (S.phase === 'ascent' || S.dip) { const k = S.phase === 'ascent' && !cut.on && (cut.stays || !ctx.store.get('outside', true)) ? ascent.dip(S.t) : 0; if (k > 0 || S.dip) { engine.setFade(k); ui.dot.style.opacity = k > 0.3 ? 0 : ''; } S.dip = k; const w = k > 0 ? ascent.caption(S.t) : null; if (w && w[0] !== S.said) { S.said = w[0]; ui.subtitle('', ''); ui.title(...w, 1.6); } } // a player who stays in the cockpit: the jumps in time dip to black
    if (S.eyes && S.count && S.t >= -2) { if ((cut.stays || !ctx.store.get('outside', true)) && !cut.on && outside.seat.on && S.t < 1 && !lean.used && Math.hypot(player.yaw - S.eyes[0], player.pitch - S.eyes[1]) < 0.35) lean.glance(10, player, S, 'rest'); S.eyes = null; } // whoever stays inside and still looks at the red button sees the tower fall away, then the front windows
    if (cut.ready && S.script === 'launch' && cut.run(dt, t)) return; // the broadcast has the picture: launch/cutaway.js
    if (play.busy) { land.tick(dt, t); if (views2.run(dt, t)) return; }
    if (port.busy && port.run(dt, t)) return;
    simulate(dt, t);
  }
  function flight(dt) { // the numbers behind the windows
    if (play.busy) return play.fly(dt); if (port.busy) return port.fly(dt);
    if (S.phase === 'launch' || S.phase === 'ascent') { ascent.flight(S, clock); S.g = S.acc.length() / G0; }
    if (S.phase === 'coast' || S.phase === 'coast2') { S.roll += ((S.phase === 'coast' ? 0.42 : 0) - S.roll) * (1 - Math.exp(-dt * 0.35)); S.met = (S.met ?? 0) + dt; S.pitch += ((S.phase === 'coast' ? -0.27 : -0.10) - S.pitch) * (1 - Math.exp(-dt * 0.12)); S.g = 0; }
    if (S.phase === 'transit') S.roll = 0;
  }
  // The light a sunlit wall throws back comes from the flight deck or from the wardroom, on Mars from the wardroom or from the lamp of the node. One lamp plays them all: it dims where it is,
  // and comes up again where it is wanted, over two seconds; it is never seen to move
  const thrownAt = { is: '', k: 1 };
  function thrown(dt, o, front, cabin) {
    const mars = S.phase === 'landed' || S.phase === 'home', want = mars ? (landed.inNode ? 'hatch' : 'big') : front > cabin * (thrownAt.is === 'front' ? 0.8 : 1.25) ? 'front' : 'cabin'; // they are close together for a while when the ship turns: it does not go to and fro
    if (!thrownAt.is || dt === 0) { thrownAt.is = want; thrownAt.k = 1; } else if (thrownAt.is !== want) { thrownAt.k -= dt / 0.95; if (thrownAt.k <= 0) { thrownAt.k = 0; thrownAt.is = want; } } else thrownAt.k = Math.min(1, thrownAt.k + dt / 0.95);
    const is = thrownAt.is, k = thrownAt.k; bounce.intensity = (is === 'hatch' ? Math.max(1, o.intensity * 0.10) : is === 'big' ? o.intensity * 0.10 : o.intensity * 0.16 * (is === 'front' ? front : cabin)) * k * k * (3 - 2 * k);
    if (is === 'front') bounce.position.set(-tmpS.x * 0.8, 1.2, -0.5); else if (is === 'cabin') bounce.position.set(-0.5, 1.0, 4.5 - tmpS.z * 0.8); else if (is === 'hatch') bounce.position.set(0.15, 0.75, 0.15); else bounce.position.set(0.55, 1.15, 4.3);
  }
  function simulate(dt, t) {
    // felt acceleration, eased, with the kick of staging and touchdown
    const f = feel(); S.kick = (S.kick || 0) * Math.exp(-dt * 6); f.z -= S.kick * 22 * (S.phase === 'down' || S.phase === 'landing' ? 0 : 1); if (S.phase === 'down') f.y -= S.kick * 25; S.acc.lerp(f, S.jump ? 1 : 1 - Math.exp(-dt * 5)); if (S.jump) thrownAt.is = ''; S.jump = false; const g = S.acc.length() / G0;
    const shake = S.phase === 'ascent' ? ascent.shaking(S) : S.phase === 'marsUp' ? 0.22 * S.thrust : S.phase === 'launch' ? S.thrust * 1.1 : (S.plasma || 0) * (0.05 + 0.02 * clamp(S.g || 0, 0, 5)) * (1 + 0.35 * Math.sin(t * 1.7) * Math.sin(t * 3.1)) /* the fire hardly shakes her: a fine tremble that grows with the weight */ + (S.thrust > 0 ? 0.2 * S.thrust : 0); if (shake > 0.01 && dt > 0) engine.shake(shake);
    if (player.mode === 'seat' && player.seat) { const push = clamp(S.acc.z / G0 - (S.phase === 'launch' ? 1 : 0), -0.6, 3.2) * 0.012, drop = clamp(-S.acc.y / G0, 0, 3) * 0.006; player.seat.pos[2] = SEAT[2] + push; player.seat.pos[1] = SEAT[1] - drop - (S.squeeze || 0); const b = Math.min(1.4, shake) * 0.0035; player.seat.pos[0] = SEAT[0] + b * (Math.sin(t * 13.1) + 0.6 * Math.sin(t * 21.7 + 1)); player.seat.pos[1] += b * (Math.sin(t * 15.3 + 2) + 0.7 * Math.sin(t * 27.1)); } // the body rides the vibration, slower than the picture shakes
    if (player.mode === 'seat' && player.seat) { lean.peer(port.on ? port.peer() : S.phase === 'landing' && land.on ? clamp((S.m - 511) / 6, 0, 1) : S.phase === 'down' && land.on ? 1 - clamp((land.state.dust.age - 17) / 6, 0, 1) : 0, player, S.manual ? 1 : 0, dt); const l = lean.update(dt, ctx.input, g, !['launch', 'ascent', 'coast'].includes(S.phase), player, S); couch.eye(player.seat.pos, player); for (const i of [0, 1, 2]) player.seat.pos[i] += l.getComponent(i); }
   
    const load_ = clamp(g - 1.1, 0, 2.6); L.fov = lerp(68, 60, load_ / 2.6); L.vignette = 0.25 + load_ * 0.16; const e = dt ? 1 - Math.exp(-dt * 3) : 1, k = engine.look; k.fov += (L.fov - k.fov) * e; k.vignette += (L.vignette - k.vignette) * e; k.saturation = 1 - load_ * 0.09;
    S.fire = Math.max(0, (S.fire || 0) - dt * 0.75);
    // levers, reels, mascot
    for (const o of levers) if (o) { const u = o.userData; u.a += (u.to - u.a) * (1 - Math.exp(-dt * 26)); o.quaternion.copy(u.q0).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -u.a)); }
    if (tapeOn) for (const r of reels) if (r) r.rotateY(-dt * (r === reels[0] ? 1.9 : 2.7)); S.tape = tapeOn; mascot.update(dt, t);
    S.shake = shake; deckFar.update(engine.camera.position.z, S.script !== 'home' && (S.phase === 'transit' || S.phase === 'homeTransit' || S.phase === 'landed')); couch.update(dt); crew.update(dt, t);
    // outside and its light
    land.tick(dt, t); const o = ops.sky(outside.update(dt, t, engine.camera)); sun.color.copy(o.color); sun.intensity = o.intensity; tmpS.copy(o.dir); sun.position.copy(sun.target.position).addScaledVector(tmpS, 14); sun.visible = o.intensity > 0.01 || port.on; /* on the way home it stays in the count of lights, or every material would be built anew when the fire begins */ if (sun.visible) sun.castShadow = true;
    // on Mars neither the ship nor the sun moves: its shadows are drawn while something else does, and otherwise kept
    if (S.script === 'landed') { stillT = things.bodies().some((b) => b.busy || (b.free && b.vel.lengthSq() > 1e-4)) ? 0 : stillT + dt; sun.shadow.autoUpdate = stillT < 1.5; } else { stillT = 0; sun.shadow.autoUpdate = o.intensity > 0.01; }
    // light that bounces off whatever the sun hits: strongest when it comes in square through a window
    if (S.phase === 'transit' || S.phase === 'homeTransit') loose.sway(t);
    thrown(dt, o, Math.max(0, -tmpS.z), Math.max(0, tmpS.x) * (1 - 0.94 * (S.shade || 0))); if (S.phase === 'ascent' || S.phase === 'coast') { bounce.position.set(-tmpS.x * 0.7, 1.35, -0.9); bounce.intensity = o.intensity * 0.17 * Math.max(0, -tmpS.z, 0.75 * Math.abs(tmpS.x)); } bounce.color.copy(o.color); board.update(bounce, dt); landed.update(); yard.update(outside.plain.mesh.parent, S.script === 'landed' && landed.deck > 0 || !!landed.rung);
    engine.look.fog = o.fog || look.fog; glow.color.copy(o.glowColor); glow.intensity = o.glow; const strip = S.dark > 0.01 && (S.phase === 'transit' || S.phase === 'homeTransit'); if (strip) { glow.color.set(0xffc6e2); glow.intensity = 0.14 * S.dark * S.power; } /* with the lamps off the strip over the plants lights the wardroom */ { const f = land.on || port.on ? Math.min(1, (o.glowLow || 0) * 6) : 0; const far = f > 0.5; if (strip) glow.position.set(-0.80, 1.42, 4.50); else glow.position.set(far ? 0.2 : 0, far ? 3.2 : 1.45, far ? -3.15 : -1.9); if (f > 0) glow.intensity *= Math.abs(2 * f - 1) * (far ? 1.35 : 1); /* it goes out inside and comes up outside: a lamp that wanders through the wall throws a white spot on the post between the panes */ if (f > 0.01) { bounce.position.lerp(tmpS.set(0.1, 1.05, 0.5), f); bounce.intensity = lerp(bounce.intensity, o.glow * 0.075, f); bounce.color.lerp(o.glowColor, f); } } /* the fire of the entry shines in from above and beyond the panes: the wall of the windows and the roof stay dark, seats, arms and the edge of the desk do not; a little comes back from the room behind */ const fl = S.phase === 'ascent' || S.plasma > 0.3 ? (Math.sin(t * 37) * Math.sin(t * 23.7) > 0.72 ? 0.55 : 1) : 1; if (S.flash) S.flash = Math.max(0, S.flash - dt * 1.5);
    const pk = S.phase === 'launch' || S.phase === 'ascent' ? 0.03 : port.on ? 0.30 : S.phase === 'coast' ? 0.4 : land.on ? 0.03 : S.phase === 'landed' || S.phase === 'home' ? 0.10 : 1; if (pk !== paneK) { paneK = pk; shown = -1; } const pr = port.on ? 0.26 : 0.06; if (pr !== paneR) { paneR = pr; for (const n in byMat) if (n.startsWith('glass')) byMat[n].forEach((m) => { m.roughness = pr; }); } /* at night, with wide open eyes, the lamps stand in the panes as pale ghosts: old glass, two panes thick, draws no line sharply */ const lampK = S.lamps * S.lampK * fl * (S.flash > 0.2 && S.flash < 0.7 ? 0.25 : 1); if (Math.abs(lampK - shown) > 0.002) { shown = lampK; applyLamps(lampK); }
    // powered things
    const pw = S.power; for (const n in byMat) { if (n.startsWith('scr_')) byMat[n].forEach((m) => { const p2 = /sys|ann2/.test(n) ? Math.min(pw, S.bus2) : pw; m.emissiveIntensity = p2 > 0.05 ? 1.5 * (p2 < 1 ? p2 * (0.6 + 0.4 * Math.sin(t * 60)) : 1) : 0; }); else if (n.startsWith('led_')) { const i = +n[4]; const lit = S.test ? 5 : i ? (S.ann[STEPS[i - 1].ann] ? 5 : S.next === i - 1 ? (Math.sin(t * 6) > 0 ? 4 : 0.2) : 0) : n === 'led_off' ? 0 : 3.2; byMat[n].forEach((m) => { m.emissiveIntensity = lit * (i ? 1 : pw); if (i && !S.ann[STEPS[i - 1].ann]) m.emissive.setRGB(1, 0.5, 0.08); else if (i) m.emissive.setRGB(0.15, 1, 0.3); }); } }
    if (test) window.__asc = asc;
    if (S.phase === 'ascent' && S.t > 9 && S.t < 9.2) cams.auto(3); screens.update(dt, t); cams.update(dt, t);
  }
  // the camera monitor is optional, so it comes after everything the flight needs
  // its prompt shows for a moment when the player has moved his eyes to it, and never over another picture or beside a task
  interact.add(monitor.screen, { label: () => (lean.since < 2.5 ? `Next camera: ${cams.names[(cams.current + 1) % cams.count].toLowerCase()}` : null), range: 1.8, pad: 0.0, through: true, enabled: () => player.mode === 'seat' && !cut.on && !on.unstrap && S.power > 0.3 && outside.seat.on && !story.talking, onUse: () => { sfx('switch_2', { pos: monitor.screen, vol: 0.5 }); cams.next(); } });
  const pose = (phase, day, fn) => () => { token++; waits.forEach((w) => w.rej(SKIP)); waits = []; S.script = null; reset(phase, day); if (phase === 'transit') { player.mode = 'none'; } S.power = 1; engine.setFade(0); fn?.(); if (S.phase === 'ascent' || S.phase === 'launch') flight(0); S.acc.copy(feel()); mascot.settle(); ops.settle(40); things.settle(40); for (let i = 0; i < 3; i++) simulate(0, 40 + i); engine.look.fov = 68; screens.all(40); shown = -1; };
  const at = (fn, phase = 'landing') => ({ pos: [-0.62, 1.34, -0.84], yaw: -0.15, pitch: -0.06, setup: pose(phase, 0, () => { if (!land.stage) return console.warn('open with ?phase=landing'); land.take(phase === 'home' ? 'rise' : 'land'); S.phase = 'landing'; S.lamps = 0.5; fn(); S.phase = S.m >= 545 ? 'down' : S.phase; }) });
  const asc = (t) => pose('launch', 0, () => { S.phase = 'ascent'; S.t = t; S.stage = t > ascent.AT.staging ? 2 : 1; S.thrust = t < -2.7 ? 0 : t < 0 ? 0.35 : 1; if (t < 0) S.phase = 'launch'; S.lamps = 0.45; STEPS.forEach((s, i) => { S.ann[s.ann] = 1; setLever(i, true, true); }); });
  const views = {
    pad_dawn: { pos: [-0.62, 1.34, -0.84], yaw: -0.22, pitch: -0.1, setup: pose('launch', 0, () => { S.lamps = 0.6; S.ann = { 'MAIN BUS': 1, 'FUEL PRESS': 1 }; S.next = 2; setLever(0, 1, 1); setLever(1, 1, 1); }) },
    panel: { pos: [-0.5, 1.22, -1.25], yaw: 0.02, pitch: -0.5, fov: 50, setup: pose('launch', 0, () => { S.lamps = 0.6; S.ann = { 'MAIN BUS': 1, 'FUEL PRESS': 1 }; S.next = 2; setLever(0, 1, 1); setLever(1, 1, 1); }) },
    liftoff: { pos: [-0.62, 1.34, -0.82], yaw: 0.35, pitch: 0.06, setup: asc(1.6) },
    pad_window: { pos: [-1.12, 1.51, -1.54], yaw: 1.42, pitch: 0.02, setup: asc(-40) },
    coast: { pos: [-1.12, 1.51, -1.54], yaw: 1.7, pitch: 0.02, setup: asc(18) },
    clouds: { pos: [-0.62, 1.34, -0.82], yaw: 0.35, pitch: 0.08, setup: asc(26.6) },
    ascent: { pos: [-0.62, 1.34, -0.82], yaw: 0.4, pitch: 0.10, setup: asc(35) },
    staging: { pos: [-0.62, 1.34, -0.82], yaw: -0.1, pitch: 0.1, setup: pose('launch', 0, () => { asc(ascent.AT.staging + 0.4)(); S.fire = 0.9; S.stage = 2; S.thrust = 0; }) },
    second_stage: { pos: [-0.62, 1.34, -0.82], yaw: 0.35, pitch: 0.1, setup: asc(62) },
    dusk: { pos: [-0.62, 1.34, -0.82], yaw: 0.35, pitch: 0.1, setup: asc(44) },
    orbit: { pos: [-0.62, 1.34, -0.84], yaw: -0.25, pitch: 0.06, setup: pose('launch', 0, () => { Object.assign(S, { phase: 'coast', alt: 200, pitch: -0.28, lamps: 0.45, t: 79, met: 514, stage: 2, yaw: -0.838 }); }) },
    deck_aft: { pos: [0.1, 1.55, -0.25], yaw: 0.35, pitch: -0.12, setup: pose('launch', 0, () => { Object.assign(S, { phase: 'coast', alt: 200, pitch: -0.05, lamps: 0.45, t: 79, met: 514, stage: 2, yaw: -0.838 }); }) },
    cupola_day3: { pos: [0.12, 1.36, 3.95], yaw: -1.88, pitch: -0.08, setup: pose('transit', 3) },
    wardroom: { pos: [0.25, 1.5, 6.9], yaw: 0.08, pitch: -0.08, setup: pose('transit', 3) },
    middle_day97: { pos: [-0.3, 1.45, 2.2], yaw: 3.0, pitch: -0.08, setup: pose('transit', 97) },
    mars_day201: { pos: [0.75, 1.2, 4.45], yaw: -1.62, pitch: 0.0, setup: pose('transit', 201) },
    tape: { pos: [0.05, 1.55, 2.75], yaw: -1.35, pitch: 0.05, fov: 60, setup: pose('transit', 97, () => { S.lamps = 0.7; }) },
    node_suit: { pos: [0.65, 1.45, 0.45], yaw: 1.95, pitch: -0.12, setup: pose('transit', 3) },
    berth: { pos: [-0.3, 1.5, 6.0], yaw: 2.88, pitch: -0.12, setup: pose('transit', 97, () => { S.lamps = 0.6; }) },
    home_day402: { pos: [-0.1, 1.35, 4.2], yaw: -1.5, pitch: 0.02, setup: pose('transit', 402) },
    home_pad: at(() => play.rise(-60), 'home'), home_liftoff: at(() => { S.thrust = 0.85; play.rise(3.2); }, 'home'), home_climb: at(() => { S.thrust = 0.85; play.rise(12); }, 'home'),
    ...port.stills((fn) => pose('reentry', 0, fn)), // the way home by its clock: reentry/index.js
    // the landing by its mission clock; all of them need ?phase=landing, which loads the ground
    mars_orbit: at(() => play.orbit(0)), glow: at(() => play.pose(72)), plasma: at(() => play.pose(112)), jerk: at(() => play.pose(453)), swing: at(() => play.pose(460)), shield_off: at(() => play.pose(466)), lines: at(() => play.pose(489)), burn: at(() => play.pose(497)), m600: at(() => play.pose(504.8)), descent: at(() => play.pose(510)), m120: at(() => play.pose(515)), m60: at(() => play.pose(521.2)), m20: at(() => play.pose(532.4)), dust: at(() => play.pose(540.8)), down3: at(() => play.pose(548)), down12: at(() => play.pose(557)), down40: at(() => play.pose(585)),
    above_mars: { pos: [0.72, 1.3, 4.35], yaw: -1.62, pitch: -0.12, setup: pose('home', 0, () => { Object.assign(S, { phase: 'coast2', g: 0, yaw: 0, roll: 0, pitch: -0.1, day: 220 }); outside.scene('above', 220); player.mode = 'none'; }) },
  };
  progress(0.95);
  return {
    id: 'ship', play, land, views2, port, couch, scene, look, sun, landed, chair, outside, goal: () => (goal ? goal(story.flags || {}) : ui.objText || ''), gravity: 9.81, views, state: S, ops, things, crew, go, spawns: { default: { pos: [SEAT[0], SEAT[1] - 1.68, SEAT[2]], yaw: 0 } },
    cut, cameras: cams, async enter(from, o = {}) { board.asked = !!o.board; const ph = o.phase || new URLSearchParams(location.search).get('phase') || 'launch'; if (ph === 'launch' && !new URLSearchParams(location.search).has('nostage')) { progress(0.95, 'The pad'); if (await cut.prepare()) outside.seat.attach(cut.film.stage); } if (ph === 'reentry') { progress(0.95, 'Port Meridian'); await port.prepare((k) => progress(0.95 + 0.05 * k, 'Port Meridian')); } if (ph === 'landing' || ph === 'home') { progress(0.95, 'Concord Field'); await land.prepare((k) => progress(0.95 + 0.05 * k, 'Concord Field')); } if (/^day(3|97|201)$/.test(ph)) go('transit', { day3: 0, day97: 1, day201: 2 }[ph]); else go(scripts[ph] ? ph : 'launch'); simulate(0, 0); },
    update, exit() { views2.stop(); play.stop(); port.stop(); cut.stop(); player.roll = 0; ui.dot.style.opacity = ''; token++; waits.forEach((w) => w.rej(SKIP)); waits = []; quiet(0.5); offs.forEach((f) => f?.()); player.speedScale = 1; ui.instrument(null); crew.dispose(); },
    dispose() { casters.dispose(); deckFar.dispose(); landed.dispose(); yard.dispose(); loose.dispose(); hull.dispose(); ops.dispose(); board.dispose(); things.dispose(); cams.dispose(); views2.dispose(); land.dispose(); port.dispose(); monitor.dispose(); outside.dispose(); cut.dispose(); set.dispose(); smT.dispose(); screens.dispose(); mascot.dispose(); artTex.dispose(); probes.forEach(([, p]) => p.dispose()); sun.shadow.map?.dispose(); },
  };
}
export default { id: 'ship', load };
