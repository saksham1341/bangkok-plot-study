"""public/stations.json: rail transit stations and their platform shapes (OpenStreetMap)."""
import json, math
E = json.load(open('data/raw/stations.json', encoding='utf8'))['elements']
def pts(e):
    if e['type'] == 'node': return [[e['lon'], e['lat']]]
    if e['type'] == 'way': return [[p['lon'], p['lat']] for p in e['geometry']]
    return [[p['lon'], p['lat']] for m in e['members'] for p in m.get('geometry', [])]
def m(a, b): return math.hypot((a[0] - b[0]) * 108100, (a[1] - b[1]) * 110600)
plat = [pts(e) for e in E if e['tags'].get('railway') == 'platform' or e['tags'].get('public_transport') == 'platform']
out = []
for e in E:
    t = e['tags']
    if t.get('railway') != 'station': continue
    net = (t.get('network') or '') + (t.get('operator') or '')
    mass = t.get('station') in ('subway', 'monorail', 'light_rail') or any(k in net for k in ('BTS', 'MRT', 'ARL', 'สายสีแดง'))
    if not mass or 'ท่าอากาศยาน' in net: continue
    c = pts(e); c = [sum(p[0] for p in c) / len(c), sum(p[1] for p in c) / len(c)]
    near = [[[round(x, 6), round(y, 6)] for x, y in p] for p in plat if min(m(c, q) for q in p) < 160]
    out.append(dict(th=t.get('name:th') or t.get('name', ''), en=t.get('name:en', ''), ref=t.get('ref', ''), c=[round(c[0], 6), round(c[1], 6)], p=near))
seen, uniq = [], []
for s in out:
    if any(s['en'] == u['en'] and s['en'] and m(s['c'], u['c']) < 250 for u in uniq): continue
    uniq.append(s)
json.dump(uniq, open('public/stations.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
print(len(uniq), 'stations,', sum(bool(s['p']) for s in uniq), 'with platform shapes')
