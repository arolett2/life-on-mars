"""One-shot sounds. Each builder returns a list of variations (mono n or stereo 2,n)."""
import glob
from dsp import *
import dsp
KIT = '/root/w/src/audio/npm/fm/package/sounds'
_k = {}
def kit(name, rate=1.0):
    "CC0 layer from SFX Kit, optionally pitched."
    if name not in _k: _k[name] = load(glob.glob(f'{KIT}/*/{name}.flac')[0]); _k[name] /= np.abs(_k[name]).max()
    x = _k[name]; return x if rate == 1 else signal.resample(x, int(len(x) / rate))
S = {}
def snd(n=1):
    def d(f): S[f.__name__] = (f, n); return f
    return d

# ---- body ------------------------------------------------------------------------------------------------------------
def helmet(x):  # the short hard box round your head
    y = x.copy()
    for d, g in [(0.0011, 0.35), (0.0019, 0.28), (0.0031, 0.2)]: k = N(d); y[k:] += x[:-k] * g
    return y + 0.5 * filt(x, bp(230, 420, 2))
def breath(d, inn, hard):
    n = N(d); t = np.linspace(0, 1, n); peak = (0.45 if inn else 0.28) * u(0.9, 1.1); env = np.where(t < peak, np.sin(np.pi / 2 * t / peak) ** 1.6, np.clip(np.cos(np.pi / 2 * (t - peak) / (1 - peak)), 0, 1) ** (1.5 if inn else 1.9)); env = env * (1 + 0.16 * slow(n, 11, -1, 1))
    c = (1.0 if inn else 0.78) * u(0.94, 1.06); drift = (0.9 + 0.25 * t) if inn else (1.1 - 0.28 * t); y = np.zeros(n)
    for f, q, g in ([(620, 2.2, .55), (1450, 3.0, 1), (2650, 3.5, .8), (4300, 2.5, .5), (7200, 1.5, .22)] if inn else [(420, 1.8, 1), (980, 2.4, .85), (2000, 3, .45), (3400, 2.5, .22), (6000, 1.5, .07)]): y += sweepnoise(n, f * c * drift, q, g * env ** (1 + 0.25 * f / 4000))
    if hard: y += (0.35 if inn else 0.5) * sweepnoise(n, (700 if inn else 520) * drift, 5, env ** 2)  # throat
    else: y *= 1
    return fade(helmet(y), 0.02, 0.08)
@snd(5)
def breath_in(i): return breath(u(1.25, 1.55), True, False)
@snd(5)
def breath_out(i): return breath(u(1.5, 1.95), False, False)
@snd(4)
def breath_hard_in(i): return breath(u(0.62, 0.78), True, True)
@snd(4)
def breath_hard_out(i): return breath(u(0.72, 0.92), False, True)
@snd(3)
def regulator(i):
    n = N(1.1); t = T(n); y = sweepnoise(n, 4200 - 900 * t, 1.6, np.exp(-t * 2.6) * (1 - np.exp(-t / 0.02)) * (1 + .12 * slow(n, 24, -1, 1))) + 0.4 * sweepnoise(n, np.full(n, 6800.), 5, np.exp(-t * 3.5))
    put(y, modal(N(.05), [1900, 3300, 5200], [.02, .015, .01], [1, .7, .4]), 0, 3); put(y, modal(N(.05), [1500, 2700], [.02, .015], [1, .6]), 0.92, 1.4); return y
def beat(n, f0, f1, t60, drop):  # a thump with its second and third harmonic, so that small speakers have something to give
    t = T(n); p = 2 * np.pi * np.cumsum(f1 + (f0 - f1) * np.exp(-t / drop)) / SR; e = exp_env(n, t60, .0015); return (np.sin(p) + .42 * np.sin(2 * p + .4) + .30 * np.sin(3 * p + .9) * np.exp(-t / .05)) * e
@snd(2)
def heartbeat(i):
    n = N(0.85); y = np.zeros(n); lub = beat(N(.22), 78, 46 + 3 * i, .16, .03) + .22 * burst(N(.22), 40, 190, .09, .004); dub = beat(N(.16), 96, 62, .1, .02) + .2 * burst(N(.16), 60, 260, .06, .003); put(y, lub, 0); put(y, dub, .28 + .015 * i, .68); return sos(y, 'low', 420)
@snd(4)
def servo(i):
    d = u(.18, .42); n = N(d); t = np.linspace(0, 1, n); f = u(290, 380) * (1 + .5 * np.minimum(1, np.minimum(t, 1 - t) * 6)); p = 2 * np.pi * np.cumsum(f) / SR; e = np.minimum(1, np.minimum(t, 1 - t) * 14)
    y = sum(np.sin(p * k + k) * a for k, a in [(1, .5), (2, .8), (3, .3), (5.02, .35), (8.1, .22), (11.3, .1)]) * e + .5 * band(n, 1800, 5200) * e * (1 + .5 * np.sin(p / 4)); put(y, modal(N(.03), [900, 2100], [.02, .012], [1, .6]), 0, .8); return fade(sos(y, 'low', 5200), .004, .02)
@snd(6)
def cloth(i):
    d = u(.22, .42); n = N(d); t = np.linspace(0, 1, n); e = (np.sin(np.pi * t ** u(.5, .9)) ** 1.5) * slow(n, 26, .1, 1, 1.6); y = morph(n, [(300, 1400, .8), (1400, 4200, 1), (4200, 9500, .4)], [e, e * slow(n, 40, .3, 1), e ** 1.5])
    put(y, kit('foley-fabric-slide' if i % 2 else 'foley-fabric-touch', u(.75, 1.05)), 0, 1.6); return fade(sos(y, 'low', 7000), .01, .05)
@snd(5)
def suit_thud(i):
    n = N(.34); y = thump(n, u(92, 112), u(44, 54), .17, .018) + 1.5 * modal(n, [156, 224, 310], [.09, .07, .05], [1, .8, .5], .06, .003) + .34 * burst(n, 90, 480, .08, .002); put(y, thump(N(.16), 74, 48, .09), u(.07, .1), .45); return sos(y, 'low', 700)
@snd()
def helmet_seal(i):
    n = N(1.5); y = np.zeros(n); put(y, kit('foley-plastic-slide', .55), 0, .4); put(y, kit('mechanical-latch-heavy', .62), .42, 1); put(y, metal(N(.4), 420, .22, 12), .47, .6); put(y, thump(N(.2), 150, 85, .12), .47, .9); put(y, kit('click-latch-firm', .7), .74, .8); m = N(.7); put(y, sweepnoise(m, np.linspace(5200, 2200, m), 1.2, np.exp(-np.linspace(0, 6, m))), .52, .16); return y
@snd()
def suit_pressurise(i):
    n = N(3.4); t = np.linspace(0, 1, n); e = np.minimum(1, t * 14) * (1 - t) ** .8; y = sweepnoise(n, 1500 + 3600 * t, 1.1, e * (1 + .1 * slow(n, 14, -1, 1))) + .5 * sweepnoise(n, 700 + 900 * t, 3, e); 
    for k in range(5): put(y, modal(N(.1), [180 + 30 * k, 410, 760], [.06, .04, .03], [1, .5, .3], .05), .5 + k * u(.4, .55), .7)
    put(y, kit('click-latch-medium', .7), 3.1, .9); return fade(y, .01, .1)
@snd(6)
def visor_tick(i):
    n = N(.05); f = u(2300, 5200); y = modal(n, [f, f * 1.73, f * 2.6, 620], [.018, .011, .007, .02], [1, .6, .35, .35], .02, .0001)
    if i % 3 == 0: y = np.pad(y, (0, N(.05))); put(y, y[:N(.03)].copy(), u(.02, .045), .45)
    return y

# ---- footsteps: heel, roll, toe --------------------------------------------------------------------------------------
def grains(d, count, flo, fhi, dlo, dhi, env, stone=False):
    n = N(d); y = np.zeros(n); k = 0
    while k < count:
        p = R.random()
        if R.random() > env(p): continue
        k += 1; f = np.exp(u(np.log(flo), np.log(fhi))); m = N(u(dlo, dhi) * 3) + 8; a = R.lognormal(0, .8) * (flo / f) ** .35
        g = modal(m, [f, f * u(1.5, 1.9), f * u(2.3, 3)], [m / SR, m / SR * .7, m / SR * .5], [1, .5, .3], 0, .0001) if stone else R.normal(size=m) * np.exp(-6 * np.arange(m) / m)
        if not stone: g = sos(g, 'band', [f * .7, min(f * 1.4, 20000)], 1)
        put(y, g, p * d, a)
    return y
hump = lambda a, b, w=.09: (lambda p: min(1, np.exp(-((p - a) / w) ** 2) + .75 * np.exp(-((p - b) / (w * 1.4)) ** 2) + .06))
def step(sole, body, grit, heel=1.0, toe=.45, gap=None, d=.42):
    n = N(d); y = np.zeros(n); gap = gap or u(.085, .125); put(y, thump(N(.12), u(118, 140), u(58, 72), .075, .01), .004, heel * body); put(y, sole(N(.16)), .004, heel); put(y, thump(N(.09), 130, 80, .05), .004 + gap, toe * body * .5); put(y, sole(N(.16)), .004 + gap, toe)
    m = N(gap + .09); put(y, band(m, 1800, 7500) * np.sin(np.pi * np.linspace(0, 1, m)) ** 2 * slow(m, 50, .2, 1), .02, grit); return y
@snd(5)
def step_concrete(i): return verb(step(lambda n: .55 * burst(n, 350, 2600, .035) + .5 * modal(n, [240, 520, 980, 1750], [.05, .035, .02, .014], [1, .8, .5, .35], .08, .0009), .9, .045) + np.pad(grains(.3, 22, 2200, 8000, .001, .003, hump(.05, .4)), (0, N(.42) - N(.3))) * .09, ir(.18, .12), .12)
@snd(5)
def step_terrazzo(i): return verb(step(lambda n: .32 * burst(n, 500, 3600, .02) + .7 * modal(n, [310, 760, 1320, 2250, 3700], [.05, .035, .024, .018, .012], [.8, 1, .7, .5, .3], .06, .0005), .75, .02, 1, .38), ir(.3, .22), .15)
@snd(5)
def step_metal(i):
    fs = np.array([143, 236, 391, 562, 803, 1130, 1490, 2110, 2980, 4100]) * u(.95, 1.05); s = lambda n: modal(N(.42), fs, .34 * (143 / fs) ** .42, np.array([.7, .8, 1, .7, .75, .5, .45, .3, .2, .12]) * R.uniform(.5, 1, 10), .015, .0002) + np.pad(.3 * burst(N(.05), 500, 5000, .02), (0, N(.42) - N(.05)))
    y = step(s, .8, .02, 1, .5, d=.75); 
    for k in range(4): put(y, metal(N(.12), u(900, 1500), .07, 6), u(.02, .3), u(.03, .1))
    return y
@snd(5)
def step_wood(i):
    s = lambda n: modal(n, np.array([98, 176, 292, 455, 730, 1180]) * u(.95, 1.05), [.14, .11, .08, .055, .035, .02], [1, .9, .75, .5, .3, .2], .05, .0012) + .22 * burst(n, 400, 2600, .025); y = step(s, .7, .025, 1, .5)
    if i == 3: m = N(.24); t = np.linspace(0, 1, m); f = 320 + 160 * t; put(y, np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR / 6)) * np.sin(2 * np.pi * np.cumsum(f * 2.2) / SR) * np.sin(np.pi * t) ** 2 * slow(m, 30, .2, 1), .12, .035)
    return verb(y, ir(.25, .14), .15)
@snd(5)
def step_carpet(i): n = N(.36); y = step(lambda n: burst(n, 90, 620, .06, .004) + .16 * burst(n, 700, 2600, .05, .006), .9, .05, 1, .5, d=.36); return sos(y, 'low', 3800)
@snd(5)
def step_sand(i):
    d = .46; n = N(d); t = T(n); e = np.exp(-((t - .05) / .035) ** 2) + .7 * np.exp(-((t - .2) / .06) ** 2); y = morph(n, [(120, 500, .7), (500, 1600, .8), (1600, 5200, .8), (5200, 11000, .3)], [e, e * slow(n, 60, .3, 1), e * slow(n, 90, .1, 1, 1.5), e * slow(n, 90, .1, 1, 2)]) * .5
    y += .30 * grains(d, 420, 1500, 9000, .0005, .002, hump(.11, .43, .1)); put(y, thump(N(.14), 100, 55, .09), .03, .8); return fade(y, .01, .08)
@snd(5)
def step_rock(i): y = step(lambda n: .5 * burst(n, 400, 3000, .025) + .7 * modal(n, [420, 860, 1500, 2700], [.03, .022, .016, .01], [1, .8, .6, .4], .12, .0005), .8, .06, d=.5); y[:N(.44)] += .22 * grains(.44, 14, 1300, 5200, .003, .009, hump(.2, .5, .2), True); return y
@snd(5)
def step_gravel(i):
    d = .5; y = np.zeros(N(d)); y += .42 * grains(d, 85, 700, 4600, .003, .012, hump(.1, .42, .11), True) + .25 * grains(d, 160, 1800, 9000, .0006, .002, hump(.1, .42, .12)); put(y, thump(N(.14), 105, 58, .08), .03, .9); put(y, burst(N(.2), 150, 900, .1, .01), .03, .5); return fade(y, .005, .08)
@snd(3)
def land(i): y = np.zeros(N(.7)); put(y, thump(N(.4), 95, 42, .28, .03), 0, 1.2); put(y, burst(N(.3), 90, 900, .12, .003), 0, .5); put(y, thump(N(.3), 85, 45, .18), u(.04, .07), .7); put(y, kit('foley-fabric-touch', .6), .05, .35); put(y, burst(N(.1), 800, 4000, .03), .002, .15); return y

# ---- mars and rover --------------------------------------------------------------------------------------------------
@snd(3)
def wind_gust(i): d = u(5, 7); n = N(d); t = np.linspace(0, 1, n); e = np.sin(np.pi * t ** .7) ** 2.2 * slow(n, 1.6, .5, 1); y = morph(n, [(18, 80, 1.1), (80, 260, .9), (260, 700, .35), (700, 1800, .08)], [e, e ** 1.3, e ** 1.8, e ** 2.6]); return y + .05 * sweepnoise(n, 520 + 380 * e, 9, e ** 2)
@snd(5)
def rover_suspension(i):
    y = np.zeros(N(.9)); put(y, thump(N(.4), u(85, 110), 42, .22, .03), 0, 1); put(y, metal(N(.6), u(150, 230), .3, 10, .8, .0015), .004, .5); put(y, metal(N(.3), u(420, 700), .16, 8, .8), u(.05, .12), .18); m = N(u(.25, .45)); t = np.linspace(0, 1, m); f = u(210, 330) * (1 + .3 * np.sin(np.pi * t)); put(y, signal.sawtooth(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * t) ** 2 * slow(m, 35, 0, 1), .12, .06); put(y, thump(N(.25), 70, 45, .14), .19, .35); return sos(y, 'low', 3200)
@snd()
def rover_start(i):
    n = N(2.6); t = T(n); y = np.zeros(n); put(y, kit('mechanical-switch-heavy', .7), 0, .9); put(y, thump(N(.2), 130, 70, .1), .22, .8); put(y, kit('click-latch-firm', .6), .22, .7); r = 1 - np.exp(-np.maximum(0, t - .3) / .55); f = 212 * r + 1; p = 2 * np.pi * np.cumsum(f) / SR; y += (t > .3) * r * (.16 * np.sin(p) + .22 * np.sin(2 * p + 1) + .1 * np.sin(5.03 * p) + .07 * np.sin(11.1 * p) + .1 * band(n, 200, 1500)) * np.interp(t, [0, 2, 2.6], [1, 1, 0]); return y
@snd()
def rover_stop(i):
    n = N(2.2); t = T(n); r = np.exp(-t / .55); p = 2 * np.pi * np.cumsum(212 * r) / SR; y = r * (.18 * np.sin(p) + .24 * np.sin(2 * p) + .1 * np.sin(5.03 * p) + .1 * band(n, 200, 1500)); put(y, thump(N(.3), 90, 48, .16), 1.25, .9); put(y, metal(N(.4), 260, .2, 9), 1.25, .3); return y
@snd()
def rover_door(i): y = np.zeros(N(1.3)); put(y, kit('mechanical-latch-heavy', .55), 0, 1); m = N(.45); put(y, sweepnoise(m, np.linspace(700, 1200, m), 2, np.sin(np.linspace(0, np.pi, m))), .12, .12); put(y, thump(N(.4), 120, 58, .2), .6, 1.3); put(y, metal(N(.6), 170, .34, 12, .9, .001), .6, .7); put(y, kit('mechanical-lock-heavy', .7), .7, .5); return y

# ---- ship ------------------------------------------------------------------------------------------------------------
@snd(5)
def relay(i): y = np.zeros(N(.16)); f = u(1100, 1700); put(y, modal(N(.08), [f, f * 1.9, f * 3.1, 340], [.02, .013, .008, .03], [1, .7, .4, .5], .03, .0002), 0); put(y, modal(N(.06), [f * 1.1, f * 2.2], [.012, .008], [1, .6], .03, .0002), u(.012, .03), .45); return y + 0
@snd(8)
def switch(i):
    y = np.zeros(N([.22, .3, .2, .22, .4, .62, .4, .6][i])); K = lambda k, r, t, g: put(y, kit(k, r), t, g); low = lambda t, f, g: put(y, modal(N(.09), [f, f * 2.3, f * 4.1], [.05, .025, .015], [1, .6, .35], .02, .0006), t, g)
    if i == 0: K('click-toggle-firm', .85, 0, 1); low(.018, 310, .5)
    if i == 1: K('mechanical-switch-heavy', .72, 0, 1); low(.03, 170, .9); put(y, metal(N(.15), 700, .08, 7), .03, .2)
    if i == 2: K('keyboard-letter-firm', .8, 0, .9); K('click-button-firm', .8, .004, .7); K('click-button-soft', .75, .12, .4)
    if i == 3: K('click-rocker-firm', .72, 0, 1); low(.02, 240, .6)
    if i == 4: [K('click-latch-medium', u(.62, .7), t, .8) for t in (0, .13, .26)]; [low(t + .012, 420, .35) for t in (0, .13, .26)]
    if i == 5: K('foley-plastic-touch', .8, 0, .5); put(y, metal(N(.15), 900, .06, 6), .05, .15); K('click-toggle-firm', .7, .3, 1); low(.315, 230, .8)
    if i == 6: low(0, 140, 1.2); K('click-snap-firm', .5, .002, .3); K('mechanical-switch-heavy', .55, 0, 1); put(y, metal(N(.3), 520, .15, 9), .01, .22)
    if i == 7: K('mechanical-lock-light', .8, 0, .8); low(.3, 280, .7); K('click-latch-firm', .6, .3, .9)
    return y
@snd(2)
def click(i): y = np.zeros(N(.14)); put(y, kit(['click-latch-soft', 'click-toggle-on-firm'][i], .8), 0, 1); put(y, modal(N(.05), [480, 1250], [.025, .012], [1, .5], .03, .0005), .008, .4); return y
def hatch(close):
    y = np.zeros(N(3.4 if close else 3.0))
    if not close:
        [put(y, kit('mechanical-ratchet-heavy', .5), .0 + .28 * k, .45) for k in range(2)]; m = N(.8); put(y, sweepnoise(m, np.linspace(3200, 900, m), 1, np.exp(-np.linspace(0, 5, m))), .75, .35); put(y, thump(N(.4), 110, 52, .25), .72, 1); t0 = 1.0; m = N(1.3); t = np.linspace(0, 1, m); f = 150 + 90 * np.sin(np.pi * t); put(y, signal.sawtooth(2 * np.pi * np.cumsum(f) / SR) * slow(m, 25, 0, 1, 2) * np.sin(np.pi * t), t0, .06); put(y, band(m, 90, 420) * np.sin(np.pi * t), t0, .2); put(y, metal(N(.9), 95, .7, 16, .9, .002), 2.15, .8); put(y, thump(N(.5), 80, 40, .3), 2.15, .9)
    else:
        m = N(1.0); t = np.linspace(0, 1, m); put(y, band(m, 90, 420) * t ** 1.5, 0, .28); put(y, thump(N(.7), 105, 36, .45, .03), 1.0, 1.7); put(y, metal(N(1.6), 82, 1.2, 20, .9, .0015), 1.0, 1.1); put(y, burst(N(.12), 300, 3500, .05), 1.0, .5); [put(y, kit('mechanical-lock-heavy', .5), 1.55 + .42 * k, .6 - .1 * k) for k in range(2)]; put(y, thump(N(.3), 120, 60, .16), 2.42, .9); put(y, metal(N(.6), 240, .4, 10), 2.42, .35); m = N(.6); put(y, sweepnoise(m, np.linspace(2600, 1200, m), 1, np.exp(-np.linspace(0, 5, m))), 2.5, .2)
    return verb(y, ir(.7, .3), .35)
@snd()
def hatch_open(i): return hatch(False)
@snd()
def hatch_close(i): return hatch(True)
def tone(f, d, h=((1, 1), (2, .12), (3, .05)), a=.006, r=.03): n = N(d); t = T(n); return fade(sum(np.sin(2 * np.pi * f * k * t) * g for k, g in h), a, r)
@snd()
def count_beep(i): return verb(tone(880, .11), ir(.2, .1), .15)
@snd()
def count_zero(i): return verb(tone(1174.7, .7, r=.2), ir(.25, .1), .15)
def crackle(n, rate, env, lo=.0006, hi=.004):
    "Rocket crackle: steepened shocks. Sudden rise, slow fall, strongly skewed."
    y = np.zeros(n); k = int(n / SR * rate)
    for p, a, d in zip(R.integers(0, n, k), R.lognormal(-.4, .75, k), np.exp(R.uniform(np.log(lo), np.log(hi), k))): m = int(d * SR) + 4; w = np.linspace(1, -.55, m) * np.hanning(2 * m)[m:] ** .3; idx = (p + np.arange(m)) % n; y[idx] += w * a * env[p]
    return y
@snd()
def launch_ignition(i):
    n = N(6.5); t = T(n); up = 1 / (1 + np.exp(-(t - 1.5) / .16)); out = []; hh = ir(1.8, .5)
    pre = np.exp(-(np.maximum(0, .7 - t) / .75) ** 2 - (np.maximum(0, t - .7) / .5) ** 2); com = band(n, 22, 75) * 1.2 * up
    for c in range(2):
        y = .16 * sweepnoise(n, 900 + 1800 * np.minimum(1, t / 1.3), 1.2, pre) + com + morph(n, [(60, 180, 1), (180, 600, .95), (600, 2200, .62), (2200, 8000, .28)], [up * slow(n, 7, .5, 1), up * slow(n, 10, .4, 1), up * slow(n, 14, .35, 1), up * slow(n, 18, .3, 1)]); y += .35 * crackle(n, 420, up)
        for k, tt in enumerate((.32, .95, 1.38, 1.46, 1.55)): put(y, thump(N(.8), 95, 28, .5, .04), tt + .004 * c, [.35, .4, 1.8, 1.6, 1.4][k]); put(y, burst(N(.2), 80, 1800, .1, .001), tt, [.2, .2, .8, .7, .6][k])
        out.append(verb(y, hh, .5, False))
    x = np.stack(out); return fade(x, .05, 2.2)
@snd(2)
def stage_bang(i):
    n = N(2.6); y = np.zeros(n)
    for k, (t0, g) in enumerate([(0, 1), (.045, .6), (.21 + .05 * i, .75)]): put(y, thump(N(1.0), 120, 30, .6, .025), t0, 1.8 * g); put(y, burst(N(.5), 60, 2600, .16, .0004), t0, 1.0 * g); put(y, metal(N(1.6), 68 + 25 * k, 1.3, 22, 1, .0006), t0, 1.0 * g); put(y, burst(N(.3), 1000, 3000, .09, .002), t0 + .002, 2.2 * g)
    [put(y, metal(N(.2), u(700, 1900), .1, 6), u(.3, 1.3), u(.04, .15)) for _ in range(9)]; return np.tanh(verb(y, ir(.6, .25), .35, False) * .8)
@snd()
def engine_cutoff(i):  # begins at the cut: the last of the roar, no louder than the hum it takes over from, falls away; the frame springs back; metal settles
    n = N(3.5); t = T(n); e = np.exp(-t / .09) + .12 * np.exp(-t / .6); com = band(n, 22, 90); out = []
    for c in range(2):
        y = .115 * (1.1 * com + morph(n, [(90, 400, 1), (400, 1200, .3)], [slow(n, 8, .5, 1), slow(n, 12, .4, 1)])) * e; put(y, thump(N(.8), 70, 26, .5, .05), .06, 1.9); put(y, metal(N(1.2), 92, .9, 14, .9, .002), .08, .6); put(y, burst(N(.3), 150, 700, .12, .003), .06, .5); [put(y, metal(N(.35), f, .16, 7), tt, g) for f, tt, g in ((1040, .5, .22), (1200, .85, .36), (860, 1.45, .24), (1320, 1.82, .12), (1500, 2.4, .18))]; out.append(y)
    return fade(np.stack(out), .004, .5)
@snd(4)
def rcs(i): d = u(.25, .5); n = N(d + .5); y = np.zeros(n); m = N(d); t = np.linspace(0, 1, m); put(y, band(m, 45, 420, 2, -.4) * np.minimum(1, np.minimum(t * 30, (1 - t) * 14)), .012, .5); put(y, thump(N(.3), 115, 45, .18, .02), 0, 1.4); put(y, thump(N(.25), 85, 45, .13), d, .8); put(y, metal(N(.4), 260, .2, 8), 0, .25); put(y, metal(N(.3), 330, .15, 8), d, .15); return sos(y, 'low', 2400)
@snd(5)
def hull_creak(i):  # stick-slip: irregular pulses into a resonant frame
    d = u(.7, 1.9); n = N(d + .4); y = np.zeros(n); p = 0.02; r = u(26, 60)
    while p < d: x = p / d; put(y, np.array([1., -.6]), p, np.sin(np.pi * x) * R.lognormal(0, .4)); p += (1 + .8 * np.sin(np.pi * x * u(.9, 1.1)) * -.5 + R.normal() * .12) / r
    f0 = u(140, 260); h = modal(N(.3), f0 * np.array([1, 1.58, 2.37, 3.6, 5.2]), [.2, .15, .1, .07, .04], [1, .9, .7, .4, .25], .02); return verb(signal.fftconvolve(y, h)[:n], ir(.6, .25), .5)
@snd()
def parachute(i):
    n = N(4.5); t = T(n); y = np.zeros(n); put(y, thump(N(.5), 160, 60, .2), 0, 1.1); put(y, burst(N(.3), 200, 4000, .1), 0, .6); m = N(1.1); tt = np.linspace(0, 1, m); put(y, sweepnoise(m, 900 + 1800 * tt, 1.4, tt ** 1.5 * slow(m, 30, .3, 1)), .12, .45)
    put(y, thump(N(1.6), 85, 22, 1.1, .08), 1.2, 2.6); put(y, burst(N(.6), 50, 1500, .3, .002), 1.2, 1.1); put(y, metal(N(1.8), 74, 1.4, 18, .8, .003), 1.22, .8); fl = (1 + signal.sawtooth(2 * np.pi * np.cumsum(9 + 3 * slow(n, 1, -1, 1)) / SR, .2)) / 2; y += (t > 1.25) * np.exp(-(t - 1.25) / 2.2) * (.5 * band(n, 60, 700, 2, -.5) * (.4 + .6 * fl)); [put(y, metal(N(.4), u(500, 1200), .18, 7), 1.3 + u(0, 1.5), .1) for _ in range(6)]; return fade(np.tanh(y * .8), .002, .8)
@snd()
def touchdown(i):
    y = np.zeros(N(4)); [(put(y, thump(N(1.2), 90, 24, .7, .05), tt, 2.2 * g), put(y, burst(N(.4), 60, 1300, .2, .002), tt, .9 * g), put(y, metal(N(1.6), 70 + 14 * k, 1.1, 18, .8, .002), tt, .7 * g)) for k, (tt, g) in enumerate([(.02, .9), (.16, 1), (.34, .7), (.85, .3)])]
    m = N(1.6); put(y, S['hull_creak'][0](0)[:m], .7, .12); m = N(2.4); put(y, sweepnoise(m, np.linspace(1800, 700, m), .9, np.exp(-np.linspace(0, 4, m))), 1.0, .06); [put(y, metal(N(.2), u(700, 1700), .1, 6), u(.4, 2.6), u(.03, .1)) for _ in range(10)]; return fade(np.tanh(y * .85), .001, .5)
@snd()
def seatbelt(i): y = np.zeros(N(.8)); put(y, kit('foley-fabric-slide', .8), 0, .5); put(y, kit('mechanical-latch-light', .75), .42, 1); put(y, metal(N(.2), 900, .1, 8), .45, .3); return y
@snd()
def lever(i): y = np.zeros(N(.9)); [put(y, kit('mechanical-ratchet-heavy', .55), 0, .35)]; put(y, kit('mechanical-switch-heavy', .5), .5, 1); put(y, thump(N(.3), 130, 62, .15), .53, .9); put(y, metal(N(.35), 330, .2, 9), .53, .35); return y

# ---- earth -----------------------------------------------------------------------------------------------------------
@snd()
def lift_start(i): y = np.zeros(N(2)); put(y, kit('mechanical-switch-heavy', .5), 0, .8); put(y, thump(N(.5), 85, 40, .3), .16, 1.3); put(y, metal(N(1), 120, .7, 14, .8, .002), .16, .5); n = N(1.7); t = T(n); f = 74 * (1 - np.exp(-t / .5)); p = 2 * np.pi * np.cumsum(f) / SR; put(y, (np.sin(p * 2) * .3 + np.sin(p * 3) * .2 + np.sin(p * 9.1) * .1) * np.interp(t, [0, .3, 1.2, 1.7], [0, 1, .8, 0]), .28); return y
@snd()
def lift_stop(i): y = np.zeros(N(2.2)); n = N(.8); t = np.linspace(0, 1, n); p = 2 * np.pi * np.cumsum(74 * (1 - t) ** .7) / SR; put(y, (np.sin(p * 2) * .3 + np.sin(p * 3) * .2) * (1 - t * .5), 0); m = N(.35); f = np.full(m, 640.) * (1 - .1 * np.linspace(0, 1, m)); put(y, signal.sawtooth(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.linspace(0, np.pi, m)) * slow(m, 40, .2, 1), .4, .06); put(y, thump(N(.6), 88, 38, .35), .8, 1.5); put(y, metal(N(1.2), 105, .9, 16, .9, .002), .8, .7); put(y, kit('mechanical-latch-heavy', .55), 1.2, .5); return y
@snd(2)
def lox_burst(i): d = u(2.2, 3.4); n = N(d); t = T(n); e = np.minimum(1, t / .05) * np.exp(-t * u(1.1, 1.6)); return verb(sweepnoise(n, 3600 * np.exp(-t * .25), .7, e * slow(n, 12, .7, 1)) + .4 * sweepnoise(n, np.full(n, 900.), 1, e), ir(1.2, .4), .3)
@snd()
def pa_chime(i):
    y = np.zeros(N(3.6)); [put(y, modal(N(2), [f, f * 2, f * 3.01, f * 5.4], [1.8, .9, .4, .15], [1, .22, .1, .06], 0, .001), .02 + .42 * k, .8) for k, f in enumerate((587.3, 440, 493.9))]; return sos(sos(y, 'high', 350), 'low', 3400)

# ---- city ------------------------------------------------------------------------------------------------------------
@snd(2)
def tram_far(i):
    d = 9 + 2 * i; n = N(d); t = np.linspace(0, 1, n); e = np.sin(np.pi * t) ** 1.6; f = (150 + 60 * np.sin(np.pi * t) ** .5); p = 2 * np.pi * np.cumsum(f) / SR; y = band(n, 30, 260, 2, -.4) * e * .9 + e * (.12 * np.sin(p) + .09 * np.sin(2 * p) + .05 * np.sin(3.02 * p)); k = .8
    while k < d - 1: g = np.sin(np.pi * k / d) ** 1.6; [put(y, thump(N(.2), 110, 60, .1) + .25 * burst(N(.2), 200, 1400, .05), k + o, g * 1.3) for o in (0, .16)]; k += u(.85, 1.0)
    if i: m = N(1.6); tt = np.linspace(0, 1, m); put(y, (np.sin(2 * np.pi * np.cumsum(1850 + 120 * np.sin(5 * tt)) / SR) + .5 * np.sin(2 * np.pi * np.cumsum(2790 + 150 * np.sin(5 * tt)) / SR)) * np.sin(np.pi * tt) ** 2 * slow(m, 9, .1, 1), 5.5, .035)
    return fade(sos(verb(y, ir(4.2, .9, pre=.06, cut=5000), .9), 'low', 2200), .2, 1)
@snd()
def tram_bell(i): y = np.zeros(N(2)); [put(y, modal(N(1.4), [1240, 2010, 3150, 4720], [1.1, .8, .5, .25], [1, .7, .45, .2], .004, .0003), .02 + k * .31) for k in range(2)]; return y
@snd(6)
def drip(i):  # Minnaert bubble: the pitch rises as the cavity closes
    n = N(.28); t = T(n); f0 = u(850, 1900); y = np.sin(2 * np.pi * np.cumsum(f0 * (1 + 1.3 * t / .05 * np.exp(-t / .06))) / SR) * exp_env(n, u(.045, .085), .001); put(y, modal(N(.02), [4200, 6800], [.006, .004], [1, .6]), 0, .3); 
    if i % 2: put(y, y[:N(.12)].copy(), u(.05, .11), u(.2, .45))
    return y
@snd(2)
def door_metal(i):
    y = np.zeros(N(1.9))
    if i == 0: put(y, kit('mechanical-lock-heavy', .6), 0, .8); put(y, kit('mechanical-latch-heavy', .55), .4, .8); m = N(.9); t = np.linspace(0, 1, m); f = 380 + 170 * t; put(y, signal.sawtooth(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * t) ** 2 * slow(m, 30, 0, 1, 2), .6, .035); put(y, band(m, 100, 600) * np.sin(np.pi * t), .6, .1)
    else: put(y, thump(N(.5), 115, 50, .28), .1, 1.4); put(y, metal(N(1.4), 118, .9, 18, .95, .001), .1, .9); put(y, burst(N(.1), 300, 3500, .04), .1, .4); put(y, kit('mechanical-latch-heavy', .6), .2, .7)
    return y
@snd(2)
def door_wood(i):
    y = np.zeros(N(1.3)); w = lambda n, g=1: modal(n, [88, 150, 236, 370, 560, 900], [.2, .16, .12, .08, .05, .03], [1, .9, .7, .5, .3, .2], .04, .0015) * g
    if i == 0: put(y, kit('mechanical-latch-light', .65), 0, .9); put(y, w(N(.3), .3), .05); m = N(.8); t = np.linspace(0, 1, m); f = 240 + 200 * t ** 2; put(y, np.sin(2 * np.pi * np.cumsum(f * 2) / SR) * np.sign(np.sin(2 * np.pi * np.cumsum(f / 7) / SR)) * np.sin(np.pi * t) ** 2 * slow(m, 25, 0, 1, 1.5), .3, .07)
    else: put(y, w(N(.5), 1.1), .02); put(y, thump(N(.3), 120, 62, .16), .02, .8); put(y, kit('mechanical-latch-light', .65), .05, .8)
    return y
@snd()
def door_slide(i): y = np.zeros(N(2)); m = N(1.2); t = np.linspace(0, 1, m); e = np.minimum(1, np.minimum(t * 8, (1 - t) * 8)); f = 170 + 90 * e; p = 2 * np.pi * np.cumsum(f) / SR; put(y, kit('click-latch-firm', .6), 0, .6); put(y, sweepnoise(m, 1500 + 500 * e, 1, e) * .16 + e * (.12 * np.sin(p) + .12 * np.sin(2 * p) + .05 * np.sin(7.1 * p)) + .2 * band(m, 60, 260) * e, .08); put(y, thump(N(.35), 110, 52, .2), 1.26, 1.1); put(y, metal(N(.6), 190, .35, 12), 1.26, .4); return y
@snd()
def roller_door(i):
    d = 4.4; y = np.zeros(N(d + .9)); k = .15
    while k < d: put(y, metal(N(.3), u(210, 330), .13, 10, 1, .0008), k, u(.25, .5)); put(y, thump(N(.1), 140, 80, .05), k, .3); k += .105 + R.normal() * .008
    m = N(d); t = np.linspace(0, 1, m); e = np.minimum(1, np.minimum(t * 12, (1 - t) * 12)); p = 2 * np.pi * np.cumsum(98 * e + 1) / SR; put(y, e * (.2 * np.sin(p) + .15 * np.sin(2 * p) + .08 * np.sin(6.1 * p) + .22 * band(m, 150, 2500)), .05); put(y, thump(N(.6), 90, 42, .35), d, 1.2); put(y, metal(N(.8), 130, .6, 14), d, .6); return y
@snd()
def airlock_cycle(i):
    n = N(9); t = T(n); out = []; h = ir(1.3, .5)
    for c in range(2):
        seed(500 + c); y = np.zeros(n); [put(y, tone(740, .16, r=.04), .05 + k * .32, .12) for k in range(2)]; dsp.seed(900)
        put(y, thump(N(.5), 95, 40, .3), .85, 1.5); put(y, metal(N(1.2), 105, .8, 16, .9, .0015), .85, .7); dsp.seed(500 + c); e = np.clip((t - 1.1) / .12, 0, 1) * np.exp(-np.maximum(0, t - 1.4) / 1.9) * np.clip((7.4 - t) / .3, 0, 1); y += .55 * sweepnoise(n, 700 + 3400 * np.exp(-np.maximum(0, t - 1.1) / 1.6), .8, e * (1 + .1 * slow(n, 18, -1, 1))) + .3 * band(n, 60, 320, 2, -.4) * e
        r = np.clip((t - 1.3) / 1.2, 0, 1) * np.clip((7.2 - t) / 1.0, 0, 1); p = 2 * np.pi * np.cumsum(20 + 57 * r) / SR; y += r * (.10 * np.sin(p) + .11 * np.sin(2 * p + 1) + .06 * np.sin(4 * p) + .03 * np.sin(11.1 * p)); [put(y, kit('mechanical-latch-heavy', .5), tt, .5) for tt in (7.3, 7.52)]; put(y, thump(N(.5), 88, 38, .3), 7.75, 1.4); put(y, metal(N(1.1), 98, .8, 16, .9, .0015), 7.75, .6); put(y, tone(988, .3, r=.1), 8.25, .1); out.append(verb(y, h, .35, False))
    return fade(np.stack(out), .01, .4)
@snd(2)
def airlock_door(i):
    y = np.zeros(N(3.8)); [put(y, kit('mechanical-lock-heavy', .45), .02 + .33 * k, .5) for k in range(2)]; m = N(1.9); t = np.linspace(0, 1, m); e = np.minimum(1, np.minimum(t * 7, (1 - t) * 9)); p = 2 * np.pi * np.cumsum(52 + 20 * e) / SR; put(y, e * (.22 * np.sin(p) + .2 * np.sin(2 * p) + .12 * np.sin(3 * p) + .06 * np.sin(8.1 * p) + .3 * band(m, 50, 380)), .7)
    a, b = (.6, 2.6) if i == 0 else (.7, 2.62); m = N(.9); put(y, sweepnoise(m, np.linspace(3500, 1200, m), .9, np.exp(-np.linspace(0, 5, m))), a if i == 0 else b + .1, .3); put(y, thump(N(.8), 90, 32, .5, .04), b, 1.4 if i == 0 else 2.2); put(y, metal(N(1.2), 74, 1.0, 20, .9, .0015), b, .7 if i == 0 else 1.1); return verb(y, ir(1.1, .4), .3)
@snd(2)
def tool_ratchet(i): y = np.zeros(N(1.4 + .3 * i)); [put(y, kit('mechanical-ratchet-' + ('heavy', 'light')[i], u(.72, .8)), .02 + k * .46, 1) for k in range(2 + i)]; [put(y, metal(N(.06), 1700, .03, 6), .02 + k * .046, .12) for k in range(24)]; return y
def iron(n, f0, t60):  # a struck block: many partials of nearly the same strength, none of them alone, each a close pair
    r = np.array([1, 1.47, 2.09, 2.56, 3.39, 4.08, 5.18, 6.21, 7.45, 9.1, 11.3, 13.9]) * (1 + R.normal(size=12) * .02); f = np.concatenate([f0 * r, f0 * r * (1 + R.uniform(.004, .012, 12))]); a = np.tile(np.array([.55, .8, 1, .9, 1, .8, .85, .65, .6, .5, .4, .3]), 2) * R.uniform(.7, 1, 24); return modal(n, f, t60 * (f0 / f) ** .5, a * .4, 0, .00015)
@snd(4)
def tool_hammer(i):
    y = np.zeros(N(1.5)); [(put(y, iron(N(.9), 330 + 40 * i, .32), tt, .8 * g), put(y, burst(N(.06), 700, 8000, .022), tt, 2.4 * g), put(y, thump(N(.15), 170, 100, .07), tt, .7 * g)) for tt, g in ([(0, 1)], [(0, .8), (.41, 1)], [(0, 1), (.08, .15)], [(0, .7), (.35, .85), (.69, 1)])[i]]; return y
@snd()
def tool_grinder(i): n = N(4.2); t = T(n); r = np.clip(t / .5, 0, 1) * np.clip((4.2 - t) / 1.1, 0, 1); ld = np.clip((t - .9) / .15, 0, 1) * np.clip((2.8 - t) / .2, 0, 1); p = 2 * np.pi * np.cumsum(20 + (430 - 60 * ld) * r ** .6) / SR; return r * (.2 * np.sin(p) + .2 * np.sin(2 * p) + .14 * np.sin(4.02 * p) + .1 * band(n, 1500, 7000)) + ld * slow(n, 22, .5, 1) * (.35 * band(n, 2500, 9000) + .16 * sweepnoise(n, np.full(n, 3100.), 7, np.ones(n)))
@snd()
def tool_drill(i): n = N(2.6); t = T(n); r = np.clip(t / .25, 0, 1) * np.clip((2.6 - t) / .45, 0, 1); p = 2 * np.pi * np.cumsum(10 + 215 * r * (1 - .18 * np.clip((t - .6) * 2, 0, 1))) / SR; return r * (.3 * signal.sawtooth(p) * .4 + .25 * np.sin(2 * p) + .18 * np.sin(6.1 * p) + .1 * np.sin(11.2 * p) + .16 * band(n, 900, 5000) * (1 + .5 * np.sin(p / 3)))
@snd(2)
@snd(6)
def glass(i):
    y = np.zeros(N(1.1)); f = [1720, 2240, 1980, 2630, 1450, 3050][i]; r = np.array([1, 2.32, 4.25, 6.63]); g = lambda k=1: modal(N(1), f * k * r, .7 / r ** .9, [1, .6, .35, .15], .004, .00012) + .6 * modal(N(1), f * k * r * 1.0028, .6 / r ** .9, [1, .6, .35, .15], .001, .00012); put(y, g(), .005); put(y, g(u(1.12, 1.35)), .006, .7); put(y, modal(N(.03), [650, 1100], [.02, .012], [1, .5]), .005, .4)
    if i in (1, 4): put(y, g(1.02)[:N(.5)], u(.06, .1), .35)
    if i == 5: y *= .5; put(y, modal(N(.12), [180, 330, 620], [.07, .05, .03], [1, .8, .5]), .01, 1.0)  # set down on the bar
    return y
@snd()
def pour(i):
    d = 2.6; n = N(d + .5); y = np.zeros(n)
    for p in np.sort(R.uniform(0, d, 520)): x = p / d; f = R.lognormal(np.log(620 + 700 * x), .38); m = N(u(.012, .04)); t = T(m); put(y, np.sin(2 * np.pi * f * (1 + 2.5 * t) * t) * np.exp(-6 * np.arange(m) / m), p, R.lognormal(-1, .7) * min(1, 12 * x, 8 * (1 - x)))
    m = N(d); put(y, band(m, 1500, 6000) * np.minimum(1, np.minimum(np.linspace(0, 12, m), np.linspace(8, 0, m))), 0, .08); return y
@snd(2)
def piano_key(i): import music; x = music.note('pno', [56, 38][i]).mean(0)[:N(3.5)]; return fade(sos(x, 'low', 3000, 1), .001, 1.5)  # CC0 upright, one voice of it is all the bar has left
@snd(4)
def paper(i): y = np.zeros(N(.95)); put(y, kit(['props-page-turn', 'foley-paper-touch', 'foley-paper-slide', 'foley-paper-touch'][i], [.85, .7, .8, .85][i]), 0, 1); d = .5; g = grains(d, 70, 1500, 7000, .0008, .003, hump(.3, .7, .2)); put(y, g, .02, .10); return y
@snd(2)
def case_latch(i): y = np.zeros(N(.7)); put(y, kit('mechanical-latch-heavy', .8), 0, .9); put(y, metal(N(.5), 620, .3, 12, 1.1, .0002), .06 + .02 * i, .6); put(y, thump(N(.15), 190, 110, .07), .06, .6); put(y, metal(N(.2), 1500, .08, 6), .16, .15); return y
@snd()
def case_open(i): y = np.zeros(N(1.7)); m = N(.7); t = np.linspace(0, 1, m); f = 520 + 260 * t; put(y, np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * t) ** 2 * slow(m, 45, 0, 1, 2), .1, .09); put(y, kit('foley-plastic-slide', .5), .05, .25); put(y, metal(N(.8), 240, .45, 14, .9, .0008), .85, .6); put(y, thump(N(.25), 130, 75, .12), .85, .9); put(y, kit('foley-fabric-touch', .8), .95, .3); return y
@snd()
def seal_break(i): y = np.zeros(N(.9)); [put(y, kit('foley-paper-touch', 1.1), .0, .3)]; put(y, burst(N(.05), 900, 7000, .018, .0002), .22, 1); put(y, modal(N(.06), [1400, 2600, 4300], [.025, .016, .01], [1, .7, .5], .03, .0002), .22, .9); [put(y, burst(N(.02), 1500, 8000, .008), .24 + u(0, .22), u(.1, .4)) for _ in range(9)]; put(y, metal(N(.3), 1100, .15, 8), .3, .2); return y
@snd()
def item_pickup(i): y = np.zeros(N(.55)); put(y, kit('foley-fabric-touch', .8), 0, .6); put(y, kit('foley-plastic-touch', .6), .05, .4); put(y, metal(N(.25), 520, .12, 9), .06, .2); return y
def drop(i):
    seed(70 + i); y = np.zeros(N(1.5)); tt, g, gap = .01, 1., .19; f = [980, 640][i]
    while gap > .012: put(y, metal(N(.5), f * u(.97, 1.03), .3, 10, 1.2, .0002), tt, g); put(y, burst(N(.03), 600, 5000, .012), tt, .4 * g); tt += gap; gap *= .66; g *= .66
    return y
S['tool_drop'] = (drop, 2)

# ---- radio, tape, ui -------------------------------------------------------------------------------------------------
@snd(3)
def squelch_in(i): n = N(.16 + .02 * i); y = band(n, 500, 3300) * np.interp(np.linspace(0, 1, n), [0, .06, .55, 1], [0, 1, .5, 0]); put(y, modal(N(.03), [700, 1500], [.012, .008], [1, .6]), 0, 1.6); return y
@snd(3)
def squelch_out(i): n = N(.24 + .04 * i); y = band(n, 400, 3300) * np.interp(np.linspace(0, 1, n), [0, .03, .75, .8, 1], [0, .7, 1, .05, 0]); put(y, modal(N(.03), [600, 1300], [.012, .008], [1, .6]), (.24 + .04 * i) * .8, 1.8); return y
def trans(up):
    y = np.zeros(N(1.4)); put(y, kit('mechanical-switch-heavy', .6), 0, 1); put(y, kit('mechanical-latch-heavy', .6), .07, .6); put(y, thump(N(.15), 140, 85, .07), .08, .7); m = N(1.1); t = np.linspace(0, 1, m); f = 48 * (t ** .5 if up else (1 - t) ** 1.5) + 2; p = 2 * np.pi * np.cumsum(f) / SR; put(y, (.12 * np.sin(p * 2) + .1 * np.sin(p * 5) + .05 * band(m, 400, 3000)) * np.minimum(1, (1 - t) * 6), .1, .8); return y
@snd()
def tape_start(i): return trans(True)
@snd()
def tape_stop(i): return trans(False)
@snd()
def ui_tick(i): return modal(N(.06), [1500, 2900], [.04, .02], [1, .3], 0, .0002)
@snd()
def ui_objective(i): y = np.zeros(N(1.4)); [put(y, modal(N(1.1), [f, 2 * f, 3 * f], [.9, .4, .2], [1, .18, .05], 0, .0005), tt, .7) for f, tt in ((440, 0), (659.3, .13))]; return verb(y, ir(.8, .3), .2)
@snd()
def ui_choice(i): return modal(N(.35), [587.3, 1174.7], [.28, .12], [1, .2], 0, .0005)
