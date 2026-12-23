"""Port Meridian outdoors: walkway, apron, flame trench, port buildings, vehicles, masts, vegetation (earth_ext.glb). Same coordinates as the hall and the pad."""
import sys; sys.path.insert(0, '/root/w/game/tools/bl'); from earth_lib import *
FAST = 'fast' in sys.argv; random.seed(5); reset(); G = Build('ext'); F = Build('far')
PAN, BRD, WRN = 'concrete_panel', 'concrete_board', 'concrete_worn'; GREY, DK, YEL = 'metal_painted@8E9088~wear=.3', 'metal_painted@34363A~rough=.5', 'metal_painted@D8A21C~wear=.35'; WHT = 'metal_painted@D9D7CC~wear=.25'; OAK = 'wood_oak'
AP = 'concrete_apron~wet=.34'
GLS = 'screen@1a2024~e=.05'; FORM = 'concrete_worn@F6F9FC~streak=0,macro=.4,k=2'; BOARDS = 'concrete_worn@F6FAFF~streak=0,macro=.4,k=1'
# ---------------------------------------------------------------- ground (flame trench cut out: x -6..6, y 176..236)
def slab(m, x0, y0, x1, y1, z=0, n=1, lm=.35, b=G):
    for i in range(n):
        a, c = x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n; b.add(m, [(a, y0, z), (c, y0, z), (c, y1, z), (a, y1, z)], [(0, 1, 2, 3)], '', lm)
slab(AP, -75, 22.6, 75, 176, n=6); slab(AP, -75, 176, -6, 236, n=2); slab(AP, 6, 176, 75, 236, n=2); slab(AP, -75, 236, 75, 262, n=2); slab(AP, 18.6, 16.3, 75, 22.6); slab(AP, 30.9, -10, 75, 16.3); slab('asphalt', -75, -40, 75, -.5, -.02); slab(AP, -75, -.5, -18.5, 22.6)
for a, b in (((-6.4, 176, -8), (-6, 236, .22)), ((6, 176, -8), (6.4, 236, .22)), ((-6.4, 175.6, -8), (6.4, 176, .22))): G.bx(WRN, a, b, ch=.03)
G.add('concrete_worn@8a7f76', [(-6, 176, -8), (6, 176, -8), (6, 236, -8), (-6, 236, -8)], [(0, 1, 2, 3)]); G.add('concrete_worn@8a7f76', [(-6, 236, -8), (6, 236, -8), (6, 262, 0), (-6, 262, 0)], [(0, 1, 2, 3)])
G.add('metal_rust', [(-5.9, 182, -8), (5.9, 182, -8), (5.9, 190, -.8), (-5.9, 190, -.8), (5.9, 198, -8), (-5.9, 198, -8)], [(0, 1, 2, 3), (3, 2, 4, 5)])
for s_ in (-1, 1): G.rail(YEL, [(s_ * 6.2, 176, .22), (s_ * 6.2, 180, .22)]); G.rail(YEL, [(s_ * 6.2, 200, .22), (s_ * 6.2, 236, .22)])
G.rail(YEL, [(-6.2, 175.8, .22), (6.2, 175.8, .22)])
# far land, beach, crawler way
import earth_ground as gnd; gx, gy = gnd.grid(); GX, GY = np.meshgrid(gx, gy); GZ = gnd.height(GX, GY); nx = len(gx); land = lambda x, y: float(gnd.height(np.array([[x]]), np.array([[y]]))[0, 0])
F.add('grass~rough=.92', [(float(a), float(b_), float(c)) for a, b_, c in zip(GX.ravel(), GY.ravel(), GZ.ravel())], [(j * nx + i, j * nx + i + 1, (j + 1) * nx + i + 1, (j + 1) * nx + i) for j in range(len(gy) - 1) for i in range(nx - 1) if not (gx[i] >= -74.5 and gx[i + 1] <= 74.5 and gy[j] >= -39.5 and gy[j + 1] <= 261) and GZ[j:j + 2, i:i + 2].max() > -5.5], '', 0)
# surf: a strip along the waterline carrying its distance from the shore; drawn by createSurf in src/scenes/earth/ground.js
sx, sy = np.arange(60, 380, 3.2), np.arange(-120, 420, 3.2); SX, SY = np.meshgrid(sx, sy); SC = gnd.coast(SX, SY) + 37   # the sea stands 2.6 m below the apron, which puts the waterline 37 m outside coast() = 0
n0 = len(sx); keepq = lambda j, i: -74 < SC[j:j + 2, i:i + 2].min() < 7 and SC[j:j + 2, i:i + 2].max() < 24
W_ = Build('surf'); W_.add('plaster@FFFFFE', [(float(a), float(b_), -2.3) for a, b_ in zip(SX.ravel(), SY.ravel())], [(j * n0 + i, j * n0 + i + 1, (j + 1) * n0 + i + 1, (j + 1) * n0 + i) for j in range(len(sy) - 1) for i in range(n0 - 1) if keepq(j, i)], 'NC_', 0, None)
g_ = W_.g[('plaster@FFFFFE', 'NC_', 0)]; g_[2][:] = [[(float(SC.ravel()[v]) / 100, .5) for v in f] for f in g_[1]]; surf_ = W_.finish()
F.beam('wood_oak@8f8c86', (196, 214, .5), (262, 226, .5), 2.6, .16, lm=0); [F.tube('wood_oak@6f6c66', (196 + 66 * t + s_ * .25, 214 + 12 * t + s_ * 1.2, -5), (196 + 66 * t + s_ * .25, 214 + 12 * t + s_ * 1.2, 1.1), .14, 8, lm=0) for t in [k / 11 for k in range(12)] for s_ in (-1, 1)]
def boat(b, x, y, yaw, m, L=5.5):
    R = Matrix.Rotation(math.radians(yaw), 3, 'Z'); P = lambda a: V((x, y, -2.35)) + R @ V(a); vs = []; st = [(-1, .8), (-.5, 1), (.1, 1), (.6, .72), (.86, .38), (1, .02)]
    for t, w in st: vs += [P((-w * 1.05, t * L, 1.0 + .35 * max(t, 0))), P((-w * .6, t * L * .96, .0)), P((w * .6, t * L * .96, .0)), P((w * 1.05, t * L, 1.0 + .35 * max(t, 0)))]
    b.add(m, vs, [(4 * i + j, 4 * i + j + 1, 4 * i + j + 5, 4 * i + j + 4)[::-1] for i in range(5) for j in range(3)] + [(0, 1, 2, 3)], 'NC_', 0); b.add('wood_oak@a8a49c', [v - V((0, 0, .18)) for i in range(6) for v in (vs[4 * i], vs[4 * i + 3])], [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(5)], 'NC_', 0); b.box(WHT, (1.3, 2.0, 1.5), P((0, -.6, 1.7)), R=R, ch=.06, cls='NC_', lm=0); b.box(GLS, (1.33, 1.6, .5), P((0, -.5, 2.0)), R=R, ch=0, cls='NC_', lm=0); b.tube(WHT, P((0, -1.4, 2.4)), P((0, -1.4, 4.6)), .035, 6, lm=0)
boat(F, 246, 219, 10, 'metal_painted@2F6D73~wear=.3'); boat(F, 252, 228.5, 192, WHT); boat(F, 232, 222, 100, 'metal_painted@8E2B22~wear=.3', 4.2)
# runway 09/27, taxiway, markings and lights south of the hall: gives the plain a purpose from the tower
slab('asphalt', -880, -205, 120, -160, -.03, 8, 0); slab('asphalt@d8d0c4', -60, -160, -37, -40, -.03, 2, 0); slab('asphalt@d8d0c4', -880, -214, 120, -205, -.045, 6, 0); slab('asphalt@d8d0c4', -880, -160, 120, -151, -.045, 6, 0)
mk = lambda a, b_, c, d, m='plaster@E8E6DC~rough=.8': slab(m, a, b_, c, d, -.018, 1, 0, F)
for k in range(12): mk(84, -203.6 + k * 3.6, 112, -201.8 + k * 3.6)
for x in range(-860, 60, 50): mk(x, -182.95, x + 30, -182.05)
mk(-880, -204.2, 120, -203.3); mk(-880, -161.7, 120, -160.8); [mk(20, y, 65, y + 6) for y in (-196, -175)]; mk(-49, -160, -48.4, -40, 'plaster@D8A21C~rough=.8')
for x in range(-880, 121, 40): [F.box('emissive@FFE9C0~e=40', (.35, .35, .3), (x, y, .2), ch=0, cls='NC_', lm=0) for y in (-206, -159)]
for y in range(-150, -40, 16): [F.box('emissive@4A78FF~e=26', (.3, .3, .3), (x, y, .2), ch=0, cls='NC_', lm=0) for x in (-61, -36)]
[F.box('emissive@38FF8A~e=40', (.35, .35, .3), (121, -204 + k * 4.4, .2), ch=0, cls='NC_', lm=0) for k in range(11)]; [F.box(c, (1.2, .5, .5), (40, -214 - k * 4, .5), ch=0, cls='NC_', lm=0) for k, c in enumerate(('emissive@FF3020~e=50', 'emissive@FF3020~e=50', 'emissive@FFF4E0~e=60', 'emissive@FFF4E0~e=60'))]
F.tube('metal_painted@D8A21C~wear=.35', (60, -150, 0), (60, -150, 7), .09, 8, .05, lm=0); F.lathe('fabric@E2632A', [(.45, 0), (.38, 1.1), (.28, 2.3), (.2, 3.2)], (60, -150, 6.8), 14, cls='NC_', lm=0, R=rotm((78, 0, 60)))
for y0, y1 in ((181, 188), (196, 203)): slab('soil@ffe9cf~rough=.95', -480, y0, -75, y1, .0, 6, 0); slab('concrete_worn@8d8478', -75, y0, -30, y1, .012, 1); [G.bx(WRN, (-75, y, -.05), (-30, y + .25, .06), ch=.01) for y in (y0 - .25, y1)]
slab('asphalt', -480, 189.5, -75, 194.5, .0, 4, 0)
# ---------------------------------------------------------------- what a roof looks like from a launch tower
PLANT, MEMB = 'metal_painted@A7ABA8~wear=.25', 'asphalt@d9dcdf~rough=.95'
def fanbox(b, x, y, z, w=2.2, d=2.2, h=1.5, m=None):
    m = m or PLANT; b.box('concrete_worn', (w + .3, d + .3, .16), (x, y, z + .08), ch=.02, cls='NC_', lm=.3); b.box(m, (w, d, h), (x, y, z + .16 + h / 2), ch=.03, cls='NC_', lm=.3); r = min(w, d) * .36
    b.lathe(m, [(r + .08, 0), (r + .08, .22), (r, .22), (r, .02)], (x, y, z + .16 + h), 24, cls='NC_', lm=.2); b.cyl('metal_dark', r, .03, (x, y, z + .17 + h), 20, cls='NC_', lm=.2); [b.box(DK, (r * 1.9, .05, .03), (x, y, z + .36 + h), rot=(0, 0, a), ch=0, cls='NC_', lm=0) for a in (0, 60, 120)]
    [b.box(DK, (w * .8, .02, .05), (x, y - d / 2 - .008, z + .4 + i * .14), ch=0, cls='NC_', lm=0) for i in range(int((h - .4) / .14))]
def duct(b, pts, z, w=.7, h=.5):
    for (x0_, y0_), (x1_, y1_) in zip(pts, pts[1:]):
        b.bx('aluminium@c9ccca~rough=.55', (min(x0_, x1_) - w / 2, min(y0_, y1_) - w / 2, z + .35), (max(x0_, x1_) + w / 2, max(y0_, y1_) + w / 2, z + .35 + h), ch=.02, cls='NC_', lm=.3); L = max(abs(x1_ - x0_), abs(y1_ - y0_)); n = int(L / 1.6)
        for i in range(n + 1): t = i / max(n, 1); x, y = x0_ + (x1_ - x0_) * t, y0_ + (y1_ - y0_) * t; b.box('aluminium@b0b3b1~rough=.5', (w + .08, .06, h + .08) if y0_ != y1_ else (.06, w + .08, h + .08), (x, y, z + .35 + h / 2), ch=0, cls='NC_', lm=0); b.box(DK, (w + .2, w * .5, .33), (x, y, z + .17), ch=0, cls='NC_', lm=0)
def parapet(b, x0, y0, x1, y1, z, h=.55, t=.28, m=None):
    m = m or FORM
    for a, c in (((x0, y0), (x1, y0 + t)), ((x0, y1 - t), (x1, y1)), ((x0, y0 + t), (x0 + t, y1 - t)), ((x1 - t, y0 + t), (x1, y1 - t))): b.bx(m, (*a, z), (*c, z + h), ch=.015, lm=.35); b.bx('aluminium@b9bdbd~rough=.5', (a[0] - .03, a[1] - .03, z + h), (c[0] + .03, c[1] + .03, z + h + .03), ch=0, cls='NC_', lm=.3)
def skylight(b, x, y, z, w, d, lit=1.4):
    b.box(PLANT, (w + .3, d + .3, .4), (x, y, z + .2), ch=.02, cls='NC_', lm=.3); hw, hd = w / 2, d / 2; v = [(x - hw, y - hd, z + .4), (x + hw, y - hd, z + .4), (x + hw, y + hd, z + .4), (x - hw, y + hd, z + .4), (x - hw, y, z + 1.05), (x + hw, y, z + 1.05)]
    b.add(f'emissive@FFE6C8~e={lit}', v, [(0, 1, 5, 4), (2, 3, 4, 5), (1, 2, 5), (3, 0, 4)], 'NC_', 0); n = int(w / .8)
    for i in range(n + 1): q = x - hw + w * i / n; [b.beam(DK, (q, y + s_ * hd, z + .41), (q, y, z + 1.07), .05, .05, lm=0) for s_ in (-1, 1)]
    b.beam(DK, (x - hw, y, z + 1.08), (x + hw, y, z + 1.08), .07, .07, lm=0)
def roof():
    G.bx(MEMB, (-18.9, -.7, 13.0), (19.0, 24.1, 13.04), ch=0, lm=.35); parapet(G, -19.2, -1, 19.3, 24.4, 13.0)
    for y in (4.2, 11, 17.8): [skylight(G, x, y, 13.04, 5.2, 1.7, round(.30 + .22 * (((x * 7 + y * 3) % 5) / 5), 2)) for x in (-13.2, -4.4, 4.4, 13.2)]
    for x, y, w, d, h in ((-9.3, 7.6, 2.6, 2.2, 1.7), (-6.0, 7.6, 2.6, 2.2, 1.7), (8.6, 7.4, 3.4, 2.2, 2.0), (13.4, 14.4, 2.0, 2.0, 1.2), (-14.2, 14.4, 1.8, 1.8, 1.1), (0, 14.3, 2.6, 2.0, 1.5)): fanbox(G, x, y, 13.04, w, d, h)
    duct(G, [(-7.6, 9.4), (-7.6, 14.4), (-1.6, 14.4)], 13.04); duct(G, [(8.6, 8.8), (8.6, 14.4), (1.6, 14.4)], 13.04); duct(G, [(10.6, 7.4), (16.6, 7.4), (16.6, 20.6)], 13.04, .5, .4)
    G.box(FORM, (3.0, 3.4, 2.6), (-16.6, 21.2, 14.3), ch=.03, lm=.35); G.box('metal_painted@5b6b62', (.05, 1.0, 2.1), (-15.08, 21.2, 14.1), ch=.01, cls='NC_', lm=.3); G.box('emissive@FFE6C8~e=14', (.1, .3, .1), (-15.0, 21.2, 15.3), ch=0, cls='NC_', lm=0)
    for x in range(-16, 18, 3): G.tube(PLANT, (x + .8, 22.6, 13.0), (x + .8, 22.6, 13.7), .07, 8, lm=0)
    for i in range(14): G.box('concrete_worn', (.58, .58, .05), (-12.4 + i * .0, 19.6 - i * .66, 13.07), rot=(0, 0, 2 * math.sin(i * 5)), ch=0, cls='NC_', lm=.3)
    G.tube(WHT, (3, 21, 13), (3, 21, 21), .05, 8, .02, lm=0); [G.beam(WHT, (3 - .8 + k * .1, 21, 19 - k * .5), (3 + .8 - k * .1, 21, 19 - k * .5), .03, lm=0) for k in range(4)]; G.lathe(WHT, [(0, 0), (.6, .1), (1.1, .4), (1.08, .43), (.6, .14), (0, .04)], (14.6, 20.4, 14.2), 24, R=rotm((-40, 0, 140)), cls='NC_', lm=0); G.tube(GREY, (14.6, 20.4, 13), (14.6, 20.4, 14.2), .06, 8, lm=0)
# ---------------------------------------------------------------- building skin round the suit room, roofs, facade details
G.bx(PAN, (18.6, 16.3, 0), (26.48, 16.42, 4.2), ch=.01); G.bx(PAN, (28.52, 16.3, 0), (31.05, 16.42, 4.2), ch=.01); G.bx(PAN, (26.48, 16.3, 2.42), (28.52, 16.42, 4.2), ch=.01); G.bx(PAN, (30.9, 8.5, 0), (31.05, 16.42, 4.2), ch=.01); G.bx(FORM, (18.6, 8.4, 3.55), (31.35, 16.75, 4.2), ch=.04); G.bx(MEMB, (18.7, 8.6, 4.2), (31.2, 16.6, 4.23), ch=0, lm=.35); parapet(G, 18.6, 8.4, 31.35, 16.75, 4.2, .4); fanbox(G, 22, 12.6, 4.23, 2, 1.8, 1.2); fanbox(G, 25, 12.6, 4.23, 2, 1.8, 1.2); duct(G, [(26.6, 12.6), (29.6, 12.6), (29.6, 9.6)], 4.23, .5, .4); G.bx(PAN, (18.6, 8.5, 0), (31, 8.66, 4.2), ch=.01)
G.bx(FORM, (-19.2, -1, 12.3), (19.3, 24.4, 13.0), ch=.05); roof()
for x in range(-18, 19, 3): G.bx(BRD, (x - .16, 22.6, 11.9), (x + .16, 24.3, 12.3), ch=.02); 
G.box(WHT, (.5, .34, .26), (30.2, 16.6, 3.1), ch=.02, cls='NC_'); G.box('emissive@FFD9A0~e=16', (.3, .02, .12), (26.1, 16.44, 2.5), ch=0, cls='NC_'); G.box(DK, (.36, .1, .2), (26.1, 16.47, 2.66), ch=.02, cls='NC_')
G.pipe('metal_painted@BDB6A4', [(19.4, 16.5, .1), (19.4, 16.5, 3.5)], .06, 10); G.pipe('metal_painted@BDB6A4', [(18.75, 21.5, 0), (18.75, 21.5, 12.2)], .08, 10); G.box('metal_painted@5b6b62', (.9, .35, 1.6), (22.2, 16.6, .85), ch=.02); G.box('metal_painted@5b6b62', (.6, .3, 1.1), (23.4, 16.58, .6), ch=.02)
# ---------------------------------------------------------------- covered walkway x 25.2..29.8, y 16.4..66
WY1 = 66; G.bx('concrete_floor', (25.3, 16.42, -.1), (29.7, WY1, .1), ch=.02); G.box('concrete_floor', (4.4, 1.6, .02), (27.5, WY1 + .78, .045), rot=(3.6 * -1, 0, 0), ch=0)
for i in range(9):
    y = 18.4 + i * 5.85
    for x, s_ in ((25.55, 1), (29.45, -1)): G.box(BOARDS, (.34, .62, 3.0), (x, y, 1.6), ch=.03, taper=1.0); G.box(FORM, (.5, .8, .3), (x, y, 3.02), ch=.03)
    G.bx(BRD, (24.7, y - .16, 3.12), (30.3, y + .16, 3.42), ch=.02)
    if i < 8:
        yy = y + 2.92; G.box(DK, (1.3, .2, .08), (27.5, yy, 3.36), ch=.015, cls='NC_'); G.box('emissive@FFDDB0~e=12', (1.2, .13, .015), (27.5, yy, 3.315), ch=0, cls='NC_', lm=.2)
        for k in range(20): G.bx(OAK, (25.0 + k * .25, y + .17, 3.40), (25.0 + k * .25 + .2, y + 5.68, 3.44), ch=0, cls='NC_', lm=.6)
G.bx(PAN, (24.6, 16.42, 3.46), (30.4, 67.2, 3.7), ch=.03); G.bx(PAN, (24.6, 16.42, 3.7), (24.75, 67.2, 3.95), ch=.02); G.bx(PAN, (30.25, 16.42, 3.7), (30.4, 67.2, 3.95), ch=.02)
for x in (25.5,): G.rail('metal_painted@A8552A', [(x, 19, .1), (x, 40, .1)], h=1.0, n=2); G.rail('metal_painted@A8552A', [(x, 47, .1), (x, WY1 - 2, .1)], h=1.0, n=2)
G.rail('metal_painted@A8552A', [(29.5, 19, .1), (29.5, WY1 - 2, .1)], h=1.0, n=2)
G.pipe('metal_painted@BDB6A4', [(29.75, 16.8, 3.2), (29.75, 66, 3.2)], .04, 8); G.pipe('metal_painted@BDB6A4', [(29.85, 16.8, 3.1), (29.85, 66, 3.1)], .025, 8); G.pipe('metal_painted@A8341F', [(25.2, 16.8, 3.2), (25.2, 66, 3.2)], .035, 8)
G.box(YEL, (.5, .5, 1.0), (24.7, 68.3, .5), ch=.06, taper=.8); marker('padsign', (24.7, 66.9, 3.0), yaw=180)
G.box(WHT, (.08, .08, 2.6), (31.2, 69, 1.3), ch=.01); G.box(WHT, (1.5, .06, 1.1), (31.2, 69, 2.3), ch=.01); marker('safety', (31.2, 68.965, 2.3), yaw=180)
# planting bed between hall and walkway
G.bx(WRN, (20, 24.5, 0), (24, 60, .42), ch=.03); G.bx('soil', (20.2, 24.7, .42), (23.8, 59.8, .425), ch=0, cls='NC_')
def leaf(b, m, o0, d, L, lean, w, n=6):
    d = V(d); sd = V((-d.y, d.x, 0)); vs = []
    for j in range(n + 1): t = j / n; p = V(o0) + d * (lean * L * t) + V((0, 0, L * 1.2 * t - lean * L * 1.0 * t * t)); ww = w * (math.sin(math.pi * min(1, t * .9 + .08)) ** .7); vs += [p - sd * ww + V((0, 0, ww * .5)), p, p + sd * ww + V((0, 0, ww * .5))]
    fs = [f for j in range(n) for f in ((3 * j, 3 * j + 1, 3 * j + 4, 3 * j + 3), (3 * j + 1, 3 * j + 2, 3 * j + 5, 3 * j + 4))]; b.add(m, vs, fs + [f[::-1] for f in fs], 'NC_', 0)
GRN = ['plastic@4F7E40~rough=.5', 'plastic@6B8C44~rough=.5', 'plastic@43703E~rough=.55', 'plastic@858F48~rough=.6']
for i in range(150):
    x, y = random.uniform(20.4, 23.6), random.uniform(25, 59.5); big = random.random() < .3
    for k in range(9 if big else 14): a = random.uniform(0, 6.28); leaf(G, GRN[(i + k // 5) % 4], (x, y, .42), (math.cos(a), math.sin(a), 0), random.uniform(.7, 1.3) if big else random.uniform(.25, .6), random.uniform(.3, 1), .09 if big else .016, 5 if big else 3)
def palm(b, x, y, h, z=0, seed=0):
    r = random.Random(seed); bx, by = r.uniform(-.9, .9), r.uniform(-.9, .9); P = [V((x + bx * (t ** 2), y + by * (t ** 2), z + h * t)) for t in [i / 9 for i in range(10)]]
    for i in range(9): b.tube('concrete_worn@a08a70', P[i], P[i + 1], .2 - .09 * i / 9 + (.08 if i == 0 else 0), 9, .2 - .09 * (i + 1) / 9, caps=False, lm=0)
    top = P[-1]
    for k in range(20):
        a = k * 2.4 + r.uniform(-.2, .2); d = V((math.cos(a), math.sin(a), 0)); sd = V((-d.y, d.x, 0)); L = r.uniform(2.6, 3.5); up = 1.15 - k * .085; pts = [top + d * (L * t) + V((0, 0, up * L * .55 * t - 1.5 * t * t * (1.2 + k * .03)))for t in [j / 10 for j in range(11)]]; m = GRN[k % 3] if k < 17 else 'plastic@7a6238~rough=.7'; vs = []; fs = []
        for j in range(1, 11):
            for q in (0, .33, .67):
                p = pts[j - 1].lerp(pts[j], q); ln = .75 * math.sin(math.pi * min(1, (j + q) / 11 + .1)) + .12; dr = (pts[j] - pts[j - 1]).normalized()
                for s_ in (-1, 1): n = len(vs); vs += [p - dr * .05, p + dr * .05, p + dr * (.25 * ln + .01) + sd * s_ * ln + V((0, 0, -.5 * ln)), p + dr * (.25 * ln - .01) + sd * s_ * ln + V((0, 0, -.5 * ln))]; fs += [(n, n + 1, n + 2, n + 3), (n + 3, n + 2, n + 1, n)]
        b.add(m, vs, fs, 'NC_', 0); [b.tube('wood_oak@8b8a56', pts[q], pts[q + 5], .024 - .002 * q, 3, .014 - .002 * q, caps=False, lm=0) for q in (0, 5)]
for i, (x, y, h) in enumerate(((21.6, 27, 7), (22.4, 38, 8.5), (21.4, 49, 7.4), (22.6, 58, 9))): palm(G, x, y, h, .4, i)
rp = random.Random(12); n = 0
while n < 40:
    x, y = rp.choice(((rp.uniform(80, 225), rp.uniform(-10, 330)), (rp.uniform(-420, -80), rp.uniform(215, 325)), (rp.uniform(-70, 70), rp.uniform(268, 325)), (rp.uniform(-420, -165), rp.uniform(-120, 170)))); z = land(x, y)
    if -140 < x < -78 and 40 < y < 215 or z < -.1 and gnd.coast(np.array([[x]]), np.array([[y]]))[0, 0] < 12 or z < -.4 or 176 < y < 208 and x < 0 or -600 < x < -440 and 120 < y < 300: continue
    palm(F, x, y, rp.uniform(7, 13), z - .1, 50 + n); n += 1
for a, b in (((78, -60), (84, 300)), ((84, 140), (212, 147)), ((-160, 30), (-154, 181)), ((-154, 150), (-132, 156))): slab('asphalt@d8d0c4', a[0], a[1], b[0], b[1], -.02, 1, 0)
# ---------------------------------------------------------------- apron clutter
def wheel(b, x, y, r=.5, w=.32): b.lathe('rubber', [(r * .55, -w / 2), (r * .93, -w / 2), (r, -w * .32), (r, w * .32), (r * .93, w / 2), (r * .55, w / 2)], (x, y, r), 24, cls='NC_', R=rotm((0, 90, 0))); b.lathe(GREY, [(0, -w * .3), (r * .25, -w * .42), (r * .57, -w * .3), (r * .57, w * .3), (r * .25, w * .42), (0, w * .3)], (x, y, r), 18, cls='NC_', R=rotm((0, 90, 0)))
def tanker(b, x, y, m=WHT):   # drives towards +y
    b.box(DK, (.9, 9.6, .3), (x, y, .85), ch=.02)
    for yy in (3.6, -1.8, -3.0): [wheel(b, x + s_ * 1.02, y + yy) for s_ in (-1, 1)]
    b.box(m, (2.4, 1.9, 1.3), (x, y + 4.0, 1.5), ch=.1); b.box(m, (2.36, 1.7, 1.15), (x, y + 3.9, 2.65), ch=.16, taper=.9); b.box('screen@1a2024~e=.05', (2.0, .02, .75), (x, y + 4.72, 2.68), rot=(8, 0, 0), ch=0, cls='NC_'); [b.box('screen@1a2024~e=.05', (.02, 1.1, .65), (x + s_ * 1.13, y + 3.95, 2.68), rot=(0, -5 * s_, 0), ch=0, cls='NC_') for s_ in (-1, 1)]
    b.box(DK, (2.4, .25, .4), (x, y + 5.0, .8), ch=.05); [b.box('emissive@FFF1D0~e=6', (.3, .03, .2), (x + s_ * .85, y + 4.97, 1.2), ch=0, cls='NC_') for s_ in (-1, 1)]; b.box(DK, (1.2, .03, .45), (x, y + 4.97, 1.35), ch=0, cls='NC_')
    b.lathe('aluminium', [(0, -3.3), (.7, -3.2), (1.05, -2.9), (1.1, -2.7), (1.1, 2.7), (1.05, 2.9), (.7, 3.2), (0, 3.3)], (x, y - .9, 2.2), 40, R=rotm((90, 0, 0))); [b.lathe(GREY, [(1.1, -.06), (1.14, -.05), (1.14, .05), (1.1, .06)], (x, y - .9 + k, 2.2), 40, cls='NC_', R=rotm((90, 0, 0))) for k in (-2.4, -.8, .8, 2.4)]
    b.box(GREY, (.5, 6, .06), (x, y - .9, 3.36), ch=.01, cls='NC_'); [b.box(GREY, (.4, 1.2, .5), (x + s_ * 1.0, y + .7, .75), ch=.04) for s_ in (-1, 1)]; b.sphere('emissive@FF9A30~e=12', .09, (x + .7, y + 3.9, 3.3), 12); b.box(YEL, (2.3, .05, .5), (x, y - 5.0, .9), ch=.01, cls='NC_')
tanker(G, 13.5, 128); tanker(G, 17.8, 125.5, 'metal_painted@C4432A~wear=.25')
def cone(b, x, y): b.box('rubber', (.36, .36, .035), (x, y, .018), ch=.01, cls='NC_'); b.lathe('plastic@D9571E', [(.13, .035), (.03, .62), (0, .62)], (x, y, 0), 18, cls=''); b.lathe('plastic@EDEAE0', [(.098, .24), (.072, .4)], (x, y, 0), 18, cls='NC_')
for x, y in ((10.6, 122), (10.6, 126), (10.6, 130), (10.6, 134), (15.6, 135.6), (20.4, 134), (20.4, 129), (24.2, 72), (33, 74)): cone(G, x, y)
def cart(b, x, y, yaw, m):  # ground support unit on a trailer
    R = Matrix.Rotation(math.radians(yaw), 3, 'Z'); P = lambda a: V((x, y, 0)) + R @ V(a); b.box(m, (1.5, 2.8, 1.3), P((0, 0, 1.15)), R=R, ch=.05); b.box(DK, (1.4, 3.2, .16), P((0, 0, .45)), R=R, ch=.02)
    for i in range(9): b.box(DK, (.02, .9, .05), P((.76, -.6, .75 + i * .085)), R=R @ rotm((0, 30, 0)), ch=0, cls='NC_')
    for sx in (-1, 1):
        for sy in (-1, 1): b.lathe('rubber', [(0, -.1), (.3, -.1), (.32, 0), (.3, .1), (0, .1)], P((sx * .72, sy * 1.0, .32)), 18, cls='NC_', R=R @ rotm((0, 90, 0)))
    b.beam(DK, P((0, 1.6, .45)), P((0, 2.7, .3)), .1); b.box(GREY, (.7, .02, .4), P((-.2, -1.41, 1.35)), R=R, ch=.004, cls='NC_'); b.pipe('rubber', [P((-.3, -1.4, .8)), P((-.4, -1.9, .1)), P((-1.6, -2.6, .05)), P((-3.4, -2.2, .05)), P((-4.4, -3.4, .05))], .05, 8, .5); b.tube('metal_dark', P((.4, .8, 1.8)), P((.4, .8, 2.15)), .05, 10)
cart(G, 34.5, 82, 20, YEL); cart(G, 9.5, 158, -70, YEL); cart(G, -31, 166, 10, 'metal_painted@6d8a96~wear=.3'); cart(G, -34.5, 167, 5, YEL)
for i in range(9): x = -13 + i * 0; 
for x, y, rz in ((15, 168, 0), (18.4, 168.2, 4), (21.8, 168.0, -3), (-29.5, 176, 90), (-29.5, 179.4, 88)): G.prism(WRN, [(-.3, 0), (.3, 0), (.27, .18), (.12, .4), (.09, .82), (-.09, .82), (-.12, .4), (-.27, .18)], 3.2, V((x, y, 0)) + rotm((0, 0, rz)) @ V((-1.6, 0, 0)), R=rotm((0, 0, rz)) @ rotm((90, 0, 90)))
for x, y in ((18, 60), (18, 100), (-8, 80), (34, 110)): G.bx('metal_dark', (x, y, .0), (x + 1.2, y + .6, .006), ch=0, cls='NC_'); [G.bx('metal_painted@55575a', (x + .05 + i * .1, y + .03, .006), (x + .09 + i * .1, y + .57, .014), ch=0, cls='NC_') for i in range(11)]
# crew van by the end of the walkway, light towers, pallets, hose reels, cable ramps, barriers
def van(b, x, y, yaw):
    R = Matrix.Rotation(math.radians(yaw), 3, 'Z'); P = lambda a: V((x, y, 0)) + R @ V(a); prof = [(-2.9, .42), (2.75, .42), (2.95, .7), (2.9, 1.15), (2.1, 1.35), (1.55, 2.25), (1.2, 2.42), (-2.75, 2.45), (-2.95, 2.2), (-3.0, .8)]; Q = R @ Matrix(((0, 0, 1), (1, 0, 0), (0, 1, 0))); b.prism(WHT, prof, 1.96, P((-.98, 0, 0)), R=Q)
    for s_ in (-1, 1):
        b.box('metal_painted@1D3557', (.012, 5.7, .26), P((s_ * .985, -.05, 1.0)), R=R, ch=0, cls='NC_'); b.box('metal_painted@C4432A', (.012, 5.7, .07), P((s_ * .986, -.05, .8)), R=R, ch=0, cls='NC_')
        for y0, w in ((1.1, .85), (.05, 1.0), (-1.1, 1.0), (-2.2, .95)): b.box('screen@1a2024~e=.05', (.014, w, .62), P((s_ * .985, y0, 1.82)), R=R, ch=0, cls='NC_')
        for y0 in (1.9, -1.9): b.lathe('rubber', [(.2, -.12), (.34, -.12), (.37, -.07), (.37, .07), (.34, .12), (.2, .12)], P((s_ * .88, y0, .37)), 22, cls='NC_', R=R @ rotm((0, 90, 0))); b.lathe('aluminium', [(0, -.09), (.2, -.11), (.2, .11), (0, .09)], P((s_ * .88, y0, .37)), 16, cls='NC_', R=R @ rotm((0, 90, 0))); b.lathe(DK, [(.40, -.1), (.46, -.1), (.46, .1), (.40, .1)], P((s_ * .9, y0, .40)), 20, 0, 180, cls='NC_', R=R @ rotm((90, 0, 90)))
        b.box('emissive@FFF1D0~e=9', (.3, .03, .14), P((s_ * .7, 2.93, .88)), R=R, ch=0, cls='NC_', lm=0); b.box('emissive@FF2A18~e=5', (.12, .03, .3), P((s_ * .85, -2.99, 1.2)), R=R, ch=0, cls='NC_', lm=0); b.box(DK, (.05, .16, .22), P((s_ * 1.1, 1.75, 1.6)), R=R, ch=.02, cls='NC_')
    b.add('screen@1a2024~e=.05', [P((-.86, 2.075, 1.42)), P((.86, 2.075, 1.42)), P((.8, 1.6, 2.2)), P((-.8, 1.6, 2.2))], [(0, 1, 2, 3)], 'NC_', 0); b.box(DK, (1.9, .2, .22), P((0, 2.95, .5)), R=R, ch=.04); b.box(DK, (1.9, .2, .22), P((0, -3.0, .5)), R=R, ch=.04); b.box(GREY, (1.5, 3.4, .06), P((0, -.7, 2.52)), R=R, ch=.02, cls='NC_')
van(G, 33.6, 80.5, 38)
def tower_light(b, x, y, yaw):
    R = Matrix.Rotation(math.radians(yaw), 3, 'Z'); P = lambda a: V((x, y, 0)) + R @ V(a); b.box(YEL, (1.0, 1.7, .8), P((0, 0, .85)), R=R, ch=.05); b.box(DK, (.9, 1.9, .12), P((0, 0, .42)), R=R, ch=.02); [b.lathe('rubber', [(0, -.09), (.27, -.09), (.29, 0), (.27, .09), (0, .09)], P((s_ * .58, 0, .29)), 16, cls='NC_', R=R @ rotm((0, 90, 0))) for s_ in (-1, 1)]
    b.tube(GREY, P((0, .5, 1.2)), P((0, .5, 7.2)), .06, 8, .035); b.box(GREY, (1.7, .06, .06), P((0, .5, 7.1)), R=R, ch=0, cls='NC_')
    for i in range(4): b.box(DK, (.36, .16, .3), P((-.63 + i * .42, .62, 7.0)), R=R @ rotm((-24, 0, 0)), ch=.02, cls='NC_', lm=0); b.box('emissive@FFEFD0~e=60', (.3, .015, .24), P((-.63 + i * .42, .705, 6.96)), R=R @ rotm((-24, 0, 0)), ch=0, cls='NC_', lm=0)
tower_light(G, 20.5, 71, 30); tower_light(G, -27.5, 153, -60); tower_light(G, 24, 160, 60)
def pallet(b, x, y, yaw, k=0):
    R = Matrix.Rotation(math.radians(yaw), 3, 'Z'); P = lambda a: V((x, y, 0)) + R @ V(a)
    for i in range(7): b.box('wood_oak@b08a60', (1.2, .1, .022), P((0, -.36 + i * .12, .13)), R=R, ch=0, cls='NC_')
    for i in (-1, 0, 1): b.box('wood_oak@a07c54', (.09, .8, .1), P((i * .52, 0, .06)), R=R, ch=0, cls='NC_')
    q = random.Random(k)
    for i in range(q.randint(2, 4)): w = q.uniform(.35, .55); b.box(q.choice(['plastic@4d5a3a', 'metal_painted@6d8a96', 'plastic@D8D4C6', 'metal_painted@A8552A']), (w, q.uniform(.4, .7), q.uniform(.3, .55)), P((-.32 + (i % 2) * .58, q.uniform(-.06, .06), .38 + (i // 2) * .42)), R=R @ rotm((0, 0, q.uniform(-5, 5))), ch=.025)
for i, (x, y, a) in enumerate(((36.5, 76.5, 12), (38.2, 77.4, -20), (19.0, 74.5, 40), (-30.5, 158, 8), (-32.4, 157.5, 80), (26.5, 121, 15), (20.8, 66.5, 5))): pallet(G, x, y, a, i)
def reel(b, x, y, yaw, m='rubber@6b3a2a'):
    R = Matrix.Rotation(math.radians(yaw), 3, 'Z'); P = lambda a: V((x, y, 0)) + R @ V(a); RR = R @ rotm((0, 90, 0)); [b.lathe(YEL, [(.5, -.02), (.55, -.02), (.55, .02), (.5, .02)], P((s_ * .4, 0, .62)), 28, cls='NC_', R=RR) for s_ in (-1, 1)]; [b.lathe(m, [(.3, -.03), (.36, 0), (.3, .03)], P((-.33 + i * .066, 0, .62)), 24, cls='NC_', R=RR) for i in range(11)]
    for s_ in (-1, 1): b.beam(YEL, P((s_ * .46, -.5, 0)), P((s_ * .46, 0, .62)), .05); b.beam(YEL, P((s_ * .46, .5, 0)), P((s_ * .46, 0, .62)), .05); b.beam(YEL, P((s_ * .46, -.5, .03)), P((s_ * .46, .5, .03)), .05)
    b.pipe(m, [P((0, .3, .4)), P((.1, .8, .04)), P((.8, 1.8, .035)), P((-.4, 2.9, .035)), P((.6, 4.4, .035)), P((0, 6.5, .035))], .033, 8, .5, lm=0)
reel(G, 22.6, 88, 70); reel(G, -12, 166, -30, 'rubber@2f4c5c'); reel(G, 9, 140, 200)
for i in range(16): t = (i + .5) / 16; G.box('rubber' if i % 2 else 'plastic@D8A21C', (.9, .56, .055), (29.5 - t * 14, 96 - t * 7, .028), rot=(0, 0, 26.6), ch=.02, cls='NC_', taper=.82)
for i in range(5): x, y = 9.4 + i * 2.3, 119.6 + (i % 2) * .15; G.box('plastic@C4432A' if i % 2 else 'plastic@EDEAE0', (2.0, .34, .82), (x, y, .41), rot=(0, 0, random.uniform(-3, 3)), ch=.06, taper=.72)
# trench drain across the apron, hydrants
for y in (74, 146): G.bx('metal_dark', (-70, y, 0), (70, y + .3, .004), ch=0, cls='NC_'); G.bx('metal_painted@55575a', (-70, y + .04, .004), (70, y + .26, .012), ch=0, cls='NC_')
for x, y in ((24, 100), (24, 150)): G.cyl('metal_painted@A8341F', .13, .7, (x, y, 0), 18, ch=.03); G.sphere('metal_painted@A8341F', .14, (x, y, .7), 14); G.tube('metal_painted@A8341F', (x - .24, y, .5), (x + .24, y, .5), .06, 12); G.box('metal_painted@A8341F', (.34, .34, .06), (x, y, .03), ch=.01)
# pipe rack from the propellant farm to the pad (east side)
for k, (m, r, z) in enumerate((('plaster@F2F5F7~rough=.8', .22, 1.6), ('metal_painted@C4B48A', .14, 1.55), ('metal_painted@4C7FA0', .1, 1.5), (GREY, .12, 1.5))): G.pipe(m, [(70, 214 + k * .55, z), (13 + k * .5, 214 + k * .55, z), (13 + k * .5, 200, z), (11, 200 - k * .5, z), (10.6, 198.6 - k * .5, 6)], r, 12, .5)
for i in range(15): x = 14 + i * 4; G.box(GREY, (.16, 2.4, .16), (x, 214.8, 1.32), ch=.01, cls='NC_'); [G.beam(GREY, (x, 214.8 + s_, 0), (x, 214.8 + s_, 1.3), .14) for s_ in (-1, 1)]; G.box(WRN, (.5, 2.8, .16), (x, 214.8, .08), ch=.02)
# ---------------------------------------------------------------- landside: baggage hall, forecourt, car park, road traffic
LINE, KERB, PAVE = 'plaster@DAD8CC~rough=.8', 'concrete_worn@F4F6F8', 'concrete_floor@F2F4F6'
SHINY = ['metal_painted@C9CCCC~rough=.3,wear=0', 'metal_painted@2A3440~rough=.3,wear=0', 'metal_painted@8E2B22~rough=.3,wear=0', 'metal_painted@E8E8E4~rough=.3,wear=0', 'metal_painted@3F5F78~rough=.3,wear=0', 'metal_painted@5D6B4C~rough=.3,wear=0', 'metal_painted@B9A98A~rough=.3,wear=0', 'metal_painted@23272B~rough=.3,wear=0']
def car(b, x, y, yaw, m, z=-.02, lights=0, kind=0):
    R = Matrix.Rotation(math.radians(yaw), 3, 'Z'); P = lambda a: V((x, y, z)) + R @ V(a); Q = R @ Matrix(((0, 0, 1), (1, 0, 0), (0, 1, 0))); L = 2.1 + .25 * kind
    body = [(-L, .34), (-L + .1, .22), (L - .1, .22), (L, .40), (L - .06, .66), (L - 1.05, .86), (-L + .55, .92), (-L + .02, .84)]; b.prism(m, body, 1.76, P((-.88, 0, 0)), R=Q, cls='NC_', lm=0)
    roof_ = [(L - 1.05, .86), (L - 1.85, 1.38 + .22 * kind), (-L + .95 - .6 * kind, 1.42 + .24 * kind), (-L + .28 - .2 * kind, .92)]; b.prism(GLS, roof_, 1.56, P((-.78, 0, 0)), R=Q, cls='NC_', lm=0); b.box(m, (1.42, (2 * L - 2.8 + .6 * kind), .05), P((0, -.45 - .3 * kind, 1.42 + .23 * kind)), R=R, ch=.02, cls='NC_', lm=0)
    for s_ in (-1, 1):
        b.beam(m, P((s_ * .77, -.35, .9)), P((s_ * .74, -.35, 1.42 + .2 * kind)), .06, .12, lm=0)
        for yy in (L - .78, -L + .82): b.lathe('rubber', [(0, -.1), (.30, -.1), (.32, 0), (.30, .1), (0, .1)], P((s_ * .80, yy, .32)), 12, cls='NC_', R=R @ rotm((0, 90, 0)), lm=0)
        b.box('emissive@FFF1D8~e=18' if lights else 'plastic@d8dadb~rough=.2', (.34, .03, .12), P((s_ * .62, L - .02, .58)), R=R, ch=0, cls='NC_', lm=0); b.box('emissive@FF2A18~e=7' if lights else 'plastic@7a1a14~rough=.3', (.3, .03, .11), P((s_ * .64, -L + .0, .72)), R=R, ch=0, cls='NC_', lm=0)
def bus(b, x, y, yaw, m=WHT):
    R = Matrix.Rotation(math.radians(yaw), 3, 'Z'); P = lambda a: V((x, y, -.02)) + R @ V(a); b.box(m, (2.5, 11, 2.7), P((0, 0, 1.75)), R=R, ch=.12, cls='', lm=0); b.box('metal_painted@1D3557', (2.52, 10.9, .3), P((0, 0, .95)), R=R, ch=0, cls='NC_', lm=0); b.box(PLANT, (1.7, 2.6, .28), P((0, -2, 3.2)), R=R, ch=.05, cls='NC_', lm=0)
    for s_ in (-1, 1):
        [b.box('emissive@FFE6C8~e=.9' if i % 3 else GLS, (.02, 1.5, .9), P((s_ * 1.255, -4.5 + i * 1.62, 2.1)), R=R, ch=0, cls='NC_', lm=0) for i in range(6)]; [b.lathe('rubber', [(0, -.14), (.46, -.14), (.48, 0), (.46, .14), (0, .14)], P((s_ * 1.14, yy, .48)), 16, cls='NC_', R=R @ rotm((0, 90, 0)), lm=0) for yy in (3.6, -3.2)]
    b.box(GLS, (2.2, .02, 1.3), P((0, 5.51, 1.95)), R=R, ch=0, cls='NC_', lm=0)
def post(b, x, y, h=8, arm=1.6, yaw=0):
    R = Matrix.Rotation(math.radians(yaw), 3, 'Z'); b.tube(GREY, (x, y, 0), (x, y, h), .09, 8, .05, lm=0); q = V((x, y, h)) + R @ V((arm, 0, .25)); b.tube(GREY, (x, y, h - .05), q, .045, 6, lm=0); b.box(DK, (.7, .26, .1), q, R=R, ch=0, cls='NC_', lm=0); b.box('emissive@FFE7C4~e=30', (.56, .18, .02), q - V((0, 0, .06)), R=R, ch=0, cls='NC_', lm=0)
rc = random.Random(31)
# baggage hall west of the terminal, closed off by the fence line
G.bx(FORM, (-37, -7, 0), (-19.3, 13.6, 6.2), ch=.03, lm=.4); G.bx(MEMB, (-36.8, -6.8, 6.2), (-19.5, 13.4, 6.23), ch=0, lm=.35); parapet(G, -37, -7, -19.3, 13.6, 6.2, .5); [skylight(G, x, y, 6.23, 4.2, 1.5, .28) for x in (-32.5, -24) for y in (-2.5, 8.5)]; [fanbox(G, x, 3, 6.23, 2.4, 2, 1.4) for x in (-33.5, -30, -23)]; duct(G, [(-28.4, 3), (-24.6, 3)], 6.23)
for x in (-34, -29.6, -25.2): G.bx('metal_painted@8d9a9c~wear=.3', (x, 13.6, 0), (x + 3.4, 13.7, 4.1), ch=0, cls='NC_', lm=.4); [G.bx('metal_painted@8d9a9c~wear=.3', (x, 13.7, .2 + k * .32), (x + 3.4, 13.74, .34 + k * .32), ch=0, cls='NC_', lm=.3) for k in range(12)]; G.box('emissive@FFE7C4~e=20', (.5, .16, .1), (x + 1.7, 13.85, 4.5), ch=0, cls='NC_', lm=0)
# forecourt canopy, pavement, crossings, islands
F.bx(PAVE, (-19, -5.2, -.03), (34, -.5, .12), ch=.02, lm=0); F.bx(FORM, (-14, -7.6, 3.9), (16, -.9, 4.25), ch=.04, lm=0); [F.cyl('plaster@E9EDEE~rough=.6', .16, 3.9, (x, -6.6, 0), 16, lm=0) for x in range(-12, 16, 5)]; [F.box('emissive@FFE7C4~e=12', (3, .16, .03), (x, -4.2, 3.88), ch=0, cls='NC_', lm=0) for x in range(-10, 16, 5)]
def bay(x0, x1, y, d, seed): # a double row of marked bays, three cars in four
    q = random.Random(seed); n = int((x1 - x0) / 2.6)
    for i in range(n + 1): x = x0 + i * 2.6; slab(LINE, x - .05, y - d, x + .05, y + d, -.012, 1, 0, F)
    slab(LINE, x0, y - .05, x0 + n * 2.6, y + .05, -.012, 1, 0, F)
    for i in range(n):
        for s_ in (-1, 1):
            if q.random() < .72: car(F, x0 + 1.3 + i * 2.6 + q.uniform(-.12, .12), y + s_ * (d / 2 + q.uniform(-.15, .25)), (0 if s_ < 0 else 180) + (180 if q.random() < .25 else 0) + q.uniform(-2.5, 2.5), q.choice(SHINY), kind=q.random() < .4)
bay(-24, 30, -16.8, 5.2, 3); bay(-24, 30, -32.2, 5.2, 5); bay(40, 70, -16.8, 5.2, 9); bay(40, 70, -32.2, 5.2, 13)
for x0, x1 in ((-25.4, 31.4), (38.6, 71.4)):
    for y in (-10.8, -22.8, -26.2, -38.2): F.bx(KERB, (x0, y - .5, -.03), (x1, y + .5, .10), ch=.02, lm=0); F.bx('grass~rough=.92', (x0 + .15, y - .35, .1), (x1 - .15, y + .35, .115), ch=0, cls='NC_', lm=0)
[post(F, x, y, 8, 1.6, a) for x in (-20, -4, 12, 28, 44, 60) for y, a in ((-24.5, 90), (-39.2, 90))]; [post(F, x, -9.2, 8, 1.6, 90) for x in (-16, 0, 16, 34)]
bus(F, -6, -8.6, -90); bus(F, 9, -8.7, -90, 'metal_painted@B9562B'); [car(F, x, -8.4 - .2 * (i % 2), -90, SHINY[(i * 3) % 8], lights=i % 2) for i, x in enumerate((20, 26.5, 33))]
for x in range(-72, 74, 6): slab(LINE, x, -40.1, x + 3, -39.98, -.012, 1, 0, F)
for i in range(7): slab(LINE, 1.2 + i * .9, -7.6, 1.7 + i * .9, -5.3, -.012, 1, 0, F)
# perimeter road: centre line, lamps, the morning shift driving in
for y in range(-56, 300, 7): slab(LINE, 80.9, y, 81.05, y + 3, -.012, 1, 0, F)
for y in range(-50, 300, 32): post(F, 85.2, y, 8, 1.8, 180)
for i, (y, d) in enumerate(((-44, 1), (-31, 1), (4, -1), (38, 1), (70, 1), (82, 1), (118, -1), (171, 1), (214, -1))): car(F, 81 + (1.6 if d > 0 else -1.6), y, 0 if d > 0 else 180, SHINY[(i * 5 + 1) % 8], lights=1, kind=i % 2)
# ground crew stands: service trucks, containers, dollies in the lee of the control bunker and along the fence
def truck(b, x, y, yaw, m, box_='metal_painted@D9D7CC~wear=.25'):
    R = Matrix.Rotation(math.radians(yaw), 3, 'Z'); P = lambda a: V((x, y, 0)) + R @ V(a); b.box(DK, (.9, 6.6, .25), P((0, 0, .72)), R=R, ch=0, cls='NC_', lm=0); b.box(m, (2.2, 1.7, 1.5), P((0, 2.5, 1.55)), R=R, ch=.12, lm=0); b.box(GLS, (2.0, .03, .7), P((0, 3.36, 1.9)), R=R, ch=0, cls='NC_', lm=0); b.box(GLS, (2.22, .9, .6), P((0, 2.7, 1.9)), R=R, ch=0, cls='NC_', lm=0); b.box(box_, (2.3, 4.4, 2.1), P((0, -.9, 1.95)), R=R, ch=.04, lm=0); b.box(YEL, (2.32, 4.3, .18), P((0, -.9, 1.1)), R=R, ch=0, cls='NC_', lm=0)
    for s_ in (-1, 1): [b.lathe('rubber', [(0, -.13), (.42, -.13), (.44, 0), (.42, .13), (0, .13)], P((s_ * 1.0, yy, .44)), 14, cls='NC_', R=R @ rotm((0, 90, 0)), lm=0) for yy in (2.4, -2.1)]
    b.sphere('emissive@FF9A30~e=12', .09, P((.6, 2.5, 2.4)), 8, lm=0)
for x, y, a, m in ((52, 56, 90, WHT), (52, 60.5, 88, 'metal_painted@B9562B'), (52, 65, 92, WHT), (58, 50, 90, YEL), (66.5, 49.6, 88, WHT), (44, 128, 14, 'metal_painted@3F5F78'), (57, 176, -80, WHT)): truck(G, x, y, a, m)
for i, (x, y, z, a, m) in enumerate(((66, 74, 0, 0, '3F5F78'), (66, 80.6, 0, 1, 'B9562B'), (66, 77.2, 2.45, -1, '8d9a9c'), (69, 74.2, 0, 1, '8d9a9c'), (69, 81, 0, 0, '6d3a2a'), (66, 96, 0, 2, '5D6B4C'), (69, 95.8, 0, -1, 'B9562B'))): G.box(f'metal_painted@{m}~wear=.4', (2.44, 6.06, 2.44), (x, y, z + 1.24), rot=(0, 0, a), ch=.03, lm=.3); [G.box(f'metal_painted@{m}~wear=.4', (2.5, .05, 2.2), (x, y - 2.7 + k * .45, z + 1.24), rot=(0, 0, a), ch=0, cls='NC_', lm=0) for k in range(13)]
# two crew jets on the east stands
def jet(b, x, y, yaw, stripe):
    R = Matrix.Rotation(math.radians(yaw), 3, 'Z'); P = lambda a: V((x, y, 0)) + R @ V(a); W = 'metal_painted@E9E7DF~rough=.3,wear=0'; prof = [(0, 8.2), (.28, 7.9), (.62, 7.0), (.92, 5.6), (1.05, 4.0), (1.05, -3.2), (.86, -5.4), (.5, -7.2), (.16, -8.4), (0, -8.5)]; b.lathe(W, prof[::-1], P((0, 0, 1.95)), 28, R=R @ rotm((-90, 0, 0)), lm=0); b.lathe(stripe, [(1.056, -3.4), (1.057, 4.2)], P((0, 0, 1.95)), 28, -14, 6, cls='NC_', R=R @ rotm((-90, 0, 0)), lm=0); b.lathe(stripe, [(1.056, -3.4), (1.057, 4.2)], P((0, 0, 1.95)), 28, 174, 194, cls='NC_', R=R @ rotm((-90, 0, 0)), lm=0)
    M = R @ Matrix(((0, 0, 1), (1, 0, 0), (0, 1, 0)))
    for s_ in (-1, 1):
        o = [(s_ * .6, 1.6), (s_ * 7.6, -1.6), (s_ * 7.7, -2.5), (s_ * .6, -1.9)]; o = o if s_ < 0 else o[::-1]; b.prism(W, o, .16, P((0, 0, 1.35)), R=R, cls='NC_', lm=0); b.box(stripe, (.12, 1.0, .9), P((s_ * 7.65, -2.1, 1.85)), R=R @ rotm((0, s_ * 12, 0)), ch=.02, cls='NC_', lm=0); h = [(s_ * .1, -6.9), (s_ * 3.0, -8.4), (s_ * 3.0, -9.1), (s_ * .1, -8.7)]; h = h if s_ < 0 else h[::-1]; b.prism(W, h, .1, P((0, 0, 4.7)), R=R, cls='NC_', lm=0)
        b.lathe(W, [(.36, 1.3), (.5, .9), (.54, 0), (.4, -1.5), (.3, -1.7)], P((s_ * 1.6, -4.0, 2.35)), 20, cls='NC_', R=R @ rotm((-90, 0, 0)), lm=0); b.lathe(DK, [(0, 1.0), (.4, 1.15)], P((s_ * 1.6, -4.0, 2.35)), 20, cls='NC_', R=R @ rotm((-90, 0, 0)), lm=0); b.box(W, (.7, 1.6, .16), P((s_ * 1.1, -4.0, 2.3)), R=R, ch=.02, cls='NC_', lm=0)
        [b.lathe(GLS, [(0, 0), (.15, 0)], P((s_ * 1.05, 3.4 - k * .95, 2.2)), 12, cls='NC_', R=R @ rotm((0, s_ * 90, 0)), lm=0) for k in range(6)]; b.tube(GREY, P((s_ * 1.7, -1.2, .3)), P((s_ * 1.6, -1.2, 1.4)), .06, 8, lm=0); b.lathe('rubber', [(0, -.1), (.3, -.1), (.32, 0), (.3, .1), (0, .1)], P((s_ * 1.7, -1.2, .32)), 14, cls='NC_', R=R @ rotm((0, 90, 0)), lm=0)
    b.prism(stripe, [(-6.2, 2.6), (-8.6, 4.8), (-9.4, 4.8), (-8.4, 2.3)][::-1], .16, P((-.08, 0, 0)), R=M, cls='NC_', lm=0); b.lathe(GLS, [(1.0, 5.2), (.84, 6.3)], P((0, 0, 1.98)), 16, 35, 145, cls='NC_', R=R @ rotm((-90, 0, 180)), lm=0); b.tube(GREY, P((0, 5.6, .3)), P((0, 5.6, 1.2)), .05, 8, lm=0); b.lathe('rubber', [(0, -.08), (.22, -.08), (.24, 0), (.22, .08), (0, .08)], P((0, 5.6, .24)), 12, cls='NC_', R=R @ rotm((0, 90, 0)), lm=0); b.box('plaster', (1.6, 13, 3), P((0, 0, 1.5)), R=R, ch=0, cls='COL_')
jet(G, 55, 88, 62, 'metal_painted@1D3557~rough=.34,wear=0'); jet(G, 56, 108, 58, 'metal_painted@B9562B~rough=.34,wear=0')
for x, y, r in ((55, 88, 11), (56, 108, 11)): G.ring(LINE, r, r + .16, .012, (x, y, 0), 48, h=.001, lm=0)
# tank farm in the north-east corner: horizontal cryo tanks, vaporisers, bund, catwalk
G.bx(WRN, (52, 238, 0), (72, 238.3, 1.1), ch=.02); G.bx(WRN, (52, 256, 0), (72, 256.3, 1.1), ch=.02); G.bx(WRN, (52, 238.3, 0), (52.3, 256, 1.1), ch=.02)
for i in range(4): x = 55.2 + i * 4.4; G.lathe('plaster@F2F5F7~rough=.8' if i % 2 else 'metal_painted@DAD7CB~wear=.2', [(0, -7.2), (.9, -7.0), (1.5, -6.4), (1.65, -5.8), (1.65, 5.8), (1.5, 6.4), (.9, 7.0), (0, 7.2)], (x, 247, 2.7), 28, R=rotm((90, 0, 0)), lm=.3); [G.box(WRN, (2.6, .5, 1.3), (x, y, .65), ch=.03, lm=.3) for y in (242.6, 251.4)]; G.pipe('metal_painted@4C7FA0', [(x, 240.2, 2.7), (x, 239.2, 2.7), (x, 239.2, 1.2), (53, 239.2, 1.2)], .1, 8, .3, lm=0)
G.beam(GREY, (53.5, 247, 4.6), (70, 247, 4.6), 1.0, .06, lm=0); G.rail(YEL, [(53.5, 246.5, 4.63), (70, 246.5, 4.63)], lm=0)
# ---------------------------------------------------------------- flood masts, lightning masts, spheres, water tower
def lattice(b, m, x, y, h, w0, w1, n, r=.07, z0=0):
    cs = [(-1, -1), (1, -1), (1, 1), (-1, 1)]; W = lambda t: (w0 + (w1 - w0) * t) / 2
    for i in range(n):
        t0, t1 = i / n, (i + 1) / n
        for k in range(4): a, c = cs[k], cs[(k + 1) % 4]; p = lambda q, t: (x + q[0] * W(t), y + q[1] * W(t), z0 + h * t); b.tube(m, p(a, t0), p(a, t1), r, 6, caps=False, lm=0); b.tube(m, p(a, t0), p(c, t1), r * .6, 5, caps=False, lm=0); b.tube(m, p(a, t1), p(c, t1), r * .6, 5, caps=False, lm=0)
nf = 0
for x, y in ((36, 92), (-36, 92), (37, 152), (-46, 152), (40, 228), (-46, 232)):
    lattice(G, GREY, x, y, 26, 1.6, .7, 12, .05); G.box(WRN, (2.4, 2.4, .5), (x, y, .25), ch=.05); G.box(DK, (4.2, .5, 2.4), (x, y, 27), ch=.03, cls='NC_', lm=0); tx = V((-x, 190 - y, -10)).normalized(); R = V((tx.x, tx.y, tx.z)).to_track_quat('Y', 'Z').to_matrix()
    for i in range(5):
        for j in range(2): p = V((x, y, 26.5 + j * 1.1)) + R @ V((-1.6 + i * .8, .35, 0)); G.box(DK, (.62, .3, .5), p, R=R, ch=.04, cls='NC_', lm=0); G.box('emissive@FFF0D2~e=60', (.52, .02, .4), p + R @ V((0, .16, 0)), R=R, ch=0, cls='NC_', lm=0)
    marker(f'flood{nf}', (x, y, 27)); nf += 1
LM = [(-52, 150), (52, 150), (52, 236), (-52, 236)]
for x, y in LM: lattice(G, WHT, x, y, 118, 5, 1.0, 26, .13); G.box(WRN, (7, 7, .7), (x, y, .35), ch=.06); G.tube(WHT, (x, y, 118), (x, y, 134), .09, 8, .03, lm=0)
for a, b in zip(LM, LM[1:] + LM[:1]): G.cable(DK, (*a, 124), (*b, 124), 5, .03, 14, 4, lm=0)
for x, y in ((76, 226), (76, 250)):
    G.sphere('metal_painted@E9E6DC~wear=.1', 9, (x + 8, y, 12), 48, lm=.3); [G.tube(GREY, (x + 8 + 8.2 * math.cos(t), y + 8.2 * math.sin(t), 0), (x + 8 + 8.2 * math.cos(t), y + 8.2 * math.sin(t), 10), .28, 10, lm=.3) for t in [k * math.pi / 5 for k in range(10)]]; G.lathe('metal_painted@1D3557', [(9.02, -.6), (9.03, 0), (9.02, .6)], (x + 8, y, 12), 48, cls='NC_', lm=.3)
x, y = -78, 236; G.lathe(WHT, [(0, 44), (5, 45), (8, 48), (8.4, 51), (7.4, 55), (4, 57.6), (0, 58.4)], (x, y, 0), 48, lm=.3); G.lathe(WHT, [(2.4, 0), (1.9, 6), (1.9, 40), (3.2, 44.6)], (x, y, 0), 32, lm=.3); G.lathe('metal_painted@C4432A', [(8.43, 50.2), (8.45, 51), (8.3, 52)], (x, y, 0), 48, cls='NC_', lm=.3)
# ---------------------------------------------------------------- buildings
def hangar(b, x, y, w, d, h, m=WHT, door='metal_painted@6f8790', face=1):  # doors towards +x (face 1)
    b.bx(PAN, (x - d / 2, y - w / 2, 0), (x + d / 2, y + w / 2, h * .22), ch=.05, lm=.4); b.bx(m, (x - d / 2 + .1, y - w / 2 + .1, h * .22), (x + d / 2 - .1, y + w / 2 - .1, h), ch=.05, lm=.4); n = int(w / 2)
    for i in range(n + 1): b.bx(m, (x + d / 2 - .12, y - w / 2 + i * w / n - .1, h * .22), (x + d / 2 + .06, y - w / 2 + i * w / n + .1, h), ch=0, cls='NC_', lm=.3)
    for i in range(int(d / 2) + 1): b.bx(m, (x - d / 2 + i * 2 - .1, y - w / 2 - .06, h * .22), (x - d / 2 + i * 2 + .1, y - w / 2 + .12, h), ch=0, cls='NC_', lm=.3)
    k = 6; dw = w * .74 / k
    for i in range(k): b.bx(door, (x + d / 2 + .05 + .12 * (i % 2), y - w * .37 + i * dw, 0), (x + d / 2 + .15 + .12 * (i % 2), y - w * .37 + (i + 1) * dw, h * .8), ch=.02, lm=.4); [b.bx(DK if j == 3 else door, (x + d / 2 + .14 + .12 * (i % 2), y - w * .37 + i * dw + .2, h * .8 * j / 5 - .08), (x + d / 2 + .22 + .12 * (i % 2), y - w * .37 + (i + 1) * dw - .2, h * .8 * j / 5 + .08), ch=0, cls='NC_', lm=.3) for j in range(1, 5)]
    b.bx('metal_dark', (x + d / 2, y - w * .39, h * .8), (x + d / 2 + .5, y + w * .39, h * .83), ch=.03, lm=.3); b.bx(m, (x - d / 2 - .3, y - w / 2 - .3, h), (x + d / 2 + .3, y + w / 2 + .3, h + .6), ch=.05, lm=.3)
    for i in range(int(w / 6)): b.box('metal_painted@8d9088', (1.6, 1.6, 1.2), (x, y - w / 2 + 3 + i * 6, h + 1.1), ch=.05, cls='NC_', lm=.3)
    for i in range(3): b.box('emissive@FFD9A0~e=30', (.12, .7, .2), (x + d / 2 + .62, y - w * .3 + i * w * .3, h * .86), ch=0, cls='NC_', lm=0)
hangar(G, -104, 62, 44, 40, 20); hangar(G, -104, 112, 44, 40, 20, 'metal_painted@B9B4A4~wear=.3', 'metal_painted@A8552A'); marker('hangarsign', (-83.4, 62, 18.2), yaw=-90)
# assembly building, 118 m
vx, vy = -520, 236; G.bx(WHT, (vx - 60, vy - 70, 0), (vx + 60, vy + 50, 118), ch=.4, lm=.12); G.bx(PAN, (vx - 75, vy - 100, 0), (vx + 62, vy - 70, 42), ch=.4, lm=.12)
for y0 in (vy - 52, vy + 2): G.bx('metal_painted@4c555c', (vx + 60, y0, 0), (vx + 60.8, y0 + 30, 104), ch=.1, lm=.12); [G.bx('metal_painted@6b757c', (vx + 60.8, y0, 6 + k * 9), (vx + 61.2, y0 + 30, 6.8 + k * 9), ch=0, cls='NC_', lm=.1) for k in range(11)]
for k in range(12): G.bx('metal_painted@B9BBB4', (vx + 60, vy - 70 + k * 10.4, 0), (vx + 60.5, vy - 69 + k * 10.4, 118), ch=0, cls='NC_', lm=.1)
G.bx('metal_painted@1D3557', (vx + 60.1, vy - 70, 106), (vx + 60.9, vy + 50, 112), ch=0, cls='NC_', lm=.1); marker('vabsign', (vx + 61.4, vy - 14, 70), yaw=-90)
# launch control bunker and sheds east/north, perimeter fence, antenna dish
BX, BY = 48, 26; G.bx(BRD, (BX, BY, 0), (BX + 20, BY + 20, 5.5), ch=.06, lm=.5); G.bx(BRD, (BX - 2, BY - 2, 5.5), (BX + 22, BY + 22, 6.3), ch=.06, lm=.5); [G.bx('screen@FFD9A0~e=1.1' if i in (1, 2, 4) else 'screen@20303a~e=.25', (BX - .04, BY + 1.5 + i * 3, 2.6), (BX, BY + 3.9 + i * 3, 4.4), ch=0, cls='NC_', lm=.3) for i in range(6)]; [G.bx(BRD, (BX - .6, BY + 1 + i * 3, 0), (BX, BY + 1.4 + i * 3, 5.5), ch=.03, lm=.4) for i in range(7)]
G.lathe(WHT, [(0, 0), (1.6, .25), (3.2, 1.0), (4.4, 2.1), (4.36, 2.16), (3.1, 1.1), (1.5, .33), (0, .08)], (BX + 10, BY + 10, 9), 40, R=rotm((-48, 0, -30)), lm=.4); G.tube(GREY, (BX + 10, BY + 10, 6.3), (BX + 10, BY + 10, 9), .5, 14); G.box('metal_painted@8d9088', (3, 2.4, 1.6), (BX + 16, BY + 4, 7.1), ch=.05)
for i in range(74):
    for x in (74,): y = -8 + i * 3.6; G.tube(GREY, (x, y, 0), (x, y, 2.5), .035, 6, lm=0) if y < 258 else None
for z in (.1, 1.25, 2.45): G.tube(GREY, (74, -8, z), (74, 258, z), .02, 5, lm=0)
for x in (-74.5, 74.6): G.bx('plaster', (x - .3, -8, -1), (x + .3, 262, 4), ch=0, cls='COL_')
G.bx('plaster', (-75, 261, -1), (75, 262, 4), ch=0, cls='COL_'); G.bx('plaster', (31, -9, -1), (75, -8, 4), ch=0, cls='COL_'); G.bx('plaster', (-75, 14, -1), (-18.5, 15, 4), ch=0, cls='COL_')
marker('walk_end', (27.5, WY1, .1), yaw=0)
if 'geo' not in sys.argv: pass
g = G.finish(); f = F.finish(); dawn(); cast_albedo()
if 'prev' in sys.argv: preview('/tmp/ee1.jpg', (27.5, 20, 1.7), (20, 100, 6), 20, 700, 400, 18); preview('/tmp/ee2.jpg', (22, 78, 1.7), (-20, 180, 14), 20, 800, 450, 18); raise SystemExit
bpy.ops.mesh.primitive_cube_add(location=(0, 11, 6)); hb = bpy.context.object; hb.scale = (18.5, 11.3, 6.3); hb.name = 'COL_tmp_no'  # stand-in for hall mass (hidden in bake by COL_ rule, so give it another name)
hb.name = 'OCC'; hb.data.materials.append(mat('concrete_worn'))
staged({'earth_ext': (bakeable(g), 1536, 7, 3, dawn, True, None)}, 'earth_ext')
bpy.data.objects.remove(hb); export('earth_ext')
