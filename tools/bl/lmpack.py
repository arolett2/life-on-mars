"""Second half of relight.py: writes the light map pictures.   uv run --with numpy --with pillow python tools/bl/lmpack.py DIR ZONE OUT [--deep 1.0] [--quality 97]
A light map in one colour picture came out with pink, green and brown clouds on calm walls: WebP (and 8 bits in general) keeps the colour of dim light in very few steps. So it is written as two:
  X_lm.webp   how bright, grey, full size          X_lmc.webp   which colour, always at full strength, half size
core/set.js puts them together again. The range stays what lm.json says if it says one, so the GLB need not be written again.
The few texels beside a bulb roll off to the range; they are white on screen anyway.  --deep > 1: light below the room's middle falls off faster (the bake is generous with bounced light in pale rooms)."""
import sys, json, os, argparse, numpy as np
from PIL import Image
A = argparse.ArgumentParser(); A.add_argument('dir'); A.add_argument('zone'); A.add_argument('out'); A.add_argument('--deep', type=float, default=1.0); A.add_argument('--quality', type=int, default=97); A.add_argument('--range', type=float); A.add_argument('--glb'); O = A.parse_args(); D, Z = O.dir, O.zone
n = Z[:-5]; a = np.load(f'{D}/{n}.npy').astype(np.float32); m = a.max(-1); v = m[m > 2e-3]; full = float(np.percentile(v, 99.85)); L = json.load(open(D + '/lm.json')); R = O.range or L[Z]['range']; k = .55 * R; g = np.ones_like(m)
if O.deep != 1: P = float(np.percentile(v, 60)); g = np.clip(m / P, 1e-4, 1) ** (O.deep - 1); m = m * g
if R < full * .98: m = np.where(m > k, k + (R - k) * (1 - np.exp(-np.maximum(m - k, 0) / (R - k))), m)
x = np.clip(m / R, 0, 1); x = np.where(x <= .0031308, x * 12.92, 1.055 * np.maximum(x, 1e-9) ** (1 / 2.4) - .055); x += (np.random.default_rng(3).random(m.shape) - .5) / 255
Image.fromarray((np.clip(x, 0, 1) * 255 + .5).astype(np.uint8)).convert('RGB').save(f'{O.out}/{Z}', 'WEBP', quality=O.quality, method=6)
# colour: every texel weighed by its light, empty ones filled from their neighbours so that nothing bleeds in from outside an island
w = a.max(-1, keepdims=True); c = np.where(w > 1e-4, a / np.maximum(w, 1e-4), 0); w = (w > 1e-4).astype(np.float32); half = lambda t: (t[::2, ::2] + t[1::2, ::2] + t[::2, 1::2] + t[1::2, 1::2]) / 4
def fill(c, w):
    if c.shape[0] <= 4: return np.where(w > 0, c, .7)
    c2, w2 = half(c * w), half(w); up = fill(c2 / np.maximum(w2, 1e-6), np.minimum(w2 * 4, 1)); up = up.repeat(2, 0).repeat(2, 1); return c * w + up * (1 - w)
c2, w2 = half(c * w), half(w); s = c2.shape[0]; c = c2 / np.maximum(w2, 1e-6)
if s & (s - 1): pad = 1 << s.bit_length(); C = np.zeros((pad, pad, 3), np.float32); W = np.zeros((pad, pad, 1), np.float32); C[:s, :s] = c; W[:s, :s] = np.minimum(w2 * 4, 1); c = fill(C, W)[:s, :s]
else: c = fill(c, np.minimum(w2 * 4, 1))
c /= np.maximum(c.max(-1, keepdims=True), 1e-4); c = np.sqrt(np.clip(c, 0, 1))
Image.fromarray((c * 255 + .5).astype(np.uint8)).save(f'{O.out}/{n}c.webp', 'WEBP', quality=92, method=6, use_sharp_yuv=True)
print(f'[lmpack] {Z} range {R:.3f} (brightest {full:.3f}), {os.path.getsize(f"{O.out}/{Z}") // 1024} + {os.path.getsize(f"{O.out}/{n}c.webp") // 1024} KB')
