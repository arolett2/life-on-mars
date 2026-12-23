// The first picture from survey rover 4, printed by Anton and pinned to the wall beside his door, on the main street where everybody passes.
import * as THREE from 'three';
export function createPrint(ctx, scene, dress) {
  let mesh = null, hot = null, img = null; const { story, interact } = ctx, src = () => story.flag('sv.pic');
  const load = async () => { const i = new Image(); i.src = src(); await i.decode(); return i; };
  function sheet(i, W = 1024) { // the print, its white edge, four strips of tape and what people have written under it
    const c = document.createElement('canvas'), H = Math.round(W * 0.86), g = c.getContext('2d'), m = W * 0.05, w = W - 2 * m, h = w * 0.75; c.width = W; c.height = H; g.fillStyle = '#e9e4d6'; g.fillRect(0, 0, W, H); g.drawImage(i, m, m, w, h); g.fillStyle = '#26231d'; g.font = `500 ${W * 0.030}px "Oswald","DIN Condensed","Arial Narrow",Arial,sans-serif`; g.textBaseline = 'alphabetic'; g.fillText('№ 4   КАДР 1   FRAME 1', m, m + h + W * 0.045); g.font = `italic ${W * 0.034}px Georgia,serif`; g.fillStyle = '#2a3f78'; g.textAlign = 'right'; g.fillText('Доброе утро. Good morning.', W - m, m + h + W * 0.046); g.fillStyle = 'rgba(214,196,140,.75)'; for (const [x, y, a] of [[0.02, 0.02, -0.7], [0.98, 0.02, 0.7], [0.02, 0.84, 0.7], [0.98, 0.84, -0.7]]) { g.save(); g.translate(x * W, y * W); g.rotate(a); g.fillRect(-W * 0.05, -W * 0.016, W * 0.10, W * 0.032); g.restore(); } return c; }
  return {
    async enter() {
      if (!src()) return; const i = img ||= await load().catch(() => null); if (!i) return;
      if (!mesh) { mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.86), ctx.mats.makeDecal(sheet(i), { wear: 0.03, rough: 0.7 })); mesh.position.set(5.985, 1.62, -7.45); mesh.rotation.set(0, -Math.PI / 2, 0.012); mesh.receiveShadow = true; scene.add(mesh); dress?.(mesh); hot = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.8, 0.9), new THREE.MeshBasicMaterial({ visible: false })); hot.position.set(5.93, 1.62, -7.45); scene.add(hot); }
      interact.add(hot, { label: 'Look at the picture', range: 2.6, through: true, onUse: () => { const c = sheet(i, 820); c.style.cssText = 'display:block;margin:0 auto;max-width:100%;max-height:58vh'; ctx.ui.document({ title: '', canvas: c, html: '<p>Your ship, seen by somebody who had not seen anything for a long time.</p><p><i>Under it, in several hands:</i> "Straight horizon. Good girl." "Who is that parked on our field?" "She was built for ninety days. So was my marriage." "Put it in the archive when you are finished. V. S."</p>' }); } });
    },
    dispose() { if (mesh) { mesh.geometry.dispose(); hot.geometry.dispose(); hot.material.dispose(); } },
  };
}
