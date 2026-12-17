import test from 'node:test'
import assert from 'node:assert/strict'
import { aiSecurityOrders } from '../src/modules/ai/aiSecurity.js'

const mk = ({ besieger = 'A', attackers = 100, guard = 10, enabled = true } = {}) => ({
  ruleset: { tuning: { 'war.garrison.men': { value: 1 }, 'war.garrison.perPop': { value: 1 } }, aiDiplomacy: { enabled } },
  T: k => ({ 'war.garrison.perPop': 1 })[k],
  registry: { get: () => ({ validate: () => ({ ok: true }) }) },
  derive: { diplomacy: { espionageFree: () => 10 } },
  state: { meta: { turn: 3 }, countries: { A: {}, B: { isPlayer: true } }, commitments: [], admin: { governments: { A: { observationDial: { entries: [] } } } },
    polity: { cells: {} },
    world: { grid: { w: 3, h: 1 }, provinces: { 'p:0,0': { owner: 'A', population: 100 }, 'p:1,0': { owner: besieger === 'A' ? 'B' : 'A', population: 1000 }, 'p:2,0': { owner: 'B', population: 100 } }, regionSnapshot: { assignment: { 'p:0,0': 'r1', 'p:1,0': 'r2' } } },
    war: { wars: [{ a: 'A', b: 'B', active: true }], sieges: { 'p:1,0': { besieger } }, garrisons: { 'p:1,0': { men: guard } }, armies: { x: { id: 'x', owner: besieger, position: 'p:1,0', units: ['u'] } }, units: { u: { n: attackers } } } } })
const types = c => aiSecurityOrders(c).map(o => o.type)

test('AI security: assaults a much weaker garrison, not a comparable one', () => {
  assert.ok(types(mk({ attackers: 100, guard: 10 })).includes('assault'))
  assert.ok(!types(mk({ attackers: 100, guard: 80 })).includes('assault'))
})
test('AI security: sallies when the garrison matches the besiegers', () => {
  assert.ok(types(mk({ besieger: 'B', attackers: 10, guard: 20 })).includes('sally'))
  assert.ok(!types(mk({ besieger: 'B', attackers: 100, guard: 20 })).includes('sally'))
})
test('AI security: guards the front, observes, keeps counter-intelligence; silent when off and for the player', () => {
  const o = aiSecurityOrders(mk())
  assert.ok(o.every(x => x.actor.country === 'A'))
  assert.deepEqual(o.filter(x => x.type === 'counterIntelligence').map(x => x.params.labour), [3])
  assert.ok(o.some(x => x.type === 'setObservationAllocation')); assert.ok(o.some(x => x.type === 'setGarrisonPriority'))
  assert.deepEqual(aiSecurityOrders(mk({ enabled: false })), [])
})
