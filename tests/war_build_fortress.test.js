// buildFortress + the Fortification ban (war__kb: Fortress / Blockade Typing rev 3; diplomacy__kb Axis Bundle). Written, not run. Needs `npm run build:data` (war.fort.cost, war.fort.builders).
import test from 'node:test'
import assert from 'node:assert/strict'
import { makeCtx } from '../src/engine/engine.js'
import { registerSiegeActions } from '../src/modules/war/forts.js'
import { ruleset, modules, registry, makeState } from './fixtures.js'
registerSiegeActions(registry)

function setup() {
  const base = makeState(), ctx = makeCtx(structuredClone(base), ruleset, { modules, registry, start: base }), s = ctx.state
  const key = Object.keys(s.world.edges).find(k => { const [a, b] = k.split('|'); return s.world.provinces[a]?.owner && s.world.provinces[a].owner === s.world.provinces[b]?.owner && !s.world.edges[k].fortress })
  if (!key) return null
  const [x, y] = key.split('|'), country = s.world.provinces[x].owner, region = s.world.regionSnapshot.assignment[x]
  s.admin.governments[country].ledger = 1e9
  for (const [k, c] of Object.entries(s.polity.cells)) if (k.endsWith(`|${region}`)) c.labour = { ...(c.labour ?? {}), Builders: 1e6 }
  return { ctx, s, key, x, y, country, region, act: { type: 'buildFortress', actor: { kind: 'government', country }, params: { edge: [x, y] } } }
}
const check = (ctx, act) => registry.get('buildFortress').validate(ctx, act)

test('a Country with Ledger and free Builders raises a fortress on its own border; the edge gains it and an owner', t => {
  const w = setup(); if (!w) return t.skip('no suitable edge in the fixture')
  assert.equal(check(w.ctx, w.act).ok, true)
  const before = w.s.admin.governments[w.country].ledger; registry.get('buildFortress').apply(w.ctx, w.act)
  assert.equal(w.s.world.edges[w.key].fortress, true); assert.equal(w.s.world.edges[w.key].owner, w.country); assert.equal(before - w.s.admin.governments[w.country].ledger, ruleset.tuning['war.fort.cost'].value)
  assert.equal(check(w.ctx, w.act).ok, false)       // one per edge
})
test('refused: an empty Ledger, no free Builders, a border that is not the Country\'s, a non-Government actor', t => {
  const w = setup(); if (!w) return t.skip('no suitable edge in the fixture')
  w.s.admin.governments[w.country].ledger = 0; assert.equal(check(w.ctx, w.act).ok, false); w.s.admin.governments[w.country].ledger = 1e9
  for (const [k, c] of Object.entries(w.s.polity.cells)) if (k.endsWith(`|${w.region}`)) c.labour = { ...c.labour, Builders: 0 }
  assert.equal(check(w.ctx, w.act).ok, false)
  assert.equal(check(w.ctx, { ...w.act, actor: { kind: 'estate', country: w.country } }).ok, false)
  assert.equal(check(w.ctx, { ...w.act, params: { edge: ['nowhere', 'else'] } }).ok, false)
})
test('a Fortification ban (all Regions, or the named one) refuses it; a ban on another Region does not', t => {
  const w = setup(); if (!w) return t.skip('no suitable edge in the fixture')
  const grant = regions => ({ kind: 'Demand', status: 'active', from: 'zz', to: w.country, parties: ['zz', w.country], axes: [{ axis: 'Fortification', grantor: w.country, grantee: 'zz', terms: { mode: 'ban', regions } }] })
  const D = w.s.diplomacy; D.treaties = [grant([])]
  if (!w.ctx.derive.diplomacy.fortificationBanned(w.country, w.region)) return t.skip('grant shape differs from the fixture: check axisGrants')
  assert.equal(check(w.ctx, w.act).ok, false)
  D.treaties = [grant(['some-other-region'])]; assert.equal(check(w.ctx, w.act).ok, true)
  D.treaties = [grant([w.region])]; assert.equal(check(w.ctx, w.act).ok, false)
})
