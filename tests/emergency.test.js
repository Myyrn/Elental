// Emergency Powers (kb administration__kb.md, Emergency Powers, settled 2026-11-02; src/modules/administration/emergency.js). WRITTEN, NOT YET RUN.
import test from 'node:test'
import assert from 'node:assert/strict'
import { makeCtx } from '../src/engine/engine.js'
import { registerAdministrationActions } from '../src/modules/administration/actions.js'
import { administrationModule } from '../src/modules/administration/module.js'
import { EMERGENCY, EMERGENCY_DEFAULTS, emergencies, emergencyFactors, emergencyAct, applyEmergencyCosts } from '../src/modules/administration/emergency.js'
import { ruleset, modules, registry, makeState } from './fixtures.js'
registerAdministrationActions(registry)
const mkCtx = s => makeCtx(s, ruleset, { modules, registry, start: s }), gov = { kind: 'government', country: 'A' }, order = (id, type, params, actor = gov) => ({ id, type, actor, params })
const cell = (s, n) => s.polity.cells[`${n}|peasants|r1`], close = (a, b, m = '') => assert.ok(Math.abs(a - b) < 1e-9, `${m} ${a} vs ${b}`), later = (s, ctx, n = 1) => { s.meta.turn += n; ctx.bump() }
const ZERO = { subsistence: 0, comfort: 0, luxury: 0 }
const world = ({ crisis = false } = {}) => { const s = makeState(); for (const n of ['v', 'k']) { const c = cell(s, n); c.grievance = crisis ? { subsistence: 0.9 } : {}; c.satisfaction = { ...ZERO } } return s }
const declare = (ctx, m, id = 'e1', params = {}) => { registry.get(EMERGENCY).apply(ctx, order(id, EMERGENCY, { magnitude: m, ...params })); ctx.bump() }
const modOf = (s, n, source) => (cell(s, n).fairnessMods ?? []).find(x => x.source === source)

test('declare: a Government order, magnitude in (0, max], known needs; declaring again replaces; lifting removes', () => {
  const s = world(), ctx = mkCtx(s), t = registry.get(EMERGENCY), lift = registry.get('liftEmergencyPowers'), bad = (a, re) => assert.match(t.validate(ctx, a).reasons[0], re)
  bad(order('a', EMERGENCY, { magnitude: 0 }), /above 0/); bad(order('b', EMERGENCY, { magnitude: EMERGENCY_DEFAULTS['emergency.maxMagnitude'] + 1 }), /maximum/)
  bad(order('c', EMERGENCY, { magnitude: 0.5 }, { kind: 'cell', key: 'v|peasants|r1' }), /Government order/); bad(order('d', EMERGENCY, { magnitude: 0.5, addresses: ['nope'] }), /known needs/)
  assert.deepEqual(t.validate(ctx, order('e', EMERGENCY, { magnitude: 0.5, addresses: ['subsistence'] })), { ok: true })
  assert.match(lift.validate(ctx, order('l', 'liftEmergencyPowers', {})).reasons[0], /no Emergency Powers/)
  declare(ctx, 0.3); assert.equal(emergencies(ctx, 'A').length, 1); close(emergencyFactors(ctx, 'A').magnitude, 0.3)
  declare(ctx, 0.6, 'e2'); assert.equal(emergencies(ctx, 'A').length, 1, 'replaced'); close(emergencyFactors(ctx, 'A').magnitude, 0.6)
  assert.deepEqual(lift.validate(ctx, order('l2', 'liftEmergencyPowers', {})), { ok: true }); lift.apply(ctx, order('l2', 'liftEmergencyPowers', {})); ctx.bump()
  assert.equal(emergencies(ctx, 'A').length, 0); assert.deepEqual(emergencyFactors(ctx, 'A'), { magnitude: 0, control: 1, coordination: 1, observation: 1 })
})

test('Control up, Coordination and Observation down: the supplies are multiplied by (1 + m), (1 - m coordK) and (1 - m obsK)', () => {
  const s = world(), ctx = mkCtx(s), g = s.admin.governments.A; g.controlSupply = 100; g.coordinationSupply = 10; g.observationSupply = 10
  const D = () => ctx.derive.administration; close(D().controlSupply('A'), 100); close(D().coordinationSupply('A'), 10); close(D().observationSupply('A'), 10)
  declare(ctx, 0.4); close(D().controlSupply('A'), 100 * 1.4); close(D().coordinationSupply('A'), 10 * (1 - 0.4 * EMERGENCY_DEFAULTS['emergency.coordK'])); close(D().observationSupply('A'), 10 * (1 - 0.4 * EMERGENCY_DEFAULTS['emergency.obsK']))
  const other = s.admin.governments.B; if (other) { other.controlSupply = 100; close(D().controlSupply('B'), 100, 'another Country is untouched') }
})

test('the cost of a turn is magnitude x (1 - acceptance) as a Fairness modifier on every cell; in a live crisis the same powers cost less than in calm', () => {
  const run = crisis => { const s = world({ crisis }), ctx = mkCtx(s); declare(ctx, 0.5)
    const c = emergencies(ctx, 'A')[0], key = 'v|peasants|r1', acc = ctx.derive.polity.acceptance(key, emergencyAct(ctx, c, 'x'), 0.5), src = `emergency.${s.meta.turn}.e1`
    applyEmergencyCosts(ctx); const m = modOf(s, 'v', src); assert.ok(m, 'the modifier exists'); close(m.value, 0.5 * (1 - acc) + ctx.T('eps.modifier'), 'value'); assert.ok(modOf(s, 'k', src), 'every cell of the Country pays')
    return { acc, value: m.value, addresses: emergencyAct(ctx, c, 'x').params.addresses } }
  const calm = run(false), spike = run(true)
  assert.ok(spike.addresses.includes('subsistence'), 'default addresses = the needs with a live Question'); assert.ok(spike.acc > calm.acc); assert.ok(spike.value < calm.value, `crisis ${spike.value} vs calm ${calm.value}`)
})

test('no duration term: the same circumstances cost the same on turn 0 and on turn 5 (the only time dependence is the decay of modifiers already applied)', () => {
  const s = world({ crisis: true }), ctx = mkCtx(s); declare(ctx, 0.5); applyEmergencyCosts(ctx)
  later(s, ctx, 5); applyEmergencyCosts(ctx)
  const a = modOf(s, 'v', 'emergency.0.e1'), b = modOf(s, 'v', 'emergency.5.e1'); assert.ok(a && b); close(a.value, b.value, 'same state, same cost')
})

test('step 6 charges the Country\'s cells before the slate; the readout shows the multipliers, the mean acceptance and the cost per turn; a Country without the powers pays nothing', () => {
  const s = world({ crisis: true }), ctx = mkCtx(s), g = s.admin.governments.A; g.coordinationSupply = 20; g.controlSupply = 50; declare(ctx, 0.5)
  administrationModule.steps[6](ctx)
  const own = Object.keys(s.polity.cells).filter(k => ctx.derive.worldmap.regionOwner(k.split('|')[2]) === 'A'), foreign = Object.keys(s.polity.cells).filter(k => ctx.derive.worldmap.regionOwner(k.split('|')[2]) !== 'A')
  assert.ok(own.length >= 2); for (const k of own) assert.ok((s.polity.cells[k].fairnessMods ?? []).some(x => x.source.startsWith('emergency.')), k)
  for (const k of foreign) assert.ok(!(s.polity.cells[k].fairnessMods ?? []).some(x => x.source.startsWith('emergency.')), `${k} is another Country's`)
  const r = ctx.derive.administration.emergency('A'); assert.equal(r.active, true); close(r.control, 1.5); close(r.costPerTurn, 0.5 * (1 - r.acceptance)); assert.ok(r.severity > 0)
  assert.deepEqual(ctx.derive.administration.emergency('B'), { active: false, magnitude: 0, control: 1, coordination: 1, observation: 1 })
})
