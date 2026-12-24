import { iceWord } from './town.js';
import { roundWord, crateWord, lidaRound } from './round.js';
// Conversations. t.say = the person speaks; t.ask({key:'reply'}) returns the key; t.once(k) is true the first time only.
const settled = (t) => { const d = t.flag('decision'); return d && d !== 'keep' ? d : null; };

export const teo = { who: 'Teo', bye: 'I will keep the pen warm.', back: 'So. I have kept my finger on the line.', async run(t) {
  if (t.flag('returned') && !(t.flag('end.done') && t.flag('case.locker') && t.flag('once.teo.end'))) return epilogue.run(t);
  if (t.flag('case.locker')) { // came home undecided once, flying again
    await t.lines('Lark. Locker fourteen again. The form was already stamped.', 'I have stopped being surprised. It saves time.');
    const a = await t.ask({ sign: 'Give me the pen.', no: 'Leave it where it is.' }), home = t.flag('returned');
    if (a === 'no') return t.say('As you like. It has nowhere to be.');
    for (const k of ['case.locker', 'case.gone', 'once.teo.end', 'end.done', 'decision']) t.set(k, null); t.set('case.have');
    await t.say(t.flag('case.open') ? 'I have written "seals, various".' : 'Both seals whole. Going out, at least.');
    if (!home) return; await t.say('Sleep first. I will wake you at five.'); return t.travel('earth', { spawn: 'default' });
  }
  if (!t.flag('case.have') && !settled(t)) {
    if (!t.flag('teo.said')) t.set('teo.said', 'half'); // until you have answered him
    if (await t.intro('teo', "Lark. You're early. That's twice this year.")) { t.set('once.teo.hello'); await t.lines('There is one extra. It was in locker fourteen this morning, with the form already stamped.'); }
    else await t.say("It's still here. So is the pen.");
    let asked = {};
    for (;;) {
      const a = await t.ask({ sign: 'Where do I sign?', what: !asked.what && "What's in it?", who: !asked.who && 'Who is it for?', later: 'Later.' });
      asked[a] = true;
      if (a === 'what') await t.say('Nine hundred grams. That is all the form says, so I weighed it twice.');
      else if (a === 'who') await t.lines('Novy Rassvet, by hand. The box for the name is empty.', 'I sent it back three times. It came back empty three times.');
      else if (a === 'later') { t.set('teo.said', 'later'); return t.say('The pad has a clock. I only have a desk.'); }
      else break;
    }
    await t.say('Here. And here, to say that you signed there.');
    t.set('case.have'); t.set('met.teo'); t.set('teo.said', null);
    if (t.flag('case.open')) return t.lines('One red seal, one blue, both broken. I have written "as found".', 0.5, t.flag('once.teo.cracked') ? 'I did not write who found it. Safe trip. Bring me a stone.' : 'I found it just now. You were there. Safe trip. Bring me a stone.');
    await t.lines('One red seal, one blue. Bring them back whole or hand them over whole.', 'If one is cracked I have eleven forms, and you have a hearing.', 0.5, 'Safe trip. Bring me a stone.');
    return;
  }
  if (t.flag('case.have') && t.flag('case.openedBy') === 'you' && t.once('teo.cracked')) return t.lines('Both seals. It is not yet six in the morning.', 'Eleven forms. I will fill them in while you are away. You have the hearing when you land.');
  if (t.once('teo.up')) {
    const a = await t.ask({ up: 'Have you ever been up?', stone: 'What sort of stone?', go: "I'm going." });
    if (a === 'up') return t.lines('Somebody has to count them out and count them in.', 'So far it comes to the same number.');
    if (a === 'stone') return t.lines('Any. Thirty-one years at this desk. They bring me chocolate.', 'It is Earth chocolate. They buy it at the gate.');
    return t.say('Good. The hatch does not like to be kept open.');
  }
  if (t.once('teo.stamps')) return t.lines('Two stamps, you see. One for each city.', 'I keep them in separate drawers. It was requested.');
  await t.say('They are holding the hatch for you. Politely, for now.');
  if (!t.flag('case.have') || settled(t) || await t.ask({ go: "I'm going.", back: 'Take the case back, Teo.' }) !== 'back') return;
  t.set('case.have', null); t.set('teo.said', 'back'); await t.lines('Then I un-sign you. There is a form for that, too.', 'It goes back on the desk. If you think of it again, so will I.');
} };

export const marguerite = { who: 'Marguerite', bye: 'Off you go. It keeps.', back: 'There you are. Where was I.', async run(t, day) {
  const home = t.flag('ship.phase') === 'home';
  if (t.flag('returned')) return t.say("I'm off duty. Go home, Lark. Eat something with leaves.");
  if (home) return margueriteHome(t);
  if (t.place === 'earth') return t.say('Get aboard. The kettle only works if somebody watches it.');
  if (settled(t)) return t.say(t.once('m.again') ? "Back out again. Some people have gardens, you know." : 'Tea?');
  day ??= t.flag('ship.day'); if (![3, 97, 201].includes(day)) day = [3, 97, 201].find((d) => !t.flag('once.m' + d)) ?? 201;
  if (t.flag('case.aboard') && t.flag('once.m' + day)) { await t.say("It's still on the table. I eat round it."); if (await t.ask({ take: "I'll take it.", leave: 'Leave it there.' }) === 'take') { t.set('case.have'); await t.say('Good. I was running out of table.'); } return; }
  const first = t.once('m' + day);
  if (day === 3) {
    if (!first) return t.say('Eleven minutes, that kettle. People have got engaged in less.');
    await t.say("Day three. This is when they notice the windows don't open.");
    let a = null; const down = !t.flag('case.have') && !t.flag('case.gone');
    if (down) { await t.say(t.flag('case.carried') ? 'You carried this aboard, and then you strapped it to my table. I eat there.' : t.flag('teo.said') === 'back' ? 'Teo sent this up after you. He says you signed for it, and then he un-signed you.' : t.flag('teo.said') === 'half' ? 'Teo sent this up after you. He says he was in the middle of a sentence.' : t.flag('teo.said') ? 'Teo sent this up after you. He says you said later.' : 'Teo sent this up. You walked straight past him.'); a = await t.ask({ take: 'Give it here, then.', leave: 'Leave it on the table.' }); if (a === 'take') { t.set('case.have'); t.set('met.teo'); } else await t.say('On the table, then. With a strap over it. It has nowhere to be.'); }
    if (!down && !t.flag('case.have')) { await t.say('Sit. Eat something. The windows will still not open after soup.'); t.set('met.marguerite'); return; } // it stayed on Earth
    if (a !== 'leave') { await t.say('So. Where have you put it?'); a = await t.ask({ bunk: 'Under my bunk.', galley: 'In the galley.', why: 'Why do you ask?' }); }
    if (a === 'bunk') await t.say('Good. Everybody looks in the galley.');
    if (a === 'galley') await t.say('With the good chocolate. Then somebody has found it already.');
    if (a === 'why') await t.say("No reason. I ask after everybody's luggage.");
    await t.lines("Red and blue on one box. I've seen that once before.", "It was a coffin. An engineer. He'd been found exactly on the line.", 0.6, 'Sit. Eat something. It will still be there after soup.');
    t.set('met.marguerite'); return;
  }
  if (day === 97) {
    if (!first) return t.say('Still halfway. It lasts longer than you would think.');
    await t.lines('Halfway. Somebody usually makes a speech. I usually hide.', "I've been airing Josie Reece's cabin. Nine years purser on this ship. Captain Reece's girl.", 'First man on Mars, Reece. If you read that sort of wall.');
    let n = 0, asked = {};
    while (n++ < 2) {
      const a = await t.ask({ father: !asked.father && 'What was he like?', josie: !asked.josie && 'What was she like?', wall: !asked.wall && 'Which wall?', tea: n > 1 && 'Is there tea?' }); asked[a] = true;
      if (a === 'father') await t.lines('Every November they put the landing on television, and he went out to mow the lawn.', 'In Ohio. In November. By the end, Josie said, there was no lawn.');
      if (a === 'josie') await t.lines('She cheated at cards, and she told you she was doing it.', 'You still lost.');
      if (a === 'wall') await t.say("Exactly. There's another one, where you're going, with another name on it.");
      if (a === 'tea') return t.say("There's always tea. It's the milk that's a rumour.");
    }
    return;
  }
  if (!first) return t.say("Go and look out of the window. It's what the money is for.");
  await t.lines('There she is. Thirty years, and I still put the cup down.', 'Josie died in March. I helped them clear the garage.', 'There was a box behind the mower.');
  const a = await t.ask({ what: 'What was in it?', you: (t.flag('case.have') || t.flag('case.aboard')) && 'And it ended up on my manifest.', sorry: "I'm sorry about Josie." });
  if (a === 'what') await t.say('Oh, about nine hundred grams.');
  if (a === 'you') await t.say('I put nothing on any manifest. I said good morning to Teo.');
  if (a === 'sorry') await t.say('So am I. She owes me forty dollars.');
  await t.lines(0.4, "She couldn't think whose name to write. So she didn't write one.", "Now drink that. We're strapping in at six.");
} };

async function margueriteHome(t) {
  const d = t.flag('decision'), heard = t.flag('case.tape');
  if (t.once('m.home.' + (d || 'none'))) {
    if (d === 'vera') await t.lines('So it has a number now. Josie would have laughed.', 'She never took a library book back in her life.');
    else if (d === 'whitlock') { await t.lines("I'm not going to say anything.", 1.2, 'That was me not saying it.');
      const a = await t.ask({ need: 'He said people there need the story.', tired: 'He looked tired.', tea: 'Is there tea?' });
      if (a === 'need') await t.say('They do. So did she, and she kept it behind the mower. Never mind.');
      if (a === 'tired') await t.say('They always send the tired ones. The others would have shouted, and you would have said no.');
      if (a === 'tea') await t.say("There's always tea."); }
    else if (d === 'pa') await t.lines('We had it on in the galley. The pad crew had it on. Both pad crews, one radio.', "Nobody loaded a thing for an hour and a half. I've put it down as weather.");
    else if (d === 'keep') await t.lines('All that way, and home again.', 'Captain Reece did the same, you know. He had a longer drive from the airport.');
    else if (!t.flag('case.have') && !t.flag('case.aboard')) await t.say('Nothing on the manifest this time. I looked twice. I missed being annoyed by it.');
    else { const v = t.flag('vera.pitch'), w = t.flag('whit.pitch'); await t.say("It's still aboard. I've been stepping round it.");
      const a = await t.ask({ no: t.flag('case.aboard') ? 'I never asked for it.' : v || w ? "I couldn't choose." : 'I never found out whose it was.', keep: "I'm keeping it.", wrong: v && w && 'Both of them had a point.' });
      if (a === 'no') await t.say('No. Well. It took Josie forty years, and she only got as far as the form.');
      if (a === 'wrong') await t.say("They do, those two. It's very tiring of them.");
      if (a === 'keep') { t.decide('keep'); await t.say('Then get it a better box. That one squeaks.'); } }
    if (t.flag('case.openedBy') === 'you' && (t.flag('case.have') || t.flag('case.aboard')) && !t.flag('once.teo.cracked')) await t.say('I see the seals are gone. Teo will need to sit down.');
    if (!heard) return;
  }
  if (heard && t.once('m.hum')) {
    await t.say('You have heard it, then. At the end there. Which of them starts the humming?');
    const a = await t.ask({ s: 'Sokolov, I think.', r: 'Reece.', x: "I couldn't tell." });
    await t.lines(a === 'x' ? 'No. Good.' : 'Do you think so?', 0.5, 'Josie hummed that when she washed up. I must have asked her ten times what it was.'); return;
  }
  return t.say(t.once('m.home.end') ? "Sleep. I'll wake you when there's weather." : "Shh. She's thinking about Earth.");
}

export const pavlenko = { who: 'Pavlenko', bye: 'I had not finished. Nobody ever lets me finish.', back: 'Again. We continue from the same line of the form.', async run(t) {
  const d = settled(t);
  if (!t.flag('met.pavlenko')) {
    await t.lines('Papers. Helmet off, or I am talking to a lamp.', 'Meridian Line. Reason for visit?');
    const has = t.flag('case.have');
    const a = await t.ask({ delivery: has && 'A delivery.', leave: 'Shore leave.', soup: 'I heard the soup is good.' });
    if (a === 'delivery') await t.lines(t.flag('case.open') ? 'One case. Red seal, broken, that is us. Blue seal, broken, that is them. At least it is fair.' : 'One case. Red seal, that is us. Blue seal, that is them.', 'Nineteen years I have had a form for everything. For this I have no form.', 0.4, 'So I do not see it. Close your bag.');
    if (a === 'leave') await t.say('Nobody comes here on leave. The beach in the poster is a poster.');
    if (a === 'soup') await t.say('Who said this? I want the name.');
    await t.say('Any fruit?');
    const b = await t.ask({ no: 'No fruit.', orange: 'One orange.' });
    if (b === 'orange') { await t.say('Declare it, or eat it here.'); const e = await t.ask({ half: 'Half each?', take: 'Keep it.' }); t.set('pavlenko.orange');
      await t.say(e === 'half' ? '...This is not a bribe. This is an inspection.' : 'It will be destroyed. Slowly. At lunch.'); }
    await t.lines('The stamp sticks. I hit it twice.', 'On paper, everybody who comes here has come here twice.');
    await t.say('Bar on the left. Archive at the far end. In between is a monument. You will not miss it, that was the idea.');
    t.set('met.pavlenko'); return;
  }
  if (d && t.once('pav.' + d)) {
    if (d === 'vera') return t.lines('There is a queue at the archive. I had to put a man on the door.', 'Then I went and stood in it.');
    if (d === 'whitlock') return t.lines('Quiet night. They tell me Thursday will be a very fine parade.', 0.4, 'You had a case when you came in. No. I did not see it. My mistake.');
    return t.lines('My daughter rang from Halcyon. We listened to it again down the telephone. Neither of us said a word.', 'It is an expensive call. I have written "official".');
  }
  if (!d && t.flag('case.openedBy') === 'you' && t.once('pav.open')) return t.lines(/city|archive/.test(t.flag('case.openedAt') || '') ? 'Those seals were whole when you came in.' : 'Those seals were broken before you came in.', 'I remember it clearly, because I did not see them.');
  if (await iceWord(t, 'pavlenko')) return;
  if (t.once('pav.daughter')) {
    await t.say('My daughter is in Halcyon. Forty kilometres. She sends me photographs of a lemon tree.');
    const a = await t.ask({ visit: 'Do you visit?', tree: 'How is the tree?' });
    return a === 'visit' ? t.lines('I would need a pass.', 'Yes. I know who stamps the passes.') : t.say('One lemon. She says "one" as if it is a small number.');
  }
  if (t.once('pav.resident')) return t.say('You again. Once more and you are a resident. There are meetings.');
  return t.say('Boots. Both of them.');
} };

export const anton = { who: 'Anton', bye: 'Go, go. The bolts are not in a hurry.', back: 'So. You came back for the end of it.', async run(t) {
  const d = settled(t);
  if (t.flag('sv.pic') && t.once('ant.four')) {
    const was = t.flag('met.anton'); t.set('met.anton'); t.set('rover.keys'); await t.lines(was ? 'It hangs outside, beside the door. You walked past it. Everybody walks past it, and then they stop.' : 'You are the one who dug out number four. Anton. The other rover, seven, is mine. Also yours, it seems.', 'My father built her wheels. Six wheels, and he said, ninety days, they will not come and complain.', 1.2, 'She called in on her old frequency. I had to look for the radio. It was under the cat.');
    const a = await t.ask({ now: 'Where is she going now?', good: 'He did good work.', cat: 'You have a cat?' }); return t.say(a === 'now' ? 'To the field, I think. At her speed, Thursday.' : a === 'good' ? 'Yes. I will tell him. He is at the end of Pump Street, he does not answer the telephone, he will pretend it is nothing.' : 'No. The cat has a workshop.');
  }
  if (!t.flag('met.anton')) {
    const mode = t.flag('landing.mode');
    await t.say(mode === 'manual' ? 'You brought Perihelion down by hand. I heard. It had feelings in it.' : mode === 'auto' ? 'You let the computer land her. I heard. Very clean. Very sad.' : 'You are from Perihelion. Her left engine coughs. Tell them.');
    await t.lines('The rover by the road is mine. Number seven. Take her anywhere, I did not ask where.', 'The brakes are honest. Everything else is an opinion.');
    t.set('rover.keys'); t.set('met.anton');
    const a = await t.ask({ owe: 'What do I owe you?', wrong: "What's wrong with it?", bye: 'Thank you.' });
    if (a === 'wrong') { await t.lines('Left seat is American. Right seat is ours. They do not agree about height.', 'Take a cushion.'); }
    if (a !== 'owe') return t.say('Bring her back dirty. If she is clean, I know you went nowhere.');
    return motorcycle(t);
  }
  if (d && t.once('ant.' + d)) {
    if (d === 'vera') return t.lines('I went. She gave me the chair by the machine.', 'He sneezes. Did you hear? I am named after that man, forty-eight years, and nobody told me he sneezes.');
    if (d === 'whitlock') return t.lines('I hear you had a talk with the consul.', 0.5, 'Seven is charged. If you want her.');
    return t.lines('I had the grinder on. I missed the start. A man came in to tell me to stop, and then he did not leave.', 'We sat on a tyre. He is from the American pump. I have been shouting at him for years.');
  }
  if (t.flag('case.have') && t.once('ant.case')) {
    await t.lines('Show me that. Hinges are ours. The latch is American.', 'Two people built this who did not like each other. Look how well it shuts.');
    if (t.flag('case.open')) return t.say('Shut. Not any more. You used a screwdriver? Animal.');
    return t.say('If it is old and it is ours, Vera Antonovna will want it. Archive, far end. Wash your hands.');
  }
  if (await iceWord(t, 'anton')) return;
  if ((t.flag('round.runs') || 0) > (t.flag('round.told') || 0) && await roundWord(t)) return;
  if (!t.flag('anton.bike')) return motorcycle(t);
  if (await roundWord(t)) return;
  if (!t.flag('sv.awake') && t.once('ant.tell')) { t.set('sv.known'); return t.lines('You go outside, you look at things. So look at survey rover four, on the plain west of the road.', 'She is not dead. She is dirty, and three wheels are in the sand. My nephew left a spade there and ran out of lunch.'); }
  if (t.once('ant.name')) return t.lines('Half the men my age here are Anton. After Sokolov. He came down the ladder second.', 'Officially, nobody is named after the second one.');
  return t.say(t.flag('anton.promise') ? 'Clutch cable. Ninety-four centimetres. I say it only because I say it every day.' : 'Mind the tins. Metric on the left.');
} };
async function motorcycle(t) {
  t.set('anton.bike');
  await t.lines('Under the sheet there. My father\'s motorcycle.', 'It came out in pieces. Fourteen years, in other people\'s pockets. Only the clutch cable is missing.');
  const a = await t.ask({ air: "There's no air to run it.", promise: "I'll bring you a cable.", nice: 'She is beautiful.' });
  if (a === 'air') { await t.lines('I know there is no air. I am a mechanic.', 'I want it to not work because of Mars. Not because of a cable.'); if (await t.ask({ p: "I'll find you a cable.", n: "I can't promise that." }) === 'n') return t.say('Good. The ones who promise forget.'); }
  if (a === 'nice') await t.say('She is ugly and she leaks. But thank you.');
  if (a !== 'nice') { t.set('anton.promise'); await t.say('Ninety-four centimetres. Do not let them sell you ninety.'); }
}

export const lida = { who: 'Lida', bye: 'I will keep your place, golubchik.', back: 'I kept your place.', async run(t) {
  const d = settled(t), has = t.flag('case.have');
  if (!t.flag('met.lida')) {
    await t.lines('Perihelion. You have still got the walk.', 'I take rubles, dollars and gossip. Gossip has the best rate.');
    let asked = {}, n = 0;
    while (n++ < 3) {
      const a = await t.ask({ drink: !asked.drink && 'What is there to drink?', corner: !asked.corner && 'Who is that in the corner?', archive: !asked.archive && 'Who runs the archive?', bye: 'Just looking.' }); asked[a] = true;
      if (a === 'drink') await t.say('Beetroot. Think of it as vodka that went to night school.');
      if (a === 'corner') { t.set('know.whitlock'); await t.lines('Daniel Whitlock. American consul. They put his consulate next to the pumps, so he works here.', 'He tips like a man who is leaving. He has been leaving for six years.'); }
      if (a === 'archive') { t.set('know.vera'); await t.lines('Vera Antonovna Sokolova. She once sent the mayor back to wash his hands.', 'Her father flew with Belov. Ask her anything but that.'); }
      if (a === 'bye') break;
    }
    if (has) await t.lines('And put that case under the table, golubchik. Two people have asked me about it.', asked.corner ? 'Him in the corner, and Vera Antonovna from the archive. Each said not to mention the other.' : 'The consul, there in the corner, and Vera Antonovna from the archive. Each said not to mention the other.');
    if (has) t.set('know.asked'); t.set('know.vera'); t.set('know.whitlock'); t.set('met.lida'); return;
  }
  if (d && t.once('lida.' + d)) {
    if (d === 'vera') return t.lines('Nobody is fighting. They come from the archive, they sit down, they say "hm".', 'You cannot run a bar on "hm".');
    if (d === 'whitlock') return t.lines('He paid his bill. All six years of it.', 0.5, 'I did not like that.');
    return t.lines('Eleven Americans came through the airlock last night to sit in my bar and hum.', 'I charged them the gossip rate.');
  }
  if (!d && t.flag('case.openedBy') === 'you' && t.once('lida.open')) return t.lines('You look like somebody who has opened a letter.', 'Do not tell me. No, tell me. No.');
  if (await iceWord(t, 'lida') || await crateWord(t) || await lidaRound(t)) return;
  if (t.once('lida.first')) return t.lines('Who was first? At this end of the bar, us, by four minutes. At that end, them, by one step.', 'I have put two children through school on those four minutes.');
  if (t.once('lida.rain')) {
    await t.say('I was born behind the pumps. I have never seen rain. Is it loud?');
    const a = await t.ask({ roof: 'On a tin roof, very.', cold: 'Mostly it is wet.', miss: 'I never listen to it.' });
    return t.say(a === 'miss' ? 'Listen to it. Then come and tell me. That is one drink.' : a === 'roof' ? 'We have tin roofs. We have everything but the rain.' : 'Everyone says that. As if I had asked something stupid.');
  }
  return t.say(d ? 'Same again?' : has ? 'You are still carrying it. You are listing to one side.' : 'Sit anywhere. Not there.');
} };

export const whitlock = { who: 'Whitlock', bye: "Quite right. I'd walk off too.", back: 'Where were we. Ah.', async run(t) {
  const d = settled(t), has = t.flag('case.have');
  if (d && !t.flag('met.whitlock')) { t.set('met.whitlock'); t.set('know.whitlock'); await t.intro('whitlock', "Daniel Whitlock. I'm the United States, between six and midnight."); }
  if (d) {
    if (t.once('whit.' + d)) {
      if (d === 'vera') return t.lines('I went to hear it. She made me wash my hands.', "I'm rewriting the speech. It keeps getting shorter.");
      if (d === 'whitlock') return t.lines('The boy rehearsed today. Left foot, right in the middle of the sand. They all clapped.', 0.5, 'I looked at my shoes.');
      await t.lines('My phone has rung forty times. Thirty-nine were shouting.', 'The other one was Owen Pruitt. He wants to know if he can have a friend on the ladder.');
      const a = await t.ask({ what: 'What did you tell him?', sorry: "I'm sorry about the thirty-nine." });
      return t.say(a === 'what' ? "I told him it's a wide ladder." : "Don't be. It's the first time they've all rung.");
    }
    return t.say(d === 'whitlock' ? "It's in the drawer. I keep checking. It keeps being there." : d === 'pa' ? "One drink. I'm on the phone at eight to explain peace to a committee." : 'She opens at ten. I was there at quarter to.');
  }
  if (!t.flag('met.whitlock')) {
    t.set('know.whitlock');
    if (!await t.intro('whitlock', "Sit, sit. Daniel Whitlock. I'm the United States, between six and midnight.")) await t.say('Sit, sit. You know who I am. Nobody else here lets me forget it.');
    if (has) await t.say("That's a handsome case. Nobody's name on it, I hear.");
    const a = await t.ask({ who: has && 'Was it meant for you?', drink: 'What are you drinking?', hear: has && 'Who did you hear it from?' });
    if (a === 'who') await t.say('If it were, I expect it would say so. Somebody left that to you. What did you do to them?');
    if (a === 'drink') await t.say('Beetroot. I order bourbon. It gets as far as Sergeant Pavlenko.');
    if (a === 'hear') await t.say('Lida. She charged me.');
    t.set('met.whitlock'); if (!has) return t.say("Come by again if you're ever carrying something interesting.");
  }
  if (!t.flag('whit.pitch') && has) {
    await t.lines("I think it's a tape. November 1971, both crews, talking. I think there's no first man on it.", 'Thursday is our Founding Day. Owen Pruitt, nine years old, climbs down a ladder and puts his left foot in a box of sand.', 'Four thousand people hold their breath. I do too, and I write the thing.');
    t.set('whit.pitch'); t.set('know.tape');
    let asked = {}, n = 0;
    while (n++ < 2) {
      const a = await t.ask({ harm: !asked.harm && 'And a tape spoils that?', truth: !asked.truth && "But it isn't true.", what: !asked.what && 'What would you do with it?', bye: 'I need to think.' }); asked[a] = true;
      if (a === 'harm') await t.say('They vote on our air in the spring, back home. Nobody pays for a tie.');
      if (a === 'truth') await t.say("It's been true for fifty-five years. That's a good run, for something true.");
      if (a === 'what') await t.lines("Put it in a drawer. A good one, with a lock.", "I wouldn't burn it. I'd like you to know I thought about that.");
      if (a === 'bye') break;
    }
  } else if (has && t.flag('case.open') && t.once('whit.open')) {
    await t.lines('You opened it.', "Don't tell me what's on it. Tell me one thing. Do they sound like decent people?");
    const a = await t.ask({ yes: 'Yes.', tired: 'They sound tired.', listen: 'Come and hear it.' });
    await t.say(a === 'yes' ? 'Damn.' : a === 'tired' ? 'Well. They had just been to work.' : "If I hear it I'll have an opinion. I'm paid not to.");
  } else if (t.once('whit.wife')) await t.lines('My wife posts me the crossword from home. With the answers filled in.', 'I believe that is a message.');
  else if (t.once('whit.speech')) await t.lines("Founding Day speech. Eight pages. The word 'first' is in it eleven times.", "I've tried 'early'.");
  else await t.say(has ? "Still have it? So do I, in a manner of speaking." : "Come by again if you're ever carrying something interesting.");
  if (!has) return;
  const a = await t.ask({ give: 'Take the case.', no: 'Not today.' });
  if (a !== 'give') return t.say('No. Well. The chair is generally free.');
  await t.say("Be sure. Once it's in my drawer I can't be the man who gives it back.");
  if (await t.ask({ yes: "I'm sure. Take it.", no: 'Then not yet.' }) === 'no') return t.say('Quite right. Drink something.');
  t.decide('whitlock');
  await t.lines(1, 'Thank you.', 0.8, 'I was rather hoping you would argue.');
} };

export const vera = { who: 'Vera', bye: 'The door closes by itself. Let it.', back: 'You left in the middle of a sentence. I marked it.', async run(t) {
  const d = settled(t), has = t.flag('case.have'), heard = t.flag('case.tape');
  if (!t.flag('met.vera')) {
    await t.say('Hands.');
    const a = await t.ask({ show: 'They are clean.', what: 'I beg your pardon?' });
    await t.say(a === 'show' ? 'They are pilot-clean. The basin is behind you.' : 'Show me your hands. No. The basin is behind you.');
    await t.wait(0.8); if (!await t.intro('vera', 'Better. Vera Antonovna Sokolova. You may touch the door and the chair.')) await t.say('Better. You may touch the door and the chair.');
    t.set('met.vera'); t.set('know.vera');
  }
  if (d) {
    if (d === 'vera') {
      if (heard && t.once('vera.oka')) return t.lines('I was six. The river was the Oka. The other girl was called Nina.', 'I always went on two.', 0.8, 'So he told people. In front of the Americans.');
      if (!heard) { if (t.once('vera.wait')) return t.lines('It is on the machine. I have dusted the machine.', 'Would you press it? I seem to have my hands full.'); return t.say('There is no hurry. I have only waited thirty years.'); }
      if (t.once('vera.tractors')) return tractors(t);
      if (await iceWord(t, 'vera')) return;
      return t.say('We close at five. You may stay. I will be loud with the chairs.');
    }
    if (d === 'whitlock') return t.once('vera.whit') ? t.lines("The consul's office has sent me a receipt. One case, contents not stated.", 'I have filed it. It is a very good receipt.') : t.say('We close at five.');
    if (t.once('vera.pa')) return t.flag('pa.vera') ? t.lines('I found the key. It took me four minutes.', 0.5, 'By then they were counting. I put the ring back in the drawer.') : t.lines('You might have warned me. I was on the ladder with my arms full.', 0.5, 'It is all right. I was on the second step. I stayed on the second step.');
    if (t.once('vera.oka')) return t.lines('The river was the Oka. The girl was called Nina. I was six.', 'People stop me on the street to ask if I really went on two. I say, ask Nina.');
    return t.say('The reel is on the shelf. It has a number. Somebody had to.');
  }
  if (!has) { if (t.once('vera.nocase')) await t.lines('Drawer nineteen, card one. A date, a length, and the word "withdrawn".', 'If you ever carry something that fits that card, bring it here first.'); else await t.say('Read what you like. Put it back where it was, not where you think it should be.'); return; }
  if (!t.flag('vera.pitch')) {
    await t.lines(0.6, 'Where did you get that?', 'No. Put it down first. On the cloth.', 'There is a card in drawer nineteen. A date, a length, and the word "withdrawn". I have dusted that card for thirty years.', 'My father was flight engineer on Rassvet. He told me about it once, at bedtime. In the morning he said I had dreamt it.');
    t.set('vera.pitch'); t.set('know.tape');
    let asked = {}, n = 0;
    while (n++ < 2) {
      const a = await t.ask({ what: !asked.what && 'What did he tell you?', do: !asked.do && 'What would you do with it?', side: !asked.side && 'It could embarrass your side.', bye: 'I need to think.' }); asked[a] = true;
      if (a === 'what') await t.say('That they counted. I will not say more. If I say it, I will start to remember it better than it was.');
      if (a === 'do') await t.lines('Give it a number. Put it on a shelf.', 'Open at ten, closed at five. Anyone may ask.');
      if (a === 'side') await t.say('We have been embarrassed before. It is drawers forty to sixty.');
      if (a === 'bye') break;
    }
  } else if (t.flag('case.openedBy') === 'you' && t.once('vera.open')) {
    if (t.flag('case.openedAt') === 'archive') await t.say('You broke the seals. In my reading room.'); else await t.lines('You broke the seals.', 'Not here. I would have heard it.');
    if (heard) { const a = await t.ask({ him: 'Your father is on it.', sorry: "I'm sorry." }); if (a === 'sorry') await t.say('No, you are not. Neither would I be.');
      await t.say('Is there a man who sneezes?'); await t.ask({ y: 'Yes.' }); await t.lines(1, 'Dust. He was allergic to dust. And they sent him here.'); } else await t.say('And then you did not play it. I do not understand pilots.');
  } else if (t.once('vera.tractors')) await tractors(t);
  else await t.say('It is still on your arm. You will get a bruise.');
  const a = await t.ask({ give: 'It belongs here. Take it.', no: 'Not yet.' });
  if (a !== 'give') return t.say('Then keep it level. Tape does not like to be carried on its edge.');
  await t.say('Think. If I take it, it gets a number. A number cannot be taken back.');
  if (await t.ask({ yes: 'Write the number.', no: 'Let me think, then.' }) === 'no') return t.say('We close at five.');
  t.decide('vera'); if (!t.flag('case.open')) { t.set('case.open'); t.set('case.openedBy', 'vera'); t.set('case.openedAt', 'archive'); }
  await t.lines(0.8, 'Nineteen seventy-one, stroke one. I had left a gap.');
  await t.say(heard ? 'Now go for a walk, please. An hour and a half. Then come back.' : 'The machine is there. I would rather not be alone with it.');
} };
const tractors = (t) => t.lines('Afterwards he repaired tractors. He asked to.', 'He said nobody ever wants to know which end of a field was ploughed first.');

export const crew = { who: 'Crew', async run(t) {
  const n = (t.flag('n.crew') || 0) % 3; t.set('n.crew', n + 1);
  return t.say(['Morning, Lark. She is in a good mood today. Do not ask her for anything.', 'If the kettle trips the breaker again, it was not me.', 'You have the window seat. You always have the window seat.'][n]);
} };
// The people of Port Meridian. They look you over: no case on you, back down from the tower, home again.
const turn = async (t, k, list) => { const n = t.flag(k) || 0; t.set(k, n + 1); await t.say(list[n % list.length]); };
export const passenger = { who: 'Passenger', run: (t) => (t.flag('returned') ? turn(t, 'n.pas.b', ['Did you just come from there? You walk like it.', 'I am only here to look at the board. It is cheaper than going.', 'My daughter lands at noon. I wanted a good seat.'])
  : turn(t, 'n.pas', ['I have been early since Tuesday.', "They weighed my grandmother's teapot. It goes. I am the one over the limit.", 'Delayed by wind, it says. There is no wind where we are going.', 'I could see the pad from my window as a child. That was the trouble.'])) };
export const padcrew = { who: 'Pad crew', async run(t) { // the woman with the clipboard on the apron
  if (t.flag('returned')) return turn(t, 'n.pad.b', ['She is out on seven, ticking like a stove. It takes them longer to wash her than it took you to bring her down.', 'The beach is that way, past the masts. I walk down after every landing. Nobody minds.']);
  if (!t.flag('case.have') && !t.flag('case.gone') && t.once('pad.case')) return t.lines('I have one item on my sheet that is not on you. Teo Brandt will say it is not urgent.', 'With Teo it is never urgent.');
  return turn(t, 'n.pad', ['Tanks full, wind four knots, one pilot on foot. I can tick you now, or when you come back from the beach.', 'North, past the masts. You can walk right down to the water. She waits for you, you know. Not the other way about.']);
} };
export const liftman = { who: 'Lift crew', async run(t) {
  if (t.flag('returned')) return turn(t, 'n.lift.b', ['Still runs. Go up and look at the size of the hole she leaves.', 'I rode it up to see you come in. Do not write that down.']);
  if (t.flag('went.up') && t.once('lift.down')) return t.say('Down again? You are allowed. She was due off at six, and she has never once left at six.');
  if (!t.flag('case.have') && !t.flag('case.gone') && t.once('lift.case')) return t.lines('Teo rang down. He says you have forgotten nothing.', 'He said it in that voice.');
  return turn(t, 'n.lift', ['Both gates, then the button. If you change your mind half way, press it again.', 'The stairs are chained. Nobody ever got to the top wanting to fly.']);
} };
export const CITIZEN = [
  'Meridian Line? Is it true you have a window?',
  'My grandmother says the sky is fine today. She means the ceiling.',
  'If the lift is late, it has an American motor. If it falls, it has our cable.',
  'Do not buy the tomatoes on a Monday. Ask me on Tuesday why.',
  'My son wants to be a pilot. Tell him something terrible.',
  'Forty kilometres to Halcyon. My cousin has been to the Moon more often.',
  'You still walk like Earth. It wears off by supper.',
  'They cleaned the monument. She is whiter than the shirts now.',
  'Do you smell rain? No. It is the pumps. I always hope.',
  'On Thursday we were first. On Friday I sweep up.',
];
export const CITIZEN_AFTER = {
  vera: ['I waited two hours at the archive. For ninety minutes I heard men breathing. I am going again.', 'My husband has washed his hands twice today. Nobody asked him to.', 'So it was both of them. Hm. The soup is the same.'],
  whitlock: ['Something was going to happen this week. Then it did not.', 'Thursday, ten o\'clock, at the gate. I have carried that flag so often it has my thumb in it.'],
  pa: ['I was in the lift when it came on. Nobody got out.', 'Raz. Dva. My little one jumps off everything now.', 'I know that song. I do not know that song. My mother knew it.'],
};
export const citizen = { who: '', async run(t) {
  const d = settled(t), list = d ? [...CITIZEN_AFTER[d], ...CITIZEN.slice(6, 9)] : CITIZEN, k = 'n.cit.' + (d || 0), n = t.flag(k) || 0; t.set(k, n + 1);
  return t.say(list[n % list.length], { who: 'Passer-by' });
} };
export const stranger = { who: '', run: (t) => t.say('Later, pilot.', { who: 'Passer-by' }) };

// ---- home -----------------------------------------------------------------
import { LETTERS } from './docs.js';
export const epilogue = { who: 'Teo', bye: 'I will be here. That is the job.', back: 'As I was writing.', async run(t) {
  if (t.flag('end.done')) {
    await t.say(t.once('teo.end') ? 'Go home. Or do not. The 06:10 is on time, if you find you miss it.' : 'Still here. So is the 06:10.');
    if (await t.ask({ fly: 'Put me on the 06:10.', home: 'Good morning, Teo.' }) !== 'fly') return t.say('Good morning, then. The desk will be here. I will be behind it.');
    await t.say('I already did. Sleep first. I will wake you at five.');
    return t.travel('earth', { spawn: 'default' });
  }
  const d = t.flag('decision') || 'undecided', heard = t.flag('case.tape');
  await t.say(t.once('teo.counted') ? 'Lark. Counted out, counted in.' : 'Lark. Whenever you are ready.');
  if (t.flag('stone')) { if (await t.ask({ s: 'I brought you a stone.', n: 'Hello, Teo.' }) === 's') { t.set('stone', null); await t.lines(1, 'This is a stone.', 0.7, 'I will need a form for it. No. I will not need a form for it.'); } }
  if (t.flag('anton.promise') && t.once('teo.cable')) await t.say('A parcel came for your next run. One clutch cable, ninety-four centimetres. Correctly addressed. I nearly wept.');
  if (d === 'undecided' && t.flag('case.locker')) await t.say('Locker fourteen is shut again. I tried the handle twice.'); // you walked off after handing it in
  else if (d === 'undecided') {
    const open = t.flag('case.open'), have = t.flag('case.have'), late = () => t.say('It has waited this long. The desk does not close.'); let a;
    if (have) {
      await t.say('And locker fourteen?');
      if (await t.ask({ here: open ? 'Here. About the seals.' : 'Here. Both seals whole.', later: 'Not now, Teo.' }) === 'later') return late();
      await t.lines(open ? 'Eleven forms.' : 'So they are.', 0.8, open ? '...I will say it was like that.' : 'I would have thought somebody up there would want it.');
      a = await t.ask({ both: t.flag('vera.pitch') && t.flag('whit.pitch') ? 'Two people did.' : 'Nobody I met could say whose it was.', heavy: 'It got heavier.', keep: "I'll hold on to it, Teo." });
    } else { // it lay on the table there and back
      await t.lines('Locker fourteen came home before you did. Marguerite carried it in.', t.flag('case.carried') ? 'She says you put it back on the table yourself.' : 'She says it had the table to itself the whole way.');
      a = await t.ask({ both: 'I never found out whose it was.', keep: 'Give it here after all.', later: 'Not now, Teo.' }); if (a === 'later') return late();
    }
    if (a === 'keep') { t.set('case.have'); t.decide('keep'); await t.say('Then I have not seen it, and you have not said that. Good morning.'); return ending(t, 'keep', heard); }
    await t.say(a === 'both' ? 'Ah. Then it goes back in the locker. It has kept this long.' : 'Nine hundred grams. I can weigh it for you again.');
    t.set('case.have', null); t.set('case.gone'); t.set('case.locker');
  } else if (d === 'keep') { await t.lines('One case, not handed in, not handed over.', 'There is no box on the form for that. I have drawn one.'); }
  else if (d === 'vera') await t.say('A receipt came ahead of you, from the archive. It is in ink. It has a drawing of where the case is on the shelf.');
  else if (d === 'whitlock') await t.lines('Delivered, signed for, no remarks.', 'It is the tidiest form I have had all year. I do not know why I keep looking at it.');
  else await t.lines('"Delivered to: everyone." You wrote that in the box.', 'It is a small box. I have let it stand.');
  await ending(t, d, heard);
} };
async function ending(t, d, heard) {
  const radio = { vera: ['Radio', 'And from Mars, where the archive at Novy Rassvet has asked visitors to bring their own pencils.', 'radio_earth'], whitlock: ['Radio', 'Mars celebrated Founding Day this week. For the fifty-fifth time, a small boy was first.', 'radio_earth'], pa: ['Radio', 'We have been asked to stop playing it. Here it is again.', 'radio_earth'], keep: ['Radio', 'Both governments repeat that there is no tape, and that it belongs to them.', 'radio_earth'], undecided: ['Radio', 'Fifty-five years on, the question of who was first is expected to be settled next year.', 'radio_earth'] }[d];
  await t.lines(0.8, radio, 0.6);
  if (LETTERS[d]) await t.doc(LETTERS[d]);
  else { // keep: Marguerite brings the machine
    await t.fade(1, 2); t.sound('door_wood_1', { vol: 0.6 });
    const M = (s) => ['Marguerite', s];
    await t.lines(M('Are you going to ask me in? This is heavy.'), M('It was Josie\'s. It needs a belt, so I brought a belt.'));
    await t.ask({ in: 'Mind the step.', tea: 'I only have the bad tea.' });
    await t.lines(M('Good. Put it by the window. You press it.'), 1.2);
    t.mode('tape'); t.sound('tape_start'); await t.lines(['Reece', 'I noticed, Walt.', 'radio_earth'], 0.8, M(heard ? 'There he is. Turn it up a little.' : 'Oh. She had his voice. I never knew that.'), 1);
    await t.fade(0, 3);
  }
  t.title('Life on Mars', { vera: 'Item 1971 / 1. Open ten to five.', whitlock: 'A good drawer, with a lock.', pa: 'She went on two.', keep: 'Two cups, one machine.', undecided: 'Locker fourteen.' }[d], 9);
  t.set('end.' + d); t.set('end.done'); t.emit('ending', { who: d }); await t.wait(3);
}
