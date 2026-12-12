// Delivered cultural need: Sympathy's base term, the titular Identity bonus (nations/needs.js, countries/standing.js) and leaderless defection (economics/defection.js).
// WRITTEN 2026-12-12 for the slice of nations_needs_defection.patch. Pure readouts on a fake ctx: no package, no turn.
import test from 'node:test'
import assert from 'node:assert/strict'
import { identityMet, needSatisfaction, titularIdentityEase } from '../src/modules/nations/needs.js'
import { titularOf } from '../src/modules/nations/core.js'
import { sympathy } from '../src/modules/countries/standing.js'
import { defectionShare, stepDefection } from '../src/modules/economics/defection.js'

const close = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-9, `${m ?? ''} ${a} vs ${b}`)
// Country X owns region RX, Y owns RY. X's titular set is [A]. Cells: A in X (pop 100), B in X (pop 300), A in Y (pop 50).
const world = (T = {}, cells = {}, extra = {}) => {
  const TUNE = { 'eps.need': 1e-9, ...T }
  const ctx = { T: k => TUNE[k] ?? 0, ruleset: { tuning: Object.fromEntries(Object.entries(T).map(([k, v]) => [k, { value: v }])) },
    state: { nations: { presence: { 'p:0,0': { A: 100, B: 100 }, 'p:1,0': { A: 50, B: 200 } } },
      world: { provinces: { 'p:0,0': { owner: 'X' }, 'p:1,0': { owner: 'Y' } } },
      countries: { X: { titularNations: ['A'] }, Y: { titularNations: [] } },
      polity: { cells: {
        'A|peasants|RX': { nation: 'A', region: 'RX', population: 100, ...cells.ax },
        'B|peasants|RX': { nation: 'B', region: 'RX', population: 300, ...cells.bx },
        'A|peasants|RY': { nation: 'A', region: 'RY', population: 50, ...cells.ay } } },
      admin: { governments: {} }, ...extra } }
  ctx.derive = { worldmap: { regionOwner: r => (r === 'RX' ? 'X' : 'Y') },
    nations: { titularOf: (c) => titularOf(ctx, c) } }
  ctx.derive.nations = { ...ctx.derive.nations, identityMet: k => identityMet(ctx, k), needSatisfaction: (n, c) => needSatisfaction(ctx, n, c), titularIdentityEase: k => titularIdentityEase(ctx, k) }
  return ctx }
const tgt = (target, delivered) => ({ target: { identity_autonomy: target }, delivered: { identity_autonomy: delivered } })

test('identityMet: the delivered share of the target, clamped to [0, 1]; null when the cell has no target (channel off)', () => {
  const c = world({}, { ax: tgt(100, 25), bx: tgt(300, 900), ay: {} })
  close(identityMet(c, 'A|peasants|RX'), 0.25); assert.equal(identityMet(c, 'B|peasants|RX'), 1, 'over-delivery is capped'); assert.equal(identityMet(c, 'A|peasants|RY'), null)
  assert.equal(identityMet(c, 'nobody'), null)
  assert.equal(identityMet(world({}, { ax: { target: { identity_autonomy: 100 } } }), 'A|peasants|RX'), 0, 'a target with nothing delivered reads 0, not null')
})

test('needSatisfaction: population-weighted mean over the Nation\'s cells in THAT Country; cells without a target are skipped; null when none has one', () => {
  const c = world({}, { ax: tgt(100, 100), bx: tgt(300, 0), ay: tgt(50, 50) })
  close(needSatisfaction(c, 'A', 'X'), 1); close(needSatisfaction(c, 'B', 'X'), 0); close(needSatisfaction(c, 'A', 'Y'), 1)
  const two = world({}, { ax: tgt(100, 100), bx: tgt(300, 150) }); two.state.polity.cells['A|clergy|RX'] = { nation: 'A', region: 'RX', population: 300, ...tgt(300, 0) }
  close(needSatisfaction(two, 'A', 'X'), (100 * 1 + 300 * 0) / 400, 'weights are populations')
  assert.equal(needSatisfaction(world({}, {}), 'A', 'X'), null, 'no targets anywhere: no reading'); assert.equal(needSatisfaction(c, 'Z', 'X'), null)
})

test('titularIdentityEase: titular.identity x the share delivered; 0 while the key is 0, for a non-titular Nation, and for a bare declaration (nothing delivered)', () => {
  const cells = { ax: tgt(100, 50), bx: tgt(300, 300), ay: tgt(50, 50) }
  assert.equal(titularIdentityEase(world({}, cells), 'A|peasants|RX'), 0, 'off by default')
  const on = world({ 'titular.identity': 0.4 }, cells)
  close(titularIdentityEase(on, 'A|peasants|RX'), 0.2, 'titular A in X, half delivered')
  assert.equal(titularIdentityEase(on, 'B|peasants|RX'), 0, 'B is not titular in X, however well served')
  assert.equal(titularIdentityEase(on, 'A|peasants|RY'), 0, 'A is not titular in Y')
  assert.equal(titularIdentityEase(world({ 'titular.identity': 0.4 }, { ax: tgt(100, 0) }), 'A|peasants|RX'), 0, 'declared but nothing delivered eases nothing')
  assert.equal(titularIdentityEase(world({ 'titular.identity': 0.4 }, {}), 'A|peasants|RX'), 0, 'no target (channel off): nothing')
})

test('Sympathy\'s delivered-need term: half delivered is neutral, more raises it, less lowers it, none without a target', () => {
  const base = world({}, { ax: {} }), s0 = sympathy(base, 'A', 'X')
  close(s0, 1 + 0.5 * (100 / 150), 'titular (1) + standing.kin x the share of A living in X (100 of 150), no target: no need term')
  const at = d => sympathy(world({}, { ax: tgt(100, d) }), 'A', 'X')
  close(at(50), s0, 'half delivered is neutral'); close(at(100), s0 + 0.5, 'full delivery adds standing.need x 0.5'); close(at(0), s0 - 0.5, 'none delivered subtracts it')
  close(sympathy(world({ 'standing.need': 0 }, { ax: tgt(100, 100) }), 'A', 'X'), s0, 'standing.need 0 switches the term off')
  close(sympathy(world({ 'standing.need': 2 }, { ax: tgt(100, 100) }), 'A', 'X'), s0 + 1, 'and scales it')
})

test('defectionShare: (unmet - threshold) / (1 - threshold) above the threshold, 0 at or below it, 1 at full unmet; the threshold is a tuning key', () => {
  const c = world()
  assert.equal(defectionShare(c, 0.3), 0, 'exactly at the threshold loses nothing'); assert.equal(defectionShare(c, 0.1), 0); assert.equal(defectionShare(c, 0), 0)
  close(defectionShare(c, 0.65), 0.5); close(defectionShare(c, 1), 1); assert.equal(defectionShare(c, 1.4), 1, 'clamped')
  close(defectionShare(world({ 'defect.threshold': 0.5 }), 0.75), 0.5); assert.equal(defectionShare(world({ 'defect.threshold': 1 }), 1), 0, 'a threshold of 1 never releases')
})

test('stepDefection: only the unmet pool of that Government loses labour, proportionally, in the Country\'s own cells; other pools, other Countries and met pools are untouched', () => {
  const mk = unmet => { const c = world({}, { ax: { labourCommitted: { Army: 40, Culture: 10 } }, bx: { labourCommitted: { Army: 60 } }, ay: { labourCommitted: { Army: 25 } } })
    c.state.admin.governments = { X: { poolUnmet: unmet }, Y: { poolUnmet: {} } }; return c }
  const c = mk({ Army: 0.65 }); stepDefection(c)
  const L = c.state.polity.cells
  close(L['A|peasants|RX'].labourCommitted.Army, 20, 'half of 40 goes back'); close(L['B|peasants|RX'].labourCommitted.Army, 30, 'half of 60')
  assert.equal(L['A|peasants|RX'].labourCommitted.Culture, 10, 'another pool is untouched'); assert.equal(L['A|peasants|RY'].labourCommitted.Army, 25, 'a cell of another Country is untouched')
  const at = mk({ Army: 0.3 }); stepDefection(at); assert.equal(at.state.polity.cells['A|peasants|RX'].labourCommitted.Army, 40, 'a pool exactly at the threshold loses nothing')
  const none = mk({}); stepDefection(none); assert.equal(none.state.polity.cells['B|peasants|RX'].labourCommitted.Army, 60, 'no poolUnmet, no defection')
  const full = mk({ Army: 1 }); stepDefection(full); assert.equal(full.state.polity.cells['B|peasants|RX'].labourCommitted.Army, 0, 'fully unmet: all of it returns')
  const twice = mk({ Army: 0.65 }); stepDefection(twice); stepDefection(twice); close(twice.state.polity.cells['A|peasants|RX'].labourCommitted.Army, 10, 'each turn releases the share again of what is left')
})

// ---- through a real turn (fixtures: the Ledger writes poolUnmet at step 3, stepDefection reads it right after, same turn)
import { resolveTurn } from '../src/engine/engine.js'
import { ruleset as fxRuleset, modules, registry, makeState } from './fixtures.js'
const rs = { ...fxRuleset, pools: { ...fxRuleset.pools, Scribes: { envelope: { control: 1, coordination: 0, observation: 0 } } } }
const turn = s => resolveTurn(s, rs, [], { modules, registry }).state
const unmetState = ledger => {
  const s = makeState({ labour: 400 }); const g = s.admin.governments.A; g.ledger = ledger
  g.spendingDial = { reserve: 0, sink: 'keep', entries: [
    { target: { kind: 'item', id: 'bureau' }, floor: 30, priority: 1, mandatory: true, pool: 'Bureaucrats' },
    { target: { kind: 'item', id: 'scribes' }, floor: 40, priority: 2, mandatory: true, pool: 'Scribes' }] }
  Object.values(s.polity.cells)[0].labourCommitted = { Bureaucrats: 10, Scribes: 100 }
  return s }

test('real turn: a pool unmet 0.5 (threshold 0.3) hands back (0.5 - 0.3) / 0.7 of its committed labour the same turn; a met pool keeps all of it', () => {
  const s1 = turn(unmetState(50)), c1 = Object.values(s1.polity.cells)[0]
  assert.deepEqual(s1.admin.governments.A.poolUnmet, { Scribes: 0.5 })
  assert.ok(Math.abs(c1.labourCommitted.Scribes - 100 * (1 - 0.2 / 0.7)) < 1e-6, `Scribes ${c1.labourCommitted.Scribes}`)
  assert.equal(c1.labourCommitted.Bureaucrats, 10, 'the funded pool is untouched')
  const s2 = turn(unmetState(1000)), c2 = Object.values(s2.polity.cells)[0]
  assert.deepEqual(s2.admin.governments.A.poolUnmet, {}); assert.equal(c2.labourCommitted.Scribes, 100, 'met upkeep: nobody leaves')
})

test('real turn: deterministic, and a pool unmet exactly at the threshold loses nothing', () => {
  assert.deepEqual(turn(unmetState(50)), turn(unmetState(50)))
  const s = unmetState(58)                                              // 30 + 28 of the 40 floor: unmet 12/40 = 0.3
  const out = turn(s); assert.ok(Math.abs(out.admin.governments.A.poolUnmet.Scribes - 0.3) < 1e-9); assert.ok(Math.abs(Object.values(out.polity.cells)[0].labourCommitted.Scribes - 100) < 1e-6, 'at the threshold (up to float noise) nothing is released')
})

// ---- Economics' non-material channel that feeds the readouts above (economics/nonmaterial.js), on a fake ctx
import { stepNonMaterial, cultureSupply } from '../src/modules/economics/nonmaterial.js'
const NEEDS = ['identity_autonomy', 'solidarity', 'purpose_meaning']
const culture = (T = {}, cells = null, fund = null) => {
  const TUNE = { 'nonmat.target': 0.1, ...T }
  const ctx = { T: k => TUNE[k] ?? 0, ruleset: { tuning: Object.fromEntries(Object.entries(TUNE).map(([k, v]) => [k, { value: v }])), needs: Object.fromEntries(NEEDS.map(n => [n, {}])) },
    state: { commitments: [], countries: { X: {}, Y: {} }, polity: { cells: cells ?? {
      'A|peasants|RX': { nation: 'A', region: 'RX', population: 100, labour: { Culture: 30 }, grievance: { identity_autonomy: 0.8, solidarity: 0.2, purpose_meaning: 0.2 } },
      'B|peasants|RX': { nation: 'B', region: 'RX', population: 100, labour: {}, grievance: { identity_autonomy: 0.2, solidarity: 0.2, purpose_meaning: 0.2 } },
      'A|peasants|RY': { nation: 'A', region: 'RY', population: 100, labour: {}, grievance: { identity_autonomy: 1, solidarity: 1, purpose_meaning: 1 } } } } } }
  ctx.derive = { worldmap: { regionOwner: r => (r === 'RX' ? 'X' : 'Y') }, nations: fund ? { fundWeight: fund } : {} }
  return ctx }
const total = (c, key) => NEEDS.reduce((a, n) => a + (c.state.polity.cells[key].delivered?.[n] ?? 0), 0)

test('non-material channel: off at nonmat.target 0 (nothing written); on, every cell\'s target = nonmat.target x population and delivery never exceeds target or the Country\'s Culture output', () => {
  const off = culture({ 'nonmat.target': 0 }); stepNonMaterial(off); assert.equal(off.state.polity.cells['A|peasants|RX'].target, undefined); assert.equal(off.state.polity.cells['A|peasants|RX'].delivered, undefined)
  const c = culture(); stepNonMaterial(c); const L = c.state.polity.cells
  for (const k of Object.keys(L)) for (const n of NEEDS) { close(L[k].target[n], 10, 'target = 0.1 x 100'); assert.ok(L[k].delivered[n] <= L[k].target[n] + 1e-9, `${k} ${n} within target`) }
  close(total(c, 'A|peasants|RX') + total(c, 'B|peasants|RX'), 30, 'Country X shares out exactly its 30 of Culture output (60 of room, so nothing is lost)')
  assert.equal(total(c, 'A|peasants|RY'), 0, 'Country Y has no Culture labour and gets nothing from X')
  assert.ok(L['A|peasants|RX'].delivered.identity_autonomy > L['B|peasants|RX'].delivered.identity_autonomy, 'the angrier cell gets more')
})

test('non-material channel: committed labour makes no output; output beyond what the cells need is lost; a Nation\'s fundWeight tilts the Identity/Autonomy share', () => {
  const c = culture(); c.state.polity.cells['A|peasants|RX'].labourCommitted = { Culture: 30 }; close(cultureSupply(c, 'X'), 0); stepNonMaterial(c); assert.equal(total(c, 'A|peasants|RX'), 0, 'no free Culture labour, nothing delivered')
  const big = culture(); big.state.polity.cells['A|peasants|RX'].labour.Culture = 500; stepNonMaterial(big)
  close(total(big, 'A|peasants|RX') + total(big, 'B|peasants|RX'), 60, 'capped by the need (6 slots x 10), the rest of the 500 is lost')
  const plain = culture(), tilted = culture({}, null, k => (k.startsWith('B|') ? 5 : 1)); stepNonMaterial(plain); stepNonMaterial(tilted)
  assert.ok(tilted.state.polity.cells['B|peasants|RX'].delivered.identity_autonomy > plain.state.polity.cells['B|peasants|RX'].delivered.identity_autonomy, 'fundWeight 5 pulls Identity/Autonomy output to B')
})

test('non-material channel: Culture workers are credited reliefDelivered = nonmat.value x delivered share x their free output; 0 while nonmat.value is 0', () => {
  const none = culture(); stepNonMaterial(none); assert.equal(none.state.polity.cells['A|peasants|RX'].reliefDelivered, 0)
  const c = culture({ 'nonmat.value': 2 }); stepNonMaterial(c); const L = c.state.polity.cells
  close(L['A|peasants|RX'].reliefDelivered, 2 * 1 * 30, 'all 30 of the output was delivered: value x 1 x 30'); assert.equal(L['B|peasants|RX'].reliefDelivered, 0, 'no Culture workers, no credit')
  const big = culture({ 'nonmat.value': 2 }); big.state.polity.cells['A|peasants|RX'].labour.Culture = 500; stepNonMaterial(big)
  close(big.state.polity.cells['A|peasants|RX'].reliefDelivered, 2 * (60 / 500) * 500, 'only the delivered share (60 of 500) is credited')
})
