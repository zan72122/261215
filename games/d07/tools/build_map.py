# Builds the map assets for games/d07 from
#  - Natural Earth 1:10m land (via the npm package world-atlas@2, land-10m.json, public domain)
#  - AWS Terrain Tiles (Terrarium PNG, Mapzen / AWS Open Data; sources incl. SRTM, GMTED, ETOPO1)
# usage: python3 build_map.py WORLD_ATLAS_LAND_10M_JSON TILE_CACHE OUT_DIR
# World coordinates everywhere = Web Mercator pixel coordinates at zoom 8 (world size 65536).
import json, math, os, sys, io, base64
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

LAND, CACHE, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
os.makedirs(OUT, exist_ok=True)
W8 = 65536.0

def X(lon): return (lon + 180.0) / 360.0 * W8
def Y(lat):
    p = math.radians(lat)
    return (1 - math.log(math.tan(math.pi / 4 + p / 2)) / math.pi) / 2 * W8
def LAT(y):
    n = math.pi - 2 * math.pi * y / W8
    return math.degrees(math.atan(math.sinh(n)))

# ---------------- coastlines ----------------
topo = json.load(open(LAND))
sx, sy = topo["transform"]["scale"]; tx_, ty_ = topo["transform"]["translate"]
arcs = []
for a in topo["arcs"]:
    x = y = 0; pts = []
    for dx, dy in a:
        x += dx; y += dy
        pts.append((x * sx + tx_, y * sy + ty_))
    arcs.append(pts)
def ring(idx):
    out = []
    for i in idx:
        pts = arcs[i] if i >= 0 else arcs[~i][::-1]
        out.extend(pts if not out else pts[1:])
    return out
rings = []
for g in topo["objects"]["land"]["geometries"]:
    polys = g["arcs"] if g["type"] == "MultiPolygon" else [g["arcs"]]
    for p in polys:
        rings.append(ring(p[0]))  # outer ring only

def area(pts):
    s = 0
    for i in range(len(pts)):
        x1, y1 = pts[i]; x2, y2 = pts[(i + 1) % len(pts)]
        s += x1 * y2 - x2 * y1
    return s / 2

jp, hk_islands, hk_main = [], [], None
for r in rings:
    lons = [p[0] for p in r]; lats = [p[1] for p in r]
    if min(lons) < 127.0 or max(lons) > 150.0 or min(lats) < 29.5 or max(lats) > 46.6:
        continue
    clon = sum(lons) / len(lons); clat = sum(lats) / len(lats)
    if clon < 129.1 and clat > 33.6: continue           # Korean islands
    if 130.7 < clon < 131.0 and 37.4 < clat < 37.6: continue  # Ulleungdo
    if clon > 149.2: continue                           # Urup and beyond
    pr = [(X(lo), Y(la)) for lo, la in r]
    a = abs(area(pr))
    if 141 < clon < 144.5 and 42.5 < clat < 44.5 and a > 100000:
        hk_main = pr; continue
    if 139.0 < clon < 147.0 and 41.3 < clat < 45.7:
        if a > 6: hk_islands.append(pr)
        continue
    if a > 14: jp.append(pr)
assert hk_main is not None
print("hk_main pts", len(hk_main), "hk islands", len(hk_islands), "jp polys", len(jp))

def rdp(pts, eps):
    if len(pts) < 4: return pts
    a = np.array(pts)
    keep = np.zeros(len(a), bool); keep[0] = keep[-1] = True
    stack = [(0, len(a) - 1)]
    while stack:
        i, j = stack.pop()
        if j <= i + 1: continue
        p, q = a[i], a[j]; d = q - p; L = math.hypot(*d) or 1e-9
        seg = a[i + 1:j]
        dist = np.abs(d[0] * (seg[:, 1] - p[1]) - d[1] * (seg[:, 0] - p[0])) / L
        k = int(np.argmax(dist))
        if dist[k] > eps:
            keep[i + 1 + k] = True
            stack += [(i, i + 1 + k), (i + 1 + k, j)]
    return [tuple(x) for x in a[keep]]

def simp_ring(pr, eps):
    # split closed ring in two halves for RDP
    n = len(pr); h = n // 2
    s = rdp(pr[:h + 1], eps)[:-1] + rdp(pr[h:] + [pr[0]], eps)[:-1]
    return s

hk_main_s = simp_ring(hk_main, 0.45)
hk_isl_s = [simp_ring(p, 0.5) for p in hk_islands]
jp_s = [simp_ring(p, 1.6) for p in jp]
jp_s = [p for p in jp_s if len(p) >= 4]
print("simplified pts: hk", len(hk_main_s), "isl", sum(map(len, hk_isl_s)), "jp", sum(map(len, jp_s)))

def bounds(polys):
    xs = [x for p in polys for x, _ in p]; ys = [y for p in polys for _, y in p]
    return min(xs), min(ys), max(xs), max(ys)

# ---------------- elevation ----------------
def tile_xy(lon, lat, z):
    return (lon + 180) / 360 * 2 ** z, (1 - math.log(math.tan(math.pi / 4 + math.radians(lat) / 2)) / math.pi) / 2 * 2 ** z

def mosaic(z, x0w, y0w, x1w, y1w):
    """Return elevation array covering world(z8) rect, at zoom z resolution."""
    f = 2 ** (z - 8)
    px0, py0, px1, py1 = int(x0w * f), int(y0w * f), int(math.ceil(x1w * f)), int(math.ceil(y1w * f))
    out = np.zeros((py1 - py0, px1 - px0), np.float32)
    for ty in range(py0 // 256, (py1 - 1) // 256 + 1):
        for tx in range(px0 // 256, (px1 - 1) // 256 + 1):
            im = np.asarray(Image.open(os.path.join(CACHE, f"{z}_{tx}_{ty}.png")).convert("RGB")).astype(np.float32)
            e = im[:, :, 0] * 256 + im[:, :, 1] + im[:, :, 2] / 256 - 32768
            ax0, ay0 = tx * 256, ty * 256
            ix0, iy0 = max(ax0, px0), max(ay0, py0); ix1, iy1 = min(ax0 + 256, px1), min(ay0 + 256, py1)
            out[iy0 - py0:iy1 - py0, ix0 - px0:ix1 - px0] = e[iy0 - ay0:iy1 - ay0, ix0 - ax0:ix1 - ax0]
    return out, (px0 / f, py0 / f, px1 / f, py1 / f)

def hillshade(e, z, y0w, exag, az=315, alt=42):
    f = 2 ** (z - 8)
    rows = np.arange(e.shape[0]) / f + y0w
    lat = np.radians(np.array([LAT(r) for r in rows]))
    m = 156543.03392 * np.cos(lat) / (2 ** z)  # metres per pixel per row
    gy, gx = np.gradient(e)
    gx = gx / m[:, None] * exag; gy = gy / m[:, None] * exag
    nx, ny, nz = -gx, -gy, np.ones_like(e)
    n = np.sqrt(nx * nx + ny * ny + 1)
    res = np.zeros_like(e)
    for a, w in ((az, 0.62), (az - 50, 0.19), (az + 50, 0.19)):
        A = math.radians(a); Z = math.radians(alt)
        lx, ly, lz = math.sin(A) * math.cos(Z), -math.cos(A) * math.cos(Z), math.sin(Z)
        res += w * np.clip((nx * lx + ny * ly + nz * lz) / n, 0, 1)
    flat = math.sin(math.radians(alt))
    return res / flat  # 1.0 == flat ground

def ramp(v, stops):
    xs = np.array([s[0] for s in stops], np.float32)
    cs = np.array([[int(s[1][i:i + 2], 16) for i in (1, 3, 5)] for s in stops], np.float32)
    return np.stack([np.interp(v, xs, cs[:, k]) for k in range(3)], -1)

LAND_STOPS = [(0, "#a9cf86"), (150, "#bcd590"), (400, "#d5d79e"), (800, "#dcc493"), (1400, "#cfa982"), (2200, "#bea08a"), (3000, "#ece6df")]
SEA_STOPS = [(-9000, "#3a78b4"), (-5000, "#4a8cc6"), (-2500, "#62a6d4"), (-1000, "#7fbedf"), (-200, "#9fd0e6"), (0, "#b6dfee")]
OTHER = "#ddd6c8"

def raster(polys, x0w, y0w, scale, shape):
    im = Image.new("L", (shape[1], shape[0]), 0)
    d = ImageDraw.Draw(im)
    for p in polys:
        d.polygon([((x - x0w) * scale, (y - y0w) * scale) for x, y in p], fill=255)
    return np.asarray(im) > 127

def colorize(e, z, rect, hide_polys, exag):
    x0w, y0w = rect[0], rect[1]; f = 2 ** (z - 8)
    sh = hillshade(e, z, y0w, exag)
    jpm = raster(jp_s + [hk_main_s] + hk_isl_s, x0w, y0w, f, e.shape)
    jpm = np.asarray(Image.fromarray((jpm * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3))) > 127
    hide = raster(hide_polys, x0w, y0w, f, e.shape) if hide_polys else np.zeros(e.shape, bool)
    landc = ramp(np.clip(e, 0, 4000), LAND_STOPS) * np.clip(0.62 + 0.42 * sh, 0.45, 1.18)[..., None]
    seac = ramp(np.clip(e, -9500, 0), SEA_STOPS) * np.clip(0.94 + 0.08 * sh, 0.85, 1.06)[..., None]
    othc = ramp(np.zeros_like(e), [(0, OTHER), (1, OTHER)]) * np.clip(0.80 + 0.22 * sh, 0.6, 1.1)[..., None]
    out = seac
    other = (e > 2) & ~jpm
    out = np.where(other[..., None], othc, out)
    out = np.where(jpm[..., None], landc, out)
    out = np.where(hide[..., None], np.array([196, 168, 124], np.float32), out)
    return np.clip(out, 0, 255).astype(np.uint8)

def save_jpg(arr, name, q, mode=None):
    im = Image.fromarray(arr) if mode is None else Image.fromarray(arr, mode)
    path = os.path.join(OUT, name)
    im.save(path, "JPEG", quality=q, optimize=True, progressive=True)
    print(name, im.size, os.path.getsize(path))
    return path

meta = {}
# board (z7) -----------------------------------------------------
x0, y0, x1, y1 = X(122.0), Y(48.5), X(156.0), Y(28.0)
e7, rect = mosaic(7, x0, y0, x1, y1)
board = colorize(e7, 7, rect, [hk_main_s], 3.2)
im = Image.fromarray(board)
bs = 0.62
im = im.resize((int(im.width * bs), int(im.height * bs)), Image.LANCZOS)
save_jpg(np.asarray(im), "board.jpg", 80)
meta["board"] = dict(x=rect[0], y=rect[1], w=rect[2] - rect[0], h=rect[3] - rect[1])

# zoom static (z8) ----------------------------------------------
x0, y0, x1, y1 = X(137.0), Y(47.0), X(148.8), Y(39.4)
e8, rect = mosaic(8, x0, y0, x1, y1)
zs = colorize(e8, 8, rect, [hk_main_s] + hk_isl_s, 2.4)
im = Image.fromarray(zs)
s2 = 0.8
im = im.resize((int(im.width * s2), int(im.height * s2)), Image.LANCZOS)
save_jpg(np.asarray(im), "zoom.jpg", 76)
meta["zoom"] = dict(x=rect[0], y=rect[1], w=rect[2] - rect[0], h=rect[3] - rect[1])

# Hokkaido data (z8) ----------------------------------------------
bx0, by0, bx1, by1 = bounds([hk_main_s] + hk_isl_s)
pad = 8
hx0, hy0, hx1, hy1 = math.floor(bx0 - pad), math.floor(by0 - pad), math.ceil(bx1 + pad), math.ceil(by1 + pad)
eh, rect = mosaic(8, hx0, hy0, hx1, hy1)
sh = hillshade(eh, 8, rect[1], 2.6)
eh_c = np.clip(eh, 0, 2300)
elev_enc = (np.sqrt(eh_c / 2300.0) * 255).astype(np.uint8)
eim = Image.fromarray(elev_enc, "L")
eim = eim.resize((eim.width // 2, eim.height // 2), Image.LANCZOS)
save_jpg(np.asarray(eim), "hk_elev.jpg", 88, "L")
sh_enc = np.clip(sh * 0.62 * 255, 0, 255).astype(np.uint8)  # 1.0 flat -> 158
save_jpg(sh_enc, "hk_shade.jpg", 74, "L")
meta["hk"] = dict(x=rect[0], y=rect[1], w=rect[2] - rect[0], h=rect[3] - rect[1], shadeFlat=0.62)

# geometry --------------------------------------------------------
def enc(p): return [round(v * 2) / 2 for xy in p for v in xy]
geo = dict(main=enc(hk_main_s), hkIslands=[enc(p) for p in hk_isl_s], jp=[enc(p) for p in jp_s])
json.dump(dict(meta=meta, geo=geo), open(os.path.join(OUT, "geo.json"), "w"), separators=(",", ":"))
print("geo.json", os.path.getsize(os.path.join(OUT, "geo.json")))
print(json.dumps(meta))
