"""Launch pad: tower with cage lift, access arm, launch table (earth_pad.glb) and the 90 m vehicle with MV Perihelion on top (earth_rocket.glb).
Rocket axis (0,190), base z=9, hatch z=78 facing west. Tower centre (-20.5,190), 9 x 9 m. Lift shaft centre (-20.5,187.2)."""
import sys; sys.path.insert(0, '/root/w/game/tools/bl'); from earth_lib import *
random.seed(11); reset()
RY, ZB, ZH = 190.0, 9.0, 78.0; TX = -20.5
RED, RUST, GREY, DK, YEL = 'metal_painted@9C3D26~wear=.35', 'metal_rust', 'metal_painted@8E9088~wear=.3', 'metal_painted@34363A~rough=.5', 'metal_painted@D8A21C~wear=.3'
CR, CRB, NAVY, VERM, FROST, TILE, STEEL = 'metal_painted@E6DFCD~rough=.36,wear=.06', 'metal_painted@DAD2BE~rough=.42,wear=.08', 'metal_painted@1D3557~rough=.34,wear=.06', 'metal_painted@C4432A~rough=.36,wear=.06', 'plaster@F2F5F7~rough=.8', 'thermal_tile', 'metal_brushed'

# =========================================================== ROCKET
K = Build('rk'); C = (0, RY, 0); SEG = 96
def ribs(b, m, r, z0, z1, n, w=.07, d=.05, a0=0, a1=360, c=C):
    for i in range(n): a = math.radians(a0 + (a1 - a0) * i / n); p = V((c[0] + (r + d / 2) * math.cos(a), c[1] + (r + d / 2) * math.sin(a), (z0 + z1) / 2)); b.box(m, (d, w, z1 - z0), p, R=Matrix.Rotation(a, 3, 'Z'), ch=0, cls='NC_')
def ringf(b, m, r, z, h=.09, d=.04, c=C, seg=SEG): b.lathe(m, [(r - .02, z), (r + d, z + h * .25), (r + d, z + h * .75), (r - .02, z + h)], c, seg, cls='NC_')
def barrel(b, m, r, z0, z1, c=C, weld=2.4, seg=SEG, a0=0, a1=360, long=6):
    """tank barrel: skin panels with weld beads round and along"""
    n = max(1, round((z1 - z0) / weld)); prof = []
    for i in range(n): p, q = z0 + (z1 - z0) * i / n, z0 + (z1 - z0) * (i + 1) / n; prof += [(r, p + .03), (r + .004, p + (q - p) * .5), (r, q - .03), (r + .011, q - .015), (r + .011, q)]
    b.lathe(m, [(r, z0)] + prof, c, seg, a0, a1)
    for i in range(n):
        p, q = z0 + (z1 - z0) * i / n, z0 + (z1 - z0) * (i + 1) / n
        for k in range(long):
            a = math.radians(360 * (k + .5 * (i % 2)) / long + 8)
            if a1 - a0 < 359 and not (a0 <= math.degrees(a) % 360 <= a1): continue
            b.box(m, (.014, .03, q - p), (c[0] + (r + .003) * math.cos(a), c[1] + (r + .003) * math.sin(a), (p + q) / 2), R=Matrix.Rotation(a, 3, 'Z'), ch=0, cls='NC_')
def bell(b, x, y, z, r, h, m='metal_dark'):
    prof = [(r * (.34 + .66 * (t ** .55)), -h * t) for t in [i / 12 for i in range(13)]]
    b.lathe(m, prof[::-1], (x, y, z), 40, cls='NC_'); b.lathe('metal_rust', [(p[0] - .03, p[1]) for p in prof], (x, y, z), 40, cls='NC_')
    for t in (.25, .45, .65, .85, 1): q = r * (.34 + .66 * t ** .55); b.lathe(STEEL, [(q, -h * t - .03), (q + .045, -h * t), (q, -h * t + .03)], (x, y, z), 40, cls='NC_')
    b.lathe(STEEL, [(r * .33, 0), (r * .4, .06), (r * .4, .3), (r * .3, .55), (r * .24, .9)], (x, y, z), 28, cls='NC_')
    b.pipe('copper', [(x + r * .5, y, z - h * .4), (x + r * .62, y, z), (x + r * .3, y, z + .6)], .05, 8, .2)
    for a in (0, 120, 240): t = math.radians(a); b.tube(DK, (x + r * .8 * math.cos(t), y + r * .8 * math.sin(t), z + .9), (x + r * .5 * math.cos(t), y + r * .5 * math.sin(t), z - h * .2), .05, 8)
R0 = 4.2
# engine section
K.lathe(DK, [(0, ZB + .4), (R0 - .2, ZB + .4), (R0 + .02, ZB)], C, SEG, flip=True, cls='NC_'); K.lathe(DK, [(R0 + .02, ZB), (R0 + .02, ZB + 2.2)], C, SEG); ribs(K, DK, R0, ZB + .1, ZB + 2.2, 72, .09, .07); ringf(K, STEEL, R0, ZB, .16, .1); ringf(K, STEEL, R0, ZB + 2.15, .16, .1)
for k in range(5): a = math.radians(72 * k + 18); bell(K, 2.35 * math.cos(a) if k else 0 + 2.35 * math.cos(a), RY + 2.35 * math.sin(a), ZB - .1, 1.05, 2.5)
# fuel tank, white; navy waistband; intertank corrugated; LOX tank under frost
barrel(K, CR, R0, 11.3, 33); K.lathe(NAVY, [(R0 + .013, 30.2), (R0 + .013, 32.6)], C, SEG, cls='NC_'); K.lathe(VERM, [(R0 + .013, 29.5), (R0 + .013, 30.0)], C, SEG, cls='NC_')
K.lathe(CRB, [(R0, 33), (R0, 37)], C, SEG); ribs(K, CRB, R0, 33.15, 36.85, 108, .1, .065); [ringf(K, STEEL, R0, z, .15, .09) for z in (32.95, 35, 36.9)]
barrel(K, FROST, R0, 37, 54); [ringf(K, FROST, R0, z, .1, .03) for z in (41, 45.2, 49.6)]
K.lathe(DK, [(R0, 54), (R0, 60)], C, SEG); ribs(K, DK, R0, 54.15, 59.85, 96, .1, .07); [ringf(K, STEEL, R0, z, .18, .11) for z in (53.95, 57, 59.85)]
K.lathe(VERM, [(R0 + .075, 56.95), (R0 + .115, 57), (R0 + .115, 57.5), (R0 + .075, 57.55)], C, SEG, cls='NC_')
# raceways and external lines
def raceway(b, ang, z0, z1, w=.42, d=.26, m=CR, r=R0):
    a = math.radians(ang); R = Matrix.Rotation(a, 3, 'Z'); n = int((z1 - z0) / 1.8)
    for i in range(n): p, q = z0 + (z1 - z0) * i / n, z0 + (z1 - z0) * (i + 1) / n; b.box(m, (d, w, q - p - .02), V((0, RY, (p + q) / 2)) + R @ V((r + d / 2 - .02, 0, 0)), R=R, ch=.05); b.box(STEEL, (d * .9, w + .1, .06), V((0, RY, p + .3)) + R @ V((r + d / 2 - .02, 0, 0)), R=R, ch=.008, cls='NC_')
raceway(K, 238, 12, 59.5); raceway(K, 200, 12, 59.5, .3, .2); raceway(K, 20, 12, 59.5); raceway(K, 100, 12, 59.5)
for ang, r in ((215, .16), (222, .09), (305, .2)):
    a = math.radians(ang); q = lambda z, d=.3: (math.cos(a) * (R0 + d), RY + math.sin(a) * (R0 + d), z); K.pipe('aluminium' if r > .1 else 'copper', [q(12.2, 0), q(12.8), q(37.5), q(38, -.1)], r, 14, .5)
    for z in range(14, 37, 3): K.box(STEEL, (.36, .5, .07), q(z, .15), R=Matrix.Rotation(a, 3, 'Z'), ch=.01, cls='NC_')
# strap-ons
for k in range(4):
    a = math.radians(45 + 90 * k); d = V((math.cos(a), math.sin(a), 0)); c = (d.x * 6.35, RY + d.y * 6.35, 0); r = 1.95
    K.lathe(DK, [(r + .28, 8.1), (r + .05, 10.2)], c, 56); ribs(K, DK, r + .12, 8.4, 10.1, 36, .06, .06, c=c); barrel(K, CR, r, 10.2, 38.5, c, 3.1, 56, long=2); [ringf(K, STEEL, r, z, .16, .06, c, 56) for z in (10.15, 16.4, 22.6, 28.8, 35)]
    K.lathe(NAVY, [(r + .013, 35.4), (r + .013, 37.9)], c, 56, cls='NC_'); K.lathe(VERM, [(r + .013, 34.6), (r + .013, 34.95)], c, 56, cls='NC_')
    K.lathe(CR, [(r + .03, 38.5), (r + .03, 38.7), (r * .97, 40), (r * .84, 42), (r * .62, 43.9), (r * .36, 45.4), (.22, 46.1), (0, 46.25)], c, 56); ringf(K, STEEL, r, 38.45, .2, .07, c, 56); K.lathe(STEEL, [(.24, 46.05), (.2, 46.3), (.05, 46.7), (0, 46.75)], c, 20, cls='NC_')
    bell(K, c[0], c[1], 8.3, 1.25, 2.4); R = Matrix.Rotation(a, 3, 'Z')
    for z in (12.5, 36.2):                                 # attach struts
        for s_ in (-1, 1): K.tube(STEEL, V((0, RY, z)) + R @ V((R0 - .1, s_ * 1.3, 0)), V((0, RY, z + .5)) + R @ V((6.35 - 1.75, s_ * .8, 0)), .11, 12); K.sphere(STEEL, .2, V((0, RY, z)) + R @ V((R0, s_ * 1.3, 0)), 14)
        K.tube(STEEL, V((0, RY, z + .2)) + R @ V((R0 - .1, 0, 0)), V((0, RY, z + .2)) + R @ V((4.6, 0, 0)), .16, 12)
    K.box(CR, (.26, .5, 25), V(c) + R @ V((.6, 1.9, 24)), R=R, ch=.07); K.box(CR, (.26, .4, 25), V(c) + R @ V((.6, -1.9, 24)), R=R, ch=.07)
    # swept fin with leading edge and root fairing
    fin = [(0, 0), (3.1, -.6), (3.1, 1.6), (0, 6.4)]; M = Matrix((R @ V((1, 0, 0)), V((0, 0, 1)), R @ V((0, -1, 0)))).transposed()
    K.prism(VERM, fin, .17, V(c) + R @ V((r - .05, .085, 9.2)), R=M); K.beam(STEEL, V(c) + R @ V((r + 3.06, 0, 8.6)), V(c) + R @ V((r + 3.06, 0, 10.8)), .2, .1); K.beam(STEEL, V(c) + R @ V((r, 0, 15.65)), V(c) + R @ V((r + 3.05, 0, 10.85)), .2, .1); K.box(CR, (.34, .62, 6.8), V(c) + R @ V((r, 0, 12.4)), R=R, ch=.12, taper=.6)
    for i in range(4): K.lathe(DK, [(.1, -.28), (.06, 0)], V(c) + R @ V((-.6 + i * .4, -1.8 - .16, 38.0)), 12, cls='NC_', R=R @ rotm((35, 0, 0))); 
# ship: MV Perihelion, z 60..99. White crew hull, black tile on the windward (east) half
ZS = 60.0; prof = [(R0, 62.2), (R0 + .06, 63), (R0 + .06, 86)]
tt = [i / 22 for i in range(23)]; nose = [((R0 + .06) * (1 - t ** 2.15) ** .72 if t < 1 else 0, 86 + 13 * t) for t in tt]
K.lathe(STEEL, [(R0, 60.05), (R0 + .02, 62.2)], C, SEG); ribs(K, CRB, R0, 60.2, 62.1, 60, .16, .05)
barrel(K, CR, R0 + .06, 63, 86, weld=2.3, a0=105, a1=285, seg=60); K.lathe(TILE, [(R0 + .075, 62.6), (R0 + .075, 86)], C, 60, -75, 105); K.lathe(CR, nose, C, 60, 105, 285); K.lathe(TILE, [(r + (.015 if r > 0 else 0), z) for r, z in nose], C, 60, -75, 105)
K.lathe(CR, [(R0, 62.2), (R0 + .06, 63)], C, 60, 105, 285); K.lathe(TILE, [(R0, 62.2), (R0 + .075, 62.6)], C, 60, -75, 105)
def hull_r(z): 
    if z < 86: return R0 + .06
    t = (z - 86) / 13; return (R0 + .06) * (1 - t ** 2.15) ** .72
for a in (105, 285):                                      # tile termination strip
    t = math.radians(a); K.pipe(STEEL, [((hull_r(z) + .02) * math.cos(t), RY + (hull_r(z) + .02) * math.sin(t), z) for z in (62.3, 70, 78, 86, 89, 92, 94.5, 96.5, 98)], .05, 6, .5)
K.lathe(NAVY, [(R0 + .076, 84.0), (R0 + .076, 85.4)], C, 60, 105, 285, cls='NC_'); K.lathe(VERM, [(R0 + .076, 83.4), (R0 + .076, 83.75)], C, 60, 105, 285, cls='NC_'); K.lathe(NAVY, [(R0 + .076, 64), (R0 + .076, 65)], C, 60, 105, 285, cls='NC_')
# portholes and flight deck windows
def port(b, ang, z, r=.24):
    a = math.radians(ang); d = V((math.cos(a), math.sin(a), 0)); R = b._frame((0, 0, 0), d)[0]; p = V((0, RY, z)) + d * (hull_r(z) - .02); b.lathe(STEEL, [(r + .1, 0), (r + .1, .06), (r + .02, .085), (r, .02)], p, 28, cls='NC_', R=R); b.lathe('screen@FFD9A0~e=.45', [(0, .03), (r + .01, .03)], p, 24, cls='NC_', R=R, flip=True)
    for i in range(12): t = 2 * math.pi * i / 12; b.sphere('metal_dark', .013, p + R @ V((math.cos(t) * (r + .065), math.sin(t) * (r + .065), .07)), 6)
for z in (69.5, 73.6, 81.2):
    for a in (120, 137, 154, 206, 223, 240, 257, 272): port(K, a, z)
for a in (165, 180, 195, 210, 225, 240, 150):               # raked cockpit panes
    z0, z1 = 88.6, 90.2; w = 6.2; q = []
    for zz, k in ((z0, 1), (z1, .92)):
        for s_ in (-1, 1): t = math.radians(a + s_ * w * k); q.append(((hull_r(zz) + .07) * math.cos(t), RY + (hull_r(zz) + .07) * math.sin(t), zz))
    K.add('screen@2b3846~e=.12', q, [(0, 1, 3, 2)], 'NC_')
    for i, j in ((0, 1), (1, 3), (3, 2), (2, 0)): K.tube(STEEL, q[i], q[j], .045, 8)
# hatch surround on the west (180 deg) side, open hatch swung aside
for s_ in (-1, 1): K.box(STEEL, (.16, .09, 2.2), (-R0 - .09 - .05, RY + s_ * .62, ZH + 1.1), ch=.02)
for z in (0, 2.2): K.box(STEEL, (.16, 1.33, .09), (-R0 - .09 - .05, RY, ZH + z), ch=.02)
K.box('plastic@15161a', (.05, 1.18, 2.12), (-R0 - .09 - .03, RY, ZH + 1.1), ch=0, cls='NC_')
K.box(CRB, (.1, 1.1, 2.0), (-R0 - .09 - .09, RY, ZH + 1.1), ch=.045); K.box('metal_painted@C9C2AE', (.05, .8, 1.5), (-R0 - .09 - .15, RY, ZH + 1.12), ch=.02); K.lathe(STEEL, [(.13, 0), (.16, 0), (.16, .03), (.13, .03)], (-R0 - .09 - .19, RY, ZH + 1.62), 24, cls='NC_', R=rotm((0, -90, 0))); K.lathe('screen@FFD9A0~e=1.2', [(0, .012), (.135, .012)], (-R0 - .09 - .18, RY, ZH + 1.62), 24, cls='NC_', R=rotm((0, -90, 0)))
K.lathe(YEL, [(.15, -.018), (.186, -.018), (.186, .018), (.15, .018)], (-R0 - .09 - .27, RY, ZH + 1.02), 28, cls='NC_', R=rotm((0, -90, 0))); K.tube(STEEL, (-R0 - .09 - .14, RY, ZH + 1.02), (-R0 - .09 - .28, RY, ZH + 1.02), .028, 12)
for t in (0, 60, 120): a = math.radians(t + 15); K.tube(YEL, (-R0 - .09 - .27, RY + .16 * math.cos(a), ZH + 1.02 + .16 * math.sin(a)), (-R0 - .09 - .27, RY - .16 * math.cos(a), ZH + 1.02 - .16 * math.sin(a)), .013, 8)
for z in (.45, 1.1, 1.75): K.tube(STEEL, (-R0 - .09 - .12, RY + .57, ZH + z - .12), (-R0 - .09 - .12, RY + .57, ZH + z + .12), .035, 12)
marker('hatch', (-R0 - .3, RY, ZH + 1.1), yaw=-90)
# folded landing legs / body flaps on the ship, RCS blocks, antenna, handrail patches
for a in (128, 262):
    t = math.radians(a); R = Matrix.Rotation(t, 3, 'Z'); K.box(CR, (.5, 1.5, 9.2), V((0, RY, 67.6)) + R @ V((R0 + .16, 0, 0)), R=R, ch=.16); K.box(NAVY, (.52, 1.2, .6), V((0, RY, 71.2)) + R @ V((R0 + .16, 0, 0)), R=R, ch=.04, cls='NC_'); K.box(STEEL, (.3, 1.0, .5), V((0, RY, 62.8)) + R @ V((R0 + .3, 0, 0)), R=R, ch=.08, cls='NC_')
for a in (-8, 98):                                        # aero flaps on the tiled side
    t = math.radians(a); R = Matrix.Rotation(t, 3, 'Z'); M = Matrix((R @ V((1, 0, 0)), V((0, 0, 1)), R @ V((0, -1, 0)))).transposed(); K.prism(TILE, [(0, 0), (1.9, .4), (2.0, 4.2), (0, 6.4)], .34, V((0, RY, 63.2)) + R @ V((R0, .17, 0)), R=M); K.prism(TILE, [(0, 0), (1.3, .5), (1.2, 2.4), (0, 4.2)], .26, V((0, RY, 86.3)) + R @ V((hull_r(88.6) - .1, .13, 0)), R=M)
for a in (150, 232):
    t = math.radians(a); R = Matrix.Rotation(t, 3, 'Z'); p = V((0, RY, 86.9)) + R @ V((hull_r(86.9), 0, 0)); K.box(CRB, (.34, 1.1, .8), p, R=R, ch=.1)
    for i in range(4): K.lathe('metal_dark', [(.07, 0), (.12, .2), (.11, .2), (.06, 0)], p + R @ V((.12, -.36 + i * .24, 0)), 16, cls='NC_', R=R @ rotm((0, 90, 0)))
K.lathe(STEEL, [(.32, 98.4), (.2, 99.0), (.05, 99.6), (.02, 101), (0, 101)], C, 24, cls='NC_')
r = K.finish(); print('rocket built')
for o in bpy.context.scene.objects: o['nolm'] = 1
if 'prev' in sys.argv: dawn(); box('G', (400, 400, .1), (0, 190, 0), 'concrete_apron', bevel=0); preview('/tmp/er1.jpg', (-30, 90, 1.7), (-3, 190, 48), 24, 480, 720, 20); preview('/tmp/er2.jpg', (-16, 172, 1.7), (-1, 190, 26), 24, 700, 700, 16); preview('/tmp/er3.jpg', (-16, 180, 80), (0, 190, 82), 24, 700, 450, 16); raise SystemExit
export('earth_rocket')

# =========================================================== PAD
reset(); P = Build('pad'); L0, L1 = -4.5, 4.5; x0, x1, y0, y1 = TX - 4.5, TX + 4.5, RY - 4.5, RY + 4.5; TOP = 102; LV = [0, 6] + [6 + 6 * i for i in range(1, 17)]
GR, RB = 'metal_plate@8a8c88', 'concrete_worn@F6F4F0~streak=0,macro=.5,k=6'
# foundation pedestal and launch table
P.bx(RB, (x0 - 1.2, y0 - 1.2, -.3), (x1 + 1.2, y1 + 1.2, .12), ch=.04); 
for sx in (-1, 1):
    for sy in (-1, 1): P.box(RB, (3.6, 5.2, 7.2), (sx * 8.6, RY + sy * 6.6, 3.6), ch=.15, taper=.86); P.box(GREY, (2.6, 4.2, .35), (sx * 8.5, RY + sy * 6.6, 7.35), ch=.03)
# the four piers work for a living: steel-shod corners, ladder, cable trays, water mains for the deluge, lamps, plates left by every campaign since 1974
EDGE, MAIN = 'metal_painted@6F6A60~wear=.6', 'metal_painted@A8341F~wear=.35'
for sx in (-1, 1):
    for sy in (-1, 1):
        cx, cy = sx * 8.6, RY + sy * 6.6; fr = lambda z: 1 - .14 * z / 7.2     # the pier tapers upwards
        for ax in (-1, 1):
            for ay in (-1, 1): P.beam(EDGE, (cx + ax * 1.8, cy + ay * 2.6, 0), (cx + ax * 1.8 * fr(7.2), cy + ay * 2.6 * fr(7.2), 7.2), .26, .26, ch=.01); [P.sphere(EDGE, .032, (cx + ax * (1.8 * fr(z) + .005), cy + ay * (2.6 * fr(z) + .125), z), 8) for z in [.4 + .75 * q for q in range(9)]]
        for z in (2.45, 4.85): P.box(EDGE, (3.6 * fr(z) + .05, 5.2 * fr(z) + .05, .16), (cx, cy, z), ch=.01, cls='NC_')
        P.box(EDGE, (3.9, 5.5, .28), (cx, cy, .14), ch=.03); [P.cyl('metal_dark', .05, .16, (cx + ax * 1.86, cy + ay, .28), 8, cls='NC_') for ax in (-1, 1) for ay in (-2.2, -1.1, 0, 1.1, 2.2)]
        out = sx; fx = lambda z: cx + out * (1.8 * fr(z) + .02)                 # face away from the flame
        for k in range(24): z = .3 + k * .29; P.tube(YEL, (fx(z) + out * .16, cy - .24, z), (fx(z) + out * .16, cy + .24, z), .016, 6)
        for s_ in (-.24, .24): P.beam(YEL, (fx(.1) + out * .16, cy + s_, .1), (fx(7.4) + out * .16, cy + s_, 8.7), .06, .03)
        for z in (2.4, 3.5, 4.6, 5.7, 6.8): P.lathe(YEL, [(.38, -.02), (.40, -.02), (.40, .02), (.38, .02)], (fx(z) + out * .16, cy, z), 14, -90 if out > 0 else 90, 90 if out > 0 else 270, cls='NC_')
        for k, (dy, r, m) in enumerate(((1.35, .17, MAIN), (1.78, .10, MAIN), (-1.0, .06, GREY), (-1.18, .045, 'plastic_black'), (-1.32, .045, 'plastic_black'))): P.pipe(m, [(fx(.2) + out * (r + .5), cy + dy, .22), (fx(.6) + out * (r + .06), cy + dy, .5), (fx(6.8) + out * (r + .06), cy + dy, 6.9), (fx(6.8) + out * (r + .06), cy + dy * .8, 7.9)], r, 12, .3); [P.box(EDGE, (.12, r * 2 + .16, .09), (fx(z) + out * .06, cy + dy, z), ch=.01, cls='NC_') for z in (1.2, 3.0, 4.4, 6.2)]
        P.box('metal_painted@5b6b62~wear=.4', (.34, .9, 1.25), (fx(1.5) + out * .16, cy - 1.95, 1.5), ch=.02); P.box('metal_painted@D8A21C~wear=.35', (.02, .22, .22), (fx(1.5) + out * .335, cy - 1.95, 1.75), ch=0, cls='NC_')
        fy = cy + sy * (2.6 * fr(5.8)); P.box(DK, (.62, .24, .3), (cx, fy + sy * .2, 5.8), ch=.03, cls='NC_'); P.box('emissive@FFE9CC~e=26', (.5, .03, .2), (cx, fy + sy * .33, 5.78), rot=(-14 * sy, 0, 0), ch=0, cls='NC_'); P.tube(GREY, (cx + .9, cy + sy * 2.62, .3), (cx + .9 * fr(5.8), fy + sy * .04, 5.8), .025, 8); marker(f'pier{(sx + 1) + (sy + 1) // 2}', (cx, cy + sy * (2.6 * fr(3.6) + .05), 3.6), yaw=180 if sy < 0 else 0)
        for (ox, oz, w, h) in ((-1.05, 1.3, .5, .6), (1.0, 4.0, .4, .8), (-.9, 6.3, .7, .35)): P.box(EDGE, (w, .03, h), (cx + ox * .9, cy + sy * (2.6 * fr(oz) + .012), oz), rot=(3 * sy, 0, 0), ch=.004, cls='NC_')
for s_ in (-1, 1): # deck fascia: stiffeners, hazard band, deluge header with nozzles, cable tray under the lip
    for i in range(20): P.box(GREY, (.09, .05, 1.2), (-9.3 + i * .98, RY + s_ * 10.53, 8.1), ch=0, cls='NC_'); P.box(GREY, (.05, .09, 1.2), (s_ * 9.63, RY - 9.9 + i * 1.04, 8.1), ch=0, cls='NC_')
    for i in range(40): P.box(YEL if i % 2 else DK, (.475, .02, .17), (-9.26 + i * .475, RY + s_ * 10.565, 8.67), ch=0, cls='NC_'); P.box(YEL if i % 2 else DK, (.02, .52, .17), (s_ * 9.665, RY - 10.14 + i * .52, 8.67), ch=0, cls='NC_')
    P.pipe(MAIN, [(-9.2, RY + s_ * 10.75, 7.25), (9.2, RY + s_ * 10.75, 7.25)], .13, 14); [P.lathe(MAIN, [(.05, 0), (.05, .16), (.11, .22)], (-8.8 + i * 1.1, RY + s_ * 10.75, 7.36), 10, cls='NC_') for i in range(17)]; [P.beam(EDGE, (-9 + i * 3, RY + s_ * 10.75, 7.25), (-9 + i * 3, RY + s_ * 10.4, 7.6), .08) for i in range(7)]
    P.pipe(MAIN, [(s_ * 9.85, RY - 10, 7.25), (s_ * 9.85, RY + 10, 7.25)], .13, 14); [P.beam('aluminium', (s_ * 9.95, RY - 10, 6.75 + d), (s_ * 9.95, RY + 10, 6.75 + d), .04, .06) for d in (0, .35)]; [P.pipe('plastic_black', [(s_ * (9.9 + .02 * k), RY - 10 + j * 2.5, 6.8 + .06 * k + .02 * math.sin(j * 2 + k)) for j in range(9)], .03, 6) for k in range(5)]
for s_ in (-1, 1): P.box(GREY, (2.2, 21, 1.35), (s_ * 8.5, RY, 8.1), ch=.04); P.box(GREY, (19, 2.2, 1.35), (0, RY + s_ * 9.4, 8.1), ch=.04)
P.lathe(DK, [(8.0, 7.5), (8.0, 8.75), (7.4, 8.8), (7.4, 7.5)], (0, RY, 0), 72, cls='NC_')
for k in range(24):
    a = math.radians(15 * k); 
    for z in (7.5, 8.6): P.beam(GREY, (7.4 * math.cos(a), RY + 7.4 * math.sin(a), z), (max(-7.6, min(7.6, 9 * math.cos(a))), RY + max(-8.6, min(8.6, 10 * math.sin(a))), z), .16, .2)
for k in range(8):                                         # hold-down arms
    a = math.radians(45 * k + 22.5); R = Matrix.Rotation(a, 3, 'Z'); P.box(YEL, (1.5, .5, .7), V((0, RY, 9.0)) + R @ V((5.0, 0, 0)), R=R, ch=.06); P.beam(YEL, V((0, RY, 9.2)) + R @ V((4.5, 0, 0)), V((0, RY, 8.6)) + R @ V((7.3, 0, 0)), .4, .3)
for x in (-7.5, 7.5): P.rail(YEL, [(x + (1.9 if x > 0 else -1.9), RY - 10.4, 8.78), (x + (1.9 if x > 0 else -1.9), RY + 10.4, 8.78)], lm=1)
P.rail(YEL, [(-9.4, RY - 10.4, 8.78), (9.4, RY - 10.4, 8.78)])
for i in range(9): x = -8 + i * 2; P.pipe(['metal_painted@4C7FA0', GREY, 'copper', 'metal_painted@C4B48A'][i % 4], [(x, RY - 10.55, .2), (x, RY - 10.55, 7.9), (x * .7, RY - 9.8, 9.0), (x * .5, RY - 6, 8.95)], .07 + .04 * (i % 3), 10, .4)
P.box('metal_painted@5b6b62', (3.2, 1.2, 2.2), (8.6, RY - 11.4, 1.1), ch=.03); P.box('metal_painted@5b6b62', (2.0, 1.0, 1.8), (-8.4, RY - 11.3, .9), ch=.03)
# tower frame
cols_ = [(x0, y0), (x1, y0), (x0, y1), (x1, y1)]
for x, y in cols_: P.beam(RED, (x, y, .1), (x, y, TOP), .5, .5, 'I', .05); P.box(GREY, (1.1, 1.1, .12), (x, y, .18), ch=.02); [P.box(RED, (.62, .62, .5), (x, y, z), ch=.02, cls='NC_') for z in LV[2::2]]; P.box('plaster', (.6, .6, 6), (x, y, 3), ch=0, cls='COL_')
for x, y in ((TX, y1), (x0, RY), (x1, RY)): P.beam(RED, (x, y, .1), (x, y, TOP), .32, .32, 'I', .03)
SX0, SX1, SY0, SY1 = TX - 1.5, TX + 1.5, y0 + .1, y0 + 3.3       # lift shaft footprint (y 185.6..188.8)
for i, z in enumerate(LV[1:]):
    for a, b in ((cols_[0], cols_[1]), (cols_[2], cols_[3]), (cols_[0], cols_[2]), (cols_[1], cols_[3])): P.beam(RED, (*a, z - .2), (*b, z - .2), .24, .42, 'I', .03)
    for y in (y0 + 3.4, RY + 2): P.beam(RED, (x0, y, z - .16), (x1, y, z - .16), .16, .28, 'I', .02)
    zp = LV[i]
    for (a, b) in ((cols_[2], (TX, y1)), ((TX, y1), cols_[3]), (cols_[0], (x0, RY)), ((x0, RY), cols_[2]), (cols_[1], (x1, RY)), ((x1, RY), cols_[3])):
        if (a[0] == b[0] == x1) and 72 < z <= 84 and False: continue
        if a[0] == b[0] == x1 and z == 84: continue
        d, e = (a, b) if i % 2 else (b, a); P.tube(RED, (*d, zp + .1), (*e, z - .4), .09, 10); 
    for a, b in ((cols_[0], (SX0 - .2, y0)), ((SX1 + .2, y0), cols_[1])): d, e = (a, b) if i % 2 else (b, a); P.tube(RED, (*d, zp + .1), (*e, z - .4), .07, 8)
    # deck: grating with bearing bars; solid enough from a distance
    near = z in (78, 72, 84, 6)
    for (a, b) in (((x0 + .3, SY1 + .15), (x1 - .3, y1 - .3)), ((x0 + .3, y0 + .3), (SX0 - .15, SY1 + .15)), ((SX1 + .15, y0 + .3), (x1 - .3, SY1 + .15))):
        if near:
            for k in range(int((b[0] - a[0]) / .05) + 1): x = a[0] + k * .05; P.bx(GREY, (x, a[1], z - .035), (x + .007, b[1], z), ch=0, cls='NC_')
            for k in range(int((b[1] - a[1]) / .3) + 1): y = a[1] + k * .3; P.bx(GREY, (a[0], y, z - .03), (b[0], y + .012, z - .004), ch=0, cls='NC_')
            P.bx('plaster', (*a, z - .06), (*b, z), ch=0, cls='COL_')
        else: P.bx(GR, (*a, z - .03), (*b, z), ch=0, cls='NC_')
        for y in (a[1], b[1]): P.beam(GREY, (a[0], y, z - .08), (b[0], y, z - .08), .05, .16)
    R_ = YEL if near else GREY
    segs = [[(x0 + .15, y0 + .15, z), (SX0 - .15, y0 + .15, z)], [(SX1 + .15, y0 + .15, z), (x1 - .15, y0 + .15, z)], [(x0 + .15, y0 + .15, z), (x0 + .15, y1 - .15, z), (x1 - .15, y1 - .15, z)]]
    segs += [[(x1 - .15, y1 - .15, z), (x1 - .15, RY + 1.15, z)], [(x1 - .15, RY - 1.15, z), (x1 - .15, y0 + .15, z)]] if z == 78 else [[(x1 - .15, y1 - .15, z), (x1 - .15, y0 + .15, z)]]
    segs += [[(SX0 - .15, y0 + .15, z), (SX0 - .15, SY1 + .15, z)], [(SX1 + .15, y0 + .15, z), (SX1 + .15, SY1 + .15, z)]] + ([] if z == 78 else [[(SX0 - .15, SY1 + .15, z), (SX1 + .15, SY1 + .15, z)]])
    for s_ in segs: P.rail(R_, s_, h=1.1, toe=GREY if near else None, gap=1.5 if near else 2.6)
    # stair flight on the west bay
    if z <= 96:
        a, b = ((x0 + .75, y1 - 1.0), (x0 + .75, y0 + 4.2)); d, e = (a, b) if i % 2 else (b, a)
        for sx in (-.42, .42): P.beam(GREY, (d[0] + sx, d[1], zp + .05), (e[0] + sx, e[1], z - .02), .03, .22); P.tube(R_, (d[0] + sx, d[1], zp + 1.05), (e[0] + sx, e[1], z + .95), .02, 6)
        for k in range(1, 26 if near else 14): t = k / (26 if near else 14); P.box(GR, (.82, .24, .03), (d[0], d[1] + (e[1] - d[1]) * t, zp + (z - zp) * t), ch=0, cls='NC_')
    # lamps under every deck
    for x, y in ((TX + 3, RY - 1), (TX - 2, RY + 2.6)): P.box(DK, (.5, .16, .09), (x, y, z - .38), ch=.02, cls='NC_'); P.box('emissive@FFC27A~e=20', (.44, .1, .02), (x, y, z - .43), ch=0, cls='NC_')
# lift guide rails, counterweight ropes, machine room, landing portal
for x in (SX0, SX1):
    for y in (SY0 + .1, SY1 - .1): P.beam(DK, (x, y, .1), (x, y, 88), .14, .14, 'I', .02)
    P.beam(STEEL, (x + (.1 if x < TX else -.1), (SY0 + SY1) / 2, .1), (x + (.1 if x < TX else -.1), (SY0 + SY1) / 2, 88), .05, .09)
    for z in range(3, 88, 3): P.beam(DK, (x, SY0 + .1, z), (x, SY1 - .1, z), .08, .1)
    P.box('plaster', (.1, SY1 - SY0, 4), (x, (SY0 + SY1) / 2, 2), ch=0, cls='COL_')
P.box(GREY, (3.6, 3.8, 3.0), (TX, 187.2, 90), ch=.04); [P.tube(DK, (TX + dx, 187.2 + dy, 80), (TX + dx, 187.2 + dy, 88.5), .012, 6) for dx in (-.15, .15) for dy in (-.1, .1)]
P.box(YEL, (3.4, .22, .35), (TX, y0 - .05, 2.75), ch=.02); P.box(YEL, (.22, .22, 2.75), (SX0 - .1, y0 - .05, 1.4), ch=.02); P.box(YEL, (.22, .22, 2.75), (SX1 + .1, y0 - .05, 1.4), ch=.02); marker('liftsign', (TX, y0 - .17, 2.75), yaw=180)
P.box(DK, (.2, .14, .34), (SX1 + .5, y0 - .1, 1.25), ch=.02); P.cyl('metal_painted@4E8B57', .03, .02, (SX1 + .5, y0 - .18, 1.3), 12, cls='NC_'); P.tube(DK, (SX1 + .5, y0 - .1, .1), (SX1 + .5, y0 - .1, 1.1), .03, 8)
P.bx('metal_plate@8a8c88', (TX - 1.6, y0 - 2.6, 0), (TX + 1.6, y0 + .12, .125), ch=.02); P.box('metal_plate@8a8c88', (3.2, 1.6, .02), (TX, y0 - 3.3, .055), rot=(4.4, 0, 0), ch=0)
P.bx('concrete_worn', (SX0, SY0, -.2), (SX1, SY1, .02), ch=0)
# services up the east face: cable tray, bundles, cryo lines
for y, w in ((RY + 2.4, 1.1), (RY - 2.6, .8)):
    for s_ in (-1, 1): P.beam('aluminium', (x1 + .32, y + s_ * w / 2, .5), (x1 + .32, y + s_ * w / 2, 99), .1, .04)
    for z in range(1, 99, 2): P.beam('aluminium', (x1 + .32, y - w / 2, z), (x1 + .32, y + w / 2, z), .03, .04)
    for k in range(int(w / .1)): m = random.choice(['plastic_black'] * 4 + ['plastic@7a2a1e', 'plastic@30506e', 'plastic@8c8778']); P.pipe(m, [(x1 + .37 + random.uniform(0, .04), y - w / 2 + .08 + k * .1 + random.uniform(-.03, .03), z) for z in range(0, 98, 7)], random.uniform(.025, .045), 6)
for k, (m, r) in enumerate(((FROST, .2), ('metal_painted@C4B48A', .13), ('metal_painted@4C7FA0', .1), ('thermal_blanket', .24))): P.pipe(m, [(x1 + .5, RY + 3.4 + k * .0 - (k * .55 if k < 2 else -(.2 + (k - 2) * .5)), .3), (x1 + .5, RY + 3.4 - (k * .55 if k < 2 else -(.2 + (k - 2) * .5)), [46, 34, 24, 58][k])], r, 14)
# propellant and power arms to the vehicle
def service_arm(z, y, reach, w=1.1, h=1.5, m=GREY):
    for s_ in (-1, 1):
        for zz in (0, h): P.beam(m, (x1, y + s_ * w / 2, z + zz), (reach, y + s_ * w / 2, z + zz), .1, .12)
        n = 7
        for i in range(n): a, b = x1 + (reach - x1) * i / n, x1 + (reach - x1) * (i + 1) / n; P.tube(m, (a, y + s_ * w / 2, z + (0 if i % 2 else h)), (b, y + s_ * w / 2, z + (h if i % 2 else 0)), .035, 6); P.tube(m, (a, y + s_ * w / 2, z), (a, y + s_ * w / 2, z + h), .03, 6)
    P.bx(GR, (x1, y - w / 2, z + .02), (reach, y + w / 2, z + .05), ch=0, cls='NC_')
    P.pipe(FROST, [(x1 - .2, y, z + .5), (reach - .6, y, z + .5), (reach + .8, y, z + .35)], .22, 14, .4); P.pipe('plastic_black', [(x1, y + .35, z + .35), (reach - 1, y + .35, z + .35), (reach + .3, y + .3, z - .4), (reach + 1.1, y + .15, z + .1)], .07, 8, .6); P.pipe('thermal_blanket', [(x1, y - .32, z + .45), (reach - .8, y - .32, z + .45), (reach + .2, y - .3, z - .2), (reach + 1.1, y - .1, z + .3)], .1, 10, .5)
    P.box('metal_painted@C4432A', (.35, 1.0, 1.0), (reach + .9, y, z + .4), ch=.06)
service_arm(35, RY + 2.4, -5.4); service_arm(47, RY + 2.4, -5.4); service_arm(58, RY - 2.4, -5.0); service_arm(66, RY + 2.6, -5.2)
# crew access arm, z=78, x -16 .. -7.6, then the white room -7.6 .. -4.5
Z = ZH; AX0, AX1 = x1 - .1, -7.6
P.bx('metal_dark', (AX0 - .4, RY - 1.05, Z - .06), (AX1, RY + 1.05, Z - .012), ch=0)
for i in range(11): P.bx('aluminium@a9aaa6~rough=.5', (AX0 - .4, RY - 1.04 + i * .19, Z - .03), (AX1, RY - 1.04 + i * .19 + .176, Z), ch=.004)
for i in range(18): P.bx('metal_painted@B9BBB4', (AX0 + .1 + i * .46, RY - 1.05, Z + 2.74), (AX0 + .1 + i * .46 + .06, RY + 1.05, Z + 2.8), ch=0, cls='NC_')
for s_ in (-1, 1):
    y = RY + s_ * 1.12
    for z in (Z - .45, Z + 2.7): P.beam(CR, (AX0, y, z), (AX1, y, z), .16, .22, 'box', ch=.01)
    n = 5; 
    for i in range(n + 1): x = AX0 + (AX1 - AX0) * i / n; P.beam(CR, (x, y, Z - .45), (x, y, Z + 2.7), .12, .12, ch=.008); P.beam(CR, (x, RY - 1.12, Z + 2.7), (x, RY + 1.12, Z + 2.7), .1, .12); P.beam(CR, (x, RY - 1.12, Z - .3), (x, RY + 1.12, Z - .3), .1, .2)
    for i in range(n):
        a, b = AX0 + (AX1 - AX0) * i / n, AX0 + (AX1 - AX0) * (i + 1) / n; P.tube(CR, (a, y, Z - .4 if i % 2 else Z + 2.65), (b, y, Z + 2.65 if i % 2 else Z - .4), .035, 8)
        P.bx('metal_painted@C9CCC6', (a + .08, y - .012, Z + .02), (b - .08, y + .012, Z + .82), ch=.004); 
    P.rail(YEL, [(AX0, RY + s_ * 1.0, Z), (AX1, RY + s_ * 1.0, Z)], h=1.08, gap=1.68)
P.bx('metal_painted@C9CCC6', (AX0, RY - 1.2, Z + 2.8), (AX1, RY + 1.2, Z + 2.86), ch=.01)
for i in range(4): x = AX0 + .9 + i * 2.1; P.box(DK, (.7, .16, .07), (x, RY, Z + 2.72), ch=.015, cls='NC_'); P.box('emissive@FFE3B8~e=14', (.62, .1, .015), (x, RY, Z + 2.68), ch=0, cls='NC_')
P.pipe('plastic_black', [(AX0, RY + .85, Z + 2.55), (AX1, RY + .85, Z + 2.55)], .04, 8); P.pipe('metal_painted@4C7FA0', [(AX0, RY - .85, Z + 2.55), (AX1, RY - .85, Z + 2.55)], .03, 8)
W, WX1 = 'quilt@F0EEE6', -4.62
P.bx('rubber@6b6d6c', (AX1, RY - 1.7, Z - .06), (WX1, RY + 1.7, Z), ch=0); P.bx('metal_painted@DCDCD4', (AX1, RY - 1.8, Z + 2.62), (WX1, RY + 1.8, Z + 2.75), ch=.01)
for s_ in (-1, 1):
    P.bx('metal_painted@DCDCD4', (AX1, RY + s_ * 1.78 - .05, Z - .2), (WX1 + .1, RY + s_ * 1.78 + .05, Z + 2.7), ch=.012)
    for i in range(3): P.box(W, (.92, .07, 1.5), (AX1 + .55 + i * 1.0, RY + s_ * 1.69, Z + 1.55), ch=.03, cls='NC_')
    P.bx('metal_painted@A8552A', (AX1, RY + s_ * 1.715 - .012, Z + .7), (WX1, RY + s_ * 1.715 + .012, Z + .74), ch=0, cls='NC_')
    P.bx('metal_painted@DCDCD4', (AX1 - .06, min(RY + s_ * .75, RY + s_ * 1.83), Z - .1), (AX1 + .04, max(RY + s_ * .75, RY + s_ * 1.83), Z + 2.75), ch=.012); P.bx('metal_painted@DCDCD4', (AX1 - .06, RY - .76, Z + 2.2), (AX1 + .04, RY + .76, Z + 2.75), ch=.012)
    P.bx('fabric@5a5d60', (WX1 - .02, min(RY + s_ * .75, RY + s_ * 1.8), Z - .1), (WX1 + .28, max(RY + s_ * .75, RY + s_ * 1.8), Z + 2.7), ch=.06)
P.bx('fabric@5a5d60', (WX1 - .02, RY - .8, Z + 2.28), (WX1 + .28, RY + .8, Z + 2.7), ch=.06); P.bx('fabric@5a5d60', (WX1 - .02, RY - .8, Z - .3), (WX1 + .3, RY + .8, Z), ch=.03)
for y in (-.9, .9): P.box('emissive@F2F6FF~e=9', (2.4, .14, .02), (-6.1, RY + y, Z + 2.61), ch=0, cls='NC_')
P.box('metal_painted@8FA39A', (.7, .32, .9), (-6.9, RY + 1.48, Z + .45), ch=.02); P.box(DK, (.5, .06, .3), (-6.9, RY + 1.6, Z + 1.15), ch=.01, cls='NC_'); marker('wr_panel', (-6.9, RY + 1.565, Z + 1.15), yaw=0)
P.box(OAK if False else 'wood_oak', (.9, .3, .04), (-5.9, RY - 1.5, Z + .46), ch=.01); [P.box('aluminium', (.04, .28, .44), (-5.9 + s_ * .38, RY - 1.5, Z + .22), ch=.004) for s_ in (-1, 1)]; P.lathe('plastic@E8E4D8~rough=.25', [(0, 0), (.15, .02), (.17, .15), (.13, .27), (0, .33)], (-6.0, RY - 1.5, Z + .48), 24, cls='NC_'); P.cyl('metal_painted@A52A1C', .07, .45, (-7.35, RY - 1.52, Z + .25), 16, ch=.03, cls='NC_')
# hammerhead crane, mast, aircraft lights
P.bx(GREY, (x0 + .3, y0 + .3, TOP - .05), (x1 - .3, y1 - .3, TOP), ch=0); P.beam(YEL, (TX, RY, TOP), (TX, RY, TOP + 6), 1.4, 1.4, 'box')
for y in (-.7, .7):
    for z in (0, 1.6): P.beam(YEL, (TX - 9, RY + y, TOP + 6 + z), (TX + 26, RY + y, TOP + 6 + z), .16, .16)
    for i in range(17): a = TX - 9 + i * 35 / 17; b = a + 35 / 17; P.tube(YEL, (a, RY + y, TOP + 6 + 1.6 * (i % 2)), (b, RY + y, TOP + 6 + 1.6 * (1 - i % 2)), .06, 6)
P.box('concrete_worn', (2.4, 2.4, 2.2), (TX - 8, RY, TOP + 6.6), ch=.05); P.tube(DK, (TX + 21, RY + 2, TOP + 6), (TX + 21, RY + 2, TOP - 3), .03, 6); P.beam(RED, (TX, RY, TOP + 7.6), (TX, RY, TOP + 19), .3, .3); P.tube('aluminium', (TX, RY, TOP + 19), (TX, RY, TOP + 30), .07, 8, .02)
for i, p in enumerate(((x0, y0, 54), (x1, y0, 54), (x0, y0, TOP + .6), (x1, y1, TOP + .6), (TX, RY, TOP + 19.2), (TX + 26, RY, TOP + 8))): marker(f'beacon{i}', p)
marker('lift', (TX, (SY0 + SY1) / 2, .13)); marker('armvent', (-5.2, RY + 2.6, 66.5)); 
# lift cage, one movable node
D = Build('cage'); cx, cy = 0, 0; hw, hd, hh = 1.28, 1.42, 2.5
D.bx('metal_plate@8a8c88', (-hw, -hd, -.12), (hw, hd, 0), ch=.01); D.bx(YEL, (-hw, -hd, hh), (hw, hd, hh + .1), ch=.02)
for sx in (-1, 1):
    for sy in (-1, 0, 1): D.beam(YEL, (sx * hw, sy * hd * .97, 0), (sx * hw, sy * hd * .97, hh), .07, .07, ch=.006)
    for z in (.12, 1.05, 1.9): D.beam(YEL, (sx * hw, -hd, z), (sx * hw, hd, z), .05, .05, ch=.004)
    for i in range(38): t = -hd + .075 * i; D.tube(DK, (sx * hw, t, .12), (sx * hw, t, 1.05), .005, 4, caps=False)
    for k in range(13): D.tube(DK, (sx * hw, -hd, .12 + .075 * k), (sx * hw, hd, .12 + .075 * k), .005, 4, caps=False)
D.box(DK, (.16, .3, .46), (1.18, .5, 1.25), ch=.02); [D.cyl(m, .028, .02, (1.09, .5, z), 14) for m, z in ()]
for z, m in ((1.36, 'emissive@7CFF9A~e=3'), (1.24, 'emissive@FFC060~e=2'), (1.12, 'metal_painted@B02A1C')): D.lathe(m, [(0, 0), (.032, 0), (.032, .02), (0, .02)], (1.1, .5, z), 16, R=rotm((0, -90, 0)))
D.box(DK, (.9, .14, .06), (0, 0, hh - .04), ch=.01); D.box('emissive@FFE3B8~e=14', (.8, .09, .015), (0, 0, hh - .075), ch=0)
for sx in (-.4, .4): D.box(STEEL, (.12, .5, .3), (sx, 0, hh + .25), ch=.02)
def gate(b, y):
    for x in (-1.2, 0, 1.2): b.beam(YEL, (x, y, .05), (x, y, 1.15), .045, .045)
    for z in (.08, .6, 1.12): b.beam(YEL, (-1.2, y, z), (1.2, y, z), .045, .045)
    for i in range(15): b.tube(DK, (-1.12 + .16 * i, y, .08), (-1.12 + .16 * i, y, 1.12), .008, 5)
def joined(b, name):
    ob = b.finish(); bpy.ops.object.select_all(action='DESELECT')
    for o in ob: o.select_set(True)
    bpy.context.view_layer.objects.active = ob[0]; bpy.ops.object.join(); ob[0].name = name; return ob[0]
joined(D, 'DYN_cage')
for n, y in (('DYN_gateS', -hd), ('DYN_gateN', hd)): g = Build('g'); gate(g, y); joined(g, n)
P.finish(); export('earth_pad')
