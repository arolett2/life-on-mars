"""Original Mars surface pressure suit, modelled on the shared male skeleton. -> scratch/ppl/glb/suit.glb  (bpy)
Every sleeve, leg, cover and the waist is a dense tube creased fold by fold (denser at the joints, inside of elbow and knee); the folds go into a normal map (tex/suit/fabric_*.webp)
and a coarse copy of the creased tube is the mesh. Hard parts share one mesh: vertex colour + a code in _ao.z (whole part: 1 metal, 2 livery, 4 lamp, 8 screen; fraction: roughness)."""
import bpy, bmesh, math, random, sys, os, numpy as np
from mathutils import Vector as V, Matrix, Quaternion, noise
sys.path.insert(0, '/root/w/game/tools/people'); import build as B
SRC = '/root/w/src/people/'
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.fbx(filepath=SRC + 'fbx/Gardener_Male_01_facial.fbx', use_anim=False)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); src = next(o for o in bpy.data.objects if o.type == 'MESH')
for o in list(bpy.data.objects):
    if o not in (arm, src): bpy.data.objects.remove(o)
src.shape_key_clear(); w = src.matrix_world.copy(); src.parent = None; src.matrix_world = w
bpy.ops.object.select_all(action='SELECT'); bpy.context.view_layer.objects.active = arm; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
J = {b.name[6:]: b.head_local.copy() for b in arm.data.bones}
parts = {}   # material -> list of (verts, faces, uvs per loop, weights per vert, smooth)
def add(mat, vs, fs, uv, ws, smooth=True): parts.setdefault(mat, []).append((vs, fs, uv, ws, smooth))
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(max(0, min(1, (x - a) / (b - a))))
def boxuv(vs, f):
    n = (vs[f[1]] - vs[f[0]]).cross(vs[f[2]] - vs[f[0]]); a = max(range(3), key=lambda i: abs(n[i])); i, j = [(1, 2), (0, 2), (0, 1)][a]; return [(vs[k][i], vs[k][j]) for k in f]
def loft(mat, rings, seg=28, wfn=None, caps=(False, False), power=2., tile=True, disp=0., seed=0, side=V((1, 0, 0))):
    """rings: (centre, rx, ry[, tangent]) ; wfn(i, s) -> {bone: weight}; uv in metres"""
    vs, ws, s, L = [], [], 0, []; n = len(rings); prev = None; X = side.copy()
    for i, r in enumerate(rings):
        c = r[0]; t = (rings[min(n - 1, i + 1)][0] - rings[max(0, i - 1)][0]).normalized() if len(r) < 4 or r[3] is None else r[3]
        X = (X - t * X.dot(t)).normalized(); Y = t.cross(X); s += (c - prev).length if prev is not None else 0; prev = c; L.append(s)
        for k in range(seg):
            a = 2 * math.pi * k / seg; ca, sa = math.cos(a), math.sin(a); e = (abs(ca) ** power + abs(sa) ** power) ** (-1 / power)
            p = c + X * (ca * e * r[1]) + Y * (sa * e * r[2])
            if disp: d = noise.noise(p * 11 + V((seed, 0, 0))) * .7 + noise.noise(p * 26 + V((0, seed, 0))) * .3; p += (p - c).normalized() * d * disp
            vs.append(p); ws.append(wfn(i, s))
    fs, uv = [], []; R = sum(r[1] + r[2] for r in rings) / n * math.pi
    for i in range(n - 1):
        for k in range(seg):
            q = (k + 1) % seg; fs.append((i * seg + k, i * seg + q, (i + 1) * seg + q, (i + 1) * seg + k)); uv.append([(k / seg * R, L[i]), ((k + 1) / seg * R, L[i]), ((k + 1) / seg * R, L[i + 1]), (k / seg * R, L[i + 1])])
    for end, on in enumerate(caps):
        if on:
            i = 0 if end == 0 else n - 1; f = [i * seg + k for k in range(seg)]; f = f[::-1] if end == 0 else f; fs.append(tuple(f)); uv.append([(vs[k].x, vs[k].y + vs[k].z) for k in f])
    add(mat, vs, fs, uv, ws)
W1 = lambda b: (lambda i, s: {b: 1.})
def ring(mat, c, t, r, tube, bone, ry=None, wide=None, seg=32):   # bearing: a bevelled band
    h = wide or tube; prof = [(-h, 0), (-h, tube * .7), (-h * .7, tube), (h * .7, tube), (h, tube * .7), (h, 0)]; t = t.normalized(); loft(mat, [(c + t * z, r + d, (ry or r) + d, t) for z, d in prof], seg, W1(bone))
def solid(mat, bm, bone, smooth=False):
    bm.verts.ensure_lookup_table(); vs = [v.co.copy() for v in bm.verts]; fs = [tuple(v.index for v in f.verts) for f in bm.faces]; add(mat, vs, fs, [boxuv(vs, f) for f in fs], [{bone: 1.}] * len(vs), smooth); bm.free()
def rbox(mat, c, size, bone, bev=.012, rot=None, seg=2):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=V(size), verts=bm.verts); bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bev, segments=seg, profile=.6, affect='EDGES', clamp_overlap=True)
    m = Matrix.Translation(V(c)) @ (rot.to_matrix().to_4x4() if rot else Matrix()); bmesh.ops.transform(bm, matrix=m, verts=bm.verts); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); solid(mat, bm, bone, True)
def cyl(mat, a, b, r, bone, bev=.004, seg=16, r2=None):
    a, b = V(a), V(b); t = (b - a).normalized(); r2 = r2 or r; loft(mat, [(a, r - bev, r - bev, t), (a + t * bev, r, r, t), (b - t * bev, r2, r2, t), (b, r2 - bev, r2 - bev, t)], seg, W1(bone), (True, True), side=V((0, 0, 1)) if abs(t.z) < .9 else V((1, 0, 0)))
def hose(mat, pts, r, bone, ribs=True):
    P = [V(p) for p in pts]; out = []; N = 40
    for i in range(N + 1):
        u = i / N * (len(P) - 1); k = min(int(u), len(P) - 2); f = u - k; p0, p1, p2, p3 = P[max(0, k - 1)], P[k], P[k + 1], P[min(len(P) - 1, k + 2)]
        out.append(.5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f ** 3))
    loft(mat, [(p, r * (1 + (.12 if ribs and i % 2 else 0)), r * (1 + (.12 if ribs and i % 2 else 0))) for i, p in enumerate(out)], 8, W1(bone), side=V((.3, .2, .9)))

S2 = 'Spine2'
# ---------------------------------------------------------------- cloth
ATLAS = 2048; RECT = {'leg': (4, 4, 760, 860), 'arm': (780, 4, 640, 720), 'torso': (4, 880, 1440, 540), 'waist': (4, 1436, 1280, 290), 'pack': (1450, 4, 590, 860)}
Cimg = np.zeros((ATLAS, ATLAS, 3), np.float32) + (.72, .70, .64); Nimg = np.zeros((ATLAS, ATLAS, 3), np.float32) + (.5, .5, 1); Oimg = np.zeros((ATLAS, ATLAS, 3), np.float32) + (0, .8, 0)
def tube(rings, N, M, power=2., side=V((1, 0, 0))):
    """dense tube through (centre, rx, ry): array N x M x 3"""
    c = np.array([r[0][:] for r in rings]); rr = np.array([[r[1], r[2]] for r in rings]); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))]; t = np.linspace(0, d[-1], N)
    C = np.stack([np.interp(t, d, c[:, k]) for k in range(3)], 1); R = np.stack([np.interp(t, d, rr[:, k]) for k in range(2)], 1); k = np.ones(9) / 9
    for a in (C, R):
        for j in range(a.shape[1]): e = np.pad(a[:, j], 4, mode='reflect', reflect_type='odd'); a[:, j] = np.convolve(e, k, 'valid')
    out = np.zeros((N, M, 3)); X = side.copy()
    for i in range(N):
        T = V(C[min(N - 1, i + 1)] - C[max(0, i - 1)]).normalized(); X = (X - T * X.dot(T)).normalized(); Y = T.cross(X)
        for j in range(M): a = 2 * math.pi * j / M; ca, sa = math.cos(a), math.sin(a); e = (abs(ca) ** power + abs(sa) ** power) ** (-1 / power); out[i, j] = V(C[i]) + X * (ca * e * R[i, 0]) + Y * (sa * e * R[i, 1])
    return out
def folds(name, Lu, Lv, zones, general, seed, gather=(1, 1)):
    """crush folds as a height field (metres) in cloth space, laid one by one the way a stiff layered garment creases:
    zones = [(v centre, spread along, u of the inside, around-spread, count, amplitude)]; general = (count, amplitude); gather = pleats at the two end rings"""
    x0, y0, w, h = RECT[name]; r = np.random.default_rng(seed); px, py = w / Lu, h / Lv; H = np.zeros((h, w), np.float32)
    def crease(u, v, al, L, wd, A, cv):
        R_ = int((L * 1.25 + wd * 3) * max(px, py)); cx, cy = int(u * w), int(v * h); yy = np.arange(max(0, cy - R_), min(h, cy + R_)); xx = np.arange(cx - min(R_, w // 2), cx + min(R_, w // 2))
        if not len(yy): return
        X = (xx[None] - u * w) / px; Y = (yy[:, None] - v * h) / py; a = X * math.cos(al) + Y * math.sin(al); b = -X * math.sin(al) + Y * math.cos(al) + cv * a * a + .10 * wd * np.sin(a / L * 7 + u * 40); t = np.exp(-np.abs(a / L) ** 3.2); q = wd * (.75 + .35 * t)
        f = A * t * (np.exp(-(b / q) ** 2) - .85 * np.exp(-((b - 1.35 * q) / (.55 * q)) ** 2) - .25 * np.exp(-((b + 1.7 * q) / (1.1 * q)) ** 2)); H[yy[:, None], xx[None] % w] += f
    for vc, sv, ui, su, n, A in zones:
        for k in range(n):
            o = r.normal(0, 1); u = ui + np.clip(o, -2, 2) * su; v = vc + r.normal(0, sv) * (1 + .5 * abs(o)); al = (v - vc) / max(sv, 1e-3) * .16 * np.sign(o or 1) + r.normal(0, .16); st = math.exp(-((v - vc) / (sv * 1.8)) ** 2)
            crease(u % 1, v, al, .045 + .075 * r.random(), .0065 + .0055 * r.random(), A * (.45 + .75 * r.random()) * (.35 + .65 * st) * r.choice([1, 1, -.6]), r.normal(0, 2.2))
    n, A = general
    for k in range(n): crease(r.random(), r.random(), r.normal(0, .55) + r.choice([-.45, .45]), .06 + .11 * r.random(), .009 + .010 * r.random(), A * (.4 + .8 * r.random()), r.normal(0, 2.))
    u = np.arange(w) / w; v = np.arange(h)[:, None] / h * Lv
    for end, g in enumerate(gather):
        if g:
            ph = [r.random() * 6.28 for _ in range(4)]; c = sum(np.sin(2 * np.pi * k * u + p) * a for k, p, a in zip((17, 26, 41, 63), ph, (1, .9, .7, .35))) / 1.6; d = v if end == 0 else Lv - v; ln = .030 + .018 * np.sin(2 * np.pi * 5 * u + ph[0]); H += (.0019 * g * c * np.exp(-(d / ln) ** 1.6)).astype('float32')
    b = r.random((max(3, int(Lv / .11)), max(3, int(Lu / .11)), 1)); H += (up(b, h, w)[..., 0] - .5) * .009; e = np.minimum(v, Lv - v); H *= np.clip(e / .012, 0, 1) ** .7
    return np.tanh(H / .011) * .011
def lay(name, P, zones, general, seed, gather=(1, 1)):   # base tube + folds: dense vertex copy for the mesh, full field for the texture
    x0, y0, w, h = RECT[name]; N, M = P.shape[:2]; Lu = np.linalg.norm(np.roll(P, -1, 1) - P, axis=2).sum(1).mean(); Lv = np.linalg.norm(np.diff(P.mean(1), axis=0), axis=1).sum(); H = folds(name, Lu, Lv, zones, general, seed, gather); FIELD[name] = (P, H)
    hs = box(np.concatenate([H] * 3, 1), 4)[:, w:2 * w]; i = np.clip((np.linspace(0, 1, N) * (h - 1)).round().astype(int), 0, h - 1); j = (np.arange(M) / M * w).astype(int); return P + normals(P) * hs[i][:, j][..., None]
FIELD = {}
unit = lambda a: a / (np.linalg.norm(a, axis=-1, keepdims=True) + 1e-12)
def normals(P):   # rows open, columns closed
    du = np.roll(P, -1, 1) - np.roll(P, 1, 1); dv = np.gradient(P, axis=0); n = np.cross(du, dv); c = P.mean(1, keepdims=True); s = np.sign((n * (P - c)).sum()); return unit(n * s)
def up(A, h, w, wrap=True):   # bicubic-ish upsample N x M(+1) x k -> h x w x k
    if wrap: A = np.concatenate([A, A[:, :1]], 1)
    N, M = A.shape[:2]; y = np.linspace(0, N - 1, h); x = np.linspace(0, M - 1, w); out = []
    def cub(a, t, ax):
        i = np.clip(np.floor(t).astype(int), 0, a.shape[ax] - 2); f = (t - i).reshape([-1 if k == ax else 1 for k in range(a.ndim)]); g = lambda o: np.take(a, np.clip(i + o, 0, a.shape[ax] - 1), ax); p0, p1, p2, p3 = g(-1), g(0), g(1), g(2)
        return .5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f ** 3)
    return cub(cub(A, y, 0), x, 1)
def lin(A, h, w):
    A = np.concatenate([A, A[:, :1]], 1); N, M = A.shape[:2]; y = np.linspace(0, N - 1, h); x = np.linspace(0, M - 1, w); i = np.clip(y.astype(int), 0, N - 2); j = np.clip(x.astype(int), 0, M - 2); f = (y - i)[:, None, None]; g = (x - j)[None, :, None]
    a = A[i] * (1 - f) + A[i + 1] * f; return a[:, j] * (1 - g) + a[:, j + 1] * g
def box(a, r):   # cheap blur, twice
    for _ in range(2):
        for ax in (0, 1): c = np.cumsum(np.pad(a, [(r + 1, r) if k == ax else (0, 0) for k in range(a.ndim)], mode='edge'), ax); n = a.shape[ax]; a = (np.take(c, range(2 * r + 1, 2 * r + 1 + n), ax) - np.take(c, range(0, n), ax)) / (2 * r + 1)
    return a
def seams(h, w, Lu, Lv, us, vs, tint):   # sewn lines: a groove, a ridge of folded cloth beside it and two rows of thread. returns height (m), colour factor
    y, x = np.mgrid[0:h, 0:w].astype('float32'); y *= Lv / h; x *= Lu / w; H = np.zeros((h, w), np.float32); C = np.ones((h, w, 3), np.float32); wob = .0012 * np.sin(y * 31) + .0009 * np.sin(x * 23)
    for along, pos, L in [(1, u, Lu) for u in us] + [(0, v, Lv) for v in vs]:
        d = (x if along else y) - pos * L + wob; s = y if along else x; H -= .0011 * np.exp(-(d / .0011) ** 2); H += .0007 * np.exp(-((np.abs(d) - .0045) / .0030) ** 2)
        for o in (-.0048, .0048): th = np.exp(-((d - o) / .0006) ** 2) * (np.sin(s * 2 * np.pi / .0042) > -.35); H += .00045 * th; C *= 1 - th[..., None] * np.array([.22, .22, .20])
        C *= 1 - .22 * np.exp(-(d / .0014) ** 2)[..., None]
    return H, C
def paint(name, S, step, us, vs, seed):   # bake one buckled tube into the atlas; returns the coarse mesh grid and its uvs
    x0, y0, w, h = RECT[name]; sv, su = step; rows = np.unique(np.r_[np.arange(0, S.shape[0], sv), S.shape[0] - 1]); low = S[rows][:, ::su]; Ln = normals(low); P0, H0 = FIELD[name]; hi = up(P0, h, w) + unit(up(normals(P0), h, w)) * H0[..., None]
    # rows are not evenly spaced at the end: resample the low mesh by true row number
    yy = np.linspace(0, S.shape[0] - 1, h); idx = np.interp(yy, rows, np.arange(len(rows))); i = np.clip(idx.astype(int), 0, len(rows) - 2); f = (idx - i)[:, None, None]
    lw = np.concatenate([low, low[:, :1]], 1); nw = np.concatenate([Ln, Ln[:, :1]], 1); xx = np.linspace(0, low.shape[1], w); j = np.clip(xx.astype(int), 0, low.shape[1] - 1); g = (xx - j)[None, :, None]; bil = lambda A: (lambda a: a[:, j] * (1 - g) + a[:, j + 1] * g)(A[i] * (1 - f) + A[i + 1] * f)
    L, N = bil(lw), unit(bil(nw)); du = np.gradient(hi, axis=1); dv = np.gradient(hi, axis=0); H = np.cross(du, dv); H = unit(H * np.sign((H * N).sum())); T = np.gradient(box(L, 6), axis=1); T = unit(T - N * (T * N).sum(-1, keepdims=True)); Bt = np.gradient(box(L, 6), axis=0); Bt = unit(Bt - N * (Bt * N).sum(-1, keepdims=True))
    Lu, Lv = np.linalg.norm(np.diff(L, axis=1), axis=2).sum(1).mean(), np.linalg.norm(np.diff(L, axis=0), axis=2).sum(0).mean(); sh, sc = seams(h, w, Lu, Lv, us, vs, 1); r = np.random.default_rng(seed)
    ns = lambda c, e=1: box(up(r.random((max(4, int(c * Lv)), max(4, int(c * Lu)), 1)), h, w)[..., 0], 2); sh = sh + (ns(60) - .5) * .00055 + (ns(170) - .5) * .00016   # quilted batting behind the cloth
    gy, gx = np.gradient(sh); n = np.stack([(H * T).sum(-1) - gx / (Lu / w), (H * Bt).sum(-1) - gy / (Lv / h), np.maximum(.2, (H * N).sum(-1))], -1); n = unit(n); Nimg[y0:y0 + h, x0:x0 + w] = n * .5 + .5
    d = ((hi - L) * N).sum(-1); cav = np.clip((box(d, 14) - d) / .006, -1, 1) * .6 + np.clip((box(d, 40) - d) / .012, -1, 1) * .4; cav = np.clip(cav * .5 + .5, 0, 1); groove = np.clip(1 - sc[..., 0], 0, 1)
    base = np.array([.70, .675, .605], np.float32); col = np.zeros((h, w, 3), np.float32) + base
    st = smooth(.52, .82, ns(6) * .6 + ns(19) * .4)[..., None]; col *= 1 - st * np.array([.07, .11, .17]); col *= 1 - smooth(.55, .95, cav)[..., None] * np.array([.16, .20, .25]); col *= 1 + (ns(150) - .5)[..., None] * .06
    for _ in range(26): a, b, l, an = r.random() * w, r.random() * h, 8 + r.random() * 60, r.random() * 6.28; k = np.linspace(0, l, int(l)); px = np.clip((a + np.cos(an) * k).astype(int), 0, w - 1); py = np.clip((b + np.sin(an) * k).astype(int), 0, h - 1); col[py, px] *= .72
    Cimg[y0:y0 + h, x0:x0 + w] = np.clip(col * sc, 0, 1); Oimg[y0:y0 + h, x0:x0 + w] = np.stack([np.clip(cav * .8 + groove, 0, 1), .80 + .12 * cav, np.zeros_like(cav)], -1)
    Cimg[y0:y0 + h, x0 + w:x0 + w + 4] = Cimg[y0:y0 + h, x0:x0 + 4]; Nimg[y0:y0 + h, x0 + w:x0 + w + 4] = Nimg[y0:y0 + h, x0:x0 + 4]; return low, rows
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def sheet(name, low, rows, N, wfn, mirror=False):   # coarse tube -> part, uv in the atlas (blender v is up)
    x0, y0, w, h = RECT[name]; n, m = low.shape[:2]; q = np.concatenate([low, low[:, :1]], 1); q = q * ((-1, 1, 1) if mirror else (1, 1, 1)); vs = [V(p) for p in q.reshape(-1, 3)]; uv = [((x0 + .5 + j / m * (w - 1)) / ATLAS, 1 - (y0 + .5 + rows[i] / (N - 1) * (h - 1)) / ATLAS) for i in range(n) for j in range(m + 1)]; ws = []
    for i in range(n):
        for j in range(m + 1): ws.append(wfn(rows[i] / (N - 1), vs[i * (m + 1) + j]))
    fs = [(i * (m + 1) + j, i * (m + 1) + j + 1, (i + 1) * (m + 1) + j + 1, (i + 1) * (m + 1) + j) for i in range(n - 1) for j in range(m)]; f = fs[len(fs) // 2]; c = sum((vs[k] for k in range((n // 2) * (m + 1), (n // 2 + 1) * (m + 1))), V()) / (m + 1); nn = (vs[f[1]] - vs[f[0]]).cross(vs[f[2]] - vs[f[0]])
    if nn.dot(vs[f[0]] - c) < 0: fs = [f[::-1] for f in fs]
    add('fabric', vs, fs, [[uv[k] for k in f] for f in fs], ws)
def norm(d): t = sum(d.values()); return {k: v / t for k, v in d.items() if v > .001}

# ---------------------------------------------------------------- torso: fabric cover over a hard shell
prof = [(1.020, .176, .136, .0), (1.05, .188, .146, .0), (1.10, .198, .158, -.002), (1.17, .210, .168, -.004), (1.25, .222, .174, -.004), (1.33, .226, .170, .000), (1.40, .214, .158, .008), (1.45, .188, .146, .012), (1.490, .160, .136, .014), (1.512, .150, .132, .014)][::-1]
N, M = 120, 240; P = tube([(V((0, .012 + y, z)), rx, ry) for z, rx, ry, y in prof], N, M, 2.4); S = lay('torso', P, [(.86, .07, .25, .5, 34, .0034), (.30, .10, .02, .05, 16, .0036), (.30, .10, .48, .05, 16, .0036)], (26, .0030), 1)
low, rows = paint('torso', S, (6, 5), (.25, .75), (.42, .80), 1); sheet('torso', low, rows, N, lambda t, p: {S2: 1.})
ring('metal', V((0, .026, 1.515)), V((0, 0, 1)), .142, .016, S2, .130, .018, 40); ring('accent', V((0, .026, 1.540)), V((0, 0, 1)), .137, .012, S2, .128, .007, 40)
ring('metal', V((0, .012, 1.018)), V((0, 0, 1)), .172, .016, S2, .134, .015, 40)
def strap(c, axis, bone, n=40, half=.0105):   # a webbing loop laid on the garment under it
    from mathutils.bvhtree import BVHTree
    vs, fs = [], []
    for a, b, *_ in parts['fabric']:
        if all(((v - c).length > .20) for v in a[::7]): continue
        k = len(vs); vs += a; fs += [[k + i for i in f] for f in b]
    T = BVHTree.FromPolygons(vs, fs); ax = V(axis).normalized(); e = ax.cross(V((0, 1, 0))).normalized(); g = ax.cross(e); dirs = [e * math.cos(q) + g * math.sin(q) for q in np.linspace(0, 2 * math.pi, n, endpoint=False)]
    R = []
    for w in (-half, 0, half): row = []; [row.append((lambda h: (h[0] - c - ax * w).length if h[0] else .118)(T.ray_cast(c + ax * w + d * .03, d, .17))) for d in dirs]; R.append(row)
    r = np.array(R).max(0); r = np.maximum(r, (np.roll(r, 1) + np.roll(r, -1)) / 2); out = []
    for w, lift in ((-half, -.004), (-half * .9, .0035), (half * .9, .0035), (half, -.004)): out += [c + ax * w + d * (q + lift) for d, q in zip(dirs, r)]
    f = [(a * n + i, a * n + (i + 1) % n, (a + 1) * n + (i + 1) % n, (a + 1) * n + i) for a in range(3) for i in range(n)]
    f = [q if (out[q[1]] - out[q[0]]).cross(out[q[3]] - out[q[0]]).dot(out[q[0]] - c) > 0 else q[::-1] for q in f]
    add('strap', out, f, [boxuv(out, q) for q in f], [{bone: 1.}] * len(out))
# waist and briefs
N, M = 90, 240; rs = []
for i in range(24): t = i / 23; z = 1.022 - t * .245; rs.append((V((0, .012 + .008 * t, z)), .166 + .036 * ss(0, .55, t) - .070 * ss(.72, 1, t), .130 + .030 * ss(0, .55, t) - .062 * ss(.70, 1, t)))
P = tube(rs, N, M, 2.2); S = lay('waist', P, [(.22, .10, .25, .6, 60, .0052)], (16, .0024), 2); low, rows = paint('waist', S, (4, 5), (.0, .5), (.29,), 2)
def ww(t, p): s = t * .245; a = ss(.02, .13, s); return norm({S2: 1 - ss(0, .06, s), 'Spine': ss(0, .06, s) * (1 - a) + 1e-4, 'Pelvis': a})
sheet('waist', low, rows, N, ww); loft('strap', [(V((0, .020, z)), rx, ry, V((0, 0, -1))) for z, rx, ry in ((.80, .120, .090), (.785, .100, .080), (.780, .02, .02))], 24, W1('Pelvis'))
# ---- limbs: modelled on the left, mirrored
sd, k = 'L', 1; sh, el, wr = J['L UpperArm'], J['L Forearm'], J['L Hand']; d1, d2 = (el - sh), (wr - el); t1, t2 = d1.normalized(), d2.normalized(); l1, l2 = d1.length, d2.length
out = V((.94, 0, -.34)).normalized(); base = V((.172, sh.y * .5 + .006, sh.z - .035)); rr = []
for i in range(8): u = i / 8; a0, b0, c0 = base + out * .02, sh + d1 * .22, sh + V((.012, 0, .004)); rr.append((a0 * (1 - u) ** 2 + c0 * 2 * u * (1 - u) + b0 * u * u, .100 - .004 * u, .108 - .006 * u))
for i in range(24): u = i / 24; r = .097 - .012 * ss(0, .8, u); rr.append((sh + d1 * (.22 + .78 * u), r, r * 1.06))
for i in range(23): u = i / 22; r = .085 - .003 * ss(0, .3, u) - .018 * ss(.35, 1, u); rr.append((el + d2 * (u * .92), r, r * 1.06))
sm = []   # soften the elbow of the path
for i, (c, a, b) in enumerate(rr): n = [rr[min(len(rr) - 1, max(0, i + o))][0] for o in range(-4, 5)]; sm.append((sum(n, V()) / 9 if 3 < i < len(rr) - 4 else c, a, b))
N, M = 200, 128; P = tube(sm, N, M); dl = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P.mean(1), axis=0), axis=1))]; Lt = dl[-1]; at = dl[np.argmin(np.linalg.norm(P.mean(1) - np.array(el[:]), axis=1))]; row = lambda s: int(np.argmin(abs(dl - s)))
S = lay('arm', P, [(at / Lt, .050, .25, .13, 42, .0062), (at / Lt, .075, .75, .20, 12, .0030), (.10, .04, .0, .4, 26, .0042), (.90, .05, .25, .5, 24, .0036)], (22, .0030), 3); low, rows = paint('arm', S, (4, 5), (.02, .52), (.115 / Lt, at / Lt - .17, at / Lt + .17), 3)
def wa(X):
    def f(t, p): s = float(np.interp(t * (N0 - 1), np.arange(N0), dl0)); a = ss(.03, .17, s); b = ss(at0 - .065, at0 + .065, s); return norm({S2: 1 - a, X + ' UpperArm': a * (1 - b), X + ' Forearm': a * b + 1e-5})
    return f
N0, dl0, at0 = N, dl, at; sheet('arm', low, rows, N, wa('L')); sheet('arm', low, rows, N, wa('R'), True)
hp, kn, an = J['L Thigh'], J['L Calf'], J['L Foot']; e1, e2 = kn - hp, an - kn; rr = []
for i in range(28): u = i / 28; r = .118 + .008 * ss(0, .2, u) - .022 * ss(.25, .95, u); rr.append((hp + e1 * (-.12 + 1.12 * u) + V((.006, 0, 0)), r, r * 1.05))
for i in range(23): u = i / 22; r = .104 + .003 * ss(.0, .4, u) - .005 * ss(.5, 1, u); rr.append((kn + e2 * (u * .70) + V((0, .004 * math.sin(u * 3.1), 0)), r, r * 1.06))
sm = []
for i, (c, a, b) in enumerate(rr): n = [rr[min(len(rr) - 1, max(0, i + o))][0] for o in range(-4, 5)]; sm.append((sum(n, V()) / 9 if 3 < i < len(rr) - 4 else c, a, b))
N = 210; M = 144; P = tube(sm, N, M); dl = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P.mean(1), axis=0), axis=1))]; Lt = dl[-1]; at = dl[np.argmin(np.linalg.norm(P.mean(1) - np.array(kn[:]), axis=1))]
S = lay('leg', P, [(at / Lt, .045, .75, .13, 44, .0066), (at / Lt + .07, .05, .25, .16, 16, .0036), (.13, .045, .25, .16, 26, .0052), (.90, .045, .25, .5, 34, .0050)], (26, .0034), 4); low, rows = paint('leg', S, (5, 6), (.02, .52), (.15 / Lt, at / Lt - .16, at / Lt + .16), 4)
def wl(X):
    def f(t, p): s = float(np.interp(t * (N1 - 1), np.arange(N1), dl1)); h = .55 * (1 - ss(0, .11, s)); b = ss(at1 - .075, at1 + .075, s); return norm({'Pelvis': h, X + ' Thigh': (1 - h) * (1 - b), X + ' Calf': (1 - h) * b + 1e-5})
    return f
N1, dl1, at1 = N, dl, at; sheet('leg', low, rows, N, wl('L')); sheet('leg', low, rows, N, wl('R'), True)
# ---- hard fittings of the limbs
for sd, k in (('L', 1), ('R', -1)):
    mx = lambda p: V((p.x * k, p.y, p.z)); s_, e_, w_ = J[sd + ' UpperArm'], J[sd + ' Forearm'], J[sd + ' Hand']; T1, T2 = (e_ - s_).normalized(), (w_ - e_).normalized(); UA, FA, H = sd + ' UpperArm', sd + ' Forearm', sd + ' Hand'; o_ = mx(out); b_ = mx(base)
    ring('metal', b_ + o_ * .010, o_, .108, .014, S2, .119, .018, 36); ring('accent', b_ + o_ * .032, o_, .106, .008, S2, .117, .008, 36)
    c = s_ + (e_ - s_) * .66; loft('accent', [(c + T1 * z, .0945 + d, .0985 + d, T1) for z, d in ((-.016, -.004), (-.014, .002), (.014, .001), (.016, -.004))], 26, W1(UA))   # identification band
    c = w_ - T2 * .040; ring('metal', c, T2, .062, .009, FA, .064, .013, 32); ring('accent', c + T2 * .020, T2, .060, .007, H, .062, .005, 32); loft('glove', [(c + T2 * z, r, r * 1.05) for z, r in ((.024, .057), (.036, .060), (.050, .055), (.060, .056), (.074, .050), (.09, .046))], 24, W1(H))
    h_, n_, a_ = J[sd + ' Thigh'], J[sd + ' Calf'], J[sd + ' Foot']; TH, CA = sd + ' Thigh', sd + ' Calf'; D1, D2 = (n_ - h_).normalized(), (a_ - n_).normalized()
    c = h_ + (n_ - h_) * .52; rbox('pouch', c + V((k * .124, -.012, 0)), (.040, .120, .165), TH, .014, Quaternion((0, 1, 0), k * .05)); rbox('pouch', c + V((k * .130, -.012, .062)), (.044, .126, .050), TH, .010, Quaternion((0, 1, 0), k * .05)); rbox('metal', c + V((k * .154, -.012, .044)), (.006, .022, .016), TH, .002)
    for z in (.03, -.055): strap(c + V((k * .004, 0, z)), D1, TH)
    c = n_ + V((0, -.112, -.012)); rbox('knee', c, (.128, .030, .165), CA, .015); [rbox('knee', c + V((0, -.014, z)), (.108, .014, .034), CA, .006) for z in (-.052, -.008, .036)]
    c = n_ + (a_ - n_) * .70; ring('metal', c, D2, .098, .009, CA, .104, .012, 36)
# ---- gloves: the avatar's gloved hands, thickened, rubber finger pads
src.data.calc_loop_triangles(); gn = [g.name for g in src.vertex_groups]; vw = []
for v in src.data.vertices: ws = sorted(((gn[g.group][6:], g.weight) for g in v.groups if g.weight > .01), key=lambda x: -x[1])[:4]; t = sum(x[1] for x in ws) or 1; vw.append({a: b / t for a, b in ws})
def take(mat, pred, grow):
    keep = [p for p in src.data.polygons if all(pred(i) for i in p.vertices)]; ids = sorted({i for p in keep for i in p.vertices}); mp = {i: k for k, i in enumerate(ids)}; vs = [grow(src.data.vertices[i]) for i in ids]; fs = [tuple(mp[i] for i in p.vertices) for p in keep]; add(mat, vs, fs, [boxuv(vs, f) for f in fs], [vw[i] for i in ids])
hand = lambda i: sum(w for b, w in vw[i].items() if 'Hand' in b or 'Finger' in b) > .6; tip = lambda i: sum(w for b, w in vw[i].items() if 'Finger' in b and len(b) > 9) > .5
take('glove', lambda i: hand(i) and not tip(i), lambda v: v.co + v.normal * .0065); take('pad', lambda i: hand(i) and sum(w for b, w in vw[i].items() if 'Finger' in b) > .35, lambda v: v.co + v.normal * (.0060 if not tip(v.index) else .0078))
# ---- boots: horizontal slices of a real overboot, lugged sole, instep strap, cuff
for sd, k in (('L', 1), ('R', -1)):
    h, t, c0 = J[sd + ' Foot'], J[sd + ' Toe0'], J[sd + ' Calf']; d = V((t.x - h.x, t.y - h.y, 0)).normalized(); X = V((-d.y, d.x, 0)) ; F_, T_, C_ = sd + ' Foot', sd + ' Toe0', sd + ' Calf'
    # height, back, front (along the foot from the ankle), half width
    sl = [(.018, .088, .212, .056), (.030, .092, .218, .060), (.050, .092, .216, .061), (.072, .090, .200, .060), (.090, .086, .172, .058), (.104, .084, .140, .057), (.120, .083, .116, .058), (.140, .084, .102, .061), (.165, .086, .095, .066), (.195, .090, .094, .073), (.225, .094, .096, .080), (.262, .099, .100, .088)]
    vs, ws, fs = [], [], []; seg = 36
    for z, bk, fr, wd in sl:
        ax = h + (c0 - h) * max(0, (z - .102) / (c0.z - h.z)); o = V((ax.x, ax.y, z))
        for j in range(seg):
            a = 2 * math.pi * j / seg; ca, sa = math.cos(a), math.sin(a); p = 2.5; e = (abs(ca) ** p + abs(sa) ** p) ** (-1 / p); ln = fr if ca > 0 else bk; w_ = wd * (1 + (.10 * math.sin(min(1, max(0, ca * e)) * math.pi) if z < .1 else 0)) * (1 - .16 * max(0, ca * e) ** 3)
            q = o + d * (ca * e * ln) + X * (sa * e * w_); crease = .0026 * math.sin(z * 190 + 1.4 * math.cos(a)) * ss(.095, .13, z); q += (q - o).normalized() * crease; vs.append(q); f = (q - V((h.x, h.y, z))).dot(d); to = ss(.10, .16, f); cu = ss(.10, .19, z); ws.append(norm({T_: to * (1 - cu), F_: (1 - to) * (1 - cu) + 1e-5, C_: cu}))
    n = len(sl); fs = [(i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j) for i in range(n - 1) for j in range(seg)]
    if (vs[1] - vs[0]).cross(vs[seg] - vs[0]).dot(vs[0] - V((h.x, h.y, vs[0].z)) - d * .06) < 0: fs = [f[::-1] for f in fs]
    add('boot', vs, fs, [boxuv(vs, f) for f in fs], ws)
    def outline(gr): return [V((h.x, h.y, 0)) + d * (math.cos(a) * E_ * ((.212 if math.cos(a) > 0 else .092) + gr)) + X * (math.sin(a) * E_ * (.057 + gr) * (1 + (.10 * math.sin(min(1, max(0, math.cos(a) * E_)) * math.pi))) * (1 - .16 * max(0, math.cos(a) * E_) ** 3)) for a in [2 * math.pi * j / 40 for j in range(40)] for E_ in [(abs(math.cos(a)) ** 2.7 + abs(math.sin(a)) ** 2.7) ** (-1 / 2.7)]]
    vs = []; pr = [(.0, .000), (.004, .006), (.017, .007), (.019, .004), (.021, .008), (.034, .009), (.038, .005), (.042, .000)]
    for z, gr in pr: vs += [p + V((0, 0, z)) for p in outline(gr)]
    fs = [(r * 40 + j, r * 40 + (j + 1) % 40, (r + 1) * 40 + (j + 1) % 40, (r + 1) * 40 + j) for r in range(len(pr) - 1) for j in range(40)] + [tuple(39 - j for j in range(40))]
    if (vs[1] - vs[0]).cross(vs[40] - vs[0]).dot(vs[0] - V((h.x, h.y, 0)) - d * .06) < 0: fs = [f[::-1] for f in fs]
    add('rubber', vs, fs, [boxuv(vs, f) for f in fs], [norm({F_: 1 - ss(.10, .16, (v - h).dot(d)) + 1e-5, T_: ss(.10, .16, (v - h).dot(d))}) for v in vs], False)
    for a in range(12):   # lugs that show at the edge
        u = -.080 + a * .025; wd = .064 * math.sqrt(max(.1, 1 - ((u - .06) / .165) ** 4))
        for q in (1, -1): rbox('rubber', V((h.x, h.y, .013)) + d * u + X * (q * wd), (.013, .013, .022), F_ if u < .12 else T_, .002, Quaternion((0, 0, 1), math.atan2(d.y, d.x)), 1)
    st = [(h + d * f + V((0, 0, z - h.z)), w_, q) for f, z, w_, q in ((.060, .112, .064, 0),)]; o = V((h.x, h.y, .088)) + d * .035; nrm = (d * .62 + V((0, 0, .78))).normalized(); loft('strap', [(o + nrm * z, .070 + g, .094 + g, nrm) for z, g in ((-.014, -.006), (-.012, .001), (.012, .001), (.014, -.006))], 28, W1(F_), side=X); rbox('metal', o + X * (k * .072) + nrm * .0, (.010, .030, .026), F_, .003)
    c = h + (c0 - h) * .36; ring('boot', c, (c0 - h).normalized(), .100, .010, C_, .106, .018, 32)
# ---- helmet (fixed to the torso, as real ones are)
hc = V((0, -.014, 1.682)); E = V((.150, .170, .164))
def dome(mat, sc, keep, thick=0, seg=56, rows=36):
    bm = bmesh.new(); g = {}
    for i in range(rows + 1):
        for j in range(seg): th = math.pi * i / rows; ph = 2 * math.pi * j / seg; d = V((math.sin(th) * math.sin(ph), -math.sin(th) * math.cos(ph), math.cos(th))); g[i, j] = (d, ph if ph < math.pi else ph - 2 * math.pi, math.pi / 2 - th)
    vm = {}
    def vert(i, j):
        j %= seg; key = (i, j if 0 < i < rows else 0)
        if key not in vm: d = g[i, j][0]; vm[key] = bm.verts.new(hc + V((d.x * E.x, d.y * E.y, d.z * E.z)) * sc)
        return vm[key]
    for i in range(rows):
        for j in range(seg):
            if not keep((j + .5) / seg * 2 * math.pi, math.pi / 2 - math.pi * (i + .5) / rows): continue
            f = []; [f.append(x) for x in (vert(i, j), vert(i + 1, j), vert(i + 1, j + 1), vert(i, j + 1)) if x not in f]
            if len(f) > 2: bm.faces.new(f)
    if thick:
        edge = [e for e in bm.edges if e.is_boundary]; r = bmesh.ops.extrude_edge_only(bm, edges=edge); nv = [v for v in r['geom'] if isinstance(v, bmesh.types.BMVert)]
        for v in nv: v.co = hc + (v.co - hc) * (1 - thick)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    c = max(bm.faces, key=lambda f: f.calc_area())
    if c.normal.dot(c.calc_center_median() - hc) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
    solid(mat, bm, S2, True)
az = lambda a: abs(a if a < math.pi else a - 2 * math.pi)
win = lambda a, e, m=0.: (az(a) / (1.32 + m)) ** 3.2 + (abs(e - .06) / (.72 + m)) ** 3.2 < 1
F, XX, ZZ = V((0, -1, 0)), V((1, 0, 0)), V((0, 0, 1))
def tw(p): return (abs(math.cos(p) / 1.30) ** 3 + abs(math.sin(p) / (.80 if math.sin(p) > 0 else .70)) ** 3) ** (-1 / 3)   # window half-angle
def polar(mat, prof, rows, phis=None, seg=56):   # surface of revolution about the view axis; prof(t, phi) -> (theta, scale)
    P = phis or [2 * math.pi * j / seg for j in range(seg)]; closed = phis is None; m = len(P); vs = []
    for i in range(rows + 1):
        for p in P: th, sc = prof(i / rows, p); d = F * math.cos(th) + (XX * math.cos(p) + ZZ * math.sin(p)) * math.sin(th); vs.append(hc + V((d.x * E.x, d.y * E.y, d.z * E.z)) * sc)
    fs = [(i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j) for i in range(rows) for j in range(m if closed else m - 1)]
    f = fs[len(fs) // 2]; nrm = (vs[f[1]] - vs[f[0]]).cross(vs[f[2]] - vs[f[0]]); fs = [q[::-1] for q in fs] if nrm.dot(vs[f[0]] - hc) < 0 else fs; add(mat, vs, fs, [boxuv(vs, q) for q in fs], [{S2: 1.}] * len(vs))
polar('visor', lambda t, p: (max(.002, t * (tw(p) + .06)), 1.), 16)
polar('shell', lambda t, p: ((tw(p) + .012, .995 + t * 10 * .06) if t < .1 else (tw(p) + .012 + (t - .1) / .9 * .03, 1.055) if t < .16 else (tw(p) + .03 + (math.pi - tw(p) - .03) * (t - .16) / .84, 1.055)), 20)
polar('rubber', lambda t, p: (tw(p) - .035 + t * .07, 1.004 + .030 * math.sin(math.pi * min(1, t * 1.6)) ** .5), 7)
ph = [math.radians(18 + 144 * i / 26) for i in range(27)]
polar('shell', lambda t, p: (tw(p) + (-.05 + .30 * t) * min(1, math.sin((p - ph[0]) / (ph[-1] - ph[0]) * math.pi) * 2.2 + .15) , 1.058 + .045 * min(1, math.sin(math.pi * t) * 3)), 9, ph)
if 0: dome('visor', 1.0, lambda a, e: win(a, e, .14) and e > -1.0)
dome('accent', 1.060, lambda a, e: az(a) > 1.2 and abs(e - .0436) < .03, .02)
for k in (1, -1):
    c = hc + V((k * .168, -.055, .055)); cyl('metal', c + V((0, .045, 0)), c + V((0, -.030, 0)), .023, S2); cyl('lamp', c + V((0, -.0295, 0)), c + V((0, -.034, 0)), .0185, S2, .001); cyl('metal', c + V((-k * .02, .01, 0)), c + V((k * .004, .01, 0)), .013, S2)
for k in (1, -1):   # visor hinges, seal bolts
    c = hc + V((k * .1535, .012, .012)); cyl('metal', c, c + V((k * .016, 0, 0)), .030, S2, .003, 20); cyl('rubber', c + V((k * .0155, 0, 0)), c + V((k * .019, 0, 0)), .016, S2, .001, 14); [cyl('metal', c + V((k * .016, .022 * math.cos(q), .022 * math.sin(q))), c + V((k * .0185, .022 * math.cos(q), .022 * math.sin(q))), .0032, S2, .0006, 8) for q in (0, 1.57, 3.14, 4.71)]
for i in range(20): q = 2 * math.pi * i / 20; c = V((.158 * math.cos(q), .026 + .146 * math.sin(q), 1.533)); cyl('metal', c - V((0, 0, .004)), c + V((0, 0, .002)), .0042, S2, .0008, 6)
# ---- life-support pack
rbox('shell', (0, .262, 1.300), (.390, .165, .520), S2, .035, seg=3); rbox('shell', (0, .350, 1.372), (.300, .030, .290), S2, .010); rbox('rubber', (0, .3445, 1.215), (.300, .006, .006), S2, .002, seg=1); [cyl('metal', (x, .362, z), (x, .3675, z), .0055, S2, .001, 8) for x in (-.135, .135) for z in (1.245, 1.375, 1.50)]; rbox('strap', (0, .262, 1.445), (.396, .171, .024), S2, .006); rbox('strap', (0, .262, 1.150), (.396, .171, .024), S2, .006); [rbox('metal', (x, .350, z), (.030, .010, .034), S2, .003) for x in (-.165, .165) for z in (1.445, 1.150)]; rbox('metal', (0, .350, 1.105), (.330, .060, .085), S2, .012); rbox('accent', (0, .3795, 1.475), (.300, .008, .030), S2, .003)
for i in range(7): rbox('rubber', (0, .3795, 1.27 + i * .021), (.20, .010, .009), S2, .003, seg=1)
for k in (1, -1):
    cyl('metal', (k * .165, .30, 1.045), (k * .06, .30, 1.045), .040, S2, .01); cyl('strap', (k * .205, .262, 1.12), (k * .205, .262, 1.42), .030, S2, .012); hose('rubber', [(k * .19, .22, 1.42), (k * .225, .12, 1.475), (k * .165, -.06, 1.44), (k * .12, -.155, 1.36), (k * .085, -.205, 1.30)], .0115, S2)
    cyl('metal', (k * .085, -.17, 1.302), (k * .085, -.222, 1.296), .017, S2)
cyl('metal', (.14, .30, 1.55), (.14, .30, 1.60), .009, S2); cyl('rubber', (.14, .30, 1.60), (.14, .30, 1.83), .0028, S2, .001, 8)
# ---- chest control unit
q = Quaternion((1, 0, 0), .10); rbox('shell', (0, -.198, 1.215), (.205, .075, .130), S2, .014, q); rbox('rubber', (0, -.2375, 1.232), (.120, .006, .052), S2, .003, q, 2); rbox('screen', (0, -.2405, 1.232), (.104, .003, .038), S2, .001, q, 1)
for i in range(4): x = -.075 + i * .05; cyl('metal' if i != 1 else 'accent', (x, -.228, 1.180), (x, -.250, 1.178), .0105, S2, .003, 16)
for k in (1, -1): cyl('metal', (k * .080, -.228, 1.235), (k * .080, -.246, 1.233), .013, S2, .003, 18)
hose('hose', [(.10, -.18, 1.17), (.175, -.17, 1.12), (.225, -.04, 1.12), (.20, .16, 1.10), (.15, .28, 1.08)], .013, S2); hose('hose', [(-.10, -.18, 1.17), (-.18, -.165, 1.10), (-.225, -.03, 1.14), (-.20, .17, 1.12), (-.15, .28, 1.08)], .010, S2)
# ---- build meshes: fabric | hard | visor | decal
PAL = {'shell': (.60, .58, .53, .46, 0), 'accent': (1, 1, 1, .60, 2), 'metal': (.46, .44, .41, .40, 1), 'rubber': (.030, .029, .028, .72, 0), 'glove': (.50, .48, .43, .86, 0), 'pad': (.065, .078, .092, .62, 0), 'boot': (.20, .19, .175, .84, 0), 'knee': (.20, .195, .18, .74, 0), 'hose': (.16, .155, .145, .58, 0),
       'strap': (.24, .225, .19, .88, 0), 'pouch': (.46, .44, .38, .88, 0), 'lamp': (.95, .92, .85, .30, 4), 'screen': (.02, .03, .028, .20, 8)}
bpy.data.objects.remove(src); objs = []; codes = {}; group = {}
for mat, L in parts.items(): group.setdefault(mat if mat in ('fabric', 'visor') else 'hard', []).extend((mat, x) for x in L)
for mat, L in group.items():
    vs, fs, uv, ws, sm, cd = [], [], [], [], [], []
    for m0, (a, b, c, d, e) in L: k = len(vs); vs += a; fs += [tuple(i + k for i in f) for f in b]; uv += c; ws += d; sm += [e] * len(b); cd += [PAL.get(m0, (1, 1, 1, .5, 0))] * len(a)
    me = bpy.data.meshes.new(mat); me.from_pydata(vs, [], fs); ul = me.uv_layers.new(name='UVMap'); me.materials.append(bpy.data.materials.new(mat)); codes[mat] = cd
    for p, u, s in zip(me.polygons, uv, sm):
        p.use_smooth = s
        for li, q in zip(p.loop_indices, u): ul.data[li].uv = q
    if mat == 'hard':
        ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
        for i, q in enumerate(cd): ca.data[i].color = (*q[:3], 1)
        me.color_attributes.active_color = ca
    ob = bpy.data.objects.new(mat, me); bpy.context.collection.objects.link(ob)
    for i, wd in enumerate(ws):
        for b, x in wd.items():
            if x > .001: (ob.vertex_groups.get('Bip01 ' + b) or ob.vertex_groups.new(name='Bip01 ' + b)).add([i], x, 'REPLACE')
    if mat == 'hard': me.set_sharp_from_angle(angle=math.radians(38))
    if mat == 'fabric':   # smooth over the uv seam of every tube
        co = np.array([v.co[:] for v in me.vertices]); no = np.array([v.normal[:] for v in me.vertices]); key = {}
        for i, p in enumerate(co): key.setdefault(tuple((p * 1e5).round().astype(int)), []).append(i)
        for ids in key.values(): no[ids] = unit(no[ids].sum(0))
        me.normals_split_custom_set_from_vertices(no.tolist())
    ob.parent = arm; ob.modifiers.new('a', 'ARMATURE').object = arm; objs.append(ob); print(mat, len(vs), sum(len(f) - 2 for f in fs))
# ---- decals projected on the shell. atlas cells: 0 line patch, 1 sun patch, 2 name tape, 3 number
from mathutils.bvhtree import BVHTree
vs, fs, vw_ = [], [], []
for o in objs:
    if o.name in ('fabric', 'hard'): k = len(vs); names = [g.name[6:] for g in o.vertex_groups]; vs += [v.co.copy() for v in o.data.vertices]; vw_ += [{names[g.group]: g.weight for g in v.groups} for v in o.data.vertices]; fs += [[k + i for i in p.vertices] for p in o.data.polygons]
T = BVHTree.FromPolygons(vs, fs)
DV, DF, DW = vs, fs, vw_
def cloth(p, bone):   # weights of the nearest vertex of the garment
    if bone == S2: return {bone: 1.}
    i = T.find_nearest(p)[2]; return norm(dict(DW[min(DF[i], key=lambda q: (DV[q] - p).length)]))
def decal(o, d, up, w, h, cell, bone):
    d = V(d).normalized(); r = d.cross(V(up)).normalized(); u = r.cross(d); n = 8; pv, uvs = [], []
    for i in range(n + 1):
        for j in range(n + 1):
            p = V(o) + r * ((j / n - .5) * w) + u * ((i / n - .5) * h); hit = T.ray_cast(p, d, .6); m0 = T.ray_cast(V(o), d, .6)[0]; pv.append((hit[0] if hit[0] and abs((hit[0] - m0).dot(d)) < .05 else p + d * ((m0 - V(o)).dot(d) + .012)) - d * (.0050 if 'UpperArm' in bone else .0032)); uvs.append((cell[0] + j / n * cell[2], cell[1] + i / n * cell[3]))
    f = [(i * (n + 1) + j, i * (n + 1) + j + 1, (i + 1) * (n + 1) + j + 1, (i + 1) * (n + 1) + j) for i in range(n) for j in range(n)]
    return pv, f, [[uvs[k] for k in q] for q in f], [cloth(p, bone) for p in pv], True
C0, C1, C2, C3 = (0, .5, .5, .5), (.5, .5, .5, .5), (0, .25, .5, .25), (.5, 0, .5, .5); ua = J['L UpperArm'] * .72 + J['L Forearm'] * .28; D = [decal((.060, -.6, 1.400), (0, 1, 0), (0, 0, 1),   .074, .074, C0, S2), decal((-.060, -.6, 1.400), (0, 1, 0), (0, 0, 1), .088, .043, C2, S2), decal((0, .8, 1.405), (0, -1, 0), (0, 0, 1), .15, .15, C3, S2), decal((0, -.10, 2.1), (0, .35, -1), (0, .9, .3), .08, .08, C3, S2), decal((ua.x + .5, ua.y, ua.z + .46), (-.735, 0, -.677), (-.677, 0, .735), .082, .082, C1, 'L UpperArm'), decal((-ua.x - .5, ua.y, ua.z + .46), (.735, 0, -.677), (.677, 0, .735), .082, .082, C0, 'R UpperArm')]
vs, fs, uv, ws = [], [], [], []
for a, b, c, d, e in D: k = len(vs); vs += a; fs += [tuple(i + k for i in f) for f in b]; uv += c; ws += d
me = bpy.data.meshes.new('decal'); me.from_pydata(vs, [], fs); ul = me.uv_layers.new(name='UVMap'); me.materials.append(bpy.data.materials.new('decal')); ob = bpy.data.objects.new('decal', me); bpy.context.collection.objects.link(ob)
for p, u in zip(me.polygons, uv):
    p.use_smooth = True
    for li, q in zip(p.loop_indices, u): ul.data[li].uv = q
[(ob.vertex_groups.get('Bip01 ' + b) or ob.vertex_groups.new(name='Bip01 ' + b)).add([i], x, 'REPLACE') for i, w_ in enumerate(ws) for b, x in w_.items()]; ob.parent = arm; ob.modifiers.new('a', 'ARMATURE').object = arm; objs.append(ob)
B.bake_ao(objs)
for o in objs:
    if o.name == 'hard':
        at = o.data.attributes['_ao']
        for i, q in enumerate(codes['hard']): v = at.data[i].vector; at.data[i].vector = (v[0], v[1], q[4] + min(.95, q[3]))
from PIL import Image
T_ = '/root/w/scratch/ppl/tex/suit/'; os.makedirs(T_, exist_ok=True)
for a, n, q in ((Cimg ** (1 / 2.2), 'c', 88), (Nimg, 'n', 90), (Oimg, 'o', 82)): im = Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype('uint8')); im = im if n != 'o' else im.resize((1024, 1024), Image.LANCZOS); im.save(T_ + f'fabric_{n}.webp', quality=q, method=5)
print('tris', sum(len(p.vertices) - 2 for o in objs for p in o.data.polygons))
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=B.OUT + 'suit.glb', export_format='GLB', use_selection=True, export_yup=True, export_animations=False, export_skins=True, export_morph=False, export_attributes=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_materials='EXPORT', export_image_format='NONE', export_def_bones=False, export_rest_position_armature=True)
