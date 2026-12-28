"""Trace the red commercial blocks labelled พ.3 on the scanned zoning map into public/zones.json.

The map uses one red for พ.1 to พ.5, so colour alone can't tell them apart. Blocks that stand alone are kept or
dropped by the label printed on them. In the centre, where พ.3, พ.4 and พ.5 touch, they are cut apart along the
streets, canals and offsets that the regulation's annex names as each block's boundary.
"""
import json, numpy as np, shapely
from PIL import Image, ImageDraw
from scipy import ndimage as ni
from pyproj import Transformer
from shapely.geometry import Polygon, MultiPolygon, mapping
from shapely.ops import unary_union
from skimage import measure
Image.MAX_IMAGE_PIXELS = None
im = Image.open('sources/zoning-map-p101.jpeg').convert('RGB'); a = np.asarray(im).astype(int); H, W = a.shape[:2]
r, g, b = a[..., 0], a[..., 1], a[..., 2]; sat = a.max(2) - a.min(2)
isred = (r > 150) & (g < 115) & (b < 120) & (r - g > 70) & (g - b < 22)   # the last test keeps brown (ย.8-10) out
red = ni.binary_opening(isred)
other = ni.binary_opening((sat > 70) & (a.max(2) > 130) & ~((r > 140) & (g < 125) & (b < 130) & (g - b < 22)))   # any other zone colour
# Lone blocks: bounding box in pixels, and the number(s) printed on them.
LONE = [((980, 2638, 1190, 2720), '34/35'), ((2859, 2159, 2946, 2322), '13'), ((2590, 2898, 2679, 3031), '41'),
 ((2471, 2606, 2598, 2727), '31/32/33'), ((2786, 2987, 2970, 3077), '43'), ((2511, 1120, 2633, 1230), '1/2'), ((1528, 2112, 1633, 2211), '11/12'),
 ((2834, 2423, 2924, 2495), '24'), ((2586, 2251, 2729, 2364), '15'), ((2208, 1285, 2301, 1413), '3'), ((1555, 2832, 1646, 2905), '39/40'),
 ((2067, 1981, 2151, 2043), '7'), ((2592, 1636, 2677, 1694), '4'), ((1690, 2918, 1762, 2996), '42'), ((1465, 2283, 1519, 2340), '19'),
 ((1966, 1842, 2026, 1897), '6'), ((2535, 2413, 2569, 2449), '23'), ((1494, 2582, 1535, 2612), '29'), ((1665, 2040, 1745, 2090), '9'), ((1908, 2098, 1950, 2125), '10'), ((1826, 2042, 1856, 2070), '8')]
# Blocks cut out along written boundaries (pixel corners, generous on the sides where the colour itself ends the block).
CUT = {
 '5': [(3440, 1740), (3680, 1740), (3680, 1786), (3631, 1809), (3584, 1836), (3528, 1871), (3440, 1912)],
 '14': [(1690, 2200), (1802, 2200), (1782, 2230), (1752, 2270), (1700, 2275)],
 '17': [(1782, 2230), (1832, 2268), (1862, 2300), (1872, 2328), (1868, 2358), (1860, 2400), (1858, 2448), (1832, 2432), (1800, 2410), (1762, 2383), (1755, 2300), (1752, 2270)],
 '22': [(1762, 2383), (1800, 2410), (1832, 2432), (1858, 2448), (1855, 2500), (1838, 2526), (1800, 2470), (1720, 2455), (1740, 2400)],
 '20': [(1862, 2300), (1858, 2270), (1918, 2288), (1918, 2300), (1901, 2340), (1888, 2332), (1872, 2328)],
 '18': [(1918, 2290), (1998, 2304), (1985, 2302), (1973, 2322), (1968, 2359), (1932, 2358), (1926, 2352), (1901, 2340), (1918, 2300)],
 '16': [(1918, 2290), (1925, 2255), (2020, 2262), (2016, 2278), (1999, 2305)],
 '21': [(1872, 2328), (1888, 2332), (1926, 2352), (1932, 2358), (1968, 2359), (1966, 2382), (1932, 2382), (1929, 2400), (1944, 2410), (1932, 2466), (1930, 2481), (1900, 2468), (1858, 2448), (1860, 2400), (1868, 2358)],
 '25': [(1858, 2448), (1900, 2468), (1928, 2481), (1917, 2491), (1912, 2509), (1858, 2519), (1838, 2526), (1855, 2500)],
 '26': [(2139, 2537), (2154, 2540), (2161, 2577), (2130, 2566), (2139, 2553)],
 '28': [(2117, 2560), (2161, 2577), (2168, 2606), (2140, 2610), (2107, 2588)],
 '27': [(2161, 2577), (2185, 2545), (2212, 2550), (2210, 2578), (2238, 2592), (2262, 2575), (2310, 2585), (2310, 2640), (2275, 2655), (2255, 2685), (2200, 2645), (2180, 2632), (2166, 2606)],
 '36': [(2165, 2645), (2182, 2640), (2200, 2700), (2200, 3030), (2030, 3030), (2020, 2900), (2040, 2800), (2060, 2745), (2084, 2740), (2092, 2728)],
 '37': [(1612, 2655), (1650, 2655), (1650, 2680), (1640, 2700), (1626, 2734), (1605, 2715), (1612, 2700)],
 '30/38': [(1958, 2612), (1978, 2606), (2005, 2596), (2030, 2640), (2095, 2680), (2088, 2726), (2060, 2735), (1990, 2745), (1940, 2715), (1940, 2690), (1975, 2690)],
}
keep = np.zeros((H, W), np.int32); names = []
def poly(p):
    m = Image.new('L', (W, H)); ImageDraw.Draw(m).polygon(p, fill=1); return np.asarray(m) > 0
def box(q): m = np.zeros((H, W), bool); m[q[1] - 2:q[3] + 2, q[0] - 2:q[2] + 2] = 1; return m
for q, n in LONE: names.append(n); keep[box(q) & red] = len(names)
for n, p in CUT.items(): names.append(n); keep[poly(p) & red] = len(names)
# Roads, circles and lettering are printed over the colour: give each such pixel to the nearest coloured one (up to 7 px).
lab = np.zeros((H, W), np.int32); lab[other] = -1; lab[red] = -2; lab[keep > 0] = keep[keep > 0]
d, (iy, ix) = ni.distance_transform_edt(lab == 0, return_indices=True); full = np.where(d <= 7, lab[iy, ix], 0)
A = np.load('data/raw/align.npz'); P = A['P']; T = Transformer.from_crs(32647, 4326, always_xy=True)
def shift(x, y):
    k = np.exp(-((x[:, None] - P[:, 0]) ** 2 + (y[:, None] - P[:, 1]) ** 2) / 2 / 190 ** 2) + 1e-9
    return (k * P[:, 2]).sum(1) / k.sum(1), (k * P[:, 3]).sum(1) / k.sum(1)
def grid(e, n):
    x = np.polyval(A['top'], e)
    for _ in range(3):
        f = (x - 250) / 5090; y = np.polyval(A['left'], n) * (1 - f) + np.polyval(A['right'], n) * f; q = (y - 605) / 3960
        x = np.polyval(A['top'], e) * (1 - q) + np.polyval(A['bottom'], e) * q
    return x, y
def lonlat(x, y):
    x, y = np.asarray(x, float), np.asarray(y, float); dx, dy = shift(x, y); X, Y = x - dx - A['g'][0], y - dy - A['g'][1]
    e, n = 645000 + (X - 300) * 13.4, 1540000 - (Y - 600) * 13.4
    for _ in range(12): gx, gy = grid(e, n); e, n = e + (X - gx) * 13.35, n - (Y - gy) * 13.35
    assert np.abs(X - gx).max() < .05; return T.transform(e, n)
F = []; tot = 0
for i, n in enumerate(names, 1):
    ys, xs = np.nonzero(full == i); y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    m = full[y0:y1, x0:x1] == i; m = ni.binary_opening(ni.binary_closing(np.pad(m, 8), iterations=3), iterations=2)[8:-8, 8:-8]
    q = ni.label(m)[0]; s = np.bincount(q.ravel()); s[0] = 0; m = np.isin(q, np.flatnonzero(s >= 90)); holes = ni.label(~m)[0]; hs = np.bincount(holes.ravel()); m |= np.isin(holes, np.flatnonzero(hs < 30))
    ps = [Polygon(c[:, ::-1] + (x0 - 1, y0 - 1)) for c in measure.find_contours(np.pad(m, 1).astype(float), .5) if len(c) > 12]; ps = sorted((p.buffer(0) for p in ps), key=lambda p: -p.area); out = []
    for p in ps:
        for j, o in enumerate(out):
            if o.contains(p.representative_point()): out[j] = o.difference(p); break
        else: out.append(p)
    if not out: print('EMPTY', n); continue
    G = unary_union(out).simplify(.7); G = shapely.transform(G, lambda c: np.round(np.column_stack(lonlat(c[:, 0], c[:, 1])), 6)); G = G if G.is_valid else G.buffer(0); tot += m.sum()
    F.append(dict(type='Feature', properties=dict(block=n), geometry=mapping(G))); print(n, int(m.sum()), len(out), [round(v, 4) for v in G.representative_point().coords[0]], end=' ; ')
# One dissolved area as well: the line between two พ.3 blocks is not a zone edge. 0.00015 degrees is about 16 m.
area = unary_union([shapely.geometry.shape(f['geometry']) for f in F]).buffer(.00015, join_style='mitre').buffer(-.00015, join_style='mitre').simplify(.00003)
area = shapely.transform(area, lambda c: np.round(c, 6))
json.dump(dict(area=[mapping(p)['coordinates'] for p in area.geoms], blocks=[dict(n=f['properties']['block'], at=f['geometry']['coordinates'] if f['geometry']['type'] == 'MultiPolygon' else [f['geometry']['coordinates']]) for f in F]), open('public/zones.json', 'w'), separators=(',', ':')); print('\nkm2', tot * 13.37 ** 2 / 1e6)
v = np.asarray(im).copy(); e = (full > 0) & ~ni.binary_erosion(full > 0, iterations=1); e |= (full > 0) & (ni.maximum_filter(full, 3) != ni.minimum_filter(np.where(full > 0, full, 10 ** 6), 3)); v[e] = (0, 0, 0); v[(full > 0) & ~e] = (v[(full > 0) & ~e] * .5 + np.array([0, 90, 0])).astype(np.uint8)
Image.fromarray(v).save('data/raw/pages/trace.png'); t = Image.fromarray(v)
t.crop((1680, 2190, 2330, 2760)).resize((1950, 1710), 3).save('data/raw/pages/trace_c.png'); t.crop((1440, 2560, 2200, 3040)).resize((1520, 960), 3).save('data/raw/pages/trace_s.png')
