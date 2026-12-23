"""The land round Port Meridian: one heightfield, a painted colour map and a mask (R open water, G bare sand, B worn tracks). Blender XY metres.
python earth_ground.py  -> assets/sets/earth_ground.webp, earth_ground_mask.webp      (imported by earth_ext.py for the mesh)"""
import numpy as np
X0, X1, Y0, Y1 = -1500., 380., -620., 520.          # area covered by the maps; keep in step with src/scenes/earth/ground.js
SETS = '/root/w/game/assets/sets'
def _h(ix, iy, s): n = (ix.astype(np.int64) * 374761393 + iy.astype(np.int64) * 668265263 + s * 974711) & 0xffffffff; n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff; return ((n ^ (n >> 16)) & 0xffff) / 65535.
def vn(x, y, s=0):
    ix, iy = np.floor(x), np.floor(y); fx, fy = x - ix, y - iy; fx = fx * fx * fx * (fx * (fx * 6 - 15) + 10); fy = fy * fy * fy * (fy * (fy * 6 - 15) + 10); ix = ix.astype(np.int64); iy = iy.astype(np.int64)
    return (_h(ix, iy, s) * (1 - fx) + _h(ix + 1, iy, s) * fx) * (1 - fy) + (_h(ix, iy + 1, s) * (1 - fx) + _h(ix + 1, iy + 1, s) * fx) * fy
def fbm(x, y, s=0, o=5, g=.5):
    a, t, r = 1., 0., 0.
    for i in range(o): r = r + a * vn(x, y, s + i * 17); t += a; a *= g; x, y = x * 1.72 + y * 1.03 + 5.1, y * 1.72 - x * 1.03 + 9.7
    return r / t
def ss(a, b, v): t = np.clip((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def rect(x, y, a, b, c, d): return np.maximum(np.maximum(a - x, x - c), np.maximum(b - y, y - d))   # signed box distance, <0 inside
FLAT = [(-76, -41, 76, 263), (18, -12, 76, 24), (-482, 179, -74, 205), (-161, 28, -76, 158), (77, -62, 86, 302), (84, 138, 234, 149), (-900, -214, 250, -150), (-600, 120, -440, 300), (66, 212, 96, 262)]
def coast(x, y):
    """metres inland from the waterline (negative at sea)"""
    n = (fbm(x / 210., y / 210., 3, 5) - .5) * 150 + (fbm(x / 46., y / 46., 9, 3) - .5) * 16
    return np.minimum(np.minimum(232 - x + n * .55, 338 - y + n * .5), y + 545 + n * 1.2)
def flat(x, y):
    d = np.full(np.shape(x), 1e9)
    for r in FLAT: d = np.minimum(d, rect(x, y, *r))
    return ss(2, 46, d)
def lagoon(x, y): # winding salt-marsh channels and pans
    a = np.abs(fbm(x / 170., y / 170., 31, 4) - .5); b = fbm(x / 95., y / 95., 47, 3); return np.maximum(ss(.030, .012, a) * ss(.42, .6, b), ss(.69, .73, b)) * ss(.2, .9, flat(x, y)) * ss(26, 60, coast(x, y))
def height(x, y):
    c = coast(x, y); f = flat(x, y); dune = ss(8, 34, c) * ss(95, 40, c); h = f * ((fbm(x / 88., y / 88., 61, 4) - .46) * 3.4 + dune * (.6 + 3.2 * fbm(x / 24., y / 24., 71, 3)))
    h = h * (1 - lagoon(x, y)) - .75 * lagoon(x, y); return np.where(c < 14, np.minimum(-.06, -3.6 + (np.clip(c, -60, 14) + 60) / 74 * 3.54 * 1.0) * ss(14, -4, c) + (1 - ss(14, -4, c)) * (h - .06), h - .06) - 6 * ss(-20, -160, c)
def maps(W=3584):
    H = int(W * (Y1 - Y0) / (X1 - X0)); x, y = np.meshgrid(X0 + (np.arange(W) + .5) / W * (X1 - X0), Y1 - (np.arange(H) + .5) / H * (Y1 - Y0)); c, f, lg = coast(x, y), flat(x, y), lagoon(x, y); col = lambda *v: np.array(v, float)[None, None, :]; mix = lambda a, b, k: a + (b - a) * k[..., None]
    big, mid, fine = fbm(x / 160., y / 160., 5), fbm(x / 34., y / 34., 15, 4), fbm(x / 5.5, y / 5.5, 25, 3)
    tiny = fbm(x / 1.6, y / 1.6, 135, 3); C = mix(col(.130, .185, .070) * np.ones((H, W, 1)), col(.250, .245, .125), ss(.44, .58, big * .55 + mid * .3 + fine * .15)); C = mix(C, col(.062, .105, .040), ss(.52, .58, mid * .5 + fine * .35 + tiny * .15) * .85); C = mix(C, col(.35, .315, .205), ss(.60, .66, fine * .5 + big * .3 + tiny * .2) * .8)
    # mown strips beside the pavement and the runway
    near = (1 - f) ; strip = ((np.floor(y / 7.5) % 2) * 2 - 1) * ss(.98, .6, f); C *= (1 + .12 * strip * ss(.25, .5, near))[..., None]
    sand = ss(30, 20, c + (mid - .5) * 34 + (fine - .5) * 12); blow = ss(.64, .72, fbm(x / 26., y / 26., 83, 4)) * ss(150, 60, c) ; sand = np.clip(np.maximum(sand, blow), 0, 1); C = mix(C, mix(col(.50, .415, .285) * np.ones((H, W, 1)), col(.40, .32, .21), ss(.3, .7, fine)), sand); C = mix(C, col(.215, .180, .135), ss(-20, -31, c + (mid - .5) * 8) * .95); wrack = ss(1.6, .4, np.abs(c + 9 - (mid - .5) * 12)) * ss(.42, .55, fine) ; C = mix(C, col(.075, .062, .042), wrack * .3)   # wet sand below the tide line, a line of weed above it
    mud = ss(.02, .4, lg); C = mix(C, col(.12, .10, .062), mud * .8); lush = ss(.0, .02, lg) * (1 - mud); C = mix(C, col(.07, .115, .04), np.clip(ss(.40, .44, fbm(x / 95., y / 95., 47, 3)) * .25 + lush, 0, 1) * (1 - sand))
    # vehicle tracks wandering off the service roads
    tr = np.zeros((H, W)); rg = np.random.default_rng(4); px = (X1 - X0) / W
    for i in range(26):
        sx, sy = [(80, rg.uniform(-50, 290)), (-78, rg.uniform(-30, 250)), (rg.uniform(-420, 160), -146), (rg.uniform(-440, -90), 207)][i % 4]; a = [0, math_pi, 1.57, 1.57][i % 4] + rg.uniform(-.7, .7)
        for k in range(int(rg.uniform(120, 420))):
            a += rg.normal(0, .028); sx += np.cos(a) * px; sy += np.sin(a) * px
            for o in (-1.1, 1.1): u, v = int((sx - np.sin(a) * o - X0) / px), int((Y1 - sy - np.cos(a) * o) / px); (0 <= u < W and 0 <= v < H) and tr.__setitem__((v, u), .75)
    # footpaths and service tracks people actually need: spheres to beach, jetty, masts
    for a, b in (((86, 150), (196, 214)), ((86, 226), (150, 262)), ((150, 262), (196, 214)), ((86, 40), (176, 66)), ((176, 66), (212, 143)), ((-20, 268), (40, 300)), ((40, 300), (110, 282))):
        n_ = int(np.hypot(b[0] - a[0], b[1] - a[1]) / px * 2)
        for t in np.linspace(0, 1, n_):
            wob = 5 * np.sin(t * 5 + a[0]) * np.sin(t * np.pi); X_, Y_ = a[0] + (b[0] - a[0]) * t + wob, a[1] + (b[1] - a[1]) * t + wob
            for o in (-1.0, -.7, .7, 1.0): u, v = int((X_ + o - X0) / px), int((Y1 - Y_ + o - 0) / px); (0 <= u < W and 0 <= v < H) and tr.__setitem__((v, u), 1.)
    from scipy.ndimage import gaussian_filter
    tr = np.clip(gaussian_filter(tr, .55) * 1.7, 0, 1) * (1 - mud); C = mix(C, col(.31, .25, .165), tr * .75)
    s = lambda a: (np.clip(np.where(a <= .0031308, a * 12.92, 1.055 * np.maximum(a, 1e-6) ** (1 / 2.4) - .055), 0, 1) * 255 + .5).astype(np.uint8); from PIL import Image
    Image.fromarray(s(C)).save(SETS + '/earth_ground.webp', quality=80, method=5); Image.fromarray((np.clip(np.stack([ss(.25, .6, lg), sand, tr], -1), 0, 1) * 255).astype(np.uint8)).resize((W // 2, H // 2)).save(SETS + '/earth_ground_mask.webp', quality=85, method=5); return C, lg, sand
def scrub(path=SETS + '/earth_scrub.bin'):
    """trees and bushes as int16 x, y, z (dm, cm for z), scale (cm) | kind 0 bush 1 tree 2 mangrove at the lagoon edge"""
    rg = np.random.default_rng(8); out = []; N = 60000; x, y = rg.uniform(-700, 226, N), rg.uniform(-420, 336, N); near = np.hypot(x - 40, y - 120); c, f, lg = coast(x, y), flat(x, y), lagoon(x, y); clump = fbm(x / 42., y / 42., 15, 4) * .6 + fbm(x / 11., y / 11., 205, 3) * .4; b = fbm(x / 95., y / 95., 47, 3); z = height(x, y)
    road = np.minimum(np.abs(y - 143.5) + (x < 76) * 99, np.abs(x - 81) + (y < -66) * 99); ok = (c > 17) & (f > .22) & (lg < .02) & (road > 5) & (z > -.5)
    p = ss(.50, .60, clump) * .9 + ss(.58, .66, b) * .35; p = p * np.where(near < 420, 1, .55); ok &= rg.random(N) < p; idx = np.where(ok)[0][:6800]
    kind = np.where(rg.random(len(idx)) < .26 * ss(24, 60, c[idx]) + .05, 1, 0); kind = np.where(b[idx] > .60, 2, kind); s_ = np.where(kind == 1, rg.uniform(2.6, 5.4, len(idx)), np.where(kind == 2, rg.uniform(1.4, 3.0, len(idx)), rg.uniform(.6, 1.9, len(idx)) ** 1.1))
    a = np.stack([x[idx] * 10, y[idx] * 10, z[idx] * 100, np.round(s_ * 100) * 4 + kind], 1).round().astype(np.int16); a = a[np.argsort(x[idx] // 230 * 100 + y[idx] // 230)]; a.tofile(path); return len(a), np.bincount(kind)
math_pi = 3.14159265
def grid():
    ax = lambda a: np.unique(np.concatenate(a)); xs = ax([np.arange(-1500, -620, 26), np.arange(-620, -160, 11), np.arange(-160, 300, 6.5), np.arange(300, 381, 16)]); ys = ax([np.arange(-620, -230, 20), np.arange(-230, -20, 10), np.arange(-20, 400, 6.5), np.arange(400, 521, 20)]); return xs, ys
if __name__ == '__main__':
    import os; print('scrub', scrub()); C, lg, sand = maps(); print(C.shape, C.mean((0, 1)), lg.mean(), [os.path.getsize(SETS + '/' + f) // 1024 for f in ('earth_ground.webp', 'earth_ground_mask.webp')]); xs, ys = grid(); print(len(xs) * len(ys)); X, Y = np.meshgrid(xs, ys); h = height(X, Y); print(h.min(), h.max())
