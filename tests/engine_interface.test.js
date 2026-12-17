import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { readPackage } from '../src/data/loaders/readPackage.js'
import { EngineClient } from '../src/client/engineClient.js'
import { saveSlots, memoryBackend } from '../src/client/saveGames.js'
const readJson = async path => JSON.parse(readFileSync(new URL('../' + path, import.meta.url)))
const boot = async (name = 'demo') => { const c = new EngineClient(); await c.init(await readPackage(readJson, `scenarios/${name}`), await readJson('data/ruleset.json')); return c }
const gov = { kind: 'government', country: 'vantiria' }
const bad = (v, path = 'state') => (typeof v === 'number' ? (Number.isFinite(v) ? [] : [path]) : v && typeof v === 'object'
  ? (Array.isArray(v) || Object.getPrototypeOf(v) === Object.prototype ? Object.entries(v).flatMap(([k, x]) => bad(x, `${path}.${k}`)) : [path]) : [])

test('save/load: a game restored from JSON text continues exactly like the original, queued orders included', async () => {
  const a = await boot(); await a.runTurns(3)
  await a.submit({ actor: gov, type: 'setTaxLaw', params: { market: 0.2, wealth: 0.01 } })
  assert.deepEqual(bad(a.state), [], 'state holds only JSON values')
  const b = new EngineClient(); await b.load(JSON.stringify(await a.save()))
  await a.runTurns(5); await b.runTurns(5)
  assert.equal(JSON.stringify(b.state), JSON.stringify(a.state))
  await assert.rejects(() => b.load({ format: 'other' }), /not an Elental save/)
})
test('save slots: save, list, load back, remove', async () => {
  const c = await boot(), slots = saveSlots(memoryBackend())
  await slots.save('one', c); await c.runTurns(2); assert.deepEqual(await slots.list(), ['one'])
  assert.equal((await slots.load('one', c)).turn, 0); assert.equal((await c.query('map')).grid.w > 0, true)
  await slots.remove('one'); await assert.rejects(() => slots.load('one', c), /no save named/)
})
test('preview changes nothing and reports each order and the purse', async () => {
  const c = await boot(); await c.runTurns(2); const before = JSON.stringify(c.state)
  await c.submit({ actor: gov, type: 'setTaxLaw', params: { market: 0.2, wealth: 0.01 } })
  await c.submit({ actor: gov, type: 'setTaxLaw', params: { market: 'x' } })
  const p = await c.preview(c.orders, 'vantiria')
  assert.equal(JSON.stringify(c.state), before); assert.equal(c.orders.length, 2)
  assert.equal(p.orders.length, 2); assert.equal(p.orders[1].status, 'rejected'); assert.ok(p.ledger.end >= 0); assert.equal(p.asOfTurn, c.state.meta.turn)
  assert.ok(!('state' in p) && !('report' in p))
  const other = await c.preview([{ actor: { kind: 'government', country: 'kerinia' }, type: 'setTaxLaw', params: { market: 0.2, wealth: 0.01 } }], 'vantiria')
  assert.equal(other.orders[0].status, 'rejected')
})
test('preflight: unfunded upkeep, floors above output and an empty tray are warned about', async () => {
  const c = await boot(), floor = [{ target: { kind: 'item', id: 'x' }, floor: 1e9, priority: 1, surplusWeight: 0, mandatory: true }]
  assert.ok((await c.preflight('vantiria')).some(w => w.kind === 'emptyTray'))
  await c.submit({ actor: gov, type: 'setSpendingDial', params: { entries: floor } })
  await c.submit({ actor: gov, type: 'setControlAllocation', params: { entries: [{ target: { kind: 'empire' }, floor: 1e9, priority: 1, surplusWeight: 0 }] } })
  const w = await c.preflight('vantiria'), kinds = w.map(x => x.kind)
  assert.ok(kinds.includes('ledgerShortfall'), kinds.join()); assert.ok(kinds.includes('floorsAboveOutput'), kinds.join()); assert.ok(!kinds.includes('emptyTray'))
})
test('listActions: a Government gets no cell or internal types; a cell gets cell types with availability', async () => {
  const c = await boot(), g = await c.listActions(gov), key = Object.keys(c.state.polity.cells)[0], cell = await c.listActions({ kind: 'cell', key })
  assert.ok(g.some(t => t.id === 'setTaxLaw')); assert.ok(!g.some(t => ['aiMemo', 'ratifyTreaty', 'petition'].includes(t.id)))
  assert.ok(cell.some(t => t.id === 'petition' && typeof t.available === 'boolean')); assert.deepEqual(await c.listActions({ kind: 'cell', key: 'none' }), [])
})
