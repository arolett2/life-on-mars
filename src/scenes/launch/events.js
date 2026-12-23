// What happens on the way up and when, in mission seconds: for the line at the foot of the broadcast. Taken from the flight itself, so the line cannot disagree with the picture.
import { motion } from './stage.js';
const TOWER = 104; // metres: lightning mast of the tower
const clear = (() => { const m = {}; for (let T = 0; T < 20; T += 0.05) if (motion(T, m).h + 6 > TOWER) return T; return 6; })();
export const EVENTS = [{ M: -90, name: 'Count' }, { M: 0, name: 'Lift-off' }, { M: clear, name: 'Clear of the tower' }, { M: 62, name: 'Hardest shaking' }, { M: 150, name: 'Engines off' }, { M: 150.3, name: 'Separation' }, { M: 151.2, name: 'Second stage' }, { M: 510, name: 'Orbit' }];
export function eventAt(M, EVENTS_ = EVENTS) { const EVENTS = EVENTS_; let i = 0; while (i < EVENTS.length - 2 && M >= EVENTS[i + 1].M) i++; const a = EVENTS[i], b = EVENTS[i + 1]; return { i: M >= b.M ? i + 1 : i, k: M >= b.M ? 0 : Math.max(0, (M - a.M) / (b.M - a.M)) }; }
const HALF = ['', 'Half a minute', 'One minute', 'One and a half minutes', 'Two minutes', 'Two and a half minutes', 'Three minutes', 'Three and a half minutes', 'Four minutes'];
// the words for a jump of so many seconds in the clock
export const later = (sec) => { const n = Math.round(sec / 30); return sec < 18 ? '' : (HALF[n] || Math.round(sec / 60) + ' minutes') + ' later'; };
