// Planets seen from space: NASA-derived maps + procedural detail, cloud shadows, ocean glint, city lights, and a ray-marched atmosphere at true scale.
import * as THREE from 'three';
import { U, v3, load, NOISE, noopCompile } from './common.js';
import { EARTH_TOP } from './earthtop.js';

const FILES = { earth: ['earth_day.webp', 'earth_night.webp', 'earth_clouds.webp', 'earth_relief.webp', 'noise.png', 'noise3.bin'], mars: ['mars.webp', 'noise.png', 'mars_relief.webp'], moon: ['moon.webp', 'noise.png'], phobos: ['phobos.webp', 'noise.png'], deimos: ['deimos.webp', 'noise.png'] };
export const planetFiles = (n) => FILES[n] || [];
// atmosphere in planet radii: scale heights and scattering per radius
const AIR = {
  earth: { top: 1.0135, h: [0.00126, 0.00022], ray: [36.9, 86.3, 210.9], mie: [18, 18, 18], abs: [3.2, 9.6, 1.2], g: 0.76, ms: 0.12 },
  mars: { top: 1.018, h: [0.0036, 0.0024], ray: [0.5, 0.9, 1.6], mie: [15, 12.4, 9.2], abs: [0.3, 2.4, 5.5], g: 0.62, ms: 0.20 },
};
const AIRG = `
uniform vec3 uRay, uMie, uAbs; uniform vec2 uH; uniform float uTop, uG, uMs, uAir;
float chap(float x, float c){ float s = sqrt(.5 * x) ; float a = 1.2533 * sqrt(x); if (c >= 0.) return a / ((a - 1.) * c + 1.); float sn = sqrt(max(0., 1. - c*c)); float x0 = x * sn; return 2. * 1.2533 * sqrt(x0) * exp(min(x - x0, 60.)) - a / ((a - 1.) * -c + 1.); }
vec2 isph(vec3 o, vec3 d, float r){ float b = dot(o, d); vec3 q = o - b * d; float h = r*r - dot(q, q); if (h < 0.) return vec2(1., -1.); h = sqrt(h); return vec2(-b - h, -b + h); }
vec3 sunTrans(vec3 p, vec3 s){ float r = length(p), c = dot(p, s) / r, h = max(r - 1., 0.); float a = exp(-h / uH.x) * uH.x * chap(r / uH.x, c), b = exp(-h / uH.y) * uH.y * chap(r / uH.y, c); vec3 od = (uRay + uAbs * .5) * a + (uMie * 1.1 + uAbs * .5) * b; float vis = c > 0. ? 1. : smoothstep(-.006, 0., r * sqrt(max(0., 1. - c*c)) - 1.); return exp(-od) * vis; }
// in-scatter in rgb, view transmittance in T
vec3 air(vec3 o, vec3 d, float tmax, vec3 s, float jit, out vec3 T){ T = vec3(1.); vec2 i = isph(o, d, uTop); if (i.y < 0. || i.x > i.y) return vec3(0.); float t0 = max(i.x, 0.), t1 = min(i.y, tmax); if (t1 <= t0) return vec3(0.); const int N = STEPS; float tc = clamp(-dot(o, d), t0, t1);
  vec3 L = vec3(0.); float c = dot(d, s), pr = .0597 * (1. + c*c), pm = hg(c, uG) * .8 + .2 * .0796; float tp = 0.; float len = t1 - t0; bool hit = tmax < i.y; 
  for (int k = 0; k < N; k++) { float x = (float(k) + 1.) / float(N); float tn; if (hit) tn = len * (1. - pow(max(1. - x, 0.), 1.6)); else { float y = x * 2. - 1.; tn = len * (.5 + .5 * sign(y) * pow(abs(y), 1.5)); } float dt = tn - tp; vec3 p = o + d * (t0 + tp + dt * .5); tp = tn; float h = max(length(p) - 1., 0.);
    float a = exp(-h / uH.x), b = exp(-h / uH.y); vec3 sr = uRay * a, sm = uMie * b, e = sr + sm * 1.1 + uAbs * mix(b, a, .5); vec3 S = sunTrans(p, s); vec3 st = exp(-e * dt); vec3 soft = exp(-6. * max(0., -dot(p, s) + .02)) * vec3(1.) * smoothstep(-.18, .25, dot(p, s)); L += T * (1. - st) / max(e, 1e-5) * ((sr * pr + sm * pm) * S + (sr + sm) * uMs * .0796 * 3. * soft * (S * .7 + .3 * exp(-uRay * uH.x * 4.))); T *= st; }
  return L * uAir; }
`;
const VS = `out vec3 vP, vC, vS; uniform vec3 uSun; void main(){ vP = position; mat4 im = inverse(modelMatrix); vC = (im * vec4(cameraPosition, 1.)).xyz; vS = mat3(im) * uSun; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.); }`;
const HEAD = `precision highp float; precision highp sampler3D; in vec3 vP, vC, vS; layout(location=0) out vec4 o; uniform float uE, uT, uClouds, uNight; uniform sampler2D tA, tB, tC, tD, tN; uniform sampler3D tN3; ${NOISE}
vec2 g_dx, g_dy; vec2 dirUv(vec3 n){ return vec2(.5 + atan(-n.z, n.x) / 6.2831853, .5 + asin(clamp(n.y, -1., 1.)) / 3.14159265); }
void grads(vec2 uv){ vec2 a = uv, b = vec2(fract(uv.x + .5), uv.y); vec2 ax = dFdx(a), ay = dFdy(a), bx = dFdx(b), by = dFdy(b); g_dx = abs(ax.x) < abs(bx.x) ? ax : bx; g_dy = abs(ay.x) < abs(by.x) ? ay : by; }
#define TX(t, uv) textureGrad(t, uv, g_dx, g_dy)
// craters: slope vector (tangent) in xyz, fresh-ejecta brightness in w
vec4 craters(vec3 p, float f, float keep){ p *= f; vec3 b = floor(p - .5); vec4 r = vec4(0.); for (int i = 0; i < 8; i++) { vec3 c = b + vec3(i & 1, (i >> 1) & 1, i >> 2); vec3 h = fract(sin(vec3(dot(c, vec3(127.1,311.7,74.7)), dot(c, vec3(269.5,183.3,246.1)), dot(c, vec3(113.5,271.9,124.6)))) * 43758.5453); if (fract(h.x * 57.3) > keep) continue; vec3 q = p - (c + .5 + (h - .5) * .5); float R = .10 + .34 * h.z * h.z * h.z, x = length(q) / R; if (x > 1.9) continue; vec3 dir = q / max(length(q), 1e-4);
    float sl = x < 1. ? x * x * x * 1.5 - .1 : -1.4 * exp(-(x - 1.) * 5.); sl *= smoothstep(1.9, 1.2, x) * smoothstep(0., .1, abs(x - 1.) + .04); r.xyz += dir * sl * (.4 + .6 * fract(h.y * 91.)); r.w += (x < 1. ? -.15 : exp(-(x - 1.) * 3.)) * step(.75, fract(h.y * 17.)); } return r; }
vec3 tri(vec3 n, float f){ vec3 w = pow(abs(n), vec3(4.)); w /= w.x + w.y + w.z; return texture(tN, n.zy * f).rgb * w.x + texture(tN, n.xz * f + .3).rgb * w.y + texture(tN, n.xy * f + .7).rgb * w.z; }`;
// the sphere mesh is only a carrier: positions are intersected analytically so the limb is perfectly round
const EARTH_F = `${AIRG} ${EARTH_TOP}
void main(){ vec3 d = normalize(vP - vC), s = normalize(vS); vec2 hit = isph(vC, d, 1.); if (hit.x > hit.y) discard; vec3 n = normalize(vC + d * hit.x); vec2 uv = dirUv(n); grads(uv); float mu = dot(n, s); vec3 fx = fwidth(n); float px = 6371. * max(length(fx) * .62, 1e-5);
  vec3 S = sunTrans(n * 1.0004, s) * uE; vec3 sky = uE * vec3(.018, .030, .055) * smoothstep(-.12, .25, mu); vec2 drift = vec2(uT * .000004, 0.); vec3 L = earthTop(n, s, -d, px, S, sky, drift, uClouds, uT);
  float ng = TX(tB, uv).r, st = t3a(n * 190.); float grit = t3a(n * 1450.) * .6 + t3a(n * 3900.) * .4, city = pow(ng, 1.35) * (.18 + .9 * st * st) * smoothstep(.62 - .42 * ng, .86 - .30 * ng, grit) * 2.2; L += mix(vec3(1., .58, .24), vec3(1., .82, .58), st * grit) * city * .75 * uNight * smoothstep(.04, -.10, mu) * (1. - .75 * min(eCloud(n, uv + drift, px, uClouds), 1.));
  vec3 T; vec3 I = air(vC, d, hit.x, s, 0., T); L = L * T + I * uE; o = vec4(min(max(L, 0.), vec3(150.)), 1.); }`;
const MARS_F = `${AIRG}
float ridge(vec3 n){ return tri(n, 6.).r * .5 + tri(n, 23.).g * .3 + tri(n, 71.).b * .2; }
void main(){ vec3 d = normalize(vP - vC), s = normalize(vS); vec2 hit = isph(vC, d, 1.); if (hit.x > hit.y) discard; vec3 n = normalize(vC + d * hit.x); vec2 uv = dirUv(n); grads(uv); vec3 east = normalize(cross(vec3(0,1,0), n)), north = cross(n, east); float cl = max(sqrt(max(1. - n.y*n.y, 0.)), .06), mu = dot(n, s), dist = hit.x;
  vec3 a = pow(TX(tA, uv).rgb, vec3(2.2)); float l = dot(a, vec3(.35, .45, .2)); float dust = smoothstep(.10, .30, l); vec3 alb = mix(vec3(.062, .043, .034), mix(vec3(.21, .088, .038), vec3(.40, .205, .095), smoothstep(.16, .42, l)), dust) * (.42 + 1.9 * l); alb = mix(alb, a * vec3(.62, .74, .85), .35); float ice = smoothstep(.45, .72, a.b) ; alb = mix(alb, vec3(.62, .58, .54), ice);
  // relief: slopes from mars_relief.webp (volcanoes, canyons, basins, 7 km craters and up), then finer craters and gullies as we come closer. Slopes are doubled, as every orbital mosaic does
  vec3 rl = TX(tC, uv).rgb; vec2 g2 = rl.rg * 2. - 1.004; vec2 slope = sign(g2) * pow(abs(g2), vec2(1.667)) * .30; float e = 1. / 2048.; vec3 W = vec3(.35, .45, .2); float hx = dot(TX(tA, uv + vec2(e, 0.)).rgb - TX(tA, uv - vec2(e, 0.)).rgb, W), hy = dot(TX(tA, uv + vec2(0., e)).rgb - TX(tA, uv - vec2(0., e)).rgb, W);
  float ep = .0016; float r0 = ridge(n), rx = ridge(normalize(n + east * ep)) - r0, ry = ridge(normalize(n + north * ep)) - r0; float high = smoothstep(.25, -.35, n.y + (texture(tN, uv * 2.).r - .5) * .7); float detail = clamp(2.2 - dist * .8, .0, 1.); vec4 k2 = vec4(0.), k3 = vec4(0.); if (detail > .02) { vec3 nw = n + (tri(n, 37.) - .5) * .0045 + (tri(n, 90.) - .5) * .0016; k2 = craters(nw + 3., 110., .25 + .55 * high); k3 = craters(nw + 7., 330., .30 + .45 * high); }
  vec3 cr = (k2.xyz * .36 + k3.xyz * .32) * detail * (.25 + .75 * high); cr -= n * dot(cr, n); vec3 N = normalize(n - (east * slope.x + north * slope.y) * 2.1 * (1. - .6 * ice) - (east * hx / max(cl, .3) + north * hy) * .25 - (east * rx + north * ry) * (.035 + .32 * detail) + cr);
  alb *= .86 + .28 * r0; alb *= 1. + (k2.w + k3.w) * .09 * high * detail; alb *= .90 + .10 * smoothstep(-.10, .06, -length(slope)) + .06 * smoothstep(.10, .5, length(slope)); vec3 S = sunTrans(n * 1.0003, s) * uE; float lam = max(mix(mu, dot(N, s), .92), 0.) * smoothstep(-.03, .05, mu); vec3 sky = uE * vec3(.022, .015, .010) * smoothstep(-.12, .3, mu); vec3 L = alb * (S * lam / 3.14159 * 1.18 + sky);
  // thin water-ice clouds: polar hood, afternoon clouds over the high volcanoes
  float w = tri(n + vec3(uT * .00002), 2.2).r * .6 + tri(n * vec3(1., 2.2, 1.), 5.).g * .4; float vol = 0.; { vec4 v[4]; v[0] = vec4(18.6, -134., .11, 1.); v[1] = vec4(1.6, -113., .07, .7); v[2] = vec4(-8.3, -120., .07, .8); v[3] = vec4(11.9, -104.5, .07, .7); for (int i = 0; i < 4; i++) { float a = v[i].x / 57.3, b = v[i].y / 57.3; vec3 q = vec3(cos(a) * cos(b), sin(a), -cos(a) * sin(b)); vol += exp(-pow(length(n - q - east * -.05) / v[i].z, 2.)) * v[i].w; } } float cw = smoothstep(.62, 1.15, w * .75 + .42 * smoothstep(.70, .98, n.y) + .20 * smoothstep(.55, .9, -n.y) + .45 * vol) * .8 * uClouds; L = mix(L, (S * max(mu, 0.) / 3.14159 * .75 + sky) * vec3(.93, .97, 1.), cw);
  vec3 T; vec3 I = air(vC, d, hit.x, s, 0., T); L = L * T + I * uE; o = vec4(min(max(L, 0.), vec3(100.)), 1.); }`;
const ROCK_F = `in vec3 vN; uniform float uRough;
void main(){ vec3 n = normalize(vN), s = normalize(vS), p = normalize(vP), v = normalize(vC - vP); vec2 uv = dirUv(p); grads(uv); vec3 east = normalize(cross(vec3(0,1,0), p)), north = cross(p, east); float e = 1. / 1440.; vec3 a = pow(TX(tA, uv).rgb, vec3(2.2)); float hx = TX(tA, uv + vec2(e, 0.)).r - TX(tA, uv - vec2(e, 0.)).r, hy = TX(tA, uv + vec2(0., e)).r - TX(tA, uv - vec2(0., e)).r;
  vec4 k = craters(p, 9., .5) * .7; vec4 k2 = craters(p + 5., 27., .6), k3 = craters(p + 9., 80., .7); vec3 cr = k.xyz + k2.xyz * .8 + k3.xyz * .6; cr -= p * dot(cr, p); float fine = tri(p, 7.).b - .5; n = normalize(n - (east * hx + north * hy) * uRough + cr * CRK); a *= 1. + fine * .22 + (k2.w + k3.w) * .10;
  float m = max(dot(n, s), 0.), nv = max(dot(n, v), .05); float ls = m / (m + nv) * 1.6; vec3 al = TINT; o = vec4(al * uE / 3.14159 * mix(m, ls * .8, .6) * smoothstep(-.02, .05, dot(normalize(vN), s)) + al * .0004 * uE, 1.); }`;
const LIMB_F = `${AIRG}
void main(){ vec3 d = normalize(vP - vC), s = normalize(vS); vec3 T; vec3 I = air(vC, d, 1e9, s, 0., T); float a = 1. - dot(T, vec3(.333)); o = vec4(min(I * uE, vec3(150.)), clamp(a, 0., 1.)); }`;

export function createPlanet(name = 'earth', opts = {}) {
  const p = { radius: 1, quality: 'high', clouds: 1, night: 1, atmosphere: 1, sunIntensity: 6, spin: 0, ...opts }, A = AIR[name], hi = p.quality !== 'low';
  const files = FILES[name], tex = files.map((f) => load(f)), sun = v3(opts.sunDir, [1, 0.3, 0.5]).normalize(); const N = load('noise.png').tex;
  const u = { uSun: U(sun), uE: U(p.sunIntensity), uT: U(0), uClouds: U(p.clouds), uNight: U(p.night), tA: U(tex[0].tex), tB: U(tex[1]?.tex), tC: U(tex[2]?.tex), tD: U(tex[3]?.tex), tN: U(N), tN3: U(load('noise3.bin').tex), uRough: U(name === 'moon' ? 1.2 : 2.0) };
  if (A) Object.assign(u, { uRay: U(new THREE.Vector3(...A.ray)), uMie: U(new THREE.Vector3(...A.mie)), uAbs: U(new THREE.Vector3(...A.abs)), uH: U(new THREE.Vector2(...A.h)), uTop: U(A.top), uG: U(A.g), uMs: U(A.ms), uAir: U(p.atmosphere) });
  const object3D = new THREE.Group(), body = new THREE.Group(); object3D.add(body); const mats = [], geos = [];
  const mk = (fs, o = {}) => { const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, vertexShader: VS, fragmentShader: HEAD + fs, defines: { STEPS: hi ? 14 : 8, CRK: name === 'moon' ? '.42' : '.30' }, ...o }); m.onBeforeCompile = noopCompile; mats.push(m); return m; };
  const mesh = (g, m) => { geos.push(g); const x = new THREE.Mesh(g, m); x.castShadow = x.receiveShadow = false; x.userData.noCollide = true; body.add(x); return x; };
  if (A) { mesh(new THREE.IcosahedronGeometry(1.0022, 24), mk(name === 'earth' ? EARTH_F : MARS_F)); const l = mesh(new THREE.IcosahedronGeometry(A.top + 0.002, 24), mk(LIMB_F, { transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, defines: { STEPS: hi ? 20 : 12 } })); l.renderOrder = -500; }
  else { const g = new THREE.IcosahedronGeometry(1, name === 'moon' ? 32 : 40);
    if (name !== 'moon') { const P = g.attributes.position, v = new THREE.Vector3(), ax = name === 'phobos' ? [1.18, 0.82, 0.97] : [1.1, 0.8, 0.9]; const st = new THREE.Vector3(-0.72, 0.18, -0.67).normalize(); const dips = [[st, 0.36, 0.16], [new THREE.Vector3(0.3, 0.8, 0.5).normalize(), 0.3, 0.06], [new THREE.Vector3(0.7, -0.4, 0.6).normalize(), 0.45, 0.07], [new THREE.Vector3(-0.2, -0.75, 0.6).normalize(), 0.35, 0.06]];
      for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).normalize(); let r = 1 + 0.045 * Math.sin(v.x * 3.1 + 1) * Math.sin(v.y * 3.7 + 2) + 0.03 * Math.sin(v.z * 5.3 + v.x * 4.1); for (const [c, w, k] of dips) { const a = v.angleTo(c) / w; r += a < 1 ? -k * (1 - a * a) : k * 0.25 * Math.exp(-(((a - 1.08) / 0.16) ** 2)); } v.multiplyScalar(r); P.setXYZ(i, v.x * ax[0], v.y * ax[1], v.z * ax[2]); }
      const M = new Map(); g.computeVertexNormals(); const nr = g.attributes.normal; for (let i = 0; i < P.count; i++) { const k = P.getX(i).toFixed(4) + P.getY(i).toFixed(4) + P.getZ(i).toFixed(4); const e = M.get(k) || [0, 0, 0]; e[0] += nr.getX(i); e[1] += nr.getY(i); e[2] += nr.getZ(i); M.set(k, e); } for (let i = 0; i < P.count; i++) { const e = M.get(P.getX(i).toFixed(4) + P.getY(i).toFixed(4) + P.getZ(i).toFixed(4)); const l = Math.hypot(...e); nr.setXYZ(i, e[0] / l, e[1] / l, e[2] / l); } }
    mesh(g, mk(ROCK_F.replace('TINT', name === 'moon' ? 'a * vec3(.42, .41, .39)' : 'a * vec3(.34, .29, .26) + .012'), { vertexShader: VS.replace('out vec3 vP', 'out vec3 vN; out vec3 vP').replace('vP = position;', 'vP = position; vN = normal;') })); }
  const api = { object3D, body, ready: Promise.all([...tex.map((x) => x.ready), load('noise.png').ready]), sunDir: sun, uniforms: u,
    update(dt, t) { u.uT.value = t; if (p.spin) body.rotation.y += p.spin * dt; },
    set(o) { Object.assign(p, o); if (o.sunDir) sun.copy(v3(o.sunDir)).normalize(); if (o.radius) object3D.scale.setScalar(o.radius); if (o.rotation) body.rotation.set(...o.rotation); u.uE.value = p.sunIntensity; u.uClouds.value = p.clouds; u.uNight.value = p.night; if (u.uAir) u.uAir.value = p.atmosphere; },
    face(lat, lon, dir) { const a = lat * Math.PI / 180, b = lon * Math.PI / 180, P = new THREE.Vector3(Math.cos(a) * Math.cos(b), Math.sin(a), -Math.cos(a) * Math.sin(b)), z = v3(dir).normalize(), up = new THREE.Vector3(0, 1, 0); const B = (f) => { const x = new THREE.Vector3().crossVectors(up, f).normalize(); return new THREE.Matrix4().makeBasis(x, new THREE.Vector3().crossVectors(f, x), f); }; body.quaternion.setFromRotationMatrix(B(z).multiply(B(P).transpose())); },
    dispose() { mats.forEach((m) => m.dispose()); geos.forEach((g) => g.dispose()); } };
  object3D.scale.setScalar(p.radius); if (opts.rotation) api.set({ rotation: opts.rotation }); return api;
}
