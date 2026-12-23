"""Tileable texture toolkit. All images are float32, linear light, periodic. Heights are in OUTPUT PIXELS
(so slope = pixel gradient), which keeps photo normals correct at any size."""
import os, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
SRC = '/root/w/src/materials'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'tex')
F = np.float32

def s2l(x): return np.where(x <= .04045, x / 12.92, ((x + .055) / 1.055) ** 2.4).astype(F)
def l2s(x): x = np.clip(x, 0, 1); return np.where(x <= .0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - .055).astype(F)
def lum(c): return c @ np.array([.2126, .7152, .0722], F)
def sm(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return (t * t * (3 - 2 * t)).astype(F)
def mix(a, b, t):
    if np.ndim(t) == 2 and (np.ndim(a) in (1, 3) or np.ndim(b) in (1, 3)): t = t[..., None]
    return (a * (1 - t) + b * t).astype(F)
def rgb(*c): return np.array(c, F)
def hexc(h): return s2l(np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)], F))
def blur(x, s): return ndi.gaussian_filter(x, (s, s, 0) if x.ndim == 3 else s, mode='wrap')
def norm(x): return ((x - x.mean()) / (x.std() + 1e-9)).astype(F)

def fbm(N, seed, beta=2.0, lo=1, hi=None, ax=1.0, ay=1.0):
    """Spectral noise, unit std. ax/ay > 1 stretch along x / y. lo/hi: frequency band in cycles per tile."""
    r = np.random.default_rng(seed); hi = hi or N / 2
    f = np.fft.fft2(r.standard_normal((N, N), dtype=F))
    k = np.fft.fftfreq(N, 1 / N); K = np.hypot(k[None] * ax, k[:, None] * ay); K[0, 0] = 1
    f *= K ** (-beta / 2) * (1 / (1 + (lo / K) ** 8)) * (1 / (1 + (K / hi) ** 8)); f[0, 0] = 0
    return norm(np.fft.ifft2(f).real)

def warp(x, dx, dy, order=1):
    N, M = x.shape[:2]; Y, X = np.mgrid[0:N, 0:M].astype(F)
    c = [Y + dy, X + dx]
    if x.ndim == 2: return ndi.map_coordinates(x, c, order=order, mode='grid-wrap').astype(F)
    return np.stack([ndi.map_coordinates(x[..., i], c, order=order, mode='grid-wrap') for i in range(x.shape[2])], -1).astype(F)

def pts(n, seed, relax=4):
    r = np.random.default_rng(seed); p = r.random((n, 2))
    for _ in range(relax):  # push neighbours apart
        t = cKDTree(p, boxsize=1); d, i = t.query(p, k=2); v = p - p[i[:, 1]]; v -= np.round(v)
        m = .55 / np.sqrt(n); s = np.clip((m - d[:, 1:]) / m, 0, 1); p = (p + v / (d[:, 1:] + 1e-9) * s * m * .5) % 1
    return p
def voronoi(N, p, dx=0, dy=0, k=2, aspect=(1, 1)):
    """F1, F2 in units of tile, id. dx,dy: domain warp in tile units."""
    g = (np.arange(N) + .5) / N; X, Y = np.meshgrid(g, g)
    q = np.stack([(X + dx) % 1, (Y + dy) % 1], -1).reshape(-1, 2)
    d, i = cKDTree(p, boxsize=1).query(q, k=k, workers=2)
    return d.reshape(N, N, k).astype(F), i.reshape(N, N, k)
def edge_dist(N, p, dx=0, dy=0):
    """exact distance to the voronoi edge (tile units) and cell id"""
    g = (np.arange(N) + .5) / N; X, Y = np.meshgrid(g, g)
    q = np.stack([(X + dx) % 1, (Y + dy) % 1], -1).reshape(-1, 2)
    _, i = cKDTree(p, boxsize=1).query(q, k=5, workers=2)
    a = p[i] - q[:, None]; a -= np.round(a)
    best = np.full(len(q), 9.)
    for j in range(1, 5):
        d = a[:, j] - a[:, 0]; L = np.linalg.norm(d, axis=1) + 1e-9
        best = np.minimum(best, ((a[:, j] + a[:, 0]) * .5 * d).sum(1) / L)
    return best.reshape(N, N).astype(F), i[:, 0].reshape(N, N)

def grad(h): return (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * .5, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * .5
def integrate(gx, gy):
    N, M = gx.shape; kx = 2 * np.pi * np.fft.fftfreq(M)[None]; ky = 2 * np.pi * np.fft.fftfreq(N)[:, None]
    X, Y = np.fft.fft2(gx), np.fft.fft2(gy); D = kx ** 2 + ky ** 2; D[0, 0] = 1e9; lp = 1 / (1 + (D / 2.4 ** 2) ** 5)
    return np.fft.ifft2((-1j * kx * X - 1j * ky * Y) / D * lp).real.astype(F)
def load(path, mode='RGB'):
    im = Image.open(path if path[0] == '/' else os.path.join(SRC, path)); a = np.asarray(im.convert(mode), F) / 255
    return a
def height_from_normal(path, size=None):
    im = Image.open(os.path.join(SRC, path)).convert('RGB')
    if size: im = im.resize((size, size), Image.LANCZOS)
    n = np.asarray(im, F) / 255 * 2 - 1
    z = np.clip(n[..., 2], .2, 1); sx, sy = -n[..., 0] / z, n[..., 1] / z  # GL: +y up = -row
    sx -= sx.mean(); sy -= sy.mean()
    best = None
    for s in (1, -1):  # DX or GL: the right one is curl free
        h = integrate(sx, s * sy); a, b = grad(h); e = ((a - sx) ** 2 + (b - s * sy) ** 2).mean()
        if best is None or e < best[0]: best = (e, h, s)
    return best[1]

class Tex:
    """bundle: c (linear rgb), h (px), r (rough), m (metal)"""
    def __init__(s, c, h, r, m=0.):
        N = h.shape[0]; s.N = N; s.h = h.astype(F)
        s.c = np.broadcast_to(np.asarray(c, F), (N, N, 3)).copy(); s.r = np.broadcast_to(np.asarray(r, F), (N, N)).copy(); s.m = np.broadcast_to(np.asarray(m, F), (N, N)).copy()

def photo(c, n=None, r=None, size=None, orm=False, rough=.8, hscale=1.):
    """load a CC0 photo set as Tex"""
    im = Image.open(os.path.join(SRC, c)).convert('RGB'); size = size or min(im.size)
    im = im.resize((size, size), Image.LANCZOS); col = s2l(np.asarray(im, F) / 255)
    src_n = Image.open(os.path.join(SRC, n)).size[0] if n else size
    h = height_from_normal(n, size) * hscale if n else np.zeros((size, size), F)
    if r:
        R = np.asarray(Image.open(os.path.join(SRC, r)).convert('RGB').resize((size, size), Image.LANCZOS), F) / 255
        R = R[..., 1]
    else: R = rough
    return Tex(col, h, R)

def fit(t, size):
    """resample a periodic Tex"""
    if size == t.N: return t
    def rs(a): return np.asarray(Image.fromarray(np.tile(a, (3, 3))[t.N // 2:t.N * 5 // 2, t.N // 2:t.N * 5 // 2].astype(F), 'F').resize((size * 2, size * 2), Image.LANCZOS), F)[size // 2:size * 3 // 2, size // 2:size * 3 // 2]
    return Tex(np.clip(np.stack([rs(t.c[..., i]) for i in range(3)], -1), 0, None), rs(t.h) * (size / t.N), rs(t.r), rs(t.m))

def synth(t, N, seed, K=6, beta=9., rot=True, flip=True, cells=3, hw=.5, keep_low=0.):
    """Grow a bigger tile from a periodic photo: K randomly shifted/turned copies chosen by sharp noise + height.
    N must be a multiple of t.N. keep_low removes part of the photo's low frequency blotches to stop repeats."""
    rg = np.random.default_rng(seed); n = N // t.N; assert n * t.N == N
    st = np.dstack([t.c, t.h, t.r, t.m, t.h * 0])
    if keep_low < 1:
        lowc = blur(t.c, t.N / 10); st[..., :3] *= (t.c.mean((0, 1)) / np.maximum(lowc, 1e-4)) ** (1 - keep_low)
        st[..., 3] -= blur(t.h, t.N / 6) * (1 - keep_low)
    hn = norm(st[..., 3]) if t.h.std() > 1e-6 else st[..., 3] * 0
    k_ = 2j * np.pi * np.fft.fftfreq(t.N); H = np.fft.fft2(st[..., 3])   # blend slopes, not heights: no ridges along the seams
    st[..., 3], st[..., 6] = np.fft.ifft2(H * k_[None]).real, np.fft.ifft2(H * k_[:, None]).real
    num = 0; den = 0
    for k in range(K):
        s, hh = st, hn
        if flip and rg.random() < .5: s, hh = s[:, ::-1].copy(), hh[:, ::-1]; s[..., 3] *= -1
        if rot:
            q = int(rg.integers(4)); hh = np.rot90(hh, q)
            for _ in range(q): s = np.rot90(s).copy(); gx = s[..., 3].copy(); s[..., 3] = s[..., 6]; s[..., 6] = -gx
        o = tuple(rg.integers(0, t.N, 2)); s = np.roll(s, o, (0, 1)); hh = np.roll(hh, o, (0, 1))
        w = np.exp(np.clip(beta * (fbm(N, seed * 31 + k, 2.5, cells * .5, cells * 6) + hw * np.tile(hh, (n, n)) * .25), -40, 40)).astype(F)
        num = num + np.tile(s, (n, n, 1)) * w[..., None]; den = den + w
    st = num / den[..., None]
    return Tex(st[..., :3], integrate(st[..., 3], st[..., 6]), st[..., 4], st[..., 5])

def recolor(c, target, chroma=.5, contrast=1., eps=1e-4):
    """photo variation (relative to its own mean) applied to a target albedo"""
    m = c.reshape(-1, 3).mean(0); q = np.maximum(c / m, eps); L = np.maximum(lum(c) / lum(m), eps)[..., None]
    q = L * (q / L) ** chroma; q = q ** contrast; q /= q.reshape(-1, 3).mean(0)
    return (q * np.asarray(target, F)).astype(F)

def ao_from_h(h, radii=(2, 6, 18), k=.55):
    a = np.ones_like(h)
    for s in radii: a *= np.exp(-k * np.clip((blur(h, s) - h) / s, 0, 3))
    return a.astype(F)

def stamp(N, items, fn):
    """call fn(U, V, item) -> writes; items: list of (x,y,r,...) px. Returns generator of (iy, ix, dx, dy, item)"""
    for it in items:
        x, y, r = it[:3]; R = int(np.ceil(r)) + 2; ix = np.arange(int(x) - R, int(x) + R + 1); iy = np.arange(int(y) - R, int(y) + R + 1)
        dx, dy = np.meshgrid(ix - x, iy - y); fn(np.ix_(iy % N, ix % N), dx.astype(F), dy.astype(F), it)

def pebbles(N, seed, n, rmin, rmax, power=2.5, flat=.6, bury=.35, angular=.25):
    """half buried stones: returns height (px), mask, random id value"""
    r = np.random.default_rng(seed); u = r.random(n)
    rad = (rmin ** (1 - power) + u * (rmax ** (1 - power) - rmin ** (1 - power))) ** (1 / (1 - power))
    H = np.zeros((N, N), F); M = np.zeros((N, N), F); I = np.zeros((N, N), F)
    its = [(r.random() * N, r.random() * N, a * 1.7, a) for a in np.sort(rad)]
    def f(ix, dx, dy, it):
        a = it[3]; th = r.random() * 6.283; e = r.uniform(.62, 1.); c, s = np.cos(th), np.sin(th)
        x = (dx * c + dy * s) / a; y = (-dx * s + dy * c) / (a * e); d = np.hypot(x, y)
        ang = np.arctan2(y, x); k = 1
        for j in (2, 3, 5): k = k + angular * r.normal() * .32 * np.cos(j * ang + r.random() * 6.283)
        for _ in range(4):  # facets
            t = r.random() * 6.283; d = np.maximum(d, (x * np.cos(t) + y * np.sin(t)) * r.uniform(1.05, 1.35))
        d = d / np.clip(k, .5, 1.6); dome = np.sqrt(np.clip(1 - d ** 2.6, 0, 1)); hh = (np.minimum(dome, r.uniform(.72, 1)) - bury) * a * flat
        w = sm(0, .12, dome - bury); up = hh > H[ix]
        H[ix] = np.where((w > 0) & up, np.maximum(hh, 0), H[ix]); M[ix] = np.where((w > 0) & up, w, M[ix]); I[ix] = np.where((w > 0) & up, r.random(), I[ix])
    stamp(N, its, f); return H, M, I

def pits(N, seed, n, rmin, rmax, depth=.6, power=2.6):
    """air bubbles (bugholes): negative height, mask"""
    r = np.random.default_rng(seed); u = r.random(n)
    rad = (rmin ** (1 - power) + u * (rmax ** (1 - power) - rmin ** (1 - power))) ** (1 / (1 - power)); H = np.zeros((N, N), F)
    def f(ix, dx, dy, it):
        a = it[3]; th = r.random() * 6.283; e = r.uniform(.5, 1); c, s = np.cos(th), np.sin(th)
        d = np.hypot((dx * c + dy * s) / a, (-dx * s + dy * c) / (a * e)); d = d * (1 + .18 * np.cos(3 * np.arctan2(dy, dx) + th))
        H[ix] = np.minimum(H[ix], -np.sqrt(np.clip(1 - d * d, 0, 1)) * a * depth)
    stamp(N, [(r.random() * N, r.random() * N, a * 1.5, a) for a in rad], f)
    return H, sm(0, .5, -H)

def lines(N, seed, n, lmin, lmax, width=1., ang=None, spread=6.3, curve=.15, ss=2, fade=True):
    """scratches; returns 0..1 mask (max blended)"""
    r = np.random.default_rng(seed); S = N * ss; im = Image.new('L', (S, S)); d = ImageDraw.Draw(im)
    for _ in range(n):
        x, y = r.random(2) * S; L = r.uniform(0, 1) ** 2 * (lmax - lmin) + lmin; a = (ang or 0) + r.uniform(-.5, .5) * spread; v = int(r.uniform(.15, 1) ** 1.5 * 255)
        k = r.normal() * curve; n_ = 12; p = [(x, y)]
        for i in range(n_): a += k / n_; p.append((p[-1][0] + np.cos(a) * L * ss / n_, p[-1][1] + np.sin(a) * L * ss / n_))
        w = max(1, int(round(width * ss * r.uniform(.5, 1.2))))
        x0, x1 = min(q[0] for q in p), max(q[0] for q in p); y0, y1 = min(q[1] for q in p), max(q[1] for q in p)
        for ox in (-S, 0, S):
            for oy in (-S, 0, S):
                if x1 + ox < -9 or x0 + ox > S + 9 or y1 + oy < -9 or y0 + oy > S + 9: continue
                d.line([(q[0] + ox, q[1] + oy) for q in p], fill=v, width=w)
    return np.asarray(im.resize((N, N), Image.BOX), F) / 255

def cracks(N, seed, cells=5, width=1.2, amount=.4, rough=.012):
    """wandering hairline cracks, broken up by a mask: 0..1"""
    dx, dy = fbm(N, seed, 1.9, 2, 300) * rough, fbm(N, seed + 1, 1.9, 2, 300) * rough
    e, _ = edge_dist(N, pts(max(cells * cells, 7), seed, 1), dx, dy); e *= N
    m = sm(1 - amount * 2, 1.4 - amount * 2, fbm(N, seed + 2, 2.5, 1, 6)); w = width * (.5 + .5 * sm(-1, 1.5, fbm(N, seed + 3, 2, 3, 40)))
    return (np.clip(1.2 - e / w, 0, 1) * m).astype(F)

def wbox(x, period, half):
    """distance to the nearest multiple of period (periodic)"""
    return np.abs((x + period / 2) % period - period / 2)

def normal_map(h, strength=1.):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * .5 * strength; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * .5 * strength
    n = np.dstack([-gx, gy, np.ones_like(h)]); return n / np.linalg.norm(n, axis=2, keepdims=True)

def save(name, t, strength=1., ao=.55, ao_radii=(2, 6, 18), qc=84, qn=90, qo=78, ao_in_c=.35, dither=True):
    os.makedirs(OUT, exist_ok=True); r = np.random.default_rng(1)
    A = ao_from_h(t.h, ao_radii, ao); c = t.c * (A ** ao_in_c)[..., None]
    def im8(x): return Image.fromarray(np.clip(x * 255 + (r.random(x.shape, dtype=F) if dither else .5), 0, 255).astype(np.uint8))
    im8(l2s(c)).save(f'{OUT}/{name}_c.webp', quality=qc, method=6, use_sharp_yuv=True)
    im8(normal_map(t.h, strength) * .5 + .5).save(f'{OUT}/{name}_n.webp', quality=qn, method=6, use_sharp_yuv=True)
    im8(np.dstack([A, np.clip(t.r, .03, 1), np.clip(t.m, 0, 1)])).save(f'{OUT}/{name}_orm.webp', quality=qo, method=6)
    kb = [os.path.getsize(f'{OUT}/{name}_{s}.webp') // 1024 for s in ('c', 'n', 'orm')]
    m = c.reshape(-1, 3).mean(0); sl = np.hypot(*grad(t.h)) * strength
    print(f'{name:16s} {t.N} kb {kb} mean {m.round(3)} lum {lum(m):.3f} rough {t.r.mean():.2f} metal {t.m.mean():.2f} slope {sl.mean():.3f}', flush=True)
    return dict(color=[round(float(v), 4) for v in m], rough=round(float(t.r.mean()), 3), metal=round(float(t.m.mean()), 3))
