// The Government's debt summary behind the defaultDebt creditor select (client/readouts.js `governmentDebts`, carried by `govCard.debts`). WRITTEN 2026-12-08, NOT YET RUN.
// Fake ctx: obligations, polity cells (keyed `nation|estate|region`) and a stub regionOwner; no engine needed.
import test from 'node:test'
import assert from 'node:assert/strict'
import { governmentDebts } from '../src/client/readouts.js'

const OWNER = { r1: 'venz', r2: 'venz', r7: 'yuku' }                                       // Region -> Country
const mk = obligations => ({ state: { economy: { obligations }, polity: { cells: { 'v|nobles|r1': { region: 'r1' }, 'v|peasants|r2': { region: 'r2' }, 'y|merchants|r7': { region: 'r7' } } } }, derive: { worldmap: { regionOwner: r => OWNER[r] } } })
const ob = (creditor, debtor, principal, arrears) => ({ id: `o.${creditor}.${debtor}`, creditor, debtor, principal, ...(arrears === undefined ? {} : { arrears }) })

test('only the Government\'s own obligations count, summed per creditor cell, largest principal first', () => {
  const ctx = mk([ob('y|merchants|r7', 'gov:venz', 30, 2), ob('v|nobles|r1', 'gov:venz', 50), ob('y|merchants|r7', 'gov:venz', 25.555, 1.2), ob('v|nobles|r1', 'v|peasants|r2', 999), ob('y|merchants|r7', 'gov:yuku', 777)])
  const d = governmentDebts(ctx, 'venz')
  assert.deepEqual(d.map(x => x.creditor), ['y|merchants|r7', 'v|nobles|r1'], 'largest principal first: 55.56 before 50')
  assert.deepEqual(d[0], { creditor: 'y|merchants|r7', principal: 55.56, arrears: 3.2, records: 2, foreign: true }, 'two records summed and rounded to 2 decimals; the cell debtor\'s and the other Government\'s debts are not here')
  assert.deepEqual(d[1], { creditor: 'v|nobles|r1', principal: 50, arrears: 0, records: 1, foreign: false }, 'a missing arrears reads 0; a creditor of the Government\'s own Country is not foreign')
})

test('ties break by creditor key; an unknown creditor cell reads as not foreign; no debts reads an empty list', () => {
  const tie = governmentDebts(mk([ob('v|peasants|r2', 'gov:venz', 10), ob('v|nobles|r1', 'gov:venz', 10)]), 'venz')
  assert.deepEqual(tie.map(x => x.creditor), ['v|nobles|r1', 'v|peasants|r2'])
  const ghost = governmentDebts(mk([ob('z|ghosts|r9', 'gov:venz', 5)]), 'venz')
  assert.equal(ghost.length, 1); assert.equal(ghost[0].foreign, false, 'a creditor key with no cell is not marked foreign')
  assert.deepEqual(governmentDebts(mk([]), 'venz'), []); assert.deepEqual(governmentDebts(mk([ob('y|merchants|r7', 'gov:yuku', 5)]), 'venz'), [])
  assert.deepEqual(governmentDebts({ state: { economy: {}, polity: { cells: {} } }, derive: { worldmap: { regionOwner: () => null } } }, 'venz'), [], 'a state without an obligations list reads empty')
})

test('the rows feed the select options the way draftOptions builds them (labels: principal, arrears, foreign marker)', () => {
  const rows = governmentDebts(mk([ob('y|merchants|r7', 'gov:venz', 30, 2), ob('v|nobles|r1', 'gov:venz', 20)]), 'venz')
  const labels = rows.map(d => `${d.creditor} · owed ${d.principal}${d.arrears ? ` (arrears ${d.arrears})` : ''}${d.foreign ? ' · foreign: gives its Country a Restitution CB' : ''}`)       // the same template as ui/app.js draftOptions
  assert.deepEqual(labels, ['y|merchants|r7 · owed 30 (arrears 2) · foreign: gives its Country a Restitution CB', 'v|nobles|r1 · owed 20'])
})
