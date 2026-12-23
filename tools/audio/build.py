#!/usr/bin/env python
"""Build assets/audio. build.py [ids...] [--jobs 3]. Renders, levels, encodes to mp3 and measures the decoded result (report: /tmp/audio_report.json)."""
import sys, json, re, os, subprocess, tempfile, zlib, time
sys.path.insert(0, os.path.dirname(__file__))
from concurrent.futures import ProcessPoolExecutor
import numpy as np
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..')); OUT = ROOT + '/assets/audio'
s = open(ROOT + '/src/lib/audio/manifest.js').read(); MAN = json.loads(s[s.index('{', s.index('export default')):].rstrip().rstrip(';'))
MARGIN = .12
LOUD = {'launch_rumble': -15, 'launch_crackle': -19, 'maxq_buffet': -16, 'reentry_roar': -16, 'retro_burn': -16, 'launch_ignition': -14}   # loops sit at -23 LUFS unless listed
HOT = {'stage_bang': -9, 'touchdown': -9, 'parachute': -10, 'hatch_close': -13, 'hatch_open': -15, 'airlock_door': -14}                       # one-shots: loudest 100 ms, K-weighted dB
def enc(x, path, br):  # br: kbit/s, or 'V5' for LAME quality
    x = np.atleast_2d(x); q = ['-q:a', br[1:]] if isinstance(br, str) else ['-b:a', f'{br}k']; p = subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', '48000', '-ac', str(len(x)), '-i', '-', '-c:a', 'libmp3lame', *q, '-map_metadata', '-1', path], input=x.T.astype(np.float32).tobytes(), capture_output=True); assert p.returncode == 0, p.stderr
def loud100(x):
    from dsp import kw, uniform_filter1d
    p = (kw(np.pad(np.atleast_2d(x), ((0, 0), (0, 4800)))) ** 2).mean(0); return 10 * np.log10(uniform_filter1d(p, 4800).max() + 1e-12)
def build(id):
    import dsp; from dsp import db, limit, lufs, sos, SR
    t0 = time.time(); d = MAN[id]; h = zlib.crc32(id.encode()); rows = []
    if id.startswith('music_'):
        import music; dsp.seed(h); x = music.CUES[id[6:]](); x = sos(x, 'high', 24); x = x * db(-20 - lufs(x)); x = limit(x, db(-1.8), .006); files = [(id, x, 'V6')]
    elif d.get('loop'):
        import loops; dsp.seed(h); n = int(d['loop'] * SR); x = loops.L[id](n); assert x.shape[-1] == n; x = dsp.filt(x, lambda f: 1 / np.sqrt(1 + (14 / f) ** 6)); x = x * db(LOUD.get(id, -23) - lufs(x)); t3 = np.concatenate([x, x, x], -1); t3 = limit(t3, db(-1.8), .005); m = int(MARGIN * SR); x = t3[..., n - m:2 * n + m]; st = x.ndim > 1
        files = [(id, x, (112 if id in LOUD else 88) if st else 56)]
    else:
        import oneshots; f, n = oneshots.S[id]; n = d.get('n', 1); X = []
        for i in range(n):
            dsp.seed(h + 101 * i); x = f(i); x = np.pad(x, ((0, 0),) * (x.ndim - 1) + ((96, 960),)); x = sos(x, 'high', 18); a = np.abs(np.atleast_2d(x)).max(0); e = len(a) - np.argmax(a[::-1] > a.max() * 6e-4); x = dsp.fade(x[..., :min(len(a), e + 480)], .001, .012); X.append(x)
        g = np.mean([loud100(x) for x in X]); X = [x * db(.7 * (g - loud100(x))) for x in X]; tgt = HOT.get(id, -17); g = np.mean([loud100(x) for x in X]); X = [x * db(tgt - g) for x in X]
        if id in LOUD: X = [x * db(LOUD[id] - lufs(x)) for x in X]
        files = [(f'{id}_{i + 1}' if d.get('n') else id, limit(x, db(-1.8), .0012), 128 if x.ndim > 1 else 80 if x.shape[-1] < SR * 3 else 64) for i, x in enumerate(X)]
    for name, x, br in files:
        p = f'{OUT}/{name}.mp3'; enc(x, p, br); y = dsp.load(p, x.ndim < 2); y = np.atleast_2d(y)
        r = {'id': name, 'kb': round(os.path.getsize(p) / 1024, 1), 's': round(x.shape[-1] / SR, 2), 'lufs': round(float(lufs(y)), 1), 'l100': round(float(loud100(y)), 1), 'dc': round(float(np.abs(y.mean(-1)).max()), 5)}
        up = dsp.signal.resample_poly(y, 4, 1, axis=-1); r['tp'] = round(20 * float(np.log10(np.abs(up).max() + 1e-9)), 2)
        S = np.abs(np.fft.rfft(y[0])) ** 2; fr = np.fft.rfftfreq(y.shape[-1], 1 / SR); tot = S.sum() + 1e-12; r['bands'] = [round(10 * float(np.log10(S[(fr >= a) & (fr < b)].sum() / tot + 1e-9))) for a, b in ((0, 60), (60, 250), (250, 1000), (1000, 4000), (4000, 20000))]
        if d.get('loop'):  # seam as the browser plays it: jump from loopEnd to loopStart, compared with ordinary sample steps
            a, b = int(MARGIN * SR), int((MARGIN + d['loop']) * SR); z = y[0]; j = np.concatenate([z[b - 480:b], z[a:a + 480]]); r['seam'] = round(float(abs(j[480] - j[479]) / (np.percentile(np.abs(np.diff(z)), 99) + 1e-9)), 2); r['seam_err'] = round(float(np.abs(z[a:a + 480] - z[b:b + 480]).max() / (np.abs(z).max())), 3)
        rows.append(r)
    return id, rows, round(time.time() - t0, 1)
if __name__ == '__main__':
    a = sys.argv[1:]; jobs = 3
    if '--jobs' in a: k = a.index('--jobs'); jobs = int(a[k + 1]); del a[k:k + 2]
    ids = [i for i in (a or MAN) if i in MAN] if a else [i for i in MAN if not i.startswith('music_')]; rep = json.load(open('/tmp/audio_report.json')) if os.path.exists('/tmp/audio_report.json') else {}; bad = 0
    with ProcessPoolExecutor(jobs) as ex:
        fs = {i: ex.submit(build, i) for i in ids}
        for i, f in fs.items():
            try: _, rows, dt = f.result(); rep[i] = rows; [print(f"{r['id']:20s} {r['kb']:7.1f}k {r['s']:6.2f}s LUFS {r['lufs']:6.1f} l100 {r['l100']:6.1f} TP {r['tp']:5.1f} dc {r['dc']:.4f} {r['bands']} {('seam %s err %s' % (r['seam'], r['seam_err'])) if 'seam' in r else ''}") for r in rows]
            except Exception as e: bad += 1; print('FAILED', i, repr(e))
    json.dump(rep, open('/tmp/audio_report.json', 'w')); print('failed', bad, 'total MB', round(sum(os.path.getsize(f'{OUT}/{f}') for f in os.listdir(OUT)) / 1e6, 2))
