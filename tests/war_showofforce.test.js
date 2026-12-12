// Show of Force (war/showOfForce.js; kb war__kb.md, spec war__spec.md). WRITTEN 2026-12-12. Fake ctx: a row of provinces p:0..p:3, Region R owns p0,p1 (owner X), Y owns p2,p3.
import test from 'node:test'
import assert from 'node:assert/strict'
import { efficiency, stationed, inBorderRegionAdjacent, stepShowOfForce, showOfForce } from '../src/modules/war/showOfForce.js'
import { leverage } from '../src/modules/diplomacy/readouts.js'

const close = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-9, `${m ?? ''} ${a} vs ${b}`)
const mk = (T = {}, armies = null, atWar = () => false) => {
  const TUNE = { 'war.show.k': 0.01, 'war.show.decay': 0.5, 'eps.modifier': 1e-6, ...T }
  const ctx = { T: k => TUNE[k] ?? 0, ruleset: { tuning: Object.fromEntries(Object.entries(TUNE).map(([k, v]) => [k, { value: v }])) },
    state: { meta: { turn: 5 }, countries: { X: {}, Y: {}, Z: {} },
      world: { regionSnapshot: { assignment: { 'p:0,0': 'R', 'p:1,0': 'R', 'p:2,0': 'S', 'p:3,0': 'S' } },
        provinces: { 'p:0,0': { owner: 'X' }, 'p:1,0': { owner: 'X' }, 'p:2,0': { owner: 'Y' }, 'p:3,0': { owner: 'Y' } } },
      war: { units: { u1: { n: 200, supply: 1 }, u2: { n: 100, supply: 0.4 } }, armies: armies ?? { a1: { id: 'a1', owner: 'X', position: 'p:1,0', units: ['u1'], path: [] } }, wars: [], occupations: {}, showOfForce: undefined } } }
  const line = { 'p:0,0': ['p:1,0'], 'p:1,0': ['p:0,0', 'p:2,0'], 'p:2,0': ['p:1,0', 'p:3,0'], 'p:3,0': ['p:2,0'] }
  ctx.derive = { worldmap: { regionOwner: r => (r === 'R' ? 'X' : 'Y'), regionProvinces: r => Object.entries(ctx.state.world.regionSnapshot.assignment).filter(([, x]) => x === r).map(([p]) => p).sort(), neighbors: p => line[p] }, war: { atWar } }
  return ctx }

test('efficiency is the troop-weighted mean supply; stationed means no path left', () => {
  const c = mk(); close(efficiency(c, { units: ['u1', 'u2'] }), (200 * 1 + 100 * 0.4) / 300); assert.equal(efficiency(c, { units: [] }), 0)
  assert.equal(stationed({ path: [] }), true); assert.equal(stationed({}), true); assert.equal(stationed({ path: ['p:2,0'] }), false)
})

test('inBorderRegionAdjacent: only in a Region of the army\'s own Country that touches the target; not in the interior, not in the target\'s land', () => {
  const c = mk(); assert.equal(inBorderRegionAdjacent(c, { owner: 'X', position: 'p:1,0' }, 'Y'), true)
  assert.equal(inBorderRegionAdjacent(c, { owner: 'X', position: 'p:0,0' }, 'Y'), true, 'any province of the border Region counts')
  assert.equal(inBorderRegionAdjacent(c, { owner: 'X', position: 'p:1,0' }, 'Z'), false, 'Z does not border')
  assert.equal(inBorderRegionAdjacent(c, { owner: 'X', position: 'p:2,0' }, 'Y'), false, 'an army standing in the target\'s own Region is not a show')
})

test('stepShowOfForce: off at war.show.k 0; on, a stationed army feeds k x men x efficiency against each bordering Country not at war', () => {
  const off = mk({ 'war.show.k': 0 }); stepShowOfForce(off); assert.deepEqual(off.state.war.showOfForce, {})
  const c = mk(); stepShowOfForce(c); close(showOfForce(c, 'X', 'Y'), 0.01 * 200 * 1); assert.equal(showOfForce(c, 'X', 'Z'), 0); assert.equal(showOfForce(c, 'Y', 'X'), 0, 'directional')
  const weak = mk({}, { a1: { id: 'a1', owner: 'X', position: 'p:1,0', units: ['u2'], path: [] } }); stepShowOfForce(weak); close(showOfForce(weak, 'X', 'Y'), 0.01 * 100 * 0.4, 'a poorly fed army shows less')
})

test('stepShowOfForce: no feed for a marching army, an army of the target, or while at war; the stored modifier then decays and is dropped', () => {
  const march = mk({}, { a1: { id: 'a1', owner: 'X', position: 'p:1,0', units: ['u1'], path: ['p:0,0'] } }); stepShowOfForce(march); assert.equal(showOfForce(march, 'X', 'Y'), 0)
  const war = mk({}, null, () => true); stepShowOfForce(war); assert.equal(showOfForce(war, 'X', 'Y'), 0, 'at war: positioning is no longer a show')
  const c = mk(); stepShowOfForce(c); const v0 = showOfForce(c, 'X', 'Y')
  c.state.war.armies = {}; stepShowOfForce(c); close(showOfForce(c, 'X', 'Y'), v0 * 0.5, 'after withdrawal it decays by war.show.decay')
  for (let i = 0; i < 30; i++) stepShowOfForce(c); assert.deepEqual(c.state.war.showOfForce, {}, 'faded stacks are dropped')
})

test('stepShowOfForce: a standing army keeps feeding, so the modifier settles near value / decay; an array target sums the bloc', () => {
  const c = mk(); for (let i = 0; i < 40; i++) stepShowOfForce(c); assert.ok(Math.abs(showOfForce(c, 'X', 'Y') - 2 * 2) < 0.01, `${showOfForce(c, 'X', 'Y')} ~ 2/0.5 x ... `)
  c.state.war.showOfForce['X|Z'] = { baseline: 0, mods: [{ id: 'm', value: 1, decay: { kind: 'none' }, turn: 1 }] }; close(showOfForce(c, 'X', ['Y', 'Z']), showOfForce(c, 'X', 'Y') + 1)
})

// ---- on the demo package: Diplomacy's Military Leverage reads it (the keys are added in memory, so the test does not depend on a rebuilt data/ruleset.json)
import { readFileSync } from 'node:fs'
import { readPackage } from '../src/data/loaders/readPackage.js'
import { EngineClient } from '../src/client/engineClient.js'
const readJson = async path => JSON.parse(readFileSync(new URL('../' + path, import.meta.url)))
test('Military Leverage adds the Show of Force on top of the men count and exhaustion (never replaces them); a bloc sums', async () => {
  const rs = await readJson('data/ruleset.json'); rs.tuning['war.show.k'] ??= { value: 0.01 }; rs.tuning['war.show.decay'] ??= { value: 0.2 }
  const c = new EngineClient(); await c.init(await readPackage(readJson, 'scenarios/demo'), rs)
  const ids = Object.keys(c.state.countries), [a, b, z] = ids, d = () => c.ctx().derive
  const before = d().diplomacy.leverage(a, b).military
  c.state.war.showOfForce = { [`${a}|${b}`]: { baseline: 0, mods: [{ id: 'm', value: 7, decay: { kind: 'none' }, turn: 0 }] } }
  close(d().diplomacy.leverage(a, b).military - before, 7); close(d().war.showOfForce(a, b), 7); assert.equal(d().war.showOfForce(b, a), 0)
  if (z) close(d().war.showOfForce(a, [b, z]), 7, 'a bloc sums the stacks of its members')
})
