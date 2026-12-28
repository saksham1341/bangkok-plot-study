"""Cut buildings, roads, rail, water and parks into small tiles (map zoom 16, about 600 m) under public/tiles.
File layout: [u32 json length][json][u32 building count][u8 corners per building][pad to even][u16 height dm | source<<14][i16 x,y ...]
Positions are millionths of a degree (about 11 cm) from the tile's south-west corner. Source: 0 unknown, 1 tagged in OSM, 2 Google 2.5D.
Run: PYTHONUTF8=1 uv run --python 3.13 --with shapely --with numpy --with pyarrow --with duckdb python data/build_tiles.py"""
import json, math, os, re, shutil, struct, sys, time
from collections import defaultdict
import duckdb, numpy as np, pyarrow.parquet as pq, shapely, shapely.ops
from shapely.geometry import shape
sys.path.insert(0, 'data')
from road_lists import parse, skeleton

Z = 16; NT = 2 ** Z; OUT = 'public/tiles'; t0 = time.time()
log = lambda *a: print(f'{time.time()-t0:5.0f}s', *a, flush=True)
tx = lambda lon: ((np.asarray(lon) + 180) / 360 * NT).astype(int)
ty = lambda lat: ((1 - np.arcsinh(np.tan(np.radians(lat))) / math.pi) / 2 * NT).astype(int)
lon_of = lambda x: x / NT * 360 - 180
lat_of = lambda y: math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * y / NT))))

prov = max((shape(p['geom']) for p in json.load(open('data/raw/province.json', encoding='utf8')) if 'กรุงเทพ' in p['name'] and p['cls'] == 'land'), key=lambda g: g.area)
area = prov.buffer(0.006); shapely.prepare(area)
tiles = defaultdict(lambda: dict(r=[], n=[], l=[], w=[], c=[], g=[], _n={}))

# ---- roads: which list of the plan names them, special strips, green strips ----
lists = parse(); by_key = defaultdict(list)
for e in lists:
    e['end'] = re.sub(r'\d{3}$', '', e['end'])      # a page number that stuck to the last word
    for k in e['keys']: by_key[k].append(e)
S = lambda *a: {skeleton(x) for x in a}
OTHER = S('ถนนศรีอยุธยา', 'ถนนรัชดาภิเษก', 'ถนนศรีนครินทร์', 'ถนนพระราม 9', 'ถนนรามคำแหง', 'ถนนนวมินทร์', 'ถนนแจ้งวัฒนะ', 'ถนนเสรีไทย', 'ถนนสิรินธร', 'ถนนบรมราชชนนี',
          'ถนนรามอินทรา', 'ถนนสุวินทวงศ์', 'ถนนพระราม 2', 'ถนนร่มเกล้า', 'ถนนกาญจนาภิเษก', 'ถนนอ่อนนุช', 'ซอยสุขุมวิท 77', 'ถนนฉลองกรุง', 'ถนนเชื่อมสัมพันธ์', 'ถนนกรุงธนบุรี',
          'ถนนประดิษฐ์มนูธรรม', 'ถนนพุทธมณฑล สาย 3', 'ถนนประเสริฐมนูกิจ', 'ถนนอุทยาน', 'ถนนกัลปพฤกษ์', 'ถนนราชพฤกษ์', 'ถนนหลวงแพ่ง', 'ถนนวงศ์สว่าง', 'ถนนวงแหวนอุตสาหกรรม')
GREEN = S('ถนนวิภาวดีรังสิต', 'ถนนกาญจนาภิเษก', 'ถนนแจ้งวัฒนะ', 'ถนนเชื่อมสัมพันธ์', 'ถนนรามอินทรา', 'ถนนประดิษฐ์มนูธรรม', 'ถนนนวมินทร์', 'ถนนงามวงศ์วาน', 'ถนนประเสริฐมนูกิจ', 'ถนนรัชดาภิเษก',
          'ถนนวงศ์สว่าง', 'ถนนสุวินทวงศ์', 'ถนนร่มเกล้า', 'ถนนรามคำแหง', 'ถนนเสรีไทย', 'ถนนจรัญสนิทวงศ์', 'ถนนมไหสวรรย์', 'ถนนฉลองกรุง', 'ถนนพุทธมณฑล สาย 3', 'ถนนราชพฤกษ์', 'ถนนสิรินธร', 'ถนนบรมราชชนนี',
          'ถนนสมเด็จพระปิ่นเกล้า', 'ถนนราชวิถี', 'ถนนอุทยาน', 'ถนนศรีนครินทร์', 'ถนนพระราม 9', 'ถนนเพชรพระราม', 'ถนนวิทยุ', 'ถนนสาทรเหนือ', 'ถนนกรุงธนบุรี', 'ถนนนราธิวาสราชนครินทร์', 'ถนนอ่อนนุช', 'ถนนลาดกระบัง',
          'ถนนเจริญราษฎร์', 'ถนนกัลปพฤกษ์', 'ถนนเพชรเกษม', 'ถนนพระรามที่ 3', 'ถนนพระรามที่ 2', 'ถนนสุขสวัสดิ์')
con = duckdb.connect()
seg = con.execute("select subtype, class, name, common, g, road_flags, rail_flags from 'data/raw/segment.parquet'").fetchall()
log('segments', len(seg))
geo = shapely.from_wkb([bytes(s[4]) for s in seg])
near = shapely.intersects(area, geo)
key = [skeleton(s[2]) if s[2] else '' for s in seg]
lines = defaultdict(list)
for i, k in enumerate(key):
    if k: lines[k].append(i)
en = {}
for i, k in enumerate(key):
    if k and k not in en: en[k] = (seg[i][2], (seg[i][3] or {}).get('en') or '')
K = math.cos(math.radians(13.75)); flat = lambda g: shapely.transform(g, lambda c: c * [111320 * K, 110600])
merged = {}
def road_geom(k):
    if k not in merged: merged[k] = flat(shapely.union_all(geo[lines[k]])) if k in lines else None
    return merged[k]
def listed(i):
    """(width band, exact stretch checked?, from, to) for a road segment, or None."""
    k = key[i]; best = None
    for e in by_key.get(k, []):
        R, A, B = road_geom(k), road_geom(e['start']), road_geom(e['end'])
        ok, sure = True, False
        if A is not None and B is not None:
            a, b = shapely.shortest_line(R, A), shapely.shortest_line(R, B)
            if a.length < 80 and b.length < 80:
                a, b = np.array(a.coords[0]), np.array(b.coords[0]); d = b - a; L2 = d @ d
                if L2 > 1e4:
                    m = np.array(flat(geo[i]).interpolate(.5, normalized=True).coords[0]); t = (m - a) @ d / L2; pad = 60 / math.sqrt(L2)
                    off = abs(d[0] * (m - a)[1] - d[1] * (m - a)[0]) / math.sqrt(L2)
                    ok = -pad <= t <= 1 + pad; sure = off < .35 * math.sqrt(L2)
                    if not sure: ok = True       # strongly curved road: the straight-line test says nothing
        if ok and (best is None or (sure, e['width']) > (best[1], best[0])):
            nm = lambda x: '|'.join(en.get(x, (x, '')))
            best = (e['width'], sure, nm(e['start']), nm(e['end']), e['list'], e['no'])
    return best
sk = road_geom(skeleton('ถนนสุนทรโกษา')); LAT_SK = 13.7125
if sk is not None:
    r = shapely.shortest_line(road_geom(skeleton('ถนนรัชดาภิเษก')), sk).coords[0]; LAT_SK = r[1] / 110600; log('Ratchadaphisek / Sunthon Kosa junction at', LAT_SK, r[0] / 111320 / K)
def strip(i):
    k = key[i]; c = geo[i].centroid
    if k == skeleton('ถนนนราธิวาสราชนครินทร์'): return 'naradhiwas'
    if k == skeleton('ถนนพระรามที่ 3'): return 'rama3'
    if k == skeleton('ถนนรัชดาภิเษก') and c.y < 13.7375 and c.x > 100.52: return 'ratchada' if c.y > LAT_SK else 'rama3'
    return 'other' if k in OTHER else None
WIDTH = dict(motorway=11, trunk=11, primary=10, secondary=9, tertiary=7.5, residential=5, unclassified=5, living_street=4.5, service=3.5, pedestrian=5, unknown=3.5)

def put(kind, g, make):
    """Clip a shape to every tile it touches and store it there."""
    g = shapely.clip_by_rect(g, *area.bounds)       # rivers and canals can run far outside Bangkok
    if g.is_empty: return
    x0, y0, x1, y1 = g.bounds
    for X in range(int(tx(x0)), int(tx(x1)) + 1):
        for Y in range(int(ty(y1)), int(ty(y0)) + 1):
            W, E, So, No = lon_of(X), lon_of(X + 1), lat_of(Y + 1), lat_of(Y)
            c = shapely.clip_by_rect(g, W, So, E, No)
            if c.is_empty: continue
            for p in getattr(c, 'geoms', [c]):
                co = p.exterior.coords if p.geom_type == 'Polygon' else p.coords if p.geom_type == 'LineString' else None
                if co is None: continue
                q = np.round((np.array(co)[:, :2] - [W, So]) * 1e6).astype(int)
                q = q[np.r_[True, np.any(np.diff(q, axis=0) != 0, axis=1)]]
                if len(q) < 2: continue
                f = np.vstack([q[:1], np.diff(q, axis=0)]).ravel().tolist()
                t = tiles[X, Y]; t[kind].append(make(t, f) if make else f)
def flagged(rules, name):
    """Parts of a road (0..1) that carry a flag such as is_bridge."""
    return [tuple(r['between'] or (0, 1)) for r in rules or [] if name in r['values']]
n_list = 0; info = {}
for i, (sub, cls, name, common, _, rf, lf) in enumerate(seg):
    if not near[i]: continue
    g = shapely.simplify(geo[i], 3e-6)
    if sub == 'road' and cls in WIDTH:
        tun = flagged(rf, 'is_tunnel')
        if tun and tun[0] == (0, 1): continue
        meta = None
        if name:
            b, s = listed(i) if key[i] in by_key else None, strip(i)
            n_list += b is not None
            meta = (name, (common or {}).get('en') or '', b[0] if b else 0, int(b[1]) if b else 0, s or '', int(key[i] in GREEN), b[2] if b else '', b[3] if b else '', f'{b[4]} no. {b[5]}' if b else '')
        up = flagged(rf, 'is_bridge') if cls in ('motorway', 'trunk') else []
        def mk(high):
            def f(t, c):
                j = -1
                if meta: j = t['_n'].setdefault(meta, len(t['_n']))
                return [WIDTH[cls] * (.75 if flagged(rf, 'is_link') else 1), high, j, *c]
            return f
        cuts = sorted({0, 1, *[x for u in up for x in u]})
        for a, b in zip(cuts, cuts[1:]):
            m = (a + b) / 2; high = int(any(u[0] <= m <= u[1] for u in up))
            put('r', shapely.ops.substring(g, a, b, normalized=True) if len(cuts) > 2 else g, mk(high))
    elif sub == 'rail' and not flagged(lf, 'is_tunnel'):
        for a, b in flagged(lf, 'is_bridge'): put('l', shapely.ops.substring(g, a, b, normalized=True) if b - a > 1e-4 else g, None)
log('roads done, listed segments', n_list, 'tiles', len(tiles))

# River areas carry no name; the Chao Phraya is any water area its named centre line runs through.
chao = shapely.union_all([shapely.from_wkb(bytes(g)) for (g,) in con.execute("select g from 'data/raw/water.parquet' where name like '%เจ้าพระยา%'").fetchall()]); shapely.prepare(chao)
for name, cls, gb in con.execute("select name, class, g from 'data/raw/water.parquet' where class not in ('swimming_pool','wastewater','hot_spring','ditch','drain','sea','bay','ocean')").fetchall():
    g = shapely.from_wkb(bytes(gb))
    if not g.intersects(area): continue
    if g.geom_type in ('Polygon', 'MultiPolygon'):
        g = shapely.simplify(shapely.make_valid(g), 5e-6); river = int(cls == 'river' and g.intersects(chao))
        for p in getattr(g, 'geoms', [g]):
            if p.geom_type == 'Polygon' and p.area * 1.2e10 > 60: put('w', p, lambda t, f, r=river: [r, *f])
    elif g.geom_type == 'LineString' and cls in ('canal', 'river', 'stream', 'moat'): put('c', shapely.simplify(g, 5e-6), None)
for cls, gb in con.execute("select class, g from 'data/raw/land_use.parquet' where class in ('park','garden','grass','golf_course','pitch','recreation_ground','meadow','cemetery')").fetchall():
    g = shapely.make_valid(shapely.from_wkb(bytes(gb)))
    if g.intersects(area):
        for p in getattr(g, 'geoms', [g]):
            if p.geom_type == 'Polygon' and p.area * 1.2e10 > 200: put('g', shapely.simplify(p, 5e-6), None)
log('water and parks done')

# ---- buildings ----
b = pq.read_table('data/raw/building.parquet', columns=['g', 'height', 'num_floors', 'x0', 'x1', 'y0', 'y1'])
gh = np.load('data/raw/google_h.npy')
cx, cy = (b['x0'].to_numpy() + b['x1'].to_numpy()) / 2, (b['y0'].to_numpy() + b['y1'].to_numpy()) / 2
keep = np.nonzero(shapely.contains_xy(area, cx, cy))[0]; log('buildings in Bangkok', len(keep))
tag_h, fl = b['height'].to_numpy(zero_copy_only=False)[keep].astype(float), b['num_floors'].to_numpy(zero_copy_only=False)[keep].astype(float)
g = shapely.from_wkb(b['g'].take(keep).to_numpy(zero_copy_only=False)); del b
multi = shapely.get_type_id(g) == 6
if multi.any(): g[multi] = [max(m.geoms, key=lambda p: p.area) for m in g[multi]]
g = shapely.polygons(shapely.get_exterior_ring(g)); g = shapely.simplify(g, 2.5e-6); g = shapely.orient_polygons(g)
ok = shapely.area(g) * 1.195e10 > 10; g, keep, tag_h, fl = g[ok], keep[ok], tag_h[ok], fl[ok]
h = np.where(tag_h > 0, tag_h, np.where(fl > 0, fl * 3.3, 0)); src = np.where(h > 0, 1, np.where(gh[keep] > 2, 2, 0)); h = np.where(h > 0, h, np.where(gh[keep] > 2, gh[keep], 0))
h = np.clip(h, 0, 330); X, Y = tx(cx[keep]), ty(cy[keep])
o = np.lexsort((Y, X)); g, h, src, X, Y = g[o], h[o], src[o], X[o], Y[o]
co, ri = shapely.get_coordinates(g, return_index=True); cnt = np.bincount(ri, minlength=len(g)); st = np.r_[0, np.cumsum(cnt)]
log('polygons ready', len(g), 'corners', len(co), 'tagged', (src == 1).mean(), 'google', (src == 2).mean())
same = np.r_[0, np.nonzero((np.diff(X) != 0) | (np.diff(Y) != 0))[0] + 1, len(g)]
bld = {}
for a, z in zip(same, same[1:]):
    W, So = lon_of(X[a]), lat_of(Y[a] + 1)
    q = np.round((co[st[a]:st[z]] - [W, So]) * 1e6).astype('<i2'); c = cnt[a:z] - 1
    good = c <= 255; sel = np.ones(len(q), bool); sel[st[a + 1:z + 1] - st[a] - 1] = False      # drop the repeated last corner
    if not good.all(): sel &= np.repeat(good, c + 1)
    c = c[good]
    raw = struct.pack('<I', len(c)) + c.astype('u1').tobytes() + b'\0' * (len(c) % 2)
    bld[X[a], Y[a]] = raw + (np.round(h[a:z][good] * 10).astype('<u2') | (src[a:z][good].astype('<u2') << 14)).astype('<u2').tobytes() + q[sel].tobytes()
if os.path.isdir(OUT): shutil.rmtree(OUT)
tot = n = 0; big = []
for k in set(tiles) | set(bld):
    t = tiles.get(k, dict(r=[], l=[], w=[], c=[], g=[], _n={}))
    j = json.dumps(dict(r=t['r'], n=[list(x) for x in t['_n']], l=t['l'], w=t['w'], c=t['c'], g=t['g']), ensure_ascii=False, separators=(',', ':')).encode()
    j += b' ' * (-len(j) % 4)
    raw = struct.pack('<I', len(j)) + j + bld.get(k, struct.pack('<I', 0))
    os.makedirs(f'{OUT}/{k[0]}', exist_ok=True); open(f'{OUT}/{k[0]}/{k[1]}.bin', 'wb').write(raw); tot += len(raw); n += 1; big.append(len(raw))
json.dump(dict(z=Z, x0=int(min(k[0] for k in bld)), x1=int(max(k[0] for k in bld)), y0=int(min(k[1] for k in bld)), y1=int(max(k[1] for k in bld))), open(f'{OUT}/index.json', 'w'))
log('files', n, 'MB', round(tot / 1e6, 1), 'median KB', np.median(big) / 1e3, 'max KB', max(big) / 1e3)
