// The four rooms of Novy Rassvet: bar ПРИЧАЛ, Anton's workshop, the rented flat, Vera's archive.
// loadInteriors(ctx, scene) puts them into the city at the city plan's coordinates; the default export shows them alone.
// Sets come from tools/bl/int_*.py. Each room = one GLB, one lightmap, one art atlas, one reflection probe, one json with lamps and bounds.
import { barBenches, reedGlass } from './interiors_seats.js';
import { wear } from '../lib/people/wardrobe.js';
import * as THREE from 'three';
import { loadSet } from '../core/set.js';
import { applyProbe } from '../core/shading.js';
import { ROOM_USES } from './interiors_uses.js';
import { calm } from './calm.js';
import { contactMap, useContact } from '../lib/contact.js';
import { roomThings, lampGlass } from './room_props.js';
import { mergeTints, decalMesh, canSee, peep, clearGlass, noSun, ownStone, netCurtain, shelves } from './interiors_dress.js';

export const FILES = { bar: 'int_bar', shop: 'int_shop', flat: 'int_flat', arch: 'int_arch' };
const FLOORS = { bar: 'wood', shop: 'concrete', flat: 'wood', arch: 'terrazzo' };
const LEVELS = { bar: [0], shop: [0], flat: [0], arch: [0] };     // only where a floor meets every wall: landings and galleries drew a dirty line across walls that stand free there
const STAND = { bar: 0, shop: 0, flat: 6.4, arch: 0 };            // the floor whose furniture gets its fine shade, see contact.js
const SHOW = { bar: 34, shop: 38, flat: 30, arch: 48 };
const POOL = 4;                       // real-time highlights near the player; the diffuse part is in the lightmap
// The bake holds the broad shade under and behind things; the screen-space shadow only adds the last few centimetres of contact. No sharpening: it draws a light line round everything.
const ROOM = { sharp: 0.2, ao: 0.6, aoRadius: 0.2, saturation: 0.92, contrast: 1.08, bloom: 0.055, shafts: null, tint: [0.99, 1, 1.015] };
const GRADE = { bar: { ...ROOM, bloom: 0.07, tint: [0.90, 1, 1.22] /* everything is lit by 2700 K bulbs: the eye and any camera take half of that back */ }, flat: { ...ROOM, tint: [0.98, 1, 1.03] }, arch: ROOM, shop: ROOM };
const texLoader = new THREE.TextureLoader(), v = new THREE.Vector3();

// a printed paper forty years old: the pattern is smaller and much fainter than the ink it was drawn with
function soft(t) { const go = () => { const i = t.image, c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); const d = document.createElement('canvas'); d.width = d.height = 1; const h = d.getContext('2d'); h.drawImage(i, 0, 0, 1, 1); g.globalAlpha = .52; g.drawImage(d, 0, 0, c.width, c.height); t.image = c; t.needsUpdate = true; }; const k = setInterval(() => { if (t.image?.width) { clearInterval(k); go(); } }, 15); }
function artTexture(ctx, cache, file, tile) {
  const key = file + tile; if (cache[key]) return cache[key];
  const t = texLoader.load(ctx.assetURL(`sets/${file}.webp`), undefined, undefined, () => console.error('art missing', file));
  t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 8;
  if (file === 'int_wallp') soft(t);
  if (tile) { if (file === 'int_wallp') tile *= .68; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / tile, 1 / tile); }
  return (cache[key] = t);
}

// LOOK: a room seen from another room, or through its window from the far side of the street, leaves out what would be a speck (by `layers`; `visible` belongs to the game)
const S1 = new THREE.Sphere(), AT = new THREE.Vector3(1e6, 0, 0), B1 = new THREE.Box3(), P1 = new THREE.Vector3(); let was;
function lessFar(rooms, eye, here) {
  let seen = here || '-'; for (const r of rooms) if (r.group.visible) seen += r.id; const moved = seen !== was || AT.distanceToSquared(eye) > .0004; if (moved) { AT.copy(eye); was = seen; }
  for (const r of rooms) { if (!r.group.visible) continue; if (!r.bits) { r.bits = []; r.set.root.traverse((o) => { if (o.isMesh && !o.isSkinnedMesh && o.geometry.attributes.position) { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); r.bits.push([o, o.layers.mask, new THREE.Box3().setFromObject(o)]); } }); }
    for (const p of r.people) { const c = p.root.getWorldPosition(P1); B1.min.set(c.x - .9, c.y - .1, c.z - .9); B1.max.set(c.x + .9, c.y + 2, c.z + .9); const m = peep(r.id, eye, here, B1) ? 1 : 0; if (p.peep !== m) { p.peep = m; p.root.traverse((o) => { if (o.isMesh) o.layers.mask = m; }); } } // people walk about: looked at in every picture
    if (!moved) continue; const min = r.id === here ? 0 : (here ? .017 : .0145) * Math.min(1, r.box.distanceToPoint(eye) / 3); for (const [o, mask, box] of r.bits) { let big = peep(r.id, eye, here, box); if (big && min) { S1.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld); big = S1.radius > min * S1.center.distanceTo(eye); } o.layers.mask = big ? mask : 0; } }
}

async function loadRoom(ctx, id, art) {
  const file = FILES[id], url = ctx.assetURL(`sets/${file}.glb`);
  const [meta, set] = await Promise.all([fetch(ctx.assetURL(`sets/${file}.json`)).then((r) => r.json()), loadSet(url, ctx)]);
  const waits = [];
  set.root.traverse((o) => { // pictures: material names carry ~art=<file>[,tile=<metres>]
    if (!o.isMesh) return; const n = o.material.name, m = /art=(\w+)/.exec(n); if (!m) return;
    const t = artTexture(ctx, art, m[1], +(/tile=([\d.]+)/.exec(n)?.[1] || 0));
    if (n.startsWith('emissive')) { o.material.emissiveMap = t; o.material.color.setScalar(0.02); } else o.material.map = t;
    o.material.needsUpdate = true; waits.push(t);
  });
  set.root.traverse((o) => { if (!o.isMesh) return; const n = o.material.name, m = /own=(\w+)/.exec(n);
    if (m) ownStone(o.material, artTexture(ctx, art, m[1], 0), n); else if (/net=1/.test(n)) o.material = netCurtain(n); });
  await Promise.all(waits.map((t) => new Promise((r) => { let k = 0; const i = setInterval(() => { if (t.image || ++k > 400) { clearInterval(i); r(); } }, 25); })));
  roomThings(id, set.root); lampGlass(set.root, /^emissive@(E89A48|E8A050|F0B060|F0C078|E0A050|FFDCA8~e=1)/, { gain: 1.15, at: .28, reach: .36, low: .34, rim: .6 }); lampGlass(set.root, /^emissive@(FFE2B4|FFE8C8|FFE0B0~e=6|FFE2B0)/, { gain: .62, at: .3, reach: .6, low: .5, rim: .4 });   // LOOK: coats, lamp guards, shades with the lamp inside
  mergeTints(set); if (id === 'arch') shelves(set.root); if (id === 'bar') barBenches(set.root); calm(set.root, { floors: LEVELS[id], by: id === 'bar' ? { leather: [.34, .12, .42, .4, 0, .5] } : {} });
  noSun(set.root); if (id === 'bar') { clearGlass(set.root); reedGlass(set.root); }
  const [a, b] = meta.box, box = new THREE.Box3(new THREE.Vector3(...a), new THREE.Vector3(...b)), group = new THREE.Group(); group.name = 'int_' + id; group.add(set.root); if (meta.decals?.length) group.add(decalMesh(meta.decals.filter((d) => d[0] !== 'blob' && d[0] !== 'edge' && !((id === 'arch' || id === 'flat') && d[0] === 'leak') /* water does not start in the middle of a dry wall */).map((d) => (id === 'shop' && /oil|soot/.test(d[0]) && d[2] >= 1.5 ? [...d.slice(0, 5), d[5] * .32, ...d.slice(6)] : d))))  /* painted shadows: the bake has the real ones */;
  // probe: photographed from inside, alone, with a few of its own lamps lighting the small unbaked things
  const tmp = new THREE.Scene(); tmp.add(group); group.updateMatrixWorld(true);
  const contact = contactMap(ctx.engine, tmp, { roots: [set.root], y: STAND[id], min: [a[0], a[2]], max: [b[0], b[2]], res: id === 'arch' ? 0.018 : 0.012 }); useContact(set.root, contact, { own: true });
  const helpers = meta.lights.slice(0, POOL).map((l) => { const p = new THREE.PointLight(new THREE.Color(...l.c), l.i, 9, 2); p.position.set(...l.p); tmp.add(p); return p; });
  const probe = await ctx.engine.captureProbe(tmp, { pos: meta.probe, min: a, max: b, size: 256 }); helpers.forEach((h) => tmp.remove(h));
  applyProbe(set.root, probe); tmp.remove(group);
  set.root.traverse((o) => { if (o.isMesh && /^terrazzo.*own=/.test(o.material.name)) o.material.envMapIntensity = 1.0; else if (o.isMesh && /^marble_red.*own=/.test(o.material.name)) o.material.envMapIntensity = 1.0; }); // waxed for fifty years: a soft sheen; more than this mirrored the lamp trays as white boxes
  const mats = new Map(); set.root.traverse((o) => { if (o.isMesh) { const m = o.material; if (!mats.has(m)) mats.set(m, { lm: m.lightMapIntensity, env: m.envMapIntensity, em: m.emissiveIntensity, c: m.userData.net && m.color.clone() }); } });
  const M = (n) => set.markers[n];
  // movable parts: hang them on their pivot so that rotation works whatever the exporter did to the node
  const parts = {}; group.updateMatrixWorld(true); set.root.traverse((o) => { const n = o.userData.name || o.name; if (n && n.startsWith('DYN_') && !parts[n.slice(4)]) parts[n.slice(4)] = o; });
  for (const n in parts) { const p = M('piv_' + n), g = new THREE.Group(); if (p) g.position.copy(p.pos); group.add(g); g.updateMatrixWorld(true); g.attach(parts[n]); parts[n] = g; g.userData.home = g.position.clone(); }
  const room = { id, meta, set, group, box, probe, contact, parts, M, level: 1, target: 1, lights: meta.lights.map((l) => ({ pos: new THREE.Vector3(...l.p), color: new THREE.Color(...l.c), i: l.i, on: 1 })), people: [], updaters: [],
    setLevel(k) { room.level = k; mats.forEach((s, m) => { if (m.lightMap) m.lightMapIntensity = s.lm * k; m.envMapIntensity = (s.env ?? 1) * Math.max(k, 0.04); if (s.c) m.color.copy(s.c).multiplyScalar(Math.max(k, 0.12)); if (m.emissive && !m.userData.keepLit) m.emissiveIntensity = s.em * (k < 0.99 ? Math.max(0, (k - 0.12) / 0.88) : 1); }); } };
  return room;
}

export async function loadInteriors(ctx, scene, { rooms = Object.keys(FILES), progress } = {}) {
  const art = {}, out = [], jobs = []; let done = 0;
  for (const id of rooms) { // one after the other: probes share the renderer
    try { const r = await loadRoom(ctx, id, art); scene.add(r.group); out.push(r); } catch (e) { console.error(`interior ${id}: ${e.stack || e}`); }
    progress?.(++done / rooms.length);
  }
  const by = Object.fromEntries(out.map((r) => [r.id, r])), colliders = out.flatMap((r) => r.set.colliders), handles = [];
  const pool = Array.from({ length: POOL }, () => { const l = new THREE.PointLight(0xffffff, 0, 10, 2); l.userData = { src: null, k: 0 }; scene.add(l); return l; });
  const eye = new THREE.Vector3(); let cur = null, scan = 0, sounds = [];
  const api = { ctx, scene, by, handles, art,
    spot(room, marker, opts, size) { const m = typeof marker === 'string' ? by[room].M(marker) : { pos: marker }; if (!m) { console.warn('no marker', room, marker); return null; } const o = new THREE.Object3D(); o.position.copy(m.pos); if (size) { const b = new THREE.Mesh(new THREE.BoxGeometry(...size)); b.visible = false; o.add(b); } scene.add(o); o.updateMatrixWorld(true); const h = ctx.interact.add(o, { range: 2.1, ...opts }); handles.push({ remove() { h?.remove?.(); scene.remove(o); } }); return h; },
    part(room, name, opts) { const p = by[room].parts[name]; if (!p) { console.warn('no part', room, name); return null; } const h = ctx.interact.add(p, { range: 2.1, ...opts }); if (h?.remove) handles.push(h); return p; },
    say: (who, text, s = 5) => ctx.ui.subtitle(who, text, s),
    play: (id, pos, o = {}) => { try { return ctx.audio.play?.(id, { pos: pos && (pos.isVector3 ? pos : new THREE.Vector3(...pos)), ...o }); } catch { return null; } },
    tween(room, sec, fn) { let t = 0; by[room].updaters.push((dt) => { t = Math.min(sec, t + dt); const k = t / sec; fn(k * k * (3 - 2 * k)); return t < sec; }); },
    onUpdate(room, fn) { by[room].updaters.push((dt, t) => { fn(dt, t); return true; }); } };
  for (const r of out) { try { ROOM_USES[r.id]?.(api, r); } catch (e) { console.error('uses ' + r.id, e); } }

  // people
  const cast = async (room, id, marker, o = {}) => {
    const r = by[room], m = r?.M(marker); if (!m || !ctx.people?.spawnPerson) return;
    try {
      const p = await ctx.people.spawnPerson(ctx, id, { pos: m.pos.toArray(), yaw: m.yaw, anim: o.anim || 'idle', seat: o.seat, parent: r.group, probe: r.probe }); if (!p?.root) return; if (o.wear !== undefined) wear(p, o.wear); p.home ||= { yaw: m.yaw, anim: o.anim || 'idle', seat: o.seat }; // where they go back to after a talk; who sits stays seated
      if (!p.root.parent) r.group.add(p.root); r.people.push(p); if (o.name) { r.named = { ...r.named, [id]: p }; }
      const h = ctx.interact.add(p.root, { label: o.name ? 'Talk to ' + o.name : o.label || 'Talk', range: 2.6, through: true, onUse: () => ctx.story.talk(o.name ? id : 'citizen', p) }); if (h?.remove) handles.push(h);
    } catch (e) { console.warn('person ' + id, e.message); }
  };
  if (by.bar) jobs.push(cast('bar', 'lida', 'lida', { name: 'Lida' }), cast('bar', 'whitlock', 'whitlock', { name: 'Whitlock', anim: 'sit_table', seat: 0.47 }), cast('bar', 'citizen_02', 'ex2', { wear: 2, anim: 'sit_table', seat: 0.45 }), cast('bar', 'citizen_05', 'ex6', { wear: 2, anim: 'sit_table', seat: 0.45 }), cast('bar', 'citizen_08', 'ex7', { wear: 2, anim: 'sit_table', seat: 0.45 }), cast('bar', 'citizen_01', 'ex8', { wear: 2, anim: 'sit_table', seat: 0.45 }), cast('bar', 'citizen_07', 'ex9', { wear: 2, anim: 'think' }), cast('bar', 'citizen_03', 'ex3', { wear: 3, anim: 'sit_table', seat: 0.47 }), cast('bar', 'citizen_04', 'ex4', { wear: 1, anim: 'sit', seat: 0.45 }), cast('bar', 'citizen_06', 'ex5', { wear: 3, anim: 'lean' }));
  if (by.shop) jobs.push(cast('shop', 'anton', 'anton', { name: 'Anton', anim: 'work_table' }));
  if (by.arch) jobs.push(cast('arch', 'vera', 'vera', { name: 'Vera' }));
  await Promise.all(jobs);

  const inside = (p, pad = 0) => out.find((r) => p.x > r.box.min.x - pad && p.x < r.box.max.x + pad && p.z > r.box.min.z - pad && p.z < r.box.max.z + pad && p.y > r.box.min.y - 0.5 && p.y < r.box.max.y + 0.5) || null;
  const views = {}; for (const r of out) for (const k in r.meta.views || {}) { const c = r.meta.views[k]; views[k] = { pos: c.pos, yaw: c.yaw, pitch: c.pitch, fov: c.fov, setup: () => { api.settle(); } }; }
  const beds = {}; // the archive's hush is the city's own bed (city.js)
  api.settle = () => { scan = 0; for (let i = 0; i < 12; i++) update(0.1, 0); for (const r of out) { const c = scene.getObjectByName('card_' + r.id); if (c) c.visible = !r.group.visible; } }; // the city's stand-in cards must not survive a jump into the room
  // the city's grade is made for a hazy cave under a sun shaft; rooms get a clean, neutral one, and the city's comes back at the door
  let cityLook = null;
  function setLook(room) { const L = ctx.engine.look; if (cityLook && cityLook.L === L) Object.assign(L, cityLook.was); cityLook = null; const g = room && GRADE[room.id]; if (!g) return; const was = {}; for (const k in g) was[k] = L[k]; cityLook = { L, was }; Object.assign(L, g); }
  let here1;
  function update(dt, t) {
    eye.copy(ctx.engine.camera.position); scan -= dt; if (here1) ctx.engine.camera.updateMatrixWorld(); if (scan > 0) for (const r of out) if (r.seen && r.id !== here1) r.group.visible = !here1 || canSee(r.id, eye, here1, ctx.engine.camera); /* every picture anew: the city hides rooms by its own rules after this, and must not have to wait for the next look round to get one back */ lessFar(out, eye, here1);
    if (scan <= 0) { scan = 0.15;
      const now = inside(eye, 0.4); here1 = now?.id; if (here1) ctx.engine.camera.updateMatrixWorld(); for (const r of out) { r.seen = r.box.distanceToPoint(eye) < SHOW[r.id] && canSee(r.id, eye, here1); r.group.visible = r.seen && (!here1 || canSee(r.id, eye, here1, ctx.engine.camera)); }
      if (now !== cur) { setLook(now); cur = now; sounds.forEach((s) => s?.stop?.(1.5)); sounds = []; if (cur && beds[cur.id]) sounds.push(api.play(beds[cur.id], null, { loop: true, vol: 0.8 })); if (cur) cur.enter?.(); }
      const near = cur || out.reduce((a, r) => { const d = r.box.distanceToPoint(eye); return d < 7 && (!a || d < a.d) ? { r, d } : a; }, null)?.r;
      const want = near ? near.lights.map((l) => ({ l, d: l.pos.distanceToSquared(eye) / Math.sqrt(l.i + 0.05), r: near })).sort((a, b) => a.d - b.d).slice(0, POOL) : [];
      for (const p of pool) { const w = want.findIndex((x) => x.l === p.userData.src); if (w >= 0) { p.userData.keep = true; want.splice(w, 1); } else p.userData.keep = false; }
      for (const p of pool) if (!p.userData.keep && p.userData.k < 0.02 && want.length) { const w = want.shift(); p.userData.src = w.l; p.userData.room = w.r; p.userData.keep = true; p.position.copy(w.l.pos); p.color.copy(w.l.color); }
    }
    for (const p of pool) { const u = p.userData; u.k += ((u.keep ? 1 : 0) - u.k) * Math.min(1, dt * 7); if (!u.keep && u.k < 0.02) u.k = 0; p.intensity = u.src ? u.src.i * u.k * u.src.on * (u.room?.level ?? 1) : 0; }
    for (const r of out) if (r.group.visible) { if (Math.abs(r.level - r.target) > 0.004) r.setLevel(r.level + (r.target - r.level) * Math.min(1, dt * 9)); r.updaters = r.updaters.filter((f) => f(dt, t)); }
  }
  return { colliders, views, update, rooms: by, inside, surfaceAt: (pos) => { const r = inside(pos, 0.2); return r ? r.surface?.(pos) || FLOORS[r.id] : null; }, api,
    dispose() { handles.forEach((h) => h.remove?.()); sounds.forEach((s) => s?.stop?.(0.2)); out.forEach((r) => { r.people.forEach((p) => p.dispose?.()); scene.remove(r.group); r.set.dispose(); r.probe.dispose(); r.contact.dispose(); }); pool.forEach((l) => scene.remove(l)); Object.values(art).forEach((t) => t.dispose()); } };
}

// Stand-alone scene for testing and judging
export default {
  id: 'interiors',
  async load(ctx, progress) {
    const scene = new THREE.Scene(); scene.background = new THREE.Color(0.055, 0.042, 0.032);
    const only = new URLSearchParams(location.search).get('rooms'), int = await loadInteriors(ctx, scene, { rooms: only ? only.split(',') : undefined, progress: (k) => progress?.(k, 'Opening doors') });
    const spawns = {}; for (const id in int.rooms) { const m = int.rooms[id].M('spawn'); if (m) spawns[id] = { pos: m.pos.toArray(), yaw: m.yaw }; } spawns.default = Object.values(spawns)[0];
    ctx.player.setColliders(int.colliders); ctx.player.gravity = 3.71; ctx.player.heightAt = () => 0; ctx.player.surface = (p) => int.surfaceAt(p) || 'concrete';
    return { scene, look: { exposure: 1, auto: [-3, 3], fov: 62, vignette: 0.28, ...ROOM }, gravity: 3.71, views: int.views, spawns, int, enter() { ctx.player.gravity = 3.71; }, update: int.update, exit() {}, dispose: int.dispose };
  },
};
