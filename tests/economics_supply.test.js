// Supply response (economics/adapt.js, teaching.js): market re-focus, the market tilt, natural re-skilling. WRITTEN 2026-12-19, only this file run.
import test from 'node:test'
import assert from 'node:assert/strict'
import { refocusDelta, tilt, adaptKey } from '../src/modules/economics/adapt.js'
import { teachCell } from '../src/modules/economics/teaching.js'
import { poolLabour } from '../src/modules/economics/derive.js'
import { resolveTurn } from '../src/engine/engine.js'
import { ruleset, modules, registry, makeState } from './fixtures.js'
const sum = o => Object.values(o).reduce((a, b) => a + b, 0), close = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-9, `${m ?? ''} ${a} vs ${b}`)
const O = { rate: 0.5, cap: 0.15, reach: 0.25, eff: 0.6 }

test('re-focus: effort leaves the pool that pays less for the one that pays more, capped, and part of it is lost', () => {
  const d = refocusDelta({ Agriculture: 100, Woodcraft: 100 }, { Agriculture: 1, Woodcraft: 3 }, O)       // mean 2: Agriculture at 0.5 releases min(0.15, 0.5 x 0.5) = 15
  close(d.Agriculture, -15); close(d.Woodcraft, 15 * 0.6); assert.ok(sum(d) < 0, 'labour is lost to inefficiency, never created')
  const off = refocusDelta({ Agriculture: 100, Woodcraft: 100 }, { Agriculture: 1, Woodcraft: 3 }, { ...O, rate: 0 }); assert.deepEqual(off, {})
  assert.deepEqual(refocusDelta({ A: 100, B: 100 }, { A: 2, B: 2 }, O), {}, 'equal pay: nobody moves')
  assert.deepEqual(refocusDelta({ A: 100 }, { A: 2 }, O), {}, 'one pool: nowhere to go')
})
test('re-focus: a pool can take at most `reach` of its own labour (or a tenth of the cell for a pool it barely has)', () => {
  const d = refocusDelta({ Agriculture: 1000, Woodcraft: 10 }, { Agriculture: 0.1, Woodcraft: 10 }, O)   // release 150, but Woodcraft takes at most 0.25 x max(10, 0.1 x 1010) = 25.25
  close(d.Woodcraft, 25.25 * 0.6); close(d.Agriculture, -150 * 25.25 / 150)
  const idle = refocusDelta({ Agriculture: 100, Crafting: 100 }, { Agriculture: 2, Crafting: 0 }, O)       // a pool with no work that pays sends people away and takes none
  close(idle.Crafting, -15); assert.ok(idle.Agriculture > 0)
})
test('market tilt: producing pools of the target lean toward the better paid, the total is kept, pools without work are left alone', () => {
  const t = tilt({ Agriculture: 500, Woodcraft: 500, Culture: 100 }, { Agriculture: 1, Woodcraft: 3 }, 0.3)  // mean 2; factors 0.85 and 1.15
  close(t.Agriculture, 425); close(t.Woodcraft, 575); close(t.Culture, 100)
  assert.deepEqual(tilt({ Agriculture: 500 }, { Agriculture: 1 }, 0.3), { Agriculture: 500 }); assert.deepEqual(tilt({ A: 1, B: 1 }, { A: 1, B: 3 }, 0), { A: 1, B: 1 })
})
test('poolLabour: re-focus adds or removes effective effort, never below zero', () => {
  const ctx = { ctx: 0, state: { polity: { cells: { k: { labour: { Woodcraft: 100 }, labourCommitted: {} } } } }, scratch: { refocus: { k: { Woodcraft: 15, Agriculture: -50 } } } }
  close(poolLabour(ctx, 'k', 'Woodcraft'), 115); close(poolLabour(ctx, 'k', 'Agriculture'), 0)
})
const cellCtx = (c, tuning = {}) => ({ T: k => ({ 'teach.rate': 0.25 })[k], ruleset: { tuning }, derive: { polity: {}, war: {} }, state: { nations: { affinity: {} }, polity: { cells: { k: c } } } })
test('natural re-skilling: slow, needs no Teachers, conserves headcount, stops at the target, leaves extinct pools and committed labour alone', () => {
  const mk = () => ({ population: 10000, nation: 'v', labour: { Agriculture: 9000, Mining: 0, Culture: 0, Teaching: 0 }, labourCommitted: { Agriculture: 100 }, laborProfile: { Agriculture: 0.7, Mining: 0.2, Culture: 0.1 } })
  const c = mk(), x = cellCtx(c); const moved = teachCell(x, 'k', new Set(['Culture']))
  close(moved, 0, 'no Teachers: Teaching moves nobody'); close(c.flow.reskill, 0.00002 * 10000); close(c.labour.Mining, 0.2); close(c.labour.Culture, 0, 'extinct stays extinct')
  close(c.labour.Agriculture + c.labour.Mining, 9000)
  for (let i = 0; i < 20000; i++) teachCell(x, 'k', new Set(['Culture']))
  assert.ok(Math.abs(c.labour.Mining - 2000) < 1e-6, 'converges to the target, never past'); assert.ok(c.labour.Agriculture >= 100 - 1e-9)
  const t = mk(); t.labour.Teaching = 100; t.laborProfile.Teaching = 0.01; t.labour.Agriculture = 8900
  const slow = teachCell(cellCtx(t), 'k', new Set()); close(slow, 100 * 0.25); assert.ok(slow > t.flow.reskill, 'Teaching is faster than natural re-skilling')
})
test('natural re-skilling: off at adapt.selfRetrain 0; keys have defaults', () => {
  const c = { population: 10000, nation: 'v', labour: { Agriculture: 9000, Mining: 0 }, laborProfile: { Agriculture: 0.8, Mining: 0.2 } }
  teachCell(cellCtx(c, { 'adapt.selfRetrain': { value: 0 } }), 'k', new Set()); close(c.labour.Mining, 0); assert.equal(adaptKey({ ruleset: {} }, 'refocus.rate'), 0.5)
})
test('engine: turns run with re-focus on, labour stays finite and non-negative, runs are deterministic', () => {
  const run = (s, n) => { for (let i = 0; i < n; i++) s = resolveTurn(s, ruleset, [], { modules, registry }).state; return s }
  const a = run(makeState({ labour: 300 }), 3), b = run(makeState({ labour: 300 }), 3)
  assert.deepEqual(a, b)
  for (const c of Object.values(a.polity.cells)) for (const v of Object.values(c.labour)) assert.ok(Number.isFinite(v) && v >= 0)
})

// ---- Government levers (economics/levers.js, adapt.js planned)
import { registerLeverActions, paySubsidies } from '../src/modules/economics/levers.js'
import { planned } from '../src/modules/economics/adapt.js'
const leverCtx = (extra = {}) => ({ ruleset: { tuning: {}, goods: { Grain: { baseValue: 1 }, Gold: { numeraire: true } } },
  state: { admin: { governments: { a: { ledger: 100, inventory: {} } } }, polity: { cells: { c1: { wealth: 0 }, c2: { wealth: 0 } } }, world: { provinces: { p: { owner: 'a' } } }, economy: { lastMarket: {} } }, scratch: { prod: { c1: { Grain: 10 }, c2: { Grain: 30 } } }, derive: { economics: { zoneOf: () => 'z' } }, ...extra })
test('levers: price band and subsidy are Government dials with checked parameters; null clears a band', () => {
  const types = {}; registerLeverActions({ register: t => { types[t.id] = t } }); const c = leverCtx(), order = params => ({ actor: { kind: 'government', country: 'a' }, params })
  assert.ok(types.setPriceBand.validate(c, order({ good: 'Grain', floor: 1, ceiling: 3 })).ok); assert.ok(!types.setPriceBand.validate(c, order({ good: 'Grain', floor: 4, ceiling: 3 })).ok)
  assert.ok(!types.setPriceBand.validate(c, order({ good: 'Gold', floor: 1 })).ok, 'not the money metal'); assert.ok(!types.setSubsidy.validate(c, order({ good: 'Grain', perUnit: -1 })).ok)
  types.setPriceBand.apply(c, order({ good: 'Grain', floor: 1, ceiling: 3 })); assert.deepEqual(c.state.admin.governments.a.priceBands, { Grain: { floor: 1, ceiling: 3 } })
  types.setPriceBand.apply(c, order({ good: 'Grain', floor: null, ceiling: null })); assert.deepEqual(c.state.admin.governments.a.priceBands, {})
  types.setSubsidy.apply(c, order({ good: 'Grain', perUnit: 0.5 })); assert.equal(c.state.admin.governments.a.subsidies.Grain, 0.5)
})
test('subsidy: paid per unit produced to the producing cells, within a share of the start-of-turn Ledger, pro rata when short', () => {
  const c = leverCtx(); c.state.admin.governments.a.subsidies = { Grain: 0.5 }
  paySubsidies(c, { a: 100 }, () => 'a'); close(c.state.polity.cells.c1.wealth, 5); close(c.state.polity.cells.c2.wealth, 15); close(c.scratch.lever.a.spend, 20)
  const s = leverCtx(); s.state.admin.governments.a.subsidies = { Grain: 0.5 }; paySubsidies(s, { a: 10 }, () => 'a')                                  // share 0.3 x 10 = 3 of 20 due
  close(s.state.polity.cells.c1.wealth, 5 * 3 / 20); close(s.scratch.lever.a.spend, 3)
})
test('price band, in the engine: a floor above the price makes the Government buy (within the budget share), a ceiling below it sells inventory', () => {
  const play = (setup, n = 2) => { let s = makeState({ labour: 300 }); setup(s.admin.governments.A); for (let i = 0; i < n; i++) s = resolveTurn(s, ruleset, [], { modules, registry }).state; return s.admin.governments.A }
  const base = play(() => {}), floor = play(g => { g.priceBands = { Grain: { floor: 1000 } } })
  assert.ok((floor.inventory?.Grain ?? 0) > 0, 'bought Grain under the floor'); assert.ok(!((base.inventory?.Grain ?? 0) > 0))
  const scarce = { ...ruleset, consumption: { ...ruleset.consumption, subsistence: [{ any: ['Grain'], perCapita: 5 }] } }          // a famine: demand far above stock
  let s1 = makeState({ labour: 300 }); s1.admin.governments.A.priceBands = { Grain: { ceiling: 0.0001 } }; s1.admin.governments.A.inventory = { Grain: 500 }
  const sell = resolveTurn(s1, scarce, [], { modules, registry }).state.admin.governments.A
  assert.ok(sell.inventory.Grain < 500, 'sold inventory over the ceiling')
})
test('subsidy and planning posture, in the engine: a subsidy raises producers\' Wealth, the planning tilt runs, both deterministic', () => {
  const run = (setup) => { let s = makeState({ labour: 300 }); setup(s.admin.governments.A); for (let i = 0; i < 2; i++) s = resolveTurn(s, ruleset, [], { modules, registry }).state; return s }
  const wealth = s => Object.values(s.polity.cells).reduce((a, c) => a + c.wealth, 0)
  const none = run(() => {}), sub = run(g => { g.subsidies = { Grain: 2 } })
  assert.ok(wealth(sub) > wealth(none), 'producers were paid'); assert.ok(sub.admin.governments.A.ledger < none.admin.governments.A.ledger + 1e-9, 'out of the Ledger')
  const p1 = run(g => { g.planningPosture = 1 }), p2 = run(g => { g.planningPosture = 1 }); assert.deepEqual(p1, p2)
  for (const c of Object.values(p1.polity.cells)) for (const v of Object.values(c.labour)) assert.ok(Number.isFinite(v) && v >= 0)
})
test('planning tilt of the signal: posture 0 returns the market signal untouched', () => {
  const ctx = { derive: { worldmap: { regionOwner: () => 'a' } }, state: { admin: { governments: { a: { planningPosture: 0 } } } }, scratch: { zs: {} } }, pi = { A: 1, B: 3 }
  assert.deepEqual(planned(ctx, 'n|e|r1', pi, { A: 1, B: 1 }), pi)
})
