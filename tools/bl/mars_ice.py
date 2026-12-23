"""The ice job: core drill, ice can, hatch of the water works, suit glove round a handle.
Run from anywhere: Blender -b -P tools/bl/mars_ice.py -- [drill can hatch glove]. Writes plain GLB files to assets/sets. Blender x = three x, y = -z, z = up."""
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

HEAD, LEN, RO, RI = 1.04, 2.62, .079, .071   # height of the ring chuck, length of the barrel, its radii
def half(name, a0, m, r0, r1, z0, z1, seg=20):
    """half a tube wall, thick, from angle a0 over 180 degrees"""
    v = []; f = []
    for i in range(seg + 1):
        a = rad(a0 + 180 * i / seg)
        for r, z in ((r1, z0), (r1, z1), (r0, z1), (r0, z0)): v.append((r * math.cos(a), r * math.sin(a), z))
    for i in range(seg):
        for k in range(4): f.append((i * 4 + k, (i + 1) * 4 + k, (i + 1) * 4 + (k + 1) % 4, i * 4 + (k + 1) % 4))
    f += [(0, 1, 2, 3), tuple(seg * 4 + k for k in (3, 2, 1, 0))]; return mesh(name, v, f, m, angle=40)
def drill():
    reset()
    # ---- head: a ring chuck in a cast yoke, motor and gearbox on one side, battery on the other
    b = only(); lathe('ring', [(RO + .004, -.06), (.125, -.06), (.138, -.045), (.138, .045), (.125, .06), (RO + .004, .06), (RO + .004, -.06)], (0, 0, HEAD), DARK, 56); lathe('ring2', [(.139, -.018), (.15, -.012), (.15, .012), (.139, .018)], (0, 0, HEAD), STEEL, 56)
    for i in range(12): a = TAU * (i + .5) / 12; cyl('bolt', .0065, .012, (.108 * math.cos(a), .108 * math.sin(a), HEAD + .064), STEEL, seg=6, bevel=.001)
    for i in range(3): a = rad(30 + 120 * i); box('jaw', (.03, .024, .05), (.094 * math.cos(a), .094 * math.sin(a), HEAD + .075), STEEL, .004, rot=(0, 0, math.degrees(a)))
    box('gear', (.17, .20, .15), (.20, .02, HEAD), ORANGE, .022, seg=3); cyl('motor', .072, .26, (.255, .02, HEAD - .02), DARK, rot=(0, 0, 0), seg=40, bevel=.008); [lathe('fin', [(.072, -.004), (.083, -.003), (.083, .003), (.072, .004)], (.255, .02, HEAD - .115 + i * .017), DARK, 40) for i in range(11) if not 4 < i < 8]; cyl('mcap', .045, .03, (.255, .02, HEAD + .122), STEEL, seg=24)
    box('batt', (.15, .24, .19), (-.225, .02, HEAD - .015), WHITE, .02, seg=3); box('blat', (.02, .10, .035), (-.306, .02, HEAD + .03), STEEL, .005); box('bband', (.153, .243, .03), (-.225, .02, HEAD - .055), BLUE, .02); box('byoke', (.10, .13, .09), (-.145, 0, HEAD), DARK, .012)
    # handles, one tube from side to side behind the ring, bent towards you; rubber grips; a dead man's lever under the right one
    pipe('bar', [(-.13, -.06, HEAD + .02), (-.17, -.23, HEAD + .10), (-.42, -.27, HEAD + .11)], .015, STEEL, 14, bend=.06); pipe('bar', [(.13, -.06, HEAD + .02), (.17, -.23, HEAD + .10), (.42, -.27, HEAD + .11)], .015, STEEL, 14, bend=.06)
    for s in (-1, 1):
        g0 = Vector((s * .245, -.2425, HEAD + .1025)); g1 = Vector((s * .425, -.271, HEAD + .1102)); strut('grip', g0, g1, .0205, GRIP, 20); [lathe('rib', [(.0205, -.003), (.0235, 0), (.0205, .003)], g0.lerp(g1, (i + .5) / 9), GRIP, 20, rot=(0, 90, s * -9)) for i in range(9)]; lathe('end', [(.001, .006), (.02, .006), (.026, 0), (.026, -.01), (.02, -.014), (.001, -.014)], g1, BLK, 24, rot=(0, s * 90, s * -9))
    pipe('lever', [(.19, -.205, HEAD + .075), (.26, -.235, HEAD + .062), (.40, -.258, HEAD + .062)], .007, YEL, 8, bend=.03)
    # screen on a stalk, facing the one who drills
    pipe('stalk', [(-.05, -.12, HEAD + .04), (-.05, -.15, HEAD + .10), (-.0, -.16, HEAD + .13)], .011, DARK, 10, bend=.03); box('case', (.215, .030, .150), (0, -.165, HEAD + .205), DARK, .012, rot=(-38, 0, 0), seg=3); box('hood', (.215, .05, .006), (0, -.150, HEAD + .272), DARK, .003, rot=(-38, 0, 0))
    for i in range(3): cyl('key', .008, .008, (-.06 + i * .06, -.2255, HEAD + .150), (YEL, STEEL, BLUE)[i], rot=(52, 0, 0), seg=18, bevel=.002)
    pipe('wire', [(-.03, -.13, HEAD + .19), (-.10, -.10, HEAD + .13), (-.17, -.06, HEAD + .085)], .005, BLK, 7, bend=.04); pipe('wire', [(-.24, .13, HEAD + .06), (-.10, .20, HEAD + .10), (.10, .20, HEAD + .10), (.21, .12, HEAD + .05)], .008, RUB, 8, bend=.07)
    # nose: the water sniffer, a brass counter tube under the battery
    cyl('snif', .022, .20, (-.225, .02, HEAD - .215), BRASS, seg=24, bevel=.004); cyl('snif2', .027, .03, (-.225, .02, HEAD - .31), DARK, seg=24)
    # three hubs for the legs
    for i in range(3): a = rad(90 + 120 * i); box('hub', (.05, .07, .06), (.145 * math.cos(a), .145 * math.sin(a), HEAD - .045), DARK, .008, rot=(0, 0, math.degrees(a)))
    dyn('head', b, (0, 0, HEAD))
    # ---- legs: hang straight down from their hubs; the game swings them out
    for i in range(3):
        a = rad(90 + 120 * i); c, s = math.cos(a), math.sin(a); p = (.165 * c, .165 * s, HEAD - .05); b = only(); P = lambda u, z: (p[0] + u * c, p[1] + u * s, z); T = lambda q, z: (p[0] - q * s, p[1] + q * c, z)
        strut('l1', T(-.022, HEAD - .05), T(-.022, .46), .012, YEL, 12); strut('l1', T(.022, HEAD - .05), T(.022, .46), .012, YEL, 12); strut('l2', P(0, .56), P(0, .07), .0105, STEEL, 12); box('clamp', (.036, .074, .05), P(0, .475), DARK, .008, rot=(0, 0, math.degrees(a))); [strut('rung', T(-.022, z), T(.022, z), .007, YEL, 8) for z in (.62, .78, .92)]
        cyl('foot', .034, .03, P(0, .065), RUB, seg=20, r2=.02); cyl('spike', .001, .09, P(0, .02), STEEL, seg=12, r2=.011, bevel=0); dyn(f'leg{i}', b, p)
    # ---- barrel in two halves that open like a book. Origin on the axis at the cutting edge; hinge line at x = +RO for the front half.
    for k, (nm, a0) in enumerate((('tube_a', 0), ('tube_b', 180))):
        b = only(); half('w', a0, ALU, RI, RO - .002, .10, LEN)
        # flights: one thin rib winding up the whole lower part, cut at the seam
        turns = 13; n = turns * 24; v = []; f = []; idx = None
        for i in range(n + 1):
            t = i / n; ang = 360 * turns * t; z = .04 + 1.60 * t; q = ang % 360
            on = 4 <= (q - a0) % 360 <= 176
            if not on: idx = None; continue
            j = len(v); r2 = RO + .013; v += [(RO * math.cos(rad(q)) * .98, RO * math.sin(rad(q)) * .98, z - .006), (r2 * math.cos(rad(q)), r2 * math.sin(rad(q)), z - .002), (r2 * math.cos(rad(q)), r2 * math.sin(rad(q)), z + .002), (RO * math.cos(rad(q)) * .98, RO * math.sin(rad(q)) * .98, z + .006)]
            if idx is not None: f += [(idx + m, j + m, j + m + 1, idx + m + 1) for m in range(3)]
            idx = j
        mesh('fl', v, f, STEEL, angle=60)
        half('crown', a0, DARK, RI - .004, RO + .008, .0, .10); [box('tooth', (.012, .02, .03), ((RO + .001) * math.cos(rad(q)), (RO + .001) * math.sin(rad(q)), -.012), 'metal_brushed@E8D9B0', .002, rot=(0, 0, q)) for q in range(a0 + 22, a0 + 180, 45)]
        for i in range(17): half('mark', a0, (ORANGE if i % 5 == 0 else DARK), RO - .003, RO + .0006, 1.12 + i * .1 - (.006 if i % 5 == 0 else .002), 1.12 + i * .1 + (.006 if i % 5 == 0 else .002), 16) if 1.12 + i * .1 < LEN - .08 else None
        half('collar', a0, DARK, RI, RO + .006, LEN - .07, LEN)
        [box('latch', (.016, .028, .07), ((RO + .006) * (1 if k else -1) * (1 if True else 1), 0, z), DARK, .004) for z in (.62, 1.72, 2.36)] if k else None
        dyn(nm, b, (RO, 0, 0) if k else (0, 0, 0))
    marker('screen', (0, -.1838, HEAD + .2015)); write('ice_drill')

def can():
    """insulated can: two hands wide, white with a blue band, a lid on a wire latch"""
    reset(); lathe('body', [(.001, 0), (.17, 0), (.19, .012), (.194, .03), (.194, .50), (.186, .52), (.165, .52), (.165, .06), (.001, .05)], (0, 0, 0), WHITE, 56); lathe('band', [(.1945, .30), (.1965, .303), (.1965, .397), (.1945, .40)], (0, 0, 0), BLUE, 56)
    for z in (.10, .20, .455): lathe('hoop', [(.194, z - .008), (.199, z - .005), (.199, z + .005), (.194, z + .008)], (0, 0, 0), STEEL, 56)
    lathe('gasket', [(.166, .519), (.185, .5195), (.186, .526), (.180, .530), (.168, .528)], (0, 0, 0), RUB, 56)
    for s in (-1, 1): box('lug', (.02, .15, .05), (s * .200, 0, .405), DARK, .006); pipe('hand', [(s * .205, -.065, .405), (s * .262, -.065, .41), (s * .262, .065, .41), (s * .205, .065, .405)], .010, STEEL, 12, bend=.03); strut('sleeve', (s * .262, -.045, .4085), (s * .262, .045, .4085), .015, GRIP, 16)
    for i in range(4): a = rad(45 + 90 * i); cyl('foot', .02, .016, (.14 * math.cos(a), .14 * math.sin(a), -.006), RUB, seg=16)
    b = only(); lathe('lid', [(.001, .072), (.10, .07), (.165, .058), (.188, .040), (.194, .025), (.194, .006), (.186, .001), (.001, .001)], (0, 0, .528), WHITE, 56); pipe('lh', [(-.05, 0, .592), (-.05, 0, .632), (.05, 0, .632), (.05, 0, .592)], .009, STEEL, 10, bend=.02); box('hinge', (.09, .03, .03), (0, .192, .545), DARK, .005); box('clip', (.05, .014, .075), (0, -.200, .525), STEEL, .004); dyn('lid', b, (0, .192, .535)); write('ice_can')

def hatch():
    """a serving hatch for ice in the concrete beside the gate: frame, round door, slide that takes the can, sight glass, gauge, lamp, pipe with frost. Origin at the wall, on the ground; front is -y"""
    reset(); C = 'concrete_panel~dust=.25'; W = 1.7
    [box('fr', (.20, .22, 2.10), (s * (W / 2 - .10), -.10, 1.20), 'metal_painted@46524D~dust=.3,wear=.5', .015) for s in (-1, 1)]; box('fr', (W, .22, .20), (0, -.10, 2.15), 'metal_painted@46524D~dust=.3,wear=.5', .015); box('fr', (W, .30, .22), (0, -.12, .30), 'metal_painted@46524D~dust=.35,wear=.5', .015); box('plinth', (W + .3, .5, .24), (0, -.16, .08), C, .03)
    # face plate with a round opening
    o = [(-.65, 0), (.65, 0), (.65, 1.64), (-.65, 1.64)]; hole = [(-.18 + .275 * math.cos(TAU * i / 48), .80 + .275 * math.sin(TAU * i / 48)) for i in range(48)]; prism('plate', o, .05, (0, -.055, .41), 'metal_painted@7C8A80~dust=.25,wear=.4', rot=(90, 0, 0), bevel=.003, holes=[hole]); cz = 1.21; cx = -.18
    lathe('throat', [(.275, .11), (.262, .10), (.262, -.50), (.001, -.50)], (cx, 0, cz), 'metal_brushed~dust=.05', 48, rot=(90, 0, 0)); lathe('ring', [(.275, .102), (.275, .135), (.30, .14), (.325, .135), (.33, .102)], (cx, 0, cz), STEEL, 48, rot=(90, 0, 0)); [cyl('NC_b', .011, .014, (cx + .318 * math.cos(a), -.142, cz + .318 * math.sin(a)), STEEL, rot=(90, 0, 0), seg=6, bevel=.002) for a in [TAU * i / 16 for i in range(16)]]
    lathe('lamp_in', [(.05, 0), (.20, 0)], (cx, .47, cz), 'emissive@FFE2B0~e=3', 32, rot=(90, 0, 0))
    b = only(); lathe('door', [(.001, .055), (.15, .05), (.24, .034), (.262, .012), (.262, -.02), (.001, -.03)], (cx, -.142, cz), WHITE, 48, rot=(90, 0, 0)); [strut('spoke', (cx, -.232, cz), (cx + .10 * math.cos(rad(q)), -.225, cz + .10 * math.sin(rad(q))), .009, STEEL, 10) for q in (90, 210, 330)]; lathe('wheel', [(.10 + .010 * math.cos(TAU * i / 10), .010 * math.sin(TAU * i / 10)) for i in range(11)], (cx, -.226, cz), STEEL, 36, rot=(90, 0, 0)); cyl('hub', .028, .05, (cx, -.212, cz), DARK, rot=(90, 0, 0), seg=24); box('arm', (.16, .03, .07), (cx - .27, -.175, cz), DARK, .008); dyn('door', b, (cx - .345, -.15, cz))
    cyl('pin', .018, .20, (cx - .345, -.16, cz), STEEL, seg=20)
    b = only(); box('tray', (.40, .56, .02), (cx, .22, cz - .222), STEEL, .005); [box('lip', (.40, .014, .05), (cx, y, cz - .20), STEEL, .004) for y in (-.05, .49)]; [cyl('roll', .012, .36, (cx, -.03 + i * .10, cz - .208), ALU, rot=(0, 90, 0), seg=16) for i in range(6)]; dyn('tray', b, (cx, 0, cz))
    # sight glass on the right: the level of the melt tank, with marks
    gx = .40; strut('glass_t', (gx, -.115, .70), (gx, -.115, 1.72), .034, 'glass_dirty~opacity=.35', 28); [cyl('cap', .046, .07, (gx, -.115, z), BRASS, seg=32) for z in (.67, 1.75)]; [strut('guard', (gx + q, -.150, .69), (gx + q, -.150, 1.73), .006, STEEL, 8) for q in (-.046, .046)]; [box('mk', (.05 if i % 5 == 0 else .03, .003, .005), (gx + .09, -.083, .74 + i * .047), BLK, 0) for i in range(21)]
    b = only(); cyl('water', .027, 1.0, (gx, -.115, .5), 'plastic_black@7FB4C4~rough=.1', seg=24, bevel=0); dyn('water', b, (gx, -.115, 0))
    lathe('gauge', [(.001, .0), (.085, 0), (.092, .012), (.092, .035), (.082, .035), (.080, .012), (.001, .012)], (.262, -.106, 1.70), BRASS, 40, rot=(90, 0, 0)); b = only(); box('ndl', (.006, .003, .066), (.262, -.128, 1.725), 'metal_painted@A8281C', 0); dyn('needle', b, (.262, -.128, 1.70))
    cyl('lampb', .035, .03, (.262, -.115, 1.50), DARK, rot=(90, 0, 0), seg=24); b = only(); sphere('lamp', .024, (.262, -.134, 1.50), 'emissive@FF9A3C~e=4', 20); dyn('lamp', b, (.262, -.134, 1.50))
    # the pipe that takes the melt away, wrapped, up the wall and in
    pipe('pipe', [(.40, -.115, 1.78), (.40, -.115, 2.02), (.62, -.16, 2.02), (.62, -.16, 2.75), (.62, .3, 2.75)], .035, 'thermal_blanket~dust=.3', 16, bend=.09); [lathe('cl', [(.036, -.012), (.045, -.01), (.045, .01), (.036, .012)], (.62, -.16, z), STEEL, 24) for z in (2.16, 2.5)]; pipe('cond', [(-.52, -.06, 1.97), (-.52, -.06, 2.9), (-.52, .3, 2.9)], .013, GREY, 10, bend=.06)
    box('sill', (.62, .32, .03), (cx, -.32, .86), 'metal_plate~dust=.4', .006); [pipe('br', [(cx + s * .24, -.09, .66), (cx + s * .24, -.44, .845)], .013, STEEL, 8) for s in (-1, 1)]
    marker('sign', (0, -.215, 2.15)); marker('dial', (.262, -.120, 1.70)); marker('can', (cx, -.32, .88)); write('ice_hatch')

def glove():
    """right hand in a pressure glove, closed round a bar along x at the origin (bar radius 2.1 cm), sleeve going back and down to the elbow"""
    reset(); obs = []
    def cap(a, b, r0, r1=None, n=12):
        a, b = Vector(a), Vector(b); r1 = r1 or r0; steps = max(2, int((b - a).length / .006))
        for i in range(steps + 1): t = i / steps; bpy.ops.mesh.primitive_uv_sphere_add(radius=r0 + (r1 - r0) * t, location=a.lerp(b, t), segments=n, ring_count=n // 2); obs.append(bpy.context.object)
    ring = lambda x, q, r: (x, -r * math.cos(rad(q)), r * math.sin(rad(q)))   # q = 0: towards the wearer (-y), 90: on top, 180: far side
    fingers = [(-.052, .0150, 262), (-.018, .0160, 275), (.018, .0155, 270), (.050, .0140, 252)]
    for x, r, end in fingers:
        R0 = .0215 + r * .93; qs = [62, 92, 122, 152, 182, 212, 240, end]; pts = [ring(x * (1.0 - .05 * i / 7), q, R0 + (.0035 if i in (2, 5) else 0)) for i, q in enumerate(qs)]
        cap((x * .93, -.052, .046), pts[0], r * 1.12, r * 1.06)
        for a, b in zip(pts, pts[1:]): cap(a, b, r, r * .985)
    cap((-.066, -.050, .022), (-.050, -.086, .012), .0205, .024); cap((-.066, -.050, .022), (-.040, -.030, -.024), .0195, .0165); cap((-.040, -.030, -.024), (-.012, -.012, -.038), .0165, .0150)   # thumb goes under
    for x in (-.046, -.016, .016, .044): cap((x, -.050, .046), (x * .80, -.112, .030), .0225, .027)
    cap((-.03, -.078, .022), (.03, -.078, .022), .026); cap((-.024, -.115, .024), (.024, -.115, .024), .030); cap((0, -.125, .022), (0, -.165, .010), .040, .042)
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in obs]; bpy.context.view_layer.objects.active = obs[0]; bpy.ops.object.join(); o = bpy.context.object; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)   # the joined object keeps the origin of the first ball
    for tp, kw in (('REMESH', dict(mode='VOXEL', voxel_size=.0032)), ('SMOOTH', dict(factor=.5, iterations=5)), ('DECIMATE', dict(ratio=.30))):
        md = o.modifiers.new(tp, tp); [setattr(md, k, v) for k, v in kw.items()]
    apply_mods(o); o.data.materials.clear(); o.data.materials.append(mat(CLOTH)); o.data.materials.append(mat(GRIP))
    # joints: creases where the fingers bend; rubber palms and finger tips
    from mathutils import noise
    for v in o.data.vertices:
        q = math.degrees(math.atan2(v.co.z, -v.co.y)) % 360; d = math.hypot(v.co.y, v.co.z)
        if d < .06 and v.co.z > -.045: v.co += v.normal * (-.0011 * sum(math.exp(-((q - c) / 5) ** 2) for c in (106, 137, 196, 226)))
        v.co += v.normal * (.0009 * noise.fractal(v.co * 70, 1, 2, 3))
    for p in o.data.polygons:
        c = p.center; q = math.degrees(math.atan2(c.z, -c.y)) % 360; d = math.hypot(c.y, c.z); p.material_index = 1 if (d < .062 and (205 < q < 345 or d < .028)) else 0; p.use_smooth = True
    uv_metres(o); o.name = 'NC_hand'
    # wrist ring, cuff, sleeve
    q = Vector((0, -.165, .010)); d = Vector((0, -.86, -.51)).normalized(); rot = (math.degrees(math.acos(d.z)), 0, 0)   # sleeve direction
    M_ = d.to_track_quat('Z', 'Y').to_euler(); deg = [math.degrees(a) for a in M_]
    def sl(name, prof, m, seg=44): return lathe(name, prof, q, m, seg, rot=deg)
    sl('cuff', [(.040, -.02), (.047, -.012), (.049, .0), (.049, .014), (.046, .018)], CLOTH); sl('lock', [(.046, .016), (.058, .018), (.061, .022), (.061, .040), (.058, .044), (.050, .046)], 'aluminium~dust=.15'); sl('lock2', [(.0612, .027), (.0635, .029), (.0635, .033), (.0612, .035)], 'metal_painted@2F5F86~dust=.2,wear=.3')
    prof = [(.050, .045), (.056, .052)]; prof += [(.057 + .012 * t + .0032 * math.sin(t * 46) * (1 - .3 * t) + .0012 * math.sin(t * 101), .055 + .42 * t) for t in [i / 90 for i in range(91)]]; s = sl('sleeve', prof, CLOTH, 40)
    for v in s.data.vertices: v.co += v.normal * (.0035 * noise.fractal(v.co * 16, 1, 2, 3))
    # a dirty name tape round the sleeve
    sl('tape', [(.0655, .150), (.0672, .152), (.0678, .176), (.0665, .178)], 'fabric@A8562A~dust=.3'); write('ice_glove')

for w in ([a for a in sys.argv[sys.argv.index('--') + 1:]] if '--' in sys.argv else ['drill', 'can', 'hatch', 'glove']): globals()[w]()
