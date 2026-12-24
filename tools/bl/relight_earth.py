"""Tune file of relight.py for the departure hall and the suit room: every lamp there is a glowing mesh, so only the sky, the sun and the ground outside are added.
   ... relight.py -- DIR --zone earth_hall_lm.webp --tune tools/bl/relight_earth.py --mood dawn
   moods: dawn (setting out), home (the morning of the return, a quarter of an hour before sunrise, the glow low in the east along the glass front), dusk (as first built)"""
import sys, os, re, math
import bpy, kit
from mathutils import Vector as V
HERE = os.path.dirname(os.path.abspath(kit.__file__)); src = open(HERE + '/earth_lib.py').read(); light = kit.light
exec(src[src.index('SUN_AZ, SUN_EL'):src.index('# kit.bake packs')]); exec(src[src.index('CAST = {'):])
MOOD = sys.argv[sys.argv.index('--mood') + 1] if '--mood' in sys.argv else 'dawn'
# read off the game's own sky on the way in from the pad: violet all round, a narrow bright glow in the east; a little brighter than the first minute, because the morning goes on
def home(sky_=1.6): _sun(None, 0, None); _glow(_ramp([(0, (.060, .034, .036)), (.14, (.060, .034, .042)), (.26, (.046, .029, .045)), (.5, (.034, .023, .040)), (.98, (.013, .010, .021))], sky_), sundir(87, 3), (.42, .16, .08), 30)
def scene(g):
    cast_albedo(); {'dawn': dawn, 'home': home, 'dusk': dusk}[MOOD](); g['say']('mood', MOOD)
    for e in [] if MOOD == 'home' else bpy.context.scene.world.node_tree.nodes['EVr'].color_ramp.elements: # half the sky over the game's port is cloud lit from below: less blue than a clean one
        c = e.color; l = .3 * c[0] + .55 * c[1] + .15 * c[2]; e.color = [l + (x - l) * .5 for x in c[:3]] + [1]
    me = bpy.data.meshes.new('out'); me.from_pydata([(-150, 23, -.25), (150, 23, -.25), (150, 223, -.25), (-150, 223, -.25)], [], [(0, 1, 2, 3)]); me.materials.append(kit.mat('concrete_apron')); bpy.context.scene.collection.objects.link(bpy.data.objects.new('out', me))
