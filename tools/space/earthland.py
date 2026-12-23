"""The country round Port Meridian seen from the approach: 16 km square, blender XY metres (same frame as tools/bl/earth_ground.py).
/root/w/bl/bin/python earthland.py -> assets/space/land_c.webp (albedo), land_d.webp (R trees, G direct sun, B metres from the waterline), land_h.webp (height), land_trees.webp (sprites), land.json (lamps, crowns)"""
import sys, json, math, os; sys.path.insert(0, '/root/w/game/tools/bl')
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
import earth_ground as eg; fbm, ss, vn = eg.fbm, eg.ss, eg.vn
OUT = '/root/w/game/assets/space/'; X0, X1, Y0, Y1 = -13000., 3384., -8192., 8192.; W = 3072; M = 1024
def axes(n): s = (X1 - X0) / n; return np.meshgrid((X0 + (np.arange(n) + .5) * s).astype(np.float32), (Y1 - (np.arange(n) + .5) * s).astype(np.float32))
def up(a, n=W): return np.asarray(Image.fromarray(a.astype(np.float32)).resize((n, n), Image.BICUBIC))
def blur(a, r): return np.asarray(Image.fromarray(a.astype(np.float32)).filter(ImageFilter.GaussianBlur(r))) if False else gauss(a, r)
def gauss(a, r):
    k = int(r * 3) + 1; g = np.exp(-(np.arange(-k, k + 1) ** 2) / (2 * r * r)); g /= g.sum()
    for ax in (0, 1):
        p = np.pad(a, [(k, k) if i == ax else (0, 0) for i in (0, 1)], 'edge'); o = np.zeros_like(a)
        for i, w in enumerate(g): o += w * (p[i:i + a.shape[0]] if ax == 0 else p[:, i:i + a.shape[1]])
        a = o
    return a
TOWNS = [(-7350, 1250, 950, .2), (-8600, -3300, 700, -.35), (-6100, -5600, 480, .5), (-10300, 4300, 620, .1), (-2950, 1500, 260, .05)]
RWY = (-3480, -205, 120, -160)
def coast(x, y):
    a = (fbm(x / 210., y / 210., 3, 5) - .5) * 150 + (fbm(x / 46., y / 46., 9, 3) - .5) * 16; big = (fbm(x / 1900., y / 1900., 113, 5) - .5)
    k = ss(-1300, -4600, x); far = ss(-1400, -2600, x); n = a + big * 2700 * far + (fbm(x / 620., y / 620., 131, 4) - .5) * 900 * far
    e = 232 - x + (a * .55); no = 338 - y + 5200 * k ** 1.35 + n * .7; so = y + 545 + 6400 * ss(-1500, -5200, x) ** 1.5 + n * 1.1
    # a long barrier island running off to the north, with its own sound behind it
    xb = -900 - ((y - 700) / 3300.) ** 2 * 900 - y * .10; bar = 210 + 160 * fbm(y / 700., y * 0, 7, 3) - np.abs(x - xb) + a * .5; bar = np.where(y > 900, np.minimum(bar, (y - 900) * .3), -900); bar = np.where((y > 4300) & (y < 4650), np.minimum(bar, np.abs(y - 4475) - 175), bar)
    return np.maximum(np.minimum(np.minimum(e, no), so), bar)
def lagoonD(x, y):  # metres into the inland waterway (positive = water)
    wx = (fbm(x / 1500., y / 1500., 201, 4) - .5) * 1700; w = 430 + 420 * (fbm(y / 1300., x * 0 + 3, 211, 3) - .35); d = w - np.abs(x + 4750 + wx * .8 + y * .16); isl = ss(.55, .66, fbm(x / 330., y / 330., 223, 5)); return d - isl * 700
x, y = axes(W); xm, ym = axes(M); up_ = lambda f: up(f(xm, ym))
def tern(xx, yy):
    c = coast(xx, yy); l = lagoonD(xx, yy); f = eg.flat(np.maximum(xx, -1500), yy) if False else ss(30, 170, eg.rect(xx, yy, RWY[0] - 80, RWY[1] - 90, RWY[2] + 60, RWY[3] + 40)) * ss(30, 160, eg.rect(xx, yy, -640, -230, 130, 310))
    s = np.minimum(c, np.where(c > 60, -l, 1e9)); main = ss(-5300, -9500, xx); hill = main * (30 + 560 * np.maximum(fbm(xx / 2600., yy / 2600., 301, 6) - .36, 0) * (.35 + 1.4 * ss(-8000, -13000, xx)))
    dune = ss(8, 40, c) * ss(170, 60, c) * (1.5 + 6 * fbm(xx / 60., yy / 60., 71, 3)); h = f * (dune + (fbm(xx / 420., yy / 420., 61, 5) - .42) * 11 * ss(0, 200, s)) + hill * ss(0, 600, s); return c, s, f, h
c = np.zeros((W, W), np.float32); s = c.copy(); f = c.copy(); h = c.copy()
for i in range(0, W, 256): c[i:i + 256], s[i:i + 256], f[i:i + 256], h[i:i + 256] = tern(x[i:i + 256], y[i:i + 256])
print('terrain', h.max(), (s > 0).mean(), flush=True)
def N(scale, seed, o=5, hi=False):
    if not hi: return up(fbm(xm / scale, ym / scale, seed, o))
    r = np.zeros((W, W), np.float32)
    for i in range(0, W, 256): r[i:i + 256] = fbm(x[i:i + 256] / scale, y[i:i + 256] / scale, seed, o)
    return r
big, mid, fine, crown, blot = N(900, 5), N(170, 15), N(26, 25, 3, True), N(9.5, 35, 2, True), N(420, 45)
land = ss(-1, 3, s); col = lambda *v: np.array(v, np.float32)[None, None]; mix = lambda a, b, k: a + (b - a) * k[..., None]
C = mix(col(.115, .135, .050) * np.ones((W, W, 1), np.float32), col(.235, .195, .092), ss(.36, .62, big * .45 + mid * .4 + fine * .15)); C = mix(C, col(.070, .098, .036), ss(.50, .62, mid * .6 + fine * .4) * .7)
# woods: hammocks on the cape, closed forest inland
wood = ss(.50, .56, mid * .45 + blot * .35 + fine * .2 + .07 * ss(-5200, -8500, x)) * ss(30, 130, s) * f * ss(120, 260, eg.rect(x, y, -640, -330, 160, 420))
# fields on the mainland
fx, fy = x * .97 + y * .24, y * .97 - x * .24; ci, cj = np.floor(fx / 340 + .3 * vn(fy / 900, fx * 0, 5)), np.floor(fy / 230); fh = eg._h(ci.astype(np.int64), cj.astype(np.int64), 9); ag = ss(-5600, -6300, x) * ss(95, 40, h) * (N(1400, 71) > .47) * ss(120, 220, s)
edge = np.minimum(np.abs((fx / 340) % 1 - .5), np.abs((fy / 230) % 1 - .5)); fc = np.stack([.085 + .20 * fh, .105 + .13 * fh, .040 + .055 * fh], -1).astype(np.float32); fc *= (1 + .10 * np.sign(np.sin(fx / (6 + 5 * fh) * 3.14)))[..., None]; ag = ag * (fh > .22); C = mix(C, fc, ag * .92); wood = wood * (1 - ag) + ag * ss(.490, .499, np.maximum(np.abs((fx / 340) % 1 - .5), np.abs((fy / 230) % 1 - .5))) * .8
C = mix(C, mix(col(.030, .048, .018) * np.ones((W, W, 1), np.float32), col(.060, .078, .026), ss(.3, .7, crown)), wood)
# salt marsh along quiet water, ponds
quiet = ss(260, 60, s) * ss(900, 1500, c); marsh = quiet * ss(.40, .55, mid * .5 + fine * .5); C = mix(C, col(.130, .125, .050), marsh * .8); wood *= 1 - marsh * .9
pond = np.maximum(ss(.700, .712, N(300, 91)), ss(.018, .010, np.abs(N(520, 97, 4) - .5)) * ss(700, 300, s) * ss(1400, 1700, c)) * f * land * (1 - ag); s = np.where(pond > .4, np.minimum(s, -8 * pond), s); wood *= 1 - pond
# open beach: wide on the ocean side, a dirty rim elsewhere
ocean = ss(60, 36, c + (fine - .5) * 40); C = mix(C, mix(col(.44, .375, .27) * np.ones((W, W, 1), np.float32), col(.34, .28, .19), fine), np.clip(ocean + ss(.60, .72, mid * .4 + fine * .6) * ss(190, 70, c), 0, 1) * land); C = mix(C, col(.20, .165, .115), ss(13, 2, c) * ss(-10, 0, c)); C = mix(C, col(.16, .14, .08), ss(14, 4, s) * ss(80, 120, c)); wood *= 1 - ocean
grassy = 1 - f; C = mix(C, col(.125, .145, .055) * np.ones((W, W, 1), np.float32) * (1 + .22 * (fine - .5) * 2 + .14 * np.sign(np.sin(y / 9 * 3.14)))[..., None], grassy * .8 * land)
# built things: roads, streets, roofs
im = Image.new('RGB', (W, W)); d = ImageDraw.Draw(im); px = (X1 - X0) / W; P = lambda p: ((p[0] - X0) / px, (Y1 - p[1]) / px); lamps, bridge = [], []
def road(pts, w, rgb, step=0, kind='s'):
    d.line([P(p) for p in pts], fill=rgb, width=w, joint='curve')
    if step:
        for a, b in zip(pts, pts[1:]):
            L = math.dist(a, b)
            for i in range(int(L / step)): t = i * step / L; lamps.append([round(a[0] + (b[0] - a[0]) * t), round(a[1] + (b[1] - a[1]) * t), 9, kind])
def curve(pts, n=14):
    o = []
    for i in range(len(pts) - 1):
        p0, p1, p2, p3 = pts[max(i - 1, 0)], pts[i], pts[i + 1], pts[min(i + 2, len(pts) - 1)]
        for k in range(n): t = k / n; o.append(tuple(.5 * (2 * p1[j] + (p2[j] - p0[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t * t + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * t ** 3) for j in (0, 1)))
    return o + [pts[-1]]
R = np.random.default_rng(12); AS, CON = (118, 0, 0), (0, 0, 200)
main_road = curve([(-88, 60), (-420, 330), (-1100, 420), (-2000, 700), (-2950, 1500), (-3700, 1350), (-5700, 1050), (-7350, 1250), (-9000, 700), (-13000, 1500)]); road(main_road, 4, AS, 62)
for r_ in ([(-3700, 1350), (-3350, 300), (-3700, -700), (-3500, -2300), (-3900, -4200)], [(-7350, 1250), (-8000, -900), (-8600, -3300), (-9100, -8000)], [(-7350, 1250), (-8700, 2900), (-10300, 4300), (-11600, 8000)], [(-8600, -3300), (-7300, -4700), (-6100, -5600), (-5900, -8000)], [(-420, 330), (-560, 0), (-900, -130), (-3600, -130)], [(-640, -260), (-1700, -330), (-3650, -300)]): road(curve(r_), 2, AS, 260 if r_[0][0] < -2000 else 130)
for tx, ty, tr, ta in TOWNS:
    ca, sa = math.cos(ta), math.sin(ta); n = int(tr / 95)
    for i in range(-n, n + 1):
        for (ax, ay) in ((1, 0), (0, 1)):
            L = math.sqrt(max(tr * tr - (i * 95) ** 2, 0)) * R.uniform(.6, 1.05); pq = lambda u, v: (tx + u * ca - v * sa, ty + u * sa + v * ca); a, b = ((-L, i * 95), (L, i * 95)) if ax else ((i * 95 * 1.6, -L), (i * 95 * 1.6, L)); road([pq(*a), pq(*b)], 2, AS, 48 if tr > 300 else 40)
    for i in range(int(tr * tr / 1150)):
        a = R.random() * 6.283; r = tr * R.random() ** .62 * (.55 + .30 * math.sin(a * 3 + tx) + .22 * math.sin(a * 5 + ty) + .25); u, v = r * math.cos(a), r * math.sin(a); big_ = R.random() < .08 * (r < tr * .5) + .015; w, e = (R.uniform(18, 44), R.uniform(14, 30)) if big_ else (R.uniform(9, 15), R.uniform(7, 11)); q = [pq(u + a_ * w / 2, v + b_ * e / 2) for a_, b_ in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; d.polygon([P(z) for z in q], fill=(0, int(R.uniform(70, 255)), 0))
        if R.random() < .33: lamps.append([round(q[0][0]), round(q[0][1]), 5, 'w'])
for bx, by, w, e in ((-5880, 1180, 60, 200), (-3380, -2100, 120, 60), (-2200, 640, 70, 45), (-2090, 640, 60, 40), (-1500, 470, 80, 50)): d.polygon([P(z) for z in ((bx, by), (bx + w, by), (bx + w, by + e), (bx, by + e))], fill=(0, 190, 0)); lamps.append([bx, by, 14, 'c'])
B = np.asarray(im, np.float32) / 255; C = mix(C, col(.062, .060, .058), (B[..., 0] > .2).astype(np.float32) * .9); rf = B[..., 1]; ro = (rf > .1); C = np.where(ro[..., None], np.stack([.10 + .30 * rf, .09 + .27 * rf * (.8 + .2 * rf), .08 + .24 * rf], -1), C); built = (B.max(-1) > .1); wood *= ~built
causeway = (B[..., 0] > .2) & (s < 0); s = np.where(causeway, 6, s)
print("paint", flush=True); C, s, wood = (a.astype(np.float32) for a in (C, s, wood)); fc = fx = fy = B = pond = quiet = None
# trees standing alone, painted as crowns with their shadow side, and the light of the last sun (azimuth -48, 2.6 degrees up) over ground, canopy and roofs
wood = np.clip(wood, 0, 1); lone = (crown > .74) * ss(.45, .6, fine) * land * f * (1 - ag) * (1 - ocean) * ~built * ss(30, 60, s) * (1 - marsh); tree = np.clip(np.maximum(wood, lone), 0, 1)
H = h + tree * (5 + 9 * crown) + ro * (5 + 6 * rf); az, el = math.radians(-48), math.radians(2.6); sx, sy = math.sin(az), math.cos(az)
gy, gx = np.gradient(H, px); gy = -gy; ndl = (-gx * sx * math.cos(el) - gy * sy * math.cos(el) + math.sin(el)) / np.sqrt(1 + gx * gx + gy * gy)
sh = np.zeros((W, W), np.float32); Hs = H.astype(np.float32)
for k in list(range(1, 14)) + [17, 22, 29, 38, 50, 66, 88, 116, 150]:
    dx, dy = int(round(sx * k)), int(round(-sy * k)); q = np.roll(Hs, (-dy, -dx), (0, 1)); sh = np.maximum(sh, q - math.tan(el) * k * px)
vis = ss(3.5, -.5, sh - Hs); L = np.clip(ndl, 0, 1) * vis; print('light', L.mean(), np.percentile(L, 99), flush=True); L = np.clip(L * 2.0, 0, 1) ** .5
col_ = np.clip(C * (.80 + .40 * fine[..., None]), 0, 1); srgb = lambda a: (np.clip(np.where(a <= .0031308, a * 12.92, 1.055 * np.maximum(a, 1e-6) ** (1 / 2.4) - .055), 0, 1) * 255 + .5).astype(np.uint8)
Image.fromarray(srgb(col_ * 1.6)).save(OUT + 'land_c.webp', quality=74, method=5)   # stored 1.6 x brighter, divided again in the shader
D = np.stack([tree, L, np.clip((s + 200) / 300, 0, 1)], -1); Image.fromarray((D * 255 + .5).astype(np.uint8)).save(OUT + 'land_d.webp', quality=80, method=5)
hm = np.clip(np.asarray(Image.fromarray(np.where(s < 0, np.minimum(h, 0), h).astype(np.float32)).resize((512, 512), Image.BOX)), 0, 510); Image.fromarray((np.sqrt(hm / 510) * 255 + .5).astype(np.uint8)).convert('RGB').save(OUT + 'land_h.webp', quality=95, method=5)
# standing trees near the runway: positions for sprites
T = []; pts = R.uniform([-4300, -1500], [330, 1000], (60000, 2)); 
for a, b in pts:
    i, j = int((Y1 - b) / px), int((a - X0) / px); t = tree[i, j]
    if s[i, j] < 14 or f[i, j] < .5 or built[i, j]: continue
    if R.random() < t * .9 + (.02 if s[i, j] > 40 else 0): T.append([round(float(a), 1), round(float(b), 1), round(float(R.uniform(4.5, 11) if t > .3 else R.uniform(1.6, 6)), 1), int(R.integers(0, 6) if R.random() < .8 else R.integers(6, 8))])
    if len(T) >= 9000: break
keep = [l for l in lamps if 0 <= int((Y1 - l[1]) / px) < W and 0 <= int((l[0] - X0) / px) < W and (s[int((Y1 - l[1]) / px), int((l[0] - X0) / px)] > 0)]
json.dump({'trees': T, 'lamps': [[l[0], l[1], l[2], 'swc'.index(l[3])] for l in keep]}, open(OUT + 'land.json', 'w'), separators=(',', ':')); print(len(T), len(keep))
# sprites: 8 crowns, rg = normal, b = depth shade, a = cover
S = 256; A = np.zeros((S * 2, S * 4, 4), np.float32); yy, xx = np.mgrid[0:S, 0:S]
for k in range(8):
    r = np.random.default_rng(100 + k); a = np.zeros((S, S)); nx = np.zeros((S, S)); ny = np.zeros((S, S)); z = np.full((S, S), -9.); sd = np.zeros((S, S)); leaves = []
    if k < 6:
        sp = .30 + .07 * (k % 3); lob = [(0, .60, 0, .33), (-sp * .8, .52, .1, .26), (sp * .8, .55, .1, .25)] + [(r.uniform(-1, 1) * (sp + .26), r.uniform(.40, .74) , r.uniform(-.3, .4), r.uniform(.13, .23)) for _ in range(8 + k)]; lob += [(r.uniform(-.35, .35), r.uniform(.70, .84), r.uniform(-.2, .2), r.uniform(.10, .16)) for _ in range(4)]
        for i in range(5200):
            l = lob[r.integers(len(lob))]; v = r.normal(size=3); v /= np.linalg.norm(v); rr = l[3] * r.uniform(.75, 1.08); leaves.append((l[0] + v[0] * rr, l[1] + v[1] * rr * .8, l[2] + v[2] * rr, r.uniform(.012, .03), v[0] * .8 + l[0] * .5, v[1] * .8 + (l[1] - .5), l[2] + v[2]))
        for t in range(60): u = t / 60; leaves.append((.02 * math.sin(u * 5 + k), u * .5, -.6, .018 * (1.5 - u), 0, 0, -.5))
    else:
        for t in range(90): u = t / 90; leaves.append((.10 * math.sin(u * 1.6 + k) , u * .74, 0, .016, 0, 0, 0))
        tx, ty_ = .10 * math.sin(1.6 + k), .74
        for fr in range(44):
            an, lift = r.uniform(0, 6.283), r.uniform(-.2, 1.1)
            for t in range(46): u = t / 46; rad = .42 * u; px_, py_ = tx + math.cos(an) * rad, ty_ + lift * .30 * u - .42 * u * u * (1.2 - .5 * lift); leaves.append((px_, py_, math.sin(an) * rad, .034 * (1 - u) ** .5 + .006, math.cos(an) * .6, .5 - u, math.sin(an) * rad))
    for (lx, ly, lz, q, n1, n2, dz) in leaves:
        cx, cy, qr = (lx * .5 + .5) * S, S - 6 - ly * (S - 14), q * S * .62; x0, x1, y0, y1 = max(int(cx - qr - 1), 0), min(int(cx + qr + 2), S), max(int(cy - qr - 1), 0), min(int(cy + qr + 2), S)
        if x1 <= x0 or y1 <= y0: continue
        sl = (slice(y0, y1), slice(x0, x1)); m = ((xx[sl] - cx) ** 2 + ((yy[sl] - cy) * 1.25) ** 2 < qr * qr) & (lz > z[sl]); z[sl] = np.where(m, lz, z[sl]); nx[sl] = np.where(m, np.clip(n1 + r.normal() * .25, -1, 1), nx[sl]); ny[sl] = np.where(m, np.clip(n2 + r.normal() * .25, -1, 1), ny[sl]); sd[sl] = np.where(m, np.clip(.55 + .35 * dz + .25 * (ly - .5) + r.normal() * .1, .12, 1), sd[sl]); a[sl] = np.where(m, 1, a[sl])
    o = (slice((k // 4) * S, (k // 4 + 1) * S), slice((k % 4) * S, (k % 4 + 1) * S)); A[o] = np.stack([np.where(a > 0, nx * .5 + .5, .5), np.where(a > 0, ny * .5 + .5, .6), np.where(a > 0, sd, .4), a], -1)
Image.fromarray((A * 255).astype(np.uint8), 'RGBA').save(OUT + 'land_trees.webp', quality=88, method=5, exact=True)
for f_ in ('land_c.webp', 'land_d.webp', 'land_h.webp', 'land_trees.webp', 'land.json'): print(f_, os.path.getsize(OUT + f_) // 1024, 'KB')
