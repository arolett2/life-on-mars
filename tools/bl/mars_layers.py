"""Surface layers of the Mars ground and rocks, made from height upwards so that colour, bumps and cast shadows agree.
    uv run --with numpy --with scipy --with pillow python tools/bl/mars_layers.py [out folder] [preview folder]
Writes mars_layers_c.webp (colour, sRGB), mars_layers_x/z/h.webp (slope x, slope z, horizon towards the sun), mars_layers_e.webp (height, open sky), all nine layers stacked, 1024 each (e: 512).
Image axes are world axes: right = +x (east), down = +z (south). The sun of this scene always stands at the same bearing, so every grain can carry the
height of its own horizon in that direction: one texture read gives a true cast shadow that grows as the sun goes down."""
import numpy as np, sys, os
from scipy.ndimage import gaussian_filter as gf, map_coordinates as mc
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

def stones(z, m, count, rmin, rmax, power, seed, embed=(.25, .7), flat=.62, drift=0., dens=None, shapes=None):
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
        for _ in range(r.integers(2, 6)):                               # broken faces
            b = r.random() * 6.283; t = r.uniform(.5, 2.4); h = np.minimum(h, (r.uniform(.45, .95) - (u * np.cos(b) + v * np.sin(b))) * t)
        h = np.minimum(h, r.uniform(.55, 1.) + u * r.uniform(-.35, .35) + v * r.uniform(-.35, .35)); hh = ground + (h - e) * hz
        I = (ys + cy % 1 + int(cy)).round().astype(int) % N, (xs + cx % 1 + int(cx)).round().astype(int) % N; o = (hh > z[I]) & (d < 1); J = (I[0][o], I[1][o]); z[J] = hh[o]; idc[J] = r.random(); cov[J] = 1; top[J] = np.clip((h[o] - e) / (1 - e + 1e-6), 0, 1)
    return z, idc, cov, top
def stone_colour(i, top, dusty=.45, seed=3):                             # grey basalt, dark basalt, rusty, a few pale ones; dust stays on the tops
    c = np.where((i < .40)[..., None], col(.105, .088, .078), np.where((i < .72)[..., None], col(.165, .132, .112), np.where((i < .90)[..., None], col(.205, .118, .076), col(.33, .255, .19)))); f = (i * 17.31) % 1; c = c * (.72 + .6 * f)[..., None] * (1 + .10 * band(330, .6, seed))[..., None]
    return mix(c, col(.30, .175, .100), (dusty * ss(.25, .95, top) * (.35 + .9 * ((i * 5.7) % 1)))[..., None].clip(0, .85))

layers = []
def add(name, m, z, c, soft=.5):
    """height in metres on an m-metre tile, linear colour -> packed maps"""
    z = G(z, soft); s = m / N; gx, gy = (np.roll(z, -1, 1) - np.roll(z, 1, 1)) / (2 * s), (np.roll(z, -1, 0) - np.roll(z, 1, 0)) / (2 * s); hor = np.full((N, N), 0.); L = 1.; reach = (z.max() - z.min()) / .10 / s
    while L < min(reach, N * .3): hor = np.maximum(hor, (np.roll(z, (-int(round(SUN[1] * L)), -int(round(SUN[0] * L))), (0, 1)) - z) / (L * s)); L = max(L * 1.13, L + 1)
    ao = np.ones((N, N))
    for k in (3, 9, 26): ao *= 1 / (1 + np.clip((G(z, k) - z) / (k * s) * 1.5, 0, 3))
    q = lambda a: a.reshape(M, N // M, M, N // M).mean((1, 3)); gx, gy, hor, ao, h = q(gx), q(gy), q(np.clip(hor, 0, HMAX)), q(ao), q(z); l = np.sqrt(gx * gx + gy * gy + 1); c = np.stack([q(c[..., k]) for k in range(3)], -1); c = np.clip(c, 0, 1); srgb = np.where(c < .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055)
    layers.append(dict(name=name, m=m, c=srgb, d=np.dstack([.5 + .5 * gx / l, .5 + .5 * gy / l, hor / HMAX]), e=np.dstack([n01(h, .3), ao, 0 * ao]), z=h, lin=c, g=(gx, gy), hor=hor, ao=ao)); print(name, m, 'range mm', round((h.max() - h.min()) * 1000, 1), 'mean', c.mean((0, 1)).round(3), 'slope', round(float(np.hypot(gx, gy).mean()), 3), 'shade', round(float((hor > .304).mean()), 3), flush=True)

SOIL, DUST, DARK = col(.232, .128, .073), col(.345, .200, .114), col(.074, .058, .049)
grain = lambda seed: band(600, .9, seed)
def specks(c, seed, share=.03, dark=.6):                                 # single dark and pale grains
    r = np.random.default_rng(seed).random((N // 2, N // 2)).repeat(2, 0).repeat(2, 1); c = np.where((r < share)[..., None], mix(c, DARK, dark), c); return np.where((r > 1 - share * .4)[..., None], mix(c, col(.45, .33, .24), .5), c)

def soil():                                                             # 0: fine firm soil under a skin of dust, faint wrinkles, small pits
    m = 1.5; und = fract(3, 1.7, 1, 120); wr = band(34, .5, 2, (1., .55)); z = und * .0030 + wr * .0004 + band(150, .6, 3) * .00016 + grain(4) * .00011; r = np.random.default_rng(5)
    pit = np.zeros((N, N)); 
    for _ in range(260): k = r.uniform(3, 15); cx, cy = r.integers(0, N, 2); q = int(k * 2.2); Y, X = np.mgrid[-q:q + 1, -q:q + 1]; I = ((np.arange(-q, q + 1) + cy) % N)[:, None], ((np.arange(-q, q + 1) + cx) % N)[None]; d = np.hypot(X, Y) / k; pit[I] += (-np.exp(-d ** 3) + .35 * np.exp(-((d - 1.25) / .3) ** 2)) * k * m / N * .16
    z, i, cov, top = stones(z + pit, m, 1500, .0022, .020, 1.9, 6, (.15, .65), drift=.5); t = ss(-1.2, 1.4, und + .5 * band(9, .7, 7)); c = mix(SOIL, DUST, (t * .62)[..., None]) * (1 + .045 * band(260, .7, 8) + .05 * grain(9))[..., None]; c = specks(c, 10, .02, .5); return m, z, mix(c, stone_colour(i, top), G(cov, .6)[..., None])
def cells(n, seed, wa, aniso=1.):
    r = np.random.default_rng(seed); P = r.random((n, 2)) * N; wx, wy = xx + wa[0], yy + wa[1]; d1 = np.full((N, N), 1e9); d2 = d1.copy(); idc = np.zeros((N, N), int)
    for k, (a, b) in enumerate(P): dx = np.abs(wx - a) % N; dx = np.minimum(dx, N - dx); dy = np.abs(wy - b) % N; dy = np.minimum(dy, N - dy); d = np.hypot(dx, dy * aniso); q = d < d1; d2 = np.where(q, d1, np.minimum(d2, d)); idc = np.where(q, k, idc); d1 = np.where(q, d, d1)
    return idc, d2 - d1, r
def crust():                                                            # 1: broken duricrust: thin plates, some lifted and crumbled, dust in the joints, stones half buried
    m = 1.6; w = (band(6, .7, 21) * 26 + band(30, .7, 22) * 7, band(6, .7, 23) * 26 + band(30, .7, 24) * 7); idc, gap, r = cells(210, 25, w); lev = r.random(210)[idc]; tx, ty = r.normal(0, 1, 210)[idc], r.normal(0, 1, 210)[idc]; whole = ss(-.5, .7, fract(3, 1.6, 26, 40) + (lev - .5) * 1.2)
    edge = ss(1.5, 9 + 5 * band(40, .6, 27).clip(-1, 1), gap); hum = fract(3, 1.8, 28, 60); pl = (.0035 + .0075 * lev) * edge + (tx * (G(xx * 0 + band(4, .6, 29), 1)) + 0) * .0008; clod = np.clip(band(75, .55, 30) - .35, 0, 3) * .0030 * (1 - whole) + np.clip(band(30, .5, 31) - .5, 0, 3) * .0042 * (1 - whole)
    z = hum * .0042 + pl * whole + clod + band(200, 1.2, 32) * .0002 + grain(33) * .00015; z, i, cov, top = stones(z, m, 3800, .0028, .020, 1.7, 34, (.12, .62), drift=.6, dens=ss(-1.2, 1.2, fract(3, 1.4, 35, 30)))
    c = mix(SOIL * .97, DUST * .98, (whole * edge * (.25 + .5 * lev) + .30 * (1 - edge) * whole)[..., None].clip(0, 1)) * (1 + .05 * band(120, .8, 36) + .05 * grain(37))[..., None]; c = mix(c, c * .86, ((1 - whole) * ss(-.3, 1., band(20, .7, 38)))[..., None] * .8); c = specks(c, 39, .028, .55); return m, z, mix(c, stone_colour(i, top), G(cov, .6)[..., None])
def lag():                                                              # 3: wind-swept gravel, stones side by side on dark coarse sand
    m = 1.; und = fract(3, 1.7, 41, 50); dn = ss(-1.0, .9, fract(3, 1.3, 42, 40)); z = und * .0022 + band(300, 1., 43) * .0003 + grain(44) * .0003; z, i, cov, top = stones(z, m, 17000, .0016, .015, 1.7, 45, (.2, .65), drift=.35, dens=.25 + .75 * dn)
    c = mix(DARK * 1.45, SOIL * .85, (ss(-1., 1.4, und + .6 * band(10, .7, 46)) * .75)[..., None]) * (1 + .12 * grain(47) + .06 * band(200, .7, 48))[..., None]; c = specks(c, 49, .06, .6); return m, z, mix(c, stone_colour(i, top, .32), G(cov, .6)[..., None])
def stony():                                                            # 4: cobbles with a wedge of sand behind each
    m = 2.; und = fract(3, 1.75, 51, 60); z = und * .0046 + band(70, 1., 52) * .0005 + band(260, 1., 53) * .0003; z, i, cov, top = stones(z, m, 6500, .0040, .030, 1.6, 54, (.12, .6), .62, .7, dens=ss(-1.1, 1.2, fract(3, 1.3, 55, 24))); z = z + cov * band(230, .8, 59) * .0007
    c = mix(SOIL, DUST, (ss(-1.2, 1.5, und + .5 * band(18, .8, 56)) * .55)[..., None]) * (1 + .06 * band(150, .8, 57))[..., None]; c = specks(c, 58, .05, .5); return m, z, mix(c, stone_colour(i, top, .5), G(cov, .6)[..., None])
def ripples(m, lam, ang, tw, h, seed, bw=.16):                           # 6, 7: wind ripples; the phase of a narrow band of waves has true forks and ends
    k0 = m / lam; d = np.angle(np.exp(1j * (ANG - ang))); q = np.fft.ifft2(np.fft.fft2(np.random.default_rng(seed).standard_normal((N, N))) * np.exp(-(np.log(K / k0) / bw) ** 2 - (d / tw) ** 2)); am = np.abs(q); am = am / am.mean(); p = (np.angle(q) / (2 * np.pi)) % 1; c0 = .72
    f = np.where(p < c0, (p / c0) ** 1.35, 1 - ss(0, 1, (p - c0) / (1 - c0))); a = ss(.04, .50, am) * (.42 + .58 * ss(-1.1, .9, fract(3, 1.5, seed + 9, 14))); z = G(f * a * h, 2.2) + fract(3, 1.8, seed + 1, 30) * h * .22 + band(330, .6, seed + 2) * .00022 + grain(seed + 3) * .00012
    lo = 1 - f * a; c = mix(col(.250, .142, .082), col(.105, .076, .060), (ss(.45, 1., lo) * .80 * ss(.2, .8, am))[..., None]); c = c * (1 + .06 * grain(seed + 4) + .05 * band(60, .8, seed + 5))[..., None]; return m, z, specks(c, seed + 6, .05, .65)
def rock():                                                             # 2: layered sandstone, down = down the wall: thin beds of uneven hardness, broken along joints, scabs fallen off
    m = 4.; bend = fract(2, 2.1, 61, 14) * 34 + band(16, .7, 62) * 5; y = yy + bend; r = np.random.default_rng(63); B = 46; e = np.sort(r.random(B)) * N; k = np.searchsorted(e, y % N) % B; e2 = np.append(e, e[0] + N); f = ((y % N) - np.where((y % N) < e[0], e[-1] - N, e[k - 1])) / np.maximum(np.where(k == 0, e[0] + N - e[-1], np.diff(np.append(e, e[0] + N))[k - 1]), 4)
    hd = r.random(B)[k]; bed = (hd ** 1.3) * .030; lip = -.012 * np.exp(-(np.minimum(f, 1 - f) * np.where(k >= 0, 1, 1) / .10) ** 2); lam = warp(band(150, .5, 64, (.10, 1.)), 0, bend) * (.0012 + .0016 * (1 - hd))
    w = (band(9, .8, 65) * 16 + band(40, .7, 66) * 5, band(9, .8, 67) * 16 + band(40, .7, 68) * 5); idc, gap, r2 = cells(120, 69, w, 1.7); joint = -.016 * (1 - ss(0, 7, gap)) * ss(-.2, .6, band(5, .7, 70) + (hd - .4)); lev = r2.random(120)[idc]; scab = np.floor((lev + .16 * band(12, .8, 71)) * 4) / 4 * .034
    rough = fract(8, 1.35, 72, 700) * .0062; pits = -np.clip(band(95, .5, 73) - 1.1, 0, 2) * .0055 * ss(.2, 1., fract(3, 1.4, 74, 20)); z = G(bed, 1.5) + lip + lam + joint + scab + rough + pits
    fresh = ss(.70, .82, lev + .06 * band(20, .8, 75)); v = ss(-1., 1.3, fract(3, 1.2, 76, 200) + (hd - .5) * 1.5); c = mix(col(.205, .142, .102), col(.115, .085, .070), (v * .75)[..., None]); c = mix(c, col(.33, .222, .150), (fresh * .72)[..., None]); c = c * (.86 + .28 * hd)[..., None] * (1 + .09 * band(240, .8, 77) + .08 * warp(band(120, .6, 78, (.08, 1.)), 0, bend))[..., None]
    du = ss(.1, 1.1, (G(z, 14) - z) / .012 + .3 * band(30, .7, 79)); return m, z, mix(c, DUST * .92, (du * .62)[..., None])
def slabs():                                                            # 5: flat bedrock in plates, sand in the joints
    m = 6.; w = (band(5, .6, 81) * 34 + band(26, .7, 82) * 9 + band(90, .7, 83) * 2.5, band(5, .6, 84) * 34 + band(26, .7, 85) * 9 + band(90, .7, 86) * 2.5); idc, gap, r = cells(95, 87, w, 1.3); pl = ss(3, 15, gap); lev = r.random(95)[idc]; tx, ty = r.normal(0, 1, (2, 95)); step = np.floor((fract(3, 1.7, 88, 60) * .4 + lev * 2) * 3) / 3
    rough = fract(10, 1.3, 89, 800) * .0045; z = pl * (.018 + .038 * lev + G(step, 1.2) * .012 + rough) + (1 - pl) * (band(60, .7, 90) * .0014 + .004); sand = .026 + .012 * fract(3, 1.8, 91, 30) + band(200, .6, 92) * .0004; du = ss(-.004, .004, sand - z); z = np.maximum(z, sand); z, i, cov, top = stones(z, m, 1500, .008, .06, 2., 93, (.2, .6), drift=.6)
    c = col(.225, .152, .106) * (.68 + .55 * r.random(95)[idc])[..., None] * (1 + .10 * band(40, .9, 94) + .07 * band(330, .7, 95))[..., None]; c = mix(c, mix(SOIL, DUST, .45) * (1 + .04 * grain(96))[..., None], (du * .93)[..., None]); skin = ss(.1, 1.3, fract(4, 1.4, 97, 100)); c = mix(c, DUST, (skin * .45 * pl)[..., None]); return m, z, mix(c, stone_colour(i, top), G(cov, .6)[..., None])
def basalt():                                                           # 8: the skin of loose stones: broken, pitted, no grain direction
    m = 2.; w = (band(7, .8, 101) * 20 + band(40, .8, 102) * 6, band(7, .8, 103) * 20 + band(40, .8, 104) * 6); idc, gap, r = cells(70, 105, w); lev = r.random(70)[idc]; a, b = r.normal(0, 1, 70)[idc], r.normal(0, 1, 70)[idc]; face = np.floor((lev + .20 * fract(4, 1.7, 106, 40)) * 5) / 5 * .020
    z = G(face, 2) + fract(5, 1.45, 107, 800) * .0062 - .006 * (1 - ss(0, 5, gap)) - np.clip(band(130, .45, 108) - 1.2, 0, 2) * .0045 * ss(-.2, .8, fract(3, 1.4, 109, 16)); c = mix(col(.150, .124, .108), col(.092, .078, .070), ss(-1.1, 1.1, fract(3, 1.25, 110, 300))[..., None]); c = mix(c, col(.185, .108, .072), (ss(.5, 1.6, fract(4, 1.5, 111, 60)) * .55)[..., None]); return m, z, c * (1 + .11 * band(300, .8, 112))[..., None]
for f in (soil, crust, rock, lag, stony, slabs, lambda: ripples(3.2, .125, np.arctan2(WIND[1], WIND[0]), .25, .0088, 120, .19), lambda: ripples(4., .23, np.arctan2(WIND[1], WIND[0]) + .5, .33, .015, 140, .24), basalt): add({'<lambda>': 'ripples'}.get(f.__name__, f.__name__), *f())
u8 = lambda a: np.clip(a * 255 + .5, 0, 255).astype(np.uint8); os.makedirs(OUT, exist_ok=True)
def save(k, a, q): Image.fromarray(u8(a)).save(f'{OUT}/mars_layers_{k}.webp', quality=q, method=5); print(k, round(os.path.getsize(f'{OUT}/mars_layers_{k}.webp') / 1e6, 2), 'MB')
save('c', np.vstack([l['c'] for l in layers]), 90); half = lambda a: a.reshape(512, 2, 512, 2, -1).mean((1, 3))
for i, k in enumerate(('x', 'z', 'h')): save(k, np.vstack([l['d'][..., i] for l in layers]), 84 if k != 'h' else 80) # one grey picture each: in a colour picture webp keeps only half the sharpness of such data
save('e', np.vstack([half(l['e']) for l in layers]), 82)
if PRE:                                                                 # lit by the afternoon sun of the scene, to look at
    el = .295; S = np.array([SUN[0] * np.cos(el), np.sin(el), SUN[1] * np.cos(el)]); os.makedirs(PRE, exist_ok=True)
    for i, l in enumerate(layers): gx, gy = l['g']; L = np.sqrt(gx * gx + gy * gy + 1); d = np.clip((-gx * S[0] + S[1] - gy * S[2]) / L, 0, 1) * ss(-.04, .04, np.tan(el) - l['hor']); v = l['lin'] * (d[..., None] * np.array([3.0, 2.75, 2.4]) * 1.6 + l['ao'][..., None] * np.array([.42, .36, .32])); v = v / (1 + v * .35) * 1.5; Image.fromarray(u8(np.clip(v, 0, 1) ** (1 / 2.2))).save(f'{PRE}/l{i}_{l["name"]}.jpg', quality=92)
