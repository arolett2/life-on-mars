// Many looks from one page load. node tools/bl/int_scan.mjs <prefix> <rooms|city> <list.json> [--w 960 --h 540] [--sheet]   list: {name:[bx,by,z,yaw,pitch,fov?]} in Blender metres and degrees, or a view name string
import fs from 'node:fs'; import { execFileSync } from 'node:child_process'; import { open, args, ROOT } from '../browser.mjs';
const a = args(), [pre, rooms, file] = a._, L = JSON.parse(fs.readFileSync(file)), W = +(a.w || 960), H = +(a.h || 540);
const B = await open({ w: W, h: H, query: rooms === 'city' ? 'scene=city&quality=high' : `scene=interiors&quality=high&rooms=${rooms}` }); const out = [];
try { if (!B.fail) for (const n in L) { const c = L[n], r = Math.PI / 180;
  await B.p.evaluate((n, v) => { if (typeof v === 'string') n = v; else window.__g.inst.views[n] = v; window.__g.view(n); }, n, typeof c === 'string' ? c : { pos: [c[0], c[2], -c[1]], yaw: c[3] * r, pitch: c[4] * r, fov: c[5] || 62 });
  const f = `${ROOT}/shots/r2/int/${pre}_${n}.jpg`; out.push(f); console.log(n, JSON.stringify(await B.shot(f))); } } finally { console.log('errors', B.errors.length); await B.close(); }
if (a.sheet) { execFileSync('/root/w/bl/bin/python', ['-c', `import sys,math\nfrom PIL import Image,ImageDraw\nF=sys.argv[2:];n=2 if len(F)<5 else 3;w=1600//n;h=w*9//16\nS=Image.new('RGB',(w*n,h*math.ceil(len(F)/n)))\nfor i,f in enumerate(F):\n im=Image.open(f).resize((w,h),Image.LANCZOS);ImageDraw.Draw(im).text((6,4),f.split('/')[-1],fill='#ff0');S.paste(im,(i%n*w,i//n*h))\nS.save(sys.argv[1],quality=88)`, `/tmp/${pre}_sheet.jpg`, ...out]); console.log(`/tmp/${pre}_sheet.jpg`); }
process.exit(0);
