"""Port Meridian: crew departure hall + suit-up room. Hall x -18..18, y 0..22, z 0..12 (window wall north). Suit room x 18.6..30.6, y 9..16."""
import os, sys; sys.path.insert(0, '/root/w/game/tools/bl'); from earth_lib import *
FAST = 'fast' in sys.argv; random.seed(7); reset(); H = Build('hall'); S = Build('suit')
BOARD, FORM, CONC, PANEL = 'concrete_worn@F6FAFF~streak=0,macro=.4,k=1', 'concrete_worn@F8FBFF~streak=0,macro=.4,k=2', 'concrete_worn@F4F8FF~streak=0,macro=.4,k=4', 'concrete_worn@F8FBFE~streak=0,macro=.4,k=2'   # k = pattern in src/scenes/earth/surfaces.js
GLAZE = 'tile_small@A9BDB8~k=3'
WOOD, OAK, BR, DK, PLB = 'wood_panel@DCE4F4', 'wood_oak@DCE6F6', 'brass', 'metal_painted@2B2926~rough=.45', 'plastic_black'
CREAM, ORANGE, TEAL = 'metal_painted@D9D0BC', 'metal_painted@C2542A', 'metal_painted@2F5D62'

# ---------------------------------------------------------------- hall shell
H.bx('terrazzo@DCE6F6~scale=.62,rough=.2', (-18, 0, -.25), (18, 22.6, 0), ch=0)
for x in range(-18, 19, 3): H.bx(BR, (x - .004, 0, 0), (x + .004, 22, .002), ch=0, cls='NC_', lm=.4)
for y in range(0, 22, 3): H.bx(BR, (-18, y - .004, 0), (18, y + .004, .002), ch=0, cls='NC_', lm=.4)
# inlaid floor emblem: meridian arcs and a star
for r0, r1, m in ((3.2, 3.32, BR), (2.55, 3.2, 'marble_red'), (2.48, 2.55, BR), (1.2, 1.26, BR)): H.ring(m, r0, r1, .0015, (0, 11, 0), 96, h=.002)
for sx in (.35, .7): H.add(BR, [(math.cos(t) * 2.5 * sx * k, 11 + math.sin(t) * 2.5 * k, .0042) for k in (.985, 1.015) for t in [i * math.pi / 48 for i in range(96)]], [(i, (i + 1) % 96, (i + 1) % 96 + 96, i + 96)[::-1] for i in range(96)], 'NC_')
star = [(math.cos(math.pi / 2 + i * math.pi / 4) * (1.15 if i % 2 == 0 else .28), math.sin(math.pi / 2 + i * math.pi / 4) * (1.15 if i % 2 == 0 else .28)) for i in range(8)]
H.add('marble_white', [(0, 11, .005)] + [(x, 11 + y, .005) for x, y in star], [(0, i + 1, (i + 1) % 8 + 1) for i in range(8)], 'NC_')
# walls: south (y=0), west (x=-18), east (x=18) with the suit-up door
H.wall(GLAZE, (-18, -.5, 0), (18, 0, 4.4), [(-14.2, -12.6, 0, 2.3), (8, 9.8, 0, 2.3)]); H.bx(FORM, (-18, -.5, 4.4), (18, 0, 12), ch=0)
H.wall(FORM, (-18.5, -.5, 0), (-18, 22.6, 12), [(3.4, 6.2, 0, 2.6)])
H.wall(BOARD, (18, -.5, 0), (18.6, 22.6, 12), [(12, 13.6, 0, 2.3)])
for ya, yb in ((11.70, 12.07), (13.54, 13.66)): H.bx('metal_painted@8d8f8c~rough=.5', (17.93, ya, 3.6), (18.0, yb, 11.1), ch=.004, lm=0); [H.bx('metal_dark', (17.922, ya - .025, z), (18.0, yb + .025, z + .03), ch=.003, cls='NC_', lm=0) for z in (3.9, 5.7, 7.5, 9.3)]
H.bx('metal_painted@2B2926~rough=.45', (17.93, 11.56, 2.95), (18.0, 13.94, 3.64), ch=.006, lm=0)   # steel cable trunking up the wall either side of the suit door, over the two construction joints
# recess behind openings so nothing is a black hole
for x0, x1 in ((-14.2, -12.6), (8, 9.8)):
    H.bx(WOOD, (x0 - .1, -.62, 0), (x1 + .1, -.5, 2.4)); n = 2; w = (x1 - x0) / n
    for i in range(n):
        H.bx('wood_oak@C2C2C6', (x0 + i * w + .012, -.32, .01), (x0 + (i + 1) * w - .012, -.27, 2.27), ch=.006); H.tube(BR, (x0 + w + (-.12 if i == 0 else .12), -.22, .85), (x0 + w + (-.12 if i == 0 else .12), -.22, 1.35), .014); H.bx(BR, (x0 + i * w + .06, -.27, .03), (x0 + (i + 1) * w - .06, -.262, .28), ch=.002, cls='NC_')
        H.bx('glass_frosted', (x0 + i * w + .25, -.268, 1.3), (x0 + (i + 1) * w - .25, -.262, 2.0), ch=0, cls='NC_')
    for a, b in (((x0 - .1, -.02, 0), (x0, .03, 2.4)), ((x1, -.02, 0), (x1 + .1, .03, 2.4)), ((x0 - .1, -.02, 2.3), (x1 + .1, .03, 2.4))): H.bx('metal_dark', a, b, ch=.005)
H.bx('metal_dark', (-18.4, 3.4, 0), (-18.3, 6.2, 2.6)); H.bx('metal_painted@8d8a80', (-18.34, 3.45, 0), (-18.28, 6.15, 2.55))
for i in range(17): H.bx('metal_painted@8d8a80', (-18.285, 3.45, .06 + i * .148), (-18.255, 6.15, .17 + i * .148), ch=.012, cls='NC_')   # roller shutter, closed baggage hatch
H.bx(ORANGE, (-18.02, 3.3, 2.6), (-17.95, 6.3, 2.75))
# skirting and wood dado, east + south + west
for a, b in (((-18, 0, 0), (-14.3, .03, .14)), ((-12.5, 0, 0), (7.9, .03, .14)), ((9.9, 0, 0), (18, .03, .14)), ((17.97, 0, 0), (18, 11.9, .14)), ((17.97, 13.7, 0), (18, 22, .14)), ((-18, 6.4, 0), (-17.97, 22, .14))): H.bx('marble_red', a, b, ch=.004)
FELT, COVE = 'fabric@3b332b', 'emissive@FFDDB2~e=7'
def slats(b, x, y0, y1, z0=.14, z1=3.3, face=-1):          # acoustic oak slats on dark felt along a wall at x, with a warm cove light washing the concrete above
    b.bx(FELT, (min(x, x + face * .03), y0, z0), (max(x, x + face * .03), y1, z1), ch=0, lm=.6); n = int((y1 - y0) / .125)
    for i in range(n):
        y = y0 + (y1 - y0) * (i + .5) / n; b.bx(OAK, (min(x + face * .03, x + face * .072), y - .038, z0 + .02), (max(x + face * .03, x + face * .072), y + .038, z1), ch=0, lm=0)
    b.bx('metal_painted@2B2926~rough=.45', (min(x, x + face * .1), y0, z1), (max(x, x + face * .1), y1, z1 + .05), ch=.004); b.bx(COVE, (min(x + face * .03, x + face * .07), y0 + .05, z1 + .05), (max(x + face * .03, x + face * .07), y1 - .05, z1 + .06), ch=0, cls='NC_', lm=.2); b.bx('metal_painted@2B2926~rough=.45', (min(x + face * .085, x + face * .1), y0, z1 + .05), (max(x + face * .085, x + face * .1), y1, z1 + .1), ch=0)
slats(H, 18, 13.95, 21.7); slats(H, 18, .2, 11.55); slats(H, -18, 15.2, 21.9, face=1); slats(H, -18, .2, 3.2, face=1)
# ceiling: concrete waffle
H.bx(CONC, (-18.5, -.5, 12), (18.6, 22.6, 12.3), ch=0, lm=.45)
for x in range(-18, 19, 3): H.bx(CONC, (x - .18, 0, 11.1), (x + .18, 22, 12), ch=.02, lm=.6)
for y in range(1, 23, 3): H.bx(CONC, (-18, y - .18, 11.1), (18, y + .18, 12), ch=.02, lm=.6)
for x in range(-17, 18, 3):
    for y in range(3, 21, 3):
        if (x + y) % 2 == 0: H.cyl(DK, .17, .3, (x + .5, y - .5, 11.45), 20, cls='NC_', lm=.4); H.cyl('emissive@FFE2C0~e=20', .13, .02, (x + .5, y - .5, 11.435), 20, cls='NC_', lm=.2)
for x in range(-17, 18, 3):                                 # oak panels set into every coffer, a hand's width of shadow all round
    for y in (0, *range(2, 21, 3)):
        H.box('wood_oak@CDD8E8', (2.3, 2.3 if y else .5, .05), (x + .5, y + .5 if y else .45, 11.86), ch=.01, lm=.5); [H.box(FELT, (2.3, .05, .012), (x + .5, y + .5 - .8 + k * .4, 11.83), ch=0, cls='NC_', lm=0) for k in range(5) if y]
# columns: cruciform board-marked concrete, oak cladding, brass base
for x in (-6, 6):
    for y in (4.5, 17.2):
        for sx, sy in ((1.05, .5), (.5, 1.05)): H.box(BOARD, (sx, sy, 11.2), (x, y, 5.6), ch=.03, lm=.9)
        H.box(CONC, (1.7, 1.7, .5), (x, y, 11.0), ch=.05, taper=1.25); H.box('marble_red', (1.2, 1.2, .16), (x, y, .08), ch=.015); H.box(BR, (1.16, 1.16, .02), (x, y, .17), ch=.004)
        for k in range(4): a = math.radians(90 * k); d = V((math.cos(a), math.sin(a), 0)); H.box(OAK, (.03, .42, 2.3), V((x, y, 1.35)) + d * .54, rot=(0, 0, 90 * k), ch=.006)
        H.box(BR, (1.09, .54, .03), (x, y, 2.52), ch=.003); H.box(BR, (.54, 1.09, .03), (x, y, 2.52), ch=.003)
# ---------------------------------------------------------------- window wall, y=22
W0, ZT = 22.0, 11.3; SILL = .42
H.bx(PANEL, (-18.5, W0, -.2), (18.6, W0 + .6, SILL), ch=.02); H.bx(PANEL, (-18.5, W0, ZT), (18.6, W0 + .6, 12.3), ch=.02)
for x in range(-18, 19, 3):
    H.bx(DK, (x - .06, W0 - .22, SILL), (x + .06, W0 + .32, ZT), ch=.012); H.bx(BR, (x - .035, W0 - .235, SILL), (x + .035, W0 - .22, ZT), ch=.003, cls='NC_', lm=.5)
for z in (SILL + .05, 3.15, 7.3, ZT - .05): H.bx(DK, (-18, W0 - .05, z - .045), (18, W0 + .2, z + .045), ch=.01)
for x in range(-18, 18, 3):
    for z0, z1 in ((SILL + .1, 3.1), (3.2, 7.25), (7.35, ZT - .1)): H.bx('glass', (x + .06, W0 + .06, z0), (x + 2.94, W0 + .075, z1), ch=0)
# sill bench: slatted oak over convector grille
H.bx(DK, (-17.9, W0 - .5, 0), (17.9, W0 - .06, .1)); 
for i in range(5): H.bx(OAK, (-17.9, W0 - .56 + i * .1, .4), (17.9, W0 - .475 + i * .1, .435), ch=.008)
for i in range(120): H.bx('metal_painted@8A8375', (-17.85 + i * .2985, W0 - .5, .1), (-17.85 + i * .2985 + .22, W0 - .47, .4), ch=.004, cls='NC_', lm=.5)
for x in range(-15, 16, 6): H.bx(DK, (x - .04, W0 - .52, 0), (x + .04, W0 - .06, .4))
# ---------------------------------------------------------------- mezzanine over the south side
H.bx(PANEL, (-18, 0, 4.4), (18, 3.6, 4.85), ch=.03); H.bx(FORM, (-18, 3.45, 4.0), (18, 3.75, 5.25), ch=.03)
for x in (-14, -4.5, 4.5, 14): H.box(BOARD, (.4, 3.4, .5), (x, 1.75, 4.15), ch=.03); H.cyl('plaster@E9EDEE~rough=.6', .22, 4.0, (x, 3.2, 0), 32, ch=.01); H.cyl('metal_dark', .235, .9, (x, 3.2, 0), 32, ch=.006); H.cyl(BR, .24, .025, (x, 3.2, .9), 32, ch=.004)
H.rail(BR, [(-18, 3.6, 5.25), (18, 3.6, 5.25)], h=.55, n=1, r=.02, gap=3)
for i in range(24): x = -17.6 + i * 1.5; H.cyl(DK, .09, .06, (x, 1.7, 4.34), 16, cls='NC_', lm=.3); H.cyl('emissive@FFE4C6~e=26', .07, .012, (x, 1.7, 4.33), 16, cls='NC_', lm=.2)
for x0 in (-16, -9.5, -3, 3.5, 10):                         # lit office windows behind the balcony
    H.bx(DK, (x0 - .08, 0, 5.8), (x0 + 5.08, .06, 8.4), ch=.01); H.bx('glass_frosted@F0E2C6', (x0, .061, 5.9), (x0 + 5, .064, 8.3), ch=0, cls='NC_')
    for k in range(6): H.bx(DK, (x0 + k - .025, .06, 5.85), (x0 + k + .025, .09, 8.35), ch=.004, cls='NC_')
    for k in range(5):
        lit = random.random() < .55; H.bx('emissive@FFE6CC~e=1.6' if lit else 'plastic@4a4a48', (x0 + k + .03, .05, 5.9), (x0 + k + .97, .06, 8.3), ch=0, cls='NC_', lm=.3)
        if random.random() < .7:
            for b in range(14): z = 8.25 - b * .06; H.bx('plastic@D8CFB8', (x0 + k + .05, .066, z), (x0 + k + .95, .085, z + .045), ch=0, cls='NC_', lm=.3)
# ---------------------------------------------------------------- pendant globes
for x in (-13.5, -4.5, 4.5, 13.5):
    for y in (8, 14):
        H.cyl(BR, .12, .05, (x, y, 11.05), 20, cls='NC_', lm=.3)
        for k, (dx, dy, dz) in enumerate(((0, 0, 0), (.42, .1, .55), (-.32, .3, .95), (-.1, -.42, 1.4))):
            z = 6.4 + dz; H.tube(BR, (x + dx, y + dy, z + .2), (x + dx * .15, y + dy * .15, 11.06), .008, 6, lm=.3); H.cyl(BR, .055, .1, (x + dx, y + dy, z + .16), 14, cls='NC_', lm=.3); H.sphere('emissive@FFE2C0~e=10', .19, (x + dx, y + dy, z), 20, lm=.2)
# ---------------------------------------------------------------- services: cable trays, sprinkler, speakers
for y in (.55, 1.0):
    pass
for x0, x1, y, z in ((-17.9, 17.9, 2.9, 3.86),):
    for s_ in (-.15, .15): H.bx('aluminium', (x0, y + s_ - .012, z), (x1, y + s_ + .012, z + .07), ch=0, cls='NC_', lm=.4)
    for i in range(72): H.bx('aluminium', (x0 + i * .5, y - .15, z + .005), (x0 + i * .5 + .03, y + .15, z + .02), ch=0, cls='NC_', lm=.3)
    for k, m in enumerate((PLB, 'plastic@8C2F22', PLB, 'plastic@38506B', 'plastic@B9B3A0')): H.pipe(m, [(x0 + i * 2.0, y - .1 + k * .045 + random.uniform(-.015, .015), z + .035) for i in range(18)], .014 + .004 * (k % 2), 6, lm=.3)
H.pipe('metal_painted@A8341F', [(-17.6, .5, 0.2), (-17.6, .5, 3.6), (17.6, .5, 3.6)], .038, 10); 
for i in range(12): x = -16 + i * 2.9; H.tube('metal_painted@A8341F', (x, .5, 3.6), (x, .5, 4.38), .012, 6, lm=.3); H.cyl('brass', .025, .05, (x, .5, 3.52), 10, cls='NC_', lm=.3)
for y in (6, 9.5): H.pipe('metal_painted@BDB6A4', [(17.93, y, 3.3), (17.93, y, 11.0)], .025, 8, lm=.5)
H.pipe('metal_painted@BDB6A4', [(-17.93, 8, .3), (-17.93, 8, 4.5), (-17.93, 20, 4.5), (-17.93, 20, 11)], .03, 8, lm=.5)
for y in (8, 11, 14, 17, 20): H.bx('metal_dark', (-18, y - .05, 4.44), (-17.88, y + .05, 4.56), ch=.003, cls='NC_', lm=.3)
# ---------------------------------------------------------------- departure board housing on the east wall (canvas set in JS): y 4..12.6 above dado, faces west
def frame_board(b, x, y0, y1, z0, z1, d=.35):
    b.bx(DK, (x - d, y0 - .12, z0 - .12), (x, y1 + .12, z1 + .12), ch=.03); b.bx(BR, (x - d - .012, y0 - .06, z0 - .06), (x - d, y1 + .06, z1 + .06), ch=.004); b.bx(PLB, (x - d - .016, y0, z0), (x - d - .011, y1, z1), ch=0)
frame_board(H, 17.95, 3.2, 11.4, 4.3, 7.4)
for y in (4, 7.3, 10.6): H.tube(DK, (17.8, y, 7.5), (17.8, y, 11.1), .03, 8); 
marker('board', (17.95 - .35 - .02, 7.3, 5.85), yaw=90)
# clocks panel on the east wall above the desk: Earth and Mars
H.bx(WOOD, (17.86, 14.6, 4.2), (18, 20.4, 6.9), ch=.02); H.bx(BR, (17.85, 14.55, 4.15), (17.9, 20.45, 4.2), ch=.004); H.bx(BR, (17.85, 14.55, 6.9), (17.9, 20.45, 6.95), ch=.004)
for y, n in ((16.1, 'clock_earth'), (18.9, 'clock_mars')):
    Rm = rotm((0, -90, 0)); H.lathe(BR, [(0, 0), (.92, 0), (.92, .10), (.84, .13), (.84, .07), (0, .07)], (17.86, y, 5.65), 64, R=Rm); marker(n, (17.78, y, 5.65), yaw=90)
# emergency exit + suit door frame
for a, b in (((17.86, 11.86, 0), (18.7, 12, 2.45)), ((17.86, 13.6, 0), (18.7, 13.74, 2.45)), ((17.86, 11.86, 2.3), (18.7, 13.74, 2.45))): H.bx('metal_painted@A8552A', a, b, ch=.015)
H.bx(DK, (17.75, 11.9, 2.55), (17.97, 13.7, 2.95), ch=.02); marker('sign_suit', (17.745, 12.8, 2.75), yaw=90)
# ---------------------------------------------------------------- security desk (Teo)
DX, DY = 11.6, 13.2
DW = 'wood_oak@BFC4CE'; H.bx(DW, (DX - .4, DY - 1.5, .08), (DX - .34, DY + 1.5, 1.02), ch=.01); H.bx(DW, (DX - .34, DY - 1.5, .08), (DX + .45, DY - 1.44, 1.02), ch=.01); H.bx(DW, (DX - .34, DY + 1.44, .08), (DX + .45, DY + 1.5, 1.02), ch=.01)
H.bx(PLB, (DX - .36, DY - 1.46, 0), (DX + .42, DY + 1.46, .08)); H.bx('marble_white', (DX - .48, DY - 1.58, 1.02), (DX - .12, DY + 1.58, 1.055), ch=.008); H.bx(OAK, (DX - .34, DY - 1.44, .74), (DX + .5, DY + 1.44, .78), ch=.006)

for i in range(20): H.bx(BR, (DX - .408, DY - 1.42 + i * .149, .12), (DX - .4, DY - 1.42 + i * .149 + .012, .98), ch=0, cls='NC_', lm=.5)
H.bx('leather@4A2E20~scale=.35', (DX - .47, DY - .52, 1.056), (DX - .13, DY + .36, 1.062), ch=.002, cls='NC_'); marker('case', (DX - .30, DY - .08, 1.062), yaw=90); marker('teo', (DX + .85, DY, 0), yaw=90)
# desk clutter
H.box('plastic@B9AF96', (.42, .44, .36), (DX + .12, DY + .95, .97), rot=(0, 0, 12), ch=.03, cls='NC_'); H.box(PLB, (.012, .34, .26), (DX + .335, DY + .995, .98), rot=(0, 0, 12), ch=.004, cls='NC_'); marker('crt', (DX + .343, DY + .998, .98), yaw=-78)
H.box('plastic@B9AF96', (.17, .42, .03), (DX + .4, DY + .5, .80), ch=.008, cls='NC_')
H.cyl(DK, .085, .02, (DX + .1, DY - 1.15, .78), 20, cls='NC_'); H.pipe(BR, [(DX + .1, DY - 1.15, .79), (DX + .1, DY - 1.15, 1.25), (DX - .1, DY - 1.0, 1.38)], .009, 8, .08); H.lathe('metal_painted@2E5A46', [(.03, .09), (.05, .08), (.1, 0), (.095, 0), (.045, .075)], (DX - .12, DY - .98, 1.27), 24, cls='NC_'); H.sphere('emissive@FFD9A0~e=30', .03, (DX - .12, DY - .98, 1.31), 12, lm=.3)
def cup(b, x, y, z, m='plastic@EFE9DB'): b.lathe(m, [(0, .004), (.03, 0), (.041, .1), (.043, .1), (.043, .104), (.038, .1), (.03, .01), (0, .01)], (x, y, z), 16, cls='NC_', lm=.4); b.cyl('plastic@2a1a10', .036, .002, (x, y, z + .078), 14, cls='NC_', lm=.3)
def mug(b, x, y, z, m='marble_white'): b.lathe(m, [(0, 0), (.036, 0), (.04, .006), (.04, .095), (.036, .095), (.035, .01), (0, .01)], (x, y, z), 20, cls='NC_', lm=.4); b.pipe(m, [(x + .038, y, z + .078), (x + .068, y, z + .078), (x + .068, y, z + .02), (x + .038, y, z + .02)], .005, 6, .02, lm=.3); b.cyl('plastic@2a1a10', .035, .002, (x, y, z + .07), 14, cls='NC_', lm=.3)
def papers(b, x, y, z, n=5, r=8):
    for i in range(n): b.box('paper', (.21, .297, .0015), (x + random.uniform(-.02, .02), y + random.uniform(-.02, .02), z + .001 + i * .0017), rot=(0, 0, random.uniform(-r, r)), ch=0, cls='NC_', lm=.5)
mug(H, DX - .28, DY + .75, 1.056); papers(H, DX + .1, DY - .1, .78, 6); papers(H, DX + .15, DY - .5, .78, 12, 3); mug(H, DX + .2, DY + .2, .78, 'metal_painted@31557A'); H.box(PLB, (.2, .24, .07), (DX + .02, DY - .75, .815), ch=.02, cls='NC_'); H.capsule(PLB, (DX - .02, DY - .84, .87), (DX - .02, DY - .66, .87), .022, lm=.4)
for i in range(4): H.box(['plastic@7B2B21', 'plastic@2F4C66', 'plastic@4d5a3a', 'plastic@B08A3C'][i], (.24, .055, .3), (DX + .2, DY - 1.36 + i * .06, .93), ch=.004, cls='NC_')
H.pipe(PLB, [(DX + .3, DY + 1.0, .8), (DX + .44, DY + 1.1, .5), (DX + .3, DY + 1.3, .02), (DX + 2, DY + 2, .012), (17.9, DY + 2.2, .012)], .008, 6, .1, lm=.3)
# swivel chair behind
def chair(b, x, y, yaw, m='leather@5b3a26~scale=.4'):
    R = Matrix.Rotation(math.radians(yaw), 3, 'Z'); P = lambda a: V((x, y, 0)) + R @ V(a)
    for k in range(5): a = math.radians(72 * k); b.beam('aluminium', P((0, 0, .1)), P((math.cos(a) * .3, math.sin(a) * .3, .07)), .04, .025); b.sphere(PLB, .03, P((math.cos(a) * .3, math.sin(a) * .3, .03)), 10, lm=.3)
    b.tube('chrome', P((0, 0, .1)), P((0, 0, .44)), .025, 10); b.box(m, (.48, .48, .09), P((0, 0, .49)), R=R, ch=.035); b.box(m, (.44, .07, .5), P((0, -.23, .84)), R=R, ch=.03); b.beam('aluminium', P((0, -.25, .45)), P((0, -.27, .75)), .05, .015)
chair(H, DX + 1.5, DY + 1.0, 60)
# queue posts and rope
Q = [(9.4, 10.6), (9.4, 12.2), (9.4, 14.2), (9.4, 15.8)]
for x, y in Q: H.cyl(BR, .15, .03, (x, y, 0), 24, ch=.01); H.tube(BR, (x, y, .03), (x, y, .94), .022, 12, cls=''); H.sphere(BR, .038, (x, y, .96), 16)
for a, b in ((0, 1), (2, 3)): H.cable('fabric@7A2222', (*Q[a], .88), (*Q[b], .88), .2, .017, 12, 8)
# ---------------------------------------------------------------- beam seating
def seats(b, x, y, n, yaw=0, m='leather@8C4A30'):
    R = Matrix.Rotation(math.radians(yaw), 3, 'Z'); P = lambda a: V((x, y, 0)) + R @ V(a); W = .6
    b.box('metal_dark', (n * W, .07, .07), P((0, -.02, .32)), R=R, ch=.008)
    for k in (-1, 1): b.box('aluminium', (.06, .5, .035), P((k * (n * W / 2 - W * .7), 0, .018)), R=R, ch=.01); b.box('aluminium', (.05, .06, .3), P((k * (n * W / 2 - W * .7), -.02, .17)), R=R, ch=.006)
    for i in range(n):
        u = (i - (n - 1) / 2) * W; tw = random.uniform(-.8, .8)
        b.box(m, (.53, .5, .085), P((u, .03, .415)), R=R @ rotm((4, 0, tw)), ch=.035); b.box(m, (.53, .075, .47), P((u, -.245, .69)), R=R @ rotm((14, 0, tw)), ch=.032)
        for bt in (-.13, .13): b.sphere(m, .012, P((u + bt, .02, .457)), 8, lm=.2)
        b.box('aluminium', (.5, .012, .42), P((u, -.29, .68)), R=R @ rotm((14, 0, 0)), ch=.004, cls='NC_', lm=.5)
    for i in range(n + 1): u = (i - n / 2) * W; b.pipe('aluminium', [P((u, -.2, .33)), P((u, -.2, .62)), P((u, .22, .62)), P((u, .22, .36))], .012, 8, .05); b.box('wood_oak@9a9490', (.05, .38, .022), P((u, .02, .64)), R=R, ch=.009, cls='NC_')
for x, y in ((-5.4, 14.6), (5.0, 8.3), (5.0, 14.6)): seats(H, x, y, 5)
seats(H, -12.3, 11.2, 5, 0, 'leather@3E5C58'); seats(H, -12.3, 17.4, 5, 180, 'leather@3E5C58'); seats(H, 13.6, 18.6, 4, -20)
# woven rug under the west lounge, bordered, edges kicked up a little
def rug(b, x, y, w, d, yaw=0):
    R = Matrix.Rotation(math.radians(yaw), 3, 'Z'); P = lambda a: V((x, y, 0)) + R @ V(a); b.box('carpet@8A3324', (w, d, .014), P((0, 0, .007)), R=R, ch=.005)
    for k, (m, a, t) in enumerate((('carpet@D9B070', .16, .10), ('carpet@24414A', .34, .16), ('carpet@D9B070', .56, .03))):
        for s_ in (-1, 1): b.box(m, (w - 2 * a, t, .003), P((0, s_ * (d / 2 - a - t / 2), .0152)), R=R, ch=0, cls='NC_', lm=0); b.box(m, (t, d - 2 * a - 2 * t, .003), P((s_ * (w / 2 - a - t / 2), 0, .0152)), R=R, ch=0, cls='NC_', lm=0)
    for i in range(3):
        for r_, m in ((.52, 'carpet@24414A'), (.36, 'carpet@D9B070'), (.2, 'carpet@8A3324')): b.prism(m, [(r_ * 1.25 * math.cos(q * math.pi / 2), r_ * math.sin(q * math.pi / 2)) for q in range(4)], .0016, P(((i - 1) * 1.6, 0, .0145 + .0016 * {.52: 0, .36: 1, .2: 2}[r_])), R=R, cls='NC_', lm=0)
    n = int(d / .035)
    for s_ in (-1, 1): [b.box('carpet@E6D3AC', (.07, .009, .004), P((s_ * (w / 2 + .034), -d / 2 + .02 + i * .035, .004)), R=R @ rotm((0, 0, random.uniform(-14, 14))), ch=0, cls='NC_', lm=0) for i in range(n)]
rug(H, -12.3, 14.3, 6.2, 4.4)
H.bx('wood_oak@A8A29C', (-13.4, 13.95, .3), (-11.2, 14.65, .345), ch=.012); [H.bx('metal_dark', (x - .02, 14.0, .014), (x + .02, 14.6, .3), ch=.004) for x in (-13.15, -11.45)]
# side tables + litter of a waiting room
for x, y in ((-2.9, 14.6), (2.4, 8.3), (-10.2, 11.2)): H.cyl('wood_oak@A8A29C', .3, .035, (x, y, .42), 32, ch=.008); H.tube('aluminium', (x, y, .02), (x, y, .42), .025, 12, cls=''); H.cyl('aluminium', .19, .02, (x, y, 0), 28); cup(H, x + .1, y - .06, .455); papers(H, x - .1, y + .06, .456, 3, 25)
cup(H, -4.9, 14.65, .46); cup(H, -8.2, 21.6, .437); cup(H, 3.1, 21.66, .437); papers(H, 6.2, 8.35, .46, 3, 20)
def suitcase(b, loc, sz=(.22, .52, .7), yaw=0, m='leather@6B4A2B', trim=BR):
    R = Matrix.Rotation(math.radians(yaw), 3, 'Z'); P = lambda a: V(loc) + R @ V(a); w, d, h = sz; b.box(m, sz, P((0, 0, h / 2 + .02)), R=R, ch=.03)
    for s_ in (-1, 1): b.box('leather@3a2516', (w + .008, .035, h + .008), P((0, s_ * d * .3, h / 2 + .02)), R=R, ch=.004, cls='NC_'); 
    for sx in (-1, 1):
        for sy in (-1, 1): b.box(trim, (.05, .05, .05), P((sx * (w / 2 - .02), sy * (d / 2 - .02), h - .002)), R=R, ch=.012, cls='NC_', lm=.4)
    b.pipe(PLB, [P((0, -.09, h + .02)), P((0, -.09, h + .06)), P((0, .09, h + .06)), P((0, .09, h + .02))], .01, 6, .03)
suitcase(H, (-6.95, 15.0, 0), yaw=12); suitcase(H, (-7.3, 14.7, 0), (.2, .44, .5), -20, 'plastic@31465C', 'chrome'); suitcase(H, (3.2, 7.55, 0), yaw=80); suitcase(H, (-14.4, 11.5, 0), yaw=5, m='plastic@7C3324', trim='chrome')
suitcase(H, (6.9, 14.9, 0), (.2, .44, .5), 40, 'leather@4c4338')
# luggage trolley
tx, ty = -6.4, 10.6; H.box('metal_painted@8F8B7E', (1.0, .62, .04), (tx, ty, .2), ch=.012)
for sx in (-1, 1):
    H.pipe(BR, [(tx + sx * .48, ty - .28, .2), (tx + sx * .48, ty - .28, 1.5), (tx + sx * .48, ty, 1.72), (tx + sx * .48, ty + .28, 1.5), (tx + sx * .48, ty + .28, .2)], .018, 10, .22)
    for sy in (-1, 1): H.lathe(PLB, [(0, -.02), (.08, -.02), (.08, .02), (0, .02)], (tx + sx * .38, ty + sy * .24, .085), 18, cls='NC_', R=rotm((90, 0, 0)))
H.tube(BR, (tx - .48, ty, 1.7), (tx + .48, ty, 1.7), .018, 10); suitcase(H, (tx - .2, ty, .2), yaw=2); suitcase(H, (tx + .15, ty + .02, .2), (.24, .5, .55), 4, 'plastic@31465C', 'chrome')
# ---------------------------------------------------------------- planters
def planter(b, x, y, r=.7):
    b.lathe('concrete_worn@E9EDF0~streak=0,macro=.5', [(0, 0), (r * .72, 0), (r * .78, .04), (r, .52), (r, .58), (r - .07, .58), (r - .09, .5), (0, .5)], (x, y, 0), 40)
    b.cyl('soil', r - .08, .02, (x, y, .5), 24, cls='NC_')
    for i in range(46):                                    # broad arching leaves
        a = random.uniform(0, 6.28); L = random.uniform(.6, 1.35); lean = random.uniform(.25, 1.0); w = random.uniform(.05, .1); d = V((math.cos(a), math.sin(a), 0)); sd = V((-d.y, d.x, 0)); o0 = V((x, y, .5)) + d * random.uniform(0, .25); vs = []; n = 7
        for j in range(n + 1): t = j / n; p = o0 + d * (lean * L * t) + V((0, 0, L * 1.25 * t - lean * L * .95 * t * t)); ww = w * (math.sin(math.pi * min(1, t * .9 + .08)) ** .7); vs += [p - sd * ww + V((0, 0, ww * .5)), p, p + sd * ww + V((0, 0, ww * .5))]
        b.add(random.choice(['plastic@5C8F48~rough=.45', 'plastic@74A052~rough=.45', 'plastic@4C7E44~rough=.5']), vs, [f for j in range(n) for f in ((3 * j, 3 * j + 1, 3 * j + 4, 3 * j + 3), (3 * j + 1, 3 * j + 2, 3 * j + 5, 3 * j + 4))] + [f[::-1] for j in range(n) for f in ((3 * j, 3 * j + 1, 3 * j + 4, 3 * j + 3), (3 * j + 1, 3 * j + 2, 3 * j + 5, 3 * j + 4))], 'NC_', 0)
def kentia(b, x, y, r=.62, h=2.7, seed=0):                 # tall feather palm in a cast planter
    q = random.Random(seed); b.lathe('concrete_worn@E9EDF0~streak=0,macro=.5', [(0, 0), (r * .72, 0), (r * .78, .04), (r, .62), (r, .68), (r - .07, .68), (r - .09, .6), (0, .6)], (x, y, 0), 40); b.cyl('soil', r - .08, .02, (x, y, .6), 24, cls='NC_')
    for st in range(3):
        bx, by = x + q.uniform(-.2, .2), y + q.uniform(-.2, .2); H0 = h * q.uniform(.28, .5); b.tube('wood_oak@6d6a3c', (bx, by, .6), (bx * .98 + x * .02, by, .6 + H0), .03, 8, .018, lm=0)
        for k in range(5):
            a = st * 2.1 + k * 2.4 + q.uniform(-.3, .3); d = V((math.cos(a), math.sin(a), 0)); sd = V((-d.y, d.x, 0)); L = q.uniform(1.0, 1.5); up = q.uniform(.7, 1.5); o = V((bx, by, .6 + H0 * .95)); pts = [o + d * (L * t) + V((0, 0, up * L * t - 1.25 * L * t * t)) for t in [j / 9 for j in range(10)]]; m = ('plastic@5C8F48~rough=.45', 'plastic@74A052~rough=.45', 'plastic@4C7E44~rough=.5')[(st + k) % 3]; vs = []; fs = []
            for j in range(2, 10):
                for u in (0, .5):
                    p = pts[j - 1].lerp(pts[j], u); dr = (pts[j] - pts[j - 1]).normalized(); ln = .42 * math.sin(math.pi * min(1, (j + u) / 10.5)) + .06
                    for s_ in (-1, 1): n = len(vs); tip = p + dr * ln * .75 + sd * s_ * ln * .8 - V((0, 0, .34 * ln)); mid = p.lerp(tip, .45) + V((0, 0, .03)); vs += [p, mid - dr * .024, tip, mid + dr * .024]; fs += [(n, n + 1, n + 2, n + 3), (n + 3, n + 2, n + 1, n)]
            b.add(m, vs, fs, 'NC_', 0); b.pipe('wood_oak@6d7a3c', pts[::3], .008, 4, .01, lm=0)
for x, y in ((0, 4.75), (16.3, 1.6)): planter(H, x, y)
for i, (x, y, h) in enumerate(((-16.7, 20.4, 2.9), (16.7, 20.4, 3.0), (-16.4, 9.6, 2.7), (-14.5, 21.0, 2.2), (9.6, 9.2, 2.5))): kentia(H, x, y, h=h, seed=i)

# ---------------------------------------------------------------- south wall under the mezzanine: vending, kiosk, phones, extinguisher
def vending(b, x, m, tag):
    b.bx(m, (x, .06, .08), (x + .95, .85, 1.92), ch=.025); b.bx(PLB, (x + .04, .1, 0), (x + .91, .8, .08)); b.bx('screen~e=0', (x + .06, .851, .75), (x + .64, .853, 1.8), ch=0, cls='NC_'); b.bx('chrome', (x + .05, .85, .74), (x + .65, .862, .755), ch=0, cls='NC_')
    b.bx('metal_dark', (x + .7, .85, .95), (x + .89, .87, 1.5), ch=.006, cls='NC_'); b.bx(PLB, (x + .1, .852, .25), (x + .6, .858, .5), ch=.002, cls='NC_')
    for i in range(6): b.bx('plastic@E8DFC8', (x + .72, .868, 1.0 + i * .07), (x + .82, .88, 1.05 + i * .07), ch=.003, cls='NC_', lm=.3)
    marker(tag, (x + .35, .856, 1.275), yaw=180)
vending(H, -11.8, 'metal_painted@A83A22', 'vend1'); vending(H, -10.75, 'metal_painted@2A5A66', 'vend2')
for x in (-9.5, -8.8): # wall phones
    H.bx('aluminium', (x - .2, 0, 1.0), (x + .2, .06, 1.75), ch=.02); H.bx(PLB, (x - .11, .06, 1.15), (x + .11, .15, 1.5), ch=.02); H.capsule(PLB, (x - .15, .17, 1.2), (x - .15, .17, 1.4), .025); H.pipe(PLB, [(x - .15, .17, 1.18), (x - .13, .2, .85), (x, .16, .9), (x, .12, 1.15)], .007, 6, .08); H.bx(OAK, (x - .27, 0, .95), (x + .27, .3, .98), ch=.006)
    for i in range(12): H.box('chrome', (.018, .008, .018), (x - .02 + (i % 3) * .035, .153, 1.42 - (i // 3) * .035), ch=.002, cls='NC_', lm=.2)
# coffee kiosk between x -2.5 and 3.5
H.bx(WOOD, (-2.6, 1.75, 0), (3.6, 1.82, 1.02), ch=.008); H.bx('marble_white', (-2.7, 1.45, 1.02), (3.7, 1.95, 1.06), ch=.008); H.bx(PLB, (-2.55, 1.7, 0), (3.55, 1.76, .08)); H.bx(WOOD, (-2.6, .4, 0), (-2.53, 1.8, 1.02)); H.bx(WOOD, (3.53, .4, 0), (3.6, 1.8, 1.02))
for i in range(21): H.bx(OAK, (-2.55 + i * .29, 1.82, .1), (-2.55 + i * .29 + .2, 1.845, .98), ch=.006, cls='NC_')
H.bx(OAK, (-2.6, .0, .86), (3.6, .55, .9), ch=.006); H.bx(WOOD, (-2.6, .02, 0), (3.6, .5, .86), ch=.01)
for z in (1.55, 2.0): H.bx(OAK, (-2.4, 0, z), (3.4, .28, z + .03), ch=.006)
for z in (1.58, 2.03):
    x = -2.3
    while x < 3.3:
        k = random.random(); r = random.uniform(.03, .05); h = random.uniform(.12, .3)
        if k < .45: H.lathe(random.choice(['glass_frosted@5d7a4a', 'plastic@6B2D1D', 'plastic@C99A3A', 'plastic@2f4a5a']), [(0, 0), (r, 0), (r, h * .6), (r * .4, h * .8), (r * .4, h), (0, h)], (x, .14, z), 12, cls='NC_', lm=.3)
        elif k < .8: H.cyl(random.choice(['metal_painted@C9A13E', 'metal_painted@9C3B22', 'aluminium', 'marble_white']), r * 1.2, h * .6, (x, .14, z), 14, cls='NC_', lm=.3)
        else: H.box('paper', (.09, .14, h), (x, .14, z + h / 2), ch=.003, cls='NC_', lm=.3)
        x += random.uniform(.11, .2)
for z in (1.545, 1.995): H.bx('emissive@FFDFB8~e=9', (-2.35, .2, z - .008), (3.35, .235, z), ch=0, cls='NC_', lm=.2)
H.bx('tile_small@EEF2F0~k=5', (-2.6, 0, .9), (3.6, .02, 1.5), ch=0, cls='NC_'); H.bx('emissive@FFDFB8~e=10', (-2.5, 1.77, .055), (3.5, 1.79, .075), ch=0, cls='NC_', lm=.2)
# glass pastry case on the counter
H.bx('metal_painted@2B2926~rough=.45', (-.35, 1.5, 1.06), (.55, 1.9, 1.085), ch=.004); H.bx('glass', (-.35, 1.896, 1.085), (.55, 1.9, 1.38), ch=0, cls='NC_'); H.bx('glass', (-.35, 1.5, 1.38), (.55, 1.9, 1.384), ch=0, cls='NC_'); H.bx(COVE, (-.3, 1.52, 1.36), (.5, 1.54, 1.372), ch=0, cls='NC_', lm=.2)
for i in range(18): H.sphere(['wood_oak@B87B3A', 'wood_oak@D9A05A', 'plastic@6B2D1D'][i // 6], .042, (-.26 + (i % 6) * .145, 1.6 + (i // 6) * .1, 1.105), 10, (1.25, .9, .55), lm=0)
# espresso machine, till, cake dome, cups
H.box('chrome', (.8, .5, .42), (-1.3, .32, 1.14), ch=.04); H.box('metal_painted@A83A22', (.82, .3, .1), (-1.3, .4, 1.4), ch=.02, cls='NC_')
for x in (-1.5, -1.1): H.tube('chrome', (x, .6, 1.12), (x, .72, 1.08), .02, 10); H.cyl(PLB, .035, .03, (x, .62, 1.06), 14, cls='NC_')
for i in range(12): mug(H, -1.62 + (i % 6) * .12, .28 + (i // 6) * .12, 1.45)
H.box('metal_painted@6C7F72', (.38, .4, .22), (2.6, 1.68, 1.18), ch=.03, cls='NC_'); H.box(PLB, (.3, .02, .12), (2.6, 1.9, 1.33), rot=(-20, 0, 0), ch=.005, cls='NC_')
H.cyl('marble_white', .17, .015, (.95, 1.8, 1.06), 28, cls='NC_'); H.sphere('glass', .155, (.95, 1.8, 1.085), 24, (1, 1, .9)); 
for a in range(5): H.sphere('wood_oak@B87B3A', .045, (.95 + .08 * math.cos(a * 1.25), 1.8 + .08 * math.sin(a * 1.25), 1.1), 10, (1.2, .8, .6))
for i in range(5): cup(H, 1.15 + i * .0, 1.55, 1.06 + i * .02)
cup(H, 1.5, 1.75, 1.06); cup(H, 1.72, 1.8, 1.06); marker('menu', (.5, .06, 2.75), yaw=180); H.bx(WOOD, (-1.6, 0, 2.38), (2.6, .05, 3.12), ch=.01)
for x in (-1.9, -.7, .5, 1.7, 2.9): H.lathe(BR, [(.02, .16), (.05, .14), (.13, 0), (.125, 0), (.045, .13)], (x, 1.7, 2.55), 24, cls='NC_'); H.tube(PLB, (x, 1.7, 2.7), (x, 1.7, 4.4), .006, 6, lm=.3); H.sphere('emissive@FFE2C0~e=30', .04, (x, 1.7, 2.6), 12, lm=.3)
for x in (-1.6, -.4, .8, 2.0): # bar stools
    H.cyl('aluminium', .2, .02, (x, 2.5, 0), 28); H.tube('chrome', (x, 2.5, .02), (x, 2.5, .72), .025, 12, cls=''); H.cyl('leather@8C4A30', .18, .07, (x, 2.5, .72), 28, ch=.02); H.ring('chrome', .13, .145, .3, (x, 2.5, 0), 28, h=.015)
# extinguisher and hose cabinet
H.bx('metal_painted@A52A1C', (10.6, 0, .9), (11.3, .2, 1.75), ch=.015); H.bx('glass', (10.68, .201, .98), (11.22, .204, 1.67), ch=0, cls='NC_'); H.cyl('metal_painted@A52A1C', .075, .5, (11.75, .15, .5), 18, ch=.03); H.pipe(PLB, [(11.75, .15, 1.0), (11.75, .22, 1.06), (11.83, .22, .9), (11.84, .2, .6)], .012, 6, .04)
# posters frames on south and west walls (art in JS)
for i, (x, z) in enumerate(((5.6, 1.75), (6.9, 1.75), (12.9, 1.75), (14.4, 1.75), (-15.9, 1.75))): H.bx(DK, (x - .47, 0, z - .67), (x + .47, .035, z + .67), ch=.008); marker(f'poster{i}', (x, .037, z), yaw=180)
for i, y in enumerate((9.2, 11.6, 14.0)): H.bx(DK, (-18, y - .75, 1.0), (-17.95, y + .75, 3.1), ch=.01); marker(f'posterw{i}', (-17.948, y, 2.05), yaw=-90)
for y in (9.2, 11.6, 14.0): H.box(BR, (.1, .5, .05), (-17.8, y, 3.3), ch=.01); H.tube(BR, (-18, y, 3.36), (-17.8, y, 3.32), .01, 6); H.bx('emissive@FFD9A0~e=14', (-17.84, y - .23, 3.268), (-17.76, y + .23, 3.274), ch=0, cls='NC_', lm=.2)
# big relief mural on the upper west wall: orbits in brass and concrete planets
Rw = rotm((0, 90, 0))
for r, w in ((3.4, .05), (2.6, .04), (1.75, .04), (4.3, .03)): H.lathe(BR, [(r - w, 0), (r - w, .08), (r + w, .08), (r + w, 0)], (-18, 14, 7.9), 96, cls='NC_', R=Rw, a0=0, a1=360 if r < 3 else 300)
for a, r, q, m in ((40, 1.75, .3, 'concrete_panel'), (200, 2.6, .42, 'copper'), (118, 3.4, .55, 'mosaic'), (300, 2.6, .16, BR), (10, 4.3, .24, 'marble_red')): H.sphere(m, q, (-17.95, 14 + r * math.cos(math.radians(a)), 7.9 + r * math.sin(math.radians(a))), 28, (.45, 1, 1))
H.sphere('brass', .62, (-17.95, 14, 7.9), 36, (.4, 1, 1))
for k in range(24): a = math.radians(15 * k); H.beam(BR, (-17.96, 14 + .7 * math.cos(a), 7.9 + .7 * math.sin(a)), (-17.96, 14 + (1.15 if k % 2 else 1.4) * math.cos(a), 7.9 + (1.15 if k % 2 else 1.4) * math.sin(a)), .03, .03)
# news screens hung from the mezzanine face / on the NW column
frame_board(H, -7.72, 16.55, 17.85, 2.75, 3.65, .3) if False else None
H.bx('plastic@38332c', (-6.7, 16.2, 2.72), (-5.3, 16.55, 3.74), ch=.05); marker('news', (-6, 16.195, 3.23), yaw=0); H.tube(DK, (-6, 16.5, 3.2), (-6, 16.8, 3.2), .05, 10)
# cleaner's cart
cx, cy = -3.6, 18.9; R = Matrix.Rotation(math.radians(24), 3, 'Z'); P = lambda a: V((cx, cy, 0)) + R @ V(a)
H.box('plastic@8d9298', (1.0, .5, .04), P((0, 0, .16)), R=R, ch=.012); H.box('plastic@8d9298', (.6, .5, .03), P((-.2, 0, .55)), R=R, ch=.01); H.box('plastic@8d9298', (.6, .5, .03), P((-.2, 0, .92)), R=R, ch=.01)
for a in ((-.49, -.23), (-.49, .23), (.09, -.23), (.09, .23)): H.tube('aluminium', P((*a, .16)), P((*a, .98)), .012, 8)
for a in ((-.42, -.2), (-.42, .2), (.42, -.2), (.42, .2)): H.lathe(PLB, [(0, -.015), (.06, -.015), (.06, .015), (0, .015)], P((*a, .065)), 16, cls='NC_', R=R @ rotm((90, 0, 0)))
H.box('fabric@C9A227', (.34, .44, .7), P((.3, 0, .6)), R=R, ch=.05, taper=1.06); H.pipe('aluminium', [P((.12, -.24, .95)), P((.5, -.24, .97)), P((.5, .24, .97)), P((.12, .24, .95))], .012, 8, .05)
for i in range(5): H.lathe(['plastic@3C78A8', 'plastic@D8D4C6', 'plastic@4E8B57', 'plastic@C2542A', 'plastic@D8D4C6'][i], [(0, 0), (.035, 0), (.035, .15), (.012, .19), (.012, .23), (0, .23)], P((-.42 + i * .1, -.1, .935)), 14, cls='NC_', lm=.4)
for i in range(6): H.cyl('paper@F0EDE4', .055, .11, P((-.4 + (i % 3) * .13, .06 + (i // 3) * .12, .565)), 18, cls='NC_', lm=.4)
H.box('plastic@C9A227', (.3, .36, .3), P((-.25, 0, .34)), R=R, ch=.03, taper=1.12); H.tube(OAK, P((.02, .27, .2)), P((.02, .3, 1.55)), .013, 8); H.tube(OAK, P((-.3, .1, .25)), P((-.62, .32, 1.5)), .013, 8); H.box('fabric@CFC8B4', (.3, .08, .16), P((.02, .27, .26)), R=R, ch=.03, cls='NC_')
for s_ in (-1, 1): H.box('plastic@D9B21E', (.3, .012, .62), (-1.5, 18.3 + s_ * .13, .3), rot=(s_ * 22, 0, 0), ch=.005, cls=''); 
marker('wetsign', (-1.5, 18.3 - .145, .3), yaw=180)
# bins
for x, y in ((8, 21.0), (-17.4, 7.2), (12.2, .7)): H.cyl('metal_painted@6b6a60', .2, .75, (x, y, 0), 28, ch=.015); H.cyl(PLB, .16, .012, (x, y, .75), 24, cls='NC_')
# PA horns on the columns, conduit
for x in (-6, 6): H.lathe('metal_painted@8f8b7e', [(.04, 0), (.05, .1), (.17, .3), (.165, .3), (.04, .1)], (x, 4.5 + .62, 5.2), 22, cls='NC_', R=rotm((-70, 0, 0))); H.pipe('metal_painted@BDB6A4', [(x + .2, 5.04, 2.6), (x + .2, 5.04, 11)], .014, 6, lm=.4)
# ceremonial model of the first lander in a glass case, floor plinth
H.box(WOOD, (1.3, 1.3, .8), (3.9, 18.4, .4), ch=.015); H.box(BR, (1.32, 1.32, .03), (3.9, 18.4, .81), ch=.004)
for sx in (-1, 1):
    H.bx('glass', (3.9 + sx * .6 - .004, 17.8, .825), (3.9 + sx * .6 + .004, 19.0, 1.95), ch=0); H.bx('glass', (3.3, 18.4 + sx * .6 - .004, .825), (4.5, 18.4 + sx * .6 + .004, 1.95), ch=0)
H.bx('glass', (3.3, 17.8, 1.95), (4.5, 19.0, 1.96), ch=0, cls='NC_')
L = lambda a: V((3.9, 18.4, .83)) + V(a)
H.lathe('gold_foil', [(0, .2), (.26, .2), (.29, .26), (.29, .4), (.24, .44), (0, .44)], L((0, 0, 0)), 8, cls='NC_'); H.lathe(CREAM, [(.2, .44), (.23, .5), (.2, .68), (.1, .8), (.06, .82), (0, .82)], L((0, 0, 0)), 20, cls='NC_'); H.lathe('metal_dark', [(.04, .2), (.1, .08), (.09, .08), (.03, .2)], L((0, 0, 0)), 20, cls='NC_')
for k in range(4): a = math.radians(45 + 90 * k); c_, s_ = math.cos(a), math.sin(a); H.tube(BR, L((c_ * .27, s_ * .27, .36)), L((c_ * .5, s_ * .5, .03)), .009, 8); H.tube(BR, L((c_ * .27, s_ * .27, .22)), L((c_ * .45, s_ * .45, .1)), .006, 6); H.cyl(BR, .055, .015, L((c_ * .5, s_ * .5, 0)), 16, cls='NC_')
H.pipe(BR, [L((.1, 0, .8)), L((.1, 0, .95)), L((.16, 0, 1.0))], .004, 6); H.sphere('basalt', .5, L((0, 0, -.485)), 24, (1.1, 1.1, 1)); marker('plinth', (3.9, 17.74, .5), yaw=180)
marker('spawn', (-11.5, 5.0, 0), yaw=-29); marker('return', (15.6, 12.8, 0), yaw=43)
# self check-in posts, an information totem, charging bench, floor robot: it is 2026
for i, y in enumerate((5.6, 7.0, 8.4)):
    x = 14.2; H.box('metal_painted@E9E4D8~rough=.35', (.34, .46, .05), (x, y, .025), ch=.012); H.box('metal_painted@E9E4D8~rough=.35', (.16, .3, .95), (x, y, .5), ch=.03); H.box('metal_painted@2B2926~rough=.45', (.05, .4, .58), (x - .06, y, 1.2), rot=(0, -14, 0), ch=.015); marker(f'pod{i}', (x - .094, y, 1.207), yaw=90); H.box(ORANGE, (.165, .305, .04), (x, y, .9), ch=.004, cls='NC_'); H.box(PLB, (.012, .12, .012), (x - .083, y, .74), ch=0, cls='NC_')
H.box('metal_painted@2B2926~rough=.45', (.95, .16, 2.35), (-2.6, 12.2, 1.2), rot=(0, 0, -32), ch=.02); H.box(BR, (1.1, .34, .04), (-2.6, 12.2, .02), rot=(0, 0, -32), ch=.008); _r = rotm((0, 0, -32)); _p = V((-2.6, 12.2, 1.35)) + _r @ V((0, -.084, 0)); marker('totem', tuple(_p), yaw=-32); _p = V((-2.6, 12.2, 1.35)) + _r @ V((0, .084, 0)); marker('totem2', tuple(_p), yaw=148)
rx, ry = 13.2, .75; H.cyl('metal_painted@E9E4D8~rough=.35', .27, .2, (rx, ry, .03), 32, ch=.03); H.cyl(PLB, .272, .035, (rx, ry, .1), 32, ch=.004, cls='NC_'); H.ring('emissive@7FD8FF~e=4', .16, .175, .232, (rx, ry, 0), 32, cls='NC_', lm=.2); H.cyl(PLB, .24, .035, (rx, ry, 0), 24, cls='NC_'); H.bx(PLB, (rx - .3, .03, 0), (rx + .3, .32, .42), ch=.02)
def lamp(b, x, y, z=0):                                      # reading lamp by the seats
    b.cyl(BR, .16, .025, (x, y, z), 28, ch=.008); b.tube(BR, (x, y, .02), (x, y, 1.5), .011, 8); b.lathe('emissive@FFDDB6~e=2.6', [(.13, 1.42), (.21, 1.42 - .0), (.15, 1.72), (.147, 1.72), (.205, 1.425)], (x, y, 0), 28, cls='NC_', lm=.3); b.sphere('emissive@FFE4C6~e=16', .035, (x, y, 1.5), 10, lm=.2)
lamp(H, -15.2, 14.3); lamp(H, -9.4, 16.6); lamp(H, 7.4, 8.4)
def backpack(b, x, y, z, yaw=0, m='fabric@2F4C57', m2='fabric@C2662A'):
    R = Matrix.Rotation(math.radians(yaw), 3, 'Z'); P = lambda a: V((x, y, z)) + R @ V(a); T = R @ rotm((9, 0, 0)); b.box(m, (.31, .17, .46), P((0, 0, .235)), R=T, ch=.06, cls='NC_', lm=.6); b.box(m2, (.25, .07, .22), P((0, -.11, .15)), R=T, ch=.03, cls='NC_', lm=0); b.box(m, (.29, .19, .09), P((0, .02, .45)), R=T, ch=.035, cls='NC_', lm=0); b.pipe(PLB, [P((-.05, .06, .48)), P((-.04, .06, .54)), P((.04, .06, .54)), P((.05, .06, .48))], .008, 6, .03, lm=0)
    for s_ in (-1, 1): b.pipe('fabric@2b2b2b', [P((s_ * .09, .1, .43)), P((s_ * .11, .2, .3)), P((s_ * .1, .13, .06))], .013, 6, .08, lm=0)
backpack(H, -10.9, 11.75, 0, 168); backpack(H, 3.2, 14.05, 0, 20, 'fabric@5A3B2A', 'fabric@8d8a52'); backpack(H, -13.4, 17.1, .46, 190, 'fabric@7E2A22', 'fabric@D9B070')
def coat(b, x, y, z, yaw, m):                                # jacket thrown over a seat back
    R = Matrix.Rotation(math.radians(yaw), 3, 'Z'); r_ = random.Random(int(x * 100)); n, k = 14, 9; prof = [(.16, -.34), (.15, -.2), (.12, -.05), (.05, .03), (-.02, .045), (-.08, 0), (-.115, -.16), (-.12, -.34), (-.13, -.5)]; vs = []
    for i in range(n + 1):
        u = i / n - .5
        for j, (d, h) in enumerate(prof): f = .016 * math.sin(i * 1.7 + j * .4) * (abs(j - 4) / 4) + .010 * math.sin(i * 3.1); vs.append(V((x, y, z)) + R @ V((u * (.5 + .05 * abs(j - 4) / 4), d + (f if d > 0 else -f), h - (.05 * abs(u) if j in (0, k - 1) else 0) + .012 * math.sin(i * 2.3) * (j in (0, k - 1)))))
    fs = [(i * k + j, (i + 1) * k + j, (i + 1) * k + j + 1, i * k + j + 1) for i in range(n) for j in range(k - 1)]; b.add(m, vs, fs + [f[::-1] for f in fs], 'NC_', 0)
coat(H, -11.7, 10.93, .93, 0, 'fabric@B5862F'); coat(H, 5.6, 14.33, .93, 0, 'fabric@31465C'); coat(H, 13.1, 18.55, .93, -20, 'fabric@6b6f58')
# things people put down
mug(H, -12.0, 14.3, .345, 'metal_painted@31557A'); mug(H, -12.75, 14.45, .345); papers(H, -11.7, 14.25, .345, 5, 30); H.box('plastic@16181b~rough=.25', (.078, .155, .009), (-12.3, 14.15, .35), rot=(0, 0, 24), ch=.003, cls='NC_', lm=0); H.box('screen@9fd4ff~e=1.2', (.07, .145, .001), (-12.3, 14.15, .3552), rot=(0, 0, 24), ch=0, cls='NC_', lm=0)
for i, (m, w, d) in enumerate((('plastic@7B2B21', .15, .22), ('plastic@E2D3AE', .14, .21), ('plastic@2F4C66', .15, .215))): H.box(m, (w, d, .024), (-13.05, 14.25, .357 + i * .025), rot=(0, 0, 8 - i * 13), ch=.002, cls='NC_', lm=0)
# a child's wooden rocket and blocks on the rug
H.lathe('wood_oak@D9A05A', [(0, 0), (.035, 0), (.04, .02), (.04, .12), (.028, .17), (0, .21)], (-10.7, 13.3, .017), 16, cls='NC_', lm=0); [H.box('plastic@B5382A~rough=.5', (.05, .008, .06), V((-10.7, 13.3, .05)) + rotm((0, 0, 120 * k)) @ V((.05, 0, 0)), rot=(0, 0, 120 * k), ch=.002, cls='NC_', lm=0) for k in range(3)]
for i, (x, y, z, a) in enumerate(((-10.35, 13.55, 0, 10), (-10.28, 13.52, .05, 40), (-10.45, 13.1, 0, 70), (-10.9, 12.95, 0, 25), (-10.1, 13.2, 0, 5))): H.box(['plastic@D9A13C', 'plastic@2F6D73', 'plastic@B5382A', 'wood_oak@D9A05A', 'plastic@2F6D73'][i], (.05, .05, .05), (x, y, .042 + z), rot=(0, 0, a), ch=.004, cls='NC_', lm=0)
# neck pillow, thermos, folded blanket on the seats; newspaper on the floor by them
H.lathe('fabric@5d7a80', [(.09, -.045), (.135, 0), (.09, .045), (.05, 0), (.09, -.045)], (-13.45, 11.25, .505), 22, 20, 320, cls='NC_', lm=0); H.cyl('metal_painted@2E5A46', .036, .24, (-12.95, 11.4, .458), 18, ch=.01, cls='NC_', lm=0); H.box('fabric@A5432E', (.44, .34, .05), (6.15, 8.34, .49), rot=(4, 0, 6), ch=.022, cls='NC_', lm=0); H.box('fabric@D9C9A4', (.44, .33, .04), (6.15, 8.34, .535), rot=(4, 0, 3), ch=.018, cls='NC_', lm=0)
for x, y, a in ((-9.0, 12.3, 30), (4.1, 9.35, -18), (8.5, 21.5, 10)): z = .437 if y > 21 else 0; H.box('paper@E6DFCD', (.42, .3, .004), (x, y, z + .003), rot=(0, 0, a), ch=0, cls='NC_', lm=0); H.box('paper@D8D0BC', (.21, .3, .003), (x + .03, y + .02, z + .0065), rot=(0, 0, a + 7), ch=0, cls='NC_', lm=0)


# ================================================================ suit-up room: tiled white room
X0, X1, Y0, Y1, ZC = 18.6, 30.6, 9.0, 16.0, 3.1; T = 'tile_small@F2F6F6~k=5'; G2 = 'metal_painted@C9CCC6'
S.bx('linoleum@8FA39A', (X0 - .6, Y0, -.25), (X1, Y1 + .3, 0), ch=0)
S.wall(T, (X0, Y0 - .3, 0), (X1 + .3, Y0, ZC)); S.wall(T, (X1, Y0 - .3, 0), (X1 + .3, Y1 + .3, ZC)); S.wall(T, (X0, Y1, 0), (X1 + .3, Y1 + .3, ZC), [(26.6, 28.4, 0, 2.3)]); S.wall(T, (X0 - .02, Y0, 0), (X0 + .06, Y1, ZC), [(12, 13.6, 0, 2.3)])
S.bx('plaster', (X0 - .6, Y0 - .3, ZC), (X1 + .3, Y1 + .3, ZC + .4), ch=0, lm=.7)
for (a, b) in (((X0 + .06, Y0, 1.32), (X1, Y0 + .012, 1.42)), ((X1 - .012, Y0, 1.32), (X1, Y1, 1.42)), ((X0 + .06, Y1 - .012, 1.32), (26.5, Y1, 1.42)), ((28.5, Y1 - .012, 1.32), (X1, Y1, 1.42))): S.bx('metal_painted@C2542A', a, b, ch=0, cls='NC_')
for (a, b) in (((X0 + .06, Y0, 0), (X1, Y0 + .02, .12)), ((X1 - .02, Y0, 0), (X1, Y1, .12)), ((X0 + .06, Y1 - .02, 0), (26.5, Y1, .12))): S.bx('rubber', a, b, ch=.004)
for x in (20.4, 23.2, 26, 28.8):                            # fluorescent troffers
    S.bx(G2, (x - .32, 10.1, ZC - .07), (x + .32, 14.9, ZC), ch=.01, lm=0)
    for s_ in (-.14, .14): S.bx('emissive@EAF4FF~e=9', (x + s_ - .07, 10.2, ZC - .085), (x + s_ + .07, 14.8, ZC - .07), ch=0, cls='NC_', lm=.2)
S.pipe('metal_painted@D5D3C8', [(18.7, 9.25, 2.85), (30.4, 9.25, 2.85)], .05, 10); S.pipe('metal_painted@4C7FA0', [(18.7, 9.4, 2.9), (30.3, 9.4, 2.9), (30.3, 15.8, 2.9)], .03, 8); S.pipe('metal_painted@C9A227', [(18.7, 9.5, 2.95), (30.2, 9.5, 2.95), (30.2, 15.7, 2.95)], .022, 8)
# suits on racks along the south wall
SUITS = np.load('/root/w/scratch/earth_lm/suits.npz')      # hung cloth, simulated by earth_suits.py
def suit(b, x, y, z, col, yaw=0, k=0):
    R = Matrix.Rotation(math.radians(yaw), 3, 'Z'); P = lambda a: V((x, y, z)) + R @ V(a); F = f'skin_suit@{col}~rough=.78'; v, f = SUITS[f'v{k}'], SUITS[f'f{k}']; v = np.clip(v, (-9, -.235, -9), (9, 9, 9)); w = v @ np.array(R).T + np.array([x, y, z]); U = [[(float(v[i][0]), float(v[i][2])) for i in t] for t in f]; b.add(F, [tuple(map(float, p)) for p in w], [tuple(map(int, t)) for t in f], 'NC_', 0, U)
    front = lambda px, pz: max([float(p[1]) for p in v if abs(p[0] - px) < .05 and abs(p[2] - pz) < .05] or [.1])                                        # hard parts sit on the cloth, wherever it came to rest
    b.lathe('aluminium', [(.112, -.015), (.137, -.015), (.137, .035), (.112, .035)], P((0, 0, 1.55)), 32, cls='NC_', lm=0); b.lathe('metal_painted@7E2A20', [(.138, 0), (.143, .004), (.143, .018), (.138, .022)], P((0, 0, 1.55)), 32, cls='NC_', lm=0); b.lathe('plastic_black', [(0, -.05), (.112, -.05)], P((0, 0, 1.55)), 28, cls='NC_', lm=0)
    for s_ in (-1, 1): c = SUITS[f'arm{k}{s_}']; b.lathe('aluminium', [(.05, -.02), (.066, -.02), (.066, .02), (.05, .02)], P((float(c[0]), float(c[1]), float(c[2]) - .012)), 20, cls='NC_', lm=0); b.lathe('plastic_black', [(0, 0), (.05, 0)], P((float(c[0]), float(c[1]), float(c[2]) - .02)), 16, cls='NC_', lm=0, flip=True)
    q = front(0, 1.2); b.box('metal_painted@4a4d50', (.21, .045, .15), P((0, q + .008, 1.2)), R=R @ rotm((-4, 0, 0)), ch=.014, cls='NC_', lm=0); b.box('plastic_black', (.15, .008, .05), P((0, q + .034, 1.225)), R=R @ rotm((-4, 0, 0)), ch=.002, cls='NC_', lm=0)
    for i in range(3): b.cyl('aluminium', .011, .012, P((-.05 + i * .05, q + .036, 1.155)), 12, cls='NC_', lm=0)
    for s_, m in ((-1, 'metal_painted@2F6FA0'), (1, 'metal_painted@A52A1C')): q = front(s_ * .1, 1.33); b.lathe('aluminium', [(0, 0), (.03, 0), (.03, .02), (.02, .024), (0, .024)], P((s_ * .1, q - .004, 1.33)), 18, cls='NC_', R=R @ rotm((-90, 0, 0)), lm=0); b.lathe(m, [(0, 0), (.019, 0), (.019, .034), (0, .034)], P((s_ * .1, q, 1.33)), 16, cls='NC_', R=R @ rotm((-90, 0, 0)), lm=0)
    q = front(.1, 1.33); b.pipe('rubber@55524a', [P((.1, q + .02, 1.33)), P((.15, q + .10, 1.2)), P((.19, q + .07, .95)), P((.14, front(.14, .85) + .03, .78)), P((.02, front(.02, .9) + .05, .9))], .014, 10, .1, lm=0)
    b.pipe('fabric@2f2d2a', [P((sx, front(sx * .9, .98) + .006, .985 + .012 * abs(sx))) for sx in (-.17, -.1, 0, .1, .17)], .016, 6, .05, lm=0); b.box('aluminium', (.05, .012, .045), P((.02, front(0, .98) + .02, .985)), R=R, ch=.004, cls='NC_', lm=0)
    b.box(CRM, (.105, .007, .062), P((-.105, front(-.1, 1.235) + .004, 1.245)), R=R, ch=.002, cls='NC_', lm=0)
    b.tube('chrome', P((-.17, -.03, 1.505)), P((.17, -.03, 1.505)), .011, 10, lm=0); b.pipe('chrome', [P((0, -.03, 1.505)), P((0, -.03, 1.72)), P((0, -.03, 1.80)), P((0, -.07, 1.80)), P((0, -.07, 1.76))], .006, 8, .025, lm=0)
    for s_ in (-1, 1):                                       # boots stood on the tray under each suit, toes out, never quite square
        a = random.uniform(-14, 14); B2 = R @ rotm((0, 0, a)); o = V((s_ * .11, .10 + random.uniform(-.02, .03), 0)); Q = lambda c: P(o) + B2 @ V(c); L = 'leather@4b4a48~scale=.5'
        b.capsule(L, Q((0, .10, .062)), Q((0, -.06, .062)), .052, .046, 14, lm=0); b.lathe(L, [(.052, .05), (.058, .12), (.062, .22), (.066, .25), (.060, .252), (.05, .2), (0, .16)], Q((0, -.05, 0)), 20, cls='NC_', lm=0); b.box('rubber@2b2b2b', (.106, .27, .026), Q((0, .02, .013)), R=B2, ch=.011, cls='NC_', lm=0); b.box('fabric@6a6862', (.112, .03, .018), Q((0, .0, .105)), R=B2 @ rotm((28, 0, 0)), ch=.006, cls='NC_', lm=0); b.lathe('metal_dark', [(.060, .185), (.066, .195), (.064, .205)], Q((0, -.05, 0)), 18, cls='NC_', lm=0)
CRM = 'plastic@E8E4D8'
def gloves(b, x, y, z, yaw=0, col='DCD8CC'):                 # a pair, dropped on the shelf
    for s_ in (-1, 1):
        R = Matrix.Rotation(math.radians(yaw + s_ * 9), 3, 'Z'); P = lambda a: V((x + s_ * .055, y, z)) + R @ V(a); m = f'skin_suit@{col}'; b.lathe('aluminium', [(.042, -.012), (.05, -.012), (.05, .012), (.042, .012)], P((0, -.08, .05)), 18, cls='NC_', R=R @ rotm((90, 0, 0)), lm=0); b.capsule(m, P((0, -.07, .045)), P((0, .03, .032)), .038, .036, 12, lm=0)
        for i in range(4): b.capsule('rubber@3a3a3c', P((-.03 + i * .02, .04, .026)), P((-.034 + i * .023, .085 + .012 * (1 - abs(i - 1.5) / 1.5), .016)), .0125, .011, 8, lm=0)
        b.capsule('rubber@3a3a3c', P((-s_ * .035, -.01, .03)), P((-s_ * .062, .035, .018)), .014, .012, 8, lm=0)
def helmet(b, x, y, z, yaw=0):
    R = Matrix.Rotation(math.radians(yaw), 3, 'Z'); P = lambda a: V((x, y, z)) + R @ V(a)
    b.sphere('plastic@E8E4D8~rough=.25', .165, P((0, 0, .17)), 28, (1, 1.08, 1.05)); b.sphere('chrome@C99A48', .158, P((0, .035, .18)), 28, (.9, 1, .78)); b.lathe('aluminium', [(.115, 0), (.14, 0), (.14, .04), (.115, .04)], P((0, 0, 0)), 28, cls='NC_')
    for s_ in (-1, 1): b.lathe('metal_dark', [(0, 0), (.035, 0), (.035, .03), (0, .03)], P((s_ * .155, 0, .19)), 16, cls='NC_', R=R @ rotm((0, 90 * s_, 0)))
S.tube('chrome', (19.6, 9.38, 1.90), (29.6, 9.38, 1.90), .016, 14)
for x in (19.6, 22.1, 24.6, 27.1, 29.6): S.tube('chrome', (x, 9.0, 1.90), (x, 9.38, 1.90), .013, 10); S.lathe('chrome', [(0, 0), (.05, 0), (.05, .012), (0, .012)], (x, 9.0, 1.90), 16, cls='NC_', R=rotm((-90, 0, 0)))
S.bx('metal_painted@D8D8D0', (19.2, 9.0, 2.05), (30.0, 9.42, 2.08), ch=.006); S.bx('metal_painted@D8D8D0', (19.2, 9.02, .06), (30.0, 9.75, .1), ch=.006, cls='')
cols = ['B9562B', 'B9562B', 'D4D0C6', 'B9562B', 'D4D0C6', 'B9562B', 'B9562B']
for i in range(7):
    x = 19.95 + i * 1.53; suit(S, x, 9.45, .10, cols[i], random.uniform(-7, 7), (0, 1, 2, 1, 0, 2, 1)[i]); helmet(S, x + .16, 9.21, 2.085, random.uniform(-25, 25)); gloves(S, x - .28, 9.24, 2.085, random.uniform(-30, 30), cols[i])
    if i < 6: S.bx('metal_painted@D8D8D0', (x + .74, 9.0, .1), (x + .76, 9.7, 2.05), ch=.004)
    S.box('plastic@E9E4D6', (.34, .01, .1), (x, 9.43, 2.0), ch=.002, cls='NC_'); marker(f'tag{i}', (x, 9.436, 2.0), yaw=180)
S.bx('COL', (0, 0, 0), (.1, .1, .1)) if False else None
S.bx('plaster', (19.2, 9.0, 0), (30.0, 9.8, 2), ch=0, cls='COL_')
# lockers on the north wall
for i in range(8):
    x = 19.3 + i * .5; S.bx('metal_painted@8FA39A', (x, 15.5, .1), (x + .485, 15.97, 1.95), ch=.01); S.bx('metal_dark', (x + .38, 15.485, 1.0), (x + .41, 15.5, 1.14), ch=.003, cls='NC_', lm=.4)
    for k in range(5): S.bx('plastic_black', (x + .12, 15.497, 1.68 + k * .03), (x + .36, 15.499, 1.69 + k * .03), ch=0, cls='NC_', lm=.2)
    S.bx('plastic@E9E4D6', (x + .14, 15.496, 1.52), (x + .34, 15.499, 1.58), ch=0, cls='NC_', lm=.3)
S.bx('rubber', (19.3, 15.55, 0), (23.3, 15.97, .1)); S.box('leather@6B4A2B', (.5, .3, .25), (20.6, 15.7, 2.08), ch=.05, cls='NC_'); S.box('paper@B08A5C', (.4, .3, .3), (22.3, 15.72, 2.1), ch=.004, cls='NC_')
# benches in the middle
for x in (21.6, 25.0):
    for i in range(4): S.bx(OAK, (x - 1.1, 12.0 + i * .11, .43), (x + 1.1, 12.0 + i * .11 + .095, .465), ch=.008)
    for sx in (-.85, .85): S.pipe('aluminium', [(x + sx, 12.03, 0), (x + sx, 12.03, .42), (x + sx, 12.4, .42), (x + sx, 12.4, 0)], .018, 10, .05)
helmet(S, 25.5, 12.2, .468, 160); S.box('fabric@DCD8CC', (.4, .3, .05), (21.1, 12.2, .49), rot=(0, 0, 14), ch=.02, cls='NC_'); S.box('rubber@4a4844', (.11, .28, .22), (22.2, 11.75, .11), rot=(0, 0, 10), ch=.035, cls='NC_'); S.box('rubber@4a4844', (.11, .28, .22), (22.36, 11.73, .11), rot=(0, 0, -6), ch=.035, cls='NC_'); mug(S, 24.4, 12.15, .466)
# test console with gauges by the north wall
S.bx('metal_painted@8FA39A', (24.0, 15.25, 0), (26.1, 15.97, .95), ch=.02); S.bx('metal_painted@75877F', (24.0, 15.6, .95), (26.1, 15.97, 1.75), ch=.02); marker('console', (25.05, 15.595, 1.35), yaw=180 - 180)
for i in range(7):
    for j in range(2): S.lathe(random.choice(['plastic@C2542A', 'plastic@E9E4D6', PLB, 'plastic@4E8B57']), [(0, 0), (.022, 0), (.018, .025), (0, .025)], (24.25 + i * .27, 15.35 + j * .14, .95), 12, cls='NC_', lm=.3)
for i in range(3): x = 24.3 + i * .16; S.cyl(['metal_painted@4C7FA0', 'metal_painted@4C7FA0', 'metal_painted@C9A227'][i], .07, 1.1, (28.9 + i * .2, 15.75, 0), 18, ch=.03); S.lathe('brass', [(0, 0), (.03, 0), (.02, .08), (0, .1)], (28.9 + i * .2, 15.75, 1.1), 12, cls='NC_')
S.beam('fabric@2f2d2a', (28.75, 15.66, .7), (29.5, 15.66, .7), .05, .01); S.pipe('rubber@55524a', [(29.1, 15.7, 1.2), (29.3, 15.4, 1.0), (29.6, 15.5, .5), (30.3, 15.6, .7), (30.45, 15.5, 1.4)], .015, 8, .1)
# drain, mat, sign, clock marker, mirror
S.bx('metal_dark', (24.2, 13.6, 0), (24.5, 13.9, .004), ch=0, cls='NC_'); S.bx('rubber', (26.5, 14.6, 0), (28.5, 15.7, .012), ch=.004, cls='NC_'); S.bx('metal_dark', (X1 - .03, 11.16, .46), (X1 - .002, 12.44, 2.14), ch=.006, cls='NC_'); marker('mirror', (X1 - .032, 11.8, 1.3), yaw=90); marker('suitclock', (X1 - .03, 13.6, 2.3), yaw=90); marker('suitposter', (X1 - .02, 14.6, 1.95), yaw=90); S.bx('aluminium', (X1 - .02, 14.1, 1.4), (X1, 15.1, 2.5), ch=.004); S.lathe('metal_dark', [(0, 0), (.2, 0), (.2, .04), (0, .03)], (X1, 13.6, 2.3), 32, cls='NC_', R=rotm((0, -90, 0)))
# exit door frame, sliding leaves are DYN
for a, b in (((26.48, 15.94, 0), (26.6, 16.36, 2.42)), ((28.4, 15.94, 0), (28.52, 16.36, 2.42)), ((26.48, 15.94, 2.3), (28.52, 16.36, 2.42))): S.bx('metal_painted@A8552A', a, b, ch=.012)
S.bx(DK, (26.7, 15.8, 2.5), (28.3, 15.99, 2.8), ch=.02); marker('sign_pad', (27.5, 15.795, 2.65), yaw=0); marker('door', (27.5, 16.15, 0))
D = Build('door')
for k, x in ((0, 26.6), (1, 27.5)):
    D.bx('metal_painted@C9CCC6', (x, 16.1, .02), (x + .9, 16.15, 1.0), ch=.004); D.bx('metal_painted@C9CCC6', (x, 16.1, 1.9), (x + .9, 16.15, 2.29), ch=.004); D.bx('metal_painted@C9CCC6', (x, 16.1, 1.0), (x + .15, 16.15, 1.9), ch=.004); D.bx('metal_painted@C9CCC6', (x + .75, 16.1, 1.0), (x + .9, 16.15, 1.9), ch=.004); D.bx('glass', (x + .15, 16.12, 1.0), (x + .75, 16.13, 1.9), ch=0); D.bx('rubber', (x + .02, 16.095, .1), (x + .88, 16.1, .4), ch=0)
    pts = D.finish(); bpy.ops.object.select_all(action='DESELECT')
    for o in pts: o.select_set(True)
    bpy.context.view_layer.objects.active = pts[0]; bpy.ops.object.join(); pts[0].name = f'DYN_door{k}'

h = H.finish(); s = S.finish(); dawn(); cast_albedo()
if 'prev' in sys.argv: preview('/tmp/eh1.jpg', (-14, 2.5, 1.7), (6, 20, 4), 24, 800, 450, 18); preview('/tmp/eh2.jpg', (20, 14.5, 1.7), (28, 10, 1.2), 24, 800, 450, 18); raise SystemExit
# a stand-in sunlit ground so daylight bounces in from outside
g = box('OUT', (300, 200, .1), (0, 123, -.3), 'concrete_apron', bevel=0); 

staged({'earth_hall': (bakeable(h), 2048, 9, 4, dawn, True, None), 'earth_suit': (bakeable(s), 768, 24, 4, dawn, True, None), 'earth_hall_dusk': (None, 1536, 12, 4, dusk, False, 'earth_hall')}, 'earth_hall')
bpy.data.objects.remove(g); export('earth_hall')
