// Test scene for the launch film: ?test&scene=_launch. Every view is a moment of the edit, reached by playing the event from its start.
import { createFilm } from './launch/film.js';
const MOMENTS = { quiet: -4, water: -2.6, light: -2.0, burst: -1.1, lens: -0.3, lift: 0.9, engines: 2.6, past: 4.2, clear: 5.0, column: 7.4, high: 9.9, long1: 10.8, long2: 13.5, long3: 16.8 };
export default { id: '_launch', async load(ctx, progress) {
  const film = await createFilm(ctx, progress), views = {}, cam = ctx.engine.camera; ctx.player.mode = 'none';
  for (const k in MOMENTS) views[k] = { pos: [0, 0, 0], setup: () => film.seek(MOMENTS[k]) };
  // view() resets the field of view afterwards, so every view states the one its camera asked for
  for (const k in views) Object.defineProperty(views[k], 'fov', { get: () => ctx.engine.look.fov });
  void cam; return { scene: film.scene, look: film.look, sun: film.sun, views, film, spawns: {}, update(dt) { if (dt > 0) film.step(dt); }, dispose() { film.dispose(); } };
} };
