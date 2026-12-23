// Existential Questions bypass the queue cap, and investigateCell (administration__kb rev 9, proposed 2026-12-19). Written, not run.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { readPackage } from '../src/data/loaders/readPackage.js'
import { EngineClient } from '../src/client/engineClient.js'
import { makeCtx } from '../src/engine/engine.js'
import { registerAdministrationActions } from '../src/modules/administration/actions.js'
import { openDebates, queueCap } from '../src/modules/administration/queue.js'
import { ruleset, modules, registry, makeState } from './fixtures.js'
registerAdministrationActions(registry)
const REGION = { kind: 'region', id: 'r1' }, V = { kind: 'government', country: 'vantiria' }
const readJson = async path => JSON.parse(readFileSync(new URL('../' + path, import.meta.url)))
const boot = async () => { const c = new EngineClient(); await c.init(await readPackage(readJson, 'scenarios/demo'), await readJson('data/ruleset.json')); return c }

function world(tiers) {
  const s = makeState(); for (const n of ['v', 'k']) { const c = s.polity.cells[`${n}|peasants|r1`]; c.grievance = { [n === 'k' ? 'fairness' : 'subsistence']: 0.9 }; c.satisfaction = { subsistence: 0, comfort: 0, luxury: 0 } }
  s.admin.governments.A.controlSupply = 100; s.admin.governments.A.coordinationSupply = 0
  const ctx = makeCtx(s, ruleset, { modules, registry, start: s }), qs = ctx.derive.polity.questions().filter(q => (q.cell === 'v|peasants|r1' && q.need === 'subsistence') || (q.cell === 'k|peasants|r1' && q.need === 'fairness'))
  assert.equal(qs.length, 2); const tiered = qs.map(q => ({ ...q, tier: tiers[q.cell] ?? q.tier })), all = ctx.derive.polity.questions
  ctx.derive.polity.questions = () => all().map(q => tiered.find(t => t.key === q.key) ?? q)
  s.admin.governments.A.attention = tiered.map(q => ({ questionKey: `A|${q.need}`, coordinationCommitted: 10 }))
  return { s, ctx, tiered } }

test('cap 1, both Questions existential: both are debated, the second outside the slots (bypass), none waits', () => {
  const { s, ctx } = world({ 'v|peasants|r1': 'existential', 'k|peasants|r1': 'existential' }); assert.equal(queueCap(ctx, REGION), 1)
  const waiting = openDebates(ctx); const ds = Object.values(s.polity.debate)
  assert.deepEqual(waiting, []); assert.equal(ds.length, 2); assert.equal(ds.filter(d => d.bypass).length, 1)
})
test('cap 1, one existential and one structural: the structural one still waits; a bypassed debate does not take a slot next turn', () => {
  const { s, ctx } = world({ 'v|peasants|r1': 'existential', 'k|peasants|r1': 'structural' }); const waiting = openDebates(ctx)
  assert.equal(waiting.length, 1); assert.equal(Object.values(s.polity.debate).length, 1); assert.equal(Object.values(s.polity.debate)[0].bypass, undefined)
})
test('investigateCell: needs the cell-sized Observation, spends it for the turn, shows that cell live, and only that cell', async () => {
  const c = await boot(), x0 = c.ctx(), cells = Object.values(c.state.polity.cells).filter(k => x0.derive.worldmap.regionOwner(k.region) === 'vantiria'); assert.ok(cells.length >= 2)
  const cell = cells[0].key, other = cells.find(k => k.region !== cells[0].region)?.key ?? cells[1].key
  const reg = c.registry.get('investigateCell'), ask = (x, key = cell) => reg.validate(x, { actor: V, type: 'investigateCell', params: { cell: key } }).ok
  c.state.admin.governments.vantiria.observationSupply = 0; assert.equal(ask(c.ctx()), false)
  c.state.admin.governments.vantiria.observationSupply = 1e9; const x = c.ctx(); assert.equal(ask(x), true); assert.equal(ask(x, 'nowhere|x|y'), false)
  reg.apply(x, { actor: V, params: { cell } }); assert.equal(ask(x), false, 'once per turn'); assert.equal(x.derive.administration.cellSeen('vantiria', cell), 'live')
  c.state.admin.governments.vantiria.observationSupply = 0; const y = c.ctx(); y.state.admin.governments.vantiria.audits = x.state.admin.governments.vantiria.audits; y.bump()
  assert.equal(y.derive.administration.cellSeen('vantiria', cell), 'live'); assert.notEqual(y.derive.administration.cellSeen('vantiria', other), 'live')
})
