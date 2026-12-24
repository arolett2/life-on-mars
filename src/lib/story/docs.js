// Papers and screens. HTML is plain p / h3 / table / small so ui.document styles it.
export const DOCS = {
  letter_flat: { title: 'A letter on the kitchen table', html: `
<p>Halcyon, Sunday</p>
<p>Papa,</p>
<p>The lemon tree has a lemon. One. The whole corridor has been to see it, and a man from Finance asked who it belongs to.</p>
<p>You asked if I eat. I eat. You asked if they are kind. They are loud, and they are kind. You did not ask about Peter, so I'm telling you there is a Peter.</p>
<p>He has asked to meet you. He is practising your name. I told him to bring an orange and to declare it.</p>
<p>It is forty kilometres, Papa. You have a pass. You stamp the passes.</p>
<p>Katya</p>` },

  newspaper: { title: 'Голос тоннеля / The Tunnel Voice', html: `
<p><small>Novy Rassvet. Tuesday 17 November 2026. Two rubles, or one dollar if you must.</small></p>
<h3>Thursday: 55 years since we were first</h3>
<p>The parade starts at the gate at ten and ends at the monument at five past. Citizens are asked to walk slowly.</p>
<h3>Also Thursday, in Halcyon</h3>
<p>Our neighbours will mark the same day, for their own reasons.</p>
<h3>Lift No. 2</h3>
<p>Lift No. 2 is working. The committee thanks everyone who believed in it.</p>
<h3>Correction</h3>
<p>Last week we wrote that the American pump is worse than ours. It is the same pump.</p>
<h3>For sale</h3>
<p>Skis, one pair, never used. Ask on Pump Street.</p>` },

  notice_airlock: { title: 'Вниманию прибывающих / To all arrivals', html: `
<p>1. Brush your boots. Then brush them again.</p>
<p>2. Declare fruit, seeds, soil, radios and animals. A plant is not an animal. This has come up.</p>
<p>3. Wait for the green light. The green light is the one on the left. It is yellow at present.</p>
<p>4. Passes from Halcyon are valid here. Passes from here are valid in Halcyon. Do not ask the sergeant why there are two passes.</p>
<p>5. Helmets off when speaking to the duty officer.</p>
<p><small>By order. Sgt. Pavlenko, Gate 1</small></p>
<p><i>Added in pencil:</i> 2a. Lemons may be discussed.</p>` },

  workshop_note: { title: 'Rover No. 6', html: `
<p>Pulls left. Used to pull right. Leave it.</p>
<p>Left seat American, 40 mm too high. Right seat ours, 40 mm too low. <s>Fix one.</s> <s>Fix the other.</s> Cushion.</p>
<p>The horn works. Nobody can hear it out there. It still works.</p>
<p>Bolts: metric on our half, inches on theirs. Never mix the tins. <b>Kolya, never mix the tins.</b></p>
<p>Clutch cable for the motorcycle: asked Earth in 2019, 2021, 2022, 2024. Ask a pilot.</p>
<p>A. Gorev</p>` },

  archive_card: { title: 'Drawer 19, card 1', html: `
<table><tr><td>Number</td><td>1971 / 1</td></tr>
<tr><td>Date</td><td>19 November 1971</td></tr>
<tr><td>Kind</td><td>Magnetic tape, one reel</td></tr>
<tr><td>Length</td><td>91 minutes</td></tr>
<tr><td>Voices</td><td>4</td></tr>
<tr><td>Subject</td><td></td></tr>
<tr><td>Status</td><td>Withdrawn</td></tr></table>
<p><small>On the back, in blue ink: Dusted 1996. Dusted 1997. Dusted 1998. It goes on to the edge of the card and round the corner.</small></p>` },

  plaque_landing: { title: 'One stone, two plates', html: `
<p><b>Left plate, bronze.</b><br>ЗДЕСЬ 19 НОЯБРЯ 1971 ГОДА<br>Here the crew of the lander RASSVET, N. A. Belov and A. P. Sokolov, became the first people on Mars.</p>
<p><b>Right plate, steel.</b><br>HERE ON NOVEMBER 19, 1971<br>the crew of the lander HALCYON, H. Reece and W. Dunning, took the first step on Mars.</p>
<p>Eight bolts hold the plates to the stone. The four on the left are metric.</p>
<p><small>Please do not step over the rope. Просьба не заходить за канат.</small></p>` },
};

/** Closing papers used by the epilogue. */
export const LETTERS = {
  vera: { title: 'From the City Archive, Novy Rassvet', html: `
<p>Dear Lark,</p>
<p>Item 1971 / 1 has been asked for four hundred and twelve times. The last was a boy from Halcyon, with his teacher. He washed his hands without being told.</p>
<p>I had a rule of one listener at a time. There are two chairs now. People were sitting on the floor.</p>
<p>Your government and mine have each written to ask for its return. I replied that it is on the shelf, and they may come and hear it. We open at ten.</p>
<p>I listen on Fridays after closing. Only the first part. I like to hear him ask about the hatch.</p>
<p>V. A. Sokolova</p>
<p><small>I have put a line through "withdrawn". It took one second.</small></p>` },
  whitlock: { title: 'By consular bag', html: `
<p>Lark,</p>
<p>Founding Day went off without a hitch. Owen put his foot down, everybody cheered, and in spring the budget passed by two votes. You may tell yourself that was you. I do.</p>
<p>They offered me Lisbon. I've asked to stay on here. Somebody should know which drawer.</p>
<p>The label on the reel is in two handwritings. One of them wrote the date and the other one corrected it. I look at that sometimes, after Lida closes.</p>
<p>I haven't played it. She never asks. She leaves a clean glass out and goes to do the chairs.</p>
<p>D. Whitlock</p>` },
  pa: { title: 'On the back of a bar bill', html: `
<p>Golubchik,</p>
<p>You missed Thursday. There were two ladders. The American boy on one, and on the other Dasha from Pump Street, who is eight and has never done as she was told.</p>
<p>They had agreed on three. She went on two. He went with her. I don't think he knew he was going to.</p>
<p>Moscow says the tape is being studied. Washington says the tape is being studied. Here we have stopped arguing about who was first. Now we argue about who hums flat. (Ours.)</p>
<p>Pavlenko was at the parade in Halcyon, with an orange. If anyone asks, you did not hear it from me.</p>
<p>Lida</p>
<p><small>You owe for one beetroot. I am in no hurry.</small></p>` },
  undecided: { title: 'Meridian Line, form 11: goods returned', html: `
<table><tr><td>Locker</td><td>14</td></tr>
<tr><td>Contents</td><td>Not stated</td></tr>
<tr><td>Weight out</td><td>900 g</td></tr>
<tr><td>Weight back</td><td>900 g</td></tr>
<tr><td>To</td><td></td></tr>
<tr><td>Delivered</td><td>No</td></tr>
<tr><td>Reason</td><td></td></tr></table>
<p>Signed: T. Brandt</p>
<p><small>Under "Reason" he has started a word and stopped.</small></p>` },
};

const row = (time, flight, to, gate, status) => ({ time, flight, to, gate, status });
export function boardFor(f) {
  const back = !!f.returned, d = f.decision;
  if (!back) return [row('06:10', 'ML 88', 'Concord Field, Mars', 'Pad 2', f['case.have'] ? 'Boarding' : 'On time'), row('07:45', 'ML 12', 'Meridian Station', 'Pad 1', 'On time'), row('09:20', 'ML 40', 'Mare Transfer, Moon', 'Pad 4', 'Delayed: wind'), row('11:00', 'ML 13', 'Meridian Station', 'Pad 1', 'On time'), row('24 JUN', 'ML 89', 'Concord Field, Mars', 'Pad 2', 'Seats available')];
  return [row('06:02', 'ML 88', 'From Concord Field', 'Pad 7', 'Landed'), row('07:45', 'ML 12', 'Meridian Station', 'Pad 1', 'On time'), row('09:20', 'ML 40', 'Mare Transfer, Moon', 'Pad 4', 'Delayed: wind'),
    d === 'pa' ? row('12:00', 'EXTRA', 'Concord Field, Mars', 'Pad 1', 'Added by request') : row('11:00', 'ML 13', 'Meridian Station', 'Pad 1', 'On time'),
    row('06:10', 'ML 90', 'Concord Field, Mars', 'Pad 2', d === 'pa' ? 'Tomorrow, waiting list' : d === 'vera' ? 'Tomorrow, three seats left' : 'Tomorrow, seats available')];
}
export function newsFor(f) {
  if (!f.returned) return ['Mars marks 55 years this November. Both cities announce they were first', 'Joint Spaceport Committee meets for the 400th time. Agrees on date of next meeting', 'Halcyon budget faces spring vote', 'Novy Rassvet: tomato harvest above plan', 'Port Meridian: clear dawn, light wind, rain later'];
  const tail = ['Joint Spaceport Committee meets for the 401st time', 'Port Meridian: clear morning, no wind, first sun at 06:21'];
  return [...({
    vera: ['Mars archive adds a 1971 recording. Open ten to five', 'Historians on both sides ask for a chair', 'Moscow and Washington each request the original. Archivist sends opening hours'],
    whitlock: ['Halcyon celebrates its 55th Founding Day', 'Halcyon budget passes by two votes', 'Consulate: "There is no tape". Reporter: "What tape?"'],
    pa: ['"One. Two." The recording two planets are humming', 'Moscow: tape under study. Washington: tape under study', 'Halcyon and Novy Rassvet hold one parade, two ladders', 'Mars flights sold out to spring'],
    keep: ['Mars marks 55 years. Both cities say they were first', 'Rumour of a 1971 tape "just a rumour", say both governments, in the same words', 'Halcyon budget vote postponed'],
  }[f.decision] || ['Mars marks 55 years. Both cities say they were first', 'Halcyon budget vote postponed', 'Lost property at Port Meridian: 14 umbrellas, one case']), ...tail];
}
