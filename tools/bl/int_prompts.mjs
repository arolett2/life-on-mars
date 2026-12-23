// A picture of what every prompt points at, from a spot where a player can stand. tools/slot node tools/bl/int_prompts.mjs  -> shots/r2/int/prompts.jpg
import { execFileSync } from 'node:child_process'; import fs from 'node:fs'; import { open, ROOT } from '../browser.mjs';
const B = await open({ w: 480, h: 270, query: 'scene=interiors&quality=low' }), dir = '/tmp/prompts'; fs.mkdirSync(dir, { recursive: true }); const F = [], names = [];
try {
  const n = await B.p.evaluate(() => { const g = window.__g; window.__it = g.ctx.interact.items.filter((i) => !/^Talk/.test(typeof i.label === 'function' ? i.label() : i.label)); return window.__it.length; });
  for (let i = 0; i < n; i++) {
    const r = await B.p.evaluate((i) => {
      const g = window.__g, it = window.__it[i], P = g.player, V = it.object.position.constructor, c = new V(), mk = (x, y, z) => new V(x, y, z); it.object.getWorldPosition(c);
      const label = typeof it.label === 'function' ? it.label() : it.label, floor = c.x < -20 && c.y > 6 ? 6.4 : 0; let best = null;
      for (const L of [1.0, 1.3, 0.75, 1.6, 1.9]) for (let k = 0; k < 24 && !best; k++) { const a = k * Math.PI / 12, e = mk(c.x + Math.sin(a) * L, floor + 1.65, c.z + Math.cos(a) * L);
        const down = P.raycast(e, mk(0, -1, 0), 2.2); if (!down || Math.abs(down.distance - 1.65) > 0.12) continue; let free = true; for (let q = 0; q < 8; q++) { const w = P.raycast(mk(e.x, floor + 0.9, e.z), mk(Math.sin(q * Math.PI / 4), 0, Math.cos(q * Math.PI / 4)), 0.3); if (w) free = false; } if (!free) continue;
        const d = c.clone().sub(e), D = d.length(); d.normalize(); if (D > it.range + 0.2) continue; const w = P.raycast(e, d, D - 0.3); if (w && !it.through) continue; best = { e, d }; }
      if (!best) return { label, cur: 'NO PLACE TO STAND' };
      const { e, d } = best; g.inst.views._p = { pos: e.toArray(), yaw: Math.atan2(-d.x, -d.z), pitch: Math.asin(d.y), fov: 55 }; g.view('_p'); const I = g.ctx.interact, en = g.ctx.input.enabled; g.ctx.input.enabled = true; g.engine?.camera?.updateMatrixWorld?.(); I.update(0); const cur = I.cur; g.ctx.input.enabled = en;
      return { label, cur: cur ? (typeof cur.label === 'function' ? cur.label() : cur.label) : null };
    }, i);
    console.log(i, r.label, r.label === r.cur ? 'ok' : '-> ' + r.cur); if (r.cur === 'NO PLACE TO STAND') continue; const f = `${dir}/${i}.jpg`; await B.shot(f); F.push(f); names.push(r.label);
  }
} finally { console.log('errors', B.errors.length, B.errors.slice(0, 3)); await B.close(); }
execFileSync('/root/w/bl/bin/python', ['-c', `import sys,json,math
from PIL import Image,ImageDraw
F,N=json.loads(sys.argv[1]);w,h=320,180;S=Image.new('RGB',(w*5,h*math.ceil(len(F)/5)))
for i,f in enumerate(F):
    im=Image.open(f).resize((w,h));d=ImageDraw.Draw(im);d.text((4,4),N[i],fill='yellow');d.ellipse([w/2-3,h/2-3,w/2+3,h/2+3],outline='red');S.paste(im,((i%5)*w,(i//5)*h))
S.save('${ROOT}/shots/r2/int/prompts.jpg',quality=88)`, JSON.stringify([F, names])]); process.exit(0);
