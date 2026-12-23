// Reflections a probe cannot do: the hall globes standing in the window, and the changing-room mirror.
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

// Silvered glass from one sharp cube picture taken at the mirror, projected onto the walls of the room. Costs one draw call.
export function createMirror(engine, scene, { pos, w, h, min, max }) {
  const rt = new THREE.WebGLCubeRenderTarget(768, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), eye = pos.clone().add(new THREE.Vector3(-.12, .15, 0)), cam = new THREE.CubeCamera(.04, 40, rt); cam.position.copy(eye);
  const m = new THREE.ShaderMaterial({ uniforms: { tC: { value: null }, uMin: { value: new THREE.Vector3(...min) }, uMax: { value: new THREE.Vector3(...max) }, uP: { value: eye } }, vertexShader: `varying vec3 vW; varying vec2 vU; void main(){ vU = uv; vW = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
    fragmentShader: `uniform samplerCube tC; uniform vec3 uMin, uMax, uP; varying vec3 vW; varying vec2 vU; float hh(vec2 p){ return fract(sin(dot(p, vec2(12.98, 78.23))) * 43758.5); } float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hh(i), hh(i + vec2(1, 0)), f.x), mix(hh(i + vec2(0, 1)), hh(i + vec2(1, 1)), f.x), f.y); }
      void main(){ vec3 d = normalize(vW - cameraPosition), r = vec3(-d.x, d.yz); vec3 t = max((uMax - vW) / r, (uMin - vW) / r); vec3 q = vW + r * min(min(t.x, t.y), t.z) - uP; vec3 c = textureCube(tC, q).rgb * vec3(.84, .90, .87);
        float sm = ns(vU * vec2(9., 5.)) * ns(vU * vec2(31., 17.) + 4.), e = min(min(vU.x, 1. - vU.x) * ${w.toFixed(2)}, min(vU.y, 1. - vU.y) * ${h.toFixed(2)}), age = smoothstep(.07, .0, e - ns(vU * 23.) * .05); c = mix(c, textureCube(tC, q, 4.).rgb, .12 + sm * .35); c = mix(c, vec3(.030, .028, .025), age * .75); gl_FragColor = vec4(c, 1.); }` });
  m.onBeforeCompile = () => {}; const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.copy(pos); o.rotation.y = -Math.PI / 2; o.userData.noProbe = true; o.visible = false; const g = new THREE.Group(); g.add(o); let shot = false;
  return { object3D: g, update() { if (shot || engine.camera.position.distanceTo(pos) > 14 || engine.camera.position.x < 18.4) return; shot = true; const r = engine.renderer, t = r.getRenderTarget(); cam.updateMatrixWorld(true); cam.update(r, scene); r.setRenderTarget(t); m.uniforms.tC.value = rt.texture; o.visible = true; }, dispose() { rt.dispose(); o.geometry.dispose(); m.dispose(); } };
}
