// The list of everything story.talk() understands, chapter cards, and the one-line objectives.
import * as P from './people.js'; import * as L from './places.js'; import * as T from './town.js'; import { ashore } from './ashore.js'; import { matters } from './matters.js';
export const NODES = {
  ashore, teo: P.teo, marguerite: P.marguerite, pavlenko: P.pavlenko, anton: P.anton, lida: P.lida, whitlock: P.whitlock, vera: P.vera, crew: P.crew, citizen: P.citizen, passenger: P.passenger, padcrew: P.padcrew, liftman: P.liftman, stranger: P.stranger, nadya: T.nadya, hand: T.hand, sweeper: T.sweeper,
  case: L.theCase, tape_deck: L.tape_deck, pa_console: L.pa_console, landing_site: L.landing_site, radio_ship: L.radio, radio_mars: L.radio, epilogue: P.epilogue,
};
export const ALIASES = { suited: 'citizen', extra: 'citizen', package: 'case', deck: 'tape_deck', tape: 'tape_deck', pa: 'pa_console', plaque: 'landing_site', radio: 'radio_mars', radio_city: 'radio_mars' };
export const CHAPTERS = {
  port: ['Port Meridian', 'Earth. Wednesday, before six'],
  transit: ['MV Perihelion', 'Two hundred and three days'],
  concord: ['Concord Field', 'Mars. Two flags, one runway'],
  rassvet: ['Новый Рассвет', 'Novy Rassvet, the city in the tunnel'],
  home: ['MV Perihelion', 'The other way'],
  return: ['Port Meridian', 'Before sunrise'],
};
export function objectiveFor(f, place) {
  const gone = f.decision && f.decision !== 'keep';
  if (f['end.done'] && f.returned) return place === 'earth' ? 'Home. Or the 06:10, if you would rather. Teo has the list.' : '';
  if (place === 'earth') return f.returned ? 'Teo is at his desk. He likes to count people in.' : !f['case.have'] && !gone && !f['case.locker'] ? 'Teo Brandt, at the desk, has something for you to sign.' : 'Perihelion is waiting on the pad.';
  if (place === 'ship') return f['ship.phase'] === 'landed' ? 'Mars is outside. Your seat is the way home' : f['ship.phase'] === 'home' ? 'Earth, eventually.' : 'Mars, eventually. Marguerite has the kettle on.';
  const m = matters(f, place); if (m.length) return m[0].text; // Mars and the city: story/matters.js
  return '';
}
