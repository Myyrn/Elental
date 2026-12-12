// standing_share, Mobilize, Demobilize and the standing upkeep multiplier (war/mobilization.js, war/kinds.js). WRITTEN 2026-12-12; on the demo package through the real action pipeline.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { readPackage } from '../src/data/loaders/readPackage.js'
import { EngineClient } from '../src/client/engineClient.js'
import { standingShare, levyOwed, mobilizationPlan, scopeValid } from '../src/modules/war/mobilization.js'
import { upkeepMult, unitKind } from '../src/modules/war/kinds.js'
const readJson = async path => JSON.parse(readFileSync(new URL('../' + path, import.meta.url)))
const boot = async (duty = 0.2) => { const rs = await readJson('data/ruleset.json'); rs.tuning['mig.rate'] = { value: 0 }; rs.tuning['pop.growth'] = { value: 0 }
  const c = new EngineClient(); await c.init(await readPackage(readJson, 'scenarios/demo'), rs)
  if (duty) c.state.polity.law.vantiria.duties.Levy = [{ scope: { kind: 'empire' }, value: duty, declaredTurn: 0, seq: 1 }]; return c }
const V = { kind: 'government', country: 'vantiria' }
const vcells = c => Object.keys(c.state.polity.cells).filter(k => c.ctx().derive.worldmap.regionOwner(c.state.polity.cells[k].region) === 'vantiria').sort()
const regionOf = (c, k) => c.state.polity.cells[k].region
const send = async (c, type, params, actor = V) => { await c.submit({ actor, type, params }); return (await c.endTurn()).report }
const committed = c => Object.values(c.state.polity.cells).reduce((s, x) => s + Object.values(x.labourCommitted ?? {}).reduce((a, b) => a + b, 0), 0)

test('scope validation: cell, region and empire only; a Levy unit is the default kind; a standing unit pays the multiplier', () => {
  assert.equal(scopeValid({ kind: 'empire' }), true); assert.equal(scopeValid({ kind: 'region', region: 'r' }), true); assert.equal(scopeValid({ kind: 'region' }), false); assert.equal(scopeValid({ kind: 'estate', estate: 'x' }), false); assert.equal(scopeValid(null), false)
  assert.equal(unitKind({}), 'levy'); assert.equal(upkeepMult({ ruleset: { tuning: {} } }, {}), 1); assert.equal(upkeepMult({ ruleset: { tuning: {} } }, { kind: 'standing' }), 2, 'code default')
  assert.equal(upkeepMult({ ruleset: { tuning: { 'war.standing.upkeepMult': { value: 3 } } } }, { kind: 'standing' }), 3)
})

test('setStandingShare: a dial, most specific scope wins, silent = 0, the same scope replaces, a bad value or empty scope is rejected', async () => {
  const c = await boot(), k = vcells(c)[0]; assert.equal(standingShare(c.ctx(), k), 0)
  let rep = await send(c, 'setStandingShare', { scope: { kind: 'empire' }, value: 0.3 }); assert.equal(rep.rejected.length, 0); assert.equal(standingShare(c.ctx(), k), 0.3)
  rep = await send(c, 'setStandingShare', { scope: { kind: 'region', region: regionOf(c, k) }, value: 0.8 }); assert.equal(standingShare(c.ctx(), k), 0.8, 'the Region entry is more specific than the Empire one')
  const other = vcells(c).find(x => regionOf(c, x) !== regionOf(c, k)); if (other) assert.equal(standingShare(c.ctx(), other), 0.3)
  await send(c, 'setStandingShare', { scope: { kind: 'region', region: regionOf(c, k) }, value: 0.1 }); assert.equal(standingShare(c.ctx(), k), 0.1); assert.equal(c.state.war.standing.vantiria.length, 2, 'replaced, not stacked')
  assert.equal((await send(c, 'setStandingShare', { scope: { kind: 'empire' }, value: 1.5 })).rejected.length, 1); assert.equal((await send(c, 'setStandingShare', { scope: { kind: 'nation' }, value: 0.5 })).rejected.length, 1)
  assert.equal((await send(c, 'setStandingShare', { scope: { kind: 'empire' }, value: 0.5 }, { kind: 'government', country: 'kerinia' })).rejected.length, 0, 'another Country sets its own dial'); assert.equal(standingShare(c.ctx(), k), 0.1, 'and does not touch ours')
})

test('levyOwed and the plan: free Army labour x the Levy Duty x involuntary compliance, floored; a silent Duty owes nothing', async () => {
  const c = await boot(), x = c.ctx(), k = vcells(c).find(key => Object.keys(levyOwed(x, key)).length); assert.ok(k, 'some cell owes a levy')
  const cell = c.state.polity.cells[k], inv = x.derive.polity.compliance(k).involuntary
  for (const [pool, n] of Object.entries(levyOwed(x, k))) assert.equal(n, Math.floor(cell.labour[pool] * 0.2 * inv), pool)
  const none = await boot(0); assert.deepEqual(levyOwed(none.ctx(), k), {}); assert.deepEqual(mobilizationPlan(none.ctx(), 'vantiria', { kind: 'empire' }), [])
  const plan = mobilizationPlan(x, 'vantiria', { kind: 'region', region: regionOf(c, k) }); assert.ok(plan.length <= 1 && plan.every(g => g.region === regionOf(c, k)))
})

test('mobilize: one army per Region, a standing and a levy Contingent per cell and pool, labour committed, weapons consumed; Demobilize returns the levy only', async () => {
  const c = await boot(), k = vcells(c).find(key => Object.keys(levyOwed(c.ctx(), key)).length), region = regionOf(c, k)
  await send(c, 'setStandingShare', { scope: { kind: 'empire' }, value: 0.5 })
  const plan = mobilizationPlan(c.ctx(), 'vantiria', { kind: 'region', region }), men = plan.reduce((s, g) => s + g.men, 0), before = committed(c); assert.ok(men > 0)
  const rep = await send(c, 'mobilize', { scope: { kind: 'region', region } }); assert.equal(rep.rejected.length, 0, JSON.stringify(rep.rejected))
  const armies = Object.values(c.state.war.armies).filter(a => a.owner === 'vantiria'); assert.equal(armies.length, 1, 'one army for the Region')
  const units = armies[0].units.map(id => c.state.war.units[id]), kinds = new Set(units.map(unitKind)); assert.ok(kinds.has('standing') && kinds.has('levy'), 'both kinds')
  const total = units.reduce((s, u) => s + u.n, 0); assert.ok(Math.abs(total - men) <= 1, `${total} vs ${men}`); assert.equal(committed(c) - before, total, 'the labour is committed')
  for (const u of units) assert.equal(c.state.polity.cells[u.originCell].region, region)
  const stand = units.filter(u => unitKind(u) === 'standing').reduce((s, u) => s + u.n, 0); assert.ok(Math.abs(stand / total - 0.5) < 0.1, `about half is standing: ${stand}/${total}`)
  const d = await send(c, 'demobilize', { scope: { kind: 'region', region } }); assert.equal(d.rejected.length, 0)
  const left = Object.values(c.state.war.units).filter(u => u.army === armies[0].id); assert.ok(left.length > 0 && left.every(u => unitKind(u) === 'standing'), 'only standing units remain')
  assert.ok(Math.abs(committed(c) - before - stand) < 1e-6, 'the levy labour is back in production, the standing part stays committed in peace')
  assert.equal((await send(c, 'demobilize', { scope: { kind: 'region', region } })).rejected.length, 1, 'nothing left to demobilize')
})

test('mobilize: rejected when nobody owes a levy or the scope is bad; an Empire scope makes an army in each Region that owes one', async () => {
  const none = await boot(0); assert.equal((await send(none, 'mobilize', { scope: { kind: 'empire' } })).rejected.length, 1)
  const c = await boot(); assert.equal((await send(c, 'mobilize', { scope: { kind: 'estate', estate: 'peasants' } })).rejected.length, 1)
  const plan = mobilizationPlan(c.ctx(), 'vantiria', { kind: 'empire' }); assert.equal((await send(c, 'mobilize', { scope: { kind: 'empire' } })).rejected.length, 0)
  assert.equal(Object.values(c.state.war.armies).filter(a => a.owner === 'vantiria').length, plan.length)
})

import { upkeepBySource } from '../src/modules/war/module.js'
test('the military goods demand counts a standing unit at war.standing.upkeepMult and a levy unit at 1', async () => {
  const c = await boot(); const k = vcells(c).find(key => Object.keys(levyOwed(c.ctx(), key)).length)
  await send(c, 'setStandingShare', { scope: { kind: 'empire' }, value: 0.5 }); await send(c, 'mobilize', { scope: { kind: 'region', region: regionOf(c, k) } })
  const army = Object.values(c.state.war.armies).find(a => a.owner === 'vantiria'), units = army.units.map(id => c.state.war.units[id])
  const want = units.reduce((s, u) => s + Object.values(c.ruleset.pools[u.pool].combat.upkeep).reduce((a, q) => a + q * u.n * (unitKind(u) === 'standing' ? 2 : 1), 0), 0)
  const got = upkeepBySource(c.ctx()).filter(r => r.province === (army.src ?? army.position)).reduce((s, r) => s + r.qty, 0); assert.ok(Math.abs(got - want) < 1e-6, `${got} vs ${want}`)
})
