// Everything beyond the glass. One group that turns against the ship's attitude and holds sky, stars, planets, ground, dust and fire.
import * as THREE from 'three';
import * as space from '../../lib/space.js';
import { basePatch, cloneMaterial } from '../../core/shading.js';
import { createSeatView } from '../launch/seatview.js';
import { SUN } from '../launch/stage.js';
import { createCloudRush } from '../launch/cloudrush.js';
import { createPlain } from './plain.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), smooth = THREE.MathUtils.smoothstep, lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp;
const make = (f, ...a) => { try { const o = f(...a); if (!o?.object3D) throw new Error('no object'); return o; } catch (e) { console.warn('space: ' + e.message); return { object3D: new THREE.Group(), ready: Promise.resolve(), update() {}, set() {}, dispose() {}, light: 0, lightColor: new THREE.Color(1, 0.5, 0.2) }; } };

// a shell of moving stuff round the ship (dust, ground cloud); the cabin walls hide it, the windows do not
function veil() {
  const u = { uT: { value: 0 }, uK: { value: 0 }, uC: { value: new THREE.Color() }, uSun: { value: V(0, 1, 0) }, uFlow: { value: 1 } };
  const m = new THREE.ShaderMaterial({ uniforms: u, side: THREE.BackSide, transparent: true, depthWrite: false, vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 vD; uniform float uT, uK, uFlow; uniform vec3 uC, uSun;
      float h(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
      float n(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(mix(h(i), h(i+vec3(1,0,0)), f.x), mix(h(i+vec3(0,1,0)), h(i+vec3(1,1,0)), f.x), f.y), mix(mix(h(i+vec3(0,0,1)), h(i+vec3(1,0,1)), f.x), mix(h(i+vec3(0,1,1)), h(i+vec3(1,1,1)), f.x), f.y), f.z); }
      float fb(vec3 p){ return n(p) * .5 + n(p * 2.1 + 3.) * .27 + n(p * 4.4 + 7.) * .15 + n(p * 9.1) * .08; }
      void main(){ vec3 d = normalize(vD); vec3 q = vec3(d.xz / (abs(d.y) * .6 + .55) * 2.4, d.y * 3.2); q.z -= uT * 2.6 * uFlow; q.xy *= 1. - .10 * sin(uT * .7); float a = fb(q + fb(q * 1.7) * 1.3), b = fb(q * 2.3 + vec3(0., 0., -uT * 2.));
        float low = smoothstep(.62, -.25, d.y); float k = clamp(uK * (1.25 * low + .55) * 1.45 + (a - .5) * 1.5 * min(1., uK * 2.) * (1. - uK * .5) - (1. - uK) * .35, 0., 1.) * smoothstep(0., .06, uK);
        float lit = .55 + .55 * a + .25 * (b - .5) + .5 * pow(max(dot(d, uSun), 0.), 3.); gl_FragColor = vec4(uC * lit, k); }` });
  m.onBeforeCompile = () => {}; const mesh = new THREE.Mesh(new THREE.SphereGeometry(9, 48, 32), m); mesh.renderOrder = 50; mesh.position.set(0, 1.2, 1); return { mesh, u };
}

// ship: the ship scene, shell: the meshes that close the cabin off from outside (they have holes at the windows)
const LAUNCH_SKY = { clouds: 0.10, cirrus: 0.20, haze: 2.2, dawn: 0, alto: 0, veil: 0.34 }, HOME_SKY = { veil: 0, clouds: 0.3, cirrus: 0.10, haze: 1, dawn: 0.8, alto: null };
export function createOutside(ctx, S, ship, shell) {
  const object3D = new THREE.Group(), att = new THREE.Group(); object3D.add(att); // att carries the inverse of the ship's attitude
  const sunL = V(1, 0.05, 0), sunW = V(1, 0, 0), res = { color: new THREE.Color(1, 1, 1), intensity: 0, dir: sunW, glow: 0, glowColor: new THREE.Color() };
  const stars = make(space.createStarfield, { brightness: 1 }), earth = make(space.createPlanet, 'earth', { radius: 1, quality: 'high' }), mars = make(space.createPlanet, 'mars', { radius: 1, quality: 'high' });
  const esky = make(space.createEarthSky, { sunDir: V(1, 0.07, 0.1), altitude: 0, clouds: 0.3, cirrus: 0.10, cloudMode: 'live', region: true }), msky = make(space.createMarsSky, { sunDir: V(0.6, 0.42, -0.55), dust: 1 });
  const plasma = make(space.createPlasma, { width: 3.2, height: 1.5, depth: 1.4 }), v = veil(), rush = createCloudRush(); object3D.add(rush.mesh); plasma.object3D.position.set(0, 1.5, -2.95); object3D.add(plasma.object3D, v.mesh);
  att.add(stars.object3D, earth.object3D, mars.object3D, esky.object3D, msky.object3D);
  const earthG = earthGround(ctx), tower = launchTower(ctx); att.add(earthG.root, tower.root); tower.root.visible = false; earthG.root.visible = false;
  const plain = createPlain(ctx); att.add(plain.mesh); const seat = createSeatView(ctx, ship, esky, shell); // launch: the real spaceport behind the glass
  let see = -1, seen = -1, mode = 'launch', day = 0, skyAlt = -1, drift = 0, fogAt = null, fogAlt = -9, fogL = null; const vis = () => ({ stars: stars.object3D, earth: earth.object3D, mars: mars.object3D, esky: esky.object3D, msky: msky.object3D });
  const show = (...n) => { for (const [k, o] of Object.entries(vis())) o.visible = n.includes(k); };
  const DAYS = { // where things hang in ship axes: planet direction, angular radius (deg), sun direction, sway
    3: { p: 'earth', dir: V(1, -0.03, 0.36), ang: 13, sun: V(0.46, 0.62, -0.52), face: [12, 20] },
    97: { p: null, sun: V(-0.10, 0.30, -0.95) },
    201: { p: 'mars', dir: V(1, -0.05, 0.10), ang: 15, sun: V(0.42, 0.52, -0.74), face: [-10, -70] },
    402: { p: 'earth', dir: V(1, 0.04, 0.05), ang: 17, sun: V(0.45, 0.45, 0.77), face: [25, 60] },
  };
  function scene(phase, d) {
    plain.mesh.visible = false; seat.release(); esky.uniforms.uReg.value = phase === 'launch' ? 1 : 0; mode = phase; day = d; see = -1; drift = 0; skyAlt = -1; earthG.root.visible = tower.root.visible = false; v.u.uK.value = 0;
    if (phase === 'launch') { show('esky'); sunL.copy(SUN); esky.set({ sunDir: sunL, altitude: 0, ...LAUNCH_SKY }); if (seat.stage) { seat.take(); return; } tower.root.visible = true; try { tower.env(esky.envMap(ctx.engine)); } catch (err) { console.warn('tower light: ' + err.message); } }
    if (phase === 'reentry') { show('esky'); sunL.set(0.62, 0.36, -0.70).normalize(); esky.set({ sunDir: sunL, altitude: 0.02, ...HOME_SKY }); try { earthG.env(esky.envMap(ctx.engine)); } catch (err) { console.warn('earth light: ' + err.message); } esky.set({ altitude: 330 }); }
    if (phase === 'transit') { const D = DAYS[day] || DAYS[97]; show('stars', ...(D.p ? [D.p] : [])); sunL.copy(D.sun).normalize(); if (D.p) { const P = D.p === 'earth' ? earth : mars, dist = 400; P.object3D.position.copy(D.dir).normalize().multiplyScalar(dist); P.set({ radius: Math.sin(D.ang * Math.PI / 180) * dist, sunIntensity: 6, spin: 0.004 }); P.face?.(D.face[0], D.face[1], D.dir.clone().negate()); } }
    if (phase === 'landing' || phase === 'home') { show('msky'); msky.set({ sunDir: sunL.set(-0.9, 0.29, 0.33).normalize(), altitude: 160 }); } // only until the real ground is there: landing/land.js
    if (phase === 'landed') { show(); plain.mesh.visible = true; plain.site(ctx.story?.flag?.('landing.site'), ctx.story?.flag?.('landing.off')); plain.hour(S.el ?? 0.295); sunL.copy(plain.dir); }
    if (phase === 'above') { show('stars', 'mars'); sunL.set(-0.12, 0.60, -0.79).normalize(); const dir = V(1, -0.24, 0.10).normalize(); mars.object3D.position.copy(dir).multiplyScalar(400); mars.set({ radius: Math.sin(40 * Math.PI / 180) * 400, sunIntensity: 6, spin: 0.002 }); mars.face?.(-14, 137, dir.clone().negate()); }
  }
  const q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
  return {
    object3D, scene, seat, ready: Promise.all([stars.ready, earth.ready, mars.ready, esky.ready, msky.ready, plasma.ready]).catch(() => {}), land: null,
    update(dt, t, camera) {
      if (this.land) { object3D.visible = !this.land.on; if (this.land.on) return this.land.light(res, t); }
      e.set(S.pitch, S.yaw, S.roll, 'YXZ');
      if (S.phase === 'transit') { drift += dt; e.set(Math.sin(drift * 0.045) * 0.10, Math.sin(drift * 0.06 + 0.4) * 0.16, drift * 0.0025); } // a slow roll, so sunlight walks along the walls
      q.setFromEuler(e).invert(); att.quaternion.copy(q); att.updateMatrixWorld(true); sunW.copy(sunL).applyQuaternion(q).normalize();
      const sky = mode === 'launch' || mode === 'reentry' ? esky : mode === 'landing' || mode === 'home' ? msky : mode === 'landed' ? plain.sky : null;
      if (mode === 'landed') plain.update(camera, att, 0);
      if (sky) { const a = Math.max(0, S.alt); if (Math.abs(a - skyAlt) > Math.max(0.01, a * 0.004)) { skyAlt = a; sky.set({ altitude: a }); } sky.update(dt, t, camera); res.color.copy(sky.sunColor || c.set(0xffffff)); res.intensity = Math.min(7, sky.sunIntensity ?? 5) * (S.plasma > 0 ? 1 - 0.85 * S.plasma : 1) * (1 - 0.8 * S.dust); if (mode === 'launch' && a < 0.5) res.intensity *= 0.9; }
      else { { // eyes used to a lit cabin or to a sunlit planet see black out there; stars and the Milky Way come slowly when the lamps are off, and a few on the dim flight deck
          const D = mode === 'transit' ? DAYS[day] || DAYS[97] : null, k = D ? THREE.MathUtils.clamp(Math.max(camera.position.z < -0.1 ? 0.22 : 0, D.p ? 0.03 : 0.30, (S.dark || 0) * (D.p ? 0.7 : 1)), 0, 1) : 1; see += (k - see) * (dt > 0 && dt < 0.5 && see >= 0 ? 1 - Math.exp(-dt / 1.6) : 1); if (Math.abs(see - seen) > 0.004) { seen = see; stars.set({ brightness: see, milkyWay: see }); } }
        stars.update(dt, t, camera); earth.update(dt, t, camera); mars.update(dt, t, camera); res.color.setRGB(1, 0.965, 0.92); res.intensity = day === 97 ? 4 : 5; }
      earth.set({ sunDir: sunW }); mars.set({ sunDir: sunW });
      earthG.root.visible = mode === 'reentry' && S.alt < 9; if (earthG.root.visible) earthG.root.position.set(0, -(S.alt * 1000 - 20) - 2.2, -(S.range || 0));
      if (mode === 'launch') { const up = S.t > 0 && S.phase === 'ascent'; if (tower.root.visible) tower.update(t, up ? S.alt * 1000 : 0, S.thrust || 0, S.t); if (S.alt > 0.6) tower.root.visible = false; seat.update(dt, t, S); }
      // the cloud deck goes by in two breaths; after that only air
      const puff = S.phase === 'ascent' ? S.white || 0 : 0, dust = S.dust || 0;
      const gr = earthG.root.visible && sky ? earthG.root : null; res.fog = null; if (gr) { if (fogAt !== sky || Math.abs(fogAlt - S.alt) > 0.3) { fogAt = sky; fogAlt = S.alt; fogL = sky.fog?.(mode === 'reentry' ? 0.4 : 1.3); } if (fogL) { fogL.base = gr.position.y; res.fog = fogL; } } // air between us and the hills
      v.u.uT.value = t % 600; v.u.uK.value = dust; v.mesh.visible = v.u.uK.value > 0.004; v.u.uSun.value.copy(sunW); const am = msky.ambient || c; v.u.uC.value.setRGB(0.80, 0.47, 0.27).multiplyScalar(0.35 + 0.9 * ((am.r + am.g + am.b) / 3) + 0.10 * res.intensity); const burnt = mode === 'launch' ? 0.44 * (S.fire || 0) ** 1.3 : 0; rush.update(dt, t, Math.max(puff, burnt), burnt > puff ? 30 : clamp(S.vel || 0, 40, 190) * 0.55); if (burnt > puff) { rush.u.uL.value.copy(sunW); rush.u.uSun.value.setRGB(0.95, 0.80, 0.66).multiplyScalar(0.075 * res.intensity); rush.u.uSky.value.setRGB(0.20, 0.16, 0.14).addScalar(0.35 * (S.fire || 0) ** 3); } else if (puff > 0 && sky) { rush.u.uL.value.copy(sunW); const am = sky.ambient; rush.u.uSun.value.copy(res.color).lerp(c.setRGB(1, 1, 1), 0.45).multiplyScalar(0.105 * res.intensity); rush.u.uSky.value.setRGB(am.r, am.g, am.b).lerp(c.setRGB(1, 1, 1).multiplyScalar((am.r + am.g + am.b) / 3), 0.6).multiplyScalar(1.5); } if (puff > 0) res.intensity *= 1 - 0.8 * puff;
      const hot = Math.max(S.plasma || 0, (S.fire || 0) ** 1.5 * 0.95); const gas = mode === 'launch' ? 0 : hot; plasma.object3D.visible = gas > 0.004; plasma.set({ intensity: gas, flow: [0.1, 1] }); // staging leaves a wisp of burnt gas (the cloud above), not a fire on the nose
      plasma.update(dt, t, camera);
      // light that comes in from fire and dust
      if (hot > 0.01) { res.glow = (plasma.light || hot) * 7 * (0.8 + 0.2 * Math.sin(t * 31) * Math.sin(t * 17)); res.glowColor.copy(plasma.lightColor || c.setRGB(1, 0.42, 0.2)); }
      else if (mode === 'launch' && S.thrust > 0.05 && S.alt < 1.2) { const k = S.thrust * Math.exp(-Math.max(0, S.t) / 3.2), fl = 0.8 + 0.2 * Math.sin(t * 43) * Math.sin(t * 27.3), a = sky.ambient, al = a ? (a.r + a.g + a.b) / 3 : 0; res.glow = 2.2 * Math.min(1, al * 1.2) + 5.5 * k * fl; res.glowColor.setRGB(1, 0.55, 0.26); if (a) res.glowColor.lerp(c.copy(a).multiplyScalar(1 / Math.max(a.r, a.g, a.b, 1e-3)), 1 - k); } // the pad burns underneath and the tower throws it back in
      else if (S.dust > 0.05) { res.glow = 1.4 * S.dust; res.glowColor.setRGB(1, 0.62, 0.38); }
      else if (sky) { const a = sky.ambient; res.glow = 2.2 * Math.min(1, ((a?.r || 0) + (a?.g || 0) + (a?.b || 0)) / 3 * 1.2) * (S.alt < 60 ? 1 : 0.4); if (a) res.glowColor.copy(a).multiplyScalar(1 / Math.max(a.r, a.g, a.b, 1e-3)); }
      else res.glow = 0;
      return res;
    },
    plain, dispose() { plain.dispose(); seat.dispose(); [stars, earth, mars, esky, msky, plasma].forEach((o) => o.dispose()); earthG.dispose(); tower.dispose(); rush.dispose(); v.mesh.geometry.dispose(); v.mesh.material.dispose(); },
  };
}

// The launch tower on the port side: columns, floors, braces, a swung-back access arm, lamps; and ice that falls off the tanks when the engines light.
// Its frame is the world's (y up): the ship stands on its tail beside it, so from the seat the tower runs away over the nose.
function launchTower(ctx) {
  const T = THREE, root = new T.Group(), tw = new T.Group(), own = [], mats = [], m = new T.Matrix4(), q = new T.Quaternion(), get = (n, o) => { const c = cloneMaterial(ctx.mats.getMat(n, { local: true, ...o })); mats.push(c); return c; }, red = get('metal_painted@9A3A26', { wear: 0.5 }), grey = get('metal_painted@8C8F8A', { wear: 0.5 }), dark = get('metal_dark'); root.add(tw);
  const parts = new Map(), bar = (mat, a, b, w, d = w) => { const g = new T.BoxGeometry(w, a.distanceTo(b), d), u = g.attributes.uv, L = a.distanceTo(b); for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * w, u.getY(i) * L); g.applyMatrix4(m.compose(a.clone().add(b).multiplyScalar(0.5), q.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()), V(1, 1, 1))); (parts.get(mat) || parts.set(mat, []).get(mat)).push(g); };
  const X0 = -17.5, X1 = -10.5, Z0 = -2.5, Z1 = 4.5, Y0 = -30, Y1 = 26, F = 4; // column lines, bottom, top, storey height
  for (const x of [X0, X1]) for (const z of [Z0, Z1]) bar(red, V(x, Y0, z), V(x, Y1, z), 0.5);
  for (let y = Y0; y <= Y1; y += F) { for (const z of [Z0, Z1]) bar(red, V(X0, y, z), V(X1, y, z), 0.26, 0.34); for (const x of [X0, X1]) bar(red, V(x, y, Z0), V(x, y, Z1), 0.26, 0.34); for (let k = 0; k < 15; k++) bar(k % 7 ? dark : grey, V(X0 - 0.5 + k * 0.6, y, Z0 - 0.7), V(X0 - 0.5 + k * 0.6, y, Z1 + 0.7), 0.16, k % 7 ? 0.05 : 0.2); for (let k = 0; k < 5; k++) bar(dark, V(X0 - 0.5, y - 0.05, Z0 + k * 1.75), V(X1 + 0.6, y - 0.05, Z0 + k * 1.75), 0.1); for (const h of [0.55, 1.1]) { bar(grey, V(X1 + 0.6, y + h, Z0 - 0.6), V(X1 + 0.6, y + h, Z1 + 0.6), 0.05); bar(grey, V(X0, y + h, Z1 + 0.6), V(X1 + 0.6, y + h, Z1 + 0.6), 0.05); } for (let k = 0; k < 5; k++) bar(grey, V(X1 + 0.6, y, Z0 - 0.4 + k * 1.8), V(X1 + 0.6, y + 1.1, Z0 - 0.4 + k * 1.8), 0.05); }
  for (let y = Y0, i = 0; y < Y1; y += F, i++) { const f = i % 2; bar(red, V(X1, y, f ? Z0 : Z1), V(X1, y + F, f ? Z1 : Z0), 0.2); bar(red, V(f ? X0 : X1, y, Z1), V(f ? X1 : X0, y + F, Z1), 0.2); bar(grey, V(X0 + 1.4, y, Z0 + 2 + f * 2.4), V(X0 + 5.4, y + F, Z0 + 2 + f * 2.4), 0.9, 0.12); }
  for (let k = 0; k < 6; k++) bar(k % 2 ? dark : grey, V(X1 + 0.32, Y0, Z0 + 1 + k * 0.42), V(X1 + 0.32, Y1, Z0 + 1 + k * 0.42), 0.12 + (k % 3) * 0.07); // pipes
  for (const z of [Z1 + 1.2, Z1 + 3.2]) for (const y of [-1.4, 1.4]) bar(red, V(X1 + 0.2, y, z), V(X1 + 1.2, y, z + 13), 0.2); for (let k = 0; k < 8; k++) for (const o of [1.2, 3.2]) bar(red, V(X1 + 0.2 + k / 7, -1.4, Z1 + o + k * 1.85), V(X1 + 0.2 + k / 7, 1.4, Z1 + o + k * 1.85), 0.12); // arm, swung clear
  bar(red, V(X0 + 3.5, Y1, Z0 + 3.5), V(X0 + 3.5, Y1 + 13, Z0 + 3.5), 0.35); // mast
  for (const [mat, gs] of parts) { let nv = 0, ni = 0; gs.forEach((g) => { nv += g.attributes.position.count; ni += g.index.count; }); const g = new T.BufferGeometry(), P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = new Float32Array(nv * 2), I = new Uint32Array(ni); let v = 0, i = 0; gs.forEach((h) => { P.set(h.attributes.position.array, v * 3); N.set(h.attributes.normal.array, v * 3); U.set(h.attributes.uv.array, v * 2); for (let k = 0; k < h.index.count; k++) I[i + k] = h.index.array[k] + v; v += h.attributes.position.count; i += h.index.count; h.dispose(); }); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('uv', new T.BufferAttribute(U, 2)); g.setIndex(new T.BufferAttribute(I, 1)); own.push(g); const o = new T.Mesh(g, mat); o.castShadow = o.receiveShadow = false; o.frustumCulled = false; tw.add(o); }
  const lg = new T.SphereGeometry(0.16, 10, 8); own.push(lg); const n = Math.floor((Y1 - Y0) / F) * 2, lamps = new T.InstancedMesh(lg, ctx.mats.getMat('emissive@FFD9A0~e=60'), n), beacon = new T.Mesh(lg, ctx.mats.getMat('emissive@FF3A20~e=60')); for (let i = 0; i < n; i++) lamps.setMatrixAt(i, m.makeTranslation(X1 + 0.5, Y0 + (i >> 1) * F + F - 0.4, i % 2 ? Z1 : Z0)); lamps.frustumCulled = false; beacon.position.set(X0 + 3.5, Y1 + 13.2, Z0 + 3.5); beacon.scale.setScalar(2.4); tw.add(lamps, beacon);
  // ice
  const NI = 260, ig = new T.TetrahedronGeometry(1, 0), im = new T.MeshStandardMaterial({ color: 0xe9f0f4, roughness: 0.35, flatShading: true }); im.onBeforeCompile = basePatch; mats.push(im); own.push(ig); const ice = new T.InstancedMesh(ig, im, NI); ice.frustumCulled = false; root.add(ice);
  const R = ((s) => () => (s = (s * 16807) % 2147483647) / 2147483647)(91), fl = Array.from({ length: NI }, () => { const a = R() * 6.283, r = 2.4 + 3.2 * R(); return { x: Math.cos(a) * r, z: Math.sin(a) * r, y0: 1 + 26 * R(), s: 0.02 + 0.10 * R() ** 3, w: 3 + 9 * R(), d: R() * 5 }; }), e = new T.Euler(), one = V(1, 1, 1), hot = new T.Color(1, 0.42, 0.14);
  return {
    root, env(t) { mats.forEach((c) => { c.envMap = t; c.envMapIntensity = 1; c.needsUpdate = true; }); },
    update(t, h, thrust, T_) {
      tw.position.y = -h; const f = thrust * (0.8 + 0.2 * Math.sin(t * 41) * Math.sin(t * 29.3)) * (h < 400 ? 1 : 0); for (const c of [red, grey, dark]) { c.emissive.copy(hot); c.emissiveIntensity = f * 0.030 * (1 + Math.min(4, h / 14)); }
      ice.visible = T_ > -3 && T_ < 7; if (ice.visible) { const u = T_ + 3; fl.forEach((p, i) => { const k = Math.max(0, u - p.d * 0.7), y = p.y0 - 4.9 * k * k - (T_ > 0 ? h * 0.35 : 0); one.setScalar(y > -40 && k > 0 ? p.s : 0); m.compose(V(p.x * (1 + k * 0.10), y, p.z * (1 + k * 0.10)), q.setFromEuler(e.set(p.w * k, p.w * k * 0.7, i)), one); ice.setMatrixAt(i, m); }); ice.instanceMatrix.needsUpdate = true; }
    },
    dispose() { own.forEach((x) => x.dispose()); mats.forEach((x) => x.dispose()); lamps.dispose(); ice.dispose(); },
  };
}

// Port Meridian from the air: a low green cape, a long runway with its lights, hangars and the tower
function earthGround(ctx) {
  const T = THREE, root = new T.Group(), own = [], mats = [], get = (n, o) => { const c = cloneMaterial(ctx.mats.getMat(n, o)); mats.push(c); return c; }, uv = (g) => { const u = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, p.getX(i), p.getY(i)); return g; };
  const flat = (g, m, x, y, z) => { own.push(g); const o = new T.Mesh(uv(g), m); o.rotation.x = -Math.PI / 2; o.position.set(x, y, z); root.add(o); return o; };
  const over = (m, k) => { m.depthTest = m.depthWrite = false; m.userData.layer = k; return m; }; // flat layers lie on the land in painting order: the near plane sits at the pilot's nose, so depth cannot tell them apart
  const cape = new T.Shape(); for (let i = 0; i <= 90; i++) { const a = i / 90 * 6.2832, r = 1 + 0.10 * Math.sin(a * 3 + 1) + 0.05 * Math.sin(a * 7) + 0.025 * Math.sin(a * 17 + 2); cape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 1500 * r + 300, Math.sin(a) * 3600 * r); }
  // the cape as a painted map: surf, sand, scrub, mangrove, creeks, roads. 4 m a pixel, seen from a thousand metres and at three hundred knots
  const X0 = -1500, X1 = 2100, Y0 = -4300, Y1 = 4300, R = ((s) => () => (s = (s * 16807) % 2147483647) / 2147483647)(1234), map = ctx.mats.canvas(1024, 2048, (g, w, h) => {
    const px = (x) => (x - X0) / (X1 - X0) * w, py = (y) => (Y1 - y) / (Y1 - Y0) * h, P = cape.getPoints(), path = () => { g.beginPath(); P.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](px(p.x), py(p.y))); g.closePath(); };
    g.fillStyle = '#cdb98d'; g.fillRect(0, 0, w, h); path(); g.save(); g.clip(); g.fillStyle = '#7f8a52'; g.fillRect(0, 0, w, h);
    const blob = (n, r0, r1, cols, a) => { for (let i = 0; i < n; i++) { const x = R() * w, y = R() * h, r = r0 + (r1 - r0) * R() ** 2, q = g.createRadialGradient(x, y, 0, x, y, r); const c = cols[Math.floor(R() * cols.length)]; q.addColorStop(0, `rgba(${c},${a})`); q.addColorStop(0.7, `rgba(${c},${a * 0.6})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); } };
    blob(260, 30, 140, ['62,84,40', '96,104,58', '142,134,84', '52,74,38', '120,122,70'], 0.55); blob(2600, 3, 16, ['44,66,32', '58,78,40', '104,108,62', '150,138,92'], 0.6); blob(9000, 1, 3.4, ['32,50,24', '40,60,30', '30,46,24'], 0.85);
    g.lineCap = g.lineJoin = 'round'; for (let k = 0; k < 7; k++) { let x = R() < 0.5 ? 0 : w, y = R() * h, a = x ? 3.1 : 0; const pts = [[x, y]]; for (let i = 0; i < 26; i++) { a += (R() - 0.5) * 0.9; x += Math.cos(a) * 13; y += Math.sin(a) * 13; pts.push([x, y]); } for (const [lw, c] of [[11, 'rgba(48,66,36,.8)'], [4.5, 'rgba(58,84,88,.95)']]) { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...p)); g.stroke(); } }
    g.fillStyle = 'rgba(134,138,84,.85)'; g.fillRect(px(-170), py(2600), px(170) - px(-170), py(-1700) - py(2600)); for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '108,116,64' : '156,150,98'},.35)`; g.fillRect(px(-170), py(2600) + R() * (py(-1700) - py(2600)), px(170) - px(-170), 2 + R() * 9); }
    g.strokeStyle = 'rgba(176,166,140,.95)'; g.lineWidth = 2.2; for (const L of [[[420, -4000], [420, 3900]], [[420, 600], [1700, 900]], [[420, 1400], [180, 1400]], [[-1300, -300], [-420, -340], [-420, 2300]]]) { g.beginPath(); L.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](px(p[0]), py(p[1]))); g.stroke(); }
    g.restore(); path(); g.strokeStyle = '#d9c79b'; g.lineWidth = 15; g.stroke(); g.strokeStyle = 'rgba(150,146,92,.5)'; g.lineWidth = 5; path(); g.save(); g.scale(1, 1); g.restore(); });
  const mapT = new T.CanvasTexture(map); mapT.colorSpace = T.SRGBColorSpace; mapT.anisotropy = 8; own.push(mapT); const land = new T.MeshStandardMaterial({ map: mapT, color: 0x8f9a86, roughness: 0.95 }); land.onBeforeCompile = basePatch; mats.push(land);
  { const g = new T.ShapeGeometry(cape, 24), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, (p.getX(i) - X0) / (X1 - X0), (p.getY(i) - Y0) / (Y1 - Y0)); own.push(g); const o = new T.Mesh(g, land); o.rotation.x = -Math.PI / 2; o.position.set(0, -0.2, -900); root.add(o); }
  flat(new T.PlaneGeometry(82, 3640), over(get('concrete_apron', { local: true }), 1), 0, 0, -1500); flat(new T.PlaneGeometry(62, 3600), over(get('asphalt', { local: true }), 2), 0, 0, -1500); flat(new T.PlaneGeometry(260, 420), over(get('concrete_apron', { local: true }), 1), 190, 0.02, -1500); flat(new T.PlaneGeometry(24, 1500), over(get('asphalt', { local: true }), 2), 74, 0.01, -1300); for (const z of [-560, -1300, -2040]) flat(new T.PlaneGeometry(76, 24), over(get('asphalt', { local: true }), 2), 46, 0.01, z);
  { const pg = new T.IcosahedronGeometry(1, 1), pp = pg.attributes.position; for (let i = 0; i < pp.count; i++) { const k = 0.8 + 0.35 * R(); pp.setXYZ(i, pp.getX(i) * k, pp.getY(i) * k * 0.8, pp.getZ(i) * k); } pg.computeVertexNormals(); own.push(pg); const tm = new T.MeshStandardMaterial({ color: 0x33451f, roughness: 1 }); tm.onBeforeCompile = basePatch; mats.push(tm); const N = 2200, trees = new T.InstancedMesh(pg, tm, N), mm = new T.Matrix4(), qq = new T.Quaternion(), ee = new T.Euler(), col = new T.Color(); for (let i = 0; i < N; i++) { const side = R() < 0.5 ? -1 : 1, cx = side * (190 + 900 * R() ** 2) + (side > 0 ? 260 : 0), s = 3 + 5 * R(); mm.compose(V(cx, s * 0.45, 1500 - 4600 * R()), qq.setFromEuler(ee.set(0, R() * 6, 0)), V(s * 1.2, s, s * 1.2)); trees.setMatrixAt(i, mm); trees.setColorAt(i, col.setRGB(0.7 + 0.6 * R(), 0.75 + 0.5 * R(), 0.6 + 0.5 * R())); } root.add(trees); own.push(trees); }
  const white = new T.MeshStandardMaterial({ color: 0xcfcabc, roughness: 0.8 }); white.onBeforeCompile = basePatch; over(white, 4); mats.push(white); const skid = new T.MeshStandardMaterial({ color: 0x191919, roughness: 0.9 }); skid.onBeforeCompile = basePatch; over(skid, 3); mats.push(skid); for (let i = 0; i < 16; i++) flat(new T.PlaneGeometry(0.7 + R(), 300 + 420 * R()), skid, (i % 2 ? 1 : -1) * (2.6 + 2.4 * R()), 0.03, -60 - 260 * R()); const n = 90, dash = new T.PlaneGeometry(1, 1); own.push(dash); const marks = new T.InstancedMesh(dash, white, n), m = new T.Matrix4(), q = new T.Quaternion().setFromAxisAngle(V(1, 0, 0), -Math.PI / 2); let k = 0; for (let i = 0; i < 58; i++) { m.compose(V(0, 0.05, 200 - i * 60), q, V(0.9, 30, 1)); marks.setMatrixAt(k++, m); } for (let i = 0; i < 12; i++) { m.compose(V((i - 5.5) * 4.4, 0.05, 260), q, V(1.8, 45, 1)); marks.setMatrixAt(k++, m); } for (let i = 0; i < 20; i++) { m.compose(V((i % 2 ? 1 : -1) * (i < 10 ? 9 : 14), 0.05, 100 - Math.floor(i / 2) * 150), q, V(4, 45, 1)); marks.setMatrixAt(k++, m); } root.add(marks);
  const lg = new T.SphereGeometry(0.35, 8, 6); own.push(lg); const L = new T.InstancedMesh(lg, ctx.mats.getMat('emissive@FFE6B0', { e: 45 }), 140); for (let i = 0; i < 140; i++) { m.makeTranslation(i % 2 ? 32 : -32, 0.5, 300 - Math.floor(i / 2) * 50); L.setMatrixAt(i, m); } root.add(L);
  const conc = get('concrete_panel', { local: true }), wh = get('metal_painted@D8D4C8', { local: true }), box = (w, h, d, x, z, mt) => { const g = new T.BoxGeometry(w, h, d); own.push(g); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * Math.max(w, d), u.getY(i) * h); const o = new T.Mesh(g, mt); o.position.set(x, h / 2, z); root.add(o); }; box(70, 18, 40, 330, -1420, wh); box(70, 18, 40, 330, -1500, wh); box(90, 11, 26, 300, -1620, conc); box(9, 38, 9, 250, -1370, conc); box(14, 5, 14, 250, -1370, wh); root.children[root.children.length - 1].position.y = 40;
  root.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = false; if (o.isInstancedMesh) o.frustumCulled = false; const k = o.material.userData.layer; o.renderOrder = o.material === land ? -60 : k ? -60 + k : -50; } });
  return { root, env(t) { mats.forEach((c) => { c.envMap = t; c.needsUpdate = true; }); }, dispose() { own.forEach((x) => x.dispose()); mats.forEach((x) => x.dispose()); marks.dispose(); L.dispose(); } };
}
