"""Blender: thins the surface of a cliff to three numbers of triangles (called by mars_cliffs.py)."""
import bpy, sys, numpy as np
for a in sys.argv[sys.argv.index('--') + 1:]:
    d = np.load(a + 'in.npz'); P, T = d['P'], d['T']; o = {}
    me = bpy.data.meshes.new('c'); me.vertices.add(len(P)); me.vertices.foreach_set('co', P.ravel()); me.loops.add(len(T) * 3); me.loops.foreach_set('vertex_index', T.ravel()); me.polygons.add(len(T)); me.polygons.foreach_set('loop_start', np.arange(0, len(T) * 3, 3)); me.update(calc_edges=True)
    ob = bpy.data.objects.new('c', me); bpy.context.collection.objects.link(ob); m = ob.modifiers.new('d', 'DECIMATE')
    for l, n in enumerate(d['tr']):
        m.ratio = min(1., float(n) / len(T)); dg = bpy.context.evaluated_depsgraph_get(); dg.update(); e = ob.evaluated_get(dg).to_mesh(); e.calc_loop_triangles(); p = np.empty(len(e.vertices) * 3, 'f4'); e.vertices.foreach_get('co', p); t = np.empty(len(e.loop_triangles) * 3, 'i4'); e.loop_triangles.foreach_get('vertices', t); o[f'P{l}'] = p.reshape(-1, 3); o[f'T{l}'] = t.reshape(-1, 3); ob.evaluated_get(dg).to_mesh_clear()
    np.savez(a + 'thin.npz', **o); bpy.data.objects.remove(ob)
