// Test scene for the story: g.inst.runAll() plays thousands of random trips through every node and checks the writing.
// node tools/shot.mjs _story a --js "return await g.inst.runAll(1500)"
import * as THREE from 'three'; import * as S from '../lib/story.js'; import { NODES, objectiveFor } from '../lib/story/nodes.js'; import { TAPE, NEWS, NEWS_AFTER } from '../lib/story/places.js'; import { CITIZEN } from '../lib/story/people.js'; import { LETTERS } from '../lib/story/docs.js';
const person = () => ({ lookAt() {}, talk() {} });
export default { id: '_story', async load(ctx) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0.02, 0.02, 0.025); const { story } = S;
  async function runAll(N = 1500) {
    const problems = new Set(), warn = console.warn; console.warn = (...a) => { if (/story/.test(a.join(' '))) problems.add(a.map((x) => x?.stack || String(x)).join(' ')); warn(...a); };
    const spoken = new Set(), offered = new Set(), taken = new Set(), endings = {}, nodes = new Set(), objectives = new Set(), decided = []; const off = story.on('decision', (d) => decided.push(d.who));
    const realStore = ctx.store; let mem = {}; story.ctx = { ...ctx, store: { get: (k, d) => mem[k] ?? d, set: (k, v) => { mem[k] = v; } } }; story.fast = true;
    let picks = 0; story.chooser = (id, keys, texts) => { if (++picks > 400) throw new Error('story: loop in ' + id); texts.forEach((x, i) => { offered.add(id + '|' + x); if (x.split(/\s+/).length > 12) problems.add('long reply: ' + x); }); const fresh = keys.findIndex((k, i) => !taken.has(id + '|' + texts[i])); const i = fresh >= 0 && Math.random() < 0.5 ? fresh : Math.floor(Math.random() * keys.length); taken.add(id + '|' + texts[i]); return keys[i]; };
    const talk = async (id) => { story.spoken = []; picks = 0; await story.talk(id, NODES[id]?.who ? person() : null); nodes.add(id); if (!story.spoken.length && id !== 'tape_deck' && id !== 'pa_console') problems.add('silent: ' + id); for (const [w, x] of story.spoken) { spoken.add(x); if (/undefined|null|NaN|[\u2014\u2013]/.test(w + x)) problems.add('bad text: ' + x); } const o = objectiveFor(story.flags, story.place); if (o == null) problems.add('no objective'); objectives.add(o); if (story.run || story.talking) problems.add('did not end: ' + id); };
    const some = async (list, n) => { for (let i = 0; i < n; i++) await talk(list[Math.floor(Math.random() * list.length)]); };
    const go = (id, o = {}) => { story._travel(id, o); story.place = id; };
    for (let g = 0; g < N; g++) {
      story.reset(); mem = {}; story.place = 'earth'; if (Math.random() < 0.3) story.set('went.up'); const trips = Math.random() < 0.25 ? 2 : 1;
      for (let trip = 0; trip < trips; trip++) {
        await some(['teo', 'teo', 'case', 'marguerite', 'crew_01', 'passenger', 'padcrew', 'liftman'], Math.floor(Math.random() * 6)); go('ship', { phase: 'launch' });
        for (const d of [3, 97, 201]) { story.set('ship.day', d); await some(['marguerite', 'radio_ship', 'case', 'tape_deck', 'crew_01', 'marguerite_' + d], Math.floor(Math.random() * 4)); }
        if (Math.random() < 0.9) for (const l of S.LANDING_LINES) { await story.cue(l.cue); }
        go('mars'); if (!story.flag('case.have') && !story.flag('case.gone')) { if (!story.flag('case.aboard')) problems.add('the case is nowhere'); else if (Math.random() < 0.8) story.set('case.have'); } // fetched from the ship, or left there for good
        await some(['landing_site', 'radio_mars', 'suited_01', 'case'], Math.floor(Math.random() * 4)); go('city');
        await some(['pavlenko', 'anton', 'lida', 'whitlock', 'vera', 'tape_deck', 'pa_console', 'radio_mars', 'citizen_02', 'case', 'nadya', 'nadya', 'hand', 'sweeper'], Math.floor(Math.random() * 45)); if (Math.random() < 0.5) { story.set('ice.given', [6, 12, 21][Math.floor(Math.random() * 3)]); await some(['nadya', 'nadya', 'anton', 'lida', 'vera', 'pavlenko', 'sweeper'], 12); } const before = story.flag('decision'); if (before && before !== 'keep' && story.flag('case.have')) problems.add('case both given and held');
        go('mars'); await some(['landing_site', 'case'], 1); go('ship', { phase: 'home' }); await some(['marguerite', 'radio_ship', 'case', 'tape_deck'], Math.floor(Math.random() * 6)); go('earth', { spawn: 'return' });
        const fresh = !story.flag('end.done'); for (let k = 0; k < 40 && (!k || (fresh && !story.flag('end.done'))); k++) await talk(Math.random() < 0.5 ? 'epilogue' : 'teo'); if (fresh && !story.flag('end.done')) problems.add('no ending'); if (fresh) { const e = story.flag('decision') || 'undecided'; if (!story.flag('end.' + e)) problems.add('wrong ending ' + e); endings[e] = (endings[e] || 0) + 1; }
        await some(['teo', 'marguerite', 'radio_mars', 'passenger', 'padcrew', 'liftman'], 6); if (S.boardText().some((r) => Object.values(r).some((v) => !v)) || S.newsLines().some((x) => !x)) problems.add('empty screen');
      }
    }
    // persistence, unknown ids
    mem = {}; story.reset(); story.set('met.vera'); if (!mem['story.flags']['met.vera']) problems.add('flags not saved'); await story.talk('nobody_9', person()); await story.talk('nobody'); await story.cue('nothing'); for (const k of [...problems]) if (/no node nobody|no cue nothing/.test(k)) problems.delete(k);
    // every line in the source must have been spoken
    const unspoken = []; for (const f of ['people.js', 'places.js', 'town.js']) { const src = (await (await fetch(ctx.assetURL('../src/lib/story/' + f))).text()).replace(/^\s*\/\/.*$/gm, '').replace(/^import.*$/gm, ''); for (const m of src.matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"/g)) { const x = (m[1] ?? m[2]).replace(/\\(.)/g, '$1'); if (x.length > 12 && / /.test(x) && !spoken.has(x) && ![...offered].some((o) => o.endsWith('|' + x))) unspoken.push(x); } }
    off(); console.warn = warn; story.fast = false; story.chooser = null; story.spoken = null; story.ctx = ctx; story.reset();
    const words = [...spoken].filter((x) => !x.includes('<')).join(' ').split(/\s+/).length;
    return { trips: N, endings, nodes: [...nodes].length, missingNodes: Object.keys(NODES).filter((k) => ![...nodes].some((n) => n.startsWith(k)) && k !== 'stranger'), lines: spoken.size, words, replies: offered.size, repliesNeverTaken: [...offered].filter((o) => !taken.has(o)), objectives: [...objectives], unspoken, problems: [...problems], tapeSeconds: Math.round(TAPE.reduce((a, l) => a + (typeof l === 'number' ? l : Math.max(1.1, 0.72 * Math.max(1.7, 1.1 + l[1].length / 15.5)) + 0.18), 0)) };
  }
  return { scene, look: { exposure: 1 }, runAll, views: { a: { pos: [0, 1.6, 3], yaw: 0, pitch: 0 } }, spawns: { default: { pos: [0, 0, 3], yaw: 0 } }, dispose() {} };
} };
