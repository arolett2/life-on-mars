# Bare arms and legs whose upper band kept another skin colour, and stray skin in the cloth mask: put right in the finished GLBs (the sources are not needed).
#   uv run --no-project --with pillow --with numpy python tools/people/skin.py [--dry dir]
import sys, json, struct, io, os
import numpy as np
from PIL import Image
D = os.path.join(os.path.dirname(__file__), '../../assets/people/')
# id: [(band u0, u1, v0, v1, side the good skin lies on: -1 left, 1 right, 2 below)], mirrored about u = .5;   clean: mask kept only inside these boxes
BAND = {'lida': [(.259, .325, .27, .53, -1)], 'pavlenko': [(.259, .30, .60, .73, -1), (.0, .30, .615, .632, 2)], 'citizen_05': [(.259, .322, .715, .87, -1), (.0, .322, .60, .725, 2)], 'marguerite': [(.259, .31, .18, .28, -1)]}
CLEAN = {'lida': [(.0, .20, .0, .28), (.80, 1, .0, .28), (.0, .30, .27, .53), (.70, 1, .27, .53), (.43, .57, .43, .55)], 'citizen_01': [(.0, .30, .0, .32), (.70, 1, .0, .32), (.465, .535, .45, .57)], 'citizen_03': [(.0, .30, .0, .28), (.70, 1, .0, .28), (.44, .56, .45, .54)]}
def blur(a, r): # three box passes
    w = max(1, int(round(r * .95))); a = a.astype('float32')
    for ax in (0, 1):
        for _ in range(3): p = np.pad(a, [(w + 1, w) if q == ax else (0, 0) for q in (0, 1)], mode='edge').cumsum(ax, dtype='float64'); a = ((np.take(p, range(2 * w + 1, p.shape[ax]), ax) - np.take(p, range(0, p.shape[ax] - 2 * w - 1), ax)) / (2 * w + 1)).astype('float32')
    return a
def skinlike(c): r, g, b = c[..., 0], c[..., 1], c[..., 2]; return (r > .16) & (r > g * 1.13) & (g > b * 1.02) & (r < g * 2.4)
def fix(i, c, o):
    n = c.shape[0]; m = np.asarray(Image.fromarray(o[..., 0].astype('float32')).resize((n, n), Image.BILINEAR)).copy(); v, u = (np.mgrid[0:n, 0:n] + .5) / n
    if i in CLEAN: m = m * np.max([(u > a) & (u < b) & (v > p) & (v < q) for a, b, p, q in CLEAN[i]], 0)
    for u0, u1, v0, v1, side in BAND.get(i, []):
        for mir in (0, 1):
            U = 1 - u if mir else u; box = (U > u0) & (U < u1) & (v > v0) & (v < v1) & skinlike(c); w = .02
            if side == 2: near = (v > v1) & (v < v1 + w) & (U > u0) & (U < u1) & (m > .9); edge = box & (v > v1 - w)
            else: near = (U < u0) & (U > u0 - w) & (v > v0) & (v < v1) & (m > .9); edge = box & (U < u0 + w)
            if near.sum() < 50 or edge.sum() < 50: print(i, 'nothing to match', near.sum(), edge.sum()); continue
            A = c[near].mean(0); B = c[edge].mean(0); L = c[box]; base = np.stack([blur(np.where(box, c[..., k], 0), n * .012) / np.maximum(blur(box.astype('float32'), n * .012), .05) for k in range(3)], -1)
            flat = c / np.maximum(base, .02); lf = np.stack([A] * 1) # keep the fine marks and a little of the slow shading
            slow = (base.mean(-1, keepdims=True) / max(.02, base[box].mean())) ** .4; t = np.clip(flat * lf * slow, 0, 1); c[box] = t[box]; m = np.maximum(m, box * 1.); print(i, 'band', side, mir, B.round(2), '->', A.round(2))
            if side == 2: s = np.exp(-((v - v1) / .004) ** 2)
            else: s = np.exp(-((U - u0) / .004) ** 2)
            s = s * (blur((box | near).astype('float32'), n * .003) > .7); sm = np.stack([blur(c[..., k], n * .004) for k in range(3)], -1); c[:] = c * (1 - s[..., None]) + sm * s[..., None]
    k = o.shape[0]; m0 = o[..., 0].copy(); M = np.asarray(Image.fromarray(m.astype('float32')).resize((k, k), Image.BOX)); new = (M > .5) & (m0 < .5)
    if new.any() and i in BAND: o[..., 1] = np.where(new, o[..., 1][m0 > .9].mean(), o[..., 1])
    o[..., 0] = M; return c, o
CHEST = {'lida': (.43, .57, .43, .55), 'citizen_05': (.45, .55, .49, .62), 'citizen_03': (.44, .56, .44, .54), 'citizen_01': (.465, .535, .45, .57)}
def fix_chest(i, c, o, hc, ho): # the skin in the neckline belongs to the body's sheet, the neck above it to the head's: one colour
    n = c.shape[0]; h = hc.shape[0]; m = np.asarray(Image.fromarray(o[..., 0].astype('float32')).resize((n, n), Image.BILINEAR)); v, u = (np.mgrid[0:n, 0:n] + .5) / n; a, b, p, q = CHEST[i]; box = (u > a) & (u < b) & (v > p) & (v < q) & (m > .5) & skinlike(c)
    mh = np.asarray(Image.fromarray(ho[..., 0].astype('float32')).resize((h, h), Image.BILINEAR)); vh, uh = (np.mgrid[0:h, 0:h] + .5) / h; low = (np.abs(uh - .5) < .06) & (mh > .9) & skinlike(hc) & (vh > .5); e = vh[low].max(); low &= vh > e - .05
    A = hc[low].mean(0); top = box & (v < v[box].min() + .03); B = c[top].mean(0); s = np.clip(blur(box, n * .002) * 2 - .6, 0, 1)[..., None]; print(i, 'chest', B.round(2), '->', A.round(2)); return c * (1 - s) + np.clip(c * A / B, 0, 1) * s, o
TONE = {'lida': (.70, .67, .69), 'citizen_05': (.71, .69, .71), 'citizen_03': (.80, .69, .62), 'citizen_01': (.83, .67, .59)} # what the drawn pictures still differed by, linear: the neck lies in the chin's shade, the body's sheet does not know it
def fix_tone(i, c, o):
    n = c.shape[0]; m = np.asarray(Image.fromarray(o[..., 0].astype('float32')).resize((n, n), Image.BILINEAR)); v, u = (np.mgrid[0:n, 0:n] + .5) / n; a, b, p, q = CHEST[i]; box = (u > a) & (u < b) & (v > p) & (v < q) & (m > .5) & skinlike(c); s = np.clip(blur(box, n * .002) * 2 - .6, 0, 1)[..., None]
    print(i, 'tone'); return c * (1 - s) + c * np.array(TONE[i]) ** (1 / 2.2) * s, o
def fix_hem(i, c, o): # the roof of the mouth lies against the neck's hem on the sheet and bled into it from a step away: a margin of skin between the two
    n = c.shape[0]; k = o.shape[0]; up = lambda a, q: np.asarray(Image.fromarray(a.astype('float32')).resize((q, q), Image.BILINEAR)); m = up(o[..., 0], n); v, u = (np.mgrid[0:n, 0:n] + .5) / n; skin = (m > .9) & skinlike(c) & (v > .5) & (v < .72) & (u < .24)
    w = blur(skin, n * .008); pad = (w > .02) & ~skin & (v > .55) & (v < .72) & (u < .22)
    for q in range(3): c[..., q] = np.where(pad, blur(np.where(skin, c[..., q], 0), n * .008) / np.maximum(w, .02), c[..., q])
    p = up(pad, k); o[..., 0] = np.maximum(o[..., 0], p); o[..., 1] = np.where(p > .5, o[..., 1][o[..., 0] > .9].mean(), o[..., 1]); print(i, 'hem'); return c, o
def fix_head(i, c, o): # the neck under the mouth's and the hair's corner of the sheet had been left out of the skin
    n = c.shape[0]; k = o.shape[0]; up = lambda a, q: np.asarray(Image.fromarray(a.astype('float32')).resize((q, q), Image.BILINEAR)); m = up(o[..., 0], n); v, u = (np.mgrid[0:n, 0:n] + .5) / n
    good = (m > .9) & ~((blur((m < .9).astype('float32') * skinlike(c), n * .004) > .02) & (v > .55)); cand = skinlike(c) & (c[..., 0] < c[..., 1] * 1.95) & ~good & (((u < .206) & (v > .565) & (v < .69)) | ((u > .652) & (u < (.735 if i == 'citizen_03' else 1)) & (v > .60) & (v < .765))); near = good & (v > .5); cand &= blur(c.mean(-1), n * .004) > .45 * np.median(c[near & skinlike(c)].mean(-1)) # not the hair that lies beside it
    for _ in range(int(n * .13)): # only what hangs together with the neck
        g = near.copy(); g[1:] |= near[:-1]; g[:-1] |= near[1:]; g[:, 1:] |= near[:, :-1]; g[:, :-1] |= near[:, 1:]; g &= cand | near
        if (g == near).all(): break
        near = g
    box = near & cand
    if box.sum() < 40: print(i, 'neck whole'); return c, o
    pure = good & (v > .5) & skinlike(c); W = blur(pure, n * .035); far = blur(pure, n * .10); wb = np.maximum(blur(box, n * .012), .02); out = c.copy()
    for q in range(3):
        T = np.where(W > .02, blur(np.where(pure, c[..., q], 0), n * .035) / np.maximum(W, .02), blur(np.where(pure, c[..., q], 0), n * .10) / np.maximum(far, .004)); B = blur(np.where(box, c[..., q], 0), n * .012) / wb; out[..., q] = np.where(box, np.clip(c[..., q] / np.maximum(B, .02), .6, 1.4) * T, c[..., q])
    e = blur(box, n * .008); s = np.clip(5 * e * (1 - e), 0, 1) * (blur(box | pure, n * .007) > .93); sm = np.stack([blur(out[..., q], n * .007) for q in range(3)], -1); c = out * (1 - s[..., None]) + sm * s[..., None]
    sk = up(box, k); g0 = o[..., 1][(o[..., 0] > .9) & (up(v, k) > .5)].mean(); o[..., 1] = o[..., 1] * (1 - sk) + g0 * sk; o[..., 0] = np.maximum(o[..., 0], sk); print(i, 'neck', round(box.mean() * 100, 2), '%'); return c, o
dry = sys.argv[sys.argv.index('--dry') + 1] if '--dry' in sys.argv else None
HEADS = sorted(f[:-4] for f in os.listdir(D) if f.endswith('.glb') and f != 'suit.glb')
for i, part in [(i, 'body') for i in sorted(set(BAND) | set(CLEAN))] + [(i, 'head') for i in HEADS] + [(i, 'chest') for i in CHEST] + [(i, 'hem') for i in HEADS] + [(i, 'tone') for i in TONE]:
    f = D + i + '.glb'; b = open(f, 'rb').read(); jl = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + jl]); o0 = 20 + jl + 8; V = j['bufferViews']; mt = next(m for m in j['materials'] if m['name'] == {'chest': 'body', 'tone': 'body', 'hem': 'head'}.get(part, part)); tag = part if part in ('chest', 'hem', 'tone') else 'skin'
    if mt.get('extras', {}).get(tag) and not dry: print(i, 'done before'); continue
    p = mt['pbrMetallicRoughness']; new = {}
    def img(t): x = j['textures'][t['index']]; k = x.get('source', x.get('extensions', {}).get('EXT_texture_webp', {}).get('source')); return j['images'][k]['bufferView']
    kc, ko = img(p['baseColorTexture']), img(p['metallicRoughnessTexture'])
    rd = lambda k: np.asarray(Image.open(io.BytesIO(b[o0 + V[k].get('byteOffset', 0):][:V[k]['byteLength']])).convert('RGB')).astype('float32') / 255
    if part == 'chest': hp = next(m for m in j['materials'] if m['name'] == 'head')['pbrMetallicRoughness']; c, o = fix_chest(i, rd(kc).copy(), rd(ko).copy(), rd(img(hp['baseColorTexture'])), rd(img(hp['metallicRoughnessTexture'])))
    else: c, o = {'body': fix, 'head': fix_head, 'hem': fix_hem, 'tone': fix_tone}[part](i, rd(kc).copy(), rd(ko).copy())
    for k, a, q in ((kc, c, 90), (ko, o, 88)):
        im = Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype('uint8')); s = io.BytesIO(); im.save(s, 'WEBP', quality=q, method=6); new[k] = s.getvalue()
        if dry: im.resize((1000, 1000)).save(f'{dry}/{i}_{part}_{"c" if k == kc else "o"}.jpg')
    if dry: continue
    out = bytearray(); moved = []
    for k, w in enumerate(V):
        for h in [w] + [e for e in [w.get('extensions', {}).get('EXT_meshopt_compression')] if e]:
            if h['buffer'] != 0: continue
            d = new.get(k) if h is w and k in new else b[o0 + h.get('byteOffset', 0):][:h['byteLength']]
            while len(out) % 4: out.append(0)
            h['byteOffset'] = len(out); h['byteLength'] = len(d); out += d
    while len(out) % 4: out.append(0)
    j['buffers'][0]['byteLength'] = len(out); mt.setdefault('extras', {})[tag] = 1; js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    r = struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(out)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(out), b'BIN\0') + out; open(f, 'wb').write(r); print(i, len(b) // 1024, '->', len(r) // 1024, 'KB')
