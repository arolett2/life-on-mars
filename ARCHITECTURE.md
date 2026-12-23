# Life on Mars: how it is built

First-person photoreal exploration game, desktop browser, WebGL2, three.js r180, plain ES modules, no bundler.
Target machine: Apple-silicon Mac, Chrome, 60 fps at ~1440p. Realism is THE bar: "AAA". Nothing may look like
flat-coloured boxes, untextured primitives or an empty plane. A small space finished beautifully beats a large bare one.

## Story bible (original names only; For All Mankind is tone reference, never content)
- 2026. The space race never ended. USSR and US both live on Mars. Rivals share one Martian spaceport.
- YOU: a pilot on the regular Earth-Mars route for the **Meridian Line** (joint treaty carrier). Callsign "Lark". Never gendered, never named otherwise.
- Ship: **MV Perihelion**, 30 years in service, worn, loved. Earth spaceport: **Port Meridian** (tropical coast, dawn). Mars spaceport: **Concord Field**.
- Soviet city: **Novy Rassvet / НОВЫЙ РАССВЕТ** ("New Dawn"), monumental concrete in a lava tube. American city: **Halcyon** (domes; only on the horizon, on signs, radio).
- The sealed package: a steel dispatch case with two seals, red and blue. Inside: the original 1971 cabin tape of the first landings. Two landers, one Soviet and one American, came down four minutes apart; the crews walked out together and agreed nobody would be first. Both governments buried it.
- Who wants it: **Vera Antonova Sokolova**, city archivist, Novy Rassvet. **Daniel Whitlock**, US consul to Novy Rassvet, found in the bar. Third way: play it on the city PA for everyone. Or carry it home. Exploring is never gated.
- Others: **Marguerite Oyelaran** (chief steward / flight engineer on Perihelion), **Port officer Teo Brandt** (Earth, hands you the case), **Anton Gorev** (rover mechanic, workshop), **Lida** (bartender), **Sergeant Pavlenko** (airlock).
- Original insignia only. No real agency logos, no real people. No hammer-and-sickle needed: use a rising-sun-over-crater emblem for Novy Rassvet; a meridian arc and star for the Line.

## Units & axes
Metres. Three: Y up, -Z forward. Blender: Z up, +Y forward (glTF export converts). Eye height 1.68. Doors 1.0-1.2 x 2.1. 1 light unit = physically plausible; exposure lives in `look`.

## Layout
    src/core/*            LEAD   engine (render+post), player, input, interact, ui, set loader, main
    src/lib/materials.js  MATERIALS   assets/tex/*
    src/lib/people.js     PEOPLE      assets/people/*
    src/lib/audio.js      AUDIO       assets/audio/*
    src/lib/space.js      SPACE       assets/space/*   skies, planets, stars, plumes, plasma, dust fx
    src/scenes/earth.js   EARTH       tools/bl/earth*.py  assets/sets/earth*
    src/scenes/ship.js    SHIP        tools/bl/ship*.py   assets/sets/ship*
    src/scenes/mars.js    MARS        tools/bl/mars*.py   assets/sets/mars*
    src/scenes/city.js    CITY        tools/bl/city*.py   assets/sets/city*
    src/scenes/interiors.js INTERIORS tools/bl/int*.py    assets/sets/int*
    src/lib/story.js      STORY       dialogue, objectives, flags, endings

## Material slots  (assets/tex/slots.json is shared by Blender bake and the game)
Blender/GLB materials are just NAMES; the game swaps in the library material. Syntax `slot`, `slot@RRGGBB` (tint, sRGB), `slot@RRGGBB~k=v,k=v` (options: rough, metal, scale, dust 0..1, wear 0..1, wet 0..1).
concrete_panel concrete_board concrete_worn concrete_floor terrazzo marble_red marble_white plaster tile_small mosaic
metal_painted metal_brushed metal_dark metal_rust metal_plate aluminium gold_foil brass copper chrome
wood_parquet wood_panel wood_oak linoleum carpet fabric leather rubber plastic plastic_black paper
glass glass_frosted glass_dirty basalt mars_sand mars_rock mars_gravel mars_dust asphalt concrete_apron grass soil brick
thermal_tile thermal_blanket quilt skin_suit emissive@RRGGBB~e=12 (emission strength; also lights the bake) screen
Tileable, UV0 is in METRES (1 UV = 1 m); the library divides by the slot's `tile` size. Tint multiplies albedo.

## Library APIs
materials.js: `export async function initMaterials(engine)`; `getMat(name, opts?) -> THREE.Material` cached per full name; `preload(names[])` async;
  `makeDecal(canvasOrTexture, opts)`; slots are lazy-loaded. Every material must go through `basePatch` from core/shading.js.
people.js: `await spawnPerson(ctx, id, {pos, yaw, anim, seat, suit}) -> {root, play(clip,{fade,loop}), lookAt(vec3|null), talk(bool), walkTo(vec3[]), update(dt), dispose()}`; `PEOPLE` table of ids: vera, whitlock, marguerite, teo, anton, lida, pavlenko, plus extras citizen_01.. , crew_01.., suited_01..
audio.js: `audio.unlock()`, `audio.play(id,{pos,vol,loop,rate}) -> handle{stop(fade),setVolume,setPos,setRate}`, `audio.ambience(id, fade)`, `audio.music(id,fade)`, `audio.footstep(surface, inSuit)`, `audio.setMuffle(0..1)` (suit / thin air), `audio.listener(camera)`, `audio.radio(text,{voice})`, `audio.update(dt)`.
space.js: `createEarthSky, createMarsSky, createStarfield, createPlanet('earth'|'mars'|...), createPlume, createPlasma, createDust...` each -> {object3D, update(dt,t,camera), set(params), dispose()}.
story.js: `story.flag(k), story.set(k,v), story.on(evt,fn), story.emit(evt,data), story.objective(text), story.talk(personId, node)`.

## Scene module
    export default { id:'mars', async load(ctx, progress){ ...; return instance } }
    instance = { scene, look, gravity, views:{name:{pos:[x,y,z],yaw,pitch,fov?}}, spawns:{name:{pos,yaw}},
                 enter(from), update(dt,t), exit(), dispose(), sun? }
ctx = { engine, player, input, interact, ui, audio, story, mats, people, goto(sceneId,{spawn}), quality, THREE, assetURL }
See src/core/*.js headers for exact signatures. `views` are the cameras used for checking pictures: at least 6 honest ones per scene.

## Static environments: Blender -> Cycles lightmaps -> GLB
`tools/bl/kit.py` has the helpers (bevelled boxes, metre UVs, slots, lightmap UV+bake+denoise, export, collision, markers). Run the scripts with a Python that has the `bpy` module.
Bake with Cycles so that interiors have real bounce light. Bevel every edge a camera can get near. Vary, chip, stain, add conduits, bolts, signage, clutter: evidence of people.
Lightmaps: 1 to 3 atlases of up to 2048 per set. Runtime budget per scene: < 350 draw calls, < 1.8M triangles, < 45 MB download. Instancing for repeats.

## Core API
engine.js  `engine.renderer, engine.camera, engine.look` (live-edit), `engine.setScene(scene, look)`,
  `await engine.captureProbe(scene, {pos:[x,y,z], min:[..], max:[..], size=256}) -> probe` (box-projected reflection probe), `engine.shake(amount)`.
  look = { exposure:1, auto:[minEV,maxEV]|null, bloom:0.12, bloomThreshold:1, ao:1, aoRadius:0.6, contrast:1, saturation:1, tint:[1,1,1], lift:[0,0,0],
           vignette:0.25, grain:0.018, ca:0.0006, visor:0..1 (helmet glass edge + breath fog), fov:68, near, far,
           fog:{density,height,base,color:[linear],sun:[linear],g,max}, shafts:{strength,steps,maxDist} (sun volumetrics; needs instance.sun with castShadow) }
shading.js `basePatch, applyProbe(root, probe, intensity), cloneMaterial, G` (shared uniforms, G.uTime)
player.js  first person capsule against BVH colliders. `player.mode='walk'|'float'|'seat'|'none'`, `player.place([x,y,z], yaw, pitch)`, `player.gravity`, `player.inSuit`,
  `player.surface` (footstep id, or a function(pos)->id), `player.setColliders(Object3D[])` (static meshes; visible or not), `player.addDynamic(mesh)`,
  `player.controller = {update(dt,input), onEnter, onExit}` takes over completely (rover), `player.heightAt = (x,z)=>y` optional analytic terrain, `player.pos`, `player.yaw`, `player.pitch`.
  seat mode: look around only, `player.seat = {pos, yaw, limitYaw, limitPitch}`.
interact.js `interact.add(object3D, {label:'Open hatch', range:2.2, hold:0, enabled:()=>bool, onUse(){}}) -> handle{remove()}`; also `interact.zone({min,max}|{pos,r}, {onEnter,onExit})`.
ui.js      `ui.objective(text)`, `ui.subtitle(who, text, seconds)`, `await ui.choice([{text, ...}]) -> index`, `await ui.fade(to 0..1, seconds, color)`, `ui.title(main, sub, seconds)`,
           `ui.document({title, html|canvas})` (readable paper or screen, Esc closes), `ui.hint(text)`, `ui.instrument(el|null)` (small HUD slot, e.g. rover).
input.js   `input.down(code)`, `input.pressed(code)`, `input.mouse{dx,dy}`; WASD move, Shift run, Space jump, C crouch, E use, F lamp, Esc menu.
set.js     `await loadSet(url, ctx) -> {root, markers:{name:{pos,quat,yaw}}, colliders:[], byName:{}, dispose()}`: swaps material names for library materials, applies lightmaps, hides COL_ meshes and returns them as colliders. Mesh names: `COL_*` collision only; `NC_*` visible without collision; `DYN_*` separate movable node (doors), not lightmapped; empties `M_name` markers. Everything else collides as itself.
fx: `ctx.engine.lamp` helmet/hand torch (F).
kit.py (tools/bl): see its header.

## STATUS: src/core, tools/bl/kit.py, tools/shot.mjs all WORK. Study src/scenes/_kittest.js + tools/bl/_kittest.py (baked room, 30 lines, already looks photographic) and _coretest.js (sunlit).
materials.js notes: getMat opts {triplanar:true} for terrain/rock, {local:true} for moving props. metal_plate is diamond tread. Built-in joints: concrete_panel 2x1 m, concrete_board 1.5 m lifts, concrete_floor 2 m. mosaic is abstract, make murals with makeDecal/canvas or real geometry. Extra exports makeStencil, makeGrime.
Look tips: interiors `auto:[-3,3]`; put 1 probe per room (`captureProbe` with the room box) and applyProbe to its meshes AND props; re-create matching PointLights/SpotLights (few, no shadows) for specular glints; keep emissive strengths physically sensible.
Exposure: a sunlit exterior uses sun intensity ~4-8 and sky env ~1; auto-exposure clamps keep dark places dark.

## Route and hand-offs (goto options reach `enter(from, opts)`)
earth(default: pad hall at dawn) -> rocket hatch -> goto('ship',{phase:'launch'}) -> ship plays launch, transit, landing -> goto('mars',{spawn:'landing'})
mars: walk/rover from Concord Field to the city gate -> goto('city',{spawn:'default'}); city airlock -> goto('mars',{spawn:'gate'}); mars ship hatch -> goto('ship',{phase:'home'}) -> ascent, short transit, Earth return -> goto('earth',{spawn:'return'}) -> epilogue.
Talking: scene spawns the person, adds interact 'Talk to X' -> `ctx.story.talk('vera', person)`. Story-owned objects use the same call: talk('case') pick up/inspect, talk('pa_console'), talk('tape_deck'), talk('radio_ship'), talk('radio_mars').
story events scenes may listen to: 'decision' {who:'vera'|'whitlock'|'pa'|'keep'}, 'pa_broadcast', 'chapter'.
Defensive: libs may be missing while others work; ctx.* are stubs then. `people.spawnPerson` may return a stub: guard with optional chaining.

## City plan (Blender XY metres; three z = -y). Lava tube runs along +Y, y -20..150, ~60 wide, ~38 high.
Airlock gate y=0 (player enters facing north). Street y 0..45, x -6..6. Plaza y 45..95, x -22..22, monument at (0,70).
INTERIORS builds these in world coordinates, floor z=0 unless said; CITY leaves the volumes empty and makes facades with matching openings:
  workshop (Anton): x 6.3..22, y 4..20, h 6, roller door 4.0w x 3.6h centred (6, 12) facing west
  bar "ПРИЧАЛ" (Lida, Whitlock): x -18..-6.3, y 22..34, h 4, door 1.2 x 2.2 at (-6, 28) facing east, window 3 x 1.6 centred (-6, 24.6), sill 0.9
  apartment house: stair + flat, x -34..-22.3, y 54..66, entrance 1.2 x 2.2 at (-22, 60) facing east; flat floor z=6.4, balcony door + window (3.2 x 2.2, centred (-22, 57.5), sill z 6.4) over the plaza
  archive (Vera, tape deck, PA console): x -12..12, y 96..120, h 12, doors 2.4 x 3.4 at (0, 95) facing south
interiors.js exports `async loadInteriors(ctx, scene) -> {colliders, views, update(dt,t), dispose()}`; city.js imports it dynamically, merges colliders, hides far interiors. interiors.js default export is a standalone scene for testing.
