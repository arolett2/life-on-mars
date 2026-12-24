// The memorial and the lamps of the site. The stone carries its two plates with their words cut in; frosted lamps are glass with a light behind it, dim against the day and strong at dusk.
import * as THREE from 'three';
import { basePatch } from '../../core/shading.js';

const FONT = '"Oswald","Bahnschrift","DIN Condensed","Arial Narrow",Arial,sans-serif', V = 'varying vec3 vMp;';

// two plates on one stone: bronze with the Russian words, steel with the English ones, four bolts each
export function layPlates(ctx, stone) {
  const W = 1536, H = 768, { canvas } = ctx.mats, half = W / 2, P = [
    { x: 0, metal: '#503a24', line: ['ЗДЕСЬ', '19 НОЯБРЯ 1971 ГОДА', 'РАССВЕТ', 'Н. А. БЕЛОВ  ·  А. П. СОКОЛОВ'] },
    { x: half, metal: '#5b5d5e', line: ['HERE ON', 'NOVEMBER 19, 1971', 'HALCYON', 'H. REECE  ·  W. DUNNING'] }];
  const each = (g, fn) => { for (const p of P) { g.save(); g.translate(p.x + 14, 14); fn(p, half - 28, H - 28); g.restore(); } };
  const words = (g, p, w, h, dx, dy) => { g.textAlign = 'center'; g.textBaseline = 'middle'; [[0.17, 0.085, 500], [0.31, 0.115, 600], [0.56, 0.215, 700], [0.80, 0.075, 500]].forEach(([y, s, b], i) => { g.font = `${b} ${h * s}px ${FONT}`; if ('letterSpacing' in g) g.letterSpacing = `${h * s * 0.09}px`; g.fillText(p.line[i], w / 2 + dx, h * y + dy, w * 0.86); }); };
  const bolts = (w, h, fn) => { for (const x of [34, w - 34]) for (const y of [34, h - 34]) fn(x, y, 15); };
  const col = canvas(W, H, (g) => { g.fillStyle = '#2b2018'; g.fillRect(0, 0, W, H); each(g, (p, w, h) => { g.fillStyle = p.metal; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 260; i++) { const y = (i * 97.31) % h; g.fillStyle = i & 1 ? 'rgba(255,240,215,.035)' : 'rgba(20,10,4,.045)'; g.fillRect(0, y, w, 1 + (i % 4)); }
      const d = g.createLinearGradient(0, h * 0.62, 0, h); d.addColorStop(0, 'rgba(176,112,72,0)'); d.addColorStop(1, 'rgba(176,112,72,.55)'); g.fillStyle = d; g.fillRect(0, 0, w, h); // dust gathers along the lower edge
      g.fillStyle = 'rgba(18,11,7,.92)'; words(g, p, w, h, 0, 0); g.fillStyle = 'rgba(190,130,88,.32)'; words(g, p, w, h, 1.5, 3); // paint in the letters, dust on their lower lip
      g.strokeStyle = 'rgba(18,11,7,.6)'; g.lineWidth = 3; g.strokeRect(64, 20, w - 128, h - 40); bolts(w, h, (x, y, r) => { g.fillStyle = 'rgba(20,12,8,.7)'; g.beginPath(); g.arc(x + 2, y + 3, r + 4, 0, 7); g.fill(); g.fillStyle = '#8d8578'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }); }); });
  const rel = canvas(W, H, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); each(g, (p, w, h) => { g.fillStyle = '#999'; g.fillRect(0, 0, w, h); g.fillStyle = '#444'; words(g, p, w, h, 0, 0); g.fillStyle = '#fff'; bolts(w, h, (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }); }); });
  const tex = (c, srgb) => { const t = c.isTexture ? c : new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }, map = tex(col, true), bump = tex(rel);
  const mat = new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 1.6, roughness: 0.85, metalness: 0.4, envMapIntensity: 0.5 }); mat.onBeforeCompile = function (s, r) { basePatch.call(this, s, r); }; mat.customProgramCacheKey = () => 'mars-plates';
  stone.geometry.computeBoundingBox(); const b = stone.geometry.boundingBox, m = new THREE.Mesh(new THREE.PlaneGeometry((b.max.x - b.min.x) * 0.98, (b.max.z - b.min.z) * 0.96), mat); m.rotation.x = -Math.PI / 2; m.position.y = b.max.y + 0.006; m.receiveShadow = true; m.name = 'plates'; stone.add(m);
  return () => { map.dispose(); bump.dispose(); mat.dispose(); m.geometry.dispose(); };
}

// roots: the sets whose warm lamps are meant. Beacons, signal lamps and screens stay as they are
export function dimLamps(roots, light, lit = null) { // lit: a switch, for lamps that somebody turns on and off
  const by = new Map(); for (const root of roots) root.traverse((o) => { const m = o.material; if (!o.isMesh || !m?.name?.startsWith('emissive@') || !(m.emissive.r > 0.8 && m.emissive.g > 0.35)) return; let c = by.get(m);
    if (!c) { c = m.clone(); c.name = m.name; const e = m.emissiveIntensity, own = m.onBeforeCompile; c.userData.e = e; c.color.setRGB(0.42, 0.36, 0.28);
      c.onBeforeCompile = function (s, r) { own.call(this, s, r); if (s.vertexShader.includes('#include <common>')) { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + V).replace('#include <begin_vertex>', '#include <begin_vertex>\nvMp = (modelMatrix * vec4(position, 1.)).xyz;'); }
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + V).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{ float f = clamp(dot(normalize(normal), normalize(vViewPosition)), 0., 1.), n = sin(vMp.x * 41. + sin(vMp.y * 37.)) * sin(vMp.z * 39. + vMp.y * 23.); totalEmissiveRadiance *= mix(.40, 1.12, f * f) * (.92 + .08 * n); }'); };
      c.customProgramCacheKey = () => 'mars-lamp'; by.set(m, c); } o.material = c; });
  const list = [...by.values()]; return { update() { const k = lit ? +lit() : light.low ?? 0; for (const m of list) { const e = m.userData.e; m.emissiveIntensity = THREE.MathUtils.lerp(lit ? 0.03 : Math.min(e * 0.14, 0.95), e, k); } }, dispose() { list.forEach((m) => m.dispose()); } };
}
// rock that was never wet: the walls of the stones scatter light instead of mirroring it
export function dryStone(root) { const seen = new Set(); root.traverse((o) => { const m = o.material; if (!m?.name?.startsWith('basalt') || seen.has(m)) return; seen.add(m); m.roughness = 1.9; m.envMapIntensity = 0.45; m.metalness = 0; m.normalScale?.multiplyScalar(0.6); m.color.multiplyScalar(1.5); }); }
