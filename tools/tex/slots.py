"""Writes assets/tex/slots.json. color = average LINEAR albedo of the textures. tile = metres per repeat.
tint = default sRGB tint, used when the material name carries none (paints, cloth: their textures are near neutral,
so a tint is very nearly the final colour). Final albedo = texture * tint.  cell = pattern unit (m) the shader may shuffle.
stoch = the shader blends shifted copies of the tile.
Textured slots get their measured colour from build.py afterwards (assets/tex/_measured.json)."""
import json, os
T = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'tex')
# slot: color, rough, metal, tile, extras
S = {
 'concrete_panel': ([.30,.285,.26], .78, 0, 4.0, dict(big=1, streak=.55, detail='grit', cell=[2,1])),
 'concrete_board': ([.27,.255,.235], .82, 0, 3.0, dict(big=1, streak=.7, detail='grit', cell=[0.75,1.5])),
 'concrete_worn':  ([.24,.225,.20], .85, 0, 3.0, dict(big=1, streak=.8, detail='grit', stoch=1)),
 'concrete_floor': ([.23,.22,.205], .55, 0, 4.0, dict(big=1, detail='grit', cell=[2,2])),
 'concrete_apron': ([.30,.285,.26], .85, 0, 4.0, dict(big=1, detail='grit')),
 'terrazzo':       ([.38,.35,.31], .22, 0, 1.5, dict(big=1, stoch=1)),
 'marble_red':     ([.19,.055,.042], .16, 0, 3.2, dict(big=1, stoch=1)),
 'marble_white':   ([.62,.60,.57], .16, 0, 3.2, dict(big=1, stoch=1)),
 'plaster':        ([.52,.49,.43], .88, 0, 2.5, dict(big=1, streak=.25, detail='grit', stoch=1)),
 'tile_small':     ([.50,.50,.46], .22, 0, 0.8, dict(cell=[0.08,0.08])),
 'mosaic':         ([.24,.16,.11], .28, 0, 1.2, {}),
 'metal_painted':  ([.42,.42,.40], .42, 0, 2.0, dict(macro=.22, tint='c9cabf')),
 'metal_brushed':  ([.55,.54,.52], .34, 1, 1.0, {}),
 'metal_dark':     ([.11,.11,.115], .45, 1, 1.0, {}),
 'metal_rust':     ([.16,.075,.038], .82, .25, 1.5, dict(detail='grit', stoch=1)),
 'metal_plate':    ([.40,.39,.375], .42, 1, 1.0, dict(note='diamond tread plate for floors, ramps, steps; for wall plating use metal_painted')),
 'aluminium':      ([.77,.775,.78], .36, 1, 1.0, {}),
 'gold_foil':      ([.90,.62,.23], .24, 1, 0.8, {}),
 'brass':          ([.78,.57,.28], .30, 1, 1.0, {}),
 'copper':         ([.80,.44,.31], .32, 1, 1.0, {}),
 'chrome':         ([.55,.555,.555], .08, 1, 1.0, {}),
 'wood_parquet':   ([.20,.105,.05], .38, 0, 1.6, {}),
 'wood_panel':     ([.16,.075,.034], .36, 0, 1.6, dict(cell=[.4,1.6])),
 'wood_oak':       ([.33,.205,.105], .50, 0, 1.4, {}),
 'linoleum':       ([.20,.155,.105], .42, 0, 2.0, dict(big=1, stoch=1, tint='9a7f5c')),
 'carpet':         ([.13,.035,.032], .97, 0, 0.8, dict(sheen=.22, tint='7e2420')),
 'fabric':         ([.21,.20,.185], .92, 0, 0.35, dict(sheen=.22, tint='8f8c80')),
 'leather':        ([.095,.045,.026], .50, 0, 0.6, dict(tint='5e3520')),
 'rubber':         ([.035,.034,.033], .82, 0, 0.6, {}),
 'plastic':        ([.55,.535,.49], .46, 0, 0.5, dict(tint='e2dfd4')),
 'plastic_black':  ([.028,.028,.029], .50, 0, 0.5, {}),
 'paper':          ([.66,.61,.50], .92, 0, 0.6, {}),
 'glass':          ([.92,.95,.94], .03, 0, 2.0, dict(kind='glass', opacity=.10)),
 'glass_frosted':  ([.80,.84,.83], .55, 0, 1.0, dict(kind='glass', opacity=.62)),
 'glass_dirty':    ([.62,.55,.46], .12, 0, 2.0, dict(kind='glass', opacity=.22)),
 'basalt':         ([.055,.048,.044], .86, 0, 5.0, dict(big=1, detail='rock', stoch=1)),
 'mars_sand':      ([.36,.175,.085], .95, 0, 4.0, dict(macro=1.5, big=1, detail='sand', stoch=1)),
 'mars_rock':      ([.21,.105,.062], .90, 0, 5.0, dict(big=1, detail='rock', stoch=1)),
 'mars_gravel':    ([.27,.13,.068], .93, 0, 3.0, dict(big=1, detail='sand', stoch=1)),
 'mars_dust':      ([.42,.215,.108], .97, 0, 4.0, dict(big=1, detail='sand', stoch=1)),
 'asphalt':        ([.065,.063,.060], .90, 0, 3.0, dict(big=1, detail='grit', stoch=1)),
 'grass':          ([.055,.095,.024], .88, 0, 2.5, dict(big=1, stoch=1)),
 'soil':           ([.095,.058,.034], .95, 0, 2.5, dict(big=1, detail='sand', stoch=1)),
 'brick':          ([.23,.095,.058], .86, 0, 2.0, dict(big=1, detail='grit')),
 'thermal_tile':   ([.045,.045,.047], .72, 0, 1.2, dict(cell=[0.15,0.15])),
 'thermal_blanket':([.66,.65,.62], .72, 0, 1.0, {}),
 'quilt':          ([.62,.60,.555], .88, 0, 0.8, dict(sheen=.2)),
 'skin_suit':      ([.58,.565,.53], .84, 0, 0.35, dict(sheen=.2)),
 'emissive':       ([.80,.80,.80], .60, 0, 1.0, dict(kind='emissive', e=8)),
 'screen':         ([.012,.013,.015], .14, 0, 1.0, dict(kind='screen', e=1.5)),
}
meas = {}
p = os.path.join(T, '_measured.json')
if os.path.exists(p): meas = json.load(open(p))
out = {}
for k, (c, r, m, t, x) in S.items():
    d = dict(color=c, rough=r, metal=m, tile=t, **x)
    if k in meas:
        q = meas[k]
        d.update({a: q[a] for a in ('color', 'rough', 'metal') if a in q})
    maps = {s: f'{k}_{s}.webp' for s in ('c', 'n', 'orm', 'h') if os.path.exists(os.path.join(T, f'{k}_{s}.webp'))}
    if maps: d['maps'] = maps
    out[k] = d
with open(os.path.join(T, 'slots.json'), 'w') as f:
    f.write('{\n' + ',\n'.join(f'  {json.dumps(k)}: {json.dumps(v)}' for k, v in out.items()) + '\n}\n')
print(len(out), 'slots', sum('maps' in v for v in out.values()), 'textured')
