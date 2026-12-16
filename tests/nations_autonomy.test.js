// Nations: language policy, the autonomy step, rebel treatment events; Diplomacy: bloc-pair scoping, Merger entitlement loss.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { readPackage } from '../src/data/loaders/readPackage.js'
import { EngineClient } from '../src/client/engineClient.js'
import { blocOf } from '../src/modules/diplomacy/negotiation.js'
import { rebelOutcome } from '../src/modules/nations/standing.js'
import { lawChangeCost } from '../src/modules/polity/remaining.js'
import { suppressionCost } from '../src/modules/nations/policy.js'
const readJson = async path => JSON.parse(readFileSync(new URL('../' + path, import.meta.url)))
const boot = async () => { const c = new EngineClient(); await c.init(await readPackage(readJson, 'scenarios/demo'), await readJson('data/ruleset.json')); return c }
const V = { kind: 'government', country: 'vantiria' }
const vCell = (c, x) => Object.values(c.state.polity.cells).find(k => x.derive.worldmap.regionOwner(k.region) === 'vantiria')

test('language policy carries a smaller Identity cost than suppression', async () => {
  const c = await boot(), cell = vCell(c, c.ctx()), cost = p => { c.state.countries.vantiria.assimilationPolicy = { [cell.nation]: p }; return suppressionCost(c.ctx(), cell.key) }
  assert.ok(cost('language_policy') > 0 && cost('language_policy') < cost('suppress'))
})
test('an open demand for autonomy: granting gives the Nation its Veto', async () => {
  const c = await boot(), cell = vCell(c, c.ctx()), nation = cell.nation
  const x = c.ctx(); x.state.countries.vantiria.autonomy = { [nation]: { status: 'demanded', since: 0 } }
  const reg = c.registry.get('answerAutonomy'), a = { actor: V, type: 'answerAutonomy', params: { nation, grant: true } }
  assert.equal(reg.validate(x, a).ok, true); reg.apply(x, a)
  assert.equal(x.state.countries.vantiria.autonomy[nation].status, 'granted'); assert.equal(x.derive.polity.right(cell.key, 'Veto.autonomyTitular'), true)
  assert.equal(reg.validate(x, a).ok, false)
})
test('crushing rebels lowers their Nation\'s Sympathy, settling raises it', async () => {
  const c = await boot(), x = c.ctx(); rebelOutcome(x, 'vantiria', ['vantir'], 'suppressed')
  assert.ok(x.state.nations.standing['vantir>vantiria'].mods.at(-1).value < 0)
  rebelOutcome(x, 'vantiria', ['vantir'], 'conceded'); assert.ok(x.state.nations.standing['vantir>vantiria'].mods.at(-1).value > 0)
})
test('a bloc is a Country with its defensive allies; losing rights in a Merger is a cost', async () => {
  const c = await boot(), x = c.ctx()
  x.state.diplomacy.treaties.push({ id: 't1', kind: 'Alliance', tier: 'Defensive', status: 'active', parties: ['kerinia', 'third'] })
  assert.deepEqual(blocOf(x, 'kerinia', 'vantiria'), ['kerinia', 'third'])
  x.state.polity.law.kerinia.rights.Retinue = [{ scope: { kind: 'empire' }, value: 1, declaredTurn: 0 }]; x.state.polity.law.vantiria.rights.Retinue = [{ scope: { kind: 'empire' }, value: 0, declaredTurn: 0 }]
  const k = Object.values(x.state.polity.cells).find(z => x.derive.worldmap.regionOwner(z.region) === 'kerinia')
  assert.ok(lawChangeCost(x, k.key, 'kerinia', 'vantiria') > 0)
})
