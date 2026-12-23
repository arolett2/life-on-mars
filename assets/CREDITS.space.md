# Space and sky: third-party sources (built by tools/space/make_assets.py)

| File | Source | Licence |
|---|---|---|
| earth_day.webp | NASA Earth Observatory, Blue Marble Next Generation, July (Reto Stöckli), from npm `astraeus` 0.15.1 `src/assets/textures/earth-bmng-july-4k.jpg` | NASA, public domain |
| earth_night.webp, earth_clouds.webp, earth_relief.webp | Solar System Scope (solarsystemscope.com/textures) as merged for the three.js examples: github.com/mrdoob/three.js r180 `examples/textures/planets/earth_night_4096.jpg`, `earth_bump_roughness_clouds_4096.jpg`; channels split, resized, recompressed | CC BY 4.0 |
| mars.webp | Solar System Scope Mars map, from npm `astraeus` 0.15.1 `mars-2k.jpg`; recompressed | CC BY 4.0 |
| moon.webp | NASA Scientific Visualization Studio, CGI Moon Kit (LRO), from npm `astraeus` 0.15.1 `moon-lroc-2k.jpg` | NASA, public domain |
| phobos.webp, deimos.webp | github.com/nasa/NASA-3D-Resources `Images and Textures/Mars - Phobos`, `Mars - Deimos` | NASA, public domain |
| stars.bin | Yale Bright Star Catalogue, 5th rev. ed. (Hoffleit and Warren 1991), NASA HEASARC bsc5p, via npm `@johnmorrisdotca/hoshi-stars` 1.4.0 (MIT) | catalogue documented as public domain; package notes that no formal licence text exists |
| noise.png, noise3.bin, puff.webp, milkyway.webp | made by our own script | ours |
| mars_relief.webp | our own sculpture (tools/space/make_mars_relief.py): named volcanoes, canyons and basins at their real positions, the rest a random crater field. Not measured elevation data | ours |
| land_c.webp, land_d.webp, land_h.webp, land_trees.webp, land.json | Port Meridian from the air, made by our own script (tools/space/earthland.py) | ours |

Credits line for the game: "Earth, Mars and cloud maps based on textures by Solar System Scope (CC BY 4.0), modified. Imagery: NASA. Stars: Yale Bright Star Catalogue."
Considered and not used: HYG (CC BY-SA), the Milky Way picture in `astraeus-data` (its README says both CC BY-SA 4.0 and CC BY 4.0), three.js 2048 Earth maps (origin unclear).
