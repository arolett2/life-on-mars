"""Takes one hanging pressure suit out of the finished hall set, for use in other places (the city's gate hall).
  node tools/bl/glbio.mjs dump assets/sets/earth_hall.glb DIR;  uv run --with numpy python tools/bl/suit_extract.py DIR assets/sets/suit.bin
File: u32 vertices, u32 indices, then int16 xyz + pad (1/10000 m, feet at 0, facing -z), int8 normal + pad, u8 kind + colour rgb (sRGB) ; u32 indices.  kind 1 = the cloth, its colour is chosen by the scene."""
import json, sys, re, numpy as np
D, O = sys.argv[1:3]; G = json.load(open(D + '/geo.json')); B = open(D + '/geo.bin', 'rb').read(); F = lambda o, n, t=np.float32: np.frombuffer(B, t, n, o)
cx, cz, y0 = 19.95 + 4 * 1.53, -9.45, .10; KNOWN = {'metal_dark': '2c2d2f', 'aluminium': 'b8babc', 'plastic_black': '161618', 'chrome': 'c8cacc'}; P_, N_, C_, I_ = [], [], [], []; n = 0
for m in G:
    if m['name'].startswith('COL_') or re.match(r'plastic@E9E4D6', m['mat']): continue
    P = F(m['pos'], m['n'] * 3).reshape(-1, 3); ok = (abs(P[:, 0] - cx) < .66) & (P[:, 2] < -9.0) & (P[:, 2] > -10.1) & (P[:, 1] > .102) & (P[:, 1] < 1.885); I = F(m['idx'], m['ni'], np.uint32).reshape(-1, 3); T = I[ok[I].all(1)]
    if not len(T): continue
    u, inv = np.unique(T, return_inverse=True); N = F(m['nor'], m['n'] * 3).reshape(-1, 3)[u]; hexc = re.search(r'@([0-9A-Fa-f]{6})', m['mat']); c = hexc.group(1) if hexc else KNOWN[m['mat'].split('~')[0]]; k = 1 if m['mat'].startswith('skin_suit') else 2 if re.match('aluminium|chrome|metal_dark', m['mat']) else 0
    print(m['mat'], len(T), P[u].min(0) - [cx, y0, cz], P[u].max(0) - [cx, y0, cz]); P_.append(P[u] - [cx, y0, cz]); N_.append(N); C_.append(np.tile([k] + [int(c[i:i + 2], 16) for i in (0, 2, 4)], (len(u), 1))); I_.append(inv.reshape(-1) + n); n += len(u)
P, N, C, I = map(np.concatenate, (P_, N_, C_, I_)); N = N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-6)
with open(O, 'wb') as f: f.write(np.array([n, len(I)], np.uint32).tobytes()); f.write(np.c_[np.round(P * 1e4), np.zeros(n)].astype('<i2').tobytes()); f.write(np.c_[np.round(N * 127), np.zeros(n)].astype(np.int8).tobytes()); f.write(C.astype(np.uint8).tobytes()); f.write(I.astype(np.uint32).tobytes())
print(n, 'corners', len(I) // 3, 'triangles', P.min(0), P.max(0))
