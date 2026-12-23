"""Signs atlas and the mosaic mural for Novy Rassvet. python3 city_tex.py [signs] [mural]"""
import sys, math, json, random, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
OUT = '/root/w/game/assets/sets/'; R = random.Random(4); F = '/usr/share/fonts/truetype/'
def font(s, k='sansb'): return ImageFont.truetype({'sansb': F + 'freefont/FreeSansBold.ttf', 'sans': F + 'freefont/FreeSans.ttf', 'serif': F + 'dejavu/DejaVuSerif-Bold.ttf', 'serifr': F + 'dejavu/DejaVuSerif.ttf'}[k], s)
def ctext(d, xy, s, f, fill, maxw=None):
    if maxw:
        while f.size > 8 and d.textlength(s, font=f) > maxw: f = ImageFont.truetype(f.path, int(f.size * .94))
    d.text(xy, s, font=f, fill=fill, anchor='mm')
def wrap(d, s, f, w):
    out = ['']
    for t in s.split():
        if d.textlength((out[-1] + ' ' + t).strip(), font=f) > w: out.append(t)
        else: out[-1] = (out[-1] + ' ' + t).strip()
    return out
def age(im, a=.10, rust=False):
    A = np.asarray(im).astype(float); h, w, _ = A.shape; rs = np.random.RandomState(R.randrange(9999)); n = np.zeros((h, w))
    for s, k in ((6, .5), (24, .3), (90, .2)): q = Image.fromarray((rs.rand(max(2, h * s // 512 + 2), max(2, w * s // 512 + 2)) * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC); n += np.asarray(q) / 255. * k
    A[..., :3] *= (1 - a + (n[..., None] - .5) * a * 2.2)
    if rust:
        e = np.minimum(np.minimum(np.arange(w)[None], np.arange(w)[::-1][None]), np.minimum(np.arange(h)[:, None], np.arange(h)[::-1][:, None])); m = (n > .60 + np.clip(e / 60, 0, .28)); A[m, :3] = np.array([92, 52, 34]) * (.7 + n[m, None] * .5)
    return Image.fromarray(np.clip(A, 0, 255).astype(np.uint8), 'RGBA')
def emblem(d, x, y, r, c, w=4):
    d.arc((x - r, y - r, x + r, y + r), 20, 160, fill=c, width=w); d.pieslice((x - r * .5, y - r * .35, x + r * .5, y + r * .65), 180, 360, fill=c)
    for a in range(200, 341, 20): t = math.radians(a); d.line((x + math.cos(t) * r * .62, y + r * .15 + math.sin(t) * r * .62, x + math.cos(t) * r * .98, y + r * .15 + math.sin(t) * r * .98), fill=c, width=w)
def new(w, h, c): return Image.new('RGBA', (w, h), c)
def poster(w, h, bg, fg, ac, title, sub, art):
    im = new(w, h, bg); d = ImageDraw.Draw(im); m = w * .06
    if art == 'sun':
        for i in range(36): a = math.pi + i * math.pi / 36; d.polygon([(w / 2, h * .62), (w / 2 + math.cos(a) * h, h * .62 + math.sin(a) * h), (w / 2 + math.cos(a + .045) * h, h * .62 + math.sin(a + .045) * h)], fill=ac)
        d.pieslice((w * .28, h * .62 - w * .22, w * .72, h * .62 + w * .22), 180, 360, fill=fg); d.polygon([(0, h * .62), (w * .2, h * .60), (w * .45, h * .635), (w * .8, h * .595), (w, h * .62), (w, h), (0, h)], fill=fg)
        d.polygon([(w * .56, h * .61), (w * .60, h * .36), (w * .64, h * .30), (w * .68, h * .36), (w * .72, h * .61)], fill=bg)
    elif art == 'leaf':
        for i in range(7): y = h * (.72 - i * .075); L = w * (.34 - i * .03); [d.polygon([(w / 2, y), (w / 2 + s * L * .6, y - h * .07), (w / 2 + s * L, y - h * .05), (w / 2 + s * L * .5, y + h * .012)], fill=ac if (i + (s > 0)) % 2 else fg) for s in (-1, 1)]
        d.line((w / 2, h * .2, w / 2, h * .78), fill=fg, width=int(w * .02)); d.arc((w * .08, h * .10, w * .92, h * 1.0), 180, 360, fill=fg, width=int(w * .02))
    elif art == 'orb':
        d.ellipse((w * .2, h * .22, w * .8, h * .22 + w * .6), fill=ac); d.pieslice((w * .2, h * .22, w * .8, h * .22 + w * .6), 90, 270, fill=fg)
        for k in (0, 1, 2): d.arc((w * (-.05 + k * .03), h * .30 + k * h * .03, w * (1.05 - k * .03), h * .30 + w * .34 + k * h * .03), 160, 380, fill=fg, width=int(w * .012))
        d.ellipse((w * .83, h * .28, w * .88, h * .28 + w * .05), fill=fg)
    elif art == 'face':
        d.ellipse((w * .22, h * .16, w * .78, h * .16 + w * .62), fill=fg); d.ellipse((w * .29, h * .20, w * .71, h * .20 + w * .46), fill=ac); d.polygon([(w * .12, h * .74), (w * .30, h * .56), (w * .70, h * .56), (w * .88, h * .74), (w * .88, h * .78), (w * .12, h * .78)], fill=fg); d.arc((w * .33, h * .22, w * .67, h * .2 + w * .42), 200, 250, fill=bg, width=int(w * .03))
    elif art == 'wave':
        for k in range(9): d.arc((w * (.5 - .06 * k - .05), h * (.45) - w * (.06 * k + .05), w * (.5 + .06 * k + .05), h * .45 + w * (.06 * k + .05)), 200, 340, fill=fg if k % 2 else ac, width=int(w * .028))
        d.polygon([(w * .44, h * .72), (w * .49, h * .45), (w * .51, h * .45), (w * .56, h * .72)], fill=fg)
    f = font(int(w * .15), 'sansb'); L = title.split('|')
    for i, t in enumerate(L): ctext(d, (w / 2, h * (.86 if len(L) == 1 else .795) + i * w * .125), t, f if len(L) == 1 else font(int(w * .125), 'sansb'), bg if art == 'sun' else fg, w * .88)
    ctext(d, (w / 2, h * .96), sub, font(int(w * .05), 'sans'), bg if art == 'sun' else ac, w * .9); return age(im, .14)
def news(w, h, i):
    im = new(w, h, '#cfc6ae'); d = ImageDraw.Draw(im); ctext(d, (w / 2, h * .055), ['НОВЫЙ РАССВЕТ', 'МАРСИАНСКАЯ ПРАВДА', 'ВЕЧЕРНИЙ КУПОЛ'][i], font(int(w * .1), 'serif'), '#7a1c14', w * .92); d.line((w * .04, h * .095, w * .96, h * .095), fill='#222', width=2)
    ctext(d, (w / 2, h * .13), ['Полвека городу', 'Лёд найден под плато', 'Урожай в третьей оранжерее'][i], font(int(w * .075), 'serif'), '#1c1a18', w * .92); r = R
    d.rectangle((w * .04, h * .18, w * .60, h * .42), fill='#8c8474'); d.polygon([(w * .04, h * .42), (w * .04, h * .33), (w * .2, h * .27), (w * .33, h * .32), (w * .5, h * .25), (w * .60, h * .30), (w * .60, h * .42)], fill='#3a352e'); d.ellipse((w * .42, h * .20, w * .48, h * .20 + w * .06), fill='#d8d0bc')
    for c in range(4):
        x0 = w * (.04 + c * .235); y = h * (.44 if c < 2 else .18 if c == 3 else .44)
        if c == 2: x0 = w * .51
        while y < h * .97:
            if r.random() < .05: y += h * .012; d.rectangle((x0, y, x0 + w * .15, y + h * .008), fill='#2a2622'); y += h * .018
            d.line((x0, y, x0 + w * .205 * (1 if r.random() < .85 else r.random()), y), fill='#6a6456', width=max(1, int(h * .0035))); y += h * .0105
    return age(im, .12)
def plate(w, h, t, bg='#1f4a86', fg='#f2efe4', sub=None):
    im = new(w, h, bg); d = ImageDraw.Draw(im); q = int(h * .06); d.rounded_rectangle((q, q, w - q, h - q), int(h * .1), outline=fg, width=max(2, int(h * .03))); ctext(d, (w / 2, h * (.52 if not sub else .40)), t, font(int(h * (.62 if not sub else .4)), 'sansb'), fg, w * .86)
    if sub: ctext(d, (w / 2, h * .74), sub, font(int(h * .2), 'sans'), fg, w * .86)
    return age(im, .10, True)
def signs():
    S = {}
    P = [('#d9c9a0', '#7c1f16', '#d88a2e', 'ПОЛВЕКА|НОВОМУ РАССВЕТУ', '1976 — 2026', 'sun'), ('#1f3a36', '#e6dcc0', '#8fae52', 'ХЛЕБ РАСТЁТ|И ЗДЕСЬ', 'Оранжерея № 3 ждёт добровольцев', 'leaf'), ('#7c1f16', '#ecdfc2', '#e0a03a', 'ПРОВЕРЬ|СОСЕДА', 'Скафандр. Кислород. Связь.', 'face')]
    for i, p in enumerate(P): S[f'poster{i}'] = poster(400, 560, *p)
    for i, p in enumerate([('#101a2c', '#e8d9b4', '#c4502a', 'ДВЕ ЛУНЫ', 'Художественный фильм, 2 серии', 'orb'), ('#d6c08c', '#22343a', '#b0402a', 'ГОЛОС|ЗЕМЛИ', 'Сеансы 18:00 и 20:30', 'wave'), ('#2a3f3a', '#e8dcc0', '#d8a23e', 'ТИХИЙ|КРАТЕР', 'Студия «Рассвет-фильм»', 'sun'), ('#8a2a1c', '#f0e2c4', '#1c2a34', 'ПЕРВЫЕ|ЧЕТЫРЕ МИНУТЫ', 'Премьера', 'face')]): S[f'film{i}'] = poster(300, 420, *p)
    S['ads'] = poster(330, 468, '#c8b88e', '#29424a', '#a8482e', 'ВЕЧЕР ВАЛЬСА', 'Дом культуры «Заря», суббота, 19:00', 'orb')
    for i in range(3): S[f'news{i}'] = news(420, 600, i)
    for i in range(9): c = [('#b03a28', '#f0e4c8', '#e0b040'), ('#24505e', '#efe6cc', '#d8863a'), ('#d8c48a', '#3a2a20', '#a83c28'), ('#40603a', '#f0e8c8', '#e0c050'), ('#1c2438', '#e8d8b0', '#7aa0b8')][i % 5]; S[f'mag{i}'] = poster(112, 156, *c, ['СМЕНА', 'ЛЁД', 'ОРБИТА', 'НАУКА', 'РАССВЕТ', 'КУПОЛ', 'ШАХМАТЫ', 'РАДИО', 'САД'][i], '№ %d · 2026' % (i + 1), ['sun', 'orb', 'face', 'leaf', 'wave'][i % 5])
    for n in (3, 5, 7, 9, 12): S[f'num{n}'] = plate(180, 130, str(n))
    S['street'] = plate(560, 130, 'ПЛОЩАДЬ РАССВЕТА'); S['booth'] = plate(520, 112, 'КОНТРОЛЬ ШЛЮЗА', '#2e3f36'); S['gate'] = plate(880, 200, 'ВЫХОД НА ПОВЕРХНОСТЬ', '#7c1f16', sub='Проверь замки, перчатки, давление'); S['closed'] = plate(440, 220, 'ПРОХОД ЗАКРЫТ', '#c89a2a', '#1c1a16', 'Ремонт путей до 1 марта')
    im = new(300, 400, '#d8b02c'); d = ImageDraw.Draw(im); d.polygon([(150, 40), (260, 230), (40, 230)], fill='#18150f'); d.polygon([(150, 78), (228, 214), (72, 214)], fill='#d8b02c'); d.rectangle((143, 115, 157, 175), fill='#18150f'); d.ellipse((142, 185, 158, 201), fill='#18150f'); ctext(d, (150, 290), 'НЕТ ВОЗДУХА', font(40), '#18150f', 270); ctext(d, (150, 345), 'ЗА ДВЕРЬЮ', font(40), '#18150f', 270); S['warn'] = age(im, .12, True)
    im = new(200, 200, '#d8b02c'); d = ImageDraw.Draw(im); d.polygon([(100, 20), (185, 172), (15, 172)], outline='#18150f', width=12); d.polygon([(108, 55), (78, 112), (100, 112), (90, 155), (124, 98), (102, 98)], fill='#18150f'); S['volt'] = age(im, .12, True); S['hazard'] = S['volt'].copy()
    im = new(300, 420, '#e6dfcc'); d = ImageDraw.Draw(im); d.rectangle((0, 0, 300, 74), fill='#8a2418'); ctext(d, (150, 38), 'ПАМЯТКА', font(44), '#f2ead2')
    for i, t in enumerate(['Шлюз — вдвоём.', 'Пыль — в пылесборник.', 'Аккумулятор — на зарядку.', 'Инструмент — на место.', 'Гудок — стой на месте.', 'Сомневаешься — спроси.']): d.text((22, 98 + i * 50), f'{i + 1}. {t}', font=font(21, 'sans'), fill='#241f1a')
    S['safety'] = age(im, .14, True)
    im = new(260, 364, '#1c2420'); d = ImageDraw.Draw(im); ctext(d, (130, 36), 'СЕГОДНЯ', font(34), '#e8e0c8')
    for i, (a, b) in enumerate((('Борщ', '40'), ('Пельмени', '65'), ('Рыба с фермы', '70'), ('Компот', '10'), ('Чай, лимон', '8'), ('Пиво «Кратер»', '35'), ('Гренки', '15'))): d.text((18, 74 + i * 38), a, font=font(21, 'sans'), fill='#dcd6c0'); d.text((242, 74 + i * 38), b, font=font(21, 'sans'), fill='#dcd6c0', anchor='ra')
    S['menu'] = age(im, .16)
    im = new(420, 282, '#f4e8cc'); d = ImageDraw.Draw(im); ctext(d, (210, 62), 'ГАЗИРОВАННАЯ', font(48), '#a8281c', 390); ctext(d, (210, 122), 'ВОДА', font(66), '#a8281c'); d.line((40, 168, 380, 168), fill='#24505e', width=5); ctext(d, (130, 214), 'без сиропа 1', font(22, 'sans'), '#24505e'); ctext(d, (300, 214), 'с сиропом 3', font(22, 'sans'), '#24505e'); S['soda'] = im
    for i, t in enumerate(['С ПРАЗДНИКОМ, НОВЫЙ РАССВЕТ!  50 ЛЕТ', 'МЫ ПРИЛЕТЕЛИ, ЧТОБЫ ОСТАТЬСЯ']):
        im = new(1280, 180, ['#7e1d14', '#1d4148'][i]); d = ImageDraw.Draw(im); d.rectangle((14, 12, 1266, 168), outline='#e6c884', width=4); emblem(d, 100, 88, 50, '#e6c884', 6); ctext(d, (690, 90), t, font(76), '#eee0bc', 1000); S[f'ban{i}'] = age(im, .16)
    im = new(720, 720, (0, 0, 0, 0)); d = ImageDraw.Draw(im); d.ellipse((4, 4, 716, 716), fill='#efe2c0')
    for k in range(60): a = math.radians(k * 6); r0 = 300 if k % 5 else 268; d.line((360 + math.sin(a) * r0, 360 - math.cos(a) * r0, 360 + math.sin(a) * 332, 360 - math.cos(a) * 332), fill='#1c1814', width=5 if k % 5 else 15)
    for a, L, w in ((math.radians(19.6 * 30), 190, 20), (math.radians(37 * 6), 290, 12)): d.line((360 - math.sin(a) * 40, 360 + math.cos(a) * 40, 360 + math.sin(a) * L, 360 - math.cos(a) * L), fill='#1c1814', width=w)
    d.ellipse((338, 338, 382, 382), fill='#1c1814'); emblem(d, 360, 200, 38, '#8a2418', 6); S['clock'] = im
    # shelf pack
    W = 2048; items = sorted(S.items(), key=lambda k: -k[1].height); x = y = row = 0; pos = {}
    for k, im in items:
        if x + im.width + 6 > W: x = 0; y += row + 6; row = 0
        pos[k] = (x, y, im.width, im.height); x += im.width + 6; row = max(row, im.height)
    H = y + row; H = 2 ** math.ceil(math.log2(H)); print('atlas', W, H); A = new(W, H, (60, 55, 48, 0))
    for k, im in S.items(): A.paste(im, pos[k][:2])
    A.save(OUT + 'city_signs.webp', quality=90, method=5); json.dump({k: [round(a / b, 5) for a, b in zip(v, (W, H, W, H))] for k, v in pos.items()}, open(OUT + 'city_signs.json', 'w'))

# ---------------------------------------------------------------- mural: the first dawn
def mural(W=4096, H=1536, wm=27.2, hm=10.2):
    k = W / 1360; im = Image.new('RGB', (W, H)); d = ImageDraw.Draw(im); hh = H / k   # design space 1360 x 510
    s = lambda *p: [(a * k, b * k) for a, b in p]; hx = lambda c: tuple(int(c[i:i + 2], 16) for i in (1, 3, 5)); sx, sy = 690, 318
    ink, gold, ochre, red, deep, teal, night, cream, blue = map(hx, ('#17191c', '#e2ae3e', '#c9762c', '#a83420', '#5c1a16', '#2f6a6c', '#14263c', '#efe0ba', '#3d78a0'))
    yy, xx = np.mgrid[0:H, 0:W] / k; r = np.hypot(xx - sx, (yy - sy) * 1.12); th = np.arctan2(yy - sy, xx - sx); bands = [(46, cream), (84, hx('#f0c95c')), (124, gold), (176, ochre), (236, hx('#bb4f26')), (306, red), (390, hx('#7a2a34')), (490, hx('#3a3a56')), (600, hx('#24506a')), (2000, night)]; A = np.zeros((H, W, 3)); prev = 0
    for R1, c in bands[::-1]: A[r < R1] = c
    ray = (np.sin(th * 26) > .25) & (r > 84); A[ray] = A[ray] * .72 + np.array(gold) * .28 * np.clip(1.6 - r[ray] / 420, 0, 1)[:, None] + A[ray] * .28 * np.clip(r[ray] / 420 - .6, 0, 1)[:, None]
    im = Image.fromarray(A.clip(0, 255).astype(np.uint8)); d = ImageDraw.Draw(im)
    for i in range(70): x, y = R.uniform(0, 1360), R.uniform(0, 190); q = R.choice([1.6, 2.2, 3.4]); (abs(x - sx) > 330) and d.regular_polygon((x * k, y * k, q * k), 4, 45, fill=cream)
    d.ellipse([a * k for a in (226, 54, 262, 90)], fill=blue); d.pieslice([a * k for a in (226, 54, 262, 90)], 300, 60, fill=cream); d.arc([a * k for a in (206, 34, 282, 110)], 0, 360, fill=gold, width=int(2.5 * k))
    # hills, crater rim
    d.polygon(s((0, 392), (90, 352), (190, 372), (300, 330), (400, 352), (520, 334), (600, 322), (690, 330), (780, 320), (880, 338), (980, 318), (1090, 356), (1210, 326), (1360, 372), (1360, 510), (0, 510)), fill=deep)
    d.polygon(s((0, 432), (140, 398), (330, 410), (520, 372), (690, 384), (860, 370), (1040, 408), (1220, 392), (1360, 420), (1360, 510), (0, 510)), fill=red)
    d.polygon(s((0, 470), (260, 440), (480, 452), (690, 420), (900, 450), (1120, 438), (1360, 464), (1360, 510), (0, 510)), fill=ochre); d.polygon(s((300, 510), (560, 446), (690, 436), (820, 446), (1080, 510)), fill=gold)
    for t in range(7): a = 560 + t * 43; d.line(s((690, 424), (a - 160 + t * 26 - 40, 510)), fill=ochre, width=int(3 * k))
    # two landers, one tall and round, one low and faceted
    def lander(x, y, z, f):
        P = lambda *p: [((x + a * f * z) * k, (y - b * z) * k) for a, b in p]
        if f > 0:
            d.polygon(P((-16, 24), (16, 24), (20, 54), (13, 86), (0, 100), (-13, 86), (-20, 54)), fill=cream); d.polygon(P((0, 24), (16, 24), (20, 54), (13, 86), (0, 100)), fill=hx('#b9a27a')); d.ellipse([*P((-8, 74))[0], *P((8, 58))[0]], fill=night); d.polygon(P((-20, 42), (20, 42), (20, 48), (-20, 48)), fill=red)
            for a in (-1, 1): d.line(P((a * 14, 30), (a * 36, 0)), fill=ink, width=int(4 * k)); d.line(P((a * 28, 0), (a * 44, 0)), fill=ink, width=int(5 * k))
        else:
            d.polygon(P((-26, 22), (26, 22), (30, 44), (18, 50), (22, 66), (8, 80), (-10, 80), (-22, 66), (-18, 50), (-30, 44)), fill=hx('#d8d8d0')); d.polygon(P((2, 22), (26, 22), (30, 44), (18, 50), (22, 66), (8, 80), (2, 80)), fill=hx('#8d9aa4')); d.polygon(P((-14, 60), (-3, 60), (-5, 72), (-11, 72)), fill=night); d.polygon(P((-30, 30), (30, 30), (30, 36), (-30, 36)), fill=gold)
            for a in (-1, 1): d.line(P((a * 24, 28), (a * 46, 0)), fill=ink, width=int(4 * k)); d.line(P((a * 38, 0), (a * 54, 0)), fill=ink, width=int(5 * k))
    lander(404, 420, 1.75, 1); lander(984, 420, 1.75, -1)
    # the two crews: large figures walking to the middle, hands about to meet
    def fig(x, y, z, f, suit, shade, accent, arm):
        P = lambda *p: [((x + a * f * z) * k, (y - b * z) * k) for a, b in p]
        d.polygon(P((-16, 0), (-30, 0), (-22, 46), (-14, 92), (4, 92), (0, 50)), fill=shade); d.polygon(P((26, 0), (10, 0), (6, 44), (-6, 90), (16, 92), (20, 48)), fill=suit); d.polygon(P((-34, 0), (-10, 0), (-10, 9), (-30, 9)), fill=ink); d.polygon(P((6, 0), (32, 0), (30, 9), (8, 9)), fill=ink)
        d.polygon(P((-32, 100), (-18, 96), (-18, 152), (-34, 148)), fill=ink); d.polygon(P((-20, 88), (18, 88), (24, 140), (14, 154), (-14, 156), (-22, 142)), fill=suit); d.polygon(P((-20, 88), (-4, 88), (-6, 155), (-14, 156), (-22, 142)), fill=shade); d.polygon(P((-20, 96), (19, 96), (20, 102), (-20, 102)), fill=accent)
        d.polygon(P((10, 150), (20, 138), *arm), fill=suit); d.polygon(P((-18, 146), (-8, 150), (-14, 112), (-24, 86), (-32, 92), (-26, 116)), fill=shade); d.ellipse([min(P((-17, 188))[0][0], P((19, 152))[0][0]), P((0, 188))[0][1], max(P((-17, 188))[0][0], P((19, 152))[0][0]), P((0, 152))[0][1]], fill=cream)
        d.polygon(P((2, 182), (12, 183), (19, 176), (20, 164), (14, 157), (2, 157), (-2, 163), (-2, 176)), fill=night); d.polygon(P((4, 180), (12, 181), (17, 175), (17.5, 170), (3, 172), (0, 175)), fill=gold); d.polygon(P((3, 162), (13, 161), (16, 164), (2, 166)), fill=blue); d.polygon(P((-17, 156), (17, 156), (15, 150), (-15, 150)), fill=accent)
    fig(618, 500, 1.42, 1, hx('#e5e0d2'), hx('#8f9698'), red, [(44, 122), (52, 128), (24, 152)]); fig(764, 500, 1.42, -1, hx('#d98a34'), hx('#8a4a22'), blue, [(44, 122), (52, 128), (24, 152)])
    fig(520, 494, 1.12, 1, hx('#d5d0c2'), hx('#7f888c'), red, [(40, 160), (47, 167), (20, 154)]); fig(862, 494, 1.12, -1, hx('#c87a2c'), hx('#7a4220'), blue, [(40, 160), (47, 167), (20, 154)])
    # left: those who dig and grow. right: the city in the tube
    for i, (x, h_) in enumerate(((40, 170), (92, 214), (146, 186), (200, 236), (254, 178))):
        for j in range(int(h_ / 23)): y = 500 - j * 23; [d.polygon(s((x, y), (x + a * 26, y - 20), (x + a * 34, y - 9), (x + a * 12, y + 4)), fill=[teal, hx('#6f9440'), hx('#3f6a3a')][(i + j + (a > 0)) % 3]) for a in (-1, 1)]
        d.line(s((x, 505), (x, 505 - h_)), fill=hx('#20352c'), width=int(4 * k)); d.ellipse([a * k for a in (x - 9, 492 - h_, x + 9, 510 - h_)], fill=[gold, red][i % 2])
    d.arc([a * k for a in (-60, 216, 340, 760)], 180, 360, fill=cream, width=int(7 * k)); d.arc([a * k for a in (-34, 242, 314, 760)], 180, 360, fill=teal, width=int(4 * k))
    d.pieslice([a * k for a in (1020, 176, 1420, 800)], 180, 360, fill=night); d.arc([a * k for a in (1020, 176, 1420, 800)], 180, 360, fill=ochre, width=int(12 * k)); d.arc([a * k for a in (1040, 196, 1400, 800)], 180, 360, fill=hx('#6a4a3a'), width=int(6 * k))
    for i, (x, w, h_) in enumerate(((1066, 42, 120), (1114, 50, 190), (1170, 44, 236), (1220, 56, 168), (1282, 46, 214), (1334, 40, 140))):
        c = [hx('#8f8a7c'), hx('#b9ac8c'), hx('#a0583a')][i % 3]; d.rectangle([a * k for a in (x, 500 - h_, x + w, 505)], fill=c); d.rectangle([a * k for a in (x + w * .72, 500 - h_, x + w, 505)], fill=tuple(int(v * .6) for v in c))
        for a in range(int(h_ / 17)):
            for b in range(3): d.rectangle([q * k for q in (x + 5 + b * w * .22, 500 - h_ + 8 + a * 17, x + 5 + b * w * .22 + 6, 500 - h_ + 18 + a * 17)], fill=gold if R.random() < .7 else night)
    des = np.asarray(im).astype(np.float32)
    # tesserae: rows follow the sun's circles in the sky, the ground contours below, figures get a straight fine grid
    px = W / wm; t = .034 * px; Y, X = np.mgrid[0:H, 0:W].astype(np.float32); warp = lambda x, y: (np.sin(x / 71) * 3 + np.sin(y / 43 + x / 130) * 3)
    def tess(u, v, seed):
        rs = np.random.RandomState(seed); iv = np.floor(v); off = rs.rand(4096)[(iv.astype(int)) % 4096]; wd = .85 + .35 * rs.rand(4096)[(iv.astype(int) * 7) % 4096]; uu = u / wd + off; iu = np.floor(uu); fu, fv = (uu - iu) * wd, v - iv; hsh = lambda a, b, q: np.modf(np.abs(np.sin(a * 12.9898 + b * 78.233 + q * 37.7) * 43758.5453))[0]
        j = lambda q: (hsh(iu, iv, q) - .5) * .13; edge = np.minimum(np.minimum(fu - .055 + j(1), wd - .055 - fu + j(2)), np.minimum(fv - .055 + j(3), .945 - fv + j(4))); return iu, iv, edge, hsh
    rr = np.hypot(X - sx * k, (Y - sy * k) * 1.12); ang = np.arctan2((Y - sy * k) * 1.12, X - sx * k); ringn = np.floor(rr / t); us = ang * (np.maximum(ringn, 1) + .5); sky_ = (Y / k < 318 + 8 * np.sin(X / k / 60)); A1 = tess(us, rr / t, 1); gy = (Y + 26 * k / 3 * np.sin(X / k / 105) + warp(X, Y)) / t; A2 = tess(X / t, gy, 2)
    iu, iv, edge = [np.where(sky_, a, b) for a, b in zip(A1[:3], A2[:3])]; ident = (iu * 7349 + iv * 9151 + sky_ * 5e6).astype(np.int64); _, inv = np.unique(ident, return_inverse=True); inv = inv.ravel(); cnt = np.bincount(inv)
    # colour of a tile = design colour nearest its centre of mass (kept crisp by the median pixel)
    order = np.argsort(inv, kind='stable'); start = np.concatenate([[0], np.cumsum(cnt)[:-1]]); mid = order[start + cnt // 2]; col = des.reshape(-1, 3)[mid]; rs = np.random.RandomState(5); n = len(cnt); val = 1 + rs.randn(n) * .105; hue = rs.randn(n, 3) * 6.5; col = col * val[:, None] + hue; smalti = rs.rand(n); goldt = (np.abs(des.reshape(-1, 3)[mid] - gold).sum(1) < 60)
    out = col[inv].reshape(H, W, 3); m = np.clip(edge * t / 1.1, 0, 1); bev = np.clip(edge * 5, 0, 1); grout = np.array([74, 68, 60]) * (1 + .1 * rs.randn(H, W, 1)); out = out * (.80 + .20 * bev[..., None]) * m[..., None] + grout * (1 - m[..., None]); lost = (rs.rand(n) < .004)[inv].reshape(H, W); out[lost] = np.array([88, 80, 70])
    Image.fromarray(out.clip(0, 255).astype(np.uint8)).save(OUT + 'city_mural_c.webp', quality=86, method=5)
    # normal (tilt per tile + edges) and roughness in blue of a second map
    hgt = m * (.75 + .25 * bev); gx, gy_ = np.gradient(hgt)[1], np.gradient(hgt)[0]; tx = (rs.randn(n) * .10)[inv].reshape(H, W); ty = (rs.randn(n) * .10)[inv].reshape(H, W); N = np.stack([tx * m - gx * .8, ty * m + gy_ * .8, np.ones_like(gx)], 2); N /= np.linalg.norm(N, axis=2, keepdims=True); Image.fromarray(((N * .5 + .5) * 255).astype(np.uint8)).resize((W * 3 // 4, H * 3 // 4), Image.LANCZOS).save(OUT + 'city_mural_n.webp', quality=82, method=5)
    ro = np.where(goldt, .16, .22 + .25 * smalti)[inv].reshape(H, W) * m + .9 * (1 - m); me = (goldt * .85)[inv].reshape(H, W) * m; Image.fromarray((np.stack([np.ones_like(ro), ro, me], 2) * 255).astype(np.uint8)).resize((W // 2, H // 2), Image.LANCZOS).save(OUT + 'city_mural_orm.webp', quality=80, method=5); print('tiles', n)
a = sys.argv[1:] or ['signs', 'mural']
if 'signs' in a: signs()
if 'mural' in a: mural()
