# Reads what tools/listen.mjs wrote and says what a listener would notice.   uv run --offline --with numpy --with scipy python tools/listen_measure.py <folder> [names..] [--check] [--time]
# Loudness follows ITU-R BS.1770 (K weighting): M = over 0.4 s, S = over 3 s, LUFS. For each single sound: how far it lifts any third of an octave above what was there in the second before.
import json, sys, os
import numpy as np
from scipy.io import wavfile
from scipy.signal import bilinear_zpk, lfilter, butter, sosfilt, stft, resample_poly
av = sys.argv[1:]; flags = {x for x in av if x.startswith('--')}; av = [x for x in av if not x.startswith('--')]
D = av[0]; names = av[1:] or sorted(f[:-4] for f in os.listdir(D) if f.endswith('.wav') and os.path.exists(os.path.join(D, f[:-4] + '.json')))
db = lambda e: 10 * np.log10(np.maximum(e, 1e-12))
def kw(x, sr):  # the two filters of BS.1770, for any rate
    f0, G, Q = 1681.974450955533, 3.999843853973347, 0.7071752369554196; K = np.tan(np.pi * f0 / sr); Vh = 10 ** (G / 20); Vb = Vh ** 0.4996667741545416; a0 = 1 + K / Q + K * K
    x = lfilter([(Vh + Vb * K / Q + K * K) / a0, 2 * (K * K - Vh) / a0, (Vh - Vb * K / Q + K * K) / a0], [1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0], x, axis=0)
    f0, Q = 38.13547087602444, 0.5003270373238773; K = np.tan(np.pi * f0 / sr); a0 = 1 + K / Q + K * K
    return lfilter([1, -2, 1], [1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0], x, axis=0)
def load(n):
    sr, x = wavfile.read(os.path.join(D, n + '.wav')); return sr, x.astype(np.float64) / 32767, json.load(open(os.path.join(D, n + '.json')))
def loud(k, sr, win, hop=0.1):  # LUFS over win seconds, every hop
    e = np.concatenate([[0], np.cumsum((k ** 2).sum(1))]); h = int(hop * sr); w = int(win * sr); i = np.arange(0, len(k) - w, h); return (i + w) / sr, -0.691 + db((e[i + w] - e[i]) / w)
if '--check' in flags:
    sr, x, j = load('check'); m = np.abs(x).max(1); tone = [e for e in j['log'] if e['k'] == 'tone'][0]; t0 = tone['t']; got = []
    s = sosfilt(butter(4, [900, 1100], 'bandpass', fs=sr, output='sos'), x[:, 0]); env = np.sqrt(np.convolve(s ** 2, np.ones(240) / 240, 'same'))
    for i in range(tone['n']):
        a = int((t0 + i - j['lead']) * sr); w = np.abs(x[max(0, a - 2400):a + 4800, 0]); got.append((np.argmax(w > 0.05) - min(a, 2400)) / sr * 1000)
    seg = x[int((t0 - j['lead']) * sr) + 480:, 0][:1920]; f = np.fft.rfftfreq(1 << 18, 1 / sr)[np.argmax(np.abs(np.fft.rfft(seg * np.hanning(len(seg)), 1 << 18)))]
    print(f"20 beats of 50 ms, one a second: found {min(got):+.2f} to {max(got):+.2f} ms from where they belong; pitch {f:.1f} Hz for 1000; holes {j['gaps']}; clocks {j['clock']}")
def bands(x, sr):
    n = 2048; f, t, Z = stft(x.sum(1) / 2, sr, nperseg=n, noverlap=n - 480, boundary=None, padded=False); P = np.abs(Z) ** 2; c = 1000 * 2 ** (np.arange(-13, 13) / 3)
    B = np.array([P[(f >= a * 2 ** (-1 / 6)) & (f < a * 2 ** (1 / 6))].sum(0) for a in c]); return c, t + n / 2 / sr * 0, db(B)
for n in names:
    sr, x, j = load(n); T = lambda t: t - j['lead']; k = kw(x, sr); tm, M = loud(k, sr, 0.4); ts, S = loud(k, sr, 3.0, 0.5); dur = len(x) / sr; up = np.abs(resample_poly(x, 4, 1, axis=0)).max()
    act = M[M > -70]; I = -0.691 + db(np.mean(10 ** ((act[act > (db(np.mean(10 ** (act / 10)))) - 10]) / 10))) + 0.691 if len(act) else -99
    red = np.array([r for r in j['red'] if r[0] > 1.5] or [[0, 0, 0]]);  # the meter starts pinned and lets go in the first second
    lr = np.sqrt(np.mean(x[:, 0] ** 2)), np.sqrt(np.mean(x[:, 1] ** 2))
    print(f"\n=== {n}: {j['about']}   {dur:.0f} s, average {I:.1f} LUFS, loudest 0.4 s {M.max():.1f}, true peak {20 * np.log10(up + 1e-9):+.1f} dBFS, left minus right {20 * np.log10((lr[0] + 1e-9) / (lr[1] + 1e-9)):+.1f} dB; compressor up to {red[:, 1].min():.1f} dB, limiter up to {red[:, 2].min():.1f} dB, working {100 * np.mean(red[:, 2] < -1):.0f} % of the time; holes {j['gaps']}, clocks {j['clock']}")
    marks = [(T(t), m) for t, m in j['marks']] + [(dur, 'end')]
    if marks[0][0] > 1: marks.insert(0, (0, 'start'))
    env = np.array(j['env']); 
    for (a, m), (b, _) in zip(marks, marks[1:]):
        q = (tm > a + 0.4) & (tm <= b); e = env[int(max(0, a) / j['envStep']):max(int(max(0, a) / j['envStep']) + 1, int(b / j['envStep']))]
        L = f"M {np.median(M[q]):6.1f} ({np.percentile(M[q], 5):6.1f} .. {M[q].max():6.1f})" if q.any() else 'M  (too short)'
        print(f"  {a:6.1f} s  {m[:64]:64s} {L}   " + ' '.join(f"{bn[:4]} {db(np.mean(10 ** (e[:, i] / 10))):.0f}" for i, bn in enumerate(j['buses']) if len(e)))
    if '--time' in flags:
        for i in range(0, len(ts)): print(f"   {ts[i]:6.1f} s  S {S[i]:6.1f}  " + '#' * int(max(0, S[i] + 70)))
    # jumps: 0.4 s level against 1.2 s before, sustained
    w = 12; d = np.array([np.median(M[i:i + w]) - np.median(M[i - w:i]) if M[i - w:i].max() > -75 or M[i:i + w].max() > -75 else 0 for i in range(w, len(M) - w)]) if len(M) > 2 * w else np.array([])
    i = 0; out = []
    while i < len(d):
        if abs(d[i]) > 9: 
            q = i + np.argmax(np.abs(d[i:i + 15])); out.append(f"{tm[q + w] - 0.4:.1f} s {d[q]:+.0f} dB ({np.median(M[q:q + w]):.0f} to {np.median(M[q + w:q + 2 * w]):.0f})"); i = q + 15
        else: i += 1
    if out: print('  jumps over 9 dB:', '; '.join(out))
    c, bt, B = bands(x, sr); drown = {}
    for e in j['log']:
        if e['k'] != 'begin' or e['loop'] or e['id'].startswith('music'): continue
        t = T(e['t']); p = (bt > t - 1.1) & (bt < t - 0.06); q = (bt > t - 0.01) & (bt < t + min(1.2, e['dur']))
        if p.sum() < 20 or q.sum() < 3: continue
        lift = (np.percentile(B[:, q], 97, axis=1) - np.percentile(B[:, p], 90, axis=1)); g = np.percentile(B[:, q], 97, axis=1) > -95; b_ = np.where(g, lift, -99); drown.setdefault(e['id'], []).append((round(float(b_.max()), 1), round(t, 1), e['vol'], e.get('d'), int(c[np.argmax(b_)])))
    print('  single sounds, dB above what was there before, best third of an octave [median, worst .. best], count, (volume, metres) of the worst:')
    for id_, L in sorted(drown.items(), key=lambda z: np.median([l[0] for l in z[1]])):
        v = [l[0] for l in L]; wl = min(L); print(f"    {id_:18s} {np.median(v):5.1f} [{min(v):5.1f} .. {max(v):5.1f}] x{len(L)}  vol {wl[2]} at {wl[3]} m, {wl[1]} s, {wl[4]} Hz" + ('   DROWNS' if np.median(v) < 3 else ''))
    ends = {}; begun = {}
    for e in j['log']:
        if e['k'] == 'begin' and e['loop']: begun[e['n']] = e
        if e['k'] == 'end': ends[e['n']] = e['t']
    print('  loops:', '; '.join(f"{e['id']} {T(e['t']):.1f}-{T(ends[u]):.1f}" if u in ends else f"{e['id']} {T(e['t']):.1f}- still on (vol {e['vol']}{', ' + str(e['d']) + ' m' if 'd' in e else ''})" for u, e in begun.items()))
    dead = [e['id'] for e in j['log'] if e['k'] == 'ask' and e.get('dead')]; print('  asked for and never played:', dead or 'none', '| errors:', [e[:140] for e in j['errors']] or 'none')
