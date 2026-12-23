// The map: M opens a sheet, a screen or a guide that belongs to the place you are in. The game waits while it is open.
// Click a place, or its line in the list, or press its number: the strip then leads there until you arrive or click it again. The goal of the story stays where it is.
// Each place draws its own object (src/core/map/*.js) from plans cut out of the real scene (tools/maps.mjs); where you are, the goal and the way come from the guide.
import { plan } from './map/draw.js';
const SHEETS = { earth: () => import('./map/earth.js'), ship: () => import('./map/ship.js'), mars: () => import('./map/mars.js'), city: () => import('./map/city.js') };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), MAXK = 5, HELP = 'Click a place to be led there. Wheel to look closer, drag to move. M or Esc to put it away';

export class GameMap {
  constructor(ctx, guide) {
    this.ctx = ctx; this.guide = guide; this.open = false; this.sheets = {}; const b = this.box = document.createElement('div'); b.id = 'map'; b.hidden = true; this.cv = document.createElement('canvas'); this.help = document.createElement('p'); this.help.textContent = HELP; b.append(this.cv, this.help); document.body.append(b);
    this.view = { k: 1, x: 0, y: 0 }; let drag = null, went = 0;
    b.addEventListener('wheel', (e) => { e.preventDefault(); this.zoom(Math.exp(-clamp(e.deltaY, -120, 120) * 0.0022), e.clientX, e.clientY); }, { passive: false });
    b.addEventListener('mousedown', (e) => { if (e.button) return; e.preventDefault(); drag = [e.clientX, e.clientY]; went = 0; b.classList.add('drag'); }); addEventListener('mouseup', (e) => { if (this.open && drag && went < 6) { const h = this.under(e.clientX, e.clientY); if (h) this.choose(h); } drag = null; b.classList.remove('drag'); });
    addEventListener('mousemove', (e) => { if (!this.open) return; if (!drag) return this.point(e.clientX, e.clientY); went += Math.abs(e.clientX - drag[0]) + Math.abs(e.clientY - drag[1]); this.view.x += e.clientX - drag[0]; this.view.y += e.clientY - drag[1]; drag = [e.clientX, e.clientY]; this.hold(); this.ask(); }); addEventListener('resize', () => { if (this.open) { this.fit(); this.draw(); } });
    document.fonts?.addEventListener?.('loadingdone', () => { if (this.open) this.draw(); });
  }
  url = (f) => this.ctx.assetURL(`maps/${f}.webp`);
  // fetched while the player looks around, so that M answers at once
  async prepare(id) { if (!SHEETS[id]) return null; try { const s = this.sheets[id] ||= (await SHEETS[id]()).default; await Promise.all(s.files.map((f) => plan(this.url(f)).ready)); return s; } catch (e) { console.warn('map: ' + e.message); return null; } }
  can() { const { ctx } = this, i = ctx.instance; return !!(i && SHEETS[this.guide.id] && !ctx.isBusy() && !ctx.ui.docOpen && !ctx.ui.choosing && !ctx.story.talking && !i.cut?.on && ctx.engine.m.final.uniforms.uFade.value < 0.5); }

  async show() {
    if (this.open || !this.can()) return false; const id = this.guide.id; this.open = true; this.onOpen?.(); this.sheet = await this.prepare(id); if (!this.sheet || !this.open || this.guide.id !== id) { if (this.open) this.close(); return false; }
    this.guide.update(0, true); this.over = this.typed = null; this.help.textContent = HELP; this._light(); this.fit(); this.box.hidden = false; this.box.className = id; this.draw(); void this.box.offsetWidth; this.box.classList.add('on'); document.body.classList.add('mapping'); this.keys ||= (e) => this._key(e); addEventListener('keydown', this.keys, true); this.ctx.audio.play?.(this.sheet.sound || 'paper', { vol: 0.6 }); this.ctx.audio.duck?.(0.55, 0.3); clearTimeout(this.hush); this.hush = setTimeout(() => { if (this.open) this.ctx.audio.pause?.(true); }, 450); return true;
  }
  close() { if (!this.open) return; this.open = false; removeEventListener('keydown', this.keys, true); this.box.classList.remove('on'); document.body.classList.remove('mapping'); clearTimeout(this.gone); this.gone = setTimeout(() => { if (!this.open) this.box.hidden = true; }, 260); clearTimeout(this.hush); this.ctx.audio.pause?.(false); this.ctx.audio.duck?.(0, 0.3); this.box.classList.remove('hand'); this.onClose?.(); }
  _key(e) {
    if (['KeyM', 'Escape', 'KeyE', 'Enter', 'Space'].includes(e.code)) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) this.close(); return; }
    const mid = [innerWidth / 2, innerHeight / 2], pan = { ArrowLeft: [70, 0], ArrowRight: [-70, 0], ArrowUp: [0, 70], ArrowDown: [0, -70], KeyA: [70, 0], KeyD: [-70, 0], KeyW: [0, 70], KeyS: [0, -70] }[e.code]; e.stopPropagation(); if (e.code === 'Tab') e.preventDefault();
    if (pan) { this.view.x += pan[0]; this.view.y += pan[1]; this.hold(); this.ask(); } const n = /^(Digit|Numpad)([0-9])$/.exec(e.code); if (n && !e.repeat) { const now = performance.now(), two = this.typed && now - this.typed[1] < 1200 ? this.typed[0] * 10 + +n[2] : 0, i = this.guide.sights[two - 1] ? two : +n[2], v = this.guide.sights[i - 1]; this.typed = [+n[2], now]; if (v) this.choose(v.id); } /* 1 and then 2 is the twelfth */ if (e.code === 'Equal' || e.code === 'NumpadAdd') this.zoom(1.25, ...mid); if (e.code === 'Minus' || e.code === 'NumpadSubtract') this.zoom(0.8, ...mid);
  }

  // places that can be chosen: the sheets say where they drew them
  under(x, y) { const h = [...(this.S?.hits || [])].reverse().find((h) => x >= h[1] && x <= h[3] && y >= h[2] && y <= h[4]); return h ? h[0] : null; }
  point(x, y) { const id = this.under(x, y); if (id === this.over) return; this.over = id; this.box.classList.toggle('hand', !!id); this.tell(); this.ask(); }
  tell() { const v = this.guide.sights.find((q) => q.id === this.over), led = v && this.guide.led?.sight.id === v.id; this.help.textContent = v ? `${v.name}. ${v.line} ${led ? 'Click to let go of it' : 'Click to be led there'}` : HELP; }
  choose(id) { this.guide.lead(id); this.show1(id); this.tell(); this.draw(); }
  // a place that is chosen from the list and lies outside the picture is moved into it
  show1(id) { const s = this.sheet, p = s.port, l = this.guide.sights.find((q) => q.id === id), v = this.view; if (!p?.cw || !s.at || !l || this.guide.led?.sight.id !== id) return; const [X, Y] = s.at('main', l.at[0], l.at[1]), b = this.base, k = v.k; for (const [ax, P, size, edge] of [['x', X, p.cw, 60], ['y', Y, p.ch, (p.bars || 0) + 34]]) { const at = (P - size / 2) * b * k + v[ax], lim = (size / 2 - edge) * b; if (Math.abs(at) > lim) v[ax] -= at - Math.sign(at) * lim; } this.hold(); }

  // The object fills the height of the window. A sheet of paper is brought closer as a whole; on a screen only the picture inside it moves.
  fit() { const s = this.sheet, W = innerWidth, H = innerHeight; this.base = Math.min(H * 0.955 / s.h, W * 0.97 / s.w); this.view = { k: 1, x: 0, y: 0 }; if (s.start) Object.assign(this.view, s.start(this.guide, this.base)); this.hold(); }
  origin() { return [(innerWidth - this.sheet.w * this.base) / 2, (innerHeight - this.sheet.h * this.base) / 2]; }
  zoom(f, cx, cy) { const v = this.view, s = this.sheet, k = clamp(v.k * f, s.minK || 1, s.maxK || MAXK), q = k / v.k, [ox, oy] = this.mid(); v.x = (cx - ox) - (cx - ox - v.x) * q; v.y = (cy - oy) - (cy - oy - v.y) * q; v.k = k; this.hold(); this.ask(); }
  mid() { const [ox, oy] = this.origin(), p = this.sheet.port; return p ? [ox + (p.x + p.w / 2) * this.base, oy + (p.y + p.h / 2) * this.base] : [innerWidth / 2, innerHeight / 2]; } // zoom is measured from the middle of what moves
  hold() { const v = this.view, s = this.sheet, p = s.port, k = this.base * v.k, w = (p ? p.cw : s.w) * k, h = (p ? p.ch : s.h) * k, W = p ? p.w * this.base : innerWidth, H = p ? p.h * this.base : innerHeight, mx = Math.max(0, (w - W) / 2), my = Math.max(0, (h - H) / 2) + (p?.bars || 0) * this.base; v.x = clamp(v.x, -mx, mx); v.y = clamp(v.y, -my, my); }
  ask() { if (!this.req) this.req = requestAnimationFrame(() => { this.req = 0; if (this.open) this.draw(); }); }

  // the light of the place falls on the paper: mean colour of the left and the right half of the picture on screen
  _light() { const { engine } = this.ctx, gl = engine.renderer.domElement; this.light = null; try { this.ctx.hud.blank(); const c = document.createElement('canvas'); c.width = 4; c.height = 4; const g = c.getContext('2d'); engine.render(0, this.ctx.time || 0); g.imageSmoothingQuality = 'high'; g.drawImage(gl, 0, 0, 4, 4); const d = g.getImageData(0, 0, 4, 4).data, m = (x0) => { const s = [0, 0, 0]; for (let y = 0; y < 4; y++) for (let x = x0; x < x0 + 2; x++) for (let i = 0; i < 3; i++) s[i] += d[(y * 4 + x) * 4 + i] / 8; return s; }; this.light = [m(0), m(2)]; } catch { /* the sheet is then lit evenly */ } }
  state() { const { guide, ctx } = this, hits = []; return { sights: guide.sights, led: guide.led, over: this.over, hits, hit: (g, id, x, y, w, h) => { const m = g.getTransform(), px = Math.min(2, devicePixelRatio || 1), X = [x, x + w, x, x + w].map((u, i) => (m.a * u + m.c * (i < 2 ? y : y + h) + m.e) / px), Y = [x, x + w, x, x + w].map((u, i) => (m.b * u + m.d * (i < 2 ? y : y + h) + m.f) / px); hits.push([id, Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)]); }, place: guide.place, at: { ...guide.at }, goals: guide.marks, inst: ctx.instance, flags: ctx.story.flags || {}, url: this.url, time: ctx.time || 0, light: this.light, suit: ctx.hud?.suit, say: ctx.ui.objText || '', pins: [], view: this.view, base: this.base }; }
  draw() {
    const s = this.sheet, c = this.cv, px = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight, g = c.getContext('2d'); if (c.width !== Math.round(W * px) || c.height !== Math.round(H * px)) { c.width = Math.round(W * px); c.height = Math.round(H * px); }
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); const S = this.S = this.state(), v = this.view, b = this.base, [ox, oy] = this.origin(); g.imageSmoothingQuality = 'high';
    if (s.port) { g.setTransform(px * b, 0, 0, px * b, px * ox, px * oy); s.frame(g, S); const p = s.port; g.save(); g.beginPath(); g.roundRect(p.x, p.y, p.w, p.h, p.r || 0); g.clip(); g.translate(p.x + p.w / 2 + v.x / b, p.y + p.h / 2 + v.y / b); g.scale(v.k, v.k); g.translate(-p.cw / 2, -p.ch / 2); s.paint(g, S); g.restore(); s.glass?.(g, S); }
    else { g.setTransform(px * b * v.k, 0, 0, px * b * v.k, px * (W / 2 + v.x - s.w * b * v.k / 2), px * (H / 2 + v.y - s.h * b * v.k / 2)); s.paint(g, S); }
  }
}
