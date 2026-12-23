"""Reusable pieces of Novy Rassvet. Local frame: x along the wall, -y out to the street, z up."""
from city_lib import *
import city_lib as L
_e = L.emit
def emit(mat_, V, N, F, C, S, U=None, cls=''): _e(mat_, V, N, F, C, S, U, cls or 'NC_')
L.emit = emit

def col(x0, x1, y0, y1, z0, z1):
    with zone('col'): box((x1 - x0, y1 - y0, z1 - z0), ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), 'plaster', 0, cls='COL_')
WARM = (1, .66, .36); TUNG = (1, .76, .5); COOL = (.75, .9, 1)
FRAMES = ['metal_painted@8C9A93', 'metal_painted@D8D2C0', 'metal_painted@6E4A34', 'metal_painted@C9C4B4', 'metal_painted@5B6E6A']

def win(u, z, w, h, d=.28, kind='flat', lit=None, near=False, frame=None, sill=True, div=2, transom=False, cls=''):
    """fills a hole whose lower-left corner is (u,z); pane sits d behind the wall face"""
    f = frame or R.choice(FRAMES); t = .07; b = .008 if near else 0; lit = lit if lit is not None else (R.choice([1, 1, .8, .5, 1.25]) if R.random() < .74 else 0); k = kind if lit > 0 else ('dark' if kind != 'shop' else 'shop')
    window(w - .04, h - .04, k, lit, loc=(u + w / 2, d + .03, z + h / 2))
    for a, bb_, c, e in ((0, w, 0, t), (0, w, h - t, h), (0, t, t, h - t), (w - t, w, t, h - t)): bb(u + a, u + bb_, d - .05, d + .02, z + c, z + e, f, b, skip='y+', lms=.7)
    for i in range(1, div): x = u + w * (i / div if div != 2 or w > 1.9 else .36); bb(x - .03, x + .03, d - .045, d + .02, z + t, z + h - t, f, b, skip='y+ z- z+', lms=.7)
    if transom: bb(u + t, u + w - t, d - .045, d + .02, z + h * .7, z + h * .7 + .05, f, b, skip='y+ x- x+', lms=.7)
    if sill: box((w + .16, d + .08, .04), (u + w / 2, d / 2 - .06, z - .005), 'metal_painted@8E9390~wear=.5', .006 if near else 0, pitch=4, skip='z-', lms=.7)

def laundry(x0, x1, y, z):
    tube([(x0, y, z), ((x0 + x1) / 2, y, z - .04), (x1, y, z)], .004, 'plastic_black', 4, 0); x = x0 + .12
    while x < x1 - .5:
        w = R.uniform(.3, .75); h = R.uniform(.4, .95); m = R.choice(['fabric@D9D4C6', 'fabric@8FA0B0', 'fabric@A8483A', 'fabric@C8B27A', 'fabric@5A6B58', 'fabric@E4DED0']); ph = R.random() * 6
        P = [[(x + w * i / 7, y + .035 * math.sin(i * 1.7 + ph) * (1 - v) + .01, z - .02 - h * (1 - v)) for i in range(8)] for v in np.linspace(0, 1, 5)]; grid(P, m); grid(np.array(P) + [0, .006, 0], m, flip=True, lms=.4); x += w + R.uniform(.04, .25)
def bike(x, y, z, yaw=0, lean=8):
    c = R.choice(['metal_painted@2E6B5A~wear=.4', 'metal_painted@8A2E22~wear=.4', 'metal_painted@2F4E86~wear=.4'])
    with at(x, y, z, yaw=yaw, pitch=lean), one(1.9, 1.1):
        for cx in (-.52, .52):
            tube([(cx + .33 * math.cos(a), 0, .34 + .33 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 19)], .018, 'rubber', 6, 0); tube([(cx + .3 * math.cos(a), 0, .34 + .3 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 15)], .008, 'chrome', 4, 0)
            for a in np.linspace(0, math.pi, 7)[:-1]: tube([(cx + .3 * math.cos(a), 0, .34 + .3 * math.sin(a)), (cx - .3 * math.cos(a), 0, .34 - .3 * math.sin(a))], .0018, 'chrome', 3, 0)
        for a, b in (((-.52, 0, .34), (-.05, 0, .32)), ((-.05, 0, .32), (-.2, 0, .85)), ((-.52, 0, .34), (-.17, 0, .76)), ((-.05, 0, .32), (.36, 0, .78)), ((-.17, 0, .76), (.35, 0, .82)), ((.52, 0, .34), (.34, 0, .95))): tube([a, b], .015, c, 7)
        tube([(.2, -.26, .98), (.36, -.18, 1.0), (.34, 0, .97), (.36, .18, 1.0), (.2, .26, .98)], .012, 'chrome', 6, .06); box((.26, .14, .06), (-.21, 0, .88), 'leather@2A1C14', .02); lathe([(.09, -.004), (.09, .004)], (-.05, 0, .32), 'metal_dark', 12, pitch=90)
def plant(x_, y_, z_, s=1.0):
    with at(x_, y_, z_), one(1.0 * s, .8 * s): _plant(0, 0, 0, s)
def _plant(x, y, z, s):
    cyl(.11 * s, .2 * s, (x, y, z), 'plaster@A2522F', 12, r2=.14 * s)
    for i in range(int(11)):
        a = R.random() * 6.28; l = R.uniform(.25, .5) * s; dx, dy = math.cos(a) * l * .7, math.sin(a) * l * .7; n = np.array([-math.sin(a), math.cos(a), 0]) * .035 * s; p0 = np.array([x, y, z + .18 * s]); p1 = p0 + [dx * .5, dy * .5, l * .9]; p2 = p0 + [dx * 1.2, dy * 1.2, l * .75]; m = R.choice(['plastic@3E5B2A~rough=.5', 'plastic@55702F~rough=.5'])
        quad(p0 - n * .4, p0 + n * .4, p1 + n, p1 - n, m, .5); quad(p1 - n, p1 + n, p2 + n * .1, p2 - n * .1, m, .5); quad(p0 + n * .4, p0 - n * .4, p1 - n, p1 + n, m, .5); quad(p1 + n, p1 - n, p2 - n * .1, p2 + n * .1, m, .5)

def balcony(u, z, w, d=1.05, near=False, style=0, clutter=True):
    """slab and parapet in front of the wall face from u to u+w"""
    bb(u, u + w, -d, .0, z - .16, z, 'concrete_worn', .015, skip='y+'); bb(u - .02, u + w + .02, -d - .02, -d + .1, z - .2, z + .02, 'concrete_worn', .012); q = .012 if near else .004
    if style == 0: # precast ribbed parapet
        bb(u, u + w, -d, -d + .07, z + .06, z + .95, 'concrete_panel', q)
        n = int(w / .16)
        for i in range(n): bb(u + .06 + i * (w - .12) / n, u + .06 + i * (w - .12) / n + .07, -d - .045, -d, z + .1, z + .9, 'concrete_panel', q if near else 0, skip='y+', lms=.6)
        bb(u - .03, u + w + .03, -d - .06, -d + .12, z + .95, z + 1.02, 'concrete_worn', .01)
    else: # rail with painted sheets
        c = R.choice(['metal_painted@6B8F92~wear=.5', 'metal_painted@B08A3E~wear=.5', 'metal_painted@9C4A36~wear=.5', 'metal_painted@7C8A5A~wear=.5', 'glass_frosted'])
        for x in np.linspace(u + .03, u + w - .03, 4): tube([(x, -d + .04, z), (x, -d + .04, z + 1.04)], .02, 'metal_painted@4A4F50~wear=.5', 6)
        tube([(u + .03, 0, z + 1.04), (u + .03, -d + .04, z + 1.04), (u + w - .03, -d + .04, z + 1.04), (u + w - .03, 0, z + 1.04)], .024, 'metal_painted@4A4F50~wear=.5', 8, .03)
        k = 3
        for i in range(k): a = u + .05 + i * (w - .1) / k; box(((w - .1) / k - .03, .012, .78), (a + (w - .1) / k / 2, -d + .0, z + .5), c, .002)
    for s, x in ((1, u), (-1, u + w)): bb(min(x, x + s * .06), max(x, x + s * .06), -d + .08, 0, z, z + 1.0, 'concrete_panel', .006) if style == 0 else bb(min(x, x + s * .015), max(x, x + s * .015), -d + .06, 0, z + .1, z + .9, c, 0)
    if clutter:
        r = R.random()
        if r < .55: laundry(u + .1, u + w - .1, -d + .28, z + 2.05 if R.random() < .5 else z + 1.75)
        if R.random() < .3: bike(u + w * .5, -.35, z, R.choice([0, 180]), 6)
        for _ in range(R.choice([0, 1, 2, 3])): plant(u + R.uniform(.2, w - .2), -d + R.uniform(.16, .3), z + (1.02 if style == 0 and R.random() < .5 else 0), R.uniform(.8, 1.2))
        if R.random() < .4: box((.5, .35, .4), (u + w - .4, -.3, z + .2), R.choice(['wood_oak', 'metal_painted@6A7A4F', 'plastic@A33A2A']), .02)
        if R.random() < .3: box((.5, .42, .5), (u + .4, -.25, z + 1.9), 'metal_painted@C9C6BA~wear=.5', .02)  # air unit

def ribs(u0, u1, z0, z1, mat_, pitch=.3, w=.14, d=.09, b=.01):
    n = int((u1 - u0) / pitch); p = (u1 - u0) / n
    for i in range(n): bb(u0 + p * (i + .5) - w / 2, u0 + p * (i + .5) + w / 2, -d, 0, z0, z1, mat_, b, skip='y+', lms=.8)

def screen(u0, u1, z0, z1, cell=.62, mat_='concrete_worn', d=.22, back='FFBE78', e=.5):
    """precast breeze-block lattice, lit from behind"""
    nu, nz = round((u1 - u0) / cell), round((z1 - z0) / cell); cu, cz = (u1 - u0) / nu, (z1 - z0) / nz
    for i in range(nu + 1): bb(u0 + i * cu - .035, u0 + i * cu + .035, 0, d, z0, z1, mat_, .008, lms=.7, skip='z- z+')
    for j in range(nz + 1): bb(u0, u1, .01, d - .01, z0 + j * cz - .035, z0 + j * cz + .035, mat_, .008, lms=.7, skip='x- x+')
    for i in range(nu):
        for j in range(nz):
            s = 1 if (i + j) % 2 else -1; box((cu * 1.22, .07, .05), (u0 + (i + .5) * cu, .1, z0 + (j + .5) * cz), mat_, 0, roll=s * 45, lms=.5, skip='x- x+')
    window(u1 - u0, z1 - z0, 'stair', e * 2, loc=((u0 + u1) / 2, d + .06, (z0 + z1) / 2))

def resid(W, z0, floors, H=3.1, bay=3.1, t=.35, wallm='concrete_panel', band='concrete_worn', near=1, pattern='wbwb', seed=0, bd=1.05, lit=None):
    """floors of flats. Returns top z"""
    R.seed(100 + seed); n = max(1, round(W / bay)); bw = W / n; holes = []; items = []
    for f in range(floors):
        z = z0 + f * H
        for i in range(n):
            k = pattern[(i + (f % 2 if 'x' in pattern else 0)) % len(pattern)].replace('x', 'w'); u = i * bw
            if k == 'w': h = (u + bw / 2 - .8, u + bw / 2 + .8, z + .85, z + 2.4); items.append(('w', h, f, z, u))
            elif k == 'r': h = (u + .22, u + bw - .22, z + .9, z + 2.35); items.append(('r', h, f, z, u))
            else: h = (u + bw / 2 - 1.05, u + bw / 2 + 1.05, z + .02, z + 2.4); items.append(('b', h, f, z, u))
            holes.append(h)
    top = z0 + floors * H; wall(0, W, z0, top + .5, t, wallm, holes, back=False, ends=False)
    for k, h, f, z, u in items:
        nr = f < near; w, hh = h[1] - h[0], h[3] - h[2]
        if k == 'b':
            fr = R.choice(FRAMES); win(h[0], h[2], .8, hh, t - .1, near=nr, frame=fr, sill=False, div=1); win(h[0] + .8, h[2] + .75, w - .8, hh - .75, t - .1, near=nr, frame=fr, sill=False, div=1); bb(h[0] + .8, h[1], t - .16, t, h[2], h[2] + .75, 'plaster@B9B4A2', 0, skip='y+')
            balcony(u + bw / 2 - 1.35, z, 2.7, bd, nr, R.choice([0, 0, 1]) if 'x' in pattern else (0 if (seed % 2) else 1))
        else: win(h[0], h[2], w, hh, t - .1, near=nr, div=2 if k == 'w' else 3, lit=lit)
    for f in range(floors + 1): bb(-.02, W + .02, -.1, .02, z0 + f * H - .14, z0 + f * H + .1, band, .015, skip='y+')
    for i in range(n + 1): bb(i * bw - .11, i * bw + .11, -.24, .0, z0 - .0, top + .3, band, .015, skip='y+ z-')
    bb(-.1, W + .1, -.3, .3, top + .42, top + .62, band, .02); return top + .6

def office(W, z0, floors, H=3.3, wallm='concrete_board', seed=0, fin=1.1, near=1):
    """ribbon windows behind deep concrete fins"""
    R.seed(300 + seed); t = .3; holes = [(.3, W - .3, z0 + f * H + .95, z0 + f * H + 2.65) for f in range(floors)]; top = z0 + floors * H; wall(0, W, z0, top + .8, t, wallm, holes, back=False, ends=False)
    for f, h in enumerate(holes):
        n = max(1, round((h[1] - h[0]) / fin / 2)); s = (h[1] - h[0]) / n; on = R.random() < .8
        for i in range(n): win(h[0] + i * s, h[2], s, h[3] - h[2], t - .06, 'office', lit=(R.choice([.9, 1.1, .7]) if on and R.random() < .75 else 0), near=f < near, frame='metal_painted@5E6664', sill=False, div=2)
        bb(0, W, -.45, 0, h[3] + .02, h[3] + .16, 'concrete_worn', .015, skip='y+'); bb(0, W, -.3, 0, h[2] - .14, h[2] - .02, 'concrete_worn', .015, skip='y+')
    n = round(W / fin)
    for i in range(n + 1): box((.13, .52, top - z0 + .5), (min(max(i * W / n, .065), W - .065), -.26, (z0 + top + .5) / 2), 'concrete_board', .018, skip='y+', lms=.8)
    bb(-.08, W + .08, -.6, .3, top + .5, top + .85, 'concrete_board', .025); return top + .85

def body(W, D, z0, z1, mat_='concrete_worn', y0=.35, sides=True):
    """back volume of a building, front left open"""
    for x, m in ((0, 1), (W, -1)):
        if sides: quad(*([(x, D, z0), (x, y0, z0), (x, y0, z1), (x, D, z1)] if m > 0 else [(x, y0, z0), (x, D, z0), (x, D, z1), (x, y0, z1)]), mat_, .5)
    quad((W, D, z0), (0, D, z0), (0, D, z1), (W, D, z1), mat_, .2); quad((0, y0 - .3, z1), (W, y0 - .3, z1), (W, D, z1), (0, D, z1), mat_, .25); quad((0, D, z0), (W, D, z0), (W, y0 - .35, z0), (0, y0 - .35, z0), mat_, .8)
def roofstuff(W, D, z, seed=0):
    R.seed(500 + seed)
    for _ in range(int(W / 2.5)): x, y = R.uniform(1, W - 1), R.uniform(1.2, D - 1); s = R.uniform(.7, 2); box((s * 1.3, s, s * .8), (x, y, z + s * .4), R.choice(['metal_painted@8B8F86~wear=.6', 'concrete_worn', 'aluminium']), .02, lms=.5); tube([(x, y, z), (x, y, z + s + 1.6), (x + .6, y, z + s + 1.6)], .11, 'aluminium', 10, .25, lms=.5)
    for _ in range(3): x, y = R.uniform(1, W - 1), R.uniform(.6, 2); tube([(x, y, z), (x, y, z + 3.2)], .02, 'metal_dark', 5); [tube([(x - .5, y, z + 2.2 + k * .3), (x + .5, y, z + 2.2 + k * .3)], .01, 'metal_dark', 4) for k in range(4)]

def pipes(u, zs, x0, x1, r, mat_, out=.12, br=1.6):
    for z in zs: tube([(x0, -out, z), (x1, -out, z)], r, mat_, 12)
    for x in np.arange(x0 + .4, x1, br): bb(x - .02, x + .02, -out - r - .015, 0, min(zs) - r - .02, max(zs) + r + .02, 'metal_rust', .004)
def downpipe(x, z0, z1, r=.05, mat_='metal_painted@7E8B84~wear=.7', out=.1):
    tube([(x, -out - .22, z0 + .08), (x, -out, z0 + .28), (x, -out, z1)], r, mat_, 10, .1)
    for z in np.arange(z0 + .8, z1, 1.5): lathe([(r + .001, -.025), (r + .014, -.02), (r + .014, .02), (r + .001, .025)], (x, -out, z), 'metal_rust', 10); bb(x - .015, x + .015, -out, 0, z - .015, z + .015, 'metal_rust', 0)

def streetlamp(x, y, z=0, yaw=0, h=4.6, p=170):
    """concrete mast with a swept arm and an opal globe; arm points to local -y"""
    with at(x, y, z, yaw=yaw):
        cyl(.16, .5, (0, 0, 0), 'concrete_worn', 12, r2=.13); cyl(.085, h, (0, 0, .4), 'metal_painted@3C4646~wear=.5', 12, r2=.05); tube([(0, 0, h + .3), (0, -.25, h + .62), (0, -.95, h + .55), (0, -1.05, h + .3)], .03, 'metal_painted@3C4646~wear=.5', 8, .3); lathe([(.05, .2), (.09, .14), (.24, .02), (.25, -.02), (.2, -.03)], (0, -1.05, h + .12), 'metal_painted@3C4646~wear=.5', 20); ball(.19, (0, -1.05, h - .02), 'emissive@FFBE7A~e=16', 18, .8)
        point((0, -1.05, h - .42), p, WARM, .16); lampmark((0, -1.05, h - .3), 14, 'FFB56E', 14); col(-.17, .17, -.17, .17, 0, 3)
def candelabra(x, y, z=0, p=60):
    with at(x, y, z):
        lathe([(.42, 0), (.42, .18), (.3, .22), (.3, .7), (.2, .8), (.11, 1.0), (.075, 3.6), (.12, 3.66), (.05, 3.9), (.001, 4.0)], (0, 0, 0), 'metal_painted@2C3533~wear=.5', 16)
        for i in range(4):
            a = i * math.pi / 2; c, s = math.cos(a), math.sin(a); tube([(0, 0, 3.0), (c * .3, s * .3, 3.05), (c * .72, s * .72, 3.35), (c * .72, s * .72, 3.62)], .022, 'metal_painted@2C3533~wear=.5', 8, .2); cyl(.06, .08, (c * .72, s * .72, 3.58), 'brass', 10); ball(.17, (c * .72, s * .72, 3.8), 'emissive@FFCB90~e=11', 16)
        ball(.2, (0, 0, 4.18), 'emissive@FFCB90~e=11', 16); point((0, 0, 3.3), p * 3.2, TUNG, .5); lampmark((0, 0, 3.75), 16, 'FFC488', 16); col(-.4, .4, -.4, .4, 0, 3)

def bench(x, y, z=0, yaw=0):
    with at(x, y, z, yaw=yaw):
        for u in (-.75, .75): bb(u - .06, u + .06, -.25, .25, 0, .4, 'concrete_worn', .02); box((.06, .05, .5), (u, .24, .62), 'metal_dark', .008, pitch=-12)
        for k in range(4): box((1.9, .095, .035), (0, -.2 + k * .125, .42), 'wood_oak@A87C58', .008)
        for k in range(3): box((1.9, .03, .095), (0, .2 + k * .03, .56 + k * .125), 'wood_oak@A87C58', .008, pitch=-12)
        col(-.95, .95, -.27, .3, 0, .85)
def urn(x, y, z=0): lathe([(.16, 0), (.2, .06), (.15, .12), (.24, .55), (.26, .6), (.22, .6), (.18, .3), (.001, .28)], (x, y, z), 'concrete_worn', 16); col(x - .2, x + .2, y - .2, y + .2, z, z + .6)
def birch(x, y, z=0, h=4.2, seed=1, box_=1.5):
    r = random.Random(seed)
    with at(x, y, z):
        if box_:
            s = box_ / 2
            for a in range(4):
                with at(yaw=a * 90): bb(-s, s, -s, -s + .12, 0, .52, 'concrete_board', .025)
            quad((-s + .1, -s + .1, .44), (s - .1, -s + .1, .44), (s - .1, s - .1, .44), (-s + .1, s - .1, .44), 'soil', sub=1); col(-s, s, -s, s, 0, .52)
        def branch(p, d, l, rad, lev):
            pts = [p]; q = np.array(p, float); d = np.array(d, float)
            for i in range(4): d = d + np.array([r.uniform(-.18, .18), r.uniform(-.18, .18), .06 if lev < 2 else -.1]); d /= np.linalg.norm(d); q = q + d * l / 4; pts.append(tuple(q))
            tube(pts, rad, 'plaster@D6D0C2~rough=.7' if lev < 1 else 'wood_oak@4A3A30', 8 if lev < 1 else 4, .05, lms=.5)
            if lev < 1:
                for k in range(16): t = r.uniform(.05, .98); i = min(int(t * 4), 3); c = np.array(pts[i]) * (1 - (t * 4 - i)) + np.array(pts[i + 1]) * (t * 4 - i); a = r.random() * 6.28; box((.05, .012, .02), tuple(c + np.array([math.cos(a), math.sin(a), 0]) * rad * .98), 'plastic_black', 0, yaw=math.degrees(a) + 90, lms=.3)
            if lev < 3:
                for k in range((9, 5, 4)[lev]): t = r.uniform(.4 if lev < 1 else .2, 1); i = min(int(t * 4), 3); c = np.array(pts[i]) * (1 - (t * 4 - i)) + np.array(pts[i + 1]) * (t * 4 - i); a = r.random() * 6.28; e = r.uniform(.3, .9); branch(tuple(c), (math.cos(a), math.sin(a), e), l * r.uniform(.28, .45), rad * .4, lev + 1)
            if lev >= 2:
                for p_ in pts[1:]:
                    for _ in range(3):
                        c = np.array(p_) + [r.uniform(-.07, .07) for _ in range(3)]; a, e = r.random() * 6.28, r.uniform(-1, 1); u = np.array([math.cos(a), math.sin(a), e * .5]) * .032; v = np.array([-math.sin(a) * .5, math.cos(a) * .5, -1]) * .03; m = r.choice(['plastic@6F7F2E~rough=.6', 'plastic@8E8A2F~rough=.6', 'plastic@566B2A~rough=.6'])
                        quad(c - u, c - v, c + u, c + v, m, .01); quad(c + v, c + u, c - v, c - u, m, .01)
        with one(4.5, 5.5): branch((0, 0, .4 if box_ else 0), (0, 0, 1), h, .055, 0)
def kiosk(x, y, yaw=0, name='ПЕЧАТЬ'):
    with at(x, y, 0, yaw=yaw):
        bb(-1.1, 1.1, -.8, .8, 0, .85, 'metal_painted@2F6E74~wear=.5', .03); bb(-1.25, 1.25, -1.05, .95, 2.45, 2.62, 'metal_painted@D6D0BE~wear=.5', .05); bb(-1.1, 1.1, .74, .8, .85, 2.45, 'metal_painted@2F6E74~wear=.5', .01)
        for u in (-1.07, -.36, .36, 1.07): bb(u - .035, u + .035, -.8, -.73, .85, 2.45, 'metal_painted@D6D0BE~wear=.4', .008)
        for u in (-1.07, 1.07): bb(u - .03, u + .03, .0, .07, .85, 2.45, 'metal_painted@D6D0BE~wear=.4', .008)
        quad((-1.05, -.765, .85), (1.05, -.765, .85), (1.05, -.765, 2.45), (-1.05, -.765, 2.45), 'glass'); quad((-1.08, .74, .85), (-1.08, -.76, .85), (-1.08, -.76, 2.45), (-1.08, .74, 2.45), 'glass'); quad((1.08, -.76, .85), (1.08, .74, .85), (1.08, .74, 2.45), (1.08, -.76, 2.45), 'glass')
        quad((-1.05, .73, .85), (1.05, .73, .85), (1.05, .73, 2.45), (-1.05, .73, 2.45), 'wood_panel'); quad((-1.05, -.76, .86), (1.05, -.76, .86), (1.05, .73, .86), (-1.05, .73, .86), 'wood_oak'); box((1.6, .14, .05), (0, 0, 2.4), 'emissive@FFE0B0~e=9', 0); point((0, -.1, 2.1), 14, TUNG, .1)
        for i in range(7):
            for j in range(3): sign(f'mag{(i * 3 + j) % 9}', .23, .31, (-.84 + i * .28, .70, 1.12 + j * .42), 0); 
        for i in range(6): sign(f'mag{(i * 5 + 2) % 9}', .26, .36, (-.8 + i * .32, -.55, .9), 0, 62)
        with at(0, -1.02, 2.66): bb(-.95, .95, 0, .05, 0, .36, 'metal_painted@22343A', .01); text(name, .3, 'emissive@FFD49A~e=4', .03) if False else None
        with at(0, -1.03, 2.72): text(name, .28, 'emissive@FFD49A~e=4', .03)
        col(-1.1, 1.1, -.8, .8, 0, 2.6)
def soda(x, y, yaw=0):
    with at(x, y, 0, yaw=yaw):
        bb(-.4, .4, -.35, .35, .08, 1.85, 'metal_painted@B8382A~wear=.4', .05); bb(-.33, .33, -.37, -.34, 1.3, 1.75, 'emissive@F4E8CC~e=1.2', .01); sign('soda', .64, .43, (0, -.376, 1.525), glow=1.0); bb(-.2, .2, -.36, -.2, .75, 1.12, 'metal_dark', .01); bb(-.17, .17, -.4, -.2, .72, .76, 'chrome', .008); cyl(.03, .1, (0, -.3, .76), 'glass', 10); bb(.22, .34, -.365, -.34, .85, 1.15, 'chrome', .008); [bb(a - .05, a + .05, -.3, .3, 0, .08, 'metal_dark', .01) for a in (-.3, .3)]; col(-.4, .4, -.35, .35, 0, 1.85)
def noticeboard(x, y, yaw=0, k='news'):
    with at(x, y, 0, yaw=yaw):
        for u in (-1.0, 1.0): bb(u - .04, u + .04, -.04, .04, 0, 2.15, 'metal_painted@4A5A4E~wear=.5', .01)
        bb(-1.0, 1.0, -.03, .03, .85, 2.05, 'wood_panel', .01); bb(-1.08, 1.08, -.12, .08, 2.12, 2.18, 'metal_painted@4A5A4E~wear=.5', .01); sign(k + '0', .56, .8, (-.62, -.034, 1.45)); sign(k + '1', .56, .8, (0, -.034, 1.45)); sign(k + '2', .56, .8, (.62, -.034, 1.45)); quad((-.95, -.05, .95), (.95, -.05, .95), (.95, -.05, 1.98), (-.95, -.05, 1.98), 'glass_dirty'); box((1.6, .04, .03), (0, -.07, 2.09), 'emissive@FFE2B8~e=10', 0); col(-1.05, 1.05, -.06, .06, 0, 2.2)
def manhole(x, y, z):
    cyl(.38, .012, (x, y, z), 'metal_dark', 28); [box((.05, .05, .008), (x + i * .1, y + j * .1, z + .014), 'metal_dark', 0, lms=.4) for i in range(-3, 4) for j in range(-3, 4) if i * i + j * j < 11 and (i + j) % 2]
def crate(x, y, z, s=.6, yaw=0):
    with at(x, y, z, yaw=yaw): box((s * 1.4, s, s), (0, 0, s / 2), 'wood_oak@B08E68', .01); [bb(-s * .7 - .015, s * .7 + .015, -s / 2 - .015, s / 2 + .015, h, h + .07, 'wood_oak@8A6A48', .006) for h in (.03, s - .1)]; col(-s * .7, s * .7, -s / 2, s / 2, 0, s)
def barrel(x, y, z, c='2F5B6E'): lathe([(.001, 0), (.29, 0), (.29, .28), (.305, .3), (.29, .32), (.29, .58), (.305, .6), (.29, .62), (.29, .88), (.27, .88), (.26, .86), (.001, .86)], (x, y, z), f'metal_painted@{c}~wear=.6', 24); col(x - .27, x + .27, y - .27, y + .27, z, z + .88)
