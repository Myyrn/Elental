// AI-War Rules 14–16 (ai/aiFormation.js): objectives, splitting, re-sorting. WRITTEN 2026-12-19. Fake ctx; distances are injected.
import test from 'node:test'
import assert from 'node:assert/strict'
import { planFront, formationOrders, sortDrift } from '../src/modules/ai/aiFormation.js'
import { autoSort, getTemplate } from '../src/modules/war/templates.js'
const unit = (id, pool, n, detachment = 'center') => ({ id, pool, n, detachment })
const army = (id, owner, units, o = {}) => ({ id, owner, units, position: 'p0', path: [], ...o })
const mk = ({ armies, units, provinces = {} } = {}) => ({ ruleset: { tuning: {} }, registry: { get: () => ({ validate: () => ({ ok: true }) }) },
  state: { meta: { turn: 4 }, countries: { a: {}, b: {} }, world: { provinces: { p0: { owner: 'a' }, q1: { owner: 'b' }, q2: { owner: 'b' }, q3: { owner: 'b' }, ...provinces } },
    war: { units, occupations: {}, wars: [{ a: 'a', b: 'b', active: true }], armies: Object.fromEntries(armies.map(x => [x.id, x])) } } })
const D = { q1: 1, q2: 2, q3: 3 }, distance = (ctx, a, p) => (p === a.position ? 0 : D[p] ?? null)
const plan = (c, mine) => planFront(c, 'a', mine, ['b'], distance)
test('objectives: each idle army takes the nearest objective nobody has; a marching army keeps its destination', () => {
  const units = { u1: unit('u1', 'Inf', 100), u2: unit('u2', 'Inf', 100), u3: unit('u3', 'Inf', 100) }, mine = [army('a1', 'a', ['u1']), army('a2', 'a', ['u2']), army('a3', 'a', ['u3'], { path: ['q3'], destination: 'q3' })]
  const c = mk({ armies: mine, units }); c.derive = { worldmap: {} }
  // enemy objectives come from controller(): give the enemy ownership of q1..q3
  const p = plan(c, mine); assert.deepEqual(p.target, { a3: 'q3', a1: 'q1', a2: 'q2' }); assert.deepEqual(p.free, [])
})
const orders = (c, mine, o = {}) => { const pl = plan(c, mine); return formationOrders(c, 'a', mine, ['b'], pl, o.merge ?? null) }
test('objective orders: only with two armies or more, to the plan\'s target; none for a lone army', () => {
  const units = { u1: unit('u1', 'Inf', 100), u2: unit('u2', 'Inf', 100) }, two = [army('a1', 'a', ['u1']), army('a2', 'a', ['u2'])]
  const t = orders(mk({ armies: two, units }), two).filter(o => o.type === 'orderMove'); assert.deepEqual(t.map(o => [o.params.armyId, o.params.to]), [['a1', 'q1'], ['a2', 'q2']])
  assert.ok(t.every(o => o.id.startsWith('ai.a.objective.')), 'ids sort after `simpleWar`\'s `move`')
  const one = [army('a1', 'a', ['u1'])]; assert.equal(orders(mk({ armies: one, units }), one).filter(o => o.type === 'orderMove').length, 0)
})
test('split: an idle army that dwarfs the enemy detaches its smallest Contingents (at most 40%) while an objective is free; not otherwise', () => {
  const units = { u1: unit('u1', 'Inf', 30), u2: unit('u2', 'Inf', 30), u3: unit('u3', 'Inf', 40), u4: unit('u4', 'Inf', 100), e1: unit('e1', 'Inf', 50) }
  const big = army('a1', 'a', ['u1', 'u2', 'u3', 'u4']), foe = army('b1', 'b', ['e1'], { position: 'q1' }), c = mk({ armies: [big, foe], units })
  const s = orders(c, [big]).filter(o => o.type === 'splitArmy'); assert.equal(s.length, 1); assert.deepEqual(s[0].params, { armyId: 'a1', unitIds: ['u1', 'u2'] })       // 60 of 200 men: the 40% cap is 80, u3 would make 100
  const strong = mk({ armies: [big, army('b1', 'b', ['e1'], { position: 'q1' })], units: { ...units, e1: unit('e1', 'Inf', 90) } }); assert.equal(orders(strong, [big]).filter(o => o.type === 'splitArmy').length, 0, 'not 2.5 times the enemy')
  const noFree = mk({ armies: [big], units, provinces: { q2: { owner: 'a' }, q3: { owner: 'a' } } }); const f2 = mk({ armies: [big, foe], units, provinces: { q2: { owner: 'a' }, q3: { owner: 'a' } } })
  assert.equal(orders(f2, [big]).filter(o => o.type === 'splitArmy').length, 0, 'the army takes the only objective: none free')
  const fighting = army('a1', 'a', ['u1', 'u2', 'u3', 'u4'], { position: 'q1' }); assert.equal(orders(mk({ armies: [fighting, foe], units }), [fighting]).filter(o => o.type === 'splitArmy').length, 0, 'in a fight')
  const marching = army('a1', 'a', ['u1', 'u2', 'u3', 'u4'], { path: ['q1'], destination: 'q1' }); assert.equal(orders(mk({ armies: [marching, foe], units }), [marching]).filter(o => o.type === 'splitArmy').length, 0, 'marching')
})
test('re-sort: an idle army whose Contingents the Default template would move is sorted again; a sorted one is left; the merge pair is skipped', () => {
  const units = { c: unit('c', 'Cavalry', 20), s1: unit('s1', 'Skirmishers', 20), i1: unit('i1', 'Shock Infantry', 80), i2: unit('i2', 'Shock Infantry', 80) }
  const a1 = army('a1', 'a', ['c', 's1', 'i1', 'i2']), c = mk({ armies: [a1], units })
  assert.ok(sortDrift(c, a1) > 0.1); const r = orders(c, [a1]).filter(o => o.type === 'resortArmy'); assert.deepEqual(r.map(o => o.params), [{ armyId: 'a1', templateId: 'Default' }])
  assert.equal(orders(c, [a1], { merge: { params: { from: 'a1', into: 'x' } } }).filter(o => o.type === 'resortArmy').length, 0)
  autoSort(c, a1, getTemplate(c, 'a')); assert.equal(sortDrift(c, a1), 0, 'once sorted it is stable'); assert.equal(orders(c, [a1]).filter(o => o.type === 'resortArmy').length, 0)
})
