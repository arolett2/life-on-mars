"""Tune file of relight.py for the city."""
UNLIT = ('FFBE7A~e=16', 'FFCB90', 'FFC27E~e=18', 'FFB468', 'CDEBFF', 'FF3A22', 'FFC27A~e=20', 'FFD9A8', 'FFD09A', 'FF8A1E', 'FFC98E', 'DDEBF2', 'FFE2BC~e=14', 'FFC98A~e=10')   # globes with a lamp beside them, as LAMPS_ONLY_SEEN in city_lib.py
def lamps(L):
    """the floods that rake the rock hung a hand's breadth from it in places and burnt a white hole into the vault: hang them well off, softer, less orange"""
    for r in L:
        M = r['M']; x, z = M[0][3], M[2][3]
        if r['kind'] == 'POINT' and r['power'] in (620, 420) and r['size'] < .2:
            k = 1 if x > 0 else -1; wide = abs(M[1][3]) > 25; M[0][3] = x - k * (6.5 if wide else 3.2); M[2][3] = z - (4.0 if wide else 1.6); r['size'] = 1.2 if wide else .5; r['power'] *= .8  # over the square there is room
            if r['color'][0] > .9: r['color'] = [1.0, .76, .52]
    return L
