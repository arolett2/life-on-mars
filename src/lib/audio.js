// AUDIO. `import { audio } from './lib/audio.js'` (ctx.audio). No call here ever throws; an unknown id warns once and returns a silent handle.
// Before audio.unlock() (the start click) loops, ambience, music and space are remembered and begin at unlock; one-shots are dropped.
//
// HOW TO CALL
//   audio.play(id, {pos, vol=1, loop, rate=1, delay=0, fade=0, wet, bus, dur}) -> handle {stop(fade=.1), setVolume(v, t=.05), setPos(p), setRate(r, t), playing, ended:Promise}
//       pos: [x,y,z] | Vector3 | Object3D (then it follows the object). No pos = in your head / stereo. Looping ids loop by themselves. 'switch' = random variation, 'switch_3' = that one.
//       A looping id runs until its handle is stopped or the scene ends. For a moment of it give dur (seconds, then it fades), or loop: false (once round).
//   audio.engine(id) -> {set({level 0..1, rate 0..1, pos}), stop(fade=.6)}   ids: rover launch buffet reentry retro wind dust lift vent fan pump (or any looping id)
//   audio.ambience(bed|null, fade=2.5)   audio.music(cue|null, fade=4, {loop:false})   audio.musicLevel(0..1, seconds) for the piece now playing   audio.space(id)   (a bed also sets its own space; call space() after to override)
//   audio.footstep(surface, inSuit, strength 0..1.3)   audio.setMuffle(0..1, seconds)  0 = in air, about 0.6 = helmet closed in air, 1 = Mars outside / vacuum
//   audio.suit(on)  breathing, fan, regulator. Automatic from footsteps(inSuit) unless you call it.  audio.exert(0..1)  audio.stress(0..1) (heartbeat, faster breath)
//   audio.airlock(inward)  the door, then the pump, heard across a change of place: from dull to clear on the way in, from clear to dull on the way out
//   audio.radio(text, {mode:'radio'|'pa'|'near'|'tape', vol, squelch:true}) -> handle   no speech, by design: subtitles carry the words. 'radio' gives the click of the set as a line arrives, the other modes are silent
//   audio.preload([ids or bed, engine, 'music_x']) -> Promise   audio.duck(amount 0..1, seconds)   audio.pause(bool)   audio.setVolume(bus, 0..1)  bus: master sfx ambience music voice   audio.volumes
//   audio.stopAll(fade)  ends every loop, engine and voice, and the automatic suit sounds (not music, not the ambience bed). Call it, or stop your handles, in scene.exit().
//       Safety net: when core has swapped the scene (window.__inst), loops, engines and voices that the old scene left running are faded out by update().
//   launch_rumble, launch_crackle and rattle follow a built-in launch arc from the moment launch_rumble is set to 0.95 or more (lift-off): see ARCS in audio/beds.js. play(id, {arc:false}) opts out.
//
// SOUND IDS ((n) = variations, * = loops)
//   suit      breath_in(5) breath_out(5) breath_hard_in(4) breath_hard_out(4) regulator(3) suit_fan* heartbeat(2) servo(4) servo_run* cloth(6) suit_thud(5) helmet_seal suit_pressurise visor_tick(6)
//   steps     step_concrete step_terrazzo step_metal step_wood step_carpet step_sand step_rock step_gravel (5 each) land(3)     surfaces for footstep(): concrete terrazzo metal wood carpet sand rock gravel
//   mars      wind_mars* wind_gust(3) dust_visor* rover_motor* rover_gravel* rover_suspension(5) rover_start rover_stop rover_door
//   ship      cabin_air* fan* pump* relay(5) switch(8 kinds: switch_1 toggle, 2 heavy toggle, 3 push button, 4 rocker, 5 rotary, 6 guarded cover, 7 breaker, 8 key) click(2) alarm_master* alarm_caution* hatch_open hatch_close
//             count_beep count_zero launch_ignition launch_rumble* launch_crackle* maxq_buffet* stage_bang(2) engine_cutoff rcs(4) hull_creak(5) rattle* reentry_roar* parachute retro_burn* touchdown seatbelt lever
//   earth     birds* insects* sea* wind_earth* floodlight* lift_motor* lift_start lift_stop lox_vent* lox_burst(2) pa_chime
//   city      cavern_air* vent* tram_far(2) tram_bell neon* drip(6) door_metal(2: open, close) door_wood(2: open, close) door_slide roller_door airlock_cycle(9 s) airlock_door(2: unseal, seal)
//             tool_ratchet(2) tool_hammer(4) tool_grinder tool_drill tool_drop(2) glass(6) pour water_run* archive_hush* clock* piano_key(2: the A flat, a low D) paper(4) case_latch(2) case_open seal_break item_pickup kettle* fridge*
//   radio     squelch_in(3) squelch_out(3) radio_static* tape_start tape_stop tape_hiss*
//   ui        ui_tick ui_objective ui_choice
//   music     dawn ascent transit mars city home      (also music_dawn ...)
//   beds      earth_dawn earth_hall earth_rooms earth_tower ship_cabin ship_transit mars_outside mars_storm rover_cabin airlock city_street city_plaza workshop bar apartment archive
//   spaces    none outdoor mars hall corridor cabin rover apartment bar workshop archive cavern
import MAN from './audio/manifest.js';
import { BEDS, ENGINES, SPACES, ALIASES, ARCS, CONDUCT } from './audio/beds.js';
import { makeIR } from './audio/reverb.js';
import { LEVEL, LEVEL_STEP } from './audio/level.js';

const BASE = new URL('../../assets/audio/', import.meta.url).href;
const MARGIN = 0.12; // seconds of wrapped audio before and after each loop: hides the mp3 encoder delay, so seams are exact
const TWIN = 0.87; // manifest twin: a loop with gusts or waves in it runs as two copies, the second this much slower, so that the same gust does not come back on the dot
const MAX_VOICES = 44, DUCKED = ['sfx', 'ambience', 'music'];
const warned = new Set();
const warn = (k, m) => { if (!warned.has(k)) { warned.add(k); console.warn('[audio] ' + m); } };
const num = (x, d) => (typeof x === 'number' && isFinite(x) ? x : d);
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, num(x, a)));
const rnd = (a, b) => a + Math.random() * (b - a);
const xyz = (p) => { if (!p) return null; const q = Array.isArray(p) ? p : p.isObject3D ? (p.updateWorldMatrix?.(true, false), [p.matrixWorld.elements[12], p.matrixWorld.elements[13], p.matrixWorld.elements[14]]) : [p.x, p.y, p.z]; return q.every((v) => isFinite(v)) ? q : null; };

function resolve(id) { // -> {key, n} or null
  if (typeof id !== 'string') return null;
  if (MAN[id]) return { key: id, n: 0 };
  const m = id.match(/^(.*?)_?(\d+)$/); if (m && MAN[m[1]]) return { key: m[1], n: Math.min(+m[2], MAN[m[1]].n || 1) };
  return ALIASES[id] ? resolve(ALIASES[id]) : null;
}

class Handle {
  constructor(a, id) { this.a = a; this.id = id; this.playing = false; this.dead = false; this.src = null; this.vol = 1; this.follow = null; this.ended = new Promise((r) => { this._done = r; }); }
  stop(fade = 0.1) { if (this.dead) return; this.dead = true; this.a._guard(() => {
    const c = this.a.ac; if (!this.src || !c) return this._end(); const t = c.currentTime, f = Math.max(0.015, num(fade, 0.1));
    this.gain.gain.cancelScheduledValues(t); this.gain.gain.setTargetAtTime(0, t, f / 4); this.twin?.stop(t + f * 1.6); try { this.src.stop(t + f * 1.6); } catch { this._end(); } }); }
  setVolume(v, t = 0.05) { this.vol = cl(v, 0, 8); if (this.id === 'launch_rumble' && this.vol >= 0.95 && this.a.ac && !this.a.liftoff) this.a.liftoff = { at: this.a.ac.currentTime, h: this }; if (this.gain && !this.dead) this.gain.gain.setTargetAtTime(this.base * this.vol, this.a.ac.currentTime, Math.max(0.005, num(t, 0.05) / 3)); return this; }
  setRate(r, t = 0.05) { this.rate = cl(r, 0.05, 8); if (this.src && !this.dead) { const c = this.a.ac.currentTime, k = Math.max(0.005, num(t, 0.05) / 3); this.src.playbackRate.setTargetAtTime(this.rate * this.jit, c, k); this.twin?.playbackRate.setTargetAtTime(this.rate * this.jit * TWIN, c, k); } return this; }
  setPos(p) { this.follow = p && p.isObject3D ? p : null; this._pos(xyz(p)); return this; }
  setFilter(f) { if (this.lp) this.lp.frequency.setTargetAtTime(cl(f, 40, 20000), this.a.ac.currentTime, 0.06); return this; }
  _pos(q) { if (q && this.pan) { const c = this.a.ac, t = c.currentTime; ['positionX', 'positionY', 'positionZ'].forEach((k, i) => this.pan[k].setTargetAtTime(q[i], t, 0.02)); this.at = q; } }
  _end() { this.playing = false; this.dead = true; this.a.voices.delete(this); for (const n of this.nodes || []) n.disconnect(); this.nodes = null; this._done(); }
}

class Audio {
  constructor() {
    this.ac = null; this.voices = new Set(); this.buffers = new Map(); this.pending = []; this.want = {}; this.muffle = 0; this.beds = []; this.engines = new Set(); this.lpos = [0, 0, 0];
    this.volumes = { master: 0.9, sfx: 1, ambience: 0.9, music: 0.75, voice: 1 };
    try { Object.assign(this.volumes, JSON.parse(localStorage.getItem('lom.volumes') || '{}')); } catch { /* private mode */ }
    this.S = { on: false, auto: true, exert: 0, stress: 0, load: 0, phase: 0, t: 0, beat: 0, lastStep: 0 };
  }
  _guard(fn, d) { try { return fn(); } catch (e) { warn('err' + e.message, e.message); return d; } }

  // ---- graph --------------------------------------------------------------------------------------------------------
  //  source -> filter -> gain -> panner -> [sfx|ambience bus] -> duck -> world gain -> muffle low-pass ┐
  //                         └-> reverb send -> convolver (A/B crossfade) ----------------^            ├-> master -> compressor -> limiter -> out
  //  body bus (inside the helmet), music, voice ----------------------------------------------------- ┘
  unlock() { return this._guard(() => { if (!this.ac) this._build(new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' })); if (!this.paused) this.ac.resume?.().catch?.(() => {}); this._flush(); }); }
  _build(ac) {
    this.ac = ac; const G = (v = 1) => { const g = ac.createGain(); g.gain.value = v; return g; };
    this.master = G(this.volumes.master); const comp = ac.createDynamicsCompressor(), lim = ac.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 2.5; comp.knee.value = 14; comp.attack.value = 0.02; comp.release.value = 0.3;
    lim.threshold.value = -4; lim.ratio.value = 20; lim.knee.value = 0; lim.attack.value = 0.002; lim.release.value = 0.12;
    const trim = G(0.8); this.master.connect(comp); comp.connect(lim); lim.connect(trim); trim.connect(ac.destination); this.out = trim;
    this.lp1 = ac.createBiquadFilter(); this.lp2 = ac.createBiquadFilter(); for (const f of [this.lp1, this.lp2]) { f.type = 'lowpass'; f.Q.value = 0.6; f.frequency.value = 20000; }
    this.world = G(); this.hp = ac.createBiquadFilter(); this.hp.type = 'highpass'; this.hp.Q.value = 0.5; this.hp.frequency.value = 10; this.world.connect(this.hp); this.hp.connect(this.lp1); this.lp1.connect(this.lp2); this.lp2.connect(this.master);
    this.bus = {}; this.duckG = {};
    for (const b of ['sfx', 'ambience', 'music', 'voice', 'body']) { const g = (this.bus[b] = G(this.volumes[b === 'body' ? 'sfx' : b])), d = (this.duckG[b] = G()); g.connect(d); d.connect(b === 'sfx' || b === 'ambience' ? this.world : this.master); }
    this.send = G(); this.rev = null; this.setMuffle(this.muffle, 0);
    this._voiceFX();
    document.addEventListener('visibilitychange', () => this._guard(() => { if (this.paused) return; if (document.hidden) ac.suspend().catch(() => {}); else ac.resume().catch(() => {}); }));
  }
  _flush() { const w = this.want; if (w.space !== undefined) this.space(w.space); if (w.ambience) this.ambience(...w.ambience); if (w.music) this.music(...w.music); this.want = {}; const p = this.pending; this.pending = []; p.forEach((f) => f()); if (this.S.on) this._suitOn(); }
  _voiceFX() { // band-limited radio chain: high-pass 330, presence, saturation, low-pass 3.1k
    const ac = this.ac, hp = ac.createBiquadFilter(), pk = ac.createBiquadFilter(), lp = ac.createBiquadFilter(), lp2 = ac.createBiquadFilter(), ws = ac.createWaveShaper(), cp = ac.createDynamicsCompressor();
    hp.type = 'highpass'; hp.frequency.value = 330; hp.Q.value = 0.9; pk.type = 'peaking'; pk.frequency.value = 1700; pk.gain.value = 6; pk.Q.value = 0.8; lp.type = lp2.type = 'lowpass'; lp.frequency.value = 3000; lp2.frequency.value = 3300; lp.Q.value = 1;
    const cv = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = i / 512 - 1; cv[i] = (Math.tanh(3.2 * x + 0.15) - Math.tanh(0.15)) * 0.62; } ws.curve = cv; ws.oversample = '2x'; cp.threshold.value = -24; cp.ratio.value = 6; cp.release.value = 0.12;
    hp.connect(pk); pk.connect(cp); cp.connect(ws); ws.connect(lp); lp.connect(lp2); lp2.connect(this.bus.voice); this.radioIn = hp;
  }

  // ---- loading ------------------------------------------------------------------------------------------------------
  _load(file) {
    let p = this.buffers.get(file); if (p) return p;
    p = fetch(BASE + file + '.mp3').then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); }).then((b) => this.ac.decodeAudioData(b)).catch((e) => { warn('f' + file, `${file}.mp3: ${e.message}`); return null; });
    this.buffers.set(file, p); return p;
  }
  _files(id) { const r = resolve(id); if (!r) return []; const d = MAN[r.key]; return d.n ? (r.n ? [r.key + '_' + r.n] : Array.from({ length: d.n }, (_, i) => `${r.key}_${i + 1}`)) : [r.key]; }
  preload(ids = []) { return this._guard(() => { const L = new Set(); for (const id of [].concat(ids)) { const bed = BEDS[id], en = ENGINES[id]; const list = bed ? [...Object.keys(bed.layers), ...bed.scatter.flatMap((s) => [s.id, s.then])] : en ? Object.keys(en.layers) : [MAN['music_' + id] ? 'music_' + id : id]; list.filter(Boolean).forEach((x) => this._files(x).forEach((f) => L.add(f))); }
    const go = () => Promise.all([...L].map((f) => this._load(f))); return this.ac ? go() : new Promise((r) => this.pending.push(() => go().then(r))); }, Promise.resolve()); }

  // ---- one-shots and loops ------------------------------------------------------------------------------------------
  play(id, o) { const h = new Handle(this, id); this._guard(() => this._play(h, id, o || {})); return h; }
  _play(h, id, o) {
    const r = resolve(id) || (MAN['music_' + id] ? { key: 'music_' + id, n: 0 } : null); if (!r) { warn('id' + id, `unknown sound id "${id}"`); h.dead = true; h._done(); return; }
    const d = MAN[r.key], loop = o.loop ?? !!d.loop; h.key = r.key; h.made = this.ac ? this.ac.currentTime : 0; h.vol = cl(o.vol ?? 1, 0, 8); h.rate = cl(o.rate ?? 1, 0.05, 8); h.follow = o.pos && o.pos.isObject3D ? o.pos : null; h.at = xyz(o.pos);
    if (!this.ac) { if (loop) this.pending.push(() => { if (!h.dead) this._play(h, id, { ...o, vol: h.vol, rate: h.rate, pos: h.follow || h.at }); }); else { h.dead = true; h._done(); } return; }
    if (!loop && (this.paused || this.ac.state === 'suspended')) { h.dead = true; h._done(); return; }
    let n = r.n; if (d.n && !n) { do n = 1 + Math.floor(Math.random() * d.n); while (n === d.last && d.n > 1); d.last = n; }
    const t0 = this.ac.currentTime; h.loop = loop; h.n = n; h.jit = !loop && d.jit ? 1 + rnd(-d.jit, d.jit) : 1; h.base = d.vol;
    this._load(d.n ? `${r.key}_${n}` : r.key).then((buf) => this._guard(() => {
      if (!buf || h.dead) { h.dead = true; h._done(); return; } if (!loop && this.ac.currentTime - t0 > 1.5 && buf.duration < 2.5 && !o.late) { h.dead = true; h._done(); return; } // arrived too late to mean anything
      this._start(h, buf, d, o, o.delay ? Math.max(0, o.delay - (this.ac.currentTime - t0)) : 0);
    }));
  }
  _start(h, buf, d, o, delay = 0) {
    let live = 0; for (const v of this.voices) if (!v.dead) live++; if (live >= MAX_VOICES) this._steal();
    const ac = this.ac, s = ac.createBufferSource(), g = ac.createGain(), t = ac.currentTime + delay, target = h.base * h.vol, fade = num(o.fade, 0); s.buffer = buf; s.playbackRate.value = h.rate * h.jit; h.nodes = [s, g]; const skip = [].concat(d.skip || 0)[(h.n || 1) - 1] || 0;
    let head = s, two = null; if (h.loop && d.twin) { two = h.twin = ac.createBufferSource(); two.buffer = buf; two.playbackRate.value = h.rate * h.jit * TWIN; head = ac.createGain(); head.gain.value = Math.SQRT1_2; s.connect(head); two.connect(head); h.nodes.push(two, head); }
    if (o.filter) { h.lp = ac.createBiquadFilter(); h.lp.type = 'lowpass'; h.lp.frequency.value = o.filter; h.lp.Q.value = 0.5; if (o.sweep) h.lp.frequency.setTargetAtTime(o.sweep[0], t + 0.8, o.sweep[1]); head.connect(h.lp); head = h.lp; h.nodes.push(h.lp); }
    head.connect(g); let post = g; const arc = o.arc !== false && h.loop && ARCS[h.key]; if (arc) { h.arc = { d: arc, g: ac.createGain(), f: ac.createBiquadFilter() }; h.arc.f.type = 'lowpass'; h.arc.f.Q.value = 0.4; g.connect(h.arc.f); h.arc.f.connect(h.arc.g); post = h.arc.g; h.nodes.push(h.arc.f, h.arc.g); h.arc.t0 = ac.currentTime; this._arc(h, true); }
    if (h.loop) for (const x of two ? [s, two] : [s]) { x.loop = true; if (d.loop) { x.loopStart = MARGIN; x.loopEnd = Math.min(MARGIN + d.loop, buf.duration); } }
    g.gain.value = target; if (fade > 0) { const q = ac.createGain(); q.gain.setValueAtTime(0, t); q.gain.linearRampToValueAtTime(1, t + fade); post.connect(q); post = q; h.nodes.push(q); } // on a gain of its own: setVolume, called on every frame, must not hold the fade up
    const curve = !h.loop && LEVEL[h.key]; if (curve) { const c = ac.createGain(), v = Float32Array.from(curve, (x) => 10 ** (x / 20)); c.gain.setValueCurveAtTime(v, t, (v.length - 1) * LEVEL_STEP); post.connect(c); post = c; h.nodes.push(c); } // no value of its own before the curve: now and then that kept the curve from ever starting
    const bus = this.bus[o.bus || d.bus || 'sfx'] || this.bus.sfx; let out = post;
    if (h.follow) h.at = xyz(h.follow);
    if (h.at) { const p = (h.pan = ac.createPanner()); let near = 0; for (const v of this.voices) if (v.pan?.panningModel === 'HRTF') near++; p.panningModel = near < 14 ? 'HRTF' : 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = num(o.ref, d.ref || 2); p.rolloffFactor = num(o.rolloff, 1.15); p.maxDistance = 400;
      p.positionX.value = h.at[0]; p.positionY.value = h.at[1]; p.positionZ.value = h.at[2]; post.connect(p); out = p; h.nodes.push(p); }
    out.connect(o.dest || bus);
    const wet = num(o.wet, d.wet ?? (h.at ? 0.35 : 0)); if (wet > 0 && (d.bus || 'sfx') !== 'body' && !o.dest) { const w = ac.createGain(); // far sounds keep more of their reverb than their direct level
      w.gain.value = wet; if (h.at) { const dist = Math.hypot(h.at[0] - this.lpos[0], h.at[1] - this.lpos[1], h.at[2] - this.lpos[2]), rf = num(o.ref, d.ref || 2); w.gain.value = wet * Math.pow(rf / Math.max(rf, dist), 0.55); } post.connect(w); w.connect(this.send); h.nodes.push(w); }
    h.src = s; h.gain = g; h.playing = true; h.born = ac.currentTime; this.voices.add(h); s.onended = () => h._end(); const any = () => MARGIN + Math.random() * d.loop, once = d.loop && !h.loop, off = num(o.offset, h.loop && d.loop ? any() : once ? MARGIN + skip : skip);
    if (once) s.start(t, off, d.loop - skip); else s.start(t, off); two?.start(t, any()); // a loop asked for once ends where it would begin again
    const len = o.dur ?? (once ? (d.loop - skip) / s.playbackRate.value - 0.06 : 0); if (len > 0) { const q = Math.min(0.12, len / 8); g.gain.setTargetAtTime(0, t + len, once && !o.dur ? 0.012 : q); if (o.dur) { s.stop(t + len + q * 7); two?.stop(t + len + q * 7); } }
  }
  _arc(h, now) { // breakpoint curves [seconds, gain, low-pass Hz]; before lift-off the first pair swells from ignition
    const c = this.ac.currentTime, L = this.liftoff && !this.liftoff.h.dead ? c - this.liftoff.at : -1, P = L >= 0 ? h.arc.d.flight : h.arc.d.pad, x = L >= 0 ? L : c - h.arc.t0; let i = 0; while (i < P.length - 2 && x > P[i + 1][0]) i++;
    const [a, b] = [P[i], P[i + 1]], k = cl((x - a[0]) / (b[0] - a[0])), g = a[1] + (b[1] - a[1]) * k, f = a[2] * Math.pow(b[2] / a[2], k), T = now ? 0.001 : 0.12; h.arc.g.gain.setTargetAtTime(g, c, T); h.arc.f.frequency.setTargetAtTime(f, c, T); }
  _sweep() { // the scene changed under us: whatever loops it left behind ends here
    const w = typeof window === 'undefined' ? null : window.__inst, c = this.ac.currentTime; if (w && w !== this.inst) { if (this.inst) { const old = (x) => x.made <= this.lastTick + 1e-3; this.engines.forEach((e) => { if (old(e)) e.stop(0.6); }); this.voices.forEach((v) => { if (v.loop && !v.keep && old(v)) v.stop(0.6); }); if (this.voice_ && old(this.voice_)) this.voice_.stop(0.3); if (this.S.auto && this.S.on) this._suitEnd(); } this.inst = w; } this.lastTick = c; }
  _suitEnd() { this.S.on = false; this.S.load = 0; this._suitOff(); }
  _steal() { let best = null, score = 1e9; for (const v of this.voices) { if (v.loop || v.dead || v.key.startsWith('music_')) continue; const s = v.base * v.vol * (v.at ? 1 / (1 + Math.hypot(v.at[0] - this.lpos[0], v.at[2] - this.lpos[2]) / 4) : 1) - (this.ac.currentTime - v.born) * 0.05; if (s < score) { score = s; best = v; } } best?.stop(0.03); }
  stopAll(fade = 0.5) { this._guard(() => { this.pending = []; this.engines.forEach((e) => e.stop(fade)); [...this.voices].forEach((v) => { if (!v.keep) v.stop(fade); }); this.voice_?.stop(); if (this.S.auto && this.S.on) this._suitEnd(); }); }

  airlock(inward = true) { this._guard(() => { const o = { bus: 'body', wet: 0, late: true }; // carried through the metal and the suit, so the thin air outside does not muffle it twice
    for (const h of [this.play(inward ? 'airlock_door_1' : 'airlock_door_2', { ...o, vol: 0.55, filter: inward ? 700 : 9000, sweep: [inward ? 6000 : 700, 1.2] }), this.play('airlock_cycle', { ...o, vol: 0.45, delay: 1.1, filter: inward ? 380 : 9000, sweep: [inward ? 11000 : 260, 1.6], dur: 6 })]) h.keep = true; }); }

  // ---- engines ------------------------------------------------------------------------------------------------------
  engine(id, o) {
    const self = this, st = { level: 0, rate: null }, L = []; let dead = false;
    const e = {
      id, made: self.ac ? self.ac.currentTime : 0, set(p = {}) { if (dead) return e; self._guard(() => { if (p.level != null) st.level = cl(p.level, 0, 1.5); if (p.rate != null) st.rate = cl(p.rate, 0, 2); const l = st.level, r = st.rate ?? l;
        for (const x of L) { x.h.setVolume(x.d.g(l, r), 0.12); x.h.setRate(x.d.r(l, r), 0.15); if (x.d.f) x.h.setFilter(x.d.f(l, r)); if (p.pos) x.h.setPos(p.pos); } }); return e; },
      stop(fade = 0.6) { if (dead) return; dead = true; self.engines.delete(e); L.forEach((x) => x.h.stop(fade)); },
      get level() { return st.level; },
    };
    this._guard(() => { let def = ENGINES[id]; if (!def) { const r = resolve(id); if (!r) { warn('en' + id, `unknown engine "${id}"`); return; } def = { layers: { [r.key]: { g: (l) => l, r: (l, r2) => 0.6 + 0.6 * r2 } } }; }
      for (const [k, d] of Object.entries(def.layers)) L.push({ d, h: this.play(k, { loop: true, vol: 0, filter: d.f ? d.f(0, 0) : 0, ...(o || {}) }) }); this.engines.add(e); if (o) e.set(o); });
    return e;
  }

  // ---- ambience, music, space ---------------------------------------------------------------------------------------
  ambience(id, fade = 2.5) { this._guard(() => {
    if (!this.ac) { this.want.ambience = [id, fade]; return; } if (id && !BEDS[id] && !resolve(id) && BEDS[ALIASES[id]]) id = ALIASES[id]; if (ALIASES[id] && BEDS[ALIASES[id]]) id = ALIASES[id];
    if (this.bedId === id && id) return; this.bedId = id || null; if (this.bed) { this.bed.layers.forEach((h) => h.stop(fade * 1.4)); this.bed = null; } if (!id) return;
    let b = BEDS[id]; if (!b) { const r = resolve(id); if (!r) { warn('bed' + id, `unknown ambience "${id}"`); return; } b = { layers: { [r.key]: 1 }, scatter: [] }; }
    this.bed = { layers: Object.entries(b.layers).map(([k, v]) => { const h = this.play(k, { loop: true, vol: v, fade: Math.max(0.05, num(fade, 2.5)) }); h.keep = true; return h; }), scatter: b.scatter.map((s) => ({ s, t: rnd(s.every[0] * 0.4, s.every[1] * 0.7) })) };
    if (b.space !== undefined) this.space(b.space);
  }); return this; }
  _scatter(dt) { const b = this.bed; if (!b) return; for (const x of b.scatter) { x.t -= dt; if (x.t > 0) continue; const s = x.s; x.t = rnd(...s.every); let pos = null; if (s.dist) { const a = Math.random() * 6.283, r = s.dist * rnd(0.7, 1.3); pos = [this.lpos[0] + Math.cos(a) * r, this.lpos[1] + rnd(0, 0.25) * r, this.lpos[2] + Math.sin(a) * r]; }
    this.play(s.id, { pos, vol: s.vol * rnd(0.6, 1), late: true }); if (s.then) this.play(s.then, { pos, vol: s.vol, delay: 2.4, late: true }); } }
  music(id, fade = 4, o = {}) { this._guard(() => {
    if (!this.ac) { this.want.music = [id, fade, o]; return; } const k = id && (MAN['music_' + id] ? 'music_' + id : MAN[id] ? id : null); if (id && !k) { warn('mus' + id, `unknown music "${id}"`); return; }
    if (this.cue && this.cue.id === k && !this.cue.dead) return; const old = this.cue; this.cue = null; if (old) { old.stop(fade); old.ended.then(() => { if (this.cue?.id !== old.id) this.buffers.delete(old.id); }); } if (!k) return;
    const h = (this.cue = this.play(k, { loop: !!o.loop, vol: num(o.vol, 1), fade: old ? fade : Math.min(fade, 1.5), late: true })); h.keep = true; h.ended.then(() => { if (this.cue === h) { this.cue = null; this.buffers.delete(k); } });
  }); return this; }
  musicLevel(v = 1, sec = 3) { this._guard(() => { if (this.cue && !this.cue.dead) this.cue.setVolume(v, sec); }); return this; }
  space(id) { this._guard(() => {
    if (id && !(id in SPACES)) { warn('sp' + id, `unknown space "${id}"`); return; } id = id || 'none'; if (!this.ac) { this.want.space = id; return; } if (this.spaceId === id) return; this.spaceId = id; const ac = this.ac, t = ac.currentTime;
    if (this.rev) { const r = this.rev; r.in.gain.setTargetAtTime(0, t, 0.05); r.out.gain.setTargetAtTime(0, t + 0.2, 0.5); setTimeout(() => { r.in.disconnect(); r.c.disconnect(); r.out.disconnect(); }, 5000); this.rev = null; }
    const s = SPACES[id]; if (!s) return; const c = ac.createConvolver(), i = ac.createGain(), o = ac.createGain(); c.normalize = false; c.buffer = this._ir(id); i.gain.value = 1; o.gain.setValueAtTime(0, t); o.gain.linearRampToValueAtTime(s.wet * 2.2, t + 0.4); this.send.connect(i); i.connect(c); c.connect(o); o.connect(this.world); this.rev = { c, in: i, out: o };
  }); return this; }
  _ir(id) { this.irs = this.irs || {}; return (this.irs[id] = this.irs[id] || makeIR(this.ac, SPACES[id], id)); }

  // ---- body: footsteps, breathing, heart ----------------------------------------------------------------------------
  footstep(surface = 'concrete', inSuit = false, v = 0.7) { this._guard(() => {
    v = cl(v ?? 0.7, 0, 1.6); let s = String(surface || 'concrete').toLowerCase(); if (!MAN['step_' + s]) { const a = ALIASES[s]; if (!a) warn('sf' + s, `unknown surface "${s}"`); s = a && MAN['step_' + a] ? a : 'concrete'; }
    if (!this.ac) return; const S = this.S, now = this.ac.currentTime, gap = now - S.lastStep; S.lastStep = now; if (S.auto && !!inSuit !== S.on) { S.on = !!inSuit; if (S.on) this._suitOn(); else this._suitOff(); }
    S.load = Math.min(1, S.load + (v > 0.9 ? 0.05 : 0.012) * (gap < 2 ? 1 : 0.3)); const k = 0.35 + 0.75 * v * v, side = (this.foot = -(this.foot || 1)); void side;
    if (inSuit) { // conducted through the boot and the pressure suit: thud plus the low part of the surface, a little grit
      const [thud, cut, grit] = CONDUCT[s] || CONDUCT.concrete; this.play('suit_thud', { vol: k * thud, rate: (v > 0.9 ? 0.93 : 1) * (s === 'metal' ? 1.12 : 1) }); this.play('step_' + s, { vol: k * 1.15, filter: cut, bus: 'body', wet: 0 }); this.play('step_' + s, { vol: k * grit, bus: 'body', wet: 0 });
      if (Math.random() < 0.75) this.play('cloth', { vol: 0.35 + 0.5 * v, delay: 0.09 }); if (Math.random() < 0.22) this.play('servo', { vol: 0.6, delay: 0.05 });
    } else { this.play('step_' + s, { vol: k }); if (Math.random() < 0.3) this.play('cloth', { vol: 0.25 * v }); }
    if (v > 1.15) this.play('land', { vol: inSuit ? 0.75 : 0.5, filter: inSuit ? 500 : 6000 });
  }); }
  suit(on) { this.S.auto = false; on = !!on; if (on === this.S.on && (this.S.fan || !this.ac)) return; this.S.on = on; this._guard(() => { if (on) this._suitOn(); else this._suitOff(); }); }
  _suitOn() { if (!this.ac || this.S.fan) return; this.S.fan = this.play('suit_fan', { loop: true, fade: 1.2 }); this.S.fan.keep = true; this.S.t = 0.8; this.S.phase = 0; }
  _suitOff() { this.S.fan?.stop(0.8); this.S.fan = null; }
  exert(x) { this.S.exert = cl(x); } stress(x) { this.S.stress = cl(x); }
  _body(dt) { const S = this.S; S.load = Math.max(0, S.load - dt * 0.028); const e = Math.min(1, Math.max(S.exert, S.load, S.stress * 0.8));
    if (S.on) { S.t -= dt; if (S.t <= 0) { const period = 4.6 - 2.9 * e, inn = S.phase === 0, hard = e > 0.5; S.t = period * (inn ? 0.42 : 0.58) * rnd(0.93, 1.07); S.phase ^= 1;
      const deep = inn && e < 0.4 && Math.random() < 0.09; if (inn) S.deep = deep; if (S.deep) S.t *= 1.35; // now and then a long one, and no two the same: level, pitch, colour
      this.play((hard ? 'breath_hard_' : 'breath_') + (inn ? 'in' : 'out'), { vol: (0.55 + 0.6 * e) * 10 ** (rnd(-1.4, 1.4) / 20) * (S.deep ? 1.15 : 1), rate: (0.94 + 0.16 * e) * rnd(0.92, 1.08) * (S.deep ? 0.84 : 1), filter: 3000 * 3 ** Math.random() }); if (inn && Math.random() < 0.82) this.play('regulator', { vol: (0.5 + 0.5 * e) * rnd(0.75, 1.15), delay: rnd(0.03, 0.12), rate: rnd(0.92, 1.08) }); } }
    if (S.stress > 0.25) { S.beat -= dt; if (S.beat <= 0) { S.beat = 60 / (72 + 70 * S.stress); this.play('heartbeat', { vol: 1.2 * (S.stress - 0.15) }); } } }
  setMuffle(m = 0, sec = 0.4) { this._guard(() => { this.muffle = m = cl(m); if (!this.ac) return; const t = this.ac.currentTime, f = 20000 * Math.pow(0.055, m), k = Math.max(0.001, num(sec, 0.4) / 3); this.lp1.frequency.setTargetAtTime(f, t, k); this.lp2.frequency.setTargetAtTime(Math.min(20000, f * 2.5), t, k); this.hp.frequency.setTargetAtTime(10 + 100 * m * m, t, k); this.world.gain.setTargetAtTime(1 - 0.4 * m, t, k); }); }

  // ---- voices -------------------------------------------------------------------------------------------------------
  // Nobody speaks aloud: lines are subtitles. A radio line opens and closes with the set's own click, so you know to look; people beside you, the PA and the tape make no sound here.
  radio(text = '', o = {}) {
    o = o || {}; const mode = o.mode || (o.voice === 'pa' ? 'pa' : 'radio'), h = new Handle(this, 'radio'); h.duration = 0;
    if (mode === 'radio' && o.squelch !== false) this._guard(() => { if (this.ac && !this.paused && this.ac.state !== 'suspended') this.play('squelch_in', { vol: o.vol ?? 1 }); });
    h.dead = true; h._done(); return h;
  }
  _setDuck(a, t = 0.25) { const c = this.ac; if (!c) return; for (const b of DUCKED) this.duckG[b].gain.setTargetAtTime(1 - a * (b === 'music' ? 1.1 : 1), c.currentTime, a ? t / 3 : 0.35); }
  duck(amount = 0.5, seconds = 1.5) { this._guard(() => { this._setDuck(cl(amount, 0, 0.9)); this.duckT = num(seconds, 1.5); }); }

  // ---- frame, pause, volume -----------------------------------------------------------------------------------------
  listener(cam) { if (!this.ac || !cam) return; this._guard(() => { const e = cam.matrixWorld.elements, L = this.ac.listener, t = this.ac.currentTime + 0.02; for (const i of [4, 5, 6, 8, 9, 10, 12, 13, 14]) if (!isFinite(e[i])) return; this.lpos = [e[12], e[13], e[14]];
    if (L.positionX) { const s = (p, v) => p.setTargetAtTime(v, t, 0.015); s(L.positionX, e[12]); s(L.positionY, e[13]); s(L.positionZ, e[14]); s(L.forwardX, -e[8]); s(L.forwardY, -e[9]); s(L.forwardZ, -e[10]); s(L.upX, e[4]); s(L.upY, e[5]); s(L.upZ, e[6]); } else { L.setPosition(e[12], e[13], e[14]); L.setOrientation(-e[8], -e[9], -e[10], e[4], e[5], e[6]); } }); }
  update(dt) { if (!this.ac || this.paused) return; this._guard(() => { dt = cl(dt, 0, 0.25); this._sweep(); for (const v of this.voices) if (v.arc && !v.dead) this._arc(v); if (this.liftoff?.h.dead) this.liftoff = null; this._body(dt); this._scatter(dt); for (const v of this.voices) if (v.follow) v._pos(xyz(v.follow)); if (this.duckT > 0 && (this.duckT -= dt) <= 0 && !this.voice_) this._setDuck(0); }); }
  pause(p = true) { this._guard(() => { this.paused = !!p; if (!this.ac) return; const t = this.ac.currentTime, g = this.master.gain; clearTimeout(this.pt); g.cancelScheduledValues(t); if (p) { g.setTargetAtTime(0, t, 0.04); this.pt = setTimeout(() => { if (this.paused) this.ac.suspend().catch(() => {}); }, 220); } else { this.ac.resume().catch(() => {}); g.setTargetAtTime(this.volumes.master, this.ac.currentTime, 0.08); } }); }
  setVolume(bus, v) { this._guard(() => { if (!(bus in this.volumes)) { warn('vb' + bus, `unknown bus "${bus}"`); return; } this.volumes[bus] = cl(v); try { localStorage.setItem('lom.volumes', JSON.stringify(this.volumes)); } catch { /* private mode */ } if (!this.ac) return; const t = this.ac.currentTime; if (bus === 'master') { if (!this.paused) this.master.gain.setTargetAtTime(this.volumes.master, t, 0.03); } else { this.bus[bus].gain.setTargetAtTime(this.volumes[bus], t, 0.03); if (bus === 'sfx') this.bus.body.gain.setTargetAtTime(this.volumes.sfx, t, 0.03); } }); }
  ids() { return Object.keys(MAN); }
}

export const audio = new Audio();
export default audio;
