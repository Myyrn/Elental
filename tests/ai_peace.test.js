// AI opens and proposes in a Peace Conference (ai/aiPeace.js; kb: ai_war__kb Peace Conference rev 1, PROPOSED 2026-12-04; spec: ai_war__spec.md). WRITTEN, NOT YET RUN.
// Fake ctx: `derive.war.peaceEvaluation` is a stub (A: 1 when weary, else 0.2 + 0.4 per province ceded to it; B: 1 − 0.004 × the population B cedes), `services.war.enactPeace` is a spy that ends the war,
// `registry.get` serves the real negotiation action types so the AI's orders are validated and applied through them. B is the player, A the AI.
import test from 'node:test'
import assert from 'node:assert/strict'
import { aiPeaceOrders, demands, occupiedEnemy, weary } from '../src/modules/ai/aiPeace.js'
import { registerNegotiationActions, resolveNegotiations } from '../src/modules/diplomacy/negotiation.js'

let counter = 0
const types = {}; registerNegotiationActions({ register: t => { types[t.id] = t } })
const mk = ({ aWeary = false, pops = { pA: 100, pB: 90, pC: 20 }, occupied = ['pA', 'pB', 'pC'], turn = 10, aPlayer = false } = {}) => {
  const provinces = { pD: { owner: 'A', population: 10 } }; for (const [p, n] of Object.entries(pops)) provinces[p] = { owner: 'B', population: n }
  const ctx = { T: k => ({ 'stance.approve': 0.5 })[k] ?? 0, nextId: p => `${p}${++counter}`, bump() {}, ruleset: { axes: {}, tuning: {} }, enacted: [],
    state: { meta: { turn }, countries: { A: { isPlayer: aPlayer }, B: { isPlayer: true }, C: {} }, world: { provinces },
      war: { wars: [{ id: 'w1', a: 'A', b: 'B', active: true }], armies: {}, units: {}, blocs: {}, occupations: Object.fromEntries(occupied.map(p => [p, { occupier: 'A' }])) },
      diplomacy: { treaties: [], proposals: [], leverage: {}, cbs: [], claims: [], negotiations: {} } } }
  const pop = p => provinces[p]?.population ?? 0
  ctx.derive = { war: { peaceEvaluation: (side, other, t) => (side === 'A' ? (aWeary ? 1 : 0.2 + 0.4 * t.cede.filter(c => c.to === 'A').length) : 1 - 0.004 * t.cede.filter(c => c.from === 'B').reduce((s, c) => s + pop(c.province), 0)) } }
  ctx.registry = { get: id => types[id] }
  ctx.services = { war: { enactPeace: (w, terms) => { ctx.enacted.push({ w: w.id, terms }); w.active = false; w.ended = turn } } }
  return ctx }
const act = (ctx, type, actor, params) => { const a = { actor: { kind: 'government', country: actor }, type, params }, v = types[type].validate(ctx, a); if (v.ok) types[type].apply(ctx, a); return v }
const run = (ctx, orders) => { for (const o of orders) { assert.equal(types[o.type].validate(ctx, o).ok, true, `${o.id} is valid`); types[o.type].apply(ctx, o) } }
const N = ctx => Object.values(ctx.state.diplomacy.negotiations)
const conf = ctx => N(ctx).find(n => n.kind === 'peace')
const putOrders = orders => orders.filter(o => o.type === 'putTerm')

test('a weary AI opens a Peace Conference for its war (it would sign a white peace as things stand)', () => {
  const ctx = mk({ aWeary: true, occupied: [] }); assert.equal(weary(ctx, 'A', 'B'), true)
  const orders = aiPeaceOrders(ctx)
  assert.deepEqual(orders, [{ id: 'ai.A.peace.open.10', actor: { kind: 'government', country: 'A' }, type: 'openPeaceConference', params: { war: 'w1' } }])
})

test('an AI that is neither weary nor holds provinces the enemy would give up opens nothing', () => {
  assert.deepEqual(aiPeaceOrders(mk({ occupied: [] })), [], 'not weary, nothing occupied')
  assert.deepEqual(aiPeaceOrders(mk({ pops: { pA: 200, pB: 200, pC: 200 } })), [], 'occupies provinces, but the enemy would not sign any single cession')
})

test('a winning AI opens when the enemy would sign at least one cession of an occupied province', () => {
  const ctx = mk(); assert.equal(weary(ctx, 'A', 'B'), false)
  assert.deepEqual(aiPeaceOrders(ctx).map(o => [o.type, o.params]), [['openPeaceConference', { war: 'w1' }]])
})

test('demands: the most populous occupied provinces first (ties by id); the largest set the enemy would still sign; a province that does not fit is skipped and later ones are still tried', () => {
  const ctx = mk(); assert.deepEqual(occupiedEnemy(ctx, 'A', 'B'), ['pA', 'pB', 'pC'])
  assert.deepEqual(demands(ctx, 'A', 'B', null), ['pA', 'pC'], 'pA (100) fits; pB (190 in all) does not; pC (120 in all) does')
  const t = mk({ pops: { p2: 50, p1: 50 }, occupied: ['p2', 'p1'] }); assert.deepEqual(occupiedEnemy(t, 'A', 'B'), ['p1', 'p2'], 'a tie is broken by id')
  const own = mk({ occupied: ['pD'] }); assert.deepEqual(occupiedEnemy(own, 'A', 'B'), [], 'only enemy-owned provinces count')
})

test('in an open conference the AI proposes its demands as obligatory Cede terms, once, the turn after the session exists', () => {
  const ctx = mk(); run(ctx, aiPeaceOrders(ctx)); const n = conf(ctx); assert.deepEqual([n.a, n.b, n.state], ['A', 'B', 'open'])
  assert.deepEqual(aiPeaceOrders(mk()).map(o => o.type), ['openPeaceConference'], 'a fresh state still opens, not proposes')
  const orders = aiPeaceOrders(ctx), puts = putOrders(orders); assert.equal(puts.length, 2, 'one putTerm per province')
  assert.deepEqual(puts.map(o => o.params), [{ id: n.id, term: { kind: 'Cede', province: 'pA', recipient: 'A', axes: [], class: 'obligatory' } }, { id: n.id, term: { kind: 'Cede', province: 'pC', recipient: 'A', axes: [], class: 'obligatory' } }])
  assert.deepEqual(puts.map(o => o.id), [`ai.A.peace.term.${n.id}.pA.10`, `ai.A.peace.term.${n.id}.pC.10`]); assert.equal(orders.some(o => o.type === 'openPeaceConference'), false)
  run(ctx, puts); assert.deepEqual(n.terms.a.map(t => [t.spec.province, t.spec.class, t.by]), [['pA', 'obligatory', 'A'], ['pC', 'obligatory', 'A']])
  assert.deepEqual(aiPeaceOrders(ctx), [], 'a Country with terms of its own on the table is not asked again')
})

test('a weary AI with nothing to demand proposes nothing (a white peace); a conference opened by the player is proposed in too', () => {
  const w = mk({ aWeary: true, occupied: [] }); run(w, aiPeaceOrders(w)); assert.deepEqual(aiPeaceOrders(w), [])
  const ctx = mk(); act(ctx, 'openPeaceConference', 'B', { war: 'w1' }); const n = conf(ctx); assert.deepEqual([n.a, n.b], ['B', 'A'])
  assert.deepEqual(putOrders(aiPeaceOrders(ctx)).map(o => o.params.term.province), ['pA', 'pC'])
  act(ctx, 'putTerm', 'B', { id: n.id, term: { kind: 'Cede', province: 'pD', recipient: 'B', axes: [] } })               // the player demands pD (an obligatory term): the AI weighs it in the base
  assert.equal(n.terms.a.length, 1, 'the player\'s term is on the table'); assert.deepEqual(demands(ctx, 'A', 'B', n), ['pA', 'pC'], 'B\'s own demand does not cost B in this stub')
})

test('the cooldown: no new conference within ai.peace.cooldown turns of a withdrawn one for the same war', () => {
  const ctx = mk(); ctx.state.diplomacy.negotiations.old = { id: 'old', kind: 'peace', war: 'w1', state: 'withdrawn', closed: 9, a: 'A', b: 'B' }
  assert.deepEqual(aiPeaceOrders(ctx), [], 'closed 1 turn ago')
  ctx.state.diplomacy.negotiations.old.closed = 5; assert.deepEqual(aiPeaceOrders(ctx).map(o => o.type), ['openPeaceConference'], 'closed 5 turns ago')
  ctx.ruleset.tuning['ai.peace.cooldown'] = { value: 10 }; assert.deepEqual(aiPeaceOrders(ctx), [], 'the tuning key overrides the code default')
  const k = mk(); k.state.diplomacy.negotiations.old = { id: 'old', kind: 'peace', war: 'w1', state: 'concluded', closed: 9, a: 'A', b: 'B' }; assert.equal(aiPeaceOrders(k).length, 1, 'only a withdrawn session starts a cooldown')
})

test('no orders for a war that is ended, internal or between Countries none of which is an AI', () => {
  const a = mk(); a.state.war.wars[0].ended = 9; assert.deepEqual(aiPeaceOrders(a), [])
  const b = mk(); b.state.war.wars[0].internal = true; assert.deepEqual(aiPeaceOrders(b), [])
  const c = mk({ aPlayer: true }); assert.deepEqual(aiPeaceOrders(c), [], 'both parties are players')
  const d = mk(); d.state.war.wars[0].active = false; assert.deepEqual(aiPeaceOrders(d), [])
})

test('two opens planned in one turn make one session (step-2 guard); the same for a treaty session', () => {
  const ctx = mk(), o = who => ({ actor: { kind: 'government', country: who }, type: 'openPeaceConference', params: { war: 'w1' } })
  types.openPeaceConference.apply(ctx, o('A')); types.openPeaceConference.apply(ctx, o('B')); assert.equal(N(ctx).length, 1)
  const t = mk(), p = who => ({ actor: { kind: 'government', country: who }, type: 'openNegotiation', params: { with: who === 'A' ? 'B' : 'A' } })
  types.openNegotiation.apply(t, p('A')); types.openNegotiation.apply(t, p('B')); assert.equal(N(t).length, 1)
})

test('end to end: the AI opens, proposes the turn after, signs off at step 7; the player accepts and the war ends with the ceded provinces', () => {
  const ctx = mk(); run(ctx, aiPeaceOrders(ctx)); const n = conf(ctx)
  resolveNegotiations(ctx); assert.deepEqual(n.accepted, { a: false, b: false }, 'turn 1: A\'s evaluation of the empty table is 0.2, below the approval level: it does not sign')
  run(ctx, putOrders(aiPeaceOrders(ctx))); assert.deepEqual(n.accepted, { a: false, b: false }, 'the proposal signs nobody off')
  act(ctx, 'acceptTerms', 'B', { id: n.id })                                                                                  // the player accepts the table
  resolveNegotiations(ctx)                                                                                                    // turn 2, step 7: A's evaluation is 1.0, it signs; both have signed
  assert.equal(n.state, 'concluded'); assert.deepEqual(n.result.map(r => r.installed), [true, true])
  assert.deepEqual(ctx.enacted, [{ w: 'w1', terms: { cede: [{ province: 'pA', from: 'B', to: 'A' }, { province: 'pC', from: 'B', to: 'A' }], treaties: [] } }]); assert.equal(ctx.state.war.wars[0].active, false)
})
