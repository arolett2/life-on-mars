"""Seamless loops. Builders get n = loop length in samples and return a periodic signal (mono n or stereo 2,n)."""
from dsp import *
from oneshots import S as ONE, kit, crackle
import glob, os
L = {}
def loop(f): L[f.__name__] = f; return f
def q(f, n): return max(1, round(f * n / SR)) * SR / n   # nearest frequency that closes the loop
def hum(n, f, amps, drift=0): t = T(n); return sum(a * np.sin(2 * np.pi * q(f * k, n) * t + 1.7 * k) for k, a in amps)
def fm(n, f, depth, rate): # periodic phase for a wandering tone
    w = slow(n, rate, -1, 1); w -= w.mean(); return 2 * np.pi * (q(f, n) * T(n) + np.cumsum(w * depth) / SR)
def two(f, n): return stereo(f(), f())
def width(mono, side, k=.5): return stereo(mono + k * side, mono - k * side)

@loop
def suit_fan(n): p = fm(n, 118, .5, .4); return .5 * band(n, 180, 1500, 1, -.4) + .10 * np.sin(p) + .08 * np.sin(2 * p) + .05 * np.sin(7 * p) + .12 * band(n, 2500, 7000) * slow(n, .5, .8, 1) + .05 * np.sin(fm(n, 1240, 2, .5))
@loop
def wind_mars(n):  # after the published InSight and Perseverance spectra: almost all below 300 Hz, gusts lift the upper bands first
    out = []; g = slow(n, .28, .25, 1, 1.3); core = band(n, 14, 60, 2, -.5) * slow(n, .5, .5, 1) * g
    for c in range(2):
        h = .75 * g + .25 * slow(n, .5, 0, 1); y = .75 * core + morph(n, [(20, 90, .8), (90, 220, .62), (220, 480, .34), (480, 1100, .13), (1100, 3000, .035)], [h, h ** 1.4 * slow(n, 1.6, .5, 1), h ** 2 * slow(n, 2.5, .4, 1), h ** 2.7 * slow(n, 3.5, .3, 1), h ** 3.2]); f = 330 + 260 * h; f = np.concatenate([f, f[:N(1)]]); w = sweepnoise(len(f), f, 11, np.ones(len(f))); k = np.linspace(0, 1, N(1)); w[:N(1)] = w[:N(1)] * np.sqrt(k) + w[n:] * np.sqrt(1 - k); y += .07 * w[:n] * h ** 2; out.append(y)
    return np.stack(out)
def ticks(n, rate, env, lo=1800, hi=7000):
    y = np.zeros(n)
    for _ in range(int(n / SR * rate)):
        p = R.integers(0, n)
        if R.random() < env[p]: f = u(lo, hi); m = N(.012); put(y, modal(m, [f, f * 1.7], [.007, .004], [1, .5], 0, .00008), p / SR, R.lognormal(-1.2, .8), True)
    return y
@loop
def dust_visor(n): e = slow(n, .6, .08, 1, 1.6); return ticks(n, 230, e) * .8 + .10 * band(n, 2500, 9000) * e * slow(n, 9, .3, 1)
@loop
def rover_motor(n):
    y = np.zeros(n); wheel = 1 + .22 * np.sin(2 * np.pi * q(2.17, n) * T(n)) * 1
    for k, det in enumerate((1, 1.006, .991, 1.013)):
        p = fm(n, 212 * det, .9, 1.2); y += sum(a * np.sin(h * p + k * h) for h, a in ((1, .5), (2, .9), (3, .25), (4, .42), (6, .2), (11, .13), (22, .05))) * (.8 + .2 * slow(n, 1.5, 0, 1))
    gear = band(n, 350, 2600) * (1 + .7 * np.sin(fm(n, 53, .4, 1))) * .5; return (y * .85 + gear) * wheel + .6 * band(n, 40, 170) + .05 * np.sin(fm(n, 3150, 3, 2))
@loop
def rover_gravel(n):
    y = np.zeros(n); e = slow(n, 3, .35, 1)
    for _ in range(int(n / SR * 150)):
        p = R.integers(0, n); f = np.exp(u(np.log(500), np.log(4200))); m = N(.02); put(y, modal(m, [f, f * 1.7, f * 2.6], [.012, .008, .005], [1, .5, .3], 0, .00015), p / SR, R.lognormal(-.6, .8) * e[p] * (700 / f) ** .4, True)
    for _ in range(int(n / SR * 5)): put(y, thump(N(.15), u(90, 140), 55, .08), u(0, n / SR), R.lognormal(-.1, .5), True)
    return y + morph(n, [(35, 130, .9), (130, 600, .55), (600, 2500, .3), (2500, 8000, .16)], [slow(n, 4, .4, 1), slow(n, 9, .3, 1), slow(n, 16, .3, 1), slow(n, 24, .2, 1)])
@loop
def cabin_air(n):
    a, b = band(n, 45, 900, 1, -.75), [band(n, 60, 1800, 1, -.6) for _ in range(2)]; h = hum(n, 100, [(1, .10), (2, .07), (3, .03), (4, .02)]) + .06 * np.sin(fm(n, 347, .6, .3)) + .025 * np.sin(fm(n, 1184, 1.2, .3)); return np.stack([.6 * a + .6 * x * slow(n, .3, .85, 1) + h * (1 if i else .8) + .035 * band(n, 2500, 8000) for i, x in enumerate(b)])
@loop
def fan(n): p = fm(n, 86, .3, .5); return (.35 * np.sin(p) + .22 * np.sin(2 * p) + .12 * np.sin(3 * p) + .06 * np.sin(5 * p)) + .7 * band(n, 120, 1600, 1, -.5) * (1 + .15 * np.sin(p)) + .05 * np.sin(fm(n, 25, .1, .2) * 25)
@loop
def pump(n):
    y = np.zeros(n); k = 12; [(put(y, thump(N(.16), 105, 62, .1, .02), i * n / SR / k, 1, True), put(y, burst(N(.2), 200, 1400, .11, .02), i * n / SR / k + .07, .22, True), put(y, modal(N(.05), [820, 1500], [.02, .012], [1, .5], .03, .0005), i * n / SR / k + .24, .08, True)) for i in range(k)]; return y + hum(n, 50, [(1, .10), (2, .16), (3, .05), (6, .04)]) + .12 * band(n, 100, 900)
@loop
def alarm_master(n):  # two-tone warble, the kind that lives behind a grille
    t = T(n); f = np.where((t * 4) % 1 < .5, 1, 0); f = np.convolve(np.tile(f, 3), np.hanning(481) / np.hanning(481).sum(), 'same')[n:2 * n]; p = 2 * np.pi * np.cumsum(620 + 260 * f) / SR; p *= round(p[-1] / 2 / np.pi) * 2 * np.pi / p[-1]; return filt(np.tanh(2.2 * np.sin(p)) + .2 * np.sin(3 * p), bp(420, 3600, 1))
@loop
def alarm_caution(n):
    y = np.zeros(n); [put(y, fade(np.sin(2 * np.pi * 660 * T(N(.32))) + .25 * np.sin(2 * np.pi * 1320 * T(N(.32))), .012, .09), t, 1, True) for t in (.1, .52)]; return verb(y, ir(.25, .1), .12, circ=True)
@loop
def launch_rumble(n):
    out = []; e = slow(n, 1.2, .7, 1); sub = band(n, 18, 55, 3) * slow(n, 5, .55, 1) * 1.25 + band(n, 28, 90, 2) * slow(n, 8, .4, 1)
    for c in range(2): out.append((sub + morph(n, [(70, 200, .95), (200, 600, .6), (600, 1800, .3), (1800, 6000, .10)], [slow(n, r, .3, 1) for r in (9, 13, 18, 24)])) * e)  # never squash these with tanh: it takes the weight out and leaves a buzz
    return np.stack(out)
@loop
def launch_crackle(n):
    out = []; e = slow(n, 2.2, .3, 1); common = crackle(n, 260, e)
    for c in range(2): out.append(filt(common * .7 + crackle(n, 240, e * slow(n, 6, .3, 1)), bp(70, 9000, 1)))
    return np.stack(out)
@loop
def maxq_buffet(n):
    e = slow(n, 3.5, .15, 1, 1.4); y = band(n, 16, 60, 2) * 1.2 * e; hits = np.zeros(n); [put(hits, thump(N(.5), u(55, 95), 26, u(.15, .35), .03), u(0, n / SR), R.lognormal(-.2, .5), True) for _ in range(int(n / SR * 6))]; return np.stack([y + hits + morph(n, [(60, 250, .8), (250, 900, .4), (900, 4000, .16)], [e * slow(n, 9, .2, 1), e * slow(n, 14, .2, 1), e ** 2 * slow(n, 20, .2, 1)]) for _ in range(2)])
@loop
def rattle(n):
    def side():
        y = np.zeros(n); fs = [u(300, 1600) for _ in range(9)]; e = [slow(n, 2.5, 0, 1, 2) for _ in fs]
        for f, en in zip(fs, e):
            hit = [metal(N(.12), f, .06, 7, .9, .0006) for _ in range(3)]; p = 0.
            while p < n / SR: put(y, hit[R.integers(3)], p, en[int(p * SR) % n] * u(.3, 1), True); p += 1 / u(17, 31)
        return y
    return two(side, n)
@loop
def reentry_roar(n):  # the fire, after the Orion film: a rush strongest at 1 to 2 kHz, next to nothing under 100 Hz. The deep rumble of a slow capsule is another sound (maxq_buffet, or one of its own)
    e = slow(n, .8, .75, 1); return np.stack([e * morph(n, [(130, 450, .30), (450, 950, .62), (950, 2100, 1), (2100, 4500, .60), (4500, 10000, .26)], [slow(n, r, .6, 1) for r in (4, 6, 9, 13, 17)]) for _ in range(2)])
@loop
def retro_burn(n):
    p = fm(n, 88, 1.2, 1.5); c = band(n, 24, 80, 2) * slow(n, 7, .5, 1) + .18 * np.sin(p); return np.stack([1.0 * (c + morph(n, [(80, 260, .95), (260, 900, .6), (900, 3000, .3), (3000, 9000, .12)], [slow(n, r, .45, 1) for r in (8, 12, 18, 25)])) + .05 * crackle(n, 130, slow(n, 2, .3, 1)) for _ in range(2)])

# ---- earth -----------------------------------------------------------------------------------------------------------
def syll(d, f, am=0, h=.12, noise=0):  # one bird syllable: f = control points in Hz
    n = N(d); t = np.linspace(0, 1, n); c = np.interp(t, np.linspace(0, 1, len(f)), f); c = uniform_filter1d(c, max(3, n // len(f) // 2)); p = 2 * np.pi * np.cumsum(c) / SR; y = np.sin(p) + h * np.sin(2 * p); y *= np.sin(np.pi * t) ** .7 * (1 + (am and .8 * np.sin(2 * np.pi * am * T(n)))); return y + noise * band(n, min(f), max(f) * 1.3) * np.sin(np.pi * t)
def birds_():
    A = lambda b: [(0, syll(.16, [b, b * 1.25, b * 1.1])), (.21, syll(.11, [b * 1.35, b * 1.1])), (.36, syll(.3, [b * 1.1, b * 1.4, b * .95, b * 1.05]))]                                 # thrush phrase
    B = lambda b: [(k * .075, syll(.05, [b * 1.2, b * .85]) * (.4 + .6 * min(1, k / 4))) for k in range(R.integers(7, 13))]                                             # chip trill
    C = lambda b: [(tt, syll(d, [b * .40, b * f, b * f * .97, b * .39], 0, .2, .10) * g) for tt, d, f, g in ((0, .16, .45, .3), (.24, .42, .50, .45), (.82, .26, .44, .32), (1.22, .30, .43, .3))]                                                              # dove
    D = lambda b: [(0, syll(.62, [b * .7, b * 1.55, b * 1.5], 0, .06))]                                                                                       # rising whistle
    E = lambda b: [(k * u(.13, .2), syll(.09, [b * .9, b * 1.1, b * .8], 90, .3, .3)) for k in range(4)]                                                         # rasp
    return [(A, 2500), (B, 4300), (C, 1050), (D, 1750), (E, 3100), (A, 3200), (B, 5400), (D, 2300)]
@loop
def birds(n):
    out = np.zeros((2, n)); H = [ir(1.4, .5, pre=.015) for _ in range(2)]; wet = np.zeros((2, n)); d = n / SR
    for k, (P, b) in enumerate(birds_()):
        pan = u(.1, .9); dist = [.9, .7, .45, .5, .3, .4, .3, .5][k]; b *= u(.95, 1.05); p = u(0, 4)
        while p < d - 1:
            for tt, x in P(b * u(.98, 1.02)):
                for c, g in ((0, np.cos(pan * 1.57)), (1, np.sin(pan * 1.57))): put(out[c], x, p + tt + .0004 * c, g * dist * .5, True); put(wet[c], x, p + tt, g * (.35 + .3 * (1 - dist)), True)
            p += u(2.4, 6) * (1 + .6 * (1 - dist))
    try: g = [f for f in glob.glob('/root/w/src/audio/esc/rooster*')]
    except OSError: g = []
    return np.stack([filt(verb(out[c], H[c], 0, circ=True) + .5 * (verb(wet[c], H[c], 1, circ=True) - wet[c]), lp_(9000, 1)) for c in range(2)]) + .006 * np.stack([band(n, 200, 6000, 1, -.5) for _ in range(2)])
@loop
def insects(n):
    out = np.zeros((2, n)); t = T(n)
    for k in range(9):
        f = q(u(3900, 7600), n); r = q(u(18, 62), n); ch = q(u(.35, 1.4), n) if k % 3 else q(1 / (n / SR) * 2, n); on = np.clip(np.sin(2 * np.pi * ch * t + u(0, 6)) * 4 + (1.5 if k % 3 else 3), 0, 1); x = np.sin(2 * np.pi * f * t) * np.clip(np.sin(2 * np.pi * r * t + u(0, 6)), 0, 1) ** 1.5 * on * u(.2, 1) * (5000 / f) ** 1.5; p = u(.05, .95); out[0] += x * np.cos(p * 1.57); out[1] += x * np.sin(p * 1.57)
    return out + .1 * np.stack([band(n, 3500, 9000) for _ in range(2)])
@loop
def sea(n):  # CC0 beach recordings, overlapped on a circle, with a slow synthetic swell underneath for depth
    out = np.zeros((2, n)); fs = ['5-208810-A-11', '5-208810-B-11', '4-182613-A-11', '4-182613-B-11', '2-133863-A-11']; X = []
    for f in fs: x = load(f'/root/w/src/audio/esc/sea_waves_{f}.wav'); x = sos(x, 'high', 45); X.append(x / x.std())
    m = min(map(len, X)); w = np.sqrt(np.hanning(m)); hop = n / 5; 
    for c in range(2):
        for k in range(5): x = X[(k * 2 + c * 1) % 5][:m]; put(out[c], (x if not (k + c) % 2 else x) * w, (k * hop + c * hop * .43) / SR, 1, True)
    e = slow(n, .16, .35, 1); out = np.stack([filt(o, lp_(5200, 1)) * e for o in out]); return out + .35 * np.stack([band(n, 40, 500, 1, -.6) for _ in range(2)]) * (1.2 - .7 * e)
@loop
def wind_earth(n): g = slow(n, .3, .25, 1); return np.stack([morph(n, [(40, 160, .9), (160, 500, .8), (500, 1500, .45), (1500, 5000, .25)], [g, g * slow(n, 1, .5, 1), g ** 1.5 * slow(n, 1.5, .4, 1), g ** 1.8 * slow(n, 2.5, .3, 1)]) for _ in range(2)])
@loop
def floodlight(n): b = hum(n, 100, [(1, .5), (2, .35), (3, .3), (4, .12), (5, .16), (7, .10), (9, .07), (12, .05), (15, .03)]); return b + .10 * band(n, 2000, 7000) * (np.abs(np.sin(2 * np.pi * q(50, n) * T(n))) ** 6)
@loop
def lift_motor(n): p = fm(n, 74, .35, .8); y = .3 * np.sin(p) + .45 * np.sin(2 * p) + .28 * np.sin(3 * p) + .12 * np.sin(6 * p) + .10 * np.sin(9 * p) + .05 * np.sin(23 * p); k = 10; [put(y, thump(N(.12), 130, 80, .06) + .15 * burst(N(.12), 400, 2500, .03), i * n / SR / k + (i % 2) * .05, .4, True) for i in range(k)]; return y * (1 + .1 * slow(n, 3, -1, 1)) + .35 * band(n, 70, 700, 1, -.4) + .06 * band(n, 1500, 5000) * slow(n, 6, .3, 1)
@loop
def lox_vent(n): e = slow(n, 1.2, .75, 1); return morph(n, [(120, 500, .3), (500, 1500, .5), (1500, 5000, .9), (5000, 13000, .6)], [e * slow(n, 6, .5, 1), e * slow(n, 9, .6, 1), e, e])
def scuffs(n, rate, g, hh):
    y = np.zeros((2, n))
    for _ in range(int(n / SR * rate)): f = R.choice(['step_terrazzo', 'step_concrete']); s = ONE[f][0](0); s = s / np.abs(s).max(); c = R.integers(2); put(y[c], s, u(0, n / SR), R.lognormal(-1.2, .6), True)
    return np.stack([g * (.4 * y[c] + verb(y[c], hh[c], 1, circ=True) - y[c]) for c in range(2)])

# ---- city ------------------------------------------------------------------------------------------------------------
@loop
def cavern_air(n):
    c = band(n, 22, 90, 2, -.5) * slow(n, .3, .6, 1); h = .07 * hum(n, 50, [(1, 1), (2, 1.2), (3, .4), (4, .3)]) * slow(n, .3, .6, 1); dr = np.zeros((2, n)); [put(dr[R.integers(2)], ONE['drip'][0](int(R.integers(6))), u(0, n / SR), R.lognormal(-1.8, .6), True) for _ in range(7)]; H = [ir(4.8, 1, pre=.05, cut=5500) for _ in range(2)]
    return np.stack([.8 * c + h + morph(n, [(70, 220, .55), (220, 700, .3), (700, 2200, .10), (2200, 6000, .02)], [slow(n, r, .5, 1) for r in (.3, .4, .5, .5)]) + .9 * (verb(dr[i], H[i], 1, circ=True) - dr[i]) for i in range(2)])
@loop
def vent(n): return morph(n, [(60, 250, .8), (250, 900, .7), (900, 3000, .35), (3000, 8000, .12)], [slow(n, 1, .8, 1)] * 4) + .16 * hum(n, 48, [(1, .7), (2, 1), (3, .4), (6, .3)]) + .12 * filt(band(n, 300, 420, 4), lp_(2000))
@loop
def neon(n): t = T(n); p = 2 * np.pi * q(100, n) * t; z = np.sin(p) + .3 * np.sin(p / 2); b = np.tanh(6 * z) * .35; fl = 1 - .6 * (slow(n, 6, 0, 1, 6) > .5); return filt(b * uniform_filter1d(np.tile(fl, 3), 400)[n:2 * n], bp(160, 5200, 1, .35)) + .12 * band(n, 2500, 9000) * np.abs(np.sin(p / 2)) ** 5
@loop
def archive_hush(n): c = band(n, 30, 130, 1, -.7); return np.stack([.7 * c + .5 * band(n, 90, 700, 1, -.8) * slow(n, .3, .7, 1) + .05 * band(n, 900, 5000, 1, -.5) + .05 * hum(n, 50, [(2, 1), (4, .3)]) for _ in range(2)])
@loop
def clock(n):  # ticks cut from a CC0 recording, set on an exact second
    x = load('/root/w/src/audio/esc/clock_tick_5-219342-A-38.wav'); x = sos(x, 'high', 150); e = np.abs(x); pk = []; ee = e.copy()
    for _ in range(4): i = int(ee.argmax()); pk.append(i); ee[max(0, i - N(.3)):i + N(.3)] = 0
    cuts = [fade(x[max(0, i - N(.012)):i + N(.13)], .004, .06) for i in pk if i + N(.13) < len(x)]; y = np.zeros(n)
    for k in range(8): c = cuts[k % 2] / np.abs(cuts[k % 2]).max(); put(y, c, .05 + k, 1 if k % 2 else .82, True); put(y, modal(N(.2), [210, 440, 930], [.12, .08, .05], [1, .6, .3], .01, .001), .062 + k, .16, True)
    return y
@loop
def kettle(n):
    y = np.zeros(n)
    for _ in range(int(n / SR * 160)): f = R.lognormal(np.log(420), .5); m = N(u(.012, .04)); put(y, np.sin(2 * np.pi * f * (1 + 2 * T(m)) * T(m)) * np.exp(-6 * np.arange(m) / m), u(0, n / SR), R.lognormal(-1, .7), True)
    return y + .5 * band(n, 100, 700) + .22 * band(n, 2000, 7000)
@loop
def fridge(n): return hum(n, 50, [(1, .3), (2, 1), (3, .2), (4, .45), (6, .2), (8, .1), (14, .04)]) * slow(n, 1, .92, 1) + .25 * band(n, 80, 600)
@loop
def radio_static(n): return morph(n, [(400, 1200, .7), (1200, 3300, 1)], [slow(n, 3, .7, 1), slow(n, 5, .6, 1)]) + .5 * ticks(n, 25, np.ones(n), 900, 2800) + .05 * np.sin(fm(n, 1370, 4, .5))
@loop
def tape_hiss(n): t = T(n); y = band(n, 1200, 9500, 1, .3) * (1 + .1 * slow(n, 2, -1, 1)) + .16 * np.sin(2 * np.pi * q(50, n) * t) + .06 * np.sin(2 * np.pi * q(150, n) * t) + .12 * band(n, 60, 400); return y + .7 * ticks(n, 5, np.ones(n), 1500, 6000)
@loop
def water_run(n):  # a tap or a jet that keeps running: the middle of pour, on a circle
    y = np.zeros(n)
    for _ in range(int(n / SR * 200)): f = max(330, R.lognormal(np.log(970), .42)); m = N(u(.012, .04)); t = T(m); put(y, np.sin(2 * np.pi * f * (1 + 2.5 * t) * t) * np.exp(-6 * np.arange(m) / m), u(0, n / SR), R.lognormal(-1, .7), True)
    return y + band(n, 1500, 6000) * .08
@loop
def servo_run(n):  # the small gears of the survey robot, for as long as she drives
    p = fm(n, 372, 5, 1.4); w = 1 + .16 * np.sin(2 * np.pi * q(3.1, n) * T(n)); y = sum(np.sin(p * k + k) * a for k, a in [(1, .5), (2, .7), (3, .3), (5, .3), (8, .2), (11, .1)]) * w
    y = y * .6 + 1.1 * band(n, 900, 4800) * (1 + .5 * np.sin(p / 4)) * w; return y + 1.4 * ticks(n, 26, np.ones(n), 900, 2600)
