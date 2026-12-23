"""Stone made for the interiors only: veined dark-red marble (slab 2.45 m) and fine polished terrazzo (1.2 m tile). python int_tex.py
Colour maps only: polished stone is flat and its gloss is even. interiors.js puts them on materials named slot~own=<file>,tile=<m>[,cw=,ch=]."""
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
SETS = '/root/w/game/assets/sets'
def fbm(n, slope, seed, lo=1, hi=1e9):
    """periodic noise with a power-law spectrum, zero mean and unit deviation"""
    g = np.random.default_rng(seed); f = np.fft.fft2(g.standard_normal((n, n))); k = np.hypot(*np.meshgrid(np.fft.fftfreq(n) * n, np.fft.fftfreq(n) * n)); k[0, 0] = 1
    a = np.real(np.fft.ifft2(f * k ** -slope * (k >= lo) * (k <= hi))); return (a - a.mean()) / a.std()
def warp(a, dx, dy):
    n = len(a); y, x = np.mgrid[0:n, 0:n]; X, Y = x + dx, y + dy; x0, y0 = np.floor(X).astype(int), np.floor(Y).astype(int); fx, fy = X - x0, Y - y0; w = lambda q: q % n
    return (a[w(y0), w(x0)] * (1 - fx) + a[w(y0), w(x0 + 1)] * fx) * (1 - fy) + (a[w(y0 + 1), w(x0)] * (1 - fx) + a[w(y0 + 1), w(x0 + 1)] * fx) * fy
lerp = lambda a, b, t: a + (b - a) * t[..., None]
S = lambda e0, e1, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - e0) / (e1 - e0), 0, 1))
C = lambda h: np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], float)
def bed(n, slope, seed, lo, hi, ang=32, ratio=2.4):
    """noise stretched along a direction, as rock beds are"""
    g = np.random.default_rng(seed); f = np.fft.fft2(g.standard_normal((n, n))); kx, ky = np.meshgrid(np.fft.fftfreq(n) * n, np.fft.fftfreq(n) * n); c, s = np.cos(np.radians(ang)), np.sin(np.radians(ang)); k = np.hypot((kx * c + ky * s) * ratio ** .5, (ky * c - kx * s) / ratio ** .5); k[0, 0] = 1
    a = np.real(np.fft.ifft2(f * k ** -slope * (k >= lo) * (k <= hi))); return (a - a.mean()) / a.std()
def marble(n=1024):
    dx, dy = fbm(n, 1.7, 1, 1, 90) * 20, fbm(n, 1.7, 2, 1, 90) * 20
    body = warp(bed(n, 1.35, 3, 2, 300), dx, dy); fine = bed(n, .8, 4, 24, 400); im = lerp(np.zeros((n, n, 3)) + C('43231f'), C('6a3d35'), S(-1.7, 1.9, body)); im = lerp(im, C('2c191a'), .8 * S(.3, 1.9, warp(bed(n, 1.5, 5, 3, 200), dx, dy))); im = lerp(im, C('7d5a4e'), .45 * S(.9, 2.3, warp(bed(n, 1.3, 6, 5, 200, 40, 4), dx, dy))); im *= (1 + .06 * fine)[..., None]
    def vein(seed, w, lo, hi, gate, slope=2.3, ang=32, ratio=4.6):
        f = warp(bed(n, slope, seed, lo, hi, ang, ratio), dx * 1.2, dy * 1.2); gy, gx = np.gradient(f); q = np.hypot(gx, gy); d = np.abs(f) / np.maximum(q, np.median(q) * .8); m = S(gate, gate + 1.2, fbm(n, 1.4, seed + 50, 2, 30)); ww = w * (.3 + 1.2 * S(-1, 1.6, fbm(n, 1.0, seed + 80, 6, 120))); return np.exp(-(d / ww) ** 2) * m
    # few veins, broad and soft, running one way; many thin contour lines read as scribbles
    for sd, w, lo, hi, g, a, c, an in ((11, 9, 1, 9, -.4, .20, '96776a', 32), (14, 2.2, 1, 12, -.2, .40, '22130f', 26), (12, 1.8, 2, 11, .3, .34, 'a48c80', 34), (17, 2.6, 1, 7, .1, .46, 'b9a698', 30)): im = lerp(im, C(c), a * vein(sd, w, lo, hi, g, ang=an))
    return im
def terrazzo(n=1024, tile=1.2, seed=5):
    """white, grey and a few red-brown chips of 2 to 11 mm in pale cement, ground flat"""
    g = np.random.default_rng(seed); px = n / tile / 1000; bed = fbm(n, 1.4, 21, 3); im = np.zeros((n, n, 3)) + C('b1aba0'); im *= (1 + .025 * bed + .03 * fbm(n, .5, 22, 60))[..., None]; occ = np.zeros((n, n), bool); pal = [('d8d3c8', 30), ('c4bdb0', 22), ('98948d', 16), ('7a746e', 10), ('6b4a42', 7), ('8a6a58', 7), ('4a4745', 5), ('a88f78', 5)]; P = np.array([p[1] for p in pal], float); P /= P.sum(); cols = [C(p[0]) for p in pal]
    for r0, r1, cnt in ((3.2, 5.4, 6500), (1.9, 3.1, 16000), (.8, 1.6, 34000)):
        for _ in range(cnt):
            r = g.uniform(r0, r1) * px; x, y = g.random(2) * n; R = int(np.ceil(r * 1.5)) + 1; ix, iy = np.arange(int(x) - R, int(x) + R + 1), np.arange(int(y) - R, int(y) + R + 1); X, Y = np.meshgrid(ix - x, iy - y); k = g.integers(5, 8); a0 = g.random() * 6.28; ang = a0 + (np.arange(k) + g.uniform(-.3, .3, k)) * 6.283 / k; rad = r * g.uniform(.62, 1.05, k); d = np.max([(X * np.cos(a) + Y * np.sin(a)) - q for a, q in zip(ang, rad)], 0); m = np.clip(.5 - d, 0, 1); I = np.ix_(iy % n, ix % n)
            if (occ[I] & (d < .8)).any(): continue
            c = cols[g.choice(len(cols), p=P)] * g.uniform(.9, 1.08); im[I] = im[I] * (1 - m[..., None]) + c * m[..., None]; occ[I] |= d < .2
    return im
if __name__ == '__main__':
    for f, a, q in (('int_marble', marble(), 86), ('int_terrazzo', terrazzo(), 80)):
        im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)); im.save(f'{SETS}/{f}.webp', quality=q, method=5); im.save(f'/tmp/r3_int/{f}.png'); l = (np.clip(a, 0, 255) / 255) ** 2.2; print(f, 'mean albedo', l.mean((0, 1)).round(3))
