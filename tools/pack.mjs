// node tools/pack.mjs <dist dir>: joins small files that are loaded together into packs/ and writes packs/index.json (src/core/pack.js hands them out again by their normal path).
// Why: one version of the published page may hold 512 files. Only files of one place go together, so that no scene has to fetch what it does not use.
import fs from 'node:fs'; import path from 'node:path';
const D = process.argv[2], T = { mp3: 'audio/mpeg', webp: 'image/webp', json: 'application/json', png: 'image/png', bin: 'application/octet-stream', glb: 'model/gltf-binary' }, index = {}, groups = {};
const add = (g, f) => (groups[g] ||= []).push(f), P = 'assets/people/', S = 'assets/sets/', ls = (d) => fs.readdirSync(D + '/' + d).map((f) => d + f);
for (const f of ls('assets/audio/')) if (f.endsWith('.mp3') && !/\/music/.test(f)) add('sounds.mp3', f); // short sounds, end to end in one ordinary mp3
for (const f of ls(P)) { const n = f.slice(P.length); if (/^(anim_[fm]\.json|lod\.(json|bin))$/.test(n)) add('people.bin', f); else if (/^hair_citizen/.test(n)) add('hair_citizens.bin', f); else if (/^hair_crew/.test(n)) add('hair_crew.bin', f); else if (/^hair_(anton|lida|pavlenko|vera|whitlock)\.bin$/.test(n)) add('hair_city.bin', f); }
for (const f of ls(S)) { const n = f.slice(S.length); if (/^(city|int_[a-z]+)\.json$/.test(n)) add('city_data.bin', f); else if (/^(find_(balloon|boulder|chairs|meteorite|piano|probe)|ice_[a-z]+|brush|spade|survey)\.glb$/.test(n)) add('mars_things.bin', f); }
fs.mkdirSync(D + '/packs', { recursive: true });
for (const g in groups) { let off = 0; const out = []; for (const f of groups[g].sort()) { const b = fs.readFileSync(path.join(D, f)); index[f] = [g, off, b.length, T[f.split('.').pop()]]; out.push(b); off += b.length; fs.unlinkSync(path.join(D, f)); } fs.writeFileSync(`${D}/packs/${g}`, Buffer.concat(out)); }
fs.writeFileSync(D + '/packs/index.json', JSON.stringify(index)); console.log(Object.keys(groups).length, 'packs,', Object.keys(index).length, 'files in them');
