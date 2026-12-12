// Negotiation UI: the five forms, the shared treaty body and the `negotiations` query (ui/forms.js, client/readoutsDiplomacy.js). Pure builders and a fake ctx. WRITTEN, NOT YET RUN.
import test from 'node:test'
import assert from 'node:assert/strict'
import { FORMS, buildOrder, defaults, formsIn } from '../src/ui/forms.js'
import { diplomacyReadouts } from '../src/client/readoutsDiplomacy.js'

const o = { me: 'venz', negotiations: [{ v: 'ng1', l: 'ng1 with yuku' }], negoWith: { ng1: 'yuku' }, negoTerms: [{ v: 'ng1|nt4', l: 'ng1: Cooperation' }], counterparts: [{ v: 'yuku', l: 'Yuku' }], axes: [{ id: 'MilitaryCap' }, { id: 'Succession', postAlpha: true }] }
const NEG = ['openNegotiation', 'putTerm', 'removeTerm', 'acceptTerms', 'withdrawNegotiation']

test('the negotiation forms are in the Diplomacy group and build their action params', () => {
  for (const t of NEG) { assert.equal(FORMS[t].group, 'Diplomacy', t); assert.ok(formsIn('Diplomacy').some(f => f.id === t), t); const r = buildOrder(t, defaults(t, o), o); assert.ok(r.order || r.error, t) }
  assert.deepEqual(buildOrder('openNegotiation', { with: 'yuku' }, o).order.params, { with: 'yuku' }); assert.match(buildOrder('openNegotiation', { with: '' }, o).error, /counterpart/)
  assert.deepEqual(buildOrder('acceptTerms', { id: 'ng1' }, o).order.params, { id: 'ng1' }); assert.match(buildOrder('acceptTerms', { id: '' }, { ...o, negotiations: [] }).error, /no open negotiation/)
  assert.deepEqual(buildOrder('withdrawNegotiation', { id: 'ng1' }, o).order.params, { id: 'ng1' }); assert.match(FORMS.withdrawNegotiation.help, /from scratch/); assert.match(FORMS.withdrawNegotiation.help, /mark/)
  assert.deepEqual(buildOrder('removeTerm', { ref: 'ng1|nt4' }, o).order.params, { id: 'ng1', termId: 'nt4' }); assert.match(buildOrder('removeTerm', { ref: '' }, o).error, /no term/)
})

test('putTerm: the term body is the treaty body of proposeTreaty, with me/them resolved against the session\'s counterpart', () => {
  const put = v => buildOrder('putTerm', { id: 'ng1', ...v }, o)
  assert.deepEqual(put({ kind: 'Merger', senior: 'them', axes: ['MilitaryCap'] }).order.params, { id: 'ng1', term: { kind: 'Merger', axes: [], senior: 'yuku' } })
  assert.deepEqual(put({ kind: 'Dependency', overlord: 'me', axes: ['MilitaryCap'], terms: '{"MilitaryCap":{"maxMen":50}}' }).order.params.term, { kind: 'Dependency', axes: [{ axis: 'MilitaryCap', terms: { maxMen: 50 } }], overlord: 'venz' })
  assert.deepEqual(put({ kind: 'Alliance', tier: 'Guarantee' }).order.params.term, { kind: 'Alliance', axes: [], tier: 'Guarantee', guarantor: 'venz' })
  assert.deepEqual(put({ kind: 'Cooperation', cooperation: 'Trade, Scientific' }).order.params.term.cooperation, ['Trade', 'Scientific'])
  assert.match(put({ kind: 'Cooperation', terms: '{oops' }).error, /JSON/); assert.match(buildOrder('putTerm', { id: 'ngX', kind: 'Cooperation' }, o).error, /no open negotiation/)
  const same = buildOrder('proposeTreaty', { to: 'yuku', kind: 'Dependency', overlord: 'them', axes: ['MilitaryCap'], terms: '' }, o).order.params
  assert.deepEqual(put({ kind: 'Dependency', overlord: 'them', axes: ['MilitaryCap'] }).order.params.term, { kind: same.kind, axes: same.axes, overlord: same.overlord }, 'the same body as the one-shot proposal')
})

test('`negotiations` query: open sessions first (newest first), numbers rounded, the meter and the result kept', () => {
  const S = (id, state, extra = {}) => ({ id, a: 'A', b: 'B', state, terms: [], accepted: { a: false, b: false }, satisfaction: null, walkout: { a: -1.5, b: -1.5 }, meter: null, ...extra })
  const list = [S('ng2', 'withdrawn', { closedBy: 'A', mark: 1 }), S('ng3', 'open', { satisfaction: { a: 0.123, b: 1.987 }, meter: { other: 'B', satisfaction: 1.987, walkout: -1.5, accepted: false, stamp: 'live' } }), S('ng10', 'open'), S('ng1', 'concluded', { result: [{ term: 'nt1', installed: true }] })]
  const out = diplomacyReadouts.negotiations(null, { derive: { diplomacy: { negotiations: c => (c === 'A' ? list : []) } } }, { country: 'A' })
  assert.deepEqual(out.map(n => n.id), ['ng10', 'ng3', 'ng2', 'ng1']); const n3 = out.find(n => n.id === 'ng3')
  assert.deepEqual([n3.satisfaction, n3.meter.satisfaction, n3.meter.stamp], [{ a: 0.12, b: 1.99 }, 1.99, 'live']); assert.equal(out.find(n => n.id === 'ng1').result[0].installed, true)
  assert.deepEqual(diplomacyReadouts.negotiations(null, { derive: { diplomacy: { negotiations: () => [] } } }, { country: 'Z' }), [])
})
