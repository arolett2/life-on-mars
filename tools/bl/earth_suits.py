"""Three empty flight suits hung up by the shoulders. Cloth simulation, not modelling: a shell cut a size too large, held at the yoke, that gravity and a slight
under-pressure crumple into folds. python earth_suits.py -> /root/w/scratch/earth_lm/suits.npz, read by earth_hall.py. Local axes: x across, +y front, z up from the rack tray."""
import sys; sys.path.insert(0, '/root/w/game/tools/bl'); from earth_lib import *
from mathutils import noise
OUT = '/root/w/scratch/earth_lm/suits.npz'; res = {}
def shell(seed):
    r = random.Random(seed); reset(); B = Build('s'); j = lambda a: r.uniform(-a, a); lean = j(.03)
    B.capsule('plaster', (0, 0, 1.0), (0, .01, 1.36), .178, .205, 28); B.sphere('plaster', .225, (0, 0, 1.36), 28, (1.16, .62, .60)); B.sphere('plaster', .22, (0, 0, .96), 28, (.93, .74, .75)); B.cyl('plaster', .115, .16, (0, 0, 1.40), 24)
    ends = {}
    for s_ in (-1, 1):
        a = [(s_ * .215, 0, 1.425), (s_ * (.345 + j(.02)), .03 + j(.03), 1.13), (s_ * (.365 + j(.03)), .11 + j(.05), .74)]; B.capsule('plaster', a[0], a[1], .092, .080, 20); B.capsule('plaster', a[1], a[2], .080, .058, 20); ends['arm%d' % s_] = a[2]
        l = [(s_ * .105, 0, .92), (s_ * .145 + lean, .02 + j(.02), .55), (s_ * .155 + lean * 1.5, j(.03), .12)]; B.capsule('plaster', l[0], l[1], .122, .100, 22); B.capsule('plaster', l[1], l[2], .100, .084, 22); ends['leg%d' % s_] = l[2]
    ob = B.finish(); bpy.ops.object.select_all(action='DESELECT')
    for o in ob: o.select_set(True)
    bpy.context.view_layer.objects.active = ob[0]
    if len(ob) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = .0175; m = o.modifiers.new('s', 'SMOOTH'); m.factor = .6; m.iterations = 5; apply_mods(o)
    bm = bmesh.new(); bm.from_mesh(o.data)                   # open cuffs and hems
    cut = [v for v in bm.verts if any((v.co - V(e)).dot((V(e) - V(b)).normalized()) > -.005 and (v.co - V(e)).length < .2 and (abs(v.co.x) > .285 or v.co.z < .3) for e, b in ((ends['arm-1'], (-.345, .03, 1.13)), (ends['arm1'], (.345, .03, 1.13)), (ends['leg-1'], (-.145, 0, .55)), (ends['leg1'], (.145, 0, .55))))]
    bmesh.ops.delete(bm, geom=cut, context='VERTS'); bm.to_mesh(o.data); bm.free(); return o, ends, r
for k in range(3):
    if os.path.exists(OUT + f'.{k}.npz'): res.update(np.load(OUT + f'.{k}.npz')); continue
    o, ends, r = shell(k + 3); me = o.data
    for v in me.vertices: q = v.co * 7 + Vector((k * 9, 0, 0)); v.co += v.normal * .006 * noise.noise(q)
    g = o.vertex_groups.new(name='pin'); lo = o.vertex_groups.new(name='press')
    for v in me.vertices:
        c = v.co; w = max(0, min(1, (c.z - 1.40) / .05)) if abs(c.x) < .26 else 0
        for s_ in (-1, 1): # cuffs keep their metal ring shape a little
            e = V(ends['arm%d' % s_]); d = (c - e).length; w = max(w, 0)
        g.add([v.index], w, 'REPLACE'); lo.add([v.index], 1, 'REPLACE')
    cl = o.modifiers.new('c', 'CLOTH'); s = cl.settings; s.quality = 5; s.mass = .5; s.tension_stiffness = s.compression_stiffness = 40; s.shear_stiffness = 14; s.bending_stiffness = .22; s.tension_damping = s.compression_damping = 12; s.bending_damping = 2; s.air_damping = 3
    s.vertex_group_mass = 'pin'; s.pin_stiffness = 1; s.use_pressure = True; s.uniform_pressure_force = -.25; s.shrink_min = -.13
    c = cl.collision_settings; c.use_self_collision = True; c.self_distance_min = .008; c.collision_quality = 2; c.use_collision = True; cl.point_cache.frame_end = 46
    # chest and leg formers: the suit is stiff with hoses and liners, it never falls quite flat
    for a, b, q in (((0, -.01, .95), (0, 0, 1.33), .085), *[((s_ * .12, .01, .3), (s_ * .115, .01, .85), .05) for s_ in (-1, 1)]):
        F = Build('f'); F.capsule('plaster', a, b, q, q, 12); f = F.finish()[0]; f.modifiers.new('k', 'COLLISION'); f.collision.thickness_outer = .012
    t = time.time(); sc = bpy.context.scene; sc.frame_end = 46
    for fr in range(1, 47): sc.frame_set(fr)
    dg = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(dg); w = bpy.data.meshes.new_from_object(e); o2 = link(bpy.data.objects.new('done', w)); m = o2.modifiers.new('s', 'SMOOTH'); m.factor = .2; m.iterations = 1; m = o2.modifiers.new('u', 'SUBSURF'); m.levels = 1; m = o2.modifiers.new('d', 'DECIMATE'); m.ratio = 9000 / (len(w.polygons) * 8); apply_mods(o2); me = o2.data; me.calc_loop_triangles()
    vs = np.array([v.co for v in me.vertices]); cin = 1 - .13 * np.exp(-((vs[:, 2] - .985) / .035) ** 2) * (np.abs(vs[:, 0]) < .23); vs[:, :2] *= cin[:, None]; fs = np.array([t_.vertices for t_ in me.loop_triangles]); print(k, len(vs), len(fs), vs.min(0), vs.max(0), f'{time.time() - t:.0f}s', flush=True); res[f'v{k}'] = vs.astype(np.float32); res[f'f{k}'] = fs.astype(np.int32)
    for s_ in (-1, 1): # where the cuffs ended up
        for part, z in (('arm', None), ('leg', None)): p0 = V(ends[f'{part}{s_}']); sel = vs[(np.sign(vs[:, 0]) == s_) & ((np.abs(vs[:, 0]) > .22) if part == 'arm' else (vs[:, 2] < .4))]; low = sel[sel[:, 2] < sel[:, 2].min() + .05]; res[f'{part}{k}{s_}'] = low.mean(0)
    np.savez(OUT + f'.{k}.npz', **{q: a for q, a in res.items() if q[1] == str(k) or q.startswith(('arm%d' % k, 'leg%d' % k))})
np.savez(OUT, **res)
if 'prev' in sys.argv:
    reset(); 
    for k in range(3):
        me = bpy.data.meshes.new('p'); me.from_pydata(res[f'v{k}'].tolist(), [], res[f'f{k}'].tolist()); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); o = link(bpy.data.objects.new('p', me)); o.location = (k * .9, 0, 0); me.materials.append(mat('skin_suit@E8B090'))
    box('w', (5, .1, 3), (1, -.5, 1), 'plaster'); light('SUN', (0, 0, 5), 3, (1, 1, 1), 5, (50, 0, 150)); sky((.5, .5, .55), .5); preview('/tmp/r3_earth/suits.jpg', (.9, 3.0, 1.1), (.9, 0, .85), 40, 900, 760, 40)
