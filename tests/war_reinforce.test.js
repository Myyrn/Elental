// Reinforcement (war/reinforce.js). WRITTEN 2026-12-12. Fake ctx for the rule, the demo for the wiring.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { readPackage } from '../src/data/loaders/readPackage.js'
import { EngineClient } from '../src/client/engineClient.js'
import { reinforceGain, stepReinforcement } from '../src/modules/war/reinforce.js'
const readJson = async path => JSON.parse(readFileSync(new URL('../' + path, import.meta.url)))
const mk = (T = {}, u = {}, cell = {}, army = {}) => {
  const TUNE = { 'war.reinforce.rate': 0.1, 'war.reinforce.goods': 0, ...T }
  const ctx = { ruleset: { tuning: Object.fromEntries(Object.entries(TUNE).map(([k, v]) => [k, { value: v }])) }, derive: { worldmap: { regionProvinces: () => ['p:0,0'] } },
    state: { economy: { warehouses: { 'p:0,0': { stock: { 'Cold Weapons': 100 } } } }, polity: { cells: { c1: { key: 'c1', region: 'R', labour: { Inf: 500 }, labourCommitted: { Inf: 300 }, ...cell } } },
      war: { armies: { a1: { id: 'a1', pathSevered: false, units: ['u1', 'u2'], ...army } }, units: { u1: { id: 'u1', army: 'a1', originCell: 'c1', pool: 'Inf', n: 60, mustered: 100, wounded: [{ n: 10 }], ...u }, u2: { id: 'u2', army: 'a1', originCell: 'c1', pool: 'Inf', n: 90, mustered: 100, wounded: [] } } } } }
  return ctx }

test('reinforceGain: min(deficit, rate x mustered, free labour); wounded due back are not a deficit; 0 when off, severed, empty pool or no mustered count', () => {
  const c = mk(), a = c.state.war.armies.a1, u = c.state.war.units.u1
  assert.equal(reinforceGain(c, a, u), 10, 'deficit 100-60-10=30, rate cap 0.1x100=10, free 200 -> 10')
  assert.equal(reinforceGain(mk({}, { n: 95, wounded: [] }), a, { ...u, n: 95, wounded: [] }), 5, 'deficit 5 is the limit')
  assert.equal(reinforceGain(mk({}, {}, { labourCommitted: { Inf: 495 } }), a, u), 5, 'free labour 5 is the limit')
  assert.equal(reinforceGain(mk({}, {}, { labourCommitted: { Inf: 500 } }), a, u), 0, 'empty pool')
  assert.equal(reinforceGain(mk({ 'war.reinforce.rate': 0 }), a, u), 0, 'off'); assert.equal(reinforceGain(c, { pathSevered: true }, u), 0, 'severed supply path')
  assert.equal(reinforceGain(c, a, { ...u, mustered: undefined }), 0); assert.equal(reinforceGain(c, a, { ...u, n: 100, wounded: [] }), 0, 'at strength')
})

test('stepReinforcement: units regain men and the cell commits the labour; the ceiling holds; a severed army gets nothing; two Contingents share one pool in id order', () => {
  const c = mk(); stepReinforcement(c); const u1 = c.state.war.units.u1, u2 = c.state.war.units.u2
  assert.equal(u1.n, 70); assert.equal(u2.n, 90 + 10); assert.equal(c.state.polity.cells.c1.labourCommitted.Inf, 300 + 10 + 10, 'the origin cell pays')
  for (let i = 0; i < 10; i++) stepReinforcement(c); assert.equal(c.state.war.units.u1.n + 10, 100, 'never above mustered (wounded still due count against it)'); assert.equal(c.state.war.units.u2.n, 100)
  const cut = mk({}, {}, {}, { pathSevered: true }); stepReinforcement(cut); assert.equal(cut.state.war.units.u1.n, 60)
  const tight = mk({}, {}, { labourCommitted: { Inf: 495 } }); stepReinforcement(tight); assert.equal(tight.state.war.units.u1.n, 65, 'the first Contingent takes the 5 that are free'); assert.equal(tight.state.war.units.u2.n, 90)
  const off = mk({ 'war.reinforce.rate': 0 }); stepReinforcement(off); assert.equal(off.state.war.units.u1.n, 60)
})

test('goods cost per head: limited by Cold Weapons in the cell\'s Region, and taken from it', () => {
  const c = mk({ 'war.reinforce.goods': 4 }); c.state.economy.warehouses['p:0,0'].stock['Cold Weapons'] = 28; stepReinforcement(c)
  assert.equal(c.state.war.units.u1.n, 67, '28 / 4 = 7 men'); assert.equal(c.state.war.units.u2.n, 90); assert.equal(c.state.economy.warehouses['p:0,0'].stock['Cold Weapons'], 0)
})

test('wiring on the demo: fieldUnits records mustered; losses are refilled from the origin cell, and supply() sets pathSevered', async () => {
  const rs = await readJson('data/ruleset.json'); rs.tuning['mig.rate'] = { value: 0 }; rs.tuning['war.reinforce.rate'] = { value: 0.25 }
  const c = new EngineClient(); await c.init(await readPackage(readJson, 'scenarios/demo'), rs)
  const V = { kind: 'government', country: 'vantiria' }, cell = Object.values(c.state.polity.cells).filter(x => c.ctx().derive.worldmap.regionOwner(x.region) === 'vantiria').sort((a, b) => (b.labour['Shock Infantry'] ?? 0) - (a.labour['Shock Infantry'] ?? 0))[0]; assert.ok(cell, 'a cell with Shock Infantry labour')
  const m = Math.floor(cell.labour['Shock Infantry'] * 0.6)
  await c.submit({ actor: V, type: 'fieldUnits', params: { originCell: cell.key, composition: { 'Shock Infantry': m } } }); await c.endTurn()
  const u = Object.values(c.state.war.units).find(x => x.originCell === cell.key); assert.equal(u.mustered, m); assert.equal(u.n, m)
  const uid = u.id; u.n = m - 10; const live = () => c.state.polity.cells[cell.key], committed = live().labourCommitted['Shock Infantry'], gain = Math.floor(Math.min(10, 0.25 * m, live().labour['Shock Infantry'] - committed)); assert.ok(gain > 0)
  await c.endTurn(); assert.equal(c.state.war.units[uid].n, m - 10 + gain, 'refilled by the rate cap or the deficit'); assert.equal(live().labourCommitted['Shock Infantry'], committed + gain)
  assert.equal(c.state.war.armies[c.state.war.units[uid].army].pathSevered, false, 'supply() sets it each turn: a home army has a source')
})
