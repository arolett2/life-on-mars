"""City archive: x -12..12, y 96..120, h 12. Doors 2.4 x 3.4 at (0, 95). Run: python int_arch.py [--quick]"""
from int_lib import *
reset(); spines(); A = Atlas('int_arch_art')
X0, X1, Y0, Y1, H = -12, 12, 96, 120, 12; GZ = 4.8; GW = 2.7
WP, WPD, OAK = 'wood_panel', 'wood_panel@C0A090', 'wood_oak@B08A60'; MW, MR, MRC = 'marble_white', 'marble_red@C2B8B6~own=int_marble,tile=2.45,rough=.15,cw=1.2,ch=5', 'marble_red@C2B8B6~own=int_marble,tile=2.4504,rough=.15,plain=1'; GRN = 'leather@1E4030'
# ---- the great window: leaded glass, sun over a crater, two landers, a city under it
W_, H_ = 1000, 820; g = np.random.default_rng(4); y, x = np.mgrid[0:H_, 0:W_]; u = x / W_ - .5; v_ = y / H_; cx, cy = 0, .60; rx = u * 1.22; ry = v_ - cy; r = np.hypot(rx, ry); a = np.arctan2(-ry, rx)
im = np.zeros((H_, W_, 3)); ring = np.floor(r * 11 + .15 * np.sin(a * 9)); ray = np.floor((a / math.pi) * 18 + (ring % 2) * .5); pal = np.array([[250, 226, 150], [246, 190, 84], [236, 142, 52], [212, 92, 40], [172, 54, 40], [122, 34, 48], [74, 34, 66], [44, 40, 86], [28, 40, 82]]) / 255.
im = pal[np.clip(ring.astype(int), 0, 8)]; j = np.sin(ray * 12.9898 + ring * 78.233) * 43758.5453; j -= np.floor(j); im = im * (.72 + .5 * j)[..., None]; alt = (ray % 2 == 0) & (ring > 1); im[alt] *= [.92, .80, .72]
lead = np.minimum(np.abs((r * 11 + .15 * np.sin(a * 9)) - np.round(r * 11 + .15 * np.sin(a * 9))) / 11 * W_ / 1.22, np.abs(((a / math.pi) * 18 + (ring % 2) * .5) - np.round((a / math.pi) * 18 + (ring % 2) * .5)) * math.pi / 18 * np.maximum(r, .05) * W_ / 1.22)
hill = .66 + .05 * np.cos(u * 7) - .07 * np.exp(-((u - .36) / .1) ** 2) - .08 * np.exp(-((u + .38) / .12) ** 2); gd = v_ > hill; sx = np.floor(u * 22 + 3 * v_); sy = np.floor((v_ - hill) * 16 + .3 * np.sin(sx)); j2 = np.sin(sx * 41.3 + sy * 17.7) * 9999.1; j2 -= np.floor(j2); gcol = np.array([[150, 62, 34], [178, 84, 44], [122, 44, 34], [96, 40, 46], [196, 112, 62]]) / 255.; im[gd] = (gcol[(j2 * 5).astype(int) % 5] * (.7 + .5 * j2[..., None]))[gd]
l2 = np.minimum(np.abs((u * 22 + 3 * v_) - np.round(u * 22 + 3 * v_)) / 22 * W_, np.abs(((v_ - hill) * 16 + .3 * np.sin(sx)) - np.round((v_ - hill) * 16 + .3 * np.sin(sx))) / 16 * H_); lead = np.where(gd, l2, lead); lead = np.minimum(lead, np.abs(v_ - hill) * H_); im *= (.80 + .35 * noise(W_, H_, 60, 5) * 1.0)[..., None]
P = Image.fromarray((np.clip(im, 0, 1) * 255).astype(np.uint8)); d = ImageDraw.Draw(P)
def lander(cx, by, s, c1, c2): d.polygon([(cx - s * .5, by - s * .5), (cx, by - s * .5), (cx, by - s * 1.2), (cx - s * .3, by - s * 1.2)], fill=c1, outline='#120c0a', width=4); d.polygon([(cx, by - s * .5), (cx + s * .5, by - s * .5), (cx + s * .3, by - s * 1.2), (cx, by - s * 1.2)], fill=c2, outline='#120c0a', width=4); [d.line([(cx + k * s * .4, by - s * .5), (cx + k * s * .8, by)], fill='#120c0a', width=7) for k in (-1, -.3, .3, 1)]
lander(235, 640, 125, '#e8dcc0', '#b8a888'); lander(765, 640, 125, '#d8e2e8', '#8aa0b0')
for i, xx in enumerate((415, 465, 540, 590)): c = '#f0e6cc' if i < 2 else '#dce8ee'; d.rounded_rectangle([xx - 17, 610, xx + 17, 668], 9, fill=c, outline='#120c0a', width=3); d.rectangle([xx - 14, 666, xx - 2, 704], fill=c, outline='#120c0a', width=3); d.rectangle([xx + 2, 666, xx + 14, 704], fill=c, outline='#120c0a', width=3); d.ellipse([xx - 16, 576, xx + 16, 612], fill=c, outline='#120c0a', width=3); d.ellipse([xx - 10, 584, xx + 10, 602], fill='#c8862a')
im = np.asarray(P).astype(float) / 255; im[lead < 2.2] *= .08; A.add('window', Image.fromarray((np.clip(im, 0, 1) * 255).astype(np.uint8)))
A.add('land', photo(520, 340, 'landing', seed=5)); [A.add(f'ph{i}', photo(250, 180, 'group' if i % 2 else 'crew', 3 + i % 4, 40 + i)) for i in range(5)]
for i, t in enumerate(('ВОДА 1976–1984', 'РЕЙСЫ И ЭКИПАЖИ', 'РОЖДЕНИЯ', 'ПЕРЕПИСКА С ЗЕМЛЁЙ', 'ГОЛОСА · ПЛЁНКИ', 'КАРТЫ И РЕЛЬЕФ', 'HALCYON, ОБМЕН', 'СТИХИ, ПРОЧЕЕ')): A.add(f'sec{i}', poster(420, 70, '#2a2420', [(.52, t, 'sans', .46 if len(t) < 16 else .38, '#d8b868')], None, i, .15))
A.add('rules', document(300, 400, ['ПРАВИЛА', 'ЧИТАЛЬНОГО ЗАЛА'], 14, seed=11, stamp='АРХИВ')); [A.add(f'doc{i}', document(200, 270, ['ПРОТОКОЛ', 'ВЕДОМОСТЬ', 'ПИСЬМО', 'ОТЧЁТ'][i], 16, '#e4dcc4', 30 + i, 'КОПИЯ' if i % 2 else None, hand=i == 2)) for i in range(4)]
def ledger(im, d, w, h):
    for i in range(22): d.line([(0, h * (.1 + i * .04)), (w, h * (.1 + i * .04))], fill='#8a9ab0')
    for xx in (.12, .24, .47, .62, .74, .97): d.line([(w * xx, 0), (w * xx, h)], fill='#b06a60')
    gg = random.Random(3)
    for i in range(18):
        for xx, n in ((.13, 5), (.25, 14), (.63, 5), (.75, 12)):
            if gg.random() < .85: d.text((w * xx, h * (.105 + i * .04)), ''.join(gg.choice('аеиолнстмвдпрк ') for _ in range(gg.randint(n // 2, n))), font=font('hand', h * .034), fill='#22305a')
im = Image.new('RGB', (420, 300), '#ece4cc'); ledger(im, ImageDraw.Draw(im), 420, 300); A.add('ledger', aged(im, .15, 2)); 
def hemis(W, H, title=True): # two hemispheres, contour lines, craters, a graticule
    y, x = np.mgrid[0:H, 0:W]; im = np.zeros((H, W, 3)) + [226, 212, 176]; R_ = min(H * .40, W * .225)
    for k_, cx in enumerate((W * .26, W * .74)):
        u, v = (x - cx) / R_, (y - H * .53) / R_; rr = u * u + v * v; h = noise(W, H, W / 7, 31 + k_, 6); h = (h - h.min()) / (h.max() - h.min()); pal = np.array([[112, 88, 76], [146, 108, 86], [170, 126, 96], [190, 152, 116], [208, 180, 142], [226, 208, 176]]); q = np.clip(h * 6.4 - .7, 0, 4.999); i0 = q.astype(int); c = pal[i0] * (1 - (q - i0))[..., None] + pal[i0 + 1] * (q - i0)[..., None]; c = np.where((np.abs(q * 3 - np.round(q * 3)) < .07)[..., None], c * .74, c); gy, gx = np.gradient(h); c = c * np.clip(1 + (gx + gy) * W * .05, .74, 1.22)[..., None]; im = np.where((rr < 1)[..., None], c, im)
    P = Image.fromarray(im.clip(0, 255).astype(np.uint8)); d = ImageDraw.Draw(P); gg = random.Random(8); e = '#5a3626'
    for cx in (W * .26, W * .74):
        cy = H * .53; d.ellipse([cx - R_, cy - R_, cx + R_, cy + R_], outline='#3a2418', width=max(2, W // 300)); [d.ellipse([cx - R_ * math.sin(math.radians(a)), cy - R_, cx + R_ * math.sin(math.radians(a)), cy + R_], outline=e) for a in (22, 45, 67)]; [d.line([(cx - R_ * math.cos(math.radians(a)), cy - R_ * math.sin(math.radians(a))), (cx + R_ * math.cos(math.radians(a)), cy - R_ * math.sin(math.radians(a)))], fill=e) for a in (-60, -40, -20, 0, 20, 40, 60)]; d.line([(cx, cy - R_), (cx, cy + R_)], fill=e)
        for _ in range(26): a, q, z = gg.random() * 6.28, gg.random() ** .6 * R_ * .86, 2 + gg.random() ** 3 * R_ * .07; X, Y = cx + q * math.cos(a), cy + q * math.sin(a); d.ellipse([X - z, Y - z, X + z, Y + z], outline='#6a3e2a', width=max(1, int(z * .25))); d.arc([X - z, Y - z, X + z, Y + z], 20, 160, fill='#f0dcb4')
    f = lambda k: font('ital', H * k)
    for a, b, t in ((.20, .47, 'Рассвет'), (.33, .66, 'Halcyon'), (.68, .40, 'Южный архив'), (.80, .63, 'посадка 1971')): d.ellipse([W * a - 3, H * b - 3, W * a + 3, H * b + 3], fill='#8a1a14'); d.text((W * a + 7, H * b), t, font=f(.030), fill='#2a1410', anchor='lm')
    if title: text(d, (W / 2, H * .055), 'МАРС · ПОЛУШАРИЯ · 1 : 20 000 000', font('serifb', H * .048), '#3a2418'); d.rectangle([5, 5, W - 6, H - 6], outline='#6a4a30', width=3)
    return aged(P, .22, 6)
A.add('map', hemis(420, 300, False)); A.add('bigmap', hemis(1016, 556)); A.add('sound', poster(260, 180, '#d8caa0', [(.30, 'ДЫШИТЕ ТИШЕ', 'sans', .16, '#7a1f18'), (.55, 'идёт запись', 'ital', .13, '#2a2018'), (.80, 'breathe quieter, please', 'ital', .10, '#2a2018')], None, 4, .2)); A.add('clock', clock_img(256, 'АРХИВ'))
def card(im, d, w, h): d.rectangle([6, 6, w - 7, h - 7], outline='#8a6a30', width=3)
[A.add(f'tag{i}', poster(110, 60, '#ece2c4', [(.55, s, 'sans', .42, '#2a2018')], card, i, .15)) for i, s in enumerate(('А–Б', 'В–Г', 'Д–Ж', '19', 'К–Л', 'М–Н'))]
def panel(im, d, w, h):
    gg = random.Random(5)
    for r_ in range(3):
        for i in range(12): X = w * (.06 + i * .08); Y_ = h * (.2 + r_ * .3); d.rectangle([X - 16, Y_ + 18, X + 16, Y_ + 30], fill='#ddd2b0'); text(d, (X, Y_ + 24), gg.choice(('СЕКТ', 'ТРУБ', 'ПЛОЩ', 'ШКОЛ', 'ШЛЮЗ', 'ЦЕХ')) + str(i + 1), font('sans', 9), '#241c14')
im = Image.new('RGB', (620, 260), '#5c6a62'); panel(im, ImageDraw.Draw(im), 620, 260); A.add('panel', aged(im, .15, 8)); im = Image.new('RGB', (384, 112), '#8a160c'); d = ImageDraw.Draw(im); d.rounded_rectangle((8, 8, 376, 104), 10, outline='#ffd9b0', width=4); d.text((192, 56), 'ТИХО · ЭФИР', font=font('sans', 44), fill='#ffe6c8', anchor='mm'); A.add('efir', im); im = Image.new('RGB', (160, 100), '#f2dca0'); d = ImageDraw.Draw(im); [d.line([(80 + 95 * math.sin(math.radians(q)), 112 - 95 * math.cos(math.radians(q))), (80 + (80 if q % 20 else 72) * math.sin(math.radians(q)), 112 - (80 if q % 20 else 72) * math.cos(math.radians(q)))], fill='#a02a1a' if q > 20 else '#2a2018', width=3) for q in range(-45, 46, 5)]; text(d, (80, 58), 'dB', font('sans', 18), '#2a2018'); d.line([(80, 112), (62, 26)], fill='#1a1410', width=2); A.add('vu', im)
def banner(im, d, w, h): rising_sun(im, d, w, int(h * .92), .52, .20, '#e8b84a', '#7a1f1a', '#3a1614'); d.rectangle([8, 8, w - 9, h - 9], outline='#c8983a', width=4)
A.add('banner', aged(Image.new('RGB', (10, 10)), 0)) if 0 else None; bi_ = Image.new('RGB', (230, 330), '#5a1614'); banner(bi_, ImageDraw.Draw(bi_), 230, 330); A.add('banner', aged(bi_, .2, 4)); A.add('frieze', poster(1400, 70, '#d8c8a0', [(.52, 'ВСЁ ЭТО БЫЛО · ALL OF THIS HAPPENED · ПОЛОЖИТЕ НА МЕСТО · PLEASE PUT IT BACK', 'serifb', .52, '#6a2a1c')], None, 3, .12))
A.pack()
# ---- shell
slab(X0, Y0, X1, Y1, 0, 'terrazzo@8E887E~own=int_terrazzo,tile=1.2,rough=.09', lm=1.7); slab(X0, Y0, X1, Y1, H, 'plaster@E2DED4', up=False, lm=.45)
for x0_, x1_ in ((-1.55, -1.35), (1.35, 1.55)): bx((.2, 23.6, .006), ((x0_ + x1_) / 2, 108, .001), MR, b=.001, world=True)
boxes([((23.6, .2, .006), (0, y_, .001), 0, .001) for y_ in (99.2, 104.4, 109.6, 114.8)], MR, world=True)
WALLM = 'plaster@D3CEC0~streak=.2'
wall((-X1, Y0), (X1, Y0), 0, H, WALLM, [(10.8, 13.2, 0, 3.4)], 1.0, MW, lm=.7); wall((X1, Y0), (X1, Y1), 0, H, WALLM, lm=.7); wall((X1, Y1), (X0, Y1), 0, H, WALLM, [(7, 17, 5.75, 11.5)], .5, 'plaster@8A6A48', lm=.7, solid=True); wall((X0, Y1), (X0, Y0), 0, H, WALLM, lm=.7)
kit.mesh('lt', [(-1.2, 95.0, 0), (1.2, 95.0, 0), (1.2, 96.0, 0), (-1.2, 96.0, 0)], [(0, 1, 2, 3)], MR); col((2.4, 1, .2), (0, 95.5, -.1))
# coffers
xs = np.linspace(X0, X1, 7); ys = np.linspace(Y0, Y1, 7); boxes([((.45, 24, .5), (x_, 108, H - .25), 0, .03) for x_ in xs[1:-1]] + [((24, .44, .485), (0, y_, H - .2425), 0, .03) for y_ in ys[1:-1]], 'plaster@DED9CC', lm=.45, world=True)
for i in range(6):
    for j in range(6):
        if (i in (2, 3)) and j in (1, 2, 3, 4): px, py = (xs[i] + xs[i + 1]) / 2, (ys[j] + ys[j + 1]) / 2; bx((2.3, 2.3, .04), (px, py, H - .06), 'emissive@DCEAFF~e=4.2', b=.01); boxes([((2.4, .05, .06), (px, py + k * .58, H - .11)) for k in (-1.5, -.5, .5, 1.5)] + [((.05, 2.4, .06), (px + k * .58, py, H - .11)) for k in (-1.5, -.5, .5, 1.5)], 'metal_dark', lm=.4)
for py in (102, 106, 110, 114): lamp((0, py, H - .6), 720, (.78, .89, 1), 4.5, kind='AREA', size_y=2.2, rt=False)
# upper walls: pilasters, cornice, banners, portraits
boxes([((.16, .6, 3.6), (s * (X1 - .08), y_, 9.6), 0, .02) for s in (-1, 1) for y_ in (98.3, 102.4, 106.5, 110.6, 114.7, 118.6)] + [((.5, .12, 3.6), (x_, Y1 - .06, 9.6), 0, .02) for x_ in (-9.0, 9.0)] + [((.45, .12, H - GZ - .8), (x_, Y0 + .06, (H + GZ) / 2), 0, .02) for x_ in (-9.0, -4.6, 4.6, 9.0)], MW, lm=.6, world=True)
boxes([((.30, 24, .22), (s * (X1 - .15), 108, 11.36), 0, .05) for s in (-1, 1)] + [((.22, 24, .10), (s * (X1 - .11), 108, 8.42), 0, .03) for s in (-1, 1)] + [((24, .30, .22), (0, Y0 + .15, 11.36), 0, .05)], 'plaster@DED9CC', lm=.6, world=True)
for i, y_ in enumerate((100.35, 104.45, 108.55, 112.65)):
    for s in (-1, 1): sheet_ = A.quad('banner', 1.5, 2.15, (s * (X1 - .05), y_, 9.92), -90 * s, 'fabric@FFFFFF', 'rough=.9', curl=.03); tube([(s * (X1 - .06), y_ - .82, 11.02), (s * (X1 - .06), y_ + .82, 11.02)], .02, 'brass', 8)
A.quad('frieze', 9.2, .46, (0, Y0 + .01, 5.35), 180); boxes([((9.4, .05, .06), (0, Y0 + .025, z), 0, .01) for z in (5.08, 5.62)], 'brass', lm=.5)
# window
A.quad('window', 10, 5.75, (0, Y1 + .42, 8.62), 0, 'emissive', 'e=1.7'); boxes([((.12, .16, 5.8), (x_, Y1 + .3, 8.62), 0, .02) for x_ in (-3.33, -1.67, 0, 1.67, 3.33)] + [((10, .14, .1), (0, Y1 + .3, z), 0, .02) for z in (7.2, 8.62, 10.05)], 'metal_dark', lm=.5); boxes([((.35, .24, 6.5), (s * 5.17, Y1 - .1, 8.62), 0, .03) for s in (-1, 1)] + [((10.7, .3, .35), (0, Y1 - .12, z), 0, .04) for z in (5.6, 11.65)], MW, lm=.6, world=True)
lamp((0, Y1 - .2, 8.6), 260, (1, .70, .50), 9.5, kind='AREA', size_y=5.4, rot=(-90, 0, 0), rt=False); [lamp((x_, Y1 - .6, 8.4), 26, (1, .62, .40), .8, rt=True) for x_ in (-3, 3)]
# marble dado, pilasters, columns, gallery
def dado(x0, y0, x1, y1, z=1.5):
    L = math.hypot(x1 - x0, y1 - y0)
    with at(x0, y0, 0, math.degrees(math.atan2(y1 - y0, x1 - x0))): bx((L, .05, z), (L / 2, -.025, z / 2), MR, b=.008, world=True); ln(boxes([((.004, .004, 1.18), (1.2 * i, -.0495, .81), 0, .0005) for i in range(1, int(L / 1.2) + 1)] + [((L, .004, .004), (L / 2, -.0495, 1.0), 0, .0005)], 'plastic@2A2220', plain=True)); bx((L, .09, .10), (L / 2, -.045, z), MW, b=.02, world=True); bx((L, .08, .2), (L / 2, -.04, .1), 'basalt', b=.01, world=True)
dado(X0, Y1, X1, Y1); dado(X1, Y1, X1, Y0); dado(X0, Y0, X0, Y1); dado(-1.45, Y0, X0, Y0); dado(X1, Y0, 1.45, Y0)
boxes([((.32, .22, 3.7), (s * 1.36, Y0 + .11, 1.85), 0, .02) for s in (-1, 1)] + [((3.4, .30, .36), (0, Y0 + .15, 3.62), 0, .04), ((3.6, .36, .1), (0, Y0 + .18, 3.84), 0, .03)], MW, world=True)
for s in (-1, 1): # door leaves, open
    with at(s * 1.2, Y0 + .16, 0, 90 if s < 0 else 90): 
        ox = .62; bx((1.16, .07, 3.3), (ox, s * .05, 1.66), WPD, b=.008); boxes([((.8, .09, .9), (ox, s * .05, z), 0, .03) for z in (.65, 1.75, 2.75)], WPD); [bx((.05, .03, .5), (1.05, s * .05 + k * .06, 1.2), 'brass', b=.012) for k in (-1, 1)]; col((1.16, .1, 3.3), (ox, s * .05, 1.66))
SX = 9.3 # column line
def column(x_, y_, z0, h, r=.30):
    boxes([((r * 2.7, r * 2.7, .22), (x_, y_, z0 + .11), 0, .02)], MW, world=True); lat([(r * 1.28, .22), (r * 1.3, .30), (r * 1.1, .36), (r * 1.12, .42), (r, .46), (r * .94, h - .5), (r, h - .46), (r, h - .42), (r * .96, h - .4), (r * 1.3, h - .22), (r * 1.3, h - .18)], (x_, y_, z0), MRC, 48, lm=.8); dec('blob', (x_, y_, z0 + .003), r * 4.0, r * 4.0, 0, .75) if z0 < 1 else None; bx((r * 2.8, r * 2.8, .2), (x_, y_, z0 + h - .1), MW, b=.02, world=True); lat([(r * 1.02, .47), (r * 1.05, .48), (r * 1.05, .53), (r * 1.02, .54)], (x_, y_, z0), 'brass', 36, lm=.5); col((r * 2, r * 2, h), (x_, y_, z0 + h / 2))
CY = (98.3, 102.4, 106.5, 110.6, 114.7)
for y_ in CY:
    for s in (-1, 1): column(s * SX, y_, 0, GZ - .34)
for s in (-1, 1): column(s * 4.6, 117.3, 0, GZ - .34)
cutst = [(-9.3, 97.0, -8.0, 105.2)]
def deck(x0, y0, x1, y1):
    slab(x0, y0, x1, y1, GZ, 'wood_parquet', th=.12); slab(x0, y0, x1, y1, GZ - .34, 'plaster@DED9CC', up=False, solid=False)
deck(X0, Y0, -SX + .2, Y1); deck(SX - .2, Y0, X1, Y1); deck(-SX + .2, 117.1, SX - .2, Y1); col((2.9, 24, .3), (-10.55, 108, GZ - .2)); col((2.9, 24, .3), (10.55, 108, GZ - .2))
fx = SX - .2; boxes([((.14, 21.2, .42), (s * (fx - .02), 106.55, GZ - .17), 0, .03) for s in (-1, 1)] + [((fx * 2, .14, .42), (0, 117.12, GZ - .17), 0, .03)], MW, lm=.7, world=True); boxes([((.05, 21.0, .05), (s * (fx - .1), 106.5, GZ - .12), 0, .02) for s in (-1, 1)] + [((fx * 2 - .1, .05, .05), (0, 117.04, GZ - .12), 0, .02)], 'brass', lm=.5)
# straight stair along the west gallery edge
n = 28; rise = GZ / n; tread = .275; sx = -8.42; sy0 = 97.1; sw = 1.15
boxes([((sw, tread + .03, .05), (sx, sy0 + (i + .5) * tread, (i + 1) * rise - .025)) for i in range(n - 1)], OAK, lm=.9); boxes([((sw, .02, rise - .03), (sx, sy0 + i * tread + .012, (i + .5) * rise - .02)) for i in range(n)], WPD, lm=.7)
for i in range(n): col((sw, tread + (2 if i == n - 1 else .02), .2), (sx, sy0 + (i + .5) * tread + (1 if i == n - 1 else 0), (i + 1) * rise - .1)) if i < n - 1 else None
top = sy0 + (n - 1) * tread; slab(sx - .575 - .15, top, sx + .575, top + 1.3, GZ, 'wood_parquet'); bx((1.3, .14, .42), (sx, top + 1.3, GZ - .2), MW, b=.03); bx((.1, 1.4, .42), (sx + .62, top + .65, GZ - .2), MW, b=.03); slab(sx - .7, top, sx + .575, top + 1.3, GZ - .34, 'plaster@DED9CC', up=False, solid=False)
Ls = math.hypot(n * tread, GZ); ang = math.degrees(math.atan2(GZ, n * tread)); [bx((.06, Ls, .32), (sx + s * (sw / 2 + .03), sy0 + n * tread / 2, GZ / 2 - .04), WPD, (ang, 0, 0), b=.012) for s in (-1, 1)]
def rail(p, q, posts, turned=True):
    p, q = np.array(p, float), np.array(q, float); L = np.linalg.norm(q - p); bz = 1.0; tube([tuple(p + [0, 0, bz]), tuple(q + [0, 0, bz])], .032, WP, 12, lm=.7); tube([tuple(p + [0, 0, .1]), tuple(q + [0, 0, .1])], .012, 'brass', 8, lm=.4); its = []
    for i in range(posts + 1):
        c = p + (q - p) * i / posts; its.append(((.022, .022, .9), (c[0], c[1], c[2] + .53), 0, .004))
    boxes(its, 'metal_dark', lm=.6); m = (p + q) / 2; hor = math.hypot(q[0] - p[0], q[1] - p[1]); yaw = math.degrees(math.atan2(q[1] - p[1], q[0] - p[0])); pit = math.degrees(math.atan2(q[2] - p[2], hor)); col((L, .05, 1.1), (m[0], m[1], m[2] + .55), (0, -pit, yaw))
rx_ = fx - .1; rail((rx_, Y0 + .1, GZ), (rx_, 117.0, GZ), 104); rail((-rx_, top + 1.35, GZ), (-rx_, 117.0, GZ), 60); rail((-rx_, Y0 + .1, GZ), (-rx_, top - .05, GZ), 40); rail((-rx_, 117.0, GZ), (rx_, 117.0, GZ), 90); rail((sx + .6, sy0, .1), (sx + .6, top, GZ + .02), 40); rail((sx + .6, top, GZ), (sx + .6, top + 1.32, GZ), 8); rail((sx + .6, top + 1.3, GZ), (sx - .62, top + 1.3, GZ), 7)
for (x_, y_, z_) in ((sx + .6, sy0 - .02, 0), (sx - .6, sy0 - .02, 0)): bx((.12, .12, 1.15), (x_, y_, z_ + .58), WPD, b=.012); lat([(0, 0), (.05, 0), (.075, .05), (.05, .11), (0, .13)], (x_, y_, z_ + 1.15), 'brass', 20)
bx((1.3, .5, .012), (sx, sy0 - .3, .006), 'carpet@6A2018')
# ---- shelving
def bookcase(x_, y_, z_, yaw, w=2.0, h=3.6, shelves=9, kind=0, far=False, sec=None):
    """front faces -Y before yaw; origin at the wall side"""
    with at(x_, y_, z_, yaw):
        D = .34; boxes([((.04, D, h), (s * (w / 2 - .02), -D / 2, h / 2)) for s in (-1, 1)] + [((w, D + .04, .10), (0, -D / 2 - .01, .05)), ((w + .06, D + .06, .06), (0, -D / 2, h)), ((w + .02, D + .03, .05), (0, -D / 2, h - .06))], WPD); bx((w - .04, .015, h - .1), (0, -.012, h / 2), WPD, b=.001); sh = (h - .32) / shelves
        boxes([((w - .08, D - .02, .024), (0, -D / 2, .11 + i * sh)) for i in range(shelves + 1)], WPD, lm=.8)
        for i in range(shelves):
            z = .124 + i * sh; k = kind if kind < 2 else (0 if R.random() < .65 else 1)
            if k == 0: books(w - .1, sh - .05, (-w / 2 + .05, -D + .05, z), 0, .2, plain=far, fill=R.uniform(.72, 1), lm=.75 if not far else .45)
            else: files(w - .1, (-w / 2 + .05, -D + .05, z), 0, min(.29, sh - .04), plain=far, lm=.6 if not far else .4)
        bx((w - .2, .012, .15), (0, -D - .012, h - .13), 'brass', b=.004)
        if sec is not None: A.quad(f'sec{sec}', w - .26, .115, (0, -D - .02, h - .13))
        col((w, D + .02, h), (0, -D / 2, h / 2))
k = 0
for y_ in np.arange(97.6, 116, 2.05): # under the galleries: free-standing stacks against the wall
    if y_ < 116.3: bookcase(X1 - .06, y_ + .0, 0, -90, 2.0, 3.7, 9, 2 if k % 3 else 1, sec=k % 8)
    if y_ > 97: bookcase(X0 + .06, y_ + .0, 0, 90, 2.0, 3.7, 9, 0 if k % 3 else 2, sec=(k + 3) % 8)
    k += 1
for y_ in np.arange(97.2, 118.6, 2.05):
    for s in (-1, 1): bookcase(s * (X1 - .06), y_, GZ, -90 * s, 2.0, 3.3, 8, 2 if int(y_) % 2 else 0, far=True, sec=int(y_ + s) % 8)
for x_ in (-7.4, -5.35, 5.35, 7.4): bookcase(x_, Y1 - .06, 0, 0, 2.0, 3.7, 9, 2, sec=int(x_ + 9) % 8)
for x_ in (-7.6, -10, 7.6, 10): bookcase(x_, Y1 - .06, GZ, 0, 2.0, 3.3, 8, 0, far=True)
# rolling ladder
with at(X1 - .75, 105.6, 0, -90):
    for s in (-1, 1): tube([(s * .22, -.55, .05), (s * .19, .22, 3.35)], .022, OAK, 10, lm=.6); C(.05, .03, (s * .235, -.55, .05), 'rubber', (0, 90, 0))
    boxes([((.40, .09, .025), (0, -.52 + i * .083, .32 + i * .355)) for i in range(9)], OAK, lm=.8); col((.5, .2, 2), (0, -.35, 1), (-13, 0, 0))
tube([(X1 - .50, 96.6, 3.42), (X1 - .50, 116.9, 3.42)], .015, 'brass', 8)
# under-gallery lamps
for y_ in (100.3, 104.4, 108.5, 112.6):
    for s in (-1, 1): z = GZ - .62; tube([(s * 10.4, y_, z + .1), (s * 10.4, y_, GZ - .34)], .008, 'brass'); lat([(.16, 0), (.155, .05), (.10, .11), (.03, .13), (.0, .14)], (s * 10.4, y_, z), 'emissive@FFD9A0~e=3', 24); lat([(.165, -.006), (.17, 0), (.165, .008)], (s * 10.4, y_, z), 'brass', 24); lamp((s * 10.4, y_, z - .1), 62, (1, .76, .50), .14)
for y_ in (99.5, 104.5, 109.5, 114.5):
    for s in (-1, 1): lamp((s * 10.3, y_, GZ + 3.6), 42, (1, .80, .55), .2, rt=y_ in (104.5,)); tube([(s * 11.6, y_ + .0, GZ + 3.42), (s * 10.6, y_, GZ + 3.75), (s * 10.3, y_, GZ + 3.72)], .012, 'brass'); ln(lat([(.12, 0), (.05, .09), (0, .10)], (s * 10.3, y_, GZ + 3.64), 'emissive@FFD9A0~e=3', 18))
# ---- reading tables
def green_lamp(x_, y_, z_, yaw=0, on=True):
    with at(x_, y_, z_, yaw):
        lat([(0, 0), (.095, 0), (.1, .008), (.09, .018), (.03, .03), (.014, .05), (.012, .30), (0, .30)], (0, 0, 0), 'brass', 28); tube([(-.13, 0, .37), (-.13, 0, .33), (.13, 0, .33), (.13, 0, .37)], .006, 'brass', 8, .03); ln(tube([(0, .06, .37), (0, .06, .22)], .0015, 'brass', 4)); ln(kit.sphere('b', .006, (0, .06, .215), 'brass', 8))
        pr = [(-.05 + .075 * math.sin(a) * 1.0, .0) for a in (0,)]; arc = [(math.sin(a) * .085, .355 + math.cos(a) * .075) for a in np.linspace(-1.45, 1.45, 11)]
        o = sheet(lambda u, v: ((.5 - v) * .30, *arc[int(round(u * 10))]), 10, 1, 'emissive@0F5A30~e=.2', both=False); i_ = sheet(lambda u, v: ((v - .5) * .30, arc[int(round(u * 10))][0] * .95, arc[int(round(u * 10))][1] - .003), 10, 1, 'emissive@E8F4D8~e=1.5', both=False)
        for s in (-1, 1): ln(kit.mesh('e', [(s * .15, a, b) for a, b in arc] + [(s * .15, 0, .35)], [((i, i + 1, 11) if s < 0 else (i + 1, i, 11)) for i in range(10)], 'emissive@0F5A30~e=.17'))
        ln(C(.012, .2, (-.1, 0, .385), 'emissive@FFE0A8~e=14', (0, 90, 0), 8))
        lamp((0, 0, .34), 17, (1, .80, .52), .05)
def chair_dirt(x_, y_, a_, z_=.003): # a soft shadow under the seat, a tight dark one at each foot
    c, s_ = math.cos(math.radians(a_)), math.sin(math.radians(a_)); dec('blob', (x_, y_, z_), .74, .78, a_, .62)
    for u, v in ((-.19, -.18), (.19, -.18), (-.20, .23), (.20, .23)): dec('blob', (x_ + u * c - v * s_, y_ + u * s_ + v * c, z_ + .0004), .10, .10, 0, .95)
def rtable(yc):
    dec('blob', (0, yc, .0028), 6.2, 2.1, 0, .72); [dec('blob', (x_, yc + s * .5, .0034), .20, .20, 0, .9) for x_ in (-2.4, -5.2 / 6, 5.2 / 6, 2.4) for s in (-1, 1)]
    L = 5.2; bx((L, 1.35, .05), (0, yc, .75), OAK, b=.012); bx((L - .5, .85, .008), (0, yc, .7755), GRN, b=.002); boxes([((L - .25, .04, .12), (0, yc + s * .58, .665)) for s in (-1, 1)] + [((.04, 1.1, .12), (s * (L / 2 - .13), yc, .665)) for s in (-1, 1)], WPD)
    for x_ in (-L / 2 + .2, -L / 6, L / 6, L / 2 - .2):
        for s in (-1, 1): lat([(0, 0), (.035, 0), (.045, .03), (.03, .08), (.045, .16), (.05, .30), (.035, .50), (.05, .54), (.05, .62), (0, .62)], (x_, yc + s * .5, 0), WPD, 16)
    boxes([((L - .4, .06, .04), (0, yc, .16))], WPD); col((L, 1.35, .78), (0, yc, .39)); boxes([((L - .1, .03, .07), (0, yc, .80), 0, .008)], 'brass', lm=.8)
    for x_ in (-1.75, 0, 1.75): green_lamp(x_, yc, .776, 0)
    for i, x_ in enumerate((-2.0, -.85, .5, 1.9)):
        for s in (-1, 1):
            if R.random() < .85:
                cx_, cy_, ca_ = x_ + R.uniform(-.1, .1), yc + s * (.95 + R.uniform(-.1, .22)), (180 if s < 0 else 0) + R.uniform(-14, 14)
                with at(cx_, cy_, 0, ca_): chair(GRN, WPD, back=.94)
                chair_dirt(cx_, cy_, ca_)
T1, T2 = 102.6, 107.2; rtable(T1); rtable(T2)
def pile(x_, y_, z_, n, yaw=0):
    z = z_
    for i in range(n): t = R.uniform(.022, .05); w, h = R.uniform(.15, .2), R.uniform(.22, .28); k_, r_ = R.randrange(42), R.randrange(2); q = _spr(k_, r_); aa = yaw + R.uniform(-14, 14); boxes([((h, w, t), (x_, y_, z + t / 2), aa, .003)], R.choice(('leather@5A1E18', 'fabric@2A3A2C', 'leather@3A2A1C', 'fabric@26344A', 'fabric@8A7A58'))); boxes([((h - .008, w - .004, t - .008), (x_ + .003, y_ - .004, z + t / 2), aa, .001)], 'paper', lm=.5); z += t
    return z
from int_lib import _spr
def spread(x_, y_, z_, yaw, ks=('doc0', 'doc1', 'doc2', 'doc3')):
    for k_ in ks[:R.randint(2, 4)]: A.quad(k_, .2, .27, (x_ + R.uniform(-.14, .14), y_ + R.uniform(-.1, .1), z_ + R.uniform(.002, .006)), (-90, 0, yaw + R.uniform(-30, 30)))
pile(-1.25, T1 + .25, .78, 5, 20); pile(1.0, T1 - .3, .78, 3, -10); pile(2.2, T2 + .2, .78, 6, 80); pile(-2.2, T2 - .2, .78, 4, 5); pile(-.6, T2 + .3, .78, 2)
spread(-.6, T1 - .3, .78, 0); spread(1.5, T1 + .35, .78, 180); spread(.6, T2 - .3, .78, 0); spread(-1.4, T2 + .3, .78, 170)
with at(-1.0, T1 - .32, .781, 5): # the open ledger
    for s in (-1, 1): bx((.21, .3, .022), (s * .105, 0, .012), 'paper', (0, -s * 4, 0), b=.004)
    bx((.45, .32, .008), (0, 0, .003), 'leather@4A1A14', b=.003); u0, v0, u1, v1 = A.r['ledger']; o = sheet(lambda a, b: ((a - .5) * .41, (b - .5) * .29, .031 + .010 * math.sin(abs(a - .5) * 2 * math.pi) * 1), 12, 1, A.mat(opt='scale=.3'), both=False, uv=lambda a, b: (u0 + a * (u1 - u0), v0 + b * (v1 - v0)))
pt('ledger', (-1.0, T1 - .32, .83)); pt('lamp', (0, T1, 1.05)); ln(C(.0035, .17, (-.72, T1 - .4, .79), 'metal_painted@C89A2A', (90, 0, 30), 6)); lat([(0, 0), (.04, 0), (.042, .01), (.042, .1), (.038, .1), (.036, .01), (0, .01)], (.35, T1 + .1, .776), 'brass', 18); [ln(C(.0035, .17, (.35 + .015 * i, T1 + .1, .79), 'metal_painted@' + c, (6 * i, 10 - 9 * i, 0), 6)) for i, c in enumerate(('A83A2A', 'C89A2A', '2A4A6A'))]
# runner carpet
bx((2.3, 9, .012), (0, 99.5 + 0, .006), 'carpet@6A1E18', b=.004) if 0 else None; bx((2.2, 4.2, .012), (0, 98.4, .007), 'carpet@6A1E18', b=.004); boxes([((.05, 4.1, .004), (s * .98, 98.4, .0135)) for s in (-1, 1)], 'carpet@C09A50')
# ---- card catalogue
def cata(x_, y_, yaw):
    with at(x_, y_, 0, yaw):
        nx, nz = 8, 8; cw, ch = .2, .13; w = nx * cw + .08; bx((w, .46, 1.05), (0, 0, .30 + .525), OAK, b=.006) if 0 else None; bx((w, .45, .28), (0, 0, .14), WPD, b=.01); z0 = .28; hh = nz * ch + .06; bx((w, .43, hh), (0, .015, z0 + hh / 2), WPD, b=.004); bx((w + .05, .5, .035), (0, 0, z0 + hh + .017), OAK, b=.01)
        fr, pl, tg = [], [], []
        for i in range(nx):
            for j in range(nz):
                if (i, j) == (5, 4): continue
                cx, cz = (i - (nx - 1) / 2) * cw, z0 + .03 + (j + .5) * ch; dy = -.008 if R.random() > .05 else -.05; fr.append(((cw - .012, .03, ch - .012), (cx, -.205 + dy, cz), 0, .005)); pl += [((.085, .006, .045), (cx, -.222 + dy, cz + .015), 0, .002), ((.05, .02, .010), (cx, -.228 + dy, cz - .024), 0, .004)]; tg.append((cx, -.2262 + dy, cz + .015))
        boxes(fr, OAK, lm=1.2); boxes(pl, 'brass', lm=1.6)
        for i, p in enumerate(tg): A.quad(f'tag{i % 6 if i % 6 != 3 else 0}', .072, .034, p)
        bx((cw - .012, .012, ch - .012), (.5 * cw + cw * 1 , -.196, z0 + .03 + 4.5 * ch), 'plastic_black', b=.001); col((w, .5, 1.4), (0, 0, .7)); return (1.5 * cw, z0 + .03 + 4.5 * ch, cw, ch)
cata(-6.3, 113.6, 90); cata(-6.3 - 0, 111.6, 90)
with grab() as L:
    with at(-6.3, 111.6, 0, 90): q = (1.5 * .2, .28 + .03 + 4.5 * .13); bx((.188, .03, .118), (q[0], -.213, q[1]), OAK, b=.005); bx((.17, .36, .008), (q[0], -.02, q[1] - .05), OAK); boxes([((.008, .36, .08), (q[0] + s * .085, -.02, q[1] - .015)) for s in (-1, 1)], OAK); boxes([((.15, .0025, .075), (q[0], -.17 + .012 * i, q[1] - .008), (R.uniform(-8, 2), 0, 0), .0005) for i in range(26)], 'paper'); boxes([((.085, .006, .045), (q[0], -.229, q[1] + .015), 0, .002), ((.05, .02, .010), (q[0], -.235, q[1] - .024), 0, .004)], 'brass'); A.quad('tag3', .072, .034, (q[0], -.2335, q[1] + .015))
bpy.context.view_layer.update(); dyn('drawer', L, (-6.3 + .21, 111.6 + .3, .895)); pt('drawer_dir', (-6, 111.9, .9), -90)
leaf_plant((-6.3, 111.2, 1.415), 13, .34, .06, .14, '3A5A34', seed=5); pile(-6.3, 113.9, 1.415, 4, 90); A.quad('doc2', .2, .27, (-6.25, 113.3, 1.418), (-90, 0, 80)); cup((-6.2, 112.0, 1.415))
# ---- hero: tape machine on its desk under the window
def tapedeck():
    bx((1.7, .8, .05), (0, 0, .75), OAK, b=.012); [bx((.45, .7, .70), (s * .58, 0, .375), WPD, b=.01) for s in (-1, 1)]; boxes([((.38, .02, .19), (s * .58, -.355, .14 + i * .22), 0, .008) for s in (-1, 1) for i in range(3)], OAK); boxes([((.1, .02, .014), (s * .58, -.372, .16 + i * .22), 0, .005) for s in (-1, 1) for i in range(3)], 'brass', lm=1); col((1.7, .8, .78), (0, 0, .39)); col((.62, .4, .9), (0, .05, 1.2))
    # cabinet, slightly reclined face
    bx((.60, .30, .66), (0, .10, 1.105), WPD, b=.014); bx((.55, .03, .60), (0, -.06, 1.11), 'plastic@A9ADA8~rough=.34', b=.006); bx((.50, .004, .40), (0, -.0765, 1.19), 'plastic@50565A~rough=.42', b=.001); bx((.55, .034, .17), (0, -.063, .90), 'metal_painted@2E3430', b=.006); boxes([((.02, .05, .64), (s * .29, -.055, 1.11), 0, .006) for s in (-1, 1)], 'aluminium', lm=1)
    [ln(C(.008, .01, (sx_ * .25, -.075, z), 'metal_dark', (90, 0, 0), 6)) for sx_ in (-1, 1) for z in (.86, 1.385)]
    bx((.20, .035, .07), (0, -.085, 1.02), 'metal_painted@3A403C', b=.01); ln(C(.011, .045, (.075, -.09, 1.075), 'chrome', (90, 0, 0), 16)); lat([(0, 0), (.022, 0), (.023, .012), (.02, .014), (0, .014)], (.105, -.08, 1.055), 'rubber', 18, (90, 0, 0)); [ln(C(.009, .03, (s * .115, -.085, 1.085), 'chrome', (90, 0, 0), 14)) for s in (-1, 1)]
    for s, tx in ((-1, -.145), (1, .145)): ln(tube([(tx + s * .10, -.098, 1.21), (s * .117, -.098, 1.09), (0, -.098, 1.062)], .0022, 'leather@3A2418', 4, .01))
    for i, s in enumerate((-1, 1)): A.quad('vu', .105, .066, (s * .062 - .0, -.0815, .935), 0, 'emissive', 'e=.9'); boxes([((.118, .012, .006), (s * .062, -.083, .935 + k * .036)) for k in (-1, 1)] + [((.006, .012, .078), (s * .062 + k * .056, -.083, .935)) for k in (-1, 1)], 'plastic_black', lm=2)
    for i in range(6): ln(bx((.034, .03, .022), (-.105 + i * .042, -.09, .855), 'plastic@E4DAC0' if i != 5 else 'plastic@B03A28', b=.005))
    for x_, r_ in ((-.21, .024), (.21, .024), (-.21, .016), (.21, .016)): z = .93 if r_ > .02 else .86; ln(lat([(0, 0), (r_, 0), (r_ * .95, .018), (r_ * .5, .022), (0, .022)], (x_, -.08, z), 'aluminium', 20, (90, 0, 0))); ln(bx((.003, .002, r_ * .7), (x_, -.1025, z + r_ * .4), 'plastic@B03A28', b=.0005))
    ln(C(.006, .012, (.25, -.075, .975), 'emissive@FF3A20~e=5', (90, 0, 0), 10))
def reel(tx, z, tape_r):
    with grab() as L:
        r_ = .132; ln(lat([(0, 0), (tape_r, 0), (tape_r, .016), (0, .016)], (tx, -.0835, z), 'plastic@3A2219~rough=.22', 64, (90, 0, 0)))
        for off in (.0185,):
            pts = [(r_ * math.cos(a), r_ * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 72, endpoint=False)]; holes = []
            for h_ in range(3):
                a0 = h_ * 2 * math.pi / 3 + .3; a1 = a0 + 1.45; holes.append([(.112 * math.cos(a), .112 * math.sin(a)) for a in np.linspace(a0, a1, 12)] + [(.048 * math.cos(a), .048 * math.sin(a)) for a in np.linspace(a1 - .2, a0 + .2, 8)])
            o = kit.prism('NC_reel', pts, .0018, (tx, -.083 - off, z), 'chrome@F2F4F6~rough=.30', (90, 0, 0), .0004, holes)
        ln(C(.028, .010, (tx, -.099, z), 'metal_dark', (90, 0, 0), 24)); ln(C(.012, .02, (tx, -.102, z), 'chrome', (90, 0, 0), 16)); ln(boxes([((.007, .006, .02), (tx + .018 * math.cos(a), -.111, z + .018 * math.sin(a)), (0, -math.degrees(a), 0), .001) for a in (0, 2.094, 4.189)], 'chrome'))
    return L
TD = (0, 114.3)
with at(*TD, 0, 0):
    tapedeck()
with grab() as Lr:
    with at(*TD, 0, 0): a_ = reel(-.145, 1.26, .108)
bpy.context.view_layer.update(); dyn('reelL', Lr, (TD[0] - .145, TD[1] - .09, 1.26))
with grab() as Lr:
    with at(*TD, 0, 0): a_ = reel(.145, 1.26, .07)
bpy.context.view_layer.update(); dyn('reelR', Lr, (TD[0] + .145, TD[1] - .09, 1.26))
pt('tape_deck', (TD[0], TD[1] - .1, 1.15)); green_lamp(TD[0] - .62, TD[1] - .02, .776, 12)
for i in range(4): # tape boxes and a loose reel
    boxes([((.19, .19, .022), (TD[0] + .58, TD[1] + .05, .79 + i * .024), R.uniform(-10, 10), .002)], R.choice(('paper', 'fabric@8A3A28', 'fabric@3A4A5A')))
with at(TD[0] + .52, TD[1] - .22, .777, 0): pts = [(.09 * math.cos(a), .09 * math.sin(a)) for a in np.linspace(0, 6.283, 48, endpoint=False)]; kit.prism('rl', pts, .002, (0, 0, .012), 'chrome@F2F4F6~rough=.30', bevel=0, holes=[[((.07 if k_ < 8 else .035) * math.cos(a + h_ * 2.094), (.07 if k_ < 8 else .035) * math.sin(a + h_ * 2.094)) for k_, a in enumerate(list(np.linspace(0, 1.3, 8)) + list(np.linspace(1.1, .2, 5)))] for h_ in range(3)]); C(.07, .011, (0, 0, 0), 'plastic@3A2219~rough=.22', seg=40)
tube([(TD[0] - .28, TD[1] + .02, .80), (TD[0] - .45, TD[1] - .15, .785), (TD[0] - .40, TD[1] - .30, .785)], .004, 'rubber', 6)
lat([(.03, -.02), (.045, -.02), (.05, 0), (.045, .02), (.03, .02)], (TD[0] - .38, TD[1] - .24, .80), 'leather@1A1614', 20, (90, 0, 30)); ln(tube([(TD[0] - .43, TD[1] - .27, .80), (TD[0] - .40, TD[1] - .22, .92), (TD[0] - .30, TD[1] - .18, .92), (TD[0] - .27, TD[1] - .18, .80)], .005, 'chrome', 8, .05)); lat([(.03, -.02), (.045, -.02), (.05, 0), (.045, .02), (.03, .02)], (TD[0] - .27, TD[1] - .18, .80), 'leather@1A1614', 20, (90, 0, 30))
A.quad('doc1', .2, .27, (TD[0] + .28, TD[1] - .27, .7775), (-90, 0, -12)); cup((TD[0] - .75, TD[1] + .25, .776))
with at(TD[0] - .15, TD[1] - .85, 0, 172): chair(GRN, WPD, back=.94)
chair_dirt(TD[0] - .15, TD[1] - .85, 172, .017); [dec('blob', (TD[0] + s * .58, TD[1], .0165), .72, 1.0, 0, .85) for s in (-1, 1)]
lamp((0, 112.9, 3.6), 60, (1, .82, .58), .12, kind='SPOT', spot=50, rot=(28, 0, 0)); bx((3.4, 2.6, .014), (0, 114.1, .008), 'carpet@7A2A20', b=.004); boxes([((3.2, .05, .004), (0, 114.1 + s * 1.2, .016)) for s in (-1, 1)] + [((.05, 2.4, .004), (s * 1.57, 114.1, .016)) for s in (-1, 1)], 'carpet@C8A050')
# ---- PA booth, north-east under the gallery
bx0, bx1, by0_, by1_ = 5.4, 9.0, 112.0, 115.4; BZ = 2.7
boxes([((.09, .09, BZ), (x_, y_, BZ / 2)) for x_ in (bx0, bx1) for y_ in (by0_, by1_)] + [((.07, .07, BZ), (x_, by0_, BZ / 2)) for x_ in (bx0 + 1.2, bx0 + 2.4)] + [((.09, by1_ - by0_, .1), (x_, (by0_ + by1_) / 2, z)) for x_ in (bx0, bx1) for z in (BZ, .92)][:1] + [((.09, by1_ - by0_, .1), (bx0, (by0_ + by1_) / 2, .92)), ((.09, by1_ - by0_, .1), (bx1, (by0_ + by1_) / 2, BZ))] + [((bx1 - bx0, .09, .1), ((bx0 + bx1) / 2, y_, BZ)) for y_ in (by0_, by1_)] + [((2.4, .09, .1), (bx0 + 1.2, by0_, .92))], WPD); bx((bx1 - bx0 + .2, by1_ - by0_ + .2, .06), ((bx0 + bx1) / 2, (by0_ + by1_) / 2, BZ + .07), WPD, b=.01)
bx((2.4, .05, .88), (bx0 + 1.2, by0_, .44), WPD); bx((.05, by1_ - by0_, .88), (bx0, (by0_ + by1_) / 2, .44), WPD); bx((bx1 - bx0, .04, BZ), ((bx0 + bx1) / 2, by1_, BZ / 2), WPD, b=.004); bx((.04, by1_ - by0_, BZ), (bx1, (by0_ + by1_) / 2, BZ / 2), 'fabric@8A7A58', b=.004)
[bx((1.13, .01, 1.68), (bx0 + .6 + i * 1.2, by0_, 1.81), 'glass~opacity=.06') for i in range(2)]; bx((.01, by1_ - by0_ - .1, 1.68), (bx0, (by0_ + by1_) / 2, 1.81), 'glass~opacity=.06')
col((2.4, .1, BZ), (bx0 + 1.2, by0_, BZ / 2)); col((.1, by1_ - by0_, BZ), (bx0, (by0_ + by1_) / 2, BZ / 2)); col((.1, by1_ - by0_, BZ), (bx1, (by0_ + by1_) / 2, BZ / 2)); col((bx1 - bx0, .1, BZ), ((bx0 + bx1) / 2, by1_, BZ / 2))
with at(bx0 + 2.42, by0_ + .02, 0, 80): bx((1.1, .05, 2.05), (.57, 0, 1.03), WPD, b=.006); bx((.8, .06, 1.0), (.57, 0, 1.4), 'glass_frosted~opacity=.4'); ln(tube([(1.03, -.03, 1.0), (1.03, -.07, 1.02), (1.03, -.07, 1.18), (1.03, -.03, 1.2)], .01, 'brass')); col((1.1, .06, 2.05), (.57, 0, 1.03))
PC = (6.75, 114.75)
with at(*PC, 0, 0):
    bx((2.3, .8, .04), (0, .1, .74), 'linoleum@4A5A50', b=.01); boxes([((.05, .7, .72), (s * 1.1, .1, .36)) for s in (-1, 1)] + [((2.2, .04, .4), (0, .4, .5))], 'metal_painted@6A7268'); col((2.3, .8, .78), (0, .1, .39))
    bx((1.7, .34, .30), (0, .28, .91), 'metal_painted@5E6C64', (-18, 0, 0), b=.02); 
    with at(0, .12, .93, 0, (-18, 0)):
        A.quad('panel', 1.6, .27, (0, -.021, -.0), 0); ln(boxes([((.012, .03, .022), (-.752 + i * .128 + dx, -.032, .062 - r_ * .081), (R.choice((-25, 25)), 0, 0), .003) for r_ in range(3) for i in range(12) for dx in (0,)], 'chrome')); [ln(C(.006, .01, (-.715 + i * .128, -.022, .062 - r_ * .081), 'emissive@' + ('FF9A30~e=4' if (i * 7 + r_ * 3) % 5 else '40FF60~e=3'), (90, 0, 0), 8)) for r_ in range(3) for i in range(12)]
    bx((1.7, .3, .42), (0, .36, 1.30), 'metal_painted@5E6C64', b=.02); [(A.quad('vu', .17, .11, (-.55 + i * .22, .206, 1.38), 0, 'emissive', 'e=1.2'), boxes([((.19, .014, .012), (-.55 + i * .22, .203, 1.38 + k_ * .062)) for k_ in (-1, 1)], 'plastic_black', lm=1)) for i in range(4)]; [ln(lat([(0, 0), (.03, 0), (.028, .022), (0, .026)], (-.6 + i * .12, .208, 1.2), 'plastic_black', 18, (90, 0, 0))) for i in range(8)]; bx((.38, .02, .34), (.58, .205, 1.30), 'metal_dark', b=.01); boxes([((.34, .012, .008), (.58, .196, 1.16 + i * .028)) for i in range(11)], 'metal_brushed', lm=1)
    lat([(0, 0), (.07, 0), (.075, .01), (.06, .025), (.015, .035), (0, .035)], (.05, -.16, .76), 'metal_dark', 24); tube([(.05, -.16, .79), (.05, -.16, .95), (.05, -.22, 1.08)], .008, 'chrome', 10, .08); ln(lat([(0, 0), (.026, .0), (.03, .02), (.03, .07), (.02, .10), (0, .105)], (.05, -.215, 1.06), 'metal_brushed', 20, (55, 0, 0)))
    ln(lat([(0, 0), (.035, 0), (.035, .012), (.026, .02), (0, .024)], (.45, -.13, .76), 'emissive@E03020~e=1.2', 20)); lat([(0, 0), (.05, 0), (.05, .004), (0, .005)], (.45, -.13, .757), 'chrome', 20); A.quad('doc0', .2, .27, (-.45, -.12, .7625), (-90, 0, 8)); cup((-.8, -.1, .76)); tube([(.8, .2, .77), (.95, .05, .77), (.9, -.2, .77)], .005, 'rubber', 6)
with at(PC[0], PC[1] - .75, 0, 185): stool(.5, GRN, 'metal_dark')
pt('pa_console', (PC[0], PC[1] - .1, 1.0)); tube_light((7.0, 114.0, BZ - .05), 1.0, 0, 22, (1, .85, .62), 6); C(.05, .03, (bx0 + 1.2, by0_ - .06, 2.55), 'metal_dark'); ln(bx((.52, .1, .18), (bx0 + 1.2, by0_ - .07, 2.42), 'metal_dark', b=.012)); A.quad('efir', .48, .14, (bx0 + 1.2, by0_ - .1215, 2.42), 0, 'emissive', 'e=1.1'); clock((6.6, by1_ - .03, 2.2), 0, A)
wire((bx1, 115.3, 2.7), (bx1 + .2, 117.4, GZ - .36), .1, .012); wire((bx1, 115.2, 2.7), (bx1 + .2, 117.4, GZ - .36), .16, .008)
# ---- display cases by the door
def helmet(loc, tint, visor, seed=0):
    x_, y_, z_ = loc; lat([(.0, .0), (.125, 0), (.135, .012), (.135, .03), (.12, .04), (.12, .05), (.15, .09), (.168, .16), (.16, .23), (.12, .29), (.06, .318), (0, .324)], loc, f'plastic@{tint}~rough=.28', 40, sharp=50); lat([(.137, .008), (.143, .012), (.143, .028), (.137, .032)], loc, 'aluminium', 40)
    P = []; sheet(lambda u, v: (x_ + (.172 - .02 * abs(v - .5)) * math.sin((u - .5) * 2.1) * math.cos((v - .45) * 1.3), y_ - (.172) * math.cos((u - .5) * 2.1) * math.cos((v - .45) * 1.3) - .002, z_ + .165 + (v - .5) * .17), 20, 10, visor, both=False)
    pts = [(x_ + .176 * math.sin(a) * math.cos(b), y_ - .176 * math.cos(a) * math.cos(b), z_ + .165 + s_) for a, b, s_ in [(q, .55, .088) for q in np.linspace(-1.05, 1.05, 12)] + [(q, -.55, -.088) for q in np.linspace(1.05, -1.05, 12)]]; tube(pts + [pts[0]], .007, 'rubber', 6, .01); [ln(C(.02, .02, (x_ + s_ * .158, y_, z_ + .16), 'aluminium', (0, 90 * s_, 0), 16)) for s_ in (-1, 1)]; ln(bx((.05, .002, .02), (x_, y_ - .147, z_ + .28), 'metal_painted@B03A28', (-40, 0, 0)))
def case(x_, y_, yaw, w=1.5, items=()):
    with at(x_, y_, 0, yaw):
        bx((w, .7, .85), (0, 0, .47), WPD, b=.012); bx((w + .06, .76, .08), (0, 0, .04), 'basalt', b=.01); boxes([((w - .2, .02, .55), (0, -.352, .5), 0, .012)], OAK); bx((w - .06, .62, .012), (0, 0, .902), 'fabric@5A2020', b=.002); T = .75; boxes([((.025, .025, T), (sx_ * (w / 2 - .02), sy_ * .33, .9 + T / 2)) for sx_ in (-1, 1) for sy_ in (-1, 1)] + [((w - .01, .025, .025), (0, sy_ * .33, z)) for sy_ in (-1, 1) for z in (.905, .9 + T)] + [((.025, .66, .025), (sx_ * (w / 2 - .02), 0, z)) for sx_ in (-1, 1) for z in (.905, .9 + T)], 'brass'); [bx((w - .05, .006, T - .03), (0, sy_ * .33, .9 + T / 2), 'glass~opacity=.05') for sy_ in (-1, 1)]; [bx((.006, .63, T - .03), (sx_ * (w / 2 - .02), 0, .9 + T / 2), 'glass~opacity=.05') for sx_ in (-1, 1)]; bx((w - .05, .63, .006), (0, 0, .9 + T), 'glass~opacity=.05'); col((w, .7, 1.65), (0, 0, .83)); lamp((0, -.1, 1.62), 7, (1, .84, .6), .1); ln(C(.01, w - .2, (-(w / 2 - .1), -.28, 1.625), 'emissive@FFE0B0~e=6', (0, 90, 0), 6))
        for f in items: f()
case(3.6, 98.4, -58, items=[lambda: helmet((-.36, .03, .91), 'E4DED0', 'glass@C88A30~opacity=.75'), lambda: helmet((.12, .05, .91), 'D8D8D4', 'glass@202428~opacity=.85'), lambda: A.quad('doc0', .16, .21, (.50, -.05, .912), (-90, 0, 8)), lambda: [ln(bx((.09, .002, .045), (q_, -.24, .925), 'paper', (-55, 0, 0))) for q_ in (-.36, .12)]])
hl = (3.6 + math.cos(math.radians(-58)) * -.36, 98.4 + math.sin(math.radians(-58)) * -.36, 1.1); pt('helmet', hl)
def bits(): lat([(0, 0), (.05, 0), (.052, .01), (.045, .02), (0, .022)], (-.4, 0, .91), 'brass', 24); [ln(C(.02, .003, (-.2 + i * .06, -.12, .91), 'brass' if i % 2 else 'metal_brushed', seg=20)) for i in range(5)]; boxes([((.3, .16, .05), (.3, .05, .935), 12, .01)], 'metal_painted@8A8A80'); sheet(lambda u, v: (.15 + u * .1 - .5 + .02 * math.sin(v * 9), .15 - v * .22, .914 + .02 * math.sin(u * 3.1)), 6, 8, 'fabric@D8D0B8'); [ln(kit.sphere('st', .02 + .012 * i % .03, (.05 + i * .05, .16, .925), 'mars_rock', 10)) for i in range(4)]
case(-3.6, 98.4, 58, items=[bits, lambda: A.quad('map', .34, .24, (0, .1, .9125), (-90, 0, 5)), lambda: A.quad('ph1', .16, .115, (.45, -.15, .913), (-90, 0, -10))])
# framed landing photograph on an easel-like stand facing the door, rules, wall photos
with at(3.0, 100.95 + .0, 0, 0): pass
with at(5.9, 97.0 - .55, 0, 180): bx((1.5, .05, 1.9), (0, .03, 1.5), WPD, b=.012); boxes([((.08, .3, .05), (s * .6, 0, .025)) for s in (-1, 1)] + [((.06, .06, .6), (s * .6, .03, .3)) for s in (-1, 1)], WPD); A.framed('land', 1.12, .73, (0, .0, 1.72), 0, 'brass', .025); A.quad('sec1', .5, .083, (0, .003, 1.22)); A.framed('ph0', .34, .245, (-.42, 0, .92), 0); A.framed('ph2', .34, .245, (0, 0, .92), 0); A.framed('ph4', .34, .245, (.42, 0, .92), 0); col((1.5, .3, 2.4), (0, .03, 1.2)); lamp((0, -.7, 2.6), 14, (1, .84, .6), .1); ln(tube([(0, .02, 2.45), (0, -.1, 2.56), (0, -.22, 2.54)], .01, 'brass')); ln(C(.016, .5, (-.25, -.22, 2.53), 'brass', (0, 90, 0), 10))
pt('photo', (5.9, 97.0 - .5, 1.72)); A.framed('rules', .45, .6, (-2.6, Y0 + .0, 1.95 + .1), 180, WPD); pt('sign', (-2.6, Y0 + .05, 2.05)); A.framed('ph3', .4, .29, (-3.6, Y0, 2.1), 180); A.framed('map', .9, .64, (3.0, Y0, 2.3), 180); switch((1.72, Y0 + .0, 1.35), 180); pt('switch', (1.72, Y0 + .03, 1.35)); clock((0, Y0 + .02, 4.25), 180, A, r=.3)
with at(-5.4, 96.45, 0, 180): bx((1.4, .42, .06), (0, 0, .45), OAK, b=.012); boxes([((.08, .36, .42), (s * .55, 0, .21)) for s in (-1, 1)], WPD); col((1.4, .42, .48), (0, 0, .24)); hook_coat((.2, .22, 1.75), 0, '4A3A30', 1.0, .42, 3); bx((1.2, .03, .1), (0, .2, 1.78), WPD)
# trolley with boxes in the aisle, buckets, step stool
with at(-4.9, 105.0, 0, 20):
    boxes([((.9, .5, .025), (0, 0, z)) for z in (.18, .72)] + [((.03, .03, .85), (sx_ * .43, sy_ * .23, .5)) for sx_ in (-1, 1) for sy_ in (-1, 1)], 'metal_painted@56645C'); [C(.045, .03, (sx_ * .4, sy_ * .22, .05), 'rubber', (90, 0, 0)) for sx_ in (-1, 1) for sy_ in (-1, 1)]; files(.8, (-.4, -.18, .735), 0, .27); books(.7, .3, (-.38, -.15, .195), 0, .2); col((.9, .5, 1), (0, 0, .5))
bx((.5, .9, .8), (4.7, 110.8 + 0, .4), WPD, b=.02) if 0 else None
with at(4.4, 109.9, 0, -8): # globe of Mars
    lat([(0, 0), (.22, 0), (.23, .02), (.05, .06), (.035, .12), (.035, .55), (.06, .60), (0, .62)], (0, 0, 0), WPD, 24); kit.sphere('globe', .27, (0, 0, .97), 'mars_rock', 40); tube([(.30 * math.sin(a), 0, .97 + .30 * math.cos(a)) for a in np.linspace(.35, 2.8, 12)] + [(0, 0, .60)], .012, 'brass', 8, .05); col((.5, .5, 1.25), (0, 0, .62))
# ---- the corners: map wall under the window, a reading chair, the binder's bench, tea behind the second column
A.framed('bigmap', 3.1, 1.69, (0, Y1 - .0, 2.72), 0, OAK, .05); tube([(-.9, Y1, 3.72), (-.9, Y1 - .32, 3.86), (.9, Y1 - .32, 3.86), (.9, Y1, 3.72)], .011, 'brass', 8); bx((1.7, .07, .05), (0, Y1 - .32, 3.87), 'brass', b=.018); ln(bx((1.6, .04, .01), (0, Y1 - .32, 3.842), 'emissive@FFE2B0~e=5')); lamp((0, Y1 - .42, 3.78), 34, (1, .82, .56), 1.6, kind='AREA', size_y=.1, rot=(-12, 0, 0))
with at(0, Y1 - .32, 0, 0): bx((2.4, .44, .06), (0, 0, .44), OAK, b=.014); boxes([((.08, .38, .41), (s * 1.0, 0, .205)) for s in (-1, 0, 1)], WPD); bx((.42, .40, .05), (-.7, 0, .495), GRN, 4, b=.02); col((2.4, .44, .47), (0, 0, .235)); boxes([((.30, .22, .035), (.55, .02, .488), 12, .004)], 'leather@3A2A1C'); ln(bx((.17, .06, .016), (.80, -.05, .478), 'leather@1A1614', 30, b=.006))
for s in (-1, 1): radiator((s * 2.95, Y1 - .05, 0), 0, 11, .7)
def armchair(x_, y_, yaw, c):
    with at(x_, y_, 0, yaw): bx((.62, .60, .16), (0, -.05, .36), c, b=.05); bx((.60, .56, .13), (0, -.08, .47), c, b=.05); bx((.70, .20, .66), (0, .28, .70), c, (-10, 0, 0), b=.07); [bx((.15, .70, .34), (s * .37, -.04, .46), c, b=.06) for s in (-1, 1)]; [bx((.12, .60, .025), (s * .37, -.06, .638), WPD, b=.010) for s in (-1, 1)]; boxes([((.05, .05, .28), (a * .30, b * .28 - .02, .14)) for a in (-1, 1) for b in (-1, 1)], WPD); col((.86, .8, .62), (0, 0, .31)); col((.7, .25, 1.0), (0, .28, .5))
armchair(-10.75, 118.55, 42, 'leather@4A2418'); bx((1.9, 1.4, .010), (-10.4, 118.4, .006), 'carpet@2E3A2C', 40, b=.003)
lat([(0, 0), (.15, 0), (.155, .015), (.05, .035), (.014, .06), (.012, 1.55), (0, 1.55)], (-11.5, 118.0, 0), 'brass', 28); shade(.22, .13, .24, (-11.5, 118.0, 1.46), 'emissive@E0A050~e=1.5'); bulb((-11.5, 118.0, 1.56), 20); lamp((-11.5, 118.0, 1.55), 48, (1, .76, .50), .05); lat([(0, 0), (.17, 0), (.17, .02), (.03, .05), (.025, .48), (.20, .50), (.22, .505), (.22, .53), (0, .53)], (-10.15, 119.15, 0), WPD, 28); col((.4, .4, .53), (-10.15, 119.15, .27)); pile(-10.2, 119.18, .532, 3, 20); tea((-10.03, 119.05, .532)); A.quad('doc2', .2, .27, (-10.70, 118.45, .545), (-90, 0, 60)); hook_coat((-11.6, 119.95, 1.8), 0, '3A3430', 1.05, .42, 6); dec('ring', (-10.1, 119.0, .5325), .08, .08, 0, .8)
with at(10.75, 119.2, 0, -8): # bookbinder's bench
    table(1.7, .72, .84, OAK, WPD); zt = .841; boxes([((.40, .30, .04), (-.5, .02, zt + .02)), ((.40, .30, .05), (-.5, .02, zt + .235))] + [((.05, .05, .52), (-.5 + s * .24, .02, zt + .26)) for s in (-1, 1)] + [((.56, .08, .06), (-.5, .02, zt + .52))], 'metal_painted@2A3A34~wear=.6'); C(.018, .34, (-.5, .02, zt + .26), 'metal_brushed'); boxes([((.42, .025, .025), (-.5, .02, zt + .60), 25)], 'metal_brushed'); boxes([((.30, .22, .04), (-.5, .02, zt + .062 + .042 * i), R.uniform(-3, 3), .004) for i in range(4)], 'leather@5A1E18')
    boxes([((.28, .20, .035), (.1, .05, zt + .018), 8, .004)], 'fabric@2A3A2C'); lat([(0, 0), (.055, 0), (.06, .01), (.058, .11), (.054, .11), (.052, .02), (0, .02)], (.42, .16, zt), 'metal_painted@8A8A80~wear=.7', 22); ln(tube([(.42, .16, zt + .02), (.48, .19, zt + .24)], .007, 'wood_oak', 7)); lat([(0, .0), (.052, .0), (.052, .008), (0, .008)], (.42, .16, zt + .085), 'plastic@D8C48A~rough=.3', 18); ln(boxes([((.02, .16, .008), (.60, -.12, zt + .005), 20, .002), ((.012, .20, .004), (.68, -.08, zt + .003), -8, .001)], 'metal_brushed'), 1); [C(.03, .04, (.62 + .075 * i, .22, zt), f'fabric@{c}', seg=16) for i, c in enumerate(('E0D8C0', '8A2A20'))]; A.quad('doc1', .2, .27, (.16, -.20, zt + .003), (-90, 0, 14)); green_lamp(-.05, .22, zt, 0)
with at(10.6, 118.45, 0, 160): stool(.52, GRN, 'metal_dark')
for i_, (x_, y_, a_) in enumerate(((9.3, 119.45, 4), (9.28, 119.42, -8))): crate((x_, y_, .37 * i_), a_, (.62, .44, .36))
files(.5, (9.05, 119.3, .75), 0, .26); A.framed('ph0', .4, .29, (10.9, Y1, 2.2), 0); A.framed('ph1', .3, .22, (11.45, Y1, 2.08), 0)
with at(-9.98, 102.62, 0, 90): # rule two: no tea. The tea is behind the second column.
    lat([(0, 0), (.15, 0), (.15, .02), (.02, .04), (.018, .60), (.17, .615), (.18, .62), (.18, .64), (0, .64)], (0, 0, 0), 'metal_dark', 28); col((.3, .3, .64), (0, 0, .32)); lat([(0, 0), (.07, 0), (.085, .03), (.08, .09), (.045, .12), (.015, .125), (.012, .145), (0, .15)], (-.05, .05, .641), 'metal_painted@2F5A7A~rough=.15,wear=.3', 24); tube([(-.12, .05, .70), (-.17, .05, .73), (-.185, .05, .77)], .010, 'metal_painted@2F5A7A~rough=.15', 8, .02); tea((.09, .0, .641)); ln(boxes([((.014, .014, .014), (.0 + .018 * (i % 3), -.11 + .017 * (i // 3), .649), 14 * i, .002) for i in range(6)], 'plastic@F2EEE2~rough=.9')); dec('ring', (-9.95, 102.52, .6415), .08, .08, 0, .8)
pt('tea', (-9.98, 102.62, .75))
# door side: radiators, a wall of small frames; the booth gets its notices
radiator((10.6, Y0 + .05, 0), 180, 12, .7); A.framed('map', .7, .5, (10.6, Y0, 2.3), 180); radiator((-10.6, Y0 + .05, 0), 180, 12, .7); A.framed('ph4', .4, .29, (-10.3, Y0, 2.15), 180); A.framed('ph2', .3, .22, (-10.85, Y0, 2.2), 180)
with at(bx0 + 2.42, by0_ + .02, 0, 80): A.quad('sound', .30, .21, (.57, -.031, .72)); A.quad('sound', .30, .21, (.57, .031, .72), 180)
with at(bx1 + .022, 113.7, 0, 90): bx((1.5, .02, 1.0), (0, -.01, 1.6), 'fabric@6A5A3C', b=.004); boxes([((1.56, .03, .04), (0, -.015, 1.6 + s * .5)) for s in (-1, 1)] + [((.04, .03, 1.0), (s * .76, -.015, 1.6)) for s in (-1, 1)], WPD); [A.quad(k_, .2, .27, (x_, -.024 - .001 * i, z_), (0, a_, 0), curl=.012, lm=1) for i, (k_, x_, z_, a_) in enumerate((('doc0', -.55, 1.72, 3), ('doc1', -.28, 1.62, -5), ('doc2', .02, 1.75, 2), ('doc3', .30, 1.58, 6), ('ph3', .55, 1.80, -3)))]; [ln(C(.006, .008, (x_, -.028, z_), 'plastic@B03020', (90, 0, 0), 8)) for x_, z_ in ((-.55, 1.84), (-.28, 1.74), (.02, 1.87), (.30, 1.70), (.55, 1.90))]
A.framed('bigmap', 1.3, .71, (7.2, by1_ + .02, 1.7), 180, WPD, .03)
for s in (-1, 1): dec('edge', (s * 11.47, 105.8, .0032), 18.4, .34, 90 * s, .85); dec('edge', (s * 11.82, 117.5, .0032), 4.9, .26, 90 * s, .7)
for (x_, y_, w_, h_, a_) in ((-6.3, 112.6, .95, 4.2, 0), (3.6, 98.4, 2.1, 1.2, -58), (-3.6, 98.4, 2.1, 1.2, 58), (-4.9, 105.0, 1.2, .8, 20), (4.4, 109.9, .7, .7, 0), (5.9, 96.5, 1.9, .6, 0), (-5.4, 96.45, 1.8, .8, 0), (7.2, 111.96, 3.9, .5, 0), (5.36, 113.7, .5, 3.8, 0), (10.75, 119.2, 2.1, 1.1, -8), (0, 119.68, 2.9, .8, 0), (-10.15, 119.15, .5, .5, 0), (-11.5, 118.0, .45, .45, 0)): dec('blob', (x_, y_, .0031), w_, h_, a_, .8)
dec('blob', (-10.75, 118.55, .0125), 1.35, 1.25, 42, .85); dec('edge', (0, 119.94, .003), 23.6, .30, 180, .7)
# fifty years of soles: the ways people walk, shoulder marks on marble and plaster
for x_, y_, w_, h_, t_, a_ in ((0, 100.9, 3.2, 1.8, 90, .5), (-3.2, 104.8, 6, 1.4, 0, .45), (3.4, 104.8, 6, 1.4, 0, .45), (-3.6, 109.0, 1.6, 8, 0, .5), (3.6, 109.6, 1.6, 6, 0, .45), (0, 112.2, 5, 1.8, 0, .55), (-8.4, 109, 1.5, 9, 0, .45), (10.3, 107, 1.3, 16, 0, .5), (-10.4, 111, 1.3, 12, 0, .5), (0, 97.2, 2.4, 1.6, 0, .6), (8.6, 111.4, 2.2, 1.4, 0, .5)): dec('wear', (x_, y_, .0135 if (x_, y_) in ((0, 97.2),) else .003), w_, h_, t_, a_)
for y_ in CY: [dec('hand', (s * (SX - .302), y_, 1.35), .30, .8, 0, .7, -90 * s) for s in (-1, 1)]
for x_ in (-11, -9.6, -3.2, 2.6, 9.4, 11): dec('hand', (x_, Y0 + .012, 1.85), 1.3, .6, 0, .22, 180)
for x_ in (-3.5, -1, 1.6, 3.8, 9.6, 11.2, -9.4, -11.2): dec('hand', (x_, Y1 - .012, 1.85), 1.3, .6, 0, .22, 0); dec('scuff', (x_, Y1 - .083, .12), 1.1, .2, 0, .8, 0)
dec('leak', (-5.9, Y1 - .013, 4.0), 1.3, 1.0, 0, .7, 0); dec('leak', (4.0, Y0 + .013, 6.6), 1.4, 2.4, 0, .5, 180); dec('leak', (-7.0, Y0 + .013, 9.2), 1.8, 3.4, 0, .5, 180)
pt('vera', (-1.3, 112.95, 0), -170); pt('spawn', (0, 97.0, 0), 0)
V = lambda x_, y_, z_, yaw, pitch=0, fov=None: {'pos': [x_, z_, -y_], 'yaw': math.radians(yaw), 'pitch': math.radians(pitch), 'fov': fov}
META['views'] = {'arch_hall': V(-1.9, 97.4, 1.68, -8, 9, 68), 'arch_gallery': V(-9.9, 106.6, GZ + 1.68, -52, -14, 66), 'arch_deck': V(.12, 113.15, 1.42, 5, -10, 52), 'arch_books': V(9.6, 103.6, 1.6, -75, 0, 55), 'arch_booth': V(4.2, 110.6, 1.68, -38, -4, 62), 'arch_corner': V(-7.6, 116.2, 1.6, 48, -10, 60), 'arch_table': V(-1.9, 101.4, 1.45, -25, -14, 55)}
finish('int_arch', 2048, 20, [[X0, 0, -Y1], [X1, H, -Y0]], [0, 3.2, -106.5])
