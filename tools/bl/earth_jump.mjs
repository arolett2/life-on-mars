// Proof that the hall window cannot be jumped through: W held, Space tapped, from every place the sill bench can be reached. Exit code 1 if anyone gets past the glass (z -22.06).
import { open } from '../browser.mjs';
const B = await open({ w: 480, h: 270, query: 'scene=earth&quality=low' }); if (B.fail) { await B.close(); process.exit(1); }
const out = await B.p.evaluate(async () => { const g = __g, P = g.player, out = []; await g.steps(1, .05);
  for (const x of [-17, -15, -12, -10.4, -7.9, -4, 0, 4, 8, 12, 16]) { P.place([x, 0, -20.2], 0); await g.steps(.3, .05); g.look(0, 0); g.hold('KeyW'); let far = 0, up = 0; for (let k = 0; k < 8; k++) { g.tap('Space'); for (let i = 0; i < 6; i++) { await g.steps(.15, .05); far = Math.min(far, P.pos.z); up = Math.max(up, P.pos.y); } } g.release('KeyW'); out.push([x, +far.toFixed(2), +up.toFixed(2)]); } return out; });
let bad = 0; for (const [x, z, y] of out) { const ok = z > -22; bad += !ok; console.log(`x ${x}: furthest z ${z}, highest foot ${y} ${ok ? 'held' : 'THROUGH THE GLASS'}`); }
console.log(bad ? 'FAIL' : 'PASS'); await B.close(); process.exit(bad ? 1 : 0);
