// The display of the live broadcast from Port Meridian: what is written over the pictures from outside. Only that: which camera, and when, is cutaway.js.
// createBroadcast(ctx) -> { show(on), update(o), caption(text, sec), keys(sec), dispose }.   o: { M mission seconds, held, v m/s, alt km, stage, lit [first, second], fuel [first, second], cams [{ n, name, on, able }], place, auto, digits }
// Every number is handed in; nothing is counted here. All sizes hang on --u, which follows the height and width of the window.
import { EVENTS, eventAt } from './events.js';
const el = (tag, cls, parent, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; parent.append(e); return e; };
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), two = (n) => String(n).padStart(2, '0');
export const clock = (M) => { const s = M < 0 ? Math.ceil(-M - 1e-6) : Math.floor(M + 1e-6); return (M < 0 ? '\u2212' : '+') + two(Math.floor(s / 60)) + ':' + two(s % 60); }; // counts down to 00:00 and up from it
export const speed = (v) => String(Math.round(v * 3.6 / (v > 280 ? 10 : 1)) * (v > 280 ? 10 : 1)).replace(/\B(?=(\d{3})+$)/g, '\u2009');
export const height = (km) => (km < 1 ? [String(Math.round(km * 100) * 10), 'm'] : [km < 100 ? km.toFixed(1) : String(Math.round(km)), 'km']);

const CSS = `
.cast{--u:clamp(min(13px,1.35vw),.95vh + .53vw,36px);--ink:#f6efe4;--fire:#ffb45a;position:absolute;inset:0;font:400 var(--u)/1.2 Oswald,'DIN Condensed','Arial Narrow',sans-serif;color:var(--ink);opacity:0;visibility:hidden}
.cast.on{opacity:1;visibility:visible;transition:opacity .22s}
.cast .foot{position:absolute;left:0;right:0;bottom:0;padding:calc(var(--u)*4.4) calc(var(--u)*2.6) calc(var(--u)*1.35);background:linear-gradient(#0000,#0b0d1259 30%,#0b0d12bd 62%,#0b0d12e0)}
.cast .head{position:absolute;left:0;right:0;top:0;height:calc(var(--u)*6.4);padding:calc(var(--u)*1.7) calc(var(--u)*2.6);display:flex;justify-content:space-between;align-items:flex-start;background:linear-gradient(#0b0d1299,#0b0d124d 55%,#0000)}
.cast .mark{display:flex;align-items:center;gap:calc(var(--u)*.7);font-weight:300;font-size:1.22em;white-space:nowrap}.cast .mark svg{width:1.7em;height:1.7em;fill:none;stroke:var(--ink);stroke-width:1.3}.cast .mark svg .ship{fill:var(--fire);stroke:none}
.cast .mark i{font-style:normal;font-weight:500;font-size:.68em;color:var(--fire);margin-left:.35em}
.cast .where{text-align:right;text-shadow:0 1px 5px #000a}.cast .where b{display:block;font-weight:300;font-size:1.22em}
.cast .keys{display:flex;width:max-content;gap:1.05em;margin:.45em -.6em 0 auto;padding:.22em .6em .26em;background:#0b0d1296;font-size:.94em;transition:opacity .6s;opacity:0}.cast .keys.on{opacity:1}.cast .keys span{white-space:nowrap;opacity:.86}.cast .keys span.is{opacity:1;color:var(--fire)}.cast .keys span.off{opacity:.38}.cast .keys kbd{font:500 .9em Oswald,'DIN Condensed','Arial Narrow',sans-serif;margin-right:.42em;padding:0 .42em;border-color:currentColor}
.cast .line{position:relative;height:calc(var(--u)*2.5)}.cast .line u{position:absolute;left:0;right:0;bottom:.35em;height:1px;background:#f6efe466}.cast .line u+u{background:var(--ink);height:2px;bottom:calc(.35em - .5px);transform-origin:left}
.cast .ev{position:absolute;bottom:.35em;transform:translateX(-50%);text-align:center;white-space:nowrap;font-size:.94em;opacity:.62;transition:opacity .5s}.cast .ev::after{content:'';display:block;width:1px;height:.5em;margin:.22em auto 0;background:currentColor}.cast .ev.past{opacity:.4}.cast .ev.next{opacity:1}.cast .ev.now{opacity:1;color:var(--fire)}.cast .ev em{font-style:normal;opacity:.75;margin-left:.45em}
.cast .ev.first{transform:none;text-align:left}.cast .ev.first::after{margin-left:0}.cast .ev.last{transform:translateX(-100%);text-align:right}.cast .ev.last::after{margin-right:0}
.cast .here{position:absolute;bottom:.35em;width:.62em;height:.62em;margin:0 0 -.3em -.31em;background:var(--fire);transform:rotate(45deg)}
.cast .row{display:grid;grid-template-columns:1fr 1fr auto 1fr 1fr;align-items:end;gap:calc(var(--u)*2);margin-top:calc(var(--u)*.55)}
.cast .n{font-weight:300;font-size:2.15em;line-height:1.05;white-space:nowrap}.cast .n small{font-size:.46em;margin-left:.4em;opacity:.8}.cast .l{font-size:.94em;opacity:.78;white-space:nowrap}
.cast .d{display:inline-block;width:.5em;text-align:center}.cast .d.dot-{width:.26em}.cast .d.gap-{width:.18em}
.cast .t{text-align:center;padding:0 calc(var(--u)*1.2)}.cast .t .n{font-size:3.1em;line-height:1}.cast .t .l{min-height:1.2em}
.cast .st{justify-self:stretch;min-width:0}.cast .st .l{display:flex;justify-content:space-between}.cast .st .e{display:flex;gap:.3em;margin-bottom:.42em}.cast .st .e i{width:.3em;height:.92em;background:#f6efe4;opacity:.28}.cast .st .e i.lit{background:var(--fire);opacity:1;box-shadow:0 0 .5em #ff9a3a99}.cast .st .f{height:3px;background:#f6efe440;margin:.3em 0 .1em}.cast .st .f i{display:block;height:100%;background:var(--ink);transform-origin:left}.cast .st{transition:opacity .8s}.cast .st.gone{opacity:.38}
.cast .cap{position:absolute;left:0;right:0;top:calc(var(--u)*7.6);text-align:center;font-weight:300;font-size:1.6em;opacity:0;transition:opacity .35s;text-shadow:0 1px 8px #000b,0 0 2px #0008}.cast .cap span{background:#0b0d1296;padding:.24em .85em .3em}.cast .cap.on{opacity:1}.sidecap .cast .cap{right:auto;left:calc(var(--u)*2.6);top:calc(var(--u)*5.6);text-align:left;font-size:1.3em}.sidecap .cast .cap span{margin-left:-.6em;padding:.2em .6em .26em}
.sidecap .instrument{right:calc(var(--castu)*2.6);bottom:calc(var(--castu)*10.6);width:calc(var(--castu)*11);line-height:0}.sidecap .instrument canvas{width:100%;height:auto}
.cast .two{position:absolute;left:0;right:0;top:calc(var(--u)*7.6);display:none;grid-template-columns:1fr 1fr;padding:0 calc(var(--u)*2.6);text-shadow:0 1px 5px #000c}.cast.split .two{display:grid}.cast .two span{justify-self:start;margin-left:-.6em;padding:.2em .6em .26em;background:#0b0d1296}.cast .two span+span{margin-left:calc(var(--u)*2.6 - .6em)}
.casting .subs{bottom:calc(var(--castu)*11.4);width:min(calc(var(--castu)*46),72vw);font-size:calc(var(--castu)*1.42)}.casting .subs span{background:#0b0d1296;box-decoration-break:clone;-webkit-box-decoration-break:clone;padding:.1em .5em .16em}.casting .subs b{font-size:calc(var(--castu)*1.02);margin-bottom:.15em}
.casting{--castu:clamp(min(13px,1.35vw),.95vh + .53vw,36px)}.casting .objective,.casting .dot,.casting .prompt,.casting .strip{visibility:hidden}.casting .hint{right:auto;left:calc(var(--castu)*2.6);top:calc(var(--castu)*5.6);bottom:auto;text-align:left;font-size:calc(var(--castu)*1.1);max-width:28vw}
.casting .card{left:calc(var(--castu)*2.6);bottom:auto;top:32%;max-width:25vw}`;
let styled = false;
// V and the three kinds of view, over the broadcast and in the cockpit alike
const VIEW = `.viewkey{--u:clamp(min(13px,1.35vw),.95vh + .53vw,36px);position:absolute;right:calc(var(--u)*2.6);top:calc(var(--u)*1.7);margin:0 -.6em 0 0;padding:.2em .6em .24em;background:#0b0d1296;display:flex;gap:.95em;align-items:baseline;font:400 calc(var(--u)*.98)/1.3 Oswald,'DIN Condensed','Arial Narrow',sans-serif;color:#f6efe4;text-shadow:0 1px 5px #000c,0 0 2px #0009;opacity:0;transition:opacity .5s}.viewkey.on{opacity:1}.viewkey span{opacity:.8}.viewkey span.is{opacity:1;color:#ffb45a}.viewkey kbd{font:500 1em Oswald,'DIN Condensed','Arial Narrow',sans-serif;margin:0}.casting .viewkey{top:calc(var(--u)*5.35)}`;

// opt: another broadcast with the same face (landing/cut.js): title, events, kinds, range (a distance in place of the first stage; while update() is given load, what the crew weighs stands there), engines (name of the second)
export function createBroadcast(ctx, opt = {}) {
  const EV = opt.events || EVENTS;
  if (!styled) { styled = true; el('style', '', document.head, CSS + VIEW); }
  const root = ctx.ui.root, box = el('div', 'cast', root); box.style.zIndex = -1; // subtitles stay on top
  const head = el('div', 'head', box), mark = el('div', 'mark', head); mark.innerHTML = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M12 2C6.6 5.6 6.6 18.4 12 22M2.6 15.4h18.8"/><circle class="ship" cx="8.4" cy="8.2" r="2"/></svg>'; el('span', '', mark, opt.title || 'Port Meridian'); el('i', '', mark, 'Live');
  const where = el('div', 'where', head), place = el('b', '', where), keys = el('div', 'keys', where), cap = el('div', 'cap', box), capT = el('span', '', cap), pair = el('div', 'two', box), pairs = [el('span', '', pair), el('span', '', pair)];
  const foot = el('div', 'foot', box), line = el('div', 'line', foot); el('u', '', line); const done = el('u', '', line), nodes = EV.map((e, i) => { const n = el('div', 'ev', line); const end = i === 0 ? ' first' : i === EV.length - 1 ? ' last' : ''; n.className += end; n.style.left = (100 * i / (EV.length - 1)) + '%'; const t = el('span', '', n, e.name), c = el('em', '', n); return { n, t, c, end, k: '', s: '' }; }), now = el('div', 'here', line);
  const row = el('div', 'row', foot);
  // figures that do not jitter: each character has its own box
  const digits = (parent) => { const spans = []; let was = ''; return (s) => { if (s === was) return; was = s; while (spans.length < s.length) spans.push(el('span', 'd', parent)); spans.forEach((x, i) => { const c = s[i] ?? ''; if (x.textContent !== c) x.textContent = c; const k = c === '' ? 'd' : /[:.\u2009]/.test(c) ? (c === '\u2009' ? 'd gap-' : 'd dot-') : 'd'; if (x.className !== k) x.className = k; x.style.display = c === '' ? 'none' : ''; }); }; };
  const cell = (label) => { const c = el('div', '', row), l = el('div', 'l', c, label), n = el('div', 'n', c), v = el('span', '', n), u = el('small', '', n); return { l, u, set: digits(v) }; };
  const V = cell('Speed'), H = cell('Height'); V.u.textContent = 'km/h'; const T = el('div', 't', row), Tl = el('div', 'l', T), Tn = el('div', 'n', T), tick = digits(Tn);
  const stage = (label, n) => { const c = el('div', 'st', row), l = el('div', 'l', c), name = el('span', '', l, label), pc = el('span', '', l), f = el('div', 'f', c), bar = el('i', '', f), e = el('div', 'e', c); c.insertBefore(e, l); const m = Array.from({ length: n }, () => el('i', '', e)); let a = -1, b = -1, g = null; return (lit, fuel, gone) => { lit = Math.round(lit); if (lit !== a) { a = lit; m.forEach((x, i) => x.classList.toggle('lit', i < lit)); } const q = Math.round(fuel * 100); if (q !== b) { b = q; pc.textContent = q + ' %'; } bar.style.transform = `scaleX(${clamp(fuel).toFixed(3)})`; if (gone !== g) { g = gone; c.classList.toggle('gone', gone); name.textContent = gone ? 'First stage, falling' : label; } }; };
  const R = opt.range ? cell(opt.range) : null, A = R ? null : stage('First stage', 9), B = stage(opt.engines || 'Second stage', 4);
  const vk = el('div', 'viewkey', root); el('kbd', '', vk, 'V'); const kinds = [['seat', 'Cockpit'], ['ground', 'Ground'], ['ship', opt.kinds?.[2] || 'Rocket']].map(([k, n]) => [k, el('span', '', vk, n)]); let vkNow = null, vkLeft = 0;
  let on = false, capLeft = 0, keyLeft = 0, sig = ''; const text = (e, s) => { if (e.textContent !== s) e.textContent = s; };
  return {
    box, get on() { return on; },
    show(yes) { if (yes === on) return; on = yes; box.classList.toggle('on', yes); root.classList.toggle('casting', yes); root.classList.toggle('sidecap', yes && !!opt.range); if (!yes) { capLeft = keyLeft = 0; cap.classList.remove('on'); keys.classList.remove('on'); } },
    // what has to be said about the picture: a jump in time, the end of the broadcast
    // which kind of view is on; it stays on the screen until V has been used once, later for some seconds after each change
    view(dt, k, fresh) { if (k !== vkNow) { vkNow = k; vkLeft = 5; kinds.forEach(([n, e]) => e.classList.toggle('is', n === k)); } vkLeft -= dt; vk.classList.toggle('on', !!k && (fresh || vkLeft > 0)); },
    caption(t, sec = 3.2) { capT.textContent = t; capLeft = sec; }, keys(sec = 6) { keyLeft = Math.max(keyLeft, sec); },
    update(dt, o) {
      tick(clock(o.M)); text(Tl, o.held ? 'Holding' : 'Mission time'); V.set(speed(o.v)); const [h, u] = height(Math.max(0, o.alt)); H.set(R && o.alt < 0.1 ? String(Math.max(0, Math.round(o.alt * 1000))) : h); text(H.u, u); if (R && o.load != null) { text(R.l, 'Load'); R.set(o.load.toFixed(1)); text(R.u, 'g'); } else if (R) { const [x, y] = o.range < 100 ? [String(Math.round(Math.max(0, o.range))), 'm'] : height(o.range / 1000); text(R.l, opt.range); R.set(x); text(R.u, y); } else A(o.lit[0], o.fuel[0], o.stage === 2); B(o.lit[1], o.fuel[1], false);
      // the line: evenly spaced marks, true time between any two of them
      const { i, k } = eventAt(o.M, EV), x = clamp((i + k) / (EV.length - 1)); now.style.left = (x * 100).toFixed(2) + '%'; done.style.transform = `scaleX(${x.toFixed(4)})`;
      nodes.forEach((n, j) => { const e = EV[j], d = e.M - o.M, s = d > 0 && j === i + 1 ? 'next' : d <= 0 && d > -3.5 ? 'now' : d <= 0 ? 'past' : ''; if (s !== n.k) { n.k = s; n.n.className = 'ev ' + s + n.end; } const c = s === 'next' && !o.held ? (d < 60 ? Math.max(1, Math.ceil(d - 1e-6)) + ' s' : Math.floor(d / 60) + ' min ' + two(Math.floor(d % 60))) : ''; if (c !== n.s) { n.s = c; n.c.textContent = c; } });
      if (capLeft > 0) capLeft -= dt; cap.classList.toggle('on', capLeft > 0.3); if (keyLeft > 0) keyLeft -= dt; keys.classList.toggle('on', keyLeft > 0);
      text(place, o.place); box.classList.toggle('split', !!o.pair); if (o.pair) o.pair.forEach((p, j) => text(pairs[j], p));
      const sg = JSON.stringify([o.cams, o.auto, o.digits]); if (sg !== sig) { sig = sg; keys.replaceChildren(); const key = (k, t, c) => { const s = el('span', c, keys); if (k) el('kbd', '', s, k); s.append(t); }; o.cams.forEach((c) => key(o.digits ? String(c.n) : '', c.name, c.on ? 'is' : c.able ? '' : 'off')); key(o.digits ? '0' : '', 'Director', o.auto ? 'is' : '');  }
    },
    dispose() { this.show(false); box.remove(); vk.remove(); },
  };
}
