"""Extract embedded webp maps from the fitout-assets npm package (base64 GLB modules, read as text, never executed)."""
import sys, base64, json, struct, re, os
src, out = sys.argv[1:3]
os.makedirs(out, exist_ok=True)
for f in sorted(os.listdir(src)):
    if f.endswith('-lite.js') or not f.startswith(('floor.', 'wall.', 'fabric.', 'timber.')): continue
    b = base64.b64decode(re.search(r'"([A-Za-z0-9+/=]+)"', open(os.path.join(src, f)).read()).group(1))
    jl = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + jl]); bin_ = b[20 + jl + 8:]
    m = j['materials'][0]; pb = m.get('pbrMetallicRoughness', {})
    use = {'c': pb.get('baseColorTexture'), 'orm': pb.get('metallicRoughnessTexture'), 'n': m.get('normalTexture'), 'ao': m.get('occlusionTexture')}
    for k, t in use.items():
        if not t: continue
        tx = j['textures'][t['index']]; i = tx.get('source', tx.get('extensions', {}).get('EXT_texture_webp', {}).get('source'))
        im = j['images'][i]; bv = j['bufferViews'][im['bufferView']]; o = bv.get('byteOffset', 0)
        open(f'{out}/{f[:-3]}_{k}.webp', 'wb').write(bin_[o:o + bv['byteLength']])
    print(f, [k for k, t in use.items() if t], m.get('extensions', {}).keys())
