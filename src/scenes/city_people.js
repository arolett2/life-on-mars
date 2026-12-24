// Life among the people of Novy Rassvet. Who has something to say looks up when you come near, turns round and calls out, once; lib/story/matters.js knows who that is.
// Everybody else answers with one line when spoken to: walkers stop for it and go on afterwards, people in a talk look round and turn back.
import * as THREE from 'three';
import { news, iceLeft } from '../lib/story/matters.js';
import { FOUNTAIN } from '../lib/story/town.js';
const NEAR = { pavlenko: 5.5, lida: 7, whitlock: 5, anton: 5.5, vera: 6, nadya: 7.5 }, WHO = { pavlenko: 'Pavlenko', lida: 'Lida', whitlock: 'Whitlock', anton: 'Anton', vera: 'Vera', nadya: 'Nadya' };

export function createTown(ctx, { folk, pav, nadya, rooms = {} }) {
  const { interact, player, story } = ctx, a = new THREE.Vector3(), b = new THREE.Vector3(), items = [], people = {}, called = {}; let t = 0, off = [];
  for (const r of Object.values(rooms)) for (const k in r.named || {}) people[k] = r.named[k]; if (pav) people.pavlenko = pav; if (nadya) people.nadya = nadya;
  const dist = (p) => { p.root.getWorldPosition(a); return Math.abs(a.y - player.pos.y) > 2 ? 99 : Math.hypot(a.x - player.pos.x, a.z - player.pos.z); };
  const toward = (p) => { p.root.getWorldPosition(a); return Math.atan2(-(player.pos.x - a.x), -(player.pos.z - a.z)); };
  const seated = (p) => !!p.home?.seat, back = (p) => { p.lookAt?.(null); if (p.route) p.walkTo(p.route.pts, { loop: true, speed: p.route.speed, round: true }); else if (!seated(p) && p.home) { p.play?.(p.home.anim, { fade: 0.6 }); p.face?.(p.home.yaw); } };
  const turn = (p) => { if (!seated(p) && p.home) { p.stop?.(); p.play?.('listen', { fade: 0.35 }); let d = toward(p) - (p.home.yaw ?? 0); d = Math.atan2(Math.sin(d), Math.cos(d)); p.face?.(p.route || Math.abs(d) > 0.9 ? toward(p) : p.home.yaw); } };

  // ---- one line from everybody
  const kind = (p) => { const id = p.id || ''; return id === 'crew_04' ? 'sweeper' : /^crew/.test(id) ? 'hand' : 'citizen'; };
  async function word(p) {
    turn(p); const f = story.flags, k = kind(p), n = f['n.fnt'] || 0, own = k === 'citizen' && f['met.nadya'] && n % 3 === 0; // now and then the fountain is what people talk about
    if (k === 'citizen') story.set('n.fnt', n + 1); const list = iceLeft(f) ? FOUNTAIN.dry : FOUNTAIN.wet;
    if (own && !story.talking && story.hail(p, 'Passer-by', list[(n / 3) % list.length | 0])) { setTimeout(() => { if (ctx.instance?.town === T) back(p); }, 5200); return; }
    await story.talk(k, p); if (ctx.instance?.town === T) back(p);
  }
  const add = (p, o) => { const near = () => dist(p) < 3.4, old = interact.items.find((i) => i.object === p.root); if (old) { Object.assign(old, o, { enabled: near }); return; } items.push(interact.add(p.root, { range: 2.6, through: true, enabled: near, ...o })); };

  // ---- the ones with a name
  const T = { people,
    enter() {
      for (const p of folk) if (p !== pav && p !== nadya) add(p, { label: 'Say hello', onUse: () => word(p) });
      if (nadya) add(nadya, { label: 'Talk to Nadya Orlova', onUse: async () => { turn(nadya); await story.talk('nadya', nadya); if (ctx.instance?.town === T) back(nadya); } });
      for (const i of interact.items) if (i.label === 'Talk') i.label = 'Say hello';
      for (const k of ['lida', 'vera', 'anton']) { const p = people[k], i = p && interact.items.find((x) => x.object === p.root); if (!i || i.faces) continue; const was = i.onUse; i.faces = true; // spoken to from behind, they turn round, and turn back afterwards
        i.onUse = async (...x) => { const d = toward(p) - (p.home?.yaw ?? 0), far = !seated(p) && p.home && Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) > 0.9; if (far) p.face?.(toward(p)); await was?.(...x); if (far && ctx.instance?.town === T) p.face?.(p.home.yaw); }; }
    },
    // Called by the scene every frame; looks round four times a second.
    update(dt) {
      t -= dt; if (t > 0 || player.mode !== 'walk') return; t = 0.25; const n = news(story.flags);
      for (const k in n) {
        const p = people[k]; if (!p?.root || !p.root.visible) continue; const d = dist(p), key = k + (n[k].hail || ''); if (d > NEAR[k] + 5 && p.minded) { p.minded = false; if (!story.talking && !seated(p)) back(p); } if (d > NEAR[k]) continue;
        p.root.getWorldPosition(a); a.y += 1.45; b.copy(player.pos); b.y += 1.6; const L = a.distanceTo(b); if (L > 1.2 && player.raycast(b, a.clone().sub(b).divideScalar(L), L - 0.9)) continue; // not through a wall
        if (!p.minded) { p.minded = true; if (!story.talking) { p.lookAt?.(null); if (!seated(p) && k !== 'lida' && k !== 'vera') p.face?.(toward(p)); if (!seated(p) && k !== 'lida' && k !== 'vera') p.play?.(k === 'nadya' || k === 'pavlenko' ? 'wave' : 'nod', { once: true, fade: 0.3 }); } }
        if (n[k].hail && !called[key] && !story.talking && !story.bg && !ctx.ui.docOpen && story.hail(p, WHO[k], n[k].hail)) called[key] = true;
      }
    },
    exit() { items.forEach((i) => i.remove?.()); items.length = 0; off.forEach((f) => f()); off = []; } };
  return T;
}
