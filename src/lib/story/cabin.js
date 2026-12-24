// Small things said about small things, in the cabin between Earth and Mars.
export const FOOD = ['Lentil stew', 'Borscht', 'Jollof rice', 'Black coffee', 'Tea with lemon', 'Mango', 'Beef curry', 'Oats and honey', 'Grits', 'Pelmeni', 'Cocoa', 'Miso soup'];
export const ATE = [
  'It tastes of lentils and a little of bag.', 'Red, warm, and gone. Nothing spilled. Nearly nothing.', 'Marguerite looks up. "That was the good one," she says.', 'Hot, black, and through a straw. You get used to one of those.', 'The lemon is a rumour. The tea is real.', 'For four seconds it is summer.',
  'Your nose is blocked and it still gets through.', 'It holds together. So do you, a little better.', 'Marguerite: "Nobody from my town would call that grits." She is not from that town.', 'Eleven of them. The bag says twelve. The bag has always said twelve.', 'It is always evening when you drink cocoa. Even out here.', 'The clouds in it do not know which way is down either.',
];
export const EMPTY = ['Dry waste, please. Not my hair.', 'You eat like Tomas. He would be proud.', 'I am counting the bags. I count everything.'];
export const TOMATO = { pick: (n) => (n === 0 ? 'None left. She will not discuss it.' : `${['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'][n]} left. Marguerite knows exactly how many.`), eat: ['It is warm from the lamp. It tastes like a garden with a door.', 'Sweet, then sharp. There is nothing else like it for fifty million kilometres.', 'You eat it slowly. It takes as long as you like.'], water: 'Thank you. They were about to write to somebody.', again: 'They have had enough. So would you.', grown: 'One of them grew back. That is your water, that is.' };
export const DRINK = ['Cold, and it tries to keep its shape all the way down.', 'You drink a small planet.', 'It wobbles, then it is you.'];
export const CUP = ['It lies flat in the cup and stays there. You had forgotten water did that.', 'It takes its time getting to the bottom of the glass. So do you.', 'Cold, and it goes down on its own.'];
export const HIT = ['Ten points. Sit down.', 'That was my good ear.', 'Again and I throw it back.'];
export const SHADE = { shut: 'Night, on request.', open: 'And morning again.' };
export const PHOTO = { take: 'It will hang with the others.', look: 'Your picture. A little crooked, like the rest.' };
export const LOG = {
  3: { title: 'Ship log, day 3', text: 'Kettle repaired. Cabin at 101 kPa. Crew two, cargo forty-one tonnes, one steel case that is not on the manifest.', add: ['Could still find my house, if the clouds moved.', 'M. sings when she thinks the fan is louder.', 'Nothing hurts. Nothing weighs.'] },
  97: { title: 'Ship log, day 97', text: 'Nothing to report. Reported it anyway. Signal delay to Earth nine minutes each way, so conversations have become letters.', add: ['Half way. It looks exactly like yesterday.', 'Counted the tomatoes. Counted them again.', 'Saw a blue dot. Waved.'] },
  201: { title: 'Ship log, day 201', text: 'Mars at two degrees and growing. Trim burn went well. M. leads the chess by eleven games.', add: ['It is not red. It is the colour of a brick somebody loved.', 'Packed. Unpacked. Packed.', 'M. put her cup down for a whole minute.'] },
  214: { title: 'Ship log, day 214', text: 'Down at Concord Field, pad three. Engines cold, legs level, nothing broken that was not broken before. Hatch open to all who live here.', add: ['Walked on the walls. The floor is where the back was.', 'It is all outside, and it is real.', 'M. says take your time. I am taking it.'] },
  402: { title: 'Ship log, day 402', text: 'Homebound. Signal delay down to four seconds. Port Meridian says the morning will be clear.', add: ['I would like to be rained on. It can wait a day.', 'Everything is heavier on the way back, somehow.', 'Same ship, same kettle. I am not sure about the crew.'] },
};
export const APRON = 'Down at Concord Field, on the old apron, one leg lower than the rest. The hose from pad three does not reach, so two are being sewn together. Nothing broken that was not broken before. Hatch open to all who live here.'; // day 214, for those who chose the view
export const LOG_ASK = { title: 'Add a line to the log?', none: 'Leave it as it is' };
export const TURN = { title: 'Turn the big window to', earth: 'Earth', mars: 'Mars', sun: 'The Sun', back: 'Where it was' };
