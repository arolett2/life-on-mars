"""quick lit look at finished textures: whole tile under raking light + 1:1 crop. preview.py out.jpg slot..."""
import sys, os, numpy as np
from PIL import Image, ImageDraw
T = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'tex'); C = 480
def shade(c, n, o):
    l = np.array([-.62, .5, .60]); l /= np.linalg.norm(l); h = l + [0, 0, 1]; h /= np.linalg.norm(h); nl = np.clip(n @ l, 0, 1); nh = np.clip(n @ h, 0, 1); r = o[..., 1]; m = o[..., 2:3]; a = r ** 2 + .002; D = a ** 2 / (np.pi * (nh ** 2 * (a ** 2 - 1) + 1) ** 2)
    return c * (1 - m) * (nl[..., None] * 2.1 + .55 * o[..., :1]) + (D * nl)[..., None] * np.where(m > .5, c, .04) * 1.2 + c * m * .5
def lin(p): return (np.asarray(Image.open(p).convert('RGB'), np.float32) / 255)
rows = []
for s in sys.argv[2:]:
    c, n, o = (lin(f'{T}/{s}_{k}.webp') for k in ('c', 'n', 'orm')); c = c ** 2.2; n = n * 2 - 1; n /= np.linalg.norm(n, axis=2, keepdims=True); x = (1 - np.exp(-shade(c, n, o) * .85)) ** (1 / 2.2); im = Image.fromarray((x * 255).astype(np.uint8)); N = im.width
    w = Image.new('RGB', (C * 2 + 4, C + 14)); w.paste(im.resize((C, C), Image.LANCZOS), (0, 14)); w.paste(im.crop((N // 3, N // 3, N // 3 + C, N // 3 + C)), (C + 4, 14)); ImageDraw.Draw(w).text((2, 1), s, fill='white'); rows.append(w)
R = (len(rows) + 1) // 2; S = Image.new('RGB', ((C * 2 + 8) * min(2, len(rows)), R * (C + 18)))
for i, w in enumerate(rows): S.paste(w, (i % 2 * (C * 2 + 8), i // 2 * (C + 18)))
S.save(sys.argv[1], quality=90)
