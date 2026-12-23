// Where the launch cameras are bolted on. at(camera, stage, S, t) places the camera and returns its lens (degrees, vertical). reach: km of height after which it has lost the ship.
import * as THREE from 'three';
export const smooth = THREE.MathUtils.smoothstep;
const V = (x, y, z) => new THREE.Vector3(x, y, z), a = V(0, 0, 0), b = V(0, 0, 0), up = V(0, 0, 0);
const look = (c, x, y, z) => { c.up.set(0, 1, 0); c.lookAt(x, y, z); };
// the camera under a small fairing on the side of the ship, above the tail, looking back along the hull. side: degrees round the hull; out: metres from the axis
export function hullMount(c, st, { side = 200, up: y = 73, out = 6.9, at = 0, off = 4.4, roll = 0, on = null }) { const s = side * Math.PI / 180; a.set(Math.sin(s) * out, y, -Math.cos(s) * out); b.set(Math.sin(s) * off, at, -Math.cos(s) * off); up.set(Math.sin(s), 0, -Math.cos(s)); const o = on || st.rocket; st.rocket.updateMatrixWorld(true); o.localToWorld(a); o.localToWorld(b); up.transformDirection(o.matrixWorld); c.position.copy(a); c.up.copy(up); c.lookAt(b); c.up.set(0, 1, 0); if (roll) c.rotateZ(roll); }
export const mounts = () => [
  { name: 'FOOT', exposure: 1.5, reach: 1.6, at(c, st) { c.position.set(31, 5.5, -150); look(c, -1, 17, -190); return 48; } },
  { name: 'TOWER TOP', exposure: 1.35, reach: 1.6, at(c) { c.position.set(-15.4, 99, -183.5); c.up.set(0, 0, -1); c.lookAt(1.5, 20, -191); c.up.set(0, 1, 0); return 58; } },
  { name: 'BEACH', exposure: 1.5, reach: 12, at(c, st, S, t) { c.position.set(620, 4, 60); const h = st.rocket.position.y; look(c, st.rocket.position.x * 0.98, (S.t > 0 ? h : 0) + 46 + 3 * Math.sin(t * 0.7) * smooth(S.t, 0, 6), st.rocket.position.z); return S.alt > 3.2 ? 4 : 13; } },
  { name: 'HULL', exposure: 1.15, reach: 1e9, at(c, st, S) { hullMount(c, st, { side: 235, up: S.stage === 2 ? 84 : 74 }); return 70; } },
];
// the two cameras that travel: HULL on the ship herself, TAIL on the rim of the first stage, looking forward
export const HULL = { side: 215, up: 75, out: 7.4, off: 5, fov: 62 }, TAIL = { side: 215, up: 50, out: 6.6, off: 2.0, at: 92, fov: 70 };
