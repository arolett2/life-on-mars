// CPU-simulated, GPU-drawn lit smoke and dust sprites. World-space positions, sorted back to front, normal-mapped atlas, sun back-scatter, fog, soft floor and camera fade.
import * as THREE from 'three';
import { U, v3, col, load, NOISE, FOG_PARS } from './common.js';
import { G } from '../../core/shading.js';

// { sky } or { sunDir, sunColor, sunIntensity, ambient } -> uniforms shared by an effect
export function lightFrom(p, l = { uSunD: U(new THREE.Vector3(0.4, 0.7, 0.3).normalize()), uSunC: U(new THREE.Vector3(5, 4.6, 4)), uAmb: U(new THREE.Vector3(0.5, 0.5, 0.55)) }) {
  const s = p.sky; if (s || p.sunDir) l.uSunD.value.copy(s ? s.sunDir : v3(p.sunDir)).normalize();
  if (s || p.sunColor || p.sunIntensity != null) { const c = s ? s.sunColor : col(p.sunColor); const k = s ? s.sunIntensity : p.sunIntensity ?? 6; l.uSunC.value.set(c.r * k, c.g * k, c.b * k); }
  if (s || p.ambient) { const a = s ? s.ambient : col(p.ambient); l.uAmb.value.set(a.r, a.g, a.b); } return l;
}
export class Puffs {
  constructor({ count = 300, light, albedo = [0.8, 0.8, 0.8], soft = 1, sigma = 1, stretch = 0, unsorted = false }) {
    this.n = count; this.light = light; this.floor = null; this.heightAt = null; this.wind = new THREE.Vector3(); this.unsorted = unsorted; this.P = Array.from({ length: count }, () => ({ age: 1, life: 0 })); this.next = 0;
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage); this.b = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage); this.c = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage);
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('iA', this.a); g.setAttribute('iB', this.b); g.setAttribute('iC', this.c);
    this.u = { ...light, tP: U(load('puff.webp').tex), uAlb: U(new THREE.Vector3(...albedo)), uSoft: U(soft), uSig: U(sigma), uFire: U(new THREE.Vector3()), uFireP: U(new THREE.Vector3()), uFireR: U(1), uOp: U(1), uStr: U(stretch), fogColor: U(new THREE.Color()), fogDensity: U(0), fogNear: U(0), fogFar: U(1) };
    this.mat = new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, fog: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `attribute vec4 iA, iB, iC; uniform float uStr; varying vec2 vUv; varying vec4 vI; varying vec3 vW, vX, vY, vZ; varying float vFl, vRad;
      #ifdef USE_FOG
      varying vec3 vFogWorld;
      #endif
      void main(){ vI = iB; vFl = iC.x; vRad = iA.w; vec3 c = iA.xyz; if (iB.y <= 0.) { gl_Position = vec4(2., 2., 2., 1.); return; } vec3 f = normalize(cameraPosition - c); vec3 r = normalize(cross(vec3(0,1,0), f) + 1e-5), up = cross(f, r); float a = iB.x, ca = cos(a), sa = sin(a); vec3 x, y;
        if (uStr > 0.) { vec3 v = vec3(iC.y, 0., iC.z); v -= f * dot(v, f); x = normalize(v + r * 1e-3); y = cross(f, x); } else { x = r * ca + up * sa; y = up * ca - r * sa; } vX = x; vY = y; vZ = f; vec3 w = c + (x * position.x * (1. + uStr) + y * position.y) * iA.w; vW = w;
      #ifdef USE_FOG
        vFogWorld = w;
      #endif
        float id = iB.w; vUv = (vec2(mod(id, 4.), floor(id / 4.)) + position.xy * .485 + .5) * .25; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
      fragmentShader: `uniform sampler2D tP; uniform vec3 uAlb, uSunD, uSunC, uAmb, uFire, uFireP; uniform float uSoft, uSig, uFireR, uOp; varying vec2 vUv; varying vec4 vI; varying vec3 vW, vX, vY, vZ; varying float vFl, vRad; ${NOISE}
      ${FOG_PARS}
      void main(){ vec3 t = texture2D(tP, vUv).rgb; float th = t.b; float a = clamp((th - vI.z * .55) / (1. - vI.z * .55), 0., 1.) * vI.y * uOp; a = 1. - pow(max(1. - a, 0.), 1.6); float near = length(cameraPosition - vW); a *= smoothstep(.15, .15 + vRad * .8, near); if (vFl > -1e4) a *= smoothstep(-.02 * vRad, uSoft * .22 * vRad + .01, vW.y - vFl); if (a < .003) discard;
        vec2 q = (t.rg * 2. - 1.) * smoothstep(.05, .65, th); vec3 n = normalize(vX * q.x + vY * q.y + vZ * sqrt(max(.05, 1. - dot(q, q)))); vec3 v = normalize(vW - cameraPosition); float c = dot(v, uSunD), nl = dot(n, uSunD); float dif = clamp(nl * .65 + .35, 0., 1.); dif = mix(dif * dif, dif, .4);
        float thin = exp(-th * 2.4 * uSig); float fw = (hg(c, .72) * 3.2 * thin + .10 * thin); vec3 L = uAlb * (uSunC * (dif * .36 + fw * .30) + mix(uAmb, vec3(dot(uAmb, vec3(.333))), .45) * (.95 + .40 * n.y)); vec3 fd = uFireP - vW; float d2 = dot(fd, fd) / (uFireR * uFireR); float fn = clamp(dot(n, normalize(fd)) * .5 + .5, 0., 1.); L += uAlb * uFire * (fn * .5 + .15 * thin) / (1. + d2 * 6.) * .32;
        gl_FragColor = vec4(min(L, vec3(80.)), 1.);
        #ifdef USE_FOG
        { vec4 hf = heightFog(vFogWorld); gl_FragColor.rgb = mix(gl_FragColor.rgb, hf.rgb, hf.a); }
        #endif
        gl_FragColor *= a; }` });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 50; this.mesh.matrixAutoUpdate = false; this.mesh.updateMatrixWorld = () => {}; this.mesh.castShadow = false; this.order = [];
  }
  emit(o) { const q = this.P[this.next]; this.next = (this.next + 1) % this.n; Object.assign(q, { age: 0, life: 2, size: 0.3, grow: 0.3, vx: 0, vy: 0, vz: 0, drag: 1, lift: 0, alpha: 0.5, rot: Math.random() * 6.28, spin: (Math.random() - 0.5) * 0.5, id: Math.floor(Math.random() * 16), tone: 1, hold: 0, fadeIn: 0.08 }, o); return q; }
  update(dt, t, camera, step) {
    const A = this.a.array, B = this.b.array, C = this.c.array, W = this.wind, cp = camera ? camera.position : null, L = this.order; L.length = 0;
    for (const q of this.P) { if (q.age >= q.life) continue; q.age += dt; if (q.age >= q.life) continue; if (this.force) this.force(q, dt, t); const k = Math.exp(-q.drag * dt); q.vx = W.x + (q.vx - W.x) * k; q.vz = W.z + (q.vz - W.z) * k; q.vy = q.vy * k + q.lift * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.size += q.grow * dt * Math.exp(-q.age * 0.35); q.rot += q.spin * dt;
      q.f = this.heightAt ? this.heightAt(q.x, q.z) : this.floor ?? -1e5; if (q.y < q.f + q.size * 0.25) { q.y = q.f + q.size * 0.25; if (q.vy < 0) q.vy *= -0.1; } q.d = cp ? (q.x - cp.x) ** 2 + (q.y - cp.y) ** 2 + (q.z - cp.z) ** 2 : 0; L.push(q); }
    if (!this.unsorted) L.sort((a, b) => b.d - a.d); let i = 0; for (const q of L) { const x = q.age / q.life, fade = Math.min(1, q.age / (q.life * q.fadeIn)) * (q.hold ? 1 - THREE.MathUtils.smoothstep(x, q.hold, 1) : (1 - x) ** 0.8); A.set([q.x, q.y, q.z, q.size], i * 4); B.set([q.rot, q.alpha * fade, x, q.id], i * 4); C.set([q.f, q.vx, q.vz, q.tone], i * 4); i++; }
    this.mesh.geometry.instanceCount = i; this.mesh.visible = i > 0; this.a.needsUpdate = this.b.needsUpdate = this.c.needsUpdate = true;
  }
  dispose() { this.mesh.geometry.dispose(); this.mat.dispose(); }
}
