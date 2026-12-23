fetch.sh (third-party samples) -> python build.py [ids | music_x] -> node test.mjs
dsp.py tools, oneshots.py, loops.py, music.py builders, spec.py spectrogram sheets. Mix levels live in src/lib/audio/manifest.js, mixes in beds.js.
check_files.py measures the finished files as a browser decodes them (loudness, peaks, starts, ends, loop seams, tones, families, course of the big sounds). It needs no ffmpeg.
Building on this Mac: tools/slot uv run --offline --with numpy --with scipy python tools/audio/build.py <ids>. There is no ffmpeg here, so mp3.py decodes with afconvert and encodes with the LAME inside Blender (no window, no sound device).
What cannot be built here: sounds with recorded layers (everything that calls kit(), and sea, clock, music, piano_key), because the recordings are not in the repository. They can only be cut from the finished files: see EDIT in build.py.
retro_burn.mp3 is older than its builder: the builder no longer squashes it, the file still is. The landing's people build it when they want it (build.py retro_burn).
leveller.py writes src/lib/audio/level.js, the slow volume curves of the music. Run it again after building music.
listen_page.py cuts twelve moments out of the recordings of tools/listen.mjs and puts them on one page for a person to judge.
In manifest.js: skip = silence at the start the engine leaves out, twin = the loop runs as two copies at different speeds.
