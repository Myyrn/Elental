// Peace Conference on the Negotiation Session (diplomacy/negotiation.js kind 'peace'; kb: war__kb Peace Conference rev 2 and diplomacy__kb Negotiation Session rev 4, alpha shape PROPOSED 2026-12-02). WRITTEN, NOT YET RUN.
// Fake ctx: `derive.war.peaceEvaluation` is a stub controlled per test (it records the terms it was given), `services.war.enactPeace` is a spy that ends the war; treaty terms are installed through the real `installTreaty`.
import test from 'node:test'
import assert from 'node:assert/strict'
import { registerNegotiationActions, resolveNegotiations, satisfaction, checkTerm, negotiationReadout, hooks } from '../src/modules/diplomacy/negotiation.js'
import { FORMS, buildOrder } from '../src/ui/forms.js'

let counter = 0, PE = () => 1
const seen = []
const mk = () => {
  const ctx = { T: k => ({ 'stance.approve': 0.5 })[k] ?? 0, nextId: p => `${p}${++counter}`, bump() {}, ruleset: { axes: { MilitaryCap: {} }, tuning: {} }, enacted: [],
    state: { meta: { turn: 7 }, countries: { A: { isPlayer: true }, B: {}, C: {} }, world: { provinces: { p1: { owner: 'B' }, p2: { owner: 'A' }, p3: { owner: 'C' } } },
      war: { wars: [{ id: 'w1', a: 'A', b: 'B', active: true }, { id: 'w2', a: 'A', b: 'C', active: true, internal: true }], armies: {}, units: {}, blocs: {}, occupations: {} },
      diplomacy: { treaties: [], proposals: [], leverage: {}, cbs: [], claims: [], negotiations: {} } } }
  ctx.derive = { war: { peaceEvaluation: (c, o, t) => { seen.push({ c, o, t }); return PE(c, t) } } }
  ctx.services = { war: { enactPeace: (w, terms) => { ctx.enacted.push({ w: w.id, terms }); w.active = false; w.ended = 7 } } }
  return ctx }
const types = {}; registerNegotiationActions({ register: t => { types[t.id] = t } })
const act = (ctx, type, actor, params) => { const a = { actor: { kind: 'government', country: actor }, type, params }, v = types[type].validate(ctx, a); if (v.ok) types[type].apply(ctx, a); return v }
const N = ctx => Object.values(ctx.state.diplomacy.negotiations)
const peace = (ctx, who = 'A', war = 'w1') => { act(ctx, 'openPeaceConference', who, { war }); return N(ctx).find(n => n.state === 'open' && n.kind === 'peace') }
const cede = (province, recipient, extra = {}) => ({ kind: 'Cede', province, recipient, axes: [], ...extra })

test('opening: an active war between two Countries, one conference per war, gated by the war Veto domain; a treaty session of the pair stays possible', () => {
  const ctx = mk(), n = peace(ctx)
  assert.deepEqual([n.kind, n.war, n.a, n.b, n.state], ['peace', 'w1', 'A', 'B', 'open']); assert.deepEqual(n.optIn, {})
  assert.equal(types.openPeaceConference.gateDomain(), 'war'); assert.deepEqual(types.openPeaceConference.impact(), { cost: 0, relief: 0.2 })
  assert.equal(act(ctx, 'openPeaceConference', 'B', { war: 'w1' }).ok, false, 'one per war')
  assert.equal(act(ctx, 'openPeaceConference', 'A', { war: 'w2' }).ok, false, 'an internal war has no conference'); assert.equal(act(ctx, 'openPeaceConference', 'A', { war: 'nope' }).ok, false)
  assert.equal(act(ctx, 'openPeaceConference', 'C', { war: 'w1' }).ok, false, 'not a party')
  assert.equal(act(ctx, 'openNegotiation', 'A', { with: 'B' }).ok, true, 'a treaty session of the same pair is a different session')
  const m = mk(); m.state.war.wars[0].active = false; assert.equal(act(m, 'openPeaceConference', 'A', { war: 'w1' }).ok, false, 'the war is not active')
})

test('peace terms: Cede (the province of the other party, a party as recipient) and the treaty kinds without Sanction and Merger; the class defaults to obligatory', () => {
  const ctx = mk(), n = peace(ctx), by = 'A'
  assert.equal(checkTerm(ctx, n, by, cede('p1', 'A')).ok, true); assert.match(checkTerm(ctx, n, by, cede('p2', 'A')).reasons[0], /other party/); assert.match(checkTerm(ctx, n, by, cede('p1', 'B')).reasons[0], /other party/, 'A cannot give away what B owns')
  assert.equal(checkTerm(ctx, n, by, cede('p2', 'B')).ok, true, 'A cedes its own province to B'); assert.match(checkTerm(ctx, n, by, cede('p1', 'C')).reasons[0], /party/)
  for (const kind of ['Sanction', 'Merger']) assert.equal(checkTerm(ctx, n, by, { kind, senior: 'A', axes: [] }).ok, false, kind)
  assert.equal(checkTerm(ctx, n, by, { kind: 'Dependency', overlord: 'A', axes: [{ axis: 'MilitaryCap' }] }).ok, true); assert.equal(checkTerm(ctx, n, by, { kind: 'Cooperation', cooperation: ['Trade'], axes: [] }).ok, true)
  assert.match(checkTerm(ctx, n, by, cede('p1', 'A', { class: 'sometimes' })).reasons[0], /obligatory or optional/)
  act(ctx, 'putTerm', 'A', { id: n.id, term: cede('p1', 'A') }); assert.equal(n.terms.a[0].spec.class, 'obligatory'); assert.match(checkTerm(ctx, n, 'B', cede('p1', 'A')).reasons[0], /identical/)
  const t = mk(); act(t, 'openNegotiation', 'A', { with: 'B' }); assert.equal(checkTerm(t, N(t)[0], 'A', cede('p1', 'A')).ok, false, 'a Cede term belongs to a Peace Conference')
})

test('satisfaction = the peace evaluation of the OBLIGATORY terms of both stacks; optional terms do not move it', () => {
  const ctx = mk(), n = peace(ctx); seen.length = 0
  act(ctx, 'putTerm', 'A', { id: n.id, term: cede('p1', 'A') }); act(ctx, 'putTerm', 'A', { id: n.id, term: { kind: 'Cooperation', cooperation: ['Trade'], class: 'optional' } }); act(ctx, 'putTerm', 'B', { id: n.id, term: cede('p2', 'B') })
  PE = c => (c === 'B' ? 0.25 : 0.75); const sB = satisfaction(ctx, n, 'B'), last = seen.at(-1)
  assert.equal(sB, 0.25); assert.deepEqual([last.c, last.o], ['B', 'A']); assert.deepEqual(last.t.cede, [{ province: 'p1', from: 'B', to: 'A' }, { province: 'p2', from: 'A', to: 'B' }]); assert.equal(last.t.treaties.length, 0, 'the optional Cooperation is not in it')
  const r = negotiationReadout(ctx, n.id, 'A'); assert.deepEqual([r.kind, r.war, r.meter.satisfaction], ['peace', 'w1', 0.25]); PE = () => 1
})

test('conclusion: the AI accepts each optional term on its own; obligatory and accepted optional terms are installed, cessions and the end of the war go through enactPeace', () => {
  const ctx = mk(), n = peace(ctx)
  act(ctx, 'putTerm', 'A', { id: n.id, term: cede('p1', 'A') }); act(ctx, 'putTerm', 'A', { id: n.id, term: { kind: 'Cooperation', cooperation: ['Trade'], class: 'optional' } })
  act(ctx, 'putTerm', 'A', { id: n.id, term: { kind: 'Dependency', overlord: 'A', axes: [], class: 'optional' } })
  PE = (c, t) => (t.treaties.some(x => x.kind === 'Dependency') ? 0 : 1)                 // B accepts the obligatory terms and the Cooperation, not the Dependency
  resolveNegotiations(ctx)
  assert.equal(n.state, 'concluded'); assert.deepEqual(n.result.map(r => r.installed), [true, true, false]); assert.match(n.result[2].reason, /optional/)
  assert.deepEqual(ctx.enacted, [{ w: 'w1', terms: { cede: [{ province: 'p1', from: 'B', to: 'A' }], treaties: [] } }])
  assert.deepEqual(ctx.state.diplomacy.treaties.map(t => t.kind), ['Cooperation']); assert.equal(ctx.state.war.wars[0].active, false); PE = () => 1
})

test('a player recipient names the optional terms it accepts; none named accepts all; editing clears the acceptances', () => {
  const ctx = mk(), n = peace(ctx, 'B'), tids = []                                         // B opens and edits (side a); A is the player recipient (side b)
  assert.deepEqual([n.a, n.b], ['B', 'A'])
  for (const kind of ['Cooperation', 'Confederation']) { act(ctx, 'putTerm', 'B', { id: n.id, term: { kind, cooperation: ['Trade'], axes: [], class: 'optional' } }); tids.push(n.terms.a.at(-1).id) }
  assert.deepEqual(n.accepted, { a: true, b: false })
  assert.equal(act(ctx, 'acceptTerms', 'A', { id: n.id, terms: [tids[1]] }).ok, true); assert.deepEqual([n.optIn[tids[0]], n.optIn[tids[1]], n.accepted.b], [false, true, true])
  act(ctx, 'acceptTerms', 'A', { id: n.id }); assert.deepEqual([n.optIn[tids[0]], n.optIn[tids[1]]], [true, true], 'none named = all')
  act(ctx, 'putTerm', 'B', { id: n.id, term: cede('p2', 'B') }); assert.deepEqual([n.optIn, n.accepted], [{}, { a: true, b: false }])
})

test('a white peace: an empty table can be signed and concludes when the AI side is satisfied', () => {
  const ctx = mk(), n = peace(ctx); PE = () => 1
  assert.equal(act(ctx, 'acceptTerms', 'A', { id: n.id }).ok, true); resolveNegotiations(ctx)
  assert.equal(n.state, 'concluded'); assert.deepEqual(ctx.enacted[0].terms, { cede: [], treaties: [] }); assert.equal(ctx.state.diplomacy.treaties.length, 0)
  const m = mk(), k = peace(m); PE = () => 0; act(m, 'acceptTerms', 'A', { id: k.id }); resolveNegotiations(m); assert.equal(k.state, 'open', 'B is below the approval level: no sign-off'); PE = () => 1
})

test('walk-out and the end of the war: a side below its threshold withdraws (the stronger one leaves a mark); a conference whose war ended closes without a mark', () => {
  const ctx = mk(), n = peace(ctx); hooks.stronger = () => 'B'; PE = c => (c === 'B' ? -3 : 1)
  act(ctx, 'putTerm', 'A', { id: n.id, term: cede('p1', 'A') }); resolveNegotiations(ctx)
  assert.deepEqual([n.state, n.closedBy, n.reason, n.mark], ['withdrawn', 'B', 'walkout', 1]); assert.ok(ctx.state.diplomacy.leverage['A>B'], 'A\'s belief about B falls'); assert.equal(ctx.enacted.length, 0)
  const m = mk(), k = peace(m); PE = () => 1; m.state.war.wars[0].ended = 6; m.state.war.wars[0].active = false; resolveNegotiations(m)
  assert.deepEqual([k.state, k.closedBy, k.reason, k.mark], ['withdrawn', null, 'the war has ended', 0])
})

test('forms: openPeaceConference, Cede and class in putTerm, the optional-term list of acceptTerms', () => {
  const o = { me: 'venz', wars: [{ v: 'w1', l: 'venz vs yuku' }], negotiations: [{ v: 'ng1', l: 'ng1 (peace, w1) with yuku' }, { v: 'ng2', l: 'ng2 with yuku' }], negoWith: { ng1: 'yuku', ng2: 'yuku' }, negoKind: { ng1: 'peace', ng2: 'treaty' } }
  assert.equal(FORMS.openPeaceConference.group, 'War'); assert.deepEqual(buildOrder('openPeaceConference', { war: 'w1' }, o).order.params, { war: 'w1' }); assert.match(buildOrder('openPeaceConference', { war: '' }, o).error, /no active war/)
  assert.deepEqual(buildOrder('putTerm', { id: 'ng1', kind: 'Cede', province: 'p:3,4', recipient: 'me', class: 'optional' }, o).order.params, { id: 'ng1', term: { kind: 'Cede', province: 'p:3,4', recipient: 'venz', class: 'optional' } })
  assert.equal(buildOrder('putTerm', { id: 'ng1', kind: 'Cede', province: 'p:3,4', recipient: 'them' }, o).order.params.term.recipient, 'yuku'); assert.match(buildOrder('putTerm', { id: 'ng1', kind: 'Cede', province: '' }, o).error, /province/)
  assert.match(buildOrder('putTerm', { id: 'ng2', kind: 'Cede', province: 'p:3,4' }, o).error, /Peace Conference/)
  assert.deepEqual(buildOrder('putTerm', { id: 'ng1', kind: 'Cooperation', cooperation: 'Trade', class: 'optional' }, o).order.params.term, { kind: 'Cooperation', axes: [], cooperation: ['Trade'], class: 'optional' })
  assert.equal('class' in buildOrder('putTerm', { id: 'ng2', kind: 'Cooperation', cooperation: 'Trade', class: 'optional' }, o).order.params.term, false, 'a treaty session carries no class')
  assert.deepEqual(buildOrder('acceptTerms', { id: 'ng1', terms: 'nt3, nt5' }, o).order.params, { id: 'ng1', terms: ['nt3', 'nt5'] }); assert.deepEqual(buildOrder('acceptTerms', { id: 'ng1', terms: '' }, o).order.params, { id: 'ng1' })
})
