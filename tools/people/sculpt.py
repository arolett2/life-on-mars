"""Relief for skin and cloth, used by tex.py. Heights are in metres; every map is converted to a tangent-space normal with the mesh's own texel size.
face(): forehead, frown, crow's-feet, nasolabial and under-eye lines, skin grain.   cloth(): folds that belong at elbow, armpit, waist, crotch, knee and ankle,
sleeve and trouser seams with stitches, thickness where cloth ends on skin.   cavity(): integrates a normal map, returns how deep each texel lies."""
import json, struct, numpy as np
from PIL import Image, ImageDraw, ImageFilter
GLB = '/root/w/scratch/ppl/glb/'
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def fblur(a, r):   # float gaussian through the FFT, wraps
    n, m = a.shape; fy = np.fft.fftfreq(n)[:, None]; fx = np.fft.rfftfreq(m)[None]; return np.fft.irfft2(np.fft.rfft2(a) * np.exp(-2 * (np.pi * r) ** 2 * (fx * fx + fy * fy)), a.shape).astype('float32')
def noise(n, cells, seed, oct=4):
    r = np.random.default_rng(seed); o = np.zeros((n, n), np.float32); amp, tot = 1, 0
    for k in range(oct):
        c = cells * 2 ** k
        if c >= n: break
        o += amp * np.asarray(Image.fromarray(r.random((c, c)).astype('float32')).resize((n, n), Image.BICUBIC)); tot += amp; amp *= .5
    return (o / tot - .5) * 2
def cavity(nm, r=14):   # nm 0..1, green points down
    x, y, z = [nm[..., i] * 2 - 1 for i in range(3)]; z = np.maximum(z, .25); p, q = -x / z, -y / z; n, m = p.shape
    fy = np.fft.fftfreq(n)[:, None]; fx = np.fft.rfftfreq(m)[None]; d = (2 * np.pi) * (fx * fx + fy * fy); d[0, 0] = 1
    H = (-1j * fx * np.fft.rfft2(p) - 1j * fy * np.fft.rfft2(q)) / d; f2 = fx * fx + fy * fy; band = np.exp(-2 * (np.pi * .8) ** 2 * f2) - np.exp(-2 * (np.pi * r) ** 2 * f2)
    return np.fft.irfft2(H * band, p.shape).astype('float32')
def to_normal(nm, sx, sy):   # add slopes to a normal map
    x, y, z = nm[..., 0] * 2 - 1, nm[..., 1] * 2 - 1, np.maximum(nm[..., 2] * 2 - 1, .2); x = x / z - sx; y = y / z - sy; k = 1 / np.sqrt(x * x + y * y + 1); return np.stack([x * k, y * k, k], -1) * .5 + .5
def load_glb(pid, part):
    b = open(f'{GLB}{pid}.glb', 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); d = b[28 + n:]
    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; T = {5126: '<f4', 5123: '<u2', 5125: '<u4', 5121: 'u1'}[a['componentType']]; c = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]
        return np.frombuffer(d, T, a['count'] * c, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, c)
    ib = acc(j['skins'][0]['inverseBindMatrices']).reshape(-1, 4, 4); J = {j['nodes'][k]['name'].replace('Bip01 ', ''): np.linalg.inv(ib[i].T)[:3, 3] for i, k in enumerate(j['skins'][0]['joints'])}
    for m in j['meshes']:
        for q in m['primitives']:
            if j['materials'][q['material']]['name'] == part: return acc(q['attributes']['POSITION']), acc(q['attributes']['TEXCOORD_0']), acc(q['indices']).reshape(-1, 3).astype(int), J
def posmap(pid, n):   # bind-pose position of every texel, metres; NaN-free (spread outwards), and metres per texel in x and y
    P, uv, T, J = load_glb(pid, 'body'); N = 1024; M = np.zeros((N, N, 3), np.float32); W = np.zeros((N, N), bool)
    for t in T:
        a, b, c = uv[t] * N - .5; x0, x1 = int(max(0, np.floor(min(a[0], b[0], c[0])))), int(min(N - 1, np.ceil(max(a[0], b[0], c[0])))); y0, y1 = int(max(0, np.floor(min(a[1], b[1], c[1])))), int(min(N - 1, np.ceil(max(a[1], b[1], c[1]))))
        D = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
        if abs(D) < 1e-9 or x1 < x0 or y1 < y0: continue
        X, Y = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); w0 = ((b[1] - c[1]) * (X - c[0]) + (c[0] - b[0]) * (Y - c[1])) / D; w1 = ((c[1] - a[1]) * (X - c[0]) + (a[0] - c[0]) * (Y - c[1])) / D; w2 = 1 - w0 - w1
        k = (w0 > -.02) & (w1 > -.02) & (w2 > -.02); p = w0[..., None] * P[t[0]] + w1[..., None] * P[t[1]] + w2[..., None] * P[t[2]]; M[y0:y1 + 1, x0:x1 + 1][k] = p[k]; W[y0:y1 + 1, x0:x1 + 1] |= k
    inside = W.copy()
    for _ in range(6):   # spread over the gutters
        for ax, s in ((0, 1), (0, -1), (1, 1), (1, -1)): S, V = np.roll(M, s, ax), np.roll(W, s, ax); k = V & ~W; M[k] = S[k]; W |= k
    up = lambda a: np.asarray(Image.fromarray(a).resize((n, n), Image.BILINEAR)) if n != N else a
    gx = np.linalg.norm(np.roll(M, -1, 1) - M, axis=-1); gy = np.linalg.norm(np.roll(M, -1, 0) - M, axis=-1)
    good = inside & np.roll(inside, -1, 0) & np.roll(inside, -1, 1) & (gx < .02) & (gy < .02); med = [np.median(g[good]) for g in (gx, gy)]
    gx, gy = [np.clip(np.where(good, g, m), m * .35, m * 3) for g, m in zip((gx, gy), med)]
    k = N / n; return np.stack([up(M[..., i].copy()) for i in range(3)], -1), up(gx.astype('float32')) * k, up(gy.astype('float32')) * k, up(inside.astype('float32')), J

def fold(x, sharp=.55):   # one rounded ridge per unit, narrow valleys: how cloth stacks
    return np.abs(np.sin(np.pi * x)) ** sharp
def cloth(pid, a, nm, skin, fem, k=1., suit=False):
    n = a.shape[0]; P, gx, gy, ins, J = posmap(pid, n); x, y, z = P[..., 0], P[..., 1], P[..., 2]; s = sum(map(ord, pid)); N3 = lambda f, seed: _n3(P * f, seed + s)
    w1, w2 = N3(7, 1), N3(17, 2); h = np.zeros((n, n), np.float32); st = np.zeros((n, n), np.float32); hand = np.zeros((n, n), np.float32)
    for sd, sg in (('L', 1), ('R', -1)):
        A, B, C = [J[f'{sd} {q}'] for q in ('UpperArm', 'Forearm', 'Hand')]; H, K, F = [J[f'{sd} {q}'] for q in ('Thigh', 'Calf', 'Foot')]; side = sg * x > .0
        def along(p, q): d = q - p; L = np.linalg.norm(d); d = d / L; r = P - p; t = r @ d; o = r - t[..., None] * d; return t, o, L
        t, o, L = along(A, B); u, o2, L2 = along(B, C); r1, r2 = np.linalg.norm(o, axis=-1), np.linalg.norm(o2, axis=-1); arm = side & (r1 < .13) & (t > .0) & (sg * x > abs(A[0]) - .03); fore = side & (r2 < .11) & (u > -.02); inner = sm(-.05, .05, o2[..., 2])   # the crook of the elbow faces forward
        eb = np.where(t < L, t - L, u); ringn = N3(26, 3 + sg); lim = (arm | fore).astype('float32'); hand = np.maximum(hand, (side & (u > L2 - .004)).astype('float32'))
        h += lim * .0042 * np.exp(-(eb / .062) ** 2) * (.35 + .65 * inner) * fold(eb / .023 + w2 * .75 + o2[..., 1] * 9) * sm(-.55, .25, ringn)
        h += lim * .0026 * sm(-.09, .02, eb) * fold(eb / .052 + w1 * 1.4 + (o2[..., 0] * sg + o2[..., 1]) * 11) * sm(-.35, .45, w2) * sm(L2, L2 - .05, u)   # long spirals down the sleeve
        h += lim * .0030 * np.exp(-((u - L2 + .045) / .035) ** 2) * fold(u / .017 + w2 * .7) * sm(-.4, .3, ringn)   # stacked above the cuff
        q = A + np.array([-sg * .035, -.095, 0]); d = P - q; rr = np.linalg.norm(d, axis=-1); th = np.arctan2(d[..., 1], -sg * d[..., 0])   # armpit: folds fan out over chest and back
        h += side * .0046 * np.exp(-(rr / .105) ** 2) * fold(th * 1.9 + w1 * .35 + rr * 5) * sm(.012, .05, rr) * sm(-.7, .1, N3(9, 5))
        if not suit or True:
            st = np.maximum(st, _seam(t - .035 - .02 * (o @ np.array([0, 1, 0])) / .06, arm & (t < .12)))   # sleeve head
            st = np.maximum(st, _seam(u - L2 + .028, fore & (u > L2 - .06), .5))
        t, o, L = along(H, K); u, o2, L2 = along(K, F); leg = side & (y < H[1]) & (np.linalg.norm(o, axis=-1) < .16) & (y > F[1] - .01); lg = leg * sm(H[1] + .0, H[1] - .09, y); kn = np.where(t < L, t - L, u); back = sm(.03, -.05, z - K[2])
        h += lg * .0044 * np.exp(-(kn / .07) ** 2) * (.30 + .70 * back) * fold(kn / .027 + w2 * .7 + x * sg * 8) * sm(-.55, .25, N3(22, 7))
        h += lg * .0032 * fold((y + .9 * z * (1 if sg > 0 else .8)) / .060 + w1 * 1.3) * sm(-.25, .5, N3(6, 8)) * (.5 + .5 * sm(.25, .0, np.abs(kn)))
        h += lg * .0060 * np.exp(-((y - F[1] - .035) / .055) ** 2) * fold((y + .25 * z) / .026 + w2 * .8) * sm(-.6, .2, N3(18, 9))   # trouser break over the shoe
        d = P - np.array([0, H[1] - .055, .02]); rr = np.linalg.norm(d * np.array([1, 1, .6]), axis=-1); th = np.arctan2(d[..., 1], np.abs(d[..., 0])); h += lg * .0045 * np.exp(-(rr / .12) ** 2) * fold(th * 1.7 + w1 * .4) * sm(.015, .05, rr)
        st = np.maximum(st, _seam(z - (H[2] + (K[2] - H[2]) * np.clip(t / L, 0, 1)) + .004, leg & (sg * o[..., 0] > .02)))
    PY = J['Pelvis'][1]; SY = J['Spine1'][1]; torso = (np.abs(x) < .24) * sm(PY - .01, PY + .05, y) * sm(J['Spine2'][1] + .11, J['Spine2'][1] + .03, y); flank = sm(.05, .15, np.abs(x)); sg = np.sign(x)
    h += torso * .0050 * np.exp(-((y - (PY + SY) / 2 - .03) / .075) ** 2) * (.22 + .78 * flank) * fold((y + sg * z * .45 - np.abs(x) * .45) / .040 + w1 * 1.7 + w2 * .5) * sm(-.15, .55, N3(9, 11))   # cloth settles above the belt
    h += torso * .0026 * fold((np.abs(x) * .9 + y * .55) / .062 + w1 * 1.2) * sm(-.1, .55, N3(5, 12)) * sm(PY + .1, SY + .1, y)
    st = np.maximum(st, _seam(z + .012, (torso > .3) & (np.abs(x) > .10)))
    bare = np.maximum(skin, hand) > .5; c = 1 - fblur(bare.astype('float32'), 1.2); h = fblur(h * k, .8) * c * (ins > .2)
    mm = float(np.median(gx)); e1 = fblur(bare.astype('float32'), .0016 / mm); e2 = fblur(bare.astype('float32'), .0050 / mm); rim = (1 - e1) * .0016
    H_ = h + rim - st * .0005 * c
    dx = (np.roll(H_, -1, 1) - np.roll(H_, 1, 1)) / 2 / gx; dy = (np.roll(H_, -1, 0) - np.roll(H_, 1, 0)) / 2 / gy; lim = lambda q: np.clip(q * (ins > .5), -1.1, 1.1)
    nm = to_normal(nm, lim(dx), lim(dy))
    cav = np.clip((h - fblur(h, .010 / mm)) / .0030, -1, .7); a = a * (1 + .30 * np.where(cav < 0, cav, cav * .45))[..., None] * (1 - .15 * st * c)[..., None]
    q = np.stack([fblur(a[..., i], 2) - fblur(a[..., i], 9) for i in range(3)], -1); real = np.clip(fblur(sm(.03, .09, np.abs(q).sum(-1)), 5) * 1.6, 0, 1)   # only where the picture has an edge too
    lip = real * np.clip((1 - e2) * 2, 0, 1) * bare; a = a * (1 - .45 * lip[..., None] * np.array([.75, 1, 1]))   # the cloth's shadow on the skin beside it
    edge = real * c * np.clip(e2 * 2, 0, 1) * (1 - bare); a = a * (1 + .18 * edge * sm(.0, .5, e1))[..., None]
    print(' cloth', pid, 'mm/texel %.2f' % (mm * 1000), 'slope p95 %.2f' % np.percentile(np.hypot(dx, dy)[ins > .5], 95)); return np.clip(a, 0, 1), nm
def _seam(d, m, w=1.):   # groove and a row of stitches 4 mm beside it (d in metres)
    return m * (np.exp(-(d / .0011) ** 2) + .0) * w
def _n3(P, seed):   # cheap 3-D value noise, -1..1
    r = np.random.default_rng(seed).random((16, 16, 16)).astype('float32'); i = np.floor(P).astype(int); f = P - i; f = (f * f * (3 - 2 * f)).astype('float32'); o = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1): o = o + r[(i[..., 0] + a) % 16, (i[..., 1] + b) % 16, (i[..., 2] + c) % 16] * (f[..., 0] if a else 1 - f[..., 0]) * (f[..., 1] if b else 1 - f[..., 1]) * (f[..., 2] if c else 1 - f[..., 2])
    return o * 2 - 1

# --- faces. Lines are (points in u,v; width in u; depth 0..1); u .5 is the nose, eyes at .5 +- .0705, .2835
AGE = {'teo': 1., 'vera': .85, 'anton': .9, 'whitlock': .62, 'pavlenko': .50, 'marguerite': .50, 'lida': .34, 'citizen_01': .4, 'citizen_02': .8, 'citizen_03': .28, 'citizen_04': .7, 'citizen_05': .5, 'citizen_06': .55, 'citizen_07': .75, 'citizen_08': .85, 'crew_01': .7, 'crew_02': .4, 'crew_03': .8, 'crew_04': .55}
def lines(n, L, seed):   # soft-ended strokes -> depth map
    S = 2; out = np.zeros((n, n), np.float32); rng = np.random.default_rng(seed)
    for pts, w, dep in L:
        im = Image.new('L', (n, n), 0); d = ImageDraw.Draw(im); p = np.array(pts, float); t = np.linspace(0, 1, len(p)); q = np.linspace(0, 1, 60); c = np.stack([np.interp(q, t, p[:, i]) for i in (0, 1)], -1)
        for _ in range(3): c[1:-1] = (c[:-2] + 2 * c[1:-1] + c[2:]) / 4
        wob = np.interp(q, np.linspace(0, 1, 9), rng.normal(0, .0011, 9)); c[:, 1] += wob; amp = np.sin(np.pi * np.clip(q * .94 + .03, 0, 1)) ** .6 * np.interp(q, np.linspace(0, 1, 7), rng.uniform(.6, 1, 7))
        for i in range(59): r = w * n * (.45 + .55 * amp[i]) / 2; d.line([tuple(c[i] * n), tuple(c[i + 1] * n)], fill=int(255 * amp[i]), width=max(1, int(r)))
        r = w * n * .42; out = np.maximum(out, np.asarray(im.filter(ImageFilter.GaussianBlur(r)), np.float32) / 255 * dep * 1.7)
    return np.clip(out, 0, 1.3)
def face(pid, a, nm, skin, eye, fem):
    n = a.shape[0]; v, u = np.mgrid[0:n, 0:n].astype('float32') / n; seed = sum(map(ord, pid)) * 7; rng = np.random.default_rng(seed); k = AGE.get(pid, .5); fk = .62 if fem else .85; L = []; j = lambda s=.002: rng.normal(0, s)
    for i, y in enumerate((.158, .177, .197, .214)):   # forehead, broken lines that dip over the nose
        if i == 3 and k < .7: continue
        c, w = j(.012), .052 + .022 * rng.random(); L.append(([(.5 + c - w, y + .006 + j()), (.5 + c - w * .5, y - .003 + j()), (.5 + c, y + .004 + j()), (.5 + c + w * .5, y - .003 + j()), (.5 + c + w, y + .006 + j())], .0052, (.85 if i in (1, 2) else .6) * k))
    for s in (-1, 1):
        f = lambda *p: [(.5 + s * (x + j(.0008)), y + j(.0008)) for x, y in p]; g = rng.uniform(.8, 1.15)
        L.append((f((.012, .222), (.010, .238), (.014, .254)), .0040, .55 * k * g))                                        # frown
        L.append((f((.027, .350), (.041, .362), (.053, .383), (.059, .408), (.060, .424)), .0085, (.42 + .55 * k) * g))     # nasolabial
        L.append((f((.050, .428), (.056, .445), (.056, .468)), .0070, .75 * k * g))                                       # marionette
        L.append((f((.040, .297), (.055, .309), (.072, .313), (.090, .307), (.101, .296)), .0060, (.30 + .5 * k) * g))      # under the eye
        L.append((f((.046, .310), (.062, .324), (.082, .325), (.098, .315)), .0060, .55 * k * g))                          # bag
        L.append((f((.044, .272), (.060, .262), (.078, .261), (.096, .271)), .0045, .40 + .25 * k))                        # lid crease
        for (x1, y1) in ((.131, .268), (.134, .281), (.131, .295), (.124, .306)): L.append((f((.107, .2835 + (y1 - .2835) * .35), ((.107 + x1) / 2, .2835 + (y1 - .2835) * .75), (x1, y1)), .0036, .8 * k * g))   # crow's feet
    if k > .45:
        for y in (.565, .60): L.append(([(.36, y - .02), (.43, y + .004 + j()), (.5, y + .012), (.57, y + .004 + j()), (.64, y - .02)], .006, .7 * k))
    line = lines(n, L, seed) * skin * fk; grain = noise(n, 200, seed + 1, 3) * .5 + noise(n, 90, seed + 2, 3) * .5; meso = noise(n, 26, seed + 3, 3); mm = .55 / n
    lip = 1 - sm(.75, 1.15, np.hypot((u - .5) / .058, (v - .413) / .017)); cheek = sm(.05, .11, np.abs(u - .5)) * sm(.29, .34, v) * sm(.47, .42, v)
    cr = np.abs(noise(n, 130, seed + 4, 2)); leather = np.clip(1 - cr * 5, 0, 1)   # the fine net between pores
    h = -.00105 * fblur(line, .9) + .00016 * grain * (1 + .8 * cheek) * (.6 + .7 * k) + .00055 * meso * (.5 + k) - .00007 * leather * (1 - lip) - .00008 * lip * np.clip(np.sin((u - .5) * n * .30 + 2 * noise(n, 40, seed + 5, 2)), 0, 1)
    h = h * skin * (1 - eye); dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / 2 / mm; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / 2 / mm; nm = to_normal(nm, np.clip(dx, -.9, .9), np.clip(dy, -.9, .9))
    deep = fblur(line, 1.2); a = a * (1 - .24 * deep[..., None] * np.array([.75, 1.05, 1.1]))
    # colour that lives under the skin: flush, sallow patches, tired eyes, sun spots, shaved beard
    bl = noise(n, 14, seed + 6, 4); dark = pid in ('marguerite', 'citizen_05'); flush = np.clip(np.exp(-((np.abs(u - .5) - .085) / .038) ** 2 - ((v - .345) / .030) ** 2) + .9 * np.exp(-((u - .5) / .022) ** 2 - ((v - .335) / .022) ** 2) + .4 * np.exp(-((u - .5) / .05) ** 2 - ((v - .47) / .02) ** 2), 0, 1) * (.75 + .5 * bl); m = skin * (1 - eye)
    f = (.18 if dark else .26 if fem else .36) * flush * m; a = a * (1 + f[..., None] * np.array([.07, -.17, -.15])); q = (bl * .5 + noise(n, 48, seed + 7, 3) * .5) * m; a = a * (1 + q[..., None] * np.array([.02, .035, .045]))
    tired = np.exp(-((np.abs(u - .5) - .066) / .036) ** 2 - ((v - .306) / .013) ** 2) * m * (.25 + .4 * k); a = a * (1 - tired[..., None] * np.array([.17, .23, .16])); sock = np.exp(-((np.abs(u - .5) - .046) / .014) ** 2 - ((v - .272) / .016) ** 2) * m; a = a * (1 - .10 * sock[..., None] * np.array([.8, 1, 1]))
    spots = Image.new('L', (n, n), 0); d = ImageDraw.Draw(spots)
    for _ in range(int(10 + 240 * k * k)): x, y, r = rng.uniform(.28, .72), rng.uniform(.14, .60), rng.exponential(.0010) + .0006; d.ellipse([(x - r) * n, (y - r) * n, (x + r) * n, (y + r) * n], fill=int(rng.uniform(40, 150)))
    sp = np.asarray(spots.filter(ImageFilter.GaussianBlur(n / 1500)), np.float32) / 255 * m; a = a * (1 - sp[..., None] * np.array([.28, .42, .48]))
    if not fem and pid != 'anton':
        bd = sm(.355, .41, v + .20 * np.maximum(0, np.abs(u - .5) - .07)) * sm(.56, .50, v) * sm(.215, .17, np.abs(u - .5)) * (1 - lip) * m; bd = np.maximum(bd, np.exp(-((u - .5) / .045) ** 2 - ((v - .385) / .012) ** 2) * m); dots = np.clip(np.random.default_rng(seed).normal(.12, .42, (n, n)).astype('float32'), 0, 1); b = bd * {'teo': .5, 'whitlock': .75, 'pavlenko': .9}.get(pid, .8)
        a = a * (1 - b[..., None] * (.10 + .26 * dots[..., None]) * np.array([1.1, .95, .8])); 
    for s in (-1, 1):   # lash line: dark along the upper lid's edge, wet pink below
        ex, ey = (u - .5 - s * .0705) / .0285, (v - .2835) / .0165; r = np.hypot(ex, ey); up = np.exp(-((r - 1.03) / .13) ** 2) * sm(.25, -.2, ey) * m; a = a * (1 - (.72 if fem else .55) * up)[..., None]; lo = np.exp(-((r - 1.10) / .10) ** 2) * sm(-.1, .35, ey) * m; a = a * (1 - .22 * lo)[..., None]
    rough = .20 * deep + .07 * bl + .09 * np.clip(grain, -1, 1) - .05 * flush
    return np.clip(a, 0, 1), nm, rough * m
