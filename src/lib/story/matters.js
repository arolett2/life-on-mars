// Everything that is open on Mars, each in one sentence: what, with whom, where. One list for all: the first sentence is the objective, Tab shows the whole list,
// and the marks on the strip and the map are the goals named here. So the words and the marks can never disagree.
//
//   matters(flags, place) -> [{ goals: [ids in lib/places.js], text, label? }]     the first is the story, the others are free offers
//   news(flags) -> { person: { hail } }     who has something to say right now, and what they call out when you come near (null: they only look up)
import { lyingDown, roundNews } from './round.js';
export const ICE_NEED = 20; // kilos the fountain wants; see scenes/mars/jobs/ice.js
const gone = (f) => f.decision && f.decision !== 'keep' ? f.decision : null, kg = (x) => `${Math.round(x)} ${Math.round(x) === 1 ? 'kilo' : 'kilos'}`;
export const iceLeft = (f) => Math.max(0, ICE_NEED - (f['ice.given'] || 0));

export function news(f) {
  const d = gone(f), has = f['case.have'], n = {}, open = f['case.openedBy'] === 'you';
  if (!f['met.pavlenko']) n.pavlenko = { hail: 'You, from Perihelion. Over here, please.' };
  else if (d && !f['once.pav.' + d]) n.pavlenko = { hail: 'Lark. A word. Not an official one.' };
  if (!f['met.lida']) n.lida = { hail: 'Perihelion! Over here, at the bar.' };
  else if (d && !f['once.lida.' + d]) n.lida = { hail: 'Lark! Sit down. You have heard what they are saying?' };
  if (d ? !f['once.whit.' + d] : has && !f['whit.pitch']) n.whitlock = { hail: f['met.whitlock'] ? 'Lark. When you have a minute.' : 'Meridian Line? When you have a minute.' };
  if (d === 'vera' ? !f['case.tape'] || !f['once.vera.oka'] : d ? !f['once.vera.' + (d === 'pa' ? 'pa' : 'whit')] : !f['met.vera'] || (has ? !f['vera.pitch'] || (open && !f['once.vera.open']) : !f['once.vera.nocase'])) n.vera = { hail: f['met.vera'] ? 'Lark. Come in. Quietly.' : null }; // her first word is her own
  if (f['sv.pic'] && !f['once.ant.four']) n.anton = { hail: 'Lark! Come, come. She has sent it.' };
  else if (!f['met.anton']) n.anton = { hail: 'So. This is who has my rover.' };
  else if (d ? !f['once.ant.' + d] : has && !f['once.ant.case']) n.anton = { hail: d ? 'Lark! Leave the door. Listen.' : 'What is that you are carrying?' };
  if (roundNews(f) && f['met.anton'] && !n.anton) n.anton = { hail: 'Lark! The round. How long?' };
  if (f['crate.at'] === 'gate' && !f['once.lida.crate'] && !n.lida) n.lida = { hail: 'Lark! My bottles are here.' };
  if (!f['met.nadya']) n.nadya = { hail: 'You have a suit and two hands. Come here a moment.' };
  else if (!iceLeft(f) && !f['once.nad.full']) n.nadya = { hail: 'Lark! Look at it. Look at it!' };
  else if ((f['ice.given'] || 0) > (f['ice.thanked'] || 0)) n.nadya = { hail: 'Lark. I saw the needle move.' };
  return n;
}

const where = (f) => (f['case.aboard'] ? 'on the table in Perihelion' : f['case.locker'] ? 'in locker fourteen, at home on Earth,' : 'you left on Earth');
function story(f, place) {
  const d = gone(f), has = f['case.have'], city = place !== 'mars', ship = city ? 'out' : 'ship';
  if (d) return [{ goals: [ship], text: { vera: 'The case is on a shelf in the archive.', whitlock: 'The case is in the consul\'s drawer.', pa: 'The tape has been heard by everybody.' }[d] + ' Perihelion is on the pad and leaves when you do.' }];
  if (f.decision === 'keep') return [{ goals: [ship], text: 'The case is going home with you. Perihelion is on the pad and leaves when you do.' }];
  if (!city) {
    if (has) return [{ goals: ['city'], text: f['met.pavlenko'] ? 'The case is for somebody in Novy Rassvet, behind the big door in the north.' : 'The case is for somebody in Novy Rassvet, the city behind the big door in the north. The rover by the road goes there.' }];
    return [{ goals: ['city'], text: f['once.vera.nocase'] ? `Vera Sokolova, in the city, has a card without a tape. The case ${where(f)} would fit it.` : 'Novy Rassvet is behind the big door in the north, and it is open to visitors.' }];
  }
  if (!has) {
    if (f['once.vera.nocase']) return [{ goals: ['out'], text: `Vera Sokolova has a card without a tape. The case ${where(f)} would fit it${f['case.aboard'] ? ', if you care to fetch it' : ''}.` }];
    if (f['case.aboard'] && (f['vera.pitch'] || f['whit.pitch'])) return [{ goals: ['out'], text: 'The case is on the table in Perihelion again. It can stay there, or be fetched, or go home as it came.' }];
    if (f['know.vera']) return [{ goals: ['vera'], text: 'Vera Sokolova keeps the archive at the far end of the street. She likes visitors with clean hands.' }];
    return [{ goals: ['lida'], text: 'You have nothing to deliver. Lida, behind the bar of Prichal, on the left of the main street, knows everybody here.' }];
  }
  const v = f['vera.pitch'], w = f['whit.pitch'], asked = f['know.asked']; // Lida said that both have asked about it
  if (v && w) return [{ goals: ['vera', 'whitlock'], text: 'Give the case to Vera Sokolova in the archive, or to Daniel Whitlock in Bar Prichal, or take it home with you.' }, f['once.pa.look'] && { goals: ['pa'], text: 'The microphone beside the archive\'s tape machine reaches everybody in the city.' }].filter(Boolean);
  if (v) return [{ goals: ['whitlock'], text: asked ? 'Daniel Whitlock, the American consul in Bar Prichal, has also asked about the case.' : 'Daniel Whitlock, the American consul in Bar Prichal, may have a thought about the case as well.' }, { goals: ['vera'], text: 'Vera Sokolova in the archive would give the case a number and a shelf.' }];
  if (w) return [{ goals: ['vera'], text: asked ? 'Vera Sokolova, in the archive at the far end of the street, has also asked about the case.' : 'Vera Sokolova keeps the archive at the far end of the street. She may know more about the case.' }, { goals: ['whitlock'], text: 'Daniel Whitlock in Bar Prichal would put the case in a drawer with a lock.' }];
  if (!asked && (f['know.vera'] || f['know.whitlock'])) return [f['know.vera'] && { goals: ['vera'], text: 'Vera Sokolova keeps the archive at the far end of the street. She may know whose case it is.' }, f['know.whitlock'] && { goals: ['whitlock'], text: 'Daniel Whitlock, the American consul in the corner of Bar Prichal, may know whose case it is.' }].filter(Boolean);
  if (asked) return [{ goals: ['vera'], text: 'Vera Sokolova, in the archive at the far end of the street, has asked about the case.' }, { goals: ['whitlock'], text: 'Daniel Whitlock, the American consul, has asked about it too. He sits in the corner of Bar Prichal.' }];
  return [{ goals: ['lida'], text: 'Ask Lida who the case is for. She stands behind the bar of Prichal, on the left of the main street.' }];
}

function ice(f, place) {
  const left = iceLeft(f), load = f['ice.can'] || 0, known = f['ice.known'], a = f['ice.at'] || {}, can = a.canAt, out = a.drill === 'set', far = a.can === 'set' && can && Math.hypot(can[0] - 69.5, can[1] + 343.6) > 5, drill = out ? 'The drill stands where you left it' : 'The drill is on the rover';
  if (place === 'mars') {
    if (load > 0) return { goals: far ? ['can', 'hatch'] : ['hatch'], text: `There ${Math.round(load) === 1 ? 'is' : 'are'} ${kg(load)} of ice in the can${far ? ', where you put it down' : ''}. The water works take it in at the hatch beside the city gate.` };
    if (left && known) return { goals: out ? ['corer', 'ice'] : ['ice'], text: `The fountain in the city is short of ${kg(left)} of ice. ${drill}, and the ground round Core hole 17 has water in it.` };
    if (!known && !out) return { goals: [], text: 'A core drill is strapped to the rover, with a paper tag on it.' };
    return null;
  }
  if (!f['met.nadya']) return { goals: ['nadya'], text: 'Nadya Orlova of the water works, by the fountain on the square, is looking for somebody with a suit and an afternoon.' };
  if (load > 0) return { goals: ['out'], text: `Your ${kg(load)} of ice are still outside${far ? ', where you put the can down' : ''}. The hatch of the water works is beside the gate.` };
  if (left && known) return { goals: [], text: `Nadya Orlova needs ${kg(left)} of ice for the fountain. ${out ? drill + ' outside' : 'The drill is on the rover outside'}, and Core hole 17 is on the map.` };
  return null;
}

// survey rover 4: known once you have seen it, or once Anton has told you about it
function survey(f, place) {
  if (f['sv.pic']) return place !== 'mars' && !f['once.ant.four'] ? { goals: ['anton'], text: 'Survey rover 4 has sent a picture. Anton Gorev has printed it and pinned it up beside the door of Workshop 4, on the right of the street.' } : null;
  if (!f['sv.known']) return null; const a = f['sv.at'] || {}, todo = [!f['sv.sun'] && 'its panel wants brushing', !f['sv.dug'] && 'three wheels want digging out', !a.on && 'the switch is under the orange cover'].filter(Boolean);
  if (place !== 'mars') return { goals: [], text: 'Survey rover 4 is stuck in the sand on the plain west of the road. It could be woken up.' };
  return { goals: ['survey'], text: todo.length ? `Survey rover 4 is stuck in the sand west of the road: ${todo.length > 1 ? todo.slice(0, -1).join(', ') + ' and ' + todo[todo.length - 1] : todo[0]}.` : 'Survey rover 4 is awake and on its way. It has something to show, if you walk along with it.' };
}
// Anton's stakes and Lida's empties: small things, named only once one has heard of them
function round(f, place) {
  const n = lyingDown(f), mars = place === 'mars', l = []; if (f['crate.at'] === 'rover' && mars) l.push({ goals: ['gate'], text: 'Twelve empty bottles for Lida ride behind the seats. They come off at the city gate.' });
  if (f['round.asked'] && n) l.push({ goals: mars ? ['stake'] : [], text: `${n === 1 ? 'One of Anton Gorev\'s stakes is' : n + ' of Anton Gorev\'s stakes are'} lying on the ground, out along his round. ${n === 1 ? 'It' : 'They'} could be set up again.` });
  return l;
}
const AFTER = { pavlenko: 'Sergeant Pavlenko, at the airlock, has something to tell you.', lida: 'Lida, in Bar Prichal, has heard the news and wants to talk about it.', whitlock: 'Daniel Whitlock, in Bar Prichal, has heard the news.', anton: 'Anton Gorev, in Workshop 4 on the right of the street, has something to say about it.', vera: 'Vera Sokolova, in the archive, would like a word.', nadya: 'Nadya Orlova is waiting for you at the fountain on the square.' };
const FIRST = { anton: 'Anton Gorev, in Workshop 4 on the right of the street, owns the rover by the road and would like to know who has it.' };
export function matters(f, place) {
  if (place !== 'mars' && place !== 'city' && place !== 'interiors') return [];
  const l = [...story(f, place), ice(f, place), survey(f, place), ...round(f, place)].filter(Boolean), used = new Set(l.flatMap((m) => m.goals)), d = gone(f);
  if (d === 'vera' && !f['case.tape'] && place !== 'mars') { l.splice(1, 0, { goals: ['tape'], text: 'Vera Sokolova has the tape on the machine in the archive, and would rather not hear it alone.' }); used.add('vera'); }
  if (place !== 'mars') { const n = news(f); for (const k in n) if (!used.has(k) && ((d || k === 'nadya') ? AFTER[k] : FIRST[k])) l.push({ goals: [k], text: d === 'whitlock' && k === 'whitlock' ? 'Daniel Whitlock, in Bar Prichal, has the case in his drawer and would like some company.' : d || k === 'nadya' ? AFTER[k] : FIRST[k] }); }
  return l;
}
