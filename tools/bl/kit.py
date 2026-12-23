"""Life on Mars set builder for Blender (bpy). Z up, metres, +Y is 'north' (three.js -Z).
    import sys; sys.path.insert(0,'/root/w/game/tools/bl'); from kit import *
    reset()
    wall = box('wall', (6,.3,3), (0,2,1.5), 'concrete_board', bevel=.02)
    lamp = box('lamp', (1.2,.15,.05), (0,0,2.9), 'emissive@FFD9A0~e=14')
    marker('spawn', (0,0,0), yaw=0)                  # yaw: degrees, 0 looks north (+Y), positive turns left
    bake('earth_hall', objs=None, size=1024, samples=32)   # lightmap for all static visible meshes (or objs); call once per zone
    export('earth_hall')                              # -> assets/sets/earth_hall.glb  + lightmap webp + stats
    preview('/tmp/x.jpg', cam=(x,y,z), look=(x,y,z))  # quick Cycles look, optional
Names: COL_ collision only, NC_ no collision, DYN_ movable separate object (not baked, not merged), M_ marker (use marker()).
Material strings follow ARCHITECTURE.md: 'slot@RRGGBB~k=v'. UV0 is metres.
Meshes are merged by (zone, material, collision class) on export, so make as many small objects as you like. Linked duplicates that
should be instanced at runtime: model once as DYN_/NC_ and place InstancedMesh in JS from markers.
"""
import bpy, bmesh, json, math, os, sys, time
import numpy as np
from mathutils import Vector, Matrix, Euler
ROOT = os.environ.get('LOM_ROOT') or os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')); SETS = ROOT + '/assets/sets'; os.makedirs(SETS, exist_ok=True)
SLOTS = json.load(open(ROOT + '/assets/tex/slots.json'))
ZONES = []   # (name, [object names], file, range)

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); ZONES.clear()
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'
    w = bpy.data.worlds.new('W'); s.world = w; w.use_nodes = True; sky((0, 0, 0), 0)

def sky(color=(0.4, 0.5, 0.7), strength=1.0):
    n = bpy.context.scene.world.node_tree.nodes.get('Background'); n.inputs[0].default_value = (*color, 1); n.inputs[1].default_value = strength

def srgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c]

def mat(name):
    m = bpy.data.materials.get(name)
    if m: return m
    head, _, opt = name.partition('~'); slot, _, tint = head.partition('@'); o = dict(kv.split('=') for kv in opt.split(',') if '=' in kv)
    if slot not in SLOTS and slot not in ('emissive', 'screen'): raise ValueError('unknown material slot: ' + slot)
    s = SLOTS.get(slot, {}); m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    tint = tint or s.get('tint', ''); base = [c for c in s.get('color', [.5, .5, .5])]; t = srgb(tint) if tint else [1, 1, 1]
    col = t if slot == 'emissive' else [a * k for a, k in zip(base, t)]
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = float(o.get('rough', s.get('rough', .6))); b.inputs['Metallic'].default_value = float(o.get('metal', s.get('metal', 0)))
    if slot in ('emissive', 'screen'):
        b.inputs['Emission Color'].default_value = (*(t if tint else [1, 1, 1]), 1); b.inputs['Emission Strength'].default_value = float(o.get('e', 6 if slot == 'emissive' else 1))
    if slot.startswith('glass'):
        b.inputs['Transmission Weight'].default_value = 1; b.inputs['IOR'].default_value = 1.05; m.node_tree.nodes.clear()
        tr = m.node_tree.nodes.new('ShaderNodeBsdfTransparent'); tr.inputs[0].default_value = (.85, .88, .88, 1); out = m.node_tree.nodes.new('ShaderNodeOutputMaterial'); m.node_tree.links.new(tr.outputs[0], out.inputs[0])
    return m

def _finish(o, material, bevel, seg=2, smooth=True, uv=True, angle=35):
    """apply bevel, weighted normals, metre UVs, material"""
    if material: o.data.materials.clear(); o.data.materials.append(mat(material))
    if bevel:
        md = o.modifiers.new('b', 'BEVEL'); md.width = bevel; md.segments = seg; md.limit_method = 'ANGLE'; md.angle_limit = math.radians(40); md.harden_normals = True
    if o.modifiers: apply_mods(o)
    if smooth:
        me = o.data; me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.set_sharp_from_angle(angle=math.radians(angle))
    if uv: uv_metres(o)
    return o

def apply_mods(o):
    dg = bpy.context.evaluated_depsgraph_get(); dg.update(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg); o.modifiers.clear(); o.data = me; return o

def uv_metres(o, scale=1.0):
    """box-project in WORLD metres so patterns continue across neighbouring objects"""
    me = o.data; bpy.context.view_layer.update(); mw = o.matrix_world; n = len(me.loops)
    lay = me.uv_layers.get('UVMap') or me.uv_layers.new(name='UVMap'); uv = np.zeros((n, 2)); R = mw.to_3x3()
    for p in me.polygons:
        nn = R @ p.normal; ax = max(range(3), key=lambda i: abs(nn[i]))
        for li in p.loop_indices:
            c = mw @ me.vertices[me.loops[li].vertex_index].co
            uv[li] = (c.x, c.y) if ax == 2 else ((c.y if nn.x > 0 else -c.y), c.z) if ax == 0 else ((-c.x if nn.y > 0 else c.x), c.z)
    lay.data.foreach_set('uv', (uv * scale).ravel()); return o

def link(o): bpy.context.scene.collection.objects.link(o); return o

def mesh(name, verts, faces, material, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0, uv=True, smooth=True, angle=35, seg=2):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], [tuple(f) for f in faces]); me.update(); o = link(bpy.data.objects.new(name, me)); o.location = loc; o.rotation_euler = [math.radians(r) for r in rot]
    return _finish(o, material, bevel, seg, smooth, uv, angle)

def box(name, size, loc, material, bevel=0.01, rot=(0, 0, 0), seg=2, taper=1.0):
    x, y, z = [s / 2 for s in size]; t = taper
    v = [(-x, -y, -z), (x, -y, -z), (x, y, -z), (-x, y, -z), (-x * t, -y * t, z), (x * t, -y * t, z), (x * t, y * t, z), (-x * t, y * t, z)]
    return mesh(name, v, [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], material, loc, rot, min(bevel, min(size) * .45), seg=seg)

def cyl(name, r, h, loc, material, rot=(0, 0, 0), seg=32, r2=None, bevel=0.005, cap=True):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=cap, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h); me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = link(bpy.data.objects.new(name, me)); o.location = loc; o.rotation_euler = [math.radians(a) for a in rot]; return _finish(o, material, bevel)

def sphere(name, r, loc, material, seg=32, scale=(1, 1, 1)):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg // 2, radius=r); me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = link(bpy.data.objects.new(name, me)); o.location = loc; o.scale = scale; return _finish(o, material, 0, angle=80)

def prism(name, outline, height, loc, material, rot=(0, 0, 0), bevel=0.01, holes=()):
    """extrude a 2D outline [(x,y)..] (counter-clockwise) up by height; holes = list of outlines"""
    from mathutils.geometry import tessellate_polygon
    rings = [outline, *holes]; pts = [p for r in rings for p in r]; tris = tessellate_polygon([[Vector((x, y, 0)) for x, y in r] for r in rings]); n = len(pts); v = [(x, y, 0) for x, y in pts] + [(x, y, height) for x, y in pts]; f = []
    for a, b, c in tris:
        ar = (pts[b][0] - pts[a][0]) * (pts[c][1] - pts[a][1]) - (pts[b][1] - pts[a][1]) * (pts[c][0] - pts[a][0])
        if ar < 0: b, c = c, b
        f += [(c, b, a), (a + n, b + n, c + n)]
    k = 0
    for ri, r in enumerate(rings):
        m = len(r); A = sum(r[i][0] * r[(i + 1) % m][1] - r[(i + 1) % m][0] * r[i][1] for i in range(m)); ccw = A > 0
        for i in range(m):
            a, b = k + i, k + (i + 1) % m
            if ccw == (ri == 0): f.append((a, b, b + n, a + n))
            else: f.append((b, a, a + n, b + n))
        k += m
    return mesh(name, v, f, material, loc, rot, bevel)

def lathe(name, profile, loc, material, seg=48, rot=(0, 0, 0), angle=360):
    """revolve [(radius,z)..] round Z"""
    full = abs(angle - 360) < 1e-6; m = seg if full else seg + 1; v = [(r * math.cos(math.radians(angle) * i / seg), r * math.sin(math.radians(angle) * i / seg), z) for i in range(m) for r, z in profile]; k = len(profile); f = []
    for i in range(seg):
        for j in range(k - 1): a, b = i * k + j, ((i + 1) % m) * k + j; f.append((a, b, b + 1, a + 1))
    return mesh(name, v, f, material, loc, rot)

def pipe(name, pts, r, material, sides=10, bend=0.15, closed=False):
    """tube along a polyline with rounded corners"""
    P = [Vector(p) for p in pts]; path = [P[0]]
    for i in range(1, len(P) - 1):
        a, b, c = P[i - 1], P[i], P[i + 1]; d1, d2 = (a - b), (c - b); k = min(bend, d1.length * .45, d2.length * .45); s, e = b + d1.normalized() * k, b + d2.normalized() * k
        path += [s.lerp(b, t).lerp(b.lerp(e, t), t) for t in (0, .2, .4, .6, .8, 1)]
    path.append(P[-1]); v = []; f = []; up = Vector((0, 0, 1)); T0 = (path[1] - path[0]).normalized(); N = T0.orthogonal().normalized()
    for i, p in enumerate(path):
        T = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized(); N = (N - T * N.dot(T)).normalized(); B = T.cross(N)
        v += [p + (N * math.cos(2 * math.pi * k / sides) + B * math.sin(2 * math.pi * k / sides)) * r for k in range(sides)]
    for i in range(len(path) - 1):
        for k in range(sides): a, b = i * sides + k, i * sides + (k + 1) % sides; f.append((a, b, b + sides, a + sides))
    f += [tuple(range(sides))[::-1], tuple((len(path) - 1) * sides + k for k in range(sides))]
    return mesh(name, v, f, material, angle=60)

def cable(name, a, b, sag, r, material, n=14):
    a, b = Vector(a), Vector(b); return pipe(name, [a.lerp(b, i / n) - Vector((0, 0, sag * 4 * (i / n) * (1 - i / n))) for i in range(n + 1)], r, material, sides=6, bend=.02)

def cut(o, cutters, bevel=0):
    """boolean difference, removes the cutters, keeps metre UVs"""
    for c in cutters: m = o.modifiers.new('c', 'BOOLEAN'); m.object = c; m.operation = 'DIFFERENCE'; m.solver = 'EXACT'
    apply_mods(o)
    for c in cutters: bpy.data.objects.remove(c)
    nm = o.data.materials[0].name if o.data.materials else None; return _finish(o, nm, bevel)

def dup(o, name, loc=None, rot=None, scale=None, reuv=True):
    c = link(bpy.data.objects.new(name, o.data.copy()))
    c.location = loc if loc is not None else o.location; c.rotation_euler = [math.radians(a) for a in rot] if rot is not None else o.rotation_euler; c.scale = scale or o.scale
    return uv_metres(c) if reuv else c

def rough_up(o, strength=0.02, scale=0.6, cuts=0, seed=0):
    """subdivide and push vertices with noise: rock, worn edges, settled slabs"""
    from mathutils import noise
    if cuts: bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=cuts, use_grid_fill=True); bm.to_mesh(o.data); bm.free()
    mw = o.matrix_world
    for v in o.data.vertices: p = (mw @ v.co) / scale + Vector((seed * 7.1, 0, 0)); v.co += v.normal * (noise.fractal(p, 1, 2, 5) * strength)
    o.data.update(); return o

def light(kind, loc, power, color=(1, .85, .65), size=.2, rot=(0, 0, 0), size_y=None, spot=60):
    """bake-only light, W. kind POINT/AREA/SPOT/SUN. Also exported as marker 'L_kind_n' with power, color for matching specular lights"""
    d = bpy.data.lights.new('L', kind); d.energy = power; d.color = color
    if kind == 'AREA': d.size = size; d.shape = 'RECTANGLE' if size_y else 'SQUARE'; d.size_y = size_y or size
    elif kind == 'SUN': d.angle = math.radians(size)
    else: d.shadow_soft_size = size
    if kind == 'SPOT': d.spot_size = math.radians(spot); d.spot_blend = .5
    o = link(bpy.data.objects.new('LIGHT', d)); o.location = loc; o.rotation_euler = [math.radians(a) for a in rot]; return o

def marker(name, loc, yaw=0): o = link(bpy.data.objects.new('M_' + name, None)); o.location = loc; o.rotation_euler = (0, 0, math.radians(yaw)); return o

def statics(): return [o for o in bpy.context.scene.objects if o.type == 'MESH' and not o.name.startswith(('COL_', 'DYN_')) and not o.hide_render and not any(o.name in z[1] for z in ZONES) and not o.get('nolm')]

def _transparent(o): return all((m.name.startswith('glass') if m else False) for m in o.data.materials)

def bake(zone, objs=None, size=1024, samples=32, indirect_only=False, margin=4, bounces=5):
    """one lightmap atlas for these objects. Emissives, light() lamps and sky() all contribute. indirect_only: for sun drawn in real time (SUN lamps' direct part is left out).
    Set o['nolm']=1 on meshes that should not be lightmapped (lit by probe), e.g. tiny greebles; o['lmscale']=0.3 for lower density."""
    t = time.time(); objs = [o for o in (objs or statics()) if not _transparent(o) and len(o.data.polygons)]; s = bpy.context.scene; view = bpy.context.view_layer; keep = []
    for o in objs: # unique mesh data, second UV
        if o.data.users > 1: o.data = o.data.copy()
        lay = o.data.uv_layers.get('LM') or o.data.uv_layers.new(name='LM'); o.data.uv_layers.active = lay
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    view.objects.active = objs[0]; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0, correct_aspect=False, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
    for o in objs: # islands to world size, times lmscale
        me = o.data; uv = np.empty(len(me.loops) * 2); me.uv_layers['LM'].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); sc = o.matrix_world.median_scale; aw = sum(p.area for p in me.polygons) * sc * sc; au = 0
        lt = np.empty(len(me.loop_triangles) * 3, int); me.loop_triangles.foreach_get('loops', lt); T = uv[lt.reshape(-1, 3)]; e1, e2 = T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]; au = np.abs(e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]).sum() / 2
        me.uv_layers['LM'].data.foreach_set('uv', (uv * math.sqrt(aw / max(au, 1e-9)) * float(o.get('lmscale', 1)) * .01).ravel())
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method='FRACTION', margin=(margin / size), shape_method='AABB'); bpy.ops.object.mode_set(mode='OBJECT')
    img = bpy.data.images.new('LM_' + zone, size, size, float_buffer=True, alpha=True); img.colorspace_settings.name = 'Non-Color'
    mats = {m for o in objs for m in o.data.materials if m}
    for m in mats: nt = m.node_tree; n = nt.nodes.new('ShaderNodeTexImage'); n.image = img; nt.nodes.active = n; keep.append((nt, n))
    s.cycles.samples = samples; s.cycles.max_bounces = bounces; s.cycles.diffuse_bounces = bounces; s.cycles.use_denoising = False; s.cycles.sample_clamp_indirect = 8; s.cycles.caustics_reflective = s.cycles.caustics_refractive = False; s.render.threads_mode = 'FIXED'; s.render.threads = 2
    suns = [o for o in s.objects if o.type == 'LIGHT' and o.data.type == 'SUN']; pf = {'DIRECT', 'INDIRECT'}
    hid = [o for o in s.objects if o.type == 'MESH' and o.name.startswith('COL_')]
    for o in hid: o.hide_render = True
    bpy.ops.object.bake(type='DIFFUSE', pass_filter=pf, margin=margin, use_clear=True)
    A = np.empty(size * size * 4, np.float32); img.pixels.foreach_get(A); A = A.reshape(size, size, 4)
    if indirect_only and suns: # subtract a sun-only direct bake (other lamps, emission and sky stay in)
        others = [o for o in s.objects if o.type == 'LIGHT' and o.data.type != 'SUN' and not o.hide_render]; bg = s.world.node_tree.nodes['Background'].inputs[1]; b0 = bg.default_value; bg.default_value = 0; em = []
        for o in others: o.hide_render = True
        for m in bpy.data.materials:
            b = m.node_tree.nodes.get('Principled BSDF') if m.node_tree else None
            if b and b.inputs['Emission Strength'].default_value: em.append((b, b.inputs['Emission Strength'].default_value)); b.inputs['Emission Strength'].default_value = 0
        s.cycles.samples = max(8, samples // 4); bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT'}, margin=margin, use_clear=True); D = np.empty(size * size * 4, np.float32); img.pixels.foreach_get(D); A[..., :3] = np.maximum(A[..., :3] - D.reshape(size, size, 4)[..., :3], 0)
        bg.default_value = b0
        for o in others: o.hide_render = False
        for b, e in em: b.inputs['Emission Strength'].default_value = e
    for o in hid: o.hide_render = False
    rgb = denoise(np.ascontiguousarray(np.nan_to_num(A[..., :3])))
    for nt, n in keep: nt.nodes.remove(n)
    rng = float(max(np.percentile(rgb, 99.7), 1e-3)); from PIL import Image; f = f'{zone}_lm.webp'
    v = np.clip(rgb / rng, 0, 1); v = np.where(v <= .0031308, v * 12.92, 1.055 * v ** (1 / 2.4) - .055); v = v * 255 + (np.random.rand(size, size, 1) - .5); Image.fromarray(np.clip(v + .5, 0, 255).astype(np.uint8)[::-1]).save(f'{SETS}/{f}', quality=92, method=4)
    # stored top row first, matching glTF's flipped V with texture.flipY=false
    ZONES.append((zone, {o.name for o in objs}, f, rng)); bpy.data.images.remove(img); print(f'[bake] {zone}: {len(objs)} objects, {size}px, {samples} spp, range {rng:.3f}, {os.path.getsize(SETS + "/" + f) // 1024} KB, {time.time() - t:.0f}s', flush=True)

def denoise(a):
    try:
        import pyoidn as O
        d = O.Device(); d.commit(); f = O.Filter(d, O.OIDN_FILTER_TYPE_RT_LIGHTMAP); out = np.zeros_like(a); f.set_image('color', a, O.OIDN_FORMAT_FLOAT3, a.shape[1], a.shape[0]); f.set_image('output', out, O.OIDN_FORMAT_FLOAT3, a.shape[1], a.shape[0]); f.commit(); f.execute(); return np.maximum(out, 0)
    except Exception as e:
        print('[denoise] fallback, ', e); from scipy.ndimage import median_filter; return median_filter(a, size=(3, 3, 1))

def export(name, merge=True):
    """merge statics by zone+material+class and write assets/sets/<name>.glb (meshopt compressed)"""
    s = bpy.context.scene; bpy.ops.object.select_all(action='DESELECT'); zone_of = {n: (z, f, r) for z, ns, f, r in ZONES for n in ns}
    for o in list(s.objects):
        if o.type == 'LIGHT': bpy.data.objects.remove(o)
    groups = {}
    for o in [o for o in s.objects if o.type == 'MESH']:
        if o.name.startswith('DYN_'): continue
        if len(o.data.materials) > 1: pass
        cls = 'COL_' if o.name.startswith('COL_') else 'NC_' if o.name.startswith('NC_') else ''; groups.setdefault((zone_of.get(o.name, ('', '', 0)), cls, tuple(m.name if m else '' for m in o.data.materials) if cls != 'COL_' else ''), []).append(o)
    if merge:
        for i, ((z, cls, ms), objs) in enumerate(groups.items()):
            bpy.ops.object.select_all(action='DESELECT')
            for o in objs:
                if o.data.users > 1: o.data = o.data.copy()
                if not z[0]:
                    l = o.data.uv_layers.get('LM')
                    if l: o.data.uv_layers.remove(l)
                o.select_set(True)
            bpy.context.view_layer.objects.active = objs[0]
            if len(objs) > 1: bpy.ops.object.join()
            j = bpy.context.view_layer.objects.active; j.name = f'{cls}{z[0] or "x"}_{i}'; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
            for l in j.data.uv_layers: l.active_render = l.name == 'UVMap'
            if z[0]: j['lm'] = json.dumps({'file': z[1], 'range': z[2]})
    for o in s.objects: o['name'] = o.name
    raw = f'/tmp/{name}_raw.glb'; out = f'{SETS}/{name}.glb'
    bpy.ops.export_scene.gltf(filepath=raw, export_format='GLB', export_yup=True, export_apply=True, export_materials='EXPORT', export_image_format='NONE', export_extras=True, export_animations=False, export_normals=True, export_tangents=False, export_cameras=False, export_lights=False)
    import subprocess
    r = subprocess.run(['/root/w/npm/g/node_modules/.bin/gltf-transform', 'meshopt', raw, out, '--level', 'medium', '--quantize-texcoord', '16', '--quantize-position', '16'], capture_output=True, text=True)
    if r.returncode: print(r.stdout, r.stderr); raise SystemExit('meshopt failed')
    tris = sum(len(o.data.loop_triangles) or sum(len(p.vertices) - 2 for p in o.data.polygons) for o in s.objects if o.type == 'MESH' and not o.name.startswith('COL_'))
    print(f'[export] {out}: {os.path.getsize(out) / 1e6:.1f} MB, {tris / 1000:.0f}k tris, {len(groups)} merged meshes'); os.remove(raw)

def preview(path, cam, look, samples=16, w=640, h=360, lens=24):
    s = bpy.context.scene; c = bpy.data.cameras.new('C'); c.lens = lens; o = link(bpy.data.objects.new('C', c)); o.location = cam; o.rotation_euler = (Vector(look) - Vector(cam)).to_track_quat('-Z', 'Y').to_euler(); s.camera = o
    s.cycles.samples = samples; s.cycles.use_denoising = True; s.render.resolution_x = w; s.render.resolution_y = h; s.render.filepath = path; s.render.image_settings.file_format = 'JPEG'; s.render.threads_mode = 'FIXED'; s.render.threads = 2
    bpy.ops.render.render(write_still=True); bpy.data.objects.remove(o)
