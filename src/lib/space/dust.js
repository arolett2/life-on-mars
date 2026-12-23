// Blowing sand, landing dust, dust devils, foot puffs, motes in light, steam, volumetric light cones.
import * as THREE from 'three';
import { U, v3, col, load, NOISE, FOG_PARS, noopCompile } from './common.js';
import { Puffs, lightFrom } from './puffs.js';
import { basePatch } from '../../core/shading.js';

const MARS_DUST = [0.86, 0.61, 0.41]; const rnd = (a, b) => a + Math.random() * (b - a);

export function createDust(opts = {}) {
  const type = opts.type || 'puffs', p = { area: [40, 6, 40], wind: [3, 0, 1], intensity: 1, size: 1, opacity: 1, radius: type === 'landing' ? 3 : 4, height: 60, color: MARS_DUST, heightAt: null, ...opts };
  const light = lightFrom(p), object3D = new THREE.Group(), albedo = col(p.color).toArray(), parts = []; let emit = 0; const at = new THREE.Vector3(), wind = v3(p.wind);
  const api = { object3D, ready: Promise.all([load('puff.webp').ready, load('noise3.bin').ready, load('noise.png').ready]), light, set(o) { Object.assign(p, o); if (o.wind) wind.copy(v3(o.wind)); lightFrom(p, light); }, puff() {}, update() {}, dispose() { parts.forEach((x) => x.dispose()); } };
  const puffs = (count, o) => { const s = new Puffs({ count, light, albedo, ...o }); parts.push(s); object3D.add(s.mesh); return s; }; const H = (x, z) => (p.heightAt ? p.heightAt(x, z) : object3D.position.y);

  if (type === 'motes') { // tiny specks, only visible where the light catches them
    const n = opts.count || 500, g = new THREE.BufferGeometry(), a = new Float32Array(n * 3).map(() => Math.random()), b = new Float32Array(n).map(() => Math.random()); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('aR', new THREE.BufferAttribute(b, 1));
    const u = { ...light, uT: U(0), uA: U(new THREE.Vector3(...(opts.area || [6, 3, 6]))), uO: U(1), uC: U(new THREE.Vector3()), uH: U(1000), uS: U(p.size) }; const m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute float aR; uniform float uT, uH, uS; uniform vec3 uA, uC, uSunD, uSunC, uAmb; varying vec3 vC; void main(){ vec3 q = position * uA + vec3(sin(uT * .13 + aR * 40.) * .25, uT * (aR - .5) * .035, cos(uT * .11 + aR * 70.) * .25) + vec3(uT * .012, 0., uT * .008); vec3 w = mod(q - uC + uA * .5, uA) - uA * .5 + uC; vec3 e = abs(w - uC) / uA * 2.; vec4 mv = viewMatrix * vec4(w, 1.); gl_Position = projectionMatrix * mv; float z = max(-mv.z, .05); float px = (.0009 + .0016 * aR * aR * aR) * uS * projectionMatrix[1][1] * uH * .5 / z; gl_PointSize = clamp(px, 1.6, 9.); vec3 v = normalize(w - cameraPosition); float c = dot(v, uSunD); float ph = .10 + 1.6 * pow(max(c, 0.), 8.); float tw = .6 + .4 * sin(uT * (.8 + aR * 2.) + aR * 90.);
        vC = (uSunC * ph + uAmb * .15) * .10 * tw * min(px / 1.6, 1.) * min(px / 1.6, 1.) * smoothstep(1., .75, max(e.x, max(e.y, e.z))) * smoothstep(.12, .5, z) / (1. + px * .25); }`,
      fragmentShader: `varying vec3 vC; uniform float uO; void main(){ vec2 q = gl_PointCoord * 2. - 1.; gl_FragColor = vec4(vC * uO * smoothstep(1., .1, dot(q, q)), 1.); }` });
    m.onBeforeCompile = noopCompile; const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 55; pts.onBeforeRender = (r) => { u.uH.value = r.getRenderTarget()?.height || 1080; }; object3D.add(pts); parts.push(m, g);
    api.update = (dt, t, cam) => { u.uT.value = t; u.uO.value = p.intensity * p.opacity; if (opts.fixed) object3D.getWorldPosition(u.uC.value); else if (cam) u.uC.value.copy(cam.position); }; return api;
  }
  const foot = puffs(type === 'puffs' ? opts.count || 160 : 60, { soft: 1.5, sigma: 0.7 });
  api.puff = (pos, vel = [0, 0.4, 0], k = 1) => { const q = v3(pos), v = v3(vel); for (let i = 0; i < 5 * k + 1; i++) { const a = Math.random() * 6.283, s = rnd(0.1, 0.5) * k; foot.emit({ x: q.x + Math.cos(a) * 0.08, y: q.y + 0.04, z: q.z + Math.sin(a) * 0.08, vx: v.x * 0.5 + Math.cos(a) * s, vy: v.y * rnd(0.3, 1), vz: v.z * 0.5 + Math.sin(a) * s, size: rnd(0.07, 0.16) * p.size * (0.7 + 0.3 * k), grow: rnd(0.25, 0.5) * p.size * (0.6 + 0.4 * k), life: rnd(0.9, 2.2), drag: 3.2, lift: -0.12, alpha: 0.55 * p.opacity }); } };
  let main = null, sheet = null;
  if (type === 'streamers' || type === 'landing') main = puffs(opts.count || (type === 'landing' ? 480 : 240), { soft: 3, sigma: 0.5, stretch: type === 'landing' ? 0.6 : 2.6 });
  if (type === 'streamers' || type === 'landing') { // ground-hugging sand snakes: a sheet of drifting wisps just above the surface
    const R = type === 'landing' ? p.radius * 9 : p.area[0]; const g = new THREE.PlaneGeometry(R * 2, R * 2, 72, 72).rotateX(-Math.PI / 2); const u = { ...light, uAlb: U(new THREE.Vector3(...albedo)), tN: U(load('noise.png').tex), uT: U(0), uO: U(1), uW: U(new THREE.Vector2(1, 0)), uR: U(R), uRad: U(type === 'landing' ? 1 : 0), uC: U(new THREE.Vector3()), fogColor: U(new THREE.Color()), fogDensity: U(0), fogNear: U(0), fogFar: U(1) };
    const m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, fog: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `varying vec3 vW; varying float vL;
      #ifdef USE_FOG
      varying vec3 vFogWorld;
      #endif
      void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vL = 0.;
      #ifdef USE_FOG
        vFogWorld = w.xyz;
      #endif
        gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform sampler2D tN; uniform vec3 uAlb, uSunD, uSunC, uAmb, uC; uniform vec2 uW; uniform float uT, uO, uR, uRad; varying vec3 vW; ${NOISE}
      ${FOG_PARS}
      void main(){ vec2 r = vW.xz - uC.xz; float l = length(r); vec2 a; float along, across; if (uRad > .5) { float an = atan(r.y, r.x); along = l * .05 - uT * .9; across = an * 2.5465; } else { along = dot(vW.xz, uW) * .045 - uT * .30; across = dot(vW.xz, vec2(-uW.y, uW.x)) * .30; }
        float wob = texture2D(tN, vec2(along * .5, across * .11)).r; across += (wob - .5) * .55; float n = texture2D(tN, vec2(along, across)).g * .55 + texture2D(tN, vec2(along * 1.9 - uT * .15, across * 2.7)).b * .45; float gust = texture2D(tN, vec2(along * .13 - uT * .03, across * .09)).r; float k = smoothstep(.52, 1.02, n * .72 + gust * .42);
        float al = k * uO * pow(smoothstep(uR, uR * .15, l), 1.5); vec3 v = vW - cameraPosition; float dist = length(v); v /= dist; float graz = min(1. / max(abs(v.y), .06), 9.) * .16; al = 1. - exp(-al * graz * 1.0); al *= smoothstep(.3, 1.2, dist); if (al < .004) discard;
        float c = dot(v, uSunD); vec3 L = uAlb * (uSunC * (.24 * max(uSunD.y + .25, 0.) + hg(c, .65) * .55) + uAmb); gl_FragColor = vec4(L, 1.);
        #ifdef USE_FOG
        { vec4 hf = heightFog(vFogWorld); gl_FragColor.rgb = mix(gl_FragColor.rgb, hf.rgb, hf.a); }
        #endif
        gl_FragColor *= al; }` });
    m.onBeforeCompile = noopCompile; const mesh = new THREE.Mesh(g, m), y0 = Float32Array.from(g.attributes.position.array); mesh.frustumCulled = false; mesh.renderOrder = 45; mesh.matrixAutoUpdate = true; object3D.add(mesh); parts.push(m, g);
    sheet = { mesh, u, last: new THREE.Vector3(1e9, 0, 0), place(c) { const s = R * 2 / 72; const x = Math.round(c.x / s) * s, z = Math.round(c.z / s) * s; if (Math.abs(x - this.last.x) < s * 2 && Math.abs(z - this.last.z) < s * 2) return; this.last.set(x, 0, z); const P = g.attributes.position; const w = object3D.position; mesh.position.set(x - w.x, -w.y, z - w.z); for (let i = 0; i < P.count; i++) { const px = y0[i * 3] + x, pz = y0[i * 3 + 2] + z; P.setY(i, H(px, pz) + 0.05); } P.needsUpdate = true; } };
  }
  if (type === 'streamers') { main.heightAt = H; api.update = (dt, t, cam) => { main.wind.copy(wind).multiplyScalar(0.8 + 0.4 * Math.sin(t * 0.37) * Math.sin(t * 0.13 + 1)); foot.heightAt = H; foot.wind.copy(wind).multiplyScalar(0.25); if (cam) at.copy(cam.position);
      const sp = Math.max(wind.length(), 0.5); emit += dt * (opts.count || 240) / 5 * p.intensity; while (emit > 1) { emit--; const x = at.x + rnd(-1, 1) * p.area[0] * 0.8 - wind.x / sp * p.area[0] * 0.25, z = at.z + rnd(-1, 1) * p.area[2] * 0.8 - wind.z / sp * p.area[2] * 0.25; main.emit({ x, y: H(x, z) + rnd(0.05, 0.25), z, vx: wind.x, vy: 0, vz: wind.z, size: rnd(0.25, 0.9) * p.size, grow: 0.35, life: rnd(3, 6), drag: 1, lift: 0.02, alpha: rnd(0.05, 0.16) * p.opacity, fadeIn: 0.3, spin: 0 }); }
      sheet.u.uW.value.set(wind.x, wind.z).normalize(); sheet.u.uT.value = t * sp * 0.33; sheet.u.uO.value = p.intensity * p.opacity * 0.8; sheet.u.uC.value.copy(at); sheet.place(at); main.update(dt, t, cam); foot.update(dt, t, cam); }; }
  if (type === 'landing') { main.heightAt = H; api.update = (dt, t, cam) => { object3D.getWorldPosition(at); foot.heightAt = H; main.wind.copy(wind).multiplyScalar(0.4); emit += dt * 110 * p.intensity; while (emit > 1) { emit--; const a = Math.random() * 6.283, r = p.radius * rnd(0.4, 1.2), x = at.x + Math.cos(a) * r, z = at.z + Math.sin(a) * r, v = rnd(9, 26) * Math.sqrt(p.radius / 3); main.emit({ x, y: H(x, z) + 0.2, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: rnd(0.3, 2.2), size: rnd(0.5, 1.2) * p.size * p.radius / 3, grow: rnd(1.5, 3.4) * p.size * p.radius / 3, life: rnd(2.5, 5.5), drag: 0.9, lift: 0.35, hold: 0.4, alpha: rnd(0.25, 0.5) * p.opacity, spin: 0.2 }); }
      sheet.u.uT.value = t; sheet.u.uO.value = p.intensity * p.opacity * 1.5; sheet.u.uC.value.copy(at); sheet.place(at); main.update(dt, t, cam); foot.update(dt, t, cam); }; }
  if (type === 'puffs') { foot.heightAt = p.heightAt; api.update = (dt, t, cam) => { foot.heightAt = p.heightAt; foot.wind.copy(wind).multiplyScalar(0.12); foot.update(dt, t, cam); }; }
  if (type === 'devil') { // rotating column, ray-marched; skirt of loose dust at the foot
    const Hh = p.height, R = p.radius; const u = { ...light, uAlb: U(new THREE.Vector3(...albedo)), tN3: U(load('noise3.bin').tex), uT: U(0), uR: U(R), uHh: U(Hh), uO: U(1), fogColor: U(new THREE.Color()), fogDensity: U(0), fogNear: U(0), fogFar: U(1) };
    const g = new THREE.CylinderGeometry(R * 4.5, R * 4.5, Hh, 24, 1).translate(0, Hh / 2, 0); const m = new THREE.ShaderMaterial({ uniforms: u, side: THREE.BackSide, transparent: true, depthWrite: false, fog: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `varying vec3 vP, vC; varying vec3 vO;
      #ifdef USE_FOG
      varying vec3 vFogWorld;
      #endif
      void main(){ vP = position; vO = modelMatrix[3].xyz; vC = cameraPosition - vO;
      #ifdef USE_FOG
        vFogWorld = vO + vec3(0., 4., 0.);
      #endif
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `precision highp sampler3D; uniform sampler3D tN3; uniform vec3 uAlb, uSunD, uSunC, uAmb; uniform float uT, uR, uHh, uO; varying vec3 vP, vC, vO; ${NOISE}
      ${FOG_PARS}
      vec2 axis(float y){ float k = y / uHh; return vec2(sin(k * 3.2 + uT * .35), cos(k * 2.6 + uT * .28)) * uR * 1.3 * k * k + vec2(k * k * uR * 1.4, 0.); }
      float D(vec3 p){ float k = p.y / uHh; vec2 q = p.xz - axis(p.y); float r = length(q), w = uR * (.42 + .62 * pow(k, .75) + .9 * exp(-k * 26.)); float e = r / w; if (e > 1.7) return 0.; float a = atan(q.y, q.x), sp = uT * 1.7 - e * 1.9; vec3 n = vec3(cos(a + sp + k * 5.) * .22 * (1. + e), k * uHh / uR * .16 - uT * .22, sin(a + sp + k * 5.) * .22 * (1. + e)); float f = texture(tN3, n).b * .62 + texture(tN3, n * 3.1).a * .38;
        float wall = exp(-pow((e - .72) / .34, 2.)) + .30 * exp(-e * e * 2.); return wall * smoothstep(.36, .74, f + .12 * exp(-k * 14.)) * smoothstep(1.7, 1.1, e) * (exp(-k * 1.5) * .9 + 1.5 * exp(-k * 20.)) * smoothstep(1., .55, k + (f - .5) * .3); }
      void main(){ vec3 d = normalize(vP - vC); float far = length(vP - vC); vec2 q = d.xz; float W = uR * 4.5, a = dot(q, q), b = dot(vC.xz, q), c = dot(vC.xz, vC.xz) - W*W, h = b*b - a*c; if (h < 0.) discard; h = sqrt(h); float t0 = max((-b - h) / a, 0.), t1 = min((-b + h) / a, far); float hr = uR * 2.3 / sqrt(a), tc = -b / a; for (int i = 0; i < 3; i++) { vec2 ax = axis(clamp(vC.y + d.y * tc, 0., uHh)); tc = dot(ax - vC.xz, q) / a; } t0 = max(t0, tc - hr); t1 = min(t1, tc + hr); float ya = -vC.y / d.y, yb = (uHh - vC.y) / d.y; t0 = max(t0, min(ya, yb)); t1 = min(t1, max(ya, yb)); if (t1 <= t0) discard;
        const float N = 40.; float dt = (t1 - t0) / N, t = t0 + dt * (.25 + .5 * h21(gl_FragCoord.xy + fract(uT) * 41.)), T = 1.; vec3 L = vec3(0.); float mu = dot(d, uSunD), ph = hg(mu, .6) * 1.6 + .20; for (float i = 0.; i < N; i++, t += dt) { vec3 p = vC + d * t; float x = D(p); if (x < .002) continue; float s = x * 3.4 / uR * uO; float sh = D(p + uSunD * uR * .35) + D(p + uSunD * uR * .8); vec3 S = uAlb * (uSunC * exp(-sh * 1.1) * ph + uAmb * .9); float st = exp(-s * dt); L += T * (1. - st) * S; T *= st; if (T < .02) break; }
        float al = 1. - T; if (al < .003) discard; gl_FragColor = vec4(L / al, 1.);
        #ifdef USE_FOG
        { vec4 hf = heightFog(vO + vec3(0., 4., 0.) + d * 0.); gl_FragColor.rgb = mix(gl_FragColor.rgb, hf.rgb, hf.a); }
        #endif
        gl_FragColor *= al; }` }); m.onBeforeCompile = noopCompile; const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 48; object3D.add(mesh); parts.push(m, g); main = puffs(150, { soft: 2, sigma: 0.6 });
    main.force = (q, dt) => { const dx = q.x - at.x, dz = q.z - at.z, r = Math.hypot(dx, dz) + 0.01, w = 9 / (0.6 + r / R); q.vx += (-dz / r * w - dx / r * 4 - q.vx) * dt * 2.2; q.vz += (dx / r * w - dz / r * 4 - q.vz) * dt * 2.2; };
    api.update = (dt, t, cam) => { if (p.drift !== false) { object3D.position.x += wind.x * dt * 0.25; object3D.position.z += wind.z * dt * 0.25; } if (p.heightAt) object3D.position.y = p.heightAt(object3D.position.x, object3D.position.z); object3D.getWorldPosition(at); u.uT.value = t; u.uO.value = p.intensity * p.opacity; main.heightAt = foot.heightAt = H; emit += dt * 34 * p.intensity; while (emit > 1) { emit--; const a = Math.random() * 6.283, r = R * rnd(0.4, 1.7), x = at.x + Math.cos(a) * r, z = at.z + Math.sin(a) * r; main.emit({ x, y: H(x, z) + 0.2, z, vy: rnd(0.2, 2.5), size: rnd(0.15, 0.4) * R, grow: 0.25 * R, life: rnd(1.5, 3.5), drag: 0.6, lift: 0.5, alpha: 0.4 * p.opacity }); } main.update(dt, t, cam); foot.update(dt, t, cam); }; }
  return api;
}

export function createSteam(opts = {}) {
  const p = { rate: 1, size: 0.5, height: 2, spread: 0.15, velocity: [0, 1, 0], opacity: 0.35, wind: [0.05, 0, 0.02], ...opts }, light = lightFrom(p); const s = new Puffs({ count: p.count || 90, light, albedo: [0.92, 0.93, 0.95], soft: 1, sigma: 0.7 }); const object3D = new THREE.Group(); object3D.add(s.mesh); let emit = 0; const w = new THREE.Vector3(), life = p.height / Math.max(v3(p.velocity).length(), 0.2) * 1.4;
  return { object3D, ready: load('puff.webp').ready, light, set(o) { Object.assign(p, o); lightFrom(p, light); }, dispose() { s.dispose(); }, update(dt, t, cam) { object3D.getWorldPosition(w); s.wind.copy(v3(p.wind)); const v = v3(p.velocity); emit += dt * p.rate * 14; while (emit > 1) { emit--; s.emit({ x: w.x + rnd(-1, 1) * p.spread, y: w.y, z: w.z + rnd(-1, 1) * p.spread, vx: v.x * rnd(0.7, 1.3) + rnd(-0.12, 0.12), vy: v.y * rnd(0.7, 1.3), vz: v.z * rnd(0.7, 1.3) + rnd(-0.12, 0.12), size: p.size * rnd(0.15, 0.3), grow: p.size * rnd(0.4, 0.8), life: life * rnd(0.7, 1.2), drag: 0.7, lift: 0.25, alpha: p.opacity * rnd(0.5, 1), fadeIn: 0.12 }); } s.update(dt, t, cam); } };
}

export function createLightCone(opts = {}) {
  const p = { length: 4, angle: 0.4, color: [1, 0.92, 0.8], intensity: 1, noise: 0.5, drift: [0.05, 0.02, 0.03], ...opts }; const r0 = p.radiusTop ?? 0.05, r1 = p.radiusBottom ?? r0 + p.length * Math.tan(p.angle), L = p.length;
  const u = { tN: U(load('noise3.bin').tex), uT: U(0), uC: U(new THREE.Vector3(...col(p.color).toArray())), uI: U(p.intensity), uN: U(p.noise), uR0: U(r0), uR1: U(r1), uL: U(L), uDr: U(v3(p.drift)) }; const geo = new THREE.CylinderGeometry(r0 * 1.02, r1 * 1.02, L, 40, 1).translate(0, -L / 2, 0);
  const mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `out vec3 vP, vC, vW; void main(){ vP = position; vC = (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz; vW = modelMatrix[3].xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `precision highp float; precision highp sampler3D; in vec3 vP, vC, vW; layout(location=0) out vec4 o; uniform sampler3D tN; uniform float uT, uI, uN, uR0, uR1, uL; uniform vec3 uC, uDr; ${NOISE}
    void main(){ vec3 d = normalize(vP - vC); float t1 = length(vP - vC); // entry into the cone, analytic
      float k = (uR1 - uR0) / uL; vec3 a0 = vC; float ry = uR0 - k * a0.y, dy = -k * d.y; float A = dot(d.xz, d.xz) - dy*dy, B = dot(a0.xz, d.xz) - ry*dy, C = dot(a0.xz, a0.xz) - ry*ry; float t0 = 0.; float D = B*B - A*C; if (C > 0. || a0.y > 0. || a0.y < -uL) { t0 = t1; if (D > 0.) { float s = sqrt(D), x0 = (-B - s) / A, x1 = (-B + s) / A; float e0 = min(x0, x1), e1 = max(x0, x1); if (e0 > 0. && e0 < t1) t0 = e0; else if (e1 > 0. && e1 < t1 - 1e-3) t0 = e1; } float ty = a0.y > 0. ? -a0.y / d.y : a0.y < -uL ? (-uL - a0.y) / d.y : -1.; if (ty > 0. && ty < t1) { vec3 q = a0 + d * ty; float R = uR0 - k * q.y; if (dot(q.xz, q.xz) < R*R) t0 = min(t0, ty); } }
      const float N = 14.; float dt = (t1 - t0) / N, t = t0 + dt * h21(gl_FragCoord.xy), s = 0.; for (float i = 0.; i < N; i++, t += dt) { vec3 p = a0 + d * t; float y = -p.y / uL, R = uR0 - k * p.y, e = length(p.xz) / R; if (e > 1. || y < 0. || y > 1.) continue; float n = mix(1., texture(tN, (p + vW) * .22 + uDr * uT).b * .9 + texture(tN, (p + vW) * .7 + uDr * uT * 2.).a * .7 + .2, uN); s += pow(max(1. - e * e, 0.), 1.4) * n * smoothstep(1., .35, y) * smoothstep(0., .02, y) * (uR0 * uR0 + .02) / (R * R + .02) * smoothstep(.05, .5, t) * dt; }
      o = vec4(min(uC * uI * s * 3., vec3(50.)), 1.); }` }); mat.onBeforeCompile = noopCompile;
  const mesh = new THREE.Mesh(geo, mat); mesh.renderOrder = 58; const object3D = new THREE.Group(); object3D.add(mesh);
  return { object3D, ready: load('noise3.bin').ready, update(dt, t) { u.uT.value = t; }, set(o) { Object.assign(p, o); u.uI.value = p.intensity; u.uN.value = p.noise; if (o.color) u.uC.value.set(...col(p.color).toArray()); }, dispose() { geo.dispose(); mat.dispose(); } };
}
