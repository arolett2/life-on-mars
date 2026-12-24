// A world behind the cabin's windows: just before the cabin is drawn, the stage goes into the same picture with a camera at the matching place out there, then the depth is cleared and the cabin goes on top.
// The cabin's shell comes first, depth only, so nothing is computed that a wall hides. The same way as launch/seatview.js and landing/land.js.
import * as THREE from 'three';
import { setFogLook } from '../../core/shading.js';
export function createBehind(engine, shell, { near = 0.5, far = 60000 } = {}) {
  const cam = new THREE.PerspectiveCamera(60, 1, near, far); cam.matrixAutoUpdate = cam.matrixWorldAutoUpdate = false;
  const uVP = { value: new THREE.Matrix4() }, wall = new THREE.ShaderMaterial({ uniforms: { uVP }, side: THREE.DoubleSide, colorWrite: false, depthFunc: THREE.AlwaysDepth, vertexShader: 'uniform mat4 uVP; void main(){ gl_Position = uVP * modelMatrix * vec4(position, 1.); gl_Position.z = -gl_Position.w * .9999; }', fragmentShader: 'void main(){ gl_FragColor = vec4(0.); }' }); wall.onBeforeCompile = () => {};
  const walls = new THREE.Group(); walls.visible = false; for (const x of shell) { const w = new THREE.Mesh(x.geometry, wall); w.applyMatrix4(x.matrixWorld); w.frustumCulled = false; w.renderOrder = -2000; walls.add(w); }
  // three.js would throw the samples of the multisampled picture away after the first of the two drawings: the last thing drawn outside tells it not to
  let hold = null; const last = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(9), 3)), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, colorWrite: false })); last.material.onBeforeCompile = () => {}; last.frustumCulled = false; last.visible = false; last.renderOrder = 1e6; last.onAfterRender = () => { if (hold) { hold.n = hold.rt.samples; hold.rt.samples = 0; } };
  return { cam, walls, last,
    // place: from the cabin to the world out there. before(cam): put everything right for this camera
    draw(r, scene, place, camera, rt, before, fog, dir) {
      cam.fov = camera.fov; cam.aspect = camera.aspect; cam.updateProjectionMatrix(); cam.matrixWorld.multiplyMatrices(place, camera.matrixWorld); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); cam.matrix.copy(cam.matrixWorld); cam.matrixWorld.decompose(cam.position, cam.quaternion, cam.scale); uVP.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      before(cam); walls.visible = last.visible = true; setFogLook(fog, dir); r.setRenderTarget(rt); r.autoClear = false; r.clear(true, true, true); hold = { rt, n: rt.samples }; r.render(scene, cam); rt.samples = hold.n; hold = null; walls.visible = last.visible = false; r.setRenderTarget(rt); r.clearDepth(); setFogLook(engine.look.fog, engine.sun ? engine._sunDir() : null); },
    dispose() { wall.dispose(); last.geometry.dispose(); last.material.dispose(); } };
}
