// Mission control on the air: single lines, the voice check, and calling them from any part of the flight.
// The answer takes as long as it should feel, and the player can walk away: it is spoken wherever they are by then.
// Nothing of an answer gets lost: it waits while somebody else is speaking, and a line that was cut off is said again.
import * as T from '../../lib/story/control.js';
export function createRadio({ ctx, S, card, ops, K, after, sfx }) {
  const { story, ui } = ctx; let talk = 0, pend = null, now = null, said = {}, climb = {}, chain = 0, epoch = 0, checking = -1, clock = 0, calm = 0, quiet = 0, gates = [], late = null, hiss = null;
  const line = (desk, text, sec, began) => { talk++; const e = epoch, d = T.DESKS[desk]; const p = story.cue({ who: d ? d.who : desk, get text() { began?.(); return text; }, voice: d ? 'control' : undefined, sec }); return Promise.resolve(p).then((v) => { if (e === epoch) talk--; return v; }); };
  const key = () => (S.phase === 'transit' ? S.day : S.phase === 'launch' ? 'launch' : S.phase === 'ascent' ? 'ascent' : S.phase === 'coast' ? 'coast' : null);
  const none = () => (S.phase === 'entry' || (S.phase === 'reentry' && S.plasma > 0.3) ? T.NO_ANSWER.plasma : ['landed', 'home'].includes(S.phase) ? T.NO_ANSWER.parked : ['landing', 'marsUp', 'down'].includes(S.phase) && S.script !== 'reentry' ? T.NO_ANSWER.field : S.phase === 'reentry' ? null : T.NO_ANSWER.far);
  const secs = (s) => Math.min(7, Math.max(2, 1.1 + s.length / 15.5)), onAir = () => story.bg?.id === 'cue';
  const free = () => calm > 0.7 && clock >= quiet && !onAir() && S.phase !== 'entry', room = () => new Promise((r) => gates.push(r));
  // true when every line was heard to its end
  async function speak(a, e, kept) {
    for (const [d, s] of a) for (;;) { if (kept) await room(); if (e !== epoch) return false; const n = chain; let on = false; await line(d, s, secs(s), () => { on = true; }); if (n !== chain || e !== epoch) return false; if (!kept || (on && !story.talking)) break; }
    return true;
  }
  async function deliver(p) { now = p; S.wait = 0; const e = epoch, a = p.old ? [['Marguerite', T.KEPT], ...p.a] : p.a; await room(); if (e !== epoch) return; hiss = sfx('radio_static', { vol: 0.12 }); const heard = await speak(a, e, true); if (e !== epoch) return; hiss?.stop?.(0.4); hiss = null; now = null; if (heard) { said[p.key] = true; if (p.set) story.set?.(p.set, true); } }
  // small remarks give way to an answer that is on the air, and an answer lets a remark finish
  const say = K.say; K.say = (t, sec = 4, who = '') => { if (now && onAir()) { late = { t, sec, who, at: clock }; return; } quiet = clock + Math.min(4, sec); say(t, sec, who); };
  const api = {
    line, busy: () => talk > 0 || card.id === 'poll', waiting: () => !!pend || !!now, hush() { chain++; const b = story.bg; if (b && b.id === 'cue' && !b.vital) story._abort?.(b); },
    check() { const e = epoch; if (checking === e) return; checking = e; K.say('Port Meridian, Perihelion. Voice check.', 2, 'Lark'); after(1.7, async () => { if (e !== epoch) return; if (ops.list.on) ops.list.done.voice = true; sfx('ui_tick', { vol: 0.35 }); await speak(T.VOICE_CHECK, e); }); },
    menu() {
      if (now) { K.say(T.SENT.long(1), 3); return; } if (pend) { K.say(T.SENT.long(Math.max(1, Math.round((S.wait || 60) / 60))), 3); return; } if (card.id === 'poll') return;
      const k = key(), c = k && T.CALLS[k]; if (!c) { const n = none(); if (!n) { K.say('Only the wind on the wire. They are listening.', 3); return; } sfx('squelch_in', { vol: 0.7 }); K.say(n[1], 4.5, n[0]); return; }
      sfx('squelch_in', { vol: 0.8 }); const q = c.q.filter((x) => !said[k + x.t] || x === c.q[c.q.length - 1]); card.show({ id: 'radio', title: c.title, options: q.map((x) => x.t), sec: 14, pick: (i) => { const x = q[i]; sfx('squelch_out', { vol: 0.8 }); K.say(x.t, 2.6, 'Lark'); pend = { key: k + x.t, t: c.wait, sec: c.wait, real: c.real, a: x.a, set: x.set }; S.wait = c.real; if (c.real > 60) after(2.8, () => { if (pend) K.say(T.SENT.long(Math.round(c.real / 60)), 4); }); } });
    },
    // what was asked in one chapter and not answered yet is handed over by Marguerite in the next
    reset(phase) { hiss?.stop?.(0.4); hiss = null; epoch++; chain++; talk = 0; climb = {}; gates = []; late = null; calm = quiet = 0; if (phase === 'launch') said = {}; const w = pend || now; pend = now = null; S.wait = 0; if (w && ['transit', 'landing'].includes(phase)) pend = { ...w, t: 11, sec: 11, real: 0, old: true }; },
    update(dt) {
      clock += dt; calm = story.talking || ui.choosing || ui.docOpen ? 0 : calm + dt;
      if (late && !(now && onAir())) { const l = late; late = null; if (clock - l.at < 8) K.say(l.t, l.sec, l.who); }
      if (gates.length && free()) gates.shift()();
      if (pend) { pend.t -= dt; S.wait = Math.max(0, pend.real * Math.min(1, pend.t / pend.sec)); if (pend.t <= 0) { const p = pend; pend = null; deliver(p); } }
      if (S.phase === 'ascent') { const idle = !story.bg && !talk; const go = (id) => { if (climb[id] || !idle) return; climb[id] = true; line(...T.CLIMB[id], 2.8); }; if (S.stage === 1 && S.alt > 1.2 && S.alt < 6) go('roll'); else if (S.stage === 1 && S.alt > 26 && S.alt < 58) go('loud'); else if (S.stage === 2 && S.thrust > 0.6) { climb.t2 = (climb.t2 || 0) + dt; if (climb.t2 > 5 && climb.t2 < 9) go('second'); } }
    },
  };
  return api;
}
