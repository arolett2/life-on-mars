"""Apartment house: entrance (-22, 60), stair, rented flat No. 6 at z = 6.4 with a window over the plaza. Run: python int_flat.py [--quick]"""
from int_lib import *
reset(); spines(); A = Atlas('int_flat_art')
F = 6.4; FH = F + 2.6; WP, WPD, OAK = 'wood_panel', 'wood_panel@D8B090', 'wood_oak@B88A58'; WH = 'plastic@E0DCCE~rough=.34'; ENA = 'metal_painted@EDEBE0~rough=.16,wear=.12'
# ---- repeating papers
def damask(c0, c1, c2, seed):
    def f(im, d):
        S = im.size[0]; y, x = np.mgrid[0:S, 0:S] / S; h = lambda c: np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)], float); T = 2 * np.pi; img = np.zeros((S, S, 3)) + h(c0); img *= (1 - .03 * (np.sin(x * T * 16) > 0))[..., None]
        og = np.abs(np.cos(x * T) * .5 + np.cos(y * T) * .5 + .10 * np.cos(2 * x * T) * np.cos(2 * y * T)); img[og < .045] = h(c1); img[(og > .075) & (og < .095)] = h(c2)
        for cx, cy, k in ((0, 0, 1), (.5, .5, 1), (.5, 0, .0), (0, .5, .0)):
            u, v = (x - cx + .5) % 1 - .5, (y - cy + .5) % 1 - .5; r = np.hypot(u, v); th = np.arctan2(v, u)
            if k: img[r < .085 + .032 * np.cos(8 * th)] = h(c1); img[(r < .058 + .016 * np.cos(8 * th))] = h(c0) * .97; img[r < .024] = h(c2); img[(np.abs(u) < .035 * np.clip((v - .11) / .06, 0, 1) * np.clip((.23 - v) / .06, 0, 1) * 1.6)] = h(c1); img[(np.abs(u) < .035 * np.clip((-v - .11) / .06, 0, 1) * np.clip((.23 + v) / .06, 0, 1) * 1.6)] = h(c1)
            else: img[r < .016] = h(c1)
        img *= (.97 + .05 * np.random.default_rng(seed).random((S, S, 1))); im.paste(Image.fromarray(img.clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.1)))
    return f
tile_tex('int_wallp', 512, damask('#e2dccb', '#c6b48f', '#a88c62', 1)); 
def kitchenp(im, d):
    S = im.size[0]; im.paste('#e9e6d2', (0, 0, S, S)); q = S // 4
    for i in range(4):
        for j in range(4): X, Y = i * q + q // 2, j * q + q // 2; c = ('#c8733a', '#6a8a5a')[(i + j) % 2]; [d.ellipse([X + 17 * math.cos(a) - 11, Y + 17 * math.sin(a) - 11, X + 17 * math.cos(a) + 11, Y + 17 * math.sin(a) + 11], fill=c) for a in np.arange(5) * 1.2566]; d.ellipse([X - 8, Y - 8, X + 8, Y + 8], fill='#e8c040'); d.line([(X - q // 2, Y + q // 2), (X + q // 2, Y + q // 2)], fill='#d8d0b0', width=2); d.line([(X + q // 2, Y - q // 2), (X + q // 2, Y + q // 2)], fill='#d8d0b0', width=2)
tile_tex('int_wallk', 512, kitchenp)
def oil(im, d):
    S = im.size[0]; im.paste('#f2ead8', (0, 0, S, S)); q = S // 8
    for i in range(8):
        for j in range(8): k = (i % 2) + (j % 2); d.rectangle([i * q, j * q, i * q + q - 1, j * q + q - 1], fill=('#f4eee0', '#dc8a78', '#b8382c')[k])
    for (X, Y) in ((q * 4, q * 4),): d.ellipse([X - 34, Y - 30, X + 34, Y + 36], fill='#e0a030'); d.ellipse([X - 20, Y - 22, X - 2, Y - 6], fill='#f4d080'); d.polygon([(X, Y - 30), (X + 34, Y - 52), (X + 20, Y - 26)], fill='#5a8a3a')
tile_tex('int_oil', 512, oil)
WPA, WPK = 'paper~art=int_wallp,tile=.36,rough=.75', 'paper~art=int_wallk,tile=.40,rough=.6'
# ---- pictures
def rug(w, h, seed, base='#7a1c1a', c2='#1e2a44', c3='#d8b878'):
    y, x = np.mgrid[0:h, 0:w]; u = np.abs(x - w / 2) / (w / 2); v = np.abs(y - h / 2) / (h / 2); ex = np.minimum((1 - u) * w / 2, (1 - v) * h / 2); H_ = lambda c: np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)], float); im = np.zeros((h, w, 3)) + H_(base); px, py = u * w / 2, v * h / 2
    k_ = 4; qx, qy = np.floor(px / k_) * k_, np.floor(py / k_) * k_ # knots; the field is a lattice of stepped guls, mirrored about both axes
    row = np.floor((qy + 24) / 48); gx_ = (qx + 32 + 32 * (row % 2)) % 64 - 32; gy_ = (qy + 24) % 48 - 24; gd = np.abs(gx_) / 30 + np.abs(gy_) / 22
    def gul(bg, a_, b_): im[(gd < .92)] = H_(c3); im[(gd < .80)] = H_(a_); im[(gd < .52)] = H_(c3); im[(gd < .42)] = H_(b_); im[(gd < .16)] = H_(c3); im[(gd > 1.50)] = H_(c3); im[(gd > 1.62)] = H_(a_)
    gul(base, c2, base); fld = im.copy(); gul(c2, base, c2); med = np.where((gd > .92)[..., None] & (gd <= 1.5)[..., None], H_(c2), im); im = fld; dm = np.abs(px) / (w * .30) + np.abs(py) / (h * .36); im[dm < 1.02] = H_(c3); im[dm < .97] = H_(c2); im = np.where((dm < .95)[..., None], med, im); im[dm < .34] = H_(c3); im[dm < .30] = H_(base); im[dm < .12] = H_(c3)
    for a, b, c in ((0, 10, c2), (10, 15, c3), (15, 58, c2), (58, 63, c3), (63, 70, base)): im[(ex >= a) & (ex < b)] = H_(c)
    m = (ex >= 18) & (ex < 55); s = np.where(u * w > v * h * w / h * 1.0, py, px); k = np.abs(((px + py) / 26) % 2 - 1) + np.abs(ex - 36.5) / 20; im[m & (k < .85)] = H_(base); im[m & (k < .45)] = H_(c3); r = np.random.default_rng(seed); im *= (.82 + .30 * r.random((h, w, 1))) * (.85 + .3 * noise(w, h, 90, seed))[..., None]; im = im * 1.35; return Image.fromarray(im.clip(0, 255).astype(np.uint8))
A.add('rug', rug(860, 560, 1)); A.add('rug2', rug(620, 420, 2, '#5a2a1c', '#2a3a2a', '#c8a468'))
im = Image.new('RGB', (380, 280), '#efe8d6'); d = ImageDraw.Draw(im); gg = random.Random(4)
def crayon(x0, y0, x1, y1, c, n=120, w=3):
    cx_, cy_, rx_, ry_ = (x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2
    for _ in range(n): t = gg.uniform(-1, 1); s = math.sqrt(1 - t * t) * gg.uniform(.85, 1.02); d.line([(cx_ - rx_ * s, cy_ + ry_ * t), (cx_ + rx_ * s, cy_ + ry_ * t + gg.uniform(-9, 9))], fill=c, width=w)
crayon(100, 50, 270, 220, '#2f6ac0', 90); crayon(150, 80, 215, 130, '#3a9a4a', 26); crayon(180, 150, 235, 195, '#3a9a4a', 22); crayon(125, 60, 180, 78, '#f4f4f0', 10); d.line([(300, 120), (232, 160)], fill='#c03028', width=5); d.line([(232, 160), (250, 158)], fill='#c03028', width=5); d.line([(232, 160), (240, 145)], fill='#c03028', width=5); text(d, (190, 256), 'БАБУШКА ЖИВЁТ ТУТ', font('hand', 24), '#c03028'); [d.line([(X, Y - 8), (X, Y + 8)], fill='#e0a020', width=3) or d.line([(X - 8, Y), (X + 8, Y)], fill='#e0a020', width=3) for X, Y in ((40, 40), (330, 50), (50, 190), (345, 220), (60, 110))]; A.add('kid', im)
im = Image.new('RGB', (300, 220), '#efe8d6'); d = ImageDraw.Draw(im); crayon(0, 150, 300, 260, '#c8643a', 50); d.rectangle([90, 100, 170, 160], outline='#5a3a80', width=4); d.polygon([(85, 100), (130, 60), (175, 100)], outline='#c03028'); [d.line([(X, 170), (X, 130)], fill='#2a2a2a', width=4) or d.ellipse([X - 9, 112, X + 9, 130], outline='#2a2a2a', width=3) for X in (200, 230, 250)]; crayon(20, 20, 60, 60, '#f0c020', 24); A.add('kid2', im)
y, x = np.mgrid[0:420, 0:560]; sk = np.stack([200 + 45 * (y / 420), 222 + 22 * (y / 420), 235 - 10 * (y / 420)], -1); n1 = noise(560, 420, 46, 3); gr = np.stack([110 + 70 * n1, 140 + 70 * n1, 60 + 40 * n1], -1); im = np.where((y > 280)[..., None], gr, sk); im = np.where(((y > 180 + 60 * noise(560, 420, 60, 8)) & (y <= 285))[..., None], np.stack([120 + 40 * n1, 150 + 40 * n1, 110 + 20 * n1], -1), im); P = Image.fromarray(im.clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(3)); d = ImageDraw.Draw(P); g_ = random.Random(6)
for i in range(22):
    X = g_.uniform(0, 560); b = g_.uniform(300, 420); w = (b - 260) * .10; d.polygon([(X - w, b), (X + w, b), (X + w * .6 + g_.uniform(-8, 8), 0), (X - w * .6, 0)], fill=(232, 228, 216)); d.polygon([(X + w * .4, b), (X + w, b), (X + w * .6, 0), (X + w * .2, 0)], fill=(186, 184, 178)); [d.line([(X - w * .8, Y), (X + g_.uniform(-.2, .6) * w, Y + g_.uniform(-3, 3))], fill=(50, 46, 44), width=g_.choice((2, 3, 5))) for Y in [g_.uniform(0, b) for _ in range(16)]]
for _ in range(900): X, Y = g_.uniform(0, 560), abs(g_.gauss(0, 90)); r_ = g_.uniform(2, 6); c = g_.choice(((120, 160, 60), (150, 180, 80), (90, 130, 50), (190, 200, 110))); d.ellipse([X, Y, X + r_ * 1.6, Y + r_], fill=c)
A.add('birch', P.filter(ImageFilter.GaussianBlur(1)))
A.add('letter', document(230, 300, 'Папа,', 13, '#efe9da', 5, hand=True)); A.add('env', poster(240, 150, '#e6dcc0', [(.55, 'Гейт 1, кв. 6', 'hand', .16, '#26304a'), (.75, 'NOVY RASSVET', 'hand', .13, '#26304a')], lambda im, d, w, h: (d.rectangle([w - 50, 8, w - 10, 56], fill='#3a6a8a'), d.ellipse([w - 80, 12, w - 40, 52], outline='#5a2a20', width=2)), 2)); A.add('news', document(330, 460, ['ГОЛОС ТОННЕЛЯ', 'The Tunnel Voice'], 22, seed=13))
A.add('post', poster(420, 300, '#e6dcc0', [(.12, 'ЖИЛЬЦАМ ПОДЪЕЗДА', 'sans', .085, '#8a2a1c'), (.30, 'Горячая вода: вт, пт', 'hand', .085, '#26304a'), (.45, 'Велосипедов девять.', 'hand', .085, '#26304a'), (.58, 'Должно быть восемь.', 'hand', .085, '#26304a'), (.80, 'Hot water Tue, Fri. Bicycles: nine (?)', 'ital', .062, '#4a3a30')], None, 4)); A.add('rule', poster(300, 420, '#3a5a6a', [(.10, 'УХОДЯ,', 'sans', .075, '#f0e4c0'), (.19, 'ГАСИТЕ СВЕТ', 'sans', .068, '#f0e4c0'), (.93, 'leaving? lights.', 'ital', .045, '#f0e4c0')], lambda im, d, w, h: (d.ellipse([w * .28, h * .32, w * .72, h * .64], fill='#f2c850'), d.rectangle([w * .42, h * .62, w * .58, h * .74], fill='#d8d0c0'), d.line([(w * .15, h * .8), (w * .85, h * .28)], fill='#b83828', width=14)), 5))
for i in range(5): A.add(f'ph{i}', photo(220, 160, 'group' if i != 2 else 'crew', 2 + i % 4, 70 + i))
A.add('land', photo(300, 200, 'landing', seed=6)); A.add('clock', clock_img(256, 'МАЯК')); [A.add(f'no{i}', poster(80, 60, '#d8d0b8', [(.52, str(i), 'sans', .8, '#1e2a44')], None, i, .2)) for i in (1, 2, 3, 4, 5, 6)]; A.add('floor2', poster(200, 200, '#d8d2be', [(.5, '2', 'sans', .9, '#3a5a4a')], None, 1, .1)); A.add('floor3', poster(200, 200, '#d8d2be', [(.5, '3', 'sans', .9, '#3a5a4a')], None, 1, .1))
for i, (t, c) in enumerate((('СОЛЬ', '#d8d4c4'), ('ЧАЙ', '#c89a3a'), ('САХАР', '#c8685a'), ('ГРЕЧКА', '#8a9a6a'))): A.add(f'jar{i}', poster(140, 90, '#efe6cc', [(.52, t, 'sans', .36, '#3a2a20')], lambda im, d, w, h, c=c: d.rectangle([0, 0, w, 12], fill=c), i, .15))
A.pack()
DADO, UPW = 'plaster@6E9A86~rough=.45', 'plaster@E2DCC8~streak=.25'; TZ = 'terrazzo@D2CEC6~own=int_terrazzo,tile=1.2,rough=.24'; HF = .04 # the hall floor sits over a pipe of the lava tube
def poly(pts, m): return kit.mesh('po', pts, [tuple(range(len(pts)))], m)
# ================= ground hall and stairwell
wx, ex = -28.1, -22.3
slab(wx, 59, ex, 63.6, HF, TZ); bx((.30, 1.2, .05), (ex + .15, 60, HF - .023), 'concrete_worn', b=.012); col((.3, 1.2, .1), (ex + .15, 60, HF - .05)); slab(wx, 59, ex, 61, 2.9, UPW, up=False); slab(wx, 61, ex, 63.6, 9.3, UPW, up=False)
wall((wx, 59), (ex, 59), 0, 2.9, UPW); wall((ex, 59), (ex, 61), 0, 2.9, UPW, [(.4, 1.6, 0, 2.2)], .3, 'concrete_worn'); wall((ex, 61), (ex, 63.6), 0, 9.3, UPW); wall((ex, 63.6), (wx, 63.6), 0, 9.3, UPW); wall((wx, 63.6), (wx, 61), 0, 9.3, UPW); wall((wx, 61), (wx, 59), 0, 2.9, UPW)
wall((wx, 61), (ex, 61), 2.9, 9.3, UPW, [(.15, 1.1, F, F + 2.06)], .15, WPD, thick=.12); poly([(ex, 61, 2.9), (wx, 61, 2.9), (wx, 61.0, 2.901), (ex, 61.0, 2.901)], UPW)
rs, tr, w = .16, .28, 1.2; xa, xb = -26.6, -24.08
def flight(z, y0, east):
    s = 1 if east else -1; x0 = xa if east else xb; P = [(0, 0)]
    for i in range(10): P += [(i * tr, (i + 1) * rs)] + ([((i + 1) * tr, (i + 1) * rs)] if i < 9 else [])
    P += [(9 * tr + .02, 10 * rs), (9 * tr + .02, 10 * rs - .2), (.18, -.10), (0, -.10)]
    if not east: P = [(-a, b) for a, b in P][::-1]
    kit.prism('fl', [(x0 + a, z + b) for a, b in P], w, (0, y0 + w, 0), TZ, (90, 0, 0), .008)
    for i in range(9): col((tr + .01, w, .16), (x0 + s * (i + .5) * tr, y0 + w / 2, z + (i + 1) * rs - .08)); 
    boxes([((.035, w, .008), (x0 + s * (i * tr + .02), y0 + w / 2, z + (i + 1) * rs + .002), 0, .002) for i in range(10)], 'rubber', lm=.6)
    # railing on the well side
    yr = y0 + w + .06 if y0 < 62 else y0 - .06
    def rl(yy):
        its = [((.016, .016, .86), (x0 + s * (i + .5) * tr, yy, z + (i + 1) * rs + .43), 0, .003) for i in range(9)]; boxes(its, 'metal_painted@3A5A4C~wear=.5', lm=.7); a = (x0 - s * .10, yy, z + .16 + .80); b = (x0 + s * 9 * tr + s * .06, yy, z + 10 * rs + .86); tube([a, b], .024, 'wood_oak@8A4A28', 10, lm=.8); tube([(a[0], yy, a[2] - .72), (b[0], yy, b[2] - .72)], .010, 'metal_painted@3A5A4C', 8, lm=.5); m = ((a[0] + b[0]) / 2, yy, (a[2] + b[2]) / 2 - .4); L_ = math.hypot(b[0] - a[0], b[2] - a[2]); col((L_, .04, .95), m, (0, -s * math.degrees(math.atan2(b[2] - a[2], abs(b[0] - a[0]))), 0))
    rl(yr)
    if z == 0: rl(61.03)
flight(0, 61.02, True); flight(1.6, 62.4, False); flight(3.2, 61.02, True); flight(4.8, 62.4, False)
def land(x0, x1, z):
    y0_ = 61.02 if z < 6 else 61.0; e0_, e1_ = (.014, 0) if x0 > -27 else (0, .014); bx((x1 - x0 - .014, 63.6 - y0_, .2), ((x0 + e0_ + x1 - e1_) / 2, (63.6 + y0_) / 2, z - .1), TZ, b=.002, world=True); col((x1 - x0, 2.6, .2), ((x0 + x1) / 2, 62.3, z - .1)); boxes([((.02, .16, .3), (xa + .01 if x0 < -27 else xb - .01, 62.3, z - .1))], TZ)
land(xb, ex, 1.6); land(wx, xa, 3.2); land(xb, ex, 4.8); land(wx, xa, 6.4)
for y0_, y1_, z in ((61.05, 62.24, F),): rl_ = [((.016, .016, .9), (xa - .05, y_, z + .47), 0, .003) for y_ in np.arange(y0_ + .06, y1_, .12)]; boxes(rl_, 'metal_painted@3A5A4C~wear=.5'); tube([(xa - .05, y0_, z + .94), (xa - .05, y1_ + .02, z + .94)], .024, 'wood_oak@8A4A28', 10); tube([(xa - .05, y0_, z + .1), (xa - .05, y1_, z + .1)], .01, 'metal_painted@3A5A4C'); col((.05, 1.25, 1.0), (xa - .05, 61.65, z + .5))
# space under the stairs is boarded up, with a little door
poly([(xa + .02, 61.03, 0), (xb, 61.03, 0), (xb, 61.03, 1.42), (xa + .22, 61.03, .02)], DADO); poly([(xb, 61.03, 0), (ex, 61.03, 0), (ex, 61.03, 1.4), (xb, 61.03, 1.4)], DADO); col((4.3, .1, 1.4), (-24.3, 61.1, .7), 0) if 0 else col((2.0, .1, 1.5), (-23.3, 61.06, .75)); wall((-25.5, 62.2), (-25.5, 63.6), 0, 2.4, UPW, thick=.1); wall((-25.5, 62.22), (xa, 62.22), 0, .02, UPW, solid=False); poly([(xa + .1, 62.24, .02), (-25.5, 62.24, .02), (-25.5, 62.24, .58)], UPW)
with at(-25.5, 62.95, 0, -90): bx((.8, .03, 1.7), (0, -.015, .87), 'metal_painted@5A7A6A~wear=.4', b=.004); boxes([((.07, .03, 1.78), (s * .43, -.015, .89)) for s in (-1, 1)] + [((.94, .03, .07), (0, -.015, 1.77))], WH); C(.012, .05, (.3, -.03, .9), 'brass', (90, 0, 0)); A.quad('no1', .08, .06, (0, -.032, 1.45))
# painted dado follows the floors
dz = 1.45; e_ = .004
def dadoL(p, q, z0, z1): # p->q wall run with the room on its left, z0/z1 floor height at each end
    d_ = np.array([q[0] - p[0], q[1] - p[1]], float); d_ /= np.linalg.norm(d_); n_ = np.array([-d_[1], d_[0]]) * e_; a, b = np.array(p) + n_, np.array(q) + n_; poly([(*b, z1), (*a, z0), (*a, z0 + dz), (*b, z1 + dz)], DADO); n2 = n_ * 1.6; a, b = np.array(p) + n2, np.array(q) + n2; poly([(*b, z1 + dz), (*a, z0 + dz), (*a, z0 + dz + .03), (*b, z1 + dz + .03)], 'plaster@8A3A2A')
dadoL((wx, 59), (ex, 59), 0, 0); dadoL((ex, 59), (ex, 59.4), 0, 0); dadoL((ex, 60.6), (ex, 61), 0, 0); dadoL((wx, 63.6), (wx, 59), 0, 0); dadoL((-25.5, 63.6), (wx, 63.6), 0, 0)
for z in (1.6, 4.8): dadoL((ex, 61.0), (ex, 63.6), z, z); dadoL((ex, 63.6), (xb, 63.6), z, z); dadoL((xb, 63.6), (xa, 63.6), z, z + 1.6); 
dadoL((xb, 61), (ex, 61), 4.8, 4.8)
for z in (3.2, 6.4): dadoL((xa, 63.6), (wx, 63.6), z, z); dadoL((wx, 63.6), (wx, 61), z, z)
dadoL((wx, 61), (xa, 61), 3.2, 3.2); dadoL((xa, 61), (xb, 61), 3.2, 4.8); dadoL((-27.0, 61), (xa, 61), 6.4, 6.4)
def door(x_, y_, z, yaw, no, tint='6A2A20', leaf=True):
    with at(x_, y_, z, yaw):
        boxes([((.08, .05, 2.14), (s * .52, -.02, 1.07)) for s in (-1, 1)] + [((1.12, .05, .08), (0, -.02, 2.14))], WH, lm=.8)
        if leaf:
            bx((.96, .04, 2.06), (0, -.012, 1.05), f'leather@{tint}', b=.012); ln(boxes([((.018, .012, .018), (-.40 + i * .2 + (.1 if j % 2 else 0), -.034, .18 + j * .17), 0, .005) for i in range(5) for j in range(11) if -.40 + i * .2 + (.1 if j % 2 else 0) < .43], 'brass')); lines = [((.004, .003, .26), (-.35 + i * .2 + (.1 if j % 2 else 0) - (.1 if s > 0 else 0) + .0, -.0335, .265 + j * .17), (0, s * 30.5, 0), .001) for i in range(4) for j in range(10) for s in (-1, 1)]; ln(boxes(lines, f'leather@3A1410')); tube([(.38, -.03, 1.0), (.38, -.075, 1.0), (.30, -.075, 1.0)], .009, 'brass', 8, .01); ln(C(.02, .008, (.38, -.034, 1.12), 'brass', (90, 0, 0), 14)); ln(C(.012, .006, (0, -.034, 1.52), 'glass@202020~opacity=.9', (90, 0, 0), 12)); bx((.8, .4, .015), (0, -.32, .008), 'carpet@4A3A2A', R.uniform(-4, 4))
        A.quad(f'no{no}', .10, .075, (0, -.036, 1.68)); ln(C(.022, .02, (.68, -.0, 1.35), 'plastic@2A2420', (90, 0, 0), 16)); ln(C(.009, .012, (.68, -.02, 1.35), 'plastic@E8E0C8', (90, 0, 0), 12))
door(wx, 61.75, 3.2, 90, 3); door(wx, 62.95, 3.2, 90, 4, '2E3A34'); door(wx, 62.3, 6.4, 90, 5, '3A2A20'); door(wx, 62.3, 0, 90, 1, '4A2A1C')
A.quad('floor2', .4, .4, (-27.35, 61.006, 4.98), 180); A.quad('floor3', .4, .4, (-26.75 - .0, 61.006, 8.1), 180); A.framed('rule', .42, .59, (-23.0, 63.6, 3.35), 0, 'metal_brushed', .01)
# post boxes on the south wall, notice, bicycle, pram, pipes, lamp
with at(-24.9, 59, 1.15, 180):
    bx((1.02, .16, .66), (0, -.08, .33), 'metal_painted@4A6A7A~wear=.5', b=.006); boxes([((.31, .012, .30), ((i - 1) * .33, -.166, .17 + j * .32), 0, .004) for i in range(3) for j in range(2)], 'metal_painted@5A7E90~wear=.55'); ln(boxes([((.18, .004, .018), ((i - 1) * .33, -.1735, .27 + j * .32), 0, .001) for i in range(3) for j in range(2)], 'plastic_black')); [ln(C(.009, .006, ((i - 1) * .33, -.172, .08 + j * .32), 'brass', (90, 0, 0), 10)) for i in range(3) for j in range(2)]; [A.quad(f'no{1 + i + 3 * j}', .06, .045, ((i - 1) * .33, -.1735, .19 + j * .32)) for i in range(3) for j in range(2)]; A.quad('news', .16, .10, (.33, -.185, .60), (-20, 0, 6)); ln(bx((.15, .02, .09), (-.33, -.18, .28), 'paper', (-25, 0, 8)))
pt('post', (-24.9, 59.1, 1.55)); A.framed('post', .56, .40, (-26.0, 59, 1.65), 180, 'wood_oak', .02); col((1.0, .2, .7), (-24.9, 59.1, 1.45))
with at(-24.45, 60.64, HF, 3, (-9, 0)): # bicycle leaning on the stair boards
    ST = 'metal_brushed@DADCDC~rough=.24'; f = 'metal_painted@2A5A78~wear=.3'
    for x_ in (-.52, .52):
        lat([(.315, -.015), (.330, -.013), (.338, -.004), (.338, .004), (.330, .013), (.315, .015), (.311, 0), (.315, -.015)], (x_, 0, .34), 'rubber', 48, (90, 0, 0)); lat([(.300, -.011), (.314, -.013), (.314, .013), (.300, .011), (.300, -.011)], (x_, 0, .34), ST, 48, (90, 0, 0)); C(.018, .09, (x_, .045, .34), ST, (90, 0, 0), 14)
        ln(boxes([((.002, .002, .285), (x_ + .158 * math.cos(a), .012 * (-1) ** i, .34 + .158 * math.sin(a)), (0, 90 - math.degrees(a), 0), .0004) for i, a in enumerate(np.arange(28) * math.pi / 14)], ST, plain=True))
        sheet(lambda u, v, x_=x_: (x_ + .362 * math.cos(math.radians((20 if x_ < 0 else 35) + u * (165 if x_ < 0 else 115))), (v - .5) * .052, .34 + .362 * math.sin(math.radians((20 if x_ < 0 else 35) + u * (165 if x_ < 0 else 115)))), 24, 2, f, lm=.6)
    BB, STT, HB, HT = (-.08, 0, .30), (-.215, 0, .74), (.352, 0, .665), (.312, 0, .80)
    [tube(p, r_, f, 12, .01) for p, r_ in (([BB, STT], .014), ([(-.205, 0, .71), (.320, 0, .775)], .013), ([BB, HB], .015), ([HB, HT], .018))]
    for s_ in (-1, 1): tube([BB, (-.12, s_ * .034, .303), (-.52, s_ * .042, .34)], .008, f, 8, .02); tube([(-.21, 0, .70), (-.23, s_ * .032, .675), (-.52, s_ * .042, .34)], .007, f, 8, .02); tube([(.355, 0, .655), (.365, s_ * .040, .635), (.47, s_ * .042, .43), (.52, s_ * .042, .34)], .009, f, 8, .04)
    tube([HT, (.300, 0, .875), (.355, 0, .895)], .011, ST, 10, .02); tube([(.17, -.27, .905), (.27, -.24, .915), (.355, -.10, .895), (.355, .10, .895), (.27, .24, .915), (.17, .27, .905)], .011, ST, 12, .07); [tube([(.13, s_ * .278, .90), (.23, s_ * .256, .912)], .016, 'rubber', 12) for s_ in (-1, 1)]; C(.05, .05, (.415, 0, .80), ST, (0, 90, 0), 24); tube([(.36, 0, .77), (.42, 0, .80)], .006, ST, 6)
    tube([(-.21, 0, .72), (-.243, 0, .835)], .012, ST); sheet(lambda u, v: (-.36 + .27 * u, (v - .5) * 2 * (.085 * (1 - u) ** .8 + .018), .865 + .012 * math.cos(u * 6.28) - .05 * abs(2 * v - 1) ** 2.4), 14, 10, 'leather@3A2214', lm=1); [ln(lat([(.018, 0), (.022, 0), (.022, .05), (.018, .05), (.018, 0)], (-.30, s_ * .04, .80), ST, 14)) for s_ in (-1, 1)]
    lat([(.070, -.002), (.092, -.002), (.092, .002), (.070, .002), (.070, -.002)], (BB[0], -.045, BB[2]), ST, 32, (90, 0, 0)); ln(boxes([((.15, .004, .014), (BB[0], -.045, BB[2]), (0, a, 0), .001) for a in (20, 80, 140)], ST)); bx((.50, .012, .055), (-.30, -.052, .345), f, (0, 5, 0), b=.005)
    for s_, dz_ in ((-1, -1), (1, 1)): tube([(BB[0], s_ * .055, BB[2]), (BB[0] + .03 * dz_, s_ * .075, BB[2] + .16 * dz_)], .008, ST, 8); bx((.09, .07, .022), (BB[0] + .03 * dz_, s_ * .115, BB[2] + .16 * dz_), 'rubber', b=.006)
    col((1.5, .2, .9), (0, 0, .45))
tube([(wx + .08, 59.1, 0), (wx + .08, 59.1, 2.9)], .035, 'metal_painted@C8C2AC', 12); [tube([(wx + .10, 63.45, 0), (wx + .10, 63.45, 9.3)], .04, 'metal_painted@6E9A86', 12), tube([(wx + .20, 63.5, 0), (wx + .20, 63.5, 9.3)], .02, 'metal_painted@6E9A86', 10)]
radiator((-23.3, 63.6, 1.6), 0, 9)
def globe(x_, y_, z, p=26): lat([(0, 0), (.06, .0), (.07, .02), (.05, .04), (0, .04)], (x_, y_, z - .04), 'plastic@2A2624', 20); ln(kit.sphere('gl', .10, (x_, y_, z - .13), 'emissive@FFE2B4~e=5', 20)); lamp((x_, y_, z - .30), p, (1, .82, .58), .1)
globe(-25.2, 60, 2.9, 34); globe(-27.35, 62.3, 3.0, 24); globe(-23.2, 62.3, 4.55 + 0, 22); globe(-27.35, 62.3, 9.3, 34); globe(-23.2, 62.3, 9.3, 20)
lamp((ex + .35, 60, 1.3), 40, (1, .80, .56), 1.1, kind='AREA', size_y=2, rot=(0, 90, 0), rt=False)
with at(ex - .02, 59.44, 0, 180 - 5): bx((1.14, .05, 2.12), (.57, 0, 1.07), 'metal_painted@6A3A2A~wear=.4', b=.006); bx((.7, .06, .9), (.57, 0, 1.45), 'glass_frosted@DCE6E2~opacity=.22,rough=.3'); boxes([((.03, .062, .9), (.57, 0, 1.45)), ((.7, .062, .03), (.57, 0, 1.60)), ((.76, .07, .04), (.57, 0, .99)), ((.76, .07, .04), (.57, 0, 1.91)), ((.04, .07, .94), (.21, 0, 1.45)), ((.04, .07, .94), (.93, 0, 1.45))], 'metal_painted@5E3224~wear=.4'); tube([(1.06, -.03, .95), (1.06, -.08, .97), (1.06, -.08, 1.25), (1.06, -.03, 1.27)], .012, 'brass'); bx((1.0, .06, .2), (.57, 0, .14), 'brass', b=.003); col((1.14, .06, 2.1), (.57, 0, 1.05))
bx((1.0, .7, .016), (-23.0, 60, HF + .008), 'rubber', 90)
bx((1.25, 1.12, .17), (wx + .60, 59.54, .085), TZ, b=.012, world=True); col((1.25, 1.12, .17), (wx + .60, 59.54, .085)) # plinth in the corner, where the rock of the tube comes up 10 cm
with at(-27.6, 59.35, .17, 172): crate((0, 0, 0), 0, (.55, .36, .34)); leaf_plant((0, 0, .34), 12, .42, .07, .2, '3A6030', seed=4)
# ================= the flat
PAR = 'wood_parquet'; hx0, hx1, hy0, hy1 = -28.3, -27.0, 56.0, 60.85; lx0, lx1, ly0, ly1 = -26.9, -22.3, 54.1, 60.85; kx0, kx1, ky0, ky1 = -31.3, -28.4, 55.6, 59.2; CE = 'plaster@EDE8DA'
slab(hx0, hy0, hx1, hy1, F, 'linoleum'); slab(hx0, hy0, hx1, hy1, FH, CE, up=False); slab(lx0 - .1, ly0, lx1, ly1, F, PAR); slab(lx0, ly0, lx1, ly1, FH, CE, up=False); slab(kx0, ky0, kx1 + .1, ky1, F, 'linoleum@A8987C'); slab(kx0, ky0, kx1, ky1, FH, CE, up=False); slab(-27.95, 60.8, -27.0, 61.02, F, 'linoleum', solid=True)
wall((hx0, hy0), (hx1, hy0), F, FH, WPA, thick=.1); wall((hx1, hy0), (hx1, hy1), F, FH, WPA, [(1.0, 1.9, F, F + 2.06)], .10, WH, thick=.1); wall((hx1, hy1), (hx0, hy1), F, FH, WPA, [(.05, .95, F, F + 2.06)], .15, WPD, thick=.15); wall((hx0, hy1), (hx0, hy0), F, FH, WPA, [(2.35, 3.25, F, F + 2.06)], .10, WH, thick=.1)
wall((lx0, ly0), (lx1, ly0), F, FH, WPA); wall((lx1, ly0), (lx1, ly1), F, FH, WPA, [(1.8, 5.0, F, F + 2.2)], .3, 'plaster@DDD8C8'); wall((lx1, ly1), (lx0, ly1), F, FH, WPA, thick=.1); wall((lx0, ly1), (lx0, ly0), F, FH, WPA, [(2.95, 3.85, F, F + 2.06)], .0, WH, thick=.05)
wall((kx0, ky0), (kx1, ky0), F, FH, WPK); wall((kx1, ky0), (kx1, ky1), F, FH, WPK, [(2.0, 2.9, F, F + 2.06)], .0, WH, thick=.05); wall((kx1, ky1), (kx0, ky1), F, FH, WPK); wall((kx0, ky1), (kx0, ky0), F, FH, WPK)
def skirt(p, q, gaps=()):
    d_ = np.array([q[0] - p[0], q[1] - p[1]], float); L_ = np.linalg.norm(d_); d_ /= L_; n_ = np.array([-d_[1], d_[0]]); cuts_ = [0] + [c for g in gaps for c in g] + [L_]
    for a, b in zip(cuts_[::2], cuts_[1::2]):
        if b - a > .02: m = np.array(p) + d_ * (a + b) / 2 + n_ * .009; bx((b - a, .018, .08), (m[0], m[1], F + .04), WPD, math.degrees(math.atan2(d_[1], d_[0])), b=.004); m = np.array(p) + d_ * (a + b) / 2 + n_ * .012; bx((b - a, .024, .03), (m[0], m[1], FH - .015), CE, math.degrees(math.atan2(d_[1], d_[0])), b=.01)
skirt((hx0, hy0), (hx1, hy0)); skirt((hx1, hy0), (hx1, hy1), [(.92, 1.98)]); skirt((hx0, hy1), (hx0, hy0), [(2.27, 3.33)]); skirt((lx0, ly0), (lx1, ly0)); skirt((lx1, ly0), (lx1, ly1), [(1.75, 5.05)]); skirt((lx1, ly1), (lx0, ly1)); skirt((lx0, ly1), (lx0, ly0), [(2.87, 3.93)]); skirt((kx0, ky0), (kx1, ky0)); skirt((kx1, ky0), (kx1, ky1), [(1.92, 2.98)]); skirt((kx1, ky1), (kx0, ky1))
def frame(x_, y_, yaw, w_=.9): 
    with at(x_, y_, F, yaw): boxes([((.075, .022, 2.12), (s * (w_ / 2 + .035), -.011, 1.06)) for s in (-1, 1)] + [((w_ + .15, .022, .075), (0, -.011, 2.10))], WH)
frame(hx1, 57.45, -90); frame(lx0, 57.45, 90); frame(hx0, 58.05, 90); frame(kx1, 58.05, -90); frame(-27.5, hy1, 0)
with at(-27.94, 60.80, F, -88): bx((.88, .045, 2.03), (.44, 0, 1.02), 'leather@6A2A20', b=.008); ln(boxes([((.016, .012, .016), (.08 + i * .18, s * .024, .15 + j * .22), 0, .005) for i in range(5) for j in range(9) for s in (-1, 1)], 'brass')); tube([(.80, -.03, 1.0), (.80, -.07, 1.0), (.72, -.07, 1.0)], .009, 'brass', 8, .01); col((.88, .05, 2.03), (.44, 0, 1.02)); ln(tube([(.80, .03, 1.2), (.72, .06, 1.16), (.70, .05, 1.10)], .002, 'chrome', 6))
with at(-27.65, hy0, F, 180): # bathroom door, closed, with a note
    boxes([((.075, .03, 2.1), (s * .44, -.015, 1.05)) for s in (-1, 1)] + [((.95, .03, .075), (0, -.015, 2.08))], WH); bx((.80, .035, 2.04), (0, -.012, 1.02), WH, b=.006); boxes([((.56, .02, .62), (0, -.028, z), 0, .012) for z in (.45, 1.55)], WH); C(.018, .05, (-.32, -.03, 1.0), 'chrome', (90, 0, 0)); A.quad('post', .20, .143, (.05, -.0415, 1.55))
# hall: coats, shoes, mirror, telephone, shelf
with at(hx0, 59.75, F, 90):
    bx((1.35, .025, .95), (0, -.0125, 1.42), OAK, b=.004); bx((1.4, .28, .025), (0, -.14, 1.92), OAK); [ln(tube([(x_, -.02, 1.75), (x_, -.09, 1.72), (x_, -.10, 1.78)], .006, 'brass', 8, .02)) for x_ in (-.55, -.28, 0, .28, .55)]; hook_coat((-.50, -.07, 1.75), 0, '5A5040', 1.05, .42, 1); hook_coat((-.16, -.07, 1.75), 0, '7A2E28', .80, .36, 2); hook_coat((.20, -.07, 1.75), 0, '2E3A4C', 1.0, .42, 3); hook_coat((.55, -.07, 1.73), 0, 'C8A84A', .55, .28, 4)
    lat([(0, .0), (.10, .0), (.13, .02), (.10, .02), (.10, .09), (.09, .13), (0, .14)], (-.4, -.15, 1.935), 'fabric@6A5A44', 24); lat([(0, .0), (.10, .0), (.115, .05), (.09, .12), (0, .14)], (.1, -.15, 1.935), 'fabric@3A3A40', 24); bx((.3, .22, .16), (.45, -.14, 2.02), 'paper', 5, b=.004)
    bx((1.2, .28, .04), (0, -.15, .30), OAK); boxes([((.03, .28, .30), (s * .58, -.15, .15)) for s in (-1, 1)], OAK)
    for i, (x_, c, h_) in enumerate(((-.45, '2A2018', .10), (-.18, '5A3A24', .24), (.12, '7A2A24', .09), (.40, '2A3448', .08))):
        for s in (-1, 1): bx((.09, .25, .06), (x_ + s * .055, -.16, .35 if i != 1 else .35), f'leather@{c}', R.uniform(-5, 5), b=.028); h_ > .12 and lat([(.045, 0), (.05, .1), (.052, .22), (.047, .22), (.04, .1)], (x_ + s * .055, -.09, .35), f'leather@{c}', 16); h_ < .12 and lat([(.035, 0), (.04, .05), (.035, .05), (.03, 0)], (x_ + s * .055, -.10, .37), f'leather@{c}', 14)
    col((1.3, .22, 1.9), (0, -.11, .95))
with at(hx1, 59.4, F, -90): bx((.46, .02, .92), (0, -.01, 1.5), WPD, b=.006); bx((.40, .006, .86), (0, -.022, 1.5), 'chrome@E0E0E0~rough=.04', b=.002); bx((.5, .16, .03), (0, -.08, .98), WPD, b=.006); bx((.18, .14, .06), (.1, -.08, 1.025), 'plastic@7A1E1A~rough=.2', b=.02); tube([(.02, -.08, 1.08), (.03, -.08, 1.10), (.17, -.08, 1.10), (.18, -.08, 1.08)], .016, 'plastic@7A1E1A~rough=.2', 10, .02); ln(C(.035, .012, (.1, -.11, 1.053), 'plastic@E8E0D0', (18, 0, 0), 20)); A.quad('env', .16, .10, (-.12, -.08, .997), (-90, 0, 20)); ln(tube([(-.18, -.06, 1.0), (-.16, -.09, 1.0), (-.19, -.11, 1.0)], .004, 'brass', 6))
switch((hx1, 60.55, F + 1.4), -90); A.framed('ph0', .2, .145, (hx1, 58.5, F + 1.62), -90); A.framed('ph1', .2, .145, (hx1, 58.75, F + 1.45), -90); globe(-27.65, 58.6, FH, 20); bx((.6, 1.5, .012), (-27.65, 59.6, F + .006), 'carpet@5A4A3A', 1.5, b=.003)
# ---- living room
rug_z = F + .006; A.quad('rug2', 2.6, 1.76, (-24.6, 56.6, F + .012), (-90, 0, 90), 'carpet@FFFFFF', 'rough=.95,scale=.11,n=.7'); bx((1.76, 2.6, .010), (-24.6, 56.6, F + .005), 'carpet@3A1A14', b=.002)
[ln(boxes([((.004, .05, .004), (-24.6 - .86 + i * .0245, 56.6 + s * 1.32, F + .004), R.uniform(-12, 12), .001) for i in range(71)], 'fabric@D8C8A0', plain=True)) for s in (-1, 1)]
A.quad('rug', 2.35, 1.53, (lx0 + .016, 55.62, F + 1.62), 90, 'carpet@FFFFFF', 'rough=.95,scale=.11,n=.7'); bx((2.35, .012, 1.53), (lx0 + .007, 55.62, F + 1.62), 'carpet@3A1A14', 90, b=.002); tube([(lx0 + .02, 54.44, F + 2.395), (lx0 + .02, 56.8, F + 2.395)], .008, 'brass')
with at(lx0 + .02, 55.6, F, 90): # sofa bed, half made
    SB = 'fabric@8A6A3A'; bx((2.0, .86, .22), (0, -.46, .19), WPD, b=.012); bx((1.96, .84, .17), (0, -.47, .37), SB, b=.05); bx((1.96, .16, .46), (0, -.10, .66), SB, (-10, 0, 0), b=.06); [bx((.10, .88, .52), (s * 1.03, -.45, .32), WPD, b=.02) for s in (-1, 1)]; [bx((.12, .86, .03), (s * 1.03, -.45, .59), OAK, b=.012) for s in (-1, 1)]
    def quilt(u, v): x_, y_ = -.20 + u * 1.12, -.90 + v * .74; e = max(0, .10 - v) / .10; return (x_ + .02 * math.sin(v * 9), y_ - .02 * e, .50 - .26 * e * e + .018 * math.sin(u * 13 + v * 5) * math.sin(v * 8 + 1) + .02 * math.exp(-((u - .02) / .05) ** 2))
    sheet(quilt, 40, 28, 'quilt@A8B8C0', lm=1); sheet(lambda u, v: (-.30 + u * .22, -.89 + v * .72, .512 + .035 * math.sin(u * math.pi) + .012 * math.sin(v * 14 + u * 4)), 8, 24, 'fabric@E8E4DA', lm=1)
    def pil(cx, cy, cz, w_, d_, h_, m_, yw=0):
        with at(cx, cy, cz, yw): o = sheet(lambda u, v: ((u - .5) * w_ * (1 - .10 * math.sin(v * math.pi) ** 1 * abs(2 * u - 1) ** 4 * 0), (v - .5) * d_, h_ * (max(0, 1 - abs(2 * u - 1) ** 3.2) * max(0, 1 - abs(2 * v - 1) ** 3.2)) ** .55 + .006 * math.sin(u * 17 + v * 9)), 20, 16, m_); sheet(lambda u, v: ((u - .5) * w_, (v - .5) * d_, -h_ * .12 * (max(0, 1 - abs(2 * u - 1) ** 3) * max(0, 1 - abs(2 * v - 1) ** 3)) ** .5), 10, 8, m_)
    pil(-.66, -.47, .47, .56, .58, .15, 'fabric@E4E0D4', 5); pil(.78, -.35, .50, .40, .40, .13, 'fabric@7A2A24', 30)
    col((2.16, .9, .5), (0, -.45, .25)); col((2.1, .22, .9), (0, -.11, .45))
pt('bed', (-26.4, 55.6, F + .55))
with at(-26.55, 54.32, F, 0): # night stool with lamp
    bx((.40, .36, .03), (0, 0, .50), OAK); boxes([((.03, .03, .49), (a * .16, b * .14, .245)) for a in (-1, 1) for b in (-1, 1)], OAK); lat([(0, 0), (.06, 0), (.065, .01), (.02, .03), (.035, .08), (.045, .13), (.02, .19), (.01, .22), (0, .22)], (0, .03, .515), 'plastic@3A6A5A~rough=.15', 24); shade(.13, .08, .15, (0, .03, .73), 'emissive@F0B060~e=1.6'); bulb((0, .03, .77), 16, .022); lamp((0, .03, .78), 11, (1, .68, .38), .03); boxes([((.16, .11, .02), (-.06, -.1, .526), 15), ((.15, .105, .018), (-.05, -.1, .545), 4)], 'fabric@2A3A5A'); col((.4, .36, .55), (0, 0, .27)); ln(tube([(.08, -.12, .52), (.10, -.10, .545), (.14, -.10, .545)], .002, 'brass', 6))
# window wall
yw0, yw1 = 55.9, 59.1; X = lx1 + .12
WF = 'plastic@ECEAE2~rough=.32'; X = lx1 + .20 # frame stands two thirds into the wall: a real reveal on the room side
bx((.30, 2.3, .85), (lx1 + .15, 57.05, F + .425), 'plaster@DAD7CC', b=.004); bx((.40, 2.40, .038), (lx1 + .02, 57.05, F + .87), WF, b=.012); bx((.02, 2.3, .03), (lx1 - .015, 57.05, F + .838), WF, b=.004)
def sash(y0, y1, z0, z1, x_, t=.052, d_=.045): boxes([((d_, t, z1 - z0), (x_, y_, (z0 + z1) / 2), 0, .008) for y_ in (y0 + t / 2, y1 - t / 2)] + [((d_, y1 - y0 - 2 * t + .004, t), (x_, (y0 + y1) / 2, z_), 0, .008) for z_ in (z0 + t / 2, z1 - t / 2)], WF, lm=1); boxes([((.012, .012, z1 - z0 - 2 * t), (x_ - .012, y_, (z0 + z1) / 2), 0, .003) for y_ in (y0 + t + .004, y1 - t - .004)] + [((.012, y1 - y0 - 2 * t, .012), (x_ - .012, (y0 + y1) / 2, z_), 0, .003) for z_ in (z0 + t + .004, z1 - t - .004)], WF); bx((.005, y1 - y0 - 2 * t, z1 - z0 - 2 * t), (x_, (y0 + y1) / 2, (z0 + z1) / 2), 'glass~opacity=.03')
def handle(y_, z_): bx((.010, .026, .085), (X - .040, y_, z_), 'brass', b=.003); tube([(X - .045, y_, z_), (X - .075, y_, z_), (X - .075, y_, z_ - .10)], .0065, 'brass', 8, .012)
# fixed outer frame, then the opening parts standing proud of it: a wide casement, a narrow one with its small airing pane, the balcony door
boxes([((.09, .055, 1.32), (X + .01, y_, F + 1.545), 0, .008) for y_ in (yw0 + .028, 57.30, 58.17)] + [((.09, 2.3, .05), (X + .01, 57.05, F + z), 0, .008) for z in (.91, 2.175)], WF, lm=.8)
sash(yw0 + .050, 57.278, F + .930, F + 2.155, X - .012); sash(57.322, 58.148, F + .930, F + 1.745, X - .012); sash(57.322, 58.148, F + 1.752, F + 2.155, X - .012, .045); handle(57.253, F + 1.50); handle(57.348, F + 1.32)
boxes([((.09, .06, 2.18), (X + .01, y_, F + 1.09), 0, .008) for y_ in (58.225, 59.07)] + [((.09, .8, .06), (X + .01, 58.65, F + z), 0, .008) for z in (.03, 2.17)], WF); sash(58.262, 59.035, F + .80, F + 2.135, X - .012, .075); boxes([((.045, .09, .75), (X - .012, y_, F + .435), 0, .008) for y_ in (58.307, 58.990)] + [((.045, .60, .10), (X - .012, 58.648, F + .11), 0, .008), ((.028, .60, .62), (X - .012, 58.648, F + .47), 0, .006)], WF); handle(58.300, F + 1.08)
pt('balcony', (X - .08, 58.5, F + 1.05)); col((.12, 3.2, 2.2), (X, 57.5, F + 1.1)); col((.30, 2.3, .9), (lx1 + .1, 57.05, F + .45))
lamp((X + .10, 57.5, F + 1.5), 120, (.80, .89, 1), 3.0, kind='AREA', size_y=1.9, rot=(0, 90, 0), rt=False)
tube([(lx1 - .13, 55.55, F + 2.44), (lx1 - .13, 59.45, F + 2.44)], .012, 'brass'); [lat([(0, 0), (.022, .01), (.028, .03), (.018, .05), (0, .055)], (lx1 - .13, y_, F + 2.44), 'brass', 14, (90 * s, 0, 0)) for y_, s in ((55.55, 1), (59.45, -1))]; tube([(lx1 - .075, 55.6, F + 2.40), (lx1 - .075, 59.4, F + 2.40)], .006, 'brass')
DRP = 'fabric@6E4630'; curtain(.60, 2.34, (lx1 - .13, 55.86, F + .05), -90, DRP, .042, 6, lm=3); curtain(.52, 2.34, (lx1 - .13, 59.26, F + .05), -90, DRP, .042, 5, lm=3)
def net(y0, y1, folds, seed): # hangs in deep uneven folds from the inner rod, gathered to the side
    g_ = random.Random(seed); ph = [g_.random() * 6.28 for _ in range(4)]; W_ = y1 - y0
    def f_(u, v): q = 1 - v; b_ = u * folds * 6.283 + .9 * math.sin(u * 9 + ph[0]); return (lx1 - .068 + (.017 + .010 * q) * math.sin(b_) + .006 * math.sin(2.3 * b_ + ph[1] + q * 1.4), y0 + W_ * u * (1 - .10 * q * u) + .010 * math.cos(b_), F + .905 + 1.49 * v + .004 * math.sin(b_))
    o_ = sheet(f_, folds * 14, 10, 'fabric@ECE8DE~net=1', both=False, uv=lambda a, b: (a * W_ * 1.9, b * 1.49)); o_['nolm'] = 1
net(55.98, 56.86, 11, 3); net(58.02, 58.30, 6, 5)
radiator((lx1, 57.0, F), -90, 14, .52)
for i, (y_, s) in enumerate(((57.02, 11), (57.50, 12), (57.86, 14))): leaf_plant((lx1 + .06, y_, F + .89), 12 + i, .20 + .04 * i, .04, .11, ('3F6A2C', '5A8A3A', '2F5A34')[i], seed=s)
A.framed('ph2', .14, .10, (lx1 - .07, 57.27, F + .945), -80); cup((lx1 - .06, 57.68, F + .89), 'C8D0C8')
# TV on a cabinet
with at(-22.68, 54.95, F, -90):
    bx((1.1, .46, .46), (0, 0, .30), WPD, b=.01); boxes([((.52, .02, .38), (s * .27, -.235, .30), 0, .006) for s in (-1, 1)], WPD); boxes([((.04, .04, .08), (a * .48, b * .16, .04)) for a in (-1, 1) for b in (-1, 1)], 'metal_dark'); [C(.012, .02, (s * .05, -.245, .32), 'brass', (90, 0, 0)) for s in (-1, 1)]; col((1.1, .5, 1.0), (0, 0, .5))
    bx((.72, .40, .48), (-.05, .02, .775), WPD, b=.02); bx((.70, .02, .46), (-.05, -.19, .775), 'plastic@3A302A~rough=.3', b=.012); bx((.52, .02, .40), (-.125, -.198, .785), 'plastic_black', b=.03); boxes([((.10, .012, .20), (.225, -.202, .68))], 'metal_brushed'); ln(boxes([((.09, .01, .004), (.225, -.21, .60 + i * .016)) for i in range(10)], 'plastic_black')); [ln(C(.022, .02, (.225, -.20, z), 'metal_brushed', (90, 0, 0), 16)) for z in (.93, .86)]; [ln(tube([(-.05, .05, 1.015), (-.05 + s * .22, .08, 1.45)], .003, 'chrome', 6)) for s in (-1, 1)]; sheet(lambda u, v: (-.05 + (u - .5) * .44, -.14 + v * .30, 1.017 - (0 if v > .12 else (.12 - v) * .8)), 12, 8, 'fabric@F0ECE0'); lat([(0, 0), (.03, 0), (.045, .05), (.025, .10), (.03, .14), (.027, .14), (.02, .10), (0, .02)], (-.18, .02, 1.02), 'glass@3A6A9A~opacity=.6', 16)
    A.framed('land', .24, .16, (.10, .10, 1.12), -6)
pt('tv', (-22.68 - .2095, 54.95 + .125, F + .785), 90); lamp((-23.3, 55.0, F + .85), 4, (.55, .75, 1), .3)
# bookshelf wall unit on the north side
with at(-24.75, ly1 - .005, F, 0):
    W, D, H_ = 3.6, .38, 2.15; n = 4; cw = W / n; boxes([((.03, D, H_), (-W / 2 + i * cw, -D / 2, H_ / 2 + .02)) for i in range(n + 1)] + [((W, D, .03), (0, -D / 2, z)) for z in (.10, .62, H_)] + [((W, .02, .09), (0, -D + .03, .05))], WPD, lm=.9); bx((W, .012, H_ - .1), (0, -.008, H_ / 2), WPD, b=.001); boxes([((cw - .03, .02, .49), (-W / 2 + (i + .5) * cw, -D + .005, .36), 0, .005) for i in range(n)], WPD); ln(boxes([((.10, .02, .012), (-W / 2 + (i + .5) * cw, -D - .015, .55), 0, .004) for i in range(n)], 'brass')); col((W, D, H_), (0, -D / 2, H_ / 2))
    for i in range(n):
        x0 = -W / 2 + i * cw + .02; L_ = cw - .04; zs = [.635, 1.02, 1.40, 1.77] if i != 1 else [.635, 1.30]; boxes([((L_, D - .06, .02), (x0 + L_ / 2, -D / 2 + .01, z - .010)) for z in zs[1:]], WPD)
        for j, z in enumerate(zs):
            if i == 1 and j == 0: # glass niche with crystal
                [tumbler((x0 + .12 + .1 * q, -.2 + .06 * (q % 2), z), .03, .10) for q in range(6)]; tea((x0 + .75, -.2, z)); [ln(bx((L_ / 2, .005, .62), (x0 + L_ * (.25 + .5 * q), -D + .03 + .008 * q, z + .32), 'glass~opacity=.05')) for q in (0, 1)]; bx((L_, .004, .6), (x0 + L_ / 2, -.02, z + .31), 'chrome@E0D8C8~rough=.05'); lat([(0, 0), (.05, 0), (.09, .08), (.10, .14), (.097, .14), (.05, .012), (0, .012)], (x0 + .42, -.15, z), 'glass@E8D8C0~opacity=.3', 12, sharp=10); plate((x0 + .2, -.1, z + .0), .09); continue
            f_ = R.uniform(.55, .95); books(L_ - .02, .33 if len(zs) > 2 else .34, (x0 + .01, -D + .09, z), 0, .2, fill=f_, lm=1.1)
            if f_ < .85: 
                q = R.randrange(3); xx = x0 + L_ * f_ + .05
                if q == 0: A.framed(f'ph{(i + j) % 5}', .13, .095, (min(xx + .03, x0 + L_ - .10), -.2, z + .08), 0)
                elif q == 1: lat([(0, 0), (.035, 0), (.05, .06), (.03, .12), (.035, .15), (.03, .15), (0, .02)], (xx, -.2, z), 'plastic@B8683A~rough=.2', 20)
                else: kit.sphere('g', .05, (xx, -.2, z + .07), 'mars_rock', 20); ln(C(.03, .02, (xx, -.2, z), 'brass'))
    bx((.5, .3, .22), (-1.2, -.19, H_ + .125), 'leather@5A3A24', 4, b=.015); bx((.4, .3, .16), (1.1, -.19, H_ + .095), 'paper', -6); leaf_plant((.25, -.18, H_ + .015), 14, .30, .05, .13, '4A7A34', seed=21, up=.4)
# armchair, floor lamp, little table with the chess magazine
with at(-23.35, 59.35, F, -40):
    CH_ = 'fabric@4A6A5C'; bx((.60, .60, .16), (0, -.04, .36), CH_, b=.05); bx((.60, .14, .62), (0, .27, .66), CH_, (-14, 0, 0), b=.05); [bx((.05, .62, .04), (s * .35, -.02, .60), OAK, b=.015) for s in (-1, 1)]; boxes([((.04, .04, .60), (s * .35, q, .30), (0, 0, 0), .01) for s in (-1, 1) for q in (-.28, .26)] + [((.66, .04, .06), (0, q, .26)) for q in (-.28, .26)], OAK); col((.76, .72, .6), (0, 0, .3)); col((.7, .2, 1.0), (0, .3, .5)); bx((.36, .10, .34), (0, .14, .60), 'fabric@C87A3A', (-20, 8, 0), b=.045)
lat([(0, 0), (.14, 0), (.145, .012), (.12, .025), (.02, .035), (.012, .06), (.012, 1.45), (0, 1.45)], (-22.75, 59.75, F), 'brass', 24); shade(.22, .14, .24, (-22.75, 59.75, F + 1.42), 'emissive@F0C078~e=1.5'); bulb((-22.75, 59.75, F + 1.50), 18, .028); lamp((-22.75, 59.75, F + 1.51), 26, (1, .76, .50), .03); col((.2, .2, 1.6), (-22.75, 59.75, F + .8))
lat([(0, .52), (.26, .52), (.27, .53), (.26, .545), (0, .545)], (-24.35, 59.75, F), WPD, 32); boxes([((.03, .03, .54), (-24.35 + .18 * math.cos(a), 59.75 + .18 * math.sin(a), F + .26), (0, 0, 0)) for a in (.5, 2.6, 4.7)], OAK); A.quad('news', .22, .31, (-24.35, 59.75, F + .548), (-90, 0, 40)); tea((-24.2, 59.62, F + .545)); col((.5, .5, .55), (-24.35, 59.75, F + .27))
# south wall: plant rack with grow lamp, pictures
with at(-24.35, ly0, F, 180):
    boxes([((.03, .03, 1.35), (a * .48, b * .11 - .14, .675)) for a in (-1, 1) for b in (-1, 1)], OAK); boxes([((1.0, .27, .02), (0, -.14, z)) for z in (.12, .55, 1.33)], OAK); bx((.9, .14, .04), (0, -.14, 1.30), 'metal_painted@D8D8D0', b=.01); [ln(C(.012, .84, (-.42, -.11 - .05 * i, 1.272), 'emissive@FFC8E8~e=9', (0, 90, 0), 8)) for i in range(2)]; lamp((0, -.14, 1.24), 16, (1, .70, .86), .8, kind='AREA', size_y=.12)
    [leaf_plant((x_, -.14, .56), n_, l_, w_, h_, g_, p_, s_) for x_, n_, l_, w_, h_, g_, p_, s_ in ((-.36, 16, .20, .05, .11, '4A7A2C', '9A4A2C', 1), (-.10, 22, .16, .02, .10, '6A9A4A', 'D8D0B8', 2), (.14, 12, .26, .06, .12, '2F5A2C', '3A5A7A', 3), (.38, 18, .20, .04, .11, '5A8A34', '9A4A2C', 5))]; [ln(kit.sphere('tm', .022, (.14 + .06 * math.cos(q * 2), -.14 + .06 * math.sin(q * 2), .76 + .04 * q), ('plastic@C8301C~rough=.12', 'plastic@D87A20~rough=.12', 'plastic@8AA040~rough=.12')[q], 14)) for q in range(3)]; lat([(0, 0), (.08, 0), (.085, .02), (.085, .14), (.08, .14), (.078, .02), (0, .012)], (-.3, -.14, .13), 'metal_painted@3A6A7A', 20); tube([(-.22, -.14, .16), (-.12, -.14, .28)], .009, 'metal_painted@3A6A7A', 8); books(.5, .3, (-.05, -.24, .13), 0, .2); leaf_plant((.25, -.14, 1.34), 15, .3, .045, .12, '3A6A34', seed=9, up=.3); col((1.0, .3, 1.35), (0, -.14, .68))
pt('plants', (-24.35, ly0 + .15, F + .8)); A.framed('ph3', .30, .22, (-25.6, ly0, F + 1.7), 180); A.framed('ph4', .22, .16, (-25.6, ly0, F + 1.42), 180); clock((-23.35, ly0, F + 1.95), 180, A, r=.13); A.quad('kid2', .26, .19, (-23.35, ly0 + .005, F + 1.55), 180, curl=.006)
# desk corner by the door: drawing pinned to the wall
with at(lx0 + .30, 59.5, F, 90): table(1.0, .52, .74, 'wood_oak@A87A4A', 'wood_oak@A87A4A')
A.quad('kid', .40, .295, (lx0 + .006, 59.45, F + 1.42), 90, curl=.012); [ln(C(.006, .006, (lx0 + .012, 59.45 + s * .17, F + 1.545), 'plastic@C83028', (0, 90, 0), 10)) for s in (-1, 1)]; pt('drawing', (lx0 + .04, 59.45, F + 1.42)); A.framed('ph1', .15, .11, (lx0 + .16, 59.85, F + .82), 80); lat([(0, 0), (.035, 0), (.037, .09), (.034, .09), (.032, .01), (0, .01)], (lx0 + .18, 59.15, F + .74), 'plastic@2A5A7A', 16); [ln(C(.0035, .16, (lx0 + .18 + .01 * i, 59.15, F + .75), 'metal_painted@' + c, (8 * i - 8, 10 - 8 * i, 0), 6)) for i, c in enumerate(('C8302A', 'E0A020', '3A8A4A'))]; books(.35, .24, (lx0 + .22, 59.62, F + .74), 90, .17, lean=False) if 0 else None; A.quad('letter', .15, .2, (lx0 + .36, 59.4, F + .744), (-90, 0, 80))
with at(lx0 + .78, 59.45, F, -75): chair('fabric@5A6A7A', OAK)
switch((lx0, 58.15, F + 1.35), 90); pt('switch', (lx0 + .02, 58.15, F + 1.35)); socket((lx0, 56.92, F + .3), 90)
# ceiling lamp: three glass bells
tube([(-24.6, 57.3, FH), (-24.6, 57.3, F + 2.28)], .010, 'brass'); C(.05, .03, (-24.6, 57.3, FH - .03), 'brass')
for i in range(3): a = i * 2.094 + .4; cx_, cy_ = -24.6 + .22 * math.cos(a), 57.3 + .22 * math.sin(a); tube([(-24.6, 57.3, F + 2.32), (-24.6 + .12 * math.cos(a), 57.3 + .12 * math.sin(a), F + 2.30), (cx_, cy_, F + 2.38), (cx_, cy_, F + 2.32)], .007, 'brass', 8, .04); ln(lat([(.085, 0), (.075, .05), (.045, .09), (.02, .10)], (cx_, cy_, F + 2.22), 'emissive@FFE0A8~e=3', 22)); ln(lat([(.02, .098), (.043, .088), (.073, .05), (.083, 0)], (cx_, cy_, F + 2.22), 'emissive@FFE0A8~e=4', 22))
lamp((-24.6, 57.3, F + 2.12), 44, (1, .86, .68), .16)
# ---- kitchen
with at(kx0, 57.45, F, 90): # counter run against the west wall; local x runs along y
    TOP = 'linoleum@8A9A8A'; bx((1.55, .58, .035), (.30, -.29, .885), TOP, b=.008); bx((1.5, .54, .78), (.30, -.27, .48), 'plastic@C2CCB4~rough=.35', b=.006); boxes([((.36, .02, .62), (-.27 + i * .375, -.55, .46), 0, .008) for i in range(4)], 'plastic@CFD8C0~rough=.28'); ln(boxes([((.10, .02, .012), (-.27 + i * .375, -.572, .70), 0, .004) for i in range(4)], 'chrome')); bx((1.5, .05, .08), (.3, -.50, .05), 'metal_dark'); col((1.55, .6, .9), (.3, -.3, .45))
    bx((2.4, .010, .55), (-.1, -.005, 1.18), 'tile_small', b=.001, world=True)
    # enamel sink and tap
    lat([(0, .0), (.14, .0), (.18, .10), (.20, .145), (.215, .15), (.215, .142)][::1], (.62, -.30, .755), ENA, 32) if 0 else None; bx((.48, .42, .03), (.62, -.30, .905), ENA, b=.012); bx((.38, .30, .004), (.62, -.31, .9225), 'metal_painted@B8B8AC~rough=.2', b=.001); ln(C(.022, .003, (.62, -.31, .925), 'chrome', seg=16)); tube([(.62, -.05, 1.12), (.62, -.12, 1.12), (.62, -.14, 1.22), (.62, -.29, 1.20), (.62, -.30, 1.14)], .010, 'chrome', 10, .04); [ln(lat([(0, 0), (.022, 0), (.026, .01), (.02, .025), (0, .028)], (.62 + s * .07, -.03, 1.12), f'plastic@{c}', 12, (90, 0, 0))) for s, c in ((-1, 'B03020'), (1, '2A5A9A'))]; tube([(.53, -.02, 1.12), (.71, -.02, 1.12)], .012, 'chrome')
    # stove
    with at(-.90, 0, 0): bx((.52, .56, .84), (0, -.29, .44), ENA, b=.018); bx((.54, .58, .03), (0, -.29, .875), 'metal_dark', b=.008); [lat([(0, 0), (.085, 0), (.088, .008), (.08, .016), (.02, .012), (0, .012)], (a * .125, -.29 + b * .13, .888), 'metal_dark', 24) for a in (-1, 1) for b in (-1, 1)]; bx((.50, .015, .30), (0, -.02, 1.05), ENA, b=.006); bx((.42, .02, .40), (0, -.575, .42), ENA, b=.012); bx((.28, .01, .18), (0, -.587, .44), 'glass@181410~opacity=.9'); tube([(-.18, -.59, .66), (-.18, -.62, .66), (.18, -.62, .66), (.18, -.59, .66)], .008, 'chrome', 8, .01); [(ln(lat([(0, 0), (.022, 0), (.022, .018), (.012, .022), (0, .022)], (-.18 + i * .09, -.572, .77), 'plastic_black', 14, (90, 0, 0)))) for i in range(5)]; col((.52, .6, .9), (0, -.3, .45))
    x_ = -1.025; lat([(0, 0), (.09, 0), (.10, .012), (.10, .12), (.103, .125), (.098, .125), (.095, .012), (0, .012)], (x_, -.42, .905), 'metal_painted@B8402A~rough=.15,wear=.2', 28); lat([(.103, .126), (.09, .14), (.02, .155), (.012, .175), (.018, .185), (0, .19)][::1], (x_, -.42, .905), 'metal_painted@B8402A~rough=.15,wear=.2', 28)
    lat([(0, 0), (.09, 0), (.10, .015), (.09, .08), (.05, .13), (.02, .135), (.015, .155), (0, .16)], (-.775, -.17, .905), 'metal_painted@E8E4D8~rough=.14,wear=.25', 28); tube([(-.70, -.17, .97), (-.655, -.17, 1.01), (-.64, -.17, 1.06)], .012, 'metal_painted@E8E4D8~rough=.14', 10, .03); tube([(-.85, -.17, 1.0), (-.86, -.17, 1.12), (-.70, -.17, 1.12), (-.70, -.17, 1.02)], .006, 'plastic_black', 8, .03)
    lat([(0, 0), (.11, 0), (.125, .035), (.12, .035), (.108, .006), (0, .006)], (-.775, -.42, .905), 'metal_dark', 28); bx((.18, .025, .015), (-.62, -.44, .935), 'plastic_black', 6, b=.006)
    # upper cabinets, jars on a shelf, utensils
    bx((1.5, .32, .62), (.30, -.16, 1.86), 'plastic@C2CCB4~rough=.35', b=.008); boxes([((.36, .018, .58), (-.27 + i * .375, -.328, 1.86), 0, .008) for i in range(4)], 'plastic@CFD8C0~rough=.28'); ln(boxes([((.012, .02, .09), (-.27 + i * .375 + (.14 if i % 2 == 0 else -.14), -.345, 1.64), 0, .004) for i in range(4)], 'chrome')); bx((.62, .15, .02), (-.90, -.075, 1.62), OAK); col((1.5, .34, .62), (.3, -.17, 1.86))
    for i in range(4): xx = -1.13 + i * .15; C(.055, .15, (xx, -.075, 1.63), ('metal_painted@D8D4C4', 'metal_painted@C89A3A', 'metal_painted@C8685A', 'metal_painted@8A9A6A')[i], seg=24); q = A.r[f'jar{i}']; ln(sheet(lambda a, b: (xx + .0562 * math.sin((a - .5) * 1.7), -.075 - .0562 * math.cos((a - .5) * 1.7), 1.67 + b * .06), 6, 1, A.mat(opt='scale=.3'), both=False, uv=lambda a, b: (q[0] + a * (q[2] - q[0]), q[1] + b * (q[3] - q[1])))); ln(C(.057, .02, (xx, -.075, 1.775), 'metal_painted@E8E0CC', seg=24))
    tube([(-1.15, -.03, 1.42), (-.65, -.03, 1.42)], .006, 'chrome'); [(ln(C(.004, .22, (-1.08 + i * .1, -.04, 1.19), 'metal_brushed', seg=8)), ln(lat([(0, 0), (.028, .003), (.034, .012), (.03, .012), (0, .005)], (-1.08 + i * .1, -.045, 1.17), 'metal_brushed', 16, (70, 0, 0)))) for i in range(4)]
    boxes([((.34, .22, .018), (.05, -.30, .912), 8), ((.12, .10, .08), (.02, -.28, .96), 25, .03)], 'wood_oak@C89A60'); ln(bx((.20, .022, .003), (.12, -.38, .923), 'metal_brushed', -20)); plate((.98, -.32, .903), .1); plate((.98, -.32, .915), .1); cup((.98, -.2, .903), 'C84A3A'); bx((.05, .03, .30), (.95, -.02, 1.25), 'fabric@C84A3A', b=.008)
    pt('tap', (.62, -.30, 1.16)); tube([(.62, -.02, .92), (.62, -.02, 1.12)], .009, 'copper'); lamp((.3, -.30, 1.52), 9, (1, .84, .62), .8, kind='AREA', size_y=.05); ln(C(.010, .8, (-.1, -.30, 1.535), 'emissive@FFE4B8~e=7', (0, 90, 0), 8))
# fridge at the north-west corner
FX, FY = kx0 + .32, ky1 - .34
with at(FX, FY, F, 0): 
    boxes([((.04, .56, 1.40), (s * .28, 0, .78), 0, .015) for s in (-1, 1)] + [((.60, .56, .05), (0, 0, 1.485), 0, .02), ((.60, .56, .10), (0, 0, .10), 0, .012), ((.56, .03, 1.38), (0, .265, .78), 0, .004)], ENA); boxes([((.52, .50, .012), (0, 0, z)) for z in (.15, .52, .85, 1.18)], 'plastic@E8EEF0'); ln(kit.sphere('lem', .036, (.1, -.1, 1.225), 'plastic@F0D020~rough=.35', 16)); [ln(C(.045, .13, (-.15 + .12 * i, .05, .856), f'glass@{c}~opacity=.6', seg=16)) for i, c in enumerate(('6A8A3A', 'C8A040'))]; bx((.2, .11, .10), (-.05, 0, .575), 'wood_oak@B07A3A', 10, b=.03); boxes([((.08, .03, .22), (.18, -.05, .63))], 'paper', lm=1); lamp((0, -.1, 1.38), 1.2, (1, .95, .85), .03, rt=False); col((.62, .60, 1.5), (0, 0, .75))
    lat([(0, 0), (.10, 0), (.15, .07), (.155, .075), (.145, .07), (.095, .008), (0, .008)], (0, 0, 1.51), 'wood_oak', 24); [ln(kit.sphere('ap', .04, (.05 * math.cos(q * 2.1), .05 * math.sin(q * 2.1), 1.565), 'plastic@A8482A~rough=.35' if q else 'plastic@D8781C~rough=.5', 14)) for q in range(3)]
with grab() as L:
    with at(FX, FY, F, 0): bx((.60, .06, 1.34), (0, -.315, .82), ENA, b=.025); bx((.03, .035, .22), (-.24, -.36, .95), 'chrome', b=.01); ln(bx((.12, .006, .025), (.12, -.347, 1.38), 'chrome', b=.002)); A.quad('kid2', .21, .155, (.05, -.3465, 1.12), (0, 4, 0)); [ln(C(.012, .008, (.05 + s * .06, -.346, 1.19), f'plastic@{c}', (90, 0, 0), 12)) for s, c in ((-1, 'C83028'), (1, '2A6AA8'))]; A.quad('env', .11, .07, (-.12, -.3465, .78), (0, -6, 0))
bpy.context.view_layer.update(); dyn('fridge', L, (FX + .29, FY - .30, F + .8))
# table with oilcloth, false window with birches
tx, ty = -29.45, 56.45
with at(tx, ty, F, 0):
    table(1.05, .70, .74, OAK, OAK, solid=True); w2_, d2_ = .56, .385
    def cloth(u, v): x_, y_ = (u - .5) * 1.42, (v - .5) * 1.07; ox, oy = max(0, abs(x_) - w2_), max(0, abs(y_) - d2_); dn = ox + oy; return (math.copysign(min(abs(x_), w2_ + .012 + .010 * math.sin(y_ * 26) * min(1, ox * 9)), x_), math.copysign(min(abs(y_), d2_ + .012 + .010 * math.sin(x_ * 24) * min(1, oy * 9)), y_), .748 - dn)
    sheet(cloth, 56, 44, 'paper~art=int_oil,tile=.40,rough=.28', uv=lambda a, b: (a * 1.42, b * 1.07), lm=1); A.quad('letter', .19, .25, (-.12, -.05, .7515), (-90, 0, 14)); A.quad('env', .20, .125, (.10, -.10, .7505), (-90, 0, -22)); tea((.26, .06, .749)); lat([(0, 0), (.07, 0), (.085, .05), (.08, .05), (.066, .006), (0, .006)], (-.32, .16, .749), 'plastic@3A6A8A~rough=.15', 24); [ln(boxes([((.03, .03, .022), (-.32 + .025 * math.cos(q * 1.6), .16 + .025 * math.sin(q * 1.6), .775 + .01 * (q % 2)), 30 * q, .004) for q in range(6)], 'plastic@F4F0E8'))]; ln(tube([(.12, .12, .752), (.22, .16, .752)], .003, 'chrome', 6)); ln(lat([(0, 0), (.02, .002), (0, .004)], (.24, .165, .751), 'chrome', 12))
pt('letter', (tx - .12, ty - .05, F + .77))
with at(tx + .05, ty + .62, F, 4): chair('fabric@A85A3A', OAK)
with at(tx - .72, ty - .05, F, 100): chair('fabric@A85A3A', OAK)
with at(tx, ky0, F, 180):
    A.quad('birch', 1.10, .82, (0, -.012, 1.62), 0, 'emissive', 'e=1.7'); boxes([((.07, .06, .96), (s * .585, -.03, 1.62)) for s in (-1, 0, 1)] + [((1.24, .06, .07), (0, -.03, z)) for z in (1.175, 2.065)], WH); bx((1.3, .16, .035), (0, -.08, 1.13), WH); leaf_plant((-.4, -.09, 1.148), 14, .16, .035, .10, '5A8A3A', seed=31); leaf_plant((.35, -.09, 1.148), 10, .14, .04, .09, '3F6A2C', 'C8B898', 32); [curtain(.30, .95, (s * .52, -.10, 1.18), 0, 'fabric@E8E0C8', .02, 5, lm=.8) for s in (-1, 1)]; tube([(-.72, -.10, 2.15), (.72, -.10, 2.15)], .008, 'brass')
lamp((tx, ky0 + .25, F + 1.62), 12, (.92, .98, .86), 1.0, kind='AREA', size_y=.7, rot=(90, 0, 0), rt=False)
pendant((tx, ty + .05, F + 1.52), 2.6 - 1.52, 24, .20, (1, .76, .48), 'emissive@E8843C~e=1.4'); globe(-30.0, 58.1, FH, 14)
with at(kx1, 56.7, F, -90): A.quad('news', .22, .31, (0, -.006, 1.65), 0, curl=.01); bx((.5, .12, .02), (-.05, -.06, 1.35), OAK); [C(.03, .10, (-.22 + i * .09, -.06, 1.36), f'glass@{c}~opacity=.5', seg=14) for i, c in enumerate(('C8A060', '8A5A2A', 'D8C8A0', '6A7A3A'))]
clock((kx0, 56.0, F + 1.8) if 0 else (-30.75, ky0, F + 1.85), 180, A, r=.12); bx((.7, 1.1, .010), (-30.35, 57.6, F + .005), 'carpet@7A8A6A', 2, b=.002); lat([(0, 0), (.125, 0), (.155, .30), (.15, .30), (.12, .005), (0, .005)], (-28.7, 55.9, F), 'metal_painted@8A8A84', 24); radiator((-28.4, 56.35, F), -90, 6, .5) if 0 else None
pt('spawn', (-22.9, 60, 0), 90); pt('spawn_flat', (-27.6, 59.2, F), 180)
# ================= second pass: kitchen's empty wall, a child's corner, a guitar; hands and feet everywhere
with at(-29.5, ky1, F, 0):
    bx((1.0, .18, .022), (.05, -.09, 1.62), OAK, b=.004); [tube([(.05 + s * .42, -.005, 1.46), (.05 + s * .42, -.15, 1.605)], .008, 'metal_dark', 6, .01) for s in (-1, 1)]; [C(.045, .13, (-.32 + .12 * i, -.09, 1.632), f'glass@{c}~opacity=.55', seg=18) for i, c in enumerate(('8A4A1A', 'C8A050', '7A8A4A'))]; [C(.047, .016, (-.32 + .12 * i, -.09, 1.762), 'metal_painted@B8402A', seg=18) for i in range(3)]
    bx((.30, .11, .17), (.25, -.09, 1.717), 'plastic@D8CBA8~rough=.25', b=.018); bx((.17, .006, .11), (.20, -.147, 1.717), 'fabric@6A5A3C', b=.002); ln(C(.022, .012, (.345, -.145, 1.74), 'plastic@7A2A20', (90, 0, 0), 14)); ln(boxes([((.05, .004, .012), (.345, -.147, 1.68))], 'emissive@FFC070~e=1.2'))
    bx((.9, .02, .07), (.15, -.01, 1.30), WPD, b=.004); [ln(tube([(x_, -.02, 1.30), (x_, -.06, 1.285), (x_, -.065, 1.315)], .005, 'brass', 7, .015)) for x_ in (-.2, .15, .5)]; sheet(lambda u, v: (.15 + (u - .5) * (.10 + .30 * min(1, (1 - v) * 2.2)), -.045 - .022 * math.sin(u * 15) * (1 - v * .6), .62 + v * .68), 26, 12, 'fabric@A8503A', lm=1); sheet(lambda u, v: (.5 + (u - .5) * (.05 + .16 * min(1, (1 - v) * 3)), -.045 - .014 * math.sin(u * 19) * (1 - v * .6), .86 + v * .44), 18, 10, 'fabric@D8D4C0', lm=1)
    [ln(lat([(0, 0), (.022, .004), (.034, .022), (.028, .044), (.008, .056), (.004, .075), (0, .076)], (-.2 + .03 * math.cos(i * 2.2), -.055 + .018 * math.sin(i * 2.2), .74 + .055 * i), 'plastic@B8703A~rough=.35', 12), 1) for i in range(9)]; tube([(-.2, -.055, .74), (-.2, -.055, 1.29)], .005, 'fabric@C8B080', 6); A.framed('ph3', .2, .145, (.72, 0, 1.75), 0)
    tube([(.78, -.05, .02), (.80, -.03, 1.25)], .011, 'wood_oak', 8); bx((.26, .05, .10), (.78, -.05, .06), 'fabric@A8904A', b=.02)
# guitar against the south wall
with at(-25.42, ly0 + .02, F, 180):
    def bodyo(k): return [(k * (.165 + .035 * math.cos(2 * a) - .012 * math.sin(a)) * math.cos(a) * (1.0 if math.sin(a) < 0 else .80), k * .225 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 48, endpoint=False)]
    with at(0, -.12, .25, 0, (-9, 0)): kit.prism('gb', bodyo(1), .085, (0, 0, 0), 'wood_panel@C88A60', (90, 0, 0), .004); kit.prism('gt', bodyo(.985), .004, (0, -.085, 0), 'wood_oak@E8B070~rough=.2', (90, 0, 0), 0); C(.043, .002, (0, -.0895, .055), 'plastic_black', (90, 0, 0), 28); lat([(.046, 0), (.054, 0), (.054, .002), (.046, .002)], (0, -.089, .055), WPD, 28, (90, 0, 0)); bx((.12, .008, .018), (0, -.092, -.09), WPD, b=.002); bx((.050, .022, .44), (0, -.082, .40), WPD, b=.004); bx((.065, .018, .15), (0, -.078, .69), WPD, b=.006); ln(boxes([((.0012, .001, .74), ((q - 2.5) * .0075, -.0965, .27), 0, .0002) for q in range(6)], 'metal_brushed', plain=True)); ln(boxes([((.03, .012, .010), (s * .042, -.078, .65 + .035 * q)) for s in (-1, 1) for q in range(3)], 'plastic@E8DCC0'))
    col((.4, .25, 1.0), (0, -.12, .5))
# toy rover, blocks, slippers
with at(-24.05, 57.35, F + .013, 28):
    bx((.17, .085, .04), (0, 0, .045), 'wood_oak@C84A30~rough=.35', b=.008); bx((.07, .075, .04), (.02, 0, .083), 'wood_oak@E0B040~rough=.35', b=.006); [C(.022, .016, (a * .058, s * .046 + .008, .022), 'wood_panel', (90, 0, 0), 16) for a in (-1, 0, 1) for s in (-1, 1)]; ln(tube([(-.085, 0, .045), (-.17, .03, .004), (-.28, -.01, .004), (-.36, .05, .004)], .0018, 'fabric@E8E0D0', 5))
for q, (a, b, w_, c) in enumerate(((.24, .10, 15, '3A6A9A'), (.30, .0, 50, 'D8A030'), (.20, -.10, 80, '4A7A3A'), (.27, .055, 30, 'C84A30'))): bx((.045, .045, .045), (-24.05 + a, 57.35 + b, F + .036 + (.045 if q == 3 else 0)), f'wood_oak@{c}~rough=.4', w_, b=.004)
for s, a in ((-1, 8), (1, -14)): bx((.09, .25, .014), (-25.72 + s * .06, 55.35 + .03 * s, F + .009), 'leather@5A4030', 80 + a, b=.006); sheet(lambda u, v: (-25.72 + s * .06 + (-.02 - .10 * v) * math.cos(math.radians(a - 10)), 55.35 + .03 * s + (u - .5) * .095, F + .016 + .052 * math.sin(u * math.pi) * (.5 + .5 * math.sin(v * math.pi * .9 + .3))), 10, 8, 'fabric@6A3A34')
pt('toy', (-24.0, 57.35, F + .06)); pt('guitar', (-25.42, ly0 + .2, F + .5))
# wear: stairwell first, then the rooms
def stair_dirt():
    for (x_, y_, z_, yaw) in ((-27.2, 59.0, 0, 180), (-23.4, 59.0, 0, 180), (-26.9, 63.6, 0, 0), (-23.2, 63.6, 1.6, 0), (-23.2, 63.6, 4.8, 0), (-27.4, 63.6, 3.2, 0), (-27.4, 63.6, 6.4, 0), (-23.0, 61.0, 4.8, 180), (-27.3, 61.0, 3.2, 180)):
        o_ = .0085 if yaw == 180 else -.0085; dec('hand', (x_, y_ + o_, z_ + 1.15), 1.3, .8, 0, .8, yaw); dec('scuff', (x_, y_ + o_, z_ + .2), 1.2, .4, 0, .9, yaw); dec('leak', (x_ + .2, y_ + o_ * .6, z_ + 2.1), 1.0, 1.1, 0, .5, yaw)
    for (x_, y_, z_, yaw) in ((-22.3, 62.3, 1.6, -90), (-22.3, 62.3, 4.8, -90), (-28.1, 60.2, 0, 90)): o_ = .0085 if yaw == 90 else -.0085; dec('hand', (x_ + o_, y_, z_ + 1.15), 1.4, .8, 0, .8, yaw); dec('scuff', (x_ + o_, y_, z_ + .2), 1.4, .4, 0, .9, yaw)
    dec('blob', (-27.6, 59.35, .173), .80, .62, 0, .8); [dec('blob', (-24.45 + x_, 60.62, HF + .003), .30, .10, 3, .9) for x_ in (-.52, .52)]; dec('blob', (-24.45, 60.75, HF + .0028), 1.5, .5, 3, .45)
    dec('cracks', (-22.312, 62.2, 3.6), 1.5, 1.5, 70, .8, -90); dec('cracks', (-26.4, 63.588, 5.2), 1.6, 1.6, 200, .8, 0)
    for (x_, y_, z_, w_, h_) in ((-24.6, 60.0, HF, 4.6, 1.3), (-23.2, 62.3, 1.6, 1.4, 2.2), (-27.3, 62.3, 3.2, 1.3, 2.2), (-23.2, 62.3, 4.8, 1.4, 2.2), (-27.3, 62.3, 6.4, 1.3, 2.2)): dec('wear', (x_, y_, z_ + .002), w_, h_, 0, .7); dec('scuff', (x_, y_, z_ + .0025), 1.2, 1.0, 40, .6)
    dec('dust', (-23.0, 60.0, HF + .018), 1.6, 1.2, 0, .8); dec('prints', (-24.2, 59.8, HF + .003), 1.4, .45, 180, .7); dec('drip', (-27.3, 59.75, .173), .5, .5, 0, .6)
stair_dirt()
for (x_, y_, z_, yaw, w_, h_, a_) in ((-26.99, 60.45, 1.35, -90, .5, .5, .6), (-26.89, 58.25, 1.2, 90, .5, .8, .5), (-26.89, 56.95, 1.2, 90, .4, .8, .5), (-28.41, 57.4, 1.1, -90, .7, .8, .5), (-28.29, 59.1, 1.1, 90, .9, .7, .45), (-26.99, 58.2, 1.1, -90, .7, .7, .45)): dec('hand', (x_ - (.004 if yaw == -90 else -.004), y_, F + z_), w_, h_, 0, a_, yaw)
dec('blob', (-23.35, 59.35, F + .0022), 1.15, 1.10, -40, .75); dec('blob', (-24.35, 59.75, F + .0022), .75, .75, 0, .6); dec('blob', (-22.62, 54.95, F + .0022), .85, 1.45, 0, .8); dec('blob', (-26.42, 55.6, F + .0022), 1.15, 2.5, 0, .8); dec('blob', (lx1 - .1, 57.0, F + .0022), .30, 1.2, 0, .6); dec('edge', (-24.75, ly1 - .43, F + .0022), 3.7, .22, 180, .7); dec('blob', (-22.75, 59.75, F + .0024), .42, .42, 0, .7)
dec('wear', (-25.4, 58.2, F + .002), 3.4, 1.1, -10, .6); dec('wear', (-23.6, 58.7, F + .002), 1.6, 1.8, 0, .5); dec('wear', (-27.65, 58.2, F + .002), .9, 3.6, 0, .6); dec('wear', (-29.6, 57.4, F + .002), 2.6, 1.0, 0, .6); dec('scuff', (-25.2, 59.6, F + .0025), 1.0, .8, 30, .6); dec('scuff', (-23.6, 58.9, F + .0025), .9, .8, 100, .6)
dec('leak', (-30.6, ky0 + .006, F + 2.15), .9, .9, 0, .7, 180); dec('hand', (-29.35, ky1 - .006, F + .95), 1.6, .7, 0, .4, 0); dec('scuff', (-29.3, ky1 - .006, F + .2), 1.4, .25, 0, .8, 0); dec('edge', (-24.6, ly0 + .004, F + 2.5), 4.6, .22, 180, .3, 180); dec('blob', (-24.05, 57.35, F + .0135), .26, .16, 28, .55); dec('blob', (-25.75, 55.35, F + .0135), .4, .4, 0, .4)
V = lambda x_, y_, z_, yaw, pitch=0, fov=None: {'pos': [x_, z_, -y_], 'yaw': math.radians(yaw), 'pitch': math.radians(pitch), 'fov': fov}
META['views'] = {'flat_toy': V(-24.9, 58.3, F + 1.5, -140, -38, 55), 'flat_pantry': V(-30.3, 56.9, F + 1.6, -26, -10, 62), 'flat_living': V(-25.2, 60.2, F + 1.62, 192, -9, 72), 'flat_window': V(-26.3, 57.6, F + 1.62, -82, -8, 68), 'flat_kitchen': V(-28.75, 58.75, F + 1.62, 150, -12, 70), 'flat_table': V(-29.35, 57.05, F + 1.32, 184, -40, 55), 'flat_stair': V(-23.0, 60.15, 1.66, 78, 2, 70), 'flat_landing': V(-23.0, 62.9, 1.6 + 1.62, 97, 14, 70), 'flat_hall': V(-27.55, 56.4, F + 1.62, 8, -6, 70)}
finish('int_flat', 1536, 36, [[-31.3, 0, -63.6], [-22.3, 9.3, -54.1]], [-24.6, F + 1.5, -57.4])
