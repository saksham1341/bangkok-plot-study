"""Give every Overture building a height: OSM height or floors if tagged, else Google 2.5D, else unknown.
Run: uv run --python 3.13 --with rasterio --with shapely --with pyproj --with numpy --with pyarrow python data/building_heights.py"""
import concurrent.futures as cf, glob, time
import numpy as np, pyarrow.parquet as pq, pyarrow as pa, shapely
from pyproj import Transformer

def load_xy():
    t = pq.read_table('data/raw/building.parquet', columns=['x0', 'y0', 'x1', 'y1'])
    T = Transformer.from_crs(4326, 32647, always_xy=True)
    return T.transform((t['x0'].to_numpy() + t['x1'].to_numpy()) / 2, (t['y0'].to_numpy() + t['y1'].to_numpy()) / 2)

def work(path):
    from rasterio.features import rasterize
    from rasterio.transform import from_origin
    z = np.load(path); q, L, top = z['q'], float(z['L']), float(z['top'])
    x, y = load_xy()
    idx = np.nonzero((x >= L) & (x < L + 12500) & (y <= top) & (y > top - 12500))[0]
    if not len(idx): return idx, np.zeros(0, 'f4')
    g = shapely.from_wkb(pq.read_table('data/raw/building.parquet', columns=['g'])['g'].take(pa.array(idx)).to_numpy(zero_copy_only=False))
    T = Transformer.from_crs(4326, 32647, always_xy=True)
    g = shapely.transform(g, lambda c: np.column_stack(T.transform(c[:, 0], c[:, 1])))
    # Paint each building's number onto the 2 m grid, then read the heights under each number.
    lab = rasterize(zip(g, range(1, len(g) + 1)), q.shape, transform=from_origin(L, top, 2, 2), dtype='int32', all_touched=True)
    m = (lab > 0) & (q < 255) & (q > 0)
    l, v = lab[m], q[m]
    o = np.lexsort((v, l)); l, v = l[o], v[o]
    ids, start, cnt = np.unique(l, return_index=True, return_counts=True)
    h = np.zeros(len(g), 'f4'); h[ids - 1] = v[start + np.minimum(cnt - 1, (cnt * .75).astype(int))] / 2
    return idx, h

if __name__ == '__main__':
    t = time.time(); n = pq.read_metadata('data/raw/building.parquet').num_rows
    H = np.zeros(n, 'f4')
    with cf.ProcessPoolExecutor(5) as p:
        for k, (i, h) in enumerate(p.map(work, sorted(glob.glob('data/raw/heights/*.npz')))):
            H[i] = np.maximum(H[i], h); print(k + 1, len(i), f'{time.time()-t:.0f}s', flush=True)
    np.save('data/raw/google_h.npy', H)
    print('buildings', n, 'with Google height over 2 m', f'{(H > 2).mean():.1%}')
