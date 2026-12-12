// Countries readouts (kb countries__kb.md rev 2, 2026-11-29; src/modules/countries/). WRITTEN, NOT YET RUN. The standing math is tested against a FAKE ctx with the same keys the code reads (as tests/ai_diplomacy.test.js injects reads);
// the last test registers the module on the fixtures' real engine.
import test from 'node:test'
import assert from 'node:assert/strict'
import { makeCtx } from '../src/engine/engine.js'
import { countriesModule, territory, population, capital, isEmpty, relationState, governmentReadout } from '../src/modules/countries/module.js'
import { sympathy, foreignStanding, governmentStanding, opinion, satisfaction, nationShare } from '../src/modules/countries/standing.js'
import { ruleset, modules, registry, makeState } from './fixtures.js'

const close = (a, b, m = '') => assert.ok(Math.abs(a - b) < 1e-9, `${m} ${a} vs ${b}`)
const TUNING = { 'opinion.alignGain': 0.5, 'treaty.depBenefit': 0.2, 'treaty.axisBurden': 0.5 }
const AK = 'a|peasants|rA', BK = 'b|peasants|rA', NK = 'b|nobles|rB'      // two Nations' cells in Country A (region rA), one in Country B (region rB)
/** Country A: p1, p2 (population 100, 300); Country B: p3 (200). Nation a: 400 people, all in A. Nation b: 50 in A, 150 in B. Weights = cell population. Defaults: standing.titular 1, standing.kin 0.5, standing.align 0.5, standing.portrait 0.5. */
const fake = ({ rec = {}, amalgam = {}, holds = [] } = {}) => {
  const state = { countries: { A: { titularNations: ['a'] }, B: { titularNations: ['b'] } },
    world: { provinces: { p1: { owner: 'A', population: 100 }, p2: { owner: 'A', population: 300 }, p3: { owner: 'B', population: 200 } } },
    nations: { presence: { p1: { a: 100 }, p2: { a: 300, b: 50 }, p3: { b: 150 } } },
    polity: { cells: { [AK]: { nation: 'a', population: 400, pref: {} }, [BK]: { nation: 'b', population: 100, pref: {} }, [NK]: { nation: 'b', population: 200, pref: {} } } },
    diplomacy: { treaties: [], claims: [] }, war: { wars: [] } }
  const ctx = { state, T: k => TUNING[k], ruleset: { tuning: {}, rights: { Council: {}, 'Veto.war': {} } },
    derive: { worldmap: { regionOwner: r => (r === 'rA' ? 'A' : 'B') },
      polity: { actionRecord: c => rec[c] ?? {}, awareness: () => 1, weight: k => state.polity.cells[k].population, amalgam: c => amalgam[c] ?? {}, right: (k, id) => holds.includes(`${k}#${id}`) },
      administration: { controlSupply: () => 100, controlGrant: () => 10 }, diplomacy: { activeCBs: (a, b) => [`${a}>${b}`] } } }
  return { state, ctx } }

test('Sympathy: titular there + the share of the Nation living there (+ decaying standing modifiers when present); nationShare reads presence counts', () => {
  const { state, ctx } = fake()
  close(nationShare(ctx, 'a', 'A'), 1); close(nationShare(ctx, 'b', 'A'), 0.25); close(nationShare(ctx, 'b', 'B'), 0.75); close(nationShare(ctx, 'zz', 'A'), 0, 'no presence')
  close(sympathy(ctx, 'a', 'A'), 1.5); close(sympathy(ctx, 'b', 'A'), 0.125); close(sympathy(ctx, 'a', 'B'), 0); close(sympathy(ctx, 'b', 'B'), 1.375)
  state.nations.standing = { 'b>A': { baseline: 0, mods: [{ id: 'm', value: 0.3, decay: { kind: 'exp', rateKey: 'pref.modDecay' }, turn: 0 }] } }
  close(sympathy(ctx, 'b', 'A'), 0.425, 'a standing modifier adds to the base')
})

test('Foreign Standing: Sympathy + an alignment term that rewards a match with the other Country\'s public record and punishes the opposite pole', () => {
  const rec = { B: { extraction_investment: 1 } }, at = pref => { const { state, ctx } = fake({ rec }); if (pref !== undefined) state.polity.cells[AK].pref = { extraction_investment: pref }; return foreignStanding(ctx, AK, 'B') }
  close(at(), 0.5 * (0.5 * 0.5 * 0.5), 'neutral cell: standing.align x |obs| x alignGain x 0.5')           // obs = sat(1) = 0.5, match = 0.5
  close(at(0.5), 0.5 * (0.5 * 0.5 * 1), 'a cell at the Government\'s visible pole gains more'); close(at(-1), 0.5 * (0.5 * -0.5), 'an opposed cell loses')
  assert.ok(at(0.5) > at() && at() > at(-1))
  const { ctx } = fake(); close(foreignStanding(ctx, AK, 'B'), 0, 'a silent record changes nothing'); close(foreignStanding(ctx, 'nope|x|y', 'B'), 0, 'unknown cell')
})

test('opinion(A, B): Weight-weighted Foreign Standing of A\'s cells + the amalgam/Portrait alignment + Improve-Relations modifiers; directional; 0 for a === b', () => {
  const { state, ctx } = fake()
  close(governmentStanding(ctx, 'A', 'B'), (400 * 0 + 100 * 1.375) / 500); close(opinion(ctx, 'A', 'B'), 0.275); close(opinion(ctx, 'B', 'A'), 0.125); assert.notEqual(opinion(ctx, 'A', 'B'), opinion(ctx, 'B', 'A'), 'directional')
  close(opinion(ctx, 'A', 'A'), 0); close(governmentStanding(ctx, 'C', 'A'), 0, 'a Country without cells')
  state.diplomacy.opinionMods = { 'A>B': { baseline: 0, mods: [{ id: 'i', value: 0.1, decay: { kind: 'exp', rateKey: 'opinion.modDecay' }, turn: 0 }] } }
  close(opinion(ctx, 'A', 'B'), 0.375, 'an Improve-Relations modifier adds')
  const w = fake({ rec: { B: { x: 1 } }, amalgam: { A: { x: 0.5 } } }).ctx           // B's visible lean (obs 0.5) matches A's amalgam (0.5): match 1
  close(opinion(w, 'A', 'B'), (400 * 0.0625 + 100 * 1.4375) / 500 + 0.5 * (0.5 * 0.5 * 1), 'cells see the record with their own prefs; the Government compares amalgam with the Portrait')
})

test('Dependency satisfaction: null without an active treaty of the pair; else standing + material (depBenefit - axisBurden per ceded axis) + rival offers (0)', () => {
  const { state, ctx } = fake(); assert.equal(satisfaction(ctx, 'A', 'B'), null)
  state.diplomacy.treaties.push({ id: 't0', kind: 'Dependency', status: 'ended', subject: 'A', overlord: 'B', axes: [{ axis: 'x' }] }); assert.equal(satisfaction(ctx, 'A', 'B'), null, 'an ended treaty does not count')
  state.diplomacy.treaties.push({ id: 't1', kind: 'Dependency', status: 'active', subject: 'A', overlord: 'B', axes: [{ axis: 'x' }, { axis: 'y' }] })
  const r = satisfaction(ctx, 'A', 'B'); assert.equal(r.treaty, 't1'); close(r.standing, 0.275); close(r.material, 0.2 - 0.5 * 2); assert.equal(r.rival, 0); close(r.value, 0.275 - 0.8)
  assert.equal(satisfaction(ctx, 'B', 'A'), null, 'the pair is directional: subject, overlord')
})

test('territory, population, capital, isEmpty and relationState are derived from provinces, cells, claims and wars', () => {
  const { state, ctx } = fake()
  assert.deepEqual(territory(ctx, 'A'), ['p1', 'p2']); assert.equal(population(ctx, 'A'), 500); assert.equal(capital(ctx, 'A'), 'p2'); assert.equal(capital(ctx, 'B'), 'p3')
  assert.equal(isEmpty(ctx, 'B'), false); assert.equal(isEmpty(ctx, 'C'), true); assert.equal(capital(ctx, 'C'), null)
  state.diplomacy.claims.push({ holder: 'A', target: 'B', province: 'p3' }, { holder: 'B', target: 'A', province: 'p1' }, { holder: 'A', target: 'C', province: 'p9' })
  state.war.wars.push({ a: 'B', b: 'A', goals: [{ type: 'cede' }] }, { a: 'A', b: 'C', goals: [] })
  const r = relationState(ctx, 'A', 'B'); assert.equal(r.claims.length, 2, 'both directions'); assert.equal(r.goals.length, 1); assert.equal(r.goals[0].a, 'B'); assert.deepEqual(r.goals[0].goals, [{ type: 'cede' }])
  assert.deepEqual(r.casus_belli, ['A>B']); assert.deepEqual(r.casus_belli_against, ['B>A']); close(r.opinion, opinion(ctx, 'A', 'B'))
})

test('Government readout: the Weight share holding Council or a Veto is institutional, the rest personalistic; the Control share is shown, not folded in', () => {
  const a = fake({ holds: [`${AK}#Council`] }).ctx, ra = governmentReadout(a, 'A')
  close(ra.councilShare, 0.8); close(ra.vetoShare, 0); close(ra.institutional, 0.8); close(ra.personalistic, 0.2); close(ra.controlShare, 0.2, '2 cells x 10 of a supply of 100')
  const b = fake({ holds: [`${AK}#Council`, `${BK}#Veto.war`] }).ctx, rb = governmentReadout(b, 'A'); close(rb.vetoShare, 0.2); close(rb.institutional, 1); close(rb.personalistic, 0)
  assert.deepEqual(governmentReadout(fake().ctx, 'C'), { councilShare: 0, vetoShare: 0, institutional: 0, personalistic: 0, controlShare: 0 })
})

test('registered on the real engine: ctx.derive.countries reads the fixtures\' provinces, cells, titular set and Weights', () => {
  const s = makeState(); s.countries = { A: { name: 'A', titularNations: ['k'] }, B: { name: 'B', titularNations: ['v'] } }
  const ctx = makeCtx(s, ruleset, { modules: [...modules, countriesModule], registry, start: s }), C = () => ctx.derive.countries
  assert.equal(C().territory('A').length, 4); assert.equal(C().population('A'), 2000); assert.equal(C().capital('A'), 'p:0,0', 'equal populations: the first id'); assert.equal(C().isEmpty('B'), true)
  close(C().sympathy('v', 'B'), 1, 'titular there, nobody of the Nation lives there'); close(C().opinion('A', 'A'), 0)
  close(C().opinion('A', 'B'), 0.5, 'cell v = 1, cell k = 0, equal Weights')
  assert.deepEqual(C().governmentReadout('A'), { councilShare: 0, vetoShare: 0, institutional: 0, personalistic: 1, controlShare: 0 })
  assert.equal(C().satisfaction('A', 'B'), null)
})
