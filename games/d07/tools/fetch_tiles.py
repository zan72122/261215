# Download Terrarium elevation tiles (AWS Open Data "Terrain Tiles") for the d07 map.
# usage: python3 fetch_tiles.py CACHE_DIR
import math, os, sys, urllib.request, concurrent.futures as cf

CACHE = sys.argv[1]
URL = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"

def tx(lon, z): return (lon + 180) / 360 * (2 ** z)
def ty(lat, z):
    p = math.radians(lat)
    return (1 - math.log(math.tan(math.pi / 4 + p / 2)) / math.pi) / 2 * (2 ** z)

REGIONS = {
    # name: (z, lon0, lon1, lat0, lat1)
    "board": (7, 122.0, 156.0, 28.0, 48.5),
    "zoom": (8, 137.0, 148.8, 39.4, 47.0),
}

jobs = []
for name, (z, lo0, lo1, la0, la1) in REGIONS.items():
    for x in range(int(tx(lo0, z)), int(tx(lo1, z)) + 1):
        for y in range(int(ty(la1, z)), int(ty(la0, z)) + 1):
            jobs.append((z, x, y))

def get(job):
    z, x, y = job
    path = os.path.join(CACHE, f"{z}_{x}_{y}.png")
    if os.path.exists(path) and os.path.getsize(path) > 100:
        return 0
    for i in range(4):
        try:
            data = urllib.request.urlopen(URL.format(z=z, x=x, y=y), timeout=30).read()
            open(path, "wb").write(data)
            return len(data)
        except Exception as e:
            err = e
    raise err

os.makedirs(CACHE, exist_ok=True)
with cf.ThreadPoolExecutor(8) as ex:
    total = sum(ex.map(get, jobs))
print(len(jobs), "tiles", total, "bytes")
