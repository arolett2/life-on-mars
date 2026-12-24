// The fire as a camera beside the ship or far below sees it (used by entry.js). Nothing is marched in steps, so there is no grain and no box: every part has a shape whose light along a line of sight can be written down.
// Gas in front of the shield and the light about her: soft ellipsoids. The sheet that leaves the rim: a leaning cone with a soft wall, crossed twice. Knot, wake and thread: a soft cylinder without an end, never thinner than a picture point, so that the same thing is a flame beside her and a hair in the sky from three hundred kilometres.
// Drawn twice over the whole picture, once where there is nothing of the ship (all of it) and once where there is (only what lies before her): the depth of the picture decides, so her outline is as sharp as she is.
import * as THREE from 'three';
import { HASH } from './fire_seat.js';

const FS = `precision highp float; precision highp sampler3D; layout(location = 0) out vec4 o; in vec3 vD;
uniform sampler3D tN; uniform sampler2D tG; uniform vec3 uCam, uGas, uHalo, uSheet, uKnotC, uWake, uCool, uTr; uniform float uT, uTick, uLean, uTear, uFl, uFlV, uPx, uL1, uL2, uThread, uGap, uShip, uSmoothK;
${HASH}
const float Y0 = .8, YK = 39.;
float tOcc = 1e9;
float er(float x){ return x > 3. ? 1. : x < -3. ? -1. : tanh(x * (1.128 + .11 * x * x)); }
// light of a soft ellipsoid between the eye and whatever stands in the way
float blob(vec3 c, vec3 R, vec3 d){ float D = distance(uCam, c), m = uPx * D * 1.1; vec3 E = max(R, vec3(m)); float k = sqrt(R.x * R.y * R.z / (E.x * E.y * E.z)); vec3 p = (uCam - c) / E, e = d / E; float a = dot(e, e), t = -dot(p, e) / a; vec3 q = p + e * t; float s = sqrt(a); return k * 1.7725 / s * exp(-dot(q, q)) * .5 * (er(s * (min(tOcc, 1e6) - t)) - er(-s * t)); }
// the hot layer itself: it lies on the shield as a skin a metre thick, follows its curve from the middle to the rim and ends with it, a little thicker there. Few steps are enough, for it is smooth
float layer(vec3 d){ vec3 q = uCam; float b = dot(q, d), c = dot(q, q) - 196.; float dd = b * b - c; if (dd <= 0.) return 0.; dd = sqrt(dd); float t0 = max(-b - dd, 0.), t1 = min(-b + dd, tOcc); if (abs(d.y) > 1e-3) { float u = (-6.6 - q.y) / d.y, v = (1.6 - q.y) / d.y; t0 = max(t0, min(u, v)); t1 = min(t1, max(u, v)); } if (t1 <= t0) return 0.;
  float s = 0., dt = (t1 - t0) / 10.; for (int i = 0; i < 10; i++) { vec3 p = q + d * (t0 + (float(i) + .5) * dt); float r = length(p.xz), h = -3.0 + .0285 * r * r - p.y, th = .62 + .055 * r; s += smoothstep(-.45, .35, h) * exp(-max(h, 0.) / th) * smoothstep(12.6, 10.2, r) * smoothstep(-6.6, -4.4, p.y) * (.55 + .45 * r * r / 121.); } return s * dt * .16; }
float rad(float y){ return mix(11., 3.7, smoothstep(-5., 44., y) * 1.02 - .02); } // hardly narrowing at the rim, then drawn together
void main(){
  vec3 d = normalize(vD), q = uCam, L = vec3(0.);
  if (uShip > .5) { // where the ship is hit, near enough: hull, nose, shield
    float a = dot(d.xz, d.xz), b = dot(q.xz, d.xz), c = dot(q.xz, q.xz) - 13.3, dd = b * b - a * c; if (dd > 0.) { float t = (-b - sqrt(dd)) / max(a, 1e-6), y = q.y + d.y * t; if (t > 0. && y > 5. && y < 23.) tOcc = t; }
    float ts = -q.y / (abs(d.y) < 1e-4 ? 1e-4 : d.y); vec2 ps = q.xz + d.xz * ts; if (ts > 0. && dot(ps, ps) < 125.) tOcc = min(tOcc, ts - (d.y > 0. ? max(2.6 - .27 * length(ps), 0.) / max(d.y, .2) : -.4)); if (tOcc > 1e8) tOcc = max(-dot(q - vec3(0., 9., 0.), d), .1); }
  // ---- before the shield: a metre and more of gas, brightest where it lies on, fading outwards without an end; it stands still
  float back = uShip > .5 ? smoothstep(-.12, .10, d.y) : 1.; // from behind, the shield hides what glows before it
  if (back > .002) L += uGas * .46 * back * layer(d) * uFlV;
  L += uHalo * .55 * mix(.10, 1., back) * (1. - .86 * uShip) * (blob(vec3(0., -.4, 0.), vec3(9.0, 5.6, 9.0), d) * .056 + blob(vec3(0., 2., 1.), vec3(21., 15., 21.), d) * .013 + blob(vec3(0., 8., 3.), vec3(44., 40., 44.), d) * .0016) * uFlV;
  // ---- the rest leans across the hull: shear it upright
  vec3 qs = vec3(q.x, q.y, q.z - uLean * (q.y - Y0)), ds = vec3(d.x, d.y, d.z - uLean * d.y); float a = max(dot(ds.xz, ds.xz), 1e-6), tc = -dot(qs.xz, ds.xz) / a, sl = 1. / max(sqrt(a), .12); vec2 pb = qs.xz + ds.xz * tc; float b = length(pb), yc = qs.y + ds.y * tc, dist = max(tc, 0.);
  // ---- the sheet from the rim: smooth where it leaves, combed by its speed, torn only behind
  if (yc < 90. && b < 26.) {
    float yr = clamp(yc, -6., 60.), fray = smoothstep(1., 20., yr), R = rad(yr) * (1. + fray * .15 * (texture(tN, vec3(pb / max(b, 1e-3) * .31 + .5, yc * .0075 - uT * 1.4)).b - .5)), w0 = .50 + .062 * max(yr, 0.) + .9 * fray, w = .95 + .085 * max(yr, 0.) + .7 * fray + uPx * dist * .7, /* the wall flutters and thickens as it goes back: no cut edge */ G = texture(tG, vec2(((b - R) / w + 12.) / 16., .5)).r * sqrt(2. * R * w) * (w0 / w) * sl; vec3 S = vec3(0.); if (G > 2e-4) { // beyond the wall there is nothing to work out
    float ra = sqrt(a), big = sqrt(max(144. - b * b, 0.)) / ra; bool in_ = length(qs.xz) < rad(clamp(qs.y, -6., 60.)) && qs.y > -1. && qs.y < 55.; // the eye may stand inside the sheet: then it is crossed once
    for (int i = in_ ? 1 : 0; i < 2; i++) { float lo = i == 0 ? tc - big : in_ ? 0. : tc, hi = i == 0 ? tc : tc + big, t, y; for (int k = 0; k < 8; k++) { t = (lo + hi) * .5; bool o_ = length(qs.xz + ds.xz * t) > rad(clamp(qs.y + ds.y * t, -6., 60.)); if (o_ == (i == 1)) hi = t; else lo = t; } t = (lo + hi) * .5; y = qs.y + ds.y * t;
      float see = smoothstep(-.6, .6, tOcc - t) * smoothstep(0., 1.5, t); if (see <= 0.) continue; vec2 e = qs.xz + ds.xz * t; e /= max(length(e), 1e-3); 
      float env = smoothstep(-2.4, 1.8, y) * (1.0 * exp(-max(y - Y0, 0.) * .20) + 2.2 * exp(-max(y - Y0, 0.) * .50) + .34 * exp(-max(y - Y0, 0.) * .035)) * smoothstep(50., 22., y); if (env <= .001) continue;
      // at the rim the gas is thrown over the edge in tongues; beside the hull it runs smooth; behind her it tears. Long along the flow, short across it: what is that fast has no edge in a picture
      vec4 N = texture(tN, vec3(e * .62 + .5, y * .012 - uT * 1.25)); e = normalize(e + vec2(-e.y, e.x) * (N.a - .5) * .16 * smoothstep(0., 6., y)); /* the strands are not ruled: they bend a little */ float n = N.b, n2_ = texture(tN, vec3(e * 1.7 + .3, y * .011 - uT * 2.1)).b, n3_ = texture(tN, vec3(e * 3.6 + .1, y * .016 - uT * 3.7)).b, rim = exp(-max(y - .3, 0.) * .30) * smoothstep(-.4, 2.2, y), tongue = 0.; if (rim > .01) tongue = smoothstep(.15, .95, n * .15 + texture(tN, vec3(e * 1.3 + .7, y * .040 - uT * 3.1)).b * .45 + texture(tN, vec3(e * 3.1 + .2, y * .085 - uT * 5.3)).a * .40);
      float late = smoothstep(6., 32., y), f = n * .6 + n2_ * .4, val = max(1. + (f - .5) * mix(.55, 1.7, late) + (n3_ - .5) * mix(.30, .55, late), 0.); val = mix(val, .12 + 2.9 * tongue * tongue * tongue, rim * .92); val *= mix(1., smoothstep(.22, .74, f), late * mix(.45, .9, uTear)); val = mix(val, 1., uShip * .55); val = mix(val, .62, smoothstep(-1.9, .5, (b - R) / w) * (.45 + .45 * late)); val *= in_ ? 1. + 2.2 * rim : 1.; S += mix(uSheet, mix(uSheet, uWake, .38), late) * env * val * see * (in_ ? .8862 * (.50 + .062 * max(y, 0.)) / max(abs(dot(ds.xz, e)), .22) / max(G, 1e-4) : .5); }
    } L += S * G * uFlV * .20 * (1. - .92 * uShip); } // she stays dark inside her light: a film exposed for the gas shows little of the hull
  // ---- knot, wake, thread
  if (yc > 12.) { float s = yc - YK, sp = max(s, 0.), far_ = smoothstep(0., 90., s); /* it leaves her at the speed of flight: whatever bend it has is hundreds of metres long and gone with the next few pictures */ vec2 m = (texture(tN, vec3(.13, yc * .0010 - uT * .71, .31)).rb - .5) * vec2(1.1, 1.5) + (texture(tN, vec3(yc * .0024 - uT * 1.37, .71, .17)).rb - .5) * vec2(.45, .6); float W = 3.6 - .9 * smoothstep(-20., 14., s) + .9 * smoothstep(20., 120., s) + .022 * min(sp, 300.) + .006 * min(sp, 900.), far2 = smoothstep(700., 250., dist); vec2 pc = pb + m * W * .9 * smoothstep(-5., 90., s) * far2;
    float bw = length(pc), We = max(W, uPx * dist * .95), I = 1.7725 * W * sqrt(W / We) * sl * exp(-bw * bw / (We * We)); if (I > 5e-5) {
      float see = smoothstep(-2., 2., tOcc - tc) * smoothstep(0., 3., tc), f = 0., fine = 0.; vec2 dn = ds.xz / sqrt(a);
      for (int i = 0; i < 3; i++) { float h = (float(i) - 1.) * .75; vec2 e = (pc + dn * h * W) / W; float y = yc + ds.y / sqrt(a) * h * W; vec4 n = texture(tN, vec3(e * .16 + .5 + .13 * float(i), y * .0070 - uT * 1.15)), k = texture(tN, vec3(e * .42 + .2, y * .011 - uT * 2.0)); f += (n.r * .62 + k.g * .38) / 3.; fine += texture(tN, vec3(e * .95, y * .006 - uT * 4.3)).b / 3.; }
      float ck = mix(.8, 2.6, uTear) , knot = s < 0. ? exp(-s * s / 144.) : 1. / (1. + pow(s / 15., 2.4)) * exp(-s / 70.), val = exp(clamp((f - .5) * 3.5 * ck * mix(1., .6, far_) + (fine - .5) * .9, -3.2, 1.5)) * .88; /* thinner and thicker, but nowhere a hole with an edge */
      float near_ = smoothstep(-14., 6., s) * exp(-sp / uL1), thr = smoothstep(0., 60., s) * exp(-sp / uL2) * uThread * mix(.30, 1., smoothstep(300., 2500., dist)), gr = 1. + .55 * (n1(yc / max(60., uPx * dist * 5.), 3.) - .5) * smoothstep(.6, 2.2, sp / uL2);
      vec3 c = mix(uWake, uCool, smoothstep(0., 1.6, sp / uL1)); L += (uKnotC * knot * uFl * val + c * near_ * val * .30 * uFl + mix(uCool, uWake, .35) * thr * gr * .11) * I * .085 * see; } }
  L *= uTr; if (!(dot(L, vec3(1.)) < 1e5)) L = vec3(0.); o = vec4(clamp(L, 0., 60.), 0.); }`;

// light through a soft wall of a round thing, by how far outside (+) or inside (-) of it the line passes, in wall thicknesses: the integral of exp(-(u + s*s)^2) over s, u from -12 to 4
function wallTable() { const n = 256, a = new Uint16Array(n * 4); for (let i = 0; i < n; i++) { const u = -12 + 16 * (i + 0.5) / n; let s = 0; const ds = 0.01; for (let x = ds / 2; x < 5; x += ds) s += 2 * ds * Math.exp(-((u + x * x) ** 2)); a[i * 4] = THREE.DataUtils.toHalfFloat(s); a[i * 4 + 3] = 15360; } const t = new THREE.DataTexture(a, n, 1, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }

export function outside(u) {
  u.tG = { value: wallTable() }; u.uRay = { value: new THREE.Matrix3() }; u.uZ = { value: 0.999 }; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const make = (ship) => { const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...u, uShip: { value: ship } }, transparent: true, depthWrite: false, depthFunc: ship ? THREE.GreaterDepth : THREE.LessEqualDepth, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: 'uniform mat3 uRay; uniform float uZ; out vec3 vD; void main(){ vD = uRay * vec3(position.xy, 1.); gl_Position = vec4(position.xy, uZ, 1.); }', fragmentShader: FS }); m.onBeforeCompile = () => {}; const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 36; return o; };
  const meshes = [make(0), make(1)]; return { meshes, dispose() { g.dispose(); u.tG.value.dispose(); meshes.forEach((x) => x.material.dispose()); } };
}
