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
