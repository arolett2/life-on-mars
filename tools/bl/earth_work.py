"""The working corner of the pad, where the last propellant goes in (earth_work.glb): LOX trailer, valve skid, frosted hoses, scissor lift, electric tug, tea table. No lightmap: it stands in the open.
Moving: DYN_scis_base, DYN_scis_top (arms are built in src/scenes/earth/padwork.js), DYN_tug. Run on a Mac: Blender -b --python tools/bl/earth_work.py"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.argv = sys.argv[:1]
import mac
from earth_lib import *
reset(); random.seed(5)
WHT, YEL, GREY, DK, STEEL, RED, BLU, ORG = 'metal_painted@E2E0D6~rough=.4,wear=.2', 'metal_painted@D8A21C~wear=.45', 'metal_painted@8F9290~wear=.3', 'metal_painted@2E3034~wear=.3', 'metal_brushed', 'metal_painted@B5281C~rough=.4,wear=.3', 'metal_painted@2F5F9E~rough=.4,wear=.3', 'metal_painted@C2622A~wear=.35'
FROST, RUB = 'plaster@F2F6F9~rough=.86', 'rubber'
G = Build('wk'); X90, Y90 = rotm((0, 90, 0)), rotm((90, 0, 0))
def tyre(b, p, r=.5, w=.3, R=Y90):
    b.lathe(RUB, [(r * .55, -w / 2), (r * .93, -w / 2), (r, -w * .32), (r, w * .32), (r * .93, w / 2), (r * .55, w / 2)], p, 30, cls='NC_', lm=0, R=R)
    b.lathe(GREY, [(0, -w * .32), (r * .2, -w * .34), (r * .24, -w * .16), (r * .5, -w * .2), (r * .56, -w * .44), (r * .56, w * .44), (r * .5, w * .2), (r * .24, w * .16), (r * .2, w * .34), (0, w * .32)], p, 22, cls='NC_', lm=0, R=R)
    for i in range(6): a = i * math.pi / 3; b.lathe(DK, [(0, w * .23), (.018, w * .23), (.018, -w * .23), (0, -w * .23)][::-1], V(p) + R @ V((math.cos(a) * r * .36, math.sin(a) * r * .36, 0)), 6, cls='NC_', lm=0, R=R)
def valve(b, p, r=.15, m=RED, R=None): # hand wheel with three spokes, axis z of R
    R = R or Matrix.Identity(3); b.lathe(m, [(r + .013 * math.cos(t), .013 * math.sin(t)) for t in [i * math.pi / 4 for i in range(9)]], p, 28, cls='NC_', lm=0, R=R); b.tube(STEEL, V(p) - R @ V((0, 0, .16)), V(p) + R @ V((0, 0, .025)), .014, 8, lm=0)
    for t in (0, 60, 120): a = math.radians(t); d = R @ V((math.cos(a), math.sin(a), 0)) * r; b.tube(m, V(p) - d, V(p) + d, .008, 6, lm=0)
def flange(b, p, r, m=STEEL, R=None, h=.05):
    b.lathe(m, [(0, -h / 2), (r, -h / 2), (r, h / 2), (0, h / 2)], p, 20, cls='NC_', lm=0, R=R)
    for i in range(8): a = i * math.pi / 4; b.lathe(DK, [(0, -h / 2 - .018), (.014, -h / 2 - .018), (.014, h / 2 + .018), (0, h / 2 + .018)], V(p) + (R or Matrix.Identity(3)) @ V((math.cos(a) * r * .82, math.sin(a) * r * .82, 0)), 6, cls='NC_', lm=0, R=R)
def dial(b, p, r=.07, R=Y90): b.lathe(STEEL, [(0, -.03), (r, -.03), (r, .012), (r * .88, .016), (r * .88, .006)], p, 22, cls='NC_', lm=0, R=R); b.lathe('paper@F4F1E4', [(r * .88, .006), (0, .006)], p, 22, cls='NC_', lm=0, R=R); d = R @ V((r * .5, r * .3, .009)); b.beam(RED, V(p) + R @ V((0, 0, .009)), V(p) + d, .006, .003, lm=0)

# ---------------------------------------------------------------- the trailer: a white vacuum bottle on two axles, plumbing at the west end
tx0, tx1, ty = 1.6, 10.6, 171.0
G.lathe(WHT, [(0, 0), (.45, .04), (.82, .17), (1.05, .4), (1.13, .72), (1.13, 8.0), (1.05, 8.32), (.82, 8.55), (.45, 8.68), (0, 8.72)], (tx0 + .7, ty, 1.95), 56, cls='', lm=0, R=X90)
for x in (1.3, 3.3, 5.3, 7.3): G.lathe(GREY, [(1.13, -.05), (1.165, -.04), (1.165, .04), (1.13, .05)], (tx0 + .7 + x, ty, 1.95), 56, cls='NC_', lm=0, R=X90)
G.lathe(BLU, [(1.134, -.36), (1.137, -.36), (1.137, .36), (1.134, .36)], (tx0 + 5.0, ty, 1.95), 56, cls='NC_', lm=0, R=X90)
for s_ in (-1, 1): G.beam(DK, (tx0 + .5, ty + s_ * .48, .86), (tx1 + .5, ty + s_ * .48, .86), .11, .22, 'I', lm=0); G.beam(DK, (tx0 + 1.0, ty + s_ * 1.14, .5), (tx0 + 6.0, ty + s_ * 1.14, .5), .05, .12, lm=0)
for x in (tx0 + 1.3, tx0 + 4.6, tx0 + 8.2): G.bx(DK, (x - .12, ty - 1.0, .92), (x + .12, ty + 1.0, 1.22), ch=.03, cls='NC_', lm=0); G.prism(DK, [(-1.05, 0), (1.05, 0), (1.12, .5), (.7, .24), (0, .1), (-.7, .24), (-1.12, .5)], .1, (x - .05, ty, 1.0), R=X90 @ rotm((0, 0, 90)), cls='NC_', lm=0)
for x in (tx0 + 6.9, tx0 + 8.05):
    for s_ in (-1, 1): tyre(G, (x, ty + s_ * .98, .5)); 
    G.tube(DK, (x, ty - .9, .5), (x, ty + .9, .5), .07, 10, lm=0)
for s_ in (-1, 1): G.bx(DK, (tx0 + 6.2, ty + s_ * .98 - .2, 1.05), (tx0 + 8.75, ty + s_ * .98 + .2, 1.08), ch=.01, cls='NC_', lm=0); G.beam(STEEL, (tx0 + 2.4, ty + s_ * .5, .1), (tx0 + 2.4, ty + s_ * .5, .9), .1, lm=0); G.box(DK, (.34, .3, .04), (tx0 + 2.4, ty + s_ * .5, .1), ch=.01, cls='NC_', lm=0)
G.bx(GREY, (tx0 + 1.6, ty - .22, 3.09), (tx0 + 8.9, ty + .22, 3.12), ch=.004, cls='NC_', lm=0); G.pipe(YEL, [(tx0 + 1.6, ty + .3, 3.1), (tx0 + 1.6, ty + .3, 3.75), (tx0 + 8.9, ty + .3, 3.75), (tx0 + 8.9, ty + .3, 3.1)], .02, 8, .1, lm=0); [G.tube(YEL, (tx0 + x, ty + .3, 3.1), (tx0 + x, ty + .3, 3.75), .016, 8, lm=0) for x in (3.4, 5.2, 7.0)]
G.lathe(STEEL, [(0, .3), (.12, .3), (.12, .2), (.2, .18), (.2, 0)][::-1], (tx0 + 4.4, ty, 3.1), 20, cls='NC_', lm=0); G.pipe(FROST, [(tx0 + 4.9, ty - .1, 3.1), (tx0 + 4.9, ty - .1, 3.6), (tx0 + 5.3, ty - .1, 3.72)], .05, 10, .15, lm=0)
for i in range(7): z = .75 + i * .36; G.tube(GREY, (tx1 + .52 - .0, ty - .75, z), (tx1 + .52, ty - .35, z), .016, 8, lm=0)
for y in (-.75, -.35): G.pipe(GREY, [(tx1 + .52, ty + y, .7), (tx1 + .52, ty + y, 3.3), (tx1 + .1, ty + y, 3.3)], .02, 8, .15, lm=0)
# plumbing cabinet, doors folded open
G.bx(GREY, (tx0 - .1, ty - .95, .72), (tx0 + .62, ty + .95, .78), ch=.01, lm=0); G.bx(WHT, (tx0 + .5, ty - .95, .78), (tx0 + .6, ty + .95, 1.95), ch=.01, lm=0); G.bx(WHT, (tx0 - .1, ty - .95, 1.93), (tx0 + .62, ty + .95, 1.99), ch=.015, lm=0)
for s_ in (-1, 1): G.box(WHT, (.72, .04, 1.16), (tx0 - .42, ty + s_ * 1.02, 1.36), rot=(0, 0, -s_ * 14), ch=.012, lm=0)
for i, y in enumerate((-.6, -.2, .25)): G.pipe(FROST if i < 2 else 'copper', [(tx0 + .5, ty + y, 1.7), (tx0 + .25, ty + y, 1.7), (tx0 + .25, ty + y, 1.0), (tx0 - .12, ty + y, .98)], .055 if i < 2 else .03, 12, .1, lm=0); valve(G, (tx0 + .02, ty + y, 1.36), .11, RED if i else BLU, R=rotm((0, -90, 0))); flange(G, (tx0 - .1, ty + y, .98), .1, R=X90)
for y in (.5, .72): dial(G, (tx0 + .48, ty + y, 1.62), .085, R=rotm((0, -90, 0)))
G.box(YEL, (.02, .34, .22), (tx0 + .49, ty + .61, 1.3), ch=.004, cls='NC_', lm=0); G.bx('plaster', (tx0 - .1, ty - 1.15, 0), (tx1 + .55, ty + 1.15, 3.1), ch=0, cls='COL_', lm=0)
# ---------------------------------------------------------------- valve skid
sx, sy = -2.4, 172.2
for a in (-1, 1): G.beam(YEL, (sx - 1.1, sy + a * .42, .1), (sx + 1.1, sy + a * .42, .1), .1, .14, lm=0); [G.beam(YEL, (sx + k * 1.05, sy + a * .42, .1), (sx + k * 1.05, sy + a * .42, 1.35), .06, lm=0) for k in (-1, 1)]; G.beam(YEL, (sx - 1.05, sy + a * .42, 1.35), (sx + 1.05, sy + a * .42, 1.35), .06, lm=0)
for k in (-1, 1): G.beam(YEL, (sx + k * 1.05, sy - .42, 1.35), (sx + k * 1.05, sy + .42, 1.35), .06, lm=0); G.beam(YEL, (sx + k * 1.05, sy - .42, .1), (sx + k * 1.05, sy + .42, .1), .08, lm=0)
G.bx('metal_plate@8a8c88', (sx - 1.05, sy - .42, .14), (sx + 1.05, sy + .42, .16), ch=0, cls='NC_', lm=0)
G.tube(FROST, (sx - .95, sy, .62), (sx + 1.18, sy, .62), .11, 18, lm=0); G.sphere(FROST, .13, (sx - .95, sy, .62), 14, lm=0); flange(G, (sx + 1.18, sy, .62), .18, R=X90)
for i, x in enumerate((-.6, 0, .6)):
    G.pipe(FROST, [(sx + x, sy, .62), (sx + x, sy, 1.02), (sx + x, sy + .5, 1.02)], .06, 12, .12, lm=0); G.box(STEEL, (.2, .2, .2), (sx + x, sy, .84), ch=.03, cls='NC_', lm=0); valve(G, (sx + x, sy - .34, .9), .15, R=rotm((62, 0, 0))); flange(G, (sx + x, sy + .52, 1.02), .11, R=Y90)
G.box(DK, (1.3, .06, .34), (sx, sy - .1, 1.58), rot=(18, 0, 0), ch=.015, lm=0); [dial(G, (sx - .45 + i * .3, sy - .135, 1.585), .11, R=rotm((108 - 0, 0, 0))) for i in range(4)]; [G.tube(STEEL, (sx - .45 + i * .3, sy - .06, 1.5), (sx - .45 + i * .3, sy, .9 + (i % 2) * .1), .009, 6, lm=0) for i in range(4)]
G.bx('plaster', (sx - 1.1, sy - .48, 0), (sx + 1.1, sy + .48, 1.7), ch=0, cls='COL_', lm=0)
# hoses: thick, white with frost, lying as they fell; blocks of wood where they cross the edge of the slab
def hose(a, r=.085, m=FROST): G.pipe(m, a, r, 12, .5, lm=0)
# (the flame trench is open from y 176 between x -6 and 6: they go round its west corner and up the leg of the table)
hose([(tx0 - .12, ty - .6, .98), (tx0 - .75, ty - .62, .9), (tx0 - 1.2, ty - .3, .1), (sx + 2.3, sy - .55, .1), (sx + 1.75, sy - .05, .35), (sx + 1.2, sy, .62)])
for ox, a, z0 in ((-.6, 0, .95), (.6, .42, .92)):
    X = -7.0 - a; hose([(sx + ox, sy + .54, 1.02), (sx + ox, sy + 1.05, z0), (sx + ox - .3, sy + 1.6 + a * .6, .1), (sx + ox - 1.6, 174.5 + a, .1), (-5.9 - a, 175.2 + a * .5, .1), (X, 176.3, .1), (X + .05, 176.9, .13)]); flange(G, (X + .05, 176.98, .13), .15, R=Y90, h=.09)
    hose([(X + .05, 177.05, .13), (X - .04, 178.3, .1), (X + .02, 179.55, .12), (X, 179.75, .8), (X, 179.8, 1.6)]); flange(G, (X, 179.8, 1.62), .15, h=.09); G.tube(FROST, (X, 179.8, 1.62), (X, 179.8, 7.6), .075, 14, lm=0); [G.box(DK, (.3, .24, .06), (X, 179.8, z), ch=.01, cls='NC_', lm=0) for z in (2.6, 4.4, 6.2)]
G.pipe('rubber@8a2f22', [(tx0 + .3, ty + .9, .95), (tx0 - .2, ty + 1.4, .04), (-1.2, 174.6, .035), (3.0, 175.2, .035), (7.4, 175.4, .035), (7.2, 177.7, .035)], .028, 8, .6, lm=0); G.pipe(RUB, [(9.2, 159.6, .05), (6.2, 162.6, .035), (7.4, 166.6, .035), (3.4, 168.6, .035), (2.6, 169.7, .035), (tx0 + .4, ty - .92, .9)], .035, 8, .8, lm=0)
for x, y, a in ((-4.6, 174.75, 70), (-7.2, 177.8, 4), (-7.2, 176.4, -6)): G.box('wood_oak@b08a60', (.9, .16, .06), (x, y, .03), rot=(0, 0, a), ch=.006, cls='NC_', lm=0)
# ice that has dropped off, and the wet it leaves
for i in range(46): a = random.random() * 6.28; r = random.random() ** .5; c = random.choice(((sx, sy + .9), (tx0 - .5, ty), (-7.2, 177.0), (-7.2, 179.0))); s_ = random.uniform(.02, .075); G.box('plaster@E6F0F6~rough=.35', (s_ * 1.6, s_, s_ * .5), (c[0] + math.cos(a) * r * 1.1, c[1] + math.sin(a) * r * .8, s_ * .25), rot=(random.uniform(-20, 20), 0, random.uniform(0, 180)), ch=s_ * .12, cls='NC_', lm=0)
# ---------------------------------------------------------------- tool chest on castors, tools out
cx, cy = -5.3, 171.4; G.box(RED, (.95, .5, .74), (cx, cy, .55), ch=.02, lm=0); G.box(DK, (.97, .52, .03), (cx, cy, .935), ch=.008, cls='NC_', lm=0)
for i in range(4): G.box('metal_painted@9E2218~rough=.35', (.88, .02, .14), (cx, cy - .255, .28 + i * .17), ch=.005, cls='NC_', lm=0); G.tube(STEEL, (cx - .2, cy - .28, .32 + i * .17), (cx + .2, cy - .28, .32 + i * .17), .008, 6, lm=0)
for a in (-1, 1): [G.lathe(RUB, [(0, -.02), (.07, -.02), (.07, .02), (0, .02)], (cx + a * .4, cy + k * .18, .07), 14, cls='NC_', lm=0, R=Y90) for k in (-1, 1)]
for i, (l, a) in enumerate(((.34, 12), (.28, 20), (.4, -8), (.22, 60))): G.box(STEEL, (l, .028, .01), (cx - .3 + i * .18, cy + (i % 2) * .12 - .05, .957), rot=(0, 0, a), ch=.003, cls='NC_', lm=0)
G.box(YEL, (.2, .11, .16), (cx + .36, cy + .1, 1.03), ch=.02, cls='NC_', lm=0); G.pipe(DK, [(cx + .28, cy + .1, 1.1), (cx + .28, cy + .1, 1.17), (cx + .44, cy + .1, 1.17), (cx + .44, cy + .1, 1.1)], .01, 6, .03, lm=0)
# ---------------------------------------------------------------- tea: a folding table, two chairs, a canvas roof against the dew
kx, ky = 4.2, 163.2
G.box('wood_oak@9a7a52', (1.3, .72, .035), (kx, ky, .74), ch=.008, lm=0); [G.beam(STEEL, (kx + a * .55, ky + s_ * .3, 0), (kx + a * .55, ky - s_ * .3, .72), .024, lm=0) for a in (-1, 1) for s_ in (-1, 1)]
def chair(x, y, yaw):
    R = Matrix.Rotation(math.radians(yaw), 3, 'Z'); P = lambda a: V((x, y, 0)) + R @ V(a); G.box(BLU, (.44, .42, .02), P((0, 0, .45)), R=R, ch=.006, cls='NC_', lm=0); G.box(BLU, (.44, .02, .24), P((0, -.23, .78)), R=R @ rotm((8, 0, 0)), ch=.006, cls='NC_', lm=0)
    for s_ in (-1, 1): G.pipe(STEEL, [P((s_ * .23, .2, 0)), P((s_ * .23, -.2, .55)), P((s_ * .23, -.27, .92))], .012, 8, .08, lm=0); G.tube(STEEL, P((s_ * .23, -.22, 0)), P((s_ * .23, .2, .45)), .012, 8, lm=0)
chair(kx - 1.05, ky + .1, -90); chair(kx + 1.1, ky - .15, 78)
for a in (-1, 1): [G.tube(STEEL, (kx + a * 1.7, ky + s_ * 1.3, 0), (kx + a * 1.7, ky + s_ * 1.3, 2.25), .022, 10, lm=0) for s_ in (-1, 1)]
rf = [[(kx - 1.85 + i * 3.7 / 10, ky - 1.45 + j * 2.9 / 8, 2.25 + .42 * (1 - abs(j - 4) / 4) - .07 * math.sin(i / 10 * math.pi) * (1 - abs(j - 4) / 4 * .3) - (.12 if j in (0, 8) else 0)) for j in range(9)] for i in range(11)]; vs = [p for r in rf for p in r]; F = [(i * 9 + j, (i + 1) * 9 + j, (i + 1) * 9 + j + 1, i * 9 + j + 1) for i in range(10) for j in range(8)]; F += [f[::-1] for f in F]; G.add('fabric@E8E2CF', vs, F, 'NC_', 0); G.tube(STEEL, (kx - 1.75, ky, 2.6), (kx + 1.75, ky, 2.6), .018, 8, lm=0)
for a in (-1, 1): [G.tube(DK, (kx + a * 1.7, ky + s_ * 1.3, 2.2), (kx + a * 2.5, ky + s_ * 2.1, .02), .004, 5, lm=0) for s_ in (-1, 1)]; [G.box('metal_dark', (.1, .1, .04), (kx + a * 2.5, ky + s_ * 2.1, .02), ch=.01, cls='NC_', lm=0) for s_ in (-1, 1)]
G.lathe('metal_painted@3F6B66~rough=.3', [(0, 0), (.06, 0), (.06, .24), (.045, .27)], (kx - .35, ky + .12, .758), 20, cls='NC_', lm=0); G.lathe('metal_brushed', [(.045, .27), (.05, .27), (.05, .35), (0, .355)], (kx - .35, ky + .12, .758), 20, cls='NC_', lm=0)
for x, y, m in ((-.1, -.18, 'plastic@D8D4C6~rough=.2'), (.28, .2, 'plastic@C4432A~rough=.2'), (.42, -.12, 'plastic@4C7FA0~rough=.2')): G.lathe(m, [(0, .004), (.034, .004), (.038, 0), (.04, .09), (.036, .09), (.033, .012), (0, .012)], (kx + x, ky + y, .758), 18, cls='NC_', lm=0); G.lathe('plastic@2a1408~rough=.2', [(.035, .07), (0, .07)], (kx + x, ky + y, .758), 14, cls='NC_', lm=0)
G.box('wood_oak@6e4526', (.3, .11, .19), (kx + .02, ky + .24, .853), rot=(0, 0, 8), ch=.015, cls='NC_', lm=0); G.box('metal_brushed', (.13, .006, .13), (kx - .04, ky + .178, .853), rot=(0, 0, 8), ch=0, cls='NC_', lm=0); G.tube(STEEL, (kx + .15, ky + .27, .94), (kx + .3, ky + .34, 1.4), .003, 5, lm=0) # the radio
G.box('paper@EFE9D8', (.21, .297, .012), (kx + .5, ky + .16, .764), rot=(0, 0, -20), ch=0, cls='NC_', lm=0); G.box('paper@C9B48A', (.2, .15, .06), (kx - .5, ky - .15, .788), rot=(0, 0, 15), ch=.004, cls='NC_', lm=0)
G.bx('plaster', (kx - .65, ky - .36, 0), (kx + .65, ky + .36, .76), ch=0, cls='COL_', lm=0)
# broom, bucket, sorbent, a fire point
G.tube('wood_oak@b08a60', (-6.6, 171.2, .04), (-6.05, 171.5, 1.5), .013, 8, lm=0); G.lathe(GREY, [(0, .01), (.13, .01), (.16, .3), (.165, .3), (.135, 0)], (-6.4, 170.6, 0), 20, cls='NC_', lm=0)
for i, x in enumerate((-.0, .34)): G.lathe(RED, [(0, 0), (.11, 0), (.11, .5), (.07, .6), (.03, .62), (.03, .7), (0, .7)], (12.4 + x, 173.6, .03), 20, cls='NC_', lm=0); G.pipe(DK, [(12.4 + x, 173.6, .7), (12.4 + x + .14, 173.6, .66), (12.4 + x + .15, 173.6, .3)], .012, 6, .06, lm=0)
def cone(x, y): G.box(RUB, (.36, .36, .035), (x, y, .018), ch=.01, cls='NC_', lm=0); G.lathe('plastic@D9571E', [(.13, .035), (.03, .62), (0, .62)], (x, y, 0), 18, lm=0); G.lathe('plastic@EDEAE0', [(.098, .24), (.072, .4)], (x, y, 0), 18, cls='NC_', lm=0)
for p in ((-6.6, 174.2), (-6.2, 169.3), (-.4, 168.7), (12.6, 169.2), (12.6, 172.8), (9.4, 177.6), (-8.5, 177.9)): cone(*p)
def joined(b, name):
    obs = b.finish(); vis = [o for o in obs if not o.name.startswith('COL_')]; bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in vis]; bpy.context.view_layer.objects.active = vis[0]; bpy.ops.object.join(); o = bpy.context.view_layer.objects.active; o.name = name; return o
# ---------------------------------------------------------------- scissor lift, two moving parts; the arms are made in the game
D = Build('sb'); lx, ly = 11.35, 179.85; D.box(YEL, (2.3, 1.1, .42), (lx, ly, .5), ch=.04, lm=0); D.box(DK, (2.34, .9, .12), (lx, ly, .3), ch=.02, lm=0); [tyre(D, (lx + a * .85, ly + s_ * .5, .22), .22, .16) for a in (-1, 1) for s_ in (-1, 1)]
[D.beam(DK, (lx + a * 1.25, ly + s_ * .75, .03), (lx + a * 1.0, ly + s_ * .45, .4), .07, lm=0) for a in (-1, 1) for s_ in (-1, 1)]; [D.box(DK, (.2, .2, .03), (lx + a * 1.25, ly + s_ * .75, .015), ch=.006, cls='NC_', lm=0) for a in (-1, 1) for s_ in (-1, 1)]; D.box(DK, (.3, .02, .2), (lx + .6, ly - .56, .55), ch=.004, cls='NC_', lm=0); D.sphere('emissive@FF9A30~e=9', .05, (lx - 1.0, ly - .4, .76), 12, lm=0); joined(D, 'DYN_scis_base')
D = Build('st'); D.box('metal_plate@8a8c88', (2.3, 1.05, .06), (lx, ly, .85), ch=.006, lm=0); D.box(YEL, (2.34, 1.09, .1), (lx, ly, .8), ch=.012, lm=0)
for h in (.55, 1.1): D.pipe(YEL, [(lx - 1.12, ly - .5, .88 + h), (lx + 1.12, ly - .5, .88 + h), (lx + 1.12, ly + .5, .88 + h), (lx - 1.12, ly + .5, .88 + h), (lx - 1.12, ly - .45, .88 + h)], .02, 8, .06, lm=0)
for x in (-1.12, 0, 1.12): [D.tube(YEL, (lx + x, ly + s_ * .5, .85), (lx + x, ly + s_ * .5, 1.98), .02, 8, lm=0) for s_ in (-1, 1)]
D.box(DK, (.24, .12, .3), (lx + 1.0, ly - .42, 1.75), ch=.02, cls='NC_', lm=0); D.box(RED, (.4, .24, .2), (lx - .85, ly - .3, .98), ch=.02, cls='NC_', lm=0); joined(D, 'DYN_scis_top'); marker('scis', (lx, ly, .88))
# ---------------------------------------------------------------- electric tug at the origin of its own marker, nose to +y, with a low cart of gas bottles
D = Build('tg'); D.prism(WHT, [(-1.2, .3), (1.25, .3), (1.3, .5), (1.22, .82), (.52, .9), (.48, .52), (-.35, .5), (-.42, .82), (-1.2, .82)], 1.15, (-.575, 0, 0), R=Matrix(((0, 0, 1), (1, 0, 0), (0, 1, 0))), lm=0)
D.box(DK, (1.2, 2.55, .1), (0, .02, .28), ch=.03, lm=0); D.box(DK, (1.2, .12, .22), (0, 1.32, .42), ch=.03, lm=0); D.box(ORG, (1.16, .012, .1), (0, 1.29, .66), rot=(6, 0, 0), ch=0, cls='NC_', lm=0)
[tyre(D, (a * .5, y, .26), .26, .2, R=X90) for a in (-1, 1) for y in (.82, -.78)]; D.box('leather@2c2f33', (.92, .42, .1), (0, -.12, .57), ch=.03, lm=0); D.box('leather@2c2f33', (.92, .09, .34), (0, -.38, .82), rot=(-8, 0, 0), ch=.03, lm=0)
D.tube(DK, (.0, .62, .85), (.0, .36, 1.08), .02, 8, lm=0); D.lathe(DK, [(.17 + .014 * math.cos(t), .014 * math.sin(t)) for t in [i * math.pi / 4 for i in range(9)]], (.0, .35, 1.09), 28, cls='NC_', lm=0, R=rotm((48, 0, 0))); D.box(DK, (.3, .02, .03), (0, .35, 1.09), rot=(48, 0, 0), ch=0, cls='NC_', lm=0)
[D.box('emissive@FFF1D0~e=9', (.16, .02, .1), (a * .42, 1.305, .56), ch=0, cls='NC_', lm=0) for a in (-1, 1)]; D.tube(DK, (-.48, -.95, .8), (-.48, -.95, 1.7), .014, 8, lm=0); D.sphere('emissive@FF9A30~e=12', .055, (-.48, -.95, 1.74), 12, lm=0)
D.beam(DK, (0, -1.2, .35), (0, -1.75, .35), .06, lm=0); D.box(GREY, (1.2, 1.9, .08), (0, -2.75, .46), ch=.012, lm=0); [tyre(D, (a * .52, -2.75 + y, .2), .2, .14, R=X90) for a in (-1, 1) for y in (.6, -.6)]
for i in range(5): D.lathe([GREY, 'metal_painted@3f7a52~wear=.3'][i % 2], [(0, 0), (.115, 0), (.115, 1.15), (.08, 1.28), (.035, 1.33), (.035, 1.42), (0, 1.42)], (-.4 + (i % 3) * .4, -2.45 - (i // 3) * .42, .5), 20, cls='NC_', lm=0)
[D.pipe(YEL, [(-.58, -1.95, .5), (-.58, -1.95, z), (-.58, -3.5, z), (.58, -3.5, z), (.58, -1.95, z), (.58, -1.95, .5)], .016, 8, .06, lm=0) for z in (.95, 1.3)]; joined(D, 'DYN_tug')
G.finish(); export('earth_work')
