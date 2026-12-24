// Where things are, and where each goal of the story lives. One entry per scene; all positions are the scene's own metres.
//
//   nodes   {id: [x, z, y?, name?, {to}?]}   points a person can walk through: doors, lifts, corners. y is the floor (0 when left out; in the ship it is eye level).
//           A name is shown on the direction strip while the way leads through it ("by the suit room"). {to: {otherNode: 'name'}} renames a door for people coming the other way.
//   links   'a b c'                          a walk a-b-c, both ways. Straight views between other nodes are found by themselves, so doors and corners are enough.
//   lifts   [{low, high, r}]                 two nodes one above the other; the strip says up or down while you stand there
//   names   [text, x, z, o]                  what the map writes. o: s small second line, big, y upper floor, up only while y > this, el sheet number
//   goals   {id: {label, exact: [x, z, y] or at: (inst, ctx) => [x, z, y], near: the last node before it, stand: true when it can only be reached from that node (a desk in between)}}
//   goal    (flags, inst, ctx) => ids        the goal or goals of this moment, first the main one. Same flags as the sentences in story/nodes.js.
//   reach   how far ahead the mark may point (metres); keeps it on the road where the ground is open
//   open    open country: the mark points straight at the goal. Only on the road (road, drive: how near, on foot and at the wheel; home: the field where it begins) does it follow the road, if the goal lies at one end of it,
//           and only around the pit does it lead to the ramp (near: how far from the middle that begins; behind: the ground behind the city, where buildings stand in the way)
//   visit   optional places: {id, name, line: one inviting line, at: [x, z, y], near: node, r: how near counts as having been there, is: a goal that means the same place, el: number on the sheet, only: on the map, never as a mark by itself}
//           The nearest ones nobody has seen yet are small marks on the strip and the small map, up to far metres away. A click on the big map chooses one to be led to. Remembered as the flags been.<scene>.<id> and led.<scene>.
// Test: node tools/mapcheck.mjs walks every goal and every place.
import { matters } from './story/matters.js';
const open = (place) => (f) => [...new Set(matters(f, place).flatMap((m) => m.goals))]; // the marks are the goals named in the sentences
const gone = (f) => f.decision && f.decision !== 'keep', at = (o) => { const p = o?.root?.position || o?.position; return p ? [p.x, p.z, p.y] : null; };

// where a person stands, or a fixed place while the scene has not got them
const who = (id, [x, z]) => (inst) => { const p = inst.town?.people?.[id]?.root; if (!p) return [x, z, 0]; const m = p.matrixWorld.elements; return [m[12], m[14], 0]; };

export const PLACES = {
  earth: {
    names: [
      ['Departure hall', 0, 5.4, { big: 1 }], ['Teo Brandt', 14.6, -10.2, { s: 'crew desk' }], ['Suit room', 24.6, -13.2], ['Walkway', 33.4, -42], ['Crew path', -17, -112, { s: 'follow the yellow line' }], ['Crew lift', -31.5, -183.6, { s: 'to the arm, 78 m' }], ['Pad 2', 14.5, -165, { big: 1, s: 'ML 88 Perihelion' }],
    ],
    far: 60, visit: [
      { id: 'coffee', name: 'Coffee', line: 'Hot, bitter, free for crew.', at: [1.6, -3.4, 0], near: 'cafe', r: 1.8 }, { id: 'plaque', name: 'The mosaic', line: 'First landing, 1971. It does not say whose.', at: [3.9, -16.6, 0], near: 'wall', r: 2.2 },
      { id: 'foot', name: 'Foot of the rocket', line: 'Stand beside her. She hisses. That is normal.', at: [0, -170, 0], near: 'line2', r: 7 }, { id: 'top', name: 'Top of the tower', line: 'The whole coast, and the wind.', at: [-23.5, -192.5, 78], near: 'deck', r: 2.5 },
    ],
    nodes: {
      west: [-11.5, -5], hall: [3, -11], cafe: [1.6, -4.6], aisle: [1.2, -8.6], bench: [2.5, -14.8], wall: [3.4, -16.2], queue: [8, -13.2], front: [10.4, -13.2], side: [10.4, -11.4], north: [11.2, -10.1], round: [14, -10.4], suitdoor: [18.4, -12.8, 0, 'Suit room', { to: { east: 'Hall' } }], east: [16.2, -12.6], suit: [23.4, -13.7], suitout: [27.5, -14.1], walkdoor: [27.5, -16, 0, 'Walkway', { to: { suit: 'Suit room' } }], walk: [27.5, -20], walkend: [27.5, -67.5, 0, 'Apron', { to: { walk: 'Walkway' } }], line1: [27.5, -78], line2: [-20.5, -160],
      ramp: [-20.5, -182], lift: [-20.5, -187.2, 0.13, 'Crew lift'], top: [-20.5, -187.2, 78], deck: [-20.5, -190, 78], arm: [-15.6, -190, 78, 'Crew arm'], white: [-7, -190, 78, 'White room'],
      seven: [160, -286.6, 3.2, 'Pad 7'], causeway: [116, -273.5, 1.6, 'Causeway'], shore: [84, -264, 0.05], corner: [70, -262], tanks: [40, -262], apron: [36, -215], mid: [40, -150],
    },
    links: ['seven causeway shore corner tanks apron mid line1', 'cafe aisle hall bench wall', 'west hall queue front side north round east suitdoor suit suitout walkdoor walk walkend line1 line2 ramp lift top deck arm white'], lifts: [{ low: 'lift', high: 'top', r: 1.5 }],
    goals: { teo: { label: 'Teo Brandt', exact: [12.62, -13.12, 0], near: 'front', stand: true }, ship: { label: 'Perihelion', exact: [-4.5, -190, 78], near: 'white' } },
    goal: (f) => (f.returned ? ['teo'] : !f['case.have'] && !gone(f) && !f['case.locker'] ? ['teo'] : ['ship']),
  },
  ship: {
    float: true, compass: ['BOW', 'STARBOARD', 'AFT', 'PORT'],
    names: [['Flight deck', 0, -1.7], ['Node', 0.28, 0.75], ['Wardroom', 0.35, 3.05], ['Cupola', 1.42, 4.56], ['Berth', -0.63, 6.95], ['Airlock', 0.92, 1.2], ['Tape deck', 0.5, 2.45], ['Table', -0.7, 4.33], ['Garden', -0.98, 5.1]],
    far: 12, visit: [
      { id: 'cupola', name: 'Cupola', line: 'The big window. Bring nothing, stay long.', at: [1.2, 4.55, 1.16], near: 'mid', r: 0.8, is: 'cupola' }, { id: 'radio', name: 'Radio', line: 'It nearly works.', at: [0.8, 2.42, 1.75], near: 'ward', r: 0.7 },
      { id: 'photos', name: 'Photographs', line: 'Fifty crews, one moustache.', at: [-0.8, 3.4, 1.45], near: 'ward', r: 0.7 }, { id: 'log', name: 'Ship log', line: 'Whatever happened today, in two lines.', at: [-0.4, 4.1, 1.3], near: 'mid', r: 0.7 },
      { id: 'garden', name: 'Garden', line: 'Tomatoes. They are counted.', at: [-0.8, 4.9, 1.4], near: 'aft', r: 0.7 }, { id: 'letter', name: 'Letter from home', line: 'Folded many times.', at: [-0.2, 6.5, 1.15], near: 'aft', r: 0.7 },
    ],
    nodes: { seats: [0, -0.7, 1.35], hatch1: [0, 0.05, 1.2, 'the hatch'], node: [0, 1, 1.25], hatch2: [0, 1.95, 1.2, 'the hatch'], ward: [0, 3.2, 1.3], mid: [0.1, 4.56, 1.3], aft: [-0.1, 5.9, 1.35] },
    links: ['seats hatch1 node hatch2 ward mid aft'],
    goals: { cupola: { label: 'Cupola', exact: [1.2, 4.55, 1.16], near: 'mid' }, berth: { label: 'Berth', exact: [-0.63, 6.6, 1.2], near: 'aft' }, tape: { label: 'Tape deck', exact: [1, 2.42, 1.6], near: 'ward' }, marguerite: { label: 'Marguerite', near: 'ward', at: (inst, ctx) => { const it = ctx.interact.items.find((i) => i.label === 'Talk to Marguerite'), v = it && it.object.visible && it.object.getWorldPosition(new ctx.THREE.Vector3()); return v && (v.x || v.z) ? [v.x, v.z, 1.35] : null; } } },
    // the ship's goals are written by its own script, so they are read from the sentence; the berth joins in as soon as it can be used
    goal: (f, inst, ctx) => { if (ctx.player.mode !== 'float') return []; const t = ctx.ui.objText || '', l = []; if (/berth|sleep/i.test(t)) l.push('berth'); else if (/cupola|big window/i.test(t)) l.push('cupola'); else if (/tape|deck on the wall/i.test(t)) l.push('tape'); else if (/marguerite|kettle/i.test(t)) l.push('marguerite');
      if (!l.includes('berth') && ctx.interact.items.some((i) => typeof i.label === 'function' && /^Sleep/.test(i.label()) && i.enabled?.())) l.push('berth'); return l; },
  },
  mars: {
    flat: true, reach: 95, open: { road: 22, drive: 45, home: [4, 285, 72], pit: [62, -275, 77], mouth: [-231, 8.8], down: 'r50', near: 122, behind: [-60, -470, 185, -322] },
    names: [['Concord Field', 100, 298, { big: 1, s: 'Поле Согласия' }], ['Novy Rassvet', 152, -372, { big: 1, s: 'Новый Рассвет' }], ['Gate', 88, -328], ['Bunker', -52, 246], ['Dry Crater', -330, 50, { land: 1 }], ['Table Butte', 330, -185, { land: 1 }], ['The Dunes', -330, 330, { land: 1 }]],
    far: 420, visit: [
      { id: 'first', name: 'First landing', line: 'Two landers, 1971, parked like neighbours.', at: [150, 101, 0], near: 'ramp', r: 14 }, { id: 'wreck', name: 'Survey rover 4', line: 'Built for ninety days. It did 61 kilometres.', at: [-168, 131, 0], near: 'ramp', r: 7, is: 'survey' },
      { id: 'drill', name: 'Core hole 17', line: 'Nine metres down there was still water once.', at: [217, -67, 0], near: 'ramp', r: 8, is: 'ice' }, { id: 'mast', name: 'Relay mast', line: 'There is a receiver. Put your helmet to it.', at: [-128, -132.5, 0], near: 'ramp', r: 8 },
      { id: 'crater', name: 'Crater rim', line: 'Look down. It is further than it looks.', at: [-226, 62, 0], near: 'ramp', r: 16 }, { id: 'dunes', name: 'Dune crest', line: 'Nobody has walked here today.', at: [-205, 322, 0], near: 'ramp', r: 14 },
      // good to drive (scenes/mars/trails_ground.js); trail: part of Anton's round
      { id: 'round', name: 'Anton\'s round', line: 'Two old wheels on two pipes. Drive through, and it has begun.', at: [-66, 227, 0], near: 'ramp', r: 9, trail: 1 }, { id: 'gaps', name: 'Three gaps', line: 'The wind has cut the dunes. Take them at a run.', at: [-303, 344, 0], near: 'ramp', r: 14, trail: 1 },
      { id: 'flat', name: 'The long flat', line: 'Four hundred metres, and nobody to say sorry to.', at: [-98, 393, 0], near: 'ramp', r: 18, trail: 1 }, { id: 'bowl', name: 'The bowl', line: 'In at one side, lean on the wall, out at the other.', at: [351, 386, 0], near: 'ramp', r: 18, trail: 1 },
      { id: 'blocks', name: 'The blocks', line: 'They came down one at a time. There is room between them.', at: [279, -8, 0], near: 'ramp', r: 18, trail: 1 }, { id: 'shoulder', name: 'Shoulder of the butte', line: 'An old haul road, steep and stony. The whole plain is at the top.', at: [232, -163, 0], near: 'ramp', r: 14, trail: 1 },
    ],
    nodes: { ladder: [-4, 294], field: [6, 268], gate: [62.7, -341], ramp: [54, -190], sw: [-8, -205], w: [-34, -275], nw: [-32, -352], back1: [-40, -393], back2: [-34, -448], back3: [58, -450], back4: [176, -450], back5: [178, -393], ne: [166, -348], e: [158, -275], se: [128, -205], street1: [20, -393], street2: [64, -393], street3: [106, -388] },
    links: ['ladder field', 'ramp sw w nw back1 back2 back3 back4 back5 ne e se ramp', 'back1 street1 street2', 'street3 back5'], road: 'field gate', join: ['ramp'], // the road joins the first two; its points come from the terrain, and the join points hang on its nearest one
    goals: { survey: { label: 'Survey rover 4', at: (inst) => inst.survey?.at() || [-168, 128, 0], near: null }, ice: { label: 'Core hole 17', exact: [214, -70, 0], near: null }, corer: { label: 'Core drill', at: (inst) => { const a = inst.ice?.drillAt(); return a ? [a[0], a[1], 0] : null; }, near: null }, can: { label: 'Ice can', at: (inst) => { const a = inst.ice?.canPlace(); return a ? [a[0], a[1], 0] : null; }, near: null }, hatch: { label: 'Water works', at: (inst) => inst.ice?.hatchAt || [70, -336, -13], near: 'gate', road: true }, city: { label: 'Novy Rassvet', exact: [62.7, -343.6, -13], near: 'gate', road: true }, ship: { label: 'Perihelion', exact: [-2.88, 295.96, 0], near: 'ladder', road: true }, gate: { label: 'City gate', exact: [62.7, -336, -13], near: 'gate', road: true }, stake: { label: 'Fallen stake', at: (inst) => inst.trails?.fallen() || [-66, 227, 0], near: null }, rover: { label: 'Rover', at: (inst) => [inst.rover.pos.x, inst.rover.pos.z, inst.rover.pos.y], near: null } },
    goal: open('mars'),
  },
  city: {
    reach: 42,
    names: [
      ['Airlock', 0, 9.2, { el: 1, ru: 'Шлюз', s: 'to the surface' }], ['Bar Prichal', -11.6, -27, { el: 2, ru: 'Причал', s: 'Lida. Ask her' }], ['Workshop 4', 14, -12.4, { el: 3, ru: 'Мастерская № 4', s: 'Anton, repairs' }], ['Square of Two Flags', 0, -78.5, { el: 4, ru: 'Площадь', s: 'water, benches, daylight' }], ['Rented flat', -26.8, -58.6, { el: 5, ru: 'Квартира', s: 'No. 6, up the stairs' }], ['Archive', 0, -108, { el: 6, ru: 'Архив', s: 'Vera Sokolova' }],
    ],
    far: 75, visit: [
      { id: 'lock', el: 1, name: 'Airlock', line: 'Back out to the plain.', at: [0, 9.2, 0], near: 'airlock', r: 3, is: 'out', only: 1 }, { id: 'bar', el: 2, name: 'Bar Prichal', line: 'Tea, beer, and a piano that has opinions.', at: [-10, -28, 0], near: 'bar', r: 3, is: 'lida' },
      { id: 'shop', el: 3, name: 'Workshop 4', line: 'Everything here was broken once. Ask Anton.', at: [11, -12, 0], near: 'shop', r: 3.5, is: 'anton' }, { id: 'square', el: 4, name: 'Square of Two Flags', line: 'Sit down a minute. The light comes from above.', at: [9, -72, 0], near: 'ne', r: 12 },
      { id: 'flat', el: 5, name: 'Rented flat', line: 'No. 6. It is yours for the night, and nobody locks it.', at: [-25.8, -57.45, 6.4], near: 'room', r: 2 }, { id: 'archive', el: 6, name: 'Archive', line: 'Every paper in the city, and the one who has read them.', at: [0, -100, 0], near: 'arch', r: 4, is: 'vera' },
    ],
    nodes: {
      airlock: [0, 10.6], lock: [0, 4], gate: [0, -1.5], shop0: [0, -12], shopdoor: [6, -12, 0, 'Workshop 4', { to: { shop0: 'Street' } }], shop: [9, -12], bar0: [-1, -28], bardoor: [-6.1, -28, 0, 'Bar Prichal', { to: { bar0: 'Street' } }], bar: [-8.4, -28], counter: [-13, -28.2], bar2: [-13.5, -30.8], street: [0, -45.5, 0, null, { to: { bar0: 'Street' } }],
      se: [7.5, -58.5], ne: [9, -72], nw: [-9, -72], sw: [-7.5, -58.5], north: [0, -89], archdoor: [0, -95.2, 0, 'Archive', { to: { north: 'Square' } }], arch: [0, -99.8], archE: [4.2, -100.3], archE2: [4.2, -109.2], archW: [-3.9, -100.3], archW2: [-3.9, -109.2], archN: [0.6, -110.8], flat0: [-19.5, -60], flatdoor: [-22, -60, 0, 'Lodgings', { to: { flat0: 'Square' } }], f0: [-27.3, -60.2], f1: [-27.5, -61.6], h1: [-23.2, -61.7, 1.6], h2: [-23.2, -62.7, 1.6], f2: [-27.6, -62.8, 3.2], f3: [-27.6, -61.7, 3.2], h3: [-23.2, -61.7, 4.8], h4: [-23.2, -62.7, 4.8], f4: [-27.3, -62.7, 6.4], f5: [-27.4, -61, 6.4], f6: [-27.4, -57.45, 6.4], room: [-25.8, -57.45, 6.4],
    },
    links: ['airlock lock gate shop0 bar0 street', 'shop0 shopdoor shop', 'bar0 bardoor bar counter bar2', 'street se ne north archdoor arch archE archE2 archN', 'street sw nw north', 'arch archW archW2 archN', 'sw flat0 flatdoor f0 f1 h1 h2 f2 f3 h3 h4 f4 f5 f6 room'],
    goals: { lida: { label: 'Lida', at: who('lida', [-15.75, -28.35]), near: 'counter', stand: true }, anton: { label: 'Anton Gorev', at: who('anton', [16, -5.3]), near: 'shop' }, pavlenko: { label: 'Sergeant Pavlenko', exact: [3.3, 3.4, 0], near: 'lock' }, nadya: { label: 'Nadya Orlova', at: who('nadya', [-2.2, -61.2]), near: 'sw' }, tape: { label: 'Tape machine', exact: [0, -113.3, 0], near: 'archN' }, pa: { label: 'Microphone', exact: [6.4, -113.6, 0], near: 'archN' }, vera: { label: 'Vera Sokolova', exact: [-1.3, -112.9, 0], near: 'archN' }, whitlock: { label: 'Daniel Whitlock', exact: [-7.38, -33, 0], near: 'bar' }, out: { label: 'Surface', exact: [0, 11.6, 0], near: 'airlock' } },
    goal: open('city'),
  },
};
export const placeOf = (id) => PLACES[id === 'interiors' ? null : id] || null;
