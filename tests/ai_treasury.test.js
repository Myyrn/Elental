// AI Governments' treasury and border acts (ai/aiTreasury.js, kb ai_econ_politics Rules 15–18). WRITTEN 2026-12-19. Fake ctx.
import test from 'node:test'
import assert from 'node:assert/strict'
import { aiTreasuryOrders } from '../src/modules/ai/aiTreasury.js'
const mk = ({ ledger = 1000, upkeepFraction = 0, dial = { entries: [] }, stock = 0, border, war = false, turn = 5, owed = 0 } = {}) => ({
  ruleset: { aiPolity: { enabled: true }, tuning: {}, goods: { Bread: {} } }, registry: { get: () => ({ validate: () => ({ ok: true }) }) },
  state: { meta: { turn }, countries: { A: {}, B: {}, P: { isPlayer: true } }, war: { wars: war ? [{ id: 'w', a: 'A', b: 'B', active: true }] : [], blocs: {} },
    world: { provinces: { p: { owner: 'A', population: 100 }, q: { owner: 'A', population: 10 } } },
    economy: { warehouses: { p: { capacity: 100, stock: { Bread: stock } }, q: { capacity: 100, stock: {} } }, obligations: owed ? [{ debtor: 'gov:A', principal: owed }] : [] },
    admin: { governments: { A: { ledger, upkeepFraction, spendingDial: dial, borderPolicy: border, lastRevenue: 0 }, P: { ledger: 0 } } } } })
const of = c => aiTreasuryOrders(c), by = (c, t) => of(c).filter(o => o.type === t)
test('AI treasury: borrows up to the reserve when short, inside the ceiling; not otherwise; never for the player', () => {
  assert.equal(by(mk({ ledger: 100 }), 'borrow')[0].params.amount, 400); assert.equal(by(mk({ ledger: 1000, upkeepFraction: 0.2 }), 'borrow').length, 0, 'ledger above the reserve: nothing to borrow up to')
  assert.equal(by(mk({ ledger: 300, upkeepFraction: 0.2 }), 'borrow')[0].params.amount, 200); assert.equal(by(mk({ ledger: 300 }), 'borrow').length, 0, 'above half the reserve and upkeep met')
  assert.equal(by(mk({ ledger: 100, owed: 450 }), 'borrow')[0].params.amount, 50, 'ceiling 500 less 450 owed'); assert.ok(of(mk({ ledger: 100 })).every(o => o.actor.country === 'A'))
})
test('AI treasury: one standing food purchase sized to the spare Ledger, kept alongside other dial entries, dropped when there is none', () => {
  const o = by(mk({ ledger: 1500 }), 'setSpendingDial')[0]; assert.deepEqual(o.params.entries, [{ target: { kind: 'item', id: 'buy:Bread' }, floor: 100, priority: 5, surplusWeight: 0 }])
  const other = { target: { kind: 'item', id: 'x' }, floor: 3 }, cur = { entries: [other, { target: { kind: 'item', id: 'buy:Bread' }, floor: 100 }], reserve: 7 }
  assert.equal(by(mk({ ledger: 1500, dial: cur }), 'setSpendingDial').length, 0, 'already right')
  const drop = by(mk({ ledger: 400, dial: cur }), 'setSpendingDial')[0]; assert.deepEqual(drop.params.entries, [other]); assert.equal(drop.params.reserve, 7)
  assert.equal(by(mk({ ledger: 400 }), 'setSpendingDial').length, 0)
})
test('AI treasury: builds a warehouse where the stores are nearly full and money is spare; border half-open at war, open at peace', () => {
  assert.equal(by(mk({ ledger: 1500, stock: 90 }), 'buildWarehouse')[0].params.province, 'p'); assert.equal(by(mk({ ledger: 1500, stock: 10 }), 'buildWarehouse').length, 0); assert.equal(by(mk({ ledger: 550, stock: 90 }), 'buildWarehouse').length, 0)
  assert.equal(by(mk({ war: true }), 'setBorderPolicy')[0].params.openness, 0.5); assert.equal(by(mk({ war: true, border: 0.5 }), 'setBorderPolicy').length, 0)
  assert.equal(by(mk({ border: 0.5 }), 'setBorderPolicy')[0].params.openness, 1); assert.equal(by(mk(), 'setBorderPolicy').length, 0)
  const off = mk(); off.ruleset.aiPolity.enabled = false; assert.deepEqual(of(off), [])
})
