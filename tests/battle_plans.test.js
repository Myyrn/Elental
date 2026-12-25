// Battle Plans (war__kb: Battle Plans) and the Region ledger's dominance rule (ui__kb Rule 46).
import test from 'node:test'
import assert from 'node:assert/strict'
import { makeCtx } from '../src/engine/engine.js'
import { registerPlanActions, runBattlePlans } from '../src/modules/war/plans.js'
import { passesFort, isContinuous } from '../src/modules/war/forts.js'
import { dominantNations } from '../src/ui/scope.js'
import { splitArmies } from '../src/ui/split.js'
import { ruleset, modules, registry, makeState } from './fixtures.js'
if (!registry.types.has('setBattlePlan')) registerPlanActions(registry)

function setup() {
  const base = makeState(), ctx = makeCtx(structuredClone(base), ruleset, { modules, registry, start: base }), s = ctx.state, P = s.world.provinces
  const from = Object.keys(P).find(p => P[p].owner && ctx.derive.worldmap.neighbors(p).some(n => P[n]?.owner === P[p].owner && P[n].terrain !== 'Sea' && P[n].terrain !== 'Mountain'))
  s.countries ??= Object.fromEntries([...new Set(Object.values(P).map(p => p.owner).filter(Boolean))].map(c => [c, {}]))
  s.countries.Z ??= {}
  const me = P[from].owner, to = ctx.derive.worldmap.neighbors(from).find(n => P[n]?.owner === me && P[n].terrain !== 'Sea' && P[n].terrain !== 'Mountain')
  s.war ??= {}; for (const k of ['units', 'armies', 'occupations', 'sieges']) s.war[k] ??= {}
  s.war.units.u1 = { id: 'u1', army: 'a1', pool: 'Shock Infantry', n: 100, cohesion: 1, supply: 1 }
  s.war.armies.a1 = { id: 'a1', owner: me, units: ['u1'], position: from, path: [], destination: null }
  const run = (type, params) => { const a = { type, actor: { kind: 'government', country: me }, params }, v = registry.get(type).validate(ctx, a); assert.ok(v.ok, v.reasons?.join()); registry.get(type).apply(ctx, a) }
  return { ctx, s, me, from, to, run, army: s.war.armies.a1, id: `bp.${me}.1` }
}

test('a capture_province plan on an own province marches there and sets the stance; a manual order comes first', () => {
  const w = setup()
  w.run('setBattlePlan', { planId: w.id, objective: 'capture_province', target: w.to, setting: 'cautious' })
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

test('eliminate takes several enemies and optional Regions', () => {
  const w = setup(), foe = 'Z', region = w.s.world.regionSnapshot.assignment[w.from]
  const check = target => registry.get('setBattlePlan').validate(w.ctx, { actor: { country: w.me }, params: { planId: w.id, objective: 'eliminate', target, setting: 'balanced' } }).ok
  assert.equal(check({ countries: [foe], regions: [] }), true); assert.equal(check({ countries: [foe], regions: [region] }), true)
  assert.equal(check({ countries: [], regions: [region] }), false); assert.equal(check({ countries: [w.me], regions: [] }), false)
})

test('an occupied fortress passes the occupier and not its builder', () => {
  const w = setup(), foe = 'Z', e = { a: w.from, b: w.to, fortress: true, owner: w.me, home: w.from }
  w.s.war.occupations = {}; assert.equal(passesFort(w.ctx, w.me, e), true); assert.equal(passesFort(w.ctx, foe, e), false)
  w.s.war.occupations[w.from] = { occupier: foe }; assert.equal(passesFort(w.ctx, w.me, e), false); assert.equal(passesFort(w.ctx, foe, e), true)
  w.s.diplomacy ??= {}; (w.s.diplomacy.treaties ??= []).push({ status: 'active', kind: 'MilitaryAccess', grantor: foe, parties: [foe, w.me] })
  assert.equal(passesFort(w.ctx, w.me, e), true)
})

test('borders are continuous when they share a corner', () => {
  const ring = { A: ['B', 'C'], B: ['A', 'C'], C: ['A', 'B', 'D'], D: ['C'] }, adjacent = (x, y) => ring[x].includes(y)
  assert.equal(isContinuous([['A', 'B'], ['A', 'C']], adjacent), true); assert.equal(isContinuous([['A', 'B'], ['C', 'D']], adjacent), false)
})

test('defend the whole country takes a list of Countries; none named means the owner', () => {
  const w = setup(), check = target => registry.get('setBattlePlan').validate(w.ctx, { actor: { country: w.me }, params: { planId: w.id, objective: 'defend_country', target, setting: 'balanced' } }).ok
  assert.equal(check(null), true); assert.equal(check({ countries: [w.me, 'Z'] }), true)
  assert.equal(check({ countries: [] }), false); assert.equal(check({ countries: ['nobody'] }), false)
})

test('auto-assign splits loose armies by strength', () => {
  const armies = [{ id: 'a', men: 100, plan: null }, { id: 'b', men: 60, plan: null }, { id: 'c', men: 50, plan: null }, { id: 'd', men: 10, plan: 'p1' }]
  assert.deepEqual(splitArmies([{ id: 'p1' }, { id: 'p2' }], armies.slice(0, 3), armies), [['a', 'p2'], ['b', 'p1'], ['c', 'p1']])
  assert.deepEqual(splitArmies([], armies, armies), [])
})
