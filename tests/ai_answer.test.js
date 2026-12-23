// AI Governments answer debated Questions (ai/aiAnswer.js; the slate's consumer 6, proposed 2026-12-09). WRITTEN, first run 2026-12-09 in the session sandbox.
// Same fixture world as tests/decision.test.js: one Region, v and k press on subsistence, v's Question is debated in the Region's assembly.
import test from 'node:test'
import assert from 'node:assert/strict'
import { makeCtx } from '../src/engine/engine.js'
import { registerAdministrationActions } from '../src/modules/administration/actions.js'
import { registerPolityActions } from '../src/modules/polity/actions.js'
import { openDebates } from '../src/modules/administration/queue.js'
import { decideDebates } from '../src/modules/administration/decision.js'
import { aiAnswerOrders, answerFor } from '../src/modules/ai/aiAnswer.js'
import { tuning, ruleset, modules, registry, makeState } from './fixtures.js'
registerAdministrationActions(registry); if (!registry.types.has('setTaxLaw')) registerPolityActions(registry)
const fk = q => `A|${q.need}`      // the key of the faction Question a cell's claim belongs to
const T = k => tuning[k].value, mkCtx = s => makeCtx(s, ruleset, { modules, registry, start: s })
const cell = (s, n) => s.polity.cells[`${n}|peasants|r1`], ZERO = { subsistence: 0, comfort: 0, luxury: 0 }
const rights = (id, nations) => nations.map(n => ({ scope: { kind: 'cell', nation: n, estate: 'peasants', region: 'r1' }, value: true, declaredTurn: 0 }))
function world({ tax = true, player = false, enabled = true } = {}) {
  const s = makeState(); for (const n of ['v', 'k']) { const c = cell(s, n); c.grievance = { subsistence: 0.9 }; c.satisfaction = { ...ZERO } }
  s.admin.governments.A.controlSupply = 100; s.admin.governments.A.coordinationSupply = 10 / T('assembly.k'); s.admin.governments.A.ledger = 1000
  s.polity.law.A.rights.Petition = rights('Petition', ['v', 'k'])
  if (tax) (s.polity.law.A.duties.Taxation ??= []).push({ scope: { kind: 'empire' }, value: { market: 0.2, wealth: 0.1 }, declaredTurn: 0 })
  s.countries = { A: { isPlayer: player } }; ruleset.aiPolity = enabled ? { enabled: true } : undefined
  const ctx = mkCtx(s), q = ctx.derive.polity.factionQuestions().find(x => x.need === 'subsistence')
  s.admin.governments.A.attention = [{ questionKey: fk(q), coordinationCommitted: 10 }]
  openDebates(ctx); ctx.bump(); s.meta.turn += 1; ctx.bump()
  return { s, ctx, q } }
const run = (ctx, o) => { const t = registry.get(o.type); const v = t.validate(ctx, o); assert.equal(v.ok, true, 'the AI order is valid: ' + JSON.stringify(v.reasons)); t.apply(ctx, o); ctx.bump() }

test('a debated material Question of an AI Country gets one tax-cut answer, scoped to the faction that raised it, by the ordinary proposeAnswer order', () => {
  const { s, ctx, q } = world(), orders = aiAnswerOrders(ctx); assert.equal(orders.length, 1)
  const o = orders[0]; assert.equal(o.type, 'proposeAnswer'); assert.deepEqual(o.actor, { kind: 'government', country: 'A' }); assert.equal(o.params.questionKey, fk(q))
  const a = o.params.act; assert.equal(a.type, 'setTaxLaw'); assert.deepEqual(a.params.scope, { kind: 'region', region: 'r1' })
  const keep = 1 - T('ai.answer.cut'); assert.ok(Math.abs(a.params.market - 0.2 * keep) < 1e-6 && Math.abs(a.params.wealth - 0.1 * keep) < 1e-6, 'a cut of ai.answer.cut off both current rates')
  run(ctx, o); assert.equal(s.polity.debate[fk(q)].proposal.act.type, 'setTaxLaw'); assert.deepEqual(aiAnswerOrders(ctx), [], 'one answer per debate: not asked again')
})

test('no AI answer: the module is off, the Country is a player, the debate is closed, or there is nothing to cut', () => {
  assert.deepEqual(aiAnswerOrders(world({ enabled: false }).ctx), [], 'off unless ruleset.aiPolity.enabled')
  assert.deepEqual(aiAnswerOrders(world({ player: true }).ctx), [], 'a player Government decides for itself')
  const w = world(); w.s.polity.debate[fk(w.q)].expired = true; assert.deepEqual(aiAnswerOrders(w.ctx), [])
  const z = world({ tax: false }); assert.equal(answerFor(z.ctx, z.q), null, 'no tax to cut'); assert.deepEqual(aiAnswerOrders(z.ctx), [])
  const f = world(); assert.equal(answerFor(f.ctx, { ...f.q, need: 'fairness' }), null, 'a non-material need gets no AI answer in alpha')
})

test('the answer goes through the same vote as a player\'s: holders who gain from the cut carry it at step 6', () => {
  const { s, ctx, q } = world(); run(ctx, aiAnswerOrders(ctx)[0])
  const done = decideDebates(ctx); const d = s.polity.debate[fk(q)]
  assert.equal(done.includes(fk(q)) || !!d.decided, true, 'v gains from the cut and holds the agenda strength; k is untouched by it: two thirds of the voting Weight is needed')
})
