"""Concrete, stone, regolith. Each function returns (Tex, save-kwargs)."""
from texlib import *
EZ = 'ezc/Textures/'; G = 'gltfx/'; ND = 'd2/package/Runtime/'
def fo(n, **k): return photo(f'{G}{n}_c.webp', f'{G}{n}_n.webp', f'{G}{n}_orm.webp', **k)
_c = {}
def src(k):
    if k in _c: return _c[k]
    P = ND + 'Configurator/Content/Room/Textures/Plaster005_2K-JPG/Plaster005_2K_'
    _c[k] = dict(
        plaster5=lambda: photo(P + 'Color.jpg', P + 'NormalDX.jpg', P + 'Roughness.jpg'),
        plasterw=lambda: fo('wall.plaster-white', size=512), cfloor=lambda: fo('floor.concrete', size=512),
        clay=lambda: fo('wall.plaster-clay', size=512),
        rock2=lambda: photo(EZ + 'cc0Textures.com/Rock02/Rock02_col.jpg', EZ + 'cc0Textures.com/Rock02/Rock02_nrm.jpg', EZ + 'cc0Textures.com/Rock02/Rock02_rgh.jpg'),
        rock23=lambda: ter('rock023'), rock20=lambda: photo(*[f'market/files/materials/rock/Rock020_1K_{s}.jpg' for s in ('Color', 'Normal', 'Roughness')]),
        g54=lambda: photo(*[EZ + f'ambientcg.com/Ground054/Ground054_{s}.jpg' for s in ('Color', 'NormalGL', 'Roughness')]),
        g110=lambda: photo(*[EZ + f'ambientcg.com/Ground110/Ground110_{s}.jpg' for s in ('Color', 'NormalGL', 'Roughness')]),
        gr20=lambda: photo(*[EZ + f'ambientcg.com/Gravel020/Gravel020_{s}.jpg' for s in ('Color', 'NormalGL', 'Roughness')]),
        gr15=lambda: photo(*[EZ + f'ambientcg.com/Gravel015/Gravel015_{s}.jpg' for s in ('Color', 'NormalGL', 'Roughness')]),
        g08=lambda: photo(*[EZ + f'cc0Textures.com/Ground08/Ground08_{s}.jpg' for s in ('col', 'nrm', 'rgh')]),
        gr05=lambda: photo(*[EZ + f'cc0Textures.com/Gravel05/Gravel05_{s}.jpg' for s in ('col', 'nrm', 'rgh')]),
        asp=lambda: photo(*[EZ + f'cc0Textures.com/Asphalt06/Asphalt06_{s}.jpg' for s in ('col', 'nrm', 'rgh')]),
        asp10=lambda: photo(*[EZ + f'cc0Textures.com/Asphalt10/Asphalt10_{s}.jpg' for s in ('col', 'nrm', 'rgh')]),
    )[k](); return _c[k]
def ter(n):
    a = np.asarray(Image.open(f'{SRC}/terrain3d/project/demo/assets/textures/{n}_alb_ht.png').convert('RGBA'), F) / 255
    b = np.asarray(Image.open(f'{SRC}/terrain3d/project/demo/assets/textures/{n}_nrm_rgh.png').convert('RGBA'), F) / 255
    p = f'/tmp/_{n}_n.png'; Image.fromarray((b[..., :3] * 255).astype(np.uint8)).save(p)
    return Tex(s2l(a[..., :3]), height_from_normal(p), b[..., 3])
def photo_ratio(t, ch=.6): c = t.c / t.c.reshape(-1, 3).mean(0); L = lum(c)[..., None]; return L * (c / np.maximum(L, 1e-3)) ** ch

def cement(N, seed, scale=1):
    """fair-faced cement paste from three photographed plasters: colour ratio (mean 1) + micro height"""
    a = synth(src('plaster5'), N, seed, keep_low=.6, beta=5); b = synth(src('plasterw'), N, seed + 5, keep_low=.4, beta=5)
    m = sm(-.6, .9, fbm(N, seed + 9, 2.6, 1, 12))
    c = mix(photo_ratio(a, .8), photo_ratio(b, .8), m * .75 + .1); g = fbm(N, seed + 11, .9, 60) * .03 + fbm(N, seed + 12, 1.6, 8, 200) * .035
    cloud = np.exp(.055 * fbm(N, seed + 13, 2.8, 1, 24) + .05 * fbm(N, seed + 14, 1.7, 6, 400)); c = c * cloud[..., None]
    # individual sand grains and lime specks in the paste
    s = fbm(N, seed + 15, .2, 150); c *= (1 + .035 * s + .16 * sm(2.6, 3.6, s) - .2 * sm(2.5, 3.5, -s))[..., None]
    h = mix(a.h, b.h, m) * .55
    return c, h - blur(h, N / 24), mix(a.r, b.r, m), g

def runs(N, seed, n, wmin, wmax, lmin, lmax, starts=None):
    """water run marks: soft vertical tongues starting at y (row, downwards = +row) -> 0..1"""
    r = np.random.default_rng(seed); M = np.zeros((N, N), F); wob = fbm(N, seed + 1, 2.2, 2, 60) * 4
    if starts is None: starts = [(r.random() * N, r.random() * N) for _ in range(n)]
    for (x, y) in starts:
        w = r.uniform(wmin, wmax); L = int(r.uniform(lmin, lmax)); W = int(w * 2.5) + 6
        iy = np.arange(int(y), int(y) + L); ix = np.arange(int(x) - W, int(x) + W + 1); t = (iy - y) / L; IY, IX = np.ix_(iy % N, ix % N)
        dx = ix[None] - x + wob[IY, IX]; prof = np.exp(-(dx / (w * (1 + .5 * t[:, None]))) ** 2) * (.6 + .4 * np.exp(-((np.abs(dx) - w) / (w * .25 + 1)) ** 2)); a = sm(0, .02, t) * (1 - t) ** 1.3
        M[IY, IX] = np.maximum(M[IY, IX], prof * a[:, None] * r.uniform(.35, 1))
    streak = np.clip(.75 + .35 * fbm(N, seed + 2, 1.5, 4, 700, ay=14), 0, 1.4)
    return np.clip(M * streak, 0, 1).astype(F)

def concrete_panel():
    N, T = 2048, 4.; px = N / T; seed = 101; r = np.random.default_rng(seed)
    q, h, ro, g = cement(N, seed); Y, X = np.mgrid[0:N, 0:N].astype(F)
    pw, ph = N // 2, N // 4; cx, cy = (X // pw).astype(int), (Y // ph).astype(int); id_ = cx + cy * 2
    tone = r.normal(0, .055, 8)[id_]; warmth = r.normal(0, .02, 8)[id_]
    sx, sy = r.normal(0, .06, 8)[id_], r.normal(0, .05, 8)[id_]
    lx, ly = (X % pw) / pw - .5, (Y % ph) / ph - .5
    c = q * np.exp(tone + sx * lx * 2 + sy * ly * 2)[..., None] * np.dstack([1 + warmth, np.ones_like(X), 1 - warmth * 1.3])
    # plywood sheet memory: faint long grain, darker resin-rich band along the bottom edge of every sheet
    ply = fbm(N, seed + 20, 1.6, 3, 500, ax=10); c *= np.exp(.022 * ply)[..., None]; h = h + ply * .035
    wob = fbm(N, seed + 21, 1.8, 3, 200); jx, jy = wbox(X + wob * .5, pw, 0), wbox(Y + np.roll(wob, 99) * .5, ph, 0); j = np.minimum(jx, jy)
    edge = np.exp(-j / (px * .035)); mott = sm(-.8, 1.4, fbm(N, seed + 22, 2, 5, 90)); c *= (1 - .17 * edge * mott)[..., None]
    c *= (1 - .06 * sm(.25, .5, ly) * sm(-1, 1, fbm(N, seed + 23, 2.2, 3, 40)))[..., None]
    lip = r.normal(0, .55, 8)[id_]; h = h + lip  # sheets are never flush
    gw = px * .0035; groove = 1 - sm(gw * .55, gw * 1.5, j); leak = sm(.7, 1.6, fbm(N, seed + 24, 2., 6, 120)); h = h - groove * 2.6 * (1 - leak) + leak * .8 * (1 - sm(gw, gw * 2.4, j))
    c *= (1 - groove * .45 * (1 - leak) + .04 * leak * (1 - sm(gw, gw * 5, j)))[..., None]
    # honeycombing near joints + bugholes
    P, M = pits(N, seed + 3, 2600, .9, 7.5, .55); keep = sm(-.5, .8, fbm(N, seed + 25, 2.4, 2, 20) - .3 + .9 * edge); P *= keep; M *= keep
    h += P; c *= (1 - .42 * M)[..., None]; halo = blur(M, 3); c *= (1 - .10 * np.clip(halo * 2 - M, 0, 1))[..., None]
    # tie holes with plugged cones
    st = []
    for i in range(2):
        for k in range(4):
            for u in (.15, .85): st.append(((i + u) * pw, (k + .5) * ph))
    for (tx, ty) in st:
        d = np.hypot((X - tx + N / 2) % N - N / 2, (Y - ty + N / 2) % N - N / 2) + wob * .35; R = px * .0155
        hole = 1 - sm(R - 1.2, R + .8, d); plug = 1 - sm(R * .55, R * .75, d); h -= hole * 5.5 * (1 - plug * .25); c *= (1 - hole * (.30 + .12 * plug) + .08 * np.exp(-np.clip(d - R, 0, 99) / 4) * (1 - hole))[..., None]; ro = mix(ro, .9, hole)
    s1 = runs(N, seed + 4, 26, 3, 16, 120, 700); s2 = runs(N, seed + 5, 0, 3, 7, 60, 330, [(a + r.normal() * 3, b + 6) for a, b in st if r.random() < .7])
    lime = runs(N, seed + 6, 9, 5, 22, 80, 420)
    c *= np.dstack([1 - .20 * s1 - .24 * s2, 1 - .22 * s1 - .28 * s2, 1 - .25 * s1 - .33 * s2]); c = mix(c, c * .75 + .38, lime * .5)
    cr = cracks(N, seed + 7, 3, .9, .15); h -= cr * 1.1; c *= (1 - .45 * cr)[..., None]
    ro = np.clip(.72 + (ro - ro.mean()) * .8 + .035 * wob - .05 * s1 + .08 * M - .05 * tone, .45, .95)
    return Tex(recolor(c, (.30, .283, .255), .8), h + g * 2.2, ro), dict(strength=1.)

def concrete_board():
    N, T = 2048, 3.; px = N / T; seed = 202; r = np.random.default_rng(seed); q, h, ro, g = cement(N, seed)
    Y, X = np.mgrid[0:N, 0:N].astype(F)
    # board edges; 24 boards of slightly different width, aligned to the 0.75 m cell
    H = np.zeros((N, N), F); C = np.ones((N, N), F); W = []
    for _ in range(4):
        w = r.uniform(.8, 1.25, 6); w = w / w.sum() * (N // 4); W += list(w)
    xs = np.round(np.concatenate([[0], np.cumsum(W)])).astype(int); xs[-1] = N
    woods = []
    for p, rot in (('Wood07/Wood07', 0), ('Wood05/Wood05', 0), ('Planks04/Planks04', 0)):
        t = photo(f'{EZ}cc0Textures.com/{p}_col.jpg', f'{EZ}cc0Textures.com/{p}_nrm.jpg'); L = np.log(np.maximum(lum(t.c), 1e-3)); L = L - blur(L, 24); woods.append((norm(L), t.h - blur(t.h, 12)))
    oak = photo(f'{G}floor.oak_c.webp', f'{G}floor.oak_n.webp', size=512); L = np.log(np.maximum(lum(oak.c), 1e-3)).T; woods.append((norm(L - blur(L, 24)), oak.h.T - blur(oak.h.T, 12)))
    wob = fbm(N, seed + 1, 2, 2, 60)
    for lift in range(2):
        y0 = lift * N // 2; y1 = y0 + N // 2
        for b in range(24):
            x0, x1 = xs[b], xs[b + 1]; w = x1 - x0; L, hh = woods[[0, 1, 0, 2, 3, 0, 1][int(r.integers(7))]]; n = L.shape[0]
            ox, oy = r.integers(0, n, 2); sx = r.uniform(.55, .9); sy = r.uniform(.42, .6); fx = 1 if r.random() < .5 else -1
            yy, xx = np.meshgrid(np.arange(y0, y1) * sy + oy, np.arange(x0, x1) * sx * fx + ox, indexing='ij')
            g1 = ndi.map_coordinates(L, [yy, xx], order=1, mode='grid-wrap'); depth = r.uniform(.28, .75); lv = r.normal(0, 1.35); tl = r.normal(0, 1.1); u = np.linspace(-.5, .5, w)[None]
            H[y0:y1, x0:x1] = lv + tl * u - r.uniform(0, .9) * (u * 2) ** 2 + g1 * depth
            C[y0:y1, x0:x1] = np.exp(r.normal(0, .075) - .045 * g1 * r.uniform(.4, 1.3) + r.normal(0, .06) * np.linspace(-1, 1, N // 2)[:, None])
    d = np.full((N, N), 1e3, F)
    for x in xs[:-1]: d = np.minimum(d, np.abs((X - x + wob * .8 + N / 2) % N - N / 2))
    lift = wbox(Y + wob * 2.2 + fbm(N, seed + 2, 2, 8, 200) * .8, N // 2, 0)
    fin = sm(.1, 1.5, fbm(N, seed + 3, 1.9, 3, 260, ay=5)) * (1 - sm(.6, 2.6, d))  # paste squeezed between boards
    h = h * .8 + H + fin * 2.6 - (1 - sm(.8, 2.4, d)) * 1.5 * (1 - fin); c = q * C[..., None]; c *= (1 - .26 * (1 - sm(.5, 4, d)) * (1 - fin) + .10 * fin)[..., None]
    h -= (1 - sm(1.5, 5, lift)) * 3.2; band = np.exp(-lift / (px * .05)) * sm(-1, 1.2, fbm(N, seed + 4, 2, 4, 80)); c *= (1 - .22 * band)[..., None]
    for x in (xs[:-1] + xs[1:]) / 2:  # nail heads in pairs
        for y in (N * .125, N * .375, N * .625, N * .875):
            for s in (-1, 1):
                if r.random() < .75:
                    dd = np.hypot((X - x - s * 22 + N / 2) % N - N / 2, Y - y - r.normal() * 5); nl = 1 - sm(2, 3.4, dd); h -= nl * 1.1; c *= (1 - nl * .22)[..., None]
    P, M = pits(N, seed + 5, 2400, .9, 6.5, .5); k = sm(-.4, 1, fbm(N, seed + 6, 2.3, 2, 24)); h += P * k; c *= (1 - .4 * M * k)[..., None]
    agg, am, ai = pebbles(N, seed + 7, 900, 3, 11, flat=.35, bury=.45); hc = sm(.75, 1.5, fbm(N, seed + 8, 1.5, 6, 500) * .5 + band * 1.5 * sm(.2, 1.2, fbm(N, seed + 12, 2.2, 2, 8))); h = h - hc * 2.2 + hc * agg * 1.1; c = mix(c, c * (.74 + .4 * ai * am)[..., None], hc)  # honeycomb
    s1 = runs(N, seed + 9, 34, 3, 20, 200, 1100); lime = runs(N, seed + 10, 12, 4, 20, 120, 600)
    c *= np.dstack([1 - .24 * s1, 1 - .27 * s1, 1 - .30 * s1]); c = mix(c, c * .7 + .42, lime * .55)
    ro = np.clip(.80 + (ro - ro.mean()) * .6 + .05 * M - .06 * s1 + .02 * wob, .5, .96)
    return Tex(recolor(c, (.27, .253, .228), .8), h + g * 2, ro), dict(strength=.9)

def concrete_worn():
    N, T = 1024, 3.; seed = 303; r = np.random.default_rng(seed); q, h, ro, g = cement(N, seed); r20 = src('rock20'); rk = synth(r20, N, 5, keep_low=.3)
    c = q * photo_ratio(rk, .5) ** .35; h = h * 1.2 + (rk.h - blur(rk.h, 6)) * .3
    # spalls: surface skin lost, aggregate showing
    n = fbm(N, seed + 1, 3.0, 2, 200); sp = sm(1.62, 1.68, n + .05 * fbm(N, seed + 2, 1.7, 20, 300)); st = synth(src('gr20'), N, 9, keep_low=.5)
    h = h - sp * 5 + sp * (st.h - blur(st.h, 20)) * .5 + .8 * np.exp(-((n - 1.58) / .04) ** 2) * (1 - sp); c = mix(c, photo_ratio(st, .5) * np.array([.86, .8, .74], F), sp * .92); c *= (1 - .3 * np.exp(-((n - 1.64) / .03) ** 2))[..., None]
    P, M = pits(N, seed + 3, 900, .8, 4.5, .55); h += P * (1 - sp); c *= (1 - .4 * M * (1 - sp))[..., None]
    cr = cracks(N, seed + 4, 4, 1.3, .45, .02); h -= cr * 2.2; c *= (1 - .62 * cr)[..., None]; c *= (1 - .16 * blur(cr, 5) * 2.2)[..., None]
    s1 = runs(N, seed + 5, 30, 3, 14, 100, 700); ru = runs(N, seed + 6, 7, 3, 9, 90, 420); lime = runs(N, seed + 7, 9, 3, 14, 60, 400)
    c *= np.dstack([1 - .34 * s1, 1 - .36 * s1, 1 - .38 * s1]); c = mix(c, c * np.array([1.05, .56, .28], F), ru * .75); c = mix(c, c * .6 + .5, lime * .6)
    dirt = sm(-.3, 1.6, fbm(N, seed + 8, 2.4, 1, 60)); c *= (1 - .22 * dirt)[..., None]
    return Tex(recolor(c, (.235, .218, .192), .85), h + g * 1.6, np.clip(.86 + .05 * fbm(N, 8, 1.8, 3) - .1 * s1 + .06 * sp, .55, .98)), {}

def concrete_floor():
    N, T = 2048, 4.; px = N / T; seed = 404; r = np.random.default_rng(seed); q, h, ro, g = cement(N, seed); Y, X = np.mgrid[0:N, 0:N].astype(F)
    cf = synth(src('cfloor'), N, 3, keep_low=.35, beta=6); L = lum(photo_ratio(cf)); c = q * (np.clip(L, .3, 2) ** .30)[..., None]; h = h * .30 + (cf.h - blur(cf.h, 20)) * .12
    tr = np.zeros((N, N), F)  # power trowel arcs
    for _ in range(80):
        x0, y0, R = r.random() * N, r.random() * N, r.uniform(.35, .6) * px * 1.1; dx, dy = (X - x0 + N / 2) % N - N / 2, (Y - y0 + N / 2) % N - N / 2; d = np.hypot(dx, dy); a = sm(-.2, 1, np.cos(np.arctan2(dy, dx) - r.random() * 6.28)); tr += np.exp(-((d - R) / r.uniform(6, 26)) ** 2) * a * r.normal()
    tr = norm(tr + .5 * norm(tr) * fbm(N, seed + 1, 1.4, 20)); c *= np.exp(.032 * tr)[..., None]; h += tr * .05
    jx, jy = wbox(X, N // 2, 0), wbox(Y, N // 2, 0); w = fbm(N, seed + 2, 1.6, 20); j = np.minimum(jx, jy) + w * .3; gr = 1 - sm(1.2, 2.3, j); chip = sm(.9, 1.6, fbm(N, seed + 3, 1.9, 12, 300)) * (1 - sm(1.8, 6, j)); h -= gr * 3.2 + chip * 1.8; c *= (1 - .62 * gr - .22 * chip)[..., None]; c *= (1 - .14 * np.exp(-j / 16) * sm(-1, 1, fbm(N, 7, 2, 4, 60)))[..., None]
    id_ = ((X // (N // 2)) + 2 * (Y // (N // 2))).astype(int); c *= np.exp(r.normal(0, .05, 4)[id_])[..., None]
    agg = fbm(N, seed + 4, .6, 40, 220); c *= (1 + .035 * agg - .10 * sm(1.7, 2.6, agg))[..., None]
    cr = cracks(N, seed + 5, 2, .9, .22, .015); h -= cr * 1.3; c *= (1 - .5 * cr)[..., None]
    sp = np.zeros((N, N), F)  # drips and spills with dark rims
    for _ in range(90):
        x0, y0, R = r.random() * N, r.random() * N, r.uniform(2, 6) if r.random() < .75 else r.uniform(12, 70); d = np.hypot((X - x0 + N / 2) % N - N / 2, (Y - y0 + N / 2) % N - N / 2) + fbm(256, 1, 2, 2)[0, 0] + w * R * .06 + tr * R * .05; sp = np.maximum(sp, ((1 - sm(R * .92, R, d)) * .5 + .5 * np.exp(-((d - R * .95) / (R * .07 + .8)) ** 2)) * r.uniform(.2, .85))
    c *= np.dstack([1 - .28 * sp, 1 - .31 * sp, 1 - .36 * sp])
    sc = lines(N, seed + 6, 260, 20, 420, 1.0, curve=.5); c *= (1 + .10 * sc)[..., None]; h -= sc * .22
    scuff = lines(N, seed + 7, 34, 60, 380, 7, curve=.9); scuff = blur(scuff, 1.5) * sm(-.4, 1, fbm(N, seed + 8, 1, 60)); c *= (1 - .32 * scuff)[..., None]
    pol = fbm(N, seed + 9, 2.4, 1, 40); ro = np.clip(.50 + .085 * pol + .05 * tr + .05 * agg * .5 + .12 * sc + (cf.r - cf.r.mean()) * .5 - .14 * sp + .3 * gr + .1 * cr, .22, .9)
    return Tex(recolor(c, (.225, .213, .195), .7), h + g * .8, ro), dict(strength=.9, ao=.4)

def concrete_apron():
    N, T = 1024, 4.; seed = 505; r = np.random.default_rng(seed); q, h, ro, g = cement(N, seed); Y, X = np.mgrid[0:N, 0:N].astype(F); w = fbm(N, seed + 1, 1.8, 6)
    br = fbm(N, seed + 2, .7, 20, 500, ay=18); br = br + .4 * w; h = h * .5 + br * .20; c = q * np.exp(.04 * br)[..., None]  # broom finish
    st = synth(src('gr15'), N, 11, keep_low=.3); wear = sm(-.2, 1.4, fbm(N, seed + 3, 2.2, 2, 60)); c = mix(c, c * photo_ratio(st, .4) ** .7, wear * .75); h += (st.h - blur(st.h, 12)) * .16 * wear
    j = np.minimum(wbox(X, N, 0), wbox(Y, N, 0)) + w * .35; seal = 1 - sm(2.2, 3.2, j); h = h * (1 - seal) - seal * 1.8; c = mix(c, np.array([.13, .125, .12], F) * (1 + .3 * w)[..., None], seal); c *= (1 - .15 * np.exp(-j / 14))[..., None]
    cr = cracks(N, seed + 4, 2, 1.1, .3, .02); h -= cr * 1.6; c *= (1 - .55 * cr)[..., None]
    sm_ = lines(N, seed + 5, 26, 200, 1500, 16, ang=0, spread=.35, curve=.12); sm_ = blur(sm_, 5) * np.clip(.7 + .3 * br, 0, 1); c *= (1 - .42 * sm_)[..., None]
    oil = sm(1.5, 2.6, fbm(N, seed + 6, 2.2, 3, 60)); c *= np.dstack([1 - .45 * oil, 1 - .47 * oil, 1 - .5 * oil])
    return Tex(recolor(c, (.285, .268, .24), .75), h + g, np.clip(.85 + .04 * w - .25 * oil - .12 * sm_, .4, .97)), {}

def plaster():
    N = 1024; seed = 606; a = synth(src('plaster5'), N, seed, keep_low=.35, beta=5); b = synth(src('clay'), N, seed + 1, keep_low=.3, beta=5); m = sm(-1, 1, fbm(N, seed + 2, 2.3, 2, 20))
    c = mix(photo_ratio(a, .4), photo_ratio(b, .3), m * .5); L = np.exp(.03 * fbm(N, seed + 3, 2.4, 1, 40)); c = 1 + (c - 1) * .75; h = a.h * .45 + b.h * .4; tr = fbm(N, seed + 4, 2., 8, 120, ax=3); h = h - blur(h, 40) + tr * .16 + fbm(N, seed + 5, .7, 80) * .05
    cr = cracks(N, seed + 6, 4, .7, .05, .02); h -= cr * .9; c = c * L[..., None] * (1 - .35 * cr)[..., None]; dirt = sm(.6, 2.2, fbm(N, seed + 7, 2.3, 2, 100)); c *= np.dstack([1 - .10 * dirt, 1 - .13 * dirt, 1 - .18 * dirt])
    return Tex(recolor(c, (.60, .575, .52), .6), h, np.clip(.86 + .05 * tr + .03 * fbm(N, 3, 1.5, 4), .6, .97)), {}

# ---------------------------------------------------------------- Mars
def ripples(N, seed, waves, amp, ang=0.):
    """aeolian ripples: sharp asymmetric crests, defects and merging"""
    Y, X = np.mgrid[0:N, 0:N].astype(F) / N; w = fbm(N, seed, 2.9, 1, 9) * .021 + fbm(N, seed + 1, 2.2, 5, 40) * .0032
    ph = (Y + w) * waves + np.round(np.tan(ang) * waves) * X; f = ph % 1; prof = np.where(f < .72, f / .72, (1 - f) / .28); prof = blur(prof.astype(F) ** 1.25, N / waves * .035)
    a = sm(-1.3, .7, fbm(N, seed + 2, 2.6, 1, 7)); return prof * a * amp, a

SAND, DUST, DARK = (.300, .142, .068), (.41, .215, .112), (.075, .052, .042)
def mars_sand():
    N, T = 2048, 4.; px = N / T; seed = 707; s = synth(src('g54'), N, seed, keep_low=.25, beta=6); g16 = synth(src('g54'), N, seed + 1, keep_low=.2)
    q = photo_ratio(s, .35); h = (s.h - blur(s.h, 60)) * .75 + (g16.h - blur(g16.h, 40)) * .25
    rp, ra = ripples(N, seed + 2, 34, .0075 * px); h += rp
    hn = norm(blur(h, 3) - blur(h, 30)); grain = fbm(N, seed + 4, .35, 200); coarse = fbm(N, seed + 5, .8, 60, 500)
    c = q * SAND; crest = sm(.0, 1.6, hn) * (.35 + .65 * ra); c = mix(c, np.array([.235, .118, .062], F) * q, crest * .55)  # coarser darker grains ride the crests
    tro = sm(.2, 1.8, -hn); c = mix(c, np.array(DUST, F) * q, tro * .5)  # bright dust settles in troughs
    big = fbm(N, seed + 6, 2.5, 1, 14); c = mix(c, np.array(DUST, F) * q, sm(-.4, 1.8, big) * .42); c = mix(c, np.array([.21, .105, .058], F) * q, sm(.3, 2, -big) * .4)
    c *= np.exp(.085 * grain + .055 * coarse)[..., None]; sp = sm(2.35, 3.1, grain); c = mix(c, np.array(DARK, F), sp * .75); lt = sm(2.6, 3.4, -grain); c = mix(c, np.array([.5, .33, .22], F), lt * .6)
    h += grain * .055 + coarse * .09
    dens = sm(-.2, 1.2, fbm(N, seed + 7, 2.2, 2, 14)); P, M, I = pebbles(N, seed + 8, 5200, 1.1, 5, 3., .62, .3); P2, M2, I2 = pebbles(N, seed + 9, 210, 5, 17, 3., .55, .38)
    for p, m, i, k in ((P, M, I, dens), (P2, M2, I2, 1)):
        m = m * k; h = h + p * k + blur(m, 5) * .9 * (1 - m); col = mix(np.array([.085, .056, .043], F), np.array([.27, .135, .078], F), i ** 1.6) * (1 + .16 * coarse + .10 * grain)[..., None]
        top = sm(.3, 1, norm(p) * .3 + .25 * big) * .45; col = mix(col, np.array(SAND, F) * q, top); c = mix(c, col, m); c *= (1 - .28 * np.clip(blur(m, 2.5) - m, 0, 1))[..., None]
    return Tex(c, h, np.clip(.94 - .12 * M * dens - .1 * M2 + .02 * coarse, .7, 1)), dict(strength=1., qc=82, qn=88)
def mars_dust():
    N, T = 1024, 4.; seed = 808; s = synth(src('g54'), N, seed, keep_low=.2, beta=6); q = photo_ratio(s, .25); big = fbm(N, seed + 1, 2.7, 1, 20); f = fbm(N, seed + 2, 1.4, 20)
    q = 1 + (q - 1) * .6; c = np.array(DUST, F) * q * np.exp(.05 * big + .025 * f)[..., None]; rp, a = ripples(N, seed + 3, 22, 1.1); h = (s.h - blur(s.h, 40)) * .42 + f * .05 + rp
    c = mix(c, np.array(SAND, F) * q, sm(.6, 2.2, -big) * .45); P, M, I = pebbles(N, seed + 4, 420, .9, 3.2, 3, .5, .4); h += P; c = mix(c, np.array([.16, .085, .055], F) * (0.7 + .6 * I)[..., None], M * .7)
    return Tex(c, h, np.clip(.97 - .05 * M, .8, 1)), {}
def mars_gravel():
    N, T = 1024, 3.; seed = 909; a = synth(src('g110'), N, seed, keep_low=.2, beta=16, hw=2); b = synth(src('gr20'), N, seed + 1, keep_low=.2, beta=16, hw=2); g = fbm(N, seed + 2, .4, 150)
    big = sm(-.5, .7, fbm(N, seed + 3, 2.3, 2, 24) + .35 * norm(b.h - blur(b.h, 20))); h = mix(a.h - blur(a.h, 40), (b.h - blur(b.h, 40)) * .8, big); q = mix(photo_ratio(a, .4), photo_ratio(b, .5), big); q = np.clip(q, .12, 3) ** .85
    P, M, I = pebbles(N, seed + 4, 420, 3.5, 17, 2.9, .75, .28); h = np.where(M > .02, mix(h, blur(h, 6) + P * 1.1, M), h); q = mix(q, (.5 + .75 * I)[..., None] * (1 + .12 * fbm(N, 4, 1.4, 10))[..., None] * np.ones(3, F), M)
    lo = sm(-.5, 1.1, -norm(h - blur(h, 14))); c = recolor(q, (.205, .102, .058), .55); c = mix(c, np.array(SAND, F) * (1 + .1 * g)[..., None], lo * .72); up = sm(.3, 1.6, norm(blur(h, 4) - blur(h, 18))); c = mix(c, c * np.array([.72, .74, .8], F), up * .55); c = mix(c, np.array(DUST, F), .14)
    return Tex(c, h * .85 + g * .04, np.clip(.94 - .1 * M, .7, 1)), dict(ao=.7)
def mars_rock():
    N, T = 2048, 5.; seed = 1010; a = synth(src('rock23'), N, seed, K=5, beta=16, rot=False, hw=2, keep_low=.35); b = synth(src('rock20'), N, seed + 1, K=5, beta=10, rot=False, keep_low=.2); g = fbm(N, seed + 2, .7, 120)
    Y, X = np.mgrid[0:N, 0:N].astype(F) / N; w = fbm(N, seed + 3, 2.6, 1, 20) * .012; lay = np.sin((Y + w) * 6.2832 * 13 + 2 * fbm(N, seed + 4, 2.5, 1, 6)); bed = norm(lay + .6 * np.sin((Y + w * .7) * 6.2832 * 41))
    h = a.h - blur(a.h, 200) * .4 + (b.h - blur(b.h, 40)) * .3 + bed * 1.2 + g * .07; q = photo_ratio(a, .25) ** .9 * photo_ratio(b, .2) ** .45
    q = np.clip(q, .15, 3); c = recolor(q, (.200, .098, .058), .8); c = mix(c, c * np.array([1.18, 1.05, .9], F), sm(-.5, 1.5, bed) * .5); c = mix(c, c * np.array([.62, .72, .88], F), sm(.2, 1.6, fbm(N, seed + 5, 2.4, 2, 30)) * .55)  # desert varnish
    lo = sm(.0, 1.7, -norm(blur(h, 2) - blur(h, 26))); c = mix(c, np.array(DUST, F) * (1 + .08 * g)[..., None], lo * .62); c = mix(c, np.array(DUST, F), sm(.5, 2.3, fbm(N, seed + 6, 2.2, 3, 80)) * .3)
    P, M = pits(N, seed + 7, 1500, 1, 6, .6); k = sm(0, 1.2, fbm(N, seed + 8, 2, 3, 20)); h += P * k; c *= (1 - .35 * M * k)[..., None]
    return Tex(c, h * .95, np.clip(.90 + .04 * g - .08 * (1 - lo) * .5, .6, 1)), dict(ao=.65, ao_radii=(2, 7, 24), qc=82, qn=88)
def basalt():
    N, T = 2048, 5.; seed = 1111; a = synth(src('rock20'), N, seed, K=6, beta=12, keep_low=.25, hw=1.5); b = synth(src('rock2'), N, seed + 1, K=6, beta=8, keep_low=.3); r23 = synth(src('rock23'), N, seed + 2, K=5, beta=16, hw=2, keep_low=.1); g = fbm(N, seed + 3, .7, 120)
    dx, dy = fbm(N, seed + 4, 2.3, 2, 120) * .010, fbm(N, seed + 5, 2.3, 2, 120) * .010; e, i = edge_dist(N, pts(60, seed, 3), dx, dy); rr = np.random.default_rng(3); px, py = rr.normal(0, 1, 60)[i], rr.normal(0, 1, 60)[i]; Y, X = np.mgrid[0:N, 0:N].astype(F)
    e *= N; joint = np.exp(-e / 7); fac = rr.normal(0, 3.5, 60)[i] + blur((px * np.sin(X / N * 6.283 * 3) + py * np.cos(Y / N * 6.283 * 3)).astype(F), 2) * 4  # cooling joints break the wall in blocks
    h = (a.h - blur(a.h, 80)) * .7 + (b.h - blur(b.h, 60)) * .5 + (r23.h - blur(r23.h, 100)) * .45 + fac * sm(0, 30, e) - joint * 7 + g * .08
    P, M = pits(N, seed + 6, 9000, 1., 7, .75, 2.9); k = sm(-.3, 1.2, fbm(N, seed + 7, 2.2, 2, 20)); h += P * k  # vesicles
    q = np.clip(photo_ratio(a, .3) ** .6 * photo_ratio(b, .3) ** .6 * photo_ratio(r23, .3) ** .5, .2, 3); c = recolor(q, (.060, .052, .047), .7); c *= (1 - .55 * joint)[..., None] * (1 - .4 * M * k)[..., None] * np.exp(rr.normal(0, .12, 60)[i])[..., None]
    c = mix(c, np.array([.135, .066, .038], F) * (1 + .12 * g)[..., None], sm(.35, 2, fbm(N, seed + 8, 2.3, 2, 60) - .35 * norm(blur(h, 3) - blur(h, 30))) * .55)
    glaze = sm(.6, 1.9, fbm(N, seed + 9, 2.4, 2, 30)); return Tex(c, h, np.clip(.84 + .05 * g - .26 * glaze + .1 * M, .4, 1)), dict(ao=.65, ao_radii=(2, 7, 24), qc=82, qn=88)

def asphalt():
    N = 1024; seed = 1212; a = synth(src('asp'), N, seed, keep_low=.3, beta=8); b = synth(src('gr05'), N, seed + 1, keep_low=.2, beta=12); w = sm(-.3, 1.4, fbm(N, seed + 2, 2.3, 2, 40)); q = mix(photo_ratio(a, .3), photo_ratio(b, .4), w * .55); h = a.h * .8 + b.h * .35 * w; h -= blur(h, 30)
    cr = cracks(N, seed + 3, 3, 1.6, .3, .025); h -= cr * 2.2; c = recolor(q, (.066, .063, .059), .7) * (1 - .5 * cr)[..., None]; oil = sm(1.2, 2.4, fbm(N, seed + 4, 2.3, 2, 60)); c *= (1 - .4 * oil)[..., None]
    P, M, I = pebbles(N, seed + 6, 9000, 1.2, 4.2, 2.6, .22, .3); M *= sm(-1, .8, fbm(N, seed + 7, 2, 2, 60)); h += P * M; c = mix(c, np.array([.15, .145, .135], F) * (.45 + 1.1 * I ** 1.5)[..., None], M * .6)
    return Tex(c, h, np.clip(.9 + .04 * fbm(N, 2, 1.5, 4) - .22 * oil, .5, 1)), {}
def grass():
    N = 1024; seed = 1313; g1 = photo(*[EZ + f'cgbookcase.com/Grass_01/Grass_01_{s}.jpg' for s in ('Color', 'Normal')]); a = synth(g1, N, seed, keep_low=.15, beta=16, hw=2)
    big = fbm(N, seed + 1, 2.3, 1, 30); c = recolor(a.c, (.075, .108, .030), .9); c = mix(c, c * np.array([1.6, 1.15, .9], F), sm(.2, 1.8, big) * .5); c *= np.exp(.07 * fbm(N, 5, 1.8, 4))[..., None]
    return Tex(c, a.h - blur(a.h, 40), np.clip(.8 + .05 * big, .6, .95)), dict(ao=.8)
def soil():
    N = 1024; seed = 1414; a = synth(src('g08'), N, seed, keep_low=.25, beta=12, hw=1.5); b = synth(src('g110'), N, seed + 1, keep_low=.2, beta=14, hw=2); m = sm(.1, .7, fbm(N, seed + 2, 2.2, 2, 40)); q = mix(photo_ratio(a, .6), photo_ratio(b, .6), m); h = mix(a.h - blur(a.h, 40), b.h - blur(b.h, 40), m)
    return Tex(recolor(q, (.105, .064, .038), .7), h, np.clip(.94 - .06 * m, .7, 1)), dict(ao=.7)
def brick():
    N = 1024; B = ND + 'Configurator/Content/Room/Textures/Bricks059_1K-JPG/Bricks059_1K_'; t = fit(photo(B + 'Color.jpg', B + 'NormalDX.jpg', B + 'Roughness.jpg'), 1024); g = fbm(N, 1, 1., 60); s = runs(N, 4, 16, 4, 18, 100, 600); c = recolor(t.c, (.225, .098, .064), .85) * np.exp(.05 * g + .06 * fbm(N, 2, 2.4, 1, 30))[..., None]; c = mix(c, c * .6 + .12, s * .3)
    return Tex(c, t.h - blur(t.h, 60) + g * .08, np.clip(t.r * .5 + .45, .5, 1)), {}

def terrazzo():
    N = 1024; seed = 1515; r = np.random.default_rng(seed); g = fbm(N, seed, 1.6, 40); base = np.array([.50, .455, .385], F) * np.exp(.05 * g + .03 * fbm(N, 3, 2.4, 1, 20))[..., None]; chip = np.zeros((N, N), F); c = base
    pal = [(.62, .58, .52), (.30, .27, .24), (.36, .13, .085), (.085, .078, .072), (.50, .39, .27), (.70, .67, .62), (.21, .17, .14)]; pw = [.27, .2, .14, .12, .13, .08, .06]
    ma = photo(*[f'market/files/materials/marble/Marble006_1K_{s}.jpg' for s in ('Color', 'Normal')]); vein = norm(lum(ma.c))
    for n, gap, sd in ((1500, .0042, 1), (5200, .0016, 2), (15000, .0008, 3)):
        p = pts(n, seed + sd, 6); e, i = edge_dist(N, p, fbm(N, sd, 1.6, 8, 200) * .0009, fbm(N, sd + 9, 1.6, 8, 200) * .0009); keep = (r.random(n) < (.62, .45, .5)[sd - 1])[i]; gapv = (gap * r.uniform(.6, 2.6, n))[i]; m = sm(0, .0011, e - gapv) * keep * (1 - (chip > .02)); k = r.choice(len(pal), n, p=pw)[i]
        o = r.integers(0, N, (n, 2)); Y, X = np.mgrid[0:N, 0:N]; v = vein[(Y + o[i][..., 0]) % N, (X + o[i][..., 1]) % N]; col = np.array(pal, F)[k] * np.exp(r.normal(0, .16, n)[i] + .10 * np.clip(v, -2, 2) + .03 * g)[..., None]; c = mix(c, col, m); chip = np.maximum(chip, m)
    P, M = pits(N, seed + 5, 500, .7, 1.9, .4); c *= (1 - .45 * M * (1 - chip))[..., None]; sc = lines(N, seed + 6, 160, 10, 200, .8, curve=.4)
    h = chip * .16 + P * .5 * (1 - chip) - sc * .12 + g * .008; return Tex(c, h, np.clip(.20 + .06 * (1 - chip) + .035 * fbm(N, 9, 2.2, 1, 40) + .12 * sc + .3 * M, .1, .8)), dict(ao=.2, qc=88)
def marble(kind):
    N = 1024; m = photo(*[f'market/files/materials/marble/Marble006_1K_{s}.jpg' for s in ('Color', 'Normal', 'Roughness')]); L = lum(m.c); L = np.clip(L / np.percentile(L, 99.3), 0, 1) ** .55; g = fbm(N, 5, 1.7, 20); big = fbm(N, 6, 2.5, 1, 14); L2 = np.roll(L.T, (333, 210), (0, 1))
    if kind == 'red':
        # breccia: burgundy clasts in a darker matrix, healed by white calcite; the photographed veins run across it
        r = np.random.default_rng(12); dx, dy = fbm(N, 21, 2.3, 2, 200) * .016, fbm(N, 22, 2.3, 2, 200) * .016; e, i = edge_dist(N, pts(150, 23, 1), dx, dy); e2, i2 = edge_dist(N, pts(1300, 24, 1), dx * .6, dy * .6); e *= N; e2 *= N
        t = np.clip(.34 + .13 * big + .09 * g + r.normal(0, .17, 150)[i] + r.normal(0, .07, 1300)[i2] + .12 * fbm(N, 25, 1.9, 6, 300), 0, 1); c = mix(np.array([.052, .013, .013], F), np.array([.27, .068, .052], F), t); c = mix(c, np.array([.034, .013, .014], F), np.exp(-e / 9) * .75); c = mix(c, c * .55, np.exp(-e2 / 2.2) * .5)
        w = np.clip(1.6 + 2.6 * fbm(N, 26, 1.9, 3, 60), 0, 9); cal = np.exp(-(e / (w + .3)) ** 2) * sm(.0, 1.0, fbm(N, 27, 2.2, 2, 20)); fine = np.exp(-(e2 / .9) ** 2) * sm(.7, 1.7, fbm(N, 28, 2.2, 2, 30)); v = np.clip(cal + .55 * fine + .75 * blur(sm(.62, 1, L), .8) * sm(-.5, 1, big), 0, 1); c = mix(c, np.array([.56, .45, .40], F) * np.exp(.05 * g)[..., None], v * .88)
    else:
        t = np.clip(sm(.18, .85, blur(L, 1)) * .8 + .35 * sm(.2, 1, blur(L2, 5)) + .5 * sm(.1, .7, blur(L, 14)) * sm(-1, 1, big), 0, 1); c = mix(np.array([.70, .685, .655], F), np.array([.25, .255, .265], F), t * .8); c = mix(c, c * np.array([1, .93, .8], F), sm(.5, 2, big) * .35); c *= np.exp(.018 * g + .03 * blur(big, 3))[..., None]
    sc = lines(N, 8, 90, 10, 160, .7, curve=.3); return Tex(c, g * .006 - sc * .08, np.clip(.13 + .035 * fbm(N, 7, 2.2, 1, 30) + .14 * sc, .06, .6)), dict(ao=0, qc=88)
def marble_red(): return marble('red')
def marble_white(): return marble('white')
SLOTS = {k: globals()[k] for k in 'concrete_panel concrete_board concrete_worn concrete_floor concrete_apron plaster mars_sand mars_dust mars_gravel mars_rock basalt asphalt grass soil brick terrazzo marble_red marble_white'.split()}
