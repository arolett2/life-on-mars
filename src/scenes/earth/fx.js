// Low mist, cryogenic vapour and gulls. All instanced, one draw call each.
import * as THREE from 'three';
const NOISE = `float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);} float fb(vec2 p){return n(p)*.5+n(p*2.1+3.1)*.28+n(p*4.3+7.7)*.15+n(p*8.9)*.07;}`;
export function createMist({ emitters = null, sunDir, sunColor, sunI = 5, ambient, tank = null }) { // tank: [x0, y0, z0, x1, y1, z1, r], a round body the mist thins out against: flat cards would cut it into rings
  const vent = !!emitters, per = 26, N = vent ? emitters.length * per : 46, geo = new THREE.InstancedBufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); geo.setIndex([0, 1, 2, 0, 2, 3]); geo.instanceCount = N;
  const A = new Float32Array(N * 4), B = new Float32Array(N * 4); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < N; i++) { if (vent) { const e = emitters[Math.floor(i / per)]; A.set([e[0], e[1], e[2], (i % per) / per], i * 4); B.set([e[3], e[4], r(), r()], i * 4); } else { const x = -66 + r() * 132, z = -36 - r() * 215; A.set([x, 0.4 + r() * 1.1, z, r()], i * 4); B.set([9 + r() * 13, 1.0 + r() * 1.2, r(), r()], i * 4); } }
  geo.setAttribute('a', new THREE.InstancedBufferAttribute(A, 4)); geo.setAttribute('b', new THREE.InstancedBufferAttribute(B, 4));
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: { value: 0 }, uSun: { value: sunDir.clone() }, uSC: { value: new THREE.Vector3(sunColor.r, sunColor.g, sunColor.b).multiplyScalar(sunI) }, uAm: { value: new THREE.Vector3(ambient.r, ambient.g, ambient.b) }, uTA: { value: new THREE.Vector4(...(tank ? [tank[0], tank[1], tank[2], tank[6]] : [0, 0, 0, 1])) }, uTB: { value: new THREE.Vector3(...(tank ? tank.slice(3, 6) : [1, 0, 0])) } }, defines: { ...(vent ? { VENT: '' } : {}), ...(tank ? { TANK: '' } : {}) },
    vertexShader: `attribute vec4 a, b; uniform float uT; varying vec2 vU; varying float vA; varying vec3 vW; varying vec4 vS;
      void main(){ vec3 c = a.xyz; vec2 sz; vU = position.xy;
      #ifdef VENT
        float t = fract(uT * .085 + a.w + b.z * .03); vec3 out_ = normalize(vec3(c.x, 0., c.z + 190.)); c += out_ * (1. - exp(-t * 3.4)) * b.x * 1.05; c += vec3(-.8, -1.5 * (1. - t), .3) * t * b.x * 1.1 + (vec3(fract(b.w * 17.), fract(b.w * 31.), fract(b.w * 53.)) - .5) * b.x * .3 * t; sz = vec2(b.x * (.07 + .72 * pow(t, .8))) * (.75 + .5 * b.w); vA = smoothstep(0., .03, t) * pow(max(1. - t, 0.), 1.8) * .62 * b.y;
      #else
        c.x += mod(uT * (.25 + b.z * .3) + a.w * 60., 40.) - 20.; sz = vec2(b.x, b.y); vA = (.5 + .5 * sin(uT * .07 + a.w * 40.)) * .62;
      #endif
        vec4 mv = viewMatrix * vec4(c, 1.); float d = length(mv.xyz); vA *= smoothstep(sz.x * .35, sz.x * 1.3, d);
      #ifdef VENT
        float an = b.w * 6.3 + t * .8; mat2 R = mat2(cos(an), sin(an), -sin(an), cos(an)); mv.xy += R * position.xy * sz;
      #else
        vec3 rt = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]); vec3 w = c + rt * position.x * sz.x + vec3(0., position.y * sz.y, 0.); mv = viewMatrix * vec4(w, 1.);
      #endif
        vW = (inverse(viewMatrix) * mv).xyz; vS = vec4(b.zw * 9., 0., 0.); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: NOISE + `uniform vec4 uTA; uniform vec3 uTB; uniform vec3 uSun, uSC, uAm; uniform float uT; varying vec2 vU; varying float vA; varying vec3 vW; varying vec4 vS;
      void main(){ float r = length(vU); float m = smoothstep(1., .1, r); float f = fb(vU * 1.7 + vS.xy + vec2(uT * .05, -uT * .03)); vec3 v = normalize(vW - cameraPosition); float al = vA * smoothstep(-.1, 1.2, vW.y);
      #ifdef VENT
        m = smoothstep(1., .0, r); al *= m * smoothstep(.36, .92, f + m * .34); // torn wisps, not a ball
      #else
        al *= m * smoothstep(.22, .72, f + m * .22);
      #endif
      #ifdef TANK
        { vec3 d = uTB - uTA.xyz, q = vW - uTA.xyz; al *= smoothstep(.0, 1.7, length(q - d * clamp(dot(q, d) / dot(d, d), 0., 1.)) - uTA.w); }
      #endif
      #ifndef VENT
        al *= 1. - smoothstep(.10, .34, -v.y); // from the lift the banks lie flat: a standing card would show its edge
      #endif
        float c = dot(v, uSun), ph = .24 + .8 * pow(max(c, 0.), 7.); vec3 L = uAm * 1.5 + uSC * ph * (.16 + .12 * f);
      #ifdef VENT
        L += vec3(1., .93, .82) * smoothstep(20., 34., vW.y) * (.55 + .5 * f); // the floods are on it up there
      #endif
        gl_FragColor = vec4(L, al); }` });
  mat.onBeforeCompile = () => {}; const o = new THREE.Mesh(geo, mat); o.frustumCulled = false; o.renderOrder = 5; o.userData.noProbe = true; return { object3D: o, relight({ sunDir: d, sunColor: c, sunI: i, ambient: a }) { mat.uniforms.uSun.value.copy(d); mat.uniforms.uSC.value.set(c.r, c.g, c.b).multiplyScalar(i); mat.uniforms.uAm.value.set(a.r, a.g, a.b); }, update(dt, t) { mat.uniforms.uT.value = t; }, dispose() { geo.dispose(); mat.dispose(); } };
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
