// Nations: Sympathy standing events (nations/standing.js), the Statehood readout (nations/statehood.js), dominantNation and the drift share (nations/assimilation.js).
// WRITTEN 2026-12-12 on fake contexts; no package, no turn.
import test from 'node:test'
import assert from 'node:assert/strict'
import { temperament, pushStanding, tickStanding } from '../src/modules/nations/standing.js'
import { statehood } from '../src/modules/nations/statehood.js'
import { dominantNation, assimilationDrift } from '../src/modules/nations/assimilation.js'

const close = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-9, `${m ?? ''} ${a} vs ${b}`)

test('temperament: a stored non-negative number, else 1; pushStanding scales the value by it and keys the stack n>c', () => {
  const ctx = { state: { meta: { turn: 3 }, nations: { temperament: { A: 2, B: -1, C: 0 } } } }
  assert.equal(temperament(ctx, 'A'), 2); assert.equal(temperament(ctx, 'B'), 1, 'negative is ignored'); assert.equal(temperament(ctx, 'C'), 0); assert.equal(temperament(ctx, 'Z'), 1)
  pushStanding(ctx, 'A', 'X', { id: 'e1', value: 0.25, decay: { kind: 'exp', rateKey: 'd' }, source: 'test' })
  const st = ctx.state.nations.standing['A>X']; assert.equal(st.mods.length, 1); close(st.mods[0].value, 0.5); assert.equal(st.mods[0].turn, 3)
  pushStanding(ctx, 'C', 'X', { id: 'e2', value: 9, decay: { kind: 'none' } }); assert.equal(ctx.state.nations.standing['C>X'].mods[0].value, 0, 'temperament 0: no response')
})

test('tickStanding: modifiers decay each turn, emptied stacks are dropped, no state is fine', () => {
  const ctx = { T: k => ({ d: 0.5, 'eps.modifier': 0.01 })[k], state: { meta: { turn: 1 }, nations: {} } }
  tickStanding(ctx); assert.equal(ctx.state.nations.standing, undefined)
  pushStanding(ctx, 'A', 'X', { id: 'e', value: 0.1, decay: { kind: 'exp', rateKey: 'd' } })
  tickStanding(ctx); close(ctx.state.nations.standing['A>X'].mods[0].value, 0.05)
  tickStanding(ctx); tickStanding(ctx); tickStanding(ctx); assert.equal(ctx.state.nations.standing['A>X'], undefined, 'faded below eps.modifier: dropped')
})

// Statehood: Nation N lives in X (not titular anywhere), concentrated in one province.
const sh = (o = {}) => {
  const ctx = { T: () => 0, ruleset: { tuning: {} },
    state: { nations: { presence: { 'p:0,0': { N: 90, M: 10 }, 'p:1,0': { N: 10, M: 90 } } }, world: { provinces: { 'p:0,0': { x: 0, y: 0, owner: 'X' }, 'p:1,0': { x: 1, y: 0, owner: 'X' } } },
      countries: { X: { titularNations: ['M'] } }, polity: { cells: { 'N|peasants|RX': { nation: 'N', region: 'RX' } } } },
    derive: { worldmap: { regionOwner: () => 'X', neighbors: p => (p === 'p:0,0' ? ['p:1,0'] : ['p:0,0']) }, countries: { sympathy: () => o.sym ?? 0.1 }, polity: { questions: () => o.q ?? [{ key: 'N|peasants|RX|identity_autonomy', cell: 'N|peasants|RX' }] } } }
  if (o.titular) ctx.state.countries.Z = { titularNations: ['N'] }
  return ctx }

test('statehood: four preconditions (stateless, concentrated, low Sympathy, live Identity/Autonomy Question); ready only when all hold', () => {
  const r = statehood(sh(), 'N', 'X'); assert.deepEqual(r.conditions, { stateless: true, concentrated: true, lowSympathy: true, pressure: true }); assert.equal(r.ready, true); assert.deepEqual(r.questions, ['N|peasants|RX|identity_autonomy'])
  const bad = (o, k) => { const x = statehood(sh(o), 'N', 'X'); assert.equal(x.conditions[k], false, k); assert.equal(x.ready, false) }
  bad({ titular: true }, 'stateless'); bad({ sym: 0.5 }, 'lowSympathy'); bad({ q: [] }, 'pressure'); bad({ q: [{ key: 'N|peasants|RX|subsistence', cell: 'N|peasants|RX' }] }, 'pressure')
  assert.equal(statehood(sh({ sym: 0.2 }), 'N', 'X').conditions.lowSympathy, true, 'at the threshold counts')
})

// dominantNation / drift: Region R = p0, p1 owned by X; cells for A and B of one Estate.
const dr = (T = {}, presence = { 'p:0,0': { A: 20, B: 80 }, 'p:1,0': { A: 30, B: 70 } }) => {
  const TUNE = { 'assim.k': 0.5, 'core.lambda': 2, 'core.shareExp': 1, ...T }
  const ctx = { T: k => TUNE[k] ?? 0, ruleset: { tuning: Object.fromEntries(Object.entries(TUNE).map(([k, v]) => [k, { value: v }])) },
    state: { nations: { presence }, world: { provinces: { 'p:0,0': { x: 0, y: 0, owner: 'X' }, 'p:1,0': { x: 1, y: 0, owner: 'X' } } }, countries: { X: { titularNations: ['B'] } },
      polity: { cells: { 'A|peasants|R': { nation: 'A', estate: 'peasants', region: 'R', population: 50 }, 'B|peasants|R': { nation: 'B', estate: 'peasants', region: 'R', population: 150 } } } },
    derive: { worldmap: { regionOwner: () => 'X', regionProvinces: () => ['p:0,0', 'p:1,0'], neighbors: p => (p === 'p:0,0' ? ['p:1,0'] : ['p:0,0']) }, countries: { sympathy: () => 0 }, nations: { policyOf: () => 'none' } } }
  return ctx }

test('dominantNation: the Nation with most people in the Region and its share; ties to the lowest id; null for an empty Region', () => {
  const d = dominantNation(dr(), 'R'); assert.equal(d.nation, 'B'); close(d.share, 150 / 200)
  assert.equal(dominantNation(dr({}, { 'p:0,0': { A: 50, B: 50 } }), 'R').nation, 'A', 'tie: lowest id')
  assert.equal(dominantNation(dr({}, {}), 'R'), null)
})

test('assimilationDrift: off at assim.k 0; none for the dominant Nation itself or without a same-Estate cell of the dominant Nation; otherwise a share in [0, 1] growing with k', () => {
  assert.deepEqual(assimilationDrift(dr({ 'assim.k': 0 }), 'A|peasants|R'), { share: 0, to: null })
  assert.equal(assimilationDrift(dr(), 'B|peasants|R').share, 0, 'the dominant Nation does not drift')
  const noCell = dr(); delete noCell.state.polity.cells['B|peasants|R']; noCell.state.polity.cells['B|clergy|R'] = { nation: 'B', estate: 'clergy', region: 'R', population: 10 }
  assert.deepEqual(assimilationDrift(noCell, 'A|peasants|R'), { share: 0, to: null }, 'no dominant-Nation cell of the same Estate')
  const lo = assimilationDrift(dr({ 'assim.k': 0.1 }), 'A|peasants|R'), hi = assimilationDrift(dr({ 'assim.k': 0.5 }), 'A|peasants|R')
  assert.equal(lo.to, 'B|peasants|R'); assert.ok(lo.share >= 0 && hi.share <= 1 && hi.share > lo.share, `${lo.share} < ${hi.share}`)
  assert.equal(assimilationDrift(dr({ 'assim.k': 1e6 }), 'A|peasants|R').share, 1, 'clamped at 1')
})
