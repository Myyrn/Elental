import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { readPackage } from '../src/data/loaders/readPackage.js'
import { EngineClient } from '../src/client/engineClient.js'

const readJson = async path => JSON.parse(readFileSync(new URL('../' + path, import.meta.url)))

test('debug war ends only what forbids it, then declares', async () => {
  const c = new EngineClient(); await c.init(await readPackage(readJson, 'scenarios/demo'), await readJson('data/ruleset.json'))
  const me = c.state.player, foe = Object.keys(c.state.countries).find(x => x !== me)
  const add = t => c.state.diplomacy.treaties.push({ status: 'active', since: 0, axes: [], ...t })
  add({ id: 'pact', kind: 'Alliance', tier: 'Defensive', parties: [me, foe] })
  add({ id: 'embargo', kind: 'Sanction', imposers: [me], target: foe })
  assert.deepEqual(await c.debugDeclareWar([foe, me, 'nobody']), { declared: [foe], ended: ['pact'] })
  const status = id => c.state.diplomacy.treaties.find(t => t.id === id).status
  assert.equal(status('pact'), 'ended'); assert.equal(status('embargo'), 'active')
  await c.endTurn(); await c.endTurn()
  assert.ok(c.state.war.wars.some(w => w.a === me && w.b === foe && w.active), 'hostilities began')
  assert.deepEqual((await c.debugDeclareWar([foe])).declared, [], 'no second war') })
