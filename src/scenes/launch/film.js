// The launch seen from outside, near the ground: one continuous event, several cameras. Used by the ship scene (which hands over the picture for a while) and by the test scene _launch.
import * as THREE from 'three';
import { buildStage, motion } from './stage.js';
import { SHOT, SHOTS, START, END, shotAt } from './cut.js';
import { createFx } from './fx.js';
const STEP = 1 / 30;

export async function createFilm(ctx, progress) {
  const { engine } = ctx, kept = engine.look, st = await buildStage(ctx, progress), fx = await createFx(st); engine.look = kept;
  const look = { exposure: 1, auto: null, tint: [0.91, 1, 1.16], bloom: 0.07, ao: 0, contrast: 1.1, saturation: 1.0, vignette: 0.22, grain: 0.014, near: 0.5, far: 12000, fov: 40, fog: { ...st.fog }, shafts: null, ...(fx.look || {}) };
  let T = START, clock = 100, shot = null;
  const camera = () => { const s = film.pick?.(T) || shotAt(T), c = engine.camera; if (s.id !== shot?.id) { shot = s; if (s.shadow) st.frameSun(...s.shadow); else st.frameSun(0, 60, -190, 150); fx.cut?.(s); film.onCut?.(s); } engine.look.fov = s.at(T, st.m, c, clock, st); engine.look.exposure = typeof s.exposure === 'function' ? s.exposure(T) : s.exposure; c.updateMatrixWorld(true); };
  const film = { scene: st.scene, look, sun: st.sun, stage: st, fx, SHOTS, START, END, onCut: null, pick: null, get T() { return T; }, get shot() { return shot; },
    reset(at = START) { T = at; clock = 100 + (at - START); shot = null; fx.reset?.(); st.update(0, clock, T, engine.camera); camera(); fx.update(0, clock, T, engine.camera, st.m); },
    // plays the event forward; the effects always see the same steps, so a moment looks the same however it is reached. hold: the count is stopped, but the sea and the vapour are not
    step(dt, hold = false) { if (!hold) T += dt; clock += dt; st.update(dt, clock, T, engine.camera); camera(); fx.update(hold ? 0 : dt, clock, T, engine.camera, st.m); },
    seek(to) { if (fx.seek) { T = to; clock = 100 + (to - START); shot = null; st.update(0, clock, T, engine.camera); camera(); fx.seek(T, clock, engine.camera, st.m); return; } film.reset(); while (T < to - 1e-4) film.step(Math.min(STEP, to - T)); },
    // builds every shader and uploads every texture behind the loading screen: the first cut must not stall
    async warm() { engine.setScene(st.scene, look, st.sun); film.reset(); await engine.warm(); for (const s of [...SHOTS, { ...SHOT.tail, from: 2, to: 3 }]) { T = (s.from + s.to) / 2; shot = null; film.pick = () => s; st.update(0, clock, T, engine.camera); camera(); fx.warm?.(T, engine.camera, st.m); engine.render(1 / 60, clock); await new Promise((r) => setTimeout(r, 0)); } film.pick = null; film.reset(); },
    dispose() { fx.dispose?.(); st.dispose(); engine.dropSurfaces(); } };
  void motion; return film;
}
