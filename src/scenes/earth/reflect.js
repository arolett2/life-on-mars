// Reflections a probe cannot do: the hall globes standing in the window.
import * as THREE from 'three';

// Each lamp's mirror image sits as far behind the glass as the lamp is in front of it, so it moves correctly as you walk.
// Strength is what plate glass returns (4 to 5 percent, more at a slant), and each pane bends the picture a little.
export function createGhosts(zGlass) {
  const P = []; for (const x of [-13.5, -4.5, 4.5, 13.5]) for (const y of [8, 14]) for (const [dx, dy, dz] of [[0, 0, 0], [.42, .1, .55], [-.32, .3, .95], [-.1, -.42, 1.4]]) { const z = 2 * zGlass + (y + dy); P.push([x + dx, 6.4 + dz, z]); }
  const u = { uK: { value: .0012 }, uZ: { value: zGlass } }, m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: u,
    vertexShader: `uniform float uZ; varying vec3 vN, vV; varying float vF; varying vec2 vG; void main(){ vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vec3 d = w.xyz - cameraPosition; float k = (uZ - cameraPosition.z) / d.z; vec2 g = cameraPosition.xy + d.xy * k; vG = g; vec2 id = floor(vec2(g.x / 3., g.y / 3.9)); float h = fract(sin(dot(id, vec2(12.9, 78.2))) * 43758.5); w.x += (h - .5) * .9; w.y += (fract(h * 7.1) - .5) * .6; vN = normalize(mat3(instanceMatrix) * normal); vV = normalize(-d); float c = abs(normalize(d).z); vF = .045 + .955 * pow(1. - c, 5.); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uK; varying vec3 vN, vV; varying float vF; varying vec2 vG; void main(){ if (vG.y < .45 || vG.y > 11.2 || abs(vG.x) > 17.9) discard; float e = max(dot(vN, vV), 0.); gl_FragColor = vec4(vec3(1., .86, .66) * 7. * min(vF, .16) * uK * 22. * e * e, 1.); }` });
  m.onBeforeCompile = () => {}; const o = new THREE.InstancedMesh(new THREE.SphereGeometry(.19, 16, 12), m, P.length), M = new THREE.Matrix4(); P.forEach((p, i) => o.setMatrixAt(i, M.makeTranslation(...p))); o.frustumCulled = false; o.renderOrder = 4; o.userData.noProbe = true; const g = new THREE.Group(); g.add(o);
  return { object3D: g, dispose() { o.geometry.dispose(); m.dispose(); } };
}

// The waxed floor of the hall. Its probe is taken with the lamps out, because a picture taken from one point puts a lamp six metres up in the wrong place for everybody else, and the white blotch slides along with whoever walks. Instead
// every globe has its true mirror image, as wide as the wax blurs it and in line with the lamp above. The two point lights that stand for the lamps elsewhere are left out here.
export function waxed(root, probe) {
  const done = new Set(), C = [[-13.5, 8], [-4.5, 8], [4.5, 8], [13.5, 8], [-13.5, 14], [-4.5, 14], [4.5, 14], [13.5, 14]], B = [[0, 0, 0], [.42, .1, .55], [-.32, .3, .95], [-.1, -.42, 1.4]], v = (a) => `vec3(${a.map((x) => x.toFixed(2)).join(', ')})`;
  root.traverse((o) => { const m = o.isMesh && o.material; if (!m || done.has(m) || !/^(terrazzo|marble)/.test(m.name) || !m.envMap) return; done.add(m); m.envMap = probe.texture; m.defines = { ...m.defines, LAMP_R: '1e3' }; const prev = m.onBeforeCompile, key = m.customProgramCacheKey();
    m.onBeforeCompile = function (s, r) { prev.call(this, s, r); s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      { vec3 gw = cameraPosition + inverseTransformDirection(-geometryViewDir, viewMatrix) * length(vViewPosition), Nw = inverseTransformDirection(geometryNormal, viewMatrix), Vw = normalize(cameraPosition - gw); float nv = max(dot(Nw, Vw), .02), a0 = max(material.roughness * material.roughness, .003); if (Nw.y > .5) {
        vec3 cl[8]; ${C.map(([x, y], i) => `cl[${i}] = ${v([x, 6.4, -y])};`).join(' ')} vec3 bl[4]; ${B.map(([x, y, z], i) => `bl[${i}] = ${v([x, z, -y])};`).join(' ')} vec3 Rw = reflect(-Vw, Nw); float sum = 0.;
        for (int i = 0; i < 8; i++) { vec3 L0 = cl[i] + vec3(0., .7, 0.) - gw; float near_ = dot(normalize(L0), Rw); if (near_ < .55) continue; for (int j = 0; j < 4; j++) { vec3 L = cl[i] + bl[j] - gw; float d2 = dot(L, L), a = min(a0 + .095 / sqrt(d2), 1.), a2 = a * a; L *= inversesqrt(d2); vec3 H = normalize(L + Vw); float nh = max(dot(Nw, H), 0.), nl = max(dot(Nw, L), 0.), q = nh * nh * (a2 - 1.) + 1., k = a * .5; sum += a0 * a0 / (3.1416 * q * q) / (4. * (nl * (1. - k) + k) * (nv * (1. - k) + k)) * nl * (.04 + .96 * pow(1. - max(dot(H, Vw), 0.), 5.)) * .1134 / d2; } }
        reflectedLight.directSpecular += vec3(1., .82, .60) * 7. * sum; } }`); }; m.customProgramCacheKey = () => key + '-waxed'; m.needsUpdate = true; });
}
