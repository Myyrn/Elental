// Standing Persuasion, strikes, defectors joining rebels and AI Government tools. WRITTEN 2026-12-14, not run. Fake ctx.
import test from 'node:test'
import assert from 'node:assert/strict'
import { standingPersuasion } from '../src/modules/polity/reforms.js'
import { poolLabour } from '../src/modules/economics/derive.js'
import { stepDefection } from '../src/modules/economics/defection.js'
import { aiGovernOrders } from '../src/modules/ai/aiGovern.js'
const close = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-9, `${m ?? ''} ${a} vs ${b}`)
const K = 'n|peasants|r'
const fake = () => ({ ruleset: { tuning: {}, pools: { Infantry: { combat: {} } } }, derive: { worldmap: { regionOwner: () => 'a' } }, nextId: p => `${p}9`,
  state: { meta: { turn: 1 }, countries: { a: {} }, commitments: [], admin: { governments: { a: { ledger: 8, standingPersuasion: { amount: 5 }, poolUnmet: { Infantry: 1 } } } },
    war: { armies: {}, units: {}, wars: [], blocs: {} }, polity: { cells: { [K]: { region: 'r', population: 100, labour: { Infantry: 40 }, labourCommitted: { Infantry: 20 } } } } } })

test('standing Persuasion spends the Ledger each turn and lifts Opinion', () => {
  const c = fake(); standingPersuasion(c); close(c.state.admin.governments.a.ledger, 3); close(c.state.polity.cells[K].opinionGovMods[0].value, 0.1)
  standingPersuasion(c); close(c.state.admin.governments.a.ledger, 0, 'only what is there')
})

test('a strike idles half the withheld share of free labour', () => {
  const c = fake(), cell = c.state.polity.cells[K]; close(poolLabour(c, K, 'Infantry'), 20); cell.defiance = { duty: 0.5 }; close(poolLabour(c, K, 'Infantry'), 15)
})

test('defecting troops of a rebel cell join the rebel army; others go home', () => {
  const c = fake(); stepDefection(c); close(c.state.polity.cells[K].labourCommitted.Infantry, 0)
  const d = fake(), cell = d.state.polity.cells[K]; cell.flags = { rebel: 'b' }; d.state.war.armies.x = { id: 'x', owner: 'b', units: [] }; stepDefection(d)
  close(cell.labourCommitted.Infantry, 20); close(d.state.war.units.u9.n, 20); assert.deepEqual(d.state.war.armies.x.units, ['u9'])
})

test('AI Government: Emergency Powers under revolt, lifted afterwards; silent without the opt-in', () => {
  const c = fake(); c.derive.polity = { factionQuestions: () => [] }; c.registry = { get: () => ({ validate: () => ({ ok: true }) }) }
  c.state.war.blocs = { b: { id: 'b', status: 'active' } }; c.state.war.wars = [{ a: 'a', b: 'b', active: true }]
  assert.deepEqual(aiGovernOrders(c), []); c.ruleset.aiPolity = { enabled: true }; assert.deepEqual(aiGovernOrders(c).map(o => o.type), ['declareEmergencyPowers'])
  c.state.war.wars = []; c.state.commitments = [{ type: 'declareEmergencyPowers', actor: { country: 'a' } }]; assert.deepEqual(aiGovernOrders(c).map(o => o.type), ['liftEmergencyPowers'])
})
