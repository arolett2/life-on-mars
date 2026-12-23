// The camera monitor: a small old tube on the shelf in front of the commander, strapped down, with a hood against the sun. Shows a texture. setTexture(t), screen (the glass, to look at), object3D.
import * as THREE from 'three';
export function createMonitor(mats, texture, probe, apply) {
  const o = new THREE.Group(), own = []; const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = m.receiveShadow = true; o.add(m); own.push(geo); return m; };
  const box = (w, h, d, r = 0.006) => { const s = new THREE.Shape(), a = w / 2 - r, b = h / 2 - r; s.moveTo(-a, -b - r); s.lineTo(a, -b - r); s.absarc(a, -b, r, -Math.PI / 2, 0); s.lineTo(a + r, b); s.absarc(a, b, r, 0, Math.PI / 2); s.lineTo(-a, b + r); s.absarc(-a, b, r, Math.PI / 2, Math.PI); s.lineTo(-a - r, -b); s.absarc(-a, -b, r, Math.PI, Math.PI * 1.5); const g = new THREE.ExtrudeGeometry(s, { depth: d - 0.004, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 2, curveSegments: 5 }); g.translate(0, 0, -d + 0.002); return g; };
  const grey = mats.getMat('metal_painted@5A5E58~wear=.5'), black = mats.getMat('plastic_black~scale=.35,n=.35'), strap = mats.getMat('fabric@4A4F3C'), steel = mats.getMat('metal_brushed'), rubber = mats.getMat('rubber');
  const W = 0.200, H = 0.125; // the picture
  add(box(W + 0.052, H + 0.044, 0.13, 0.010), grey, 0, 0, 0); add(box(W + 0.022, H + 0.020, 0.006, 0.012), black, 0, 0.004, 0.005); // body, bezel
  const g = new THREE.PlaneGeometry(W, H, 16, 12), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i) / W * 2, y = P.getY(i) / H * 2; P.setZ(i, 0.0045 * (1 - 0.5 * (x * x + y * y))); } g.computeVertexNormals(); // slightly bulged, like a tube
  const glass = new THREE.MeshStandardMaterial({ color: 0x050607, roughness: 0.14, metalness: 0, emissive: 0xffffff, emissiveIntensity: 1.35, emissiveMap: texture }); glass.name = 'camera screen'; const screen = add(g, glass, 0, 0.004, 0.0085); screen.castShadow = false;
  // hood, two buttons and a knob under the glass, screws, a strap over the top, the cable
  add(box(W + 0.03, 0.004, 0.045, 0.002), black, 0, H / 2 + 0.020, 0.044); for (const s of [-1, 1]) add(box(0.004, H * 0.62, 0.040, 0.0015), black, s * (W / 2 + 0.013), 0.026, 0.040);
  for (let i = 0; i < 4; i++) add(box(0.018, 0.007, 0.006, 0.0015), i ? black : steel, -0.075 + i * 0.026, -H / 2 - 0.0135, 0.006); const kn = new THREE.CylinderGeometry(0.007, 0.008, 0.012, 20); add(kn, steel, 0.082, -H / 2 - 0.0125, 0.006, Math.PI / 2);
  for (const x of [-1, 1]) for (const y of [-1, 1]) add(new THREE.CylinderGeometry(0.003, 0.003, 0.002, 12), steel, x * (W / 2 + 0.0195), y * (H / 2 + 0.0155), 0.003, Math.PI / 2);
  add(box(0.028, 0.0025, 0.128, 0.001), strap, 0.05, H / 2 + 0.0235, -0.001); add(box(0.0025, H + 0.05, 0.03, 0.001), strap, W / 2 + 0.0275, 0, -0.05);
  add(box(W + 0.07, 0.008, 0.12, 0.003), rubber, 0, -H / 2 - 0.026, -0.004);
  const curve = new THREE.CatmullRomCurve3([[-0.09, -0.03, -0.12], [-0.13, -0.065, -0.14], [-0.19, -0.083, -0.10], [-0.30, -0.085, -0.03]].map((p) => new THREE.Vector3(...p))); add(new THREE.TubeGeometry(curve, 24, 0.0045, 8), rubber, 0, 0, 0);
  if (probe && apply) o.traverse((m) => { if (m.isMesh) apply(m, probe); });
  return { object3D: o, screen, setTexture(t) { screen.material.emissiveMap = t; screen.material.needsUpdate = true; }, dispose() { own.forEach((x) => x.dispose()); glass.dispose(); } };
}
