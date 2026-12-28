"""Bangkok province outline (Overture) and rail stations + platforms (OpenStreetMap via Overpass)."""
import duckdb, json, os, requests, sys
c = duckdb.connect(config={'extension_directory': os.path.abspath('data/raw/ext_misc')})
c.execute("install httpfs; load httpfs; install spatial; load spatial; set s3_region='us-west-2'")
base = 'https://stac.overturemaps.org/2026-12-16.0/divisions/division_area/'
urls = []
for l in requests.get(base + 'collection.json', timeout=30).json()['links']:
    if l['rel'] == 'item':
        r = requests.get(requests.compat.urljoin(base, l['href']), timeout=30).json(); b = r['bbox']
        if b[0] < 100.6 < b[2] and b[1] < 13.75 < b[3]: urls += [a['href'] for a in r['assets'].values() if a['href'].startswith('https') and 'parquet' in a['href'] and 's3' in a['href']]
rows = c.execute(f"select names.primary, subtype, class, ST_AsGeoJSON(geometry) from read_parquet({urls}) where country='TH' and subtype='region' and bbox.xmin<100.6 and bbox.xmax>100.4 and bbox.ymin<13.75 and bbox.ymax>13.6").fetchall()
print([(r[0], r[1], r[2], len(r[3])) for r in rows])
json.dump([dict(name=r[0], cls=r[2], geom=json.loads(r[3])) for r in rows], open('data/raw/province.json', 'w'), ensure_ascii=False)
q = '''[out:json][timeout:90][bbox:13.49,100.32,13.96,100.95];
(node[railway=station];way[railway=station];relation[railway=station];nwr[railway=platform];nwr[public_transport=platform][~"^(train|subway|monorail|light_rail)$"~"yes"];nwr[public_transport=station];);out body geom;'''
r = requests.post('https://overpass-api.de/api/interpreter', data={'data': q}, headers={'User-Agent': 'map-data-prep/0.1'}, timeout=120)
print(r.status_code, len(r.content)); open('data/raw/stations.json', 'wb').write(r.content)
