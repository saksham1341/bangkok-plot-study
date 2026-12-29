"""The 50 districts of Bangkok: Thai and English name, a middle point and an outline (Overture), into data/raw/districts.json.
Run: uv run --python 3.13 --with duckdb,requests python data/fetch_districts.py"""
import duckdb, json, os, requests
c = duckdb.connect(config={'extension_directory': os.path.abspath('data/raw/ext_misc')})
c.execute("install httpfs; load httpfs; install spatial; load spatial; set s3_region='us-west-2'")
base = 'https://stac.overturemaps.org/2026-12-16.0/divisions/division_area/'
urls = []
for l in requests.get(base + 'collection.json', timeout=30).json()['links']:
    if l['rel'] == 'item':
        r = requests.get(requests.compat.urljoin(base, l['href']), timeout=30).json(); b = r['bbox']
        if b[0] < 100.6 < b[2] and b[1] < 13.75 < b[3]: urls += [a['href'] for a in r['assets'].values() if a['href'].startswith('https') and 'parquet' in a['href'] and 's3' in a['href']]
rows = c.execute(f"""select coalesce(names.common['th'], names.primary), names.common['en'], subtype, region, st_x(st_pointonsurface(geometry)), st_y(st_pointonsurface(geometry)), st_astext(st_simplify(geometry, 0.0002)) from read_parquet({urls})
 where country='TH' and region='TH-10' and subtype not in ('region','country')""").fetchall()
from collections import Counter
print(Counter(r[2] for r in rows), [r[:2] for r in rows[:3]])
json.dump(rows, open('data/raw/districts.json', 'w', encoding='utf8'), ensure_ascii=False)
