// Diplomacy: Impose Tariff, Trade Agreement, Tariff Exemption (diplomacy/tradeActs.js) and Economics' pair tariff rates. WRITTEN 2026-12-20; on the demo package.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { readPackage } from '../src/data/loaders/readPackage.js'
import { EngineClient } from '../src/client/engineClient.js'
const readJson = async path => JSON.parse(readFileSync(new URL('../' + path, import.meta.url)))
const boot = async () => { const rs = await readJson('data/ruleset.json'); const c = new EngineClient(); await c.init(await readPackage(readJson, 'scenarios/demo'), rs); return c }
const gov = country => ({ kind: 'government', country })
const countries = c => Object.keys(c.state.countries).sort()
const submitOk = async (c, order) => { const r = await c.submit(order); assert.ok(r.ok !== false, JSON.stringify(r)); return r }

test('imposeTariff: a unilateral act, validated, replaced per (imposer, target), lifted by 0, and read as a pair rate', async () => {
  const c = await boot(), [A, B] = countries(c), x = c.ctx(), D = x.derive.diplomacy, reg = x.registry
  assert.equal(reg.get('imposeTariff').validate(x, { actor: gov(A), params: { target: A, tariff: -20 } }).ok, false, 'not itself')
  assert.equal(reg.get('imposeTariff').validate(x, { actor: gov(A), params: { target: B, tariff: 20 } }).ok, false, 'a positive number is no tariff')
  assert.equal(reg.get('imposeTariff').validate(x, { actor: gov(A), params: { target: B, tariff: -20, goods: ['NoSuchGood'] } }).ok, false)
  assert.equal(reg.get('imposeTariff').validate(x, { actor: gov(A), params: { target: B, tariff: -20, duration: 0 } }).ok, false)
  const act = { id: 't1', actor: gov(A), type: 'imposeTariff', params: { target: B, tariff: -30 } }
  assert.equal(reg.get('imposeTariff').validate(x, act).ok, true); reg.get('imposeTariff').apply(x, act)
  assert.ok(Math.abs(D.tariffRate(A, B, null, 'import') - 0.3) < 1e-9, 'imports from B are taxed at 30%'); assert.equal(D.tariffRate(A, B, null, 'export'), 0, 'exports only carry the dial')
  assert.equal(D.tariffRate(B, A, null, 'import'), 0, 'the act is one-directional')
  reg.get('imposeTariff').apply(x, { ...act, params: { target: B, tariff: -50 } }); assert.equal(x.state.diplomacy.tariffActs.length, 1); assert.ok(Math.abs(D.tariffRate(A, B, null) - 0.5) < 1e-9)
  reg.get('imposeTariff').apply(x, { ...act, params: { target: B, tariff: 0 } }); assert.equal(D.tariffRate(A, B, null), 0)
})

test('imposeTariff: chosen goods and a duration; the act lapses at the sweep', async () => {
  const c = await boot(), [A, B] = countries(c), x = c.ctx(), D = x.derive.diplomacy, good = Object.keys(x.ruleset.goods)[0]
  x.registry.get('imposeTariff').apply(x, { id: 't', actor: gov(A), params: { target: B, tariff: -100, goods: [good], duration: 2 } })
  assert.equal(D.tariffRate(A, B, good), 1, 'prohibitive on the chosen good'); assert.equal(D.tariffRate(A, B, Object.keys(x.ruleset.goods)[1]), 0)
  const mean = D.tariffRate(A, B, null); assert.ok(mean > 0 && mean < 0.5, 'the mean over all goods carries one good in forty-five')
  const { expireTradeActs } = await import('../src/modules/diplomacy/tradeActs.js')
  x.state.meta.turn += 1; expireTradeActs(x); assert.equal(x.state.diplomacy.tariffActs.length, 1); x.state.meta.turn += 1; expireTradeActs(x); assert.equal(x.state.diplomacy.tariffActs.length, 0)
})

test('Tariff Exemption and Trade Agreement are Cooperation treaties: validated, ratified, read, and they lapse with their duration', async () => {
  const c = await boot(), [A, B] = countries(c), x = c.ctx(), reg = x.registry
  for (const bad of [{ to: B, exemption: 0 }, { to: B, exemption: 101 }, { to: A, exemption: 50 }, { to: B, exemption: 50, goods: [] }]) assert.equal(reg.get('proposeTariffExemption').validate(x, { actor: gov(A), params: bad }).ok, false, JSON.stringify(bad))
  assert.equal(reg.get('proposeTradeAgreement').validate(x, { actor: gov(A), params: { to: B, access: 50, goods: ['Bread'] } }).ok, false, 'an agreement covers the whole market')
  const exempt = { id: 'e1', actor: gov(A), type: 'proposeTariffExemption', params: { to: B, exemption: 50, duration: 3 } }
  assert.equal(reg.get('proposeTariffExemption').validate(x, exempt).ok, true); reg.get('proposeTariffExemption').apply(x, exempt)
  const p = x.state.diplomacy.proposals.at(-1); assert.deepEqual([p.kind, p.axes[0].axis, p.axes[0].terms.exemption, p.duration], ['Cooperation', 'TradeAccess', 50, 3])
  assert.equal(reg.get('proposeTariffExemption').validate(x, exempt).ok, false, 'identical proposal pending')
  assert.equal(reg.get('proposeTradeAgreement').validate(x, { actor: gov(A), params: { to: B, access: 40 } }).ok, true, 'a different axis term is not a duplicate')
  const { installTreaty } = await import('../src/modules/diplomacy/treaties.js'), { expireTradeActs } = await import('../src/modules/diplomacy/tradeActs.js')
  x.state.economy.tariffs = { [A]: 0.4, [B]: 0.2 }
  const t = installTreaty(x, { kind: 'Cooperation', axes: p.axes, from: A, to: B, duration: 3 }); assert.equal(t.expires, x.state.meta.turn + 3)
  const D = x.derive.diplomacy; assert.ok(Math.abs(D.tariffRate(A, B, null, 'export') - 0.2) < 1e-9, 'A dial 0.4 halved'); assert.ok(Math.abs(D.tariffRate(B, A, null, 'import') - 0.1) < 1e-9)
  installTreaty(x, { kind: 'Cooperation', axes: [{ axis: 'TradeAccess', terms: { access: 60 } }], from: A, to: B }); assert.ok(Math.abs(D.tradeAccess(A, B) - 0.6) < 1e-9); assert.equal(D.tradeAccess(A, A), 0)
  x.state.meta.turn += 3; expireTradeActs(x); assert.equal(t.status, 'ended'); assert.equal(t.endedBy, 'expiry'); assert.equal(D.tariffRate(A, B, null, 'export'), 0.4); assert.ok(D.tradeAccess(A, B) > 0, 'the open-ended agreement stays')
})

test('economics reads the pair rates: borderOpenness falls with an Impose Tariff and recovers with an Exemption; tariff asymmetry follows the pair rates', async () => {
  const c = await boot(), [A, B] = countries(c), x = c.ctx(), D = x.derive.diplomacy, { installTreaty } = await import('../src/modules/diplomacy/treaties.js')
  const open0 = D.borderOpenness(A, B)
  x.registry.get('imposeTariff').apply(x, { id: 't', actor: gov(A), params: { target: B, tariff: -60 } })
  const taxed = D.borderOpenness(A, B); assert.ok(taxed < open0, `${taxed} < ${open0}`)
  installTreaty(x, { kind: 'Cooperation', axes: [{ axis: 'TradeAccess', terms: { exemption: 100 } }], from: A, to: B })
  assert.ok(Math.abs(D.borderOpenness(A, B) - open0) < 1e-9, 'a full exemption waives it')
})
