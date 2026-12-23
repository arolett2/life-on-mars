"""Signal tools for the sound build. 48 kHz mono float arrays unless a function says stereo (2, n).
Loops are periodic by construction: noise, modulators, events and filters are all circular over the loop length."""
import subprocess, numpy as np
from scipy import signal
from scipy.ndimage import maximum_filter1d, uniform_filter1d
SR = 48000
R = np.random.default_rng(1971)
def seed(s): R.bit_generator.state = np.random.default_rng(s).bit_generator.state
def N(s): return int(round(s * SR))
def T(n): return np.arange(n) / SR
def db(x): return 10 ** (x / 20)
def u(a, b): return R.uniform(a, b)

def shaped(n, H):
    "Periodic gaussian noise with magnitude response H(f). Unit rms."
    f = np.fft.rfftfreq(n, 1 / SR); X = (R.normal(size=len(f)) + 1j * R.normal(size=len(f))) * H(np.maximum(f, 1e-3)); X[0] = 0
    x = np.fft.irfft(X, n); return x / (x.std() + 1e-12)
def bp(lo, hi, order=2, tilt=0.0):
    "Band response: Butterworth-like skirts, tilt = power of f inside."
    return lambda f: (f / np.sqrt(lo * hi)) ** tilt / np.sqrt((1 + (lo / f) ** (2 * order)) * (1 + (f / hi) ** (2 * order)))
def lp_(hi, order=2, tilt=0.0): return lambda f: np.maximum(f, 20) ** tilt / np.sqrt(1 + (f / hi) ** (2 * order))
def band(n, lo, hi, order=2, tilt=0.0): return shaped(n, bp(lo, hi, order, tilt))
def filt(x, H):
    "Zero-phase circular filter."
    return np.fft.irfft(np.fft.rfft(x) * H(np.maximum(np.fft.rfftfreq(x.shape[-1], 1 / SR), 1e-3)), x.shape[-1])
def sos(x, kind, f, order=2): return signal.sosfilt(signal.butter(order, f, kind, fs=SR, output='sos'), x)
def slow(n, rate, lo=0.0, hi=1.0, power=1.0):
    "Periodic smooth random curve in lo..hi, wandering about `rate` times a second."
    m = max(3, int(round(n / SR * rate * 2))); k = R.normal(size=m); f = np.fft.rfft(k); big = np.zeros(4096 // 2 + 1, complex); c = min(len(f), len(big)); big[:c] = f[:c] * np.hanning(2 * c + 1)[c:2 * c]
    y = np.fft.irfft(big, 4096); y = (y - y.min()) / (np.ptp(y) + 1e-9); y = y ** power
    return lo + (hi - lo) * np.interp(np.arange(n) / n * 4096, np.arange(4097), np.append(y, y[0]))
def morph(n, bands, envs):
    "Multi-band noise: bands = [(lo, hi, gain)], envs = one curve per band."
    y = np.zeros(n)
    for (lo, hi, g), e in zip(bands, envs): y += band(n, lo, hi, 3) * g * e
    return y
def sweepnoise(n, fc, q, env, tilt=0):
    "Noise through a resonance that moves along fc (Hz curve): overlap-add of short grains filtered in the frequency domain."
    w = 2048; h = w // 4; y = np.zeros(n + 2 * w); win = np.hanning(w + 1)[:w]; f = np.maximum(np.fft.rfftfreq(w, 1 / SR), 20); x = R.normal(size=n + 2 * w)
    for i in range(0, n + w, h):
        j = min(max(i - w // 2, 0), n - 1); c = fc[j]; r = 1 / np.sqrt(1 + (q * (f / c - c / f)) ** 2) * (f / 1000) ** tilt; y[i:i + w] += np.fft.irfft(np.fft.rfft(x[i:i + w] * win) * r) * win
    y = y[w // 2:w // 2 + n]; return y / (y.std() + 1e-9) * env
def exp_env(n, t60, att=0.0005): t = T(n); return (1 - np.exp(-t / att)) * np.exp(-6.91 * t / t60)
def modal(n, freqs, t60s, amps, spread=0.0, exc=0.0006):
    "Struck body: damped partials. exc = contact time (s), softens the attack."
    t = T(n); y = np.zeros(n)
    for f, d, a in zip(freqs, t60s, amps):
        f = f * (1 + R.normal() * spread)
        if f < SR * 0.45: y += a * np.sin(2 * np.pi * f * t + u(0, 0.15)) * np.exp(-6.91 * t / d)
    if exc: k = np.hanning(max(3, N(exc) * 2 + 1)); y = np.convolve(y, k / k.sum())[:n]
    return y
def burst(n, lo, hi, t60, att=0.0005, order=2): return band(n, lo, hi, order) * exp_env(n, t60, att)
def thump(n, f0, f1, t60, drop=0.02): t = T(n); f = f1 + (f0 - f1) * np.exp(-t / drop); return np.sin(2 * np.pi * np.cumsum(f) / SR) * exp_env(n, t60, 0.0015)
def put(y, x, t, g=1.0, circ=False):
    i = N(t); 
    if circ: np.add.at(y, (i + np.arange(len(x))) % len(y), x * g); return y
    e = min(len(y), i + len(x)); 
    if e > i >= 0: y[i:e] += x[:e - i] * g
    return y
def metal(n, f0, t60, count=14, bright=1.0, exc=0.0004, jitter=0.03):
    "Plate-like metal: partials spread by a stiff-plate law with random scatter; high ones die sooner."
    k = np.arange(1, count + 1); f = f0 * (k ** 1.35) * (1 + R.normal(size=count) * jitter * 3); return modal(n, f, t60 * (f0 / f) ** 0.45, (1 / k) ** (1.1 / bright) * R.uniform(0.4, 1, count), 0, exc)
def ir(t60_lo, t60_hi, n=None, pre=0.0, cut=9000):
    n = n or N(t60_lo * 1.1 + pre); y = np.zeros(n); p = N(pre); m = n - p; t = T(m)
    for lo, hi, d in [(40, 250, t60_lo), (250, 1200, (t60_lo * 2 + t60_hi) / 3), (1200, 4000, (t60_lo + 2 * t60_hi) / 3), (4000, cut, t60_hi)]: y[p:] += band(m, lo, hi) * np.sqrt(np.log(hi / lo)) * np.exp(-6.91 * t / d)
    b = min(m, N(0.012)); y[p:p + b] *= np.linspace(0.2, 1, b); return y / np.sqrt((y ** 2).sum())
def verb(x, h, wet, tail=True, circ=False):
    if circ: n = len(x); hh = np.zeros(n); [np.add.at(hh, np.arange(len(h)) % n, h)]; return x + wet * np.fft.irfft(np.fft.rfft(x) * np.fft.rfft(hh), n)
    y = signal.fftconvolve(x, h) * wet; y[:len(x)] += x; return y if tail else y[:len(x)]
def stereo(l, r): return np.stack([l, r])
def load(f, mono=True):
    x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1' if mono else '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).astype(float)
    return x if mono else x.reshape(-1, 2).T.copy()
def fade(x, a=0.002, b=0.02):
    n = x.shape[-1]; i, j = max(1, N(a)), max(1, min(n, N(b))); x = x.copy(); x[..., :i] *= np.linspace(0, 1, i); x[..., n - j:] *= 0.5 + 0.5 * np.cos(np.linspace(0, np.pi, j)); return x
_kb = signal.bilinear_zpk  # (K weighting below, ITU-R BS.1770)
def kw(x):
    y = signal.lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, 0.73248077421585], x); return signal.lfilter([1, -2, 1], [1, -1.99004745483398, 0.99007225036621], y)
def lufs(x): p = (kw(np.atleast_2d(x)) ** 2).mean(-1).sum(); return -0.691 + 10 * np.log10(p + 1e-12)
def limit(x, ceil=db(-1.5), look=0.003):
    a = np.abs(np.atleast_2d(x)).max(0)
    if a.max() <= ceil: return x
    w = N(look) | 1; g = np.minimum(1, ceil / np.maximum(maximum_filter1d(a, 2 * w + 1), 1e-9)); g = uniform_filter1d(g, w); return np.clip(x * g, -ceil, ceil)
