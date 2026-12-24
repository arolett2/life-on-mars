// The pad at work while you walk to the lift: the last oxygen goes in over frosted hoses, somebody checks the table from a scissor lift, a tug makes its round with gas bottles, two drink their tea.
// Model: tools/bl/earth_work.py. Nobody here waits for you, everybody will talk.
import * as THREE from 'three';
import { loadSet } from '../../core/set.js';
import { applyProbe } from '../../core/shading.js';
import { mergeTints } from './merge.js';
import { dress } from './crew.js';
import { NODES } from '../../lib/story/nodes.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, ease = (k) => k * k * k * (k * (6 * k - 15) + 10), b = (x, y, z) => [x, z, -y];

const turn = (id, who, list, on) => { NODES[id] = { who, async run(t) { if (on && t.flag('suit.on') && t.once(id + '.suit')) return t.lines(...on); const k = 'n.' + id, n = t.flag(k) || 0; t.set(k, n + 1); await t.lines(...[].concat(list[n % list.length])); } }; };
turn('pw_valve', 'Valve man', [['She boils it off as fast as I put it in.', 'You never fill her. You keep her company.'], 'That white is not paint. Do not touch it, it keeps what it touches.', 'Three valves. One lets it in, one lets it out, and one nobody will explain to me.'], ['In the suit you could pick up that ice with two fingers. Do not.']);
turn('pw_hose', 'Hose man', ['Listen to the coupling. When it stops singing it is cold enough.', 'Mind your feet. It comes off her in plates when the sun gets there.', 'I tie every hose down with two knots. The second one is for me.']);
turn('pw_list', 'Pad crew', [['Eleven hoses, nine wedges, one bucket.', 'There is always somebody with a wedge in his pocket.'], 'If it is loose it is mine. If it is tied down it is his.', 'You can walk round her as long as you like. People do.'], ['Pilot on the pad, says my sheet. I can tick that from here.']);
turn('pw_tea1', 'Night shift', [['Tea. It is from last night, but so am I.', 'The red cup is nobody\'s.'], 'We sit here because from here you cannot see the clock.', 'My boy thinks I fly them. I carry the hose. I have not corrected him.']);
turn('pw_tea2', 'Night shift', ['I have seen sixty go up. I still put the cup down first.', 'The radio says wind from the east, four knots. I say my hat stayed on.', ['When she lights, the whole table walks half a metre that way.', 'We have marked where it stood in 1989.']]);

turn('pw_tug', 'Tug driver', ['Four kilometres an hour, since 1984. I have been round the Earth twice.', 'Nitrogen, helium, nitrogen, helium, and one that is lemonade. I do not say which.']);
turn('pw_high', 'Man on the lift', ['Can you hear me? Good. Then they can hear me in the bunker as well.', 'She is clean up here. Tell them she is clean up here.']);
export const loadWork = (ctx) => loadSet(ctx.assetURL('sets/earth_work.glb'), ctx);
export async function createPadWork(ctx, set, { scene, probe }) {
  const { people, player, interact, story, audio, ui, engine } = ctx, root = set.root, find = (n) => { let r = null; root.traverse((o) => { if (!r && (o.userData.name === n || o.name === n)) r = o; }); return r; }, sfx = (id, o) => { try { return audio.play(id, o); } catch { return null; } };
  applyProbe(root, probe); const SC = set.markers.scis.pos.clone(), base = find('DYN_scis_base'), top = find('DYN_scis_top'), tug = new THREE.Group(), tm = find('DYN_tug'); root.add(tug); tug.add(tm); tm.position.set(0, 0, 0); const y0 = top.position.y;
  [base, top].forEach((g) => mergeTints(g)); mergeTints(tm); const moving = [base, top, tm], still = (o) => { for (let u = o; u; u = u.parent) if (moving.includes(u) || u === tug) return false; return true; }; mergeTints(root, { filter: still, zone: (o) => (/^emissive/.test(o.material.name) ? 'glow' : '') });
  // scissor arms: four crossings on either side, one instanced beam
  const N = 4, L = 2.02, arm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.085, 0.035), ctx.mats.getMat('metal_painted@D8A21C~wear=.45'), N * 4), pin = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.022, 0.022, 0.86, 10).rotateX(Math.PI / 2), ctx.mats.getMat('metal_brushed'), N * 2 + 1), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), Z = V(0, 0, 1); for (const o of [arm, pin]) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; root.add(o); applyProbe(o, probe); }
  const raise = (h) => { const lo = SC.y - 0.2, s = (h + 0.1) / N, half = Math.sqrt(Math.max(0.01, L * L - s * s)) / 2, a = Math.atan2(s, half * 2); let n = 0, p = 0; top.position.y = y0 + h; for (let i = 0; i < N; i++) { const y = lo + s * (i + 0.5); for (const sd of [-1, 1]) for (const d of [-1, 1]) arm.setMatrixAt(n++, M4.compose(V(SC.x, y, SC.z + sd * (0.38 + d * 0.02)), Q.setFromAxisAngle(Z, a * d), V(L, 1, 1))); pin.setMatrixAt(p++, M4.makeTranslation(SC.x, y, SC.z)); pin.setMatrixAt(p++, M4.makeTranslation(SC.x + half * (i % 2 ? 1 : -1), lo + s * i, SC.z)); } pin.setMatrixAt(p++, M4.makeTranslation(SC.x + half, lo + s * N, SC.z)); arm.instanceMatrix.needsUpdate = pin.instanceMatrix.needsUpdate = true; };
  // the round of the tug, over the open slab
  const path = new THREE.CatmullRomCurve3([[-31, 150], [-22, 160], [-4, 157], [14, 153.5], [27, 143], [31, 124], [23, 111.5], [2, 111], [-18, 117], [-29, 134]].map(([x, y]) => V(x, 0, -y)), true, 'centripetal', 0.5), LEN = path.getLength(); path.arcLengthDivisions = 400; path.updateArcLengths();
  const blind = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, visible: false }), box = (s, p, par) => { const m = new THREE.Mesh(new THREE.BoxGeometry(...s), blind); m.position.set(...p); m.castShadow = m.receiveShadow = false; par.add(m); return m; }, tugCol = box([1.25, 1.1, 2.7], [0, 0.6, 0], tug), cartCol = box([1.25, 1.6, 2.0], [0, 0.9, 2.75], tug), scisCol = box([2.4, 0.75, 1.15], [SC.x, 0.4, SC.z], root);
  // ice off the cold tank: a few flakes always on their way down
  const F = 90, fg = new THREE.BufferGeometry(), fa = new Float32Array(F * 4); for (let i = 0; i < F; i++) fa.set([Math.random() * 6.283, Math.random(), 0.6 + Math.random(), Math.random()], i * 4); fg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(F * 3), 3)); fg.setAttribute('f', new THREE.BufferAttribute(fa, 4));
  const fm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: { value: 0 }, uH: { value: 900 } }, vertexShader: 'attribute vec4 f; uniform float uT, uH; varying float vA; void main(){ float t = fract(uT * (.09 + .05 * f.y) + f.w), y = 58. - 54. * min(1., t * t * 1.5 + t * .1), r = 4.0 + 2.6 * f.y * t; vec3 p = vec3(cos(f.x) * r - t * 2.5 * f.z, y, -190. + sin(f.x) * r); p.x += sin(t * 40. * f.z + f.x) * .05; vec4 m = viewMatrix * vec4(p, 1.); vA = smoothstep(0., .04, t) * (1. - smoothstep(.9, 1., t)) * (.35 + .65 * abs(sin(uT * 9. * f.z + f.x * 5.))); gl_PointSize = clamp(uH * .035 * f.z / max(.5, -m.z), 0., 14.); vA *= clamp(uH * .035 * f.z / max(.5, -m.z), 0., 1.); gl_Position = projectionMatrix * m; }', fragmentShader: 'varying float vA; void main(){ vec2 q = gl_PointCoord - .5; float a = smoothstep(.5, .3, length(q * vec2(1., 1.5))); gl_FragColor = vec4(vec3(1.5, 1.35, 1.25), a * vA * .8); }' }), flakes = new THREE.Points(fg, fm); flakes.frustumCulled = false; flakes.renderOrder = 6; flakes.userData.noProbe = true; root.add(flakes);

  // ------------------------------------------------------------- people
  const folk = []; const mk = async (id, o, look, node, opt = {}) => { try { const p = dress(await people.spawnPerson(ctx, id, { parent: scene, dust: 0, ...o }), look); p.setProbe(probe); const casts = []; p.root.traverse((m) => { if (m.isMesh && m.castShadow) casts.push(m); }); const e = { p, node, casts, near: true, ...opt }; folk.push(e); return e; } catch (e) { console.warn('pad', id, e.message); return null; } };
  const OCH = [0.62, 0.40, 0.12], GRN = [0.16, 0.24, 0.17], GRY = [0.30, 0.32, 0.34], NAV = [0.09, 0.13, 0.22], SAND = [0.50, 0.43, 0.31];
  const [valve, hose, list, tea1, tea2, driver, high] = await Promise.all([
    mk('crew_03', { pos: b(-2.35, 171.25, 0), yaw: 0, anim: 'work' }, { cloth: OCH, hat: [0.75, 0.6, 0.1] }, 'pw_valve'), mk('crew_04', { pos: b(-8.05, 176.95, 0), yaw: -Math.PI / 2 - 0.1, anim: 'crouch_work' }, { cloth: GRY, hat: [0.75, 0.6, 0.1] }, 'pw_hose'),
    mk('crew_02', { pos: b(-4.6, 173.6, 0), yaw: 1.2, anim: 'clipboard' }, { cloth: null, hat: [0.75, 0.2, 0.08] }, 'pw_list'), mk('crew_01', { pos: b(3.16, 163.3, 0), yaw: -Math.PI / 2, seat: 0.46, anim: 'sit_table', drink: 'tea', table: 0.76 }, { cloth: GRN, hat: [0.8, 0.8, 0.78] }, 'pw_tea1'),
    mk('crew_02', { pos: b(5.28, 163.05, 0), yaw: Math.PI / 2 - 0.2, seat: 0.46, anim: 'sit' }, { cloth: SAND, hat: [0.2, 0.33, 0.5] }, 'pw_tea2'), mk('crew_04', { pos: [0, 0, 0], yaw: 0, seat: 0.27, anim: 'sit', look: false }, { cloth: NAV, hat: [0.8, 0.8, 0.78] }, 'pw_tug', { drives: true }), mk('crew_03', { pos: SC.toArray(), yaw: Math.PI / 2 - 0.15, anim: 'work', look: false }, { cloth: [0.55, 0.2, 0.06], hat: [0.8, 0.8, 0.78] }, 'pw_high', { up: true }),
  ]);
  // the one with the list goes from place to place and stands a while at each
  const stops = [[-4.6, 173.6, 1.2, []], [-0.6, 169.3, -0.5, [[-4.35, 170.3]]], [8.2, 169.2, 0.1, []], [2.6, 175.0, 0.4, [[13.5, 169.8], [13.4, 174.6]]], [-9.4, 175.4, -0.9, []]]; let at = 0, stay = 14, walking = false;
  const s = { u: 0.03, v: 0, wait: 0, h: 5.6, ht: 5.6, hw: 20, on: false, said: 0 }, P = V(0, 0, 0), T = V(0, 0, 0); let hum = null, up = null; const drive = (dt) => {
    path.getPointAt(s.u, P); path.getTangentAt(s.u, T); const dx = player.pos.x - P.x, dz = player.pos.z - P.z, ahead = dx * T.x + dz * T.z, side = Math.abs(dx * T.z - dz * T.x), stop = player.pos.y < 3 && ahead > -4.6 && ahead < 5.2 && side < 1.7, goal = stop ? 0 : 2.7; s.v += clamp(goal - s.v, -dt * 2.6, dt * 0.8); s.u = (s.u + s.v * dt / LEN) % 1; s.wait = stop && s.v < 0.05 ? s.wait + dt : 0;
    if (s.wait > 2.5 && s.said < 2 && !story.run) { s.wait = -30; story.cue({ who: 'Tug driver', text: ['No hurry. I have all the gas in the port and nowhere to be.', 'After you. I mean it.'][s.said++] }); }
    tug.position.set(P.x, 0, P.z); tug.rotation.y = Math.atan2(-T.x, -T.z); tug.updateMatrixWorld(true); hum?.setVolume?.(0.05 + 0.13 * s.v / 2.7, 0.2);
    if (driver) { const r = driver.p.root; r.position.set(0, 0.35, 0.12).applyMatrix4(tug.matrixWorld); r.rotation.y = tug.rotation.y + (driver.turn ||= r.rotation.y); } };
  raise(s.h);
  const inst = { root, colliders: set.colliders, dynamic: [tugCol, cartCol, scisCol], folk, state: s,
    enter() { s.on = true; drive(0); for (const e of folk) if (e.node) interact.add(e.p.root, { label: e.up ? 'Call up to him' : 'Talk', range: e.up ? 11 : 2.6, through: true, enabled: () => !e.drives || s.v < 0.1, onUse: () => story.talk(e.node, e.p) });
      const cup = box([0.3, 0.25, 0.3], b(4.5, 163.4, 0.88), root); interact.add(cup, { label: 'Pour yourself a tea', range: 2.2, through: true, onUse: () => { sfx('pour', { pos: b(4.2, 163.2, 0.9) }); ui.subtitle('', story.flag('suit.on') ? 'You look at the cup, and at the glass in front of your face. They think this is very funny.' : 'Strong enough to weld with. The red cup is nobody\'s, so it is yours.', 6); } });
      hum = sfx('lift_motor', { pos: tug, loop: true, vol: 0.12, rate: 1.9 }); },
    hide() { s.on = false; root.visible = false; folk.forEach((e) => { e.p.root.visible = false; }); set.colliders.forEach((c) => { c.visible = false; }); },
    exit() { try { hum?.stop?.(0.3); up?.stop?.(0.3); } catch { /* gone */ } folk.forEach((e) => { try { e.p.dispose?.(); } catch { /* gone */ } }); },
    update(dt, t, cam) {
      if (!s.on) return; const far = player.pos.z > -40 && player.pos.x < 24 || player.pos.y > 30; drive(dt); fm.uniforms.uT.value = t; fm.uniforms.uH.value = engine.H / (2 * Math.tan((engine.look?.fov || 68) * Math.PI / 360)); flakes.visible = !far;
      s.hw -= dt; if (s.hw < 0) { s.ht = s.ht > 4 ? 2.4 + Math.random() : 5 + Math.random() * 0.9; s.hw = 38 + Math.random() * 30; if (!far) { up = sfx('lift_motor', { pos: SC.toArray(), loop: true, vol: 0.2, rate: 1.3 }); } } const d = clamp(s.ht - s.h, -dt * 0.32, dt * 0.32); if (d) { s.h += d; raise(s.h); if (Math.abs(s.ht - s.h) < 0.002) { up?.stop?.(0.3); up = null; } } if (high) high.p.root.position.set(SC.x - 0.62, SC.y + s.h, SC.z + 0.02);
      if (list && !walking && !story.run) { stay -= dt; if (stay < 0) { at = (at + 1) % stops.length; const [x, y, yaw, via] = stops[at]; walking = true; list.p.walkTo([...via, [x, y]].map(([u, v]) => b(u, v, 0)), { speed: 1.05, then: 'clipboard' }).then((ok) => { walking = false; stay = 12 + Math.random() * 14; if (ok !== false) { list.p.face?.(yaw); list.p.play('clipboard', { fade: 0.5 }); } }); } }
      for (const e of folk) { const r = e.p.root, q = cam.position.distanceTo(r.position), near = q < 17; r.visible = q < (e.up || e.drives ? 110 : 75) && !far; if (near !== e.near) { e.near = near; e.casts.forEach((o) => { o.castShadow = near; }); } }
    },
    dispose() { set.dispose(); arm.geometry.dispose(); pin.geometry.dispose(); fg.dispose(); fm.dispose(); },
  };
  return inst;
}
