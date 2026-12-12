// Merger as a Treaty kind (diplomacy/merger.js; countries__kb Country Lifecycle). WRITTEN, NOT YET RUN. Everything runs on a fake ctx with only the keys the code reads: no engine, no Leverage readout
// (`mergerReadout`'s four categories need the economics zone graph and polity cells; it is not exercised here).
import test from 'node:test'
import assert from 'node:assert/strict'
import { executeMerger, strategic, forbiddenBy, lesserOf, mergerKey, MERGER_DEFAULTS } from '../src/modules/diplomacy/merger.js'
import { KINDS } from '../src/modules/diplomacy/common.js'

const mk = () => ({
  nextId: p => `${p}9`, bump() {},
  state: {
    meta: { turn: 5 }, commitments: [
      { id: 'c1', type: 'freeColonization', actor: { kind: 'government', country: 'L' }, params: {} },
      { id: 'c2', type: 'freeColonization', actor: { kind: 'government', country: 'S' }, params: {} },
      { id: 'c3', type: 'x', actor: { kind: 'cell', key: 'k' }, params: {} }],
    countries: { S: { titularNations: ['a'] }, L: { titularNations: ['b'] }, X: { titularNations: [] }, Y: { titularNations: [] } },
    world: { provinces: { 'p:0,0': { owner: 'S' }, 'p:1,0': { owner: 'L' }, 'p:2,0': { owner: 'L' }, 'p:3,0': { owner: 'X' } } },
    war: {
      occupations: { 'p:3,0': { occupier: 'L' }, 'p:1,0': { occupier: 'S' }, 'p:0,0': { occupier: 'L' } },
      armies: { a1: { owner: 'L', units: [] }, a2: { owner: 'S', units: [] } }, blocs: { b1: { country: 'L' } }, units: {},
      wars: [{ id: 'w1', a: 'L', b: 'X', active: true }, { id: 'w2', a: 'S', b: 'L', active: true }, { id: 'w3', a: 'Y', b: 'L', active: true }, { id: 'w4', a: 'S', b: 'Y', active: true }, { id: 'w5', a: 'L', b: 'b1', internal: true, active: true }] },
    diplomacy: {
      treaties: [
        { id: 't1', kind: 'Dependency', status: 'active', subject: 'L', overlord: 'X', axes: [] },
        { id: 't2', kind: 'Alliance', tier: 'Defensive', status: 'active', parties: ['L', 'Y'], axes: [] },
        { id: 't3', kind: 'Alliance', tier: 'Defensive', status: 'active', parties: ['L', 'S'], axes: [] },
        { id: 't4', kind: 'Alliance', tier: 'Defensive', status: 'active', parties: ['L', 'X'], axes: [] },
        { id: 't5', kind: 'Alliance', tier: 'Defensive', status: 'active', parties: ['S', 'X'], axes: [] },
        { id: 't6', kind: 'Sanction', status: 'active', imposers: ['L'], target: 'Y', axes: [] },
        { id: 't7', kind: 'Sanction', status: 'active', imposers: ['X'], target: 'L', axes: [] },
        { id: 't8', kind: 'Alliance', tier: 'Guarantee', status: 'active', parties: ['X', 'L'], guarantor: 'X', axes: [] }],
      claims: [{ holder: 'L', target: 'X', province: 'p:3,0' }, { holder: 'X', target: 'L', province: 'p:1,0' }, { holder: 'S', target: 'L', province: 'p:1,0' }],
      cbs: [{ id: 'cb1', holder: 'S', target: 'L', mods: [] }, { id: 'cb2', holder: 'X', target: 'L', mods: [] }],
      proposals: [{ id: 'pr1', from: 'L', to: 'X', status: 'pending' }, { id: 'pr2', from: 'Y', to: 'X', status: 'pending' }] },
    admin: { governments: { S: { ledger: 10, inventory: { Grain: 1 } }, L: { ledger: 5, inventory: { Grain: 2, Iron: 3 } } } } } })

test('the senior is the party that is not the lesser; Merger is a treaty kind; the keys have code defaults', () => {
  assert.equal(lesserOf({ from: 'A', to: 'B', senior: 'A' }), 'B'); assert.equal(lesserOf({ from: 'A', to: 'B', senior: 'B' }), 'A')
  assert.ok(KINDS.includes('Merger'))
  assert.equal(mergerKey({}, 'merger.lev.categories'), MERGER_DEFAULTS['merger.lev.categories'])
  assert.equal(mergerKey({ ruleset: { tuning: { 'merger.gain': { value: 7 } } } }, 'merger.gain'), 7)
})

test('executeMerger: provinces, armies, blocs, occupations, Ledger and inventory, titular sets, the emptied shell and the record', () => {
  const ctx = mk(), rec = executeMerger(ctx, { senior: 'S', lesser: 'L' }), st = ctx.state
  assert.deepEqual(['p:0,0', 'p:1,0', 'p:2,0', 'p:3,0'].map(p => st.world.provinces[p].owner), ['S', 'S', 'S', 'X'])
  assert.deepEqual(st.war.occupations, { 'p:3,0': { occupier: 'S' } }, 'occupations held by the province\'s own owner disappear; the lesser\'s foreign ones pass on')
  assert.equal(st.war.armies.a1.owner, 'S'); assert.equal(st.war.blocs.b1.country, 'S')
  assert.equal(st.admin.governments.S.ledger, 15); assert.equal(st.admin.governments.L.ledger, 0)
  assert.deepEqual(st.admin.governments.S.inventory, { Grain: 3, Iron: 3 }); assert.deepEqual(st.admin.governments.L.inventory, {})
  assert.deepEqual(st.countries.S.titularNations, ['a', 'b'])
  assert.deepEqual({ into: st.countries.L.mergedInto, turn: st.countries.L.mergedTurn, before: st.countries.L.titularNationsBefore, now: st.countries.L.titularNations }, { into: 'S', turn: 5, before: ['b'], now: [] })
  assert.ok(st.countries.L, 'the emptied record stays')
  assert.equal(rec.kind, 'Merger'); assert.equal(rec.status, 'executed'); assert.equal(st.diplomacy.treaties.at(-1), rec)
  assert.deepEqual(st.commitments.map(c => c.id), ['c2', 'c3'], 'the absorbed Government\'s commitments lapse')
  assert.deepEqual(st.diplomacy.proposals.map(p => [p.id, p.status, p.reason]), [['pr1', 'rejected', 'merged'], ['pr2', 'pending', undefined]])
})

test('executeMerger: open wars pass to the senior; a war between the two and a duplicate of the senior\'s own war end', () => {
  const ctx = mk(), rec = executeMerger(ctx, { senior: 'S', lesser: 'L' }), w = Object.fromEntries(ctx.state.war.wars.map(x => [x.id, x]))
  assert.deepEqual([w.w1.a, w.w1.b, w.w1.active], ['S', 'X', true])
  assert.equal(w.w2.result, 'merged'); assert.equal(w.w2.active, false)
  assert.equal(w.w3.result, 'merged-duplicate'); assert.equal(w.w4.ended, undefined, 'the senior\'s own war goes on')
  assert.deepEqual([w.w5.a, w.w5.b, w.w5.internal, w.w5.active], ['S', 'b1', true, true], 'an internal war passes too')
  assert.deepEqual(rec.inherited.wars, ['w1', 'w5'])
})

test('executeMerger: Dependency treaties end quietly, other obligations are re-keyed, duplicates and pair treaties end, claims and CBs follow', () => {
  const ctx = mk(), rec = executeMerger(ctx, { senior: 'S', lesser: 'L' }), t = Object.fromEntries(ctx.state.diplomacy.treaties.filter(x => x.id.startsWith('t') && x.kind !== 'Merger').map(x => [x.id, x]))
  assert.equal(t.t1.status, 'ended'); assert.equal(t.t1.endedBy, 'merger'); assert.equal(t.t1.breach, undefined, 'no breach')
  assert.deepEqual([t.t2.status, t.t2.parties], ['active', ['S', 'Y']])
  assert.equal(t.t3.status, 'ended', 'a treaty between the two ends')
  assert.equal(t.t4.status, 'ended', 'a duplicate of one the senior already has ends'); assert.equal(t.t5.status, 'active')
  assert.deepEqual([t.t6.status, t.t6.imposers], ['active', ['S']]); assert.deepEqual([t.t7.status, t.t7.target], ['active', 'S'])
  assert.deepEqual([t.t8.status, t.t8.parties, t.t8.guarantor], ['active', ['X', 'S'], 'X'])
  assert.deepEqual(rec.inherited.ended.sort(), ['t1', 't3', 't4']); assert.deepEqual(rec.inherited.treaties.sort(), ['t2', 't6', 't7', 't8'])
  assert.deepEqual(ctx.state.diplomacy.claims, [{ holder: 'S', target: 'X', province: 'p:3,0' }, { holder: 'X', target: 'S', province: 'p:1,0' }], 'the claim of S on L became a claim on itself and is dropped')
  assert.deepEqual(ctx.state.diplomacy.cbs.map(c => [c.id, c.holder, c.target]), [['cb2', 'X', 'S']])
})

test('strategic readouts (contiguity, population, military) and the Dependency that forbids sovereignty', () => {
  const ctx = { state: { world: { provinces: { 'p:0': { owner: 'S' }, 'q:0': { owner: 'L' }, 'q:1': { owner: 'L' }, 'q:2': { owner: 'L' } } },
      polity: { cells: { cs: { region: 'rS', population: 100 }, cl: { region: 'rL', population: 30 } } },
      war: { units: { u1: { n: 10 }, u2: { n: 40 } }, armies: { a1: { owner: 'L', units: ['u1'] }, a2: { owner: 'S', units: ['u2'] } } },
      diplomacy: { treaties: [
        { id: 'd1', kind: 'Dependency', status: 'active', subject: 'L', overlord: 'X', axes: [{ axis: 'ForeignPolicy' }] },
        { id: 'd2', kind: 'Dependency', status: 'active', subject: 'L', overlord: 'S', axes: [{ axis: 'ForeignPolicy' }] },
        { id: 'd3', kind: 'Dependency', status: 'active', subject: 'L', overlord: 'X', axes: [{ axis: 'MilitaryCap' }] },
        { id: 'd4', kind: 'Dependency', status: 'ended', subject: 'L', overlord: 'Z', axes: [{ axis: 'ForeignPolicy' }] }] } },
    derive: { worldmap: { neighbors: p => ({ 'q:0': ['p:0', 'q:1'], 'q:1': ['q:0', 'q:2'], 'q:2': ['q:1'], 'p:0': ['q:0'] })[p] ?? [], regionOwner: r => ({ rS: 'S', rL: 'L' })[r] } } }
  const s = strategic(ctx, 'S', 'L')
  assert.ok(Math.abs(s.contiguity - 1 / 3) < 1e-9 && Math.abs(s.population - 0.3) < 1e-9 && Math.abs(s.military - 0.25) < 1e-9, JSON.stringify(s))
  assert.deepEqual(forbiddenBy(ctx, 'S', 'L').map(t => t.id), ['d1'], 'only an active ForeignPolicy Dependency of the lesser whose overlord is not the senior')
})
