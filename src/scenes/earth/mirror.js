// The mirror in the suit room, for latches and laces: a real one. The camera behind the wall looks through the glass as through a window, so every point of the surface is spent on what one sees.
// It ends at the collar, on purpose: the board above it says so.
import * as THREE from 'three';
const X = 30.561, Z0 = -12.38, Z1 = -11.22, Y0 = 0.52, Y1 = 1.55, TOP = 2.08, ONLY = 5; // X: a centimetre before the dark back plate that is built into the wall. ONLY: the layer for what nobody but the mirror sees

export function createMirror(ctx, { scene, suit, probe, applyProbe }) {
  const { engine, player } = ctx, rt = new THREE.WebGLRenderTarget(500, 444, { type: THREE.HalfFloatType, samples: 2 }), cam = new THREE.PerspectiveCamera(), group = new THREE.Group(); scene.add(group); cam.layers.enable(ONLY); cam.rotation.y = Math.PI / 2; cam.matrixAutoUpdate = true;
  const quad = (y0, y1, mat, x = X) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([x, y0, Z0, x, y0, Z1, x, y1, Z1, x, y1, Z0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([-1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); const m = new THREE.Mesh(g, mat); m.userData.noCollide = true; group.add(m); return m; };
  const glass = quad(Y0, Y1, new THREE.ShaderMaterial({ uniforms: { t: { value: rt.texture } }, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vU; uniform sampler2D t; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
      void main(){ vec2 e = min(vU, 1. - vU) * vec2(1.16, 1.03); float d = min(e.x, e.y), w = n(vU * 5.) * .6 + n(vU * 23.) * .4; vec3 c = texture2D(t, vec2(1. - vU.x, vU.y) + (vec2(n(vU * 3.), n(vU * 3. + 9.)) - .5) * .004).rgb; c = min(c, vec3(60.)) * vec3(.80, .86, .83); float haze = smoothstep(.45, .85, w) * .05 + .012; c = mix(c, vec3(.30, .33, .34), haze); c *= mix(.12, 1., smoothstep(.002 + .02 * w * w, .012 + .035 * w, d)); gl_FragColor = vec4(c, 1.); }` }));
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 468; { const g = cv.getContext('2d'); g.fillStyle = '#e9e5d8'; g.fillRect(0, 0, 1024, 468); g.fillStyle = '#b5432c'; g.fillRect(0, 0, 1024, 96); g.textAlign = 'center'; g.fillStyle = '#fff6e6'; g.font = '700 58px "Helvetica Neue",Arial'; g.fillText('BOOTS   LATCHES   CUFFS', 512, 69); g.fillStyle = '#25272a'; g.font = '500 54px "Helvetica Neue",Arial'; g.fillText('Look down once more than you like.', 512, 212); g.fillText('This mirror does not do faces.', 512, 292); g.fillStyle = '#6b6a63'; g.font = 'italic 400 38px Georgia'; g.fillText('Ita, suit room', 512, 392); }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; const board = quad(Y1 + 0.005, TOP, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55 }), X - 0.004); applyProbe(board, probe, 1);
  let on = false, first = 2, tick = 0; const pane = new THREE.Box3(new THREE.Vector3(X - 0.01, Y0, Z0), new THREE.Vector3(X + 0.01, Y1, Z1)), fr = new THREE.Frustum(), pv = new THREE.Matrix4();
  const layer = (n) => suit.own.group.traverse((o) => o.layers.set(n));
  return {
    update(dt) {
      const c = engine.camera, near = player.pos.x > 18.4 && player.pos.z < -8.8 && player.pos.z > -16.4 && player.pos.y < 4 && fr.setFromProjectionMatrix(pv.multiplyMatrices(c.projectionMatrix, pv.copy(c.matrixWorld).invert())).intersectsBox(pane), own = suit.own, bare = suit.state.n === 0 && !suit.state.busy;
      if (bare && near) { if (!on) { on = true; layer(ONLY); } own.show(true); own.follow(dt); } else if (on) { on = false; layer(0); if (bare) own.show(false); }
      if (!near && first <= 0) return; const d = X - c.position.x; if (d < 0.06) return; first--; if (first < 0 && d > 1.7 && tick++ % 2) return; // from a few steps away thirty times a second will do
      const ey = c.position.y, ez = c.position.z, r = engine.renderer, sh = r.shadowMap.autoUpdate, was = r.getRenderTarget(), rim = scene.getObjectByName('own_rim'), rv = rim?.visible; cam.position.set(X + d, ey, ez); cam.near = d; cam.far = d + 13; cam.projectionMatrix.makePerspective(ez - Z1, ez - Z0, Y1 - ey, Y0 - ey, cam.near, cam.far); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.updateMatrixWorld(true);
      if (rim) rim.visible = false; group.visible = false; r.shadowMap.autoUpdate = false; r.setRenderTarget(rt); r.render(scene, cam); r.setRenderTarget(was); r.shadowMap.autoUpdate = sh; group.visible = true; if (rim) rim.visible = rv;
    },
    dispose() { rt.dispose(); tex.dispose(); group.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); group.removeFromParent(); void glass; },
  };
}
