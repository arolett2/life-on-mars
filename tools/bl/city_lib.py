"""Fast patch builder for the city: every surface is a grid patch with its own lightmap chart, merged by (zone, material, class).
Rounded-looking edges come from one chamfer with the neighbours' face normals. Local frames through at(). Reuses kit.py for materials and export."""
import sys; sys.path.insert(0, '/root/w/game/tools/bl')
from kit import *
import kit, contextlib, random
if os.environ.get('CITY_OUT'): SETS = kit.SETS = os.environ['CITY_OUT']   # staging folder for long bakes
PACKS = {}
R = random.Random(7)
M = [np.eye(4)]; ZONE = ['street']; BUF = {}; CH = {}   # CH[zone] = list of (w,h,scale)
DATA = {'windows': [], 'signs': [], 'lamps': [], 'inst': {}, 'neon': []}

def mtx(x=0, y=0, z=0, yaw=0, pitch=0, roll=0): return np.array(Matrix.Translation((x, y, z)) @ Euler([math.radians(a) for a in (pitch, roll, yaw)]).to_matrix().to_4x4())
@contextlib.contextmanager
def at(x=0, y=0, z=0, yaw=0, pitch=0, roll=0):
    M.append(M[-1] @ mtx(x, y, z, yaw, pitch, roll))
    try: yield
    finally: M.pop()
@contextlib.contextmanager
def zone(n):
    ZONE.append(n)
    try: yield
    finally: ZONE.pop()
def wp(p): return (M[-1] @ np.array([*p, 1]))[:3]
def wyaw(): m = M[-1]; return math.atan2(m[1, 0], m[0, 0])

def buf(mat_, cls=''):
    k = (ZONE[-1], mat_, cls)
    if k not in BUF: BUF[k] = dict(V=[], N=[], U=[], C=[], S=[], F=[], n=0)
    return BUF[k]
def chart(w, h, s=1.0):
    if ONE[-1]: return 0
    L = CH.setdefault(ZONE[-1], []); L.append((max(w, .01), max(h, .01), s)); return len(L) - 1

def emit(mat_, V, N, F, C, S, U=None, cls=''):
    """V local verts, N local normals, F tris, C chart ids, S chart-local uv 0..1, U metre uv (else projected)"""
    m = M[-1]; V = np.asarray(V, float) @ m[:3, :3].T + m[:3, 3]; N = np.asarray(N, float) @ m[:3, :3].T; N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12
    if U is None: U = proj(V, N)
    if ONE[-1]:
        c, im, w, h = ONE[-1]; q = V @ im[:3, :3].T + im[:3, 3]; C = c; S = np.clip(np.stack([(q[:, 0] + q[:, 1] * .55) / w + .5, q[:, 2] / h], 1), .01, .99)
    b = buf(mat_, cls); F = np.asarray(F, int).reshape(-1, 3)
    b['V'].append(V); b['N'].append(N); b['U'].append(np.asarray(U, float)); b['C'].append(np.broadcast_to(np.asarray(C, int), (len(V),))); b['S'].append(np.asarray(S, float)); b['F'].append(F + b['n']); b['n'] += len(V)
def proj(V, N):
    h = np.hypot(N[:, 0], N[:, 1]); t = np.stack([-N[:, 1], N[:, 0]], 1) / np.maximum(h, 1e-6)[:, None]; up = np.abs(N[:, 2]) > .72
    return np.where(up[:, None], V[:, :2], np.stack([(V[:, :2] * t).sum(1), V[:, 2]], 1))

# ---- box template
_S = np.array([[x, y, z] for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)], float)
def _ci(s): return int((s[0] > 0) * 4 + (s[1] > 0) * 2 + (s[2] > 0))
_F6 = []; _E12 = []
for a in range(3):
    for sg in (-1, 1):
        u, v = [(1, 2), (0, 2), (0, 1)][a]; q = []
        for su, sv in ((-1, -1), (1, -1), (1, 1), (-1, 1)): s = [0, 0, 0]; s[a] = sg; s[u] = su; s[v] = sv; q.append(_ci(s))
        p = [_S[i] for i in q]; n = np.cross(p[1] - p[0], p[2] - p[0]); flip = n[a] * sg < 0; _F6.append((a, sg, u, v, q, flip))
for a, b_ in ((0, 1), (0, 2), (1, 2)):
    c = 3 - a - b_
    for sa in (-1, 1):
        for sb in (-1, 1):
            e = []
            for sc in (-1, 1): s = [0, 0, 0]; s[a] = sa; s[b_] = sb; s[c] = sc; e.append(_ci(s))
            _E12.append((a, sa, b_, sb, e))
FN = {'x-': 0, 'x+': 1, 'y-': 2, 'y+': 3, 'z-': 4, 'z+': 5}
def box(size, loc, mat_, bev=.012, yaw=0, pitch=0, roll=0, skip='', lms=1.0, cls=''):
    """chamfered box; skip: space separated faces to leave out, e.g. 'z- y+'"""
    h = np.array(size, float) / 2; b = min(bev, h.min() * .6); sk = {FN[s] for s in skip.split()}
    V = []; N = []; C = []; S = []; T = []; base = {}
    st = np.array([[0, 0], [1, 0], [1, 1], [0, 1]], float); ch = {}
    for i, (a, sg, u, v, q, flip) in enumerate(_F6):
        if i in sk: continue
        ch[i] = chart(2 * h[u], 2 * h[v], lms); k = len(V)
        for j, ci in enumerate(q): s = _S[ci]; p = s * (h - b); p[a] = sg * h[a]; n = np.zeros(3); n[a] = sg; V.append(p); N.append(n); C.append(ch[i]); S.append(st[j]); base[(ci, a)] = k + j
        f = [(k, k + 1, k + 2), (k, k + 2, k + 3)]; T += [(x, z, y) for x, y, z in f] if flip else f
    if b > .0005:
        def vert(ci, a, ref):  # dup vertex of face a using lightmap of ref vertex
            s = _S[ci]; p = s * (h - b); p[a] = s[a] * h[a]; n = np.zeros(3); n[a] = s[a]; V.append(p); N.append(n); C.append(C[ref]); S.append(S[ref]); return len(V) - 1
        for a, sa, b2, sb, e in _E12:
            A, B = (a, b2) if (e[0], a) in base else (b2, a)
            if (e[0], A) not in base: continue
            i0, i1 = base[(e[0], A)], base[(e[1], A)]; j0, j1 = vert(e[0], B, i0), vert(e[1], B, i1); n = N[i0] + N[j0]
            if np.dot(np.cross(V[i1] - V[i0], V[j1] - V[i0]), n) > 0: T += [(i0, i1, j1), (i0, j1, j0)]
            else: T += [(i0, j1, i1), (i0, j0, j1)]
        for ci in range(8):
            r = next((base[(ci, a)] for a in range(3) if (ci, a) in base), None)
            if r is None: continue
            t = [vert(ci, a, r) for a in range(3)]; T.append(tuple(t) if np.dot(np.cross(V[t[1]] - V[t[0]], V[t[2]] - V[t[0]]), _S[ci]) > 0 else (t[0], t[2], t[1]))
    with at(*loc, yaw=yaw, pitch=pitch, roll=roll): emit(mat_, V, N, T, C, S, None, cls)

def bb(x0, x1, y0, y1, z0, z1, mat_, bev=.012, **k): box((x1 - x0, y1 - y0, z1 - z0), ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), mat_, bev, **k)

def grid(P, mat_, wrap=False, flip=False, lms=1.0, cls='', uv=None, uvoff=(0, 0), flat=False, nrm=None):
    """P[m][n][3]: rows m along v, n along u. Normal = du x dv (flip to turn)."""
    P = np.asarray(P, float); m, n, _ = P.shape
    if nrm is None:
        if wrap: Q = np.concatenate([P[:, -2:-1], P, P[:, 1:2]], 1); du = (Q[:, 2:] - Q[:, :-2])
        else: du = np.gradient(P, axis=1) if n > 1 else 0
        dv = np.gradient(P, axis=0); Nn = np.cross(du, dv); Nn = Nn * (-1 if flip else 1)
        l = np.linalg.norm(Nn, axis=2, keepdims=True); Nn = np.where(l > 1e-9, Nn / np.maximum(l, 1e-9), [0, 0, 1])
    else: Nn = nrm
    lu = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=1), axis=2).mean(0))]); lv = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=2).mean(1))])
    A, B = np.meshgrid(lu, lv); U = np.stack([A + uvoff[0], B + uvoff[1]], 2) if uv is None else uv; S = np.stack([A / max(lu[-1], 1e-6), B / max(lv[-1], 1e-6)], 2)
    i = np.arange(m * n).reshape(m, n); a, b, c, d = i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]
    F = np.concatenate([np.stack([a, b, c], 2).reshape(-1, 3), np.stack([a, c, d], 2).reshape(-1, 3)]); F = F[:, [0, 2, 1]] if flip else F
    emit(mat_, P.reshape(-1, 3), Nn.reshape(-1, 3), F, chart(lu[-1], lv[-1], lms), S.reshape(-1, 2), U.reshape(-1, 2), cls)
def quad(a, b, c, d, mat_, lms=1.0, cls='', uv=None, sub=1):
    a, b, c, d = [np.array(p, float) for p in (a, b, c, d)]; n = np.cross(b - a, d - a); t = np.linspace(0, 1, sub + 1); P = np.array([[(a * (1 - u) + b * u) * (1 - v) + (d * (1 - u) + c * u) * v for u in t] for v in t]); s = np.array([[(u, v) for u in t] for v in t]).reshape(-1, 2); k = sub + 1
    if uv is not None and len(uv) == 4: q = np.array(uv, float); uv = np.array([(q[0] * (1 - u) + q[1] * u) * (1 - v) + (q[3] * (1 - u) + q[2] * u) * v for u, v in s])
    F = [f for j in range(sub) for i in range(sub) for f in ((j * k + i, j * k + i + 1, (j + 1) * k + i + 1), (j * k + i, (j + 1) * k + i + 1, (j + 1) * k + i))]
    emit(mat_, P.reshape(-1, 3), np.broadcast_to(n, (k * k, 3)), F, chart(np.linalg.norm(b - a), np.linalg.norm(d - a), lms), s, uv, cls)

def poly(pts, z, mat_, up=True, lms=1.0, cls='', holes=()):
    from mathutils.geometry import tessellate_polygon
    rings = [pts, *holes]; V = np.array([(x, y, z) for r in rings for x, y in r], float); t = tessellate_polygon([[Vector((x, y, 0)) for x, y in r] for r in rings]); F = []
    for a, b, c in t:
        ar = (V[b][0] - V[a][0]) * (V[c][1] - V[a][1]) - (V[b][1] - V[a][1]) * (V[c][0] - V[a][0]); F.append((a, b, c) if (ar > 0) == up else (a, c, b))
    lo, hi = V[:, :2].min(0), V[:, :2].max(0); emit(mat_, V, np.broadcast_to([0, 0, 1. if up else -1.], V.shape), F, chart(*(hi - lo), lms), (V[:, :2] - lo) / np.maximum(hi - lo, 1e-6), None, cls)
def prism(pts, z0, z1, mat_, lms=1.0, cls='', bottom=False, holes=()):
    poly(pts, z1, mat_, True, lms, cls, holes)
    if bottom: poly(pts, z0, mat_, False, lms, cls, holes)
    for ri, r in enumerate([pts, *holes]):
        A = sum(r[i][0] * r[(i + 1) % len(r)][1] - r[(i + 1) % len(r)][0] * r[i][1] for i in range(len(r))); r = r if (A > 0) == (ri == 0) else r[::-1]
        for i in range(len(r)): a, b = r[i], r[(i + 1) % len(r)]; quad((*a, z0), (*b, z0), (*b, z1), (*a, z1), mat_, lms, cls)

def tube(pts, r, mat_, sides=8, bend=.12, lms=.7, cls='', smooth=True):
    P = [Vector(p) for p in pts]; path = [P[0]]
    for i in range(1, len(P) - 1):
        a, b, c = P[i - 1], P[i], P[i + 1]; d1, d2 = a - b, c - b; k = min(bend, d1.length * .45, d2.length * .45); s, e = b + d1.normalized() * k, b + d2.normalized() * k
        path += [s.lerp(b, t).lerp(b.lerp(e, t), t) for t in ((0, .33, .67, 1) if smooth and bend > .01 else (.5,))]
    path.append(P[-1]); T0 = (path[1] - path[0]).normalized(); N = T0.orthogonal().normalized(); G = []
    for i, p in enumerate(path):
        T = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized(); N = (N - T * N.dot(T)).normalized(); B = T.cross(N)
        G.append([p + (N * math.cos(2 * math.pi * k / sides) + B * math.sin(2 * math.pi * k / sides)) * r for k in range(sides + 1)])
    grid(np.array(G), mat_, wrap=True, lms=lms, cls=cls)
def lathe(prof, loc, mat_, seg=24, lms=1.0, cls='', a0=0, a1=360, **rot):
    """prof [(r,z)...] bottom to top on the outside; splits at sharp corners"""
    parts = [[prof[0], prof[1]]]
    for i in range(2, len(prof)):
        a, b, c = [np.array(p) for p in prof[i - 2:i + 1]]; u, v = b - a, c - b
        if np.dot(u, v) / (np.linalg.norm(u) * np.linalg.norm(v) + 1e-9) < .8: parts.append([prof[i - 1], prof[i]])
        else: parts[-1].append(prof[i])
    th = np.radians(np.linspace(a0, a1, seg + 1))
    with at(*loc, **rot):
        for p in parts: 
            p = np.array(p, float); d = np.gradient(p, axis=0); nr, nz = d[:, 1], -d[:, 0]; Nn = np.array([[(np.cos(t) * a, np.sin(t) * a, b) for t in th] for a, b in zip(nr, nz)])
            grid(np.array([[(r * np.cos(t), r * np.sin(t), z) for t in th] for r, z in p]), mat_, lms=lms, cls=cls, nrm=Nn)
def cyl(r, h, loc, mat_, seg=20, r2=None, b=.01, lms=1.0, cls='', **rot):
    """base at loc, grows along local z"""
    r2 = r if r2 is None else r2; b = min(b, r * .3, h * .3); lathe([(0.0005, 0), (r - b, 0), (r, b), (r2, h - b), (r2 - b, h), (0.0005, h)], loc, mat_, seg, lms, cls, **rot)
def ball(r, loc, mat_, seg=20, sz=1.0, lms=1.0, cls=''): lathe([(max(r * math.cos(a), .0005), r * sz * math.sin(a)) for a in np.linspace(-math.pi / 2, math.pi / 2, seg // 2 + 1)], loc, mat_, seg, lms, cls)

def wall(u0, u1, z0, z1, t, mat_, holes=(), back=True, lms=1.0, ends=True, rev=None, maxw=8):
    """wall in the local xz plane, front face at y=0 looking to -y, thickness t behind it. holes: (u0,u1,z0,z1)"""
    us = sorted({u0, u1, *[h[0] for h in holes], *[h[1] for h in holes], *np.arange(u0 + maxw, u1, maxw)}); zs = sorted({z0, z1, *[h[2] for h in holes], *[h[3] for h in holes]}); us = [u for u in us if u0 <= u <= u1]; zs = [z for z in zs if z0 <= z <= z1]
    inside = lambda u, z: any(h[0] < u < h[1] and h[2] < z < h[3] for h in holes)
    for a, b in zip(zs, zs[1:]):
        run = None
        for i, (c, d) in enumerate(zip(us, us[1:])):
            hole = inside((c + d) / 2, (a + b) / 2)
            if not hole: run = [c, d] if run is None else ([run[0], d] if d - run[0] <= maxw else (_w2(run, a, b, t, mat_, back, lms), [c, d])[1])
            if hole and run: _w2(run, a, b, t, mat_, back, lms); run = None
        if run: _w2(run, a, b, t, mat_, back, lms)
    rm = rev or mat_
    for a, b, c, d in holes:
        quad((a, 0, c), (a, t, c), (a, t, d), (a, 0, d), rm, lms); quad((b, t, c), (b, 0, c), (b, 0, d), (b, t, d), rm, lms)
        if d < z1: quad((a, t, d), (b, t, d), (b, 0, d), (a, 0, d), rm, lms)
        if c > z0: quad((a, 0, c), (b, 0, c), (b, t, c), (a, t, c), rm, lms)
    if ends: quad((u0, t, z0), (u0, 0, z0), (u0, 0, z1), (u0, t, z1), mat_, lms); quad((u1, 0, z0), (u1, t, z0), (u1, t, z1), (u1, 0, z1), mat_, lms); quad((u0, 0, z1), (u1, 0, z1), (u1, t, z1), (u0, t, z1), mat_, lms)
def _w2(r, a, b, t, m, back, lms):
    quad((r[0], 0, a), (r[1], 0, a), (r[1], 0, b), (r[0], 0, b), m, lms)
    if back: quad((r[1], t, a), (r[0], t, a), (r[0], t, b), (r[1], t, b), m, lms * .4)

FONTS = {'sans': '/usr/share/fonts/truetype/freefont/FreeSansBold.ttf'}
_ft = {}
def text(s, size, mat_, depth=.05, font='sans', spacing=1.05, align='CENTER', outline=0, cls='NC_', lms=.5):
    """letters stand in the local xz plane looking to -y, baseline at z=0. outline>0 makes neon tubing of that radius"""
    if font not in _ft: _ft[font] = bpy.data.fonts.load(FONTS.get(font, font))
    c = bpy.data.curves.new('t', 'FONT'); c.body = s; c.font = _ft[font]; c.size = size; c.space_character = spacing; c.align_x = align; c.resolution_u = 4
    if outline: c.fill_mode = 'NONE'; c.bevel_depth = outline; c.bevel_resolution = 1; c.offset = -outline * 1.6
    else: c.extrude = depth / 2; c.bevel_depth = min(depth * .15, size * .012); c.bevel_resolution = 0; c.offset = -c.bevel_depth
    o = link(bpy.data.objects.new('t', c)); dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); me.calc_loop_triangles()
    V = np.array([v.co[:] for v in me.vertices]); T = np.array([t.vertices[:] for t in me.loop_triangles]); P = V[T].reshape(-1, 3); n = np.repeat(np.cross(P[1::3] - P[0::3], P[2::3] - P[0::3]), 3, 0)
    Q = np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1); N2 = np.stack([n[:, 0], -n[:, 2], n[:, 1]], 1); lo, hi = P[:, :2].min(0), P[:, :2].max(0)
    keep = np.linalg.norm(N2, axis=1) > 1e-12; keep = keep.reshape(-1, 3).all(1).repeat(3); Q, N2, P = Q[keep], N2[keep], P[keep]
    emit(mat_, Q, N2, np.arange(len(Q)), chart(*(hi - lo), lms), (P[:, :2] - lo) / (hi - lo), None, cls); bpy.data.objects.remove(o); return hi[0] - lo[0]

# ---- world data for the game
def window(w, h, kind='flat', lit=1.0, seed=None, loc=(0, 0, 0)):
    """pane centre at loc in the local frame, looks to -y"""
    p = wp(loc); DATA['windows'].append([*[round(float(x), 3) for x in p], round(wyaw(), 4), round(w, 3), round(h, 3), {'flat': 0, 'office': 1, 'stair': 2, 'dark': 3, 'shop': 4}[kind], round(lit, 2), round(R.random() if seed is None else seed, 4)])
    if lit > 0:
        hue = R.choice(['FFC98A', 'FFD9A0', 'FFBF78', 'F6E2B8', 'FFCF96', 'E8E6C8']) ; quad((loc[0] - w / 2, loc[1], loc[2] - h / 2), (loc[0] + w / 2, loc[1], loc[2] - h / 2), (loc[0] + w / 2, loc[1], loc[2] + h / 2), (loc[0] - w / 2, loc[1], loc[2] + h / 2), f'emissive@{hue}~e={round(.7 * lit, 1)}', cls='BAKE')
def sign(key, w, h, loc=(0, 0, 0), yaw=0, pitch=0, glow=0):
    global ATL
    if ATL is None: ATL = json.load(open(ROOT + '/assets/sets/city_signs.json'))
    x, y, a, b = ATL[key]; uv = [(x, 1 - y - b), (x + a, 1 - y - b), (x + a, 1 - y), (x, 1 - y)]
    with at(*loc, yaw=yaw, pitch=pitch): quad((-w / 2, 0, -h / 2), (w / 2, 0, -h / 2), (w / 2, 0, h / 2), (-w / 2, 0, h / 2), 'emissive@FFFFFF~e=1.01' if glow else 'paper~rough=.61', uv=uv)
ATL = None
def inst(kind, loc, yaw=0, s=1.0):
    p = wp(loc); DATA['inst'].setdefault(kind, []).append([*[round(float(x), 3) for x in p], round(wyaw() + math.radians(yaw), 3), round(s, 3)])
LIGHTS = []
ONE = [None]
@contextlib.contextmanager
def one(w, h, scale=1.0):
    """everything inside shares one lightmap chart, mapped by position in the current frame (foliage, bikes, shelf goods)"""
    ONE.append((chart(w, h, scale), np.linalg.inv(M[-1]), w, h))
    try: yield
    finally: ONE.pop()
def point(loc, power, color=(1, .72, .42), r=.15): LIGHTS.append(('POINT', wp(loc), power, color, r, None))
def lampmark(loc, i, color, dist, kind='p', target=None): DATA['lamps'].append({'p': [round(float(x), 2) for x in wp(loc)], 'i': i, 'c': color, 'd': dist, 'k': kind, 't': [round(float(x), 2) for x in wp(target)] if target else None})

# ---- pack, build objects, bake
def pack(charts, size, pad=2):
    c = np.array(charts); w, h = np.maximum(c[:, 0], c[:, 1]), np.minimum(c[:, 0], c[:, 1]); rot = c[:, 0] < c[:, 1]; lo, hi = 1, 400
    def attempt(d):
        pw = np.maximum(np.ceil(w * c[:, 2] * d), 2).astype(int) ; ph = np.maximum(np.ceil(h * c[:, 2] * d), 2).astype(int); pw = np.minimum(pw, size - 2 * pad); o = np.lexsort((-pw, -ph)); X = np.zeros(len(c), int); Y = np.zeros(len(c), int); x = pad; y = pad; row = 0
        for i in o:
            if x + pw[i] + pad > size: x = pad; y += row + pad; row = 0
            if row == 0: row = ph[i]
            if y + ph[i] + pad > size: return None
            X[i] = x; Y[i] = y; x += pw[i] + pad
        return X, Y, pw, ph
    best = None
    for _ in range(11):
        mid = math.sqrt(lo * hi); r = attempt(mid)
        if r: best = (r, mid); lo = mid
        else: hi = mid
    if best is None: raise SystemExit('lightmap charts do not fit')
    (X, Y, pw, ph), d = best; print(f'[pack] {len(c)} charts, {d:.1f} px/m, fill {(pw * ph).sum() / size ** 2:.2f}', flush=True); return X, Y, pw, ph, rot

def build(sizes):
    """make Blender objects; returns {zone:[objects]}"""
    out = {}; P = {z: pack(CH[z], sizes[z]) for z in CH if z in sizes}
    PACKS.update(P); groups = {}   # lightmapped surfaces of a zone become one object with many materials: one bake call
    for (z, m, cls), b in BUF.items(): lm = z in P and cls not in ('BAKE', 'COL_') and not m.startswith(('emissive', 'glass')); groups.setdefault((z, '*' if lm else m, cls), []).append((m, b))
    for (z, m, cls), L in groups.items():
        off = 0; Fs = []; MI = []
        for i, (mm, b) in enumerate(L): f = np.concatenate(b['F']); Fs.append(f + off); MI.append(np.full(len(f), i, np.int32)); off += b['n']
        F = np.concatenate(Fs); V, N, U, C, S = [np.concatenate([x for _, b in L for x in b[k]]) for k in ('V', 'N', 'U', 'C', 'S')]
        name = f'{cls}{z}_{m}'; me = bpy.data.meshes.new(name); me.vertices.add(len(V)); me.vertices.foreach_set('co', V.ravel().astype(np.float32)); me.loops.add(len(F) * 3); me.loops.foreach_set('vertex_index', F.ravel().astype(np.int32)); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(0, len(F) * 3, 3, dtype=np.int32)); me.polygons.foreach_set('loop_total', np.full(len(F), 3, np.int32))
        for mm, _ in L: me.materials.append(mat(mm))
        me.polygons.foreach_set('material_index', np.concatenate(MI)); me.update(calc_edges=True)
        idx = F.ravel(); me.uv_layers.new(name='UVMap').data.foreach_set('uv', U[idx].ravel().astype(np.float32))
        if m == '*':
            X, Y, pw, ph, rot = P[z]; s = np.where(rot[C][:, None], S[:, ::-1], S); LL = np.stack([(X[C] + s[:, 0] * pw[C]) / sizes[z], (Y[C] + s[:, 1] * ph[C]) / sizes[z]], 1); me.uv_layers.new(name='LM').data.foreach_set('uv', LL[idx].ravel().astype(np.float32))
        me.polygons.foreach_set('use_smooth', np.ones(len(F), bool)); me.normals_split_custom_set_from_vertices(N.astype(np.float32)); o = link(bpy.data.objects.new(name, me))
        if m == '*': out.setdefault(z, []).append(o)
        if cls == 'BAKE': o['bakeonly'] = 1
        if cls == 'COL_': o.hide_render = True
    for k, p, w, c, r, x in LIGHTS: light(k, tuple(p), w, c, r)
    return out

LAMPS_ONLY_SEEN = ('FFBE7A~e=16', 'FFCB90', 'FFC27E~e=18', 'FFB468', 'CDEBFF', 'FF3A22', 'FFC27A~e=20', 'FFD9A8', 'FFD09A', 'FF8A1E', 'FFC98E', 'DDEBF2', 'FFE2BC~e=14', 'CDEBFF', 'FFC98A~e=10')
def smooth_thin(A, pk):
    """ribs, fins and frames are only a few texels wide, too thin for the denoiser: average across, blur along"""
    from scipy.ndimage import gaussian_filter1d
    X, Y, pw, ph, rot = pk
    for i in np.nonzero(ph <= 9)[0]:
        x, y, w, h = X[i], Y[i], pw[i], ph[i]; B = A[y:y + h, x:x + w]; m = gaussian_filter1d(B.mean(0), min(5, max(1, w / 12)), axis=0, mode='nearest'); k = .85 if h < 6 else .6
        A[y:y + h, x:x + w] = B * (1 - k) + m[None] * k; e = A[y:y + h, x:x + w]; A[y - 1, x:x + w] = e[0]; A[y + h, x:x + w] = e[-1]; A[y:y + h, x - 1] = e[:, 0]; A[y:y + h, x + w] = e[:, -1]
    return A
def bake_zone(z, objs, size, samples, bounces=4, threads=2):
    for m in bpy.data.materials:   # globes with a point light next to them are not sampled twice (less noise)
        if m.name.startswith('emissive@') and any(k in m.name for k in LAMPS_ONLY_SEEN): m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 0
    from PIL import Image; from scipy.ndimage import distance_transform_edt
    t = time.time(); s = bpy.context.scene; img = bpy.data.images.new('LM_' + z, size, size, float_buffer=True, alpha=True); img.colorspace_settings.name = 'Non-Color'; keep = []
    for m in {m for o in objs for m in o.data.materials}: nt = m.node_tree; n = nt.nodes.new('ShaderNodeTexImage'); n.image = img; nt.nodes.active = n; keep.append((nt, n))
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.data.uv_layers.active = o.data.uv_layers['LM']; o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; c = s.cycles; c.samples = samples; c.max_bounces = c.diffuse_bounces = bounces; c.use_denoising = False; c.sample_clamp_indirect = 4; c.caustics_reflective = c.caustics_refractive = False; c.use_light_tree = True; s.render.threads_mode = 'FIXED'; s.render.threads = threads; s.render.use_persistent_data = True
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=2, use_clear=True)
    A = np.empty(size * size * 4, np.float32); img.pixels.foreach_get(A); A = A.reshape(size, size, 4); hole = A[..., 3] < .5; rgb = np.nan_to_num(A[..., :3])
    i = distance_transform_edt(hole, return_distances=False, return_indices=True); rgb = rgb[i[0], i[1]]; rgb = smooth_thin(kit.denoise(np.ascontiguousarray(rgb)), PACKS[z]); rng = float(max(np.percentile(rgb, 99.8), 1e-3)); f = f'city_{z}_lm.webp'
    v = np.clip(rgb / rng, 0, 1); v = np.where(v <= .0031308, v * 12.92, 1.055 * v ** (1 / 2.4) - .055) * 255 + np.random.rand(size, size, 1); Image.fromarray(np.clip(v, 0, 255).astype(np.uint8)[::-1]).save(f'{SETS}/{f}', quality=93, method=4)
    for nt, n in keep: nt.nodes.remove(n)
    bpy.data.images.remove(img); ZONES.append((z, {o.name for o in objs}, f, rng)); print(f'[bake] {z}: {len(objs)} obj, {size}px {samples}spp, range {rng:.3f}, mean {rgb.mean():.3f}, {time.time() - t:.0f}s', flush=True)

def retint(objs):
    """after the bake: one material per slot, the paint colour moves into vertex colours (far fewer draw calls)"""
    for o in objs:
        me = o.data; names = [m.name for m in me.materials]; new = []; ix = []; col = []
        for n in names:
            head, _, opt = n.partition('~'); slot, _, tint = head.partition('@'); tint = tint or SLOTS[slot].get('tint', '') or 'FFFFFF'
            if slot == 'paper' and opt.startswith('rough=.6'): k = n; tint = 'FFFFFF'
            else:
                if 'wear' in opt: opt = 'wear=.6'
                if slot == 'metal_painted': opt = opt or 'wear=.6'
                k = f'{slot}@FFFFFF' + (f'~{opt}' if opt else '')
            if k not in new: new.append(k)
            ix.append(new.index(k)); col.append(srgb(tint))
        mi = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('material_index', mi); lv = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', lv); C = np.ones((len(me.vertices), 4), np.float32); C[lv, :3] = np.array(col, np.float32)[np.repeat(mi, 3)]
        a = me.color_attributes.new(name='Col', type='FLOAT_COLOR', domain='POINT'); a.data.foreach_set('color', C.ravel()); me.color_attributes.active_color = a
        for i in range(len(names)): me.materials.pop()
        for k in new:
            m = bpy.data.materials.get(k) or mat(k)
            if not m.get('vc'): nt = m.node_tree; v = nt.nodes.new('ShaderNodeVertexColor'); v.layer_name = 'Col'; b = nt.nodes.get('Principled BSDF'); nt.links.new(v.outputs[0], b.inputs['Base Color']); m['vc'] = 1
            me.materials.append(m)
        me.polygons.foreach_set('material_index', np.array(ix, np.int32)[mi]); me.update()
