// worldgen/imagemap.js — a traced map as the terrain stage (spec worldgen__spec.md, "Traced maps").
// `trace` is scenarios/<id>/map.trace.json: hand-editable rows of terrain, forestation and realm codes, one character per hex (written by tools/digitizeMap.py).
// The result has the shape of generateTerrain(), so assembleAlpha({ terrain, realm }) runs the later stages on it unchanged.
import { buildProvinces, DEFAULTS } from './terrain.js'
import { provId } from '../modules/worldmap/hex.js'

export const CODES = { M: 'Mountain', H: 'Hill', D: 'Desert', S: 'Steppe', G: 'Grassland', W: 'Wetland', J: 'Jungle', A: 'Arctic', T: 'Taiga', '~': 'Sea' }
export const REALM_CODES = { F: 'family', Y: 'yuku', A: 'alatyr', R: 'retlaytiland', V: 'venz' }

export function terrainFromTrace(trace, seed = 1) {
  const { w, h } = trace.grid
  for (const k of ['terrain', 'forest', 'realm']) if (trace[k]?.length !== h || trace[k].some(r => r.length !== w)) throw new Error(`terrainFromTrace: '${k}' must be ${h} rows of ${w} characters`)
  const hexes = trace.terrain.flatMap((row, y) => [...row].map((c, x) => { if (!CODES[c]) throw new Error(`terrainFromTrace: unknown terrain code '${c}' at ${x},${y}`); return CODES[c] }))
  // no carved lakes; EVERY water body cut off from the grid edge is a lake, whatever its size (arms of the sea are traced connected to the ocean)
  const P = { ...DEFAULTS, grid: { ...DEFAULTS.grid, w, h }, lakes: { count: 0, maxSize: 1 }, lakeMaxHexes: Infinity }
  const out = buildProvinces(seed, hexes, P), realm = {}
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const id = provId(x, y), p = out.provinces[id]; if (p.terrain === 'Sea') continue
    const [lo, hi] = P.forest[p.terrain]; p.forestation = Math.round(lo + (hi - lo) * Number(trace.forest[y][x]) / 9)
    if (REALM_CODES[trace.realm[y][x]]) realm[id] = REALM_CODES[trace.realm[y][x]]
  }
  return { terrain: { params: P, ...out }, realm }
}
