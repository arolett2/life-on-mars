"""Repaints and repacks the Rocketbox textures.  python3 tools/people/tex.py [id ...]
Per part: <part>_c.webp colour, <part>_n.webp normal, <part>_o.webp  R = skin mask, G = roughness, B = metalness."""
import sys, os, glob, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import sculpt
SRC, OUT = '/root/w/src/people/', '/root/w/scratch/ppl/tex/'
CAST = dict(l.split() for l in open(SRC + 'cast.txt'))
MAIN = {'teo', 'marguerite', 'pavlenko', 'lida', 'whitlock', 'anton', 'vera'}
FEM = lambda n: 'Female' in n
FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSansCondensed-Bold.ttf'
if not os.path.exists(FONT): FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
lum = lambda a: a @ np.array([.299, .587, .114], np.float32)
def load(p, mode='RGB'): return np.asarray(Image.open(p).convert(mode), np.float32) / 255
def blur(m, r): return np.asarray(Image.fromarray((np.clip(m, 0, 1) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(r)), np.float32) / 255
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def hsv(a):
    mx, mn = a.max(-1), a.min(-1); d = mx - mn + 1e-6; r, g, b = a[..., 0], a[..., 1], a[..., 2]
    h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
    return h, d / (mx + 1e-6), mx
def noise(n, cells, seed):
    r = np.random.default_rng(seed); o = np.zeros((n, n), np.float32); amp = 1; tot = 0
    for k in range(5):
        c = cells * 2 ** k
        if c >= n: break
        o += amp * np.asarray(Image.fromarray(r.random((c, c)).astype('float32')).resize((n, n), Image.BICUBIC)); tot += amp; amp *= .55
    return o / tot
def huemask(a, h0, h1, smin=.25, vmin=.05):
    h, s, v = hsv(a); return blur(((h > h0) & (h < h1) & (s > smin) & (v > vmin)).astype('float32'), 1.2)
def recolor(a, m, rgb, gamma=1., keep=.12):   # rgb = the new mean colour (sRGB 0..1)
    L = lum(a); mean = (L * m).sum() / (m.sum() + 1e-6); t = np.array(rgb, np.float32) * ((L / mean) ** gamma)[..., None]
    t = t * (1 - keep) + a * keep; return a * (1 - m[..., None]) + np.clip(t, 0, 1) * m[..., None]

# --- original insignia -------------------------------------------------
def patch(kind, S=256, bg=(24, 34, 58), fg=(214, 190, 128), text=None):
    k = 4; s = S * k; im = Image.new('RGBA', (s, s), (0, 0, 0, 0)); d = ImageDraw.Draw(im); c = s / 2
    d.ellipse((4, 4, s - 4, s - 4), fill=fg + (255,)); d.ellipse((s * .035, s * .035, s * .965, s * .965), fill=bg + (255,))
    w = int(s * .022)
    if kind == 'line':   # meridian arc and star
        for q in (.10, .27, .44): d.ellipse((c - s * (.40 - q * .55), s * .1, c + s * (.40 - q * .55), s * .9), outline=fg + (255,), width=w)
        d.line((s * .1, c, s * .9, c), fill=fg + (255,), width=w); d.arc((-s * .1, s * .22, s * 1.1, s * 1.42), 200, 340, fill=(188, 62, 44, 255), width=int(s * .05))
        p = [(c + np.cos(i * np.pi / 4 - np.pi / 2) * s * (.17 if i % 2 == 0 else .05), s * .31 + np.sin(i * np.pi / 4 - np.pi / 2) * s * (.17 if i % 2 == 0 else .05)) for i in range(8)]; d.polygon(p, fill=(240, 232, 214, 255))
    else:                # rising sun over a crater rim
        for i in range(-5, 6):
            a = i * .27 - np.pi / 2; d.line((c + np.cos(a) * s * .22, s * .56 + np.sin(a) * s * .22, c + np.cos(a) * s * .38, s * .56 + np.sin(a) * s * .38), fill=fg + (255,), width=int(s * .026))
        d.pieslice((c - s * .17, s * .39, c + s * .17, s * .73), 180, 360, fill=(206, 74, 44, 255))
        d.ellipse((s * .14, s * .56, s * .86, s * .72), fill=bg + (255,), outline=fg + (255,), width=w); d.arc((s * .24, s * .59, s * .76, s * .68), 0, 360, fill=fg + (255,), width=w)
    im = im.resize((S, S), Image.LANCZOS); r = np.random.default_rng(3); n = np.asarray(im, np.float32).copy()
    yy = np.arange(S)[:, None]; n[..., :3] *= (.9 + .1 * np.sin(yy * 1.9 + np.arange(S)[None] * .3))[..., None] * (1 + .1 * (r.random((S, S, 1)) - .5)); return Image.fromarray(np.clip(n, 0, 255).astype('uint8'))
def tape(text, w, h, bg=(30, 36, 44), fg=(205, 200, 180)):
    im = Image.new('RGBA', (w * 4, h * 4), bg + (255,)); d = ImageDraw.Draw(im); f = ImageFont.truetype(FONT, int(h * 2.6)); b = d.textbbox((0, 0), text, font=f)
    d.text(((w * 4 - b[2] - b[0]) / 2, (h * 4 - b[3] - b[1]) / 2), text, font=f, fill=fg + (255,)); d.rectangle((3, 3, w * 4 - 4, h * 4 - 4), outline=tuple(int(x * .6) for x in fg) + (255,), width=3); return im.resize((w, h), Image.LANCZOS)
def put(a, im, u, v, rot=0):
    I = Image.fromarray((np.clip(a, 0, 1) * 255).astype('uint8')); im = im.rotate(rot, expand=True, resample=Image.BICUBIC); I.paste(im, (int(u * I.width - im.width / 2), int(v * I.height - im.height / 2)), im); return np.asarray(I, np.float32) / 255
def cover(a, u0, v0, u1, v1, frm):   # clone a plain piece of cloth over real lettering
    n = a.shape[0]; x0, x1, y0, y1 = [int(q * n) for q in (u0, u1, v0, v1)]; dx, dy = int(frm[0] * n), int(frm[1] * n)
    m = np.zeros((n, n), np.float32); m[y0:y1, x0:x1] = 1; m = blur(m, 3)[..., None]; return a * (1 - m) + np.roll(a, (-dy, -dx), (0, 1)) * m

# --- per part ----------------------------------------------------------
def head_masks(a, fem, pid=None):
    n = a.shape[0]; v, u = np.mgrid[0:n, 0:n].astype('float32') / n
    ref = np.median(a[int(.33 * n):int(.38 * n), int(.40 * n):int(.44 * n)].reshape(-1, 3), 0); rl = lum(ref); L = lum(a)
    chroma = np.abs(a / (L[..., None] + .03) - ref / (rl + .03)).sum(-1); d = chroma * 1.1 + np.maximum(0, rl * .55 - L) * 5 + np.maximum(0, L - rl * 1.6) * 3
    face = 1 - smooth(.85, 1.15, np.hypot((u - .5) / (.19 if fem else .21), (v - .33) / .22)); low = smooth(.40, .47, v) * (1 - smooth(.86, .9, v))
    skin = blur(1 - smooth(.30, .62, d), 3); skin = np.maximum(skin * np.clip(face + low + smooth(.23, .3, v) * .9, 0, 1), face * (1 - smooth(.9, 1.3, d)))
    skin[((u < .20) & (v > .585)) | ((u < .36) & (v > .82))] = 0; blond = {'vera': (.29, .515), 'lida': (.30, .42), 'crew_02': (.30, .42), 'citizen_03': (.36, .30)}.get(pid)
    if pid == 'vera': skin[((u > .705) & (v < .335)) | (v < .135 - .25 * np.abs(u - .48)) | ((u < .27) & (v < .30))] = 0
    if blond: skin[(np.abs(u - .5) > blond[0]) & (v < blond[1])] = 0
    if v is not None: skin[(v > .64) & (np.abs(u - .5) > .54 * (1 - (v - .53) / .36))] = 0
    eye = 1 - smooth(.95, 1.05, np.hypot((u - .263) / .085, (v - .932) / .095)); mouth = ((u < .20) & (v > .585)).astype('float32') * (1 - eye)
    skin[(v > .67) & (u > .66)] = 0
    return u, v, blur(skin, 7), eye, mouth
IRIS = {'teo': (.36, .43, .50), 'vera': (.40, .44, .42), 'lida': (.35, .42, .43), 'anton': (.33, .25, .16), 'pavlenko': (.33, .42, .44), 'whitlock': (.34, .33, .27), 'marguerite': (.24, .15, .09), 'citizen_05': (.22, .13, .08)}
def draw_eye(a, pid):   # a fresh eyeball: wet off-white with veins, limbal ring, fibrous iris, no painted studio lights (iris radius = .0178 of the atlas)
    n = a.shape[0]; cx, cy, R = .263 * n, .932 * n, .0178 * n; h = int(R * 6.2); rng = np.random.default_rng(sum(map(ord, pid)))
    y0, x0 = int(cy) - h, int(cx) - h; y1, x1 = min(n, y0 + 2 * h), min(n, x0 + 2 * h); x0c = max(0, x0); yy, xx = np.mgrid[y0:y1, x0c:x1].astype('float32')
    src = a[int(cy - R):int(cy + R), int(cx - R):int(cx + R)]; tone = np.array(IRIS.get(pid) or [(.24, .15, .09), (.33, .37, .40), (.31, .28, .18), (.19, .12, .08), (.30, .38, .37)][sum(map(ord, pid)) % 5], np.float32)
    x, y = (xx - cx) / R, (yy - cy) / R; r = np.hypot(x, y); th = np.arctan2(y, x)
    warp = np.asarray(Image.fromarray(rng.random((9, 9)).astype('float32')).resize((x.shape[1], x.shape[0]), Image.BICUBIC)); old = pid in ('teo', 'vera', 'anton')
    w = np.stack([np.interp(r, [1, 1.8, 3.0, 4.4, 6], c) for c in ((.83, .84, .80, .70, .55), (.80, .795, .70, .50, .32), (.77, .75, .64, .43, .27))], -1) * (.95 + .10 * warp[..., None]) * (.95 if old else 1.)
    veins = Image.new('L', (x.shape[1] * 2, x.shape[0] * 2), 0); d = ImageDraw.Draw(veins)
    for k in range(34):   # they come in from the corners and stop short of the iris
        t = rng.normal(0 if k % 2 else np.pi, .75); q = 5.6; px, py = np.cos(t) * q, np.sin(t) * q; ang = t + np.pi; end = 1.35 + rng.random() * 1.9
        while np.hypot(px, py) > end:
            ox, oy = px, py; ang += rng.normal(0, .38); ang += .25 * np.sin(np.arctan2(-py, -px) - ang); px += np.cos(ang) * .16; py += np.sin(ang) * .16
            d.line([((px_ * R + cx - x0c) * 2, (py_ * R + cy - y0) * 2) for px_, py_ in ((ox, oy), (px, py))], fill=int(60 + 120 * rng.random()), width=2 if np.hypot(px, py) > 3 else 1)
    v = np.asarray(veins.resize((x.shape[1], x.shape[0]), Image.LANCZOS), np.float32) / 255; w = w * (1 - v[..., None] * np.array([.10, .42, .40]) * (1.2 if old else .8))
    f = np.zeros_like(r)
    for k in (29, 43, 61, 83, 107, 139): f += np.sin(th * k + rng.random() * 6.28 + 2.2 * np.sin(r * (3 + rng.random() * 4) + k)) * (.5 + rng.random() * .5)
    f /= 2.4; crypt = np.sin(th * 7 + 3 * np.sin(r * 6)) * np.sin(r * 11)
    col = tone * .80 * (1 + .34 * f + .10 * crypt)[..., None]; coll = np.exp(-((r - .50) / .09) ** 2); col = col * (1 + .35 * coll)[..., None] + np.array([.10, .06, .015]) * (coll * (1 + f))[..., None]
    col *= (.55 + .55 * smooth(.95, .62, r))[..., None] * (.80 + .20 * smooth(.36, .5, r))[..., None]
    pup = smooth(.335, .385, r + .006 * np.sin(th * 5)); col = col * pup[..., None] + .006 * (1 - pup[..., None])
    k = smooth(.90, 1.09, r)[..., None]; e = col * (1 - k) + w * k; ring = np.exp(-((r - .985) / .075) ** 2)[..., None]; e *= 1 - ring * .55
    m = (1 - smooth(4.9, 5.3, np.hypot(x / (.085 / .0178 / 5.2), y / (.095 / .0178 / 5.2))))[..., None]; a = a.copy(); a[y0:y1, x0c:x1] = a[y0:y1, x0c:x1] * (1 - m) + np.clip(e, 0, 1) * m; return a
def relight(a, skin, u, v, k=1.):   # the photographs carry the shadow of the fringe: lift it with the light of the other half of the face
    m = np.clip(skin, 0, 1); w = blur(m, 22) + 1e-3; out = a.copy()
    lo = np.stack([blur(a[..., c] * m, 22) / w for c in range(3)], -1); mi = lo[:, ::-1]; ok = (np.minimum(w, w[:, ::-1]) > .25)
    g = np.where(ok[..., None], np.clip(mi / np.maximum(lo, .02), 1, 2.2), 1); gg = np.stack([blur(g[..., c] / 2.2, 5) for c in range(3)], -1) * 2.2
    zone = m * (1 - smooth(.27, .36, v)) * k; return out * (1 + (np.maximum(gg, 1) - 1) * zone[..., None])

def do_head(pid, a, u, v, skin, eye, mouth):
    hair = (1 - skin) * (1 - eye) * (1 - mouth) * (v < .6) + (u > .36) * (v > .62) * (1 - skin)
    a = draw_eye(a, pid); inner = 1 - smooth(.82, 1.0, np.hypot((u - .5) / .155, (v - .325) / .165)); hair = hair * (1 - inner)
    if pid in ('vera', 'lida', 'citizen_01', 'citizen_03'):
        a = relight(a, skin * (1 - hair), u, v)
    if pid == 'vera': strip = (v > .712 - .118 * (2 * np.abs(u - .5)) ** 1.3) * (1 - eye) * (1 - mouth); skin[strip > .5] = 0; m = blur(np.maximum(hair, strip) * (lum(a) > .08), 1); L = lum(a); a2 = recolor(a * (np.clip((.45 / np.maximum(blur(L, 22), .1)) ** .55, .7, 2.))[..., None], m, (.52, .51, .50), .8, .03); a = a2 * m[..., None] + a * (1 - m[..., None])
    if pid == 'vera':   # nothing blonde is left at the temples, in the curls or in the brows
        bl = huemask(a, 24, 62, .16) * np.clip(smooth(.13, .17, np.abs(u - .5)) * (v < .32) + (u < .36) * (v > .62) * (1 - eye) * (1 - mouth) + (u > .36) * (v > .62), 0, 1); a = a * (1 - bl[..., None] * .92) + bl[..., None] * .92 * lum(a)[..., None] * np.array([1.02, 1., .97])
    if pid == 'vera': lips = (1 - smooth(.8, 1.15, np.hypot((u - .5) / .062, (v - .42) / .034))) * np.clip(huemask(a, 335, 361, .30) + huemask(a, 0, 11, .42), 0, 1); a = a * (1 - lips[..., None] * .75) + lips[..., None] * .75 * (lum(a)[..., None] * np.array([1.30, .93, .90]))
    if pid in AGE:   # lines and pores of an older face (same UV layout), as a high-pass multiply
        k, src = AGE[pid]; o = lum(load(src + '_color.tga')); hp = np.clip((o + .05) / (np.maximum(blur(o, 26), .05) + .05), .55, 1.35); f = (1 - smooth(.8, 1.1, np.hypot((u - .5) / .185, (v - .34) / .17))) * skin
        lip = 1 - smooth(.7, 1.2, np.hypot((u - .5) / .06, (v - .415) / .035)); f = f * (1 - lip * .8) * (1 - (1 - smooth(.6, 1.1, np.hypot((np.abs(u - .5) - .075) / .04, (v - .28) / .018))) * .7); a = a * (1 + (hp - 1) * k * f)[..., None]
    if pid == 'whitlock': g = hair * smooth(.24, .30, v) * smooth(.12, .16, np.abs(u - .5)); a = a * (1 - g[..., None] * .35) + g[..., None] * .35 * (lum(a)[..., None] * 1.6 + .16)
    if pid == 'marguerite': a = a * (1 - skin[..., None] * (1 - np.array([.66, .59, .57])))
    if pid in ('marguerite', 'whitlock', 'anton', 'citizen_05'): a = a + hair[..., None] * np.array([.020, .016, .013])
    if pid == 'citizen_03': m = hair * huemask(a, 15, 60, .2); a = recolor(a, m, (.40, .24, .15), 1, .1)
    if pid == 'crew_02': m = hair * huemask(a, 15, 60, .2); a = recolor(a, m, (.36, .27, .19), 1, .1)
    if pid == 'teo': m = ((u > .34) & (v > .62)).astype('float32') * (1 - skin); a = a * (1 - m[..., None]) + np.clip(a * np.array([.85, .88, 1.02]) + .008, 0, 1) * m[..., None]
    if pid == 'pavlenko': m = huemask(a, 320, 360, .3) * (u > .5) * (v > .6); a = recolor(a, m, (.27, .075, .075), 1, .04)
    if pid == 'marguerite': m = ((u > .1) & (u < .24) & (v > .64) & (v < .83)).astype('float32') * (1 - eye); a = recolor(a, m * (lum(a) > .2), (.10, .12, .17), .6, 0)
    return a
OLD = SRC + 'tex/Security_Male_01/m171_head'; AGE = {'vera': (.55, OLD), 'marguerite': (.30, OLD), 'whitlock': (.50, OLD), 'pavlenko': (.35, SRC + 'tex/Gardener_Male_01/m106_head')}
CREW = {'crew_01': (.60, .30, .11), 'crew_02': (.24, .27, .30), 'crew_03': (.30, .33, .30), 'crew_04': (.17, .23, .33)}
def do_body(pid, a):
    n = a.shape[0]; P = lambda f: int(f * n)
    blue = lambda: huemask(a, 185, 250, .28)
    if pid == 'teo':
        h, s, vv = hsv(a); m = blur(((s < .22) & (vv > .19) & (vv < .7)).astype('float32'), 1); a = cover(a, .118, .487, .19, .56, (.0, .085)); a = cover(a, .815, .487, .90, .56, (0, .085)); a = cover(a, .53, .448, .59, .474, (0, -.03)); a = recolor(a, m, (.20, .235, .30), 1, .15)
        pt = patch('line', P(.056)); a = put(a, pt, .154, .523); a = put(a, pt, .857, .523); a = put(a, tape('BRANDT', P(.042), P(.013), (196, 176, 118), (24, 24, 28)), .5587, .4607)
    if pid == 'marguerite':
        h, s, vv = hsv(a); m = blur((vv < .22).astype('float32'), 1.5); a = a * (1 - m[..., None]) + np.clip(a * np.array([.95, 1.05, 1.45]) + np.array([.022, .028, .042]), 0, 1) * m[..., None]; sh = huemask(a, 200, 290, .04, .55); a = recolor(a, sh, (.76, .77, .78), 1, .2)
        a = put(a, patch('line', P(.032), (44, 24, 26)), .607, .615); a = put(a, tape('OYELARAN', P(.045), P(.012), (160, 146, 110), (20, 22, 30)), .425, .60)
    if pid == 'pavlenko':
        a = cover(a, .375, .498, .47, .537, (0, .125)); a = cover(a, .55, .553, .625, .622, (0, .07)); a = cover(a, .12, .452, .175, .487, (0, .05)); a = cover(a, .83, .448, .885, .484, (0, .05))
        h, s, vv = hsv(a); m = blur(((vv < .30)).astype('float32'), 1); a = a * (1 - m[..., None]) + np.clip(a * np.array([1.75, 1.9, 1.45]) + np.array([.035, .042, .022]), 0, 1) * m[..., None]
        sn = patch('sun', P(.052), (52, 56, 40), (196, 168, 96)); a = put(a, sn, .1466, .475); a = put(a, sn, .855, .47); a = put(a, tape('ПАВЛЕНКО', P(.066), P(.017), (58, 62, 44), (200, 190, 150)), .4205, .516, 7); a = put(a, patch('sun', P(.034), (90, 30, 26), (206, 178, 100)), .581, .577)
    if pid == 'lida': a = recolor(a, blue(), (.15, .15, .17), .9, .1); g = huemask(a, 0, 360, .0) * (hsv(a)[1] < .15) * (hsv(a)[2] > .25) * (hsv(a)[2] < .6); a = recolor(a, blur(g, 1), (.30, .20, .17), 1, .15)
    if pid == 'whitlock': m = blur((hsv(a)[2] < .26).astype('float32'), 1); a = a * (1 - m[..., None]) + np.clip(a * np.array([1.2, 1.28, 1.5]) + np.array([.02, .023, .034]), 0, 1) * m[..., None]; t = huemask(a, 120, 210, .06, .1) * (np.mgrid[0:n, 0:n][0] > n * .84) * (np.abs(np.mgrid[0:n, 0:n][1] / n - .47) < .16); a = recolor(a, t, (.42, .11, .10), .9, .05)
    if pid == 'anton':
        y = huemask(a, 38, 56, .55, .3); a = recolor(a, y, (.105, .10, .095), .6, .02); g = huemask(a, 60, 120, .06, .25); a = recolor(a, g, (.27, .19, .12), 1, .05); m = huemask(a, 20, 48, .3, .06) * (hsv(a)[2] < .4); a = recolor(a, m, (.30, .27, .20), .95, .15)
        a = put(a, patch('sun', P(.045), (70, 34, 26), (206, 172, 98)), .60, .60); a = put(a, tape('ГОРЕВ', P(.05), P(.015), (52, 48, 38), (196, 186, 156)), .40, .575)
    if pid == 'vera': a = recolor(a, huemask(a, 340, 361, .3) + huemask(a, 0, 14, .3) * (hsv(a)[2] < .55), (.27, .15, .16), 1, .35)
    if pid in ('citizen_04', 'citizen_08', 'citizen_07'): a = recolor(a, huemask(a, 170, 250, .12, .06), {'citizen_04': (.20, .20, .19), 'citizen_08': (.29, .28, .22), 'citizen_07': (.16, .17, .20)}[pid], .95, .12)
    if pid == 'citizen_08': m = blur(((hsv(a)[1] < .1) & (hsv(a)[2] > .5)).astype('float32'), 1) * (np.mgrid[0:n, 0:n][0] > n * .55); a = recolor(a, m, (.27, .20, .14), 1, 0)
    if pid in CREW:
        a = recolor(a, huemask(a, 190, 250, .35), CREW[pid], 1, .06); a = put(a, patch('line', P(.036)), .59 if pid != 'crew_02' else .62, .585) if pid != 'crew_02' else a
    g = {'anton': .55, 'crew_01': .4, 'crew_03': .5, 'crew_04': .35, 'crew_02': .4, 'pavlenko': .15, 'citizen_08': .2, 'citizen_04': .2}.get(pid, .06)
    skin = body_skin(pid, a, FEM(CAST[pid]))
    if pid == 'marguerite': a = a * (1 - skin[..., None] * (1 - np.array([.62, .57, .60])))
    k = g * smooth(.42, .72, noise(n, 6, 11)) * (1 - skin); a = a * (1 - k[..., None] * np.array([.50, .56, .62])) + k[..., None] * np.array([.045, .030, .02])
    return a
def body_skin(pid, a, fem):
    n = a.shape[0]; v, u = np.mgrid[0:n, 0:n].astype('float32') / n; h, s, vv = hsv(a); c = ((h < 40) & (s > .22) & (s < .78) & (vv > (.16 if pid in ('crew_01', 'citizen_08', 'marguerite') else .42))).astype('float32')
    side = (np.abs(u - .5) > (.24)); z = (side & (v < .29)) if fem else (side & (v > .80))
    if pid == 'pavlenko': z = side & (v > .6)
    if pid == 'lida': z = z | (side & (v > .26) & (v < .52)) | ((np.abs(u - .5) < .07) & (v > .4) & (v < .57))
    if pid == 'citizen_05': z = z | (side & (v > .58) & (v < .87)) | ((np.abs(u - .5) < .05) & (v > .5) & (v < .6))
    if pid in ('citizen_01', 'citizen_03'): z = z | ((np.abs(u - .5) < .06) & (v > .4) & (v < .6))
    if pid in ('anton', 'crew_02'): z = z & False
    return blur(c * z, 2)

def run(pid):
    name = CAST[pid]; out = f'{OUT}{pid}/'; os.makedirs(out, exist_ok=True); fem = FEM(name); main = pid in MAIN
    for f in sorted(glob.glob(f'{SRC}tex/{name}/*_color.tga')):
        part = os.path.basename(f)[:-10].split('_', 1)[1]; stem = f[:-10]; key = 'glasses' if 'glasses' in part else part
        im = Image.open(f); alpha = np.asarray(im.split()[3], np.float32) / 255 if im.mode == 'RGBA' else None; a = np.asarray(im.convert('RGB'), np.float32) / 255
        ns = stem.replace('_opacity', '') if 'glasses' in part else stem
        spec = lum(load(ns + '_specular.tga')) if os.path.exists(ns + '_specular.tga') else np.full(a.shape[:2], .05, np.float32)
        metal = np.zeros_like(spec); skin = np.zeros_like(spec)
        if key == 'head':
            u, v, skin, eye, mouth = head_masks(a, fem, pid); a = do_head(pid, a, u, v, skin, eye, mouth)
            rough = .60 - np.clip(spec, 0, .5) * .62; rough = (rough + (.07 if pid in ('marguerite', 'citizen_08', 'crew_01') else 0)) * skin + (1 - skin) * np.where(v < .6, .80, .76); 
            tz = np.maximum.reduce([np.exp(-((u - .5) / .075) ** 2 - ((v - .17) / .05) ** 2) * .8, np.exp(-((u - .5) / .022) ** 2 - ((v - .31) / .045) ** 2), np.exp(-((np.abs(u - .5) - .10) / .035) ** 2 - ((v - .315) / .02) ** 2) * .6, np.exp(-((u - .5) / .03) ** 2 - ((v - .475) / .02) ** 2) * .5]); lp = 1 - smooth(.75, 1.1, np.hypot((u - .5) / .054, (v - .415) / .022))
            pores = np.clip((lum(a) - blur(lum(a), 3)) * 2.2, -.12, .12); rough = rough + skin * (.035 - .085 * tz) - skin * pores; rough = rough * (1 - lp) + lp * (.46 - pores)
            for sx in (-1, 1): rim = np.hypot((u - .5 - sx * .0705) / .0285, (v - .2835) / .0165); q = np.exp(-((rim - 1.0) / .10) ** 2); rough = rough * (1 - q) + .27 * q
            rough = np.clip(rough, .16, 1); rough = rough * (1 - eye) + .12 * eye; rough = rough * (1 - mouth) + .32 * mouth
        elif key == 'body':
            a = do_body(pid, a); skin = body_skin(pid, a, fem); rough = .92 - np.clip(spec, 0, .6) * .75; rough = rough * (1 - skin) + (.56 - spec * .3) * skin
            if pid == 'anton': rough -= .25 * huemask(a, 0, 360, 0) * (lum(a) < .16) * .5
        elif key == 'opacity':
            if pid in ('marguerite', 'whitlock', 'anton', 'citizen_05'): a = a * 1.15 + np.array([.020, .016, .013])
            if pid == 'vera': L = lum(a); m = smooth(.05, .12, L) * (np.maximum(blur(L, 14), 0) > .03); a = recolor(a * (np.clip((.45 / np.maximum(blur(L, 14), .08)) ** .8, .7, 3.))[..., None], m, (.52, .51, .50), .8, .03)
            if pid == 'vera': yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]].astype('float32') / a.shape[0]; lash = ((xx > .85) & (xx < .905) & (yy > .29) & (yy < .515)) | ((xx > .49) & (xx < .72) & (yy > .935)); a = np.where(lash[..., None], np.array([.045, .038, .034]), a)
            if pid == 'lida': L = lum(a); a = a * (np.clip((.60 / np.maximum(blur(L, 14), .12)) ** .8, .6, 2.))[..., None] * np.array([.98, .96, .93])
            if pid == 'citizen_03': a = recolor(a, huemask(a, 15, 60, .2), (.40, .24, .15), 1, .1)
            w = blur((alpha > .5).astype('float32'), 6)[..., None]; w0 = (alpha > .35).astype('float32')
            for r in (3, 8, 24):   # bleed colour outwards: no black fringes
                b = np.stack([blur(a[..., c] * w0, r) for c in range(3)], -1); q = blur(w0, r)[..., None]; fill = b / np.maximum(q, .02); hole = (w0 < .5) & (q[..., 0] > .02); a = np.where(hole[..., None], fill, a); w0 = np.maximum(w0, (q[..., 0] > .02) * 1.)
            rough = np.full_like(spec, .5)
        elif key == 'helmet':
            c = {'crew_01': (.80, .78, .72), 'crew_02': (.72, .55, .16), 'crew_03': (.62, .24, .12), 'crew_04': (.30, .40, .50)}[pid]; a = recolor(a, blur((lum(a) > .4).astype('float32'), 1), c, 1, 0); g = smooth(.5, .75, noise(a.shape[1], 8, 7))[:a.shape[0]]; a = a * (1 - .35 * g[..., None]); rough = .38 + .35 * g
        else:
            rough = .78 - np.clip(spec, 0, .6) * .6; metal = smooth(.45, .7, spec) * (hsv(a)[1] < .15)
            if key in ('equipment', 'tools', 'pistol'): a = np.clip(a * 1.15 + .012, 0, 1)
            if pid == 'pavlenko' and key == 'equipment':
                W, H = a.shape[1], a.shape[0]; card = Image.new('RGBA', (int(.092 * W), int(.066 * H)), (206, 200, 182, 255)); d = ImageDraw.Draw(card); cw, ch = card.size; d.rectangle((0, 0, cw, ch * .22), fill=(120, 44, 36, 255)); d.rectangle((cw * .06, ch * .3, cw * .34, ch * .9), fill=(120, 108, 96, 255)); f0 = ImageFont.truetype(FONT, max(8, int(ch * .15))); d.text((cw * .4, ch * .32), 'ПАВЛЕНКО', font=f0, fill=(30, 30, 30, 255)); d.text((cw * .4, ch * .55), 'ШЛЮЗ 1', font=f0, fill=(60, 50, 44, 255)); a = put(a, card, .773, .909, 180)
            if key == 'tools': H, W = a.shape[:2]; a = cover(a, 0, .74, .5, .86, (0, -.0)) if H != W else a; a[int(.74 * H):int(.87 * H), :int(.5 * W)] *= np.array([.45, .42, .5])
        if key == 'glasses' and alpha is not None: alpha = np.where(alpha < .6, alpha * .22, alpha)
        nm = load(ns + '_normal.tga') if os.path.exists(ns + '_normal.tga') else None
        if nm is not None and key == 'head' and pid in AGE:
            k, src = AGE[pid]; o = load(src + '_normal.tga'); lo = np.stack([blur(o[..., c], 20) for c in range(3)], -1); f = (1 - smooth(.8, 1.1, np.hypot((u - .5) / .185, (v - .34) / .17))) * skin; nm = nm + (o - lo) * (k * 1.0 * f)[..., None]
        if nm is not None and key == 'head':
            L = lum(a); hf = blur(L, .8) - blur(L, 5); hf = np.clip(hf, -.05, .05) * skin * (1 - eye); gy, gx = np.gradient(hf); K = 3.4 if main else 2.; nm = nm + np.stack([-gx * K, -gy * K, gx * 0], -1)   # green points down in these maps
        if key == 'head':   # richer skin: more local contrast, slightly deeper
            b = np.stack([blur(a[..., c], 5) for c in range(3)], -1); a = np.where(skin[..., None] > .02, a + (a - b) * .25 * skin[..., None], a)
            brow = (1 - smooth(.55, 1., np.hypot((np.abs(u - .5) - .068) / .055, (v - .243) / .028)))[..., None]; b2 = np.stack([blur(a[..., c], 16) for c in range(3)], -1); a = a - np.clip(b2 - a, 0, 1) * brow * {'lida': .45, 'vera': .8, 'marguerite': .3, 'citizen_03': .2}.get(pid, .5) - brow * smooth(.02, .12, (b2 - a).max(-1))[..., None] * .04
            ev = {'teo': .55, 'citizen_02': .65, 'vera': .3, 'anton': .25}.get(pid, 0) * (1 - smooth(.85, 1.1, np.hypot((u - .5) / .20, (v - .36) / .17))) * skin   # even out big sunburnt patches
            if pid in ('teo', 'citizen_02', 'vera', 'anton'): W_ = blur(skin, 40) + 1e-3; lo = np.stack([blur(a[..., c] * skin, 40) / W_ for c in range(3)], -1); mu = (a * skin[..., None]).sum((0, 1)) / skin.sum(); a = a * (1 + (np.clip(mu / np.maximum(lo, .05), .7, 1.5) - 1) * ev[..., None])
            cs = skin if fem else np.maximum(skin, blur(huemask(a, 8, 38, .28, .45) * (1 - smooth(.80, 1.1, np.hypot((u - .5) / .19, (v - .31) / .155))), 6)); g = lum(a)[..., None]; a = a * (1 - cs[..., None] * .16) + g * cs[..., None] * .16; a = a * (1 - cs[..., None] * np.array([.10, .115, .10]))
            a = a * (1 - cs[..., None] * {'whitlock': .17, 'lida': .10, 'citizen_02': .12}.get(pid, .02))
            for sx in (-1, 1): rim = np.hypot((u - .5 - sx * .0705) / .0285, (v - .2835) / .0165); a = a * (1 - np.exp(-((rim - 1.02) / .12) ** 2)[..., None] * np.array([.10, .24, .22]))   # pink lid margins
        elif key == 'body': g = lum(a)[..., None]; a = a * (1 - skin[..., None] * .16) + g * skin[..., None] * .16; a = a * (1 - skin[..., None] * np.array([.10, .13, .12]))
        if nm is not None and key == 'head':
            a, nm, dr = sculpt.face(pid, a, nm, skin, eye, fem); rough = np.clip(rough + dr, .16, 1); cv = np.clip(sculpt.cavity(nm, a.shape[0] / 130) / (a.shape[0] / 2048 * 1.5), -1, 1); a = a * (1 + ((.12 if fem else .17) * (1 - .8 * smooth(.50, .57, v)) * np.where(cv < 0, cv, cv * .4) * (1 - eye) * (1 - mouth))[..., None]); rough = np.clip(rough - .10 * np.minimum(cv, 0) * skin, .12, 1)
        if nm is not None and key == 'body':
            a, nm = sculpt.cloth(pid, a, sculpt.to_normal(nm, -.0 * nm[..., 0], 0 * nm[..., 0]), skin, fem, {'whitlock': .75, 'vera': .8, 'pavlenko': .7}.get(pid, 1.))
            cv = np.clip(sculpt.cavity(nm, a.shape[0] / 70) / (a.shape[0] / 2048 * 5), -1, 1); a = a * (1 + (.34 * np.where(cv < 0, cv, cv * .45))[..., None]); rough = np.clip(rough - .08 * cv * (1 - skin), .1, 1)
        sz = {'head': 2048 if main else 1024, 'body': 2048 if main else 1024, 'opacity': 1024, 'glasses': 512}.get(key, 1024 if main else 512); sz = min(sz, max(a.shape[:2])); sm = min(2048 if main and key == 'head' else 1024, sz)
        def save(arr, nme, s, q, al=None):
            i = Image.fromarray((np.clip(arr, 0, 1) * 255 + .5).astype('uint8'));
            if al is not None: i.putalpha(Image.fromarray((np.clip(al, 0, 1) * 255).astype('uint8')))
            r = s / max(i.size); i = i.resize((int(i.width * r), int(i.height * r)), Image.LANCZOS) if r < 1 else i; i.save(f'{out}{key}_{nme}.webp', quality=q, method=5, exact=True)   # exact: keep the bled colour under clear pixels, or mips turn hair black
        save(a, 'c', sz, 88 if main else 84, alpha)
        if nm is not None: save(nm, 'n', sm, 88)
        save(np.stack([skin, rough, metal], -1), 'o', min(1024, sz) // (1 if main else 2), 80)
    print(pid, sum(os.path.getsize(f) for f in glob.glob(out + '*')) // 1024, 'KB', flush=True)
if __name__ == '__main__':
    from multiprocessing import Pool
    ids = sys.argv[1:] or list(CAST)
    with Pool(4) as p: p.map(run, ids, chunksize=1)
