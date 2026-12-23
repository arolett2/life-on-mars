"""Bakes the Rocketbox motion-capture clips into two small binaries (one per skeleton): parent-space quaternions + pelvis position.
Run: /root/w/bl/bin/python tools/people/anim.py   ->  assets/people/anim_{m,f}.{json,bin}"""
import bpy, glob, os, json, numpy as np
from mathutils import Matrix, Quaternion
SRC, OUT = '/root/w/src/people/anim/', '/root/w/game/assets/people/'
FPS, MAXT = 20, 16.0
CLIPS = """idle_breathe_01 idle_breathe_02 idle_neutral_01 idle_neutral_02 idle_neutral_03 idle_neutral_05 idle_look_around_01 idle_waiting_01 idle_touch_face_01 idle_shake_leg_01 idle_nervous_01
gestic_talk_neutral_01 gestic_talk_neutral_02 gestic_talk_neutral_03 gestic_talk_relaxed_01 gestic_talk_relaxed_02 gestic_talk_excited_01 gestic_talk_self_assured_01 gestic_listen_neutral_01 gestic_listen_neutral_02 gestic_listen_relaxed_01 gestic_listen_accept_01 gestic_thoughtful_01 gestic_shrug_01
sit_chair_breathe_01 sit_chair_idle_neutral_01 sit_chair_idle_relaxed_01 sit_chair_idle_look_around sit_chair_gestic_thoughtful sit_table_breathe_01 sit_table_idle_neutral_01 sit_table_idle_relaxed_01
drink_idle drink_drinking work_mid work_table wave_01 documents_idle documentfile_idle crouch_idle crouch_gestic walk_neutral walk_neutral_01 walk_neutral_02 walk_slow_01 walk_stroll_01""".split()
AXIS = Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1)))   # Blender Z-up -> glTF Y-up
SKIP = ('Eye', 'Jaw', 'Lip', 'Tongue', 'Mouth', 'Masseter', 'Caninus', 'Cheek', 'brow', 'Nose', 'Nub', 'Footsteps')

def smooth_loop(a, n):   # blend the tail into the head so every loop is seamless
    if len(a) < n * 3: return a
    for i in range(n):
        w = (i + 1) / (n + 1); w = w * w * (3 - 2 * w); j = len(a) - n + i
        b = a[0].copy()
        if a.shape[-1] == 4: b *= np.where((b * a[j]).sum(-1, keepdims=True) < 0, -1, 1)
        a[j] = a[j] * (1 - w) + b * w
    if a.shape[-1] == 4: a /= np.linalg.norm(a, axis=-1, keepdims=True)
    return a

for g in 'mf':
    blob, meta, names = b'', {}, None
    for clip in CLIPS:
        f = [p for p in glob.glob(f'{SRC}*/{g}_{clip}.max.fbx') + glob.glob(f'{SRC}*/{g}_{clip.replace("self_assured", "self-assured")}.max.fbx')]
        if not f: print('missing', g, clip); continue
        bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.fbx(filepath=f[0])
        sc = bpy.context.scene; arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
        a, b = arm.animation_data.action.frame_range; src = sc.render.fps
        dur = min((b - a) / src, MAXT); n = max(2, int(round(dur * FPS)))
        bones = [p for p in arm.pose.bones if not any(s in p.name for s in SKIP)]
        order = [p.name for p in bones]
        if names is None: names = order
        idx = [order.index(x) for x in names]
        Q = np.zeros((n, len(names), 4)); P = np.zeros((n, 3))
        for i in range(n):
            t = a + i * dur / n * src; sc.frame_set(int(t), subframe=t - int(t))
            for k, j in enumerate(idx):
                p = bones[j]
                m = (p.parent.matrix.inverted() @ p.matrix) if p.parent else AXIS @ arm.matrix_world @ p.matrix
                if not p.parent: P[i] = m.translation[:]
                q = m.to_quaternion().normalized(); Q[i, k] = (q.x, q.y, q.z, q.w)
        for i in range(1, n): Q[i] *= np.where((Q[i] * Q[i - 1]).sum(-1, keepdims=True) < 0, -1, 1)
        speed = 0
        if clip.startswith('walk'):
            tr = (P[-1] - P[0]) / (n - 1) * n; speed = float(np.hypot(tr[0], tr[2]) / dur)
            for i in range(n): P[i] -= tr * i / n
            if np.hypot(tr[0], tr[2]) > .1: print(' walk dir', (tr / np.linalg.norm(tr)).round(2))
        P[:, [0, 2]] -= P[:, [0, 2]].mean(0) if clip.startswith('walk') else 0
        nb = max(2, int(.35 * FPS)) if not clip.startswith('walk') else 2
        Q = smooth_loop(Q, nb); P = smooth_loop(P, nb)
        for i in range(1, n): Q[i] *= np.where((Q[i] * Q[i - 1]).sum(-1, keepdims=True) < 0, -1, 1)
        const = [bool(np.abs(Q[:, k] - Q[0, k]).max() < 1.5e-3) for k in range(len(names))]
        dyn = [k for k in range(len(names)) if not const[k]]; st = [k for k in range(len(names)) if const[k]]
        rec = dict(n=n, dur=round(dur, 4), off=len(blob), dyn=dyn, st=st, speed=round(speed, 3))
        blob += (Q[0, st] * 32767).round().astype('<i2').tobytes() + (Q[:, dyn] * 32767).round().astype('<i2').tobytes() + (P * 8000).round().astype('<i2').tobytes()
        meta[clip] = rec; print(g, clip, n, 'dyn', len(dyn), 'pelvis y %.3f' % P[:, 1].mean(), 'speed %.2f' % speed, 'src', round((b - a) / src, 1))
    json.dump(dict(fps=FPS, bones=[x.replace('Bip01 ', '') for x in names], clips=meta), open(f'{OUT}anim_{g}.json', 'w'), separators=(',', ':'))
    open(f'{OUT}anim_{g}.bin', 'wb').write(blob); print(g, len(blob) / 1e6, 'MB')
