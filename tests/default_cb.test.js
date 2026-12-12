// A Government default and the creditor Country's CB (polity/step.js readPolityQueue; designer 2026-12-07: ungated voluntary Default, Rights-tier Restitution consequence for a foreign creditor).
// WRITTEN, NOT YET RUN. Fake ctx: cells keyed `nation|estate|region`, a stub regionOwner, a spy for services.diplomacy.grantCB, the tuning keys readPolityQueue reads.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readPolityQueue } from '../src/modules/polity/step.js'

const TUNING = { 'default.opinionHit': 2, 'default.fairnessHit': 0.3, 'cb.mag.default': 1 }
const OWNER = { rA: 'A', rA2: 'A', rB: 'B' }                                  // Region -> Country
const mk = (defaults, { diplomacy = true, calls = [] } = {}) => ({
  state: { meta: { turn: 5 }, polity: { cells: { 'n|peasants|rA': { wealth: 100 }, 'n|nobles|rA2': { wealth: 100 }, 'n|peasants|rB': { wealth: 100 } } } },
  polityQueue: { defaults: defaults.map(d => ({ ...d })), requisitionHits: [] }, T: k => TUNING[k],
  derive: { worldmap: { regionOwner: r => OWNER[r] } },
  services: diplomacy ? { diplomacy: { grantCB: (...a) => calls.push(a) } } : {}, calls })

test('a foreign creditor\'s Country is granted a Rights-tier Restitution CB against the defaulting Government\'s Country', () => {
  const calls = [], ctx = mk([{ creditor: 'n|peasants|rB', debtor: 'gov:A', principal: 100 }], { calls })
  readPolityQueue(ctx)
  assert.deepEqual(calls, [['B', 'A', 'Rights', 'restitution', 1]], 'holder = the creditor\'s Country, target = the debtor Government\'s Country, magnitude = cb.mag.default')
  assert.equal(ctx.state.polity.cells['n|peasants|rB'].opinionGovMods.length, 1, 'the creditor still takes the Opinion hit')
  assert.equal(ctx.state.polity.cells['n|peasants|rB'].fairnessMods.length, 1, 'and the Fairness grievance')
  assert.equal(ctx.polityQueue.defaults.length, 0, 'the queue is drained')
})

test('a domestic creditor gets the hits but no CB', () => {
  const calls = [], ctx = mk([{ creditor: 'n|peasants|rA', debtor: 'gov:A', principal: 100 }, { creditor: 'n|nobles|rA2', debtor: 'gov:A', principal: 40 }], { calls })
  readPolityQueue(ctx)
  assert.equal(calls.length, 0, 'both creditor cells are in Region of the debtor\'s own Country')
  assert.equal(ctx.state.polity.cells['n|nobles|rA2'].opinionGovMods.length, 1)
})

test('a cell debtor of another Country also opens the CB; an unknown or missing party and an absent Diplomacy service do not', () => {
  const calls = [], ctx = mk([{ creditor: 'n|peasants|rB', debtor: 'n|peasants|rA', principal: 10 }, { creditor: 'n|peasants|rB', debtor: 'gov:?', principal: 10 }, { creditor: 'n|peasants|rB', principal: 10 }], { calls })
  readPolityQueue(ctx)
  assert.deepEqual(calls.map(c => c.slice(0, 2)), [['B', 'A'], ['B', '?']], 'a cell debtor resolves through its Region; "gov:?" names a Country literally; a missing debtor opens nothing')
  const none = mk([{ creditor: 'n|peasants|rB', debtor: 'gov:A', principal: 100 }], { diplomacy: false })
  assert.doesNotThrow(() => readPolityQueue(none)); assert.equal(none.state.polity.cells['n|peasants|rB'].opinionGovMods.length, 1, 'the hits do not depend on the Diplomacy service')
})

test('every default of one turn grants its own CB (magnitudes accumulate on the one record inside Diplomacy)', () => {
  const calls = [], ctx = mk([{ creditor: 'n|peasants|rB', debtor: 'gov:A', principal: 100 }, { creditor: 'n|peasants|rB', debtor: 'gov:A', principal: 50 }], { calls })
  readPolityQueue(ctx); assert.equal(calls.length, 2)
})
