// The fire as the windows show it (used by entry.js). Nothing here is a cloud that stands outside: every line of sight is asked for its angle to one point, the knot, where the gas that left the rim of the shield closes again beyond the nose. All straight lines in the picture meet a little under it.
// Measured on films out of real capsules: veil and knot hardly flicker, the straight streaks are new in every picture, the torn wake beats at 2 to 4 a second.
import * as THREE from 'three';

export const HASH = `float h1(float n){ return fract(sin(n * 12.9898 + 4.1) * 43758.5453); } float h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float n1(float x, float s){ float i = floor(x), f = x - i; f = f * f * (3. - 2. * f); return mix(h2(vec2(i, s)), h2(vec2(i + 1., s)), f); } float n2(vec2 p){ vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + vec2(1.)), f.x), f.y); }`;

const FS = `precision highp float; precision highp sampler3D; layout(location = 0) out vec4 o;
in vec3 vP; in vec2 vG; in vec4 vE; // place in the hull, place on the pane in metres, distance to its four edges
uniform sampler3D tN; uniform vec3 uCam, uKd, uE1, uE2, uVeil, uCore, uEdge, uStrC, uShC, uFringe; uniform float uT, uTick, uCover, uS, uSoft, uHook, uStr, uSh, uTear, uFl, uFlV, uDirt, uDay, uOn, uPx;
${HASH}
// one layer of straight streaks: a wedge of angle each, thin at the point they come from, wide at the edge, all thrown anew with every tick
float streaks(float a, float th, float N, float seed, float density){ float c = a * N / 6.2832, i = floor(c), f = c - i, s = i * 7.31 + seed * 131.7 + uTick * 17.13, r = h1(s); if (r > density) return 0.;
  float x = (f - .5) / (.16 + .34 * h1(s + 1.)), t0 = .10 + .95 * h1(s + 2.) * h1(s + 5.), l = .09 + .30 * h1(s + 3.), u = (th - t0) / l; float w = max(.5 * th * 6.2832 / N, 1e-4); /* far from the point they come from a wedge would be a bar: it stays a thread */ x *= max(1., th * 1.9); // half a wedge in angle; thinner than a pixel: paler instead
  return exp(-x * x * 3.) * smoothstep(0., .35, u) * smoothstep(1., .45, u) * (.35 + .65 * h1(s + 4.)) * min(1., w / uPx) * step(abs(f - .5), .499); }
void main(){
  vec3 d = normalize(vP - uCam), L = vec3(0.); float cover = 0., glare = 0.;
  if (uOn > .5) {
    vec3 k = vec3(dot(d, uE1), dot(d, uE2), dot(d, uKd)); float th = atan(length(k.xy), k.z);
    vec3 p = vec3(k.x, k.y * .9976 + k.z * .0698, k.z * .9976 - k.y * .0698); float tp = atan(length(p.xy), p.z), a = atan(p.x, -p.y); // about the point 4 degrees under the knot; the seam of the angle lies towards the nose
    // ---- veil: fog without an edge, two to three times as bright towards the nose, combed very finely along the flow
    float comb = n1(a * 47., uTick) * .55 + n1(a * 113., uTick + 9.) * .45, broad = texture(tN, vec3(cos(a) * .5 + .5, sin(a) * .5, uT * .35)).r;
    float far = mix(1., .14, uTear); /* once it is torn the fire stands before the bow, and beside her the world comes back */ float v = mix(.42 * far, 1.55, exp(-th * mix(1.9, 2.5, uTear))); L += uVeil * v * uFlV * (1. + (comb - .5) * .13 * smoothstep(.02, .3, tp) * (1. - uSoft) + (broad - .5) * (.10 + .7 * uTear)); cover = uCover * mix(.8 * far, 1.15, exp(-th * 1.7));
    // ---- the knot: round towards us, open towards the nose; its shape turns over within a tenth or two of a second
    if (th < 1.25) { vec2 q = k.xy / max(k.z, .2), z = q / uS; vec3 w1 = texture(tN, vec3(z * .10 - vec2(0., uT * .6), uT * .5)).rgb - .5, w2 = texture(tN, vec3(z * .27 - vec2(.3, uT * 1.0), uT * .8 + .4)).rgb - .5; float len0 = length(z);
      vec2 zt = z + w1.xy * .75 * min(1., len0) - vec2(0., .9 * uTear); z += (w1.xy * (1.2 + .8 * uTear) + w2.xy * (.6 + .5 * uTear)) * (1. - .85 * uSoft) * smoothstep(-1.8, .9, z.y + uTear) * min(1., len0 * .6 + .2); float len = length(z), up = max(z.y, 0.), ww = 1. + (.24 + .30 * uTear) * up, r = z.y < 0. ? length(z * vec2(1., 1.12)) : length(vec2(abs(z.x) / ww, up * (.06 + .16 * uTear)));
      float lt = max(length(zt), .05), an = atan(zt.x, zt.y), ll = log(lt), sp = abs(an) + .62 * ll, sd = zt.x < 0. ? .31 : .74; // threads that come in from the sides and bend up into it
      float ha = texture(tN, vec3(sp * .42 + sd, ll * .16 - uT * .4, uT * .7)).g, hb = texture(tN, vec3(sp * 1.15 + sd, ll * .30 - uT * .6, uT * 1.1)).r, puff = texture(tN, vec3(z.x * .52 + .1, z.y * .34 - uT * 1.3, uT * .9)).b, bil = texture(tN, vec3(z.x * .21 + .6, z.y * .13 - uT * .7, uT * .55)).g, hair = smoothstep(.38, .76, ha * .5 + hb * .5);
      float dens = clamp(.5 + w1.z * 1.1 + w2.z * .8, 0., 1.), lick = mix(mix(dens, ha * .42 + hb * .58, .42), bil * .58 + puff * .42, uTear), soft = exp(-r * r * .55), hard = exp(-pow(max(r - (lick - .5) * (.5 + 1.1 * uTear), 0.) * .92, mix(4., 2.4, uTear))); // a bright middle that thins out, never a cut-out
      float body = mix(hard, soft, uSoft) * exp(-pow(len0 / mix(4.4, 2.3, uTear), 2.)); body *= mix(1., .16 + 1.4 * smoothstep(.36, .66, lick), uTear * (.55 + .45 * smoothstep(.2, 1.1, r))); float hot = smoothstep(.10, .95, body);
      float thr = hair * exp(-max(len - .8, 0.) * (.50 + .7 * uTear)) * smoothstep(2.9, 1.3, abs(an)) * smoothstep(.4, 1.1, len);
      float ring = pow(.5 + .5 * cos(6.2832 * (len * .62 - atan(z.x, -z.y) * .15 + w1.z * .9 + .1)), 9.) * exp(-pow((len - 1.35) * .9, 2.)) * smoothstep(.1, .9, len);
      float halo = .30 * (1. - .5 * uTear) * exp(-len * .75) + .07 * exp(-len * .20), fr = exp(-pow((r - 1.35) * 2.2, 2.)) * exp(-len * .75) * (1. - uSoft) * (1. - .85 * uTear);
      L += (mix(uEdge * 1.6, uCore, hot * hot) * body + uCore * ring * uHook * .40 + uEdge * (thr * (1. - uSoft) * (1. - .55 * uTear) + halo) + uFringe * fr) * uFl; cover = max(cover, min(1., body * 1.2)); }
    // ---- straight streaks: a burst, then few. They come in gusts, not evenly
    if (uStr > .002) { float g = .35 + 1.3 * smoothstep(.36, .66, texture(tN, vec3(cos(a) * .7, sin(a) * .7, uT * 1.3)).g), dn = .55 * uStr + .12; float s = streaks(a, tp, 170., 1., dn) * 1. + streaks(a + .07, tp, 96., 2., dn * .8) * .8 + streaks(a + .19, tp, 260., 3., dn) * .7; float hot = streaks(a + .03, tp, 74., 4., dn * .35); L += (uStrC * s + mix(uStrC, uEdge, .5) * hot * 1.5) * g * min(1., uStr * 1.6); }
    // ---- shafts: two, at fixed places by the rim; only their light jumps
    if (uSh > .002) for (int i = 0; i < 2; i++) { float a0 = i == 0 ? -1.22 : 1.02, fi = float(i), x = (a - a0) / (i == 0 ? .080 : .105); if (abs(x) > 4.) continue; float j = .30 + .70 * h1(uTick * 3.7 + fi * 57.), wj = .8 + .5 * h1(uTick * 5.1 + fi * 31.); x /= wj; float ln = n1(a * 150., uTick + fi) * .5 + n1(a * 46., uTick * 1.3 + fi) * .5, al = smoothstep(.09, .42, tp);
      vec3 c = mix(uShC, vec3(.62, .85, 1.) * dot(uShC, vec3(.42)), smoothstep(.45, .85, tp)) + vec3(-.12, .16, 0.) * uShC.g * smoothstep(.4, 1.6, x); L += max(c, 0.) * exp(-x * x * .8) * al * (.55 + .75 * ln) * (.45 + .55 * j) * 2.6 * uSh * smoothstep(1.5, .6, tp); }
    glare = dot(uVeil, vec3(.33)) * 1.2 * uFlV + dot(uCore, vec3(.33)) * uFl * (.10 * exp(-th * 3.2) + .004);
  }
  // ---- the glass: grains, hairlines, prints; and from this flight on a brown film, thickest at the rims, wiped along the flow
  vec2 g = vG; float e = min(min(vE.x, vE.y), min(vE.z, vE.w)), rimk = exp(-max(e, 0.) * 42.) + .5 * exp(-max(e, 0.) * 13.), light = glare + uDay * .30; vec3 tint = uOn > .5 ? normalize(uVeil + uCore * .02 + 1e-4) * 1.6 : vec3(.92, .84, .76);
  float fg = max(fwidth(g.x) + fwidth(g.y), 1e-5), film = n2(g * vec2(26., 5.)) * .5 + n2(g * vec2(70., 11.) + 7.) * .3 + n2(g * 9. + 3.) * .2; float gr = 0.; for (int i = 0; i < 2; i++) { float cs = i == 0 ? .011 : .027; vec2 c = floor(g / cs), f = g / cs - c; float r = h2(c + float(i) * 37.), R = (.05 + .16 * h2(c + 3.3)) * (i == 0 ? 1. : .7); if (r < .20 + .22 * uDirt) { float dd = length(f - .3 - .4 * vec2(h2(c + 9.1), h2(c + 5.7))) * cs, rr = R * cs, w = max(rr, fg * .5); gr += smoothstep(w, w * .3, dd) * rr * rr / (w * w) * (.4 + .6 * h2(c + 1.9)); } }
  float sc = 0.; for (int i = 0; i < 5; i++) { float fi = float(i), an = h1(fi + 2.) * 3.14159; vec2 dr = vec2(cos(an), sin(an)); float cs = .16 + .11 * h1(fi + 8.), u = dot(g, vec2(-dr.y, dr.x)) + .004 * sin(dot(g, dr) * (9. + 14. * h1(fi + 5.))), c = floor(u / cs), l = dot(g, dr) / .13 + h2(vec2(c, fi)) * 9., r = h2(vec2(floor(l), c * 3. + fi)); if (r > .42) continue; float x = abs(u - (c + .2 + .6 * h2(vec2(c, fi + 4.))) * cs), w = max(.00022, fg * .55); sc += smoothstep(w, 0., x) * .00022 / w * smoothstep(0., .2, fract(l)) * smoothstep(1., .6, fract(l)) * (.4 + .6 * h1(r * 91.)); }
  float haze = uDirt * (.030 + .085 * film * film * 2. + .26 * rimk * (.5 + film)); vec3 brown = mix(tint, vec3(.95, .62, .38), .45 * min(1., rimk)); L += tint * light * (gr * .55 + sc * .9) * (.35 + .65 * uDirt) + brown * light * haze; cover = 1. - (1. - clamp(cover, 0., .92)) * (1. - min(.6, haze * 1.5 + gr * .25 * uDirt));
  if (!(dot(L, vec3(1.)) < 1e4)) L = vec3(0.); o = vec4(clamp(L, 0., 60.), cover); }`;

// Flat panes out of the cabin's own glass: only the face that looks into the room, its outline measured so that the shader knows how far the rim is
export function paneGeometry(meshes, matrix, eye) {
  const P = [], G = [], E = [], I = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), t = new THREE.Vector3(), faces = new Map();
  for (const m of meshes) { const p = m.geometry.attributes.position, ix = m.geometry.index, mw = m.matrixWorld; for (let i = 0; i < ix.count; i += 3) { const T = [0, 1, 2].map((j) => new THREE.Vector3().fromBufferAttribute(p, ix.getX(i + j)).applyMatrix4(mw)); n.crossVectors(a.subVectors(T[1], T[0]), b.subVectors(T[2], T[0])); const A = n.length() / 2; if (A < 1e-8) continue; n.normalize(); if (n.dot(t.subVectors(eye, T[0]).normalize()) < 0.12) continue; const key = [n.x, n.y, n.z].map((x) => Math.round(x * 12)).join() + ',' + Math.round(n.dot(T[0]) * 25); let f = faces.get(key); if (!f) faces.set(key, (f = { A: 0, n: n.clone(), T: [] })); f.A += A; f.T.push(T); } }
  let seed = 0; for (const f of faces.values()) { if (f.A < 0.04) continue; seed++; const up = new THREE.Vector3(0, 1, 0).addScaledVector(f.n, -f.n.y).normalize(), rt = new THREE.Vector3().crossVectors(up, f.n), pts = new Map(), edges = new Map(), k = (v) => `${Math.round(v.x * 500)},${Math.round(v.y * 500)},${Math.round(v.z * 500)}`;
    for (const T of f.T) for (let j = 0; j < 3; j++) { const x = k(T[j]), y = k(T[(j + 1) % 3]), id = x < y ? x + '|' + y : y + '|' + x; pts.set(x, [T[j].dot(rt), T[j].dot(up)]); if (edges.has(id)) edges.delete(id); else edges.set(id, [x, y]); }
    let cx = 0, cy = 0; for (const [x, y] of pts.values()) { cx += x / pts.size; cy += y / pts.size; }
    // its four longest outer edges are its four sides, whatever the corners do
    const sides = [...edges.values()].map(([x, y]) => { const A = pts.get(x), B = pts.get(y), dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy) || 1; let nx = -dy / l, ny = dx / l, q = nx * A[0] + ny * A[1]; if (nx * cx + ny * cy < q) { nx = -nx; ny = -ny; q = -q; } return [l, nx, ny, q]; }).sort((x, y) => y[0] - x[0]).slice(0, 4); while (sides.length < 4) sides.push([0, 0, 0, -1]);
    for (const T of f.T) for (const v of T) { const x = v.dot(rt), y = v.dot(up); G.push(x - cx + seed * 3.7, y - cy); E.push(...sides.map((s) => s[1] * x + s[2] * y - s[3])); c.copy(v).applyMatrix4(matrix); P.push(c.x, c.y, c.z); I.push(I.length); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aG', new THREE.Float32BufferAttribute(G, 2)); g.setAttribute('aE', new THREE.Float32BufferAttribute(E, 4)); return g;
}
export function ballGeometry() { const g = new THREE.SphereGeometry(1, 24, 16), n = g.attributes.position.count; g.setAttribute('aG', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2)); g.setAttribute('aE', new THREE.Float32BufferAttribute(new Float32Array(n * 4).fill(1), 4)); return g; }

export function seatMaterial(u) {
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: 'in vec2 aG; in vec4 aE; uniform float uBall; uniform vec3 uCam; out vec3 vP; out vec2 vG; out vec4 vE; void main(){ vP = uBall > .5 ? uCam + position : position; vG = aG; vE = aE; gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 1.); }', fragmentShader: FS }); m.onBeforeCompile = () => {}; return m;
}
