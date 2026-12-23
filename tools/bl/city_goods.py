"""Atlas for the shop windows of Novy Rassvet: crusts, labels, spines, covers, cards. python3 city_goods.py
-> assets/sets/city_goods.webp + .json (cells) and city_goods_h.npz (score depth per loaf, read by city.py to carve the meshes)"""
import json, math, random, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy.ndimage import gaussian_filter, map_coordinates
OUT = '/root/w/game/assets/sets/'; F = '/usr/share/fonts/truetype/'; R = random.Random(11); rs = np.random.RandomState(5)
FF = {'b': F + 'freefont/FreeSansBold.ttf', 's': F + 'freefont/FreeSans.ttf', 'sb': F + 'dejavu/DejaVuSerif-Bold.ttf', 'fs': F + 'freefont/FreeSerifBold.ttf', 'fi': F + 'freefont/FreeSerifBoldItalic.ttf'}
def font(s, k='b'): return ImageFont.truetype(FF[k], int(s))
def put(d, xy, s, size, fill, k='b', maxw=1e9, anchor='mm'):
    f = font(size, k)
    while f.size > 7 and d.textlength(s, font=f) > maxw: f = font(f.size * .93, k)
    d.text(xy, s, font=f, fill=fill, anchor=anchor)
SIZE = 2048; A = Image.new('RGB', (SIZE, SIZE), (90, 60, 35)); CELL = {}; DEPTH = {}; cur = [0, 0, 0]
def place(key, im):
    w, h = im.size; g = 6
    if cur[0] + w + g > SIZE: cur[0] = 0; cur[1] += cur[2] + g; cur[2] = 0
    assert cur[1] + h <= SIZE, key
    A.paste(im.convert('RGB'), (cur[0], cur[1])); CELL[key] = [cur[0] / SIZE, cur[1] / SIZE, w / SIZE, h / SIZE]; cur[0] += w + g; cur[2] = max(cur[2], h)
def noise(h, w, scale, seed=None, oct_=4):
    r = np.random.RandomState(seed if seed is not None else rs.randint(1e6)); o = np.zeros((h, w)); a = 1; t = 0
    for i in range(oct_): s = max(scale / 2 ** i, .5); n = gaussian_filter(r.rand(h, w), s, mode='wrap'); n = (n - n.mean()) / (n.std() + 1e-9); o += a * n; t += a * a; a *= .55
    return o / math.sqrt(t)
sm = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def ramp(t, stops):
    t = np.clip(t, 0, 1); x = [s[0] for s in stops]; return np.stack([np.interp(t, x, [s[1][i] for s in stops]) for i in range(3)], -1)
CRUST = [(0, (243, 207, 140)), (.25, (222, 160, 84)), (.5, (184, 108, 46)), (.72, (138, 70, 28)), (1, (74, 36, 18))]
RYE = [(0, (178, 122, 74)), (.35, (120, 72, 40)), (.65, (82, 46, 27)), (1, (44, 25, 17))]
def loaf(key, w, h, kind, seed):
    """the unrolled crust: centre is the crown, the rim of the disc is the foot"""
    y, x = np.mgrid[0:h, 0:w]; u = (x + .5) / w * 2 - 1; v = (y + .5) / h * 2 - 1; r = np.sqrt(u * u + v * v); r_ = np.random.RandomState(seed); asp = w / h
    big, mid, fine = noise(h, w, h * .09, seed), noise(h, w, h * .025, seed + 1), noise(h, w, 1.4, seed + 2, 2); U = u + .018 * noise(h, w, h * .05, seed + 3); V = v + .03 * noise(h, w, h * .05, seed + 4); cut = np.zeros((h, w)); ear = np.zeros((h, w))
    def slash(cx, cy, ang, L, W):
        du, dv = (U - cx) * asp, V - cy; a = du * math.cos(ang) + dv * math.sin(ang); b = -du * math.sin(ang) + dv * math.cos(ang) + .12 * W * np.sin(a * 5); q = W * np.sqrt(np.clip(1 - (a / L) ** 2, 0, 1)); c = sm(q - np.abs(b), 0, W * .5); np.maximum(cut, c, out=cut); np.maximum(ear, np.exp(-((b - q) / (.035)) ** 2) * (np.abs(a) < L), out=ear)
    t = .50 + .09 * big + .06 * mid + .05 * fine; flour = 0
    if kind == 'baton':
        for i in range(5): slash(-.62 + i * .31, .02 * r_.randn(), 1.05, .66 - .16 * abs(i - 2) / 2, .12)
        t += .10 * (1 - r) - .30 * sm(r, .70, 1.0)
    elif kind == 'round':
        for k in ((-.34, 0), (0, 0), (.34, 0)): slash(k[0], 0, math.pi / 2, .66 - abs(k[0]) * .5, .055)
        for k in (-.34, .0, .34): slash(0, k, 0, .66 - abs(k) * .5, .055)
    elif kind == 'cross': slash(0, 0, .7, .72, .10); slash(0, 0, .7 + math.pi / 2, .72, .10)
    elif kind == 'rings':
        slash(-.1, .05, .5, .74, .07); ring = .5 + .5 * np.cos(r * 44 + .8 * big); flour = sm(ring, .45, .9) * sm(noise(h, w, 3, seed + 7), -1.0, .6) * (1 - sm(r, .82, .98)) * .58
    elif kind == 'brick':
        cr = np.abs(V + .06 * np.sin(U * 5 + seed)) ; cut = sm(.09 + .03 * big, 0, .10) * np.exp(-(cr / .09) ** 2) * (np.abs(U) < .84); t += .10
    elif kind == 'bun': t = .56 + .10 * big + .05 * mid - .42 * sm(r, .72, 1.0)
    pal = RYE if kind in ('round', 'rings', 'brick') else CRUST; C = ramp(t + (.05 if pal is RYE else 0), pal)
    inner = ramp(.10 + .14 * noise(h, w, 2.2, seed + 9, 2) * .5 + .12 * mid * .5 + .12, CRUST if pal is CRUST else [(0, (206, 160, 108)), (.5, (168, 118, 72)), (1, (110, 70, 42))]); tear = .93 + .07 * np.sin((U * asp + V) * 60 + 4 * mid); C = C * (1 - cut[..., None] * .88) + inner * tear[..., None] * cut[..., None] * .88
    C *= (1 - .45 * ear * (1 - cut))[..., None] * (1 - .55 * (sm(cut, .02, .25) * (1 - sm(cut, .25, .6))))[..., None]
    pits = sm(noise(h, w, 2.6, seed + 5, 2), 1.5, 2.3); C *= (1 - .45 * pits)[..., None]; bl = sm(noise(h, w, 3.4, seed + 6, 2), 1.1, 1.9) * (1 - cut); C = C * (1 - bl[..., None] * .22) + np.array([232, 178, 110]) * bl[..., None] * .22 * (1 if pal is CRUST else .5)
    if kind in ('round', 'cross', 'brick'): flour = sm(noise(h, w, h * .05, seed + 8) + .5 * fine, .2, 1.6) * (1 - sm(r, .8, 1.)) * (.55 if kind != 'brick' else .15) * (1 - cut)
    C = C * (1 - np.asarray(flour)[..., None] if np.ndim(flour) else 1) + np.array([226, 214, 194]) * (np.asarray(flour)[..., None] if np.ndim(flour) else 0)
    if kind == 'bun':  # poppy seed
        s = Image.new('L', (w, h)); d = ImageDraw.Draw(s)
        for _ in range(420): a = r_.rand() * 6.28; q = r_.rand() ** .6 * .62; X, Y = (1 + q * math.cos(a)) * w / 2, (1 + q * math.sin(a)) * h / 2; d.ellipse((X - 1.7, Y - 1.4, X + 1.7, Y + 1.4), fill=255)
        s = np.asarray(s)[..., None] / 255 * .85; C = C * (1 - s) + np.array([34, 32, 40]) * s
    C *= (1 - .55 * sm(r, .86, 1.04))[..., None]; place(key, Image.fromarray(np.clip(C, 0, 255).astype(np.uint8)))
    D = (-1.0 * cut + .55 * ear * (1 - cut) + .10 * big + .035 * mid); g = np.mgrid[0:64, 0:64] / 63.; DEPTH[key] = map_coordinates(gaussian_filter(D, h / 90), [g[0] * (h - 1), g[1] * (w - 1)], order=1).astype(np.float32)
for i in range(2): loaf(f'baton{i}', 560, 250, 'baton', 10 + i)
loaf('round0', 330, 330, 'round', 20); loaf('cross0', 330, 330, 'cross', 21); loaf('rings0', 330, 330, 'rings', 22); loaf('rings1', 330, 330, 'rings', 23)
loaf('brick0', 420, 240, 'brick', 30); loaf('brick1', 420, 240, 'brick', 31); loaf('bun0', 190, 190, 'bun', 40); loaf('bun1', 190, 190, 'bun', 41)
def flat(key, w, h, stops, base=.5, amp=.16): n = noise(h, w, h * .06); f = noise(h, w, 1.5, None, 2); place(key, Image.fromarray(np.clip(ramp(base + amp * n + .05 * f, stops), 0, 255).astype(np.uint8)))
flat('crust', 256, 128, CRUST, .52); flat('ryeside', 256, 128, RYE, .5); flat('kraft', 200, 190, [(0, (206, 172, 124)), (.5, (182, 146, 98)), (1, (150, 116, 74))], .5, .1)
# woven basket
y, x = np.mgrid[0:128, 0:256]; k = 16; a = np.sin(x * math.pi / k); b = ((y // k) + (x // k)) % 2; w_ = np.where(b, np.abs(np.sin(y * math.pi / k)), np.abs(np.sin(x * math.pi / k))) * .75 + .25; im = np.stack([196 * w_, 146 * w_, 84 * w_], -1) * (1 + .06 * noise(128, 256, 1.2)[..., None]); place('wicker', Image.fromarray(np.clip(im, 0, 255).astype(np.uint8)))
def age(im, k=.08):
    a = np.asarray(im.convert('RGB')).astype(float); h, w, _ = a.shape; a *= (1 + k * .5 * noise(h, w, max(4, h * .08)) + k * .25 * noise(h, w, 1))[..., None]; return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
def new(w, h, c): im = Image.new('RGB', (w * 2, h * 2), c); return im, ImageDraw.Draw(im)
def done(key, im, k=.06): place(key, age(im.resize((im.width // 2, im.height // 2), Image.LANCZOS), k))
INK = (36, 34, 40); RED = (160, 34, 26); CREAM = (238, 228, 204)
# price cards
for i, (n, g, p) in enumerate((('БАТОН НАРЕЗНОЙ', 'высший сорт · 400 г', '22'), ('ХЛЕБ РЖАНОЙ', 'подовый · 1 кг', '18'), ('БОРОДИНСКИЙ', 'формовой · 800 г', '26'), ('БУЛКА С МАКОМ', 'сдобная · 100 г', '9'), ('БУБЛИКИ', 'с кунжутом · 5 шт', '15'), ('СТОЛИЧНЫЙ', 'ржано-пшеничный', '20'))):
    im, d = new(230, 140, CREAM); d.rectangle((10, 10, 449, 269), outline=RED, width=5); put(d, (230, 52), n, 48, INK, 'b', 410); put(d, (230, 98), g, 30, (90, 84, 80), 's', 400); d.line((30, 126, 430, 126), fill=RED, width=3); put(d, (190, 198), p, 128, RED, 'b'); put(d, (345, 222), 'коп.', 50, INK, 'fs'); done(f'price{i}', im)
for i, (n, p) in enumerate((('РОМАН', '1 р. 40 к.'), ('СПРАВОЧНИК', '2 р. 10 к.'), ('ДЛЯ ДЕТЕЙ', '65 коп.'))): im, d = new(180, 84, CREAM); d.rectangle((8, 8, 351, 159), outline=(40, 80, 80), width=4); put(d, (180, 50), n, 40, INK, 'fs', 320); put(d, (180, 112), p, 60, RED, 'b', 320); done(f'bprice{i}', im)
im, d = new(330, 200, (34, 62, 66)); d.rectangle((14, 14, 645, 385), outline=(222, 190, 120), width=5); put(d, (330, 105), 'СВЕЖИЙ ХЛЕБ', 84, (240, 222, 176), 'fs', 590); put(d, (330, 200), 'из печи: 6:00 · 11:00 · 17:00', 44, (240, 222, 176), 's', 590); put(d, (330, 300), 'мука земная и местная', 50, (222, 190, 120), 'fi', 590); done('fresh', im)
im, d = new(330, 200, (128, 34, 30)); put(d, (330, 130), 'НОВЫЕ КНИГИ', 88, CREAM, 'fs', 590); d.line((60, 210, 600, 210), fill=(222, 190, 120), width=5); put(d, (330, 290), 'с последнего рейса', 56, (222, 190, 120), 'fi', 590); done('newbooks', im)
im, d = new(330, 200, (30, 62, 104)); put(d, (330, 100), 'ПОЧТА', 100, CREAM, 'b', 590); put(d, (330, 210), 'письма · посылки · телеграф', 44, CREAM, 's', 590); put(d, (330, 300), 'ближайший борт: четверг', 48, (240, 200, 110), 'b', 590); done('postcard', im)
im, d = new(200, 200, CREAM)   # scale dial
d.ellipse((6, 6, 393, 393), fill=(244, 240, 226), outline=INK, width=5)
for i in range(101):
    a = math.radians(-220 + 260 * i / 100); l = 34 if i % 10 == 0 else 22 if i % 5 == 0 else 12; d.line((200 + 176 * math.cos(a), 200 + 176 * math.sin(a), 200 + (176 - l) * math.cos(a), 200 + (176 - l) * math.sin(a)), fill=INK, width=5 if i % 10 == 0 else 3)
    if i % 20 == 0: put(d, (200 + 118 * math.cos(a), 200 + 118 * math.sin(a)), str(i // 10), 38, INK)
put(d, (200, 262), 'кг', 40, INK, 'fs'); put(d, (200, 316), 'ВЕСЫ', 24, RED); a = math.radians(-160); d.line((200 - 30 * math.cos(a), 200 - 30 * math.sin(a), 200 + 150 * math.cos(a), 200 + 150 * math.sin(a)), fill=RED, width=7); d.ellipse((184, 184, 216, 216), fill=INK); done('dial', im, .03)
# tins, packets
LAB = [('СГУЩЁНКА', 'молоко цельное', (222, 226, 232), (34, 72, 150)), ('ТОМАТ', 'паста', (170, 38, 26), (246, 226, 180)), ('ГОРОШЕК', 'зелёный', (52, 102, 52), (240, 232, 190)), ('КОФЕ', 'молотый', (84, 48, 30), (232, 200, 130)), ('ЧАЙ', 'чёрный байховый', (196, 150, 50), (110, 24, 20)), ('СОЛЬ', 'йодированная', (222, 224, 220), (30, 60, 110)), ('ПЕЧЕНЬЕ', 'к чаю', (214, 170, 96), (120, 40, 26)), ('МЫЛО', 'хозяйственное', (150, 176, 160), (30, 60, 56))]
for i, (n, s, bg, fg) in enumerate(LAB):
    im, d = new(150, 170, bg); d.rectangle((0, 0, 299, 26), fill=fg); d.rectangle((0, 313, 299, 339), fill=fg); d.ellipse((85, 170, 215, 300), fill=fg)
    for a in range(12): t = a * math.pi / 6; d.line((150, 235, 150 + 78 * math.cos(t), 235 + 78 * math.sin(t)), fill=fg, width=6)
    d.ellipse((112, 197, 188, 273), fill=bg); put(d, (150, 84), n, 56, fg, 'b', 270); put(d, (150, 132), s, 27, fg, 's', 270); done(f'lab{i}', im)
# book covers
COV = [('ДВА СЛЕДА', 'повесть', (122, 34, 28), 'sun'), ('ГОРОД ПОД КАМНЕМ', 'роман', (36, 58, 78), 'arch'), ('АТЛАС ДОЛИН', 'картография', (196, 170, 118), 'map'), ('КАК РАСТИТЬ ПШЕНИЦУ', 'при 0,38 g', (92, 116, 58), 'ear'), ('ЗВЁЗДНЫЙ БУКВАРЬ', 'для детей', (230, 184, 80), 'star'), ('СТИХИ', 'о дальнем доме', (226, 214, 190), 'line'), ('РЕМОНТ РОВЕРА', 'справочник', (190, 104, 44), 'gear'), ('ПЕРВЫЙ СНЕГ', 'рассказы', (150, 176, 190), 'snow')]
for i, (t, s, bg, art) in enumerate(COV):
    im, d = new(170, 240, bg); lt = sum(bg) > 420; fg = (40, 34, 34) if lt else (240, 226, 190); ac = (150, 40, 28) if lt else (226, 164, 74); cx, cy = 170, 280
    if art == 'sun':
        d.pieslice((60, 200, 280, 420), 180, 360, fill=ac); [d.line((170 + 125 * math.cos(math.radians(a)), 310 + 125 * math.sin(math.radians(a)), 170 + 165 * math.cos(math.radians(a)), 310 + 165 * math.sin(math.radians(a))), fill=ac, width=8) for a in range(190, 351, 16)]; [d.ellipse((130 + k % 2 * 40, 330 + k * 14, 152 + k % 2 * 40, 342 + k * 14), fill=fg) for k in range(6)]
    elif art == 'arch': [d.arc((50 + k * 22, 190 + k * 22, 290 - k * 22, 470 - k * 22), 180, 360, fill=ac if k % 2 else fg, width=9) for k in range(4)]; [d.rectangle((110 + k * 30, 330 - (k * 37) % 50, 130 + k * 30, 380), fill=fg) for k in range(4)]
    elif art == 'map': [d.arc((40 + k * 12, 180 + k * 14, 300 - k * 12, 420 - k * 12), k * 20, 300 + k * 15, fill=ac, width=4) for k in range(9)]
    elif art == 'ear': d.line((170, 200, 170, 420), fill=fg, width=7); [d.ellipse((170 + s_ * 26 - 17, 200 + k * 28, 170 + s_ * 26 + 17, 232 + k * 28), fill=ac) for k in range(6) for s_ in (-1, 1)]
    elif art == 'star': d.polygon([(cx + (110 if k % 2 == 0 else 46) * math.sin(k * math.pi / 5), cy + 20 - (110 if k % 2 == 0 else 46) * math.cos(k * math.pi / 5)) for k in range(10)], fill=ac)
    elif art == 'line': [d.line((70, 230 + k * 26, 270 - (k * 53) % 90, 230 + k * 26), fill=ac, width=5) for k in range(7)]
    elif art == 'gear': [d.line((cx, cy + 20, cx + 110 * math.cos(k * math.pi / 5), cy + 20 + 110 * math.sin(k * math.pi / 5)), fill=fg, width=26) for k in range(10)]; d.ellipse((90, 220, 250, 380), fill=fg); d.ellipse((130, 260, 210, 340), fill=bg)
    else: [d.ellipse((x_, y_, x_ + 11, y_ + 11), fill=(250, 250, 250)) for x_, y_ in ((R.uniform(20, 310), R.uniform(170, 440)) for _ in range(60))]; d.polygon([(60, 430), (140, 300), (200, 380), (240, 330), (300, 430)], fill=(70, 90, 110))
    w_ = t.split(); L = [t] if len(t) < 10 else [' '.join(w_[:len(w_) // 2 or 1]), ' '.join(w_[len(w_) // 2 or 1:])]
    for k, q in enumerate(L): put(d, (170, 64 + k * 50), q, 54, fg, ('fs', 'b')[i % 2], 300)
    put(d, (170, 64 + len(L) * 50), s, 30, fg, 'fi', 300); put(d, (170, 452), 'НОВЫЙ РАССВЕТ', 20, fg, 's', 300); d.line((10, 0, 10, 480), fill=tuple(int(c * .7) for c in bg), width=5); done(f'cov{i}', im)
# spines: 32 in one strip each 40 px wide
T_ = ['ФИЗИКА ГРУНТА', 'ДАЛЬНИЙ РЕЙС', 'ПОВЕСТИ', 'ХИМИЯ', 'ЛАВОВЫЕ ТРУБЫ', 'ТОМ I', 'ТОМ II', 'ТОМ III', 'СЛОВАРЬ', 'НОЧНОЙ ОРБИТЕР', 'САД ПОД КУПОЛОМ', 'ИЗБРАННОЕ', 'АНАТОМИЯ', 'ГОЛОСА', 'РАДИОДЕЛО', 'ШАХМАТЫ', 'ПИСЬМА ДОМОЙ', 'ГЕОЛОГИЯ', 'КРАСНЫЙ ПЕСОК', 'ПЕСНИ', 'ТЕПЛОТЕХНИКА', 'ОСТРОВ', 'КУХНЯ', 'СКАЗКИ']
for i, t in enumerate(T_):
    bg = R.choice([(122, 34, 28), (40, 62, 86), (174, 146, 84), (62, 88, 56), (208, 196, 164), (28, 38, 56), (142, 84, 44), (86, 48, 78), (190, 184, 176), (44, 92, 92)]); lt = sum(bg) > 380; fg = (50, 34, 28) if lt else (226, 190, 110); im, d = new(230, 38, bg)
    for x_ in (18, 28, 424, 434): d.line((x_, 0, x_, 76), fill=fg, width=3)
    put(d, (R.choice([200, 225, 250]), 38), t, 40, fg, R.choice(['b', 'fs', 's']), 340); a_ = np.asarray(im).astype(float); q = np.linspace(-1, 1, 76)[:, None, None]; im = Image.fromarray(np.clip(a_ * (1.05 - .45 * q ** 4), 0, 255).astype(np.uint8)); im = im.resize((230, 38), Image.LANCZOS).rotate(90, expand=True); place(f'sp{i}', im)
# post
im, d = new(200, 130, (236, 226, 204)); d.rectangle((290, 24, 372, 118), fill=(170, 60, 44)); d.ellipse((302, 44, 360, 100), fill=(236, 190, 110)); d.arc((230, 40, 330, 140), 0, 360, fill=(60, 60, 80), width=4); put(d, (280, 90), '1971', 22, (60, 60, 80)); [d.line((30, 130 + k * 34, 230 + (k * 47) % 90, 130 + k * 34), fill=(60, 70, 120), width=4) for k in range(3)]; [d.rectangle((k * 40, 0, k * 40 + 20, 10), fill=(30, 70, 140) if k % 2 else RED) for k in range(10)]; [d.rectangle((k * 40, 250, k * 40 + 20, 260), fill=(30, 70, 140) if k % 2 else RED) for k in range(10)]; done('env', im)
im, d = new(170, 110, (240, 232, 212)); put(d, (170, 34), 'ПОСЫЛКА', 44, RED); [d.line((30, 80 + k * 34, 310, 80 + k * 34), fill=(120, 110, 100), width=2) for k in range(4)]; put(d, (170, 96), 'Земля · г. Калуга', 34, (40, 50, 110), 'fi', 270); put(d, (170, 164), 'вес 2,4 кг', 34, (40, 50, 110), 'fi'); done('plabel', im)
im, d = new(260, 200, (240, 234, 216))
for j in range(4):
    for i in range(6):
        c = [(170, 60, 44), (44, 84, 130), (90, 120, 70), (214, 160, 66)][(i * 3 + j) % 4]; x0, y0 = 16 + i * 84, 14 + j * 96; d.rectangle((x0, y0, x0 + 70, y0 + 82), fill=c); d.pieslice((x0 + 12, y0 + 26, x0 + 58, y0 + 74), 180, 360, fill=CREAM); put(d, (x0 + 35, y0 + 66), str([4, 6, 10, 16][j]) + ' к', 20, CREAM)
done('stamps', im)
SC = [((226, 150, 80), (140, 60, 36), 'НОВЫЙ РАССВЕТ'), ((40, 60, 100), (200, 120, 70), 'ОРБИТА'), ((230, 200, 150), (110, 60, 50), 'ПЛОЩАДЬ'), ((60, 110, 120), (60, 80, 60), 'САДЫ')]
for i, (a_, b_, t) in enumerate(SC):
    im, d = new(150, 104, a_)
    for k in range(208): c = tuple(int(a_[q] + (b_[q] - a_[q]) * k / 208 * .7) for q in range(3)); d.line((0, k, 300, k), fill=c)
    d.ellipse((190, 30, 236, 76), fill=(255, 236, 200)); d.polygon([(0, 208), (0, 140), (70, 100), (130, 150), (190, 110), (300, 160), (300, 208)], fill=b_); put(d, (150, 178), t, 36, CREAM, 'fi', 270); d.rectangle((0, 0, 299, 207), outline=(245, 240, 226), width=10); done(f'pc{i}', im)
print('used rows', cur[1] + cur[2]); A.save(OUT + 'city_goods.webp', quality=90, method=6); json.dump(CELL, open(OUT + 'city_goods.json', 'w')); np.savez_compressed('/root/w/game/tools/bl/city_goods_h.npz', **DEPTH)
