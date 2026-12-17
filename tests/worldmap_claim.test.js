// Claiming unowned land (world_map__kb: Population dynamics, 2026-12-17).
import test from 'node:test'
import assert from 'node:assert/strict'
import { makeCtx } from '../src/engine/engine.js'
import { applyPendingMoves, queueMove } from '../src/modules/worldmap/migration.js'
import { planClaim, checkClaimLand, claimLandProposal } from '../src/modules/worldmap/claim.js'
import { registerWorldmapActions } from '../src/modules/worldmap/actions.js'
import { ruleset, modules, registry, makeState } from './fixtures.js'
registerWorldmapActions(registry)

function world() {
  const s = makeState({ pop: 500 })
  for (const p of Object.keys(s.world.provinces)) s.nations.presence[p] = { v: 250, k: 250 }
  for (const x of [4, 5]) s.world.provinces[`p:${x},0`] = { x, y: 0, terrain: 'Grassland', habitability: 'Wasteland', owner: null, population: 0 }
  for (const c of Object.values(s.polity.cells)) { c.labour.Builders = 8; c.labourCommitted = {}; c.wealth = 100 }
  return s }
const mkCtx = s => makeCtx(s, ruleset, { modules, registry, start: s })
const wealth = s => Object.values(s.polity.cells).reduce((t, c) => t + c.wealth, 0)

test('claim: the Government takes bordering unowned land as frontier and pays the Builders', () => {
  const s = world(), ctx = mkCtx(s), before = wealth(s)
  assert.equal(planClaim(ctx, 'A', 'p:5,0').ok, false)                      // not bordering
  assert.equal(planClaim(ctx, 'A', 'p:0,0').ok, false)                      // already owned
  queueMove(ctx, { kind: 'claim', country: 'A', province: 'p:4,0' })
  assert.equal(applyPendingMoves(ctx).length, 1)
  const p = s.world.provinces['p:4,0']
  assert.equal(p.owner, 'A'); assert.equal(p.habitability, 'Claimed/Frontier'); assert.equal(s.world.regionSnapshot.assignment['p:4,0'], 'r1')
  assert.equal(s.admin.governments.A.ledger, 50); assert.ok(Math.abs(wealth(s) - before - 50) < 1e-9)
})

test('claim: Builders hired once are not hired again in the same turn', () => {
  const s = world(), ctx = mkCtx(s)                                          // 16 free Builders, 10 per claim
  queueMove(ctx, { kind: 'claim', country: 'A', province: 'p:4,0' }); queueMove(ctx, { kind: 'claim', country: 'A', province: 'p:5,0' })
  assert.equal(applyPendingMoves(ctx).length, 1); assert.equal(s.world.provinces['p:5,0'].owner, null)
})

test('claimLand: a motivated cell claims and settles; a content one or a forbidden one does not', () => {
  const s = world(), key = 'v|peasants|r1'
  assert.equal(claimLandProposal(mkCtx(s), key), null)
  s.polity.cells[key].grievance = { subsistence: 0.9 }
  const ctx = mkCtx(s), p = claimLandProposal(ctx, key)
  assert.equal(p.province, 'p:4,0')
  queueMove(ctx, { kind: 'claimLand', cell: key, ...p })
  const [r] = applyPendingMoves(ctx)
  assert.equal(r.moved, 25); assert.equal(s.world.provinces['p:4,0'].population, 25); assert.equal(s.world.provinces['p:4,0'].owner, 'A')
  const f = world(); f.polity.law.A.rights.Settlement = [{ scope: { kind: 'empire' }, value: false, declaredTurn: 0 }]
  assert.equal(checkClaimLand(mkCtx(f), key, { province: 'p:4,0', amount: 25 }).ok, false)
})
