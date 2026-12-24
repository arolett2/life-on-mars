// Clothes that are really dyed: only the cloth that is meant takes the new colour, by its own old colour in the photograph, and keeps folds, weave and wear. Shirt, belt, boots, gloves and
// buttons stay what they were. Which part of the body a corner of the mesh belongs to comes from the bones, not from its height: a sleeve is a sleeve, also where the arm hangs beside the hip.
import * as THREE from 'three';
import { applyProbe } from '../../core/shading.js';

// where coat ends and trousers begin, in the rest pose (hips at 0); a dress is one piece
const SPLIT = { citizen_01: -.36, citizen_02: -.17, citizen_03: .06, citizen_04: -.17, citizen_05: -9, citizen_06: .105, citizen_07: .03, citizen_08: .05, crew_01: -9, crew_02: .02, crew_03: .02, crew_04: -9 };
// the colours the cloth had when it was photographed (linear): coat, trousers, and a waistcoat over it. How far a colour may be off to count
const REF = {
  citizen_01: [[.081, .061, .041], [.007, .007, .0055]], citizen_02: [[.096, .082, .064], [.011, .011, .010]], citizen_03: [[.080, .035, .022], [.110, .090, .052]], citizen_04: [[.047, .046, .038], [.044, .048, .046]],
  citizen_05: [[.030, .014, .009], [.030, .014, .009]], citizen_06: [[.160, .160, .135], [.321, .238, .137]], citizen_07: [[.200, .170, .130], [.030, .035, .045]], citizen_08: [[.055, .053, .038], [.183, .190, .156]],
  crew_01: [[.360, .088, .017], [.360, .088, .017]], crew_02: [[.058, .079, .102], [.064, .088, .115], [.700, .520, .052]], crew_03: [[.081, .100, .083], [.080, .104, .091]], crew_04: [[.028, .052, .107], [.026, .051, .108]],
}, TOL = { crew_03: .062, citizen_04: .10, citizen_08: .11, citizen_02: .11 };
// 1 coat and sleeves, 0 trousers, 3 feet: once per model, for every version of its mesh
export function zones(o, id) {
  const g = o.geometry, J = g.attributes.skinIndex, W = g.attributes.skinWeight, P = g.attributes.position; if (!J || g.attributes._zone) return; const cut = SPLIT[id] ?? -9, r = new Float32Array(P.count), kind = o.skeleton.bones.map((b) => (/Foot|Toe/.test(b.name) ? 3 : /Thigh|Calf|Pelvis/.test(b.name) ? 0 : 1));
  for (let i = 0; i < P.count; i++) { let b = 0, w = -1; for (let c = 0; c < 4; c++) if (W.getComponent(i, c) > w) { w = W.getComponent(i, c); b = J.getComponent(i, c); } const k = kind[b]; r[i] = k === 0 ? (P.getY(i) > cut ? 1 : 0) : k === 1 && /Spine$/.test(o.skeleton.bones[b].name) ? (P.getY(i) > cut ? 1 : 0) : k; }
  // the shade under the arms was measured with the arms hanging; they do not hang any more, and the lights of the scene shade what is really covered
  const A = g.attributes._ao, N = g.attributes.normal; if (A) for (let i = 0; i < P.count; i++) { let b = 0, w = -1; for (let c = 0; c < 4; c++) if (W.getComponent(i, c) > w) { w = W.getComponent(i, c); b = J.getComponent(i, c); } const nm = o.skeleton.bones[b].name, arm = /UpperArm|Forearm|Clavicle/.test(nm), side = /Spine/.test(nm) ? Math.min(1, Math.max(0, (Math.abs(N.getX(i)) - .3) / .3)) : arm ? 1 : 0; if (side) { const a = A.getX(i), k = .5 + .5 * a; if (k > a) A.setX(i, a + (k - a) * side); } }
  g.setAttribute('_zone', new THREE.BufferAttribute(r, 1));
}
// the pressure suit: the same for its shade (arms off the flanks, knees that bend open), and the plates over the knees sit on the knee: they go half with the thigh and half with the shin, not with the shin alone
export function suitUp(o, part) {
  const g = o.geometry, J = g.attributes.skinIndex, W = g.attributes.skinWeight, P = g.attributes.position, N = g.attributes.normal, B = o.skeleton.bones.map((b) => b.name), A = g.attributes._ao; if (!J || g.userData.up) return; g.userData.up = true;
  for (let i = 0; i < P.count; i++) { let b = 0, w = -1; for (let c = 0; c < 4; c++) if (W.getComponent(i, c) > w) { w = W.getComponent(i, c); b = J.getComponent(i, c); } const nm = B[b];
    if (part === 'fabric' && A) { const arm = /UpperArm|Forearm|Clavicle/.test(nm), leg = /Thigh|Calf/.test(nm), side = /Spine|Pelvis/.test(nm) ? Math.min(1, Math.max(0, (Math.abs(N.getX(i)) - .3) / .3)) : arm || leg ? 1 : 0, a = A.getX(i); A.setX(i, a + (.5 + .5 * a - a) * side); }
    if (part === 'hard' && /Calf/.test(nm) && P.getY(i) > -.58 && P.getY(i) < -.38 && P.getZ(i) > .17) { const s = nm.includes('_L_') ? 'L' : 'R'; J.setXYZW(i, B.indexOf(`Bip01_${s}_Thigh`), b, 0, 0); W.setXYZW(i, 127 / 255, 128 / 255, 0, 0); /* kept in bytes: two halves would be rounded up to more than one, and the suits on the rack, baked far below the room, would lose their plates */ } }
}
const V = (a) => new THREE.Vector3(...(a || [0, 0, 0])), lum = (a) => a[0] * .3 + a[1] * .55 + a[2] * .15, nrm = (a) => { const s = a[0] + a[1] + a[2]; return new THREE.Vector4(a[0] / s, a[1] / s, a[2] / s, lum(a)); };
export function dye(p, { top = null, legs = null, vest = null, feet = null, dirt = 0 } = {}) { // colours are linear; what is not given stays as it was
  const ref = REF[p.id]; if (!ref) return p;
  for (const m of p.meshes) { if (m.userData.part !== 'body') continue; const src = m.userData.baseMat, n = src.clone(); n.userData = { ...src.userData }; if (src.defines) n.defines = { ...src.defines };
    const patch = src.onBeforeCompile, key = src.customProgramCacheKey, U = { uDyeC: { value: [V(top), V(legs), V(vest), V(feet)] }, uDyeR: { value: [nrm(ref[0]), nrm(ref[1]), nrm(ref[2] || ref[0])] }, uDyeW: { value: new THREE.Vector4(top ? 1 : 0, legs ? 1 : 0, vest && ref[2] ? 1 : 0, feet ? 1 : 0) }, uDyeK: { value: new THREE.Vector2(TOL[p.id] || .13, dirt) } };
    n.onBeforeCompile = function (s, r) { patch.call(this, s, r); Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float _zone; varying float vZone; varying float vRestY;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvZone = _zone; vRestY = position.y;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying float vZone, vRestY; uniform vec3 uDyeC[4]; uniform vec4 uDyeR[3], uDyeW; uniform vec2 uDyeK;
        float dyeW(vec3 n, float dark, vec4 ref){ float t = uDyeK.x + dark; return 1. - smoothstep(t * .75, t * 1.3, distance(n, ref.rgb)); }
        vec3 dyed(vec3 c, float l, float lb, vec4 ref){ float f = l / (pow(ref.w, .3) * pow(max(lb, ref.w * .06), .7)); /* big shadows were painted into the photograph for the pose it was taken in: against what lies round it, only folds and weave are left */ f = f < 1. ? pow(max(f, .02), .85) : 1. + .55 * (1. - exp(-(f - 1.) * 1.1)); vec3 o = c * f; return mix(o, vec3(dot(o, vec3(.3, .55, .15))) * vec3(1.05, 1., .92), .35 * smoothstep(1.25, 1.55, f)); }`)
        .replace('#include <map_fragment>', `#include <map_fragment>
        { vec3 mC = texture2D(map, vMapUv, 2.).rgb; float mS = mC.r + mC.g + mC.b, dark = .0016 / max(mS, .004), l = dot(diffuseColor.rgb, vec3(.3, .55, .15)), lb = dot(texture2D(map, vMapUv, 4.5).rgb, vec3(.3, .55, .15)), sk = 0.; mC /= max(mS, .004);
          #ifdef USE_METALNESSMAP
            sk = texture2D(metalnessMap, vMetalnessMapUv).r;
          #endif
          sk = 1. - smoothstep(.05, .4, sk); vec3 o = diffuseColor.rgb; float ft = step(2., vZone), tp = step(.5, vZone) * (1. - ft), lg = 1. - step(.5, vZone);
          o = mix(o, dyed(uDyeC[2], l, lb, uDyeR[2]), uDyeW.z * tp * dyeW(mC, dark, uDyeR[2]));
          o = mix(o, dyed(uDyeC[0], l, lb, uDyeR[0]), uDyeW.x * tp * dyeW(mC, dark, uDyeR[0])); o = mix(o, dyed(uDyeC[1], l, lb, uDyeR[1]), uDyeW.y * lg * dyeW(mC, dark, uDyeR[1]));
          o = mix(o, uDyeC[3] * (.55 + 1.6 * min(l * 2.2, .5)), uDyeW.w * ft);
          if (uDyeK.y > 0.) { float a = pvn(vMapUv * 7.), b = pvn(vMapUv * 23. + 4.), c = pvn(vMapUv * 90.), st = smoothstep(.56, .86, a * .55 + b * .45), kn = lg * smoothstep(.35, .75, b * .6 + a * .4); // oil and handling: some spots, darker legs, a paler film where dust sits
            float d = uDyeK.y * (.62 * st + .30 * kn) * (.7 + .5 * c); o = mix(o, o * .38 + vec3(.010, .0085, .0065), clamp(d, 0., .8)); o = mix(o, vec3(.20, .175, .14), uDyeK.y * .22 * smoothstep(.55, .85, b) * (1. - a)); }
          diffuseColor.rgb = mix(diffuseColor.rgb, o, sk); }`); };
    n.customProgramCacheKey = function () { return key.call(this) + 'dye'; }; m.material = m.userData.baseMat = n; if (p.probe) applyProbe(m, p.probe, 1); }
  return p;
}
export function helmet(p, col) { // the hard hat in another colour, its band and its shade as they are
  for (const m of p.meshes) { if (m.userData.part !== 'hat') continue; for (const k of ['nearGeo', 'farGeo']) { const s = m.userData[k]; if (!s?.attributes.color) continue; const g = s.clone(), a = s.attributes.color.clone(); let mx = 0; for (let i = 0; i < a.count; i++) mx = Math.max(mx, a.getX(i), a.getY(i), a.getZ(i)); for (let i = 0; i < a.count; i++) { const l = Math.max(a.getX(i), a.getY(i), a.getZ(i)) / mx; if (l > .3) a.setXYZ(i, col[0] * l, col[1] * l, col[2] * l); } g.setAttribute('color', a); const now = m.geometry === s; m.userData[k] = g; if (now) m.geometry = g; } } return p;
}
