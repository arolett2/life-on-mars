# Builds assets/space/* from public-domain / CC-BY sources in /root/w/src/space. Run: python3 -I make_assets.py
import numpy as np, re, os
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
S = '/root/w/src/space/'; O = '/root/w/game/assets/space/'
rng = np.random.default_rng(7)
def save(a, f, **k): Image.fromarray(np.clip(a * 255 + .5, 0, 255).astype(np.uint8)).save(O + f, **k); print(f, os.path.getsize(O + f) // 1024, 'KB')
def load(p, size=None):
    im = Image.open(S + p).convert('RGB')
    if size and im.size != size: im = im.resize(size, Image.LANCZOS)
    return np.asarray(im).astype(np.float32) / 255

# ---- tileable noise
def spec(shape, beta, lo=1.0):
    f = np.sqrt(sum(np.square(x) for x in np.meshgrid(*[np.fft.fftfreq(n) * n for n in shape], indexing='ij')))
    amp = np.where(f >= lo, np.maximum(f, 1) ** (-beta), 0)
    n = np.fft.ifftn(np.fft.fftn(rng.standard_normal(shape)) * amp).real
    r = n.argsort(axis=None).argsort().reshape(shape) / n.size   # uniform histogram
    return r.astype(np.float32)
def worley3(n, cells):
    g = np.indices((n, n, n)).reshape(3, -1).T / n * cells
    pts = rng.random((cells, cells, cells, 3)); base = np.floor(g).astype(int); d = np.full(len(g), 9.)
    for i in range(-1, 2):
        for j in range(-1, 2):
            for k in range(-1, 2):
                c = base + (i, j, k); p = c + pts[c[:, 0] % cells, c[:, 1] % cells, c[:, 2] % cells]
                d = np.minimum(d, ((g - p) ** 2).sum(1))
    return 1 - np.clip(np.sqrt(d), 0, 1).reshape(n, n, n).astype(np.float32)
def noise3():
    n = 96; w4, w8, w16 = worley3(n, 4), worley3(n, 8), worley3(n, 16); w28 = worley3(n, 28)
    p = spec((n, n, n), 2.6, 2)
    wf = w4 * .625 + w8 * .25 + w16 * .125
    pw = np.clip((p - (1 - wf) * .55) / (1 - (1 - wf) * .55), 0, 1)          # perlin-worley
    det = w8 * .55 + w16 * .3 + w28 * .15
    a = np.stack([pw, det, spec((n, n, n), 2.8, 2), spec((n, n, n), 2.4, 4)], -1)
    (np.clip(a, 0, 1) * 255).astype(np.uint8).tofile(O + 'noise3.bin'); print('noise3', a.shape, os.path.getsize(O + 'noise3.bin'))
def noise2():
    a = np.stack([spec((512, 512), 1.9, 1), spec((512, 512), 1.5, 3), spec((512, 512), 1.15, 8)], -1); save(a, 'noise.png')

# ---- 4x4 atlas of lit smoke puffs: RG = normal xy, B = thickness/alpha detail
def puffs():
    n = 256; out = np.zeros((n * 4, n * 4, 3), np.float32); y, x = np.mgrid[-1:1:n * 1j, -1:1:n * 1j]
    for t in range(16):
        h = np.zeros((n, n)); K = 46
        for k in range(K):
            r = .55 * np.sqrt(rng.random()) ; a = rng.random() * 6.283; R = (.13 + .24 * rng.random()) * (1.05 - r * .6)
            cx, cy = r * np.cos(a), r * np.sin(a); d2 = (x - cx) ** 2 + (y - cy) ** 2
            h = np.maximum(h, np.sqrt(np.maximum(R * R - d2, 0)) + .35 * (1 - r) * (d2 < R * R))
        w = spec((n, n), 1.7, 2)
        from numpy.fft import fft2, ifft2, fftfreq
        def blur(z, s): f = fftfreq(n); g = np.exp(-2 * (np.pi * s) ** 2 * (f[:, None] ** 2 + f[None] ** 2)); return ifft2(fft2(z) * g).real
        h2 = blur(h, 3.5) * .6 + blur(h, 9) * .4 + (w - .5) * .04
        gy, gx = np.gradient(blur(h2, 1.2)); k = n * .17
        e = np.clip((1 - np.sqrt(x * x + y * y)) * 3.0, 0, 1)
        al = np.clip((blur(h, 6) - .06 + (w - .5) * .22) * 2.3, 0, 1) * e * e * (3 - 2 * e)
        o = np.stack([.5 - gx * k * .5, .5 + gy * k * .5, al], -1); j, i = divmod(t, 4); out[j * n:(j + 1) * n, i * n:(i + 1) * n] = o
    save(out, 'puff.webp', quality=90, method=6)

# ---- stars: Yale BSC5 (public domain), J2000 equatorial -> x,y,z,mag*100,bv*100 as int16
def stars():
    t = open(S + 'npm/_johnmorrisdotca_hoshi-stars/package/dist/data/stars.js', encoding='utf8').read()
    rows = re.search(r'STAR_ROWS = `(.*?)`', t, re.S).group(1).strip().split('\n'); a = []
    for r in rows:
        f = r.split('|')
        ra = float(f[4]) / 10 / 86400 * 2 * np.pi; de = float(f[5]) / 3600 * np.pi / 180
        # equatorial north -> +Y
        a.append([np.cos(de) * np.cos(ra) * 32000, np.sin(de) * 32000, -np.cos(de) * np.sin(ra) * 32000, float(f[8] or 600), float(f[9] or 40)])
    a = np.array(a); print('stars', len(a), a[:5]); a.round().astype('<i2').tofile(O + 'stars.bin')

# ---- Milky Way: synthesised in galactic coordinates (bulge, disc, warped dust lanes, star clouds, Magellanic Clouds)
def milky():
    H, W = 1024, 2048
    def nz(beta, lo, sx=1): return spec((H, W), beta, lo)
    l = (np.arange(W) + .5) / W * 2 * np.pi - np.pi; b = np.pi / 2 - (np.arange(H) + .5) / H * np.pi; L, B = np.meshgrid(l, b)
    n1, n2, n3, n4 = nz(2.1, 3), nz(1.7, 6), nz(1.25, 14), nz(1.9, 5)
    warp = (n1 - .5) * .16 + .02 * np.sin(L * 2 + 1); bb = B + warp * .5
    c = np.cos(L); arm = .5 + .5 * c
    th = .085 + .05 * arm
    disc = np.exp(-np.abs(bb) / th) * (.20 + .80 * arm ** 1.6) * (.75 + .5 * n4)
    bulge = np.exp(-((L / .30) ** 2 + (B / .17) ** 2) ** .75) * 1.5
    cyg = np.exp(-(((L - 1.35) / .28) ** 2 + (B / .10) ** 2)) * .35; car = np.exp(-(((L + 1.25) / .30) ** 2 + ((B + .01) / .07) ** 2)) * .45
    clumps = np.clip(n2 - .55, 0, 1) * 1.8
    glow = disc * (.7 + clumps) + bulge + cyg + car
    # dust: ridged noise concentrated on the plane, great rift from Cygnus to Sagittarius
    ridg = 1 - np.abs(n1 * 2 - 1); ridg2 = 1 - np.abs(n2 * 2 - 1); r3 = 1 - np.abs(n3 * 2 - 1)
    lane = np.exp(-((bb - .012 - .05 * np.exp(-((L - .55) / .5) ** 2)) / (.045 + .03 * n4)) ** 2) * (.35 + .65 * arm)
    tau = lane * (1.0 + 2.2 * ridg ** 3 + 1.4 * ridg2 ** 3 + .7 * r3 ** 2) * 1.5 + np.exp(-(np.abs(bb) / .2)) * arm * (np.clip(ridg2 - .72, 0, 1) * 3 + np.clip(ridg - .8, 0, 1) * 4) * 1.4
    col = np.stack([glow * k for k in (1.0, .90, .80)], -1)
    warm = np.exp(-((L / .5) ** 2 + (B / .3) ** 2)); col *= 1 + warm[..., None] * np.array([.18, 0, -.22])
    cool = (1 - warm) * .16; col[..., 2] *= 1 + cool; col[..., 0] *= 1 - cool * .4
    col *= np.exp(-tau[..., None] * np.array([.78, 1.0, 1.28]))
    grain = np.clip(n3 - .6, 0, 1) * 1.2 + rng.random((H, W)) ** 24 * 1.4
    col *= (.82 + .5 * grain)[..., None]
    for (l0, b0, r, k) in ((-1.383, -.574, .05, .30), (-1.0, -.774, .022, .20)):     # LMC, SMC (l=280.5,b=-32.9; l=302.8,b=-44.3)
        d = np.hypot((L - l0) * np.cos(b0), B - b0) / r; col += (np.exp(-d ** 1.5) * k * (.6 + .9 * n3))[..., None] * np.array([.95, .97, 1.05])
    col = np.maximum(col - .004, 0) / 1.9; col *= 1 + (rng.random((H, W, 1)) - .5) * .25
    save(np.clip(col, 0, 1) ** (1 / 2.2), 'milkyway.webp', quality=95, method=6)

def planets():
    a = load('npm/astraeus/package/src/assets/textures/earth-bmng-july-4k.jpg'); print('bmng', a.shape); save(a, 'earth_day.webp', quality=86, method=6)
    m = load('dl/earth_bump_roughness_clouds_4096.jpg'); save(m[..., 2], 'earth_clouds.webp', quality=86, method=6)
    save(np.repeat(m[..., :1], 3, 2)[::2, ::2] * [1, 0, 0] + m[::2, ::2, 1:2] * [0, 1, 0], 'earth_relief.webp', quality=88, method=6)
    n = load('dl/earth_night_4096.jpg'); lum = np.clip((n[..., 0] * .6 + n[..., 1] * .4 - .075) * 1.12, 0, 1); save(lum, 'earth_night.webp', quality=84, method=6)
    x = load('npm/astraeus/package/src/assets/textures/mars-2k.jpg'); print('mars', x.shape); save(x, 'mars.webp', quality=92, method=6)
    save(load('npm/astraeus/package/src/assets/textures/moon-lroc-2k.jpg'), 'moon.webp', quality=90, method=6)
    save(load('dl/nasa_Mars_-_Phobos.jpg')[..., 0], 'phobos.webp', quality=90, method=6); save(load('dl/nasa_Mars_-_Deimos.jpg')[..., 0], 'deimos.webp', quality=88, method=6)
import sys
if __name__ == '__main__':
    for f in (sys.argv[1:] or ['noise2', 'noise3', 'puffs', 'stars', 'milky', 'planets']): globals()[f]()
