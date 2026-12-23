// The planting at the spaceport: four coconut palms and low bedding between hall and walkway, potted palms and two bowls of broad leaves in the hall. They take the places of the baked ones
// (tools/bl/earth_ext.py, earth_hall.py; Blender metres), which were folded cards on a nine-sided trunk.
import * as THREE from 'three';
import { cutOut } from './yard.js';
import { bed, clump, coconut, pottedPalm, plantMaterial, rng } from '../plants.js';

const V = (x, y, z) => new THREE.Vector3(x, z, -y), vol = (x, y, z, hx, hy, h, only) => ({ m: new THREE.Matrix4().makeTranslation(-x, -z, y), x: hx, z: hy, y: h, low: -.05, only, all: true }), all = () => true;
const PALMS = [[21.6, 27, 7], [22.4, 38, 8.5], [21.4, 49, 7.4], [22.6, 58, 9]], POTS = [[-16.7, 20.4, 2.9], [16.7, 20.4, 3.0], [-16.4, 9.6, 2.7], [-14.5, 21.0, 2.2], [9.6, 9.2, 2.5]], BOWLS = [[0, 4.75], [16.3, 1.6]];
export function outdoorBed(root, mats, probe) {
  cutOut(root, [vol(22, 42.25, .40, 8, 26, 14, /^(plastic@(43703E|4F7E40|6B8C44|7a6238|858F48)|concrete_worn@a08a70|wood_oak@8b8a56)/i), vol(22, 42.25, .30, 2.1, 18, .3, /^soil/)], all);
  const b = bed(), r = rng(4711); PALMS.forEach(([x, y, h]) => coconut(b, V(x, y, .40), r, h));
  // groups of one kind together, tall ones in the middle, grass and creeping leaves at the kerb; none stands on a palm's foot
  for (let i = 0; i < 40; i++) { const x = 21.0 + r() * 2.1, y = 25 + (i + r()) * .86; if (PALMS.some(([a, c]) => Math.hypot(a - x, c - y) < .45)) continue; const k = Math.floor((y - 25) / 6) % 3; if (k === 0) clump(b, V(x, y, .42), r, { h: .75 + r() * .45, n: 10, w: .072, cols: ['2f5a28', '5b7f38'] }); else if (k === 1) clump(b, V(x, y, .42), r, { h: .62 + r() * .3, n: 24, w: .012, kind: 1, seg: 5, cols: ['4d6b34', '8a9150'] }); else clump(b, V(x, y, .42), r, { h: .55 + r() * .35, n: 13, w: .050, cols: ['3d5f2e', '8b8b42'], seg: 6 }); }
  for (let i = 0; i < 190; i++) { const s = r() < .5 ? -1 : 1, x = 22 + s * (1.72 - r() ** 1.6 * 1.3), y = 24.9 + r() * 34.6; clump(b, V(x, y, .41), r, r() < .5 ? { h: .16 + r() * .12, n: 8, w: .030, seg: 3, cols: ['41602c', '6f8b3e'] } : { h: .20 + r() * .16, n: 10, w: .006, kind: 1, seg: 3, cols: ['5a6c36', '96955a'] }); }
  const group = new THREE.Group(), m = new THREE.Mesh(b.geometry(), plantMaterial(probe.texture, { through: .5 })); m.castShadow = m.receiveShadow = true; m.userData.noCollide = true; m.name = 'garden'; group.add(m);
  // mulch, raked up a little towards the stems, meets the kerb without a gap
  const nx = 16, ny = 90, P = [], U = [], I = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const u = i / nx, x = 20.10 + 3.8 * u, y = 24.6 + 35.3 * j / ny, e = Math.min(u, 1 - u, j / ny * 9, (1 - j / ny) * 9), z = .432 + .075 * Math.min(1, e * 5) + .030 * (Math.sin(x * 5.1 + y * 1.7) * Math.sin(y * 3.3 - x)) * Math.min(1, e * 6); P.push(x, z, -y); U.push(x, y); if (i < nx && j < ny) { const k = j * (nx + 1) + i; I.push(k, k + 1, k + nx + 2, k, k + nx + 2, k + nx + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); const soil = new THREE.Mesh(g, mats.getMat('soil@9a8f86')); soil.receiveShadow = true; soil.userData.noCollide = true; soil.name = 'mulch'; group.add(soil);
  const c = []; for (const [x0, x1, y0, y1] of [[19.97, 20.17, 24.47, 60.03], [23.83, 24.03, 24.47, 60.03], [20.17, 23.83, 24.47, 24.67], [20.17, 23.83, 59.83, 60.03]]) { const q = new THREE.BoxGeometry(x1 - x0, .06, y1 - y0, 1, 1, Math.max(1, Math.round((y1 - y0) / 1.2))).toNonIndexed(); q.translate((x0 + x1) / 2, .425, -(y0 + y1) / 2); { const p = q.attributes.position, n = q.attributes.normal, u = q.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, Math.abs(n.getX(i)) > .5 ? p.getZ(i) : p.getX(i), Math.abs(n.getY(i)) > .5 ? p.getZ(i) : p.getY(i)); } c.push(q); }
  const kp = [], kn = [], ku = []; c.forEach((q) => { kp.push(...q.attributes.position.array); kn.push(...q.attributes.normal.array); ku.push(...q.attributes.uv.array); }); const k = new THREE.BufferGeometry(); k.setAttribute('position', new THREE.Float32BufferAttribute(kp, 3)); k.setAttribute('normal', new THREE.Float32BufferAttribute(kn, 3)); k.setAttribute('uv', new THREE.Float32BufferAttribute(ku, 2)); k.setIndex(kp.map((_, i) => i).slice(0, kp.length / 3)); const kerb = new THREE.Mesh(k, mats.getMat('concrete_worn@F4F6F8')); kerb.castShadow = kerb.receiveShadow = true; kerb.userData.noCollide = true; kerb.name = 'coping'; group.add(kerb);
  return group;
}
export function hallPlants(root) {
  const L = /^(plastic@(5C8F48|74A052|4C7E44)|wood_oak@(6d6a3c|6d7a3c))/i; cutOut(root, [...POTS.map(([x, y]) => vol(x, y, .55, 2.4, 2.4, 4, L)), ...BOWLS.map(([x, y]) => vol(x, y, .45, 2, 2, 3, L))], all);
  const b = bed(), r = rng(99); POTS.forEach(([x, y, h]) => pottedPalm(b, V(x, y, .60), r, h)); BOWLS.forEach(([x, y]) => { for (let i = 0; i < 6; i++) { const a = i * 1.05 + r() * .4, q = i ? .30 : 0; clump(b, V(x + Math.cos(a) * q, y + Math.sin(a) * q, .50), r, { h: 1.05 - q * .9 + r() * .2, n: 9, w: .070, cols: ['2c5a2a', '5f8a3e'] }); } });
  const m = new THREE.Mesh(b.geometry(), plantMaterial(null, { through: .3 })); m.receiveShadow = true; m.userData.noCollide = true; m.name = 'hall_plants'; return m;
}
