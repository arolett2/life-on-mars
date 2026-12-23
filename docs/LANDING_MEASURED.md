# What a landing on Mars looks like, in numbers

What the builders build against and the judge holds the pictures against. Belongs to D5 in `PLAN.md`.

**Marks.** **[M]** measured or reported by a real mission. **[C]** calculated here. **[G]** our guess, or a choice for the game: may be changed, but on purpose. Numbers in brackets like (3) are the sources at the end. No film was watched for this file; where it says what a camera saw, it rests on published descriptions, or it is marked [G].

**Where this file corrects D5 and today's game**
1. Loose dust starts to move far higher than 60 m under a ship this heavy: a faint film from 200 to 300 m [C]. 60 m is where it becomes a clear sheet.
2. Dust in Martian air does **not** drop like on the Moon. Sand is down in seconds, fine dust hangs for minutes and leaves with the wind. It clears from the ship outwards and from the **top** down, not from below upwards (part 2).
3. Entry into CO2 at this speed is fainter than a return to Earth. The orange comes from hot surfaces and sparks, the violet from the gas (part 3).
4. The sun behind the windows stands at 27 degrees and in another direction than at the field you walk out on (17 degrees). One sun for both (part 4).
5. From 10 km down to 100 m the ground is clearly visible. Plain beige windows are wrong at every height above the dust.

## 1. One flight

**The ship.** From `mars_ship.glb`: 22.6 m hull (24.4 m with the beacon), 7.2 m wide, feet 13 m apart, four bells of 1.5 m, flight deck windows about 18.7 m up. From the texts: 41 t of cargo, parachute, legs, two pads. The rest is chosen [G]:
- 80 t at entry, 63.6 t on the ground, 7.7 t of fuel burnt from engine start to touchdown.
- A 22 m heat shield under the engines: a hard middle and a fabric ring blown up around it. NASA's plan for crewed landers has one of 18.8 m, entry at 4.7 km/s and -10.8 degrees, and engines at Mach 1.98 and 3.2 km (1, 2). We enter at 4.5 km/s against the air, at the same angle.
- Before the shield is let go, the gas is let out of the ring and the fabric folds up behind the middle. Otherwise it would brake harder than the ship and come up instead of falling away.
- Three parachutes of 30 m on one point at the nose. **The least realistic part:** the largest flown on Mars is one of 21.5 m (3), and NASA's plan for 20 t of payload uses engines only. It stays because the story has it.
- Four engines, together 1,200 kN at most; the flight needs up to 850.

**How it was calculated.** `python3 tools/landing_flight.py` (`--json 0.5` gives the whole flight every half second for the game). Steps of 0.02 s, gravity falling with height, NASA's simple Mars air model below 50 km and a guess above it, no wind, no turning planet.

Height is that of the feet above the pad. Angle is the path below the horizon. Felt load is in Earth g: standing on Mars is 0.38. Edge = the shield's outer edge in equilibrium with the heating.

| Time | Height | Speed | Path | Felt | Edge | What happens |
|---|---|---|---|---|---|---|
| 0:00 | 125 km | 4,500 m/s | -10.8° | 0 | cold | Edge of the air. 1,031 km to go |
| 1:00 | 78 km | 4,531 | -9.0° | 0.05 | 710 °C | First touch: loose things settle. First dull red |
| 1:16 | 67 km | 4,522 | -8.5° | 0.23 | 910 °C | Orange edge, faint gas glow |
| 1:30 | 58 km | 4,470 | -7.9° | 0.76 | 1,090 °C | Load comes on fast now |
| 1:44 | 50 km | 4,299 | -7.0° | 2.1 | 1,250 °C | |
| 1:51 | 47 km | 4,148 | -6.3° | 2.5 | 1,260 °C | **Hottest** |
| 2:13 | 39 km | 3,517 | -3.7° | **3.2** | 1,180 °C | **Heaviest**; above 3 g for 26 s |
| 2:45 | 36 km | 2,654 | -0.2° | 2.4 | 940 °C | Flies level on its lift for over a minute |
| 4:00 | 36 km | 1,624 | -0.3° | 0.9 | 570 °C | Glow long gone |
| 5:00 | 33 km | 1,223 | -3.7° | 0.6 | | Sinking again |
| 7:00 | 15 km | 614 | -19° | 0.6 | | |
| 7:30.2 | 9.2 km | 475, Mach 2.0 | -25° | 0.6 | | **Parachute fired** |
| 7:32 | 8.9 km | 460 | -25° | **2.3** | | **Jerk**, 1.7 s after firing: from 0.6 to 2.3 g in half a second |
| 7:44.3 | 6.7 km | 317, Mach 1.3 | -31° | 1.1, then 0.8 | | **Shield let go** |
| 8:09.3 | 2,600 m | 219 | -47° | 0.5 | | **Lines cut.** Free fall for 1.2 s, felt load 0 |
| 8:10.5 | 2,400 m | 223 | -48° | 0 to 1.2 | | **Engines**, full in 1 s. Hull leans 33° |
| 8:20 | 1,050 m | 144 | -51° | 1.25 | | 700 m to go. Legs out between 1,500 and 600 m [G] |
| 8:25 | 576 m | 98 | -54° | 1.2 | | 330 m to go |
| 8:30 | 265 m | 53 | -59° | 1.2 | | Starts to come upright |
| 8:35 | 118 m | 16 | -56° | 0.6 | | Over the edge of the field, 32 m to go |
| 8:38.5 | 80 m | 9 | -69° | 0.5 | | |
| 8:41 | 60 m | 6.3 | -76° | 0.46 | | Lean 6° |
| 8:45.5 | 40 m | 3.5 | -83° | 0.41 | | Upright |
| 8:52 | 20 m | 2.3 | -88° | 0.39 | | |
| 8:57 | 10 m | 1.7 | straight down | 0.39 | | |
| 9:05 | 0 | 1.0 | | 0.38 | | **Touchdown, engines off** |

**Held against real ones.** Perseverance: entry about 5.4 km/s, hottest 75 s after entry, parachute after 240 s at 11 km and 420 m/s, shield off 20 s later, engines at 2.1 km and 85 m/s, 0.75 m/s at 20 m (3). Its parachute opened at Mach 1.82 and 518 Pa and pulled with 152 kN; top load 10.7 g (4). Ours is slower at entry, softer because people are aboard, and faster under the parachute because it is 25 times heavier.

**How she hangs in the air** [C]. The base points along the path all the way. So she is nearly lying down during entry, leans about 65° when the parachute opens, 43° when the lines are cut, 33° under the engines, and stands up only below 260 m. **The horizon is therefore steeply tilted in the windows until late and swings level near the end.** Load always presses along the hull, down into the seat. Before the air she may hold any attitude: horizon level for the talk and the questions, then a slow visible turn.
Swing under the lines: 10 to 15° to each side at first, dying down; one swing 15 to 25 s for 60 m of lines [C, roughly], with a quick shudder of 1 to 2 s on top [G].

**The shield afterwards** [C]: 3 m away after 1 s, 17 m after 3 s, 47 m after 5 s, 143 m after 10 s, 450 m after 20 s. (Curiosity's: 16 m after 3 s (5).) It hits the plain at about 240 m/s at 8:21, while the ship is at 940 m, and throws up dust. In a straight line that is 400 m beyond the pad, too near to people: let it steer away and hit 1 to 2 km off to the side [G].

### What is played in true time

| Part | Mission clock | Play | Shown |
|---|---|---|---|
| A | 1:04 to 1:14 | 10 s | First glow, first weight |
| cut | 30 s | | |
| B | 1:44 to 2:00 | 16 s | The full sheath, 2.1 to 2.9 g, sparks |
| cut | 5 min 28 s | | Load eases, sky turns from black to tan |
| C | 7:28 to 7:50 | 22 s | Parachute, jerk, swing, shield falls away |
| cut | 20 s | | |
| D | 8:10 to 9:05 | 55 s | Drop, engines, ground, legs, dust, touchdown. **No cut** |
| | | **103 s** | |
| E | from 9:05 | open | Dust clears, 20 to 60 s. Never held back from unstrapping |

- Each cut is a cut: a change of picture or a short dip, and the clock and height jump openly. Never run height faster than the table.
- To shorten: start D at 8:14. Do not shorten the last 60 m (24 s).
- **Flying her yourself** starts at about 120 m. Down there every number is the player's own; leave up to 60 s before fuel becomes a matter [G].
- Both questions are asked before part A, in orbit, where waiting costs nothing.

## 2. Dust and exhaust

### What was seen
- **Curiosity, looking down.** Ground touched by the exhaust from above 60 m, more than 25 s before landing, at first only a dusting. The view gets much worse near 20 m and is zero shortly after. The strongest digging came with the engines hovering at about 6 m; pits 5 to 10 cm deep (6). A picture from 20 m shows round swirls of dust (7).
- **Perseverance.** Parachute open in 0.7 s, white and orange (8). Shield drops away as a clean disc, with a loose spring visible on it (8). Dust **and small stones** fly while the engines are about 20 m up (9). The exhaust itself is clear: from below you see the engines, not a flame (8).
- **Shield impact.** Curiosity's camera caught it from about 3,000 m up as a small cloud of dust on the plain (5).
- **Moon.** Apollo 11: a transparent moving sheet from about 30 m, thicker the lower they came; some film shows first signs at 36 m. Apollo 12: blind for about the last 12 m. Apollo 15: nothing to see below 15 to 18 m (10, 11). The sheet leaves at only 1 to 3 degrees above the ground (12), so rocks stick out of it. View back 0.8 to 7.5 s after engine stop (13).

### What stays visible, looking down from the ship
| Height | Curiosity with its engines, about 2.4 t | Perihelion, 65 t [C and G] |
|---|---|---|
| 300 to 200 m | clear | A pale film begins to creep outwards on the loose ground. The pad is clear |
| 100 m | clear | Thin streamers, fast, straight out from the pad. Rocks and markings all visible |
| 50 m | first dusting | Continuous sheet outside the pad; larger rocks and lamps stick out, each with a clean tail behind it. Pad swept bare and sharp |
| 20 m | view much worse | Ground outside the pad gone. Pad marks come and go through streaks |
| 5 m | nothing | Only lamps as glows, own light on the dust, now and then a flash of bare pad |

Why higher than Curiosity [C]: the pressure on the ground at a given height goes with the push of the engines. Ours push 30 times harder at 60 m (about 300 kN against an estimated 9), so the same pressure comes at 5 to 6 times the height, about 350 m. The hard pad under the ship makes up for some of it: only the ground beyond 20 m from the middle is loose. Studies agree that a crewed lander on bare soil would dig a deep crater and throw stones up to 1 km (14). **That is why there is a pad. The old apron, unswept since spring, throws more dust and more stones than pad three**; today's game has it the other way round (`S.dust` 1 on the pad, 0.55 on the apron).

### The exhaust in thin air
- Air at the ground: 0.015 kg/m3 and about 700 Pa, less than a hundredth of Earth's. The jet leaves the bells at about 3,500 m/s, swells to two or three times the bell's width at once and stays a slender column [C]. On the Moon it would spread out like an umbrella.
- **What you see of it** [G, from (8) and from methane engines]: almost nothing. Pale blue-violet in the bells and a few metres below, faint shock diamonds, clear air shimmer below. No orange flame, no smoke. The brightest things are the glowing insides of the bells and the lit dust.
- Width of the four jets together where they hit [C, 10° spread]: 39 m from 100 m up, 25 m from 60, 18 m from 40, 11 m from 20, 8 m from 10. Mean pressure there: 0.3, 0.6, 1.0, 2.5, 5 kPa.

### The sheet
- **Speed of the gas along the ground** [C, wall jet]: about 5,200 / distance in m: 260 m/s at 20 m, 100 at 50 m, 50 at 100 m, 26 at 200 m. Fine dust keeps up with it; sand and stones lag behind.
- **Front of the first dust** if it started all at once [C, within a factor of 1.5]: 43 m after half a second, 60 m after 1 s, 120 m after 4 s, 170 m after 8 s, 230 m after 15 s. Really the engines come down slowly, so the ring grows over 20 s; use these speeds for gusts and streaks.
- **Height** [C]: a tenth to a fifth of the distance: 2 to 4 m at 20 m from the ship, 5 to 10 at 50 m, 10 to 20 at 100 m, with a rolling edge at the front that rises to 20 to 40 m [G]. So the flight deck at 18.7 m looks **down on** a bright, racing floor of dust, not into fog, until the last 10 m.
- **Streamers:** 0.3 to 2 m wide, 20 to 80 m long, straight out from the middle, each living half a second, re-forming behind rocks and lamps [G].
- **Stones:** 0.5 to 5 cm, low flat hops, 5 to 30 m/s, tens of them, not hundreds; 1 in 20 bounces [G]. In 38% gravity a hop at 10 m/s and 20° lasts 1.8 s and goes 17 m [C].
- **Colour:** paler and yellower than the ground it came from, like the sky near the horizon. Against the sun it glows, away from it it is flat and tan [G].
- **Ground camera:** dust reaches a camera 100 m off about 3 s after a gust, as a wall 10 to 20 m high at 25 to 50 m/s [C]. The air is so thin that a 50 m/s gust pushes like 5 to 6 m/s on Earth: cloth and cables flutter, nothing is blown over.

### After engine stop
Fall speeds in this air [C]:

| Grain | Speed | From 5 m |
|---|---|---|
| 0.5 mm sand | 9 m/s | about 1 s |
| 0.25 mm | 3 m/s | 2 s |
| 0.1 mm | 0.6 m/s | 8 s |
| 0.05 mm | 0.17 m/s | 30 s |
| 0.02 mm | 0.03 m/s | 2.5 min |
| 0.002 mm, airborne dust | 0.002 m/s | almost an hour |

On the Moon there is no air to hold anything, so all of it falls or flies off at once. On Mars only the coarse part does. What clears the view is the thinning of the cloud and the wind, 3 to 5 m/s ("not much in it"), which takes a 100 m cloud away in 20 to 35 s.

So, for the game [G, built on the numbers above]:
- **0 to 2 s:** the streaks lose their direction and stop; the sand drops; a slow curl back towards the ship.
- **3 to 8 s:** pad lamps from glows to points. Bare, scorched pad under the ship is the first clean spot.
- **8 to 20 s:** the upper part thins, the tops of sheds and masts stand out above a low bank.
- **20 to 45 s:** horizon back. The bank drifts off to the east-north-east (wind from 240°), lit from behind.
- **1 to 3 min:** light haze, softer shadows, a fine film on glass and legs.

## 3. Entry from the seat

**What crews tell, coming back to Earth.** Dragon, Polaris Dawn: purple-pink first, then very bright flickering flames (15). Shuttle: cherry red, light orange, purple, brilliant white, for over twenty minutes, at 1.7 g or less (16). Orion, empty, camera at the window: white, yellow, lavender, magenta as it got hotter, orange near the end (17). Orion came in at about 11 km/s, a ship from orbit at 7.8.

**On Mars nobody has seen it.** What is known:
- The gas is 95 to 96% CO2. In the visible it radiates mostly from CN (violet, 359, 388 and 422 nm) and C2 (blue-green, near 474 and 516 nm) (18). Most of the energy is infrared from CO2, unseen (19). Glow of the gas becomes strong only at much higher speeds than ours.
- Earth's air gives pink and purple from nitrogen. So: **Mars violet to blue-white, Earth pink to magenta** [G, from the lines above].
- Our heating is 9 W/cm2 at the middle, some 15 at the edge. The edge reaches about 1,260 °C, orange-yellow; the middle 620 °C, dull red [C].

**In order, as it should look**
1. **1:00 to 1:15.** Black sky, sun on the frames. A dull red line at the edge of the shield. A thin violet veil that is there only when you look for it.
2. **1:15 to 1:40.** The edge goes orange. The veil becomes streamers past the windows, from below (the shield) towards the nose, violet-white near the edge, thinning to pink-orange behind.
3. **1:40 to 2:10.** Full sheath. Bright core at the lower rim of each window, orange above, torn ends. Flicker of 5 to 15 changes a second, uneven, some 20 to 30% of the brightness [G]. The far limb and the brightest ground still show through between the streamers.
4. **Sparks:** flecks of shield and sealant, yellow-orange, 2 to 10 a second, gone in a tenth to a third of a second, always in the direction of the flow [G]. A brown film stays at the window edges.
5. **2:10 to 3:00.** Shorter, redder, holes in it, then single wisps. Behind the ship a long faint wake closes to a thread, seen only from outside.
6. **By 3:10** nothing glows any more in the windows. The edge of the shield is dark red until about 4:15 [C].

**Light in the cabin** [G]: comes from below the windows and moves; warm orange on ceiling and faces, a violet rim. At its height twice the cabin lamps, never a flat pink wash as today. Sunlight stays the harder light where it gets in. Panels stay readable.

**Radio** [M]: Viking lost it for about a minute, Curiosity for 70 s, Pathfinder for 30 s, the slower Mars rovers on another band not at all (20). Ours: 1:30 to 2:40 [G]. The voice comes back before the parachute.

**Body.** After 214 days without weight, 1 g is heavy and 3 g for 26 s is hard: arms down, cheeks and lids pulled, short breaths. Then 0.6 g for minutes, almost gentle. The jerk; half a second of nothing when the lines are cut; a firm push of 1.2 g; and at the end only 0.38. Shaking: fine and fast during the heat, slow and rolling below Mach 2, a steady hum under the engines [G].

## 4. Light and colour

**The sun at Concord Field** (`src/scenes/mars/light.js`, `mars.js`): height 0.295 rad = **16.9°**, in the west-south-west (bearing 250°, with -z as north). Shadows point to 070° and are **3.3 times** as long as things are high: the ship's 74 m (80 with the mast), a man's 6 m, a 30 cm rock's 1 m. The landing uses its own sun now (`outside.js`: 27°, elsewhere): shadows there are only twice as long and jump when you step out.
- She comes from the west: at 125 km, 1,031 km out, the sun stands at about 33° [C]; from the parachute on, 17°.
- **The ship's own shadow** [C]: sun's disc 0.35° wide, so there is no dark core above about 340 m, only a soft smudge; crisp from 100 m down. It lies 3.3 times the height away to the east-north-east (330 m at 100 m up, 66 m at 20 m) and runs in under the ship at touchdown.

**Air.** Dust in a clear season dims the zenith sun by an optical depth of a few tenths, never less, over 2 in great storms (21). The sky in the game uses 0.41, thinning by a factor of e every 10.5 km: good. Then [C]:

| From | Horizon away | Horizon below level | Contrast of the ground straight down |
|---|---|---|---|
| 125 km | 930 km | 15.3° | 67% |
| 36 km | 495 km | 8.3° | 68% |
| 9.2 km | 250 km | 4.2° | 80% |
| 2.4 km | 128 km | 2.2° | 92% |
| 100 m | 26 km | 0.4° | 100% |

Along the ground, contrast falls to a third in about 26 km with that air. The fog on the surface scene is four times thicker (a third at 6 km). Take one for the last 2 km and let the other come in with height.

**What to see on the way down**
- **125 to 60 km.** Black sky, no stars (exposure is for sunlit ground). Ground ochre to brown with dark sand, craters, streaks behind craters; modest contrast, no blue, no white slab. At the limb a thin tan band some 30 to 40 km high [G], a finer blue-white line of ice haze over it in places: ice haze has been found up to 80 km (21).
- **36 km.** Sky almost black overhead, dark brown lower down, tan at the horizon.
- **10 km.** Sky tan-brown, darker at the zenith. Horizon a soft edge, not a line.
- **2 km and lower.** Butterscotch all round; zenith about a third as bright as the horizon; blue-white glow within about 10° of the sun, and only there.

**Colours to aim for, on screen, 0 to 255** [G, from the values in `light.js`]: horizon away from the sun 215,180,140; zenith 135,110,88; sunlit plain 175,125,85; shadow on the plain 85,62,48, never black, filled by the sky; from orbit sunlit ground 150,110,78, limb 220,195,165.

**Exposure.** Set for the sunlit ground and held, as the launch cameras do. From orbit nothing but the sun and its glints may clip: today's white band is about two stops too bright [G]. Inside, the windows may be one to one and a half stops brighter than the cabin. One slow change (2 to 3 s) when the dust closes in is allowed, no pumping.

Direct sun at 16.9° through this air [C]: about 25% of what arrives above it, some 150 W/m2; the sky gives at least as much. So shadows are clear but soft in tone.

## 5. Sound

**Facts.** Sound on Mars runs at about 240 m/s for low notes and 250 for high ones, on Earth 343. It dies much sooner: where Earth carries a sound 65 m, Mars carries it about 8, and high notes are lost first (22). Perseverance's microphone brought back nothing usable from the descent (9), so nobody has heard a landing.

**Inside** everything comes through the structure and the cabin air:
- Before the air: fans, a pump, breath. 1:00: ticking of metal warming up. 1:20 to 2:40: a deep roar through the frame, more felt than heard, mostly below 200 Hz, rattle of loose things above it [G].
- 2:40 to 7:28: a thin rush, getting lower. Shield, hull and frames tick while cooling.
- Parachute: a dull thump overhead (mortar), 1.7 s, then the jerk with a crack and long creaking. Shield: a row of short bangs below, then less rush.
- Lines cut: a bang, **1.2 s of near silence**, then the engines: a hard start in the floor, a steady roar. Legs: four thuds, not quite together.
- Last 20 m: grit ticking and hissing against legs and hull. Contact: a heavy double thump, engines stop, **silence**, then hissing valves, ticking metal, creaks.

**Outside at the field**
- Delay [C]: 4.2 s for each km. At 2.4 km up the engines are heard 11 to 13 s late, at 300 m 1.4 s.
- The parachute, 12 km out, is not heard at all. Entry neither; at most a very soft double thud, about a minute later [G].
- The engines: a low, dull rumble without hiss or crackle, 20 to 200 Hz, faint before 500 m, strong only in the last 100 m. Nothing above 1 kHz beyond some 50 m [G].
- In the dust wall: soft hiss of grains on the helmet. The loudest thing is your own breath and the radio.
- On the ship's hull, outside: no wind roar. Keep the cabin sound, duller and quieter, as if carried through the hull [G].

## 6. Check list for the judge

Yes or no, from pictures (with clock, height and speed on them). 17 of 20 to pass; 3, 5, 9, 12, 14 and 20 must be yes.

1. From orbit: is the sunlit ground brown to ochre with craters or streaks to be made out, and no white slab?
2. Is the limb a thin band, tan with a finer bluish line, under a black sky without stars?
3. Do height and speed on the display agree with the table in part 1 within 10% in every picture?
4. Does the glow stand violet-white at the lower edge of the windows (shield side), stream towards the nose, and close there to a bright, ragged knot at the upper edge? (Films of real capsules, docs/REENTRY_LOOK.md on branch work-entry; an earlier version of this list put the bright knot on the shield side.)
5. Do two pictures half a second apart show clearly different flames, and never flat, even streaks?
6. Are violet-white near the edge and orange farther up both there, and is bright pink not the main colour?
7. Are there separate sparks, all along the flow?
8. Is the light in the cabin uneven, stronger near the windows, with instruments still readable?
9. From the opening of the parachute down to 100 m: can ground be made out in at least one window in every picture?
10. Is the horizon tilted under the parachute (more than 30°) and level at touchdown?
11. Can the shield be seen as a disc that gets smaller below, and is the parachute white and orange, with lines?
12. Between 2,000 and 100 m, do known things (pads, road, sheds, rocks) get bigger from picture to picture, at the same place as on foot later?
13. Is there no orange flame and no smoke under the engines, only a faint bluish glow and clear air?
14. Is the shadow of the ship there below 100 m, pointing east-north-east, 3.3 times the height away, and does it join the feet at touchdown?
15. At 100 to 50 m: thin streamers straight out from the pad, with rocks still visible between them?
16. At 20 m: is the sheet low (seen from the ground lower than the ship's windows), with rocks or lamps sticking out and the pad itself swept?
17. At 5 m: ground outside the pad gone, lamps only as glows, and still structure in the dust, not one flat colour?
18. Seen from the ground: does a rolling wall of dust, 10 to 20 m high, reach the camera after the ship is already low?
19. After engine stop: lamps sharp by 8 s, tops of buildings before their feet, horizon back by 45 s, light haze still there?
20. First picture outside on foot: same sun, same shadows, same sky, same pad and rocks as in the last picture from the seat?

## Sources

Read on 23 December 2026: the pages marked *page* were opened, the others are known only from what the web search showed of them. Check those before building anything expensive on them.

1. NASA, Human Mars Entry, Descent and Landing Architecture Study, rigid decelerators, 2018. ntrs.nasa.gov/citations/20180006829. Search. 4.7 km/s, -10.8°, engines at Mach 1.98 and 3.2 km (for a rigid shell at 55° to the flow, not for our shape).
2. Polsgrove and others, 2016, ntrs.nasa.gov/citations/20160011571 and related. Search. 18.8 m shield, 20 t payload.
3. JPL, Mars 2020 landing press kit. *Page.* Planned values, not flown ones.
4. Mars 2020 parachute reconstruction, doi 10.2514/1.A35976; atmosphere after the flight, ntrs.nasa.gov/citations/20210024126. Search. Mach 1.82, 518 Pa, 152 kN; 10.7 g.
5. JPL Photojournal PIA15988. *Page.* 16 m after about 3 s. Impact: JPL video "Heat shield, meet Mars". Search.
6. Vizcaino and Mehta, Sky Crane plume and soil, ntrs.nasa.gov/citations/20150002954. *Page (summary).*
7. JPL Photojournal PIA15990. Search. Its "30 s before touchdown" and (6) agree.
8. Spaceflight Now, 22 February 2021, and other press on the Perseverance film. Search.
9. JPL news on the same film, 22 February 2021. *Page.* The text places the crane at "7,000 feet": a slip; press kit: 20 m.
10. Apollo 11 and 12: quotes from the debriefs and NASA papers. Search. Sources differ on where dust began: 30 to 53 m for Apollo 11, up to 90 m for Apollo 12.
11. Apollo 15: Scott's debrief as quoted, 50 to 60 feet. Search.
12. Apollo video photogrammetry, arxiv.org/abs/2104.07669 and NASA 2009 to 2013. Search.
13. Apollo Lunar Surface Journal, Working on the Moon, dust obscuration. *Page.* Apollo 17: rocks easily seen after 7 s, all gone after 60 s.
14. Metzger, arxiv.org/abs/2104.06248. *Page (summary).*
15. Digital Trends on Polaris Dawn. Search.
16. Smithsonian Air and Space, "Ask the astronaut". Search.
17. NASA and press on the Orion film of December 2014. Search.
18. NASA Ames shock tube work, ntrs.nasa.gov/citations/20120016001 and 20180006679. Search. 516 nm from general knowledge.
19. NASA Mars shock layer papers, ntrs.nasa.gov/citations/20140005333 and 20190000898. Search.
20. JPL blackout studies, ipnpr.jpl.nasa.gov 42-150 and 42-233; Blackout analysis of Mars entry missions. Search.
21. Optical depth: Viking, ntrs.nasa.gov/citations/19910017768; Curiosity, arxiv.org/abs/2309.07378. Search.
22. JPL on Perseverance's microphone (Maurice and others, Nature 2022). *Page.*

From general knowledge, not looked up: Mars gravity 3.71 m/s2 and radius 3,389.5 km, the simple air model, heating and wall jet formulas, the sun's width seen from Mars, speeds of the Orion test and of ships from Earth orbit.
