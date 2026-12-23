// How far one can go. There is no wall on the plain: the air in the suit and the charge in the rover have to last for the way back as well. The suit says so from about seven hundred
// metres on, three times, and then every step outward is a little shorter, until there are none left. Inward one walks and drives as ever. Four hundred metres of plain lie between the first word and the last step.
import * as THREE from 'three';
const SAY = [
  [690, 'Two thirds of your air left. The way back is as long as the way out.', 'Charge is fine for a while yet. The way back is as long as the way out.'],
  [860, 'Half your air. This is where walkers turn round. You can go on a little.', 'Half the charge is for the way home. You can go on a little.'],
  [1040, 'This air is for the way back now. The suit slows you down from here.', 'This charge is for the way back now. She slows down from here, whatever you do with your foot.'],
  [1215, 'As far as one bottle of air goes. It is a good place to have been.', 'As far as one charge goes. It is a good place to have been.']];
export const SLOW = 1040, END = 1240;
/** How much of an outward step is left at this distance from the middle of the plain: 1 to 0. */
export const reach = (r) => Math.sqrt(THREE.MathUtils.clamp((END - r) / (END - SLOW), 0, 1));

export function createEdge(ctx) {
  const { player, ui } = ctx, was = new THREE.Vector3(NaN, 0, 0); let said = 0, far = 0, quiet = 0;
  const E = { air: 1, far: 0, // air: 1 full, 0.33 what the way back needs; for the helmet display
    update(dt) {
      const p = player.pos, r = Math.hypot(p.x, p.z), afoot = player.mode === 'walk' && !player.controller; quiet -= dt;
      if (afoot && was.x === was.x) { const ox = p.x / (r || 1), oz = p.z / (r || 1), out = (p.x - was.x) * ox + (p.z - was.z) * oz; if (out > 0 && out < 2 && r > SLOW) { const cut = out * (1 - reach(r)); p.x -= ox * cut; p.z -= oz * cut; } }
      if (afoot) was.copy(p); else was.x = NaN;
      far = Math.max(far, r); E.far = r; E.air = Math.min(1, 1.1 - 0.77 * Math.min(1, r / END)); let k = 0; while (k < SAY.length && r > SAY[k][0]) k++;
      if (k > said && quiet <= 0) { said = k; quiet = 4; ui.hint(SAY[k - 1][player.controller ? 2 : 1], 9); ctx.audio.play?.('count_beep', { vol: 0.2 }); } else if (r < 520 && said) { if (said > 1) ctx.story?.cue?.({ who: 'Concord Field', voice: 'field', text: said > 2 ? 'There you are. We had you as a dot, and then as half a dot. Anything out there?' : 'We have you coming back in. Good. The kettle here is on a schedule.' }); said = 0; }
    } };
  return E;
}
