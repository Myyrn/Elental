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
const cellCtx = (c, tuning = {}) => ({ T: k => ({ 'teach.rate': 0.02 })[k], ruleset: { tuning }, derive: { polity: {}, war: {} }, state: { nations: { affinity: {} }, polity: { cells: { k: c } } } })
test('natural re-skilling: slow, needs no Teachers, conserves headcount, stops at the target, leaves extinct pools and committed labour alone', () => {
  const mk = () => ({ population: 10000, nation: 'v', labour: { Agriculture: 9000, Mining: 0, Culture: 0, Teaching: 0 }, labourCommitted: { Agriculture: 100 }, laborProfile: { Agriculture: 0.7, Mining: 0.2, Culture: 0.1 } })
  const c = mk(), x = cellCtx(c); const moved = teachCell(x, 'k', new Set(['Culture']))
  close(moved, 0, 'no Teachers: Teaching moves nobody'); close(c.flow.reskill, 0.00002 * 10000); close(c.labour.Mining, 0.2); close(c.labour.Culture, 0, 'extinct stays extinct')
  close(c.labour.Agriculture + c.labour.Mining, 9000)
  for (let i = 0; i < 20000; i++) teachCell(x, 'k', new Set(['Culture']))
  assert.ok(Math.abs(c.labour.Mining - 2000) < 1e-6, 'converges to the target, never past'); assert.ok(c.labour.Agriculture >= 100 - 1e-9)
  const t = mk(); t.labour.Teaching = 100; t.laborProfile.Teaching = 0.01; t.labour.Agriculture = 8900
  const slow = teachCell(cellCtx(t), 'k', new Set()); close(slow, 100 * 0.02); assert.ok(slow > t.flow.reskill, 'Teaching is faster than natural re-skilling')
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
