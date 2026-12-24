// What is really outside while the player sits in the ship: the same spaceport the outside cameras film (stage.js), drawn from the ship's place on the rocket, behind the cabin windows.
// The ship scene never moves. Just before it is drawn, this draws the stage into the same picture with a camera at the matching place in the real world, then clears the depth, and the cabin goes on top.
// The cabin's own shell is drawn first, into the depth only, so nothing outside is computed where a wall hides it. That is what makes it cheap.
import * as THREE from 'three';
import { setFogLook } from '../../core/shading.js';
import { createVapour } from './vapour.js';
import { AXIS, SPLIT, smooth, clamp } from './stage.js';
import { shoreMap } from './shore.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), ONE = V(1, 1, 1);
// the ship inside the nose of the rocket: her origin and axes from the rocket's foot. Bow up, cabin ceiling to the south, port windows to the west, behind the painted row of windows at 90 m
export const BERTH = new THREE.Matrix4().compose(V(-2.3, 88.4, -0.6), new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI / 2), ONE);
export const HIGH = 5000; // once the set is out of sight the rocket stands still here and only the sky knows the true height: small numbers keep their precision
const UNBERTH = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -Math.PI / 2);

// Exhaust seen from its own rocket, high up: a faint, wide, flickering cone. Fades with distance from the bells
function trail(len, r0, r1, color, gain) {
  const u = { uT: { value: 0 }, uK: { value: 0 }, uC: { value: new THREE.Color(...color) }, uW: { value: 1 } }, g = new THREE.CylinderGeometry(1, 1, 1, 48, 24, true).translate(0, -0.5, 0);
  const m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    vertexShader: `varying float vY; varying vec3 vN, vV; varying vec2 vA; uniform float uW; void main(){ float y = -position.y; vY = y; float r = mix(${r0.toFixed(2)}, ${r1.toFixed(2)} * uW, pow(y, .62)); vec3 p = vec3(position.x * r, -y * ${len.toFixed(1)}, position.z * r); vA = position.xz; vec4 w = modelMatrix * vec4(p, 1.); float dr = (${r1.toFixed(2)} * uW - ${r0.toFixed(2)}) * .62 * pow(max(y, .002), -.38) / ${len.toFixed(1)}; vN = normalize(mat3(modelMatrix) * vec3(position.x, dr, position.z)); vV = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying float vY; varying vec3 vN, vV; varying vec2 vA; uniform float uT, uK; uniform vec3 uC; float h(float n){ return fract(sin(n) * 43758.5453); } float n1(float x){ float i = floor(x), f = fract(x); return mix(h(i), h(i + 1.), f * f * (3. - 2. * f)); }
      void main(){ float c = abs(dot(normalize(vN), normalize(vV + 1e-5))); float st = .7 + .15 * n1(vA.x * 6. + 11.) + .15 * n1(vA.y * 6. + 31.) + .25 * (n1(vA.x * 2. + vA.y * 1.3 + vY * 14. - uT * 30. + 4000.) - .5); float a = pow(clamp(c, 0., 1.), 1.5) * pow(max(1. - vY, 0.), 2.4) * smoothstep(0., .015, vY) * st; gl_FragColor = vec4(uC * a * uK * ${gain.toFixed(2)} * (.92 + .08 * sin(uT * 61.)), 1.); }` });
  m.onBeforeCompile = () => {}; const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 40; return { mesh, u };
}

export function createSeatView(ctx, ship, sky, shell) {
  const { engine } = ctx, cam = new THREE.PerspectiveCamera(60, 1, 0.4, 40000), place = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = V(0, 0, 0); cam.matrixAutoUpdate = cam.matrixWorldAutoUpdate = false;
  let st = null, on = false, home = null, plume = null, trail1 = null, trail2 = null, low = null, vapour = null, T0 = 0, hulls = false, shore = null;
  // the shell, depth only, as near as depth goes
  const uVP = { value: new THREE.Matrix4() }, wall = new THREE.ShaderMaterial({ uniforms: { uVP }, side: THREE.DoubleSide, colorWrite: false, depthFunc: THREE.AlwaysDepth, vertexShader: 'uniform mat4 uVP; void main(){ gl_Position = uVP * modelMatrix * vec4(position, 1.); gl_Position.z = -gl_Position.w * .9999; }', fragmentShader: 'void main(){ gl_FragColor = vec4(0.); }' }); wall.onBeforeCompile = () => {};
  const walls = new THREE.Group(); walls.name = 'cabin shell'; for (const o of shell) { const w = new THREE.Mesh(o.geometry, wall); w.applyMatrix4(o.matrixWorld); w.frustumCulled = false; w.renderOrder = -2000; walls.add(w); }
  // the picture is multisampled and three.js would resolve and throw away the samples after the first of the two drawings: the last thing drawn outside tells it not to
  let hold = null; const last = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(9), 3)), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, colorWrite: false })); last.material.onBeforeCompile = () => {}; last.frustumCulled = false; last.renderOrder = 1e6; last.onAfterRender = () => { if (hold) { hold.n = hold.rt.samples; hold.rt.samples = 0; } };

  function draw(r, scene, camera, rt) {
    if (!on || rt !== engine.rt?.main) return; const sun = engine.sun;
    aim(cam, camera); uVP.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); walls.visible = last.visible = true; st.nose.visible = false;
    setFogLook(api.fog, st.light.sunDir); r.autoClear = false; r.clear(true, true, true); hold = { rt, n: 0 }; r.render(st.scene, cam); rt.samples = hold.n; hold = null; walls.visible = last.visible = false; st.nose.visible = true;
    r.setRenderTarget(rt); r.clearDepth(); setFogLook(engine.look.fog, sun ? engine._sunDir() : null);
  }
  function aim(c, from) { c.fov = from.fov; c.aspect = from.aspect; c.updateProjectionMatrix(); c.matrixWorld.multiplyMatrices(place, from.matrixWorld); c.matrixWorldInverse.copy(c.matrixWorld).invert(); c.matrix.copy(c.matrixWorld); c.matrixWorld.decompose(c.position, c.quaternion, c.scale); }
  // the sun's shadows as the windows need them: the pad and the tower while she stands beside them, the whole port with its long shadows of the morning once she is on her way
  let framed = null; function frame(T) { const w = T > 0.6; if (w === framed) return; framed = w; if (w) st.frameSun(-160, 50, -190, 420, 1700); else st.frameSun(0, 50, -190, 150); st.sun.shadow.needsUpdate = true; }
  const nearby = () => [st.pad.root, st.ext.root, ...Object.values(st.arms), st.mist.object3D, ...(st.extras || [])];
  const api = {
    fogOn() { setFogLook(api.fog, st.light.sunDir); }, fogOff() { setFogLook(engine.look.fog, engine.sun ? engine._sunDir() : null); },
    // the cameras on the ground look across the set's own sea; from the ship, sea and country are the sky dome's
    ground(yes) { if (!st) return; const near = yes && !low; st.sea.object3D.visible = near; if (st.surf) st.surf.visible = near; /* the sky dome draws its own */ st.landCut.uSeat.value = near ? 0 : 1; },
    live: sky, fog: null, place, get on() { return on; }, get stage() { return st; }, plume: null,
    attach(stage) { if (st === stage) return; st = stage; const su = sky.uniforms; shore ??= shoreMap(); su.tMac.value = st.landMaps.mac; su.tMask.value = st.landMaps.mask; su.tShore.value = shore; su.uSet.value = 1; st.scene.add(walls, last); walls.visible = last.visible = false; const am = st.sky.ambient; api.fog = { ...st.fog, density: st.fog.density * 0.3, color: st.fog.color.map((x, i) => x * 0.35 + 0.65 * [am.r, am.g, am.b][i]), sun: st.fog.sun.map((x) => x * 0.6) };
      plume = st.S.createPlume({ type: 'launch', nozzles: st.nozzles.map((n) => [n.pos.x, n.pos.y, n.pos.z]), nozzleRadius: 1.5, groundY: 0.2, trench: [0.12, 1], count: 420, rate: 70, sunDir: st.light.sunDir, sunColor: st.sky.sunColor, sunIntensity: st.sky.sunIntensity, ambient: st.sky.ambient }); plume.object3D.visible = false; st.rocket.add(plume.object3D); api.plume = plume;
      trail1 = trail(420, 6.5, 120, [1, 0.62, 0.36], 1.6); trail1.mesh.position.y = 6; trail2 = trail(260, 3, 95, [0.55, 0.68, 1], 0.55); trail2.mesh.position.y = SPLIT - 3; for (const t of [trail1, trail2]) { t.mesh.visible = false; st.rocket.add(t.mesh); }
      vapour = createVapour(st.sky, st.light); vapour.object3D.visible = false; st.scene.add(vapour.object3D); ship.onBeforeRender = draw; ship.onAfterRender = (r) => { r.autoClear = true; }; },
    // the seat takes the stage from the film, and gives it back
    take() { if (!st || on) return; on = true; home = sky.object3D.parent; st.scene.add(sky.object3D); sky.object3D.traverse((o) => { if (o.isMesh) { o.userData.ro ??= o.renderOrder; if (o.userData.ro === -1000) o.renderOrder = 900; } }); st.sky.object3D.visible = false; st.sun.shadow.autoUpdate = false; T0 = 0; low = null; plume.object3D.visible = true; if (!st.scene.fog) st.scene.fog = new THREE.FogExp2(0xffffff, 0.0001); framed = null; frame(-9); },
    release() { if (!on) return; on = false; home?.add(sky.object3D); sky.object3D.traverse((o) => { if (o.userData.ro != null) o.renderOrder = o.userData.ro; }); st.sky.object3D.visible = true; st.sun.shadow.autoUpdate = true; vapour.object3D.visible = plume.object3D.visible = trail1.mesh.visible = trail2.mesh.visible = false; st.sea.object3D.visible = true; if (st.surf) st.surf.visible = true; st.landCut.uSeat.value = 0; st.lower.visible = true; st.engines.visible = false; nearby().forEach((o) => { o.visible = true; }); st.sun.color.copy(api.sun0.c); st.sun.intensity = api.sun0.i; },
    // while the camera on the hull has the picture: shadows of the rocket on itself
    hull(yes) { hulls = yes; if (yes) st.frameSun(0, HIGH + 60, AXIS.z, 62); st.sun.shadow.autoUpdate = yes; framed = null; },
    // S: the ship's state (attitude, height, engine). Puts the rocket and its camera there and lights the world for that height
    update(dt, t, S) {
      if (!on) return; const T = S.t, m = st.pose(clamp(T, -90, 39)); api.sun0 ??= { c: st.sun.color.clone(), i: st.sun.intensity };
      q.setFromEuler(e.set(S.pitch, S.yaw, S.roll, 'YXZ')).multiply(UNBERTH); st.rocket.quaternion.copy(q); if (S.alt > 3.2) st.rocket.position.set(0, HIGH, AXIS.z); st.rocket.updateMatrixWorld(true);
      place.multiplyMatrices(st.rocket.matrixWorld, BERTH); p.setFromMatrixPosition(place);
      const far = S.alt > 3.2; if (far !== low) { low = far; nearby().forEach((o) => { o.visible = !far; }); } api.ground(false); if (!hulls) frame(T);
      const su = sky.uniforms; su.uAt.value.set(p.x / 1000, p.z / 1000); if (far) su.uAt.value.set(8 + 0.9 * (S.alt - 10), -7 - 0.8 * (S.alt - 10)); const k = st.light, si = st.sun.intensity * Math.max(k.sunDir.y, 0.05) / Math.PI * 4.4; su.uRegL.value.set(si * st.sun.color.r + sky.ambient.r * 2.3, si * st.sun.color.g + sky.ambient.g * 1.45, si * st.sun.color.b + sky.ambient.b * 0.35);
      if (far) { st.sun.color.copy(sky.sunColor); st.sun.intensity = sky.sunIntensity; } else { st.sun.color.copy(api.sun0.c); st.sun.intensity = api.sun0.i; }
      st.lower.visible = S.stage !== 2; st.engines.visible = S.stage === 2;
      // fire: the pad's plume low down, the wide faint one in thin air
      const th = S.thrust || 0, lit = T > -3 ? th : 0; plume.object3D.visible = !far; if (!far) { plume.set({ throttle: T < 0 ? lit * 1.4 : lit, groundY: m.h < 60 ? 0.2 - m.h : null }); plume.update(dt, t, cam); const a = st.flame.uFlA.value.copy(m.foot).addScaledVector(m.up, 6); st.flame.uFlB.value.copy(a).addScaledVector(m.up, -Math.min(75, 7 + m.h)); st.flame.uFlC.value.set(1, 0.55, 0.22).multiplyScalar(90000 * plume.light); } else st.flame.uFlC.value.set(0, 0, 0);
      trail1.mesh.visible = far && S.stage === 1 && th > 0.02; trail2.mesh.visible = far && S.stage === 2 && th > 0.02; for (const x of [trail1, trail2]) { x.u.uT.value = t % 100; x.u.uK.value = th; x.u.uW.value = 0.25 + 0.75 * smooth(S.alt, 12, 65); }
      if (!far) { st.sea.update(dt, t, cam); st.mist.update?.(dt, t, cam); if ((T0 += dt) > 0.4 && T > -14 && T < 6) { T0 = 0; st.sun.shadow.needsUpdate = true; } }
      vapour.update(t, far ? 0 : 1 - smooth(T, 0.5, 4)); api.fog.base = 0;
    },
    dispose() { api.release(); shore?.dispose(); plume?.dispose(); vapour?.dispose(); wall.dispose(); last.geometry.dispose(); last.material.dispose(); ship.onBeforeRender = ship.onAfterRender = () => {}; },
  };
  return api;
}
