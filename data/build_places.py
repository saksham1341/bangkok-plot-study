"""public/places.json: what the search box knows. Districts, stations, roads, lanes and landmarks, from the map data already downloaded
(Overture and OpenStreetMap), each with the district it is in. Nothing typed in the search box leaves the browser.
Run: uv run --python 3.13 --with duckdb python data/build_places.py   (after fetch_districts.py, fetch_landmarks.py and fetch_overture.py)"""
import duckdb, json, os, re, collections
c = duckdb.connect(config={'extension_directory': os.path.abspath('data/raw/ext_misc')})
c.execute('load spatial')
D = json.load(open('data/raw/districts.json', encoding='utf8'))
c.execute('create table d(id int, th varchar, en varchar, kind varchar, cx double, cy double, g geometry)')
for i, r in enumerate(D): c.execute('insert into d values (?,?,?,?,?,?,st_geomfromtext(?))', [i, r[0], r[1], r[2], r[4], r[5], r[6]])
short = lambda s: re.sub(r'^(เขต|แขวง)\s*|\s+(District|Subdistrict|Sub-district)$', '', s or '').strip()
county = {r[0]: short(r[1] or r[2]) for r in c.execute("select id, en, th from d where kind='county'").fetchall()}
names, where = [], {}
def dist(i):
    n = county.get(i)
    if n is None: return -1
    if n not in where: where[n] = len(names); names.append(n)
    return where[n]
THAI = re.compile('[\u0e00-\u0e7f]')
def two(a, b):
    """(Thai name, other name), either may be empty."""
    a, b = (a or '').strip(), (b or '').strip()
    if THAI.search(a): return a, '' if THAI.search(b) else b
    return '', a or b
out = collections.defaultdict(list)
def add(kind, th, en, x, y, d): out[kind].append([th, en, round(x * 1e5), round(y * 1e5), d])
for i, th, en, kind, x, y in c.execute('select id, th, en, kind, cx, cy from d').fetchall():
    if kind in ('county', 'locality'):
        up = c.execute("select id from d where kind='county' and st_contains(g, st_point(?, ?))", [x, y]).fetchone()
        a, b = two(th, short(en)); add('district' if kind == 'county' else 'area', a, b, x, y, dist(up[0]) if up and kind != 'county' else -1)
inside = "(select id from d where d.kind='county' and st_contains(d.g, st_point(x, y)) limit 1)"
for s in json.load(open('public/stations.json', encoding='utf8')):
    up = c.execute("select id from d where kind='county' and st_contains(g, st_point(?, ?))", s['c']).fetchone()
    if up: add('station', s['th'], s['en'], *s['c'], dist(up[0]))
# Roads: pieces of the same name that lie together are one entry, placed at the piece nearest their middle.
rows = c.execute("""select name, common['en'], class, (x0+x1)/2 x, (y0+y1)/2 y, (x1-x0)+(y1-y0) l from 'data/raw/segment.parquet'
 where name is not null and subtype='road' and class in ('motorway','trunk','primary','secondary','tertiary','unclassified','residential','living_street','service','pedestrian')""").fetchall()
c.execute('create table r(name varchar, en varchar, big bool, x double, y double)')
by = collections.defaultdict(list)
for r in rows: by[r[0].strip()].append(r)
big = {'motorway', 'trunk', 'primary', 'secondary', 'tertiary'}
recs = []
for n, ps in by.items():
    major = sum(p[2] in big for p in ps) * 2 > len(ps)
    groups = [ps]
    if not major:
        # The same lane name can exist in several places. Pieces within about 700 m belong together.
        groups = []
        for p in ps:
            near = [g for g in groups if any(abs(p[3] - q[3]) < .0065 and abs(p[4] - q[4]) < .0065 for q in g)]
            for g in near[1:]: near[0].extend(g); groups.remove(g)
            near[0].append(p) if near else groups.append([p])
    for g in groups:
        w = sum(p[5] for p in g) or 1; mx = sum(p[3] * p[5] for p in g) / w; my = sum(p[4] * p[5] for p in g) / w
        m = min(g, key=lambda p: (p[3] - mx) ** 2 + (p[4] - my) ** 2); en = next((p[1] for p in g if p[1]), None)
        recs.append((n, en, major, m[3], m[4]))
json.dump([dict(zip(('name', 'en', 'big', 'x', 'y'), r)) for r in recs], open('data/raw/roads_named.json', 'w', encoding='utf8'), ensure_ascii=False)
for n, en, b, x, y, i in c.execute(f"select name, en, big, x, y, {inside} from read_json('data/raw/roads_named.json')").fetchall():
    if i is None: continue
    th, e = two(n, en); add('road' if b else 'lane', th, e, x, y, dist(i))
KEEP = ('mall', 'hotel', 'office', 'hospital', 'university', 'college', 'temple', 'government', 'stadium', 'train_station', 'supermarket', 'museum', 'mosque', 'church', 'apartments', 'commercial', 'transportation', 'public', 'civic')
land = c.execute(f"""select name, class, x, y, {inside} from (
 select name, class, (x0+x1)/2 x, (y0+y1)/2 y from 'data/raw/land_use.parquet' where name is not null and class in ('university','college','hospital','park','stadium','golf_course','school')
 union all select name, class, (x0+x1)/2, (y0+y1)/2 from 'data/raw/building.parquet' where name is not null and (class in {KEEP} or height > 40 or (class='retail' and greatest(x1-x0, y1-y0) > 0.0006)))""").fetchall()
seen = set()
english = {(r[0].strip().lower(), round(r[3] * 200), round(r[4] * 200)): r[1] for r in json.load(open('data/raw/landmarks.json', encoding='utf8'))}
for n, k, x, y, i in land:
    key = (n.strip().lower(), round(x * 100), round(y * 100))
    if i is None or key in seen or len(n) > 70: continue
    seen.add(key); th, e = two(n, english.get((n.strip().lower(), round(x * 200), round(y * 200)))); add('landmark', th, e, x, y, dist(i))
for k in out: out[k].sort()
json.dump(dict(districts=names, places=out), open('public/places.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
print({k: len(v) for k, v in out.items()}, len(names), 'districts', os.path.getsize('public/places.json') // 1024, 'KB')
for k in out: print(k, out[k][len(out[k]) // 2], out[k][-3])
