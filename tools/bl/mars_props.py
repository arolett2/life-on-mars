"""Mars props. python mars_props.py [ship field gate rover twin wreck drill mast rocks ...]. Blender x = three x, y = -z, z = up."""
import sys; sys.path.insert(0, '/root/w/game/tools/bl')
from kit import *
import random
R = random.Random(5); rad = math.radians; TAU = math.tau
WHITE = 'metal_painted@CFC9BC~dust=.35,wear=.4'; GREY = 'metal_painted@8C8A84~dust=.35,wear=.45'; ORANGE = 'metal_painted@A8562A~dust=.35,wear=.5'; OLIVE = 'metal_painted@6E7358~dust=.4,wear=.5'; RED = 'metal_painted@8E3526~dust=.35,wear=.5'; YEL = 'metal_painted@B08A34~dust=.4,wear=.55'
DARK = 'metal_dark~dust=.3'; ALU = 'aluminium~dust=.25'; STEEL = 'metal_brushed~dust=.3'; CONC = 'concrete_worn~dust=.42'; FOIL = 'gold_foil~dust=.2'; RUB = 'rubber~dust=.5'; BLK = 'plastic_black~dust=.3'; BLANK = 'thermal_blanket~dust=.35'; RUST = 'metal_rust~dust=.35'

_export = export
def export(name):
    """big flat faces own the normals of their bevels, so slabs shade flat instead of like pillows"""
    for o in list(bpy.context.scene.objects):
        if o.type != 'MESH' or o.name.startswith(('COL_', 'DYN_rock', 'NC_bolt', 'NC_rv', 'NC_rung')) or len(o.data.polygons) < 14 or len(o.data.polygons) > 400: continue
        md = o.modifiers.new('w', 'WEIGHTED_NORMAL'); md.keep_sharp = True; md.weight = 90; par = o.parent; apply_mods(o); o.parent = par
    _export(name)

def strut(name, a, b, r, m, sides=12): return pipe(name, [a, b], r, m, sides=sides)
def tube(name, pts, r, m, sides=7):
    """tube through every given point, no corner rounding: ropes, coils"""
    P = [Vector(p) for p in pts]; v, f = [], []; N = (P[1] - P[0]).orthogonal().normalized()
    for i, p in enumerate(P):
        T = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized(); N = (N - T * N.dot(T)).normalized(); B = T.cross(N); v += [p + (N * math.cos(TAU * k / sides) + B * math.sin(TAU * k / sides)) * r for k in range(sides)]
    for i in range(len(P) - 1):
        for k in range(sides): a, b = i * sides + k, i * sides + (k + 1) % sides; f.append((a, b, b + sides, a + sides))
    return mesh(name, v, f, m, angle=80)
def bolts(center, radius, n, m=STEEL, r=.03, h=.03, axis='z', start=0):
    for i in range(n):
        a = start + TAU * i / n; c, s = math.cos(a) * radius, math.sin(a) * radius
        loc = (center[0] + c, center[1] + s, center[2]) if axis == 'z' else (center[0], center[1] + c, center[2] + s) if axis == 'x' else (center[0] + c, center[1], center[2] + s)
        cyl('NC_bolt', r, h, loc, m, rot=(0, 0, 0) if axis == 'z' else (0, 90, 0) if axis == 'x' else (90, 0, 0), seg=6, bevel=0)
def onring(a, r, z, f, *args, **k): # place box facing outwards at angle a (deg)
    return f((r * math.cos(rad(a)), r * math.sin(rad(a)), z), a, *args, **k)
def rbox(name, size, r, a, z, m, bevel=.02, tilt=0): return box(name, size, (r * math.cos(rad(a)), r * math.sin(rad(a)), z), m, bevel, rot=(0, tilt, a))
def ladder(p, h, w, m, rung=.3, yaw=0, cage=False, name=''):
    c, s = math.cos(rad(yaw)), math.sin(rad(yaw)); P = lambda u, v, z: (p[0] + u * c - v * s, p[1] + u * s + v * c, p[2] + z)
    for k in (-1, 1): strut(name + 'rail', P(k * w / 2, 0, 0), P(k * w / 2, 0, h), .025, m, 8)
    for i in range(int(h / rung)): strut('NC_rung', P(-w / 2, 0, (i + .7) * rung), P(w / 2, 0, (i + .7) * rung), .016, m, 6)
    if cage:
        for i in range(int((h - 2.3) / .8) + 1): pipe('NC_cage', [P(-w / 2, 0, 2.3 + i * .8), P(-w / 2 - .12, -.4, 2.3 + i * .8), P(0, -.72, 2.3 + i * .8), P(w / 2 + .12, -.4, 2.3 + i * .8), P(w / 2, 0, 2.3 + i * .8)], .013, m, 6, bend=.3)
        for u, v in ((-w / 2 - .1, -.42), (0, -.7), (w / 2 + .1, -.42)): strut('NC_cagev', P(u, v, 2.3), P(u, v, h), .011, m, 6)

# ------------------------------------------------------------------------------------------------ ship
def ship():
    """Perihelion's lander: 23 m tall, four legs, four bells, passenger deck, side airlock at 7.4 m with a ladder on the south side (y-)"""
    reset(); B = 3.6
    prof = [(2.6, 5.2), (3.35, 5.5), (B, 6.1), (B, 12.9), (3.55, 13.5), (3.42, 15.4), (3.05, 17.4), (2.45, 19.3), (1.7, 20.9), (.95, 22.0), (.42, 22.5), (0.001, 22.6)]
    # hull: plated in three finishes, plates stand 1.5 cm proud of a dark core
    lathe('core', [(r - .03, z) for r, z in prof], (0, 0, 0), DARK, 64)
    def rz(z):
        for (r0, z0), (r1, z1) in zip(prof, prof[1:]):
            if z0 <= z <= z1: return r0 + (r1 - r0) * (z - z0) / (z1 - z0)
        return 0
    rows = [5.55, 6.15, 7.0, 8.6, 9.55, 11.2, 12.85, 13.5, 14.6, 15.7, 16.9, 18.1, 19.3, 20.4, 21.3, 22.0]
    for k, (z0, z1) in enumerate(zip(rows, rows[1:])):
        n = 24 if z1 < 16 else 16 if z1 < 20 else 10; off = (k % 2) * .5
        for i in range(n):
            a0, a1 = 360 * (i + off) / n + .22, 360 * (i + 1 + off) / n - .22; mid = (a0 + a1) / 2 % 360
            if 240 < mid < 300 and 7.0 <= z0 < 9.5 and abs(mid - 270) < 14: continue   # airlock opening
            belly = 60 < mid < 200; g = .012; lift = R.uniform(-.004, .006); v = []; S = 4
            for zz in (z0 + g, z1 - g):
                for rr in (0, .035):
                    for s in range(S + 1): a = rad(a0 + (a1 - a0) * s / S); q = rz(zz) + rr * .7 + lift; v.append((q * math.cos(a), q * math.sin(a), zz))
            f = []; w = S + 1
            for s in range(S): f += [(w + s, w + s + 1, 3 * w + s + 1, 3 * w + s), (s, s + 1, w + s + 1, w + s)[::-1], (2 * w + s, 2 * w + s + 1, 3 * w + s + 1, 3 * w + s)]
            f += [(0, w, 3 * w, 2 * w), (S, 2 * w + S, 3 * w + S, w + S)]
            m = 'thermal_tile@4A4643~dust=.22' if belly and z0 > 5 else ('metal_painted@A8562A~dust=.3,wear=.55' if k == 9 else R.choice(['metal_painted@C9C3B6~dust=.28,wear=.5'] * 5 + ['metal_painted@B7B2A6~dust=.3,wear=.6', 'aluminium~dust=.25']))
            mesh('plate', v, f, m, angle=30)
    # ring frames and raceways
    for z, r in ((6.12, B + .02), (9.5, B + .03), (12.9, B + .02), (15.7, rz(15.7) + .03)): lathe('ring', [(r, z - .07), (r + .07, z - .05), (r + .07, z + .05), (r, z + .07)], (0, 0, 0), ALU, 64)
    for a in (22, 158, 232, 318): rbox('race', (.16, .32, 7.0), B + .1, a, 9.6, GREY, .03); [rbox('NC_clamp', (.2, .4, .06), B + .12, a, z, DARK, .01) for z in (6.6, 7.8, 9.0, 10.2, 11.4, 12.6)]
    # base: heat shield, thrust structure, bells
    lathe('skirt', [(2.62, 5.25), (2.45, 4.7), (2.2, 4.62), (.05, 4.62)], (0, 0, 0), 'metal_dark~dust=.1,rough=.75', 48)
    for i in range(4):
        a = rad(45 + 90 * i); x, y = 1.32 * math.cos(a), 1.32 * math.sin(a); p = [(.27, 4.75), (.24, 4.45), (.19, 4.2), (.17, 4.08), (.21, 3.9), (.33, 3.62), (.47, 3.25), (.60, 2.8), (.70, 2.35), (.76, 1.95)]
        lathe('bell', p, (x, y, 0), 'metal_rust@8A7C72~rough=.55,dust=.12', 40); lathe('bellin', [(r - .025, z) for r, z in p][::-1], (x, y, 0), 'metal_dark~rough=.8', 40); lathe('lip', [(.745, 1.95), (.79, 1.93), (.79, 1.99), (.755, 2.0)], (x, y, 0), DARK, 40)
        for z, r in ((3.62, .345), (3.25, .485), (2.8, .615), (2.35, .715)): lathe('NC_hoop', [(r, z - .025), (r + .03, z), (r, z + .025)], (x, y, 0), 'metal_dark~rough=.6', 40)
        for q in range(3): b = a + TAU * q / 3; pipe('NC_feed', [(x + .5 * math.cos(b), y + .5 * math.sin(b), 4.7), (x + .52 * math.cos(b), y + .52 * math.sin(b), 4.15), (x + .24 * math.cos(b), y + .24 * math.sin(b), 3.95)], .04, STEEL, 8)
        cyl('turbo', .16, .5, (x * .45, y * .45, 4.35), STEEL, rot=(90, 0, math.degrees(a)), seg=20)
    # legs
    for i in range(4):
        a = 45 + 90 * i; c, s = math.cos(rad(a)), math.sin(rad(a)); P = lambda r, t, z: (r * c - t * s, r * s + t * c, z)
        hip, knee, foot = P(3.5, 0, 7.6), P(5.55, 0, 3.7), P(6.5, 0, .34)
        strut('leg', hip, knee, .24, WHITE, 20); strut('sleeve', P(4.4, 0, 5.9), knee, .285, GREY, 20); strut('oleo', knee, foot, .15, 'chrome~rough=.3,dust=.3', 18); strut('oleo2', knee, P(5.98, 0, 2.2), .22, GREY, 18)
        for t in (-1, 1): strut('brace', P(2.75, t * 1.75, 5.35), P(5.5, t * .12, 3.75), .10, WHITE, 14); strut('brace2', P(2.6, t * 1.2, 5.1), P(6.0, t * .1, 2.1), .065, ALU, 12); pipe('NC_hyd', [P(3.7, t * .2, 7.3), P(4.9, t * .33, 4.9), P(5.7, t * .26, 3.2), P(6.2, t * .18, 1.4)], .022, BLK, 6, bend=.5)
        lathe('pad', [(.02, .02), (.82, .02), (.95, .10), (.97, .2), (.88, .24), (.45, .30), (.26, .46), (.02, .5)], P(6.55, 0, 0), GREY, 40); cyl('ankle', .2, .5, P(6.52, 0, .42), DARK, rot=(90, 0, a), seg=20); cyl('kneepin', .30, .62, knee, DARK, rot=(90, 0, a), seg=24); cyl('hippin', .32, .9, hip, DARK, rot=(90, 0, a), seg=24)
        rbox('fair', (.7, 1.0, 2.0), 3.85, a, 7.3, WHITE, .12, tilt=8)
    # airlock porch facing -y (south), ladder down
    y0 = -B; box('frameL', (.16, .5, 2.4), (-.72, y0 - .02, 8.1), GREY, .03); box('frameR', (.16, .5, 2.4), (.72, y0 - .02, 8.1), GREY, .03); box('frameT', (1.6, .5, .16), (0, y0 - .02, 9.3), GREY, .03); box('frameB', (1.6, .5, .12), (0, y0 - .02, 6.98), GREY, .03)
    box('back', (1.5, .1, 2.4), (0, y0 + .25, 8.1), DARK, .01); box('DYN_hatch', (1.24, .12, 2.12), (0, y0 - .02, 8.08), 'metal_painted@B9B2A4~dust=.25,wear=.6', .06, seg=3)
    lathe('wheel', [(.17, -.02), (.2, 0), (.17, .02), (.14, 0), (.17, -.02)], (0, y0 - .2, 8.1), RED, 32, rot=(90, 0, 0)); cyl('hub', .04, .2, (0, y0 - .13, 8.1), STEEL, rot=(90, 0, 0)); [strut('NC_sp', (0, y0 - .2, 8.1), (.17 * math.cos(q), y0 - .2, 8.1 + .17 * math.sin(q)), .011, RED, 6) for q in (0, 2.09, 4.19)]
    lathe('port', [(.14, -.03), (.2, 0), (.2, .05), (.14, .05)], (0, y0 - .09, 8.72), STEEL, 32, rot=(90, 0, 0)); cyl('NC_portg', .14, .02, (0, y0 - .1, 8.72), 'glass_dirty~opacity=.8', rot=(90, 0, 0))
    box('porch', (2.0, 1.25, .07), (0, y0 - .72, 6.86), 'metal_plate~dust=.4', .01); [strut('porchb', (k * .9, y0 - 1.3, 6.82), (k * .9, y0 + .1, 5.7), .045, GREY, 10) for k in (-1, 1)]
    for x in (-.97, .97): pipe('rail', [(x, y0 - .1, 7.95), (x, y0 - 1.32, 7.95), (x, y0 - 1.32, 6.9)], .022, YEL, 8); strut('raillow', (x, y0 - .1, 7.4), (x, y0 - 1.32, 7.4), .016, YEL, 8)
    pipe('railf', [(-.97, y0 - 1.32, 7.95), (-.33, y0 - 1.32, 7.95), (-.33, y0 - 1.32, 6.9)], .022, YEL, 8); pipe('railf', [(.97, y0 - 1.32, 7.95), (.33, y0 - 1.32, 7.95), (.33, y0 - 1.32, 6.9)], .022, YEL, 8)
    ladder((0, y0 - 1.36, 0.02), 7.95, .5, YEL, .3); [strut('standoff', (k * .25, y0 - 1.36, 3.2), (k * .8, -2.1, 4.75), .02, GREY, 8) for k in (-1, 1)]
    box('foot', (.9, .5, .05), (0, y0 - 1.36, .03), STEEL, .01); box('NC_lamp', (.3, .14, .1), (0, y0 - .32, 9.45), DARK, .02); box('NC_lampe', (.24, .1, .02), (0, y0 - .34, 9.39), 'emissive@FFE2B8~e=9', 0)
    # windows of the passenger deck, wing of the flight deck
    for i in range(14):
        a = -90 + (i - 6.5) * 13; r = rz(14.6) + .03
        if abs(i - 6.5) > 6: continue
        o = rbox('winf', (.10, .52, .66), r, a, 14.65, GREY, .06, tilt=-4); rbox('NC_win', (.13, .36, .5), r, a, 14.65, 'screen', .05, tilt=-4); (R.random() < .5) and rbox('NC_wing', (.135, .32, .46), r, a, 14.65, 'emissive@FFC98A~e=1.6', .05, tilt=-4)
    for i in range(5): a = -90 + (i - 2) * 24; r = rz(18.7) + .0; rbox('cwinf', (.12, .86, .74), r, a, 18.72, DARK, .06, tilt=-27); rbox('NC_cwin', (.15, .72, .6), r, a, 18.72, 'glass~opacity=.9,rough=.05', .05, tilt=-27); rbox('NC_cwinb', (.13, .74, .62), r - .01, a, 18.72, 'screen', .05, tilt=-27)
    # RCS, antennas, dorsal tanks
    for a in (0, 90, 180, 270):
        rbox('rcs', (.42, .5, .5), rz(16.4) + .16, a + 18, 16.4, GREY, .09, tilt=-14)
        for dx, dz in ((0, .42), (0, -.42), (.42, 0), (-.42, 0)): b = rad(a + 18); r = rz(16.4) + .25; cyl('NC_nz', .05, .2, (r * math.cos(b) - dx * math.sin(b), r * math.sin(b) + dx * math.cos(b), 16.4 + dz), DARK, rot=(0 if dz else 90, 0 if dz else 0, a + 108 if dx else 0), r2=.09, seg=14)
    for a in (-32, 212): 
        c, s = math.cos(rad(a)), math.sin(rad(a)); x, y = 4.05 * c, 4.05 * s; lathe('tank', [(.001, 10.3)] + [(.5 * math.sin(t * math.pi / 16), 10.8 - .5 * math.cos(t * math.pi / 16)) for t in range(1, 9)] + [(.5 * math.cos(t * math.pi / 16), 12.0 + .5 * math.sin(t * math.pi / 16)) for t in range(0, 8)] + [(.001, 12.5)], (x, y, 0), 'metal_painted@D8D4CA~dust=.2,wear=.3', 28); [lathe('NC_strap', [(.5, z - .04), (.52, z), (.5, z + .04)], (x, y, 0), STEEL, 28) for z in (10.95, 11.85)]; pipe('NC_tp', [(x, y, 10.35), (x, y, 9.9), (3.5 * c, 3.5 * s, 9.7)], .035, STEEL, 8)
    strut('mast', (0, 0, 22.5), (0, 0, 24.3), .035, ALU, 8); [strut('NC_whip', (.12 * k, 0, 22.4), (.5 * k, 0, 24.0), .01, BLK, 6) for k in (-1, 1)]; box('NC_beacon', (.1, .1, .1), (0, 0, 24.33), 'emissive@FF3A20~e=14', .02)
    rbox('dishm', (.5, .08, .08), rz(17) + .15, 100, 17.0, ALU); 
    # umbilical to the pad
    pipe('NC_umb', [(3.3, 1.2, 5.6), (4.4, 1.9, 4.6), (5.4, 3.4, 1.4), (6.6, 5.2, .10), (9.5, 7.6, .09), (14, 9.2, .09), (21.5, 10.5, .09)], .09, RUB, 10, bend=1.2); pipe('NC_umb2', [(3.3, 1.5, 5.5), (4.3, 2.4, 4.0), (5.2, 4.2, 1.0), (6.3, 6.0, .07), (9.5, 8.1, .06), (14, 9.6, .06), (21.5, 10.9, .06)], .055, 'fabric@8A5A32~dust=.4', 8, bend=1.2)
    # chocks, tool chest, hose reel near the ladder, wear of a working pad
    box('chest', (1.1, .6, .62), (2.3, -5.6, .32), ORANGE, .04); box('chestlid', (1.14, .64, .08), (2.3, -5.6, .67), ORANGE, .03); [box('NC_latch', (.08, .03, .14), (2.3 + k * .35, -5.92, .58), STEEL, .008) for k in (-1, 1)]
    marker('hatch', (0, y0 - .3, 8.1)); marker('foot', (0, y0 - 2.6, 0), 0); export('mars_ship')

# ------------------------------------------------------------------------------------------------ Concord Field, centred on three (0, 300): blender (0, -300)
def field():
    reset(); O = lambda x, z, y=0.: (x, -z, y)
    def pad(x, z, r):
        lathe('pad', [(r + .9, -.5), (r + .5, .06), (r, .10), (r - .45, .10), (.02, .10)], O(x, z), 'concrete_apron~dust=.38', 72)
        lathe('NC_curb', [(r - .5, .09), (r - .48, .16), (r - .12, .16), (r - .1, .09)], O(x, z), 'metal_painted@B08A34~dust=.45,wear=.7', 72)
        for i in range(16): a = TAU * i / 16; px, py = x + (r + .25) * math.cos(a), -z + (r + .25) * math.sin(a); cyl('lampb', .11, .16, (px, py, .15), DARK, seg=16); cyl('NC_lampt', .08, .05, (px, py, .25), 'emissive@FFB45A~e=5' if i % 4 else 'emissive@6FB4FF~e=5', seg=16)
    pad(0, 300, 20); pad(74, 334, 17); pad(-92, 350, 14)
    # fuel farm: five horizontal tanks and two spheres, frosted, on saddles with berm slab
    fx, fz = 74, 262; box('slab', (34, 19, .5), O(fx, fz, -.12), CONC, .05)
    for i in range(4):
        x = fx - 11 + i * 5.6; n = 24; pr = [(.001, -5.2), (.8, -5.05), (1.35, -4.65), (1.6, -4.1), (1.6, 4.1), (1.35, 4.65), (.8, 5.05), (.001, 5.2)]; lathe('tank', pr, O(x, fz + 1, 2.45), 'metal_painted@D5D2C8~dust=.22,wear=.25', 40, rot=(90, 0, 0))
        for q in (-3.1, 0, 3.1): lathe('NC_band', [(1.6, q - .08), (1.635, q), (1.6, q + .08)], O(x, fz + 1, 2.45), STEEL, 40, rot=(90, 0, 0))
        for q in (-3.1, 3.1): box('saddle', (2.6, .5, 1.3), O(x, fz + 1 + q, .72), CONC, .04); cut(bpy.data.objects[[o.name for o in bpy.data.objects if o.name.startswith('saddle')][-1]], [cyl('cc', 1.62, 1.2, O(x, fz + 1 + q, 2.45), None, rot=(90, 0, 0), seg=40, bevel=0)], .02)
        pipe('NC_tl', [O(x, fz + 6.4, 2.45), O(x, fz + 7.2, 2.45), O(x, fz + 7.2, .55)], .09, 'metal_painted@C9CCCB~dust=.15,wear=.2', 12); cyl('NC_valve', .16, .34, O(x, fz + 7.2, 1.3), RED, seg=20); lathe('NC_vw', [(.13, 0), (.15, .012), (.13, .024), (.11, .012), (.13, 0)], O(x, fz + 7.45, 1.3), RED, 24, rot=(90, 0, 0))
        strut('NC_vent', O(x, fz - 2, 4.0), O(x, fz - 2, 5.1), .05, STEEL, 8); box('NC_vcap', (.2, .2, .08), O(x, fz - 2, 5.14), RED, .02)
    pipe('manifold', [O(fx - 13, fz + 7.2, .55), O(fx + 9, fz + 7.2, .55), O(fx + 9, fz + 8.6, .55), O(fx + 9, fz + 8.6, .2)], .12, 'metal_painted@C9CCCB~dust=.2,wear=.2', 14); pipe('NC_man2', [O(fx - 13, fz + 7.6, .4), O(fx - 13, fz + 14, .4), O(fx - 26, fz + 22, .3), O(21, 292, .3)], .10, BLANK, 12, bend=.8)
    for x in (fx + 13.2,): sphere('sph', 2.5, O(x, fz + 2, 3.4), 'metal_painted@DAD7CE~dust=.2,wear=.25', 40); [strut('spl', O(x + 2.3 * math.cos(a), fz + 2 + 2.3 * math.sin(a), 0), O(x + 2.3 * math.cos(a), fz + 2 + 2.3 * math.sin(a), 3.2), .1, GREY, 12) for a in [TAU * i / 6 for i in range(6)]]; lathe('NC_gird', [(2.49, 3.3), (2.6, 3.4), (2.49, 3.5)], O(x, fz + 2), GREY, 40)
    ladder(O(fx + 13.2, fz + 4.75, .1), 5.4, .45, YEL); 
    # floodlight masts: lattice towers 14 m
    for n_, (x, z, yaw) in enumerate(((-26, 278, 40), (27, 281, -40), (-24, 330, 135), (44, 352, -140), (100, 306, -80), (-66, 332, 60))):
        H = 14; L = lambda k, z_: (x + (.62 - .36 * z_ / H) * (1 if k in (0, 3) else -1), -z + (.62 - .36 * z_ / H) * (1 if k in (0, 1) else -1), z_)
        box('mb', (2.2, 2.2, .5), O(x, z, .12), CONC, .06)
        for k in range(4): strut('mleg', L(k, .3), L(k, H), .05, GREY, 8)
        for s in range(10):
            for k in range(4): strut('NC_mx', L(k, .3 + s * 1.37), L((k + 1) % 4, .3 + (s + 1) * 1.37), .022, GREY, 6)
        box('mtop', (2.6, .3, .2), O(x, z, H + .1), GREY, .03, rot=(0, 0, yaw)); c, s_ = math.cos(rad(yaw)), math.sin(rad(yaw))
        for q in (-1, 0, 1):
            for lev in (0, .75): px, py = x + q * .85 * c + .3 * s_, -z + q * .85 * s_ - .3 * c; cyl('NC_fl', .32, .34, (px, py, H + .45 + lev), DARK, rot=(62, 0, yaw), seg=22, r2=.2); cyl('NC_fle', .28, .02, (px + .165 * s_, py - .165 * c, H + .45 + lev - .09), 'emissive@FFF0D6~e=5', rot=(62, 0, yaw), seg=22)
        strut('mpole', O(x, z, H), O(x, z, H + 1.6), .05, GREY, 8); ladder((x, -z - .7, .3), 12.5, .4, GREY, .32)
    # containers, stacked and scattered
    def cont(x, z, y, yaw, m):
        L_, W, H = 6.06, 2.44, 2.59; o = []; c, s = math.cos(rad(yaw)), math.sin(rad(yaw)); P = lambda u, v, w: (x + u * c - v * s, -z + u * s + v * c, y + w)
        box('COL_c', (L_, W, H), P(0, 0, H / 2), CONC, 0, rot=(0, 0, yaw))
        for sd in (-1, 1): # corrugated sides
            n = 26; v = []
            for i in range(n * 4 + 1): u = -L_ / 2 + .12 + (L_ - .24) * i / (n * 4); d = [0, .035, .035, 0][i % 4]; v += [P(u, sd * (W / 2 - .05 + d), .16), P(u, sd * (W / 2 - .05 + d), H - .14)]
            mesh('NC_side', v, [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) if sd < 0 else (2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(n * 4)], m, angle=20)
        box('NC_roof', (L_ - .1, W - .1, .05), P(0, 0, H - .06), m, .01, rot=(0, 0, yaw)); box('NC_bot', (L_ - .1, W - .1, .12), P(0, 0, .1), DARK, .01, rot=(0, 0, yaw))
        for sd in (-1, 1):
            for w in (.08, H - .07): box('NC_rail', (L_, .1, .15), P(0, sd * (W / 2 - .04), w), m, .015, rot=(0, 0, yaw))
            for e in (-1, 1): box('NC_post', (.14, .14, H), P(e * (L_ / 2 - .06), sd * (W / 2 - .06), H / 2), m, .015, rot=(0, 0, yaw)); [box('NC_cc', (.18, .18, .13), P(e * (L_ / 2 - .08), sd * (W / 2 - .08), w), DARK, .02, rot=(0, 0, yaw)) for w in (.07, H - .05)]
        for sd in (-1, 1): box('NC_door', (.05, W / 2 - .16, H - .34), P(L_ / 2 - .03, sd * (W / 4 - .05), H / 2), m, .02, rot=(0, 0, yaw)); [strut('NC_bar', P(L_ / 2 + .03, sd * q, .12), P(L_ / 2 + .03, sd * q, H - .12), .02, STEEL, 8) for q in (.28, .82)]; box('NC_hnd', (.04, .4, .05), P(L_ / 2 + .05, sd * .5, 1.1), STEEL, .01, rot=(0, 0, yaw))
        box('NC_end', (.05, W - .2, H - .3), P(-L_ / 2 + .04, 0, H / 2), m, .02, rot=(0, 0, yaw)); [box('NC_er', (.05, W - .3, .10), P(-L_ / 2 + .0, 0, .5 + q * .42), m, .02, rot=(0, 0, yaw)) for q in range(5)]
    cont(-40, 284, 0, 8, RED); cont(-40.3, 287.6, 0, 6, 'metal_painted@5F6F72~dust=.45,wear=.5'); cont(-40, 285.6, 2.6, 12, YEL); cont(-51, 279, 0, 78, OLIVE); cont(-33, 296, 0, -34, WHITE)
    # bunker: poured concrete half buried under a regolith berm, door to the south-east
    bx, bz = -30, 246; box('bk', (13, 8, 3.4), O(bx, bz, 1.5), 'concrete_board~dust=.35', .08); box('bkroof', (14, 9, .5), O(bx, bz, 3.4), CONC, .08); box('bkdoorf', (1.9, .5, 2.7), O(bx + 2, bz + 4.05, 1.3), CONC, .05); box('bkdoor', (1.15, .2, 2.1), O(bx + 2, bz + 4.28, 1.1), 'metal_painted@8E3526~dust=.35,wear=.6', .05); lathe('NC_bkw', [(.16, 0), (.18, .015), (.16, .03), (.14, .015), (.16, 0)], O(bx + 2, bz + 4.45, 1.15), STEEL, 28, rot=(90, 0, 0))
    for q in (-4, -2.2): box('bkwf', (1.3, .2, .6), O(bx + q, bz + 4.0, 2.2), DARK, .03); box('NC_bkw', (1.1, .1, .4), O(bx + q, bz + 4.09, 2.2), 'emissive@FFCB8C~e=2.2', .02)
    box('bklampb', (.4, .2, .14), O(bx + 2, bz + 4.4, 2.85), DARK, .02); box('NC_bkl', (.32, .14, .03), O(bx + 2, bz + 4.42, 2.77), 'emissive@FFE2B8~e=10', 0)
    for i in range(4): cyl('NC_ven', .28, .8, O(bx - 5 + i * 1.1, bz - 1.5, 3.9), GREY, seg=20); cyl('NC_venc', .4, .12, O(bx - 5 + i * 1.1, bz - 1.5, 4.35), GREY, r2=.25, seg=20)
    strut('bkm', O(bx + 5, bz - 2, 3.5), O(bx + 5, bz - 2, 9.5), .05, GREY, 8); lathe('NC_bkd', [(.02, .22), (.4, .18), (.8, .05), (.98, -.1), (.98, -.13), (.8, .02), (.4, .15), (.02, .19)], O(bx + 5, bz - 2.2, 6.6), WHITE, 36, rot=(70, 0, 60)); [strut('NC_guy', O(bx + 5, bz - 2, 9.2), O(bx + 5 + 5 * math.cos(a), bz - 2 + 5 * math.sin(a) * .8, 3.4 if abs(math.sin(a)) < .9 else 3.4), .008, BLK, 5) for a in (3.6, 5.0)]
    # cable runs between things (berms are terrain-side), reels, barrels, gas bottles
    for pts in ([(-22, 300), (-30, 288), (-34, 262), (-29, 251)], [(21, 303), (40, 296), (56, 276), (61, 268)], [(-26, 278), (-28, 262), (-26, 251)], [(27, 281), (40, 274), (60, 268)]): pipe('NC_cb', [O(x, z, .05) for x, z in pts], .045, RUB, 8, bend=3); pipe('NC_cb', [O(x + .16, z + .1, .04) for x, z in pts], .03, 'fabric@8A5A32~dust=.4', 8, bend=3)
    for x, z, y in ((-46, 296, 0), (-47.6, 294.2, 0)): cyl('reel', .75, .08, O(x, z, .75), 'wood_oak~dust=.5', rot=(90, 0, 30), seg=28); cyl('reel2', .75, .08, O(x + .45, z - .78, .75), 'wood_oak~dust=.5', rot=(90, 0, 30), seg=28); cyl('NC_rc', .5, .8, O(x + .22, z - .39, .75), RUB, rot=(90, 0, 30), seg=24)
    for i in range(9): x, z = -27 + R.uniform(-1.6, 1.6), 291 + R.uniform(-1.2, 1.2); m = R.choice([ORANGE, OLIVE, GREY]); lathe('drum', [(.001, 0), (.29, 0), (.29, .28), (.305, .3), (.29, .32), (.29, .56), (.305, .58), (.29, .6), (.29, .86), (.27, .88), (.27, .85), (.001, .85)], O(x + i % 3 * .7, z + i // 3 * .7, 0), m, 28)
    for i in range(6): cyl('bott', .11, 1.35, O(19 + i * .27, 283.5, .72), R.choice([WHITE, OLIVE, RED]), seg=18); sphere('NC_bt', .11, O(19 + i * .27, 283.5, 1.39), GREY, 16)
    box('rack', (1.8, .06, .06), O(19.7, 283.3, 1.0), DARK, .01); [box('crate', (R.uniform(.7, 1.2), R.uniform(.6, .9), .7), O(x, z, .35), m, .04, rot=(0, 0, R.uniform(-20, 20))) for x, z, m in ((22.5, 285, OLIVE), (23.7, 286.2, WHITE), (-31, 271, ORANGE), (-32.4, 270.4, OLIVE), (57.5, 285, WHITE))]
    # sign gantry at the start of the road: panels get their lettering in JS
    for x in (3.0, 9.0): strut('sgp', O(x, 246, 0), O(x, 246, 4.4), .08, GREY, 12); cyl('sgb', .3, .3, O(x, 246, .1), CONC, seg=20)
    box('sg1', (6.4, .1, 1.15), O(6, 246, 3.75), 'metal_painted@2F4A3C~dust=.25,wear=.35', .02); box('sg2', (6.4, .1, .95), O(6, 246, 2.6), 'metal_painted@2B3F5C~dust=.25,wear=.35', .02)
    export('mars_field')

# ------------------------------------------------------------------------------------------------ gate to Novy Rassvet; three (60, -13, -345) = blender (60, 345, -13)
def gate():
    reset(); X0, Y0, Z0 = 60, 343.5, -13; P = lambda x, y, z: (X0 + x, Y0 + y, Z0 + z); C1, C2 = 'concrete_board~dust=.25', 'concrete_panel~dust=.25'
    W, H = 34, 17.5
    # stepped portal: three nested frames, buttresses, cornice, all board-marked concrete
    for k, (hw, hh, dep) in enumerate(((13.0, 14.6, 0), (10.6, 12.6, .9), (8.4, 10.8, 1.8))):
        nx = (10.6, 8.4, 6.2)[k]; nh = (12.6, 10.8, 9.0)[k]
        for s in (-1, 1): box('fr', (hw - nx, 1.4, hh), P(s * (hw + nx) / 2, dep, hh / 2), C1, .06)
        box('fr', (2 * nx + .0, 1.4, hh - nh), P(0, dep, (hh + nh) / 2), C1, .06)
    for s in (-1, 1):
        for q, (w, hh, d) in enumerate(((3.0, 17.6, 2.6), (2.4, 15.2, 2.0), (2.2, 12.4, 1.5))): box('but', (w, d + 2, hh), P(s * (14.4 + q * 3.1), -.2 + q * .4, hh / 2 - 1), C2 if q == 1 else C1, .08, taper=.93)
        box('wing', (12, 1.2, 9), P(s * 26, 1.5, 3), C1, .08, rot=(0, 0, s * -14)); box('wing', (9, 1.2, 6), P(s * 35, 4.4, 1.6), C1, .08, rot=(0, 0, s * -24))
    box('corn', (27, 2.4, 1.1), P(0, -.25, 15.15), CONC, .08); box('corn2', (24, 1.8, .7), P(0, -.05, 16.05), CONC, .07); box('backing', (30, 3, 17), P(0, 3.4, 8), C1, .05)
    # emblem: sun rising over a crater, real relief above the door
    ez = 12.05 - .4; [mesh('NC_ray', [(math.cos(a - w) * 1.05, 0, math.sin(a - w) * 1.05), (math.cos(a + w) * 1.05, 0, math.sin(a + w) * 1.05), (math.cos(a) * r_, .0, math.sin(a) * r_), (math.cos(a - w) * 1.05, .25, math.sin(a - w) * 1.05), (math.cos(a + w) * 1.05, .25, math.sin(a + w) * 1.05), (math.cos(a) * r_, .25, math.sin(a) * r_)], [(0, 1, 2), (3, 5, 4), (0, 3, 4, 1), (1, 4, 5, 2), (2, 5, 3, 0)], 'brass~dust=.2,rough=.4', loc=P(0, -1.0, ez - .9)) for i in range(13) for a, r_, w in [(math.pi * (i + .5) / 13, 2.9 if i % 2 == 0 else 2.2, .085)]]
    v = [(math.cos(math.pi * i / 24) * .92, 0, math.sin(math.pi * i / 24) * .92) for i in range(25)]; mesh('NC_sun', v + [(x, .3, z) for x, _, z in v], [tuple(range(25)), tuple(range(49, 24, -1))] + [(i, i + 25, i + 26, i + 1) for i in range(24)] + [(24, 49, 25, 0)], 'brass~dust=.15,rough=.35', loc=P(0, -1.05, ez - .9), bevel=.03)
    pr = [(-4.4, -.35), (-2.6, -.3), (-2.0, .06), (-1.5, .1), (-.9, -.28), (0, -.38), (.9, -.28), (1.5, .1), (2.0, .06), (2.6, -.3), (4.4, -.35), (4.4, -.6), (-4.4, -.6)]; mesh('NC_crat', [(x, 0, z) for x, z in pr] + [(x, .35, z) for x, z in pr], [tuple(range(13)), tuple(range(25, 12, -1))] + [(i, i + 13, (i + 1) % 13 + 13, (i + 1) % 13) for i in range(13)], 'brass~dust=.2,rough=.45', loc=P(0, -1.1, ez - .9), bevel=.02)
    # airlock door: two riveted leaves in a steel frame, hazard sill, wicket door for people on the right leaf
    for s in (-1, 1): box('dfr', (.6, 1.0, 9.0), P(s * 5.95, 2.3, 4.5), DARK, .05)
    box('dfr', (12.4, 1.0, .7), P(0, 2.3, 8.7), DARK, .05); box('sill', (12, 3.2, .18), P(0, 1.2, .02), 'metal_plate~dust=.45', .02)
    for s in (-1, 1):
        box('leaf', (5.62, .5, 8.3), P(s * 2.84, 2.6, 4.2), 'metal_painted@5B6862~dust=.22,wear=.4', .05)
        for z in (.9, 2.7, 4.5, 6.3, 7.9): box('rib', (5.3, .22, .28), P(s * 2.84, 2.28, z), 'metal_painted@46524D~dust=.25,wear=.5', .03)
        for x in (.35, 1.9, 3.6, 5.2): box('ribv', (.24, .2, 8.0), P(s * x, 2.26, 4.2), 'metal_painted@46524D~dust=.25,wear=.5', .03)
        for z in (.9, 2.7, 4.5, 6.3, 7.9):
            for x in np.arange(.55, 5.3, .33): cyl('NC_rv', .035, .04, P(s * x, 2.16, z), STEEL, rot=(90, 0, 0), seg=8, bevel=0)
        cyl('NC_ram', .16, 2.6, P(s * 4.6, 2.0, 5.4), 'chrome~dust=.3,rough=.3', rot=(0, 0, 0), seg=20)
    box('NC_seam', (.09, .1, 8.3), P(0, 2.32, 4.2), RUB, .01)
    box('wkf', (1.7, .35, 2.7), P(2.72, 2.2, 1.35), GREY, .05); box('DYN_wicket', (1.2, .16, 2.15), P(2.72, 1.98, 1.22), 'metal_painted@A8562A~dust=.25,wear=.5', .06); lathe('NC_ww', [(.2, -.02), (.23, 0), (.2, .02), (.17, 0), (.2, -.02)], P(2.72, 1.8, 1.25), STEEL, 32, rot=(90, 0, 0)); [strut('NC_wws', P(2.72, 1.8, 1.25), P(2.72 + .2 * math.cos(a), 1.8, 1.25 + .2 * math.sin(a)), .013, STEEL, 6) for a in (.5, 2.6, 4.7)]
    box('panel', (.4, .16, .6), P(4.05, 2.1, 1.45), GREY, .03); box('NC_ps', (.24, .02, .16), P(4.05, 2.01, 1.58), 'emissive@7FD6A0~e=2.5', 0); [cyl('NC_pb', .03, .04, P(3.95 + .1 * i, 2.0, 1.3), RED if i == 0 else YEL, rot=(90, 0, 0), seg=12) for i in range(3)]
    # frosted lamps: caged bulkhead lights along both jambs and big pendant lanterns
    for s in (-1, 1):
        for z in (2.6, 5.4, 8.2): x = s * 7.3; box('lb', (.62, .2, .95), P(x, 1.0, z), DARK, .05); box('NC_lg', (.44, .26, .74), P(x, .86, z), 'emissive@FFD9A6~e=11', .1, seg=3); [box('NC_lc', (.5, .02, .03), P(x, .71, z + q), DARK, .005) for q in (-.22, 0, .22)]; box('NC_lc', (.03, .02, .8), P(x, .71, z), DARK, .005); sphere('NC_ice', .3, P(x + .05, .85, z - .52), 'plaster@E6EEF2~rough=.35', 16, (1.1, .6, .55)); [cyl('NC_icl', .035, L_, P(x + dx, .8, z - .6 - L_ / 2), 'plaster@E6EEF2~rough=.25', rot=(180, 0, 0), seg=8, r2=.004, bevel=0) for dx, L_ in ((-.2, .45), (-.08, .7), (.06, .35), (.17, .55))]
    # approach: concrete apron, bollards, guard booth, conduit
    box('apr', (24, 24, .5), P(0, -11.5, -.2), 'concrete_apron~dust=.45', .06)
    for s in (-1, 1):
        for q in range(4): lathe('boll', [(.001, 1.05), (.2, 1.0), (.24, .9), (.24, 0), (.34, -.05)], P(s * 8.8, -4 - q * 5, 0), YEL, 24); cyl('NC_bl', .19, .1, P(s * 8.8, -4 - q * 5, 1.08), 'emissive@FFC27A~e=7', seg=20)
        pipe('NC_cond', [P(s * 12.0, -1.1, 0), P(s * 12.0, -1.1, 13.4), P(s * 9.0, -1.0, 13.7), P(s * 3.4, -1.0, 13.7)], .09, STEEL, 10); pipe('NC_cond', [P(s * 12.3, -1.1, 0), P(s * 12.3, -1.1, 9.4), P(s * 14, -1.6, 9.6)], .06, STEEL, 10)
    box('booth', (3, 2.4, 2.7), P(-11.6, -6.5, 1.35), C1, .06); box('NC_bw', (1.9, .08, .9), P(-11.6, -7.72, 1.75), 'screen', .02); box('bwf', (2.1, .1, 1.1), P(-11.6, -7.69, 1.75), DARK, .02); box('broof', (3.5, 2.9, .22), P(-11.6, -6.5, 2.8), CONC, .05); strut('barr', P(-9.9, -9, 1), P(-4.4, -9, 1.02), .07, 'metal_painted@B7B2A6~dust=.3', 12); box('barrp', (.3, .3, 1.15), P(-9.9, -9, .55), RED, .03)
    marker('door', P(2.72, 1.9, 1.3)); export('mars_gate')

# ------------------------------------------------------------------------------------------------ what shows of Novy Rassvet from the road: beacon tower, lit blocks, vents, skylights. Origin: ground above the gate, y = north
def works():
    reset(); C1, C2 = 'concrete_board@D2B596~dust=.6', 'concrete_panel@CDB094~dust=.65'; LIT = 'emissive@FFB45E~e=5'; LIT2 = 'emissive@FFC078~e=3.5'; WHITE = 'metal_painted@C9BBA4~dust=.55,wear=.5'; CONC = 'concrete_worn@CDB296~dust=.6'; r = random.Random(4)
    # beacon: stepped pylon with buttress fins, a gallery, a lattice crown (the lamp itself is JS)
    x, y = 26, 46
    for w, z0, z1 in ((9.5, -8, 11), (7.4, 11, 26), (5.6, 26, 40)): box('tw', (w, w, z1 - z0), (x, y, (z0 + z1) / 2), C1, .15, taper=.93); box('twc', (w + .7, w + .7, .7), (x, y, z1 - .2), CONC, .1)
    for s in (-1, 1):
        for q in (0, 1): box('fin', (1.1, 1.1, 44) if q else (1.1, 1.1, 44), (x + s * 3.3, y + (3.3 if q else -3.3), 14), C2, .12, taper=.75)
    for z in (15, 18.5, 22, 29, 32, 35):
        for s in (-1, 0, 1): box('NC_w', (.8, .25, 1.7), (x + s * 1.7, y - (3.62 if z < 27 else 2.75), z), LIT, .03); box('NC_w', (.25, .8, 1.7), (x - (3.62 if z < 27 else 2.75), y + s * 1.7, z), LIT, .03)
    cyl('gal', 4.6, .5, (x, y, 40.6), CONC, seg=40); lathe('NC_gr', [(4.4, 41.9), (4.5, 41.9), (4.5, 42.0), (4.4, 42.0)], (x, y, 0), STEEL, 40); [strut('NC_gp', (x + 4.45 * math.cos(a), y + 4.45 * math.sin(a), 40.8), (x + 4.45 * math.cos(a), y + 4.45 * math.sin(a), 41.95), .05, STEEL, 6) for a in [TAU * i / 16 for i in range(16)]]
    cyl('lan', 2.3, 3.2, (x, y, 42.4), LIT2, seg=24); lathe('NC_lr', [(2.6, 44), (3.2, 44.1), (2.0, 45.6), (.5, 46.2), (.01, 46.2)], (x, y, 0), 'metal_painted@8E3526~dust=.3,wear=.4', 32)
    for a in [TAU * i / 12 for i in range(12)]: strut('NC_lm', (x + 2.4 * math.cos(a), y + 2.4 * math.sin(a), 40.8), (x + 2.4 * math.cos(a), y + 2.4 * math.sin(a), 44.1), .09, DARK, 6)
    for a in range(3): t = TAU * a / 3; strut('NC_mast', (x + 1.1 * math.cos(t), y + 1.1 * math.sin(t), 45.6), (x + .25 * math.cos(t), y + .25 * math.sin(t), 61), .10, RED if a else WHITE, 8)
    for i in range(9): z = 46.6 + i * 1.6; k = 1.1 - .85 * (z - 45.6) / 15.4; P = [(x + k * math.cos(TAU * a / 3), y + k * math.sin(TAU * a / 3), z) for a in range(3)]; [strut('NC_mb', P[a], P[(a + 1) % 3], .05, WHITE, 6) for a in range(3)]
    # blocks: people live and work up here too, behind small deep windows
    for bx, by, w, d, h, n in ((-30, 34, 26, 11, 9.5, 3), (-58, 62, 18, 12, 13, 4), (58, 58, 30, 12, 8, 2), (4, 76, 16, 12, 15, 5), (96, 84, 22, 11, 11, 3)):
        box('blk', (w, d, h + 6), (bx, by, h / 2 - 3), C2, .2); box('blkr', (w + .8, d + .8, .6), (bx, by, h + .1), CONC, .1); box('blkp', (w * .3, d * .5, 1.8), (bx + w * .2, by, h + 1.2), GREY, .1); strut('NC_an', (bx - w * .3, by, h), (bx - w * .3, by, h + 7), .07, STEEL, 6)
        for f in range(n):
            for i in range(int(w / 2.4)):
                wx = bx - w / 2 + 1.4 + i * 2.4; z = 1.7 + f * (h - 1.5) / n; box('NC_fr', (1.45, .25, 1.35), (wx, by - d / 2 - .06, z), C1, .04); box('NC_w', (1.05, .1, .95), (wx, by - d / 2 - .16, z), LIT if r.random() < .62 else 'glass_dirty', 0)
    # vents of the tube with lit throats, skylight lanterns, radiators, tanks
    for vx, vy, h in ((-8, 58, 15), (44, 40, 11), (78, 66, 17), (-46, 40, 9)):
        lathe('vent', [(2.6, -6), (2.3, h * .7), (2.7, h * .86), (3.1, h), (2.7, h + .1), (2.3, h * .88), (.01, h * .84)], (vx, vy, 0), 'metal_painted@B09C82~dust=.6,wear=.5', 32); lathe('NC_vb', [(2.42, h * .62), (2.5, h * .62), (2.5, h * .68), (2.42, h * .68)], (vx, vy, 0), RED, 32); lathe('NC_vc', [(.01, h + 2.2), (3.4, h + 1.4), (3.4, h + 1.2), (.01, h + 1.5)], (vx, vy, 0), GREY, 32); [strut('NC_vs', (vx + 2.6 * math.cos(a), vy + 2.6 * math.sin(a), h), (vx + 2.6 * math.cos(a), vy + 2.6 * math.sin(a), h + 1.4), .1, DARK, 6) for a in (.4, 1.97, 3.54, 5.1)]; cyl('NC_vg', 2.2, .1, (vx, vy, h * .9), LIT, seg=24)
    for sx, sy, L in ((14, 26, 16), (-14, 24, 12), (70, 30, 18)):
        box('skb', (L + 1, 6.4, 3.4), (sx, sy, .2), C1, .12)
        for s in (-1, 1): box('NC_skg', (L - .4, .12, 3.3), (sx, sy + s * 1.45, 2.9), LIT2, 0, rot=(s * 58, 0, 0)); [box('NC_skm', (.14, .2, 3.5), (sx - L / 2 + i * L / 8, sy + s * 1.5, 2.95), STEEL, .02, rot=(s * 58, 0, 0)) for i in range(9)]
        box('NC_skr', (L + .4, .5, .4), (sx, sy, 3.9), STEEL, .05)
    for i in range(7): box('radp', (7, .18, 3.2), (-84 + (i % 4) * 8.4, 36 + (i // 4) * 9, 2.2), WHITE, .03, rot=(-18, 0, 0)); strut('NC_rps', (-84 + (i % 4) * 8.4, 36.6 + (i // 4) * 9, -1), (-84 + (i % 4) * 8.4, 36 + (i // 4) * 9, 2), .15, STEEL, 8)
    for i in range(3): lathe('tank', [(.01, 6.6), (1.6, 6.1), (2.6, 4.7), (2.7, 3.4), (2.6, 2.0), (1.6, .7), (.01, .2)], (44 + i * 6.4, 74, 0), WHITE, 32); [strut('NC_tl', (44 + i * 6.4 + 2.3 * math.cos(a), 74 + 2.3 * math.sin(a), -2), (44 + i * 6.4 + 2.3 * math.cos(a), 74 + 2.3 * math.sin(a), 3.4), .12, STEEL, 8) for a in (.8, 2.4, 3.9, 5.5)]
    marker('beacon', (x, y, 42.4)); marker('tip', (x, y, 61.3)); export('mars_works')

# ------------------------------------------------------------------------------------------------ rover, driver on the left, nose +y. Wheels r .46 at x +-1.02, y +1.18 / -1.18
def rover():
    reset(); FR = 'metal_painted@C8C2B4~dust=.4,wear=.5'; WR = .46
    # chassis: ladder frame of tubes and a pan
    for s in (-1, 1): pipe('fr', [(s * .52, -1.85, .72), (s * .52, 1.35, .72), (s * .45, 1.9, .86)], .045, FR, 12, bend=.2); pipe('sill', [(s * .86, -.72, .62), (s * .86, .82, .62), (s * .52, 1.2, .7)], .038, FR, 10, bend=.15); strut('out', (s * .5, -.7, .7), (s * .86, -.72, .62), .035, FR, 10)
    for y in (-1.8, -1.1, -.3, .5, 1.3): strut('cr', (-.52, y, .72), (.52, y, .72), .035, FR, 10)
    box('pan', (1.0, 3.0, .05), (0, -.2, .76), 'metal_plate~dust=.55', .01); box('floor', (1.66, 1.5, .035), (0, .1, .685), 'metal_plate~dust=.6', .008); box('belly', (.86, 2.3, .22), (0, -.25, .58), DARK, .04)
    # nose: battery box with fins, bumper bar, tow hooks, lamps
    box('nose', (1.0, .72, .34), (0, 1.55, .93), WHITE, .06, seg=3); [box('NC_fin', (.86, .012, .1), (0, 1.3 + i * .07, 1.13), ALU, .003) for i in range(8)]
    pipe('bump', [(-.78, 1.86, .62), (-.72, 2.02, .66), (.72, 2.02, .66), (.78, 1.86, .62)], .035, DARK, 10); [strut('NC_bs', (s * .45, 1.86, .8), (s * .45, 2.02, .66), .028, DARK, 8) for s in (-1, 1)]
    for s in (-1, 1): cyl('lampb', .125, .14, (s * .36, 1.96, .96), DARK, rot=(90, 0, 0), seg=28); cyl('NC_lamp', .105, .02, (s * .36, 2.035, .96), 'emissive@FFF3DC~e=14', rot=(90, 0, 0), seg=28); lathe('NC_lr', [(.105, 0), (.13, 0), (.13, .03), (.105, .03)], (s * .36, 2.06, .96), STEEL, 28, rot=(90, 0, 0)); box('NC_tail', (.16, .03, .07), (s * .42, -1.93, .82), 'emissive@FF2A16~e=5', .01)
    # suspension arms per corner (static part)
    for s in (-1, 1):
        for y in (-1.18, 1.18): [strut('NC_wb', (s * .5, y + d, .62), (s * .82, y, .50), .026, STEEL, 8) for d in (-.2, .2)]; [strut('NC_wbu', (s * .5, y + d, .80), (s * .80, y, .66), .02, STEEL, 8) for d in (-.13, .13)]; strut('NC_damp', (s * .56, y, 1.0), (s * .76, y, .56), .035, YEL, 10); lathe('NC_spring', [(.05 + .012 * (i % 2), .0 + i * .02) for i in range(18)], (s * .60, y, .60), DARK, 12, rot=(0, s * -24, 0))
        for y, L in ((1.18, 1.25), (-1.18, 1.25)): # fenders: thin curved sheets with a rolled lip
            v = []; n = 12
            for i in range(n + 1): a = rad(28 + 124 * i / n); [v.append((s * x, y + math.cos(a) * r_, .46 + math.sin(a) * r_)) for x, r_ in ((.83, .57), (1.22, .57), (1.24, .545))]
            f = [q if s > 0 else q[::-1] for i in range(n) for q in ((3 * i, 3 * i + 3, 3 * i + 4, 3 * i + 1), (3 * i + 1, 3 * i + 4, 3 * i + 5, 3 * i + 2))]; o = mesh('NC_fend', v, f, 'metal_painted@A8562A~dust=.55,wear=.6', angle=50); md = o.modifiers.new('s', 'SOLIDIFY'); md.thickness = .012; apply_mods(o); uv_metres(o); strut('NC_fs', (s * .55, y, .84), (s * .95, y, 1.02), .018, FR, 8)
    # seats: sling of straps and pads
    for s in (-1, 1):
        x = s * .42; box('seat', (.50, .5, .09), (x, -.32, .98), 'fabric@6A6350~dust=.45', .035, rot=(6, 0, 0), seg=3); box('back', (.50, .09, .64), (x, -.63, 1.30), 'fabric@6A6350~dust=.35', .035, rot=(-12, 0, 0), seg=3); box('head', (.3, .08, .18), (x, -.735, 1.74), 'fabric@6A6350~dust=.3', .03, rot=(-12, 0, 0), seg=3)
        for q in (-1, 1): pipe('NC_sf', [(x + q * .27, -.05, .72), (x + q * .27, -.08, .95), (x + q * .27, -.58, .93), (x + q * .27, -.77, 1.72)], .017, FR, 8); box('NC_belt', (.045, .012, .62), (x + q * .13, -.575, 1.32), 'fabric@2E2C2A~dust=.3', .003, rot=(-12, 0, 0))
    box('mid', (.24, .62, .28), (0, -.28, .92), GREY, .04); pipe('stick', [(0, -.08, 1.05), (0, -.06, 1.26), (0, -.08, 1.33)], .018, STEEL, 8); box('NC_grip', (.09, .06, .13), (0, -.085, 1.37), RUB, .025); [cyl('NC_kn', .018, .03, (-.06 + .04 * i, -.42, 1.07), YEL if i % 2 else RED, seg=12) for i in range(4)]
    # dash: angled console, hood, screens and gauges (lit faces are DYN so JS can draw on them)
    box('dash', (1.34, .22, .26), (0, .78, 1.12), GREY, .04, rot=(-24, 0, 0)); box('hood', (1.38, .30, .025), (0, .74, 1.29), DARK, .008, rot=(-6, 0, 0)); [strut('NC_ds', (s * .5, .9, .74), (s * .5, .84, 1.05), .03, FR, 8) for s in (-1, 1)]
    A = 24; ca, sa = math.cos(rad(A)), math.sin(rad(A)); D = lambda x, u, d=0: (x, .78 - (.11 + d) * ca - u * sa * -0 + u * -sa * -1 * 0 - 0 + u * 0 + u * sa, 1.12 + u * ca - (.11 + d) * -sa * 0 + (.11 + d) * sa * 0 - (.11 + d) * -0 + (.11 + d) * 0)
    FN = Euler((rad(-A), 0, 0)).to_matrix(); D = lambda x, u, d=0.: tuple(Vector((0, .78, 1.12)) + FN @ Vector((x, -.11 - d, u)))
    box('NC_bez', (.44, .02, .2), D(-.40, .005, .008), BLK, .008, rot=(-A, 0, 0)); mesh('DYN_screen', [(-.2, 0, -.085), (.2, 0, -.085), (.2, 0, .085), (-.2, 0, .085)], [(0, 1, 2, 3)], 'screen', loc=D(-.40, .005, .021), rot=(-A, 0, 0), smooth=False)
    for i, (x, u, r_) in enumerate(((-.085, .028, .056), (.047, .028, .056), (.166, .034, .044), (.272, .034, .044))): # deep cowls with a glass; faces and needles are drawn by JS on DYN_g
        lathe('NC_gz', [(r_, 0), (r_ + .012, 0), (r_ + .013, .02), (r_ + .009, .032), (r_ + .002, .030), (r_, .02)], D(x, u, .004), DARK, 28, rot=(90 - A, 0, 0)); mesh(f'DYN_g{i}', [(-r_, 0, -r_), (r_, 0, -r_), (r_, 0, r_), (-r_, 0, r_)], [(0, 1, 2, 3)], 'screen', loc=D(x, u, .006), rot=(-A, 0, 0), smooth=False)
        for q in range(4): a_ = TAU * q / 4 + .785; cyl('NC_gs', .0035, .004, D(x + math.cos(a_) * (r_ + .02), u + math.sin(a_) * (r_ + .02), .002), STEEL, rot=(90 - A, 0, 0), seg=6, bevel=0)
    mesh('DYN_dashface', [(-.665, 0, -.125), (.665, 0, -.125), (.665, 0, .125), (-.665, 0, .125)], [(0, 1, 2, 3)], 'screen', loc=D(0, 0, .0015), rot=(-A, 0, 0), smooth=False)
    # right-hand block: breakers, guarded switch, big rotary, grab rail, checklist on a clip
    for i in range(6): box('NC_brk', (.016, .014, .026), D(.405 + i * .028, .012, .007), BLK, .003, rot=(-A + 14 * (1 if i != 4 else -1), 0, 0))
    cyl('NC_rot', .024, .03, D(.60, .02, .015), DARK, rot=(90 - A, 0, 0), seg=24, bevel=.004); box('NC_rotm', (.005, .006, .036), D(.60, .02, .032), 'plastic@E6DFCC', .001, rot=(-A, 28, 0)); box('NC_grd', (.03, .03, .045), D(.60, -.07, .012), RED, .006, rot=(-A - 12, 0, 0))
    pipe('grab', [(.30, .645, 1.235), (.30, .575, 1.262), (.62, .575, 1.262), (.62, .645, 1.235)], .011, YEL, 10, bend=.03); pipe('pad', [(-.68, .60, 1.297), (.68, .60, 1.297)], .026, 'leather@2B2622~dust=.5', 14)
    box('NC_clip', (.06, .012, .016), (-.02, .70, 1.316), STEEL, .003, rot=(-6, 0, 8)); mesh('DYN_note', [(-.075, -.10, 0), (.075, -.10, 0), (.075, .10, 0), (-.075, .10, 0)], [(0, 1, 2, 3)], 'paper', loc=(0, .72, 1.3085), rot=(-6, 0, 8), smooth=False)
    lathe('NC_cup', [(.001, 0), (.036, 0), (.043, .11), (.040, .11), (.034, .006), (.001, .006)], (.42, .74, 1.30), 'metal_brushed~dust=.3', 24); lathe('NC_cupr', [(.046, 0), (.050, .02), (.046, .022)], (.42, .74, 1.33), DARK, 24)
    box('NC_rad', (.20, .10, .10), (.13, .80, 1.352), GREY, .012, rot=(0, 0, -6)); [cyl('NC_rk', .013, .02, (.075 + .055 * i, .742 - .004 * i, 1.345), DARK, rot=(90, 0, -6), seg=16) for i in range(3)]; box('NC_rled', (.05, .003, .014), (.13, .7475, 1.378), 'emissive@FFB45A~e=3', 0, rot=(0, 0, -6)); tube('NC_coil', [(.20 + .010 * math.cos(q * 1.05), .73 - q * .0016 + .010 * math.sin(q * 1.05), 1.335 - .0042 * q) for q in range(70)], .0028, BLK, 5)
    # split windscreen: scratched polycarbonate in a thin frame (JS gives the dust and the wiper sweep)
    mesh('DYN_glass', [(-.645, .800, 1.335), (.645, .800, 1.335), (.612, .555, 1.90), (-.612, .555, 1.90)], [(0, 1, 2, 3)], 'glass', smooth=False); [strut('NC_gfr', a_, b_, .011, DARK, 8) for a_, b_ in (((-.65, .80, 1.33), (.65, .80, 1.33)), ((-.616, .553, 1.905), (.616, .553, 1.905)), ((0, .80, 1.33), (0, .553, 1.905)))]
    cyl('NC_wm', .022, .05, (-.36, .815, 1.345), DARK, rot=(65, 0, 0), seg=16); strut('NC_wa', (-.36, .835, 1.352), (-.13, .765, 1.52), .005, DARK, 6); strut('NC_wb2', (-.23, .815, 1.40), (-.045, .725, 1.63), .007, RUB, 6)
    # mirror on the left pillar, map lamp, straps, floor clutter, pedals
    strut('NC_mira', (-.695, .70, 1.63), (-.84, .72, 1.64), .009, FR, 8); box('NC_mirb', (.17, .025, .11), (-.90, .72, 1.64), DARK, .015, rot=(0, 0, -20)); box('NC_mirg', (.150, .004, .092), (-.905, .7065, 1.64), 'chrome~rough=.06,dust=.25', .002, rot=(0, 0, -20))
    pipe('NC_gn', [(.05, .84, 1.31), (.06, .83, 1.50), (.02, .74, 1.60), (-.02, .66, 1.58)], .007, BLK, 6, bend=.05); lathe('NC_gl2', [(.001, .04), (.014, .036), (.022, 0), (.019, 0), (.001, .03)], (-.02, .655, 1.565), DARK, 14)
    for x, m in ((-.52, RUB), (-.36, RUB)): box('NC_ped', (.08, .02, .12), (x, .98, .80), m, .006, rot=(-40, 0, 0)); strut('NC_peds', (x, .98, .80), (x, 1.04, .98), .01, STEEL, 6)
    for s in (-1, 1): pipe('NC_strap', [(s * .66, .30, 2.13), (s * .655, .28, 2.0), (s * .655, .18, 1.97), (s * .66, .14, 2.135)], .010, 'fabric@2E2C2A~dust=.4', 6, bend=.05)
    lathe('NC_gaff', [(.030, -.024), (.055, -.024), (.055, .024), (.030, .024), (.030, -.024)], (.52, .70, 1.33), 'fabric@8C8A84~dust=.3', 28)
    for i in range(9): cyl('NC_sw', .008, .03, D(-.12 + i * .055, -.075, .012), STEEL, rot=(70 - A, 0, 0), seg=8, bevel=0); box('NC_swp', (.03, .004, .03), D(-.12 + i * .055, -.075, .002), DARK, .002, rot=(-A, 0, 0))
    for i in range(4): cyl('NC_led', .006, .006, D(.40 + i * .03, .06, .004), ['emissive@66E08A~e=5', 'emissive@66E08A~e=5', 'emissive@FFB040~e=5', 'emissive@552010~e=1'][i], rot=(90 - A, 0, 0), seg=10, bevel=0)
    # steering yoke on its own node
    o = lathe('DYN_steer', [(.165, -.014), (.175, -.010), (.179, 0), (.175, .010), (.165, .014), (.155, .010), (.151, 0), (.155, -.010), (.165, -.014)], (-.42, .50, 1.20), RUB, 32, rot=(58, 0, 0)); sp = [box('sp', (.31, .024, .012), (0, 0, 0), STEEL, .004), box('sp', (.024, .16, .012), (0, -.08, 0), STEEL, .004), cyl('sp', .045, .05, (0, 0, 0), DARK, seg=28), cyl('sp', .028, .056, (0, 0, 0), ORANGE, seg=24), box('sp', (.022, .07, .02), (.182, .02, 0), 'leather@2B2622~dust=.3', .008), box('sp', (.022, .07, .02), (-.182, .02, 0), 'leather@2B2622~dust=.3', .008)]
    for q in sp: q.parent = None; q.matrix_world = o.matrix_world @ q.matrix_world
    for q in sp: q.name = 'DYN_steer_' + str(sp.index(q))
    bpy.context.view_layer.update()
    for q in sp: mw = q.matrix_world.copy(); q.parent = o; q.matrix_world = mw
    strut('NC_col', (-.42, .52, 1.19), (-.42, .82, .99), .024, STEEL, 10)
    # roll cage, roof net bar, lights
    for s in (-1, 1): pipe('cage', [(s * .72, .92, .74), (s * .70, .80, 1.45), (s * .64, .42, 2.12), (s * .64, -.78, 2.16), (s * .68, -.95, .78)], .028, FR, 12, bend=.22)
    for y, z in ((.44, 2.11), (-.74, 2.15), (-.88, 1.45)): strut('cageb', (-.66, y, z), (.66, y, z), .024, FR, 10)
    pipe('NC_vis', [(-.70, .83, 1.40), (0, .86, 1.42), (.70, .83, 1.40)], .015, FR, 8); box('rooflb', (.7, .08, .09), (0, .50, 2.2), DARK, .02); [box('NC_rl', (.13, .015, .06), (-.24 + .16 * i, .546, 2.2), 'emissive@FFF3DC~e=9', .005) for i in range(4)]
    v = []; [v.append((x, y, 2.19 - .035 * math.sin(math.pi * (x + .62) / 1.24))) for y in (-.74, -.34, .06, .42) for x in np.linspace(-.62, .62, 9)]; mesh('NC_canopy', v, [(9 * j + i, 9 * j + i + 1, 9 * j + i + 10, 9 * j + i + 9) for j in range(3) for i in range(8)], 'fabric@B9A98C~dust=.5', angle=80)
    mesh('NC_canopyb', [(x, y, z - .004) for x, y, z in v], [(9 * j + i + 9, 9 * j + i + 10, 9 * j + i + 1, 9 * j + i) for j in range(3) for i in range(8)], 'fabric@B9A98C~dust=.3', angle=80)
    # rear bed: life-support pack, two tanks, cases, spare wheel, dish, whip
    box('bed', (1.3, .95, .04), (0, -1.45, .82), 'metal_plate~dust=.6', .01); [pipe('NC_br', [(s * .64, -.98, .84), (s * .64, -.98, 1.12), (s * .64, -1.9, 1.12), (s * .64, -1.9, .84)], .016, FR, 8, bend=.06) for s in (-1, 1)]; strut('NC_br2', (-.64, -1.9, 1.12), (.64, -1.9, 1.12), .016, FR, 8)
    box('lss', (.56, .5, .52), (-.30, -1.28, 1.10), WHITE, .05, seg=3); box('NC_lssg', (.4, .02, .22), (-.30, -1.535, 1.12), DARK, .01); [box('NC_lsf', (.38, .012, .012), (-.30, -1.55, 1.04 + i * .035), ALU, .002) for i in range(5)]
    for i in range(2): lathe('o2', [(.001, -.34), (.09, -.31), (.12, -.24), (.12, .24), (.09, .31), (.001, .34)], (.16 + i * .27, -1.18, 1.0), ['metal_painted@B9C6C9~dust=.3', OLIVE][i], 24, rot=(0, 0, 0)); cyl('NC_o2v', .03, .08, (.16 + i * .27, -1.18, 1.37), 'brass~dust=.2', seg=12)
    pipe('NC_h', [(.16, -1.18, 1.4), (.1, -1.1, 1.52), (-.1, -1.1, 1.45), (-.2, -1.15, 1.36)], .014, RUB, 8); box('case', (.7, .34, .26), (.22, -1.66, .98), ORANGE, .03); box('case2', (.5, .3, .2), (-.32, -1.7, .94), OLIVE, .03); [box('NC_cl', (.05, .02, .08), (.05 + .34 * i, -1.835, 1.03), STEEL, .005) for i in range(2)]
    strut('NC_dm', (.58, -1.0, .84), (.58, -1.0, 2.35), .022, FR, 8); lathe('NC_dish', [(.01, 0), (.14, .015), (.27, .06), (.36, .12), (.365, .12), (.27, .05), (.14, .005), (.01, -.01)], (.58, -1.0, 2.40), WHITE, 32, rot=(35, 25, 0)); strut('NC_df', (.58, -1.0, 2.40), (.70, -1.17, 2.66), .008, STEEL, 6); strut('NC_whip', (-.6, -1.86, .84), (-.66, -2.02, 3.0), .006, BLK, 5)
    # wheels: woven metal tyre with chevron grousers, spokes
    for nm, x, y in (('fl', -1, 1.18), ('fr', 1, 1.18), ('rl', -1, -1.18), ('rr', 1, -1.18)):
        W = .17; tyre = [(WR - .055, -W), (WR - .012, -W * .82), (WR, -W * .35), (WR, W * .35), (WR - .012, W * .82), (WR - .055, W), (WR - .11, W * .9), (WR - .11, -W * .9), (WR - .055, -W)]; parts = [lathe('p', tyre, (0, 0, 0), 'rubber@57534E~dust=.62', 56), lathe('p', [(.31, -.12), (.345, -.13), (.345, .13), (.31, .12), (.30, 0), (.31, -.12)], (0, 0, 0), 'aluminium~dust=.4', 48), cyl('p', .10, .22, (0, 0, 0), DARK, seg=28, bevel=.012), cyl('p', .055, .30, (0, 0, 0), STEEL, seg=20)]
        for i in range(36):
            a = 360 * i / 36
            for s in (-1, 1): q = box('p', (.022, .035, W * .98), (0, 0, 0), 'rubber@57534E~dust=.55', .006, seg=1); q.matrix_world = Matrix.Rotation(rad(a), 4, 'Z') @ Matrix.Translation((WR + .004, 0, s * W * .46)) @ Matrix.Rotation(rad(s * 24), 4, 'X'); parts.append(q)
        for i in range(10): a = rad(36 * i); parts.append(strut('p', (.09 * math.cos(a), .09 * math.sin(a), .03), (.315 * math.cos(a + .16), .315 * math.sin(a + .16), .06), .016, 'aluminium~dust=.35', 8)); parts.append(strut('p', (.09 * math.cos(a), .09 * math.sin(a), -.03), (.315 * math.cos(a - .16), .315 * math.sin(a - .16), -.05), .014, 'aluminium~dust=.35', 8))
        by = {}
        for q in parts: by.setdefault(q.data.materials[0].name, []).append(q)
        root = link(bpy.data.objects.new('DYN_w_' + nm, None)); root.location = (x * 1.02, y, WR)
        for k, (m, qs) in enumerate(by.items()):
            bpy.ops.object.select_all(action='DESELECT')
            for q in qs: q.select_set(True)
            bpy.context.view_layer.objects.active = qs[0]; bpy.ops.object.join(); j = bpy.context.view_layer.objects.active; j.name = f'DYN_wm_{nm}_{k}'; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); j.data.transform(Matrix.Rotation(rad(90 * x), 4, 'Y')); j.parent = root
    export('mars_rover')

# ------------------------------------------------------------------------------------------------ 1971: two small landers side by side, 13 m apart, and glass over the prints
def twin():
    reset(); F1 = 'gold_foil@B98A4A~dust=.42'; F2 = 'thermal_blanket~dust=.45'
    def legs(cx, n, r0, r1, z1, m, off=45):
        for i in range(n):
            a = rad(off + 360 * i / n); c, s = math.cos(a), math.sin(a); f = (cx + r1 * c, r1 * s, .12); strut('leg', (cx + r0 * c, r0 * s, z1), f, .055, m, 12); [strut('NC_lb', (cx + r0 * math.cos(a + k), r0 * math.sin(a + k), z1 * .62), (cx + (r1 * .8) * c, (r1 * .8) * s, .55), .026, m, 8) for k in (-.5, .5)]; lathe('foot', [(.01, 0), (.34, .0), (.42, .07), (.40, .10), (.1, .08), (.01, .14)], (f[0], f[1], -.06), m, 28)
    # Soviet: sphere cabin on a torus of tanks
    x = -6.5; lathe('tor', [(1.35 + .5 * math.cos(TAU * i / 20), 1.35 + .5 * math.sin(TAU * i / 20)) for i in range(21)], (x, 0, 0), 'metal_painted@8A8F7C~dust=.5,wear=.4', 48); [cyl('NC_band', .52, .05, (x + 1.35 * math.cos(a), 1.35 * math.sin(a), 1.35), STEEL, rot=(90, 0, math.degrees(a)), seg=24) for a in [TAU * i / 8 for i in range(8)]]
    lathe('cab', [(.01, 1.9), (.8, 1.85), (1.15, 2.05), (1.3, 2.5), (1.34, 2.9), (1.2, 3.4), (.9, 3.85), (.5, 4.12), (.32, 4.18), (.32, 4.45), (.01, 4.45)], (x, 0, 0), 'metal_painted@7E8472~dust=.48,wear=.45', 48); lathe('NC_ring', [(1.33, 2.62), (1.40, 2.68), (1.40, 2.74), (1.33, 2.8)], (x, 0, 0), STEEL, 48); lathe('bellS', [(.18, 1.3), (.2, 1.1), (.38, .8), (.5, .52), (.47, .52), (.17, 1.1)], (x, 0, 0), RUST, 32)
    cyl('hatS', .42, .1, (x + .2, -1.27, 2.85), GREY, rot=(84, 0, 8), seg=32); cyl('NC_pS', .16, .12, (x - .75, -1.0, 3.05), 'glass_dirty~opacity=.9', rot=(80, 0, -36), seg=24); lathe('NC_pSr', [(.16, -.04), (.21, -.04), (.21, .05), (.16, .05)], (x - .75, -1.0, 3.05), STEEL, 24, rot=(80, 0, -36)); legs(x, 4, 1.5, 3.1, 2.2, GREY); ladder((x + .2, -1.95, .0), 2.4, .4, STEEL, .28); [strut('NC_an', (x, 0, 4.4), (x + .9 * math.cos(a), .9 * math.sin(a), 5.5), .012, STEEL, 6) for a in (1, 3.1, 5.2)]
    # American: octagonal descent stage in foil, faceted cabin
    x = 6.5; pr = [(math.cos(rad(22.5 + 45 * i)) * 1.75, math.sin(rad(22.5 + 45 * i)) * 1.75) for i in range(8)]; prism('desc', pr, 1.25, (x, 0, .95), F1, bevel=.05); rough_up(bpy.data.objects['desc'], .02, .3, 0); prism('NC_deck', [(a * 1.03, b * 1.03) for a, b in pr], .08, (x, 0, 2.2), DARK, bevel=.02); [box('NC_foil', (1.2, .05, 1.05), (x + 1.63 * math.cos(rad(45 * i)), 1.63 * math.sin(rad(45 * i)), 1.55), F1 if i % 3 else F2, .02, rot=(R.uniform(-3, 3), 0, 45 * i + 90)) for i in range(8)]
    lathe('bellA', [(.2, 1.0), (.24, .9), (.5, .55), (.62, .35), (.59, .35), (.2, .9)], (x, 0, 0), DARK, 32); o = prism('asc', [(-1.05, -.75), (-.6, -1.1), (.6, -1.1), (1.05, -.75), (1.1, .6), (.6, 1.05), (-.6, 1.05), (-1.1, .6)], 1.5, (x, 0, 2.35), 'aluminium@B8B2A6~dust=.45', bevel=.07); prism('asct', [(-.8, -.6), (.8, -.6), (.8, .7), (-.8, .7)], .35, (x, 0, 3.85), F2, bevel=.08); [(mesh('NC_tw', [(-.21, 0, 0), (.21, 0, 0), (.15, 0, .34), (-.15, 0, .34)], [(0, 1, 2, 3)], 'screen', loc=(x + s * .52, -1.135, 3.17), smooth=False), pipe('NC_twf', [(x + s * .52 + a_, -1.14, 3.17 + b_) for a_, b_ in ((-.21, 0), (.21, 0), (.15, .34), (-.15, .34), (-.21, 0))], .016, GREY, 6, bend=.03)) for s in (-1, 1)]; box('hatA', (.8, .06, .8), (x, -1.12, 2.82), GREY, .05); box('porA', (.9, .8, .05), (x, -1.6, 2.2), 'metal_plate~dust=.5', .01); legs(x, 4, 1.5, 3.2, 2.0, F1, 0); ladder((x, -2.05, 0), 2.25, .42, STEEL, .28)
    for s in (-1, 1): sphere('tk', .42, (x + s * 1.25, .1, 2.95), F2, 24); 
    lathe('NC_dA', [(.01, 0), (.25, .03), (.45, .13), (.46, .13), (.25, .02), (.01, -.01)], (x + .9, .5, 4.6), WHITE, 28, rot=(50, 20, 0)); strut('NC_dAs', (x + .9, .5, 4.1), (x + .9, .5, 4.6), .02, STEEL, 8)
    # the place where the two crews stood: raked ground, four hewn posts and one rope of two strands, red and blue (JS rakes the ground and sets the prints)
    HEWN = 'mars_rock@BFC9CE~dust=.3'; PB = 'brass~dust=.3,rough=.4'; X, Y0, Y1 = 2.0, -4.3, -8.9; posts = [(-X, Y0), (X, Y0), (X, Y1), (-X, Y1)]
    for i, (x, y) in enumerate(posts):
        o = box('post', (.19, .19, 1.3), (x, y, .33), HEWN, .018, rot=(R.uniform(-1.2, 1.2), R.uniform(-1.2, 1.2), R.uniform(-4, 4)), seg=2, taper=.86); rough_up(o, .012, .16, 3, i)
        box('NC_cap', (.205, .205, .035), (x, y, .985), PB, .008); lathe('NC_lant', [(.05, 0), (.058, .012), (.058, .10), (.05, .112), (.001, .112)], (x, y, 1.0), 'emissive@FFC98A~e=9', 20)
        for q in range(4): a_ = TAU * q / 4 + .785; strut('NC_lcage', (x + .068 * math.cos(a_), y + .068 * math.sin(a_), 1.0), (x + .068 * math.cos(a_), y + .068 * math.sin(a_), 1.125), .005, PB, 6)
        lathe('NC_lcap', [(.001, .03), (.05, .02), (.082, 0), (.08, -.008), (.001, -.008)], (x, y, 1.13), PB, 20); lathe('NC_ringp', [(.128, -.02), (.142, 0), (.128, .02), (.114, 0), (.128, -.02)], (x, y, .84), PB, 24)
        for k in range(6): a_ = R.random() * TAU; q = sphere('NC_ft', R.uniform(.05, .11), (x + .19 * math.cos(a_), y + .19 * math.sin(a_), .0), HEWN, 10, (1, R.uniform(.6, .9), R.uniform(.5, .8))); rough_up(q, .02, .1, 0, k + i * 9)
    for i in range(4): # rope: two strands turned round each other on a slack curve
        (ax, ay), (bx, by) = posts[i], posts[(i + 1) % 4]; L = math.hypot(bx - ax, by - ay); ux, uy = (bx - ax) / L, (by - ay) / L; n = int(L / .035); sag = .20 if L < 4.3 else .24
        for k, col in ((0, 'fabric@8A3226~dust=.35'), (1, 'fabric@3A5068~dust=.35')):
            pt = []
            for j in range(n + 1):
                t = j / n; h = .84 - sag * 4 * t * (1 - t); w = t * L / .15 * TAU + k * math.pi; d = .13 + (L - .26) * t; pt.append((ax + ux * d - uy * math.cos(w) * .0135, ay + uy * d + ux * math.cos(w) * .0135, h + math.sin(w) * .0135))
            tube('NC_rope', pt, .0145, col, 7)
        o = box('COL_rope', (L, .12, 1.0), ((ax + bx) / 2, (ay + by) / 2, .5), CONC, 0, rot=(0, 0, math.degrees(math.atan2(uy, ux))))
    # reading stone, a rough block with one cut face
    o = box('pl', (1.0, .52, .92), (0, -10.35, .30), HEWN, .03, taper=.84, seg=3); rough_up(o, .03, .3, 4, 3); box('plt', (.92, .50, .05), (0, -10.42, .80), PB, .01, rot=(28, 0, 0)); box('DYN_plaque', (.84, .42, .015), (0, -10.434, .832), 'brass~dust=.10,rough=.36', .004, rot=(28, 0, 0))
    # what people leave here. 1971 helmet, mugs, flowers of cut tin, cairns, lamps, two pennants tied to one stick each
    hx, hy = -1.25, -9.55; sphere('helm', .165, (hx, hy, .17), 'plastic@D8D2C4~dust=.45,rough=.45', 40, (1, 1.08, 1)); sphere('NC_visor', .160, (hx + .012, hy - .022, .172), 'gold_foil~dust=.35,rough=.16', 40, (.93, 1.07, .72)); lathe('NC_hring', [(.13, 0), (.152, .008), (.152, .035), (.13, .045), (.12, .02), (.13, 0)], (hx, hy, .0), ALU, 36); [cyl('NC_hp', .022, .03, (hx + s_ * .162, hy + .01, .17), DARK, rot=(0, 90, 0), seg=14) for s_ in (-1, 1)]
    def mug(x, y, m, a): lathe('NC_mug', [(.001, 0), (.036, 0), (.040, .01), (.040, .085), (.042, .09), (.037, .088), (.036, .012), (.001, .010)], (x, y, .005), m, 22); pipe('NC_mh', [(x + .039 * math.cos(a), y + .039 * math.sin(a), .075), (x + .072 * math.cos(a), y + .072 * math.sin(a), .068), (x + .072 * math.cos(a), y + .072 * math.sin(a), .030), (x + .039 * math.cos(a), y + .039 * math.sin(a), .022)], .005, m, 6, bend=.015)
    mug(1.12, -9.55, 'plastic@C9CEC6~dust=.35,rough=.3', .4); mug(1.24, -9.50, 'plastic@3E5C78~dust=.35,rough=.3', 2.2); mug(-.78, -9.72, 'plastic@8E3526~dust=.35,rough=.3', 1.2)
    def tinflowers(x, y, n, sd):
        r = random.Random(sd); lathe('NC_vase', [(.001, 0), (.052, 0), (.052, .012), (.046, .018), (.044, .20), (.047, .215), (.041, .215), (.040, .02), (.001, .02)], (x, y, 0), 'brass~dust=.25,rough=.38', 24)
        for i in range(n):
            a_, l = r.random() * TAU, r.uniform(.05, .15); tip = (x + math.cos(a_) * l, y + math.sin(a_) * l, r.uniform(.32, .46)); pipe('NC_stem', [(x + math.cos(a_) * .02, y + math.sin(a_) * .02, .05), (x + math.cos(a_) * l * .4, y + math.sin(a_) * l * .4, .24), tip], .003, 'metal_painted@4F5A3C~dust=.3', 5, bend=.05); m = r.choice(['metal_painted@9C2F22~dust=.25,wear=.3', 'metal_painted@C9A23C~dust=.25,wear=.3', 'metal_painted@CFC9BC~dust=.25,wear=.3'])
            tilt = (r.uniform(-25, 25), r.uniform(-25, 25), 0)
            for k in range(6):
                w = TAU * k / 6; c_, s_ = math.cos(w), math.sin(w); q = [(0, 0, 0), (.022 * c_ - .010 * s_, .022 * s_ + .010 * c_, .010), (.040 * c_, .040 * s_, .006), (.022 * c_ + .010 * s_, .022 * s_ - .010 * c_, .010)]
                mesh('NC_pet', q, [(0, 3, 2, 1)], m, loc=tip, rot=tilt, smooth=False); mesh('NC_pet', [(x_, y_, z_ - .0008) for x_, y_, z_ in q], [(0, 1, 2, 3)], m, loc=tip, rot=tilt, smooth=False)
            sphere('NC_eye', .009, tip, 'brass~dust=.2', 8)
    tinflowers(.78, -9.78, 9, 3); tinflowers(-1.75, -9.45, 6, 8); tinflowers(2.45, -8.75, 7, 12)
    def cairn(x, y, n, sd):
        r = random.Random(sd); z = -.01
        for i in range(n): w = .125 * .80 ** i * r.uniform(.9, 1.1); th = w * r.uniform(.42, .60); nv = r.randint(7, 9); asp = r.uniform(.68, .9); ol = [(w * r.uniform(.86, 1.08) * math.cos(TAU * k / nv), w * asp * r.uniform(.86, 1.08) * math.sin(TAU * k / nv)) for k in range(nv)]; q = prism('cairn' if i == 0 else 'NC_cairn', ol, th, (x + r.uniform(-.012, .012), y + r.uniform(-.012, .012), z), ['mars_rock@BFC9CE~dust=.3', 'mars_rock@8E8C8A~dust=.2', 'mars_rock@F2DCC8~dust=.35'][(i + sd) % 3], rot=(r.uniform(-3, 3), r.uniform(-3, 3), r.random() * 360), bevel=th * .3); z += th * .94
    cairn(1.72, -9.75, 5, 21); cairn(-2.55, -8.9, 5, 33); cairn(1.95, -10.0, 4, 45); cairn(-2.45, -4.0, 5, 57)
    def jar(x, y): lathe('NC_jar', [(.001, .008), (.038, .008), (.040, .09), (.030, .105), (.001, .105)], (x, y, 0), 'emissive@FFB866~e=5', 18); lathe('NC_jl', [(.001, .135), (.034, .13), (.036, .10), (.034, .098)], (x, y, 0), PB, 18); lathe('NC_jb', [(.045, 0), (.045, .012), (.001, .012)], (x, y, 0), PB, 18)
    for x, y in ((-.42, -9.62), (1.42, -9.85), (-1.62, -9.72), (.45, -9.55), (2.3, -4.05)): jar(x, y)
    for x, col, lean in ((-2.18, '8A3226', 5), (-2.10, '3A5068', -6)):
        top = (x + math.sin(rad(lean)) * 1.25, -9.32, 1.22); strut('NC_stick', (x, -9.3, -.05), top, .008, STEEL, 8); v, F = [], []
        for i in range(9):
            t = i / 8; w = .17 * (1 - t * .85); wob = math.sin(t * 5 + lean) * .025 * t
            v += [(top[0] + t * .42, top[1] + wob, top[2] - .02 - t * .09), (top[0] + t * .42, top[1] + wob * 1.5, top[2] - .02 - t * .09 - w)]
        F = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(8)]; mesh('NC_pen', v, F, f'fabric@{col}~dust=.3', angle=80); mesh('NC_pen', [(p[0], p[1] + .002, p[2]) for p in v], [q[::-1] for q in F], f'fabric@{col}~dust=.3', angle=80)
    marker('rope', (0, (Y0 + Y1) / 2, 0))
    export('mars_twin')

def wreck():
    """six-wheel survey rover, dead for thirty years, nose down in sand. Everything hangs on a tilted frame: P() turns body coordinates into the set's"""
    reset(); PNT = 'metal_painted@C8C2B2~dust=.42,wear=.62'; PN2 = 'metal_painted@8F8C82~dust=.45,wear=.6'; AL = 'aluminium~dust=.35'; ROT = (-7, 5, 0); M = Euler([rad(q) for q in ROT]).to_matrix(); O_ = Vector((0, 0, .80))
    P = lambda x, y, z: tuple(O_ + M @ Vector((x, y, z))); RT = lambda x=0, y=0, z=0: tuple(math.degrees(q) for q in (M @ Euler((rad(x), rad(y), rad(z))).to_matrix()).to_euler())
    # warm box: a dark core with separate skin panels, frame rails, screws along every edge
    box('core', (1.02, 1.62, .40), P(0, 0, 0), DARK, .02, rot=ROT)
    for sd in (-1, 1):
        for y, w in ((-.56, .46), (-.02, .56), (.55, .50)): box('NC_skin', (.022, w - .012, .355), P(sd * .52, y, 0), PNT if y != -.02 else PN2, .006, rot=ROT)
        for z in (-.2, .2): strut('NC_rail', P(sd * .535, -.84, z), P(sd * .535, .84, z), .018, AL, 8)
        for y in (-.77, -.36, -.28, .23, .33, .78):
            for z in (-.15, 0, .15): cyl('NC_bolt', .009, .012, P(sd * .534, y, z), STEEL, rot=RT(0, 90, 0), seg=6, bevel=0)
        box('NC_louv', (.012, .30, .20), P(sd * .535, -.02, .02), DARK, .003, rot=ROT); [box('NC_lv', (.03, .29, .006), P(sd * .545, -.02, -.06 + .032 * i), AL, .002, rot=RT(0, sd * 28, 0)) for i in range(6)]
    for e in (-1, 1):
        for x in (-.27, .27): box('NC_skin', (.51, .022, .355), P(x, e * .82, 0), PNT, .006, rot=ROT)
        for x in (-.49, -.03, .03, .49): [cyl('NC_bolt', .009, .012, P(x, e * .834, z), STEEL, rot=RT(90, 0, 0), seg=6, bevel=0) for z in (-.15, 0, .15)]
    box('NC_plate', (.24, .006, .13), P(-.27, -.836, .04), 'brass~dust=.3', .002, rot=ROT)
    # foil blanket torn off the belly
    v = []; [v.append(P(-.5 + i * .1, .84 + .05 * math.sin(i * 1.7) + .05 * j, -.16 - .055 * j + .03 * math.sin(i * 2.3 + j * 1.9))) for j in range(5) for i in range(11)]; F = [(j * 11 + i, j * 11 + i + 1, j * 11 + i + 12, j * 11 + i + 11) for j in range(4) for i in range(10) if not (j > 1 and i in (3, 4, 8))]; mesh('NC_foil', v, F, FOIL, angle=20); mesh('NC_foil', v, [q[::-1] for q in F], FOIL, angle=20)
    # deck: overhanging tray, one wing of solar cells folded out and cracked, instruments
    box('deck', (1.34, 1.78, .03), P(0, 0, .235), AL, .006, rot=ROT); [strut('NC_lip', P(sd * .67, -.89, .26), P(sd * .67, .89, .26), .014, AL, 8) for sd in (-1, 1)]; [strut('NC_lip', P(-.67, e * .89, .26), P(.67, e * .89, .26), .014, AL, 8) for e in (-1, 1)]
    for i in range(6):
        for j in range(5):
            if R.random() > .20: box('NC_cell', (.195, .172, .008), P(-.53 + .206 * i, -.02 - .183 * j + .02, .257 + R.random() * .004), 'screen~rough=.28', .002, rot=RT(R.uniform(-1.5, 1.5), R.uniform(-1.5, 1.5), 0))
    box('NC_wing', (.66, 1.1, .022), P(1.02, -.28, .12), AL, .004, rot=RT(0, 22, 0)); [box('NC_cell', (.19, .172, .008), P(.80 + .2 * i * .93, -.70 + .183 * j, .222 - .2 * i * .375), 'screen~rough=.28', .002, rot=RT(0, 22, 0)) for i in range(3) for j in range(5) if R.random() > .25]; [cyl('NC_hin', .02, .12, P(.69, y, .235), STEEL, rot=RT(90, 0, 0), seg=12) for y in (-.7, -.28, .14)]
    box('NC_e1', (.34, .26, .16), P(-.36, .55, .33), PNT, .015, rot=ROT); [box('NC_fin', (.32, .008, .05), P(-.36, .45 + .033 * i, .43), AL, .001, rot=ROT) for i in range(7)]; box('NC_e2', (.22, .3, .1), P(.02, .62, .30), DARK, .012, rot=ROT); cyl('NC_cal', .05, .03, P(.02, .42, .265), 'copper~dust=.3', rot=ROT, seg=24); strut('NC_gno', P(.02, .42, .27), P(.02, .42, .36), .004, BLK, 6)
    lathe('NC_uhf', [(.045, 0), (.045, .02), (.03, .03), (.03, .30), (.042, .31), (.042, .33), (.001, .335)], P(-.56, .12, .25), PNT, 20, rot=ROT); strut('NC_whip', P(.58, .8, .25), P(.70, .95, 1.35), .005, STEEL, 6)
    # radioisotope generator on the tail
    lathe('rtg', [(.001, -.24), (.10, -.24), (.13, -.21), (.13, .21), (.10, .24), (.001, .24)], P(0, -1.12, .06), PN2, 28, rot=RT(62, 0, 0)); [box('NC_rf', (.008, .13, .42), tuple(Vector(P(0, -1.12, .06)) + (M @ Euler((rad(62), 0, 0)).to_matrix() @ Vector((.185 * math.cos(a), .185 * math.sin(a), 0)))), DARK, .002, rot=tuple(math.degrees(q) for q in (M @ Euler((rad(62), 0, 0)).to_matrix() @ Euler((0, 0, a + math.pi / 2)).to_matrix()).to_euler())) for a in [TAU * i / 8 for i in range(8)]]
    for sd in (-1, 1): strut('NC_rt', P(sd * .22, -.82, .12), P(sd * .1, -1.05, .1), .016, AL, 8); strut('NC_rt', P(sd * .22, -.82, -.12), P(sd * .1, -1.10, -.02), .016, AL, 8)
    # rocker and bogie, hubs, wheels with treads, some half buried
    for s_ in (-1, 1):
        x = s_ * .74; piv = P(s_ * .60, .10, .02); cyl('NC_pv', .085, .16, piv, STEEL, rot=RT(0, 90, 0), seg=28); W = [(s_ * .98, .98, .10, 14), (s_ * .98, -.14, .25, 3), (s_ * .98, -1.02, .27, -8)]
        bog = (x, -.52, .60); pipe('NC_rock', [piv, (x, .62, .72), (x, .98, .47)], .042, PNT, 12, bend=.08); pipe('NC_rock2', [piv, (x, -.2, .76), bog], .042, PNT, 12, bend=.08); cyl('NC_pv2', .06, .13, bog, STEEL, rot=(0, 90, 0), seg=24); pipe('NC_bg', [(x, -.14, .50), (x, -.32, .62), bog, (x, -.80, .62), (x, -1.02, .52)], .036, PNT, 12, bend=.07)
        for wx, y, z, t in W:
            cyl('NC_st', .05, .16, (x, y, z + .28), DARK, seg=20); pipe('NC_fork', [(x, y, z + .30), (x, y, z + .02), (wx - s_ * .10, y, z)], .028, AL, 10, bend=.05); lathe('NC_hub', [(.001, -.12), (.055, -.12), (.075, -.05), (.075, .10), (.05, .13), (.001, .13)], (wx, y, z), AL, 24, rot=(0, 90, t))
            lathe('wh', [(.255, -.145), (.272, -.15), (.272, -.12), (.262, -.115), (.266, 0), (.262, .115), (.272, .12), (.272, .15), (.255, .145), (.252, 0), (.255, -.145)], (wx, y, z), 'aluminium~dust=.5,wear=.6', 48, rot=(0, 90, t)); Rz = Euler((0, 0, rad(t))).to_matrix()
            for i in range(24): a = TAU * i / 24; q = Rz @ Vector((0, .272 * math.cos(a), .272 * math.sin(a))); box('NC_gr', (.27, .010, .016), (wx + q.x, y + q.y, z + q.z), DARK, .002, rot=(math.degrees(a) + 90, 0, t))
            for i in range(8):
                a = TAU * (i + .5) / 8; q0 = Rz @ Vector((s_ * .03, .07 * math.cos(a), .07 * math.sin(a))); q1 = Rz @ Vector((s_ * .07, .17 * math.cos(a + .22), .17 * math.sin(a + .22))); q2 = Rz @ Vector((s_ * .02, .255 * math.cos(a), .255 * math.sin(a))); o = Vector((wx, y, z)); tube('NC_sp', [o + q0, o + q1, o + q2], .008, AL, 6)
    # neck and camera head, slumped forward
    cyl('NC_mb', .075, .08, P(.42, .72, .29), DARK, rot=ROT, seg=28); mt = P(.47, 1.0, 1.16); strut('mast', P(.42, .72, .3), mt, .033, PNT, 20); strut('NC_cl', P(.40, .69, .5), P(.445, .955, 1.12), .008, BLK, 6); cyl('NC_mj', .05, .10, mt, STEEL, rot=RT(0, 90, 0), seg=24); hc = Vector(mt) + Vector((.02, .10, .06)); hr = (34, 6, 8); HM = Euler([rad(q) for q in hr]).to_matrix(); box('cam', (.46, .17, .16), tuple(hc), PNT, .02, rot=hr); box('NC_vis', (.48, .10, .008), tuple(hc + HM @ Vector((0, .10, .087))), AL, .002, rot=hr)
    for x, r in ((-.15, .038), (.15, .038), (0, .058)): lathe('NC_len', [(.001, .0), (r * .82, .0), (r * .82, .05), (r, .05), (r, -.04)], tuple(hc + HM @ Vector((x, .085, 0))), BLK, 28, rot=(hr[0] - 90, hr[1], hr[2])); cyl('NC_gl', r * .8, .008, tuple(hc + HM @ Vector((x, .105, 0))), 'glass_dirty~opacity=.95', rot=(hr[0] - 90, hr[1], hr[2]), seg=24)
    # dish: ribbed bowl, feed on three legs, gimbal
    g = Vector(P(-.38, -.62, .27)); strut('NC_dsp', tuple(g), tuple(g + Vector((0, 0, .34))), .026, AL, 14); dc = g + Vector((-.02, -.03, .42)); dr = (42, -34, 0); DM = Euler([rad(q) for q in dr]).to_matrix(); box('NC_gim', (.09, .09, .12), tuple(dc - Vector((0, 0, .06))), DARK, .012, rot=dr)
    lathe('NC_dish', [(.02, .0)] + [(r, .42 * r * r) for r in (.08, .14, .20, .26, .32, .36)] + [(.368, .058), (.36, .046)] + [(r, .42 * r * r - .010) for r in (.32, .26, .2, .14, .08, .02)], tuple(dc), PNT, 56, rot=dr); [tube('NC_rib', [dc + DM @ Vector((r * math.cos(a), r * math.sin(a), .42 * r * r - .014)) for r in (.04, .14, .24, .35)], .006, AL, 5) for a in [TAU * i / 12 for i in range(12)]]; [strut('NC_leg', tuple(dc + DM @ Vector((.27 * math.cos(a), .27 * math.sin(a), .03))), tuple(dc + DM @ Vector((.02 * math.cos(a), .02 * math.sin(a), .25))), .005, AL, 6) for a in (0.3, 2.4, 4.5)]; cyl('NC_fd', .032, .06, tuple(dc + DM @ Vector((0, 0, .25))), BLK, rot=dr, seg=18)
    # arm with its turret resting on the ground
    s0 = P(-.34, .86, -.05); cyl('NC_sh', .06, .13, s0, STEEL, rot=RT(0, 90, 0), seg=24); el = (-.50, 1.42, 1.02); wr = (-.42, 1.92, .40); strut('NC_a1', s0, el, .03, PNT, 16); cyl('NC_ej', .05, .11, el, STEEL, rot=(0, 90, 0), seg=24); strut('NC_a2', el, wr, .025, PNT, 16); cyl('NC_wj', .045, .10, wr, STEEL, rot=(0, 90, 0), seg=22)
    cyl('NC_tur', .085, .10, (wr[0], wr[1] + .03, wr[2] - .10), DARK, rot=(0, 90, 0), seg=28); [cyl('NC_tl', .034, .13, (wr[0], wr[1] + .03 + .11 * math.cos(a), wr[2] - .10 + .11 * math.sin(a)), m_, rot=(math.degrees(a) - 90, 0, 0), seg=20) for a, m_ in ((-1.9, 'copper~dust=.3'), (-.5, PN2), (.7, AL), (3.1, DARK))]
    tube('NC_w1', [Vector(s0) + Vector((.05, .02, .02)), Vector((-.36, 1.15, .72)), Vector((-.43, 1.40, .93)), Vector((-.40, 1.62, .66)), Vector((-.37, 1.86, .37))], .008, BLK, 6); tube('NC_w2', [P(.3, .84, .1), P(.36, .98, -.06), P(.30, 1.06, -.30), P(.42, 1.22, -.42), P(.38, 1.42, -.44)], .008, BLK, 6); tube('NC_w3', [P(-.2, .55, .26), P(.02, .3, .262), P(.3, .45, .262), P(.40, .66, .27)], .009, BLK, 6)
    box('panel', (.52, .40, .014), (1.72, -1.05, .035), AL, .004, rot=(3, -4, 30)); box('COL_b', (1.4, 2.0, .7), (0, 0, .7), DARK, 0); export('mars_wreck')

def drill():
    reset()
    for i in range(3): a = rad(90 + 120 * i); strut('leg', (2.3 * math.cos(a), 2.3 * math.sin(a), -.1), (.22 * math.cos(a), .22 * math.sin(a), 7.2), .06, YEL, 12); cyl('ft', .3, .08, (2.3 * math.cos(a), 2.3 * math.sin(a), 0), DARK, seg=20); b = rad(210 + 120 * i); [strut('NC_ht', ((2.3 - .3 * z) * math.cos(a), (2.3 - .3 * z) * math.sin(a), z), ((2.3 - .3 * z) * math.cos(b), (2.3 - .3 * z) * math.sin(b), z), .025, YEL, 8) for z in (1.6, 4.2)]
    cyl('crown', .34, .3, (0, 0, 7.25), DARK, seg=24); cyl('rod', .055, 7.4, (0, 0, 3.5), STEEL, seg=16); box('head', (.5, .44, .9), (0, 0, 3.6), ORANGE, .05); cyl('motor', .2, .5, (.1, 0, 4.3), DARK, seg=24); lathe('collar', [(.12, .5), (.2, .5), (.3, .05), (.6, -.05)], (0, 0, 0), STEEL, 28); lathe('spoil', [(1.5, -.1), (.95, .18), (.6, .42), (.36, .3), (.3, .0)], (0, 0, 0), 'mars_dust', 40); rough_up(bpy.data.objects['spoil'], .09, .5, 1, 2)
    pipe('NC_h', [(0, .2, 3.9), (.6, 1.1, 2.6), (1.6, 2.4, .3), (3.6, 3.2, .1), (5.1, 3.2, .5)], .04, RUB, 8, bend=.8); box('gen', (1.7, 1.0, 1.1), (6.0, 3.2, .62), OLIVE, .06); [box('NC_gg', (1.2, .02, .04), (6, 2.69, .5 + i * .09), DARK, .005) for i in range(6)]; [cyl('NC_gw', .22, .14, (6 + sx * .6, 3.2 + sy * .5, .2), RUB, rot=(90, 0, 0), seg=24) for sx in (-1, 1) for sy in (-1, 1)]; cyl('NC_ex', .05, .7, (6.5, 3.4, 1.45), RUST, seg=12)
    # shelter: half cylinder tent with ribs, core racks, table with trays
    n = 18; L = 4.6; v = [(6.2 + (k - .5) * L * 0 - 11.2 + k * L, 2.1 + 1.55 * math.cos(math.pi * i / n), 1.65 * math.sin(math.pi * i / n) ** .85 - .05) for k in np.linspace(0, 1, 13) for i in range(n + 1)]; v = [(x, y, z * (1 - .035 * (1 - abs(math.cos(math.pi * 3 * (x + 5) / L))))) for x, y, z in v]; mesh('tent', v, [(k * 19 + i, k * 19 + i + 1, (k + 1) * 19 + i + 1, (k + 1) * 19 + i) for k in range(12) for i in range(n)], 'fabric@A65E34~dust=.5', angle=70); [mesh('tend', [(x, 2.1 + 1.55 * math.cos(math.pi * i / n), 1.65 * math.sin(math.pi * i / n) ** .85 - .05) for i in range(n + 1)], [tuple(range(n + 1))[::q]], 'fabric@9A5430~dust=.5') for x, q in ((-5.0, -1), (-.42, 1))]; box('NC_zip', (.03, .75, 1.35), (-.39, 2.1, .65), 'fabric@5E3A26~dust=.4', .01); [cable('NC_guy', (-5 + k * 4.6, 2.1 + s * 1.2, 1.1), (-5 + k * 4.6, 2.1 + s * 3.1, .02), .0, .008, 'fabric@D8C9A8') for k in (0, .5, 1) for s in (-1, 1)]
    box('tab', (1.9, .75, .05), (3.0, -2.0, .82), ALU, .01, rot=(0, 0, 12)); [strut('NC_tl', (3 + x, -2 + y, 0), (3 + x * .95, -2 + y, .8), .02, STEEL, 8) for x in (-.8, .8) for y in (-.25, .25)]
    for j in range(3): box('tray', (.56, .6, .05), (2.42 + j * .6, -2.12 + j * .12, .87), 'wood_oak~dust=.35', .006, rot=(0, 0, 12)); [cyl('NC_core', .028, .5, (2.23 + j * .6 + i * .085, -2.15 + j * .12 + i * .018, .915), R.choice(['mars_rock', 'basalt', 'mars_rock@D8C0A8', 'mars_gravel']), rot=(90, 0, 12), seg=12) for i in range(5)]
    for i in range(3): box('rk', (1.2, .36, .22), (4.6 + (i % 2) * .1, -3.1, .12 + i * .23), R.choice([OLIVE, WHITE, ORANGE]), .02, rot=(0, 0, R.uniform(-6, 6)))
    box('NC_stool', (.38, .38, .05), (2.7, -2.9, .48), ORANGE, .02); [strut('NC_stl', (2.7 + x, -2.9 + y, 0), (2.7 - x, -2.9 - y, .46), .012, STEEL, 6) for x, y in ((.17, .17), (-.17, .17))]; strut('NC_fl', (1.2, 4.6, 0), (1.2, 4.6, 3.2), .025, STEEL, 8); strut('NC_lp', (4.2, -.6, 0), (4.2, -.6, 2.4), .03, YEL, 8); box('NC_lph', (.3, .14, .2), (4.2, -.66, 2.42), DARK, .02); box('NC_lpe', (.24, .02, .14), (4.2, -.74, 2.42), 'emissive@FFF0D6~e=12', 0); export('mars_drill')

def mast():
    reset(); H = 26; L = lambda k, z: ((.8 - .5 * z / H) * math.cos(TAU * k / 3), (.8 - .5 * z / H) * math.sin(TAU * k / 3), z); box('b', (3, 3, .5), (0, 0, .08), CONC, .07)
    for k in range(3): strut('l', L(k, .2), L(k, H), .055, RED if 0 else 'metal_painted@A8452E~dust=.25,wear=.6', 10)
    for s in range(18):
        z0, z1 = .3 + s * 1.42, .3 + (s + 1) * 1.42; [strut('NC_x', L(k, z0), L((k + 1) % 3, z1), .022, WHITE if s % 6 > 2 else 'metal_painted@A8452E~dust=.25,wear=.6', 6) for k in range(3)]; [strut('NC_h', L(k, z1), L((k + 1) % 3, z1), .02, GREY, 6) for k in range(3)]
    for a, z in ((40, 19), (200, 21.5), (300, 15)): c, s = math.cos(rad(a)), math.sin(rad(a)); lathe('NC_dish', [(.02, 0), (.5, .05), (.9, .18), (1.2, .36), (1.22, .36), (.9, .15), (.5, .02), (.02, -.03)], (.75 * c, .75 * s, z), WHITE, 40, rot=(0, 90, a)); strut('NC_fd', (.75 * c, .75 * s, z), (1.5 * c, 1.5 * s, z), .02, STEEL, 6); cyl('NC_fh', .08, .14, (1.5 * c, 1.5 * s, z), DARK, rot=(0, 90, a), seg=16)
    strut('top', (0, 0, H), (0, 0, H + 3.4), .04, ALU, 8); [strut('NC_dp', (-.7, 0, H + z), (.7, 0, H + z), .015, ALU, 6) for z in (1, 1.7, 2.4, 3.1)]; box('NC_bc', (.16, .16, .2), (0, 0, H + 3.45), 'emissive@FF3A20~e=20', .03); [cable('NC_guy', L(k, z), (11 * math.cos(TAU * k / 3), 11 * math.sin(TAU * k / 3), -.4), .012, .012, STEEL) for k in range(3) for z in (12, 23)]; [box('anch', (.7, .7, .7), (11 * math.cos(TAU * k / 3), 11 * math.sin(TAU * k / 3), -.1), CONC, .06) for k in range(3)]
    box('plin', (1.6, 1.2, 1.7), (1.9, -1.7, -.72), CONC, .05, rot=(0, 0, 20)); box('cab', (1.1, .7, 1.7), (1.9, -1.7, .95), GREY, .04, rot=(0, 0, 20)); box('cabd', (.92, .04, 1.5), (2.03, -2.06, .96), WHITE, .02, rot=(0, 0, 20)); box('DYN_radio', (.5, .10, .42), (1.80, -2.13, 1.32), DARK, .02, rot=(0, 0, 20)); box('NC_rs', (.2, .012, .09), (1.72, -2.205, 1.42), 'emissive@FFB45A~e=3.5', 0, rot=(0, 0, 20)); [cyl('NC_rk', .028, .04, (1.70 + .1 * i, -2.215 + .036 * i, 1.24), STEEL, rot=(90, 0, 20), seg=16) for i in range(3)]; pipe('NC_mic', [(2.0, -2.12, 1.2), (2.08, -2.2, .95), (2.0, -2.2, .75), (2.1, -2.1, .5)], .01, BLK, 6); pipe('NC_cab', [(1.9, -1.4, .15), (1.2, -.9, .1), (.6, -.2, .3), (.5, -.1, 3)], .04, RUB, 8); export('mars_mast')

# ------------------------------------------------------------------------------------------------ rocks: 12 shapes, unit size, three LODs in one file
def rocks():
    from mathutils import noise; reset()
    kinds = [('angular', (1, .82, .68), 9, .0), ('angular', (1, .7, .62), 11, .15), ('block', (1, .8, .7), 7, .0), ('slab', (1.1, .85, .26), 8, .0), ('slab', (1, .72, .18), 7, .5), ('vent', (1.1, .62, .52), 6, .0), ('vent', (1, .55, .6), 5, .0), ('angular', (1, .86, .60), 14, .0), ('block', (1, .7, .5), 9, .0), ('layered', (1.05, .8, .5), 6, 1.), ('layered', (1, .7, .72), 7, 1.), ('chunk', (.95, .9, .85), 14, .0)]
    for i, (kind, sc, cuts, lay) in enumerate(kinds):
        r = random.Random(100 + i); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=6, radius=1.0); P = np.array([v.co[:] for v in bm.verts]); D = P / np.linalg.norm(P, axis=1)[:, None]
        t = np.full(len(D), {'round': 1.0, 'vent': 1.02}.get(kind, 1.08)); k = 130 if kind != 'vent' else 60
        pl = []
        for _ in range(cuts):
            n = np.array([r.gauss(0, 1), r.gauss(0, 1), r.gauss(0, 1) * (.8 if kind != 'slab' else .3)]); n /= np.linalg.norm(n); pl.append((n, r.uniform(.55, .92)))
        if kind in ('slab', 'layered'): pl += [(np.array([0, 0, 1.]), .8), (np.array([.08, .05, -1.]), .8)]
        if kind == 'block': pl += [(np.array(q, float), r.uniform(.62, .78)) for q in ((1, .1, 0), (-1, .12, .05), (.05, 1, .1), (.1, -1, 0), (.05, 0, 1))]
        for n, d in pl:
            n = n / np.linalg.norm(n); c = D @ n; q = np.where(c > .05, d / np.maximum(c, .05), 9); h = np.clip(.5 + .5 * (q - t) * k / 4, 0, 1); t = q * (1 - h) + t * h - (4 / k) * h * (1 - h) * .5
        Q = D * t[:, None]; off = np.empty(len(D))
        for j, p in enumerate(Q):
            a = Vector(p) + Vector((i * 7.3, 0, 0)); f = noise.fractal(a * 1.6, 1, 2, 3) * .05 + noise.fractal(a * 6, 1, 2, 5) * (.026 if kind != 'vent' else .008) + max(0, noise.noise(a * 2.6) - .25) * -.10
            if kind == 'vent': f += math.sin(p[1] * 16 + noise.noise(a * 2) * 5) * .012 - max(0, noise.noise(a * 7)) * .035
            if lay: z = p[2] * (9 if lay == 1 else 14) + noise.noise(a * 1.3) * 1.6; e = z - math.floor(z); f += lay * (-.055 * math.exp(-((e - .5) / .13) ** 2) + .035 * noise.noise(Vector((math.floor(z) * 3.7, a.x * .8, a.y * .8))))
            off[j] = f
        Q = Q + D * off[:, None]; Q *= np.array(sc); Q /= np.abs(Q[:, :2]).max(); Q[:, 2] -= Q[:, 2].min()
        for v, p in zip(bm.verts, Q): v.co = p
        me = bpy.data.meshes.new('r'); bm.to_mesh(me); bm.free()
        for l, tris in enumerate((4200, 700, 140, 36)):
            o = link(bpy.data.objects.new(f'DYN_rock_{i}_{l}', me.copy())); md = o.modifiers.new('d', 'DECIMATE'); md.ratio = tris / len(me.polygons); apply_mods(o); o.data.materials.append(mat('mars_rock')); o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons)); o.data.set_sharp_from_angle(angle=rad((40, 34, 24, 1)[l]))
            # normals of the coarse ones come from the fine mesh
            if 0: src = bpy.data.objects[f'DYN_rock_{i}_0']; md = o.modifiers.new('n', 'DATA_TRANSFER'); md.object = src; md.use_loop_data = True; md.data_types_loops = {'CUSTOM_NORMAL'}; md.loop_mapping = 'POLYINTERP_NEAREST'; apply_mods(o)
            uv_metres(o)
    export('mars_rocks')

if __name__ == '__main__':
    for n in sys.argv[1:]: t = time.time(); globals()[n](); print(n, f'{time.time() - t:.0f}s', flush=True)
