// node tools/pack.mjs <dist dir>: joins the short sounds into packs/sounds.mp3 and writes packs/index.json
import fs from 'node:fs'; import path from 'node:path';
const D = process.argv[2], T = { mp3: 'audio/mpeg', webp: 'image/webp', json: 'application/json', png: 'image/png', bin: 'application/octet-stream' }, index = {}, groups = {};
const add = (g, f) => (groups[g] ||= []).push(f);
// Only short sounds are bundled, end to end in one ordinary mp3. Pictures, models and music stay as files of their own kind.
for (const f of fs.readdirSync(D + '/assets/audio')) if (f.endsWith('.mp3') && !/^music/.test(f)) add('sounds', 'assets/audio/' + f);
fs.mkdirSync(D + '/packs', { recursive: true });
for (const g in groups) { let off = 0; const out = []; for (const f of groups[g].sort()) { const b = fs.readFileSync(path.join(D, f)); index[f] = [g + '.mp3', off, b.length, T[f.split('.').pop()]]; out.push(b); off += b.length; fs.unlinkSync(path.join(D, f)); } fs.writeFileSync(`${D}/packs/${g}.mp3`, Buffer.concat(out)); }
fs.writeFileSync(D + '/packs/index.json', JSON.stringify(index)); console.log(Object.keys(groups).length, 'packs');
