"""Line up the official zoning map (page 101) with real coordinates.
1. Survey-grid ticks in the margin give a first fit. 2. White roads on the map are matched with OSM main roads to
find the leftover shift, overall and then window by window. Saves pixel -> UTM 47N as data/raw/align.npz."""
import numpy as np, duckdb, shapely
from PIL import Image, ImageDraw
from pyproj import Transformer
from scipy import ndimage as ni
from scipy.signal import fftconvolve
Image.MAX_IMAGE_PIXELS = None
rgb = np.asarray(Image.open('sources/zoning-map-p101.jpeg').convert('RGB')).astype(int); H, W, _ = rgb.shape
top = [454.83, 828.08, 1202.19, 1574.05, 1949.08, 2335.43, 2696.1, 3071.8, 3443.89, 3816.86, 4192.95, 4563.88, 4939.57, 5312.0]
bot = [441.97, 812.16, 1186.86, 1557.02, 1930.89, 2304.53, 2676.81, 3051.92, 3425.09, 3796.05, 4170.97, 4541.56, 4916.35, 5331.02]
left = [888, 1263.01, 1638.15, 2013.47, 2389.7, 2764.99, 3139.39, 3513.46, np.nan, np.nan]   # last two: lettering, not ticks
right = [908.95, 1284.31, 1604.16, 2034.99, 2410.97, 2785.71, 3160.95, 3536.11, 3910.93, 4286.94]
E = 645000 + 5000 * np.arange(14); N = 1540000 - 5000 * np.arange(10)
def line(u, v):
    u, v = np.array(u, float), np.array(v, float); k = np.isfinite(v)
    for _ in range(4):
        p = np.polyfit(u[k], v[k], 1); r = np.abs(np.polyval(p, u) - v); k = r < max(4, 2.5 * np.nanmedian(r))
    return p, r, k
R = {}
for n, u, v in (('top', E, top), ('bottom', E, bot), ('left', N, left), ('right', N, right)):
    R[n], r, k = line(u, v); print(n, f'{1/abs(R[n][0]):.3f} m/px, kept {k.sum()}/{len(k)}, max residual {r[k].max():.1f} px')
def to_px(e, n):
    """UTM -> pixel by the grid alone (ticks at the four margins, blended)."""
    for_y = lambda f: np.polyval(R['left'], n) * (1 - f) + np.polyval(R['right'], n) * f
    x = np.polyval(R['top'], e); 
    for _ in range(3):
        y = for_y((x - 250) / 5090); g = (y - 605) / 3960; x = np.polyval(R['top'], e) * (1 - g) + np.polyval(R['bottom'], e) * g
    return x, y
T = Transformer.from_crs(4326, 32647, always_xy=True)
rows = duckdb.connect().execute("select class, g from 'data/raw/segment.parquet' where class in ('motorway','trunk','primary','secondary','tertiary')").fetchall()
def raster(shift=(0, 0), field=None):
    im = Image.new('L', (W, H)); d = ImageDraw.Draw(im)
    for c, g in rows:
        co = np.array(shapely.from_wkb(bytes(g)).coords)[:, :2]; e, n = T.transform(co[:, 0], co[:, 1]); x, y = to_px(np.array(e), np.array(n))
        d.line(list(zip(x + shift[0], y + shift[1])), fill=255 if c != 'tertiary' else 130, width=3)
    return np.asarray(im).astype(float) / 255
sat = rgb.max(2) - rgb.min(2); col = ni.uniform_filter((sat > 60).astype(float), 41)
white = ((rgb.min(2) > 205) & (col > .45)).astype(float)               # roads: thin white lines inside coloured land
white[ni.uniform_filter(white, 25) > .6] = 0                            # not whole white areas
osm = raster() * (col > .45)
def match(a, b, r):
    a, b = a - a.mean(), b - b.mean()
    c = fftconvolve(a, b[::-1, ::-1], 'same'); cy, cx = np.array(c.shape) // 2; s = c[cy - r:cy + r + 1, cx - r:cx + r + 1]
    i = np.unravel_index(s.argmax(), s.shape); z = (s.max() - s.mean()) / s.std(); 
    dy, dx = i[0] - r, i[1] - r
    if 0 < i[0] < 2 * r and 0 < i[1] < 2 * r:
        q = lambda m, o, p: (m - p) / (2 * (m - 2 * o + p)) if m - 2 * o + p else 0
        dy += q(s[i[0] - 1, i[1]], s[i], s[i[0] + 1, i[1]]); dx += q(s[i[0], i[1] - 1], s[i], s[i[0], i[1] + 1])
    return dx, dy, z
gx, gy, z = match(white[600:4560:1, 260:5340:1], osm[600:4560, 260:5340], 60); print(f'overall shift {gx:.1f}, {gy:.1f} px = {gx*13.4:.0f} m east, {-gy*13.4:.0f} m north, strength {z:.1f}')
osm = raster((gx, gy)) * (col > .45)
w = 170; pts = []
for cy in range(700, 4400, 110):
    for cx in range(300, 5300, 110):
        a, b = white[max(cy - w, 0):cy + w, max(cx - w, 0):cx + w], osm[max(cy - w, 0):cy + w, max(cx - w, 0):cx + w]
        if b.sum() < 600 or a.sum() < 600: continue
        dx, dy, z = match(a, b, 16)
        if z > 4.5 and abs(dx) < 14 and abs(dy) < 14: pts.append((cx, cy, dx, dy, z))
P = np.array(pts); print('windows', len(P))
def smooth(P, x, y, s=190):
    d2 = (x[..., None] - P[:, 0]) ** 2 + (y[..., None] - P[:, 1]) ** 2; k = np.exp(-d2 / 2 / s ** 2) + 1e-9
    return (k * P[:, 2]).sum(-1) / k.sum(-1), (k * P[:, 3]).sum(-1) / k.sum(-1)
for _ in range(3):                                                       # drop windows that disagree with their neighbours
    fx, fy = smooth(P, P[:, 0], P[:, 1]); r = np.hypot(P[:, 2] - fx, P[:, 3] - fy); P = P[r < max(1.2, 2.5 * np.median(r))]
# Honest check: predict each window only from windows that share no pixels with it.
r = []
for q in P:
    far = P[np.maximum(abs(P[:, 0] - q[0]), abs(P[:, 1] - q[1])) > 2 * w]
    fx, fy = smooth(far, q[:1], q[1:2]); r.append(np.hypot(q[2] - fx[0], q[3] - fy[0]))
b = np.hypot(P[:, 2], P[:, 3]); m = 13.4
print(f'kept {len(P)} windows; each predicted without overlap: median miss {np.median(r)*m:.0f} m, 90% under {np.percentile(r,90)*m:.0f} m, worst {max(r)*m:.0f} m (grid alone: {np.median(b)*m:.0f} / {np.percentile(b,90)*m:.0f} m)')
np.savez('data/raw/align.npz', P=P, g=(gx, gy), **{k: v for k, v in R.items()})
