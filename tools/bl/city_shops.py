"""What stands behind the shop glass of Novy Rassvet. Local frame of shopfront(): x along the wall, y into the shop, z up.
Everything here goes into its own lightmap zone 'shops', so loaves and books get their own contact shadows. Pictures come from city_goods.webp."""
from city_parts import *
import city_parts as CP
H_ = np.load(ROOT + '/tools/bl/city_goods_h.npz'); G_ = json.load(open(ROOT + '/assets/sets/city_goods.json')); ART = 'paper~rough=.62'
def cellv(key, S, inset=.012):
    x, y, w, h = G_[key]; S = np.clip(np.asarray(S, float), 0, 1) * (1 - 2 * inset) + inset; return np.stack([x + S[..., 0] * w, 1 - (y + S[..., 1] * h)], -1)   # S: 0,0 = top left of the picture
def art(key, w, h, loc=(0, 0, 0), yaw=0, pitch=0, roll=0, lms=1.5, inset=.004, rep=None):
    with at(*loc, yaw=yaw, pitch=pitch, roll=roll): quad((-w / 2, 0, -h / 2), (w / 2, 0, -h / 2), (w / 2, 0, h / 2), (-w / 2, 0, h / 2), ART, lms, uv=cellv(key, [(0, 1), (1, 1), (1, 0), (0, 0)], inset))
def loaf(key, L, W, H, loc, yaw=0, n=22, deep=.012, pitch=0, roll=0, foot=.27):
    m = max(9, int(n * .7)); u, v = np.meshgrid(np.linspace(-1, 1, n), np.linspace(-1, 1, m)); D = H_[key]; tin = key.startswith('brick')
    if tin:
        t = np.maximum(np.maximum(abs(u), abs(v)), 1e-6); k = np.clip((t - .70) / .30, 0, 1); s = np.minimum(t / .78, 1) / t; hx, hy = u * s, v * s; dome = (1 - .10 * hx ** 4) * (1 - .22 * hy ** 4); z = H * np.where(k < .3, dome * (1 - .5 * k * k), dome * (1 - .045) * (1 - (k - .3) / .7)); sh = 1 - .07 * k; P = np.stack([hx * sh * L / 2, hy * sh * W / 2, z], 2); sx, sy = u, v
    else:
        sx, sy = u * np.sqrt(1 - v * v / 2), v * np.sqrt(1 - u * u / 2); r = np.maximum(np.sqrt(sx ** 2 + sy ** 2), 1e-6); th = r * 1.85; rho = np.sin(th) ** .88 / r; z = H * (np.cos(th) + foot) / (1 + foot); P = np.stack([sx * rho * L / 2, sy * rho * W / 2, z], 2)
    N = np.cross(np.gradient(P, axis=1), np.gradient(P, axis=0)); N /= np.linalg.norm(N, axis=2, keepdims=True) + 1e-9
    a, b = np.clip((sy + 1) / 2 * 63, 0, 62.99), np.clip((sx + 1) / 2 * 63, 0, 62.99); i, j = a.astype(int), b.astype(int); fa, fb = a - i, b - j; d = (D[i, j] * (1 - fb) + D[i, j + 1] * fb) * (1 - fa) + (D[i + 1, j] * (1 - fb) + D[i + 1, j + 1] * fb) * fa; P = P + N * (d * deep)[..., None]
    with at(*loc, yaw=yaw, pitch=pitch, roll=roll): grid(P, ART, lms=1.4, uv=cellv(key, np.stack([(sx + 1) / 2, (sy + 1) / 2], 2)))
def globe(r, loc):
    a, b = np.meshgrid(np.linspace(0, 2 * math.pi, 29), np.linspace(-math.pi / 2 + .01, math.pi / 2 - .01, 15)); P = np.stack([np.cos(b) * np.cos(a), np.cos(b) * np.sin(a), np.sin(b)], 2)
    with at(*loc, pitch=24): grid(P * r, ART, lms=1.4, nrm=P, uv=cellv('ryeside', np.stack([abs(a / math.pi - 1), b / math.pi + .5], 2)))
def bublik(loc, r=.05, yaw=0, pitch=0, k='crust'):
    a, b = np.meshgrid(np.linspace(0, 2 * math.pi, 19), np.linspace(0, 2 * math.pi, 9)); q = .019 * (1 + .06 * np.sin(a * 3))
    with at(*loc, yaw=yaw, pitch=pitch): grid(np.stack([(r + q * np.cos(b)) * np.cos(a), (r + q * np.cos(b)) * np.sin(a), q * np.sin(b) * .9 + .017], 2), ART, wrap=False, lms=1.2, uv=cellv(k, np.stack([abs(a / math.pi - 1), abs(b / math.pi - 1)], 2)))
def tray(x, y, z, w, d, m='metal_brushed', yaw=0):
    with at(x, y, z, yaw=yaw): bb(-w / 2, w / 2, -d / 2, d / 2, 0, .006, m, .002); [bb(a, b, c, e, .004, .026, m, .003) for a, b, c, e in ((-w / 2, w / 2, -d / 2, -d / 2 + .008), (-w / 2, w / 2, d / 2 - .008, d / 2), (-w / 2, -w / 2 + .008, -d / 2, d / 2), (w / 2 - .008, w / 2, -d / 2, d / 2))]
def pcard(key, x, y, z, w=.20, yaw=0):
    g = G_[key]; h = w * g[3] / g[2]
    with at(x, y, z, yaw=yaw): art(key, w, h, (0, 0, h / 2 + .012), pitch=-14); box((w, .003, h), (0, .004, h / 2 + .012), 'plastic@D8D2C0', 0, pitch=-14); box((.05, .05, .012), (0, .02, .006), 'metal_brushed', .003)
def basket(x, y, z, w, d, h, yaw=0):
    with at(x, y, z, yaw=yaw):
        for a, L_, o in ((0, w, d), (180, w, d), (90, d, w), (-90, d, w)):
            with at(yaw=a):
                P = [[(-L_ / 2 * s, -o / 2 * s, h * t), (0, -o / 2 * s, h * t), (L_ / 2 * s, -o / 2 * s, h * t)] for t, s in ((0, .9), (.5, .96), (1, 1.0))]; U = np.stack(np.meshgrid(np.linspace(0, min(1, L_ / .5), 3), np.linspace(1, 0, 3) * min(1, h / .2)), 2); grid(P, ART, uv=cellv('wicker', U), lms=1.4); grid(np.array(P) + [0, .012, 0], ART, flip=True, uv=cellv('wicker', U), lms=.6)
        tube([(-w / 2, -d / 2, h), (w / 2, -d / 2, h), (w / 2, d / 2, h), (-w / 2, d / 2, h), (-w / 2, -d / 2, h)], .011, 'wood_oak@C09A62', 7, .03); quad((-w / 2, -d / 2, .02), (w / 2, -d / 2, .02), (w / 2, d / 2, .02), (-w / 2, d / 2, .02), 'wood_oak@8A6A48')
def scales(x, y, z, yaw=0, key='dial'):
    c = 'metal_painted@D9D6C6~wear=.3'
    with at(x, y, z, yaw=yaw):
        bb(-.19, .19, -.11, .11, .015, .10, c, .025); [cyl(.018, .016, (a, b, 0), 'plastic_black', 10) for a in (-.15, .15) for b in (-.08, .08)]; bb(-.045, .045, -.05, .05, .09, .24, c, .015); bb(-.12, .12, -.115, -.108, .035, .075, 'chrome', .002)
        with at(0, 0, .40):
            lathe([(.001, -.045), (.150, -.045), (.166, -.035), (.166, .035), (.150, .045), (.001, .045)], (0, 0, 0), c, 40, pitch=90); lathe([(.146, .044), (.150, .056), (.160, .056), (.166, .040)], (0, 0, 0), 'chrome', 40, pitch=90); n = 40; t = [2 * math.pi * i / n for i in range(n)]
            V = np.array([(0, -.047, 0)] + [(.147 * math.cos(q), -.047, .147 * math.sin(q)) for q in t]); emit_disc(V, key)
        for s in (-1, 1): tube([(s * .10, 0, .08), (s * .21, 0, .15), (s * .27, 0, .15)], .012, 'chrome', 8, .04); cyl(.02, .05, (s * .27, 0, .13), 'chrome', 12); lathe([(.001, 0), (.10, .002), (.135, .022), (.139, .024), (.133, .026), (.10, .008), (.001, .006)], (s * .27, 0, .18), 'chrome', 32)
        [cyl(r, h, (.02 + i * .055, -.17, 0), 'brass', 16, b=.003) for i, (r, h) in enumerate(((.022, .05), (.018, .04), (.014, .03)))]
def emit_disc(V, key):
    q = np.abs(V[1:, 0]).max(); S = np.stack([V[:, 0] / q / 2 + .5, .5 - V[:, 2] / q / 2], 1); n = len(V) - 1; L.emit(ART, V, np.broadcast_to([0., -1, 0], V.shape), [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)], chart(2 * q, 2 * q, 1.4), S, cellv(key, S, .02))
def tin(i, loc, r=.042, h=.115, yaw=0):
    a = np.linspace(0, 2 * math.pi, 17); z = np.array([.004, h - .004])
    with at(*loc, yaw=yaw):
        A_, Z_ = np.meshgrid(a, z); P = np.stack([r * np.cos(A_), r * np.sin(A_), Z_], 2); U = np.stack([abs(((A_ + math.pi / 2 + 1e-6) / math.pi) % 2 - 1), np.array([[1.] * 17, [0.] * 17])], 2); U[..., 0] = (A_ / math.pi) % 1.0001; grid(P, ART, uv=cellv(f'lab{i % 8}', U), nrm=np.stack([np.cos(A_), np.sin(A_), 0 * A_], 2), lms=1.2)
        lathe([(r, h - .004), (r + .002, h), (r - .003, h + .001), (r - .005, h - .004), (.001, h - .004)], (0, 0, 0), 'chrome', 16); lathe([(r - .002, 0), (r + .002, .002), (r, .005)], (0, 0, 0), 'chrome', 16)
def packet(i, x, y, z, w, d, h, yaw=0):
    with at(x, y, z, yaw=yaw): bb(-w / 2, w / 2, -d / 2, d / 2, 0, h, 'paper@' + ('DEE2E8', 'AA261A', '346634', '54301E', 'C49632', 'DEE0DC', 'D6AA60', '96B0A0')[i % 8], .003, skip='y-'); art(f'lab{i % 8}', w - .002, h - .002, (0, -d / 2, h / 2))
SPC = ['7A221C', '283E56', 'AE9254', '3E5838', 'D0C4A4', '1C2638', '8E542C', '56304E']
def books(x0, x1, y, z, r, d=.17, hmax=.27):
    """a run of spines looking to -y, with a leaning one now and then"""
    x = x0
    while x < x1 - .03:
        w = r.uniform(.022, .045); h = r.uniform(.19, hmax); k = r.randrange(24); lean = r.random() < .07
        with at(x + w / 2 + (.02 if lean else 0), y, z, roll=9 if lean else 0): bb(-w / 2, w / 2, 0, d * r.uniform(.8, 1), 0, h, 'fabric@' + r.choice(SPC), 0, skip='y- z-', lms=.7); art(f'sp{k}', w, h, (0, -.001, h / 2), lms=.8, inset=.01)
        x += w + .0015 + (.05 if lean else 0)
        if r.random() < .05: x += .07
def book(k, loc, yaw=0, pitch=-16, s=1.0, t=.028, stand=True):
    w, h = .17 * s, .24 * s
    with at(*loc, yaw=yaw, pitch=pitch): bb(-w / 2 + .004, w / 2 - .003, .003, t - .003, .004, h - .004, 'paper@E6DEC8', 0, lms=.7); [bb(-w / 2, w / 2, a, b, 0, h, 'fabric@' + SPC[k % 8], .001, lms=.7) for a, b in ((0, .003), (t - .003, t))]; art(f'cov{k % 8}', w, h, (0, -.0012, h / 2))
    if stand: tube([(loc[0], loc[1] + .03, loc[2]), (loc[0], loc[1] + .11, loc[2])], .004, 'brass', 6, 0); tube([(loc[0], loc[1] + .11, loc[2]), (loc[0], loc[1] + .06, loc[2] + h * .7)], .004, 'brass', 6, 0)
def parcel(x, y, z, w, d, h, yaw=0, label=True):
    with at(x, y, z, yaw=yaw):
        quadbox(w, d, h, 'kraft')
        for a in (-.22, .22): bb(a * w - .0025, a * w + .0025, -d / 2 - .003, d / 2 + .003, -.0, h + .003, 'wood_oak@C8B088', 0)
        bb(-w / 2 - .003, w / 2 + .003, -.0025, .0025, 0, h + .003, 'wood_oak@C8B088', 0); ball(.009, (.22 * w, 0, h + .006), 'plastic@8A2018', 8)
        if label and w > .16: art('plabel', min(.17, w * .52), min(.11, w * .52 * .647), (-.0, -d / 2 - .004, h * .5), lms=1.5)
def quadbox(w, d, h, key):
    a, b = w / 2, d / 2; U = [(0, 1), (1, 1), (1, 0), (0, 0)]
    for q in (((-a, -b, 0), (a, -b, 0), (a, -b, h), (-a, -b, h)), ((a, -b, 0), (a, b, 0), (a, b, h), (a, -b, h)), ((-a, b, 0), (-a, -b, 0), (-a, -b, h), (-a, b, h)), ((-a, -b, h), (a, -b, h), (a, b, h), (-a, b, h))): quad(*q, ART, 1.2, uv=cellv(key, U, .02))
def bottle(x, y, z, c, h=.30):
    lathe([(.001, 0), (.034, 0), (.037, .006), (.037, h * .55), (.032, h * .64), (.014, h * .76), (.013, h * .94), (.016, h * .95), (.016, h), (.001, h)], (x, y, z), f'plastic@{c}~rough=.5', 14, 1.0); a = np.linspace(math.pi, 2 * math.pi, 9); q = np.stack(np.meshgrid(a, [h * .16, h * .46]), 2); P = np.stack([x + .0378 * np.cos(q[..., 0]), y + .0378 * np.sin(q[..., 0]), z + q[..., 1]], 2); grid(P, ART, uv=cellv(f'lab{int(x * 7) % 8}', np.stack(np.meshgrid(np.linspace(0, 1, 9), [1, 0]), 2)), lms=1)

def rack(x0, x1, y0, y1, zs, m='wood_oak@B08E68', post='wood_oak@8A6A48'):
    for x in (x0, x1): bb(x - .018, x + .018, y0, y1, 0, zs[-1] + .45, post, .004)
    for z in zs: bb(x0, x1, y0, y1, z - .024, z, m, .004)
def shell(u0, u1, D, t, wallm, floor='linoleum'):
    quad((u0, D, 0), (u1, D, 0), (u1, D, 3), (u0, D, 3), wallm, .8); quad((u0, t, 0), (u0, D, 0), (u0, D, 3), (u0, t, 3), wallm, .8); quad((u1, D, 0), (u1, t, 0), (u1, t, 3), (u1, D, 3), wallm, .8); quad((u0, t, 0), (u1, t, 0), (u1, D, 0), (u0, D, 0), floor, .8); quad((u0, D, 2.9), (u1, D, 2.9), (u1, t, 2.9), (u0, t, 2.9), 'plaster', .5)

def bakery(ga, gb, u0, u1, D, r):
    zt = .5; w = gb - ga
    bb(ga, gb, .14, .52, .42, zt, 'marble_white', .008); bb(ga, gb, .52, .92, .42, zt + .15, 'marble_white', .008)
    # front row: trays
    x = ga + .10
    def batons(cx, cy, z, k):
        tray(cx, cy, z, .92, .34)
        for i in range(4): loaf(f'baton{i % 2}', .33, .115, .082, (cx - .33 + i * .22, cy + r.uniform(-.01, .01), z + .008), 90 + r.uniform(-7, 7), 24, .010)
        for i in range(3): loaf(f'baton{(i + 1) % 2}', .33, .115, .082, (cx - .22 + i * .22, cy + r.uniform(-.02, .02), z + .080), 90 + r.uniform(-9, 9), 24, .010)
    batons(ga + .56, .325, zt, 0); pcard('price0', ga + .56, .165, zt, yaw=-3)
    cx = ga + 1.42; tray(cx, .325, zt, .66, .34, 'metal_dark')
    for i in range(5):
        for j in range(3): loaf(f'bun{(i + j) % 2}', .108, .108, .058, (cx - .25 + i * .125 + r.uniform(-.005, .005), .325 - .108 + j * .108, zt + .008), r.uniform(0, 360), 13, .004)
    for i in range(3): loaf(f'bun{i % 2}', .108, .108, .058, (cx - .13 + i * .125, .30 + .05 * (i % 2), zt + .062), r.uniform(0, 360), 13, .004)
    pcard('price3', cx, .165, zt, yaw=4)
    cx = ga + 2.24; basket(cx, .33, zt, .56, .32, .11)
    for i in range(16): bublik((cx + r.uniform(-.19, .19), .33 + r.uniform(-.08, .08), zt + .045 + .016 * (i // 3)), .048, r.uniform(0, 90), r.uniform(-24, 24))
    pcard('price4', cx, .155, zt, yaw=-5)
    scales(gb - .48, .32, zt, 8) if w > 3.6 else None
    if w > 4.2:
        cx = ga + 3.1; bb(cx - .30, cx + .30, .19, .46, zt, zt + .022, 'wood_oak@B8905C', .006); loaf('round0', .25, .25, .125, (cx - .14, .33, zt + .022), 20, 24); C = cx + .15
        for i in range(4): bb(C - .10 + i * .034, C - .10 + i * .034 + .016, .25, .43, zt + .022, zt + .125, 'fabric@D8B684', .006, roll=-12 - i * 5) if False else None
        loaf('cross0', .23, .23, .12, (C, .34, zt + .022), -30, 22); pcard('price5', cx, .165, zt, yaw=2)
    # back row on the step: rye on linen
    zb = zt + .15; bb(ga + .08, ga + 2.02, .56, .88, zb, zb + .004, 'fabric@E4DCC8', .001)
    for i in range(6): loaf(('round0', 'rings0', 'rings1')[i % 3], .27, .27, .13, (ga + .24 + i * .315, .72 + r.uniform(-.02, .02), zb + .004), r.uniform(0, 360), 22, .013)
    for i in range(4): loaf(('rings1', 'round0', 'cross0')[i % 3], .26, .26, .125, (ga + .40 + i * .315, .73, zb + .118), r.uniform(0, 360), 20, .013, r.uniform(-5, 5))
    pcard('price1', ga + .62, .555, zb, .15); pcard('price5', ga + 1.55, .555, zb, .15)
    x = ga + 2.24
    while x < gb - 1.0:
        for j in range(2): loaf(f'brick{(int(x * 9) + j) % 2}', .24, .125, .125, (x, .72, zb + j * .122), 90 + r.uniform(-4, 4), 18, .010)
        x += .150
    pcard('price2', ga + 2.75, .555, zb, .15); basket(gb - .42, .72, zb, .46, .30, .26)
    for i in range(7): loaf(f'baton{i % 2}', .50, .085, .075, (gb - .60 + (i % 4) * .115, .66 + .10 * (i // 4), zb + .30), r.uniform(-15, 15), 20, .008, 0, 78 + r.uniform(-9, 9))
    # board on the pane side wall, racks at the back
    art('fresh', .66, .40, ((ga + gb) / 2 + .3, D - .015, 2.42)); bb((ga + gb) / 2 + .3 - .35, (ga + gb) / 2 + .3 + .35, D - .012, D, 2.2, 2.64, 'wood_oak@8A6A48', .004)
    x = u0 + .25; k = 0
    while x < u1 - 1.0:
        rack(x, x + 1.2, D - .42, D - .03, (.55, .95, 1.35, 1.75))
        for zi, z in enumerate((.55, .95, 1.35, 1.75)):
            t = (k * 3 + zi * 2) % 5; n = {0: 4, 1: 4, 2: 7, 3: 4, 4: 5}[t]
            for i in range(n):
                X = x + 1.2 * (i + .5) / n + r.uniform(-.008, .008)
                if r.random() < .10: continue
                if t == 0: loaf(('round0', 'rings0')[k % 2], .26, .26, .125, (X, D - .23, z), r.uniform(0, 360), 14)
                elif t == 1: loaf('cross0', .25, .25, .12, (X, D - .23, z), r.uniform(0, 360), 14)
                elif t == 2: loaf(f'brick{i % 2}', .24, .125, .125, (X, D - .23, z), 90 + r.uniform(-3, 3), 14, .01); loaf(f'brick{(i + 1) % 2}', .24, .125, .125, (X, D - .23, z + .122), 90 + r.uniform(-3, 3), 14, .01) if i % 3 else None
                elif t == 3: loaf('rings1', .26, .26, .125, (X, D - .23, z), r.uniform(0, 360), 14)
                else: loaf(f'baton{i % 2}', .34, .12, .085, (X, D - .24, z), 90 + r.uniform(-5, 5), 14, .009); loaf(f'baton{(i + 1) % 2}', .34, .12, .085, (X + .02, D - .24, z + .078), 90 + r.uniform(-8, 8), 14, .009)
            art('price%d' % (1, 5, 2, 5, 0)[t], .105, .064, (x + .6, D - .425, z - .035))
        x += 1.24; k += 1

def bookshop(ga, gb, u0, u1, D, r):
    zt = .5; bb(ga, gb, .14, .48, .42, zt, 'fabric@5E1E1C', .006); bb(ga, gb, .48, .72, .42, zt + .13, 'fabric@5E1E1C', .006); bb(ga, gb, .72, .92, .42, zt + .28, 'fabric@5E1E1C', .006)
    n = int((gb - ga - .2) / .30)
    for row, (y, z) in enumerate(((.33, zt), (.57, zt + .13), (.78, zt + .28))):
        for i in range(n):
            x = ga + .24 + i * .30 + (.15 if row % 2 else 0)
            if x > gb - .15: continue
            if row == 0 and i % 4 == 2:
                zz = z
                for j in range(4): h = r.uniform(.022, .04); kk = r.randrange(24); W_ = .24 * r.uniform(.9, 1.05); q = r.uniform(-9, 9); [bb(-W_ / 2, W_ / 2, .001, .16, 0, h, 'fabric@' + r.choice(SPC), .002) or art(f'sp{kk}', h, W_, (0, 0, h / 2), roll=90, inset=.01) for _ in (0,) for _c in (M.append(M[-1] @ mtx(x, y - .10, zz, q)),)]; M.pop(); zz += h + .001
                book((i * 5 + 3) % 8, (x, y - .02, zz), r.uniform(-15, 15), -62, .8, .02, False) if False else None; continue
            book(i * 3 + row * 2, (x, y, z), r.uniform(-5, 5), -14 - row * 2, 1.0 if row else .95)
            if row == 0 and i % 2 == 0: g = f'bprice{(i // 2) % 3}'; art(g, .085, .040, (x, y - .085, z + .022), pitch=-20); box((.085, .003, .04), (x, y - .082, z + .021), 'plastic@D8D2C0', 0, pitch=-20)
    art('newbooks', .60, .364, ((ga + gb) / 2, .95, zt + .72)); bb((ga + gb) / 2 - .31, (ga + gb) / 2 + .31, .953, .97, zt + .53, zt + .91, 'wood_oak@8A6A48', .004); [tube([((ga + gb) / 2 + s * .25, .96, zt + .9), ((ga + gb) / 2 + s * .25, .96, 2.9)], .002, 'metal_dark', 4, 0) for s in (-1, 1)]
    with at(gb - .28, .80, zt + .28): cyl(.07, .015, (0, 0, 0), 'brass', 20); tube([(0, 0, 0), (0, 0, .06)], .008, 'brass', 8, 0); globe(.115, (0, 0, .19)); lathe([(.121, -.006), (.128, -.006), (.128, .006), (.121, .006)], (0, 0, .19), 'brass', 32, pitch=66)
    zs = (.45, .78, 1.11, 1.44, 1.77, 2.10); x = u0 + .2; k = 0
    while x < u1 - .9:
        rack(x, x + 1.1, D - .28, D - .03, zs, 'wood_panel', 'wood_panel')
        for zi, z in enumerate(zs):
            if (k + zi * 2) % 7 == 3: [book(k + zi + i * 3, (x + .17 + i * .25, D - .20, z), 0, -9, .98, .025, False) for i in range(4)]
            else: books(x + .025, x + 1.08, D - .25, z, r)
        x += 1.13; k += 1

def post(ga, gb, u0, u1, D, r):
    zt = .5; bb(ga, gb, .14, .90, .42, zt, 'wood_oak@A8804E', .008); bb(ga + 1.6, gb, .52, .90, zt, zt + .16, 'wood_oak@A8804E', .008)
    for x, y, w, d, h, q in ((.30, .60, .42, .32, .30, 4), (.30, .60, .34, .26, .20, -8), (.80, .62, .36, .30, .22, -6), (.78, .60, .28, .22, .15, 12), (.62, .28, .24, .17, .11, 9)): pass
    parcel(ga + .30, .62, zt, .42, .32, .30, 4); parcel(ga + .30, .62, zt + .304, .32, .24, .19, -9); parcel(ga + .80, .64, zt, .36, .30, .24, -5); parcel(ga + .80, .62, zt + .244, .26, .20, .14, 11); parcel(ga + .60, .28, zt, .26, .18, .12, 8); parcel(ga + 1.22, .62, zt, .30, .26, .36, 2)
    scales(ga + 1.12, .30, zt, -6)
    for i in range(5): art('env', .19, .124, (ga + 1.62 + i * .075, .34 - i * .012, zt + .075), yaw=r.uniform(-4, 4), pitch=-12 - i)
    art('stamps', .30, .23, (ga + 2.28, .34, zt + .13), pitch=-12); box((.32, .012, .25), (ga + 2.28, .349, zt + .13), 'wood_oak@8A6A48', .003, pitch=-12)
    X0 = ga + 2.62   # postcard rack
    for j in range(3):
        for i in range(max(2, min(5, int((gb - X0 - .1) / .17)))): art(f'pc{(i + j * 3) % 4}', .15, .104, (X0 + .08 + i * .17, .30 + j * .07, zt + .075 + j * .10), pitch=-14)
    for j in range(3): bb(X0 - .02, min(gb - .05, X0 + .85), .275 + j * .07, .285 + j * .07, zt + .005 + j * .10, zt + .03 + j * .10, 'metal_brushed', .002)
    for i in range(int((gb - ga - 1.8) / .34)): parcel(ga + 1.85 + i * .34, .73, zt + .16, .28, .24, (.17, .24, .13, .20)[i % 4], r.uniform(-6, 6)); (parcel(ga + 1.86 + i * .34, .73, zt + .164 + (.17, .24, .13, .20)[i % 4], .22, .18, .11, r.uniform(-9, 9)) if i % 2 == 0 else None)
    art('postcard', .74, .448, ((ga + gb) / 2, D - .015, 2.46)); bb((ga + gb) / 2 - .39, (ga + gb) / 2 + .39, D - .012, D, 2.22, 2.70, 'metal_dark', .004)
    # pigeonholes
    x = u0 + .3; cw, chh = .30, .23
    n = int((u1 - u0 - .6) / cw)
    for i in range(n + 1): bb(x + i * cw - .008, x + i * cw + .008, D - .32, D - .02, .55, .55 + 7 * chh, 'wood_oak@A8804E', .002)
    for j in range(8): bb(x, x + n * cw, D - .32, D - .02, .55 + j * chh - .008, .55 + j * chh + .008, 'wood_oak@A8804E', .002)
    for i in range(n):
        for j in range(7):
            q = r.random(); cx, z = x + (i + .5) * cw, .55 + j * chh + .008
            if q < .55:
                for k in range(r.randrange(2, 6)): art('env', .19, .124, (cx + r.uniform(-.03, .03), D - .28 + k * .012, z + .066), pitch=-8 - r.uniform(0, 12), roll=r.uniform(-4, 4), lms=.8)
            elif q < .8: parcel(cx, D - .18, z, r.uniform(.17, .24), .2, r.uniform(.08, .17), r.uniform(-5, 5))
            elif q < .9: books(cx - .12, cx + .10, D - .26, z, r, .15, .20)

def goods(ga, gb, u0, u1, D, r, name):
    zt = .5; bb(ga, gb, .14, .50, .42, zt, 'marble_white', .008); bb(ga, gb, .50, .88, .42, zt + .15, 'marble_white', .008); wine = 'ВИНО' in name; clocks = name == 'ЧАСЫ'; food = name == 'СТОЛОВАЯ'; photo = name == 'ФОТО'
    def fill(x0, x1, y, z, k):
        x = x0
        while x < x1 - .1:
            q = r.random(); i = r.randrange(8)
            if clocks: s = r.uniform(.055, .10); lathe([(.001, 0), (s, 0), (s * 1.06, .02), (s, .05), (.001, .05)], (x + s, y, z + s + .004), r.choice(['brass', 'wood_panel', 'chrome', 'plastic@8A2A22~rough=.5']), 24, pitch=90, yaw=180) if False else (cyl(s, .05, (x + s, y + .05, z + s + .006), r.choice(['brass', 'chrome', 'plastic@8A2A22~rough=.5', 'plastic@D8D2C0']), 24, pitch=90), sign('clock', s * 1.75, s * 1.75, (x + s, y - .003, z + s + .006))); x += 2.3 * s
            elif wine and q < .75: c = r.choice(['1E3A22', '3A1A12', '5A4A1A', '1A2A3A']); n = min(int((x1 - x) / .09), 5); [bottle(x + .04 + a * .085, y + .05, z, c) for a in range(n)]; x += n * .085 + .05
            elif photo and q < .5: art(f'pc{i % 4}', .21, .146, (x + .11, y, z + .09), pitch=-10); box((.235, .014, .17), (x + .11, y + .012, z + .09), 'wood_panel', .003, pitch=-10); x += .28
            elif food and q < .4: [lathe([(.001, 0), (.05, 0), (.11, .018), (.112, .021), (.05, .006), (.001, .005)], (x + .12, y + .06, z + a * .008), 'plaster@ECE8DC', 24) for a in range(6)]; x += .27
            elif food and q < .7: loaf(('round0', 'cross0', 'rings1')[i % 3], .24, .24, .12, (x + .13, y + .06, z), i * 40, 16); x += .28
            elif q < .55: n = min(int((x1 - x) / .092), 4); [tin(i, (x + .046 + a * .09, y + .06, z), yaw=r.uniform(-12, 12)) for a in range(n)]; [tin(i, (x + .091 + a * .09, y + .06, z + .117), yaw=r.uniform(-12, 12)) for a in range(n - 1)]; x += n * .09 + .03
            else: w, h = r.uniform(.10, .15), r.uniform(.13, .20); n = min(int((x1 - x) / (w + .01)), 3); [packet(i, x + w / 2 + a * (w + .006), y + .06, z, w, .07, h, r.uniform(-3, 3)) for a in range(max(n, 1))]; x += max(n, 1) * (w + .006) + .03
    fill(ga + .1, gb - .1, .26, zt, 0); fill(ga + .1, gb - .1, .62, zt + .15, 1)
    for i in range(4): x = ga + .5 + i * (gb - ga - .8) / 3; art(f'bprice{i % 3}', .10, .047, (x, .165, zt + .026), pitch=-15)
    zs = (.5, .9, 1.3, 1.7); x = u0 + .25
    while x < u1 - 1.0: rack(x, x + 1.2, D - .32, D - .03, zs); [fill(x + .03, x + 1.17, D - .25, z, 2) for z in zs]; x += 1.24
    if clocks: [sign('clock', s, s, (x_, D - .05, z_)) or cyl(s * .55, .04, (x_, D - .005, z_), 'wood_panel', 28, pitch=90) for x_, z_, s in ((ga + .5, 2.35, .42), (ga + 1.3, 2.4, .34), (ga + 2.2, 2.35, .46), (ga + 3.2, 2.4, .36))]

def shopfront(u0, u1, z1, name, tint, goods_, wallm='tile_small@6E7F86', e=5, depth=1.7, letters='NC_', lcol='FFB066', le=5, awning=False):
    """glazed shop with a real shallow interior between u0 and u1"""
    r = random.Random(sum(map(ord, name))); w = u1 - u0; t = .3; dw = 1.05; a, b = u0 + .35, u1 - .35; ds = b - dw - .1 if R.random() < .5 else a; ga, gb = (a, ds - .15) if ds > a else (a + dw + .15, b)
    wall(u0, u1, 0, z1, t, wallm, [(ga, gb, .5, 2.55), (ds, ds + dw, .0, 2.45)], back=False); f = 'metal_brushed'
    for x in np.linspace(ga, gb, max(2, round((gb - ga) / 1.5) + 1)): bb(x - .03, x + .03, .05, .12, .5, 2.55, f, .008)
    for z in (.5, 2.5): bb(ga, gb, .05, .12, z, z + .05, f, .008)
    bb(ga - .05, gb + .05, -.06, .3, .42, .5, 'marble_red', .012); quad((ga, .085, .55), (gb, .085, .55), (gb, .085, 2.5), (ga, .085, 2.5), 'glass')
    bb(ds, ds + .08, .1, .16, 0, 2.45, f, .008); bb(ds + dw - .08, ds + dw, .1, .16, 0, 2.45, f, .008); bb(ds, ds + dw, .1, .16, 0, .25, f, .008); bb(ds, ds + dw, .1, .16, 2.35, 2.45, f, .008); quad((ds, .13, .25), (ds + dw, .13, .25), (ds + dw, .13, 2.35), (ds, .13, 2.35), 'glass'); tube([(ds + dw - .14, .06, .9), (ds + dw - .14, .03, .95), (ds + dw - .14, .03, 1.45), (ds + dw - .14, .06, 1.5)], .012, 'brass', 8, .03); col(u0, u1, 0, .3, 0, z1)
    D = depth + t; pw = 40; pc = TUNG
    with zone('shops'):
        if name == 'ХЛЕБ': shell(u0, u1, D, t, 'tile_small@DAD6C8', 'tile_small@7E8C84'); bakery(ga, gb, u0, u1, D, r); pc = (1, .84, .62); pw = 44
        elif name == 'КНИГИ': shell(u0, u1, D, t, 'plaster@5E7268', 'wood_parquet'); bookshop(ga, gb, u0, u1, D, r); pw = 48
        elif name == 'ПОЧТА': shell(u0, u1, D, t, 'plaster@8FA2AC'); post(ga, gb, u0, u1, D, r); pc = (1, .88, .72)
        else: shell(u0, u1, D, t, f'plaster@{tint}'); goods(ga, gb, u0, u1, D, r, name)
        for x in np.arange(u0 + 1.0, u1 - .3, 1.8): lathe([(.02, .16), (.05, .13), (.15, .02), (.155, 0)], (x, 1.05, 2.42), 'metal_painted@2F4A46~wear=.3', 22); lathe([(.150, 0), (.05, .12), (.001, .125)], (x, 1.05, 2.42), 'plaster@F0EAD8', 22); tube([(x, 1.05, 2.57), (x, 1.05, 2.9)], .006, 'plastic_black', 5, 0); ball(.045, (x, 1.05, 2.45), 'emissive@FFE2BC~e=14', 12)
        for x in np.arange(ga + .4, gb, .9): cyl(.035, .09, (x, .38, 2.78), 'metal_dark', 12, pitch=0); cyl(.026, .012, (x, .38, 2.772), 'emissive@FFE2BC~e=14', 12)
    for x in np.arange(u0 + 1.0, u1 - .3, 1.8): point((x, 1.05, 2.36), pw * .55, pc, .06)
    for x in np.arange(ga + .4, gb, .9): point((x, .38, 2.70), pw * .42, pc, .03)
    cx = (u0 + u1) / 2
    with at(cx, -.10, 2.78): bb(-w / 2 + .15, w / 2 - .15, .02, .1, -.14, .66, 'metal_painted@22343A~wear=.4', .01); text(name, .5, f'emissive@{lcol}~e={le}', .05)
    lampmark((cx, .7, 2.3), 2, 'FFDDB0', 6)
