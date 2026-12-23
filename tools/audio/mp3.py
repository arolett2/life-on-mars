"""Reads and writes mp3 without ffmpeg on the path: afconvert (part of macOS) decodes, the LAME encoder inside Blender writes. Blender runs without a window and without a sound device.
With ffmpeg installed (Linux) that is used instead. Another Blender: LOM_BLENDER=/path/to/Blender"""
import os, shutil, subprocess, tempfile, numpy as np
SR = 48000; BLENDER = os.environ.get('LOM_BLENDER', '/Applications/Blender.app/Contents/MacOS/Blender'); FF = shutil.which('ffmpeg')
_PY = """
import sys, aud, numpy as np
src, dst, ch, br = sys.argv[sys.argv.index('--') + 1:]; x = np.fromfile(src, np.float32).reshape(-1, int(ch))
aud.Sound.buffer(x, 48000).write(dst, 48000, int(ch), aud.FORMAT_FLOAT32, aud.CONTAINER_MP3, aud.CODEC_MP3, int(br) * 1000)
"""
def write(x, path, br):
    "x: (channels, n) or (n,), br: kbit/s"
    x = np.atleast_2d(x).T.astype(np.float32)
    if FF:
        p = subprocess.run([FF, '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', str(x.shape[1]), '-i', '-', '-c:a', 'libmp3lame', '-b:a', f'{br}k', '-map_metadata', '-1', path], input=x.tobytes(), capture_output=True); assert p.returncode == 0, p.stderr; return
    with tempfile.TemporaryDirectory() as d:
        x.tofile(d + '/x.f32'); open(d + '/w.py', 'w').write(_PY)
        p = subprocess.run([BLENDER, '-b', '--factory-startup', '-noaudio', '--python-exit-code', '3', '--python', d + '/w.py', '--', d + '/x.f32', d + '/o.mp3', str(x.shape[1]), str(br)], capture_output=True, text=True)
        assert p.returncode == 0 and os.path.exists(d + '/o.mp3'), p.stdout[-800:] + p.stderr[-800:]; shutil.copyfile(d + '/o.mp3', path)
def read(f, mono=True):
    "(n,) or (2, n) at 48 kHz. afconvert leaves up to 25 ms of the encoder's padding at the start"
    if FF:
        x = np.frombuffer(subprocess.run([FF, '-v', 'error', '-i', f, '-ac', '1' if mono else '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).astype(float); return x if mono else x.reshape(-1, 2).T.copy()
    with tempfile.TemporaryDirectory() as d:
        subprocess.run(['/usr/bin/afconvert', '-f', 'WAVE', '-d', f'LEF32@{SR}', f, d + '/o.wav'], check=True, capture_output=True); b = open(d + '/o.wav', 'rb').read()
    i, c = 12, 1
    while b[i:i + 4] != b'data':
        if b[i:i + 4] == b'fmt ': c = int.from_bytes(b[i + 10:i + 12], 'little')
        i += 8 + int.from_bytes(b[i + 4:i + 8], 'little')
    n = min(int.from_bytes(b[i + 4:i + 8], 'little'), len(b) - i - 8) // (4 * c) * c; x = np.frombuffer(b[i + 8:i + 8 + 4 * n], np.float32).reshape(-1, c).T.astype(float)
    return x.mean(0) if mono else np.repeat(x, 2, 0) if c == 1 else x.copy()
