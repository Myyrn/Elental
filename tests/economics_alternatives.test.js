import test from 'node:test'
import assert from 'node:assert/strict'
import { buyAlternatives } from '../src/modules/economics/step.js'

// one zone of one province, two buyers; Lumber is cheap but scarce, Coal dearer and plentiful
const world = (stock, cash = 100) => {
  const cells = { a: { cash, purchases: 0 }, b: { cash, purchases: 0 } }
  const ctx = { state: { polity: { cells }, economy: { warehouses: { p: { stock: { ...stock } } } } } }
  return { ctx, zs: { z: ['p'] }, stock: ctx.state.economy.warehouses.p.stock, wants: [{ k: 'a', need: 10, ik: 0 }, { k: 'b', need: 10, ik: 2 }] }
}
const price = g => ({ Lumber: 1, Coal: 2 })[g], near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} vs ${b}`)

test('alternatives: what a sold-out cheap alternative leaves unmet goes to the next one', () => {
  const { ctx, zs, stock, wants } = world({ Lumber: 6, Coal: 100 })
  buyAlternatives(ctx, zs, 'z', { any: ['Coal', 'Lumber'] }, wants, price, null)
  near(wants[0].bought, 10); near(wants[1].bought, 8)
  near(stock.Lumber, 0); near(stock.Coal, 100 - (18 - 6))
})
test('alternatives: cash limits a buyer, a short stock is shared pro rata, armies keep their claim', () => {
  const poor = world({ Lumber: 100 }, 4); buyAlternatives(poor.ctx, poor.zs, 'z', { any: ['Lumber'] }, poor.wants, price, null)
  near(poor.wants[0].bought, 4); near(poor.wants[1].bought, 4)
  const short = world({ Lumber: 9 }); buyAlternatives(short.ctx, short.zs, 'z', { any: ['Lumber'] }, short.wants, price, { Lumber: 9 })
  near(short.wants[0].bought, 10 * 9 / 27); near(short.stock.Lumber, 9 - 18 * 9 / 27)
})

import { spreadDemand } from '../src/modules/economics/step.js'
test('demand booking: stock first, cheapest first; the rest on the cheapest alternative that can be produced', () => {
  const goods = { Coal: { baseValue: 0.8 }, Lumber: { baseValue: 1.2, recipe: {} } }, item = { any: ['Coal', 'Lumber'] }
  const at = stock => ({ ruleset: { goods }, state: { economy: { warehouses: { p: { stock } } } } })
  const book = (stock, q) => spreadDemand(at(stock), { z: ['p'] }, 'z', item, q).map(([g, n]) => [g, Math.round(n)])
  assert.deepEqual(book({}, 10), [['Lumber', 10]])                                  // Coal cannot be made to order
  assert.deepEqual(book({ Coal: 4, Lumber: 3 }, 10), [['Coal', 4], ['Lumber', 3], ['Lumber', 3]])
  assert.deepEqual(book({ Coal: 20 }, 10), [['Coal', 10]])
})
