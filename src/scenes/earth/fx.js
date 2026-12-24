// Low mist, cryogenic vapour and gulls. All instanced, one draw call each.
import * as THREE from 'three';
const NOISE = `float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);} float fb(vec2 p){return n(p)*.5+n(p*2.1+3.1)*.28+n(p*4.3+7.7)*.15+n(p*8.9)*.07;}`;
export function createMist({ emitters = null, sunDir, sunColor, sunI = 5, ambient, tank = null }) { // tank: [x0, y0, z0, x1, y1, z1, r], a round body the mist thins out against: flat cards would cut it into rings
  const vent = !!emitters, per = 44, N = vent ? emitters.length * per : 34, geo = new THREE.InstancedBufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); geo.setIndex([0, 1, 2, 0, 2, 3]); geo.instanceCount = N;
  const A = new Float32Array(N * 4), B = new Float32Array(N * 4); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < N; i++) { if (vent) { const e = emitters[Math.floor(i / per)]; A.set([e[0], e[1], e[2], (i % per) / per], i * 4); B.set([e[3], e[4], r(), r()], i * 4); } else { const x = -66 + r() * 132, z = -36 - r() * 215; const h = .7 + r() * r() * 2.6; A.set([x, h * .72, z, r()], i * 4); B.set([12 + r() * 20, h, r(), r()], i * 4); } }
  geo.setAttribute('a', new THREE.InstancedBufferAttribute(A, 4)); geo.setAttribute('b', new THREE.InstancedBufferAttribute(B, 4));
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: { value: 0 }, uSun: { value: sunDir.clone() }, uSC: { value: new THREE.Vector3(sunColor.r, sunColor.g, sunColor.b).multiplyScalar(sunI) }, uAm: { value: new THREE.Vector3(ambient.r, ambient.g, ambient.b) }, uTA: { value: new THREE.Vector4(...(tank ? [tank[0], tank[1], tank[2], tank[6]] : [0, 0, 0, 1])) }, uTB: { value: new THREE.Vector3(...(tank ? tank.slice(3, 6) : [1, 0, 0])) } }, defines: { ...(vent ? { VENT: '' } : {}), ...(tank ? { TANK: '' } : {}) },
    vertexShader: `attribute vec4 a, b; uniform float uT; varying vec2 vU; varying float vA; varying vec3 vW; varying vec4 vS;
      void main(){ vec3 c = a.xyz; vec2 sz; vU = position.xy;
      #ifdef VENT
        // cold gas leaves the vent in gusts, is stopped by the air within a metre or two, sinks and goes with the wind, all of it the same way, growing thinner as it goes
        float life = 4.6 + 2.6 * b.w, age = fract(uT / life + a.w + b.z * .03) * life, t = age / life, born = uT - age, ph_ = a.x * 7. + a.y * 3., gust = smoothstep(.05, .75, sin(born * 1.25 + ph_) * .7 + .55 * sin(born * .47 + ph_ * 1.7)); // the valve breathes: a burst, a pause. An even stream of soft puffs adds up to one ball that stands still
        gust = .05 + 1.15 * gust;
        vec3 out_ = normalize(vec3(c.x, 0., c.z + 190.)), j = vec3(fract(b.w * 17.), fract(b.w * 31.), fract(b.w * 53.)) - .5; float S = b.x;
        c += (out_ + j * .85) * (1. - exp(-age * 2.2)) * S * .30 + vec3(-.86, -.10, .50) * (age * age / (age + 1.1)) * (1.15 + .09 * S) * (.75 + .5 * b.z) - vec3(0., .16 * age * age / (1. + .35 * age), 0.) + j * S * .32 * t + vec3(sin(born * .7 + age * 1.1), cos(born * .9 + age * .8), sin(born * .5 + age * 1.3)) * .16 * age * vec3(1., .6, 1.);
        sz = vec2(S * (.035 + .50 * pow(t, .72))) * (.7 + .6 * b.w); vA = smoothstep(0., .05, t) * pow(1. - t, 1.35) * gust * b.y * (.95 - .5 * t); vS.z = t;
      #else
        c.x += mod(uT * (.25 + b.z * .3) + a.w * 60., 40.) - 20.; sz = vec2(b.x, b.y); vA = (.5 + .5 * sin(uT * .07 + a.w * 40.)) * .34;
      #endif
        vS.w = 0.; vec4 mv = viewMatrix * vec4(c, 1.); float d = length(mv.xyz); vA *= smoothstep(sz.x * .35, sz.x * 1.3, d);
      #ifdef VENT
        float an = b.w * 6.3 + t * .8; mat2 R = mat2(cos(an), sin(an), -sin(an), cos(an)); mv.xy += R * position.xy * sz;
      #else
        vec3 rt = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]); vec3 w = c + rt * position.x * sz.x + vec3(0., position.y * sz.y, 0.); mv = viewMatrix * vec4(w, 1.);
      #endif
        vW = (inverse(viewMatrix) * mv).xyz; vS.xy = b.zw * 9.; vS.w = c.y + b.y; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: NOISE + `uniform vec4 uTA; uniform vec3 uTB; uniform vec3 uSun, uSC, uAm; uniform float uT; varying vec2 vU; varying float vA; varying vec3 vW; varying vec4 vS;
      void main(){ float r = length(vU); float m = smoothstep(1., .1, r); float f = fb(vU * 1.7 + vS.xy + vec2(uT * .05, -uT * .03)); vec3 v = normalize(vW - cameraPosition); float al = vA * smoothstep(-.1, 1.2, vW.y);
      #ifdef VENT
        float tt = vS.z; f = fb(vU * (1.1 + tt) + vS.xy + vec2(0., -uT * .12)); m = smoothstep(1., .15, r + (f - .5) * .9); al *= m * smoothstep(.30 + .26 * tt, .56 + .26 * tt, f + m * .16); // torn wisps, not a ball
      #else
        { vec2 q = vec2(vW.x + vW.z, vW.y * 2.2); float top = fb(vec2((vW.x - vW.z) * .16 - uT * .05, vS.x)) * 1.25; m = smoothstep(1., .15, abs(vU.x)); al *= m * smoothstep(top, top - .75, vU.y * .5 + .5) * smoothstep(.30, .78, fb(q * .22 + vS.xy + vec2(-uT * .06, 0.)) + .16); } // the upper edge is torn by the air, bank by bank
      #endif
      #ifdef TANK
        { vec3 d = uTB - uTA.xyz, q = vW - uTA.xyz; al *= smoothstep(.0, 1.7, length(q - d * clamp(dot(q, d) / dot(d, d), 0., 1.)) - uTA.w); }
      #endif
      #ifndef VENT
        al *= 1. - smoothstep(.10, .34, -v.y); // from the lift the banks lie flat: a standing card would show its edge
      #endif
        float c = dot(v, uSun), ph = .24 + .8 * pow(max(c, 0.), 7.); vec3 air = vec3(dot(uAm, vec3(.30, .55, .15))) * vec3(.90, .98, 1.14); vec3 L = mix(air, uAm, .35) * 1.25 + uSC * ph * (.10 + .08 * f);
      #ifdef VENT
        { vec3 N = normalize(vec3(vU, sqrt(max(1. - r * r, 0.05)))); N = normalize((vec4(N, 0.) * viewMatrix).xyz + vec3((f - .5) * 1.4)); float lit = clamp(dot(N, uSun) * .55 + .45, 0., 1.); L = mix(air, uAm, .3) * (.75 + .55 * N.y) + uSC * (.045 + .13 * lit * lit + .10 * pow(max(c, 0.), 7.)); }
      #endif
      #ifdef VENT
        L += vec3(1., .93, .82) * smoothstep(20., 34., vW.y) * (.12 + .16 * f); // the floods are on it up there
      #endif
        L /= 1. + .45 * max(L.r, max(L.g, L.b)); gl_FragColor = vec4(L, al); }` });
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
