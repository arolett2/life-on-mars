// What the auger throws up: a ragged heap round each hole, made of the same soil as the ground it lies on (same pictures, same tones), thin at the edge until it is gone, with crushed ice in it where there was ice.
import * as THREE from 'three';
import { basePatch } from '../../../core/shading.js';
import { vn } from './ground.js';
const lerp = THREE.MathUtils.lerp, UP = new THREE.Vector3(0, 1, 0);

export function makeSpoil({ T, ground, NH }) {
  const g = new THREE.PlaneGeometry(1, 1, 84, 20), mouth = new THREE.CircleGeometry(0.088, 32).rotateX(-Math.PI / 2), N = NH + 1;
  { const p = g.attributes.position, uv = g.attributes.uv, prof = [[0.078, -0.07], [0.083, 0.012], [0.102, 0.068], [0.145, 0.094], [0.205, 0.080], [0.285, 0.045], [0.39, 0.019], [0.52, 0.006], [0.68, 0.001]], cover = new Float32Array(p.count), at = (k) => { const q = k * (prof.length - 1), i = Math.min(prof.length - 2, Math.floor(q)); return [0, 1].map((j) => lerp(prof[i][j], prof[i + 1][j], q - i)); };
    for (let i = 0; i < p.count; i++) { const a = uv.getX(i) * 6.283185, k = 1 - uv.getY(i), [r0, y0] = at(k), c = Math.cos(a), s = Math.sin(a), out = Math.min(1, k * 2.2), n1 = vn(c * 1.6 + 5, s * 1.6 + 5) - 0.5, n2 = vn(c * r0 * 22 + 40, s * r0 * 22 + 40) - 0.5, n3 = vn(c * r0 * 60 + 90, s * r0 * 60 + 90) - 0.5, r = r0 * (1 + out * (0.42 * n1 + 0.10 * n2)); p.setXYZ(i, c * r, y0 + out * (0.030 * n1 * (y0 > 0.004 ? 1 : 0) + (0.026 * n2 + 0.014 * n3) * Math.min(1, y0 * 40)), -s * r); cover[i] = 1 - k; }
    g.setAttribute('cover', new THREE.BufferAttribute(cover, 1)); g.computeVertexNormals(); }
  const aIce = new THREE.InstancedBufferAttribute(new Float32Array(N), 1); g.setAttribute('aIce', aIce);
  const U = T.uniforms, m = new THREE.MeshStandardMaterial({ roughness: 0.97, metalness: 0, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }); m.name = 'spoil';
  m.onBeforeCompile = function (s, r) { basePatch.call(this, s, r); for (const k of ['tLC', 'tLD', 'tG']) s.uniforms[k] = U[k];
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float cover, aIce; varying float vC, vI; varying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvC = cover; vI = aIce; vWp = (modelMatrix * instanceMatrix * vec4(position, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      precision highp sampler2DArray; uniform sampler2DArray tLC, tLD; uniform sampler2D tG; varying float vC, vI; varying vec3 vWp; vec2 gS = vec2(0.); float gAo = 1.;
      vec2 unQ(vec2 q){ vec2 n = q * 2. - 1.; return n / sqrt(max(1. - dot(n, n), .10)); }`)
      .replace('#include <map_fragment>', `{ vec2 p = vWp.xz + vWp.y * vec2(.6, .4); vec4 a = texture(tLC, vec3(p / 1.5, 0.)), b = texture(tLC, vec3(p / .30 + .37, 3.)), e = texture(tLD, vec3(p / 1.5, 0.)), f = texture(tLD, vec3(p / .30 + .37, 3.)); vec3 g1 = texture(tG, p * .31).rgb, g2 = texture(tG, p * 1.7).rgb; float lum = dot(b.rgb, vec3(.35, .45, .20)) / .108;
        vec3 c = mix(a.rgb, vec3(.190, .103, .061), .55) * mix(1., clamp(lum, .5, 1.7), .55) * (.72 + .28 * g1.r); c = mix(vec3(dot(c, vec3(.35, .45, .20))), c, .88); // fresh from below: a little darker and redder than what the wind has bleached
        float w = vI * smoothstep(.22, .70, vC + (g2.g - .5) * .9) * smoothstep(.16, .40, g2.r * .6 + b.a * .5); c = mix(c, vec3(.46, .47, .47) * (.75 + .5 * g2.b), clamp(w, 0., 1.) * .72);
        gS = unQ(e.xy) * .6 + unQ(f.xy) * .8; gAo = mix(1., f.a, .6); diffuseColor.rgb = clamp(c, 0., .9);
        diffuseColor.a = clamp(smoothstep(.02, .34, vC * 1.7 + (g1.g - .42) * .40 + (b.a - .40) * .35 + (g2.r - .42) * .20), 0., 1.); if (diffuseColor.a < .01) discard; }`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + (viewMatrix * vec4(-gS.x, 0., -gS.y, 0.)).xyz * .75);')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= gAo;'); };
  m.customProgramCacheKey = () => 'mars-spoil';
  const dark = new THREE.MeshBasicMaterial({ color: 0x050302 }), group = new THREE.Group(), im = (a, b) => { const o = new THREE.InstancedMesh(a, b, N); o.count = 0; o.frustumCulled = false; group.add(o); return o; }, heap = im(g, m), hole = im(mouth, dark), M = new THREE.Matrix4(), I = new THREE.Quaternion(), V = (x, y, z) => new THREE.Vector3(x, y, z); heap.receiveShadow = true; heap.renderOrder = 1;
  const slope = (x, z) => { const n = T.normalAt?.(x, z); return n ? new THREE.Quaternion().setFromUnitVectors(UP, n.isVector3 ? n : V(...n)) : I; };
  return { group, draw(list) { const l = list.slice(-N); l.forEach(([x, z, k, w], i) => { const y = ground(x, z), q = slope(x, z); heap.setMatrixAt(i, M.compose(V(x, y + 0.002, z), q, V(1, lerp(0.3, 1.05, k), 1).multiplyScalar(lerp(0.8, 1.15, k)))); hole.setMatrixAt(i, M.compose(V(x, y + 0.034, z), q, V(1, 1, 1))); aIce.setX(i, Math.min(1, w * 1.4)); }); heap.count = hole.count = l.length; for (const o of [heap, hole]) { o.visible = l.length > 0; o.instanceMatrix.needsUpdate = true; } aIce.needsUpdate = true; },
    dispose() { g.dispose(); mouth.dispose(); m.dispose(); dark.dispose(); } };
}
