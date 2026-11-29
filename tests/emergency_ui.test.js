// Emergency Powers: the UI side (forms, the slate query's `emergency` field) — administration/emergency.js, ui/forms.js, client/readoutsAdmin.js. WRITTEN, NOT YET RUN.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { readPackage } from '../src/data/loaders/readPackage.js'
import { EngineClient } from '../src/client/engineClient.js'
import { FORMS, buildOrder, defaults, formsIn } from '../src/ui/forms.js'
const readJson = async path => JSON.parse(readFileSync(new URL('../' + path, import.meta.url)))
const boot = async () => { const c = new EngineClient(); await c.init(await readPackage(readJson, 'scenarios/demo'), await readJson('data/ruleset.json')); return c }
const V = { kind: 'government', country: 'vantiria' }, o = { me: 'vantiria' }

test('forms: declareEmergencyPowers builds {magnitude, addresses?}, refuses a magnitude of 0; liftEmergencyPowers has no parameters; both sit in Apparatus', () => {
  assert.ok(FORMS.declareEmergencyPowers && FORMS.liftEmergencyPowers)
  assert.deepEqual(buildOrder('declareEmergencyPowers', { magnitude: '0.4', addresses: ' subsistence , comfort ' }, o).order.params, { magnitude: 0.4, addresses: ['subsistence', 'comfort'] })
  assert.deepEqual(buildOrder('declareEmergencyPowers', { magnitude: 0.4, addresses: '' }, o).order.params, { magnitude: 0.4 }, 'a blank list leaves `addresses` out (default: every need with a live Question)')
  assert.match(buildOrder('declareEmergencyPowers', { magnitude: 0, addresses: '' }, o).error, /above 0/)
  const r = buildOrder('liftEmergencyPowers', defaults('liftEmergencyPowers', o), o); assert.deepEqual(r.order.params, {}); assert.equal(r.order.actor.country, 'vantiria')
  const ids = formsIn('Apparatus').map(f => f.id); assert.ok(ids.includes('declareEmergencyPowers') && ids.includes('liftEmergencyPowers'))
  assert.ok(buildOrder('declareEmergencyPowers', defaults('declareEmergencyPowers', o), o).order, 'constructible from its own defaults')
})

test('the slate query carries the Emergency Powers readout: inactive, then active after a declaration, then inactive after the lift; plain JSON, State untouched by the query', async () => {
  const c = await boot(), q = () => c.query('slate', { country: 'vantiria' })
  let s = await q(); assert.equal(s.emergency.active, false); assert.equal(s.emergency.control, 1)
  const reg = c.registry; assert.ok(reg.types.has('declareEmergencyPowers') && reg.types.has('liftEmergencyPowers'))
  await c.submit({ actor: V, type: 'declareEmergencyPowers', params: { magnitude: 0.4 } }); await c.endTurn()
  const before = JSON.stringify(c.state); s = await q()
  assert.equal(s.emergency.active, true); assert.ok(Math.abs(s.emergency.magnitude - 0.4) < 1e-9); assert.ok(Math.abs(s.emergency.control - 1.4) < 1e-9); assert.ok(s.emergency.coordination < 1)
  assert.deepEqual(JSON.parse(JSON.stringify(s)), s, 'plain JSON'); assert.equal(JSON.stringify(c.state), before, 'the query changed nothing')
  await c.submit({ actor: V, type: 'liftEmergencyPowers', params: {} }); await c.endTurn()
  s = await q(); assert.equal(s.emergency.active, false)
})
