"""Turn an elevation figure into deck-ready terrain: a recoloured, hillshaded
raster, a coarse "raw pixels" raster, and hex mosaics (mean value per hexagon)
for DRAW.mosaic. Needs Python 3 with numpy and Pillow.

Usage
  python tools/terrain.py SRC OUTDIR [options]

Source
  --mode gray                SRC is a grayscale DEM (bright = high). Default.
  --mode legend --legend x0:x1:y0:y1:v0:v1
                             SRC is a coloured figure with a vertical colour bar:
                             columns x0..x1, rows y0..y1, value v0 at y0, v1 at y1.
                             Each pixel is matched to the bar by hue (hillshade-safe).
  --crop x0:y0:x1:y1         map area to keep (drop legend, scale bar, margins)

Output (written to OUTDIR)
  --name terrain             file stem: <name>.jpg, <name>-px.png, <name>.js
  --size 720                 width of <name>.jpg (height follows the crop)
  --px 40x27                 size of the pixelated raster <name>-px.png
  --ramp tactical            tactical | gray | a list of hex colours a,b,c (low -> high)
  --mosaic key=W,H,s         a hex mosaic of the whole crop drawn in a W x H box with
                             hex size s; repeat for several (keys become JS fields).
                             Add ,x0:y0:x1:y1 to mosaic a sub-area of the crop.

<name>.js defines window.TERRAIN = { key: 'rrggbb…' } (6 hex digits per hex, in
DRAW.lattice order). Copy it into the deck as data.js, then in content.js:
  DRAW.mosaic(TERRAIN.key, x, y, W, H, s, { sweep: [600, 1400] })
"""
import argparse, json, math, os, sys
import numpy as np
from PIL import Image, ImageFilter

RAMPS = {
    'tactical': ['1c3428', '344e2e', '606e3a', '928042', 'c4a056', 'e8d49e'],
    'gray': ['1a1a1a', '555555', '9a9a9a', 'e6e6e6'],
}

ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument('src'); ap.add_argument('outdir')
ap.add_argument('--mode', default='gray', choices=['gray', 'legend'])
ap.add_argument('--legend'); ap.add_argument('--crop')
ap.add_argument('--name', default='terrain'); ap.add_argument('--size', type=int, default=720)
ap.add_argument('--px', default='40x27'); ap.add_argument('--ramp', default='tactical')
ap.add_argument('--mosaic', action='append', default=[])
a = ap.parse_args()
os.makedirs(a.outdir, exist_ok=True)

img = np.asarray(Image.open(a.src).convert('RGB')).astype(float)

def hue_norm(x):
    x = x - x.min(axis=-1, keepdims=True)
    return x / np.maximum(x.max(axis=-1, keepdims=True), 1)

# ---- elevation grid ----
if a.mode == 'legend':
    if not a.legend: sys.exit('--mode legend needs --legend x0:x1:y0:y1:v0:v1')
    x0, x1, y0, y1, v0, v1 = [float(v) for v in a.legend.split(':')]
    ys = np.arange(int(y0), int(y1) + 1)
    bar = img[ys, int(x0):int(x1) + 1].mean(axis=1)
    bar_v = v0 + (ys - y0) * (v1 - v0) / (y1 - y0)
    bh, bv = hue_norm(bar), bar.max(axis=1) / 255
    flat = img.reshape(-1, 3); fh = hue_norm(flat); fv = flat.max(axis=1) / 255
    el = np.empty(len(flat))
    for i in range(0, len(flat), 20000):
        dd = ((fh[i:i + 20000, None, :] - bh[None]) ** 2).sum(-1) + 0.15 * (fv[i:i + 20000, None] - bv[None]) ** 2
        el[i:i + 20000] = bar_v[dd.argmin(1)]
    E = el.reshape(img.shape[:2])
else:
    E = img.mean(axis=2)
E = np.asarray(Image.fromarray(E.astype(np.float32)).filter(ImageFilter.MedianFilter(5)))
if a.crop:
    cx0, cy0, cx1, cy1 = [int(v) for v in a.crop.split(':')]
    E = E[cy0:cy1, cx0:cx1]

# ---- colour ----
names = RAMPS.get(a.ramp, a.ramp.split(','))
ramp = np.array([[int(h[i:i + 2], 16) for i in (0, 2, 4)] for h in (n.lstrip('#') for n in names)], float)
lo, hi = np.percentile(E, 2), np.percentile(E, 98)
def colour(e):
    t = np.clip((e - lo) / max(hi - lo, 1e-9), 0, 1) * (len(ramp) - 1)
    i = np.minimum(np.asarray(t).astype(int), len(ramp) - 2)
    f = (t - i)[..., None]
    return ramp[i] * (1 - f) + ramp[i + 1] * f
hexcol = lambda rgb: '%02x%02x%02x' % tuple(int(round(v)) for v in rgb)

# ---- hillshaded raster ----
gy, gx = np.gradient(E)
z = max(np.percentile(np.hypot(gx, gy), 90), 1e-9) * 2.2   # relief exaggeration, scale-free
slope = np.arctan(np.hypot(gx, gy) / z)
aspect = np.arctan2(-gx, gy)
az, alt = math.radians(315), math.radians(40)
shade = np.clip(np.sin(alt) * np.cos(slope) + np.cos(alt) * np.sin(slope) * np.cos(az - aspect), 0, 1)
rgb = colour(E) * (0.5 + 0.52 * shade[..., None])
H0, W0 = E.shape
out = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8))
out.resize((a.size, round(a.size * H0 / W0)), Image.LANCZOS).save(os.path.join(a.outdir, a.name + '.jpg'), quality=86)

# ---- pixelated raster ----
pw, ph = [int(v) for v in a.px.lower().split('x')]
px = np.asarray(Image.fromarray(E.astype(np.float32)).resize((pw, ph), Image.BOX))
Image.fromarray(np.clip(colour(px), 0, 255).astype(np.uint8)).save(os.path.join(a.outdir, a.name + '-px.png'))

# ---- hex mosaics (same lattice as DRAW.lattice) ----
def mosaic(A, W, H, s):
    h = math.sqrt(3) * s
    ah, aw = A.shape; kx, ky = aw / W, ah / H
    offs = [(dx, dy) for dx in np.linspace(-0.8, 0.8, 7) for dy in np.linspace(-0.7, 0.7, 7)
            if abs(dy) <= 0.866 and abs(dx) + abs(dy) / 1.732 <= 1]
    out = []
    for c in range(-1, math.ceil(W / (1.5 * s)) + 2):
        for r in range(-1, math.ceil(H / h) + 2):
            x = s + 1.5 * s * c; y = h / 2 + h * r + (h / 2 if c % 2 else 0)
            v = [A[min(max(int((y + dy * s) * ky), 0), ah - 1), min(max(int((x + dx * s) * kx), 0), aw - 1)] for dx, dy in offs]
            out.append(hexcol(colour(np.array(np.mean(v)))))
    return ''.join(out)

data = {}
for spec in a.mosaic:
    key, rest = spec.split('=', 1)
    parts = rest.split(',')
    W, H, s = float(parts[0]), float(parts[1]), float(parts[2])
    A = E
    if len(parts) > 3:
        sx0, sy0, sx1, sy1 = [int(v) for v in parts[3].split(':')]
        A = E[sy0:sy1, sx0:sx1]
    data[key] = mosaic(A, W, H, s)
with open(os.path.join(a.outdir, a.name + '.js'), 'w') as f:
    f.write('window.TERRAIN = ' + json.dumps(data) + ';\n')
print(f'{a.name}.jpg, {a.name}-px.png, {a.name}.js', {k: len(v) // 6 for k, v in data.items()}, f'range {lo:.0f}..{hi:.0f}')
