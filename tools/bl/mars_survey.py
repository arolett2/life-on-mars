"""The survey rover job: the old six-wheeler that can wake up, a spade, a brush.
Run from anywhere: Blender -b -P tools/bl/mars_survey.py -- [survey spade brush]. Writes plain GLB files to assets/sets. Blender x = three x, y = -z, z = up."""
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT_ = os.path.abspath(os.path.join(HERE, '..', '..'))
exec(compile(open(os.path.join(HERE, 'kit.py')).read().replace('/root/w/game', ROOT_), 'kit', 'exec'))
import random; R = random.Random(3); rad = math.radians; TAU = math.tau
ORANGE = 'metal_painted@A8562A~dust=.3,wear=.5'; DARK = 'metal_dark~dust=.25'; STEEL = 'metal_brushed~dust=.2'; ALU = 'aluminium~dust=.2'; RUB = 'rubber~dust=.35'; BLK = 'plastic_black~dust=.25'; WHITE = 'metal_painted@D6D0C2~dust=.28,wear=.35'; GREY = 'metal_painted@8C8A84~dust=.3,wear=.45'; BLUE = 'metal_painted@2F5F86~dust=.2,wear=.35'; YEL = 'metal_painted@B8862C~dust=.3,wear=.55'; BRASS = 'brass~dust=.15'; CLOTH = 'fabric@CFC8B8~dust=.35'; GRIP = 'rubber@5A5550~dust=.45'
strut = lambda n, a, b, r, m, s=12: pipe(n, [a, b], r, m, sides=s)

def only(): return set(bpy.context.scene.objects)
def dyn(name, before, pivot=(0, 0, 0)):
    """everything made since `before` becomes one moving part with its origin at pivot"""
    obs = [o for o in bpy.context.scene.objects if o not in before and o.type == 'MESH']; bpy.ops.object.select_all(action='DESELECT')
    for o in obs:
        if o.data.users > 1: o.data = o.data.copy()
        o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    if len(obs) > 1: bpy.ops.object.join()
    j = bpy.context.view_layer.objects.active; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); j.data.transform(Matrix.Translation(-Vector(pivot))); j.location = pivot; j.name = 'DYN_' + name; return j
def write(name):
    for o in bpy.context.scene.objects:
        o['name'] = o.name
        if o.type == 'MESH' and not o.name.startswith(('DYN_', 'NC_')): o.name = 'NC_' + o.name; o['name'] = o.name
        if o.type == 'MESH' and len(o.data.polygons) < 9000: md = o.modifiers.new('w', 'WEIGHTED_NORMAL'); md.keep_sharp = True; md.weight = 60
    st = {}
    for o in [o for o in bpy.context.scene.objects if o.type == 'MESH' and o.name.startswith('NC_')]: apply_mods(o); st.setdefault(o.data.materials[0].name, []).append(o)
    for obs in st.values():
        bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in obs]; bpy.context.view_layer.objects.active = obs[0]
        if len(obs) > 1: bpy.ops.object.join()
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    out = f'{SETS}/{name}.glb'; bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=True, export_apply=True, export_materials='EXPORT', export_image_format='NONE', export_extras=True, export_animations=False, export_normals=True, export_tangents=False, export_cameras=False, export_lights=False)
    print('[export]', out, os.path.getsize(out) // 1024, 'KB', sum(len(p.vertices) - 2 for o in bpy.context.scene.objects if o.type == 'MESH' for p in o.data.polygons), 'tris')

PAINT = 'metal_painted@B9B4A4~dust=.5,wear=.55'; CELL = 'plastic_black@1C2740~rough=.16'; FOIL = 'thermal_blanket~dust=.45'; GOLD = 'brass~dust=.35'

def survey():
    """front is +y (three -z). Origin on the ground under the middle axle. Mast and head are separate; asleep the mast lies back along the left edge"""
    reset(); W, L = .66, .74
    box('tub', (.84, 1.30, .32), (0, 0, .585), PAINT, .03, seg=3); box('belt', (.862, 1.32, .035), (0, 0, .70), DARK, .006); box('belly', (.70, 1.1, .05), (0, 0, .41), FOIL, .015)
    [box('rib', (.012, .05, .26), (s * .424, y, .575), PAINT, .004) for s in (-1, 1) for y in (-.55, -.28, .28, .55)]; [cyl('sc', .008, .008, (s * .428, y, z), STEEL, rot=(0, 90, 0), seg=6, bevel=0) for s in (-1, 1) for y in (-.61, -.42, -.14, .14, .42, .61) for z in (.47, .665)]
    [cyl('scf', .008, .008, (x, s * .654, z), STEEL, rot=(90, 0, 0), seg=6, bevel=0) for s in (-1, 1) for x in (-.36, -.12, .12, .36) for z in (.47, .665)]
    for i in range(7): box('fin', (.30, .045, .012), (.12, -.672, .47 + i * .030), GREY, .003)   # radiator at the back
    # the panel: a frame, a sheet, six by six cells with bus bars
    box('sheet', (1.42, 1.58, .022), (0, -.02, .802), GREY, .004); [box('edge', (.028, 1.60, .036), (s * .712, -.02, .805), PAINT, .006) for s in (-1, 1)]; [box('edge', (1.45, .028, .036), (0, -.02 + s * .79, .805), PAINT, .006) for s in (-1, 1)]
    for i in range(6):
        for j in range(7):
            x, y = -.5625 + i * .225, -.02 - .654 + j * .218; o = [(-.104, -.078), (-.080, -.101), (.080, -.101), (.104, -.078), (.104, .078), (.080, .101), (-.080, .101), (-.104, .078)]; prism('cell', o, .004, (x, y, .8135), CELL, bevel=0); [box('bus', (.0032, .200, .0012), (x + q, y, .8182), ALU, 0) for q in (-.045, .045)]
    [strut('stay', (s * .40, y, .74), (s * .62, y, .79), .010, STEEL, 8) for s in (-1, 1) for y in (-.5, .1, .55)]
    # rocker and bogie, tubes with clevises
    for s in (-1, 1):
        x = s * .52; pipe('rock', [(x, .0, .52), (x, .34, .56), (x, L, .40), (x, L, .22)], .024, PAINT, 10, bend=.10); pipe('bog', [(x, 0, .22), (x, -.06, .38), (x, -.36, .42), (x, -.66, .38), (x, -L, .22)], .022, PAINT, 10, bend=.09); strut('link', (x, .0, .52), (x, -.36, .42), .022, PAINT, 14)
        [cyl('piv', .038, .07, (x, y, z), DARK, rot=(0, 90, 0), seg=24) for y, z in ((0, .52), (-.36, .42))]; strut('axle', (s * .40, 0, .52), (x, 0, .52), .018, STEEL, 14); [cyl('hubm', .044, .13, (s * .545, y, .20), DARK, rot=(0, 90, 0), seg=28) for y in (L, 0, -L)]; [cyl('hubr', .047, .014, (s * .50, y, .20), GOLD, rot=(0, 90, 0), seg=28) for y in (L, 0, -L)]
        for y in (L, 0, -L): cable('cab', (s * .43, y * .4, .50), (s * .505, y, .25), .05, .005, BLK, n=8)
    for n, (sx, y) in enumerate([(-1, L), (1, L), (-1, 0), (1, 0), (-1, -L), (1, -L)]):
        b = only(); c = (sx * W, y, .20); lathe('tyre', [(.186, -.098), (.196, -.100), (.200, -.088), (.200, .088), (.196, .100), (.186, .098), (.186, -.098)], c, 'aluminium~dust=.55', 48, rot=(0, 90, 0))
        for k in range(24):
            a = TAU * k / 24; box('gr', (.186, .006, .014), (c[0], c[1] + .205 * math.cos(a), c[2] + .205 * math.sin(a)), 'aluminium~dust=.4', 0, rot=(math.degrees(a) + 90, 0, 0))
        for k in range(6):
            a = TAU * k / 6; q = a + .55; pipe('sp', [(c[0] + sx * .02, c[1] + .040 * math.cos(a), c[2] + .040 * math.sin(a)), (c[0] + sx * .02, c[1] + .115 * math.cos(a + .10), c[2] + .115 * math.sin(a + .10)), (c[0] + sx * .02, c[1] + .188 * math.cos(q), c[2] + .188 * math.sin(q))],   .0075, 'aluminium~dust=.4', 6, bend=.05)
        cyl('hub', .046, .05, (c[0] + sx * .02, c[1], c[2]), DARK, rot=(0, 90, 0), seg=28); cyl('cap', .026, .062, (c[0] + sx * .02, c[1], c[2]), GOLD, rot=(0, 90, 0), seg=24); dyn(f'w{n}', b, c)
    # front: folded arm with a drill head, two hazard eyes
    pipe('arm', [(.30, .66, .52), (.30, .80, .56), (-.10, .84, .56), (-.22, .82, .47)], .020, PAINT, 14, bend=.05); cyl('tool', .050, .11, (-.24, .82, .43), DARK, seg=28); cyl('bit', .012, .06, (-.24, .82, .36), STEEL, seg=12); cyl('elb', .032, .07, (.30, .80, .56), DARK, seg=24)
    [(cyl('haz', .020, .03, (x, .665, .63), DARK, rot=(90, 0, 0), seg=20), sphere('hazl', .013, (x, .678, .63), 'plastic_black~rough=.08', 16)) for x in (-.10, .02)]
    # dish and whip at the back
    lathe('dish', [(.004, .000), (.10, .010), (.17, .036), (.215, .068), (.219, .066), (.172, .030), (.10, .003), (.004, -.007)], (.46, -.62, 1.10), PAINT, 40, rot=(34, 22, 0)); strut('dstem', (.46, -.62, .81), (.46, -.62, 1.09), .014, STEEL, 12); [strut('trip', (.46 + .15 * math.cos(a), -.62 + .15 * math.sin(a), 1.13), (.50, -.70, 1.24), .004, STEEL, 6) for a in (0, 2.09, 4.19)]; cyl('horn', .018, .04, (.50, -.70, 1.24), DARK, seg=16, rot=(34, 22, 0)); strut('whip', (-.60, -.74, .81), (-.60, -.76, 1.62), .003, DARK, 6)
    # the switch under its cover, on the right side; a lamp beside it
    box('sbox', (.05, .20, .14), (.440, -.08, .575), DARK, .008); cyl('collar', .017, .012, (.468, -.11, .575), STEEL, rot=(0, 90, 0), seg=20); b = only(); strut('tog', (.468, -.11, .575), (.505, -.11, .555), .006, STEEL, 12); sphere('togb', .009, (.505, -.11, .555), STEEL, 14); dyn('toggle', b, (.468, -.11, .575)); cyl('lring', .016, .012, (.468, -.03, .600), STEEL, rot=(0, 90, 0), seg=20); b = only(); sphere('lamp', .011, (.473, -.03, .600), 'emissive@FFB04A~e=1', 14); dyn('lamp', b, (.473, -.03, .600))
    b = only(); box('cover', (.010, .11, .10), (.480, -.11, .580), ORANGE, .004); box('clip', (.012, .10, .01), (.476, -.11, .632), ORANGE, .002); dyn('cover', b, (.470, -.11, .632))
    # mast and head, standing; the game lays them down
    cyl('mfoot', .045, .05, (-.60, .66, .84), DARK, seg=28); b = only(); strut('mast', (-.60, .66, .86), (-.60, .66, 1.56), .021, PAINT, 20); [cyl('mring', .026, .018, (-.60, .66, z), DARK, seg=24) for z in (.90, 1.2, 1.54)]; cable('mcab', (-.578, .65, .90), (-.578, .65, 1.52), .012, .0045, BLK); dyn('mast', b, (-.60, .66, .86))
    b = only(); h = (-.60, .66, 1.66); cyl('neck', .030, .06, (h[0], h[1], 1.585), DARK, seg=24); box('head', (.36, .13, .125), h, PAINT, .018, seg=3); box('brow', (.38, .07, .010), (h[0], h[1] + .055, h[2] + .069), PAINT, .003)
    for x, r in ((-.115, .040), (.115, .040), (0.0, .021)): lathe('eye', [(r, -.01), (r * 1.12, .0), (r * 1.12, .045), (r * .92, .050), (r * .86, .030), (.001, .026)], (h[0] + x, h[1] + .060, h[2]), DARK, 32, rot=(-90, 0, 0)); sphere('lens', r * .88, (h[0] + x, h[1] + .068, h[2]), 'plastic_black@141A24~rough=.04', 24, scale=(1, .42, 1))
    [cyl('led', .005, .006, (h[0] + .055, h[1] + .066, h[2] - .035), GOLD, rot=(90, 0, 0), seg=10)]; dyn('head', b, (h[0], h[1], 1.575)); marker('switch', (.49, -.08, .575)); write('survey')

def spade():
    """origin at the hand on the shaft, blade down (-z), its hollow side towards +y"""
    reset(); v = []; f = []; NX, NZ = 14, 18
    for j in range(NZ + 1):
        t = j / NZ; hw = .098 * (1 - max(0, (t - .62) / .38) ** 2.2 * .96) if t > .62 else .098
        for i in range(NX + 1): u = i / NX * 2 - 1; v.append((u * hw, .020 * (1 - u * u) * -1 - .035 * t * t + .02, -.62 - .30 * t))
    for j in range(NZ):
        for i in range(NX): a = j * (NX + 1) + i; f.append((a, a + 1, a + NX + 2, a + NX + 1))
    n = len(v); v += [(x, y - .0035, z) for x, y, z in v]; f += [tuple(q + n for q in reversed(k)) for k in f[:]]; mesh('blade', v, f, 'metal_brushed~dust=.35', angle=70); [box('tread', (.080, .022, .004), (s * .056, .004, -.619), STEEL, .001) for s in (-1, 1)]
    strut('sock', (0, 0, -.66), (0, 0, -.44), .019, STEEL, 20); strut('shaft', (0, 0, -.46), (0, 0, .30), .0155, 'wood_oak~dust=.3', 20); pipe('dg', [(0, 0, .29), (-.052, 0, .335), (-.055, 0, .41), (.055, 0, .41), (.052, 0, .335), (0, 0, .29)], .011, STEEL, 12, bend=.02); strut('bar', (-.050, 0, .41), (.050, 0, .41), .0155, 'wood_oak~dust=.3', 18); write('spade')

def brush():
    """a wide soft brush: the handle is a bar along x at the origin, the hair points down and away"""
    reset(); strut('h', (-.075, 0, 0), (.075, 0, 0), .0175, 'wood_oak~dust=.25', 20); [strut('a', (s * .066, 0, -.004), (s * .066, .055, -.052), .006, STEEL, 10) for s in (-1, 1)]; box('ferr', (.21, .026, .034), (0, .062, -.062), 'metal_painted@8E2F22~dust=.3,wear=.5', .005)
    for k in range(260):
        x, y = R.uniform(-.098, .098), .062 + R.uniform(-.010, .010); strut('hair', (x, y, -.075), (x * 1.10 + R.uniform(-.006, .006), y + .012 + R.uniform(-.012, .018), -.140 + R.uniform(-.006, .004)), .0016, 'fabric@B9A27C~dust=.3', 4)
    write('brush')

for w in ([a for a in sys.argv[sys.argv.index('--') + 1:]] if '--' in sys.argv else ['survey', 'spade', 'brush']): globals()[w]()
