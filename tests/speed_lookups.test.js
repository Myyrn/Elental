import test from 'node:test'
import assert from 'node:assert/strict'
import { cellsOfCountry } from '../src/modules/worldmap/regions.js'
import { still, once } from '../src/kernel/still.js'

test('cells by Country: state order, dropped with the cache', () => {
  const owners = { r1: 'a', r2: 'b' }, cells = { x: { region: 'r1' }, y: { region: 'r2' }, z: { region: 'r1' } }
  const ctx = { bump() {}, state: { polity: { cells } }, derive: { worldmap: { regionOwner: r => owners[r] } } }
  assert.deepEqual(cellsOfCountry(ctx, 'a').map(([k]) => k), ['x', 'z'])
  assert.deepEqual(cellsOfCountry(ctx, 'nobody'), [])
  owners.r2 = 'a'; ctx._byCountry = null
  assert.deepEqual(cellsOfCountry(ctx, 'a').map(([k]) => k), ['x', 'y', 'z']) })

test('once shares a value only inside a still pass', () => {
  const ctx = {}; let n = 0
  const get = () => once(ctx, 'k', () => ++n)
  assert.equal(get(), 1); assert.equal(get(), 2)
  still(ctx, () => { assert.equal(get(), 3); assert.equal(get(), 3) })
  assert.equal(get(), 4) })
