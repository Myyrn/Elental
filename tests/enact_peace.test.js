// enactPeace (war/module.js): the shared tail of a ratified peace, with the cession re-check (war__kb Peace Conference rev 4, PROPOSED 2026-12-04). WRITTEN, NOT YET RUN.
// Fake ctx: only what `enactPeace` reads — provinces, occupations, the turn, and a spy for the treaty service.
import test from 'node:test'
import assert from 'node:assert/strict'
import { enactPeace } from '../src/modules/war/module.js'

const mk = () => { const installed = [], ctx = { installed, state: { meta: { turn: 7 }, world: { provinces: { p1: { owner: 'B' }, p2: { owner: 'C' }, p3: { owner: 'B' } } },
  war: { occupations: { p1: { occupier: 'A' }, p3: { occupier: 'B' }, p9: { occupier: 'Z' } } } }, services: { diplomacy: { installTreaty: t => installed.push(t) } } }; return ctx }
const war = () => ({ id: 'w1', a: 'A', b: 'B', active: true })

test('a cession whose province still belongs to the ceding side is carried out; the war ends and the Occupation of both sides is removed', () => {
  const ctx = mk(), w = war(), r = enactPeace(ctx, w, { cede: [{ province: 'p1', from: 'B', to: 'A' }], treaties: [{ kind: 'Cooperation' }] })
  assert.deepEqual(r, { struck: [] }); assert.equal(ctx.state.world.provinces.p1.owner, 'A'); assert.deepEqual(ctx.installed, [{ kind: 'Cooperation' }])
  assert.deepEqual([w.active, w.ended], [false, 7]); assert.deepEqual(Object.keys(ctx.state.war.occupations), ['p9'], 'the occupations of A and B are gone, a third party\'s stays')
})

test('a cession whose province no longer belongs to the ceding side is struck and reported; the others still go through and the war still ends', () => {
  const ctx = mk(), w = war(), r = enactPeace(ctx, w, { cede: [{ province: 'p2', from: 'B', to: 'A' }, { province: 'p3', from: 'B', to: 'A' }, { province: 'pX', from: 'B', to: 'A' }] })
  assert.deepEqual(r, { struck: ['p2', 'pX'] }, 'p2 belongs to C now; pX does not exist')
  assert.equal(ctx.state.world.provinces.p2.owner, 'C'); assert.equal(ctx.state.world.provinces.p3.owner, 'A'); assert.equal(w.active, false)
})

test('a cession without `from` is not checked (older callers); an empty peace changes nothing but the war', () => {
  const ctx = mk(); assert.deepEqual(enactPeace(ctx, war(), { cede: [{ province: 'p2', to: 'A' }] }), { struck: [] }); assert.equal(ctx.state.world.provinces.p2.owner, 'A')
  const e = mk(), w = war(); assert.deepEqual(enactPeace(e, w, {}), { struck: [] }); assert.deepEqual([e.state.world.provinces.p1.owner, w.active], ['B', false])
})
