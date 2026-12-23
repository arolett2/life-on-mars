"""python tools/tex/build.py [slot ...]   builds textures, then refreshes slots.json with measured averages."""
import sys, json, time, subprocess, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import texlib as T, slots_mineral
S = dict(slots_mineral.SLOTS)
try:
    import slots_made; S.update(slots_made.SLOTS)
except ImportError: pass
p = os.path.join(T.OUT, '_measured.json')
for n in sys.argv[1:] or list(S) + ['helpers']:
    if n == 'helpers': slots_made.helpers(); continue
    t = time.time(); x, kw = S[n](); 
    if n.startswith('mars_'): L = T.lum(x.c)[..., None]; x.c = L + (x.c - L) * .84  # slightly calmer than lab spectra: reads like rover photographs
    m = T.save(n, x, **kw); print(f'   {time.time()-t:.0f}s', flush=True)
    import fcntl; L = open('/tmp/_meas.lock', 'w'); fcntl.flock(L, 2)
    J = json.load(open(p)) if os.path.exists(p) else {}; J[n] = m; json.dump(J, open(p, 'w'), indent=0); L.close()
subprocess.run([sys.executable, os.path.join(os.path.dirname(__file__), 'slots.py')])
