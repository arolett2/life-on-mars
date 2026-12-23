"""Lamps of a set, read from its own build script, for relight.py. The set is built (geometry only, nothing baked, nothing written to assets) and every lamp is listed.
   Blender -b -P tools/bl/lights.py -- int_flat out.json
The pictures of the rooms are drawn with PIL, which Blender does not have; here they are blank sheets of the right size, because only the lamps are wanted."""
import sys, os, json, types, faulthandler
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); name, out = sys.argv[sys.argv.index('--') + 1:][:2]; sys.argv = [name] + (['4096', '1'] if name == 'city' else [])
class Im:
    def __init__(s, w, h, mode='RGB'): s.size = (int(w), int(h)); s.width, s.height = s.size; s.mode = mode
    @property
    def __array_interface__(s): s._a = np.zeros((s.height, s.width, 3), np.uint8) if s.mode == 'RGB' else np.zeros((s.height, s.width), np.float32 if s.mode == 'F' else np.uint8); return s._a.__array_interface__
    def resize(s, z, *a, **k): return Im(*z, s.mode)
    def convert(s, m='RGB', *a): return Im(*s.size, m)
    def copy(s): return s
    def crop(s, b): return Im(b[2] - b[0], b[3] - b[1], s.mode)
    def rotate(s, a, expand=False, **k): return Im(s.height, s.width, s.mode) if expand and round(a) % 180 == 90 else s
    def paste(s, *a, **k): pass
    def save(s, *a, **k): pass
    def filter(s, *a): return s
    def getpixel(s, p): return (128, 128, 128)
    def transpose(s, *a): return s
class Draw:
    def textlength(s, t, font=None, **k): return len(t) * getattr(font, 'size', 10) * .55
    def textbbox(s, xy, t, font=None, **k): w = s.textlength(t, font); return (xy[0], xy[1], xy[0] + w, xy[1] + getattr(font, 'size', 10))
    def __getattr__(s, k): return lambda *a, **q: None
class Any:
    def __getattr__(s, k): return lambda *a, **q: Any()
    def __call__(s, *a, **k): return Any()
def fromarray(a, *q): return Im(a.shape[1], a.shape[0], 'RGB' if a.ndim == 3 else 'F' if a.dtype.kind == 'f' else 'L')
P = types.ModuleType('PIL'); I = types.ModuleType('PIL.Image'); I.Image = Im; I.new = lambda m, z, *a: Im(*z, 'RGB' if m == 'RGBA' else m); I.fromarray = fromarray; I.BICUBIC = I.LANCZOS = I.BILINEAR = I.NEAREST = 0; I.open = lambda *a: Im(2048, 1024)
D = types.ModuleType('PIL.ImageDraw'); D.Draw = lambda *a: Draw(); F = types.ModuleType('PIL.ImageFont'); F.truetype = lambda f, s, *a: types.SimpleNamespace(size=s, getlength=lambda t: len(t) * s * .55, getbbox=lambda t, **k: (0, 0, len(t) * s * .55, s))
for n, m in (('Image', I), ('ImageDraw', D), ('ImageFont', F), ('ImageFilter', Any()), ('ImageChops', Any()), ('ImageOps', Any()), ('ImageEnhance', Any())): setattr(P, n, m); sys.modules['PIL.' + n] = m
sys.modules['PIL'] = P
import bpy
def dump(*a, **k):
    bpy.context.view_layer.update(); L = []
    for o in bpy.context.scene.objects:
        if o.type != 'LIGHT': continue
        d = o.data; r = {'kind': d.type, 'power': d.energy, 'color': list(d.color), 'M': [list(q) for q in o.matrix_world]}
        if d.type == 'AREA': r.update(shape=d.shape, size=d.size, size_y=d.size_y)
        elif d.type == 'SUN': r['angle'] = d.angle
        else: r['size'] = d.shadow_soft_size
        if d.type == 'SPOT': r.update(spot=d.spot_size, blend=d.spot_blend)
        L.append(r)
    X = {}; n = 0
    for o in bpy.context.scene.objects: # shells and lit panes that exist only for the bake
        if not o.get('bakeonly'): continue
        me = o.data; me.calc_loop_triangles(); X[f'V{n}'] = np.array([o.matrix_world @ v.co for v in me.vertices], np.float32); X[f'F{n}'] = np.array([t.vertices[:] for t in me.loop_triangles], np.int32); X[f'K{n}'] = np.array([t.material_index for t in me.loop_triangles], np.int32); X[f'M{n}'] = np.array([m.name for m in me.materials]); n += 1
    if n: np.savez(os.path.join(os.path.dirname(os.path.abspath(out)), 'extra.npz'), n=n, **X); print('[lights]', n, 'bake-only meshes')
    b = bpy.context.scene.world.node_tree.nodes.get('Background'); json.dump({'lights': L, 'sky': [list(b.inputs[0].default_value), b.inputs[1].default_value]}, open(out, 'w'), indent=0); print('[lights]', name, len(L), 'lamps ->', out, flush=True); faulthandler.cancel_dump_traceback_later(); raise SystemExit
if name.startswith('int_'): import int_lib; int_lib.finish = dump
src = open(f'{HERE}/{name}.py').read(); g = {'__name__': '__main__', '__file__': f'{HERE}/{name}.py'}
if not name.startswith('int_'): # city: stop where the first light map would start, write its json somewhere harmless
    import kit, tempfile; g['LOM_DUMP'] = dump; kit.SETS = tempfile.mkdtemp(); import city_lib; city_lib._ft = type('Built', (dict,), {'__contains__': lambda s, k: True, '__missing__': lambda s, k: bpy.data.fonts.load('<builtin>')})(); src = src.replace("print(f'[built]", "LOM_DUMP(); print(f'[built]")
exec(compile(src, name, 'exec'), g)
