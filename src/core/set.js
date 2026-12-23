// Loads a Blender-built set: material names become library materials, lightmaps go on, COL_ meshes become colliders, M_ empties become markers.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { cloneMaterial } from './shading.js';
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
const texLoader = new THREE.TextureLoader();
export const loadGLB = (url) => loader.loadAsync(url).catch(() => new Promise((r) => setTimeout(r, 800)).then(() => loader.loadAsync(url))); // one more try before giving up
export async function loadSet(url, ctx, { lmIntensity = 1, full = true } = {}) {
  const g = await loadGLB(url), root = g.scene, dir = url.slice(0, url.lastIndexOf('/') + 1), out = { root, gltf: g, markers: {}, colliders: [], byName: {}, lightmaps: {} }, clones = new Map(), jobs = [], names = new Set();
  root.updateMatrixWorld(true);
  root.traverse((o) => { if (o.isMesh) names.add(o.material.name); });
  await ctx.mats.preload([...names].filter(Boolean));
  const q = new THREE.Quaternion(), e = new THREE.Euler();
  const lm = (info) => { // {file, range}
    if (!out.lightmaps[info.file]) { const t = texLoader.load(dir + info.file, undefined, undefined, () => console.error('lightmap missing', info.file)); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.channel = 1; t.anisotropy = 4; out.lightmaps[info.file] = t;
      jobs.push(new Promise((r) => { const i = setInterval(() => { if (t.image && t.image.complete !== false) { clearInterval(i); r(); } }, 20); setTimeout(() => { clearInterval(i); r(); }, 15000); })); }
    return out.lightmaps[info.file]; };
  root.traverse((o) => {
    if (o.name) out.byName[o.name] = o;
    const n = o.userData.name || o.name || '';
    if (n.startsWith('M_')) { const pos = o.getWorldPosition(new THREE.Vector3()); o.getWorldQuaternion(q); e.setFromQuaternion(q, 'YXZ'); out.markers[n.slice(2)] = { pos, quat: q.clone(), yaw: e.y, node: o }; }
    if (!o.isMesh) return;
    let up = o, nm = ''; while (up && up !== root.parent) { nm += '|' + (up.userData.name || up.name || ''); up = up.parent; }
    if (nm.includes('|COL_')) { o.visible = false; out.colliders.push(o); return; }
    const full_ = o.material.name || 'plaster'; let mat = ctx.mats.getMat(full_), info = null; up = o; while (up && !info) { info = up.userData.lm; up = up.parent; }
    if (typeof info === 'string') info = JSON.parse(info);
    if (info && o.geometry.attributes.uv1 && mat.isMeshStandardMaterial) { const key = full_ + '#' + info.file; if (!clones.has(key)) { const c = cloneMaterial(mat); c.lightMap = lm(info); c.lightMapIntensity = info.range * Math.PI * lmIntensity; c.defines = { ...c.defines, LM_SPEC_OCC: '', ...(full ? { LM_FULL: '' } : {}) }; clones.set(key, c); } mat = clones.get(key); }
    o.material = mat; const tr = mat.transparent; o.castShadow = !tr && !/^emissive/.test(full_); o.receiveShadow = !tr;
    if (!nm.includes('|NC_') && !nm.includes('|DYN_') && !tr) out.colliders.push(o);
  });
  await Promise.all(jobs);
  out.dispose = () => { root.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); Object.values(out.lightmaps).forEach((t) => t.dispose()); clones.forEach((m) => m.dispose()); };
  return out;
}
