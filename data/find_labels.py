"""Find every zone label (such as ย.4-31) printed on the scanned zoning map, by matching letter shapes cut from the map.
The regulation says how many areas each zone has, so each label must turn up exactly once. Writes a raw list; zone_labels.json is that list after we checked every label by eye and fixed the misreads."""
import json, os, numpy as np
from PIL import Image
from scipy import ndimage as ni
from scipy.signal import fftconvolve
Image.MAX_IMAGE_PIXELS = None
X0, Y0, X1, Y1 = 230, 560, 5400, 4600
v = np.asarray(Image.open('sources/zoning-map-p101.jpeg').convert('RGB')).max(2).astype(np.float32); D = 255 - v[Y0:Y1, X0:X1]
COUNT = {'ย': [4, 17, 70, 40, 37, 48, 30, 26, 30, 13], 'พ': [21, 5, 43, 5, 7], 'ส': [74], 'ก': [16, 13, 2, 38, 13], 'อ': [6, 6, 1], 'ศ': [6, 2]}
# Samples: strip origin, baseline, then (glyph, x from, x to) in map pixels.
SRC = [((2688, 2342), 15.8, [('ย', 2, 12.6), ('.', 14.4, 17.6), ('5', 19, 30.5), ('8', 50, 62.6)]),
       ((2645, 2190), 15.4, [('4', 19.6, 31), ('3', 38.6, 49.4), ('1', 51, 61.6), ('-', 31.8, 37.4)]),
       ((2807, 2264), 15.0, [('6', 19.4, 30.8), ('0', 51.6, 61.8)]), ((2767, 2378), 16.2, [('9', 50, 63.4)]),
       ((2592, 2427), 15.8, [('7', 19.6, 34)]), ((2715, 2463), 15.0, [('2', 39, 50.4)]),
       ((2685, 2284), 16.7, [('ส', 2.6, 13.6)]), ((2845, 2452), 16.7, [('พ', 3, 15.4)])]
SRC += [((4715, 1090), 61.4, [('ก', 21, 32)]), ((3995, 2125), 54, [('อ', 34.6, 46)]), ((1647, 2268), 59.2, [('ศ', 39.8, 51.6)])]
WID, M = {}, {}
for (ox, oy), base, gl in SRC:
    for g, a, b in gl:
        w = int(round(b - a)); gy, gx = np.mgrid[0:16, 0:w]; t = 255 - ni.map_coordinates(v, [gy + oy + base - 13, gx + ox + a], order=1); t = t - t.mean(); WID[g] = b - a
        n = t.size; c = fftconvolve(D, t[::-1, ::-1], 'same'); o = ((t.shape[1] - 1) // 2 - t.shape[1] // 2, 0)
        m = ni.uniform_filter(D, t.shape); s2 = ni.uniform_filter(D * D, t.shape); q = c / np.sqrt(np.maximum((s2 - m * m) * n, 2e3) * (t * t).sum())
        M[g] = np.clip(ni.maximum_filter(q, (3, 5)), 0, 1).astype(np.float16)   # value at the glyph's centre, 2 px of play sideways and 1 up or down
GAP = {('L', '.'): 1.9, ('.', 'd'): 1.8, ('.', '-'): 3, ('d', '-'): 1.2, ('-', 'd'): 1.5, ('d', 'd'): 1.5}; kind = lambda c: c if c in '.-' else 'd' if c.isdigit() else 'L'
def offs(s):
    x, o = 0, []
    for i, c in enumerate(s):
        if i: x += GAP[(kind(s[i - 1]), kind(c))]
        o.append(x + WID[c] / 2); x += WID[c]
    return o, x
W = lambda c: .4 if c in '.-' else 1
def score(s, ys, xs):
    o, _ = offs(s); t = np.zeros(len(ys), np.float32)
    for c, k in zip(s, o): t += W(c) * M[c][ys, np.minimum(xs + int(round(k)), D.shape[1] - 1)]
    t /= sum(map(W, s)); end = xs + int(round(offs(s)[1] + 1.5 + 5.5))       # a digit left over after the label means it is a longer one
    over = np.max([M[c][ys, np.minimum(end, D.shape[1] - 1)] for c in '0123456789'], 0); return t - .5 * np.maximum(over - .6, 0)
# Which ink colour each zone is printed in. A label may only be read on its own colour.
rgb = np.asarray(Image.open('sources/zoning-map-p101.jpeg').convert('RGB'))[Y0:Y1, X0:X1].astype(np.int32)
INK = dict(red=(228, 60, 62), brown=(205, 100, 55), orange=(248, 165, 62), yellow=(246, 240, 50), green=(5, 160, 90), blue=(82, 122, 208), purple=(145, 92, 195), pink=(236, 196, 218), cream=(252, 234, 220),
           white=(253, 253, 253), pale=(200, 226, 215), black=(45, 40, 40), grey=(150, 150, 150)); K = list(INK)
near = np.stack([((rgb - np.array(INK[k])) ** 2).sum(-1).astype(np.float32) for k in K]).argmin(0).astype(np.uint8); del rgb
share = {k: ni.uniform_filter((near == i).astype(np.float32), (22, 78)) for i, k in enumerate(K) if k not in ('black', 'grey')}
def ink(L, z):
    if L == 'ย': return ['yellow'] if z <= 4 else ['orange'] if z <= 7 else ['brown']
    if L == 'ก': return ['green'] if z >= 4 else ['pale', 'green']
    return {'พ': ['red'], 'ส': ['blue'], 'ศ': ['cream'], 'อ': ['pink'] if z == 3 else ['purple']}[L]
R, names = [], []
for L, cnt in COUNT.items():
    for z, k in enumerate(cnt):
        head = f'{L}.{z + 1 if len(cnt) > 1 else ""}-'; o, _ = offs(head); H = np.zeros(D.shape, np.float32); names += [head + str(n + 1) for n in range(k)]
        for c, q in zip(head, o): q = int(round(q)); H[:, :-q] += W(c) * M[c][:, q:]
        H /= sum(map(W, head)); ys, xs = np.nonzero((H == ni.maximum_filter(H, 5)) & (H > .42))
        have = sum(share[i][ys, np.minimum(xs + 30, D.shape[1] - 1)] for i in ink(L, z + 1)); keep = have > .07; ys, xs, have = ys[keep], xs[keep], have[keep]
        for n in range(k):
            s = score(head + str(n + 1), ys, xs)
            for i in np.flatnonzero(s > .42): R.append((float(s[i]), head + str(n + 1), int(xs[i]), int(ys[i]), float(have[i])))
# Each place takes its best reading. Then every label the regulation lists is looked for among the readings.
R.sort(key=lambda r: -r[0]); used, got = [], {}
for s, n, x, y, h in R:
    if s < .5 or any(abs(x - a) < 45 and abs(y - b) < 10 for a, b in used): continue
    used.append((x, y)); got.setdefault(n, []).append((round(s, 3), X0 + x + offs(n)[1] / 2, Y0 + y, round(h, 2)))
print('places', len(used), '; labels', sum(n in got for n in names), 'of', len(names)); print('missing', [n for n in names if n not in got]); print('twice', {n: [q[0] for q in v] for n, v in got.items() if len(v) > 1})
json.dump({n: v for n, v in got.items()}, open('data/raw/labels_all.json', 'w', encoding='utf8'), ensure_ascii=False)
