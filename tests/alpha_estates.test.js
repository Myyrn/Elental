// Yuku's own Estate split (designer 2026-11-28: Overlords 2%, Slaves 80%, Free people 18%) and the Retlaytilanian Nation. WRITTEN, NOT YET RUN in the repo (sandbox-checked against stand-ins).
import test from 'node:test'
import assert from 'node:assert/strict'
import { assembleAlpha, ALPHA_SEED } from '../src/worldgen/assemble.js'
const { docs } = assembleAlpha(ALPHA_SEED), cells = Object.entries(docs.polity.cells)
const split = nation => { const by = {}; let tot = 0; for (const [k, c] of cells) { const [n, e] = k.split('|'); if (n !== nation) continue; by[e] = (by[e] ?? 0) + c.population; tot += c.population } return { by, tot } }

test('Yuku: the Yukan have Overlords 2%, Slaves 80%, Free people 18% (the nobility, peasants and burghers Estates), no clergy; the labels say so', () => {
  const { by, tot } = split('yukan'); assert.ok(tot > 0); assert.equal(by.clergy, undefined)
  assert.ok(Math.abs(by.nobility / tot - 0.02) < 0.01, `nobility ${by.nobility / tot}`); assert.ok(Math.abs(by.peasants / tot - 0.8) < 0.01); assert.ok(Math.abs(by.burghers / tot - 0.18) < 0.01)
  assert.deepEqual(docs.polity.countryLaws.yuku.overrides.estateLabels, { nobility: 'Overlords', peasants: 'Slaves', burghers: 'Free people' })
})
test('the other Nations keep the global four Estates (4 / 4 / 6 / 86); Retlaytiland\'s Nation is Retlaytilanian', () => {
  for (const n of ['family', 'gospels', 'venzs', 'retlaytilanian']) { const { by, tot } = split(n); assert.ok(tot > 0, n); for (const e of ['nobility', 'clergy', 'burghers', 'peasants']) assert.ok(by[e] > 0, `${n} has ${e}`); assert.ok(Math.abs(by.peasants / tot - 0.86) < 0.02, n) }
  assert.equal(docs.nations.nations.retlaytilanian.name, 'Retlaytilanian'); assert.equal(docs.nations.nations.retlay, undefined); assert.deepEqual(docs.countries.countries.retlaytiland.titularNations, ['retlaytilanian'])
})
