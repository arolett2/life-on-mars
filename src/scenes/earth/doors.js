// Doors that swing. Two leaves with a round window each, painted steel, a brass plate worn where forty years of hands have pushed; they give way to whoever comes and fall back behind him.
import * as THREE from 'three';
import { applyProbe } from '../../core/shading.js';
import { mergeTints } from './merge.js';
const clamp = THREE.MathUtils.clamp;

// at: [x, floor, z] of the middle of the opening, which looks along x. w, h: the clear opening.
export function createSwingDoor(ctx, { at, w, h, probe, label = '', color = '3F6B66', lining = null }) {
  const { player, audio, mats } = ctx, group = new THREE.Group(), sfx = (id, o) => { try { return audio.play(id, o); } catch { return null; } }, lw = w / 2 - 0.006, T = 0.044, own = []; group.position.set(...at);
  const paint = mats.getMat(`metal_painted@${color}~rough=.42,wear=.22`), steel = mats.getMat('aluminium~rough=.4'), brass = mats.getMat('brass'), rubber = mats.getMat('rubber'), glass = new THREE.MeshStandardMaterial({ color: 0x9fb2b0, roughness: 0.05, transparent: true, opacity: 0.16, depthWrite: false, forceSinglePass: true }), blind = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, visible: false }); own.push(glass);
  const box = (sx, sy, sz, x, y, z, m, par) => { const o = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; par.add(o); return o; };
  const leaves = [1, -1].map((s) => { const g = new THREE.Group(); g.position.z = s * w / 2; group.add(g); const wy = 1.52, wr = 0.19, mid = -s * lw / 2;
    const sh = new THREE.Shape(); sh.moveTo(-lw / 2, 0.012); sh.lineTo(lw / 2, 0.012); sh.lineTo(lw / 2, h - 0.01); sh.lineTo(-lw / 2, h - 0.01); sh.closePath(); const hole = new THREE.Path(); hole.absarc(0, wy, wr, 0, Math.PI * 2, true); sh.holes.push(hole);
    const e = new THREE.ExtrudeGeometry(sh, { depth: T - 0.008, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2, curveSegments: 40 }).translate(0, 0, -T / 2 + 0.004).rotateY(Math.PI / 2), leaf = new THREE.Mesh(e, paint); leaf.position.z = mid; leaf.castShadow = leaf.receiveShadow = true; g.add(leaf);
    const ring = new THREE.Mesh(new THREE.LatheGeometry([[wr - 0.012, -0.028], [wr + 0.012, -0.031], [wr + 0.03, -0.026], [wr + 0.03, 0.026], [wr + 0.012, 0.031], [wr - 0.012, 0.028], [wr - 0.012, -0.028]].map(([x, y]) => new THREE.Vector2(x, y)), 48).rotateZ(Math.PI / 2), steel); ring.position.set(0, wy, mid); ring.receiveShadow = true; g.add(ring);
    const pane = new THREE.Mesh(new THREE.CircleGeometry(wr, 40).rotateY(Math.PI / 2), glass); glass.side = THREE.DoubleSide; pane.position.set(0, wy, mid); g.add(pane);
    for (const f of [-1, 1]) { box(0.003, 0.3, lw - 0.06, f * (T / 2 + 0.0015), 0.17, mid, steel, g); box(0.004, 0.34, 0.1, f * (T / 2 + 0.002), 1.12, -s * (lw - 0.09), brass, g); for (const y of [-0.15, 0.15]) box(0.008, 0.01, 0.01, f * (T / 2 + 0.003), 1.12 + y, -s * (lw - 0.09), steel, g); }
    box(T * 0.7, h - 0.02, 0.008, 0, h / 2, -s * (lw + 0.001), rubber, g); for (const y of [0.22, h / 2, h - 0.22]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.11, 14), steel); c.position.set(0, y, -s * 0.004); g.add(c); }
    return g; });
  if (label) { const cv = document.createElement('canvas'); cv.width = 640; cv.height = 128; const c = cv.getContext('2d'); c.fillStyle = '#ece6d4'; c.font = '700 74px "Avenir Next Condensed","Helvetica Neue",Arial,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; if ('letterSpacing' in c) c.letterSpacing = '12px'; c.fillText(label, 326, 68); const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; const m = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), o = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.1), m); o.rotation.y = -Math.PI / 2; o.position.set(-T / 2 - 0.0015, 1.86, -lw / 2); o.receiveShadow = true; leaves[0].add(o); own.push(m, tex); }
  leaves.forEach((g) => { mergeTints(g, { filter: (o) => !own.includes(o.material) }); applyProbe(g, probe, 1); g.traverse((o) => { o.castShadow = false; }); /* far from any window */ });
  // sheet steel in the reveal on either side of the leaves, where the baked wall got no light: lining = [x0, x1, the probe on the side of x0]
  if (lining) for (const [a, b, pr] of [[lining[0], -0.05, lining[2]], [0.05, lining[1], probe]]) { const g = new THREE.Group(), m = mats.getMat('metal_painted@8d8a80~rough=.5'), l = b - a, x = (a + b) / 2; for (const s of [1, -1]) box(l, h, 0.012, x, h / 2, s * (w / 2 - 0.002), m, g); box(l, 0.012, w, x, h - 0.002, 0, m, g); mergeTints(g); applyProbe(g, pr, pr === probe ? 0.8 : 1); group.add(g); }
  const cols = leaves.map((g, i) => { const s = i ? -1 : 1, c = box(0.06, h, lw, 0, h / 2, -s * lw / 2, blind, g); c.castShadow = c.receiveShadow = false; return c; });
  // each leaf is a pendulum with a spring and a slow damper: pushed open, falls back, passes the middle once
  const a = [0, 0], v = [0, 0]; let side = 1, was = false;
  return { group, colliders: cols, get open() { return Math.max(Math.abs(a[0]), Math.abs(a[1])) / 1.5; }, update(dt) {
    const p = player.pos, dx = p.x - at[0], dz = p.z - at[2], near = player.mode === 'walk' && Math.abs(p.y - at[1]) < 1.5 && Math.abs(dx) < 1.35 && Math.abs(dz) < w / 2 + 0.5; if (!near && !was && a[0] === 0 && a[1] === 0) return;
    if (near && !was) { side = dx < 0 ? 1 : -1; if (Math.abs(a[0]) < 0.3) { sfx('door_wood_1', { pos: [at[0], at[1] + 1.1, at[2]], vol: 0.5 }); } } if (!near && was) sfx('door_wood_2', { pos: [at[0], at[1] + 1.1, at[2]], vol: 0.3, rate: 0.8, delay: 1.0 }); was = near;
    for (const i of [0, 1]) { const goal = near ? (i ? 1 : -1) * side * 1.5 : 0, k = near ? 26 : 9, d = near ? 9 : 2.6; const n = Math.min(4, Math.ceil(dt / 0.012)); for (let q = 0; q < n; q++) { v[i] += ((goal - a[i]) * k - v[i] * d) * dt / n; a[i] = clamp(a[i] + v[i] * dt / n, -1.55, 1.55); } if (!near && Math.abs(a[i]) < 0.002 && Math.abs(v[i]) < 0.01) a[i] = v[i] = 0; leaves[i].rotation.y = a[i]; cols[i].visible = Math.abs(a[i]) < 0.35 && !near; }
  }, dispose() { group.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); own.forEach((m) => m.dispose()); } };
}
