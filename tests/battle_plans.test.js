// Battle Plans (war__kb: Battle Plans) and the Region ledger's dominance rule (ui__kb Rule 46).
import test from 'node:test'
import assert from 'node:assert/strict'
import { makeCtx } from '../src/engine/engine.js'
import { registerPlanActions, runBattlePlans } from '../src/modules/war/plans.js'
import { dominantNations } from '../src/ui/scope.js'
import { ruleset, modules, registry, makeState } from './fixtures.js'
if (!registry.types.has('setBattlePlan')) registerPlanActions(registry)

function setup() {
  const base = makeState(), ctx = makeCtx(structuredClone(base), ruleset, { modules, registry, start: base }), s = ctx.state, P = s.world.provinces
  const from = Object.keys(P).find(p => P[p].owner && ctx.derive.worldmap.neighbors(p).some(n => P[n]?.owner === P[p].owner && P[n].terrain !== 'Sea' && P[n].terrain !== 'Mountain'))
  const me = P[from].owner, to = ctx.derive.worldmap.neighbors(from).find(n => P[n]?.owner === me && P[n].terrain !== 'Sea' && P[n].terrain !== 'Mountain')
  s.war ??= {}; for (const k of ['units', 'armies', 'occupations', 'sieges']) s.war[k] ??= {}
  s.war.units.u1 = { id: 'u1', army: 'a1', pool: 'Shock Infantry', n: 100, cohesion: 1, supply: 1 }
  s.war.armies.a1 = { id: 'a1', owner: me, units: ['u1'], position: from, path: [], destination: null }
  const run = (type, params) => { const a = { type, actor: { kind: 'government', country: me }, params }, v = registry.get(type).validate(ctx, a); assert.ok(v.ok, v.reasons?.join()); registry.get(type).apply(ctx, a) }
  return { ctx, s, me, from, to, run, army: s.war.armies.a1, id: `bp.${me}.1` }
}

test('a capture plan on an own province marches there and sets the stance; a manual order comes first', () => {
  const w = setup()
  w.run('setBattlePlan', { planId: w.id, objective: 'capture', target: w.to, setting: 'cautious' })
  w.run('assignBattlePlan', { armyId: 'a1', planId: w.id })
  Object.assign(w.army, { manual: true, path: [w.from], destination: w.from }); runBattlePlans(w.ctx)
  assert.equal(w.army.destination, w.from, 'the manual order is left alone')
  w.army.path = []; runBattlePlans(w.ctx)
  assert.equal(w.army.destination, w.to); assert.equal(w.s.war.units.u1.stance, 'cautious'); assert.equal(w.army.manual, undefined)
  w.run('deleteBattlePlan', { planId: w.id })
  assert.equal(w.army.plan, undefined); assert.equal(w.s.war.units.u1.stance, 'balanced'); assert.deepEqual(w.army.path, [])
})

test('dominant nations: each within 10 points of the one above, at most three', () => {
  const of = (...p) => dominantNations(p.map((population, i) => ({ nation: `n${i}`, population }))).map(x => x[0])
  assert.deepEqual(of(40, 31, 22, 7), ['n0', 'n1', 'n2']); assert.deepEqual(of(60, 40), ['n0']); assert.deepEqual(of(25, 25, 25, 25), ['n0', 'n1', 'n2'])
})
