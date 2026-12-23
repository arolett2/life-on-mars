// Mixes built from the files in manifest.js: ambience beds, continuous engines, room reverbs, id aliases.

// audio.ambience(id): layers loop; scatter are random one-shots every [min,max] s at a random bearing, dist metres away. space = reverb set with the bed.
export const BEDS = {
  earth_dawn: { space: 'outdoor', layers: { sea: 0.9, birds: 1, insects: 0.9, wind_earth: 0.7 }, scatter: [{ id: 'lox_burst', every: [25, 60], dist: 50, vol: 0.6 }] },
  earth_hall: { space: 'hall', layers: { cabin_air: 0.75, sea: 0.2 }, scatter: [{ id: 'pa_chime', every: [45, 90], dist: 22, vol: 0.8 }, { id: 'step_terrazzo', every: [1.5, 6], dist: 14, vol: 0.6 }, { id: 'door_metal', every: [30, 70], dist: 26, vol: 0.4 }] },
  earth_rooms: { space: 'corridor', layers: { cabin_air: 0.65 }, scatter: [{ id: 'door_metal', every: [30, 80], dist: 22, vol: 0.25 }, { id: 'relay', every: [12, 40], dist: 5, vol: 0.4 }] }, // corridor and suit room
  earth_tower: { space: 'outdoor', layers: { sea: 0.7, wind_earth: 1.1, birds: 0.3 }, scatter: [{ id: 'hull_creak', every: [10, 25], dist: 9, vol: 0.5 }] },
  ship_cabin: { space: 'cabin', layers: { cabin_air: 1 }, scatter: [{ id: 'relay', every: [6, 20], dist: 2.5, vol: 0.5 }, { id: 'hull_creak', every: [18, 50], dist: 5, vol: 0.5 }] },
  ship_transit: { space: 'cabin', layers: { cabin_air: 0.85 }, scatter: [{ id: 'relay', every: [9, 28], dist: 2.5, vol: 0.45 }, { id: 'hull_creak', every: [15, 40], dist: 6, vol: 0.6 }] },
  mars_outside: { space: 'mars', layers: { wind_mars: 0.62, dust_visor: 0.5 }, scatter: [{ id: 'wind_gust', every: [14, 38], dist: 12, vol: 0.6 }, { id: 'visor_tick', every: [2, 9], vol: 0.8 }] }, // thin: the suit is louder than the planet
  mars_storm: { space: 'mars', layers: { wind_mars: 1.7, dust_visor: 1.6 }, scatter: [{ id: 'wind_gust', every: [4, 11], dist: 12, vol: 1.3 }, { id: 'visor_tick', every: [0.3, 1.6], vol: 1 }] },
  rover_cabin: { space: 'rover', layers: { cabin_air: 0.5, wind_mars: 0.35 }, scatter: [{ id: 'relay', every: [15, 40], dist: 1.5, vol: 0.4 }] },
  airlock: { space: 'corridor', layers: { cabin_air: 0.7 }, scatter: [{ id: 'hull_creak', every: [12, 30], dist: 5, vol: 0.5 }] },
  city_street: { space: 'cavern', layers: { cavern_air: 1, vent: 0.14, cabin_air: 0.16 }, scatter: [{ id: 'tram_far', every: [26, 60], dist: 50, vol: 1.2 }, { id: 'drip', every: [2, 8], dist: 7, vol: 0.9 }, { id: 'step_concrete', every: [1.5, 6], dist: 13, vol: 0.8 }, { id: 'tool_hammer', every: [11, 34], dist: 34, vol: 1 },
    { id: 'tool_ratchet', every: [18, 50], dist: 22, vol: 0.9 }, { id: 'glass', every: [9, 28], dist: 12, vol: 0.7 }, { id: 'door_metal', every: [24, 60], dist: 28, vol: 0.6 }, { id: 'pa_chime', every: [55, 120], dist: 40, vol: 0.7 }] },
  city_plaza: { space: 'cavern', layers: { cavern_air: 1, vent: 0.1 }, scatter: [{ id: 'tram_far', every: [20, 48], dist: 40, vol: 1.2 }, { id: 'tram_bell', every: [34, 80], dist: 38, vol: 0.9 }, { id: 'step_terrazzo', every: [1, 4], dist: 14, vol: 0.8 }, { id: 'drip', every: [6, 16], dist: 10, vol: 0.7 },
    { id: 'door_slide', every: [25, 70], dist: 30, vol: 0.7 }, { id: 'tool_hammer', every: [30, 80], dist: 60, vol: 0.9 }, { id: 'pa_chime', every: [45, 100], dist: 35, vol: 0.8 }] },
  workshop: { space: 'workshop', layers: { cabin_air: 0.6, cavern_air: 0.5, vent: 0.10 }, scatter: [{ id: 'tool_ratchet', every: [9, 24], dist: 6, vol: 0.8 }, { id: 'tool_hammer', every: [12, 34], dist: 7, vol: 0.6 }, { id: 'tool_grinder', every: [35, 80], dist: 12, vol: 0.45 }, { id: 'tool_drop', every: [35, 90], dist: 8, vol: 0.6 }, { id: 'tool_drill', every: [30, 75], dist: 9, vol: 0.5 }] },
  bar: { space: 'bar', layers: { cabin_air: 0.7, fridge: 0.35 }, scatter: [{ id: 'glass', every: [2, 7], dist: 4, vol: 0.7 }, { id: 'step_wood', every: [5, 15], dist: 5, vol: 0.4 }, { id: 'pour', every: [30, 70], dist: 4, vol: 0.6 }] },
  apartment: { space: 'apartment', layers: { cabin_air: 0.28, cavern_air: 0.36 }, scatter: [{ id: 'tram_far', every: [40, 90], dist: 55, vol: 0.5 }, { id: 'hull_creak', every: [40, 90], dist: 6, vol: 0.2 }] },
  archive: { space: 'archive', layers: { archive_hush: 1 }, scatter: [{ id: 'paper', every: [14, 40], dist: 9, vol: 0.5 }, { id: 'step_terrazzo', every: [25, 60], dist: 15, vol: 0.3 }] },
};

// Launch arc. pad: from ignition; flight: from lift-off. Points are [seconds, gain, low-pass Hz]. The roar arrives, peaks as the pad throws it back, thins as the
// air does (the cabin then hears it through the structure only), swells once more through max-q, and is a deep hum by second stage.
export const ARCS = {
  launch_rumble: { pad: [[0, 0.16, 180], [1.2, 0.42, 420], [3.2, 1.05, 1500]], flight: [[0, 0.62, 2200], [2.2, 1.12, 9000], [8, 1.0, 7000], [16, 0.60, 2600], [21, 0.56, 1800], [27, 0.74, 1900], [34, 0.46, 1100], [44, 0.42, 800], [71, 0.62, 420]] },
  launch_crackle: { pad: [[0, 0.5, 6000], [3, 0.8, 9000]], flight: [[0, 0.5, 8000], [2.5, 1.1, 16000], [8, 0.85, 12000], [16, 0.34, 6000], [26, 0.20, 3600], [44, 0.12, 2400]] },
  rattle: { pad: [[0, 0.25, 5000], [3, 1, 9000]], flight: [[0, 1.1, 12000], [6, 1, 9000], [16, 0.5, 7000], [27, 1.0, 9000], [35, 0.4, 6000], [71, 0.28, 5000]] },
};
// footsteps inside the suit, by surface: [boot thud, low-pass of what comes up through the leg, share of open grit]
export const CONDUCT = { sand: [0.70, 700, 0.10], gravel: [0.50, 1700, 0.20], rock: [0.62, 1250, 0.12], concrete: [0.66, 900, 0.08], terrazzo: [0.58, 1300, 0.08], metal: [0.40, 2200, 0.16], wood: [0.55, 900, 0.06], carpet: [0.55, 380, 0.02] };

// audio.engine(id).set({level, rate}): level and rate are 0..1 (rate defaults to level).
// Per layer g = gain, r = playback rate, f = low-pass Hz (optional), all functions of (level, rate).
const c01 = (x) => Math.max(0, Math.min(1, x));
export const ENGINES = {
  rover: { layers: { rover_motor: { g: (l, r) => 0.12 + 0.75 * l + 0.1 * r, r: (l, r) => 0.45 + 1.15 * r, f: (l) => 900 + 6000 * l }, rover_gravel: { g: (l, r) => 1.1 * Math.pow(c01(r), 0.8), r: (l, r) => 0.6 + 0.6 * r } } },
  launch: { layers: { launch_rumble: { g: (l) => Math.pow(l, 0.7), r: (l, r) => 0.85 + 0.2 * r, f: (l) => 250 + 9000 * l * l }, launch_crackle: { g: (l) => 0.9 * Math.pow(c01((l - 0.25) / 0.75), 1.3), r: () => 1 }, rattle: { g: (l) => 0.8 * l * l, r: (l) => 0.9 + 0.2 * l } } },
  buffet: { layers: { maxq_buffet: { g: (l) => l, r: (l, r) => 0.85 + 0.3 * r }, rattle: { g: (l) => 1.1 * l * l, r: (l) => 0.9 + 0.25 * l } } },
  reentry: { layers: { reentry_roar: { g: (l) => Math.pow(l, 0.8), r: (l, r) => 0.8 + 0.35 * r, f: (l) => 200 + 11000 * l * l }, maxq_buffet: { g: (l) => 0.6 * l * l, r: () => 0.8 }, rattle: { g: (l) => 0.7 * l * l, r: () => 1 } } },
  retro: { layers: { retro_burn: { g: (l) => Math.pow(l, 0.7), r: (l, r) => 0.85 + 0.25 * r, f: (l) => 400 + 9000 * l }, launch_rumble: { g: (l) => 0.35 * l, r: () => 1.1 } } },
  wind: { layers: { wind_mars: { g: (l) => 0.15 + 1.6 * l, r: (l, r) => 0.85 + 0.3 * r }, dust_visor: { g: (l) => 1.5 * c01((l - 0.15) / 0.85), r: () => 1 } } },
  dust: { layers: { dust_visor: { g: (l) => 1.6 * l, r: () => 1 } } },
  lift: { layers: { lift_motor: { g: (l) => l, r: (l, r) => 0.55 + 0.5 * r } } },
  vent: { layers: { lox_vent: { g: (l) => l, r: (l, r) => 0.85 + 0.25 * r } } },
  fan: { layers: { fan: { g: (l) => l, r: (l, r) => 0.6 + 0.5 * r } } },
  pump: { layers: { pump: { g: (l) => l, r: (l, r) => 0.7 + 0.5 * r } } },
};

// audio.space(id): t60 seconds at low / mid / high, pre-delay s, room size m (early reflections), send level
export const SPACES = {
  none: null,
  outdoor: { lo: 0.5, mid: 0.35, hi: 0.15, pre: 0.02, size: 14, wet: 0.08, refl: 3 },
  mars: { lo: 0.4, mid: 0.2, hi: 0.05, pre: 0.02, size: 20, wet: 0.04, refl: 2 },
  hall: { lo: 2.6, mid: 2.2, hi: 0.9, pre: 0.022, size: 18, wet: 0.42, refl: 14 },
  corridor: { lo: 0.9, mid: 1.0, hi: 0.5, pre: 0.006, size: 3.2, wet: 0.36, refl: 16 },
  cabin: { lo: 0.25, mid: 0.22, hi: 0.13, pre: 0.002, size: 2.2, wet: 0.3, refl: 10 },
  rover: { lo: 0.16, mid: 0.12, hi: 0.07, pre: 0.001, size: 1.5, wet: 0.24, refl: 8 },
  apartment: { lo: 0.5, mid: 0.4, hi: 0.25, pre: 0.004, size: 4, wet: 0.25, refl: 10 },
  bar: { lo: 0.6, mid: 0.5, hi: 0.3, pre: 0.005, size: 5, wet: 0.27, refl: 12 },
  workshop: { lo: 1.4, mid: 1.25, hi: 0.6, pre: 0.01, size: 9, wet: 0.36, refl: 14 },
  archive: { lo: 2.9, mid: 2.3, hi: 1.0, pre: 0.018, size: 15, wet: 0.42, refl: 12 },
  cavern: { lo: 5.2, mid: 3.6, hi: 1.1, pre: 0.055, size: 38, wet: 0.45, refl: 9 },
  pa_cavern: { lo: 4.2, mid: 3.4, hi: 1.0, pre: 0.09, size: 60, wet: 1, refl: 7 },
};

export const ALIASES = {
  // footstep surfaces
  metal_grate: 'metal', grate: 'metal', steel: 'metal', deck: 'metal', regolith: 'sand', dust: 'sand', dirt: 'sand', stone: 'rock', basalt: 'rock', tile: 'terrazzo', marble: 'terrazzo', parquet: 'wood', rug: 'carpet', linoleum: 'terrazzo', asphalt: 'concrete', grass: 'carpet', rubber: 'carpet',
  // sounds
  rover_bump: 'rover_suspension', ladder: 'step_metal', piano: 'piano_key', alarm: 'alarm_master', button: 'switch', hatch: 'hatch_open', door: 'door_metal_1', door_open: 'door_metal_1', door_close: 'door_metal_2', airlock: 'airlock_cycle', ignition: 'launch_ignition', staging: 'stage_bang', cutoff: 'engine_cutoff', beep: 'count_beep', pickup: 'item_pickup', latch: 'case_latch', tape: 'tape_hiss', creak: 'hull_creak', suspension: 'rover_suspension', wind: 'wind_mars', heart: 'heartbeat', static: 'radio_static', ratchet: 'tool_ratchet', hammer: 'tool_hammer', grinder: 'tool_grinder', drill: 'tool_drill', clink: 'glass', chime: 'pa_chime', tick: 'ui_tick', landing: 'land',
  // beds
  earth: 'earth_dawn', ship: 'ship_cabin', cabin: 'ship_cabin', mars: 'mars_outside', city: 'city_street', cavern: 'city_street', plaza: 'city_plaza', hall: 'earth_hall', transit: 'ship_transit', storm: 'mars_storm', street: 'city_street',
};
