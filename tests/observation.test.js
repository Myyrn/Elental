// Observation stamps on off-slate escalation, and audits (administration/observation.js).
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { readPackage } from '../src/data/loaders/readPackage.js'
import { EngineClient } from '../src/client/engineClient.js'
const readJson = async path => JSON.parse(readFileSync(new URL('../' + path, import.meta.url)))
const V = { kind: 'government', country: 'vantiria' }
const boot = async () => { const c = new EngineClient(); await c.init(await readPackage(readJson, 'scenarios/demo'), await readJson('data/ruleset.json')); return c }
const setup = async () => { const c = await boot(), cell = Object.values(c.state.polity.cells).find(x => c.ctx().derive.worldmap.regionOwner(x.region) === 'vantiria')
  c.state.admin.governments.vantiria.attention = []; c.state.admin.governments.vantiria.standing = []
  c.state.polity.rung[`${cell.key}|fairness`] = 2; c.state.polity.momentum[`${cell.key}|fairness`] = 1
  return { c, q: { cell: cell.key, need: 'fairness', key: `${cell.key}|fairness` }, region: cell.region } }
const see = (c, q, supply) => { c.state.admin.governments.vantiria.observationSupply = supply; c.ctx().bump(); return c.ctx().derive.administration.observedEscalation('vantiria', q) }

test('escalation off the slate is live, estimated, stale or unknown by the Observation on the Region', async () => {
  const { c, q, region } = await setup(), share = x => see(c, q, x)
  assert.equal(share(0).stamp, 'unknown'); assert.equal(share(0).rung, null)
  assert.equal(share(1e9).stamp, 'live'); assert.equal(share(1e9).rung, 2)
  const need = c.ctx().derive.administration.liveThreshold(region); c.ctx().bump()
  let x = need * 1000; while (share(x).stamp === 'live') x *= 0.9
  assert.equal(share(x).stamp, 'estimated'); assert.equal(share(x).momentum, null)
  c.state.admin.governments.vantiria.observationCache = { [q.key]: { turn: 0, rung: 1, momentum: 0.5 } }
  assert.deepEqual([share(0).stamp, share(0).rung], ['stale', 1])
})
test('an audit needs free Observation, spends it for the turn and shows the Region live', async () => {
  const { c, q, region } = await setup(), need = c.ctx().derive.administration.liveThreshold(region)
  const reg = c.registry.get('commissionAudit'), ask = () => reg.validate(c.ctx(), { actor: V, type: 'commissionAudit', params: { region } }).ok
  see(c, q, 0); assert.equal(ask(), false)
  see(c, q, need * 1.5); assert.equal(ask(), true)
  const x = c.ctx(); reg.apply(x, { actor: V, params: { region } })                       // ctx() is a copy of the state: apply and read on the same one
  assert.equal(reg.validate(x, { actor: V, type: 'commissionAudit', params: { region } }).ok, false); assert.ok(x.derive.administration.observationSupply('vantiria') < need)
})
