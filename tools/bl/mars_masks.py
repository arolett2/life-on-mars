"""Masks that only change how the ground looks, never where it is. Run after mars_terrain.py (reads $LOM_TMP/walls.npz and the shipped heights).
    LOM_TMP=/tmp/mars uv run --with numpy --with scipy --with pillow python tools/bl/mars_masks.py [out folder]
mars_s3.webp, 801 over +-800 m: R rubble under the cliffs, G dark basalt sand blown out along the wind, B the dune field.
mars_dhor.webp, 512 over the 32 m relief tile: height of the horizon towards the sun of the big ripples (R) and of the hummocks (G), slope 0 to .5.
mars_noise.webp, 512: cloud noise."""
import numpy as np, gzip, json, os, sys
from scipy.ndimage import gaussian_filter as gf, map_coordinates as mc
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); OUT = (sys.argv[1] if len(sys.argv) > 1 else ROOT + '/assets/sets') + '/'; SETS = ROOT + '/assets/sets/'
D = np.load(os.environ.get('LOM_TMP', '/tmp/mars') + '/walls.npz'); meta = json.load(open(SETS + 'mars_meta.json')); SUN = np.array([-.94, .34]) / np.hypot(.94, .34)
def unpack(f, n, r): b = np.frombuffer(gzip.open(SETS + f).read(), np.uint8); d = b[:n * n].astype(np.uint16) + (b[n * n:].astype(np.uint16) << 8); return r[0] + np.cumsum(d.reshape(n, n), axis=1, dtype=np.uint16) / 65535 * (r[1] - r[0])
def vnoise(x, y, seed):
    r = np.random.default_rng(seed); a = r.random((256, 256)) * 2 * np.pi; gx, gy = np.cos(a), np.sin(a); i, j = np.floor(x).astype(int), np.floor(y).astype(int); u, v = x - i, y - j; f = lambda t: t * t * t * (t * (t * 6 - 15) + 10)
    g = lambda di, dj: gx[(i + di) & 255, (j + dj) & 255] * (u - di) + gy[(i + di) & 255, (j + dj) & 255] * (v - dj); return ((g(0, 0) * (1 - f(u)) + g(1, 0) * f(u)) * (1 - f(v)) + (g(0, 1) * (1 - f(u)) + g(1, 1) * f(u)) * f(v)) * 1.5
def fbm(x, y, o, seed, k=.5): s = n = 0; a = 1; [(s := s + a * vnoise(x * 2 ** q + q * 17.3, y * 2 ** q + q * 9.1, seed + q), n := n + a, a := a * k) for q in range(o)]; return s / n
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); u8 = lambda a: np.clip(a * 255 + .5, 0, 255).astype(np.uint8)
h = unpack('mars_height.bin', 1601, meta['near']); print('heights agree within', float(np.abs(h - D['h']).max()), 'm'); c = np.arange(1601) - 800.; X, Z = np.meshgrid(c, c); mask, cr, dist = (D[k].astype(float) for k in ('mask', 'cr', 'dist'))
tops = np.maximum.reduce([D[f'm{i}_t'] for i in range(5)]); n1 = fbm(X / 13, Z / 13, 4, 611); gz, gx = np.gradient(gf(h, 1.5)); slope = np.hypot(gx, gz)
# rubble: thick under the wall, thinning down the apron in tongues; also at the foot of the pit wall
rub = ss(.10, .62, mask + .16 * n1 + .10 * fbm(X / 40, Z / 40, 2, 612)) * (tops < 8) * ss(.05, .20, slope + .05 * n1); rub = np.maximum(rub, .9 * ss(-14, -3, D['pit_t'] + 4 * n1) * (D['pit_t'] < 6) * D['pit_zone']); rub *= ss(5, 10, dist)
dm = ss(-.15, .35, 1 - np.hypot((X + 330) / 260, (Z - 370) / 190) + .3 * fbm(X / 90, Z / 90, 3, 77)); dm *= 1 - .9 * ss(1.35, 1.0, cr)
# dark sand: sheets and tails along the wind (+x -z), gathered in hollows, on the crater floor and behind the mesas, blown off the rises
al, ac = X * .864 - Z * .503, X * .503 + Z * .864; bend = 18 * fbm(X / 160, Z / 160, 2, 621); hollow = (gf(h, 22) - gf(h, 3)); mlee = sum(np.roll(gf(ss(.3, .8, mask), 6), (-int(.503 * L), int(.864 * L)), (0, 1)) * k for L, k in ((40, .5), (80, .4), (130, .3)))
dark = .9 * fbm(al / 210, (ac + bend) / 34, 4, 622, .55) + .45 * fbm(X / 26, Z / 26, 4, 623) + .16 * np.clip(hollow, -2, 2) + .55 * mlee + .5 * ss(.62, .2, cr) + .35 * gf(dm, 14) * (1 - dm); dark = ss(.08, .52, dark); plate = 1 - ss(70, 135, np.hypot(X / 1.25, Z - 305)); dark *= (1 - .75 * plate) * ss(3.5, 11, dist + 2 * n1) * (1 - ss(.30, .55, slope))
Image.fromarray(np.dstack([u8(rub), u8(dark), u8(dm)])[::2, ::2]).save(OUT + 'mars_s3.webp', quality=88, method=5)
def hor(z, st):
    H = np.zeros_like(z); L = 1.
    while L < 130: H = np.maximum(H, (mc(z, [(np.arange(1024)[:, None] + SUN[1] * L) % 1024 * np.ones((1, 1024)), (np.arange(1024)[None] + SUN[0] * L) % 1024 * np.ones((1024, 1))], order=1, mode='grid-wrap') - z) / (L * st)); L = max(L * 1.12, L + 1)
    return H
rip, hum = (gf(unpack(f'mars_det{i}.bin', 1024, meta['detail'][i]), .8, mode='wrap') for i in (0, 1)); a = np.dstack([hor(rip, 32 / 1024), hor(hum, 32 / 1024), 0 * rip]) / .5; a = a.reshape(512, 2, 512, 2, 3).mean((1, 3)); print('horizon max', a.max((0, 1)) * .5); Image.fromarray(u8(a)).save(OUT + 'mars_dhor.webp', quality=90, method=5)
# even cloud noise without any grain direction, for every place where one soil gives way to another: mean .5, 512 px
def cloud(k0, slope, seed): f = np.fft.fftfreq(512, 1 / 512); a, b = np.meshgrid(f, f); K = np.hypot(a, b) + 1e-9; z = np.real(np.fft.ifft2(np.fft.fft2(np.random.default_rng(seed).standard_normal((512, 512))) * np.where(K >= k0, K ** -slope, 0))); return z / z.std()
Image.fromarray(np.dstack([u8(.5 + .20 * cloud(k, q, s)) for k, q, s in ((3, 1.55, 1), (3, 1.75, 2), (5, 1.35, 3))])).save(OUT + 'mars_noise.webp', lossless=True, method=6)
for f in ('mars_s3', 'mars_dhor', 'mars_noise'): print(f, os.path.getsize(OUT + f + '.webp') / 1e6)
