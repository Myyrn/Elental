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
