# Life on Mars

<img src="docs/gallery/launch.gif" width="100%" alt="The rocket lifts off beside its red tower, seen from the pad, from under the engines and from across the water">

A first-person browser game: one complete round trip from a spaceport on Earth to a city in a lava tube on Mars, and home again. You are a pilot on the regular line between the two planets. Flip the switches, feel the climb, walk and drive on Mars, find people to talk to, and decide what to do with a sealed case. Nothing blocks you from exploring.

Made with three.js and plain ES modules, without a build step for development. The 3D sets are baked in Blender by the scripts in `tools/bl`.

**This is work in progress.** Expect rough edges.

## The trip in pictures

Everything here is recorded in the game itself, running in a browser. In some of the pictures the on-screen display is hidden.

### Your rocket is waiting

<table>
  <tr>
    <td width="50%" valign="top"><img src="docs/gallery/rocket.gif" width="100%" alt="Looking up at the rocket Meridian beside its red tower at sunrise, white vapour drifting around the upper part"><br><sub>Sunrise at the spaceport. She is fuelled and steaming.</sub></td>
    <td width="50%" valign="top"><img src="docs/gallery/walkout.gif" width="100%" alt="Walking out from under a covered walkway towards the rocket"><br><sub>Walk out to her across the apron.</sub></td>
  </tr>
  <tr>
    <td width="50%" valign="top"><img src="docs/gallery/pad.jpg" width="100%" alt="The whole rocket beside its red tower in orange morning light"><br><sub>Look around first if you like. Nobody hurries you.</sub></td>
    <td width="50%" valign="top"><img src="docs/gallery/hall.jpg" width="100%" alt="The departure hall with the rocket behind a tall glass front"><br><sub>The departure hall, with your ride outside the window.</sub></td>
  </tr>
</table>

### Lift-off, from the view you choose

<table>
  <tr>
    <td width="50%" valign="top"><img src="docs/gallery/rocketcam.gif" width="100%" alt="Looking down the side of the rocket while the pad shrinks and the coastline comes into view"><br><sub>The camera on the hull: pad, tower and coast fall away.</sub></td>
    <td width="50%" valign="top"><img src="docs/gallery/seat.gif" width="100%" alt="The tower drops past the cockpit window and the sea opens up"><br><sub>The same seconds from the pilot's seat.</sub></td>
  </tr>
</table>

### 214 days on the way

<table>
  <tr>
    <td width="50%" valign="top"><img src="docs/gallery/through.gif" width="100%" alt="Floating through the ship from the living cabin to the flight deck"><br><sub>Float through the ship, from the living cabin to the flight deck.</sub></td>
    <td width="50%" valign="top"><img src="docs/gallery/marswindow.gif" width="100%" alt="Drifting up to the round window, with a crescent Mars outside"><br><sub>Day 201. Something is in the window.</sub></td>
  </tr>
  <tr>
    <td width="50%" valign="top"><img src="docs/gallery/cockpit.jpg" width="100%" alt="The flight deck with Earth outside the windows"><br><sub>Earth, on the way out.</sub></td>
    <td width="50%" valign="top"><img src="docs/gallery/orbit.jpg" width="100%" alt="Mars filling the round window"><br><sub>Mars, from orbit.</sub></td>
  </tr>
</table>

### Mars, on foot and by rover

<table>
  <tr>
    <td width="50%" valign="top"><img src="docs/gallery/landing.jpg" width="100%" alt="The ship comes down on four legs through a wall of dust"><br><sub>Bring her down yourself, or let the computer do it.</sub></td>
    <td width="50%" valign="top"><img src="docs/gallery/ship.jpg" width="100%" alt="The ship standing on its pad on Mars, two people beside it"><br><sub>Your ship, the Perihelion, is down. The rest of the day is yours.</sub></td>
  </tr>
  <tr>
    <td width="50%" valign="top"><img src="docs/gallery/rover.gif" width="100%" alt="The rover seen from behind, driving across the red plain towards a flat-topped hill, dust behind the wheels"><br><sub>Take the rover and leave the road. The plain is open for more than a kilometre in every direction.</sub></td>
    <td width="50%" valign="top"><img src="docs/gallery/sunset.jpg" width="100%" alt="A blue sunset over a red plain"><br><sub>Sunsets on Mars are blue.</sub></td>
  </tr>
</table>

### A city in a lava tube, and home again

<table>
  <tr>
    <td width="50%" valign="top"><img src="docs/gallery/gate.jpg" width="100%" alt="The lit gate of the city Novy Rassvet in the evening"><br><sub>The gate of Novy Rassvet, in the evening.</sub></td>
    <td width="50%" valign="top"><img src="docs/gallery/city.jpg" width="100%" alt="A square under the rock with a monument in a shaft of daylight"><br><sub>Behind it, a whole town under the rock.</sub></td>
  </tr>
  <tr>
    <td width="50%" valign="top"><img src="docs/gallery/street.jpg" width="100%" alt="A street in the city with a bookshop, a van and tram rails"><br><sub>A bar, a workshop, a works tram on its rounds, and people with something to say.</sub></td>
    <td width="50%" valign="top"><img src="docs/gallery/home.jpg" width="100%" alt="The ship coming down over a violet sea before sunrise on its engine flame"><br><sub>And then the way home.</sub></td>
  </tr>
</table>

## Play it on your own computer

Serve this folder with any static web server and open the address in a desktop browser with WebGL2, for example:

    python3 -m http.server 8000

then open http://localhost:8000. A fairly recent computer with a real graphics chip is needed. The first load is about 200 MB.

Walk with W A S D, look with the mouse, use things with E. During the launch, the landings and in the rover, V changes the view.

## For the curious

- How it is built: [ARCHITECTURE.md](ARCHITECTURE.md).
- What launch footage was measured, and what it changed: [docs/LAUNCH_MEASURED.md](docs/LAUNCH_MEASURED.md).
- Checks (they need `playwright-core` and its Chromium in a folder `dev` beside this one, or wherever `LOM_DEV` points): `tools/route.mjs` plays a part of the trip, `tools/realkeys.mjs` uses real key presses, `tools/freedom.mjs` tries to get stuck, `tools/motion.mjs` films a stretch and finds flicker and jumps, `tools/mapcheck.mjs` checks the maps.
- Release build: `tools/dist.sh <folder>`.

## Credits

All names, marks, places and people in the story are invented. Third-party assets are CC0, CC BY, MIT-type or public domain; they are listed in `assets/CREDITS.*.md`, borrowed code with its licence in [vendor/LICENSES.md](vendor/LICENSES.md), and all of it in `credits.html`.

Earth, Mars and cloud maps, also in the pictures above, are based on textures by [Solar System Scope](https://www.solarsystemscope.com/textures/) (CC BY 4.0), modified.
