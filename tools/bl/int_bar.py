"""Bar ПРИЧАЛ: x -18..-6.3, y 22..34. Run: python int_bar.py [--quick]"""
from int_lib import *
reset(); spines(); A = Atlas('int_bar_art')
X0, X1, Y0, Y1, H = -18, -6.3, 22, 34, 2.95
WP, WPD, OAK = 'wood_panel', 'wood_panel@B89A88', 'wood_oak@9A7050'; LEA = 'leather@7A261E'; GREEN = 'plaster@4C6E58~streak=.25'
# ---- pictures
def menu(im, d, w, h):
    f = '#e8e2d0'; text(d, (w / 2, h * .08), 'ПРИЧАЛ', font('serifb', h * .10), '#f0d08a'); text(d, (w / 2, h * .16), 'смена 2 · налито до полуночи · poured until midnight', font('ital', h * .032), f)
    L = [('Чай из самовара / tea', '1 р'), ('Кофе «почти» / coffee, nearly', '3 р'), ('Щи грибные / mushroom shchi', '4 р'), ('Пельмени, соя / dumplings', '6 р'), ('Водка «Кратер» 50 г', '5 р'), ('Bourbon, consular reserve', '9 р / $4'), ('Квас тоннельный / tunnel kvass', '2 р'), ('Огурец, настоящий, один / a real cucumber', 'спросите')]
    for i, (a, b) in enumerate(L): y = h * (.25 + i * .078); d.text((w * .07, y), a, font=font('hand', h * .047), fill=f, anchor='lm'); d.text((w * .93, y), b, font=font('hand', h * .047), fill='#f0c070', anchor='rm')
    text(d, (w / 2, h * .92), 'В долг не наливаем. Землянам тоже.  No credit. Not even to Earth.', font('ital', h * .038), '#e09a80')
im = Image.new('RGB', (900, 620), '#1f2723'); menu(im, ImageDraw.Draw(im), 900, 620); a = np.asarray(im).astype(float) + noise(900, 620, 200, 4)[..., None] * 22; A.add('menu', Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)))
for i in range(8): A.add(f'ph{i}', photo(300, 210, 'crew' if i % 3 else 'group', 3 + i % 4, 20 + i))
A.add('land', photo(420, 270, 'landing', seed=5)); A.add('clock', clock_img())
for i, (t, s, bg, fg) in enumerate([('КРАТЕР', 'водка 40%', '#e8e0cc', '#8a1f1a'), ('ЗАРЯ', 'портвейн', '#7a1f1a', '#f0d890'), ('ЛАВА', 'бальзам', '#1f2a22', '#e0b050'), ('MERIDIAN', 'straight bourbon', '#e6d6a8', '#22304a'), ('СИЯНИЕ', 'коньяк ★★★', '#d8b860', '#3a1a10'), ('ТОННЕЛЬ', 'квас', '#a0522a', '#f4e6c8')]): A.add(f'lb{i}', poster(150, 110, bg, [(.38, t, 'serifb', .24 if len(t) < 8 else .19, fg), (.68, s, 'ital', .15, fg)], lambda im, d, w, h: d.rectangle([5, 5, w - 6, h - 6], outline='#6a4a20', width=2), i, .15))
A.add('news', document(330, 460, ['НОВЫЙ РАССВЕТ', 'Газета города · № 14 203'], 22, seed=3)); A.add('post1', poster(330, 470, '#d8683a', [(.12, 'КАЖДОМУ РЕЙСУ', 'sans', .058, '#fff0d0'), (.90, 'ТЁПЛЫЙ ПРИЧАЛ', 'sans', .058, '#fff0d0')], lambda i, d, w, h: rising_sun(i, d, w, h, .56, .22), 2)); A.add('post2', poster(330, 470, '#23384a', [(.10, 'MERIDIAN LINE', 'sans', .062, '#f2e6c4'), (.86, 'EARTH · MARS', 'sans', .055, '#f2e6c4'), (.92, 'every twenty-six months, come what may', 'ital', .032, '#e0b080')], lambda im, d, w, h: (d.ellipse([w * .15, h * .32, w * .85, h * .82], fill='#c05a34'), d.ellipse([w * .06, h * .18, w * .26, h * .32], fill='#6aa0c0'), d.arc([-w * .2, h * .1, w * 1.1, h * 1.0], 200, 340, fill='#f2e6c4', width=5)), 3))
A.add('note', document(200, 150, 'Лида, трубу починю в четверг. — А.', 4, '#f0e6a8', 9, hand=True)); A.add('dart', poster(300, 300, '#1c1916', [], lambda im, d, w, h: [d.pieslice([12 + j * 26, 12 + j * 26, w - 12 - j * 26, h - 12 - j * 26], i * 18 - 9, i * 18 + 9, fill=('#d8c8a0' if i % 2 else '#231e1a') if j not in (1, 3) else ('#8a2a22' if i % 2 else '#2f5a38')) for j in range(5) for i in range(20)] + [d.ellipse([w * .46, h * .46, w * .54, h * .54], fill='#8a2a22')], 4, .2))
def dial(im, d, w, h):
    d.rectangle([0, 0, w, h], fill='#f0b860'); d.rectangle([0, h * .42, w, h * .46], fill='#5a2a10')
    for i, s in enumerate('МОСКВА ЛЕНА ПОРТ HALCYON ЗАРЯ СФЕРА ШТОРМ'.split()): text(d, (w * (.09 + i * .136), h * (.26 if i % 2 else .68)), s, font('sans', h * .13), '#4a1c0c')
    for i in range(60): d.line([(w * i / 60, h * .44), (w * i / 60, h * (.5 if i % 5 else .55))], fill='#5a2a10', width=2)
im = Image.new('RGB', (420, 130)); dial(im, ImageDraw.Draw(im), 420, 130); A.add('dial', im)
g = np.random.default_rng(2); y, x = np.mgrid[0:300, 0:300] / 300; sk = np.stack([.95 - .55 * y ** .5, .62 - .35 * y ** .6, .45 - .1 * y], -1); hl = .62 + .06 * noise(300, 300, 90, 8) ; gnd = np.stack([.42 + .2 * noise(300, 300, 40, 3), .20 + .1 * noise(300, 300, 40, 3), .10 + 0 * x], -1); sd = np.exp(-((x - .6) ** 2 + (y - .45) ** 2) * 60)[..., None]; pic = np.where((y < hl)[..., None], np.clip(sk[::-1] * .8 + sd * [.5, .6, .8], 0, 1), gnd); A.add('port', Image.fromarray((np.clip(pic, 0, 1) * 255).astype(np.uint8)))
A.add('flagE', poster(120, 90, '#2d5f8a', [(.5, '★', 'narrow', .5, '#f0e2b0')], None, 1, .1)); A.add('flagR', poster(120, 90, '#b8392a', [], lambda i, d, w, h: d.pieslice([w * .25, h * .35, w * .75, h * 1.05], 180, 360, fill='#f0b848'), 2, .1)); A.add('flagY', poster(120, 90, '#e0b040', [(.5, '50', 'sans', .6, '#8a2a1c')], None, 3, .1)); A.add('flagG', poster(120, 90, '#4f7a4a', [(.5, 'МИР', 'sans', .4, '#f2e8cc')], None, 4, .1))
A.add('sign50', poster(760, 130, '#8e231b', [(.5, '50 ЛЕТ ГОРОДУ · НОВЫЙ РАССВЕТ · 1976–2026', 'sans', .215, '#f2d68c')], None, 6, .2)); A.add('mirror', poster(300, 100, '#c8b080', [(.35, 'НЕ ПРИСЛОНЯТЬСЯ', 'sans', .24, '#5a1c14'), (.7, 'do not lean, it leans back', 'ital', .18, '#3a2a20')], None, 7))
A.add('slate', poster(260, 330, '#20282a', [(.10, 'СЧЁТ', 'sans', .10, '#e8e4d4'), (.28, 'Лида  IIII II', 'hand', .085, '#e8e4d4'), (.43, 'Антон  III', 'hand', .085, '#e8e4d4'), (.58, 'Консул  I', 'hand', .085, '#e0b0a0'), (.73, '(повезло)', 'hand', .07, '#e0b0a0'), (.90, 'кий на место!', 'ital', .07, '#f0d890')], None, 8, .1))
for i, (t, c) in enumerate((('Д♥', '#b02018'), ('7♠', '#1a1a1a'), ('Т♦', '#b02018'), ('10♣', '#1a1a1a'), ('К♠', '#1a1a1a'))): A.add(f'cd{i}', poster(56, 80, '#f0eada', [(.24, t, 'narrow', .26, c), (.72, t[-1], 'narrow', .42, c)], None, i, .1))
A.add('cback', poster(56, 80, '#7a2420', [], lambda im, d, w, h: [d.line([(x_, 4), (x_ + h, h + 4)], fill='#d8b070', width=2) for x_ in range(-h, w, 9)] + [d.rectangle([0, 0, w - 1, h - 1], outline='#f0eada', width=5)], 3, .1))
A.add('pipe', poster(120, 80, '#efe6cc', [(.34, 'НА ТРУБУ', 'sans', .24, '#8a2a1c'), (.72, 'for the pipe', 'ital', .22, '#2a2018')], None, 5, .2)); A.add('cal', poster(220, 300, '#e6dcc0', [(.60, 'НОЯБРЬ', 'sans', .09, '#8a2a20')] + [(.68 + .055 * q, '  '.join(f'{7 * q + k + 1:02d}' for k in range(7)), 'mono', .042, '#2a241e') for q in range(4)], lambda im, d, w, h: im.paste(photo(200, 150, 'landing', seed=12), (10, 10)), 6, .2))
A.add('keep', poster(240, 90, '#c8b070', [(.32, 'ПИВО · ТОННЕЛЬ 6', 'sans', .28, '#5a1c14'), (.72, '30 л  сол 421', 'mono', .24, '#2a2018')], None, 7, .35)); A.add('felt', poster(300, 60, '#d8c898', [(.5, 'Стаканы на стол не ставить. Glasses off the cloth.', 'ital', .36, '#3a2018')], None, 8, .2))
A.pack()
# ---- shell
slab(X0, Y0, X1, Y1, 0, 'wood_oak@8A6648~rough=.30'); slab(X0, Y0, X1, Y1, H, 'plaster@B8956A', up=False, lm=.6); dH = [(5.4, 6.6, 0, 2.2)]; win = (1.1, 4.1, .9, 2.5)
wall((X1, Y0), (X1, Y1), 0, H, GREEN, [win, *dH], .3, WPD); wall((X1, Y1), (X0, Y1), 0, H, GREEN); wall((X0, Y1), (X0, Y0), 0, H, GREEN, [(.8, 1.8, 0, 2.1)], .9, 'plaster@4A3A30'); wall((X0, Y0), (X1, Y0), 0, H, GREEN)
kit.mesh('bk', [(X0 - .9, 32.0, 0), (X0 - .9, 33.4, 0), (X0 - .9, 33.4, 2.1), (X0 - .9, 32.0, 2.1)], [(0, 1, 2, 3)], 'plaster@3A2A24'); kit.mesh('bf', [(X0 - .9, 32.2, .0), (X0, 32.2, 0), (X0, 33.2, 0), (X0 - .9, 33.2, 0)], [(0, 1, 2, 3)], OAK); col((.1, 1.2, 2.2), (X0 - .75, 32.7, 1.1))
def wainscot(x0, y0, x1, y1, z=1.12):
    L = math.hypot(x1 - x0, y1 - y0); yaw = math.degrees(math.atan2(y1 - y0, x1 - x0)); n = max(1, round(L / .62)); w = L / n
    with at(x0, y0, 0, yaw): # room on the -Y side
        bx((L, .016, z), (L / 2, -.008, z / 2), WP, world=False, b=.002); boxes([((L, .035, .13), (L / 2, -.0175, .065)), ((L, .05, .045), (L / 2, -.025, z)), ((L, .03, .07), (L / 2, -.022, z - .06))], WP); boxes([((.075, .028, z - .2), ((i) * w + (.0375 if i == 0 else -.0375 if i == n else 0), -.021, z / 2)) for i in range(n + 1)], WP); boxes([((w - .15, .02, .03), ((i + .5) * w, -.02, zz)) for i in range(n) for zz in (.2, z - .15)] + [((w - .24, .022, z - .5), ((i + .5) * w, -.012, z / 2 - .01), 0, .012) for i in range(n)], WP)
wainscot(X0, Y1, X1, Y1); wainscot(X1, Y0, X0, Y0); wainscot(X1, Y1, X1, 28.72); wainscot(X1, 27.28, X1, Y0, .86); wainscot(X0, Y0, X0, 32.1)
boxes([((.24, Y1 - Y0, .2), (x, 28, H - .1)) for x in (-16.6, -14.2, -11.8, -9.4, -7.0)], WP, lm=.5); boxes([((X1 - X0, .07, .07), ((X0 + X1) / 2, y, H - .035)) for y in (Y0 + .035, Y1 - .035)], WP, lm=.5)
def casing(c, w, h, yaw, z=0, mat_=WP, sill=False):
    with at(c[0], c[1], z, yaw): boxes([((.1, .035, h + .1), (s * (w / 2 + .05), -.0175, h / 2 + (.05 if not sill else 0))) for s in (-1, 1)] + [((w + .24, .045, .11), (0, -.022, h + .055))] + ([((w + .3, .2, .04), (0, -.06, -.02))] if sill else []), mat_)
casing((X1, 28), 1.2, 2.2, -90); casing((X1, 24.6), 3, 1.6, -90, .9, sill=True); casing((X0, 32.7), 1.0, 2.1, 90)
# window: frame, glass, curtains, plants on the sill
boxes([((.06, 3, .07), (X1 + .16, 24.6, z)) for z in (.94, 2.46)] + [((.06, .07, 1.6), (X1 + .16, y, 1.7)) for y in (23.13, 24.6, 26.07)] + [((.05, 3, .04), (X1 + .16, 24.6, 2.05))], WP); bx((.008, 2.96, 1.5), (X1 + .16, 24.6, 1.7), 'glass_dirty~opacity=.10')
for y, w in ((23.35, .8), (25.85, .8)): curtain(w, 1.75, (X1 - .06, y, .84), -90, 'fabric@8A3A28', .035, 7)
tube([(X1 - .06, 22.85, 2.6), (X1 - .06, 26.35, 2.6)], .012, 'brass'); [ln(sphere_) for sphere_ in (kit.sphere('k', .024, (X1 - .06, y, 2.6), 'brass', 12) for y in (22.84, 26.36))]
leaf_plant((X1 + .02, 24.25, .92), 16, .26, .05, .12, seed=2); leaf_plant((X1 + .02, 25.0, .92), 11, .2, .035, .1, '5A7A34', seed=3)
lamp((X1 + .5, 24.6, 1.8), 70, (.80, .90, 1), 2.6, kind='AREA', size_y=1.4, rot=(0, 90, 0), rt=False); lamp((X1 + .6, 28, 1.3), 40, (.86, .92, 1), 1.1, kind='AREA', size_y=2, rot=(0, 90, 0), rt=False)
# door leaf, standing open against the wall
with at(X1 - .03, 28.66, 0, 94):
    bx((1.14, .045, .82), (-.57 + 1.14, 0, .43), WP, b=.004); boxes([((.12, .045, 1.32), (x, 0, 1.5)) for x in (.06, 1.08)] + [((1.14, .045, .12), (.57, 0, 2.11)), ((1.14, .045, .1), (.57, 0, .87)), ((.9, .055, .56), (.57, 0, .42), 0, .014)], WP); bx((.9, .008, 1.14), (.57, 0, 1.48), 'glass_frosted~opacity=.45'); [tube([(1.08, s * .03, .98), (1.08, s * .07, 1.0), (1.08, s * .07, 1.24), (1.08, s * .03, 1.26)], .011, 'brass') for s in (-1, 1)]; bx((1.0, .05, .16), (.57, 0, .1), 'brass', b=.002); col((1.14, .06, 2.15), (.57, 0, 1.08))
bx((1.0, .62, .018), (X1 - .75, 28, .009), 'rubber', 90)
# ---- the bar
BX = -14.55; by0, by1 = 24.3, 30.55; BL = by1 - by0; bm = (by0 + by1) / 2
bx((.72, BL, .05), (BX, bm, 1.075), 'marble_red', b=.012, world=True); bx((.62, BL - .06, .05), (BX, bm, 1.03), WP); bx((.5, BL - .1, 1.0), (BX - .02, bm, .5), WP); n = 9; w = (BL - .1) / n
with at(BX + .23, by0 + .05, 0, 90):
    boxes([((.09, .03, .94), (i * w, -.014, .5)) for i in range(n + 1)] + [((w - .2, .03, .56), ((i + .5) * w, -.012, .54), 0, .014) for i in range(n)] + [((BL - .1, .035, .14), (BL / 2 - .05, -.016, .07)), ((BL - .1, .03, .06), (BL / 2 - .05, -.02, .98))], WP)
tube([(BX + .42, by0 + .1, .2), (BX + .42, by1 - .1, .2)], .022, 'brass', 12); [tube([(BX + .24, y, .2), (BX + .42, y, .2)], .014, 'brass') for y in np.linspace(by0 + .3, by1 - .3, 6)]
col((.72, BL, 1.1), (BX, bm, .55)); bx((.4, .06, 1.0), (BX - 1.2, by1 - .02, .52), WP) if 0 else None
# flap at the north end
bx((.7, .75, .04), (BX, by1 + .39, 1.075), WP, b=.008); col((.72, .8, 1.1), (BX, by1 + .4, .55)); bx((.045, .75, .9), (BX + .2, by1 + .39, .55), WP)
col((3.1, .1, 1.2), (BX - 1.8, by0 - .2, .6)); boxes([((2.6, .04, 1.02), (BX - 1.65, by0 - .12, .51)), ((2.6, .3, .04), (BX - 1.65, by0 - .05, 1.04))], WP)
# back bar: cupboards, mirror, shelves of bottles
bb = -17.68; boxes([((.62, BL + .1, .05), (bb, bm, .93))], 'marble_red', world=True); bx((.56, BL, .9), (bb, bm, .45), WPD); m = 10; w2 = BL / m; col((.7, BL, 2.6), (bb - .02, bm, 1.3))
boxes([((.022, w2 - .02, .52), (bb + .285, by0 + (i + .5) * w2, .34), 0, .006) for i in range(m)] + [((.022, w2 - .02, .2), (bb + .285, by0 + (i + .5) * w2, .75), 0, .006) for i in range(m)], WP); boxes([((.03, .1, .014), (bb + .31, by0 + (i + .5) * w2, .76)) for i in range(m)] + [((.03, .014, .1), (bb + .31, by0 + (i + (.86 if i % 2 == 0 else .14)) * w2, .46)) for i in range(m)], 'brass', lm=1)
bx((.01, BL - .1, 1.35), (X0 + .03, bm, 1.65), 'chrome@D8CDB8~rough=.06,n=.06,macro=.2'); boxes([((.42, .05, 1.5), (X0 + .22, y, 1.70)) for y in np.linspace(by0 + .02, by1 - .02, 5)] + [((.5, BL + .12, .06), (X0 + .25, bm, 2.46)), ((.56, BL + .2, .05), (X0 + .28, bm, 2.51))], WP)
for z, d in ((1.24, .32), (1.58, .28), (1.92, .24)): bx((d, BL, .024), (X0 + d / 2 + .02, bm, z), 'glass~opacity=.2' if 0 else WP)
random.seed(1)
for z, d in ((.955, .4), (1.254, .30), (1.594, .26), (1.934, .22)):
    y = by0 + .12
    while y < by1 - .1:
        if min(abs(y - q) for q in np.linspace(by0 + .02, by1 - .02, 5)) > .07:
            if z < 1 and R.random() < .45: pass
            elif R.random() < .72:
                with at(X0 + .02 + d * .62, y, z, 90 + R.uniform(-20, 20)): bottle((0, 0, 0), R.randrange(4), A, f'lb{R.randrange(6)}')
            else:
                for q in range(3): tumbler((X0 + .06 + d * (.3 + .3 * (q % 2)), y + q * .045 - .04, z), .028, .085)
        y += R.uniform(.075, .12) if z > 1 else R.uniform(.1, .2)
for y in (25.2, 27, 28.6, 30.4): ln(C(.012, 1.5, (X0 + .40, y - .75, 2.41), 'emissive@FFB060~e=8', (-90, 0, 0), 8)); lamp((X0 + .42, y, 2.38), 9, (1, .66, .34), .3, rt=y in (27,), kind='AREA', size_y=1.4)
# counter clutter
def samovar(x, y, z):
    lat([(0, 0), (.12, 0), (.125, .015), (.1, .04), (.06, .07), (.055, .10), (.09, .13), (.145, .20), (.165, .29), (.165, .37), (.14, .44), (.10, .47), (.105, .485), (.12, .49), (.115, .505), (.07, .53), (.05, .55), (.055, .60), (.075, .62), (.075, .632), (.045, .64), (.04, .66), (0, .66)], (x, y, z), 'brass~rough=.16', 40)
    for s in (-1, 1): tube([(x, y + s * .155, z + .40), (x, y + s * .225, z + .43), (x, y + s * .235, z + .33), (x, y + s * .16, z + .28)], .009, 'brass', 8, .03); C(.013, .07, (x, y + s * .232, z + .345), 'wood_oak@6A3A20', seg=10)
    tube([(x + .10, y, z + .17), (x + .19, y, z + .17), (x + .20, y, z + .12)], .013, 'brass', 10, .02); ln(C(.006, .05, (x + .17, y, z + .175), 'brass')); ln(bx((.012, .06, .012), (x + .17, y, z + .23), 'brass', b=.004)); lat([(0, 0), (.055, 0), (.08, .04), (.075, .09), (.045, .12), (.02, .125), (.012, .145), (0, .15)], (x, y, z + .665), 'plastic@E8E0D0~rough=.12', 24); tube([(x + .07, y, z + .72), (x + .12, y, z + .74), (x + .14, y, z + .78)], .011, 'plastic@E8E0D0~rough=.12', 8)
ZT = 1.10; samovar(BX - .02, 29.87, ZT); lat([(0, .004), (.17, .004), (.2, .02), (.205, .026), (.198, .024), (.17, .01), (0, .01)], (BX, 29.87, ZT - .002), 'metal_brushed', 32); pt('samovar', (BX + .1, 29.87, ZT + .3))
for i, (y, x) in enumerate(((29.5, .12), (29.42, .0), (29.52, -.12))): tea((BX + x, y, ZT))
for y, x in ((26.1, .18), (28.2, .2)): tea((BX + x, y, ZT))
tumbler((BX + .2, 27.1, ZT), .03, .06, 'B86A20'); tumbler((BX + .15, 25.0, ZT), .03, .06); cup((BX + .2, 28.9, ZT))
with at(BX + .1, 27.4, ZT, 100): bottle((0, 0, 0), 2, A, 'lb0')
plate((BX + .16, 26.45, ZT), .09); [ln(C(.016, .008, (BX + .16 + dx, 26.45 + dy, ZT + .012 + dz), 'plastic@5A7A38~rough=.4', (R.uniform(-15, 15), 0, 0), 10)) for dx, dy, dz in ((0, 0, .003), (.03, .02, 0), (-.03, .02, 0), (.01, -.035, 0), (-.02, -.02, .004))]
lat([(0, 0), (.06, 0), (.065, .01), (.06, .02), (.03, .025), (0, .025)], (BX + .1, 25.55, ZT), 'glass~opacity=.4', 18)
with at(BX - .05, 24.75, ZT, 90): bx((.34, .28, .20), (0, 0, .10), 'metal_painted@6A2A22', b=.02); bx((.34, .16, .10), (0, .05, .25), 'metal_painted@6A2A22', (-20, 0, 0), b=.02); boxes([((.018, .018, .02), (-.12 + .035 * i, -.09 - .02 * j, .215 - .0 * j)) for i in range(8) for j in range(2)], 'plastic@E8DEC4', lm=1); ln(bx((.2, .004, .05), (0, -.03, .27), 'glass~opacity=.3', (-20, 0, 0)))
A.quad('note', .11, .085, (BX + .33, 24.75, 1.0), 90); pt('note', (BX + .33, 24.75, 1.0))
# beer taps
boxes([((.1, .5, .05), (BX - .05, 28.75 + 0, ZT + .40))], 'brass'); [C(.022, .4, (BX - .05, y, ZT), 'brass') for y in (28.6, 28.9)]; [(tube([(BX - .02, y, ZT + .40), (BX + .09, y, ZT + .40), (BX + .10, y, ZT + .30)], .010, 'chrome'), ln(C(.012, .11, (BX + .03, y, ZT + .43), 'plastic_black', (0, 12, 0)))) for y in (28.57, 28.75, 28.93)]
bx((.24, .5, .012), (BX + .08, 28.75, ZT + .006), 'metal_brushed'); pt('tap', (BX + .05, 28.75, ZT + .35))
bx((.3, .18, .03), (BX - .2, 26.0, ZT + .015), 'fabric@C8C0A8', 20, b=.012)
for y in (25.0, 26.05, 27.05, 28.1, 29.3):
    with at(-13.72 + R.uniform(-.05, .05), y, 0, R.uniform(0, 90)): stool(.78, LEA)
for y in (25.1, 26.8, 28.5, 30.2): pendant((BX + .05, y, 1.86), H - 1.86, 20, .17)
A.framed('menu', 1.3, .9, (X0 + .56, bm, 2.72), 90) if 0 else None
bx((.05, 1.62, 1.12), (-13.3 + 100, 0, 0), WP) if 0 else None
A.framed('menu', 1.36, .94, (-15.9, Y0, 1.78), 180, t=.05, glass=False); ln(bx((.05, .02, .02), (-15.5, Y0 + .05, 1.28), 'plaster', 15)); pt('menu', (-15.9, Y0 + .02, 1.75))
A.quad('sign50', 2.6, .444, (-16.455, bm, 2.50), 90); bx((.02, 2.66, .47), (-16.47, bm, 2.50), WP); [ln(tube([(-16.47, bm + a_, 2.73), (-16.47, bm + a_, 2.86)], .004, 'brass', 6)) for a_ in (-1.1, 1.1)]
# ---- booths on the north wall
def bench(x, facing): # facing +1: sits looking +x
    with at(x, 33.12, 0, 90 * facing):
        # local: seat faces -Y
        L = 1.62; bx((L, .5, .3), (0, -.29, .2), WP); bx((L - .02, .52, .13), (0, -.31, .405), LEA, b=.045); [bx((L / 3 - .012, .11, .56), ((i - 1) * L / 3, -.07, .76), LEA, (-8, 0, 0), b=.045) for i in range(3)]; ln(boxes([((.016, .012, .016), ((i - 1) * L / 3 + dx, -.13 + (z - .76) * .14, z), 0, .006) for i in range(3) for dx in (-.14, .14) for z in (.63, .86)], 'leather@4A1814')); col((L, .56, .47), (0, -.28, .235))
def booth_back(x):
    bx((.07, 1.72, 1.34), (x, 33.13, .67), WP); bx((.11, 1.76, .05), (x, 33.12, 1.36), WP); boxes([((.05, .05, .42), (x, y, 1.58)) for y in (32.31, 33.1, 33.93)] + [((.07, 1.70, .05), (x, 33.12, 1.80))], WP); bx((.012, 1.56, .38), (x, 33.12, 1.58), 'glass_frosted@8A6A3C~opacity=.34'); bx((.12, .09, 1.40), (x, 32.27, .70), WP); lat([(0, 0), (.03, 0), (.045, .03), (.03, .07), (.012, .085), (0, .09)], (x, 32.27, 1.40), 'brass', 16); col((.1, 1.76, 1.85), (x, 33.12, .92))
xs = (-13.55, -11.45, -9.35)
for x in xs: booth_back(x)
booth_back(-7.0)
for i, x in enumerate(xs): bench(x + .04, 1); bench((*xs, -7.0)[i + 1] - .04, -1)
TB = [-12.5, -10.4, -8.18]
for i, x in enumerate(TB):
    bx((.68, 1.3, .035), (x, 33.25, .74), WP, b=.01); bx((.70, 1.32, .02), (x, 33.25, .745), 'brass', b=.008); lat([(0, 0), (.24, 0), (.245, .012), (.22, .03), (.05, .06), (.04, .1), (.04, .68), (.12, .72), (0, .72)], (x, 33.1, 0), 'metal_dark', 28); col((.68, 1.3, .1), (x, 33.25, .72)); pendant((x, 33.15, 1.62), H - 1.62, 17, .19)
    tumbler((x + .1, 32.85, .758), .03, .06, 'C07A28' if i else None); plate((x - .15, 33.3, .757), .09)
with at(TB[0] + .12, 33.45, .758, 40): bottle((0, 0, 0), 1, A, 'lb4')
A.quad('news', .3, .42, (TB[1] - .1, 32.95, .7605), (-90, 0, 65)); pt('news', (TB[1] - .1, 32.95, .77)); cup((TB[1] + .2, 33.1, .758)); lat([(0, .002), (.045, .002), (.06, .02), (.055, .02), (.042, .008), (0, .008)], (TB[1] + .1, 33.55, .758), 'glass~opacity=.5', 16)
# Whitlock's corner: hat, briefcase, untouched glass
xw = TB[2]; hat = (xw + .02, 33.5, .758); lat([(0, .0), (.10, .0), (.155, .012), (.175, .024), (.17, .027), (.10, .012), (.096, .02), (.092, .085), (.075, .115), (.045, .105), (0, .10)], hat, 'fabric@5A5348', 32); lat([(.0965, .014), (.0975, .02), (.095, .045), (.094, .046)], hat, 'fabric@1E1A18', 32)
with at(-9.05, 32.62, .47, 82): bx((.44, .11, .31), (0, 0, .16), 'leather@4A2A18', b=.02); boxes([((.45, .012, .32), (0, 0, .16))], 'brass', lm=1); ln(boxes([((.05, .02, .035), (s * .13, -.058, .24)) for s in (-1, 1)], 'brass')); tube([(-.07, 0, .315), (-.06, 0, .35), (.06, 0, .35), (.07, 0, .315)], .009, 'leather@3A2014', 8, .02)
pt('briefcase', (-9.05, 32.62, .62)); tea((xw - .12, 32.95, .758)); ln(bx((.14, .09, .012), (xw + .1, 33.1, .765), 'leather@1E2A40', 12)); pt('lamp', (xw, 33.15, 1.68))
for i in range(3): A.framed(f'ph{i}', .36, .25, (TB[0] - .45 + i * .45, Y1, 1.62 + .03 * (i % 2)), 0)
A.framed('land', .62, .40, (TB[1] + .02, Y1, 1.68), 0); A.framed('ph3', .34, .24, (TB[2] - .3, Y1, 1.70), 0); A.framed('ph4', .30, .21, (TB[2] + .22, Y1, 1.58), 0); A.framed('ph5', .30, .21, (TB[2] + .25, Y1, 1.88), 0); pt('photo', (TB[1], Y1 - .03, 1.65))
# ---- window corner: chess in mid-game
def pawn(p, m, k=0):
    H_ = {0: .045, 1: .055, 2: .062, 3: .072, 4: .08}[k]; top = {0: [(.007, .032), (.0095, .038), (.006, .045), (0, .046)], 1: [(.011, .04), (.012, .055), (.007, .055), (.007, .05), (0, .05)], 2: [(.008, .042), (.010, .052), (.003, .062), (0, .063)], 3: [(.008, .055), (.012, .068), (.006, .072), (0, .073)], 4: [(.009, .058), (.012, .07), (.003, .072), (.003, .082), (0, .083)]}[k]; ln(lat([(0, 0), (.014, 0), (.0145, .004), (.010, .008), (.006, .015), *top], p, m, 12))
def round_table(x, y, r=.42):
    lat([(0, .715), (r - .02, .715), (r, .725), (r, .742), (r - .01, .75), (0, .75)], (x, y, 0), WP, 72); lat([(0, 0), (.24, 0), (.245, .012), (.22, .03), (.05, .06), (.04, .1), (.035, .4), (.05, .68), (.14, .715), (0, .715)], (x, y, 0), 'metal_dark', 28); col((r * 1.75, r * 1.75, .75), (x, y, .375))
round_table(-7.75, 24.6); bz = .75
bx((.40, .40, .022), (-7.75, 24.6, bz + .011), WP, 8, b=.004)
with at(-7.75, 24.6, bz + .0222, 8):
    s = .043; boxes([((s, s, .0012), ((i - 3.5) * s, (j - 3.5) * s, .0006), 0, .0001) for i in range(8) for j in range(8) if (i + j) % 2], 'wood_oak@E8D0A0', lm=2); boxes([((s, s, .0012), ((i - 3.5) * s, (j - 3.5) * s, .0006), 0, .0001) for i in range(8) for j in range(8) if not (i + j) % 2], 'wood_panel@5A3A2C', lm=2)
    P = lambda i, j: ((i - 3.5) * s, (j - 3.5) * s, .0012); WM, BM = 'wood_oak@F0D8A8~rough=.3', 'wood_panel@3A2620~rough=.25'
    for i, j, k in ((0, 1, 0), (1, 1, 0), (2, 3, 0), (5, 1, 0), (6, 2, 0), (7, 1, 0), (4, 3, 0), (6, 0, 4), (3, 1, 3), (0, 0, 1), (5, 0, 1), (6, 1, 2), (2, 2, 2)): pawn(P(i, j), WM, k)
    for i, j, k in ((0, 6, 0), (1, 5, 0), (3, 4, 0), (5, 6, 0), (6, 5, 0), (7, 6, 0), (6, 7, 4), (3, 6, 3), (3, 7, 1), (5, 7, 1), (6, 6, 2), (4, 4, 2)): pawn(P(i, j), BM, k)
    for q in range(4): pawn((.22, -.09 + q * .032, -.0222), BM, q % 3); 
    for q in range(3): pawn((-.225, .02 + q * .035, -.0222), WM, q % 3)
pt('chess', (-7.75, 24.6, .8)); tea((-7.52, 24.32, .75))
with at(-7.85, 23.75, 0, 186): chair(LEA, WP)
with at(-7.65, 25.42, 0, 12): chair(LEA, WP)
pendant((-7.75, 24.6, 1.66), H - 1.66, 20, .21)
# ---- the middle of the room: billiards by the door, three tables that are being used, posts to lean on
def billiards(x, y, L=2.3, W=1.25, h=.80):
    cl = 'fabric@1E5A36'; fr = 'wood_panel@A86A50'; bx((L - .04, W - .04, .05), (x, y, h - .045), 'metal_dark'); bx((L - .16, W - .16, .02), (x, y, h - .008), cl, b=.002, world=True); iw = .052
    for s_ in (-1, 1): # rails in two halves with the middle pocket between
        for t_ in (-1, 1): bx((L / 2 - .17, .13, .09), (x + t_ * (L / 4 - .015), y + s_ * (W / 2 - .02), h + .012), fr, b=.02); bx((L / 2 - .21, iw, .045), (x + t_ * (L / 4 - .015), y + s_ * (W / 2 - .105), h + .024), cl, b=.014)
        bx((.13, W - .24, .09), (x + s_ * (L / 2 - .02), y, h + .012), fr, b=.02); bx((iw, W - .30, .045), (x + s_ * (L / 2 - .105), y, h + .024), cl, b=.014)
    for a_ in (-1, 0, 1):
        for b_ in (-1, 1): px, py = x + a_ * (L / 2 - .065), y + b_ * (W / 2 - (.065 if a_ else .035)); lat([(.052, -.004), (.066, 0), (.068, .012), (.058, .02), (.052, .012)], (px, py, h + .040), 'brass', 22); C(.052, .012, (px, py, h - .002), 'plastic@050403~rough=.95'); lat([(.030, -.16), (.050, -.10), (.054, 0), (.050, 0), (.046, -.10), (.026, -.155)], (px, py, h + .03), 'leather@4A2A18', 16)
    boxes([((L - .12, .03, .15), (x, y + s_ * (W / 2 - .06), h - .13)) for s_ in (-1, 1)] + [((.03, W - .12, .15), (x + s_ * (L / 2 - .06), y, h - .13)) for s_ in (-1, 1)], fr)
    for a_ in (-1, 1):
        for b_ in (-1, 1): lat([(0, 0), (.045, 0), (.05, .02), (.035, .05), (.04, .10), (.062, .22), (.05, .38), (.036, .44), (.058, .48), (.062, .50), (.062, .62), (0, .62)], (x + a_ * (L / 2 - .20), y + b_ * (W / 2 - .18), 0), fr, 20)
    boxes([((.012, .012, .002), (x + q * L / 8, y + s_ * (W / 2 + .012), h + .0575), 45, .0005) for q in (-3, -2, -1, 1, 2, 3) for s_ in (-1, 1)], 'plastic@F0E8D4~rough=.2', lm=1, plain=True); col((L + .06, W + .06, h + .05), (x, y, (h + .05) / 2))
    z = h + .0025; balls = [(.62, .10), (.70, .145), (.70, .055), (.78, .19), (.785, .10), (.18, -.30), (-.22, .22), (-.55, -.12), (.36, .38), (-.86, .34)]; [ln(kit.sphere('ba', .030, (x + a_, y + b_, z + .030), 'plastic@F2E8D0~rough=.08' if k_ else 'plastic@8A2A1C~rough=.08', 18), 2) for k_, (a_, b_) in enumerate(balls)]
    cue((x - .95, y - .50, h + .095), (x + .42, y - .12, h + .040)); ln(bx((.022, .022, .022), (x - .72, y + W / 2 - .02, h + .068), 'plastic@3A6AA8~rough=.95', 12)); dec('blob', (x + .7, y + .1, z), .42, .34, 0, .35); [dec('blob', (x + a_, y + b_, z), .10, .10, 0, .75) for a_, b_ in balls]
def cue(a_, b_):
    a_, b_ = Vector(a_), Vector(b_); m_ = a_.lerp(b_, .42); q_ = a_.lerp(b_, .985); ln(tube([tuple(a_), tuple(m_)], .0125, 'wood_panel@6A3A28', 10), 1); ln(tube([tuple(m_), tuple(q_)], .0085, 'wood_oak@E0B880~rough=.25', 10), 1); ln(tube([tuple(q_), tuple(b_)], .0062, 'plastic@3A6AA8~rough=.9', 8))
BLX, BLY = -10.15, 25.75; billiards(BLX, BLY)
bx((1.7, .035, .035), (BLX, BLY, 2.12), 'brass', b=.01); [tube([(BLX + a_, BLY, 2.12), (BLX + a_ * 1.1, BLY, H)], .006, 'brass', 6) for a_ in (-.7, .7)]
for a_ in (-.62, 0, .62):
    lat([(.17, 0), (.165, .02), (.07, .15), (.035, .17), (.03, .24), (0, .24)], (BLX + a_, BLY, 1.86), 'metal_painted@1F5038~rough=.18,wear=.15', 28); lat([(.066, .148), (.161, .018), (.166, .001)], (BLX + a_, BLY, 1.86), 'emissive@FFDCA8~e=1.8', 28); bulb((BLX + a_, BLY, 1.93), 30, .03, 'FFE0B0'); lamp((BLX + a_, BLY, 1.88), 17, (1, .84, .62), .05, rt=2.6 if a_ == 0 else 0)
def post(x, y, seed):
    WP = 'wood_panel@8A6450'; bx((.17, .17, H - .2), (x, y, (H - .2) / 2), WP, b=.014); boxes([((.21, .21, .16), (x, y, .08), 0, .01), ((.23, .23, .07), (x, y, H - .235), 0, .012), ((.21, .21, .03), (x, y, 1.045), 0, .008)], WP); lat([(.09, 0), (.33, 0), (.335, .012), (.33, .026), (.09, .026)], (x, y, 1.06), WP, 40); lat([(.331, .004), (.338, .004), (.338, .022), (.331, .022)], (x, y, 1.06), 'brass', 40); col((.2, .2, 2.4), (x, y, 1.2)); col((.5, .5, .06), (x, y, 1.07))
    [ln(tube([(x + s_ * .085, y, 1.78), (x + s_ * .135, y, 1.765), (x + s_ * .145, y, 1.80)], .006, 'brass', 8, .02)) for s_ in (-1, 1)]; dec('hand', (x, y - .0865, 1.35), .16, .6, 0, .8, 0); dec('hand', (x, y + .0865, 1.35), .16, .6, 0, .8, 180); dec('hand', (x + .0865, y, 1.35), .16, .6, 0, .8, 90); dec('hand', (x - .0865, y, 1.35), .16, .6, 0, .8, -90)
PZ = 1.086; post(-11.8, 27.02, 1); post(-11.8, 23.95, 2)
beer((-11.62, 26.84, PZ), .75); beer((-11.98, 27.22, PZ), .2); ashtray((-11.58, 27.12, PZ)); hook_coat((-11.93, 27.02, 1.78), -90, '4A3A2A', .82, .36, 5); tumbler((-11.6, 24.05, PZ), .03, .06, 'B86A20'); napkin((-11.7, 23.72, PZ), 20); [dec('ring', p, .075, .075, 0, .8) for p in ((-11.66, 26.80, PZ), (-11.95, 27.25, PZ), (-11.58, 24.08, PZ), (-11.9, 23.70, PZ))]
A.framed('ph2', .13, .09, (-11.8, 26.935, 1.62), 0, t=.01); A.framed('ph6', .13, .09, (-11.8, 24.035, 1.58), 180, t=.01)
def seat(c, ang, r=.66, tw=0):
    x, y = c[0] + r * math.cos(math.radians(ang)), c[1] + r * math.sin(math.radians(ang))
    with at(x, y, 0, ang - 90 + tw): chair(LEA, WP)
    return x, y
T1, T2, T3 = (-10.75, 29.15), (-9.25, 30.75), (-12.05, 30.75); [round_table(*t_) for t_ in (T1, T2, T3)]; [pendant((*t_, 1.72), H - 1.72, w_, .21) for t_, w_ in ((T1, 20), (T2, 17), (T3, 18))]
seat(T1, 20, .72, 10); p1 = seat(T1, 95, .62); seat(T1, 200, .85, -25); seat(T2, -35, .8, 18); p2 = seat(T2, 85, .62); seat(T2, 190, .64); p3 = seat(T3, 60, .62); seat(T3, 170, .66, -6); p4 = seat(T3, -80, .62)
tz = .7505
def candle(x, y): lat([(0, .0), (.05, 0), (.055, .06), (.052, .06), (.047, .008), (0, .008)], (x, y, tz), 'glass@C84A28~opacity=.6', 14); ln(C(.016, .03, (x, y, tz + .01), 'emissive@FFB860~e=6', seg=10))
P_ = lambda t_, a_, b_: (t_[0] + a_, t_[1] + b_, tz)
# T1: supper for one, a letter half read
candle(T1[0] - .06, T1[1] - .1); plate(P_(T1, .02, .17), .12); ln(boxes([((.05, .03, .022), (T1[0] + a_, T1[1] + .17 + b_, tz + .02), c_, .009) for a_, b_, c_ in ((-.03, 0, 20), (.02, .03, -30), (.035, -.02, 70), (-.01, -.045, 5), (-.02, .05, 100))], 'fabric@D8B880')); ln(tube([P_(T1, .16, .10), P_(T1, .17, .26)], .003, 'chrome', 6)); beer(P_(T1, .24, .06), .55); tumbler(P_(T1, -.24, -.05), .03, .06, 'B86A20'); napkin(P_(T1, -.17, .20), 30); lat([(0, 0), (.02, 0), (.022, .05), (.012, .06), (0, .062)], P_(T1, -.12, .02), 'glass~opacity=.4', 12); A.quad('news', .15, .21, (T1[0] - .27, T1[1] - .2, tz + .0015), (-90, 0, 24), lm=1.5); [dec('ring', P_(T1, *q_), .08, .08, 0, .75) for q_ in ((.27, .03), (-.22, -.09), (.1, -.24), (.3, -.12))]; dec('crumbs', P_(T1, .04, .06), .26, .2, 0, .9); dec('spill', P_(T1, .16, -.2), .22, .2, 0, .45)
# T2: somebody left in a hurry: glass over, keys, coat on the chair
candle(T2[0] + .05, T2[1] + .06); beer(P_(T2, -.18, .16), .8); beer(P_(T2, .22, -.16), .1); ln(boxes([((.03, .012, .003), P_(T2, .10, -.27), 30, .001), ((.034, .010, .003), P_(T2, .11, -.25), 75, .001)], 'brass')); ln(lat([(.009, -.001), (.011, 0), (.009, .001), (.008, 0), (.009, -.001)], P_(T2, .085, -.255), 'chrome', 14)); plate(P_(T2, -.05, -.17), .08); ln(boxes([((.028, .006, .005), (T2[0] - .05 + .012 * q_, T2[1] - .17 + .01 * (q_ % 3), tz + .013), 37 * q_, .002) for q_ in range(7)], 'wood_oak@C89A60')); [dec('ring', P_(T2, *q_), .08, .08, 0, .8) for q_ in ((.24, -.12), (-.16, .2), (-.28, -.03))]; dec('spill', P_(T2, .26, .08), .3, .24, 40, .5)
# T3: cards, four hands dealt, two players
for a_ in (-80, 60, 170):
    for q_ in range(4): c_, s_ = math.cos(math.radians(a_)), math.sin(math.radians(a_)); A.quad('cback' if a_ != 170 else f'cd{q_}', .058, .082, (T3[0] + .27 * c_ - s_ * (.025 * q_ - .04), T3[1] + .27 * s_ + c_ * (.025 * q_ - .04), tz + .001 + .0007 * q_), (-90, 0, a_ + 90 + 7 * q_ - 10), lm=2)
[A.quad(f'cd{q_}', .058, .082, (T3[0] + x_, T3[1] + y_, tz + .001 + .0006 * q_), (-90, 0, w_), lm=2) for q_, (x_, y_, w_) in enumerate(((.02, .01, 14), (-.01, .035, -30), (.05, -.01, 65), (-.045, -.02, 100)))]; bx((.058, .082, .012), P_(T3, .13, .02), 'paper@7A2420', 20, b=.001); shotglass(P_(T3, .2, -.17)); shotglass(P_(T3, .02, .24)); shotglass(P_(T3, -.2, -.12), 0); beer(P_(T3, -.28, .16), .35)
with at(T3[0] - .12, T3[1] + .16, tz, 30): bottle((0, 0, 0), 0, A, 'lb0', 'BFD6CC')
ln(boxes([((.014, .014, .002), (T3[0] + .16 + .02 * math.cos(q_ * 2.1) * (q_ % 3), T3[1] + .10 + .018 * math.sin(q_ * 1.7), tz + .001 + .0021 * (q_ % 3)), 20 * q_, .0008) for q_ in range(9)], 'copper')); [dec('ring', P_(T3, *q_), .07, .07, 0, .8) for q_ in ((-.25, .19), (.22, -.14), (.26, .16))]
hook_coat((T2[0] - .92, T2[1] - .06, .90), 100, '37404C', .55, .42, 7)
pt('ex2', (*p2, 0), 85 + 90); pt('ex6', (*p1, 0), 95 + 90); pt('ex7', (*p3, 0), 60 + 90); pt('ex8', (*p4, 0), -80 + 90); pt('ex9', (-11.62, 25.55, 0), -80); pt('ex10', (-11.45, 26.42, 0), -60)
# ---- staff side: sink, glass shelves, kegs; corners with a use
sx_ = BX - .40; boxes([((.26, 3.2, .025), (sx_, 26.4, z)) for z in (.14, .48, .82)] + [((.26, .03, .9), (sx_, y, .45)) for y in (24.8, 26.4, 28.0)], WPD); [tumbler((sx_ - .06 + .075 * (q_ % 2), 24.9 + .075 * q_, z), .029, .085) for q_ in range(18) for z in (.4925,) if q_ != 6]; [bottle((sx_ - .03, 26.6 + .11 * q_, .153), q_ % 3, A, f'lb{q_ % 6}') for q_ in range(11)]; [plate((sx_, 26.6 + .02 * (q_ % 2), .494 + .012 * q_), .10) for q_ in range(9)]; [cup((sx_ - .02, 26.95 + .1 * q_, .494)) for q_ in range(8)]
bx((.46, .62, .02), (BX - .38, 29.0, .93), 'metal_brushed'); lat([(0, -.16), (.15, -.16), (.17, -.14), (.18, 0), (.19, .004), (.175, .0), (.16, -.135), (0, -.15)], (BX - .40, 29.0, .945), 'metal_brushed', 28); tube([(BX - .22, 29.0, .94), (BX - .22, 29.0, 1.20), (BX - .36, 29.0, 1.20), (BX - .36, 29.0, 1.12)], .011, 'chrome', 10, .04); bx((.42, .58, .7), (BX - .36, 29.0, .57), WPD); sheet(lambda u, v: (BX - .585 - .012 * math.sin(u * 9) - .02 * (1 - v), 29.02 + (u - .5) * .3, .45 + v * .5), 14, 8, 'fabric@D8D2C0'); bx((.7, 5.2, .012), (-16.2, 27.4, .006), 'rubber', b=.003)
def keg(x, y, z, k=0): lat([(0, .02), (.17, .02), (.18, 0), (.195, .01), (.195, .05), (.185, .07), (.19, .12), (.20, .14), (.19, .16), (.19, .36), (.20, .38), (.19, .40), (.185, .45), (.195, .47), (.195, .52), (.18, .53), (.17, .50), (0, .49)], (x, y, z), 'metal_painted@A8A59A~wear=.7,rough=.35', 32, k); q = A.r['keep']; sheet(lambda a, b: (x + .1915 * math.sin((a - .5) * 1.3 + k), y - .1915 * math.cos((a - .5) * 1.3 + k), z + .20 + b * .13), 8, 1, A.mat(), both=False, uv=lambda a, b: (q[0] + a * (q[2] - q[0]), q[1] + b * (q[3] - q[1]))); C(.03, .02, (x, y, z + .49), 'brass')
keg(-17.15, 33.70, 0, .3); keg(-16.72, 33.72, 0, .1); keg(-16.93, 33.71, .53, -.2); keg(-16.28, 33.74, 0, -.3); col((1.3, .5, 1.05), (-16.72, 33.75, .52)); tube([(-16.28, 33.74, .52), (-16.1, 33.85, .8), (-15.7, 33.93, .5), (-15.5, 33.93, .1), (-15.0, 33.93, .06)], .008, 'plastic@B8B0A0~rough=.3', 8, .1)
A.quad('cal', .30, .41, (-15.6, Y1 - .03, 1.62), 0); dec('hand', (-15.6, Y1 - .048, 1.35), .5, .3, 0, .4, 0)
for q_, (x, y) in enumerate(((-16.75, 23.72), (-16.2, 23.66))):
    with at(x, y, 0, 6 * q_ - 3): crate((0, 0, 0), 0, (.46, .34, .26)); [bottle((-.15 + .1 * a_, -.09 + .09 * b_, .02), (a_ + b_) % 3, None, None) for a_ in range(4) for b_ in range(3) if (a_ * 3 + b_ + q_) % 5]
leaf_plant((-17.5, 23.55, 0), 30, 1.0, .17, .42, '2F5A2C', '7A6A50', seed=12, up=1.25); col((.5, .5, .5), (-17.5, 23.55, .25))
with at(-17.1, Y0, 1.50, 180): # wall telephone
    bx((.26, .02, .5), (0, -.01, .02), WPD, b=.006); bx((.19, .10, .26), (0, -.07, .03), 'plastic@1C1A18~rough=.2', b=.03); lat([(.03, 0), (.058, .004), (.056, .010), (.03, .010)], (0, -.122, .01), 'chrome', 28, (90, 0, 0)); ln(boxes([((.012, .003, .012), (.043 * math.cos(q), -.133, .01 + .043 * math.sin(q)), 0, .005) for q in np.arange(10) * .55], 'plastic@E8E0CC')); tube([(-.10, -.12, .145), (-.09, -.13, .165), (.09, -.13, .165), (.10, -.12, .145)], .018, 'plastic@1C1A18~rough=.2', 12, .02); tube([(-.10, -.12, .13), (-.14, -.12, -.1), (-.08, -.11, -.3), (.0, -.09, -.22), (.03, -.07, -.09)], .004, 'plastic@1C1A18', 6, .05)
dec('hand', (-17.1, Y0 + .012, 1.5), .9, .7, 0, .7, 180); [ln(A.quad(k_, .09, .06, (-16.82 + .02 * q_, Y0 + .012, 1.66 - .09 * q_), (0, 6 * (-1) ** q_, 180))) for q_, k_ in enumerate(('pipe', 'keep', 'lb0'))]
# counter: what a long evening leaves
zt = 1.1005; beer((BX + .22, 25.75, zt), .6); beer((BX + .18, 27.55, zt), .25); beer((BX + .24, 29.05, zt), .85); napkin((BX + .1, 26.62, zt), 50); ashtray((BX + .2, 28.45, zt)); shotglass((BX + .24, 26.75, zt)); shotglass((BX + .2, 27.95, zt), 0)
lat([(0, 0), (.06, 0), (.065, .01), (.065, .15), (.05, .17), (.05, .19), (.047, .19), (.047, .168), (.062, .148), (.062, .012), (0, .012)], (BX - .1, 26.95, zt), 'glass~opacity=.14', 22); [ln(C(.014, .10, (BX - .1 + .03 * math.cos(a_), 26.95 + .03 * math.sin(a_), zt + .015), 'plastic@5E7A34~rough=.35', (R.uniform(-9, 9), R.uniform(-9, 9), 0), 10)) for a_ in np.arange(6) * 1.05]; ln(C(.060, .12, (BX - .1, 26.95, zt + .013), 'glass@A8B070~opacity=.35', seg=20))
lat([(0, 0), (.05, 0), (.052, .008), (.052, .12), (.049, .12), (.049, .01), (0, .01)], (BX + .02, 25.18, zt), 'glass~opacity=.14', 20); ln(boxes([((.018, .018, .002), (BX + .02 + .028 * math.cos(q_ * 2.4), 25.18 + .028 * math.sin(q_ * 2.4), zt + .012 + .0021 * q_), (R.uniform(-20, 20), 0, 30 * q_), .0008) for q_ in range(16)], 'copper')); q = A.r['pipe']; sheet(lambda a, b: (BX + .02 + .053 * math.cos((a - .5) * 1.7), 25.18 + .053 * math.sin((a - .5) * 1.7), zt + .03 + b * .055), 8, 1, A.mat(), both=False, uv=lambda a, b: (q[0] + a * (q[2] - q[0]), q[1] + b * (q[3] - q[1])))
with at(BX + .12, 30.35, zt, 70): bx((.22, .30, .022), (0, 0, .011), 'leather@3A2418', b=.004); bx((.20, .28, .012), (0, 0, .024), 'paper', b=.002); ln(tube([(.03, -.1, .034), (.06, .06, .034)], .0035, 'plastic@C8A020', 6))
[dec('ring', (BX + a_, b_, zt), .08, .08, 0, .8) for a_, b_ in ((.27, 25.66), (.14, 27.2), (.2, 28.0), (.27, 29.2), (.1, 26.3), (.25, 26.95))]; dec('spill', (BX + .2, 28.62, zt), .3, .2, 90, .45); dec('hand', (BX + .3, 27.3, zt), 1.5, .16, 90, .5)
# billiard rack and slate, darts light and slate
with at(-11.52, Y0 + .02, 0, 180): boxes([((.42, .05, .04), (0, -.04, z)) for z in (.95, 1.95)] + [((.42, .11, .03), (0, -.06, .62))], WP)
[cue((-11.67 + .1 * q_, Y0 + .10, .64), (-11.67 + .1 * q_, Y0 + .06, 2.08)) for q_ in (0, 1, 3)]; A.framed('slate', .30, .38, (-11.52, Y0, 2.38), 180, t=.018); A.framed('felt', .5, .10, (-10.9, Y0, 1.40), 180, t=.008)
A.framed('slate', .26, .33, (X1, 31.55, 1.70), -90, t=.018); tube([(X1, 30.9, 2.02), (X1 - .18, 30.9, 2.10), (X1 - .24, 30.9, 2.05)], .008, 'brass', 8, .03); lat([(.06, 0), (.05, .05), (.02, .07), (0, .07)], (X1 - .25, 30.9, 2.0), 'metal_painted@1F5038', 20); lat([(.018, .066), (.047, .048), (.057, .002)], (X1 - .25, 30.9, 2.0), 'emissive@FFDCA8~e=2.5', 20); lamp((X1 - .30, 30.9, 1.97), 6, (1, .82, .58), .12)
pt('jar', (BX + .06, 25.18, zt + .08)); pt('phone', (-17.1, Y0 + .12, 1.52)); pt('balls', (BLX + .72, BLY + .1, .86)); pt('slate', (-11.52, Y0 + .04, 2.10)); pt('cards', P_(T3, 0, 0))
# neon anchor over the end of the bar
nx = X0 + .10; NE = 'emissive@38E0C0~e=7'; ny, nz = 31.45, 1.92; ln(tube([(nx, ny, nz - .30), (nx, ny, nz + .22)], .009, NE, 8)); ln(tube([(nx, ny + .055 * math.sin(a), nz + .275 - .055 * math.cos(a)) for a in np.linspace(0, 6.1, 18)], .009, NE, 8, .005)); ln(tube([(nx, ny - .15, nz + .14), (nx, ny + .15, nz + .14)], .009, NE, 8)); ln(tube([(nx, ny + .27 * math.sin(a), nz - .03 - .27 * math.cos(a)) for a in np.linspace(-1.35, 1.35, 16)], .009, NE, 8, .01)); [ln(tube([(nx, ny + s_ * .26, nz - .10), (nx, ny + s_ * .20, nz - .10)], .009, NE, 8)) for s_ in (-1, 1)]
bx((.02, .74, .84), (X0 + .012, ny, nz), 'metal_painted@15201E', b=.004); lamp((X0 + .35, ny, nz), 7, (.22, 1, .82), .25)
# walls and floor: forty years of elbows and boots
for (x0_, y0_, x1_, y1_, yaw) in ((X0, Y0, X1, Y0, 180), (X1, Y1, X0, Y1, 0), (X1, 28.8, X1, 34, -90), (X1, 22, X1, 27.2, -90)):
    n_ = max(2, int(math.hypot(x1_ - x0_, y1_ - y0_) / 1.1)); ox, oy = {180: (0, .028), 0: (0, -.028), -90: (-.028, 0)}[yaw]
    for q_ in range(n_): t_ = (q_ + R.uniform(.2, .8)) / n_; X_, Y_ = x0_ + (x1_ - x0_) * t_ + ox, y0_ + (y1_ - y0_) * t_ + oy; dec('scuff', (X_, Y_, R.uniform(.10, .2)), .8, .22, 0, R.uniform(.4, .9), yaw); dec('hand', (X_, Y_, 1.0), 1.0, .30, 0, R.uniform(.3, .6), yaw) if yaw != -90 else None; dec('hand', (X_ - ox * .9, Y_ - oy * .9, R.uniform(1.35, 1.6)), R.uniform(.8, 1.5), .6, 0, R.uniform(.3, .6), yaw)
dec('edge', (-12.15, Y0 + .002, 2.80), 11.7, .3, 180, .30, 180); dec('edge', (-12.15, Y1 - .002, 2.80), 11.7, .3, 180, .30, 0)
for (x, y, w_, h_, t_, a_) in ((-7.6, 28, 2.4, 1.3, 0, .55), (-9.6, 27.9, 2.6, 1.1, -4, .5), (-12.6, 28, 2.2, 1.2, 0, .5), (-13.1, 26, 3.0, .9, 90, .6), (-13.1, 29, 3.0, .9, 90, .6), (-16.2, 27.6, 5, .9, 90, .5), (-9.6, 31.8, 5, .8, 0, .45), (-9.9, 24.6, 3.6, .8, 0, .45)): dec('wear', (x, y, .001), w_, h_, t_, a_)
for (x, y, t_) in ((-13.5, 25.6, 10), (-13.45, 27.6, 80), (-13.4, 29.5, -20), (-10.3, 28.6, 40), (-12.3, 30.1, 100), (-9.2, 31.5, 0), (-7.4, 27.2, 60), (-9.6, 23.6, 15)): dec('scuff', (x, y, .0012), 1.1, .9, t_, .8)
for (x, y, t_) in ((-7.3, 27.9, 178), (-8.6, 28.2, 186)): dec('prints', (x, y, .0013), 1.5, .5, t_, .5)
for (x, y) in ((BX, 25.1), (BX, 26.8), (BX, 28.5), (BX, 30.2), T1, T2, T3, (-7.75, 24.6)): dec('dust', (x, y, H - .003), .1, .1, 0, 0) if 0 else None
dec('spill', (-13.2, 27.2, .0012), .7, .5, 0, .5); dec('crumbs', (T1[0] + .3, T1[1] + .5, .0012), .5, .4, 0, .8)
# ---- south wall: coin radio, porthole, piano
rx, ry = -12.55, Y0
with at(rx, ry + .27, 0, 180): # front -Y -> into the room after yaw 180
    bx((.78, .46, 1.02), (0, 0, .55), WPD, b=.02); boxes([((.05, .4, .06), (s * .32, 0, .03)) for s in (-1, 1)], WPD); lat([(.0, -.21), (.39, -.21), (.39, .21), (0, .21)], (0, 0, 1.06), WPD, 32, (90, 0, 0), sharp=30); ln(lat([(.345, 0), (.33, .012), (.315, .012), (.30, 0)], (0, -.225, 1.07), 'brass', 40, (90, 0, 0)))
    A.quad('dial', .5, .155, (0, -.2335, 1.13), 0, 'emissive', 'e=.9'); boxes([((.54, .01, .016), (0, -.236, z)) for z in (1.045, 1.215)] + [((.016, .01, .19), (x, -.236, 1.13)) for x in (-.262, .262)], 'brass', lm=1); bx((.62, .015, .52), (0, -.235, .62), 'fabric@B88A50', b=.004); boxes([((.022, .025, .56), ((i - 3) * .09, -.245, .62), 0, .006) for i in range(7)], WPD, lm=1); boxes([((.66, .03, .03), (0, -.242, z)) for z in (.35, .90)], 'brass', lm=1)
    for i in range(5): ln(C(.018, .025, (-.18 + i * .09, -.235, .965), 'plastic@EADFC0', (90, 0, 0), 14))
    boxes([((.09, .02, .12), (.31, -.238, 1.12)), ], 'chrome'); ln(bx((.004, .01, .035), (.31, -.25, 1.14), 'plastic_black')); col((.8, .5, 1.4), (0, 0, .7))
lamp((rx, ry + .75, 1.15), 5, (1, .72, .35), .15); pt('radio', (rx, ry + .5, 1.1))
with at(-14.1, Y0, 1.72, 180): lat([(.20, 0), (.27, 0), (.275, .03), (.25, .055), (.215, .06), (.20, .045)], (0, 0, 0), 'brass', 40, (90, 0, 0)); A.quad('port', .41, .41, (0, -.012, 0), 0, 'emissive', 'e=1.5'); ln(C(.205, .006, (0, -.03, 0), 'glass~opacity=.05', (90, 0, 0), 32)); ln(boxes([((.03, .03, .03), (.243 * math.cos(a), -.06, .243 * math.sin(a)), (0, 0, 0), .009) for a in np.arange(8) * math.pi / 4], 'brass')); bx((.62, .02, .62), (0, -.004, 0), WP, b=.004)
lamp((-14.1, Y0 + .3, 1.72), 4, (.95, .7, .6), .2, rt=False); A.quad('mirror', .42, .14, (-14.1, Y0 + .004, 1.31), 180)
with at(-9.6, Y0 + .33, 0, 180): # upright piano
    bx((1.48, .34, 1.22), (0, .13, .61), WPD, b=.012); bx((1.52, .40, .035), (0, .12, 1.235), WPD, b=.01); bx((1.48, .30, .10), (0, -.17, .66), WPD); boxes([((.1, .30, .62), (s * .68, -.17, .31), 0, .02) for s in (-1, 1)] + [((.05, .3, .12), (s * .715, -.17, .76)) for s in (-1, 1)], WPD); boxes([((.0215, .15, .02), ((i - 25.5) * .0225, -.24, .725), 0, .002) for i in range(52) if (i + 25) and 1][:60], 'plastic@F0E8D4~rough=.2', lm=1.4); boxes([((.011, .095, .012), ((i - 25) * .0225, -.21, .741), 0, .003) for i in range(51) if i % 7 not in (2, 6)], 'plastic_black~rough=.2', lm=1.4); bx((1.36, .02, .06), (0, -.155, .77), WPD); boxes([((.42, .015, .5), (x, -.045, 1.0), 0, .008) for x in (-.46, 0, .46)], WPD); col((1.5, .62, 1.25), (0, -.0, .62)); [ln(C(.02, .05, (s * .1, -.25, .06), 'brass', (90, 0, 0))) for s in (-1, 1)]
    A.quad('news', .22, .30, (-.05, -.085, 1.02), (-12, 0, 0)); A.framed('ph6', .2, .14, (.45, .02, 1.34), 8); tumbler((-.5, .05, 1.253), .03, .06, '8A4A18'); leaf_plant((.62, .1, 1.253), 9, .2, .03, .1, seed=8)
with at(-9.55, Y0 + 1.15, 0, 4): bx((.75, .33, .07), (0, 0, .47), LEA, b=.025); bx((.72, .30, .04), (0, 0, .42), WP); boxes([((.04, .04, .42), (a * .32, b * .11, .21)) for a in (-1, 1) for b in (-1, 1)], WP); col((.75, .33, .5), (0, 0, .25))
pt('piano', (-9.6, Y0 + .75, .75))
A.framed('post1', .5, .71, (-10.9, Y0, 1.92), 180); A.framed('post2', .5, .71, (-8.2, Y0, 1.85), 180); A.framed('ph7', .36, .25, (-9.6, Y0, 1.98), 180); clock((-7.1, Y0, 2.1), 180, A)
with at(X1, 30.9, 1.62, -90): A.quad('dart', .45, .45, (0, -.045, 0)); lat([(0, 0), (.225, 0), (.235, .01), (.235, .04), (.225, .045)], (0, 0, 0), 'metal_dark', 32, (90, 0, 0)); boxes([((.64, .012, .64), (0, -.006, 0))], WP); [(ln(C(.003, .1, (x, -.05, z), 'brass', (80, 0, 0), 6)), ln(boxes([((.03, .002, .03), (x, -.165, z + .02), (0, a, 0), .0005) for a in (0, 90)], 'plastic@B03020'))) for x, z in ((.03, .1), (-.06, .03), (.02, -.02))]
with at(X1 - .02, 29.55, 0, -90): # hat stand rail by the door
    bx((.8, .03, .09), (0, -.015, 1.75), WP); [ln(C(.008, .08, (x, 0, 1.74), 'brass', (90, 0, 0))) for x in (-.3, -.1, .1, .3)]; hook_coat((-.28, -.05, 1.72), 0, '3A4634', .95, .42, 1); hook_coat((.12, -.05, 1.72), 0, '5A3A28', 1.05, .42, 2)
curtain(1.05, 2.02, (X0 + .06, 32.72, .04), 90, 'fabric@7A2A24', .04, 8); tube([(X0 + .06, 32.05, 2.09), (X0 + .06, 33.4, 2.09)], .012, 'brass')
# paper flags
fl = ['flagR', 'flagE', 'flagY', 'flagG']; fi = 0
for (a, b, s) in (((-17.2, 22.9, 2.72), (-6.9, 25.6, 2.72), .28), ((-6.9, 26.6, 2.72), (-14.3, 31.9, 2.74), .3), ((-13.6, 23.2, 2.72), (-6.9, 32.0, 2.7), .3)):
    wire(a, b, s, .0025, 'fabric@D8D0B8', 18); a_, b_ = Vector(a), Vector(b); L = (b_ - a_).length; n = int(L / .27); yaw = math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))
    for i in range(1, n): t = i / n; p = a_.lerp(b_, t) - Vector((0, 0, s * 4 * t * (1 - t))); k = fl[fi % 4]; fi += 1; [ln(A.quad(k, .16, .12, (p.x, p.y, p.z - .062), (R.uniform(-9, 9), 0, yaw + f), curl=.012)) for f in (0, 180)]
# service bits: conduit, sockets, switch, vent
tube([(X1 - .02, 26.9, 0 + 1.3), (X1 - .02, 26.9, H - .08), (X0 + .02, 26.9, H - .08)], .011, 'metal_painted@6A5A48', lm=.4) if 0 else None
switch((X1, 27.15, 1.35), -90); pt('switch', (X1 - .02, 27.15, 1.35)); socket((-10.9, Y0 + .02, .35), 180); bx((.5, .02, .3), (-11.0, Y1 - .01, 2.62), 'metal_painted@5A5240'); boxes([((.44, .02, .012), (-11.0, Y1 - .025, 2.51 + i * .03), (30, 0, 0)) for i in range(8)], 'metal_painted@5A5240')
pt('lida', (-15.75, 28.35, 0), -90); pt('whitlock', (-7.38, 33.0, 0), 90); pt('ex1', (-13.72, 26.05, 0), 90); pt('ex3', (-13.2, 33.0, 0), -90); pt('ex5', (-13.75, 27.6, 0), 90); pt('ex4', (-7.65, 25.42, 0), 180); pt('spawn', (-7.2, 28, 0), 90)
V = lambda x_, y_, z_, yaw, pitch=0, fov=None: {'pos': [x_, z_, -y_], 'yaw': math.radians(yaw), 'pitch': math.radians(pitch), 'fov': fov}
META['views'] = {'bar_door': V(-7.4, 27.2, 1.62, 72, -4, 66), 'bar_booth': V(-10.35, 31.75, 1.55, -62, -7, 62), 'bar_counter': V(-13.1, 29.2, 1.6, 104, -7, 52), 'bar_chess': V(-8.35, 25.25, 1.32, -141, -36, 52), 'bar_south': V(-8.3, 27.5, 1.62, 118, -8, 64), 'bar_table': V(-11.0, 28.3, 1.32, -12, -30, 58), 'bar_staff': V(-16.6, 31.2, 1.62, -158, -8, 64)}
finish('int_bar', 2048, 28, [[X0, 0, -Y1], [X1, H, -Y0]], [-11.2, 1.55, -28.6])
