// Low mist, cryogenic vapour and gulls. All instanced, one draw call each.
import * as THREE from 'three';
import { load } from '../../lib/space/common.js';
const NOISE = `float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);} float fb(vec2 p){return n(p)*.5+n(p*2.1+3.1)*.28+n(p*4.3+7.7)*.15+n(p*8.9)*.07;}`;
const relight = (mat) => ({ sunDir: d, sunColor: c, sunI: i, ambient: a }) => { mat.uniforms.uSun.value.copy(d); mat.uniforms.uSC.value.set(c.r, c.g, c.b).multiplyScalar(i); mat.uniforms.uAm.value.set(a.r, a.g, a.b); };
export function createMist({ sunDir, sunColor, sunI = 5, ambient, tank = null }) { // tank: [x0, y0, z0, x1, y1, z1, r], a round body the mist thins out against: flat cards would cut it into rings
  const N = 34, geo = new THREE.InstancedBufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); geo.setIndex([0, 1, 2, 0, 2, 3]); geo.instanceCount = N;
  const A = new Float32Array(N * 4), B = new Float32Array(N * 4); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < N; i++) { const x = -66 + r() * 132, z = -36 - r() * 215; const h = .7 + r() * r() * 2.6; A.set([x, h * .72, z, r()], i * 4); B.set([12 + r() * 20, h, r(), r()], i * 4); }
  geo.setAttribute('a', new THREE.InstancedBufferAttribute(A, 4)); geo.setAttribute('b', new THREE.InstancedBufferAttribute(B, 4));
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: { value: 0 }, uSun: { value: sunDir.clone() }, uSC: { value: new THREE.Vector3(sunColor.r, sunColor.g, sunColor.b).multiplyScalar(sunI) }, uAm: { value: new THREE.Vector3(ambient.r, ambient.g, ambient.b) }, uTA: { value: new THREE.Vector4(...(tank ? [tank[0], tank[1], tank[2], tank[6]] : [0, 0, 0, 1])) }, uTB: { value: new THREE.Vector3(...(tank ? tank.slice(3, 6) : [1, 0, 0])) } }, defines: tank ? { TANK: '' } : {},
    vertexShader: `attribute vec4 a, b; uniform float uT; varying vec2 vU; varying float vA; varying vec3 vW; varying vec4 vS;
      void main(){ vec3 c = a.xyz; vec2 sz; vU = position.xy;
        c.x += mod(uT * (.25 + b.z * .3) + a.w * 60., 40.) - 20.; sz = vec2(b.x, b.y); vA = (.5 + .5 * sin(uT * .07 + a.w * 40.)) * .34;
        vS.w = 0.; vec4 mv = viewMatrix * vec4(c, 1.); float d = length(mv.xyz); vA *= smoothstep(sz.x * .35, sz.x * 1.3, d);
        vec3 rt = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]); vec3 w = c + rt * position.x * sz.x + vec3(0., position.y * sz.y, 0.); mv = viewMatrix * vec4(w, 1.);
        vW = (inverse(viewMatrix) * mv).xyz; vS.xy = b.zw * 9.; vS.w = c.y + b.y; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: NOISE + `uniform vec4 uTA; uniform vec3 uTB; uniform vec3 uSun, uSC, uAm; uniform float uT; varying vec2 vU; varying float vA; varying vec3 vW; varying vec4 vS;
      void main(){ float r = length(vU); float m = smoothstep(1., .1, r); float f = fb(vU * 1.7 + vS.xy + vec2(uT * .05, -uT * .03)); vec3 v = normalize(vW - cameraPosition); float al = vA * smoothstep(-.1, 1.2, vW.y);
        { vec2 q = vec2(vW.x + vW.z, vW.y * 2.2); float top = fb(vec2((vW.x - vW.z) * .16 - uT * .05, vS.x)) * 1.25; m = smoothstep(1., .15, abs(vU.x)); al *= m * smoothstep(top, top - .75, vU.y * .5 + .5) * smoothstep(.30, .78, fb(q * .22 + vS.xy + vec2(-uT * .06, 0.)) + .16); } // the upper edge is torn by the air, bank by bank
      #ifdef TANK
        { vec3 d = uTB - uTA.xyz, q = vW - uTA.xyz; al *= smoothstep(.0, 1.7, length(q - d * clamp(dot(q, d) / dot(d, d), 0., 1.)) - uTA.w); }
      #endif
        al *= 1. - smoothstep(.10, .34, -v.y); // from the lift the banks lie flat: a standing card would show its edge
        float c = dot(v, uSun), ph = .24 + .8 * pow(max(c, 0.), 7.); vec3 air = vec3(dot(uAm, vec3(.30, .55, .15))) * vec3(.90, .98, 1.14); vec3 L = mix(air, uAm, .35) * 1.25 + uSC * ph * (.10 + .08 * f);
        L /= 1. + .45 * max(L.r, max(L.g, L.b)); gl_FragColor = vec4(L, al); }` });
  mat.onBeforeCompile = () => {}; const o = new THREE.Mesh(geo, mat); o.frustumCulled = false; o.renderOrder = 5; o.userData.noProbe = true; return { object3D: o, relight: relight(mat), update(dt, t) { mat.uniforms.uT.value = t; }, dispose() { geo.dispose(); mat.dispose(); } };
}
// Cold oxygen boiling off through the vents of a fuelled rocket: white vapour that pours without a pause, falls, goes off with the wind and is gone thirty metres on. All puffs cut the same drifting field of density, so that they add up to one torn body and not to a row of balls.
// emitters: [x, y, z, size, strength, puffs, ground]; the hull (axis x = 0, z = -190) and a round tank keep the cards from cutting them
export function createVapour({ emitters, sunDir, sunColor, sunI = 5, ambient, tank = [0, 0, 0, 1, 0, 0, 1] }) {
  const N = emitters.reduce((k, e) => k + e[5], 0), geo = new THREE.InstancedBufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); geo.setIndex([0, 1, 2, 0, 2, 3]); geo.instanceCount = N;
  const A = new Float32Array(N * 4), B = new Float32Array(N * 4), C = new Float32Array(N); let s = 7, i = 0; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, field = load('noise3.bin');
  for (const e of emitters) for (let k = 0; k < e[5]; k++, i++) { A.set([e[0], e[1], e[2], (k + r() * .6) / e[5]], i * 4); B.set([e[3], e[4], r(), r()], i * 4); C[i] = e[6] ?? -1e3; }
  geo.setAttribute('a', new THREE.InstancedBufferAttribute(A, 4)); geo.setAttribute('b', new THREE.InstancedBufferAttribute(B, 4)); geo.setAttribute('gy', new THREE.InstancedBufferAttribute(C, 1));
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: { value: 0 }, tF: { value: field.tex }, uSun: { value: sunDir.clone() }, uSC: { value: new THREE.Vector3(sunColor.r, sunColor.g, sunColor.b).multiplyScalar(sunI) }, uAm: { value: new THREE.Vector3(ambient.r, ambient.g, ambient.b) }, uTA: { value: new THREE.Vector4(tank[0], tank[1], tank[2], tank[6]) }, uTB: { value: new THREE.Vector3(...tank.slice(3, 6)) } },
    vertexShader: `attribute vec4 a, b; attribute float gy; uniform float uT; uniform vec3 uSun; varying vec2 vU; varying vec4 vC; varying vec4 vK;
      void main(){ float S = b.x, life = S * 2.1, age = fract(uT / life + a.w) * life, t = age / life, born = uT - age, ph = a.x * 7. + a.y * 3.;
        vec3 j = vec3(fract(b.w * 17.31), fract(b.z * 31.7), fract(b.w * 53.9 + b.z)) - .5, away = normalize(vec3(a.x, 0., a.z + 190.)); float pulse = .80 + .20 * sin(born * 1.3 + ph) * sin(born * .53 + ph * 1.7); // the valve breathes, it does not close
        float go = age * age / (age + 1.3), R = S * (.05 + .62 * pow(t, .66)) * (.72 + .5 * b.w);
        vec3 c = a.xyz + (away + j * .5) * (1. - exp(-age * 1.9)) * S * .34 * pulse + vec3(-.86, 0., .50) * go * (1.9 + .5 * sin(born * .31 + ph) * t) + j * vec3(1.3, .8, 1.3) * S * (.12 + .9 * t);
        c.y -= .30 * go * go / (3. + go * .55); c.y = max(c.y, gy + R * (.30 + .3 * b.z));
        c += vec3(sin(born * .7 + age * .6), cos(born * .9 + age * .5), sin(born * .5 + age * .7)) * .10 * age;
        float hull = length(c.xz + vec2(0., 190.)) - (c.y > 46. ? 3.6 : 5.2); if (c.y > 8.) c.xz += normalize(c.xz + vec2(0., 190.)) * max(0., R * .35 - hull);
        vec4 mv = viewMatrix * vec4(c, 1.); float d = length(mv.xyz); vK = vec4(smoothstep(0., .035, t) * pow(1. - t, 1.25) * pulse * b.y * smoothstep(R * .5 + .4, R * 2. + 2., d), t, clamp(.5 + dot(j, uSun) * 1.3 + j.y * .3, 0., 1.), clamp(8.5 / S, 1., 2.6)); vU = position.xy; vC = vec4(c, R); mv.xy += position.xy * R; gl_Position = vK.x < .004 ? vec4(2., 2., 2., 1.) : projectionMatrix * mv; }`,
    fragmentShader: `precision highp sampler3D; uniform sampler3D tF; uniform vec4 uTA; uniform vec3 uTB, uSun, uSC, uAm; uniform float uT; varying vec2 vU; varying vec4 vC; varying vec4 vK;
      float thick(vec3 q){ return texture(tF, q * .052).r * .62 + texture(tF, q * .145 + .37).g * .95 + texture(tF, q * .43).g * .35; } // 0.35 .. 1.3
      void main(){ float r2 = dot(vU, vU); if (r2 > 1.) discard; float z = sqrt(1. - r2); vec3 N = (vec4(vU, z, 0.) * viewMatrix).xyz, p = vC.xyz + N * vC.w * .6, v = normalize(p - cameraPosition), q = (p - vec3(-1.63, -.35, .95) * uT) * vK.w; /* small vents, fine wisps */
        float f = thick(q), k = z * z * 1.05 + (f - .80) * 2.3 - .22 - .32 * vK.y, al = smoothstep(0., .80, k) * smoothstep(1., .5, sqrt(r2)) * vK.x; al *= smoothstep(.2, 1.6, length(p.xz + vec2(0., 190.)) - 4.1 + step(p.y, 8.) * 9.);
        { vec3 d = uTB - uTA.xyz, w = p - uTA.xyz; al *= smoothstep(0., 1.7, length(w - d * clamp(dot(w, d) / dot(d, d), 0., 1.)) - uTA.w); } al *= smoothstep(0., .8, min(p.y, vC.y + (vec4(vU, 0., 0.) * viewMatrix).y * vC.w)); if (al < .004) discard;
        float sh = clamp(.5 + (f - thick(q + uSun * vec3(1.5) + vec3(0., .35, 0.))) * 2.1, 0., 1.), lit = clamp(dot(N, uSun) * .45 + .5, 0., 1.) * mix(.35, 1.15, vK.z) * (.35 + 1.1 * sh), c = max(dot(v, uSun), 0.);
        vec3 air = vec3(dot(uAm, vec3(.30, .55, .15))) * vec3(.92, .98, 1.10), sc = mix(vec3(dot(uSC, vec3(.33, .56, .11))) * vec3(1.12, 1., .86), uSC, .22), L = mix(air, uAm, .3) * (1.05 + .50 * N.y + .60 * (sh - .5)) + sc * (.04 + .30 * lit + .26 * pow(c, 5.) * (1. - .6 * al)); // white water ice: it scatters light so often that little of the sun's orange is left
        L += vec3(1., .94, .85) * smoothstep(20., 34., vC.y) * (.14 + .26 * sh); /* the floods are on it up there */ L /= 1. + .40 * max(L.r, max(L.g, L.b)); gl_FragColor = vec4(L, min(al, .92)); }` });
  mat.onBeforeCompile = () => {}; const o = new THREE.Mesh(geo, mat); o.name = 'vapour'; o.frustumCulled = false; o.renderOrder = 5; o.userData.noProbe = true; return { object3D: o, ready: field.ready, relight: relight(mat), update(dt, t) { mat.uniforms.uT.value = t; }, dispose() { geo.dispose(); mat.dispose(); } };
}
// gulls: bent wings, gliding circles with bursts of flapping
export function createBirds(n = 24) {
  const P = [], I = [], F = []; const q = (a, b, c, d, f) => { const k = P.length / 3; [a, b, c, d].forEach((p, i) => { P.push(...p); F.push(f[i]); }); I.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  for (const s of [-1, 1]) { q([s * .04, 0, -.13], [s * .30, .05, -.17], [s * .30, .05, .04], [s * .04, 0, .10], [0, .5, .5, 0]); q([s * .30, .05, -.17], [s * .68, .0, -.03], [s * .66, .0, .03], [s * .30, .05, .04], [.5, 1, 1, .5]); }
  q([-.045, .02, -.2], [.045, .02, -.2], [.035, .01, .24], [-.035, .01, .24], [0, 0, 0, 0]); q([0, .06, -.24], [0, -.045, -.12], [0, -.03, .18], [0, .02, .3], [0, 0, 0, 0]);
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('f', new THREE.Float32BufferAttribute(F, 1)); g.setIndex(I); g.instanceCount = n; const a = new Float32Array(n * 4), c = new Float32Array(n * 4); let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) { a.set([-30 + r() * 100, 18 + r() * 60, -90 - r() * 170, r() * 6.28], i * 4); c.set([12 + r() * 45, (.12 + r() * .1) * (r() < .5 ? -1 : 1), .9 + r() * .5, r() * 10], i * 4); }
  g.setAttribute('a', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('c', new THREE.InstancedBufferAttribute(c, 4));
  const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uT: { value: 0 } }, vertexShader: `attribute vec4 a, c; attribute float f; uniform float uT; varying float vK; void main(){ float th = a.w + uT * c.y; vec3 p = position * c.z; float fl = smoothstep(.1, .6, sin(uT * .5 + c.w)); p.y += abs(f) * abs(f) * (sin(uT * 9. + c.w) * .34 * fl + .05) * c.z; float s = sign(c.y); vec3 fw = vec3(-sin(th), 0., cos(th)) * s, rt = vec3(-fw.z, 0., fw.x); vec3 up = normalize(vec3(0., 1., 0.) - vec3(cos(th), 0., sin(th)) * .35); vec3 w = a.xyz + vec3(cos(th), 0., sin(th)) * c.x + vec3(0., sin(uT * .2 + c.w) * 3., 0.) + rt * p.x + up * p.y - fw * p.z; vK = f; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`, fragmentShader: `varying float vK; void main(){ gl_FragColor = vec4(mix(vec3(.20, .17, .15), vec3(.05), smoothstep(.75, 1., vK)), 1.); }` });
  m.onBeforeCompile = () => {}; const o = new THREE.Mesh(g, m); o.frustumCulled = false; return { object3D: o, update(dt, t) { m.uniforms.uT.value = t; }, dispose() { g.dispose(); m.dispose(); } };
}
