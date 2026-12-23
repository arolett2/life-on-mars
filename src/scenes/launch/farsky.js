// Seen from the rocket, the whole picture is Earth, clouds and air, and that is the most expensive thing in it. A camera bolted to a rocket has no finer lens than this: in large pictures the far world is
// drawn into a smaller one first and laid behind the ship; ship, stars and exhaust stay sharp. Works from inside the drawing of the scene, so every camera that draws it gets its own.
import * as THREE from 'three';
export function createFarSky(scene, dome, { from = 1200, scale = 0.56, when = () => true }) {
  const kept = new Map(), sm = dome.material, u = { tS: { value: null }, uPx: { value: new THREE.Vector2(1, 1) } };
  const m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'void main(){ gl_Position = vec4(position.xy, .99999, 1.); }', fragmentShader: 'uniform sampler2D tS; uniform vec2 uPx; void main(){ gl_FragColor = texture2D(tS, gl_FragCoord.xy * uPx); }' }); m.onBeforeCompile = () => {};
  for (const k of ['transparent', 'blending', 'blendSrc', 'blendDst', 'blendEquation', 'blendSrcAlpha', 'blendDstAlpha', 'premultipliedAlpha', 'depthWrite', 'depthTest', 'depthFunc']) m[k] = sm[k];
  const quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)), m); quad.frustumCulled = false; quad.castShadow = quad.receiveShadow = false; quad.visible = false; scene.add(quad);
  const before = scene.onBeforeRender, after = scene.onAfterRender; let busy = false;
  scene.onBeforeRender = function (r, s, cam, target) {
    before.call(this, r, s, cam, target); if (busy || !target || target.height < from || !dome.visible || !when()) return; busy = true;
    const w = Math.ceil(target.width * scale), h = Math.ceil(target.height * scale), id = target.width; let t = kept.get(id); if (!t || t.width !== w || t.height !== h) { t?.dispose(); t = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); kept.set(id, t); }
    const ac = r.autoClear, sh = r.shadowMap.autoUpdate, mw = cam.matrixWorldAutoUpdate; r.autoClear = true; r.shadowMap.autoUpdate = false; r.setRenderTarget(t); r.render(dome, cam); r.autoClear = ac; r.shadowMap.autoUpdate = sh; cam.matrixWorldAutoUpdate = mw; r.setRenderTarget(target);
    u.tS.value = t.texture; u.uPx.value.set(1 / target.width, 1 / target.height); quad.renderOrder = dome.renderOrder; dome.visible = false; quad.visible = true; busy = false; };
  scene.onAfterRender = function (...a) { if (quad.visible && !busy) { quad.visible = false; dome.visible = true; } after.apply(this, a); };
  return { dispose() { scene.onBeforeRender = before; scene.onAfterRender = after; scene.remove(quad); quad.geometry.dispose(); m.dispose(); kept.forEach((t) => t.dispose()); } };
}
