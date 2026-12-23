// The traced map (worldgen/imagemap.js, worldgen/elental.js): grid size, water kinds, continents and their Countries.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { terrainFromTrace } from '../src/worldgen/imagemap.js'
import { assembleElental } from '../src/worldgen/elental.js'
import { neighbors, provId } from '../src/modules/worldmap/hex.js'

const trace = JSON.parse(readFileSync(new URL('../scenarios/elental/map.trace.json', import.meta.url)))
const P = terrainFromTrace(trace).terrain.provinces, { w, h } = trace.grid
const landmasses = () => { const seen = new Set(), out = []
  for (const [id, p] of Object.entries(P)) { if (p.terrain === 'Sea' || seen.has(id)) continue; const q = [id]; seen.add(id)
    for (const c of q) for (const n of neighbors(P[c].x, P[c].y, w, h)) { const k = provId(n.x, n.y); if (P[k].terrain !== 'Sea' && !seen.has(k)) { seen.add(k); q.push(k) } }
    out.push(q) }
  return out }

test('traced map: every hex is a province, 700 of them playable', () => { assert.equal(Object.keys(P).length, w * h); assert.equal(Object.values(P).filter(p => p.terrain !== 'Sea').length, 700) })
test('traced map: each continent holds only its own terrains, in the kb counts', () => {
  const { realm } = terrainFromTrace(trace), got = {}
  for (const [id, p] of Object.entries(P)) if (realm[id]) { got[realm[id]] ??= {}; got[realm[id]][p.terrain] = (got[realm[id]][p.terrain] ?? 0) + 1 }
  assert.deepEqual(got, {
    family: { Grassland: 31, Hill: 8, Taiga: 5, Jungle: 3, Mountain: 2, Arctic: 1 },
    yuku: { Steppe: 17, Desert: 16, Grassland: 10, Hill: 8, Jungle: 4 },
    alatyr: { Grassland: 22, Steppe: 14, Taiga: 11, Hill: 7, Wetland: 6, Mountain: 2 },
    retlaytiland: { Grassland: 11, Wetland: 7, Hill: 4, Jungle: 3, Taiga: 3 },
    venz: { Grassland: 245, Hill: 80, Mountain: 45, Wetland: 35, Jungle: 30, Steppe: 22, Taiga: 16, Desert: 10, Arctic: 4 } }) })
test('traced map: Kardiac is a one-hex Arctic island of Family, one Sea hex away', () => {
  const { realm } = terrainFromTrace(trace), m = landmasses().filter(c => c.length === 1 && P[c[0]].terrain === 'Arctic' && realm[c[0]] === 'family')
  assert.equal(m.length, 1)
  const near = p => neighbors(p.x, p.y, w, h).map(n => provId(n.x, n.y))
  assert.ok(near(P[m[0][0]]).some(a => near(P[a]).some(b => b !== m[0][0] && realm[b] === 'family'))) })
test('traced map: the grid edge is sea; closed waters are lakes', () => {
  for (const p of Object.values(P)) if (p.x === 0 || p.y === 0 || p.x === w - 1 || p.y === h - 1) assert.equal(p.waterBody, 'sea')
  assert.ok(Object.values(P).some(p => p.waterBody === 'lake')) })
test('traced map: no landmass holds two realms', () => {
  const { realm } = terrainFromTrace(trace)
  for (const m of landmasses()) assert.ok(new Set(m.map(id => realm[id]).filter(Boolean)).size <= 1) })
test('traced map: each Country owns exactly its realm and has its capital there', () => {
  const { docs, report } = assembleElental(trace), { realm } = terrainFromTrace(trace)
  assert.ok(report.pass)
  for (const [id, p] of Object.entries(docs.world.provinces)) assert.equal(p.owner, realm[id] ?? null)
  for (const [cid, c] of Object.entries(report.countries)) assert.equal(realm[c.capital], cid) })
