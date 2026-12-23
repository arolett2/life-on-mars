// Material review scene: every slot as rounded slab + sphere on a floor, plus big floors, walls and terrain. Not part of the game.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { getMat, preload, makeStencil, makeGrime } from '../lib/materials.js';

const ROWS = [
  ['concrete_panel', 'concrete_board', 'concrete_worn', 'concrete_floor', 'concrete_apron', 'plaster', 'brick', 'asphalt'],
  ['terrazzo', 'marble_red', 'marble_white', 'tile_small', 'mosaic', 'linoleum', 'wood_parquet', 'wood_panel'],
  ['wood_oak', 'metal_painted@5f7f78', 'metal_painted@b5452c~wear=0.8', 'metal_brushed', 'metal_dark', 'metal_rust', 'metal_plate', 'aluminium'],
  ['gold_foil', 'brass', 'copper', 'chrome', 'carpet', 'fabric', 'leather', 'rubber'],
  ['plastic', 'plastic_black', 'paper', 'glass', 'glass_frosted', 'glass_dirty', 'thermal_tile', 'thermal_blanket'],
  ['quilt', 'skin_suit', 'basalt', 'mars_sand', 'mars_rock', 'mars_gravel', 'mars_dust', 'soil'],
  ['grass', 'emissive@ffd9a0~e=6', 'screen@2f7f6a', 'metal_painted@d8d6cc~dust=0.6', 'concrete_panel~dust=0.5', 'concrete_floor~wet=0.8', 'rubber~dust=0.6', 'aluminium~dust=0.35'],
];
// metre UVs for a box, as the Blender kit makes them
export function boxUV(g) {
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = Math.abs(n.getX(i)), y = Math.abs(n.getY(i)), z = Math.abs(n.getZ(i));
    if (y > x && y > z) uv.setXY(i, p.getX(i), -p.getZ(i)); else if (x > z) uv.setXY(i, -p.getZ(i) * Math.sign(n.getX(i)), p.getY(i)); else uv.setXY(i, p.getX(i) * Math.sign(n.getZ(i)), p.getY(i));
  }
  return g;
}
export default {
  id: '_mattest',
  async load() {
    const scene = new THREE.Scene(), names = ROWS.flat(), views = {};
    await preload([...names, 'mars_rock', 'basalt']);
    const slab = boxUV(new RoundedBoxGeometry(1, 1, 0.12, 5, 0.012)), ball = new THREE.SphereGeometry(0.24, 64, 40);
    for (let i = 0, u = ball.attributes.uv; i < u.count; i++) u.setXY(i, u.getX(i) * 1.5, u.getY(i) * 0.75);
    const add = (g, m, x, y, z, ry = 0, rx = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, 0); o.castShadow = o.receiveShadow = true; scene.add(o); return o; };
    ROWS.forEach((row, j) => row.forEach((n, i) => {
      const x = (i - 3.5) * 1.35, z = -j * 6, m = getMat(n); add(slab, m, x, 0.55, z); add(ball, m, x + 0.1, 0.24, z + 0.5);
      if (i % 2) views[`c${j}${i >> 1}`] = { pos: [x - 0.68, 0.85, z + 1.75], yaw: 0, pitch: -0.22, fov: 55 };
    }));
    ROWS.forEach((_, j) => { views['row' + j] = { pos: [0, 1.7, -j * 6 + 4.6], yaw: 0, pitch: -0.2, fov: 75 }; });
    const floor = (n, x, z, w, d, o) => { const g = new THREE.PlaneGeometry(w, d, o && o.seg || 1, o && o.seg || 1); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * w, u.getY(i) * d); const m = new THREE.Mesh(g, getMat(n, o && o.mat)); m.rotation.x = -Math.PI / 2; m.position.set(x, 0, z); m.receiveShadow = true; scene.add(m); return m; };
    floor('concrete_floor', 0, -18, 14, 48);
    const place = [['concrete_floor', 'concrete_panel', 'hall'], ['terrazzo', 'marble_red', 'metro'], ['wood_parquet', 'wood_panel', 'parq'], ['concrete_apron', 'concrete_board', 'apron'], ['linoleum', 'metal_painted@9fb0a4', 'ship'], ['tile_small', 'mosaic', 'tiles'], ['carpet', 'plaster', 'carp'], ['asphalt', 'brick', 'road']];
    place.forEach(([f, w, id], i) => {  // 12 m rooms: floor + 5 m wall
      const x = 30 + i * 14; floor(f, x, 0, 12, 12); const g = new THREE.PlaneGeometry(12, 5), u = g.attributes.uv; for (let k = 0; k < 4; k++) u.setXY(k, u.getX(k) * 12, u.getY(k) * 5);
      const m = new THREE.Mesh(g, getMat(w)); m.position.set(x, 2.5, -6); m.receiveShadow = true; scene.add(m);
      views[id] = { pos: [x - 2, 1.68, 4.5], yaw: -0.15, pitch: -0.12, fov: 65 }; views[id + '_near'] = { pos: [x, 1.4, -4.6], yaw: -0.35, pitch: -0.25, fov: 55 };
      if (i === 3) { const s = makeStencil(['СЕКТОР 4', 'ШЛЮЗ'], { color: '#a33a24' }), d = new THREE.Mesh(new THREE.PlaneGeometry(1.1 * s.aspect, 1.1), s.material); d.position.set(x + 0.4, 1.8, -5.995); scene.add(d); const l = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.4), makeGrime('leak')); l.position.set(x - 1.6, 2.2, -5.99); scene.add(l); }
    });
    // terrain
    const T = floor('mars_sand', 0, 90, 120, 120, { seg: 240, mat: { triplanar: 1 } }), p = T.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, 0.5 * Math.sin(x * 0.13 + 1) * Math.cos(y * 0.11) + 0.12 * Math.sin(x * 0.6 + y * 0.35)); }
    T.geometry.computeVertexNormals();
    let s = 5; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, rock = (sz, seed) => { const g = new THREE.IcosahedronGeometry(1, 24), q = g.attributes.position, v = new THREE.Vector3(); const cuts = Array.from({ length: 14 }, () => [new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(), 0.62 + rnd() * 0.3]); for (let i = 0; i < q.count; i++) { v.fromBufferAttribute(q, i); let r = 1; for (const [n, d] of cuts) { const k = v.dot(n); if (k > 0) r = Math.min(r, d / k); } v.multiplyScalar(r * sz); q.setXYZ(i, v.x, v.y * 0.75, v.z); } g.computeVertexNormals(); return g; };
    for (let i = 0; i < 26; i++) { const o = new THREE.Mesh(rock(0.15 + rnd() ** 3 * 1.5), getMat(i % 3 ? 'mars_rock~dust=0.45' : 'basalt~dust=0.5', { triplanar: 1 })); o.position.set(rnd() * 20 - 10, 0.1, 62 + rnd() * 18); o.castShadow = o.receiveShadow = true; scene.add(o); }
    views.mars = { pos: [0, 2.2, 88], yaw: 0, pitch: -0.12, fov: 65 }; views.mars_near = { pos: [1, 1.5, 78], yaw: 0.2, pitch: -0.55, fov: 60 }; views.mars_far = { pos: [0, 6, 140], yaw: 0, pitch: -0.12, fov: 60 };
    const sun = new THREE.DirectionalLight(0xfff0dc, 3.6); sun.position.set(-6, 8, 7); scene.add(sun, sun.target);
    return { scene, sun, views, spawns: { start: { pos: [0, 0, 4], yaw: 0 } }, gravity: 9.8, look: { exposure: 1 }, enter() {}, update() {}, exit() {}, dispose() {} };
  },
};
// Shader permutations that the game uses: instancing, light map, probe clone with box projection, skinned mesh, local, vertex colours.
export async function permutations(scene, probeTex, applyProbe) {
  const root = new THREE.Group(), g = boxUV(new RoundedBoxGeometry(0.8, 0.8, 0.8, 3, 0.02)); g.setAttribute('uv1', g.attributes.uv.clone()); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(0.8), 3));
  const lm = new THREE.DataTexture(new Uint8Array([120, 110, 100, 255]), 1, 1); lm.channel = 1; lm.needsUpdate = true;
  const names = ['concrete_board', 'metal_painted@406080~wear=0.5,dust=0.4', 'terrazzo', 'carpet', 'glass_dirty', 'glass'];
  names.forEach((n, i) => { const base = getMat(n), a = base.clone(); a.userData = { ...base.userData }; a.onBeforeCompile = base.onBeforeCompile; a.customProgramCacheKey = base.customProgramCacheKey; a.defines = { ...base.defines, LM_FULL: '', LM_SPEC_OCC: '' }; a.lightMap = lm; const o = new THREE.Mesh(g, a); o.position.set(i, 0.5, 0); root.add(o); });
  const inst = new THREE.InstancedMesh(g, getMat('metal_painted@8a7a40', { local: true }), 3); for (let i = 0; i < 3; i++) inst.setMatrixAt(i, new THREE.Matrix4().makeTranslation(i, 1.6, 0)); root.add(inst);
  const tri = new THREE.Mesh(g, getMat('basalt~wet=0.7', { triplanar: true })); tri.position.set(4, 1.6, 0); root.add(tri);
  const n = g.attributes.position.count, sg = g.clone(); sg.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(n * 4), 4)); const sw = new Float32Array(n * 4); for (let i = 0; i < n; i++) sw[i * 4] = 1; sg.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  const sk = new THREE.SkinnedMesh(sg, getMat('quilt~dust=0.3')), bone = new THREE.Bone(); sk.add(bone); sk.bind(new THREE.Skeleton([bone])); sk.position.set(5, 1.6, 0); root.add(sk);
  root.add(new THREE.PointLight(0xffffff, 5)); applyProbe(root, { id: 'p', texture: probeTex, box: { min: new THREE.Vector3(-9, -1, -9), max: new THREE.Vector3(9, 9, 9), pos: new THREE.Vector3(0, 2, 0) } });
  scene.add(root); return root;
}
