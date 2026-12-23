// Marguerite while the ship stands on Mars: she stays in her seat with a list, and does not mind how long you are.
export const ashore = { who: 'Marguerite', bye: 'Go on. I am not going anywhere without you.', back: 'As I was saying.', async run(t) {
  const d = t.flag('decision'), done = d && d !== 'keep', lies = t.flag('case.aboard') && !t.flag('case.have');
  if (t.once('m.ashore')) {
    await t.lines('One list to put her to bed, one to wake her up again. They are the same list, held upside down.', 'The kettle is on. Here it boils like a kettle.');
    const a = await t.ask({ come: 'Are you not coming out?', long: 'How long do we have?', seat: 'What if I just sit here?' });
    if (a === 'come') await t.lines('I have been. Eleven times.', 'Somebody has to stay up here and argue with the valves.');
    if (a === 'long') await t.lines('Until you sit down and do up your straps.', 'Even then you can change your mind. It is only the red switch that means it.');
    if (a === 'seat') await t.lines('Then you will have flown two hundred and three days to look at a chair.', 'I have done it. It is a good chair.');
    return;
  }
  if (done && t.once('m.ashore.done')) return t.say(d === 'pa' ? 'We had you on the radio up here. I let the kettle boil dry.' : 'Your bag looks lighter. So do you, a little.');
  if (d === 'keep' && t.once('m.ashore.keep')) return t.say('Still carrying it. Well. It has been in worse bags.');
  if (lies && t.once('m.ashore.case')) return t.say('Your box is on the table, under its strap. I dusted round it.');
  const n = t.flag('m.ashore.n') || 0; t.set('m.ashore.n', n + 1);
  return t.say(['Back for a biscuit? Lower deck. I hid them from myself.', 'Take your time. She likes standing on something.', 'Look out of the big window before you go. You only ever see it from the ground, otherwise.', 'When you want to go home, sit down. When you do not, do not.'][n % 4]);
} };
