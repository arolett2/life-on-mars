"""Things people leave behind in thirty years of flying: velcro, tape, cables, cameras on arms, towels, books, bags.
Every maker works in local coordinates: x right, y up, z towards the viewer, unless it says otherwise."""
from ship_parts import *
LR = random.Random(41)
VEL = ['fabric@B9A98A~scale=.25', 'fabric@3A4F78~scale=.25', 'fabric@26282B~scale=.25', 'fabric@D6CFBC~scale=.25']
GAFF, KAP = 'plastic@8F9290~rough=.28', 'plastic@B8752A~rough=.2'
CABLES = ['rubber', 'plastic@D8D0B8', 'plastic@7A8894', 'plastic@A85A30', 'plastic@2E4E86', 'plastic@55584F']

def velcro(x, y, z=.0, s=.045, i=None, rot=None):
    cbox((s, s, .0022), T(x, y, z + .001) @ Rz(LR.uniform(-4, 4) if rot is None else rot), VEL[LR.randrange(4) if i is None else i], .0004, .6, faces='xXyYZ')
def tape(x, y, L, z=.0, rot=0, w=.05, mat=GAFF): cbox((L, w, .0012), T(x, y, z + .0008) @ Rz(rot), mat, .0003, .6, faces='xXyYZ')
_tp = {}
def tag(x, y, t, z=.0, rot=0, w=.13, h=.026, bg=(232, 228, 210), fg=(34, 40, 78), kind='mark'):
    """strip of white tape with somebody's handwriting"""
    if t not in _tp: im = Image.new('RGB', (int(w * 1000), int(h * 1000)), bg); ImageDraw.Draw(im).text((im.size[0] / 2, im.size[1] / 2), t, font=font(kind, min(h * 700, w * 1000 / len(t) * 1.5)), fill=fg, anchor='mm'); _tp[t] = Art.put(worn(im, .8, len(t), edge=0))
    uv = _tp[t]; plate(w, h, T(x, y, z + .0012) @ Rz(rot), 'art_paper', [(uv[0], uv[1]), (uv[2], uv[1]), (uv[2], uv[3]), (uv[0], uv[3])], .6)
TAGS = ['sticks - kick it', 'M.O. PRIVATE', 'mended 2011', 'spare fuses', 'NOT coffee', 'pull UP then out', 'keep shut!!', 'socks', 'ask Marguerite', 'filters (clean)', 'filters (not)', 'leaks a bit', 'batteries AA', 'good torch', 'Lark', 'wipes + gloves']
def lived(w, h, z):
    """the fingerprints of a crew on one locker door"""
    r = LR.random
    if r() < .62:
        for _ in range(LR.randrange(1, 4)): velcro(LR.uniform(-.42, .42) * w, LR.uniform(-.36, .36) * h, z)
    if r() < .40: tag(LR.uniform(-.2, .25) * w, LR.uniform(-.05, .32) * h, LR.choice(TAGS), z, LR.uniform(-4, 4))
    if r() < .22: tape(LR.uniform(-.4, .4) * w, h * .5 * LR.choice((-1, 1)) * .9, LR.uniform(.08, .2), z, LR.uniform(-6, 6))
    if r() < .16 and h > .24: sticker(LR.uniform(.1, .3) * w, -h * .12, .10, .14, lab([['PROC', 'ECLSS', '4.2'], ['CREW', 'MEALS', 'WK 14'], ['FIRE', 'CARD', 'A'], ['STOW', 'MAP', 'P3']][LR.randrange(4)], [(236, 232, 216), (246, 232, 140), (240, 190, 170), (200, 220, 226)][LR.randrange(4)]), z=z + .003, rot=LR.uniform(-7, 7), lm=.6, d=700)

def bundle(pts, k=4, r=.007, ties=.16, spread=1.7, wob=.006, lm=.5, cols=None):
    """k cables running together with cloth ties round them. pts in the current frame"""
    P = [Vector(p) for p in pts]; Q = [P[0]]
    for a, b in zip(P, P[1:]): n = max(1, int((b - a).length / .16)); Q += [a.lerp(b, (i + 1) / n) for i in range(n)]
    for j in range(k):
        a0 = 2 * math.pi * j / k; o = Vector((math.cos(a0), math.sin(a0), math.sin(a0 + 1))) * r * spread * (1 if k > 1 else 0); q = r * LR.uniform(.55, 1.15)
        tube([p + o + Vector([LR.uniform(-1, 1) for _ in 'xyz']) * (wob if 0 < i < len(Q) - 1 else 0) for i, p in enumerate(Q)], q, (cols or CABLES)[(j + LR.randrange(2)) % len(cols or CABLES)], sides=6, bend=.07, lm=lm if j < 3 else 0)
    if ties:
        for a, b in zip(Q[::2], Q[1::2]):
            d = (b - a).normalized(); m = d.to_track_quat('Z', 'Y').to_matrix().to_4x4(); m.translation = (a + b) / 2; R_ = r * spread * 1.75; lat([(R_, -.009), (R_ + .0015, 0), (R_, .009)], m, LR.choice(['fabric@26282B~scale=.25', 'fabric@B9A98A~scale=.25', 'plastic@E4E0D2']), seg=10, lm=0)
def bungee(a, b, sag=.0, mat='fabric@C2602A~scale=.2'):
    a, b = Vector(a), Vector(b); droop(a, b, sag, .0042, mat, wob=.002, lm=.5)
    for p, d in ((a, a - b), (b, b - a)): d.normalize(); tube([p, p + d * .018 + Vector((0, 0, .008)), p + d * .03, p + d * .022 - Vector((0, 0, .008))], .0022, CHR, sides=6, bend=.01, lm=0)
def arm(pts, clamp=True):
    """jointed camera arm"""
    P = [Vector(p) for p in pts]
    for a, b in zip(P, P[1:]): tube([a, b], .0095, 'metal_painted@2B2D2F~wear=.6', sides=10)
    for p in P[1:-1]: lat([(0, -.018), (.018, -.018), (.018, -.018), (.018, .018), (.018, .018), (0, .018)], T(*p), BLK, seg=14, lm=0); cylz(.008, .022, T(*p) @ T(0, 0, .018), 'plastic@B8281C', seg=8, lm=0)
    lat([(0, -.014), (.012, -.008), (.014, 0), (.012, .008), (0, .014)], T(*P[-1]), CHR, seg=12, lm=0)
    if clamp: cbox((.045, .06, .04), T(*P[0]), 'metal_dark', .006, .5); cylz(.012, .03, T(*P[0]) @ T(0, 0, .02), BLK, seg=8, lm=0)
def camera(lens=.10, strap_=True):
    """stills camera, lens looks along +z"""
    cbox((.135, .09, .055), I4, BLK, .012); pillow((.03, .09, .075), T(-.056, 0, .008), 'rubber', k=4, n=5, wr=0); cbox((.05, .035, .05), T(.0, .055, -.002), BLK, .008, lm=0); cylz(.011, .012, T(-.045, .045, .0) @ Rx(-90), CHR, seg=12, lm=0); cylz(.012, .01, T(.045, .045, 0) @ Rx(-90), BLK, seg=14, lm=0)
    lat([(.034, .026), (.034, .05), (.034, .05), (.037, .055), (.037, .026 + lens), (.037, .026 + lens), (.031, .026 + lens), (.031, .026 + lens), (.029, .02 + lens)], I4, 'rubber', seg=28, lm=0); lat([(.0375, .06 + lens * .4), (.0378, .066 + lens * .4)], I4, 'plastic@C8A030', seg=28, lm=0); lat([(.029, .018 + lens), (.02, .024 + lens), (0, .027 + lens)], I4, 'plastic@0A1016~rough=.06', seg=24, lm=0)
    velcro(.02, .0, 0, .03, 0) if False else None
    if strap_: tube([(-.068, .03, 0), (-.10, -.02, .01), (-.06, -.13, .03), (.03, -.16, .0), (.09, -.08, -.02), (.068, .03, 0)], .004, 'fabric@A8301E~scale=.2', sides=5, lm=0)
def fan(r=.075):
    """clip-on cabin fan blowing along +z"""
    lat([(r, -.02), (r + .006, -.01), (r + .006, .02), (r, .03), (r - .004, .02), (r - .004, -.02), (r, -.02)], I4, BLK, seg=28, lm=0); cylz(r * .26, .03, T(0, 0, -.01), BLK, seg=16, lm=0)
    for i in range(5):
        with at(Rz(i * 72)): cbox((r * .42, r * .72, .002), T(0, r * .52, .004) @ Ry(28), 'plastic@C9D2D0~rough=.28', .0005, lm=0)
    for q in (.33, .55, .78): lat([(r * q - .001, .028), (r * q, .030), (r * q + .001, .028)], I4, CHR, seg=24, lm=0)
    for i in range(8):
        with at(Rz(i * 45)): tube([(r * .2, 0, .028), (r, 0, .024)], .001, CHR, sides=4, lm=0)
def headset():
    tube([(-.075, -.02, 0), (-.08, .05, 0), (-.05, .10, 0), (0, .118, 0), (.05, .10, 0), (.08, .05, 0), (.075, -.02, 0)], .007, 'leather@2A2622', sides=8, bend=.04)
    for sx in (-1, 1): pillow((.035, .085, .07), T(sx * .07, -.03, 0), BLK, k=3, n=7, wr=0); pillow((.02, .075, .06), T(sx * .05, -.03, 0), 'leather@2A2622', k=3, n=7, wr=.001)
    tube([(-.08, -.05, .01), (-.09, -.09, .05), (-.05, -.11, .09)], .0025, CHR, sides=6, lm=0); pillow((.018, .014, .014), T(-.045, -.11, .092), 'rubber', k=2.2, n=5, wr=0, lm=0)
def laptop(scr='scr_lap', open_=102, w=.31, h=.215):
    """base in the local xz.. no: base lies in local xy (keys up = +z), hinge at +y"""
    cbox((w, h + .005, .018), T(0, 0, .009), BLK, .004); cbox((.08, .045, .001), T(0, -.07, .0185), 'plastic@3A3C40', 0, lm=0)
    for j in range(5):
        for i in range(13): cbox((.0175, .0155, .003), T(-.126 + i * .021, .055 - j * .019, .019), 'plastic@2E3034', .001, lm=0, faces='xXyYZ')
    with at(T(0, h / 2 + .004, .018) @ Rx(180 - open_)): cbox((w, h, .008), T(0, h / 2, -.004), BLK, .003); plate(w - .025, h - .035, T(0, h / 2 + .004, .0008), scr, lm=0); tag(0, h * .5, 'property of the long middle', -.0085, w=.001, h=.001) if False else None
def tablet(w=.24, h=.17, scr='scr_nav'):
    cbox((w, h, .012), I4, BLK, .005); plate(w - .028, h - .024, T(0, 0, .0064), scr, lm=0); velcro(-w * .5 + .02, h * .5 - .012, .0062, .018, 0)
def book(w, h, t, title, bg, rot=0):
    """ring-bound checklist lying in the xy plane"""
    with at(Rz(rot)):
        cbox((w, h, t), T(0, 0, t / 2), 'paper@E6DFC8', .001); sticker(0, 0, w * .99, h * .99, lab(title, bg, (30, 32, 36), 'b'), z=t + .0006, d=800, amt=1)
        for i in range(3): lat([(.012 + .0018 * math.cos(math.radians(a)), .0018 * math.sin(math.radians(a))) for a in range(0, 361, 60)], T((i - 1) * w * .3, h / 2, t / 2) @ Ry(90), CHR, seg=14, lm=0)
        for k, c in enumerate(('C8302A', 'E0A030', '3E8A50', '3A6EA8')): cbox((.02, .012, .001), T(w * (-.36 + k * .24), -h / 2 - .005, t * (.8 - k * .2)), 'paper@' + c, 0, lm=0)
def towel(w, h, mat, seed=0, fold=.03):
    """hangs over a rail that runs along x at y = 0"""
    with at(T(0, .0, 0)): drape([(-w / 2, .014), (w / 2, .014)], h, mat, amp=.008, wave=.11, rows=9, seed=seed); drape([(-w / 2, -.014), (w / 2, -.014)], h * .7, mat, amp=.007, wave=.12, rows=7, seed=seed + 3)
    sleeve([(-w / 2, 0, 0), (0, .002, 0), (w / 2, 0, 0)], [(0, .0165), (1, .0165)], mat, seg=12, rings=14, wr=.002, seed=seed)
def bottle(r=.028, h=.15, mat='plastic@4A7EA8~rough=.25', cap='plastic@E8E4D8'): lat([(0, 0), (r * .9, 0), (r, .006), (r, h * .72), (r * .62, h * .86), (r * .62, h * .86), (r * .55, h * .87)], I4, mat, seg=18); cylz(r * .62, h * .14, T(0, 0, h * .86), cap, seg=14, lm=0)
def coil(r, turns, wire, mat, squash=1.0):
    """hank of cable hanging on a hook at the origin"""
    n = 22; tube([((r + .006 * math.sin(i * 1.7)) * math.sin(i / n * 2 * math.pi) * squash, -r * 1.06 + r * math.cos(i / n * 2 * math.pi), .012 + .010 * math.sin(i * .63) + .0012 * (i % 7)) for i in range(n * turns + 1)], wire, mat, sides=6, bend=.03, lm=.4)
    for a in (20, 180, 300): 
        with at(T(math.sin(math.radians(a)) * r * squash, -r * 1.06 + r * math.cos(math.radians(a)), .012) @ Rz(-a)): cbox((.02, wire * 6 + .03, wire * 4 + .022), I4, 'fabric@26282B~scale=.25', .004, lm=0)
def spacesuit():
    """pressure suit on its stand. origin 1.16 m above the deck on the wall plane"""
    SU, SH, OR, GR = 'fabric@E4E0D4', 'fabric@D2CDBE', 'fabric@C2602A', 'rubber'
    cbox((.42, .60, .17), T(0, .19, .06), 'metal_painted@C9C7BC~wear=.5', .03); cbox((.30, .10, .13), T(0, .53, .07), 'metal_painted@C9C7BC~wear=.5', .025)  # life support pack
    sleeve([(0, -.10, .205), (0, .08, .21), (0, .26, .215), (0, .40, .205), (0, .455, .20)], [(0, .178), (.3, .186), (.62, .222), (.86, .19), (1, .135)], SU, folds=5, amp=.007, seg=36, rings=50, flat=.74, wr=.012, seed=1)
    sleeve([(0, -.22, .205), (0, -.14, .205), (0, -.05, .205)], [(0, .172), (.5, .19), (1, .182)], SH, folds=3, amp=.010, seg=32, rings=24, flat=.80, wr=.010, seed=2)
    lat([(.185, 0), (.193, .008), (.193, .026), (.185, .034)], T(0, -.085, .205) @ S(1, 1, .78) @ Rx(-90), CHR, seg=36)
    for sx in (-1, 1):
        sleeve([(sx * .085, -.16, .205), (sx * .112, -.36, .215), (sx * .118, -.50, .232), (sx * .118, -.66, .212), (sx * .118, -.835, .205)], [(0, .108), (.3, .103), (.5, .088), (.72, .092), (1, .078)], SU, folds=13, amp=.010, seg=28, rings=78, wr=.009, seed=3 + sx)
        sleeve([(sx * .114, -.365, .217), (sx * .115, -.415, .222)], [(0, .1065), (1, .102)], OR, seg=28, rings=5, wr=.003, seed=5); sleeve([(sx * .118, -.49, .238), (sx * .118, -.56, .232)], [(0, .094), (.5, .097), (1, .094)], SH, seg=24, rings=8, wr=.004, seed=8)
        pillow((.118, .115, .27), T(sx * .12, -.875, .245), 'rubber', k=3.4, n=9, wr=.003); cbox((.122, .024, .285), T(sx * .12, -.93, .245), 'plastic@3A3C3E', .008); lat([(.081, 0), (.086, .006), (.086, .02), (.081, .026)], T(sx * .118, -.83, .205) @ Rx(-90), CHR, seg=24, lm=0)
        for y in (-.86, -.885): cbox((.124, .014, .10), T(sx * .12, y, .27), 'fabric@3F4A3A', .003, lm=0)
        sleeve([(sx * .175, .375, .205), (sx * .275, .30, .215), (sx * .318, .16, .225), (sx * .328, .05, .255), (sx * .322, -.075, .315)], [(0, .098), (.25, .09), (.55, .072), (.75, .070), (1, .056)], SU, folds=11, amp=.009, seg=24, rings=70, wr=.008, seed=11 + sx)
        sleeve([(sx * .312, .185, .222), (sx * .321, .135, .230)], [(0, .0775), (1, .075)], OR, seg=24, rings=5, wr=.003, seed=6); lat([(.064, 0), (.07, .006), (.07, .022), (.064, .028)], T(sx * .322, -.072, .313) @ Rx(115), 'metal_painted@2E5A94~wear=.4' if sx < 0 else 'metal_painted@A8281C~wear=.4', seg=26)
        with at(T(sx * .322, -.125, .345) @ Rx(28)):
            pillow((.085, .10, .048), I4, SH, k=3.2, n=8, wr=.006, seed=4); pillow((.086, .055, .03), T(0, -.005, .018), 'rubber', k=3.5, n=6, wr=.002)
            for f in range(4): x = -.031 + f * .0205; sleeve([(x, -.035, 0), (x * 1.1, -.075, .008), (x * 1.12, -.105 + abs(f - 1.4) * .008, .026)], [(0, .0122), (.6, .0112), (1, .0092)], 'fabric@6B6E70', folds=4, amp=.0014, seg=10, rings=14, wr=.001, seed=f)
            sleeve([(-sx * .036, .01, .008), (-sx * .062, -.028, .024), (-sx * .058, -.06, .036)], [(0, .0145), (.6, .013), (1, .0105)], 'fabric@6B6E70', folds=4, amp=.0014, seg=10, rings=14, wr=.001, seed=9)
    lat([(.128, 0), (.150, .008), (.152, .03), (.152, .03), (.140, .034), (.140, .034), (.140, .044)], T(0, .445, .20) @ Rx(-90), CHR, seg=40); 
    for a in range(8):
        with at(T(0, .455, .20) @ Ry(a * 45 + 22)): cbox((.03, .022, .012), T(0, 0, .154), 'metal_painted@2E5A94~wear=.5' if a % 4 == 0 else CHR, .003, lm=0)
    H = T(0, .615, .20); lat([(.138, -.128), (.158, -.10), (.170, -.04), (.170, .03), (.150, .09), (.105, .135), (.05, .156), (0, .160)], H @ Rx(-90), 'plastic@E6E2D6~rough=.28', seg=44)
    with at(H @ T(0, .006, .012) @ Rx(-6)):
        sc = S(.98, .74, 1); lat([(.1745 * math.sin(math.radians(a)), .1745 * math.cos(math.radians(a))) for a in range(62, -1, -4)], sc, 'visor', seg=44)
        lat([(.1735 * math.sin(math.radians(62)) + .008 * math.cos(math.radians(a)), .1735 * math.cos(math.radians(62)) + .010 * math.sin(math.radians(a))) for a in range(0, 361, 45)], sc, 'rubber', seg=44)
    for sx in (-1, 1): cylz(.026, .02, H @ T(sx * .160, .0, .015) @ Ry(sx * 90), CHR, seg=18, lm=0); cbox((.03, .05, .05), H @ T(sx * .165, .085, -.0), 'metal_painted@C9C7BC~wear=.5', .008); cylz(.017, .006, H @ T(sx * .166, .085, .025), 'plastic@E8EEF0~rough=.1', seg=14, lm=0)
    with at(T(0, .16, .375)): P = Panel(.21, .15, (60, 62, 64), d=1200, seed=88, t=.06); P.txt(-.055, .064, 'SUIT 02', 4); P.gauge(-.055, .012, .032, 'O2', '', (0, 100), .9); P.toggles(.005, .025, 3, 2, dx=.036, dy=.055); P.rotary(-.06, -.05, 'COOL', ('0', '5', '9'), .009); P.done()
    tube([(-.085, .10, .39), (-.15, .02, .45), (-.235, .06, .40), (-.215, .22, .22), (-.19, .3, .12)], .0135, 'plastic@8E9AA6', sides=10); tube([(.085, .10, .39), (.15, .02, .45), (.235, .06, .40), (.215, .22, .22), (.19, .3, .12)], .0135, 'plastic@3C5A86', sides=10); tube([(.05, .09, .39), (.08, -.05, .43), (.02, -.12, .40), (-.02, -.06, .37)], .006, BLK, sides=8)
    for sx in (-1, 1): 
        tube([(sx * .10, .43, .30), (sx * .115, .33, .372), (sx * .11, .24, .384)], .001, 'fabric@3F4A3A'); a, b = Vector((sx * .125, .405, .305)), Vector((sx * .10, .235, .392)); cbox((.034, (b - a).length * 1.05, .004), frame((a + b) / 2, Vector((-1, 0, .1 * sx)), b - a), 'fabric@3F4A3A', .001)
    sticker(.115, .305, .085, .03, lab(['LARK'], (52, 74, 66), (236, 226, 190)), z=.404, rot=-4); sticker(-.085, .30, .06, .06, lab(['ML', '02'], (40, 52, 78), (236, 226, 190)), z=.398, rot=3)
    for x, y, r_ in ((-.115, -.49, 8), (-.10, -.525, -14), (-.135, -.53, 30)): cbox((.055, .045, .002), T(x, y, .3275) @ Rz(r_), LR.choice(['fabric@8E8A78~scale=.25', 'fabric@B9A98A~scale=.25', 'fabric@7C8790~scale=.25']), .0008, .6)  # the left knee is mostly patch
    cbox((.50, .05, .02), T(0, -.02, .02), 'metal_dark', .004); tube([(-.24, -.02, .03), (-.21, -.02, .30), (0, -.02, .385), (.21, -.02, .30), (.24, -.02, .03)], .0012, CHR, lm=0)
    cbox((.56, .045, .004), T(0, .0, .384), 'fabric@3F4A3A~scale=.25', .001) if False else None
