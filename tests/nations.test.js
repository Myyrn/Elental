// Nations: Core, influence, titular readouts and `setTitularNations` (nations/core.js, nations/actions.js; spec nations__spec.md). WRITTEN 2026-12-09.
// Readouts run on a fake ctx (a line of provinces); the action and the grievance hook run on the demo package.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { readPackage } from '../src/data/loaders/readPackage.js'
import { EngineClient } from '../src/client/engineClient.js'
import { nationIds, share, coreStrength, influence, cores, nonTitularCost, sizeAndConcentration } from '../src/modules/nations/core.js'

// a line p:0,0 .. p:4,0; owner X for p0..p2, Y for p3, p4; X's titular set is [A], Y's is empty
const line = (presence, T = {}) => {
  const TUNE = { 'core.shareExp': 1, 'core.lambda': 2, 'titular.cost': 1, ...T }, provinces = {}; for (let i = 0; i < 5; i++) provinces[`p:${i},0`] = { x: i, y: 0, owner: i < 3 ? 'X' : 'Y' }
  const ctx = { T: k => TUNE[k] ?? 0, state: { nations: { presence }, world: { provinces }, countries: { X: { titularNations: ['A'] }, Y: { titularNations: [] } },
    polity: { cells: { 'B|peasants|X': { nation: 'B', region: 'X' }, 'A|peasants|X': { nation: 'A', region: 'X' }, 'A|peasants|Y': { nation: 'A', region: 'Y' } } } } }
  ctx.derive = { worldmap: { neighbors: p => { const i = Number(p.slice(2).split(',')[0]); return [i - 1, i + 1].filter(j => j >= 0 && j < 5).map(j => `p:${j},0`) }, regionOwner: r => r } }
  return ctx }
const P = { 'p:0,0': { A: 100 }, 'p:1,0': { A: 60, B: 40 }, 'p:2,0': { A: 10, B: 90 }, 'p:3,0': { B: 80 }, 'p:4,0': { B: 20, A: 20 } }

test('share and coreStrength: share is derived from counts; strength = people x share^exp (a big AND concentrated presence)', () => {
  const c = line(P); assert.deepEqual(nationIds(c), ['A', 'B'])
  assert.equal(share(c, 'p:1,0', 'B'), 0.4); assert.equal(share(c, 'p:9,9', 'A'), 0)
  assert.equal(coreStrength(c, 'A', 'p:0,0'), 100); assert.ok(Math.abs(coreStrength(c, 'A', 'p:1,0') - 36) < 1e-9); assert.ok(Math.abs(coreStrength(c, 'B', 'p:2,0') - 81) < 1e-9)
  assert.ok(Math.abs(coreStrength(line(P, { 'core.shareExp': 2 }), 'A', 'p:1,0') - 60 * 0.36) < 1e-9, 'the exponent is a tuning key')
})

test('influence: the strongest core seen through exp(-distance / lambda); nothing for an unknown province or a Nation without people', () => {
  const c = line(P); assert.equal(influence(c, 'A', 'p:0,0'), 100)
  const want = Math.max(100 * Math.exp(-1), 36 * Math.exp(-0.5), 1)                                  // p2 sees p0 at 2 steps, p1 at 1 step, itself (1)
  assert.ok(Math.abs(influence(c, 'A', 'p:2,0') - want) < 1e-9)
  assert.equal(influence(c, 'A', 'p:7,7'), 0); assert.equal(influence(c, 'Z', 'p:0,0'), 0)
})

test('cores: the local maxima of strength over the province graph (several allowed, a diaspora core too); a plateau has one core, the lowest id', () => {
  const c = line(P)
  assert.deepEqual(cores(c, 'A').map(x => x.province), ['p:0,0', 'p:4,0'], 'A: its homeland (100) and a diaspora pocket (10) not adjacent to a stronger A province')
  assert.deepEqual(cores(c, 'B').map(x => x.province), ['p:2,0'], 'B: p2 (81) beats p3 (80) and p1; p4 is beaten by p3')
  const flat = line({ 'p:1,0': { A: 50 }, 'p:2,0': { A: 50 } }); assert.deepEqual(cores(flat, 'A').map(x => x.province), ['p:1,0'], 'an exact tie goes to the lowest id')
  assert.deepEqual(cores(line({}), 'A'), [])
})

test('nonTitularCost: titular.cost x size x concentration for a Nation that is not titular in its Country; 0 for a titular one and while the key is 0', () => {
  const c = line(P), sc = sizeAndConcentration(c, 'B', 'X')
  assert.ok(Math.abs(sc.size - 130 / 300) < 1e-9); assert.ok(Math.abs(sc.concentration - ((40 / 130) ** 2 + (90 / 130) ** 2)) < 1e-9)
  assert.ok(Math.abs(nonTitularCost(c, 'B|peasants|X') - sc.size * sc.concentration) < 1e-9)
  assert.equal(nonTitularCost(c, 'A|peasants|X'), 0, 'titular in X')
  assert.ok(Math.abs(nonTitularCost(c, 'A|peasants|Y') - (20 / 120)) < 1e-9, 'A is the only Nation of its kind in Y and all of it lives in 2 provinces... one share each: 10 and 10 -> concentration 0.5; size 1/6')
  assert.equal(nonTitularCost(line(P, { 'titular.cost': 0 }), 'B|peasants|X'), 0); assert.equal(nonTitularCost(c, 'nobody'), 0)
})

// ---- the action and the grievance hook, on the demo package
const readJson = async path => JSON.parse(readFileSync(new URL('../' + path, import.meta.url)))
const boot = async () => { const c = new EngineClient(); await c.init(await readPackage(readJson, 'scenarios/demo'), await readJson('data/ruleset.json')); return c }
const V = { kind: 'government', country: 'vantiria' }

test('setTitularNations: validated (known Nations, at least one, no repeat, a real change); applied as the Country\'s set, with a decaying Prestige modifier for a newly titular Nation', async () => {
  const c = await boot(), reg = c.registry.get('setTitularNations'), x = () => c.ctx(), now = c.state.countries.vantiria.titularNations
  const ok = p => reg.validate(x(), { actor: V, type: 'setTitularNations', params: p }).ok
  assert.equal(ok({ nations: [] }), false); assert.equal(ok({ nations: ['nope'] }), false); assert.equal(ok({ nations: [...now, ...now] }), false); assert.equal(ok({ nations: [...now] }), false, 'no change')
  const other = nationIds(x()).find(n => !now.includes(n)); assert.ok(other, 'the demo has a Nation that is not titular in vantiria')
  assert.equal(ok({ nations: [...now, other] }), true)
  await c.submit({ actor: V, type: 'setTitularNations', params: { nations: [...now, other] } }); await c.endTurn()
  assert.deepEqual(c.state.countries.vantiria.titularNations, [...now, other])
  const cells = Object.values(c.state.polity.cells).filter(k => k.nation === other && c.ctx().derive.worldmap.regionOwner(k.region) === 'vantiria')
  assert.ok(cells.length > 0 && cells.every(k => k.prestigeMods.some(m => m.id.startsWith('titular.') && m.value > 0)), 'every cell of the Nation in vantiria got a Prestige modifier')
  const key = cells[0].key, mod = () => c.state.polity.cells[key].prestigeMods.find(m => m.id.startsWith('titular.')).value, m0 = mod(); await c.endTurn(); assert.ok(mod() < m0, 'it decays')
})

test('the Identity/Autonomy grievance of a non-titular Nation\'s cell rises with titular.cost; with the key at 0 nothing changes', async () => {
  const run = async cost => { const c = await boot(); c.ruleset.tuning['titular.cost'] = { value: cost, status: 'placeholder' }
    const country = 'vantiria', set = c.state.countries[country].titularNations, cell = Object.values(c.state.polity.cells).find(k => c.ctx().derive.worldmap.regionOwner(k.region) === country && !set.includes(k.nation))
    if (!cell) return null; for (let i = 0; i < 3; i++) await c.endTurn(); return { key: cell.key, g: c.state.polity.cells[cell.key].grievance.identity_autonomy ?? 0 } }
  const a = await run(0), b = await run(5)
  assert.notEqual(a, null, 'the demo has a cell of a non-titular Nation in vantiria')
  assert.ok(b.g > a.g, `with the cost on the grievance is higher (${b.g} vs ${a.g})`)
})
