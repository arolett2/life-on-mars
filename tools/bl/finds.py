"""The things one finds: small props for places nothing sends you to.   Blender -b --python tools/bl/finds.py -- [probe boulder meteorite balloon piano chairs locks cards bags books jar]
Each is its own file assets/sets/find_<name>.glb, origin on the ground. Blender x = three x, y = -z, z = up. No lightmaps: they stand in sun light or take the probe of the street."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mac
from kit import *
import random
from mathutils import noise
R = random.Random(11); rad = math.radians; TAU = math.tau; todo = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
DARK = 'metal_dark~dust=.3'; ALU = 'aluminium~dust=.3'; STEEL = 'metal_brushed~dust=.3'; RUB = 'rubber~dust=.4'
def strut(n, a, b, r, m, s=8): return pipe(n, [a, b], r, m, sides=s)
def out(name, tris=True):
    for o in [o for o in bpy.context.scene.objects if o.type == 'MESH' and not o.name.startswith('COL_') and 14 < len(o.data.polygons) < 400 and not o.get('soft')]:
        md = o.modifiers.new('w', 'WEIGHTED_NORMAL'); md.keep_sharp = True; md.weight = 90; apply_mods(o)
    export('find_' + name)
def part(name, before, pivot):
    """everything made since `before` becomes one moving part that turns about pivot"""
    obs = [o for o in bpy.context.scene.objects if o not in before and o.type == 'MESH']; by = {}
    for o in obs: by.setdefault(o.data.materials[0].name, []).append(o)
    root = link(bpy.data.objects.new('DYN_' + name, None)); root.location = pivot
    for i, (m, l) in enumerate(by.items()):
        bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in l]; bpy.context.view_layer.objects.active = l[0]
        if len(l) > 1: bpy.ops.object.join()
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); o = l[0]; o.data.transform(Matrix.Translation(-Vector(pivot))); o.name = f'DYN_{name}_{i}'; o.parent = root
def grid(name, fn, nu, nv, m, closed=False, angle=70):
    v = [fn(i / (nu if closed else nu - 1), j / (nv - 1)) for j in range(nv) for i in range(nu)]; f = []
    for j in range(nv - 1):
        for i in range(nu if closed else nu - 1): a, b = j * nu + i, j * nu + (i + 1) % nu; f.append((a, b, b + nu, a + nu))
    o = mesh(name, v, f, m, angle=angle); o['soft'] = 1; return o
def drop(name, size, n, m, start, over, frames=70, round_=False, stiff=8, thick=0, pin=None, wind=None):
    """a piece of cloth falls over things and lies there: real folds"""
    bm = bmesh.new()
    if round_: # rings and spokes, so that the gores of a parachute follow the threads
        c0 = bm.verts.new((0, 0, 0)); rings = [[bm.verts.new((math.cos(TAU * k / 96) * j / n * .5, math.sin(TAU * k / 96) * j / n * .5, 0)) for k in range(96)] for j in range(3, n + 1)]
        for k in range(96): bm.faces.new((c0, rings[0][k], rings[0][(k + 1) % 96])); [bm.faces.new((a[k], b[k], b[(k + 1) % 96], a[(k + 1) % 96])) for a, b in zip(rings, rings[1:])]
    else: bmesh.ops.create_grid(bm, x_segments=n, y_segments=n, size=.5)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = link(bpy.data.objects.new(name, me))
    for v in me.vertices:
        x, y = v.co.x * 2, v.co.y * 2
        if round_: a, r = math.atan2(y, x), math.hypot(x, y); v.co = (x * size[0] / 2, y * size[1] / 2, .35 * size[0] * (1 - r * r) * .5 + .12 * math.sin(a * 5 + 1) * r)
        else: v.co = (x * size[0] / 2, y * size[1] / 2, .02 * math.sin(x * 5) * math.cos(y * 4))
    uv_metres(o); o.location = start; c = o.modifiers.new('c', 'CLOTH'); s = c.settings; s.quality = 8; s.mass = .25; s.bending_stiffness = stiff * .05; s.tension_stiffness = s.compression_stiffness = 14; s.shear_stiffness = 6; s.air_damping = 2
    c.collision_settings.use_self_collision = True; c.collision_settings.self_distance_min = .012; c.collision_settings.distance_min = .012
    for q in over: q.modifiers.new('col', 'COLLISION') if not q.modifiers.get('col') else None; q.collision.thickness_outer = .012; q.collision.cloth_friction = 18
    sc = bpy.context.scene; sc.frame_start = 1; sc.frame_end = frames; c.point_cache.frame_end = frames
    for k in range(1, frames + 1): sc.frame_set(k)
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg); o.modifiers.clear(); o.data = me
    for q in over: [q.modifiers.remove(x) for x in list(q.modifiers) if x.type == 'COLLISION']
    sc.frame_set(1); o.data.materials.clear(); o.data.materials.append(mat(m)); me = o.data; me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); o['soft'] = 1
    if thick: md = o.modifiers.new('s', 'SOLIDIFY'); md.thickness = thick; apply_mods(o)
    return o

# ---------------------------------------------------------------------------------------------------- Mars, far out
def probe():
    """An automatic station of 1971, four petals open, half in the sand, its parachute beside it."""
    reset(); G = 'metal_painted@8D8A78~dust=.45,wear=.5'; tilt = Matrix.Rotation(rad(13), 4, 'X') @ Matrix.Rotation(rad(-7), 4, 'Y'); before = set(bpy.context.scene.objects)
    lathe('egg', [(.001, -.10), (.44, -.08), (.56, .02), (.60, .14), (.59, .28), (.52, .44), (.38, .56), (.21, .63), (.20, .67), (.001, .67)], (0, 0, 0), G, 48)
    for z, r in ((.02, .57), (.30, .595)): lathe('ring', [(r, -.018), (r + .022, -.012), (r + .022, .012), (r, .018)], (0, 0, z), STEEL, 48)
    for i in range(24): a = TAU * i / 24; cyl('NC_b', .009, .02, (.605 * math.cos(a), .605 * math.sin(a), .14), STEEL, rot=(0, 90, math.degrees(a)), seg=6, bevel=0)
    # inside the ring of petals: camera drum, spring arms, a tray of instruments
    cyl('drum', .10, .20, (0, 0, .76), 'metal_brushed~dust=.25', seg=28); cyl('NC_lens', .045, .03, (0, -.10, .78), 'glass_dirty~opacity=.95', rot=(90, 0, 0), seg=20); lathe('NC_lr', [(.045, 0), (.06, 0), (.06, .025), (.045, .025)], (0, -.10, .78), DARK, 20, rot=(90, 0, 0)); lathe('NC_cap', [(.001, .03), (.07, .025), (.112, 0), (.10, 0)], (0, 0, .86), DARK, 28)
    for i in range(4):
        a = rad(45 + 90 * i); c, s = math.cos(a), math.sin(a); # petals: curved shells on hinges, dish side up, one stuck half way
        op = [80, 86, 76, 34][i]; H = Vector((c * .59, s * .59, .16)); n = 9; v, f = [], []; T = Vector((-s, c, 0)); O = Vector((c, s, 0))
        ca, sa = math.cos(rad(op)), math.sin(rad(op)); up = O * sa + Vector((0, 0, 1)) * ca; inn = -O * ca + Vector((0, 0, 1)) * sa   # length of the petal, and its hollow side
        for side in (0, 1):
            for j in range(8):
                t = j / 7; w = .47 * math.sqrt(max(0, 1 - (t * .97) ** 2.6)) + .02
                for k in range(n): u = k / (n - 1) * 2 - 1; bow = .13 * (1 - u * u) * (1 - t * .5) + .16 * t * t; v.append(H + up * (t * .82) + T * (u * w) + inn * (-.05 + bow * (-.8) + (.018 if side else 0) + .10 * u * u * .3))
        for side in (0, 1):
            b = side * 8 * n
            for j in range(7):
                for k in range(n - 1): q = (b + j * n + k, b + j * n + k + 1, b + (j + 1) * n + k + 1, b + (j + 1) * n + k); f.append(q if side else q[::-1])
        rim = [k for k in range(n)] + [j * n + n - 1 for j in range(1, 8)] + [7 * n + k for k in range(n - 2, -1, -1)] + [j * n for j in range(6, 0, -1)]
        for a_, b_ in zip(rim, rim[1:] + rim[:1]): f.append((a_, b_, b_ + 8 * n, a_ + 8 * n))
        mesh('petal', v, f, G, angle=50); pipe('NC_hinge', [H - T * .16, H + T * .16], .022, STEEL, 10); strut('NC_arm', H + up * .32 + inn * .02, Vector((c * .42, s * .42, .50)), .010, STEEL)
    for i in range(4): # whip antennas, two of them bent by fifty-five years
        a = rad(90 * i + 8); c, s = math.cos(a), math.sin(a); b = [.25, -.35, .15, -.6][i]; pipe('NC_whip', [(c * .16, s * .16, .62), (c * .42, s * .42, 1.02), (c * .95 - s * b * .4, s * .95 + c * b * .4, 1.48 - abs(b) * .5), (c * 1.35 - s * b, s * 1.35 + c * b, 1.62 - abs(b) * 1.3)], .0075, STEEL, 6, bend=.35)
    for o in [o for o in bpy.context.scene.objects if o not in before]: o.matrix_world = Matrix.Translation((0, 0, .02)) @ tilt @ o.matrix_world
    bpy.context.view_layer.update()
    # the canopy lies where the wind left it, over three stones, tied to the station by its lines
    base = box('COL_g', (30, 30, 1), (0, 0, -.5), DARK, 0); st = [sphere('COL_s', r, p, DARK, 16) for r, p in ((.62, (4.9, 1.6, .15)), (.45, (7.4, .2, .1)), (.52, (6.3, 3.4, .1)))]
    can = drop('can', (10.5, 10.5), 46, 'fabric@A9502E~dust=.22', (6.0, 1.7, .9), [base, *st], 84, True, 5)
    # gores: every other one was white; faces were made spoke by spoke
    can.data.materials.append(mat('fabric@BFB39C~dust=.25')); per = len(can.data.polygons) // 96
    for p in can.data.polygons: k, j = p.index // per, p.index % per; p.material_index = 1 if (k // 6) % 2 and j > 5 else 0
    bpy.ops.object.select_all(action='DESELECT'); can.select_set(True); bpy.context.view_layer.objects.active = can; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.separate(type='MATERIAL'); bpy.ops.object.mode_set(mode='OBJECT')
    for o in bpy.context.selected_objects: o['soft'] = 1; m = o.data.materials[o.data.polygons[0].material_index]; o.data.materials.clear(); o.data.materials.append(m); [setattr(p, 'material_index', 0) for p in o.data.polygons]
    for k in range(9):
        t = (k + .5) / 9; e = Vector((2.25 + 1.0 * math.sin(k * 2.1), -1.2 + 5.4 * t, .05)); s0 = Vector((.46, .20, .50)); pts = [s0.lerp(e, q / 8) + Vector((0, .25 * math.sin(k + q * 1.3) * math.sin(math.pi * q / 8), 0)) for q in range(9)]
        for q in pts[2:]: q.z = .015 + .02 * R.random()
        pipe('NC_line', pts, .006, 'fabric@8C8272~dust=.6', 5, bend=.2)
    for o in [base, *st]: bpy.data.objects.remove(o)
    box('COL_a', (1.5, 1.5, 1.1), (0, 0, .4), DARK, 0); marker('plate', (0, -.62, .3)); out('probe')

def boulder():
    """The dark block out of the cliffs that the station of 1971 came down beside: fourteen metres, split by frost, its foot deep in the sand. Two meshes, near and far; unit is 1/.6 m, see farfinds.js."""
    reset(); rr = random.Random(23); PL = [(Vector((rr.gauss(0, 1), rr.gauss(0, 1), rr.gauss(0, .75))).normalized(), rr.uniform(.80, 1.0)) for _ in range(17)] + [(Vector((.25, .1, 1)).normalized(), .74), (Vector((-.8, .5, .22)).normalized(), .70), (Vector((.35, -.9, .16)).normalized(), .72)]
    joint = [(Vector((.94, .28, .20)).normalized(), .13, .055), (Vector((-.22, .95, .10)).normalized(), -.21, .045), (Vector((.10, .06, 1)).normalized(), .30, .04)]
    for name, sub, ratio in (('rock_near', 7, .075), ('rock_far', 5, .16)):
        bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1); me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = link(bpy.data.objects.new(name, me))
        for v in me.vertices:
            d = v.co.normalized(); ds = sorted(h / max(1e-3, d.dot(n)) for n, h in PL if d.dot(n) > .05)[:3]; r = ds[0]
            if len(ds) > 1: r -= .016 * max(0, 1 - (ds[1] - ds[0]) / .05) ** 2          # edges are chipped, not sharp
            q = d * r
            for n, c, w in joint: k = abs(q.dot(n) - c - .05 * noise.noise(q * 2.2)); q -= d * w * max(0, 1 - k / .035) ** 1.5
            h = (q.z + .13 * q.x - .06 * q.y + .035 * noise.noise(q * 1.7)) * 5.2; i = math.floor(h); f = h - i; step = lambda k: ((k * 73 + 19) % 17) / 17 - .5; e = min(1, max(0, (f - .90) / .10)); bed = step(i) * (1 - e) + step(i + 1) * e; side = Vector((d.x, d.y, 0)); sl = side.length
            if sl > .2: q += side.normalized() * (.085 * bed - .035 * math.exp(-((f - .95) / .05) ** 2)) * min(1, (sl - .2) * 3)    # beds of lava: some stand out, the soft seams between them are eaten away
            q += d * (.050 * noise.fractal(q * 2.1, 1, 2, 5) + .030 * noise.cell(q * 3.4 + Vector((3, 7, 1))) + .010 * noise.noise(q * 14))
            v.co = Vector((q.x * 9.6, q.y * 7.8, q.z * 9.0 + 5.2)) / .6
        md = o.modifiers.new('d', 'DECIMATE'); md.ratio = ratio; apply_mods(o); o.data.materials.clear(); o.data.materials.append(mat('basalt')); o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons)); uv_metres(o); o['soft'] = 1; o.name = 'DYN_' + name
        o.data.set_sharp_from_angle(angle=rad(30))
    out('boulder')

def meteorite():
    """Iron, thumb-printed by the fall, one corner sawn off and polished: the cut looks to y- and up."""
    reset(); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=6, radius=1); me = bpy.data.meshes.new('m'); bm.to_mesh(me); bm.free(); o = link(bpy.data.objects.new('iron', me)); C = [Vector((R.gauss(0, 1), R.gauss(0, 1), R.gauss(0, 1))).normalized() * 1 for _ in range(95)]; S = [R.uniform(.20, .42) for _ in C]
    N = Vector((.12, -.86, .50)).normalized(); D = .60
    for v in me.vertices:
        d = v.co.normalized(); q = Vector((d.x * 1.05, d.y * .78, d.z * .70)); q *= 1 + .22 * noise.noise(d * 1.3 + Vector((3, 1, 7))) + .10 * noise.noise(d * 2.9); dent = 0
        for c, s in zip(C, S):
            k = (d - c).length / s
            if k < 1: dent = max(dent, (1 - k * k) ** 1.0 * s * .30)
        v.co = q * (1 - dent) + d * (.010 * noise.fractal(d * 9, 1, 2, 4))
    bm = bmesh.new(); bm.from_mesh(me); r = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=N * D, plane_no=N, clear_outer=True); ed = [e for e in r['geom_cut'] if isinstance(e, bmesh.types.BMEdge)]; ring = {v for e in ed for v in e.verts}; bm.to_mesh(me); T = N.cross(Vector((0, 0, 1))).normalized(); B = T.cross(N) * -1; P = [Vector(v.co) for v in ring]; bm.free()
    md = o.modifiers.new('d', 'DECIMATE'); md.ratio = .36; apply_mods(o); _f = o.data; _f.materials.clear(); _f.materials.append(mat('metal_rust@5A4C44~dust=.22,rough=.55')); _f.polygons.foreach_set('use_smooth', [True] * len(_f.polygons)); uv_metres(o); o['soft'] = 1
    c = sum(P, Vector()) / len(P); P.sort(key=lambda p: math.atan2((p - c).dot(B), (p - c).dot(T))); V = [c + N * .001] + [p + N * .001 for p in P]; f = [(0, 1 + (i + 1) % len(P), 1 + i) for i in range(len(P))]; cutm = mesh('DYN_cut', V, f, 'metal_brushed'); mx = max((p - c).length for p in P)
    if cutm.data.polygons[0].normal.dot(N) < 0: cutm.data.flip_normals()
    uv = cutm.data.uv_layers['UVMap'].data
    for l in cutm.data.loops: p = cutm.data.vertices[l.vertex_index].co - c; uv[l.index].uv = (.5 + p.dot(T) / mx / 2, .5 + p.dot(B) / mx / 2)
    for q in (o, cutm): q.location = (0, 0, .42)
    # what the saw left: a little heap of filings, and the wooden wedge somebody forgot
    g = grid('NC_heap', lambda u, v: (math.cos(u * TAU) * v * .34 + .1, -1.0 - math.sin(u * TAU) * v * .2, .06 * (1 - v) ** 1.6 + .006 * noise.noise(Vector((u * 9, v * 9, 1))) - .004), 24, 8, 'metal_rust@3C322C~dust=.35', True); void = g; box('wedge', (.26, .08, .05), (.62, -.92, .02), 'wood_oak~dust=.5', .006, rot=(4, 0, 31))
    marker('cut', c + Vector((0, 0, .42))); out('meteorite')

def balloon():
    """A weather balloon that has not quite come down: skin with folds towards the neck, a line, a box on the ground."""
    reset(); b0 = set(bpy.context.scene.objects); n = 72
    def skin(u, v):
        a = u * TAU; t = v; z = -1.95 + 3.35 * t; full = math.sin(math.pi * min(1, (t * .93 + .07)) ** 1.55) ** .62 if t < 1 else 0; r = 1.45 * max(.02, full); slack = max(0, 1 - t * 1.75) ** .8
        r *= 1 + slack * (.30 * math.sin(a * 7 + 3 * t) + .16 * math.sin(a * 13 + 1.7 + 5 * t)) + .012 * math.sin(a * 24); return (math.cos(a) * r + .16 * slack * math.sin(t * 5), math.sin(a) * r, z + .04 * slack * math.sin(a * 5))
    grid('skin', skin, n * 2, 46, 'plastic@DCD2BE~rough=.36,dust=.04', True); lathe('neck', [(.05, -.12), (.055, 0), (.05, .08)], (0, 0, -1.95), RUB, 14); lathe('crown', [(.001, .02), (.16, .015), (.17, 0)], (0, 0, 1.392), 'fabric@A8562A~dust=.3', 24); part('skin', b0, (0, 0, -2.05))
    box('case', (.42, .34, .30), (0, 0, .17), 'metal_painted@C9C3B6~dust=.4,wear=.4', .02, rot=(3, -7, 24)); box('NC_lid', (.44, .36, .035), (.006, -.002, .332), 'metal_painted@A8562A~dust=.3,wear=.5', .01, rot=(3, -7, 24)); strut('NC_ant', (.14, .10, .3), (.20, .13, .92), .004, STEEL, 6)
    for k in range(3): a = k * 2.1; cyl('NC_cup', .035, .05, (.20 + .10 * math.cos(a), .13 + .10 * math.sin(a), .93), 'metal_painted@8E3526~dust=.3', rot=(90, 0, math.degrees(a)), seg=14); strut('NC_ca', (.20, .13, .93), (.20 + .10 * math.cos(a), .13 + .10 * math.sin(a), .93), .003, STEEL, 5)
    pipe('NC_coil', [(.3 + .16 * math.cos(k * .28) * (1 + .016 * k), -.36 + .13 * math.sin(k * .28) * (1 + .02 * k), .012 + .0004 * k) for k in range(84)], .004, 'fabric@D8CFB8~dust=.35', 5, bend=.04); marker('line', (0, 0, .34)); marker('plate', (0, 0, .2), 24); out('balloon')

# ---------------------------------------------------------------------------------------------------- Mars, on the field
def piano():
    """An upright piano in its crate, front boards off, a grey blanket slipped to one side. Keys look to y-."""
    reset(); W, D, H = 1.50, .60, 1.24; BLK = 'plastic@15100C'; OAK = 'wood_oak@A9B6CC~dust=.35,rough=.85'; z0 = .16
    box('case', (W, .34, H), (0, .10, z0 + H / 2), BLK, .012); box('lid', (W + .05, .40, .035), (0, .09, z0 + H + .017), BLK, .012); box('keybed', (W, .32, .09), (0, -.20, z0 + .60), BLK, .012); box('fall', (W - .20, .03, .15), (0, -.075, z0 + .765), BLK, .008, rot=(-3, 0, 0)); box('knee', (W - .16, .02, .46), (0, -.078, z0 + .32), 'plastic@15100C', .006); box('plinth', (W, .10, .12), (0, -.05, z0 + .06), BLK, .01); box('desk', (.86, .018, .24), (0, -.115, z0 + 1.02), BLK, .006, rot=(-3, 0, 0)); box('NC_dl', (.86, .05, .014), (0, -.145, z0 + .905), BLK, .004)
    for s in (-1, 1): box('cheek', (.075, .34, .19), (s * (W / 2 - .037), -.20, z0 + .73), BLK, .02); lathe('leg', [(.035, 0), (.042, .05), (.030, .10), (.038, .30), (.045, .46), (.036, .50), (.05, .555)], (s * (W / 2 - .07), -.30, z0), BLK, 24)
    k0, kw = -.6125, 1.225 / 52; IV = 'plastic@E9E0C8~rough=.3,dust=.1'
    for i in range(52): dip = .007 if i == 9 else 0; box('NC_w', (kw - .0012, .150, .022), (k0 + (i + .5) * kw, -.265, z0 + .662 - dip), IV if i != 30 else OAK, .0018, seg=1)
    for i in range(51):
        if (i + 5) % 7 in (0, 1, 3, 4, 5) : box('NC_bk', (.0115, .095, .014), (k0 + (i + 1) * kw, -.237, z0 + .680), 'plastic@15100C', .002, seg=1, taper=.9)
    for x in (-.09, 0, .09): box('NC_ped', (.045, .13, .012), (x, -.13, z0 + .055), 'brass~dust=.25', .005)
    for x in (-.52, .52): pipe('NC_cs', [(x, -.09, z0 + 1.0), (x, -.17, z0 + 1.0), (x, -.19, z0 + 1.03)], .007, 'brass~dust=.25', 8, bend=.03); lathe('NC_cs2', [(.001, 0), (.035, 0), (.012, .012), (.012, .05), (.018, .055)], (x, -.19, z0 + 1.02), 'brass~dust=.25', 20)
    # crate: skids, floor, back, two sides, half a roof; the front boards lean against the side
    X, Y = .98, .50
    for y in (-.34, .34): box('skid', (2.1, .12, .09), (0, y, .045), OAK, .006)
    for i in range(8): box('floor', (.245, 1.04, .024), (-.90 + i * .257, 0, .102), OAK, .003, rot=(0, 0, R.uniform(-.5, .5)))
    for i in range(8): box('back', (.245, .024, 1.52), (-.90 + i * .257, Y, .87), OAK, .003)
    for s in (-1, 1):
        for i in range(4): box('side', (.024, .245, 1.52), (s * (X + .04), -.37 + i * .252, .87), OAK, .003)
        for z in (.30, 1.45): box('batten', (.04, 1.02, .10), (s * (X + .072), .01, z), OAK, .004)
    for z in (.30, 1.45): box('battenb', (2.06, .04, .10), (0, Y + .032, z), OAK, .004)
    for i in range(5): box('roof', (.245, 1.10, .024), (-.90 + i * .257, 0, 1.645), OAK, .003, rot=(0, 0, R.uniform(-.7, .7)))
    box('roofb', (2.06, .10, .04), (0, .44, 1.61), OAK, .004); void = [box('board', (.245, .024, 1.50), (-.62 + i * .31, Y + .20 + i * .012, .748), OAK, .003, rot=(9 + i * .5, 2 - i * 1.6, 0)) for i in range(4)]   # the front boards lean on the back, so that the side with the writing is free
    for i in range(3): box('NC_flat', (.245, 1.5, .024), (-1.55 - i * .1, -.55 - i * .28, .013 + i * .024), OAK, .003, rot=(0, 0, 62 + i * 23))
    for i in range(9): cyl('NC_nail', .004, .06, (-1.2 + R.random() * 1.2, -.75 - R.random() * .5, .006), STEEL, rot=(90, 0, R.random() * 360), seg=6, bevel=0)
    # a removal man's quilt, folded double and thrown over the bass end: over the lid, down the front, clear of the keys
    top = z0 + H + .036; prof = [(.255, -.62), (.262, -.34), (.268, -.06), (.250, .012), (.19, .020), (.09, .017), (0, .016), (-.085, .020), (-.118, .004), (-.128, -.05), (-.132, -.16), (-.150, -.27), (-.158, -.36)]
    seg = [0]
    for p, q in zip(prof, prof[1:]): seg.append(seg[-1] + math.dist(p, q))
    def along(t):
        d = t * seg[-1]; i = max(0, min(len(prof) - 2, next((k for k in range(len(seg) - 1) if seg[k + 1] >= d), len(prof) - 2))); k = (d - seg[i]) / (seg[i + 1] - seg[i]); return [prof[i][j] + (prof[i + 1][j] - prof[i][j]) * k for j in (0, 1)]
    def quilt(u, v, lift=0, x0=-.70, w=.47):
        n = 9; y = z = 0
        for j in range(n): p = along(max(0, min(1, v + (j - 4) * .006))); y += p[0] / n; z += p[1] / n
        hang = max(0, min(1, (-z - .01) / .16)); fold = math.sin(u * 13 + 1.1 + .5 * math.sin(v * 5)) * .013 + math.sin(u * 5.1 + .4) * .012; out_ = -1 if y < .09 else 1
        x = x0 + w * u + .018 * (v - .5) + .010 * math.sin(v * 9) + .03 * hang * (u - .5); return (x, y + out_ * (lift + hang * (.016 + fold)), top + z + lift * (1 - hang) + .010 * noise.noise(Vector((u * 4, v * 9, 2))) * (1 - hang) - .022 * hang * u * u)
    for lift, x0, w in ((.004, -.70, .47), (.022, -.685, .44)): g = grid('NC_quilt', lambda u, v: quilt(u, v, lift, x0, w), 18, 40, 'quilt@5E6A74~dust=.12', angle=180); md = g.modifiers.new('s', 'SOLIDIFY'); md.thickness = .012; md.offset = 1; apply_mods(g); g['soft'] = 1
    for o in bpy.context.scene.objects: # the grain runs along a board
        if o.name.split('.')[0] in ('back', 'side', 'board', 'floor', 'roof', 'NC_flat'):
            a, b = R.random() * 3, R.random() * 3
            for l in o.data.uv_layers[0].data: l.uv = (l.uv[1] + a, l.uv[0] + b)
    box('COL_all', (2.1, 1.1, 1.65), (0, 0, .82), DARK, 0); marker('label', (X + .053, 0, .875), -90); marker('keys', (0, -.28, z0 + .70)); out('piano')

def chairs():
    """Two folding chairs on the crest, one too high, one too low, a crate between them."""
    reset()
    def chair(x, yaw, h, cloth, frame):
        b = set(bpy.context.scene.objects); w = .27
        for s in (-1, 1): strut('leg', (s * w, -.24, 0), (s * w, .20, h), .012, frame, 10); strut('leg', (s * w * .93, .26, 0), (s * w * .93, -.22, h), .012, frame, 10); pipe('back', [(s * w, .17, h - .03), (s * w, .25, h + .10), (s * w, .36, h + .50)], .012, frame, 10); strut('NC_arm', (s * w * 1.05, -.20, h + .20), (s * w * 1.05, .27, h + .215), .014, 'wood_oak~dust=.4', 10); strut('NC_as', (s * w, -.20, h), (s * w * 1.05, -.18, h + .20), .010, frame, 8)
        for y, z in ((-.23, .012), (.25, .012)): strut('NC_bar', (-w, y, z), (w, y, z), .010, frame, 8)
        sag = lambda u: .055 * (1 - (2 * u - 1) ** 2)
        o = grid('NC_seat', lambda u, v: (-w + 2 * w * u, -.23 + .43 * v, h + .006 - sag(u) * (.6 + .4 * math.sin(v * math.pi)) + .004 * math.sin(v * 19 + u * 6)), 15, 13, cloth); q = grid('NC_back', lambda u, v: (-w + 2 * w * u, .275 + .085 * v + sag(u) * .8, h + .17 + .33 * v), 15, 11, cloth)
        for k in (o, q): md = k.modifiers.new('s', 'SOLIDIFY'); md.thickness = .006; apply_mods(k); k['soft'] = 1
        for ob in [ob for ob in bpy.context.scene.objects if ob not in b]: ob.matrix_world = Matrix.Translation((x, 0, 0)) @ Matrix.Rotation(rad(yaw), 4, 'Z') @ ob.matrix_world
        bpy.context.view_layer.update()
    chair(-.62, -7, .50, 'fabric@3F5A72~dust=.45', 'aluminium~dust=.3'); chair(.62, 8, .42, 'fabric@8E3B2C~dust=.45', 'metal_painted@4E5648~dust=.4,wear=.5')
    c = sphere('NC_cush', .22, (.62, -.01, .44), 'quilt@B8A070~dust=.4', 28, (1, .95, .27)); c.rotation_euler = (0, 0, rad(8)); [setattr(v, 'co', v.co * (1 + .06 * noise.noise(v.co * 9))) for v in c.data.vertices]
    for i in range(3): box('crate', (.44, .34, .085), (0, .02, .05 + i * .10), 'wood_oak@A88A62~dust=.5', .004)
    for sx in (-1, 1): [box('NC_post', (.03, .03, .31), (sx * .20, .02 + sy * .15, .165), 'wood_oak@A88A62~dust=.5', .003) for sy in (-1, 1)]
    box('NC_top', (.47, .37, .014), (0, .02, .318), 'wood_oak@A88A62~dust=.4', .003)
    for x, y, m in ((-.10, .08, 'metal_painted@C8C4B8~wear=.35,dust=.3'), (.11, -.02, 'metal_painted@5C7A8A~wear=.35,dust=.3')): lathe('NC_mug', [(.001, 0), (.036, 0), (.040, .004), (.040, .080), (.042, .083), (.037, .083), (.036, .008), (.001, .008)], (x, y, .325), m, 28); pipe('NC_mh', [(x + .038, y, .345), (x + .066, y, .350), (x + .066, y, .385), (x + .038, y, .390)], .0042, m, 8, bend=.02)
    marker('seat', (-.62, .02, .50), 180); box('COL_a', (.6, .6, .6), (-.62, .03, .3), DARK, 0); box('COL_b', (.6, .6, .5), (.62, .03, .25), DARK, 0); box('COL_c', (.45, .35, .33), (0, .02, .165), DARK, 0); out('chairs')

# ---------------------------------------------------------------------------------------------------- Earth
def locks():
    """Three padlocks, each a moving part round the bar it hangs on (bar along x, at the origin). JS hangs fifty of them."""
    reset()
    for k, (w, h, d, r) in enumerate(((.050, .042, .020, .0042), (.040, .036, .016, .0034), (.058, .056, .022, .0050))):
        b = set(bpy.context.scene.objects); top = -.046 - .010 * (k == 2)
        o = box('body', (d, w, h), (0, 0, top - h / 2), 'brass~dust=.05,rough=.42' if k == 0 else 'metal_painted@FFFFFF~wear=.45,rough=.45', .0042, seg=3) if k < 2 else lathe('body', [(.001, 0), (.026, 0), (.029, .003), (.029, .019), (.026, .022), (.001, .022)], (-.011, 0, top - .029), 'metal_painted@FFFFFF~wear=.45,rough=.45', 28, rot=(0, 90, 0)); void = o
        pipe('sh', [(0, -w * .31, top - .004), (0, -w * .31, -.012), (0, -w * .2, .0075), (0, 0, .0098), (0, w * .2, .0075), (0, w * .31, -.012), (0, w * .31, top - .004)], r, 'metal_brushed~dust=.1', 10, bend=.016); cyl('NC_key', .0045, .001, (0, 0, top - h - .0002), DARK, seg=12, bevel=0)
        part(f'lock{k}', b, (0, 0, 0))
    out('locks')
def cards():
    """A folding table, four stools, a flask and mugs. The cards are laid by JS."""
    reset(); TOP = 'linoleum@8FA080~rough=.75'; Z = .72
    box('top', (.98, .70, .022), (0, 0, Z), TOP, .004); box('NC_edge', (1.0, .72, .012), (0, 0, Z - .012), ALU, .003)
    for sx in (-1, 1):
        pipe('leg', [(sx * .43, -.29, 0), (sx * .40, -.29, Z - .02)], .011, ALU, 10); pipe('leg', [(sx * .43, .29, 0), (sx * .40, .29, Z - .02)], .011, ALU, 10); strut('NC_x', (sx * .425, -.29, .12), (sx * .425, .29, .12), .008, ALU); strut('NC_y', (sx * .12, 0, Z - .02), (sx * .425, 0, .14), .006, ALU)
    for i, (x, y, a) in enumerate(((-.02, -.68, 4), (.80, .05, 82), (.06, .72, 176), (-.86, -.06, -70))):
        M_ = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(rad(a), 4, 'Z'); b = set(bpy.context.scene.objects); col = ['fabric@6C8FB4', 'fabric@C0553C', 'fabric@6C8FB4', 'fabric@94A37E'][i]
        for s in (-1, 1): strut('l', (s * .17, -.16, 0), (s * .17, .16, .42), .010, ALU); strut('l', (s * .155, .16, 0), (s * .155, -.16, .42), .010, ALU)
        q = grid('NC_s', lambda u, v: (-.17 + .34 * u, -.16 + .32 * v, .425 - .035 * (1 - (2 * v - 1) ** 2)), 9, 11, col); md = q.modifiers.new('s', 'SOLIDIFY'); md.thickness = .006; apply_mods(q); q['soft'] = 1
        for ob in [ob for ob in bpy.context.scene.objects if ob not in b]: ob.matrix_world = M_ @ ob.matrix_world
        bpy.context.view_layer.update()
    lathe('flask', [(.001, 0), (.046, 0), (.048, .004), (.048, .20), (.040, .222), (.036, .226), (.036, .232), (.040, .234), (.040, .285), (.034, .292), (.001, .292)], (.30, .20, Z + .011), 'metal_painted@3D5A4A~wear=.35,rough=.35', 36); lathe('NC_fb', [(.0485, 0), (.0495, .002), (.0495, .010), (.0485, .012)], (.30, .20, Z + .195), 'chrome', 36)
    for i, (x, y) in enumerate(((-.20, -.24), (.38, -.12), (.17, .26), (-.36, .18))): m = ['metal_painted@D8D2C4~wear=.3,rough=.35', 'metal_painted@2E4A66~wear=.3,rough=.35'][i % 2]; lathe('NC_mug', [(.001, 0), (.036, 0), (.040, .004), (.040, .080), (.042, .083), (.037, .083), (.036, .02), (.001, .02)], (x, y, Z + .011), m, 28); cyl('NC_cof', .0362, .001, (x, y, Z + .011 + [.05, .03, .06, .022][i]), 'plastic@20130A~rough=.12', seg=24, bevel=0); a = i * 1.9; pipe('NC_mh', [(x + math.cos(a) * r_, y + math.sin(a) * r_, Z + .011 + z_) for r_, z_ in ((.038, .02), (.066, .025), (.066, .06), (.038, .065))], .0042, m, 8, bend=.02)
    box('COL_t', (1.0, .72, .74), (0, 0, .37), DARK, 0); marker('top', (0, 0, Z + .0115)); out('cards')

# ---------------------------------------------------------------------------------------------------- the city
def bags():
    """Paper bags with bread, hung on the bakery door by a string over a hook. One part per bag; origin at the hook, back to y+."""
    reset()
    for k, (w, h, d) in enumerate(((.17, .24, .10), (.14, .33, .09), (.19, .20, .11))):
        b = set(bpy.context.scene.objects); top = -.048; nu, nv = 48, 26
        def f(u, v, w=w, h=h, d=d, k=k):
            a = u * TAU; e = 4 if v < .8 else 2.6; c, s = math.cos(a), math.sin(a); x = math.copysign(abs(c) ** (2 / e), c); y = math.copysign(abs(s) ** (2 / e), s); t = max(0, (v - .72) / .28); pinch = 1 - .12 * t; flat = 1 - .82 * t ** 1.4; r = 1 if v > .03 else .9
            p = Vector((x * w / 2 * pinch * r, y * d / 2 * flat * r, top - h + h * v)); n_ = noise.noise(p * 17 + Vector((k * 3, 0, 0))) * .0075 + abs(noise.noise(p * 34 + Vector((0, k, 0)))) * -.006; return p + Vector((x, y, 0)) * n_ * (1 if v < .95 else .4)
        o = grid('NC_bag', f, nu, nv, 'paper@DCC69C~rough=.85', True, 38); bot = mesh('NC_bot', [f(i / nu, 0) for i in range(nu)], [tuple(range(nu))[::-1]], 'paper@DCC69C~rough=.85'); void = (o, bot)
        fold = box('NC_fold', (w * .90, .012, .035), (0, 0, top - .012), 'paper@D2BA8E~rough=.85', .003, rot=(R.uniform(-3, 3), R.uniform(-2, 2), 0)); fold['soft'] = 1
        pipe('NC_str', [(-w * .22, 0, top - .015), (-.004, .004, .004), (.004, .004, .004), (w * .22, 0, top - .015)], .0021, 'fabric@D8CDB4', 5, bend=.01); part(f'bag{k}', b, (0, 0, 0))
    b = set(bpy.context.scene.objects); pipe('NC_hook', [(0, .030, .02), (0, -.004, .02), (0, -.012, -.004), (0, -.020, .012)], .003, 'brass', 8, bend=.01); lathe('NC_hr', [(.001, 0), (.012, 0), (.010, .004), (.001, .004)], (0, .030, .02), 'brass', 18, rot=(90, 0, 0)); part('hook', b, (0, 0, 0)); out('bags')
def books():
    """A crate of books to take and to bring, on two bricks beside the bookshop door. Front looks to y-."""
    reset(); O = 'wood_oak@C4A478'
    for y in (-.13, .13): box('brick', (.24, .11, .065), (-.17, y, .0325), 'brick', .006); box('brick', (.24, .11, .065), (.17, y, .0325), 'brick', .006)
    z = .068; box('bot', (.62, .40, .014), (0, 0, z + .007), O, .003)
    for s in (-1, 1):
        for i in range(3): box('sl', (.62, .012, .075), (0, s * .20, z + .055 + i * .088), O, .003); box('se', (.012, .40, .075), (s * .31, 0, z + .055 + i * .088), O, .003)
        for t in (-1, 1): box('NC_c', (.026, .026, .275), (s * .29, t * .182, z + .14), O, .003)
    cols = ['7A2A22', '2C4A5E', '3E5A3A', 'B08A44', '5A3A56', 'C9BE9E', '23344A', '8A5A30', '4A6A6A', '94382A']
    for row in (-.095, .095):
        x = -.285
        while x < .26:
            w = R.uniform(.014, .040); h = R.uniform(.185, .245); dp = R.uniform(.125, .150); c = 'fabric@' + R.choice(cols) + '~rough=.7' if R.random() < .6 else 'paper@' + R.choice(cols) + '~rough=.6'; tl = R.uniform(-3, 5); y = row + R.uniform(-.008, .008)
            box('NC_cv', (w, dp, h), (x + w / 2, y, z + .016 + h / 2), c, .002, rot=(0, tl, R.uniform(-2, 2)), seg=1); box('NC_pg', (w * .74, dp - .008, h + .0012 - .004), (x + w / 2, y - .003, z + .0165 + h / 2 + .0012), 'paper@E2D6B8', 0, rot=(0, tl, 0)); x += w + .0025
    for i, (dx, rz, c, w, l, t) in enumerate(((-.12, 14, '5A3A56', .15, .21, .028), (-.10, -9, 'C9BE9E', .14, .20, .022))):
        zz = z + .272 + [0, .031][i]; box('NC_cv', (w, l, t), (dx, 0, zz), 'fabric@' + c, .002, rot=(0, 2, rz), seg=1); box('NC_pg', (w - .006, l - .008, t - .006), (dx + .005, 0, zz), 'paper@E2D6B8', 0, rot=(0, 2, rz))
    marker('card', (.13, -.207, z + .145)); marker('cover', (-.10, 0, z + .272 + .031 + .0125), -9); box('COL_c', (.64, .42, .34), (0, 0, .17), DARK, 0); out('books')
def jar():
    """A preserving jar with tomato flowers, and a folded sheet under it."""
    reset(); GL = 'glass~opacity=.22'
    lathe('NC_gl', [(.001, .002), (.040, .002), (.044, .008), (.044, .105), (.036, .122), (.036, .138), (.039, .140)], (0, 0, 0), GL, 40); lathe('NC_wat', [(.001, .006), (.041, .006), (.041, .078), (.001, .078)], (0, 0, 0), 'glass@9FB0A0~opacity=.35', 32)
    LE = 'fabric@3F5A2A~rough=.7'; ST = 'fabric@5F7A3C~rough=.6'; YE = 'fabric@E6B81E~rough=.6'
    def leaf(p, d, up, l):
        s = d.cross(up).normalized(); V, F = [], []
        for i in range(7): t = i / 6; w = l * .24 * math.sin(math.pi * min(1, t * 1.02)) ** .8 * (1 + .28 * math.sin(i * 2.6)); c = p + d * (l * t) - up * (l * .35 * t * t); V += [c - s * w + up * w * .35, c, c + s * w + up * w * .35]
        for i in range(6): a = i * 3; F += [(a, a + 1, a + 4, a + 3), (a + 1, a + 2, a + 5, a + 4)]
        F += [q[::-1] for q in F]; n = len(V); V += [v - up * .0004 for v in V]; F = F[:12] + [tuple(i + n for i in q) for q in F[12:]]; o = mesh('NC_leaf', V, F, LE, angle=80); o['soft'] = 1
    for k in range(6):
        a = TAU * k / 6 + .3; tip = Vector((math.cos(a) * (.05 + .035 * (k % 3)), math.sin(a) * (.05 + .035 * (k % 2)), .24 + .035 * ((k * 2) % 3))); p0 = Vector((-math.cos(a) * .02, -math.sin(a) * .02, .01)); mid = Vector((math.cos(a) * .024, math.sin(a) * .024, .14)); pipe('NC_stem', [p0, mid, tip], .0018, ST, 6, bend=.05)
        for j in range(3): t = .35 + .25 * j; p = mid.lerp(tip, t); b = a + (-1) ** j * 1.1; leaf(p, Vector((math.cos(b), math.sin(b), .25)).normalized(), Vector((0, 0, 1)), .05 + .012 * (j % 2))
        for j in range(3): # flowers: five thin petals bent back round a cone
            b = a + j * 2.1; c = tip + Vector((math.cos(b) * .016, math.sin(b) * .016, .004 * j)); d = Vector((math.cos(b) * .8, math.sin(b) * .8, -.35 + .3 * j)).normalized(); u = d.orthogonal().normalized(); w = d.cross(u); pipe('NC_fs', [tip, c], .0011, ST, 5)
            for q in range(5): e = TAU * q / 5; r = u * math.cos(e) + w * math.sin(e); s = d.cross(r); V = [c, c + r * .006 + s * .0032, c + r * .006 - s * .0032, c + r * .0145 - d * .005]; mesh('NC_pe', V + [v - d * .0002 for v in V], [(0, 1, 3), (0, 3, 2), (4, 7, 5), (4, 6, 7)], YE, smooth=False)
            cyl('NC_cone', .0020, .009, c + d * .004, 'fabric@F2D24A', rot=(0, 0, 0), seg=8, r2=.0008, bevel=0).rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    marker('sheet', (.02, -.01, .001)); out('jar')

for n in todo or ['probe', 'boulder', 'meteorite', 'balloon', 'piano', 'chairs', 'locks', 'cards', 'bags', 'books', 'jar']: t = time.time(); globals()[n](); print('[find]', n, round(time.time() - t, 1), 's')
