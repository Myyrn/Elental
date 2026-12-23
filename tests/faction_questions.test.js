// Questions belong to factions (designer 2026-12-23): one per Country and issue, named by the issue and its three biggest contributors.
import test from 'node:test'
import assert from 'node:assert/strict'
import { makeCtx } from '../src/engine/engine.js'
import { factionName } from '../src/modules/polity/derive.js'
import { updateMomentum, step5, QUESTION_REOPEN } from '../src/modules/polity/step.js'
import { ruleset, modules, registry, makeState } from './fixtures.js'

function world() {
  const s = makeState(); for (const n of ['v', 'k']) { const c = s.polity.cells[`${n}|peasants|r1`]; c.grievance = { subsistence: 0.9 }; c.satisfaction = { subsistence: 0, comfort: 0, luxury: 0 } }
  return { s, ctx: makeCtx(s, ruleset, { modules, registry, start: s }) } }

test('two cells pressing on one issue raise one Question; a single cell is a faction too', () => {
  const { s, ctx } = world(), qs = ctx.derive.polity.factionQuestions()
  assert.equal(qs.length, 1); assert.equal(qs[0].key, 'A|subsistence'); assert.equal(qs[0].cells.length, 2)
  s.polity.cells['k|peasants|r1'].grievance = {}; ctx.bump()
  assert.deepEqual(ctx.derive.polity.factionQuestions()[0].cells, ['v|peasants|r1'])
})

test('the name is the issue and the three biggest contributors, in order', () => {
  assert.equal(factionName('identity_autonomy', ['a|x|r1', 'b|x|r2', 'c|y|r3', 'd|y|r4']), 'identity autonomy: a x r1, b x r2, c y r3 +1 more')
  const { ctx } = world(), [q] = ctx.derive.polity.factionQuestions()
  assert.ok(q.members[0].share >= q.members[1].share); assert.equal(q.name, factionName('subsistence', q.cells))
})

test('a debate that ended can be raised again after QUESTION_REOPEN turns, not before', () => {
  const { s, ctx } = world(), [claim] = ctx.derive.polity.questions(); s.admin.governments.A.standing = ['A|subsistence']
  updateMomentum(ctx, claim); s.admin.governments.A.standing = []; s.meta.turn += 1; ctx.bump(); updateMomentum(ctx, claim)
  const d = s.polity.debate['A|subsistence']; assert.equal(d.expired, true); assert.equal(d.ended, s.meta.turn)
  s.meta.turn += QUESTION_REOPEN - 1; ctx.bump(); step5(ctx); assert.ok(s.polity.debate['A|subsistence'])
  s.meta.turn += 1; ctx.bump(); step5(ctx); assert.equal(s.polity.debate['A|subsistence'], undefined)
})
