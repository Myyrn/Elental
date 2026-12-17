import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { readPackage } from '../src/data/loaders/readPackage.js'
import { EngineClient } from '../src/client/engineClient.js'
import { makeCtx } from '../src/engine/engine.js'
import { aiEconomyOrders } from '../src/modules/ai/aiEconomy.js'
const readJson = async path => JSON.parse(readFileSync(new URL('../' + path, import.meta.url)))
const setup = async (edit = () => {}) => { const c = new EngineClient(); await c.init(await readPackage(readJson, 'scenarios/demo'), await readJson('data/ruleset.json')); await c.runTurns(2); edit(c)
  return aiEconomyOrders(makeCtx(c.state, c.ruleset, { modules: c.modules, registry: c.registry, start: c.state })) }

test('AI economy: a rich Government claims land and builds; the player never gets orders', async () => {
  const orders = await setup()
  assert.ok(orders.some(o => o.type === 'constructTradeInfra')); assert.ok(orders.every(o => o.actor.country !== 'vantiria'))
})
test('AI economy: nothing is spent at or below the reserve, and nothing at all when off', async () => {
  assert.deepEqual(await setup(c => { c.state.admin.governments.kerinia.ledger = 500 }), [])
  assert.deepEqual(await setup(c => { c.ruleset.aiPolity = { enabled: false } }), [])
})
test('AI economy: an open autonomy demand is answered even with an empty Treasury', async () => {
  const orders = await setup(c => { c.state.admin.governments.kerinia.ledger = 0; c.state.countries.kerinia.autonomy = { nobody: { status: 'demanded', since: 0 } } })
  assert.deepEqual(orders.map(o => [o.type, o.params.grant]), [['answerAutonomy', false]])
})
