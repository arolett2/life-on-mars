// Things that talk: the case, the machine, the console, the radios, the stone.
import { DOCS } from './docs.js';
import { teo } from './people.js';
const see = (t, s, sec) => t.say(s, { who: '', sec });

// About 90 seconds. Four men, two landers, one recorder that nobody switched off.
export const TAPE = [
  0.8, ['Dunning', "That's dust. That's only dust. We're down. Harlan, we're down.", 'us'],
  ['Reece', 'I noticed, Walt.', 'us'], 0.7,
  ['Dunning', "There's a light out there. Harlan, that's a window.", 'us'], 0.4,
  ['Belov', 'Halcyon, this is Rassvet. Good evening. You have parked in front of my horizon.', 'ru'],
  ['Reece', 'How long have you been there?', 'us'],
  ['Belov', 'Four minutes. He is still looking for the flag.', 'ru'],
  ['Sokolov', 'It is under the soup.', 'ru'], 0.6,
  ['Reece', 'Is your hatch open?', 'us'],
  ['Sokolov', 'No. Is yours?', 'ru'],
  ['Reece', 'No.', 'us'], 1.2,
  ['Belov', 'They will want one name, Harlan. For the stamp.', 'ru'],
  ['Reece', 'You want to be on a stamp?', 'us'],
  ['Belov', 'People lick it and then they hit it.', 'ru'], 0.6,
  ['Sokolov', 'My daughter jumps in the river with her friend. They count, and they go together. So nobody has to be brave.', 'ru'], 0.6,
  ['Reece', 'On three, then. Your language. I have been practising.', 'us'],
  ['Sokolov', 'And I in yours.', 'ru'], 0.5,
  ['Reece', 'Raz.', 'us'], ['Sokolov', 'One.', 'ru'], 0.3,
  ['Reece', 'Dva.', 'us'], ['Sokolov', 'Two.', 'ru'], 0.2,
  ['', 'Two hatches. Then wind.'], 0.6,
  ['Dunning', 'That was two! You all went on two!', 'us'],
  ['Sokolov', 'Yes. She does this also.', 'ru'], 1.0,
  ['', 'A gap. Then a small room, four spoons, a sneeze.'], 0.3,
  ['Reece', 'Bless you.', 'us'],
  ['Sokolov', 'It is the dust. I am allergic. I did not tell them.', 'ru'], 0.4,
  ['Dunning', "They'll never print it. Any of it.", 'us'],
  ['Belov', 'No. So eat.', 'ru'], 0.6,
  ['Sokolov', 'What will you do at home, Harlan?', 'ru'],
  ['Reece', "Mow the lawn. It'll be up to my knees.", 'us'], 0.8,
  ['', 'Someone starts to hum. After a while someone else has the other half of the tune.'], 1.2,
];
async function play(t, mode = 'tape') { t.background(); t.mode(mode); t.sound('tape_start'); t.pace(0.72); t.emit('tape', { state: 'start' }); const hiss = t.sound('tape_hiss', { vol: 0.35, loop: true }); try { await t.lines(...TAPE); t.set('case.tape'); t.set('know.tape'); } finally { t.mode(null); t.sound('tape_stop'); t.pace(1); hiss?.stop?.(1.5); t.emit('tape', { state: 'end' }); } }
const open = (t, at = t.place) => { if (!t.flag('case.open')) { t.set('case.open'); t.set('case.openedBy', 'you'); t.set('case.openedAt', at === 'interiors' ? 'city' : at); } };
const crack = async (t, at) => { open(t, at); t.sound('seal_break'); await t.lines(['', 'The red one cracks. The blue one tears.'], ['', 'One reel. The label is in two handwritings.']); };

export const theCase = { who: '', async run(t) {
  if (t.flag('case.aboard') && t.place === 'ship') { await see(t, t.flag('case.carried') ? 'The case, under its strap, where you left it. Somebody has moved the jam.' : 'A steel dispatch case, with a strap over it so that it stays on the table. A note says: yours, I think. M.');
    if (await t.ask({ take: 'Take it along.', no: 'Leave it there.' }) === 'take') { t.set('case.have'); await see(t, t.flag('ship.phase') === 'landed' ? 'Nine hundred grams, on Earth. Here about as much as an apple.' : 'Nine hundred grams, on Earth. Here it only pulls a little when you turn.'); } return; }
  if (!t.flag('case.have')) return t.place === 'earth' && !t.flag('returned') && !t.flag('case.gone') ? teo.run({ ...t, say: (s, o = {}) => t.say(s, { who: 'Teo', ...o }), lines: async (...l) => { for (const x of l) typeof x === 'number' ? await t.wait(x) : await t.say(x, { who: 'Teo' }); } }) : see(t, 'An empty shelf, and a clean square in the dust.');
  t.sound('case_latch', { vol: 0.6 });
  if (t.once('case.look')) await t.lines(['', t.flag('case.open') ? 'A steel dispatch case. Nine hundred grams. One red seal, one blue, both broken.' : 'A steel dispatch case. Nine hundred grams. One red seal, one blue.'], ['', 'Where the name should be, someone has pressed hard with a pen and then not written.']);
  else await see(t, t.flag('case.open') ? 'One reel of tape, in its case. The label is in two handwritings.' : 'Both seals are whole.');
  const kept = t.flag('decision') === 'keep', away = t.place !== 'earth'; // out on the plain the seals stay on: dust gets into everything
  const a = await t.ask({ open: !t.flag('case.open') && t.place !== 'mars' && 'Break the seals.', keep: away && !kept && 'Decide to take it home.', undo: kept && 'Change my mind.', down: t.place === 'ship' && 'Leave it on the table.', back: 'Put it away.' });
  if (a === 'open') { await crack(t); return see(t, t.place === 'ship' ? 'A tape. There is a machine on the wall that would take it.' : t.place === 'city' && t.flag('met.vera') ? 'A tape. There is a machine in the archive. Back in the bag, for now.' : t.flag('know.tape') ? 'Nothing here to play it on. Back in the bag.' : 'A tape, then. Somebody will have a machine.'); }
  if (a === 'down') { t.set('case.have', null); if (kept) t.set('decision', null); t.set('case.aboard'); return see(t, 'Under the strap, between the jam and the chess set. It will be here.'); }
  if (a === 'keep') { t.decide('keep'); return see(t, 'It goes to the bottom of the bag, under the socks.'); }
  if (a === 'undo') { t.set('decision', null); return see(t, 'Back to the top of the bag.'); }
} };

export const tape_deck = { who: '', async run(t) {
  const d = t.flag('decision'), has = t.flag('case.have');
  if (t.place === 'ship' && !has) { t.sound('tape_start', { vol: 0.5 }); return see(t, t.once('deck.rain') ? "Marguerite's own reel. Rain on a tin roof, forty minutes a side." : 'Rain on a tin roof. Somewhere in it a door, and somebody humming.', 7); }
  if (d === 'whitlock') return see(t, 'The machine is threaded with nothing. Somebody dusts it all the same.');
  if (has && !t.flag('case.open')) {
    await see(t, 'A studio tape machine, older than you are. Two spindles, one of them empty.');
    if (await t.ask({ open: 'Break both seals.', no: 'Leave them whole.' }) === 'no') return;
    await crack(t, t.place === 'ship' ? 'ship' : 'archive');
    if (await t.ask({ play: 'Thread the tape.', no: 'Close the case.' }) === 'no') return;
  } else if (has || d === 'vera' || d === 'pa') {
    if (await t.ask({ play: t.flag('case.tape') ? 'Play it again.' : 'Press play.', no: 'Leave it.' }) === 'no') return;
  } else return see(t, 'A studio tape machine. Two spindles, both empty.');
  const again = t.flag('case.tape'); await play(t);
  if (!again) await see(t, d === 'vera' && t.flag('met.vera') ? 'Vera is standing very straight, with her back to you.' : 'The reel goes on turning. There is another hour of it, mostly breathing.');
} };

export const pa_console = { who: '', async run(t) {
  const d = t.flag('decision');
  if (d === 'pa') return see(t, 'The lamp is still warm. Under the switch someone has written, in pencil: again at eight.');
  if (!t.flag('case.have')) return t.lines(['', 'One microphone, one socket, one switch marked ВСЕМ. To all.'], ['', d === 'vera' ? 'The reel has a number now. You would have to fill in a slip.' : 'You have nothing to say to everyone.']);
  if (t.once('pa.look')) await t.lines(['', 'One microphone, one socket, one switch marked ВСЕМ. To all.'], ['', 'It was put in for air alarms. A second cable goes to the Halcyon relay.']);
  const sealed = !t.flag('case.open');
  if (await t.ask({ play: sealed ? 'Break the seals. Play it to everyone.' : 'Play the tape to everyone.', no: 'Leave it alone.' }) === 'no') return;
  await see(t, 'Every speaker in the city, and Halcyon. It cannot be unheard.');
  if (await t.ask({ yes: 'Throw the switch.', no: 'Step back.' }) === 'no') return;
  if (t.flag('met.vera')) { t.set('pa.vera'); await t.lines(['Vera', 'I ought to stop you. I am looking for the key.'], 0.8, ['Vera', 'It is a very large ring of keys.']); }
  if (sealed) t.sound('seal_break'); open(t, 'archive'); const heard = t.flag('case.tape'); t.sound('pa_chime', { vol: 0.8 }); t.decide('pa');
  if (heard) t.mode('pa');
  if (heard) await t.lines(1, ['', 'The hiss goes out into the street and comes back from the far wall.'], ['Dunning', "That's dust. That's only dust. We're down.", 'us'], ['', 'Outside, somebody shuts off a motor to listen. Then somebody else does.'], 1.5);
  else await play(t, 'pa');
  await see(t, 'For a moment the whole city sounds like a room.');
} };

export const landing_site = { who: '', async run(t) {
  if (t.once('site.plaque')) { await t.doc(DOCS.plaque_landing);
    await t.lines(['', 'Four posts and a rope. Inside it, boot prints. Two kinds of sole.'], ['', 'The middle has been raked. The rake missed a corner.'], ['', 'In the corner the two kinds of print start side by side.']); }
  else await see(t, t.flag('case.tape') ? 'Raz. One. Dva. Two. You can see where they stood.' : 'The two kinds of print start side by side.');
  if (t.flag('stone') || t.flag('once.stone')) return;
  const a = await t.ask({ take: 'Pick up a stone. Outside the rope.', no: 'Leave everything.' });
  if (a === 'take') { t.once('stone'); t.set('stone'); await see(t, 'Grey, flat, about the size of a rubber stamp.'); }
} };

// ---- radio: the same day, told twice ----------------------------------------
const R = (s) => ['Radio Rassvet', s, 'radio_rassvet'], H = (s) => ['Halcyon Radio', s, 'radio_halcyon'];
export const NEWS = [
  [R('The harvest is nine per cent above plan. The tomato may be considered solved.'), H('Our growers confirm a large order of tomatoes for Novy Rassvet. The buyer asked us to leave off the labels.')],
  [H('That storm in the south has blown itself out. Lovely evening. Leave your shutters up.'), R('The storm in the south arrives at nine. Citizens will close their shutters. Citizens have been told.')],
  [R('On Thursday we mark fifty-five years since the crew of Rassvet became the first people on Mars.'), H("Don't forget Thursday, folks. Fifty-five years since the first step on Mars. Ours.")],
  [H('The chess match with our neighbours enters its ninth year. Halcyon is a pawn up.'), R('The chess match enters its ninth year. The Americans have not yet noticed our bishop.')],
];
export const NEWS_AFTER = {
  vera: [[R('The city archive has a new item. The queue is orderly. Bring a pencil.'), H("Halcyon has no comment on any old tape. Halcyon would like to know the opening hours.")], [H('A school party left for Novy Rassvet this morning. Purpose of trip: library.'), R('A foreign delegation has arrived. It is nine years old and has clean hands.')]],
  whitlock: [[R('There is nothing to report from the archive.'), H('Consul Whitlock today denied something nobody had asked him about.')], [H('One more sleep till Founding Day. Owen Pruitt says he is ready. Left foot, Owen.'), R('On Thursday the parade will be as it was last year. And the year before.')]],
  pa: [[R('We are instructed to say the broadcast was a test of the loudspeakers. We will test them again at eight.'), H("We don't usually carry Radio Rassvet. Stay where you are.")], [H('A caller asks how you say "three" in Russian. Ma\'am, they never got that far.'), R('Listeners ask what the tune is. Four musicologists have given us five answers.')]],
};
export const radio = { who: '', async run(t) {
  const d = t.flag('decision'), list = NEWS_AFTER[d] || NEWS, k = 'n.radio.' + (NEWS_AFTER[d] ? d : 0), n = t.flag(k) || 0; t.set(k, n + 1);
  await t.lines(list[n % list.length][0], 0.7, list[n % list.length][1]);
} };
