"""Tune file of relight.py for the departure hall and the suit room: every lamp there is a glowing mesh, so only the sky, the sun and the ground outside are added.
   ... relight.py -- DIR --zone earth_hall_lm.webp --tune tools/bl/relight_earth.py --mood dawn"""
import sys, os, re, math
import bpy, kit
from mathutils import Vector as V
HERE = os.path.dirname(os.path.abspath(kit.__file__)); src = open(HERE + '/earth_lib.py').read(); light = kit.light
exec(src[src.index('SUN_AZ, SUN_EL'):src.index('# kit.bake packs')]); exec(src[src.index('CAST = {'):])
MOOD = sys.argv[sys.argv.index('--mood') + 1] if '--mood' in sys.argv else 'dawn'
def scene(g):
    cast_albedo(); (dawn if MOOD == 'dawn' else dusk)(); g['say']('mood', MOOD)
    for e in bpy.context.scene.world.node_tree.nodes['EVr'].color_ramp.elements: # half the sky over the game's port is cloud lit from below: less blue than a clean one
        c = e.color; l = .3 * c[0] + .55 * c[1] + .15 * c[2]; e.color = [l + (x - l) * .5 for x in c[:3]] + [1]
    me = bpy.data.meshes.new('out'); me.from_pydata([(-150, 23, -.25), (150, 23, -.25), (150, 223, -.25), (-150, 223, -.25)], [], [(0, 1, 2, 3)]); me.materials.append(kit.mat('concrete_apron')); bpy.context.scene.collection.objects.link(bpy.data.objects.new('out', me))
