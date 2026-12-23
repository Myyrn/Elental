// Map viewport maths, the 50-cell scope tree, Pressure(Country) and the annexation form.
import test from 'node:test'
import assert from 'node:assert/strict'
import { geometry } from '../src/ui/hexmap.js'
import { limits, fit, toMap, zoomAt, panBy, nearestHex } from '../src/ui/mapview.js'
import { pressure } from '../src/modules/polity/derive.js'
import { readouts } from '../src/client/readouts.js'
import { buildOrder } from '../src/ui/forms.js'

const g = geometry({ w: 77, h: 65 }), v = { w: 800, h: 600 }, near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ~ ${b}`)

test('zoom runs from the whole map to one hex filling the viewport', () => {
  const { min, max } = limits(g, v)
  assert.ok(g.W * min <= v.w + 1e-9 && g.H * min <= v.h + 1e-9)
  near(2 * g.s * max, v.h)
  assert.deepEqual(fit(null, g, v), { scale: min, cx: g.W / 2, cy: g.H / 2 })
  assert.equal(zoomAt(null, g, v, 1e9, 10, 10).scale, max)
  assert.equal(zoomAt(null, g, v, 1e-9, 10, 10).scale, min)
})
test('the point under the cursor stays put, and panning cannot lose the map', () => {
  const a = fit({ scale: 2, cx: g.W / 2, cy: g.H / 2 }, g, v), b = zoomAt(a, g, v, 1.5, 100, 500)
  const p = toMap(a, v, 100, 500), q = toMap(b, v, 100, 500); near(p[0], q[0]); near(p[1], q[1])
  const c = panBy(a, g, v, 1e9, 1e9); near(toMap(c, v, 0, 0)[0], 0); near(toMap(c, v, 0, 0)[1], 0)
})
test('a click finds the hex under it, and nothing beside the map', () => {
  const hexes = [{ x: 3, y: 4 }, { x: 4, y: 4 }], [x, y] = g.ctr(3, 4)
  assert.equal(nearestHex(g, hexes, x + 2, y - 2), hexes[0]); assert.equal(nearestHex(g, hexes, -100, -100), null)
})
test('scope tree: only the biggest cells decide which groups show; group values keep every cell', () => {
  const cells = Object.fromEntries(Array.from({ length: 60 }, (_, i) => { const key = `n|e|r${String(i).padStart(2, '0')}`; return [key, { key, nation: i < 55 ? 'n' : 'm', estate: 'e', region: `r${i}`, population: 100 - i, wealth: 0, grievance: {} }] }))
  const ctx = { state: { polity: { cells } }, derive: { worldmap: { regionOwner: () => 'x' } } }
  const t = readouts.scopeTree(null, ctx, { country: 'x', order: ['nation', 'estate', 'region'], top: 50 })
  assert.deepEqual(t.cells, { shown: 50, all: 60 })
  assert.deepEqual(t.tree.map(n => n.key), ['n'])
  assert.equal(t.tree[0].value, cells && Object.values(cells).filter(c => c.nation === 'n').reduce((s, c) => s + c.population, 0))
  assert.equal(t.tree[0].children[0].children.length, 50)
  assert.equal(readouts.scopeTree(null, ctx, { country: 'x' }).cells.shown, 60)
})
test('annexation has a form', () => {
  assert.deepEqual(buildOrder('annexProvince', { province: 'p:1,1' }, { me: 'x' }).order.params, { province: 'p:1,1' })
  assert.ok(buildOrder('annexProvince', { province: '' }, { me: 'x' }).error)
})
test('Pressure is severity x Population x Weight, with the mean severity beside it', () => {
  const cells = { 'n|e|a': { population: 10, grievance: { subsistence: 0.5, security: 0.1 } }, 'n|e|b': { population: 20, grievance: {} } }
  const ctx = { state: { polity: { cells } }, derive: { worldmap: { regionOwner: () => 'x' }, polity: { weight: () => 2 } } }, p = pressure(ctx, 'x')
  near(p.total, 12); near(p.mean, 0.2); assert.deepEqual(pressure(ctx, 'y'), { total: 0, mean: 0 })
})
