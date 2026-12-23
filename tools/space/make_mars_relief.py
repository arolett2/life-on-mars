# Builds assets/space/mars_relief.webp: R,G = surface slope east, north (0.5 = flat), B = height. Run: python3 -I make_mars_relief.py
# No elevation model was available, so this is our own sculpture on the real map: the named giants stand where they are on Mars (volcanoes, Valles Marineris,
# the big basins, the southern cratered highlands against smooth northern plains), everything smaller is a random crater field with the right size distribution.
import numpy as np, os
from PIL import Image
W, H = 4096, 2048; O = '/root/w/game/assets/space/'; rng = np.random.default_rng(1976); D = np.pi / 180; KM = 3389.5
lat = (90 - (np.arange(H) + .5) / H * 180) * D; lon = ((np.arange(W) + .5) / W * 360 - 180) * D
def noise(beta, lo, seed):
    r = np.random.default_rng(seed); fx = np.fft.rfftfreq(W) * W; fy = np.fft.fftfreq(H) * H; f = np.hypot(fx[None], fy[:, None]); a = np.where(f >= lo, np.maximum(f, 1.) ** -beta, 0); x = np.fft.irfft2(np.fft.rfft2(r.standard_normal((H, W))) * a, (H, W)); return (x / x.std()).astype(np.float32)
z = np.zeros((H, W), np.float32); smooth = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
wob = noise(2.2, 2, 1); LA, LO = np.meshgrid(lat, lon, indexing='ij')
north = smooth(np.degrees(LA) + 9 * np.sin(LO * 1 + 2.2) + 5 * np.sin(LO * 2 - 1) + wob * 6, -6, 16)          # 1 = smooth lowlands
z += (1 - north) * 3.2                                                                                          # the great step, km
def patch(la, lo, rkm, m=2.2):
    r = rkm * m / KM; la, lo = la * D, lo * D; j0, j1 = max(0, int((np.pi / 2 - la - r) / np.pi * H)), min(H, int((np.pi / 2 - la + r) / np.pi * H) + 2); dl = min(np.pi, r / max(.03, np.cos(min(abs(la) + r, 1.54)))); i0 = int((lo - dl + np.pi) / (2 * np.pi) * W); n = min(W, int(2 * dl / (2 * np.pi) * W) + 2); ii = np.arange(i0, i0 + n) % W
    a, b = np.sin(lat[j0:j1])[:, None], np.cos(lat[j0:j1])[:, None]; c = np.clip(a * np.sin(la) + b * np.cos(la) * np.cos(lon[ii] - lo)[None], -1, 1); return j0, j1, ii, np.arccos(c) * KM
def crater(la, lo, r, depth=None, age=0., peak=True):
    j0, j1, ii, d = patch(la, lo, r); x = d / r * (1 + .05 * wob[j0:j1][:, ii]); dp = depth or .30 * (2 * r) ** .49 * .62; dp *= 1 - .75 * age
    floor = -dp; bowl = np.where(x < 1, floor + (dp + dp * .22) * np.clip((x - .52) / .48, 0, 1) ** 1.7, dp * .22 * np.exp(-(x - 1) * 4.2)); 
    if peak and 12 < r < 120: bowl += dp * .35 * np.exp(-(x / .13) ** 2)
    e = 1 - smooth(x, 1.7, 2.2); z[j0:j1][:, ii] if 0 else None; z[np.ix_(range(j0, j1), ii)] += (bowl * e).astype(np.float32)
def volcano(la, lo, r, h, cal, scarp=0):
    j0, j1, ii, d = patch(la, lo, r, 1.3); x = d / r * (1 + .04 * wob[j0:j1][:, ii]); s = h * np.clip(1 - x, 0, 1) ** 1.05; s += scarp * (1 - smooth(x, .95, 1.03)); c = d / cal; s -= np.where(c < 1, h * .10 * (1 - smooth(c, .72, 1.)), 0); z[np.ix_(range(j0, j1), ii)] += s.astype(np.float32)
# basins
for la, lo, r, dp in [(-42.4, 70, 1150, 7.5), (-49.7, -43.2, 850, 4.5), (13, 88, 700, 3.2), (2, -2, 1, .1)]: crater(la, lo, r, dp, 0, False)
# Tharsis rise and the shield volcanoes
j0, j1, ii, d = patch(-2, -108, 2200, 1.5); z[np.ix_(range(j0, j1), ii)] += (6.5 * np.exp(-(d / 1500) ** 2)).astype(np.float32)
volcano(18.65, -133.8, 310, 16, 38, 5); volcano(1.6, -112.8, 215, 11, 27, .6); volcano(-8.35, -120.1, 225, 12, 60, .6); volcano(11.9, -104.1, 235, 12, 23, .6); volcano(25, 147.2, 200, 10, 8); volcano(40.4, -109.6, 700, 5, 50); volcano(13.6, -90.7, 70, 4, 22, 1); volcano(-22, 66, 300, 1.5, 35)
z += np.clip(np.cos(LA) / .45, .05, 1) * (noise(1.7, 5, 2) * (.42 * (1 - north) + .08) + noise(1.15, 40, 3) * (.09 * (1 - north) + .022))
# craters: N(>D) ~ D^-2, highlands about eight times denser than the plains
named = [(-5.4, 137.8, 77), (-2.7, 16.7, 230), (-14.3, 55.6, 233), (-21.4, -9, 0), (-50.8, -30.7, 0), (50.6, 0, 0), (-14.6, 175.4, 83), (18.4, 77.7, 25), (8.4, -48, 0), (-26.2, -34, 77), (-23.4, -33, 60), (8.3, -48.6, 50), (28, 72, 0), (-16, 161, 60), (36, 113, 0), (52, -128, 0), (46.7, 117.5, 105), (-1.9, -6, 0), (5.2, 5.6, 45), (-57.8, 0, 0), (-31, 45, 110), (-36, 38, 95), (21.9, 8, 170), (-13.6, -5, 100), (-60, -30, 60), (-51, -31, 70)]
for la, lo, r in named:
    if r: crater(la, lo, r, None, .15)
n = 0
for k in range(26000):
    s = rng.uniform(-1, 1); la = np.degrees(np.arcsin(s)); lo = rng.uniform(-180, 180); r = min(140, 7. / np.sqrt(rng.random())); nn = north[int((90 - la) / 180 * H) % H, int((lo + 180) / 360 * W) % W]
    if rng.random() > (.62 * (1 - nn) + .075): continue
    if ((la - 0) / 24) ** 2 + ((lo + 112) / 26) ** 2 < 1 and rng.random() < .93: continue                         # young lava
    crater(la, lo, r, None, rng.random() ** .7 * .95); n += 1
print('craters', n)
# Valles Marineris: parallel troughs between Noctis and the chaos, with gullied walls and a layered floor
vw = noise(1.55, 12, 5); vw2 = noise(1.1, 60, 6)
def trough(pts, wk, dp):
    p = np.array(pts, float); t = np.full((H, W), 9., np.float32); la0, la1 = p[:, 0].min() - 5, p[:, 0].max() + 5; lo0, lo1 = p[:, 1].min() - 5, p[:, 1].max() + 5; J = slice(int((90 - la1) / 180 * H), int((90 - la0) / 180 * H)); I = slice(int((lo0 + 180) / 360 * W), int((lo1 + 180) / 360 * W)); A = np.degrees(LA[J, I]); B = np.degrees(LO[J, I]); best = np.full(A.shape, 99.)
    for (a, b, w0), (c, d, w1) in zip(p[:-1], p[1:]): L = (c - a) ** 2 + (d - b) ** 2; u = np.clip(((A - a) * (c - a) + (B - b) * (d - b)) / L, 0, 1); best = np.minimum(best, np.hypot(A - a - u * (c - a), B - b - u * (d - b)) / ((w0 + (w1 - w0) * u) * wk))
    x = best + (vw[J, I] * .12 + vw2[J, I] * .07) * np.clip(best * 2, 0, 1); cut = -dp * (1 - smooth(x, .62, 1.06)) + .7 * np.exp(-((x) / .22) ** 2) * (vw[J, I] > -.2); z[J, I] = np.where(x < 1.06, np.minimum(z[J, I], z[J, I] * .35 + 2 + cut), z[J, I])
trough([(-6.5, -93, .5), (-7.5, -85, .9), (-8, -78, 1.), (-10, -73, 1.1), (-13, -65, 1.), (-14, -58, 1.1), (-12.5, -48, 1.4), (-9, -40, 1.5), (-3, -36, 1.6), (3, -33, 1.2), (12, -32, 1.0), (20, -34, .5)], 1.15, 6)
trough([(-5.3, -88, .5), (-5.5, -80, .7), (-6.2, -74, 1.4), (-6, -70, 1.3)], 1.2, 6); trough([(-3.2, -76, 1.), (-4, -71, 1.3), (-5, -67, 1.)], 1.15, 6); trough([(-1, -78, .7), (-1, -74, .9)], 1.1, 5); trough([(-6, -62, .4), (-7, -52, .4)], .8, 2.5); trough([(-16.5, -86, .3), (-15, -80, .3)], .8, 1.5)
trough([(-20, -45, .6), (-10, -44, .8)], .8, 2.5); trough([(24, -62, .7), (14, -60, .9), (8, -57, .8)], .9, 1.6); trough([(28, -52, .5), (18, -54, .6), (8, -50, .6)], .9, 1.5)
for k in range(130): a = -7 + rng.normal() * 2.4; b = -101 + rng.normal() * 3.4; q = rng.choice([.3, 1.4, 2.3]) + rng.normal() * .3; l = rng.uniform(.6, 1.7); trough([(a, b, .16), (a + np.sin(q) * l, b + np.cos(q) * l, .13)], 1., 2.5)
# graben fans of Tharsis: faint radial lines
for k in range(60): q = rng.uniform(0, 6.283); r0 = rng.uniform(14, 24); l = rng.uniform(5, 13); a = -2 + r0 * np.sin(q); b = -108 + r0 * np.cos(q); (abs(a) < 45) and trough([(a, b, .10), (a + np.sin(q + .1) * l, b + np.cos(q + .1) * l, .08)], 1., .12)
dx = (np.roll(z, -1, 1) - np.roll(z, 1, 1)) / (2 * 2 * np.pi * KM / W * np.maximum(np.cos(lat), .06)[:, None]); dy = np.zeros_like(z); dy[1:-1] = (z[:-2] - z[2:]) / (2 * np.pi * KM / H)
g = lambda s: .5 + .5 * np.sign(s) * np.minimum(np.abs(s) / .30, 1) ** .6; out = np.stack([g(dx), g(dy), np.clip((z + 8) / 32, 0, 1)], -1); print('z', z.min(), z.max(), 'slope p99', np.percentile(np.abs(dx), 99))
Image.fromarray((out * 255 + .5).astype(np.uint8)).save(O + 'mars_relief.webp', quality=82, method=6); print('mars_relief.webp', os.path.getsize(O + 'mars_relief.webp') // 1024, 'KB')
