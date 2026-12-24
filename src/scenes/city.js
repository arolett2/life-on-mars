// Novy Rassvet: the city in the lava tube. Built by tools/bl/city.py, lit in Cycles; this file adds rooms behind the windows, water, steam,
// the shaft of daylight, the freight tram, people and sound.
import * as THREE from 'three';
import { loadSet } from '../core/set.js';
import { calm } from './calm.js';
import { clear, dress } from './city_props.js';
import { heapRock, breakUp } from './city_rock.js';
import { vaultMesh, vaultMaterial, skyGlass } from './city_vault.js';
import { road } from './city_road.js';
import { contactMap, useContact } from '../lib/contact.js';
import { applyProbe, basePatch, cloneMaterial } from '../core/shading.js';
import { createCityFinds } from './city_finds.js';
import { createTown } from './city_people.js';
import { ICE_NEED } from '../lib/story/matters.js';
import { createPrint } from './city_print.js';
import { createRound } from './city_round.js';
import { fence, firmGround } from './edges.js';
import { clearEntrance, liftLinings, sills, soffit } from './city_doors.js';
import { peep } from './interiors_dress.js';
import { createTram } from './city_tram.js';
import { sweeper } from './city_sweep.js';
import { wear, carry } from '../lib/people/wardrobe.js';

const V = (x, y, z) => new THREE.Vector3(x, z, -y);            // Blender metres -> three
const NOISE = `
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { return vn(p) * .55 + vn(p * 2.1 + 7.) * .28 + vn(p * 4.3 + 3.) * .17; }`;

// ---- windows: every pane shows a furnished room traced in the shader (walls, lamp, cupboard, picture, curtains, sill plants)
function makeWindows(list) {
  const geo = new THREE.PlaneGeometry(1, 1), n = list.length, A = new Float32Array(n * 4), B = new Float32Array(n), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const mat = new THREE.MeshStandardMaterial({ color: 0x050607, roughness: 0.06, metalness: 0, emissive: 0xffffff });
  mat.onBeforeCompile = function (s, r) {
    basePatch.call(this, s, r);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 aW; attribute float aS; varying vec4 vW; varying float vS; varying vec3 vP, vD;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
      vW = aW; vS = aS; { mat4 M = modelMatrix * instanceMatrix; vec3 X = normalize(M[0].xyz), Y = normalize(M[1].xyz), Z = normalize(M[2].xyz); vec3 d = (M * vec4(position, 1.)).xyz - cameraPosition; vP = vec3(position.xy * aW.xy, 0.); vD = vec3(dot(d, X), dot(d, Y), dot(d, Z)); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vW; varying float vS; varying vec3 vP, vD; uniform float uTimeW; ${NOISE}
      vec3 pick(float k, vec3 a, vec3 b, vec3 c, vec3 d) { return k < .25 ? a : k < .5 ? b : k < .75 ? c : d; }
      vec2 w0(vec3 p) { return p.xy; }
      vec3 room() {
        vec2 hs = vW.xy * .5; float kind = vW.z, lit = vW.w, s1 = fract(vS * 17.31), s2 = fract(vS * 91.7), s3 = fract(vS * 311.1), s4 = fract(vS * 733.7); vec3 d = normalize(vD);
        vec3 bulb = pick(s2, vec3(1., .66, .34), vec3(1., .74, .44), vec3(1., .60, .28), vec3(.98, .82, .60));
        if (kind > 1.5 && kind < 2.5) { float L = .55 + .45 * vn(vP.xy * vec2(.4, .7) + vS * 30.); return vec3(1., .62, .30) * L * lit * .55; }
        float D = kind > .5 && kind < 1.5 ? 4.6 : 2.6 + s1 * 1.4; vec3 lo = vec3(-hs.x - .5 - s1, -hs.y - .85, -D), hi = vec3(hs.x + .4 + s3, hs.y + .42, 0.);
        if (kind > .5 && kind < 1.5) { lo.x = -8.; hi.x = 8.; }
        vec3 t = max((lo - vP) / d, (hi - vP) / d); float tm = min(t.x, min(t.y, t.z)); vec3 p = vP + d * tm;
        vec3 wall = pick(s3, vec3(.62, .52, .36), vec3(.42, .50, .42), vec3(.60, .44, .36), vec3(.55, .56, .50)), c;
        vec3 lamp = vec3((s4 - .5) * hs.x, hi.y - .42, -D * .5);
        if (tm == t.y) c = d.y > 0. ? vec3(.72, .70, .64) : vec3(.24, .15, .09);
        else {
          vec2 w = tm == t.z ? p.xy : vec2(p.z, p.y); float stripe = .92 + .08 * step(.5, fract(w.x * 4.)); c = wall * stripe * (.94 + .1 * vn(w * 3.));
          if (kind < .5 || kind > 2.5) {
            float cx = (s4 - .5) * hs.x * 1.4, h = lo.y + 1.0 + s2 * .95; vec2 q = w - vec2(cx, 0.);
            if (abs(q.x) < .55 + s1 * .4 && w.y < h) { c = vec3(.20, .115, .06) * (.8 + .3 * vn(w * vec2(3., 30.))); if (w.y > h - .55 && s3 > .4) c = mix(c, vec3(.45, .2, .12) + .35 * h21(vec2(floor(w.x * 22.), 1.)) - .12, step(.12, fract((w.y - lo.y) * 3.2))); }
            vec2 f = w - vec2(cx + (s2 > .5 ? .9 : -.9), lo.y + 1.75); if (abs(f.x) < .26 && abs(f.y) < .34) c = abs(f.x) > .22 || abs(f.y) > .30 ? vec3(.12, .07, .04) : mix(vec3(.55, .35, .2), vec3(.2, .32, .36), smoothstep(-.2, .2, f.y + .1 * sin(f.x * 14.)));
          } else c = mix(c, vec3(.3), step(.94, fract(w.x * .45)) * .7);
        }
        vec3 L = lamp - p, col0 = vec3(0.); float E;
        if (kind > .5 && kind < 1.5) { E = .85; if (tm == t.y && d.y > 0. && abs(fract(p.z * .55) - .5) < .13 && fract(p.x * .5) < .82) return vec3(1., .93, .78) * lit * 2.6; bulb = mix(bulb, vec3(1., .88, .68), .7); }
        else E = 1.5 / (.45 + dot(L, L));
        if (kind > 2.5) { // nobody home: the street lights the front of the room, a door stands ajar at the back
          float front = 1. / (1. + 1.1 * p.z * p.z); vec3 sky = mix(vec3(.30, .34, .42), vec3(.55, .38, .22), s2); col0 = c * sky * front * .16; vec2 dq = p.xy - vec2((s3 - .5) * hs.x * 1.3, lo.y + 1.0);
          if (tm == t.z && s1 > .45) { if (abs(dq.x) < .30 && dq.y < 1.0) col0 += vec3(1., .62, .32) * .10 * (.6 + .4 * vn(w0(p) * 5.)); }
          col0 += c * vec3(1., .62, .32) * step(.45, s1) * .035 * exp(-abs(dq.x) * .9); }
        vec3 col = kind > 2.5 ? col0 : c * bulb * E;
        if (kind < .5 && s3 < .13) col = c * (vec3(.30, .52, 1.) * (.55 + .3 * vn(vec2(uTimeW * 2.3, vS * 90.))) + bulb * .12) * E;
        if (kind < .5) { vec3 o = vP - lamp; float b = dot(o, d), dd = dot(o, o) - b * b; if (b < 0. && dd < .034 && tm > -b) col = bulb * (2.6 - dd * 40.); col += bulb * .02 / (dd + .06) * step(b, 0.); }
        // someone at home
        if (kind < .5 && s2 > .80) { vec2 q = (vP + d * (-1.1 / d.z)).xy; q.x -= (s3 - .5) * hs.x + .12 * sin(uTimeW * .13 + vS * 40.); q.y -= -hs.y * .2; float man = min(length(q - vec2(0., .28)) - .10, max(abs(q.x) - .21 + .12 * smoothstep(-.0, .2, q.y), q.y - .17)); col = mix(vec3(.035, .025, .02), col, smoothstep(0., .02, man)); }
        // curtains just behind the pane
        vec2 q = (vP + d * (-.14 / d.z)).xy; float open = hs.x * (fract(vS * 57.) < .26 ? .06 + fract(vS * 57.) * .5 : .30 + .75 * fract(vS * 57.)); if (kind > .5 && kind < 1.5) open = 99.;
        float fold = .72 + .28 * sin(q.x * 46. + 2.5 * sin(q.x * 9. + vS * 20.)); vec3 cc = pick(fract(vS * 131.), vec3(.62, .30, .18), vec3(.66, .54, .30), vec3(.36, .44, .36), vec3(.70, .62, .50));
        vec3 back = bulb * (.55 + .35 * smoothstep(-hs.y, hs.y, q.y)) * (kind > 2.5 ? .13 : 1.);
        if (s1 > .35) { float net = .42 + .22 * sin(q.x * 60. + sin(q.x * 13.) * 2.); col = mix(col, back * vec3(.8, .78, .70) * .55, net * step(kind, .5)); }
        col = mix(col, cc * back * fold * .85, step(open, abs(q.x)));
        // pots on the sill: single leaves with a vein, dark against the room and glowing where the lamp shines through; every other one is a jar or a row of books
        if (kind < .5 && s4 > .45) { vec2 z = q - vec2((fract(vS * 77.) - .5) * hs.x * 1.2, -hs.y); float sz = .75 + .5 * fract(vS * 419.), sp = fract(vS * 613.);
          if (abs(z.x) < .34 && z.y < .62) { float pot = max(abs(z.x) - .055 * sz - z.y * .16, z.y - .13 * sz); vec3 pc = pick(fract(vS * 211.), vec3(.22, .085, .045), vec3(.30, .27, .22), vec3(.07, .10, .12), vec3(.25, .13, .07)); if (pot < 0.) col = pc * (.25 + .5 * smoothstep(.06, -.05, z.x)) * (z.y > .105 * sz ? 1.25 : 1.) + bulb * .015;
            for (int i = 0; i < 11; i++) { float k = float(i), h = h21(vec2(k, floor(vS * 997.))), a = (k - 5.) * (sp > .5 ? .30 : .17) + (h - .5) * .35, L1 = (sp > .5 ? .17 : .30) * sz * (.65 + .6 * h), W = sp > .5 ? .036 * sz : .013 * sz; vec2 o = z - vec2((h - .5) * .05, .12 * sz + (sp > .5 ? .10 * h * sz : 0.)), dr = vec2(sin(a), cos(a)), l = vec2(dot(o, dr), dot(o, vec2(dr.y, -dr.x))); l.y += l.x * l.x * sign(a) * (sp > .5 ? .9 : 1.5); float u = l.x / L1; if (u < 0. || u > 1.) continue; float w = W * pow(max(sin(3.1416 * pow(u, .75)), 0.), .8); if (abs(l.y) < w) { float vein = 1. - smoothstep(.0, .0022, abs(l.y)); col = mix(vec3(.018, .034, .010), vec3(.060, .085, .018), h) * (.6 + .9 * step(0., l.y * (h - .5))) + back * vec3(.10, .15, .02) * (.25 + .75 * h) + vein * .02; } } } }
        
        return col * (kind > 2.5 ? 1. : lit * .62);
      }
`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = room();');
    s.uniforms.uTimeW = timeU;
  };
  mat.customProgramCacheKey = () => 'city-window';
  const me = new THREE.InstancedMesh(geo, mat, n); list.forEach((w, i) => { q.setFromAxisAngle(up, w[3]); m.compose(V(w[0], w[1], w[2]), q, new THREE.Vector3(w[4], w[5], 1)); me.setMatrixAt(i, m); A.set([w[4], w[5], w[6], w[7]], i * 4); B[i] = w[8]; });
  geo.setAttribute('aW', new THREE.InstancedBufferAttribute(A, 4)); geo.setAttribute('aS', new THREE.InstancedBufferAttribute(B, 1)); me.frustumCulled = false; me.name = 'windows'; return me;
}
const timeU = { value: 0 }, jetU = { value: 1 }; // jetU: 0 the fountain coughs, 1 there is water in it again

function makeWater([x, y, z, r0, r1]) {
  const g = new THREE.RingGeometry(r0 - 0.6, r1 + 0.02, 96, 6); g.rotateX(-Math.PI / 2); const m = new THREE.MeshStandardMaterial({ color: 0x060d0d, roughness: 0.045, metalness: 0, transparent: true, opacity: 0.80 });
  m.onBeforeCompile = function (s, r) { basePatch.call(this, s, r); s.uniforms.uTimeW = timeU; s.uniforms.uJetW = jetU;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <project_vertex>', '#include <project_vertex>\nvWp = (modelMatrix * vec4(position, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWp; uniform float uTimeW, uJetW; ${NOISE}
      float wv(vec2 p) { float t = uTimeW, a = atan(p.y, p.x), l = length(p); float k = 0.; float s = floor(a / .5236 + .5) * .5236; vec2 j = vec2(cos(s), sin(s)) * 5.6; float d = length(p - j); k += sin(d * 24. - t * 8.) * exp(-d * 1.3) * .012 + sin(d * 41. - t * 11. + s) * exp(-d * 2.4) * .006; k += vn(p * 1.7 + t * .55) * .030 + vn(p * 4.3 - t * .9) * .014 + vn(p * 11. + t * 1.7) * .005 * exp(-abs(l - 5.6)); return k; }
      float churn(vec2 p) { float a = atan(p.y, p.x), s = floor(a / .5236 + .5) * .5236; float d = length(p - vec2(cos(s), sin(s)) * 5.12); return exp(-d * d * 5.5); }`)
      .replace('#include <normal_fragment_maps>', `{ vec2 p = vWp.xz - vec2(${x.toFixed(2)}, ${(-y).toFixed(2)}); float e = .02, h = wv(p); vec3 nw = normalize(vec3(h - wv(p + vec2(e, 0.)), e, h - wv(p + vec2(0., e)))); normal = normalize((viewMatrix * vec4(nw, 0.)).xyz); float ch = churn(p) * (.10 + .90 * uJetW); float fo = smoothstep(.42, .80, vn(p * 9. + vec2(uTimeW * .7, -uTimeW)) * .55 + vn(p * 23. - uTimeW * 1.6) * .45) * ch; diffuseColor = mix(diffuseColor, vec4(.62, .64, .62, 1.), fo * .55); roughnessFactor = mix(roughnessFactor, .5, fo); }`); };
  m.customProgramCacheKey = () => 'city-water'; const o = new THREE.Mesh(g, m); o.position.copy(V(x, y, z)); o.renderOrder = 1; return o;
}

// camera-facing soft sprites: steam, fountain spray, dust in the beam
function makePuffs(items, pool) { // {p, kind 0 steam 1 jet 2 mote, seed, dir}
  const n = items.length, g = new THREE.InstancedBufferGeometry(), b = new THREE.PlaneGeometry(1, 1); g.index = b.index; g.setAttribute('position', b.attributes.position); g.setAttribute('uv', b.attributes.uv); const P = new Float32Array(n * 4), K = new Float32Array(n * 4);
  items.forEach((o, i) => { P.set([o.p.x, o.p.y, o.p.z, o.seed], i * 4); K.set([o.kind, o.s || 1, o.a || 0, 0], i * 4); }); g.setAttribute('aP', new THREE.InstancedBufferAttribute(P, 4)); g.setAttribute('aK', new THREE.InstancedBufferAttribute(K, 4)); g.instanceCount = n;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: timeU, uJet: jetU, uPool: { value: pool } }, vertexShader: `attribute vec4 aP, aK; varying vec2 vUv; varying vec4 vC; varying float vSd; uniform float uT, uJet; uniform vec3 uPool;
    // forward scatter: drops between the eye and a lamp glow, the rest stay grey; the brass sun lamps sit in the middle and under the rim
    vec3 LIT(vec3 p) { vec3 v = normalize(p - cameraPosition), L = normalize(uPool + vec3(0., 1.6, 0.) - p); float f = pow(max(dot(v, L), 0.), 3.), low = exp(-max(p.y - uPool.y, 0.) * 1.6); return vec3(.34, .36, .37) + vec3(1., .72, .46) * (f * .75 + low * .42); }
    void main() { vUv = uv; vSd = aP.w; vec3 p = aP.xyz; float s, a, r = 0.; vec3 c = vec3(1.), st = vec3(0.); float uG = mix(.5, 1., uJet);
      if (aK.x < .5) { float l = fract(uT * .11 + aP.w); p += vec3(.35 * l * sin(aP.w * 40. + uT * .3), l * 2.8, .3 * l * cos(aP.w * 31.)); s = .35 + l * 1.5; a = .06 * smoothstep(0., .12, l) * (1. - l) * (1. - l); c = vec3(.55, .40, .27); r = aP.w * 6.28 + uT * .15; }
      else if (aK.x < 1.5) { float v0 = mix(.85 + .25 * sin(uT * 1.7 + aK.z * 5.), 2.75, uJet), rt = uT * .8 / mix(.45, 1.45, uJet) + aP.w, l = fract(rt), t = l * v0 / 1.9; vec2 o = vec2(cos(aK.z), sin(aK.z)); vec3 R = fract(sin(aP.w * vec3(9131.7, 7717.3, 5303.9)) * 43758.5) - .5, Q = R * abs(R) * 4.; float v = v0 + (.16 * R.z + .05 * sin(floor(rt) * 2.4 + aK.z)) * uJet; p.y += v * t - 1.85 * t * t; float br = smoothstep(.10, .70, l); p.xz -= o * t * (.42 + .10 * Q.z); p.xz += Q.xy * (.016 + .030 * t + .15 * br * t); s = mix(.017, .0055 + .010 * fract(aP.w * 911.) * fract(aP.w * 911.), br); a = mix(.30, .50, br) * smoothstep(-.02, .03, p.y - aP.y) * uG; c = LIT(p); st = vec3(-o.x * .42, v - 3.7 * t, -o.y * .42) * mix(.030, .013, br); }
      else if (aK.x > 2.5) { float l = fract(uT * .30 + aP.w); vec2 o = vec2(cos(aK.z), sin(aK.z)); p.xz -= o * (.15 + .55 * l) + vec2(sin(aP.w * 50.), cos(aP.w * 70.)) * .16; p.y += (aK.y > 1.5 ? .05 : .55) * (1. - l * .3) + .15 * sin(aP.w * 30.); s = .20 + .42 * l; a = .115 * sin(l * 3.1416) * uJet; c = LIT(p); r = aP.w * 6.28; }
      else { p += .35 * vec3(sin(uT * .11 + aP.w * 50.), sin(uT * .07 + aP.w * 80.), cos(uT * .09 + aP.w * 30.)); s = .012 * aK.y; a = .55; c = vec3(1.7, 1.35, 1.0); }
      vC = vec4(c, a); vec4 mv = viewMatrix * vec4(p, 1.); vec2 q = position.xy; q = vec2(q.x * cos(r) - q.y * sin(r), q.x * sin(r) + q.y * cos(r));
      if (aK.x > .5 && aK.x < 1.5) { vec2 d = (viewMatrix * vec4(st, 0.)).xy; float L = length(d); d = L > 1e-4 ? d / L : vec2(0., 1.); float px = -mv.z * .0011; a *= min(1., s / px); s = max(s, px); mv.xy += d * q.y * (s + L * 2.) + vec2(d.y, -d.x) * q.x * s; } else mv.xy += q * s; gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `varying vec2 vUv; varying vec4 vC; varying float vSd; uniform float uT; ${NOISE} void main() { vec2 q = vUv * 2. - 1.; float d = max(0., 1. - dot(q, q)); float k = vSd < -1. ? 1. : vC.a > .14 ? 1. : smoothstep(.25, .8, fbm(vUv * 2.6 + vSd * 40. - vec2(0., uT * .1))) * 1.8; gl_FragColor = vec4(vC.rgb, d * d * vC.a * k); }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 5; return o;
}

// ---- dust drifting in the beam: sheets across the shaft, each hidden by whatever stands before it, so it never becomes one white cone
function makeBeam(data, dir) {
  const n = 22, g = new THREE.InstancedBufferGeometry(), b = new THREE.PlaneGeometry(1, 1, 1, 1); g.index = b.index; g.setAttribute('position', b.attributes.position); g.setAttribute('aI', new THREE.InstancedBufferAttribute(Float32Array.from({ length: n }, (_, i) => (i + 0.5) / n), 1)); g.instanceCount = n;
  const top = V(...data.hole), H = data.hole[2] + 1, m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uT: timeU, uTop: { value: top }, uDir: { value: dir.clone() }, uH: { value: H }, uR: { value: 4.0 } },
    vertexShader: `attribute float aI; uniform vec3 uTop, uDir; uniform float uH, uR; varying vec3 vP; varying float vI;
      void main() { vec3 ax = normalize(uDir), mid = uTop - uDir * uH * .5, w = normalize(cross(ax, cameraPosition - mid)), d = normalize(cross(w, ax)); vI = aI; vP = uTop - uDir * uH * (.44 - position.y * 1.12) + (w * position.x * 2.1 + d * (aI * 2. - 1.)) * uR; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`,
    fragmentShader: `uniform vec3 uTop, uDir; uniform float uT, uR, uH; varying vec3 vP; varying float vI; ${NOISE}
      float n3(vec3 p) { float z = floor(p.z), f = fract(p.z); f = f * f * (3. - 2. * f); return mix(vn(p.xy + z * 17.3), vn(p.xy + (z + 1.) * 17.3), f); }
      void main() { float h = uTop.y - vP.y; vec3 c = uTop - uDir * h; float r = length((vP - c).xz) / uR; float edge = 1. - smoothstep(.86, 1.0, r);
        vec3 p = vP * vec3(.34, .10, .34) + vec3(uT * .04, uT * .03, uT * .016); float d = n3(p) * .7 + n3(p * 2.7 + 5.) * .3;
        float k = edge * (.62 + .55 * d) * smoothstep(-.2, .9, h) * (.16 + 1.05 * exp(-h * .075)) * smoothstep(1., 12., distance(vP, cameraPosition));
        gl_FragColor = vec4(vec3(1., .80, .60) * k * .0125, 1.); }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 4; o.name = 'beam'; return o;
}
// ---- draw-call savings: everything unlit by the lightmap is merged by finish, the paint or glow colour moves into the vertices
function mergeByFinish(list, ctx, own) {
  const groups = new Map(), v = new THREE.Vector3(), N = new THREE.Matrix3(), out = [];
  for (const o of list) {
    const [head, opt = ''] = o.material.name.split('~'), [slot, tint = 'FFFFFF'] = head.split('@'), glow = slot === 'emissive', key = glow ? 'glow' : slot + '@FFFFFF' + (opt ? '~' + (slot === 'metal_painted' ? opt.replace(/^wear=\.7$/, 'wear=.6') : opt) : '');
    const c = new THREE.Color('#' + tint); if (glow) c.multiplyScalar(+(/e=([\d.]+)/.exec(opt)?.[1] || 8));
    if (!groups.has(key)) groups.set(key, []); groups.get(key).push({ o, c });
  }
  for (const [key, L] of groups) {
    let nv = 0, ni = 0; for (const { o } of L) { nv += o.geometry.attributes.position.count; ni += o.geometry.index.count; }
    const P = new Float32Array(nv * 3), M = new Float32Array(nv * 3), U = new Float32Array(nv * 2), C = new Float32Array(nv * 3), I = new Uint32Array(ni); let a = 0, b = 0;
    for (const { o, c } of L) {
      o.updateWorldMatrix(true, false); N.getNormalMatrix(o.matrixWorld); const { position: p, normal: n, uv, color } = o.geometry.attributes, ix = o.geometry.index;
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).toArray(P, (a + i) * 3); v.fromBufferAttribute(n, i).applyMatrix3(N).normalize().toArray(M, (a + i) * 3); if (uv) { U[(a + i) * 2] = uv.getX(i); U[(a + i) * 2 + 1] = uv.getY(i); } C.set(color ? [c.r * color.getX(i), c.g * color.getY(i), c.b * color.getZ(i)] : [c.r, c.g, c.b], (a + i) * 3); }
      for (let i = 0; i < ix.count; i++) I[b + i] = ix.getX(i) + a; a += p.count; b += ix.count; o.removeFromParent(); o.geometry.dispose();
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(M, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(new THREE.BufferAttribute(I, 1));
    let m; if (key === 'glow') m = new THREE.MeshBasicMaterial({ vertexColors: true }); else { m = cloneMaterial(ctx.mats.getMat(key)); m.vertexColors = true; } own.push(m);
    const r = new THREE.Mesh(g, m); r.name = 'merged_' + key; r.castShadow = key !== 'glow'; r.receiveShadow = true; out.push(r);
  }
  return out;
}

// ---- what can be seen from here: walls of the street blocks as rectangles in plan (Blender x, y)
const BLOCKS = [[-34, -6.05, .2, 45.3], [6.05, 34, .2, 45.3], [-30, -4.7, -1.6, .2], [4.7, 30, -1.6, .2], [-13.6, 13.6, 95.1, 122], [22.1, 38, 45, 95], [-36, -22.1, 45, 95]];
const within = (b, x, y) => x > b[0] && x < b[1] && y > b[2] && y < b[3];
function clearLine(x0, y0, x1, y1) {
  for (const b of BLOCKS) { if (within(b, x0, y0) || within(b, x1, y1)) continue; let t0 = 0, t1 = 1; const dx = x1 - x0, dy = y1 - y0; let hit = true;
    for (let i = 0; i < 2; i++) { const p = i ? y0 : x0, d = i ? dy : dx, lo = b[i * 2], hi = b[i * 2 + 1]; if (Math.abs(d) < 1e-6) { if (p < lo || p > hi) hit = false; continue; } let a = (lo - p) / d, c = (hi - p) / d; if (a > c) [a, c] = [c, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, c); if (t0 > t1) hit = false; }
    if (hit) return false; }
  return true;
}
// openings of the four rooms: a, b = ends in plan, n = outward normal, z = bottom and top, min = smallest apparent width (radians) worth drawing a room for
const OPENINGS = { bar: [{ a: [-5.95, 27.4], b: [-5.95, 28.6], n: [1, 0] }, { a: [-5.95, 23.1], b: [-5.95, 26.1], n: [1, 0], min: 0.075, z: [0.9, 2.5] }], shop: [{ a: [5.95, 10], b: [5.95, 14], n: [-1, 0], z: [0, 3.6] }],
  flat: [{ a: [-21.95, 55.9], b: [-21.95, 59.1], n: [1, 0], z: [6.4, 8.6] }, { a: [-21.95, 59.4], b: [-21.95, 60.6], n: [1, 0] }], arch: [{ a: [-1.2, 94.95], b: [1.2, 94.95], n: [0, -1], z: [0, 3.4] }] };
const WORTH = { bar: 0.030, shop: 0.034, flat: 0.075, arch: 0.045 };
const FAR_GLOW = { bar: [0.16, 0.085, 0.04], shop: [0.17, 0.15, 0.11], flat: [0.20, 0.12, 0.06], arch: [0.14, 0.10, 0.06] };
// a dim lit card stands behind an opening while its room is not drawn, so a distant doorway is never a black hole
function makeCards() {
  const out = {}; for (const id in OPENINGS) { const P = []; for (const { a, b, n, z = [0, 2.2] } of OPENINGS[id]) { const q = (p, h) => [p[0] - n[0] * 0.36, h, -(p[1] - n[1] * 0.36)], A = q(a, z[0]), B = q(b, z[0]), C = q(b, z[1]), D = q(a, z[1]); P.push(...A, ...B, ...C, ...A, ...C, ...D); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(...FAR_GLOW[id]), side: THREE.DoubleSide })); m.visible = false; m.name = 'card_' + id; out[id] = m; }
  return out;
}
function roomSeen(id, x, y) {
  for (const o of OPENINGS[id]) { const mx = (o.a[0] + o.b[0]) / 2, my = (o.a[1] + o.b[1]) / 2, dx = x - mx, dy = y - my, d = Math.hypot(dx, dy), f = dx * o.n[0] + dy * o.n[1], W = Math.hypot(o.a[0] - o.b[0], o.a[1] - o.b[1]);
    if (f <= .3) { if (f > -1.6 && Math.abs(dx * o.n[1] - dy * o.n[0]) < W / 2 + .5) return true; if (f <= 0) continue; } // in the doorway itself: past the face of the house and not yet in the room
    const w = W * f / (d * d + 0.01); if (d > 3 && w < (o.min || WORTH[id])) continue;
    if (d < 3 || clearLine(x, y, mx, my) || clearLine(x, y, ...o.a) || clearLine(x, y, ...o.b)) return true; }
  return false;
}

const FLOOR = /^(concrete|terrazzo|asphalt|marble|tile|linoleum)/;
export default {
  id: 'city',
  async load(ctx, progress = () => {}) {
    const { engine, player, interact } = ctx, scene = new THREE.Scene(), url = (f) => ctx.assetURL('sets/' + f), tl = new THREE.TextureLoader();
    progress(0.05, 'Novy Rassvet');
    const tex = (f, srgb) => tl.loadAsync(url(f)).then((t) => { t.flipY = false; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; });
    const [set, data, signs, mc, mn, mo, goods] = await Promise.all([loadSet(url('city.glb'), ctx), fetch(url('city.json')).then((r) => r.json()), tex('city_signs.webp', true), tex('city_mural_c.webp', true), tex('city_mural_n.webp'), tex('city_mural_orm.webp'), tex('city_goods.webp', true)]);
    progress(0.6); scene.add(set.root); scene.background = new THREE.Color(0x08080a); clear(set.root, data); clearEntrance(set.root);
    // --- materials made here: printed signs, mural
    let shade = null, steps = null; const rock = new Map(), groups = { shops: [], street: [], plaza: [], tube: [], hall: [], x: [] }, neon = [], tramParts = [], own = [], loose = [], live = [], vault = [];
    set.root.traverse((o) => { if (!o.isMesh || !o.visible) return; let nm = ''; for (let u = o; u && u !== set.root; u = u.parent) nm += '|' + (u.userData.name || u.name); const slot = o.material.name; for (const k in groups) if (nm.includes('NC_' + k)) groups[k].push(o); if (nm.includes('NC_tube') && /^basalt/.test(slot)) { vault.push(o); groups.tube = groups.tube.filter((q) => q !== o); return; } if (nm.includes('NC_plaza') && /^basalt/.test(slot)) { o.updateWorldMatrix(true, false); const c = V(data.pool[0], data.pool[1], 0), b = new THREE.Box3().setFromObject(o); if (b.min.distanceTo(c) < 9 && b.max.distanceTo(c) < 9) { const g = breakUp(o.geometry, o.matrixWorld, { mid: c }); o.geometry.dispose(); o.geometry = g; if (!rock.has(o.material)) rock.set(o.material, heapRock(o.material, c)); o.material = rock.get(o.material); console.info('heap', g.index.count / 3); } } if (nm.includes('DYN_tram')) { if (!/^glass/.test(slot)) { tramParts.push(o); return; } tramParts.push(o); }
      else if (!o.geometry.attributes.uv1 && !/^(glass|paper~|emissive@FFFFFF~e=1.01|emissive@FF5A3A~e=11)/.test(slot)) { loose.push(o); return; }
      { const g = o.geometry; if (g.attributes.color_1) { g.setAttribute('color', g.attributes.color_1); g.deleteAttribute('color_1'); } }
      if (o.geometry.attributes.color && !o.material.vertexColors) { o.material.vertexColors = true; o.material.needsUpdate = true; }
      const like = (p) => { const m = new THREE.MeshStandardMaterial(p), s = o.material; m.lightMap = s.lightMap; m.lightMapIntensity = s.lightMapIntensity; m.defines = { ...m.defines, LM_SPEC_OCC: '', LM_FULL: '', LM_SPLIT: '' }; own.push(m); return m; };
      if (slot.startsWith('mosaic')) o.material = like({ map: mc, normalMap: mn, normalScale: new THREE.Vector2(0.8, 0.8), roughnessMap: mo, metalnessMap: mo, roughness: 1, metalness: 1 });
      else if (slot.startsWith('paper~rough=.62')) o.material = like({ map: goods, roughness: 0.62 });
      else if (slot.startsWith('paper~rough=.61')) o.material = like({ map: signs, roughness: 0.55, alphaTest: 0.5 });
      else if (slot.startsWith('emissive@FFFFFF~e=1.01')) { o.material = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffd9a0, emissiveMap: signs, emissiveIntensity: 0.9, roughness: 0.3, alphaTest: 0.5, map: signs }); o.castShadow = false; own.push(o.material); }
      if (nm.includes('NC_shade')) { shade = o; o.material = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide }); own.push(o.material); o.castShadow = true; return; }
      if (slot === 'emissive@FF5A3A~e=11') { o.material = o.material.clone(); own.push(o.material); neon.push(o.material); for (const k in groups) groups[k] = groups[k].filter((q) => q !== o); }
      if (/^glass/.test(slot)) o.castShadow = false;
      if (/^glass(@|$)/.test(slot)) { o.material = cloneMaterial(o.material); o.material.color.setScalar(0.01); own.push(o.material); }
      if (/^glass_frosted/.test(slot)) { o.material = cloneMaterial(o.material); o.material.color.multiplyScalar(0.3); own.push(o.material); o.receiveShadow = true; /* or the skylight beam shines on it through the rock */ } });
    { const g = vaultMesh(vault, data.hole), m = vaultMaterial(data.floods, Array.from({ length: 20 }, (_, i) => V(i % 2 ? 20.6 : 15.4, 118 + 9 * (i >> 1), 4.8))), o = new THREE.Mesh(g, m); o.name = 'vault'; o.castShadow = o.receiveShadow = true; own.push(m); vault.forEach((q) => { q.removeFromParent(); q.geometry.dispose(); }); scene.add(o); live.push({ dispose: () => g.dispose() });
      const w = new THREE.Mesh(new THREE.PlaneGeometry(12, 26), new THREE.MeshStandardMaterial({ color: 0x1c1a18, roughness: 1, envMapIntensity: 0, side: THREE.DoubleSide })); w.position.copy(V(33, 164, 12)); w.name = 'far-wall'; w.receiveShadow = true; own.push(w.material); scene.add(w); }   // between two far houses one saw an unlit back and the end of the rock
    set.colliders.length && player.setColliders(set.colliders); const merged = mergeByFinish(loose, ctx, own); merged.forEach((o) => { scene.add(o); if (o.name !== 'merged_glow') groups.x.push(o); }); calm(scene, { wet: 0.16, by: { asphalt: [0.9, 0.4, 0.8, 0.4, 0, 0.8], concrete_floor: [0.42, 0.45, 0.45, 0.12, 0, 0.45, 0], basalt: [0.45, 0.2, 0.5, 0.4, 0, 0.6] } });   // quiet surfaces, see calm.js
    for (const o of rails(scene, own)) { scene.add(o); if (o.name === 'rails') groups.street.push(o); }   // LOOK: worn steel in a dark joint, not a white line. In the group, so that it gets the street's reflections
    live.push(road(scene));   // LOOK: tracks, patches and gutters in the asphalt
    // goods behind the glass: one half for the street, one for the square, each drawn only from where its windows can be read
    const goodsNear = { street: [], plaza: [] };
    for (const o of [...groups.shops]) { const g = o.geometry, p = g.attributes.position, ix = g.index, A = [], B = [], w = new THREE.Vector3(); o.updateWorldMatrix(true, false); for (let i = 0; i < ix.count; i += 3) { w.fromBufferAttribute(p, ix.getX(i)).applyMatrix4(o.matrixWorld); (-w.z < 45.05 ? A : B).push(ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)); }
      const half = (L, k) => { const h = g.clone(); h.setIndex(L); if (L.length) { const c = new THREE.Box3(); for (const i of L) c.expandByPoint(w.fromBufferAttribute(p, i)); h.boundingBox = c; h.boundingSphere = c.getBoundingSphere(new THREE.Sphere()); } const q = k ? new THREE.Mesh(h, o.material) : o; q.geometry = h; if (k) { q.castShadow = o.castShadow; q.receiveShadow = o.receiveShadow; q.name = o.name + '_sq'; o.add(q); } return q; };
      goodsNear.plaza.push(half(B, 1)); goodsNear.street.push(half(A, 0)); g.dispose(); }
    const windows = makeWindows(data.windows); scene.add(windows); const water = makeWater(data.pool); scene.add(water); { const k = Math.min(1, (ctx.story.flag('ice.given') || 0) / ICE_NEED); jetU.value = k * k * (3 - 2 * k); water.position.y -= 0.30 * (1 - k); }
    // --- daylight through the hole in the roof: one static shadow map; the shaft itself is makeBeam (the post-pass shafts whited out the opening)
    const beamDir = new THREE.Vector3(data.sund[0], 1, -data.sund[1]), sun = new THREE.DirectionalLight(new THREE.Color(1, 0.82, 0.64), 19); sun.target.position.copy(V(-3, 100, 0)); sun.position.copy(sun.target.position).addScaledVector(beamDir.clone().normalize(), 160); sun.castShadow = true;
    const sc = sun.shadow.camera; sc.left = -130; sc.right = 130; sc.bottom = -150; sc.top = 150; sc.near = 1; sc.far = 330; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.05; sun.shadow.autoUpdate = false; sun.shadow.needsUpdate = true; scene.add(sun, sun.target);
    // --- lamps: the bake holds their diffuse light, a handful of real ones follow the camera for glints and for people
    const lamps = data.lamps.map((l) => ({ p: V(...l.p), i: l.i * 0.36, c: new THREE.Color('#' + l.c), d: l.d })).concat([{ p: V(...data.patch, 0.9), i: 10, c: new THREE.Color(1, 0.74, 0.52), d: 14 }]), pool = Array.from({ length: 7 }, () => { const l = new THREE.PointLight(0xffffff, 0, 16, 2); l.userData.lamp = null; scene.add(l); return l; });
    // --- moving things
    const tram = new THREE.Group(); tramParts.filter((o) => /^glass/.test(o.material.name)).forEach((o) => tram.attach(o)); mergeByFinish(tramParts.filter((o) => o.parent !== tram), ctx, own).forEach((o) => tram.add(o)); scene.add(tram);
    const tramBox = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.4, 5.3).translate(0, 1.3, 0), new THREE.MeshBasicMaterial()); tramBox.visible = true; tramBox.material.colorWrite = false; tramBox.material.depthWrite = false; tram.add(tramBox);
    const pf = []; let sd = 1; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    (data.inst.steam || []).forEach((v) => { for (let i = 0; i < 12; i++) pf.push({ p: V(v[0], v[1], v[2]), kind: 0, seed: (i + rnd() * 0.5) / 12 }); });
    (data.inst.jet || []).forEach((v) => { const p = V(v[0], v[1], v[2] + 0.02), c = V(data.pool[0], data.pool[1], 0), a = Math.atan2(p.z - c.z, p.x - c.x); for (let i = 0; i < 380; i++) pf.push({ p, kind: 1, seed: (i + rnd()) / 380, a }); for (let i = 0; i < 9; i++) pf.push({ p, kind: 3, seed: (i + rnd()) / 9, a, s: 1 + (i % 3 ? 1 : 0) }); });
    for (let i = 0; i < 700; i++) { const h = rnd() * 16 + 0.2, a = rnd() * 6.28, r = Math.sqrt(rnd()) * 3.6; pf.push({ p: V(...data.patch, 0).addScaledVector(beamDir, h).add(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r)), kind: 2, seed: rnd(), s: 0.5 + rnd() }); }
    const puffs = makePuffs(pf, V(...data.pool.slice(0, 3))); scene.add(puffs); const beam = makeBeam(data, beamDir), sky = skyGlass(data.hole, data.sund); scene.add(beam, sky);

    const look = { exposure: 1.0, auto: [-1.2, 2.6], bloom: 0.055, ao: 0.7, aoRadius: 0.35, contrast: 1.15, saturation: 0.94, sharp: 0.2, tint: [0.985, 1.0, 1.03], vignette: 0.28, grain: 0.02, fov: 68, near: 0.05, far: 420,
      fog: { density: 0.0065, height: 70, base: 0, color: [0.054, 0.053, 0.058], max: 0.96 }, shafts: null };
    // --- interiors, built by another module
    let interiors = null;
    try { const I = await import('./interiors.js'); if (I.loadInteriors) { interiors = await I.loadInteriors(ctx, scene); if (interiors?.colliders?.length) player.setColliders([...set.colliders, ...interiors.colliders]); } } catch (e) { console.warn('interiors not available: ' + e.message); }
    // where the houses stop the ground of the cavern begins: rock, dark and half built. Works fences, like the one beside the archive, instead of walls of air
    const works = fence([[[-21.93, -42.6], [-21.93, -47.3]], [[-21.93, -76.6], [-21.93, -78.6]], [[-21.93, -93.7], [-21.93, -104]], [[21.93, -56.6], [21.93, -58.95]], [[21.93, -89.3], [21.93, -104]], [[-13.9, -104], [-11.9, -104]], [[11.9, -104], [13.9, -104]]], { mat: ctx.mats.getMat('metal_painted@B8862C~wear=.6'), step: 1.9, post: [0.045, 1.08, 0.045], rails: [[1.05, 0.04], [0.68, 0.03], [0.32, 0.03]] }); scene.add(works.group);
    const finds = await createCityFinds(ctx, scene, set.colliders, tram); player.setColliders([...set.colliders, ...(interiors?.colliders || []), ...works.colliders, ...finds.colliders]); let safe = null;
    player.addDynamic(tramBox); progress(0.8);
    const props = await dress(ctx, scene, data); live.push(props); { const c = contactMap(engine, scene, { roots: [scene], y: 0, min: [-22, -95], max: [22, 6], res: 0.025, top: 1.4, cut: 0.25, low: 0.15, skip: (o) => { for (let u = o; u; u = u.parent) if (u === tram) return true; return o.isInstancedMesh; } }); useContact(scene, c, { own: true, only: (m) => FLOOR.test(m.name) && m.userData.calm }); live.push(c); }   // fine shade where things stand
    soffit(groups.street); if (interiors) { liftLinings(interiors.rooms); live.push(steps = await sills(ctx, scene, interiors.rooms)); }
    // --- reflection probes
    engine.look = { ...engine.look, fog: look.fog }; scene.fog = new THREE.FogExp2(0xffffff, 0.0001); const hideP = [tram, puffs, water, beam], cap = (pos, min, max, size = 256) => engine.captureProbe(scene, { pos: V(...pos).toArray(), min: [min[0], min[2], -max[1]], max: [max[0], max[2], -min[1]], size, hide: hideP });
    neon.forEach((m) => { m.emissiveIntensity = 1.5; }); const pS = await cap([0, 24, 2.0], [-6, 0, 0], [6, 47, 13]), pP = await cap([-9, 60.5, 2.0], [-22, 45, 0], [22, 95, 24]), pH = await cap([0, -6, 2.0], [-7, -12, 0], [7, 0, 6.6], 128), probes = [pS, pP, pH];
    finds.light(pS, pP); groups.street.forEach((o) => applyProbe(o, pS)); groups.shops.forEach((o) => applyProbe(o, { id: 's' + pS.id, texture: pS.texture, box: null }, 0.7)); groups.plaza.forEach((o) => applyProbe(o, pP)); groups.hall.forEach((o) => applyProbe(o, pH)); groups.tube.forEach((o) => applyProbe(o, pP, 0.8)); { const pX = { id: 'x' + pP.id, texture: pP.texture, box: null }; groups.x.forEach((o) => applyProbe(o, pX, 0.35)); } applyProbe(tram, pS); applyProbe(works.group, pP, 0.3); applyProbe(water, await cap([-5.6, 66, 1.2], [-22, 45, 0.27], [22, 95, 24]));
    props.light(pS, pP, pH);
    windows.material.envMap = pP.texture; windows.material.envMapIntensity = 0.8;

    if (shade) shade.visible = false; neon.forEach((m) => { m.emissiveIntensity = 11; });   // the static sun shadow is drawn by now
    // --- people
    const folk = [], items = [], brooms = []; const P = async (id, x, y, yaw, anim, o = {}) => { try { const p = await ctx.people.spawnPerson(ctx, id, { pos: V(x, y, 0).toArray(), yaw, anim, parent: scene, probe: y < 0 ? pH : y < 46 ? pS : pP, ...o }); if (p && p.root) { p.home = { anim, yaw, ...o }; if (o.wear !== undefined) wear(p, o.wear); folk.push(p); return p; } } catch (e) { console.warn('person ' + id, e.message); } return null; };
    const loopWalk = (p, pts, speed) => { if (p?.walkTo) { p.route = { pts: pts.map((q) => V(q[0], q[1], 0).toArray()), speed }; p.walkTo(p.route.pts, { loop: true, speed, round: true }); } };
    const pav = await P('pavlenko', 3.3, -3.4, Math.PI * 0.80, 'idle'); if (pav) { items.push(() => interact.add(pav.root, { label: 'Talk to Sergeant Pavlenko', range: 2.6, onUse: () => ctx.story.talk('pavlenko', pav) })); }
    const c = (i) => 'citizen_0' + (((i - 1) % 8) + 1);
    await Promise.all([
      P(c(1), -4.95, 10.4, 0, 'walk', { wear: 0 }).then((p) => loopWalk(p, [[-4.6, 10.4], [-4.6, 13.4], [-4.75, 19], [-4.55, 22.4], [-4.5, 29.6], [-4.45, 32.2], [-4.8, 34], [-4.8, 37.6], [-4.7, 34], [-4.45, 32.2], [-4.5, 29.6], [-4.55, 22.4], [-4.75, 19], [-4.6, 13.4], [-4.6, 10.4], [-4.95, 7.5], [-4.95, 3], [-4.95, 7.5]], 1.15)),
      P(c(2), 5.0, 33, Math.PI, 'walk', { wear: 0 }).then((p) => loopWalk(p, [[5.0, 33], [4.75, 30], [4.7, 26], [4.42, 24.4], [4.42, 22.9], [4.95, 21.6], [4.6, 19], [4.35, 15.4], [4.6, 19], [4.95, 21.6], [4.42, 22.9], [4.42, 24.4], [4.7, 26], [4.6, 30], [4.35, 38.5], [4.4, 42], [6.2, 47], [8.7, 55.5], [9.1, 63], [8.7, 55.5], [6.2, 47], [4.4, 42], [4.35, 38.5]], 1.05)),
      P(c(3), -3.0, 86, 0, 'walk').then((p) => loopWalk(p, [[-3, 86], [-10.5, 80], [-13.4, 68], [-10, 59], [0, 58.8], [10, 59], [11, 70], [10.5, 80], [3, 87]], 1.0)),
      P('crew_01', 14, 90, 0, 'walk').then((p) => loopWalk(p, [[14, 90], [14.8, 72], [12.9, 58.6], [8.9, 55.5], [5, 48], [8.9, 55.5], [12.9, 58.6], [14.8, 72]], 1.2)),
      P(c(4), -5.45, 26.55, 2.9, 'talk'), P(c(5), -5.25, 25.5, 0.12, 'listen'),
      P(c(6), 8.0, 87.3, 1.5, 'talk'), P(c(7), 6.9, 87.4, -1.6, 'listen'), P(c(8), 7.4, 86.4, Math.PI, 'listen'),
      P(c(2), -11.1, 55.98, 0, 'sit', { seat: 0.44, wear: 1 }), P(c(5), 11.0, 55.98, 0, 'sit', { seat: 0.44, wear: 1 }), P(c(1), 11.8, 55.98, 0, 'sit', { seat: 0.44, wear: 1 }),
      P(c(3), 20.5, 68.0, Math.PI, 'sit_table', { seat: 0.47, wear: 1 }), P(c(6), 20.5, 66.6, 0, 'sit_table', { seat: 0.47, wear: 1 }),
      P('crew_04', 5.35, 15.0, 0, 'idle', { wear: 0 }).then((p) => { if (p) brooms.push(sweeper(p, pS, 1.1)); }), P('crew_03', -5.2, -9.6, 0.4, 'clipboard'),
      P(c(7), -5.12, 12.3, -Math.PI / 2, 'sit', { seat: 0.44, wear: 1 }), P(c(8), 5.2, 40.2, -1.2, 'idle', { wear: 1 }), P('crew_01', -1.75, 15.6, -1.9, 'clipboard', { wear: 1 }), P(c(3), -7.4, 52.4, 2.2, 'talk', { wear: 2 }), P(c(6), -6.5, 52.9, -1.0, 'listen', { wear: 2 }),
    ]);
    const cleaner = await P('crew_04', -10.6, 84.5, 1.2, 'idle', { wear: 1 }); if (cleaner) brooms.push(sweeper(cleaner, pP, 0)); live.push(...brooms);

    const T = await createTram(ctx, scene, { tram, path: data.path, probe: pS, folk, player, V }); live.push(T); T.onBell((p) => play('tram_bell', { pos: p.toArray(), vol: 1.6 })); folk.forEach((p) => { p.stopFor = T.crossing; }); // on foot across the rails: look first

    const nadya = await P('crew_02', -2.2, 61.2, -0.35, 'clipboard'), town = createTown(ctx, { folk, pav, nadya, rooms: interiors?.rooms }); // who speaks first, and one line from everybody

    // --- interactions
    const shop = interiors?.rooms?.shop, round = createRound(ctx, shop?.group || scene, shop && ((m) => applyProbe(m, shop.probe))); // the times of Anton's round, on the back wall of the workshop
    const print = createPrint(ctx, scene, (m) => applyProbe(m, pS)); // the picture from the survey rover, beside the workshop door
    const spot = (x, y, z, size, label, fn) => { const m = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshBasicMaterial({ visible: false })); m.position.copy(V(x, y, z)); scene.add(m); items.push(() => interact.add(m, { label, range: 2.4, through: true, onUse: fn })); };
    folk.forEach((p) => { if (p !== pav) items.push(() => interact.add(p.root, { label: 'Talk', range: 2.6, through: true, onUse: () => ctx.story.talk('citizen', p) })); });
    let glass = 0; spot(5.45, 30.6, 1.1, [0.8, 1.9, 0.9], 'Take a glass of soda', () => { ctx.audio.play?.('pour', { pos: V(5.4, 30.6, 1).toArray() }); ctx.ui.subtitle('', ['Three kopecks with syrup, one without. It wants neither. It sighs, and fills the glass.', 'The glass is on a chain. The chain is newer than the machine.', 'Cherry. Somebody on Mars remembered cherry well enough to argue about it.'][glass++ % 3], 6); });
    { const c = ctx.mats.canvas(600, 840, (g, W, H) => { g.fillStyle = '#e6dcc0'; g.fillRect(0, 0, W, H); g.fillStyle = '#a8281c'; g.fillRect(36, 36, W - 72, 110); g.fillStyle = '#efe4c8'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 60px "Oswald","Arial Narrow",Arial,sans-serif'; g.fillText('НА ЭТОЙ НЕДЕЛЕ', W / 2, 94, W - 110); g.fillStyle = '#29343a'; ['ВТ   Хор', 'СР   Хор и оркестр', 'ЧТ   Праздник', 'ПТ   Кино', 'СБ   Вальсы, 19:00'].forEach((t, i) => { g.textAlign = 'left'; g.font = '600 46px "Oswald","Arial Narrow",Arial,sans-serif'; g.fillText(t, 60, 230 + i * 92, W - 120); }); g.strokeStyle = '#a8281c'; g.lineWidth = 5; g.strokeRect(20, 20, W - 40, H - 40); g.fillStyle = '#5c6a88'; g.font = 'italic 32px "Segoe Script","Comic Sans MS",cursive'; g.fillText('see you there. A.', 250, 730); });
      const bill = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.7), ctx.mats.makeDecal(c, { wear: 0.12, rough: 0.8 })); bill.position.copy(V(21.985, 59.5, 1.6)); bill.rotation.y = -Math.PI / 2; bill.receiveShadow = true; scene.add(bill); applyProbe(bill, pP);
      spot(21.95, 59.5, 1.6, [0.3, 0.9, 0.8], 'Read what is on this week', () => { ctx.audio.play?.('paper', { vol: 0.5 }); return ctx.ui.document({ title: 'Дом культуры «Заря» / House of Culture', html: `<p><b>Tuesday.</b> Choir. Bring a chair, or stand and call it a bass.</p><p><b>Wednesday.</b> Choir and brass band, in the same hall. Not the same song.</p><p><b>Thursday.</b> Founding Day. Closed for the parade. The buffet is open, because that is where the parade ends.</p><p><b>Friday.</b> A film from Halcyon, with a horse in it. Zoya from the pharmacy reads the subtitles aloud and does the horse.</p><p><b>Saturday, 19:00.</b> Evening of waltzes. Remember that everybody weighs a third here. Put your partner down where you found her.</p><p><small>The doors open an hour before. They were open all night once, and the committee is still talking about it.</small></p>` }); }); }
    const door = new THREE.Mesh(new THREE.BoxGeometry(5, 4.4, 0.5), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); door.position.copy(V(0, -11.9, 2.2)); scene.add(door);
    let listenT = 0, heard = null, offTape = null, bed = null, tramSnd = null; const sounds = [], A = ctx.audio, play = (id, o) => { const s = A.play?.(id, o); if (s) sounds.push(s); return s; };
    const cam = engine.camera; let t0 = 0;
    const cards = makeCards(); Object.values(cards).forEach((o) => scene.add(o));
    let hallOff = false;
    // indoors only what shows through the room's own door and windows is drawn of the city (its sun shadow was drawn at the start and stays)
    const B1 = new THREE.Box3(), P1 = new THREE.Vector3(), S1 = new THREE.Vector3(1.8, 2.2, 1.8), was = new THREE.Vector3(1e6, 0, 0); let still = null, wasIn;
    const outThere = (here) => { if (!here && !wasIn) return; if (here === wasIn && was.distanceToSquared(cam.position) < .0004) return; was.copy(cam.position); wasIn = here;
      if (!still) { still = []; const skip = new Set([...goodsNear.street, ...goodsNear.plaza, ...groups.hall, ...folk.map((p) => p.root), tram, ...Object.values(interiors.rooms).map((r) => r.group)]), walk = (o) => { if (skip.has(o)) return; if (o.isMesh && !o.isSkinnedMesh && /^(NC_|merged_|metal_|decal|sill|birches|cart$)/.test(o.name)) still.push([o, o.layers.mask, new THREE.Box3().setFromObject(o)]); o.children.forEach(walk); }; scene.children.forEach(walk); }
      for (const [o, mask, box] of still) o.layers.mask = !here || peep(null, cam.position, here, box) ? mask : 0; };
    const cull = () => { const x = cam.position.x, y = -cam.position.z; goodsNear.street.forEach((o) => o.layers.set(y < 62 ? 0 : 9)); goodsNear.plaza.forEach((o) => o.layers.set(y > 28 ? 0 : 9)); for (const id in OPENINGS) { const r = interiors?.rooms?.[id]; if (!r) continue; if (r?.group.visible && !within([r.box.min.x - 1, r.box.max.x + 1, -r.box.max.z - 1, -r.box.min.z + 1], x, y) && !roomSeen(id, x, y)) r.group.visible = false; cards[id].visible = !r.group.visible; }
      { const deep = x < -6.6 && y > 20 && y < 37 && y + (2 - y) * (-6 - x) / (4.7 - x) < 22.3; if (deep !== hallOff) { hallOff = deep; groups.hall.forEach((o) => o.traverse((q) => { if (deep) { q.userData.mask0 = q.layers.mask; q.layers.mask = 0; } else if (q.userData.mask0 !== undefined) q.layers.mask = q.userData.mask0; })); } }   // LOOK: from deep in the bar no line of sight through its door or windows reaches the gate hall
      const indoors = interiors?.inside?.(cam.position)?.id; outThere(indoors); steps?.near(cam.position); folk.forEach((p) => { const q = p.root.position; p.blob.layers.mask = q.distanceToSquared(cam.position) < 576 ? 1 : 0; /* a shade a few points high */ if (p.kit === undefined) p.kit = p.meshes.find((m) => m.userData.part === 'tools') || null; if (p.kit) p.kit.layers.mask = q.distanceToSquared(cam.position) < 1600 ? 1 : 0; p.root.visible = indoors ? peep(null, cam.position, indoors, B1.setFromCenterAndSize(P1.set(q.x, q.y + 1, q.z), S1)) : clearLine(x, y, q.x - 0.4, -q.z) || clearLine(x, y, q.x + 0.4, -q.z); }); };
    const settle = () => { for (let i = 0; i < 3; i++) interiors?.update?.(0.16, 0); cull(); for (let i = 0; i < 20; i++) setLamps(0.1); };
    const setLamps = (dt) => { const cp = cam.position, w = lamps.map((l) => ({ l, d: l.p.distanceTo(cp) })).sort((a, b) => a.d - b.d).slice(0, pool.length), want = new Set(w.map((x) => x.l)), have = new Set(); pool.forEach((s) => { const l = s.userData.lamp; if (l && want.has(l)) have.add(l); else if (l) { s.intensity -= dt * 8; if (s.intensity <= 0.01) s.userData.lamp = null; } });
      const free = w.filter((x) => !have.has(x.l)); pool.forEach((s) => { if (!s.userData.lamp && free.length) { const l = free.shift().l; s.userData.lamp = l; s.position.copy(l.p); s.color.copy(l.c); s.distance = l.d; s.intensity = 0.02; } const l = s.userData.lamp; if (l && want.has(l)) s.intensity += (l.i - s.intensity) * Math.min(1, dt * 4); }); };
    const inst = {
      scene, look, sun, gravity: 3.71, data, folk, town, interiors, sodaAt: [5.45, -30.6], tram: T.state,
      spawns: { default: { pos: V(3.0, -7.5, 0).toArray(), yaw: 0.139 }, plaza: { pos: V(-4.6, 47.5, 0).toArray(), yaw: 0.16 }, archive: { pos: V(0, 92, 0).toArray(), yaw: Math.PI } },
      views: {
        gate: { pos: V(-0.4, -6.5, 1.68).toArray(), yaw: 0.02, pitch: 0.06 },
        hall: { pos: V(-1.5, -2.6, 1.68).toArray(), yaw: Math.PI + 0.28, pitch: 0.04 },
        street_n: { pos: V(-0.9, 6.5, 1.68).toArray(), yaw: -0.05, pitch: 0.10 },
        street_s: { pos: V(0.4, 39, 1.68).toArray(), yaw: Math.PI - 0.06, pitch: 0.10 },
        bar: { pos: V(1.8, 25.2, 1.68).toArray(), yaw: 1.28, pitch: 0.05 },
        window: { pos: V(-14.6, 63.6, 5.0).toArray(), yaw: 1.40, pitch: 0.05, fov: 56 },
        shop: { pos: V(-3.2, 4.4, 1.68).toArray(), yaw: 1.42, pitch: 0.02, fov: 60 },
        plaza: { pos: V(-2.2, 47.0, 1.68).toArray(), yaw: -0.03, pitch: 0.16 },
        monument: { pos: V(-7.6, 60.5, 1.68).toArray(), yaw: -0.68, pitch: 0.34 },
        mural: { pos: V(6.0, 63.5, 1.68).toArray(), yaw: -1.17, pitch: 0.22 },
        skylight: { pos: V(-13.4, 62.5, 1.68).toArray(), yaw: -0.85, pitch: 0.62 },
        balcony: { pos: V(-21.1, 57.5, 8.08).toArray(), yaw: -1.25, pitch: -0.06 },
        archive: { pos: V(-4.4, 82.5, 1.68).toArray(), yaw: -0.28, pitch: 0.16 },
        ...(interiors?.views || {}),
      },
      enter() {
        player.inSuit = false; player.mode = 'walk'; player.surface = (q) => { const y = -q.z, room = interiors?.surfaceAt?.(q); return room ? room : y < 0 ? 'concrete' : y > 45.5 && y < 95.5 && Math.abs(q.x) < 22 ? 'terrazzo' : 'concrete'; };
        items.forEach((f) => f()); finds.enter(); interact.add(door, { label: 'Go out to the surface', range: 3.2, onUse: () => { ctx.audio.airlock?.(false); return ctx.goto('mars', { spawn: 'gate' }); } });
        safe = firmGround(ctx, -3); bed = 'city_street'; A.ambience?.(bed); A.music?.('city', 6); interiors?.enter?.(); play('neon', { pos: V(-5.8, 28, 3).toArray(), loop: true, vol: 0.35 }); { const w = jetU.value, at = (x, y) => V(data.pool[0] + x, data.pool[1] + y, 0.8).toArray(); if (w > 0.05) { play('water_run', { pos: at(-4, -3), loop: true, vol: 0.5 * w, rate: 0.72 }); play('water_run', { pos: at(4, 3), loop: true, vol: 0.5 * w, rate: 0.61 }); play('water_run', { pos: at(3, -4), loop: true, vol: 0.4 * w, rate: 0.83 }); } } tramSnd = play('lift_motor', { pos: tram.position.toArray(), loop: true, vol: 0 });
        town.enter(); print.enter(); round.enter(); offTape = ctx.story.on?.('tape', (e) => { if (e?.state === 'start') A.music?.(null, 3); }); heard = ctx.story.on?.('pa_broadcast', () => { listenT = 75; const a = V(-15.6, 58.4, 6); folk.forEach((f, i) => { if (f === pav) return; setTimeout(() => { f.stop?.(); if (!f.home.seat) f.play?.('listen', { fade: 0.8 }); f.lookAt?.(a); }, 400 + i * 170); }); });
      },
      update(dt, t) {
        timeU.value = t; t0 += dt; finds.update(cam.position, dt); safe?.(dt); tramSnd?.setPos?.(tram.position.toArray()); tramSnd?.setVolume?.(Math.min(0.5, T.state.v * 0.16)); { const y = -player.pos.z, x = player.pos.x; const b = y > 95.8 && Math.abs(x) < 12 ? 'archive' : x > 6.3 && y > 4 && y < 20 ? 'workshop' : x < -6.3 && y > 22 && y < 34 ? 'bar' : x < -22.2 ? 'apartment' : y > 48 ? 'city_plaza' : y < 44 ? 'city_street' : /^city/.test(bed) ? bed : 'city_street'; if (b !== bed) { bed = b; A.ambience?.(b); A.musicLevel?.(/^(archive|bar|apartment)$/.test(b) ? 0 : 1, 4); } } setLamps(dt); T.move(dt); for (const b of brooms) b.update(dt, cam.position); for (const p of folk) if (p.bag && p.root.visible) carry(p, dt); interiors?.update?.(dt, t); cull(); town.update(dt);
        const n = Math.sin(t * 13.7) * Math.sin(t * 5.1) * Math.sin(t * 0.7); neon.forEach((m) => { m.emissiveIntensity = n > 0.62 ? 2.5 : 11; });
        if (listenT > 0) { listenT -= dt; if (listenT <= 0) folk.forEach((f) => { f.lookAt?.(null); if (f.route) f.walkTo(f.route.pts, { loop: true, speed: f.route.speed, round: true }); else if (!f.home.seat) f.play?.(f.home.anim); }); }
      },
      exit() { sounds.forEach((s) => s.stop?.(0.6)); heard?.(); offTape?.(); town.exit(); interiors?.exit?.(); },
      dispose() { round.dispose(); live.forEach((c) => c.dispose()); folk.forEach((f) => f.dispose?.()); interiors?.dispose?.(); set.dispose(); finds.dispose(); probes.forEach((p) => p.dispose()); own.forEach((m) => m.dispose()); merged.forEach((o) => o.geometry.dispose()); Object.values(cards).forEach((o) => { o.geometry.dispose(); o.material.dispose(); }); [signs, mc, mn, mo, goods].forEach((x) => x.dispose()); sun.shadow.map?.dispose(); windows.dispose(); },
    };
    for (const k in inst.views) if (!interiors?.views?.[k]) inst.views[k].setup = settle;   // judged pictures show exactly what the player's frame draws
    T.move(0); progress(1); return inst;
  },
};

// LOOK: the tram rails are part of the brushed metal of the street: long flat pieces 7 cm wide between y = -.085 (street) and .015 (hall, square). Cut them out, give them the grey of a rail that is run over, and lay a dark joint, 2 cm wider on each side, under every piece
function rails(scene, own) {
  const out = [], found = [], P = [], I = [], J = .014, v = (A, i, m) => new THREE.Vector3().fromBufferAttribute(A, i).applyMatrix4(m); let steel = null;
  scene.updateMatrixWorld(true); scene.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && /^metal_brushed/.test(o.material.name) && o.geometry.index) found.push(o); });
  for (const o of found) {
    const A = o.geometry.attributes.position, ix = o.geometry.index, keep = [], rail = []; const is = (t) => { const q = t.map((k) => v(A, k, o.matrixWorld)); if (q.some((k) => k.y > .02 || k.y < -.09)) return false; const e = [q[0].distanceTo(q[1]), q[1].distanceTo(q[2]), q[2].distanceTo(q[0])].sort((x, y) => x - y); return e[0] > .06 && e[0] < .08 && e[2] > .8 && q[1].sub(q[0]).cross(q[2].sub(q[0])).normalize().y > .95; };
    for (let i = 0; i < ix.count; i += 3) { const t = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)]; (is(t) ? rail : keep).push(...t); } if (!rail.length) continue;
    if (!steel) { steel = cloneMaterial(o.material); steel.color.multiplyScalar(.5); const l = steel.userData.lom; steel.userData = { ...steel.userData, lom: { ...l, uCon: { value: 1 }, uRough: { value: l.uRough.value * 1.35 } } }; steel.polygonOffset = true; steel.polygonOffsetFactor = -2; steel.polygonOffsetUnits = -4; own.push(steel); }
    const g = o.geometry.clone(), m = new THREE.Mesh(g, steel); g.setIndex(rail); m.name = 'rails'; m.receiveShadow = o.receiveShadow; m.matrixAutoUpdate = false; m.matrix.copy(o.matrixWorld); m.userData.noCollide = true; out.push(m); o.geometry.setIndex(keep);
    for (let i = 0; i + 5 < rail.length; i += 6) { const [a, b, c, d] = [rail[i], rail[i + 1], rail[i + 2], rail[i + 5]].map((k) => v(A, k, o.matrixWorld)); if (a.distanceTo(b) > .1 || c.distanceTo(d) > .1 || a.distanceTo(b) < .01 || c.distanceTo(d) < .01) continue; // a-b and d-c run across the rail
      const u = b.clone().sub(a).setLength(J), w = c.clone().sub(d).setLength(J), n = P.length / 3; for (const q of [a.sub(u), b.add(u), c.add(w), d.sub(w)]) P.push(q.x, q.y - .002, q.z); I.push(n, n + 1, n + 2, n, n + 2, n + 3); }
  }
  if (P.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const dark = new THREE.MeshStandardMaterial({ color: 0x2a251f, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), q = new THREE.Mesh(g, dark); own.push(dark); q.name = 'rail_groove'; q.receiveShadow = true; q.userData.noCollide = true; out.push(q); }
  return out;
}
