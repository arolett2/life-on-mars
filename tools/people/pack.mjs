// geometry GLB + webp textures -> assets/people/<id>.glb (meshopt, EXT_texture_webp).   node tools/people/pack.mjs [id ...]
import { createRequire } from 'node:module'; import fs from 'node:fs'; import { pathToFileURL } from 'node:url';
const M = '/root/w/npm/g/node_modules/', imp = (p) => import(pathToFileURL(createRequire('/root/w/npm/g/').resolve(p)).href);
const { NodeIO } = await imp('@gltf-transform/core'), { EXTTextureWebP, ALL_EXTENSIONS } = await imp('@gltf-transform/extensions'), F = await imp('@gltf-transform/functions'), { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } = await imp('meshoptimizer');
await MeshoptEncoder.ready; await MeshoptDecoder.ready; await MeshoptSimplifier.ready;
const IN = '/root/w/scratch/ppl/', OUT = '/root/w/game/assets/people/';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const ids = process.argv.slice(2).length ? process.argv.slice(2) : fs.readdirSync(IN + 'glb').map((f) => f.slice(0, -4)); let total = 0;
for (const id of ids) {
  const doc = await io.read(`${IN}glb/${id}.glb`), root = doc.getRoot(), webp = doc.createExtension(EXTTextureWebP).setRequired(true);
  for (const m of root.listMaterials()) {
    const part = m.getName(), tex = (k) => { const f = `${IN}tex/${id}/${part.includes('glasses') ? 'glasses' : part}_${k}.webp`; return fs.existsSync(f) ? doc.createTexture(`${part}_${k}`).setImage(fs.readFileSync(f)).setMimeType('image/webp') : null; };
    m.setBaseColorFactor([1, 1, 1, 1]).setBaseColorTexture(tex('c')).setNormalTexture(tex('n')).setMetallicRoughnessTexture(tex('o'));
  }
  await doc.transform((d) => { for (const m of d.getRoot().listMeshes()) for (const p of m.listPrimitives()) for (const s of p.listSemantics()) if (s.startsWith('COLOR') && id !== 'suit') p.setAttribute(s, null); }, F.dedup({ propertyTypes: ['Accessor', 'Mesh', 'Texture'] }), F.prune({ keepAttributes: true, keepLeaves: true }), F.weld(), F.reorder({ encoder: MeshoptEncoder }), F.meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizationVolume: 'scene', quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 13 }));
  await io.write(`${OUT}${id}.glb`, doc); const s = fs.statSync(`${OUT}${id}.glb`).size; total += s; console.log(id, (s / 1024).toFixed(0), 'KB');
}
console.log('total', (total / 1e6).toFixed(1), 'MB');

// far versions: shorter index lists over the same vertices -> assets/people/lod.{json,bin}. People switch to them beyond 15 m, without morphs.
const all = fs.readdirSync(OUT).filter((f) => f.endsWith('.glb')).sort(), meta = {}, parts = []; let off = 0;
for (const f of all) {
  const id = f.slice(0, -4), doc = await io.read(OUT + f); meta[id] = {}; let a = 0, b = 0;
  for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) {
    const part = p.getMaterial().getName(), idx = new Uint32Array(p.getIndices().getArray()), P = p.getAttribute('POSITION'), n = P.getCount(), pos = new Float32Array(n * 3), e = []; for (let i = 0; i < n; i++) { P.getElement(i, e); pos.set(e, i * 3); }
    const keep = part === 'opacity' ? 0.55 : part === 'head' || part === 'visor' ? 0.16 : part === 'body' && /^(cit|crew)/.test(id) ? 0.36 : 0.2, [out] = MeshoptSimplifier.simplify(idx, pos, 3, Math.floor(idx.length / 3 * keep) * 3, part === 'opacity' ? 0.02 : part === 'body' ? 0.012 : 0.03, []);
    const I = new Uint16Array(out); meta[id][part] = [off, I.length]; off += I.length; parts.push(Buffer.from(I.buffer)); a += idx.length / 3; b += I.length / 3; if (n > 65535) throw new Error('too many vertices');
  }
  console.log('lod', id, a, '->', b);
}
fs.writeFileSync(OUT + 'lod.json', JSON.stringify(meta)); fs.writeFileSync(OUT + 'lod.bin', Buffer.concat(parts)); console.log('lod', (off * 2 / 1024).toFixed(0), 'KB');
