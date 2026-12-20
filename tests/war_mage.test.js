// War: the Mage pool = Meteomancy/Theurgy labour that fields (war/pools.js, mobilization.js, combat.js). WRITTEN 2026-12-20; on the demo package.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { readPackage } from '../src/data/loaders/readPackage.js'
import { EngineClient } from '../src/client/engineClient.js'
import { levyOwed, mobilizationPlan } from '../src/modules/war/mobilization.js'
import { isFieldable, needsWeapons, isMage, fieldablePools } from '../src/modules/war/pools.js'
const readJson = async path => JSON.parse(readFileSync(new URL('../' + path, import.meta.url)))
const boot = async () => { const rs = await readJson('data/ruleset.json'); rs.tuning['mig.rate'] = { value: 0 }; rs.tuning['pop.growth'] = { value: 0 }
  const c = new EngineClient(); await c.init(await readPackage(readJson, 'scenarios/demo'), rs)
  c.state.polity.law.vantiria.duties.Levy = [{ scope: { kind: 'empire' }, value: 0.5, declaredTurn: 0, seq: 1 }]; return c }
const V = { kind: 'government', country: 'vantiria' }, MT = 'Meteomancy/Theurgy'
const vcells = c => Object.keys(c.state.polity.cells).filter(k => c.ctx().derive.worldmap.regionOwner(c.state.polity.cells[k].region) === 'vantiria').sort()

test('pool predicates: the six Army pools and Meteomancy/Theurgy are fieldable; only the six need Cold Weapons; only Meteomancy/Theurgy is a Mage', async () => {
  const rs = await readJson('data/ruleset.json'), P = rs.pools
  assert.equal(isFieldable(P['Cavalry']), true); assert.equal(isFieldable(P[MT]), true); assert.equal(isFieldable(P['Culture']), false); assert.equal(isFieldable(undefined), false)
  assert.equal(needsWeapons(P['Cavalry']), true); assert.equal(needsWeapons(P[MT]), false)
  assert.equal(isMage(P[MT]), true); assert.equal(isMage(P['Cavalry']), false)
  assert.equal(fieldablePools({ ruleset: rs }).length, 7)
  assert.deepEqual(P[MT].combat.tags, ['ritual']); assert.ok(P[MT].combat.upkeep['Processed Reagents'] > 0, 'Mages draw reagents as upkeep'); assert.equal(rs.war.interaction.ritual.ranged, 1)
})

test('generation: a cell with Meteomancy/Theurgy labour owes Mages even when they are under the 10% minimum share', async () => {
  const c = await boot(), k = vcells(c).find(key => Object.keys(levyOwed(c.ctx(), key)).length), cell = c.state.polity.cells[k]
  for (const p of Object.keys(c.ctx().ruleset.pools)) if (c.ctx().ruleset.pools[p].kind === 'army') cell.labour[p] = 0
  cell.labour['Shock Infantry'] = 1000; cell.labour[MT] = 50; cell.labourCommitted = {}          // Mages are under 5% of the army-and-mage labour: far under minShare 10%
  const owed = levyOwed(c.ctx(), k); assert.ok(owed['Shock Infantry'] > 0); assert.ok(owed[MT] > 0, 'exempt from the minimum share'); assert.ok(owed[MT] <= cell.labour[MT], 'never more than its own free labour')
  cell.labour['Pike Infantry'] = 60; assert.equal(levyOwed(c.ctx(), k)['Pike Infantry'], undefined, 'a plain pool under minShare is still not deployed')
})

test('plan and mobilize: Cold Weapons limit the armed men only; a Mage Contingent commits Meteomancy/Theurgy labour and takes no weapons', async () => {
  const c = await boot(), k = vcells(c).find(key => Object.keys(levyOwed(c.ctx(), key)).length), cell = c.state.polity.cells[k], region = cell.region
  cell.labour[MT] = 400; const x = c.ctx(), plan = mobilizationPlan(x, 'vantiria', { kind: 'cell', nation: cell.nation, estate: cell.estate, region })
  const g = plan.find(p => p.region === region), mage = g.parts.find(p => p.cell === k && p.pool === MT); assert.ok(mage && mage.n > 0)
  assert.ok(g.armedMen < g.men && g.armedMen === g.parts.filter(p => p.pool !== MT).reduce((s, p) => s + p.n, 0), 'armedMen leaves the Mages out')
  for (const p of x.derive.worldmap.regionProvinces(region)) { const s = c.state.economy.warehouses[p]?.stock; if (s) s['Cold Weapons'] = 0 }       // no weapons at all
  const dry = mobilizationPlan(c.ctx(), 'vantiria', { kind: 'cell', nation: cell.nation, estate: cell.estate, region }), dg = dry.find(p => p.region === region)
  assert.ok(dg && dg.parts.every(p => p.pool === MT) && dg.armedMen === 0, 'with no Cold Weapons only the Mages deploy')
  const before = c.state.polity.cells[k].labourCommitted[MT] ?? 0
  await c.submit({ actor: V, type: 'mobilize', params: { scope: { kind: 'cell', nation: cell.nation, estate: cell.estate, region } } }); const rep = (await c.endTurn()).report
  assert.equal(rep.rejected.length, 0); const units = Object.values(c.state.war.units).filter(u => u.originCell === k && u.pool === MT)
  assert.ok(units.length >= 1 && units.every(u => u.n > 0)); assert.ok((c.state.polity.cells[k].labourCommitted[MT] ?? 0) > before)
})

test('combat and logistics: a ritual unit joins the ranged exchange; its upkeep includes Processed Reagents', async () => {
  const c = await boot(), x = c.ctx(), unit = { pool: MT, n: 10, army: 'a', originCell: 'x', kind: 'levy' }
  const { upkeepMult } = await import('../src/modules/war/kinds.js'); assert.equal(upkeepMult(x, unit), 1)
  const up = x.ruleset.pools[MT].combat.upkeep; assert.ok(up['Processed Reagents'] > 0 && up.Bread > 0)
  const src = readFileSync(new URL('../src/modules/war/combat.js', import.meta.url), 'utf8'); assert.ok(src.includes("['ranged', 'ritual'].includes(tag(ctx, u))"))
})
