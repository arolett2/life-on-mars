"""Six original cues. Strings and piano are the CC0 VSCO 2 Community Edition samples (piano darkened to a felt sound); pads and pulses are synthesised."""
import re, functools
from dsp import *
V = '/root/w/src/audio'
NOTE = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
def m(s):  # 'F#4' -> 66, C4 = 60
    k = re.match(r'([A-G])([#b]?)(-?\d)', s); return NOTE[k[1]] + {'#': 1, 'b': -1, '': 0}[k[2]] + 12 * (int(k[3]) + 1)
def f0(x, lo, hi):  # pitch by autocorrelation, to trust no file name
    x = x[N(.8):N(1.6)]; X = np.fft.rfft(x, 2 * len(x)); r = np.fft.irfft(np.abs(X) ** 2); a, b = int(SR / hi), int(SR / lo); return SR / (a + int(np.argmax(r[a:b])))
@functools.lru_cache(None)
def bank(kind):
    import glob; B = {}
    if kind == 'pno':
        t = open(f'{V}/UprightPiano.sfz').read()
        for f, k in re.findall(r'sample=Player_dyn1_rr1_(\d+)\.wav.*?pitch_keycenter=(\d+)', t, re.S):
            p = f'{V}/vsco/pno_{f}.wav'
            if glob.glob(p): B[int(k)] = p
    else:
        t = open(f"{V}/{dict(vln='ViolinEnsSusVib', vla='ViolaEnsSusVib', vlc='CelloEnsSusVib')[kind]}.sfz").read()
        for f, k in re.findall(r'sample=\w*?_?([A-G]#?\d)_v1(?:_1)?\.wav.*?pitch_keycenter=(\w#?\d*)', t, re.S):
            p = f"{V}/vsco/{kind}_{f.replace('#', 's')}.wav"
            if glob.glob(p): B[int(k) if k.isdigit() else m(k.upper())] = p
    return B
@functools.lru_cache(None)
def raw(p):
    x = load(p, False); a = np.abs(x).max(0); i = int(np.argmax(a > a.max() * .02)); return x[:, max(0, i - 200):]
@functools.lru_cache(400)
def note(kind, k):  # resampled to the wanted semitone
    B = bank(kind); c = min(B, key=lambda z: abs(z - k)); x = raw(B[c]); r = 2 ** ((k - c) / 12); n = int(x.shape[1] / r); y = np.stack([np.interp(np.arange(n) * r, np.arange(x.shape[1]), ch) for ch in x])
    return y / np.sqrt((y[:, N(.05):N(3)] ** 2).mean())
class Cue:
    def __init__(s, d, bpm=60): s.n = N(d); s.b = 60 / bpm; s.dry = {}; s.bpm = bpm
    def bus(s, k): return s.dry.setdefault(k, np.zeros((2, s.n)))
    def add(s, k, x, t, g):
        i = N(t); e = min(s.n, i + x.shape[1])
        if e > i >= 0: s.bus(k)[:, i:e] += x[:, :e - i] * g
    def pno(s, t, k, v=.5, d=7.0):
        k = m(k) if isinstance(k, str) else k; t += R.normal() * .012; x = note('pno', k)[:, :N(d)]; x = fade(x, .001, min(2.5, d * .5)); w = np.linspace(0, 1, x.shape[1])
        x = np.stack([sos(c, 'low', 900 + 2400 * v, 1) for c in x]); s.add('pno', x, max(0, t * 1.0), v * .85)
    def st(s, t, d, ks, v=.5, a=1.6, r=2.2, kind=None, sw=None):
        "Sustained strings: slow attack, samples re-bowed with long crossfades when a note outlasts the recording."
        for k in (ks if isinstance(ks, (list, tuple)) else [ks]):
            k = m(k) if isinstance(k, str) else k; kd = kind or ('vlc' if k < 57 else 'vla' if k < 66 else 'vln'); x = note(kd, k); L = min(x.shape[1] - N(.3), N(8)); tot = N(d + r); y = np.zeros((2, tot)); p = 0; X = N(1.6)
            while p < tot:
                seg = x[:, :L].copy(); w = np.ones(L); w[-X:] = np.cos(np.linspace(0, np.pi / 2, X)); 
                if p: seg = x[:, N(.25):N(.25) + L].copy(); w[:X] = np.sin(np.linspace(0, np.pi / 2, X))
                e = min(tot, p + L); y[:, p:e] += (seg * w)[:, :e - p]; p += L - X
            q = T(tot); env = np.clip(q / a, 0, 1) ** 1.3 * np.clip((d + r - q) / r, 0, 1) ** 1.6; 
            if sw: env *= 1 + sw * np.sin(np.pi * np.clip(q / d, 0, 1)) ** 2
            c = 1500 + 3800 * v; y = np.stack([sos(z, 'low', min(c, 6500), 1) for z in y]); s.add('str', y * env, t, v * .42)
    def pad(s, t, d, ks, v=.4, a=3, r=5, cut=900):
        n = N(d + r); q = T(n); env = np.clip(q / a, 0, 1) ** 1.5 * np.clip((d + r - q) / r, 0, 1) ** 1.8; out = np.zeros((2, n))
        for k in ks:
            f = 440 * 2 ** (((m(k) if isinstance(k, str) else k) - 69) / 12)
            for det, pan in ((-.055, .15), (.045, .85), (.0, .5), (.09, .3)): ph = 2 * np.pi * np.cumsum(f * 2 ** ((det + .03 * np.sin(2 * np.pi * u(.08, .2) * q + u(0, 6))) / 12)) / SR; w = sum(np.sin(h * ph) / h ** 1.25 * np.exp(-(h * f / cut) ** 2) for h in range(1, 12) if h * f < 4 * cut); out[0] += w * np.cos(pan * 1.57); out[1] += w * np.sin(pan * 1.57)
        lfo = 1 + .18 * np.sin(2 * np.pi * .07 * q + u(0, 6)); s.add('pad', out * env * lfo, t, v * .13)
    def sub(s, t, d, k, v=.4, a=2, r=3): n = N(d + r); q = T(n); f = 440 * 2 ** ((m(k) - 69) / 12); y = (np.sin(2 * np.pi * f * q) + .25 * np.sin(4 * np.pi * f * q)) * np.clip(q / a, 0, 1) * np.clip((d + r - q) / r, 0, 1) ** 1.5; s.add('sub', np.stack([y, y]), t, v * .3)
    def mix(s, wet=dict(pno=.55, str=.5, pad=.3, sub=0.), t60=4.8, tail=5):
        L = s.n + N(tail); out = np.zeros((2, L)); snd = np.zeros((2, L))
        for k, x in s.dry.items(): out[:, :s.n] += x; snd[:, :s.n] += x * wet.get(k, .4)
        for c in range(2): h = ir(t60, 1.6, pre=.03, cut=7000); o = snd[c] * .8 + snd[1 - c] * .2; out[c] += signal.fftconvolve(o, h)[:L] * 1.0
        return fade(out, .05, tail * .9)
CUES = {}
def cue(f): CUES[f.__name__] = f; return f
def tune(c, notes, v, d=8): [c.pno(t * c.b, k, v * g, d) for t, k, g in notes]

@cue
def dawn():  # D major, very still: the light comes up under an open fifth
    c = Cue(72, 58); b = c.b; c.pad(0, 30, ['D2', 'A2', 'D3'], .45, 6, 6, 500); c.st(6 * b, 10 * b, ['D3', 'A3'], .28, 4, 3)
    tune(c, [(4, 'A4', 1), (6, 'F#4', .8), (7, 'E4', .75), (10, 'B4', .95), (12, 'A4', .8), (15, 'D4', .8), (18, 'A4', .95), (20, 'D5', 1), (21.5, 'C#5', .8), (24, 'F#4', .85), (27, 'E4', .7)], .5)
    tune(c, [(4, 'D3', .7), (10, 'G2', .8), (18, 'B2', .8), (24, 'A2', .8), (32, 'D3', .8), (36, 'G2', .85), (40, 'B2', .8), (44, 'A2', .8), (52, 'D2', .9)], .42, 9)
    for t, ch in ((16, ['B2', 'F#3', 'D4']), (22, ['A2', 'E3', 'C#4']), (30, ['D3', 'A3', 'F#4']), (36, ['G2', 'D3', 'B3', 'F#4']), (41, ['B2', 'F#3', 'D4', 'A4']), (46, ['A2', 'E3', 'B3', 'E4'])): c.st(t * b, 5.2 * b, ch, .34 + .004 * t, 2.2, 2.6, sw=.25)
    c.st(52 * b, 9 * b, ['D2', 'A2', 'F#3', 'D4', 'E5'], .4, 2.4, 5); c.pad(30 * b, 34, ['D3', 'F#3', 'A3'], .3, 8, 8, 800); tune(c, [(33, 'F#5', .8), (35, 'E5', .7), (38, 'D5', .8), (42, 'A4', .8), (43.5, 'B4', .7), (47, 'E5', .75), (53, 'A5', .7), (56, 'F#5', .6), (60, 'E5', .5)], .42); return c.mix()
@cue
def ascent():  # E minor opening to G: a pulse that never quite becomes a rhythm
    c = Cue(70, 84); b = c.b; ch = [('E2', ['E3', 'B3', 'G4']), ('C2', ['E3', 'G3', 'E4']), ('G2', ['D3', 'B3', 'G4']), ('D2', ['F#3', 'A3', 'F#4'])]; c.pad(0, 20, ['E2', 'B2'], .5, 5, 5, 420)
    for i in range(11):
        root, up = ch[i % 4]; t = (4 + i * 8) * b; g = min(1, .25 + i * .085) * (1 if i < 9 else .75); c.sub(t, 7.4 * b, root, .55 * g, .6, 1.2)
        for k in range(16):
            if i > 0 and (k % 8 not in (3, 6)): x = note('vlc', m(root) + (12 if k % 4 != 2 else 19))[:, N(.12):N(.12) + N(.62)]; x = fade(x, .035, .42); c.add('str', np.stack([sos(z, 'low', 900 + 1300 * g, 1) for z in x]), t + k * b / 2 + R.normal() * .008, .15 * g * (1.2 if k % 8 == 0 else .8))
        if i > 1: c.st(t, 7.2 * b, up, .20 + .36 * g, 1.8, 1.6, sw=.2)
        if i > 4: c.st(t, 7.4 * b, [['B5'], ['C5', 'G5'], ['B4', 'D5'], ['A4', 'D5']][i % 4] if i % 4 else ['B4', 'G5'], .16 + .3 * g, 2.4, 1.8, 'vln')
        if i % 2 == 0: tune(c, [((4 + i * 8), 'B4', 1), (4 + i * 8 + 3, 'G4', .8)], .34)
    c.st(92 * b, 3, ['G2', 'D3', 'B3', 'D5'], .4, 1, 4); return c.mix(t60=4)
@cue
def transit():  # F lydian drift, almost nothing happens
    c = Cue(84, 50); b = c.b
    for t, p in ((0, ['F2', 'C3', 'E3', 'A3']), (15, ['D2', 'A2', 'E3', 'F3']), (30, ['A2', 'E3', 'G3', 'B3']), (45, ['E2', 'B2', 'D3', 'G3']), (59, ['F2', 'C3', 'G3', 'B3'])): c.pad(t, 14, p, .5, 5, 7, 700); c.sub(t, 13, p[0], .3, 5, 5)
    tune(c, [(4, 'E5', 1), (5, 'B4', .7), (13, 'A4', .9), (15, 'C5', .8), (23, 'B4', .9), (24, 'E5', .7), (26.5, 'G5', .8), (35, 'D5', .9), (38, 'B4', .75), (45, 'E5', .8), (46, 'G5', .7), (49, 'C6', .7), (56, 'B5', .6), (60, 'E5', .6)], .42, 9); tune(c, [(9, 'F2', .8), (20, 'D3', .8), (31, 'A2', .8), (41, 'E2', .8), (52, 'F2', .8)], .36, 9)
    c.st(33, 9, ['E5'], .20, 5, 5, 'vln'); c.st(48, 9, ['B4', 'D5'], .2, 5, 5, 'vln'); c.st(61, 12, ['A4', 'E5'], .22, 5, 6, 'vln'); c.st(61, 12, ['F2', 'C3'], .24, 5, 6); return c.mix(t60=6.5, tail=6)
@cue
def mars():  # C and G in the basses, then the horizon: E flat, A flat, and a C major that arrives late
    c = Cue(76, 54); b = c.b; c.sub(0, 26, 'C2', .7, 6, 6); c.st(1, 14, ['C2', 'G2'], .42, 6, 5); c.pad(4, 24, ['C2', 'G2', 'C3'], .5, 8, 8, 380); tune(c, [(6, 'G4', .8), (9, 'Eb4', .7), (14, 'D4', .7)], .34, 9)
    for t, d, k, v in ((15, 9, ['Eb2', 'Bb2', 'G3', 'Bb3'], .38), (24, 9, ['Ab2', 'Eb3', 'C4', 'G4'], .46), (33, 9, ['F2', 'C3', 'Ab3', 'Eb4', 'C5'], .54), (42, 8, ['G2', 'D3', 'C4', 'G4', 'D5'], .6), (50.5, 14, ['C2', 'G2', 'C3', 'G3', 'E4', 'C5', 'G5'], .66)): c.st(t, d, k, v, 2.8, 3.2, sw=.25); c.sub(t, d, k[0] if m(k[0]) < 44 else 'Ab1', .55, 2.5, 3)
    for t, k in ((24, 'Eb5'), (28.5, 'D5'), (33, 'C5'), (37.5, 'F5'), (42, 'G5')): c.st(t, 4.6, k, .34, 1.8, 2, 'vln')
    tune(c, [(50.5 / b, 'C3', 1), (52 / b, 'E5', .8), (55 / b, 'G4', .8), (59 / b, 'D5', .7), (63 / b, 'E4', .7), (67 / b, 'C5', .55)], .44, 9); return c.mix(t60=6.5, tail=6)
@cue
def city():  # A minor in a slow three, a tune somebody's grandmother would half remember
    c = Cue(78, 66); b = c.b; H = [('A2', ['E3', 'C4']), ('F2', ['C3', 'A3']), ('D3', ['A3', 'F4']), ('E2', ['B3', 'G#3']), ('A2', ['E3', 'C4']), ('G2', ['D3', 'B3']), ('C3', ['G3', 'E4']), ('E2', ['D4', 'G#3'])]
    for i in range(24):
        r, up = H[i % 8]; t = 3 * i + 2; g = .8 if i < 8 else 1; tune(c, [(t, r, .9 * g), (t + 1, up[0], .55 * g), (t + 2.02, up[1], .5 * g)], .40, 5)
    mel = [(0, 'E5', 2.6), (3, 'C5', 1.8), (5, 'D5', .8), (6, 'F5', 2.6), (9, 'E5', 1.7), (11, 'B4', .8), (12, 'C5', 2.7), (15, 'B4', 1.7), (17, 'G4', .8), (18, 'E4', 2.8), (21, 'G#4', 2.6)]
    tune(c, [(2 + t, k, .9) for t, k, _ in mel], .38, 5); [c.st((26 + t) * b, d * b, m(k) - 12, .46, .35, .8, 'vla' if m(k) - 12 >= 48 else 'vlc') for t, k, d in mel]
    for i in range(8, 24): r, up = H[i % 8]; c.st((3 * i + 2) * b, 2.8 * b, [r] + ([up[0]] if i > 11 else []), .22, 1.0, 1.4)
    tune(c, [(50 + t, k, .8) for t, k, _ in mel[:9]], .36, 6); [c.st((50 + t) * b, d * b, k, .28, .8, 1.2, 'vln') for t, k, d in mel]; c.st(74 * b, 5, ['A2', 'E3', 'C4', 'E4'], .3, 1.5, 5); tune(c, [(74, 'A2', .9), (75, 'E4', .6), (76, 'B4', .5)], .4, 9); return c.mix(t60=4.2)
@cue
def home():  # the dawn tune again, lower and nearer, as if off a worn tape
    c = Cue(80, 54); b = c.b; tune(c, [(1, 'F4', 1), (3, 'D4', .8), (4, 'C4', .75), (7, 'G4', .95), (9, 'F4', .8), (12, 'Bb3', .8), (15, 'F4', .95), (17, 'Bb4', 1), (18.5, 'A4', .8), (21, 'D4', .85), (24, 'C4', .7), (29, 'F4', .9), (31, 'D4', .8), (32, 'C4', .7), (35, 'G4', .9), (37, 'Bb4', .85), (40, 'F5', .9), (43, 'D5', .8), (46, 'C5', .75), (49, 'F4', .8), (53, 'D5', .7), (57, 'Bb4', .7), (62, 'F4', .5)], .46, 8)
    tune(c, [(1, 'Bb2', .8), (7, 'Eb2', .8), (12, 'G2', .8), (15, 'D3', .7), (21, 'G2', .8), (24, 'F2', .8), (29, 'Bb2', .8), (35, 'Eb2', .85), (40, 'Bb2', .8), (43, 'G2', .8), (46, 'F2', .8), (52, 'Eb2', .8), (57, 'Bb1', .9)], .38, 9)
    for t, d, k, v in ((21, 7, ['G2', 'D3', 'Bb3'], .24), (29, 5.5, ['Bb2', 'F3', 'D4'], .32), (35, 4.6, ['Eb3', 'Bb3', 'G4'], .38), (40, 2.8, ['D3', 'Bb3', 'F4'], .42), (43, 2.8, ['G2', 'D3', 'Bb3', 'G4'], .42), (46, 5.4, ['F2', 'C3', 'G3', 'A3', 'F4'], .42), (52, 4.6, ['Eb2', 'Bb2', 'G3', 'D4', 'Bb4'], .42), (57, 8, ['Bb1', 'F2', 'Bb2', 'F3', 'D4', 'C5'], .38)): c.st(t * b, d * b, k, v, 2, 3.4, sw=.2)
    y = c.mix(t60=4.4, tail=6); n = y.shape[1]; w = np.cumsum(1 + .0011 * np.sin(2 * np.pi * .47 * T(n)) + .0009 * np.interp(np.arange(n), np.linspace(0, n, 60), R.normal(size=60))); return np.stack([np.interp(w, np.arange(n), z) for z in y])
