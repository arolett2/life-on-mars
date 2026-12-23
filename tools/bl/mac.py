"""Runs the set builder of this folder on a Mac with nothing but Blender: import this before earth_lib. The old build machine had its own paths, PIL, pyoidn and gltf-transform;
here the paths follow this file, Blender's own denoiser cleans the lightmaps, Blender writes the .webp, and the .glb is written plain (no meshopt).
  Blender -b --python tools/bl/earth_white.py -- [draft]"""
import bpy, os, sys, types, tempfile
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); GAME = os.path.dirname(os.path.dirname(HERE)); TMP = os.environ.get('LOM_TMP') or tempfile.mkdtemp(prefix='lom_'); os.makedirs(TMP, exist_ok=True); sys.path.insert(0, HERE)

def save_webp(path, v, quality=92):  # v: h x w x 3, bottom row first as Blender keeps it, values 0..1 as they are written
    h, w = v.shape[:2]; im = bpy.data.images.new('out', w, h, alpha=False, float_buffer=False); im.colorspace_settings.name = 'Non-Color'; im.pixels.foreach_set(np.dstack([v, np.ones((h, w))]).astype(np.float32).ravel()); im.update()
    s = bpy.context.scene.render.image_settings; im.file_format = 'WEBP'; im.filepath_raw = path; im.save(quality=quality); bpy.data.images.remove(im); void = s
def denoise(a):  # through the compositor of an empty scene; walls must not blur into each other, so the picture is only cleaned, never enlarged
    h, w = a.shape[:2]; sc = bpy.data.scenes.new('dn'); sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = w, h, 100; sc.use_nodes = True; nt = sc.node_tree; nt.nodes.clear()
    im = bpy.data.images.new('dn_in', w, h, float_buffer=True, alpha=True); im.colorspace_settings.name = 'Non-Color'; im.pixels.foreach_set(np.dstack([a, np.ones((h, w))]).astype(np.float32).ravel()); src = TMP + '/dn_in.exr'; im.file_format = 'OPEN_EXR'; im.filepath_raw = src; im.save()
    im2 = bpy.data.images.load(src); im2.colorspace_settings.name = 'Non-Color'; n = nt.nodes.new('CompositorNodeImage'); n.image = im2; d = nt.nodes.new('CompositorNodeDenoise'); d.use_hdr = True; o = nt.nodes.new('CompositorNodeComposite'); nt.links.new(n.outputs['Image'], d.inputs['Image']); nt.links.new(d.outputs[0], o.inputs[0])
    cam = bpy.data.objects.new('dncam', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam; sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_depth = '32'; sc.view_settings.view_transform = 'Raw'; out = TMP + '/dn_out.exr'; sc.render.filepath = out
    bpy.ops.render.render(write_still=True, scene=sc.name); r = bpy.data.images.load(out); r.colorspace_settings.name = 'Non-Color'; A = np.empty(w * h * 4, np.float32); r.pixels.foreach_get(A); A = A.reshape(h, w, 4)[..., :3].copy()
    for i in (im, im2, r): bpy.data.images.remove(i)
    bpy.data.scenes.remove(sc); return np.maximum(np.nan_to_num(A), 0)

def _module(name, swaps):
    src = open(f'{HERE}/{name}.py').read()
    for a, b in swaps: assert a in src, (name, a[:60]); src = src.replace(a, b)
    m = types.ModuleType(name); m.__file__ = f'{HERE}/{name}.py'; sys.modules[name] = m; m.__dict__['_mac'] = sys.modules[__name__]; m._src_ = src; exec(compile(src, m.__file__, 'exec'), m.__dict__); return m
_pil = "from PIL import Image; f = f'{zone}_lm.webp'"
kit = _module('kit', [("ROOT = '/root/w/game'", f"ROOT = {GAME!r}"), (_pil, "f = f'{zone}_lm.webp'"), ("Image.fromarray(np.clip(v + .5, 0, 255).astype(np.uint8)[::-1]).save(f'{SETS}/{f}', quality=92, method=4)", "_mac.save_webp(f'{SETS}/{f}', np.clip(v + .5, 0, 255) / 255)"),
    ('    try:\n        import pyoidn as O', '    return _mac.denoise(a)\n    try:\n        import pyoidn as O'), ("raw = f'/tmp/{name}_raw.glb'", "raw = f'{_mac.TMP}/{name}_raw.glb'"), ("s.render.threads = 2\n    suns", "s.render.threads = 4\n    suns"),
    ("r = subprocess.run(['/root/w/npm/g/node_modules/.bin/gltf-transform', 'meshopt', raw, out, '--level', 'medium', '--quantize-texcoord', '16', '--quantize-position', '16'], capture_output=True, text=True)", "import shutil; shutil.copy(raw, out); r = subprocess.run(['true'])")])
import inspect
_real = inspect.getsource
inspect.getsource = lambda f: _fn(kit._src_, f.__name__) if getattr(f, '__module__', '') == 'kit' else _real(f)
def _fn(src, name):  # the text of one top-level function, for the lightmap packing in earth_lib
    a = src.index(f'def {name}('); b = src.index('\ndef ', a + 5); return src[a:b] + '\n'
_real_bake = _fn(kit._src_, 'bake')
earth_lib = _module('earth_lib', [("sys.path.insert(0, '/root/w/game/tools/bl')", 'pass'), ("WORK = '/root/w/scratch/earth_lm'", f"WORK = {TMP + '/earth_lm'!r}")])
earth_lib.__dict__['_mac'] = sys.modules[__name__]
