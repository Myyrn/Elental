// Sea lanes for armies (war/naval.js) and epidemics (worldmap/epidemic.js).
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { readPackage, effectiveRuleset } from '../src/data/loaders/readPackage.js'
import { EngineClient } from '../src/client/engineClient.js'
import { stepAllowed, findPath } from '../src/modules/war/graph.js'
import { wearShips, shipsHeld, canSail } from '../src/modules/war/naval.js'
import { stepEpidemics } from '../src/modules/worldmap/epidemic.js'
import { edgeKey } from '../src/modules/worldmap/hex.js'
const readJson = async path => JSON.parse(readFileSync(new URL('../' + path, import.meta.url)))
const boot = async () => { const c = new EngineClient(); await c.init(await readPackage(readJson, 'scenarios/demo'), await readJson('data/ruleset.json')); return c }

test('an army crosses a sea lane only while its Country holds enough Ships, and the crossing wears them', async () => {
  const c = await boot(), x = c.ctx(), P = x.state.world.provinces
  const land = Object.keys(P).filter(id => P[id].terrain !== 'Sea' && P[id].owner === 'vantiria').sort(), a = land[0]
  const b = Object.keys(P).sort().find(id => id !== a && P[id].terrain !== 'Sea' && !x.derive.worldmap.neighbors(a).includes(id))
  x.state.world.edges[edgeKey(a, b)] = { a, b, type: 'sea_lane' }
  x.state.war.units.uT = { id: 'uT', n: 250 }; const army = { owner: 'vantiria', units: ['uT'] }
  for (const id of Object.keys(x.state.economy.warehouses)) delete x.state.economy.warehouses[id].stock.Ships
  assert.equal(stepAllowed(x, a, b, army), false)
  x.state.admin.governments.vantiria.inventory = { Ships: 3 }
  assert.deepEqual(stepAllowed(x, a, b, army), { cost: 1 }); assert.deepEqual(findPath(x, a, b, army), [b])
  wearShips(x, army); assert.ok(shipsHeld(x, 'vantiria') < 3)
})
test('the elental scenario frees its sea lanes: no Ships needed, none worn', async () => {
  const pkg = await readPackage(readJson, 'scenarios/elental'), x = { ruleset: effectiveRuleset(await readJson('data/ruleset.json'), pkg.overrides) }
  assert.equal(x.ruleset.tuning['war.sea.needShips'].value, 0)
  assert.equal(canSail(x, { owner: null, units: [] }), true)
  wearShips(x, { owner: null, units: [] })             // touches no state
})
test('an epidemic strikes a crowded, unsanitary province and then fades; with rate 0 nothing is drawn', async () => {
  const c = await boot(), x = c.ctx(), P = x.state.world.provinces, id = Object.keys(P).sort().find(k => P[k].population > 0)
  x.state.polity.cells = {}; Object.assign(P[id], { urbanization: 1, sanitation: 0 })
  const before = x.rng.state(); stepEpidemics(x); assert.equal(x.rng.state(), before)
  x.ruleset.tuning['epidemic.rate'] = { value: 1, status: 'placeholder' }; stepEpidemics(x); assert.equal(P[id].epidemic, 1)
  x.ruleset.tuning['epidemic.rate'] = { value: 0, status: 'placeholder' }; stepEpidemics(x); assert.equal(P[id].epidemic, 0.5)
})
