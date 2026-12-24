// MARS SURFACE: Concord Field, the road, the gate of Novy Rassvet and what lies between them.
// x east, z south, y up. Field at (0, 300), gate portal at (60, -13, -345). Parts live in ./mars/*.
import { Coupling, fuelBox } from '../lib/people/jobs.js';
import * as THREE from 'three';
import { loadSet } from '../core/set.js';
import { createLight, createDevils, createGlows, createShadowProxies } from './mars/light.js';
import { createTerrain } from './mars/terrain.js';
import { createRocks } from './mars/rocks.js';
import { createHalcyon } from './mars/halcyon.js';
import { createTracks } from './mars/tracks.js';
import { createIce } from './mars/jobs/ice.js';
import { createSurvey, PATH } from './mars/jobs/survey.js';
import { createRover } from './mars/rover.js';
import { createBay } from './mars/bay.js';
import { createUnderside } from './mars/underside.js';
import { createCliffs } from './mars/cliffs.js';
import { layPlates, dimLamps, dryStone } from './mars/memorial.js';
import { createDust } from './mars/dust.js';
import { createEdge } from './mars/edge.js';
import { createFinds } from './mars/finds.js';
import { createFarFinds, CLEAR } from './mars/farfinds.js';
import { cleared, ROLLED } from './mars/trails_ground.js';
import { createTrails } from './mars/trails.js';

let kept = null; // where the sun stood and the rover was left, while one is in the city or up in the ship

const SHIP_YAW = Math.PI + 0.62, PADS = [[0, 300, 20], [74, 334, 17], [-92, 350, 14]];
const HOT = () => new THREE.MeshBasicMaterial({ visible: false });

export default { id: 'mars', async load(ctx, progress) {
  const { player, interact, ui, engine } = ctx, scene = new THREE.Scene(); scene.name = 'mars'; const p = (k, t) => progress?.(k, t);
  const light = createLight(ctx, scene, ctx.quality); p(0.05, 'Mars'); const T = await createTerrain(ctx); p(0.4, 'Reading the ground'); scene.add(T.mesh); T.mesh.renderOrder = 80; /* the ground after everything that stands on it: what is hidden costs nothing */
  const names = ['field', 'gate', 'ship', 'twin', 'drill', 'mast', 'works'], sets = {}; (await Promise.all(names.map((n) => loadSet(ctx.assetURL(`sets/mars_${n}.glb`), ctx)))).forEach((s, i) => { sets[names[i]] = s; }); p(0.7, 'Concord Field');
  const colliders = [], put = (n, x, y, z, ry = 0) => { const s = sets[n]; s.root.position.set(x, y, z); s.root.rotation.y = ry; s.root.updateMatrixWorld(true); s.root.name = n; scene.add(s.root); colliders.push(...s.colliders.filter((c) => !/screen|glass/.test(c.material?.name || ''))); return s; };
  put('field', 0, 0, 0); put('gate', 0, 0, 0); put('works', 60, 3.2, -345); const OFF = ctx.story?.flag?.('landing.off') || [0, 0], PAD = PADS[ctx.story?.flag?.('landing.site') === 'apron' ? 2 : 0], FIELD = [PAD[0] + (+OFF[0] || 0), PAD[1] + (+OFF[1] || 0)]; /* where she really came down: scenes/landing */ put('ship', FIELD[0], 0.1, FIELD[1], SHIP_YAW); const S = T.meta.sites; for (const n of ['twin', 'drill', 'mast']) put(n, S[n][0], T.base(...S[n]), S[n][1], { twin: 0.35, drill: 0.4, mast: 2.4 }[n]);
  const dust = createDust(T); for (const [n, k] of [['field', 0.7], ['gate', 0.75], ['works', 0.7], ['twin', 1], ['drill', 0.95], ['mast', 1], ['ship', 0.35]]) dust.coat(sets[n].root, k); // LOOK: years of dust, see mars/dust.js
  // ---- lettering
  const offPlates = layPlates(ctx, sets.twin.byName.DYN_plaque), lamps = dimLamps(['twin', 'gate', 'works', 'field'].map((n) => sets[n].root), light); dryStone(sets.twin.root);
  const { makeDecal, canvas } = ctx.mats, FONT = '"Oswald","Bahnschrift","DIN Condensed","Arial Narrow",Arial,sans-serif';
  const plate = (w, h, W, H, draw, o = {}) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), makeDecal(canvas(W, H, draw), { wear: 0.3, ...o })); m.receiveShadow = true; return m; };
  const board = (big, small, arrow) => (g, W, H) => { g.fillStyle = '#ece6d6'; g.textBaseline = 'middle'; g.font = `700 ${H * 0.44}px ${FONT}`; g.textAlign = 'left'; g.fillText(big[0], H * 1.02, H * 0.37, W - H * 2.9); g.textAlign = 'right'; g.fillText(big[1], W - H * 0.2, H * 0.37); g.font = `500 ${H * 0.23}px ${FONT}`; g.textAlign = 'left'; g.fillText(small[0], H * 1.02, H * 0.77); g.textAlign = 'right'; g.fillText(small[1], W - H * 0.2, H * 0.77); g.strokeStyle = '#ece6d6'; g.lineWidth = H * 0.02; g.strokeRect(H * 0.05, H * 0.05, W - H * 0.1, H * 0.9); g.save(); g.translate(H * 0.52, H * 0.5); g.rotate(arrow); g.beginPath(); g.moveTo(0, -H * 0.32); g.lineTo(H * 0.22, -H * 0.04); g.lineTo(H * 0.08, -H * 0.04); g.lineTo(H * 0.08, H * 0.3); g.lineTo(-H * 0.08, H * 0.3); g.lineTo(-H * 0.08, -H * 0.04); g.lineTo(-H * 0.22, -H * 0.04); g.closePath(); g.fill(); g.restore(); };
  for (const [y, h, big, small, a] of [[3.75, 1.15, ['НОВЫЙ РАССВЕТ', '0.6 km'], ['NOVY RASSVET', 'USSR'], 0], [2.6, 0.95, ['HALCYON', '41 km'], ['ХАЛСИОН', 'USA'], Math.PI / 2]]) { const f = plate(6.4, h, 1536, Math.round(1536 * h / 6.4), board(big, small, a)); f.position.set(6, y, 246.054); scene.add(f); }
  { const b = plate(6.4, 1.15, 1536, 276, board(['CONCORD FIELD', '0.1 km'], ['ПОЛЕ СОГЛАСИЯ', 'SPACEPORT'], 0)); b.position.set(6, 3.75, 245.946); b.rotation.y = Math.PI; scene.add(b); }
  { const w = plate(19, 1.5, 2048, 162, (g, W, H) => { g.fillStyle = '#efe4c8'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${H * 0.82}px ${FONT}`; if ('letterSpacing' in g) g.letterSpacing = '26px'; g.fillText('НОВЫЙ РАССВЕТ', W / 2, H * 0.55); }, { rough: 0.55, wear: 0.12 }); w.position.set(60, -13 + 15.15, -343.5 + 1.475); w.scale.set(0.95, 0.66, 1); scene.add(w); }
  { const hz = plate(11.2, 0.62, 2048, 113, (g, W, H) => { g.fillStyle = '#c0922f'; g.fillRect(0, 0, W, H); g.fillStyle = '#1b1a19'; for (let x = -H; x < W; x += H * 1.5) { g.beginPath(); g.moveTo(x, H); g.lineTo(x + H, 0); g.lineTo(x + H * 1.75, 0); g.lineTo(x + H * 0.75, H); g.fill(); } }, { wear: 0.6, rough: 0.8 }); hz.position.set(60, -13 + 8.72, -343.5 - 1.78); scene.add(hz); }
  let bay = null, under = null; // the big window of the living deck, from outside
  { // name and mark of the Meridian Line on the hull
    const c = canvas(2048, 420, (g, W, H) => { g.fillStyle = '#23262b'; g.textBaseline = 'middle'; g.textAlign = 'center'; g.font = `700 ${H * 0.52}px ${FONT}`; if ('letterSpacing' in g) g.letterSpacing = '34px'; g.fillText('PERIHELION', W / 2, H * 0.36); g.font = `500 ${H * 0.16}px ${FONT}`; if ('letterSpacing' in g) g.letterSpacing = '20px'; g.fillText('MERIDIAN LINE   ·   МЕРИДИАН   ·   ML-07', W / 2, H * 0.80); }), arc = 1.75, m = new THREE.Mesh(new THREE.CylinderGeometry(3.66, 3.66, 1.56, 48, 1, true, -arc / 2, arc), makeDecal(c, { wear: 0.42, rough: 0.6 })); m.position.y = 12.03; m.rotation.y = 0; sets.ship.root.add(m);
    bay = createBay(ctx, sets.ship.root); under = await createUnderside(ctx); sets.ship.root.add(under);
    const e = canvas(512, 512, (g, W) => { g.strokeStyle = '#8E2F22'; g.fillStyle = '#8E2F22'; g.lineWidth = 26; g.beginPath(); g.arc(W / 2, W * 0.62, W * 0.36, Math.PI * 1.05, Math.PI * 1.95); g.stroke(); g.beginPath(); g.ellipse(W / 2, W * 0.62, W * 0.13, W * 0.36, 0, Math.PI, 2 * Math.PI); g.stroke(); g.fillRect(W * 0.1, W * 0.60, W * 0.8, 22); g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 - Math.PI / 2, r = i % 2 ? W * 0.035 : W * 0.115; g.lineTo(W / 2 + Math.cos(a) * r, W * 0.17 + Math.sin(a) * r); } g.fill(); }), a2 = 0.62, em = new THREE.Mesh(new THREE.CylinderGeometry(3.66, 3.66, 2.2, 16, 1, true, -a2 / 2, a2), makeDecal(e, { wear: 0.4, rough: 0.6 })); em.position.y = 8.25; em.rotation.y = -1.0; sets.ship.root.add(em); }
  // scorch on the pads: soot thrown out by many landings
  const burn = canvas(1024, 1024, (g, W) => { const R = (s) => { let x = s; return () => (x = (x * 16807) % 2147483647) / 2147483647; }, r = R(77); const gr = g.createRadialGradient(W / 2, W / 2, 0, W / 2, W / 2, W * 0.42); gr.addColorStop(0, 'rgba(20,17,16,.80)'); gr.addColorStop(0.28, 'rgba(26,22,20,.62)'); gr.addColorStop(0.62, 'rgba(34,27,23,.22)'); gr.addColorStop(1, 'rgba(34,27,23,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, W); for (let i = 0; i < 520; i++) { const a = r() * 6.2832, a0 = 0.05 + r() * 0.18, l = 0.10 + r() * r() * 0.32, w = 1 + r() * 9; g.strokeStyle = r() < 0.7 ? `rgba(18,15,14,${0.05 + r() * 0.13})` : `rgba(150,112,82,${0.03 + r() * 0.07})`; g.lineWidth = w; g.beginPath(); g.moveTo(W / 2 + Math.cos(a) * a0 * W, W / 2 + Math.sin(a) * a0 * W); g.lineTo(W / 2 + Math.cos(a) * (a0 + l) * W, W / 2 + Math.sin(a) * (a0 + l) * W); g.stroke(); } });
  const burnM = makeDecal(burn, { wear: 0.25, rough: 0.92 }); PADS.forEach(([x, z, r], i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2.0, r * 2.0), burnM); m.rotation.set(-Math.PI / 2, 0, i * 1.7); m.position.set(x, 0.112, z); m.receiveShadow = true; m.renderOrder = 1; scene.add(m);
    const mk = plate(r * 1.25, r * 1.25, 768, 768, (g, W) => { g.strokeStyle = 'rgba(222,212,190,.85)'; g.lineWidth = 16; g.beginPath(); g.arc(W / 2, W / 2, W * 0.45, 0, 7); g.stroke(); g.beginPath(); g.arc(W / 2, W / 2, W * 0.20, 0, 7); g.stroke(); for (let k = 0; k < 4; k++) { g.save(); g.translate(W / 2, W / 2); g.rotate(k * Math.PI / 2); g.fillStyle = 'rgba(222,212,190,.85)'; g.fillRect(-8, W * 0.3, 16, W * 0.15); g.restore(); } g.font = `700 90px ${FONT}`; g.textAlign = 'center'; g.fillStyle = 'rgba(222,212,190,.85)'; g.fillText(String(i + 1), W / 2, W * 0.86); }, { wear: 0.62, rough: 0.9 }); mk.rotation.x = -Math.PI / 2; mk.rotation.z = -0.4; mk.position.set(x, 0.107, z); scene.add(mk); });
  // ---- domes of Halcyon, far to the east, catching the low sun
  const halcyon = createHalcyon(T), domes = halcyon.group; scene.add(domes);
  // ---- route poles
  const road = T.meta.road, poleG = new THREE.CylinderGeometry(0.035, 0.045, 2.3, 10), capG = new THREE.BoxGeometry(0.1, 0.2, 0.1), flagP = []; let acc = 0; for (let i = 1; i < road.length - 8; i++) { const [ax, az] = road[i - 1], [bx, bz] = road[i], l = Math.hypot(bx - ax, bz - az); acc += l; if (acc > 24) { acc = 0; const dx = (bx - ax) / l, dz = (bz - az) / l; for (const s of [-1, 1]) flagP.push([bx + dz * s * 3.9, bz - dx * s * 3.9, s]); } }
  await ctx.mats.preload(['metal_painted@B7B2A6~dust=.5,wear=.6']); const poles = new THREE.InstancedMesh(poleG, ctx.mats.getMat('metal_painted@B7B2A6~dust=.5,wear=.6'), flagP.length), bands = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.047, 0.047, 0.32, 10), ctx.mats.getMat('metal_painted@B4431F~dust=.35,wear=.4'), flagP.length), caps = new THREE.InstancedMesh(capG, ctx.mats.getMat('emissive@FFB45A~e=5'), flagP.length), m4 = new THREE.Matrix4();
  flagP.forEach(([x, z], i) => { const y = T.heightAt(x, z), e = new THREE.Euler((Math.sin(i * 7.1)) * 0.05, i, Math.cos(i * 3.3) * 0.05), q = new THREE.Quaternion().setFromEuler(e), up = new THREE.Vector3(0, 1, 0).applyQuaternion(q), one = new THREE.Vector3(1, 1, 1), b = new THREE.Vector3(x, y, z); poles.setMatrixAt(i, m4.compose(b.clone().addScaledVector(up, 0.95), q, one)); bands.setMatrixAt(i, m4.compose(b.clone().addScaledVector(up, 1.72), q, one)); caps.setMatrixAt(i, m4.compose(b.clone().addScaledVector(up, 2.18), q, one)); }); for (const m of [poles, bands]) { m.castShadow = m.receiveShadow = true; } scene.add(poles, bands, caps); dust.coat(poles, 1); dust.coat(bands, 0.9);
  // ---- rocks, marks, rover
  const inPath = (x, z) => { for (let i = 0; i < PATH.length - 1; i++) { const [ax, az] = PATH[i], [bx, bz] = PATH[i + 1], px = x - S.wreck[0] - ax, pz = z - S.wreck[1] - az, dx = bx - ax, dz = bz - az, k = Math.max(0, Math.min(1, (px * dx + pz * dz) / (dx * dx + dz * dz))); if (Math.hypot(px - dx * k, pz - dz * k) < 1.7) return true; } return false; }; // the way the survey rover goes home
  const siteR = { twin: 12, wreck: 2.6, drill: 9, mast: 6 }, blocked = (x, z, c) => cleared(x, z, c) || inPath(x, z) || PADS.some(([a, b, r]) => Math.hypot(x - a, z - b) < r + 1.4) || (x > 56 && x < 92 && z > 251 && z < 273) || (x > -39 && x < -21 && z > 240 && z < 253) || Object.entries(siteR).some(([k, r]) => Math.hypot(x - S[k][0], z - S[k][1]) < r) || (x > 46 && x < 74 && z > -344 && z < -316) || Math.hypot(x - 10, z - 264) < 4 || Math.hypot(x + 21, z - 303) < 6.5 || CLEAR.some(([a, b, r]) => Math.hypot(x - a, z - b) < r);
  const cliffs = await createCliffs(ctx, T); scene.add(cliffs.group);
  const rocks = await createRocks(ctx, T, blocked, [...cliffs.fallen.filter((f) => !cleared(f[0], f[2])), ...ROLLED]); scene.add(rocks.group); const rockCol = rocks.colliders(), far = await createFarFinds(ctx, T, rocks, scene); player.setColliders([...colliders, ...rockCol, ...cliffs.colliders, ...far.colliders]); rockCol.forEach((m) => m.dispose());
  const tracks = createTracks(ctx, T, light); scene.add(tracks.group);
  const padH = (x, z) => { let h = 0; for (const [a, b, r] of PADS) { const d = Math.hypot(x - a, z - b); if (d < r) h = 0.10 - T.heightAt(x, z); else if (d < r + 0.9) h = Math.max(h, (0.10 - T.heightAt(x, z)) * (1 - (d - r) / 0.9)); } if (x > 48 && x < 72 && z < -320 && z > -347) h = Math.max(h, -12.95 - T.heightAt(x, z)); return Math.max(0, h); };
  const rover = await createRover(ctx, T, tracks, rocks, light); rover.padH = padH; scene.add(rover.root); dust.coat(rover.root, 0.7); const beams = dimLamps([rover.root], light, () => rover.lights); rover.place(10, 264, 0.18); const edge = createEdge(ctx); const finds = createFinds(ctx, T, rocks, scene); player.addDynamic(rover.hull); const proxies = createShadowProxies(scene, light); Object.values(sets).forEach((x) => proxies.add(x.root)); proxies.take(cliffs.shades); proxies.add(rover.body); for (const w of ['fl', 'fr', 'rl', 'rr']) proxies.add(rover.set.byName['DYN_w_' + w]); far.roots.forEach((x) => proxies.add(x, (o) => /DYN_skin/.test(o.name + o.parent?.name))); p(0.9, 'Tracks');
  tracks.road(road, [{ off: 0.5, w: 0.5, from: 10, to: 30 }, { off: -0.7, w: 0.7, from: 26, to: 22 }, { off: 0.1, w: 1.2, from: 60, to: 40 }]);
  // people have worked here for decades: walked lines between things
  const shipDoor = [FIELD[0] + Math.sin(SHIP_YAW) * 5.2, FIELD[1] + Math.cos(SHIP_YAW) * 5.2]; tracks.line([[-13, 283], [-6, 274], [6, 266]]); tracks.line([[-20.6, 308.5], [-23.6, 306.4], [-24.6, 300], [-20.5, 287], [-12, 278]]); tracks.line([[-30, 322], [-27.4, 306], [-28.4, 292], [-29, 276]]); tracks.line([[-12, 281], [-22, 262], [-28, 251.5]]); tracks.line([[8, 268], [-20, 268], [-30, 276]]); tracks.line([[-27, 252], [-16, 262], [-2, 272]]); tracks.line([[-8, 280], [2, 272], [7.6, 265]]);
  const site = (x, y) => [S.twin[0] + x * Math.cos(0.35) - y * Math.sin(0.35), S.twin[1] - x * Math.sin(0.35) - y * Math.cos(0.35)]; // twin.glb coordinates (y north) -> world
  { // 1971. Everything inside the rope is raked, but for one corner, where two kinds of sole start side by side
    tracks.raked((u, v) => site(u, v - 6.6), 3.7, 4.3); const south = 0.35 + Math.PI, foot = (kind, x, y, left) => { const [a, b] = site(x, y); tracks.print(kind, a, b, south + (left ? 0.06 : -0.06), left); };
    for (const [kind, x] of [[0, 0.98], [1, 1.52]]) { foot(kind, x + 0.115, -7.62, true); foot(kind, x - 0.115, -7.62, false); foot(kind, x + 0.10, -8.04 - kind * 0.03, true); foot(kind, x - 0.10, -8.42 - kind * 0.02, false); foot(kind, x + 0.10, -8.80, true); }
    // visitors come up from the road, stand, go round and leave the way they came
    tracks.line([site(4.6, -19), site(1.6, -13.2), site(0.35, -11.5)], 0.6, 0.06); tracks.line([site(0.9, -11.4), site(3.3, -10.2), site(3.3, -6.4), site(2.9, -3.6)], 0.58, 0.05); tracks.line([site(-0.4, -11.6), site(-2.9, -10.4), site(-4.6, -12.6), site(-3.6, -19)], 0.6, 0.06); }
  tracks.line([[S.drill[0] - 14, S.drill[1] + 16], [S.drill[0] - 5, S.drill[1] + 6], [S.drill[0] + 1, S.drill[1] + 3.4], [S.drill[0] + 4, S.drill[1] + 3.6]]); tracks.line([[S.mast[0] + 14, S.mast[1] + 12], [S.mast[0] + 2, S.mast[1] - 4]]);
  const devils = createDevils(T, light); scene.add(devils.mesh);

  // ---- the city from afar: beacon, tower tip, lit skylights, the domes of Halcyon
  const wk0 = [60, 3.2, -345], glows = createGlows([
    { pos: [wk0[0] + 26, wk0[1] + 42.6, wk0[2] - 46], size: 17, color: [1.0, 0.80, 0.52], mode: 2 }, { pos: [wk0[0] + 26, wk0[1] + 61.5, wk0[2] - 46], size: 8, color: [1.0, 0.16, 0.07], mode: 1 },
    ...[[-30, 9.5, 34], [4, 22, 76], [96, 18, 84], [-58, 20, 62]].map(([x, y, n], i) => ({ pos: [wk0[0] + x, wk0[1] + y, wk0[2] - n], size: 5, color: [1.0, 0.2, 0.08], mode: 1, phase: 0.23 * i + 0.3 })), ...[[14, 4.4, 26], [-14, 4.4, 24], [70, 4.4, 30]].map(([x, y, n]) => ({ pos: [wk0[0] + x, wk0[1] + y, wk0[2] - n], size: 11, color: [0.75, 0.55, 0.32] })),
    ...halcyon.lamps.slice(0, 5).map((pos, i) => ({ pos, size: 22, color: [0.55, 0.75, 1.0], mode: i % 2, phase: i * 0.31 })),
    ...flagP.map(([x, z]) => ({ pos: [x, T.heightAt(x, z) + 2.18, z], size: 0.8, color: [0.55, 0.32, 0.12] }))], light); scene.add(glows.mesh);

  // fittings too small to see from far away are not drawn from far away
  const fine = []; for (const [n, far] of [['twin', 130], ['drill', 130], ['mast', 150], ['field', 330], ['ship', 330], ['gate', 420]]) { const l = []; sets[n].root.traverse((o) => { if (o.isMesh && /^NC_/.test(o.name) && !/foil|glass|gl|lamp|lant/i.test(o.name)) l.push(o); }); const c = n === 'field' ? new THREE.Vector3(0, 0, 300) : n === 'gate' ? new THREE.Vector3(60, -13, -345) : sets[n].root.position; fine.push([c, far, l]); }
  { const l = []; rover.set.root.traverse((o) => { if (o.isMesh && (/^NC_(?!lamp|rl|fend|dish|canopy)/.test(o.name) || /^DYN_(g\d|note|dash|glass|screen|steer)/.test(o.name) || /^sp/.test(o.name))) l.push(o); }); fine.push([rover.pos, 45, l]); }
  fine.push(...finds.fine, ...far.fine);
  const eyeAt = new THREE.Vector3(), cullFine = () => { eyeAt.setFromMatrixPosition(cam.matrixWorld); for (const f of fine) { const v = f[0].distanceTo(eyeAt) < f[1]; if (v !== f[3]) { f[3] = v; for (const o of f[2]) o.visible = v; } } };

  // ---- light and look
  const flags = () => ctx.story?.flag?.bind(ctx.story) || (() => undefined);
  const look = { exposure: 2.02, auto: [-1.4, 0.35], bloom: 0.05, ao: 0.6, aoRadius: 0.9, contrast: 1.22, saturation: 1.22, vignette: 0.05, grain: 0.012, visor: 0.2, ca: 0.0003, fov: 60, near: 0.1, far: 24000, lamp: 90, fog: light.fog, shafts: { strength: 0.20, density: 0.0022, height: 60, base: -14, maxDist: 52, share: 0.5, g: 0.72 } };
  await light.setElevation(0.295, true); T.uniforms.uSunEl.value = 0.295;
  // warm glow in front of the frosted gate lamps and the bunker
  const gl = new THREE.PointLight(0xffc98a, 160, 34, 1.8); gl.position.set(60, -8, -338); scene.add(gl);

  // ---- things to use
  const at = (obj, x, y, z) => { const m = new THREE.Mesh(obj, HOT()); m.position.set(x, y, z); scene.add(m); return m; }; const say = (id) => ctx.story?.talk?.(id);
  const ladder = at(new THREE.BoxGeometry(0.9, 2.4, 0.5), FIELD[0] + Math.sin(SHIP_YAW) * 4.96, 1.3, FIELD[1] + Math.cos(SHIP_YAW) * 4.96); ladder.rotation.y = SHIP_YAW; let busy = false;
  // The question at the ladder is only a question: walk off and it is gone.
  let asking = null; const drop = () => { if (asking && ui.choosing === asking) ui._choose(-1); asking = null; };
  interact.add(ladder, { label: 'Climb to the hatch', range: 2.6, enabled: () => !asking, async onUse() {
    if (ui.choosing) return; const f = flags(), decided = f('decision'), list = [{ k: 'go', text: decided ? 'Go aboard and fly home.' : 'Go aboard and leave Mars. The city will have to do without you.' }, { k: 'look', text: 'Look round inside.' }, f('case.aboard') && { k: 'case', text: 'Fetch the case from the table.' }, { k: 'stay', text: 'Stay a while longer.' }].filter(Boolean);
    asking = list; const i = await ui.choice(list); if (asking === list) asking = null; const k = list[i]?.k; if (inst !== ctx.instance) return;
    if (k === 'go') { ctx.audio.play?.('step_metal', { vol: 0.8 }); await ctx.goto('ship', { phase: 'home' }); }
    else if (k === 'look') { ctx.audio.play?.('step_metal', { vol: 0.8 }); await ctx.goto('ship', { phase: 'landed' }); }
    else if (k === 'case') { ctx.audio.play?.('step_metal', { vol: 0.8 }); await ui.fade(1, 0.7); ctx.story?.set?.('case.have'); ui.subtitle('', 'Up eleven rungs, and down again with nine hundred grams. Here it weighs about as much as an apple.', 6); await ui.fade(0, 0.9); } } });
  interact.add(rover.hull, { label: 'Take the seat', range: 2.9, pad: 0.1, through: true, enabled: () => rover.canEnter(), onUse() { rover.enter(); } });
  const enterCity = async () => { if (busy) return; busy = true; drop(); ctx.audio.airlock?.(true); await ctx.goto('city', { spawn: 'default' }); busy = false; };
  const wicket = sets.gate.byName.DYN_wicket, wk = at(new THREE.BoxGeometry(1.4, 2.3, 0.5), 62.72, -11.8, -345.4 + 0); wk.position.z = -(343.5 + 1.9); interact.add(wk, { label: 'Open the airlock', range: 2.8, through: true, onUse: enterCity }); void wicket;
  const plq = sets.twin.byName.DYN_plaque; interact.add(plq, { label: 'Read the plaque', range: 2.6, onUse: () => say('landing_site') }); const rad = sets.mast.byName.DYN_radio; interact.add(rad, { label: 'Listen on the relay', range: 2.6, onUse: () => say('radio_mars') });
  const note = (obj, label, title, html) => interact.add(obj, { label, range: 2.8, onUse: () => ui.document({ title, html }) });
  const dc = at(new THREE.BoxGeometry(1.9, 0.5, 0.9), S.drill[0] + 3.0 * Math.cos(0.4) - 2 * -Math.sin(0.4), T.base(...S.drill) + 1, S.drill[1] - 3.0 * Math.sin(0.4) + 2 * Math.cos(0.4)); note(dc, 'Look at the cores', 'Core log, hole 17', '<p>0 to 2.1 m: dust, sand, ice cement from 1.4.<br>2.1 to 9.6 m: mudstone, fine beds, two or three to the millimetre. Something settled here very slowly, in still water.<br>9.6 m: bit stuck. Tea.</p><p><i>In pencil:</i> the frost lies longest north-east of here, thirty paces. Somebody should put a drill there.</p>');

  const ice = await createIce(ctx, { scene, T, tracks, rover, light, padH }); // the work with the drill: mars/jobs/
  const survey = await createSurvey(ctx, { scene, T, tracks, rover, padH, light, ice, at: S.wreck });

  const trails = await createTrails(ctx, { scene, T, tracks, rocks, rover, padH }); fine.push(trails.fine[0]); // the round, the crate

  // ---- views
  const V = (x, z, yaw, pitch = 0, h = 1.68, fov) => ({ pos: [x, T.heightAt(x, z) + padH(x, z) + h, z], yaw, pitch, fov });
  const face = (x, z, tx, tz) => Math.atan2(-(tx - x), -(tz - z));
  const spawnAt = [PAD[0] - 26.5, PAD[1] + 11], sy = T.heightAt(...spawnAt) + padH(...spawnAt); // a few steps away from the ship, where it, the mesa, the road and the beacon stand in one view
  const views = { landing: V(...spawnAt, face(-26.5, 311, 17, 250), 0.02), ship: V(-17, 268, face(-17, 268, 1, 298), 0.20), field: V(33, 296, face(33, 296, -14, 266), 0.03), fuel: V(48, 281, face(48, 281, 74, 260), 0.04), road: V(-44, 128, face(-44, 128, -30, -60), -0.03), plain: V(60, 170, face(60, 170, 330, -160), -0.02), butte: V(214, -20, face(214, -20, 330, -180), 0.10), dunes: V(...S.crest, face(...S.crest, S.crest[0] - 66, S.crest[1] - 100), -0.10), dunes2: V(...S.crest, face(...S.crest, -330, 395), -0.06), crater: V(-226, 62, face(-226, 62, -330, 50), -0.10), site: V(...site(2.3, -14.6), face(...site(2.3, -14.6), ...site(0.25, 0)), -0.05), shrine: V(...site(2.6, -11.5), face(...site(2.6, -11.5), ...site(-0.1, -6.2)), -0.36), city: V(26, -120, face(26, -120, 82, -390), 0.06), drill: V(S.drill[0] - 6, S.drill[1] + 10, face(S.drill[0] - 6, S.drill[1] + 10, S.drill[0], S.drill[1]), 0.03), mast: V(S.mast[0] + 9, S.mast[1] - 7, face(S.mast[0] + 9, S.mast[1] - 7, S.mast[0], S.mast[1]), 0.18), wreck: V(S.wreck[0] + 3.4, S.wreck[1] + 2.4, face(S.wreck[0] + 3.4, S.wreck[1] + 2.4, ...S.wreck), -0.18), gate: V(58.5, -285, face(58.5, -285, 60, -345), 0.09), ramp: V(57, -196, face(57, -196, 60, -300), -0.03), ground: V(-60, 150, face(-60, 150, -140, 60), -0.42), sun: V(20, 110, face(20, 110, -900, 440), 0.10),
    rover: { ...V(5.6, 259.5, face(5.6, 259.5, 10, 264.3), -0.10), setup() { rover.root.visible = true; } }, seat: { pos: [0, 0, 0], setup() { rover.look.yaw = 0; rover.look.pitch = -0.10; rover.draw(rover.last + 1); rover.seatView(); } }, sunset: { ...V(-36, 60, face(-36, 60, -900, 380), 0.03), } };
  for (const k in views) { const v = views[k], s0 = v.setup; v.setup = () => { inst.test = k === 'sunset' ? 0.112 : null; const e = inst.test ?? (k === 'sunset' ? 0.112 : 0.295); el = e; light.setElevation(e); T.uniforms.uSunEl.value = e; s0?.(); }; }

  // ---- people at work on the field: two talk over the landing at the pad's edge, one kneels at the fuel line
  let fuel = null; const folk = []; for (const [id, x, z, tx, tz, anim, o] of [['suited_01', -18.0, 295.6, -16.9, 294.6, 'talk'], ['suited_02', -16.7, 294.4, -18.0, 295.5, 'talk'], ['suited_03', 20.2, 290.6, 21.3, 291.9, 'crouch_work']]) try {
    const f = await ctx.people?.spawnPerson?.(ctx, id, { pos: [x, T.heightAt(x, z) + padH(x, z), z], yaw: face(x, z, tx, tz), anim, parent: scene, dust: 1, ground: (a, b) => T.heightAt(a, b) + padH(a, b), ...o }); if (f?.root) { folk.push(f); dust.coat(f.root, 0.62); if (id === 'suited_03') { const d = new THREE.Vector3(tx - x, 0, tz - z).normalize(), bx = x + d.x * 0.62, bz = z + d.z * 0.62, box = fuelBox(ctx.mats, new THREE.Vector3(bx, T.heightAt(bx, bz) + padH(bx, bz) - 0.02, bz), d); f.root.updateMatrixWorld(true); f.root.attach(fuel = box.group); /* seen and unseen together with whoever works at it */ dust.coat(box.group, 0.5); new Coupling(f, ctx.engine.camera, box); } } } catch (e) { console.warn('field crew: ' + e.message); }
  { const s = light.wide.shadow, f = s.updateMatrices; s.updateMatrices = function (x) { for (const p of folk) p.root.visible = false; return f.call(this, x); }; } // people only cast in the sharp cascade; they are shown again before the next frame
  let told = false; const crewTalk = () => { if (told || !(rover.flew > 1.45) || rover.driving || player.mode !== 'walk' || ui.choosing || ctx.story?.run) return; const f = folk[0]?.root.position; if (!f || Math.hypot(f.x - player.pos.x, f.z - player.pos.z) > 5) return; told = true; ui.subtitle('Field crew', 'We watched you from here. All four wheels, and sky underneath. We put down our tea.', 6); };
  let el = 0.295, elT = 0.295, gateArrival = false, settled = 0, stepN = 0, prevStep = 0, windT = 0; const cam = engine.camera;
  // Continue goes on where one stood: written down whenever she comes to rest, when one gets out, and now and then on foot
  const keep = (at, yaw) => { kept = { el: elT, t: Date.now(), rover: [rover.pos.x, rover.pos.z, rover.yaw], stand: [rover.y, rover.pitch, rover.roll], odo: { odo: rover.odo, bat: rover.bat, lights: rover.lights }, at: [...at, yaw] }; ctx.store.set('mars.kept', kept); };
  let rested = true, wasIn = false, footT = 0; const rest = (dt) => { if (busy || ctx.isBusy?.()) return; const inside = rover.driving, still = !rover.D.awake; let now = (inside && still && !rested) || (wasIn && !inside); rested = still; wasIn = inside; if (!inside && player.mode === 'walk' && player.grounded && !player.controller && (footT += dt) > 12) now = true; if (!now) return; footT = 0; const p = inside ? rover.beside() : player.pos.toArray(); if (!p) return; keep(p, inside ? rover.yaw : player.yaw); ctx.checkpoint({ spawn: 'stay' }); };
  const inst = { scene, look, edge, sun: light.sun, gravity: 3.71, views, test: null, terrain: T, rover, rocks, light, tracks, ice, survey, trails, hush: ice.hush,
    spawns: { get stay() { const a = (kept || ctx.store.get('mars.kept', null))?.at; return a ? { pos: [a[0], a[1] + 0.02, a[2]], yaw: a[3] } : this.default; }, ladder: { pos: [ladder.position.x + Math.sin(SHIP_YAW) * 1.6, 0.1, ladder.position.z + Math.cos(SHIP_YAW) * 1.6], yaw: SHIP_YAW + Math.PI }, default: { pos: [spawnAt[0], sy, spawnAt[1]], yaw: views.landing.yaw }, landing: { pos: [spawnAt[0], sy, spawnAt[1]], yaw: views.landing.yaw }, gate: { pos: [61.2, -12.9, -338.5], yaw: Math.PI, pitch: 0.04 }, site: { pos: [S.twin[0] + 7, T.heightAt(S.twin[0] + 7, S.twin[1] + 13), S.twin[1] + 13], yaw: views.site.yaw }, rover: { pos: [7, 0, 264], yaw: -1.4 } },
    async enter(from, o = {}) {
      player.inSuit = true; player.gravity = 3.71; player.heightAt = (x, z) => T.heightAt(x, z); player.surface = (q) => (padH(q.x, q.z) > 0.02 ? 'concrete' : T.mask.rock(q.x, q.z) > 0.6 ? 'rock' : T.mask.gravel(q.x, q.z) > 0.55 ? 'gravel' : 'sand'); ctx.audio.setMuffle?.(1); ctx.audio.suit?.(true); ctx.audio.ambience?.('mars_outside', 2); ctx.audio.music?.('mars', 6); engine.lampOn = false;
      ice.enter(); survey.enter(); trails.enter(); gateArrival = o.spawn === 'gate'; const back = gateArrival || o.spawn === 'stay' || (o.spawn === 'ladder' && !o.fresh); /* fresh: down the ladder for the first time after a landing */ if (!back) { kept = null; ctx.store.set('mars.kept', null); } else if (!kept) { kept = ctx.store.get('mars.kept', null); if (kept) kept.t = Date.now(); }
      if (back) { // out again: the sun went on, about twice as fast as indoors feels, and the rover is where you left it
        const n = kept; el = elT = n ? Math.max(0.10, n.el - (Date.now() - n.t) / 1000 * 0.0005) : 0.125; rover.place(...(n ? n.rover : [55.5, -322, Math.PI])); if (n) Object.assign(rover, n.odo); await light.setElevation(el, true); T.uniforms.uSunEl.value = el; } else ui.title('CONCORD FIELD', 'Mars. Late afternoon.', 6);
      if (!back && !ctx.test) ui.hint('The rover is by the road. The poles run north to the city. The rest is yours to walk.');
    },
    update(dt, t) {
      // the sun goes down while you are out here: about a quarter of an hour from late afternoon to the blue sunset, then it waits
      elT = Math.max(gateArrival ? 0.10 : 0.108, elT - dt * 0.00026); const want = inst.test ?? elT; if (Math.abs(want - el) > 0.0015) { el = want; light.setElevation(el); T.uniforms.uSunEl.value = el; }
      if (!rover.driving) rover.idle(dt); rover.update(t); tracks.update(dt, t); devils.update(t); far.update(t, player.pos);
      if (player.mode === 'walk' && player.grounded && !player.controller) { const hs = Math.hypot(player.vel.x, player.vel.z), n = Math.floor(player.bob / Math.PI); if (n !== prevStep && hs > 0.3) { prevStep = n; stepN++; const L = stepN % 2 === 0, s = L ? -0.11 : 0.11, x = player.pos.x + Math.cos(player.yaw) * s, z = player.pos.z - Math.sin(player.yaw) * s, dir = Math.atan2(-player.vel.x, -player.vel.z); if (padH(x, z) < 0.02 && Math.abs(player.pos.y - T.heightAt(x, z)) < 0.05) { tracks.foot(x, z, dir, L); if (T.mask.rock(x, z) < 0.7) for (let i = 0; i < (hs > 3 ? 3 : 1); i++) tracks.puff(x, player.pos.y + 0.05, z, player.vel.x * 0.35 + (Math.random() - 0.5) * 0.5, 0.25 + Math.random() * 0.4, player.vel.z * 0.35 + (Math.random() - 0.5) * 0.5, 0.35 + hs * 0.08, 0.9 + hs * 0.15, 1); } } }
      edge.update(dt); if (asking && ui.choosing === asking && Math.hypot(player.pos.x - ladder.position.x, player.pos.z - ladder.position.z) > 4) drop();
      ice.update(dt, t); survey.update(dt, t); trails.update(dt, t); rest(dt); crewTalk(dt); windT += dt; if (settled < 3) settled++;
    },
    exit() { trails.exit(); survey.exit(); ice.exit(); keep(player.pos.toArray(), player.yaw); ctx.audio.setMuffle?.(0); ctx.audio.suit?.(false); ctx.audio.stopAll?.(1); player.heightAt = null; player.inSuit = false; ui.instrument(null); },
    dispose() { offPlates(); lamps.dispose(); beams.dispose(); bay.dispose(); if (fuel) scene.attach(fuel); folk.forEach((f) => f.dispose?.()); light.dispose(); T.dispose(); rocks.dispose(); cliffs.dispose(); dust.dispose(); far.dispose(); tracks.dispose(); rover.dispose(); trails.dispose(); survey.dispose(); ice.dispose(); Object.values(sets).forEach((s) => s.dispose()); scene.traverse((o) => { if (o.isMesh && o.geometry) o.geometry.dispose(); }); } };
  // everything that depends on the final camera is brought up to date right before the frame is drawn
  T.mesh.onBeforeRender = () => {}; const ob = scene.onBeforeRender; void ob;
  scene.onBeforeRender = () => proxies.hide();
  const mw = scene.updateMatrixWorld; scene.updateMatrixWorld = function (f) { cam.updateWorldMatrix(true, false); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); T.update(cam, ctx.time || 0); rocks.update(cam); cliffs.cull(cam); cullFine(); for (const f of folk) f.root.visible = f.root.position.distanceTo(eyeAt) < 48; under.visible = eyeAt.distanceToSquared(under.parent.position) < 1600; light.update(cam); glows.update(); lamps.update(); beams.update(); tracks.update(0, ctx.time || 0); mw.call(this, f); };
  scene.onAfterRender = () => tracks.afterRender();
  // every picture goes to the graphics chip now. Some of them would otherwise go the moment something far away comes into sight, in the middle of a drive
  { const all = new Set(), mats = new Set(); scene.traverse((o) => { for (const m of [].concat(o.material || [])) mats.add(m); }); await Promise.race([Promise.all([...mats].map((m) => m.userData?.ready)), new Promise((r) => setTimeout(r, 8000))]); const take = (t) => { if (t?.isTexture && !t.isRenderTargetTexture && !t.isCubeTexture && t.version > 0 && t.image && t.image.complete !== false) all.add(t); };
    for (const m of mats) { for (const k in m) take(m[k]); for (const k in m.uniforms || {}) take(m.uniforms[k]?.value); for (const k in m.userData?.lom || {}) take(m.userData.lom[k]?.value); } for (const t of all) engine.renderer.initTexture(t); inst.sent = all.size; }
  p(1); return inst;
} };
