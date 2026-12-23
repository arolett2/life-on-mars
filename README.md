# Life on Mars

A first-person browser game: one complete round trip from a spaceport on Earth to a city in a lava tube on Mars, and home again. You are a pilot on the regular line between the two planets. Flip the switches, feel the climb, walk and drive on Mars, find people to talk to, and decide what to do with a sealed case. Nothing blocks you from exploring.

Made with three.js and plain ES modules, without a build step for development. The 3D sets are baked in Blender by the scripts in `tools/bl`.

**This is work in progress.** Expect rough edges.

## Play it on your own computer

Serve this folder with any static web server and open the address in a desktop browser with WebGL2, for example:

    python3 -m http.server 8000

then open http://localhost:8000. A fairly recent computer with a real graphics chip is needed. The first load is about 200 MB.

## For the curious

- How it is built: [ARCHITECTURE.md](ARCHITECTURE.md).
- What launch footage was measured, and what it changed: [docs/LAUNCH_MEASURED.md](docs/LAUNCH_MEASURED.md).
- Checks (they need `playwright-core` and its Chromium in a folder `dev` beside this one, or wherever `LOM_DEV` points): `tools/route.mjs` plays a part of the trip, `tools/realkeys.mjs` uses real key presses, `tools/freedom.mjs` tries to get stuck, `tools/motion.mjs` films a stretch and finds flicker and jumps, `tools/mapcheck.mjs` checks the maps.
- Release build: `tools/dist.sh <folder>`.

## Credits

All names, marks, places and people in the story are invented. Third-party assets are CC0, CC BY, MIT-type or public domain; they are listed in `assets/CREDITS.*.md`, borrowed code with its licence in [vendor/LICENSES.md](vendor/LICENSES.md), and all of it in `credits.html`.
