// The fountain: the basin, twelve jets, and all the soft sprites of the city that share one draw call (steam, drops, dust in the beam). A jet leaves its pipe as a glassy cord, swells into
// beads, comes apart, and its drops fall back and make rings where they land; foam is born there and drifts off. Mars pulls at 3.7 m/s2, so everything takes its time.
import * as THREE from 'three';
import { basePatch } from '../core/shading.js';
/** jetU: 0 the fountain coughs, 1 there is water in it again. level: height of the water */
export const waterU = { timeU: { value: 0 }, jetU: { value: 1 }, level: { value: .27 } };
const NOISE = `
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { return vn(p) * .55 + vn(p * 2.1 + 7.) * .28 + vn(p * 4.3 + 3.) * .17; }`;
// the flight of a jet: speed out of the pipe, time until the water, both known to the drops, the cord and the rings
const FLIGHT = `const float OUT = .42, GR = 3.7; float vJet(float T, float a) { return mix(1.22 + .26 * sin(T * 1.7 + a * 5.) + .10 * sin(T * 4.3 + a * 3.), 2.75 + .05 * sin(T * 2.1 + a * 7.), uJet); }
  float tFall(float v) { return (v + sqrt(v * v + 2. * GR * max(NOZ - uLev, 0.))) / GR; }`;

export function makeWater([x, y, z, r0, r1], jets, bed) {
  const nozzle = z + .02, ring = new THREE.RingGeometry(r0 - 1.4, r1 + 0.02, 96, 6).rotateX(-Math.PI / 2), P = [...ring.attributes.position.array], N = [...ring.attributes.normal.array], J = new Array(P.length / 3 * 4).fill(0), I = [...ring.index.array], SEG = 22, SIDE = 7; ring.dispose();
  for (const v of jets) { const a = Math.atan2(-v[1] + y, v[0] - x), b = P.length / 3; for (let i = 0; i <= SEG; i++) for (let k = 0; k < SIDE; k++) { P.push(v[0] - x, 0, y - v[1]); N.push(0, 1, 0); J.push(a, i / SEG, k / SIDE * Math.PI * 2, 1); } for (let i = 0; i < SEG; i++) for (let k = 0; k < SIDE; k++) { const p = b + i * SIDE + k, q = b + i * SIDE + (k + 1) % SIDE; I.push(p, p + SIDE, q, q, p + SIDE, q + SIDE); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aJ', new THREE.Float32BufferAttribute(J, 4)); g.setIndex(I); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), r1 + .5);
  const m = new THREE.MeshStandardMaterial({ color: 0x060d0d, roughness: 0.045, metalness: 0, transparent: true, opacity: 0.80 }), F = (v) => v.toFixed(3);
  m.onBeforeCompile = function (s, r) { basePatch.call(this, s, r); Object.assign(s.uniforms, { uT: waterU.timeU, uJet: waterU.jetU, uLev: waterU.level, uBed: { value: bed } });
    const head = `#define NOZ ${F(nozzle)}\nuniform float uT, uJet, uLev; varying vec3 vWp; varying vec4 vJ;\n`, put = (k, a, b) => { if (!s[k].includes(a)) console.warn('city-water: ' + a); s[k] = s[k].replace(a, b); };
    put('vertexShader', '#include <common>', `#include <common>\nattribute vec4 aJ;\n${head}${FLIGHT}
      vec3 cord(float t, float a) { float v = vJet(uT - t, a); return vec3(-cos(a) * OUT * t, NOZ - uLev + v * t - .5 * GR * t * t, -sin(a) * OUT * t); }`);
    put('vertexShader', '#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      vJ = aJ; vec3 cordP = vec3(0.); if (aJ.w > .5) { float tb = mix(.34, .50, uJet) * (1. + .10 * sin(uT * 9. + aJ.x * 11.)), t = aJ.y * tb; vec3 c = cord(t, aJ.x), T = normalize(cord(t + .01, aJ.x) - c), B = normalize(cross(T, vec3(sin(aJ.x), 0., -cos(aJ.x)) + 1e-4)), S = cross(T, B);
        float w = aJ.y * aJ.y, bead = sin(t * 95. - uT * 21. + aJ.x * 9.) + .5 * sin(t * 61. - uT * 33. + aJ.x * 5.), rr = mix(.0125, .0100, aJ.y) * (1. + .42 * w * bead) * (1. - smoothstep(.86, 1., aJ.y)); objectNormal = B * cos(aJ.z) + S * sin(aJ.z);
        cordP = c + objectNormal * rr + (B * sin(t * 40. - uT * 17. + aJ.x) + S * cos(t * 33. - uT * 13.)) * .008 * w; }`);
    put('vertexShader', '#include <begin_vertex>', `#include <begin_vertex>\nif (aJ.w > .5) transformed += cordP;`);
    put('vertexShader', '#include <project_vertex>', '#include <project_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.)).xyz;');
    put('fragmentShader', '#include <common>', `#include <common>\n${head}uniform sampler2D uBed; float wOcc = 0.; ${NOISE}${FLIGHT}
      float deep(vec2 p) { return uLev - ${F(z)} - texture2D(uBed, p / ${F(bed.userData.span)} + .5).a; }   // how far the rock lies under the water here
      vec2 slope(vec2 p, vec2 land, float px, float t) { const float e = .03; vec2 G = vec2(0.); for (int i = 0; i < 3; i++) { float k = i == 0 ? 1.7 : i == 1 ? 4.3 : 11., A = i == 0 ? .026 : i == 1 ? .011 : .0035, on = 1. - smoothstep(.25, .8, px * k); if (on < .01) continue; vec2 q = p * k + vec2(t * .5, -t * .35) * (1. + .8 * float(i)) + float(i) * 13.; float h = vn(q); G += vec2(vn(q + vec2(e, 0.)) - h, vn(q + vec2(0., e)) - h) / e * k * A * on; }
        for (int i = 0; i < 7; i++) { float T = t * .62 + float(i) / 7. + h21(land + 3.), id = floor(T), age = T - id; vec2 c = land + (vec2(h21(vec2(id, float(i))), h21(vec2(float(i) + 5., id))) - .5) * vec2(.36), dv = p - c; float d = length(dv), u = d - .03 - .85 * age, w = mix(105., 62., age), on = 1. - smoothstep(.5, 1.5, px * w); G += dv / max(d, .02) * .13 * sin(w * u) * exp(-u * u * mix(900., 260., age)) * (1. - age) * (1. - age) * smoothstep(0., .06, age) * on * mix(.6, 1., uJet); }
        return G; }`);
    put('fragmentShader', '#include <normal_fragment_maps>', `if (vJ.w > .001) { vec3 v = normalize(vViewPosition); float f = 1. - abs(dot(v, normal)); diffuseColor = vec4(.30, .33, .335, .30 + .60 * f * f); roughnessFactor = .06; }
      else { vec2 p = vWp.xz - vec2(${F(x)}, ${F(-y)}); float px = length(fwidth(p)), l = length(p), a = floor(atan(p.y, p.x) / .5235988 + .5) * .5235988, dp = deep(p); vec2 ray = vec2(cos(a), sin(a)), land = ray * (5.6 - OUT * tFall(vJet(uT, 0.))); float dl = length(p - land);
        vec2 G = slope(p, land, px, uT) * smoothstep(0., .10, dp + .02); { vec2 dn = p - ray * 5.6; float d = length(dn), on = 1. - smoothstep(.5, 1.5, px * 60.); G += dn / max(d, .05) * .10 * sin(60. * d - uT * 9.) * exp(-d * 9.) * on; }
        vec3 nw = normalize(vec3(-G.x, 1., -G.y)); normal = normalize((viewMatrix * vec4(nw, 0.)).xyz);
        // foam: born where the drops land, carried outwards and slowly round the basin
        float ch = exp(-dl * dl * 5.) * mix(.55, 1., uJet) + .22 * exp(-(l - 5.1) * (l - 5.1) * 2.5) * smoothstep(.45, .75, vn(mat2(cos(uT * .02), -sin(uT * .02), sin(uT * .02), cos(uT * .02)) * p * 1.3)), fo = 0.; vec2 fl = (p - land) / max(dl, .08) * .13 * exp(-dl * 1.6) + vec2(-p.y, p.x) / l * .05;
        for (int i = 0; i < 2; i++) { float T = uT * .22 + float(i) * .5, ph = fract(T); vec2 q = p - fl * ph * 4.5 + floor(T) * 3.7 + float(i) * 9.; float n = vn(q * 6.) * .5 + vn(q * 15.) * .3 + vn(q * 37.) * .2, lace = smoothstep(.16, .02, abs(vn(q * 21.) - .5)); fo += (1. - abs(ph * 2. - 1.)) * smoothstep(.72 - ch * .42, .92 - ch * .30, n) * mix(1., .25 + .75 * lace, .85 * (1. - smoothstep(.01, .04, px))); }
        fo *= smoothstep(.02, .3, ch) * .85; vec4 nr = texture2D(uBed, p / ${F(bed.userData.span)} + .5); float edgeD = mix(nr.g, nr.b, uJet) + .05 * (vn(p * 9. + uT * .5) - .5), film = (1. - smoothstep(.02, .10, edgeD)) * smoothstep(.30, .70, vn(p * 17. + uT * .15)); film = max(film, (1. - smoothstep(.0, .035, ${F(r1)} - l)) * .35 * vn(p * 8. + uT * .1)); fo = max(fo, film * .42);
        diffuseColor.a = mix(.22, .80, dp < -.03 ? .7 : smoothstep(.0, .32, dp)); diffuseColor = mix(diffuseColor, vec4(.11, .118, .115, .88), clamp(fo, 0., .75)); roughnessFactor = mix(.045 + .10 * smoothstep(.01, .05, px), .55, clamp(fo, 0., 1.));
        // the heap stands in its own reflection
        vec3 R = reflect(normalize(vWp - cameraPosition), normalize(vec3(-G.x * .6, 1., -G.y * .6))); R.y = max(R.y, .02); for (int i = 0; i < 6; i++) { float st = i == 0 ? .10 : i == 1 ? .28 : i == 2 ? .6 : i == 3 ? 1.1 : i == 4 ? 1.8 : 2.8; wOcc = max(wOcc, smoothstep(-.02, .10, -deep(p + R.xz * st) - R.y * st)); } }`);
    put('fragmentShader', '#include <lights_fragment_end>', 'radiance = mix(radiance, vec3(.040, .034, .028), wOcc * .92);\n#include <lights_fragment_end>'); };
  m.customProgramCacheKey = () => 'city-water2'; const o = new THREE.Mesh(g, m); o.name = 'water'; o.position.copy(new THREE.Vector3(x, z, -y)); o.renderOrder = 1; return o;
}

// camera-facing soft sprites: steam, drops of the jets, drops thrown up where they land, mist, dust in the beam
export function makePuffs(items, pool) { // {p, kind 0 steam 1 jet 2 mote 3 mist 4 splash, seed, a: direction of the jet, s}
  const n = items.length, g = new THREE.InstancedBufferGeometry(), b = new THREE.PlaneGeometry(1, 1); g.index = b.index; g.setAttribute('position', b.attributes.position); g.setAttribute('uv', b.attributes.uv); const P = new Float32Array(n * 4), K = new Float32Array(n * 4);
  items.forEach((o, i) => { P.set([o.p.x, o.p.y, o.p.z, o.seed], i * 4); K.set([o.kind, o.s || 1, o.a || 0, 0], i * 4); }); g.setAttribute('aP', new THREE.InstancedBufferAttribute(P, 4)); g.setAttribute('aK', new THREE.InstancedBufferAttribute(K, 4)); g.instanceCount = n;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: waterU.timeU, uJet: waterU.jetU, uLev: waterU.level, uPool: { value: pool } }, vertexShader: `#define NOZ ${(pool.y + .02).toFixed(3)}
    attribute vec4 aP, aK; varying vec2 vUv; varying vec4 vC; varying float vSd, vKd; uniform float uT, uJet, uLev; uniform vec3 uPool; ${FLIGHT}
    // forward scatter: drops between the eye and a lamp glow, the rest stay grey; the brass sun lamps sit in the middle and under the rim
    vec3 LIT(vec3 p) { vec3 v = normalize(p - cameraPosition), L = normalize(uPool + vec3(0., 1.6, 0.) - p); float f = pow(max(dot(v, L), 0.), 3.), low = exp(-max(p.y - uPool.y, 0.) * 1.6); return vec3(.34, .36, .37) + vec3(1., .72, .46) * (f * .75 + low * .42); }
    vec3 H3(float s) { return fract(sin(s * vec3(9131.7, 7717.3, 5303.9)) * 43758.5) - .5; }
    void main() { vUv = uv; vSd = aP.w; vKd = aK.x; vec3 p = aP.xyz; float s, a, r = 0.; vec3 c = vec3(1.), st = vec3(0.); bool drop = false; vec2 o = vec2(cos(aK.z), sin(aK.z));
      if (aK.x < .5) { float l = fract(uT * .11 * aK.y + aP.w), w = uT * .21; p += vec3(.10 * sin(aP.w * 40.) + .75 * l * l * sin(w + aP.w * 1.7) + .16 * l * sin(aP.w * 90. + uT * .5), l * (2.2 - .5 * l), .10 * cos(aP.w * 71.) + .55 * l * l * cos(w * .7 + aP.w) + .16 * l * cos(aP.w * 60. + uT * .4)); s = .16 + 1.25 * l * (.7 + .6 * fract(aP.w * 77.)); a = .068 * smoothstep(0., .10, l) * pow(1. - l, 1.7) * smoothstep(.4, 3.5, distance(p, cameraPosition)); c = vec3(.55, .40, .27); r = aP.w * 6.28 + uT * (.10 + .2 * fract(aP.w * 31.)) * (fract(aP.w * 13.) > .5 ? 1. : -1.); }
      else if (aK.x < 1.5) { drop = true; float mean = mix(1.22, 2.75, uJet), rt = uT / tFall(mean) + aP.w, l = fract(rt); vec3 R = H3(aP.w + floor(rt) * .137), Q = R * abs(R) * 4.; float v0 = vJet(uT - l * tFall(mean), aK.z), tb = mix(.34, .50, uJet), v = v0 + .16 * R.z * mix(.7, 1., uJet), tl = tFall(v), t = l * tl, br = smoothstep(tb * .75, tb * 1.8, t);
        p.y += v * t - .5 * GR * t * t; p.xz -= o * t * (OUT + .10 * Q.z); p.xz += Q.xy * (.006 + .020 * t + .15 * br * t); float big = fract(aP.w * 911.); s = mix(.010, .0050 + .0105 * big * big, br); a = smoothstep(tb * .55, tb * 1.05, t) * mix(.45, .78, big) * smoothstep(-.01, .01, p.y - uLev); c = LIT(p) * 1.25; st = vec3(-o.x * OUT, v - GR * t, -o.y * OUT) * mix(.022, .009, br); }
      else if (aK.x > 3.5) { drop = true; float T = uT * 1.55 + aP.w * 17., id = floor(T); vec3 R = H3(aP.w + id * .071), S = H3(aP.w * 1.7 + id * .13); float v = .30 + .75 * (R.z + .5) * (S.z + .5), tl = 2. * v / GR, t = fract(T) / 1.55; vec2 land = -o * OUT * tFall(vJet(uT - t, aK.z)); p.xz += land + R.xy * .30 + S.xy * t * .8; p.y = uLev + v * t - .5 * GR * t * t; s = .0042 + .004 * (S.z + .5); a = .62 * step(t, tl); c = LIT(p) * 1.2; st = vec3(S.x * .8, v - GR * t, S.y * .8) * .010; }
      else if (aK.x > 2.5) { float l = fract(uT * .30 + aP.w); p.xz -= o * (.15 + .55 * l) + vec2(sin(aP.w * 50.), cos(aP.w * 70.)) * .16; p.y += (aK.y > 1.5 ? .05 : .55) * (1. - l * .3) + .15 * sin(aP.w * 30.); s = .20 + .42 * l; a = .115 * sin(l * 3.1416) * uJet; c = LIT(p); r = aP.w * 6.28; }
      else { p += .35 * vec3(sin(uT * .11 + aP.w * 50.), sin(uT * .07 + aP.w * 80.), cos(uT * .09 + aP.w * 30.)); s = .012 * aK.y; a = .55; c = vec3(1.7, 1.35, 1.0); }
      vC = vec4(c, a); vec4 mv = viewMatrix * vec4(p, 1.); vec2 q = position.xy; q = vec2(q.x * cos(r) - q.y * sin(r), q.x * sin(r) + q.y * cos(r));
      if (drop) { vec2 d = (viewMatrix * vec4(st, 0.)).xy; float L = length(d); d = L > 1e-4 ? d / L : vec2(0., 1.); float px = -mv.z * .0011; vC.a *= min(1., s / px); s = max(s, px); mv.xy += d * q.y * (s + L * 2.) + vec2(d.y, -d.x) * q.x * s; } else mv.xy += q * s; gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `varying vec2 vUv; varying vec4 vC; varying float vSd, vKd; uniform float uT; ${NOISE} void main() { vec2 q = vUv * 2. - 1.; float d = max(0., 1. - dot(q, q)); if (vKd > .5 && vKd < 1.5 || vKd > 3.5) { float hi = max(0., 1. - dot(q - vec2(.1, .35), q - vec2(.1, .35)) * 3.); gl_FragColor = vec4(vC.rgb * (.55 + 1.6 * hi * hi), min(1., d * 1.7) * vC.a); return; }
    float k = vKd > 1.5 && vKd < 2.5 ? 1. : smoothstep(.25, .8, fbm(vUv * 2.6 + vSd * 40. - vec2(0., uT * .1))) * 1.8; gl_FragColor = vec4(vC.rgb, d * d * vC.a * k); }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 5; return o;
}
