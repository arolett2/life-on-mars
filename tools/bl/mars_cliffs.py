"""Real block geometry for the cliffs of the Mars scene: beds, ledges, joints, fallen blocks. Run after mars_terrain.py (reads /tmp/r3_mars/walls.npz).
Every bed is a ring of its own that follows a contour of the wall: hard beds are cut into blocks by joints and stand proud, soft beds are weathered back beneath them.
Writes assets/sets/mars_cliffs.bin (gzip): u32 header length, JSON header, then int16 x,y,z (2 cm) + u8 tone, u8 cavity per vertex, then the fallen blocks as float32 x,y,z,r,seed."""
import numpy as np, gzip, json, struct
from scipy.ndimage import gaussian_filter as gf, gaussian_filter1d as g1, map_coordinates as mc
D = np.load('/tmp/r3_mars/walls.npz'); H = D['h'].astype(float); OUT = '/root/w/game/assets/sets/mars_cliffs.bin'
def vn(x, y, seed):
    r = np.random.default_rng(seed); a = r.random((256, 256)) * 2 * np.pi; gx, gy = np.cos(a), np.sin(a); i, j = np.floor(x).astype(int), np.floor(y).astype(int); u, v = x - i, y - j; f = lambda t: t * t * t * (t * (t * 6 - 15) + 10); fu, fv = f(u), f(v)
    g = lambda di, dj: gx[(i + di) & 255, (j + dj) & 255] * (u - di) + gy[(i + di) & 255, (j + dj) & 255] * (v - dj)
    return ((g(0, 0) * (1 - fu) + g(1, 0) * fu) * (1 - fv) + (g(0, 1) * (1 - fu) + g(1, 1) * fu) * fv) * 1.5
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def at(F, x, z):
    x, z = np.asarray(x, float), np.asarray(z, float); o = mc(F, [np.clip(np.atleast_1d(z) + 800, 0, 1600), np.clip(np.atleast_1d(x) + 800, 0, 1600)], order=1); return float(o[0]) if x.ndim == 0 else o

def contours(F, lv):
    """marching squares, polylines in world metres with the high side on the left"""
    ys, xs = np.where(np.abs(F - lv) < 6); y0, y1, x0, x1 = max(ys.min() - 2, 0), min(ys.max() + 2, 1599), max(xs.min() - 2, 0), min(xs.max() + 2, 1599); G = F[y0:y1 + 1, x0:x1 + 1] - lv; G = np.where(G == 0, 1e-6, G); S = G > 0
    code = S[:-1, :-1] * 1 + S[:-1, 1:] * 2 + S[1:, 1:] * 4 + S[1:, :-1] * 8; seg = {}
    E = {1: [(3, 0)], 2: [(0, 1)], 3: [(3, 1)], 4: [(1, 2)], 5: [(3, 0), (1, 2)], 6: [(0, 2)], 7: [(3, 2)], 8: [(2, 3)], 9: [(2, 0)], 10: [(0, 1), (2, 3)], 11: [(2, 1)], 12: [(1, 3)], 13: [(1, 0)], 14: [(0, 3)]}
    def key(j, i, e): return (j, i, 0) if e == 0 else (j, i + 1, 1) if e == 1 else (j + 1, i, 0) if e == 2 else (j, i, 1)
    for j, i in zip(*np.where((code > 0) & (code < 15))):
        for a, b in E[int(code[j, i])]: seg[key(j, i, a)] = key(j, i, b)
    def pt(k):
        j, i, v = k; a = G[j, i]
        if v: t = a / (a - G[j + 1, i]); return (i + x0 - 800., j + t + y0 - 800)
        t = a / (a - G[j, i + 1]); return (i + t + x0 - 800, j + y0 - 800.)
    out = []; starts = set(seg) - set(seg.values())
    while seg:
        k = starts.pop() if starts else next(iter(seg)); 
        if k not in seg: continue
        L = [k]; 
        while L[-1] in seg: L.append(seg.pop(L[-1]))
        P = np.array([pt(q) for q in L]); closed = L[0] == L[-1]
        if len(P) > 12: out.append((P, closed))
    return out
def resample(P, closed, step, sm):
    P = np.stack([g1(P[:-1, k] if closed else P[:, k], sm, mode='wrap' if closed else 'nearest') for k in (0, 1)], 1)
    if closed: P = np.vstack([P, P[:1]])
    s = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(P, axis=0).T))]); n = max(int(s[-1] / step), 4); q = np.linspace(0, s[-1], n + 1); return np.stack([np.interp(q, s, P[:, 0]), np.interp(q, s, P[:, 1])], 1), q

strips = []; fallen = []
def bed(P, closed, y0, y1, hard, r, F, o, ledge, seed, keep=None, clip=None, wmul=1., rowm=1., hang=0., wild=1.):
    """one bed along the polyline P. y0,y1 bottom and top. ledge: how far its top runs back into the hill"""
    P, S = resample(P, closed, .5, 2.2 if hard else 3.); th = y1 - y0; T = np.gradient(P, axis=0)
    if closed: T[0] = T[-1] = P[1] - P[-2]
    T /= np.linalg.norm(T, axis=1)[:, None] + 1e-9; N = np.stack([T[:, 1], -T[:, 0]], 1); mid = P[len(P) // 3]; nn = N[len(P) // 3]
    if at(F, *(mid + nn * 2)) > at(F, *(mid - nn * 2)): N = -N                     # outward = downhill
    flip = (T[len(P) // 3, 0] * N[len(P) // 3, 1] - T[len(P) // 3, 1] * N[len(P) // 3, 0]) > 0
    look = lambda q: (np.stack([np.interp(q, S, P[:, 0]), np.interp(q, S, P[:, 1])], 1), np.stack([np.interp(q, S, N[:, 0]), np.interp(q, S, N[:, 1])], 1))
    q = [0.]                                                                     # joints: spacing goes with the thickness of the bed
    while q[-1] < S[-1]: q.append(q[-1] + max(.8, min(th * float(np.exp(r.normal(-.15 if th < 7 else -1.05, .62))), 10.) * wmul))
    q = np.array(q[:-1] + [S[-1]]); 
    if th > 9: q = np.concatenate([q[:-1][r.random(len(q) - 1) < .92], q[-1:]])
    if len(q) < 3: return
    if q[-1] - q[-2] < .7: q = np.delete(q, -2)
    B, w = len(q) - 1, np.diff(q); cq = (q[1:] + q[:-1]) / 2; C, CN = look(cq)
    # master fractures cut several beds at one place, buttresses stand out over the whole height
    mf = np.abs(vn(C[:, 0] / 15 + 3, C[:, 1] / 15, seed + 40)); slump = ss(.12, .30, vn(C[:, 0] / 22 + 9, C[:, 1] / 22, seed - (0 if hard else 7) + 47)); master = mf < .06
    off = vn(C[:, 0] / 9, C[:, 1] / 9, seed - (0 if hard else 7) + 41) * 1.5 - slump * hang * 3.2 + r.normal(0, .16 + .055 * min(th, 6), B) * wild
    gone = r.random(B) < (.06 + .30 * slump); off = np.where(gone, off - r.uniform(.6, 1.7, B), off); off = np.where(master, off - 3.6, off) if hard else off * .4
    tone = np.clip(r.normal(.5, .15, B) + .14 * vn(C[:, 0] / 6, C[:, 1] / 6, seed + 44), 0, 1)
    ok = np.ones(B, bool) if keep is None else keep(C[:, 0], C[:, 1], r)
    if ledge > 6: ok = ok & (slump < .05) & ~gone & ~master
    slant = r.normal(0, .15, B + 1) * (1.1 if th < 7 else .8) * wild ** .7; slant[0] = slant[-1] = 0
    if hard and o != 'cr':                                                       # a dark core behind the blocks, so that no gap shows the sky
        nq = max(int(S[-1] / 3.), 8); u = np.linspace(0, S[-1], nq + 1); Q, QN = look(u); k2 = np.ones(nq + 1, bool) if keep is None else keep(Q[:, 0], Q[:, 1], r)
        d = np.interp(u, cq, g1(np.minimum(off, 0), 1.2))[:, None] - np.array([[4.6, 3.1, 3.1]]); yy = np.array([y1 - .1, y1 - .35, y0 - .3])
        if closed: d[-1] = d[0]
        X = Q[:, 0:1] + QN[:, 0:1] * d; Z = Q[:, 1:2] + QN[:, 1:2] * d; Y = np.broadcast_to(yy, X.shape).copy()
        if clip is not None: Y = np.minimum(Y, clip(X, Z) - .3)
        if k2.all(): strips.append((o, X, Y, Z, np.full(X.shape, .3), np.full(X.shape, .35), flip))
    if hard:
        rows = max(2, int(round(th / 1.7 * rowm))); g = np.minimum(.05 + .10 * r.random(B + 1) ** 2 * min(th, 5) ** .5, w.min()); 
        for b in range(B):                                                       # each block is its own grid: joint side, front, joint side
            if not ok[b]: continue
            top, bot = y1, y0; Y1 = top + (r.uniform(-.12, .05) - (r.random() < .16) * r.uniform(.2, .45)) * min(th, 3) * .5
            if clip is not None:
                Y1 = min(Y1, float(clip(*C[b])) - .05)
                if Y1 - bot < .35: continue
            nc = 2 + int(min(w[b] / 1.8 * rowm, 4)); a, e = q[b] + g[b] * .5, q[b + 1] - g[b + 1] * .5; ch = min(.10 + .16 * r.random(), w[b] * .2); u = np.linspace(a + ch, e - ch, nc); u[1:-1] += r.uniform(-.25, .25, nc - 2) * (w[b] / nc)
            uu = np.concatenate([[a, a], u, [e, e]]); back = np.concatenate([[-2.4, -ch], np.zeros(nc), [-ch, -2.4]]); tilt = r.normal(0, .07) * (uu - cq[b])
            ct = min(.08 + .30 * r.random() ** 2, th * .2); yy = np.concatenate([[Y1, Y1, Y1 - ct * .8], np.linspace(Y1 - ct * .8, bot + .06, rows + 1)[1:], [bot, bot]]); by = np.concatenate([[-ledge, -ct, 0.], np.zeros(rows), [-.10, -1.8]]); lean = -.035 * (yy - bot) + r.normal(0, .02) * (yy - bot)
            m, n = len(uu), len(yy); fr = np.clip((uu - a) / (e - a + 1e-6), 0, 1)[:, None]; sh = (slant[b] * (1 - fr) + slant[b + 1] * fr) * (yy[None] - (bot + Y1) / 2); us = np.clip(uu[:, None] + sh, 0, S[-1]); q_, n_q = look(us.ravel()); QX, QZ, NX, NZ = (k_.reshape(m, n) for k_ in (q_[:, 0], q_[:, 1], n_q[:, 0], n_q[:, 1])); d = off[b] + back[:, None] + by[None] + tilt[:, None] + lean[None]
            am = .05 + .035 * min(th, 6); chip = r.normal(0, am, (m, n)); chip[:, [0, -1]] = 0; chip[[0, -1]] = 0
            for _ in range(2): cu, cy = r.uniform(a, e), r.uniform(bot, Y1); rad = r.uniform(.3, .8) * min(th, w[b]) * .5; chip -= np.clip(1 - np.hypot(uu[:, None] - cu, yy[None] - cy) / rad, 0, 1) * rad * .35  # spalls
            ed = np.minimum(uu - a, e - uu)[:, None]; chip -= .30 * min(w[b], 3) * .33 * np.clip(1 - ed / (.28 * w[b]), 0, 1) ** 2 * (back[:, None] > -.5)    # weathered round towards the joints
            Y = np.broadcast_to(yy, (m, n)) + r.normal(0, .05, (m, n)) * ((np.arange(n) > 0) & (np.arange(n) < n - 1))
            for side in (0, 1):                                                  # a corner knocked off
                if r.random() < .42 * wild: cw, ck = r.uniform(.2, .6) * w[b], r.uniform(.15, .6) * min(th, 5); f_ = np.clip(1 - (uu - a if side == 0 else e - uu) / cw, 0, 1)[:, None]; g_ = np.clip(1 - (Y1 - yy) / ck, 0, 1)[None]; Y = Y - f_ * g_ * ck * .75; chip = chip - f_ * g_ * min(ck, 1.5) * .7
            d = np.maximum(d + chip, -ledge); X = QX + NX * d; Z = QZ + NZ * d
            if ledge > 6: Y[:, 0] -= 1.3
            if clip is not None: Y[:, 0] = np.minimum(Y[:, 0], clip(X[:, 0], Z[:, 0]) - .1)
            cav = np.ones((m, n)); cav[[0, -1]] = .12; cav[[1, -2]] = .62; cav[:, -1] = .15; cav[:, -2] *= .55; cav[:, 0] = .75; cav *= .55 if master[b] else .8 if gone[b] else 1
            strips.append((o, X, Y, Z, np.full((m, n), tone[b]), cav, flip))
        if o == 'm0' or o == 'm1': pass
    else:                                                                        # soft bed: one weathered slope, runs of debris at its foot
        nq = max(int(S[-1] / (1.5 / rowm)), 8); u = np.linspace(0, S[-1], nq + 1); Q, QN = look(u); rows = max(3, int(th / .8 * rowm) + 2); v = np.linspace(0, 1, rows); prof = -1.25 + .95 * (1 - v) ** 2.2 * min(th, 3) / 1.6; ok2 = np.ones(nq + 1, bool) if keep is None else keep(Q[:, 0], Q[:, 1], r)
        n1 = vn(Q[:, 0] / 3.1, Q[:, 1] / 3.1, seed + 45)[:, None] * .55 + vn(Q[:, 0] / 9, Q[:, 1] / 9, seed - 7 + 41)[:, None] * .9 - (ss(.12, .30, vn(Q[:, 0] / 22 + 9, Q[:, 1] / 22, seed - 7 + 47)) * hang * 3.0)[:, None]; d = prof[None] + n1 * (1 - .5 * v[None]) + r.normal(0, .17, (nq + 1, rows)); yy = y1 + .25 - (th + .5) * (1 - v)
        if closed: d[-1] = d[0]
        X = Q[:, 0:1] + QN[:, 0:1] * d; Z = Q[:, 1:2] + QN[:, 1:2] * d; Y = np.broadcast_to(yy, X.shape).copy()
        if clip is not None: Y = np.minimum(Y, clip(X, Z) - .2)
        cav = np.broadcast_to(.30 + .70 * (1 - v) ** .7, X.shape); sel = slice(None, None, -1); strips.append((o, X[:, sel], Y[:, sel], Z[:, sel], np.full(X.shape, .06), cav[:, sel].copy(), flip))

def stack(r, y0, y1, spec):
    """(share, hard, inset step) from the foot up -> list of beds"""
    tot = sum(s for s, *_ in spec); o = []; y = y0; I = 0.
    for s, hard, step in spec: t = (y1 - y0) * s / tot; o.append((y, y + t, hard, I)); y += t; I += step
    return o
rr = np.random.default_rng(404)
BUTTE = [(3.4, 1, .3), (1.3, 0, .5), (4.6, 1, .3), (.35, 0, .2), (1.3, 1, .25), (2.3, 0, 1.6), (3.0, 1, .1), (11.5, 1, .5), (.5, 0, .3), (2.0, 1, .4), (3.0, 0, 1.6), (.9, 1, .2), (.3, 0, .15), (6.2, 1, .5), (1.1, 1, 0)]
for i, k in enumerate(['m0', 'm1', 'm2', 'm3', 'm4']):
    t = D[k + '_t'].astype(float); y0, y1, seed, c = float(D[k + '_base']) - 3.5, float(D[k + '_top']), int(D[k + '_seed']), D[k + '_c']; r = np.random.default_rng(seed); spec = BUTTE if i == 0 else [(s * r.uniform(.7, 1.4), a, b) for s, a, b in (BUTTE if y1 - y0 > 45 else BUTTE[2:])]
    lod = 1. if i == 0 else .6; wm = 1. if i == 0 else .9; tb = gf(t, 1.0)
    # alcoves and buttresses shared by all beds of this hill
    zz, xx = np.mgrid[0:1601, 0:1601] - 800.; tb = tb + 2.6 * vn(xx / 15, zz / 15, seed + 60) + 2.2 * np.abs(vn(xx / 24, zz / 24, seed + 61)) * 2; tb = gf(tb, 2.6) + (0 if i == 0 else 2.2 * vn(xx / 11, zz / 11, seed + 62))   # no spur thinner than a few blocks
    for n_, (a, b, hard, I) in enumerate(stack(r, y0, y1, spec)):
        last = n_ == len(spec) - 1
        for P, cl in contours(tb, 1. + I * (1. if i == 0 else .45)):
            if len(P) > 60: bed(P, cl, a, b, hard, r, tb, k, 9. if last else 5.5, seed + (0 if hard else 7), wmul=wm, rowm=lod, hang=n_ / len(spec) * (1. if i == 0 else 1.5), wild=1. if i == 0 else 2.)
    # fallen blocks: biggest near the wall, some that rolled far
    L = max(contours(tb, 0), key=lambda q: len(q[0]))[0]; per = len(L); n = int(per * (2.6 if i == 0 else .9)); idx = r.integers(0, per, n); gz, gx = np.gradient(gf(t, 3)); dist_ = r.exponential(13, n) ; x = L[idx, 0] - at(gx, L[idx, 0], L[idx, 1]) * dist_; z = L[idx, 1] - at(gz, L[idx, 0], L[idx, 1]) * dist_; clump = vn(x / 17, z / 17, seed + 70)
    rad = np.minimum(.55 * (1 - r.random(n) * .999) ** (-1 / 1.7), 3.4 if i == 0 else 4.2) * (1 + .5 * clump); f = (clump > -.18) & (rad > .3); fallen += [(x[j], float(at(H, x[j], z[j])), z[j], rad[j], r.random()) for j in np.where(f)[0]]
# the pit in front of the city and the cutting that leads down to it
t = D['pit_t'].astype(float); surf = D['pit_surf'].astype(float); por = D['pit_portal']; r = np.random.default_rng(97); y = -14.6; n_ = 0; zone = D['pit_zone']
clip = lambda x, z: at(surf, x, z); keepP = lambda x, z, r: (np.abs(x - 60) > 17.2) | (z > -325); keepQ = lambda x, z, r: keepP(x, z, r) & (z < -204) & (at(zone, x, z) > .5)
for thk, hard, step in [(2.1, 1, .3), (.8, 0, .2), (1.4, 1, .2), (2.6, 1, .5), (1.0, 0, .3), (1.7, 1, .2), (.5, 0, .1), (3.1, 1, .4), (.8, 0, .3), (1.3, 1, .2), (2.0, 1, .3), (.6, 0, .2), (1.5, 1, .2), (2.2, 1, .1), (1.2, 0, .1), (1.6, 1, 0)]:
    for P, cl in contours(t, .3 + n_):
        if len(P) > 30:
            # only the stretch round the pit and the cutting
            f = keepQ(P[:, 0], P[:, 1], r); br = np.where(np.diff(f.astype(int)) != 0)[0] + 1
            for a in np.split(np.arange(len(P)), br):
                if f[a[0]] and len(a) > 14: bed(P[a], False, y, y + thk, hard, r, t, 'pit', 5., 97 + (0 if hard else 7), clip=clip, rowm=.8)
    y += thk; n_ += step
# broken ledges in the upper wall of the big crater
C = D['cr'].astype(float); hs = gf(H, 1.6); r = np.random.default_rng(51)
for lv, thk in [(-6.5, .8), (-4.2, 1.1), (-1.6, .7), (.6, 1.5), (2.7, .9), (4.6, 1.3)]:
    k = lambda x, z, r, lv=lv: (at(C, x, z) > .55) & (at(C, x, z) < .985) & (vn(x / 21 + lv, z / 21, 77) > -.02 + .05 * abs(lv - 1)) & (r.random(np.shape(x)) < .84)
    F = np.where((C > .4) & (C < 1.0), hs, -99.)
    for P, cl in contours(F, lv):
        ok = at(C, P[:, 0], P[:, 1]); 
        if len(P) > 25 and np.median(ok) < .985: bed(P, cl, lv - thk * .75, lv + thk * .25, 1, r, hs, 'cr', 2.6, 51, keep=k, rowm=.8)
A = r.random(420) * 6.283; ed = np.array([(-330 + np.cos(a) * 105 * q, 60 + np.sin(a) * 105 * q) for a, q in zip(A, 1 + r.normal(0, .16, 420))]); cc = at(C, ed[:, 0], ed[:, 1]); cl_ = vn(ed[:, 0] / 19, ed[:, 1] / 19, 78); rad = np.minimum(.35 * (1 - r.random(420) * .999) ** (-1 / 1.8), 2.3)
for j in np.where((cc > .6) & (cc < 1.35) & (cl_ > 0) & (np.hypot(ed[:, 0] + 226, ed[:, 1] - 62) > 6))[0]: fallen.append((ed[j, 0], float(at(H, *ed[j])), ed[j, 1], rad[j], r.random()))

# beds are not ruled lines: everything sags and tilts together, and a few throws offset them
zz, xx = np.mgrid[0:1601, 0:1601] - 800.; sag = {o: gf(1.9 * vn(xx / 52, zz / 52, 900 + i) + .8 * vn(xx / 17, zz / 17, 920 + i), 1) * (.45 if o == 'pit' else .3 if o == 'cr' else 1) for i, o in enumerate(['m0', 'm1', 'm2', 'm3', 'm4', 'pit', 'cr'])}
strips = [(o, X, Y + mc(sag[o], [Z + 800, X + 800], order=1, mode='nearest') * (np.clip((float(D[o + '_top']) - Y) / 6, 0, 1) if o[0] == 'm' else 1), Z, a, b, c) for o, X, Y, Z, a, b, c in strips]
# ---- pack: sectors of about 40 m so that a hill can be culled in parts
groups = {}
for o, X, Y, Z, tn, cv, fl in strips:
    if o in ('m0', 'm1', 'm2', 'm3', 'm4') and X.shape[0] > 40 or o == 'pit' and X.shape[0] > 40:   # long soft strips are cut up
        step = 24; parts = [(a, min(a + step, X.shape[0] - 1)) for a in range(0, X.shape[0] - 1, step)]
    else: parts = [(0, X.shape[0] - 1)]
    for a, b in parts:
        x, y_, z = X[a:b + 1], Y[a:b + 1], Z[a:b + 1]; c = D[o + '_c'] if o != 'cr' else np.array((-330, 60)); an = np.arctan2(z.mean() - c[1], x.mean() - c[0]); ns = 16 if o == 'm0' else 10
        groups.setdefault((o, int((an + np.pi) / 6.2832 * ns) % ns), []).append((x, y_, z, tn[a:b + 1], cv[a:b + 1], fl))
hd = []; body = bytearray(); tris = {}
for (o, sec), L in sorted(groups.items()):
    ox, oz = [float(np.round(np.mean([q[k].mean() for q in L]))) for k in (0, 2)]; n = 0; dims = []
    for x, y_, z, tn, cv, fl in L:
        v = np.stack([(x - ox) * 50, y_ * 50, (z - oz) * 50], -1).round().clip(-32767, 32767).astype('<i2').reshape(-1, 3); u = np.stack([tn * 255, cv * 255], -1).clip(0, 255).astype(np.uint8).reshape(-1, 2)
        rec = np.zeros(len(v), dtype=[('p', '<i2', 3), ('c', 'u1', 2)]); rec['p'] = v; rec['c'] = u; body += rec.tobytes(); n += len(v); dims += [x.shape[0], x.shape[1], int(fl)]; tris[o] = tris.get(o, 0) + (x.shape[0] - 1) * (x.shape[1] - 1) * 2
    hd.append(dict(o=o, x=ox, z=oz, n=n, d=dims))
body += np.array(fallen, '<f4').tobytes(); J = json.dumps(dict(parts=hd, fallen=len(fallen)), separators=(',', ':')).encode(); J += b' ' * (-len(J) % 4)
raw = struct.pack('<I', len(J)) + J + bytes(body); open(OUT, 'wb').write(gzip.compress(raw, 9)); print('tris', tris, 'verts', sum(h_['n'] for h_ in hd), 'parts', len(hd), 'fallen', len(fallen), 'MB', len(gzip.compress(raw, 9)) / 1e6)
