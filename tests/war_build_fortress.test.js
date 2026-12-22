// buildFortress + the Fortification ban (war__kb: Fortress / Blockade Typing rev 3; diplomacy__kb Axis Bundle). Written, not run. Needs `npm run build:data` (war.fort.cost, war.fort.builders).
import test from 'node:test'
import assert from 'node:assert/strict'
import { makeCtx } from '../src/engine/engine.js'
import { edgeKey } from '../src/modules/worldmap/hex.js'
import { registerSiegeActions } from '../src/modules/war/forts.js'
import { ruleset, modules, registry, makeState } from './fixtures.js'
registerSiegeActions(registry)

function setup() {
  const base = makeState(), ctx = makeCtx(structuredClone(base), ruleset, { modules, registry, start: base }), s = ctx.state
  const own = p => s.world.provinces[p]?.owner
  let key = Object.keys(s.world.edges).find(k => { const [a, b] = k.split('~'); return own(a) && own(a) === own(b) && !s.world.edges[k].fortress })
  if (!key) { const pairs = Object.keys(s.world.provinces).flatMap(a => ctx.derive.worldmap.neighbors(a).filter(b => a < b && own(a) && own(a) === own(b)).map(b => [a, b]))      // the fixture world has no edge records: write one
    if (pairs.length) { key = edgeKey(...pairs[0]); s.world.edges[key] = { type: 'plain' } } }
  if (!key) return null
  const [x, y] = key.split('~'), country = s.world.provinces[x].owner, region = s.world.regionSnapshot.assignment[x]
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
  assert.equal(check(w.ctx, w.act).ok, false)
})
test('refused: an empty Ledger, no free Builders, a border that is not the Country\'s, a non-Government actor', t => {
  const w = setup(); if (!w) return t.skip('no suitable edge in the fixture')
  w.s.admin.governments[w.country].ledger = 0; assert.equal(check(w.ctx, w.act).ok, false); w.s.admin.governments[w.country].ledger = 1e9
  for (const [k, c] of Object.entries(w.s.polity.cells)) if (k.endsWith(`|${w.region}`)) c.labour = { ...c.labour, Builders: 0 }
  assert.equal(check(w.ctx, w.act).ok, false)
  assert.equal(check(w.ctx, { ...w.act, actor: { kind: 'estate', country: w.country } }).ok, false)
  assert.equal(check(w.ctx, { ...w.act, params: { edge: ['nowhere', 'else'] } }).ok, false)
})
test('a Fortification ban (all Regions, or the named one) refuses it; a ban on another Region does not', async () => {
  // needs the Diplomacy module, which the light fixture lacks: boot the demo scenario instead
  const { EngineClient } = await import('../src/client/engineClient.js'), { readPackage } = await import('../src/data/loaders/readPackage.js'), { readFileSync } = await import('node:fs')
  const readJson = async p => JSON.parse(readFileSync(new URL('../' + p, import.meta.url)))
  const c = new EngineClient(); await c.init(await readPackage(readJson, 'scenarios/demo'), await readJson('data/ruleset.json')); const ctx = c.ctx(), s = ctx.state      // ctx() is a copy of the state: edit the copy
  const own = p => s.world.provinces[p]?.owner
  const pair = Object.keys(s.world.provinces).flatMap(a => ctx.derive.worldmap.neighbors(a).filter(b => a < b && own(a) && own(a) === own(b)).map(b => [a, b]))[0]
  const [x, y] = pair, country = own(x), region = s.world.regionSnapshot.assignment[x]; s.admin.governments[country].ledger = 1e9
  for (const [k, cell] of Object.entries(s.polity.cells)) if (k.endsWith(`|${region}`)) cell.labour = { ...(cell.labour ?? {}), Builders: 1e6 }
  const act = { type: 'buildFortress', actor: { kind: 'government', country }, params: { edge: [x, y] } }, chk = () => ctx.registry.get('buildFortress').validate(ctx, act)
  const grant = regions => ({ kind: 'Demand', status: 'active', from: 'zz', to: country, parties: ['zz', country], axes: [{ axis: 'Fortification', grantor: country, grantee: 'zz', terms: { mode: 'ban', regions } }] })
  assert.equal(chk().ok, true, JSON.stringify(chk()) + ' free to build without a ban')
  s.diplomacy.treaties = [grant([])]; ctx.bump(); assert.equal(chk().ok, false)
  s.diplomacy.treaties = [grant(['some-other-region'])]; ctx.bump(); assert.equal(chk().ok, true)
  s.diplomacy.treaties = [grant([region])]; ctx.bump(); assert.equal(chk().ok, false)
})
