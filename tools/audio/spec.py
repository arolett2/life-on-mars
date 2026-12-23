"""spec.py out.png id... : log-frequency spectrogram sheet with the waveform on top of each, for checking by eye."""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from dsp import *
from PIL import Image, ImageDraw
def panel(id, w=620, h=230):
    x = load(os.path.join(os.path.dirname(__file__), f'../../assets/audio/{id}.mp3')); d = len(x) / SR; im = Image.new('RGB', (w, h), (12, 12, 16)); ph = h - 60; win = 2048 if d > .8 else 512; hop = max(16, (len(x)) // w); X = np.pad(x, win); t = np.arange(w) * hop; fr = np.stack([X[i + win // 2:i + win // 2 + win] * np.hanning(win) if i + 2 * win < len(X) else np.zeros(win) for i in t]); S = 20 * np.log10(np.abs(np.fft.rfft(fr, 8192)) / win * 4 + 1e-7); f = np.exp(np.linspace(np.log(20), np.log(18000), ph))[::-1]; img = S[:, np.clip((f / SR * 8192).astype(int), 0, 4096)].T; v = np.clip((img + 95) / 80, 0, 1); rgb = np.stack([np.clip(v * 2 - .2, 0, 1), v ** 1.6, np.clip(.5 - abs(v - .35), 0, .5) * 1.6], -1); im.paste(Image.fromarray((rgb * 255).astype(np.uint8)), (0, 60)); D = ImageDraw.Draw(im)
    e = [np.abs(x[i:i + hop]).max() if i < len(x) else 0 for i in t]; [D.line([(k, 30 - a * 28), (k, 30 + a * 28)], fill=(120, 190, 230)) for k, a in enumerate(e)]
    for q_, n in ((100, '100'), (1000, '1k'), (10000, '10k')): y = 60 + int(np.argmin(abs(f - q_))); D.line([(0, y), (8, y)], fill=(255, 255, 255)); D.text((10, y - 5), n, fill=(255, 255, 255))
    D.text((4, 2), f'{id}  {d:.2f}s', fill=(255, 220, 120)); return im
ids = sys.argv[2:]; c = 3; P = [panel(i) for i in ids]; r = (len(P) + c - 1) // c; S_ = Image.new('RGB', (c * 626, r * 236)); [S_.paste(p, ((k % c) * 626, (k // c) * 236)) for k, p in enumerate(P)]; S_.save(sys.argv[1])
