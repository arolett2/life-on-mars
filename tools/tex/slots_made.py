"""Metals, woods, cloth, plastics, tiles: everything people made."""
from texlib import *
import slots_mineral as MI
from slots_mineral import photo_ratio, fo, EZ, G, ND, runs, fbm
CC = EZ + 'cc0Textures.com/'; AC = EZ + 'ambientcg.com/'
def YX(N): return np.mgrid[0:N, 0:N].astype(F)
def smudge(N, seed):
    """photographed fingerprints and wipe marks (SurfaceImperfections003), 0..1"""
    a = load('c5/examples/ground-reflections-and-video-textures/src/SurfaceImperfections003_1K_var1.jpg', 'L'); a = np.asarray(Image.fromarray(a, 'F').resize((N, N), Image.LANCZOS), F); a = np.roll(np.rot90(a, seed % 4), (seed * 91 % N, seed * 57 % N), (0, 1)); return np.clip((a - np.percentile(a, 5)) / (np.percentile(a, 99) - np.percentile(a, 5)), 0, 1)
def metal22(N, seed): return synth(photo(*[AC + f'Metal022/Metal022_{s}.jpg' for s in ('Color', 'NormalGL', 'Roughness')]), N, seed, K=4, beta=10)

# ---- paint and metal
def metal_painted():
    N = 1024; seed = 21; op = fbm(N, seed, 1.9, 24, 200); dirt = fbm(N, seed + 1, 2.3, 1, 80); sg = smudge(N, 1); h = op * .075; c = np.full((N, N, 3), .74, F) * np.exp(.020 * fbm(N, 3, 2.4, 1, 30) + .008 * op)[..., None]  # orange-peel enamel, near neutral so the tint IS the paint colour
    n = fbm(N, seed + 2, 1.7, 3, 500); m = sm(2.75, 2.92, n + .3 * sm(.5, 2, dirt)); prim = sm(2.55, 2.7, n + .3 * sm(.5, 2, dirt)); sc = lines(N, seed + 3, 130, 15, 260, 1.0, curve=.25); deep = sm(.72, .9, sc); fine = lines(N, seed + 4, 700, 10, 120, .7, curve=.3)
    c = mix(c, np.array([.36, .28, .22], F), prim * .8); c = mix(c, np.array([.42, .40, .38], F), m); c = mix(c, c * 1.12, sc * .35 * (1 - prim)); rust = blur(m, 4) * 2.2 * sm(0, 1, dirt); c = mix(c, c * np.array([.72, .45, .27], F), np.clip(rust, 0, .7))
    c *= np.dstack([1 - .05 * sm(0, 2.4, dirt), 1 - .06 * sm(0, 2.4, dirt), 1 - .08 * sm(0, 2.4, dirt)]); h -= prim * .8 + m * .5 + sc * .5 + fine * .10
    return Tex(c, h, np.clip(.36 + .10 * sg + .05 * dirt + .12 * fine + .15 * sc + .22 * prim - .1 * m, .2, .9), np.clip(m * .9 + deep * .6 * prim, 0, 1)), dict(ao=.3)
def brushed(N, seed, col, rough, ax=60, amp=.5, sm_=.12, scr=160):
    b = fbm(N, seed, .5, 8, 512, ax=ax); b2 = fbm(N, seed + 1, 1.2, 4, 512, ax=ax * .35); g = b * .75 + b2 * .6; sg = smudge(N, seed); big = fbm(N, seed + 2, 2.4, 1, 14); sc = lines(N, seed + 3, scr, 20, 300, .8, curve=.25); c = np.array(col, F) * np.exp(.045 * g + .010 * big)[..., None] * (1 - .03 * sg[..., None]); c *= (1 + .12 * sc)[..., None]
    return Tex(c, g * .10 * amp - sc * .25, np.clip(rough + .035 * g + sm_ * (sg - .3) + .03 * big + .08 * sc, .05, .95), 1.), dict(ao=0, qc=82)
def metal_brushed(): return brushed(1024, 31, (.55, .54, .515), .33)
def aluminium():
    t, k = brushed(1024, 32, (.76, .765, .77), .35, ax=24, amp=.7, scr=240); ox = fbm(1024, 5, 2.1, 2, 200); t.c *= (1 - .07 * sm(0, 2, ox))[..., None]; t.r += .06 * sm(0, 2, ox); return t, k
def oldmetal(N, seed, col, rough, tarn, tc):
    p = fit(photo(*[f'market/files/materials/gold/Metal007_1K_{s}.jpg' for s in ('Color', 'Normal', 'Roughness')]), N); L = lum(p.c); L = L / L.mean(); sg = smudge(N, seed); big = fbm(N, seed, 2.3, 1, 60); c = np.array(col, F) * (np.clip(L, .4, 1.5) ** .4)[..., None]; t = sm(.0, 2.0, big + .5 * norm(1 - L)) * tarn; c = mix(c, np.array(tc, F), t); sc = lines(N, seed + 1, 200, 10, 200, .7, curve=.4)
    return Tex(c, (p.h - blur(p.h, 30)) * .35 - sc * .25, np.clip(rough + (p.r - p.r.mean()) * .35 + .14 * (sg - .3) + .25 * t + .08 * sc, .04, .9), 1 - .25 * t), dict(ao=0)
def brass(): return oldmetal(1024, 33, (.80, .575, .27), .27, .55, (.30, .19, .085))
def copper(): return oldmetal(1024, 34, (.82, .45, .32), .28, .6, (.24, .11, .07))
def chrome():
    N = 1024; sg = smudge(N, 3); sc = lines(N, 35, 260, 10, 160, .6, curve=.3); g = fbm(N, 36, 1.8, 6, 200); return Tex(np.array([.555, .558, .56], F) * (1 - .05 * sg)[..., None], g * .02 - sc * .15, np.clip(.055 + .10 * sg ** 1.5 + .12 * sc, .03, .5), 1.), dict(ao=0)
def metal_dark():
    N = 1024; p = MI.src('rock2'); a = fit(synth(p, N, 37, keep_low=.3), N); sg = smudge(N, 5); g = fbm(N, 38, .8, 60); big = fbm(N, 39, 2.2, 1, 40); sc = lines(N, 40, 200, 15, 260, .9, curve=.3); e = sm(1.9, 2.3, fbm(N, 41, 1.8, 3)); c = np.array([.105, .104, .108], F) * np.exp(.08 * big + .04 * g)[..., None]; c = mix(c, np.array([.30, .29, .28], F), np.clip(sc * .5 + e * .6, 0, 1))
    return Tex(c, (a.h - blur(a.h, 5)) * .16 + g * .07 + big * .12 - sc * .35 - e * .4, np.clip(.46 + .05 * big + .14 * (sg - .3) - .1 * e, .2, .85), .9), dict(ao=.2)
def metal_rust():
    N = 1024; a = metal22(N, 42); L = a.c[..., 0] / (a.c[..., 2] + .02); rust = sm(1.0, 3.2, L); g = fbm(N, 43, 1.2, 30); big = fbm(N, 44, 2.2, 1, 80); q = photo_ratio(a, .5); c = np.array([.17, .066, .030], F) * np.exp(.16 * g + .20 * big)[..., None] * (.6 + .4 * lum(q))[..., None]; c = mix(c, np.array([.30, .125, .045], F) * np.exp(.12 * g)[..., None], sm(.3, 1.8, big) * .55); c = mix(c, np.array([.055, .030, .022], F), sm(.6, 2, -big + .4 * g) * .6)
    base = (1 - rust) * sm(-.3, .8, fbm(N, 45, 2.3, 2, 60)); c = mix(c, np.array([.20, .185, .17], F) * lum(q)[..., None], base * .75); P, M = pits(N, 46, 2600, .8, 4, .5); h = (a.h - blur(a.h, 40)) * .9 + g * .28 * (1 - base) + P * (1 - base) + big * .5; c *= (1 - .35 * M * (1 - base))[..., None]; s = runs(N, 47, 20, 3, 12, 90, 500); c = mix(c, c * np.array([1.2, .95, .8], F), s * .6)
    return Tex(c, h, np.clip(.84 - .32 * base + .05 * g, .3, .98), base * .75), dict(ao=.5)
def metal_plate():
    N = 1024; p = [AC + f'DiamondPlate008C/DiamondPlate008C_{s}.jpg' for s in ('Color', 'NormalGL', 'Roughness')]; t = fit(photo(*p), N); h = t.h - blur(t.h, 60); up = sm(.2, 1.3, norm(blur(h, 1))); sg = fbm(N, 48, 2.2, 2, 60); q = photo_ratio(t, .3); c = np.array([.40, .39, .375], F) * (q ** .8); c = mix(c, np.array([.56, .55, .53], F), up * .6 * sm(-1, 1, sg)); lo = (1 - up) * sm(-.5, 1.6, sg); c = mix(c, np.array([.12, .10, .08], F), lo * .55); sc = lines(N, 49, 260, 10, 160, .8, curve=.3); c *= (1 + .1 * sc)[..., None]
    return Tex(c, h - sc * .2, np.clip(.46 - .13 * up + .3 * lo + (t.r - t.r.mean()) * .5, .2, .9), 1 - .55 * lo), dict(ao=.5)
def gold_foil():
    N = 1024; h = np.zeros((N, N), F); r = np.random.default_rng(5)  # crumpled film: flat facets between sharp random folds
    for k, (n, a) in enumerate(((40, 13.), (170, 6.), (700, 2.6), (2600, .8))):
        w = .02 / (k + 1); p = pts(n, 50 + k, 0); d, i = voronoi(N, p, fbm(N, 60 + k, 2.4, 2, 40) * w, fbm(N, 70 + k, 2.4, 2, 40) * w); h += (r.normal(0, 1, n)[i[..., 0]] * 0 + (d[..., 1] - d[..., 0]) * np.sqrt(n) * r.choice([-1, 1], n)[i[..., 0]]) * a
    h = blur(h, .7) * 1.35; g = fbm(N, 77, 2, 2, 60); c = np.array([.86, .55, .185], F) * np.exp(.07 * g)[..., None]; c *= (1 - .10 * sm(1, 2.4, -norm(h)))[..., None]; return Tex(c, h, np.clip(.20 + .05 * g, .08, .5), 1.), dict(ao=.35, qn=92)

# ---- wood
def plank(L, rng, n_along, n_across, s, o=None):
    """random strip from a wood image L whose grain runs along axis 1; s = source px per output px"""
    n = L.shape[0]; o = rng.integers(0, n, 2) if o is None else o; f = rng.choice([-1, 1], 2); y, x = np.meshgrid(np.arange(n_across) * s * f[0] + o[0], np.arange(n_along) * s * f[1] + o[1], indexing='ij')
    ch = [ndi.map_coordinates(L[..., i], [y, x], order=1, mode='grid-wrap') for i in range(L.shape[2])]; return np.stack(ch, -1)
def fibre(n_across, n_along, seed):
    r = np.random.default_rng(seed); a = r.standard_normal((n_across, n_along)).astype(F); a = ndi.gaussian_filter(a, (.55, 14)); return a / a.std()
def wood_stack(t): return np.dstack([photo_ratio(t, .8), t.h - blur(t.h, 30)])
def wood_parquet():
    """real 45x9 cm oak herringbone blocks cut from photographs; tile 1.6 m"""
    N = 1024; r = np.random.default_rng(81); oak = wood_stack(fo('floor.oak', size=512)); W = N // 16; Lb = W * 4; Y, X = YX(N).astype(int); c = np.ones((N, N, 3), F); h = np.zeros((N, N), F); d = np.full((N, N), 9e9, F); tone = np.zeros((N, N), F)
    k = 0
    for j in range(-4, 20):      # classic herringbone lattice: horizontal block at (i+4k... ) and its vertical partner
        for i in range(0, 2):
            for v in (0, 1):
                x0, y0 = (j + i * 8) * W, j * W
                if v: x0, y0 = x0 + 4 * W, y0 - 3 * W
                if not (0 <= j < 16): continue
                p = plank(oak, r, Lb, W, r.uniform(.42, .55)); f = fibre(W, Lb, 1000 + k); k += 1; a = p[..., :3] ** 1.25 * np.exp(r.normal(0, .17) + .06 * f)[..., None] * (1 + r.normal(0, .035) * np.array([1, 0, -1])); hh = p[..., 3] * 1.1 + f * .10 + r.normal(0, .45) + r.normal(0, .5) * np.linspace(-1, 1, W)[:, None] * .5; u, w = np.meshgrid(np.arange(Lb) + .5, np.arange(W) + .5); e = np.minimum(np.minimum(u, Lb - u), np.minimum(w, W - w))
                if v: a, hh, e = np.swapaxes(a, 0, 1), hh.T, e.T
                iy, ix = np.arange(y0, y0 + a.shape[0]) % N, np.arange(x0, x0 + a.shape[1]) % N; q = np.ix_(iy, ix); c[q] = a; h[q] = hh; d[q] = e
    g = 1 - sm(.4, 1.7, d); h = h - (1 - sm(.3, 3, d)) * 1.3; big = fbm(N, 82, 2.3, 1, 40); sc = lines(N, 83, 420, 10, 200, .8, curve=.4); sg = smudge(N, 2); c = recolor(c, (.215, .108, .048), .9); c *= np.exp(.05 * big)[..., None] * (1 - .72 * g)[..., None]; c = mix(c, c * 1.35 + .012, sc * .3)
    return Tex(c, h - sc * .2, np.clip(.32 + .05 * big + .16 * (sg - .3) + .12 * sc + .35 * g, .15, .9)), dict(ao=.4)
def wood_panel():
    """lacquered walnut veneer, book-matched leaves"""
    N = 1024; r = np.random.default_rng(84); wa = fo('wall.walnut', size=512); s = wood_stack(wa); s = np.swapaxes(s, 0, 1); out = np.zeros((N, N, 4), F)
    for i in range(4):
        o = (r.integers(0, 512), r.integers(0, 512)) if i % 2 == 0 else o; y, x = np.meshgrid(np.arange(256) * .5 + o[0], np.arange(N) * .5 + o[1], indexing='ij'); y = y if i % 2 == 0 else (2 * o[0] + 127.5 - y); a = np.stack([ndi.map_coordinates(s[..., k], [y, x], order=1, mode='grid-wrap') for k in range(4)], -1); out[:, i * 256:(i + 1) * 256] = np.swapaxes(a, 0, 1)
    X = YX(N)[1]; seam = 1 - sm(.3, 1.4, wbox(X, 256, 0)); fb = fbm(N, 85, .8, 20, 512, ay=40); fig = fbm(N, 86, 2.2, 1, 40, ay=5); c = recolor(out[..., :3] ** 1.5, (.140, .066, .033), .75) * np.exp(.10 * fb + .13 * fig)[..., None]; c *= (1 - .3 * seam)[..., None]; sg = smudge(N, 7); sc = lines(N, 87, 90, 10, 160, .7, curve=.3)
    return Tex(c, out[..., 3] * .25 + fb * .05 - seam * .4 - sc * .15, np.clip(.26 + .14 * (sg - .25) + .03 * fb + .1 * sc, .12, .7)), dict(ao=.15)
def wood_oak():
    N = 1024; r = np.random.default_rng(88); s = wood_stack(fo('floor.oak', size=512)); c = np.ones((N, N, 3), F); h = np.zeros((N, N), F); W = 128; e = np.zeros((N, N), F)
    for j in range(8):
        ofs = int(r.integers(0, N)); p = plank(s, r, N, W, .5); f = fibre(W, N, 90 + j); y = np.arange(j * W, (j + 1) * W); x = (np.arange(N) + ofs) % N; seam = np.minimum(np.arange(N), N - np.arange(N))[None] + 0.; p2 = plank(s, r, N, W, .5); t = sm(0, 60, seam); p = mix(p2, p, t[0][None].repeat(W, 0)); c[np.ix_(y, x)] = p[..., :3] ** 1.1 * np.exp(r.normal(0, .09) + .05 * f)[..., None]; h[np.ix_(y, x)] = p[..., 3] * .9 + f * .10 + r.normal(0, .25)
    d = wbox(YX(N)[0], W, 0); g = 1 - sm(.3, 1.7, d); big = fbm(N, 99, 2.3, 1, 30); sc = lines(N, 98, 160, 10, 160, .8, curve=.4); c = recolor(c, (.33, .200, .098), .85) * np.exp(.03 * big)[..., None] * (1 - .55 * g)[..., None]; return Tex(c, h - g * 1.1 - sc * .2, np.clip(.46 + .04 * big + .08 * (smudge(N, 4) - .3) + .3 * g, .25, .9)), dict(ao=.4)

# ---- floors and cloth
def linoleum():
    N = 1024; s = 101; dx, dy = fbm(N, s, 2.6, 2, 30) * 26, fbm(N, s + 1, 2.6, 2, 30) * 26; a = warp(fbm(N, s + 2, 1.5, 8, 300, ax=9), dx, dy); b = warp(fbm(N, s + 3, 1.4, 10, 300, ax=7), dy, dx); c = np.array([.44, .40, .33], F) * np.exp(.09 * a)[..., None]; c = mix(c, np.array([.56, .53, .46], F), sm(.9, 2.1, b) * .8); c = mix(c, np.array([.26, .225, .18], F), sm(1., 2.2, -b) * .75)
    big = fbm(N, s + 4, 2.4, 1, 20); sc = lines(N, s + 5, 330, 10, 240, .9, curve=.5); sf = blur(lines(N, s + 6, 26, 30, 180, 5, curve=.8), 1.4); c *= (1 - .10 * sm(0, 2, big) - .35 * sf)[..., None]; em = fbm(N, s + 7, 1.2, 60, 300); return Tex(c, em * .045 - sc * .3, np.clip(.36 + .07 * big + .14 * (smudge(N, 6) - .3) + .13 * sc + .1 * sf, .18, .85)), dict(ao=.2)
def weave(name, N, reps, cratio=1., chroma=0., hs=1., src=512):
    a = fo(name, size=src); h = a.h - blur(a.h, 24); t = Tex(a.c, h * hs, a.r); s = N // src; return t, s
def carpet():
    """wool loop pile: rows of tufts with crushed areas and lint"""
    N = 1024; r = np.random.default_rng(111); n = 96; Y, X = YX(N); jx, jy = fbm(N, 112, 2, 6, 90) * 1.4, fbm(N, 113, 2, 6, 90) * 1.4; cy = np.floor((Y + jy) / N * n); off = (cy % 2) * .5; u = ((X + jx) / N * n + off); cx = np.floor(u) % n; fu, fv = u % 1 - .5, ((Y + jy) / N * n) % 1 - .5; id_ = ((cy % n) * n + cx).astype(int); rr = r.random((n * n, 4)); a = rr[id_]
    d = np.hypot(fu - (a[..., 0] - .5) * .22, (fv - (a[..., 1] - .5) * .22) * 1.12) / (.52 + .12 * a[..., 2]); H = np.sqrt(np.clip(1 - d * d, 0, 1)); tw = np.sin((fu * 1.4 + fv) * 6.283 * 2.6 + a[..., 3] * 6.283); fz = fbm(N, 114, .7, 120); wear = fbm(N, 115, 2.3, 1, 12)
    h = H * 4.6 * (.9 + .35 * (a[..., 2] - .5)) + tw * .45 * H + fz * .30; q = np.exp(.10 * (a[..., 0] - .5) * 2 + .07 * tw * H + .09 * fz + .05 * wear) * (.42 + .58 * sm(.02, .75, H)); lint = lines(N, 116, 130, 6, 26, .9, curve=2.5); c = np.array([.56, .55, .53], F) * q[..., None]; c = mix(c, np.array([.7, .68, .64], F), lint * .4)
    return Tex(c.astype(F), h.astype(F) * (1 - .12 * sm(0, 2, wear)), np.clip(.96 + .02 * fz, .85, 1)), dict(ao=.9)
def fabric():
    """wool-blend plain weave, individual yarns"""
    N = 1024; n = 64; r = np.random.default_rng(121); Y, X = YX(N); w1, w2 = fbm(N, 122, 1.6, 4, 300) * .8, fbm(N, 123, 1.6, 4, 300) * .8; u, v = (X + w1) / N * n, (Y + w2) / N * n; iu, iv = np.floor(u).astype(int) % n, np.floor(v).astype(int) % n; fu, fv = u % 1 - .5, v % 1 - .5; over = (iu + iv) % 2
    wu, wv = r.uniform(.40, .52, n)[iu], r.uniform(.40, .52, n)[iv]; arcv, arcu = np.cos(fv * np.pi), np.cos(fu * np.pi)  # warp hump / weft hump
    hw = np.sqrt(np.clip(1 - (fu / wu) ** 2, 0, 1)) * (.35 + .65 * np.where(over, arcv, -arcv * .6)); hf = np.sqrt(np.clip(1 - (fv / wv) ** 2, 0, 1)) * (.35 + .65 * np.where(over, -arcu * .6, arcu)); W = hw > hf; H = np.maximum(hw, hf); ply = np.where(W, np.sin((fu * 1.2 + v * 1.5) * 6.283), np.sin((fv * 1.2 + u * 1.5) * 6.283)); fz = fbm(N, 124, .6, 100); tone = np.where(W, r.normal(0, .09, n)[iu], r.normal(0, .09, n)[iv])
    h = H * 3.6 + ply * .32 + fz * .22; c = np.array([.56, .55, .53], F) * (np.exp(tone + .07 * ply + .10 * fz) * (.50 + .5 * sm(-.05, .8, H)))[..., None]; big = fbm(N, 125, 2, 1, 30); c = c * np.exp(.04 * big)[..., None]; return Tex(c.astype(F), h.astype(F), np.clip(.92 + .02 * fz, .8, 1)), dict(ao=.8)
def leather():
    N = 1024; a = synth(fo('fabric.leather', size=512), N, 131, keep_low=.4, beta=7); e, i = edge_dist(N, pts(5200, 132, 5), fbm(N, 133, 2, 4, 200) * .003, fbm(N, 134, 2, 4, 200) * .003); e *= N; cell = sm(0, 5, e); wr = fbm(N, 135, 2.1, 3, 60); cr = cracks(N, 136, 9, 1.4, .25, .02); h = cell * 1.05 + (a.h - blur(a.h, 6)) * .18 + wr * .5 - cr * 1.6
    q = photo_ratio(a, .4) ** .45; c = np.array([.42, .40, .37], F) * q * np.exp(.07 * wr)[..., None] * (.80 + .2 * cell)[..., None] * (1 - .3 * cr)[..., None]; rub = sm(.4, 2, fbm(N, 137, 2.4, 1, 20)); c = mix(c, c * 1.22, rub * .6); return Tex(c, h, np.clip(.46 - .13 * rub + .16 * (1 - cell) + .06 * wr, .22, .85)), dict(ao=.4)
def rubber():
    N = 1024; a = synth(MI.src('asp10'), N, 141, keep_low=.3); g = fbm(N, 142, .8, 80); big = fbm(N, 143, 2.3, 1, 60); sc = lines(N, 144, 240, 10, 200, 1, curve=.5); bl = sm(-.2, 3.2, big + .5 * g); c = np.array([.036, .035, .034], F) * np.exp(.06 * g)[..., None]; c = mix(c, np.array([.085, .078, .070], F), bl * .5 + sc * .35); return Tex(c, (a.h - blur(a.h, 14)) * .3 + g * .12 - sc * .3, np.clip(.78 + .05 * g + .08 * bl - .04 * sc, .45, .97)), dict(ao=.2)
def plast(N, seed, col, rough, yellow=0.):
    g = blur(fbm(N, seed, .3, 60, 330), .8); g = norm(g); g = np.sign(g) * np.abs(g) ** .8; big = fbm(N, seed + 1, 2.3, 1, 60); sc = lines(N, seed + 2, 220, 8, 170, .8, curve=.35); sg = smudge(N, seed); c = np.array(col, F) * np.exp(.012 * big)[..., None]; c = mix(c, c * np.array([1, .95, .82], F), sm(-.5, 2, big) * yellow); c = mix(c, c * .9 + .06, sc * .35); return Tex(c, g * .30 - sc * .35, np.clip(rough + .10 * (sg - .3) + .02 * g + .1 * sc, .15, .9)), dict(ao=.1)
def plastic(): return plast(512, 151, (.70, .69, .655), .44, .5)
def plastic_black(): return plast(512, 152, (.028, .028, .029), .47)
def paper():
    N = 512; f = lines(N, 161, 5200, 6, 40, .8, curve=1.6); g = fbm(N, 162, 1.3, 8); big = fbm(N, 163, 2.4, 1, 14); c = np.array([.70, .65, .54], F) * np.exp(.018 * g + .02 * big)[..., None]; c = mix(c, c * .86, f * .22); fox = sm(1.9, 2.6, fbm(N, 164, 1.9, 5, 60)); c = mix(c, c * np.array([.85, .68, .48], F), fox * .4); cr = np.abs(fbm(N, 165, 2.6, 1, 10)); fold = 1 - sm(0, .035, cr); return Tex(c, f * .22 + g * .12 + big * .9 - fold * .3, np.clip(.90 + .02 * g, .8, 1)), dict(ao=.2)

# ---- tiles
def tile_small():
    N = 1024; t = fit(photo(*[f'market/files/materials/tiles/Tiles036_1K_{s}.jpg' for s in ('Color', 'Normal', 'Roughness')]), N); r = np.random.default_rng(171); Y, X = YX(N); n = 10; W = N / n; ix, iy = (X // W).astype(int), (Y // W).astype(int); id_ = iy * n + ix; d = np.minimum(wbox(X, W, 0), wbox(Y, W, 0)); w = fbm(N, 172, 1.8, 8, 300); g = 1 - sm(2.6, 4.2, d + w * .35)
    big = fbm(N, 173, 2.2, 1, 60); u, v = (X % W) / W - .5, (Y % W) / W - .5; tone = r.normal(0, .035, n * n)[id_]; c = np.array([.66, .66, .625], F) * np.exp(tone + .012 * big + .02 * fbm(N, 174, 1.6, 20, 300))[..., None] * (1 + r.normal(0, .012, n * n)[id_][..., None] * np.array([1, 0, -1], F)); cz = sm(.35, .6, np.exp(-e_(N, 175) / 1.0)) * (r.random(n * n) < .16)[id_]; c *= (1 - .35 * cz)[..., None]
    gc = np.array([.30, .27, .225], F) * np.exp(.12 * w - .25 * sm(-.5, 1.5, big))[..., None]; c = mix(c, gc, g); chip = sm(2.1, 2.3, fbm(N, 177, 2.1, 4, 200) + 1.1 * np.exp(-d / 5)) * (1 - g) * (r.random(n * n) < .22)[id_]; c = mix(c, np.array([.45, .36, .27], F), chip * .8); soot = np.exp(-d / 9) * sm(-.3, 1.5, big); c *= (1 - .22 * soot * (1 - g))[..., None]
    pil = (1 - sm(3, 13, d)); h = -pil ** 2 * 3.2 - g * 1.5 + g * w * .3 + (r.normal(0, .5, n * n)[id_] * u + r.normal(0, .5, n * n)[id_] * v) * 6 + fbm(N, 176, 2.2, 14, 70) * .22 * (1 - g) - chip * 1.2; return Tex(c, h, np.clip(.12 + .06 * sm(0, 2, big) + .12 * (smudge(N, 5) - .3) + .72 * g + .4 * chip, .06, .95)), dict(ao=.45)
def e_(N, s): return edge_dist(N, pts(900, s, 1), fbm(N, s + 1, 2, 3, 100) * .006, fbm(N, s + 2, 2, 3, 100) * .006)[0] * N
def mosaic():
    """smalti: hand cut glass tesserae set by eye along flowing rows"""
    N = 2048; n = 72; r = np.random.default_rng(181); Y, X = YX(N); u, v = (X + fbm(N, 182, 2.8, 1, 9) * 12) / N * n, (Y + fbm(N, 183, 2.8, 1, 9) * 12) / N * n; iv = np.floor(v).astype(int) % n; u = u + r.random(n)[iv]; iu = np.floor(u).astype(int) % n; id_ = iv * n + iu; R = r.random((n * n, 8)); a = R[id_]; fu, fv = (u % 1 - .5) + (a[..., 0] - .5) * .10, (v % 1 - .5) + (a[..., 1] - .5) * .10; sk = (a[..., 2] - .5) * .22; fu, fv = fu + sk * fv, fv - sk * fu * .7 + (a[..., 7] - .5) * .2 * np.abs(fu); e = np.minimum(.455 - np.abs(fu), .455 - np.abs(fv)) * N / n; w = fbm(N, 184, 1.7, 10, 300); m = sm(.2, 1.6, e + w * .45)
    pal = np.array([[.36, .055, .032], [.46, .095, .040], [.27, .036, .026], [.52, .20, .055], [.60, .35, .10], [.17, .045, .036], [.55, .45, .30]], F); reg = np.clip(fbm(n, 185, 1.6, 2, 18)[iv, iu] * .75 + a[..., 3] * 1.8 + 1.2, 0, 5.4); k = np.where(a[..., 4] < .06, 6, np.floor(reg)).astype(int); c = pal[k] * np.exp((a[..., 5] - .5) * .55 + .05 * w)[..., None]; gr = np.array([.30, .265, .22], F) * np.exp(.10 * w + .05 * fbm(N, 186, 2.2, 1, 30))[..., None]; c = mix(gr, c, m)
    h = m * 2.2 + (1 - sm(1.5, 5, e)) * -.9 * m + ((a[..., 6] - .5) * fu + (a[..., 5] - .5) * fv) * 11 * m + w * .12 * m + (1 - m) * w * .3; return Tex(c.astype(F), blur(h.astype(F), .6), np.clip(mix(np.full((N, N), .88, F), (.12 + .16 * a[..., 2]).astype(F), m), .08, 1)), dict(ao=.5)

# ---- space hardware and suits
def thermal_tile():
    N = 1024; n = 8; r = np.random.default_rng(191); Y, X = YX(N); W = N / n; row = (Y // W).astype(int); ix = (X // W).astype(int); id_ = row * n + ix; w = fbm(N, 192, 1.7, 6, 300); d = np.minimum(wbox(X, W, 0), wbox(Y, W, 0)); g = 1 - sm(1.3, 2.5, d + w * .2); R = r.random((n * n, 5))[id_]; big = fbm(N, 193, 2.3, 1, 40); st = fbm(N, 194, 1.7, 4, 300, ay=6); c = np.array([.050, .049, .051], F) * np.exp((R[..., 0] - .5) * .5 + .08 * w)[..., None]; c = mix(c, np.array([.155, .145, .135], F), np.clip(sm(-.2, 2.2, big + .5 * st) * .5 + (R[..., 1] < .12) * .35, 0, .8))
    chip = sm(2.75, 2.95, fbm(N, 195, 2.0, 6) + 1.0 * np.exp(-d / 6)); c = mix(c, np.array([.55, .53, .50], F), chip * .8); c *= (1 - .75 * g)[..., None]; h = (R[..., 2] - .5) * 1.2 - g * 5 - (1 - sm(1.5, 6, d)) * 1.2 + fbm(N, 196, 1.2, 60) * .10 - chip * 1.1; return Tex(c.astype(F), h.astype(F), np.clip(.62 + .10 * (R[..., 3] - .5) + .08 * big + .2 * chip, .35, .95)), dict(ao=.5)
def quilting(N, n, seed, puff, diamond=False):
    """stitched cushion height with puckers radiating from the thread"""
    Y, X = YX(N) / N * n; 
    if diamond: X, Y = X + Y, X - Y
    fx, fy = X % 1 - .5, Y % 1 - .5; d = np.minimum(.5 - np.abs(fx), .5 - np.abs(fy)) * 2; H = (1 - (2 * fx) ** 2) * (1 - (2 * fy) ** 2); H = np.clip(H, 0, 1) ** .42; near = np.where(np.abs(fx) > np.abs(fy), Y, X); puck = np.sin(near * 6.283 * 5 + fbm(N, seed, 2, 3, 60) * 2.2) * np.exp(-d * 5) * sm(0, .1, d); wr = fbm(N, seed + 1, 2.4, 4, 90) * (.25 + .75 * H)
    seam = np.exp(-(d / .035) ** 2); st = seam * sm(-.1, .5, np.sin(near * 6.283 * 13)); return (H * puff + puck * puff * .10 + wr * puff * .075).astype(F), seam.astype(F), st.astype(F), d.astype(F)
def cloth_weave(N, n, seed):
    Y, X = YX(N) / N * n; a = np.sin(X * 6.283) * np.sin(Y * 6.283); return (np.abs(np.sin(X * 3.1416)) + np.abs(np.sin(Y * 3.1416)) + .5 * a).astype(F) * (1 + .12 * fbm(N, seed, 1.4, 10))
def quilt():
    N = 1024; h, s, st, d = quilting(N, 8, 201, 15); w = cloth_weave(N, 256, 203); big = fbm(N, 204, 2.2, 1, 60); f = fbm(N, 205, .8, 60); c = np.array([.66, .645, .60], F) * np.exp(.03 * big + .03 * f + .03 * w)[..., None]; dirt = sm(-.2, 2.2, big) * .5 + s * .35; c = mix(c, c * np.array([.78, .68, .56], F), np.clip(dirt * .75, 0, 1)); c = mix(c, np.array([.60, .58, .54], F), st * .5); c *= (1 - .3 * s * (1 - st))[..., None]; return Tex(c, h - s * 1.6 + st * 2.0 + w * .28 + f * .08, np.clip(.88 + .04 * f, .7, 1)), dict(ao=.45, ao_radii=(2, 8, 26))
def thermal_blanket():
    N = 1024; h, s, st, d = quilting(N, 12, 211, 8, True); w = cloth_weave(N, 200, 213); big = fbm(N, 214, 2.2, 1, 80); c = np.array([.66, .65, .62], F) * np.exp(.03 * big + .035 * w)[..., None]; c = mix(c, c * np.array([.62, .55, .47], F), np.clip(sm(-.2, 2, big) * .6 + s * .3, 0, 1)); c = mix(c, c * .8, st * .6); return Tex(c, h - s * 1.2 + st * 1.5 + w * .30, np.clip(.72 + .06 * big, .5, .95)), dict(ao=.45, ao_radii=(2, 8, 20))
def skin_suit():
    """stretch warp knit: columns of V stitches"""
    N = 1024; nx, ny = 80, 104; Y, X = YX(N); u, v = X / N * nx, Y / N * ny; fu = u % 1 - .5; vv = v + np.abs(fu) * 1.15; fv = vv % 1 - .5; leg = np.sqrt(np.clip(1 - ((np.abs(fu) - .25) / .25) ** 2, 0, 1)) * np.sqrt(np.clip(1 - (fv / .52) ** 2, 0, 1)); fz = fbm(N, 221, .7, 100); big = fbm(N, 222, 2.3, 1, 40); wr = fbm(N, 223, 2.6, 2, 16, ax=2.2); c = np.array([.60, .585, .55], F) * (np.exp(.05 * fz + .03 * big) * (.55 + .45 * sm(0, .7, leg)))[..., None]; c = mix(c, c * np.array([.82, .74, .64], F), sm(0, 2.2, big) * .45); return Tex(c.astype(F), (leg * 2.6 + fz * .15 + wr * .9).astype(F), np.clip(.80 + .05 * fz, .6, 1)), dict(ao=.6)

# ---- glass and helpers for the shader
def glass_dirty():
    N = 1024; sg = smudge(N, 0); a = photo(CC + 'Leaking004/Leaking004_Opacity.jpg', size=512); L = fit(a, N).c[..., 0]; big = fbm(N, 231, 2.2, 1, 80); s = runs(N, 232, 60, 2, 12, 80, 800); dots = pits(N, 233, 1600, .8, 3.4, .6)[1]; d = np.clip(.10 + .28 * sg + .30 * s + .2 * sm(0, 2, big) + .28 * dots + .12 * L, 0, 1); c = mix(np.array([.55, .47, .37], F), np.array([.66, .58, .47], F), sm(-1, 1, big)); t = Tex(c * (.55 + .7 * d)[..., None], d * .5, np.clip(.05 + .55 * d, .04, .9)); t.m = d; return t, dict(ao=0)
def helpers():
    """_grunge: R cloudy stains, G vertical streaks, B scratches. _detail_*: RG normal, B albedo ratio/2"""
    N = 1024; q = lambda x, a, b: np.clip((x - a) / (b - a), 0, 1); r = np.random.default_rng(9)
    pl = fit(MI.src('plaster5'), 512); L = np.tile(norm(np.log(lum(pl.c))), (2, 2)); cloud = norm(fbm(N, 241, 1.9, 2, 400) + .5 * L); w = fbm(N, 246, 2.2, 3, 60)
    st = runs(N, 242, 70, 3, 26, 250, 1000); st = np.clip(st + .28 * q(fbm(N, 243, 1.4, 5, 500, ay=16), .2, 3), 0, 1); sc = np.clip(lines(N, 244, 420, 15, 330, .9, curve=.3) + .35 * smudge(N, 1), 0, 1)
    im = np.dstack([q(cloud, -2.6, 2.6), st, sc]); Image.fromarray((im * 255).astype(np.uint8)).save(f'{OUT}/_grunge.webp', quality=88, method=6, use_sharp_yuv=True)
    M = 512; gr = blur(fbm(M, 251, .5, 30, 256), .7); P, Mk = pits(M, 252, 260, .8, 3, .7); grit = Tex(np.exp(.10 * norm(gr) - .5 * Mk)[..., None] * np.ones(3), norm(gr) * .33 + P, .8)
    s = fbm(M, 253, .2, 60, 256); d, i = voronoi(M, pts(15000, 254, 2)); rr = r.random(15000)[i[..., 0]]; dome = np.clip(1 - d[..., 0] / (d[..., 1] + 1e-6) * .8, 0, 1); sand = Tex((np.exp((rr - .5) * .95) * (.7 + .45 * dome))[..., None] * np.ones(3), dome * (1.6 + 1.6 * rr) + s * .1, .9)
    rk = fit(MI.src('rock20'), 512); L = lum(photo_ratio(rk)); f = fbm(M, 255, 1.1, 20); rock = Tex((np.clip(L, .4, 2) ** .55 * np.exp(.07 * f))[..., None] * np.ones(3), (rk.h - blur(rk.h, 12)) * 1. + f * .25, .9)
    for n, t in (('grit', grit), ('sand', sand), ('rock', rock)):
        nm = normal_map(t.h) * .5 + .5; a = t.c[..., 0] / t.c[..., 0].mean() * .5; Image.fromarray((np.clip(np.dstack([nm[..., 0], nm[..., 1], a]), 0, 1) * 255).astype(np.uint8)).save(f'{OUT}/_detail_{n}.webp', quality=92, method=6, use_sharp_yuv=True)
    print({f: os.path.getsize(f'{OUT}/{f}') // 1024 for f in os.listdir(OUT) if f.startswith('_') and f.endswith('webp')})
SLOTS = {k: globals()[k] for k in 'metal_painted metal_brushed metal_dark metal_rust metal_plate aluminium gold_foil brass copper chrome wood_parquet wood_panel wood_oak linoleum carpet fabric leather rubber plastic plastic_black paper tile_small mosaic thermal_tile thermal_blanket quilt skin_suit glass_dirty'.split()}
