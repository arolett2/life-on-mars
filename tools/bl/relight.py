"""New light map for a finished set: same geometry, new places in the map, clean light. Runs on the graphics chip.
   node tools/bl/glbio.mjs dump assets/sets/X.glb DIR ; Blender -b -P tools/bl/lights.py -- X DIR/lights.json
   Blender -b -P tools/bl/relight.py -- DIR --zone X_lm.webp --size 4096 --spp 512 [--out folder] [--tune file.py]     (once per light map of the set)
   node tools/bl/glbio.mjs patch assets/sets/X.glb DIR assets/sets/X.glb
Why: the first maps spent half their texels on faces nobody sees, left 1 to 3 texels between neighbours (dark and bright rims on every edge) and let the black inside of walls and legs leak onto the floor round them.
 - islands keep their shape; dark (hidden) ones shrink to almost nothing, the rest grow to fill the map, with a gap of 4 texels
 - a second bake finds texels that sit inside other things (they see the backs of faces); those and the gaps are filled from the texels beside them"""
import sys, os, json, math, time
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
A = sys.argv[sys.argv.index('--') + 1:]; DIR = A[0]; opt = lambda k, d=None: A[A.index('--' + k) + 1] if '--' + k in A else d
import numpy as np, bpy, kit
from mathutils import Matrix
ZONE = opt('zone'); SIZE = int(opt('size', 4096)); SPP = int(opt('spp', 512)); OUT = opt('out', kit.SETS); T0 = time.time(); say = lambda *a: print(f'[relight {time.time() - T0:4.0f}s]', *a, flush=True)
G = json.load(open(DIR + '/geo.json')); B = np.memmap(DIR + '/geo.bin', np.uint8, 'r'); arr = lambda o, n, t=np.float32: np.frombuffer(B, t, n, o)
def srgb2lin(v): return np.where(v <= .04045, v / 12.92, ((v + .055) / 1.055) ** 2.4)
def lin2srgb(v): return np.where(v <= .0031308, v * 12.92, 1.055 * np.maximum(v, 0) ** (1 / 2.4) - .055)
def loadimg(f):
    i = bpy.data.images.load(f); i.colorspace_settings.name = 'Non-Color'; w, h = i.size; a = np.empty(w * h * 4, np.float32); i.pixels.foreach_get(a); bpy.data.images.remove(i); return a.reshape(h, w, 4)[::-1]  # row 0 = top = v 0 in glTF
kit.reset(); S = bpy.context.scene
# ---------------------------------------------------------------- read the set
def solid(m): return not m['name'].startswith('COL_')
mine = [i for i, m in enumerate(G) if m['lm'] == ZONE and 'uv1' in m]; rest = [i for i, m in enumerate(G) if solid(m) and i not in set(mine) and not m['name'].startswith('DYN_tram')]   # the tram drives: it must not leave a shadow where it was built
def paint(ids): # colour in the vertices, if the set keeps its paint there
    L_ = [arr(G[i]['col'], G[i]['n'] * G[i]['cn']).reshape(-1, G[i]['cn'])[:, :3] if 'col' in G[i] else np.ones((G[i]['n'], 3), np.float32) for i in ids]; return np.concatenate(L_) if any('col' in G[i] for i in ids) else None
def cat(ids, uv=None):
    P, N, I, K, U = [], [], [], [], []; o = 0; mats = {}
    for i in ids:
        m = G[i]; P.append(arr(m['pos'], m['n'] * 3).reshape(-1, 3)); N.append(arr(m['nor'], m['n'] * 3).reshape(-1, 3)); t = arr(m['idx'], m['ni'], np.uint32).reshape(-1, 3).astype(np.int64); I.append(t + o); K.append(np.full(len(t), mats.setdefault(m['mat'], len(mats)), np.int32)); o += m['n']
        if uv: U.append(arr(m['uv1'], m['n'] * 2).reshape(-1, 2))
    c = lambda L, w, t: np.concatenate(L) if L else np.zeros((0, w), t); return c(P, 3, np.float32), c(N, 3, np.float32), c(I, 3, np.int64), np.concatenate(K) if K else np.zeros(0, np.int32), np.concatenate(U) if U else None, list(mats)
P, N, I, K, UV, MN = cat(mine, True); say(ZONE, len(mine), 'meshes', len(P), 'vertices', len(I), 'triangles;', len(rest), 'others')
# ---------------------------------------------------------------- islands
lab = np.arange(len(P)); E = np.concatenate([I[:, [0, 1]], I[:, [1, 2]]])
while True:
    a, b = lab[E[:, 0]], lab[E[:, 1]]; lo = np.minimum(a, b); hi = np.maximum(a, b); q = lo != hi
    if not q.any(): break
    np.minimum.at(lab, hi[q], lo[q]); lab = lab[lab]; lab = lab[lab]
_, L = np.unique(lab, return_inverse=True); n = L.max() + 1
lo = np.full((n, 2), 9.); hi = -lo; np.minimum.at(lo, L, UV); np.maximum.at(hi, L, UV)
grid = np.full((1024, 1024), -1, np.int32); par = np.arange(n); order = np.argsort(-np.prod(hi - lo, 1))
for k in order: # rows of books lie on top of one another in one shared place: keep them together
    c = (lo[k] + hi[k]) / 2; g = grid[min(1023, int(c[1] * 1024)), min(1023, int(c[0] * 1024))]
    if g >= 0 and (lo[k] >= lo[g] - 2e-4).all() and (hi[k] <= hi[g] + 2e-4).all(): par[k] = g; continue
    x0, y0 = (lo[k] * 1024 + .5).astype(int); x1, y1 = (hi[k] * 1024 + .5).astype(int); grid[y0:y1, x0:x1] = k
_, par = np.unique(par, return_inverse=True); L = par[L]; n = L.max() + 1; lo = np.full((n, 2), 9.); hi = -lo; np.minimum.at(lo, L, UV); np.maximum.at(hi, L, UV)
TL = L[I[:, 0]]; aw = np.linalg.norm(np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]), axis=1) / 2; e1, e2 = UV[I[:, 1]] - UV[I[:, 0]], UV[I[:, 2]] - UV[I[:, 0]]; au = np.abs(e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]) / 2
AW, AU = np.bincount(TL, aw, n), np.bincount(TL, au, n); dens = np.sqrt(AU / np.maximum(AW, 1e-9)) # map widths per metre
old = loadimg((opt('old') or kit.SETS) + '/' + ZONE)[..., :3].max(-1); osz = old.shape[0]; R_ = np.random.default_rng(1); lit = np.zeros(n)
for _ in range(9):
    w = R_.dirichlet((1, 1, 1), len(I))[..., None]; q = (UV[I] * w).sum(1); v = old[np.clip((q[:, 1] * osz).astype(int), 0, osz - 1), np.clip((q[:, 0] * osz).astype(int), 0, osz - 1)]; np.maximum.at(lit, TL, v)
dark = lit < .035
boost = np.where(AW > 6, 1.35, np.where(AW > 1, 1.15, 1.0)) # floors, walls and doors carry the shadows people look at
boost = np.where(dark, .12, boost); dim = (hi - lo) * boost[:, None]
say(n, 'islands,', int(dark.sum()), 'hidden =', f'{(AU[dark].sum() / AU.sum()):.0%} of the used area')
def pack(s, place=False):
    w = np.maximum(np.ceil(dim * s * SIZE).astype(int) + 1, np.where(dark[:, None], 2, 3)); big = w.max(1) > 8; pad = np.where(big, 4, 2); r = w + pad[:, None]; rot = r[:, 1] > r[:, 0]; W = np.where(rot, r[:, 1], r[:, 0]); H = np.where(rot, r[:, 0], r[:, 1]); o = np.lexsort((-W, -H)); pos = np.zeros((n, 2), int)
    # shelves, each shelf filled with things of like height; the end of a shelf is topped up with stacks of small ones
    x = y = h = 0
    if W.max() > SIZE: return None
    for k in o:
        if x + W[k] > SIZE: y += h; x = h = 0
        if not h: h = H[k]
        if y + h > SIZE: return None
        pos[k] = x, y; x += W[k]
    return (w, pad, rot, pos) if place else True
a, b = .2, 6.
for _ in range(16):
    m = (a + b) / 2
    if pack(m): a = m
    else: b = m
w, pad, rot, pos = pack(a, True); px = np.median((dens * boost * a * SIZE)[(AW > 6) & ~dark]) if ((AW > 6) & ~dark).any() else 0; say(f'packed, scale {a:.2f}, large surfaces {100 / max(px, 1e-6):.1f} cm a texel, filled {(w.prod(1).sum() / SIZE ** 2):.0%}')
f = (UV - lo[L]) / np.maximum(hi - lo, 1e-9)[L]; f = np.where(rot[L][:, None], f[:, ::-1], f); inner = np.where(rot[:, None], w[:, ::-1], w); NUV = (pos[L] + (pad[L] // 2)[:, None] + .5 + f * (inner[L] - 1)) / SIZE
NAME = opt('as', ZONE) # a second picture (dusk) for the same places: --as other_lm.webp --same
if '--same' in A:
    u_ = np.fromfile(DIR + '/uv1.bin', '<u2').reshape(-1, 2) / 65535; o_ = 0; q = []
    for i, m in enumerate(G):
        if 'uv1' not in m: continue
        if m['lm'] == ZONE: q.append(u_[o_:o_ + m['n']])
        o_ += m['n']
    NUV = np.concatenate(q).astype(np.float64)
# ---------------------------------------------------------------- scene
C = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], np.float32) # game (x, y, z) -> Blender (x, -z, y)
def build(name, P, N, I, K, MN, uv=None, col=None):
    me = bpy.data.meshes.new(name); me.vertices.add(len(P)); me.vertices.foreach_set('co', (P @ C.T).astype(np.float32).ravel()); me.loops.add(I.size); me.loops.foreach_set('vertex_index', I.astype(np.int32).ravel()); me.polygons.add(len(I)); me.polygons.foreach_set('loop_start', np.arange(0, I.size, 3, dtype=np.int32)); me.polygons.foreach_set('loop_total', np.full(len(I), 3, np.int32)); me.polygons.foreach_set('material_index', K); me.polygons.foreach_set('use_smooth', np.ones(len(I), bool))
    if uv is not None: u = uv[I.ravel()].astype(np.float32); u[:, 1] = 1 - u[:, 1]; me.uv_layers.new(name='LM').data.foreach_set('uv', u.ravel())
    for m in MN: me.materials.append(material(m))
    if col is not None:
        a_ = me.color_attributes.new(name='Col', type='FLOAT_COLOR', domain='POINT'); a_.data.foreach_set('color', np.hstack([col, np.ones((len(col), 1), np.float32)]).astype(np.float32).ravel())
        for m in me.materials:
            nt_ = m.node_tree; b_ = nt_.nodes.get('Principled BSDF')
            if not b_ or nt_.nodes.get('VC'): continue
            v_ = nt_.nodes.new('ShaderNodeVertexColor'); v_.name = 'VC'; v_.layer_name = 'Col'; q_ = nt_.nodes.new('ShaderNodeVectorMath'); q_.operation = 'MULTIPLY'; q_.inputs[1].default_value = b_.inputs['Base Color'].default_value[:3]; nt_.links.new(v_.outputs[0], q_.inputs[0]); nt_.links.new(q_.outputs[0], b_.inputs['Base Color'])
    me.update(); me.normals_split_custom_set_from_vertices((N @ C.T).astype(np.float32)); o = bpy.data.objects.new(name, me); S.collection.objects.link(o); return o
TUNE = {}
if opt('tune'): exec(open(opt('tune')).read(), TUNE)
def material(m):
    x = kit.mat(m).copy(); x.name = m; alb = TUNE.get('ALBEDO', {}); b = x.node_tree.nodes.get('Principled BSDF')
    if b:
        for k, c in alb.items():
            if m.startswith(k): b.inputs['Base Color'].default_value = (*c, 1)
        b.inputs['Metallic'].default_value = 0; b.inputs['Specular IOR Level'].default_value = .3  # metal has no diffuse light of its own; as a grey it still passes light on
        if any(q in m for q in TUNE.get('UNLIT', ())) and m.startswith('emissive'): b.inputs['Emission Strength'].default_value = 0
        if m.startswith('emissive'): b.inputs['Emission Strength'].default_value *= TUNE.get('GLOW', 1)
    return x
O = build('zone', P, N, I, K, MN, NUV, paint(mine)); p2, n2, i2, k2, _, m2 = cat(rest); X = build('rest', p2, n2, i2, k2, m2, None, paint(rest)) if len(p2) else None
if os.path.exists(DIR + '/extra.npz'): # things that were in the first bake and not in the set: shells, ground, lit window panes
    z_ = np.load(DIR + '/extra.npz', allow_pickle=True)
    for k in range(int(z_['n'])):
        me = bpy.data.meshes.new('extra'); f_ = z_[f'F{k}']; me.from_pydata(z_[f'V{k}'].tolist(), [], f_.tolist())
        for m in z_[f'M{k}']: me.materials.append(material(str(m)))
        me.polygons.foreach_set('material_index', z_[f'K{k}'].astype(np.int32)); S.collection.objects.link(bpy.data.objects.new('extra', me))
J = json.load(open(opt('lights', DIR + '/lights.json'))); LL = J['lights']
if 'lamps' in TUNE: LL = TUNE['lamps'](LL)
for r in LL:
    d = bpy.data.lights.new('L', r['kind']); d.energy = r['power']; d.color = r['color']
    if r['kind'] == 'AREA': d.shape = r['shape']; d.size = r['size']; d.size_y = r['size_y']
    elif r['kind'] == 'SUN': d.angle = r['angle']
    else: d.shadow_soft_size = max(r['size'], .02)
    if r['kind'] == 'SPOT': d.spot_size = r['spot']; d.spot_blend = r['blend']
    o = bpy.data.objects.new('L', d); o.matrix_world = Matrix(r['M']); S.collection.objects.link(o)
kit.sky(J['sky'][0][:3], J['sky'][1])
if 'scene' in TUNE: TUNE['scene'](globals())
pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'METAL'; pr.get_devices()
for d in pr.devices: d.use = d.type == 'METAL'
S.cycles.device = 'GPU'; c = S.cycles; c.samples = SPP; c.use_adaptive_sampling = False; c.max_bounces = c.diffuse_bounces = 10; c.glossy_bounces = 2; c.transparent_max_bounces = 16; c.sample_clamp_indirect = 20; c.caustics_reflective = c.caustics_refractive = False; c.use_denoising = False
img = bpy.data.images.new('LM', SIZE, SIZE, float_buffer=True, alpha=True); img.colorspace_settings.name = 'Non-Color'
bpy.ops.object.select_all(action='DESELECT'); O.select_set(True); bpy.context.view_layer.objects.active = O
def bake(pf):
    for s in O.material_slots:
        nt = s.material.node_tree; n_ = nt.nodes.get('LMT') or nt.nodes.new('ShaderNodeTexImage'); n_.name = 'LMT'; n_.image = img; nt.nodes.active = n_
    bpy.ops.object.bake(type='DIFFUSE', pass_filter=pf, margin=0, use_clear=True); a = np.empty(SIZE * SIZE * 4, np.float32); img.pixels.foreach_get(a); return np.nan_to_num(a.reshape(SIZE, SIZE, 4)[::-1])
light = bake({'DIRECT', 'INDIRECT'}); say('light baked'); cover = light[..., 3] > .5
if any(o.type == 'LIGHT' and o.data.type == 'SUN' for o in S.objects): # the sun itself is drawn live, with real shadows: take its direct light out, keep what it bounces
    for o in list(S.objects):
        if o.type == 'LIGHT' and o.data.type != 'SUN': bpy.data.objects.remove(o)
    for m_ in bpy.data.materials:
        b_ = m_.node_tree and m_.node_tree.nodes.get('Principled BSDF')
        if b_: b_.inputs['Emission Strength'].default_value = 0
    keep_ = S.world.node_tree.nodes['Background'].inputs[1].default_value; S.world.node_tree.nodes['Background'].inputs[1].default_value = 0; c.samples = 128; light[..., :3] = np.maximum(light[..., :3] - bake({'DIRECT'})[..., :3], 0); say('direct sun taken out')
# where is a texel inside something? Every face glows on its back only
im = bpy.data.materials.new('inside'); im.use_nodes = True; nt = im.node_tree; nt.nodes.clear(); g = nt.nodes.new('ShaderNodeNewGeometry'); e = nt.nodes.new('ShaderNodeEmission'); df = nt.nodes.new('ShaderNodeBsdfDiffuse'); df.inputs[0].default_value = (.8, .8, .8, 1); mx = nt.nodes.new('ShaderNodeMixShader'); ou = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(g.outputs['Backfacing'], mx.inputs[0]); nt.links.new(df.outputs[0], mx.inputs[1]); nt.links.new(e.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], ou.inputs[0])
glass = bpy.data.materials.new('clear'); glass.use_nodes = True; glass.node_tree.nodes.clear(); t_ = glass.node_tree.nodes.new('ShaderNodeBsdfTransparent'); glass.node_tree.links.new(t_.outputs[0], glass.node_tree.nodes.new('ShaderNodeOutputMaterial').inputs[0])
for ob in (O, X):
    if ob:
        for s in ob.material_slots: s.material = glass if s.material.name.startswith(('glass', 'screen')) or 'fabric' in s.material.name or 'net=1' in s.material.name else im
for ob in list(S.objects):
    if ob.type == 'LIGHT': bpy.data.objects.remove(ob)
kit.sky((0, 0, 0), 0); c.samples = 48; c.max_bounces = c.diffuse_bounces = 0; back = bake({'DIRECT'})[..., 0]; ok = cover & (back < .35); say(f'covered {cover.mean():.0%}, inside something {(cover & ~ok).sum() / cover.sum():.0%}')
def fill(a, ok): # push and pull: each empty texel takes the mean of the nearest full ones
    A_, W_ = [np.where(ok[..., None], a, 0)], [ok.astype(np.float32)]
    while A_[-1].shape[0] % 2 == 0: x, y = A_[-1], W_[-1]; h_ = x.shape[0] // 2; xs = x.reshape(h_, 2, h_, 2, -1).sum((1, 3)); ys = y.reshape(h_, 2, h_, 2).sum((1, 3)); A_.append(xs / np.maximum(ys, 1e-6)[..., None] * (ys > 0)[..., None]); W_.append((ys > 0).astype(np.float32))
    r = np.where(W_[-1][..., None] > 0, A_[-1], a[ok].mean(0) if ok.any() else 0)
    for x, y in zip(A_[-2::-1], W_[-2::-1]):
        u = r.repeat(2, 0).repeat(2, 1)
        if x.shape[0] >= 8: p_ = np.pad(u, ((1, 1), (1, 1), (0, 0)), 'edge'); u = (p_[:-2, 1:-1] + p_[2:, 1:-1] + p_[1:-1, :-2] + p_[1:-1, 2:] + 2 * u) / 6
        r = np.where(y[..., None] > 0, x, u)
    return r
rgb = light[..., :3].copy()
def denoise(a): # Open Image Denoise through the compositor
    h_ = a.shape[0]; i = bpy.data.images.new('dn', h_, h_, float_buffer=True, alpha=False); i.colorspace_settings.name = 'Non-Color'; i.pixels.foreach_set(np.dstack([a[::-1], np.ones((h_, h_), np.float32)]).astype(np.float32).ravel()); f_ = f'{DIR}/dn_in.exr'; i.filepath_raw = f_; i.file_format = 'OPEN_EXR'; i.save(); bpy.data.images.remove(i); i = bpy.data.images.load(f_); i.colorspace_settings.name = 'Non-Color'
    s = bpy.data.scenes.new('dn'); s.render.engine = 'BLENDER_WORKBENCH'; s.camera = bpy.data.objects.new('c', bpy.data.cameras.new('c')); s.collection.objects.link(s.camera); s.render.resolution_x = s.render.resolution_y = h_; s.render.resolution_percentage = 100; s.use_nodes = True; nt = s.node_tree; nt.nodes.clear(); a_ = nt.nodes.new('CompositorNodeImage'); a_.image = i; b_ = nt.nodes.new('CompositorNodeDenoise'); b_.prefilter = 'NONE'; b_.use_hdr = True; o_ = nt.nodes.new('CompositorNodeComposite'); nt.links.new(a_.outputs[0], b_.inputs[0]); nt.links.new(b_.outputs[0], o_.inputs[0])
    s.view_settings.view_transform = 'Raw'; s.render.image_settings.file_format = 'OPEN_EXR'; s.render.image_settings.color_depth = '32'; s.render.filepath = f'{DIR}/dn_out.exr'; bpy.ops.render.render(write_still=True, scene=s.name); r = loadimg(f'{DIR}/dn_out.exr')[..., :3]; bpy.data.scenes.remove(s); return np.maximum(r, 0)
rgb = fill(rgb, ok); say('filled')
if '--raw' not in A: rgb = denoise(rgb); rgb = fill(rgb, ok); say('denoised')
if 'post' in TUNE: rgb = TUNE['post'](rgb, ok)
v = rgb[ok].max(-1); rng = float(max(np.percentile(v, 99.85), 1e-3)); say('range', round(rng, 3), 'median', np.median(v).round(4), 'p10', np.percentile(v, 10).round(4))
np.save(f'{DIR}/{NAME[:-5]}.npy', rgb.astype(np.float16)); x = np.clip(lin2srgb(np.clip(rgb / rng, 0, 1)) + (np.random.default_rng(3).random((SIZE, SIZE, 1)) - .5) / 255, 0, 1); o_ = bpy.data.images.new('w', SIZE, SIZE, alpha=False); o_.colorspace_settings.name = 'Non-Color'; o_.pixels.foreach_set(np.dstack([x[::-1], np.ones((SIZE, SIZE))]).astype(np.float32).ravel())
S.view_settings.view_transform = 'Raw'; o_.filepath_raw = f'{OUT}/{NAME}'; o_.file_format = 'WEBP'; o_.save(quality=int(opt('q', 93))); say(f'{OUT}/{NAME}', os.path.getsize(f'{OUT}/{NAME}') // 1024, 'KB')
# new coordinates, two bytes each, in the order of geo.json; zones baked earlier are kept
f_ = DIR + '/uv1.bin'; tot = sum(m['n'] for m in G if 'uv1' in m) * 4; U8 = np.fromfile(f_, np.uint8) if os.path.exists(f_) and os.path.getsize(f_) == tot else np.zeros(tot, np.uint8); off = 0
for m in G:
    if 'uv1' in m: m['uvo'] = off; off += m['n'] * 4
q = np.clip(np.round(NUV * 65535), 0, 65535).astype('<u2'); k = 0
for i in mine: m = G[i]; U8[m['uvo']:m['uvo'] + m['n'] * 4] = q[k:k + m['n']].view(np.uint8).ravel(); k += m['n']

if '--same' not in A: U8.tofile(f_); json.dump(G, open(DIR + '/geo.json', 'w'))
lj = DIR + '/lm.json'; Z = json.load(open(lj)) if os.path.exists(lj) else {}; Z[NAME] = {'file': NAME, 'range': rng}; json.dump(Z, open(lj, 'w')); say('done')
