// node tools/pack.mjs <dist dir>: joins small files that are loaded together into packs/ and writes packs/index.json (src/core/pack.js hands them out again by their normal path).
// Why: one version of the published page may hold 512 files. Only files of one place go together, so that no scene has to fetch what it does not use.
import fs from 'node:fs'; import path from 'node:path';
const D = process.argv[2], T = { mp3: 'audio/mpeg', webp: 'image/webp', json: 'application/json', png: 'image/png', bin: 'application/octet-stream', glb: 'model/gltf-binary' }, index = {}, groups = {};
const add = (g, f) => (groups[g] ||= []).push(f), P = 'assets/people/', S = 'assets/sets/', ls = (d) => fs.readdirSync(D + '/' + d).map((f) => d + f);
for (const f of ls('assets/audio/')) if (f.endsWith('.mp3') && !/\/music/.test(f)) add('sounds.mp3', f); // short sounds, end to end in one ordinary mp3
for (const f of ls(P)) { const n = f.slice(P.length); if (/^(anim_[fm]\.json|lod\.(json|bin))$/.test(n)) add('people.bin', f); else if (/^hair_citizen/.test(n)) add('hair_citizens.bin', f); else if (/^hair_crew/.test(n)) add('hair_crew.bin', f); else if (/^hair_(anton|lida|pavlenko|vera|whitlock)\.bin$/.test(n)) add('hair_city.bin', f); }
for (const f of ls(S)) { const n = f.slice(S.length); if (/^(city|int_[a-z]+)\.json$/.test(n)) add('city_data.bin', f); else if (/^(find_(balloon|boulder|chairs|meteorite|piano|probe)|ice_[a-z]+|brush|spade|survey)\.glb$/.test(n)) add('mars_things.bin', f); }
for (const f of ls('assets/tex/')) { const m = f.match(/([^/]+)_(c|n|orm)\.webp$/), n = f.split('/').pop(); if (/^_.*\.webp$/.test(n)) add('tex_base.glb', f); else if (m) add('tex_' + m[1] + '.glb', f); } // the three pictures of one material are always wanted together, so they travel as a glTF file that names each picture and its type
// a real glTF binary: a header, the list of pictures as json, then the pictures. Returns the file and where its first picture starts
const glb = (names, data) => { const pad = (b, c) => Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4, c)]), u32 = (...n) => { const b = Buffer.alloc(n.length * 4); n.forEach((v, i) => b.writeUInt32LE(v, i * 4)); return b; }; let at = 0;
  const bufferViews = data.map((b) => { const v = { buffer: 0, byteOffset: at, byteLength: b.length }; at += b.length; return v; }), images = names.map((f, i) => ({ name: path.basename(f, path.extname(f)), mimeType: T[f.split('.').pop()], bufferView: i }));
  const json = pad(Buffer.from(JSON.stringify({ asset: { version: '2.0' }, buffers: [{ byteLength: at }], bufferViews, images })), 32), bin = pad(Buffer.concat(data), 0);
  return [Buffer.concat([u32(0x46546c67, 2, 28 + json.length + bin.length, json.length, 0x4e4f534a), json, u32(bin.length, 0x004e4942), bin]), 28 + json.length]; };
fs.mkdirSync(D + '/packs', { recursive: true });
for (const g in groups) { const names = groups[g].sort(), data = names.map((f) => fs.readFileSync(path.join(D, f))); let [file, off] = g.startsWith('tex_') ? glb(names, data) : [Buffer.concat(data), 0];
  names.forEach((f, i) => { index[f] = [g, off, data[i].length, T[f.split('.').pop()]]; off += data[i].length; fs.unlinkSync(path.join(D, f)); }); fs.writeFileSync(`${D}/packs/${g}`, file); }
fs.writeFileSync(D + '/packs/index.json', JSON.stringify(index)); console.log(Object.keys(groups).length, 'packs,', Object.keys(index).length, 'files in them');
