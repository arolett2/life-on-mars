// Tiny scene used to check the engine itself.
import * as THREE from 'three';
export default { async load(ctx) {
  const s = new THREE.Scene(); s.background = new THREE.Color(0.35, 0.5, 0.8); await ctx.mats.preload(['concrete_floor', 'concrete_board', 'metal_painted@8a2f22', 'chrome']);
  const f = new THREE.Mesh(new THREE.BoxGeometry(20, 0.2, 20), ctx.mats.getMat('concrete_floor', { triplanar: true })); f.position.y = -0.1; const w = new THREE.Mesh(new THREE.BoxGeometry(6, 3, 0.3), ctx.mats.getMat('concrete_board', { triplanar: true })); w.position.set(0, 1.5, -4);
  const c = new THREE.Mesh(new THREE.SphereGeometry(0.6, 48, 32), ctx.mats.getMat('chrome')); c.position.set(1.4, 0.6, -2); const b = new THREE.Mesh(new THREE.BoxGeometry(1, 0.3, 1), ctx.mats.getMat('metal_painted@8a2f22')); b.position.set(-1.2, 0.15, -1.5);
  const sun = new THREE.DirectionalLight(0xffe0b8, 6); sun.position.set(6, 6, 2); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, far: 40 }); s.add(sun, sun.target, new THREE.HemisphereLight(0x88aaff, 0x554433, 1)); [f, w, c, b].forEach((m) => { m.castShadow = m.receiveShadow = true; s.add(m); });
  ctx.player.setColliders([f, w, b]); const look = { exposure: 0.7, auto: null, bloom: 0.08, fog: { density: 0.004, color: [0.5, 0.6, 0.8], sun: [0.6, 0.4, 0.2] }, shafts: { strength: 0.2, density: 0.03 } };
  const probe = await ctx.engine.captureProbe(s, { pos: [0, 1.5, 0], min: [-10, 0, -10], max: [10, 6, 10], hide: [c] }); const { applyProbe } = await import('../core/shading.js'); applyProbe(s, probe);
  return { scene: s, look, sun, gravity: 9.81, views: { a: { pos: [0, 1.68, 3.5], yaw: 0, pitch: -0.1 } }, spawns: { default: { pos: [0, 0, 3], yaw: 0 } }, update() {}, dispose() {} };
} };
