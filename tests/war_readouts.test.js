// controlState and siegeReadout (war/readouts.js; kb war__kb.md Occupation and siege readouts). WRITTEN 2026-12-12. Fake ctx, read-only.
import test from 'node:test'
import assert from 'node:assert/strict'
import { controlState, siegeReadout } from '../src/modules/war/readouts.js'
import { siegeStrength, fortressCount } from '../src/modules/war/step.js'

const close = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-9, `${m ?? ''} ${a} vs ${b}`)
const mk = (o = {}) => {
  const TUNE = { 'war.siege.capture': 100, 'war.garrison.perPop': 0.01, ...o.T }
  const ctx = { T: k => TUNE[k] ?? 0, ruleset: { pools: { Inf: { combat: { siege: 0.5 } }, Cav: { combat: {} } } },
    state: { world: { provinces: { 'p:1,0': { owner: 'Y', population: 1000 }, 'p:2,0': { owner: 'X', population: 500 } }, edges: { 'p:1,0|p:2,0': { fortress: true }, 'p:5,5|p:5,6': {} } },
      war: { units: { u1: { pool: 'Inf', n: 200, supply: 0.8 }, u2: { pool: 'Cav', n: 100, supply: 0.3 }, u3: { pool: 'Inf', n: 50, supply: 1 } },
        armies: { a1: { id: 'a1', owner: 'X', position: 'p:1,0', units: ['u1'] }, a2: { id: 'a2', owner: 'Y', position: 'p:1,0', units: ['u3'] } },
        wars: [{ id: 'w', a: 'X', b: 'Y', active: true }], sieges: {}, occupations: {}, ...o.war } } }
  return ctx }

test('controlState: owner and controller (the occupier once captured); contested while a siege runs or an enemy army stands there; unknown province is null', () => {
  const c = mk(); c.state.world.provinces['p:3,0'] = { owner: 'Y' }
  assert.deepEqual(controlState(c, 'p:1,0'), { owner: 'Y', controller: 'Y', contested: true }, 'enemy army X at war with Y stands there')
  assert.deepEqual(controlState(c, 'p:2,0'), { owner: 'X', controller: 'X', contested: false })
  assert.deepEqual(controlState(c, 'p:3,0'), { owner: 'Y', controller: 'Y', contested: false })
  c.state.war.sieges['p:3,0'] = { besieger: 'X', progress: 10, since: 1 }; assert.equal(controlState(c, 'p:3,0').contested, true, 'a siege makes it contested')
  c.state.war.occupations['p:1,0'] = { occupier: 'X', since: 2 }; c.state.war.armies = {}; assert.deepEqual(controlState(c, 'p:1,0'), { owner: 'Y', controller: 'X', contested: false })
  c.state.war.occupations['p:2,0'] = { occupier: 'rebels', since: 2 }; assert.equal(controlState(c, 'p:2,0').controller, 'rebels', 'a rebel bloc can hold it')
  assert.equal(controlState(c, 'p:9,9'), null)
  const peace = mk({ war: { wars: [{ id: 'w', a: 'X', b: 'Y', active: false }] } }); assert.equal(controlState(peace, 'p:1,0').contested, false, 'no war: an army standing there does not contest it')
})

test('siege helpers: strength = men x the pool\'s siege rating (default 0.2) x supply; fortress count = 1 + the fortress edges touching the province', () => {
  const c = mk(); close(siegeStrength(c, { units: ['u1'] }), 200 * 0.5 * 0.8); close(siegeStrength(c, { units: ['u2'] }), 100 * 0.2 * 0.3); close(siegeStrength(c, { units: ['u1', 'u2'] }), 80 + 6)
  assert.equal(fortressCount(c, 'p:1,0'), 2); assert.equal(fortressCount(c, 'p:5,5'), 1, 'an edge without a fortress adds nothing'); assert.equal(fortressCount(c, 'p:9,9'), 1)
})

test('siegeReadout: null without a siege; otherwise progress against capture, strengths, the derived garrison, both supplies, supplyCut and no Assault', () => {
  const c = mk(); assert.equal(siegeReadout(c, 'p:1,0'), null)
  c.state.war.sieges['p:1,0'] = { besieger: 'X', progress: 40, since: 3 }
  const r = siegeReadout(c, 'p:1,0')
  assert.equal(r.besieger, 'X'); assert.equal(r.progress, 40); assert.equal(r.capture, 100); assert.equal(r.since, 3)
  close(r.besiegerStrength, 80); close(r.garrison, 0.01 * 1000 * 2, 'perPop x population x fortress count'); assert.equal(r.maxCapacity, null)
  close(r.besiegerSupply, 0.8); close(r.defenderSupply, 1); assert.equal(r.supplyCut, false); assert.equal(r.assaultAvailable, false)
  c.state.war.units.u1.supply = 0.4; const cut = siegeReadout(c, 'p:1,0'); assert.equal(cut.supplyCut, true, 'below 0.5 the besieger is cut off')
  c.state.war.armies = {}; const empty = siegeReadout(c, 'p:1,0'); assert.equal(empty.besiegerSupply, null); assert.equal(empty.supplyCut, false); assert.equal(empty.defenderSupply, null); assert.equal(empty.besiegerStrength, 0)
})

// ---- the occupation garrison and occupationReadout (WRITTEN 2026-12-12)
import { occupationReadout, garrisonDemand, troopsPresent, occupationControlCost } from '../src/modules/war/readouts.js'
const occ = (o = {}) => {
  const c = mk({ T: { 'war.garrison.perPop': 0.1, 'war.uprising.base': 0.5, 'war.martialLaw.raise': 0.5, 'war.occ.control': 0.1, ...o.T } })
  c.ruleset.tuning = Object.fromEntries(Object.entries({ 'war.occ.control': 0.1, ...o.T }).map(([k, v]) => [k, { value: v }]))
  c.state.world.regionSnapshot = { assignment: { 'p:1,0': 'R' } }
  c.state.polity = { cells: { 'A|peasants|R': { nation: 'A', warHarm: 0.5 }, 'B|peasants|R': { nation: 'B', warHarm: 0 } } }
  c.derive = { worldmap: { presence: (p, n) => (n === 'A' ? 300 : 100) }, countries: { sympathy: (n, country) => (n === 'A' ? -0.2 : 0.4) } }
  c.state.war.armies = { a1: { id: 'a1', owner: 'X', position: 'p:1,0', units: ['u3'] } }                // 50 men of X
  c.state.war.occupations = { 'p:1,0': { occupier: 'X', since: 2 } }; c.state.war.wars = []
  return c }

test('garrison demand: perPop x population x (1 + the presence-weighted war grievance); troops present are the occupier\'s armies there', () => {
  const c = occ(); close(garrisonDemand(c, 'p:1,0'), 0.1 * 1000 * (1 + 0.5 * 300 / 400), 'cell A weighs 300 of 400'); assert.equal(troopsPresent(c, 'p:1,0', 'X'), 50); assert.equal(troopsPresent(c, 'p:1,0', 'Y'), 0)
  assert.equal(garrisonDemand(c, 'p:9,9'), 0)
})

test('occupationReadout: null when not occupied; the unmet share costs Control and lowers every cell\'s uprising threshold; liberator sympathy is reported per cell', () => {
  const c = occ(); const need = garrisonDemand(c, 'p:1,0'), r = occupationReadout(c, 'p:1,0')
  assert.equal(r.occupier, 'X'); close(r.garrisonRequired, need); assert.equal(r.present, 50); close(r.unmetShare, 1 - 50 / need); close(r.martialLawControlCost, 0.1 * 1000 * (1 - 50 / need))
  assert.equal(r.perCell.length, 2); assert.deepEqual(r.perCell.map(x => x.key), ['A|peasants|R', 'B|peasants|R'])
  close(r.perCell[0].uprisingThreshold, 0.5 * 1.5 * (50 / need)); assert.equal(r.perCell[0].occupationGrievance, 0.5); assert.equal(r.perCell[0].liberatorSympathy, -0.2); assert.equal(r.perCell[1].liberatorSympathy, 0.4)
  assert.equal(occupationReadout(c, 'p:2,0'), null)
  c.state.war.units.u3.n = 5000; const full = occupationReadout(c, 'p:1,0'); assert.equal(full.unmetShare, 0, 'enough troops: no shortfall'); assert.equal(full.martialLawControlCost, 0); close(full.perCell[0].uprisingThreshold, 0.75, 'the base raised by martial law, none lost')
})

test('occupationControlCost: only for the occupier Country, and only while war.occ.control > 0', () => {
  const c = occ(); assert.ok(occupationControlCost(c, 'X') > 0); assert.equal(occupationControlCost(c, 'Y'), 0)
  const off = occ({ T: { 'war.occ.control': 0 } }); assert.equal(occupationControlCost(off, 'X'), 0)
})
