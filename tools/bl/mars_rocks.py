"""Loose stones of Mars: eight shapes, four levels of detail, lying on their broad side. Run: Blender -b --factory-startup --python tools/bl/mars_rocks.py [-- out.bin]
A stone is a lump cut by planes: a few big ones give the form, many small ones knock off its corners, flat scales break its faces. The hard edges are then worn. Writes assets/sets/mars_rocks.bin (gzip):
u32 header length, JSON, then per shape and level int16 x y z / 16000, int8 normal (octahedron) in two bytes, u16 triangles. Unit size, y up, 0 at the lowest point."""
import bpy, sys, os, gzip, json, struct, numpy as np
from mathutils import noise, Vector
OUT = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else os.path.dirname(os.path.abspath(__file__)) + '/../../assets/sets/mars_rocks.bin'; LV = (4200, 800, 180, 28)
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=8, radius=1.); base = bpy.context.object.data; D = np.empty(len(base.vertices) * 3); base.vertices.foreach_get('co', D); D = D.reshape(-1, 3); D /= np.linalg.norm(D, axis=1)[:, None]; print(len(D), len(base.polygons), flush=True)
unit = lambda v: v / np.linalg.norm(v, axis=-1, keepdims=True)
def fbm(P, o, seed): return np.array([noise.fractal(Vector(p) + Vector((seed * 7.3, seed * 1.7, 0)), 1., 2., o) for p in P])
def scales(P, n, tilt, r, k=4):
    """flat faces meeting in ridges, on any surface"""
    S = unit(r.normal(0, 1, (n, 3))) * np.linalg.norm(P, axis=1).mean(); s = 1.9 / np.sqrt(n); a, g = r.normal(0, tilt * s * .35, n), r.normal(0, tilt, (n, 3)); h = np.empty(len(P))
    for i in range(0, len(P), 20000): d = P[i:i + 20000, None] - S[None]; h[i:i + 20000] = (a + (d * g).sum(-1) - tilt * 1.3 * np.linalg.norm(d, axis=-1)).max(1)
    return h - h.mean()
#            size x y z       planes chips wear  scales  rough
KINDS = [((1, .84, .74), 9, 26, 70, .10, .020), ((1, .72, .60), 7, 40, 60, .12, .016), ((1, .66, .80), 8, 22, 80, .10, .018), ((1.05, .84, .24), 6, 30, 80, .07, .014), ((1, .70, .20), 5, 34, 90, .06, .012), ((1, .80, .62), 6, 48, 34, .08, .022), ((1, .82, .58), 14, 60, 18, .05, .024), ((.92, .74, .92), 8, 34, 60, .12, .020)]
rec, head = bytearray(), []
for i, (sc, cuts, chips, wear, scal, rough) in enumerate(KINDS):
    r = np.random.default_rng(700 + i); sc = np.array(sc); n = unit(r.normal(0, 1, (cuts, 3)) * (1, 1, .35 if sc[2] < .4 else .8)); d = r.uniform(.60, .90, cuts); n = np.vstack([n, [(.05, .03, -1.)], unit(np.array([(r.normal(0, .22), r.normal(0, .22), 1.)]))]); d = np.concatenate([d, [r.uniform(.42, .55), r.uniform(.60, .80)]]); n = unit(n)
    t = np.full(len(D), 1.12); sm = lambda t, q, k: (lambda h: q * (1 - h) + t * h - (4 / k) * h * (1 - h) * .5)(np.clip(.5 + .5 * (q - t) * k / 4, 0, 1))
    for a, b in zip(n, d): c = D @ a; t = sm(t, np.where(c > .06, b / np.maximum(c, .06), 9), wear * 1.6)
    for _ in range(chips): a = unit(r.normal(0, 1, 3)); c = D @ a; reach = (t * c).max(); t = sm(t, np.where(c > .06, (reach - r.exponential(.045)) / np.maximum(c, .06), 9), wear * 2.2)      # corners knocked off
    P = D * t[:, None]; f = scales(P, 26, scal, r) * .55 + scales(P, 260, scal * 1.3, r) * .55 + scales(P, 1500, scal * 1.3, r) * .5; f += fbm(P * 1.7, 3, i) * rough + fbm(P * 9, 4, i + 40) * rough * .45; P = (P + D * f[:, None]) * sc; P /= np.abs(P[:, :2]).max(); P[:, 2] -= P[:, 2].min()
    me = base.copy(); me.vertices.foreach_set('co', P.astype('f4').ravel()); me.update(); lv = []
    fine_T = np.empty(len(me.polygons) * 3, 'i4'); me.polygons.foreach_get('vertices', fine_T); fine_T = fine_T.reshape(-1, 3)
    for l, tris in enumerate(LV):
        o = bpy.data.objects.new('r', me); bpy.context.collection.objects.link(o); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = tris / len(me.polygons); dg = bpy.context.evaluated_depsgraph_get(); dg.update(); e = o.evaluated_get(dg).to_mesh(); e.calc_loop_triangles(); p = np.empty(len(e.vertices) * 3, 'f4'); e.vertices.foreach_get('co', p); p = p.reshape(-1, 3); T = np.empty(len(e.loop_triangles) * 3, 'i4'); e.loop_triangles.foreach_get('vertices', T); T = T.reshape(-1, 3); bpy.data.objects.remove(o)
        fn = np.cross(p[T[:, 1]] - p[T[:, 0]], p[T[:, 2]] - p[T[:, 0]]); ar = np.linalg.norm(fn, axis=1); fu = fn / (ar[:, None] + 1e-9); lim = np.cos(np.radians((26, 24, 22, 20)[l])); by = [[] for _ in p]
        for q, tt in enumerate(T):
            for v in tt: by[v].append(q)
        V, N, X, key = [], [], np.empty_like(T), {}
        for q, tt in enumerate(T):                                              # faces that meet softly share a normal, sharp edges stay sharp
            for c, v in enumerate(tt):
                g = [w for w in by[v] if fu[w] @ fu[q] > lim]; nn = fn[g].sum(0); nn /= np.linalg.norm(nn) + 1e-9; k = (int(v), *np.round(nn * 40).astype(int)); 
                if k not in key: key[k] = len(V); V.append(p[v]); N.append(nn)
                X[q, c] = key[k]
        V, N = np.array(V), np.array(N); V = V[:, [0, 2, 1]] * (1, 1, -1); N = N[:, [0, 2, 1]] * (1, 1, -1); b = N / (np.abs(N).sum(1)[:, None] + 1e-6); ox, oz = b[:, 0], b[:, 2]; neg = b[:, 1] < 0; ox, oz = np.where(neg, (1 - np.abs(oz)) * np.where(ox >= 0, 1, -1), ox), np.where(neg, (1 - np.abs(ox)) * np.where(oz >= 0, 1, -1), oz)
        rec += (V * 16000).round().clip(-32767, 32767).astype('<i2').T.tobytes() + (np.stack([ox, oz]) * 127).round().astype('i1').tobytes() + X.astype('<u2').tobytes(); lv.append([len(V), len(X)])
    head.append(lv); print(i, lv, 'height', round(float(P[:, 2].max()), 2), flush=True)
J = json.dumps(head).encode(); J += b' ' * (-len(J) % 4); z = gzip.compress(struct.pack('<I', len(J)) + J + bytes(rec), 9); open(OUT, 'wb').write(z); print('MB', len(z) / 1e6)
