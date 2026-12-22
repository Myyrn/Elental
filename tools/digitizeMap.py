#!/usr/bin/env python3
"""tools/digitizeMap.py — traces scenarios/elental/source.jpg into scenarios/elental/map.trace.json (spec worldgen__spec.md, "Traced maps").
Usage: python3 tools/digitizeMap.py   (needs Pillow). The output is three 65-row text grids, meant to be hand-editable:
  terrain  M mountain, H hill, D desert, S steppe, G grassland, W wetland, J jungle, A arctic, T taiga, ~ water
  forest   0-9, position inside the terrain's forestation range
  realm    F family, Y yuku, A alatyr, R retlaytiland, V venz, . nobody
All image coordinates below are pixels of the 1300x945 source."""
import heapq, json
from pathlib import Path
from collections import Counter, deque
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent / 'scenarios' / 'elental'
W, H = 77, 65
img = Image.open(ROOT / 'source.jpg').convert('RGB')
IW, IH = img.size
raw = img.filter(ImageFilter.MedianFilter(3)).load()
soft = img.filter(ImageFilter.MedianFilter(9)).load()

def is_water(x, y):
    r, g, b = raw[x, y]
    return b > r + 15 and b >= g - 4

water = [[is_water(x, y) for x in range(IW)] for y in range(IH)]

def mask(lines=(), polys=()):
    m = Image.new('1', (IW, IH), 0); d = ImageDraw.Draw(m)
    for pts, width in lines:
        d.line(pts, fill=1, width=width)
        for x, y in pts: d.ellipse([x - width / 2, y - width / 2, x + width / 2, y + width / 2], fill=1)
    for p in polys: d.polygon(p, fill=1)
    return m.load()

# relief, traced by hand: the textured ridges of the source
MOUNTAIN = mask(lines=[
    ([(686, 292), (692, 350), (722, 400), (752, 440), (766, 495), (778, 540), (810, 578)], 24),   # Elental central range
    ([(528, 385), (495, 415), (458, 440)], 20),                                                  # Elental north-west ridge
    ([(345, 368), (362, 405)], 18), ([(358, 450), (345, 505)], 16),                              # west coast
    ([(330, 545), (298, 590), (277, 640), (290, 672), (340, 690), (385, 712), (408, 742)], 22),  # south-west coast
    ([(912, 310), (948, 330), (982, 355)], 20),                                                  # north-east ridge
    ([(742, 165), (762, 140)], 12), ([(1092, 320), (1108, 340)], 14), ([(548, 800), (572, 805)], 16),
])
LAVA_RIM = mask(polys=[[(918, 368), (996, 382), (992, 420), (972, 495), (948, 502), (912, 488), (906, 440)]])
LAVA = mask(polys=[[(930, 384), (992, 378), (990, 396), (968, 402), (950, 488), (936, 486), (922, 462), (942, 405)]])
DESERT = mask(polys=[[(412, 270), (445, 272), (495, 345), (462, 352)], [(1150, 240), (1240, 230), (1240, 560), (1100, 560), (1140, 440), (1190, 400)]])

# narrow arms of the sea that a majority vote would close (designer: rivers joined to the ocean are Sea)
CHANNELS = [
    [(620, 718), (660, 728), (690, 736), (708, 727), (726, 718), (750, 712), (778, 700)],            # the strait between Elental and Alatyr
    [(697, 673), (709, 685), (705, 700), (708, 727)],                                                   # southern river of Elental
    [(694, 262), (708, 300), (716, 345), (745, 362), (772, 385), (796, 402), (800, 425), (818, 445)],   # north-east river
    [(772, 385), (806, 384)],
    [(772, 275), (775, 310), (800, 335), (822, 352), (845, 355), (866, 340)],                           # north-east sound
    [(424, 268), (436, 292), (452, 318), (466, 345)],                                                   # north-west inlet
    [(445, 742), (468, 690), (472, 640), (500, 600), (535, 578), (560, 555), (580, 500), (620, 465), (660, 440), (694, 436)],  # the great central river
]
# closed waters: traced so that small ones survive the vote
LAKES = [(415, 401), (385, 575), (400, 575), (370, 600), (517, 520), (905, 606), (872, 453), (511, 326), (150, 499), (1165, 514)]

def centre(c, r):   # same raw-cell -> hex space mapping as worldgen/terrain.js sampleHexes, inverted
    return ((c + 0.5 + 0.5 * (r & 1)) / (W + 0.5) * IW, (0.5 + r * 0.866) / (H * 0.866 + 0.134) * IH)

def nearest(x, y):
    px, py = x / IW * (W + 0.5), y / IH * (H * 0.866 + 0.134)
    r0 = round((py - 0.5) / 0.866); best = None
    for r in range(max(0, r0 - 1), min(H - 1, r0 + 1) + 1):
        c0 = round(px - 0.5 - 0.5 * (r & 1))
        for c in range(max(0, c0 - 1), min(W - 1, c0 + 1) + 1):
            d = (px - (c + 0.5 + 0.5 * (r & 1))) ** 2 + (py - (0.5 + r * 0.866)) ** 2
            if best is None or d < best[0]: best = (d, c, r)
    return best[1], best[2]

pixels = {(c, r): [] for r in range(H) for c in range(W)}
for y in range(IH):
    for x in range(IW): pixels[nearest(x, y)].append((x, y))

def classify(x, y):
    if LAVA[x, y]: return 'D'
    if LAVA_RIM[x, y] or MOUNTAIN[x, y]: return 'M'
    r, g, b = soft[x, y]
    if r > 172 and r > g + 6: return 'D' if DESERT[x, y] else 'S'
    if g < (133 if y < 470 else 128): return 'T' if y < 470 else 'J'
    if b > 108 and g >= r + 2 and r < 166: return 'W'
    if r >= g + 3 and r < 176: return 'H'
    return 'G'

def neighbours(c, r):
    odd = [(1, 0), (1, -1), (0, -1), (-1, 0), (0, 1), (1, 1)]
    even = [(1, 0), (0, -1), (-1, -1), (-1, 0), (-1, 1), (0, 1)]
    for dc, dr in (odd if r & 1 else even):
        if 0 <= c + dc < W and 0 <= r + dr < H: yield c + dc, r + dr

terr, forest = {}, {}
y_of = lambda k: centre(*k)[1]   # the thin northern archipelago keeps more of its land
for k, px in pixels.items():
    wet = sum(water[y][x] for x, y in px) / len(px)
    land = [(x, y) for x, y in px if not water[y][x]]
    if wet > (0.62 if y_of(k) < 215 else 0.52) or not land: terr[k] = '~'; forest[k] = 0; continue
    terr[k] = Counter(classify(x, y) for x, y in land).most_common(1)[0][0]
    g = sum(soft[x, y][1] for x, y in land) / len(land)
    forest[k] = max(0, min(9, round((166 - g) / 5)))

def put_water(k): terr[k] = '~'; forest[k] = 0

for line in CHANNELS:
    path = []
    for (ax, ay), (bx, by) in zip(line, line[1:]):
        n = max(abs(bx - ax), abs(by - ay))
        for i in range(n + 1):
            k = nearest(round(ax + (bx - ax) * i / n), round(ay + (by - ay) * i / n))
            if not path or path[-1] != k: path.append(k)
    for k in path: put_water(k)
for x, y in LAKES: put_water(nearest(x, y))

# a water body the vote cut off although its pixels reach the ocean is reopened along the wettest path (rivers and fjords are Sea)
ocean = [[False] * IW for _ in range(IH)]
q = deque([(0, 0)]); ocean[0][0] = True
while q:
    x, y = q.popleft()
    for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
        if 0 <= nx < IW and 0 <= ny < IH and water[ny][nx] and not ocean[ny][nx]: ocean[ny][nx] = True; q.append((nx, ny))
share = {k: sum(ocean[y][x] for x, y in px) / len(px) for k, px in pixels.items()}

def bodies():
    seen = set()
    for k in terr:
        if terr[k] != '~' or k in seen: continue
        comp = [k]; seen.add(k); edge = False
        for c, r in comp:
            edge |= c in (0, W - 1) or r in (0, H - 1)
            for n in neighbours(c, r):
                if terr[n] == '~' and n not in seen: seen.add(n); comp.append(n)
        yield comp, edge

for comp, edge in list(bodies()):
    wet = [k for k in comp if share[k] > 0.15]
    if edge or len(wet) * 2 < len(comp): continue
    best, prev, heap = {k: 0 for k in comp}, {}, [(0, k) for k in comp]
    heapq.heapify(heap)
    main = set(next(c for c, e in bodies() if e))
    while heap:
        d, k = heapq.heappop(heap)
        if k in main:
            while k in prev: put_water(k); k = prev[k]
            break
        for n in neighbours(*k):
            nd = d + 0.05 + (1 - share[n]) ** 3 * 4
            if nd < best.get(n, 1e9): best[n] = nd; prev[n] = k; heapq.heappush(heap, (nd, n))

# realms: each named group of islands is one box of the source; a land hex takes the box its centre falls in
REALMS = {
    'F': [[(420, 60), (975, 60), (975, 215), (420, 215)]],
    'Y': [[(1030, 215), (1240, 215), (1240, 560), (1030, 560)]],
    'R': [[(85, 375), (260, 375), (260, 590), (85, 590)]],
    'A': [[(505, 768), (530, 720), (600, 722), (660, 735), (722, 726), (770, 710), (875, 700), (875, 885), (505, 885)]],
    'V': [[(270, 222), (1000, 222), (1000, 715), (870, 715), (772, 700), (700, 722), (640, 712), (540, 712), (500, 752), (440, 768), (255, 690), (270, 222)]],
}
realm_masks = {k: mask(polys=v) for k, v in REALMS.items()}
realm = {}
for (c, r), t in terr.items():
    x, y = centre(c, r); x, y = min(IW - 1, int(x)), min(IH - 1, int(y))
    realm[(c, r)] = '.' if t == '~' else next((k for k, m in realm_masks.items() if m[x, y]), '.')

rows = lambda d: [''.join(str(d[(c, r)]) for c in range(W)) for r in range(H)]
out = {'grid': {'w': W, 'h': H}, 'source': 'source.jpg', 'terrain': rows(terr), 'forest': rows(forest), 'realm': rows(realm)}
(ROOT / 'map.trace.json').write_text(json.dumps(out, indent=1) + '\n')

# preview (not part of the package)
import math, sys
if len(sys.argv) > 1:
    COL = dict(M='#8d8d8d', H='#b59b6a', D='#e3cf8f', S='#c9c27a', G='#8fbf6a', W='#6fa88f', J='#3f8f4f', A='#e8f0f4', T='#5f7f5f')
    lake = set()
    for comp, edge in bodies():
        if not edge: lake.update(comp); print('lake', len(comp), [round(v) for v in centre(*comp[0])])
    s = 11; wd = math.sqrt(3) * s
    pv = Image.new('RGB', (int(wd * (W + .5)) + 2, int(s * (1.5 * H + .5)) + 2), '#3a6ea5'); d = ImageDraw.Draw(pv)
    for (c, r), t in terr.items():
        cx, cy = wd * (c + .5 * (r & 1)) + wd / 2 + 1, s * 1.5 * r + s + 1
        col = ('#8fd0ff' if (c, r) in lake else '#3a6ea5') if t == '~' else COL[t]
        d.polygon([(cx + s * math.cos(math.radians(60 * i - 30)), cy + s * math.sin(math.radians(60 * i - 30))) for i in range(6)], fill=col, outline='#2f4858')
    pv.save(sys.argv[1])
print(Counter(terr.values()), Counter(realm.values()))

# report: land masses and the realms each one holds (two continents fused by the vote would show here)
seen = set()
for k in terr:
    if terr[k] == '~' or k in seen: continue
    comp = [k]; seen.add(k)
    for c, r in comp:
        for n in neighbours(c, r):
            if terr[n] != '~' and n not in seen: seen.add(n); comp.append(n)
    if len(comp) > 8: print('landmass', len(comp), dict(Counter(realm[j] for j in comp)))
