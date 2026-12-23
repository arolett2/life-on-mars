#!/usr/bin/env python
"""Measure every file in assets/audio, as the browser decodes it. Changes nothing and plays nothing.
  tools/slot uv run --offline --with numpy --with scipy python tools/audio/check_files.py [ids or beginnings...] [--full] [--big] [--afconvert] [--json out.json] [--keep dir]
Prints one line a file, then the families, then everything over a limit (LIM below). Exit code 1 if a hard limit is broken (a click, a gap, clipping, a late start).
Decoding: hidden, muted Chromium (tools/browser.mjs) with decodeAudioData, so the mp3 padding is what the game gets. --afconvert uses the Mac's own decoder instead; it leaves the padding in
some files, so silences at the start are then too long and seams not exact. --full: all numbers. --big: the course over time of the large sounds. --keep: leave the decoded floats there.
Words: l100 = loudest 100 ms, K-weighted dB. on = ms until the sound comes within 30 dB of its loudest 5 ms (30 dB under is about where a one-shot becomes audible in a quiet bed). atk = the same for 6 dB.
seam = jump of the wave from loopEnd to loopStart against the largest ordinary steps (above 1.5 is a click). hiss = energy above 3 kHz in the 3 ms at the seam against the loudest 1 % elsewhere, dB.
step = level 80 ms before against 80 ms after the seam, dB, and usual = the 95 % value of the same thing elsewhere in the file. event = how far the loudest 100 ms stand above the median: returns every round.
swing = 5 to 95 % range of the 100 ms loudness in a loop, dB: a large one is heard as the same swell every round. band event = the same per band (60-250, 250-1k, 1-4k, 4-12k Hz), finds one drip or creak in a quiet bed.
dead = ms at the start with nothing above -50 dB of the peak: pure lag. on without dead is a soft beginning, which may be meant. crest = peak over mean, dB: noise has 12 to 14, below 10 it has been squashed. kurt: noise 0, a sine -1.5.
small = what is lost, in loudness, on speakers that give nothing below 150 Hz (a laptop), dB.
tone = strongest steady tone, dB over the noise in its critical band (above 6 heard as a tone, above 15 dominates), with level under the whole sound."""
import sys, os, json, re, subprocess, tempfile, time
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from scipy import signal
from scipy.ndimage import uniform_filter1d, median_filter
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(HERE + '/../..'); OUT = ROOT + '/assets/audio'; SR = 48000; MARGIN = .12
_s = open(ROOT + '/src/lib/audio/manifest.js').read(); MAN = json.loads(_s[_s.index('{', _s.index('export default')):].rstrip().rstrip(';'))
LIM = dict(tp=-1.0, dc=.002, dead=15, slow=30, on=15, seam=1.5, hiss=6, tail=-50, head=-20, spread=4, same=.95, tone=15, swing=8, event=12, crest=10, small=6)
SOFT = re.compile(r'breath|regulator|cloth|servo|wind_gust|tram_far|suit_press|airlock_cycle|launch_ignition|engine_cutoff|music_|pour|tape_start|tape_stop|hull_creak|paper|door_|hatch_|roller|lift_|rover_st|tool_|lox_burst|helmet|seatbelt|lever|case_open')  # may swell in
TONAL = re.compile(r'alarm_|count_|ui_|glass|drip|pa_chime|piano|music_|tram_bell|floodlight|fridge|neon|squelch')  # tones belong there
BIG = ['launch_ignition', 'launch_rumble', 'launch_crackle', 'maxq_buffet', 'reentry_roar', 'retro_burn', 'touchdown', 'stage_bang_1', 'stage_bang_2', 'parachute', 'engine_cutoff', 'wind_mars']
OCT = [31.5, 63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000]
NODE = """
import http from 'node:http'; import fs from 'node:fs'; const [,, root, out, ...names] = process.argv; const { launch } = await import('file://' + root + '/tools/browser.mjs');
const srv = http.createServer((q, s) => { const n = decodeURIComponent(q.url.slice(1)); if (q.method === 'POST') { const w = fs.createWriteStream(out + '/' + n + '.f32'); q.pipe(w); w.on('finish', () => s.end('ok')); return; }
  if (n === 't') { s.writeHead(200, { 'content-type': 'text/html' }); return s.end('<title>t</title>'); } if (!names.includes(n)) return s.writeHead(404).end(); fs.createReadStream(root + '/assets/audio/' + n + '.mp3').pipe(s); });
await new Promise((r) => srv.listen(0, '127.0.0.1', r)); const { b, p } = await launch({ w: 64, h: 64 });
try { await p.goto('http://127.0.0.1:' + srv.address().port + '/t'); const info = await p.evaluate(async (names) => { const ac = new OfflineAudioContext(1, 8, 48000), o = {};
  for (const n of names) { const a = await ac.decodeAudioData(await (await fetch('/' + n)).arrayBuffer()), c = a.numberOfChannels, x = new Float32Array(a.length * c); for (let k = 0; k < c; k++) x.set(a.getChannelData(k), k * a.length); await fetch('/' + n, { method: 'POST', body: x.buffer }); o[n] = c; } return o; }, names); fs.writeFileSync(out + '/info.json', JSON.stringify(info)); } finally { await b.close(); srv.close(); }
"""
def decode(names, d, af=False):
    if not af:
        js = d + '/decode.mjs'; open(js, 'w').write(NODE); r = subprocess.run(['node', js, ROOT, d, *names], capture_output=True, text=True)
        if r.returncode == 0: return json.load(open(d + '/info.json')), 'chromium'
        raise SystemExit('the hidden browser did not decode (use --afconvert to do without):\n' + r.stderr[-1500:])
    info = {}
    for n in names:
        w = f'{d}/{n}.wav'; subprocess.run(['/usr/bin/afconvert', '-f', 'WAVE', '-d', 'LEF32', f'{OUT}/{n}.mp3', w], check=True); b = open(w, 'rb').read(); i = 12
        while b[i:i + 4] != b'data':
            if b[i:i + 4] == b'fmt ': c = int.from_bytes(b[i + 10:i + 12], 'little')
            i += 8 + int.from_bytes(b[i + 4:i + 8], 'little')
        x = np.frombuffer(b[i + 8:i + 8 + int.from_bytes(b[i + 4:i + 8], 'little')], np.float32); x[:len(x) // c * c].reshape(-1, c).T.astype(np.float32).tofile(f'{d}/{n}.f32'); info[n] = c; os.remove(w)
    return info, 'afconvert'

dB = lambda e: 10 * np.log10(np.maximum(e, 1e-14))
def kw(x): y = signal.lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, 0.73248077421585], x); return signal.lfilter([1, -2, 1], [1, -1.99004745483398, 0.99007225036621], y)
def blocks(k, w, h):
    c = np.concatenate([[0], np.cumsum((k ** 2).sum(0))]); n = k.shape[-1]; i = np.arange(0, max(1, n - w + 1), h); return -.691 + dB((c[np.minimum(i + w, n)] - c[i]) / w)
def lufs(k):
    if k.shape[-1] < SR * .4: return float(-.691 + dB((k ** 2).mean(-1).sum()))
    b = blocks(k, int(.4 * SR), int(.1 * SR)); b = b[b > -70]
    if not len(b): return -99.
    g = -.691 + dB(np.mean(10 ** ((b + .691) / 10))) - 10; b = b[b > g]; return float(-.691 + dB(np.mean(10 ** ((b + .691) / 10))))
def rms_env(x, w, h): return dB(uniform_filter1d((x ** 2).mean(0), max(1, w), mode='constant')[::h])
def octaves(x):
    f, P = signal.welch(x, SR, nperseg=min(16384, x.shape[-1]), axis=-1); P = P.mean(0); d = f[1] - f[0]; return [float(dB(P[(f >= c / 2 ** .5) & (f < c * 2 ** .5)].sum() * d)) for c in OCT], f, P
def tones(x):
    nps = min(32768, x.shape[-1]); f, P = signal.welch(x, SR, nperseg=nps, axis=-1); P = P.mean(0); d = f[1] - f[0]; tot = P.sum() * d; out = []; floor = median_filter(P, 2 * int(max(4, 40 / d)) + 1)
    for i in signal.argrelmax(P, order=3)[0]:
        if f[i] < 40 or f[i] > 16000 or P[i] < 5 * floor[i]: continue
        a, b = max(0, i - 3), i + 4; t = P[a:b].sum() * d - floor[i] * d * 7; bw = 25 + 75 * (1 + 1.4 * (f[i] / 1000) ** 2) ** .69; m = (f > f[i] - bw / 2) & (f < f[i] + bw / 2); m[a:b] = False; nz = (np.median(P[m]) if m.any() else floor[i]) * bw
        if t > 0: out.append((round(float(f[i]), 1), round(float(dB(t) - dB(nz)), 1), round(float(dB(t) - dB(tot)), 1)))
    # what matters: clear of the noise round it and not far under the whole
    return sorted([o for o in out if o[2] > -35], key=lambda o: -min(o[1], o[2] + 40))[:4]
def seam(x, a, b):
    """x[:, b-1] is followed by x[:, a] in the engine"""
    b = min(b, x.shape[-1]); s = np.concatenate([x[:, max(a, b - 9600):b], x[:, a:a + 9600]], 1); m = s.shape[1] - min(9600, b - a); body = x[:, a:b]; df = np.abs(np.diff(body, axis=1)); ref = max(float(np.percentile(df, 99.5)), 1e-7)
    j = float(np.abs(s[:, m] - s[:, m - 1]).max()); so = signal.butter(4, 3000, 'high', fs=SR, output='sos'); w = 144; hb = uniform_filter1d((signal.sosfilt(so, body, axis=-1) ** 2).mean(0), w); hs = uniform_filter1d((signal.sosfilt(so, s, axis=-1) ** 2).mean(0), w)[m - w:m + 2 * w].max()
    w = 3840; e = dB(uniform_filter1d((body ** 2).mean(0), w)); usual = float(np.percentile(np.abs(e[w:] - e[:-w]), 95)) if e.size > 2 * w else 0.; st = float(dB((s[:, m:m + w] ** 2).mean()) - dB((s[:, max(0, m - w):m] ** 2).mean()))
    e5 = dB(uniform_filter1d((s ** 2).mean(0), 240))[m - 7200:m + 7200]; gap = e5 < np.median(e) - 30
    return dict(seam=round(j / ref, 2), hiss=round(float(dB(hs) - dB(np.percentile(hb, 99))), 1), step=round(st, 1), usual=round(usual, 1), gap=round(float(gap.sum()) / 48, 0))
def measure(name, d, ch):
    x = np.fromfile(f'{d}/{name}.f32', np.float32).reshape(ch, -1).astype(float); fam = re.sub(r'_\d+$', '', name); M = MAN.get(name) or MAN.get(fam) or {}; loop = M.get('loop'); sk = M.get('skip', 0); sk = sk[int(name.rsplit('_', 1)[1]) - 1] if isinstance(sk, list) else sk; x = x[:, 0 if loop else int(sk * SR):]; n = x.shape[-1]  # skip: silence the engine leaves out
    k = kw(np.pad(x, ((0, 0), (0, 4800)))); r = dict(id=name, fam=fam, s=round(n / SR, 3), ch=ch, vol=M.get('vol'), bus=M.get('bus', 'sfx'), loop=loop)
    up = np.abs(signal.resample_poly(x, 4, 1, axis=-1)).max(); pk = np.abs(x).max(); r.update(lufs=round(lufs(k[:, :n]), 1), l100=round(float(blocks(k, 4800, 240).max()), 1), tp=round(float(2 * dB(up)), 2), dc=round(float(np.abs(x.mean(-1)).max()), 5))
    flat = (np.abs(x) > pk * .999) & (pk > .5); r['kurt'] = round(float(np.mean([(c ** 4).mean() / (c ** 2).mean() ** 2 - 3 for c in x])), 2); r['skew'] = round(float(np.mean([(c ** 3).mean() / (c ** 2).mean() ** 1.5 for c in x])), 2); r['small'] = round(lufs(k[:, :n]) - lufs(kw(signal.sosfilt(signal.butter(4, 150, 'high', fs=SR, output='sos'), x, axis=-1))), 1); r['flat'] = int((flat[:, 2:] & flat[:, 1:-1] & flat[:, :-2]).sum()); r['over'] = int((np.abs(x) >= 1).sum()); r['crest'] = round(float(2 * dB(pk) - dB((x ** 2).mean())), 1)
    o, f, P = octaves(x); r['oct'] = [round(v - max(o)) for v in o]; c = np.cumsum(P) / P.sum(); r['f5'], r['f50'], r['f95'] = [int(f[np.searchsorted(c, q)]) for q in (.05, .5, .95)]; r['tones'] = tones(x)
    e = rms_env(x, 240, 24); m = e.max(); q = lambda D: int(np.argmax(e > m - D)); r['dead'], r['on'], r['atk'] = [round(max(0, q(D) * .5 - (0 if D == 50 else 2.5)), 1) for D in (50, 30, 6)]; last = len(e) - 1 - int(np.argmax(e[::-1] > m - 50)); r['quiet_end'] = round(n / 48 - last * .5, 0)
    r['head'] = round(float(2 * dB(np.abs(x[:, :3]).max()) - 2 * dB(pk)), 0); r['tail'] = round(float(2 * dB(np.abs(x[:, -24:]).max()) - 2 * dB(pk)), 0)
    if ch == 2: r['corr'] = round(float(np.corrcoef(x)[0, 1]), 2); r['bal'] = round(float(dB((x[0] ** 2).mean()) - dB((x[1] ** 2).mean())), 1)
    if loop:
        a, b = int(MARGIN * SR), int(round((MARGIN + loop) * SR)); r['short'] = round((b - n) / 48, 1) if b > n else 0; r.update(seam(x, a, b)); body = x[:, a:min(b, n)]; r['wrap'] = round(float(np.sqrt(((x[:, a:a + 480] - x[:, b:b + 480]) ** 2).mean() / ((x[:, a:a + 480] ** 2).mean() + 1e-14))), 3) if b + 480 <= n else None
        kb = blocks(k[:, a:min(b, n)], 4800, 480); r['bed'] = round(float(np.median(kb)), 1); r['event'] = round(float(kb.max() - np.median(kb)), 1); r['event_at'] = round(float(kb.argmax() * .01), 2); r['range'] = [round(float(v - np.median(kb)), 1) for v in np.percentile(kb, (5, 95))]
        E = np.stack([uniform_filter1d((signal.sosfilt(signal.butter(2, (lo, hi), 'band', fs=SR, output='sos'), np.tile(body, 2), axis=-1)[:, body.shape[1]:] ** 2).mean(0), 960)[::480] for lo, hi in ((60, 250), (250, 1000), (1000, 4000), (4000, 12000))]); E = E0 = dB(E); E = E - E.mean(1, keepdims=True); F = np.abs(np.fft.rfft(E, axis=1)) ** 2; ac = np.fft.irfft(F.sum(0), E.shape[1]); ac /= ac[0]; h = len(ac) // 2; pk_ = [i for i in signal.argrelmax(ac[:h + 1], order=8)[0] if i > 15]; i = max(pk_, key=lambda i: ac[i]) if pk_ else 0; r['beat'] = [round(i * .01, 2), round(float(ac[i]), 2)] if i else [0, 0]
        B = [dB(uniform_filter1d(10 ** (e / 10), 5)) for e in E0]; w_ = max(float(np.median(b)) for b in B); j = max(range(4), key=lambda j: B[j].max() - np.median(B[j]) if B[j].max() > w_ - 25 else -1); r['band'] = [('60-250', '250-1k', '1k-4k', '4k-12k')[j], round(float(B[j].max() - np.median(B[j])), 1), round(float(B[j].argmax() * .01), 2)]
    else: r['whole'] = seam(x, 0, n)  # what is heard if a scene loops this file, which has no margin
    if name in BIG:
        w = SR // 2; r['course'] = [[round(float(dB((x[:, i:i + w] ** 2).mean())), 1)] + [round(float(dB((signal.sosfilt(s, x, axis=-1)[:, i:i + w] ** 2).mean())), 0) for s in _split()] for i in range(0, n - w // 2, w)]
    return r
def _split(): return [signal.butter(4, 60, 'low', fs=SR, output='sos')] + [signal.butter(3, (a, b), 'band', fs=SR, output='sos') for a, b in ((60, 250), (250, 1000), (1000, 4000))] + [signal.butter(4, 4000, 'high', fs=SR, output='sos')]
def alike(fam, names, d, info):
    X = [np.fromfile(f'{d}/{n}.f32', np.float32).reshape(info[n], -1).mean(0) for n in names]; O = [np.array(octaves(x[None])[0]) for x in X]; O = [o - dB((10 ** (o / 10)).sum()) for o in O]; same = (0, '', ''); far = (0, '', ''); near = (99, '', '')
    for i in range(len(X)):
        for j in range(i):
            c = np.abs(signal.fftconvolve(X[i], X[j][::-1])).max() / (np.linalg.norm(X[i]) * np.linalg.norm(X[j]) + 1e-12); same = max(same, (round(float(c), 3), names[j], names[i])); w = 10 ** ((np.maximum(O[i], O[j])) / 20); D = float((np.abs(O[i] - O[j]) * w).sum() / w.sum()); far = max(far, (round(D, 1), names[j], names[i])); near = min(near, (round(D, 1), names[j], names[i]))
    return dict(fam=fam, same=same, far=far, near=near)
def scene_loops():
    """ids that a scene plays with loop: true although the manifest has no loop for them"""
    out = {}
    for dp, _, fs in os.walk(ROOT + '/src'):
        for f in fs:
            if f.endswith('.js') and 'lib/audio' not in dp:
                for i, l in enumerate(open(os.path.join(dp, f), errors='ignore')):
                    for m in re.finditer(r"(?:play|sfx|sound)\(\s*'([a-z0-9_]+)'[^;]{0,160}?loop: ?true", l):
                        k = m[1] if m[1] in MAN else re.sub(r'_\d+$', '', m[1])
                        if k in MAN and not MAN[k].get('loop'): out.setdefault(k, []).append(f'{os.path.relpath(os.path.join(dp, f), ROOT)}:{i + 1}')
    return out
def main():
    t0 = time.time(); a = sys.argv[1:]; opt = lambda k: (a.remove(k), True)[1] if k in a else False; val = lambda k: (lambda i: (a.pop(i), a.pop(i))[1])(a.index(k)) if k in a else None
    full, big, af, js, keep = opt('--full'), opt('--big'), opt('--afconvert'), val('--json'), val('--keep'); names = sorted(f[:-4] for f in os.listdir(OUT) if f.endswith('.mp3')); want = {x for i, m in MAN.items() for x in ([f'{i}_{k + 1}' for k in range(m['n'])] if 'n' in m else [i])}
    for n in sorted(want - set(names)): print('MISSING FILE', n)
    for n in sorted(set(names) - want): print('NOT IN MANIFEST', n)
    names = [n for n in names if not a or any(n.startswith(x) for x in a)]; d = keep or tempfile.mkdtemp(prefix='lom_audio_'); os.makedirs(d, exist_ok=True); info, how = decode(names, d, af); t1 = time.time(); fams = {}
    for n in names: fams.setdefault(re.sub(r'_\d+$', '', n), []).append(n)
    with ProcessPoolExecutor(min(6, os.cpu_count() or 2)) as ex:
        F = [ex.submit(measure, n, d, info[n]) for n in names]; G = [ex.submit(alike, f, v, d, info) for f, v in fams.items() if len(v) > 1 and MAN.get(f, {}).get('n')]; R = [f.result() for f in F]; G = [g.result() for g in G]
    if not keep: subprocess.run(['rm', '-rf', d])
    by = {r['id']: r for r in R}; hard, soft = [], []; say = lambda r, t, h=True: (hard if h else soft).append(f"{r['id']:20s} {t}")
    print(f"{len(R)} files, decoded by {how} in {t1 - t0:.0f} s, measured in {time.time() - t1:.0f} s\n{'id':20s} {'s':>7} {'LUFS':>6} {'l100':>6} {'mix':>6} {'TP':>6}  octaves 31 .. 16k (dB under the strongest)"); us = scene_loops()
    for r in R:
        lp = f"seam {r['seam']} hiss {r['hiss']} step {r['step']}/{r['usual']} event +{r['event']} @{r['event_at']} swing {round(r['range'][1] - r['range'][0], 1)} band {r['band'][0]} +{r['band'][1]} @{r['band'][2]}" if r['loop'] else f"dead {r['dead']} on {r['on']} atk {r['atk']} end {r['tail']:.0f}"; lp += f" crest {r['crest']} small {-r['small'] + 0.:.1f}"
        r['mix'] = round((r['lufs'] if r['loop'] or r['bus'] == 'music' else r['l100']) + 20 * np.log10(r['vol'] or 1), 1); print(f"{r['id']:20s} {r['s']:7.2f} {r['lufs']:6.1f} {r['l100']:6.1f} {r['mix']:6.1f} {r['tp']:6.2f}  {' '.join('%3d' % v for v in r['oct'])}  {lp}" + (f"  {({k: v for k, v in r.items() if k not in ('course', 'oct', 'id')})}" if full else ''))
        if r['tp'] > LIM['tp']: say(r, f"true peak {r['tp']} dB")
        if r['over'] or r['flat'] > 8: say(r, f"clipped: {r['over']} samples at full scale, {r['flat']} on a flat top")
        if r['dc'] > LIM['dc']: say(r, f"off zero by {r['dc']}")
        if r.get('bal') and abs(r['bal']) > 2.5: say(r, f"one side louder by {r['bal']} dB", False)
        if not TONAL.match(r['id']) and r['tones'] and r['tones'][0][1] > LIM['tone'] and r['tones'][0][2] > -22: say(r, 'tone ' + ', '.join(f"{f} Hz +{p} dB over its band, {l} dB of all" for f, p, l in r['tones'][:3] if p > 6), False)
        if r['crest'] < LIM['crest'] and not r['tones']: say(r, f"squashed: peak only {r['crest']} dB over the mean (noise has 12 to 14), kurtosis {r['kurt']}", False)
        if r['small'] > LIM['small']: say(r, f"loses {r['small']} dB on speakers without lows", False)
        if r['loop']:
            if r['short']: say(r, f"file ends {r['short']} ms before the loop does")
            if r['seam'] > LIM['seam'] or r['hiss'] > LIM['hiss']: say(r, f"click at the seam: jump {r['seam']}, hiss {r['hiss']} dB")
            if abs(r['step']) > max(4, r['usual'] * 1.3): say(r, f"level step at the seam {r['step']} dB (usual {r['usual']})")
            sw = r['range'][1] - r['range'][0]
            if r['bed'] > -60 and sw > LIM['swing'] and not MAN[r['id']].get('twin'):  # twin: two copies at different speeds, the course does not return
                say(r, f"swells by {sw:.1f} dB: the same course returns every {r['loop']} s", False)
            if r['bed'] > -60 and r['band'][1] > LIM['event']: say(r, f"one moment stands out by {r['band'][1]} dB in {r['band'][0]} Hz at {r['band'][2]} s and returns every {r['loop']} s", False)
        else:
            if r['dead'] > LIM['slow' if SOFT.match(r['id']) else 'dead'] and r['bus'] not in ('music', 'ambience'): say(r, f"starts with {r['dead']:.0f} ms of nothing (heard from {r['on']:.0f} ms)")
            elif r['on'] > LIM['on'] and not SOFT.match(r['id']): say(r, f"starts late: heard from {r['on']:.0f} ms")
            if r['head'] > LIM['head']: say(r, f"starts with a jump, {r['head']:.0f} dB of its peak")
            if r['tail'] > LIM['tail']: say(r, f"cut off at the end, {r['tail']:.0f} dB of its peak")
            if r['quiet_end'] > 700: say(r, f"{r['quiet_end']:.0f} ms of near silence at the end", False)
            if r['fam'] in us: w = r['whole']; say(r, f"looped by {', '.join(us[r['fam']][:3])} although it is not a loop: hole of {w['gap']:.0f} ms, step {w['step']} dB, every {r['s']} s")
    print('\nFAMILIES  (level: loudest 100 ms; same = highest correlation, 1 is a copy; near / far = smallest / largest difference in colour, dB)')
    for g in G:
        v = [by[n] for n in fams[g['fam']]]; L = [r['l100'] for r in v]; D = [r['s'] for r in v]; kinds = g['fam'] in ('switch', 'door_metal', 'door_wood', 'airlock_door', 'piano_key', 'click'); g['spread'] = round(max(L) - min(L), 1); print(f"{g['fam']:18s} level {min(L)}..{max(L)}  length {min(D)}..{max(D)} s  middle {min(r['f50'] for r in v)}..{max(r['f50'] for r in v)} Hz  on {min(r['on'] for r in v)}..{max(r['on'] for r in v)} ms  same {g['same'][0]}  near {g['near'][0]}  far {g['far'][0]} ({g['far'][1]} / {g['far'][2]})")
        if g['spread'] > LIM['spread']: soft.append(f"{g['fam']:20s} levels {g['spread']} dB apart")
        if min(len(v), 3) == 3 and g['far'][0] < .8: soft.append(f"{g['fam']:20s} all {len(v)} have the same colour (within {g['far'][0]} dB), lengths {min(D):.2f} to {max(D):.2f} s")
        if g['same'][0] > LIM['same']: soft.append(f"{g['fam']:20s} {g['same'][1]} and {g['same'][2]} are nearly the same ({g['same'][0]})")
        if g['far'][0] > 8 and not kinds: soft.append(f"{g['fam']:20s} {g['far'][1]} and {g['far'][2]} differ in colour by {g['far'][0]} dB")
    if big:
        print('\nCOURSE  every half second: whole | below 60, 60 to 250, 250 to 1k, 1k to 4k, above 4k, dBFS')
        for r in R:
            if 'course' in r: print(r['id'], 'crest', r['crest'], 'f5/50/95', r['f5'], r['f50'], r['f95'], 'L-R', r.get('corr')); [print(f"  {i / 2:5.1f}  {c[0]:6.1f} | " + ' '.join('%4d' % v for v in c[1:])) for i, c in enumerate(r['course'])]
    print(f'\nTO LOOK AT ({len(soft)})'); [print(' ', s) for s in soft]; print(f'\nOVER A HARD LIMIT ({len(hard)})'); [print(' ', s) for s in hard]
    if js: json.dump(dict(files=R, families=G, hard=hard, soft=soft), open(js, 'w'), indent=1)
    print(f'{time.time() - t0:.0f} s in all'); sys.exit(1 if hard else 0)
if __name__ == '__main__': main()
