// What stands about on the plain outside the landed ship and is not part of the photograph behind the glass (plain.js): the three of the pad crew at their work,
// and the rover, on the very spot where it was left. Also the dust that the landing has laid on the flight deck's windows.
import * as THREE from 'three';
import { cloneMaterial } from '../../core/shading.js';
import { loadSet } from '../../core/set.js';
const EYE = new THREE.Vector3(0, 10.8, 300), REF = new THREE.Vector3(0, 1.16, 4.2); // the point of the Mars scene the photograph was taken from, and the same point aboard
const CREW = [['suited_01', -18.0, 0.1, 295.6, -16.9, 294.6, 'clipboard'], ['suited_02', -16.7, 0.1, 294.4, -18.0, 295.5, 'talk'], ['suited_03', 20.2, 0, 290.6, 21.3, 291.9, 'crouch_work']]; // as in mars.js
const NEW = { rover: [10, 264, 0.18], stand: [0.01, 0, 0] }, FAR = 260;

export function createYard(ctx, plain, set) {
  const root = new THREE.Group(), own = [], people = []; root.name = 'yard'; root.visible = false; let rover = null, probe = null, hour = '', job = null, spot = null, dead = false;
  // soft shadows on the ground: the cabin's sun draws its map for the cabin only
  const cv = document.createElement('canvas'); cv.width = 32; cv.height = 256; { const g = cv.getContext('2d'); for (let y = 0; y < 256; y++) { const k = y / 255, soft = 0.12 + 0.75 * k, a = 0.62 * Math.min(1, k * 14) * (1 - k ** 2.2); for (let x = 0; x < 32; x++) { const e = Math.abs(x - 15.5) / 16, s = THREE.MathUtils.smoothstep(1 - e, 0, soft); g.fillStyle = `rgba(0,0,0,${a * s})`; g.fillRect(x, y, 1, 1); } } }
  const tex = new THREE.CanvasTexture(cv), shade = new THREE.MeshBasicMaterial({ map: tex, color: 0x120a06, transparent: true, depthWrite: false, fog: false }), flat = new THREE.PlaneGeometry(1, 1); flat.rotateX(-Math.PI / 2); flat.translate(0, 0, 0.5); own.push(tex, shade, flat);
  const shadow = (x, y, z, w, h) => { const m = new THREE.Mesh(flat, shade); m.position.set(x, y + 0.03, z); m.userData.of = [w, h]; m.renderOrder = -5; root.add(m); return m; };
  async function light() { // ground and sky of this hour, as the photograph shows them, light the figures
    if (hour === plain.hourName && probe) return; hour = plain.hourName; const s = new THREE.Scene(), m = plain.mesh.clone(); m.visible = true; s.add(m); const old = probe; probe = await ctx.engine.captureProbe(s, { pos: [0, 0, 0], size: 64, near: 0.1, far: 12000 }); m.removeFromParent();
    const L = Math.hypot(plain.dir.x, plain.dir.z), tan = plain.dir.y / L, turn = Math.atan2(-plain.dir.x, -plain.dir.z); root.children.forEach((o) => { if (!o.userData.of) return; const [w, h] = o.userData.of; o.rotation.y = turn; o.scale.set(w, 1, Math.min(h / tan, 17)); });
    people.forEach((p) => p.setProbe?.(probe)); if (rover) rover.set.root.traverse((o) => { if (o.isMesh) { o.material.envMap = probe.texture; o.material.envMapIntensity = 1; } }); old?.dispose(); }
  async function fill() {
    for (const [id, x, y, z, tx, tz, anim] of CREW) try { const p = await ctx.people?.spawnPerson?.(ctx, id, { pos: [x, y, z], yaw: Math.atan2(-(tx - x), -(tz - z)), anim, parent: root, ground: () => y }); if (p?.root) { people.push(p); shadow(x, y, z, anim === 'crouch_work' ? 1.0 : 0.8, anim === 'crouch_work' ? 1.1 : 1.85); p.root.traverse((o) => { o.castShadow = false; }); } } catch (e) { console.warn('yard: ' + e.message); }
    const mats = new Map(), local = { ...ctx, mats: { preload: (n) => ctx.mats.preload(n), getMat: (n) => { if (!mats.has(n)) { const c = cloneMaterial(ctx.mats.getMat(n, { local: true })); mats.set(n, c); own.push(c); } return mats.get(n); } } }, s = await loadSet(ctx.assetURL('sets/mars_rover.glb'), local), g = new THREE.Group(); g.name = 'yard_rover'; g.add(s.root);
    ['fl', 'fr', 'rl', 'rr'].forEach((n, i) => { const o = s.byName['DYN_w_' + n]; if (o) o.position.set(i % 2 ? 1.02 : -1.02, 0.46, i < 2 ? -1.18 : 1.18); }); s.root.traverse((o) => { o.castShadow = false; }); if (s.byName.DYN_screen) s.byName.DYN_screen.visible = false; root.add(g); rover = { g, set: s, shadow: shadow(0, 0, 0, 2.9, 1.75) };
  }
  // ---- dust on the panes: it slides down the glass as she stands and gathers at the lower edge
  const film = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, uniforms: { uC: { value: new THREE.Color() }, uSun: { value: new THREE.Vector3() }, uS: { value: new THREE.Color() } },
    vertexShader: 'varying vec3 vP, vV; varying vec3 vN; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vV = w.xyz - cameraPosition; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vP, vV, vN; uniform vec3 uC, uSun, uS; float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
    void main(){ vec3 t = normalize(cross(vec3(0., 0., 1.), vN) + 1e-4); vec2 q = vec2(dot(vP, t), vP.z * .8 - vP.y * .35); float big = n(q * 2.6 + 3.) * .6 + n(q * 6.3 + 9.) * .4, run = n(vec2(q.x * 19. + big * 3., q.y * 3.6)) * .5 + n(q * 17.) * .5, grit = smoothstep(.80, .97, n(q * 420.)) * .5 + smoothstep(.72, .95, n(q * 150.)) * .35;
      float a = smoothstep(.34, .86, big * .72 + run * .34); a = a * (.20 + .22 * run) + grit * (.08 + .34 * a) + .02; float mu = max(dot(normalize(vV), uSun), 0.); vec3 c = vec3(.80, .56, .37) * (uC + uS * (.12 + .9 * pow(mu, 6.))); gl_FragColor = vec4(c, clamp(a, 0., .5)); }` });
  film.onBeforeCompile = () => {}; own.push(film); const films = []; set.root.traverse((o) => { if (o.isMesh && /^glass/.test(o.material.name || '')) { const b = new THREE.Box3().setFromObject(o); if (b.max.z < 0.05) films.push(o); } });
  const sheets = films.map((o) => { const m = new THREE.Mesh(o.geometry, film); m.renderOrder = 3; m.visible = false; o.add(m); return m; });
  return {
    root, get rover() { return rover; }, people, ready: null,
    // phase 'landed' or 'home': everything takes its place; any other: away with it
    async set(phase, kept) { const here = phase === 'landed' || phase === 'home'; sheets.forEach((m) => { m.visible = here; }); spot = here ? kept || NEW : null; EYE.x = plain.spot[0]; EYE.z = plain.spot[1]; if (!here) { root.visible = false; return; } job ||= fill(); await job; await plain.load(plain.hourName); if (dead || !spot) return; await light(); if (dead || !spot) return;
      const [x, z, yaw] = spot.rover, st = spot.stand, near = !!st && Math.hypot(x - EYE.x, z - EYE.z) < FAR; if (rover) { rover.g.visible = rover.shadow.visible = near; if (near) { rover.g.position.set(x, st[0], z); rover.g.rotation.set(st[1], yaw, st[2], 'YXZ'); rover.shadow.position.set(x, st[0] + 0.04, z); } } },
    update(att, seen) { root.visible = !!spot && seen; if (seen || spot) { const s = plain.sky; film.uniforms.uC.value.copy(s.ambient).multiplyScalar(0.85); film.uniforms.uS.value.copy(s.sunColor).multiplyScalar(s.sunIntensity * 0.10); film.uniforms.uSun.value.copy(plain.dir).applyQuaternion(att.quaternion); } if (!root.visible) return; root.quaternion.copy(att.quaternion); root.position.copy(EYE).applyQuaternion(att.quaternion).negate().add(REF); },
    dispose() { dead = true; people.forEach((p) => p.dispose?.()); rover?.set.dispose(); probe?.dispose(); own.forEach((x) => x.dispose()); root.removeFromParent(); },
  };
}
