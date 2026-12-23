// Anton's round out on the plain, and Lida's empty bottles: what people say about them. Everything here follows what the player really did; see scenes/mars/trails.js for the flags.
/** The board in Workshop 4, best first: [name, seconds, remark]. */
export const TIMES = [['Lida', 148, ''], ['Anton', 152, ''], ['Pavlenko', 263, 'stopped for the road'], ['K. Demin, 1974', 1124, 'two batteries']];
const [LIDA, ANTON, SERGEANT] = TIMES.map((t) => t[1]);
export const mmss = (s) => `${Math.floor(s / 60)}:${(Math.floor(s) % 60).toString().padStart(2, '0')}`;
const secs = (n) => { n = Math.max(1, Math.floor(n)); return `${n} ${n === 1 ? 'second' : 'seconds'}`; }, stakes = (n) => (n === 1 ? 'one of my stakes is' : `${n} of my stakes are`);
export const lyingDown = (f) => (f['round.down'] ? f['round.down'].length : 3);
export const roundNews = (f) => (f['round.runs'] || 0) > (f['round.told'] || 0);

export async function roundWord(t) {
  const f = t.flags, best = f['round.best'], last = f['round.last'];
  if (roundNews(f)) {
    t.set('round.told', f['round.runs']); t.set('round.asked'); const l = [], again = best && last > best + 0.05, first = !f['once.ant.round'], hit = f['round.stakes'] || 0; t.once('ant.round');
    if (first) l.push('You found my round. Nobody told you, you just drove it. Good.');
    if (again) l.push(`${mmss(last)} this time. You have been quicker, ${mmss(best)}, it is on the board. We say it was the rover.`);
    else if (best < LIDA) l.push(`${mmss(best)}. That is faster than Lida.`, 'You tell her. I will hold the door.');
    else if (best < ANTON) l.push(`${mmss(best)}. Faster than me, round my own stakes, in my own rover.`, `Lida is still ${secs(best - LIDA)} ahead of you. It helps. It helps me too.`);
    else if (best < SERGEANT) l.push(`${mmss(best)}. ${secs(best - ANTON)} behind me. Go slower into the bowl, you will come faster out of it.`);
    else l.push(`${mmss(best)}. The sergeant is quicker, and he stops for the road.`);
    if (hit) l.push(`And ${stakes(hit)} on the ground since you passed. I found the paint on the bumper.`);
    await t.lines(...l); return true;
  }
  if (f['round.whole'] && t.once('ant.whole')) { await t.lines('They tell me all my stakes are standing. That was you.', 'I would give you something. Take an orange. They are not mine.'); return true; }
  if (t.once('ant.round')) { t.set('round.known'); t.set('round.asked');
    await t.lines('There is a round out there. My stakes: wheel hubs, pipe, half a sleeve. It begins left of the road, just after the field, and it comes back there.', 'The times are on the small board by the back wall. Lida is on the board above me. I do not discuss it.');
    if (lyingDown(f)) await t.say('The last storm put some of them on the ground. If you pass one, stand it up. She has room for you to get out.'); return true; }
  return false;
}

/** Lida, once the crate is through the lock. */
export async function crateWord(t) {
  const f = t.flags; if (f['crate.at'] !== 'gate' || !t.once('lida.crate')) return false; const j = f['crate.jolts'] || 0; t.set('crate.at', 'bar');
  await t.lines(...(j < 7 ? ['My empties. Twelve, and not one of them out of breath.', 'You drive like my grandmother. She was very good.'] : j < 20 ? ['My empties. Twelve went out to the field, twelve came home.', 'They have a story to tell, I think. They are still ringing.'] : ['Twelve bottles, all whole. I have counted three times, because I do not believe it.', 'The boy at the lock heard you before he saw you. He thought it was music.'])); return true;
}
export async function lidaRound(t) { const b = t.flag('round.best'); if (!b || b >= LIDA || !t.once('lida.round')) return false; await t.lines(`${mmss(b)}. So it is you who has moved me down one line.`, 'Enjoy it, golubchik. I am off on Sunday.'); return true; }
