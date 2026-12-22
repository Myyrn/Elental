// Tactics, screening, forts, garrison, tier/Estate modifiers and upkeep acquisition (war/*). WRITTEN 2026-12-13, not run. Fake ctx.
import test from 'node:test'
import assert from 'node:assert/strict'
import { TACTIC_IDS, tacticStats } from '../src/modules/war/tactics.js'
import { ammoMult, estateMod } from '../src/modules/war/modifiers.js'
import { compel, chargePlan } from '../src/modules/war/screening.js'
import { armySpeed } from '../src/modules/war/positions.js'
import { blockadeType, garrisonUnit, garrisonStrength, maintainGarrisons } from '../src/modules/war/forts.js'
import { stepAllowed } from '../src/modules/war/graph.js'
import { acquireUpkeep } from '../src/modules/war/logistics.js'
const close = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-9, `${m ?? ''} ${a} vs ${b}`)
const pool = (tags, speed = 1) => ({ combat: { tags, speed, upkeep: { Bread: 0.1 } } })
const POOLS = { 'Shock Infantry': pool(['melee']), 'Pike Infantry': pool(['reach']), Cavalry: pool(['mounted'], 3), Skirmishers: pool(['ranged']) }
const T = { 'war.forest.block': 80, 'war.garrison.perPop': 0.001, 'war.river.cost': 1.5, 'req.opinionHit': 0.2 }
const unit = (id, p, n, o = {}) => ({ id, pool: p, n, cohesion: 1, originCell: 'none', detachment: 'vanguard', ...o })
const fake = (units = {}) => ({ ruleset: { pools: POOLS, tuning: {}, war: {} }, T: k => T[k] ?? 0,
  state: { meta: { turn: 1 }, countries: {}, polity: { cells: {} }, war: { units, armies: {}, sieges: {}, occupations: {} },
    world: { regionSnapshot: { assignment: { a: 'r', b: 'r' } }, provinces: { a: { population: 2000, terrain: 'Grassland' }, b: { population: 2000, terrain: 'Grassland' } }, edges: {} } } })

test('tactics: the eight dials plus the two older names; forced march raises army speed', () => {
  assert.equal(TACTIC_IDS.length, 10); assert.equal(tacticStats('aggressive'), tacticStats('seek_battle')); assert.equal(tacticStats('defensive'), tacticStats('hold'))
  const c = fake({ x: unit('x', 'Shock Infantry', 10, { detachment: 'center' }) })
  close(armySpeed(c, { units: ['x'] }), 1); close(armySpeed(c, { units: ['x'], tactic: 'forced_march' }), 1.5)
})

test('compel: only a screening Vanguard evades; the ratio decides battle, disengage or deflect', () => {
  const c = fake({ a: unit('a', 'Shock Infantry', 100), d: unit('d', 'Shock Infantry', 100) }), A = { units: ['a'] }, D = { units: ['d'] }
  assert.equal(compel(c, A, D), 'battle'); D.tactic = 'screen'; assert.equal(compel(c, A, D), 'disengage')
  c.state.war.units.a.n = 50; assert.equal(compel(c, A, D), 'deflect'); c.state.war.units.a.n = 200; assert.equal(compel(c, A, D), 'battle')
})

test('charge: cavalry that beats the screen reaches the ranged unit; otherwise it is forced into reach', () => {
  const c = fake(), own = [unit('cav', 'Cavalry', 100)], opp = () => [unit('pike', 'Pike Infantry', 20), unit('sk', 'Skirmishers', 100)]
  const won = opp(); assert.deepEqual([...chargePlan(c, {}, own, {}, won)], ['cav']); assert.equal(won[0].id, 'sk')
  const lost = [unit('sk', 'Skirmishers', 100), unit('pike', 'Pike Infantry', 200)]; assert.equal(chargePlan(c, {}, own, {}, lost).size, 0); assert.equal(lost[0].id, 'pike')
})

test('fortress: river and forest forts block, open ones do not; a fort passes its owner', () => {
  const c = fake(); c.state.world.edges['a~b'] = { fortress: true, type: 'river' }
  assert.equal(blockadeType(c, 'a', 'b'), 'hard'); assert.equal(stepAllowed(c, 'a', 'b', { owner: 'x' }), false)
  c.state.world.edges['a~b'].owner = 'x'; assert.ok(stepAllowed(c, 'a', 'b', { owner: 'x' }))
  c.state.world.edges['a~b'] = { fortress: true }; assert.equal(blockadeType(c, 'a', 'b'), 'soft'); assert.ok(stepAllowed(c, 'a', 'b', { owner: 'x' }))
})

test('garrison: fights as a unit, keeps its losses, refills from the Region labour by priority', () => {
  const c = fake(); c.state.polity.cells['k|r'] = { labour: { 'Shock Infantry': 1000 }, labourCommitted: {}, population: 2000 }
  const g = garrisonUnit(c, 'a', 'g'); close(c.state.war.units[g.id].n, 20); c.state.war.units[g.id].n = 5; g.done()
  close(garrisonStrength(c, 'a'), 0.5); assert.equal(c.state.war.units[g.id], undefined)
  c.state.war.garrisonPriority = { r: 1 }; c.state.world.provinces.a.owner = 'x'; maintainGarrisons(c, () => true)
  close(garrisonStrength(c, 'a'), 1, '5 men + 0.25 x 1 x 20'); close(c.state.polity.cells['k|r'].labourCommitted['Shock Infantry'], 5, 'only the refill is committed here')
  maintainGarrisons(c, () => false); close(c.state.polity.cells['k|r'].labourCommitted['Shock Infantry'], 0, 'home at peace'); assert.equal(c.state.war.garrisons.a, undefined)
})

test('modifiers: Estate on the pool envelope; gunpowder degrades below cold steel without ammunition', () => {
  const c = fake(); c.state.polity.cells.n = { estate: 'nobility' }
  close(estateMod(c, { pool: 'Cavalry', originCell: 'n' }).speed, 0.9); close(estateMod(c, { pool: 'Cavalry', originCell: 'none' }).speed, 1)
  close(ammoMult(c, {}), 1); close(ammoMult(c, { ammo: 1 }), 1.5); close(ammoMult(c, { ammo: 0 }), 0.9)
})

test('upkeep: a Requisition Duty takes stock before the market; a foraging Vanguard feeds on the ground without a supply path', () => {
  const units = { v: unit('v', 'Shock Infantry', 100), m: unit('m', 'Shock Infantry', 100, { detachment: 'center' }) }, c = fake(units)
  let bought = 0; const stock = { Bread: 100 }
  c.state.economy = { warehouses: { a: { stock } } }; c.derive = { worldmap: { regionProvinces: () => ['a'] }, polity: { duty: () => 0 } }; c.services = { economics: { draw: (p, g, q) => { bought += q; return q } } }
  acquireUpkeep(c, { owner: 'x', units: ['v', 'm'], position: 'a', src: 'a' }, 0, { atWar: true, foraging: true })
  close(units.v.supply, 1); close(units.m.supply, 0); close(stock.Bread, 90, 'the Vanguard ate 10'); close(bought, 10)
  c.state.polity.cells['k|r'] = {}; c.derive.polity.duty = () => 100; bought = 0
  acquireUpkeep(c, { owner: 'x', units: ['m'], position: 'a', src: 'a' }, 1, { atWar: true, foraging: false }); close(bought, 0); close(stock.Bread, 80)
})
