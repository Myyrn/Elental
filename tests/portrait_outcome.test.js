// Portrait outcome term (internal_politics__kb: Government Portrait rev 4, proposed). Needs `npm run build:data` (portrait.lag, outcomeMin, outcomeFull, stakesMin).
import test from 'node:test'
import assert from 'node:assert/strict'
import { makeCtx } from '../src/engine/engine.js'
import { parseCellKey } from '../src/kernel/ids.js'
import { registerPolityActions } from '../src/modules/polity/actions.js'
import { judgePortrait } from '../src/modules/polity/portrait.js'
import { ruleset, modules, registry, makeState } from './fixtures.js'
registerPolityActions(registry)

const AX = 'extraction_investment'
const near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) < e, `${a} !~ ${b}`)
const T = k => ruleset.tuning[k].value
function setup(affected = []) {
  const base = makeState(), keys = Object.keys(base.polity.cells), turn0 = base.meta.turn
  const ctx = makeCtx(structuredClone(base), ruleset, { modules, registry, start: base }), s = ctx.state     // the test mutates ctx.state, the live state
  const mine = keys.filter(k => ctx.derive.worldmap.regionOwner(parseCellKey(k).region) === 'A')
  for (const k of mine) s.polity.cells[k].satisfaction = { subsistence: 0.5, comfort: 0.5, luxury: 0.5 }
  s.polity.log = [{ id: 'e1', actor: { kind: 'government', country: 'A' }, action_type: 'setTaxLaw', visibility: 'public', turn: turn0, affected_cells: affected.length ? affected : [], loads: { [AX]: 1 } }]
  return { s, ctx, mine, turn0 }
}
const modsOf = s => s.polity.portrait?.A?.[AX]?.mods ?? []

test('the act made this turn is stamped with sat0 and its stakes, and nothing moves yet', () => {
  const { s, ctx } = setup(); judgePortrait(ctx)
  near(s.polity.log[0].sat0, 0.5); assert.ok(s.polity.log[0].stakes > 0); assert.equal(modsOf(s).length, 0)
})
test('before portrait.lag turns pass nothing is judged', () => {
  const { s, ctx, turn0 } = setup(); judgePortrait(ctx)
  s.meta.turn = turn0 + T('portrait.lag') - 1; judgePortrait(ctx); assert.equal(s.polity.log[0].judged, undefined); assert.equal(modsOf(s).length, 0)
})
test('success: satisfaction rose by outcomeFull or more -> a full-size step toward the pole the act acted on', () => {
  const { s, ctx, mine, turn0 } = setup(); judgePortrait(ctx)
  for (const k of mine) s.polity.cells[k].satisfaction = { subsistence: 0.5 + T('portrait.outcomeFull'), comfort: 0.5 + T('portrait.outcomeFull'), luxury: 0.5 + T('portrait.outcomeFull') }
  s.meta.turn = turn0 + T('portrait.lag'); judgePortrait(ctx)
  const m = modsOf(s); assert.equal(m.length, 1); assert.ok(m[0].value > 0 && m[0].value <= T('portrait.reinforce') + 1e-12); assert.equal(s.polity.log[0].judged, true)
})
test('failure: satisfaction fell -> the step goes the other way; a small change below outcomeMin does nothing; an act is judged once', () => {
  const { s, ctx, mine, turn0 } = setup(); judgePortrait(ctx)
  for (const k of mine) s.polity.cells[k].satisfaction = { subsistence: 0.4, comfort: 0.4, luxury: 0.4 }
  s.meta.turn = turn0 + T('portrait.lag'); judgePortrait(ctx); judgePortrait(ctx)
  const m = modsOf(s); assert.equal(m.length, 1); assert.ok(m[0].value < 0)
  const w = setup(); judgePortrait(w.ctx)
  for (const k of w.mine) w.s.polity.cells[k].satisfaction = { subsistence: 0.5 + T('portrait.outcomeMin') / 2, comfort: 0.5, luxury: 0.5 }
  w.s.meta.turn = w.turn0 + T('portrait.lag'); judgePortrait(w.ctx); assert.equal(modsOf(w.s).length, 0)
})
test('stakes: an act that touched one cell moves the Portrait less than a Country-wide act for the same change', () => {
  const a = setup(); const one = a.mine.slice(0, 1)
  const b = setup(one)
  for (const w of [a, b]) { judgePortrait(w.ctx); for (const k of w.mine) w.s.polity.cells[k].satisfaction = { subsistence: 0.5 + T('portrait.outcomeFull'), comfort: 0.5 + T('portrait.outcomeFull'), luxury: 0.5 + T('portrait.outcomeFull') }; w.s.meta.turn = w.turn0 + T('portrait.lag'); judgePortrait(w.ctx) }
  if (a.mine.length > 1) assert.ok(modsOf(b.s)[0].value < modsOf(a.s)[0].value)
})
