// The way home, in one piece for the ship scene: the flight and its stage (port.js), what is played (play.js) and the cameras outside (cut.js); the seats that go over on their backs belong to the ship (ship/couch.js).
import { createPort } from './port.js';
import { createPlay } from './play.js';
import { createHomeCut } from './cut.js';
export function createHome(ctx, S, ship, shell, outside) {
  const port = createPort(ctx, S, ship.scene, shell, outside.seat.live), views = createHomeCut(ctx, S, port, ship); let play = null, seats = null; const mars = outside.land;
  const api = { port, views, get on() { return port.on; }, get busy() { return !!play?.busy; }, get stage() { return port.stage; }, get seats() { return seats; }, prepare: (p) => port.prepare(p), prefetch: () => port.prefetch(),
    bind(k) { seats = k.couch; views.bind(k); const take = port.take, release = port.release; port.take = () => { take(); if (port.on) outside.land = port; }; port.release = () => { release(); outside.land = mars; }; play = createPlay({ ...k, port, views, seats }); },
    play: () => play.home(), fly: (dt) => play.fly(dt), stop() { views.stop(); play?.stop(); },
    // how far the pilot leans over to the window, to see the ground come up
    peer: () => clamp((S.m - 1120) / 7, 0, 1) * (1 - clamp((S.m - port.AT.down - 7) / 6, 0, 1)),
    run(dt, t) { port.tick(dt, t); return views.run(dt, t); },
    // stills for tests: the flight at a moment of its clock
    stills(pose) { const at = (m, o = {}) => ({ pos: [-0.62, 1.34, -0.84], yaw: -0.15, pitch: -0.06, ...o, setup: pose(() => { if (!port.stage) return console.warn('open with ?phase=reentry'); port.take(); S.lamps = 0.4; play.pose(m); seats.set(m > AT_FLAT[0] && m < AT_FLAT[1] ? 1 : 0); if (m >= port.AT.down) S.phase = 'down'; }) }); const list = { home_earth: -45, fog: 24, cream: 44, white: 70, gold: 90, coast_lights: 404, blueline: 419, second: 575, dying: 665, lights: 892, shield_away: 1012, g2000: 1088, burn0: 1098, g1000: 1107, g400: 1118, g100: 1129, g40: 1138, g12: 1147, runway: 1156, final: 1170 }; return Object.fromEntries(Object.entries(list).map(([n, m]) => [n, at(m)])); },
    dispose() { api.stop(); views.dispose(); port.dispose(); } };
  return api;
}
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), AT_FLAT = [-6, 975];
