"""Surface layers of the Mars ground and rocks, made from height upwards so that colour, bumps and cast shadows agree.
    uv run --with numpy --with scipy --with pillow python tools/bl/mars_layers.py [out folder] [preview folder]
Writes, ten layers stacked: mars_layers_c.webp (colour, sRGB, 1024), mars_layers_d.webp (fine height, 1024, grey) and mars_layers_l.bin (coarse height, 256, 16 bit), from which the slopes are taken
at load: one picture instead of two, and sharper; mars_layers_h/e.webp (horizon towards the sun; open sky, 512).
Image axes are world axes: right = +x (east), down = +z (south). The sun of this scene always stands at the same bearing, so every grain can carry the
height of its own horizon in that direction: one texture read gives a true cast shadow that grows as the sun goes down."""
import numpy as np, sys, os, gzip, json
from scipy.ndimage import gaussian_filter as gf, map_coordinates as mc
from scipy.spatial import cKDTree
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = sys.argv[1] if len(sys.argv) > 1 else ROOT + '/assets/sets'; PRE = sys.argv[2] if len(sys.argv) > 2 else None
N, M = 2048, 1024; SUN = np.array([-.94, .34]) / np.hypot(.94, .34); WIND = np.array([.86, -.5]) / np.hypot(.86, .5); HMAX = .8
G = lambda a, s: gf(a, s, mode='wrap')
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
mix = lambda a, b, t: a + (b - a) * t
col = lambda *c: np.array(c, float)[None, None]
_f = np.fft.fftfreq(N, 1 / N); FX, FY = np.meshgrid(_f, _f); K = np.hypot(FX, FY) + 1e-9; ANG = np.arctan2(FY, FX)
yy, xx = np.mgrid[0:N, 0:N].astype(float)
def spec(w, seed): z = np.real(np.fft.ifft2(np.fft.fft2(np.random.default_rng(seed).standard_normal((N, N))) * w)); z -= z.mean(); return z / z.std()
def band(k, bw, seed, stretch=None):
    q = K if stretch is None else np.hypot(FX * stretch[0], FY * stretch[1]) + 1e-9; return spec(np.exp(-(np.log(q / k) / bw) ** 2), seed)
def fract(k0, slope, seed, k1=900, stretch=None):                      # fractal noise from k0 cycles per tile upwards
    q = K if stretch is None else np.hypot(FX * stretch[0], FY * stretch[1]) + 1e-9; return spec(np.where((q >= k0) & (q <= k1), q ** -slope, 0), seed)
def n01(z, p=1.): lo, hi = np.percentile(z, [p, 100 - p]); return np.clip((z - lo) / (hi - lo), 0, 1)
def warp(a, dx, dy): return mc(a, [(yy + dy) % N, (xx + dx) % N], order=1, mode='grid-wrap')

def stones(z, m, count, rmin, rmax, power, seed, embed=(.25, .7), flat=.62, drift=0., dens=None, cut=0):
    """press stones into the soil z (metres). Each is a worn, broken lump: an ellipsoid cut by a few planes. Behind it lies a small wedge of sand, in front a scour."""
    r = np.random.default_rng(seed); px = m / N; idc = np.zeros((N, N)); cov = np.zeros((N, N)); top = np.zeros((N, N)); dr = np.zeros((N, N)); rad = np.clip(rmin * (1 - r.random(count)) ** (-1 / power), rmin, rmax); rad.sort(); z = z.copy()
    for R in rad:
        cx, cy = r.random(2) * N
        if dens is not None and r.random() > dens[int(cy), int(cx)]: continue
        a = r.random() * 6.283; asp = r.uniform(.58, .98); ca, sa = np.cos(a), np.sin(a); hz = R * r.uniform(.55, 1.05) * flat / .62; ground = z[int(cy), int(cx)]; e = r.uniform(*embed)
        if drift and R > .008:
            q = int(R * 4.2 / px) + 2; Y, X = np.mgrid[-q:q + 1, -q:q + 1].astype(float) * px / R; al, ac = X * WIND[0] + Y * WIND[1], -X * WIND[1] + Y * WIND[0]; 
            w = .85 - .11 * al.clip(0, 4); tail = np.clip(1 - np.abs(ac) / np.maximum(w, .1), 0, 1) ** 1.4 * np.clip(1 - al / 3.9, 0, 1) ** 1.5 * ss(-.5, .5, al) * drift * hz * (1 - e); sc = -.10 * hz * np.exp(-((np.hypot(X + WIND[0] * .5, Y + WIND[1] * .5) - 1.1) / .35) ** 2) * (al < .4)
            I = ((np.arange(-q, q + 1) + int(cy)) % N)[:, None], ((np.arange(-q, q + 1) + int(cx)) % N)[None]; z[I] = z[I] + sc + tail; dr[I] = np.maximum(dr[I], tail / (hz + 1e-6))
        q = int(R / px * 1.25) + 2; ys, xs = np.mgrid[-q:q + 1, -q:q + 1].astype(float); xs -= cx % 1; ys -= cy % 1; u, v = (xs * ca + ys * sa) * px / R, (-xs * sa + ys * ca) * px / R / asp
        wob = 1 + .10 * np.sin(np.arctan2(v, u) * 2 + r.random() * 6.3) + .07 * np.sin(np.arctan2(v, u) * 3 + r.random() * 6.3); d = np.hypot(u, v) * wob; h = np.sqrt(np.clip(1 - d ** 2.6, 0, 1)); h[d >= 1] = -1
        for _ in range(r.integers(2, 6) + cut):                               # broken faces
            b = r.random() * 6.283; t = r.uniform(.5, 2.4); h = np.minimum(h, (r.uniform(.45, .95) - (u * np.cos(b) + v * np.sin(b))) * t)
        h = np.minimum(h, r.uniform(.55, 1.) + u * r.uniform(-.35, .35) + v * r.uniform(-.35, .35)); hh = ground + (h - e) * hz
        I = (ys + cy % 1 + int(cy)).round().astype(int) % N, (xs + cx % 1 + int(cx)).round().astype(int) % N; o = (hh > z[I]) & (d < 1); J = (I[0][o], I[1][o]); z[J] = hh[o]; idc[J] = r.random(); cov[J] = 1; top[J] = np.clip((h[o] - e) / (1 - e + 1e-6), 0, 1)
    return z, idc, cov, top
def stone_colour(i, top, dusty=.45, seed=3):                             # grey basalt, dark basalt, rusty, a few pale ones; dust stays on the tops
    c = np.where((i < .40)[..., None], col(.108, .080, .063), np.where((i < .72)[..., None], col(.160, .112, .083), np.where((i < .92)[..., None], col(.195, .112, .070), col(.29, .200, .137)))); f = (i * 17.31) % 1; c = c * (.72 + .6 * f)[..., None] * (1 + .10 * band(330, .6, seed))[..., None]
    return mix(c, col(.30, .175, .100), (dusty * ss(.25, .95, top) * (.35 + .9 * ((i * 5.7) % 1)))[..., None].clip(0, .85))

layers = []
def add(name, m, z, c, soft=.5, idx=0):
    """height in metres on an m-metre tile, linear colour -> packed maps"""
    z = G(z, soft); s = m / N; gx, gy = (np.roll(z, -1, 1) - np.roll(z, 1, 1)) / (2 * s), (np.roll(z, -1, 0) - np.roll(z, 1, 0)) / (2 * s); hor = np.full((N, N), 0.); L = 1.; reach = (z.max() - z.min()) / .10 / s
    while L < min(reach, N * .3): hor = np.maximum(hor, (np.roll(z, (-int(round(SUN[1] * L)), -int(round(SUN[0] * L))), (0, 1)) - z) / (L * s)); L = max(L * 1.13, L + 1)
    ao = np.ones((N, N))
    for k in (3, 9, 26): ao *= 1 / (1 + np.clip((G(z, k) - z) / (k * s) * 1.5, 0, 3))
    q = lambda a: a.reshape(M, N // M, M, N // M).mean((1, 3)); gx, gy, hor, ao, h = q(gx), q(gy), q(np.clip(hor, 0, HMAX)), q(ao), q(z); l = np.sqrt(gx * gx + gy * gy + 1); c = np.stack([q(c[..., k]) for k in range(3)], -1); c = np.clip(c, 0, 1); srgb = np.where(c < .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055)
    layers.append(dict(i=idx, name=name, m=m, c=srgb, d=np.dstack([.5 + .5 * gx / l, .5 + .5 * gy / l, hor / HMAX]), e=np.dstack([n01(h, .3), ao, 0 * ao]), z=h, lin=c, g=(gx, gy), hor=hor, ao=ao)); print(name, m, 'range mm', round((h.max() - h.min()) * 1000, 1), 'mean', c.mean((0, 1)).round(3), 'slope', round(float(np.hypot(gx, gy).mean()), 3), 'shade', round(float((hor > .304).mean()), 3), flush=True)

SOIL, DUST, DARK = col(.232, .128, .073), col(.345, .200, .114), col(.080, .060, .048)
grain = lambda seed: band(600, .9, seed)
def specks(c, seed, share=.03, dark=.6):                                 # single dark and pale grains
    r = np.random.default_rng(seed).random((N // 2, N // 2)).repeat(2, 0).repeat(2, 1); c = np.where((r < share)[..., None], mix(c, DARK, dark), c); return np.where((r > 1 - share * .4)[..., None], mix(c, col(.42, .29, .19), .5), c)
def near(n, seed, k, dx=0., dy=0., sq=1.):
    """the k nearest of n points scattered over the tile: index, offset to each, in pixels"""
    r = np.random.default_rng(seed); g = int(np.sqrt(n)); n = g * g; P = (np.stack(np.meshgrid(np.arange(g), np.arange(g)), -1).reshape(-1, 2) + r.uniform(.04, .96, (n, 2))) * N / g; T = np.concatenate([P + (a * N, b * N) for a in (-1, 0, 1) for b in (-1, 0, 1)]); I = np.tile(np.arange(n), 9)
    ok = ((T > -.3 * N) & (T < 1.3 * N)).all(1); T, I = T[ok], I[ok]; q = np.stack([(xx + dx).ravel(), (yy + dy).ravel() * sq], 1); d, i = cKDTree(T * (1, sq)).query(q, k=k, workers=-1); i = i.reshape(N, N, k); return I[i], (xx + dx)[..., None] - T[i][..., 0], (yy + dy)[..., None] - T[i][..., 1], d.reshape(N, N, k), n
def facets(n, seed, tilt, sq=1., k=5, conv=1.):
    """broken stone: flat faces that meet in sharp ridges. Height in pixels; tilt is the slope of the faces"""
    w = fract(6, 1.8, seed + 50, 300) * N / np.sqrt(n) * .05; i, dx, dy, d, n = near(n, seed, k, w, -w, sq); r = np.random.default_rng(seed + 1); s = N / np.sqrt(n); a, gx, gy = r.normal(0, tilt * s * .30, n), r.normal(0, tilt, n), r.normal(0, tilt, n); h = a[i] + gx[i] * dx + gy[i] * dy; return (h - .35 * tilt * d * conv).max(-1)
def chips(n, seed, depth, share, sq=1.):
    """scales knocked off a face: each a shallow flat bowl with one sharp edge"""
    i, dx, dy, d, n = near(n, seed, 2, *(fract(5, 1.6, seed + 51 + q, 400) * N / np.sqrt(n) * .07 for q in (0, 1)), sq); r = np.random.default_rng(seed + 2); s = N / np.sqrt(n); a = r.random(n) * 6.283; on = (r.random(n) < share)[i[..., 0]]; u = (np.cos(a)[i[..., 0]] * dx[..., 0] + np.sin(a)[i[..., 0]] * dy[..., 0]) / s
    return -depth * on * np.clip(.55 + u * 1.1, 0, 1.2) * np.clip((d[..., 1] - d[..., 0]) / s * 9, 0, 1), on * r.random(n)[i[..., 0]]
def crumbs(z, m, count, rmin, rmax, power, seed, dens=None, embed=(.2, .75), rough=.5):
    """loose crumbs of the same soil: small, angular, lying on and in the ground, many small and few big"""
    r = np.random.default_rng(seed); px = m / N; rad = np.sort(np.clip(rmin * (1 - r.random(count)) ** (-1 / power), rmin, rmax)); z = z.copy(); cov = np.zeros((N, N)); base = G(z, 3)
    for R in rad:
        cx, cy = r.random(2) * N
        if dens is not None and r.random() > dens[int(cy), int(cx)]: continue
        q = int(R / px * 1.2) + 2; Y, X = np.mgrid[-q:q + 1, -q:q + 1] * px / R; a = r.random() * 6.283; u, v = X * np.cos(a) + Y * np.sin(a), (Y * np.cos(a) - X * np.sin(a)) / r.uniform(.6, 1.); h = np.sqrt(np.clip(1 - u * u - v * v, 0, 1)); ins = u * u + v * v < 1
        for _ in range(3): b = r.random() * 6.283; h = np.minimum(h, (r.uniform(.5, 1.) - (u * np.cos(b) + v * np.sin(b))) * r.uniform(.8, 2.4))
        I = ((np.arange(-q, q + 1) + int(cy)) % N)[:, None], ((np.arange(-q, q + 1) + int(cx)) % N)[None]; hh = base[int(cy), int(cx)] + (h - r.uniform(*embed)) * R * r.uniform(.6, 1.); o = ins & (hh > z[I]); t = z[I]; t[o] = hh[o]; z[I] = t; t = cov[I]; t[o] = r.random() * .8 + .2; cov[I] = t
    return z, cov

def soil():                                                             # 0: firm soil: a thin crumbly skin of dust, thousands of crumbs, a few pebbles half sunk with their drift
    m = 1.4; und = fract(3, 1.9, 1, 60); z = und * .0030 + fract(20, 1.25, 2, 700) * .00042; hole = ss(.9, 2.2, fract(12, 1.3, 3, 200)); z -= hole * .0014
    dens = ss(-1.1, 1.3, fract(4, 1.4, 5, 60)); z, cr = crumbs(z, m, 30000, .0010, .0085, 1.9, 4, .12 + .88 * dens); z, i, cov, top = stones(z, m, 620, .0030, .020, 1.7, 6, (.30, .78), drift=.8); t = ss(-1.2, 1.4, und + .5 * band(9, .7, 7))
    c = mix(SOIL, DUST, (t * .60)[..., None]) * (1 + .035 * fract(60, .8, 8, 900) + .030 * grain(9))[..., None]; c = c * (1 - .16 * hole)[..., None]; c = c * (1 + (cr > 0) * (cr - .62) * .34)[..., None]; c = specks(c, 10, .016, .5); return m, z, mix(c, stone_colour(i, top, .60), G(cov, .6)[..., None])
def cells(n, seed, wa, aniso=1.):
    i, dx, dy, d, n = near(n, seed, 2, *wa, aniso); return i[..., 0], d[..., 1] - d[..., 0], np.random.default_rng(seed + 7), n
def crust():                                                            # 1: broken duricrust: thin plates with sharp rims, some tipped, some gone to crumbs, dust between
    m = 1.6; w = (fract(5, 1.7, 21, 260) * 11, fract(5, 1.7, 22, 260) * 11); idc, gap, r, n = cells(230, 25, w); lev = r.random(n)[idc]; i, dx, dy, d, _ = near(230, 25, 1, *w); tx, ty = r.normal(0, .030, (2, n)); tip = (tx[idc] * dx[..., 0] + ty[idc] * dy[..., 0]) * m / N
    whole = ss(-.15, .15, fract(3, 1.6, 26, 60) * .7 + (lev - .5) * 1.5); edge = np.clip((gap - 2.5 - 4 * (lev > .6)) / 5, 0, 1); hum = fract(3, 1.9, 28, 60); z0 = hum * .0040 + fract(20, 1.25, 32, 700) * .00035; pl = (.0030 + .0085 * lev) * edge + tip * edge + facets(5000, 33, .10) * m / N * .5 * edge; z = z0 + np.maximum(pl, 0) * whole
    z, cr = crumbs(z, m, 26000, .0012, .013, 1.75, 29, np.clip(1.15 - whole * 1.0, 0, 1), rough=.6); z, i, cov, top = stones(z, m, 1500, .0030, .024, 1.6, 34, (.25, .72), drift=.75, dens=ss(-1.2, 1.2, fract(3, 1.4, 35, 30)))
    c = mix(SOIL * .95, DUST * .97, (whole * edge * (.22 + .5 * lev) + .22 * (1 - edge) * whole)[..., None].clip(0, 1)) * (1 + .035 * fract(60, .8, 36, 900) + .03 * grain(37))[..., None]; c = c * (1 + (cr > 0) * (cr - .62) * .36)[..., None]; c = c * (1 - .25 * whole * (1 - edge) * (lev > .5))[..., None]; c = specks(c, 39, .02, .5); return m, z, mix(c, stone_colour(i, top, .55), G(cov, .6)[..., None])
def lag():                                                              # 3: wind-swept gravel, stones side by side on dark coarse sand
    m = 1.; und = fract(3, 1.7, 41, 50); dn = ss(-1.0, .9, fract(3, 1.3, 42, 40)); z = und * .0022 + fract(40, .9, 43, 900) * .0003; z, cr = crumbs(z, m, 26000, .0008, .0035, 2.4, 44); z, i, cov, top = stones(z, m, 9000, .0024, .017, 1.6, 45, (.2, .65), drift=.45, dens=.18 + .82 * dn)
    c = mix(DARK * 1.45, SOIL * .85, (ss(-1., 1.4, und + .6 * band(10, .7, 46)) * .75)[..., None]) * (1 + .10 * grain(47) + .05 * fract(60, .8, 48, 900))[..., None]; c = c * (1 + (cr > 0) * (cr - .6) * .5)[..., None]; c = specks(c, 49, .05, .6); return m, z, mix(c, stone_colour(i, top, .32), G(cov, .6)[..., None])
def stony():                                                            # 4: cobbles with a wedge of sand behind each
    m = 2.; und = fract(3, 1.75, 51, 60); z = und * .0046 + fract(25, 1.2, 52, 800) * .0005; z, cr = crumbs(z, m, 26000, .0014, .010, 1.9, 53); z, i, cov, top = stones(z, m, 3600, .0055, .042, 1.5, 54, (.18, .66), .62, .85, dens=ss(-1.1, 1.2, fract(3, 1.3, 55, 24))); z = z + cov * facets(16000, 59, .35) * m / N * .6
    c = mix(SOIL, DUST, (ss(-1.2, 1.5, und + .5 * band(18, .8, 56)) * .55)[..., None]) * (1 + .04 * fract(60, .8, 57, 900))[..., None]; c = c * (1 + (cr > 0) * (cr - .62) * .34)[..., None]; c = specks(c, 58, .03, .5); return m, z, mix(c, stone_colour(i, top, .5), G(cov, .6)[..., None])
def ripples(m, lam, ang, tw, h, seed, bw=.16):                           # 6, 7: wind ripples; the phase of a narrow band of waves has true forks and ends
    k0 = m / lam; d = np.angle(np.exp(1j * (ANG - ang))); q = np.fft.ifft2(np.fft.fft2(np.random.default_rng(seed).standard_normal((N, N))) * np.exp(-(np.log(K / k0) / bw) ** 2 - (d / tw) ** 2)); am = np.abs(q); am = am / am.mean(); p = (np.angle(q) / (2 * np.pi)) % 1; c0 = .72
    f = np.where(p < c0, (p / c0) ** 1.35, 1 - ss(0, 1, (p - c0) / (1 - c0))); a = ss(.04, .50, am) * (.42 + .58 * ss(-1.1, .9, fract(3, 1.5, seed + 9, 14))); z = G(f * a * h, 1.8) + fract(3, 1.8, seed + 1, 30) * h * .22; lo = 1 - f * a; z, cr = crumbs(z, m, 22000, .0015, .0042, 3., seed + 2, .15 + .85 * ss(.45, 1., lo), (.35, .8))
    c = mix(col(.250, .142, .082), col(.092, .066, .051), (ss(.40, .95, lo) * .92 * ss(.2, .8, am))[..., None]); c = c * (1 + .05 * grain(seed + 4) + .04 * fract(60, .8, seed + 5, 900))[..., None]; c = c * (1 + (cr > 0) * (cr - .75) * .5)[..., None]; return m, z, specks(c, seed + 6, .04, .6)
def courses(m, seed, thin, thick, wide, bend):
    """a wall in beds, each broken along its own joints: bed number, place in the bed 0..1, block number, distance to the nearest edge (m), place in the block, random generator"""
    r = np.random.default_rng(seed); px = m / N; e = [0.]
    while e[-1] < m: e.append(e[-1] + thin * (thick / thin) ** (r.random() ** 1.6))
    e = np.array(e) * m / e[-1]; y = ((yy + bend) * px) % m; k = np.clip(np.searchsorted(e, y, 'right') - 1, 0, len(e) - 2); th = np.diff(e); v = (y - e[k]) / th[k]; B = len(th); bid = np.zeros((N, N), int); de = np.full((N, N), 9.); u = np.zeros((N, N)); wd = np.zeros((N, N)); c = 0; sk = r.normal(0, .16, B)
    for b in range(B):
        o = k == b; w = th[b] * wide; j = [0.]
        while j[-1] < m: j.append(j[-1] + w * np.exp(r.normal(0, .55)))
        j = np.array(j) * m / j[-1]; x = (xx[o] * px + sk[b] * (v[o] - .5) * th[b] + r.random() * m + .012 * band(25, .8, seed + 3 + b % 4)[o]) % m; q = np.clip(np.searchsorted(j, x, 'right') - 1, 0, len(j) - 2); bid[o] = c + q; wd[o] = np.diff(j)[q]; u[o] = (x - j[q]) / np.diff(j)[q]; de[o] = np.minimum(x - j[q], j[q + 1] - x); c += len(j) - 1
    return k, v, bid, de, u, th, wd, r, c, B
def rock():                                                             # 2: bedded sandstone, down = down the wall: beds of uneven hardness cut into blocks along joints, corners broken off, ledges with dust
    m = 4.; bend = fract(2, 2.2, 61, 12) * 7 + fract(14, 1.5, 62, 300) * 1.6; k, v, bid, de, u, th, wd, r, C, B = courses(m, 63, .035, .42, 1.7, bend); hard = (r.random(B) < .74); hd = hard[k]; T = th[k]; rec = np.where(hard, r.uniform(0, .022, B), r.uniform(.016, .034, B)); out = r.normal(0, .010, C) - .030 * (r.random(C) < .13); tx, ty = r.normal(0, .035, (2, C)); f1, f2, f3 = facets(700, 64, .22, 1.5) * m / N, facets(6000, 65, .30, 1.4) * m / N, facets(52000, 66, .34, 1.3) * m / N
    face = -rec[k] + out[bid] + tx[bid] * (u - .5) * wd + ty[bid] * (v - .5) * T; rough = ss(-.2, .7, fract(3, 1.3, 67, 40) + (r.random(C)[bid] - .5) * 1.6); bev = np.minimum(np.minimum(v, 1 - v) * T, de) + f2 * .5 + f1 * .25; edge = np.clip(bev / (.010 + .016 * r.random(C)[bid]), 0, 1); z = face + f1 * .40 + f2 * (.14 + .34 * rough) + f3 * (.12 + .34 * rough) - (1 - edge) * (.014 + .022 * r.random(C)[bid])
    lam = warp(band(170, .45, 68, (.06, 1.)), 0, bend); soft = -rec[k] + lam * .0030 + f2 * .30 + f3 * .30 - .008 * v; z = np.where(hd, z + lam * .0009, soft); ch, cs = chips(700, 69, .012, .20, 1.3); z = z + ch * hd; z = z + fract(120, .9, 72, 900) * .00055
    fresh = np.maximum(ss(.55, .6, cs), (out[bid] < -.03) * .9) * hd; varn = ss(-.9, 1.0, fract(3, 1.2, 76, 200) + (r.random(C)[bid] - .5) * 2.) * hd * (1 - fresh); tone = r.normal(1, .13, C)[bid] * r.normal(1, .10, B)[k]
    c = mix(col(.215, .142, .098), col(.118, .083, .064), (varn * .8)[..., None]); c = mix(c, col(.315, .205, .134), (fresh * .75)[..., None]); c = np.where(hd[..., None], c, col(.275, .178, .115) * (1 + .13 * lam)[..., None]); c = c * tone[..., None] * (1 + .05 * fract(50, .7, 77, 900) + .05 * grain(78))[..., None]; c = c * (1 - .45 * (1 - edge) * hd)[..., None]
    led = ss(.20, .9, (np.roll(z, -3, 0) - np.roll(z, 3, 0)) / (6 * m / N)); du = np.maximum(G(led, 1.6), ss(.35, 1.2, (G(z, 12) - z) / .012) * .5); return m, z, mix(c, DUST * .95, (du * .72).clip(0, .9)[..., None])
def slabs():                                                            # 5: flat bedrock in plates that stand up out of the sand: broken rims, steps where a sheet has come off, stones and sand in the joints
    m = 6.; w = (fract(4, 1.7, 81, 200) * 26, fract(4, 1.7, 84, 200) * 26); idc, gap, r, n = cells(64, 87, w); i, dx, dy, d, _ = near(64, 87, 1, *w); lev = r.random(n)[idc]; tx, ty = r.normal(0, .020, (2, n)); tip = (tx[idc] * dx[..., 0] + ty[idc] * dy[..., 0]) * m / N; id2, gap2, r2, n2 = cells(420, 88, (w[0] * .8, w[1] * .8)); lv2 = r2.random(n2)[id2]
    f1, f2 = facets(3000, 89, .10) * m / N, facets(42000, 90, .20) * m / N; wide = np.where(r.random(n)[idc] < .5, 14, 5); rim = np.clip((gap - wide + 40 * f1 / .03 * .2) / 5, 0, 1); hair = np.clip((gap2 - 1.6) / 3, 0, 1); sheet = np.floor(lv2 * 3) * .011 * (lev > .3); z = .016 + .050 * lev + tip + sheet + f1 * .6 + f2 * .55 + fract(60, 1., 91, 900) * .0005; z = z * rim - .009 * (1 - hair) * rim
    sand = .026 + .017 * fract(3, 1.8, 92, 26) + fract(20, 1.3, 93, 800) * .0007; sand = sand + .020 * np.exp(-((gap - wide) / 16).clip(-1, 9) ** 2) * ss(-.3, .8, fract(4, 1.5, 98, 20)); du = ss(-.003, .002, sand - z); z = np.maximum(z, sand); z, cr = crumbs(z, m, 9000, .004, .020, 1.9, 99, np.clip(du + .15, 0, 1)); z, i, cov, top = stones(z, m, 700, .012, .085, 1.8, 94, (.2, .6), drift=.8)
    c = col(.222, .144, .096) * (r.normal(1, .13, n)[idc] * r2.normal(1, .08, n2)[id2])[..., None] * (1 + .05 * fract(30, .8, 95, 900))[..., None]; c = c * (1 - .35 * (1 - hair) * rim)[..., None]; c = mix(c, mix(SOIL, DUST, .45) * (1 + .035 * fract(60, .8, 96, 900))[..., None], (du * .96)[..., None]); skin = ss(-.2, 1.2, fract(4, 1.4, 97, 100)); c = mix(c, DUST, (skin * .50 * rim * (1 - du))[..., None]); c = c * (1 + (cr > 0) * (cr - .62) * .3)[..., None]; return m, z, mix(c, stone_colour(i, top), G(cov, .6)[..., None])
def basalt():                                                           # 8: the skin of loose stones: broken faces, scales, pits, no grain direction
    m = 2.; f1, f2, f3 = facets(120, 105, .16) * m / N, facets(1600, 106, .24) * m / N, facets(20000, 107, .30) * m / N; rough = ss(-.6, .8, fract(3, 1.3, 108, 30)); ch, cs = chips(150, 109, .012, .3); i, dx, dy, d, n = near(9000, 110, 1); r = np.random.default_rng(111); pr = (r.random(n) ** 3 * 9 + 1.5) * (r.random(n) < .45); pit = np.clip(1 - (d[..., 0] / np.maximum(pr[i[..., 0]], .1)) ** 2, 0, 1) * (pr[i[..., 0]] > 0) * ss(-.2, .7, fract(3, 1.4, 112, 16))
    z = f1 * .55 + f2 * (.10 + .30 * rough) + f3 * (.09 + .28 * rough) + ch * .5 - pit * pr[i[..., 0]] * m / N * .8 + fract(100, .9, 113, 900) * .00035; c = mix(col(.150, .116, .092), col(.096, .076, .063), ss(-1.1, 1.1, fract(3, 1.25, 114, 300))[..., None]); c = mix(c, col(.190, .112, .070), (ss(.5, 1.6, fract(4, 1.5, 115, 60)) * .55)[..., None]); c = mix(c, col(.205, .150, .112), (ss(.6, .7, cs) * .6)[..., None]); hol = ss(.2, 1.1, (G(z, 10) - z) / .004)
    c = mix(c, DUST * .8, (hol * .35)[..., None]); c = c * (1 - .45 * pit)[..., None]; return m, z, c * (1 + .06 * fract(50, .7, 116, 900) + .05 * grain(117))[..., None]
def scree():                                                            # 9: broken rock lying on broken rock, from fist to armchair, fines washed down between
    m = 5.; z = fract(3, 1.8, 121, 40) * .022; z, cr = crumbs(z, m, 14000, .006, .030, 1.8, 122); z, i, cov, top = stones(z, m, 6400, .018, .30, 1.35, 123, (.05, .5), .75, cut=6); f2, f3 = facets(9000, 124, .30) * m / N, facets(60000, 125, .30) * m / N; z = z + cov * (f2 * .7 + f3 * .45); r = (i * 13.7) % 1; q = (i * 91.3) % 1
    c = np.where((q < .34)[..., None], col(.165, .102, .066), np.where((q < .62)[..., None], col(.215, .130, .080), np.where((q < .84)[..., None], col(.122, .090, .070), col(.285, .188, .122)))) * (.78 + .45 * r)[..., None] * (1 + .06 * fract(50, .7, 126, 900))[..., None]; c = mix(c, DUST * .95, (ss(.35, 1., top) * .30 * (.3 + .7 * r))[..., None]); g = SOIL * (1 + (cr > 0) * (cr - .62) * .4)[..., None]; return m, z, mix(g, c, G(cov, .5)[..., None])
ORDER = (soil, crust, rock, lag, stony, slabs, lambda: ripples(3.2, .125, np.arctan2(WIND[1], WIND[0]), .25, .0088, 120, .19), lambda: ripples(4., .23, np.arctan2(WIND[1], WIND[0]) + .5, .33, .015, 140, .24), basalt, scree); ONLY = [int(q) for q in os.environ.get('LAYERS', '').split(',') if q]
for j, f in enumerate(ORDER):
    if not ONLY or j in ONLY: add({'<lambda>': 'ripples'}.get(f.__name__, f.__name__), *f(), idx=j)
u8 = lambda a: np.clip(a * 255 + .5, 0, 255).astype(np.uint8); os.makedirs(OUT, exist_ok=True)
if not ONLY:
    def save(k, a, q): Image.fromarray(u8(a)).save(f'{OUT}/mars_layers_{k}.webp', quality=q, method=6); print(k, round(os.path.getsize(f'{OUT}/mars_layers_{k}.webp') / 1e6, 2), 'MB')
    def bilin(l): t = (np.arange(M) + .5) / 4 - .5; a, b = np.meshgrid(t, t, indexing='ij'); return mc(l, [a % 256, b % 256], order=1, mode='grid-wrap')
    lows, fine, rng = [], [], []
    for l in layers:
        z = l['z']; lo = G(z, 4).reshape(256, 4, 256, 4).mean((1, 3)); a, b = lo.min(), lo.max(); q = np.round((lo - a) / (b - a) * 65535).astype('u2'); d = z - bilin(q / 65535 * (b - a) + a); s = float(np.percentile(np.abs(d), 99.7)); lows.append(q); fine.append(.5 + .5 * np.sign(d) * np.sqrt(np.clip(np.abs(d) / s, 0, 1))); rng.append([float(a), float(b), s, l['m'] / M]) # fine heights as signed roots: small grains keep their steps
    raw = np.concatenate(lows).ravel(); by = np.diff(raw.astype(np.int64), prepend=0).astype('u2'); J = json.dumps(rng).encode(); open(f'{OUT}/mars_layers_l.bin', 'wb').write(gzip.compress(np.array([len(J)], '<u4').tobytes() + J + (by & 255).astype('u1').tobytes() + (by >> 8).astype('u1').tobytes(), 9)); print('l', os.path.getsize(f'{OUT}/mars_layers_l.bin') / 1e6, 'MB')
    save('d', np.vstack(fine), 80); save('c', np.vstack([l['c'] for l in layers]), 80); half = lambda a: a.reshape(512, 2, 512, 2, -1).mean((1, 3))
    save('h', np.vstack([half(l['d'][..., 2])[..., 0] for l in layers]), 74); save('e', np.vstack([half(l['e'])[..., 1] for l in layers]), 78) # one grey picture each: in a colour picture webp keeps only half the sharpness of such data
if PRE:                                                                 # lit by the afternoon sun of the scene, to look at
    el = .295; S = np.array([SUN[0] * np.cos(el), np.sin(el), SUN[1] * np.cos(el)]); os.makedirs(PRE, exist_ok=True)
    for l in layers: i = l['i']; gx, gy = l['g']; L = np.sqrt(gx * gx + gy * gy + 1); d = np.clip((-gx * S[0] + S[1] - gy * S[2]) / L, 0, 1) * ss(-.04, .04, np.tan(el) - l['hor']); v = l['lin'] * (d[..., None] * np.array([3.0, 2.75, 2.4]) * 1.6 + l['ao'][..., None] * np.array([.42, .36, .32])); v = v / (1 + v * .35) * 1.5; Image.fromarray(u8(np.clip(v, 0, 1) ** (1 / 2.2))).save(f'{PRE}/l{i}_{l["name"]}.jpg', quality=92)
