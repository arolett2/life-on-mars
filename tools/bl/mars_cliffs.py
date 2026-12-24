"""The cliffs of the Mars scene as one solid each. Run after mars_terrain.py (needs its walls.npz):
  LOM_TMP=<dir with walls.npz> uv run --with numpy --with scipy python tools/bl/mars_cliffs.py [m0,m1,...]
A hill is a field f(x, y, z), positive inside the rock: beds of different hardness that step back, each hard bed standing in columns between crooked joints, columns that have lost their upper half, deep
chutes that cut all beds, soft beds that weather back in small steps. Its surface is taken out by dual contouring, thinned in Blender (three levels). Every corner knows how far its bed lies above the list of beds, so the shader draws the beds
as one table of colours that runs through the whole wall, whatever the triangles do; also the tone of its column, how freshly it broke, the open sky it sees and the height at which the sun comes over the rock in front of it. Several hills can be made side by side: name them, and run it with 'pack' at the end.
Writes assets/sets/mars_cliffs.bin (gzip): u32 header length, JSON (parts, the tables of beds and the heights they span), then per part and level, each number as differences in byte planes: int16 x y z in 2 cm, u8 bend / 12 + .5, tone, fresh, open sky, sun horizon / .8; triangles as distance from the highest vertex so far; at the end the fallen blocks as float32 x y z r seed."""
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

class Bed:
    """one sheet of rock that runs through the whole hill. A hard one stands in columns between crooked joints: the columns are the cells round scattered points, each with a front of its own that leans and turns a little,
    some have lost their upper half. A soft one weathers back in thin ledges that run on round every corner. Nothing here is a box"""
    def __init__(c, y0, y1, hard, step, col, I, r, box, back):
        c.y0, c.y1, c.hard, c.step, c.col, c.I, c.back = y0, y1, hard, step * back, np.array(col), I, back; T = c.T = y1 - y0; c.S = S = float(np.clip(T * r.uniform(.55, .8), 1.7, 5.6)) if hard else 1.6; c.ang = r.uniform(0, 1.57); c.ca, c.sa = np.cos(c.ang), np.sin(c.ang)
        q = np.array([(x * c.ca + z * c.sa, z * c.ca - x * c.sa) for x in box[:2] for z in box[2:]]) / S; c.lo = np.floor(q.min(0)) - 4; c.n = tuple((np.ceil(q.max(0)) + 5 - c.lo).astype(int)); n = c.n
        c.j = r.uniform(-.42, .42, (*n, 2)); c.out = r.normal(0, .10, n) * S; c.turn = r.normal(0, .30, n); c.lean = r.normal(0, .06, n); c.tone = r.normal(0, 1, n); c.low = np.where(r.random(n) < .30, r.uniform(.25, .9, n), 9.); c.drop = np.minimum(r.uniform(.25, .8, n) * S, 1.7); c.key = r.random(n); c.seed = int(r.integers(1 << 30)); c.part = [(y0 + T * f, r.uniform(.12, .34)) for f in np.sort(r.uniform(.15, .85, int(T // 3.2)))] if hard else []
        c.lam = np.concatenate([[0], np.cumsum(r.uniform(.28, .75, 60))]); c.lam = c.lam[c.lam < T + 1]; c.lin = r.uniform(-.28, .28, len(c.lam) + 1) * (.6 + .4 * back)
    def cells(c, x, z, ym):
        """nearest and second nearest point: which column, how far to the joint (m)"""
        S = c.S; wx = vn(x / (1.5 * S) + 3, z / (1.5 * S), c.seed % 997) * .30 + .05 * ym / S * np.sin(x * .21 + z * .17); wz = vn(x / (1.5 * S), z / (1.5 * S) + 7, c.seed % 991) * .30; u = (x * c.ca + z * c.sa) / S + wx - c.lo[0]; v = (z * c.ca - x * c.sa) / S + wz - c.lo[1]; i, j = np.floor(u).astype(int), np.floor(v).astype(int)
        F1, F2 = np.full(len(x), 9.), np.full(len(x), 9.); I1 = np.zeros(len(x), int); I2 = np.zeros(len(x), int); dx1 = np.zeros(len(x)); dz1 = np.zeros(len(x))
        for a in (-1, 0, 1):
            for b in (-1, 0, 1):
                p, q = np.clip(i + a, 0, c.n[0] - 1), np.clip(j + b, 0, c.n[1] - 1); du, dv = u - p - .5 - c.j[p, q, 0], v - q - .5 - c.j[p, q, 1]; d = np.sqrt(du * du + dv * dv); k = p * c.n[1] + q; first = d < F1; second = ~first & (d < F2); I2 = np.where(first, I1, np.where(second, k, I2)); F2 = np.where(first, F1, np.where(second, d, F2)); I1 = np.where(first, k, I1); F1 = np.where(first, d, F1); dx1 = np.where(first, du, dx1); dz1 = np.where(first, dv, dz1)
        return I1, I2, (F2 - F1) * .5 * S, (dx1 * c.ca - dz1 * c.sa) * S, (dx1 * c.sa + dz1 * c.ca) * S     # the last two: from the middle of the column to here, in metres of the world

class Solid:
    def __init__(s, name, h, spec, seed, t, base, top, keep=None, clip=None, big=1., back=1.):
        """t(x, z): metres into the hill; the wall stands at t = 1 at its foot"""
        s.h, s.name, s.t, s.keep, s.top, s.clip, s.seed, s.big, s.back = h, name, t, keep, top, clip, seed, big, back; r = np.random.default_rng(seed)
        zs, xs = np.where((t > -7) & (t < 17)); x0, x1, z0, z1 = xs.min() - 802, xs.max() - 798, zs.min() - 802, zs.max() - 798; s.box = (x0, x1, z0, z1); ybot = base - 1.; s.T = (top if np.isscalar(top) else 1.8) - base; s.base = base; ytop = top + 2.2 if np.isscalar(top) else 4.; s.o = np.array((x0, ybot, z0), float); s.gx, s.gz, s.gy = np.arange(x0, x1, h), np.arange(z0, z1, h), np.arange(ybot, ytop, h); s.B = []; I = 0.; k = s.T / sum(b_[0] for b_ in spec); y = base
        for n, (th, hard, step, col) in enumerate(spec): y1 = y + th * k; s.B.append(Bed(y - (6 if n == 0 else 0), y1 + (8 if n == len(spec) - 1 else 0), hard, step, col, I, r, s.box, back)); I += step * back * (1.5 if not hard else 1); y = y1
        X, Z = np.meshgrid(s.gx, s.gz, indexing='ij'); tt = at(t, X, Z); s.on = (tt > -7) & (tt < 17); s.off = np.zeros(X.shape, 'f4'); x, z = X[s.on], Z[s.on]; print(name, X.shape, len(s.gy), 'columns', len(x), 'beds', len(s.B), flush=True)
        i0, i1, j0, j1 = int(z0 + 800) - 20, int(z1 + 800) + 20, int(x0 + 800) - 20, int(x1 + 800) + 20; i0, j0 = max(i0, 0), max(j0, 0); G_ = np.where(t > 1.2, H, -99.)[i0:i1, j0:j1]; X_, Z_ = np.meshgrid(np.arange(j0, min(j1, 1601)) - 800., np.arange(i0, min(i1, 1601)) - 800.)
        for c in s.B:                                                             # how deep in the hill a place lies at the height of this bed: buttresses, chutes, slumps; and the ground that rises hidden behind the wall has rock in front of it
            m_ = G_ > c.y0 - .3 + s.bend(X_, Z_, np.full(X_.shape, c.y0)); E = np.full(t.shape, -40., 'f4'); E[i0:i1, j0:j1] = gf(edt(m_) - edt(~m_), 1.1) if m_.any() else -40.; D_ = np.full(X.shape, -9., 'f4'); D_[s.on] = s.depth(x, z, c, E); D_[tt >= 17] = 20.; c.D = D_; g = np.gradient(gf(D_, 2.2 / h), h); L = np.hypot(*g) + 1e-6; m_ = np.clip(1 / L, .3, 1.5); c.g = [(q * m_).astype('f4') for q in g]; c.m = np.minimum(m_, 1.).astype('f4')
        s.F = np.full((*X.shape, len(s.gy)), -3., 'f4'); f = np.empty((len(x), len(s.gy)), 'f4')
        for a in range(0, len(x), 6000): xx, yy = np.broadcast_arrays(x[a:a + 6000, None], s.gy[None]); f[a:a + 6000] = s.value(xx.ravel(), yy.ravel(), np.broadcast_to(z[a:a + 6000, None], xx.shape).ravel()).reshape(xx.shape)
        s.F[s.on] = f; far = tt >= 17; s.F[far] = np.where(s.gy[None] < (top if np.isscalar(top) else 0.), 3., -3.); lb, k_ = label(s.F > 0); ok = np.zeros(k_ + 1, bool); ok[np.unique(lb[:, :, :3])] = True; ok[np.unique(lb[far])] = True; ok[0] = True; s.F[~ok[lb]] = -.6  # nothing hangs in the air
    def bend(s, x, z, y):
        """beds are not level and not of one thickness: how far a bed lies above its height in the list"""
        q = lambda k, m, S: vn(x / m + k, z / m - k, s.seed + S); return (1.7 * q(6, 58, 68) + .7 * q(3, 19, 69) + .22 * q(2, 6, 70) + ((y - s.base) / max(s.T, 1.) - .5) * 1.5 * q(5, 44, 75)) * s.back
    def g2(s, A, x, z): return mc(A, [(np.asarray(x) - s.o[0]) / s.h, (np.asarray(z) - s.o[2]) / s.h], order=1, mode='nearest')
    def depth(s, x, z, c, E):
        q = lambda k, m, S: vn(x / m + k, z / m - k, s.seed + S); t0 = at(s.t, x, z); ch = np.abs(q(7, 19, 64) + .25 * q(8, 6, 65)); chute = (1 - ss(.0, .09, ch)) * ss(-.1, .15, q(9, 40, 66)); slump = ss(.10, .34, q(4, 26, 67)); hgt = np.clip((c.y0 - s.B[0].y1) / max(s.B[-1].y0 - s.B[0].y1, 1), 0, 1)
        d = t0 + (2.6 * q(3, 34, 60) + 2.3 * q(1, 15, 61) + .8 * q(2, 7, 62)) * s.big - 1.6 * s.big * np.abs(q(5, 22, 63)) - .4 - c.I * .8 - 3.4 * chute * (.3 + .7 * hgt) * s.big ** .5 - 2.2 * slump * hgt * s.big; e = at(E, x, z) + 1.1 + .35 * c.hard + .5 * q(12, 9, 73) + .4 * q(13, 3.5, 74); k = np.clip(.5 + .5 * (e - d) / 1.2, 0, 1)
        return d * (1 - k) + e * k + 1.2 * k * (1 - k) * .5
    def value(s, x, y, z, who=False):
        yb = y - s.bend(x, z, y); F = np.full(len(x), -3.); W = np.full(len(x), -1); R = lambda m, S, k: n3(x[m], y[m], z[m], S, k)
        for n, c in enumerate(s.B):
            m = np.where((yb >= c.y0) & (yb < c.y1))[0]
            if not len(m): continue
            X, Z, ym = x[m], z[m], yb[m] - c.y0; d = s.g2(c.D, X, Z); up = ym / c.T
            near = np.where((d > -4) & (d < 7))[0]; f = d.copy(); w = np.full(len(m), n * 2000000)
            if len(near):
                M = m[near]; X, Z, ym, d, up = X[near], Z[near], ym[near], d[near], up[near]; rough = .30 * R(M, 5.2, 1) + .20 * R(M, 2.3, 2) + .10 * R(M, 1.05, 3)
                if c.hard:
                    i1, i2, e, dx, dz = c.cells(X, Z, ym - c.T / 2); i, j = i1 // c.n[1], i1 % c.n[1]; X0, Z0 = X - dx, Z - dz; gx, gz = s.g2(c.g[0], X0, Z0), s.g2(c.g[1], X0, Z0); tu = c.turn[i, j]; ct, st = np.cos(tu), np.sin(tu); pl = s.g2(c.D, X0, Z0) * s.g2(c.m, X0, Z0) + (gx * ct - gz * st) * dx + (gx * st + gz * ct) * dz - c.out[i, j]
                    f_ = d * .42 + pl * .58; f_ = np.where(np.abs(f_ - d) > 1.6, d + 1.6 * np.sign(f_ - d), f_) + c.lean[i, j] * (ym - c.T / 2); lost = ss(-.07, .07, up + .34 * R(M, 3.4, 4) + .12 * R(M, 1.3, 10) - c.low[i, j]); f_ -= lost * c.drop[i, j]
                    k_ = (c.key.ravel()[np.minimum(i1, c.key.size - 1)] + c.key.ravel()[np.minimum(i2, c.key.size - 1)]) % 1; deep = np.where(k_ > .72, 1.1 + 2.2 * (k_ - .72), .12 + .55 * k_) * min(1., .45 + .16 * c.S); wide = np.where(k_ > .72, .55, .34); f_ -= deep * (1 - ss(0., wide, e + .10 * R(M, 1.4, 5)))
                    for yp, a in c.part: f_ -= a * (1 - ss(.0, .34, np.abs(ym + c.y0 - yp + .5 * R(M, 6., 6)))) * ss(-.25, .25, R(M, 9., 7))         # partings that come and go
                    f_ -= 1.0 * s.back * ss(.35, .75, R(M, 8.5, 8)) * min(1., c.T / 6)                       # where a shell has come off
                    rt = min(.8, c.T * .3); f_ -= .55 * np.clip(1 - (c.T - ym) / rt, 0, 1) ** 2 * (.7 + .8 * np.abs(R(M, 3., 9))) + .30 * np.clip(1 - ym / .5, 0, 1) ** 2 * (n > 0); f_ -= rough * (.75 + .35 * s.big); w[near] += i1
                else:
                    li = np.clip(np.searchsorted(c.lam, ym + .22 * R(M, 7., 6), 'right') - 1, 0, len(c.lam) - 1); fr = (ym - c.lam[li]); f_ = d - c.lin[li] - c.step * 1.4 * up * .8 - .25 * s.back + .45 * vn(X / 2.1 + li * 3.7, Z / 2.1, c.seed % 983) * (.6 + .4 * s.back) + .22 * vn(X / .9 + li * 1.7, Z / .9, c.seed % 977) - rough * .7 - .10 * np.clip(1 - fr / .18, 0, 1)
                f[near] = f_
            F[m] = f; W[m] = w
        t0 = at(s.t, x, z); q = lambda k, m, S: vn(x / m + k, z / m - k, s.seed + S); tp = s.top + .15 + 1.1 * q(2, 11, 71) + .5 * q(3, 3.3, 72) if np.isscalar(s.top) else np.minimum(at(s.clip, x, z) - .06, 3.) - .25 * np.abs(q(5, 4, 72)); F = np.minimum(F, tp - y); g = np.minimum((np.where(t0 > 2.5, at(H, x, z), -99.) - .25 - y) * .7, t0 - 2.5); W[g > F] = -2; F = np.maximum(F, g)       # whatever stands steep in the ground itself is rock too
        return (np.clip(F, -3, 3), W) if who else np.clip(F, -3, 3)
    def colour(s, W, P):
        """what the shader needs of a corner: how far its bed lies above the list, the tone of its column, how freshly it broke"""
        C = np.zeros((len(P), 3)); C[:, 0] = s.bend(P[:, 0], P[:, 2], P[:, 1]) / 12 + .5; C[:, 1] = .5
        for n in np.unique(W[W >= 0] // 2000000):
            c = s.B[n]
            if not c.hard: continue
            m = np.where(W // 2000000 == n)[0]; b = W[m] % 2000000; i, j = b // c.n[1], b % c.n[1]; C[m, 1] = .5 + .16 * c.tone[i, j]; up = (P[m, 1] - (C[m, 0] - .5) * 12 - c.y0) / c.T; C[m, 2] = ss(-.1, .1, up - c.low[i, j]) * (c.key[i, j] > .45)
        return np.clip(C, 0, 1)
    def strata(s, n=512):
        """colour (as roots) and hardness from the foot to the top, n steps: thin beds inside every bed"""
        r = np.random.default_rng(s.seed + 9); y0, y1 = s.base - 9, s.base + s.T + 9; y = y0 + (np.arange(n) + .5) / n * (y1 - y0); C = np.zeros((n, 4)); fine = gf(r.standard_normal(n), .7) * 1.4 + gf(r.standard_normal(n), 3.) * 2.2; hue = gf(r.standard_normal(n), 5.) * 3.
        for c in s.B: m = (y >= c.y0) & (y < c.y1); C[m, :3] = c.col; C[m, 3] = c.hard
        k = np.array([.5, 1, .5]) / 2; C = np.stack([np.convolve(np.pad(C[:, a], 1, 'edge'), k, 'valid') for a in range(4)], 1); C[:, :3] *= np.exp(.085 * fine)[:, None] * np.exp(np.outer(.05 * hue, (1., 0., -.8))); return y0, y1, (np.sqrt(np.clip(C, 0, 1)) * 255).round().astype(int)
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
        T = T[ok][:, [0, 2, 1]]; g = coo_matrix((np.ones(len(T) * 2), (np.concatenate([T[:, 0], T[:, 1]]), np.concatenate([T[:, 1], T[:, 2]]))), shape=(len(P), len(P))); lb = connected_components(g, False)[1][T[:, 0]]; T = T[np.bincount(lb)[lb] > 900]   # no loose slivers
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

NAMES = ['m0', 'm1', 'm2', 'm3', 'm4', 'pit']; todo = [q for q in (sys.argv[1] if len(sys.argv) > 1 else ','.join(NAMES)).split(',') if q in NAMES]; os.makedirs(TMP + '/cl', exist_ok=True)
for name in todo:
    if name[0] == 'm':
        i = int(name[1]); r = np.random.default_rng(int(D[name + '_seed'])); t = gf(D[name + '_t'].astype(float), 1.); b, tp = float(D[name + '_base']), float(D[name + '_top']); spec = BUTTE if i == 0 else [(a * r.uniform(.65, 1.45), h_, st * r.uniform(.7, 1.3), c) for a, h_, st, c in (BUTTE if tp - b > 45 else BUTTE[2:] if tp - b > 27 else BUTTE[4:13])]
        S = Solid(name, (.40, .62, .52, .52, .56)[i], spec, int(D[name + '_seed']) + 100, t, b - 3.5, tp); tr = ((110, 36, 14), (95, 34, 16), (60, 22, 10), (46, 16, 7), (46, 16, 7))[i]
    else: z_ = D['pit_zone']; keep = lambda x, z: ((np.abs(x - 60) > 17.2) | (z > -325)) & (z < -204) & (at(z_, x, z) > .5); S = Solid(name, .36, PITS, 97, D['pit_t'].astype(float), -14.6, None, keep, D['pit_surf'].astype(float), big=.55, back=.6); tr = (80, 26, 8)
    P, T = S.mesh(); print('  surface', len(P), len(T), flush=True); np.savez(f'{TMP}/cl/{name}_in.npz', P=P.astype('f4'), T=T.astype('i4'), tr=np.array(tr) * 1000)
    subprocess.run([*os.environ.get('SLOT', '').split(), BL, '-b', '--factory-startup', '--python', HERE + '/mars_thin.py', '--', f'{TMP}/cl/{name}_'], check=True, stdout=subprocess.DEVNULL); q = np.load(f'{TMP}/cl/{name}_thin.npz'); y0, y1, st_ = S.strata(); o = dict(strata=st_, span=np.array((y0, y1)))
    for l in range(3):
        p, T = q[f'P{l}'].astype(float), q[f'T{l}']; N, ao, hz = S.dress(p, T); mid = p - N * .2; W = S.value(mid[:, 0], mid[:, 1], mid[:, 2], True)[1]; print(' ', name, 'level', l, len(p), len(T), 'open sky', np.percentile(ao, [5, 50, 95]).round(2), 'sun horizon', np.percentile(hz, [10, 50, 90]).round(2), flush=True); o.update({f'P{l}': p, f'T{l}': T, f'c{l}': S.colour(W, p), f'a{l}': ao, f'z{l}': hz})
    np.savez(f'{TMP}/cl/{name}.npz', **o)
if len(sys.argv) > 1 and 'pack' not in sys.argv[1]: sys.exit()

# ---- fallen blocks: many small ones, few big ones, the big ones roll furthest; most lie under the chutes and slumps
fallen = []
for i in range(5):
    k = f'm{i}'; r = np.random.default_rng(int(D[k + '_seed']) + 5); t = gf(D[k + '_t'].astype(float), 1.5); gz, gx = np.gradient(gf(t, 3)); zz, xx = np.where(np.abs(t - .5) < .6); n = int(len(zz) * (1.9 if i == 0 else .75)); j = r.integers(0, len(zz), n); x, z = xx[j] - 800. + r.random(n), zz[j] - 800. + r.random(n); rad = np.minimum(.42 * (1 - r.random(n) * .999) ** (-1 / 1.75), 3.6); ds = r.exponential(7. + 5. * np.minimum(rad, 2.5), n) - 1.; g = np.hypot(at(gx, x, z), at(gz, x, z)) + 1e-6; x2, z2 = x - at(gx, x, z) / g * ds, z - at(gz, x, z) / g * ds; cl = vn(x / 26 + 4, z / 26 - 4, int(D[k + '_seed']) + 167) + .6 * vn(x2 / 9, z2 / 9, 71)
    f = (cl > -.10 - .12 * (rad > 1.2)) & (rad > .30); fallen += [(x2[q], float(at(H, x2[q:q + 1], z2[q:q + 1])[0]), z2[q], rad[q], r.random()) for q in np.where(f)[0]]
t = D['pit_t'].astype(float); z_ = D['pit_zone']; r = np.random.default_rng(83); zz, xx = np.where((t > -7) & (t < 1.2) & (z_ > .6)); j = r.integers(0, len(zz), int(len(zz) * .55)); x, z = xx[j] - 800. + r.random(len(j)), zz[j] - 800. + r.random(len(j)); rad = np.minimum(.30 * (1 - r.random(len(j)) * .999) ** (-1 / 2.1), 2.4); f = (vn(x / 13 + 5, z / 13, 88) + .5 * vn(x / 4, z / 4, 89) > -.05 + .05 * (-at(t, x, z))) & (rad > .30) & (at(D['dist'], x, z) > 9.5) & ((np.abs(x - 60) > 20) | (z > -318)); fallen += [(x[q], float(at(H, x[q:q + 1], z[q:q + 1])[0]), z[q], rad[q], r.random()) for q in np.where(f)[0]]      # what came off the wall of the pit lies along its foot, thick here and gone there
zz, xx = np.where((np.abs(t - .7) < 1.5) & (z_ > .5)); j = r.integers(0, len(zz), int(len(zz) * 1.5)); x, z = xx[j] - 800. + r.random(len(j)), zz[j] - 800. + r.random(len(j)); rad = np.minimum(.24 * (1 - r.random(len(j)) * .999) ** (-1 / 2.0), 1.7); sl = np.hypot(*[at(q, x, z) for q in np.gradient(gf(H, .7))]); f = (sl < 1.7) & (vn(x / 7 + 2, z / 7, 90) > -.32) & (at(D['dist'], x, z) > 8.) & ((np.abs(x - 60) > 19) | (z > -318)); fallen += [(x[q], float(at(H, x[q:q + 1], z[q:q + 1])[0]), z[q], rad[q], r.random()) for q in np.where(f)[0]]; print('joint', int(f.sum()))      # broken stone wedged where the soil meets the wall
C = D['cr'].astype(float); r = np.random.default_rng(51); A = r.random(420) * 6.283; ed = np.array([(-330 + np.cos(a) * 105 * q, 60 + np.sin(a) * 105 * q) for a, q in zip(A, 1 + r.normal(0, .16, 420))]); cc = at(C, ed[:, 0], ed[:, 1]); cl_ = vn(ed[:, 0] / 19, ed[:, 1] / 19, 78); rad = np.minimum(.35 * (1 - r.random(420) * .999) ** (-1 / 1.8), 2.3)
for j in np.where((cc > .6) & (cc < 1.35) & (cl_ > 0) & (np.hypot(ed[:, 0] + 226, ed[:, 1] - 62) > 6))[0]: fallen.append((ed[j, 0], float(at(H, ed[j:j + 1, 0], ed[j:j + 1, 1])[0]), ed[j, 1], rad[j], r.random()))

# ---- pack: sectors, so that a hill can be drawn in parts
hd, body, tris = [], bytearray(), {}
strata, span = [], []
for o in NAMES:
    q = np.load(f'{TMP}/cl/{o}.npz'); c = D[o + '_c']; ns = 14 if o == 'm0' else 8 if o != 'm3' else 6; lev = []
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
            rec = [((q[f'P{l}'][us] - np.array((m[0], 0, m[2]))) * 50).round().clip(-32767, 32767)[:, k] for k in range(3)]; by = [np.minimum(np.round(v * 255 / st) * st, 255) for v, st in ((q[f'c{l}'][us][:, 0], 1), (q[f'c{l}'][us][:, 1], 8), (q[f'c{l}'][us][:, 2], 32), (q[f'a{l}'][us], 6), (q[f'z{l}'][us] / .8, 4))]          # finer steps than these cannot be seen under the grain of the rock
            pl = lambda a, w: b''.join(((np.diff(np.concatenate([[0], a.astype(np.int64)])) >> (8 * k)) & 255).astype('u1').tobytes() for k in range(w)); body += b''.join(pl(v, 2) for v in rec) + b''.join(pl(v, 1) for v in by)
            f_ = T.ravel(); hw = np.maximum.accumulate(np.concatenate([[-1], f_[:-1]])) + 1; code = hw - f_; body += b''.join(((code >> (8 * k)) & 255).astype('u1').tobytes() for k in range(3)); L.append([len(us), len(T)])
        hd.append(dict(o=o, s=len(strata), x=float(m[0]), z=float(m[2]), l=L))
    strata.append(q['strata'].ravel().tolist()); span.append([round(float(v), 2) for v in q['span']])
body += np.array(fallen, '<f4').tobytes(); J = json.dumps(dict(parts=hd, span=span, strata=strata, fallen=len(fallen)), separators=(',', ':')).encode(); J += b' ' * (-len(J) % 4); raw = struct.pack('<I', len(J)) + J + bytes(body); z = gzip.compress(raw, 9); open(OUT, 'wb').write(z); print('triangles', tris, 'parts', len(hd), 'fallen', len(fallen), 'MB', round(len(z) / 1e6, 2))
