import test from 'node:test'
import assert from 'node:assert/strict'
import { aiPostureOrders } from '../src/modules/ai/aiPosture.js'

const mk = ({ war = true, standing = [], armor = 0, internal = null, turn = 10 } = {}) => ({
  ruleset: { aiDiplomacy: { enabled: true } }, registry: { get: () => ({ validate: () => ({ ok: true }) }) },
  derive: { war: {} },
  state: { meta: { turn }, countries: { A: {}, B: {}, P: { isPlayer: true } }, ai: { diplomacy: { campaigns: {} } },
    war: { blocs: {}, wars: [...(war ? [{ id: 'w1', a: 'A', b: 'B', active: true }] : []), ...(internal ? [internal] : [])], standing: { A: standing },
      armies: { x: { id: 'x', owner: 'A', units: ['u'] } }, units: { u: { armorInvested: armor } } } } })
const of = (c, cid = 'A') => aiPostureOrders(c).filter(o => o.actor.country === cid), types = c => of(c).map(o => o.type)

test('AI posture: at war it sets standing forces and armor once; at peace the standing share goes back to 0', () => {
  const o = of(mk()); assert.deepEqual(o.map(x => x.type).sort(), ['refitArmor', 'setStandingShare']); assert.equal(o.find(x => x.type === 'setStandingShare').params.value, 0.1)
  assert.deepEqual(types(mk({ standing: [{ scope: { kind: 'empire' }, value: 0.1 }], armor: 0.3 })), [])
  assert.deepEqual(of(mk({ war: false, standing: [{ scope: { kind: 'empire' }, value: 0.1 }] })).map(x => [x.type, x.params.value]), [['setStandingShare', 0]])
})
test('AI posture: an internal war is offered a settlement after a while, then every few turns; the player gets nothing', () => {
  const w = (last) => ({ id: 'w2', a: 'A', b: 'bloc1', internal: true, active: true, startedTurn: 2, ...(last ? { lastProposal: { turn: last } } : {}) })
  assert.ok(types(mk({ war: false, internal: w(), turn: 10 })).includes('proposePeace'))
  assert.ok(!types(mk({ war: false, internal: w(), turn: 6 })).includes('proposePeace'))
  assert.ok(!types(mk({ war: false, internal: w(9), turn: 10 })).includes('proposePeace'))
  assert.ok(aiPostureOrders(mk()).every(x => x.actor.country !== 'P'))
})
