// Renderer and film pipeline: HDR MSAA -> AO -> sun shafts -> bloom -> exposure -> tone map, grade, lens, helmet -> FXAA/sharpen.
import * as THREE from 'three';
import { G, setFogLook } from './shading.js';

const VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const COMMON = `
varying vec2 vUv;
uniform mat4 uProjInv; uniform vec2 uRes; uniform float uSeed;
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
vec3 viewPos(sampler2D d, vec2 uv){ vec4 c = uProjInv * vec4(uv * 2. - 1., texture2D(d, uv).x * 2. - 1., 1.); return c.xyz / c.w; }`;

export const DEFAULT_LOOK = {
  exposure: 1, auto: null, bloom: 0.1, bloomThreshold: 1.0, ao: 1, aoRadius: 0.6, contrast: 1, saturation: 1, tint: [1, 1, 1], lift: [0, 0, 0],
  vignette: 0.25, grain: 0.018, ca: 0.0006, sharp: 1, visor: 0, fov: 68, near: 0.05, far: 4000, fog: null, shafts: null, over: null,
};

export const QUALITY = {
  low: { maxpx: 1600000, scale: 0.7, msaa: 0, ao: 6, shadow: 1024, shafts: 12 },
  medium: { maxpx: 2800000, scale: 0.85, msaa: 2, ao: 8, shadow: 2048, shafts: 20 },
  high: { maxpx: 3700000, scale: 1, msaa: 4, ao: 12, shadow: 2048, shafts: 28 },
  ultra: { maxpx: 8300000, scale: 1.25, msaa: 4, ao: 16, shadow: 4096, shafts: 40 },
};

export class Engine {
  constructor(canvas, qualityName = 'high') {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', depth: false, stencil: false });
    const r = this.renderer;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.info.autoReset = false;
    r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace;
    r.setPixelRatio(1);
    this.camera = new THREE.PerspectiveCamera(68, 1, 0.05, 4000);
    this.look = { ...DEFAULT_LOOK }; this.scene = null; this.sun = null;
    this.shakeAmt = 0; this.shakeOff = new THREE.Vector3(); this.dynScale = 1; this.probeId = 0;
    this.fsScene = new THREE.Scene(); this.fsCam = new THREE.Camera();
    const tri = new THREE.BufferGeometry();
    tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    this.fsMesh = new THREE.Mesh(tri); this.fsMesh.frustumCulled = false; this.fsScene.add(this.fsMesh);
    // hand / helmet lamp
    this.lamp = new THREE.SpotLight(0xfff0dd, 0, 28, 0.5, 0.65, 1.6); this.lamp.position.set(0.12, -0.08, 0.05); this.lamp.target.position.set(0, -0.12, -3);
    this.camera.add(this.lamp, this.lamp.target); this.lampOn = false;
    this.pmrem = new THREE.PMREMGenerator(r);
    this.setQuality(qualityName); this._mats();
  }

  setQuality(name) {
    this.qualityName = name; this.q = QUALITY[name] || QUALITY.high;
    if (this.W) this.resize(this.cssW, this.cssH, this.dpr);
  }

  resize(w, h, dpr = 1) {
    this.cssW = w; this.cssH = h; this.dpr = dpr;
    const px = Math.min(Math.min(dpr, 1.5) * this.q.scale, Math.sqrt(this.q.maxpx / (w * h))) * this.dynScale; // a pixel budget, so a large sharp screen starts at a size the card can fill
    const W = Math.max(2, Math.round(w * px)), H = Math.max(2, Math.round(h * px));
    if (W === this.W && H === this.H && this._q === this.q) return;
    this.W = W; this.H = H; this._q = this.q;
    this.renderer.setSize(W, H, false);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    for (const k in this.rt || {}) [].concat(this.rt[k]).forEach((t) => t.dispose());
    const half = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    const main = new THREE.WebGLRenderTarget(W, H, { ...half, depthBuffer: true, samples: this.q.msaa });
    main.depthTexture = new THREE.DepthTexture(W, H, THREE.UnsignedIntType);
    const hw = W >> 1, hh = H >> 1, u8 = { ...half, type: THREE.UnsignedByteType };
    const bloom = [], up = [];
    let bw = hw, bh = hh;
    for (let i = 0; i < 6 && bh > 6; i++) { bloom.push(new THREE.WebGLRenderTarget(bw, bh, half)); up.push(new THREE.WebGLRenderTarget(bw, bh, half)); bw >>= 1; bh >>= 1; }
    this.rt = { main, ao: new THREE.WebGLRenderTarget(hw, hh, u8), ao2: new THREE.WebGLRenderTarget(hw, hh, u8), sh: new THREE.WebGLRenderTarget(hw, hh, half), sh2: new THREE.WebGLRenderTarget(hw, hh, half),
      bloom, up, ldr: new THREE.WebGLRenderTarget(W, H, u8), lum: new THREE.WebGLRenderTarget(32, 32, half),
      exp: [0, 1].map(() => new THREE.WebGLRenderTarget(1, 1, { ...half, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })) };
    this.resetExposure = true;
  }

  _mats() {
    const M = (fs, u) => { const m = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: COMMON + "\n" + fs, uniforms: { uProjInv: { value: new THREE.Matrix4() }, uRes: { value: new THREE.Vector2() }, uSeed: { value: 0 }, ...u }, depthTest: false, depthWrite: false }); m.onBeforeCompile = () => {}; return m; };
    const v = (x = null) => ({ value: x });
    this.m = {
      ao: M(`uniform sampler2D tD; uniform float uR, uN, uFar; uniform mat4 uP;
        void main(){ vec3 p = viewPos(tD, vUv); if (-p.z > uFar) { gl_FragColor = vec4(1.); return; }
          vec2 px = 1. / uRes;
          vec3 l = p - viewPos(tD, vUv - vec2(px.x,0.)), r = viewPos(tD, vUv + vec2(px.x,0.)) - p, d = p - viewPos(tD, vUv - vec2(0.,px.y)), u = viewPos(tD, vUv + vec2(0.,px.y)) - p;
          vec3 dx = abs(l.z) < abs(r.z) ? l : r, dy = abs(d.z) < abs(u.z) ? d : u; vec3 n = normalize(cross(dx, dy));
          float bias = .08 + min(-p.z * .012, .5); float rs = clamp(uR * uP[1][1] * .5 / -p.z, 0.004, 0.22), occ = 0., a = ign(gl_FragCoord.xy) * 6.2831; float asp = uRes.y / uRes.x;
          for (float i = 0.; i < 16.; i++) { if (i >= uN) break;
            float t = (i + .5) / uN, rr = rs * t * (0.35 + .65 * t), th = a + i * 2.39996;
            vec3 s = viewPos(tD, vUv + vec2(cos(th) * asp, sin(th)) * rr) - p; float dd = dot(s, s);
            occ += max(0., dot(n, s) / sqrt(dd + 1e-5) - bias) * smoothstep(1., 0., dd / (uR * uR * 1.6)); }
          gl_FragColor = vec4(mix(pow(clamp(1. - 2.1 * occ / uN, 0., 1.), 1.35), 1., smoothstep(uFar * .35, uFar, -p.z)), clamp(-p.z / 255., 0., 1.), 0., 1.); }`,
        { tD: v(), uR: v(0.6), uN: v(12), uFar: v(70), uP: v(new THREE.Matrix4()) }),
      blur: M(`uniform sampler2D tA, tD; uniform vec2 uDir;
        void main(){ float z0 = viewPos(tD, vUv).z; vec4 s = texture2D(tA, vUv); vec4 sum = s * .3; float w = .3;
          for (int i = -3; i <= 3; i++) { if (i == 0) continue; vec2 uv = vUv + uDir * float(i) * 1.3; float z = viewPos(tD, uv).z;
            float k = .2 * exp(-abs(z - z0) * 6. / (0.2 + abs(z0) * .05)); sum += texture2D(tA, uv) * k; w += k; }
          gl_FragColor = sum / w; }`, { tA: v(), tD: v(), uDir: v(new THREE.Vector2()) }),
      shafts: M(`#include <packing>
        uniform sampler2D tD, tS; uniform mat4 uCamW, uSM; uniform vec3 uCam, uSunDir, uCol; uniform float uN, uMax, uDens, uH, uBase, uAn;
        void main(){ vec3 vp = viewPos(tD, vUv); vec3 wp = (uCamW * vec4(vp, 1.)).xyz; vec3 d = wp - uCam; float L = min(length(d), uMax); d = normalize(d);
          float st = L / uN, t = st * fract(ign(gl_FragCoord.xy) + uSeed), acc = 0.; float c = dot(d, uSunDir);
          float ph = (1. - uAn * uAn) / pow(1. + uAn * uAn - 2. * uAn * c, 1.5) * .0796;
          for (float i = 0.; i < 48.; i++) { if (i >= uN) break; vec3 p = uCam + d * t; vec4 s = uSM * vec4(p, 1.); s.xyz /= s.w;
            float lit = 1.; if (all(greaterThan(s.xyz, vec3(0.))) && all(lessThan(s.xyz, vec3(1.)))) lit = step(s.z - .002, unpackRGBAToDepth(texture2D(tS, s.xy)));
            acc += lit * uDens * exp(-max(p.y - uBase, 0.) / uH) * exp(-t * uDens * .5) * st; t += st; }
          gl_FragColor = vec4(uCol * acc * ph, 1.); }`,
        { tD: v(), tS: v(), uCamW: v(), uSM: v(), uCam: v(new THREE.Vector3()), uSunDir: v(new THREE.Vector3()), uCol: v(new THREE.Vector3()), uN: v(24), uMax: v(60), uDens: v(0.02), uH: v(30), uBase: v(0), uAn: v(0.7) }),
      down: M(`uniform sampler2D tA; uniform vec2 uT; uniform float uFirst, uTh;
        vec3 s(vec2 o){ vec3 c = max(texture2D(tA, vUv + o * uT).rgb, 0.); if (!(c.r + c.g + c.b < 1e6)) c = vec3(0.);
          if (uFirst > .5) { float l = max(c.r, max(c.g, c.b)); c *= max(l - uTh, 0.) / max(l, 1e-4); c /= 1. + max(c.r, max(c.g, c.b)) * .02; } return c; }
        void main(){ vec3 a = s(vec2(-1.)) + s(vec2(1.,-1.)) + s(vec2(-1.,1.)) + s(vec2(1.)); vec3 b = s(vec2(-2.)) + s(vec2(2.,-2.)) + s(vec2(-2.,2.)) + s(vec2(2.)) ; vec3 e = s(vec2(0.,-2.)) + s(vec2(-2.,0.)) + s(vec2(2.,0.)) + s(vec2(0.,2.));
          gl_FragColor = vec4(a * .125 + b * .03125 + e * .0625 + s(vec2(0.)) * .125, 1.); }`, { tA: v(), uT: v(new THREE.Vector2()), uFirst: v(0), uTh: v(1) }),
      up: M(`uniform sampler2D tA, tB; uniform vec2 uT; uniform float uMix;
        void main(){ vec3 c = texture2D(tA, vUv).rgb * 4.; for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) { if (x == 0 && y == 0) continue; c += texture2D(tA, vUv + vec2(x, y) * uT).rgb * (x == 0 || y == 0 ? 2. : 1.); }
          gl_FragColor = vec4(mix(texture2D(tB, vUv).rgb, c / 16., uMix), 1.); }`, { tA: v(), tB: v(), uT: v(new THREE.Vector2()), uMix: v(0.6) }),
      lum: M(`uniform sampler2D tA; void main(){ float s = 0.; for (int i = 0; i < 4; i++) { vec3 c = texture2D(tA, vUv + (vec2(i & 1, i >> 1) - .5) / 40.).rgb; s += log2(clamp(dot(c, vec3(.2126,.7152,.0722)), 1e-4, 200.)); }
          vec2 q = vUv - .5; gl_FragColor = vec4(s * .25, exp(-dot(q, q) * 5.), 0., 1.); }`, { tA: v() }),
      adapt: M(`uniform sampler2D tL, tP; uniform vec2 uEV; uniform float uK;
        void main(){ float s = 0., w = 0.; for (int x = 0; x < 8; x++) for (int y = 0; y < 8; y++) { vec2 c = texture2D(tL, (vec2(x, y) + .5) / 8.).xy; s += c.x * c.y; w += c.y; }
          float ev = clamp(-(s / w) - 2.6, uEV.x, uEV.y); float p = texture2D(tP, vec2(.5)).x; gl_FragColor = vec4(mix(p, ev, uK), 0., 0., 1.); }`, { tL: v(), tP: v(), uEV: v(new THREE.Vector2()), uK: v(1) }),
      final: M(`uniform sampler2D tC, tAO, tSh, tB, tE; uniform float uAuto, uExp, uBloom, uAO, uCon, uSat, uVig, uGrain, uCA, uVisor, uT; uniform vec3 uTint, uLift; uniform float uFade; uniform vec3 uFadeC;
        // AgX (Troy Sobotka), polynomial fit by Benjamin Wrensch
        vec3 agx(vec3 v){ const mat3 a = mat3(0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104);
          v = a * v; v = clamp(log2(max(v, 1e-10)), -12.47393, 4.026069); v = (v + 12.47393) / 16.5; vec3 x2 = v * v, x4 = x2 * x2;
          return 15.5 * x4 * x2 - 40.14 * x4 * v + 31.96 * x4 - 6.868 * x2 * v + .4298 * x2 + .1191 * v - .00232; }
        vec3 agxE(vec3 v){ const mat3 b = mat3(1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417, -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116); return b * v; }
        float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
        void main(){ vec2 q = vUv - .5; float asp = uRes.x / uRes.y; vec2 qa = vec2(q.x * asp, q.y); float r2 = dot(q, q); vec2 uv = vUv;
          float rim = 0.; if (uVisor > 0.) { float e = length(qa * vec2(.74, 1.02)); rim = smoothstep(.55, .86, e) * uVisor; uv -= q * rim * .07; }
          vec2 o = q * r2 * uCA * 4. * (1. + rim * 3.);
          vec3 c = vec3(texture2D(tC, uv + o).r, texture2D(tC, uv).g, texture2D(tC, uv - o).b); c = max(c, 0.);
          float ao = mix(1., texture2D(tAO, uv).x, uAO); float l = dot(c, vec3(.2126,.7152,.0722));
          float E = uAuto > .5 ? exp2(texture2D(tE, vec2(.5)).x) * uExp : uExp;
          ao = mix(ao, 1., smoothstep(.6, 4., l * E) * .7); c *= ao;
          c += texture2D(tSh, uv).rgb; c = mix(c, texture2D(tB, uv).rgb, uBloom); c *= E * uTint;
          if (uVisor > 0.) { float sm = n2(qa * vec2(60., 9.) + 3.) * n2(qa * 8.); vec3 gl = texture2D(tB, vec2(1. - uv.x, uv.y) * .6 + .2).rgb * E;
            c += gl * (.012 + .10 * rim) * uVisor + gl * sm * .02 * uVisor; float fog = smoothstep(.30, .62, -q.y + .06 * n2(qa * 14.)) * (.5 + .5 * sin(uT * 1.5)) * .10 * uVisor; c = mix(c, gl * .5 + .02, fog); c *= 1. - rim * .82; }
          c *= 1. - uVig * smoothstep(.12, .62, r2 * 1.35);
          c = agx(c); c = mix(c, c * c * (3. - 2. * c), .22); c += uLift; c = (c - .5) * uCon + .5; float g = dot(c, vec3(.2126,.7152,.0722)); c = g + (c - g) * uSat * 1.12; c = agxE(c);
          c = clamp(c, 0., 1.); float gn = hash(gl_FragCoord.xy + uSeed * 911.) + hash(gl_FragCoord.xy * 1.7 - uSeed * 377.) - 1.; c += gn * uGrain * (1. - .6 * g) ; c = mix(c, uFadeC, uFade);
          gl_FragColor = vec4(clamp(c, 0., 1.), dot(c, vec3(.299,.587,.114))); }`,
        { tC: v(), tAO: v(), tSh: v(), tB: v(), tE: v(), uAuto: v(0), uExp: v(1), uBloom: v(.1), uAO: v(1), uCon: v(1), uSat: v(1), uVig: v(.2), uGrain: v(.03), uCA: v(0), uVisor: v(0), uT: v(0), uTint: v(new THREE.Vector3(1, 1, 1)), uLift: v(new THREE.Vector3()), uFade: v(0), uFadeC: v(new THREE.Vector3()) }),
      fxaa: M(`uniform sampler2D tA; uniform float uSharp; vec4 T(vec2 o){ return texture2D(tA, vUv + o / uRes); }
        void main(){ vec4 m = T(vec2(0.)); float nw = T(vec2(-1.,-1.)).a, ne = T(vec2(1.,-1.)).a, sw = T(vec2(-1.,1.)).a, se = T(vec2(1.)).a, lo = min(m.a, min(min(nw,ne),min(sw,se))), hi = max(m.a, max(max(nw,ne),max(sw,se)));
          vec4 n = T(vec2(0.,1.)), s = T(vec2(0.,-1.)), e = T(vec2(1.,0.)), w = T(vec2(-1.,0.)); vec3 c = m.rgb;
          if (hi - lo > max(.06, hi * .14)) { vec2 d = vec2(-((nw+ne)-(sw+se)), (nw+sw)-(ne+se)); float k = max((nw+ne+sw+se) * .03125, .0078); d = clamp(d / (min(abs(d.x), abs(d.y)) + k), -6., 6.);
            vec3 a = .5 * (T(d * (1./3.-.5)).rgb + T(d * (2./3.-.5)).rgb); vec3 b = a * .5 + .25 * (T(d * -.5).rgb + T(d * .5).rgb); float lb = dot(b, vec3(.299,.587,.114)); c = (lb < lo || lb > hi) ? a : b; }
          else c += clamp((m.rgb * 4. - n.rgb - s.rgb - e.rgb - w.rgb) * .10, -.05, .05) * uSharp;
          gl_FragColor = vec4(c, 1.); }`, { tA: v(), uSharp: v(1) }),
    };
    const one = new Uint8Array([255, 255, 255, 255]), zero = new Uint8Array([0, 0, 0, 255]);
    this.white = new THREE.DataTexture(one, 1, 1); this.white.needsUpdate = true; this.black = new THREE.DataTexture(zero, 1, 1); this.black.needsUpdate = true;
  }

  setScene(scene, look, sun = null) {
    if (this.scene) this.scene.remove(this.camera);
    this.scene = scene; scene.add(this.camera); this.look = { ...DEFAULT_LOOK, ...look }; this.sun = sun;
    if (this.look.fog && !scene.fog) scene.fog = new THREE.FogExp2(0xffffff, 0.0001);
    this.resetExposure = true;
  }

  shake(a) { this.shakeAmt = Math.max(this.shakeAmt, a); }

  async captureProbe(scene, { pos, min = null, max = null, size = 256, near = 0.05, far = 2000, hide = [] }) {
    const rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: false });
    const cam = new THREE.CubeCamera(near, far, rt); cam.position.set(...pos); cam.updateMatrixWorld(true);
    const vis = hide.map((o) => o.visible); hide.forEach((o) => { o.visible = false; });
    const lp = this.lamp.intensity; this.lamp.intensity = 0;
    if (scene.fog && this.look.fog) setFogLook(this.look.fog, this.sun ? this._sunDir() : null);
    cam.update(this.renderer, scene); hide.forEach((o, i) => { o.visible = vis[i]; }); this.lamp.intensity = lp;
    const p = this.pmrem.fromCubemap(rt.texture); rt.dispose();
    const box = min ? { min: new THREE.Vector3(...min), max: new THREE.Vector3(...max), pos: new THREE.Vector3(...pos) } : null;
    return { id: ++this.probeId, texture: p.texture, box, dispose: () => p.dispose() };
  }

  _sunDir() { return new THREE.Vector3().subVectors(this.sun.getWorldPosition(new THREE.Vector3()), this.sun.target.getWorldPosition(new THREE.Vector3())).normalize(); }

  // Fullscreen shaders for effects that live outside this file (smoke volumes). Same uniforms and helpers as the built-in passes: vUv, viewPos(depth, uv), ign(), hash(), uRes, uSeed.
  passMaterial(fs, uniforms = {}, opts = {}) { const m = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: COMMON + '\n' + fs, uniforms: { uProjInv: { value: new THREE.Matrix4() }, uRes: { value: new THREE.Vector2() }, uSeed: { value: 0 }, ...uniforms }, depthTest: false, depthWrite: false, ...opts }); m.onBeforeCompile = () => {}; return m; }
  pass(material, target) { this._pass(material, target); }
  // A drawing surface that follows the picture size: engine.surface('smoke', 0.5). Freed with the others on resize; ask for it every frame.
  surface(name, scale = 1, opts = {}) { const w = Math.max(2, Math.ceil(this.W * scale)), h = Math.max(2, Math.ceil(this.H * scale)); this.extra ??= {}; let t = this.extra[name]; if (t && t.width === w && t.height === h) return t; t?.dispose(); t = this.extra[name] = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...opts }); t.fresh = true; return t; }
  dropSurfaces() { for (const k in this.extra || {}) this.extra[k].dispose(); this.extra = {}; }

  _pass(m, target) {
    m.uniforms.uRes.value.set(target ? target.width : this.W, target ? target.height : this.H); m.uniforms.uSeed.value = this.seed;
    m.uniforms.uProjInv.value.copy(this.camera.projectionMatrixInverse);
    this.fsMesh.material = m; this.renderer.setRenderTarget(target); this.renderer.render(this.fsScene, this.fsCam);
  }

  // compile the shaders of a new place behind the loading screen, not on the first look around
  async warm() { this.renderer.setRenderTarget(this.rt.main); try { await Promise.race([this.renderer.compileAsync(this.scene, this.camera), new Promise((r) => setTimeout(r, 20000))]); } catch (e) { console.warn('warm-up: ' + e.message); } this.renderer.setRenderTarget(null); }

  render(dt, t) {
    const { renderer: r, camera: cam, look: L, m, rt } = this;
    if (!this.scene || !rt) return;
    r.info.reset(); this.seed = (t * 7.13) % 1; G.uTime.value = t;
    if (cam.fov !== L.fov || cam.near !== L.near || cam.far !== L.far) { cam.fov = L.fov; cam.near = L.near; cam.far = L.far; cam.updateProjectionMatrix(); }
    this.lamp.intensity = this.lampOn ? (L.lamp ?? 60) : 0;
    const sunDir = this.sun ? this._sunDir() : null; setFogLook(L.fog, sunDir);
    // camera shake, applied only while drawing
    const q0 = cam.quaternion.clone();
    if (this.shakeAmt > 1e-4) {
      const s = this.shakeAmt * (L.shake ?? 1), f = (a, b) => Math.sin(t * a + b) * 0.5 + Math.sin(t * a * 1.73 + b * 2.1) * 0.3 + Math.sin(t * a * 3.1 + b) * 0.2;
      cam.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(f(41, 1) * s * 0.02, f(37, 4) * s * 0.02, f(29, 2) * s * 0.025)));
      this.shakeAmt *= Math.exp(-dt * 5);
    }
    this.scene.updateMatrixWorld(); cam.updateMatrixWorld(true); L.before?.(cam); // whatever must know the exact line of sight, jolts included
    r.setRenderTarget(rt.main); r.render(this.scene, cam);
    const D = rt.main.depthTexture;
    if (L.ao > 0) {
      const a = m.ao.uniforms; a.tD.value = D; a.uR.value = L.aoRadius; a.uN.value = this.q.ao; a.uP.value.copy(cam.projectionMatrix); this._pass(m.ao, rt.ao);
      this._blur(rt.ao, rt.ao2, D);
    }
    // look.over: an effect that needs the finished picture and its depth. It gets the surfaces, draws where it likes and returns the surface that replaces the picture (contact shadows are then its job).
    const src = (L.over && L.over(this, { color: rt.main, depth: D, ao: L.ao > 0 ? rt.ao.texture : this.white, dt, t })) || rt.main;
    let sh = this.black;
    if (L.shafts && this.sun && this.sun.shadow.map) {
      const s = m.shafts.uniforms, S = L.shafts; s.tD.value = D; s.tS.value = this.sun.shadow.map.texture; s.uCamW.value = cam.matrixWorld; s.uSM.value = this.sun.shadow.matrix;
      s.uCam.value.setFromMatrixPosition(cam.matrixWorld); s.uSunDir.value.copy(sunDir); const c = this.sun.color, k = this.sun.intensity * (S.strength ?? 1); s.uCol.value.set(c.r * k, c.g * k, c.b * k);
      s.uN.value = Math.ceil(this.q.shafts * (S.share ?? 1)); /* share: a scene with short shafts needs fewer steps */ s.uMax.value = S.maxDist ?? 60; s.uDens.value = S.density ?? 0.02; s.uH.value = S.height ?? 40; s.uBase.value = S.base ?? 0; s.uAn.value = S.g ?? 0.7;
      this._pass(m.shafts, rt.sh); this._blur(rt.sh, rt.sh2, D); sh = rt.sh.texture;
    }
    const n = rt.bloom.length;
    for (let i = 0; i < n; i++) { const u = m.down.uniforms, from = i ? rt.bloom[i - 1] : src; u.tA.value = from.texture; u.uT.value.set(1 / from.width, 1 / from.height); u.uFirst.value = i ? 0 : 1; u.uTh.value = 0; this._pass(m.down, rt.bloom[i]); }
    let prev = rt.bloom[n - 1];
    for (let i = n - 2; i >= 0; i--) { const u = m.up.uniforms; u.tA.value = prev.texture; u.tB.value = rt.bloom[i].texture; u.uT.value.set(1 / prev.width, 1 / prev.height); u.uMix.value = 0.62; this._pass(m.up, rt.up[i]); prev = rt.up[i]; }
    if (L.auto) {
      m.lum.uniforms.tA.value = rt.bloom[Math.min(2, n - 1)].texture; this._pass(m.lum, rt.lum);
      const u = m.adapt.uniforms; u.tL.value = rt.lum.texture; u.tP.value = rt.exp[0].texture; u.uEV.value.set(...L.auto); u.uK.value = this.resetExposure ? 1 : 1 - Math.exp(-dt * 1.6); this._pass(m.adapt, rt.exp[1]); rt.exp.reverse(); this.resetExposure = false;
    }
    const f = m.final.uniforms; f.tC.value = src.texture; f.tAO.value = L.ao > 0 && src === rt.main ? rt.ao.texture : this.white; f.tSh.value = sh; f.tB.value = prev.texture; f.tE.value = rt.exp[0].texture;
    f.uAuto.value = L.auto ? 1 : 0; f.uExp.value = L.exposure; f.uBloom.value = L.bloom; f.uAO.value = L.ao; f.uCon.value = L.contrast; f.uSat.value = L.saturation; f.uVig.value = L.vignette; f.uGrain.value = L.grain; f.uCA.value = L.ca; f.uVisor.value = L.visor; f.uT.value = t;
    f.uTint.value.set(...L.tint); f.uLift.value.set(...L.lift);
    this._pass(m.final, rt.ldr); m.fxaa.uniforms.tA.value = rt.ldr.texture; m.fxaa.uniforms.uSharp.value = L.sharp; this._pass(m.fxaa, null);
    cam.quaternion.copy(q0);
  }

  _blur(a, b, D) {
    const u = this.m.blur.uniforms; u.tD.value = D;
    u.tA.value = a.texture; u.uDir.value.set(1 / a.width, 0); this._pass(this.m.blur, b);
    u.tA.value = b.texture; u.uDir.value.set(0, 1 / a.height); this._pass(this.m.blur, a);
  }

  setFade(a, color = [0, 0, 0]) { this.m.final.uniforms.uFade.value = a; this.m.final.uniforms.uFadeC.value.set(...color); }
}
