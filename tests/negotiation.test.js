// Negotiation Session (diplomacy/negotiation.js; kb Negotiation Session rev 2, alpha shape proposed 2026-12-01). WRITTEN, NOT YET RUN. Fake ctx: only the keys the code reads.
// Stand-ins: `hooks.stronger` replaces the Leverage readout; `ctx.module('polity').gateHolders` and `ctx.derive.polity.gateHolders` return no Veto holders (whichever way `ratify` reaches polity).
import test from 'node:test'
import assert from 'node:assert/strict'
import { registerNegotiationActions, resolveNegotiations, satisfaction, checkTerm, negotiationReadout, negotiationsOf, hooks, NEG_DEFAULTS, offerToPlayer } from '../src/modules/diplomacy/negotiation.js'

const TUNE = { 'stance.approve': 0.5, 'treaty.coop': 1, 'treaty.rep': 0.1, 'treaty.bn': 1, 'treaty.pact': 2, 'treaty.pactBurden': 1, 'treaty.axisBurden': 0.5, 'treaty.depBenefit': 0 }
let ids = 0
const mk = () => {
  const gate = { gateHolders: () => [] }
  return { T: k => TUNE[k] ?? 0, nextId: p => `${p}${++ids}`, bump() {}, module: () => gate, derive: { polity: gate }, ruleset: { axes: { MilitaryCap: {}, ForeignPolicy: {}, Succession: { postAlpha: true } }, tuning: {} },
    state: { meta: { turn: 3 }, countries: { A: { isPlayer: true }, B: {}, C: {} }, war: { wars: [], armies: {}, units: {}, blocs: {} }, polity: { cells: {} },
      diplomacy: { treaties: [], proposals: [], leverage: {}, cbs: [], claims: [], negotiations: {} } } }
}
const types = {}; registerNegotiationActions({ register: t => { types[t.id] = t } })
const act = (ctx, type, actor, params) => { const a = { actor: { kind: 'government', country: actor }, type, params }, v = types[type].validate(ctx, a); if (v.ok) types[type].apply(ctx, a); return v }
const N = ctx => Object.values(ctx.state.diplomacy.negotiations)
const open = (ctx, who = 'A', w = 'B') => { act(ctx, 'openNegotiation', who, { with: w }); return N(ctx).find(n => n.state === 'open') }
const coop = { kind: 'Cooperation', cooperation: ['Trade'] }

test('opening: one open session per pair, none with oneself or an unknown Country, walk-out stored below the approval level', () => {
  const ctx = mk(), n = open(ctx)
  assert.deepEqual([n.a, n.b, n.state, n.terms.a.length + n.terms.b.length], ['A', 'B', 'open', 0]); assert.equal(n.walkout.a, 0.5 - NEG_DEFAULTS['neg.walkoutGap'])
  assert.equal(act(ctx, 'openNegotiation', 'B', { with: 'A' }).ok, false, 'the pair already has an open session')
  assert.equal(act(ctx, 'openNegotiation', 'A', { with: 'A' }).ok, false); assert.equal(act(ctx, 'openNegotiation', 'A', { with: 'Z' }).ok, false)
  assert.equal(act(ctx, 'openNegotiation', 'A', { with: 'C' }).ok, true, 'another pair is fine')
})

test('the table: the editor signs off, an edit clears the other side, only the owner removes a term, accept needs terms', () => {
  const ctx = mk(), n = open(ctx)
  assert.equal(act(ctx, 'acceptTerms', 'B', { id: n.id }).ok, false, 'empty table')
  assert.equal(act(ctx, 'putTerm', 'A', { id: n.id, term: coop }).ok, true); assert.deepEqual(n.accepted, { a: true, b: false })
  assert.equal(act(ctx, 'acceptTerms', 'B', { id: n.id }).ok, true); assert.deepEqual(n.accepted, { a: true, b: true })
  const t = n.terms.a[0]; assert.equal(act(ctx, 'removeTerm', 'B', { id: n.id, termId: t.id }).ok, false, 'not B\'s term')
  assert.equal(act(ctx, 'putTerm', 'B', { id: n.id, term: { kind: 'Alliance', tier: 'Coalition', against: 'C' } }).ok, true); assert.deepEqual(n.accepted, { a: false, b: true }, 'B edited: B signs, A is cleared')
  assert.equal(act(ctx, 'removeTerm', 'A', { id: n.id, termId: t.id }).ok, true); assert.deepEqual(n.accepted, { a: true, b: false })
  assert.equal(act(ctx, 'putTerm', 'C', { id: n.id, term: coop }).ok, false, 'not a party')
})

test('term checks: Sanction, unknown or post-alpha axis, overlord / senior / guarantor outside the pair, identical term', () => {
  const ctx = mk(), n = open(ctx), by = 'A'
  assert.equal(checkTerm(ctx, n, by, { kind: 'Sanction', axes: [] }).ok, false); assert.equal(checkTerm(ctx, n, by, { kind: 'Nonsense' }).ok, false)
  assert.equal(checkTerm(ctx, n, by, { kind: 'Confederation', axes: [{ axis: 'Succession' }] }).ok, false, 'post-alpha'); assert.equal(checkTerm(ctx, n, by, { kind: 'Confederation', axes: [{ axis: 'Nope' }] }).ok, false)
  assert.equal(checkTerm(ctx, n, by, { kind: 'Dependency', overlord: 'C', axes: [] }).ok, false); assert.equal(checkTerm(ctx, n, by, { kind: 'Dependency', overlord: 'A', axes: [{ axis: 'MilitaryCap' }] }).ok, true)
  assert.equal(checkTerm(ctx, n, by, { kind: 'Merger', senior: 'C', axes: [] }).ok, false); assert.equal(checkTerm(ctx, n, by, { kind: 'Alliance', tier: 'Guarantee', guarantor: 'C' }).ok, false)
  assert.equal(checkTerm(ctx, n, by, { kind: 'Alliance', tier: 'Nope' }).ok, false)
  act(ctx, 'putTerm', 'A', { id: n.id, term: coop }); assert.match(checkTerm(ctx, n, 'B', coop).reasons[0], /identical/)
})

test('alliance chain on the table: a higher link replaces the lower ones and a lower one is refused; Coalition and Guarantee are outside the chain', () => {
  const ctx = mk(), n = open(ctx), all = () => [...n.terms.a, ...n.terms.b].map(t => t.spec.tier)
  act(ctx, 'putTerm', 'A', { id: n.id, term: { kind: 'Alliance', tier: 'BenevolentNeutrality' } }); act(ctx, 'putTerm', 'B', { id: n.id, term: { kind: 'Alliance', tier: 'Coalition', against: 'C' } })
  assert.equal(act(ctx, 'putTerm', 'A', { id: n.id, term: { kind: 'Alliance', tier: 'Defensive' } }).ok, true); assert.deepEqual(all().sort(), ['Coalition', 'Defensive'], 'Benevolent Neutrality is covered and gone')
  assert.match(act(ctx, 'putTerm', 'B', { id: n.id, term: { kind: 'Alliance', tier: 'BenevolentNeutrality' } }).reasons[0], /covered by Defensive/)
  assert.match(act(ctx, 'putTerm', 'B', { id: n.id, term: { kind: 'Alliance', tier: 'Defensive' } }).reasons[0], /same Alliance link/)
  assert.equal(act(ctx, 'putTerm', 'B', { id: n.id, term: { kind: 'Alliance', tier: 'Guarantee' } }).ok, true); assert.equal(n.terms.b.at(-1).spec.guarantor, 'B', 'the guarantor defaults to the proposer')
  assert.equal(act(ctx, 'putTerm', 'A', { id: n.id, term: { kind: 'Alliance', tier: 'StandingOffensive' } }).ok, true); assert.deepEqual(all().sort(), ['Coalition', 'Guarantee', 'StandingOffensive'])
})

test('satisfaction is the mean treaty stance over the terms; an empty table reads 0; the readout carries the meter', () => {
  const ctx = mk(), n = open(ctx)
  assert.equal(satisfaction(ctx, n, 'B'), 0)
  act(ctx, 'putTerm', 'A', { id: n.id, term: coop }); assert.equal(satisfaction(ctx, n, 'B'), 1, 'treaty.coop × (1 + 0.1 × 0)')
  act(ctx, 'putTerm', 'A', { id: n.id, term: { kind: 'Alliance', tier: 'BenevolentNeutrality' } }); assert.equal(satisfaction(ctx, n, 'B'), 1, 'mean of coop 1 and BN 1')
  const r = negotiationReadout(ctx, n.id, 'A'); assert.deepEqual([r.meter.other, r.meter.stamp, r.meter.walkout, r.terms.length], ['B', 'live', n.walkout.b, 2]); assert.equal(r.meter.satisfaction, satisfaction(ctx, n, 'B'))
  assert.equal(negotiationReadout(ctx, n.id).meter, null, 'no viewer: no meter')
  assert.equal(negotiationsOf(ctx, 'B').length, 1); assert.equal(negotiationsOf(ctx, 'C').length, 0); assert.equal(negotiationReadout(ctx, 'nope'), null)
})

test('step 7: an AI side signs off at the approval level; both signed -> the terms are installed and the session closes; a player side must sign', () => {
  const ctx = mk(), n = open(ctx); act(ctx, 'putTerm', 'A', { id: n.id, term: coop })
  resolveNegotiations(ctx)
  assert.equal(n.state, 'concluded'); assert.deepEqual(n.result.map(r => r.installed), [true])
  const t = ctx.state.diplomacy.treaties.find(x => x.kind === 'Cooperation'); assert.ok(t && t.status === 'active'); assert.deepEqual([...t.parties].sort(), ['A', 'B'])
  const m = open(ctx); act(ctx, 'putTerm', 'B', { id: m.id, term: { kind: 'Alliance', tier: 'Coalition', against: 'C' } })      // B (AI) edited: B is signed, A (player) is not
  resolveNegotiations(ctx); assert.equal(m.state, 'open', 'the player has not signed off'); act(ctx, 'acceptTerms', 'A', { id: m.id }); resolveNegotiations(ctx); assert.equal(m.state, 'concluded')
})

test('step 7: a side below its walk-out threshold withdraws by itself', () => {
  const ctx = mk(), n = open(ctx); hooks.stronger = () => null
  act(ctx, 'putTerm', 'A', { id: n.id, term: { kind: 'Dependency', overlord: 'A', axes: Array(6).fill({ axis: 'MilitaryCap' }) } })      // B as the subject: 0 − 0.5 × 6 = −3 < −1.5
  resolveNegotiations(ctx)
  assert.deepEqual([n.state, n.closedBy, n.reason, n.mark], ['withdrawn', 'B', 'walkout', 0]); assert.equal(ctx.state.diplomacy.treaties.length, 0)
})

test('the withdrawal mark: only the stronger party leaves one, negative, on the OTHER Country\'s stack toward the withdrawer; a tie or the weaker leaves none', () => {
  const ctx = mk(); hooks.stronger = () => 'A'
  let n = open(ctx); act(ctx, 'withdrawNegotiation', 'A', { id: n.id })
  const st = ctx.state.diplomacy.leverage['B>A']; assert.ok(st, 'B\'s belief about A'); assert.deepEqual([st.mods[0].value, st.mods[0].reason, n.mark, n.closedBy], [-NEG_DEFAULTS['neg.withdrawMark'], 'withdrawal', 1, 'A'])
  assert.equal(ctx.state.diplomacy.leverage['A>B'], undefined)
  n = open(ctx); act(ctx, 'withdrawNegotiation', 'B', { id: n.id }); assert.equal(n.mark, 0, 'the weaker party withdrawing'); assert.equal(ctx.state.diplomacy.leverage['A>B'], undefined)
  hooks.stronger = () => null; n = open(ctx); act(ctx, 'withdrawNegotiation', 'A', { id: n.id }); assert.equal(n.mark, 0, 'a tie'); assert.equal(ctx.state.diplomacy.leverage['B>A'].mods.length, 1)
})

test('after a withdrawal a new session starts from scratch; a closed session accepts no more edits; merged parties close the session; old closed sessions are pruned', () => {
  const ctx = mk(); hooks.stronger = () => null
  const n = open(ctx); act(ctx, 'putTerm', 'A', { id: n.id, term: coop }); act(ctx, 'withdrawNegotiation', 'A', { id: n.id })
  assert.equal(act(ctx, 'putTerm', 'A', { id: n.id, term: coop }).ok, false, 'closed'); assert.equal(act(ctx, 'withdrawNegotiation', 'A', { id: n.id }).ok, false)
  const m = open(ctx); assert.notEqual(m.id, n.id); assert.equal(m.terms.a.length + m.terms.b.length, 0); assert.deepEqual(m.accepted, { a: false, b: false })
  ctx.state.countries.B.mergedInto = 'C'; resolveNegotiations(ctx); assert.deepEqual([m.state, m.closedBy], ['withdrawn', null])
  ctx.state.countries.B.mergedInto = undefined
  for (let i = 0; i < 25; i++) { const k = open(ctx); act(ctx, 'withdrawNegotiation', 'A', { id: k.id }) }
  resolveNegotiations(ctx); assert.ok(N(ctx).filter(x => x.state !== 'open').length <= 20, 'the last 20 closed sessions are kept')
})

test('step 7: a player side below its walk-out threshold stays at the table', () => {
  const ctx = mk(), n = open(ctx, 'B', 'A'); hooks.stronger = () => null; ctx.state.countries.B.isPlayer = true
  act(ctx, 'putTerm', 'A', { id: n.id, term: { kind: 'Dependency', overlord: 'A', axes: Array(6).fill({ axis: 'MilitaryCap' }) } })
  resolveNegotiations(ctx)
  assert.equal(n.state, 'open')
})

test('an AI offer to the player goes on the pair\'s table, signed by the AI; unanswered it lapses without a mark', () => {
  const ctx = mk(); hooks.stronger = () => null
  assert.equal(offerToPlayer(ctx, 'B', { to: 'A', kind: 'Cooperation', cooperation: ['Trade'] }), true)
  const n = N(ctx)[0]; assert.deepEqual([n.a, n.b, n.terms.a.length, n.accepted.a, n.accepted.b], ['B', 'A', 1, true, false])
  assert.equal(offerToPlayer(ctx, 'B', { to: 'A', kind: 'Cooperation', cooperation: ['Trade'] }), true); assert.equal(n.terms.a.length, 1, 'no duplicate')
  assert.equal(offerToPlayer(ctx, 'B', { to: 'C', kind: 'Cooperation' }), false, 'between AI Countries the one-shot proposal stays')
  ctx.state.meta.turn += 6; resolveNegotiations(ctx)
  assert.deepEqual([n.state, n.reason, n.mark], ['withdrawn', 'the offer lapsed', 0])
})
