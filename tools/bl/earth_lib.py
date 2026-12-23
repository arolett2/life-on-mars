"""Fast mesh accumulator for the Earth sets: everything is collected per (material, class, lightmap scale) in plain lists,
then turned into a few Blender objects. Z up, metres. Used by earth_hall.py, earth_ext.py, earth_pad.py."""
import sys; sys.path.insert(0, '/root/w/game/tools/bl')
from kit import *
import random
V = Vector
def rotm(rot): return Euler([math.radians(a) for a in rot]).to_matrix()

class Build:
    def __init__(s, prefix): s.p = prefix; s.g = {}
    def add(s, mat_, verts, faces, cls='', lm=1.0, uvs=None):
        g = s.g.setdefault((mat_, cls, lm), ([], [], [])); n = len(g[0]); verts = [tuple(v) for v in verts]
        if lm == 0 and cls == 'NC_': # two-sided leaves and cloth: the back faces get their own vertices, or smooth normals cancel out and shade black
            seen = set(); nv = len(verts); F2 = []
            for f in faces: k = frozenset(f); F2.append(tuple(a + nv for a in f) if k in seen else f); seen.add(k)
            if any(max(f) >= nv for f in F2): verts = verts + verts; faces = F2
        g[0].extend(verts)
        for i, f in enumerate(faces): g[1].append(tuple(a + n for a in f)); g[2].append(uvs[i] if uvs else None)
    # --- solids
    def box(s, m, size, loc, rot=None, ch=.01, cls='', lm=1.0, taper=1.0, R=None):
        hx, hy, hz = [a / 2 for a in size]; c = min(ch, min(hx, hy, hz) * .45); R = R or (rotm(rot) if rot else None); L = V(loc); vs = []; idx = {}
        if c <= 0:
            for x in (-1, 1):
                for y in (-1, 1):
                    for z in (-1, 1): k = taper if z > 0 else 1; vs.append(V((x * hx * k, y * hy * k, z * hz)))
            F = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
        else:
            for x in (-1, 1):
                for y in (-1, 1):
                    for z in (-1, 1):
                        k = taper if z > 0 else 1
                        for a in range(3):  # vertex lying on the face of axis a
                            p = [hx - c, hy - c, hz - c]; p[a] += c; idx[(x, y, z, a)] = len(vs); vs.append(V((x * p[0] * k, y * p[1] * k, z * p[2])))
            F = []
            for a in range(3):
                b, d = (a + 1) % 3, (a + 2) % 3
                for sg in (-1, 1):
                    q = []
                    for u, w in ((-1, -1), (1, -1), (1, 1), (-1, 1)): t = [0, 0, 0]; t[a] = sg; t[b] = u; t[d] = w; q.append(idx[(*t, a)])
                    F.append(tuple(q if sg > 0 else q[::-1]))
                for u in (-1, 1):       # edges parallel to a, between faces b and d
                    for w in (-1, 1):
                        t0 = [0, 0, 0]; t1 = [0, 0, 0]; t0[a] = -1; t1[a] = 1; t0[b] = t1[b] = u; t0[d] = t1[d] = w
                        q = [idx[(*t0, b)], idx[(*t1, b)], idx[(*t1, d)], idx[(*t0, d)]]; F.append(tuple(q if u * w < 0 else q[::-1]))
            for x in (-1, 1):
                for y in (-1, 1):
                    for z in (-1, 1): q = [idx[(x, y, z, i)] for i in range(3)]; F.append(tuple(q if x * y * z > 0 else q[::-1]))
        s.add(m, [(R @ v if R else v) + L for v in vs], F, cls, lm)
    def bx(s, m, a, b, **k):  # min / max corners
        s.box(m, [abs(q - p) for p, q in zip(a, b)], [(p + q) / 2 for p, q in zip(a, b)], **k)
    def _frame(s, a, b, up=(0, 0, 1)):
        a, b = V(a), V(b); z = (b - a).normalized(); u = V(up)
        if abs(z.dot(u)) > .98: u = V((0, 1, 0))
        x = u.cross(z).normalized(); y = z.cross(x); return Matrix((x, y, z)).transposed(), (b - a).length, (a + b) / 2
    def beam(s, m, a, b, w, h=None, kind='box', t=.02, up=(0, 0, 1), cls='NC_', lm=1.0, ch=0):
        R, L, c = s._frame(a, b, up); h = h or w
        if kind == 'box': s.box(m, (w, h, L), c, R=R, ch=ch, cls=cls, lm=lm)
        elif kind == 'I':
            for sg in (-1, 1): s.box(m, (w, t, L), c + R @ V((0, sg * (h / 2 - t / 2), 0)), R=R, ch=0, cls=cls, lm=lm)
            s.box(m, (t, h - 2 * t, L), c, R=R, ch=0, cls=cls, lm=lm)
        elif kind == 'L':
            s.box(m, (w, t, L), c + R @ V((0, -h / 2, 0)), R=R, ch=0, cls=cls, lm=lm); s.box(m, (t, h, L), c + R @ V((-w / 2, 0, 0)), R=R, ch=0, cls=cls, lm=lm)
    def tube(s, m, a, b, r, seg=10, r2=None, caps=True, cls='NC_', lm=1.0):
        R, L, c = s._frame(a, b); a, b = V(a), V(b); r2 = r if r2 is None else r2; vs = []; F = []; U = []
        for p, q in ((a, r), (b, r2)):
            for i in range(seg): t = 2 * math.pi * i / seg; vs.append(p + R @ V((math.cos(t) * q, math.sin(t) * q, 0)))
        w = 2 * math.pi * r / seg
        for i in range(seg): j = (i + 1) % seg; F.append((i, j, j + seg, i + seg)); U.append(((i * w, 0), (i * w + w, 0), (i * w + w, L), (i * w, L)))
        if caps:
            F += [tuple(range(seg))[::-1], tuple(range(seg, 2 * seg))]; U += [None, None]
        s.add(m, vs, F, cls, lm, U)
    def cyl(s, m, r, h, loc, seg=24, r2=None, ch=.004, cls='', lm=1.0):  # upright, base at loc, chamfered
        r2 = r if r2 is None else r2; c = min(ch, h * .4, r * .4); s.lathe(m, [(0, 0), (r - c, 0), (r, c), (r2, h - c), (r2 - c, h), (0, h)], loc, seg, cls=cls, lm=lm)
    def lathe(s, m, prof, loc=(0, 0, 0), seg=32, a0=0, a1=360, cls='', lm=1.0, R=None, flip=False):
        full = abs(a1 - a0) >= 359.9; n = seg if full else seg + 1; L = V(loc); vs = []; F = []; U = []; k = len(prof); run = [0]
        for i in range(1, k): run.append(run[-1] + math.hypot(prof[i][0] - prof[i - 1][0], prof[i][1] - prof[i - 1][1]))
        rm = max(p[0] for p in prof); step = math.radians(a1 - a0) / seg
        for i in range(n):
            t = math.radians(a0) + step * i
            for r, z in prof: p = V((r * math.cos(t), r * math.sin(t), z)); vs.append((R @ p if R else p) + L)
        for i in range(seg):
            for j in range(k - 1):
                a, b = i * k + j, ((i + 1) % n) * k + j; u0, u1 = i * step * rm, (i + 1) * step * rm; f = (a, b, b + 1, a + 1); u = ((u0, run[j]), (u1, run[j]), (u1, run[j + 1]), (u0, run[j + 1]))
                if prof[j][0] < 1e-6: f = (a, b + 1, a + 1); u = (u[0], u[2], u[3])
                elif prof[j + 1][0] < 1e-6: f = (a, b, a + 1); u = (u[0], u[1], u[3])
                F.append(f[::-1] if flip else f); U.append(u[::-1] if flip else u)
        s.add(m, vs, F, cls, lm, U)
    def sphere(s, m, r, loc, seg=20, sc=(1, 1, 1), cls='NC_', lm=1.0, R=None):
        n = seg // 2; D = Matrix.Diagonal(sc); D = (R @ D) if R else D; s.lathe(m, [(r * math.sin(math.pi * i / n) if 0 < i < n else 0, -r * math.cos(math.pi * i / n)) for i in range(n + 1)], loc, seg, cls=cls, lm=lm, R=D)
    def capsule(s, m, a, b, r, r2=None, seg=14, cls='NC_', lm=1.0):
        r2 = r if r2 is None else r2; R, L, c = s._frame(a, b); P = [(r * math.cos(t), r * math.sin(t)) for t in [-math.pi / 2 + i * math.pi / 8 for i in range(5)]]; P[0] = (0, -r)
        Q = [(r2 * math.cos(t), L + r2 * math.sin(t)) for t in [i * math.pi / 8 for i in range(5)]]; Q[-1] = (0, L + r2); s.lathe(m, P + Q, a, seg, cls=cls, lm=lm, R=R)
    def pipe(s, m, pts, r, seg=8, bend=.12, cls='NC_', lm=1.0):
        P = [V(p) for p in pts]; path = [P[0]]
        for i in range(1, len(P) - 1):
            a, b, c = P[i - 1], P[i], P[i + 1]; d1, d2 = a - b, c - b; k = min(bend, d1.length * .45, d2.length * .45); e0, e1 = b + d1.normalized() * k, b + d2.normalized() * k
            path += [e0.lerp(b, t).lerp(b.lerp(e1, t), t) for t in (0, .33, .67, 1)]
        path.append(P[-1]); vs = []; F = []; U = []; N = (path[1] - path[0]).normalized().orthogonal().normalized(); w = 2 * math.pi * r / seg; run = 0; rr = []
        for i, p in enumerate(path):
            T = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized(); N = (N - T * N.dot(T)).normalized(); Bn = T.cross(N); run += (p - path[i - 1]).length if i else 0; rr.append(run)
            vs += [p + (N * math.cos(2 * math.pi * k / seg) + Bn * math.sin(2 * math.pi * k / seg)) * r for k in range(seg)]
        for i in range(len(path) - 1):
            for k in range(seg): a, b = i * seg + k, i * seg + (k + 1) % seg; F.append((a, b, b + seg, a + seg)); U.append(((k * w, rr[i]), (k * w + w, rr[i]), (k * w + w, rr[i + 1]), (k * w, rr[i + 1])))
        F += [tuple(range(seg))[::-1], tuple((len(path) - 1) * seg + k for k in range(seg))]; U += [None, None]; s.add(m, vs, F, cls, lm, U)
    def cable(s, m, a, b, sag, r, n=10, seg=5, cls='NC_', lm=1.0): a, b = V(a), V(b); s.pipe(m, [a.lerp(b, i / n) - V((0, 0, sag * 4 * (i / n) * (1 - i / n))) for i in range(n + 1)], r, seg, .01, cls, lm)
    def prism(s, m, outline, h, loc=(0, 0, 0), R=None, cls='', lm=1.0):  # convex-ish outline, ccw, extruded +z
        n = len(outline); vs = [V((x, y, 0)) for x, y in outline] + [V((x, y, h)) for x, y in outline]; L = V(loc)
        s.add(m, [(R @ v if R else v) + L for v in vs], [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)], cls, lm)
    def ring(s, m, r0, r1, z, loc=(0, 0, 0), seg=64, a0=0, a1=360, h=.003, cls='NC_', lm=1.0): s.lathe(m, [(r1, z), (r1, z + h), (r0, z + h), (r0, z)], loc, seg, a0, a1, cls, lm)
    # wall along x or y with rectangular holes [(u0,u1,z0,z1)]; a,b corners min/max of the full wall
    def wall(s, m, a, b, holes=(), lm=1.0, ch=.012, cls=''):
        ax = 0 if (b[0] - a[0]) > (b[1] - a[1]) else 1; us = sorted({a[ax], b[ax], *[h[0] for h in holes], *[h[1] for h in holes]})
        for u0, u1 in zip(us, us[1:]):
            zz = sorted([(h[2], h[3]) for h in holes if h[0] <= u0 + 1e-6 and h[1] >= u1 - 1e-6]); z = a[2]; sp = []
            for h0, h1 in zz:
                if h0 > z + 1e-4: sp.append((z, h0))
                z = h1
            if z < b[2] - 1e-4: sp.append((z, b[2]))
            for z0, z1 in sp:
                p, q = list(a), list(b); p[ax], q[ax], p[2], q[2] = u0, u1, z0, z1; s.bx(m, p, q, ch=0, lm=lm, cls=cls)
    def rail(s, m, pts, h=1.05, n=2, r=.022, gap=1.5, lm=1.0, toe=None):  # handrail with posts, plus a thin collider
        for a, b in zip(pts, pts[1:]):
            a, b = V(a), V(b); L = (b - a).length; k = max(1, round(L / gap))
            for i in range(k + 1): p = a.lerp(b, i / k); s.tube(m, p, p + V((0, 0, h)), r, 8, lm=lm); 
            for j in range(n): z = V((0, 0, h * (j + 1) / n)); s.tube(m, a + z, b + z, r, 8, lm=lm)
            if toe: s.beam(toe, a + V((0, 0, .07)), b + V((0, 0, .07)), .012, .14, lm=lm)
            s.beam('plaster', a + V((0, 0, .6)), b + V((0, 0, .6)), .05, 1.2, cls='COL_')
    def finish(s):
        out = []
        for i, ((m, cls, lm), (v, f, u)) in enumerate(s.g.items()):
            me = bpy.data.meshes.new('m'); me.from_pydata(v, [], f); me.update(); o = link(bpy.data.objects.new(f'{cls}{s.p}_{i}', me)); me.materials.append(mat(m)); out.append(o)
            if cls == 'COL_': continue
            me.polygons.foreach_set('use_smooth', [True] * len(f)); me.set_sharp_from_angle(angle=math.radians(38))
            n = len(me.polygons); N = np.empty(n * 3); me.polygons.foreach_get('normal', N); N = N.reshape(-1, 3); tot = np.empty(n, int); me.polygons.foreach_get('loop_total', tot); vi = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', vi)
            C = np.array(v)[vi]; NN = np.repeat(N, tot, 0); ax = np.abs(NN).argmax(1); uv = np.where((ax == 2)[:, None], C[:, :2], np.where((ax == 0)[:, None], np.stack([C[:, 1] * np.where(NN[:, 0] > 0, 1, -1), C[:, 2]], 1), np.stack([-C[:, 0] * np.where(NN[:, 1] > 0, 1, -1), C[:, 2]], 1)))
            st = np.concatenate([[0], np.cumsum(tot)])
            for k, q in enumerate(u):
                if q: uv[st[k]:st[k + 1]] = q
            me.uv_layers.new(name='UVMap').data.foreach_set('uv', uv.ravel())
            if lm == 0: o['nolm'] = 1
            else: o['lmscale'] = lm
        s.g = {}; return out

SUN_AZ, SUN_EL = 28, 3.4   # degrees east of north, above the horizon; keep in step with SUN in src/scenes/earth.js
DUSK_AZ = -33
def sundir(az, el): az, el = math.radians(az), math.radians(el); return V((math.sin(az) * math.cos(el), math.cos(az) * math.cos(el), math.sin(el)))
SUN = sundir(SUN_AZ, SUN_EL)
def _ramp(stops, strength):
    """world sky graded by elevation, plus a warm glow round the sun's azimuth"""
    nt = bpy.context.scene.world.node_tree; bg = nt.nodes['Background']
    for n in [n for n in nt.nodes if n.name.startswith('EV')]: nt.nodes.remove(n)
    def nn(t, k): n = nt.nodes.new(t); n.name = 'EV' + k; return n
    tc, sp, r = nn('ShaderNodeTexCoord', 'c'), nn('ShaderNodeSeparateXYZ', 's'), nn('ShaderNodeValToRGB', 'r'); nt.links.new(tc.outputs['Generated'], sp.inputs[0]); nt.links.new(sp.outputs[2], r.inputs[0]); e = r.color_ramp.elements
    e[0].position, e[0].color = stops[0][0], (*stops[0][1], 1); e[1].position, e[1].color = stops[-1][0], (*stops[-1][1], 1)
    for p, c in stops[1:-1]: x = e.new(p); x.color = (*c, 1)
    return nt, bg, tc, r, nn, strength
def _glow(pack, d, col, power):
    nt, bg, tc, r, nn, strength = pack; dot = nn('ShaderNodeVectorMath', 'd'); dot.operation = 'DOT_PRODUCT'; dot.inputs[1].default_value = d; nt.links.new(tc.outputs['Generated'], dot.inputs[0])
    cl = nn('ShaderNodeMath', 'm'); cl.operation = 'MAXIMUM'; cl.inputs[1].default_value = 0; nt.links.new(dot.outputs['Value'], cl.inputs[0]); pw = nn('ShaderNodeMath', 'p'); pw.operation = 'POWER'; pw.inputs[1].default_value = power; nt.links.new(cl.outputs[0], pw.inputs[0])
    mx = nn('ShaderNodeVectorMath', 'x'); mx.operation = 'SCALE'; mx.inputs[0].default_value = col; nt.links.new(pw.outputs[0], mx.inputs['Scale']); ad = nn('ShaderNodeVectorMath', 'a'); ad.operation = 'ADD'; nt.links.new(r.outputs[0], ad.inputs[0]); nt.links.new(mx.outputs[0], ad.inputs[1]); nt.links.new(ad.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = strength
def _sun(d, power, col):
    for o in [o for o in bpy.context.scene.objects if o.type == 'LIGHT' and o.data.type == 'SUN']: bpy.data.objects.remove(o)
    if not power: return
    o = light('SUN', (0, 0, 50), power, col, size=.6); o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
def dawn(sun=3.6, sky_=1.0):
    """bake lighting: sun just up, rose and gold low down, clear blue overhead"""
    _sun(SUN, sun, (1, .60, .32)); _glow(_ramp([(0, (.27, .27, .32)), (.10, (.26, .30, .40)), (.3, (.20, .28, .44)), (.8, (.12, .19, .36))], sky_ * 1.5), SUN, (.55, .30, .14), 18)
def dusk(sky_=.30):
    """homecoming, twenty minutes after sunset: deep blue above, an ember band low in the window; the lamps do the work"""
    _sun(None, 0, None); _glow(_ramp([(0, (.26, .17, .17)), (.08, (.24, .18, .21)), (.22, (.12, .15, .26)), (.8, (.045, .080, .19))], sky_), sundir(DUSK_AZ, 0), (1.1, .42, .18), 9)

# kit.bake packs with a FRACTION margin, which collapses to nothing with tens of thousands of islands: use a fixed margin instead,
# and leave fine clutter to the reflection probe.
import inspect, kit as _kit
from kit import _transparent, _finish
_src = inspect.getsource(_kit.bake); assert "margin_method='FRACTION', margin=(margin / size)" in _src
exec(compile(_src.replace("margin_method='FRACTION', margin=(margin / size)", "margin_method='ADD', margin=(1.5 / size)").replace('def bake(', 'def bake_fixed('), 'earth_bake', 'exec'), globals())
# Long bakes in short commands. Every run rebuilds the set and the atlas layout (both are deterministic), then does one thing:
#   pass:<zone>:<k>  one noisy pass, kept in WORK      finish  average the passes, denoise, write the .webp files and export      keep  export with the lightmaps already on disk
WORK = '/root/w/scratch/earth_lm'; import os, json as _json; os.makedirs(WORK, exist_ok=True)
_uv = _src[:_src.index("    img = bpy.data.images.new(")].replace('def bake(', 'def _layout(').replace("margin_method='FRACTION', margin=(margin / size)", "margin_method='ADD', margin=(1.5 / size)") + "    return objs\n"
exec(compile(_uv, 'earth_layout', 'exec'), globals())
_i0 = _src.index("    img = bpy.data.images.new("); _i1 = _src.index("    rgb = denoise("); exec(compile("def _raw(zone, objs, size, samples, indirect_only, margin=4, bounces=5):\n    t = time.time(); s = bpy.context.scene; keep = []\n    bpy.ops.object.select_all(action='DESELECT')\n    for o in objs: o.select_set(True); o.data.uv_layers.active = o.data.uv_layers['LM']\n    bpy.context.view_layer.objects.active = objs[0]\n" + _src[_i0:_i1] + "    for nt, n in keep: nt.nodes.remove(n)\n    bpy.data.images.remove(img); print(f'[pass] {zone} {samples} spp {time.time() - t:.0f}s', flush=True); return A[..., :3]\n", 'earth_raw', 'exec'), globals())
def _smooth(A, objs, narrow=44, along=12, across=3):
    """the denoiser takes narrow charts (columns, beams, mullions) for texture and keeps their noise: average those along their length, inside their own outline only"""
    from PIL import Image, ImageDraw; from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    n = A.shape[0]; im = Image.new('I', (n, n), 0); dr = ImageDraw.Draw(im); nid = 0; box = {}
    for o in objs:
        me = o.data; L = len(me.loops); uv = np.empty(L * 2, np.float32); me.uv_layers['LM'].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); q = np.round(uv * n * 8).astype(np.int64); _, inv = np.unique(q[:, 0] * 10000019 + q[:, 1], return_inverse=True); P = len(me.polygons)
        st = np.empty(P, int); tot = np.empty(P, int); me.polygons.foreach_get('loop_start', st); me.polygons.foreach_get('loop_total', tot); own = np.repeat(np.arange(P), tot); li = np.concatenate([np.arange(a, a + b) for a, b in zip(st, tot)]) if P else []; K = inv.max() + 1
        lab = connected_components(coo_matrix((np.ones(L), (own, inv[li] + P)), shape=(P + K, P + K)), directed=False)[1][:P]; px = uv * n; px[:, 1] = n - px[:, 1]
        for i in range(P):
            k = nid + int(lab[i]) + 1; w = px[st[i]:st[i] + tot[i]]; dr.polygon([(float(a) - .5, float(b) - .5) for a, b in w], fill=k); b = box.setdefault(k, [1e9, 1e9, -1e9, -1e9]); b[0] = min(b[0], w[:, 0].min()); b[1] = min(b[1], w[:, 1].min()); b[2] = max(b[2], w[:, 0].max()); b[3] = max(b[3], w[:, 1].max())
        nid += int(lab.max()) + 1 if P else 0
    I = np.array(im)[::-1].astype(np.int32); cls = np.zeros(nid + 1, np.int8)
    for k, b in box.items():
        w, h = b[2] - b[0], b[3] - b[1]; cls[k] = 0 if min(w, h) > narrow else 1 if w >= h * 1.6 else 2 if h >= w * 1.6 else 3
    src = I.copy(); J = I.copy()
    for _ in range(2):
        for ax, d in ((0, 1), (0, -1), (1, 1), (1, -1)): r = np.roll(J, d, ax); J = np.where(J == 0, r, J)
    cap = np.ones(nid + 1) * 1e9; lum = A.mean(2); order = np.argsort(src.ravel(), kind='stable'); ids = src.ravel()[order]; v = lum.ravel()[order]; cut = np.flatnonzero(np.diff(ids)) + 1
    for a, b in zip(np.r_[0, cut], np.r_[cut, len(ids)]): cap[ids[a]] = 5 * np.median(v[a:b]) + .02
    B = A * np.minimum(1, cap[src] / np.maximum(lum, 1e-6))[..., None]; out = A.copy()
    for c, (rx, ry) in {1: (along, across), 2: (across, along), 3: (6, 6)}.items():
        hit = np.argwhere(cls[J] == c); y, x = hit[:, 0], hit[:, 1]; me_ = J[y, x]; keep = me_ > 0; y, x, me_ = y[keep], x[keep], me_[keep]; S = np.zeros((len(y), 3)); W = np.zeros(len(y))
        for dy in range(-ry, ry + 1):
            for dx in range(-rx, rx + 1):
                yy, xx = np.clip(y + dy, 0, n - 1), np.clip(x + dx, 0, n - 1); w = (src[yy, xx] == me_) * math.exp(-2.2 * ((dx / rx) ** 2 + (dy / ry) ** 2)); S += B[yy, xx] * w[:, None]; W += w
        g = W > 0; out[y[g], x[g]] = S[g] / W[g][:, None]
    print(f'[smooth] {nid} charts, narrow texels {(cls[J] > 0).mean():.2f}', flush=True); return out.astype(np.float32)
def _write(zone, A):
    rgb = denoise(np.ascontiguousarray(np.nan_to_num(A))); rng = float(max(np.percentile(rgb, 99.7), 1e-3)); from PIL import Image; v = np.clip(rgb / rng, 0, 1); v = np.where(v <= .0031308, v * 12.92, 1.055 * v ** (1 / 2.4) - .055) * 255 + (np.random.rand(*A.shape[:2], 1) - .5)
    Image.fromarray(np.clip(v + .5, 0, 255).astype(np.uint8)[::-1]).save(f'{SETS}/{zone}_lm.webp', quality=92, method=4); return rng
def staged(sets, name):
    """sets: {zone: (objs, size, samples, bounces, lighting fn, indirect_only, base zone or None)}"""
    mode = next((a for a in sys.argv[1:] if a.startswith('pass:') or a in ('finish', 'keep')), 'keep'); f = f'{WORK}/{name}.json'; R = _json.load(open(f)) if os.path.exists(f) else {}; t = time.time()
    for z, (objs, size, spp, bn, light_, ind, base) in sets.items():
        if base is None: objs = _layout(z, objs, size=size); sets[z] = (objs, *sets[z][1:])
        else: objs = sets[base][0]
    print(f'[layout] {time.time() - t:.0f}s', flush=True)
    if mode.startswith('pass:'):
        _, z, k = mode.split(':'); objs, size, spp, bn, light_, ind, base = sets[z]; objs = sets[base][0] if base else objs; light_(); bpy.context.scene.cycles.seed = int(k) * 77 + 3; A = _raw(z, objs, size, spp, ind, bounces=bn); np.save(f'{WORK}/{z}_{k}.npy', A.astype(np.float16)); raise SystemExit
    for z, (objs, size, spp, bn, light_, ind, base) in sets.items():
        if mode == 'finish':
            P = [np.load(f'{WORK}/{q}').astype(np.float32) for q in sorted(os.listdir(WORK)) if re.match(re.escape(z) + r'_\d+\.npy$', q)]; P = [p for p in P if p.shape[0] == size]
            if P: R[z] = _write(z, _smooth(sum(P) / len(P), objs if base is None else sets[base][0])); print(f'[finish] {z}: {len(P)} passes, range {R[z]:.3f}')
        if base is None: ZONES.append((z, {o.name for o in objs}, f'{z}_lm.webp', R[z]))
        else: marker('lmset_%s_%d' % (z, round(R[z] * 10000)), (0, 0, 0))
    _json.dump(R, open(f, 'w'))
import re
def bakeable(objs, small=.0035):
    out = []
    for o in objs:
        if o.get('nolm') or o.name.startswith('COL_') or _kit._transparent(o): continue
        me = o.data; me.calc_loop_triangles(); a = sum(p.area for p in me.polygons)
        if a / max(1, len(me.loop_triangles)) < small or a < .3: o['nolm'] = 1; continue
        out.append(o)
    print('bakeable', len(out), 'of', len(objs), 'tris', sum(len(o.data.loop_triangles) for o in out), 'area', round(sum(p.area for o in out for p in o.data.polygons))); return out
CAST = {'1': (.30, .30, .295), '2': (.345, .347, .345), '3': (.24, .31, .29), '4': (.35, .352, .35), '5': (.59, .60, .59), '6': (.30, .295, .285)}   # mean tones of src/scenes/earth/surfaces.js, so the bake bounces what the game shows
def cast_albedo():
    for m in bpy.data.materials:
        q = re.search(r'[~,]k=(\d)', m.name)
        if q and q[1] in CAST and m.node_tree: m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*CAST[q[1]], 1)
