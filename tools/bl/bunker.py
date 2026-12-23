"""The room behind the glass of the control bunker at Port Meridian: six at a long desk, lamps, the big board. Baked light, world coordinates of the pad.
   Blender -b --python tools/bl/bunker.py -- [draft]        writes assets/sets/find_bunker.glb and find_bunker_lm.webp"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mac
from kit import *
import random
R = random.Random(5); rad = math.radians; TAU = math.tau; draft = 'draft' in sys.argv
reset()
X0, X1, Y0, Y1, Z0, Z1 = 48.30, 54.80, 26.70, 45.30, .55, 4.95; WIN = [(BY, BY + 2.4) for BY in (27.5, 30.5, 33.5, 36.5, 39.5, 42.5)]; S0, S1 = 1.02, 4.40
UP, LOW, TRIM, STEEL, DESK, TOP = 'plaster@CFC6AE', 'metal_painted@5E7268~wear=.2', 'metal_painted@2F3B38~wear=.3', 'metal_painted@8E948C~wear=.3', 'metal_painted@77857C~wear=.35', 'linoleum@4A4038'
def q(n, a, b, m, bev=0.004): return box(n, [abs(b[i] - a[i]) for i in range(3)], [(a[i] + b[i]) / 2 for i in range(3)], m, bev)
# shell: floor, ceiling, walls with a painted dado and a rail
q('floor', (X0, Y0, Z0 - .05), (X1, Y1, Z0), 'linoleum@8E8872', 0); q('ceil', (X0, Y0, Z1), (X1, Y1, Z1 + .05), 'plaster@BDB59F', 0)
for a, b in (((X1, Y0, 0), (X1 + .05, Y1, 0)), ((X0, Y0 - .05, 0), (X1, Y0, 0)), ((X0, Y1, 0), (X1, Y1 + .05, 0))):
    q('w', (a[0], a[1], Z0 + 1.2), (b[0], b[1], Z1), UP, 0); q('w', (a[0], a[1], Z0), (b[0], b[1], Z0 + 1.2), LOW, 0)
q('rail', (X1 - .03, Y0, Z0 + 1.18), (X1, Y1, Z0 + 1.23), TRIM); q('skirt', (X1 - .02, Y0, Z0), (X1, Y1, Z0 + .11), TRIM)
# window wall, seen edge on: reveals 30 cm deep, a steel frame, a sill with things on it
ys = [Y0] + [v for w in WIN for v in w] + [Y1]
for i in range(0, len(ys), 2): q('pier', (48.006, ys[i], 0.4), (X0, ys[i + 1], Z1), 'concrete_board', 0)
for a, b in WIN:
    q('sillw', (48.006, a, .4), (X0, b, S0), 'concrete_board', 0); q('head', (48.006, a, S1), (X0, b, Z1), 'concrete_board', 0); q('sill', (47.93, a - .04, S0 - .04), (X0 + .10, b + .04, S0 + .012), TRIM, .006)
    for y in (a, b - .055, (a + b) / 2 - .02): q('fr', (48.03, y, S0), (48.09, y + (.055 if y != (a + b) / 2 - .02 else .04), S1), TRIM, .004)
    for z in (S0 + .012, S1 - .055, 3.42): q('fr', (48.03, a, z), (48.09, b, z + .05), TRIM, .004)
# ceiling: beams, a duct, conduits
for y in (28.9 + 3.0 * k for k in range(6)): q('beam', (X0, y - .14, Z1 - .34), (X1, y + .14, Z1), 'concrete_board', .012)
pipe('duct', [(X1 - .55, Y0, 4.30), (X1 - .55, Y1, 4.30)], .21, 'aluminium~dust=.3', 28)
for y in (28 + 2.2 * k for k in range(8)): lathe('NC_band', [(.214, -.025), (.219, -.02), (.219, .02), (.214, .025)], (X1 - .55, y, 4.30), STEEL, 28, rot=(90, 0, 0))
for k in range(4): pipe('cond', [(X1 - .04, 27.0 + k * .07, Z0 + 1.3), (X1 - .04, 27.0 + k * .07, 4.75), (49.6 + k * .06, 27.0 + k * .07, 4.75)], .016, STEEL, 8, bend=.08)
# the long desk: three bays of four metres, the instruments on its far side, papers on the near one
DX = 51.05
for k in range(3):
    a = 28.75 + k * 4.9; b = a + 4.6
    q('top', (DX - .52, a, 1.235), (DX + .55, b, 1.275), TOP, .008); q('edge', (DX - .535, a - .01, 1.225), (DX - .515, b + .01, 1.28), 'aluminium', .003); q('front', (DX + .42, a + .03, Z0 + .04), (DX + .54, b - .03, 1.235), DESK, .006)
    for y in (a + .02, (a + b) / 2 - .24, b - .5):
        q('ped', (DX - .38, y, Z0 + .05), (DX + .42, y + .48, 1.235), DESK, .008)
        for z in (.70, .87, 1.04): q('NC_dr', (DX - .392, y + .02, z), (DX - .378, y + .46, z + .155), STEEL, .004); q('NC_h', (DX - .41, y + .18, z + .10), (DX - .392, y + .30, z + .112), 'chrome', .002)
    for j in range(4): # instrument cabinets, their faces leaning back
        y = a + .12 + j * 1.12; w = .98; h = .46 if j % 2 else .40
        o = prism('cab', [(0, 0), (.46, 0), (.46, h), (.14, h)], w, (0, 0, 0), DESK, bevel=.012); o.matrix_world = Matrix(((1, 0, 0, DX + .02), (0, 0, 1, y), (0, 1, 0, 1.276), (0, 0, 0, 1))) ; bpy.context.view_layer.update()
        nx = Vector((-h, 0, .14)).normalized(); up = Vector((.14, 0, h)).normalized(); c = Vector((DX + .02 + .07, 0, 1.276 + h / 2)); rotx = math.degrees(math.atan2(.14, h))
        def on(dy, du, d=.0): p = c + up * du + nx * d; return (p.x, y + dy, p.z)
        box('NC_bez', (.014, .40, .30), on(.27, 0, .006), 'plastic_black', .02, rot=(0, rotx, 0), seg=3); box('NC_bez', (.012, .44, .30), on(.71, 0, .004), 'metal_painted@B9B6A4~wear=.2', .004, rot=(0, rotx, 0))
        marker(f'scr{k * 4 + j}', on(.27, 0, .0145)); marker(f'pan{k * 4 + j}', on(.71, 0, .0112))
        for r in range(2):
            for s in range(6): p = on(.53 + s * .072, -.10 + r * .055, .017); o = cyl('NC_kn', .011, .016, p, 'plastic_black' if (r + s) % 3 else 'plastic@B23A22', rot=(0, rotx - 90, 0), seg=12, bevel=.002)
marker('tilt', (0, 0, 0)); 
# lamps: enamel shades on rods over the desk, and gooseneck lamps on it
SH = [(.03, .10), (.05, .085), (.16, .03), (.235, -.035), (.24, -.05), (.232, -.048), (.155, .018), (.045, .07), (.028, .085)]
for y in (29.6 + 2.32 * k for k in range(6)):
    pipe('NC_rod', [(DX - .15, y, 3.48), (DX - .15, y, Z1)], .009, TRIM, 8); lathe('NC_shade', SH, (DX - .15, y, 3.40), 'metal_painted@2F4A40~wear=.15,rough=.35', 40); sphere('NC_bulb', .048, (DX - .15, y, 3.375), 'emissive@FFD79A~e=16', 20)
    light('SPOT', (DX - .15, y, 3.34), 95, (1, .76, .48), .05, spot=118)
for y in (30.05, 33.0, 36.3, 39.2, 42.3):
    pipe('NC_gn', [(DX - .02, y, 1.28), (DX + .0, y, 1.55), (DX - .08, y, 1.76), (DX - .25, y + .02, 1.74)], .008, 'chrome', 10, bend=.06); lathe('NC_gb', [(.001, .018), (.05, .016), (.07, .004), (.07, 0)], (DX - .02, y, 1.277), TRIM, 24); lathe('NC_gs', [(r * .36, z * .55) for r, z in SH], (DX - .28, y + .02, 1.72), 'brass~dust=.1', 28); sphere('NC_gbulb', .02, (DX - .28, y + .02, 1.712), 'emissive@FFD79A~e=14', 14); light('SPOT', (DX - .28, y + .02, 1.69), 5.5, (1, .74, .45), .02, spot=125)
# the board, with its lamps under a hood
q('bfr', (X1 - .10, 31.2, 2.02), (X1 - .02, 40.8, 3.98), TRIM, .012); marker('board', (X1 - .104, 36.0, 3.0)); q('hood', (X1 - .42, 31.2, 4.0), (X1 - .02, 40.8, 4.035), TRIM, .006); q('tray', (X1 - .20, 31.2, 1.98), (X1 - .02, 40.8, 2.02), STEEL, .004)
for k in range(5): light('AREA', (X1 - .36, 32.2 + 1.9 * k, 3.97), 16, (1, .86, .66), .12, rot=(0, 28, 0), size_y=1.5)
for i, y in enumerate((29.0, 29.75, 30.5)): lathe('clk', [(.001, 0), (.25, 0), (.27, .01), (.27, .05), (.25, .06), (.24, .04), (.001, .04)], (X1 - .001, y, 3.35), TRIM, 48, rot=(0, -90, 0)); marker(f'clock{i}', (X1 - .0425, y, 3.35))
# along the back wall: cabinets, a coat stand, a water cooler, a map chest, a door
for i in range(7): y = 41.4 + i * .5; q('cab', (X1 - .62, y, Z0), (X1 - .02, y + .485, Z0 + (1.35 if i < 5 else 2.0)), STEEL if i % 3 else DESK, .01); [q('NC_d', (X1 - .632, y + .02, Z0 + .06 + d * .32), (X1 - .618, y + .465, Z0 + .355 + d * .32), STEEL if i % 3 else DESK, .005) for d in range(4)]; [q('NC_dh', (X1 - .655, y + .17, Z0 + .27 + d * .32), (X1 - .63, y + .31, Z0 + .285 + d * .32), 'chrome', .002) for d in range(4)]
for i in range(9): b_ = R.uniform(.05, .09); q('NC_bk', (X1 - .5, 41.5 + i * .22, Z0 + 1.35), (X1 - .22, 41.5 + i * .22 + b_, Z0 + 1.35 + R.uniform(.24, .33)), ['paper@8C3A2A', 'paper@2F4A5E', 'paper@C9BC98', 'paper@4F5B3C'][i % 4], .004)
q('door', (X1 - .05, 27.35, Z0), (X1, 28.35, Z0 + 2.1), 'metal_painted@7A3B2A~wear=.3', .008); q('df', (X1 - .06, 27.27, Z0), (X1, 27.35, Z0 + 2.18), TRIM); q('df', (X1 - .06, 28.35, Z0), (X1, 28.43, Z0 + 2.18), TRIM); q('df', (X1 - .06, 27.27, Z0 + 2.1), (X1, 28.43, Z0 + 2.18), TRIM); sphere('NC_ex', .045, (X1 - .03, 27.85, Z0 + 2.34), 'emissive@FF5A30~e=3', 16)
for i in range(3): q('chest', (X1 - .95, 31.4 + i * 1.5, Z0), (X1 - .02, 32.85 + i * 1.5, Z0 + .92), 'wood_oak@A07A50', .012); [q('NC_c', (X1 - .965, 31.45 + i * 1.5, Z0 + .08 + d * .16), (X1 - .945, 32.80 + i * 1.5, Z0 + .22 + d * .16), 'wood_oak@A07A50', .004) for d in range(5)]
for i in range(5): o = q('NC_roll', (0, 0, 0), (.001, .001, .001), 'paper', 0); bpy.data.objects.remove(o); cyl('NC_ro', .025, .9, (X1 - .55 + R.uniform(-.2, .2), 31.9 + i * .8, Z0 + .945), 'paper@DDD2B4', rot=(90, 0, R.uniform(-14, 14)), seg=18)
lathe('NC_cool', [(.001, 0), (.15, 0), (.15, .95), (.13, .98), (.05, 1.0), (.05, 1.03), (.13, 1.12), (.135, 1.36), (.12, 1.42), (.001, 1.44)], (X1 - .3, 29.6, Z0), 'plastic@D6DCD6~rough=.25', 32)
pipe('NC_cs', [(X1 - .4, 30.6, Z0), (X1 - .4, 30.6, Z0 + 1.8)], .018, 'wood_oak@6A4A2E', 12); [pipe('NC_ca', [(X1 - .4, 30.6, Z0 + 1.62), (X1 - .4 + .16 * math.cos(a), 30.6 + .16 * math.sin(a), Z0 + 1.66), (X1 - .4 + .2 * math.cos(a), 30.6 + .2 * math.sin(a), Z0 + 1.78)], .010, 'wood_oak@6A4A2E', 8, bend=.05) for a in (0, 1.57, 3.14, 4.71)]
# on the desk: five mugs, papers, a red telephone, headsets
SEAT = [30.05, 32.05, 34.7, 36.9, 39.6, 41.9]
for i, y in enumerate(SEAT):
    marker(f'seat{i}', (DX - .98, y, Z0)); ch = 'fabric@6B3A2C' if i % 2 else 'fabric@3C4C42'
    a = R.uniform(-9, 9); M_ = Matrix.Translation((DX - .98, y, Z0)) @ Matrix.Rotation(rad(a), 4, 'Z'); b0 = set(bpy.context.scene.objects)
    for j in range(5): w = j * TAU / 5; pipe('NC_l', [(0, 0, .11), (.29 * math.cos(w), .29 * math.sin(w), .055)], .016, 'aluminium', 8); sphere('NC_w', .028, (.29 * math.cos(w), .29 * math.sin(w), .028), 'rubber', 12)
    cyl('NC_p', .024, .30, (0, 0, .26), 'chrome', seg=16); box('NC_s', (.46, .46, .075), (0, 0, .435), ch, .034, seg=4); box('NC_b', (.055, .42, .34), (-.245, 0, .80), ch, .026, rot=(0, -8, 0), seg=4); pipe('NC_bp', [(-.05, 0, .39), (-.25, 0, .42), (-.275, 0, .75)], .014, 'chrome', 10, bend=.06)
    for o in [o for o in bpy.context.scene.objects if o not in b0]: o.matrix_world = M_ @ o.matrix_world
    bpy.context.view_layer.update(); marker(f'back{i}', M_ @ Vector((-.288, 0, .82)), a)
    if i != 5: lathe('NC_mug', [(.001, 0), (.036, 0), (.040, .004), (.040, .088), (.037, .088), (.036, .01), (.001, .008)], (DX - .28 + R.uniform(-.05, .05), y + .36, 1.276), ['metal_painted@D8D2C4', 'metal_painted@8A2E22', 'metal_painted@2E4A66', 'metal_painted@C99A3A', 'metal_painted@D8D2C4'][i], 24)
    for j in range(3): box('NC_pp', (.21, .297, .0012), (DX - .33 + R.uniform(-.07, .07), y + R.uniform(-.34, .1), 1.2765 + j * .0013), 'paper@E4DCC6', 0, rot=(0, 0, R.uniform(-25, 25)))
q('NC_tel', (DX - .30, 35.75, 1.276), (DX - .10, 35.98, 1.34), 'plastic@A8221A~rough=.2', .02); pipe('NC_rcv', [(DX - .2, 35.72, 1.375), (DX - .2, 35.76, 1.395), (DX - .2, 35.97, 1.395), (DX - .2, 36.01, 1.375)], .017, 'plastic@A8221A~rough=.2', 12)
q('NC_bas', (DX - 1.2, 38.2, Z0), (DX - .95, 38.45, Z0 + .3), 'metal_dark', .02)
light('AREA', (51.5, 36, 4.55), 60, (.80, .90, 1), 3, size_y=16)  # what little the ceiling gives back
for o in bpy.context.scene.objects:
    if o.type == 'MESH' and o.name.startswith('NC_') and len(o.data.polygons) > 40: o['lmscale'] = .45
bake('find_bunker', None, 1024 if draft else 1536, 48 if draft else 96, margin=3); export('find_bunker')
