"""MV Perihelion interior.  run, one zone at a time so each command stays short: tools/slot /root/w/bl/bin/python tools/bl/ship.py <zones to bake, letters of fnwb, or - for none> [scale=1] [samples factor=1]
Zones: f flight deck, n node, w wardroom, b berth (own lamp).  Every run builds everything and exports with the newest bake of each zone.  "art" only writes the label atlas.
Blender axes: +Y forward (bow).  Flight deck y 0..2.7, node -1.9..0, wardroom -7.4..-1.9, cupola on starboard."""
from ship_life import *
WHAT = sys.argv[1] if len(sys.argv) > 1 else '-'; KS, KP_ = [float(sys.argv[i]) if len(sys.argv) > i else 1 for i in (2, 3)]
SIZES = {z: (int(a * KS), max(2, int(b * KP_))) for z, (a, b) in dict(f=(2048, 22), n=(1024, 40), w=(2048, 22), b=(1024, 48)).items()}
reset()
SEQ = [('sw_batt', ('MAIN', 'BATT')), ('sw_pump', ('FUEL', 'PUMPS')), ('sw_guid', ('GUID', 'INTRNL')), ('sw_arm', ('ARM', 'ASCENT')), ('sw_ign', ('COMMIT', ''))]
LINER, PAD = 'metal_painted@C9C3AD~wear=.3', 'quilt@AFAA94'
def facet(BL, BR, TR, TL, holes=(), mat=LINER, deep=.13, frame_mat='metal_painted@8E928A~wear=.6', glass=True, rad=.07, bolts=True, lip=.045):
    """flat wall from 4 corners (seen from inside), with thick window frames"""
    BL, BR, TR, TL = map(Vector, (BL, BR, TR, TL)); m = frame(BL, BR - BL, TL - BL); inv = m.inverted(); q = [tuple((inv @ p).xy) for p in (BL, BR, TR, TL)]
    with at(m):
        if not holes: ringfill(q, None, I4, mat); ringfill(q, None, I4, 'seal', z=-.05, lm=0); return m  # the seal is an outer skin that only casts shadow: it gives the paper-thin wall a thickness the sun cannot leak through
        # split the wall between the holes so each piece has one hole
        n = len(holes); parts = []
        for i in range(n):
            f0, f1 = i / n, (i + 1) / n; L = lambda a, b, f: (a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f); parts.append([L(q[0], q[1], f0), L(q[0], q[1], f1), L(q[3], q[2], f1), L(q[3], q[2], f0)])
        for pt, ins in zip(parts, holes):
            H = rquad(inset(pt, ins), rad); O = rquad(inset(pt, ins - lip), rad + lip * .7); ringfill(pt, H, I4, mat); ringfill(pt, H, I4, 'seal', z=-.05, lm=0)
            ringfill(O, H, I4, frame_mat, z=.014); loft(O, 0, O, .014, I4, frame_mat, .5); loft(H, .014, H, -deep, I4, frame_mat); Hs = rquad(inset(pt, ins + .012), rad - .008)
            for z in (-.03, -deep + .015): ringfill(H, Hs, I4, 'rubber', z=z, lm=.6)
            if glass:
                ringfill(H, None, I4, 'glass_dirty~opacity=.02', z=-.032, lm=0); ringfill(H, None, I4, 'glass~opacity=.02', z=-deep + .013, lm=0)
            C = rquad(inset(pt, ins - lip * .5), rad + lip * .3); acc = 0
            if bolts:
                for i in range(len(C)):
                    a, b = Vector(C[i]), Vector(C[(i + 1) % len(C)]); l = (b - a).length; k = int(l / .075) if l > .1 else (1 if i % 3 == 1 else 0)
                    for j in range(k): p = a.lerp(b, (j + .5) / k); screw(p.x, p.y, .0052, .014)
    return m

# =============================================================== FLIGHT DECK
c0 = Vector((0, .7))
FW = {}
plan = [(-1.75, 0), (-1.75, 1.2), (-1.42, 2.15), (-.76, 2.7), (.76, 2.7), (1.42, 2.15), (1.75, 1.2), (1.75, 0)]
def ring(z, s): return [Vector((x * s, y if i in (0, 7) else .7 + (y - .7) * s, z)) for i, (x, y) in enumerate(plan)]
Z = [(0, 1), (1.12, 1), (1.92, .8), (2.22, .55)]; RG = [ring(*a) for a in Z]
for i in range(7):  # seen from inside, left to right runs i -> i+1
    a, b = i, i + 1
    facet(RG[0][a], RG[0][b], RG[1][b], RG[1][a], mat='metal_painted@7F877F~wear=.4')
    if i in (1, 2, 4, 5): FW[i] = facet(RG[1][a], RG[1][b], RG[2][b], RG[2][a], holes=[.095])
    elif i == 3: FW[i] = facet(RG[1][a], RG[1][b], RG[2][b], RG[2][a], holes=[.095, .095])
    else: facet(RG[1][a], RG[1][b], RG[2][b], RG[2][a])
    facet(RG[2][a], RG[2][b], RG[3][b], RG[3][a])
ringfill([(p.x, p.y) for p in RG[3]], None, T(0, 0, 2.22) @ Rx(180) @ S(1, -1, 1) if False else T(0, 0, 0), LINER, z=2.22, flip=True)
ringfill([(p.x, p.y) for p in RG[0]][::-1], None, I4, 'linoleum@5C6660', z=0)
for lv in range(3): # light seal behind every seam
    for i in range(1, 7): o = Vector((RG[lv][i].x, RG[lv][i].y - .7, 0)).normalized() * .062; tube([RG[lv][i] + o, RG[lv + 1][i] + o], .046, 'seal', sides=6, lm=0)
    if lv: pts = [RG[lv][i] + Vector((RG[lv][i].x, (RG[lv][i].y - .7) * (0 if i in (0, 7) else 1), 0)).normalized() * .062 + Vector((0, 0, .02 * (lv - 1.3))) for i in range(8)]; tube(pts, .042, 'seal', sides=6, lm=0, bend=.01)
# seams, ribs and hand-worn trim along the window posts
for i in range(1, 7):
    for a, b, m_, r in ((1, 2, 'metal_painted@8E928A~wear=.7', .02), (2, 3, 'metal_painted@8E928A~wear=.5', .014)): tube([RG[a][i], RG[b][i]], r, m_, sides=10)
for lv in (1, 2): tube([RG[lv][i] for i in range(0, 8)], .013 if lv == 1 else .018, 'rubber' if lv == 1 else 'metal_painted@8E928A~wear=.6', sides=8, bend=.01)
for i in (1, 6): # grab handles on the posts
    p, q = RG[1][i], RG[2][i]; d = (Vector((0, .9, p.z)) - p).normalized() * .055; tube([p.lerp(q, .2), p.lerp(q, .2) + d, p.lerp(q, .8) + d, p.lerp(q, .8)], .011, 'rubber', bend=.03)
# quilted pads on the sloped side ceiling and aft walls
for sx in (-1, 1):
    m = frame((sx * 1.18, .5, 2.07), (0, -sx, 0), Vector((-sx * .44, 0, .3))); quilt(.82, .42, m @ T(0, 0, .006))
    m = frame((sx * 1.575, .55, 1.52), (0, -sx, 0), Vector((-sx * .35, 0, .8))); quilt(.95, .62, m @ T(0, 0, .006)); 
    with at(m):
        for y in (-.2, .2): strap(.9, .03, 0, y, .022, .024, 'fabric@5E6A4E', vert=False)
        handrail(.4, T(0, 0, .02) @ Rz(90) if False else T(0, .36, .0))
        label(-.3, -.06, 1, .12, .026); pillow((.24, .3, .05), T(.22, -.03, .04), 'fabric@52625A', n=6, wr=.004)
        with at(T(.22, -.03, .07)): sticker(0, .02, .15, .2, lab(['ASCENT', 'CHECKLIST', 'MV PERIHELION', 'REV 118'], (238, 226, 170), kind='b'), z=.003); 

# ---- main instrument panel
def mpanel(m, w, h, seed, fn, base=PANEL):
    with at(m): P = Panel(w, h, base, seed=seed); fn(P); P.done(); return P
tilt = Vector((0, .16, .38))
MP = frame((0, 1.93, .895), (1, 0, 0), tilt)
def centre(P):
    # captain's ADI, map, CRT, annunciators; interactive launch switches at lower left
    P.screen(-.445, .062, .19, .19, 'scr_adi', 'ATTITUDE'); P.screen(.445, .062, .19, .19, 'scr_adi', 'ATTITUDE'); P.screen(-.16, .055, .26, .2, 'scr_nav', 'TRAJECTORY', keys=6); P.screen(.18, .055, .26, .2, 'scr_asc', 'PROFILE', keys=6)
    P.gauge(-.595, .135, .036, 'CABIN', 'kPa', (0, 120), .82); P.gauge(-.595, .04, .036, 'MACH', 'x1', (0, 25), .1); P.gauge(.595, .135, .036, 'G', 'g', (0, 8), .13, green=(0, .5)); P.gauge(.595, .04, .036, 'HE', 'MPa', (0, 40), .72); P.gauge(-.595, -.055, .036, 'O2', '%', (0, 100), .62); P.gauge(.595, -.055, .036, 'N2', '%', (0, 100), .7)
    P.group('LAUNCH SEQUENCE', -.51, -.076, -.235, -.188, lw=1.4); P.group('ENG', -.215, -.095, -.03, -.188); P.toggles(-.19, -.142, 5, 1, dx=.034); P.group('RCS / GMBL', -.015, -.095, .20, -.188); P.toggles(.01, -.142, 6, 1, dx=.034); P.group('COMM', .22, -.076, .50, -.188); P.toggles(.245, -.118, 5, 2, dx=.036, dy=.046)
    for i, (n, t) in enumerate(SEQ):
        x = -.485 + i * .056; P.txt(x, -.0935, t[0], 2.7); P.txt(x, -.0985 - .0045, t[1], 2.7) if t[1] else None; P.txt(x, -.178, str(i + 1), 3.4, (240, 200, 90)); lampc(x + .021, -.176, f'led_{i + 1}', .004)
        with at(T(x, -.140, 0)):
            cylz(.012, .003, I4, CHR, seg=6, lm=0); cylz(.0085, .007, I4, CHR, seg=12, lm=0)
            with dyn(n, T(0, 0, .006)): lat([(.004, 0), (.0062, .026), (.0062, .026), (.005, .031), (0, .032)], I4, 'metal_painted@C23A22~wear=.6' if i == 4 else CHR, seg=10)
        if i == 4:
            for sx in (-1, 1): cbox((.002, .052, .026), T(x + sx * .0165, -.138, .013), 'metal_painted@A8281C', .0006, lm=0)
        if i < 4: P.line((x + .028, -.10), (x + .028, -.165), lw=.4)
    P.note(-.335, .172, ['she pulls LEFT', 'at max Q - relax'], .10, .036, 3); P.note(.02, .182, ['TRAJ freezes?', 'hit it here ->'], .085, .034, -4, (244, 240, 228), 'rock', (150, 30, 30))
mpanel(MP, 1.32, .40, 11, centre)
for sx in (-1, 1):
    a, b = Vector((sx * .665, 1.93, .895)), Vector((sx * 1.36, 1.335, .895)); d = (b - a if sx > 0 else a - b); nrm = Vector((-sx * .6, -.8, 0)); out = Vector((d.y, -d.x, 0)).normalized(); m = frame((a + b) / 2 , d, Vector((0, 0, .38)) - out * .16)
    def wing(P, sx=sx):
        s = sx; P.screen(s * -.27, .055, .24, .18, 'scr_sys', 'SYSTEMS', keys=5); P.screen(s * .02, .06, .20, .17, 'scr_sys2', 'THERMAL', keys=5)
        for i in range(2):
            for j in range(3): P.gauge(s * (.20 + i * .095), .145 - j * .085, .035, ['RAD', 'LOX', 'CH4', 'H2O', 'BUS A', 'BUS B'][i * 3 + j], ['°C', '%', '%', '°C', 'V', 'V'][i * 3 + j], (0, 40) if i else (0, 100), R.uniform(.45, .75))
        P.group('ELECTRICAL', -.42, -.09, -.13, -.185); P.toggles(-.395, -.135, 8, 1, dx=.035); P.group('ENVIRONMENT', -.11, -.09, .16, -.185); P.toggles(-.085, -.135, 7, 1, dx=.036); P.rotary(.21, -.145, 'CABIN T'); P.rotary(.275, -.145, 'FAN'); P.group('LIGHTING', .315, -.1, .425, -.185); P.toggles(.335, -.142, 3, 1, dx=.034)
        P.note(s * .37, -.045, ['coffee = locker 14', 'NOT 12  - M.'], .095, .036, -3 * s)
    mpanel(m, .90, .40, 20 + sx, wing)
# structure round the panels: kick panel, breakers, lower boxes
KP = frame((0, 1.80, .55), (1, 0, 0), Vector((0, .03, .26)))
def knee(P):
    P.group('ESSENTIAL BUS A', -.62, .115, -.02, -.115); P.breakers(-.60, .078, 24, 5); P.group('ESSENTIAL BUS B', .02, .115, .62, -.115); P.breakers(.045, .078, 24, 5)
mpanel(KP, 1.3, .25, 31, knee, (86, 90, 86))
cbox((1.32, .12, .06), T(0, 1.86, .690), 'metal_painted@6A6F69~wear=.5', .01)
cbox((1.32, .5, .42), T(0, 2.06, .21), 'metal_painted@6A6F69~wear=.5', .01)
for sx in (-1, 1): # wing boxes
    m = frame((sx * 1.03, 1.66, .35), Vector((sx * .695, -.595, 0)) * sx, (0, 0, 1)); cbox((.92, .70, .06), m @ T(0, 0, -.03), 'metal_painted@6A6F69~wear=.5', .01)
    with at(m @ T(0, .0, .002)): 
        for i in range(6): connector(-.33 + i * .07, .12, .014, to=(-.30 + i * .05, -.33), mat=['rubber', 'plastic@C8C0A4', 'plastic@44607E'][i % 3])
        label(.25, .2, 4, .13); label(.25, .05, 5, .11); dhandle(0.2, -.12, .2); 
for sx in (-1, 1): cbox((.05, .05, .44), frame((sx * .665, 1.955, .895), (1, 0, 0), Vector((0, 0, 1)).cross(Vector((1, 0, 0)))) @ Rx(-22), 'metal_painted@6A6F69~wear=.5', .008)
# front ceiling: quilted pads, vents, clipped checklists, so nothing is bare
for i in (1, 2, 3, 4, 5):
    a, b, c, d = [Vector(p) for p in (RG[2][i], RG[2][i + 1], RG[3][i + 1], RG[3][i])]; ce = (a + b + c + d) / 4; w0 = ((b - a).length + (c - d).length) / 2 - .16; h0 = ((d + c) / 2 - (a + b) / 2).length - .10
    m = frame(ce, b - a, (c + d) - (a + b)); quilt(w0, h0, m @ T(0, 0, .004), 'quilt@A8A48F')
    with at(m @ T(0, 0, .02)):
        for yy in (-h0 * .28, h0 * .28): cbox((w0 * 1.04, .022, .004), T(0, yy, .003), 'fabric@5E6A4E', .001, .5)
        if i in (2, 4): sticker(0, 0, .17, .115, lab([['MAX Q', '1.4 g', 'THROTTLE 72%'], ['ABORT MODES', 'I   0:00 - 0:44', 'II  0:44 - 1:11']][i // 4], (238, 226, 170), kind='b'), z=.007, rot=3 - i * 2); cbox((.05, .014, .008), T(0, .06, .01), CHR, .002, lm=0)
        if i == 3: label(-.32, 0, 1, .13, .008); label(.32, 0, 9, .12, .008); pillow((.22, .12, .04), T(0, 0, .02), 'fabric@52625A', n=6, wr=.004)
        if i in (1, 5): cylz(.06, .02, I4, 'plastic@C9C4B2', seg=24); cylz(.045, .03, I4, BLK, seg=24, lm=0)
# glareshield
G = [(1.40, 1.27), (.70, 1.835), (-.70, 1.835), (-1.40, 1.27)]
top = [(-1.75, 1.2), (-1.40, 1.27), (-.70, 1.835), (.70, 1.835), (1.40, 1.27), (1.75, 1.2), (1.42, 2.15), (.76, 2.7), (-.76, 2.7), (-1.42, 2.15)]
ringfill(top, None, I4, 'fabric@24262A', z=1.112); ringfill(top[1:5] + [(.72, 1.95), (-.72, 1.95)], None, I4, BLK, z=1.085, flip=True, lm=.5)
tube([(-1.75, 1.2, 1.10)] + [(x, y, 1.10) for x, y in G[::-1]] + [(1.75, 1.2, 1.10)], .024, 'leather@1C1D20', sides=12, bend=.12)
# annunciator strip on the glareshield
for sx in (-1, 1):
    with at(frame((sx * .42, 1.875, 1.16), (1, 0, 0), Vector((0, .25, 1)))):
        cbox((.40, .095, .07), T(0, 0, -.036), BLK, .006); plate(.37, .072, T(0, 0, .0006), 'scr_ann' + ('' if sx < 0 else '2'), lm=0)
with at(T(0, 1.95, 1.115)): # standby compass / sextant box between them
    cbox((.12, .1, .09), T(0, 0, .045), 'metal_painted@3A3D3E~wear=.6', .01); lat([(.036, 0), (.036, .012), (.036, .012), (.03, .014)], T(0, -.05, .05) @ Rx(90), CHR, seg=20); plate(.058, .058, T(0, -.0525, .05) @ Rx(90), 'scr_adi', lm=0)
# things on the dash: folded cap, pens, a paper chart
with at(T(-.95, 1.9, 1.118) @ Rz(20)): sticker(0, 0, .30, .21, lab(['PORT MERIDIAN  28.5N', 'PAD 2 TO ORBIT, DUE EAST', 'MAX Q 11.2 km', 'STAGE 2:31'], (236, 230, 208), kind='r', head=('DEPARTURE PLATE', (52, 74, 66))), z=.002)
with at(T(1.0, 1.85, 1.118) @ Rz(-25)): sticker(0, 0, .21, .29, lab(['1 BATT', '2 PUMPS', '3 GUIDANCE', '4 ARM', '5 COMMIT', 'then breathe'], (244, 240, 226), kind='mark', fg=(40, 45, 95), align='l'), z=.002)
# ---- pedestal
PM = frame((0, 1.36, .66), (1, 0, 0), Vector((0, .9, .11)))
def ped(P):
    P.group('ENGINES', -.17, .40, .17, .13); P.group('GUIDANCE', -.17, .115, .17, -.13); P.keypad(-.08, 0, 4, 5, .021); P.screen(.095, .04, .10, .075, 'scr_sys2', bezel=.008); P.rotary(.06, -.075, 'MODE'); P.rotary(.13, -.075, 'SEL'); P.group('AUX', -.17, -.145, .17, -.43); P.toggles(-.145, -.19, 5, 2, dx=.036); P.breakers(-.14, -.285, 12, 4)
    for i in range(4):
        x = -.105 + i * .07; a, b = P.px(x - .008, .375), P.px(x + .008, .16); P.dr.rectangle((*a, *b), fill=(14, 14, 14))
        for k, t in enumerate(('FULL', '75', '50', 'IDLE')): P.txt(x + .021, .365 - k * .063, t, 2.1)
        with at(T(x, .345 if i < 3 else .19, 0)):
            cbox((.007, .02, .09), T(0, 0, .045) @ Rx(-8), CHR, .002, lm=0); cbox((.046, .024, .026), T(0, -.012, .095), 'metal_painted@2A2C2C~wear=.8' if i < 3 else 'metal_painted@C98A1E~wear=.8', .008, lm=0)
mpanel(PM, .37, .92, 41, ped); cbox((.36, .88, .60), T(0, 1.36, .33), 'metal_painted@6A6F69~wear=.6', .012)
with at(T(.184, 1.25, .4) @ Rz(90) @ Rx(90)): label(0, 0, 9, .14); pillow((.4, .26, .05), T(.0, -.16, .03), 'fabric@59645A', n=6)
with at(T(-.184, 1.25, .4) @ Rz(-90) @ Rx(90)): label(0, 0.02, 1, .14); pillow((.4, .26, .05), T(.0, -.16, .03), 'fabric@59645A', n=6); 
# ---- side consoles
for sx in (-1, 1):
    m = frame((sx * 1.53, .72, .78), (1, 0, 0), (0, 1, 0)) @ Ry(-sx * 12)
    def side(P, sx=sx):
        P.group('LIFE SUPPORT', -.155, .47, .155, .27); P.toggles(-.125, .425, 6, 3, dx=.05, dy=.055); P.group('OXYGEN', -.155, .255, .155, .06); P.gauge(-.09, .155, .045, 'MASK', 'kPa', (0, 60), .5); P.gauge(.03, .155, .045, 'FLOW', 'L/m', (0, 20), .3); P.rotary(.115, .15, 'REG'); P.group('INTERCOM', -.155, .045, .155, -.13); P.rotary(-.10, -.055, 'VOL'); P.rotary(-.03, -.055, 'XMIT', ('A', 'B', 'C')); P.toggles(.04, -.05, 3, 1); P.group('UTILITY', -.155, -.145, .155, -.47); P.breakers(-.135, -.19, 12, 6)
        P.lamp(-.12, -.40, 'O2 LOW', 'led_off'); P.lamp(-.06, -.40, 'SMOKE', 'led_off'); P.lamp(0, -.40, 'PWR', 'led_g'); connector(.07, -.41, .016, to=(.15, -.44)); 
    with at(m): P = Panel(.34, .98, seed=50 + sx); side(P); P.done()
    cbox((.40, 1.05, .74), T(sx * 1.55, .72, .37), 'metal_painted@7F877F~wear=.5', .012); cbox((.03, 1.05, .03), T(sx * 1.345, .72, .775), 'rubber', .012)
    with at(frame((sx * 1.348, .72, .40), (0, -sx, 0), (0, 0, 1))): rack(1.0, .62, [('l', .30), ('l', .32)], 60 + sx, tracks=False); 
# ---- overhead
OM = frame((0, 1.0, 2.155), (1, 0, 0), Vector((0, -1, .12)))  # reads upright when you look up and forward
OM = frame((0, .98, 2.16), (-1, 0, 0), Vector((0, .99, -.10))); OM = frame((0, .98, 2.15), (1, 0, 0), Vector((0, -.99, .10)))
def over(P):
    P.group('ELECTRICAL', -.5, .30, -.18, .02); P.toggles(-.47, .25, 8, 2, dx=.038, dy=.062); P.breakers(-.475, .115, 12, 3); P.group('ENGINE START', -.16, .30, .16, .02); P.toggles(-.13, .25, 8, 1, dx=.038); P.rotary(-.10, .16, 'IGN A'); P.rotary(-.03, .16, 'IGN B'); P.rotary(.04, .16, 'BLEED'); P.rotary(.11, .16, 'XFEED')
    for i in range(6): P.lamp(-.125 + i * .05, .07, ['ENG1', 'ENG2', 'ENG3', 'TVC', 'HYD', 'CHILL'][i], ['led_g', 'led_g', 'led_g', 'led_a', 'led_g', 'led_g'][i])
    P.group('FIRE', .18, .30, .5, .02)
    for i in range(3): P.button(.23 + i * .11, .235, f'ENG {i + 1} PULL', 'plastic@B8281C', .05, .028)
    P.toggles(.21, .15, 8, 2, dx=.037, dy=.062); P.group('ENVIRONMENTAL', -.5, 0, -.02, -.30); P.toggles(-.47, -.05, 12, 4, dx=.038, dy=.062); P.group('LIGHTS / ICE / COMM', .02, 0, .5, -.30); P.toggles(.05, -.05, 7, 4, dx=.038, dy=.062); P.breakers(.335, -.045, 6, 6); P.note(.40, -.265, ['do not touch!!', '(it bites)'], .09, .04, 5)
mpanel(OM, 1.04, .64, 71, over, (96, 100, 97)); cbox((1.10, .70, .07), T(0, .98, 2.198), 'metal_painted@6A6F69~wear=.5', .01)
# ---- seats
def seat(x, y):
    with at(T(x, y, 0)):
        for sx in (-1, 1): cbox((.04, .75, .03), T(sx * .2, 0, .018), 'aluminium', .004); tube([(sx * .2, -.25, .03), (sx * .2, -.2, .38), (sx * .2, .2, .38), (sx * .2, .28, .03)], .016, 'metal_painted@4C5254~wear=.6', bend=.08)
        cbox((.50, .50, .035), T(0, 0, .39), 'metal_painted@4C5254~wear=.6', .01); BK = T(0, -.30, .80) @ Rx(-10)
        cbox((.52, .035, .98), BK @ T(0, -.06, .06), 'metal_painted@4C5254~wear=.6', .015)
        F = 'fabric@6E6448'; L_ = 'leather@4A3A2C~wear=.5'
        pillow((.50, .50, .10), T(0, .0, .455) @ Rx(3), F, k=8, wr=.004, tuft=(4, 4, .010))
        for sx in (-1, 1): pillow((.09, .46, .13), T(sx * .235, .0, .475), L_, k=6, wr=.003); pillow((.10, .16, .62), BK @ T(sx * .235, .02, .0), L_, k=6, wr=.003)
        with at(BK @ T(0, .0, -.0) @ Rx(-90)): pillow((.44, .74, .085), I4, F, k=8, wr=.004, tuft=(4, 6, .010))
        pillow((.34, .13, .20), BK @ T(0, .02, .47), L_, k=6, wr=.003); 
        for sx in (-1, 1): cbox((.07, .36, .035), T(sx * .305, .02, .665), 'leather@3A332B~wear=.7', .012); tube([(sx * .305, -.12, .655), (sx * .29, -.22, .45)], .014, 'metal_painted@4C5254'); 
        # five point harness lying over the cushions
        W = 'fabric@3C4A66'
        for sx in (-1, 1): 
            tube([(sx * .09, -.33, 1.12), (sx * .085, -.215, .98), (sx * .075, -.19, .80), (sx * .03, -.10, .56)], .001, W)
            for a, b in (((sx * .09, -.30, 1.14), (sx * .085, -.225, .95)), ((sx * .085, -.225, .95), (sx * .06, -.17, .72)), ((sx * .06, -.17, .72), (sx * .02, -.06, .535)), ((sx * .22, -.12, .545), (sx * .03, -.02, .53))):
                a, b = Vector(a), Vector(b); up = Vector((0, 1, .3)) if a.z - b.z > .1 else Vector((0, 0, 1)); y_ = b - a; x_ = y_.cross(up); cbox((.045, y_.length * 1.03, .004), frame((a + b) / 2, x_, y_), W, .001, .6)
            cbox((.055, .03, .012), T(sx * .068, -.185, .80) @ Rx(75), CHR, .003, lm=0)
        cylz(.034, .02, T(0, -.03, .53), CHR, seg=20, lm=0); cylz(.02, .026, T(0, -.03, .53), 'plastic@B8281C', seg=16, lm=0)
seat(-.62, .72); seat(.62, .72)
# control sticks
for x in (-.35, .35):
    with at(T(x, 1.12, .0)): cbox((.09, .12, .5), T(0, 0, .25), 'metal_painted@6A6F69~wear=.6', .01); lat([(.03, .5), (.022, .53), (.012, .55), (.012, .60)], I4, 'rubber', seg=12); pillow((.036, .046, .12), T(0, 0, .655) @ Rx(12), BLK, k=4, n=5, wr=0); cylz(.006, .008, T(0, -.016, .71) @ Rx(40), 'plastic@B8281C', seg=8, lm=0)
for x in (-.75, -.5, .5, .75): cbox((.09, .02, .13), T(x, 1.56, .14) @ Rx(-35), 'metal_plate', .006); tube([(x, 1.6, .1), (x, 1.78, .2)], .01, CHR)
# aft bulkhead of the flight deck and hatches
def bulkhead(y, w, h, z0, face, ho=(.96, 1.26), hz=1.16, mat=LINER, corners=.02, outline=None):
    m = frame((0, y, 0), (face, 0, 0), (0, 0, 1)); O = outline or [(-w / 2, z0), (w / 2, z0), (w / 2, z0 + h), (-w / 2, z0 + h)]; H = [(px, py + hz) for px, py in rrect(ho[0], ho[1], .24, 7)]; H2 = [(px, py + hz) for px, py in rrect(ho[0] + .14, ho[1] + .14, .30, 7)]
    with at(m):
        ringfill(O, H, I4, mat); ringfill(H2, H, I4, 'metal_painted@8E928A~wear=.8', z=.03); loft(H2, 0, H2, .03, I4, 'metal_painted@8E928A~wear=.8'); loft(H, .03, H, -.05, I4, 'metal_painted@8E928A~wear=.9')
        H3 = [(px, py + hz) for px, py in rrect(ho[0] + .07, ho[1] + .07, .27, 7)]
        for i in range(len(H3)):
            a, b = Vector(H3[i]), Vector(H3[(i + 1) % len(H3)]); l = (b - a).length; k = max(1, int(l / .09)) if l > .09 or i % 2 else 0
            for j in range(k): p = a.lerp(b, (j + .5) / k); screw(p.x, p.y, .007, .03)
    return m
fo = [(p.x, p.z) for p in (RG[0][0], RG[0][7], RG[1][7], RG[2][7], RG[3][7], RG[3][0], RG[2][0], RG[1][0])]
mb = bulkhead(.0, 0, 0, 0, -1, outline=[(-x, z) for x, z in fo][::-1])
with at(mb):
    for sx in (-1, 1):
        with at(T(sx * 1.13, 1.0, .02)): rack(.94 if False else .9, 1.55, [('l', .3), ('e', .3), ('b', .4), ('l', .28), ('e', .27)], 80 + sx)
        with at(T(sx * .74, 1.98, .01)): label(0, 0, 9 if sx < 0 else 5, .16)
    sticker(0, 2.03, .52, .15, lab(['MV PERIHELION'], (52, 74, 66), (232, 220, 180), head=('MERIDIAN LINE  -  EST. 1994', (30, 44, 40))), z=.014)
# extinguisher + cables aft
with at(T(-.0, 0, 0)):
    for sx in (-1, 1):
        for k in range(4): droop((sx * (1.70 - k * .03), .05, .8 + k * .05), (sx * (1.72 - k * .02), 1.25, .95 + k * .04), .05, .008, ['rubber', 'plastic@C8C0A4', 'plastic@8A4A2A', 'rubber'][k], wob=.012)
lat([(0, 0), (.05, .008), (.058, .03), (.058, .30), (.045, .34), (.02, .355), (.02, .39)], T(1.2, .16, .02) @ I4, 'metal_painted@B8281C~wear=.5', seg=20)
# mascot hook and flood lamps
with at(T(0, 2.345, 1.79)): cylz(.010, .02, T(0, 0, -.015), CHR, seg=10); lat([(.012 + .0022 * math.cos(math.radians(t)), .0022 * math.sin(math.radians(t))) for t in range(0, 361, 45)], T(0, 0, -.026) @ Rx(90), CHR, seg=14, lm=0)
with dyn('mascot', T(0, 2.255, 1.60) @ S(1.55)):  # knitted lark, string attaches at the origin, body hangs down
    WL = 'fabric@B7894E~scale=.25'
    pillow((.052, .078, .050), T(0, 0, -.045) @ Rx(-12), WL, k=2.3, n=9, wr=.002, seed=1); pillow((.036, .036, .034), T(0, .034, -.022), WL, k=2.1, n=8, wr=.001, seed=2); pillow((.036, .05, .032), T(0, .008, -.054), 'fabric@E9DFC4~scale=.25', k=2.2, n=8, wr=.001, seed=3)
    for sx in (-1, 1): pillow((.010, .06, .034), T(sx * .026, -.006, -.042) @ Rx(-18) @ Rz(sx * 9), 'fabric@6E4A2A~scale=.25', k=2.4, n=7, wr=.002, seed=4); pillow((.0052, .0052, .0052), T(sx * .012, .049, -.018), 'plastic@101010~rough=.2', k=2, n=5, wr=0); tube([(sx * .008, .0, -.068), (sx * .009, .004, -.086), (sx * .009, .012, -.088)], .0013, 'fabric@C8752C')
    lat([(.0055, 0), (0, .014)], T(0, .050, -.024) @ Rx(-90), 'fabric@C8752C~scale=.25', seg=10); pillow((.024, .045, .008), T(0, -.052, -.038) @ Rx(14), 'fabric@6E4A2A~scale=.25', k=3, n=6, wr=.002, seed=5)
    lat([(.0215, 0), (.024, .004), (.0215, .009)], T(0, .024, -.036) @ Rx(-50), 'fabric@A8301E~scale=.25', seg=20)
for sx in (-1, 1):
    with at(T(sx * .62, .30, 2.215) @ Rx(180)): cbox((.34, .13, .03), T(0, 0, .015), ALU, .006); plate(.30, .09, T(0, 0, .0312), 'emissive@FFE3BC~e=17', lm=.4)
    with at(T(sx * 1.0, 1.45, 2.07) @ Rx(180) @ Rz(sx * 40) @ Ry(sx * 30)): cylz(.035, .05, I4, 'metal_painted@3A3D3E~wear=.6', seg=16); cylz(.026, .004, T(0, 0, .05), 'emissive@FFC98A~e=30', seg=16)
    tube([(sx * 1.38, 1.19, 1.075), (sx * .70, 1.80, 1.075)], .004, 'emissive@FFB870~e=5', sides=6, lm=.4)
tube([(-.68, 1.815, 1.075), (.68, 1.815, 1.075)], .004, 'emissive@FFB870~e=5', sides=6, lm=.4)

# ---- lived in: cables taped along the sill, cards, fan, camera, headset, books
bundle([(-1.60, 1.22, 1.128), (-1.38, 1.98, 1.128), (-.74, 2.56, 1.128), (.0, 2.58, 1.128), (.74, 2.56, 1.128), (1.38, 1.98, 1.128), (1.60, 1.22, 1.128)], 4, .0065, ties=.2)
for x, y, r_ in ((-1.50, 1.60, 65), (-1.06, 2.27, 42), (-.35, 2.57, 0), (.42, 2.57, 0), (1.12, 2.22, -42), (1.5, 1.6, -65)):
    with at(T(x, y, 1.114) @ Rz(r_)): pillow((.055, .10, .045), I4, GAFF, k=3, n=6, wr=.002)
for i, xs, tx, ty in ((1, (.20,), 'wipe me', .046), (2, (.32,), 'scratch = 2009, not new', .046), (3, (.38,), 'nose here ->', .046), (4, (.28,), 'sticks when cold', .046), (5, (.7,), 'NO TAPE ON GLASS', .046)):
    with at(FW[i]):
        for x in xs: tag(x, ty, tx, .0145, LR.uniform(-3, 3), w=.15)
        velcro(xs[0] + .16, ty, .0145, .034); velcro(xs[0] + .21, ty, .0145, .034)
with at(T(-1.50, 1.06, 1.17) @ Rz(66) @ Rx(76)): fan(.07)
cbox((.05, .05, .07), T(-1.55, 1.08, 1.11), BLK, .008)
arm([(1.28, 1.33, 1.13), (1.20, 1.60, 1.24), (1.06, 1.78, 1.30)])
with at(T(1.03, 1.80, 1.345) @ Rz(-24) @ Rx(96)): camera(.12)
with at(T(-.42, 2.18, 1.125) @ Rz(20)): book(.15, .20, .022, ['ASCENT', 'ENTRY', 'PERIHELION', 'copy 2'], (214, 120, 60))
with at(T(.50, 2.12, 1.123) @ Rz(-30) @ Rx(-78)): headset()
bundle([(.43, 2.16, 1.12), (.30, 2.02, 1.118), (.14, 2.03, 1.118), (.07, 1.99, 1.12)], 1, .004, ties=0)
for x, y in ((-.22, 2.05), (-.16, 2.05), (.25, 2.24), (.74, 2.2), (-.80, 2.18), (-1.22, 1.62), (1.24, 1.55)): velcro(x, y, 1.113, .045)
with at(T(-1.52, .50, .792) @ Ry(12)): book(.15, .21, .018, ['CREW OPS', 'VOL 3', 'LANDING'], (206, 214, 216), 6); bungee((-.12, .06, .024), (.12, .04, .024))
with at(T(1.52, .42, .792) @ Ry(-12)): book(.15, .21, .025, ['SYSTEMS', 'MALFUNCTION', 'vol 1 of 9'], (226, 196, 90), -8); tablet(.22, .15, 'scr_sys') if False else None
for sx in (-1, 1): # pouches and a water bag on the side pads, hoses behind the seats
    with at(frame((sx * 1.555, .30, 1.42), (0, -sx, 0), Vector((-sx * .35, 0, .8))) @ T(0, 0, .03)): pouch(.12, .19, T(-.14 * sx, .0, .012) @ Rz(4 * sx), 'WATER' if sx < 0 else 'TEA + LEMON', (150, 180, 200)); velcro(.02, .12, .0); tag(.06, -.14, 'Lark' if sx < 0 else 'ask Marguerite', .004)
    bundle([(sx * 1.36, .06, .62), (sx * 1.30, .10, 1.0), (sx * 1.33, .10, 1.4), (sx * 1.16, .12, 1.86), (sx * .82, .10, 2.12)], 5, .008)
with at(T(.62, .30, 1.31) @ Rx(-10)): towel(.34, .34, 'fabric@7C3A34', 5)
for i, (t, x) in enumerate((('PULL 2 = lights', -.36), ('27C sticks', .30))):
    with at(OM): tag(x, .0095 + .0, t, .002, 1 - i * 3, w=.12, h=.018)
with at(MP): tag(-.36, -.0675, 'left to right, breathe', .0015, -1, w=.17, h=.016); tag(.335, -.063, 'M: channel 2', .0015, 1.5, w=.10, h=.016)

ZONE[0] = 'n'
# =============================================================== NODE and WARDROOM (common section)
Y0, Y1 = -7.4, -.1
def section(y0, y1, hole=None):
    """corner standoffs, back walls; racks go on top"""
    L_, yc = y1 - y0, (y0 + y1) / 2
    if not hole: quad3([(-1.34, y0, .0), (-1.34, y1, .0), (-1.34, y1, 2.27), (-1.34, y0, 2.27)], 'metal_painted@8A8F88', None, .25)
    if hole != 'r': quad3([(1.34, y1, .0), (1.34, y0, .0), (1.34, y0, 2.27), (1.34, y1, 2.27)], 'metal_painted@8A8F88', None, .25)
    quad3([(-1.36, y0, .0), (1.36, y0, .0), (1.36, y1, .0), (-1.36, y1, .0)], 'metal_painted@5C6660~wear=.4', None, .25); quad3([(-1.36, y1, 2.27), (1.36, y1, 2.27), (1.36, y0, 2.27), (-1.36, y0, 2.27)], LINER, None, .25)
    for sx in (-1, 1):
        for zc, up in ((.13, 1), (2.13, -1)):
            m = frame((sx * .97, yc, zc), (0, -sx, 0), Vector((sx * .3, 0, up * .28))) if up > 0 else frame((sx * .97, yc, zc), (0, -sx, 0), Vector((-sx * .3, 0, .28)))
            cbox((L_, .40, .012), m, 'metal_painted@B9B49F~wear=.4', .003, faces='Z')
section(-1.9, -.1); section(-3.85, -1.9); section(-5.25, -3.85, 'r'); section(-7.4, -5.25)
def stand(sx, top): 
    zc = 2.13 if top else .13; return frame((sx * .97, 0, zc), (0, -sx, 0), Vector((-sx * .3, 0, .28)) if top else Vector((sx * .3, 0, .28)))
def luminaire(y, sx, e=7, col_='FFF0D8'):
    with at(stand(sx, 1) @ T(-sx * y, 0, .01)):
        cbox((.56, .15, .03), T(0, 0, .008), 'metal_painted@DAD6C8', .006, .5); plate(.50, .10, T(0, 0, .0235), f'emissive@{col_}~e={e}', lm=.5)
        for i in range(11): cbox((.004, .10, .008), T(-.24 + i * .048, 0, .026), 'plastic@E8E4D8', 0, lm=0)
for y in (-1.0, -2.6, -4.5, -5.9): luminaire(y, -1); luminaire(y - .35, 1)
# cable runs and conduits along the standoffs
for sx in (-1, 1):
    for top in (0, 1):
        with at(stand(sx, top)):
            for k in range(3):
                o = -.15 + k * .035 if not top else .13 - k * .03; pts = [(-sx * (Y0 + .2 + i * .35), o + R.uniform(-.006, .006), .022 + R.uniform(0, .012)) for i in range(21)]; tube(pts, R.choice([.008, .011, .006]), R.choice(['rubber', 'plastic@D8D0B8', 'plastic@7A8894', 'plastic@A85A30']), sides=6, bend=.1)
            for i in range(14): y = Y0 + .4 + i * .5; cbox((.02, .13, .012), T(-sx * y, -.115 if not top else .1, .028), 'fabric@2E3338', .002, lm=0)
            for i in range(9):
                y = Y0 + .5 + i * .82; label(-sx * y, .02 if not top else -.12, None, R.choice([.08, .11, .13]), .0078, rot=R.uniform(-2, 2))
                if i % 2 and not top: connector(-sx * (y + .2), .06, .016, to=(-sx * (y + .35), -.12))
def wallm(sx, y, z=1.16, off=1.08): return frame((sx * off, y, z), (0, -sx, 0), (0, 0, 1))
def floorm(y): return frame((0, y, .035), (1, 0, 0), (0, 1, 0))
def ceilm(y): return frame((0, y, 2.235), (1, 0, 0), (0, -1, 0))
RW, RH = 1.0, 1.66
# -- node: suit side (port), side hatch (starboard)
bn = bulkhead(-.1, 2.72, 2.27, 0, 1); b2 = bulkhead(-1.86, 2.72, 2.27, 0, -1); b3 = bulkhead(-1.94, 2.72, 2.27, 0, 1)
for y, zf in ((-.05, .05),): 
    H = [(px, py + 1.16) for px, py in rrect(.952, 1.252, .236, 7)]
    with at(frame((0, -.05, 0), (-1, 0, 0), (0, 0, 1))): loft(H, .08, H, -.08, I4, 'fabric@77786C')
with at(frame((0, -1.9, 0), (-1, 0, 0), (0, 0, 1))): loft(H, .07, H, -.07, I4, 'fabric@77786C')
with at(wallm(1, -1.0)): # round airlock hatch
    ringfill([(-.86, -.86), (.86, -.86), (.86, .86), (-.86, .86)], None, I4, CREAM, z=0); lat([(.72, 0), (.72, .05), (.72, .05), (.60, .05), (.60, .05), (.58, -.02), (.58, -.02), (.5, -.01), (.3, .02), (.0, .03)], T(0, 0, .002), 'metal_painted@B4B5AC~wear=.7', seg=48)
    for i in range(24): a = math.radians(i * 15); screw(math.cos(a) * .66, math.sin(a) * .66, .011, .052)
    for i in range(6): a = math.radians(i * 60 + 30); 
    for i in range(6):
        a = i * 60 + 30
        with at(Rz(a)): cbox((.30, .035, .03), T(.40, 0, .03), 'aluminium', .006); cbox((.06, .07, .05), T(.565, 0, .035), 'metal_painted@C98A1E~wear=.6', .008)
    lat([(.17 + .013 * math.cos(math.radians(t)), .10 + .013 * math.sin(math.radians(t))) for t in range(0, 361, 45)], I4, 'metal_painted@B8281C~wear=.9', seg=32); 
    for i in range(3):
        with at(Rz(i * 120 + 15)): tube([(0, 0, .08), (.17, 0, .10)], .009, 'metal_painted@B8281C~wear=.9')
    cylz(.035, .10, T(0, 0, .01), CHR, seg=16); sticker(0, .43, .30, .10, lab(['DEPRESS BEFORE OPENING', 'VERIFY dP = 0'], (228, 170, 30), head=('AIRLOCK', (150, 30, 24))), z=.03); cylz(.075, .012, T(0, -.38, .012), 'glass_dirty~opacity=.1', seg=24, lm=0)
    with at(T(.76, .3, .02)): unit_equip(.22, .5, 991)
    with at(T(-.77, .35, .02)): P = Panel(.2, .42, seed=77, d=1000); P.txt(0, .18, 'AIRLOCK', 6); P.gauge(0, .08, .055, 'dP', 'kPa', (0, 120), .02); P.rotary(0, -.05, 'EQUALIZE', ('OFF', 'SLOW', 'FAST'), .02); P.toggles(-.05, -.14, 3, 1, dx=.05); P.done()
    pillow((.3, .5, .09), T(-.75, -.35, .05), 'fabric@DAD5C6'); pillow((.26, .44, .1), T(.76, -.3, .05), 'fabric@7C8790')
with at(wallm(-1, -1.0)):
    cbox((1.62, 1.72, .02), T(0, 0, -.03), 'metal_painted@6F8078~wear=.4', .004); 
    for sx in (-1, 1): 
        with at(T(sx * .64, 0, -.01)): rack(.36, 1.66, [('l', .34), ('b', .42), ('l', .4), ('b', .5)], 95 + sx)
    spacesuit()
    with at(T(-.40, .62, .0)): coil(.11, 5, .006, 'plastic@C8752C', .8); cylz(.008, .05, T(0, -.005, -.01), CHR, seg=8, lm=0)
    with at(T(.42, .60, .0)): cylz(.008, .06, T(0, .0, -.01), CHR, seg=8, lm=0); pillow((.16, .24, .08), T(0, -.14, .05), 'fabric@59645A', n=8, wr=.01); tag(0, -.13, 'spare gloves', .096, -4)
    for x, y in ((-.37, -.72), (.36, -.62), (.40, -.70), (.34, .20), (-.36, .25)): velcro(x, y, -.018)
# padded blankets, pockets and cables on the bulkheads beside the hatches
for (m_, zs) in ((bn, 'n'), (b2, 'n'), (b3, 'w')):
    ZONE[0] = zs
    with at(m_):
        for sx in (-1, 1):
            quilt(.36, 1.34, T(sx * .845, 1.14, .008), 'quilt@AFA98F' if zs == 'n' else 'quilt@B7B39F', nx=3, ny=12)
            for y in (.62, 1.64): cbox((.38, .03, .004), T(sx * .845, y, .024), 'fabric@5E6A4E', .001)
            pillow((.24, .26, .06), T(sx * .85, .80, .045), LR.choice(['fabric@52625A', 'fabric@7C8790', 'fabric@8A5A3A']), n=8, wr=.012); cbox((.25, .05, .012), T(sx * .85, .915, .066), 'fabric@3A4238', .004); tag(sx * .85, .80, LR.choice(TAGS), .082, LR.uniform(-4, 4))
            label(sx * .84, 1.86, LR.choice([1, 5, 9, 14]), .13, .004); velcro(sx * .78, 1.30, .0235); velcro(sx * .92, 1.31, .0235); 
        bundle([(-.68, .10, .02), (-.70, .60, .035), (-.665, 1.2, .035), (-.70, 1.9, .03), (-.60, 2.1, .02)], 3, .007)
        sticker(.84, 1.52, .15, .11, lab(['MIND YOUR HEAD', 'both of them'], (228, 170, 30), (30, 26, 20)) if zs == 'w' else lab(['HATCH 1', 'NORMALLY OPEN'], (236, 232, 216)), z=.030, rot=2, d=800)
ZONE[0] = 'n'
with at(wallm(1, -1.0)):
    bundle([(-.80, -.62, .06), (-.74, .10, .07), (-.70, .58, .06), (-.3, .80, .03), (.35, .80, .03), (.70, .60, .05)], 4, .008); bungee((.62, -.12, .12), (.90, -.10, .10)); tag(.0, .56, 'pump first, then look', .055, 1, w=.18)
    for a in (200, 215, 330, 345): velcro(math.cos(math.radians(a)) * .79, math.sin(math.radians(a)) * .79, .0, .05)
for y in (-1.0,):
    with at(floorm(y)): rack(1.5, 1.62, [('l', .54), ('l', .54), ('l', .54)], 101); handrail(.6, T(-.55, 0, .02) @ Rz(90)); handrail(.6, T(.55, 0, .02) @ Rz(90))
    with at(ceilm(y)): rack(1.4, 1.62, [('l', .5), ('e', .3), ('b', .5), ('l', .32)], 103)

ZONE[0] = 'w'
# -- wardroom bays, forward to aft: y -2.42, -3.42 | cupola -4.55 | -5.75, -6.8
def tapedeck(w, h):
    P = Panel(w - .006, h - .006, (58, 48, 38), t=.05, d=1100, seed=5)
    with at(T(0, 0, .03)):
        P.txt(0, h / 2 - .022, 'MERIDIAN  AUDIO  MT-7', 6, (226, 200, 140)); P.rect(-w / 2 + .03, -h / 2 + .10, w / 2 - .03, h / 2 - .035, fill=(150, 150, 144), out=(40, 34, 28))
        for sx, n in ((-1, 'reel_l'), (1, 'reel_r')):
            with at(T(sx * .19, .035, .002)):
                cylz(.128, .003, I4, 'metal_dark', seg=40, lm=0); 
                with dyn(n, T(0, 0, .006)):
                    cylz(.088 if sx < 0 else .062, .010, I4, 'plastic@3A2A20~rough=.35', seg=40)
                    for a in range(3):
                        with at(Rz(a * 120)): lat([(.118, .0118), (.03, .0118)], I4, 'aluminium', seg=8, ang=62)
                    lat([(.110, .0105), (.120, .0105), (.120, .0105), (.120, .014), (.120, .014), (.110, .014), (.110, .014), (.110, .0105)], I4, 'aluminium', seg=40); cylz(.034, .015, I4, 'aluminium', seg=24); cylz(.012, .022, I4, BLK, seg=6)
        tube([(-.10, .035, .012), (-.11, -.10, .012), (-.04, -.115, .012), (.04, -.115, .012), (.11, -.10, .012), (.128, .035, .012)], .0022, 'plastic@3A2A20', sides=4, lm=0); cbox((.12, .05, .03), T(0, -.105, .012), BLK, .006, lm=0)
        for sx in (-1, 1): cylz(.012, .02, T(sx * .10, -.105, 0), CHR, seg=16, lm=0)
        P.screen(-.33, -h / 2 + .052, .10, .05, 'scr_vu', bezel=.008); P.screen(-.20, -h / 2 + .052, .10, .05, 'scr_vu', bezel=.008)
        for i, t in enumerate(('REW', 'PLAY', 'STOP', 'FF', 'REC')): P.button(-.09 + i * .045, -h / 2 + .045, t, 'plastic@E4DCC4' if i < 4 else 'plastic@B8281C', .034, .022)
        P.rotary(.19, -h / 2 + .05, 'LEVEL', ('0', '5', '10')); P.rotary(.27, -h / 2 + .05, 'TONE', ('-', '0', '+')); P.rotary(.35, -h / 2 + .05, 'SOURCE', ('TAPE', 'RADIO', 'PA')); P.done(.8)
        sticker(.36, .13, .075, .11, lab(['Songs for', 'the long', 'middle', 'vol. 6'], (240, 232, 205), (50, 50, 110), 'hand'), z=.003, rot=-5)
def radio(w, h):
    P = Panel(w - .006, h - .006, (74, 82, 76), t=.05, d=1100, seed=6)
    with at(T(0, 0, .03)):
        P.txt(-.30, h / 2 - .022, 'LONG RANGE  S/X', 5.5); P.screen(-.28, -.0, .24, .10, 'scr_radio', bezel=.012)
        with at(T(.0, -.0, 0)): cylz(.05, .022, I4, BLK, seg=32, lm=0); cylz(.044, .03, I4, 'aluminium', seg=32, lm=0); cylz(.009, .034, T(.026, 0, 0), BLK, seg=10, lm=0)
        P.txt(0, .072, 'TUNE', 4); P.rotary(.10, .03, 'VOL', ('0', '5', '10')); P.rotary(.10, -.055, 'SQ', ('0', '5', '10'))
        a, b = P.px(.16, .085), P.px(.30, -.085); P.dr.rectangle((*a, *b), fill=(20, 20, 20))
        for j in range(13): cbox((.13, .004, .005), T(.23, -.075 + j * .0125, .002), ALU, 0, lm=0)
        P.toggles(.33, .035, 3, 2, dx=.036, dy=.075); P.done(.9)
        # handset on a coiled cord
        with at(T(.395, .0, .035)): pillow((.045, .19, .035), I4, BLK, k=5, n=6, wr=0, lm=0); pillow((.05, .05, .05), T(0, .075, .012), BLK, k=4, n=5, wr=0, lm=0); pillow((.05, .05, .05), T(0, -.075, .012), BLK, k=4, n=5, wr=0, lm=0)
        tube([(.395 + .012 * math.cos(i * 1.6), -.10 - .0016 * i + (.0 if i < 60 else (i - 60) * .002), .04 + .012 * math.sin(i * 1.6)) for i in range(90)], .0028, BLK, sides=4, bend=.004, lm=0)
def galley(w, h):
    cbox((w - .006, h - .006, .03), T(0, 0, -.12), 'aluminium~rough=.5', .004); 
    names = ['LENTIL STEW', 'BORSCHT', 'JOLLOF RICE', 'COFFEE, BLACK', 'TEA + LEMON', 'MANGO', 'BEEF CURRY', 'OATS / HONEY', 'GRITS', 'PELMENI', 'COCOA', 'SOUP, MISO']; tints = [(210, 190, 140), (190, 90, 90), (225, 150, 80), (120, 90, 70), (225, 215, 140), (240, 180, 70)]
    for r_ in range(2):
        for i in range(6): pouch(.125, .16, T(-w / 2 + .10 + i * .15 + R.uniform(-.008, .008), h / 4 - r_ * h / 2 + .01, -.075 + R.uniform(0, .02)) @ Rz(R.uniform(-9, 9)) @ Rx(R.uniform(-12, 5)), names[(i + r_ * 6) % 12], tints[(i * 5 + r_) % 6])
        y = h / 4 - r_ * h / 2 - .02; tube([(-w / 2 + .01, y, -.02)] + [(-w / 2 + .1 + i * .15, y + R.uniform(-.01, .01), -.03) for i in range(6)] + [(w / 2 - .01, y, -.02)], .005, 'plastic@C8752C', sides=6, bend=.05, lm=0)
    for sy in (-1, 0, 1): cbox((w, .02, .12), T(0, sy * (h / 2 - .01), -.06), 'aluminium~rough=.5', .003)
def netbay(w, h):
    cbox((w - .01, h - .01, .02), T(0, 0, -.2), 'metal_painted@8A8F88', .003)
    items = [(-.28, .0, .34, 'fabric@A8562C'), (.08, .03, .3, 'fabric@DAD5C6'), (.34, -.02, .22, 'fabric@5A6E84')]
    for x, y, s, m_ in items: pillow((s, h * .8, .19), T(x, y, -.09) @ Rz(R.uniform(-7, 7)), m_, k=4, n=9, wr=.016)
    pillow((.16, .16, .16), T(-.03, -h * .22, .02), 'plastic@D8432C~rough=.4', k=2.2, n=10, wr=.0)  # somebody's ball
    n = 9
    for i in range(n): x = -w / 2 + .03 + i * (w - .06) / (n - 1); tube([(x, -h / 2, .0), (x * .98, -h * .2, .035), (x * .98, h * .2, .035), (x, h / 2, 0)], .0022, 'fabric@20242A', sides=4, bend=.1, lm=0)
    for j in range(4): y = -h / 2 + .04 + j * (h - .08) / 3; tube([(-w / 2, y, 0), (-w * .3, y, .034), (w * .3, y, .034), (w / 2, y, 0)], .0022, 'fabric@20242A', sides=4, bend=.1, lm=0)
def boards(w, h):
    cbox((w - .006, h - .006, .02), T(0, 0, 0), 'fabric@6C5A44', .003)
    k = [0]
    for i, (x, y, r_) in enumerate([(-.36, .10, -4), (-.17, .12, 3), (.03, .09, -2), (.23, .12, 5), (.40, .08, -6), (-.28, -.10, 2), (.12, -.11, -3)]): sticker(x, y, .15, .125, photo(i), z=.0125 + i * .0004, rot=r_, d=1500, amt=.3); cbox((.03, .012, .001), T(x, y + .062, .015) @ Rz(R.uniform(-10, 10)), 'paper@D8C890', 0, lm=0)
    sticker(-.07, -.10, .13, .17, lab(['Day 201', 'Day 97', 'Day 3', 'Mars >>', 'count the', 'sunrises'], (246, 240, 224), (40, 50, 110), 'rock'), z=.014, rot=2, d=1300); sticker(.34, -.10, .17, .14, lab(['WATER THE TOMATOES', 'tape: side B is better', 'swap CO2 filters', 'call home sunday'], (246, 232, 140), (30, 40, 90), 'mark', align='l'), z=.014, rot=-3, d=1300)
def garden(w, h):
    cbox((w - .01, h - .01, .02), T(0, 0, -.2), 'metal_painted@D8D4C6', .003); cbox((w - .08, .02, .02), T(0, h / 2 - .02, -.03), 'emissive@FFD0E8~e=10', 0, lm=.5)
    for i in range(5):
        x = -w / 2 + .12 + i * .185; pillow((.13, .12, .12), T(x, -h / 2 + .06, -.10), 'fabric@E0DBCB', k=4, n=6, wr=.006)
        for b in range(7):
            a = R.uniform(0, 6.3); L_ = R.uniform(.08, h * .62); tip = Vector((x + math.cos(a) * .06, -h / 2 + .12 + L_, -.10 + math.sin(a) * .05)); tube([(x, -h / 2 + .11, -.10), ((x + tip.x) / 2 + .01, (-h / 2 + .11 + tip.y) / 2, (-.10 + tip.z) / 2), tip], .0022, 'plastic@4E7A34', sides=4, lm=0)
            for c in range(4): t_ = tip.lerp(Vector((x, -h / 2 + .11, -.10)), c * .2); pillow((.045, .003, .028), Matrix.Translation(t_ + Vector((R.uniform(-.02, .02), 0, R.uniform(-.02, .02)))) @ Rz(R.uniform(0, 360)) @ Rx(R.uniform(-50, 50)), R.choice(['plastic@3F7030~rough=.6', 'plastic@5A8A3A~rough=.6']), k=2.2, n=3, wr=.004, lm=0)
        if i % 2 == 0: 
            for q in range(3): pillow((.026, .026, .026), T(x + R.uniform(-.05, .05), R.uniform(-.05, .08), -.06), 'plastic@C8301C~rough=.25', k=2, n=5, wr=0, lm=0)
    for j in range(2): cbox((w, .03, .01), T(0, -h / 2 + .03 + j * .1, -.02), 'aluminium', .002, lm=0)
plans = {(-1, -2.42): [('l', .30), ('e', .32), ('e', .28), ('b', .44), ('l', .32)], (1, -2.42): [(radio, .24), (tapedeck, .42), ('l', .28), ('e', .36), ('b', .36)],
         (-1, -3.42): [('l', .26), (boards, .42), ('l', .30), ('b', .38), ('l', .30)], (1, -3.42): [('l', .26), (galley, .46), ('l', .26), ('e', .30), ('b', .38)],
         (-1, -4.5): [('b', .36), (garden, .40), ('e', .22), ('l', .30), ('l', .38)], (-1, -5.55): [('e', .32), (netbay, .50), ('l', .3), ('e', .24), ('b', .30)], (1, -5.80): [('l', .3), (netbay, .46), ('e', .28), ('b', .32), ('l', .30)], (1, -6.85): [('b', .4), ('b', .4), ('e', .3), ('b', .56)]}
for i, ((sx, y), pl) in enumerate(plans.items()):
    with at(wallm(sx, y)): rack(RW, RH, pl, 200 + i * 7)
for i, y in enumerate((-2.45, -3.5, -4.55, -5.6, -6.65)):
    with at(floorm(y)): rack(1.5, 1.03, [[('l', .34), ('e', .30), ('l', .39)], [('l', .52), ('b', .51)], [('e', .26), ('l', .40), ('l', .37)], [('l', .51), ('l', .52)], [('b', .5), ('l', .53)]][i], 300 + i); handrail(.55, T([-.56, .56][i % 2], .0, .02) @ Rz(90))
    with at(ceilm(y)):
        rack(1.4, 1.03, [[('l', .5), ('l', .53)], [('b', .53), ('e', .5)], [('l', .3), ('b', .73)], [('e', .4), ('l', .63)], [('b', 1.03)]][i], 320 + i)
        if i in (0, 2, 3): handrail(.5, T(0, -.3 + .1 * i, .03))
# rails beside racks
for sx, y in ((-1, -1.98), (1, -2.92), (-1, -2.92), (1, -5.28), (-1, -5.02), (1, -6.32)): handrail(.42, wallm(sx, y, 1.1, 1.075) @ Rz(90))
# ---- cupola, starboard, centre y -4.55 z 1.16
CY, CZ = -4.55, 1.16; CM = frame((1.10, CY, CZ), (0, -1, 0), (0, 0, 1))  # local +z points INTO the cabin
def hexa(r, a0=30, n=6): return [(r * math.cos(math.radians(a0 + i * 360 / n)), r * math.sin(math.radians(a0 + i * 360 / n))) for i in range(n)]
with at(CM):
    FM = 'metal_painted@C4C3B8~wear=.5'; Hx = rquad(hexa(.80), .06, 3); W_ = [(-.70, -1.16), (.70, -1.16), (.70, 1.11), (-.70, 1.11)]
    ringfill(W_, Hx, I4, CREAM); loft(Hx, .0, Hx, -.10, I4, FM); O2 = rquad(hexa(.80 + .05), .07, 3); 
    with at(T(0, 0, -.0)):
        a, b = [Vector((*p, -.10)) for p in hexa(.80)], [Vector((*p, -.62)) for p in hexa(.42)]
        for i in range(6): j = (i + 1) % 6; facet(a[i], a[j], b[j], b[i], holes=[.045], mat=FM, deep=.10, rad=.04, lip=.028, frame_mat='metal_painted@9A9D96~wear=.7')
        ringfill(hexa(.42), rquad(hexa(.37), .16, 5), T(0, 0, -.62), FM); C = rquad(hexa(.37), .16, 5); loft(C, -.62, C, -.72, I4, 'metal_painted@9A9D96~wear=.7'); C2 = rquad(hexa(.355), .15, 5); ringfill(C, C2, I4, 'rubber', z=-.65); ringfill(C, None, I4, 'glass_dirty~opacity=.02', z=-.655, lm=0); ringfill(C, None, I4, 'glass~opacity=.02', z=-.71, lm=0)
        for i in range(24): t_ = math.radians(i * 15); screw(math.cos(t_) * .375 * 1.02, math.sin(t_) * .375 * 1.02, .005, -.618) if i % 4 == 1 else None
        for i in range(6): tube([a[i], b[i]], .016, 'metal_painted@9A9D96~wear=.8', sides=8)
    # rim: handrail ring and stowed shutters cranks
    tube([(x * 1.0, y * 1.0, .045) for x, y in hexa(.835, 45, 8)] + [(*hexa(.835, 45, 8)[0], .045)], .011, 'metal_painted@34588E~wear=0', sides=10, bend=.12)
    for i in range(6): x, y = hexa(.76, 0)[i]; cylz(.022, .03, T(x * .985, y * .985, .0), BLK, seg=14, lm=0)
    sticker(.0, 1.0, .30, .07, lab(['CUPOLA - WIPE YOUR NOSE PRINTS'], (52, 74, 66), (236, 226, 190)), z=.002); label(-.56, .92, 1, .12); label(.56, .92, 9, .12); sticker(.55, -.93, .16, .11, lab(['Marguerite was here', '1996, 2003, 2011 ...'], (240, 236, 224), (40, 50, 110), 'hand'), z=.002, rot=-6)
    with at(T(-.56, -.92, .0)): unit_equip(.26, .30, 555)
    with at(T(0, -.99, 0)): unit_equip(.56, .22, 556)
# cushioned sill
with at(CM): pillow((.66, .07, .10), T(0, -.74, .02), 'leather@4A3A2C~wear=.6', k=6, n=8, wr=.003)
# ---- table with laptop, port side forward of the cupola
with at(T(-.70, -4.45, .98)):
    cbox((.62, .82, .022), I4, 'metal_painted@B8B49F~wear=.6', .008); 
    for sy in (-1, 1): tube([(-.28, sy * .33, -.01), (-.28, sy * .33, -.32), (-.36, sy * .33, -.4)], .014, 'aluminium'); cbox((.6, .02, .012), T(0, sy * .39, .016), 'aluminium', .003)
    with at(T(.05, .12, .0125) @ Rz(100)): 
        cbox((.31, .22, .018), T(0, 0, .009), BLK, .004); 
        for j in range(5):
            for i in range(13): cbox((.0175, .0155, .003), T(-.126 + i * .021, .055 - j * .019, .019), 'plastic@2E3034', .001, lm=0)
        cbox((.08, .045, .001), T(0, -.07, .0185), 'plastic@3A3C40', 0, lm=0)
        with at(T(0, .112, .018) @ Rx(72)): cbox((.31, .215, .008), T(0, .108, -.004), BLK, .003); plate(.285, .18, T(0, .112, .0008), 'scr_lap', lm=0)
    pouch(.12, .16, T(.18, -.22, .035) @ Rz(30), 'COFFEE, BLACK', (120, 90, 70)); pouch(.11, .15, T(-.12, -.24, .03) @ Rz(-20), 'JOLLOF RICE', (225, 150, 80))
    with at(T(-.18, .30, .012)): sticker(0, 0, .15, .21, lab(['DAY LOG', 'crew 2 / cargo 41 t', 'all quiet', 'mended the kettle', 'M. beat me at chess'], (244, 240, 226), (40, 45, 95), 'hand', align='l'), rot=12)
    cbox((.5, .025, .003), T(.0, -.22, .062), 'fabric@3F4A3A', .001, lm=0)
    # chess, magnetic
    with at(T(.12, -.02, .012) @ Rz(8)):
        def chess(d, w, h):
            for i in range(8):
                for j in range(8): d.rectangle((i * w / 8, j * h / 8, (i + 1) * w / 8, (j + 1) * h / 8), fill=(225, 212, 180) if (i + j) % 2 else (96, 62, 40))
        sticker(0, 0, .15, .15, chess, z=.003, d=900)
        for k in range(17): i, j = R.randrange(8), R.randrange(8); lat([(.006, 0), (.003, .006), (.0024, .014), (.0046, .016), (.004, .021), (0, .024)], T(-.0656 + i * .01875, -.0656 + j * .01875, .003), 'wood_oak' if k % 2 else BLK, seg=8, lm=0)
# ---- crew berth, aft port corner: open booth with sleeping bag, its own zone and its own lamp
b4 = frame((0, -7.38, 0), (-1, 0, 0), (0, 0, 1))
quad3([(1.36, -7.4, 0), (-.16, -7.4, 0), (-.16, -7.4, 2.27), (1.36, -7.4, 2.27)], CREAM)
with at(b4): # cargo wall to starboard of the berth, and the outside of the partition
    cbox((.05, 1.80, .95), T(.16, 1.15, .47), 'metal_painted@6F8078~wear=.4', .01)
    with at(frame((.13, 1.15, .47), (0, 0, 1), (0, 1, 0))): rack(.90, 1.70, [('l', .30), (boards, .42), ('b', .40), ('e', .26), ('l', .32)], 402, tracks=True)
    with at(T(-.50, 1.15, .02)): rack(1.15, 1.72, [('b', .45), ('b', .42), ('l', .3), ('b', .55)], 400)
    for k, y in enumerate((.75, 1.35, 1.7)): droop((.02, y, .22), (-1.05, y + .06, .22), .02, .006, 'plastic@C8752C', wob=.008)
    ZONE[0] = 'b'
    quad3([(.16, 0, 0), (1.36, 0, 0), (1.36, 2.27, 0), (.16, 2.27, 0)], CREAM)
    quilt(.90, 1.74, T(.64, 1.15, .012), 'quilt@BBAE92', nx=8, ny=14); quilt(.86, 1.7, frame((1.09, 1.15, .47), (0, 0, 1), (0, 1, 0)), 'quilt@BBAE92', nx=7, ny=14)
    # overhead shelf with a net, reading light under it
    cbox((.88, .02, .30), T(.64, 2.03, .16), 'metal_painted@C9C3AD~wear=.4', .006); cbox((.88, .05, .012), T(.64, 2.02, .312), 'aluminium', .003)
    for x, w_, c in ((.34, .24, 'fabric@7C3A34'), (.62, .26, 'fabric@DAD5C6'), (.92, .22, 'fabric@4E6A84')): pillow((w_, .13, .22), T(x, 2.11, .16), c, k=3.6, n=8, wr=.014)
    # sleeping bag: quilted, half unzipped, hood open
    SB, LI = 'fabric@4A6C94', 'fabric@C58A4E'
    pillow((.60, 1.16, .16), T(.63, .85, .12), SB, k=5, n=11, wr=.016, tuft=(1, 9, .016)); pillow((.60, .13, .13), T(.63, .31, .12), SB, k=3, n=8, wr=.012)
    pillow((.52, .50, .07), T(.63, 1.64, .07), LI, k=4.5, n=10, wr=.014)
    sleeve([(.36, 1.88, .09), (.345, 1.65, .13), (.36, 1.46, .16), (.44, 1.40, .20), (.63, 1.385, .215), (.82, 1.40, .20), (.90, 1.46, .16), (.915, 1.65, .13), (.90, 1.88, .09)], [(0, .035), (.5, .052), (1, .035)], SB, folds=17, amp=.009, seg=14, rings=90, wr=.009, seed=21)
    sleeve([(.66, 1.375, .235), (.76, 1.30, .245), (.88, 1.22, .22), (.95, 1.10, .17)], [(0, .03), (.4, .06), (1, .03)], LI, folds=6, amp=.01, seg=14, rings=40, flat=.6, wr=.012, seed=22)
    pillow((.40, .24, .11), T(.63, 1.76, .13) @ Rz(-4), 'fabric@E9E3D2', k=3.2, n=12, wr=.014); tube([(.47 + .004 * math.sin(i), .34 + i * .05, .213 - .02 * (i < 2)) for i in range(20)], .0036, CHR, sides=5, lm=0)
    for y in (.62, 1.12): cbox((.70, .04, .004), T(.63, y, .213), 'fabric@3F4A3A', .001); cbox((.05, .055, .014), T(.63, y, .219), BLK, .003, lm=0)
    with at(frame((.187, 1.2, .5), (0, 0, -1), (0, 1, 0))):
        for i, (x, y, r_) in enumerate([(-.2, .38, 4), (.02, .41, -3), (.22, .35, 6), (-.12, .20, -5), (.12, .17, 2)]): sticker(x, y, .16, .135, photo(i + 1), z=.002 + i * .0005, rot=r_, d=1100, amt=.3); tape(x, y + .07, .05, .003 + i * .0005, r_ + 5, .016)
        sticker(-.02, -.14, .16, .20, lab(['Dear Lark,', 'the mango tree', 'came down in the', 'storm. we made', 'a table of it.', 'come home.'], (248, 244, 230), (45, 50, 110), 'hand', align='l'), z=.003, rot=-2, d=1400); pillow((.22, .18, .07), T(.2, -.2, .04), 'fabric@59645A', n=7, wr=.01); book(.12, .17, .03, ['the long', 'way round', 'a novel'], (150, 60, 50), 8) if False else None
        with at(T(.2, -.10, .06) @ Rz(7)): book(.11, .16, .022, ['THE LONG', 'WAY ROUND', 'a novel'], (150, 74, 60))
        with at(T(-.27, -.02, .03) @ Rz(12)): cylz(.006, .05, T(0, .12, -.03), CHR, seg=8, lm=0); headset()
        velcro(-.2, -.3, .002); velcro(-.13, -.31, .002); velcro(.05, -.36, .002)
    # lamp on a gooseneck: a brass shade with a big warm bulb
    with at(T(.985, 1.985, .20)):
        tube([(0, .035, .02), (.015, -.03, .05), (-.005, -.08, .10), (-.045, -.085, .13)], .007, BLK, sides=8, bend=.05); cylz(.028, .012, T(0, .03, .02) @ Rx(90), BLK, seg=16, lm=0)
        with at(T(-.045, -.085, .13) @ Rz(-34) @ Rx(-80)): lat([(.012, .0), (.018, -.012), (.045, -.05), (.052, -.075), (.052, -.075), (.049, -.075), (.049, -.075), (.040, -.05), (.0, -.03)], I4, 'metal_painted@E6DFC9~wear=.5', seg=28); lat([(0, -.066), (.020, -.063), (.029, -.052), (.026, -.04), (0, -.034)], I4, 'emissive@FFC37E~e=40', seg=18, lm=0)
    cbox((.62, .012, .02), T(.62, 2.012, .27), 'emissive@FFC684~e=2.4', .002, lm=0)
    # tablet on an arm, water, small fan, vent
    arm([(1.06, 1.42, .52), (.99, 1.44, .46), (.93, 1.50, .42)]); 
    with at(T(.92, 1.52, .43) @ Ry(-62) @ Rx(-8)): tablet(.22, .15, 'scr_lap')
    with at(T(1.03, 1.02, .50) @ Ry(-80)): fan(.055)
    with at(frame((1.075, .86, .70), (0, 0, 1), (0, 1, 0))): pillow((.26, .24, .08), T(0, 0, .04), 'fabric@8A5A3A', n=8, wr=.012); 
    with at(T(1.0, .90, .70)): bottle(.03, .17) if False else None
    bundle([(1.05, .30, .30), (1.055, .80, .33), (1.06, 1.38, .46)], 2, .005); bundle([(1.06, 1.46, .5), (1.05, 1.80, .34), (1.0, 1.99, .22)], 2, .005)
    # curtain, pushed back to the partition
    with at(T(0, 2.0, 0)): drape([(.195, .945), (.335, .955)], 1.66, 'fabric@A79F86', amp=.036, wave=.043, rows=14, n=54, seed=2)
    tube([(.16, 2.012, .95), (1.1, 2.012, .95)], .008, CHR)
    for i in range(6): lat([(.013 + .0016 * math.cos(math.radians(a)), .0016 * math.sin(math.radians(a))) for a in range(0, 361, 60)], T(.20 + i * .028, 2.010, .95) @ Ry(90), CHR, seg=12, lm=0)
ZONE[0] = 'w'
# ---- wardroom life
with at(wallm(-1, -6.455, 1.16, 1.07)): cbox((.06, 1.78, .06), T(0, 0, -.01), 'aluminium~rough=.5', .006)
with at(wallm(-1, -6.24, 1.16, 1.075)): # end panel beside the berth: grab rail, fire port, torch in its clip
    cbox((.38, 1.70, .03), T(0, 0, -.012), 'metal_painted@C9C3AD~wear=.4', .006); label(-.02, .66, 5, .15, .0045); label(.03, -.62, 9, .13, .0045); handrail(.5, T(.10, .10, .004) @ Rz(90)); velcro(-.10, .35, .0035); velcro(-.10, .28, .0035); tag(-.02, .50, 'quiet: M. is asleep', .0035, 2, w=.17)
    with at(T(-.09, -.12, .03)): cylz(.018, .15, T(0, -.09, 0) @ Rx(-90), 'metal_painted@C98A1E~wear=.5', seg=16, lm=.5); cylz(.026, .04, T(0, .055, 0) @ Rx(-90), BLK, seg=16, lm=0); cbox((.05, .02, .03), T(0, -.02, -.008), BLK, .003, lm=0)
    pillow((.26, .30, .08), T(0, -.42, .045), 'fabric@7C8790', n=8, wr=.012); cbox((.27, .05, .012), T(0, -.29, .078), 'fabric@3A4238', .004)
with at(wallm(1, -5.30, 1.42, 1.06)): # work station on an arm by the cupola
    arm([(-.02, -.10, .02), (.02, -.04, .16), (.0, .0, .24)])
    with at(T(-.02, -.02, .30) @ Ry(-38) @ Rx(-66)): laptop('scr_nav')
    bundle([(-.10, -.02, .22), (-.16, -.20, .14), (-.13, -.42, .05), (-.2, -.62, .03)], 3, .005, wob=.012)
for sx, y, w_, h_, c, sd in ((1, -6.32, .30, .42, 'fabric@C9C2AC', 1), (-1, -2.92, .30, .36, 'fabric@8E5A48', 2)):
    with at(wallm(sx, y, 1.26, 1.075) @ T(0, 0, .058)): towel(w_, h_, c, sd)
for sx, pts in ((-1, [(-.95, .42, .02), (-.52, .38, .035), (-.05, .40, .035), (.45, .37, .035), (.98, .43, .02)]), ): # power run across two bays, tied to the seat track
    with at(wallm(sx, -3.0)): bundle(pts, 5, .0075)
with at(wallm(1, -6.2)): bundle([(-.75, .33, .03), (-.35, .30, .04), (.1, .34, .035), (.65, .31, .03), (1.0, .36, .02)], 5, .0075)
with at(wallm(1, -2.95, 1.16)): tag(.0, .70, 'galley closes 21:00', .03, 2, w=.17)
with at(wallm(-1, -5.0, 1.62, 1.06)): coil(.10, 4, .0065, 'plastic@2E4E86', .7) if False else None
with at(wallm(-1, -6.02, 1.55, 1.05)): coil(.10, 6, .0065, 'plastic@2E4E86', .75); cylz(.008, .06, T(0, -.004, -.02), CHR, seg=8, lm=0)
with at(T(.62, -3.95, 1.93) @ Rz(60) @ Rx(62)): camera(.16)
arm([(.98, -3.86, 1.74), (.86, -3.92, 1.86), (.66, -3.94, 1.90)])
for y, x, m_, sz in ((-6.75, -.18, 'fabric@DAD5C6', (.46, .40, .24)), (-6.72, .34, 'fabric@7C8790', (.42, .40, .22))): # bags strapped to the ceiling aft
    with at(ceilm(y) @ T(x, 0, .03)): bag(sz[0], sz[1], sz[2], m_)
bungee((-.50, -6.86, 1.98), (.62, -6.86, 1.98)); bungee((-.50, -6.6, 1.97), (.62, -6.6, 1.97))
for x, y, m_, sz, r_ in ((.36, -6.85, 'fabric@A8562C', (.44, .40, .22), 4), (-.0, -2.18, 'fabric@7C8790', (.30, .22, .13), -8)): # and to the floor
    with at(floorm(y) @ T(x, 0, .02) @ Rz(r_)): bag(sz[0], sz[1], sz[2], m_)
with at(floorm(-4.6)): # scuffed tape marks where feet hook in
    for x in (-.32, .32): tape(x, -.1, .22, .017, 90 + x * 8, .05); tape(x, .30, .16, .017, 3, .05, KAP)
for y in (-3.05, -5.1):
    with at(floorm(y)): tube([(-.22, 0, .015), (-.20, .0, .06), (0, .0, .075), (.20, .0, .06), (.22, 0, .015)], .011, 'fabric@3A4F78~scale=.25', sides=8)
with at(T(-.62, -4.77, .994) @ Rz(-20)): bottle(.03, .16)
with at(T(-.83, -4.10, 1.0) @ Rz(80)): book(.13, .18, .02, ['PROCEDURES', 'CRUISE', 'days 90 - 180'], (196, 208, 200), 4)

# clutter that lives on the walls
for sx, y, z in ((-1, -2.0, 1.75), (1, -3.95, 1.8), (-1, -6.2, 1.5)):
    with at(wallm(sx, y, z, 1.06)): pillow((.16, .2, .07), T(0, 0, .04), 'fabric@A8562C' if sx > 0 else 'fabric@4E6A84', n=6); 
with at(wallm(1, -2.42, .62, 1.0)): pass
for i in range(9): y = -2.1 - i * .55; droop((-.62 + .02 * i, y, 2.2), (.55, y - .4, 2.2), .05, .005, R.choice(['rubber', 'plastic@D8D0B8', 'plastic@3C5A86']), wob=.01, lm=0) if i % 2 == 0 else None
# loose life: straps, clipped books, laundry, a jacket, ducts between modules
for sx, y, z in ((-1, -2.05, 1.05), (1, -3.0, .95), (-1, -5.05, 1.5), (1, -6.4, 1.5), (-1, -3.0, .5)):
    with at(wallm(sx, y, z, .985)):
        for k in range(3): sticker(R.uniform(-.05, .05), .16 - k * .15, .11, .14, lab([['PROC', 'ECLSS', '4.2'], ['CREW', 'MEALS', 'WK 14'], ['FIRE', 'CARD', 'A'], ['EVA', 'CUE', 'CARD']][(k + int(-y)) % 4], [(236, 232, 216), (246, 232, 140), (240, 190, 170), (200, 220, 226)][(k + int(-y * 2)) % 4]), z=.004 + k * .003, rot=R.uniform(-9, 9), lm=.5)
        cbox((.13, .02, .012), T(0, .24, .006), CHR, .002, lm=0)
def flexduct(pts, r, mat='fabric@C9C5B4'):
    P = [Vector(p) for p in pts]; out = []
    for i in range(len(P) - 1): out += [P[i].lerp(P[i + 1], k / 6) for k in range(6)]
    tube(out + [P[-1]], r, mat, sides=12, bend=.05); 
    for i in range(0, len(out) - 1):
        for f in (0, .5): p = out[i].lerp(out[i + 1], f); d = (out[i + 1] - out[i]).normalized(); q = d.to_track_quat('Z', 'Y').to_matrix().to_4x4(); q.translation = p; lat([(r, -.006), (r + .004, 0), (r, .006)], q, mat, seg=12, lm=0)
flexduct([(.78, -7.2, 2.02), (.80, -6.0, 1.99), (.76, -4.9, 2.03), (.74, -3.2, 2.0), (.62, -2.1, 1.92), (.40, -1.9, 1.74), (.42, -1.6, 1.80), (.72, -1.1, 2.0), (.62, -.3, 1.95), (.40, -.05, 1.72), (.44, .2, 1.85)], .052)
droop((-.44, -2.3, .62), (-.40, .25, .60), .02, .011, 'plastic@C8752C', wob=.012); droop((-.41, -2.2, .60), (-.44, .3, .57), .02, .008, 'rubber', wob=.012)
with at(wallm(-1, -5.02, 1.55, .97)): pillow((.30, .52, .09), T(-.16, -.05, .06) @ Rz(5), 'fabric@3A4A66', k=4, n=10, wr=.03); pillow((.10, .44, .07), T(-.33, -.12, .08) @ Rz(-12), 'fabric@3A4A66', k=3.5, n=8, wr=.02); sticker(-.10, .06, .07, .03, lab(['LARK'], (52, 74, 66), (236, 226, 190)), z=.125, rot=5)
for m_ in (T(-.33, -3.9, 1.27) @ Rx(40) @ Ry(25), T(.12, -5.5, 1.62) @ Rx(70) @ Rz(50)): 
    with at(m_): cylz(.004, .13, I4, 'plastic@2A4A8A', seg=8, lm=0); cylz(.0045, .03, T(0, 0, .13), CHR, seg=8, lm=0)
# string of little lights the crew never took down
tube([(-.86 + .0 * i, -2.05 - i * .22, 2.02 - .035 * (i % 2)) for i in range(14)], .002, 'rubber', sides=4, bend=.05, lm=0)
for i in range(14): lat([(.0, -.012), (.007, -.006), (.007, .004), (0, .01)], T(-.86, -2.05 - i * .22, 2.005 - .035 * (i % 2)), 'emissive@FFC070~e=20', seg=8, lm=0)
# ---- the case, strapped to the port rack at y -3.42 lower
with dyn('case', wallm(-1, -2.95, .66, 1.0) if False else wallm(-1, -3.42, .74, 1.06)):
    C_ = 'metal_brushed~rough=.42'; cbox((.44, .32, .13), T(0, 0, .085), C_, .012)
    cbox((.446, .008, .136), T(0, .03, .085), 'rubber', .002)
    for sx in (-1, 1):
        for sy in (-1, 1): cbox((.05, .05, .14), T(sx * .2, sy * .14, .085), 'aluminium~wear=.5', .01)
        cbox((.05, .035, .012), T(sx * .13, .03, .155), CHR, .003); cylz(.019, .009, T(sx * .055, .03, .152), 'plastic@B02018~rough=.35' if sx < 0 else 'plastic@1F3F96~rough=.35', seg=20); tube([(sx * .055, .03, .158), (sx * .09, .034, .16), (sx * .13, .03, .162)], .0016, CHR, sides=4)
    tube([(-.07, .165, .085), (-.07, .20, .085), (.07, .20, .085), (.07, .165, .085)], .009, 'leather@3A2A1E', bend=.02)
    sticker(0, -.07, .2, .08, lab(['DISPATCH  0177', 'DO NOT OPEN IN TRANSIT'], (226, 220, 200), (110, 26, 20)), z=.1512, lm=0)
    for sx in (-1, 1): cbox((.03, .36, .004), T(sx * .165, 0, .1545), 'fabric@C2602A', .001); cbox((.044, .034, .012), T(sx * .165, -.1, .158), BLK, .002)
# ---- collision
wall = .1
for sx in (-1, 1):
    col((.3, 1.3, 2.3), (sx * 1.9, .55, 1.1)); col((.45, 1.1, .8), (sx * 1.55, .72, .4)); col((.2, 1.5, 1.4), (sx * 1.62, .7, 1.75), (0, -sx * 24, 0)); col((.62, .7, 1.25), (sx * .62, .66, .62)); col((1.2, .1, 2.3), (sx * (.48 + .6), -.05, 1.1)); col((.75, .1, 2.3), (sx * (.48 + .375), -1.9, 1.1))
    col((1.3, .1, 1.2), (sx * 1.65, 1.7, 1.6), (0, 0, -sx * 62)); col((1.5, .5, 1.1), (sx * 1.1, 1.75, .55), (0, 0, -sx * 40))
col((.4, 1.0, .72), (0, 1.36, .36)); col((1.4, 1, 1.12), (0, 2.2, .56)); col((2.4, .1, 1.4), (0, 2.42, 1.6), (26, 0, 0)); col((3.4, 3, .1), (0, 1.2, 2.2)); col((3.6, 3.2, .1), (0, 1.3, -.04))
for y in (-.05, -1.9): col((1, .1, .56), (0, y, .25)); col((1, .1, .5), (0, y, 2.04))
col((.1, 1.76, 2.3), (-1.02, -1.0, 1.1)); col((.35, .7, 1.7), (-.88, -1.0, 1.1)); col((.1, 1.76, 2.3), (1.08, -1.0, 1.1)); col((.1, 5.5, 2.3), (-1.08, -4.65, 1.1)); col((.1, 1.95, 2.3), (1.08, -2.87, 1.1)); col((.1, 2.05, 2.3), (1.08, -6.37, 1.1))
col((2.4, 7.4, .1), (0, -3.7, -.0)); col((2.4, 7.4, .1), (0, -3.7, 2.26)); col((2.4, .1, 2.3), (0, -7.42, 1.1)); col((.62, .85, .1), (-.72, -4.45, .97)); col((.05, .95, 1.8), (-.16, -6.9, 1.15))
for i in range(6): # cupola shell
    t0, t1 = [math.radians(30 + 60 * (i + e)) for e in (0, 1)]; P0 = [(1.2, CY - .80 * math.cos(t), CZ + .80 * math.sin(t)) for t in (t0, t1)]; P1 = [(1.72, CY - .42 * math.cos(t), CZ + .42 * math.sin(t)) for t in (t0, t1)]; Pw = [(1.03, p[1], p[2]) for p in P0]; Pf = [(1.03, CY - 1.7 * math.cos(t), CZ + 1.7 * math.sin(t)) for t in (t0, t1)]
    mesh('COL_c', [*P0, *P1, *Pw, *Pf], [(0, 1, 3, 2), (0, 1, 5, 4), (4, 5, 7, 6)], 'plastic', uv=False)
mesh('COL_d', [(1.75, CY + .42 * math.cos(math.radians(60 * i)), CZ + .42 * math.sin(math.radians(60 * i))) for i in range(6)], [tuple(range(6))], 'plastic', uv=False)
for n, p, yw in [('seat', (-.62, .80, 1.33), 0), ('mg_seat', (.62, .72, .47), 0), ('mg_float', (.55, -3.3, .3), 60), ('mascot', (0, 2.345, 1.762), 0), ('spawn', (0, -2.4, .0), 180), ('cupola', (1.0, CY, CZ), -90), ('berth', (-.62, -7.0, 1.2), 180), ('table', (-.7, -4.45, 1.0), 90), ('tape', (1.0, -2.42, 1.5), -90), ('radio', (1.0, -2.42, 1.87), -90), ('case', (-1.0, -3.42, .74), 90), ('hatch', (0, .1, 1.16), 0), ('airlock', (1.0, -1.0, 1.16), -90)]: marker(n, p, yw)
if WHAT == 'art': build('ship', SIZES)
else: build('ship', SIZES, WHAT.replace('-', ''))
Art.img.crop((0, 0, ATLAS, ATLAS)).save(f'{SETS}/ship_art.webp', quality=84, method=4); WHAT == 'art' and sys.exit(0); print('art ok')
export_soup('ship')
