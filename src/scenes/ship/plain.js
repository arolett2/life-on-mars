// The real plain behind the windows of the landed ship: photographs taken in the Mars scene from the height of the window (tools/plain.mjs), laid back onto the ground so that
// it moves as it should when the head moves, under the same sky the Mars scene draws. One draw call. Loaded when it is first needed.
import * as THREE from 'three';
import { SKY_FN } from '../mars/light.js';
const TOP = 28, LOW = -62, H0 = 10.7, REF = new THREE.Vector3(0, 1.16, 4.2); // degrees the picture spans; its height over the pad; the point of the ship it was taken from
export const HEADING = Math.PI / 2 + 0.62; // S.yaw of the ship as she stands on the pad in the Mars scene, big window and ladder to the same side
const SUNS = { day: [0.295, 0], dusk: [0.112, 0.932] }, AZ = Math.atan2(0.34, -0.94); // as in mars/light.js: height, and how far it is evening

export function createPlain(ctx) {
  const u = { uP: { value: null }, uHas: { value: 0 }, uEye: { value: new THREE.Vector3() }, uSun: { value: new THREE.Vector3(1, 0, 0) }, uLow: { value: 0 }, uSeed: { value: 0 } };
  const m = new THREE.ShaderMaterial({ uniforms: u, side: THREE.BackSide, depthWrite: false, fog: false, vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * viewMatrix * vec4(mat3(modelMatrix) * position * 9000. + cameraPosition, 1.); }',
    fragmentShader: `varying vec3 vD; uniform sampler2D uP; uniform float uHas, uSeed; uniform vec3 uEye; ${SKY_FN}
    void main(){ vec3 d = normalize(vD), sky = marsSky(d); { vec2 s = d.xz / (max(d.y, 0.) + .10); float w = sn(vec3(s * vec2(.9, 2.2) + sn(vec3(s * 1.7, 3.)) * .8, 2.)) * .6 + sn(vec3(s * vec2(2.6, 7.4) + 5., 7.)) * .4; float hi = smoothstep(.35, .85, d.y); sky *= (1. + (w - .5) * .42 * hi) * mix(1., .62, hi * (1. - uLow)); } /* high ice, only for eyes that look straight up through the flight deck */ sky += mix(vec3(260., 235., 205.), vec3(26., 30., 38.), uLow) * smoothstep(.0036, .0029, acos(clamp(dot(d, uSun), -1., 1.)));
      vec3 p = d; float h = ${H0.toFixed(1)} + uEye.y; if (d.y < -.0005) p = normalize(uEye + d * (h / -d.y)); float e = degrees(asin(clamp(p.y, -1., 1.)));
      vec2 q = vec2(atan(p.x, p.z) / 6.2831853, (e - ${LOW.toFixed(1)}) / ${(TOP - LOW).toFixed(1)}); vec2 gx = dFdx(q), gy = dFdy(q); gx.x -= floor(gx.x + .5); gy.x -= floor(gy.x + .5); q.x = fract(q.x);
      vec4 c = textureGrad(uP, vec2(q.x, clamp(q.y, .0008, .9992)), gx, gy); float a = e > ${(TOP - 0.2).toFixed(1)} ? 0. : c.a; vec3 g = c.rgb * c.rgb * 2.; vec3 low = mix(vec3(.225, .160, .115), vec3(.06, .045, .038), uLow);
      if (uHas < .5) { g = low; a = step(d.y, 0.); } vec3 o = mix(sky, g, a); // the Mars scene is graded in the camera; behind these panes the same grade is laid on here, and a little more against the haze of the glass
      float y = dot(o, vec3(.2126, .7152, .0722)); if (y < 8.) { o = max(mix(vec3(y), o, mix(1.38, 1.24, uLow)), 0.); o *= pow(max(y, 1e-4) / .42, mix(.24, .12, uLow)); } gl_FragColor = vec4(o * mix(1., 1.35, uLow), 1.); }` });
  m.onBeforeCompile = () => {}; const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 4), m); mesh.frustumCulled = false; mesh.renderOrder = -20; mesh.visible = false; mesh.name = 'plain';
  const tex = {}, dir = new THREE.Vector3(), c = new THREE.Vector3(), q = new THREE.Quaternion(), spot = [0, 300]; let now = 'day', at = '', off = [0, 0]; // at: '' pad three, '_apron' the old apron, each with photographs of its own
  const load = (n = now + at) => (tex[n] ||= new THREE.TextureLoader().loadAsync(ctx.assetURL(`space/plain_${n}.webp`)).then((t) => { t.colorSpace = THREE.NoColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.premultiplyAlpha = false; tex[n].t = t; return t; }).catch((e) => { console.warn('plain: ' + e.message); return null; }));
  const sky = { sunColor: new THREE.Color(), sunIntensity: 5, ambient: new THREE.Color(), set() {}, update() {}, fog: () => null };
  return {
    mesh, dir, sky, load,
    // el: how high the sun stands (radians). The photographs know two hours of the day
    // where she stands in the Mars scene: which of the two pads, and how far beside its middle a hand has set her down
    site(name, by) { at = name === 'apron' ? '_apron' : ''; off = [+by?.[0] || 0, +by?.[1] || 0]; const p = at ? [-92, 350] : [0, 300]; spot[0] = p[0] + off[0]; spot[1] = p[1] + off[1]; }, spot,
    async hour(el) { now = el > 0.2 ? 'day' : 'dusk'; const [e, low] = SUNS[now], mine = now + at; dir.set(Math.cos(AZ) * Math.cos(e), Math.sin(e), Math.sin(AZ) * Math.cos(e)).normalize(); u.uSun.value.copy(dir); u.uLow.value = low;
      sky.sunColor.setRGB(1, 0.925, 0.815).lerp(new THREE.Color(0.95, 0.82, 0.70), low * 0.75); sky.sunIntensity = low ? 2.6 : 6.4; sky.ambient.setRGB(0.62, 0.47, 0.34).lerp(new THREE.Color(0.19, 0.15, 0.125), low); u.uHas.value = 0;
      const t = await load(mine); if (t && mine === now + at) { u.uP.value = t; u.uHas.value = 1; ctx.engine.renderer.initTexture?.(t); } return now; },
    get hourName() { return now + at; },
    // att: the group that carries the inverse of the ship's attitude; lift: metres above the pad
    update(camera, att, lift = 0) { c.setFromMatrixPosition(camera.matrixWorld).sub(REF).applyQuaternion(q.copy(att.quaternion).invert()); u.uEye.value.copy(c); u.uEye.value.x += off[0]; u.uEye.value.y += lift; u.uEye.value.z += off[1]; },
    dispose() { for (const k in tex) tex[k].t?.dispose(); mesh.geometry.dispose(); m.dispose(); },
  };
}
