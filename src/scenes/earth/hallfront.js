// The hall from outside. Its room is a hundred meshes; from the apron one sees them through twelve bays of glass, a few hundred pixels wide. So the front itself (glass, frames, blinds) is always
// drawn, and from about twenty-five metres on the room behind it is one picture with depth: taken once through the opening, it is walked through by the line of sight, so columns, lamps and ceiling
// move against each other as one walks past, at every distance. Between the two the picture comes in slowly over eight metres; nothing switches.
import * as THREE from 'three';
import { G, basePatch } from '../../core/shading.js';

const X = 17.98, TOP = 11.62, Z = -21.86, BACK = 45, CY = 5.4, DEEP = 22.4; // half width and height of the opening; where the picture hangs; distance and height of the eye that took it; depth of the room

/** Cuts meshes of the set in two: what belongs to the outside of the house (test on all three corners, world metres) becomes a mesh of its own, marked userData.front. Returns the new ones. */
export function splitFront(root, pick, test) {
  const out = [], v = new THREE.Vector3(); root.updateMatrixWorld(true); const list = []; root.traverse((o) => { if (o.isMesh && o.visible && !o.isInstancedMesh && o.geometry.index && pick(o)) list.push(o); });
  for (const o of list) { const g = o.geometry, p = g.attributes.position, a = g.index.array, ok = new Uint8Array(p.count); for (let i = 0; i < p.count; i++) ok[i] = test(v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld)) ? 1 : 0;
    const A = [], B = []; for (let t = 0; t < a.length; t += 3) (ok[a[t]] && ok[a[t + 1]] && ok[a[t + 2]] ? A : B).push(a[t], a[t + 1], a[t + 2]); if (!A.length) continue; if (!B.length) { o.userData.front = 1; out.push(o); continue; }
    const cut = (l) => { const n = new THREE.BufferGeometry(); for (const k in g.attributes) n.setAttribute(k, g.attributes[k]); n.setIndex(new THREE.BufferAttribute(new a.constructor(l), 1)); return n; };
    const f = new THREE.Mesh(cut(A), o.material); f.name = o.name + '_front'; f.position.copy(o.position); f.quaternion.copy(o.quaternion); f.scale.copy(o.scale); f.castShadow = o.castShadow; f.receiveShadow = o.receiveShadow; f.renderOrder = o.renderOrder; f.userData = { ...o.userData, name: (o.userData.name || o.name) + '_front', front: 1 }; o.geometry = cut(B); o.parent.add(f); f.updateMatrixWorld(true); out.push(f); }
  return out;
}

/** Moves the corners that `test` picks along z (world metres). */
export function shiftZ(root, re, test, dz) {
  const v = new THREE.Vector3(), inv = new THREE.Matrix4(); root.updateMatrixWorld(true);
  root.traverse((o) => { if (!o.isMesh || !re.test(o.material.name)) return; const p = o.geometry.attributes.position; inv.copy(o.matrixWorld).invert(); let n = 0; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); if (!test(v)) continue; if (!n++ && !(p.array instanceof Float32Array)) { const f = new Float32Array(p.count * 3), q = new THREE.Vector3(); for (let k = 0; k < p.count; k++) q.fromBufferAttribute(p, k).toArray(f, k * 3); o.geometry.setAttribute('position', new THREE.BufferAttribute(f, 3)); } v.z += typeof dz === 'function' ? dz(v) : dz; v.applyMatrix4(inv); o.geometry.attributes.position.setXYZ(i, v.x, v.y, v.z); } });
}

// middles and radii of the separate lamps in a mesh (globes, shades), found by their joined corners
function bodies(o) {
  const p = o.geometry.attributes.position, a = o.geometry.index.array, up = new Int32Array(p.count).map((_, i) => i), root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, v = new THREE.Vector3(), M = new Map(), out = [];
  for (let t = 0; t < a.length; t += 3) { const r = root(a[t]); up[root(a[t + 1])] = r; up[root(a[t + 2])] = r; }
  for (const i of a) { const r = root(i), b = M.get(r) || M.set(r, new THREE.Box3()).get(r); b.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld)); }
  for (const b of M.values()) { const h = out.find((q) => q.distanceToPoint(b.getCenter(v)) < .12); if (h) h.union(b); else out.push(b.clone()); } return out.map((b) => { const c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()); return [c.x, c.y, c.z, (s.x + s.z) / 4, s.y / 2]; });
}

export function createHallFront(engine, scene, lamps = []) {
  const W = 2048, H = Math.round(W * TOP / (2 * X) / 2) * 2, near = BACK, far = BACK + DEEP + 1;
  const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 4 }); rt.depthTexture = new THREE.DepthTexture(W, H, THREE.UnsignedIntType); rt.depthTexture.minFilter = rt.depthTexture.magFilter = THREE.NearestFilter;
  const u = { tRoom: { value: rt.texture }, tDeep: { value: rt.depthTexture }, uIn: { value: 0 }, fogColor: { value: new THREE.Color() }, fogDensity: { value: 0 } };
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: true, fog: true, side: THREE.DoubleSide, uniforms: u, vertexShader: `varying vec3 vP;\n#include <fog_pars_vertex>\nvoid main(){ vP = (modelMatrix * vec4(position, 1.)).xyz; vec4 mvPosition = viewMatrix * vec4(vP, 1.); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}`,
    fragmentShader: `varying vec3 vP; uniform sampler2D tRoom, tDeep; uniform float uIn;\n#include <fog_pars_fragment>
      const vec2 HALF = vec2(${X.toFixed(3)}, ${(TOP / 2).toFixed(3)}); const float D = ${BACK.toFixed(1)}, FAR = ${far.toFixed(1)};
      vec2 at(vec2 e, vec2 k, float s) { vec2 c = vec2(0., ${CY.toFixed(2)}), p = e + k * s; p = c + (p - c) * D / (D + s); return vec2(.5 - p.x / (2. * HALF.x), p.y / (2. * HALF.y)); } // the camera looked south, so its right hand is west
      float deep(vec2 q) { float z = texture2D(tDeep, q).x * 2. - 1.; return 2. * D * FAR / (FAR + D - z * (FAR - D)) - D; }
      void main(){ vec3 d = normalize(vP - cameraPosition); if (d.z < .02) discard; vec2 k = d.xy / d.z, e = vP.xy; const float N = 30.; float a = 0., b = ${DEEP.toFixed(1)}; vec2 q; bool hit = false;
        for (float i = 1.; i <= N; i++) { float s = ${DEEP.toFixed(1)} * i / N, o = s - deep(clamp(at(e, k, s), vec2(.001), vec2(.999))); if (o >= 0. && o < 1.7) { b = s; hit = true; break; } a = s; } // passing well behind a chair or a person is not a hit
        if (hit) for (int i = 0; i < 5; i++) { float s = (a + b) * .5; if (deep(clamp(at(e, k, s), vec2(.001), vec2(.999))) <= s) b = s; else a = s; }
        else { q = at(e, k, b); float w = 0.; for (float i = 1.; i < 14.; i++) { w = (mod(i, 2.) < .5 ? -1. : 1.) * i * .006; if (deep(clamp(q + vec2(w, 0.), vec2(.001), vec2(.999))) > ${(DEEP * .72).toFixed(1)}) break; } e.x -= w * 2. * HALF.x; } // the wall behind the thing was never seen: take the piece beside it
        q = clamp(at(e, k, b), vec2(.001), vec2(.999)); vec2 g = e / (2. * HALF); vec3 col = textureGrad(tRoom, q, dFdx(g), dFdy(g)).rgb; gl_FragColor = vec4(col, uIn);\n#include <fog_fragment>\n}` });
  m.onBeforeCompile = basePatch; m.name = 'hall picture';
  const g = new THREE.PlaneGeometry(2 * X, TOP); g.translate(0, TOP / 2, Z); const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 1.5; mesh.castShadow = mesh.receiveShadow = false; mesh.userData.noCollide = true; mesh.userData.noProbe = true; mesh.visible = false; mesh.name = 'hall picture'; scene.add(mesh);
  // The lamps hang in the middle of the room, thin and bright: in a picture with one depth each would drag a bright trail behind it. They are drawn by themselves, where they are, but at the depth of the glass.
  const L = []; lamps.forEach((o) => bodies(o).forEach((b) => L.push({ b, c: o.material.emissive.clone().multiplyScalar(o.material.emissiveIntensity) }))); const lg = new THREE.InstancedBufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); lg.setIndex([0, 1, 2, 0, 2, 3]); lg.instanceCount = L.length;
  lg.setAttribute('a', new THREE.InstancedBufferAttribute(new Float32Array(L.flatMap((l) => l.b.slice(0, 3))), 3)); lg.setAttribute('r', new THREE.InstancedBufferAttribute(new Float32Array(L.flatMap((l) => l.b.slice(3))), 2)); lg.setAttribute('c', new THREE.InstancedBufferAttribute(new Float32Array(L.flatMap((l) => l.c.toArray())), 3));
  const lm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uIn: u.uIn, uPx: { value: .001 } }, vertexShader: `attribute vec3 a, c; attribute vec2 r; uniform float uPx; varying vec2 vQ, vE; varying vec3 vC; varying float vK; void main(){ vec4 mv = viewMatrix * vec4(a, 1.); float px = -mv.z * uPx; vec2 w = max(r, vec2(px)); vK = r.x * r.y / (w.x * w.y); vec2 g = w + px; vQ = position.xy * g / w; vC = c; mv.xy += position.xy * g; vec3 wp = (inverse(viewMatrix) * mv).xyz, h = cameraPosition + (wp - cameraPosition) * ((${Z.toFixed(2)} - cameraPosition.z) / (wp.z - cameraPosition.z)); vE = h.xy; vec4 q = projectionMatrix * viewMatrix * vec4(h, 1.); gl_Position = projectionMatrix * mv; gl_Position.z = (q.z / q.w - 1e-6) * gl_Position.w; }`,
    fragmentShader: `uniform float uIn; varying vec2 vQ, vE; varying vec3 vC; varying float vK; void main(){ float d = length(vQ), w = fwidth(d); if (abs(vE.x) > ${X} || vE.y < 0. || vE.y > ${TOP}) discard; float e = sqrt(max(1. - d * d, 0.)); gl_FragColor = vec4(vC * (.30 + .45 * e), (1. - smoothstep(1. - w, 1. + w, d)) * uIn * vK); }` }); lm.onBeforeCompile = () => {}; const lampMesh = new THREE.Mesh(lg, lm); lampMesh.frustumCulled = false; lampMesh.renderOrder = 1.55; lampMesh.userData.noCollide = lampMesh.userData.noProbe = true; mesh.add(lampMesh);
  const cam = new THREE.PerspectiveCamera(); cam.position.set(0, CY, Z - BACK); cam.rotation.set(0, Math.PI, 0); cam.updateMatrixWorld(true); cam.projectionMatrix.makePerspective(-X, X, TOP - CY, -CY, near, far); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.near = near; cam.far = far;
  const api = { mesh, texture: rt.texture, taken: false, k: 0,
    /** takes the picture; `off`: what must not be in it (the front itself, someone who walks about) */
    take(more = []) { const off = [...more, ...lamps], r = engine.renderer, vis = off.map((o) => o.visible), was = r.getRenderTarget(), on = mesh.visible, lp = engine.lamp.intensity, fog = G.uFogDensity.value; off.forEach((o) => { o.visible = false; }); mesh.visible = false; engine.lamp.intensity = 0; G.uFogDensity.value = 0; r.setRenderTarget(rt); r.setClearColor(0x000000, 1); r.clear(); r.render(scene, cam); r.setRenderTarget(was); G.uFogDensity.value = fog; engine.lamp.intensity = lp; mesh.visible = on; off.forEach((o, i) => { o.visible = vis[i]; }); api.taken = true; },
    /** how much of the picture stands before the room: 0 beside the glass, 1 from 28 m on. Returns true while the room itself has to be drawn. */
    see(p, inside) { if (!api.taken || inside) { mesh.visible = false; api.k = 0; return true; } const dx = Math.max(Math.abs(p.x) - X, 0), dy = Math.max(p.y - TOP, 0), dz = Z - p.z, d = Math.hypot(dx, dy, dz); lm.uniforms.uPx.value = 1.1 / (engine.H * engine.camera.projectionMatrix.elements[5]); if (dz < 0.5) { mesh.visible = false; api.k = 1; return false; } api.k = THREE.MathUtils.smoothstep(d, 20, 28); u.uIn.value = api.k; mesh.visible = api.k > 0.002; return api.k < 0.999; },
    dispose() { rt.dispose(); rt.depthTexture.dispose(); m.dispose(); g.dispose(); lm.dispose(); lg.dispose(); mesh.removeFromParent(); } };
  return api;
}
