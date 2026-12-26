import test from 'node:test'
import assert from 'node:assert/strict'
import { cellsOfCountry } from '../src/modules/worldmap/regions.js'
import { still, once } from '../src/kernel/still.js'
import { makeMemo } from '../src/kernel/derive.js'
import { nationShare } from '../src/modules/countries/standing.js'
import { steady } from '../src/modules/economics/derive.js'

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

test('derive memo: two string arguments never share an entry, and bump clears them', () => {
  const memo = makeMemo(); let n = 0
  const f = memo.fn('f', (a, b) => `${a}|${b}|${++n}`)
  assert.equal(f('a', 'b'), 'a|b|1'); assert.equal(f('a', 'b'), 'a|b|1'); assert.equal(f('b', 'a'), 'b|a|2')
  memo.bump(); assert.equal(f('a', 'b'), 'a|b|3') })

test('Nation share: the same inside a steady pass as outside', () => {
  const ctx = { state: { polity: { cells: {} }, world: { provinces: { p: { owner: 'a' }, q: { owner: 'b' } } }, nations: { presence: { p: { n: 3 }, q: { n: 1, m: 2 } } } } }
  const all = () => ['n', 'm', 'x'].flatMap(x => ['a', 'b'].map(c => nationShare(ctx, x, c)))
  assert.deepEqual(steady(ctx, all), all()); assert.deepEqual(all(), [0.75, 0.25, 0, 1, 0, 0]) })
