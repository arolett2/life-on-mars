// The direction strip: a thin compass with a mark for the goal. On Earth, in the ship and in the city it is a quiet line at the top of the picture.
// On Mars it is part of the helmet: drawn on a curved shell in front of the eyes, inside the film pipeline, soft at the edges, with the suit's own readings.
// Three kinds of marks: the goal of the story (amber), a place the player chose on the map (pale blue), and the nearest places nobody has seen yet (small dots; the name shows when you look that way).
// With it comes a small round map, turned the way you look, cut from the same plans as the big one: a corner of the picture on Earth and in the city, part of the helmet display on Mars.
// Modes: off, quiet (some seconds when the goal changes, on Tab, or when the player seems lost), always. Until the player picks one: always on Mars, quiet elsewhere.
import * as THREE from 'three';
import { plan, tint } from './map/draw.js';
const FONT = '"Oswald","DIN Condensed","Arial Narrow",Arial,sans-serif', TAU = Math.PI * 2, DEG = Math.PI / 180, SHOW = 9;
const wrap = (a) => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; }, clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
export const metres = (d) => (d >= 1000 ? (d / 1000).toFixed(1) + ' km' : (d > 200 ? Math.round(d / 10) * 10 : d > 50 ? Math.round(d / 5) * 5 : Math.max(1, Math.round(d))) + ' m');
const NAMES = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

// Names must not run into each other: the first ones keep their line, later ones move down a line, or stay silent.
function rows(L, lines) { const put = []; for (const m of L) { m.row = 0; if (!m.w) continue; while (m.row < lines && put.some((q) => q.row === m.row && Math.abs(q.at - m.at) < (q.w + m.w) / 2)) m.row++; if (m.row >= lines) { m.quiet = true; m.w = 0; m.row = 0; } else put.push(m); } return L; }

// ---- helmet: three strips on a shell one metre in front of the eyes. Angles in radians; the shell sags towards its ends like the rim of a visor.
const VERT = `uniform float uC, uW, uPhi, uH, uSag; varying vec2 vUv; varying float vA;
void main(){ vUv = uv; float a = uC + (uv.x - .5) * uW, p = uPhi - uSag * a * a + (uv.y - .5) * uH; vA = a; gl_Position = projectionMatrix * modelViewMatrix * vec4(sin(a) * cos(p), sin(p), -cos(a) * cos(p), 1.); }`;
const FRAG = `uniform sampler2D tM; uniform float uYaw, uOn, uTape, uFlick, uSoft; uniform vec3 uCol, uCol2; varying vec2 vUv; varying float vA;
void main(){ float e = smoothstep(.22, .47, abs(vA)), soft = e * uSoft; vec2 t, h; float k;
  if (uTape > .5) { t = texture2D(tM, vec2((vA - uYaw) / 6.2831853, vUv.y), soft).rg; h = texture2D(tM, vec2((vA - uYaw) / 6.2831853, vUv.y), soft + 3.2).rg; k = 1. - smoothstep(.30, .455, abs(vA)); } else { t = texture2D(tM, vUv, soft).rg; h = texture2D(tM, vUv, soft + 3.2).rg; k = 1. - .25 * e; }
  float a = clamp(max(t.r, t.g), 0., 1.) * k * uOn; vec3 c = mix(uCol, uCol2, step(t.r, t.g)); float d = clamp((h.r + h.g) * 1.5, 0., 1.) * k * uOn; gl_FragColor = vec4(c * a * uFlick, max(a * .8, d * .42)); }`;
// the small map hangs flat in the lower left of the visor, leaning a little with the glass
const DISCV = `uniform vec2 uAt; uniform float uS; varying vec2 vUv;
void main(){ vUv = uv; vec2 l = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(vec3(uAt + l * uS, -1.) * (1. - .05 * l.x - .03 * l.y), 1.); }`;
const DISC = `uniform sampler2D tM; uniform vec2 uPos; uniform float uYaw, uR, uOn, uFlick, uFace; uniform vec3 uCol, uCol2, uMk[7]; uniform vec2 uWay[7]; uniform float uWays; varying vec2 vUv;
float ln(vec2 q, vec2 a, vec2 b){ vec2 d = b - a; return length(q - a - d * clamp(dot(q - a, d) / max(dot(d, d), 1e-6), 0., 1.)); }
float dia(vec2 q, float r, float w){ return 1. - smoothstep(r - w, r + w, abs(q.x) + abs(q.y)); }
void main(){ vec2 q = (vUv * 2. - 1.) * 1.06; float r = length(q), w = max(max(fwidth(q.x), fwidth(q.y)), .004), c = cos(uYaw), s = sin(uYaw); if (r > 1.06) discard;
  vec2 d = vec2(q.x, -q.y), p = uPos + vec2(c * d.x + s * d.y, -s * d.x + c * d.y) * uR, uv = (p + vec2(600., 440.)) / vec2(1200., 840.); uv.y = 1. - uv.y;
  float in1 = 1. - smoothstep(.93, 1., r), ok = step(0., uv.x) * step(uv.x, 1.) * step(0., uv.y) * step(uv.y, 1.); vec2 t = texture2D(tM, uv).rg * ok * in1; vec3 a = uCol * (t.r * .34 + t.g * .8); float k = max(t.r * .34, t.g * .8);
  float rim = 1. - smoothstep(w, w * 2.2, abs(r - 1.)); a += uCol * rim * .32; k = max(k, rim * .32);
  for (int i = 0; i < 6; i++) { if (float(i) >= uWays) break; float f = (1. - smoothstep(.008, .008 + w * 1.5, ln(q, uWay[i], uWay[i + 1]))) * in1 * .8; a = mix(a, uCol2 * .9, f); k = max(k, f); }
  vec2 n = q - vec2(s, c) * .86; float nt = (1. - smoothstep(0., w * 1.5, min(max(abs(abs(n.x) - .04) - .006, abs(n.y) - .058), max(abs(dot(n, vec2(.82, .572))) - .008, max(abs(n.y) - .058, abs(n.x) - .046))))); a = mix(a, uCol * 1.2, nt); k = max(k, nt);                      // N
  for (int i = 0; i < 7; i++) { vec3 m = uMk[i]; if (m.z < .5) continue; vec2 e = q - m.xy; float f; vec3 o = uCol; if (m.z < 1.5) { f = 1. - smoothstep(.055, .055 + w * 2., length(e)); o = uCol2; } else if (m.z < 2.5) f = dia(e, .085, w * 1.5); else if (m.z < 3.5) f = dia(e, .058, w * 1.5) * .75; else f = (1. - smoothstep(.05, .05 + w, abs(e.x))) * (1. - smoothstep(.03, .03 + w, abs(e.y))) * .7; a = mix(a, o * 1.1, f); k = max(k, f); }
  float cf = cos(uFace), sf = sin(uFace); vec2 g = vec2(cf * q.x + sf * q.y, -sf * q.x + cf * q.y); float you = 1. - smoothstep(0., w * 1.5, max(-g.y - .07, dot(vec2(abs(g.x), g.y - .1), vec2(.915, .404)))); a = mix(a, vec3(1.6, 1.9, 1.95), you); k = max(k, you);
  gl_FragColor = vec4(a * uOn * uFlick, max(k * .85, in1 * .34) * uOn); }`;
const turn = (dx, dz, a) => { const c = Math.cos(a), s = Math.sin(a); return [dx * c - dz * s, dx * s + dz * c]; }; // from the map to a picture with the view upwards (y down)
// where the way leaves the small map: the mark of a goal further off sits there
const edge = (a, way, R, ok = () => true) => { let p = a; for (const q of way) { if (!ok(q)) break; if (Math.hypot(q.x - a.x, q.z - a.z) > R) { let lo = 0, hi = 1; for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if (Math.hypot(p.x + (q.x - p.x) * m - a.x, p.z + (q.z - p.z) * m - a.z) > R) hi = m; else lo = m; } return [p.x + (q.x - p.x) * lo, p.z + (q.z - p.z) * lo]; } p = q; } return [p.x, p.z]; };
const cnv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const tex = (c, rep) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; if (rep) t.wrapS = THREE.RepeatWrapping; return t; };

class Helmet {
  constructor(engine) {
    this.group = new THREE.Group(); this.group.name = 'helmet_display'; this.group.visible = false; engine.camera.add(this.group); const geo = new THREE.PlaneGeometry(1, 1, 40, 1);
    const strip = (map, u) => { const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { tM: { value: map }, uYaw: { value: 0 }, uOn: { value: 0 }, uTape: { value: 0 }, uFlick: { value: 1 }, uSoft: { value: 2.2 }, uSag: { value: 0.26 }, uC: { value: 0 }, uW: { value: 1 }, uPhi: { value: 0.35 }, uH: { value: 0.05 }, uCol: { value: new THREE.Color(1.05, 1.75, 1.9) }, uCol2: { value: new THREE.Color(2.9, 1.35, 0.22) }, ...u } })); m.frustumCulled = false; m.renderOrder = 9999; m.material.onBeforeCompile = () => {}; this.group.add(m); return m.material.uniforms; };
    // the whole compass is one long strip, drawn once; turning the head only moves it
    const tape = cnv(8192, 96), g = tape.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 8192, 96); g.fillStyle = '#f00'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    for (let i = -1; i <= 72; i++) { const x = i * 8192 / 72, d = i * 5, big = d % 45 === 0, mid = d % 15 === 0; g.globalAlpha = big ? 1 : mid ? 0.8 : 0.5; g.fillRect(x - (big ? 1.7 : 1.2), 0, big ? 3.4 : 2.4, big ? 30 : mid ? 22 : 12); const n = ((d % 360) + 360) % 360; if (big) { g.font = `500 40px ${FONT}`; g.fillText(NAMES[n / 45], x, 76); } else if (mid) { g.font = `400 26px ${FONT}`; g.globalAlpha = 0.65; g.fillText(String(n).padStart(3, '0'), x, 70); } }
    g.globalAlpha = 0.45; g.fillRect(0, 0, 8192, 1.6);
    this.phi = 0.372; this.tape = strip(tex(tape, true), { uTape: { value: 1 }, uW: { value: 0.94 }, uH: { value: 8192 ? 96 / 8192 * TAU : 0 } }); this.tape.uPhi.value = this.phi;
    this.lab = [0, 1, 2, 3].map(() => { const c = cnv(512, 160), t = tex(c), u = strip(t, { uW: { value: 0.262 }, uH: { value: 0.0819 }, uPhi: { value: this.phi - 0.083 }, uSoft: { value: 0.9 } }); return { c, t, u, s: '' }; });
    const dc = cnv(64, 64), dg = dc.getContext('2d'); dg.fillStyle = '#000'; dg.fillRect(0, 0, 64, 64); dg.fillStyle = '#f00'; dg.beginPath(); dg.moveTo(32, 12); dg.lineTo(50, 32); dg.lineTo(32, 52); dg.lineTo(14, 32); dg.fill(); const dt = tex(dc); this.dots = [0, 1, 2].map(() => strip(dt, { uW: { value: 0.026 }, uH: { value: 0.026 }, uPhi: { value: this.phi + 0.052 }, uSoft: { value: 0.6 } }));
    this.side = [-1, 1].map((k) => { const c = cnv(512, 160), t = tex(c), u = strip(t, { uW: { value: 0.262 }, uH: { value: 0.0819 }, uPhi: { value: this.phi - 0.072 }, uC: { value: k * 0.355 }, uSoft: { value: 1.3 } }); return { c, t, u, s: '', k }; }); void geo;
  }
  write(o, s, draw) { if (o.s === s) return; o.s = s; const g = o.c.getContext('2d'); g.globalAlpha = 1; g.fillStyle = '#000'; g.fillRect(0, 0, o.c.width, o.c.height); draw(g, o.c.width, o.c.height); o.t.needsUpdate = true; }
  // the small map: contours and road round the player, seen through the same visor
  disc(url, road) {
    const e = plan(url); if (this.map || !e.ok) return; const w = 1020, h = 714, c = cnv(w, h), g = c.getContext('2d', { willReadFrequently: true }), k = w / 1200; g.drawImage(e.im, 0, 0, e.im.width / 2, e.im.height, 0, 0, w, h); const im = g.getImageData(0, 0, w, h); for (let i = 0; i < im.data.length; i += 4) im.data[i + 1] = im.data[i + 2] = 0; g.putImageData(im, 0, 0);
    g.globalCompositeOperation = 'lighter'; g.strokeStyle = '#0f0'; g.lineWidth = 2.4; g.lineJoin = 'round'; g.beginPath(); road.forEach(([x, z], i) => (i ? g.lineTo((x + 600) * k, (z + 440) * k) : g.moveTo((x + 600) * k, (z + 440) * k))); g.stroke();
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ vertexShader: DISCV, fragmentShader: DISC, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { tM: { value: tex(c) }, uOn: { value: 0 }, uFlick: { value: 1 }, uAt: { value: new THREE.Vector2() }, uS: { value: 0.15 }, uWay: { value: Array.from({ length: 7 }, () => new THREE.Vector2()) }, uWays: { value: 0 }, uPos: { value: new THREE.Vector2() }, uYaw: { value: 0 }, uR: { value: 130 }, uFace: { value: 0 }, uMk: { value: Array.from({ length: 7 }, () => new THREE.Vector3()) }, uCol: { value: new THREE.Color(1.05, 1.75, 1.9) }, uCol2: { value: new THREE.Color(2.9, 1.35, 0.22) } } })); m.frustumCulled = false; m.renderOrder = 9998; m.onBeforeRender = (r, sc, cam) => { const v = Math.tan(cam.fov * DEG / 2), S = 0.215 * v, u = m.material.uniforms; u.uS.value = S; u.uAt.value.set(-(v * cam.aspect - S * 1.42), -(v - S * 1.42)); m.material.uniformsNeedUpdate = true; }; this.group.add(m); this.map = m;
  }
  around(on, a, dots, lead) {
    const m = this.map; if (!m) return; m.visible = on > 0.004; const u = m.material.uniforms; u.uOn.value = on * 0.8; u.uPos.value.set(a.x, a.z); u.uYaw.value = a.look; u.uFace.value = a.yaw - a.look; const want = a.driving ? 210 : 130; u.uR.value += (want - u.uR.value) * 0.04;
    u.uMk.value.forEach((v, i) => { const d = dots[i]; if (!d) return v.set(0, 0, 0); const [x, y] = turn(d.x - a.x, d.z - a.z, a.look), r = Math.hypot(x, y) / u.uR.value, k = r > 0.9 ? 0.9 / r : 1; if (r > 0.9 && d.kind > 2) return v.set(0, 0, 0); v.set(x / u.uR.value * k, -y / u.uR.value * k, d.kind); });
    let n = 0; if (lead) for (const p of [a, ...lead.way]) { const [x, y] = turn(p.x - a.x, p.z - a.z, a.look), v = u.uWay.value[n++]; v.set(x / u.uR.value, -y / u.uR.value); if (n > 6 || v.length() > 1) break; } u.uWays.value = Math.max(0, n - 1);
  }
  update(dt, t, on, a, L, suit) {
    this.group.visible = on > 0.004; if (!this.group.visible) return; const fl = 1 + 0.02 * Math.sin(t * 9.1) * Math.sin(t * 2.3); for (const u of [this.tape, ...this.dots, ...this.lab.map((l) => l.u), ...this.side.map((l) => l.u)]) { u.uOn.value = on * 0.8; u.uFlick.value = fl; } this.tape.uYaw.value = a.look; // turning left raises yaw and lowers the heading
    const lim = 0.30, near = (m) => clamp(m.off, -lim, lim); for (const m of L) { m.at = near(m); m.w = m.quiet || m.kind === 3 && Math.abs(m.off) > 0.09 ? 0 : 0.2; } rows(L, 2); const said = L.filter((m) => m.w), dots = L.filter((m) => m.kind === 3 && Math.abs(m.off) < 0.4);
    this.dots.forEach((u, i) => { const m = dots[i]; if (!m) { u.uOn.value = 0; return; } u.uC.value = m.off; u.uOn.value *= m.w ? 1 : 0.6; });
    this.lab.forEach((l, i) => { const m = said[i]; if (!m) { l.u.uOn.value = 0; return; } const edge = Math.abs(m.off) > lim && m.kind < 3 ? Math.sign(m.off) : 0, col = m.kind === 1 ? '#0f0' : '#f00'; l.at = m.at; l.u.uC.value = m.at; l.u.uPhi.value = this.phi - 0.083 - m.row * 0.062; if (m.kind === 3) l.u.uOn.value *= 0.7;
      this.write(l, [m.a, m.b, edge, m.lift, m.kind].join('|'), (g, W) => { g.fillStyle = col; g.beginPath(); const x = W / 2; if (edge) { g.moveTo(x + edge * 20, 17); g.lineTo(x - edge * 4, 4); g.lineTo(x - edge * 4, 30); } else if (m.kind === 1) { g.moveTo(x, 4); g.lineTo(x + 13, 28); g.lineTo(x - 13, 28); } else if (m.kind === 2) { g.moveTo(x, 2); g.lineTo(x + 12, 16); g.lineTo(x, 30); g.lineTo(x - 12, 16); } g.fill(); g.textAlign = 'center'; g.font = `500 38px ${FONT}`; g.fillText(m.a, x, 74, W - 8); if (m.b) { g.font = `400 28px ${FONT}`; g.globalAlpha = 0.75; g.fillText(m.b, x, 112, W - 8); } }); });
    const S = [[['AIR', suit.air], ['SUIT', suit.press]], [['OUTSIDE', suit.temp], ['', suit.out]]]; this.side.forEach((l, i) => { const n = this.lab.some((q, j) => said[j] && Math.abs(q.u.uC.value - l.u.uC.value) < 0.24) ? 0 : 1; l.k2 = lerp(l.k2 ?? 1, n, Math.min(1, dt * 5)); l.u.uOn.value *= 0.8 * l.k2; // a mark at the edge wins over the readings
      this.write(l, JSON.stringify(S[i]), (g, W) => { g.fillStyle = '#f00'; S[i].forEach(([n_, v], k) => { const y = 46 + k * 46; g.font = `500 34px ${FONT}`; g.textAlign = 'left'; g.globalAlpha = 0.95; const w = g.measureText(v).width; g.font = `400 26px ${FONT}`; const q = n_ ? g.measureText(n_).width + 12 : 0, x0 = W / 2 - (w + q) / 2; g.globalAlpha = 0.65; if (n_) g.fillText(n_, x0, y); g.globalAlpha = 0.95; g.font = `500 34px ${FONT}`; g.fillText(v, x0 + q, y); }); }); });
  }
}

export class Hud {
  constructor(ctx, guide, root) {
    this.ctx = ctx; this.guide = guide; this.box = document.createElement('div'); this.box.className = 'strip'; this.cv = cnv(2, 2); this.box.append(this.cv); root.append(this.box); this.g = this.cv.getContext('2d'); this.mini = new Mini(root);
    this.mode = ctx.store.get('strip', null); this.on = 0; this.left = 0; this.seen = { c: 0, l: 0 }; this.sig = ''; this.air = 8; this.temp = null; this.sec = 0; this.suit = { air: '', press: '', temp: '', out: '' };
  }
  setMode(m) { this.mode = m; this.ctx.store.set('strip', m); }
  effective() { return this.mode || (this.guide.id === 'mars' ? 'always' : 'quiet'); }
  enter(id) { this.left = 0; this.on = 0; this.sig = ''; this.seen = { c: this.guide.changed, l: this.guide.lostAt }; if (id === 'mars') { this.air = 7.9; this.temp = null; } this.blank(); }
  blank() { this.box.style.opacity = 0; this.mini.show(0); if (this.helmet) this.helmet.group.visible = false; } // the menu or the map lies over the picture
  ask() { this.left = SHOW; } // Tab
  free() { const { ctx } = this, i = ctx.instance, p = ctx.player, ui = ctx.ui; return !!(i && this.guide.place && !ctx.isBusy() && !ui.docOpen && !ui.choosing && !ctx.story.talking && !i.cut?.on && !i.rover?.view?.on && (this.guide.at.driving || p.controller == null && (p.mode === 'walk' || p.mode === 'float'))); }

  _suit(dt, t) { // air by the hour, faster when running, topped up by the rover's own bottles; the cold follows the sun down
    const { player, instance } = this.ctx, drive = this.guide.at.driving, v = Math.hypot(player.vel.x, player.vel.z); this.work = lerp(this.work || 0, drive ? 0 : clamp(v / 4.4, 0, 1), Math.min(1, dt * 0.12)); this.air = drive ? Math.min(8, this.air + dt * 0.0022) : Math.max(1.5, this.air - dt / 3600 * (0.9 + 1.5 * this.work));
    const el = instance.terrain?.uniforms?.uSunEl?.value ?? 0.29, want = lerp(-71, -33, clamp((el - 0.1) / 0.2, 0, 1)) + 0.9 * Math.sin(t * 0.021) + 0.5 * Math.sin(t * 0.0131 + 2); this.temp = this.temp == null ? want : lerp(this.temp, want, Math.min(1, dt * 0.05));
    this.sec -= dt; if (this.sec > 0) return; this.sec = 1; const m = Math.floor(this.air * 60 + 1e-6); this.suit = { air: `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`, press: (29.6 - 0.25 * this.work + 0.08 * Math.sin(t * 0.043)).toFixed(1) + ' kPa', temp: `−${Math.abs(Math.round(this.temp))} °C`, out: (0.636 + 0.004 * Math.sin(t * 0.017) + (this.temp + 33) * 0.0004).toFixed(2) + ' kPa' };
  }

  update(dt, t) {
    const G = this.guide; if (!G.place) return this.blank();
    if (G.id === 'mars') this._suit(dt, t); const mode = this.effective(), free = this.free(), lift = this.ctx.instance?.lift;
    if (G.changed !== this.seen.c || G.lostAt !== this.seen.l) { this.seen = { c: G.changed, l: G.lostAt }; this.left = Math.max(this.left, SHOW); } if (free) this.left -= dt;
    const want = free && !this.ctx.instance?.hush?.() && mode !== 'off' && (mode === 'always' || this.left > 0) ? 1 : 0; this.on = want > this.on ? Math.min(1, this.on + dt * 2.2) : Math.max(0, this.on - dt * (free ? 1.1 : 5)); void lift;
    const a = G.look(), L = [], here = G.place.float ? 0.9 : 1.6, face = (m) => { const d = Math.hypot(m.x - a.x, m.z - a.z); return m.lift || d < 0.3 ? 0 : -wrap(Math.atan2(-(m.x - a.x), -(m.z - a.z)) - a.look); };
    if (this.on > 0) { const say = (m, kind) => ({ kind, off: face(m), lift: m.lift, a: m.lift ? `${m.label}, ${m.lift > 0 ? 'going up' : 'going down'}` : m.left < here ? `${m.label}, here` : `${m.label}  ${metres(m.left)}`, b: m.via ? 'via ' + m.via : m.by || '' }); L.push(...G.marks.slice(0, 2).map((m) => say(m, 1))); 
      if (L.length === 2 && Math.abs(clamp(L[0].off, -0.7, 0.7) - clamp(L[1].off, -0.7, 0.7)) < 0.42) { if (L[0].b && L[0].b === L[1].b || Math.abs(L[0].off - L[1].off) < 0.2) L[0].a += '   ' + L[1].a; L.length = 1; } // two goals behind the same door share one mark
      if (G.led) L.push(say(G.led, 2)); L.push(...G.spots.map((m) => say(m, 3)).sort((p, q) => Math.abs(p.off) - Math.abs(q.off))); }
    const dots = [...G.marks.slice(0, 2).map((m) => [m, 1]), ...(G.led ? [[G.led, 2]] : []), ...G.spots.map((m) => [m, 3])].map(([m, kind]) => { const e = m.goal.pos; return { kind, x: e[0], z: e[1], y: e[2], to: m }; });
    if (G.id === 'mars') { this.helmet ||= new Helmet(this.ctx.engine); const H = this.helmet, R = this.ctx.instance.rover; H.disc(this.ctx.assetURL('maps/mars.webp'), G.road); H.update(dt, t, this.on, a, L, this.suit); const see = H.map?.material.uniforms.uR.value * 0.9 || 100; for (const d of dots) if (d.kind < 3 && Math.hypot(d.x - a.x, d.z - a.z) > see) [d.x, d.z] = edge(a, d.to.way, see); if (R && !a.driving) dots.push({ kind: 4, x: R.pos.x, z: R.pos.z }); H.around(this.on, a, dots, G.marks[0]); this.box.style.opacity = 0; this.mini.show(0); return; }
    if (this.helmet) this.helmet.group.visible = false; this.box.style.opacity = this.on.toFixed(2); this.mini.show(this.on); if (this.on > 0) { this._strip(a.look, L); this.mini.update(G, a, dots, this.ctx); }
  }
  // The tape is drawn once per place and only slides; the marks are elements that only move. Redrawing it on every turn of the head cost 5 ms a frame.
  _strip(yaw, L) {
    const W = Math.round(Math.min(620, innerWidth * 0.46)), span = 120 * DEG, k = W / span, names = this.guide.place.compass, sig = W + '|' + (names || ''), H = 36; if (sig !== this.sig) { this.sig = sig; const px = Math.min(2, devicePixelRatio || 1), c = this.cv, full = Math.ceil(TAU * k + W), g = this.g; c.width = full * px; c.height = H * px; c.style.width = full + 'px'; this.box.style.width = W + 'px'; g.setTransform(px, 0, 0, px, 0, 0); g.shadowColor = 'rgba(0,0,0,.95)'; g.shadowBlur = 6; g.shadowOffsetY = 1; g.textAlign = 'center'; g.fillStyle = '#f3e9df';
      for (let d = -60; d <= 420; d += 5) { const n = (d + 360) % 360, x = W / 2 + d * DEG * k, big = names ? n % 90 === 0 : n % 45 === 0, mid = n % 15 === 0; g.globalAlpha = big ? 1 : mid ? 0.85 : 0.5; g.fillRect(x - 0.6, 4, 1.2, big ? 10 : mid ? 7 : 4); if (big) { g.font = `500 14px ${FONT}`; g.fillText(names ? names[n / 90] : NAMES[n / 45], x, 30); } } }
    const head = ((-yaw % TAU) + TAU) % TAU; this.cv.style.transform = `translateX(${(-head * k).toFixed(1)}px)`;
    this.tags ||= [0, 1, 2, 3, 4, 5].map(() => { const e = document.createElement('div'); e.innerHTML = '<svg width="16" height="16" viewBox="-8 -8 16 16"><path/></svg><p><b></b><i></i></p>'; this.box.append(e); return { e, p: e.querySelector('path'), l: e.querySelector('p'), a: e.querySelector('b'), b: e.querySelector('i'), s: '', w: 0 }; });
    const half = span / 2, lim = half * 0.8; this.tags.forEach((t, i) => { const m = L[i], show = !!m && !(m.kind === 3 && Math.abs(m.off) > half * 0.9); if (t.show !== show) { t.show = show; t.e.style.display = show ? '' : 'none'; } if (!show) { if (m) m.w = 0; return; } const e = m.kind < 3 && Math.abs(m.off) > lim ? Math.sign(m.off) : 0, sg = [m.a, m.b, e, m.lift, m.kind].join('|');
      if (sg !== t.s) { t.s = sg; t.e.className = 'k' + m.kind; t.a.textContent = m.a; t.b.textContent = m.b; t.p.setAttribute('d', m.lift ? (m.lift > 0 ? 'M0-6 6 5-6 5z' : 'M0 6 6-5-6-5z') : e ? (e > 0 ? 'M7 0-4-6-4 6z' : 'M-7 0 4-6 4 6z') : m.kind === 1 ? 'M0 5 5-5-5-5z' : m.kind === 2 ? 'M0 6 5 0 0-6-5 0z' : 'M0 3.5 3.5 0 0-3.5-3.5 0z'); t.w = t.l.offsetWidth; }
      m.x = W / 2 + (m.kind < 3 ? clamp(m.off, -lim, lim) : m.off) * k; const room = Math.max(0, W / 2 - t.w / 2 - W * 0.05); m.at = W / 2 + clamp(m.x - W / 2, -room, room); m.w = m.kind === 3 && Math.abs(m.off) > 0.12 ? 0 : t.w + 14; }); // the whole name stays inside the part that can be seen
    rows(L, 2); this.tags.forEach((t, i) => { const m = L[i]; if (!t.show) return; t.e.style.transform = `translateX(${m.x.toFixed(1)}px)`; const q = `translate(-50%,0) translate(${(m.at - m.x).toFixed(1)}px,${m.row * 34}px)`; if (t.q !== q) t.l.style.transform = t.q = q; const v = m.w ? '' : 'hidden'; if (t.v !== v) t.l.style.visibility = t.v = v; });
  }
}

// The small map on Earth and in the city. The plan is drawn once for each place; afterwards it only slides and turns.
const CUTS = { earth: [{ f: 'earth_arm', r: [-26, -198, 6, -178], see: 12, up: 40 }, { f: 'earth_hall', r: [-21, -25, 33, 3], see: 13 }, { f: 'earth', r: [-48, -210, 48, 10], see: 34 }], city: [{ f: 'city', r: [-37, -123, 37, 14], see: 21 }] }, RAD = 84;
class Mini {
  constructor(root) { const b = this.box = document.createElement('div'); b.className = 'mini'; b.innerHTML = '<div class="turn"></div><svg viewBox="-84 -84 168 168"><polyline/><g></g><path class="you" d="M0-9 6 7 0 3.5-6 7z"/><text>N</text></svg>'; root.append(b); this.turn = b.firstChild; this.way = b.querySelector('polyline'); this.g = b.querySelector('g'); this.n = b.querySelector('text'); this.sheets = {}; this.on = -1;
    this.d = Array.from({ length: 6 }, () => { const e = document.createElementNS('http://www.w3.org/2000/svg', 'path'); this.g.append(e); return { e, k: -1 }; }); }
  show(v) { if (v === this.on) return; this.on = v; this.box.style.opacity = v.toFixed(2); this.box.style.visibility = v > 0 ? '' : 'hidden'; }
  sheet(c, url) { const S = this.sheets[c.f] ||= { e: plan(url) }; if (S.cv || !S.e.ok) return S.cv && S; const k = RAD / c.see, w = (c.r[2] - c.r[0]) * k, h = (c.r[3] - c.r[1]) * k, t = tint(S.e, 'mini', (i, n, o) => { o[0] = 243; o[1] = 233; o[2] = 223; o[3] = i > 0.03 ? Math.min(1, i * 1.7) * 235 : n * 60; }), q = S.cv = cnv(Math.ceil(w * 2), Math.ceil(h * 2)), g = q.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(t, 0, 0, q.width, q.height); q.style.width = w + 'px'; q.style.height = h + 'px'; S.k = k; this.turn.append(q); return S; }
  update(G, a, dots, ctx) {
    const list = CUTS[G.id]; if (!list) return this.show(0); const c = list.find((l) => (l.up ? a.y > l.up : a.y < 40 && a.x > l.r[0] && a.x < l.r[2] && a.z > l.r[1] && a.z < l.r[3])) || list[list.length - 1], S = this.sheet(c, ctx.assetURL(`maps/${c.f}.webp`)); if (!S) return this.show(0);
    if (this.cur !== S) { if (this.cur) this.cur.cv.style.display = 'none'; this.cur = S; S.cv.style.display = ''; } const k = S.k; S.cv.style.transform = `rotate(${a.look.toFixed(4)}rad) translate(${((c.r[0] - a.x) * k).toFixed(1)}px,${((c.r[1] - a.z) * k).toFixed(1)}px)`;
    const P = (p) => turn((p.x - a.x) * k, (p.z - a.z) * k, a.look), lead = G.led || G.marks[0], same = (p) => (p.y > 40) === (a.y > 40), pts = lead ? [{ x: a.x, z: a.z, y: a.y }, ...lead.way].filter(same).map((p) => P(p).map((v) => v.toFixed(1)).join()) : []; this.way.setAttribute('points', pts.length > 1 ? pts.join(' ') : ''); this.way.setAttribute('class', G.led ? 'k2' : 'k1');
    this.d.forEach((o, i) => { const d = dots[i]; let [x, y] = d ? P(d) : [0, 0], r = Math.hypot(x, y), out = d && (r > RAD - 8 || !same(d)); if (out && d.kind < 3) { const e = edge(a, d.to.way, (RAD - 9) / k, same); [x, y] = P({ x: e[0], z: e[1] }); } const kind = !d || out && d.kind === 3 ? 0 : d.kind; if (o.k !== kind) { o.k = kind; o.e.setAttribute('class', 'k' + kind); o.e.setAttribute('d', ['', 'M0-5.5A5.5 5.5 0 1 1 0 5.5 5.5 5.5 0 1 1 0-5.5', 'M0-7 6 0 0 7-6 0z', 'M0-4.5 4.5 0 0 4.5-4.5 0z'][kind]); } if (kind) o.e.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`); });
    this.n.setAttribute('x', (Math.sin(a.look) * (RAD - 9)).toFixed(1)); this.n.setAttribute('y', (-Math.cos(a.look) * (RAD - 9) + 4).toFixed(1));
  }
}
