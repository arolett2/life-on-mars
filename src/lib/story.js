// Story: dialogue, objectives, flags, endings.
//
//   story.talk(id, person?)   async, resolves when the conversation is over. Ignored while another conversation runs.
//                             Radios and cues run in the background: a conversation interrupts a radio, never the reverse.
//   story.cue(cueOrLine)      async, plays one line of LAUNCH_LINES / LANDING_LINES / HOME_LINES (queued). Resolves to the choice, if any.
//   story.flag(k) story.set(k,v) story.on(evt,fn)->off story.emit(evt,data) story.objective(text) story.chapter(id) story.reset()
//   story.talking             true while a face to face conversation runs
//   story.speaking            the same, but false while a question is open: then other people, doors and things can be used, and using one leaves the talk
//
// Nobody is held by a talk. The feet stay free; a few steps away (or any other door, or E on somebody else) and it is over, for now. The next time it goes on
// where it was left: what was said and answered is remembered in `left` (saved with the game), and the once.*, met.* and *.pitch flags of an unfinished talk are
// taken back. When a talk moves the case (LASTING), everything before that is over and done: nobody goes back behind a signature.
// t.intro(id, line) says a person's name once in a game, whatever else happens. Test: node tools/truth.mjs
// The tape plays in the background: E is free, a second use of the machine stops it, and it waits while somebody speaks to you.
// B takes the case out of the bag.
//
// Flags (saved under story.flags):
//   case.have, case.aboard (refused so far: it lies on the table in the ship), case.open (seals broken), case.tape (tape heard), decision: undefined|'vera'|'whitlock'|'pa'|'keep',
//   met.<id>, know.vera, know.whitlock, landing.site 'pad'|'apron', landing.mode 'auto'|'manual', rover.keys,
//   case.openedAt 'earth'|'ship'|'city'|'archive', case.carried (it was in the bag on this trip), teo.said 'later'|'back' (what became of his question), named.<id> (has told you the name), pa.vera
//   ship.phase 'launch'|'home', ship.day 3|97|201 (set by the ship scene), returned, end.done, city.mood 'waiting'|'open'|'hushed'|'loud'
// Events: 'decision' {who}, 'pa_broadcast' {}, 'chapter' {id}, 'mood' {mood}, 'flag' {k,v}, 'tape' {state:'start'|'end'}, 'case_open', 'talk' {id,state}, 'rover'
import { NODES, ALIASES, CHAPTERS, objectiveFor } from './story/nodes.js';
import { matters } from './story/matters.js';
import { LAUNCH_LINES, LANDING_LINES, HOME_LINES } from './story/cues.js';
import { DOCS, boardFor, newsFor } from './story/docs.js';
export { LAUNCH_LINES, LANDING_LINES, HOME_LINES, DOCS };

const ABORT = Symbol('abort');
const LASTING = new Set(['case.have', 'case.gone', 'case.aboard', 'case.open', 'case.locker', 'decision', 'stone', 'returned', 'end.done']), FRESH = /^(met|once)\.|\.pitch$|^anton\.bike$/;
const cut = (log) => { const i = log.findIndex((e) => ['yes', 'sign', 'take', 'later'].includes(e.ask)); return i < 0 ? log : log.slice(0, i); }; // a promise that was not kept yet is asked again: nothing is handed over by coming back to look
const BACKGROUND = new Set(['radio_ship', 'radio_mars']);
const CAST = new Set(['Vera', 'Whitlock', 'Marguerite', 'Teo', 'Anton', 'Lida', 'Pavlenko']); // people with a voice of their own, heard nearby
const CUES = [...LAUNCH_LINES, ...LANDING_LINES, ...HOME_LINES];
const readingTime = (s) => Math.min(9.5, Math.max(1.7, 1.1 + s.length / 15.5));
const quiet = (fn) => { try { return fn(); } catch (e) { console.warn('story:', e.message); return undefined; } };

class Story {
  constructor() { this.flags = {}; this.subs = {}; this.run = null; this.bg = null; this.queue = Promise.resolve(); this.inst = null; this.skip = false; this.clock = 0; this.fast = false; this.chooser = null; this.spoken = null; this.left = {}; }
  get talking() { return !!this.run; }
  get speaking() { return !!this.run && !this.run.asking; }

  init(ctx) {
    this.ctx = ctx; this.flags = quiet(() => ({ ...ctx.store.get('story.flags', {}) })) || {}; this.left = quiet(() => ({ ...ctx.store.get('story.left', {}) })) || {};
    { // the page was closed in the middle of a talk: the same as walking off
      const o = quiet(() => ctx.store.get('story.open', null)); if (o?.log?.length) { o.fresh.forEach((k) => delete this.flags[k]); this.left[o.id] = { log: cut(o.log), place: o.place, day: o.day }; this._keep(); this._save(); } quiet(() => ctx.store.set('story.open', null)); }
    const go = ctx.goto; ctx.ui.matters = () => matters(this.flags, this.place).map((m) => m.text); // for Tab
    if (go && !go.fromStory) { ctx.goto = (id, opts = {}) => { if (ctx.isBusy?.()) return; quiet(() => this._travel(id, opts)); return go(id, opts); }; ctx.goto.fromStory = true; }
    // E, Space and click turn the page. Caught early so they do not also open the door behind the speaker.
    const live = () => this.run && this.run.line && !ctx.ui.docOpen && !ctx.ui.choosing && document.body.classList.contains('playing');
    addEventListener('keydown', (e) => { if ((e.code === 'KeyE' || e.code === 'Space') && live()) { e.stopPropagation(); e.preventDefault(); if (!e.repeat) this.skip = true; } }, true);
    addEventListener('mousedown', (e) => { if (e.button === 0 && ctx.input.locked && live()) { e.stopPropagation(); this.skip = true; } }, true);
    // While a scene is loading there are no ticks. A line awaited in enter() must still end.
    setInterval(() => { if (document.getElementById('load')?.classList.contains('on')) { this._advance(this.run, 0.25); this._advance(this.bg, 0.25); } }, 250);
  }
  reset() { this._abort(this.run); this._abort(this.bg); this.flags = {}; this.left = {}; this._save(); this._keep(); this.last = null; this.inst = null; }
  _save() { quiet(() => this.ctx?.store.set('story.flags', this.flags)); }
  _keep() { quiet(() => this.ctx?.store.set('story.left', this.left)); }

  flag(k) { return this.flags[k]; }
  set(k, v = true) {
    if (this.flags[k] === v) return; if (v === undefined || v === null) delete this.flags[k]; else this.flags[k] = v;
    this._save(); this.emit('flag', { k, v });
    if (k === 'decision') { this.set('city.mood', { vera: 'open', whitlock: 'hushed', pa: 'loud' }[v] || 'waiting'); if (v) this.emit('decision', { who: v }); if (v === 'pa') this.emit('pa_broadcast', {}); }
    if (v && (k === 'case.have' || k === 'case.gone')) this.set('case.aboard', null); if (k === 'case.have' && v) this.set('case.carried'); if (k === 'case.have' && v && !this.fast && this.inst) quiet(() => this.ctx.ui.hint('The case is in your bag. B takes it out', 8));
    if (k === 'city.mood') this.emit('mood', { mood: v }); if (k === 'case.open' && v) this.emit('case_open', {}); if (k === 'rover.keys' && v) this.emit('rover', {});
    if (!this.run) this._refresh();
  }
  on(evt, fn) { (this.subs[evt] ||= new Set()).add(fn); return () => this.subs[evt].delete(fn); }
  emit(evt, data) { for (const f of [...(this.subs[evt] || [])]) quiet(() => f(data)); }

  objective(text) { if (text === this.last) return; this.last = text; quiet(() => this.ctx?.ui.objective(text)); }
  _refresh() { if (this.inst) { const own = this.inst.goal?.(); if (own == null) this.objective(objectiveFor(this.flags, this.place)); else if (own !== this.ctx?.ui?.objText) quiet(() => this.ctx.ui.objective(own)); } } // the ship writes its own line
  chapter(id, { card = true } = {}) { const c = CHAPTERS[id]; this.set('chapter', id); this.emit('chapter', { id }); if (card && c && !this.flags['seen.ch.' + id]) { this.set('seen.ch.' + id); quiet(() => this.ctx?.ui.title(c[0], c[1], 6)); } }

  _travel(id, o) {
    this._leave(this.run, true); this._abort(this.bg);
    if (id === 'ship') { if ((o.phase || 'launch') === 'launch' && this.flags['case.have']) { this.set('end.done', null); if (this.flags.returned) this.set('decision', null); } // flying out again with it: undecided once more
      if ((o.phase || 'launch') === 'launch' && !this._cased()) this.set('case.aboard'); // walked past Teo, or said later: it is sent up after you, and lies there until you want it
      if ((o.phase || 'launch') === 'launch' && !this.flags['case.have']) this.set('case.carried', null); this.set('ship.phase', /^(home|homeTransit|reentry)$/.test(o.phase) ? 'home' : o.phase || 'launch'); this.set('ship.day', null); this.set('returned', null); }
    if (id === 'earth') { if (o.spawn === 'return') this.set('returned'); else { this.set('case.aboard', null); this.set('teo.said', null); if (this.flags.returned) { this.set('returned', null); if (this.flags['case.have']) { this.set('end.done', null); this.set('decision', null); } } } } // another morning, another flight
    this._arrive(id);
  }
  _cased() { const f = this.flags; return !!(f['case.have'] || f['case.gone'] || f['case.aboard'] || (f.decision && f.decision !== 'keep')); }
  // Refused is refused. Only somebody who jumped here from the menu, and was never asked, finds it in the bag.
  _arrive(id) { if (['mars', 'city', 'interiors'].includes(id) && !this._cased()) { const f = this.fast; this.fast = true; this.set(this.flags['once.teo.hello'] || this.flags['named.teo'] ? 'case.aboard' : 'case.have'); this.fast = f; } }

  update(dt) {
    const c = this.ctx; if (!c) return; this.clock += dt;
    if (c.instance && c.instance !== this.inst) {
      for (const r of [this.run, this.bg]) if (r?.inst && r.inst !== c.instance) r === this.run ? this._leave(r, true) : this._abort(r);
      this.inst = c.instance; this.place = quiet(() => c.store.get('scene')); this._arrive(this.place); const ch = { earth: this.flags.returned ? 'return' : 'port', mars: 'concord', city: 'rassvet' }[this.place]; if (ch) this.chapter(ch, { card: false }); this.last = null; this._refresh();
    }
    if (this.run && this._away(this.run)) this._leave(this.run);
    const r = this.run;
    if (r) {
      if (c.player && r.hold) c.player.speedScale = 0;
      if (r.eye && c.engine?.camera) r.eye.setFromMatrixPosition(c.engine.camera.matrixWorld);
      if (!r.asking || this._partner(r, c.interact?.cur)) c.ui?.prompt?.(null);
      if (c.test && r.line?.t > 0.2 && (c.input.rawPressed('KeyE') || c.input.rawPressed('Space'))) this.skip = true;
    } else if (c.input?.pressed?.('KeyB') && this.flags['case.have'] && (!c.player?.controller || c.player.controller.hands) && ['walk', 'float'].includes(c.player?.mode)) this.talk('case');
    this._advance(r, dt); if (!(this.bg?.tape && this.run)) this._advance(this.bg, dt); this.skip = false;
  }
  // how far is too far: three metres, or a step more than you already stood away
  _span(r) { const p = this.ctx.player?.pos; if (!p || !r.from) return 0; const q = r.person?.root ? r.person.root.getWorldPosition(r.at0 ||= p.clone()) : r.from; return Math.hypot(p.x - q.x, p.z - q.z) + (Math.abs(p.y - q.y) > 2 ? 9 : 0); }
  _away(r) { return !r.hold && ['walk', 'float'].includes(this.ctx.player?.mode) && this._span(r) > r.far; }
  _partner(r, it) { if (!it?.object || !r.person?.root) return !r.person; const a = it.object.getWorldPosition(r.eye.clone()), b = r.person.root.position; return Math.hypot(a.x - b.x, a.z - b.z) < 0.8; }
  // Walked off. What was said stays said: the next talk with the same person goes on from here.
  _leave(r, silent) {
    if (!r || r.dead) return; const node = NODES[r.id], l = r.line; if (l?.text && l.t > l.sec * 0.5) r.log.push({ say: l.text }); // more than half of a sentence is a sentence
    r.fresh.forEach((k) => this.set(k, null)); r.log.push(...(r.past?.slice(r.pi) || []), ...[...(r.old || [])].map((say) => ({ say }))); r.past = r.old = null;
    if (r.log.length && !r.done) { this.left[r.id] = { log: cut(r.log), place: this.place, day: this.flags['ship.day'] ?? null }; this._keep(); }
    this._abort(r); if (silent || !node?.bye || !r.person || !r.log.length || this.bg) return;
    const b = this.bg = { id: 'bye', name: r.name, person: r.person, inst: r.inst, eye: r.eye, bg: true, log: [], fresh: [] }; this._api(b).say(node.bye).catch(() => {}).then(() => { if (this.bg === b) this.bg = null; quiet(() => r.person.lookAt?.(null)); });
  }
  _advance(r, dt) { const l = r?.line; if (!l) return; l.t += dt; if (l.t >= l.sec || (r === this.run && this.skip && l.t > 0.12)) { r.line = null; l.done(); } }
  _abort(r) {
    if (!r || r.dead) return; r.dead = true; if (r.asking) quiet(() => this.ctx.ui._choose?.(-1)); const l = r.line; r.line = null; l?.done(); r.wake?.(); r.sound?.stop?.(0.1); quiet(() => this.ctx.ui.subtitle('', ''));
    if (this.run === r) this._endRun(r); if (this.bg === r) this.bg = null;
  }

  // ---- what a node can do -------------------------------------------------
  _api(r) {
    const S = this, c = this.ctx, alive = () => { if (r.dead) throw ABORT; }, hold = (on) => { if (!!r.hold === on) return; r.hold = on; if (c.player) { if (on) r.speed = c.player.speedScale || 1; c.player.speedScale = on ? 0 : r.speed || 1; } };
    // going over what was already said, in silence, until the script gets to something new
    const present = async () => { r.old = new Set(r.past.slice(r.pi).map((e) => e.say).filter(Boolean)); r.past = null; /* what is in `old` was heard already, and is not said again */ const b = NODES[r.id]?.back; if (b && r.person) { const k = r.shown; await t.say(b); r.log.pop(); r.shown = k; } };
    const heard = async (text) => { if (!r.past) { if (!r.old?.delete(text)) return false; r.log.push({ say: text }); await null; alive(); return true; } let j = r.pi; while (j < r.past.length && r.past[j].say !== text) j++; if (j < r.past.length) { r.log.push(r.past[j]); r.pi = j + 1; await null; alive(); return true; } await present(); return heard(text); };
    const t = {
      flags: S.flags, flag: (k) => S.flags[k], set(k, v = true) { if (v && !r.done && FRESH.test(k) && !S.flags[k]) r.fresh.push(k); const was = S.flags[k]; S.set(k, v); if (LASTING.has(k) && S.flags[k] !== was) { r.fresh = []; r.done = true; } }, emit: (e, d) => S.emit(e, d), person: r.person, place: S.place,
      async intro(id, text) { if (S.flags['named.' + id] && !r.past?.some((e) => e.say === text)) return false; S.set('named.' + id); await t.say(text); return true; },
      once(k) { k = 'once.' + k; if (S.flags[k]) return false; if (!r.done) r.fresh.push(k); S.set(k); return true; },
      async say(text, o = {}) {
        alive(); const who = o.who ?? r.name ?? ''; S.spoken?.push([who, text]); if (S.fast) { await null; return; }
        if (await heard(text)) { r.shown = [who, text]; return; }
        r.shown = [who, text]; let sec = o.sec || Math.max(1.1, readingTime(text) * (r.pace || 1)); const mine = who && who === r.name;
        if (mine) quiet(() => { r.person?.lookAt?.(r.eye); r.person?.talk?.(text); });
        const voice = o.voice ? (r.mode ? who.toLowerCase() : o.voice) : CAST.has(who) ? who.toLowerCase() : mine ? 'passer_' + r.id + (r.arg || '') : null;
        if (voice) r.sound = quiet(() => c.audio?.radio?.(text, { voice, mode: o.voice ? r.mode || 'radio' : 'near', pos: mine ? r.person?.root : undefined, seconds: Math.max(0.9, sec - 0.35) }));
        if (r.sound?.playing && r.sound.duration > 0) sec = Math.max(sec, Math.min(14, r.sound.duration + 0.2)); quiet(() => c.ui.subtitle(who, text, sec + 0.4));
        if (!r.bg) S._mark(r); const line = { t: 0, sec, text }; await new Promise((done) => { line.done = done; r.line = line; });
        r.sound?.stop?.(0.1); r.sound = null; if (mine) quiet(() => r.person?.talk?.(false)); alive(); r.log.push({ say: text }); await t.wait(o.gap ?? 0.18);
      },
      // lines('text', ['Name', 'text'], 0.8) : own lines, other people's lines, pauses
      async lines(...list) { for (const l of list) { if (typeof l === 'number') await t.wait(l); else if (Array.isArray(l)) await t.say(l[1], { who: l[0], voice: l[2] }); else if (l) await t.say(l); } },
      async wait(s) { alive(); if (S.fast || !s || r.past) { await null; return; } await new Promise((done) => { r.line = { t: 0, sec: s, done }; }); alive(); },
      // ask({key: 'reply', other: condition && 'reply'}) -> key
      async ask(opts) {
        alive(); const keys = Object.keys(opts).filter((k) => opts[k]).slice(0, 4), texts = keys.map((k) => opts[k]); if (!keys.length) return undefined;
        if (S.chooser) { const k = S.chooser(r.id, keys, texts); await null; return keys.includes(k) ? k : keys[0]; }
        { const e = r.past?.[r.pi]; if (e?.ask && keys.includes(e.ask)) { r.pi++; r.log.push(e); await null; return e.ask; } if (r.past) await present(); }
        if (r.person && !S.flags['hint.leave']) { S.set('hint.leave'); quiet(() => c.ui.hint('Number keys to answer. Walk away, and the talk is over for now', 9)); }
        if (r.shown) quiet(() => c.ui.subtitle(r.shown[0], r.shown[1], 600));
        r.asking = true; r.old = null; if (!r.bg) S._mark(r); const i = await c.ui.choice(texts.map((text) => ({ text }))); r.asking = false; quiet(() => c.ui.subtitle('', '')); alive();
        if (!c.test && !document.pointerLockElement) c.input.lock?.(); r.log.push({ ask: keys[i] }); await t.wait(0.25); return keys[i];
      },
      async doc(d) { alive(); if (!d) return; S.spoken?.push(['doc', d.html]); if (S.fast) { await null; return; } if (await heard('doc:' + d.title)) return; quiet(() => c.ui.subtitle('', '')); const p = quiet(() => c.ui.document({ title: d.title, html: d.html })); await Promise.race([p, new Promise((res) => { r.wake = res; })]); r.wake = null; alive(); r.log.push({ say: 'doc:' + d.title }); if (!c.test && !document.pointerLockElement) c.input.lock?.(); },
      async fade(to, sec) { alive(); if (!S.fast) hold(to > 0); /* nobody walks about in the dark */ if (!S.fast) quiet(() => c.ui.fade(to, sec)); await t.wait(sec); },
      mode(m) { r.mode = m; }, // 'tape' or 'pa': how recorded voices sound
      pace(k) { r.pace = k; },
      background() { if (S.fast || r.bg) return; hold(false); if (S.run === r) S.run = null; S._abort(S.bg); r.bg = r.tape = true; S.bg = r; quiet(() => { r.person?.talk?.(false); r.person?.lookAt?.(null); }); S.emit('talk', { id: r.id, state: 'end' }); S._refresh(); }, // hands free from here on
      title(a, b, sec) { quiet(() => c.ui.title(a, b, sec)); },
      sound(id, o) { if (!S.fast && !r.past) return quiet(() => c.audio?.play?.(id, o)); return undefined; },
      travel(id, o) { alive(); if (S.fast) { S._travel(id, o); return undefined; } return c.goto(id, o); },
      decide(who) { if (who === 'keep' && S.flags['case.aboard']) t.set('case.have'); if (who !== 'keep') { S.set('case.have', null); S.set('case.gone'); } t.set('decision', who); },
    };
    return t;
  }

  async talk(id, person = null) {
    if (!this.ctx || this.bg?.vital) return; // a cockpit question is on the air
    let key = String(id ?? ''), arg; const m = key.match(/^(.*?)[_:](\d+)$/); if (m) { key = m[1]; arg = +m[2]; }
    key = ALIASES[key] || key; if (key === 'case' && this.place === 'earth' && !this._cased() && !this.flags.returned) key = 'teo'; // on his desk it is his to talk about
    let node = NODES[key]; if (!node) { console.warn('story: no node ' + id); if (!person) return; node = NODES.stranger; }
    const old = this.run; if (old) { if (!old.asking || (old.id === key && old.person === person)) return; this._leave(old, true); } // an open question does not keep anybody
    const bg = BACKGROUND.has(key), on = this.bg;
    if (on && on.id === key && key !== 'pa_console') { this._abort(on); return; } // pressing the radio or the machine again turns it off
    if (on && (bg || !on.tape)) this._abort(on);
    const c = this.ctx, r = { id: key, arg, name: node.who, person, inst: c.instance, bg, log: [], fresh: [], pi: 0 }, was = this.left[key]; if (was) { delete this.left[key]; this._keep(); if (was.place === this.place && was.day === (this.flags['ship.day'] ?? null)) r.past = was.log; }
    if (bg) this.bg = r; else { this.run = r; r.eye = quiet(() => new c.THREE.Vector3().setFromMatrixPosition(c.engine.camera.matrixWorld)); r.from = c.player?.pos?.clone?.(); const near = c.player?.mode === 'float' ? [2.5, 0.8] : [3, 1]; r.far = Math.max(near[0], (quiet(() => this._span(r)) || 0) + near[1]); quiet(() => person?.lookAt?.(r.eye)); }
    this.emit('talk', { id: key, state: 'start' });
    try { await node.run(this._api(r), arg); } catch (e) { if (e !== ABORT) console.warn('story: node ' + key + ' failed', e); }
    if (r.bg) { if (this.bg === r) this.bg = null; if (!r.dead) quiet(() => this.ctx.ui.subtitle('', '')); } else this._endRun(r);
    this.emit('talk', { id: key, state: 'end' });
  }
  _endRun(r) {
    if (r.ended) return; r.ended = true; this._mark(null); const c = this.ctx; if (this.run === r) this.run = null; r.dead = true;
    if (r.hold) quiet(() => { c.player.speedScale = r.speed || 1; }); quiet(() => { r.person?.talk?.(false); r.person?.lookAt?.(null); }); quiet(() => c.ui.subtitle('', '')); this._refresh();
    const b = this.bg; if (b?.tape && b.line && b.shown) quiet(() => c.ui.subtitle(b.shown[0], b.shown[1], b.line.sec - b.line.t + 0.4)); // the tape goes on
  }
  // Somebody calls out to you. It holds nothing up, never talks over anybody, and says nothing when it cannot be said now.
  hail(person, who, text) {
    if (!this.ctx || this.run || this.bg || !person?.root) return false; const c = this.ctx, r = this.bg = { id: 'hail', name: who, person, inst: c.instance, bg: true, log: [], fresh: [], eye: new c.THREE.Vector3().setFromMatrixPosition(c.engine.camera.matrixWorld) };
    this._api(r).say(text).catch(() => {}).then(() => { if (this.bg === r) this.bg = null; quiet(() => { if (this.run?.person !== person) person.lookAt?.(null); }); }); return true;
  }
  _mark(r) { quiet(() => this.ctx.store.set('story.open', r && !r.done ? { id: r.id, log: r.log, fresh: r.fresh, place: this.place, day: this.flags['ship.day'] ?? null } : null)); }
  // One scripted line on the ship. Cues queue up behind one another and never lock movement.
  cue(x) {
    const l = typeof x === 'string' ? CUES.find((q) => q.cue === x) : x; if (!l || !this.ctx) { if (x) console.warn('story: no cue ' + x); return Promise.resolve(); }
    const inst = this.ctx.instance, asked = this.clock, job = async () => {
      if (!this.fast && inst !== this.ctx.instance) return undefined;
      while (this.run) await new Promise((res) => { const off = this.on('talk', (d) => { if (d.state === 'end') { off(); res(); } }); }); // never talk over a conversation
      if (!l.choice && this.clock - asked > 7) return undefined; // too late to be true any more
      if (this.bg) this._abort(this.bg);
      const r = this.bg = { id: 'cue', name: l.who, inst: this.ctx.instance, bg: true, vital: !!l.choice, log: [], fresh: [] }, t = this._api(r); let v;
      try { await t.say(l.text, { voice: l.voice, sec: l.sec }); if (l.choice) { v = await t.ask(Object.fromEntries(l.choice.map((q) => [q.value, q.text]))); this.set(l.flag, v); const q = l.choice.find((w) => w.value === v); if (q?.reply) await t.say(q.reply, { voice: l.voice }); } } catch (e) { if (e !== ABORT) console.warn('story: cue failed', e); }
      if (this.bg === r) this.bg = null; return v;
    };
    const p = this.queue.then(job); this.queue = p.catch(() => {}); return p;
  }
}
export const story = new Story();
/** Departure board rows for the Earth hall: [{time, flight, to, gate, status}] */
export const boardText = () => boardFor(story.flags);
/** Headlines for the news screens, most important first: [string] */
export const newsLines = () => newsFor(story.flags);
