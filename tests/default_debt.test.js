// defaultDebt (economics/actions.js): the voluntary Default of the Government's debts (economics kb Credit; PROPOSED details 2026-12-04). WRITTEN, NOT YET RUN.
// Fake ctx: obligations, cells (for creditor validation), governments, and the polity queue the real `readPolityQueue` drains at step 5.
import test from 'node:test'
import assert from 'node:assert/strict'
import { registerEconomicsActions, repudiateGovernmentDebts } from '../src/modules/economics/actions.js'

const types = {}; registerEconomicsActions({ register: t => { types[t.id] = t } })
const mk = () => ({ ruleset: { goods: {}, tuning: {} }, polityQueue: { requisitionHits: [] },
  state: { admin: { governments: { A: { ledger: 10 }, B: { ledger: 10 } } }, polity: { cells: { c1: {}, c2: {}, c3: {} } },
    economy: { obligations: [ { id: 'o1', creditor: 'c1', debtor: 'gov:A', principal: 100, arrears: 5 }, { id: 'o2', creditor: 'c2', debtor: 'gov:A', principal: 50, arrears: 0 },
      { id: 'o3', creditor: 'c1', debtor: 'c3', principal: 70, arrears: 0 }, { id: 'o4', creditor: 'c3', debtor: 'gov:B', principal: 30, arrears: 0 } ] } } })
const G = country => ({ kind: 'government', country })
const act = (ctx, params, actor = G('A')) => { const a = { actor, type: 'defaultDebt', params }, v = types.defaultDebt.validate(ctx, a); if (v.ok) types.defaultDebt.apply(ctx, a); return v }
const ids = ctx => ctx.state.economy.obligations.map(o => o.id)

test('repudiating all of a Government\'s debts removes only its own records and queues the same hits as an automatic default', () => {
  const ctx = mk(); assert.equal(repudiateGovernmentDebts(ctx, 'A'), 2)
  assert.deepEqual(ids(ctx), ['o3', 'o4'], 'a cell\'s debt and another Government\'s debt are untouched')
  assert.deepEqual(ctx.polityQueue.defaults, [{ creditor: 'c1', debtor: 'gov:A', principal: 100 }, { creditor: 'c2', debtor: 'gov:A', principal: 50 }], 'the shape polity step 5 reads: {creditor, debtor, principal}')
  assert.equal(repudiateGovernmentDebts(ctx, 'A'), 0, 'nothing left'); assert.equal(ctx.polityQueue.defaults.length, 2)
})

test('a creditor can be named: only the records owed to that cell go', () => {
  const ctx = mk(); assert.equal(repudiateGovernmentDebts(ctx, 'A', 'c2'), 1)
  assert.deepEqual(ids(ctx), ['o1', 'o3', 'o4']); assert.deepEqual(ctx.polityQueue.defaults.map(d => d.creditor), ['c2'])
  const k = mk(); k.polityQueue.defaults = [{ creditor: 'cx', debtor: 'z', principal: 1 }]; repudiateGovernmentDebts(k, 'A'); assert.equal(k.polityQueue.defaults.length, 3, 'hits are appended to the queue, not replaced')
})

test('the action: a Government act, a known creditor, something to repudiate; it applies the repudiation', () => {
  const c = mk(); assert.deepEqual(types.defaultDebt.validate(c, { actor: { kind: 'cell', key: 'c1' }, params: {} }).ok, false, 'a cell cannot default the Government\'s debts')
  assert.match(act(mk(), { creditor: 'nobody' }).reasons[0], /unknown creditor/)
  assert.match(act(mk(), {}, G('C')).reasons?.[0] ?? '', /government|owes nothing/i)
  const e = mk(); e.state.admin.governments.C = { ledger: 0 }; assert.match(act(e, {}, G('C')).reasons[0], /owes nothing/)
  assert.match(act(mk(), { creditor: 'c3' }).reasons[0], /owes nothing/, 'A owes nothing to c3')
  const ctx = mk(); assert.equal(act(ctx, {}).ok, true); assert.deepEqual(ids(ctx), ['o3', 'o4']); assert.equal(ctx.polityQueue.defaults.length, 2)
  assert.equal(types.defaultDebt.gateDomain(ctx, {}), null); assert.equal(types.defaultDebt.class, 'event'); assert.equal(types.defaultDebt.defaultVisibility, 'public')
})
