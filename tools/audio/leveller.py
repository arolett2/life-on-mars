"""Slow volume curves for the music, so that a quiet passage and a loud one lie closer together. Writes src/lib/audio/level.js; the engine follows it (audio.js, music()). The files stay as they are.
  uv run --offline --with numpy --with scipy python tools/audio/leveller.py
It looks half a second ahead, so it is down before a loud note comes; the curve gives back 85 % of what a passage lies above or below the middle, never more than 10 dB up or 9 down, and never lifts the first swell or the last fade."""
import sys, os, json, glob; sys.path.insert(0, os.path.dirname(__file__))
from dsp import *
from scipy.ndimage import gaussian_filter1d, maximum_filter1d
ROOT = os.path.abspath(os.path.dirname(__file__) + '/../..'); out = {}; H = .1
def curve(x):
    k = (kw(x) ** 2).sum(0); w = N(.4); e = uniform_filter1d(k, w, mode='constant')[::N(H)]; M = -.691 + 10 * np.log10(e + 1e-9); S = gaussian_filter1d(maximum_filter1d(M, 11), 4); mid = np.median(S[S > S.max() - 25])
    g = np.clip(.85 * (mid - S), -9, 10); on = np.nonzero(S > mid - 24)[0]; a, b = on[0], on[-1]; g[:a] = np.minimum(g[:a], g[a]); g[b:] = np.minimum(g[b:], g[b]); return M, gaussian_filter1d(g, 4)
for f in sorted(glob.glob(ROOT + '/assets/audio/music_*.mp3')):
    x = load(f, False); M, g = curve(x); pts = g[::4]; y = M + np.interp(np.arange(len(M)), np.arange(len(pts)) * 4, pts); on = M > M.max() - 30
    J = lambda z: max(np.median(z[i:i + 12]) - np.median(z[i - 12:i]) for i in range(40, len(z) - 60)); R_ = lambda z: np.percentile(z[on], 90) - np.percentile(z[on], 10)
    out[os.path.basename(f)[:-4]] = [round(float(v), 1) for v in pts]; print(f"{os.path.basename(f):20s} quiet to loud {R_(M):5.1f} -> {R_(y):5.1f} dB, steepest swell {J(M):5.1f} -> {J(y):5.1f} dB, loudest {M.max():.1f} -> {y.max():.1f}, middle {np.median(M[on]):.1f} -> {np.median(y[on]):.1f}")
open(ROOT + '/src/lib/audio/level.js', 'w').write('// Made by tools/audio/leveller.py: slow volume curves for the music, dB, one value every 0.4 s.\nexport const LEVEL_STEP = 0.4;\nexport const LEVEL = ' + json.dumps(out, separators=(',', ':')).replace('],', '],\n') + ';\n')
