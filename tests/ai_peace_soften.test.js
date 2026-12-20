// AI peace: retracting and softening its own demands in an open Peace Conference (ai/aiPeace.js `retractions`; ai_war__kb Peace Conference rev 2). WRITTEN 2026-12-20.
// Same stub ctx as tests/ai_peace.test.js: B (the player) signs while the population it cedes is small enough (1 - 0.004 x pop >= stance.approve 0.5, i.e. at most 125).
import test from 'node:test'
import assert from 'node:assert/strict'
import { aiPeaceOrders, retractions } from '../src/modules/ai/aiPeace.js'
import { registerNegotiationActions } from '../src/modules/diplomacy/negotiation.js'

let counter = 0
const types = {}; registerNegotiationActions({ register: t => { types[t.id] = t } })
const mk = ({ pops = { pA: 100, pB: 90, pC: 20 }, occupied = ['pA', 'pB', 'pC'], turn = 10 } = {}) => {
  const provinces = {}; for (const [p, n] of Object.entries(pops)) provinces[p] = { owner: 'B', population: n }
  const ctx = { T: k => ({ 'stance.approve': 0.5 })[k] ?? 0, nextId: p => `${p}${++counter}`, bump() {}, ruleset: { axes: {}, tuning: {} },
    state: { meta: { turn }, countries: { A: { isPlayer: false }, B: { isPlayer: true } }, world: { provinces },
      war: { wars: [{ id: 'w1', a: 'A', b: 'B', active: true }], armies: {}, units: {}, blocs: {}, occupations: Object.fromEntries(occupied.map(p => [p, { occupier: 'A' }])) },
      diplomacy: { treaties: [], proposals: [], leverage: {}, cbs: [], claims: [], negotiations: {} } } }
  ctx.derive = { war: { peaceEvaluation: (side, other, t) => (side === 'A' ? 1 : 1 - 0.004 * t.cede.filter(c => c.from === 'B').reduce((s, c) => s + (provinces[c.province]?.population ?? 0), 0)) } }
  ctx.registry = { get: id => types[id] }; return ctx }
const A = { kind: 'government', country: 'A' }
const open = (ctx, provs, at = 10) => { const n = { id: 'ng1', a: 'A', b: 'B', kind: 'peace', war: 'w1', state: 'open', opened: at, terms: { a: [], b: [] }, accepted: { a: false, b: false }, optIn: {} }
  provs.forEach((p, i) => n.terms.a.push({ id: `t${i}`, by: 'A', spec: { kind: 'Cede', province: p, recipient: 'A', axes: [], class: 'obligatory' }, turn: at })); ctx.state.diplomacy.negotiations.ng1 = n; return n }

test('retract: a Cede term whose province the AI no longer occupies comes off, at once', () => {
  const ctx = mk({ occupied: ['pA'] }), n = open(ctx, ['pA', 'pC'])
  const off = retractions(ctx, 'A', 'B', n); assert.deepEqual(off.map(t => t.spec.province), ['pC'])
  const orders = aiPeaceOrders(ctx); assert.deepEqual(orders.map(o => [o.type, o.params.termId]), [['removeTerm', 't1']])
  assert.equal(types.removeTerm.validate(ctx, orders[0]).ok, true); types.removeTerm.apply(ctx, orders[0]); assert.deepEqual(ctx.state.diplomacy.negotiations.ng1.terms.a.map(t => t.spec.province), ['pA'])
})

test('soften: a table the enemy still would not sign loses the least populous term, one per turn, once it is old enough', () => {
  const ctx = mk({ turn: 10 }), n = open(ctx, ['pA', 'pB', 'pC'], 9)            // 210 people ceded: B would not sign; the terms are 1 turn old (< 2)
  assert.deepEqual(retractions(ctx, 'A', 'B', n), [], 'too young')
  ctx.state.meta.turn = 11; const off = retractions(ctx, 'A', 'B', n); assert.deepEqual(off.map(t => t.spec.province), ['pC'], 'least populous first')
  assert.equal(aiPeaceOrders(ctx).filter(o => o.type === 'removeTerm').length, 1)
})

test('no softening once the enemy would sign the table; and a conference where the AI put nothing is left alone', () => {
  const ctx = mk({ turn: 20 }), n = open(ctx, ['pA'], 9); assert.deepEqual(retractions(ctx, 'A', 'B', n), [], '100 people: B signs')
  const ctx2 = mk(), n2 = open(ctx2, []); assert.deepEqual(retractions(ctx2, 'A', 'B', n2), [])
})
