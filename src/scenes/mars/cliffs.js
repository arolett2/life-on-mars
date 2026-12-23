// Cliff walls as real blocks: beds, ledges and joints from tools/bl/mars_cliffs.py. The file holds small vertex grids; triangles are made here.
import * as THREE from 'three';
import { basePatch } from '../../core/shading.js';

export async function createCliffs(ctx, T) {
  const s = (await fetch(ctx.assetURL('sets/mars_cliffs.bin'))).body.pipeThrough(new DecompressionStream('gzip')), buf = await new Response(s).arrayBuffer(), hl = new Uint32Array(buf, 0, 1)[0], J = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl)));
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.94, side: THREE.DoubleSide }), U = T.uniforms;
  mat.onBeforeCompile = function (s, r) { basePatch.call(this, s, r); for (const k of ['tLC', 'tLD', 'tG']) s.uniforms[k] = U[k];
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aC; varying vec2 vC; varying vec3 vWp;').replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0., 1., 0.);').replace('#include <begin_vertex>', '#include <begin_vertex>\nvC = aC; vWp = (modelMatrix * vec4(position, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', `precision highp sampler2DArray; uniform sampler2DArray tLC, tLD; uniform sampler2D tG; varying vec2 vC; varying vec3 vWp; float gAO = 1.;
      float gx(float y, float k){ return texture2D(tG, vec2(y, k)).r; }
      void tri(vec3 q, vec3 w, float t, inout vec3 c, inout vec3 d, vec3 N, out vec3 nn) { nn = vec3(0.); vec3 a;
        a = texture(tLD, vec3(q.zy / t, 2.)).xyz; c += texture(tLC, vec3(q.zy / t, 2.)).rgb * w.x; d += a * w.x; nn += vec3(0., a.y * 2. - 1., (a.x * 2. - 1.)) * w.x;
        a = texture(tLD, vec3(q.xz / t, 2.)).xyz; c += texture(tLC, vec3(q.xz / t, 2.)).rgb * w.y; d += a * w.y; nn += vec3(a.x * 2. - 1., 0., a.y * 2. - 1.) * w.y;
        a = texture(tLD, vec3(q.xy / t, 2.)).xyz; c += texture(tLC, vec3(q.xy / t, 2.)).rgb * w.z; d += a * w.z; nn += vec3(a.x * 2. - 1., a.y * 2. - 1., 0.) * w.z; }
      void main() {`).replace('#include <normal_fragment_maps>', `
      { vec3 G = normalize(cross(dFdx(vWp), dFdy(vWp))), w = pow(abs(G), vec3(4.)); w /= w.x + w.y + w.z; float dist = length(vWp - cameraPosition), soft = 1. - smoothstep(.07, .10, vC.x);
        vec3 c = vec3(0.), d = vec3(0.), n1, n2, c2 = vec3(0.), d2 = vec3(0.); tri(vWp, w, 4.6, c, d, G, n1); tri(vWp.yzx * vec3(1., 1., 1.) + 3.7, w.yzx, 1.15, c2, d2, G, n2); n2 = n2.zxy;
        float near = 1. - smoothstep(18., 70., dist), fr = smoothstep(200., 330., dist); /* far off, beds and weathering show, single blocks do not */ vec4 g1 = texture2D(tG, vWp.xz * .021 + vWp.y * .013), g2 = texture2D(tG, vec2(vWp.x + vWp.z, vWp.y * 2.) * .11);
        // fine beds inside each block: level, thin, uneven, with a little sag
        float y = vWp.y + (g1.r - .5) * .8 + (g2.r - .5) * .12, lm = gx(y * .115, .13) * .5 + gx(y * .37, .57) * .32 + gx(y * 1.13, .81) * .18, wall = 1. - abs(G.y);
        float lum = dot(c, vec3(.333)) / .125, lu2 = mix(1., dot(c2, vec3(.333)) / .125, near * .7);
        vec3 a = mix(vec3(.098, .078, .068), vec3(.262, .176, .124), clamp(mix(vC.x * 1.15 - .1, .46 + (g1.b - .5) * .7, fr * .8) + (lm - .5) * mix(1.1, 1.9, fr) * wall, 0., 1.)); a = mix(a, vec3(.090, .086, .088), smoothstep(.62, .80, g1.g + (vC.x - .5) * .3) * .55);
        a = mix(a, mix(vec3(.165, .108, .078), vec3(.262, .172, .118), lm), soft); a *= mix(1., clamp(lum, .45, 1.7), .8) * mix(1., clamp(lu2, .5, 1.6), .65);
        vec3 N = normalize(mix(G, normalize(vec3(G.x, G.y * .35, G.z) + (texture2D(tG, vec2((vWp.x + vWp.z) * .021, vWp.y * .034)).rgb - .5) * 2.2), fr * .6) + (n1 * .85 + n2 * .55 * near) * vec3(1., 1., 1.) + vec3(0., (gx((y + .06) * .37, .57) - gx((y - .06) * .37, .57)) * 2.2 + (gx((y + .02) * 1.13, .81) - gx((y - .02) * 1.13, .81)) * 1.2 * near, 0.) * wall);
        float up = smoothstep(.45, .85, G.y * .75 + N.y * .3 + (g2.g - .5) * .35), run = smoothstep(.55, .85, texture2D(tG, vec2((vWp.x + vWp.z) * .35, vWp.y * .025)).r) * wall * .30;
        a = mix(a, vec3(.35, .222, .143) * (.85 + .3 * g2.r), max(up * .85, run * (1. - soft * .5)));  // dust on the ledges and running down from them
        float cy = mix(vC.y, .35 + .65 * vC.y, fr), cv = cy * cy; gAO = mix(.10, 1., cv) * mix(.75, 1., d.z); a *= mix(.55, 1., cy);
        diffuseColor.rgb = a; normal = normalize((viewMatrix * vec4(N, 0.)).xyz);
        #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1
          vec3 sd = inverseTransformDirection(directionalLights[0].direction, viewMatrix); gSunVis = smoothstep(-.03, .10, dot(G, sd)) * smoothstep(.10, .45, vC.y);
        #endif
      }`).replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= gAO; reflectedLight.indirectSpecular *= gAO * .6;'); };
  mat.customProgramCacheKey = () => 'mars-cliff';
  const group = new THREE.Group(), col = [], parts = []; let off = 4 + hl; group.name = 'cliffs';
  for (const h of J.parts) { const P = new Float32Array(h.n * 3), C = new Uint8Array(h.n * 2), I16 = new DataView(buf, off, h.n * 8); for (let i = 0; i < h.n; i++) { for (let k = 0; k < 3; k++) P[i * 3 + k] = I16.getInt16(i * 8 + k * 2, true) * 0.02; C[i * 2] = I16.getUint8(i * 8 + 6); C[i * 2 + 1] = I16.getUint8(i * 8 + 7); } off += h.n * 8;
    const idx = [], lo = []; let b = 0; const N = new THREE.Vector3(); for (let q = 0; q < h.d.length; q += 3) { const m = h.d[q], n = h.d[q + 1], f = h.d[q + 2]; for (let i = 0; i < m - 1; i++) for (let j = 0; j < n - 1; j++) { const a0 = b + i * n + j, a1 = a0 + 1, b0 = a0 + n, b1 = b0 + 1; f ? idx.push(a0, a1, b0, a1, b1, b0) : idx.push(a0, b0, a1, a1, b0, b1); }
      // the far version keeps the corners of a block and drops everything on its faces
      let U = [], V; if (n === 3) { for (let i = 0; i < m; i++) U.push(i); V = [0, 1, 2]; } else if (m > 9) { for (let i = 0; i < m - 1; i += 2) U.push(i); U.push(m - 1); V = [0, n >> 1, n - 1]; } else { U = m > 5 ? [0, 2, m - 3, m - 1] : [0, 2, m - 1]; V = [0, 2, n - 3, n - 1]; }
      for (let i = 0; i < U.length - 1; i++) for (let j = 0; j < V.length - 1; j++) { const a0 = b + U[i] * n + V[j], a1 = b + U[i] * n + V[j + 1], b0 = b + U[i + 1] * n + V[j], b1 = b + U[i + 1] * n + V[j + 1]; f ? lo.push(a0, a1, b0, a1, b1, b0) : lo.push(a0, b0, a1, a1, b0, b1); }
      b += m * n; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aC', new THREE.BufferAttribute(C, 2, true)); g.setIndex(idx); g.computeBoundingSphere(); g.computeBoundingBox(); const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', g.attributes.position); g2.setAttribute('aC', g.attributes.aC); g2.setIndex(lo); g2.boundingSphere = g.boundingSphere;
    // mean direction of the faces: a sector that looks away from the eye is not drawn
    for (let i = 0; i < idx.length; i += 3) { const [a, c, d] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3], ux = P[c] - P[a], uy = P[c + 1] - P[a + 1], uz = P[c + 2] - P[a + 2], vx = P[d] - P[a], vy = P[d + 1] - P[a + 1], vz = P[d + 2] - P[a + 2]; N.x += uy * vz - uz * vy; N.z += ux * vy - uy * vx; }
    const m = new THREE.Mesh(g, mat); m.position.set(h.x, 0, h.z); m.castShadow = m.receiveShadow = true; m.name = 'cliff_' + h.o; m.userData = { hi: g, lo: g2, n: N.setY(0).normalize().clone(), o: h.o }; m.updateMatrixWorld(true); group.add(m); parts.push(m); col.push(m); }
  const F = new Float32Array(buf.slice(off, off + J.fallen * 20)), fallen = []; for (let i = 0; i < J.fallen; i++) fallen.push([...F.subarray(i * 5, i * 5 + 5)]);
  const v = new THREE.Vector3();
  return { group, colliders: col, fallen, cull(cam) { const e = v.setFromMatrixPosition(cam.matrixWorld); for (const m of parts) { const s = m.geometry.boundingSphere, dx = s.center.x + m.position.x - e.x, dz = s.center.z + m.position.z - e.z, L = Math.hypot(dx, dz); m.geometry = L > 240 + s.radius ? m.userData.lo : m.userData.hi; m.castShadow = L < 260 + s.radius; m.visible = m.userData.o === 'pit' ? L < 330 : m.userData.o === 'cr' ? L < 420 : L < s.radius * 1.8 || (dx * m.userData.n.x + dz * m.userData.n.z) / L < 0.30; } },
    dispose() { parts.forEach((m) => { m.userData.hi.dispose(); m.userData.lo.dispose(); }); mat.dispose(); } };
}
