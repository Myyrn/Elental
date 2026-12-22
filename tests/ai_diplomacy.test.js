// tests/ai_diplomacy.test.js — AI-Diplomacy agent (ai_diplomacy__spec). Pure: the reads adapter is injected, so no world is needed.
import test from 'node:test'
import assert from 'node:assert/strict'
import { shared, weights, derivePosture } from '../src/modules/ai/diplomacy/posture.js'
import { updateCampaigns } from '../src/modules/ai/diplomacy/campaign.js'
import { generate } from '../src/modules/ai/diplomacy/candidates.js'
import { select } from '../src/modules/ai/diplomacy/score.js'
import { respond } from '../src/modules/ai/diplomacy/negotiate.js'
import { config } from '../src/modules/ai/diplomacy/config.js'
import { planDiplomacy, diplomacyOrders } from '../src/modules/ai/diplomacyAgent.js'
import { writeCache } from '../src/modules/ai/actions.js'

const zero = { economic: 0, diplomatic: 0, military: 0, cultural: 0 }
const RANK = { Grievance: 1, Rights: 2, Sovereignty: 3, Existential: 4 }
const CONCEAL = { act: { low: 2, medium: 5, high: 10 }, sender: { low: 4, medium: 9, high: 16 } }
const fake = (o = {}) => { const rd = {
  countries: ctx => Object.keys(ctx.state.countries).sort(), isPlayer: (ctx, c) => !!ctx.state.countries[c].isPlayer, turn: ctx => ctx.state.meta.turn,
  opinion: () => 0, leverage: () => zero, reputation: () => 0, cbs: () => [], warForbidden: () => false, treatyTier: () => null, tradeAccess: () => 0, exemption: () => 0, broken: () => [], ledger: () => 1000, tradeDep: () => 0, power: () => 1, treaties: () => [],
  tariffAsym: () => 0, portrait: () => ({}), atWar: () => false, regions: () => [], regionPop: () => 1000, targetScale: () => 1, opThreshold: () => 4, detection: () => 0, espionageFree: () => 10,
  conceal: (ctx, which, level) => (level ? CONCEAL[which][level] : 20), hasCommitment: () => false, inboundProposals: () => [], registered: () => true, validate: () => true, ...o }
  rd.bestCBRank = o.bestCBRank ?? ((ctx, a, b) => Math.max(0, ...rd.cbs(ctx, a, b).map(c => RANK[c.tier] ?? 0)))
  return rd }
const mkCtx = (tuning = {}) => ({ ruleset: { tuning, aiDiplomacy: { enabled: true } }, state: { meta: { turn: 5 }, countries: { A: {}, B: { isPlayer: true }, C: {} }, ai: undefined, commitments: [] } })

test('posture: the player is treated exactly like any other Country', () => {
  const ctx = mkCtx(), rd = fake({ opinion: () => 1 }), S = shared(ctx, rd), W = weights(ctx, 'A', rd)
  assert.equal(derivePosture(ctx, 'A', 'B', S, {}, W, rd), 'Partner')
  assert.equal(derivePosture(ctx, 'A', 'B', S, {}, W, rd), derivePosture(ctx, 'A', 'C', S, {}, W, rd))
})

test('posture: a derived-scale opinion moves the affinity', () => {
  const ctx = mkCtx(), at = o => { const rd = fake({ opinion: () => o }), S = shared(ctx, rd); return derivePosture(ctx, 'A', 'B', S, {}, weights(ctx, 'A', rd), rd) }
  assert.equal(at(0), 'Wary')
  assert.equal(at(0.8), 'Partner')
})

test('posture: hysteresis keeps the current Posture just under a boundary, a fresh one does not', () => {
  const ctx = mkCtx(), rd = fake({ opinion: () => 0.48 }), S = shared(ctx, rd), W = weights(ctx, 'A', rd)      // affinity ≈ 0.18, tPartner 0.2, band 0.05
  assert.equal(derivePosture(ctx, 'A', 'B', S, {}, W, rd), 'Wary')
  assert.equal(derivePosture(ctx, 'A', 'B', S, { posture: { 'A|B': { value: 'Partner' } } }, W, rd), 'Partner')
})

const campCtx = (tradeAB, extra = {}) => { const ctx = mkCtx(), rd = fake({ opinion: () => 1, tradeDep: (c, a, b) => (a === 'A' && b === 'B' ? tradeAB : b === 'C' ? 100 : 0), ...extra })
  const S = shared(ctx, rd), W = weights(ctx, 'A', rd), cache = { campaigns: { A: [{ id: 'x', target: 'B', type: 'Court', since: 3, snap: { cbs: 0, allies: 0, power: S.power.B } }] } }
  return { ctx, rd, S, W, cache } }
const forB = c => c.find(x => x.target === 'B')

test('campaign: switching type needs a margin, so small value changes do not flip it', () => {
  const { ctx, rd, S, W, cache } = campCtx(38)                                  // Court 0.32, Secure 0.38 < 0.32 + 0.1
  assert.equal(forB(updateCampaigns(ctx, 'A', { B: 'Partner', C: 'Wary' }, S, cache, W, rd)).type, 'Court')
  const hi = campCtx(50)                                                        // Secure 0.5 > 0.42
  assert.equal(forB(updateCampaigns(hi.ctx, 'A', { B: 'Partner', C: 'Wary' }, hi.S, hi.cache, hi.W, hi.rd)).type, 'Secure')
})

test('campaign: a new CB bypasses the margin', () => {
  const { ctx, rd, S, W, cache } = campCtx(38, { cbs: (c, holder, target) => (holder === 'A' && target === 'B' ? [{ tier: 'Rights' }] : []) })
  assert.equal(forB(updateCampaigns(ctx, 'A', { B: 'Partner', C: 'Wary' }, S, cache, W, rd)).type, 'Secure')
})

test('campaign: Strike needs a usable CB and finishes with a goal proportionate to its tier', () => {
  const ctx = mkCtx({ 'ai.dip.strike.edge': { value: 0.05 } }), mil = { ...zero, military: 100 }
  const base = { leverage: (c, x, y) => (x === 'A' && y === 'B' ? mil : zero) }
  const none = fake(base), S0 = shared(ctx, none), W = weights(ctx, 'A', none)
  assert.equal(forB(updateCampaigns(ctx, 'A', { B: 'Dominate', C: 'Wary' }, S0, {}, W, none)).type, 'Squeeze')
  const ctx2 = mkCtx({ 'ai.dip.strike.edge': { value: 0.05 } }), cb = fake({ ...base, cbs: (c, h, t) => (h === 'A' && t === 'B' ? [{ tier: 'Rights' }] : []) }), S = shared(ctx2, cb)
  const camps = updateCampaigns(ctx2, 'A', { B: 'Dominate', C: 'Wary' }, S, {}, W, cb)
  assert.equal(forB(camps).type, 'Strike')
  const war = generate(ctx2, 'A', forB(camps), { B: 'Dominate', C: 'Wary' }, S, W, cb).find(x => x.role === 'declareWar')
  assert.deepEqual(war.order.params, { target: 'B', goals: [{ type: 'cede' }] })
})

test('candidates: roles whose ActionType is not registered are skipped', () => {
  const ctx = mkCtx(), S = shared(ctx, fake()), W = weights(ctx, 'A', fake()), camp = { type: 'Court', target: 'B' }, post = { B: 'Partner', C: 'Wary' }
  assert.ok(generate(ctx, 'A', camp, post, S, W, fake()).some(x => x.role === 'treatyBN'))
  assert.equal(generate(ctx, 'A', camp, post, S, W, fake({ registered: (c, t) => !['proposeTreaty', 'improveRelations'].includes(t) })).length, 0)
  assert.equal(generate(ctx, 'A', camp, post, S, W, fake({ validate: () => false })).length, 0)
})

test('selection: binary thresholds, a candidate is funded fully or skipped, never partially', () => {
  const budget = { espionage: 4 }, c = (key, s, labour, exclusive) => ({ key, s, labour, pool: 'espionage', exclusive })
  const out = select(mkCtx(), [c('a', 1, 5, 'x'), c('b', 0.5, 3, 'y')], budget)
  assert.deepEqual(out.map(x => x.key), ['b']); assert.equal(budget.espionage, 1)
  assert.deepEqual(select(mkCtx(), [c('p', 1, 2, 'same'), c('q', 0.9, 2, 'same')], { espionage: 10 }).map(x => x.key), ['p'])
})

test('false flag: a self-targeted one is priced when allowed and dropped when Diplomacy refuses it', () => {
  const mk = validate => fake({ regions: (c, x) => (x === 'A' ? ['rA'] : []), regionPop: () => 2000, detection: () => 5, validate: (c, o) => validate(o) })
  const ctx = mkCtx(), camp = { type: 'Provoke', target: 'B' }, post = { B: 'Dominate', C: 'Wary' }, W = weights(ctx, 'A', mk(() => true))
  const allowed = generate(ctx, 'A', camp, post, shared(ctx, mk(() => true)), W, mk(() => true)).find(x => x.role === 'selfFlag')
  assert.ok(allowed); assert.ok(allowed.harm > 0)
  const ctx2 = mkCtx(), refused = mk(o => o.params.target !== o.actor.country)
  assert.equal(generate(ctx2, 'A', camp, post, shared(ctx2, refused), W, refused).some(x => x.role === 'selfFlag'), false)
})

test('false flag: a frame is offered only inside the detection window', () => {
  const mk = d => fake({ regions: (c, x) => (x === 'C' ? ['rC'] : []), detection: () => d })
  const has = d => { const ctx = mkCtx(), rd = mk(d); return generate(ctx, 'A', { type: 'Provoke', target: 'B' }, { B: 'Dominate', C: 'Wary' }, shared(ctx, rd), weights(ctx, 'A', rd), rd).some(x => x.role === 'frame') }
  assert.equal(has(1), false); assert.equal(has(5), true); assert.equal(has(25), false)
})

test('negotiation: accept, silence or reject by posture toward the proposer', () => {
  const prop = { id: 'pr1', from: 'B', to: 'A', kind: 'Alliance', tier: 'BenevolentNeutrality' }
  const run = posture => { const ctx = mkCtx(), rd = fake({ inboundProposals: () => [prop] }); return respond(ctx, 'A', { B: posture }, weights(ctx, 'A', rd), config(ctx), rd) }
  assert.equal(run('Ally')[0].params.accept, true); assert.equal(run('Wary').length, 0); assert.equal(run('Dominate')[0].params.accept, false)
})

test('agent: deterministic, does not mutate state, and persists only through the cache', () => {
  const ctx = mkCtx(), rd = fake({ opinion: () => 1, leverage: (c, x, y) => (x === 'A' && y === 'B' ? { ...zero, military: 50 } : zero) }), before = JSON.stringify(ctx.state)
  const r1 = planDiplomacy(ctx, 'A', rd), r2 = planDiplomacy(ctx, 'A', rd)
  assert.deepEqual(r1, r2); assert.equal(JSON.stringify(ctx.state), before)
  const all = diplomacyOrders(ctx, rd); assert.ok(all.every(o => o.actor.country !== 'B')); assert.ok(all.some(o => o.type === 'aiMemo' && o.params.country === 'A'))
  writeCache(ctx, 'A', r1.cache); assert.equal(ctx.state.ai.diplomacy.posture['A|B'].value, 'Partner')
  const off = mkCtx(); off.ruleset.aiDiplomacy = {}; assert.deepEqual(diplomacyOrders(off, rd), [])
})

test('Secure: the Contested Asset value rises with how soon a rival could secure the target (rivalReach), and is the old trade share when no rival is near', async () => {
  const { rivalReach, typeValue } = await import('../src/modules/ai/diplomacy/campaign.js')
  const lev = (c, a, b) => (a === 'C' && b === 'B' ? { economic: 1, military: 1, diplomatic: 0, cultural: 0 } : a === 'D' && b === 'B' ? { economic: 0, military: 0, diplomatic: 0, cultural: 0 } : { economic: 0, military: 0, diplomatic: 0, cultural: 0 })
  const calm = campCtx(40), none = typeValue(calm.ctx, 'A', 'B', 'Secure', { B: 'Partner', C: 'Wary' }, calm.S, calm.W, calm.rd)
  assert.ok(Math.abs(none - 0.4) < 1e-9, 'no rival near: the trade share as before'); assert.equal(rivalReach(calm.ctx, 'A', 'B', calm.S, calm.rd), 0)
  const hot = campCtx(40, { leverage: lev, treatyTier: (c, a, b) => (a === 'C' && b === 'B' ? 'Defensive' : null) }), reach = rivalReach(hot.ctx, 'A', 'B', hot.S, hot.rd)
  assert.ok(reach > 0.6 && reach <= 1, `a rival with leverage and a treaty: ${reach}`)
  const v = typeValue(hot.ctx, 'A', 'B', 'Secure', { B: 'Partner', C: 'Wary' }, hot.S, hot.W, hot.rd); assert.ok(v > none && v <= 1, `${v} > ${none}`)
})

test('candidates: Secure and Squeeze offer a Trade Agreement and a Tariff Exemption unless that much is in force, at war, or the ActionType is missing', async () => {
  const ctx = mkCtx(), S = shared(ctx, fake()), W = weights(ctx, 'A', fake()), post = { B: 'Partner', C: 'Wary' }, camp = { type: 'Secure', target: 'B' }
  const got = generate(ctx, 'A', camp, post, S, W, fake()), ta = got.find(x => x.role === 'tradeAgreement'), te = got.find(x => x.role === 'tariffExemption')
  assert.deepEqual([ta.order.type, ta.order.params.to, ta.order.params.access, ta.order.params.duration], ['proposeTradeAgreement', 'B', 50, 10])
  assert.deepEqual([te.order.type, te.order.params.exemption], ['proposeTariffExemption', 50]); assert.notEqual(ta.exclusive, te.exclusive)
  const held = generate(ctx, 'A', camp, post, S, W, fake({ tradeAccess: () => 0.5, exemption: () => 0.2 }))
  assert.equal(held.some(x => x.role === 'tradeAgreement'), false, 'access 50 already in force'); assert.equal(held.some(x => x.role === 'tariffExemption'), true, 'exemption 20 < 50')
  assert.equal(generate(ctx, 'A', camp, post, S, W, fake({ atWar: () => true })).some(x => ['tradeAgreement', 'tariffExemption'].includes(x.role)), false)
  assert.equal(generate(ctx, 'A', camp, post, S, W, fake({ registered: (c, t) => !/Trade|Tariff/.test(t) })).some(x => ['tradeAgreement', 'tariffExemption'].includes(x.role)), false)
  const sq = generate(ctx, 'A', { type: 'Squeeze', target: 'B' }, { B: 'Dominate', C: 'Wary' }, S, W, fake({ tradeDep: (c, x, y) => (y === 'C' ? 10 : 0) }))
  assert.ok(sq.some(x => x.role === 'tradeAgreement' && x.order.params.to === 'C' && x.tag === 'tradeAgreement:neighbours'))
})

test('ally behaviour: Improve Relations on refresh, and a treaty broken by B pulls A\'s affinity for B down, fading with age', async () => {
  const { affinity } = await import('../src/modules/ai/diplomacy/posture.js'), ctx = mkCtx(), S = shared(ctx, fake()), W = weights(ctx, 'A', fake()), post = { B: 'Partner', C: 'Wary' }
  const at = t => { ctx.state.meta.turn = t; return generate(ctx, 'A', { type: 'Support', target: 'B' }, post, S, W, fake()).find(x => x.role === 'improveRelations') }
  assert.equal(at(7), undefined, 'not on a refresh turn'); const imp = at(10); assert.deepEqual([imp.order.type, imp.order.params.target, imp.order.params.amount], ['improveRelations', 'B', 20])
  assert.equal(generate(ctx, 'A', { type: 'Support', target: 'B' }, post, S, W, fake({ ledger: () => 20 })).find(x => x.role === 'improveRelations'), undefined, 'a Ledger too small for one whole point')
  const base = affinity(ctx, 'A', 'B', S, fake()), fresh = affinity(ctx, 'A', 'B', S, fake({ broken: () => [0] })), old = affinity(ctx, 'A', 'B', S, fake({ broken: () => [15] })), gone = affinity(ctx, 'A', 'B', S, fake({ broken: () => [40] }))
  assert.ok(Math.abs(base - fresh - 0.3) < 1e-9, 'a fresh breach costs w.broken'); assert.ok(Math.abs(base - old - 0.15) < 1e-9, 'half-faded at half the memory'); assert.equal(gone, base, 'forgotten')
})
