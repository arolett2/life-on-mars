// Tens of thousands of stones. Twelve sculpted shapes in four levels of detail, scattered by a density map in four size classes.
// Cells are generated on demand from a hash of their position, so the same stone is always in the same place.
import * as THREE from 'three';
import { basePatch } from '../../core/shading.js';
import { loadGLB } from '../../core/set.js';
import { TERRAIN_VERT } from './terrain.js';
import { LAYER_GLSL } from './ground.js';

const CLASSES = [ // cell size m, stones per m2 at density 1, radius min max, power, view distance
  { cell: 80, d: 0.0042, a: 0.55, b: 2.6, p: 2.3, far: 1100 }, { cell: 32, d: 0.095, a: 0.17, b: 0.60, p: 2.2, far: 210 }, { cell: 10, d: 1.75, a: 0.05, b: 0.19, p: 2.3, far: 50 }, { cell: 3, d: 34, a: 0.014, b: 0.06, p: 2.2, far: 15 }];
const PICK = { 1: [0, 2, 5, 6, 9, 10], 2: [0, 2, 5, 9], 3: [1, 7] };                 // small on screen: fewer shapes, fewer draw calls
const LOD = [0.15, 0.046, 0.0135];   // radius / distance
const rng = (s) => () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

export async function createRocks(ctx, T, blocked, fallen = []) {
  const extra = new Map(); for (const [x, y, z, r, u] of fallen) { const k = Math.floor(x / CLASSES[0].cell) * 100003 + Math.floor(z / CLASSES[0].cell); (extra.get(k) || extra.set(k, []).get(k)).push([x, y, z, r, u]); } // blocks that came off the cliffs
  const glb = await loadGLB(ctx.assetURL('sets/mars_rocks.glb')); glb.scene.updateMatrixWorld(true); const geo = []; glb.scene.traverse((o) => { const m = /DYN_rock_(\d+)_(\d)/.exec(o.name); if (m && o.isMesh) { const g = o.geometry.clone(); for (const k of Object.keys(g.attributes)) { const a = g.attributes[k]; if (k === 'position' || k === 'normal') { const f = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { f[i * 3] = a.getX(i); f[i * 3 + 1] = a.getY(i); f[i * 3 + 2] = a.getZ(i); } g.setAttribute(k, new THREE.BufferAttribute(f, 3)); } else g.deleteAttribute(k); } g.applyMatrix4(o.matrixWorld); (geo[m[1]] ??= [])[m[2]] = g; } });
  const U = T.uniforms, mat = new THREE.MeshStandardMaterial({ roughness: 0.92 });
  mat.onBeforeCompile = function (s, r) { basePatch.call(this, s, r); for (const k of ['tH', 'tHF', 'tDH', 'tS1v', 'tS2v', 'tLC', 'tLD', 'tG', 'uSunEl']) s.uniforms[k] = U[k]; s.uniforms.uEye = U.uEye; s.uniforms.uDetAmp = U.uDetAmp;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vL, vLN, vWp, vId, vAx, vAy; varying float vAb, vSc;' + TERRAIN_VERT).replace('#include <project_vertex>', `#include <project_vertex>
      { vec3 o = instanceMatrix[3].xyz; vSc = length(instanceMatrix[0].xyz); vL = position * vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); vLN = normal; vAx = normalize(instanceMatrix[0].xyz); vAy = normalize(instanceMatrix[1].xyz); vWp = (instanceMatrix * vec4(position, 1.)).xyz; vAb = vWp.y - hBase(vWp.xz) - hDet(vWp.xz); vId = fract(sin(vec3(dot(o.xz, vec2(12.98, 78.2)), dot(o.xz, vec2(39.3, 11.1)), dot(o.xz, vec2(73.1, 52.2)))) * 43758.5); }`);
    s.fragmentShader = s.fragmentShader.replace('void main() {', `${LAYER_GLSL} uniform sampler2D tG, tS2v; uniform float uSunEl; varying vec3 vL, vLN, vWp, vId, vAx, vAy; varying float vAb, vSc; float gAO = 1.;
      // one flat side of the stone: colour, height and open sky; the slope goes back into the axes of the stone
      void side(vec2 p, vec3 U, vec3 V, float w, float t, float L, inout vec4 c, inout float ao, inout vec3 g){ if (w > .02) { vec4 a = texture(tLC, vec3(p / t, L)), d = texture(tLD, vec3(p / t, L)); vec2 s = unS(d.xy); c += a * w; ao += d.a * w; g += (U * s.x + V * s.y) * w; } }
      void main() {`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 nl = normalize(vLN), aw = pow(max(abs(nl), vec3(1e-3)), vec3(6.)); aw /= aw.x + aw.y + aw.z; float pale = step(.86, vId.x), L = pale > .5 ? 2. : 8., t = clamp(vSc * 2.4, .30, 3.2), ao = 0., dist = length(vViewPosition); vec4 c4 = vec4(0.); vec3 g = vec3(0.), q = vL * vec3(1., -1., 1.) + vId * 9.;
        side(q.zy, vec3(0., 0., 1.), vec3(0., -1., 0.), aw.x, t, L, c4, ao, g); side(q.xz, vec3(1., 0., 0.), vec3(0., 0., 1.), aw.y, t, L, c4, ao, g); side(q.xy, vec3(1., 0., 0.), vec3(0., -1., 0.), aw.z, t, L, c4, ao, g);
        vec3 Ng = inverseTransformDirection(normal, viewMatrix), ax = normalize(vAx), ay = normalize(vAy), az = cross(ax, ay); g -= nl * dot(g, nl); g = ax * g.x + ay * g.y + az * g.z; vec3 Nw = normalize(Ng - g * mix(.62, .30, smoothstep(12., 60., dist)));
        // dark basalt, grey, rusty, now and then a pale block out of the cliffs
        vec3 c = c4.rgb * (.72 + .85 * vId.z * vId.z); c = mix(c, vec3(dot(c, vec3(.35, .45, .2))) * vec3(1.42, .92, .66), smoothstep(.72, .95, vId.y) * .75);
        vec4 n1 = texture2D(tG, vWp.xz * .23), n2 = texture2D(tG, vWp.xz * 1.3 + vWp.y * .7); vec3 dust = vec3(.300, .176, .102) * (.84 + .34 * n1.r);
        // dust settles on what looks up and in every hollow, and the wind keeps the edges clean
        float up = clamp(Ng.y * .75 + Nw.y * .35, 0., 1.), dk = smoothstep(.62, 1.08, up + (n2.r - .5) * .50 + (.5 - c4.a) * .35 + (vId.z - .5) * .30) * .86; dk = max(dk, (.10 + .22 * n1.g) * (1.2 - c4.a * .6));
        float sk = 1. - smoothstep(0., .020 + .16 * vSc * n2.g, vAb + (n2.r - .5) * .10 * vSc + (c4.a - .5) * .05 * vSc);
        c = mix(c, dust, dk); c = mix(c, dust * .86, sk * .92); Nw = normalize(mix(Nw, vec3(0., 1., 0.), sk * .7)); normal = normalize((viewMatrix * vec4(Nw, 0.)).xyz);
        gAO = mix(.38, 1., smoothstep(-.02 * vSc, .30 * vSc + .015, vAb)) * mix(1., ao, .9 * (1. - dk * .6)) * (.55 + .45 * clamp(Ng.y + .65, 0., 1.)); diffuseColor.rgb = clamp(c, 0., .8); roughnessFactor = mix(.84, .97, max(dk, sk));
        #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1
          { vec2 uv = (vWp.xz + 800.5) / 1601.; float hz = texture2D(tS2v, uv).b * .8; vec3 sdv = inverseTransformDirection(directionalLights[0].direction, viewMatrix); gSunVis = smoothstep(-.018, .022, uSunEl - hz * step(.004, hz) + max(vAb, 0.) * .02) * smoothstep(-.05, .14, dot(Ng, sdv)) * mix(1., ao, .5); }
        #endif
      }`).replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= gAO; reflectedLight.indirectSpecular *= gAO;'); };
  mat.customProgramCacheKey = () => 'mars-rock';
  const group = new THREE.Group(), CAP = [40, 260, 1900, 5000], meshes = geo.map((ls) => ls.map((g, l) => { const m = new THREE.InstancedMesh(g, mat, CAP[l]); m.count = 0; m.frustumCulled = false; m.castShadow = l < 3; m.receiveShadow = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(m); return m; }));
  // dark contact under every stone near the eye: smaller than a shadow-map texel, but it is what makes a stone sit
  const cg = new THREE.PlaneGeometry(2, 2); cg.rotateX(-Math.PI / 2); const cm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6,
    vertexShader: 'varying vec2 vP; varying float vF; void main(){ vP = position.xz; vec4 mv = viewMatrix * instanceMatrix * vec4(position, 1.); vF = 1. - smoothstep(8., 14., -mv.z); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying vec2 vP; varying float vF; void main(){ float r = length(vP); gl_FragColor = vec4(.030, .022, .018, (1. - smoothstep(.55, 1., r)) * .50 * vF); }' });
  const contact = new THREE.InstancedMesh(cg, cm, 1800); contact.count = 0; contact.frustumCulled = false; contact.renderOrder = 1; contact.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(contact); const cM = new THREE.Matrix4(), cN = new THREE.Vector3(), cP = new THREE.Vector3(), cS = new THREE.Vector3(), cQ = new THREE.Quaternion();
  const cells = CLASSES.map(() => new Map()), nrm = new THREE.Vector3(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), sv = new THREE.Vector3(), pv = new THREE.Vector3();
  const flat = [3, 4], shapes = geo.length;
  function cell(c, i, j) {
    const K = CLASSES[c], key = i * 100003 + j, M = cells[c]; let r = M.get(key); if (r) return r; const R = rng((i * 73856093) ^ (j * 19349663) ^ (c * 83492791)), n = K.d * K.cell * K.cell, list = []; const k = Math.floor(n) + (R() < n % 1 ? 1 : 0);
    for (let a = 0; a < k; a++) { const x = (i + R()) * K.cell, z = (j + R()) * K.cell, u = R(), s0 = R(), s1 = R(), s2 = R(), yaw = R() * 6.283, tl = R(), tz = R(); if (Math.abs(x) > 790 || Math.abs(z) > 790) continue; let d = T.density(x, z); if (c >= 2 && Math.hypot(x / 1.25, z - 305) < 135 && T.mask.road(x, z) < 0.25) d = Math.max(d, 0.30); // the field is cleared of boulders, not of stones
       d = c === 0 ? d * d * 1.5 : c === 3 ? d * 0.8 + 0.1 * (d > 0.02) : d; if (u > d || blocked(x, z, c)) continue;
      const rad = Math.min(K.b, K.a * Math.pow(1 - s0 * 0.999, -1 / K.p)), slab = T.mask.rock(x, z) > 0.4, sh = slab && s1 < 0.55 ? flat[Math.floor(s2 * 2)] : Math.floor(s1 * shapes), y = T.heightAt(x, z), hs = 0.72 + s2 * 0.6; T.normalAt(x, z, nrm, Math.max(0.2, rad * 0.8)); const nx = nrm.x, nz = nrm.z, st = Math.sqrt(1 - nrm.y * nrm.y); if (st > 0.78) continue;
      q.setFromUnitVectors(UP, nrm.lerp(UP, 0.25).normalize()); q2.setFromAxisAngle(UP, yaw); q.multiply(q2); q2.setFromAxisAngle(sv.set(1, 0, 0), (tl - 0.5) * 0.5); q.multiply(q2); const sink = (0.20 + 0.34 * tz) * rad * hs * (flat.includes(sh) ? 0.35 : 1) + rad * st * 0.35;
      const m = new Float32Array(16); new THREE.Matrix4().compose(pv.set(x, y - sink, z), q, sv.set(rad, rad * hs, rad * (0.85 + tl * 0.3))).toArray(m); list.push({ x, y, z, r: rad, s: sh, m, nx, nz }); }
    if (c === 0) for (const [x, , z, rad, u] of extra.get(key) || []) { const y = T.heightAt(x, z), sh = [0, 2, 5, 6, 9, 10][Math.floor(u * 6)], v = (u * 97.3) % 1, w = (u * 531.7) % 1; q.setFromEuler(new THREE.Euler((v - 0.5) * 1.1, w * 6.283, (w - 0.5) * 1.1)); const hs = 0.7 + v * 0.45, m = new Float32Array(16); new THREE.Matrix4().compose(pv.set(x, y - rad * (0.12 + 0.3 * w), z), q, sv.set(rad, rad * hs, rad * (0.7 + w * 0.5))).toArray(m); list.push({ x, y, z, r: rad, s: sh, m, nx: 0, nz: 0 }); }
    M.set(key, list); if (M.size > 4000) M.delete(M.keys().next().value); return list;
  }
  const S = { group, meshes, geo, mat, last: new THREE.Vector3(1e9, 0, 0), dir: new THREE.Vector3(), total: 0,
    big() { const o = []; for (let i = -10; i < 10; i++) for (let j = -10; j < 10; j++) o.push(...cell(0, i, j)); return o; },
    colliders() { const by = {}; S.big().forEach((r) => (by[r.s] ??= []).push(r)); return Object.entries(by).map(([s, l]) => { const m = new THREE.InstancedMesh(geo[s][3], mat, l.length); l.forEach((r, i) => m.setMatrixAt(i, new THREE.Matrix4().fromArray(r.m))); return m; }); },
    near(c, x, z, rad, fn) { const K = CLASSES[c]; for (let i = Math.floor((x - rad) / K.cell); i <= Math.floor((x + rad) / K.cell); i++) for (let j = Math.floor((z - rad) / K.cell); j <= Math.floor((z + rad) / K.cell); j++) cell(c, i, j).forEach(fn); },
    update(cam) {
      const e = pv.setFromMatrixPosition(cam.matrixWorld).clone(), f = sv.set(0, 0, -1).applyQuaternion(cam.getWorldQuaternion(q)).clone(); if (S.last.distanceToSquared(e) < 0.8 && S.dir.dot(f) > 0.995) return; S.last.copy(e); S.dir.copy(f);
      f.y = 0; f.normalize(); const cosH = Math.cos(Math.atan(Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * cam.aspect) + 0.16), steep = Math.abs(S.dir.y) > 0.6; const cnt = meshes.map((l) => l.map(() => 0)); let tot = 0, nc = 0;
      CLASSES.forEach((K, c) => { const fr = K.far, i0 = Math.floor((e.x - fr) / K.cell), i1 = Math.floor((e.x + fr) / K.cell), j0 = Math.floor((e.z - fr) / K.cell), j1 = Math.floor((e.z + fr) / K.cell), hc = K.cell * 0.7072;
        for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const cx = (i + 0.5) * K.cell - e.x, cz = (j + 0.5) * K.cell - e.z, cd = Math.hypot(cx, cz); if (cd - hc > fr) continue; if (cd > 24 + hc && !steep && (cx * f.x + cz * f.z) < cosH * cd - hc) continue;
          for (const r of cell(c, i, j)) { const dx = r.x - e.x, dy = r.y - e.y, dz = r.z - e.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d > fr) continue; const dot = dx * f.x + dz * f.z; if (d > 22 && !steep && dot < cosH * Math.hypot(dx, dz) - r.r * 2) continue; const a = r.r / d; if (a < 0.0017) continue; let l = a > LOD[0] ? 0 : a > LOD[1] ? 1 : a > LOD[2] ? 2 : 3; if (d < 14 && nc < 1800 && r.r < 0.7) { cN.set(r.nx, Math.sqrt(Math.max(0, 1 - r.nx * r.nx - r.nz * r.nz)), r.nz); cS.setScalar(r.r * 1.28); contact.setMatrixAt(nc++, cM.compose(cP.set(r.x, r.y + 0.006, r.z), cQ.setFromUnitVectors(UP, cN), cS)); } let s = r.s; if (l > 0 && !(s === 3 || s === 4)) s = PICK[l][s % PICK[l].length]; while (l < 4 && cnt[s][l] >= CAP[l]) l++; if (l > 3) continue; meshes[s][l].instanceMatrix.array.set(r.m, cnt[s][l]++ * 16); tot++; } } });
      meshes.forEach((ls, s) => ls.forEach((m, l) => { m.count = cnt[s][l]; m.visible = m.count > 0; m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, m.count * 16); m.instanceMatrix.needsUpdate = true; })); S.total = tot; contact.count = nc; contact.visible = nc > 0; contact.instanceMatrix.needsUpdate = true;
    },
    dispose() { meshes.flat().forEach((m) => { m.dispose(); m.geometry.dispose(); }); mat.dispose(); contact.dispose(); cg.dispose(); cm.dispose(); } };
  return S;
}
