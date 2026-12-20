// The reverse Settled -> Frontier step and the Arctic Fish coastal rule (world_map__kb rev 8, proposed 2026-12-19). Written, not run. The `settle` arrival payment has no test of its own yet.
import test from 'node:test'
import assert from 'node:assert/strict'
import { makeCtx } from '../src/engine/engine.js'
import { demoteSettled } from '../src/modules/worldmap/migration.js'
import { resourceYield } from '../src/modules/economics/derive.js'
import { ruleset, modules, registry, makeState } from './fixtures.js'
const mk = () => { const base = makeState(), ctx = makeCtx(structuredClone(base), ruleset, { modules, registry, start: base }); return { ctx, s: ctx.state } }
const pick = s => Object.values(s.world.provinces).find(p => p.habitability === 'Settled' && p.population > 0)

test('a seeded Settled province keeps its status (its peak is its own population)', () => {
  const { ctx, s } = mk(), p = pick(s); if (!p) return
  demoteSettled(ctx); assert.equal(p.habitability, 'Settled'); assert.equal(p.peakPop, p.population)
})
test('after losing more than 1 - settle.reverseShare of its peak a Settled province is Frontier again, owner kept; a small dip does nothing', () => {
  const { ctx, s } = mk(), p = pick(s); if (!p) return
  const share = ruleset.tuning['settle.reverseShare'].value, owner = p.owner, peak = p.population
  demoteSettled(ctx); p.population = peak * (share + 0.05); demoteSettled(ctx); assert.equal(p.habitability, 'Settled')
  p.population = peak * (share - 0.05); demoteSettled(ctx)
  assert.equal(p.habitability, 'Claimed/Frontier'); assert.equal(p.owner, owner); assert.equal(p.peakPop, undefined)
})
test('Frontier and Wasteland provinces are never touched by the reverse step', () => {
  const { ctx, s } = mk(), q = Object.values(s.world.provinces).find(p => p.habitability !== 'Settled'); if (!q) return
  const h = q.habitability; q.population = 0; demoteSettled(ctx); assert.equal(q.habitability, h)
})
test('Arctic Fish: the favor counts only on a coastal province; other goods and terrains are unchanged', () => {
  const { ctx } = mk(), fav = ruleset.terrain.Arctic.favor.Fish, base = ctx.T('yield.baseline')
  assert.deepEqual(ruleset.terrain.Arctic.coastalOnly, ['Fish'])
  assert.equal(resourceYield(ctx, { terrain: 'Arctic', waterSource: 'coastal', forestation: 0 }, 'Fish'), base + fav)
  assert.equal(resourceYield(ctx, { terrain: 'Arctic', waterSource: 'none', forestation: 0 }, 'Fish'), base)
  assert.equal(resourceYield(ctx, { terrain: 'Arctic', waterSource: 'none', forestation: 0 }, 'Hides'), base + ruleset.terrain.Arctic.favor.Hides)
  assert.equal(resourceYield(ctx, { terrain: 'Wetland', waterSource: 'none', forestation: 0 }, 'Fish'), base + ruleset.terrain.Wetland.favor.Fish)
})
