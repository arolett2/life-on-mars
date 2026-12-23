"""Rocketbox FBX -> clean metre-scale skinned GLB (geometry + the morphs the game uses, no textures).
Run: /root/w/bl/bin/python tools/people/build.py [id ...]      then tools/people/tex.py and tools/people/pack.mjs"""
import bpy, sys, os
SRC, OUT = '/root/w/src/people/', '/root/w/scratch/ppl/glb/'
os.makedirs(OUT, exist_ok=True)
CAST = dict(l.split() for l in open(SRC + 'cast.txt'))
MAIN = {'teo', 'marguerite', 'pavlenko', 'lida', 'whitlock', 'anton', 'vera'}
AK = ['BrowDownLeft', 'BrowDownRight', 'BrowInnerUp', 'BrowOuterUpLeft', 'BrowOuterUpRight', 'EyeBlinkLeft', 'EyeBlinkRight', 'EyeSquintLeft', 'EyeSquintRight',
      'EyeLookDownLeft', 'EyeLookDownRight', 'EyeLookUpLeft', 'EyeLookUpRight', 'JawOpen', 'MouthFrownLeft', 'MouthFrownRight', 'MouthPressLeft', 'MouthPressRight', 'MouthSmileLeft', 'MouthSmileRight', 'CheekSquintLeft', 'CheekSquintRight']

def short(n):
    if n.startswith('AA_VI_'): return 'v_' + n.split('_')[3]
    if n.startswith('AK_') and n[6:] in AK: return n[6:]

def bake_ao(objs, rays=72):   # per-vertex ambient occlusion and bind-pose height, stored as custom attribute _ao = (ao, height, 0)
    from mathutils.bvhtree import BVHTree; from mathutils import Vector; import math
    D = []
    for i in range(rays):
        z = 1 - 2 * (i + .5) / rays; r = math.sqrt(1 - z * z); D.append(Vector((r * math.cos(i * 2.39996), r * math.sin(i * 2.39996), z)))
    vs, ps = [], []; thin = lambda o, i: any(k in o.data.materials[i].name for k in ('opacity', 'glasses', 'decal'))
    for o in objs:
        k = len(vs); vs += [v.co.copy() for v in o.data.vertices]; ps += [[k + i for i in p.vertices] for p in o.data.polygons if not thin(o, p.material_index)]
    t = BVHTree.FromPolygons(vs, ps)
    for o in objs:
        hair = {i for p in o.data.polygons if thin(o, p.material_index) for i in p.vertices}; c0 = Vector((0, .0, 1.66)); at = o.data.attributes.new('_ao', 'FLOAT_VECTOR', 'POINT')
        for v in o.data.vertices:
            n = (v.co - c0).normalized() if v.index in hair else v.normal; c, h, w = v.co + n * (.012 if v.index in hair else .0025), 0, 0
            for d in D:
                k = d.dot(n)
                if k < .08: continue
                k *= .75 + .25 * max(0, d.z + .4); w += k; hit = t.ray_cast(c, d, .35)
                if hit[0] is not None: h += k * (1 - (hit[3] / .35) ** 1.5)
            a = min(1, (1 - h / max(w, 1e-4)) * 1.06); at.data[v.index].vector = (max(.55 if v.index in hair else .04, a), v.co.z, 0)

def tessellate(ob):   # one Phong-tessellation step: rounder silhouettes, morph targets follow
    import bmesh
    me = ob.data; bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.triangulate(bm, faces=bm.faces[:]); bm.normal_update(); bm.verts.ensure_lookup_table()
    n0 = len(bm.verts); N = [v.normal.copy() for v in bm.verts]; sharp = [any(not e.smooth or (len(e.link_faces) == 2 and e.calc_face_angle(0) > 1.05) or e.is_boundary for e in v.link_edges) for v in bm.verts]
    ok = {i for i, m in enumerate(me.materials) if any(k in m.name for k in ('head', 'body', 'opacity'))}   # belts, radios and pistols are dense enough as they come
    bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if all(f.material_index in ok for f in e.link_faces)], cuts=1, use_grid_fill=True); bm.verts.ensure_lookup_table(); bm.verts.index_update(); L = list(bm.verts.layers.shape.values())
    for v in bm.verts[n0:]:
        p = [e.other_vert(v) for e in v.link_edges if e.other_vert(v).index < n0]
        if len(p) != 2: continue
        a, b = p; m = (a.co + b.co) / 2; off = m * 0
        if not (sharp[a.index] and sharp[b.index]):
            pa = m - N[a.index] * (m - a.co).dot(N[a.index]); pb = m - N[b.index] * (m - b.co).dot(N[b.index]); off = ((pa + pb) / 2 - m) * .75
        for l in L: v[l] = (a[l] + b[l]) / 2 + off
        v.co = m + off
    bm.to_mesh(me); bm.free()

def build(pid, name):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=f'{SRC}fbx/{name}_facial.fbx', use_anim=False)
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    meshes = [o for o in bpy.data.objects if o.type == 'MESH']
    for o in list(bpy.data.objects):
        if o.type not in ('ARMATURE', 'MESH'): bpy.data.objects.remove(o)
    for m in meshes:
        w = m.matrix_world.copy(); m.parent = None; m.matrix_world = w
    bpy.ops.object.select_all(action='SELECT'); bpy.context.view_layer.objects.active = arm
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    for m in meshes:
        m.parent = arm
        kb = m.data.shape_keys.key_blocks
        for k in list(kb)[1:]:
            s = short(k.name)
            if s: k.name = s
            else: m.shape_key_remove(k)
        bpy.context.view_layer.update(); bake_ao([m])
        if pid in MAIN: tessellate(m)
        bpy.ops.object.select_all(action='DESELECT'); m.select_set(True); bpy.context.view_layer.objects.active = m
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.separate(type='MATERIAL'); bpy.ops.object.mode_set(mode='OBJECT')
    for o in [o for o in bpy.data.objects if o.type == 'MESH']:
        mat = o.data.materials[o.data.polygons[0].material_index].name if o.data.polygons else ''
        part = mat.split('_', 1)[1].split('.')[0] if '_' in mat else mat
        if len(o.data.vertices) == 0: bpy.data.objects.remove(o); continue
        o.name = part; o.data.name = part; o.data.materials.clear(); o.data.materials.append(bpy.data.materials.get(part) or bpy.data.materials.new(part))
        if part in ('head', 'opacity') and o.data.shape_keys:
            base = o.data.shape_keys.key_blocks[0].data
            mx = max((k.data[i].co - base[i].co).length for k in list(o.data.shape_keys.key_blocks)[1:] for i in range(0, len(base), 3))
        else: mx = 0
        if mx < 1e-4 and o.data.shape_keys: o.shape_key_clear()
        if part == 'opacity':   # hair cards: normals follow the skull, so the strands light like one volume
            from mathutils import Vector
            c0 = Vector((0, .0, 1.64)); nn = []
            for v in o.data.vertices: r = (v.co - c0).normalized(); q = v.normal if v.normal.dot(r) > 0 else -v.normal; nn.append((r * .65 + q * .35).normalized())
            o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons)); o.data.normals_split_custom_set_from_vertices(nn)
        elif pid in MAIN: o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons)); o.data.set_sharp_from_angle(angle=1.05)
        zs = [v.co.z for v in o.data.vertices]; ys = [v.co.y for v in o.data.vertices]
        print(pid, part, len(o.data.vertices), len(o.data.polygons), 'morphs', bool(o.data.shape_keys), 'z %.2f..%.2f y %.2f..%.2f' % (min(zs), max(zs), min(ys), max(ys)))
    b = arm.data.bones
    print(pid, 'toe', tuple(round(x, 3) for x in b['Bip01 L Toe0'].head_local), 'foot', tuple(round(x, 3) for x in b['Bip01 L Foot'].head_local), 'eyeL', tuple(round(x, 3) for x in b['Bip01 LEye'].head_local))
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=OUT + pid + '.glb', export_format='GLB', use_selection=True, export_yup=True, export_animations=False, export_skins=True, export_morph=True,
                              export_morph_normal=False, export_attributes=True, export_vertex_color='NONE', export_materials='EXPORT', export_image_format='NONE', export_def_bones=False, export_rest_position_armature=True, export_all_influences=False)

if __name__ == '__main__':
    for pid in (sys.argv[1:] or CAST): build(pid, CAST[pid])
