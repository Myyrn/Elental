// The player's Country is gone: a notice, then switch or observe, never a hard game over (countries__kb: Country Lifecycle rev 8, designer 2026-12-19). Written, not run.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { readPackage } from '../src/data/loaders/readPackage.js'
import { EngineClient } from '../src/client/engineClient.js'
const readJson = async path => JSON.parse(readFileSync(new URL('../' + path, import.meta.url)))
const boot = async () => { const c = new EngineClient(); await c.init(await readPackage(readJson, 'scenarios/demo'), await readJson('data/ruleset.json')); return c }
const lose = c => { for (const p of Object.values(c.state.world.provinces)) if (p.owner === 'vantiria') p.owner = 'kerinia' }

test('while the player holds land the status is playing and no notice exists', async () => {
  const c = await boot(); const s = await c.query('playerStatus')
  assert.equal(s.status, 'playing'); assert.equal(s.player, 'vantiria'); assert.equal(s.notice, null); assert.deepEqual(s.options, [])
})
test('a dissolved player Country posts one gameOver notice with both ways on; the game goes on', async () => {
  const c = await boot(); lose(c); await c.endTurn(); await c.endTurn()
  const s = await c.query('playerStatus'); assert.equal(s.status, 'lost'); assert.equal(s.notice.kind, 'gameOver'); assert.equal(s.notice.cause, 'dissolved'); assert.deepEqual(s.notice.options, ['switch', 'observe'])
  assert.equal(c.state.notices.filter(n => n.kind === 'gameOver').length, 1); assert.ok(s.options.some(o => o.id === 'kerinia')); assert.ok(!s.options.some(o => o.id === 'vantiria'))
})
test('switching: a living Country becomes the player (its AI stops, the old flag clears); a dissolved one is refused', async () => {
  const c = await boot(); lose(c); await c.endTurn()
  assert.equal((await c.switchPlayer('vantiria')).ok, false)
  assert.equal((await c.switchPlayer('kerinia')).ok, true)
  assert.equal(c.state.player, 'kerinia'); assert.equal(c.state.countries.kerinia.isPlayer, true); assert.equal((await c.query('playerStatus')).status, 'playing')
  await c.endTurn()
})
test('observing: no player, no Country flagged as the player, the turn still resolves', async () => {
  const c = await boot(); lose(c); await c.endTurn(); await c.observe()
  const s = await c.query('playerStatus'); assert.equal(s.status, 'observer'); assert.equal(s.player, null)
  assert.ok(Object.values(c.state.countries).every(k => !k.isPlayer)); await c.endTurn()
})
