"""Shared helpers for the four interiors of Novy Rassvet (bar, workshop, flat, archive).
World coordinates come from the city plan. Every visible mesh is NC_ (no collision); walls and furniture get simple COL_ boxes through col().
  with at(x, y, z, yaw): build around the origin, everything made inside is moved there
  bx / boxes: fast chamfered boxes whose rounded normals come for free; grain follows the longest side
  row=True: one lightmap island for a whole shelf of things (books, bins)
  Atlas: PIL pictures packed into assets/sets/<room>_art.webp, used through materials named slot~art=<file>"""
import faulthandler; faulthandler.dump_traceback_later(45, repeat=True)
import sys, os, json, math, random, inspect
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit; from kit import *
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
T0 = time.time(); R = random.Random(7); QUICK = '--quick' in sys.argv; STACK = [[]]; META = {}
_link = kit.link
def _mylink(o):
    if o.type == 'MESH' and not o.name.startswith(('COL_', 'DYN_', 'NC_')): o.name = 'NC_' + o.name
    _link(o); STACK[-1].append(o)
    if o.name.startswith('COL_'): o.hide_render = True
    return o
kit.link = _mylink
class at:
    def __init__(s, x=0, y=0, z=0, yaw=0, tilt=(0, 0)): s.M = Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(yaw), 4, 'Z') @ Euler((math.radians(tilt[0]), math.radians(tilt[1]), 0)).to_matrix().to_4x4()
    def __enter__(s): STACK.append([]); return STACK[-1]
    def __exit__(s, *a):
        L = STACK.pop()
        for o in L:
            try: o.matrix_world = s.M @ o.matrix_basis
            except ReferenceError: continue
        STACK[-1].extend(L)
class grab:
    """collect the objects made inside"""
    def __enter__(s): STACK.append([]); return STACK[-1]
    def __exit__(s, *a): L = STACK.pop(); STACK[-1].extend(L)

# ---------------------------------------------------------------- fast boxes
_S, _I, _N, _F, _A = [], [], [], [], []
def _topo():
    idx = {}
    for a in range(3):
        p, q = [i for i in range(3) if i != a]
        for s in (-1, 1):
            for u in (-1, 1):
                for v in (-1, 1):
                    S = [0, 0, 0]; S[a] = s; S[p] = u; S[q] = v; I = [1, 1, 1]; I[a] = 0; N = [0, 0, 0]; N[a] = s; idx[(a, tuple(S))] = len(_S); _S.append(S); _I.append(I); _N.append(N)
    def add(f, ax):
        P = [np.array(_S[i]) * (1 - .1 * np.array(_I[i])) for i in f]; n = np.cross(P[1] - P[0], P[2] - P[0]); c = sum(P) / len(P)
        _F.append(tuple(f if n @ c > 0 else f[::-1])); _A.append(ax)
    for a in range(3):
        p, q = [i for i in range(3) if i != a]
        for s in (-1, 1):
            f = []
            for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1)): S = [0, 0, 0]; S[a] = s; S[p] = u; S[q] = v; f.append(idx[(a, tuple(S))])
            add(f, a)
    for a in range(3): # edges run along a
        p, q = [i for i in range(3) if i != a]
        for u in (-1, 1):
            for v in (-1, 1):
                def S(k): s = [0, 0, 0]; s[a] = k; s[p] = u; s[q] = v; return tuple(s)
                add([idx[(p, S(-1))], idx[(p, S(1))], idx[(q, S(1))], idx[(q, S(-1))]], p)
    for x in (-1, 1):
        for y in (-1, 1):
            for z in (-1, 1): add([idx[(a, (x, y, z))] for a in range(3)], 0)
_topo(); _S, _I, _N = (np.array(x, float) for x in (_S, _I, _N))
GRAIN = {'wood_oak': 0, 'metal_brushed': 0, 'wood_panel': 1, 'aluminium': 0}
def _rm(r):
    if r is None or r == 0: return None
    return np.array(Euler([math.radians(a) for a in ((0, 0, r) if isinstance(r, (int, float)) else r)]).to_matrix())
_n = [0]
def boxes(items, material, row=False, world=False, lm=None, uvrect=None, plain=False, name='b'):
    """items: (size, loc[, rot[, bevel]]). uvrect(i) -> (u0,v0,u1,v1, tu,tv) maps the -Y face to an atlas rect and every other face to the point (tu,tv)"""
    g = GRAIN.get(material.split('@')[0].split('~')[0]); V, F, N, UV = [], [], [], []; k = 0; mn = np.full(3, 1e9); mx = -mn
    for i, it in enumerate(items):
        size = np.array(it[0], float); loc = np.array(it[1], float); rot = _rm(it[2]) if len(it) > 2 else None; b = it[3] if len(it) > 3 and it[3] is not None else .006; b = min(b, size.min() * .3); h = size / 2
        b = 0 if plain else b; P = _S * (h - b * _I); W = P @ rot.T if rot is not None else P; W = W + loc; NN = _N @ rot.T if rot is not None else _N; mn = np.minimum(mn, W.min(0)); mx = np.maximum(mx, W.max(0)); V.append(W); N.append(NN)
        off = np.array([R.random() * 3, R.random() * 3]); long = int(size.argmax()); r = uvrect(i) if uvrect else None
        for f, a in zip(_F[:6] if plain else _F, _A):
            if row and _N[f[0]][1] > .5 and a == 1: continue
            F.append([j + k for j in f]); p, q = [j for j in range(3) if j != a]
            if g is not None: gr = long if long != a else (p if size[p] > size[q] else q); ot = p if gr == q else q; uu, vv = (gr, ot) if g == 0 else (ot, gr)
            else: uu, vv = p, q
            front = a == 1 and _N[f[0]][1] < -.5
            for j in f:
                if r: UV.append((r[0] + (P[j][0] / size[0] + .5) * (r[2] - r[0]), r[1] + (P[j][2] / size[2] + .5) * (r[3] - r[1])) if front else (r[4], r[5]))
                elif world: UV.append((W[j][uu], W[j][vv]))
                else: UV.append((P[j][uu] + off[0], P[j][vv] + off[1]))
        k += 24
    V = np.concatenate(V); N = np.concatenate(N)
    if 0:
        V = np.concatenate([V, [[mn[0], mx[1], mn[2]], [mx[0], mx[1], mn[2]], [mx[0], mx[1], mx[2]], [mn[0], mx[1], mx[2]]]]); N = np.concatenate([N, [[0, -1, 0]] * 4]); F.insert(0, [k, k + 1, k + 2, k + 3]); UV = [(0, 0)] * 4 + UV
    me = bpy.data.meshes.new(name); me.from_pydata(V.tolist(), [], F); me.polygons.foreach_set('use_smooth', [True] * len(F)); me.normals_split_custom_set_from_vertices(N.tolist())
    me.uv_layers.new(name='UVMap').data.foreach_set('uv', np.array(UV, float).ravel()); me.materials.append(mat(material)); o = kit.link(bpy.data.objects.new(name, me))
    if row: o['lmrow'] = 1
    if lm: o['lmscale'] = lm
    elif not row and max(mx - mn) < .11: o['nolm'] = 1
    return o
def bx(size, loc, material, rot=0, b=.006, **k): return boxes([(size, loc, rot, b)], material, **k)
def col(size, loc, rot=0):
    x, y, z = [s / 2 for s in size]; me = bpy.data.meshes.new('COL_c'); v = np.array([(-x, -y, -z), (x, -y, -z), (x, y, -z), (-x, y, -z), (-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)]); r = _rm(rot); v = v @ r.T if r is not None else v
    me.from_pydata((v + np.array(loc)).tolist(), [], [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]); return kit.link(bpy.data.objects.new('COL_c', me))
def ln(o, k=None):
    if k is None: o['nolm'] = 1
    else: o['lmscale'] = k
    return o

def lat(profile, loc, material, seg=24, rot=0, arc=360, sharp=35, lm=None):
    """lathe with poles merged and unrolled UVs. profile (r,z) bottom outside to top; normals point out for increasing z"""
    if profile[0][0] > 1e-6 and abs(profile[0][0] - profile[-1][0]) < 1e-6 and profile[0] != profile[-1]: profile = [*profile, profile[0]] # rings are closed
    full = arc == 360; m = seg if full else seg + 1; V, ids = [], []
    for r, z in profile:
        if r < 1e-6: ids.append([len(V)] * (m + 1)); V.append((0, 0, z))
        else: s = len(V); ids.append([s + (i % m) for i in range(m + 1)]); V += [(r * math.cos(math.radians(arc) * i / seg), r * math.sin(math.radians(arc) * i / seg), z) for i in range(m)]
    F, UV = [], []; d = [0]; rr = max(r for r, _ in profile)
    for (r0, z0), (r1, z1) in zip(profile, profile[1:]): d.append(d[-1] + math.hypot(r1 - r0, z1 - z0))
    o1, o2 = R.random() * 3, R.random() * 3; gv = GRAIN.get(material.split('@')[0].split('~')[0]) == 0
    for i in range(seg):
        for j in range(len(profile) - 1):
            q = [(ids[j][i], i, j), (ids[j][i + 1], i + 1, j), (ids[j + 1][i + 1], i + 1, j + 1), (ids[j + 1][i], i, j + 1)]; f = []
            for a in q:
                if a[0] not in [b[0] for b in f]: f.append(a)
            if len(f) < 3: continue
            F.append([a[0] for a in f])
            if gv is not None and rr > .15 and material.startswith('wood') and abs(profile[j][1] - profile[j + 1][1]) < .02: UV += [(V[a[0]][0] + o1, V[a[0]][1] + o2) for a in f]; continue
            for _, a, b in f: u, v = math.radians(arc) * a / seg * rr + o1, d[b] + o2; UV.append((v, u) if gv else (u, v))
    me = bpy.data.meshes.new('l'); me.from_pydata(V, [], F); me.uv_layers.new(name='UVMap').data.foreach_set('uv', np.array(UV).ravel()); me.materials.append(mat(material)); me.polygons.foreach_set('use_smooth', [True] * len(F)); me.set_sharp_from_angle(angle=math.radians(sharp))
    o = kit.link(bpy.data.objects.new('l', me)); o.location = loc
    if rot: o.rotation_euler = [math.radians(a) for a in ((0, 0, rot) if isinstance(rot, (int, float)) else rot)]
    if lm: o['lmscale'] = lm
    elif max(rr * 2, profile[-1][1] - profile[0][1]) < .11 or material.startswith('glass'): o['nolm'] = 1
    return o
def C(r, h, loc, material, rot=0, seg=20, r2=None, b=.004, **k):
    r2 = r if r2 is None else r2; b = min(b, h * .3, r * .3, max(r2, .001) * .5); return lat([(0, 0), (r - b, 0), (r, b), (r2, h - b), (r2 - b, h), (0, h)], loc, material, seg, rot, **k)
def tube(pts, r, material, sides=8, bend=.05, lm=None):
    o = kit.pipe('p', pts, r, material, sides=sides, bend=bend)
    if lm: o['lmscale'] = lm
    elif r < .012: o['nolm'] = 1
    return o
def wire(a, b, sag, r=.004, material='rubber', n=10): return ln(kit.cable('w', a, b, sag, r, material, n))
def sheet(fn, nu, nv, material, both=True, uv=None, lm=None, smooth=True):
    """surface fn(u,v in 0..1) -> xyz; uv defaults to metres"""
    P = [fn(i / nu, j / nv) for j in range(nv + 1) for i in range(nu + 1)]; W = nu + 1; F = [(j * W + i, j * W + i + 1, (j + 1) * W + i + 1, (j + 1) * W + i) for j in range(nv) for i in range(nu)]
    lu = [0]; lv = [0]
    for i in range(nu): lu.append(lu[-1] + math.dist(P[i], P[i + 1]))
    for j in range(nv): lv.append(lv[-1] + math.dist(P[j * W], P[(j + 1) * W]))
    def U(i): a, b = i % W, i // W; return uv(a / nu, b / nv) if uv else (lu[a], lv[b])
    fs = list(F)
    if both: # the back sheet sits 2.5 mm behind the front, otherwise each shadows the other
        n = len(P); A_ = np.array(P, float); N_ = np.zeros_like(A_); q = np.array(F); c_ = np.cross(A_[q[:, 2]] - A_[q[:, 0]], A_[q[:, 3]] - A_[q[:, 1]])
        for k_ in range(4): np.add.at(N_, q[:, k_], c_)
        N_ /= np.maximum(np.linalg.norm(N_, axis=1, keepdims=True), 1e-9); P = P + (A_ - N_ * .0025).tolist(); fs += [tuple(n + i for i in f[::-1]) for f in F]
    L = [U(i % (W * (nv + 1))) for f in fs for i in f]
    me = bpy.data.meshes.new('s'); me.from_pydata(P, [], fs); me.uv_layers.new(name='UVMap').data.foreach_set('uv', np.array(L, float).ravel()); me.materials.append(mat(material)); me.polygons.foreach_set('use_smooth', [smooth] * len(fs)); o = kit.link(bpy.data.objects.new('s', me))
    if lm: o['lmscale'] = lm
    return o

# ---------------------------------------------------------------- shell
def wall(p0, p1, z0, z1, material, holes=(), depth=.3, reveal=None, thick=.3, lm=None, solid=True):
    """inner face from p0 to p1 (the room is on the left), holes (s0, s1, za, zb) with reveals going outwards"""
    p0, p1 = np.array(p0, float), np.array(p1, float); L = np.linalg.norm(p1 - p0); d = (p1 - p0) / L; n = np.array([-d[1], d[0]])
    xs = sorted({0, L, *[h[0] for h in holes], *[h[1] for h in holes]}); zs = sorted({z0, z1, *[h[2] for h in holes], *[h[3] for h in holes]}); V, F = [], []; P = lambda s, z, o=0: (*(p0 + d * s - n * o), z)
    inh = lambda a, b: any(h[0] - 1e-6 < a < h[1] + 1e-6 and h[2] - 1e-6 < b < h[3] + 1e-6 for h in holes)
    def q(a, b, c, e, L_): k = len(L_[0]); L_[0].extend([a, b, c, e]); L_[1].append((k + 3, k + 2, k + 1, k))
    M = ([], [])
    for a, b in zip(xs, xs[1:]):
        for c, e in zip(zs, zs[1:]):
            if inh((a + b) / 2, (c + e) / 2): continue
            q(P(a, c), P(a, e), P(b, e), P(b, c), M)
            if solid: m = p0 + d * (a + b) / 2 - n * thick / 2; col((b - a, thick, e - c), (m[0], m[1], (c + e) / 2), math.degrees(math.atan2(d[1], d[0])))
    o = kit.mesh('wall', M[0], [f[::-1] for f in M[1]], material); r = ([], [])
    for a, b, c, e in holes:
        q(P(a, c), P(a, e), P(a, e, depth), P(a, c, depth), r); q(P(b, c, depth), P(b, e, depth), P(b, e), P(b, c), r); q(P(a, e), P(b, e), P(b, e, depth), P(a, e, depth), r)
        if c > z0 + .01: q(P(a, c, depth), P(b, c, depth), P(b, c), P(a, c), r)
    if holes: kit.mesh('reveal', r[0], [f[::-1] for f in r[1]], reveal or material)
    if lm: o['lmscale'] = lm
    return o
def slab(x0, y0, x1, y1, z, material, up=True, th=.2, solid=True, cut_=None, lm=None):
    """floor (up) or ceiling (down) face. cut_: list of rects left open"""
    xs = sorted({x0, x1, *[c for r in cut_ or [] for c in (r[0], r[2])]}); ys = sorted({y0, y1, *[c for r in cut_ or [] for c in (r[1], r[3])]}); V, F = [], []
    for a, b in zip(xs, xs[1:]):
        for c, e in zip(ys, ys[1:]):
            if any(r[0] < (a + b) / 2 < r[2] and r[1] < (c + e) / 2 < r[3] for r in cut_ or []): continue
            k = len(V); V += [(a, c, z), (b, c, z), (b, e, z), (a, e, z)]; F.append((k, k + 1, k + 2, k + 3) if up else (k + 3, k + 2, k + 1, k))
            if solid: col((b - a, e - c, th), ((a + b) / 2, (c + e) / 2, z + (-th / 2 if up else th / 2)))
    o = kit.mesh('slab', V, F, material)
    if lm: o['lmscale'] = lm
    return o
def lamp(loc, power, color=(1, .72, .42), size=.05, rt=True, kind='POINT', **k):
    """bake light, and an entry for the matching real-time highlight"""
    o = light(kind, loc, power, color, size, **k)
    if rt: o['rt'] = float(rt)
    return o
def pt(name, loc, yaw=0): return marker(name, loc, yaw)
def dec(kind, loc, w, h=None, turn=0, a=.6, wall=None):
    """dirt, wear and contact shadow for interiors_dress.js. World coordinates; wall = the same yaw as at() and framed(), None lies flat"""
    META.setdefault('decals', []).append([kind, [round(loc[0], 3), round(loc[2], 4), round(-loc[1], 3)], w, h or w, turn, a, wall])
def dyn(name, objs, origin):
    """join into one movable node with a pivot marker piv_<name>"""
    bpy.context.view_layer.update(); bpy.ops.object.select_all(action='DESELECT'); objs = [o for o in objs if o.type == 'MESH' and not o.name.startswith('COL_')]
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1: bpy.ops.object.join()
    j = bpy.context.view_layer.objects.active; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); j.name = 'DYN_' + name
    for S in STACK: S[:] = [o for o in S if _alive(o)]
    S = STACK[-1]
    pt('piv_' + name, origin); return j
def _alive(o):
    try: o.name; return True
    except ReferenceError: return False

# ---------------------------------------------------------------- pictures
FD = '/usr/share/fonts/truetype/'; FONTS = {'sans': FD + 'liberation/LiberationSans-Bold.ttf', 'reg': FD + 'liberation/LiberationSans-Regular.ttf', 'serif': FD + 'liberation/LiberationSerif-Regular.ttf', 'serifb': FD + 'liberation/LiberationSerif-Bold.ttf', 'hand': FD + 'freefont/FreeSerifBoldItalic.ttf', 'ital': FD + 'liberation/LiberationSerif-Italic.ttf', 'mono': FD + 'liberation/LiberationMono-Bold.ttf', 'narrow': FD + 'dejavu/DejaVuSans-Bold.ttf'}
def font(k, s): return ImageFont.truetype(FONTS[k], int(s))
def noise(w, h, cell, seed=0, oct=4):
    g = np.random.default_rng(seed); a = np.zeros((h, w)); am = 1; t = 0
    for i in range(oct):
        c = max(1, cell / 2 ** i); n = g.random((max(2, int(h / c) + 2), max(2, int(w / c) + 2))); a += am * np.asarray(Image.fromarray(n.astype(np.float32)).resize((w, h), Image.BICUBIC)); t += am; am *= .5
    return a / t
def aged(im, amt=.25, seed=1, spots=True):
    a = np.asarray(im.convert('RGB')).astype(float); h, w = a.shape[:2]; n = noise(w, h, max(w, h) / 3, seed); y, x = np.mgrid[0:h, 0:w]; e = np.minimum(np.minimum(x, w - x) / w, np.minimum(y, h - y) / h); k = 1 - amt * (.5 * n + .8 * np.exp(-e * 18)); a = a * k[..., None] * np.array([1, 1 - amt * .10, 1 - amt * .25]); g = np.random.default_rng(seed).normal(0, 3, (h, w, 1)); return Image.fromarray(np.clip(a + g, 0, 255).astype(np.uint8))
def text(d, xy, s, f, fill, anchor='mm', sp=0):
    if not sp: return d.text(xy, s, font=f, fill=fill, anchor=anchor)
    w = sum(d.textlength(c, font=f) + sp for c in s) - sp; x = xy[0] - (w / 2 if anchor[0] == 'm' else 0)
    for c in s: d.text((x, xy[1]), c, font=f, fill=fill, anchor='l' + anchor[1]); x += d.textlength(c, font=f) + sp
def poster(w, h, bg, lines, art=None, seed=1, age=.3):
    im = Image.new('RGB', (w, h), bg); d = ImageDraw.Draw(im)
    if art: art(im, d, w, h)
    for y, s, k, sz, fill in lines: text(d, (w / 2, h * y), s, font(k, sz * h), fill)
    return aged(im, age, seed)
def rising_sun(im, d, w, h, cy=.55, r=.2, sun='#f0b040', ray='#c8482c', ground='#5a2a20'):
    c = (w / 2, h * cy)
    for i in range(24):
        a = math.pi * 2 * i / 24; b = a + math.pi / 24; L = max(w, h) * 1.5; d.polygon([c, (c[0] + L * math.cos(a), c[1] + L * math.sin(a)), (c[0] + L * math.cos(b), c[1] + L * math.sin(b))], fill=ray)
    d.ellipse([c[0] - r * w, c[1] - r * w, c[0] + r * w, c[1] + r * w], fill=sun); y = h * (cy + .06); d.polygon([(0, y + h * .05), (w * .2, y - h * .02), (w * .3, y + h * .03), (w * .7, y + h * .03), (w * .8, y - h * .02), (w, y + h * .05), (w, h), (0, h)], fill=ground)
def photo(w, h, kind='crew', n=5, seed=1, sepia=True):
    """old black and white print: soft figures, real tonal range, grain, white border"""
    g = random.Random(seed); S = 2; W, H = w * S, h * S; a = noise(W, H, W / 2, seed) * 40 + np.linspace(150, 205, H)[:, None]; im = Image.fromarray(a.astype(np.uint8)); d = ImageDraw.Draw(im); hz = int(H * .62)
    if kind in ('crew', 'landing'):
        hill = [(0, hz)] + [(W * i / 14, hz - H * (.03 + .09 * g.random())) for i in range(15)] + [(W, hz)]; d.polygon(hill, fill=132); d.rectangle([0, hz, W, H], fill=112)
        for _ in range(70): x, y, r = g.random() * W, hz + (H - hz) * g.random() ** 1.5, g.random() * 9 * S; d.ellipse([x, y, x + r * 2, y + r], fill=g.choice((78, 92, 130)))
    else:
        d.rectangle([0, 0, W, H], fill=95)
        for i in range(9): x = W * i / 9; d.rectangle([x, 0, x + W / 40, H], fill=g.choice((75, 110)))
        d.rectangle([0, int(H * .8), W, H], fill=70)
    def lander(cx, by, s):
        d.polygon([(cx - s * .5, by - s * .5), (cx + s * .5, by - s * .5), (cx + s * .32, by - s * 1.25), (cx - s * .32, by - s * 1.25)], fill=205); d.polygon([(cx + s * .1, by - s * .5), (cx + s * .5, by - s * .5), (cx + s * .32, by - s * 1.25), (cx + s * .12, by - s * 1.25)], fill=120)
        for x in (-.75, -.3, .3, .75): d.line([(cx + x * .5 * s, by - s * .5), (cx + x * s, by)], fill=55, width=int(s * .05) + 1); d.ellipse([cx + x * s - s * .08, by - s * .03, cx + x * s + s * .08, by + s * .03], fill=50)
        d.ellipse([cx - s * .12, by - s * 1.05, cx + s * .1, by - s * .83], fill=35); d.line([(cx, by - s * 1.25), (cx + s * .1, by - s * 1.7)], fill=70, width=3)
    def person(x, by, s, suit):
        k = 225 if suit else g.choice((60, 85, 150)); d.ellipse([x - s * .19, by - s * .99, x + s * .19, by - s * .62], fill=k if suit else g.choice((168, 180)))
        if suit: d.ellipse([x - s * .13, by - s * .92, x + s * .13, by - s * .70], fill=40); d.ellipse([x - s * .09, by - s * .89, x - s * .02, by - s * .82], fill=200)
        else: d.pieslice([x - s * .19, by - s * 1.02, x + s * .19, by - s * .62], 180, 360, fill=40)
        d.rounded_rectangle([x - s * .24, by - s * .66, x + s * .24, by - s * .2], s * .1, fill=k); d.rounded_rectangle([x + s * .04, by - s * .64, x + s * .24, by - s * .2], s * .08, fill=int(k * .72)); d.rectangle([x - s * .2, by - s * .24, x - s * .02, by], fill=int(k * .85)); d.rectangle([x + s * .03, by - s * .24, x + s * .2, by], fill=int(k * .6)); d.rounded_rectangle([x - s * .36, by - s * .62, x - s * .22, by - s * .25], s * .06, fill=int(k * .9)); d.rounded_rectangle([x + s * .22, by - s * .62, x + s * .35, by - s * .25], s * .06, fill=int(k * .6)); d.ellipse([x - s * .1, by - s * .03, x + s * .7, by + s * .05], fill=70)
    if kind == 'landing':
        lander(W * .2, hz + H * .06, H * .28); lander(W * .82, hz + H * .05, H * .26)
        for i in range(4): person(W * (.36 + .095 * i), H * (.86 + .015 * (i % 2)), H * .32, True)
    else:
        if kind == 'crew' and g.random() < .7: lander(W * g.choice((.2, .8)), hz + H * .05, H * .3)
        for i in range(n): person(W * (.5 + (i - (n - 1) / 2) * .8 / max(n, 3)), H * (.93 + .02 * g.random()), H * (.5 + .05 * g.random()), kind == 'crew')
    im = im.filter(ImageFilter.GaussianBlur(1.6 * S)).resize((w, h), Image.LANCZOS); a = np.asarray(im).astype(float); a = (a - 128) * 1.25 + 122 + np.random.default_rng(seed).normal(0, 9, a.shape); y, x = np.mgrid[0:h, 0:w]; a *= 1 - .35 * (((x / w - .5) ** 2 + (y / h - .5) ** 2) * 2); a = np.clip(a, 12, 245) / 255; t = np.stack([a ** .95, a ** 1.05 * .96, a ** 1.2 * .86], -1) if sepia else np.stack([a] * 3, -1); im = Image.fromarray((t * 255).astype(np.uint8)); b = max(6, w // 28); f = Image.new('RGB', (w, h), '#e8dfc8'); f.paste(im.resize((w - 2 * b, h - 2 * b)), (b, b)); return f
def document(w, h, head, lines=22, bg='#e9e2cf', seed=1, stamp=None, sub=None, hand=False):
    im = Image.new('RGB', (w, h), bg); d = ImageDraw.Draw(im); g = random.Random(seed); y = h * .08
    for s in [head] if isinstance(head, str) else head: text(d, (w / 2, y), s, font('serifb', min(h * .055, w * 1.5 / max(len(s), 6))), '#2a221c'); y += h * .06
    if sub: text(d, (w / 2, y), sub, font('ital', h * .03), '#4a3a30'); y += h * .05
    words = 'купол смена кислород вода почта Земля завод сектор график ремонт дом люди рассвет город рейс шлюз архив товарищи план хлеб свет труба насос'.split(); f = font('hand' if hand else 'serif', h * .026)
    st = (h * .93 - y) / lines
    for i in range(lines):
        x = w * .09; e = w * (.91 if g.random() < .8 else .6)
        while True:
            t = g.choice(words); L = d.textlength(t + ' ', font=f)
            if x + L > e: break
            d.text((x, y), t, font=f, fill='#26304a' if hand else '#38302a'); x += L
        y += st
    if stamp: c = Image.new('L', (w, h), 0); k = ImageDraw.Draw(c); k.ellipse([w * .55, h * .74, w * .55 + h * .18, h * .92], outline=190, width=max(2, w // 120)); text(k, (w * .55 + h * .09, h * .83), stamp, font('sans', h * .022), 190); im.paste(Image.new('RGB', (w, h), '#8a2f3c'), (0, 0), c.rotate(8, center=(w * .7, h * .8)))
    return aged(im, .22, seed)
class Atlas:
    def __init__(s, name, size=2048): s.name = name; s.size = size; s.im = {}; s.r = {}
    def add(s, k, im): s.im[k] = im.convert('RGB'); return s
    def pack(s):
        A = Image.new('RGB', (s.size, s.size), '#777'); x = y = 0; rh = 0; p = 4
        for k, im in sorted(s.im.items(), key=lambda t: -t[1].height):
            w, h = im.size
            if x + w + 2 * p > s.size: x = 0; y += rh; rh = 0
            if y + h + 2 * p > s.size: raise SystemExit('atlas full at ' + k)
            A.paste(im.resize((w + 2 * p, h + 2 * p)), (x, y)); A.paste(im, (x + p, y + p)); s.r[k] = ((x + p + .5) / s.size, 1 - (y + p + h - .5) / s.size, (x + p + w - .5) / s.size, 1 - (y + p + .5) / s.size); x += w + 2 * p; rh = max(rh, h + 2 * p)
        f = f'{SETS}/{s.name}.webp'; A.save(f, quality=86, method=4); print('[atlas]', s.name, len(s.im), 'pictures, used', y + rh, 'of', s.size, os.path.getsize(f) // 1024, 'KB'); return s
    def mat(s, slot='paper', opt=''): return f'{slot}~art={s.name}{"," + opt if opt else ""}'
    def quad(s, k, w, h, loc, rot=0, slot='paper', opt='scale=.4', curl=0, lm=None):
        """picture facing -Y (yaw turns it), centred at loc"""
        u0, v0, u1, v1 = s.r[k]; uv = lambda a, b: (u0 + a * (u1 - u0), v0 + b * (v1 - v0)); g = R.random() * 6
        with at(*loc, 0):
            with grab() as L: o = sheet(lambda a, b: ((a - .5) * w, -curl * (abs(a - .5) * 2) ** 3 * (1 if b < .5 else .4) * math.cos(g), (b - .5) * h), 6 if curl else 1, 4 if curl else 1, s.mat(slot, opt), both=False, uv=uv, lm=lm)
        rr = (0, 0, rot) if isinstance(rot, (int, float)) else rot; o.matrix_world = Matrix.Translation(loc) @ Euler([math.radians(a) for a in rr]).to_matrix().to_4x4()
        if (max(w, h) < .16 and lm is None) or slot == 'emissive': o['nolm'] = 1
        return o
    def framed(s, k, w, h, loc, yaw=0, frame='wood_panel', t=.022, glass=True):
        with at(*loc, yaw):
            s.quad(k, w, h, (0, -.012, 0), 0, 'paper', 'rough=.34,scale=.4,n=.15'); f = t; boxes([((w + 2 * f, .026, f), (0, -.013, h / 2 + f / 2)), ((w + 2 * f, .026, f), (0, -.013, -h / 2 - f / 2)), ((f, .026, h), (-w / 2 - f / 2, -.013, 0)), ((f, .026, h), (w / 2 + f / 2, -.013, 0))], frame, lm=.6)
            if 0: ln(kit.mesh('g', [(-w / 2, -.018, -h / 2), (w / 2, -.018, -h / 2), (w / 2, -.018, h / 2), (-w / 2, -.018, h / 2)], [(0, 1, 2, 3)], 'glass~opacity=.03'))
def rect_uv(r, k): return (r[0], r[1], r[2], r[3], r[0] + (r[2] - r[0]) * .5, r[1] + (r[3] - r[1]) * .02)

# ---------------------------------------------------------------- book spines (shared texture)
CW, CH = 48, 384
def spines():
    f = f'{SETS}/int_spines.webp'; cols = ['#5e1f1a', '#2c3b2a', '#1f2c40', '#6b4a22', '#3a2618', '#7a6a4c', '#8a7f68', '#46201f', '#26302f', '#7d5528', '#b0a282', '#554a3c', '#334a52', '#6c2a22']; g = random.Random(3); W = 2048; n = W // CW; im = Image.new('RGB', (W, 1024), '#cfc3a2'); d = ImageDraw.Draw(im)
    T = 'ГИДРОПОНИКА|РЕЛЬЕФ МАРСА|ТОМ I|ТОМ II|ТОМ III|СМЕНЫ 1981|СМЕНЫ 1979|ЛАВОВЫЕ ТРУБЫ|ПУШКИН|ЧЕХОВ|ТОЛСТОЙ|КИСЛОРОД|ШАХМАТЫ|РАДИО|АТЛАС|ГЕОЛОГИЯ|ПИСЬМА|ЖУРНАЛ 1974|ЖУРНАЛ 1975|СЕЛЕНОЛОГИЯ|КУЛИНАРИЯ|МЕХАНИКА|ТЕПЛО И СВЕТ|ОТЧЁТ 1986|ПЕРЕПИСЬ|РОЖДЕНИЯ|ВОДА|БЕТОН|СТИХИ|СКАЗКИ'.split('|')
    for r in range(2):
        for i in range(n):
            x, y = i * CW, r * CH; c = g.choice(cols); d.rectangle([x, y, x + CW - 1, y + CH - 1], fill=c); L = Image.new('RGB', (CH, CW), c); k = ImageDraw.Draw(L); gold = g.choice(('#c9a24e', '#d8cfb4', '#c9a24e', '#1c1712' if c in ('#b0a282', '#8a7f68', '#7a6a4c') else '#d8cfb4')); s = g.random()
            for p in ([.06, .09, .88, .92] if s < .5 else [.12, .80, .82, .84] if s < .8 else []): k.rectangle([CH * p, 0, CH * p + g.choice((2, 4)), CW], fill=gold)
            if s > .35 and s < .7: k.rectangle([CH * .22, 0, CH * .62, CW], fill=g.choice(('#2a1a14', '#16202c', '#5a1c18')))
            t = g.choice(T); fs = min(CW * .62, CH * .62 / max(len(t), 4) * 1.45); text(k, (CH * .43, CW * .48), t, font(g.choice(('serifb', 'sans', 'serif')), fs), gold)
            a = np.asarray(L.rotate(90, expand=True)).astype(float); sh = 1 - .45 * (np.abs(np.linspace(-1, 1, CW)) ** 3); a = a * sh[None, :, None] * (.82 + .3 * noise(CW, CH, 30, i + 99 * r))[..., None]; im.paste(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)), (x, y))
    # third band: tape canister and archive box labels; bottom: page edges
    y = 2 * CH
    for i in range(n // 2):
        x = i * CW * 2; w = CW * 2; c = g.choice(('#8d9088', '#7f7a68', '#a59b80', '#6c7466')); d.rectangle([x, y, x + w - 1, y + 199], fill=c); d.rectangle([x + 10, y + 40, x + w - 11, y + 150], fill='#e2d9bf'); d.rectangle([x + 10, y + 40, x + w - 11, y + 58], fill=g.choice(('#a03426', '#2f4b66', '#4f6a3a'))); text(d, (x + w / 2, y + 84), f'{g.choice("АБВГД")}-{g.randint(10, 99)}', font('sans', 30), '#2a2320'); text(d, (x + w / 2, y + 122), str(g.randint(1971, 2025)), font('mono', 24), '#5b2a20')
    a = np.asarray(im).astype(float); a[2 * CH + 200:] = np.array([214, 200, 166]) * (.75 + .25 * np.random.default_rng(1).random((1024 - 2 * CH - 200, 1, 1))); a[:2 * CH + 200] = np.asarray(aged(im, .15, 3)).astype(float)[:2 * CH + 200]; Image.fromarray(a.astype(np.uint8)).save(f, quality=84, method=4)
SPM = 'paper~art=int_spines,rough=.6,scale=.3'
def _spr(i, r): return (i * CW / 2048, 1 - (r + 1) * CH / 1024, ((i + 1) * CW - 1) / 2048, 1 - (r * CH + 1) / 1024, .3, .02)
def books(length, hmax, loc, yaw=0, depth=.16, plain=False, fill=1.0, lean=True, lm=.8):
    """a shelf of books: starts at loc, runs along +X, spines face -Y"""
    it, uv = [], []; x = 0; style = None; left = 0; tot = length * fill
    while x < tot - .05:
        if left <= 0: style = (R.randrange(42), R.randrange(2), min(hmax * R.uniform(.72, .97), .34), R.uniform(.02, .055), R.uniform(.7, 1) * depth); left = R.choice((1, 1, 2, 3, 5, 8))
        i, r, h, t, dp = style; left -= 1; hh = h * R.uniform(.985, 1); tt = t * R.uniform(.9, 1.1)
        if R.random() < .03: x += R.uniform(.02, .10); continue
        a = 0
        if lean and R.random() < .05 and x + .1 < tot: a = R.uniform(5, 12); x += hh * math.sin(math.radians(a))
        it.append(((tt, dp, hh), (x + tt / 2 - (hh / 2 * math.sin(math.radians(a)) if a else 0), dp / 2 + R.uniform(0, .02) + (depth - dp) * .3, hh / 2 + .001), (0, -a, 0) if a else 0, .004)); uv.append(_spr(i if left > 3 else i, r)); x += tt + .001
        if R.random() < .4: style = (R.randrange(42), style[1], style[2], style[3], style[4]) if left <= 1 else style
    if not it: return
    with at(*loc, yaw): return boxes(it, SPM, row=True, uvrect=lambda i: uv[i], plain=plain, lm=lm)
def files(length, loc, yaw=0, h=.27, w=.09, depth=.24, plain=False, lm=.8):
    """archive boxes and tape canisters with labels"""
    n = int(length / (w + .006)); it, uv = [], []
    for i in range(n):
        if R.random() < .06: continue
        k = R.randrange(21); it.append(((w, depth, h * R.uniform(.98, 1)), ((i + .5) * (w + .006), depth / 2 + R.uniform(0, .02), h / 2 + .001), R.uniform(-1.5, 1.5), .004)); uv.append((k * 96 / 2048, 1 - 966 / 1024, (k * 96 + 95) / 2048, 1 - 769 / 1024, .3, .02 if False else 1 - 780 / 1024))
    with at(*loc, yaw): return boxes(it, SPM, row=True, uvrect=lambda i: uv[i], plain=plain, lm=lm)

# ---------------------------------------------------------------- props
def table(w, d, h=.75, top='wood_oak', leg='wood_oak', t=.035, leg_t=.055, solid=True, apron=.08):
    bx((w, d, t), (0, 0, h - t / 2), top, b=.008); i = .06
    boxes([((leg_t, leg_t, h - t), (sx * (w / 2 - i), sy * (d / 2 - i), (h - t) / 2)) for sx in (-1, 1) for sy in (-1, 1)], leg)
    if apron: boxes([((w - 2 * i, .02, apron), (0, s * (d / 2 - i), h - t - apron / 2)) for s in (-1, 1)] + [((.02, d - 2 * i, apron), (s * (w / 2 - i), 0, h - t - apron / 2)) for s in (-1, 1)], leg)
    if solid: col((w, d, h), (0, 0, h / 2))
def chair(seat='leather@6E2A22', wood='wood_panel', solid=True, back=.86):
    """bentwood-ish chair, front towards -Y"""
    for sx in (-1, 1): tube([(sx * .19, -.18, 0), (sx * .175, -.165, .44)], .016, wood, bend=.01, lm=.5); tube([(sx * .20, .23, 0), (sx * .18, .18, .45), (sx * .17, .23, back)], .016, wood, bend=.06, lm=.5)
    bx((.42, .41, .05), (0, 0, .43), seat, b=.02); bx((.40, .39, .03), (0, 0, .40), wood, b=.006); boxes([((.35, .018, .07), (0, .225, back - .05), (-6, 0, 0)), ((.35, .016, .045), (0, .205, back - .19), (-6, 0, 0))], wood); boxes([((.36, .014, .02), (0, -.17, .2)), ((.014, .37, .02), (-.185, .01, .24)), ((.014, .37, .02), (.185, .01, .24))], wood)
    if solid: col((.42, .45, .85), (0, .02, .425))
def stool(h=.76, seat='leather@6E2A22', metal='chrome', solid=True):
    lat([(0, 0), (.2, 0), (.205, .008), (.19, .02), (.03, .045), (.026, .07), (.026, h - .08), (.05, h - .07), (0, h - .068)], (0, 0, 0), metal, 24); lat([(.13, .245), (.142, .252), (.142, .262), (.13, .27)], (0, 0, 0), metal, 20)
    for a in (0, 90, 180, 270): bx((.12, .012, .012), (.075 * math.cos(math.radians(a)), .075 * math.sin(math.radians(a)), .257), metal, a)
    lat([(0, h - .068), (.165, h - .068), (.175, h - .055), (.178, h - .03), (.165, h - .008), (.12, h), (0, h - .002)], (0, 0, 0), seat, 24); lat([(.177, h - .062), (.183, h - .056), (.183, h - .044), (.177, h - .038)], (0, 0, 0), metal, 24)
    if solid: col((.34, .34, h), (0, 0, h / 2))
def shade(r0, r1, h, loc, material='emissive@E8A050~e=1.6', trim='brass'):
    """open cone shade, base radius r0 at z, seen from both sides"""
    lat([(r0, 0), (r1, h)], loc, material, 28, lm=.4); lat([(r1 - .003, h), (r0 - .003, 0)], loc, material, 28, lm=.4)
    for r, z in ((r0, 0), (r1, h)): lat([(r - .004, z - .004), (r + .003, z - .004), (r + .003, z + .004), (r - .004, z + .004)], loc, trim, 28)
def bulb(loc, e=30, r=.03, color='FFC98A'): ln(lat([(0, -r * 1.2), (r * .6, -r), (r, 0), (r * .8, r * .8), (r * .4, r * 1.7), (0, r * 1.75)], loc, f'emissive@{color}~e={e}', 12))
def pendant(loc, drop, power=28, r=.2, color=(1, .70, .40), sh='emissive@E89A48~e=1.5', metal='brass'):
    x, y, z = loc; tube([(x, y, z + .18), (x, y, z + drop)], .005, 'rubber', 6); C(.045, .025, (x, y, z + drop - .025), metal); C(.02, .06, (x, y, z + .13), metal); shade(r, r * .45, r * .85, (x, y, z), sh, metal); bulb((x, y, z + .06)); lamp((x, y, z + .05), power, color, .035)
def tube_light(loc, L=1.3, yaw=0, power=60, color=(.86, .95, 1), e=16, hang=0, up=.12, hood=False):
    x, y, z = loc
    with at(x, y, z, yaw):
        bx((L + .1, .16, .05), (0, 0, .03), 'metal_painted@D8D8D0', b=.012); boxes([((.04, .1, .07), (s * (L / 2 + .02), 0, -.02)) for s in (-1, 1)], 'plastic')
        for dy in (-.035, .035): ln(C(.013, L, (-L / 2, dy, -.02), f'emissive@E6F2FF~e={e}', (0, 90, 0), 10))
        if hang: [tube([(s * L * .4, 0, .05), (s * L * .4, 0, hang)], .004, 'metal_dark', 5) for s in (-1, 1)]
        if hood: [ln(sheet(lambda u, v, s=s: ((u - .5) * (L + .12), s * (.07 + .15 * v), .035 - .085 * v ** 1.3), 1, 6, 'metal_painted@DCDCD4~wear=.15')) for s in (-1, 1)]
    lamp((x, y, z - .07), power, color, L * .9, kind='AREA', size_y=.12, rot=(0, 0, yaw), rt=.45 if hood else True); lamp((x, y, z + .12), max(power * up, .01), color, .1, rt=False)
def bottle(loc, kind=0, atlas=None, label=None, tint=None):
    P = [[(0, 0), (.036, 0), (.038, .005), (.038, .17), (.034, .195), (.016, .225), (.014, .29), (.0165, .292), (.0165, .305), (0, .305)], [(0, 0), (.042, 0), (.044, .006), (.044, .13), (.03, .16), (.015, .175), (.013, .23), (.016, .232), (.016, .243), (0, .243)], [(0, 0), (.032, 0), (.034, .005), (.034, .15), (.024, .21), (.013, .25), (.012, .30), (.014, .302), (.014, .312), (0, .312)], [(0, 0), (.05, 0), (.055, .02), (.05, .08), (.02, .13), (.015, .2), (.02, .21), (.02, .215), (0, .215)]][kind % 4]
    tint = tint or R.choice(('3E6B34', '6B3A14', 'BFD6CC', 'C9DDD8', '2C4A3A', '7A4A1C')); ln(lat(P, loc, f'glass@{tint}~opacity={.62 if tint < "8" else .22}', 14)); h = P[3][1] * R.uniform(.3, .95); r = P[2][0] - .005; ln(lat([(0, .006), (r, .006), (r, h), (0, h)], loc, f'plastic@{R.choice(("5A2A0C", "8A4A14", "D8D0B8", "3A1410", "A87A2A"))}~rough=.12', 12)); zt = P[-1][1]; ln(C(.016, .022, (loc[0], loc[1], loc[2] + zt - .012), R.choice(('metal_painted@8A2A20', 'brass', 'metal_painted@20344A', 'wood_oak')), seg=10))
    if atlas and label: # wrapped label, faces -Y
        u0, v0, u1, v1 = atlas.r[label]; rr = P[3][0] + .0008; a0 = R.uniform(-.5, .5); o = sheet(lambda a, b: (loc[0] + rr * math.sin((a - .5) * 2 + a0), loc[1] - rr * math.cos((a - .5) * 2 + a0), loc[2] + .035 + b * min(.085, P[3][1] * .55)), 6, 1, atlas.mat('paper', 'scale=.3'), both=False, uv=lambda a, b: (u0 + a * (u1 - u0), v0 + b * (v1 - v0))); o['nolm'] = 1
def tumbler(loc, r=.032, h=.09, fill=None, facet=12):
    ln(lat([(0, .006), (r * .82, .006), (r * .85, 0), (r, h), (r - .003, h), (r * .8, .012), (0, .012)], loc, 'glass~opacity=.12', facet, sharp=20))
    if fill: ln(lat([(0, .013), (r * .78, .013), (r * .9, h * .7), (0, h * .7)], loc, f'plastic@{fill}~rough=.05', 12))
def tea(loc, full=.8): # glass in a pierced metal holder
    x, y, z = loc; ln(lat([(0, .006), (.0255, .006), (.0265, 0), (.031, .1), (.029, .1), (.0255, .012), (0, .012)], loc, 'glass~opacity=.10', 16)); h = .012 + .08 * full; ln(lat([(0, .0125), (.0252, .0125), (.0252 + .004 * full, h), (0, h)], loc, 'glass@7A2C08~opacity=.86,rough=.05', 16))
    for z0, z1, r0, r1 in ((.0, .010, .031, .0325), (.052, .060, .0345, .0350)): ln(lat([(r0 - .002, z0), (r0 + .001, z0), (r1 + .001, z1), (r1 - .002, z1)], loc, 'metal_brushed@D8C8A8', 18))
    ln(boxes([((.0035, .0022, .046), (x + .0335 * math.cos(a), y + .0335 * math.sin(a), z + .031), (0, sg * 24, math.degrees(a) + 90), .0006) for a in np.arange(9) * 2 * math.pi / 9 for sg in (-1, 1)], 'metal_brushed@D8C8A8', plain=True))
    ln(kit.pipe('h', [(x + .034, y, z + .054), (x + .064, y, z + .052), (x + .062, y, z + .012), (x + .033, y, z + .008)], .003, 'metal_brushed@D8C8A8', 6, .015)); ln(tube([(x - .004, y + .006, z + .02), (x - .02, y + .016, z + .128)], .0014, 'metal_brushed@D8C8A8', 5))
def cup(loc, tint='D8D4C4', liquid='2A1206'): ln(lat([(0, .004), (.024, .004), (.026, 0), (.038, .07), (.041, .08), (.038, .08), (.024, .012), (0, .01)], loc, f'plastic@{tint}~rough=.18', 18)); ln(C(.034, .002, (loc[0], loc[1], loc[2] + .06), f'plastic@{liquid}~rough=.05', seg=14)); x, y, z = loc; ln(kit.pipe('h', [(x + .034, y, z + .062), (x + .058, y, z + .058), (x + .054, y, z + .025), (x + .03, y, z + .02)], .0045, f'plastic@{tint}~rough=.18', 6, .015))
def beer(loc, full=.7, tint='B86A14'):
    x, y, z = loc; ln(lat([(0, .010), (.030, .010), (.033, 0), (.038, .13), (.0355, .13), (.031, .016), (0, .016)], loc, 'glass~opacity=.12', 14, sharp=20)); h = .018 + .10 * full; ln(lat([(0, .0165), (.0305, .0165), (.0315 + .003 * full, h), (0, h)], loc, f'glass@{tint}~opacity=.80,rough=.05', 14)); ln(lat([(0, h), (.032 + .003 * full, h), (.032 + .003 * full, h + .010), (.02, h + .013), (0, h + .012)], loc, 'plastic@EDE0C0~rough=.8', 14)); ln(kit.pipe('h', [(x + .036, y, z + .105), (x + .068, y, z + .10), (x + .064, y, z + .035), (x + .034, y, z + .03)], .0055, 'glass~opacity=.22', 7, .02))
def shotglass(loc, full=1): ln(lat([(0, .008), (.016, .008), (.017, 0), (.022, .052), (.020, .052), (.0165, .012), (0, .012)], loc, 'glass~opacity=.12', 12)); full and ln(lat([(0, .0125), (.0162, .0125), (.0185, .042), (0, .042)], loc, 'glass@E8EEF0~opacity=.25,rough=.03', 12))
def ashtray(loc): lat([(0, .004), (.045, .004), (.05, .024), (.058, .024), (.056, 0), (0, 0)], loc, 'glass@7A5A30~opacity=.6', 18)
def napkin(loc, yaw=0, c='E8E2D0'):
    with at(*loc, yaw): ln(sheet(lambda u, v: ((u - .5) * .15, (v - .5) * .15, .003 + .016 * abs(math.sin(u * 5 + v * 3)) * (.3 + v) * (u > .3)), 9, 7, f'fabric@{c}'))
def plate(loc, r=.11, tint='E4E0D0'): lat([(0, .004), (r * .6, .004), (r * .62, 0), (r, .018), (r - .002, .021), (r * .62, .008), (0, .008)], loc, f'plastic@{tint}~rough=.15', 28)
def leaf_plant(loc, n=14, L=.3, w=.05, h=.12, green='3F6A2C', pot='9A4A2C', seed=0, up=.9):
    g = random.Random(seed); x, y, z = loc; lat([(0, 0), (h * .55, 0), (h * .72, h * .85), (h * .8, h * .86), (h * .8, h), (h * .7, h), (h * .66, h * .86), (0, h * .86)], loc, f'brick@FFFFFF' if pot == '9A4A2C' else f'plastic@{pot}~rough=.3', 20); V, F = [], []
    for i in range(n):
        a = i * 2.4 + g.random() * .5; l = L * g.uniform(.6, 1); s = up * g.uniform(.5, 1.1); ca, sa = math.cos(a), math.sin(a); k = len(V)
        for j in range(6):
            t = j / 5; rad = l * (t * .55 + .35 * t * t) * (1.2 - s * .5); zz = l * s * math.sin(t * 2.0) * .8 + h * .86; ww = w * math.sin(math.pi * (t * .86 + .10)) * .5 + .002; px, py = x + ca * rad, y + sa * rad
            V += [(px - sa * ww, py + ca * ww, z + zz + ww * .35), (px, py, z + zz), (px + sa * ww, py - ca * ww, z + zz + ww * .35)]
        for j in range(5):
            for c in (0, 1): q = (k + j * 3 + c, k + j * 3 + c + 1, k + j * 3 + 4 + c, k + j * 3 + 3 + c); F += [q]
    m = len(V); V += V; F += [tuple(m + i for i in f[::-1]) for f in F]; o = kit.mesh('leaf', V, F, f'plastic@{green}~rough=.42', angle=60); o['nolm'] = 1; return o
def radiator(loc, yaw=0, n=10, h=.58, solid=True):
    with at(*loc, yaw):
        boxes([((.045, .11, h - .06), ((i - (n - 1) / 2) * .062, -.09, h / 2 + .1), 0, .02) for i in range(n)], 'metal_painted@CFC9B4', lm=2); w = n * .062
        for z in (.15, h + .05): tube([(-w / 2 - .02, -.09, z), (w / 2 + .02, -.09, z)], .02, 'metal_painted@CFC9B4', lm=.4)
        tube([(w / 2 + .02, -.09, .15), (w / 2 + .12, -.09, .15), (w / 2 + .12, -.09, 0)], .014, 'metal_painted@CFC9B4', lm=.4); C(.02, .04, (w / 2 + .07, -.09, .16), 'metal_painted@8A2A20')
        if solid: col((w, .16, h + .1), (0, -.09, h / 2 + .05))
def switch(loc, yaw=0): 
    with at(*loc, yaw): bx((.082, .012, .082), (0, -.006, 0), 'plastic@D8CFB4', b=.004); ln(bx((.03, .016, .05), (0, -.012, 0), 'plastic@EDE6D2', (6, 0, 0), b=.003)); [ln(C(.003, .002, (0, -.012, s * .033), 'metal_brushed', (90, 0, 0), 8)) for s in (-1, 1)]
def socket(loc, yaw=0):
    with at(*loc, yaw): bx((.08, .014, .08), (0, -.007, 0), 'plastic@C9BE9E', b=.005); ln(C(.024, .004, (0, -.0145, 0), 'plastic@3A332A', (90, 0, 0), 16)); [ln(C(.004, .003, (s * .009, -.018, 0), 'brass', (90, 0, 0), 8)) for s in (-1, 1)]
def curtain(w, h, loc, yaw=0, material='fabric@7A2420', amp=.045, folds=9, gather=1.0, lm=1.6):
    with at(*loc, yaw): sheet(lambda u, v: ((u - .5) * w * (gather + (1 - gather) * v), amp * math.sin(u * folds * 2 * math.pi) * (1 - .35 * v) + .012 * math.sin(u * 31 + v * 4), v * h), folds * 10, 8, material, lm=lm)
def clock(loc, yaw=0, atlas=None, key='clock', r=.16):
    with at(*loc, yaw): lat([(0, 0), (r + .02, 0), (r + .024, .01), (r + .02, .035), (r, .04), (r - .004, .03)], (0, 0, 0), 'metal_painted@3A3630', 32, (90, 0, 0)); atlas and atlas.quad(key, r * 1.98, r * 1.98, (0, -.026, 0)); ln(bx((.008, .003, r * .55), (r * .16, -.031, r * .2), 'plastic_black', (0, 38, 0), b=.001)); ln(bx((.006, .003, r * .8), (-r * .28, -.033, r * .22), 'plastic_black', (0, -52, 0), b=.001)); ln(C(r - .002, .002, (0, -.036, 0), 'glass~opacity=.03', (90, 0, 0), 28))
def clock_img(s=256, brand='ВОСТОК'):
    im = Image.new('RGB', (s, s), '#e9e2cc'); d = ImageDraw.Draw(im)
    for i in range(60): a = math.radians(i * 6); r1 = s * (.40 if i % 5 else .365); d.line([(s / 2 + r1 * math.sin(a), s / 2 - r1 * math.cos(a)), (s / 2 + s * .43 * math.sin(a), s / 2 - s * .43 * math.cos(a))], fill='#221c18', width=1 if i % 5 else 4)
    for i in range(1, 13): a = math.radians(i * 30); text(d, (s / 2 + s * .30 * math.sin(a), s / 2 - s * .30 * math.cos(a)), str(i), font('sans', s * .09), '#221c18')
    text(d, (s / 2, s * .36), brand, font('serif', s * .05), '#7a2a20'); text(d, (s / 2, s * .64), '24 ч 39 мин', font('reg', s * .038), '#443a30'); return aged(im, .12, 5)
def hook_coat(loc, yaw=0, tint='3A4048', L=.95, w=.42, seed=0):
    g = random.Random(seed); ph = g.random() * 6
    with at(*loc, yaw):
        def f(u, v): t = 1 - v; a = (u - .5) * math.pi * 1.0; ww = w * (.32 + .75 * min(1, t * 3.2) - .06 * t) * .5; return (ww * 1.05 * math.sin(a) + .01 * math.sin(v * 9 + ph), -.03 - .11 * math.cos(a) * (.6 + .5 * min(1, t * 2)) - .012 * math.sin(u * 23 + ph) * (t * 1.2), -t * L)
        sheet(f, 28, 14, f'fabric@{tint}', lm=.6)
        for s in (-1, 1): sheet(lambda u, v: (s * (w * .42 + .05 * math.cos(u * 6.283)) + s * .05 * (1 - v), -.07 + .055 * math.sin(u * 6.283 * s), -.13 - (1 - v) * L * .62), 10, 6, f'fabric@{tint}', lm=.5)
        ln(C(.012, .05, (0, .0, -.01), 'brass', (90, 0, 0), 10))
def crate(loc, yaw=0, s=(.6, .4, .35), mat_='wood_oak', solid=True):
    w, d, h = s
    with at(*loc, yaw): n = 3; boxes([((w, .018, h / n - .012), (0, sy * d / 2, (i + .5) * h / n)) for i in range(n) for sy in (-1, 1)] + [((.018, d - .03, h / n - .012), (sx * (w / 2 - .01), 0, (i + .5) * h / n)) for i in range(n) for sx in (-1, 1)] + [((.03, .03, h), (sx * (w / 2 - .03), sy * (d / 2 - .025), h / 2)) for sx in (-1, 1) for sy in (-1, 1)] + [((w - .03, d - .03, .015), (0, 0, .012))], mat_); solid and col((w, d, h), (0, 0, h / 2))
def tile_tex(name, size, draw):
    im = Image.new('RGB', (size, size)); draw(im, ImageDraw.Draw(im)); im.save(f'{SETS}/{name}.webp', quality=86, method=4)

# ---------------------------------------------------------------- bake and export
_prox = []
def _rows_uv(objs):
    """rows of books are packed as one plain quad each (a proxy), then every loop is projected into it"""
    _prox.clear(); bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        if not o.get('lmrow'): o.select_set(True); continue
        co = np.empty(len(o.data.vertices) * 3); o.data.vertices.foreach_get('co', co); co = co.reshape(-1, 3); a, b = co.min(0), co.max(0); k = .01 * float(o.get('lmscale', 1)); me = bpy.data.meshes.new('px'); me.from_pydata([(a[0], 0, a[2]), (b[0], 0, a[2]), (b[0], 0, b[2]), (a[0], 0, b[2])], [], [(0, 1, 2, 3)])
        me.uv_layers.new(name='LM').data.foreach_set('uv', [a[0] * k, a[2] * k, b[0] * k, a[2] * k, b[0] * k, b[2] * k, a[0] * k, b[2] * k]); p = bpy.data.objects.new('px', me); bpy.context.scene.collection.objects.link(p); p.select_set(True); _prox.append((o, p, a, b))
    bpy.context.view_layer.objects.active = next(o for o in objs if not o.get('lmrow'))
def _rows_done(objs):
    for o, p, a, b in _prox:
        q = np.empty(8); p.data.uv_layers['LM'].data.foreach_get('uv', q); q = q.reshape(4, 2); me = o.data; vi = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', vi); co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)[vi]
        s_ = np.clip((co[:, [0]] - a[0]) / (b[0] - a[0]), .002, .998); t_ = np.clip((co[:, [2]] - a[2]) / (b[2] - a[2]), .02, .98); me.uv_layers['LM'].data.foreach_set('uv', (q[0] + (q[1] - q[0]) * s_ + (q[3] - q[0]) * t_).ravel()); bpy.data.objects.remove(p)
def _fatten(objs, size, px=1.7):
    """islands thinner than a texel would bake black: give every island at least px texels each way (they grow into their own margin)"""
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components; m = px / size; n_ = 0
    for o in objs:
        if o.get('lmrow'): continue
        me = o.data; nl = len(me.loops); uv = np.empty(nl * 2); me.uv_layers['LM'].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); vi = np.empty(nl, int); me.loops.foreach_get('vertex_index', vi); np_ = len(me.polygons); st = np.empty(np_, int); tt = np.empty(np_, int); me.polygons.foreach_get('loop_start', st); me.polygons.foreach_get('loop_total', tt); face = np.repeat(np.arange(np_), tt)
        key = np.stack([vi, np.round(uv[:, 0] * 1e6).astype(int), np.round(uv[:, 1] * 1e6).astype(int)], 1); _, k = np.unique(key, axis=0, return_inverse=True); k = k.ravel(); K = k.max() + 1; g = coo_matrix((np.ones(nl), (face, np_ + k)), shape=(np_ + K, np_ + K)); c, lab = connected_components(g, directed=False); L = lab[face]
        lo = np.full((c, 2), 1e9); hi = -lo; np.minimum.at(lo, L, uv); np.maximum.at(hi, L, uv); d = hi - lo; f = np.where(d < m, m / np.maximum(d, 1e-9), 1.0); f = np.minimum(f, 1e6); mid = (lo + hi) / 2; n_ += int((d < m).any(1).sum()); uv = mid[L] + (uv - mid[L]) * f[L]; me.uv_layers['LM'].data.foreach_set('uv', uv.ravel())
    print('[fatten]', n_, 'thin islands', flush=True)
def _fill(A):
    from scipy.ndimage import distance_transform_edt; ok = A[..., 3] > .5
    if ok.all(): ok = A[..., :3].sum(-1) > 0
    i = distance_transform_edt(~ok, return_distances=False, return_indices=True); print('[fill] covered', round(float(ok.mean()), 3), flush=True); A[..., :3] = A[..., :3][i[0], i[1]]; return A
def _bake_joined(objs, pf, margin):
    """one joined copy instead of a thousand objects: Cycles then syncs the scene once"""
    bpy.ops.object.select_all(action='DESELECT'); C_ = []
    for o in objs: c = o.copy(); c.data = o.data.copy(); bpy.context.scene.collection.objects.link(c); c.select_set(True); C_.append(c); o.hide_render = True
    bpy.context.view_layer.objects.active = C_[0]; bpy.ops.object.join(); j = bpy.context.view_layer.objects.active; j.data.uv_layers.active = j.data.uv_layers['LM']
    bpy.ops.object.bake(type='DIFFUSE', pass_filter=pf, margin=margin, use_clear=True, target='IMAGE_TEXTURES'); bpy.data.objects.remove(j)
    for o in objs: o.hide_render = False
_src = inspect.getsource(kit.bake).replace("bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all", "_rows_uv(objs); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all").replace("rotate=True, scale=True, margin_method", "rotate=True, scale=True, margin_method").replace("for o in objs: o.select_set(True)\n    view.objects.active = objs[0]", "for o in objs: o.select_set(not o.get('lmrow'))\n    view.objects.active = next(o for o in objs if not o.get('lmrow'))").replace("    rgb = denoise(", "    A = _fill(A); rgb = denoise(").replace("bpy.ops.object.bake(type='DIFFUSE', pass_filter=pf, margin=margin, use_clear=True)", "_bake_joined(objs, pf, margin)").replace("    img = bpy.data.images.new", "    _rows_done(objs); _fatten(objs, size); print('[pack]', f'{time.time() - t:.0f}s', flush=True)\n    if '--pack' in sys.argv: raise SystemExit\n    img = bpy.data.images.new", 1)
kit._bake_joined = _bake_joined; kit._fatten = _fatten; kit._fill = _fill; kit._rows_uv = _rows_uv; kit._rows_done = _rows_done; exec(_src, kit.__dict__)
def raycheck(name, W=560, H=330):
    """cheap geometry check without rendering: one ray a pixel against a BVH, slot colours, faces seen from behind in magenta"""
    from mathutils.bvhtree import BVHTree
    V, P_, K = [], [], []; pal = {}
    for o in bpy.context.scene.objects:
        if o.type != 'MESH' or o.name.startswith('COL_') or not o.data.materials: continue
        mn = o.data.materials[0].name
        if mn.startswith('glass'): continue
        n = len(V); M = np.array(o.matrix_world); co = np.empty(len(o.data.vertices) * 3); o.data.vertices.foreach_get('co', co); co = co.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]; V += co.tolist(); b = o.data.materials[0].node_tree.nodes.get('Principled BSDF'); c = np.array(b.inputs['Base Color'].default_value[:3]) if b else np.array([.5] * 3); c = c * 1.6 + .25 if mn.startswith('emissive') else c
        for p in o.data.polygons: P_.append([n + i for i in p.vertices]); K.append(c)
    T = BVHTree.FromPolygons(V, P_); only = [a[7:] for a in sys.argv if a.startswith('--only=')]
    for k, vw in META['views'].items():
        if only and k not in only[0].split(','): continue
        p = vw['pos']; e = Vector((p[0], -p[2], p[1])); cy, sy, cp, sp = math.cos(vw['yaw']), math.sin(vw['yaw']), math.cos(vw['pitch']), math.sin(vw['pitch']); f = Vector((-sy * cp, cy * cp, sp)); r = Vector((cy, sy, 0)); u = r.cross(f); t = math.tan(math.radians(vw['fov'] or 62) / 2); I = np.zeros((H, W, 3))
        for y in range(H):
            for x in range(W):
                d = (f + r * ((x + .5) / W * 2 - 1) * t * W / H + u * (1 - (y + .5) / H * 2) * t).normalized(); h = T.ray_cast(e, d)
                if h[0] is None: I[y, x] = (0, .1, .35); continue
                k_ = h[1].dot(d); c = K[h[2]]; I[y, x] = (1, 0, 1) if k_ > .02 else c * (.35 + .5 * abs(k_) + .3 * max(0, h[1].z)) * (1.25 / (1 + .02 * h[3]))
        Image.fromarray((np.clip(I, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)).save(f'/tmp/ray_{k}.jpg', quality=88)
def finish(name, size=1024, samples=24, box=None, probe=None, merge_small=True):
    for o in list(bpy.context.scene.objects): # nothing lightmapped that is glass or glowing
        if o.type == 'MESH' and o.data.materials and o.data.materials[0] and o.data.materials[0].name.startswith(('emissive', 'screen')): o['nolm'] = 1
    bpy.context.view_layer.update(); L = []
    for o in bpy.context.scene.objects:
        if o.type == 'LIGHT' and o.get('rt'): p = o.matrix_world.translation; k = o.data.energy / (4 * math.pi) * (2.2 if o.data.type == 'AREA' else 1) * o['rt']; L.append({'p': [round(p.x, 3), round(p.z, 3), round(-p.y, 3)], 'c': [round(c, 3) for c in o.data.color], 'i': round(k, 3)})
    st = kit.statics(); print('[set]', name, len(bpy.context.scene.objects), 'objects,', len(st), 'baked', flush=True)
    print('built in', round(time.time() - T0), 's', flush=True)
    if '--geo' in sys.argv: # collision boxes for tools/bl/int_walk.mjs
        T = []
        for o in bpy.context.scene.objects:
            if o.name.startswith('COL_'): V = [o.matrix_world @ v.co for v in o.data.vertices]; T += [[round(c, 4) for i in f for c in (V[i].x, V[i].z, -V[i].y)] for p in o.data.polygons for f in ((p.vertices[0], p.vertices[1], p.vertices[2]), (p.vertices[0], p.vertices[2], p.vertices[3]))]
        json.dump(T, open(f'/tmp/{name}_col.json', 'w')); raycheck(name) if '--ray' in sys.argv else None; raise SystemExit
    kit.bake(name, size=1024 if QUICK else size, samples=10 if QUICK else samples, margin=3); export(name)
    json.dump({'lights': L, 'box': box, 'probe': probe, **META}, open(f'{SETS}/{name}.json', 'w'))
