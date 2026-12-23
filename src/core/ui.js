// Minimal on-screen display. Everything here is DOM over the canvas.
const el = (tag, cls, parent, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; parent.append(e); return e; };
export class UI {
  constructor(root, input) {
    this.root = root; this.input = input; this.engine = null;
    this.dot = el('div', 'dot', root); this.pr = el('div', 'prompt', root); this.prKey = el('kbd', '', this.pr, 'E'); this.prTxt = el('span', '', this.pr); this.prBar = el('i', '', this.pr);
    this.obj = el('div', 'objective', root); this.sub = el('div', 'subs', root); this.hintEl = el('div', 'hint', root); this.ch = el('div', 'choices', root); this.ttl = el('div', 'title', root); this.inst = el('div', 'instrument', root); this.doc = el('div', 'doc', root); this.doc.hidden = true; this.timers = {};
  }
  prompt(t, k = 0) { this.pr.classList.toggle('on', !!t); this.dot.classList.toggle('on', !t); if (t && this.prTxt.textContent !== t) this.prTxt.textContent = t; this.prBar.style.transform = `scaleX(${Math.max(0, Math.min(1, k))})`; }
  objective(t) { clearTimeout(this.timers.o); this.objText = t; this.obj.textContent = t || ''; this.obj.classList.toggle('on', !!t); this.timers.o = setTimeout(() => this.obj.classList.remove('on'), 9000); }
  showObjective() { if (!this.objText) return; const more = (this.matters?.() || []).filter((x) => x !== this.objText); this.objective(this.objText); for (const x of more) el('p', '', this.obj, x); } // Tab: everything that is open, the story first
  subtitle(who, text, sec = 4) { clearTimeout(this.timers.s); this.sub.replaceChildren(); if (!text) { this.sub.classList.remove('on'); return; } if (who) el('b', '', this.sub, who); el('span', '', this.sub, text); this.sub.classList.add('on'); this.timers.s = setTimeout(() => this.sub.classList.remove('on'), sec * 1000); }
  hint(t, sec = 6) { clearTimeout(this.timers.h); this.hintEl.textContent = t || ''; this.hintEl.classList.toggle('on', !!t); this.timers.h = setTimeout(() => this.hintEl.classList.remove('on'), sec * 1000); }
  title(m, s, sec = 6) { clearTimeout(this.timers.t); this.ttl.replaceChildren(); el('h1', '', this.ttl, m); if (s) el('p', '', this.ttl, s); this.ttl.classList.add('on'); this.timers.t = setTimeout(() => this.ttl.classList.remove('on'), sec * 1000); }
  instrument(n) { this.inst.replaceChildren(...(n ? [n] : [])); }
  // leash: metres. A question of a thing in the world: walk off, or leave the place, and it is gone (answer -1)
  choice(list, { leash = 0 } = {}) {
    return new Promise((res) => { this.leash = leash ? { m: leash, at: this.engine.camera.position.clone(), list } : null; this.ch.replaceChildren(); this.ch.classList.add('on'); this.choosing = list; const done = (i) => { removeEventListener('keydown', key); this.ch.classList.remove('on'); this.ch.replaceChildren(); this.choosing = null; res(i); };
      const key = (e) => { const i = +e.key - 1; if (i >= 0 && i < list.length) done(i); }; addEventListener('keydown', key); this._choose = done;
      list.forEach((c, i) => { const b = el('button', '', this.ch); el('kbd', '', b, String(i + 1)); el('span', '', b, c.text); b.onclick = () => done(i); }); });
  }
  document({ title, html, canvas }) {
    return new Promise((res) => { const d = this.doc; d.replaceChildren(); const p = el('article', '', d); if (title) el('h2', '', p, title); if (canvas) p.append(canvas); if (html) { const x = el('div', '', p); x.innerHTML = html; } el('small', '', p, 'E or Esc to put it down'); d.hidden = false; this.input.enabled = false; this.docOpen = true;
      const done = () => { d.hidden = true; this.docOpen = false; removeEventListener('keydown', key, true); setTimeout(() => { this.input.hits.clear(); this.input.enabled = true; }, 60); res(); }; const key = (e) => { if (['Escape', 'KeyE', 'Space', 'Enter'].includes(e.code)) { e.stopPropagation(); done(); } }; setTimeout(() => addEventListener('keydown', key, true), 150); d.onclick = done; });
  }
  fade(to, sec = 1, color = [0, 0, 0]) { const f = this.engine.m.final.uniforms, from = f.uFade.value; this.engine.setFade(from, color); return new Promise((res) => { this._fade = { from, to, sec: Math.max(sec, 0.01), t: 0, res }; }); }
  loose() { if (this.leash && this.choosing === this.leash.list) this._choose(-1); this.leash = null; }
  update(dt) { const l = this.leash; if (l && (this.choosing !== l.list || this.engine.camera.position.distanceTo(l.at) > l.m)) this.loose(); const f = this._fade; if (f) { f.t += dt; const k = Math.min(1, f.t / f.sec); this.engine.m.final.uniforms.uFade.value = f.from + (f.to - f.from) * k; if (k >= 1) { this._fade = null; f.res(); } } }
}
