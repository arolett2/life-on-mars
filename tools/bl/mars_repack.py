"""Packs the height files of the Mars scene tighter without changing one value: each number is stored as its difference from left + above - corner, low bytes first, then high bytes.
Input is the row-difference format written by mars_terrain.py; run once after it: uv run --with numpy python tools/bl/mars_repack.py"""
import numpy as np, gzip, os
S = os.path.dirname(os.path.abspath(__file__)) + '/../../assets/sets/'
for f, n in (('mars_height', 1601), ('mars_far', 1024), ('mars_det0', 1024), ('mars_det1', 1024)):
    raw = gzip.open(S + f + '.bin').read()
    if len(raw) != n * n * 2: print(f, 'is packed already'); continue
    b = np.frombuffer(raw, 'u1').reshape(2, n, n).astype(np.int64); v = np.cumsum(b[0] + (b[1] << 8), 1) & 65535; q = np.zeros((n + 1, n + 1), np.int64); q[1:, 1:] = v; d = (v - q[1:, :-1] - q[:-1, 1:] + q[:-1, :-1]) & 65535
    c = np.cumsum(np.cumsum(d, 0), 1) & 65535; assert (c == v).all(); z = np.where(d < 32768, d * 2, (65535 - d) * 2 + 1); out = b'P' + (z & 255).astype('u1').tobytes() + (z >> 8).astype('u1').tobytes(); g = gzip.compress(out, 9); print(f, os.path.getsize(S + f + '.bin'), '->', len(g)); open(S + f + '.bin', 'wb').write(g)
