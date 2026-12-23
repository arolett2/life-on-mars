// The small board by the back wall of Workshop 4: who has driven Anton's round, and how long it took. Every name in its own hand, the player's among them.
import * as THREE from 'three';
import { TIMES, mmss } from '../lib/story/round.js';
const HAND = { Lida: ['"Snell Roundhand","Apple Chancery","Segoe Script",cursive', 1.18, '#f3ece0', 'italic 700'], Anton: ['"Chalkduster","Segoe Print","Comic Sans MS",cursive', 0.86, '#ece7da', '400'], Pavlenko: ['"Noteworthy","Segoe Print","Comic Sans MS",cursive', 0.98, '#e6e3d8', '700'], Lark: ['"Bradley Hand","Segoe Print","Comic Sans MS",cursive', 1.12, '#f2d27a', '700'] }, OLD = ['"Bradley Hand","Segoe Script",cursive', 0.94, '#a9aaa0', '400'];
export function roundBoard(best, W = 900) {
  const c = document.createElement('canvas'), H = Math.round(W * 1.2), g = c.getContext('2d'), k = W / 900; c.width = W; c.height = H; let q = 90210; const r = () => (q = (q * 16807) % 2147483647) / 2147483647; g.fillStyle = '#26302b'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 46; i++) { const x = r() * W, y = r() * H, a = -0.25 + (r() - 0.5) * 0.7, w = (60 + r() * 260) * k; g.save(); g.translate(x, y); g.rotate(a); const e = g.createLinearGradient(-w, 0, w, 0); e.addColorStop(0, 'rgba(214,216,204,0)'); e.addColorStop(0.5, `rgba(214,216,204,${0.012 + r() * 0.045})`); e.addColorStop(1, 'rgba(214,216,204,0)'); g.fillStyle = e; g.fillRect(-w, -16 * k, w * 2, (18 + r() * 34) * k); g.restore(); } // wiped with a sleeve
  const l = document.createElement('canvas'); l.width = W; l.height = H; const d = l.getContext('2d'); d.textBaseline = 'alphabetic';
  const say = (s, x, y, px, [font, m, col, w], al = 'left', a = 0) => { d.save(); d.translate(x * k, y * k); d.rotate(a + (r() - 0.5) * 0.014); d.fillStyle = col; d.textAlign = al; d.font = `${w} ${px * m * k}px ${font}`; d.fillText(s, 0, 0); d.restore(); }, rule = (y, a, b) => { d.strokeStyle = 'rgba(232,230,218,.75)'; d.lineWidth = 4 * k; d.beginPath(); d.moveTo(a * k, y * k); for (let x = a; x <= b; x += 30) d.lineTo(x * k, (y + (r() - 0.5) * 5) * k); d.stroke(); };
  say('THE ROUND', 60, 118, 78, HAND.Anton); say('once, from stake to stake', 64, 172, 38, HAND.Anton); rule(202, 56, 846);
  const rows = [...TIMES, ...(best ? [['Lark', best, '']] : [])].sort((a, b) => a[1] - b[1]); let y = 306; for (const [n, s, note] of rows) { const h = HAND[n] || OLD; say(n, 66, y, 72, h); say(mmss(s), 836, y, 76, h, 'right'); if (note) say(note, 96, y + 46, 36, h); y += note ? 168 : 128; }
  if (!best) { d.fillStyle = 'rgba(232,230,218,.4)'; for (let x = 70; x < 830; x += 26) d.fillRect(x * k, (y - 10) * k, 13 * k, 3 * k); }
  say('Stakes stay UP.  A.', 64, 1030, 44, HAND.Anton, 'left', -0.03);
  d.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 26000; i++) { d.fillStyle = `rgba(0,0,0,${0.25 + r() * 0.6})`; d.fillRect(r() * W, r() * H, (1 + r() * 2.4) * k, (1 + r() * 1.6) * k); } g.globalAlpha = 0.93; g.drawImage(l, 0, 0); g.globalAlpha = 0.16; g.drawImage(l, 3 * k, 4 * k); g.globalAlpha = 1; return c; // chalk does not reach the bottom of the board
}
export function createRound(ctx, scene, dress) {
  const { story, interact } = ctx, at = [15.92, 1.72, -19.935], w = 0.80, h = 0.96; let g = null, hot = null, shown = null; const own = [];
  return {
    async enter() {
      const best = story?.flag?.('round.best') || 0; if (!g) {
        await ctx.mats.preload(['wood_oak']); g = new THREE.Group(); g.position.set(...at); const oak = ctx.mats.getMat('wood_oak', { local: true }), b = (W, H, D, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), oak); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); own.push(m.geometry); };
        b(w + 0.09, 0.045, 0.035, 0, h / 2 + 0.02, 0); b(w + 0.09, 0.045, 0.035, 0, -h / 2 - 0.02, 0); b(0.045, h, 0.035, -w / 2 - 0.022, 0, 0); b(0.045, h, 0.035, w / 2 + 0.022, 0, 0); b(w * 0.8, 0.014, 0.075, 0, -h / 2 - 0.05, 0.035); g.rotation.z = -0.012; dress?.(g); scene.add(g); }
      if (shown !== best) { const old = g.getObjectByName('chalk'); if (old) { old.removeFromParent(); old.geometry.dispose(); old.material.map?.dispose(); old.material.dispose(); } const t = new THREE.CanvasTexture(roundBoard(best)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 })); m.name = 'chalk'; m.position.z = 0.006; m.receiveShadow = true; dress?.(m); g.add(m); shown = best; }
      g.updateMatrixWorld(true); if (!hot) { hot = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.12), new THREE.MeshBasicMaterial({ visible: false })); hot.position.set(...at); scene.add(hot); hot.updateMatrixWorld(true); }
      interact.add(hot, { label: 'Read the times', range: 3, through: true, onUse: () => { story?.set?.('round.known'); const c = roundBoard(best, 620); c.style.cssText = 'display:block;margin:0 auto;max-width:100%;max-height:64vh'; ctx.ui.document({ title: '', canvas: c, html: best ? '' : '<p>There is room for one more line.</p>' }); } });
    },
    group: () => g, dispose() { own.forEach((x) => x.dispose()); const m = g?.getObjectByName('chalk'); if (m) { m.geometry.dispose(); m.material.map.dispose(); m.material.dispose(); } hot?.geometry.dispose(); hot?.material.dispose(); },
  };
}
