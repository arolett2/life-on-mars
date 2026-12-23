"""Fast mesh soups for the ship: thousands of small parts, explicit normals, metre UVs, one art atlas, own lightmap charts.
Everything visible is NC_ (no collision); collision is a handful of COL_ boxes.  Blender axes: X right (starboard), Y forward, Z up."""
import sys, math, random, json, os, time
sys.path.insert(0, '/root/w/game/tools/bl')
from kit import *
import kit
from PIL import Image, ImageDraw, ImageFont, ImageFilter
R = random.Random(7)
I4 = Matrix.Identity(4)
STACK = [I4]
SOUP = {}     # (name, material, lm) -> dict of lists
CHARTS = []   # [w, h, scale]
DYN = [None]  # current dynamic group
ZONE = ['f']   # f flight deck, n node, w wardroom: one reflection probe each
DYNS = {}     # name -> world matrix

def T(x=0, y=0, z=0): return Matrix.Translation((x, y, z))
def Rx(a): return Matrix.Rotation(math.radians(a), 4, 'X')
def Ry(a): return Matrix.Rotation(math.radians(a), 4, 'Y')
def Rz(a): return Matrix.Rotation(math.radians(a), 4, 'Z')
def S(x, y=None, z=None): return Matrix.Diagonal((x, y if y is not None else x, z if z is not None else x, 1))
def frame(o, x, y):
    """matrix with origin o, local x along x, y along y, z = x cross y"""
    x = Vector(x).normalized(); y = Vector(y).normalized(); z = x.cross(y).normalized(); y = z.cross(x)
    m = Matrix((x, y, z)).transposed().to_4x4(); m.translation = Vector(o); return m

class at:
    def __init__(s, m): s.m = m
    def __enter__(s): STACK.append(STACK[-1] @ s.m)
    def __exit__(s, *a): STACK.pop()
class dyn:
    """parts made inside go to a movable node DYN_name whose origin is matrix m (relative to the current stack)"""
    def __init__(s, name, m=I4): s.name, s.m = name, m
    def __enter__(s): s.keep = list(STACK); DYNS[s.name] = STACK[-1] @ s.m; STACK[:] = [I4]; DYN[0] = s.name
    def __exit__(s, *a): STACK[:] = s.keep; DYN[0] = None

CUR = [(1, 1, 1)]; JR = random.Random(3)
def share(mat):
    """paint, cloth, plastic and leather share one material each; the tint travels as vertex colour"""
    head, _, opt = mat.partition('~'); slot, _, tint = head.partition('@')
    if slot not in ('metal_painted', 'fabric', 'plastic', 'leather'): return mat, (1, 1, 1)
    o = dict(kv.split('=') for kv in opt.split(',') if '=' in kv)
    if slot == 'metal_painted': w = float(o.get('wear', .3)); o = {'wear': '0' if w < .05 else '0.3' if w < .55 else '0.5', 'n': '.4'}
    elif slot == 'plastic': o = {'rough': o['rough']} if float(o.get('rough', .45)) < .3 else {}
    elif slot == 'fabric': o = {'scale': o.get('scale', '.5')}
    elif slot == 'leather': o = {'scale': '.45', 'n': '.6'}
    return 'vc_' + slot + ('~' + ','.join(f'{a}={b}' for a, b in o.items()) if o else ''), aged(srgb(tint or SLOTS[slot].get('tint', 'FFFFFF')))
def aged(c):
    """no two parts came from the same batch or got the same sun: each part a little lighter, darker or yellower"""
    k = JR.uniform(.86, 1.06); y = JR.uniform(0, .09); return (min(1, c[0] * k), min(1, c[1] * k * (1 - y * .35)), min(1, c[2] * k * (1 - y * 1.5)))
def soup(mat, lm):
    mat, CUR[0] = share(mat); k = (DYN[0], mat, bool(lm) and DYN[0] is None, ZONE[0])
    if k not in SOUP: SOUP[k] = dict(P=[], N=[], U=[], L=[], C=[], F=[], V=[])
    return SOUP[k]
def chart(w, h, s=1.0): CHARTS.append((max(w, 1e-3), max(h, 1e-3), s, ZONE[0])); return len(CHARTS) - 1

def poly(s, M, pts, nrm, uv=None, ch=-1, luv=None):
    M3 = M.to_3x3()
    W = [M @ Vector(p) for p in pts]
    nn = [(M3 @ Vector(n)).normalized() for n in (nrm if isinstance(nrm[0], (tuple, list, Vector)) else [nrm] * len(pts))]
    if uv is None:
        g = sum(nn, Vector()); a = [abs(c) for c in g]; ax = a.index(max(a))
        uv = [(c.x, c.y) if ax == 2 else ((c.y if g.x > 0 else -c.y), c.z) if ax == 0 else ((-c.x if g.y > 0 else c.x), c.z) for c in W]
    s['P'] += [tuple(c) for c in W]; s['N'] += [tuple(n) for n in nn]; s['U'] += uv
    s['L'] += luv or [(0, 0)] * len(pts); s['C'] += [ch] * len(pts); s['F'].append(len(pts)); s['V'] += [CUR[0]] * len(pts)

def cbox(size, m, mat, ch=.003, lm=1, faces='xXyYzZ', uvz=None):
    """box centred on m with one-segment chamfer shaded round. uvz: atlas rect for the +Z face"""
    M = STACK[-1] @ m; s = soup(mat, lm); h = [c / 2 for c in size]; ch = min(ch, min(h) * .9); q = [c - ch for c in h]
    for ax in range(3):
        for sg in (-1, 1):
            if 'xyz'[ax] * (sg < 0) + 'XYZ'[ax] * (sg > 0) not in faces: continue
            a, b = [(1, 2), (2, 0), (0, 1)][ax]
            n = [0, 0, 0]; n[ax] = sg
            def V(i, j, lvl):  # lvl 0 on the face, 1 = half way over the edge
                p = [0, 0, 0]; p[a] = i; p[b] = j; p[ax] = sg * lvl; return tuple(p)
            c = chart(2 * h[a], 2 * h[b], lm) if lm and not DYN[0] else -1
            L = lambda p: (p[a] + h[a], p[b] + h[b])
            quad = [V(-q[a], -q[b], h[ax]), V(q[a], -q[b], h[ax]), V(q[a], q[b], h[ax]), V(-q[a], q[b], h[ax])]
            if sg < 0: quad = quad[::-1]
            uv = None
            if uvz is not None and ax == 2 and sg > 0: u0, v0, u1, v1 = uvz; uv = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
            poly(s, M, quad, tuple(n), uv, c, [L(p) for p in quad])
            if ch <= 0: continue
            # each face owns half of its four chamfers: strip from face border to mid-edge
            hc = ch * .5; e = [(-1, 0), (1, 0), (0, -1), (0, 1)]
            for (i, j) in e:
                if i: p0, p1 = (i * q[a], -q[b]), (i * q[a], q[b]); o0, o1 = (i * (q[a] + hc), -q[b] - hc * .6), (i * (q[a] + hc), q[b] + hc * .6)
                else: p0, p1 = (-q[a], j * q[b]), (q[a], j * q[b]); o0, o1 = (-q[a] - hc * .6, j * (q[b] + hc)), (q[a] + hc * .6, j * (q[b] + hc))
                f = [V(*p0, h[ax]), V(*p1, h[ax]), V(*o1, h[ax] - hc), V(*o0, h[ax] - hc)]
                m2 = [0, 0, 0]; m2[ax] = sg * .72; m2[a if i else b] = i or j; m2 = Vector(m2).normalized()
                ns = [tuple(n), tuple(n), tuple(m2), tuple(m2)]
                v1 = Vector(f[1]) - Vector(f[0]); v2 = Vector(f[2]) - Vector(f[0])
                if v1.cross(v2).dot(Vector(n)) < 0: f = f[::-1]; ns = ns[::-1]
                uv = None
                if uvz is not None and ax == 2 and sg > 0:
                    u0, v0, u1, v1_ = uvz; uv = [(u0 + (u1 - u0) * min(1, max(0, (p[a] + h[a]) / (2 * h[a]))), v0 + (v1_ - v0) * min(1, max(0, (p[b] + h[b]) / (2 * h[b])))) for p in f]
                poly(s, M, f, ns, uv, c, [L(p) for p in f])

def lat(prof, m, mat, seg=16, lm=1, flat=False, ang=360, atlas=None):
    """revolve [(r,z)..] about local Z. Sharp creases where consecutive profile points repeat. atlas: rect used by the top disc"""
    M = STACK[-1] @ m; s = soup(mat, lm); runs = [[prof[0]]]
    for a, b in zip(prof, prof[1:]):
        if a == b: runs.append([b])
        else: runs[-1].append(b)
    for run in runs:
        if len(run) < 2: continue
        ln = [0]
        for a, b in zip(run, run[1:]): ln.append(ln[-1] + math.dist(a, b))
        rm = max(r for r, z in run); W = math.radians(ang) * rm; c = chart(W, ln[-1], lm) if lm and not DYN[0] else -1
        nr = []
        for i in range(len(run)):
            a, b = run[max(i - 1, 0)], run[min(i + 1, len(run) - 1)]; d = Vector((b[0] - a[0], b[1] - a[1])); d.normalize(); nr.append((d.y, -d.x))
        for k in range(seg):
            t0, t1 = [math.radians(ang) * (k + e) / seg for e in (0, 1)]; tm = (t0 + t1) / 2
            for i in range(len(run) - 1):
                (r0, z0), (r1, z1) = run[i], run[i + 1]; n0, n1 = nr[i], nr[i + 1]; A = [(t0, r0, z0, n0, i), (t1, r0, z0, n0, i), (t1, r1, z1, n1, i + 1), (t0, r1, z1, n1, i + 1)]
                if r0 < 1e-7: A = [A[0], A[2], A[3]]
                elif r1 < 1e-7: A = [A[0], A[1], A[2]]
                P = [(r * math.cos(t), r * math.sin(t), z) for t, r, z, n, j in A]
                N = [(n[0] * math.cos(tm if flat else t), n[0] * math.sin(tm if flat else t), n[1]) for t, r, z, n, j in A]
                uv = None
                if atlas: u0, v0, u1, v1 = atlas; uv = [(u0 + (u1 - u0) * (.5 + .5 * p[0] / rm), v0 + (v1 - v0) * (.5 + .5 * p[1] / rm)) for p in P]
                elif mat[:3] != 'art': uv = [(t * rm + M.translation.x, ln[j] + M.translation.z) for t, r, z, n, j in A]
                poly(s, M, P, N, uv, c, [(t * rm, ln[j]) for t, r, z, n, j in A])

def cylz(r, h, m, mat, seg=16, ch=.002, lm=1, r2=None, **k):
    r2 = r if r2 is None else r2; ch = min(ch, h * .4, r2 * .5)
    lat([(r, 0), (r2, h - ch), (r2, h - ch), (r2 - ch, h), (r2 - ch, h), (0, h)], m, mat, seg, lm, **k)

def tube(pts, r, mat, sides=8, bend=.05, lm=.5, caps=False):
    P = [Vector(p) for p in pts]; path = [P[0]]
    for i in range(1, len(P) - 1):
        a, b, c = P[i - 1], P[i], P[i + 1]; d1, d2 = a - b, c - b; k = min(bend, d1.length * .45, d2.length * .45); st, e = b + d1.normalized() * k, b + d2.normalized() * k
        path += [st.lerp(b, t).lerp(b.lerp(e, t), t) for t in (0, .33, .67, 1)]
    path.append(P[-1]); M = STACK[-1]; s = soup(mat, lm); N = (path[1] - path[0]).orthogonal().normalized(); rings = []; ln = 0; prev = path[0]; Ls = []
    for i, p in enumerate(path):
        t = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized(); N = (N - t * N.dot(t)).normalized(); B = t.cross(N)
        rings.append([(p + (N * math.cos(2 * math.pi * k / sides) + B * math.sin(2 * math.pi * k / sides)) * r, N * math.cos(2 * math.pi * k / sides) + B * math.sin(2 * math.pi * k / sides)) for k in range(sides + 1)]); ln += (p - prev).length; prev = p; Ls.append(ln)
    w = 2 * math.pi * r; c = chart(ln, w, lm) if lm and not DYN[0] else -1
    for i in range(len(path) - 1):
        for k in range(sides):
            q = [(rings[i][k], Ls[i], k), (rings[i][k + 1], Ls[i], k + 1), (rings[i + 1][k + 1], Ls[i + 1], k + 1), (rings[i + 1][k], Ls[i + 1], k)]
            poly(s, M, [a[0] for a, l, j in q], [a[1] for a, l, j in q], [(l, w * j / sides) for a, l, j in q], c, [(l, w * j / sides) for a, l, j in q])

def sleeve(pts, radii, mat, folds=0, amp=.0, seg=18, rings=40, lm=1, flat=1.0, up=None, wr=.004, seed=0, caps=True):
    """cloth tube with changing width: radii [(t, r)..] along the path, folds = ring shaped creases, flat = depth / width. up: which way the depth points"""
    from mathutils import noise
    P = [Vector(p) for p in pts]; L = [0]
    for a, b in zip(P, P[1:]): L.append(L[-1] + (b - a).length)
    def at_(t):  # Catmull-Rom through the points
        d = t * L[-1]; i = min(max(sum(1 for l in L if l <= d) - 1, 0), len(P) - 2); f = (d - L[i]) / max(L[i + 1] - L[i], 1e-9); a, b, c, e = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)]
        return .5 * ((2 * b) + (c - a) * f + (2 * a - 5 * b + 4 * c - e) * f * f + (3 * b - a - 3 * c + e) * f ** 3)
    def rad(t):
        for (t0, r0), (t1, r1) in zip(radii, radii[1:]):
            if t <= t1: f = (t - t0) / max(t1 - t0, 1e-9); f = f * f * (3 - 2 * f); return r0 + (r1 - r0) * f
        return radii[-1][1]
    U = Vector(up or (0, 0, 1)); G = []
    for i in range(rings + 1):
        t = i / rings; p = at_(t); d = (at_(min(1, t + .01)) - at_(max(0, t - .01))).normalized(); W = d.cross(U).normalized(); D_ = W.cross(d); r = rad(t); row = []
        for k in range(seg + 1):
            a = 2 * math.pi * (k % seg) / seg; o = W * math.cos(a) + D_ * (math.sin(a) * flat); q = p + o * r; f = 0
            if folds: ph = t * folds + .22 * noise.noise(Vector((math.cos(a) * 1.3, math.sin(a) * 1.3, t * 3 + seed))) * 2; f = -(abs(math.cos(math.pi * ph)) ** 6) * amp + amp * .3
            f += noise.fractal(q * 14 + Vector((seed, 0, 0)), 1, 2, 3) * wr; row.append(q + o.normalized() * f)
        G.append(row)
    M = STACK[-1]; s = soup(mat, lm); r0 = max(r for _, r in radii); w = 2 * math.pi * r0; c = chart(L[-1], w, lm) if lm and not DYN[0] else -1
    N = [[None] * (seg + 1) for _ in G]
    for i in range(rings + 1):
        for k in range(seg + 1): u = G[min(i + 1, rings)][k] - G[max(i - 1, 0)][k]; v = G[i][(k + 1) % seg] - G[i][(k - 1) % seg]; n_ = v.cross(u); N[i][k] = n_.normalized() if n_.length > 1e-9 else Vector((0, 0, 1))
    ctr = at_(.5); sg = 1 if N[rings // 2][0].dot(G[rings // 2][0] - ctr) > 0 else -1
    for i in range(rings):
        for k in range(seg):
            q = [(i, k), (i, k + 1), (i + 1, k + 1), (i + 1, k)]; q = q if sg > 0 else q[::-1]; pp = [G[a][b] for a, b in q]
            if (pp[1] - pp[0]).cross(pp[2] - pp[0]).dot(N[i][k] * sg) < 0: q = q[::-1]
            poly(s, M, [G[a][b] for a, b in q], [N[a][b] * sg for a, b in q], [(w * b / seg, L[-1] * a / rings) for a, b in q], c, [(L[-1] * a / rings, w * b / seg) for a, b in q])
    if caps:
        for i, e in ((0, -1), (rings, 1)):
            cc = sum(G[i][:seg], Vector()) / seg; d = (at_(1) - at_(.98)) if e > 0 else (at_(0) - at_(.02)); d.normalize()
            for k in range(seg):
                t3 = [cc + d * .004, G[i][k], G[i][k + 1]]; t3 = t3 if (t3[1] - t3[0]).cross(t3[2] - t3[0]).dot(d) > 0 else [t3[0], t3[2], t3[1]]; poly(s, M, t3, tuple(d), None, c, [(L[-1] * i / rings, w * k / seg)] * 3)

def drape(top, h, mat, amp=.022, wave=.05, thick=.004, n=None, rows=10, lm=1, flare=1.0, seed=0):
    """hanging cloth along a polyline of (x, z): real folds, two sided, hem swings. local y is up, top edge at y = 0"""
    from mathutils import noise
    P = [Vector((x, 0, z)) for x, z in top]; L = [0]
    for a, b in zip(P, P[1:]): L.append(L[-1] + (b - a).length)
    n = n or max(8, int(L[-1] / wave * 9)); M = STACK[-1]; s = soup(mat, lm)
    def pt(i, j):
        d = L[-1] * i / n; k = min(max(sum(1 for l in L if l <= d) - 1, 0), len(P) - 2); f = (d - L[k]) / max(L[k + 1] - L[k], 1e-9); p = P[k].lerp(P[k + 1], f); t = (P[k + 1] - P[k]).normalized(); o = Vector((-t.z, 0, t.x)); v = j / rows
        w = math.sin(d / wave * 2 * math.pi + 1.4 * noise.noise(Vector((d * 6, v * 1.2, seed)))) * amp * (.55 + .45 * v * flare) + noise.noise(Vector((d * 9, v * 3, seed + 5))) * amp * .5; return p + o * w + Vector((0, -h * v, 0))
    G = [[pt(i, j) for j in range(rows + 1)] for i in range(n + 1)]
    for side in (1, -1):
        c = chart(L[-1] * 1.6, h, lm) if lm and not DYN[0] else -1; N = {}
        for i in range(n + 1):
            for j in range(rows + 1): N[i, j] = (G[min(i + 1, n)][j] - G[max(i - 1, 0)][j]).cross(G[i][max(j - 1, 0)] - G[i][min(j + 1, rows)]).normalized() * side
        for i in range(n):
            for j in range(rows):
                q = [(i, j + 1), (i + 1, j + 1), (i + 1, j), (i, j)]; q = q if side > 0 else q[::-1]
                poly(s, M, [G[a][b] + N[a, b] * thick * .5 for a, b in q], [N[a, b] for a, b in q], [(L[-1] * 1.6 * a / n, -h * b / rows) for a, b in q], c, [(L[-1] * 1.6 * a / n, h * b / rows) for a, b in q])

def droop(a, b, sag, r, mat, n=8, wob=0, **k):
    a, b = Vector(a), Vector(b); L = (b - a).length
    tube([a.lerp(b, i / n) - Vector((0, 0, sag * 4 * (i / n) * (1 - i / n))) + (Vector((R.uniform(-1, 1), R.uniform(-1, 1), R.uniform(-1, 1))) * wob if 0 < i < n else Vector()) for i in range(n + 1)], r, mat, bend=L / n * .4, **k)

def pillow(size, m, mat, k=5, n=7, wr=.012, seed=None, lm=1, tuft=None, back=True):
    """soft bag / cushion. wr: wrinkle height; tuft=(nx,ny,depth): quilting on +Z"""
    from mathutils import noise
    M = STACK[-1] @ m; s = soup(mat, lm); h = [c / 2 for c in size]; seed = R.random() * 99 if seed is None else seed; ou, ov = M.translation.x + M.translation.y, M.translation.z
    def pos(v):
        l = sum(abs(c) ** k for c in v) ** (1 / k); p = Vector([v[i] / l * h[i] for i in range(3)])
        d = Vector([v[i] / h[i] for i in range(3)]).normalized()
        f = noise.fractal(p * 9 + Vector((seed, 0, 0)), 1, 2, 3) * wr + abs(noise.noise(p * 5 + Vector((0, seed, 0)))) * wr
        if tuft and v[2] > .9: f -= tuft[2] * (abs(math.cos(math.pi * tuft[0] * (v[0] * .5 + .5))) ** 9 + (abs(math.cos(math.pi * tuft[1] * (v[1] * .5 + .5))) ** 9 if tuft[1] else 0)) * (1 - max(abs(v[0]), abs(v[1])) ** 6)
        return p + d * f
    for ax in range(3):
        a, b = [(1, 2), (2, 0), (0, 1)][ax]
        na, nb = (n * 3 if tuft and ax == 2 else n), (n * 3 if tuft and ax == 2 else n)
        for sg in (-1, 1):
            if ax == 2 and sg < 0 and not back: continue
            c = chart(2 * h[a], 2 * h[b], lm) if lm and not DYN[0] else -1
            def V(u, v): p = [0, 0, 0]; p[a] = u; p[b] = v; p[ax] = sg; return p
            G = [[None] * (nb + 1) for _ in range(na + 1)]
            for i in range(na + 1):
                for j in range(nb + 1):
                    u, v = 2 * i / na - 1, 2 * j / nb - 1; p = pos(V(u, v)); e = .04; n_ = (pos(V(u + e, v)) - p).cross(pos(V(u, v + e)) - p) * sg; G[i][j] = (p, n_.normalized() if n_.length > 1e-9 else Vector(V(0, 0)), (h[a] * (u + 1), h[b] * (v + 1)))
            for i in range(na):
                for j in range(nb):
                    q = [G[i][j], G[i + 1][j], G[i + 1][j + 1], G[i][j + 1]]
                    if sg < 0: q = q[::-1]
                    poly(s, M, [g[0] for g in q], [g[1] for g in q], [(g[2][0] + ou, g[2][1] + ov) for g in q], c, [g[2] for g in q])

def rrect(w, h, r, n=5):
    out = []
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for i in range(n + 1): a = math.radians(a0 + 90 * i / n); out.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return out
def rquad(P, r, n=5):
    """rounded polygon from corner points (ccw)"""
    out = []; k = len(P)
    for i in range(k):
        a, b, c = [Vector(P[(i + j) % k]) for j in (-1, 0, 1)]; d1, d2 = (a - b), (c - b); q = min(r, d1.length * .45, d2.length * .45); s, e = b + d1.normalized() * q, b + d2.normalized() * q
        out += [tuple(s.lerp(b, t).lerp(b.lerp(e, t), t)) for t in [j / n for j in range(n + 1)]]
    return out
def inset(P, d):
    k = len(P); out = []
    for i in range(k):
        a, b, c = [Vector(P[(i + j) % k]) for j in (-1, 0, 1)]; n1 = (b - a).normalized(); n2 = (c - b).normalized(); n1 = Vector((-n1.y, n1.x)); n2 = Vector((-n2.y, n2.x)); m = (n1 + n2); m = m / max(m.dot(n1), .3); out.append(tuple(b + m * d))
    return out

def ringfill(outer, inner, m, mat, z=0, lm=1, flip=False):
    """flat polygon with hole at height z (faces +Z). outer/inner: ccw outlines"""
    from mathutils.geometry import tessellate_polygon
    M = STACK[-1] @ m; s = soup(mat, lm); rings = [outer] + ([inner] if inner else []); pts = [p for r in rings for p in r]; x0 = min(p[0] for p in pts); y0 = min(p[1] for p in pts); c = chart(max(p[0] for p in pts) - x0, max(p[1] for p in pts) - y0, lm) if lm and not DYN[0] else -1
    for t in tessellate_polygon([[Vector((x, y, 0)) for x, y in r] for r in rings]):
        p = [pts[i] for i in t]; A = (p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[2][0] - p[0][0]) * (p[1][1] - p[0][1])
        if abs(A) < 1e-10: continue
        if (A < 0) != flip: p = p[::-1]
        poly(s, M, [(x, y, z) for x, y in p], (0, 0, -1 if flip else 1), None, c, [(x - x0, y - y0) for x, y in p])
def loft(A, za, B, zb, m, mat, lm=1, crease=False, uvs=None):
    """band between two closed outlines with the same number of points; visible side is to the right of travel (inside of a hole when ccw and za>zb)"""
    M = STACK[-1] @ m; s = soup(mat, lm); n = len(A); PA = [Vector((*p, za)) for p in A]; PB = [Vector((*p, zb)) for p in B]; L = [0]
    for i in range(n): L.append(L[-1] + max((PA[(i + 1) % n] - PA[i]).length, (PB[(i + 1) % n] - PB[i]).length))
    H = sum((PA[i] - PB[i]).length for i in range(n)) / n; c = chart(L[-1], H, lm) if lm and not DYN[0] else -1; fn = []
    for i in range(n):
        d = (PA[(i + 1) % n] - PA[i]) if (PA[(i + 1) % n] - PA[i]).length > 1e-7 else (PB[(i + 1) % n] - PB[i]); fn.append(d.cross(PB[i] - PA[i]).normalized() if d.length > 1e-7 else Vector((0, 0, 0)))
    vn = [(fn[i - 1] + fn[i]).normalized() if (fn[i - 1].dot(fn[i]) > .5) else None for i in range(n)]
    for i in range(n):
        j = (i + 1) % n
        if fn[i].length < .5: continue
        ni, nj = (fn[i] if vn[i] is None or crease else vn[i]), (fn[i] if vn[j] is None or crease else vn[j])
        # winding so that the face normal equals fn
        q = [(PA[i], ni, (L[i], 0)), (PA[j], nj, (L[i + 1], 0)), (PB[j], nj, (L[i + 1], H)), (PB[i], ni, (L[i], H))]
        poly(s, M, [a[0] for a in q], [a[1] for a in q], None, c, [a[2] for a in q])

def quad3(corners, mat, uv=None, lm=1, two=False):
    """planar quad from 4 world corners (ccw seen from the visible side)"""
    c = [Vector(p) for p in corners]; n = (c[1] - c[0]).cross(c[3] - c[0]).normalized(); s = soup(mat, lm); w, h = (c[1] - c[0]).length, (c[3] - c[0]).length; k = chart(w, h, lm) if lm and not DYN[0] else -1
    poly(s, STACK[-1], c, tuple(n), uv, k, [(0, 0), (w, 0), (w, h), (0, h)])
def plate(w, h, m, mat, uv=None, lm=1):
    with at(m): quad3([(-w / 2, -h / 2, 0), (w / 2, -h / 2, 0), (w / 2, h / 2, 0), (-w / 2, h / 2, 0)], mat, uv or [(0, 0), (1, 0), (1, 1), (0, 1)], lm)

def col(size, loc, rot=(0, 0, 0)): return box('COL_b', size, loc, 'plastic', bevel=0, rot=rot)

# ------------------------------------------------------------------ art atlas
ATLAS = 4096
class Art:
    """images are collected first; UVs are virtual (image i lives at u 2i..2i+1) and mapped once everything is known"""
    img = None; ims = []; used = 0
    @classmethod
    def put(c, im): c.ims.append(im); i = len(c.ims) - 1; return (i * 2.0, 0.0, i * 2.0 + 1, 1.0)
    @classmethod
    def pack(c):
        k = 1.0
        while True:
            sz = [(max(4, int(m.size[0] * k)), max(4, int(m.size[1] * k))) for m in c.ims]; pos = [None] * len(sz); x = y = row = 0; p = 6; ok = True
            for i in sorted(range(len(sz)), key=lambda i: -sz[i][1]):
                w, h = sz[i]
                if x + w + p > ATLAS: x = 0; y += row + p; row = 0
                if y + h + p > ATLAS: ok = False; break
                pos[i] = (x + 3, y + 3); x += w + p; row = max(row, h)
            if ok: break
            k *= .97
        c.img = Image.new('RGB', (ATLAS, ATLAS), (120, 120, 116)); c.rects = []
        for m, (w, h), (x, y) in zip(c.ims, sz, pos):
            m = m.resize((w, h), Image.LANCZOS) if m.size != (w, h) else m; c.img.paste(m.resize((w + 6, h + 6)), (x - 3, y - 3)); c.img.paste(m, (x, y)); c.rects.append((x / ATLAS, 1 - (y + h) / ATLAS, w / ATLAS, h / ATLAS))
        c.used = y + row; print(f'[art] {len(sz)} images, scale {k:.2f}, used {c.used}')
    @classmethod
    def remap(c, U): i = np.floor(U[:, 0] / 2 + 1e-6).astype(int).clip(0, len(c.rects) - 1); r = np.array(c.rects)[i]; return np.stack([r[:, 0] + (U[:, 0] - 2 * i) * r[:, 2], r[:, 1] + U[:, 1] * r[:, 3]], 1)
FD = '/usr/share/fonts/truetype/liberation/'; FS = '/root/w/src/ship/'
_f = {}
def font(kind, px):
    k = (kind, int(px))
    if k not in _f: _f[k] = ImageFont.truetype({'b': FD + 'LiberationSans-Bold.ttf', 'r': FD + 'LiberationSans-Regular.ttf', 'm': FD + 'LiberationMono-Bold.ttf', 'hand': FS + 'HomemadeApple-Regular.ttf', 'mark': FS + 'PermanentMarker-Regular.ttf', 'rock': FS + 'RockSalt-Regular.ttf'}[kind], max(5, int(px)))
    return _f[k]
def worn(im, amt=1.0, seed=0, edge=14, bare=(176, 174, 168)):
    """scratches, grime, chipped border"""
    rs = np.random.RandomState(seed); a = np.asarray(im).astype(np.float32); h, w = a.shape[:2]
    lo = Image.fromarray((rs.rand(max(2, h // 40), max(2, w // 40)) * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC); n = np.asarray(lo).astype(np.float32) / 255
    fi = Image.fromarray((rs.rand(max(2, h // 5), max(2, w // 5)) * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC); f = np.asarray(fi).astype(np.float32) / 255
    a *= (1 - .16 * amt * n - .08 * amt * f)[..., None]; a += rs.randn(h, w, 1) * 2.2
    if edge:
        yy, xx = np.mgrid[0:h, 0:w]; d = np.minimum(np.minimum(xx, w - 1 - xx), np.minimum(yy, h - 1 - yy)); c = (d < edge * (f * .9 + n * 1.5 - 1.22) * amt)[..., None]; a = np.where(c, np.array(bare) * (.8 + .3 * f[..., None]), a)
    im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)); d = ImageDraw.Draw(im, 'RGBA')
    for _ in range(int(w * h / 26000 * amt)):
        x, y = rs.randint(w), rs.randint(h); l = rs.exponential(40); t = rs.uniform(0, 6.3); d.line((x, y, x + l * math.cos(t), y + l * math.sin(t)), fill=(205, 203, 196, int(rs.randint(20, 90))), width=1)
    return im
def text(d, xy, s, f, fill, anchor='mm', gap=None): d.text(xy, s, font=f, fill=fill, anchor=anchor)

# ------------------------------------------------------------------ build
def pack_zone(size, idx, pad=1.5):
    """shelf-pack the charts of one zone as large as they fit; returns {chart: (x, y)} and px per metre"""
    order = sorted(idx, key=lambda i: -CHARTS[i][1] * CHARTS[i][2])
    def pack(sc):
        pos = {}; x = y = row = 0
        for i in order:
            w, h, s, _ = CHARTS[i]; w, h = max(w * s * sc, 2.0) + pad * 2, max(h * s * sc, 2.0) + pad * 2
            if w > size: return None
            if x + w > size: x = 0; y += row; row = 0
            if y + h > size: return None
            pos[i] = (x + pad, y + pad); x += w; row = max(row, h)
        return pos
    lo, hi = 1, 3000
    for _ in range(22):
        mid = (lo + hi) / 2
        if pack(mid): lo = mid
        else: hi = mid
    return pack(lo), lo

def build(name, sizes, bake=()):
    """sizes: {zone: (pixels, samples)}; each zone has its own atlas <name>_<zone>_lm.webp. bake: zones to bake now, the others reuse the last bake (ranges live in /root/w/src/ship/<name>_lm.json)"""
    t = time.time(); Art.pack(); lay = {}
    for z, (size, _) in sizes.items(): lay[z] = pack_zone(size, [i for i, c in enumerate(CHARTS) if c[3] == z]); print(f'[charts] {z}: {len(lay[z][0])} at {lay[z][1]:.0f} px/m')
    po = np.zeros((len(CHARTS) + 1, 2)); cs = np.array([c[2] for c in CHARTS] + [1.0]); objs = {z: [] for z in sizes}; empt = {}
    for z in lay:
        for i, p in lay[z][0].items(): po[i] = p
    for n_, M in DYNS.items():
        e = bpy.data.objects.new('DYN_' + n_, None); link(e); e.matrix_world = M; empt[n_] = e
    tris = 0
    for (dn, mt, lmd, zn), s in SOUP.items():
        n = len(s['P']); me = bpy.data.meshes.new('m'); me.vertices.add(n); me.vertices.foreach_set('co', np.array(s['P'], np.float32).ravel()); me.loops.add(n); me.loops.foreach_set('vertex_index', np.arange(n)); F = np.array(s['F']); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.concatenate([[0], np.cumsum(F)[:-1]]))
        me.uv_layers.new(name='UVMap'); U = np.array(s['U'], np.float64); U = Art.remap(U) if mt.startswith('art') else U; me.uv_layers['UVMap'].data.foreach_set('uv', U.astype(np.float32).ravel())
        if lmd:
            C = np.array(s['C']); L = np.array(s['L'], float) * (cs[C] * lay[zn][1])[:, None] + po[C]; me.uv_layers.new(name='LM'); me.uv_layers['LM'].data.foreach_set('uv', (L / sizes[zn][0]).astype(np.float32).ravel())
        if mt.startswith('vc_'): ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER'); ca.data.foreach_set('color', np.concatenate([np.array(s['V'], np.float32), np.ones((n, 1), np.float32)], 1).ravel())
        me.update(calc_edges=True); me.polygons.foreach_set('use_smooth', [True] * len(F)); me.normals_split_custom_set(np.array(s['N'], np.float32)); tris += int((F - 2).sum())
        nm = f'DYN_{dn}_{mt}' if dn else f'NC_{zn}_' + ('lm_' if lmd else 'x_') + mt; o = link(bpy.data.objects.new(nm, me)); me.materials.append(smat(mt))
        if dn: o.parent = empt[dn]
        if lmd: objs[zn].append(o)
    print(f'[build] {len(SOUP)} soups, {tris / 1000:.0f}k tris, {time.time() - t:.0f}s, atlas used {Art.used}', flush=True); RJ = f'{FS}{name}_lm.json'; rj = json.load(open(RJ)) if os.path.exists(RJ) else {}
    for z in sizes:
        f = f'{name}_{z}_lm.webp'
        if z in bake: rj[z] = bake_soup(f, objs[z], *sizes[z]); json.dump(rj, open(RJ, 'w'))
        if z in rj: kit.ZONES.append((z, {o.name for o in objs[z]}, f, rj[z]))

def smat(name):
    if name in bpy.data.materials: return bpy.data.materials[name]
    slot = name.partition('~')[0].partition('@')[0]
    if slot in SLOTS or slot == 'emissive': return kit.mat(name)
    if name.startswith('vc_'):
        m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; sl = SLOTS[slot[3:]]; a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Col'; mx = nt.nodes.new('ShaderNodeVectorMath'); mx.operation = 'MULTIPLY'; mx.inputs[1].default_value = sl['color']; nt.links.new(a.outputs[0], mx.inputs[0]); nt.links.new(mx.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = .6; return m
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (.23, .23, .21, 1); b.inputs['Roughness'].default_value = .6
    if name == 'visor': b.inputs['Base Color'].default_value = (.5, .33, .1, 1)
    glow = {'scr_': ((.12, .3, .32), 1.2), 'led_': ((0, 0, 0), 0)}.get(name[:4])
    if name.startswith('scr_'): b.inputs['Base Color'].default_value = (.02, .02, .02, 1); b.inputs['Emission Color'].default_value = (.25, .6, .7, 1); b.inputs['Emission Strength'].default_value = .8
    return m

def fill(A):
    """texels nobody can see (outside the charts, or buried inside something) take the colour of the nearest one that is seen, so nothing dark leaks in at edges"""
    from scipy.ndimage import distance_transform_edt, median_filter
    rgb = np.nan_to_num(A[..., :3]); l = rgb.sum(-1); ok = (A[..., 3] > .5) & (l > 1e-5); m = median_filter(np.where(ok, l, 0), size=5); hot = ok & (l > 6 * m + .05) & (m > 0); rgb[hot] *= ((3 * m + .02) / np.maximum(l, 1e-6))[hot][:, None]
    i = distance_transform_edt(~ok, return_distances=False, return_indices=True); print(f'[fill] seen {ok.mean():.3f} of the atlas, {(A[..., 3] > .5).mean():.3f} covered, {hot.sum()} fireflies', flush=True); return rgb[i[0], i[1]], ok
def bake_soup(f, objs, size, samples):
    t = time.time(); s = bpy.context.scene; view = bpy.context.view_layer; bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True); o.data.uv_layers.active = o.data.uv_layers['LM']
    view.objects.active = objs[0]; img = bpy.data.images.new('LM_' + f, size, size, float_buffer=True, alpha=True); img.colorspace_settings.name = 'Non-Color'
    for m in {m for o in objs for m in o.data.materials}: nt = m.node_tree; n = nt.nodes.new('ShaderNodeTexImage'); n.image = img; nt.nodes.active = n
    s.cycles.samples = samples; s.cycles.max_bounces = s.cycles.diffuse_bounces = 5; s.cycles.use_denoising = False; s.cycles.sample_clamp_indirect = 4; s.cycles.caustics_reflective = s.cycles.caustics_refractive = False; s.render.threads_mode = 'FIXED'; s.render.threads = 3
    for o in s.objects:
        if o.type == 'MESH' and o.name.startswith('COL_'): o.hide_render = True
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=0, use_clear=True)
    A = np.empty(size * size * 4, np.float32); img.pixels.foreach_get(A); rgb, ok = fill(A.reshape(size, size, 4)); rgb = denoise(np.ascontiguousarray(rgb.astype(np.float32))); rng = float(max(np.percentile(rgb[ok], 99.5), 1e-3))
    v = np.clip(rgb / rng, 0, 1); v = np.where(v <= .0031308, v * 12.92, 1.055 * v ** (1 / 2.4) - .055) * 255 + (np.random.rand(size, size, 1) - .5); Image.fromarray(np.clip(v + .5, 0, 255).astype(np.uint8)[::-1]).save(f'{SETS}/{f}', quality=94, method=4)
    print(f'[bake] {f} {size}px {samples}spp range {rng:.2f} median {np.median(rgb[ok]):.3f} {time.time() - t:.0f}s', flush=True); return rng

def export_soup(name):
    """like kit.export but keeps the f/n/w split"""
    import subprocess
    s = bpy.context.scene; zf = {n: (f, r) for z, ns, f, r in kit.ZONES for n in ns}; cols = [o for o in s.objects if o.name.startswith('COL_')]
    for o in [o for o in s.objects if o.type == 'LIGHT']: bpy.data.objects.remove(o)
    bpy.ops.object.select_all(action='DESELECT')
    for o in cols: o.select_set(True)
    bpy.context.view_layer.objects.active = cols[0]; bpy.ops.object.join(); j = bpy.context.view_layer.objects.active; j.name = 'COL_all'; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    for o in s.objects:
        o['name'] = o.name
        if o.type == 'MESH':
            for l in o.data.uv_layers: l.active_render = l.name == 'UVMap'
            if o.name in zf: o['lm'] = json.dumps({'file': zf[o.name][0], 'range': zf[o.name][1]})
    raw = f'/tmp/{name}_raw.glb'; out = f'{SETS}/{name}.glb'
    bpy.ops.export_scene.gltf(filepath=raw, export_format='GLB', export_yup=True, export_apply=True, export_materials='EXPORT', export_image_format='NONE', export_extras=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_animations=False, export_normals=True, export_tangents=False, export_cameras=False, export_lights=False)
    r = subprocess.run(['/root/w/npm/g/node_modules/.bin/gltf-transform', 'meshopt', raw, out, '--level', 'medium', '--quantize-texcoord', '16', '--quantize-position', '16'], capture_output=True, text=True)
    if r.returncode: print(r.stdout, r.stderr); raise SystemExit('meshopt failed')
    print(f'[export] {out}: {os.path.getsize(out) / 1e6:.1f} MB, {sum(o.type == "MESH" for o in s.objects)} meshes', flush=True); os.remove(raw)
