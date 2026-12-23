// Fire, smoke, steam, water and ice of the launch, as a live volume (see vol/).
// createFx(stage) -> { update(dt, t, T, camera, m), reset(), look, cut(shot), seek(T, t, camera, m), dispose() }.   m = flight state from stage.js motion(): foot, up, h, v, acc, tilt, throttle
// Everything here is a pure function of the clock: a moment is reached directly, and always looks the same.
import * as THREE from 'three';
import { motion } from './stage.js';
import { makeBillow } from './vol/noise.js';
import { padLobes } from './vol/lobes.js';
import { Volume } from './vol/volume.js';
import { createSmokePass } from './vol/smoke.js';
import { createFlamePass, FLAME_LEN } from './vol/flame.js';
import { createBits } from './vol/bits.js';
const v = (value = null) => ({ value });

export async function createFx(st) {
  const { engine, sky, light, flame } = st, noise = makeBillow(engine), pad = padLobes(motion);
  const H = new Volume({ n: [150, 56, 176], cell: 2.5, tiles: 8, coarse: 10 });
  const smoke = createSmokePass(engine, H, pad, light), fl = createFlamePass(engine, noise.texture); smoke.U.tB.value = noise.texture;
  const k = sky.sunIntensity; smoke.U.uSunC.value.set(1.0, 0.61, 0.31).multiplyScalar(k * 0.70); smoke.U.uAmbT.value.set(0.10, 0.135, 0.19); smoke.U.uAmbB.value.set(0.075, 0.062, 0.05);
  const bits = createBits(st, noise.texture, motion), b = bits.L; b.uSunC.value.copy(smoke.U.uSunC.value); b.uAmb.value.copy(smoke.U.uAmbT.value);
  const comp = engine.passMaterial(`uniform sampler2D tC, tD, tS, tSd, tF; uniform sampler3D tB; uniform vec3 uFog, uCam; uniform mat4 uCamW; uniform float uSea, uHor, uTime;
    void main(){ vec3 c = texture2D(tC, vUv).rgb; vec3 vp = viewPos(tD, vUv); float ts = length(vp);
      if (uSea > 0.) { vec3 w = (uCamW * vec4(vp, 1.)).xyz; if (w.y < -1.7 && vUv.y < uHor) { // what the sea gives back of the fire and the smoke: each patch of water shows several facets, tilted by the waves, mostly towards us
        float d = length(w.xz - uCam.xz), dy = uHor - vUv.y; vec3 acc = vec3(0.); float cov = 0., ws = 0.; float far = smoothstep(20., 160., d);
        for (int i = 0; i < 5; i++) { float fi = float(i); vec3 q = vec3(w.z * mix(.13, .055, far) + fi * .37, log(d) * (5. + fi * 1.3) - uTime * .22, fi * .173 + uTime * .05); vec4 n = textureLod(tB, q * .5, 0.); float tilt = (fi + n.a) / 5.; float yy = uHor + dy * .9 + tilt * tilt * .62; float xx = vUv.x + (n.g - .6) * .014 * (1. + tilt * 2.); float k = exp(-tilt * 2.2) * (.15 + 1.7 * smoothstep(.45, .85, n.r * .5 + n.b * .5)); vec4 s = texture2D(tS, vec2(xx, yy)); vec4 f = texture2D(tF, vec2(xx, yy)); vec3 sc = s.rgb; float a = 1. - s.a; acc += (sc * (1. - f.a) + min(f.rgb, vec3(20.)) * vec3(1., .60, .27)) * k; cov += max(a, f.a) * k; ws += k; }
        float F = .34; c = c * (1. - .8 * min(cov / ws, 1.) * F * 1.6) + acc / ws * F * uSea; } }
      vec4 s = texture2D(tS, vUv); float th = texture2D(tSd, vUv).x; float k = smoothstep(-.6, .9, ts - th); float fg = 1. - exp(-th * .00016); s.rgb = mix(s.rgb, uFog * (1. - s.a), fg); s = mix(vec4(0., 0., 0., 1.), s, k);
      c = c * s.a + s.rgb; vec4 f = texture2D(tF, vUv); c = c * (1. - f.a) + f.rgb; gl_FragColor = vec4(c, 1.); }`, { tC: v(), tD: v(), tS: v(), tSd: v(), tF: v(), tB: v(noise.texture), uCam: v(new THREE.Vector3()), uCamW: v(new THREE.Matrix4()), uSea: v(0), uHor: v(0), uTime: v(0), uFog: v(new THREE.Vector3(...[0, 1, 2].map((i) => st.fog.color[i] + st.fog.sun[i] * 0.05))) });
  let T = 0, Tdrawn = -1e3, clock = 0, m = st.m, shot = null; const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), dn = new THREE.Vector3(), dv = new THREE.Vector3();
  function light1(cam) { const fk = 1 + 0.05 * Math.sin(clock * 47) * Math.sin(clock * 31.7) + 0.03 * Math.sin(clock * 113), th = m.throttle; A.copy(m.foot).addScaledVector(m.up, 6); dn.copy(m.up).negate(); const len = Math.min(62, 7 + m.h + (m.h < 1 ? 0 : 2)); B.copy(A).addScaledVector(dn, len * Math.max(th, 0.2)); flame.uFlA.value.copy(A); flame.uFlB.value.copy(B); flame.uFlC.value.set(1, 0.55, 0.22).multiplyScalar(90000 * th * fk); C.set(1, 0.50, 0.115).multiplyScalar(26000 * th * fk); smoke.fire(A, B, C, th); b.uFA.value.copy(A); b.uFB.value.copy(B); b.uFC.value.copy(C); smoke.U.uTC.value.set(1, 0.46, 0.09).multiplyScalar(9000 * th * fk * Math.exp(-Math.max(0, m.h - 6) / 14)); void cam; }
  const over = (e, { color, depth, t }) => { const dbg = api.dbg; if (dbg === 'none' || T < -3 && m.throttle <= 0) { smoke.fresh = true; return null; }
    let dT = T - Tdrawn; if (dT < 0 || dT > 0.12) { smoke.fresh = true; dT = 1 / 60; } Tdrawn = T; const U = smoke.U, far = shot?.id === 'long';
    U.uHOn.value = far ? 0 : 1;
    U.uHoleA.value.copy(A); U.uHoleD.value.copy(dn); U.uHoleR.value = 7.6 * Math.min(1, m.throttle * 1.3); U.uHoleL.value = Math.min(FLAME_LEN * 0.85, 14 + m.h);
    if (!far && dbg !== 'novol') { pad.at(T, dT); H.build(e, pad, noise.texture); }
    const S = smoke.draw(depth, dbg, e.H > 1200 ? (shot?.id === 'trench' || shot?.id === 'tower' ? 0.55 : 0.6) : 1), F = e.surface('flame', shot?.id === 'tower' ? 0.5 : e.H > 1200 ? 0.6 : 1), f = fl.U; f.uInv.value.copy(st.rocket.matrixWorld).invert(); f.uTime.value = t % 512; f.uPow.value = m.throttle; f.uFoot.value = m.foot.y; f.uGlow.value = shot?.id === 'tower' ? 0.45 : 1; if (dbg !== 'noflame') fl.draw(F, { depth, smoke: S });
    const u = comp.uniforms, out = e.surface('launch', 1); u.tC.value = color.texture; u.tD.value = depth; u.tS.value = S.textures[0]; u.tSd.value = S.textures[1]; u.tF.value = F.texture; const cm = e.camera, wide = shot?.id === 'wide' || shot?.id === 'quiet'; u.uSea.value = wide ? 1 : 0; u.uTime.value = t % 512; u.uCamW.value.copy(cm.matrixWorld); u.uCam.value.setFromMatrixPosition(cm.matrixWorld); cm.getWorldDirection(dv); dv.y = 0; dv.normalize().multiplyScalar(1e4).add(u.uCam.value).project(cm); u.uHor.value = dv.y * 0.5 + 0.5; e.pass(comp, out); return out; };
  const api = { counts: () => [pad.count, H.fine.n, H.far.n], look: { over }, reset() { smoke.fresh = true; }, cut(s) { shot = s; smoke.fresh = true; const near = s.id === 'trench' || s.id === 'tower'; if (near) H.frame(-150, -9, -410, 2.0); else H.frame(-215, -8, -480, 3.0); }, update(dt, t, T1, cam, m1) { T = T1; clock = t; m = m1; light1(cam); bits.update(T, t, m); }, seek(T1, t, cam, m1) { smoke.fresh = true; this.update(0, t, T1, cam, m1); },
    dispose() { H.dispose(); smoke.dispose(); fl.dispose(); comp.dispose(); bits.dispose(); noise.dispose(); pad.tex.dispose(); } };
  return api;
}
