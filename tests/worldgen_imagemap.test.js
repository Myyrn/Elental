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

test('traced map: every hex is a province, about 5000', () => { assert.equal(Object.keys(P).length, w * h); assert.equal(w * h, 5005) })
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
