// Merger and Government debt (diplomacy/merger.js `rekeyGovernmentDebts`, `executeMerger`). WRITTEN, NOT YET RUN. Fake ctx with only the keys the code reads.
import test from 'node:test'
import assert from 'node:assert/strict'
import { executeMerger, rekeyGovernmentDebts } from '../src/modules/diplomacy/merger.js'

const mk = obligations => ({
  nextId: p => `${p}9`, bump() {},
  state: { meta: { turn: 5 }, commitments: [], countries: { S: { titularNations: [] }, L: { titularNations: [] } },
    world: { provinces: { 'p:0,0': { owner: 'S' }, 'p:1,0': { owner: 'L' } } },
    war: { occupations: {}, armies: {}, blocs: {}, wars: [] }, diplomacy: { treaties: [], claims: [], cbs: [], proposals: [] },
    economy: { obligations },
    admin: { governments: { S: { ledger: 10, inventory: {} }, L: { ledger: 5, inventory: {}, borrowRequest: 7 } } } } })

test('the absorbed Government\'s debts pass to the senior; other debtors and the senior\'s own debts are untouched', () => {
  const ctx = mk([
    { id: 'o1', creditor: 'c1', debtor: 'gov:L', principal: 10, arrears: 1 },
    { id: 'o2', creditor: 'c2', debtor: 'gov:S', principal: 20, arrears: 0 },
    { id: 'o3', creditor: 'c3', debtor: 'cellX', principal: 5, arrears: 0 }])
  const rec = executeMerger(ctx, { senior: 'S', lesser: 'L' }), o = Object.fromEntries(ctx.state.economy.obligations.map(x => [x.id, x]))
  assert.deepEqual([o.o1.debtor, o.o1.principal, o.o1.arrears, o.o1.creditor], ['gov:S', 10, 1, 'c1'])
  assert.deepEqual([o.o2.debtor, o.o2.principal], ['gov:S', 20]); assert.equal(o.o3.debtor, 'cellX')
  assert.ok(!ctx.state.economy.obligations.some(x => x.debtor === 'gov:L'), 'nothing is left owed by the emptied Government')
  assert.deepEqual(rec.inherited.debts, ['o1'])
})

test('a record the senior already owes the same creditor absorbs the incoming one (principal and arrears add up)', () => {
  const ctx = mk([
    { id: 'o1', creditor: 'c1', debtor: 'gov:L', principal: 10, arrears: 1 },
    { id: 'o2', creditor: 'c1', debtor: 'gov:S', principal: 20, arrears: 2 },
    { id: 'o4', creditor: 'c1', debtor: 'gov:L', principal: 3, arrears: 0 }])
  const moved = rekeyGovernmentDebts(ctx, 'S', 'L'), obl = ctx.state.economy.obligations
  assert.deepEqual(moved, ['o1', 'o4']); assert.equal(obl.length, 1)
  assert.deepEqual([obl[0].id, obl[0].debtor, obl[0].principal, obl[0].arrears], ['o2', 'gov:S', 33, 3])
})

test('the lesser\'s pending borrow request lapses; a state with no economy block does not fail', () => {
  const ctx = mk([]); executeMerger(ctx, { senior: 'S', lesser: 'L' }); assert.equal(ctx.state.admin.governments.L.borrowRequest, 0)
  const bare = mk(undefined); delete bare.state.economy; assert.deepEqual(rekeyGovernmentDebts(bare, 'S', 'L'), [])
})
