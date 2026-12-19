// AI Governments' remaining economic and internal-politics acts (ai/aiPolicy.js, kb ai_econ_politics Rules 19–24). WRITTEN 2026-12-19. Fake ctx.
import test from 'node:test'
import assert from 'node:assert/strict'
import { aiPolicyOrders } from '../src/modules/ai/aiPolicy.js'
const cell = (region, nation, pop, grievance = {}) => ({ region, nation, population: pop, grievance })
const mk = (o = {}) => ({
  ruleset: { aiPolity: { enabled: true }, tuning: {}, pools: { Farming: {}, Mining: {} }, goods: { Bread: { baseValue: 1 }, Ore: { baseValue: 2, tier: 'raw', extractPool: 'Mining' }, Cloth: { baseValue: 5 }, Wine: { baseValue: 10 }, 'Refined Precious Metals': { baseValue: 50 } } },
  registry: { get: () => ({ validate: () => ({ ok: true }) }) }, derive: { worldmap: { regionOwner: () => 'A' }, economics: { zoneOf: () => 'z' }, countries: { capital: () => 'p1' } },
  state: { meta: { turn: o.turn ?? 5 }, countries: { A: { titularNations: ['n1'] }, P: { isPlayer: true } }, commitments: o.commitments ?? [], polity: { cells: o.cells ?? { k1: cell('r1', 'n1', 600), k2: cell('r1', 'n2', 400) }, debate: o.debate ?? {} },
    world: { provinces: { p1: { owner: 'A', population: 100, maxPopulationDensity: 1, maxArea: 10 }, p2: { owner: 'A', population: o.settled ? 10 : 0, maxPopulationDensity: 1, maxArea: 10 } } },
    economy: { lastMarket: o.market ?? {}, obligations: o.debts ?? [] }, admin: { governments: { A: { ledger: o.ledger ?? 1000, inventory: o.inv ?? {} }, P: { ledger: 0 } } } } })
const by = (c, t) => aiPolicyOrders(c).filter(o => o.type === t)
test('AI policy: short of money it sells part of its most valuable non-food, non-metal stock in the capital; otherwise nothing', () => {
  const o = by(mk({ ledger: 100, inv: { Bread: 900, Cloth: 10, Wine: 6, 'Refined Precious Metals': 99 } }), 'governmentSell')[0]; assert.deepEqual(o.params, { good: 'Wine', qty: 3, province: 'p1' })   // Wine 60 > Cloth 50
  assert.equal(by(mk({ ledger: 900, inv: { Wine: 6 } }), 'governmentSell').length, 0); assert.ok(aiPolicyOrders(mk({ ledger: 100, inv: { Wine: 6 } })).every(x => x.actor.country === 'A'))
})
test('AI policy: a large aggrieved non-titular Nation becomes titular, the old ones stay', () => {
  const c = mk({ cells: { k1: cell('r1', 'n1', 600), k2: cell('r1', 'n2', 400, { identity_autonomy: 0.9 }) } }); assert.deepEqual(by(c, 'setTitularNations')[0].params.nations, ['n1', 'n2'])
  assert.equal(by(mk({ cells: { k1: cell('r1', 'n1', 600), k2: cell('r1', 'n2', 400, { identity_autonomy: 0.1 }) } }), 'setTitularNations').length, 0, 'not aggrieved')
  assert.equal(by(mk({ cells: { k1: cell('r1', 'n1', 900), k2: cell('r1', 'n2', 100, { identity_autonomy: 0.9 }) } }), 'setTitularNations').length, 0, 'too small')
})
test('AI policy: every fifth turn the scarcest good pulls the largest Nation toward its pool, within the spare money', () => {
  const market = { z: { Ore: { price: 6 }, Cloth: { price: 5 } } }, o = by(mk({ turn: 10, market }), 'fundIncentive')[0]; assert.deepEqual(o.params, { pool: 'Mining', nation: 'n1', amount: 200 })
  assert.equal(by(mk({ turn: 11, market }), 'fundIncentive').length, 0); assert.equal(by(mk({ turn: 10, market: { z: { Ore: { price: 2 } } } }), 'fundIncentive').length, 0, 'nothing scarce'); assert.equal(by(mk({ turn: 10, market, ledger: 520 }), 'fundIncentive').length, 0, 'no spare money')
})
test('AI policy: debts are forgiven in the most populous Region in subsistence distress that owes them', () => {
  const cells = { k1: cell('r1', 'n1', 600, { subsistence: 0.9 }), k2: cell('r2', 'n1', 400, { subsistence: 0.9 }) }, debts = [{ debtor: 'n|e|r2', principal: 5 }]
  const polity = mk({ cells, debts }); polity.state.polity.cells = cells; polity.derive.worldmap.regionOwner = () => 'A'
  assert.deepEqual(by(polity, 'forgiveDebts').map(o => o.params), [{ region: 'r2' }], 'only the Region that owes'); assert.equal(by(mk({ cells, debts: [] }), 'forgiveDebts').length, 0)
  assert.equal(by(mk({ cells: { k1: cell('r1', 'n1', 600, { subsistence: 0.2 }) }, debts: [{ debtor: 'n|e|r1', principal: 5 }] }), 'forgiveDebts').length, 0, 'not in distress')
})
test('AI policy: free colonization is started while unsettled land is left and lifted when none is; a decided debate extension is lifted', () => {
  assert.equal(by(mk(), 'freeColonization')[0].params.incentive, 1)
  const held = [{ id: 'c1', type: 'freeColonization', actor: { kind: 'government', country: 'A' } }]
  assert.equal(by(mk({ commitments: held }), 'freeColonization').length, 0); assert.equal(by(mk({ commitments: held }), 'liftFreeColonization').length, 0); assert.deepEqual(by(mk({ commitments: held, settled: true }), 'liftFreeColonization')[0].params, { id: 'c1' })
  const ext = [{ id: 'e1', type: 'extendDebates', actor: { kind: 'government', country: 'A' }, params: { questionKey: 'q1' } }, { id: 'e2', type: 'extendDebates', actor: { kind: 'government', country: 'A' }, params: { questionKey: 'q2' } }]
  assert.deepEqual(by(mk({ commitments: ext, debate: { q1: { decided: true }, q2: {} } }), 'liftExtendDebates').map(o => o.params.id), ['e1'])
  const off = mk(); off.ruleset.aiPolity.enabled = false; assert.deepEqual(aiPolicyOrders(off), [])
})
