"""The white room at the end of the crew arm, the crew hatch of MV Perihelion and the dark little airlock behind it (earth_white.glb).
Room x -7.6..-4.6, y 190 +- 1.95, floor z 78. Rocket axis (0,190), hull radius 4.26. src/scenes/earth/whiteroom.js takes the old room out of earth_pad.glb and the old skin out of earth_rocket.glb.
Moving: DYN_wr_doorL/R (entrance), DYN_hatch, DYN_hatchwheel, DYN_lockwheel. Run on a Mac: Blender -b --python tools/bl/earth_white.py -- [draft|geo]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []; sys.argv = sys.argv[:1]
import mac
from earth_lib import *
reset(); random.seed(7)
RY, Z, R0 = 190.0, 78.0, 4.26; X0, X1, YW, H = -7.6, -4.62, 1.95, 2.52
WHITE, CREAM, SAGE, GREY, DK, STEEL, ORG = 'metal_painted@DEDDD5~rough=.42,wear=.05', 'metal_painted@D6CFBA~rough=.45,wear=.12', 'metal_painted@7C9084~rough=.5,wear=.15', 'metal_painted@9A9C98~rough=.5', 'metal_painted@34363A~rough=.5', 'metal_brushed', 'metal_painted@C2622A~rough=.45,wear=.1'
QW, QC, RUB, CR, OAK, BLK = 'quilt@F0EEE6', 'quilt@D9D1BA', 'linoleum@b9bcb8~rough=.55', 'metal_painted@E6DFCD~rough=.36,wear=.06', 'wood_oak', 'plastic_black'
Y = lambda y: RY + y
B = Build('wr')
def bolts(b, pts, n, r=.008, m=STEEL):
    q = V((0, 0, 1)).rotation_difference(V(n)).to_matrix()
    for p in pts: b.lathe(m, [(0, r * .7), (r * .8, r * .7), (r, r * .3), (r, 0)][::-1], p, 6, cls='NC_', lm=0, R=q)
def label(b, p, w, h, n, m='paper'): # a small card on a wall, n: axis it faces
    a = (0.003, w, h) if abs(n[0]) else (w, 0.003, h); b.box(m, a, p, ch=0, cls='NC_', lm=0)

# ================================================================= shell, seen from outside: no lightmap
S = Build('sh')
for s_ in (-1, 1):
    S.bx(WHITE, (X0 - .02, Y(s_ * (YW + .1) - .03), Z - .22), (X1 + .02, Y(s_ * (YW + .1) + .03), Z + H + .1), ch=.012, lm=0) if s_ < 0 else None
    for i in range(5): S.bx(GREY, (X0 + .02 + i * .73, Y(s_ * (YW + .16) - .035), Z - .2), (X0 + .08 + i * .73, Y(s_ * (YW + .16) + .035), Z + H + .08), ch=.006, cls='NC_', lm=0)
    for z in (-.2, 1.2, H + .02): S.bx(GREY, (X0, Y(s_ * (YW + .15) - .03), Z + z), (X1, Y(s_ * (YW + .15) + .03), Z + z + .06), ch=.006, cls='NC_', lm=0)
WY0, WY1, WZ0, WZ1 = -6.62, -6.02, 1.22, 1.78  # window in the north wall (x0, x1, z0, z1)
S.wall(WHITE, (X0 - .02, Y(YW + .07), Z - .22), (X1 + .02, Y(YW + .13), Z + H + .1), [(WY0, WY1, Z + WZ0, Z + WZ1)], lm=0)
S.bx(WHITE, (X0 - .05, Y(-YW - .16), Z + H + .1), (X1 + .06, Y(YW + .16), Z + H + .17), ch=.01, lm=0); S.bx(GREY, (X0, Y(-YW - .1), Z - .3), (X1, Y(YW + .1), Z - .08), ch=.01, lm=0)
for y in (-1.3, 1.3): S.beam(GREY, (X0 - .4, Y(y), Z - .42), (X1 - .1, Y(y), Z - .42), .14, .24, 'I', cls='NC_', lm=0)
S.box(GREY, (.9, .7, .4), (-6.6, Y(-.6), Z + H + .37), ch=.03, lm=0); S.pipe('aluminium', [(-6.2, Y(-.6), Z + H + .42), (-5.4, Y(-.6), Z + H + .42), (-5.4, Y(-.6), Z + H + .1)], .11, 14, .16, lm=0); S.lathe(DK, [(.24, 0), (.24, .02), (0, .02)], (-6.6, Y(-.6), Z + H + .575), 24, cls='NC_', lm=0) # air conditioning on the roof
# entrance wall
for s_ in (-1, 1): S.bx(WHITE, (X0 - .06, min(Y(s_ * .66), Y(s_ * (YW + .13))), Z - .1), (X0, max(Y(s_ * .66), Y(s_ * (YW + .13))), Z + H + .1), ch=.008, lm=0); S.bx(ORG, (X0 - .075, Y(s_ * .69 - .035), Z), (X0 + .012, Y(s_ * .69 + .035), Z + 2.17), ch=.006, lm=0)
S.bx(WHITE, (X0 - .06, Y(-.66), Z + 2.14), (X0, Y(.66), Z + H + .1), ch=.008, lm=0); S.bx(ORG, (X0 - .075, Y(-.725), Z + 2.1), (X0 + .012, Y(.725), Z + 2.17), ch=.006, lm=0)
S.box(DK, (.05, .3, .12), (X0 - .09, Y(0), Z + 2.32), ch=.01, cls='NC_', lm=0); S.box('emissive@BFE8C8~e=5', (.01, .26, .08), (X0 - .117, Y(0), Z + 2.32), ch=0, cls='NC_', lm=0)

# ================================================================= the room, baked
# floor: grey studded rubber, a raised tacky mat at the door, the threshold plate at the hatch
B.bx(RUB, (X0, Y(-YW - .05), Z - .06), (X1 + .06, Y(YW + .05), Z), ch=0)
B.bx('plastic@7FA6C4~rough=.35', (X0 + .16, Y(-.5), Z), (X0 + .94, Y(.5), Z + .006), ch=.003, cls='NC_'); B.bx('metal_plate@a4a49c', (-5.2, Y(-.62), Z), (X1 + .1, Y(.62), Z + .012), ch=.004, cls='NC_')
for s_ in (-1, 1): B.bx('metal_painted@D8A21C~wear=.5', (-5.24, Y(s_ * .62 - .03), Z), (X1 + .02, Y(s_ * .62 + .03), Z + .004), ch=0, cls='NC_')
B.bx('metal_painted@D8A21C~wear=.5', (-5.27, Y(-.65), Z), (-5.21, Y(.65), Z + .004), ch=0, cls='NC_')
# walls inside: kick rail, wainscot, padded panels with straps, a rail, light upper panels
def inner_wall(s_, skip=()):
    y = s_ * YW; f = lambda d0, d1: (Y(min(y - s_ * d0, y - s_ * d1)), Y(max(y - s_ * d0, y - s_ * d1)))
    a, b = f(-.05, .0); hole = [(WY0, WY1, Z + WZ0, Z + WZ1)] if s_ > 0 else []
    B.wall(WHITE, (X0, a, Z), (X1 + .1, b, Z + H), hole)
    a, b = f(0, .025); B.bx(DK, (X0, a, Z), (X1, b, Z + .12), ch=.004); B.bx(CREAM, (X0, a, Z + .13), (X1, b, Z + .78), ch=.006)
    a, b = f(0, .05); B.bx('aluminium~rough=.4', (X0, a, Z + .78), (X1, b, Z + .83), ch=.01)
    n = 3; w = (X1 - X0 - .04) / n
    for i in range(n):
        x0, x1 = X0 + .03 + i * w, X0 + i * w + w - .01
        if s_ > 0 and i == 1: # round the window
            a, b = f(0, .06)
            for (u0, u1, v0, v1) in ((x0, WY0 - .07, .87, 2.02), (WY1 + .07, x1, .87, 2.02), (WY0 - .06, WY1 + .06, .87, WZ0 - .07), (WY0 - .06, WY1 + .06, WZ1 + .07, 2.02)): B.bx(QW, (u0, a, Z + v0), (u1, b, Z + v1), ch=.022)
        else: a, b = f(0, .06); B.bx(QW, (x0, a, Z + .87), (x1, b, Z + 2.02), ch=.03)
        bolts(B, [(x, Y(y - s_ * .026), Z + z) for x in (x0 + .06, (x0 + x1) / 2, x1 - .06) for z in (.18, .73)], (0, -s_, 0))
    for z in (2.05,): a, b = f(0, .035); B.bx('aluminium~rough=.4', (X0, a, Z + z), (X1, b, Z + z + .03), ch=.006)
    for i in range(4): x = X0 + .28 + i * .82; a, b = f(0, .012); B.bx(WHITE, (x - .33, a, Z + 2.12), (x + .37, b, Z + H - .06), ch=.006)
inner_wall(-1); inner_wall(1)
# window frame and pane
y = YW + .02
for (u0, u1, v0, v1) in ((WY0 - .05, WY1 + .05, WZ1, WZ1 + .05), (WY0 - .05, WY1 + .05, WZ0 - .05, WZ0), (WY0 - .05, WY0, WZ0, WZ1), (WY1, WY1 + .05, WZ0, WZ1)): B.bx('aluminium~rough=.35', (u0, Y(YW - .07), Z + v0), (u1, Y(YW + .15), Z + v1), ch=.008, lm=0)
B.bx('glass', (WY0, Y(YW + .06), Z + WZ0), (WY1, Y(YW + .068), Z + WZ1), ch=0, cls='NC_', lm=0); bolts(B, [(x, Y(YW - .07), Z + z) for x in (WY0 - .026, WY1 + .026) for z in (WZ0 - .02, (WZ0 + WZ1) / 2, WZ1 + .02)], (0, -1, 0), .007)
# entrance wall from inside
for s_ in (-1, 1): B.bx(CREAM, (X0, min(Y(s_ * .73), Y(s_ * YW)), Z), (X0 + .03, max(Y(s_ * .73), Y(s_ * YW)), Z + H), ch=.004); B.bx(QW, (X0 + .03, min(Y(s_ * .82), Y(s_ * 1.86)), Z + .87), (X0 + .08, max(Y(s_ * .82), Y(s_ * 1.86)), Z + 2.02), ch=.028)
B.bx(CREAM, (X0, Y(-.73), Z + 2.17), (X0 + .03, Y(.73), Z + H), ch=.004)
# ceiling: a tray with two long diffusers, air slots, a rail with hooks and coiled tethers
B.bx(WHITE, (X0, Y(-YW), Z + H), (X1 + .06, Y(YW), Z + H + .06), ch=0)
for y in (-.86, .86):
    B.box('aluminium~rough=.4', (2.34, .34, .05), (-6.14, Y(y), Z + H - .025), ch=.012); B.box('emissive@F4F7FF~e=14', (2.22, .24, .012), (-6.14, Y(y), Z + H - .052), ch=0, cls='NC_')
    for i in range(6): B.box('aluminium~rough=.4', (.012, .25, .03), (-7.14 + i * .4, Y(y), Z + H - .065), ch=0, cls='NC_', lm=0)
B.box(GREY, (2.3, .3, .03), (-6.2, Y(0), Z + H - .015), ch=.01)
for i in range(22): B.box(DK, (.06, .24, .012), (-7.2 + i * .1, Y(0), Z + H - .034), ch=0, cls='NC_', lm=0)
for y in (-1.45, 1.45):
    B.tube(STEEL, (X0 + .1, Y(y), Z + 2.36), (X1 - .1, Y(y), Z + 2.36), .014, 10, lm=0); [B.tube(STEEL, (x, Y(y), Z + 2.36), (x, Y(y), Z + H), .008, 8, lm=0) for x in (-7.3, -6.2, -5.1)]
# flexible air hoses that hang down for the suits: one on each side
def coil(b, m, pts, r, turns, amp, seg=6, lm=0): # a springy cord along a polyline
    P = [V(p) for p in pts]; n = turns * 10; out = []
    for i in range(n + 1): t = i / n * (len(P) - 1); k = min(int(t), len(P) - 2); p = P[k].lerp(P[k + 1], t - k); d = (P[k + 1] - P[k]).normalized(); u = d.orthogonal().normalized(); w = d.cross(u); a = i / 10 * 2 * math.pi; out.append(p + (u * math.cos(a) + w * math.sin(a)) * amp)
    b.pipe(m, out, r, seg, .004, 'NC_', lm)
def ribbed(b, m, pts, r, lm=0):
    b.pipe(m, pts, r, 12, .22, 'NC_', lm); P = [V(p) for p in pts]
    for a, c in zip(P, P[1:]):
        L = (c - a).length; n = int(L / .032); q = V((0, 0, 1)).rotation_difference((c - a).normalized()).to_matrix()
        for i in range(max(0, n - 6)): b.lathe(m, [(r, -.007), (r * 1.13, 0), (r, .007)], a.lerp(c, (i + 3.5) / n), 12, cls='NC_', lm=0, R=q)
ribbed(B, 'metal_painted@4C7FA0~rough=.5,wear=.03', [(-6.95, Y(1.45), Z + 2.34), (-6.95, Y(1.45), Z + 1.62), (-6.95, Y(1.6), Z + 1.36), (-6.95, Y(1.74), Z + 1.3)], .028); B.lathe('aluminium', [(.034, 0), (.042, .02), (.042, .07), (.03, .09)], (-6.95, Y(1.45), Z + 2.27), 16, cls='NC_', lm=0)
coil(B, 'plastic@C2622A~rough=.4', [(-5.62, Y(-1.45), Z + 2.36), (-5.6, Y(-1.46), Z + 1.72)], .005, 16, .022); coil(B, BLK, [(-5.3, Y(1.45), Z + 2.36), (-5.3, Y(1.45), Z + 1.85)], .0045, 13, .02)

# --- south side: bench with tools, helmet stand, phone, lamp
BX0, BX1 = -7.36, -5.86
B.bx('metal_painted@C9CCC6~wear=.15', (BX0, Y(-1.92), Z + .88), (BX1, Y(-1.42), Z + .915), ch=.008)
for x in (BX0 + .05, BX1 - .05): B.bx(GREY, (x - .02, Y(-1.88), Z), (x + .02, Y(-1.46), Z + .88), ch=.005)
for i in range(3): # drawers
    x = BX0 + .1 + i * .435; B.bx(SAGE, (x, Y(-1.9), Z + .42), (x + .42, Y(-1.47), Z + .86), ch=.008); 
    for k in range(3): z = .44 + k * .14; B.bx(SAGE, (x + .012, Y(-1.47), Z + z), (x + .408, Y(-1.452), Z + z + .125), ch=.006, cls='NC_'); B.pipe(STEEL, [(x + .14, Y(-1.452), Z + z + .07), (x + .14, Y(-1.42), Z + z + .07), (x + .28, Y(-1.42), Z + z + .07), (x + .28, Y(-1.452), Z + z + .07)], .005, 6, .012, 'NC_', 0); label(B, (x + .21, Y(-1.4505), Z + z + .105), .07, .02, (0, 1, 0))
# tray lined with foam, every tool in its own bed
B.bx('fabric@3a3f45', (-7.28, Y(-1.86), Z + .915), (-6.72, Y(-1.5), Z + .94), ch=.006, cls='NC_')
for i, (l, r, m) in enumerate(((.26, .006, STEEL), (.24, .005, STEEL), (.2, .008, BLK), (.18, .005, STEEL))): x = -7.22 + i * .075; B.tube(m, (x, Y(-1.82), Z + .948), (x, Y(-1.82 + l), Z + .948), r, 8, lm=0); B.tube('plastic@B5432C~rough=.4', (x, Y(-1.82), Z + .95), (x, Y(-1.72), Z + .95), .011, 10, lm=0)
B.box('plastic@D8A21C~rough=.4', (.11, .19, .05), (-6.83, Y(-1.68), Z + .965), ch=.012, cls='NC_', lm=0); B.box('screen@7CFF9A~e=1.2', (.07, .05, .004), (-6.83, Y(-1.645), Z + .992), ch=0, cls='NC_', lm=0)
# box of gloves, wipes, roll of tape
B.box('paper@E9EEF0', (.24, .12, .09), (-6.52, Y(-1.76), Z + .96), ch=.004, cls='NC_', lm=0); B.sphere('plastic@9FC0D4~rough=.5', .045, (-6.52, Y(-1.76), Z + 1.005), 12, (1.2, .5, .7), lm=0)
B.lathe('metal_painted@E8E6DC~rough=.4,wear=.02', [(0, 0), (.055, 0), (.055, .16), (.045, .175), (.02, .178), (.02, .19), (0, .19)], (-6.28, Y(-1.76), Z + .915), 20, cls='NC_', lm=0); B.sphere('paper', .02, (-6.28, Y(-1.76), Z + 1.11), 8, (.7, .7, 1.6), lm=0)
B.lathe('plastic@B9B4A2', [(.028, 0), (.05, 0), (.05, .045), (.028, .045), (.028, 0)], (-6.36, Y(-1.56), Z + .915), 24, cls='NC_', lm=0)
# helmet stand with a spare helmet under a cloth cap
B.cyl(GREY, .07, .02, (-6.05, Y(-1.68), Z + .915), 24, ch=.004, cls='NC_', lm=0); B.tube(STEEL, (-6.05, Y(-1.68), Z + .93), (-6.05, Y(-1.68), Z + 1.03), .014, 10, lm=0)
B.lathe(STEEL, [(.125, 0), (.14, .0), (.14, .035), (.12, .035)], (-6.05, Y(-1.68), Z + 1.02), 32, cls='NC_', lm=0); HP = V((-6.05, Y(-1.68), Z + 1.05)); HR = Matrix.Rotation(math.radians(25), 3, 'Z')
B.sphere('metal_painted@F2F1EC~rough=.22,wear=.02', .165, HP + V((0, 0, .17)), 32, (1, 1.08, 1.05), lm=0, R=HR); B.sphere('chrome@C99A48', .158, HP + HR @ V((0, .035, .18)), 32, (.9, 1, .78), lm=0, R=HR); B.lathe('aluminium', [(.115, 0), (.14, 0), (.14, .04), (.115, .04)], HP, 32, cls='NC_', lm=0)
for s_ in (-1, 1): B.lathe('metal_dark', [(0, 0), (.035, 0), (.035, .03), (0, .03)], HP + HR @ V((s_ * .155, 0, .19)), 16, cls='NC_', lm=0, R=HR @ rotm((0, 90 * s_, 0)))
# peg board above: tools on tethers
B.bx('metal_painted@B8BDB6~rough=.5', (-7.34, Y(-1.885), Z + 1.22), (-6.44, Y(-1.875), Z + 1.92), ch=.003, cls='NC_')
for i in range(12):
    for k in range(9): B.box(DK, (.008, .002, .008), (-7.28 + i * .072, Y(-1.8742), Z + 1.27 + k * .075), ch=0, cls='NC_', lm=0)
for i, (x, z, l) in enumerate(((-7.2, 1.8, .24), (-7.1, 1.8, .2), (-7.0, 1.8, .17), (-6.9, 1.8, .14))): B.box(STEEL, (.022, .008, l), (x, Y(-1.865), Z + z - l / 2), ch=.003, cls='NC_', lm=0); B.lathe(STEEL, [(.012, -.005), (.024, -.005), (.024, .005), (.012, .005)], (x, Y(-1.865), Z + z - l), 12, cls='NC_', lm=0, R=rotm((90, 0, 0)))
B.pipe(ORG, [(-6.62, Y(-1.86), Z + 1.84), (-6.52, Y(-1.86), Z + 1.62), (-6.68, Y(-1.86), Z + 1.42), (-6.76, Y(-1.86), Z + 1.7), (-6.62, Y(-1.86), Z + 1.84)], .008, 6, .06, 'NC_', 0)
B.tube('plastic@B5432C~rough=.4', (-7.2, Y(-1.86), Z + 1.3), (-6.95, Y(-1.86), Z + 1.3), .018, 12, lm=0); B.tube(BLK, (-6.95, Y(-1.86), Z + 1.3), (-6.88, Y(-1.86), Z + 1.3), .028, 14, lm=0)
# wall phone and its card
B.box('plastic@C9C2AE~rough=.4', (.13, .06, .24), (-6.0, Y(-1.86), Z + 1.72), ch=.015, cls='NC_', lm=0); B.capsule(BLK, (-6.0, Y(-1.81), Z + 1.63), (-6.0, Y(-1.81), Z + 1.81), .017, seg=10, lm=0); B.sphere(BLK, .03, (-6.0, Y(-1.82), Z + 1.62), 12, (1, .7, .9), lm=0); B.sphere(BLK, .03, (-6.0, Y(-1.82), Z + 1.82), 12, (1, .7, .9), lm=0); coil(B, BLK, [(-6.0, Y(-1.84), Z + 1.6), (-5.98, Y(-1.8), Z + 1.38), (-5.92, Y(-1.84), Z + 1.58)], .0035, 18, .011, 5)
# rubbish bin, extinguisher, folded blankets below the bench
B.cyl('metal_painted@A52A1C~rough=.35', .075, .42, (-5.62, Y(-1.8), Z + .3), 24, ch=.03, cls='NC_'); B.lathe(BLK, [(.03, 0), (.03, .05), (.05, .06), (.05, .08), (0, .1)], (-5.62, Y(-1.8), Z + .72), 14, cls='NC_', lm=0); B.pipe(BLK, [(-5.62, Y(-1.75), Z + .78), (-5.54, Y(-1.72), Z + .74), (-5.53, Y(-1.74), Z + .42)], .012, 8, .06, 'NC_', 0); B.box(STEEL, (.17, .03, .02), (-5.62, Y(-1.8), Z + .55), ch=0, cls='NC_', lm=0)
B.box('metal_painted@D8D2BC', (.34, .3, .36), (-7.0, Y(-1.68), Z + .2), ch=.03); B.box(DK, (.2, .22, .02), (-7.0, Y(-1.68), Z + .385), ch=.004, cls='NC_', lm=0)

# --- north side: a seat to pull boots on, clip boards, suit cart, bottles
B.bx(OAK, (-7.3, Y(1.5), Z + .44), (-6.52, Y(1.86), Z + .48), ch=.012); [B.bx(GREY, (x - .015, Y(1.54), Z), (x + .015, Y(1.84), Z + .44), ch=.004) for x in (-7.2, -6.62)]
B.box('fabric@47606e', (.36, .3, .07), (-7.08, Y(1.68), Z + .515), ch=.03, cls='NC_')
for s_ in (-1, 1): B.box('rubber@5a5f63', (.1, .27, .05), (-6.76 + s_ * .07, Y(1.62), Z + .025), ch=.018, cls='NC_', lm=0); B.capsule('fabric@9fb0b8', (-6.76 + s_ * .07, Y(1.7), Z + .06), (-6.76 + s_ * .07, Y(1.7), Z + .2), .05, .056, 12, lm=0) # overshoes
for i in range(3): # clip boards
    x = -5.72 + i * .27; B.box(OAK if i != 1 else 'metal_painted@8FA39A', (.2, .006, .3), (x, Y(1.876), Z + 1.62), ch=.002, cls='NC_', lm=0); B.box('paper', (.18, .003, .25), (x, Y(1.871), Z + 1.605), ch=0, cls='NC_', lm=0); B.box(STEEL, (.08, .014, .03), (x, Y(1.866), Z + 1.755), ch=.003, cls='NC_', lm=0)
    marker(f'wr_clip{i}', (x, Y(1.868), Z + 1.605))
# suit cart: fan, gauges, two hoses; checks a suit before its wearer goes through the hatch
cx, cy = -5.72, 1.62
B.box('metal_painted@D6CFBA~rough=.4,wear=.15', (.62, .42, .66), (cx, Y(cy), Z + .47), ch=.025); B.box(DK, (.54, .02, .3), (cx, Y(cy - .215), Z + .6), ch=.006, cls='NC_', lm=0)
for i in range(3): B.lathe(STEEL, [(.052, 0), (.06, .004), (.06, .02), (.05, .024)], (cx - .17 + i * .17, Y(cy - .222), Z + .64), 28, cls='NC_', lm=0, R=rotm((90, 0, 0))); B.lathe('paper@F4F0E2', [(0, 0), (.051, 0)][::-1], (cx - .17 + i * .17, Y(cy - .236), Z + .64), 24, cls='NC_', lm=0, R=rotm((90, 0, 0))); B.box(BLK, (.004, .003, .045), (cx - .17 + i * .17 + .01, Y(cy - .239), Z + .652), rot=(0, 25 - i * 30, 0), ch=0, cls='NC_', lm=0)
for i, m in enumerate(('emissive@7CFF9A~e=4', 'emissive@7CFF9A~e=4', 'emissive@FFC060~e=1.5', 'plastic@8a2018')): B.lathe(m, [(0, .008), (.009, .005), (.01, 0)][::-1], (cx - .19 + i * .06, Y(cy - .226), Z + .505), 10, cls='NC_', lm=0, R=rotm((90, 0, 0)))
B.lathe(BLK, [(.02, 0), (.02, .02), (0, .022)], (cx + .16, Y(cy - .226), Z + .505), 16, cls='NC_', lm=0, R=rotm((90, 0, 0)))
for i in range(9): B.box(DK, (.4, .004, .008), (cx, Y(cy - .2125), Z + .2 + i * .022), ch=0, cls='NC_', lm=0)
for sx in (-1, 1):
    for sy in (-1, 1): B.lathe(BLK, [(0, -.018), (.05, -.018), (.05, .018), (0, .018)], (cx + sx * .24, Y(cy + sy * .15), Z + .06), 16, cls='NC_', lm=0, R=rotm((90, 0, 0))); B.tube(STEEL, (cx + sx * .24, Y(cy + sy * .15), Z + .06), (cx + sx * .24, Y(cy + sy * .15), Z + .15), .012, 8, lm=0)
B.pipe(STEEL, [(cx - .26, Y(cy + .1), Z + .8), (cx - .26, Y(cy + .1), Z + 1.0), (cx + .26, Y(cy + .1), Z + 1.0), (cx + .26, Y(cy + .1), Z + .8)], .013, 10, .06, 'NC_', 0)
for i, c in enumerate(('4C7FA0', 'A33A26')): B.lathe('aluminium', [(.03, 0), (.035, .01), (.035, .05), (.028, .06)], (cx - .12 + i * .2, Y(cy), Z + .8), 14, cls='NC_', lm=0); ribbed(B, f'metal_painted@{c}~rough=.5,wear=.03', [(cx - .12 + i * .2, Y(cy), Z + .84), (cx - .12 + i * .2, Y(cy - .02), Z + 1.12), (cx - .02 + i * .16, Y(cy + .1), Z + 1.18), (cx - .02 + i * .16, Y(cy + .14), Z + .84)], .022)
marker('wr_cart', (cx, Y(cy - .24), Z + .64))
for i in range(2): x = -5.02 + i * .16; B.cyl(f'metal_painted@{("5C7F6A", "D8D8D0")[i]}~rough=.35', .065, .62, (x, Y(1.83), Z + .02), 22, ch=.05, cls='NC_'); B.lathe('brass', [(.018, 0), (.018, .04), (.03, .05), (.03, .075), (0, .08)], (x, Y(1.83), Z + .64), 12, cls='NC_', lm=0)
B.box(STEEL, (.36, .02, .03), (-4.94, Y(1.76), Z + .42), ch=.004, cls='NC_', lm=0)
# shelf over the padded wall with folded bags
B.bx('aluminium~rough=.4', (-7.4, Y(1.64), Z + 2.08), (-6.75, Y(1.93), Z + 2.095), ch=.004); [B.box(m, (w, .24, .13), (x, Y(1.79), Z + 2.165), ch=.045, cls='NC_', lm=0) for m, w, x in (('fabric@c8693a', .24, -7.24), ('fabric@dcd6c4', .3, -6.94))]
marker('wr_sign', (-5.95, Y(YW - .065), Z + 2.29)); marker('wr_names', (X0 + .085, Y(-1.34), Z + 1.45), yaw=-90); marker('wr_list', (X0 + .085, Y(1.34), Z + 1.45), yaw=-90); marker('wr_scr', (-5.35, Y(-YW + .075), Z + 1.5), yaw=180)
B.box(DK, (.56, .05, .4), (-5.35, Y(-YW + .045), Z + 1.5), ch=.015, cls='NC_', lm=0) # the picture from the flight deck
for x, z in ((-5.55, 1.27), (-5.15, 1.27)): B.lathe(BLK, [(.012, 0), (.012, .012), (0, .013)], (x, Y(-YW + .07), Z + z + .055), 10, cls='NC_', lm=0, R=rotm((90, 0, 0)))

# ================================================================= seal against the hull, hull skin with a real opening
HW, HH = .56, 2.02; HA = math.asin(HW / R0)
for s_ in (-1, 1): # bellows: folds of grey cloth from the room to the hull
    for k in range(4):
        x = X1 + .02 + k * .028; B.box('fabric@8b8f90', (.03, .05 + .03 * (k % 2), 2.62), (x, Y(s_ * (.86 + .05 * k - .02 * (k % 2))), Z + 1.2), ch=.012, cls='NC_')
    B.bx('fabric@a3a6a5', (X1 + .03, min(Y(s_ * .84), Y(s_ * YW)), Z - .1), (X1 + .1, max(Y(s_ * .84), Y(s_ * YW)), Z + H), ch=.02); B.capsule('rubber@4a4d4f', (X1 + .16, Y(s_ * .84), Z), (X1 + .16, Y(s_ * .84), Z + 2.3), .07, seg=14, cls='NC_', lm=1)
B.bx('fabric@a3a6a5', (X1 + .03, Y(-.86), Z + 2.26), (X1 + .1, Y(.86), Z + H), ch=.02); B.capsule('rubber@4a4d4f', (X1 + .2, Y(-.84), Z + 2.3), (X1 + .2, Y(.84), Z + 2.3), .08, seg=14, cls='NC_')
B.bx('rubber@4a4d4f', (X1 + .02, Y(-.86), Z - .1), (-4.2, Y(.86), Z - .004), ch=0) # sill
# skin 168..192 degrees, z 76.8..81.4 with the opening left out
vs, F, U = [], [], []; angs = sorted({math.radians(a) for a in range(168, 193, 3)} | {math.pi - HA, math.pi + HA}); zs = [76.8, Z, Z + HH, 79.1 if 79.1 > Z + HH else Z + 1, 81.4]; zs = sorted(set(zs))
for a in angs:
    for z in zs: vs.append((R0 * math.cos(a), RY + R0 * math.sin(a), z))
for i in range(len(angs) - 1):
    for j in range(len(zs) - 1):
        m = (angs[i] + angs[i + 1]) / 2
        if abs(m - math.pi) < HA and Z - .01 < zs[j] and zs[j + 1] < Z + HH + .01: continue
        a, b = i * len(zs) + j, (i + 1) * len(zs) + j; F.append((a, b, b + 1, a + 1)); U.append([(angs[i] * R0, zs[j]), (angs[i + 1] * R0, zs[j]), (angs[i + 1] * R0, zs[j + 1]), (angs[i] * R0, zs[j + 1])])
S.add(CR, vs, F, '', 0, U); S.add('metal_dark', [(v[0] * .985, RY + (v[1] - RY) * .985, v[2]) for v in vs], [f[::-1] for f in F], 'NC_', 0, None)
# jambs of the opening, frame, bolts
xh = -math.sqrt(R0 ** 2 - HW ** 2)
for s_ in (-1, 1): B.bx(STEEL, (xh - .05, min(Y(s_ * HW), Y(s_ * (HW + .07))), Z), (-3.86, max(Y(s_ * HW), Y(s_ * (HW + .07))), Z + HH), ch=.006); B.capsule('rubber@2c2e30', (xh - .06, Y(s_ * (HW + .03)), Z + .03), (xh - .06, Y(s_ * (HW + .03)), Z + HH), .016, seg=10, lm=0)
B.bx(STEEL, (-4.26, Y(-HW - .07), Z + HH), (-3.86, Y(HW + .07), Z + HH + .07), ch=.006); B.bx('metal_plate@8f8f88', (-4.27, Y(-HW - .07), Z - .05), (-3.86, Y(HW + .07), Z + .004), ch=.004); B.capsule('rubber@2c2e30', (-4.28, Y(-HW), Z + HH + .03), (-4.28, Y(HW), Z + HH + .03), .016, seg=10, lm=0)
bolts(B, [(xh - .05, Y(s_ * (HW + .045)), Z + .12 + i * .16) for s_ in (-1, 1) for i in range(12)], (-1, 0, 0), .009)

# ================================================================= airlock: a padded box as deep as an arm is long, the inner hatch at its end
AX0, AX1, AW, AH = -3.86, -2.36, .8, 2.14
B.bx('metal_plate@8a8c84', (AX0, Y(-AW), Z - .05), (AX1, Y(AW), Z), ch=0); B.bx(CREAM, (AX0, Y(-AW), Z + AH), (AX1, Y(AW), Z + AH + .05), ch=0)
for s_ in (-1, 1):
    B.bx(CREAM, (AX0, min(Y(s_ * AW), Y(s_ * (AW + .05))), Z), (AX1, max(Y(s_ * AW), Y(s_ * (AW + .05))), Z + AH), ch=0); B.bx(CREAM, (AX0 - .02, min(Y(s_ * (HW + .05)), Y(s_ * (AW + .04))), Z - .02), (AX0 + .03, max(Y(s_ * (HW + .05)), Y(s_ * (AW + .04))), Z + AH), ch=.004)
    for i in range(2): B.bx(QC, (AX0 + .1 + i * .7, min(Y(s_ * AW), Y(s_ * (AW - .05))), Z + .5), (AX0 + .74 + i * .7, max(Y(s_ * AW), Y(s_ * (AW - .05))), Z + 1.86), ch=.025); B.bx(SAGE, (AX0 + .1 + i * .7, min(Y(s_ * AW), Y(s_ * (AW - .02))), Z + .08), (AX0 + .74 + i * .7, max(Y(s_ * AW), Y(s_ * (AW - .02))), Z + .44), ch=.008)
    B.pipe('metal_painted@2F5F9E~rough=.35', [(AX0 + .2, Y(s_ * (AW - .04)), Z + 1.02), (AX0 + .2, Y(s_ * (AW - .12)), Z + 1.02), (AX1 - .3, Y(s_ * (AW - .12)), Z + 1.02), (AX1 - .3, Y(s_ * (AW - .04)), Z + 1.02)], .015, 10, .05, 'NC_', 0)
B.bx(CREAM, (AX0 - .02, Y(-HW - .08), Z + HH + .05), (AX0 + .03, Y(HW + .08), Z + AH), ch=.004)
B.box(DK, (.5, .16, .05), (-3.2, Y(0), Z + AH - .025), ch=.012, cls='NC_'); B.box('emissive@FFD6A0~e=16', (.44, .1, .01), (-3.2, Y(0), Z + AH - .052), ch=0, cls='NC_'); marker('lock_lamp', (-3.2, RY, Z + AH - .1))
for s_ in (-1, 1): B.box(CREAM, (1.36, .07, .06), (-3.1, Y(s_ * (AW - .04)), Z + AH - .03), ch=.008, cls='NC_', lm=0); B.box('emissive@FFE2BC~e=26', (1.28, .05, .008), (-3.1, Y(s_ * (AW - .04)), Z + AH - .064), ch=0, cls='NC_')
B.bx(CREAM, (AX1, Y(-AW), Z), (AX1 + .05, Y(AW), Z + AH), ch=0) # end wall, the round hatch in it
q = rotm((0, -90, 0)); HZ = Z + 1.1
B.lathe('metal_painted@A9ABA2~rough=.5,wear=.25', [(.66, 0), (.75, .0), (.75, .05), (.7, .07), (.66, .05)], (AX1, RY, HZ), 56, R=q, cls='NC_'); B.lathe('metal_painted@B7B8AE~rough=.45,wear=.25', [(0, .03), (.3, .035), (.6, .02), (.655, .0)][::-1], (AX1, RY, HZ), 56, R=q, cls='NC_')
for i in range(6): a = math.radians(30 + 60 * i); d = V((0, math.cos(a), math.sin(a))); c = V((AX1 - .05, RY, HZ)); B.beam('metal_dark', c + d * .2, c + d * .62, .035, .02, lm=0); B.box('metal_painted@D8862A~rough=.45', (.04, .07, .07), c + d * .66, R=Matrix.Rotation(a, 3, 'X'), ch=.008, cls='NC_', lm=0)
bolts(B, [(AX1 - .052, RY + .725 * math.cos(a), HZ + .725 * math.sin(a)) for a in [math.radians(7.5 + 15 * i) for i in range(24)]], (-1, 0, 0), .01)
B.box(DK, (.03, .2, .13), (AX1 - .015, Y(.0), Z + 2.0), ch=.01, cls='NC_', lm=0); marker('lock_light', (AX1 - .035, RY, Z + 2.0)); marker('lock_label', (AX1 - .006, Y(-.62), Z + 1.92), yaw=90); marker('lock_in', (-3.1, RY, Z)); marker('lock_hatch', (AX1, RY, HZ))

# ================================================================= moving parts
def joined(b, name):
    ob = b.finish(); bpy.ops.object.select_all(action='DESELECT')
    for o in ob: o.select_set(True)
    bpy.context.view_layer.objects.active = ob[0]; bpy.ops.object.join(); ob[0].name = name; return ob[0]
def wheel(b, p, r=.16, m='metal_painted@B5281C~rough=.35,wear=.2', ax=-1):
    R = rotm((0, -90, 0)); x, y, z = p; b.lathe(m, [(r + .013 * math.cos(t), .013 * math.sin(t)) for t in [i * math.pi / 5 for i in range(11)]], p, 40, cls='NC_', lm=0, R=R); b.lathe(STEEL, [(0, .03), (.03, .025), (.034, -.02), (.02, -.09)][::-1], p, 18, cls='NC_', lm=0, R=R)
    for t in (0, 60, 120): a = math.radians(t + 15); d = V((0, math.cos(a), math.sin(a))) * r; b.tube(m, V(p) - d, V(p) + d, .009, 8, lm=0)
D = Build('hatch'); xo = -4.36 # outer face plane of the hatch, slightly proud of the hull; hinge on the south side, swings into the room
D.box(CR, (.07, 2 * HW + .04, HH + .02), (xo, RY, Z + HH / 2 + .012), ch=.03); D.box(STEEL, (.05, 2 * HW - .04, HH - .06), (xo + .055, RY, Z + HH / 2 + .012), ch=.012)
D.box(QC, (.03, 2 * HW - .2, .74), (xo + .092, RY, Z + .5), ch=.014, cls='NC_'); D.box(QC, (.03, 2 * HW - .2, .34), (xo + .092, RY, Z + 1.76), ch=.014, cls='NC_')
D.box('metal_painted@C9C2AE~rough=.4,wear=.15', (.02, .8, 1.62), (xo - .04, RY, Z + 1.0), ch=.008)
PZ = Z + 1.56
D.lathe(STEEL, [(.115, 0), (.165, 0), (.165, .02), (.15, .03), (.115, .022)], (xo - .045, RY, PZ), 32, cls='NC_', R=q); D.lathe('screen@FFC890~e=.55', [(.116, .006), (0, .006)], (xo - .045, RY, PZ), 32, cls='NC_', R=q); bolts(D, [(xo - .072, RY + .142 * math.cos(a), PZ + .142 * math.sin(a)) for a in [i * math.pi / 6 for i in range(12)]], (-1, 0, 0), .007)
for s_ in (-1, 1):
    for z in (.3, 1.0, 1.72): D.box('metal_dark', (.03, .13, .04), (xo - .055, Y(s_ * (HW - .1)), Z + z), ch=.006, cls='NC_'); D.box('metal_painted@D8862A~rough=.45', (.036, .04, .06), (xo - .057, Y(s_ * (HW - .02)), Z + z), ch=.006, cls='NC_')
for z in (.28, 1.0, 1.74): D.tube(STEEL, (xo - .02, Y(-HW - .045), Z + z - .11), (xo - .02, Y(-HW - .045), Z + z + .11), .03, 14); D.box(STEEL, (.03, .16, .1), (xo - .035, Y(-HW + .03), Z + z), ch=.008)
D.pipe('metal_painted@D8A21C~wear=.25', [(xo - .05, Y(.36), Z + 1.18), (xo - .12, Y(.36), Z + 1.18), (xo - .12, Y(.36), Z + .9), (xo - .05, Y(.36), Z + .9)], .013, 10, .03); D.pipe('metal_painted@2F5F9E~rough=.35', [(xo + .08, Y(.3), Z + 1.35), (xo + .15, Y(.3), Z + 1.35), (xo + .15, Y(-.3), Z + 1.35), (xo + .08, Y(-.3), Z + 1.35)], .014, 10, .04)
joined(D, 'DYN_hatch'); marker('hatch_hinge', (xo - .02, Y(-HW - .045), Z)); marker('hatch_face', (xo - .052, RY, Z + .56), yaw=90)
D = Build('wheel'); wheel(D, (xo - .14, RY, Z + 1.04)); joined(D, 'DYN_hatchwheel'); marker('hatch_wheel', (xo - .14, RY, Z + 1.04))
D = Build('lw'); wheel(D, (AX1 - .14, RY, HZ), .19); joined(D, 'DYN_lockwheel'); marker('lock_wheel', (AX1 - .14, RY, HZ))
for s_, n in ((-1, 'S'), (1, 'N')): # swing doors with a large pane
    D = Build('d' + n); a, b = sorted((Y(s_ * .012), Y(s_ * .645))); x = X0 - .03
    for (u0, u1, v0, v1) in ((a, b, .03, .78), (a, b, 1.94, 2.09), (a, a + .085, .78, 1.94), (b - .085, b, .78, 1.94)): D.bx(WHITE, (x - .02, u0, Z + v0), (x + .02, u1, Z + v1), ch=.006)
    D.bx('glass', (x - .004, a + .08, Z + .77), (x + .004, b - .08, Z + 1.95), ch=0, cls='NC_'); D.bx('metal_brushed', (x - .024, a + .03, Z + .06), (x + .024, b - .03, Z + .3), ch=.003); D.bx('rubber@3a3c3e', (x - .012, min(Y(0), Y(s_ * .02)), Z + .03), (x + .012, max(Y(0), Y(s_ * .02)), Z + 2.09), ch=.004)
    D.tube('aluminium', (x - .06, Y(s_ * .1), Z + .92), (x - .06, Y(s_ * .1), Z + 1.3), .013, 10); [D.tube('aluminium', (x - .06, Y(s_ * .1), Z + z), (x, Y(s_ * .1), Z + z), .009, 8) for z in (.95, 1.27)]; joined(D, 'DYN_wr_door' + n); marker('wr_door' + n, (x, Y(s_ * .65), Z))
marker('wr_in', (-6.0, RY, Z))
# plain walls to bump into, instead of every shelf and handle
def solid(a, b): S.bx('plaster', a, b, ch=0, cls='COL_', lm=0)
solid((BX0, Y(-2), Z), (BX1, Y(-1.42), Z + 1.6)); solid((-7.32, Y(1.48), Z), (-6.5, Y(2), Z + .5)); solid((cx - .33, Y(1.38), Z), (cx + .33, Y(2), Z + 1.2)); solid((-5.12, Y(1.72), Z), (-4.75, Y(2), Z + 1.4)); solid((-5.75, Y(-2), Z), (-5.5, Y(-1.68), Z + 1.4)); solid((AX1 - .1, Y(-1), Z), (AX1 + .1, Y(1), Z + 2.4))

if 'geo' in ARGS: B.finish(); S.finish(); export('earth_white'); sys.exit(0)
objs = [o for o in B.finish() if not o.name.startswith('COL_')]; S.finish()
draft = 'draft' in ARGS; ob = bakeable(objs); dawn(0, .55); _ = [bpy.data.objects.remove(o) for o in list(bpy.context.scene.objects) if o.type == 'LIGHT']
bake_fixed('earth_white', ob, size=512 if draft else 1024, samples=24 if draft else 160, bounces=6); export('earth_white')
