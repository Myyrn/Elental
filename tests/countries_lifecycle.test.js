// Countries lifecycle: dissolution of a landless Country, the overlord's forced titular change, Dependency satisfaction (rival offers, grievance).
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { readPackage } from '../src/data/loaders/readPackage.js'
import { EngineClient } from '../src/client/engineClient.js'
const readJson = async path => JSON.parse(readFileSync(new URL('../' + path, import.meta.url)))
const boot = async () => { const c = new EngineClient(); await c.init(await readPackage(readJson, 'scenarios/demo'), await readJson('data/ruleset.json')); return c }
const V = { kind: 'government', country: 'vantiria' }
const depend = (c, axes = []) => c.state.diplomacy.treaties.push({ id: 'trT', kind: 'Dependency', status: 'active', since: 0, overlord: 'vantiria', subject: 'kerinia', axes: axes.map(axis => ({ axis })) })

test('a Country without a province is dissolved: the record stays, its wars and treaties end', async () => {
  const c = await boot(); depend(c)
  c.state.war.wars.push({ id: 'wT', a: 'vantiria', b: 'kerinia', active: true, startedTurn: 0 })
  for (const p of Object.values(c.state.world.provinces)) if (p.owner === 'kerinia') p.owner = 'vantiria'
  await c.endTurn()
  assert.ok(c.state.countries.kerinia.dissolved !== undefined); assert.deepEqual(c.state.countries.kerinia.titularNations, [])
  assert.equal(c.state.war.wars.find(w => w.id === 'wT').result, 'dissolved'); assert.equal(c.state.diplomacy.treaties.find(t => t.id === 'trT').status, 'ended')
})
test('the overlord changes the titular Nations only where culture and language are ceded', async () => {
  const c = await boot(), before = [...c.state.countries.kerinia.titularNations], next = [...before, ...c.state.countries.vantiria.titularNations]
  const order = () => c.submit({ actor: V, type: 'forceTitularNations', params: { subject: 'kerinia', nations: next } })
  depend(c); await order(); await c.endTurn(); assert.deepEqual(c.state.countries.kerinia.titularNations, before)
  c.state.diplomacy.treaties.at(-1).axes = [{ axis: 'CultureLanguageSovereignty' }]
  await order(); await c.endTurn(); assert.deepEqual(c.state.countries.kerinia.titularNations, next)
})
test('a rival offer lowers satisfaction, and dissatisfaction is felt in the subject\'s Identity/Autonomy shortfall', async () => {
  const c = await boot(); depend(c, ['ForeignPolicy', 'CultureLanguageSovereignty', 'MilitaryCap', 'TradeAccess']); c.ctx().bump()
  const s = () => c.ctx().derive.countries.satisfaction('kerinia', 'vantiria'), first = s()
  assert.equal(first.rival, 0); assert.equal(c.ctx().derive.countries.dependencyStrain('vantiria'), 0)
  c.state.countries.third = { name: 'Third', color: '#000000', titularNations: [] }
  c.state.diplomacy.proposals.push({ id: 'pT', kind: 'Cooperation', cooperation: ['Trade'], from: 'third', to: 'kerinia', status: 'pending', turn: 0 }); c.ctx().bump()
  assert.ok(s().rival < 0); assert.ok(s().value < first.value)
  c.ruleset.tuning['treaty.axisBurden'] = { value: 5, status: 'placeholder' }; c.ctx().bump()
  assert.ok(c.ctx().derive.countries.dependencyStrain('kerinia') > 0)
})
test('a concession-seeking bloc takes the recognition route once it has waited long enough', async () => {
  const c = await boot(); c.state.war.blocs = { rbT: { id: 'rbT', country: 'vantiria', need: 'fairness', goal: 'concession', cells: [], formed: c.state.meta.turn, status: 'active' } }; c.ctx().bump()
  assert.equal(c.ctx().derive.diplomacy.recognitionRoute('rbT'), null)
  c.state.war.blocs.rbT.formed -= 3; c.ctx().bump(); assert.equal(c.ctx().derive.diplomacy.recognitionRoute('rbT'), 'refused')
})
