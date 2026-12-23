// Turns the lobes into a real 3D field, once per picture. Each cell knows the nearest lobe (its number), the distance to it, its size and its tone.
// The marching shader reads distances from here, and close to a surface asks the lobes themselves, so creases stay sharp whatever the size of a cell.
// WebGL2 cannot draw into all layers of a 3D texture at once, so the field lives in a flat atlas of horizontal slices, and the depth test picks the nearest lobe.
import * as THREE from 'three';
const PAD = 4; // how far outside a lobe the fine field knows its distance
// the biggest bumps of a lobe, in lobe radii: they make it a cluster and not a ball. The field and the lobes must agree on them.
// They stand out further than they cut in: a lobe that was eaten away left the small ones round it hanging in the air.
export const BIG = 0.42, BIGF = (c) => `bulge(dot(textureLod(tN, ${c} * .40 + .17, 0.).ra - vec2(.58, .5), vec2(.62, .75)))`;
export const BULGE = `float bulge(float x){ return x * mix(.42, 1., smoothstep(-.12, .12, x)); }`;
// A lobe near its end does not shrink to a ball: it sinks, tears and becomes see-through. thin: 0 whole, 1 gone. Packed with tone and kind: tone + 2 * exhaust + 4 * floor(31 * thin)
export const SINK = 0.42;
// the noise is read (mostly) on the lobe's own sphere, so bumps stand on it like florets instead of cutting it into holes
export const ONTO = `float onto(float l){ return mix(1., 1. / max(l, .3), .85); }`;
// very big lobes carry more bumps, not bigger ones, or they look like wax: the size the bumps go by
export const BUMP = `float bump(float r){ return r < 9. ? r : 9. + (r - 9.) * .30; }`;
export const ROT = `vec3 rot(vec4 q, vec3 v){ vec3 t = 2. * cross(q.xyz, v); return v + q.w * t + cross(q.xyz, t); }`;

export class Volume {
  // n: cells x, y, z; cell: metres; tiles: slices per atlas row; coarse: cell of a second, rough field for long steps
  constructor({ n, cell, tiles, coarse = 0, reach = 24, max = 150000 }) {
    this.n = n; this.cell = this.cell0 = cell; this.uN = new THREE.Vector4(...n, cell); this.tiles = tiles; this.rows = Math.ceil(n[1] / tiles); this.o = new THREE.Vector3(); this.coarse = coarse; this.max = max; this.reach = reach;
    const W = n[0] * tiles, H = n[2] * this.rows, O = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.out = new THREE.WebGLRenderTarget(W, H, { ...O, depthBuffer: true, count: 2 }); Object.assign(this.out.textures[1], { format: THREE.RedFormat, type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    const mk = (cs, tl, rw, cn, wide, max) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2).setUsage(THREE.DynamicDrawUsage); g.setAttribute('iL', a); g.instanceCount = 0;
      const u = { tL: { value: null }, tN: { value: null }, uO: { value: this.o }, uN: { value: new THREE.Vector4(...cn, cs) }, uTiles: { value: new THREE.Vector2(tl, rw) } };
      const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, depthTest: !wide, depthWrite: !wide, depthFunc: THREE.LessDepth, side: THREE.DoubleSide, ...(wide ? { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.MinEquation } : { blending: THREE.NoBlending }),
        vertexShader: `in vec2 iL; uniform sampler2D tL; uniform vec3 uO; uniform vec4 uN; uniform vec2 uTiles; out vec3 vR; flat out vec4 vA, vQ, vS; flat out float vI;
          void main(){ int l = int(iL.x); float j = iL.y; vI = iL.x; vA = texelFetch(tL, ivec2(0, l), 0); vQ = texelFetch(tL, ivec2(1, l), 0); vS = texelFetch(tL, ivec2(2, l), 0);
            vec3 g = (vA.xyz - uO) / uN.w; float dy = (j + .5 - g.y), R = (vA.w * ${wide ? '1. + ' + reach.toFixed(1) : (1 + BIG).toFixed(2) + ' + ' + PAD.toFixed(1)}) / uN.w; float h = sqrt(max(R * R - dy * dy, 0.)); vec2 c = clamp(g.xz + position.xy * (h + 1.), vec2(0.), uN.xz);
            vR = (vec3(c.x, j + .5, c.y) - g) * uN.w; vec2 a = (vec2(mod(j, uTiles.x), floor(j / uTiles.x)) * uN.xz + c) / (uN.xz * uTiles); gl_Position = vec4(a * 2. - 1., 0., 1.); }`,
        fragmentShader: `precision highp float; precision highp sampler3D; in vec3 vR; flat in vec4 vA, vQ, vS; flat in float vI; uniform sampler3D tN; layout(location=0) out vec4 o0; ${wide ? '' : 'layout(location=1) out vec4 o1;'} ${ROT} ${ONTO} ${BULGE} ${BUMP}
          void main(){ float d = length(vR) - vA.w;
          float E = bump(vA.w); ${wide ? 'if (d > 14.) d -= E * .4; else {' : `if (d > ${PAD.toFixed(1)} + E * .5) discard; {`} vec3 c = rot(vec4(-vQ.xyz, vQ.w), vR) * onto(length(vR) / vA.w) / E * .5 + vS.xyz; d -= E * ${BIGF('c')} - vA.w * floor(vS.w * .25) / 31. * ${SINK.toFixed(2)}; } // both fields carry the big bumps: a long step taken on bare balls would end deep inside a bulging one
          ${wide ? `o0 = vec4(min(d, ${reach.toFixed(1)}));` : `if (d > ${PAD.toFixed(1)}) discard; gl_FragDepth = clamp((d + 24.) / 32., 0., 1.); o0 = vec4(d, 0., vA.w, mod(vS.w, 2.)); o1 = vec4(vI + 1., 0., 0., 1.);`} }` });
      const s = new THREE.Mesh(g, m); s.frustumCulled = false; const sc = new THREE.Scene(); sc.add(s); return { sc, g, a, u, m, cs, cn, max }; };
    this.fine = mk(cell, tiles, this.rows, n, false, max);
    if (coarse) { const cn = n.map((v) => Math.ceil(v * cell / coarse)); this.cn = cn; this.uC = new THREE.Vector4(...cn, coarse); this.ct = 6; this.cr = Math.ceil(cn[1] / 6); this.far = mk(coarse, 6, this.cr, cn, true, 24000); this.crt = new THREE.WebGLRenderTarget(cn[0] * 6, cn[2] * this.cr, { ...O, format: THREE.RedFormat, depthBuffer: false }); }
  }
  // same number of cells, another place and size: close cameras get a smaller, finer field
  frame(x, y, z, cell) { this.o.set(x, y, z); const k = cell / this.cell0; this.fine.cs = cell; this.fine.u.uN.value.w = cell; this.uN.w = cell; if (this.coarse) { this.far.cs = this.coarse * k; this.far.u.uN.value.w = this.coarse * k; this.uC.w = this.coarse * k; } }
  // what the marching shaders need; k names the volume
  uniforms(k, lobes) { const v = (value) => ({ value }); return { ['t' + k]: v(this.out.textures[0]), ['t' + k + 'I']: v(this.out.textures[1]), ['t' + k + 'L']: v(lobes.tex), ['u' + k + 'O']: v(this.o), ['u' + k + 'N']: v(this.uN), ['u' + k + 'T']: v(new THREE.Vector2(this.tiles, this.rows)), ['u' + k + 'On']: v(0),
    ...(this.coarse ? { ['t' + k + 'C']: v(this.crt.texture), ['u' + k + 'C']: v(this.uC), ['u' + k + 'CT']: v(new THREE.Vector2(this.ct, this.cr)) } : {}) }; }
  list(F, lobes, pad, k) { const L = lobes.live, A = F.a.array, cs = F.cs; let n = 0; for (let i = 0; i < lobes.count; i++) { const y = (L[i * 4 + 1] - this.o.y) / cs, r = (L[i * 4 + 3] * k + pad) / cs, x = (L[i * 4] - this.o.x) / cs, z = (L[i * 4 + 2] - this.o.z) / cs; if (x + r < 0 || z + r < 0 || x - r > F.cn[0] || z - r > F.cn[2]) continue; const a = Math.max(0, Math.floor(y - r + 0.5)), b = Math.min(F.cn[1] - 1, Math.floor(y + r)); for (let j = a; j <= b && n < F.max; j++) { A[n * 2] = i; A[n * 2 + 1] = j; n++; } }
    F.a.clearUpdateRanges(); F.a.addUpdateRange(0, Math.max(n * 2, 2)); F.a.needsUpdate = true; F.g.instanceCount = n; F.u.tL.value = lobes.tex; F.n = n; }
  build(engine, lobes, noise, T = 0) { const r = engine.renderer, col = this._c ??= new THREE.Color(), ca = r.getClearAlpha(), ac = r.autoClear; r.getClearColor(col); r.autoClear = false; const cc = r.state.buffers.color;
    this.list(this.fine, lobes, PAD, 1 + BIG / 2); this.fine.u.tN.value = noise; r.setRenderTarget(this.out); cc.setClear(PAD, 0, 5, 0.5, false); r.clear(true, true, false); r.render(this.fine.sc, engine.fsCam);
    // the coarse field only says how far a step may go, with metres to spare: every second picture is enough, unless the clock has jumped or the box has grown
    if (this.coarse && !((this.odd = !this.odd) && Math.abs(T - this.farT) < 0.03 && this.farC === this.uC.w)) { this.farT = T; this.farC = this.uC.w; this.list(this.far, lobes, this.reach, 1); this.far.u.tN.value = noise; r.setRenderTarget(this.crt); const q = this.reach; cc.setClear(q, q, q, q, false); r.clear(true, false, false); r.render(this.far.sc, engine.fsCam); }
    r.autoClear = ac; r.setClearColor(col, ca); }
  dispose() { this.out.dispose(); this.crt?.dispose(); for (const f of [this.fine, this.far]) if (f) { f.g.dispose(); f.m.dispose(); } }
}

// GLSL to read a volume named k.  kD(p) = [distance, -, lobe size, tone]   kN(p, ...) adds the lobes round p to a candidate list
const at = (f, t, n, tl, last) => `{ vec3 n = ${n}.xyz; float y = clamp(g.y - .5, 0., n.y - 1.001), j = floor(y); vec2 q = clamp(g.xz, vec2(.5), n.xz - .5), s = 1. / (n.xz * ${tl}); vec2 a = vec2(mod(j, ${tl}.x), floor(j / ${tl}.x)), b = vec2(mod(j + 1., ${tl}.x), floor((j + 1.) / ${tl}.x)); return mix(textureLod(${t}, (a * n.xz + q) * s, 0.), textureLod(${t}, (b * n.xz + q) * s, 0.), y - j)${last}; }`;
export const volGLSL = (k, coarse) => `
uniform sampler2D t${k}, t${k}L, t${k}I; uniform vec3 u${k}O; uniform vec4 u${k}N; uniform vec2 u${k}T; uniform float u${k}On;
vec4 ${k}at(vec3 g) ${at('', 't' + k, `u${k}N`, `u${k}T`, '')}
float ${k}box(vec3 g){ vec3 n = u${k}N.xyz, d = max(max(-g, g - n), 0.); return max(d.x, max(d.y, d.z)) * u${k}N.w; }
${coarse ? `uniform sampler2D t${k}C; uniform vec4 u${k}C; uniform vec2 u${k}CT;
float ${k}far(vec3 g) ${at('', `t${k}C`, `u${k}C`, `u${k}CT`, '.x')}` : ''}
vec4 ${k}D(vec3 p){ vec3 g = (p - u${k}O) / u${k}N.w; float b = ${k}box(g); if (b > 0.) return vec4(b + 3., 0., 5., .5); ${coarse ? `float c = ${k}far((p - u${k}O) / u${k}C.w); if (c > 14.) return vec4(c - 6., 0., 5., .5);` : ''} return ${k}at(g); }
int ${k}id(vec3 c){ vec3 n = u${k}N.xyz; c = clamp(c, vec3(0.), n - 1.); vec2 a = vec2(mod(c.y, u${k}T.x), floor(c.y / u${k}T.x)); return int(texelFetch(t${k}I, ivec2(a * n.xz + c.xz + .5), 0).x + .5) - 1; }
ivec2 ${k}two(vec3 p){ vec3 g = (p - u${k}O) / u${k}N.w, c = floor(g), f = g - c - .5, a = abs(f); vec3 o = a.x > a.y && a.x > a.z ? vec3(sign(f.x), 0., 0.) : a.y > a.z ? vec3(0., sign(f.y), 0.) : vec3(0., 0., sign(f.z)); return ivec2(${k}id(c), ${k}id(c + o)); }
ivec4 ${k}rest(vec3 p){ vec3 g = (p - u${k}O) / u${k}N.w, c = floor(g), s = sign(g - c - .5 + 1e-5); return ivec4(${k}id(c + vec3(s.xy, 0.)), ${k}id(c + vec3(s.x, 0., s.z)), ${k}id(c + vec3(0., s.yz)), ${k}id(c + s)); }
ivec4 ${k}near(vec3 p){ vec3 g = (p - u${k}O) / u${k}N.w, c = floor(g), s = sign(g - c - .5 + 1e-5); return ivec4(${k}id(c), ${k}id(c + vec3(s.x, 0., 0.)), ${k}id(c + vec3(0., s.y, 0.)), ${k}id(c + vec3(0., 0., s.z))); }`;
