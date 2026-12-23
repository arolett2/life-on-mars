// Quiet surfaces. The material library draws every surface with full pattern contrast, full bumps, clouds of dirt and worn paint; side by side in one room
// that looks like a photo with the "HDR" slider pulled up. Real rooms are mostly calm: one even coat of paint, one floor, and dirt only where feet, hands and water bring it.
// calm(root) gives a baked set its own, quieter numbers. Call it before anything of the set is drawn (the numbers are read when the shader is built).
import * as THREE from 'three';
import { cloneMaterial } from '../core/shading.js';

//                  contrast, clouds, bumps, worn paint, water runs, close grain (all as a share of what the library draws)
const T = {
  plaster: [0.18, 0.08, 0.35, 0.4, 0, 0.5], concrete_board: [0.50, 0.30, 0.60, 0.4, 0.20, 0.6], concrete_panel: [0.50, 0.30, 0.55, 0.4, 0.20, 0.6], concrete_worn: [0.50, 0.30, 0.55, 0.4, 0.2, 0.6],
  concrete_floor: [0.45, 0.35, 0.50, 0.4, 0, 0.5], terrazzo: [0.48, 0.12, 0.35, 0.4, 0, 0.4], marble_red: [0.42, 0.15, 0.6, 0.4, 0, 0.5], marble_white: [0.80, 0.15, 0.6, 0.4, 0, 0.5],
  metal_painted: [0.45, 0.20, 0.22, 0.38, 0, 0.5], metal_dark: [0.6, 0.3, 0.45, 0.4, 0, 0.5], metal_brushed: [0.55, 0.3, 0.5, 0.4, 0, 0.5], aluminium: [0.6, 0.3, 0.5, 0.4, 0, 0.5],
  wood_panel: [0.62, 0.22, 0.45, 0.4, 0, 0.5], wood_oak: [0.62, 0.22, 0.45, 0.4, 0, 0.5], wood_parquet: [0.55, 0.22, 0.45, 0.4, 0, 0.5],
  plastic: [0.6, 0.15, 0.22, 0.4, 0, 0.4], plastic_black: [0.6, 0.2, 0.25, 0.4, 0, 0.4], paper: [0.8, 0.1, 0.5, 0.4, 0, 0.5], linoleum: [0.5, 0.25, 0.4, 0.4, 0, 0.5],
  fabric: [0.6, 0.25, 0.7, 0.4, 0, 0.6], carpet: [0.6, 0.25, 0.7, 0.4, 0, 0.6], leather: [0.6, 0.3, 0.55, 0.4, 0, 0.5], tile_small: [0.5, 0.15, 0.28, 0.4, 0, 0.5], asphalt: [0.55, 0.3, 0.5, 0.4, 0, 0.5], brick: [0.6, 0.3, 0.7, 0.4, 0.2, 0.6],
};
const REST = [0.7, 0.35, 0.6, 0.45, 0.25, 0.6];

// floors: heights people walk on; walls get a little darker just above them (mops and shoes). by: { slot: [..] } replaces a row of the table
export function calm(root, { floors = null, foot = 0.30, wet = 1, by = {} } = {}) {
  const own = new Map(); root.traverse((o) => { if (!o.isMesh || !o.material.userData?.lom?.uCon || o.material.userData.calm) return; const src = o.material; if (own.has(src)) { o.material = own.get(src); return; }
    const m = cloneMaterial(src), l = m.userData.lom; own.set(src, m); o.material = m; // the library hands the same material to every scene: never change the original
    const [con, macro, n, wear, streak, grain, dust = 1] = by[m.userData.slot] || T[m.userData.slot] || REST, v = (u, k) => ({ value: l[u].value * k });
    m.userData = { ...m.userData, calm: 1, lom: { ...l, uCon: { value: l.uCon.value * con }, uMacro: v('uMacro', macro), uN: v('uN', n), uWear: v('uWear', wear), uStreak: v('uStreak', streak), uWet: v('uWet', wet), uDust: v('uDust', dust), uDetail: { value: l.uDetail.value.clone().multiply(new THREE.Vector2(1, grain)) } } };
    if (floors) { const f = [...floors, 500, 500, 500, 500].slice(0, 4); Object.assign(m.userData.lom, { uFoot: { value: new THREE.Vector4(...f) }, uFootK: { value: foot } }); m.defines = { ...m.defines, LOM_FOOT: '' }; }
    m.needsUpdate = true; });
}
