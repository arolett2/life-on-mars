// The people who put you into the ship: Ita and Per in the white room. Who has a suit on is spoken to as crew, who has not is spoken to about it.
// Their talk, and what the others at the port say about the suit, is hung into the story from here.
import { NODES } from '../../lib/story/nodes.js';

// the same people in other clothes: everything on a body that is not skin takes a new colour and keeps its folds, seams and wear
export function dress(p, { cloth = null, hat = null, keep = 0.12 } = {}) {
  for (const m of p.meshes) { const part = m.userData.part, col = part === 'helmet' ? hat : part === 'body' ? cloth : null; if (!col) continue;
    const src = m.userData.baseMat, n = src.clone(); n.userData = { ...src.userData }; const patch = src.onBeforeCompile, key = src.customProgramCacheKey; if (src.defines) n.defines = { ...src.defines }; const rgb = col.map((v) => v.toFixed(3)).join(',');
    n.onBeforeCompile = function (s, r) { patch.call(this, s, r); s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_fragment>', `{ float dL = dot(diffuseColor.rgb, vec3(.3, .55, .15)), dK = (1. - pMetal) * ${part === 'body' ? '(1. - smoothstep(.02, .25, pSkin))' : '1.'}; diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(${rgb}) * clamp(.42 + 2.6 * dL, .3, 1.12), diffuseColor.rgb, ${keep.toFixed(2)}), dK); }\n#include <lights_physical_fragment>`); };
    n.customProgramCacheKey = function () { return key.call(this) + 'dress' + part + rgb; }; m.material = m.userData.baseMat = n; }
  return p;
}

const turn = async (t, k, list) => { const n = t.flag(k) || 0; t.set(k, n + 1); await t.say(list[n % list.length]); };
const ita = { who: 'Ita', async run(t) {
  const suit = t.flag('suit.on');
  if (suit && t.once('ita.suit')) return t.lines('Stand still, Lark. Chin up.', 'Ring is clean. Seal is clean. You did the gloves in the right order. Somebody taught you.', 'You can go in as you are.');
  if (!suit && t.flag('suit.n') && t.once('ita.half')) return t.lines('That is half a suit.', 'Half a suit is a costume. Either the locker again, or the spare. Marguerite has one aboard.');
  if (!suit && t.once('ita.shirt')) return t.lines('In your shirt.', 'It is allowed. The cabin holds air whether you are dressed or not. Mostly.', 'Marguerite keeps a spare on the wall. She will say something about it. Let her.');
  if (t.flag('aboard.first') && t.once('ita.back')) return t.lines('Forgotten something?', 'Vance came out three times. The third time it was only to look at the floor.');
  if (!t.flag('white.signed') && t.once('ita.wall')) return t.say('You have not signed. It is no use pointing at the old one, that was another flight.');
  return turn(t, 'n.ita', ['Nobody is late up here. It is written on the list. I wrote it.', 'I have wiped that hatch every morning for eleven years. It has never once been dirty.', 'When you come home, come up and tell me if the seal squeaked.']);
} };
const per = { who: 'Per', async run(t) {
  if (t.flag('suit.on') && t.once('per.suit')) return t.lines('Hold out the arm with the gauge.', 'A third of a bar, and it stays there. I like a needle with no ambition.');
  if (t.flag('aboard.first') && t.once('per.back')) return t.say('Out again. Good. Then I get to close it twice.');
  return turn(t, 'n.per', ['I shut the door behind you. That is all I do. I have shut it on forty-one people, and forty-one came home.', 'There is cake in the second drawer. You did not hear it from me, you smelt it.', 'If you hear knocking after that, it is not me. It is the oxygen, going in.']);
} };

// what the rest of the port says when you come by in orange, or half in it
const SUIT = {
  teo: { on: ['Orange. You look like something the lifeboats are waiting for.'], half: ['You have stopped getting dressed half way. I do that on Sundays.'] },
  padcrew: { on: ['Dressed already. I can see you from the far masts. That is what the colour is for.'] },
  liftman: { on: ['Suited. Then I say Pilot, not Lark, until you are upstairs. It is a rule. I like it.'] },
  crew: { on: ['She is in the suit. Now it is a Tuesday with a launch in it.'] },
  passenger: { on: ['Oh. You are the one who is going. I thought you would be taller, or more worried.'] },
};
for (const [id, l] of Object.entries(SUIT)) { const n = NODES[id]; if (!n || n.suited) continue; const run = n.run; NODES[id] = { ...n, suited: true, async run(t) { if (t.place === 'earth' && !t.flag('returned')) { if (t.flag('suit.on') && t.once('suit.' + id)) await t.lines(...l.on); else if (l.half && t.flag('suit.n') && !t.flag('suit.on') && t.once('half.' + id)) await t.lines(...l.half); } return run.call(this, t); } }; }
NODES.ita = ita; NODES.per = per;

export async function createCrew(ctx, { scene, room, folk }) {
  const { people, player, interact, story, audio } = ctx, F = 78, flag = (k) => { try { return story.flag(k); } catch { return undefined; } }, probe = room.probes[0], WHITE = [0.60, 0.61, 0.59];
  const mk = async (id, o, look) => { try { const p = dress(await people.spawnPerson(ctx, id, { parent: scene, dust: 0, ...o }), look); p.setProbe(probe); return p; } catch (e) { console.warn('crew', id, e.message); return null; } };
  const I = await mk('crew_02', { pos: [-6.05, F, -189.0], yaw: 0.35, anim: 'clipboard' }, { cloth: WHITE, hat: [0.70, 0.70, 0.68] }), Pr = await mk('crew_01', { pos: [-4.86, F, -191.25], yaw: 2.4, anim: 'idle' }, { cloth: WHITE, hat: [0.16, 0.27, 0.45] });
  if (I) folk.ita = I; if (Pr) folk.per = Pr; let met = false, waved = false, was = false;
  return { ita: I, per: Pr,
    enter() { met = waved = was = false; for (const [k, p] of [['ita', I], ['per', Pr]]) if (p?.root) { p.root.visible = true; interact.add(p.root, { label: 'Talk', range: 2.4, through: true, onUse: () => story.talk(k, p) }); }
      interact.add(room.wall, { label: 'Sign the wall', range: 1.9, through: true, enabled: () => !flag('white.signed') && player.mode === 'walk', onUse: () => { story.set('white.signed'); room.sign(true); try { audio.play('paper', { vol: 0.5 }); } catch { /* quiet */ } story.cue({ who: 'Per', text: 'Forty-two.' }); } }); room.sign(!!flag('white.signed')); },
    update() { const near = room.inRoom(), lock = room.inLock(); if (near && !met && !story.run) { met = true; const back = flag('aboard.first'); if (!flag('white.in')) { story.set('white.in'); story.cue({ who: 'Ita', text: flag('suit.on') ? 'Pilot in the white room. Mind the step, the door does the rest.' : 'Good morning, Lark. Mind the step, the door does the rest.' }); } void back; }
      if (lock && !was) { Pr?.lookAt?.(null); if (!waved) { waved = true; Pr?.play?.('wave', { once: true }); I?.play?.('nod', { once: true }); } } was = lock; },
    hide() { for (const p of [I, Pr]) if (p?.root) p.root.visible = false; } };
}
