// SKY, SPACE AND EFFECTS. Everything outputs linear HDR; the engine tone-maps.
//
// Every factory is synchronous and returns
//   { object3D, ready: Promise, update(dt, t, camera), set(params), dispose() }
// Add object3D to the scene, call update every frame, await `ready` (or `await preloadSpace()`) before captureProbe.
// Vectors may be THREE.Vector3 or [x,y,z]. sunDir points TOWARDS the sun, world space, Y up.
// "unlit" effects need the sun colour and ambient passed in: take them from the sky (sky.sunColor, sky.ambient).
//
// await preloadSpace(names?)            names: 'sky','stars','earth','mars','moon','phobos','fx' (default: sky, stars, fx)
//
// SKIES  (infinite domes drawn behind everything; do not set scene.background)
// createEarthSky({ sunDir, altitude=0 (km), clouds=0.45 (0..1), cirrus=0.4, haze=1, sea=true, stars=1, cloudMode='bake'|'live', quality=1, seed=0 })
// createMarsSky ({ sunDir, dust=1, cirrus=0.16, stars=1, moons=true, earthStar=true })
//   Earth only: dawn=0.8  for a sun 0..18 degrees up at ground level the sky itself is computed with a lower sun (0 = exactly your sunDir, 0.5 = just risen, 0.8 = the last
//     minute before sunrise, 1 = five minutes before). sunDir, shadows and .light() keep the direction you gave; .sunIntensity is dimmed to match. Climbing raises the sun again.
//     alto (0..1, default from dawn and cirrus) rippled mid-level sheet, lit from below at dawn.   site=[lat, lon] the place under the ship when cloudMode is 'live': real coasts and weather from 30 km up
//   .set({ any of the above })          altitude 0..400: during launch call set({altitude}) every frame, with cloudMode 'live'
//   .sunDir Vector3   .sunColor Color (linear, max component 1)   .sunIntensity (for DirectionalLight, already dimmed by air)
//   .ambient Color (sky irradiance / PI, linear; for unlit effects or HemisphereLight(sky.ambient, ground, 1))
//   .exposure (suggested look.exposure with auto:null)   .tint (suggested look.tint: a camera's partial white balance for low sun)   .fog(density=1) -> object for look.fog
//   .light({shadow}) -> DirectionalLight set up from the above (also .syncLight(light))
//   .envScene() -> THREE.Scene with just this sky    .envMap(engine) -> PMREM texture for scene.environment (cached until set())
//
// createStarfield({ brightness=1, milkyWay=1, rotation: Euler|Quaternion })       real naked-eye sky (Yale BSC), infinite
//
// createPlanet('earth'|'mars'|'moon'|'phobos'|'deimos', { radius=1, sunDir, quality='high'|'low', clouds=1, night=1, atmosphere=1, sunIntensity=6, spin=0 (rad/s) })
//   .set({ sunDir, spin, rotation: [x,y,z], clouds, night, ... })   .face(lat, lon, towards: Vector3) turns that place to a world direction
//   Self-lit by sunDir (needs no scene lights). object3D can be placed and scaled like any mesh. Use look.near/far to suit.
//
// EFFECTS
// createPlume({ type:'launch'|'methalox'|'rcs', scale=1, nozzles=[[x,y,z],...], nozzleRadius, groundY=null, sunDir, sunColor, ambient })
//   points along local -Y (flame goes down); .set({ throttle 0..1, altitude km, groundY, sunColor, ambient })   .light -> value 0..1.2 flicker, .lightColor
//   groundY (local y of the pad below the nozzle) switches on the steam and exhaust cloud
// createPlasma({ axis:[x,y,z] where the flow comes from, fire:0 entry | 1 burnt propellant, radius=7 })   a shell round the cabin, seen through the windows;  .set({ intensity 0..1, axis, fire })   .light 0..1.7 flickers, .lightColor
// createDust({ type:'streamers'|'landing'|'devil'|'motes'|'puffs', count, area:[x,y,z], wind:[x,y,z], sunDir, sunColor, ambient, color, size, opacity, radius, height, heightAt:(x,z)=>y })
//   .set({ intensity 0..1, ... })   .puff(pos, vel=[0,.4,0], strength=1) for feet and wheels (type 'puffs' only shows puffs)
//   streamers and motes follow the camera inside `area`; devil/landing sit at object3D.position
// createSteam({ rate=1, size=0.5, height=2, spread=0.15, velocity=[0,1,0], opacity=0.35, sunDir, sunColor, ambient })
// createLightCone({ length=4, angle=0.4 (half, rad) | radiusTop, radiusBottom, color, intensity=1, noise=0.5, tint })   apex at origin, points along local -Y
// createWater({ shape: [w,d] | THREE.Shape | BufferGeometry (XZ plane), color, depth=0.3, ripple=0.3, envMap, sunDir, sunColor, rain=0 })   .drop(x, z, strength)
// createSea({ sky, size=6000, waveHeight=0.6, color })    ocean to the horizon, reflects `sky`
import { load } from './space/common.js';
import { planetFiles } from './space/planet.js';
export { createEarthSky, createMarsSky } from './space/atmosphere.js';
export { createStarfield } from './space/stars.js';
export { createPlanet } from './space/planet.js';
export { createPlume, createPlasma } from './space/fire.js';
export { createDust, createSteam, createLightCone } from './space/dust.js';
export { createWater, createSea } from './space/water.js';

const SETS = { sky: ['noise3.bin', 'noise.png'], stars: ['stars.bin', 'milkyway.webp'], fx: ['noise.png', 'puff.webp', 'noise3.bin'] };
export function preloadSpace(names = ['sky', 'stars', 'fx']) {
  return Promise.all(names.flatMap((n) => (SETS[n] || planetFiles(n)).map((f) => load(f).ready)));
}
