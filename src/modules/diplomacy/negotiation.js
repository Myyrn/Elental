// diplomacy/negotiation.js — the Negotiation Session (diplomacy__kb, Negotiation Session rev 5; spec: diplomacy__spec.md, Negotiation Session). WRITTEN, NOT YET RUN.
// A session holds the terms of two Countries. In a TREATY session the side that edits the table signs off on it; any edit clears the other side's sign-off; an AI Government signs off by itself at the approval level of its stance.
// TREATY session (alpha shape CONFIRMED 2026-12-01): terms are treaty kinds; when both have signed off it concludes at step 7: every term is ratified like a proposal (both directions), failed terms are struck, the rest installed.
// PEACE session (the Peace Conference, alpha shape CONFIRMED 2026-12-03; war__kb Peace Conference rev 3): opened for an active war (opening is NOT gated); terms are Cede and treaty kinds, each obligatory or optional;
//   satisfaction is the side's `peace_evaluation` of the obligatory terms; optional terms are accepted one by one by their recipient; editing signs NOBODY off (it clears both sign-offs): signing off is explicit (`acceptTerms`)
//   and is the decision gated by the `war` Veto domain (an AI side signs off only when the same gate would not block it); conclusion installs the accepted terms (no treaty Veto ratification), re-checks that every ceded province still
//   belongs to the ceding side (a Cede that no longer holds is struck), removes Occupation and ends the war (`services.war.enactPeace`). A table with no obligatory and no accepted optional term is a WHITE PEACE (readout `whitePeace`).
// A side below its walk-out threshold withdraws automatically. A withdrawal by the STRONGER party (more Leverage categories won, never summed) leaves a decaying negative mark on the other Country's Reputational Leverage stack toward the withdrawer.
// AI Countries open and fill a Peace Conference through `ai/aiPeace.js` (PROPOSED 2026-12-04, ai_war__kb); `openNegotiation` and `openPeaceConference` do nothing in `apply` when the live state already holds the open session (validity is judged against the start-of-turn state, so two opens planned in one turn must not make two sessions).
// Placeholders: `neg.walkoutGap`, `neg.withdrawMark` (tuning file; code defaults as a fallback); `neg.peace.relief`, `neg.peace.cede` (the Veto impact of signing off a peace deal: code defaults only, not yet in the tuning file).
import { stance, approves } from '../../kernel/stance.js'
import { gate } from '../../engine/engine.js'
import { D, KINDS, ALLIANCE_TIERS, isCountry } from './common.js'
import { reputation, addReputation, leverage } from './readouts.js'
import { treatyValue, ratify, installTreaty } from './treaties.js'
import { mergerCheck, executeMerger, lesserOf } from './merger.js'

export const NEG_DEFAULTS = { 'neg.walkoutGap': 2, 'neg.withdrawMark': 1, 'neg.peace.relief': 0.2, 'neg.peace.cede': 0.3 }
export const negKey = (ctx, k) => ctx.ruleset?.tuning?.[k]?.value ?? NEG_DEFAULTS[k]
export const CHAIN = ['BenevolentNeutrality', 'Defensive', 'StandingOffensive']            // a higher link covers the lower ones; Coalition and Guarantee stand outside the chain
export const PEACE_KINDS = ['Cede', 'Dependency', 'Alliance', 'Confederation', 'Cooperation', 'Demand', 'Sanction']      // no Merger as a peace term (alpha); Demand and Sanction added 2026-12-15, confirmed
// A Sanction term is imposed by the side that puts it on the other side.
const CATS = ['economic', 'diplomatic', 'military', 'cultural'], KEEP_CLOSED = 20
const NEG = ctx => (D(ctx).negotiations ??= {})
export const isPeace = n => n.kind === 'peace'
// A conference of an internal war: side `a` is the parent Country, side `b` the rebel bloc (not a Country, never a player). Terms are Concession and Secession.
export const isInternal = n => !!n.internal
export const internalTerms = terms => ({ concessions: terms.filter(t => t.spec.kind === 'Concession').map(t => t.spec.entry), secede: terms.some(t => t.spec.kind === 'Secession') })
export const otherOf = (n, c) => (n.a === c ? n.b : n.a)
export const sideOf = (n, c) => (n.a === c ? 'a' : n.b === c ? 'b' : null)
export const tableOf = n => [...n.terms.a, ...n.terms.b]
export const chainIndex = s => (s.kind === 'Alliance' ? CHAIN.indexOf(s.tier) : -1)
export const classOf = t => t.spec.class ?? 'obligatory'
/** The Proposal view of a term: what `treatyValue`, `ratify` and `executeMerger` read (a Cede term keeps its own `recipient`). */
export const asProposal = (n, t) => ({ id: t.id, ...t.spec, axes: t.spec.axes ?? [], from: t.by, to: otherOf(n, t.by), subject: t.spec.overlord ? (t.spec.overlord === t.by ? otherOf(n, t.by) : t.by) : undefined, turn: t.turn })
const pickSpec = (s, by, peace) => { const o = { kind: s?.kind, axes: s?.axes ?? [] }; if (s?.entry !== undefined) o.entry = structuredClone(s.entry)
  if (s?.kind === 'Concession' || s?.kind === 'Secession') { o.class = s.class ?? 'obligatory'; return o }; for (const k of ['tier', 'cooperation', 'guarantor', 'overlord', 'senior', 'against', 'grantor', 'duration']) if (s?.[k] !== undefined) o[k] = s[k]
  if (o.kind === 'Alliance' && o.tier === 'Guarantee') o.guarantor ??= by
  if (peace) { o.class = s?.class ?? 'obligatory'; if (o.kind === 'Cede') { o.province = s.province; o.recipient = s.recipient } }; return o }
const termKey = x => JSON.stringify([x.kind, x.tier, x.axes ?? [], x.cooperation, x.guarantor, x.overlord, x.senior, x.province, x.recipient, x.against, x.entry && [x.entry.kind, x.entry.id, x.entry.scope ?? null]])   // a missing `axes` is an empty list (the stored spec is normalised)
const sameTerm = (x, y) => termKey(x) === termKey(y)
const fail = reason => ({ ok: false, reasons: [reason] })
const warOf = (ctx, n) => ctx.state.war.wars.find(w => w.id === n.war)
const canSign = n => isPeace(n) || tableOf(n).length > 0                       // a peace conference may conclude on an empty table (a white peace)

/** Is this term acceptable on the table of `n` when put by `by`? (the proposeTreaty checks, plus the alliance chain and the duplicate rule; for a peace session Cede terms and the class) */
export function checkTerm(ctx, n, by, spec) {
  const other = otherOf(n, by), s = spec, peace = isPeace(n)
  if (!s) return fail('no term given')
  if (isInternal(n)) { if (by !== n.a) return fail('only the Government drafts the terms of an internal conflict')
    if ((s.class ?? 'obligatory') !== 'obligatory') return fail('a term offered to rebels is obligatory')
    return ctx.derive.war.checkInternalTerm(n.war, s, tableOf(n).map(t => t.spec)) }
  if (peace) { if (!PEACE_KINDS.includes(s.kind)) return fail('a peace term is a Cede, Dependency, Alliance, Confederation, Cooperation, Demand or Sanction')
    if (!['obligatory', 'optional'].includes(s.class ?? 'obligatory')) return fail('a term is obligatory or optional') }
  else if (!KINDS.includes(s.kind) || s.kind === 'Sanction') return fail('a term is a Dependency, Alliance, Confederation, Cooperation or Merger (a Sanction is imposed, not negotiated)')
  if (['Demand', 'Sanction'].includes(s.kind) && !(s.axes ?? []).length) return fail(`a ${s.kind} needs at least one axis`)
  if (s.kind === 'Alliance' && s.tier === 'Coalition' && !(isCountry(ctx, s.against) && ![by, other].includes(s.against))) return fail('a Coalition needs a goal: a third Country it is against')
  if (s.kind === 'Cede') { const from = s.recipient === by ? other : by
    if (![by, other].includes(s.recipient)) return fail('the recipient of a cession must be a party')
    if (ctx.state.world.provinces[s.province]?.owner !== from) return fail('the province must belong to the other party of the cession') }
  if (s.kind === 'Alliance' && !ALLIANCE_TIERS.includes(s.tier)) return fail('unknown alliance tier')
  if (!(s.axes ?? []).every(g => ctx.ruleset.axes?.[g.axis] && !ctx.ruleset.axes[g.axis].postAlpha)) return fail('unknown or post-alpha axis')
  if (s.kind === 'Alliance' && s.tier === 'Guarantee' && ![by, other].includes(s.guarantor)) return fail('the guarantor must be a party')
  if (s.kind === 'Dependency' && ![by, other].includes(s.overlord)) return fail('overlord must be a party')
  if (s.kind === 'Merger') {
    if (![by, other].includes(s.senior)) return fail('the senior must be a party')
    if ((s.axes ?? []).length) return fail('a Merger carries no axes')
    const m = mergerCheck(ctx, s.senior, s.senior === by ? other : by); if (!m.ok) return { ok: false, reasons: m.reasons } }
  const i = chainIndex(s)
  if (i >= 0) { const hi = tableOf(n).map(t => t.spec).find(x => chainIndex(x) >= i); if (hi) return fail(hi.tier === s.tier ? 'the same Alliance link is already on the table' : `covered by ${hi.tier}, which is already on the table`) }
  if (tableOf(n).some(t => sameTerm(t.spec, s) && (t.by === by || !['Demand', 'Sanction'].includes(s.kind)))) return fail('an identical term is on the table')
  return { ok: true } }

/** The peace terms in the shape `peaceEvaluation` and `enactPeace` read: {cede: [{province, from, to}], treaties: [Proposal view]}. */
export function peaceTerms(n, terms) {
  const cede = [], treaties = []
  for (const t of terms) { if (t.spec.kind === 'Cede') cede.push({ province: t.spec.province, from: otherOf(n, t.spec.recipient), to: t.spec.recipient }); else treaties.push(asProposal(n, t)) }
  return { cede, treaties } }
const obligatory = n => tableOf(n).filter(t => classOf(t) === 'obligatory')
/** The deal as `me` would sign it: every obligatory term, `me`'s own optional terms, and the other side's optional terms that `me` names (`named` null = all of them). */
const dealOf = (n, me, named) => tableOf(n).filter(t => classOf(t) === 'obligatory' || t.by === me || !named || named.has(t.id))

/** Satisfaction of `country` with the table. Treaty session: the mean treaty stance over the terms (same functions as `ratify`), 0 for an empty table.
 *  Peace session: the side's `peace_evaluation` of the OBLIGATORY terms of both stacks (optional terms are accepted one by one and do not move it). */
export function satisfaction(ctx, n, country) {
  const other = otherOf(n, country)
  if (isInternal(n)) return ctx.derive.war.internalSatisfaction(n.war, country, internalTerms(tableOf(n)))
  if (isPeace(n)) return ctx.derive.war.peaceEvaluation(country, other, peaceTerms(n, obligatory(n)))
  const ps = tableOf(n).map(t => asProposal(n, t)); if (!ps.length) return 0
  const modifier = party => 1 + ctx.T('treaty.rep') * reputation(ctx, party, other)
  return ps.reduce((s, p) => s + stance(country, p, ctx, { selfInterest: party => treatyValue(ctx, party, p), modifier }), 0) / ps.length }

/** `c` with those bound to fight beside it (Defensive or Standing Offensive allies, Confederation members), without `other`. */
export const blocOf = (ctx, c, other) => [c, ...new Set((ctx.state.diplomacy?.treaties ?? []).filter(t => t.status === 'active' && (t.kind === 'Confederation' || (t.kind === 'Alliance' && ['Defensive', 'StandingOffensive'].includes(t.tier))) && t.parties?.includes(c))
  .flatMap(t => t.parties).filter(x => x !== c && x !== other))]
/** The stronger of two Countries by the Leverage readouts, each against the other's whole bloc: the one that wins more of the four categories (each compared one by one, never summed); null on a tie. */
export function strongerParty(ctx, x, y) {
  const lx = leverage(ctx, x, blocOf(ctx, y, x)), ly = leverage(ctx, y, blocOf(ctx, x, y)), wins = (p, q) => CATS.filter(c => p[c] > q[c]).length, a = wins(lx, ly), b = wins(ly, lx)
  return a > b ? x : b > a ? y : null }
/** Would the `war` Veto holders of `country` refuse to let it sign off this Peace Conference as it stands? The same gate the engine applies to the `acceptTerms` order; false where there is no polity module (a test ctx). */
export function vetoedByWar(ctx, n, country, terms) {
  if (!ctx.registry || !ctx.module?.('polity')?.gateHolders) return false
  return gate(ctx, { id: `ai-sign-${n.id}`, type: 'acceptTerms', actor: { kind: 'government', country }, params: { id: n.id, terms } }).blocked }
export const hooks = { stronger: (ctx, x, y) => strongerParty(ctx, x, y), vetoed: (ctx, n, country, terms) => vetoedByWar(ctx, n, country, terms) }        // a test can stand in for the Leverage readout and the Veto gate

/** Close a session by a withdrawal of `by` (a choice, or an automatic walk-out). The stronger party leaves a mark. */
export function withdraw(ctx, n, by, reason) {
  const other = otherOf(n, by), turn = ctx.state.meta.turn
  n.state = 'withdrawn'; n.closedBy = by; n.closed = turn; n.reason = reason; n.mark = 0
  if (!isInternal(n) && hooks.stronger(ctx, n.a, n.b) === by) { n.mark = negKey(ctx, 'neg.withdrawMark'); addReputation(ctx, other, by, -n.mark, 'withdrawal') } }      // the other side's belief about the withdrawer falls; it decays with the stack

export function enact(ctx, p) {
  if (p.kind === 'Merger') return executeMerger(ctx, { senior: p.senior, lesser: lesserOf(p) })
  const spec = { kind: p.kind, tier: p.tier, axes: p.axes, cooperation: p.cooperation, from: p.from, to: p.to, guarantor: p.guarantor, overlord: p.overlord, subject: p.subject, against: p.against, grantor: p.grantor, duration: p.duration }
  if (p.kind === 'Sanction') Object.assign(spec, { imposers: [p.from], target: p.to })
  if (p.kind === 'Alliance' && p.tier === 'Guarantee') spec.parties = [p.guarantor, p.guarantor === p.from ? p.to : p.from]
  return installTreaty(ctx, spec) }
function conclude(ctx, n) {
  const result = [], terms = [...tableOf(n)].sort((x, y) => (x.spec.kind === 'Merger') - (y.spec.kind === 'Merger'))                    // a Merger last: it can end the other terms' parties
  for (const t of terms) {
    const p = { ...asProposal(n, t), accepted: true }, r = ratify(ctx, p), r2 = r.ok ? ratify(ctx, { ...p, from: p.to, to: p.from }) : r
    if (!r2.ok) { result.push({ term: t.id, installed: false, reason: r2.reason }); continue }
    enact(ctx, p); result.push({ term: t.id, installed: true }) }
  n.state = 'concluded'; n.closed = ctx.state.meta.turn; n.result = result }
export const STALE_CEDE = 'the province no longer belongs to the ceding side'
/** A concluded Peace Conference: the obligatory terms and the optional terms their recipient accepted are installed (treaties here, cessions and the end of the war by `services.war.enactPeace`); no treaty Veto ratification, as for the one-shot proposal.
 *  Cession re-check (2026-12-03): a Cede whose province no longer belongs to the ceding side is struck with its reason, the rest is installed. */
function concludePeace(ctx, n) {
  const w = warOf(ctx, n), P = ctx.state.world.provinces, chosen = tableOf(n).filter(t => classOf(t) === 'obligatory' || n.optIn?.[t.id])
  const stale = t => t.spec.kind === 'Cede' && P[t.spec.province]?.owner !== otherOf(n, t.spec.recipient), taken = chosen.filter(t => !stale(t))
  const result = tableOf(n).map(t => (taken.includes(t) ? { term: t.id, installed: true } : { term: t.id, installed: false, reason: chosen.includes(t) ? STALE_CEDE : 'optional term not accepted' }))
  for (const t of taken) if (t.spec.kind !== 'Cede') enact(ctx, asProposal(n, t))
  ctx.services.war.enactPeace(w, { cede: peaceTerms(n, taken).cede, treaties: [] })
  n.state = 'concluded'; n.closed = ctx.state.meta.turn; n.result = result }
/** A concluded conference of an internal war: the Concessions become law and the bloc stands down, or secedes. */
function concludeInternal(ctx, n) {
  const { struck } = ctx.services.war.enactInternalPeace(warOf(ctx, n), internalTerms(tableOf(n)))
  n.result = tableOf(n).map(t => (struck.includes(t.spec.kind) ? { term: t.id, installed: false, reason: 'the rebels hold no province to secede with' } : { term: t.id, installed: true }))
  n.state = 'concluded'; n.closed = ctx.state.meta.turn }
/** AI recipients decide each optional term on its own: accepted when their `peace_evaluation` of the obligatory terms plus that term still approves. */
function aiOptIn(ctx, n) {
  n.optIn ??= {}
  for (const t of tableOf(n).filter(x => classOf(x) === 'optional')) { const r = otherOf(n, t.by)
    if (ctx.state.countries[r].isPlayer) continue
    n.optIn[t.id] = approves(ctx.derive.war.peaceEvaluation(r, t.by, peaceTerms(n, [...obligatory(n), t])), ctx) } }

/** An AI Country's one-shot offer to the player, put on the pair's treaty table instead (ai_diplomacy kb, Rule 13). False when the table cannot take it: it then stays a proposal. */
export function offerToPlayer(ctx, from, params) {
  const to = params.to, turn = ctx.state.meta.turn
  if (!isCountry(ctx, to) || !ctx.state.countries[to].isPlayer || ctx.state.countries[from]?.isPlayer || params.amend) return false
  let n = Object.values(NEG(ctx)).find(x => x.state === 'open' && !isPeace(x) && [x.a, x.b].includes(from) && [x.a, x.b].includes(to))
  const table = n ?? { kind: 'treaty', a: from, b: to, terms: { a: [], b: [] } }, spec = pickSpec(params, from, false)
  if (tableOf(table).some(t => sameTerm(t.spec, spec))) return true
  if (!checkTerm(ctx, table, from, spec).ok) return false
  if (!n) { const id = ctx.nextId('ng'), walk = ctx.T('stance.approve') - negKey(ctx, 'neg.walkoutGap')
    n = NEG(ctx)[id] = { id, ...table, state: 'open', opened: turn, accepted: { a: false, b: false }, walkout: { a: walk, b: walk } } }
  const side = sideOf(n, from); n.terms[side].push({ id: ctx.nextId('nt'), by: from, spec, turn }); n.accepted = { a: false, b: false }; n.accepted[side] = true
  ctx.bump(); return true }

/** An AI's own talk with a player who has neither signed nor added anything lapses, without a mark, so that it does not hold the AI's one talk for ever. */
const lapsed = (ctx, n) => !isPeace(n) && !ctx.state.countries[n.a]?.isPlayer && ctx.state.countries[n.b]?.isPlayer && !n.accepted.b && !n.terms.b.length && n.terms.a.length > 0
  && ctx.state.meta.turn - Math.max(...n.terms.a.map(t => t.turn ?? n.opened)) >= (ctx.ruleset?.tuning?.['neg.offerPatience']?.value ?? 6)

/** Step 7, before the proposals: walk-outs, AI sign-off, conclusion. Closed sessions: the last KEEP_CLOSED stay.
 *  In a Peace Conference an AI side signs off only when its satisfaction approves AND the `war` Veto holders of its Government would not refuse the deal it would sign (the optional terms it accepted included). */
export function resolveNegotiations(ctx) {
  const all = NEG(ctx), turn = ctx.state.meta.turn
  for (const n of Object.values(all).filter(x => x.state === 'open')) {
    const sides = isInternal(n) ? [n.a] : [n.a, n.b]                                                  // a rebel bloc ends with its war (checked below)
    if (!sides.every(c => isCountry(ctx, c) && !ctx.state.countries[c].mergedInto)) { n.state = 'withdrawn'; n.closedBy = null; n.closed = turn; n.reason = 'a party no longer exists'; n.mark = 0; continue }
    if (isPeace(n)) { const w = warOf(ctx, n); if (!w || w.ended || !w.active) { n.state = 'withdrawn'; n.closedBy = null; n.closed = turn; n.reason = 'the war has ended'; n.mark = 0; continue } }
    if (lapsed(ctx, n)) { n.state = 'withdrawn'; n.closedBy = n.a; n.closed = turn; n.reason = 'the offer lapsed'; n.mark = 0; continue }
    const sat = { a: satisfaction(ctx, n, n.a), b: satisfaction(ctx, n, n.b) }, low = ['a', 'b'].find(s => !ctx.state.countries[n[s]]?.isPlayer && sat[s] < n.walkout[s])          // a player side never walks out by itself
    if (low) { withdraw(ctx, n, n[low], 'walkout'); continue }
    if (isPeace(n) && !isInternal(n)) aiOptIn(ctx, n)
    for (const s of ['a', 'b']) { const c = n[s]; if (ctx.state.countries[c]?.isPlayer || !canSign(n) || sat[s] < ctx.T('stance.approve')) continue
      if (isPeace(n) && ctx.state.countries[c] && hooks.vetoed(ctx, n, c, tableOf(n).filter(t => t.by !== c && classOf(t) === 'optional' && n.optIn?.[t.id]).map(t => t.id))) continue          // the war Veto holders refuse: no sign-off this turn
      n.accepted[s] = true }
    if (n.accepted.a && n.accepted.b && canSign(n)) (isInternal(n) ? concludeInternal : isPeace(n) ? concludePeace : conclude)(ctx, n) }
  const closed = Object.values(all).filter(x => x.state !== 'open')
  for (const n of closed.slice(0, Math.max(0, closed.length - KEEP_CLOSED))) delete all[n.id] }                                  // insertion order = id order: the oldest go first

/** A session as the UI reads it; `viewer` (a party) adds the meter of the other side (exact in alpha, stamp 'live').
 *  `whitePeace` (a Peace Conference only, derived, never stored): no obligatory term and no accepted optional term on the table now (open), or nothing installed (concluded); a withdrawn conference is no peace at all. */
export function negotiationReadout(ctx, id, viewer) {
  const n = NEG(ctx)[id]; if (!n) return null
  const open = n.state === 'open', sat = open ? { a: satisfaction(ctx, n, n.a), b: satisfaction(ctx, n, n.b) } : null, me = viewer ? sideOf(n, viewer) : null, them = me === 'a' ? 'b' : 'a'
  const taken = !isPeace(n) ? null : open ? tableOf(n).filter(t => classOf(t) === 'obligatory' || n.optIn?.[t.id]).length : (n.result ?? []).filter(r => r.installed).length
  return { id: n.id, kind: n.kind ?? 'treaty', war: n.war ?? null, internal: isInternal(n), a: n.a, b: n.b, state: n.state, opened: n.opened, closed: n.closed, closedBy: n.closedBy, mark: n.mark, result: n.result, optIn: n.optIn ?? {},
    whitePeace: isPeace(n) && n.state !== 'withdrawn' && taken === 0,
    terms: tableOf(n).map(t => ({ id: t.id, by: t.by, spec: t.spec })), accepted: n.accepted, satisfaction: sat, walkout: n.walkout,
    meter: open && me ? { other: n[them], satisfaction: sat[them], walkout: n.walkout[them], accepted: n.accepted[them], stamp: 'live' } : null } }
export const negotiationsOf = (ctx, country) => Object.values(NEG(ctx)).filter(n => [n.a, n.b].includes(country)).map(n => negotiationReadout(ctx, n.id, country))

export function registerNegotiationActions(reg) {
  const base = { module: 'diplomacy', class: 'event', gateDomain: () => null, defaultVisibility: 'public', costs: () => [] }
  const mine = (ctx, a) => { const n = NEG(ctx)[a.params?.id]; return n && n.state === 'open' && [n.a, n.b].includes(a.actor.country) ? n : null }
  const peaceOf = (ctx, a) => { const n = mine(ctx, a); return n && isPeace(n) ? n : null }
  // In a Peace Conference an edit signs nobody off (signing off is the Veto-gated decision); in a treaty session the editor signs off on the table as it now stands. Every acceptance of an optional term is cleared either way.
  const signOff = (n, me) => { n.accepted = { a: false, b: false }; n.optIn = {}; if (!isPeace(n) && canSign(n)) n.accepted[sideOf(n, me)] = true }
  const fresh = (ctx, a, w, extra = {}) => ({ id: ctx.nextId('ng'), a: a.actor.country, b: w, state: 'open', opened: ctx.state.meta.turn, terms: { a: [], b: [] }, accepted: { a: false, b: false }, walkout: { a: ctx.T('stance.approve') - negKey(ctx, 'neg.walkoutGap'), b: ctx.T('stance.approve') - negKey(ctx, 'neg.walkoutGap') }, ...extra })
  const openTreatyOf = (ctx, x, y) => Object.values(NEG(ctx)).some(n => n.state === 'open' && !isPeace(n) && [n.a, n.b].includes(x) && [n.a, n.b].includes(y))
  const openPeaceOf = (ctx, war) => Object.values(NEG(ctx)).some(n => n.state === 'open' && isPeace(n) && n.war === war)
  reg.register({ ...base, id: 'openNegotiation',
    validate: (ctx, a) => { const w = a.params?.with, me = a.actor.country
      if (!isCountry(ctx, w) || w === me) return fail('unknown or self counterpart')
      if (openTreatyOf(ctx, me, w)) return fail('a negotiation with this Country is already open')
      return { ok: true } },
    apply: (ctx, a) => { if (openTreatyOf(ctx, a.actor.country, a.params.with)) return                      // step-2 guard: validity was judged against the start-of-turn state
      const n = fresh(ctx, a, a.params.with, { kind: 'treaty' }); NEG(ctx)[n.id] = n } })
  // The Peace Conference: a session opened for an active war. Opening only sets a table and decides nothing, so it is NOT gated (2026-12-03); the `war` Veto gates signing off (`acceptTerms`).
  reg.register({ ...base, id: 'openPeaceConference',
    validate: (ctx, a) => { const w = ctx.state.war.wars.find(x => x.id === a.params?.war), me = a.actor.country
      if (!w || !w.active || w.ended || ![w.a, w.b].includes(me) || !isCountry(ctx, w.a) || !(w.internal ? ctx.state.war.blocs?.[w.b]?.status === 'active' : isCountry(ctx, w.b))) return fail('no such active war of yours')
      if (openPeaceOf(ctx, w.id)) return fail('a Peace Conference for this war is already open')
      return { ok: true } },
    apply: (ctx, a) => { const w = ctx.state.war.wars.find(x => x.id === a.params.war); if (openPeaceOf(ctx, w.id)) return                            // step-2 guard (two opens planned in one turn make one session)
      const n = fresh(ctx, a, w.a === a.actor.country ? w.b : w.a, { kind: 'peace', war: w.id, optIn: {}, ...(w.internal ? { internal: true } : {}) }); NEG(ctx)[n.id] = n } })
  reg.register({ ...base, id: 'putTerm',
    validate: (ctx, a) => { const n = mine(ctx, a); return n ? checkTerm(ctx, n, a.actor.country, pickSpec(a.params.term, a.actor.country, isPeace(n))) : fail('no such open negotiation of yours') },
    apply: (ctx, a) => { const n = mine(ctx, a), me = a.actor.country, spec = pickSpec(a.params.term, me, isPeace(n)), i = chainIndex(spec)
      if (i >= 0) for (const s of ['a', 'b']) n.terms[s] = n.terms[s].filter(t => !(chainIndex(t.spec) >= 0 && chainIndex(t.spec) < i))                  // a higher link replaces the lower ones
      n.terms[sideOf(n, me)].push({ id: ctx.nextId('nt'), by: me, spec, turn: ctx.state.meta.turn }); signOff(n, me) } })
  reg.register({ ...base, id: 'removeTerm',
    validate: (ctx, a) => { const n = mine(ctx, a); return n ? (n.terms[sideOf(n, a.actor.country)].some(t => t.id === a.params.termId) ? { ok: true } : fail('no such term of yours on the table')) : fail('no such open negotiation of yours') },
    apply: (ctx, a) => { const n = mine(ctx, a), me = a.actor.country, s = sideOf(n, me); n.terms[s] = n.terms[s].filter(t => t.id !== a.params.termId); signOff(n, me) } })
  // acceptTerms {id, terms?}: signs off on the table; in a Peace Conference `terms` names the optional terms of the OTHER side that are accepted (omitted = all of them).
  // In a Peace Conference this is the decision that ends the war, so the `war` Veto domain of the signing Country's Government gates it; the Veto holders judge the deal as it would stand:
  // ending the war relieves their cells (`neg.peace.relief`), a province the signer cedes costs the cells of the Region it lies in (`neg.peace.cede` x the ceded share of the Region's provinces).
  reg.register({ ...base, id: 'acceptTerms',
    gateDomain: (ctx, a) => (peaceOf(ctx, a) ? 'war' : null),
    impact: (ctx, a, key) => { const n = peaceOf(ctx, a), c = ctx.state.polity?.cells?.[key]; if (!n || !c) return { cost: 0, relief: 0 }
      const me = a.actor.country, named = Array.isArray(a.params.terms) ? new Set(a.params.terms) : null
      if (isInternal(n)) { const i = ctx.derive.war.internalPeaceImpact(n.war, internalTerms(tableOf(n)), key, negKey(ctx, 'neg.peace.cede')); return { cost: i.cost, relief: Math.min(1, negKey(ctx, 'neg.peace.relief') + i.relief) } }
      const given = new Set(peaceTerms(n, dealOf(n, me, named)).cede.filter(x => x.from === me).map(x => x.province)), provs = ctx.derive.worldmap.regionProvinces(c.region)
      const share = provs.length ? provs.filter(p => given.has(p)).length / provs.length : 0
      return { cost: Math.min(1, negKey(ctx, 'neg.peace.cede') * share), relief: negKey(ctx, 'neg.peace.relief') } },
    validate: (ctx, a) => { const n = mine(ctx, a); return n ? (canSign(n) ? { ok: true } : fail('the table is empty')) : fail('no such open negotiation of yours') },
    apply: (ctx, a) => { const n = mine(ctx, a), me = a.actor.country; n.accepted[sideOf(n, me)] = true
      if (isPeace(n)) { n.optIn ??= {}; const named = Array.isArray(a.params.terms) ? new Set(a.params.terms) : null
        for (const t of tableOf(n)) if (t.by !== me && classOf(t) === 'optional') n.optIn[t.id] = named ? named.has(t.id) : true } } })
  reg.register({ ...base, id: 'withdrawNegotiation',
    validate: (ctx, a) => (mine(ctx, a) ? { ok: true } : fail('no such open negotiation of yours')),
    apply: (ctx, a) => withdraw(ctx, mine(ctx, a), a.actor.country, 'withdrawn') })
}
