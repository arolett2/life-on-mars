// The small lamps along the runway, seen from hundreds of metres and more. A lamp of 35 cm is far smaller than a pixel there, so as a box it is hit by one sample in one frame and by none in the next, and blinks.
// Here each is a soft point that never gets smaller than a few pixels and gets fainter instead: the same light, spread evenly.
import * as THREE from 'three';
export function farLamps(root, engine) {
  const P = [], C = [], v = new THREE.Vector3(), done = []; root.updateMatrixWorld(true);
  root.traverse((o) => { if (!o.isMesh || !/^emissive@(FFE9C0|4A78FF|38FF8A|FF3020|FFF4)/.test(o.material.name)) return; const A = o.geometry.attributes.position, cells = [], c = o.material.emissive, k = o.material.emissiveIntensity;
    for (let i = 0; i < A.count; i++) { v.fromBufferAttribute(A, i).applyMatrix4(o.matrixWorld); const q = cells.find((x) => Math.abs(x[0] - v.x) < 0.8 && Math.abs(x[1] - v.y) < 0.8 && Math.abs(x[2] - v.z) < 0.8); if (q) { q[3]++; continue; } cells.push([v.x, v.y, v.z, 1]); }
    if (cells.length > 200 || cells.some((x) => x[1] > 3)) return; /* lit windows and masts stay as they are */ done.push(o); for (const x of cells) { P.push(x[0], x[1], x[2]); C.push(c.r * k, c.g * k, c.b * k); } });
  if (!P.length) return null; for (const o of done) o.visible = false; return softLamps(P, C, engine, 'runway lamps');
}
// P: places, C: colours, three numbers each. reach: how far through the air they are seen, m; far: lamps that light a street and are seen from ten kilometres up as a fine grain, not as nothing; soft: nearer than this the eye gets used to them, and they do not swell into white balls
export function softLamps(P, C, engine, name, { reach = 9000, far = 0, size = 0.42, soft = 0 } = {}) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 3)); g.computeBoundingSphere();
  const u = { uH: { value: 720 } }, m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -40,
    vertexShader: `attribute vec3 aC; uniform float uH; varying vec3 vC; void main(){ vec4 p = modelViewMatrix * vec4(position + vec3(0., .25, 0.), 1.); gl_Position = projectionMatrix * p; float px = ${size.toFixed(2)} * uH * .5 * projectionMatrix[1][1] / max(-p.z, 1.), s = max(px * 1.6, 3.2 * uH / 720.); gl_PointSize = s; vC = aC * min(1., 1.3 * px * px / (s * s)) * exp(p.z / ${reach.toFixed(1)})${far ? ` + aC * min(.35, ${far.toExponential(3)} * uH * uH / (720. * 720.) / (p.z * p.z + 1.) / (s * s)) * exp(p.z / ${(reach * 4).toFixed(1)})` : ''}; ${soft ? `vC *= clamp(-p.z / ${soft.toFixed(1)}, .012, 1.); ` : ''}gl_Position.z -= .00002 * gl_Position.w; }`,
    fragmentShader: 'varying vec3 vC; void main(){ vec2 q = gl_PointCoord * 2. - 1.; float d = 1. - dot(q, q); if (d <= 0.) discard; gl_FragColor = vec4(vC * d * d * 2., 1.); }' }); m.onBeforeCompile = () => {};
  const o = new THREE.Points(g, m); o.name = name; o.renderOrder = 950; o.castShadow = o.receiveShadow = false; return { object3D: o, n: P.length / 3, update() { u.uH.value = engine.H || 720; }, dispose() { g.dispose(); m.dispose(); } };
}
