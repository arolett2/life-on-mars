"""Novy Rassvet. python city.py [size] [samples]   -> assets/sets/city.glb, city_*_lm.webp, city.json"""
from city_parts import *
from mathutils import noise
SIZE = int(sys.argv[1]) if len(sys.argv) > 1 else 512; SPP = int(sys.argv[2]) if len(sys.argv) > 2 else 12
T0 = time.time(); reset()

# ------------------------------------------------------------------ pieces that belong to this file
import city_lib as CL, city_parts as CP
def alias(m):
    """near-identical finishes share one material, so they share one draw call"""
    if m.startswith(('emissive', 'glass', 'paper~')): return m
    h, _, o = m.partition('~'); slot, _, tint = h.partition('@')
    if slot in ('brass', 'plaster', 'metal_brushed'): o = ''
    elif slot == 'chrome': return 'metal_brushed@D8DCDC'
    elif slot == 'leather' or (slot == 'plastic' and (o or tint)): return f"plastic@{tint or 'C0C0C0'}~rough=.5"
    elif slot in ('skin_suit', 'fabric', 'quilt'): return f"fabric@{tint or 'C0C0C0'}"
    elif slot == 'paper': return f'fabric@{tint}'
    elif slot == 'rubber': return 'plastic_black'
    elif slot == 'gold_foil': return 'brass'
    elif slot == 'soil': return 'basalt@5A4636'
    elif slot == 'concrete_floor' and 'dust' not in o: o = 'wet=.6'
    return h + (f'~{o}' if o else '')
_emit0 = CL.emit; FRONT = [False]
def emit(mat_, V, N, F, *a, **k):
    if FRONT[0]: N = np.asarray(N, float); F = np.asarray(F, int).reshape(-1, 3); F = F[N[F[:, 0], 1] < .5 * np.linalg.norm(N[F[:, 0]], axis=1)]   # letters: no backs, they lie in the dark and stain the light on the fronts
    _emit0(alias(mat_), V, N, F, *a, **k)
CL.emit = emit; _text0 = CL.text
def text(*a, **k):
    FRONT[0] = not k.get('outline')
    try: return _text0(*a, **k)
    finally: FRONT[0] = False
CP.text = text
from city_shops import shopfront
import city_shops; city_shops.text = text

def birch(x, y, z=0, h=4.8, seed=1, box_=1.5):
    """white stem, ascending limbs, thin hanging twigs with many small leaves"""
    r = random.Random(seed)
    with at(x, y, z):
        if box_:
            s = box_ / 2
            for a in range(4):
                with at(yaw=a * 90): bb(-s, s, -s, -s + .12, 0, .46, 'concrete_board', .025); bb(-s - .03, s + .03, -s - .03, -s + .15, .46, .52, 'concrete_worn', .015)
            quad((-s + .1, -s + .1, .42), (s - .1, -s + .1, .42), (s - .1, s - .1, .42), (-s + .1, s - .1, .42), 'soil'); col(-s, s, -s, s, 0, .52)
            for _ in range(9): c = np.array([r.uniform(-s + .25, s - .25), r.uniform(-s + .25, s - .25), .42]); tuft(c, r, r.uniform(.12, .26))
        z0 = .4 if box_ else 0
        with one(4.5, 6.5):
            lean = np.array([r.uniform(-.2, .2), r.uniform(-.2, .2)]); stem = lambda t: np.array([lean[0] * t * t + .05 * math.sin(t * 7 + seed), lean[1] * t * t + .05 * math.cos(t * 6 + seed), z0 + h * t]) - [.05 * math.sin(seed), .05 * math.cos(seed), 0]
            P = [stem(t) for t in np.linspace(0, 1, 9)]
            for i in range(8): tube([tuple(P[i]), tuple(P[i + 1])], .062 * (1 - i / 8) + .012, 'plaster@D6D0C2', 9, 0, lms=.5)
            for k in range(26):
                t = r.uniform(.04, .9); a = r.random() * 6.28; rr = .062 * (1 - t) + .013; box((.03 + .05 * r.random(), .008, .014 + .02 * r.random()), tuple(stem(t) + np.array([math.cos(a), math.sin(a), 0]) * rr), 'plastic_black', 0, yaw=math.degrees(a) + 90, lms=.3)
            for k in range(24):
                t = .34 + .62 * (k + r.random() * .6) / 24; a = k * 2.4 + r.uniform(-.3, .3); L_ = (1.45 * math.sin(math.pi * min(1, (1.06 - t) * 1.25)) + .25) * r.uniform(.8, 1.15); d = np.array([math.cos(a), math.sin(a), 0]); o = stem(t)
                q = lambda u: o + d * L_ * u + np.array([0, 0, L_ * (.95 * u - .62 * u * u)])
                tube([tuple(q(u)) for u in (0, .35, .7, 1)], .014 * (1.2 - t), 'wood_oak@5A4A40', 3, 0, lms=.3)
                for j in range(5):
                    u = .3 + .7 * (j + r.random()) / 5; p = q(min(u, 1)); b = a + r.uniform(-1.3, 1.3); l = r.uniform(.3, .62); e = p + np.array([math.cos(b) * l * .55, math.sin(b) * l * .55, -l * .55]); m_ = (p + e) / 2 + [0, 0, l * .16]
                    tube([tuple(p), tuple(m_), tuple(e)], .0035, 'wood_oak@4A3A30', 3, 0, lms=.2)
                    for i in range(16):
                        v = r.random(); c = (p * (1 - v) ** 2 + 2 * m_ * v * (1 - v) + e * v * v) + [r.uniform(-.07, .07), r.uniform(-.07, .07), r.uniform(-.10, .03)]; leaf(c, r, .044)
def leaf(c, r, s):
    a, e = r.random() * 6.28, r.uniform(-.8, .8); u = np.array([math.cos(a), math.sin(a), e * .5]) * s; v = np.array([-math.sin(a) * .45, math.cos(a) * .45, -1]) * s * 1.15; m = r.choice(['plastic@7C8A30', 'plastic@A08A2C', 'plastic@5E7430', 'plastic@8F9438'])
    quad(c - u, c - v, c + u, c + v, m, .01); quad(c + v, c + u, c - v, c - u, m, .01)
def tuft(c, r, h):
    for i in range(9): a = r.random() * 6.28; d = np.array([math.cos(a), math.sin(a), 0]); w = np.array([-math.sin(a), math.cos(a), 0]) * .012; e = c + d * h * .5 + [0, 0, h * r.uniform(.6, 1)]; m = r.choice(['plastic@56682C', 'plastic@6E7A34']); quad(c - w, c + w, e + w * .3, e - w * .3, m, .02); quad(c + w, c - w, e - w * .3, e + w * .3, m, .02)

def blade_sign(x, y, z0, word, size, lit, glow, wall_x, power=20, w=.86):
    """vertical sign that hangs off a wall and is read by people walking the street"""
    st = size * 1.12; H = st * len(word) + .22
    with at(x, y, z0):
        bb(-w / 2, w / 2, -.09, .09, 0, H, 'metal_painted@22343A~wear=.5', .02); [bb(-w / 2 - .03, w / 2 + .03, -.11, .11, a, a + .05, 'metal_painted@8C9692~wear=.6', .01) for a in (-.03, H - .02)]
        for yw in (0, 180):
            with at(yaw=yw):
                for i, c in enumerate(word):
                    with at(0, -.115, H - .13 - st * (i + 1) + st * .16): text(c, size, f'emissive@{lit}', .05)
        for z in (.3, H - .3): tube([(0, 0, z), (wall_x - x, 0, z)], .025, 'metal_dark', 6, 0, lms=.3)
        for s in (-1, 1): point((0, s * .7, H / 2), power, glow, .3)
def festoon(a, b, sag, n):
    a, b = np.array(a, float), np.array(b, float); f = lambda t: a * (1 - t) + b * t - [0, 0, sag * 4 * t * (1 - t)]
    tube([tuple(f(t)) for t in np.linspace(0, 1, 13)], .009, 'plastic_black', 4, 0, lms=.3)
    for i in range(n): p = f((i + .5) / n); ball(.042, (p[0], p[1], p[2] - .085), 'emissive@FFC27A~e=20', 8)
    m = f(.5); point((m[0], m[1], m[2] - .25), 26, (1, .7, .4), .4)
def ecart(x, y, yaw=0):
    """flatbed electric cart with the morning's milk"""
    with at(x, y, zroad(y) if 'zroad' in globals() else 0, yaw=yaw):
        c = 'metal_painted@4E7C86~wear=.7'
        bb(-.55, .55, -1.35, 1.25, .42, .52, 'metal_plate', .02); bb(-.57, .57, -1.37, 1.27, .34, .43, c, .02); bb(-.55, .55, -1.62, -1.3, .30, .95, c, .05); bb(-.5, .5, -1.64, -1.6, .5, .85, 'metal_painted@D8D0B8~wear=.6', .01)
        for u in (-.36, .36): cyl(.085, .03, (u, -1.63, .68), 'emissive@FFE2B4~e=5', 14, pitch=90); cyl(.10, .02, (u, -1.615, .68), 'metal_brushed', 14, pitch=90)
        bb(-.5, .5, -1.28, -1.22, .95, 1.5, c, .015); bb(-.42, .42, -1.295, -1.205, 1.08, 1.42, 'metal_dark', .01); tube([(.1, -1.25, 1.1), (.1, -1.02, 1.22)], .02, 'metal_dark', 8, 0); lathe([(.15, -.012), (.165, 0), (.15, .012)], (.1, -1.0, 1.23), 'plastic_black', 18, pitch=60)
        bb(-.28, .28, -.98, -.62, .52, .82, 'plastic@5A3A2A', .04); bb(-.28, .28, -.66, -.58, .8, 1.2, 'plastic@5A3A2A', .03)
        for u in (-.5, .5):
            for v in (-1.0, .85): lathe([(.001, -.07), (.13, -.075), (.2, -.07), (.215, -.04), (.215, .04), (.2, .07), (.13, .075), (.001, .07)], (u, v, .215), 'plastic_black', 20, roll=90); lathe([(.001, 0), (.1, 0), (.11, .02)], (u + math.copysign(.075, u), v, .215), 'metal_painted@D8D0B8~wear=.6', 14, roll=90 * (1 if u > 0 else -1))
        for i, (u, v) in enumerate(((-.3, -.2), (.05, -.22), (.38, -.18), (-.32, .16), (.03, .14), (.36, .17))): lathe([(.001, 0), (.13, 0), (.14, .03), (.14, .38), (.085, .5), (.085, .56), (.11, .57), (.11, .61), (.001, .62)], (u, v, .52), 'aluminium', 18); tube([(u - .13, v, .95), (u - .19, v, .97), (u - .19, v, 1.07), (u - .10, v, 1.06)], .009, 'aluminium', 5, .02)
        box((.62, .42, .3), (-.2, .82, .67), 'wood_oak@B08E68', .01, yaw=4); box((.5, .4, .26), (-.18, .82, .95), 'wood_oak@A87C58', .01, yaw=-7); box((.36, .5, .42), (.34, .85, .73), 'fabric@B8A47C', .06, yaw=8)
        for u in (-.53, .53): tube([(u, -.4, .52), (u, -.4, .8), (u, 1.2, .8), (u, 1.2, .52)], .014, 'metal_dark', 6, .06)
        col(-.6, .6, -1.65, 1.3, 0, 1.1)
nz = lambda x, y, z, o=4: noise.fractal((x, y, z), 1, 2, o)
def lerp(a, b, t): return a + (b - a) * t
def smooth(t): t = min(max(t, 0), 1); return t * t * (3 - 2 * t)

# ------------------------------------------------------------------ tube
def tubeW(y): return lerp(30, 45, smooth((y - 5) / 45)) - 8 * smooth((y - 120) / 80) + 2 * math.sin(y * .07)
def tubeH(y): return lerp(27, 38, smooth(y / 55)) - 7 * smooth((y - 130) / 80) + 1.2 * math.sin(y * .11 + 1)
SKY = (9.5, 81.5); PATCH = (-5.0, 57.0); SUND = ((SKY[0] - PATCH[0]) / 33.5, (SKY[1] - PATCH[1]) / 33.5)   # skylight centre, where its light lands on the square, sun direction per metre of height
FLOODS = []
def tubep(y, a, inset=0, rough=1.0):
    """a: 0 right foot .. pi left foot"""
    W, H = tubeW(y) - inset, tubeH(y) - inset; c, s = math.cos(a), math.sin(a); x = W * math.copysign(abs(c) ** .82, c); z = H * abs(s) ** .78 - .3
    if rough:
        ax = x * .09; n = nz(ax, y * .09, z * .09, 5) * 2.3 + nz(x * .35, y * .35, z * .35, 4) * .75 + (1 - min(1, abs(nz(x * .17 + 9, y * .075, z * .17, 3)) * 2.2)) ** 3 * 1.1 + max(0, nz(x * .6 + 3, y * .22, z * .6, 3)) * .8
        led = z + nz(y * .03, 0, x * .02, 2) * 2.5; k = (led / 3.1) % 1; n += (.75 * (k ** 5) - .2) * smooth((22 - z) / 8) * 1.3  # flow ledges on the flanks
        if z > 15: n += max(0, nz(x * .8, y * .55, 3.3, 3)) ** 2 * 2.6   # drips
        x -= c * n * rough; z -= s * n * rough
    return x, y, max(z, -.6)
def far_scale(y): return y
with zone('tube'):
    ys = [-1.0]
    while ys[-1] < 250: ys.append(ys[-1] + (.68 if ys[-1] < 118 else 1.7))
    n = 168; P = np.array([[tubep(y, math.pi * i / n) for i in range(n + 1)] for y in ys])
    # curve the far end so that it never shows a flat end
    for r in P: 
        if r[0][1] > 135: r[:, 0] += ((r[0][1] - 135) / 115) ** 2 * 60
    V = P.reshape(-1, 3); rows = 24
    for j in range(0, len(ys) - 1, rows):
        for i in range(0, n, 24):
            Q = P[j:j + rows + 1, i:i + 25]; hole = np.hypot(Q[..., 0] - SKY[0], Q[..., 1] - SKY[1]) + np.vectorize(lambda x, y: nz(x * .5, y * .5, 1) * .7)(Q[..., 0], Q[..., 1]) < 3.6
            hole &= Q[..., 2] > 20
            if not hole.any(): grid(Q, 'basalt', flip=False, lms=.5); continue
            m, k, _ = Q.shape; du, dv = np.gradient(Q, axis=1), np.gradient(Q, axis=0); N = np.cross(du, dv); ix = np.arange(m * k).reshape(m, k); F = []
            for a in range(m - 1):
                for b in range(k - 1):
                    if not hole[a:a + 2, b:b + 2].any(): F += [(ix[a, b], ix[a, b + 1], ix[a + 1, b + 1]), (ix[a, b], ix[a + 1, b + 1], ix[a + 1, b])]
            S = np.stack(np.meshgrid(np.linspace(0, 1, k), np.linspace(0, 1, m)), 2); emit('basalt', Q.reshape(-1, 3), N.reshape(-1, 3), F, chart(k * 1., m * 1., .5), S.reshape(-1, 2))
    # skylight: broken rock throat, cast collar, a pressure lid of steel and glass. The bars draw their shadow on the square
    zt = tubeH(SKY[1]) - 3; th = np.linspace(0, 2 * math.pi, 65); G = []
    for h in np.linspace(0, 11, 14):
        q = lambda a: (4.35 + h * .10 + nz(math.cos(a) * 1.7, math.sin(a) * 1.7, h * .3) * 1.1 * (1 if h else .2) + (abs(nz(math.cos(a) * 4, math.sin(a) * 4, h * .8, 3)) * .8 if h else 0)); G.append([(SKY[0] + q(a) * math.cos(a) + h * SUND[0], SKY[1] + q(a) * math.sin(a) + h * SUND[1], zt + h) for a in th])
    grid(np.array(G), 'basalt', wrap=True, flip=True, lms=1.2)
    with at(SKY[0], SKY[1], zt - .1):
        C = [[((r + nz(math.cos(a) * 3, math.sin(a) * 3, 2) * .12) * math.cos(a), (r + nz(math.cos(a) * 3, math.sin(a) * 3, 2) * .12) * math.sin(a), z) for a in th] for r, z in ((5.6, .9), (5.35, -.15), (4.25, -.35), (4.1, .1), (4.15, 1.3))]
        for i in range(4): grid(np.array(C[i:i + 2]), 'concrete_worn', wrap=True, flip=True, lms=1.0)
        for r, z, w_ in ((4.02, .30, .10), (2.0, .52, .07)): grid(np.array([[((r + a_) * math.cos(a), (r + a_) * math.sin(a), z + b_) for a in th] for a_, b_ in ((-w_, 0), (0, -w_), (w_, 0), (0, w_), (-w_, 0))]), 'metal_painted@A8802C~wear=.8', wrap=True, lms=.7)
        for k in range(12):
            a = k * math.pi / 6; c, n_ = math.cos(a), math.sin(a); tube([(c * 4.05, n_ * 4.05, .30), (c * 2.0, n_ * 2.0, .52)] + ([(c * .3, n_ * .3, .62)] if k % 2 == 0 else []), .085, 'metal_painted@A8802C~wear=.8', 6, 0, lms=.7)
        cyl(.42, .22, (0, 0, .5), 'metal_dark', 16)
        for k in range(24): a = k * math.pi / 12 + .1; box((.22, .22, .10), (5.0 * math.cos(a), 5.0 * math.sin(a), -.27), 'metal_rust', .02, yaw=math.degrees(a), lms=.5)
        for k in range(4): a = k * math.pi / 2 + .6; ball(.14, (4.75 * math.cos(a), 4.75 * math.sin(a), -.5), 'emissive@FF8A1E~e=10', 10)
        for u in (-.24, .24): tube([(5.05, u, -.5), (5.05, u, .4), (4.6, u, 2.4)], .03, 'metal_rust', 6, 0, lms=.4)
        # hoses, cables and an inspection cradle hang from the collar
        for a, l in ((1.9, 2.6), (2.3, 1.7), (4.4, 3.2), (5.6, 1.4)): c, n_ = 5.1 * math.cos(a), 5.1 * math.sin(a); tube([(c, n_, -.2), (c * .985, n_ * .985, -.2 - l * .6), (c * 1.01, n_ * 1.01, -.2 - l)], .02, 'plastic_black', 5, 0, lms=.3)
    DATA['sky'] = [SKY[0] + 11 * SUND[0], SKY[1] + 11 * SUND[1], zt + 11.2]; DATA['hole'] = [SKY[0], SKY[1], zt]; DATA['sund'] = [SUND[0], SUND[1]]; DATA['patch'] = list(PATCH)
    # floodlights in every bay lean on the rock and rake it
    for i, y in enumerate(np.arange(2.5, 128, 13.0)):
        for s_ in (1, -1):
            a = .70 if i % 2 == 0 else .86; a = a if s_ > 0 else math.pi - a; x, _, z = tubep(y, a, 0, 1.0); cx, cz = -x, 12 - z; l = math.hypot(cx, cz); p = (x + cx / l * 1.9, y, z + cz / l * 1.9); FLOODS.append([round(float(v_), 2) for v_ in p]); warm = i % 3 != 1
            with at(x + cx / l * 1.2, y, z + cz / l * 1.2): box((.7, .5, .34), (0, 0, 0), 'metal_painted@3C4646~wear=.5', .03, roll=-s_ * 40, lms=.4); tube([(0, 0, 0), (-cx / l * 1.6, 0, -cz / l * 1.6)], .05, 'metal_dark', 6, 0, lms=.3)
            with at(x + cx / l * 1.2 + s_ * .13, y, z + cz / l * 1.2 + .2): box((.56, .38, .03), (0, 0, 0), 'emissive@' + ('FFC27E~e=18' if warm else 'CDEBFF~e=14'), 0, roll=-s_ * 40)
            LIGHTS.append(('POINT', p, 620 if warm else 420, (1, .66, .38) if warm else (.6, .82, 1), .12, None))
    DATA['floods'] = FLOODS
    # floor rubble and ground outside the paved area
    def ground(x, y): return -.22 + .5 * max(0, nz(x * .12, y * .12, 0)) + 3.2 * smooth((abs(x) - tubeW(y) + 9) / 9) + .25 * nz(x * .7, y * .7, 2)
    for x0, x1, y0, y1 in ((-46, -21.5, -1, 125), (21.5, 46, -1, 125), (-46, 110, 120, 252)):
        nx, ny = int((x1 - x0) / 1.3) + 1, int((y1 - y0) / 1.3) + 1; Q = np.array([[(x, y, ground(x if y1 < 200 else min(abs(x), 20), y)) for x in np.linspace(x0, x1, nx)] for y in np.linspace(y0, y1, ny)])
        for j in range(0, ny - 1, 24):
            for i in range(0, nx - 1, 24): grid(Q[j:j + 25, i:i + 25], 'basalt', lms=.35)
    R.seed(3)
    for i in range(130):
        s = R.choice([-1, 1]); y = R.uniform(2, 130); W = tubeW(y); x = s * (W - R.uniform(1.5, 8)); r = R.uniform(.3, 1.9) * R.random() + .25; q = [[(1 + .55 * nz(math.cos(a) * math.cos(b) * 1.3 + i * 5, math.sin(a) * math.cos(b) * 1.3, math.sin(b) * 1.3, 3)) * np.array([math.cos(a) * math.cos(b), math.sin(a) * math.cos(b), .75 * math.sin(b)]) * r for a in np.linspace(0, 2 * math.pi, 13)] for b in np.linspace(-1.5, 1.5, 8)]
        grid(np.array(q) + [x, y, ground(x, y) + r * .3], 'basalt', wrap=True, lms=.5)
    # sprayed-concrete ribs, bolts, tension cables, catwalks, ducts, hanging lamps
    for y in np.arange(9, 128, 13.0):
        A = np.linspace(.09, math.pi - .09, 60); G = []
        for dy, ins in ((-.85, .1), (-.6, 1.9), (.6, 1.9), (.85, .1)):
            row = []
            for a in A:
                x, _, z = tubep(y, a, 0, .0); c, s = math.cos(a), math.sin(a); k = ins + .3 + nz(a * 9, y, dy, 3) * .22; row.append((x - c * k, y + dy + nz(a * 7, y, 5 + dy) * .12, z - s * k))
            G.append(row)
        for a_, b_ in ((0, 1), (1, 2), (2, 3)): grid(np.array([G[a_], G[b_]]), 'concrete_worn', lms=.6)
        for a in np.linspace(.16, math.pi - .16, 34):
            x, _, z = tubep(y, a, 2.2, 0); box((.26, .26, .05), (x, y, z), 'metal_rust', 0, roll=0, lms=.3)
        a, b = tubep(y, .62, 1.3, 0), tubep(y, math.pi - .62, 1.3, 0)
        tube([a, (0, y, a[2] + .4), b], .07, 'metal_dark', 5, 0, lms=.3)
        for t in (.25, .5, .75): p = np.array(a) * (1 - t) + np.array(b) * t; tube([tuple(p + [0, 0, .2]), tubep(y, math.pi * (.2 + .6 * t), 1, 0)], .02, 'metal_dark', 4, 0, lms=.2)
    for s in (-1, 1):   # catwalks along the flanks
        for y0 in np.arange(4, 126, 6.0):
            f = lambda y: (s * (tubep(y, .62, 2.6, 0)[0]), y, 15.6)
            a, b = np.array(f(y0)), np.array(f(y0 + 6)); 
            quad(a + [-.6, 0, 0], a + [.6, 0, 0], b + [.6, 0, 0], b + [-.6, 0, 0], 'metal_plate', .6); quad(b + [-.6, 0, -.06], b + [.6, 0, -.06], a + [.6, 0, -.06], a + [-.6, 0, -.06], 'metal_dark', .4)
            for h in (.55, 1.05): tube([tuple(a + [-s * .58, 0, h]), tuple(b + [-s * .58, 0, h])], .022, 'metal_painted@C08A2C~wear=.6', 5, 0, lms=.3)
            for t in (0, .33, .66): p = a * (1 - t) + b * t; tube([tuple(p + [-s * .58, 0, -.1]), tuple(p + [-s * .58, 0, 1.05])], .02, 'metal_painted@C08A2C~wear=.6', 4, 0, lms=.3)
            tube([tuple(a), tuple(a + [s * 2.0, 0, 1.8])], .04, 'metal_dark', 5, 0, lms=.3)
            if int(y0 / 6) % 2 == 0: ball(.15, tuple(a + [0, 0, -.35]), 'emissive@CDEBFF~e=14', 8); point(tuple(a + [-s * .4, 0, -.8]), 120, (.55, .82, 1), .3)
        x = lambda y: s * (tubep(y, .74, 3.0, 0)[0])
        tube([(x(y), y, tubep(y, .74, 3.0, 0)[2]) for y in np.arange(2, 130, 8)], .75, 'aluminium', 14, .5, lms=.5); tube([(x(y) - s * 1.6, y, tubep(y, .74, 3.0, 0)[2] - .1) for y in np.arange(2, 130, 8)], .28, 'metal_painted@7A3B2A~wear=.7', 10, .5, lms=.5)
        for y in np.arange(3, 130, 4): lathe([(.76, -.06), (.82, -.05), (.82, .05), (.76, .06)], (x(y), y, tubep(y, .74, 3.0, 0)[2]), 'metal_dark', 14, lms=.3, pitch=90)
    for y in np.arange(4, 200, 13.0):   # line of sun lamps
        h = tubeH(y) - 6.5; ox = ((max(y, 135) - 135) / 115) ** 2 * 60
        with at(ox + (0 if abs(y - 82) > 9 else -7), y, h):
            box((5.2, 1.3, .3), (0, 0, .2), 'metal_painted@5A625F~wear=.5', .03, lms=.4)
            for i in range(4): box((1.05, .95, .04), (-1.8 + i * 1.2, 0, .03), 'emissive@DDEBF2~e=5', 0); bb(-1.8 + i * 1.2 - .57, -1.8 + i * 1.2 - .53, -.5, .5, -.18, .05, 'metal_dark', 0, lms=.3)
            for u in (-2.2, 2.2): tube([(u, 0, .3), (u * .8, 0, 6)], .025, 'metal_dark', 4, 0, lms=.2)
            LIGHTS.append(('POINT', wp((0, 0, -.6)), 420, (.66, .84, 1), 1.0, None))

# opaque shell round the tube, only for the bake: the sky may enter by the hole in the roof and nowhere else
with zone('tube'):
    n = 60; ys = np.arange(-15, 262, 1.6); a = np.linspace(-.08, math.pi + .08, n + 1); off = lambda y: ((max(y, 135) - 135) / 115) ** 2 * 60
    Q = np.array([[(off(y) + (tubeW(max(y, -1)) + 5) * math.copysign(abs(math.cos(t)) ** .82, math.cos(t)), y, (tubeH(max(y, -1)) + 4) * math.copysign(abs(math.sin(t)) ** .78, math.sin(t)) - .3) for t in a] for y in ys]); c0 = (SKY[0] + 6.4 * SUND[0], SKY[1] + 6.4 * SUND[1])
    m, k, _ = Q.shape; ix = np.arange(m * k).reshape(m, k); F = []
    for i in range(m - 1):
        for j in range(k - 1):
            c = Q[i:i + 2, j:j + 2].reshape(-1, 3).mean(0)
            if c[2] > 25 and math.hypot(c[0] - c0[0], c[1] - c0[1]) < 5.6: continue
            F += [(ix[i, j], ix[i, j + 1], ix[i + 1, j + 1]), (ix[i, j], ix[i + 1, j + 1], ix[i + 1, j])]
    V_ = Q.reshape(-1, 3); emit('plaster@060606', V_, np.broadcast_to([0., 0, 1], V_.shape), F, 0, np.zeros((len(V_), 2)), cls='BAKE')
    with zone('shade'): emit('plaster', V_, np.broadcast_to([0., 0, 1], V_.shape), F, 0, np.zeros((len(V_), 2)))   # same shell for the game's sun shadow map
    for y in (-15, 261): quad((-60, y, -5), (130, y, -5), (130, y, 60), (-60, y, 60), 'plaster@060606', cls='BAKE')
    quad((-60, -16, -2.5), (130, -16, -2.5), (130, 262, -2.5), (-60, 262, -2.5), 'plaster@060606', cls='BAKE')

# ------------------------------------------------------------------ rail line (freight tram from the airlock to the far districts)
def bez(a, b, c, d, n): return [tuple(sum(k * np.array(p) for k, p in zip(((1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3), (a, b, c, d)))) for t in np.linspace(0, 1, n)]
RX, RP = 1.7, 17.6
zroad = lambda y: 0 if y < .2 or y > 45.5 else -.1 * smooth((y - .2) / 1.2) * smooth((45.5 - y) / 1.5)
path = [(RX, y, 0) for y in np.arange(-11.5, 43, 1.5)] + bez((RX, 43.5, 0), (RX, 53, 0), (RP, 50, 0), (RP, 61, 0), 22) + [(RP, y, 0) for y in np.arange(62.5, 172, 1.8)]
path = np.array(path, float); path[:, 2] = [zroad(y) for y in path[:, 1]]; DATA['path'] = [[round(float(c), 3) for c in p] for p in path]
tn = np.gradient(path, axis=0); tn[:, 2] = 0; tn /= np.linalg.norm(tn, axis=1, keepdims=True); side = np.stack([tn[:, 1], -tn[:, 0], 0 * tn[:, 0]], 1)
def ribbon(o0, o1, z, mat_, lms=1): 
    P = np.stack([path + side * o0, path + side * o1], 1) + [0, 0, z]
    for j in range(0, len(path) - 1, 20): grid(P[j:j + 21], mat_, lms=lms, uv=None, nrm=np.broadcast_to([0., 0, 1], P[j:j + 21].shape))
with zone('street'):
    for s in (-.72, .72): ribbon(s - .035, s + .035, .016, 'metal_brushed~rough=.25', .5); ribbon(s + (.04 if s < 0 else -.075), s + (.075 if s < 0 else -.04), .010, 'plastic_black', .4)
    ribbon(-1.15, 1.15, .006, 'concrete_apron@A8A49C~wet=.6')

# ------------------------------------------------------------------ paving
with zone('street'):
    def strip(x0, x1, ys_, zf, mat_, sub=1):
        for a, b in zip(ys_, ys_[1:]): quad((x0, a, zf(a)), (x1, a, zf(a)), (x1, b, zf(b)), (x0, b, zf(b)), mat_)
    strip(-3.8, 3.8, [.2, .8, 1.4, 12, 23, 34, 43.9, 44.7, 45.5], zroad, 'asphalt@9A9A9E~wet=.9')
    for s in (-1, 1):
        x0, x1 = (-6.02, -4.05) if s < 0 else (4.05, 6.02); strip(x0, x1, [0, 11, 23, 34, 45.5], lambda y: 0, 'concrete_floor~wet=.6')
        for y in np.arange(.2, 45.4, 1.5): box((.26, 1.5, .2), (s * 3.93, y + .75, -.098), 'concrete_worn', .012, skip='z-')
    for y in (9.5, 26, 39): manhole(-1.6 + (y % 3) * .4, y, zroad(y) + .001)
    for s, y in ((-1, 7), (1, 18), (-1, 31), (1, 40)): bb(s * 3.55 - .2, s * 3.55 + .2, y - .3, y + .3, zroad(y) - .02, zroad(y) + .012, 'metal_dark', .004); [bb(s * 3.55 - .16, s * 3.55 + .16, y - .24 + k * .08, y - .2 + k * .08, zroad(y) + .012, zroad(y) + .02, 'metal_rust', 0, lms=.4) for k in range(7)]
    # airlock hall
    ZONE.append('hall')
    HW = 7.0; quad((-HW, -12, 0), (HW, -12, 0), (HW, .2, 0), (-HW, .2, 0), 'concrete_floor@A8AAAA~dust=.05,wet=.5'); hh = 6.6
    with at(0, 0, 0, yaw=180): wall(-30, 30, 0, 30, 1.6, 'concrete_board', [(-4.6, 4.6, 0, 5.6)], back=False, ends=False)   # gate bulkhead seen from the city
    with at(0, -1.6, 0): wall(-HW, HW, 0, hh, .02, 'concrete_board', [(-4.6, 4.6, 0, 5.6)], back=False, ends=False)
    for x, sg in ((-HW, 1), (HW, -1)):
        with at(x, -12 if sg > 0 else -1.6, 0, yaw=90 * sg): wall(0, 10.4, 0, hh, .2, 'concrete_panel', [], back=False, ends=False); ribs(0, 10.4, 2.3, hh, 'concrete_panel', 1.3, .5, .28, .03); bb(0, 10.4, -.05, 0, .0, 1.35, 'metal_painted@4F6A63~wear=.5', .01); pipes(0, (4.9, 5.25), .1, 10.3, .09, 'metal_painted@A8842E~wear=.6', .42); pipes(0, (5.7,), .1, 10.3, .16, 'aluminium', .5)
    quad((-HW, -1.6, hh), (HW, -1.6, hh), (HW, -12, hh), (-HW, -12, hh), 'concrete_board')
    for y in np.arange(-11, -1.8, 2.6): bb(-HW, HW, y - .25, y + .25, hh - .7, hh, 'concrete_board', .03)
    for y in (-9.7, -7.1, -4.5):   # half of the tubes are off: this is a threshold, the light is in the city
        for x in (-3.5, 3.5): on = (x, y) in ((-3.5, -9.7), (3.5, -7.1)); box((2.2, .22, .08), (x, y, hh - .45), 'metal_painted@C9C6BA', .01); box((2.1, .14, .03), (x, y, hh - .505), 'emissive@FFE3BC~e=7' if on else 'plastic@9A978C', 0)
    # outer pressure door
    with at(0, -12, 0, yaw=180):
        wall(-HW, HW, 0, hh, .3, 'concrete_board', [(-2.6, 2.6, 0, 4.6)], back=False, ends=False)
        for a, b_, c, d in ((-3.0, -2.55, 0, 5.0), (2.55, 3.0, 0, 5.0), (-3.0, 3.0, 4.55, 5.0)): bb(a, b_, -.35, .3, c, d, 'metal_painted@B58A2A~wear=.8', .04)
        for i in range(12): box((.3, .012, .09), (-2.77 if i < 6 else 2.77, -.357, .4 + (i % 6) * .75), 'metal_painted@1C1C1C~wear=.7', 0, roll=40)
        bb(-2.55, 2.55, -.02, .25, 0, 4.55, 'metal_painted@6A7672~wear=.7', .03)
        for z in (.35, 1.4, 2.45, 3.5): bb(-2.5, 2.5, -.14, 0, z, z + .22, 'metal_painted@6A7672~wear=.8', .03)
        for x in (-1.25, 0, 1.25): bb(x - .1, x + .1, -.12, 0, .1, 4.45, 'metal_painted@6A7672~wear=.8', .03)
        bb(-2.55, 2.55, -.17, .02, 0, .12, 'plastic_black', .02)
        lathe([(.62, -.1), (.68, -.06), (.68, .06), (.62, .1), (.58, .06), (.58, -.06), (.62, -.1)], (0, -.36, 2.0), 'metal_painted@A8362A~wear=.7', 32, pitch=90); [tube([(0, -.36, 2.0), (.62 * math.cos(a), -.36, 2 + .62 * math.sin(a))], .03, 'metal_painted@A8362A~wear=.7', 8) for a in (0, 1.257, 2.513, 3.77, 5.03)]; cyl(.14, .3, (0, -.08, 2), 'metal_brushed', 16, pitch=90)
        for x in (-2.77, 2.77): cyl(.1, .06, (x, -.3, 5.0), 'metal_dark', 14); ball(.1, (x, -.3, 5.12), 'emissive@FF8A1E~e=10', 14); point((x, -.55, 5.2), 16, (1, .45, .1), .1)
        sign('gate', 2.4, .55, (0, -.03, 5.55)); sign('warn', .6, .8, (3.7, -.02, 1.7)); bb(3.35, 3.95, -.12, 0, 1.25 - .9, 1.25 - .3, 'metal_painted@8C9692~wear=.5', .015)
    DATA['door'] = [0, -11.8, 2]; col(-HW - .4, -HW, -12.4, 0, 0, 7); col(HW, HW + .4, -12.4, 0, 0, 7); col(-HW, HW, -12.6, -11.98, 0, 7); col(-30, -4.6, -1.6, 0, 0, 8); col(4.6, 30, -1.6, 0, 0, 8)
    for s in (-1, 1):  # gate leaves slid open, jamb frame
        bb(s * 4.62 - .16, s * 4.62 + .16, -1.75, .22, 0, 5.75, 'metal_painted@A8802C~wear=.8', .03); [bb(min(s * 4.46, s * 4.40), max(s * 4.46, s * 4.40), -1.72, .19, z, z + .14, 'metal_painted@7E6430~wear=.8', .02) for z in (1.25, 2.75, 4.25)]; bb(min(s * 4.46, s * 4.41), max(s * 4.46, s * 4.41), -1.74, .21, 0, .62, 'metal_painted@1C1C1C~wear=.7', .01)
        for k in range(6): x_ = s * 4.402; y_ = -1.70 + k * .32; q_ = [(x_, y_, .06), (x_, y_ + .16, .06), (x_, y_ + .32, .56), (x_, y_ + .16, .56)]; quad(*(q_ if s < 0 else q_[::-1]), 'metal_painted@C29A2E~wear=.8')
        with at(s * 4.45, -.77, 3.05, yaw=-90 * s): text('1', .95, 'metal_painted@1C1C1C~wear=.7', .012)
        for z in (.95, 1.95, 3.6, 5.0): [box((.03, .05, .05), (s * 4.45, y_, z), 'metal_rust', .008) for y_ in (-1.6, -.75, .1)]
        for y_ in (-1.3, -.3): box((.9, .14, .04), (s * 2.6, y_, 5.53), 'emissive@FFC98A~e=10', 0); point((s * 2.6, y_, 4.9), 9, WARM, .2)
        cyl(.13, .08, (s * 4.95, .35, 5.2), 'metal_dark', 14); ball(.13, (s * 4.95, .35, 5.36), 'emissive@FF8A1E~e=12', 14)
    point((0, -.9, 4.4), 14, WARM, .3); bb(-4.8, 4.8, -1.75, .22, 5.55, 5.95, 'metal_painted@A8802C~wear=.8', .03)
    # booth
    with at(4.6, -4.6, 0, yaw=-90):
        bb(-1.5, 1.5, -.05, 2.2, .0, .95, 'metal_painted@54705F~wear=.5', .02); bb(-1.6, 1.6, -.25, 2.3, 2.45, 2.62, 'metal_painted@54705F~wear=.5', .03); bb(-1.45, 1.45, -.3, .4, .95, 1.0, 'wood_oak@8A6A4A', .01)
        for x in (-1.46, -.5, .5, 1.46): bb(x - .03, x + .03, -.04, .02, .95, 2.45, 'metal_brushed', .006)
        quad((-1.45, 0, 1.25), (-.5, 0, 1.25), (-.5, 0, 2.45), (-1.45, 0, 2.45), 'glass_dirty'); quad((.5, 0, 1.25), (1.45, 0, 1.25), (1.45, 0, 2.45), (.5, 0, 2.45), 'glass_dirty'); bb(-1.5, 1.5, 2.1, 2.2, .95, 2.45, 'metal_painted@C8BE9A', .01); box((1.2, .16, .04), (0, .9, 2.42), 'emissive@FFDCA6~e=9', 0); point((0, .7, 2.1), 12, TUNG, .1)
        box((.42, .2, .32), (-.95, .35, 1.17), 'plastic@B9B09A', .02); quad((-1.13, .245, 1.05), (-.77, .245, 1.05), (-.77, .245, 1.29), (-1.13, .245, 1.29), 'emissive@7FD0A0~e=.8'); box((.2, .15, .1), (.95, .2, 1.05), 'plastic@7A1F18', .03); box((.3, .21, .02), (0, .1, 1.01), 'paper', .002, yaw=12); sign('booth', 1.2, .26, (0, -.27, 2.72)); col(-1.5, 1.5, -.1, 2.2, 0, 2.5)
    # suit racks
    with at(-HW, -9.5, 0, yaw=90):
        bb(-1.2, 6.4, -.7, -.02, 2.35, 2.45, 'metal_painted@8C9692~wear=.5', .01)
        for i in range(6):
            u = -.6 + i * 1.15; bb(u - .5, u - .46, -.65, -.02, 0, 2.35, 'metal_painted@8C9692~wear=.5', .006); c = R.choice(['C8C0AE', 'B4562C', 'C8C0AE', '8E98A0']); ball(.2, (u, -.33, 2.02), 'plastic@E0DCD0', 16, 1.0); lathe([(.19, -.02), (.21, 0), (.19, .02)], (u, -.33, 1.83), 'metal_brushed', 16)
            quad((u - .13, -.515, 1.95), (u + .13, -.515, 1.95), (u + .11, -.49, 2.12), (u - .11, -.49, 2.12), 'gold_foil@C8A050')
            lathe([(.12, .0), (.2, .02), (.25, .3), (.24, .55), (.27, .8), (.2, .92), (.001, .94)], (u, -.33, .9), f'skin_suit@{c}~dust=.3', 18)
            for s in (-1, 1): tube([(u + s * .22, -.33, 1.68), (u + s * .33, -.36, 1.4), (u + s * .31, -.42, 1.05)], .075, f'skin_suit@{c}~dust=.4', 10, .1); tube([(u + s * .11, -.33, .98), (u + s * .13, -.35, .5), (u + s * .13, -.33, .16)], .1, f'skin_suit@{c}~dust=.6', 10, .1); box((.15, .32, .16), (u + s * .13, -.4, .09), 'rubber~dust=.7', .04)
            bb(u - .17, u + .17, -.62, -.52, 1.15, 1.6, 'metal_painted@B8B2A0', .03)
        col(-1.2, 6.4, -.75, 0, 0, 2.4); bb(-1.2, 6.4, -1.35, -1.0, .38, .44, 'wood_oak@A87C58', .01); [bb(x - .03, x + .03, -1.3, -1.05, 0, .38, 'metal_dark', .005) for x in (-1, 1.5, 4, 6.2)]; col(-1.2, 6.4, -1.35, -1, 0, .45)
    crate(5.6, -10.6, 0, .75, 8); crate(5.5, -10.55, .76, .6, -12); crate(4.1, -11.0, 0, .6, 30); barrel(6.3, -9.2, 0); barrel(6.2, -8.5, 0, 'A5722A')
    point((-3.4, -9.2, 5.3), 46, TUNG, .5); point((3.5, -7.0, 5.3), 40, TUNG, .5)
    # painted lanes, worn by thirty years of wheels
    YL = 'metal_painted@C29A2E~wear=.9'
    for x in (RX - 1.45, RX + 1.45):
        for y in np.arange(-11.5, -1.9, 1.2): quad((x - .05, y, .005), (x + .05, y, .005), (x + .05, y + .85, .005), (x - .05, y + .85, .005), YL)
    for i in range(24): u = -4.5 + i * .39; quad((u, -2.05, .005), (u + .19, -2.05, .005), (u + .34, -1.78, .005), (u + .15, -1.78, .005), YL)
    WL = 'metal_painted@C8C4B4~wear=.9'
    for y in (-9.0, -6.2): quad((-1.75, y, .005), (-1.55, y, .005), (-1.55, y + 1.0, .005), (-1.75, y + 1.0, .005), WL); quad((-1.65, y + 1.55, .005), (-2.07, y + .95, .005), (-1.87, y + .95, .005), (-1.65, y + 1.27, .005), WL); quad((-1.65, y + 1.27, .005), (-1.43, y + .95, .005), (-1.23, y + .95, .005), (-1.65, y + 1.55, .005), WL)
    # threshold: steel sill, drain grating, runner rails for the leaves
    bb(-4.6, 4.6, -1.62, -1.5, -.02, .012, 'metal_plate', .004); bb(-4.6, 4.6, -.02, .16, -.02, .012, 'metal_plate', .004); quad((-4.6, -1.42, .003), (4.6, -1.42, .003), (4.6, -1.08, .003), (-4.6, -1.08, .003), 'plastic_black')
    for x in np.arange(-4.55, 4.6, .11):
        if abs(abs(x - RX) - .72) > .08: bb(x - .012, x + .012, -1.42, -1.08, .003, .014, 'metal_rust', 0, skip='z-', lms=.3)
    # bulkhead by the gate, the first thing beside the opening
    with at(0, -1.62, 0):
        bb(-6.75, -4.98, -.05, 0, 1.55, 3.75, 'metal_painted@8A2A20~wear=.6', .02); bb(-6.79, -4.94, -.03, 0, 1.51, 3.79, 'metal_brushed', .01)
        for t_, z_, s_ in (('НОВЫЙ', 3.18, .36), ('РАССВЕТ', 2.74, .30), ('ГЛУБИНА 62 М', 2.32, .165), ('9 400 ЖИТЕЛЕЙ', 2.06, .165), ('ОСНОВАН В 1974', 1.80, .165)):
            with at(-5.865, -.062, z_): text(t_, s_, 'plaster@E4DAC0', .02)
        for i in range(2): lathe([(.001, 0), (.075, 0), (.08, .03), (.08, .42), (.03, .5), (.03, .56), (.001, .56)], (-6.5 + i * .24, -.16, .62), 'metal_painted@A8261C~wear=.4', 14); tube([(-6.5 + i * .24, -.16, 1.17), (-6.44 + i * .24, -.24, 1.13), (-6.42 + i * .24, -.24, .85)], .012, 'plastic_black', 6, .04)
        bb(-6.66, -6.10, -.05, 0, .55, 1.3, 'metal_painted@C8C4B4~wear=.5', .01)
        bb(-5.72, -5.36, -.16, 0, .98, 1.4, 'metal_painted@6E7F74~wear=.6', .03); box((.07, .06, .26), (-5.62, -.19, 1.2), 'plastic_black', .02); tube([(-5.62, -.17, 1.07), (-5.6, -.18, .82), (-5.5, -.17, .74), (-5.42, -.14, .98)], .008, 'plastic_black', 5, .05); [box((.028, .02, .028), (-5.49 + (k % 3) * .042, -.165, 1.29 - (k // 3) * .045), 'metal_painted@D8D0B8', 0) for k in range(9)]
        # east side: air gauges and the hose reel
        bb(4.98, 6.5, -.10, 0, 1.2, 2.5, 'metal_painted@6E7F74~wear=.7', .02)
        for i, (u, z_) in enumerate(((5.25, 2.2), (5.72, 2.2), (6.2, 2.2), (5.25, 1.74), (5.72, 1.74))): lathe([(.16, 0), (.17, .05), (.15, .06), (.145, .03), (.001, .03)], (u, -.10, z_), 'brass', 22, pitch=90); cyl(.143, .004, (u, -.128, z_), 'plaster@E8E2D0', 20, pitch=90); box((.012, .006, .12), (u + .03 * math.cos(i), -.136, z_ + .03), 'metal_painted@A8261C', 0, roll=-50 + i * 31)
        for i, c in enumerate(('FF8A1E~e=10', 'A8FFB0~e=3', 'A8FFB0~e=3')): cyl(.028, .02, (6.02 + i * .14, -.10, 1.74), f'emissive@{c}', 10, pitch=90)
        for u in (5.25, 5.72, 6.2): tube([(u, -.05, 1.2), (u, -.05, .3), (u + .1, -.05, .12)], .03, 'metal_painted@4F6A63~wear=.6', 9, .06)
        with at(5.74, -.05, 2.95): bb(-.75, .75, 0, .05, -.10, .42, 'metal_painted@22343A~wear=.5', .01); text('В ГОРОД', .28, 'emissive@FFC98A~e=5', .03)
        for u in (-4.98, 4.98): bb(u - .05, u + .05, -.09, 0, .1, 5.5, 'metal_dark', .01); [ball(.07, (u, -.13, z_), 'emissive@FF8A1E~e=10', 10) for z_ in (1.2, 3.0, 4.8)]
        point((-5.8, -.9, 4.5), 26, WARM, .15); bb(-6.3, -5.3, -.42, 0, 4.62, 4.7, 'metal_painted@3C4646~wear=.5', .015); box((.8, .1, .03), (-5.8, -.32, 4.605), 'emissive@FFC98A~e=10', 0); point((5.75, -.7, 3.9), 14, TUNG, .1)
    # travelling hoist
    with at(0, -8.4, 0):
        for dz in (0, .42): bb(-HW, HW, -.13, .13, 5.02 + dz, 5.07 + dz, 'metal_painted@C29A2E~wear=.7', .008)
        bb(-HW, HW, -.02, .02, 5.05, 5.45, 'metal_painted@C29A2E~wear=.7', 0); bb(-2.9, -2.1, -.32, .32, 4.62, 5.0, 'metal_painted@8A2A20~wear=.6', .04)
        for u in (-2.56, -2.44): tube([(u, 0, 4.62), (u, 0, 3.1)], .008, 'metal_dark', 5, 0)
        bb(-2.62, -2.38, -.09, .09, 2.8, 3.12, 'metal_painted@C29A2E~wear=.8', .03); tube([(-2.5, 0, 2.8), (-2.5, 0, 2.68), (-2.4, 0, 2.56), (-2.5, 0, 2.46), (-2.61, 0, 2.55)], .026, 'metal_dark', 8, .05); tube([(-2.2, .25, 4.65), (-2.15, .28, 1.45)], .012, 'plastic_black', 5, 0); box((.09, .07, .24), (-2.15, .28, 1.34), 'metal_painted@C29A2E~wear=.6', .015)
    # goods waiting for the tram
    with at(-3.95, -10.75, 0, yaw=4): [bb(-.7, .7, v - .06, v + .06, 0, .1, 'wood_oak@A08058', .005) for v in (-.45, 0, .45)]; [bb(-.7 + k * .235, -.7 + k * .235 + .2, -.52, .52, .1, .125, 'wood_oak@A08058', .004) for k in range(6)]; box((1.2, .95, .7), (0, 0, .48), 'fabric@8E8468', .07); box((1.05, .8, .45), (.03, .02, 1.05), 'fabric@6E7A62', .08, yaw=5); [bb(u - .025, u + .025, -.5, .5, .125, 1.31, 'plastic_black', .004) for u in (-.35, .35)]; col(-.72, .72, -.55, .55, 0, 1.3)
    lathe([(.001, 0), (.42, 0), (.42, .04), (.16, .05), (.16, .3), (.42, .31), (.42, .35), (.001, .35)], (6.2, -7.45, .43), 'wood_oak@A08058', 24, pitch=90, yaw=90); lathe([(.16, .06), (.33, .06), (.33, .29), (.16, .29)], (6.2, -7.45, .43), 'plastic_black', 24, pitch=90, yaw=90); col(5.85, 6.6, -7.9, -7.0, 0, .9)
    ZONE.pop()
    # gate wall, city side: big relief letters, lamps, stairs of pipes
    with at(0, .02, 0, yaw=180):
        for x in np.arange(-28, 29, 2.8):
            if abs(x) > 5.5: bb(x - .35, x + .35, -.55, 0, 0, 27, 'concrete_board', .05, skip='y+ z-')
        with at(0, -.12, 7.4): text('НОВЫЙ РАССВЕТ', 1.35, 'metal_brushed', .22, lms=1); 
        with at(0, -.12, 6.45): text('ШЛЮЗ № 1', .55, 'emissive@FF9A5A~e=5', .06)
        bb(-6.2, 6.2, -1.6, 0, 9.4, 9.8, 'concrete_board', .04); [ (box((1.2, .16, .05), (x, -1.2, 9.36), 'emissive@FFC98A~e=10', 0), point((x, -1.2, 9.1), 80, WARM, .3)) for x in (-4, 0, 4)]

# ------------------------------------------------------------------ street, west side (local x runs north)
FOOD = [('loaf', ['plaster@A8703A', 'plaster@8A5528', 'plaster@C08A4A']), ('can', ['metal_painted@B8402E', 'metal_painted@D8C48A', 'metal_painted@3F6E8A']), ('box', ['paper@C8A46A', 'paper@A85A3A'])]
BOOK = [('book', ['fabric@7A2A22', 'fabric@2F4A5E', 'fabric@B09A5A', 'fabric@3F5A3A', 'fabric@D8CEB0', 'fabric@1E2A3A'])]
GOODS = [('box', ['metal_painted@C8BEA0', 'plastic@A33A2A', 'plastic@3F6A7E', 'paper@C8A46A', 'plastic@D8D2C0']), ('can', ['chrome', 'metal_painted@B8402E', 'brass'])]
def side_w(y): return at(-6, y, 0, yaw=90)
def side_e(y): return at(6, y, 0, yaw=-90)   # local x runs south
with zone('street'):
    with side_w(.2):  # W1 y .2..21.8
        wall(0, 1.8, 0, 3.9, .3, 'concrete_board', back=False); bb(7.86, 8.14, -.08, .3, 0, 3.88, 'concrete_worn', .015); shopfront(1.8, 7.97, 3.9, 'ХЛЕБ', 'C9A86A', FOOD, 'tile_small@8A5A3A'); shopfront(8.0, 14.4, 3.9, 'КНИГИ', '8E9C8A', BOOK, 'marble_red', lcol='FFD9A0'); col(-.2, 1.8, 0, .4, 0, 4)
        # archway
        wall(14.4, 21.8, 0, 3.9, .3, 'concrete_board', [(15.6, 19.0, 0, 3.2)], back=False)
        for u, s in ((15.6, 1), (19.0, -1)): quad(*([(u, 9, 0), (u, .3, 0), (u, .3, 3.2), (u, 9, 3.2)] if s < 0 else [(u, .3, 0), (u, 9, 0), (u, 9, 3.2), (u, .3, 3.2)]), 'tile_small@B8B49E'); 
        quad((19, 9, 0), (15.6, 9, 0), (15.6, 9, 3.2), (19, 9, 3.2), 'concrete_worn') if False else None
        quad((15.6, 9, 0), (19, 9, 0), (19, 9, 3.2), (15.6, 9, 3.2), 'concrete_worn'); quad((15.6, 9, 3.2), (19, 9, 3.2), (19, .3, 3.2), (15.6, .3, 3.2), 'plaster@8E8A7A'); quad((15.6, 0, 0), (19, 0, 0), (19, 9, 0), (15.6, 9, 0), 'concrete_floor~wet=.7')
        bb(16.6, 17.8, 8.9, 9, 0, 2.2, 'metal_painted@5A6E66~wear=.7', .02); box((.3, .1, .16), (17.2, 8.85, 2.5), 'emissive@FFB060~e=14', .01); point((17.2, 8.2, 2.5), 40, WARM, .1); col(15.2, 15.6, 0, 9, 0, 3.4); col(19, 19.4, 0, 9, 0, 3.4); col(15.6, 19, 5.6, 9, 0, 3.4); col(14.4, 15.6, 0, .4, 0, 4); col(19, 21.8, 0, .4, 0, 4)
        barrel(16.1, 6.4, 0, '6A6E52'); crate(18.5, 6.6, 0, .6, 15); crate(18.5, 6.65, .61, .45, 40); pipes(0, (2.6, 2.85), 14.5, 15.5, .05, 'metal_rust'); bike(20.3, -.35, 0, 0)
        # cantilevered flats
        bb(-.1, 21.9, -1.3, .3, 3.9, 4.35, 'concrete_board', .04)
        with at(0, -1.2, 4.35): top = resid(21.8, 0, 4, 3.05, 3.11, .35, 'concrete_panel', 'concrete_worn', 2, 'wbwbxbw', 1); body(21.8, 13, 0, top); roofstuff(21.8, 10, top, 1)
        for x in np.arange(1.2, 21, 3.1): box((.5, .16, .05), (x, -.75, 3.87), 'emissive@FFC080~e=10', 0); point((x, -.75, 3.6), 26, WARM, .1)
    with side_w(22):  # W2 the bar, y 22..34; interior volume behind stays free
        with at(0, 0, 0): wall(0, 12, 0, 4.15, .29, 'tile_small@2E4A4E', [(1.1, 4.1, .9, 2.5), (5.4, 6.6, 0, 2.2)], back=False)
        for a, b_, c, d in ((1.04, 1.12, .9, 2.5), (4.08, 4.16, .9, 2.5), (1.04, 4.16, .84, .92), (1.04, 4.16, 2.48, 2.56), (5.32, 5.4, 0, 2.28), (6.6, 6.68, 0, 2.28), (5.32, 6.68, 2.2, 2.28)): bb(a, b_, -.04, .27, c, d, 'brass', .01) if d < 2.6 and a < 5 else bb(a, b_, -.04, .27, c, d, 'wood_panel', .01)
        col(0, 5.4, 0, .29, 0, 4); col(6.6, 12, 0, .29, 0, 4); col(5.4, 6.6, 0, .29, 2.2, 4)
        with at(6.0, -.16, 2.78): text('ПРИЧАЛ', .72, 'emissive@FF5A3A~e=11', outline=.018); 
        with at(6.0, -.10, 2.70): bb(-2.1, 2.1, .02, .1, -.02, .78, 'metal_dark', .01)
        for x in (2.6, 9.4): cyl(.06, .1, (x, -.12, 3.15), 'brass', 10); ball(.11, (x, -.2, 3.05), 'emissive@FFB468~e=13', 14); point((x, -.34, 2.85), 22, WARM, .1)
        point((6, -.5, 2.95), 9, (1, .42, .24), .3); bb(5.2, 6.8, -1.0, .05, 2.42, 2.5, 'metal_painted@22343A', .015); sign('poster0', .6, .84, (7.7, -.012, 1.55)); sign('poster1', .6, .84, (8.5, -.012, 1.55)); sign('poster2', .6, .84, (10.6, -.012, 1.6)); barrel(11.4, -.45, 0, '5A4A3A'); sign('menu', .5, .7, (7.0, -.012, 1.5))
        bb(-.1, 12.1, -1.05, .3, 4.15, 4.6, 'concrete_board', .04)
        with at(0, -1.0, 4.6): top = office(12, 0, 4, 3.2, seed=2); body(12, 13, 0, top); roofstuff(12, 11, top, 2)
    with side_w(34):  # W3 post office and stair tower, y 34..45
        shopfront(0, 6.8, 3.9, 'ПОЧТА', '9AA6A0', GOODS, 'concrete_panel', lcol='9FD0FF', le=4); wall(6.8, 11, 0, 3.9, .3, 'concrete_board', [(8.3, 9.4, 0, 2.3)], back=False); bb(8.3, 9.4, .16, .24, 0, 2.3, 'wood_panel', .01); bb(7.9, 9.8, -.9, .1, 2.45, 2.6, 'concrete_worn', .02); box((.3, .3, .06), (8.85, -.4, 2.42), 'emissive@FFD9A0~e=10', 0); point((8.85, -.5, 2.2), 16, TUNG, .1); sign('num12', .42, .3, (9.75, -.012, 1.95)); col(6.8, 11, 0, .4, 0, 4)
        with at(0, -.0, 3.9): bb(-.05, 6.85, -.4, .3, 0, .4, 'concrete_board', .03)
        with at(0, -.3, 4.3): top = resid(6.8, 0, 3, 3.1, 3.4, .35, 'plaster@B8925A', 'concrete_worn', 2, 'rb', 4); body(6.8, 13, 0, top); roofstuff(6.8, 11, top, 3)
        with at(6.8, -.5, 3.9): screen(.25, 3.95, .5, 11.5); bb(0, .28, -.05, .5, 0, 12.6, 'concrete_board', .03); bb(3.92, 4.2, -.05, .5, 0, 12.6, 'concrete_board', .03); bb(0, 4.2, -.1, .5, 11.5, 12.6, 'concrete_board', .03); bb(0, 4.2, -.05, .5, 0, .5, 'concrete_board', .03); body(4.2, 12, 0, 12.6, y0=.8)
    # ---- east side, local x = y1 - y
    with side_e(20.6):  # E1 workshop, y 3.4..20.6; door centred y=12 -> x 8.6
        wall(0, 17.2, 0, 6.2, .3, 'concrete_board', [(6.6, 10.6, 0, 3.6), (1.0, 5.4, 3.9, 5.3), (11.8, 16.2, 3.9, 5.3)], back=False)
        for a, b_, c, d in ((6.4, 6.62, 0, 3.8), (10.58, 10.8, 0, 3.8), (6.4, 10.8, 3.58, 3.8)): bb(a, b_, -.08, .28, c, d, 'metal_painted@B58A2A~wear=.8', .02)
        for i in range(10): box((.24, .012, .08), (6.5 if i < 5 else 10.7, -.088, .35 + (i % 5) * .7), 'metal_painted@1C1C1C~wear=.7', 0, roll=40)
        win(1.0, 3.9, 4.4, 1.4, .2, 'office', 1, True, 'metal_painted@4E5A52', False, 5); win(11.8, 3.9, 4.4, 1.4, .2, 'office', .8, True, 'metal_painted@4E5A52', False, 5)
        col(0, 6.6, 0, .3, 0, 6); col(10.6, 17.2, 0, .3, 0, 6); col(6.6, 10.6, 0, .3, 3.6, 6)
        with at(8.6, -.12, 4.35): text('МАСТЕРСКАЯ № 4', .42, 'metal_painted@24403C~wear=.5', .05)
        for x in (4, 8.6, 13.2): tube([(x, 0, 5.75), (x, -.75, 5.8), (x, -.8, 5.55)], .025, 'metal_dark', 8, .1); lathe([(.04, .22), (.08, .16), (.3, 0), (.29, -.01)], (x, -.8, 5.35), 'metal_painted@3F5A52', 20); ball(.09, (x, -.8, 5.36), 'emissive@FFC27A~e=20', 12); point((x, -.8, 5.1), 95, WARM, .15)
        lampmark((8.6, -.8, 5.1), 9, 'FFB970', 11)
        pipes(0, (2.7, 2.95, 3.25), .1, 6.2, .06, 'metal_painted@7A3B2A~wear=.8'); pipes(0, (2.75, 3.1), 11, 17.1, .08, 'metal_painted@4F6A63~wear=.8'); downpipe(17.0, 0, 6.2); barrel(1.0, -.5, 0); barrel(1.65, -.42, 0, 'A5722A'); crate(2.9, -.5, 0, .7, 4); crate(12.6, -.5, 0, .62, -6); sign('safety', .6, .84, (5.6, -.012, 1.6)); sign('hazard', .42, .42, (11.3, -.012, 1.8)); bb(14.6, 15.4, -.22, 0, .9, 1.9, 'metal_painted@8C9692~wear=.6', .02); tube([(15, -.1, 1.9), (15, -.1, 2.75)], .025, 'metal_dark', 6)
        bb(-.1, 17.3, -1.35, .3, 6.2, 6.7, 'concrete_board', .05)
        for x in np.arange(.8, 17, 3.1): box((.35, 1.2, .5), (x, -.6, 5.98), 'concrete_board', .03)
        with at(0, -1.3, 6.7): top = office(17.2, 0, 3, 3.3, 'concrete_panel', 5, 1.15, 2); body(17.2, 15, 0, top); roofstuff(17.2, 13, top, 4)
    with side_e(3.4): wall(0, 3.4, 0, 9, .3, 'concrete_worn', [(1.0, 2.2, 0, 2.2)], back=False); bb(1.0, 2.2, .12, .2, 0, 2.2, 'metal_painted@6E3A2E~wear=.7', .015); sign('volt', .3, .3, (1.6, .115, 1.55)); col(0, 3.4, 0, .3, 0, 9); body(3.4, 8, 0, 9); downpipe(2.9, 0, 9); [bb(2.35, 2.75, -.14, 0, z, z + .5, 'metal_painted@8C9692~wear=.6', .015) for z in (1.0, 1.6)]
    with side_e(33):  # E2 canteen, y 20.6..33
        shopfront(0, 8.6, 3.9, 'СТОЛОВАЯ', 'B9C0A8', FOOD, 'plaster@7E9488', lcol='FFD08A'); wall(8.6, 12.4, 0, 3.9, .3, 'plaster@7E9488', [(9.6, 10.8, 0, 2.3)], back=False); bb(9.6, 10.8, .18, .26, 0, 2.3, 'metal_painted@7A3B2A~wear=.6', .012); bb(9.2, 11.2, -.8, .1, 2.5, 2.62, 'concrete_worn', .02); sign('num7', .42, .3, (11.6, -.012, 2.0)); col(8.6, 12.4, 0, .35, 0, 4); box((.26, .26, .06), (10.2, -.4, 2.47), 'emissive@FFD9A0~e=12', 0); point((10.2, -.45, 2.25), 18, TUNG, .1)
        bb(-.05, 12.45, -.55, .3, 3.9, 4.3, 'concrete_board', .04)
        with at(0, -.5, 4.3): top = resid(12.4, 0, 4, 3.05, 3.1, .35, 'plaster@A8674A', 'concrete_worn', 2, 'bwwb', 7); body(12.4, 14, 0, top); roofstuff(12.4, 12, top, 5)
        downpipe(12.2, 0, 4)
    with side_e(45):  # E3 cinema ОРБИТА, y 33..45
        wall(0, 12, 0, 3.9, .3, 'marble_red', [(1.2, 10.8, 0, 2.9)], back=False)
        for x in np.linspace(1.2, 10.8, 9): bb(x - .04, x + .04, .15, .24, 0, 2.9, 'brass', .01)
        for a, b_ in zip(np.linspace(1.2, 10.8, 9), np.linspace(1.2, 10.8, 9)[1:]): quad((a, .2, 0), (b_, .2, 0), (b_, .2, 2.9), (a, .2, 2.9), 'glass')
        bb(1.2, 10.8, .15, .24, 0, .2, 'brass', .01); bb(1.2, 10.8, .15, .24, 2.25, 2.33, 'brass', .01)
        quad((0, 4.2, 0), (12, 4.2, 0), (12, 4.2, 3.4), (0, 4.2, 3.4), 'wood_panel'); quad((0, .3, 0), (12, .3, 0), (12, 4.2, 0), (0, 4.2, 0), 'terrazzo'); quad((0, 4.2, 3.4), (12, 4.2, 3.4), (12, .3, 3.4), (0, .3, 3.4), 'plaster'); quad((0, .3, 0), (0, 4.2, 0), (0, 4.2, 3.4), (0, .3, 3.4), 'wood_panel', 1); quad((12, 4.2, 0), (12, .3, 0), (12, .3, 3.4), (12, 4.2, 3.4), 'wood_panel')
        for i in range(5): sign(f'film{i % 4}', 1.0, 1.4, (1.8 + i * 2.1, 4.17, 1.7)); box((1.0, .08, .05), (1.8 + i * 2.1, 4.0, 2.55), 'emissive@FFE0B0~e=12', 0)
        for i in range(4): ball(.16, (2 + i * 2.7, 2.2, 3.0), 'emissive@FFCB90~e=9', 16); tube([(2 + i * 2.7, 2.2, 3.1), (2 + i * 2.7, 2.2, 3.4)], .01, 'brass', 5); point((2 + i * 2.7, 2.2, 2.7), 30, TUNG, .2)
        bb(3.5, 8.5, 2.6, 3.3, 0, 1.05, 'marble_white', .02); bb(3.4, 8.6, 2.5, 3.4, 1.05, 1.1, 'wood_panel', .01); col(0, 12, 0, .35, 0, 4)
        bb(-.05, 12.05, -1.9, .3, 3.9, 4.25, 'concrete_board', .04)
        for i in range(9):
            for j in range(2): box((.7, .1, .03), (1.2 + i * 1.2, -.5 - j * .8, 3.89), 'emissive@FFC88A~e=9', 0)
        for i in range(3): point((2 + i * 4, -1, 3.55), 60, TUNG, .4)
        with at(6, -1.82, 4.45): text('КИНО', .62, 'emissive@FFD9A0~e=6', .08, align='LEFT') if False else None; text('ОРБИТА', 1.15, 'emissive@FF7A4A~e=8', outline=.022)
        lampmark((6, -2.4, 4.6), 8, 'FF9A60', 12); point((6, -2.6, 4.9), 45, (1, .4, .18), .5)
        with at(0, -.6, 4.25): wall(0, 12, 0, 9.5, .35, 'concrete_board', back=False); ribs(.3, 11.7, 1.8, 9.2, 'concrete_board', .55, .24, .32, .02); bb(-.1, 12.1, -.45, .35, 9.3, 9.9, 'concrete_board', .04); body(12, 14, 0, 9.8); roofstuff(12, 12, 9.8, 6)
    # street furniture
    for y in (6.5, 20.8, 35.5): streetlamp(-4.4, y, 0, 90)
    for y in (2.2, 21.6, 32.6): streetlamp(4.4, y, 0, -90)
    bench(-5.25, 12.0, 0, 90); urn(-5.4, 13.4); bench(5.3, 27, 0, -90); urn(5.4, 25.6); birch(-5.35, 32.2, 0, 4.6, 3, 1.1); birch(5.35, 23.6, 0, 4.4, 5, 1.1); soda(5.55, 30.6, -90); noticeboard(-5.6, 20.4 - 0, 90, 'news'); kiosk(-5.15, 40.8, 90)
    # small things: conduit runs, junction boxes, meters, vents, litter (no lightmap, lit by the probe)
    ZONE.append('xtra')
    for f, L_, sk in ((side_w(.2), 21.6, ()), (side_w(22), 12, ()), (side_w(34), 11, ()), (side_e(20.6), 17, (6.4, 10.8)), (side_e(33), 12.4, ())):
        with f:
            tube([(.1, -.035, 3.66), (L_ - .1, -.035, 3.66)], .018, 'metal_dark', 6, 0, lms=.4); tube([(.1, -.035, 3.74), (L_ - .1, -.035, 3.74)], .024, 'metal_painted@7E8B84~wear=.7', 6, 0, lms=.4)
            for x in np.arange(1.2, L_ - .5, 2.7):
                bb(x - .09, x + .09, -.10, 0, 3.6, 3.8, 'metal_painted@8C9692~wear=.6', .012, lms=.5)
                if R.random() < .5 and not (sk and sk[0] < x < sk[1]): tube([(x, -.04, 3.6), (x, -.04, 2.72)], .016, 'metal_dark', 6, 0, lms=.4)
    for x, y, yw in ((-6, 1.2, 90), (-6, 40.6, 90), (6, 32.9, -90), (6, 2.6, -90)):
        with at(x, y, 0, yaw=yw): bb(-.28, .28, -.2, 0, .9, 1.75, 'metal_painted@6E7F74~wear=.7', .02); bb(-.22, .22, -.215, -.2, 1.0, 1.65, 'metal_painted@6E7F74~wear=.7', .006); box((.05, .03, .1), (.17, -.22, 1.32), 'metal_dark', .004); sign('volt', .16, .16, (-.06, -.217, 1.5)); [tube([(u, -.09, 1.75), (u, -.09, 3.6)], .022, 'metal_dark', 7, 0, lms=.4) for u in (-.14, 0, .14)]
    crate(-5.65, 1.5, 0, .5, 84); crate(-5.65, 1.5, .5, .42, 100); crate(-5.6, 2.1, 0, .46, 60); urn(5.5, 20.3); urn(-5.5, 25.9)
    r_ = random.Random(8)
    for i in range(90):
        s_ = r_.choice([-1, 1]); x = s_ * (r_.uniform(4.2, 5.9) if r_.random() < .6 else r_.uniform(3.3, 3.75)); y = r_.uniform(1.6, 43.5); z = .008 if abs(x) > 4.05 else zroad(y) + .008; a = r_.random() * 6.28; w = r_.choice([.03, .035, .05, .09]); c, n = math.cos(a) * w, math.sin(a) * w; quad((x - c, y - n, z), (x + n * .7, y - c * .7, z + r_.uniform(0, .015)), (x + c, y + n, z), (x - n * .7, y + c * .7, z + r_.uniform(0, .012)), r_.choice(['paper@C8BEA0', 'paper@8A8A3A', 'paper@9A7A3A', 'paper@D8D4C8']), .3)
    ZONE.pop()
    # overhead: catenary with lamps, cables, banners
    for y in (13.5, 28, 41):
        P0, P1 = (-5.9 + .9, y, 9.0), (5.9 - .9, y, 9.0); tube([tuple(np.array(P0) * (1 - t) + np.array(P1) * t - [0, 0, 1.0 * 4 * t * (1 - t)]) for t in np.linspace(0, 1, 13)], .012, 'plastic_black', 5, 0, lms=.4)
        for t in (.28, .5, .72): p = np.array(P0) * (1 - t) + np.array(P1) * t - [0, 0, 4 * t * (1 - t)]; lathe([(.03, .3), (.06, .22), (.27, .04), (.27, 0)], tuple(p - [0, 0, .42]), 'metal_painted@3C4646~wear=.5', 16); ball(.12, tuple(p - [0, 0, .42]), 'emissive@FFC27E~e=18', 12)
        point((0, y, 7.0), 190, WARM, .5); lampmark((0, y, 7.2), 12, 'FFB970', 16)
    R.seed(9)
    for i in range(12): y = R.uniform(2, 44); z = R.uniform(7, 15); a, b_ = np.array((-5, y, z)), np.array((5, y + R.uniform(-4, 4), z + R.uniform(-1.5, 1.5))); s = R.uniform(.3, 1.1); tube([tuple(a * (1 - t) + b_ * t - [0, 0, s * 4 * t * (1 - t)]) for t in np.linspace(0, 1, 11)], .012, 'plastic_black', 4, 0, lms=.3)
    laundry(-4.6, 4.4, 17.2, 11.4); laundry(-4.5, 1.2, 10.4, 8.9); laundry(-1.0, 4.4, 22.0, 9.9); laundry(-4.5, 4.4, 30.5, 11.8); laundry(-4.5, .4, 34.5, 9.4)
    # heat and air mains cross the street above the banners
    with at(0, 0, 6.4), one(14, 1.6):
        for z, r_, y_, m_ in ((0.75, .27, 19.6, 'aluminium'), (0.8, .16, 20.25, 'metal_painted@7A3B2A~wear=.8')):
            tube([(-4.7, y_, z), (4.7, y_, z)], r_, m_, 16, 0); [lathe([(r_, -.04), (r_ + .05, -.035), (r_ + .05, .035), (r_, .04)], (x, y_, z), 'metal_dark', 16, roll=90) for x in np.arange(-3.6, 4, 1.8)]
        for x in (-3.6, 0, 3.6): bb(x - .05, x + .05, 19.2, 20.5, 0.38, 0.46, 'metal_rust', .008)
        for y_ in (19.25, 20.45): bb(-4.75, 4.75, y_ - .04, y_ + .04, 0.3, 0.38, 'metal_dark', .008); [tube([(x, y_, 0.34), (x + .9, y_, 1.15), (x + 1.8, y_, 0.34)], .02, 'metal_dark', 5, 0) for x in np.arange(-4.6, 3.0, 1.8)]
        lathe([(.17, -.015), (.19, 0), (.17, .015)], (1.0, 19.6, 1.25), 'metal_painted@A8362A~wear=.6', 18); tube([(1.0, 19.6, 1.0), (1.0, 19.6, 1.25)], .02, 'metal_dark', 6, 0)
    tube([(5.35, 1.0, 5.9), (5.35, 3.2, 5.9), (5.35, 20.0, 5.9), (5.35, 20.0, 6.9), (4.75, 20.0, 7.1)], .17, 'aluminium', 14, .3); [bb(5.33, 6.0, y_ - .03, y_ + .03, 5.66, 5.71, 'metal_rust', .005) for y_ in np.arange(2.4, 20, 2.9)]
    # vertical signs, each with its own colour on the wall behind it
    blade_sign(-4.22, 14.2, 4.75, 'КНИГИ', .50, '9FEBD0~e=5', (.45, 1, .80), -4.8, 16); blade_sign(4.62, 33.6, 4.6, 'КИНО', .74, 'FF7A4A~e=8', (1, .40, .2), 5.4, 30, 1.1); blade_sign(-4.45, 34.4, 4.7, 'ПОЧТА', .44, '9FD0FF~e=4', (.45, .7, 1), -6, 14); blade_sign(4.0, 5.0, 6.9, 'РЕМОНТ', .46, 'FFC98A~e=5', (1, .7, .4), 4.7, 14, .8); blade_sign(4.75, 21.6, 4.6, 'ОБЕДЫ', .42, 'FFD08A~e=5', (1, .75, .45), 5.5, 14, .76)
    ecart(-2.95, 15.8, 6)
    for x0, y0, x1, y1, z in ((-4.75, 4.0, 4.65, 6.2, 9.4), (-4.75, 26.0, 5.4, 25.2, 10.8)): festoon((x0, y0, z), (x1, y1, z), .9, 11)
    for y, k in ((24.5, 'ban0'), (37.5, 'ban1')): tube([(-5, y, 8.05), (5, y, 8.05)], .012, 'metal_dark', 5, 0); sign(k, 6.4, .9, (0, y, 7.55))
    for (x, y) in ((-2.2, 8.4), (2.9, 27.2)): inst('steam', (x, y, -.08))

with zone('col'):   # walkable ground
    for x0, x1, y0, y1 in ((-46, -3.8, -13, 132), (3.8, 46, -13, 132), (-3.8, 3.8, -13, .2), (-3.8, 3.8, 45.5, 132)): quad((x0, y0, 0), (x1, y0, 0), (x1, y1, 0), (x0, y1, 0), 'plaster', cls='COL_')
    for a, b_ in zip([.2, .8, 1.4, 43.9, 44.7], [.8, 1.4, 43.9, 44.7, 45.5]): quad((-3.8, a, zroad(a)), (3.8, a, zroad(a)), (3.8, b_, zroad(b_)), (-3.8, b_, zroad(b_)), 'plaster', cls='COL_')

# ------------------------------------------------------------------ plaza
MX, MY = 0, 70
with zone('plaza'):
    for i in range(11):
        for j in range(12):
            x0, y0 = -22 + i * 4, 45.5 + j * 4.17; x1, y1 = x0 + 4, y0 + 4.17
            if x0 >= -12.1 and x1 <= 12.1 and y0 > 57.9 and y1 < 83.1: continue
            b_ = .3; m = 'terrazzo@C2C2BE' if (i + j) % 2 else 'terrazzo@8C8780'
            quad((x0 + b_, y0 + b_, 0), (x1 - b_, y0 + b_, 0), (x1 - b_, y1 - b_, 0), (x0 + b_, y1 - b_, 0), m); g = 'marble_red@6E6A70'
            quad((x0, y0, 0), (x1, y0, 0), (x1, y0 + b_, 0), (x0, y0 + b_, 0), g); quad((x0, y1 - b_, 0), (x1, y1 - b_, 0), (x1, y1, 0), (x0, y1, 0), g); quad((x0, y0 + b_, 0), (x0 + b_, y0 + b_, 0), (x0 + b_, y1 - b_, 0), (x0, y1 - b_, 0), g); quad((x1 - b_, y0 + b_, 0), (x1, y0 + b_, 0), (x1, y1 - b_, 0), (x1 - b_, y1 - b_, 0), g)
    X0, X1, Y0, Y1 = -10, 10, 45.5 + 3 * 4.17, 45.5 + 9 * 4.17; X0, X1 = -10, 10
    ring = lambda r, n=72: [(MX + r * math.cos(2 * math.pi * k / n), MY + r * math.sin(2 * math.pi * k / n)) for k in range(n)]
    for i in (2, 8):
        for j in range(3, 9): x0, y0 = -22 + i * 4, 45.5 + j * 4.17; quad((x0, y0, 0), (x0 + 4, y0, 0), (x0 + 4, y0 + 4.17, 0), (x0, y0 + 4.17, 0), 'terrazzo@8C8780') if False else None
    poly([(-10, Y0), (10, Y0), (10, Y1), (-10, Y1)], 0, 'terrazzo@8C8780', holes=[ring(9.6)])
    for r0, r1, m in ((9.6, 9.0, 'marble_red'), (9.0, 7.95, 'terrazzo@C2C2BE'), (7.95, 7.4, 'marble_red@6E6A70~wet=.5')): lathe([(r0, 0), (r1, 0)], (MX, MY, 0), m, 72)
    lathe([(7.4, 0), (7.4, .42), (7.3, .46), (6.75, .46), (6.7, .42), (6.7, -.35)], (MX, MY, 0), 'marble_red~wet=.5', 72); lathe([(6.7, -.35), (4.0, -.35)], (MX, MY, 0), 'tile_small@1A2422', 48); marker('pool', (MX, MY, .27)); DATA['pool'] = [MX, MY, .27, 4.3, 6.7]
    for k in range(12): inst('jet', (MX + 5.6 * math.cos(k * math.pi / 6), MY + 5.6 * math.sin(k * math.pi / 6), .27)); cyl(.05, .3, (MX + 5.6 * math.cos(k * math.pi / 6), MY + 5.6 * math.sin(k * math.pi / 6), -.02), 'brass', 10)
    for k in range(6): a = k * math.pi / 3 + .26; p = (MX + 6.4 * math.cos(a), MY + 6.4 * math.sin(a), .12); cyl(.12, .06, p, 'emissive@FFD9A8~e=9', 12)
    # crater rim base
    A = np.linspace(0, 2 * math.pi, 97); rows = []
    for t in np.linspace(0, 1, 15):
        r = lerp(4.6, 1.7, t); z = -.35 + 1.75 * math.sin(min(t * 1.25, 1) * math.pi / 2) - 1.0 * smooth((t - .62) / .38); rows.append([(MX + (r + .3 * nz(math.cos(a) * 2, math.sin(a) * 2, t * 2, 4)) * math.cos(a), MY + (r + .3 * nz(math.cos(a) * 2, math.sin(a) * 2, t * 2, 4)) * math.sin(a), z + .28 * nz(math.cos(a) * 3, math.sin(a) * 3, t * 3 + 7, 4)) for a in A])
    grid(np.array(rows), 'basalt~wet=1', wrap=True); lathe([(1.9, .2), (1.9, .55), (1.75, .6), (.001, .62)], (MX, MY, 0), 'marble_red', 48)
    # two rising blades, unequal: from the square they read as one gate with the first sun held in it
    ZC, RC = 6.7, 1.62
    def blade(sx, H, seg):
        def edge(z):
            t = z / H; g = .16 + .10 * math.sin(z * .5); q = RC ** 2 - (z - ZC) ** 2; xi = g + (math.sqrt(q) if q > 0 else 0); xi += .0 if z < ZC + RC else .05 * (z - ZC - RC)
            xo = 2.55 - .22 * z + .030 * z * z if z < ZC else lerp(2.55 - .22 * ZC + .030 * ZC * ZC, .62, smooth((z - ZC) / (H - ZC)) ** .85); return xi, max(xo, xi + .07)
        for k in range(seg):
            zs = np.linspace(k * H / seg + .014, (k + 1) * H / seg - .014, 8); cor = []
            for z in zs:
                xi, xo = edge(z); d = (.62 * (1 - z / H) ** .7 + .05); xm = xi * .62 + xo * .38; tw = .20 * sx * (z / H - .3); c_, s_ = math.cos(tw), math.sin(tw)
                pts = [(xi, 0), (xm, -d), (xo, 0), (xm, d)]; cor.append([(MX + sx * (x * c_ - y * s_ * .6), MY + y * c_ + x * s_, .5 + z) for x, y in pts])
            cor = np.array(cor)
            for i in range(4): grid(cor[:, [i, (i + 1) % 4]], 'aluminium@DAD6CC~metal=.3,rough=.42', flip=sx < 0, lms=1.8)
            for z_, e in ((0, sx < 0), (-1, sx > 0)): quad(*(cor[z_][[0, 1, 2, 3]] if e else cor[z_][[3, 2, 1, 0]]), 'metal_dark', .5)
        for k in range(seg):
            z = (k + .5) * H / seg; xi, xo = edge(z); d = (.62 * (1 - z / H) ** .7 + .05); bb(MX + sx * (xi * .62 + xo * .38) - .05, MX + sx * (xi * .62 + xo * .38) + .05, MY - d * .7, MY + d * .7, .5 + k * H / seg - .03, .5 + k * H / seg + .03, 'metal_dark', 0)
    blade(-1, 12.6, 12); blade(1, 10.9, 10)
    with at(MX, MY, .5 + ZC):
        lathe([(.98, -.09), (1.04, -.06), (1.04, .06), (.98, .09), (.86, .09), (.84, .05), (.62, .1), (.58, .06), (.34, .14), (.001, .2)], (0, 0, 0), 'brass', 56, lms=2.5, pitch=90); lathe([(.98, .09), (.84, .05), (.6, .1), (.34, .14), (.001, .2)], (0, 0, 0), 'brass', 56, lms=2.5, pitch=-90)
        for k in range(32):
            a = 2 * math.pi * k / 32; r1 = 1.52 if k % 2 == 0 else 1.32; ca, sa = math.cos(a), math.sin(a); p = lambda r, o, y: (ca * r - sa * o, y, sa * r + ca * o)
            for f in (-1, 1): quad(*([p(1.03, -.06, 0), p(1.03, 0, f * .05), p(r1, 0, f * .008), p(r1, -.008, 0)][::(1 if f < 0 else -1)]), 'brass', .8); quad(*([p(1.03, 0, f * .05), p(1.03, .06, 0), p(r1, .008, 0), p(r1, 0, f * .008)][::(1 if f < 0 else -1)]), 'brass', .8)
    with at(0, MY - 7.42, .10): text('ОБЕИМ КОМАНДАМ · 1971', .22, 'brass', .03)
    for a in (-.75, .75, 2.4, 3.9): p = (MX + 3.7 * math.sin(a), MY - 3.7 * math.cos(a), 1.0); LIGHTS.append(('POINT', p, 90, TUNG, .25, None)); cyl(.12, .16, (p[0], p[1], .55), 'metal_dark', 12)
    lampmark((MX, MY - 4.2, 1.2), 18, 'FFCE94', 16)
    col(-7.4, 7.4, MY - 3.1, MY + 3.1, 0, 1.2); col(-3.1, 3.1, MY - 7.4, MY + 7.4, 0, 1.2); col(-5.8, 5.8, MY - 5.0, MY + 5.0, 0, 1.2)
    # square furniture
    for x, y in ((-12.5, 52), (12.5, 52), (-12.5, 86), (12.5, 86), (-12.5, 69), (12.8, 69)): candelabra(x, y)
    for x, y, a in ((-11.4, 56.0, 180), (11.4, 56.0, 180), (-15.2, 66, 90), (-15.2, 74, 90)): bench(x, y, 0, a); urn(x + 1.4 if a == 180 else x, y if a == 180 else y + 1.5)
    for i, (x, y) in enumerate(((-17.5, 50.2), (-17.8, 82), (-15.2, 70), (-14.0, 56.0), (14.4, 55.6), (13.8, 78))): birch(x, y, 0, 4.2 + (i % 3) * .5, 10 + i, 1.7)
    for x, y in ((-15.6, 58.4), (14.2, 60.5), (10.5, 89)):   # PA poles
        with at(x, y, 0): cyl(.09, 6.2, (0, 0, 0), 'metal_painted@6B7470~wear=.6', 12, r2=.06); [lathe([(.05, 0), (.07, .1), (.11, .25), (.26, .5), (.28, .5), (.29, .48)], (0, 0, 5.7), 'metal_painted@9AA39C~wear=.6', 18, yaw=a, pitch=78) for a in (20, 140, 260)]; [box((.14, .14, .2), (0, 0, 5.7), 'metal_dark', .02)]; col(-.1, .1, -.1, .1, 0, 3); inst('pa', (0, 0, 5.8))

    # brass studs lead round the water to the archive; a finger post says where everything is
    for s in (-1, 1):
        pts = ([(s * .9, y) for y in np.arange(46.6, 58.4, .75)] if s > 0 else []) + [(MX + s * 8.45 * math.sin(a), MY - 8.45 * math.cos(a)) for a in np.linspace(.45, math.pi - .2, 34)] + [(s * 1.4, y) for y in np.arange(79.0, 90, .75)]
        for x, y in pts:
            with at(x, y), one(.3, .3, .5): cyl(.055, .012, (0, 0, 0), 'brass', 12, b=.005)
        for a in [q for q in np.linspace(.55, math.pi - .4, 9) if s > 0 or not .7 < q < .9]: x, y = MX + s * 10.6 * math.sin(a), MY - 10.6 * math.cos(a); cyl(.075, .62, (x, y, 0), 'metal_painted@2C3533~wear=.5', 12); cyl(.062, .09, (x, y, .62), 'emissive@FFC98A~e=10', 12); cyl(.09, .035, (x, y, .71), 'metal_painted@2C3533~wear=.5', 12); col(x - .08, x + .08, y - .08, y + .08, 0, .75); LIGHTS.append(('POINT', (x, y, .95), 7, WARM, .12, None))
    P_ = np.array([(-4.35, 45.52), (-7.55, 68.4)]); d_ = (P_[1] - P_[0]) / np.linalg.norm(P_[1] - P_[0]); n_ = np.array([d_[1], -d_[0]])
    for a_, b_, m_, z_ in ((-.42, .42, 'marble_white@B4AE9E', .004), (-.50, -.42, 'brass', .006), (.42, .50, 'brass', .006)): q = [P_[0] + n_ * a_, P_[0] + n_ * b_, P_[1] - d_ * 3.2 + n_ * b_, P_[1] - d_ * 3.2 + n_ * a_]; quad(*[(*p, z_) for p in q], m_)
    with at(3.3, 53.6, 0):
        cyl(.05, 3.0, (0, 0, 0), 'metal_painted@2C3533~wear=.5', 12); cyl(.13, .08, (0, 0, 0), 'metal_dark', 14); ball(.08, (0, 0, 3.04), 'brass', 12); col(-.08, .08, -.08, .08, 0, 3)
        for z_, w_, u_, tx in ((2.62, 1.25, 0, 'АРХИВ'), (2.30, 1.9, .55, 'ДОМ КУЛЬТУРЫ'), (1.98, 1.35, -.5, 'АПТЕКА')):
            bb(u_ - w_ / 2, u_ + w_ / 2, -.075, -.045, z_, z_ + .25, 'metal_painted@22424A~wear=.4', .008)
            with at(u_, -.085, z_ + .065): text(tx, .165, 'plaster@E4DAC0', .012)
            if u_: sx = math.copysign(1, u_); e = u_ + sx * w_ / 2; q_ = [(e, -.06, z_), (e + sx * .16, -.06, z_ + .125), (e, -.06, z_ + .25)]; q_ = q_ if sx > 0 else q_[::-1]; quad(q_[0], q_[1], q_[2], q_[2], 'metal_painted@22424A~wear=.4')
    for a, b_ in (((-15.6, 58.4, 6.0), (-21.8, 51.0, 6.6)), ((-15.6, 58.4, 6.0), (-21.8, 65.5, 6.6)), ((14.2, 60.5, 6.0), (20.4, 57.5, 6.0)), ((14.2, 60.5, 6.0), (20.4, 72.0, 5.6))): festoon(a, b_, .7, 12)

    # ---- west: house of five floors, x=-22, y 47..76 (reserved flat behind y 54..66)
    with at(-22, 47, 0, yaw=90):
        R.seed(77); W = 29; H = 3.2; nb = 9; holes = []; items = []; z5 = 5 * H + .1; edges = [0, 3.4, 6.7, 9.2, 11.8, 14.2, 17.2, 20.1, 23, 26, 29]
        # flat bay is centred y=57.5 -> u 10.5 ; door y=60 -> u 13
        holes += [(12.4, 13.6, 0, 2.2), (8.9, 12.1, 6.4, 8.6)]
        for f in range(5):
            for a, b_ in zip(edges, edges[1:]):
                c = (a + b_) / 2
                if f == 2 and 9 < c < 12: continue
                if f == 0 and 11.8 < c < 14.2: continue
                if f > 0 and 11.8 < c < 14.2: continue
                kind = 'b' if (b_ - a > 2.7 and f > 0 and (edges.index(a) % 2 == 0)) else 'w'; h = (c - 1.05, c + 1.05, f * H + .02, f * H + 2.4) if kind == 'b' else (c - .75, c + .75, f * H + .95, f * H + 2.45); holes.append(h); items.append((kind, h, f, f * H, c))
        wall(0, W, 0, z5 + .6, .29, 'concrete_panel', holes, back=False, ends=False)
        for k, h, f, z, c in items:
            w, hh_ = h[1] - h[0], h[3] - h[2]
            if k == 'b': fr = R.choice(FRAMES); win(h[0], h[2], .8, hh_, .2, near=f < 3, frame=fr, sill=False, div=1); win(h[0] + .8, h[2] + .75, w - .8, hh_ - .75, .2, near=f < 3, frame=fr, sill=False, div=1); bb(h[0] + .8, h[1], .1, .28, h[2], h[2] + .75, 'plaster@B9B4A2', 0, skip='y+'); balcony(c - 1.35, z, 2.7, 1.15, f < 3, f % 2)
            else: win(h[0], h[2], w, hh_, .2, near=f < 3)
        with at(0, 0, 0): balcony(8.75, 6.4, 3.5, 1.4, True, 0, False); plant(9.0, -1.2, 6.4, 1.2); plant(9.35, -1.22, 6.4, .9); laundry(9.9, 12.1, -1.15, 8.45) if False else None; col(8.75, 12.25, -1.4, 0, 6.2, 6.4); col(8.75, 12.25, -1.42, -1.28, 6.4, 7.4); col(8.7, 8.82, -1.4, 0, 6.4, 7.4); col(12.18, 12.3, -1.4, 0, 6.4, 7.4)
        for a, b_, c, d in ((8.9, 12.1, 6.36, 6.42),): bb(a, b_, -.02, .28, c, d, 'concrete_worn', .008)
        for f in range(6): bb(-.02, W + .02, -.09, .0, f * H - .1 if f else 0, f * H + .1 if f else .55, 'concrete_worn' if f else 'marble_red', .015, skip='y+')
        for u in edges: bb(u - .12, u + .12, -.2, 0, .55, z5 + .4, 'concrete_worn', .015, skip='y+ z-') if u != 11.8 and u != 9.2 else None
        with at(11.95, -.05, H + .2): screen(.1, 2.0, .3, 12.2, .5, d=.18, e=.45) if False else None
        with at(0, -.32, 0): screen(11.98, 14.02, 3.4, 15.6, .51, d=.3, e=.5)
        bb(11.4, 14.6, -1.5, .0, 2.62, 2.82, 'concrete_board', .03); [cyl(.07, 2.62, (x, -1.35, 0), 'metal_painted@4A4F50~wear=.5', 12) for x in (11.6, 14.4)]; box((.4, .4, .06), (13, -.7, 2.59), 'emissive@FFD9A0~e=11', 0); point((13, -.8, 2.35), 30, TUNG, .15); lampmark((13, -.9, 2.3), 5, 'FFC88A', 7)
        for a, b_, c, d in ((12.32, 12.4, 0, 2.28), (13.6, 13.68, 0, 2.28), (12.32, 13.68, 2.2, 2.28)): bb(a, b_, -.05, .27, c, d, 'metal_painted@6E4A34~wear=.4', .01)
        sign('num5', .5, .36, (14.35, -.03, 2.05)); sign('ads', .55, .78, (11.6, -.03, 1.55)); sign('street', 1.2, .28, (2.1, -.03, 3.0)); col(0, 12.4, 0, .28, 0, 16); col(13.6, W, 0, .28, 0, 16)
        bb(-.2, W + .2, -.4, .3, z5 + .5, z5 + .8, 'concrete_worn', .03); quad((0, .0, z5 + .7), (W, 0, z5 + .7), (W, 13, z5 + .7), (0, 13, z5 + .7), 'concrete_worn', .3); quad((0, 13, 0), (0, 0, 0), (0, 0, z5 + .7), (0, 13, z5 + .7), 'concrete_panel', .5); quad((W, 0, 0), (W, 13, 0), (W, 13, z5 + .7), (W, 0, z5 + .7), 'concrete_panel', .7); roofstuff(W, 11, z5 + .7, 9); bike(6.0, -.3, 0); bench(19.5, -.55, 0, 0); downpipe(28.7, 0, z5); pipes(0, (2.95,), 15, 28.6, .06, 'metal_painted@7A3B2A~wear=.8', .24)
    # ---- west 2: clinic, y 78..94
    with at(-22, 78, 0, yaw=90): bb(7.36, 7.64, -.08, .3, 0, 3.88, 'concrete_worn', .015); shopfront(0, 7.47, 3.9, 'АПТЕКА', 'C8D0C4', GOODS, 'tile_small@A8B8B0', lcol='8FE0B0', le=4); shopfront(7.5, 15.5, 3.9, 'ЧАСЫ', 'B89A6A', GOODS, 'marble_red'); bb(-.05, 15.6, -.5, .3, 3.9, 4.3, 'concrete_board', .04); 
    with at(-22, 78, 4.3, yaw=90), at(0, -.4, 0): top = office(15.5, 0, 4, 3.2, seed=8); body(15.5, 13, 0, top); roofstuff(15.5, 11, top, 10)
    # ---- east 1: flats, y 45.5..56 ; east 2: House of Culture with the mural, y 58..89
    with at(22, 56.5, 0, yaw=-90): wall(0, 11, 0, 3.9, .3, 'concrete_board', [(4.6, 6.4, 0, 2.6)], back=False); bb(4.6, 6.4, .2, .28, 0, 2.6, 'wood_panel', .01); sign('num3', .5, .36, (7.1, -.012, 2.1)); box((.4, .3, .06), (5.5, -.3, 2.8), 'emissive@FFD9A0~e=10', .01); point((5.5, -.5, 2.6), 26, TUNG, .1); col(0, 11, 0, .3, 0, 5); bb(0, 11, -.4, .3, 3.9, 4.2, 'concrete_board', .03)
    with at(22, 56.5, 4.2, yaw=-90), at(0, -.35, 0): top = resid(11, 0, 4, 3.05, 3.6, .35, 'plaster@A89A72', 'concrete_worn', 2, 'bwb', 11); body(11, 12, 0, top); roofstuff(11, 10, top, 11)
    with at(22, 90, 0, yaw=-90):
        W = 31; wall(0, 1.0, 0, 4.4, .4, 'concrete_board', back=False); wall(W - 1, W, 0, 4.4, .4, 'concrete_board', back=False)
        for x in np.linspace(1, W - 1, 13): bb(x - .05, x + .05, .3, .45, 0, 4.4, 'metal_brushed', .01)
        for a, b_ in zip(np.linspace(1, W - 1, 13), np.linspace(1, W - 1, 13)[1:]): quad((a, .38, 0), (b_, .38, 0), (b_, .38, 4.4), (a, .38, 4.4), 'glass')
        for z in (0, 2.7, 4.25): bb(1, W - 1, .3, .45, z, z + .14, 'metal_brushed', .01)
        quad((0, 7, 0), (W, 7, 0), (W, 7, 4.4), (0, 7, 4.4), 'wood_panel'); quad((0, .4, 0), (W, .4, 0), (W, 7, 0), (0, 7, 0), 'terrazzo'); quad((0, 7, 4.35), (W, 7, 4.35), (W, .4, 4.35), (0, .4, 4.35), 'plaster'); quad((0, .4, 0), (0, 7, 0), (0, 7, 4.4), (0, .4, 4.4), 'marble_white'); quad((W, 7, 0), (W, .4, 0), (W, .4, 4.4), (W, 7, 4.4), 'marble_white')
        R.seed(5)
        for i in range(10):
            x = 2.5 + i * 2.9; ball(.2, (x, 3.4, 3.4), 'emissive@FFCB90~e=9', 16); tube([(x, 3.4, 3.55), (x, 3.4, 4.35)], .012, 'brass', 5); 
            if i % 2 == 0: point((x + 1, 3.4, 3.1), 65, TUNG, .3)
            for y in (1.9, 4.3): cyl(.03, .72, (x, y, 0), 'metal_brushed', 10); cyl(.42, .03, (x, y, .72), 'marble_white', 24); cyl(.22, .02, (x, y, 0), 'metal_brushed', 16); [box((.38, .38, .04), (x + s_ * .72, y, .45), 'leather@7A2A22', .015) or box((.04, .36, .4), (x + s_ * .92, y, .72), 'leather@7A2A22', .015) or [tube([(x + s_ * .72 + u * .16, y + v * .16, 0), (x + s_ * .72 + u * .16, y + v * .16, .44)], .011, 'chrome', 5) for u in (-1, 1) for v in (-1, 1)] for s_ in (-1, 1)]; cyl(.035, .09, (x + .1, y - .1, .75), 'plastic@E6E0D0', 10) if R.random() < .7 else None
        bb(10, 21, 6.1, 6.7, 0, 1.1, 'marble_red', .02); col(0, W, .25, .5, 0, 5)
        bb(-.1, W + .1, -1.6, .5, 4.4, 4.95, 'concrete_board', .05)
        for x in np.arange(1.5, W, 2.55): box((.9, .14, .04), (x, -.8, 4.385), 'emissive@FFC98A~e=9', 0)
        for x in np.arange(2.5, W, 5.2): point((x, -.8, 4.05), 55, TUNG, .3)
        with at(W / 2, -1.68, 5.06): text('ДОМ КУЛЬТУРЫ «ЗАРЯ»', .85, 'emissive@FFC98A~e=5', .09)
        with at(0, -1.4, 4.95):
            wall(0, W, 0, 13.2, .5, 'concrete_board', back=False); bb(1.6, W - 1.6, -.16, 0, 1.5, 12.2, 'concrete_worn', .03); quad((1.9, -.2, 1.75), (W - 1.9, -.2, 1.75), (W - 1.9, -.2, 11.95), (1.9, -.2, 11.95), 'mosaic', uv=[(0, 0), (1, 0), (1, 1), (0, 1)]); DATA['mural_w'] = W - 3.8
            for a, b_, c, d in ((1.7, W - 1.7, 1.6, 1.75), (1.7, W - 1.7, 11.95, 12.1), (1.7, 1.9, 1.75, 11.95), (W - 1.9, W - 1.7, 1.75, 11.95)): bb(a, b_, -.26, -.1, c, d, 'brass~rough=.4', .015)
            bb(-.2, W + .2, -.9, .5, 13.0, 13.7, 'concrete_board', .05); body(W, 15, 0, 13.5); roofstuff(W, 13, 13.5, 12)
            for x in np.arange(3, W, 5): tube([(x, 0, .9), (x, -1.5, .75)], .03, 'metal_dark', 6); box((.6, .22, .16), (x, -1.55, .8), 'metal_dark', .02, pitch=-35); box((.5, .15, .02), (x, -1.5, .89), 'emissive@FFE2BC~e=14', 0, pitch=-35); LIGHTS.append(('POINT', wp((x, -2.0, 1.6)), 120, (1, .84, .64), .3, None))
            lampmark((W / 2, -3, 3), 8, 'FFD9A8', 14)
    # cafe terrace
    for i in range(5):
        x, y = 20.5, 63 + i * 4.3; cyl(.03, .72, (x, y, 0), 'metal_painted@D8D2C0', 10); cyl(.4, .025, (x, y, .72), 'metal_painted@B8382A~wear=.3', 24); cyl(.22, .02, (x, y, 0), 'metal_dark', 16); col(x - .3, x + .3, y - .3, y + .3, 0, .75)
        for s_ in (-1, 1): box((.36, .36, .03), (x, y + s_ * .7, .45), 'wood_oak@A87C58', .01); box((.36, .03, .36), (x, y + s_ * .89, .75), 'wood_oak@A87C58', .01); [tube([(x + u * .15, y + s_ * .7 + v * .15, 0), (x + u * .15, y + s_ * .7 + v * .15, .44)], .01, 'metal_dark', 5) for u in (-1, 1) for v in (-1, 1)]
    # ---- archive palace, front wall y=95, volume behind stays free
    with at(0, 95, 0):
        AW = 13.6; zt = 15.5; wall(-AW, AW, 0, 12.6, .3, 'concrete_panel', [(-1.2, 1.2, 0, 3.4)] + [(x - .55, x + .55, 3.6, 10.6) for x in (-10.6, -7.6, -4.6, 4.6, 7.6, 10.6)], back=False)
        for x in (-10.6, -7.6, -4.6, 4.6, 7.6, 10.6): win(x - .55, 3.6, 1.1, 7.0, .2, 'office', .9, False, 'metal_dark', False, 2); 
        for x in (-10.6, -7.6, -4.6, 4.6, 7.6, 10.6): bb(x - .72, x + .72, -.12, 0, 3.3, 3.55, 'concrete_worn', .02); sign(f'poster{(int(x * 10) % 3)}', .9, 1.26, (x, -.012, 1.75)) if abs(x) > 7 else None
        for a, b_, c, d in ((-1.55, -1.2, 0, 3.75), (1.2, 1.55, 0, 3.75), (-1.55, 1.55, 3.4, 3.9)): bb(a, b_, -.22, .28, c, d, 'marble_red', .03)
        with at(0, -.25, 3.5): text('АРХИВ', .3, 'brass', .04)
        with at(0, -.05, 5.0): lathe([(1.5, -.12), (1.62, -.05), (1.62, .1), (1.4, .16), (1.38, .1)], (0, -.05, 2.2), 'brass', 48, pitch=90); quad((-1.0, -.12, 1.2), (1.0, -.12, 1.2), (1.0, -.12, 3.2), (-1.0, -.12, 3.2), 'plaster') if False else None; sign('clock', 2.76, 2.76, (0, -.10, 2.2), glow=1.6)
        for x in (-11.4, -8.55, -5.7, -2.85, 2.85, 5.7, 8.55, 11.4):   # fluted piers
            with at(x, -4.2, 0):
                bb(-.72, .72, -.72, .72, 0, .5, 'marble_red', .04); bb(-.5, .5, -.5, .5, .5, 12.0, 'concrete_board', .06)
                for q in range(4):
                    with at(yaw=q * 90): [bb(u - .07, u + .07, -.60, -.48, .7, 11.7, 'concrete_board', .025, skip='y+') for u in (-.36, -.12, .12, .36)]
                bb(-.75, .75, -.75, .75, 11.9, 12.3, 'concrete_board', .04); bb(-.12, .12, -.76, -.70, 2.6, 3.0, 'brass', .01); col(-.72, .72, -.72, .72, 0, 6)
            LIGHTS.append(('POINT', wp((x, -5.35, .9)), 38, WARM, .15, None)); cyl(.11, .1, (x, -5.35, 0), 'metal_dark', 12); cyl(.09, .012, (x, -5.35, .1), 'emissive@FFD09A~e=14', 12)
        bb(-14.0, 14.0, -5.4, .3, 12.3, 13.3, 'concrete_board', .06); bb(-14.3, 14.3, -5.75, .3, 13.3, 13.65, 'concrete_worn', .04); bb(-13.6, 13.6, -4.7, 12, 13.65, 16.2, 'concrete_board', .05, skip='z-')
        with at(0, -5.46, 12.5): text('ГОРОДСКОЙ АРХИВ', .72, 'brass~rough=.35', .1)
        for x in np.arange(-12, 12.1, 2.0): bb(x - .06, x + .06, -5.0, -.1, 12.0, 12.32, 'concrete_board', .02, skip='z+')
        for x in (-10, -7.1, -4.3, 0, 4.3, 7.1, 10): box((.5, .5, .06), (x, -2.2, 12.2), 'emissive@FFD9A6~e=16', 0); point((x, -2.2, 11.8), 130, TUNG, .3)
        for x in (-1.9, 1.9): cyl(.05, .15, (x, -.2, 2.5), 'brass', 10); ball(.15, (x, -.26, 2.75), 'emissive@FFC98E~e=12', 16); point((x, -.55, 2.6), 28, TUNG, .15)
        lampmark((0, -1.4, 3.4), 9, 'FFC88A', 10); quad((-13.6, -5.4, .004), (13.6, -5.4, .004), (13.6, 0, .004), (-13.6, 0, .004), 'marble_red') if False else None
        col(-AW, -1.2, 0, .3, 0, 8); col(1.2, AW, 0, .3, 0, 8); col(-1.2, 1.2, 0, .3, 3.4, 8)
        for sx in (-1, 1): quad(*([(-AW, 27, 0), (-AW, 0, 0), (-AW, 0, 16), (-AW, 27, 16)] if sx < 0 else [(AW, 0, 0), (AW, 27, 0), (AW, 27, 16), (AW, 0, 16)]), 'concrete_panel', .6)
        quad((AW, 27, 0), (-AW, 27, 0), (-AW, 27, 16), (AW, 27, 16), 'concrete_panel', .3); quad((-AW, 12, 15.9), (AW, 12, 15.9), (AW, 27, 15.9), (-AW, 27, 15.9), 'concrete_worn', .3)
        bench(-12.2, -6.8, 0, 0); bench(6.9, -6.8, 0, 0)
    # floor between plaza grid and buildings, side passages north
    quad((-22, 95.54, 0), (-13.6, 95.54, 0), (-13.6, 130, 0), (-22, 130, 0), 'concrete_floor~wet=.4'); quad((13.6, 95.54, 0), (23, 95.54, 0), (23, 130, 0), (13.6, 130, 0), 'concrete_floor~wet=.4'); quad((-13.6, 122, 0), (13.6, 122, 0), (13.6, 130, 0), (-13.6, 130, 0), 'concrete_floor'); quad((-22, 45.5, .0), (-22, 45.5, 0), (-22, 45.5, 0), (-22, 45.5, 0), 'concrete_floor') if False else None
    for x0, x1, y in ((-22, -13.6, 104), (13.6, 16, 104), (19.2, 24, 104)):   # works fence
        for x in np.arange(x0, x1 + .1, 1.2): tube([(x, y, 0), (x, y, 1.1)], .025, 'metal_painted@B8862C~wear=.6', 6)
        for z in (.35, .72, 1.08): tube([(x0, y, z), (x1, y, z)], .02, 'metal_painted@B8862C~wear=.6', 6)
    for x in (16.0, 19.2): bb(x - .1, x + .1, 103.9, 104.1, 0, 1.3, 'metal_painted@A8362A~wear=.5', .02)
    sign('closed', 1.2, .6, (-17.8, 103.95, .75)); col(-24, -13.6, 103.9, 104.1, 0, 3); col(13.6, 24, 103.9, 104.1, 0, 3); col(-23, -22, 73, 80, 0, 4) ; col(22, 23, 44, 60, 0, 4); col(-23, -22, 43, 48, 0, 4); col(-23, -22, 93, 105, 0, 4); col(22, 23, 88, 105, 0, 4)
    # street buildings' faces towards the square (y=45)
    for x, nm, sd, tn_ in ((-6, 'ВИНО · СОКИ', 21, 'B8A88A'), (22, 'ФОТО', 23, 'A8B0A8')):
        with at(x, 45.4, 0, yaw=180):
            shopfront(.4, 7.4, 3.9, nm, tn_, GOODS, 'concrete_panel'); wall(0, .4, 0, 3.9, .3, 'concrete_board', back=False); wall(7.4, 16, 0, 3.9, .3, 'concrete_board', [(11, 12.6, 0, 2.6)], back=False); bb(11, 12.6, .2, .28, 0, 2.6, 'wood_panel', .01); bb(10.5, 13.1, -.8, 0, 2.8, 2.95, 'concrete_worn', .02); point((11.8, -.5, 2.5), 22, TUNG, .1); box((.4, .2, .05), (11.8, -.4, 2.77), 'emissive@FFD9A0~e=10', 0); col(0, .5, 0, .3, 0, 4); col(7.4, 16, 0, .3, 0, 4); bb(-.05, 16, -.5, .3, 3.9, 4.3, 'concrete_board', .04)
            sign('poster1', .8, 1.12, (9.3, -.012, 1.6)); sign('num9', .5, .36, (13.3, -.012, 2.1)); bike(14.6, -.35, 0)
            with at(0, -.4, 4.3): top = resid(16, 0, 3, 3.1, 3.2, .35, 'concrete_panel', 'concrete_worn', 2, 'wbw', sd); body(16, 6, 0, top); roofstuff(16, 5, top, sd)
    quad((-22, 45.4, 0), (-6, 45.4, 0), (-6, 45.52, 0), (-22, 45.52, 0), 'concrete_worn')

# ------------------------------------------------------------------ the city goes on: towers and terraces
def tower(x, y, z, W, D, floors, yaw=0, sides='sew', seed=0, m='concrete_panel', H=3.1, bright=.55):
    r = random.Random(seed); T = floors * H
    with at(x, y, z, yaw=yaw):
        bb(-W / 2, W / 2, -D / 2, D / 2, -3, T + .8, m, 0, skip='z-', lms=.4); bb(-W / 2 - .25, W / 2 + .25, -D / 2 - .25, D / 2 + .25, T + .8, T + 1.2, 'concrete_worn', 0, lms=.3)
        for s in sides:
            yw, w, d = {'s': (0, W, D), 'n': (180, W, D), 'e': (90, D, W), 'w': (-90, D, W)}[s]
            with at(yaw=yw):
                n = int(w / 2.9); p = w / n
                for f in range(floors):
                    bb(-w / 2, w / 2, -d / 2 - .22, -d / 2, f * H - .12, f * H + .14, 'concrete_worn', 0, skip='y+', lms=.25)
                    for i in range(n):
                        u = -w / 2 + (i + .5) * p; lit = r.choice([.7, 1, 1.25, .5]) if r.random() < bright else 0
                        v = DATA['windows']; st = R.getstate(); R.seed(seed * 977 + f * 31 + i + ord(s)); window(1.7, 1.45, 'flat' if lit else 'dark', lit, loc=(u, -d / 2 - .03, f * H + 1.65)); R.setstate(st)
                        if (i + seed) % 3 == 0: bb(u - 1.2, u + 1.2, -d / 2 - .95, -d / 2, f * H + .05, f * H + 1.0, 'concrete_worn', 0, skip='y+', lms=.3)
                for i in range(n + 1): u = -w / 2 + i * p; bb(u - .12, u + .12, -d / 2 - .3, -d / 2, 0, T + .8, 'concrete_worn', 0, skip='y+ z-', lms=.25)
        for i in range(3): box((r.uniform(1, 3), r.uniform(1, 2), 1.4), (r.uniform(-W / 3, W / 3), r.uniform(-D / 3, D / 3), T + 1.8), 'metal_painted@6E7672', 0, lms=.3)
        tube([(0, 0, T), (0, 0, T + 4)], .05, 'metal_dark', 4, 0, lms=.2); ball(.12, (0, 0, T + 4), 'emissive@FF3A22~e=16', 6)
with zone('tube'):
    k = 0
    for x, y, z, W, D, f, yaw, s in ((-33, 22, 2.2, 14, 9, 6, 86, 's'), (-27, 9, 1, 12, 8, 6, 90, 's'), (31, 14, 1.2, 16, 8, 5, -90, 's'), (33, 34, 2, 16, 8, 6, -88, 's'), (-38, 41, 2.8, 14, 8, 5, 90, 's'), (-37, 90, 2.2, 13, 9, 6, 80, 's'), (39, 48, 3, 13, 8, 5, -90, 's'), (-19, 134, 0, 15, 12, 7, 4, 'se'), (2, 140, 0, 14, 12, 9, 0, 'sew'), (30, 118, .5, 12, 16, 6, -8, 'sw'), (-32, 116, 1, 12, 14, 6, 8, 'se'), (33, 148, 0, 16, 13, 8, -10, 'sw'), (-8, 164, 0, 18, 13, 7, 2, 'se'), (14, 170, 0, 13, 13, 9, -6, 'sew'), (44, 176, 0, 16, 14, 7, -16, 'sw'), (26, 196, 0, 18, 13, 8, -12, 'sw'), (4, 196, 0, 15, 13, 6, 0, 'se'), (52, 206, 0, 17, 13, 8, -25, 'sw'), (-26, 152, 1, 14, 12, 5, 6, 'se')):
        k += 1; tower(x, y, z, W, D, f, yaw, s, k, ['concrete_panel', 'concrete_board', 'plaster@9C8A66', 'plaster@8E6A54'][k % 4])
    for y in range(100, 200, 9):
        for x in (15.4, 20.6): ball(.2, (x, y, 4.8), 'emissive@FFB468~e=16', 10); tube([(x, y, 0), (x, y, 4.7)], .06, 'metal_dark', 6, 0, lms=.3); point((x, y, 4.3), 170, WARM, .3)
    for y in (108, 118, 128): point((-17.8, y, 5), 170, WARM, .3); ball(.2, (-17.8, y, 5.3), 'emissive@FFB468~e=16', 10)
    for x, y in ((-28, 60), (-27, 30), (27, 25), (28, 45), (30, 98), (-30, 103), (-26, 78)): point((x, y, 9), 420, WARM, 1.0)
    for x, y in ((-40, 20), (40, 28), (-46, 70), (46, 80)): pass

# ------------------------------------------------------------------ freight tram (moves; origin on the track, front to -y local => built along y)
with zone('tram'):
    D_ = 'DYN_tram'; mm = 'metal_painted@A3562A~wear=.6'
    def tb(*a, **k): bb(*a, **k, cls=D_)
    tb(-1.0, 1.0, -2.6, 2.6, .42, .62, 'metal_dark', .03); tb(-1.02, 1.02, .9, 2.55, .62, 2.35, mm, .08); tb(-1.06, 1.06, .85, 2.62, 2.35, 2.48, 'metal_painted@D8D0B8~wear=.6', .04); tb(-.85, .85, 2.53, 2.57, 1.45, 2.2, 'glass_dirty@20282A', .01); [tb(s * 1.0 - .035, s * 1.0 + .035, 1.2, 2.3, 1.45, 2.15, 'glass_dirty@20282A', .01) for s in (-1, 1)]
    for s in (-1, 1): 
        lathe([(.12, 0), (.14, .05), (.12, .06)], (s * .7, 2.55, .95), 'chrome', 16, cls=D_, pitch=-90); cyl(.11, .03, (s * .7, 2.57, .95), 'emissive@FFE6C0~e=30', 14, cls=D_, pitch=-90); cyl(.05, .03, (s * .8, -2.6, .75), 'emissive@FF3018~e=8', 10, cls=D_, pitch=90)
        for y in (-1.8, 1.8): cyl(.3, .12, (s * .66, y, .3), 'metal_dark', 20, cls=D_, yaw=0, roll=90 if s > 0 else -90)
        for y in (-2.5, -.9, .75): tb(s * .97 - .03, s * .97 + .03, y - .03, y + .03, .62, 1.25, 'metal_dark', .008)
        tb(s * .97 - .02, s * .97 + .02, -2.55, .8, 1.15, 1.25, mm, .01); tb(s * .97 - .02, s * .97 + .02, -2.55, .8, .75, 1.0, mm, .01)
    R.seed(4)
    for i in range(5): y = -2.1 + i * .62; tb(-.8, .75, y - .27, y + .27, .64, .64 + R.uniform(.5, 1.05), R.choice(['wood_oak@B08E68', 'aluminium', 'metal_painted@5A6E66~wear=.6', 'thermal_blanket']), .02)
    cyl(.1, .1, (0, 1.6, 2.48), 'emissive@FF8A1E~e=10', 14, cls=D_)

print(f'[model] {time.time() - T0:.0f}s', {k: len(v) for k, v in CH.items()}, 'tris', sum(sum(len(f) for f in b['F']) for (z, m, c), b in BUF.items() if c not in ('BAKE', 'COL_')) // 1000, 'k; windows', len(DATA['windows']), 'lights', len(LIGHTS), flush=True)
if '--stats' in sys.argv: raise SystemExit
json.dump(DATA, open(SETS + '/city.json', 'w'), separators=(',', ':'), ensure_ascii=False)
sky((.95, .70, .52), 5.0)   # daylight only enters by the skylight
CH.pop('xtra', None); CH.pop('col', None); CH.pop('tram', None); CH.pop('shade', None)
SZ = {'shops': SIZE // 2, 'street': SIZE, 'plaza': SIZE, 'tube': SIZE * 3 // 4, 'hall': SIZE // 2}
objs = build(SZ)
for o in bpy.context.scene.objects:
    if o.name.startswith(('DYN_', 'NC_shade')): o.hide_render = True
# bounce of the sun pool (its direct light is drawn in real time)
light('AREA', (*PATCH, .30), 1500, (1, .72, .50), 6.0, (180, 0, 0)); light('AREA', (1.0, 66.0, 13), 160, (1, .78, .6), 2.0, (100, 0, 0))
light('AREA', (SKY[0] + 3.5, SKY[1] + 2.5, tubeH(SKY[1]) + 6), 5200, (1, .8, .64), 6, (0, 0, 0))
print(f'[built] {time.time() - T0:.0f}s', flush=True)
if '--noexport' not in sys.argv:
    keepz = [a[7:] for a in sys.argv if a.startswith('--only=')]
    if '--savepack' in sys.argv: import pickle; pickle.dump(PACKS, open(sys.argv[-1], 'wb')); raise SystemExit
    for z, o in objs.items():
        rf = f'{SETS}/city_{z}_range.json'
        if keepz and z not in keepz[0].split(','): r = json.load(open(rf)); ZONES.append((z, {k.name for k in o}, f'city_{z}_lm.webp', r)); continue
        bake_zone(z, o, SZ[z], SPP); json.dump(ZONES[-1][3], open(rf, 'w'))
    if '--bakeonly' in sys.argv: raise SystemExit
    for o in list(bpy.context.scene.objects):
        if o.get('bakeonly'): bpy.data.objects.remove(o)
    for o in objs.values(): retint(o)
    export('city')
print(f'[done] {time.time() - T0:.0f}s')
