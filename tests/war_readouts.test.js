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
