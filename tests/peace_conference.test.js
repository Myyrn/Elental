// Peace Conference on the Negotiation Session (diplomacy/negotiation.js kind 'peace'; kb: war__kb Peace Conference rev 3 and diplomacy__kb Negotiation Session rev 5, alpha shape CONFIRMED 2026-12-03 with the war Veto at sign-off and the White Peace). WRITTEN, NOT YET RUN.
// Fake ctx: `derive.war.peaceEvaluation` is a stub controlled per test (it records the terms it was given), `services.war.enactPeace` is a spy that ends the war; treaty terms are installed through the real `installTreaty`.
// The war Veto gate is exercised through the action type's `gateDomain` / `impact` and, for the AI side, through `hooks.vetoed` (the real one needs a polity module and a registry, which this fake ctx does not have).
import test from 'node:test'
import assert from 'node:assert/strict'
import { registerNegotiationActions, resolveNegotiations, satisfaction, checkTerm, negotiationReadout, hooks, STALE_CEDE } from '../src/modules/diplomacy/negotiation.js'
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
const coop = (extra = {}) => ({ kind: 'Cooperation', cooperation: ['Trade'], axes: [], ...extra })
const NOBODY = { a: false, b: false }

test('opening: an active war between two Countries, one conference per war, NOT gated (only signing off is); a treaty session of the pair stays possible', () => {
  const ctx = mk(), n = peace(ctx)
  assert.deepEqual([n.kind, n.war, n.a, n.b, n.state], ['peace', 'w1', 'A', 'B', 'open']); assert.deepEqual(n.optIn, {})
  assert.equal(types.openPeaceConference.gateDomain(ctx, {}), null, 'opening sets a table and decides nothing'); assert.equal(types.openPeaceConference.impact, undefined)
  assert.equal(act(ctx, 'openPeaceConference', 'B', { war: 'w1' }).ok, false, 'one per war')
  assert.equal(act(ctx, 'openPeaceConference', 'A', { war: 'w2' }).ok, false, 'an internal war has no conference'); assert.equal(act(ctx, 'openPeaceConference', 'A', { war: 'nope' }).ok, false)
  assert.equal(act(ctx, 'openPeaceConference', 'C', { war: 'w1' }).ok, false, 'not a party')
  assert.equal(act(ctx, 'openNegotiation', 'A', { with: 'B' }).ok, true, 'a treaty session of the same pair is a different session')
  const m = mk(); m.state.war.wars[0].active = false; assert.equal(act(m, 'openPeaceConference', 'A', { war: 'w1' }).ok, false, 'the war is not active')
})

test('the war Veto gates SIGNING OFF a peace deal (not a treaty session, not editing); the holders judge relief for ending the war and the cost of a cession to the Region it lies in', () => {
  const ctx = mk(), n = peace(ctx)
  ctx.state.polity = { cells: { k1: { region: 'R1' }, k2: { region: 'R2' } } }; ctx.derive.worldmap = { regionProvinces: r => (r === 'R1' ? ['p2', 'p9'] : ['p7']) }
  const sign = (who, params = {}, id = n.id) => ({ actor: { kind: 'government', country: who }, type: 'acceptTerms', params: { id, ...params } })
  assert.equal(types.acceptTerms.gateDomain(ctx, sign('A')), 'war')
  const t = mk(); act(t, 'openNegotiation', 'A', { with: 'B' }); assert.equal(types.acceptTerms.gateDomain(t, sign('A', {}, N(t)[0].id)), null, 'a treaty session is not gated')
  assert.equal(types.acceptTerms.gateDomain(ctx, sign('A', {}, 'nope')), null)
  for (const id of ['putTerm', 'removeTerm', 'openNegotiation', 'withdrawNegotiation', 'openPeaceConference']) assert.equal(types[id].gateDomain(ctx, sign('A')), null, `${id} is not gated`)
  act(ctx, 'putTerm', 'A', { id: n.id, term: cede('p2', 'B') })                                  // A cedes p2, its own province, to B
  assert.deepEqual(types.acceptTerms.impact(ctx, sign('A'), 'k1'), { cost: 0.15, relief: 0.2 }, 'half of R1 is ceded: 0.3 x 1/2')
  assert.deepEqual(types.acceptTerms.impact(ctx, sign('A'), 'k2'), { cost: 0, relief: 0.2 }, 'no province of R2 is ceded')
  assert.deepEqual(types.acceptTerms.impact(ctx, sign('B'), 'k1'), { cost: 0, relief: 0.2 }, 'B receives it, it gives nothing')
  assert.deepEqual(types.acceptTerms.impact(ctx, sign('A'), 'zz'), { cost: 0, relief: 0 }, 'an unknown cell')
  const m = mk(), k = peace(m, 'B'); m.state.polity = ctx.state.polity; m.derive.worldmap = ctx.derive.worldmap
  act(m, 'putTerm', 'B', { id: k.id, term: cede('p2', 'B', { class: 'optional' }) })            // B asks for p2 as an OPTIONAL term
  const msign = (params = {}) => ({ actor: { kind: 'government', country: 'A' }, type: 'acceptTerms', params: { id: k.id, ...params } })
  assert.equal(types.acceptTerms.impact(m, msign(), 'k1').cost, 0.15, 'none named = all accepted: the cession counts')
  assert.equal(types.acceptTerms.impact(m, msign({ terms: [] }), 'k1').cost, 0, 'A names no optional term: the cession does not count')
})

test('in a Peace Conference editing signs NOBODY off (it clears both sign-offs); in a treaty session the editor still signs off', () => {
  const ctx = mk(), n = peace(ctx)
  act(ctx, 'putTerm', 'A', { id: n.id, term: cede('p1', 'A') }); assert.deepEqual(n.accepted, NOBODY)
  act(ctx, 'acceptTerms', 'A', { id: n.id }); assert.deepEqual(n.accepted, { a: true, b: false })
  act(ctx, 'putTerm', 'A', { id: n.id, term: coop() }); assert.deepEqual(n.accepted, NOBODY, 'an edit clears the sign-off, even the editor\'s own')
  act(ctx, 'acceptTerms', 'A', { id: n.id }); act(ctx, 'removeTerm', 'A', { id: n.id, termId: n.terms.a[1].id }); assert.deepEqual(n.accepted, NOBODY)
  const t = mk(); act(t, 'openNegotiation', 'A', { with: 'B' }); const tn = N(t)[0]; act(t, 'putTerm', 'A', { id: tn.id, term: coop() }); assert.deepEqual(tn.accepted, { a: true, b: false })
})

test('peace terms: Cede (the province of the other party, a party as recipient) and the treaty kinds without Sanction and Merger; the class defaults to obligatory', () => {
  const ctx = mk(), n = peace(ctx), by = 'A'
  assert.equal(checkTerm(ctx, n, by, cede('p1', 'A')).ok, true); assert.match(checkTerm(ctx, n, by, cede('p2', 'A')).reasons[0], /other party/); assert.match(checkTerm(ctx, n, by, cede('p1', 'B')).reasons[0], /other party/, 'A cannot give away what B owns')
  assert.equal(checkTerm(ctx, n, by, cede('p2', 'B')).ok, true, 'A cedes its own province to B'); assert.match(checkTerm(ctx, n, by, cede('p1', 'C')).reasons[0], /party/)
  for (const kind of ['Sanction', 'Merger']) assert.equal(checkTerm(ctx, n, by, { kind, senior: 'A', axes: [] }).ok, false, kind)
  assert.equal(checkTerm(ctx, n, by, { kind: 'Dependency', overlord: 'A', axes: [{ axis: 'MilitaryCap' }] }).ok, true); assert.equal(checkTerm(ctx, n, by, coop()).ok, true)
  assert.match(checkTerm(ctx, n, by, cede('p1', 'A', { class: 'sometimes' })).reasons[0], /obligatory or optional/)
  act(ctx, 'putTerm', 'A', { id: n.id, term: cede('p1', 'A') }); assert.equal(n.terms.a[0].spec.class, 'obligatory'); assert.match(checkTerm(ctx, n, 'B', cede('p1', 'A')).reasons[0], /identical/)
  const t = mk(); act(t, 'openNegotiation', 'A', { with: 'B' }); assert.equal(checkTerm(t, N(t)[0], 'A', cede('p1', 'A')).ok, false, 'a Cede term belongs to a Peace Conference')
})

test('satisfaction = the peace evaluation of the OBLIGATORY terms of both stacks; optional terms do not move it', () => {
  const ctx = mk(), n = peace(ctx); seen.length = 0
  act(ctx, 'putTerm', 'A', { id: n.id, term: cede('p1', 'A') }); act(ctx, 'putTerm', 'A', { id: n.id, term: coop({ class: 'optional' }) }); act(ctx, 'putTerm', 'B', { id: n.id, term: cede('p2', 'B') })
  PE = c => (c === 'B' ? 0.25 : 0.75); const sB = satisfaction(ctx, n, 'B'), last = seen.at(-1)
  assert.equal(sB, 0.25); assert.deepEqual([last.c, last.o], ['B', 'A']); assert.deepEqual(last.t.cede, [{ province: 'p1', from: 'B', to: 'A' }, { province: 'p2', from: 'A', to: 'B' }]); assert.equal(last.t.treaties.length, 0, 'the optional Cooperation is not in it')
  const r = negotiationReadout(ctx, n.id, 'A'); assert.deepEqual([r.kind, r.war, r.meter.satisfaction], ['peace', 'w1', 0.25]); PE = () => 1
})

test('conclusion: the AI accepts each optional term on its own; obligatory and accepted optional terms are installed, cessions and the end of the war go through enactPeace', () => {
  const ctx = mk(), n = peace(ctx)
  act(ctx, 'putTerm', 'A', { id: n.id, term: cede('p1', 'A') }); act(ctx, 'putTerm', 'A', { id: n.id, term: coop({ class: 'optional' }) })
  act(ctx, 'putTerm', 'A', { id: n.id, term: { kind: 'Dependency', overlord: 'A', axes: [], class: 'optional' } })
  act(ctx, 'acceptTerms', 'A', { id: n.id })                                                  // A signs off explicitly (editing no longer does)
  PE = (c, t) => (t.treaties.some(x => x.kind === 'Dependency') ? 0 : 1)                 // B accepts the obligatory terms and the Cooperation, not the Dependency
  resolveNegotiations(ctx)
  assert.equal(n.state, 'concluded'); assert.deepEqual(n.result.map(r => r.installed), [true, true, false]); assert.match(n.result[2].reason, /optional/)
  assert.deepEqual(ctx.enacted, [{ w: 'w1', terms: { cede: [{ province: 'p1', from: 'B', to: 'A' }], treaties: [] } }])
  assert.deepEqual(ctx.state.diplomacy.treaties.map(t => t.kind), ['Cooperation']); assert.equal(ctx.state.war.wars[0].active, false); PE = () => 1
})

test('an AI side signs off a Peace Conference only when the war Veto would not refuse the deal it would sign (the optional terms it accepted included)', () => {
  const orig = hooks.vetoed, calls = []; let refuse = true; hooks.vetoed = (c, n, country, terms) => { calls.push({ country, terms }); return refuse }
  try {
    const ctx = mk(), n = peace(ctx); PE = () => 1
    act(ctx, 'putTerm', 'A', { id: n.id, term: cede('p1', 'A') }); act(ctx, 'putTerm', 'A', { id: n.id, term: coop({ class: 'optional' }) }); act(ctx, 'acceptTerms', 'A', { id: n.id })
    resolveNegotiations(ctx)
    assert.equal(n.state, 'open'); assert.deepEqual(n.accepted, { a: true, b: false }, 'B is satisfied but its Veto holders refuse')
    assert.deepEqual(calls[0], { country: 'B', terms: [n.terms.a[1].id] }, 'the gate saw B\'s own optional acceptance'); assert.equal(ctx.enacted.length, 0)
    refuse = false; resolveNegotiations(ctx); assert.equal(n.state, 'concluded'); assert.equal(ctx.state.war.wars[0].active, false)
    const t = mk(), tn = (act(t, 'openNegotiation', 'A', { with: 'B' }), N(t)[0]); calls.length = 0; refuse = true; act(t, 'putTerm', 'B', { id: tn.id, term: coop() }); resolveNegotiations(t); assert.equal(calls.length, 0, 'a treaty session never asks the war Veto')
  } finally { hooks.vetoed = orig }
})

test('a player recipient names the optional terms it accepts; none named accepts all; editing clears the acceptances', () => {
  const ctx = mk(), n = peace(ctx, 'B'), tids = []                                         // B opens and edits (side a); A is the player recipient (side b)
  assert.deepEqual([n.a, n.b], ['B', 'A'])
  for (const kind of ['Cooperation', 'Confederation']) { act(ctx, 'putTerm', 'B', { id: n.id, term: { kind, cooperation: ['Trade'], axes: [], class: 'optional' } }); tids.push(n.terms.a.at(-1).id) }
  assert.deepEqual(n.accepted, NOBODY, 'editing signs nobody off in a Peace Conference')
  assert.equal(act(ctx, 'acceptTerms', 'A', { id: n.id, terms: [tids[1]] }).ok, true); assert.deepEqual([n.optIn[tids[0]], n.optIn[tids[1]], n.accepted.b], [false, true, true])
  act(ctx, 'acceptTerms', 'A', { id: n.id }); assert.deepEqual([n.optIn[tids[0]], n.optIn[tids[1]]], [true, true], 'none named = all')
  act(ctx, 'putTerm', 'B', { id: n.id, term: cede('p2', 'B') }); assert.deepEqual([n.optIn, n.accepted], [{}, NOBODY])
})

test('conclusion re-checks the cessions: a Cede whose province no longer belongs to the ceding side is struck, the rest is installed and the war still ends', () => {
  const ctx = mk(), n = peace(ctx); PE = () => 1
  act(ctx, 'putTerm', 'A', { id: n.id, term: cede('p1', 'A') }); act(ctx, 'putTerm', 'A', { id: n.id, term: coop() }); act(ctx, 'acceptTerms', 'A', { id: n.id })
  ctx.state.world.provinces.p1.owner = 'C'                                                   // B lost p1 to a third Country while the conference was open
  resolveNegotiations(ctx)
  assert.equal(n.state, 'concluded'); assert.deepEqual(n.result.map(r => r.installed), [false, true]); assert.equal(n.result[0].reason, STALE_CEDE); assert.match(STALE_CEDE, /no longer belongs/)
  assert.deepEqual(ctx.enacted[0].terms.cede, []); assert.deepEqual(ctx.state.diplomacy.treaties.map(t => t.kind), ['Cooperation']); assert.equal(ctx.state.war.wars[0].active, false)
  const m = mk(), k = peace(m); act(m, 'putTerm', 'A', { id: k.id, term: cede('p1', 'A') }); act(m, 'acceptTerms', 'A', { id: k.id }); resolveNegotiations(m)
  assert.deepEqual(m.enacted[0].terms.cede, [{ province: 'p1', from: 'B', to: 'A' }], 'a cession that still holds goes through')
})

test('a white peace: an empty table can be signed and concludes when the AI side is satisfied; the readout names it (derived from the table, never stored)', () => {
  const ctx = mk(), n = peace(ctx); PE = () => 1
  assert.equal(negotiationReadout(ctx, n.id, 'A').whitePeace, true, 'an empty table')
  assert.equal(act(ctx, 'acceptTerms', 'A', { id: n.id }).ok, true); resolveNegotiations(ctx)
  assert.equal(n.state, 'concluded'); assert.deepEqual(ctx.enacted[0].terms, { cede: [], treaties: [] }); assert.equal(ctx.state.diplomacy.treaties.length, 0); assert.equal(negotiationReadout(ctx, n.id, 'A').whitePeace, true, 'nothing installed')
  const m = mk(), k = peace(m); PE = () => 0; act(m, 'acceptTerms', 'A', { id: k.id }); resolveNegotiations(m); assert.equal(k.state, 'open', 'B is below the approval level: no sign-off'); PE = () => 1
})

test('white peace readout: an optional-only table reads white peace until an optional term is accepted; an obligatory term or a withdrawal ends it', () => {
  const ctx = mk(), n = peace(ctx); PE = () => 1; const wp = c = ctx, id = n.id
  act(ctx, 'putTerm', 'A', { id, term: coop({ class: 'optional' }) }); assert.equal(negotiationReadout(ctx, id, 'A').whitePeace, true, 'an optional term nobody has accepted')
  resolveNegotiations(ctx)                                                                 // B (AI) accepts the optional term; A has not signed off, so the table stays open
  assert.equal(n.state, 'open'); assert.equal(negotiationReadout(ctx, id, 'A').whitePeace, false, 'an accepted optional term')
  act(ctx, 'putTerm', 'A', { id, term: cede('p1', 'A') }); assert.equal(negotiationReadout(ctx, id, 'A').whitePeace, false, 'an obligatory term')
  const w = mk(), x = peace(w); hooks.stronger = () => null; act(w, 'withdrawNegotiation', 'A', { id: x.id }); assert.equal(negotiationReadout(w, x.id, 'A').whitePeace, false, 'a withdrawn conference is no peace at all')
  const t = mk(); act(t, 'openNegotiation', 'A', { with: 'B' }); assert.equal(negotiationReadout(t, N(t)[0].id, 'A').whitePeace, false, 'a treaty session has no white peace')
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
