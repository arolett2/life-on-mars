// Your own body, seen from inside: what you wear under the suit, and the suit that goes on over it piece by piece.
//   const own = await createOwnBody(ctx, { scene, probe })      both bodies stand on one spot under the camera and share one pose
//   own.cut { legL, legR, body, armL, armR, gloveL, gloveR }     0 = off, 1 = worn; anything between is a sleeve or a leg on its way
//   own.follow(dt)     walks along with the player      own.pose = (reach, dt) => ...   arms by hand: reach('L', [x, y, z], fingers, thumb, elbow, weight, curl) in body space
// Body space: metres, +Z ahead, +X to the left, Y up from the floor.
import * as THREE from 'three';
import { cloneMaterial, applyProbe } from '../core/shading.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp;
const DOWN = 1000; // the bodies hang this far under their own group, so that the rule "nobody walks through people" does not push you away from yourself

function under(bone, name) { for (let b = bone; b && b.isBone; b = b.parent) if (b.name === name) return true; return false; }
// which vertices belong to the head: by bone for a person, by height for the suit, whose helmet hangs from the chest in one piece
function headOf(mesh, g, suit) {
  const n = g.attributes.position.count, h = new Uint8Array(n), P = g.attributes.position;
  if (suit) { const y0 = bound(mesh, 'Bip01_Neck').y + 0.045; for (let i = 0; i < n; i++) h[i] = P.getY(i) > y0 && P.getZ(i) > -0.215 ? 1 : 0; return h; }
  const si = g.attributes.skinIndex, sw = g.attributes.skinWeight, up = mesh.skeleton.bones.map((b) => b.name === 'Bip01_Neck' || under(b, 'Bip01_Head')); // the arms hang from the neck too
  for (let i = 0; i < n; i++) { let best = 0, w = -1; for (let k = 0; k < 4; k++) if (sw.getComponent(i, k) > w) { w = sw.getComponent(i, k); best = si.getComponent(i, k); } h[i] = up[best] ? 1 : 0; } return h;
}
// 1 for everything that moves with the hand: the glove and its cuff are one thing, the sleeve and its ring another
function markHands(mesh) {
  const g = mesh.geometry, n = g.attributes.position.count, a = new Float32Array(n), si = g.attributes.skinIndex, sw = g.attributes.skinWeight, is = mesh.skeleton.bones.map((b) => under(b, 'Bip01_L_Hand') || under(b, 'Bip01_R_Hand')); for (let i = 0; i < n; i++) { let k0 = 0, w = -1; for (let k = 0; k < 4; k++) if (sw.getComponent(i, k) > w) { w = sw.getComponent(i, k); k0 = si.getComponent(i, k); } a[i] = is[k0] ? 1 : 0; } return new THREE.BufferAttribute(a, 1);
}
function headless(mesh, suit) {
  const g = mesh.geometry, I = g.index.array, keep = [], h = headOf(mesh, g, suit); for (let t = 0; t < I.length; t += 3) if (!(h[I[t]] || h[I[t + 1]] || h[I[t + 2]])) keep.push(I[t], I[t + 1], I[t + 2]);
  const out = new THREE.BufferGeometry(); for (const k in g.attributes) out.setAttribute(k, g.attributes[k]); out.setAttribute('aHand', markHands(mesh)); out.setIndex(new THREE.BufferAttribute(new I.constructor(keep), 1)); out.boundingSphere = new THREE.Sphere(V(0, 0, 0), 9); return { geo: out, tris: keep.length / 3 };
}
// where the joints were when the model was bound, in the units of its vertices
function bound(mesh, name) { const i = mesh.skeleton.bones.findIndex((b) => b.name === name); return i < 0 ? null : V(0, 0, 0).setFromMatrixPosition(mesh.skeleton.boneInverses[i].clone().invert()).applyMatrix4(mesh.bindMatrixInverse); }

function cutPatch(mesh, m, U, inner = false) { // inner: the layer below, which goes away where the suit already covers it
  const J = (n) => bound(mesh, 'Bip01_' + n), sh = J('L_UpperArm'), ha = J('L_Hand'), pe = J('Pelvis'), ne = J('Neck'), fo = J('L_Foot'), was = m.onBeforeCompile, key = m.customProgramCacheKey; const f = (x) => x.toFixed(5), unit = (ne.y - fo.y) / 1.42, pack = !inner && /hard|decal/.test(mesh.userData.part); // chest pack and collar come last, from below
  m.onBeforeCompile = function (s, r) {
    was.call(this, s, r); Object.assign(s.uniforms, U);
    const side = `float ownS = step(0., position.x); vec2 ownA = vec2(${f(Math.abs(sh.x))}, ${f(sh.y)}), ownB = vec2(${f(Math.abs(ha.x) - Math.abs(sh.x))}, ${f(ha.y - sh.y)}), ownP = vec2(abs(position.x), position.y) - ownA; float ownT = dot(ownP, ownB) / dot(ownB, ownB), ownArm = max(aHand, step(.12, ownT) * step(length(ownP - ownB * ownT), ${f(0.125 * unit)})); ownT = aHand > .5 ? max(ownT, .97) : min(ownT, .93);
      float ownY = (position.y - ${f(fo.y)}) / ${f(ne.y - fo.y)}, ownLeg = max(mix(uCutL.y, uCutL.x, ownS), uCutL.z), ownSl = mix(uCutA.y, uCutA.x, ownS), ownGl = mix(uCutA.w, uCutA.z, ownS); vOwn = vec4(ownT, ownY, ownArm, ownS); ${pack ? `if (ownArm < .5 && ownY > .62) { vOwn.y = uCutL.w > .001 ? -9. : 9.; transformed.y -= (1. - uCutL.w) * ${f(0.42 * unit)}; transformed.z += (1. - uCutL.w) * ${f(0.1 * unit)}; }` : ''}
      float ownE = mix(ownY - ownLeg, ownT - ownSl, ownArm); ${inner ? '' : `transformed += objectNormal * ${f(0.02 * unit)} * exp(-ownE * ownE * 900.) * step(ownLeg, .97);`}`;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aHand; uniform vec4 uCutL; uniform vec4 uCutA; uniform float uHide; varying vec4 vOwn;').replace('#include <begin_vertex>', '#include <begin_vertex>\n' + side);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uCutL; uniform vec4 uCutA; uniform float uHide; varying vec4 vOwn;').replace('void main() {', `void main() {
      { bool L = vOwn.w > .5; if (vOwn.z < .5 && vOwn.y > uHide && vOwn.y < 5.) discard; if (vOwn.z > .5) { ${inner ? 'if (vOwn.x < (L ? uCutA.x : uCutA.y) - .04 || vOwn.x > (L ? uCutA.z : uCutA.w) + .05) discard; } else if (vOwn.y < max(L ? uCutL.x : uCutL.y, uCutL.z) - .02) discard;' : 'if (vOwn.x > (L ? uCutA.x : uCutA.y) && vOwn.x < (L ? uCutA.z : uCutA.w)) discard; } else if (vOwn.y > max(L ? uCutL.x : uCutL.y, uCutL.z)) discard;'} }`);
  }; m.customProgramCacheKey = () => key.call(m) + 'own' + inner + pack;
}

export async function createOwnBody(ctx, { scene, probe, color = '#c9632c', under: base = 'crew_04', suit = 'suited_02' }) {
  const { player, engine, people } = ctx, group = new THREE.Group(); group.name = 'own_body'; scene.add(group);
  const at = [0, -DOWN, 0], [a, b] = await Promise.all([people.spawnPerson(ctx, base, { parent: group, pos: at, shadow: false, anim: 'idle_neutral_01' }), people.spawnPerson(ctx, suit, { parent: group, pos: at, shadow: false, anim: 'idle_neutral_01', dust: 0 })]);
  const U = { uCutL: { value: new THREE.Vector4(0, 0, 0, 0) }, uCutA: { value: new THREE.Vector4(0, 0, 9, 9) }, uHide: { value: 9 } }, cut = { legL: 0, legR: 0, body: 0, armL: 0, armR: 0, gloveL: 0, gloveR: 0, pack: 0 }, geos = [], tint = new THREE.Color(color);
  for (const m of a.meshes) { m.frustumCulled = false; m.castShadow = false; if (m.userData.part !== 'body') { m.visible = false; m.userData.never = 1; continue; } const h = headless(m); geos.push(h.geo); m.geometry = m.userData.nearGeo = h.geo; m.userData.farGeo = null; const c = cloneMaterial(m.userData.baseMat); cutPatch(m, c, U, true); m.material = m.userData.baseMat = c; }
  for (const m of b.meshes) {
    m.frustumCulled = false; m.castShadow = false; m.userData.full = { geometry: m.geometry, material: m.userData.baseMat }; const h = headless(m, true); if (!h.tris) { m.visible = false; m.userData.never = 1; continue; } const cast = m.geometry;
    if (m.userData.part !== 'visor' && m.userData.part !== 'decal') { const s = new THREE.SkinnedMesh(cast, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); s.bind(m.skeleton, m.bindMatrix); s.castShadow = true; s.frustumCulled = false; s.userData.part = 'own-shadow'; s.name = 'shadow_own'; s.visible = false; m.parent.add(s); (b.casts ||= []).push(s); }
    geos.push(h.geo); m.geometry = m.userData.nearGeo = h.geo; m.userData.farGeo = null; const c = cloneMaterial(m.userData.baseMat); if (m.userData.part === 'fabric') { c.color.copy(tint); } cutPatch(m, c, U); m.material = m.userData.baseMat = c;
  }
  for (const p of [a, b]) { p.setLod = () => {}; p.lookAt(false); if (probe) p.setProbe(probe); }
  b.meshes.forEach((m) => { m.material.userData.uDust = { value: 0 }; });
  const O = { group, a, b, cut, pose: null, on: false, lead: 0.1, bend: 0, lift: [0, 0], yaw: 0, shown: false };
  // one pose for both: the lower layer leads, the suit copies
  let mv = 0, phase = 0; const reach = (Q, P, dt) => { if (O.bend > 0.002 || O.lift[0] > 0.002 || O.lift[1] > 0.002) { // bent over: the hips go back, the feet stay, one of them may be lifted into its boot
      const b = O.bend; a.fk(Q, P); const feet = ['L', 'R'].map((s) => { const f = a.ix[s + ' Foot']; return { s, t: a.X[f].clone(), q: a.W[f].clone() }; }); P[2] -= 0.24 * b; P[1] -= 0.05 * b; for (const [n, k] of [['Pelvis', 0.25], ['Spine', 0.25], ['Spine1', 0.3], ['Spine2', 0.25]]) a.rot(Q, P, n, 1, 0, 0, b * k);
      feet.forEach((f, i) => { const k = O.lift[i]; f.t.x += (i ? -0.02 : 0.02) * k; f.t.y += 0.42 * k; f.t.z += 0.16 * k; a.legIK(Q, P, f.s, f.t, f.q.premultiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), 0.5 * k))); }); } a.fk(Q, P); if (O.pose) O.pose((side, g, f, t, pole, w = 1, curl = 0.5) => a.hand(Q, P, side, g, f, t, pole, w, curl), dt, Q, P); };
  for (const p of [a, b]) p.move = () => { p.root.rotation.y = 0; p.rate = p.walkOwn || 1; };
  a.gaze = (dt) => { reach(a.Q, a.pos, dt); }; b.gaze = () => { b.Q.set(a.Q); b.pos[0] = a.pos[0]; b.pos[1] = a.pos[1]; b.pos[2] = a.pos[2]; };
  Object.assign(O, {
    show(v) { O.shown = v; group.visible = v; }, get bare() { return !(cut.legL >= 1 && cut.legR >= 1 && cut.body >= 1 && cut.gloveL >= 1 && cut.gloveR >= 1); },
    wear(k = 1) { for (const q in cut) cut[q] = k; }, // everything at once: whoever comes in already dressed
    // the body stands a hand's breadth behind the eyes, turns after them, and walks when they walk
    follow(dt, { floor = player.pos.y, still = false } = {}) {
      const c = engine.camera, v = Math.hypot(player.vel.x, player.vel.z), want = player.yaw, d = Math.atan2(Math.sin(want - O.yaw), Math.cos(want - O.yaw)), lim = v > 0.3 ? 0.05 : 0.28; O.yaw += Math.abs(d) > lim ? (d - Math.sign(d) * lim) * (1 - Math.exp(-dt * 9)) : 0; if (Math.abs(d) > 2.6) O.yaw = want;
      mv += ((still ? 0 : v) - mv) * (1 - Math.exp(-dt * 8)); const walk = mv > 0.25; if (walk !== O.walking) { O.walking = walk; for (const p of [a, b]) p.play(walk ? 'walk_neutral_01' : 'idle_neutral_01', { fade: 0.25 }); }
      const back = Math.sin(player.yaw) * player.vel.x + Math.cos(player.yaw) * player.vel.z > 0.2 ? -1 : 1; for (const p of [a, b]) p.walkOwn = walk ? back * clamp(mv / 1.35, 0.4, 2.4) : 1; void phase;
      const lead = O.lead + clamp(-player.pitch, 0, 1.5) * 0.05 + clamp((-player.pitch - 0.95) / 0.55, 0, 1) * 0.13; group.position.set(c.position.x + Math.sin(O.yaw) * lead, floor + DOWN, c.position.z + Math.cos(O.yaw) * lead); group.rotation.y = O.yaw; O.apply();
    },
    // for scenes that hold the camera themselves
    stand(x, y, z, yaw) { O.yaw = yaw; group.position.set(x, y + DOWN, z); group.rotation.y = yaw; O.apply(); },
    apply() {
      const k = (x, lo, hi) => (x <= 0 ? -1 : x >= 1 ? 9 : lo + (hi - lo) * x); U.uCutL.value.set(k(cut.legL, 0.0, 0.66), k(cut.legR, 0.0, 0.66), cut.body <= 0 ? -1 : cut.body >= 1 ? 9 : 0.6 + 0.42 * cut.body, cut.pack); if (cut.body < 1) { if (cut.legL >= 1) U.uCutL.value.x = 0.66; if (cut.legR >= 1) U.uCutL.value.y = 0.66; }
      U.uCutA.value.set(cut.armL <= 0 ? 0 : cut.armL * 0.95, cut.armR <= 0 ? 0 : cut.armR * 0.95, cut.gloveL <= 0 ? 9 : 1.6 - 0.65 * cut.gloveL, cut.gloveR <= 0 ? 9 : 1.6 - 0.65 * cut.gloveR);
      const any = Object.values(cut).some((x) => x > 0); b.root.visible = any; a.root.visible = O.bare; (b.casts || []).forEach((s) => { s.visible = !O.bare; }); if (O.dam) O.dam.visible = cut.body >= 1;
    },
    toWorld(p) { return a.inner.localToWorld(V(...p)); }, toBody(v) { return a.inner.worldToLocal(v.clone()); },
    dispose() { a.dispose(); b.dispose(); geos.forEach((g) => g.dispose()); b.casts?.forEach((s) => s.material.dispose()); b.meshes.forEach((m) => { m.material.dispose?.(); }); O.cap.geometry.dispose(); O.dam.geometry.dispose(); group.removeFromParent(); },
  });
  // the eyes of this body, in body space: they go with the neck
  const eye0 = V(0, 0.16, 0.1); O.eye = () => eye0.clone().applyAxisAngle(V(1, 0, 0), O.bend * 1.0).add(a.X[a.ix.Neck]);
  // a point on the leg, k = 0 at the ankle, 1 at the hip, wherever the leg is now
  O.onLeg = (s, k) => { const F = a.X[a.ix[s + ' Foot']], K = a.X[a.ix[s + ' Calf']], T = a.X[a.ix[s + ' Thigh']]; return k < 0.5 ? F.clone().lerp(K, k * 2) : K.clone().lerp(T, k * 2 - 1); };
  { const cap = new THREE.Mesh(new THREE.SphereGeometry(0.092, 20, 12).scale(1, 0.45, 1), new THREE.MeshStandardMaterial({ color: 0x2b3340, roughness: 0.95 })), n = a.bones[a.ix.Neck]; cap.quaternion.copy(a.restW[a.ix.Neck]).invert(); n.add(cap); if (probe) applyProbe(cap, probe, 1); O.cap = cap; } // an undershirt closes the neck
  { // and the suit has a dam of black rubber between its ring and you: from above you look at that, not into a hollow suit
    const m = b.meshes.find((x) => x.userData.part === 'hard') || b.meshes[0], full = m.userData.full || m, A = (full.geometry || m.geometry).attributes.position, bi = m.skeleton.bones.findIndex((x) => x.name === 'Bip01_Neck'), n = bound(m, 'Bip01_Neck'), box = new THREE.Box3(), v = V(0, 0, 0);
    for (let i = 0; i < A.count; i++) { v.fromBufferAttribute(A, i); if (v.y > n.y - 0.02 && v.y < n.y + 0.045 && Math.abs(v.x) < 0.24 && v.z > -0.215 && v.z < 0.3) box.expandByPoint(v); }
    const c = box.getCenter(V(0, 0, 0)), h = box.getSize(V(0, 0, 0)), geo = new THREE.LatheGeometry([[0.04, -0.05], [0.4, -0.06], [0.7, -0.045], [0.93, -0.012]].map(([x, y]) => new THREE.Vector2(x, y)), 40).scale(h.x / 2, 1, h.z / 2).translate(c.x, box.max.y - 0.012, c.z).applyMatrix4(m.skeleton.boneInverses[bi]);
    const dam = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.8, side: THREE.DoubleSide })); m.skeleton.bones[bi].add(dam); if (probe) applyProbe(dam, probe, 1); O.dam = dam; O.damSize = [box.min.toArray(), box.max.toArray()]; }
  O.show(false); return O;
}

// The helmet as a thing in the hands: the parts of the suit that move with the head, taken out of the model once and standing at the neck ring.
export function createHelmet(own, probe) {
  const g = new THREE.Group(); g.name = 'own_helmet'; 
  for (const m of own.b.meshes) { const F = m.userData.full, A = F.geometry.attributes, I = F.geometry.index.array, out = [], h = headOf(m, F.geometry, true);
    for (let t = 0; t < I.length; t += 3) if (h[I[t]] && h[I[t + 1]] && h[I[t + 2]]) out.push(I[t], I[t + 1], I[t + 2]); if (!out.length) continue; const head = bound(m, 'Bip01_Head'), foot = bound(m, 'Bip01_L_Foot'), unit = 1.49 / (head.y - foot.y), geo = new THREE.BufferGeometry(); for (const k in A) if (!/^skin/.test(k)) geo.setAttribute(k, A[k]); geo.setIndex(new THREE.BufferAttribute(new I.constructor(out), 1));
    geo.boundingSphere = new THREE.Sphere(head.clone(), 1); const q = new THREE.Mesh(geo, F.material); q.scale.setScalar(unit); q.position.copy(head).multiplyScalar(-unit); q.frustumCulled = false; g.add(q); }
  if (probe) applyProbe(g, probe, 1); g.visible = false; return g;
}

// The edge of the helmet as you see it from inside: a soft seal and a sliver of shell, hung on the camera, a moment behind the head when you turn.
export function createRim(ctx, scene, probe) {
  const N = 72, prof = [[0.0, -0.02], [0.012, -0.012], [0.02, 0.0], [0.026, 0.012], [0.12, 0.03]], P = [], I = [], U = [], g = new THREE.BufferGeometry(), z = -0.17, hw = 1.335, hh = 0.765, e = 2 / 3.1, pw = (v) => Math.sign(v) * Math.abs(v) ** e;
  for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, c = pw(Math.cos(a)), s = pw(Math.sin(a)); prof.forEach(([o, d], j) => { P.push(c * (hw * -z + o), s * (hh * -z + o) + 0.0015, z + d); U.push(i / 6, j / 4); }); }
  const M = prof.length; for (let i = 0; i < N; i++) for (let j = 0; j < M - 1; j++) { const a = i * M + j, b = a + M; I.push(a, a + 1, b, b, a + 1, b + 1); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x0a0b0d, roughness: 0.9, side: THREE.DoubleSide })), last = new THREE.Quaternion(), d = new THREE.Quaternion(), off = V(0, 0, 0), t = V(0, 0, 0); m.frustumCulled = false; m.receiveShadow = true; m.visible = false; m.name = 'own_rim'; scene.add(m); if (probe) applyProbe(m, probe, 0.4);
  return { mesh: m, update(lid, cam, dt, fov = 68) {
    m.visible = lid > 0.02; if (!m.visible) return; d.copy(last).invert().multiply(cam.quaternion); last.copy(cam.quaternion); const v = dt > 0 ? 1 / dt : 0; t.set(clamp(-d.y * v * 0.0022, -0.006, 0.006), clamp(d.x * v * 0.0022, -0.005, 0.005) + (1 - lid) * 0.16, 0); off.lerp(t, 1 - Math.exp(-dt * 9));
    const k = Math.tan(fov * Math.PI / 360) / Math.tan(34 * Math.PI / 180), w = k * cam.aspect / 1.7778; m.scale.set(w, k, 1); m.quaternion.copy(cam.quaternion); m.position.copy(off).applyQuaternion(cam.quaternion).add(cam.position); m.updateMatrixWorld(true);
  }, dispose() { m.removeFromParent(); g.dispose(); m.material.dispose(); } };
}
