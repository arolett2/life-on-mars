"""The cliffs of the Mars scene as one solid each. Run after mars_terrain.py (needs its walls.npz):
  LOM_TMP=<dir with walls.npz> uv run --with numpy --with scipy python tools/bl/mars_cliffs.py [m0,m1,...]
A hill is a field f(x, y, z), positive inside the rock: beds of different hardness that step back, each hard bed cut into columns by joints of its own spacing, columns that have fallen out, deep
chutes that cut all beds, soft beds that weather back in small steps. Its surface is taken out by dual contouring, which keeps flat faces flat and corners sharp, thinned in Blender (three levels). Every
face gets the colour of its own block, every corner the open sky it sees and the height at which the sun comes over the rock in front of it. The shader takes the normal from the face itself. Writes assets/sets/mars_cliffs.bin (gzip): u32 header length, JSON, then per part and level, each number as differences
in byte planes: int16 x y z in 2 cm, u8 r g b as roots, u8 open sky, u8 sun horizon / .8, u8 hardness; triangles as distance from the highest vertex so far; at the end the fallen blocks as float32 x y z r seed."""
import numpy as np, gzip, json, struct, os, sys, subprocess
from scipy.ndimage import gaussian_filter as gf, map_coordinates as mc, label, distance_transform_edt as edt
from scipy.spatial import cKDTree; from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
HERE = os.path.dirname(os.path.abspath(__file__)); TMP = os.environ['LOM_TMP']; OUT = os.environ.get('OUT', HERE + '/../../assets/sets/mars_cliffs.bin'); BL = os.environ.get('BLENDER', '/Applications/Blender.app/Contents/MacOS/Blender')
D = np.load(TMP + '/walls.npz'); H = D['h'].astype(float); AZ = np.array((-.94, .34)); AZ /= np.hypot(*AZ)
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def vn(x, y, seed):
    r = np.random.default_rng(seed); a = r.random((256, 256)) * 2 * np.pi; gx, gy = np.cos(a), np.sin(a); i, j = np.floor(x).astype(int), np.floor(y).astype(int); u, v = x - i, y - j; f = lambda t: t * t * t * (t * (t * 6 - 15) + 10); fu, fv = f(u), f(v)
    g = lambda di, dj: gx[(i + di) & 255, (j + dj) & 255] * (u - di) + gy[(i + di) & 255, (j + dj) & 255] * (v - dj)
    return ((g(0, 0) * (1 - fu) + g(1, 0) * fu) * (1 - fv) + (g(0, 1) * (1 - fu) + g(1, 1) * fu) * fv) * 1.5
VOL = gf(np.random.default_rng(5).standard_normal((64, 64, 64)), .75, mode='wrap'); VOL = (VOL / VOL.std()).astype('f4')
def n3(x, y, z, s, k=0.): return mc(VOL, [np.asarray(x, 'f4').ravel() / s + 7 * k + 200, np.asarray(y, 'f4').ravel() / s + 3 * k + 200, np.asarray(z, 'f4').ravel() / s + 11 * k + 200], order=1, mode='grid-wrap').reshape(np.shape(x)) * .5
at = lambda F, x, z, o=1: mc(F, [np.clip(np.asarray(z) + 800, 0, 1600), np.clip(np.asarray(x) + 800, 0, 1600)], order=o, mode='nearest')

# (thickness, hard, step back at its top, colour) from the foot up
RED, PALE, TAN, DARK, GREY, UMBER = (.215, .112, .066), (.350, .238, .158), (.285, .172, .104), (.098, .076, .066), (.160, .124, .104), (.165, .092, .058)
BUTTE = [(3.2, 1, .2, UMBER), (1.5, 0, .7, TAN), (4.4, 1, .3, RED), (.5, 0, .1, PALE), (1.4, 1, .2, UMBER), (2.8, 0, 1.7, PALE), (2.8, 1, .2, RED), (12.2, 1, .7, UMBER), (.7, 0, .2, PALE), (2.0, 1, .4, GREY), (3.4, 0, 1.9, TAN), (.9, 1, .2, RED), (.5, 0, .2, PALE), (5.4, 1, .4, DARK), (1.1, 1, 0, DARK)]
PITS = [(2.1, 1, .3, UMBER), (.8, 0, .2, PALE), (1.4, 1, .2, RED), (2.6, 1, .5, UMBER), (1.0, 0, .3, TAN), (1.7, 1, .2, GREY), (.5, 0, .1, PALE), (3.1, 1, .4, RED), (.8, 0, .3, PALE), (1.3, 1, .2, UMBER), (2.0, 1, .3, RED), (.6, 0, .2, TAN), (1.5, 1, .2, GREY), (2.2, 1, .1, UMBER), (1.2, 0, .1, TAN), (1.6, 1, 0, DARK)]

class Course:
    """one sheet of rock between two partings, cut into blocks by two sets of joints. A block stands or has fallen out as a whole, so every face is flat and every corner sharp"""
    def __init__(c, y0, y1, hard, col, ang, su, sv, box, r, share=None):
        c.y0, c.y1, c.hard, c.col = y0, y1, hard, np.array(col); c.ca, c.sa = np.cos(ang), np.sin(ang); q = np.array([(x * c.ca + z * c.sa, z * c.ca - x * c.sa) for x in box[:2] for z in box[2:]]); c.e = []
        for k, sz in enumerate((su, sv)):
            lo, hi = q[:, k].min() - 6, q[:, k].max() + 6; n = int((hi - lo) / sz * 1.9) + 4; w = np.clip(sz * np.exp(r.normal(0, .48, n)), sz * .35, sz * 2.6); e = lo + np.cumsum(w); c.e.append(np.concatenate([[lo], e[e < hi], [hi]]))
        if share is not None: c.e = share.e
        c.n = n = (len(c.e[0]) - 1, len(c.e[1]) - 1); size = (su * sv) ** .5; own = np.clip(size * .05, .03, .18); c.inset = np.abs(r.normal(0, own, n)); c.tilt = r.normal(0, .045, n); c.tone = r.normal(1, .055, n) * r.uniform(.90, 1.10); c.young = r.random(n); c.noise = r.normal(0, 1, n); c.gone = r.random(n); c.miss = .06
        th = y1 - y0; c.cut = []                                                 # corners and edges that broke off: planes across the block
        for _ in range(3): a = r.uniform(0, 6.283, n); up = r.uniform(-.5, 1.1, n); L = np.sqrt(1 + up * up); hu, hv = (np.diff(e) / 2 for e in c.e); nx, nz = np.cos(a), np.sin(a); reach = np.abs(nx) * hu[:, None] + np.abs(nz) * hv[None] + np.abs(up) * th / 2; c.cut.append((nx / L, up / L, nz / L, (reach - r.exponential(.09 * min(size, 2.6), n) - (r.random(n) < .07) * .45 * size) / L))
        c.gap = [np.where(r.random(len(e)) < .22, r.uniform(.10, .38, len(e)), 0.) for e in c.e]
    def mid(c): u, v = ((e[1:] + e[:-1]) / 2 for e in c.e); U, V = np.meshgrid(u, v, indexing='ij'); return U * c.ca - V * c.sa, U * c.sa + V * c.ca
    def at(c, x, z): u, v = x * c.ca + z * c.sa, z * c.ca - x * c.sa; i = np.clip(np.searchsorted(c.e[0], u, 'right') - 1, 0, c.n[0] - 1); j = np.clip(np.searchsorted(c.e[1], v, 'right') - 1, 0, c.n[1] - 1); return i, j, u, v
    def field(c, x, y, z, deep):
        i, j, u, v = c.at(x, z); K = np.pad(c.keep, 1); I = np.pad(c.inset, 1); T = np.pad(c.tilt, 1); own = K[i + 1, j + 1]; ym = y - (c.y0 + c.y1) / 2; inn, out = np.full(len(x), 3.), np.full(len(x), 3.); mine = I[i + 1, j + 1] - T[i + 1, j + 1] * ym
        for d, a, b in ((u - c.e[0][i], -1, 0), (c.e[0][i + 1] - u, 1, 0), (v - c.e[1][j], 0, -1), (c.e[1][j + 1] - v, 0, 1)):
            k = K[i + 1 + a, j + 1 + b]; inn = np.where(k, inn, np.minimum(inn, d - mine)); out = np.where(k, np.minimum(out, d + I[i + 1 + a, j + 1 + b] - T[i + 1 + a, j + 1 + b] * ym), out)
        g = np.minimum(np.minimum(u - c.e[0][i] - c.gap[0][i], c.e[0][i + 1] - u - c.gap[0][i + 1]), np.minimum(v - c.e[1][j] - c.gap[1][j], c.e[1][j + 1] - v - c.gap[1][j + 1])); inn = np.minimum(inn, np.where((c.gap[0][i] + c.gap[0][i + 1] + c.gap[1][j] + c.gap[1][j + 1]) > 0, np.maximum(g, deep - 2.4), 3.))
        U, V = u - (c.e[0][i] + c.e[0][i + 1]) / 2, v - (c.e[1][j] + c.e[1][j + 1]) / 2
        for nx, ny, nz, h in c.cut: inn = np.minimum(inn, np.maximum(h[i, j] - nx[i, j] * U - ny[i, j] * ym - nz[i, j] * V, deep - 2.2))
        inn = np.minimum(inn, c.gx[i, j] * (x - c.X[i, j]) + c.gz[i, j] * (z - c.Z[i, j]) + c.face[i, j] + c.tilt[i, j] * ym)      # the weathered front of the block runs along the wall
        return np.where(own, inn, -out), i * c.n[1] + j

class Solid:
    def __init__(s, name, h, spec, seed, t, base, top, keep=None, clip=None, big=1., back=1., lens=None):
        """t(x, z): metres into the hill; the wall stands at t = 1 at its foot. lens: separate ledges in a slope instead of a wall"""
        s.h, s.name, s.t, s.keep, s.top, s.clip, s.lens, s.seed, s.big, s.back = h, name, t, keep, top, clip, lens, seed, big, back; r = np.random.default_rng(seed); wall = lens is None
        zs, xs = np.where((t > -7) & (t < 17)) if wall else np.where(lens['on']); x0, x1, z0, z1 = xs.min() - 802, xs.max() - 798, zs.min() - 802, zs.max() - 798; ybot = base - 1.; ytop = (top + 2.2 if np.isscalar(top) else 4.) if wall else top; s.o = np.array((x0, ybot, z0), float); s.gx, s.gz, s.gy = np.arange(x0, x1, h), np.arange(z0, z1, h), np.arange(ybot, ytop, h); box = (x0, x1, z0, z1); main = r.uniform(0, 1.57); s.C = []; I = 0.
        if wall:
            tot = (top if np.isscalar(top) else 1.8) - base; k = tot / sum(b_[0] for b_ in spec); y = base - 6.
            for n, (th, hard, step, col) in enumerate(spec):
                y1 = (base if n == 0 else y) + th * k; y1 = y1 + 8 if n == len(spec) - 1 else y1; T_ = y1 - y; m = max(1, int(round(T_ / r.uniform(1.7, 3.2)))) if hard else max(1, int(round(T_ / r.uniform(.7, 1.1)))); cut = np.sort(r.uniform(.12, .88, m - 1)) if m < 4 else (np.arange(1, m) + r.uniform(-.3, .3, m - 1)) / m; ys = y + T_ * np.concatenate([[0], cut, [1]]); first = None; size = np.clip((T_ if hard else .9) * r.uniform(.55, .95), 1.5, 4.6) if hard else r.uniform(1.5, 2.6); ang = main + r.normal(0, .09)
                for q in range(m):
                    c = Course(ys[q], ys[q + 1], hard, col, ang, size, size * r.uniform(.7, 1.35), box, r, first if hard and r.random() < .8 else None); c.I = I + (step * back * (q + 1) / m * (1.5 if not hard else 1)) + (r.uniform(0, .25) if q else 0);
                    if first is not None and c.e is first.e: c.noise = .8 * first.noise + .6 * c.noise; c.inset = .6 * first.inset + .5 * c.inset; c.tilt = first.tilt; c.gone = np.where(first.gone < .06, first.gone, c.gone)
                    first = first or c; s.C.append(c)
                I += step * back * (1.5 if not hard else 1); y = y1
        else:
            for lv, th, col in spec:
                y = lv - th / 2; m = 1 + (th > 1.2); ys = y + th * np.linspace(0, 1, m + 1) + np.concatenate([[0], r.uniform(-.1, .1, m - 1), [0]]); ang = main + r.normal(0, .5)
                for q in range(m): c = Course(ys[q], ys[q + 1], 1, col, ang + r.normal(0, .05), 1.0 + th * r.uniform(.4, 1.), 1.0 + th * r.uniform(.4, 1.), box, r); c.I = .25 * q; c.lv = lv; s.C.append(c)
        if wall: # the ground rises hidden behind the wall: at every level the rock has to stand in front of it
            i0, i1, j0, j1 = int(z0 + 800) - 20, int(z1 + 800) + 20, int(x0 + 800) - 20, int(x1 + 800) + 20; i0, j0 = max(i0, 0), max(j0, 0); G_ = np.where(t > 1.2, H, -99.)[i0:i1, j0:j1]; X_, Z_ = np.meshgrid(np.arange(j0, min(j1, 1601)) - 800., np.arange(i0, min(i1, 1601)) - 800.); BD = s.bend(X_, Z_)
            for c in s.C: m_ = G_ > c.y0 - .3 + BD; c.E = np.full(t.shape, -40., 'f4'); c.E[i0:i1, j0:j1] = gf(edt(m_) - edt(~m_), 1.1) if m_.any() else -40.
        for n, c in enumerate(s.C):                                               # which blocks still stand, and where each has its front
            X, Z = c.mid(); hu, hv = (np.diff(e) * .5 for e in c.e); size = float(np.mean(hu) + np.mean(hv)); k_ = .8; f = lambda a, b_: s.depth(X + a, Z + b_, c); c.gx, c.gz = (f(k_, 0) - f(-k_, 0)) / (2 * k_), (f(0, k_) - f(0, -k_)) / (2 * k_); L = np.hypot(c.gx, c.gz) + 1e-6; m_ = np.clip(1 / L, .3, 1.6); c.gx = c.gx * m_; c.gz = c.gz * m_
            c.face = np.clip(f(0, 0) * np.minimum(m_, 1.), -30, 30) - c.noise * min(size * .075, .24) - (c.gone < c.miss) * np.minimum(size * r.uniform(.35, .9, c.n), 1.0) + .12; c.X, c.Z = X, Z; g = np.abs(c.gx * c.ca + c.gz * c.sa) * hu[:, None] + np.abs(c.gz * c.ca - c.gx * c.sa) * hv[None]; c.keep = c.face + g > .22 # some of its stone is inside the hill
        X, Z = np.meshgrid(s.gx, s.gz, indexing='ij'); s.on = (at(t, X, Z) > -7) & (at(t, X, Z) < 17) if wall else at(lens['on'].astype(float), X, Z) > .5; x, z = X[s.on], Z[s.on]; print(name, X.shape, len(s.gy), 'columns', len(x), 'courses', len(s.C), flush=True)
        s.F = np.full((*X.shape, len(s.gy)), -3., 'f4'); f = np.empty((len(x), len(s.gy)), 'f4')
        for a in range(0, len(x), 6000): xx, yy = np.broadcast_arrays(x[a:a + 6000, None], s.gy[None]); f[a:a + 6000] = s.value(xx.ravel(), yy.ravel(), np.broadcast_to(z[a:a + 6000, None], xx.shape).ravel()).reshape(xx.shape)
        s.F[s.on] = f; far = at(t, X, Z) >= 17 if wall else np.zeros(X.shape, bool)
        if wall: s.F[far] = np.where(s.gy[None] < (top if np.isscalar(top) else 0.), 3., -3.); lb, k_ = label(s.F > 0); ok = np.zeros(k_ + 1, bool); ok[np.unique(lb[:, :, :3])] = True; ok[np.unique(lb[far])] = True; ok[0] = True; s.F[~ok[lb]] = -.6  # nothing hangs in the air
    def bend(s, x, z): q = lambda k, m, S: vn(x / m + k, z / m - k, s.seed + S); return (1.7 * q(6, 58, 68) + .7 * q(3, 19, 69) + .2 * q(2, 6, 70)) * s.back if s.lens is None else .9 * q(1, 40, 11) + .3 * q(4, 11, 12)
    def depth(s, x, z, c):
        q = lambda k, m, S: vn(x / m + k, z / m - k, s.seed + S)
        if s.lens is not None: return (at(s.lens['h'], x, z) - s.bend(x, z) - c.y0 - .35 * (c.y1 - c.y0)) / at(s.lens['s'], x, z) - c.I - 9 * (1 - ss(-.06, .10, vn(x / 24 + c.lv * 3, z / 24, 77) + .5 * vn(x / 8, z / 8 + c.lv, 78)))
        t0 = at(s.t, x, z); ch = np.abs(q(7, 19, 64) + .25 * q(8, 6, 65)); chute = (1 - ss(.0, .06, ch)) * ss(-.1, .15, q(9, 40, 66)); slump = ss(.10, .34, q(4, 26, 67)); hgt = np.clip((c.y0 - s.C[0].y1) / max(s.C[-1].y0 - s.C[0].y1, 1), 0, 1)
        d = t0 + (2.3 * q(3, 34, 60) + 2.1 * q(1, 15, 61) + .8 * q(2, 7, 62)) * s.big - 1.6 * s.big * np.abs(q(5, 22, 63)) - .4 - c.I * .8 - 3.0 * chute * (.3 + .7 * hgt) * s.big ** .5 - 2.2 * slump * hgt * s.big; e = at(c.E, x, z) + 1.1 + .35 * c.hard + .5 * q(12, 9, 73) + .4 * q(13, 3.5, 74); k = np.clip(.5 + .5 * (e - d) / 1.2, 0, 1)
        return d * (1 - k) + e * k + 1.2 * k * (1 - k) * .5
    def value(s, x, y, z, who=False):
        yb = y - s.bend(x, z); F = np.full(len(x), -3.); W = np.full(len(x), -1); t0 = at(s.t, x, z) if s.lens is None else 0 * x; wob = .07 * np.abs(n3(x, y, z, 2.6, 2))
        for n, c in enumerate(s.C):
            m = np.where((yb > c.y0 - .12) & (yb < c.y1 + .12))[0]
            if not len(m): continue
            dp = s.depth(x[m], z[m], c); f, b = c.field(x[m], yb[m], z[m], dp); f = np.minimum(f - wob[m], np.minimum(c.y1 + .06 - yb[m], yb[m] - c.y0 + .06)); up = f > F[m]; k = m[up]; F[k] = f[up]; W[k] = n * 2000000 + b[up]
        if s.lens is None:
            q = lambda k, m, S: vn(x / m + k, z / m - k, s.seed + S); tp = s.top + .15 + .9 * q(2, 9, 71) + .4 * q(3, 3.3, 72) if np.isscalar(s.top) else np.minimum(at(s.clip, x, z) - .06, 3.) - .25 * np.abs(q(5, 4, 72)); F = np.minimum(F, tp - y); g = np.minimum((np.where(t0 > 2.5, at(H, x, z), -99.) - .25 - y) * .7, t0 - 2.5); W[g > F] = -2; F = np.maximum(F, g)       # whatever stands steep in the ground itself is rock too
        return (np.clip(F, -3, 3), W) if who else np.clip(F, -3, 3)
    def colour(s, W, P):
        C = np.tile(np.array(UMBER), (len(W), 1)) * 1.; hd = np.ones(len(W)); young = np.zeros(len(W))
        for n in np.unique(W[W >= 0] // 2000000): c = s.C[n]; m = np.where(W // 2000000 == n)[0]; b = W[m] % 2000000; i, j = b // c.n[1], b % c.n[1]; y = c.young[i, j] > .93; C[m] = c.col * c.tone[i, j][:, None]; C[m[y]] = C[m[y]] * .70 + np.array((.300, .188, .118)) * .30; hd[m] = c.hard * np.where(y, .45, 1.)
        return np.clip(C, .02, .6), hd
    def look(s, A, P, order=1): return mc(A, [(P[:, 0] - s.o[0]) / s.h, (P[:, 2] - s.o[2]) / s.h, (P[:, 1] - s.o[1]) / s.h], order=order, mode='nearest')
    def mesh(s):
        """surface nets: one vertex in every cell that the surface goes through"""
        F = s.F; S = F > 0; n = F.shape; cnt = np.zeros([k - 1 for k in n], 'i1'); 
        for a in (0, 1):
            for b in (0, 1):
                for c in (0, 1): cnt += S[a:n[0] - 1 + a, b:n[1] - 1 + b, c:n[2] - 1 + c]
        act = np.argwhere((cnt > 0) & (cnt < 8)); idx = np.full(cnt.shape, -1, 'i4'); idx[tuple(act.T)] = np.arange(len(act)); acc = np.zeros((len(act), 3)); num = np.zeros(len(act)); ata = np.zeros((len(act), 3, 3)); atb = np.zeros((len(act), 3)); K = [(a, b, c) for a in (0, 1) for b in (0, 1) for c in (0, 1)]
        ev = lambda q: np.concatenate([s.value(*(q[i:i + 400000, k] * s.h + s.o[j] for k, j in ((0, 0), (2, 1), (1, 2)))) for i in range(0, len(q), 400000)])
        for ax in range(3):                                                       # where exactly the rock ends on every edge of the grid, and which way it faces there: that keeps corners sharp
            l0 = [slice(None)] * 3; l1 = [slice(None)] * 3; l0[ax] = slice(0, n[ax] - 1); l1[ax] = slice(1, n[ax]); e = np.argwhere(S[tuple(l0)] != S[tuple(l1)]); d = np.eye(3, dtype=int)[ax]; a_, b_ = e.astype(float), e + d.astype(float); s0 = S[tuple(e.T)]
            for _ in range(6): m_ = (a_ + b_) / 2; w = (ev(m_) > 0) == s0; a_ = np.where(w[:, None], m_, a_); b_ = np.where(w[:, None], b_, m_)
            p = (a_ + b_) / 2; p[ev(e.astype(float)).__gt__(0) != s0, ax] = e[ev(e.astype(float)).__gt__(0) != s0, ax] + .5; k_ = .12; N_ = np.stack([ev(p - np.eye(3)[q] * k_) - ev(p + np.eye(3)[q] * k_) for q in range(3)], 1); L = np.linalg.norm(N_, axis=1); N_ /= np.maximum(L, 1e-6)[:, None]; N_[L < 1e-3] = 0; o1, o2 = [np.eye(3, dtype=int)[q] for q in range(3) if q != ax]
            for c_ in (0 * o1, o1, o2, o1 + o2):
                q = e - c_; ok_ = ((q >= 0) & (q < np.array(cnt.shape))).all(1); i_ = idx[tuple(q[ok_].T)]; g = i_ >= 0; i_ = i_[g]; p_, n_ = p[ok_][g], N_[ok_][g]
                for k in range(3): acc[:, k] += np.bincount(i_, p_[:, k], len(act)); atb[:, k] += np.bincount(i_, n_[:, k] * (n_ * p_).sum(1), len(act)); [ata.__setitem__((slice(None), k, j), ata[:, k, j] + np.bincount(i_, n_[:, k] * n_[:, j], len(act))) for j in range(3)]
                num += np.bincount(i_, minlength=len(act))
        mean = acc / num[:, None]; lam = .06 * num[:, None, None] * np.eye(3); off = np.linalg.solve(ata + lam, (atb - np.einsum('ijk,ik->ij', ata, mean))[..., None])[..., 0]; acc = np.clip(mean + np.clip(off, -.9, .9), act - .15, act + 1.15) * num[:, None]
        V = acc / num[:, None]; Q = []
        for ax in range(3):
            u, v = [(1, 2), (2, 0), (0, 1)][ax]; sl0 = [slice(None)] * 3; sl1 = [slice(None)] * 3; sl0[ax] = slice(0, n[ax] - 1); sl1[ax] = slice(1, n[ax]); e = np.argwhere(S[tuple(sl0)] != S[tuple(sl1)]); e = e[(e[:, u] > 0) & (e[:, v] > 0) & (e[:, u] < n[u] - 1) & (e[:, v] < n[v] - 1)]; du, dv = np.eye(3, dtype=int)[u], np.eye(3, dtype=int)[v]
            q = np.stack([idx[tuple((e - du - dv).T)], idx[tuple((e - dv).T)], idx[tuple(e.T)], idx[tuple((e - du).T)]], 1); fl = S[tuple(e.T)]; q[~fl] = q[~fl][:, ::-1]; Q.append(q)
        Q = np.vstack(Q); P = np.stack([V[:, 0] * s.h + s.o[0], V[:, 2] * s.h + s.o[1], V[:, 1] * s.h + s.o[2]], 1); T = np.vstack([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]])
        c = P[T].mean(1); hh = at(H, c[:, 0], c[:, 2]); tt = at(s.t, c[:, 0], c[:, 2]); ok = (c[:, 1] > hh - .8) & (tt < 15.5) & (tt > -6.5) & ~((tt > 12.) & (c[:, 1] < hh - .12))
        if s.keep is not None: ok &= s.keep(c[:, 0], c[:, 2])
        T = T[ok][:, [0, 2, 1]]; g = coo_matrix((np.ones(len(T) * 2), (np.concatenate([T[:, 0], T[:, 1]]), np.concatenate([T[:, 1], T[:, 2]]))), shape=(len(P), len(P))); lb = connected_components(g, False)[1][T[:, 0]]; T = T[np.bincount(lb)[lb] > (900 if s.name != 'cr' else 60)]   # no loose slivers
        # where two sheets touch in one corner or along one edge they are taken apart: the thinning can only work on a clean surface
        E = np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1); nt = len(T); code = E[:, 0].astype(np.int64) * len(P) + E[:, 1]; o = np.argsort(code, kind='stable'); cs = code[o]; st = np.flatnonzero(np.r_[True, cs[1:] != cs[:-1]]); cnt_ = np.diff(np.r_[st, len(cs)]); two = st[cnt_ == 2]; e0, e1 = o[two], o[two + 1]; t0_, t1_ = e0 % nt, e1 % nt; k0, k1 = e0 // nt, e1 // nt
        A, B = [], []; c0, c1 = np.stack([t0_ * 3 + k0, t0_ * 3 + (k0 + 1) % 3], 1), np.stack([t1_ * 3 + k1, t1_ * 3 + (k1 + 1) % 3], 1); v0, v1 = T.ravel()[c0], T.ravel()[c1]; sw = v0[:, 0] != v1[:, 0]; c1[sw] = c1[sw][:, ::-1]; A, B = c0.ravel(), c1.ravel(); _, lab = connected_components(coo_matrix((np.ones(len(A), 'i1'), (A, B)), shape=(nt * 3, nt * 3)), False); us, first, inv = np.unique(lab, return_index=True, return_inverse=True); print('  split', len(np.unique(T)), '->', len(us), 'crossing edges', int((cnt_ > 2).sum()), flush=True); return P[T.ravel()[first]], inv.reshape(-1, 3)
    def dress(s, P, T):
        """normal, colour, open sky, sun horizon and hardness of points on the surface"""
        g = np.zeros((len(P), 3)); a, b, c = (P[T[:, k]] for k in range(3)); fn = np.cross(b - a, c - a); [np.add.at(g, T[:, k], fn) for k in range(3)]; N = g / (np.linalg.norm(g, axis=1)[:, None] + 1e-6)
        S = (s.F > 0).astype('f4'); 
        ao = np.ones(len(P))
        for r in (.8, 2.4, 6.): B = gf(S, r / s.h, mode='nearest', truncate=2.5); f = s.look(B, P + N * r); ao *= np.clip(1 - (f - .15) / .62, .08, 1.) ** (.75 if r < 5 else .6)
        el = np.array((.05, .09, .13, .17, .22, .27, .32, .40, .55, .80)); hz = np.full(len(P), .8); st = np.concatenate([np.arange(.8, 8, .45), np.geomspace(8, 170, 26)]); clear = np.ones(len(P), bool)
        for e_ in el[::-1]:                                                    # from high to low: how deep can the sun go before rock stands before it
            blocked = np.zeros(len(P), bool)
            for d in st: q = P + N * .35 + np.array((AZ[0], np.tan(e_), AZ[1])) * d; blocked |= (s.look(s.F, q) > .1) & (q[:, 1] < s.gy[-1]); blocked |= at(H, q[:, 0], q[:, 2]) > q[:, 1] + .3
            clear &= ~blocked; hz = np.where(clear, e_, hz)
        hz = np.where(hz <= .051, 0., hz); return N, ao, hz

todo = [q for q in sys.argv[1].split(',') if q in ('m0', 'm1', 'm2', 'm3', 'm4', 'pit', 'cr')] if len(sys.argv) > 1 else ['m0', 'm1', 'm2', 'm3', 'm4', 'pit', 'cr']; os.makedirs(TMP + '/cl', exist_ok=True); done = []
for name in todo:
    if name[0] == 'm':
        i = int(name[1]); r = np.random.default_rng(int(D[name + '_seed'])); t = gf(D[name + '_t'].astype(float), 1.); b, tp = float(D[name + '_base']), float(D[name + '_top']); spec = BUTTE if i == 0 else [(a * r.uniform(.65, 1.45), h_, st * r.uniform(.7, 1.3), c) for a, h_, st, c in (BUTTE if tp - b > 45 else BUTTE[2:] if tp - b > 27 else BUTTE[4:13])]
        S = Solid(name, (.40, .62, .52, .52, .56)[i], spec, int(D[name + '_seed']) + 100, t, b - 3.5, tp); tr = ((120, 40, 16), (95, 34, 16), (60, 22, 10), (46, 16, 7), (46, 16, 7))[i]
    elif name == 'pit':
        z_ = D['pit_zone']; keep = lambda x, z: ((np.abs(x - 60) > 17.2) | (z > -325)) & (z < -204) & (at(z_, x, z) > .5); S = Solid(name, .36, PITS, 97, D['pit_t'].astype(float), -14.6, None, keep, D['pit_surf'].astype(float), big=.35, back=.45); tr = (80, 26, 8)
    else:                                                                        # broken ledges in the upper wall of the big crater
        C = D['cr'].astype(float); hs = gf(H, 1.6); gz, gx = np.gradient(gf(hs, 2)); S = Solid(name, .34, [(-2.4, 1.0, UMBER), (1.4, 2.0, RED), (3.7, .8, GREY), (5.0, 1.3, DARK)], 911, np.where((C > .5) & (C < 1.02), 5., -99.), -7.6, 7.6, lambda x, z: at(H, x, z) > -99, lens=dict(on=(C > .55) & (C < 1.02), h=hs, s=np.maximum(np.hypot(gx, gz), .22))); tr = (34, 12, 5)
    P, T = S.mesh(); print('  surface', len(P), len(T), flush=True); np.savez(f'{TMP}/cl/{name}_in.npz', P=P.astype('f4'), T=T.astype('i4'), tr=np.array(tr) * 1000); done.append((name, S))
if todo: subprocess.run([*os.environ.get('SLOT', '').split(), BL, '-b', '--factory-startup', '--python', HERE + '/mars_thin.py', '--', *(f'{TMP}/cl/{name}_' for name in todo)], check=True, stdout=subprocess.DEVNULL)
for name, S in done:
    q = np.load(f'{TMP}/cl/{name}_thin.npz'); o = {}; print(name, flush=True)
    for l in range(3):
        p, T = q[f'P{l}'].astype(float), q[f'T{l}']; N, ao, hz = S.dress(p, T); a_, b_, c_ = (p[T[:, k]] for k in range(3)); fn = np.cross(b_ - a_, c_ - a_); fn /= np.linalg.norm(fn, axis=1)[:, None] + 1e-9; mid = (a_ + b_ + c_) / 3 - fn * .14; W = S.value(mid[:, 0], mid[:, 1], mid[:, 2], True)[1]
        # every face has the colour of its own block: the last corner of a triangle carries it, so a corner that serves two blocks is written twice
        lo = np.argmin(T, 1); T = np.stack([np.take_along_axis(T, ((lo + k) % 3)[:, None], 1)[:, 0] for k in (1, 2, 0)], 1); key, inv = np.unique(np.stack([T[:, 2], W], 1), axis=0, return_inverse=True); inv = inv.ravel(); fc, fh = S.colour(key[:, 1], p[key[:, 0]]); first = np.full(len(p), -1); first[key[::-1, 0]] = np.arange(len(key))[::-1]; rest = np.where(first < 0)[0]; first[rest] = len(key) + np.arange(len(rest)); src = np.concatenate([key[:, 0], rest]); T = np.stack([first[T[:, 0]], first[T[:, 1]], inv], 1); c = np.concatenate([fc, np.tile(UMBER, (len(rest), 1))]); hd = np.concatenate([fh, np.ones(len(rest))])
        print('  level', l, len(p), '->', len(src), len(T), 'open sky', np.percentile(ao, [5, 50, 95]).round(2), 'sun horizon', np.percentile(hz, [10, 50, 90]).round(2), flush=True); o.update({f'P{l}': p[src], f'T{l}': T, f'N{l}': N[src], f'c{l}': c, f'a{l}': ao[src], f'z{l}': hz[src], f'h{l}': hd})
    np.savez(f'{TMP}/cl/{name}.npz', **o)

# ---- fallen blocks: many small ones, few big ones, the big ones roll furthest; most lie under the chutes and slumps
fallen = []
for i in range(5):
    k = f'm{i}'; r = np.random.default_rng(int(D[k + '_seed']) + 5); t = gf(D[k + '_t'].astype(float), 1.5); gz, gx = np.gradient(gf(t, 3)); zz, xx = np.where(np.abs(t - .5) < .6); n = int(len(zz) * (1.9 if i == 0 else .75)); j = r.integers(0, len(zz), n); x, z = xx[j] - 800. + r.random(n), zz[j] - 800. + r.random(n); rad = np.minimum(.42 * (1 - r.random(n) * .999) ** (-1 / 1.75), 3.6); ds = r.exponential(7. + 5. * np.minimum(rad, 2.5), n) - 1.; g = np.hypot(at(gx, x, z), at(gz, x, z)) + 1e-6; x2, z2 = x - at(gx, x, z) / g * ds, z - at(gz, x, z) / g * ds; cl = vn(x / 26 + 4, z / 26 - 4, int(D[k + '_seed']) + 167) + .6 * vn(x2 / 9, z2 / 9, 71)
    f = (cl > -.10 - .12 * (rad > 1.2)) & (rad > .30); fallen += [(x2[q], float(at(H, x2[q:q + 1], z2[q:q + 1])[0]), z2[q], rad[q], r.random()) for q in np.where(f)[0]]
C = D['cr'].astype(float); r = np.random.default_rng(51); A = r.random(420) * 6.283; ed = np.array([(-330 + np.cos(a) * 105 * q, 60 + np.sin(a) * 105 * q) for a, q in zip(A, 1 + r.normal(0, .16, 420))]); cc = at(C, ed[:, 0], ed[:, 1]); cl_ = vn(ed[:, 0] / 19, ed[:, 1] / 19, 78); rad = np.minimum(.35 * (1 - r.random(420) * .999) ** (-1 / 1.8), 2.3)
for j in np.where((cc > .6) & (cc < 1.35) & (cl_ > 0) & (np.hypot(ed[:, 0] + 226, ed[:, 1] - 62) > 6))[0]: fallen.append((ed[j, 0], float(at(H, ed[j:j + 1, 0], ed[j:j + 1, 1])[0]), ed[j, 1], rad[j], r.random()))

# ---- pack: sectors, so that a hill can be drawn in parts
hd, body, tris = [], bytearray(), {}
for o in ['m0', 'm1', 'm2', 'm3', 'm4', 'pit']:                                # the ledges in the crater wall ('cr') looked like bricks laid on sand: the ground itself shows its rock there
    q = np.load(f'{TMP}/cl/{o}.npz'); c = D[o + '_c'] if o != 'cr' else np.array((-330, 60)); ns = 14 if o == 'm0' else 8 if o != 'm3' else 6; lev = []
    for l in range(3): P, T = q[f'P{l}'], q[f'T{l}']; m = P[T].mean(1); lev.append((((np.arctan2(m[:, 2] - c[1], m[:, 0] - c[0]) + np.pi) / 6.2832 * ns).astype(int) % ns)); tris.setdefault(o, []).append(len(T))
    for sec in range(ns):
        f = lev[0] == sec; 
        if f.sum() < 8: continue
        m = q['P0'][q['T0'][f]].mean((0, 1)).round(); L = []
        for l in range(3):
            T = q[f'T{l}'][lev[l] == sec]; 
            if len(T) == 0: L.append([0, 0]); continue
            c_ = q[f'P{l}'][T].mean(1); g = ((c_ - c_.min(0)) / 1.2).astype(np.int64); key = sum(((g[:, a] >> b) & 1) << (3 * b + a) for a in range(3) for b in range(10)); T = T[np.argsort(key, kind='stable')]          # neighbours in space are neighbours in the file
            us, inv = np.unique(T, return_inverse=True); inv = inv.reshape(-1, 3)
            order = np.full(len(us), -1); u_, first = np.unique(inv.ravel(), return_index=True); order[u_[np.argsort(first)]] = np.arange(len(us)); T = order[inv]; us = us[np.argsort(order)]                 # vertices in the order of use: small steps pack well
            rec = np.zeros(len(us), dtype=[('p', '<i2', 3), ('n', 'i1', 2), ('c', 'u1', 3), ('a', 'u1'), ('z', 'u1'), ('h', 'u1')]); N = q[f'N{l}'][us]; b = N / (np.abs(N).sum(1)[:, None] + 1e-6); ox, oz = b[:, 0], b[:, 2]; neg = b[:, 1] < 0; ox, oz = np.where(neg, (1 - np.abs(oz)) * np.where(ox >= 0, 1, -1), ox), np.where(neg, (1 - np.abs(ox)) * np.where(oz >= 0, 1, -1), oz)
            rec['p'] = ((q[f'P{l}'][us] - np.array((m[0], 0, m[2]))) * 50).round().clip(-32767, 32767); rec['n'] = (np.stack([ox, oz], 1) * 127).round(); rec['c'] = (np.sqrt(q[f'c{l}'][us]) * 255).round().clip(0, 255); rec['a'] = q[f'a{l}'][us] * 255; rec['z'] = q[f'z{l}'][us] / .8 * 255; rec['h'] = q[f'h{l}'][us] * 255
            for n_, st in (('c', 4), ('a', 6), ('z', 4), ('h', 8)): rec[n_] = np.minimum(np.round(rec[n_] / st) * st, 255)          # finer steps than these cannot be seen under the grain of the rock
            pl = lambda a, w: b''.join(((np.diff(np.concatenate([[0], a.astype(np.int64)])) >> (8 * k)) & 255).astype('u1').tobytes() for k in range(w)); body += b''.join(pl(rec['p'][:, k], 2) for k in range(3)) + b''.join(pl(rec[n_][:, k], 1) for n_, m_ in (('c', 3),) for k in range(m_)) + b''.join(pl(rec[n_], 1) for n_ in ('a', 'z', 'h'))
            f_ = T.ravel(); hw = np.maximum.accumulate(np.concatenate([[-1], f_[:-1]])) + 1; code = hw - f_; body += b''.join(((code >> (8 * k)) & 255).astype('u1').tobytes() for k in range(3)); L.append([len(us), len(T)])
        hd.append(dict(o=o, x=float(m[0]), z=float(m[2]), l=L))
body += np.array(fallen, '<f4').tobytes(); J = json.dumps(dict(parts=hd, fallen=len(fallen)), separators=(',', ':')).encode(); J += b' ' * (-len(J) % 4); raw = struct.pack('<I', len(J)) + J + bytes(body); z = gzip.compress(raw, 9); open(OUT, 'wb').write(z); print('triangles', tris, 'parts', len(hd), 'fallen', len(fallen), 'MB', round(len(z) / 1e6, 2))
