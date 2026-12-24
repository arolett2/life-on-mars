"""One return of the Perihelion from Mars into the air of Earth. Source of part A of docs/REENTRY_MEASURED.md.
uv run --with numpy python tools/entry_flight.py                the flight, moment by moment
uv run --with numpy python tools/entry_flight.py --check        the same program against Apollo 11, Artemis I and Stardust
uv run --with numpy python tools/entry_flight.py --sweep        what other entry angles and speeds would do
uv run --with numpy python tools/entry_flight.py --json 1       every second as JSON
uv run --with numpy python tools/entry_flight.py --game         writes src/scenes/reentry/table.js, the legs the game plays
Point mass in three dimensions, round turning Earth, no wind, gravity 1/r2. Air: US Standard Atmosphere 1976.
Heating: Sutton-Graves (convective) and Tauber-Sutton (radiative; its table of speeds is written from memory, see the check with Stardust).
The ship's mass, drag and shield are chosen (docs, A2). Units: m, s, kg, W."""
import json, math, sys
import numpy as np
g0, RE, GM, OM = 9.80665, 6371000., 3.986004e14, 7.292115e-5
D = math.pi / 180
# ---------------------------------------------------------------- air
LAY = [(0, 288.15, -.0065), (11000, 216.65, 0), (20000, 216.65, .001), (32000, 228.65, .0028), (47000, 270.65, 0), (51000, 270.65, -.0028), (71000, 214.65, -.002), (84852, 186.946, 0)]
PB = [101325.]
for (h0, T0, a), (h1, *_r) in zip(LAY, LAY[1:]):
    PB.append(PB[-1] * (math.exp(-g0 * (h1 - h0) / (287.053 * T0)) if a == 0 else (1 + a * (h1 - h0) / T0) ** (-g0 / (287.053 * a))))
HI = [(86, 6.958e-6), (90, 3.416e-6), (95, 1.393e-6), (100, 5.604e-7), (105, 2.325e-7), (110, 9.708e-8), (115, 4.289e-8), (120, 2.222e-8), (130, 8.152e-9), (140, 3.831e-9), (150, 2.076e-9), (200, 2.541e-10)]
def air(z):
    """density, pressure, speed of sound"""
    if z < 86000:
        z = max(z, 0); h = 6356766 * z / (6356766 + z); i = 7
        while h < LAY[i][0]: i -= 1
        h0, T0, a = LAY[i]; T = T0 + a * (h - h0)
        p = PB[i] * (math.exp(-g0 * (h - h0) / (287.053 * T0)) if a == 0 else (T / T0) ** (-g0 / (287.053 * a)))
        return p / (287.053 * T), p, math.sqrt(1.4 * 287.053 * T)
    k = z / 1000; i = 0
    while i < len(HI) - 2 and k > HI[i + 1][0]: i += 1
    (a, ra), (b, rb) = HI[i], HI[i + 1]; r = ra * (rb / ra) ** ((k - a) / (b - a)); return r, r * 287.053 * 190, 276.
AIR = [air(10. * i) for i in range(20001)]
def fair(z):
    q = min(max(z / 10., 0), 19999.); i = int(q); f = q - i; A, B = AIR[i], AIR[i + 1]
    return A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f, A[2] + (B[2] - A[2]) * f
# ---------------------------------------------------------------- heat, W/m2 at the middle of the shield
FV = [(0, 0), (8000, 0), (9000, 1.5), (9250, 4.3), (9500, 9.7), (9750, 19.5), (10000, 35), (10250, 55), (10500, 81), (10750, 115), (11000, 151), (11500, 238), (12000, 359), (12500, 495), (13000, 660), (13500, 850), (14000, 1065), (14500, 1313), (15000, 1550)]
def heat(rho, v, Rc, Rr):
    qc = 1.7415e-4 * math.sqrt(rho / Rc) * v ** 3
    if v <= 8000: return qc, 0.
    a = min(1.072e6 * v ** -1.88 * rho ** -.325, 1. if Rr <= 1 else .6 if Rr <= 2 else .5)
    return qc, 4.736e8 * Rr ** a * rho ** 1.22 * float(np.interp(v, [f[0] for f in FV], [f[1] for f in FV]))
LAM = np.linspace(400e-9, 700e-9, 31)
def bright(s, CdA, A, r):
    """star magnitude from r metres away: the hot shield seen half from the side, and 0.2 % of the braking power as light of the gas (fades below 4.5 km/s)"""
    T = max(wall(s['qc'] * 1.3 + s['qr']), 300); B = float(np.mean(3.7418e-16 / LAM ** 5 / (np.exp(1.43878e-2 / (LAM * T)) - 1)) * 300e-9)
    I = .85 * B * A / math.pi * .5 + .002 * min(1, max(0, (s['v'] - 2500) / 2000)) * .5 * s['rho'] * s['v'] ** 3 * CdA / (4 * math.pi)
    return -26.74 - 2.5 * math.log10(max(I / r ** 2, 1e-30) / 530)
wall = lambda q: (q / (.85 * 5.67e-8)) ** .25  # surface in balance with the heating, K
# ---------------------------------------------------------------- vectors
dot = lambda a, b: a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
cross = lambda a, b: (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])
norm = lambda a: math.sqrt(dot(a, a))
unit = lambda a: (lambda n: (a[0] / n, a[1] / n, a[2] / n))(norm(a))
def enu(lat, lon):
    sl, cl, so, co = math.sin(lat), math.cos(lat), math.sin(lon), math.cos(lon); return (-so, co, 0.), (-sl * co, -sl * so, cl), (cl * co, cl * so, sl)
def start(z, V, gam, lat, lon, az):  # inertial speed and angle; at t = 0 the turning Earth and the fixed frame coincide
    e, n, u = enu(lat * D, lon * D); c, s = math.cos(gam * D), math.sin(gam * D); h = (math.sin(az * D), math.cos(az * D))
    return [(RE + z) * k for k in u] + [V * (c * (h[0] * e[i] + h[1] * n[i]) + s * u[i]) for i in range(3)]
def geo(p, t):  # latitude, longitude (degrees), height
    r = norm(p); return math.asin(p[2] / r) / D, ((math.atan2(p[1], p[0]) - OM * t) / D + 540) % 360 - 180, r - RE
def arc(a, b):  # distance over the ground, m
    A, B = enu(a[0] * D, a[1] * D)[2], enu(b[0] * D, b[1] * D)[2]; return RE * math.atan2(norm(cross(A, B)), dot(A, B))
def bearing(a, b):
    e, n, _ = enu(a[0] * D, a[1] * D); B = enu(b[0] * D, b[1] * D)[2]; return math.atan2(dot(B, e), dot(B, n)) / D % 360
# ---------------------------------------------------------------- the flight
MACH = ([0, .6, .9, 1.2, 2, 5], [.70, .73, .82, .92, .97, 1.])  # drag of a blunt shield below Mach 5 as a part of its full value
def fly(c, s, tmax=2400, dt=.1):
    """c: m, CdA, LD, Rc, Rr (nose radii for the heat), plan(state) -> cos of the bank angle wanted, stop(state). Returns rows of dicts."""
    out = []; t = 0; y = list(s); n0 = unit(cross(y[:3], y[3:])); bank = 0.; side = 1; Q = 0; mem = {}; steep = c.get('band', 1.2)
    def look(y, t):
        p, v = y[:3], y[3:]; r = norm(p); u = (p[0] / r, p[1] / r, p[2] / r); w = (v[0] + OM * p[1], v[1] - OM * p[0], v[2]); vr = norm(w); rho, pr, a = fair(r - RE); return p, v, r, u, w, vr, rho, pr, a
    def acc(y, t, bank):
        p, v, r, u, w, vr, rho, pr, a = look(y, t); d = (w[0] / vr, w[1] / vr, w[2] / vr); M = vr / a
        q = .5 * rho * vr * vr; dr = q * c['CdA'] * (np_interp(M) if c.get('blunt', 1) else 1) / c['m']; k = dot(u, d); up = unit((u[0] - k * d[0], u[1] - k * d[1], u[2] - k * d[2])); si = cross(d, up)
        L = dr * c['LD'] * (1 if M > 2.5 else 0); cb, sb = L * math.cos(bank), L * math.sin(bank); g = GM / (r * r)
        return [-g * u[i] - dr * d[i] + cb * up[i] + sb * si[i] for i in range(3)], dr, L
    def np_interp(M):
        if M >= 5: return 1.
        X, Y = MACH; i = 0
        while M > X[i + 1]: i += 1
        return Y[i] + (Y[i + 1] - Y[i]) * (M - X[i]) / (X[i + 1] - X[i])
    n = 0
    while t < tmax:
        p, v, r, u, w, vr, rho, pr, a = look(y, t); h = r - RE; hd = dot(v, u); vi = norm(v); qc, qr = heat(rho, vr, c['Rc'], c['Rr']); A, dr, L = acc(y, t, bank)
        S = dict(t=t, h=h, v=vr, vi=vi, hd=hd, gam=math.asin(hd / vi) / D, gamr=math.asin(dot(w, u) / vr) / D, rho=rho, q=.5 * rho * vr * vr, mach=vr / a, g=math.hypot(dr, L) / g0, drag=dr, L=L, qc=qc, qr=qr, Q=Q, bank=bank / D if vr / a > 2.5 else 0., p=tuple(p), vel=tuple(v), w=w)
        la = geo(p, t); S['lat'], S['lon'] = la[0], la[1]; S['ph'] = mem.get('ph', 'dive'); out.append(S)
        if c['stop'](S) or h <= 0: break
        # bank: size from the plan, side from how far the flight has drifted out of its first plane
        cb = min(1, max(-1, c['plan'](S, mem, c))); want = math.acos(cb); off = dot(unit(v), n0) / D; band = steep if vi > 3000 else 2.5 * steep
        if off * side < -band: side = -side
        # side +1 pushes along cross(d, up), which is minus the plane normal: off falls
        tgt = want * side; step = c.get('roll', 15) * D * dt; bank += max(-step, min(step, tgt - bank))
        k1 = A; y1 = [y[i] + dt / 2 * y[i + 3] for i in range(3)] + [y[i + 3] + dt / 2 * k1[i] for i in range(3)]; k2 = acc(y1, t, bank)[0]
        y = [y[i] + dt * (y[i + 3] + dt / 2 * k1[i]) for i in range(3)] + [y[i + 3] + dt * k2[i] for i in range(3)]; Q += (qc + qr) * dt; t += dt
    return out
def skip(S, m, c):
    """lift up into the air; level flight just above the deepest point while the speed comes off; at c.vout let her rise; second fall on part of the lift."""
    r = RE + S['h']; f = GM / r / r - S['vi'] ** 2 / r; L = max(S['L'], 1e-6); ph = m.setdefault('ph', 'dive')
    if ph == 'dive' and S['hd'] > c.get('turn', -20) and S['g'] > .5: ph = 'level'
    if ph == 'level' and S['vi'] < c['vout']: ph = 'rise'
    if ph == 'rise' and S['hd'] < 0: ph = 'fall'
    m['ph'] = S['ph'] = ph
    if ph == 'dive': return c.get('c1', 1)
    if ph == 'level': return (f + .12 * (c.get('climb', 0) - S['hd'])) / L
    if ph == 'rise': return c.get('c2', 1)
    if S['g'] > c.get('g2', 9) and S['hd'] < -30: return 1
    return c.get('c3', .7)
peak = lambda F, k: max(F, key=lambda s: s[k])
at = lambda F, k, val: next((s for s in F if s[k] <= val and s['t'] > 40), F[-1])
def solve(f, a, b, n=22):  # root between a and b
    fa = f(a)
    for _ in range(n):
        m = (a + b) / 2; fm = f(m)
        if (fm > 0) == (fa > 0): a, fa = m, fm
        else: b = m
    return (a + b) / 2
# ---------------------------------------------------------------- real flights
def check():
    row = lambda n, a, b, u='': print(f'  {n:<44}{a:>10} {b:>10} {u}')
    print('STARDUST, 15 January 2006. No steering. In: 12.9 km/s, -8.2 deg at 6,503 km from the middle (132 km over our round Earth), 45.8 kg, 0.827 m, Cd 1.5, nose 0.23 m'); print(f"  {'':<44}{'real':>10} {'here':>10}")
    c = dict(m=45.8, CdA=1.5 * math.pi * .4135 ** 2, LD=0, Rc=.23, Rr=.23, plan=lambda *a: 1, stop=lambda s: s['t'] >= 137.9)
    F = fly(c, start(RE and 6503140 - RE, 12900, -8.2, 41.5, -124, 102.9), dt=.05); G = peak(F, 'g'); H = max(F, key=lambda s: s['qc'] + s['qr']); e = F[-1]
    row('highest load', 32.9, f"{G['g']:.1f}", 'g'); row('hottest, after entry', '51', f"{H['t']:.0f}", 's'); row('height there', 61.8, f"{H['h'] / 1e3:.1f}", 'km'); row('convective there', '839-942', f"{H['qc'] / 1e4:.0f}", 'W/cm2'); row('radiative there', '~120', f"{H['qr'] / 1e4:.0f}", 'W/cm2'); row('brightest, from 100 km away', '-7', f"{min(bright(s, c['CdA'], .537, 1e5) for s in F):.1f}", 'mag (forecast)'); row('height at 137.9 s', 31.03, f"{e['h'] / 1e3:.2f}", 'km'); row('Mach at 137.9 s', 1.21, f"{e['mach']:.2f}")
    print('APOLLO 11, 24 July 1969. In: 11,032 m/s, -6.48 deg at 121.9 km, 5.5 t, 12.0 m2, Cd 1.29, L/D 0.30; time of the exit set so that the range is the flown one')
    s0 = start(121920, 11032, -6.48, -3.19, 171.96, 50.18); goal = 1497 * 1852
    mk = lambda vo: dict(m=5500, CdA=1.29 * 12.02, LD=.30, Rc=4.69, Rr=3., plan=skip, vout=vo, c3=.75, c2=1, turn=-60, g2=5.0, climb=0, stop=lambda s: s['h'] < 7100)
    R = lambda F: arc((-3.19, 171.96), (F[-1]['lat'], F[-1]['lon'])); vo = solve(lambda x: R(fly(mk(x), s0, dt=.2)) - goal, 6500, 8300, 14); F = fly(mk(vo), s0)
    G = max((s for s in F if s['t'] < 130), key=lambda s: s['g']); G2 = max((s for s in F if s['ph'] == 'fall'), key=lambda s: s['g']); H = max(F, key=lambda s: s['qc'] + s['qr']); low = next(s for s in F if s['vi'] < 7800 and s['t'] > 30)
    print(f"  {'':<44}{'real':>10} {'here':>10}"); row('first load', '6.5', f"{G['g']:.1f}", 'g'); row('second load', '6.0', f"{G2['g']:.1f}", 'g'); row('below 7.8 km/s after entry', 133, f"{low['t']:.0f}", 's'); row('hottest (convective + radiative)', '325', f"{H['qc'] / 1e4:.0f}+{H['qr'] / 1e4:.0f}", 'W/cm2'); row('small parachutes, 7.1 km, after entry', 541, f"{F[-1]['t']:.0f}", 's'); row('speed there', 150, f"{F[-1]['v']:.0f}", 'm/s'); row('range', 2772, f"{R(F) / 1e3:.0f}", 'km, set'); row('place N, E', '13.3,-169.2', f"{F[-1]['lat']:.1f},{F[-1]['lon']:.1f}")
    e = next(s for s in F if s['t'] >= 231); b = next(s for s in F if s['t'] >= 17); print(f"  blackout began at {b['h'] / 1e3:.0f} km (air {b['rho']:.1e} kg/m3) and ended at {e['v'] / 1e3:.1f} km/s, {e['h'] / 1e3:.0f} km here"); Fa = F
    print('ARTEMIS I, 11 December 2022. In: 10,992 m/s, -5.66 deg at 121.9 km, 9.3 t, 5.02 m, Cd 1.3, L/D 0.26; exit set for the planned range of 5,883 km. Heading north over the Pacific')
    s0 = start(121920, 10992, -5.66, -24, -118, 2); goal = 3176.65 * 1852
    mk = lambda vo: dict(m=9300, CdA=1.3 * 19.8, LD=.26, Rc=6., Rr=3., plan=skip, vout=vo, c3=.6, g2=3.6, stop=lambda s: s['h'] < 7600)
    R = lambda F: arc((-24, -118), (F[-1]['lat'], F[-1]['lon'])); vo = solve(lambda x: R(fly(mk(x), s0, dt=.2)) - goal, 6800, 8300, 14); F = fly(mk(vo), s0)
    top = max((s for s in F if s['ph'] in ('rise', 'fall')), key=lambda s: s['h']); G = max((s for s in F if s['t'] < top['t']), key=lambda s: s['g']); G2 = max((s for s in F if s['t'] > top['t']), key=lambda s: s['g'])
    print(f"  {'':<44}{'real':>10} {'here':>10}"); row('first load', 'about 4', f"{G['g']:.1f}", 'g'); row('second load', 'about 4', f"{G2['g']:.1f}", 'g'); row('top of the skip', 87.6, f"{top['h'] / 1e3:.1f}", 'km'); row('small parachutes, about 7.6 km', '~960', f"{F[-1]['t']:.0f}", 's'); row('range', 5883, f"{R(F) / 1e3:.0f}", 'km, set')
# ---------------------------------------------------------------- our ship
PORT = (28.5, -80.6); M0 = 45000.; SH = 6500.; CH = 1200.; CDA = 1.55 * math.pi * 11 ** 2
SHIP = dict(m=M0, CdA=CDA, LD=.30, Rc=9., Rr=11., plan=skip, vout=7780, c1=0, c2=1, c3=.55, g2=2.6, climb=0, turn=-200, roll=10, stop=lambda s: s['h'] < 8000)
V0, G0, Z0, AZ = 12000., -5.30, 120000., 70.
SEA = (900., 60.)  # she comes down over the water, this far (m) and in this direction from the pad, until the engines have caught
def off(p, dist, az): return p[0] + dist * math.cos(az * D) / RE / D, p[1] + dist * math.sin(az * D) / RE / D / math.cos(p[0] * D)
def homing(V=V0, G=G0, dt=.1, **k):
    """move the place of entry until the fall ends over the drop point"""
    c = {**SHIP, **k}; goal = off(PORT, *SEA); a = [8., -140.]
    for i in range(9):
        F = fly(c, start(Z0, V, G, a[0], a[1], AZ), dt=.25 if i < 4 else dt); e = F[-1]; d = arc(goal, (e['lat'], e['lon']))
        if d < 3 and i > 4: break
        a[0] += goal[0] - e['lat']; a[1] += (goal[1] - e['lon'] + 180) % 360 - 180
    return F
def end(F, dt=.05):
    """from 8 km: three small parachutes, shield folded and dropped, lines cut, engines, pad. Straight down, then a smooth curve over to the pad."""
    s = F[-1]; t = s['t']; h = s['h']; vd = -s['hd']; m = M0; out = []; ev = []; phase = 'chute'; t0 = t; x = SEA[0]; A3 = 3 * math.pi * 7.5 ** 2
    while h > 3:
        rho, p, a = fair(h); fill = min(1, max(0, (t - t0 - 1) / 2.)) ** 2 if phase != 'fall' else 0; dA = .6 * A3 * fill; body = CDA * .71 if phase == 'chute' else 41.
        if phase == 'chute' and h < 6000: phase = 'light'; ev.append(('shield let go', t)); m -= SH; body = 41.
        if phase == 'light' and h < 1700: phase = 'fall'; ev.append(('lines cut', t)); m -= CH; tc = t
        if phase == 'fall' and t - tc > 1.2: break
        dr = .5 * rho * vd * vd * (body + dA) / m; vd += (GM / (RE + h) ** 2 - dr) * dt; h -= vd * dt; t += dt
        out.append(dict(t=t, h=h, v=vd, x=x, felt=dr / g0, thrust=0, tilt=0., m=m, mach=vd / a, vx=0))
    ev.append(('engines', t)); T1, T2 = 41., 16.; h1, v1 = 40., -3.6; m0 = m; tb = t
    def poly(p0, v0, a0, p1, v1, a1, T): return np.linalg.solve(np.array([[1, 0, 0, 0, 0, 0], [0, 1, 0, 0, 0, 0], [0, 0, 2, 0, 0, 0], [T ** i for i in range(6)], [i * T ** (i - 1) if i else 0 for i in range(6)], [i * (i - 1) * T ** (i - 2) if i > 1 else 0 for i in range(6)]], float), np.array([p0, v0, a0, p1, v1, a1], float))
    for i in range(int(round(1 / dt))):  # the engines catch: from nothing to carrying her weight in one second, straight up (corrected: they used to come up over ten seconds, starting at 6 %)
        f = 9.80 * (i + 1) * dt; d = .5 * fair(h)[0] * vd * vd * 41 / m; f = max(0, f - d); m -= f * m / (330 * g0) * dt; vd += (9.80 - f - d) * dt; h -= vd * dt; t += dt
        out.append(dict(t=t, h=h, v=vd, x=x, felt=(f + d) / g0, thrust=f * m / 1e3, tilt=0., m=m, mach=vd / 340, vx=0))
    for ph, T, hz, xx in (('b', T1, poly(h, -vd, 0, h1, v1, .1, T1), poly(x, 0, 0, 0, 0, 0, T1)), ('l', T2, poly(h1, v1, .1, 0, -1.0, 0, T2), np.zeros(6))):
        for i in range(int(round(T / dt))):
            u = (i + 1) * dt; P = [u ** k for k in range(6)]; V = [k * u ** (k - 1) if k else 0 for k in range(6)]; W = [k * (k - 1) * u ** (k - 2) if k > 1 else 0 for k in range(6)]
            h, v, a, x, vx, ax = float(hz @ P), float(hz @ V), float(hz @ W), float(xx @ P), float(xx @ V), float(xx @ W); sp = math.hypot(v, vx); rho = fair(h)[0]; d = .5 * rho * sp * 41 / m
            fy, fx = a + 9.80 + d * v, ax + d * vx; f = math.hypot(fx, fy); m -= f * m / (330 * g0) * dt; t += dt
            out.append(dict(t=t, h=h, v=sp, x=x, felt=math.hypot(a + 9.80, ax) / g0, thrust=f * m / 1e3, tilt=math.degrees(math.atan2(abs(fx), fy)) * (1 if fx < 0 else -1), m=m, mach=sp / 340, vx=vx))
    ev.append(('touchdown', t)); a = next(o for o in out if o['m'] < M0 - 1); hs, vs, ts = a['h'], a['v'], a['t']; i = out.index(a); sep = {}  # the folded shield on its own: 6.5 t, 24 m2 of drag
    while hs > 0:
        vs += (9.8 - .5 * fair(hs)[0] * vs * vs * 24 / SH) * dt; hs -= vs * dt; ts += dt; i += 1; k = round(ts - a['t'], 2)
        if k in (1., 3., 5., 10., 20.) and i < len(out): sep[k] = round(out[i]['h'] - hs)
    ev.append((f'shield falls away {sep} m; hits the water at {vs:.0f} m/s', ts)); return out, ev, m0 - m
SUNT, SDEC = -5.0, 0.  # the sun's height at touchdown (degrees, before sunrise) and its declination: the days round 23 September
def sky(F, L):
    """for every row: where she stands in the sky of the port, how bright, where the sun is. over: the sun above the horizon she sees; the air bends its first red edge up from about 0.6 degrees below"""
    T = L[-1]['t']; e, n, u = enu(PORT[0] * D, PORT[1] * D); P = tuple(RE * k for k in u)
    ha = -math.acos((math.sin(SUNT * D) - math.sin(PORT[0] * D) * math.sin(SDEC * D)) / (math.cos(PORT[0] * D) * math.cos(SDEC * D))); slon = PORT[1] * D - ha  # direction of the sun in the turning frame at touchdown
    sun0 = slon + OM * T; S = (math.cos(SDEC * D) * math.cos(sun0), math.cos(SDEC * D) * math.sin(sun0), math.sin(SDEC * D))  # fixed frame
    def turn(p, t): c, s = math.cos(OM * t), math.sin(OM * t); return (c * p[0] + s * p[1], c * p[1] - s * p[0], p[2])
    rows = []
    for s in F:
        q = turn(s['p'], s['t']); w = turn(S, s['t']); d = tuple(q[i] - P[i] for i in range(3)); r = norm(d); s['slant'] = r; s['el'] = math.asin(dot(d, u) / r) / D; s['az'] = math.atan2(dot(d, e), dot(d, n)) / D % 360
        s['sunport'] = math.asin(dot(w, u)) / D; s['sunaz'] = math.atan2(dot(w, e), dot(w, n)) / D % 360; s['sunship'] = math.asin(dot(w, unit(q))) / D; dip = math.acos(RE / (RE + max(s['h'], 0))) / D; s['over'] = s['sunship'] + dip; s['lit'] = s['over'] > -.6; s['togo'] = arc((s['lat'], s['lon']), PORT)
        s['edge'] = wall(s['qc'] * math.sqrt(3) + s['qr']) - 273; s['mid'] = wall(s['qc'] + s['qr']) - 273
        am = 1 / (math.sin(max(s['el'], 0) * D) + .15 * (max(s['el'], 0) + 3.9) ** -1.25); s['mag'] = None if s['v'] < 2500 else bright(s, CDA, math.pi * 121, r) + .2 * am
    return S
def boom(F):
    """first noise at the port: the earliest of all arrivals from the part flown faster than sound, straight rays through the layered air"""
    inv = np.cumsum([1 / fair(50. + 100 * i)[2] for i in range(1500)]) * 100; best = None
    for s in F:
        if s['mach'] > 1.02 and s['h'] < 90000: a = s['t'] + s['slant'] * inv[max(0, int(s['h'] / 100) - 1)] / max(s['h'], 100); best = min(best or (1e9,), (a, s['t'], s), key=lambda k: k[0])
    return best
def arrival(F, S):
    """where she comes from: the speed far from Earth, against Earth's own way round the sun"""
    p, v = F[0]['p'], F[0]['vel']; r = norm(p); V2 = dot(v, v); h = cross(p, v); ev = tuple(cross(v, h)[i] / GM - p[i] / r for i in range(3)); e = norm(ev); vinf = math.sqrt(V2 - 2 * GM / r); P = unit(ev); Q = unit(cross(h, P)); d = tuple(P[i] * (1 / e) + Q[i] * math.sqrt(1 - 1 / e ** 2) for i in range(3))  # direction of flight on the way in: (1/e, +) in the axes of the orbit
    k = (0, 0, 1); kxs = cross(k, S); eps = 23.44 * D; pole = tuple(math.cos(eps) * k[i] + math.sin(eps) * kxs[i] for i in range(3)); along = unit(cross(pole, tuple(-c for c in S)))
    return vinf, [vinf * dot(d, along), vinf * -dot(d, S), vinf * dot(d, pole)], math.acos(h[2] / norm(h)) / D
def flight():
    F = homing(); L, ev, fuel = end(F); S = sky(F, L); return F, L, ev, fuel, S
LEGS = dict(A=(24, 94), B=(402, 423), C=(555, 595), D=(650, 690), E=(888, 904), F=(1005, 1017), G=(1086, None))  # what the game plays, in seconds of the flight
def game(F, L, ev):
    """the played legs as a module: high up a row a second, the last minute two"""
    T = L[-1]['t']; rows = []; r = lambda x, n: ('%.*f' % (n, x)).rstrip('0').rstrip('.') if n else '%d' % round(x)
    def head(s, q):  # which way she flies over the ground
        y, x = math.sin((q['lon'] - s['lon']) * D) * math.cos(q['lat'] * D), math.cos(s['lat'] * D) * math.sin(q['lat'] * D) - math.sin(s['lat'] * D) * math.cos(q['lat'] * D) * math.cos((q['lon'] - s['lon']) * D); return math.atan2(y, x) / D % 360
    for k, (a, b) in LEGS.items():
        if a > F[-1]['t']: continue
        for t in range(0 if k == 'A' else a - 2, b + 3):
            i = min(range(len(F)), key=lambda i: abs(F[i]['t'] - t)); s = F[i]; q = F[min(i + 10, len(F) - 1)]
            rows.append([r(t, 0), r(s['h'], 0), r(s['v'], 0), r(s['gamr'], 2), r(s['g'], 2), r(s['bank'], 0), r(max(s['edge'], 0), 0), r(s['togo'], 0), r(s['lat'], 4), r(s['lon'], 4), r(head(s, q) if s['v'] > 300 else 60, 1), r(s['sunship'], 2), r(s['el'], 2), r(s['az'], 1), r(s['slant'], 0), r(9 if s['mag'] is None else s['mag'], 1), r((s['qc'] + s['qr']) / 179e4, 3)])
    end = []
    for a, b, st in ((1003, 1019, 1), (1084, T, .5)):
        t = a
        while t <= T + .01 and t <= b + .01: s = min(L, key=lambda s: abs(s['t'] - t)); end.append([r(t, 1), r(s['h'], 1), r(s['v'], 1), r(s['felt'], 2), r(s['x'], 1), r(s['thrust'], 0), r(s['tilt'], 1)]); t += st
    if float(end[-1][0]) < T - .02: s = L[-1]; end.append([r(T, 2), '0', r(s['v'], 1), r(s['felt'], 2), '0', r(s['thrust'], 0), '0'])
    lines = lambda R: ',\n'.join('  ' + ', '.join('[' + ','.join(x) + ']' for x in R[i:i + 8]) for i in range(0, len(R), 8)); at = {n: t for n, t in ev if 'falls' not in n}
    return f"""// Written by tools/entry_flight.py --game. Do not change it by hand: change the flight there and write it again.
// The way home from the edge of the air to the pad, for the stretches the game plays (LEGS, seconds of the flight). docs/REENTRY_MEASURED.md says where the numbers come from.
// HIGH: [time, height m, speed m/s, path deg, load g, roll deg (+ lift to the right, south), edge of the shield deg C, way to go m, latitude, longitude, heading deg, sun over her level deg, and from the port: height deg, bearing deg, distance m, brightness mag, heat 0..1 (contact and light of the gas, 1 = 179 W/cm2)]
export const HIGH = [
{lines(rows)}
];
// LOW, from the small parachutes on: [time, height over the pad m, speed m/s, load g, way to go m, thrust kN, lean deg (+ towards the pad)]
export const LOW = [
{lines(end)}
];
export const LEGS = {json.dumps({k: [a, round(b or T, 2)] for k, (a, b) in LEGS.items()})}, DOWN = {round(T, 2)};
export const EVENTS = {json.dumps({n: round(t, 1) for n, t in at.items()})}; // as the program names them
export const SUNPORT = [[0, {F[0]['sunport']:.2f}], [{F[-1]['t']:.0f}, {F[-1]['sunport']:.2f}], [{T:.0f}, {SUNT}]], SUNAZ = {F[-1]['sunaz']:.1f}, SEA = [{SEA[0]:.0f}, {SEA[1]:.0f}], SITE = [{PORT[0]}, {PORT[1]}];
"""
clock = lambda s: f'{int(s // 60)}:{int(s % 60):02d}'
def main():
    F, L, ev, fuel, S = flight(); T = L[-1]['t']; rd = max((s for s in F if s['ph'] in ('rise', 'fall')), key=lambda s: s['h']); f1 = lambda s: s['t'] < rd['t']
    if '--game' in sys.argv:
        import os; p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../src/scenes/reentry/table.js'); os.makedirs(os.path.dirname(p), exist_ok=True); open(p, 'w').write(game(F, L, ev)); return print('written', os.path.normpath(p))
    if '--json' in sys.argv:
        st = float(sys.argv[-1]); R = []; k = 0
        for s in F:
            if s['t'] >= k * st - 1e-6: k += 1; R.append(dict(t=round(s['t'], 1), h=round(s['h']), v=round(s['v']), path=round(s['gamr'], 2), felt=round(s['g'], 2), bank=round(s['bank']), mach=round(s['mach'], 2), conv=round(s['qc'] / 1e4, 1), rad=round(s['qr'] / 1e4, 1), edge=round(s['edge']), mid=round(s['mid']), toGo=round(s['togo']), lat=round(s['lat'], 3), lon=round(s['lon'], 3), az=round(s['az'], 1), el=round(s['el'], 1), slant=round(s['slant']), mag=None if s['mag'] is None else round(s['mag'], 1), sunPort=round(s['sunport'], 2), sunShip=round(s['sunship'], 2), sunOver=round(s['over'], 2), lit=s['lit'], phase=s['ph']))
        for s in L:
            if s['t'] >= k * st - 1e-6: k += 1; R.append(dict(t=round(s['t'], 1), h=round(s['h'], 1), v=round(s['v'], 1), felt=round(s['felt'], 2), toGo=round(s['x']), thrust=round(s['thrust']), tilt=round(s['tilt']), mass=round(s['m']), phase='end'))
        return print(json.dumps(R))
    G = max(filter(f1, F), key=lambda s: s['g']); G2 = max((s for s in F if not f1(s)), key=lambda s: s['g']); H = max(F, key=lambda s: s['qc'] + s['qr']); H2 = max((s for s in F if not f1(s)), key=lambda s: s['qc'] + s['qr'])
    marks = {0: 'edge of the air', G['t']: 'HEAVIEST 1', H['t']: 'HOTTEST 1', rd['t']: 'TOP', G2['t']: 'HEAVIEST 2', H2['t']: 'HOTTEST 2'}
    def cross_(k, val, up, a=0, b=1e9): return next((s['t'] for p, s in zip(F, F[1:]) if a < s['t'] < b and ((p[k] < val <= s[k]) if up else (p[k] > val >= s[k]))), None)
    B = boom(F); t700 = rd['t']
    for n, t in (('0.05 g', cross_('g', .05, 1)), ('glow begins (edge 700 C)', cross_('edge', 700, 1)), ('level', next(s['t'] for s in F if s['ph'] == 'level')), ('1 g', cross_('g', 1, 1)), ('lets go', next(s['t'] for s in F if s['ph'] == 'rise')), ('glow ends 1', cross_('edge', 700, 0, G['t'], 1e9)), ('below 0.05 g', cross_('g', .05, 0, G['t'])), ('0.05 g again', cross_('g', .05, 1, rd['t'])), ('glow 2 begins', cross_('edge', 700, 1, rd['t'])), ('rises over the port', cross_('el', 0, 1)), ('10 deg', cross_('el', 10, 1)), ('30 deg', cross_('el', 30, 1)), ('glow ends', cross_('edge', 700, 0, G2['t'])), ('Mach 5', cross_('mach', 5, 0)), ('Mach 2.5', cross_('mach', 2.5, 0)), ('Mach 1', cross_('mach', 1, 0)), ('sunlight', next((s['t'] for s in F if s['lit']), None)), ('shadow again', next((q['t'] for p, q in zip(F, F[1:]) if p['lit'] and not q['lit']), None)), ('first contact lost', cross_('rho', 3e-7, 1)), ('source of the boom', B[1]), ('BOOM HEARD', B[0]), ('parachutes', F[-1]['t'])):
        if t is not None and t <= F[-1]['t']: marks[t] = (marks[t] + ', ' if t in marks else '') + n
    for t in range(0, int(F[-1]['t']), 30): marks.setdefault(t, '')
    print(f"{'time':>6} {'to TD':>6} {'km':>6} {'m/s':>6} {'path':>5} {'g':>5} {'bank':>5} {'Mach':>5} {'conv':>5} {'rad':>5} {'edgeC':>5} {'togo':>6} {'lat':>6} {'lon':>7} {'az':>4} {'el':>5} {'slant':>5} {'mag':>5} {'sunP':>5} {'sunS':>6} {'over':>6} lit")
    for t in sorted(marks):
        s = F[min(len(F) - 1, int(round(t / .1)))]; print(f"{clock(s['t']):>6} {clock(T - s['t']):>6} {s['h'] / 1e3:6.1f} {s['v']:6.0f} {s['gamr']:5.1f} {s['g']:5.2f} {s['bank']:5.0f} {s['mach']:5.1f} {s['qc'] / 1e4:5.1f} {s['qr'] / 1e4:5.1f} {s['edge']:5.0f} {s['togo'] / 1e3:6.0f} {s['lat']:6.1f} {s['lon']:7.1f} {s['az']:4.0f} {s['el']:5.1f} {s['slant'] / 1e3:5.0f} {'-' if s['mag'] is None else format(s['mag'], '.1f'):>5} {s['sunport']:5.1f} {s['sunship']:6.1f} {s['over']:6.1f} {'sun' if s['lit'] else ' - '} {marks[t]}")
    print('\nend of the flight'); last = -1e9
    for i, s in enumerate(L):
        e = [n for n, t in ev if abs(t - s['t']) < .026 and 'falls' not in n]
        if e or s['t'] - last >= (10 if s['thrust'] == 0 else 2) or i == len(L) - 1: last = s['t']; print(f"{clock(s['t']):>6} {s['t'] - T:7.1f}s {s['h']:7.1f} m {s['v']:6.1f} m/s  {s['x']:6.0f} m to go  felt {s['felt']:.2f}  thrust {s['thrust']:5.0f} kN  lean {s['tilt']:4.0f}  {s['m'] / 1e3:.1f} t  {', '.join(e)}")
    print(*(f'{clock(t)} {n}' for n, t in ev if 'falls' in n), f"most load under the small parachutes {max(s['felt'] for s in L if not s['thrust']):.2f} g")
    print(f"\nover 4 g {sum(s['g'] > 4 for s in F) / 10:.0f} s, over 4.5 g {sum(s['g'] > 4.5 for s in F) / 10:.0f} s. fuel {fuel / 1e3:.1f} t. over 3 g: {sum(s['g'] > 3 for s in F) / 10:.0f} s, over 2 g: {sum(s['g'] > 2 for s in F) / 10:.0f} s, over 1 g {sum(s['g'] > 1 for s in F) / 10:.0f} s. heat load {F[-1]['Q'] / 1e7:.1f} kJ/cm2. range {arc((F[0]['lat'], F[0]['lon']), PORT) / 1e3:.0f} km. bearing in at 500 km: {bearing(PORT, next((s['lat'], s['lon']) for s in F if s['togo'] < 5e5)):.0f}")
    b = B[2]; Mm = b['mach']; l, K = 22.6, .3; pg, pv = 101325., fair(b['h'])[1]; dz = max(b['slant'], 1); dp = 2 * math.sqrt(pg * pv) * (Mm ** 2 - 1) ** .125 * dz ** -.75 * l ** .75 * K; dur = 3.42 / 300 * Mm / (Mm ** 2 - 1) ** .375 * dz ** .25 * l ** .75 * K
    print(f"boom: left her at {clock(B[1])} ({b['h'] / 1e3:.1f} km, Mach {Mm:.1f}, {b['slant'] / 1e3:.0f} km away), heard {clock(B[0])}, {T - B[0]:.0f} s before touchdown; about {dp:.0f} Pa, {dur:.2f} s between the bangs")
    vi, co, inc = arrival(F, S); print(f"far from Earth {vi / 1e3:.2f} km/s: along Earth's way {co[0] / 1e3:+.1f}, away from the sun {co[1] / 1e3:+.1f}, north of the ecliptic {co[2] / 1e3:+.1f}; inclination {inc:.1f}")
    s = F[-1]; print(f"sun at the port: entry {F[0]['sunport']:.1f}, touchdown {SUNT}, bearing {s['sunaz']:.0f}; sunrise {(-.83 - SUNT) / (15 * math.cos(PORT[0] * D)) * 60:.0f} min after touchdown")
def sweep():
    print(' km/s   angle   load1  load2  hottest c+r   top km   range km'); 
    for V in (11000, 11500, 12000, 12500, 13000):
        for G in (-5.0, -5.15, -5.3, -5.45, -5.5, -5.6, -5.7, -5.9):
            F = fly(SHIP, start(Z0, V, G, 0, -140, AZ), dt=.25); top = max((s for s in F if s.get('ph') in ('rise', 'fall')), key=lambda s: s['h'], default=None)
            if F[-1]['h'] > 1e4 or not top: print(f'{V / 1e3:5.1f} {G:7.2f}   flies past the Earth'); continue
            H = max(F, key=lambda s: s['qc'] + s['qr']); print(f"{V / 1e3:5.1f} {G:7.2f} {max(s['g'] for s in F if s['t'] < top['t']):7.1f} {max(s['g'] for s in F if s['t'] >= top['t']):6.1f} {H['qc'] / 1e4:8.0f}+{H['qr'] / 1e4:.0f} {top['h'] / 1e3:9.0f} {arc((0, -140), (F[-1]['lat'], F[-1]['lon'])) / 1e3:9.0f}")
if __name__ == '__main__': check() if '--check' in sys.argv else sweep() if '--sweep' in sys.argv else main()
