// Lists sound ids used by scenes, story and libs that the library does not know. node tools/audio/usage.mjs
import fs from 'node:fs'; import path from 'node:path'; import M from '../../src/lib/audio/manifest.js'; import { BEDS, ENGINES, SPACES, ALIASES } from '../../src/lib/audio/beds.js';
const known = (x) => { const b = x.replace(/_?\d+$/, ''); return M[x] || M[b] || M['music_' + x] || BEDS[x] || ENGINES[x] || SPACES[x] !== undefined || ALIASES[x]; };
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : /\.js$/.test(e.name) ? [path.join(d, e.name)] : []));
const root = new URL('../../src', import.meta.url).pathname; let n = 0;
for (const f of walk(root)) { if (/lib\/audio/.test(f)) continue; fs.readFileSync(f, 'utf8').split('\n').forEach((l, i) => { for (const m of l.matchAll(/(audio\??\.\w+|A\.play|sfx|\.sound|loop|\bplay|\.space)(?:\?\.)?\(\s*(?:[^()'"]{0,40}\?\s*)?'([a-z][a-z0-9_]+)'(?:\s*:\s*'([a-z][a-z0-9_]+)')?/g)) for (const id of [m[2], m[3]]) if (id && !known(id)) { n++; console.log(`${path.relative(root, f)}:${i + 1} ${m[1]}('${id}')`); } }); }
console.log(n ? n + ' unknown' : 'all ids known');
