// The people of Novy Rassvet without a part in the affair of the case: the water works, the men and women at work, and what one says when one is stopped in the street.
import { iceLeft, ICE_NEED } from './matters.js';
const turn = (t, k, list) => { const n = t.flag(k) || 0; t.set(k, n + 1); return t.say(list[n % list.length]); };

export const nadya = { who: 'Nadya', bye: 'Go. It will still be dripping when you come back.', back: 'Yes. The ice.', async run(t) {
  const left = iceLeft(t.flags), given = t.flag('ice.given') || 0, out = t.flag('ice.at')?.drill === 'set';
  if (!t.flag('met.nadya')) {
    await t.lines('Orlova, water works. That is the fountain. You may need to look twice.', given ? 'It was worse. Somebody put ice in my hatch this week and did not sign for it. That was you?' : 'She loses eleven litres a day. Into the air, into coats, into children.');
    t.set('met.nadya'); t.set('ice.known');
    if (!left) { t.once('nad.full'); t.set('ice.thanked', given); return t.lines('Then look at her now. Four months she only coughed.', 'I would shake your hand, but mine is wet. At last.'); }
    let asked = {};
    for (let n = 0; n < 4; n++) {
      const a = await t.ask({ why: !asked.why && 'Why not fill it from the tap?', how: !asked.how && 'What do you need?', yes: 'I have a suit. I will get you some.', no: 'Not today.' }); asked[a] = true;
      if (a === 'why') await t.lines('Drinking water is for drinking. That is the first rule on the wall, and I painted the wall.', 'The fountain gets ice from outside, or she gets nothing.');
      if (a === 'how') await t.lines(`${Math.round(left)} kilos. Two good cores. ${out ? 'And you have had the drill out already, I hear. Good.' : 'The drill is on Anton\'s rover, it is always on the rover.'}`, 'Round Core hole 17 there is ice under the dust. Walk with the drill in your hands and it smells the water. When the number stops climbing, stand still.', 'What you get goes into the hatch beside the big gate. My side does the rest.');
      if (a === 'yes') { t.set('ice.promised'); return t.lines('So. The drill does not like to be pushed. Lean on her, and when she growls, let her breathe.', asked.how ? 'And do not hug the core. It smokes, but it is very cold.' : 'Core hole 17, it is on your map. The hatch for the ice is beside the big gate.'); }
      if (a === 'no') return t.say('No. Everybody has a day. If you change your mind, the drill is ' + (out ? 'where you left it.' : 'on the rover.'));
    }
    return;
  }
  if (!left) {
    if (t.once('nad.full')) { t.set('ice.thanked', given); await t.lines('Listen to that. You can hear her from the tram.', 'Four months she only coughed. A boy fell in this morning. On purpose.');
      const a = await t.ask({ glad: 'It was a good afternoon.', deep: 'How long will it last?', wet: 'You are standing in it.' });
      return t.say(a === 'glad' ? 'Yes. I can see it on your gloves.' : a === 'deep' ? 'Until spring, if they stop falling in.' : 'I know. I have been standing in it since ten.'); }
    return turn(t, 'n.nad', ['The hole you drilled has a number now. It is in the book, with your name.', 'I came to read the gauge. I have read it. I am still here.', 'If you ever want work, I pay in water.']);
  }
  if (given > (t.flag('ice.thanked') || 0)) { t.set('ice.thanked', given); return t.lines(given > ICE_NEED * 0.45 ? 'She stands up again. Not straight, but she stands.' : 'I heard it come down the pipe. She has stopped coughing.', `${Math.round(left)} more kilos and you will not know her.`); }
  if (t.flag('ice.can')) return t.say('You have ice, and it is still outside? The hatch is beside the gate. It opens for anybody.');
  if (t.flag('ice.dry') && t.once('nad.dry')) return t.lines('A dry hole is also an answer. I write it down, and nobody drills there twice.', 'Move twenty steps and ask the ground again.');
  return turn(t, 'n.nad.w', ['Core hole 17, on your map. Walk slowly there, the drill tells you more when you stand still.', `Still ${Math.round(left)} kilos. She has waited since August, she can wait for you.`]);
} };

// people at work in the hall, on the street and on the square
export const hand = { who: 'Fitter', run: (t) => turn(t, 'n.hand', [
  'Mind the hose. No, the other hose.', 'I count the bolts, then he counts the bolts. Then we have lunch.', 'If something hums, leave it. If it stops humming, call me.', 'You came in through the lock? Left door sticks. We know. We have known since 2004.'])  };
export const sweeper = { who: 'Sweeper', run: (t) => turn(t, 'n.swp', ['One kilo of Mars a day comes in on boots. I carry it out again. We are even.', iceLeft(t.flags) ? 'I used to mop round the fountain twice a shift. I miss it, do not tell anybody.' : 'Wet floor again, all round the fountain. Thank you very much. No, really. Thank you.']) };
/** Lines passers-by add to their own once the ice is in, or while the fountain is dry. */
export const FOUNTAIN = { dry: ['My boy asked why the monument has a bath without water. What should I say?', 'It used to be louder here. You had to shout. It was nice.'], wet: ['Do you hear it? The fountain. I left the window open all night.', 'My little one has been in it twice. I only counted twice.', 'They say a pilot did it. With his own hands, in the dust. Was that you?'] };

// What the others say once the fountain runs again. Each of them once, and only when nothing weightier is open.
const ICE = {
  pavlenko: ['A boy has been in the fountain. I had to take a statement.', 'He states that it was very good.'],
  anton: ['You left the bed of my rover wet. Wet. On Mars.', 'I stood there and looked at it until it was gone. Four minutes.'],
  lida: ['Eleven children came in this morning, all wet. I sold eleven lemonades.', 'Drill again, golubchik. I will buy you the gloves.'],
  vera: ['I opened the window for the first time since August. One can hear the fountain at the desk.', 'I have allowed it.'],
};
export async function iceWord(t, who) { if (iceLeft(t.flags) || !t.once('ice.' + who)) return false; await t.lines(...ICE[who]); return true; }
