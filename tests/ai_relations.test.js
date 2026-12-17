import test from 'node:test'
import assert from 'node:assert/strict'
import { aiRelationsOrders } from '../src/modules/ai/aiRelations.js'
import { aiWelfareOrders } from '../src/modules/ai/aiWelfare.js'
import { installTreaty } from '../src/modules/diplomacy/treaties.js'

const registry = { get: () => ({ validate: () => ({ ok: true }) }) }
const mk = () => ({ ruleset: { aiDiplomacy: { enabled: true } }, registry,
  state: { meta: { turn: 4 }, countries: { A: {}, B: {}, C: {}, P: { isPlayer: true } }, admin: { governments: { A: { ledger: 1000 } } },
    war: { wars: [{ a: 'A', b: 'B', active: true }] }, commitments: [{ id: 'op', type: 'covert', actor: { country: 'A' }, params: { target: 'C' } }],
    diplomacy: { goodwill: { 'P>A': -0.1 }, treaties: [{ id: 't1', kind: 'Cooperation', status: 'active', parties: ['A', 'B'] }, { id: 't2', kind: 'Alliance', tier: 'Defensive', status: 'active', parties: ['C', 'A'] }] } } })

test('AI relations: breaks with and embargoes an enemy, spares an ally, courts the coldest neutral', () => {
  const o = aiRelationsOrders(mk()), by = t => o.filter(x => x.type === t).map(x => x.params)
  assert.deepEqual(by('denounceTreaty'), [{ id: 't1' }]); assert.equal(by('imposeSanction')[0].target, 'B')
  assert.deepEqual(by('liftCovert'), [{ id: 'op' }]); assert.deepEqual(by('improveRelations'), [{ target: 'P', amount: 50 }])
  const off = mk(); off.ruleset.aiDiplomacy = {}; assert.deepEqual(aiRelationsOrders(off), [])
})
test('AI welfare: a hungry Region is granted stored food and the store is refilled from its market; an aggrieved minority is accommodated', () => {
  const c = { region: 'r1', nation: 'n', population: 100, grievance: { subsistence: 0.9, identity_autonomy: 0.9 } }
  const o = aiWelfareOrders({ registry, ruleset: { aiPolity: { enabled: true }, goods: { Bread: { baseValue: 1 } }, consumption: { subsistence: [{ any: ['Bread'], perCapita: 0.1 }] } },
    derive: { worldmap: { regionOwner: () => 'A' }, economics: { zoneOf: () => 'z' } },
    state: { meta: { turn: 1 }, countries: { A: { titularNations: ['m'] } }, admin: { governments: { A: { ledger: 900, inventory: { Bread: 4 } } } }, polity: { cells: { k: c } },
      world: { provinces: { p: { owner: 'A' } }, regionSnapshot: { assignment: { p: 'r1' } } }, economy: { warehouses: { p: { stock: { Bread: 50 } } } } } })
  assert.deepEqual(o.map(x => x.type), ['governmentGrant', 'governmentBuy', 'setAssimilationPolicy'])
  assert.equal(o[0].params.qty, 4); assert.equal(o[1].params.qty, 10)
})
test('treaties: an identical offer signs once, a higher alliance tier replaces the lower, Guarantees stay directed', () => {
  const state = { meta: { turn: 1 }, diplomacy: { treaties: [] } }; let n = 0
  const ctx = { state, nextId: () => `t${n++}`, bump: () => {} }
  const offer = (from, to, tier) => installTreaty(ctx, { kind: 'Alliance', tier, from, to })
  assert.equal(offer('A', 'B', 'BenevolentNeutrality'), offer('B', 'A', 'BenevolentNeutrality'))
  offer('A', 'B', 'Defensive')
  assert.deepEqual(state.diplomacy.treaties.map(t => [t.tier, t.status]), [['BenevolentNeutrality', 'replaced'], ['Defensive', 'active']])
})
