import * as THREE from 'three';
import { Engine } from './engine.js';
import { Input } from './input.js';
import { Player } from './player.js';
import { Interact } from './interact.js';
import { UI } from './ui.js';
import { clearProbes } from './shading.js';
import { initPacks } from './pack.js';
import { Guide } from './guide.js';
import { Hud } from './hud.js';
import { GameMap } from './map.js';

const P = new URLSearchParams(location.search), TEST = P.has('test');
const SCENES = { earth: () => import('../scenes/earth.js'), ship: () => import('../scenes/ship.js'), mars: () => import('../scenes/mars.js'), city: () => import('../scenes/city.js'), interiors: () => import('../scenes/interiors.js'), _t: () => import(`../scenes/${P.get('scene')}.js`) };
const $ = (s) => document.querySelector(s), canvas = $('#gl');
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('lom.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('lom.' + k, JSON.stringify(v)); } catch { /* private mode */ } } };
const engine = new Engine(canvas, P.get('quality') || store.get('quality', 'high')), input = new Input(canvas), player = new Player(engine, input), ui = new UI($('#ui'), input), interact = new Interact(engine, player, input, ui);
ui.engine = engine;
const stub = (n) => new Proxy({}, { get: (_, k) => (k === 'then' ? undefined : (...a) => { if (TEST) console.debug('stub', n, String(k), a[0]); return { stop() {}, setVolume() {}, setPos() {}, setRate() {}, update() {} }; }) });
const opt = async (path, name) => { try { return await import(path); } catch (e) { console.warn(name + ' not available: ' + e.message); return null; } };
const ctx = { THREE, engine, player, input, interact, ui, store, quality: engine.qualityName, assetURL: (p) => new URL('../../assets/' + p, import.meta.url).href, goto: gotoScene, test: TEST, isBusy: () => busy, checkpoint: (o = {}) => store.set('save', { id: curId, o }) }; // where Continue picks up: the place, and the chapter within it
let inst = null, curId = null, time = 0, busy = false, started = false, paused = false;

const guide = new Guide(ctx), hud = new Hud(ctx, guide, ui.root), map = new GameMap(ctx, guide); Object.assign(ctx, { guide, hud, map });
const load = $('#load'), bar = $('#load i'), loadTxt = $('#load span');
function progress(k, text) { bar.style.transform = `scaleX(${k})`; if (text) loadTxt.textContent = text; }

// Hands the last place's textures and geometry back to the graphics card. Cached ones upload again if they are drawn again.
function releaseGPU(scene) {
  const seen = new Set(), free = (t) => { if (t?.isTexture && !t.isRenderTargetTexture && !seen.has(t)) { seen.add(t); t.dispose(); } };
  scene?.traverse((o) => { if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); } for (const m of [].concat(o.material || [])) { if (seen.has(m)) continue; seen.add(m); for (const k in m) free(m[k]); for (const k in m.uniforms || {}) free(m.uniforms[k]?.value); } });
  ctx.mats.releaseTextures?.(); engine.renderer.renderLists.dispose();
}

async function gotoScene(id, { spawn = 'default', from = curId, fade = true, veil = false, ...rest } = {}) { // veil: the door already shut and the screen is dark. No bar, no silence, and the place opens the picture itself
  if (busy) return; busy = true;
  if (inst && fade && !veil && !TEST) await ui.fade(1, 1.2);
  const show = () => load.classList.add('on'), slowLoad = veil ? setTimeout(show, 9000) : show(); progress(0.05, 'Loading');
  ui.loose(); if (inst) { player.setController(null); inst.exit?.(); if (!veil) { ctx.audio.stopAll?.(0.6); ctx.audio.ambience?.(null, 0.6); ctx.audio.suit?.(false); ctx.audio.setMuffle?.(0); } interact.clear(); ui.instrument(null); engine.scene?.remove(engine.camera); const old = inst.scene; inst.dispose?.(); clearProbes(); releaseGPU(old); inst = null; }
  try {
    const mod = (await (SCENES[id] || SCENES._t)()).default;
    player.mode = 'none'; player.controller = null; player.heightAt = null; player.gravity = 9.81; player.inSuit = false; player.speedScale = 1; player.setColliders([]);
    inst = await mod.load(ctx, (k, t) => progress(0.05 + k * 0.9, t)); ctx.instance = inst; curId = id; window.__inst = inst; hud.enter(null); ctx.checkpoint({ spawn, ...rest });
    if (inst.gravity != null) player.gravity = inst.gravity;
    engine.setScene(inst.scene, inst.look, inst.sun || null);
    const s = (inst.spawns || {})[spawn] || Object.values(inst.spawns || {})[0]; if (s) { if (player.mode === 'none') player.mode = 'walk'; player.place(s.pos.toArray ? s.pos.toArray() : s.pos, s.yaw || 0, s.pitch || 0); }
    await inst.enter?.(from, { spawn, ...rest });
    progress(0.97); if (!TEST) await engine.warm(); progress(1); store.set('scene', id);
    if (!TEST) { engine.render(0.016, time); await new Promise((r) => setTimeout(r, 60)); }
  } catch (e) { show(); console.error('scene ' + id + ' failed', e); loadTxt.textContent = 'This place failed to load. Reload the page to try again.'; busy = false; throw e; }
  guide.enter(id); hud.enter(id); ctx.markStrip?.(); map.prepare(id); clearTimeout(slowLoad); load.classList.remove('on'); busy = false; if (!TEST && !veil) ui.fade(0, 1.6);
}

const KEYS = { walk: 'W A S D to walk, Shift or W twice to run, E to use or talk, F for the lamp', float: 'W A S D to drift, Space and C for up and down, E to use', seat: 'Look with the mouse, E to use. Hold Enter to skip a chapter of the flight' };
let audioLib, story, acc = 0, frames = 0, slow = 0, good = 0;
function tick(dt) {
  time += dt; ctx.time = time;
  if (input.pressed('KeyF')) { engine.lampOn = !engine.lampOn; ctx.audio.play?.('click', { vol: 0.4 }); }
  if (input.pressed('Tab')) { ui.showObjective(); const k = player.controller?.keys || KEYS[player.mode] || KEYS.walk; ui.hint(k + (map.can() && !/\bM\b/.test(k) ? '. M for the map' : ''), 9); hud.ask(); }
  if (inst && !busy) { player.update(dt, time); inst.update?.(dt, time); engine.camera.updateMatrixWorld(true); guide.update(dt); hud.update(dt, time); interact.update(dt); }
  story?.update?.(dt); ctx.people?.update?.(dt); ui.update(dt); if (audioLib) { ctx.audio.listener?.(engine.camera); ctx.audio.update?.(dt); }
  input.endFrame();
}
function adapt(dt) { // keep the frame rate: scale resolution between 0.6 and 1
  acc += dt; frames++; if (acc < 1) return; const fps = frames / acc; ctx.fps = fps; $('#fps').textContent = ctx.showFps ? `${fps.toFixed(0)} fps  ${engine.W}x${engine.H}  ${engine.renderer.info.render.calls} calls  ${(engine.renderer.info.render.triangles / 1e6).toFixed(2)}M tris` : ''; acc = 0; frames = 0;
  if (P.has('fixed')) return; const old = engine.dynScale; if (fps < 50) { if (++slow > 1) { engine.dynScale = Math.max(0.6, old - 0.08); slow = 0; good = 0; } } else { slow = 0; if (engine.dynScale < old || old < 1 && ++good < 10) return; if (fps > 57 && old < 1) { good = 0; engine.dynScale = Math.min(1, old + 0.04); } } if (engine.dynScale !== old) engine.resize(innerWidth, innerHeight, devicePixelRatio);
}
let last = 0, lost = false;
function loop(now) { requestAnimationFrame(loop); const raw = Math.min(0.25, (now - last) / 1000 || 0.016); last = now; if (paused || map.open || document.hidden || lost) return; const dt = Math.min(raw, 0.05);
  if (busy) { if (ui._fade) { ui.update(dt); if (inst) engine.render(dt, time); } input.endFrame(); return; } // a change of place waits for this fade
  tick(dt); if (busy) return; adapt(raw); engine.render(dt, time); }

const menu = $('#menu');
// Works at any moment, also while one place fades into the next: the fade waits, loading carries on behind the menu.
function setPaused(p) { if (!started || map.open) return; paused = p; menu.classList.toggle('on', p); document.body.classList.toggle('playing', !p); ctx.audio.pause?.(p); if (p) { if (inst && !busy) { hud.blank(); engine.render(0, time); } input.unlock(); $('#resume').focus({ preventScroll: true }); } else { input.keys.clear(); input.endFrame(); input.lock(); } } // keys pressed in the menu do not reach the game
async function boot() {
  await initPacks();
  engine.resize(P.has('w') ? +P.get('w') : innerWidth, P.has('h') ? +P.get('h') : innerHeight, P.has('w') ? 1 : devicePixelRatio);
  addEventListener('resize', () => { if (!P.has('w')) engine.resize(innerWidth, innerHeight, devicePixelRatio); if (inst && !busy && (paused || map.open)) engine.render(0, time); });
  const [mats, people, audio, st] = await Promise.all([opt('../lib/materials.js', 'materials'), opt('../lib/people.js', 'people'), opt('../lib/audio.js', 'audio'), opt('../lib/story.js', 'story')]);
  ctx.mats = mats; await mats.initMaterials(engine); ctx.people = people || stub('people'); audioLib = audio; ctx.audio = audio ? audio.audio || audio : stub('audio'); player.audio = ctx.audio; story = st ? st.story || st : null; ctx.story = story || stub('story'); await story?.init?.(ctx);
  input.onWantLock = () => { if (started && !paused && !ui.choosing) input.lock(); };
  // The map frees the mouse, so that the wheel, dragging and Escape are the page's own. Leaving it takes the mouse again; the browser allows that because the page itself let go.
  let letGo = false; map.onOpen = () => { input.keys.clear(); if (document.pointerLockElement) { letGo = true; input.unlock(); } }; map.onClose = () => { input.keys.clear(); input.endFrame(); if (started && !TEST) input.lock(); };
  addEventListener('keydown', (e) => { if (e.code === 'KeyM' && !e.repeat && !e.metaKey && !e.ctrlKey && started && !paused && !map.open) map.show(); });
  input.onUnlock = () => { if (letGo) { letGo = false; return; } if (map.open) return; if (started && !ui.docOpen && !ui.choosing && !TEST) setPaused(true); };
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; load.classList.add('on'); loadTxt.textContent = 'The graphics card stopped answering. Reload the page to carry on.'; });
  player.crowd = () => ctx.people.all?.() || [];
  if (TEST) return test();
  document.querySelectorAll('[data-q]').forEach((b) => { b.classList.toggle('on', b.dataset.q === engine.qualityName); b.onclick = () => { engine.setQuality(b.dataset.q); store.set('quality', b.dataset.q); ctx.quality = b.dataset.q; document.querySelectorAll('[data-q]').forEach((x) => x.classList.toggle('on', x === b)); }; });
  const sens = $('#sens'); sens.value = store.get('sens', 1); const setS = () => { input.sens = 0.0021 * +sens.value; store.set('sens', +sens.value); }; sens.oninput = setS; setS();
  const start = async (id, opts) => { if (started) return setPaused(false); started = true; ctx.audio.unlock?.(); input.lock(); menu.classList.remove('on', 'first'); $('#go').hidden = $('#cont').hidden = true; $('#resume').hidden = false; document.body.classList.add('playing'); await gotoScene(id, opts); };
  $('#resume').onclick = () => setPaused(false);
  $('#go').onclick = () => { if (!started) story?.reset?.(); start(P.get('scene') || 'earth', { spawn: P.get('spawn') || 'default' }); };
  const save = store.get('save') || (store.get('scene') && { id: store.get('scene'), o: { spawn: 'default' } }), cont = $('#cont'); // older saves know only the place
  const at = save && (save.id === 'ship' ? { launch: 'the launch', day3: 'day 3', day97: 'day 97', day201: 'day 201', landing: 'the landing', landed: 'aboard, on Mars', home: 'leaving Mars', above: 'above Mars', homeTransit: 'day 402', reentry: 'the way down to Earth' }[save.o.phase] || 'the ship' : { earth: save.o.spawn === 'return' ? 'home, at Port Meridian' : 'Port Meridian', mars: 'Mars', city: 'Novy Rassvet' }[save.id]);
  cont.hidden = !at || save.id === 'earth' && save.o.spawn !== 'return' && !story?.flag?.('case.have'); cont.textContent = 'Continue from ' + at; cont.onclick = () => start(save.id, save.o);
  document.querySelectorAll('[data-goto]').forEach((b) => { b.onclick = () => { if (started) { if (busy) return; setPaused(false); ctx.goto(b.dataset.goto); } else start(b.dataset.goto); }; });
  addEventListener('keydown', (e) => { if (e.code === 'Escape' && started && !ui.docOpen) setPaused(!paused); });
  ctx.showFps = P.has('fps') || store.get('fps', false); const fpsBox = $('#showfps'); fpsBox.checked = ctx.showFps; const setFps = (v) => { ctx.showFps = fpsBox.checked = v; store.set('fps', v); if (!v) $('#fps').textContent = ''; }; fpsBox.onchange = () => setFps(fpsBox.checked); addEventListener('keydown', (e) => { if (e.code === 'KeyP' && !ui.docOpen) setFps(!ctx.showFps); });
  for (const [id, bus] of [['vol', 'master'], ['volm', 'music']]) { const r = $('#' + id), set = () => { ctx.audio.setVolume?.(bus, +r.value); store.set(id, +r.value); }; r.value = store.get(id, 1); r.oninput = set; set(); }
  const strips = [...document.querySelectorAll('[data-strip]')], markStrip = () => strips.forEach((b) => b.classList.toggle('on', b.dataset.strip === hud.effective())); strips.forEach((b) => (b.onclick = () => { hud.setMode(b.dataset.strip); markStrip(); })); markStrip(); ctx.markStrip = markStrip;
  const outside = $('#outside'); outside.checked = store.get('outside', true); outside.onchange = () => store.set('outside', outside.checked);
  $('#fs').onclick = () => { document.documentElement.requestFullscreen?.().catch(() => {}); };
  requestAnimationFrame(loop); $('#load').classList.remove('on'); menu.classList.add('on', 'first');
}
// Test harness: nothing moves unless told to. Used by tools/shot.mjs and tools/play.mjs
async function test() {
  document.body.classList.add('playing', 'test'); started = true;
  window.__g = { guide, hud, map, ctx, engine, player, input, ui, get inst() { return inst; }, get id() { return curId; }, get busy() { return busy; },
    goto: (id, o) => gotoScene(id, o),
    view(n) { const v = inst.views[n]; if (!v) throw new Error('no view ' + n); player.setController(null); player.mode = 'none'; const c = engine.camera; c.position.set(...(v.pos.toArray ? v.pos.toArray() : v.pos)); c.quaternion.setFromEuler(new THREE.Euler(v.pitch || 0, v.yaw || 0, 0, 'YXZ')); v.setup?.(); if (v.fov) engine.look.fov = v.fov; else engine.look.fov = inst.look.fov || 68; },
    step(sec, dt = 1 / 30) { for (let s = 0; s < sec - 1e-6; s += dt) tick(dt); },
    async steps(sec, dt = 1 / 30) { for (let s = 0; s < sec - 1e-6; s += dt) { tick(dt); if (busy) { while (busy) await new Promise((r) => setTimeout(r, 50)); } await Promise.resolve(); } await new Promise((r) => setTimeout(r, 0)); },
    draw() { engine.setFade(ctx.keepFade ? engine.m.final.uniforms.uFade.value : 0); engine.render(1, time); const i = engine.renderer.info.render; return { calls: i.calls, tris: i.triangles }; },
    hold(...k) { k.forEach((c) => { if (!input.keys.has(c)) input.hits.add(c); input.keys.add(c); }); }, release(...k) { k.forEach((c) => input.keys.delete(c)); }, tap(c) { input.hits.add(c); },
    look(yaw, pitch = 0) { player.yaw = yaw; player.pitch = pitch; player.quat.setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ')); player.sync?.(0); },
    prompt: () => (interact.cur ? (typeof interact.cur.label === 'function' ? interact.cur.label() : interact.cur.label) : null), use() { interact.cur?.onUse(interact.cur); }, items: () => interact.items.map((i) => ({ label: typeof i.label === 'function' ? i.label() : i.label, pos: i.object.getWorldPosition(new THREE.Vector3()).toArray().map((x) => +x.toFixed(2)), on: !i.enabled || i.enabled() })) };
  await gotoScene(P.get('scene') || 'earth', { spawn: P.get('spawn') || 'default' }); window.__ready = true;
}
boot().catch((e) => { console.error(e); loadTxt.textContent = 'The game could not start: ' + e.message; window.__fail = String(e.stack || e); });
