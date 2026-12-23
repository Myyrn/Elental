// Debt records are merged and dust is not kept (economics kb Credit).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { splitObligations } from '../src/modules/polity/transfer.js'
import { readPackage } from '../src/data/loaders/readPackage.js'
import { EngineClient } from '../src/client/engineClient.js'
const ctxOf = obligations => ({ state: { economy: { obligations } }, ruleset: { tuning: {} } })
const debt = (debtor, creditor, principal) => ({ id: `${debtor}>${creditor}`, debtor, creditor, principal, arrears: 0 })
const owed = list => list.reduce((s, o) => s + o.principal, 0)

test('a share under the minimum with nothing to join stays at the source', () => {
  const c = ctxOf([debt('a', 'b', 1)])
  splitObligations(c, 'a', 'a2', 0.001)
  assert.deepEqual(c.state.economy.obligations, [debt('a', 'b', 1)])
})
test('a small share joins a standing record, a large one follows the people, a whole move takes everything', () => {
  const c = ctxOf([debt('a', 'b', 1), debt('a2', 'b', 5)])
  splitObligations(c, 'a', 'a2', 0.001)
  assert.equal(c.state.economy.obligations.length, 2); assert.ok(Math.abs(c.state.economy.obligations[1].principal - 5.001) < 1e-12)
  splitObligations(c, 'a', 'a3', 0.5)
  assert.equal(c.state.economy.obligations.length, 3); assert.ok(Math.abs(owed(c.state.economy.obligations) - 6) < 1e-12)
  const d = ctxOf([debt('a', 'b', 0.001)]); splitObligations(d, 'a', 'a2', 1)
  assert.equal(d.state.economy.obligations.find(o => o.debtor === 'a2').principal, 0.001)
})
const readJson = async p => JSON.parse(readFileSync(new URL('../' + p, import.meta.url)))
const run = async (turns, edit) => { const c = new EngineClient(); await c.init(await readPackage(readJson, 'scenarios/demo'), await readJson('data/ruleset.json')); edit?.(c.state)
  for (let i = 0; i < turns; i++) await c.endTurn(); return c.state }

test('a debt under the minimum is repaid and closed', async () => {
  let pair
  const s = await run(1, st => { const [a, b] = Object.keys(st.polity.cells); pair = [a, b]; st.economy.obligations.push({ id: 'dust', debtor: a, creditor: b, principal: 0.001, arrears: 0 }) })
  assert.ok(!s.economy.obligations.some(o => o.id === 'dust'), pair.join(' '))
})
test('a long run keeps one record per pair and no dust', async () => {
  const s = await run(20), list = s.economy.obligations
  assert.equal(new Set(list.map(o => `${o.debtor}|${o.creditor}`)).size, list.length)
  assert.ok(list.filter(o => o.principal < 1e-6).length === 0)
})
