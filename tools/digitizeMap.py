#!/usr/bin/env python3
"""tools/digitizeMap.py — traces scenarios/elental/source.jpg into scenarios/elental/map.trace.json (spec worldgen__spec.md, "Traced maps").
Usage: python3 tools/digitizeMap.py   (needs Pillow). The output is three 45-row text grids, meant to be hand-editable:
  terrain  M mountain, H hill, D desert, S steppe, G grassland, W wetland, J jungle, A arctic, T taiga, ~ water
  forest   0-9, position inside the terrain's forestation range
  realm    F family, Y yuku, A alatyr, R retlaytiland, V venz, . nobody
All image coordinates below are pixels of the 1300x945 source."""
import json
from pathlib import Path
from collections import Counter, deque
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent / 'scenarios' / 'elental'
W, H = 53, 45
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

def neighbours(c, r):
    odd = [(1, 0), (1, -1), (0, -1), (-1, 0), (0, 1), (1, 1)]
    even = [(1, 0), (0, -1), (-1, -1), (-1, 0), (-1, 1), (0, 1)]
    for dc, dr in (odd if r & 1 else even):
        if 0 <= c + dc < W and 0 <= r + dr < H: yield c + dc, r + dr

# realms: each named group of islands is one box of the source; a hex takes the box its centre falls in
REALMS = {
    'F': [[(420, 60), (975, 60), (975, 215), (420, 215)]],
    'Y': [[(1030, 215), (1240, 215), (1240, 560), (1030, 560)]],
    'R': [[(85, 375), (260, 375), (260, 590), (85, 590)]],
    'A': [[(505, 768), (530, 720), (600, 722), (660, 735), (722, 726), (770, 710), (875, 700), (875, 885), (505, 885)]],
    'V': [[(270, 222), (1000, 222), (1000, 715), (870, 715), (772, 700), (700, 722), (640, 712), (540, 712), (500, 752), (440, 768), (255, 690), (270, 222)]],
}
realm_masks = {k: mask(polys=v) for k, v in REALMS.items()}
def box(k):
    x, y = centre(*k); x, y = min(IW - 1, int(x)), min(IH - 1, int(y))
    return next((n for n, m in realm_masks.items() if m[x, y]), '.')
zone = {k: box(k) for k in pixels}

# what the source says about each hex: land share and, over its land pixels, colour and hand-traced masks
info = {}
for k, px in pixels.items():
    land = [(x, y) for x, y in px if not water[y][x]] or px
    n = len(land); r, g, b = (sum(soft[x, y][i] for x, y in land) / n for i in range(3))
    info[k] = dict(land=sum(not water[y][x] for x, y in px) / len(px), r=r, g=g, b=b, y=centre(*k)[1], x=centre(*k)[0],
                   mount=sum(bool(MOUNTAIN[x, y] or LAVA_RIM[x, y]) for x, y in land) / n,
                   dry=sum(bool(LAVA[x, y] or DESERT[x, y]) for x, y in land) / n)

def path_of(line):
    path = []
    for (ax, ay), (bx, by) in zip(line, line[1:]):
        n = max(abs(bx - ax), abs(by - ay))
        for i in range(n + 1):
            k = nearest(round(ax + (bx - ax) * i / n), round(ay + (by - ay) * i / n))
            if not path or path[-1] != k: path.append(k)
    return path
strait = set(path_of(CHANNELS[0]))                                  # open sea between Elental and Alatyr
rivers = {k for line in CHANNELS[1:] for k in path_of(line)} - strait   # inner sea-rivers
lakes = {nearest(x, y) for x, y in LAKES}
edge = lambda k: k[0] in (0, W - 1) or k[1] in (0, H - 1)

# 700 playable hexes (kb "Elental scenario map"): each continent takes its quota of the landiest hexes; two realms never touch
QUOTA = {'F': 49, 'Y': 55, 'A': 62, 'R': 28, 'V': 487, '.': 18}
taken = {}
for k in sorted(pixels, key=lambda k: (-info[k]['land'], k[1], k[0])):
    z = zone[k]
    if k in strait or k in rivers or k in lakes or edge(k) or sum(v == z for v in taken.values()) >= QUOTA[z]: continue
    if any(taken.get(n, z) != z for n in neighbours(*k)): continue
    taken[k] = z
assert Counter(taken.values()) == Counter(QUOTA), Counter(taken.values())

# Kardiac: one hex of Family's, two steps north-west of the archipelago, sea all round
fam = [k for k, z in taken.items() if z == 'F']
def ring(k, d):
    seen, front = {k}, [k]
    for _ in range(d):
        front = [n for c in front for n in neighbours(*c) if n not in seen and not seen.add(n)]
    return front
spots = [s2 for f in fam for s2 in ring(f, 2) if not edge(s2) and s2 not in lakes and centre(*s2)[0] < centre(*f)[0] and s2[1] < f[1]
         and s2 not in taken and all(n not in taken for n in neighbours(*s2))]
kardiac = min(spots, key=lambda k: (centre(*k)[0] + centre(*k)[1], k))
taken[kardiac] = 'F'

# every water hex that cannot reach the grid edge is a lake
open_sea, q = set(k for k in pixels if edge(k)), deque(k for k in pixels if edge(k))
while q:
    for n in neighbours(*q.popleft()):
        if n not in taken and n not in lakes and n not in open_sea: open_sea.add(n); q.append(n)

def ocean_coast(k): ns = list(neighbours(*k)); return any(n in open_sea and n not in rivers for n in ns) and not any(n in rivers for n in ns)
def wet_side(k): return any(n not in taken for n in neighbours(*k))

terr = {k: '~' for k in pixels}
def free(z): return [k for k, v in taken.items() if v == z and terr[k] == '~' and k != kardiac]

def grow(z, code, count, score, blob, ok=lambda k: True, apart=True):
    """places `count` hexes of `code` in contiguous blobs of up to `blob`, best score first"""
    left = count
    while left > 0:
        pool = [k for k in free(z) if ok(k)]
        if apart and any(all(terr[n] != code for n in neighbours(*k)) for k in pool):
            pool = [k for k in pool if all(terr[n] != code for n in neighbours(*k))]
        assert pool, (z, code, left)
        cur = [max(pool, key=lambda k: (score(k), k))]; terr[cur[0]] = code
        while len(cur) < min(blob, left):
            nxt = {n for c in cur for n in neighbours(*c) if taken.get(n) == z and terr[n] == '~' and n != kardiac and ok(n)}
            if not nxt: break
            k = max(nxt, key=lambda k: (score(k), k)); terr[k] = code; cur.append(k)
        left -= len(cur)

I = info
dark = lambda k: -I[k]['g']
red = lambda k: I[k]['r'] - I[k]['g']
north = lambda k: -I[k]['y'] - I[k]['g'] / 10
south = lambda k: I[k]['y'] - I[k]['g'] / 10
mountain = lambda k: I[k]['mount'] * 100 + red(k) / 10
damp = lambda k: wet_side(k) * 30 + I[k]['b'] - I[k]['r'] / 2
def hill(k): return sum(terr[n] == 'M' for n in neighbours(*k)) * 20 + I[k]['mount'] * 30 + red(k)

terr[kardiac] = 'A'
# Family: a single small jungle in the north of the archipelago
grow('F', 'J', 3, north, 3)
grow('F', 'M', 2, mountain, 1); grow('F', 'T', 5, dark, 3); grow('F', 'H', 8, hill, 3)
# Yuku: arid; jungle on the coast only
grow('Y', 'J', 4, south, 2, ocean_coast)
grow('Y', 'D', 16, lambda k: I[k]['dry'] * 100 + I[k]['x'] / 20, 8); grow('Y', 'S', 17, red, 9); grow('Y', 'H', 8, hill, 3)
# Alatyr
grow('A', 'M', 2, mountain, 1); grow('A', 'T', 11, dark, 6); grow('A', 'S', 14, red, 7); grow('A', 'W', 6, damp, 3); grow('A', 'H', 7, hill, 3)
# Retlaytiland: taiga in the north
grow('R', 'T', 3, north, 3); grow('R', 'J', 3, south, 3); grow('R', 'W', 7, damp, 4); grow('R', 'H', 4, hill, 2)
# Elental
grow('V', 'M', 45, mountain, 16, apart=False)
# cold pockets: four spread clusters of 4 taiga around one arctic hex
centres = []
def far(k, ks): return min((abs(I[k]['x'] - I[c]['x']) + abs(I[k]['y'] - I[c]['y']) for c in ks), default=1e4)
def roomy(k): return taken[k] == 'V' and terr[k] == '~' and all(taken.get(n) == 'V' and terr[n] == '~' for n in neighbours(*k))
for _ in range(4):
    c = max((k for k in free('V') if roomy(k) and far(k, centres) > 120), key=lambda k: (dark(k) - I[k]['y'] / 8 + min(far(k, centres), 300) / 10, k))
    centres.append(c); terr[c] = 'A'
    for n in sorted(neighbours(*c), key=lambda n: (-dark(n), n))[:4]: terr[n] = 'T'
# small deserts of 2-3 hexes around the lava field
for size in (3, 3, 2, 2): grow('V', 'D', size, lambda k: I[k]['dry'] * 100 + red(k), size)
grow('V', 'J', 30, south, 8, ocean_coast, apart=False)
grow('V', 'S', 22, red, 11); grow('V', 'W', 35, damp, 7); grow('V', 'H', 80, hill, 8, apart=False)
for k, z in taken.items():
    if terr[k] == '~': terr[k] = 'G'

forest = {k: max(0, min(9, round((166 - I[k]['g']) / 5))) if k in taken else 0 for k in pixels}
realm = {k: taken.get(k, '.') for k in pixels}

rows = lambda d: [''.join(str(d[(c, r)]) for c in range(W)) for r in range(H)]
out = {'grid': {'w': W, 'h': H}, 'source': 'source.jpg', 'terrain': rows(terr), 'forest': rows(forest), 'realm': rows(realm)}
(ROOT / 'map.trace.json').write_text(json.dumps(out, indent=1) + '\n')

# preview (not part of the package)
import math, sys
if len(sys.argv) > 1:
    COL = dict(M='#8d8d8d', H='#b59b6a', D='#e3cf8f', S='#c9c27a', G='#8fbf6a', W='#6fa88f', J='#3f8f4f', A='#e8f0f4', T='#5f7f5f')
    lake = {k for k in pixels if k not in taken and k not in open_sea}
    s = 11; wd = math.sqrt(3) * s
    pv = Image.new('RGB', (int(wd * (W + .5)) + 2, int(s * (1.5 * H + .5)) + 2), '#3a6ea5'); d = ImageDraw.Draw(pv)
    for (c, r), t in terr.items():
        cx, cy = wd * (c + .5 * (r & 1)) + wd / 2 + 1, s * 1.5 * r + s + 1
        col = ('#8fd0ff' if (c, r) in lake else '#3a6ea5') if t == '~' else COL[t]
        d.polygon([(cx + s * math.cos(math.radians(60 * i - 30)), cy + s * math.sin(math.radians(60 * i - 30))) for i in range(6)], fill=col, outline='#2f4858')
    pv.save(sys.argv[1])
for z in QUOTA: print(z, sum(v == z for v in taken.values()), dict(Counter(terr[k] for k, v in taken.items() if v == z)))
print('playable', len(taken), 'lakes', W * H - len(taken) - len(open_sea), 'kardiac', kardiac)

# report: land masses and the realms each one holds (two continents fused by the vote would show here)
seen = set()
for k in terr:
    if terr[k] == '~' or k in seen: continue
    comp = [k]; seen.add(k)
    for c, r in comp:
        for n in neighbours(c, r):
            if terr[n] != '~' and n not in seen: seen.add(n); comp.append(n)
    if len(comp) > 8: print('landmass', len(comp), dict(Counter(realm[j] for j in comp)))
