"""Download Google Open Buildings 2.5D heights (2023, band 2) at 2 m per pixel for the Bangkok box.
The full 0.5 m files are about 25 GB; the 2 m overview is enough because the real detail is about 4 m.
Run: uv run --python 3.13 --with rasterio --with requests --with pyproj data/fetch_heights.py"""
import concurrent.futures as cf, os, time
import numpy as np, rasterio, requests
from pyproj import Transformer

T = Transformer.from_crs(4326, 32647, always_xy=True).transform
x0, y0 = T(100.327, 13.49); x1, y1 = T(100.94, 13.956)
j = requests.get('https://storage.googleapis.com/open-buildings-temporal-data/v1/manifests/31_EPSG_32647_2023_06_30.json', timeout=30).json()
jobs = []
for s in j['tilesets'][0]['sources']:
    a, d = s['affineTransform'], s['dimensions']
    L, top = a['translateX'], a['translateY']
    if L < x1 and L + d['width'] * .5 > x0 and top - d['height'] * .5 < y1 and top > y0:
        jobs.append((L, top, j['uriPrefix'].replace('gs://', 'https://storage.googleapis.com/') + s['uris'][0]))

def get(job):
    L, top, u = job
    out = f'data/raw/heights/{int(L)}_{int(top)}.npz'
    if os.path.exists(out): return out
    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', GDAL_HTTP_MAX_RETRY=4, GDAL_HTTP_RETRY_DELAY=2, GDAL_HTTP_MULTIRANGE='YES'):
        with rasterio.open('/vsicurl/' + u) as f:
            a = f.read(2, out_shape=(6250, 6250))
    q = np.where(a > 0, np.clip(np.round(a * 2), 0, 254), 0).astype('u1')   # half-metre steps; 0 = none
    q[a < -1] = 255                                                       # 255 = no data
    np.savez_compressed(out + '.tmp.npz', q=q, L=L, top=top); os.replace(out + '.tmp.npz', out)
    return out

if __name__ == '__main__':
    t = time.time(); print(len(jobs), 'tiles', flush=True)
    with cf.ProcessPoolExecutor(8) as p:
        for k, r in enumerate(p.map(get, jobs)): print(k + 1, r, f'{time.time()-t:.0f}s', flush=True)
