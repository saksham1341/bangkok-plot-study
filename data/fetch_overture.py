"""Download one Overture layer for the Bangkok box into data/raw/<type>.parquet.
Run: uv run --python 3.13 --with duckdb --with requests data/fetch_overture.py <theme> <type>"""
import concurrent.futures as cf, sys, time, os
import duckdb, requests

REL = '2026-12-16.0'
W, S, E, N = 100.327, 13.49, 100.94, 13.956
theme, typ = sys.argv[1:3]
base = f'https://stac.overturemaps.org/{REL}/{theme}/{typ}/'
t0 = time.time()
links = requests.get(base + 'collection.json', timeout=30).json()['links']
items = [l['href'] for l in links if l['rel'] == 'item']

def files(h):
    r = requests.get(requests.compat.urljoin(base, h), timeout=30).json()
    b = r['bbox']
    if not (b[0] < E and b[2] > W and b[1] < N and b[3] > S):
        return []
    return [a['href'] for a in r['assets'].values()]

with cf.ThreadPoolExecutor(8) as p:
    urls = sorted({u for x in p.map(files, items) for u in x if u.startswith('https') and 'parquet' in u and 's3' in u})
print(theme, typ, len(items), 'files, matching', len(urls), flush=True)
c = duckdb.connect(config={'extension_directory': os.path.abspath('data/raw/ext_' + typ)})
c.execute("install httpfs; load httpfs; set s3_region='us-west-2'; set memory_limit='3GB'; set threads=6")
cols = {
 'building': "id, height, num_floors, class, names.primary as name, list_transform(sources, lambda s: s.dataset) as src, geometry::BLOB as g",
 'segment': "id, subtype, class, names.primary as name, names.common as common, geometry::BLOB as g, road_surface, width_rules, road_flags, rail_flags",
 'water': "id, subtype, class, names.primary as name, geometry::BLOB as g",
 'land_use': "id, subtype, class, names.primary as name, geometry::BLOB as g",
 'infrastructure': "id, subtype, class, names.primary as name, names.common as common, source_tags, geometry::BLOB as g",
}[typ]
out = f'data/raw/{typ}.parquet'
c.execute(f"""copy (select {cols}, bbox.xmin as x0, bbox.ymin as y0, bbox.xmax as x1, bbox.ymax as y1
 from read_parquet({urls}) where bbox.xmin<{E} and bbox.xmax>{W} and bbox.ymin<{N} and bbox.ymax>{S})
 to '{out}.tmp' (format parquet, compression zstd)""")
os.replace(out + '.tmp', out)
print(typ, c.execute(f"select count(*) from '{out}'").fetchone(), os.path.getsize(out) // 1024, 'KB', f'{time.time()-t0:.0f}s')
