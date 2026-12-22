// tests/kb_audit.test.js — behaviour fixed in the compare-against-kb review (2026-12-21).
import test from 'node:test'
import assert from 'node:assert/strict'
import { liberates, occupiedShare } from '../src/modules/war/module.js'
import { martialShare } from '../src/modules/diplomacy/covert.js'
import { ownIdeal } from '../src/modules/polity/propaganda.js'
import { createRegistry } from '../src/modules/index.js'
import { gateHolders } from '../src/modules/polity/behaviour.js'
import { right, councilDomains } from '../src/modules/polity/derive.js'
import { EngineClient } from '../src/client/engineClient.js'

const world = () => {
  const sym = { 'v>A': 0.1, 'v>B': 1.2, 'k>A': 1, 'k>B': 0 }
  const state = { world: { provinces: { p1: { owner: 'A' }, p2: { owner: 'A' } } }, war: { occupations: { p1: { occupier: 'B' } }, sieges: {} }, polity: { cells: {} }, countries: { A: {}, B: {}, C: {} }, diplomacy: { cbs: [], leverage: {}, treaties: [] } }
  return { state, ruleset: { tuning: {} }, derive: { countries: { sympathy: (n, c) => sym[`${n}>${c}`] ?? 0 }, worldmap: { regionProvinces: () => ['p1', 'p2'], presence: () => 1, neighbors: () => [] } } }
}

test('occupation: a Nation that favours the occupier takes no Occupation grievance', () => {
  const ctx = world()
  assert.equal(liberates(ctx, 'v', 'p1', 'B'), true); assert.equal(liberates(ctx, 'k', 'p1', 'B'), false)
  assert.equal(occupiedShare(ctx, 'v|peas|r'), 0); assert.equal(occupiedShare(ctx, 'k|peas|r'), 0.5)
})

test('occupation: martial law covers the occupied share of a Region (Espionage threshold)', () => {
  assert.equal(martialShare(world(), 'r'), 0.5)
})

test('propaganda: a cell pushes its own preference, a Government its public record', () => {
  const ctx = { state: { polity: { cells: { c: { pref: { x: 0.6 } } } } }, derive: { polity: { actionRecord: () => ({ y: 1 }) } } }
  assert.deepEqual(ownIdeal(ctx, { kind: 'cell', key: 'c' }), { x: 0.6 })
  assert.deepEqual(ownIdeal(ctx, { kind: 'government', country: 'A' }), { y: 0.5 })
})

test('annexation: the occupied province changes owner, the victim gets a Sovereignty CB, third Countries mark the annexer', () => {
  const ctx = world(); ctx.ruleset.tuning = {}; let n = 0
  Object.assign(ctx, { T: k => ({ 'overreach.tradeNorm': 1 })[k] ?? 0.1, nextId: p => p + ++n })
  ctx.state.meta = { turn: 1 }; ctx.state.economy = {}; ctx.state.nations = {}
  ctx.derive.diplomacy = {}
  const t = createRegistry().get('annexProvince'), a = { actor: { kind: 'government', country: 'B' }, params: { province: 'p1' } }
  assert.equal(t.validate(ctx, a).ok, true)
  assert.equal(t.validate(ctx, { ...a, params: { province: 'p2' } }).ok, false)
  t.apply(ctx, a)
  assert.equal(ctx.state.world.provinces.p1.owner, 'B'); assert.equal(ctx.state.war.occupations.p1, undefined)
  assert.deepEqual(ctx.state.diplomacy.cbs.map(c => [c.holder, c.target, c.tier]), [['A', 'B', 'Sovereignty']])
  assert.equal(Object.values(ctx.state.diplomacy.leverage).length, 1)      // only C marks it
})

test('a submitted order carries no visibility of its own: the action type default applies', () => {
  const o = EngineClient.prototype.orderFrom.call({ state: { meta: { turn: 0 } }, seq: 0 }, { type: 'propaganda' })
  assert.equal(o.visibility, undefined)
})

test('a Council seat blocks only the domains its law names', () => {
  const law = { rights: { Council: [{ scope: { kind: 'estate', estate: 'nobles' }, value: true, domains: ['war'], declaredTurn: 0 }] }, duties: {} }
  const ctx = { state: { polity: { cells: { 'v|nobles|r': {}, 'v|peas|r': {} }, law: { A: law } } }, ruleset: { rights: {} }, derive: { worldmap: { regionOwner: () => 'A' } } }
  ctx.derive.polity = { right: (k, id) => right(ctx, k, id), councilDomains: k => councilDomains(ctx, k) }
  assert.deepEqual(gateHolders(ctx, { country: 'A' }, 'war'), ['v|nobles|r'])
  assert.deepEqual(gateHolders(ctx, { country: 'A' }, 'taxLaw'), [])
  delete law.rights.Council[0].domains
  assert.deepEqual(gateHolders(ctx, { country: 'A' }, 'war'), [])
})
