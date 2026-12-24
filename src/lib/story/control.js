// Mission control at Port Meridian: who sits at the desks, what they say, and the launch checklist.
// Five people, one room, one window. Any of them can carry a story of their own later: `desk` says what they have in front of them, `knows` what they have never told the crew.
export const DESKS = {
  ruth: { who: 'Ruth Adeyemi, Flight', job: 'Flight director', age: 58, desk: 'A paper list, a pencil, and a chair she never sits in.', manner: 'Dry and calm. Thanks everyone by name when it is over, and means it.', knows: 'She was on duty the night Radio Rassvet and Halcyon Radio told the same day twice, and signed for both recordings.' },
  tomas: { who: 'Tomas Lindqvist, Booster', job: 'Engines', age: 41, desk: 'A photograph of a horse. It is not his horse.', manner: 'Speaks of engines as animals. Has never been wrong about one.', knows: 'He grew up on the farm next to the field where the Reece engine was tested. He remembers which year.' },
  priya: { who: 'Priya Nair, Weather', job: 'Weather', age: 33, desk: 'A jar of rain water with a date on it.', manner: 'Apologises for the rain. It always comes.', knows: 'She has the weather logs of November 1971 for both sites. One of them has a page cut out.' },
  osei: { who: 'Dr Osei Mensah, Surgeon', job: 'Flight surgeon', age: 62, desk: 'Two apples. One is for whoever looks pale.', manner: 'Asks whether you have eaten. Listens to the answer.', knows: 'He treated Josie Reece in her last winter, and she told him about the box behind the mower.' },
  ilse: { who: 'Ilse Maron, Guidance', job: 'Guidance', age: 74, desk: 'A slide rule. She says it is there for power cuts.', manner: 'Short sentences. Checks the computer by hand and does not hide it.', knows: 'At nineteen she plotted two landing tracks in one night, one for each side. They ended in the same place. Nobody asked for the paper, so she kept it.' },
  danny: { who: 'Port Meridian', name: 'Danny Okafor', job: 'The voice on the radio', age: 26, desk: 'A card with the word SLOWLY on it.', manner: 'Fourth day at the microphone. Says too much, then "over".', knows: 'Nothing yet. That is why people talk in front of him.' },
};
export const who = (k) => DESKS[k].who;

// ------------------------------------------------------------- the launch checklist. `short` marks the five switches that must be flipped whatever happens.
export const GROUPS = ['Power', 'Cabin', 'Tanks and engines', 'Launch'];
export const LIST = [
  { id: 'batt', g: 0, short: 0, name: 'Main battery', where: 'low on your panel', say: 'Main battery first. Wake her up gently.' },
  { id: 'inv', g: 0, name: 'Second power line', where: 'left panel, bottom row', say: 'Second power line. Left panel, bottom row. That feeds the side screens.' },
  { id: 'light', g: 0, name: 'Cabin light', where: 'far end of the same row', say: 'Cabin light, far end of the same row. I like to see what I am sitting on.' },
  { id: 'test', g: 0, name: 'Lamp test', where: 'next to the light', say: 'Lamp test, next to it. If one stays dark, it is the one we will need.' },
  { id: 'fan', g: 0, name: 'Cabin fan', where: 'the knob on the left panel', say: 'The fan. It has a noise. The noise means it is well.' },
  { id: 'press', g: 1, name: 'Hatch seal', where: 'left panel, bottom row', say: 'Hatch seal, left panel. Your ears will tell you before the needle does.' },
  { id: 'air', g: 1, name: 'Suit air', where: 'the box by your left knee', say: 'Suit air, on the box by your left knee. Turn it until the needle breathes with you.' },
  { id: 'voice', g: 1, name: 'Voice check', where: 'right side of your panel', say: 'Voice check, on the right of your main panel. Say good morning to the ground.' },
  { id: 'belt', g: 1, name: 'Harness tight', where: 'look down', say: 'Pull your harness. Tighter. If you can laugh, it is loose.' },
  { id: 'vent', g: 2, name: 'Tank vents closed', where: 'bottom row of your panel', say: 'Close the tank vents. She has been breathing out all night.' },
  { id: 'pump', g: 2, short: 1, name: 'Fuel pumps', where: 'low on your panel', say: 'Pumps. You should hear them in your feet.' },
  { id: 'he', g: 2, name: 'Tank pressure', where: 'beside the voice switch', say: 'Tank pressure, beside the voice switch. Watch the needle, not the switch.' },
  { id: 'steer', g: 2, name: 'Engine steering', where: 'bottom row of your panel', say: 'Engine steering. She wags her tail. It is allowed once.' },
  { id: 'lever', g: 2, name: 'Engine levers full', where: 'between the seats', say: 'The three black levers, all the way forward.' },
  { id: 'guid', g: 3, short: 2, name: 'Guidance to internal', where: 'low on your panel', say: 'Guidance to internal. From now on nobody else is holding her.' },
  { id: 'prog', g: 3, name: 'Climb program', where: 'number keys between the seats', say: 'Load the climb, on the number keys between us. It is always eleven.' },
  { id: 'arms', g: 3, name: 'Swing arms back', where: 'under the red cover', say: 'The red cover. Lift it and send the arms away.' },
  { id: 'arm', g: 3, short: 3, name: 'Arm ascent engines', where: 'low on your panel', say: 'Arm the engines.' },
  { id: 'poll', g: 3, name: 'Go or no go', say: 'Now they ask round the room. When they get to us, you answer.' },
  { id: 'ign', g: 3, short: 4, name: 'Commit to launch', where: 'the red one', say: 'And the red one. That one is yours.' },
];
export const ASK = { who: 'Marguerite', say: 'Short list, long list, or shall I do it?', again: 'Changed your mind? It is allowed.', title: 'How do you want to do this?', options: ['Short list. Five switches', 'Full list. I want to touch everything', 'You do it. I will look out of the window'] };
export const MODE_SAID = { short: ['Five switches. Civilised.', 'Short list, then.'], full: ['The long list. Good. Hardly anybody asks.', 'All of it, then. I will read.'], auto: ['Hands in your lap. Look at the sky, it is a good one.', 'I have her. Sit back.'] };
export const AUTO_SAID = { inv: 'Power, light, fan. All awake.', press: 'Cabin tight. Air on.', vent: 'Vents, pumps, pressure.', guid: 'Guidance is ours. Arms going back.', ign: 'And the red one. Off we go.' };
export const NO_POWER = 'She is asleep. The main battery is first.';
export const LIST_WAITS = 'That works too. The list will wait for you.';
export const LEFT_OPEN = (n) => (n === 1 ? 'You left one line open. I have done it.' : `You left ${n} lines open. I have done them.`);

// ------------------------------------------------------------- go or no go
export const POLL = {
  open: ['ruth', 'All desks, this is Flight. Go or no go for launch.'],
  round: [['tomas', 'Booster is go. They are warm, and pulling at the rope.'], ['ilse', 'Guidance. Go.'], ['priya', 'Weather is go. Rain at nine. I am sorry.'], ['osei', 'Surgeon is go. Has anybody eaten?']],
  ask: ['ruth', 'And Perihelion? Go or no go?'], title: 'Flight is asking: go or no go?', options: ['Perihelion is go', 'Hold, please. I need a moment'],
  silent: ['ruth', 'I hear no objection. I will take that as a go.'], go: ['danny', 'You are go for launch. Good morning, Lark.'],
  hold: [
    [['ruth', 'Hold. Nobody has ever been sorry for a hold.'], ['tomas', 'I will give them some hay.'], ['ruth', 'Whenever you are ready, Perihelion. Same question.']],
    [['ruth', 'Holding. Priya, does the sky mind?'], ['priya', 'It does not. It is only rain later.'], ['ruth', 'Then we have all morning. Well, four minutes. Go?']],
  ],
  holdTitle: 'Holding at your word', holdOptions: ['Ready. We are go'], after: ['ruth', 'Good. The clock is yours again.'], commit: ['danny', 'We see the red switch, Perihelion. That is a go, then.'],
};
export const VOICE_CHECK = [['danny', 'Loud and clear, Perihelion. Good morning. Over.'], ['danny', 'You do not have to say over. I know. Over.']];

// ------------------------------------------------------------- calls during the climb, by what is happening and not by the clock
export const CLIMB = {
  roll: ['ilse', 'Roll is in. You are on my line.'],
  loud: ['tomas', 'All of them pulling, nobody limping. Throttle coming up.'],
  second: ['osei', 'Surgeon. Your heart is at one hundred and thirty. That is joy. I checked.'],
};

// ------------------------------------------------------------- calling them. Per phase: how long the answer takes in the game, what the wait really is, and what there is to ask.
// a: [desk, line] or a list of them; `set` keeps a story flag, `once` hides the question after it was asked in this flight.
const bye = 'Nothing. Just checking you are there';
export const CALLS = {
  launch: { real: 0, wait: 0.9, title: 'Port Meridian is listening', q: [
    { t: 'Who is on the desks this morning?', a: [['danny', 'Tomas on engines, Ilse on guidance, Priya on weather, Dr Mensah on you.'], ['danny', 'Ruth is Flight. I am Danny. It is my fourth day. Over.']], set: 'desk.met' },
    { t: 'What is the weather doing?', a: [['priya', 'Clear over the pad. Wind five knots. Rain at nine. It is not personal.']] },
    { t: 'How are the engines?', a: [['tomas', 'Awake, and pretending not to be. Number three is always first to get up.']] }, { t: bye, a: [['danny', 'We are here. All of us. It is quite crowded.']] }] },
  ascent: { real: 0, wait: 0.5, title: 'Port Meridian is listening', q: [
    { t: 'Is it meant to shake like this?', a: [['tomas', 'Yes. If it stops, call me.']] }, { t: 'Are we still on the line?', a: [['ilse', 'To the width of a pencil.']] }] },
  coast: { real: 0, wait: 1.4, title: 'Port Meridian, from low down', q: [
    { t: 'Did it look good from there?', a: [['danny', 'It went into the cloud and the cloud lit up. Nobody said anything for a bit. Over.']] },
    { t: 'Is the orbit round?', a: [['ilse', 'Two hundred and fifteen kilometres by two hundred and sixteen. I have seen worse circles.']] }, { t: 'How is my heart?', a: [['osei', 'Back at seventy. Eat something before you try to be clever with your hands.']] }] },
  3: { real: 6, wait: 6, title: 'Port Meridian, three seconds away', q: [
    { t: 'How is Earth?', a: [['danny', 'Raining. Priya bought a cake for the office. It says SORRY on it. Over.']] },
    { t: 'Is the ship well?', a: [['tomas', 'Tanks steady, engines asleep. One of them snores. You will hear it on the left.']] },
    { t: 'Dr Mensah, I cannot feel my nose', a: [['osei', 'Everybody\'s face fills up in the first week. It goes. Drink water, and stop looking in the mirror.']] }, { t: bye, a: [['ruth', 'Always. There is a chair, and somebody in it.']] }] },
  97: { real: 1104, wait: 26, title: 'Port Meridian, nine minutes away', q: [
    { t: 'Ilse, what did you do in 1971?', a: [['ilse', 'I drew lines. I was nineteen and I had a steady hand.'], ['ilse', 'Two tracks in one night, one from each side. They ended in the same place.'], ['ilse', 'Nobody ever asked me for the paper.']], set: 'desk.ilse' },
    { t: 'Any news from the ground?', a: [['danny', 'I have passed the microphone test. I do not say it any more. Ov... Sorry.']] },
    { t: 'What can I see out there?', a: [['ilse', 'Two dots. The blue one is us. The orange one is next.']] }, { t: bye, a: [['ruth', 'By the time you hear this we have been here for nine minutes more. We are still here.']] }] },
  201: { real: 1520, wait: 36, title: 'Port Meridian, thirteen minutes away', q: [
    { t: 'Are we on the line for Mars?', a: [['ilse', 'Four kilometres off after two hundred days. I have sent a correction. It is mostly pride.']] },
    { t: 'What is the weather at Concord Field?', a: [['priya', 'Dust in the south, clear at the field. No rain. I hardly know what to say.']] },
    { t: 'Anything we should know?', a: [['ruth', 'From here on it is their field and their voice. Be polite. We were not, the first time.']], set: 'desk.ruth' }, { t: bye, a: [['danny', 'Here. It is night. There are three of us and one biscuit.']] }] },
  402: { real: 8, wait: 7, title: 'Port Meridian, four seconds away', q: [
    { t: 'Is it raining?', a: [['priya', 'No. Clear, and no wind at all. I keep checking. I do not know where to put my hands.']] },
    { t: 'Does anybody remember us?', a: [['danny', 'I have a photograph of you on my desk. It is mostly Marguerite\'s hand.']] },
    { t: 'Dr Mensah, how heavy will I be?', a: [['osei', 'As heavy as before. It will feel like twice that. I will bring an apple.']] }, { t: bye, a: [['ruth', 'We are here. You are nearly here too.']] }] },
};
export const NO_ANSWER = { plasma: ['', 'Only a hiss. No radio gets through fire.'], field: ['Concord Field', 'Concord Field. We see you, Perihelion. Eyes forward, we will do the talking.'], parked: ['Concord Field', 'Concord Field. Earth is thirteen minutes away today, Perihelion. We will pass it on, and hang up for you.'], far: ['', 'Nobody on this frequency now. Port Meridian is behind the planet.'] };
export const KEPT = 'This came in earlier. I kept it for you.';
export const SENT = { short: 'Sent.', long: (min) => (min > 1 ? `Sent. The answer is ${min} minutes away. You need not wait here.` : "The answer is nearly here.") };

// ------------------------------------------------------------- small remarks for things on board
export const SAID = {
  light: { on: 'Better.', off: 'Like a cinema. Keep it if you like.' },
  steer: 'That was all four of them stretching.', arms: 'Listen.', levers: 'Full. She will not move yet. She is only thinking about it.',
  turn: { take: 'W A S D turn the ship. E lets go', earth: ['There she is. Everybody you know, and the kettle shop.', 'That blue dot. Yes, that one. All of it.'], mars: ['There. The orange one. It does not look like much from the front either.', 'Mars, by request.'], sun: 'Mind your eyes. She has no off switch.', back: 'Back on course. Ilse will have noticed.', strange: 'Whoever is steering, I had a cup on that table.' },
};
