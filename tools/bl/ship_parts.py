"""Switchgear, instrument panels, racks, soft goods for MV Perihelion."""
from ship_kit import *
D = 1350  # art pixels per metre on consoles
ALU, BLK, DRK, CHR = 'aluminium~rough=.45', 'plastic_black~scale=.35,n=.35', 'metal_dark', 'metal_brushed'
PANEL = (112, 117, 111)
SW = ['BATT A', 'BATT B', 'MAIN BUS', 'ESS BUS', 'INV 1', 'INV 2', 'PUMP A', 'PUMP B', 'H2O LOOP', 'CAB FAN', 'O2 FLOW', 'N2 REG', 'CO2 SCRB', 'HTR 1', 'HTR 2', 'RCS A', 'RCS B', 'RCS C', 'GMBL P', 'GMBL Y', 'HE PRESS', 'LOX PURGE', 'CH4 FILL', 'TANK VNT', 'ISOL 1', 'ISOL 2', 'XFEED', 'STBY', 'IMU 1', 'IMU 2', 'IMU 3', 'GYRO', 'STAR TRK', 'RADAR', 'DOCK LT', 'NAV LT', 'STROBE', 'S-BAND', 'UHF', 'INTCOM', 'RECORD', 'TLM', 'CMPTR 1', 'CMPTR 2', 'CMPTR 3', 'ANN TEST', 'LAMP DIM', 'FLOOD', 'WNDW HT', 'GEAR', 'BRAKE', 'HYD 1', 'HYD 2', 'APU', 'EVAP', 'RAD FLOW', 'RAD DPLY', 'HATCH MTR', 'SMOKE DET', 'FIRE SUP']

def screw(x, y, r=.0035, z=0):
    with at(T(x, y, z)): cylz(r, .0014, I4, CHR, seg=6, ch=.0006, lm=0)
def toggle(x, y, up=True, r=.004, L=.019, mat=CHR):
    with at(T(x, y, 0)):
        cylz(r * 1.75, .003, I4, CHR, seg=6, ch=.0006, lm=0); cylz(r * 1.1, .006, I4, CHR, seg=8, ch=.001, lm=0)
        with at(T(0, 0, .005) @ Rx(-22 if up else 22)): lat([(r * .55, 0), (r * .8, L), (r * .8, L), (r * .5, L + .002), (0, L + .0024)], I4, mat, seg=8, lm=0)
def guard(x, y, col='metal_painted@A8281C', w=.024, h=.042, open=0):
    with at(T(x, y + h / 2, .002) @ Rx(-open)):
        for sx in (-1, 1): cbox((.0016, h, .02), T(sx * w / 2, -h / 2, .012), col, .0006, lm=0)
        cbox((w, h * .96, .0016), T(0, -h / 2, .0225), col, .0006, lm=0); cbox((w, .0016, .012), T(0, -h, .016), col, .0006, lm=0)
def rotary(x, y, r=.013, ang=40, mat=BLK):
    with at(T(x, y, 0) @ Rz(ang)):
        cylz(r * 1.25, .002, I4, CHR, seg=16, ch=.0006, lm=0); lat([(r, .002), (r * .92, .016), (r * .92, .016), (r * .8, .018), (0, .018)], I4, mat, seg=12, lm=0, flat=True); cbox((r * .22, r * .95, .001), T(0, r * .42, .0185), 'plastic@F2EEE0', 0, lm=0)
def breaker(x, y, popped=False):
    with at(T(x, y, 0)): cylz(.0068, .003, I4, CHR, seg=6, ch=.0006, lm=0); cylz(.0045, .013 if popped else .008, I4, BLK, seg=8, ch=.001, lm=0)
def push(x, y, w=.018, h=.014, mat='plastic@D8D2BC'):
    cbox((w + .004, h + .004, .004), T(x, y, .001), BLK, .001, lm=0); cbox((w, h, .007), T(x, y, .004), mat, .0016, lm=0)
def lampc(x, y, mat, r=.0048):
    with at(T(x, y, 0)): cylz(r * 1.4, .003, I4, CHR, seg=10, ch=.0008, lm=0); lat([(r, .003), (r * .9, .006), (r * .5, .0082), (0, .0088)], I4, mat, seg=10, lm=0)
def dhandle(x, y, w=.12, d=.035, r=.005, mat=CHR, rot=0, z=0):
    with at(T(x, y, z) @ Rz(rot)):
        tube([(-w / 2, 0, 0), (-w / 2, 0, d), (w / 2, 0, d), (w / 2, 0, 0)], r, mat, sides=6, bend=.014, lm=0)
        for s in (-1, 1): cylz(r * 2, .003, T(s * w / 2, 0, 0), mat, seg=8, lm=0)
def connector(x, y, r=.013, to=None, mat='rubber'):
    with at(T(x, y, 0)): cylz(r * 1.35, .003, I4, CHR, seg=6, lm=0); cylz(r, .022, I4, 'aluminium', seg=12, lm=0); cylz(r * .75, .036, I4, BLK, seg=10, lm=0)
    if to: tube([(x, y, .034), (x, y - .01, .06), (x + (to[0] - x) * .4, (y + to[1]) / 2 - .05, .055), (to[0], to[1], .02), (to[0], to[1], -.01)], r * .42, mat, sides=6, bend=.05, lm=0)

class Panel:
    """an instrument panel lying in the local XY plane, art and hardware together"""
    def __init__(s, w, h, base=PANEL, t=.012, d=D, seed=1):
        s.w, s.h, s.d, s.t, s.seed = w, h, d, t, seed; s.im = Image.new('RGB', (int(w * d), int(h * d)), base); s.dr = ImageDraw.Draw(s.im); s.base = base; s.STACK = list(STACK); s.n = 0
    def px(s, x, y): return ((x + s.w / 2) * s.d, (s.h / 2 - y) * s.d)
    def txt(s, x, y, t, mm=3.2, fill=(236, 233, 220), kind='b', anchor='mm'): s.dr.text(s.px(x, y), t, font=font(kind, mm * s.d / 1000 * 1.35), fill=fill, anchor=anchor)
    def rect(s, x0, y0, x1, y1, fill=None, out=(225, 222, 210), lw=1.0, r=3):
        a, b = s.px(min(x0, x1), max(y0, y1)), s.px(max(x0, x1), min(y0, y1)); s.dr.rounded_rectangle((*a, *b), radius=r * s.d / 1000, fill=fill, outline=out, width=max(1, int(lw * s.d / 1000)) if out else 0)
    def line(s, *p, fill=(225, 222, 210), lw=.9): s.dr.line([s.px(*q) for q in p], fill=fill, width=max(1, int(lw * s.d / 1000)))
    def group(s, t, x0, y0, x1, y1, **k):
        s.rect(x0, y0, x1, y1, **k); w = s.dr.textlength(t, font=font('b', 4.3 * s.d / 1000 * 1.35)) / s.d + .006; cx = (x0 + x1) / 2; y = max(y0, y1); a, b = s.px(cx - w / 2, y + .003), s.px(cx + w / 2, y - .003); s.dr.rectangle((*a, *b), fill=s.base); s.txt(cx, y, t, 4.3)
    def toggle(s, x, y, label, up=None, g=None, hi='ON', lo='OFF'):
        up = R.random() < .7 if up is None else up; s.txt(x, y + .0215, label, 2.9 if len(label) > 7 else 3.5); s.txt(x + .0125, y + .009, hi, 2.0, (200, 198, 188)); s.txt(x + .0125, y - .009, lo, 2.0, (200, 198, 188)); toggle(x, y, up); s.n += 1
        a, b = s.px(x - .011, y + .013), s.px(x + .011, y - .013); s.dr.ellipse((*a, *b), fill=tuple(int(c * .88) for c in s.base))
        if g: guard(x, y, g)
    def toggles(s, x0, y0, nx, ny, dx=.036, dy=.05, names=None):
        for j in range(ny):
            for i in range(nx): s.toggle(x0 + i * dx, y0 - j * dy, (names or SW)[(i + j * nx) % len(names or SW)] if names else R.choice(SW), g=R.random() < .07 and 'metal_painted@A8281C')
    def breakers(s, x0, y0, nx, ny, dx=.024, dy=.034):
        for j in range(ny):
            for i in range(nx):
                x, y = x0 + i * dx, y0 - j * dy; s.txt(x, y + .0125, R.choice(SW).split()[0][:5], 2.4); s.txt(x, y - .0115, R.choice(['3', '5', '5', '7½', '10', '15']), 1.8, (205, 200, 190)); breaker(x, y, R.random() < .04); s.n += 1
            s.line((x0 - .01, y0 - j * dy - .0165), (x0 + (nx - 1) * dx + .01, y0 - j * dy - .0165), lw=.5)
    def rotary(s, x, y, label, names=('OFF', '1', '2', '3', 'ALL'), r=.013):
        s.txt(x, y + r + .017, label, 3.2)
        for i, n in enumerate(names): a = math.radians(210 - 240 * i / (len(names) - 1)); s.txt(x + math.cos(a) * (r + .011), y + math.sin(a) * (r + .009), n, 2.2); s.line((x + math.cos(a) * (r + .002), y + math.sin(a) * (r + .002)), (x + math.cos(a) * (r + .006), y + math.sin(a) * (r + .006)), lw=.5)
        rotary(x, y, r, R.uniform(-120, 120)); s.n += 1
    def gauge(s, x, y, r, label, unit='kPa', rng=(0, 100), val=.6, red=.85, green=(.3, .75)):
        a, b = s.px(x - r, y + r), s.px(x + r, y - r); s.dr.ellipse((*a, *b), fill=(20, 21, 22)); q = r * .88; ab = (*s.px(x - q, y + q), *s.px(x + q, y - q)); lw = max(2, int(r * .09 * s.d)); s.dr.arc(ab, 135 + 270 * green[0], 135 + 270 * green[1], fill=(70, 160, 80), width=lw); s.dr.arc(ab, 135 + 270 * red, 405, fill=(200, 50, 35), width=lw)
        for i in range(0, 41):
            f = i / 40; t = math.radians(225 - 270 * f); k = .7 if i % 8 == 0 else .8; s.line((x + math.cos(t) * r * k, y + math.sin(t) * r * k), (x + math.cos(t) * r * .9, y + math.sin(t) * r * .9), fill=(236, 233, 220), lw=.7 if i % 8 == 0 else .4)
            if i % 8 == 0: v = rng[0] + (rng[1] - rng[0]) * f; s.txt(x + math.cos(t) * r * .55, y + math.sin(t) * r * .55, f'{v:g}', r * 110)
        s.txt(x, y - r * .45, unit, r * 100, (190, 188, 178)); s.txt(x, y + r * .25, label, r * 95, (190, 188, 178))
        with at(T(x, y, 0)):
            lat([(r * 1.16, 0), (r * 1.14, .007), (r * 1.08, .009), (r * .98, .008), (r * .96, .001)], I4, BLK, seg=24, lm=0)
            with at(Rz(225 - 270 * val - 90)): cbox((r * .07, r * .85, .0012), T(0, r * .32, .004), 'plastic@E8E2D0' if R.random() < .7 else 'plastic@E8852A', 0, lm=0)
            cylz(r * .13, .006, I4, BLK, seg=10, lm=0)
    def screen(s, x, y, w, h, mat, title=None, keys=0, bezel=.016, deep=.014, crt=False):
        O = rrect(w + bezel * 2, h + bezel * 2, .012); I = rrect(w, h, .012 if crt else .005)
        with at(T(x, y, 0)):
            loft(O, 0, O, deep, I4, BLK, lm=0); ringfill(O, I, I4, BLK, z=deep, lm=0); loft(I, deep, I, .003, I4, BLK, lm=0); plate(w, h, T(0, 0, .0035), mat, lm=0)
            for i in range(keys):
                kx = -w / 2 + (i + .5) * w / keys; push(kx, -h / 2 - bezel - .012, w / keys * .62, .010, 'plastic@8E9088')
            for sx in (-1, 1):
                for sy in (-1, 1): screw(sx * (w / 2 + bezel * .55), sy * (h / 2 + bezel * .55), .0028, deep)
        if title: s.txt(x, y + h / 2 + bezel + .007, title, 2.8)
    def button(s, x, y, label, mat='plastic@D8D2BC', w=.018, h=.014): s.txt(x, y + h / 2 + .006, label, 2.0); push(x, y, w, h, mat); s.n += 1
    def lamp(s, x, y, label, mat='led_g', side=False): s.txt(x + (.011 if side else 0), y - (0 if side else .012), label, 2.0, anchor='lm' if side else 'mm'); lampc(x, y, mat)
    def keypad(s, x, y, nx=4, ny=5, p=.019, L='7894561230.±CLRENT'):
        k = 0
        for j in range(ny):
            for i in range(nx): push(x + (i - (nx - 1) / 2) * p, y - (j - (ny - 1) / 2) * p, .0145, .0145, 'plastic@C9C4B2' if i < 3 else 'plastic@7E8A92' if j < ny - 1 else 'plastic@C8752C'); k += 1
    def note(s, x, y, lines, w=.07, h=.05, rot=4, col=(246, 232, 140), kind='mark', ink=(30, 40, 90)):
        im = Image.new('RGB', (int(w * D), int(h * D)), col); d = ImageDraw.Draw(im); f = font(kind, h * D / (len(lines) + .8) * .62)
        for i, l in enumerate(lines): d.text((w * D * .06, h * D * (i + .35) / (len(lines) + .5)), l, font=f, fill=ink)
        uv = Art.put(im); q = [(uv[0], uv[1]), (uv[2], uv[1]), (uv[2], uv[3]), (uv[0], uv[3])]
        with at(T(x, y, .003) @ Rz(rot) @ Rx(3)): quad3([(-w / 2, -h / 2, .004), (w / 2, -h / 2, .004), (w / 2, h / 2, 0), (-w / 2, h / 2, 0)], 'art_paper', q, lm=0)
    def corner_screws(s, n=None):
        for sx in (-1, 1):
            for sy in (-1, 1): screw(sx * (s.w / 2 - .009), sy * (s.h / 2 - .009), .0045)
    def done(s, amt=.9):
        s.corner_screws(); uv = Art.put(worn(s.im, amt, s.seed)); cbox((s.w, s.h, s.t), T(0, 0, -s.t / 2), 'art_panel', .002, lm=1, uvz=uv, faces='xXyYZ'); return s

def sticker(x, y, w, h, draw, z=.0012, rot=0, mat='art_paper', d=1100, lm=1, amt=.6):
    im = Image.new('RGB', (max(8, int(w * d)), max(8, int(h * d))), (232, 228, 214)); draw(ImageDraw.Draw(im), *im.size); uv = Art.put(worn(im, amt, int(w * 9999) + int(h * 777), edge=0)); u = [(uv[0], uv[1]), (uv[2], uv[1]), (uv[2], uv[3]), (uv[0], uv[3])]
    plate(w, h, T(x, y, z) @ Rz(rot), mat, u, lm); return u
def lab(lines, bg=(232, 228, 214), fg=(28, 28, 28), kind='b', head=None, align='c'):
    lines = lines if isinstance(lines, (list, tuple)) else [lines]
    def f(d, w, h):
        d.rectangle((0, 0, w, h), fill=bg); y0 = 0
        if head: y0 = h * .26; d.rectangle((0, 0, w, y0), fill=head[1]); d.text((w / 2, y0 / 2), head[0], font=font('b', min(y0 * .7, w / max(1, len(head[0])) * 1.5)), fill=(255, 255, 255), anchor='mm')
        n = len(lines)
        for i, l in enumerate(lines):
            q = min((h - y0) / n * .72, w / max(len(l), 1) * (1.42 if kind != 'mark' else 1.25)); d.text((w / 2 if align == 'c' else w * .05, y0 + (h - y0) * (i + .5) / n), l, font=font(kind, q), fill=fg, anchor='mm' if align == 'c' else 'lm')
        d.rectangle((1, 1, w - 2, h - 2), outline=tuple(int(c * .6) for c in fg), width=max(1, int(h * .02)))
    return f
_cache = {}
LABELS = [lab(['LOCKER P2-14', 'GALLEY CONSUMABLES'], ), lab(['CAUTION', 'DO NOT USE AS HANDHOLD'], (228, 170, 30)), lab(['EVA TOOLS', 'RETURN ALL ITEMS'], (40, 70, 110), (240, 240, 235)), lab(['FILTER ELEMENT', 'REPLACE 90 DAYS', 'LAST: 14 AUG'], head=('ECLSS', (50, 110, 70))), lab(['28 V DC', 'UTILITY'], (30, 30, 32), (235, 232, 220)), lab(['FIRE PORT', 'P1-07'], (190, 40, 28), (250, 245, 235)), lab(['WATER', 'POTABLE'], (50, 100, 150), (240, 240, 235)), lab(['STOW', 'LINEN / TOWELS', 'QTY 24'], head=('CTB 1.0', (90, 90, 88))), lab(['PRESS TO TEST'], (30, 30, 32), (235, 232, 220)), lab(['MERIDIAN LINE', 'S/N 0177-P', 'INSPECTED 2025'], (190, 190, 182)), lab(['WASTE', 'DRY ONLY'], (120, 90, 50), (240, 235, 220)), lab(['MEDICAL', 'KIT B'], (235, 232, 225), (180, 30, 25)), lab(['PAX STOWAGE', 'ROW 3'], (52, 74, 66), (236, 232, 214)), lab(['HANDLE WITH CARE', 'GLASSWARE'], (225, 120, 40)), lab(['VALVE V-31', 'NORM OPEN'], (232, 228, 214)), lab(['MASS 31.5 kg', 'CG MARKED'], (232, 228, 214))]
def label(x, y, i=None, w=.09, z=.0012, rot=0, lm=0):
    i = R.randrange(len(LABELS)) if i is None else i; h = w * (.5 if i in (3, 7, 9) else .36)
    if i not in _cache:
        im = Image.new('RGB', (260, int(260 * h / w)), (230, 228, 214)); LABELS[i](ImageDraw.Draw(im), *im.size); _cache[i] = Art.put(worn(im, .7, i, edge=5, bare=(150, 146, 136)))
    uv = _cache[i]; plate(w, h, T(x, y, z) @ Rz(rot), 'art_paper', [(uv[0], uv[1]), (uv[2], uv[1]), (uv[2], uv[3]), (uv[0], uv[3])], lm)

# ------------------------------------------------------------- racks: local x right, y up, z into the cabin
CREAM, GREEN, GREY = 'metal_painted@CFC8B0~wear=.35', 'metal_painted@6F8078~wear=.4', 'metal_painted@9C9F98~wear=.35'
def strap(w, h, x, y, z, wd=.028, mat='fabric@4A5560', vert=True, lm=.5):
    cbox((wd, h, .003) if vert else (w, wd, .003), T(x, y, z), mat, .001, lm); cbox((wd * 1.35, .03, .007) if vert else (.03, wd * 1.35, .007), T(x, y, z + .003) if vert else T(x, y, z + .003), BLK if R.random() < .6 else CHR, .001, lm=0)
def bag(w, h, d, mat='fabric@D9D4C4', straps=1, lbl=True, lm=1):
    """cargo transfer bag, front at +z, back at z=0"""
    pillow((w, h, d), T(0, 0, d / 2), mat, k=7, n=8, wr=.006, lm=lm, back=False)
    zz = [(-w * .44 + w * .88 * i / 24, h * .40 + .004 * math.sin(i * 1.3), d + .002) for i in range(25)]; tube(zz, .0032, BLK, sides=5, bend=.002, lm=0)
    if straps:
        for sx in (-.27, .27): cbox((.026, h * 1.01, .004), T(sx * w, 0, d + .003), 'fabric@3F4A3A', .001, lm=0); cbox((.036, .026, .009), T(sx * w, R.uniform(-.2, .2) * h, d + .006), BLK, .002, lm=0)
    if lbl: label(R.uniform(-.05, .05) * w, -h * .12, R.choice([0, 7, 9, 10, 12, 13, 15]), min(.13, w * .4), z=d + .006, rot=R.uniform(-3, 3))
def unit_locker(w, h, i):
    m = R.choice([CREAM, CREAM, GREEN, GREY]); cbox((w - .006, h - .006, .03), T(0, 0, -.002), m, .004, faces='xXyYZ'); 
    for sx in (-1, 1):
        for sy in ((-1, 1) if h > .22 else (0,)): cylz(.012, .008, T(sx * (w / 2 - .035), sy * (h / 2 - .04), .013), CHR, seg=12, lm=0); cbox((.018, .003, .003), T(sx * (w / 2 - .035), sy * (h / 2 - .04), .022) @ Rz(R.uniform(0, 90)), DRK, 0, lm=0)
    if h > .13: dhandle(0, -h * .18, .13, .03, z=.013)
    label(-w * .22, h * .22, None, .11, z=.0142); label(w * .28, h * .25, None, .07, z=.0142, rot=R.uniform(-2, 2)); import ship_life; ship_life.lived(w, h, .0135)
def unit_equip(w, h, i):
    P = Panel(w - .006, h - .006, R.choice([(122, 127, 120), (58, 60, 62), (176, 172, 156), (96, 110, 108)]), t=.03, d=760, seed=i)
    with at(T(0, 0, .013)):
        x = -w / 2 + .05; P.txt(-w / 2 + .03, h / 2 - .02, R.choice(['ECLSS CONTROL', 'COMM DIST UNIT', 'POWER DIST 2B', 'THERMAL LOOP A', 'DATA RECORDER', 'CABIN AIR', 'O2 GENERATOR', 'BIOMED TELEMETRY']), 5, anchor='lm')
        while x < w / 2 - .06:
            t = R.choice('tgbrcvlks'); hh = h - .07
            if t == 't': n = 2 + R.randrange(3); P.toggles(x, .0 + (.02 if hh > .1 else 0), n, 2 if hh > .15 else 1); x += n * .036 + .02
            elif t == 'g': r = min(.034, hh * .4); P.gauge(x + r, -.01, r, R.choice(['TEMP', 'PRESS', 'FLOW', 'QTY']), R.choice(['kPa', '°C', 'L/min', '%']), val=R.uniform(.3, .75)); x += r * 2 + .035
            elif t == 'b': n = 3 + R.randrange(4); P.breakers(x, .015, n, 2 if hh > .11 else 1); x += n * .024 + .02
            elif t == 'r': P.rotary(x + .02, -.012, R.choice(['MODE', 'GAIN', 'FAN', 'ZONE'])); x += .07
            elif t == 'c':
                for j in range(R.randrange(1, 4)): connector(x + .01, -.012, .012, to=(x + R.uniform(-.1, .25), -h / 2 - .02), mat=R.choice(['rubber', 'plastic@D8D0B8', 'plastic@3A5A8A', 'plastic@B8482C'])); x += .045
                x += .015
            elif t == 'v':
                vw = .10; n = int(hh / .012); P.rect(x - .004, -hh / 2 - .012, x + vw + .004, hh / 2 - .012, fill=(16, 16, 17), out=None)
                for j in range(n): cbox((vw, .0035, .006), T(x + vw / 2, -hh / 2 - .006 + j * .012, .001) @ Rx(35), P.base == (58, 60, 62) and DRK or ALU, 0, lm=0)
                x += vw + .03
            elif t == 'l':
                for j in range(4): P.lamp(x, .03 - j * .022 if hh > .1 else .01, R.choice(['PWR', 'FLT', 'ACT', 'RUN', 'LOW']), R.choice(['led_g', 'led_g', 'led_g', 'led_a', 'led_off']), side=True)
                x += .045
            elif t == 'k': P.keypad(x + .03, -.01, 4, 3); x += .09
            elif t == 's': sw = min(.13, hh * 1.4); P.screen(x + sw / 2, -.008, sw, sw * .6, R.choice(['scr_sys', 'scr_sys2']), bezel=.009, deep=.008); x += sw + .035
        for sy in ((-1, 1) if h > .16 else (1,)): pass
        P.done(.8)
        if h > .15:
            for sx in (-1, 1): dhandle(sx * (w / 2 - .018), 0, min(.12, h * .6), .032, .0045, rot=90)
def unit_bag(w, h, i):
    cbox((w - .01, h - .01, .02), T(0, 0, -.05), DRK, .002, .2, faces='Z'); n = max(1, round(w / .5))
    for j in range(n):
        with at(T((j - (n - 1) / 2) * w / n, 0, -.05)): bag(w / n - .015, h - .012, R.uniform(.1, .15), R.choice(['fabric@DAD5C6', 'fabric@DAD5C6', 'fabric@B9B6A4', 'fabric@7C8790', 'fabric@A8562C']))
def rack(w, h, plan, seed=0, tracks=True):
    """plan: list of (kind, height) from the top"""
    y = h / 2
    for i, (k, u) in enumerate(plan):
        with at(T(0, y - u / 2, 0)):
            if callable(k): k(w - .05, u)
            else: dict(l=unit_locker, e=unit_equip, b=unit_bag)[k](w - .05, u, seed * 10 + i)
        y -= u
    for sx in (-1, 1): # seat track
        x = sx * (w / 2 - .012); cbox((.024, h, .02), T(x, 0, .006), 'aluminium~rough=.5', .002, .5)
        for j in range(int(h / .05)): cylz(.005, .0006, T(x, -h / 2 + .03 + j * .05, .0162), 'plastic_black', seg=6, ch=0, lm=0)
def handrail(L, m, mat='metal_painted@34588E~wear=0'):
    with at(m):
        tube([(-L / 2, 0, 0), (-L / 2, 0, .055), (L / 2, 0, .055), (L / 2, 0, 0)], .011, mat, sides=10, bend=.03, lm=.6)
        for s in (-1, 1): cbox((.045, .05, .008), T(s * L / 2, 0, .004), CHR, .002, .5); screw(s * L / 2 - .015, .016, .004, .008); screw(s * L / 2 + .015, -.016, .004, .008)
def quilt(w, h, m, mat='quilt@B9B49E', t=.022, nx=None, ny=None, lm=1):
    pillow((w, h, t), m, mat, k=10, n=6, wr=.0012, tuft=(nx or max(1, round(w / .11)), ny or max(1, round(h / .11)), t * .32), lm=lm, back=False)
def photo(kind):
    def f(d, w, h):
        d.rectangle((0, 0, w, h), fill=(236, 232, 222)); m = int(w * .05); W, H = w - 2 * m, int(h * .86) - m
        im = np.zeros((H, W, 3)); y = np.linspace(0, 1, H)[:, None, None]; x = np.linspace(0, 1, W)[None, :, None]; rs = np.random.RandomState(kind * 3 + 1)
        top, mid, bot = [((70, 110, 170), (240, 180, 120), (40, 60, 70)), ((180, 130, 100), (110, 140, 170), (120, 60, 35)), ((90, 150, 200), (200, 220, 225), (60, 110, 60)), ((30, 30, 50), (90, 70, 80), (30, 22, 20)), ((200, 190, 170), (170, 150, 130), (90, 80, 72))][kind % 5]
        im[:] = np.array(top) * (1 - np.clip(y * 1.8, 0, 1)) + np.array(mid) * np.clip(y * 1.8, 0, 1); hz = .58 + .06 * np.cumsum(rs.randn(W))[None, :, None] / 14; im = np.where(y > hz, np.array(bot) * (1.25 - .5 * y), im); im += rs.randn(H, W, 1) * 5
        p = Image.fromarray(np.clip(im, 0, 255).astype(np.uint8)); q = ImageDraw.Draw(p)
        sc = 3; p = p.resize((W * sc, H * sc), Image.BICUBIC); q = ImageDraw.Draw(p)  # people, small in a wide place, mostly in shadow
        for i in range([2, 1, 3, 4, 2][kind % 5]):
            cx = W * sc * (.30 + .15 * i + rs.uniform(-.03, .03)); s = H * sc * rs.uniform(.155, .175); by = H * sc * (.985 + rs.uniform(-.02, .02)); c = np.array([(74, 40, 34), (38, 48, 64), (92, 86, 76), (44, 48, 38)][i % 4]); hd = np.array([(66, 44, 34), (128, 94, 76), (52, 36, 28), (138, 106, 88)][(i + kind) % 4])
            for f, o in ((1, 0), (1.45, -.10)):  # shaded side, lit side
                k = tuple(int(v) for v in np.clip(c * f, 0, 255)); q.polygon([(cx - s * (.40 + o), by), (cx - s * (.46 + o), by - s * 1.15), (cx - s * (.30 + o), by - s * 1.62), (cx + s * .10 * (1 if o else 2.8), by - s * 1.66), (cx + s * (.46 if not o else .02), by - s * 1.15), (cx + s * (.40 if not o else .05), by)], fill=k)
                q.ellipse((cx - s * .21, by - s * 2.16, cx + s * (.21 if not o else .02), by - s * 1.62), fill=tuple(int(v) for v in np.clip(hd * f, 0, 255)))
            q.pieslice((cx - s * .24, by - s * 2.22, cx + s * .24, by - s * 1.70), 165, 375, fill=(24, 19, 17)); q.rectangle((cx - s * .09, by - s * 1.70, cx + s * .09, by - s * 1.55), fill=tuple(int(v * .8) for v in hd))
        p = p.filter(ImageFilter.GaussianBlur(2.2)).resize((W, H), Image.LANCZOS); a_ = np.asarray(p).astype(float); vg = 1 - .55 * ((x - .5) ** 2 + (y - .5) ** 2) * 1.6; lk = np.exp(-((x - (.05 if kind % 2 else .95)) / .16) ** 2) * (18 + 14 * (kind % 3)); a_ = a_ * vg * np.array([1.04, .97, .84]) + 14 + lk * np.array([1, .45, .2]) + rs.randn(H, W, 1) * 4; p = Image.fromarray(np.clip(a_, 0, 255).astype(np.uint8))
        d._image.paste(p.filter(ImageFilter.GaussianBlur(.7)), (m, m)); d.text((w * .5, h * .94), ['Port Meridian, 2003', 'first landing, Concord', 'the kids, May', 'crew 41', 'home'][kind % 5], font=font('hand', h * .062), fill=(40, 45, 90), anchor='mm')
    return f
def pouch(w, h, m, name, tint=(196, 192, 180), lm=0):
    with at(m):
        pillow((w, h, .022), I4, 'plastic@D6D2C4~rough=.3', k=3.2, n=6, wr=.004, lm=lm); cbox((w * .98, .014, .003), T(0, h / 2 - .004, 0), 'plastic@C9C5B6~rough=.3', .0005, lm=0); cylz(.006, .02, T(0, -h / 2 + .004, 0) @ Rx(90), 'plastic@B8482C', seg=8, lm=0)
        sticker(0, 0, w * .62, h * .5, lab([name, 'ADD 120 mL HOT', 'EXP 2028'], tint), z=.0125, lm=0)
