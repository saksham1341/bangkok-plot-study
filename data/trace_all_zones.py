"""Trace every zone on the scanned 2013 zoning map into public/zones.json.

1. Sort pixels by ink colour. One colour covers several zones (yellow = ย.1 to ย.4), so colour alone is not enough.
2. Within a colour, give each spot to the zone whose printed label is nearest, where crossing a road or canal is costly,
   because zone borders run along them. Labels: zone_labels.json, found by find_labels.py and checked by eye.
3. Correct that by hand where the regulation's annex describes the border in words, or where it is not printed at all
   (zone_fixes.json). A fix only changes land printed in its own colour, unless it says "over".
   Entries with "sure": false are places we could not settle; the app says so there.
4. Keep the hand-made พ.3 blocks from trace_zones.py.
5. Write polygons that share their borders, so there are no gaps between neighbours.

Run from the project folder: uv run --with numpy,scipy,scikit-image,pillow,pyproj,shapely,rasterio python data/trace_all_zones.py
"""
import json, os, sys, time
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ni
Image.MAX_IMAGE_PIXELS = None
X0, Y0, X1, Y1 = 230, 560, 5370, 4600                 # the part of the scan that holds the map
SCAN, WORK = 'sources/zoning-map-p101.jpeg', 'data/raw/trace-work.npz'
INK = dict(red=(228, 60, 62), brown=(205, 100, 55), orange=(248, 165, 62), yellow=(246, 240, 50), green=(5, 160, 90), blue=(82, 122, 208), purple=(145, 92, 195),
           pink=(236, 196, 218), cream=(252, 234, 220), white=(253, 253, 253), dark=(50, 45, 45), grey=(150, 150, 150), cyan=(150, 215, 235))
GROUPS = dict(yellow=['ย.1', 'ย.2', 'ย.3', 'ย.4'], orange=['ย.5', 'ย.6', 'ย.7'], brown=['ย.8', 'ย.9', 'ย.10'], red=['พ.1', 'พ.2', 'พ.4', 'พ.5', 'พ.3'], green=['ก.4', 'ก.5'],
              hatch=['ก.1', 'ก.2', 'ก.3'], purple=['อ.1', 'อ.2'], pink=['อ.3'], cream=['ศ.1', 'ศ.2'], blue=['ส.'])
G, N = list(GROUPS), [''] + [t for v in GROUPS.values() for t in v]
LABELS = json.load(open('data/zone_labels.json', encoding='utf8'))
# The old town is too pale to find by colour, so it is drawn by hand on a 3x enlargement. '' = palace, no zone printed.
old = lambda q: [(1500 + x / 3, 2050 + y / 3) for x, y in q]
CREAM = [('ศ.1', old([(470,610),(585,555),(650,590),(720,680),(830,750),(845,765),(825,900),(805,1000),(770,1050),(700,1190),(640,1190),(560,1140),(500,1090),(450,1010),(420,900),(410,800),(430,700)])),
 ('ศ.1', old([(470,495),(520,470),(600,490),(600,520),(560,560),(480,600),(410,640),(310,640),(305,595),(390,565)])), ('ศ.1', old([(295,640),(390,640),(385,780),(390,960),(350,975),(310,860),(290,700)])),
 ('ศ.1', old([(350,985),(400,975),(430,1060),(480,1120),(440,1160),(380,1100)])), ('ศ.1', old([(445,1165),(480,1130),(560,1190),(640,1200),(620,1225),(540,1245),(500,1200)])),
 ('ศ.1', [(1712,2450),(1723,2450),(1719,2467),(1710,2467)]), ('ศ.2', old([(650,985),(800,1000),(775,1040),(740,1110),(705,1180),(645,1130)])), ('', old([(440,850),(540,845),(555,965),(470,1000)]))]

def scan(): return np.asarray(Image.open(SCAN).convert('RGB'))[Y0:Y1, X0:X1]
def polygon(shape, pts, scale=1):
    im = Image.new('L', shape[::-1]); ImageDraw.Draw(im).polygon([((x - X0) / scale, (y - Y0) / scale) for x, y in pts], fill=1); return np.asarray(im) > 0

def colours():
    """ink = nearest ink colour of each pixel; group = 1 + index in GROUPS, 0 where no zone colour is printed."""
    a = scan(); f = a.astype(np.float32); best = np.full(a.shape[:2], 1e9, np.float32); ink = np.zeros(a.shape[:2], np.uint8)
    for i, k in enumerate(INK): d = ((f - np.array(INK[k], np.float32)) ** 2).sum(-1); m = d < best; best[m] = d[m]; ink[m] = i
    a = a.astype(np.int16); r, g, b = a[..., 0], a[..., 1], a[..., 2]; n = {k: ink == i for i, k in enumerate(INK)}
    warm = n['red'] | n['brown']; isred = (r - g > 70) & (g - b < 22) & (r > 140); n['red'], n['brown'] = warm & isred, warm & ~isred
    M = {k: ni.binary_opening(n[k], np.ones((3, 3))) for k in list(INK)[:8]}
    share = lambda m, w: ni.uniform_filter(m.astype(np.float32), w)
    # Striped green (ก.1 to ก.3) is green lines on white; ก.4 and ก.5 are solid.
    solid = ni.binary_opening(n['green'], np.ones((7, 7))); so = share(solid, 25)
    M['hatch'] = (share((g - r > 18) & (g - b > -4) & (g > 90), 25) > .22) & (so < .03); M['green'] = ni.binary_opening(solid, np.ones((5, 5))) | (M['green'] & (so > .3))
    M['cream'] = share((r > 243) & (b < 238) & (b > 200) & (r - b > 14) & (g > 222), 5) > .6
    group = np.zeros(ink.shape, np.uint8)
    for k in ['blue'] + [k for k in G if k != 'blue']: group[M[k] & (group == 0)] = G.index(k) + 1
    return ink, group

def spread(job):
    """Cost of reaching each cell (2 x 2 pixels) from the labels of one zone, without entering another colour."""
    from skimage.graph import MCP_Geometric
    k, zone = job; z = np.load(WORK); group, ink = z['group'], z['ink']; own = group == G.index(k) + 1; is_ = lambda n: ink == list(INK).index(n)
    H, W = group.shape[0] // 2, group.shape[1] // 2; pool = lambda m: m[:H * 2, :W * 2].reshape(H, 2, W, 2).mean((1, 3)); o = pool(own)
    wall = pool(is_('white') | is_('grey') | is_('cyan') | is_('cream')); thick = pool(ni.binary_opening(is_('dark'), np.ones((4, 4))))
    cost = np.where(o > .7, 1., 2.); cost = np.where((wall > .2) & (o < .8) | (thick > .4), 60., cost)
    if k == 'hatch': cost = np.where(o > .5, np.where(pool(is_('white') & (ni.uniform_filter(is_('white').astype(np.float32), 5) > .95)) > .7, 20., 1.), 20.)
    cost[(pool((group > 0) & ~own) > .5) | ~ni.binary_dilation(o > .4, iterations=9)] = np.inf
    near = ni.distance_transform_edt(o <= .7, return_distances=False, return_indices=True); seeds = []
    for n, (x, y) in LABELS.items():
        if n.rsplit('-', 1)[0] != zone: continue
        i, j = int((y - Y0) / 2), int((x - X0) / 2); mine = []
        for dj in (-12, -6, 0, 6, 12):
            c = min(j + dj, W - 1); p, q = near[0][i, c], near[1][i, c]
            if abs(p - i) + abs(q - c) <= 10: mine.append((p, q))
        seeds += mine or [(near[0][i, j], near[1][i, j])]
    return zone, MCP_Geometric(cost).find_costs(seeds)[0].astype(np.float32)

def assign(group, ink, p3, fixes):
    """Zone of every pixel, as an index in N."""
    keep = 'data/raw/trace-cost.npz'   # slow step; delete the file after changing colours() or the labels
    jobs = [(k, z) for k in G if k not in ('pink', 'cream', 'blue') for z in GROUPS[k] if z != 'พ.3']
    if os.path.exists(keep): cost = dict(np.load(keep))
    else:
        with ProcessPoolExecutor(4) as ex: cost = dict(ex.map(spread, jobs))
        np.savez(keep, **cost)
    t = np.zeros(group.shape, np.uint8)
    for k, v in GROUPS.items():
        if k == 'cream': continue
        m = group == G.index(k) + 1; v = [z for z in v if z != 'พ.3']
        if k == 'red': m &= ~p3
        lab = ni.label(ni.binary_dilation(m, iterations=4))[0]; size = np.bincount(lab[m], minlength=lab.max() + 1); m &= size[lab] >= (1200 if k == 'pink' else 160)   # drop specks of print
        if len(v) == 1: t[m] = N.index(v[0]); continue
        D = np.stack([np.where(np.isfinite(cost[z]), cost[z], 1e6) for z in v]); D = D.repeat(2, 1).repeat(2, 2); D = np.pad(D, ((0, 0), (0, group.shape[0] - D.shape[1]), (0, group.shape[1] - D.shape[2])), mode='edge')
        t[m] = np.array([N.index(z) for z in v])[D.argmin(0)][m]; t[m & (D.min(0) >= 1e6)] = 0
    t[p3] = N.index('พ.3')
    for z, p in CREAM: m = polygon(t.shape, p); t[m & np.isin(t, [0, N.index('ศ.1')])] = N.index(z) if z else 0
    # Roads, junctions and lettering are printed over the colour: give them to the nearest zone, but leave large blank
    # areas (the river, army and palace land) without one.
    d, (iy, ix) = ni.distance_transform_edt(t == 0, return_indices=True)
    core, n = ni.label(d > 8); deep, size = ni.maximum(d, core, range(n + 1)), np.bincount(core.ravel(), minlength=n + 1)
    big = np.isin(core, [i for i in range(1, n + 1) if deep[i] > 14 or size[i] > 600]); big = ni.distance_transform_edt(~big) <= 8
    t = np.where((d <= 14) & ~big | (d <= 2), t[iy, ix], 0).astype(np.uint8)
    doubt = []
    for q in fixes:
        k = next(k for k in G if q['type'] in GROUPS[k]); m = polygon(t.shape, q['poly']) & (np.isin(t, [N.index(z) for z in GROUPS[k]]) | q.get('over', False))
        change = (m & (t != N.index(q['type']))).sum() * 13.37 ** 2 / 1e6; t[m] = N.index(q['type']); print(f"{q['type']} {'sure  ' if q.get('sure', True) else 'unsure'} {change:6.3f} km2  {q.get('why', '')[:90]}")
        if not q.get('sure', True) and q.get('or') and q['or'] != q['type']: doubt.append((q['type'], q['or'], m))
    return t, doubt

def write(t, doubt, lonlat, out='public/zones.json'):
    import shapely
    from rasterio import features
    from shapely.geometry import shape
    # Smooth the print noise: each pixel takes the zone most common in the 9 x 9 pixels (120 m) round it.
    top, s = np.zeros(t.shape, np.float32), np.zeros_like(t)
    for i in range(len(N)): m = ni.uniform_filter((t == i).astype(np.float32), 9); w = m > top; top[w] = m[w]; s[w] = i
    t = features.sieve(s, 60)
    found = [(shape(g), N[int(v)]) for g, v in features.shapes(t, connectivity=4) if v]
    polys = shapely.coverage_simplify([p for p, _ in found], 1.5)
    def rings(p):
        q = []
        for r in [p.exterior, *p.interiors]: c = shapely.get_coordinates(r); q.append(np.round(np.column_stack(lonlat(c[:, 0] + X0 - .5, c[:, 1] + Y0 - .5)), 5).tolist())
        return q
    areas = [dict(z=z, p=rings(p)) for p, (_, z) in zip(polys, found) if not p.is_empty]
    unsure = [dict(z=[a, b], p=rings(p)) for a, b, m in doubt for p in (shape(g).simplify(1.1) for g, v in features.shapes(m.astype(np.uint8), connectivity=4) if v and shape(g).area > 25) if not p.is_empty]
    json.dump(dict(areas=areas, unsure=unsure), open(out, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    print(len(areas), 'areas', sum(len(r) for a in areas for r in a['p']), 'corners', len(unsure), 'unsure;', os.path.getsize(out) // 1024, 'kB')
    print('; '.join(f'{z} {(t == i).sum() * 13.37 ** 2 / 1e6:.1f}' for i, z in enumerate(N) if i), 'km2')

if __name__ == '__main__':
    t0 = time.time()
    from trace_zones import full, lonlat
    if os.path.exists(WORK): ink, group = (np.load(WORK)[k] for k in ('ink', 'group'))
    else: ink, group = colours(); np.savez(WORK, ink=ink, group=group)
    print('colours', round(time.time() - t0))
    fixes = json.load(open('data/zone_fixes.json', encoding='utf8')) if os.path.exists('data/zone_fixes.json') else []
    t, doubt = assign(group, ink, (full > 0)[Y0:Y1, X0:X1], fixes); np.save('data/raw/zones.npy', t); print('zones', round(time.time() - t0))
    write(t, doubt, lonlat); print('done', round(time.time() - t0))
