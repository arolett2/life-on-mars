# What the SpaceX footage shows, measured

Sources (public domain, NASA, on Wikimedia Commons; watched in the browser, only small frames kept here, never used in the game):
- "Nancy Grace Roman Space Telescope High Speed Footage" and "... Flag Shot" (Falcon Heavy, pad 39A, low sun, 30 August 2026). Plays four times slower than life: the countdown clock in shot moves one second in four. Pictures 10 to 13, 20, 21. Times printed on them are video seconds: lift-off is at about 21, so real seconds after lift-off = (video - 21) / 4.
- "Launch of the Roman Space Telescope (NASA livestream)", same launch, with speed, height and g on screen. Pictures 18, 22.
- "Liftoff in UHD of SpaceX Falcon 9 on CRS-10 Mission" (real speed, wide, from afar). Picture 16.
- "39A SpaceX Deluge Test" (water without fire). Picture 14. "Crew-12 Launch Clips" (night). Picture 15. "IMAP Launch Angle 1" (against the sun). Picture 17. "Falcon Heavy test flight". Picture 19.
Scale: the rocket is 70 m tall. Errors are about 10 to 15 %.

## The climb
- Acceleration at lift-off 6.4 m/s2 by the webcast's speed (53 km/h to 168 km/h in 5 s), 6.8 by tracking the rocket in the film. It starts at full strength and stays level, then drops to about 4.4 when the engines throttle back about ten seconds after lift-off. It does not build up from nothing.
- Height of the engines: 1 s 3 m, 2 s 13 m, 3 s 29 m, 4 s 52 m, 5 s 81 m, 6 s 117 m, 10 s about 300 m, 17 s about 550 to 600 m.
- **Ours was wrong:** half as fast in the first five seconds, and 14.7 m/s2 at 17 s, more than twice any real one. Corrected in `stage.js`.

## The flame
- 80 to 92 m long for a 70 m rocket: **1.2 to 1.3 times the rocket's length**. Ours was under half its length.
- Constant width, as wide as the engine cluster (12 m), sharp straight edges. No taper, no separate stripes below the first few metres.
- Upper two thirds: pure white, clipped, thin orange glow outside. Last third: breaks into torn, billowing pieces that turn pale violet-white and see-through, then thin tan smoke that is gone in two seconds. No thick trail near the ground.
- While the flame still touches the ground its lower end is hidden in glowing cloud.

## The smoke and steam
- There are **two different clouds**. (1) Exhaust smoke thrown sideways: soft broad billows, warm orange-brown, glowing where the flame reaches it, edges slightly blurred. (2) Steam from the water: crisp, dense, small-lobed cauliflower heaps, grey-lilac, that swell up in front and at the trench mouth from about 5 s and take over as the light goes.
- Front of the sideways cloud: 23 m from the flame at 2 s, 36 m at 3 s, 54 m at 4 s, 75 m at 5 s: about 17 to 20 m/s, slowing. At the trench mouth, on the far side, it is already 150 m out at lift-off, because the engines and the water start seconds earlier.
- Top of the cloud: 26 m at 3.5 s, 42 m at 5 s, 52 m at 6.5 s, 64 m at 8 s: it rises at about 8 m/s. It is lower than the tower for the first five seconds.
- So in the first seconds the cloud is **low and wide**, not a tall wall. Lobes turn over slowly: a 10 m lobe takes 2 to 3 s to roll.
- The cloud starts as many small puffs that grow and merge. Its foot stays on the ground and is hidden in ground-hugging mist.

## The light (colours as shown on screen, 0 to 255)
- Cloud beside the flame at 3.5 s: 255,178,130. Lit cloud at 5 s: 247,161,113, its underside 206,116,74. The same cloud at 6.5 s: 201,127,88, at 8 s: 179,135,100, at 10 s: 118,87,63.
- So the glow **dies within about three seconds** once the flame has left: the cloud goes from the brightest thing in the picture to darker than the sky.
- Steam heaps in front: tops 150,99,73, shaded sides 81,63,53. Creases are three times darker than the lit tops. That contrast is what makes them look solid.
- The sky stays at 150 to 163, 123 to 129, 97 to 100 all the time: the camera's exposure is fixed.

## Before and at ignition
- Cold vapour runs down the rocket and blows off sideways, in a steady stream, not as puffs.
- Water: jets arc over the deck and meet in the middle as white spray, about 3 s to full flow.
- First sign of ignition: a glow and a puff out of the trench, far from the rocket. The rocket's own foot lights up after that.
- Pale steam and sparks of ice come off the rocket's sides during the first 100 m.
