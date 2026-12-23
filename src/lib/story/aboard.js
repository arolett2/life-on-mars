// What Marguerite says while she works, floats about and is asked for things. Conversations about the case stay in people.js; these are the small ones.
export const NAME = 'Marguerite';
export const after = (S) => (S.day === 1 ? 'After you. I know the way.' : ['After you.', 'You first. I have had thirty years of it.', 'Go on, go on.', 'One at a time. She was built for thinner people.', 'Your hatch. I can wait.'][(turnNo++) % 5]);
let turnNo = 0;
// one remark for each job, said once a day when you come and look
export const WORK = {
  stow: ['Everything I tied down this morning, I now untie.'],
  kettle: ['The kettle. It has a screw that only turns if you hum.', 'If it boils, I am a genius. If it does not, it is the voltage.'],
  water: ['Five drops each. Six, and they get ideas.', 'They grow towards the lamp. Everybody here does.'],
  window: ['Do not mind me. I am checking that it is still there.', 'I count the lights. It is a habit, not a job.'],
  filter: ['We have breathed this air ninety-seven days. It wants a new filter, and an apology.'],
  bands: ['Forty minutes a day, or my legs forget what they are for.', 'If you count for me, I stop at whatever number you say.'],
  read: ['The Long Way Round. I have read it nine times. I still think she will turn back.', 'Hush. She has just reached the harbour.'],
  log: ['Writing down that nothing happened. It takes longer than you would think.'],
  suit: ['Your left knee. I have put more thread in it than the factory did.'],
  deck: ['Only looking. She steers herself, but she likes to be watched.'],
  doze: ['I was not asleep. I was checking my eyelids for light.', 'Mm. Who has the ship? Good. Somebody should.'],
  alone: ['I have not gone far. There is nowhere far to go.'],
};
// when you stay too close
export const CLOSE = ['You are breathing on my neck, Lark. It is a small ship, but not that small.', 'If you want to help, ask. If you want to hover, hover over there.', 'I can hear you thinking.'];
// something worth the trip to the window: the call, what she says when you are there, and when you did not come
export const SEE = {
  3: { call: 'Lark. Come and look at this, before the clouds shut it.', there: ['There. Put your thumb over it.', 'Everybody you ever argued with is behind your thumb.'], none: 'It will be there tomorrow. Smaller.', point: 'earth' },
  97: { call: 'Lark, come here a moment. Bring your eyes.', there: ['The blue one is home. The orange one is not, yet.', 'Same distance from both. I always say good night to each of them.'], none: 'Never mind. They are not going anywhere fast.', point: 'mars' },
  201: { call: 'Lark. She has weather this morning. Come and see.', there: ['That pale bit is ice. The dark bit is where we are going.', 'I was twenty-six the first time. I dropped my tea. It is probably still behind that panel.'], none: 'You will have your fill of it soon enough.', point: 'mars' },
  220: { call: 'Lark. One more look, before she shrinks.', there: ['All those lights are one street.', 'I always wave. Nobody has ever waved back. It is a long way down.'], none: 'She will be in the window all week.', point: 'mars' },
  402: { call: 'Come and see. She has the lights on.', there: ['Look at it. All that water, and nobody guarding it.', 'I can smell the rain. I cannot, of course. But I can.'], none: 'Sleep, then. I will look for both of us.', point: 'earth' },
};
// the card: what you can ask of her
export const ASK = { title: 'Marguerite', work: 'What are you doing?', talk: 'Talk', tea: 'Is there tea?', ball: 'Catch?', see: 'Show me something outside', help: 'Can I help?', photo: 'Come into the picture', alone: 'I would like some quiet', back: 'Come back aft, if you like' };
export const YES = { tea: ['Always. Do not move, you will only spill.', 'Two teas. I will find you.'], ball: ['Go on, then. No spin.', 'Loser washes up.'], see: ['Come along.', 'This way. Mind the table.'], photo: ['With this hair? Go on.', 'One. And I choose which side.'], alone: ['Of course. I will be up front. Call if anything beeps.', 'Good idea. I will go and bother the instruments.'], back: ['Did it beep?', 'I was only counting switches.'], helpWater: ['Yes. You do the roots, I do the leaves.'], helpFilter: ['Fetch me the new filter. It is in the net by the ball, wrapped in blue.'], helpNone: ['You could hold this. No, both ends. Thank you, that was all.'] };
export const TEA = { give: ['Lemon. In theory.', 'Careful, it is hot. It is also round.'], took: ['There. Nothing is so bad with something hot in your hand.', 'My mother said tea was only an excuse to stand near somebody.', 'Eleven minutes. Worth nine of them.'], left: 'I will let it float here. It knows you.', sit: ['On the ground I never sit still for a whole cup.', 'Josie took hers with salt. On purpose.'] };
export const BALL = { ready: 'Ready. Gently.', got: ['Got it.', 'Ha.', 'Mine.', 'Better.', 'You have done this before.'], miss: 'I will get it. Stay there.', end: (n) => (n > 5 ? `${n}. That is the ship record. I say that every trip.` : n > 1 ? `${n}. We will say it was the light.` : 'Another time, then.') };
export const PHOTO = { ready: 'Is my chin all right? Now.', after: 'Pin it up. Next to the ones with better hair.' };
export const FILTER = { here: ['That is the one. Hand it over.'], done: ['Listen. Hear that? No, neither do I. That is what it should sound like.', 'Thank you. That is ninety-seven more days, or one very large sneeze.'], wait: 'By the ball, in the net. Take your time, we have some air left.' };
export const WATERED = 'Good hands. They will remember you.';
export const LEFT = ['Later, then.', 'Go on. It will keep.', 'I was nearly finished anyway.'];
export const SLEEPY = 'Good night, Lark. I will listen to the fans for you.';
export const COAST = { free: 'There. Feel your hands? They have forgotten what they weigh.', pencil: 'And there goes my pencil. Every time.' };
