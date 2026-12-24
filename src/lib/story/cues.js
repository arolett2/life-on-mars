// One-line cues for the ship scene: await ctx.story.cue('ignition').
// {cue, who, text, voice, at?} `at` is a suggested second: launch counts from T0, landing from the start of the descent.
// Lines with `choice` resolve to 'pad'|'apron' or 'auto'|'manual' and set the flag named in `flag`.
const M = 'Marguerite', C = 'Port Meridian', F = 'Concord Field';
const m = (cue, at, text) => ({ cue, at, who: M, text, voice: 'marguerite' });
const c = (cue, at, text) => ({ cue, at, who: C, text, voice: 'control' });
const f = (cue, at, text) => ({ cue, at, who: F, text, voice: 'field' });

export const LAUNCH_LINES = [
  m('board', -90, 'Mind the step. Everybody minds it once.'),
  m('strap', -75, 'Left strap, right strap, then the one that pinches.'),
  c('poll', -60, 'Perihelion, Port Meridian. Tower is clear. How do you read?'),
  m('checks', -52, 'Cabin is tight. Tanks are cold. Kettle is stowed.'),
  c('go', -40, 'You are go for launch. Good morning, Lark.'),
  m('arms', -28, 'Arms are back. That clang is normal. The second clang is also normal.'),
  m('t10', -10, 'Ten. She always shivers at nine.'),
  m('ignition', -3, 'There she goes. Lean back, let her carry you.'),
  c('liftoff', 1, 'Liftoff, Perihelion. Mind the tower on your way up.'),
  m('maxq', 48, 'This is the rough bit. She has done it fifty-one times.'),
  m('staging', 104, 'Now a kick. Wait for it.'),
  c('handover', 150, 'Perihelion, you are over our horizon. See you next year.'),
  m('cutoff', 180, 'Engine off. Listen. You only get that quiet once a trip.'),
  m('float', 190, 'You can unstrap. Hold on to something before you decide where to go.'),
];

export const LANDING_LINES = [
  m('approach', 0, "Belt on. Mars doesn't care that you have been here before."),
  { cue: 'choose_site', at: 6, who: F, voice: 'field', flag: 'landing.site', text: 'Perihelion, Concord Field. Pad three is yours. The old apron is free too, if you want the view.',
    choice: [{ value: 'pad', text: 'Pad three, please.', reply: 'Pad three. The lights are on for you.' }, { value: 'apron', text: 'The old apron.', reply: 'Old apron. Nobody has swept it since spring.' }] },
  { cue: 'choose_mode', at: 16, who: M, voice: 'marguerite', flag: 'landing.mode', text: 'Do you want her, or shall the computer have her?',
    choice: [{ value: 'auto', text: 'Let the computer do it.', reply: 'Sensible. It will never tell the story, though.' }, { value: 'manual', text: "I'll fly her down.", reply: 'Good. Small movements. She hates being told twice.' }] },
  m('entry', 28, "Here comes the air. What there is of it."),
  m('plasma', 40, 'No radio now for a bit. Nice, really.'),
  m('chute', 62, 'Chute. That hurt, so it worked.'),
  f('field_visual', 74, 'We have your light, Perihelion. Wind is two-four-zero, not much in it.'),
  m('burn', 82, 'Legs down. Four greens. The third one lies, but it means well.'),
  m('dust', 90, 'Dust. Trust the numbers.'),
  m('touchdown_auto', 98, "Down. The computer says you're welcome."),
  m('touchdown_manual', 98, "Down. I've had worse from people with medals."),
  f('welcome', 104, 'Contact, engine stop. Welcome to Concord Field. Whose clock are you on?'),
];

export const HOME_LINES = [
  m('home_strap', -10, 'Same straps. Same one pinches.'),
  m('home_strap_2', -10, 'Changed your mind back? Good. So did I, twice.'),
  m('home_liftoff', 2, 'Up we go. She likes this part. Less to lift.'),
  f('home_farewell', 30, 'Perihelion, Concord Field. Your new heat shield is on, folded and locked. Both desks say goodbye.'),
  m('home_cutoff', 60, 'And quiet. Come and find me when you want tea.'),
  m('home_earth', 0, 'Look at that. All that water, just lying about in the dark.'),
  m('home_back', 6, 'Seats going back. You will want to be lying down for this.'),
  m('home_entry', 14, 'Elbows in. This is the warm way home.'),
  m('home_coast', 24, 'Out again. Listen to that. Nothing.'),
  m('home_second', 30, 'Second helping. Smaller.'),
  c('home_contact', 40, 'Perihelion, Port Meridian. We have you. A clear morning, and no wind.'),
  c('home_visual', 46, 'Pad seven is yours, Perihelion. The lamps are on.'),
  m('home_legs', 50, 'Four legs, four greens. The third one is still lying.'),
  m('home_sea', 55, 'Mind the sea. We have had none for four hundred days.'),
  m('home_touch', 60, 'Down. Fifty-three. Go on, breathe it.'),
  c('home_welcome', 68, 'Good morning, Perihelion. There is no hurry. Somebody has put the kettle on.'),
];
