// The street as it is used: asphalt laid in two lanes with a seam, wheel tracks polished in it, squares cut out and filled again, damp gutters with dust along the kerb,
// a few sealed cracks; and rails that are bright only where the wheel runs. World metres: the street runs along z from 0 to -45, the rails lie at x = 1.7 -/+ .72.
import * as THREE from 'three';
import { patched } from './earth/surfaces.js';
const ROAD = `
  { vec2 w = vec2(vLwp.x, -vLwp.z), fw = fwidth(w); float px = max(max(fw.x, fw.y), 1e-4), n1 = texture2D(tG, w * .41).r, n2 = texture2D(tG, w * .057 + .3).r, n3 = texture2D(tG, w * vec2(.021, .013) + .7).r, wob = (n2 - .5) * .22;
    alb *= .86 + .30 * n3; alb = mix(alb, vec3(dot(alb, vec3(.33))) * vec3(1.02, 1., .97), .5);
    float tr = 0.; for (int i = 0; i < 2; i++) { float c = i == 0 ? -2.9 : -1.25; tr = max(tr, exp(-pow(abs(w.x - c + wob) / .24, 2.))); } alb *= 1. - .16 * tr; ro = mix(ro, ro * .72, tr * .8); nrm = normalize(mix(nrm, Ng, tr * .45));   // two wheel tracks of the delivery carts
    float p = 0., rim = 1.; vec4 R[5]; R[0] = vec4(-2.35, 5.2, .62, 1.35); R[1] = vec4(3.15, 12.4, .55, .8); R[2] = vec4(-1.05, 19.7, .95, .55); R[3] = vec4(-3.0, 29.5, .5, 2.3); R[4] = vec4(3.2, 34.6, .5, 1.1);
    for (int i = 0; i < 5; i++) { vec2 q = abs(w - R[i].xy + (n1 - .5) * .02) - R[i].zw; float d = max(q.x, q.y); p = max(p, 1. - smoothstep(-px, px, d)); rim = min(rim, abs(d)); }
    alb *= 1. - .26 * p; ro = mix(ro, min(ro * 1.06, 1.), p); float tar = (1. - smoothstep(.014, .022 + px, rim + (n1 - .5) * .014)) * clamp(.05 / px, 0., 1.); alb = mix(alb, vec3(.018), tar * .75); ro = mix(ro, .42, tar * .8);
    float sm = abs(w.x + .35 + (n2 - .5) * .10), seam = (1. - smoothstep(.003, .009 + px, sm)) * clamp(.02 / px, 0., 1.) * smoothstep(.35, .55, n3 + n1 * .1); alb *= 1. - .55 * seam;
    float gut = smoothstep(.62, .02, 3.80 - abs(w.x) + (n2 - .5) * .35 + (n1 - .5) * .12), dst = smoothstep(.16, .0, 3.80 - abs(w.x) + (n1 - .5) * .10); alb *= 1. - .34 * gut; ro = mix(ro, .30, gut * smoothstep(.42, .60, n2 * .6 + n3 * .4) * .8); alb = mix(alb, vec3(.105, .085, .066), dst * .55); ro = mix(ro, .95, dst * .7);   // water stands and dust stays at the kerb
    float oil = smoothstep(.62, .76, texture2D(tG, w * .16 + .11).r * .7 + n1 * .3) * (1. - p); alb *= 1. - .38 * oil; ro = mix(ro, .40, oil * .5); }`;
const RAIL = `
  { vec2 w = vLwp.xz; float n1 = texture2D(tG, w * vec2(3.1, .6)).r, n2 = texture2D(tG, w * .19).r; alb = mix(vec3(dot(alb, vec3(.33))) * .82, vec3(.085, .062, .047), smoothstep(.52, .70, n2 * .6 + n1 * .4) * .5); me *= .72; ro = clamp(.46 + .26 * n1, .3, .9); }`;
export function road(scene) {
  const done = new Map(); scene.traverse((o) => { const m = o.material; if (!o.isMesh || !m?.name) return; const k = o.name === 'rails' ? 'rail' : /^asphalt/.test(m.name) ? 'road' : null; if (!k) return;
    if (!done.has(m)) { const q = patched(m, 'city' + k, '', {}, k === 'rail' ? RAIL : ROAD); q.userData = { ...m.userData, ...q.userData }; done.set(m, q); if (k === 'rail') q.envMapIntensity = .8; } o.material = done.get(m); });
  return { dispose() { done.forEach((m) => m.dispose()); } };
}
