// Internal wars on the Peace Conference: the Government drafts Concession and Secession terms, the rebels sign by their own evaluation.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { readPackage } from '../src/data/loaders/readPackage.js'
import { EngineClient } from '../src/client/engineClient.js'
const readJson = async path => JSON.parse(readFileSync(new URL('../' + path, import.meta.url)))
const V = { kind: 'government', country: 'vantiria' }
const tune = (c, k, v) => { c.ruleset.tuning[k] = { value: v, status: 'placeholder' } }
const COUNCIL = { kind: 'rights', id: 'Council', scope: { kind: 'estate', estate: 'peasants' }, value: true }
async function uprising() {
  const c = new EngineClient(); await c.init(await readPackage(readJson, 'scenarios/demo'), await readJson('data/ruleset.json'))
  const r = c.state.world.regionSnapshot.assignment['p:5,5']
  const cell = Object.values(c.state.polity.cells).find(x => x.region === r && x.estate === 'peasants' && x.nation === 'vantir'), need = 'identity_autonomy'
  ;(c.state.polity.law.vantiria.rights.Retinue ??= []).push({ scope: { kind: 'cell', nation: cell.nation, estate: cell.estate, region: cell.region }, value: 0.5, declaredTurn: 0 })
  cell.grievance[need] = 0.95; c.state.polity.rung[`${cell.key}|${need}`] = 4; c.state.polity.momentum[`${cell.key}|${need}`] = 3; c.state.admin.governments.vantiria.controlSupply = 0
  tune(c, 'civil.secede.turns', 99); tune(c, 'civil.calm.turns', 99); await c.endTurn()
  return { c, bloc: Object.values(c.state.war.blocs)[0], war: c.state.war.wars.find(w => w.internal) } }
const sessions = c => Object.values(c.state.diplomacy.negotiations)
const peace = c => sessions(c).find(n => n.internal)      // AI Countries may also hold treaty sessions; the internal Peace Conference is the one meant
async function open(c, war) { await c.submit({ actor: V, type: 'openPeaceConference', params: { war: war.id } }); tune(c, 'neg.walkoutGap', 99); tune(c, 'stance.approve', 50); await c.endTurn(); return sessions(c).find(n => n.war === war.id) }
const put = (c, n, term) => c.submit({ actor: V, type: 'putTerm', params: { id: n.id, term } })

test('an internal war opens a conference; only Concession and Secession terms go on its table', async () => {
  const { c, war, bloc } = await uprising(), n = await open(c, war)
  assert.ok(n && n.internal && n.a === 'vantiria' && n.b === bloc.id)
  await put(c, n, { kind: 'Alliance', tier: 'Defensive' }); await put(c, n, { kind: 'Concession', entry: COUNCIL }); await c.endTurn()
  assert.deepEqual(peace(c).terms.a.map(t => t.spec.kind), ['Concession'])
})
test('both sides sign: the concession becomes law and the bloc stands down', async () => {
  const { c, war } = await uprising(), n = await open(c, war)
  await put(c, n, { kind: 'Concession', entry: COUNCIL }); await c.endTurn()
  tune(c, 'stance.approve', -50)
  await c.submit({ actor: V, type: 'acceptTerms', params: { id: n.id } }); await c.endTurn()
  assert.equal(peace(c).state, 'concluded'); assert.equal(Object.values(c.state.war.blocs)[0].status, 'conceded')
  assert.ok((c.state.polity.law.vantiria.rights.Council ?? []).some(e => e.value === true))
})
test('a Secession term forms the new Country', async () => {
  const { c, war } = await uprising(), n = await open(c, war)
  await put(c, n, { kind: 'Secession' }); await c.endTurn()
  tune(c, 'stance.approve', -50)
  await c.submit({ actor: V, type: 'acceptTerms', params: { id: n.id } }); await c.endTurn()
  const b = Object.values(c.state.war.blocs)[0]; assert.equal(b.status, 'seceded'); assert.ok(c.state.countries[b.country2])
})
