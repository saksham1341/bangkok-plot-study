"""English names of the larger named buildings and grounds in the Bangkok box (Overture), into data/raw/landmarks.json.
Run: uv run --python 3.13 --with duckdb,requests python data/fetch_landmarks.py"""
import concurrent.futures as cf, duckdb, json, os, requests, time
W, S, E, N = 100.327, 13.49, 100.94, 13.956
c = duckdb.connect(config={'extension_directory': os.path.abspath('data/raw/ext_misc')})
c.execute("install httpfs; load httpfs; set s3_region='us-west-2'; set memory_limit='2GB'; set threads=4")
out = []
for theme, typ in (('base', 'land_use'), ('buildings', 'building')):
    t0 = time.time(); base = f'https://stac.overturemaps.org/2026-12-16.0/{theme}/{typ}/'
    items = [l['href'] for l in requests.get(base + 'collection.json', timeout=30).json()['links'] if l['rel'] == 'item']
    def files(h):
        r = requests.get(requests.compat.urljoin(base, h), timeout=30).json(); b = r['bbox']
        return [a['href'] for a in r['assets'].values()] if b[0] < E and b[2] > W and b[1] < N and b[3] > S else []
    with cf.ThreadPoolExecutor(8) as p: urls = sorted({u for x in p.map(files, items) for u in x if u.startswith('https') and 'parquet' in u and 's3' in u})
    rows = c.execute(f"""select names.primary, names.common['en'], class, (bbox.xmin+bbox.xmax)/2, (bbox.ymin+bbox.ymax)/2 from read_parquet({urls})
     where bbox.xmin<{E} and bbox.xmax>{W} and bbox.ymin<{N} and bbox.ymax>{S} and names.common['en'] is not null""").fetchall()
    print(typ, len(rows), f'{time.time() - t0:.0f}s', flush=True); out += rows
json.dump(out, open('data/raw/landmarks.json', 'w', encoding='utf8'), ensure_ascii=False)
