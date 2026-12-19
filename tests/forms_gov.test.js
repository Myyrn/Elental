// UI forms for the Government's market Events and the Merger kind of the treaty form (ui/forms.js). Pure builders; WRITTEN, NOT YET RUN.
import test from 'node:test'
import assert from 'node:assert/strict'
import { FORMS, buildOrder, defaults, formsIn } from '../src/ui/forms.js'

const o = { me: 'venz', scope: { kind: 'region', region: 'r1' }, goods: ['Grain', 'Refined Precious Metals'], selectedProvince: 'p:3,4', counterparts: [{ v: 'yuku', l: 'Yuku' }] }

test('governmentSell, governmentGrant, mint and borrow build the params their actions validate', () => {
  assert.deepEqual(buildOrder('governmentSell', { good: 'Grain', qty: '12', province: 'p:3,4' }, o).order, { actor: { kind: 'government', country: 'venz' }, type: 'governmentSell', params: { good: 'Grain', qty: 12, province: 'p:3,4' } })
  assert.match(buildOrder('governmentSell', { good: 'Grain', qty: 0, province: 'p:3,4' }, o).error, /above 0/); assert.match(buildOrder('governmentSell', { good: 'Grain', qty: 1, province: '' }, o).error, /province/)
  assert.deepEqual(buildOrder('governmentGrant', { good: 'Grain', qty: '5' }, o).order.params, { good: 'Grain', qty: 5, scope: o.scope }, 'the grant takes the global Scope')
  assert.match(buildOrder('governmentGrant', { good: 'Grain', qty: 5 }, { ...o, scopeError: 'pick a Region' }).error, /Region/)
  assert.deepEqual(buildOrder('mint', { metal: '4', fineness: '0.8' }, o).order.params, { metal: 4, fineness: 0.8 })
  assert.match(buildOrder('mint', { metal: 4, fineness: 1.5 }, o).error, /fineness/); assert.match(buildOrder('mint', { metal: 0, fineness: 1 }, o).error, /metal/)
  assert.deepEqual(buildOrder('borrow', { amount: '30' }, o).order.params, { amount: 30 }); assert.match(buildOrder('borrow', { amount: -1 }, o).error, /above 0/)
  for (const t of ['governmentSell', 'governmentGrant', 'mint', 'borrow']) { assert.equal(FORMS[t].group, 'Government'); const r = buildOrder(t, defaults(t, o), o); assert.ok(r.order || r.error, t) }
  assert.ok(['governmentSell', 'governmentGrant', 'mint', 'borrow'].every(t => formsIn('Government').some(f => f.id === t)))
})

test('proposeTreaty: a Merger names its senior, carries no axes and ignores picked axes', () => {
  const me = buildOrder('proposeTreaty', { to: 'yuku', kind: 'Merger', senior: 'me', axes: ['MilitaryCap'], terms: '' }, o).order.params
  assert.deepEqual(me, { to: 'yuku', kind: 'Merger', axes: [], senior: 'venz' })
  assert.equal(buildOrder('proposeTreaty', { to: 'yuku', kind: 'Merger', senior: 'them' }, o).order.params.senior, 'yuku')
  assert.equal(buildOrder('proposeTreaty', { to: 'yuku', kind: 'Alliance', tier: 'Defensive', axes: [] }, o).order.params.senior, undefined, 'other kinds carry no senior')
  assert.ok(FORMS.proposeTreaty.fields(o).find(f => f.name === 'kind').options.some(x => x.v === 'Merger'))
})

test('defaultDebt (2026-12-07): blank creditor repudiates everything, a named one narrows it; the draft is not scoped and never errors', () => {
  assert.deepEqual(buildOrder('defaultDebt', { creditor: '' }, o).order, { actor: { kind: 'government', country: 'venz' }, type: 'defaultDebt', params: {} }, 'blank = every creditor: the engine reads an absent `creditor`')
  assert.deepEqual(buildOrder('defaultDebt', { creditor: '  yuku|merchants|r7 ' }, o).order.params, { creditor: 'yuku|merchants|r7' }, 'the key is trimmed')
  assert.deepEqual(buildOrder('defaultDebt', {}, o).order.params, {}, 'a missing field is the same as blank')
  assert.ok(buildOrder('defaultDebt', { creditor: 'x' }, { ...o, scopeError: 'pick a Region' }).order, 'a scope error does not block it: the form takes no Scope')
  assert.equal(FORMS.defaultDebt.group, 'Government'); assert.ok(!FORMS.defaultDebt.scoped)
  assert.ok(formsIn('Government').some(f => f.id === 'defaultDebt'))
  assert.match(FORMS.defaultDebt.help, /Restitution/); assert.match(FORMS.defaultDebt.help, /No Veto holder can refuse/, 'the help states the consequences the designer settled (no Veto, a Restitution CB for a foreign creditor)')
  const d = defaults('defaultDebt', o); assert.deepEqual(d, { creditor: '' }); assert.ok(buildOrder('defaultDebt', d, o).order)
})

test('defaultDebt creditor select (2026-12-08): "every creditor" first, then the Government\'s creditors from draftOptions.govDebts', () => {
  const govDebts = [{ v: 'yuku|merchants|r7', l: 'yuku|merchants|r7 · owed 50 · foreign: gives its Country a Restitution CB' }, { v: 'venz|nobles|r1', l: 'venz|nobles|r1 · owed 20' }], o2 = { ...o, govDebts }
  const f = FORMS.defaultDebt.fields(o2)[0]
  assert.equal(f.type, 'select'); assert.equal(f.name, 'creditor'); assert.equal(f.default, '', 'the default is every creditor')
  assert.deepEqual(f.options.map(x => x.v), ['', 'yuku|merchants|r7', 'venz|nobles|r1'], 'every creditor first, then the readout order (largest principal first)')
  assert.equal(f.options[0].l, 'every creditor')
  assert.deepEqual(buildOrder('defaultDebt', { creditor: 'venz|nobles|r1' }, o2).order.params, { creditor: 'venz|nobles|r1' })
  assert.deepEqual(FORMS.defaultDebt.fields(o)[0].options.map(x => x.v), [''], 'with nothing owed (no govDebts) the list is just "every creditor"; Preview then rejects the order')
  assert.deepEqual(buildOrder('defaultDebt', { creditor: 'stale|key|r9' }, o2).order.params, { creditor: 'stale|key|r9' }, 'a key that is no longer in the list still builds: the select is a convenience, the engine validates')
})

test('help texts corrected 2026-12-07: opening a Peace Conference is ungated, signing off is the war-Veto decision', () => {
  assert.doesNotMatch(FORMS.openPeaceConference.help, /Opening it is the war-Veto decision/); assert.match(FORMS.openPeaceConference.help, /Opening it only sets the table/)
  assert.match(FORMS.acceptTerms.help, /gated by the war Veto holders/)
})

test('setPriceBand and setSubsidy build the params their actions validate (blank bound = none, both blank lifts)', () => {
  assert.deepEqual(buildOrder('setPriceBand', { good: 'Grain', floor: '1.5', ceiling: '' }, o).order, { actor: { kind: 'government', country: 'venz' }, type: 'setPriceBand', params: { good: 'Grain', floor: 1.5, ceiling: null } })
  assert.deepEqual(buildOrder('setPriceBand', { good: 'Grain', floor: '', ceiling: '' }, o).order.params, { good: 'Grain', floor: null, ceiling: null })
  assert.match(buildOrder('setPriceBand', { good: 'Grain', floor: '4', ceiling: '3' }, o).error, /floor/); assert.match(buildOrder('setPriceBand', { good: 'Grain', floor: '-1' }, o).error, /0 or more/); assert.match(buildOrder('setPriceBand', { good: '' }, o).error, /good/)
  assert.deepEqual(buildOrder('setSubsidy', { good: 'Grain', perUnit: '0.25' }, o).order.params, { good: 'Grain', perUnit: 0.25 }); assert.match(buildOrder('setSubsidy', { good: 'Grain', perUnit: -1 }, o).error, /0 or more/)
  for (const t of ['setPriceBand', 'setSubsidy']) { assert.equal(FORMS[t].group, 'Government'); assert.ok(formsIn('Government').some(f => f.id === t)); const r = buildOrder(t, defaults(t, o), o); assert.ok(r.order || r.error, t) }
})
