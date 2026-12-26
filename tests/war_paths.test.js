import { test } from 'node:test'
import assert from 'node:assert/strict'
import { findPath, pathLengths } from '../src/modules/war/graph.js'
import { lanesFrom, laneIndex } from '../src/modules/war/naval.js'
import { neighborIds } from '../src/modules/worldmap/hex.js'

const ids = []; for (let x = 0; x < 6; x++) for (let y = 0; y < 3; y++) ids.push(`p:${x},${y}`)
const sea = p => p.startsWith('p:2,') || p.startsWith('p:3,')                  // a strait no army walks over
const ctx = {
  state: { world: { provinces: Object.fromEntries(ids.map(p => [p, { terrain: sea(p) ? 'Sea' : 'Plains', forestation: 0 }])),
    edges: { lane: { type: 'sea_lane', a: 'p:1,1', b: 'p:4,1' } } } },
  ruleset: { traversal: { Sea: { land: false } }, tuning: { 'war.sea.needShips': { value: 0 } } },
  T: () => 100, derive: { worldmap: { neighbors: p => neighborIds(p, 6, 3).filter(q => ids.includes(q)) } } }

test('one search for many destinations agrees with findPath, sea lanes included', () => {
  const army = { traits: [], units: [] }, len = pathLengths(ctx, 'p:0,0', army)
  for (const to of ids) assert.equal(len(to), findPath(ctx, 'p:0,0', to, army)?.length ?? null, to)
  assert.ok(findPath(ctx, 'p:0,0', 'p:5,0', army).includes('p:4,1'), 'crosses by the lane')
  assert.deepEqual(lanesFrom(ctx, 'p:4,1', laneIndex(ctx)), ['p:1,1']) })
