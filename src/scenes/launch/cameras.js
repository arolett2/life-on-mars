// The cameras of the launch site that a monitor in the cockpit can show, live, and the one on the hull that also takes the whole picture for a moment in the climb.
// One small picture, drawn a few times a second, never in the same frame twice. count, names, current, setCamera(n), next(), texture.
import * as THREE from 'three';
import { mounts } from './mounts.js';
const W = 512, H = 320;
export function createCameras(ctx, view, S) {
  const { engine } = ctx, hdr = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 }), out = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); out.texture.anisotropy = 8;
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.5, 40000), card = document.createElement('canvas'); card.width = W; card.height = H; const g = card.getContext('2d'), tag = new THREE.CanvasTexture(card); tag.generateMipmaps = false; tag.minFilter = THREE.LinearFilter;
  const mat = engine.passMaterial(`uniform sampler2D tC, tTag; uniform float uE, uLost, uT, uOn;
    void main(){ vec2 uv = vUv; float roll = fract(uT * .11); uv.x += (hash(vec2(floor(uv.y * 160.), floor(uT * 12.))) - .5) * (.0016 + .05 * uLost);
      vec3 c = max(texture2D(tC, uv).rgb, 0.) * uE; c = c / (1. + c * .55); float l = dot(c, vec3(.3, .59, .11)); c = mix(vec3(l), c, .72) * vec3(.93, 1.02, 1.0); c = pow(max(c, 1e-5), vec3(.92)) * 1.1;
      float n = hash(floor(vUv * vec2(256., 160.)) + fract(uT) * 97.); c = mix(c, vec3(n * .32), uLost); c += (n - .5) * .035; c *= .90 + .10 * sin(vUv.y * 320. * 3.1416); c *= 1. + .05 * smoothstep(.06, 0., abs(vUv.y - roll)); vec2 q = vUv - .5; c *= 1. - .9 * dot(q, q);
      vec4 k = texture2D(tTag, vUv); c = mix(c, k.rgb, k.a); gl_FragColor = vec4(max(c, 0.) * uOn, 1.); }`, { tC: { value: hdr.texture }, tTag: { value: tag }, uE: { value: 1 }, uLost: { value: 0 }, uT: { value: 0 }, uOn: { value: 0 } });
  const list = mounts(); let cur = 0, chosen = false, acc = 1, wrote = '', idle = false;
  const label = (lost) => { const s = S.met ?? S.t, clock = (s < 0 ? 'T-' : 'T+') + [Math.abs(s) / 60, Math.abs(s) % 60].map((x) => String(Math.floor(x)).padStart(2, '0')).join(':'), X = api.extra?.on ? api.extra : null, k = cur + clock + lost + (X?.key ?? ''); if (k === wrote) return; wrote = k; g.clearRect(0, 0, W, H); g.font = '600 25px "SF Mono",Menlo,Consolas,monospace'; g.textBaseline = 'middle'; const put = (t, x, y, al, col) => { g.textAlign = al; const w = g.measureText(t).width + 14; g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(al === 'right' ? x - w + 7 : al === 'center' ? x - w / 2 : x - 7, y - 16, w, 32); g.fillStyle = col; g.fillText(t, x, y); };
    put(api.extra?.on ? api.extra.name : `${cur + 1} ${list[cur].name}`, 22, 30, 'left', '#f4f1e2'); put(clock, W - 22, 30, 'right', '#f4f1e2'); if (X?.key) X.marks(g, W, H); if (lost) put('NO PICTURE', W / 2, H / 2, 'center', '#ffb84a'); tag.needsUpdate = true; };
  const api = {
    extra: null, // a picture from somewhere else while it is on: { on, name, exposure, draw(target, cam) }, and if it has a key, marks(g, W, H) to write over it whenever the key changes, as in the Mars landing
    count: list.length, names: list.map((x) => x.name), get current() { return cur; }, texture: out.texture,
    // auto(n): what the screen shows by itself as the flight goes on, as long as nobody has chosen a camera
    auto(n) { if (!chosen) { api.setCamera(n); chosen = false; } }, reset() { chosen = false; api.auto(0); },
    setCamera(n) { chosen = true; cur = ((Math.round(n) % list.length) + list.length) % list.length; acc = 1; S.camera = cur; return cur; }, next() { return api.setCamera(cur + 1); },
    // looking: the player can see the screen; otherwise it rests
    update(dt, t, looking = true) { const X = api.extra?.on ? api.extra : null, live = view.on || !!X; mat.uniforms.uOn.value = live ? 1 : 0; if (!live || !mat.uniforms.uOn.value) { if (!idle) { idle = true; acc = 1; wrote = ''; if (!mat.uniforms.uOn.value) engine.pass(mat, out); } return; } idle = false; acc += dt * (looking ? 10 : 1); if (acc < 1) return; acc = 0;
      const r = engine.renderer, c = list[cur], lost = !X && S.t > 0 && S.alt > c.reach; label(lost); mat.uniforms.uLost.value = lost ? 1 : !X && S.alt > c.reach * 0.6 ? 0.12 : 0; mat.uniforms.uT.value = t % 60;
      if (X) { mat.uniforms.uE.value = X.exposure; const ac = r.autoClear; r.autoClear = true; X.draw(hdr, cam); r.autoClear = ac; } else if (!lost) { cam.fov = c.at(cam, view.stage, S, t); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); mat.uniforms.uE.value = c.exposure * (S.alt > 3 ? 0.62 : 1); const ac = r.autoClear; r.autoClear = true; view.fogOn(); view.ground(cur < 3); r.setRenderTarget(hdr); r.render(view.stage.scene, cam); view.ground(false); view.fogOff(); r.autoClear = ac; }
      engine.pass(mat, out); r.setRenderTarget(null); },
    dispose() { hdr.dispose(); out.dispose(); mat.dispose(); tag.dispose(); },
  }; S.camera = 0; return api;
}
