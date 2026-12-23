"""Mars terrain data. World: three.js x (east), z (south). Near map 1601 x 1601 at 1 m over +-800, far map 1024 at 16 m over +-8 km.
Writes assets/sets/mars_height.bin.gz, mars_far.bin.gz (delta coded uint16), mars_s1/s2/dens.webp, mars_det0/1.bin and, for mars_cliffs.py and mars_masks.py, $LOM_TMP/walls.npz
    OUT=/tmp/x LOM_TMP=/tmp/mars uv run --with numpy --with scipy --with pillow python tools/bl/mars_terrain.py"""
import numpy as np, gzip, json, os
from scipy.ndimage import gaussian_filter as gf, map_coordinates as mc, zoom, distance_transform_edt as edt, sobel
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); OUT = os.environ.get('OUT', ROOT + '/assets/sets') + '/'; TMP = os.environ.get('LOM_TMP', '/tmp/mars') + '/'; os.makedirs(TMP, exist_ok=True) # 23 Dec 2026: run on this Mac it gives the shipped heights within 21 cm at worst (erosion differs in the last digits), so keep the shipped mars_height.bin
rng = np.random.default_rng(71)
SUN = np.array([-0.94, 0.34]); SUN /= np.linalg.norm(SUN)

def vnoise(x, y, seed):
    """gradient noise, any coordinates"""
    r = np.random.default_rng(seed); a = r.random((256, 256)) * 2 * np.pi; gx, gy = np.cos(a), np.sin(a)
    i, j = np.floor(x).astype(int), np.floor(y).astype(int); u, v = x - i, y - j; fu, fv = u * u * u * (u * (u * 6 - 15) + 10), v * v * v * (v * (v * 6 - 15) + 10)
    def g(di, dj): I, J = (i + di) & 255, (j + dj) & 255; return gx[I, J] * (u - di) + gy[I, J] * (v - dj)
    return ((g(0, 0) * (1 - fu) + g(1, 0) * fu) * (1 - fv) + (g(0, 1) * (1 - fu) + g(1, 1) * fu) * fv) * 1.5
def fbm(x, y, oct, seed, gain=.5, ridged=False):
    s = 0; a = 1; n = 0
    for o in range(oct):
        v = vnoise(x * 2 ** o + o * 17.3, y * 2 ** o + o * 9.1, seed + o); s = s + a * (1 - 2 * abs(v) if ridged else v); n += a; a *= gain
    return s / n
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
lerp = lambda a, b, t: a + (b - a) * t

def erode(h, n=60000, steps=50, cell=1.0, rate=.3, dep=.25, evap=.02, mask=None, seed=0, batches=6, blur=.6):
    """many droplets moved together"""
    r = np.random.default_rng(seed); H, W = h.shape; h = h.copy(); h0 = h.copy()
    if mask is not None: idx = np.flatnonzero(mask.ravel() > .3)
    for b in range(batches):
        m = n // batches
        if mask is not None: q = r.choice(idx, m); py, px = (q // W).astype(float), (q % W).astype(float)
        else: py, px = r.random(m) * (H - 3) + 1, r.random(m) * (W - 3) + 1
        dx = np.zeros(m); dy = np.zeros(m); v = np.ones(m); w = np.ones(m); s = np.zeros(m); alive = np.ones(m, bool)
        for t in range(steps):
            ix, iy = px.astype(int), py.astype(int); fx, fy = px - ix, py - iy
            a, bb, c, d = h[iy, ix], h[iy, ix + 1], h[iy + 1, ix], h[iy + 1, ix + 1]
            gx = (bb - a) * (1 - fy) + (d - c) * fy; gy = (c - a) * (1 - fx) + (d - bb) * fx; hh = a * (1 - fx) * (1 - fy) + bb * fx * (1 - fy) + c * (1 - fx) * fy + d * fx * fy
            dx = dx * .25 - gx * .75; dy = dy * .25 - gy * .75; L = np.hypot(dx, dy) + 1e-9; dx /= L; dy /= L
            nx, ny = np.clip(px + dx, 1, W - 3), np.clip(py + dy, 1, H - 3); jx, jy = nx.astype(int), ny.astype(int); gx_, gy_ = nx - jx, ny - jy
            h2 = h[jy, jx] * (1 - gx_) * (1 - gy_) + h[jy, jx + 1] * gx_ * (1 - gy_) + h[jy + 1, jx] * (1 - gx_) * gy_ + h[jy + 1, jx + 1] * gx_ * gy_
            dh = h2 - hh; cap = np.maximum(-dh, .003 * cell) * v * w * 3; amt = np.where(dh > 0, -np.minimum(dh, s), np.where(s > cap, -(s - cap) * dep, np.minimum((cap - s) * rate, np.maximum(-dh, 0) * .6)))
            amt = np.where(alive, amt, 0)
            dl = np.zeros_like(h)
            for ox, oy, k in ((ix, iy, (1 - fx) * (1 - fy)), (ix + 1, iy, fx * (1 - fy)), (ix, iy + 1, (1 - fx) * fy), (ix + 1, iy + 1, fx * fy)): np.subtract.at(dl, (oy, ox), amt * k)
            h += np.clip(dl, -.02 * cell, .02 * cell); h = np.clip(h, h0 - 3.5 * cell, h0 + 1.6 * cell)
            s += amt; v = np.sqrt(np.maximum(v * v - dh / cell * .6, .05)); v = np.minimum(v, 3); w *= 1 - evap; px, py = nx, ny
    return gf(h, blur) if blur else h

def strata(e, seed, n=9, hard=.65):
    """turn a smooth 0..1 rise into ledges of uneven thickness"""
    r = np.random.default_rng(seed); t = np.sort(r.random(n - 1)); lv = np.concatenate([[0], t, [1]]); k = np.clip(np.searchsorted(lv, np.clip(e, 0, .9999), 'right') - 1, 0, n - 1)
    a, b = lv[k], lv[k + 1]; f = (np.clip(e, 0, 1) - a) / (b - a + 1e-6); return lerp(e, a + (b - a) * ss(.45, .95, f), hard)

# ------------------------------------------------------------------ far map: floor of an old crater, rim 6 km out, layered mountain to the north-east
def far_map():
    n = 1024; c = (np.arange(n) - n / 2 + .5) * 16; X, Z = np.meshgrid(c, c); R = np.hypot(X, Z); A = np.arctan2(Z, X)
    wob = fbm(np.cos(A) * 2.2 + 5, np.sin(A) * 2.2 + 5, 4, 3); r = R / (6000 + 900 * wob)
    rid = fbm(X / 1900, Z / 1900, 7, 11, .52, True); base = fbm(X / 1500, Z / 1500, 6, 21) * 26 + 6
    rim = ss(.62, 1.0, r) * (1 - .35 * ss(1.05, 1.4, r)); h = base + rim ** 1.6 * (430 + 300 * wob + 380 * (rid - .2))
    d = np.hypot((X - 3900) / 1.5, (Z + 3500)) + 520 * fbm(X / 1100, Z / 1100, 5, 31); e = np.clip(1 - d / 2500, 0, 1); h += strata(e ** 1.15, 4, 12, .5) * 820
    for x, z, rad, ht, s in ((-1500, -2100, 420, 130, 1), (-2300, -1300, 330, 105, 2), (1700, -1500, 380, 120, 3), (2300, 900, 420, 85, 5), (-2100, 1500, 520, 90, 6), (900, -2600, 300, 150, 7), (-900, -3000, 360, 120, 8)):
        d = np.hypot(X - x, (Z - z) * 1.25) + 190 * fbm(X / 300, Z / 300, 5, 40 + s); e = 1 - ss(rad * .35, rad * 1.5, d); h += strata(e, s, 7, .7) * ht
    m = ss(700, 1300, R); h = erode(h, 260000, 55, 16, .25, .2, seed=5, blur=.55); return h, X, Z
far, FX, FZ = far_map()

# ------------------------------------------------------------------ near map
N = 1601; c = np.arange(N) - 800.; X, Z = np.meshgrid(c, c)
farN = mc(far, [(Z / 16 + 512 - .5), (X / 16 + 512 - .5)], order=3)
edge = ss(620, 800, np.maximum(abs(X), abs(Z)))
h = fbm(X / 330, Z / 330, 3, 101) * 9 + fbm(X / 70, Z / 70, 4, 111) * 1.7 + fbm(X / 14, Z / 14, 4, 121) * .34
bed = np.zeros_like(h); dune = np.zeros_like(h)

WALLS = {}
def signed(inside, sm=1.6): return gf(edt(inside) - edt(~inside), sm)
def mesa(cx, cz, rad, ht, seed, sx=1., rot=0.):
    """talus apron only; the wall itself is real block geometry (mars_cliffs.py) and the heights rise hidden behind it"""
    global h, bed
    dx, dz = X - cx, Z - cz; ca, sa = np.cos(rot), np.sin(rot); u, v = (dx * ca + dz * sa) / sx, -dx * sa + dz * ca
    d = np.hypot(u, v) + rad * .50 * fbm(X / (rad * .8), Z / (rad * .8), 4, seed) + rad * .20 * fbm(X / (rad * .28), Z / (rad * .28), 3, seed + 9, .5, True)
    R0 = rad * .80; tal = np.clip(1 - (d - R0) / (rad * .85), 0, 1) ** 2.1 * .36 * (1 + .35 * fbm(X / 30, Z / 30, 3, seed + 3))
    t = signed(d < R0); h += tal * ht; base = float(np.median(h[np.abs(t) < 1])); WALLS['m%d' % len(WALLS)] = dict(kind='mesa', t=t, base=base, top=base + ht * .64, seed=seed, c=(cx, cz)); return np.clip(1 - (d - R0) / (rad * .85), 0, 1)
mask = mesa(345, -190, 105, 66, 7, 1.35, .5) + mesa(-470, -470, 150, 96, 13, 1.5, -.4) + mesa(150, -640, 90, 40, 17, 1.6, .1) + mesa(560, 330, 80, 34, 23, 1.3, 1.) + mesa(-650, 250, 90, 46, 29, 1.2, .3)
h = erode(h, 150000, 45, 1, .22, .25, mask=(mask > .03).astype(float), seed=9, batches=5, blur=1.3)
for w_ in WALLS.values(): t = w_['t']; h = np.where(t > 2, lerp(h, w_['top'] + .4 + 1.8 * ss(18, 60, t) + 1.1 * fbm(X / 24, Z / 24, 4, w_['seed'] + 5), ss(3, 13, t)), h)
top_m = np.maximum.reduce([ss(6, 12, w_['t']) for w_ in WALLS.values()])

def crater(cx, cz, r, depth, rim, seed):
    global h, bed
    A = np.arctan2(Z - cz, X - cx); big = r > 60; ca, sa = np.cos(A), np.sin(A)
    d = np.hypot(X - cx, Z - cz) * (1 + (.20 if big else .13) * fbm((X - cx) / r + seed, (Z - cz) / r, 4 if big else 3, seed)) / r
    # the rim is high here and nearly gone there, with slumps and gullies cut back into it
    lift = 1 + (1.5 * fbm(ca * 1.6 + seed, sa * 1.6, 3, seed + 5) + .5 * fbm(X / 26, Z / 26, 3, seed + 6)) if big else 1 + .5 * fbm(X / 11, Z / 11, 4, seed + 5)
    wa = A + .5 * fbm(X / 40, Z / 40, 3, seed + 8); gul = np.clip(fbm(np.cos(wa) * 3.1 + seed, np.sin(wa) * 3.1, 2, seed + 7, .5, True), 0, 1) if big else 0
    dd = np.clip(d + (gul * .028 * ss(.35, .8, d) * (1 - ss(.95, 1.15, d)) if big else 0), 0, 9)
    ins = -depth * (1 - np.clip(dd, 0, 1) ** (2.0 if big else 2.4)); out = rim * np.where(dd < 1, dd ** (4.5 if big else 6), np.exp(-(dd - 1) * (3.0 if big else 3.6))) * np.clip(lift, .25, 2)
    h += np.where(d < 1, np.maximum(ins, -depth * .82 + fbm(X / 26, Z / 26, 3, seed + 2) * 1.4), 0) + out; bed = np.maximum(bed, (.0 if big else .85) * ss(.72, .9, d) * (1 - ss(.98, 1.08, d)) * (r > 20)); return d
cr = crater(-330, 60, 105, 23, 9.5, 51)
h = erode(h, 60000, 40, 1, .25, .25, mask=((cr > .35) & (cr < 1.5)).astype(float), seed=31, batches=4, blur=.9)
for x, z, r, s in ((120, 190, 13, 1), (-90, 10, 9, 2), (260, 60, 22, 3), (-170, -250, 28, 4), (330, 420, 34, 5), (180, 480, 17, 6), (-60, 520, 24, 7), (95, 20, 7, 8), (-250, 215, 8, 9), (-20, -170, 11, 10)): crater(x, z, r, r * .19, r * .055, 60 + s)

# dunes: south-west field, barchanoid ridges, steep lee side down-wind (wind towards +x -z)
dm = ss(-.15, .35, 1 - np.hypot((X + 330) / 260, (Z - 370) / 190) + .3 * fbm(X / 90, Z / 90, 3, 77)); dm *= 1 - .9 * ss(1.35, 1.0, cr)
w = X * .86 - Z * .5 + 17 * fbm(X / 85, Z / 85, 3, 81) + 5 * fbm(X / 30, Z / 30, 3, 82); ph = (w / 46) % 1; prof = np.where(ph < .78, ss(0, .78, ph) , 1 - ((ph - .78) / .22)) ; amp = np.clip(.62 + .8 * fbm(X / 75 + 3, Z / 75, 2, 84), .12, 1.2)
prof = np.where(ph < .74, (1 - np.cos(np.pi * ph / .74)) / 2, 1 - ss(.74, .99, ph)); h += dm * (gf(prof, .8) * amp * 6.8 + 1.0); dune = dm.copy()
dm2 = ss(.1, .6, fbm(X / 60, Z / 60, 3, 91) + .12) * (1 - ss(.02, .15, mask)) * .7; h += dm2 * .35 * fbm(X / 7, Z / 7, 2, 92); dune = np.maximum(dune, dm2)

# skylight collapse with a ramp on its south side, portal in the north wall (z = -345)
PX, PZ = 60., -290.
a = np.arctan2(Z - PZ, X - PX); rr = np.hypot(X - PX, (Z - PZ) * 1.12) * (1 + .10 * fbm(np.cos(a) * 2 + 3, np.sin(a) * 2, 4, 95) + .05 * fbm(X / 14, Z / 14, 4, 96))
rimh = gf(h, 25)[int(PZ - 30 + 800), int(PX + 800)]; FLOOR = -13.
h_pre = h + 1.6 * np.exp(-((rr - 78) / 11) ** 2); pit = 1 - ss(70, 76, rr); pit = strata(pit, 97, 5, .75); lvl = np.where(rr < 95, lerp(gf(h, 6), h, .5), h); h = lerp(h, FLOOR + fbm(X / 16, Z / 16, 4, 98) * .5 + 5.2 * ss(46, 66, rr) * (1 + .5 * fbm(X / 9, Z / 9, 3, 99)), pit); h += 1.6 * np.exp(-((rr - 78) / 11) ** 2)
top = ss(40, 10, abs(X - PX)) * ss(-343, -349, Z) * (1 - ss(-372, -400, Z) * 0); h = np.maximum(h, lerp(h, 3.5 + fbm(X / 20, Z / 20, 3, 100) * 1.2, top * ss(-420, -395, Z)))

# road spline, field plateau, sites
road = np.array([(12, 268), (4, 236), (-22, 190), (-44, 135), (-45, 70), (-18, 10), (24, -48), (44, -110), (52, -165), (58, -215), (60, -262), (60, -330)], float)
def spline(P, n=40):
    Q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); o = []
    for i in range(1, len(Q) - 2):
        t = np.linspace(0, 1, n, endpoint=False)[:, None]; p0, p1, p2, p3 = Q[i - 1:i + 3]; o.append(.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t ** 2 + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
    return np.vstack(o + [P[-1:]])
def flat(cx, cz, r0, r1, y, sx=1.):
    global h; k = 1 - ss(r0, r1, np.hypot((X - cx) / sx, Z - cz)); h = lerp(h, y + (h - gf(h, 5)) * .25, k); return k
plate = flat(0, 305, 95, 170, 0., 1.25)
SITES = dict(twin=(150, 92), wreck=(-168, 128), drill=(214, -70), mast=(-128, -128), crest=(-205, 322))
for k, r in (('twin', 24), ('wreck', 9), ('drill', 24), ('mast', 10)): x, z = SITES[k]; flat(x, z, r * .55, r * 1.7, float(gf(h, 8)[int(z + 800), int(x + 800)]) + (3 if k == 'mast' else 0))
S = spline(road); m = np.ones_like(h, bool); m[np.clip((S[:, 1] + 800).round().astype(int), 0, N - 1), np.clip((S[:, 0] + 800).round().astype(int), 0, N - 1)] = False; dist, ix = edt(m, return_indices=True)
ys = mc(gf(h, 7), [S[:, 1] + 800, S[:, 0] + 800], order=1); zc = S[:, 1]; ramp = lerp(0., 1., ss(-168, -258, zc)); y0 = ys[np.argmin(abs(zc + 165))]; ys = np.where(zc < -165, lerp(y0, FLOOR, ramp), ys); ys = np.convolve(np.pad(ys, 14, 'edge'), np.ones(29) / 29, 'valid')
ymap = np.zeros_like(h); si, sj = np.clip((S[:, 1] + 800).round().astype(int), 0, N - 1), np.clip((S[:, 0] + 800).round().astype(int), 0, N - 1); ymap[si, sj] = ys; yr = gf(ymap[ix[0], ix[1]], 2)
rk = 1 - ss(4.2, 13 , dist); deep = ss(-160, -200, Z); rk = np.maximum(rk, (1 - ss(6, 17, dist)) * deep); h = lerp(h, yr + (h - gf(h, 4)) * .3, rk)
fl = (1 - ss(10, 22, abs(X - PX))) * ss(-352, -347, Z) * ss(-300, -318, Z); h = lerp(h, FLOOR, fl * (Z > -346))
edge_n = 1.6 * fbm(X / 9, Z / 9, 3, 303) + 2.5 * fbm(X / 28, Z / 28, 2, 304)
void = (rr + edge_n < 65) | ((dist + edge_n < 10.5) & (Z < -188) & (Z > -300)); t_pit = signed(~void, 1.1); surf = np.where(rr < 95, lerp(gf(h_pre, 3), h_pre, .6), h_pre)
portal = (1 - ss(15, 19, abs(X - PX))) * (Z < -328); zone = ss(-186, -200, Z) * np.maximum(1 - ss(90, 95, rr), 1 - ss(24, 32, dist)) * (1 - portal)
h = lerp(h, np.where(t_pit > 0, lerp(np.minimum(h, surf), surf, ss(1.5, 6.5, t_pit)), h + 1.5 * ss(-5, 0, t_pit) * (dist > 5)), zone)
WALLS['pit'] = dict(kind='pit', t=t_pit, base=FLOOR - 1, top=12., seed=97, c=(60, -270), surf=gf(surf, 1), portal=portal, zone=zone)
h = np.where((abs(X - PX) < 9) & (Z <= -344) & (Z > -362), FLOOR, h)  # hall behind the door
h = lerp(h, farN, edge); bed *= 1 - edge * .5
# far map takes the near map inside, slightly lowered: only coarse LODs ever read it there
f2 = zoom(gf(h, 5), 100 / 1601., order=1); near_on_far = mc(gf(h, 6), [np.clip(FZ + 800, 0, 1600), np.clip(FX + 800, 0, 1600)], order=1); k = 1 - ss(700, 800, np.maximum(abs(FX), abs(FZ))); far = lerp(far, near_on_far, k)

# ------------------------------------------------------------------ masks
gx, gz = np.gradient(gf(h, .8))[1], np.gradient(gf(h, .8))[0]; slope = np.hypot(gx, gz)
np.savez(TMP + 'walls.npz', h=h.astype(np.float32), cr=cr.astype(np.float32), dist=dist.astype(np.float32), mask=mask.astype(np.float32), **{k + '_' + a: (np.asarray(b, np.float32) if a in ('t', 'surf', 'portal', 'zone') else np.array(b)) for k, w_ in WALLS.items() for a, b in w_.items()})
nz = fbm(X / 42, Z / 42, 5, 201); nz2 = fbm(X / 11, Z / 11, 4, 202)
slabs = ss(.12, .34, fbm(X / 85, Z / 85, 4, 210) + .12 * nz2) * (1 - dune) * (1 - ss(.05, .2, mask)) ; rock = np.clip(np.maximum.reduce([bed * ss(.25, .6, slope), ss(.62, .95, slope) * (1 - dune) * (1 - ss(-2, 2, t_pit) * (t_pit < 12)), slabs * .75]), 0, 1)
gravel = np.clip(ss(-.1, .4, nz + .4 * nz2) + ss(.02, .2, mask) * .7 + np.exp(-((cr - 1.05) / .3) ** 2) * .7 + np.exp(-((rr - 80) / 22) ** 2) * .5, 0, 1) * (1 - dune * .9)
clear = np.maximum.reduce([1 - ss(3.2, 6.5, dist), plate * .0]); ripple = np.clip(dune * (1 - ss(.27, .42, slope)), 0, 1) * (1 - clear)
def sky_hor():
    d2 = h.copy(); H = np.full_like(h, -.05); st = 1.5
    for i in range(1, 90):
        L = st; st *= 1.06; st += .6
        if L > 780: break
        s = mc(h, [np.clip(Z + SUN[1] * L + 800, 0, 1600), np.clip(X + SUN[0] * L + 800, 0, 1600)], order=1); H = np.maximum(H, (s - h) / L)
    return np.arctan(H)
hor = sky_hor(); ao = np.zeros_like(h)
for q in range(10):
    t = q * 2 * np.pi / 10; H = np.zeros_like(h)
    for L in (1.5, 3, 6, 12, 24, 48, 90): H = np.maximum(H, (mc(h, [np.clip(Z + np.sin(t) * L + 800, 0, 1600), np.clip(X + np.cos(t) * L + 800, 0, 1600)], order=1) - h) / L)
    ao += 1 / (1 + H * H)
ao /= 10
dens = np.clip(.42 + .62 * gravel + .5 * slabs - dune * 1.1, 0, 1) * (.45 + .8 * ss(-.35, .5, fbm(X / 24, Z / 24, 4, 220))); dens = np.clip(dens + .5 * np.exp(-((t_pit + 5) / 4) ** 2) + ss(.10, .30, mask) * .45 * (slope < .75) * (1 - top_m * .6) + ss(.55, .95, mask) * (1 - top_m) * .35 + np.exp(-((rr - 58) / 9) ** 2) * .8 + .6 * np.exp(-((cr - 1.03) / .16) ** 2), 0, 1); dens *= ss(4.5, 9, dist); dens *= 1 - .93 * (1 - ss(100, 135, np.hypot(X / 1.25, Z - 305)))
for k, r in (('twin', 13), ('drill', 12), ('mast', 7)): x, z = SITES[k]; dens *= ss(r, r * 1.5, np.hypot(X - x, Z - z))
dens *= 1 - (abs(X - PX) < 20) * (Z < -318) * (Z > -365)
road_m = 1 - ss(2.2, 6.0, dist + 1.2 * nz2)
u8 = lambda a: np.clip(a * 255 + .5, 0, 255).astype(np.uint8)
Image.fromarray(np.dstack([u8(rock), u8(gravel), u8(ripple)])).save(OUT + 'mars_s1.webp', quality=88, method=4)
Image.fromarray(np.dstack([u8(road_m), u8(ao), u8(np.clip(hor / .8, 0, 1))])).save(OUT + 'mars_s2.webp', quality=90, method=4)
Image.fromarray(u8(dens)[::2, ::2]).save(OUT + 'mars_dens.webp', quality=85)
def pack(a, f):
    lo, hi = float(a.min()), float(a.max()); q = np.round((a - lo) / (hi - lo) * 65535).astype(np.uint16); d = np.diff(q.astype(np.int32), axis=1, prepend=0).astype(np.uint16); b = d.tobytes(); by = np.frombuffer(b, np.uint8).reshape(-1, 2); gzip.open(OUT + f, 'wb', 9).write(by[:, 0].tobytes() + by[:, 1].tobytes()); return [lo, hi]
meta = dict(near=pack(h, 'mars_height.bin'), far=pack(far, 'mars_far.bin'), road=[[round(float(a), 2), round(float(b), 2)] for a, b in S[::8]], sites=SITES, floor=FLOOR, portal=[PX, FLOOR, -345.])
y = lambda x, z: round(float(h[int(z + 800), int(x + 800)]), 2); print({k: y(*v) for k, v in SITES.items()}, 'gate', y(60, -335), y(60, -300), y(60, -250), y(60, -200), 'top', y(60, -355 - 10), 'range', h.min(), h.max(), far.max())

# ------------------------------------------------------------------ tiling detail relief, 32 m, 1024 px: ripples and hummocks
n = 1024; f = np.fft.fftfreq(n, 32 / n); FXX, FZZ = np.meshgrid(f, f); K = np.hypot(FXX, FZZ) + 1e-9; ang = np.arctan2(FZZ, FXX); W = np.fft.fft2(rng.standard_normal((n, n)))
def band(k0, bw, th=None, tw=.3):
    g = np.exp(-(np.log(K / k0) / bw) ** 2)
    if th is not None: d = np.abs(np.angle(np.exp(1j * 2 * (ang - th)))) / 2; g = g * np.exp(-(d / tw) ** 2)
    z = np.real(np.fft.ifft2(W * g)); return z / z.std()
g = np.exp(-(np.log(K / .95) / .20) ** 2) * np.exp(-(np.abs(np.angle(np.exp(1j * 2 * (ang + .45)))) / 2 / .27) ** 2) * ((FXX * np.cos(.45) - FZZ * np.sin(.45)) > 0); zc_ = np.fft.ifft2(W * g); phs = np.angle(zc_); am = np.abs(zc_); am = np.clip(am / am.mean(), .25, 1.5)
rp = np.where((p := (phs / (2 * np.pi)) % 1) < .7, (p / .7) ** 1.5, 1 - ss(.7, 1., p)); rip = gf(rp, 1.1, mode='wrap') * am * .062
hum = band(.5, .5) * .017 + band(1.8, .5) * .0065 + band(6, .5) * .0010
D = np.stack([rip, hum]).astype(np.float32); meta['detail'] = [pack(rip, 'mars_det0.bin'), pack(hum, 'mars_det1.bin')]

json.dump(meta, open(OUT + 'mars_meta.json', 'w')) # the surface layers are made by mars_layers.py, the look masks by mars_masks.py
# contact sheet for looking
L = np.array([-.75, .35, .55]); L /= np.linalg.norm(L)
def shade(a, cell): gz_, gx_ = np.gradient(a, cell); q = np.sqrt(gx_ ** 2 + gz_ ** 2 + 1); return np.clip((-gx_ * SUN[0] * .9 - gz_ * SUN[1] * .9 + .45) / q, 0, 1)
Image.fromarray(np.hstack([np.asarray(Image.fromarray(u8(shade(a, s))).resize((900, 900), Image.LANCZOS)) for a, s in ((h, 1), (far, 16))])).save(TMP + 'hs.jpg'); Image.fromarray(np.hstack([u8(shade(rip, 1 / 32)), u8(shade(hum, 1 / 32))])).save(TMP + 'det.jpg')
