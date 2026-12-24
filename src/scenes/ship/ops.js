// Hands on the ship: the switches, knobs, levers and gauges of the cockpit as things that move, the launch list in its three ways, and the small thrusters.
// createOps() runs while the ship loads (it takes the moving parts out of the merged meshes); bind() gives it the running game; reset() starts a chapter; update() runs every frame.
// Nothing here ever holds the flight up: the five launch switches work in every way of launching, and everything else is an offer.
import * as THREE from 'three';
import { basePatch } from '../../core/shading.js';
import { createCarver, F, toggle, knob, key, needle, guard, bl } from './parts.js';
import { createPictures } from './picture.js';
import { createRadio } from './radio.js';
import * as T from '../../lib/story/control.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, DEG = Math.PI / 180, XA = V(1, 0, 0), YA = V(0, 1, 0), ZA = V(0, 0, 1);

// A small list of choices in the corner. It never takes the mouse or the keys away, and it goes by itself.
export function createCard(ctx) {
  const { ui, input } = ctx, box = document.createElement('div'); box.className = 'card'; ui.root.append(box); let cur = null, t = 0;
  const close = (i) => { const c = cur; if (!c) return; cur = null; box.classList.remove('on'); if (i >= 0) c.pick(i); else c.none?.(); };
  return {
    get open() { return !!cur; }, get id() { return cur?.id; }, get options() { return cur?.options; }, pick: close,
    show(c) { cur = c; t = c.sec || 12; box.replaceChildren(); const h = document.createElement('b'); h.textContent = c.title; box.append(h); c.options.forEach((s, i) => { const p = document.createElement('button'), k = document.createElement('kbd'); k.textContent = i + 1; p.append(k, s); p.onclick = () => close(i); box.append(p); }); box.classList.add('on'); },
    drop(id) { if (cur && (!id || cur.id === id)) { cur = null; box.classList.remove('on'); } },
    update(dt) { if (!cur) return false; if (ui.choosing) { box.classList.remove('on'); return false; } box.classList.add('on'); for (let i = 0; i < cur.options.length; i++) if (input.pressed('Digit' + (i + 1)) || input.pressed('Numpad' + (i + 1))) { close(i); return true; } if ((t -= dt) <= 0) close(-1); return !!cur; },
    dispose() { box.remove(); },
  };
}

export function createOps({ ctx, S, set, scene, screens }) {
  const { ui, audio, engine, player, interact, story } = ctx, C = createCarver(set), ctl = {}, list = T.LIST, item = Object.fromEntries(list.map((x) => [x.id, x]));
  // ------------------------------------------------------------- parts. ang: how far the thing leans or turns
  const at = (m, x, y, z = 0.012) => V(x, y, z).applyMatrix4(m);
  const lever = (id, m, x, y, o = {}) => { const g = toggle(C, m, x, y, 'ops_' + id); let up = 0; g.traverse((q) => { if (q.isMesh) { const p = q.geometry.attributes.position; for (let i = 0; i < p.count; i++) if (p.getZ(i) > 0.017) up += p.getY(i); } }); const base = up >= 0 ? 22 : -22; ctl[id] = { id, g, kind: 'toggle', base, ang: base, to: -22, pos: at(m, x, y), lamp: at(m, x + 0.0135, y - 0.0125, 0.004), nrm: ZA.clone().transformDirection(m), ...o }; return ctl[id]; };
  const turn = (id, m, x, y, o = {}) => (ctl[id] = { id, g: knob(C, m, x, y, 'ops_' + id), kind: 'knob', base: 0, ang: 0, to: 0, pos: at(m, x, y), lamp: at(m, x + 0.021, y - 0.012, 0.004), nrm: ZA.clone().transformDirection(m), ...o });
  lever('inv', F.wing, -0.29, -0.135); lever('press', F.wing, 0.131, -0.135); turn('fan', F.wing, 0.275, -0.145, { always: true }); lever('light', F.wing, 0.335, -0.142, { always: true }); lever('test', F.wing, 0.369, -0.142, { always: true, spring: true });
  turn('air', F.side, 0.115, 0.15); lever('vent', F.main, 0.044, -0.142); lever('steer', F.main, 0.18, -0.142, { spring: true }); lever('call', F.main, 0.281, -0.118, { always: true, spring: true }); lever('he', F.main, 0.317, -0.164);
  const cover = guard(C, F.main, 0.078, -0.142, 'ops_cover'); lever('arms', F.main, 0.078, -0.142); ctl.arms.cover = cover;
  // the three black engine levers slide together
  const slides = [0, 1, 2].map((i) => C.cut({ zone: 'f', m: F.ped, name: 'ops_slide' + i, min: [-0.105 + i * 0.07 - 0.034, 0.345 - 0.05, -0.08], max: [-0.105 + i * 0.07 + 0.034, 0.345 + 0.05, 0.2], at: [-0.105 + i * 0.07, 0.345, 0] })), slideDir = YA.clone().transformDirection(F.ped);
  ctl.lever = { id: 'lever', kind: 'slide', ang: 0, to: 0, pos: at(F.ped, -0.035, 0.345, 0.09), lamp: at(F.ped, 0.14, 0.16, 0.004), nrm: ZA.clone().transformDirection(F.ped) };
  const digits = []; for (let j = 0; j < 5; j++) for (let i = 0; i < 4; i++) digits.push({ i, j });
  const keys = digits.filter(({ i, j }) => j && j < 4 && i < 3).map(({ i, j }) => key(C, F.ped, -0.08 + (i - 1.5) * 0.021, (2 - j) * 0.021, 0.017, 0.017, 'ops_num' + i + j)); ctl.prog = { id: 'prog', kind: 'keys', ang: 0, to: 0, pos: at(F.ped, -0.08, 0), lamp: at(F.ped, -0.022, -0.05, 0.004), nrm: ctl.lever.nrm };
  ctl.belt = { id: 'belt', kind: 'none', pos: V(-0.62, 0.72, -1.02), wide: 13 };
  ctl.her = { id: 'her', kind: 'none', pos: V(0.62, 1.22, -0.78), wide: 9, always: true, usable: () => P.on, label: () => 'Ask Marguerite', use: () => { mg(T.ASK.again, 2.5); askWay(9); } };
  // the stick between the seats: small thrusters
  const stickM = new THREE.Matrix4().makeTranslation(-0.35, 0.5, -1.12), stick = C.cut({ zone: 'f', m: stickM, name: 'ops_stick', min: [-0.05, 0.002, -0.07], max: [0.05, 0.30, 0.07], at: [0, 0, 0] }); ctl.stick = { id: 'stick', kind: 'none', pos: V(-0.35, 0.68, -1.12), wide: 5, always: true };
  // twelve keys under two screens
  const PAGES = ['check', 'path', 'climb', 'systems', 'cameras', 'next'], pageName = { check: 'Checklist', path: 'Path', climb: 'Climb and cabin', systems: 'Systems', cameras: 'Cameras', next: 'Next camera' };
  for (const [s, x, w] of [['nav', -0.16, 0.26], ['asc', 0.18, 0.26]]) PAGES.forEach((p, i) => { const kx = x - w / 2 + (i + 0.5) * w / 6, ky = 0.055 - 0.1 - 0.028; ctl[s + i] = { id: s + i, g: key(C, F.main, kx, ky, 0.027, 0.010, 'ops_' + s + i), kind: 'key', ang: 0, to: 0, pos: at(F.main, kx, ky, 0.006), always: true, page: p, scr: s, wide: 1.5 }; });
  // needles: 0..1 over 270 degrees, v0 is where the model has them
  const nd = {}, gauge = (id, m, x, y, r, v0) => { nd[id] = { g: needle(C, m, x, y, r, 'ops_n_' + id), v0, v: 0, to: v0 }; };
  gauge('cabin', F.main, -0.595, 0.135, 0.036, 0.82); gauge('mach', F.main, -0.595, 0.04, 0.036, 0.1); gauge('o2', F.main, -0.595, -0.055, 0.036, 0.62); gauge('g', F.main, 0.595, 0.135, 0.036, 0.13); gauge('he', F.main, 0.595, 0.04, 0.036, 0.72); gauge('n2', F.main, 0.595, -0.055, 0.036, 0.7);
  gauge('mask', F.side, -0.09, 0.155, 0.045, 0.5); gauge('flow', F.side, 0.03, 0.155, 0.045, 0.3);
  // ------------------------------------------------------------- lamps beside the switches of the list
  const lampIds = Object.keys(ctl).filter((k) => ctl[k].lamp), lensG = new THREE.SphereGeometry(0.0036, 10, 8), rimG = new THREE.CylinderGeometry(0.0052, 0.0056, 0.003, 14); rimG.rotateX(Math.PI / 2);
  const lensM = new THREE.MeshBasicMaterial({ color: 0xffffff }), rimM = new THREE.MeshStandardMaterial({ color: 0x22231f, roughness: 0.5, metalness: 0.7 }); rimM.onBeforeCompile = basePatch;
  const lens = new THREE.InstancedMesh(lensG, lensM, lampIds.length), rims = new THREE.InstancedMesh(rimG, rimM, lampIds.length); lens.frustumCulled = rims.frustumCulled = false; { const m = new THREE.Matrix4(), q = new THREE.Quaternion(); lampIds.forEach((k, i) => { const c = ctl[k]; q.setFromUnitVectors(ZA, c.nrm); m.compose(c.lamp, q, V(1, 1, 1)); rims.setMatrixAt(i, m); lens.setMatrixAt(i, m); lens.setColorAt(i, new THREE.Color(0.02, 0.02, 0.02)); c.li = i; }); } scene.add(lens, rims);
  const col = new THREE.Color();

  // ------------------------------------------------------------- the running game
  let K = null, radio = null, clock = 0, timers = [], focus = null, epoch = 0; const card = createCard(ctx), P = { on: false, mode: null, done: {}, skipped: {}, ready: 1e9, n: 0, asked: false, step: -1, autoAt: 0, poll: null, hold: 0, told: null };
  const DARK = 0.08; let pictures = null; const st = { light: true, fan: true, test: 0, holdStick: false, lk: 1 }; S.lampK = 1; S.page = { nav: 'path', asc: 'climb' }; S.camN = 0; S.bus2 = 1; S.test = 0; S.arms = 1; S.list = P; S.vent = 0; S.fanK = 1;
  const after = (sec, fn) => { timers.push({ at: clock + sec, fn, e: epoch }); };
  const sfx = (id, o) => { try { return audio.play?.(id, o); } catch { return null; } };
  const tween = (sec, fn, e = epoch) => { const t0 = clock, f = () => { if (e !== epoch) return; const k = clamp((clock - t0) / sec, 0, 1); fn(k); if (k < 1) timers.push({ at: clock, fn: f, e }); }; f(); };
  const mg = (text, sec) => K.say(text, sec || clamp(1.4 + text.length / 15, 2.2, 6), 'Marguerite'); // short remarks; a new one simply replaces the last
  const said = (k) => { const n = (st['s' + k] = (st['s' + k] ?? -1) + 1); return n; };

  // what each control does. Return nothing; the list is ticked by use()
  const fx = {
    inv() { sfx('relay', { pos: ctl.inv.pos }); after(0.25, () => { sfx('relay', { vol: 0.6 }); }); tween(1.3, (k) => { S.bus2 = Math.max(S.bus2, k); }); },
    light(c) { st.light = c.up; sfx('relay', { vol: 0.4, pos: c.pos }); const a = st.lk, b = st.light ? 1 : DARK; tween(0.7, (k) => { st.lk = a + (b - a) * (st.light && k > 0.18 && k < 0.3 ? 0.1 : k); }); if (!P.on && said('light') < 2) mg(st.light ? T.SAID.light.on : T.SAID.light.off, 2.5); },
    test() { S.test = 1; sfx('alarm_caution', { vol: 0.25, loop: false }); after(1.7, () => { S.test = 0; sfx('relay', { vol: 0.5 }); }); },
    fan(c) { st.fan = c.up; c.to = c.up ? -120 : 0; sfx('switch_5', { vol: 0.5, pos: c.pos }); },
    press() { sfx('hatch_close', { pos: [0, 1.2, 0.1], vol: 0.8 }); after(0.7, () => sfx('suit_pressurise', { vol: 0.35 })); S.cabinP = 0.79; tween(6, (k) => { S.cabinP = 0.79 + 0.055 * (1 - (1 - k) ** 2); }); engine.shake(0.15); },
    air(c) { c.to = -150; sfx('regulator', { vol: 0.8 }); after(0.5, () => sfx('breath_in', { vol: 0.35 })); after(1.9, () => sfx('breath_out', { vol: 0.35 })); S.air = 1; },
    belt() { sfx('seatbelt', { vol: 0.9 }); after(0.35, () => sfx('cloth', { vol: 0.6 })); tween(0.7, (k) => { S.squeeze = Math.sin(k * Math.PI) * 0.02 + k * 0.008; }); },
    vent() { S.vent = 0; K.loop('lox_vent', 0, 0.5); after(0.35, () => { sfx('lever', { vol: 0.7 }); }); after(0.6, () => engine.shake(0.1)); },
    he() { sfx('lox_burst', { vol: 0.35 }); after(1.4, () => sfx('hull_creak', { vol: 0.5 })); S.heK = 1; },
    steer() { sfx('servo', { vol: 0.9 }); after(0.7, () => sfx('servo', { vol: 0.8 })); after(1.5, () => sfx('servo', { vol: 0.8 })); tween(2.6, (k) => { const a = Math.sin(k * Math.PI) * 0.008; S.yaw = a * Math.sin(k * 12.6); S.wag = Math.sin(k * 12.6) * Math.sin(k * Math.PI); if (k >= 1) S.yaw = S.wag = 0; }); engine.shake(0.25); after(0.9, () => engine.shake(0.2)); },
    lever(c) { c.to = 1; sfx('lever', { pos: c.pos }); after(0.3, () => sfx('servo', { vol: 0.5 })); S.leverK = 1; },
    prog(c) { [0, 4, 4, 8].forEach((n, i) => after(i * 0.17, () => { sfx('switch_8', { vol: 0.5, pos: c.pos }); press(keys[n]); })); after(0.75, () => { sfx('count_beep', { vol: 0.25 }); S.prog = 1; S.page.asc = 'climb'; }); },
    arms(c, quiet) { if (!quiet) sfx('switch_6', { pos: c.pos }); tween(3.4, (k) => { S.arms = Math.max(S.arms, k); }); after(0.9, () => { sfx('stage_bang', { vol: 0.22 }); engine.shake(0.7); if (!quiet && P.mode !== 'auto') { K.cue('arms'); st.armsSaid = true; } }); after(2.6, () => { sfx('stage_bang_2', { vol: 0.16 }); engine.shake(0.45); }); },
    call(c) { sfx('switch_1', { vol: 0.6, pos: c.pos }); if (P.on && !P.done.voice) { radio.check(); } else radio.menu(); },
    stick() { hold(!st.holdStick); },
  };
  const pressed = []; const press = (g) => { if (g) pressed.push({ g, t: 0 }); };
  function page(s, p) { sfx('switch_3', { vol: 0.5 }); if (p === 'next') { S.camN = (S.cams?.current ?? S.camN) + (S.page[s] === 'cameras' ? 1 : 0); S.cams?.setCamera?.(S.camN); S.page[s] = 'cameras'; } else { S.page[s] = p; } screens.now?.('scr_' + s); }
  let lastUse = -99; function use(id) {
    const c = ctl[id]; if (!c) return; lastUse = clock; if (c.use) { c.use(); return; } if (c.page) { press(c.g); page(c.scr, c.page); return; }
    if (S.power < 0.5 && !['belt', 'stick'].includes(id)) { sfx('switch_1', { vol: 0.4, pos: c.pos }); if (c.kind === 'toggle') { c.to = 22; after(0.18, () => { c.to = -22; }); } if (P.on && !st.np) { st.np = true; mg(T.NO_POWER, 3); } return; }
    if (c.spring) { c.to = 22; after(0.45, () => { c.to = -22; }); } else if (c.kind === 'toggle') { c.up = c.always ? !c.up : true; c.to = c.up ? 22 : -22; } else if (c.kind === 'knob') c.up = c.always ? !c.up : true;
    if (c.kind === 'toggle' && id !== 'call' && id !== 'arms') sfx('switch_' + (1 + (id.length % 2)), { vol: 0.7, pos: c.pos });
    fx[id]?.(c); const it = id === 'call' ? 'voice' : id; if (P.on && item[it] && it !== 'voice') tick(it);
  }

  // ------------------------------------------------------------- the launch list
  const inMode = (x) => P.mode === 'full' || P.mode === 'auto' || x.short !== undefined, steps = list.filter((x) => x.short !== undefined);
  const current = () => { if (P.mode === 'full') return list.find((x) => !P.done[x.id]) || null; const i0 = list.findIndex((x) => x.short === P.step); for (let i = Math.max(0, i0); i < list.length; i++) { const x = list[i]; if (!P.done[x.id] && inMode(x)) return x; } return null; }; // the full list stays on its first open line, whatever else was flipped; in the others the lines above the last launch switch may stay open
  function tick(id) { if (P.done[id]) return; P.done[id] = true; if (id !== 'ign') sfx('ui_tick', { vol: 0.35, delay: 0.1 }); P.ready2 = clock + 0.55; }
  function quietly(id) { // what a list line means when nobody touched its switch: the ship still ends up ready
    const c = ctl[id]; P.done[id] = P.done[id] || 'crew'; if (id === 'arms') return; if (c && !c.spring && c.kind !== 'none') { c.up = true; c.to = c.kind === 'toggle' ? 22 : id === 'fan' ? -120 : id === 'air' ? -150 : 1; }
    if (id === 'inv') tween(1.2, (k) => { S.bus2 = Math.max(S.bus2, k); }); if (id === 'light') { const a = st.lk; tween(0.9, (k) => { st.lk = a + (1 - a) * k; }); st.light = true; } if (id === 'fan') st.fan = true; if (id === 'air') S.air = 1; if (id === 'press') { S.cabinP = 0.845; } if (id === 'he') S.heK = 1; if (id === 'vent') { S.vent = 0; K.loop('lox_vent', 0, 1); } if (id === 'lever') S.leverK = 1; if (id === 'prog') S.prog = 1;
  }
  // everything the five switches carry with them when the rest of the list was not wanted
  const CARRY = { 0: ['inv', 'light', 'test', 'fan'], 1: ['press', 'air', 'voice', 'belt', 'vent', 'he'], 2: ['steer', 'lever'], 3: ['prog'], 4: ['arms', 'poll'] };
  function setMode(m, by) {
    if (!P.on || P.mode === m) return; const was = P.mode; P.mode = m; card.drop('ask'); if (by) mg(T.MODE_SAID[m][was ? 1 : 0], 2.8); P.told = null; P.spokeAt = clock + (by ? 2.0 : 0); P.autoAt = clock + 1.6; S.page.nav = 'check';
    if (m === 'full') list.forEach((x, i) => { if (P.done[x.id] === 'crew' && i > list.findIndex((y) => y.short === P.step)) delete P.done[x.id]; }); // asked for the long list late: the lines still ahead come back
    objective();
  }
  function askWay(sec = 5.2) { P.asked = true; card.show({ id: 'ask', title: T.ASK.title, options: T.ASK.options, sec, pick: (i) => setMode(['short', 'full', 'auto'][i], true), none: () => { if (!P.mode) setMode('short'); } }); }
  let objT = ''; const objSet = (t) => { if (t !== objT) { objT = t; ui.objective(t); } };
  function objective() { if (P.poll === 'hold') return; const x = current(); if (!P.on || !P.mode || P.mode === 'auto') { if (P.mode === 'auto') objSet('Marguerite has the list'); return; } if (!x) return; const L = list.filter(inMode), n = L.indexOf(x) + 1; objSet(P.mode === 'full' ? `${T.GROUPS[x.g]}, ${n} of ${L.length}: ${x.name.toLowerCase()}${x.where ? ', ' + x.where : ''}` : `Launch sequence ${x.short + 1} of 5: ${x.name.toLowerCase()}`); }
  // called by ship.js when one of the five was flipped
  function used(i) {
    if (!P.on) return; const x = steps[i], open = list.filter((y) => list.indexOf(y) < list.indexOf(x) && !P.done[y.id]); if (!P.mode) setMode('short'); if (x.id === 'ign') { finishPoll(true); card.drop(); }
    K.step(i); P.done[x.id] = true; P.step = i; P.ready = clock + (i === 3 ? 1.7 : 0.8); P.autoAt = Math.max(P.autoAt, clock + 1.0); P.spokeAt = clock + 0.8;
    if (P.mode === 'short') for (const id of CARRY[i]) if (!P.done[id]) after(0.3 + 0.25 * CARRY[i].indexOf(id), () => { if (!P.done[id] && P.mode === 'short') quietly(id); });
    if (P.mode === 'full' && i < 4 && open.length) { objT = ''; objective(); if (!st.skipped) { st.skipped = true; after(0.4, () => { if (P.on) mg(T.LIST_WAITS, 3); }); } }
    if ((i === 2 && P.mode !== 'full') || i === 3) after(i === 3 ? 1.2 : 0.4, startPoll);
    if (i === 4) { const n = open.filter((y) => y.id !== 'poll').length; for (const y of open) quietly(y.id); if (P.mode === 'full' && n) after(0.5, () => mg(T.LEFT_OPEN(n), 3)); P.on = false; card.drop(); after(2, () => { if (S.page.nav === 'check') S.page.nav = 'path'; }); }
  }
  // In the full list a launch switch that is not the current line answers only when it is really looked at, never from its neighbour
  const lv = V(0, 0, 0); function meant(i) { if (!P.on || P.mode !== 'full' || current() === steps[i]) return true; const o = K.levers[i], cam = engine.camera; if (!o) return true; lv.setFromMatrixPosition(o.matrixWorld).sub(eye.setFromMatrixPosition(cam.matrixWorld)).normalize(); return lv.dot(look.set(0, 0, -1).applyQuaternion(cam.quaternion)) > Math.cos(1.5 * DEG); }
  // go or no go
  function startPoll() {
    if (P.poll || !P.on) return; P.poll = 'round'; const e = epoch, R = P.mode === 'full' ? T.POLL.round : P.mode === 'auto' ? [T.POLL.round[1], T.POLL.round[3]] : T.POLL.round.slice(0, 3), live = () => e === epoch && P.on && P.poll && P.poll !== 'done';
    (async () => { await radio.line(...T.POLL.open, 1.9); for (const [d, s] of R) { if (!live()) return; await radio.line(d, s, clamp(0.7 + s.length / 26, 1.3, 3)); } if (!live()) return; askGo(T.POLL.ask); })();
  }
  function askGo(line) {
    P.poll = 'ask'; radio.line(...line, 3);
    card.show({ id: 'poll', title: T.POLL.title, options: T.POLL.options, sec: P.mode === 'full' ? 14 : P.mode === 'auto' ? 5.5 : 7, none: () => { if (P.mode === 'auto') { mg('Perihelion is go. Lark is looking out of the window.', 2.2); finishPoll(false, 1.9); return; } radio.line(...T.POLL.silent, 2.4); finishPoll(false, 2.6); }, pick: (i) => { sfx('switch_1', { vol: 0.5 }); radio.hush(); if (i === 0) finishPoll(); else holdIt(); } });
  }
  function holdIt() {
    P.poll = 'hold'; const e = epoch, H = T.POLL.hold[(st.holds = (st.holds ?? -1) + 1) % T.POLL.hold.length]; objT = ''; ui.objective('Holding, as you asked');
    (async () => { await radio.line(...H[0], 2.6); if (e !== epoch || P.poll !== 'hold') return; card.show({ id: 'poll', title: T.POLL.holdTitle, options: T.POLL.holdOptions, sec: 16, pick: () => { radio.hush(); finishPoll(); }, none: () => { finishPoll(); } }); await radio.line(...H[1], 3); await new Promise((r) => after(6, r)); if (e === epoch && P.poll === 'hold') radio.line(...H[2], 3); })();
  }
  function finishPoll(byCommit = false, later = 0) {
    if (!P.poll || P.poll === 'done') { P.done.poll = P.done.poll || true; return; } const was = P.poll; P.poll = 'done'; card.drop('poll'); tick('poll'); objective(); if (byCommit) { radio.hush(); after(0.6, () => radio.line(...T.POLL.commit, 2.4)); return; } const e = epoch; P.autoAt = Math.max(P.autoAt, clock + later + 2.4 + (was === 'hold' ? 2.4 : 0));
    after(later, () => { if (e === epoch && P.on) { if (was === 'hold') radio.line(...T.POLL.after, 2.2).then(() => { if (e === epoch && P.on) radio.line(...T.POLL.go, 2.6); }); else radio.line(...T.POLL.go, 2.6); } });
  }
  function runList(dt) {
    if (!P.on) return; const next = steps[P.step + 1]; if (next && clock >= P.ready && S.phase === 'launch') K.arm(next.short); // the next launch switch is always live, whatever the way
    if (!P.mode) return; const x = current(); if (!x) return; if (P.mode === 'full' && x !== next) S.next = -1; // one blinking lamp at a time
    if (x.id === 'poll' && !P.poll && clock > (P.ready2 || 0) + 1.2) startPoll();
    if (P.told !== x.id && (P.mode !== 'auto' || x.id !== 'ign' || clock >= P.autoAt) && clock >= (P.spokeAt || 0) && clock >= (P.ready2 || 0) && (x.short === undefined || clock >= P.ready)) { P.told = x.id; objective(); if (P.mode === 'auto') { if (T.AUTO_SAID[x.id] && (x.id === 'ign' || !radio.busy())) mg(T.AUTO_SAID[x.id], 2.4); P.autoAt = Math.max(P.autoAt, clock + (x.id === 'ign' ? 0.9 : 0.85)); /* her hand needs the time to get there */ } else P.unsaid = x; if (x.id === 'batt' && P.mode !== 'auto') ui.hint('The switches are low on the panel in front of you. Look and press E.', 9); }
    if (P.unsaid && P.unsaid !== x) P.unsaid = null; if (P.unsaid && !radio.busy()) { P.unsaid = null; mg(x.say, 5); }
    if (P.mode === 'auto' && clock >= P.autoAt && P.told === x.id) { if (x.id === 'poll') { if (P.poll === 'done') P.done.poll = true; P.autoAt = clock + 0.3; return; } if (x.short !== undefined) { if (clock >= P.ready) { K.disarm(); used(x.short); } return; } P.autoAt = clock + (['press', 'arms'].includes(x.id) ? 0.9 : 0.55); if (x.id === 'press') after(0.6, startPoll); if (x.id === 'voice') { tick('voice'); } else if (x.id === 'belt') tick('belt'); else use(x.id); }
  }

  // ------------------------------------------------------------- small thrusters. In the transit an extra turn hangs the whole sky on its own hinge; after cut-off it takes over the ship's attitude
  const turnQ = new THREE.Quaternion(), rate = V(0, 0, 0), goal = { on: false, q: new THREE.Quaternion(), from: new THREE.Quaternion(), t: 0, sec: 1 }, qi = new THREE.Quaternion(), qd = new THREE.Quaternion(), eu = new THREE.Euler(0, 0, 0, 'YXZ'); let seatWas = null, puffT = 0, suns = null, coastQ = null, used4 = 0;
  // Which way to turn for a planet. One that fills the window comes in by its bright edge, not by the middle of its night side
  const lit = (what, d) => { if (dots.visible || what === 'sun') return d; const m = K.outside.object3D.children[0].children[what === 'earth' ? 1 : 2]; let R = 0; m.traverse((o) => { if (!R && o.isMesh && o.geometry) { o.geometry.boundingSphere || o.geometry.computeBoundingSphere(); R = o.geometry.boundingSphere.radius * o.getWorldScale(V(0, 0, 0)).x; } }); const a = Math.asin(clamp(R / Math.max(m.position.length(), 1e-6), 0, 0.9)), side = sun0.clone().addScaledVector(d, -sun0.dot(d)); if (side.length() < 1e-3) return d; const night = clamp((1 + sun0.dot(d)) / 2, 0, 1); return d.clone().addScaledVector(side.normalize(), Math.tan(a) * 0.9 * night).normalize(); };
  const canTurn = () => (S.phase === 'transit' || S.phase === 'coast' || S.phase === 'coast2');
  function hold(on) { if (on === st.holdStick) return; if (on && !canTurn()) return; st.holdStick = on; sfx('switch_1', { vol: 0.4, pos: ctl.stick.pos }); if (on) { seatWas = { mode: player.mode, seat: player.seat, g: player.gravity }; if (player.mode === 'float') { player.vel.set(0, 0, 0); const c = engine.camera.position; player.seat = { pos: [c.x, c.y, c.z], yaw: player.yaw, limitYaw: 1.4, limitPitch: 1.2, fixed: true }; player.mode = 'seat'; } goal.on = false; ui.hint(T.SAID.turn.take, 7); } else { ui.hint(''); if (seatWas?.mode === 'float') { player.mode = 'float'; player.quat.setFromEuler(new THREE.Euler(player.pitch, player.yaw, 0, 'YXZ')); player.vel.set(0, 0, 0); } seatWas = null; } }
  const puff = (a) => { puffT -= a; if (puffT <= 0) { puffT = 0.42; sfx('rcs', { vol: 0.55 }); engine.shake(0.05); } };
  function pointAt(what) { // turn so that this lies in the middle of the big window (starboard)
    const d = what === 'back' ? null : skyDir(what); goal.on = true; goal.t = 0; goal.from.copy(turnQ); if (d) { d.copy(lit(what, d)); const now = d.clone().applyQuaternion(qi.copy(turnQ).invert()); qd.setFromUnitVectors(now, V(1, -0.05, 0).normalize()); goal.q.copy(turnQ).multiply(qd.clone().invert()); } else goal.q.identity(); goal.sec = clamp(3 + turnQ.angleTo(goal.q) * 5.5, 4, 16); goal.what = what; after(goal.sec, () => { if (goal.what !== what) return; const s = T.SAID.turn[what], txt = Array.isArray(s) ? s[S.day === 97 ? 1 : 0] : s; if (txt) mg(txt, 4); });
  }
  const sun0 = V(0, 1, 0), skyDir = (what) => { if (what === 'sun') return sun0.clone(); const A = K.outside.object3D.children[0], i = what === 'earth' ? 0 : 1, p = dots.visible ? dot[i] : A.children[1 + i]; return dots.visible || p.visible ? p.position.clone().applyQuaternion(A.quaternion).normalize() : null; };
  const dots = new THREE.Group(), dotG = new THREE.SphereGeometry(1, 10, 8), dotM = [new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 12, 24) }), new THREE.MeshBasicMaterial({ color: new THREE.Color(15, 5.5, 2) })], dot = dotM.map((m) => { const o = new THREE.Mesh(dotG, m); o.scale.setScalar(0.62); o.frustumCulled = false; dots.add(o); return o; }); dots.visible = false;
  function thrusters(dt) {
    if (st.holdStick && player.mode !== 'seat') { st.holdStick = false; seatWas = null; }
    if (st.holdStick) { const I = ctx.input, x = (I.down('KeyS') ? 1 : 0) - (I.down('KeyW') ? 1 : 0), y = (I.down('KeyA') ? 1 : 0) - (I.down('KeyD') ? 1 : 0), a = 0.085; if (x || y) { rate.x += x * a * dt; rate.y += y * a * dt; rate.clampLength(0, 0.20); puff(dt); used4 += dt; if (used4 > 7 && !st.odd && S.phase === 'transit') { st.odd = true; mg(T.SAID.turn.strange, 4); } } else rate.multiplyScalar(Math.exp(-dt * 0.55)); stick.rotation.set(x * 0.2 * 1, 0, y * 0.2); if (!canTurn()) hold(false); if (I.pressed('KeyE') && focus?.id !== 'stick') hold(false); }
    else { rate.multiplyScalar(Math.exp(-dt * 1.2)); stick.rotation.set(stick.rotation.x * 0.8, 0, stick.rotation.z * 0.8); }
    if (rate.lengthSq() > 1e-9) turnQ.multiply(qd.setFromEuler(eu.set(rate.x * dt, rate.y * dt, 0))).normalize();
    if (goal.on) { goal.t += dt / goal.sec; const k = clamp(goal.t, 0, 1), s = k * k * k * (k * (6 * k - 15) + 10); turnQ.slerpQuaternions(goal.from, goal.q, s); rate.set(0, 0, 0); if (k < 0.2 || k > 0.8) puff(dt * 0.8); if (k >= 1) goal.on = false; }
    if (S.phase === 'coast' || S.phase === 'coast2') { if (st.holdStick || coastQ) { coastQ ||= new THREE.Quaternion().setFromEuler(new THREE.Euler(S.pitch, S.yaw, S.roll, 'YXZ')); qd.setFromEuler(eu.set(rate.x * dt, rate.y * dt, 0)); coastQ.multiply(qd).normalize(); eu.setFromQuaternion(coastQ, 'YXZ'); S.pitch = eu.x; S.yaw = eu.y; S.roll = eu.z; } turnQ.identity(); }
  }
  // ship.js passes the light of the world outside through here
  const turned = {}, sunT = V(0, 1, 0);
  function sky(o) { const g = K.outside.object3D; sun0.copy(o.dir); if (S.phase !== 'transit') { if (g.quaternion.w !== 1) g.quaternion.identity(); return o; } qi.copy(turnQ).invert(); g.quaternion.copy(qi); if (turnQ.w > 0.999999) return o; if (!suns) { const s = new Set(); g.traverse((m) => { const u = m.material?.uniforms?.uSun; if (u?.value?.isVector3) s.add(u.value); }); suns = [...s]; } for (const v of suns) v.copy(sun0).applyQuaternion(qi); return Object.assign(turned, o, { dir: sunT.copy(sun0).applyQuaternion(qi) }); }

  // ------------------------------------------------------------- what the hand is pointing at: the control nearest to the middle of the view, close enough and well aimed
  const eye = V(0, 0, 0), look = V(0, 0, 0), to = V(0, 0, 0), handle = new THREE.Object3D(); handle.isObject3D = true; scene.add(handle);
  const nameOf = (c) => (!c ? '' : c.label ? c.label() : c.id === 'call' ? (P.on && !P.done.voice ? 'Voice check with the ground' : radio.waiting() ? 'Waiting for an answer' : 'Call Port Meridian') : c.id === 'light' ? (c.up ? 'Cabin light off' : 'Cabin light on') : c.id === 'fan' ? (c.up ? 'Fan off' : 'Fan on') : c.id === 'test' ? 'Lamp test' : c.id === 'stick' ? (st.holdStick ? 'Let go of the stick' : 'Take the stick') : c.page ? pageName[c.page] : item[c.id]?.name || c.id);
  // the two camera keys are dead on a ship without cameras (S.cams)
  const usable = (c) => { if (S.script == null) return false; if (c.usable) return c.usable(); if (c.id === 'stick') return canTurn() || st.holdStick; if (c.id === 'call') return !story.talking; if (c.page) return S.power > 0.5 && (!['cameras', 'next'].includes(c.page) || !!S.cams); if (c.always) return true; if (c.id === 'belt') return P.on && !P.done.belt; return P.on && !P.done[c.id]; };
  function aim() {
    const cam = engine.camera; eye.setFromMatrixPosition(cam.matrixWorld); look.set(0, 0, -1).applyQuaternion(cam.quaternion); focus = null; if (player.mode === 'none' || K.busy()) return; const want = P.on && P.mode === 'full' ? current() : null, wid = want && (want.id === 'voice' ? 'call' : want.id); let b = 1e9;
    for (const k in ctl) { const c = ctl[k]; to.subVectors(c.pos, eye); const L = to.length(); if (L > (c.range || 1.75) || L < 1e-3) continue; const a = Math.acos(clamp(to.dot(look) / L, -1, 1)) / DEG, lim = k === wid ? Math.max(7, c.wide || 0) : c.wide || 2.2; if (a > lim) continue; const s = a - (k === wid ? 3.5 : want && a < 0.8 ? 5 : 0) + (c.weak || 0); if (s < b && usable(c)) { b = s; focus = c; } }
    if (focus) handle.position.copy(focus.pos); handle.updateMatrixWorld();
  }

  // ------------------------------------------------------------- public
  const api = {
    carver: C, card, ctl, list: P, page, use, spot(c) { ctl[c.id] = { kind: 'none', ...c }; }, unspot(id) { delete ctl[id]; }, sees: (w) => !!skyDir(w), aimAt: (w) => skyDir(w)?.applyQuaternion(turnQ.clone().invert()) || null, // where that lies now, seen from the cabin
    now: () => { const x = P.on && P.told ? current() : null; return x && P.told === x.id ? { id: x.id, wait: Math.max(P.autoAt, x.short === undefined ? 0 : P.ready) - clock } : null; }, // the line the list is on, and when it is due in Marguerite's hands
    setMode, pointAt, hold, sky, used, meant, get radio() { return radio; }, get focus() { return focus; }, get idle() { return clock - lastUse; }, get holding() { return st.holdStick; }, dots, nameOf,
    // after the probes are done and the script machinery exists
    bind(k) {
      pictures = createPictures(S, set);
      K = k; radio = createRadio({ ctx, S, card, ops: api, K, after, sfx, mg });
      interact.add(handle, { label: () => (focus ? nameOf(focus) : ''), range: 2.4, pad: 0.02, through: true, enabled: () => !!focus && !story.talking && !card.busy, onUse: () => { const c = focus; if (c) use(c.id); } });
      for (const n in nd) { const o = nd[n]; o.q0 = o.g.quaternion.clone(); } for (const k2 in ctl) { const g = ctl[k2].g; if (g) { ctl[k2].q0 = g.quaternion.clone(); ctl[k2].p0 = g.position.clone(); } } cover.userData.q0 = cover.quaternion.clone(); slides.forEach((g) => { g.userData.p0 = g.position.clone(); }); keys.forEach((g) => { g.userData.p0 = g.position.clone(); });
      K.outside.object3D.children[0].add(dots);
    },
    // resolves when the red switch is flipped. ask: Marguerite's question, as soon as she has said hello
    prepare() {
      P.on = true; P.ready = clock; P.spokeAt = clock + 1e9; const e = epoch; S.page.nav = 'check'; K.loop('lox_vent', 0.10, 2); S.vent = 1; S.arms = 0;
      (async () => { await Promise.race([K.cue('board'), new Promise((r) => after(3.6, r))]); if (e !== epoch || !P.on) return; if (P.mode) { P.spokeAt = clock; return; } mg(T.ASK.say, 4); askWay(); P.spokeAt = clock + 1; })();
      return K.until(() => !P.on);
    },
    armsBack() { if (st.armsSaid) return; if (S.arms < 1) fx.arms(ctl.arms, true); K.cue('arms'); st.armsSaid = true; },
    reset(phase, day) {
      epoch++; timers = []; card.drop(); st.skipped = false; hold(false); radio?.reset(phase, day); Object.assign(P, { on: false, mode: null, done: {}, step: -1, poll: null, told: null, ready: 1e9, ready2: 0, spokeAt: 0, autoAt: 0 }); st.armsSaid = st.np = st.odd = false; objT = ''; used4 = 0; turnQ.identity(); rate.set(0, 0, 0); goal.on = false; coastQ = null;
      const cold = phase === 'launch'; S.page = { nav: cold ? 'check' : 'path', asc: 'climb' }; S.bus2 = cold ? 0 : 1; S.test = 0; S.arms = 1; S.vent = 0; S.air = cold ? 0 : 1; S.heK = cold ? 0 : 1; S.leverK = cold ? 0 : 1; S.prog = cold ? 0 : 1; S.cabinP = cold ? 0.8 : 0.845; S.squeeze = 0; S.wag = 0; st.lk = cold ? 0.55 : st.light ? 1 : DARK; if (cold) { st.light = false; st.fan = true; }
      for (const k in ctl) { const c = ctl[k]; const on = !cold && !c.spring && k !== 'arms'; if (k === 'light') c.up = cold ? false : st.light; else if (k === 'fan') c.up = cold ? false : st.fan; else c.up = on; c.to = c.kind === 'toggle' ? (c.up ? 22 : -22) : c.kind === 'knob' ? (c.up ? (k === 'fan' ? -120 : -150) : 0) : c.kind === 'slide' ? (on ? 1 : 0) : 0; c.ang = c.to; } if (cold) st.fan = false;
      cover.userData.open = 0; dots.visible = phase === 'transit' && day === 97;
      if (dots.visible) { dot[0].position.set(...EARTH97).setLength(395); dot[1].position.set(...MARS97).setLength(395); }
      place(); lamps(0, true);
    },
    update(dt, t) {
      pictures?.update();
      clock += dt; const due = timers; timers = []; for (const w of due) { if (w.e !== epoch) continue; if (clock >= w.at) w.fn(); else timers.push(w); }
      aim(); if (K.busy() && card.open) card.drop(); card.update(dt); runList(dt); radio.update(dt, t); thrusters(dt); gauges(dt, t); place(dt); lamps(t); fanSound(dt);
      // st.lk is what the light switch says; closed shutters make it darker still
      S.lampK = st.lk * (1 - 0.5 * (S.shade || 0)); S.dark = S.phase === 'launch' || S.phase === 'ascent' ? 0 : clamp((1 - st.lk) / (1 - DARK), 0, 1); // S.dark: how far the cabin lamps are switched off
      for (const p of [...pressed]) { p.t += dt; const g = p.g, p0 = g.userData.p0; if (p0) { const d = Math.sin(clamp(p.t / 0.22, 0, 1) * Math.PI) * 0.0035; g.position.copy(p0).addScaledVector(ZA.clone().applyQuaternion(g.userData.q0 || g.quaternion), -d); } if (p.t > 0.22) pressed.splice(pressed.indexOf(p), 1); }
    },
    settle(t) { st.lk = S.lampK = 1; S.bus2 = 1; S.fanK = 1; S.air = 1; S.heK = 1; S.leverK = 1; for (const k in ctl) if (ctl[k].ang !== undefined) ctl[k].ang = ctl[k].to; gauges(9, t || 40); place(); lamps(t || 40); },
    dispose() { pictures?.dispose(); card.dispose(); C.dispose(); [lensG, rimG, dotG, lensM, rimM, ...dotM].forEach((x) => x.dispose()); lens.dispose(); rims.dispose(); },
  };
  const EARTH97 = [0.93, -0.10, -0.35], MARS97 = [0.62, 0.10, 0.78];
  api.dotDir = { earth: V(...EARTH97).normalize(), mars: V(...MARS97).normalize() };
  let fanS = 1; function fanSound(dt) { const want = st.fan && S.power > 0.4 ? 1 : 0; S.fanK += (want - S.fanK) * (1 - Math.exp(-dt * 1.1)); if (Math.abs(S.fanK - fanS) > 0.04) { fanS = S.fanK; K.fan(S.fanK); } }
  function place(dt = 1) {
    const e = 1 - Math.exp(-dt * 26), q = new THREE.Quaternion(); for (const k in ctl) { const c = ctl[k]; if (!c.g || c.kind === 'key' || !c.q0) continue; c.ang += (c.to - c.ang) * (c.kind === 'knob' ? 1 - Math.exp(-dt * 9) : e); if (c.kind === 'toggle') c.g.quaternion.copy(c.q0).multiply(q.setFromAxisAngle(XA, -(c.ang - c.base) * DEG)); else c.g.quaternion.copy(c.q0).multiply(q.setFromAxisAngle(ZA, c.ang * DEG)); }
    const L = ctl.lever; L.ang += (L.to - L.ang) * (1 - Math.exp(-dt * 4.5)); slides.forEach((g, i) => { if (g.userData.p0) g.position.copy(g.userData.p0).addScaledVector(slideDir, -0.165 * (1 - clamp(L.ang * 1.06 - i * 0.02, 0, 1))); }); ctl.lever.pos.copy(at(F.ped, -0.035, 0.345 - 0.165 * (1 - clamp(L.ang, 0, 1)), 0.09));
    const want = focus?.id === 'arms' || ctl.arms.up ? 1 : 0, u = cover.userData; if (want !== (u.w ?? 0)) { u.w = want; if (K && dt < 1) sfx('switch_7', { vol: 0.4 }); } u.open = (u.open || 0) + (want - (u.open || 0)) * (1 - Math.exp(-dt * 14)); if (u.q0) cover.quaternion.copy(u.q0).multiply(q.setFromAxisAngle(XA, -u.open * 100 * DEG));
  }
  function gauges(dt, t) {
    const n = (i, k = 1) => (Math.sin(t * 1.3 + i * 2.1) * 0.5 + Math.sin(t * 3.1 + i * 4.7) * 0.3) * 0.006 * k, pw = S.power, sh = (S.thrust || 0) * 0.02 * Math.sin(t * 41), to2 = { cabin: S.cabinP + n(1, 0.3), mach: S.phase === 'ascent' || S.phase === 'marsUp' ? clamp(S.vel / 2600, 0, 1) : 0.0, o2: pw * 0.62 + n(2, 0.5), g: clamp((S.g || 0) / 8, 0, 1), he: S.heK * 0.72 + n(3, 0.5) + sh, n2: 0.7 + n(4, 0.4), mask: 0.12 + 0.38 * S.air + n(5), flow: S.air * (0.30 + 0.16 * Math.max(0, Math.sin(t * 1.55))) };
    const q = new THREE.Quaternion(); for (const k in nd) { const o = nd[k], rateK = k === 'g' ? 7 : k === 'flow' ? 5 : 2.2; o.v += ((S.test ? 0.98 : to2[k]) - o.v) * (1 - Math.exp(-dt * rateK)); if (o.q0) o.g.quaternion.copy(o.q0).multiply(q.setFromAxisAngle(ZA, -270 * (o.v - o.v0) * DEG)); }
  }
  let lampKey = ''; function lamps(t, now) {
    const x = P.on && P.mode === 'full' ? current() : null, blink = Math.sin(t * 6) > 0, show = P.on || S.phase === 'launch', key = (x?.id || '') + blink + show + S.test + JSON.stringify(P.done) + (S.power > 0.4); if (key === lampKey && !now) return; lampKey = key;
    lampIds.forEach((k) => { const id = k === 'call' ? 'voice' : k, it = item[id], c = ctl[k], on = S.power > 0.4; if (S.test) col.setRGB(5, 3, 0.7); else if (on && it && show && P.done[id]) col.setRGB(0.25, 2.6, 0.55); else if (on && x && x.id === id) blink ? col.setRGB(6.5, 3.2, 0.45) : col.setRGB(0.5, 0.25, 0.05); else if (on && !it) col.setRGB(0.6, 0.45, 0.2); else col.setRGB(0.03, 0.025, 0.02); lens.setColorAt(c.li, col); }); lens.instanceColor.needsUpdate = true;
  }
  void bl;
  return api;
}
