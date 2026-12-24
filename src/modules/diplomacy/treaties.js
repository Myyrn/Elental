// diplomacy/treaties.js — proposals, ratification (Administration skeleton under the hood), installation, axis hooks, war chain, recognition.
import { ownerTradeFactor } from './border.js'
import { goodwill, coalitionRejection } from './relations.js'
import { stance, approves } from '../../kernel/stance.js'
import { D, KINDS, ALLIANCE_TIERS, NON_AGGRESSION, treatiesOf, partiesOf, isCountry, countryIds, sum } from './common.js'
import { reputation, addReputation, grantCB, grantsOver, axisGrants, applyOverreach, bestCBRank, externallyRecognised, activeCBs, treatyTier, greatPowerBacked } from './readouts.js'
import { mergerTreatyValue, mergerCheck, executeMerger, lesserOf } from './merger.js'
const W = ctx => ctx.state.war

// ---- axis hooks (data in ruleset.axes; code here). Inert-by-design axes are listed in the module Status: Succession/CommonRuler (post-alpha). Fortification: `dismantle` in `installTreaty`, `ban` in `fortificationBanned` (read by war `buildFortress`). LaborMigrationBan: read by worldmap/migration.js.
export const militaryCap = (ctx, country) => Math.min(Infinity, ...grantsOver(ctx, country, 'MilitaryCap').map(g => g.terms.maxMen ?? Infinity))
/** A Fortification grant in `ban` mode over `country` forbids new fortresses in the named Regions (all of the Country's when it names none). */
export const fortificationBanned = (ctx, country, region) => grantsOver(ctx, country, 'Fortification').some(g => g.terms?.mode === 'ban' && (!g.terms.regions?.length || g.terms.regions.includes(region)))
export const titularForced = (ctx, country) => grantsOver(ctx, country, 'CultureLanguageSovereignty').map(g => g.grantee)                 // grantees who force the titular Nation; Countries reads it
export const laborMigrationBanned = (ctx, a, b) => axisGrants(ctx).some(g => g.axis === 'LaborMigrationBan' && ((g.grantor === a && g.grantee === b) || (g.grantor === b && g.grantee === a)))
/** Trade edge factor for a good between two zone hubs: ResourceExportBan (single good) and TradeAccess embargo vs a third party drive throughput_cap to 0. */
export function tradeFactor(ctx, za, zb, good) { const P = ctx.state.world.provinces; return ownerTradeFactor(ctx, P[za]?.owner, P[zb]?.owner, good) }          // the owner-level rule (border.js)
/** Veto the grantee holds over named Rights/Duties domains of the grantor (DomainVeto axis; replaces Countries' government_form). Exercised by the grantee Government's stance. */
export function foreignVetoes(ctx, a, domain) {
  const country = a.actor.country ?? ctx.derive.worldmap.regionOwner(ctx.state.polity.cells[a.actor.key]?.region)
  return [...new Set(grantsOver(ctx, country, 'DomainVeto').filter(g => (g.terms.domains ?? []).includes(domain) && g.grantee !== country && isCountry(ctx, g.grantee) && reputation(ctx, g.grantee, country) < ctx.T('veto.repMin')).map(g => g.grantee))] }

// ---- ratification: government stance (material self-interest x relationship history) + cells holding the treaty Veto (same consent machinery as any gated action)
const sharedEnemies = (ctx, a, b) => countryIds(ctx).filter(c => c !== a && c !== b && W(ctx).wars.some(w => w.active && !w.ended && [w.a, w.b].includes(c) && [w.a, w.b].includes(a)) && W(ctx).wars.some(w => w.active && !w.ended && [w.a, w.b].includes(c) && [w.a, w.b].includes(b))).length
export function treatyValue(ctx, party, p) {
  const T = ctx.T, other = p.from === party ? p.to : p.from, n = (p.axes ?? []).length, enemy = T('treaty.enemy') * Math.min(1, sharedEnemies(ctx, party, other))
  switch (p.kind) {
    case 'Alliance': { if (p.tier === 'Guarantee') return (p.guarantor === party ? -T('treaty.guaranteeBurden') : T('treaty.guaranteeBenefit')) + enemy
      if (p.tier === 'BenevolentNeutrality') return T('treaty.bn') + enemy
      return T('treaty.pact') - T('treaty.pactBurden') + enemy - T('treaty.axisBurden') * n }
    case 'Dependency': return p.overlord === party ? T('treaty.axisGain') * n : T('treaty.depBenefit') - T('treaty.axisBurden') * n
    case 'Confederation': return T('treaty.conf') + enemy - T('treaty.axisBurden') * n * T('treaty.confAxisShare')
    case 'Cooperation': return T('treaty.coop') * Math.max(1, (p.cooperation ?? []).length)
    case 'MilitaryAccess': return p.grantor === party ? enemy - (ctx.ruleset?.tuning?.['treaty.access.burden']?.value ?? 0.05) : (ctx.ruleset?.tuning?.['treaty.access.benefit']?.value ?? 0.2)
    case 'Demand': return p.to === party ? -T('treaty.axisBurden') * Math.max(1, n) : T('treaty.axisGain') * Math.max(1, n)         // a Demand: the target grants the axes, the demander gains them
    case 'Merger': return mergerTreatyValue(ctx, party, p)                                                           // the senior gains with the strategic benefits; the lesser loses its state, pressed by Leverage (merger.js)
    default: return 0 } }
const treatyStanceFns = (ctx, p) => ({ selfInterest: party => treatyValue(ctx, party, p) + goodwill(ctx, party, p.from === party ? p.to : p.from), modifier: party => 1 + ctx.T('treaty.rep') * reputation(ctx, party, p.from === party ? p.to : p.from) })
export function ratify(ctx, p) {
  if (p.kind === 'Merger') { const m = mergerCheck(ctx, p.senior, lesserOf(p)); if (!m.ok) return { ok: false, reason: `merger conditions no longer hold: ${m.reasons[0]}` } }      // checked again at ratification
  const parties = [p.from, p.to].filter(x => isCountry(ctx, x))
  for (const party of parties) for (const g of grantsOver(ctx, party, 'ForeignPolicy'))                                 // ForeignPolicy: the party cannot ratify without the grantee's consent
    if (![p.from, p.to].includes(g.grantee) && isCountry(ctx, g.grantee) && reputation(ctx, g.grantee, party) < ctx.T('veto.repMin')) return { ok: false, reason: `ForeignPolicy consent withheld by ${g.grantee}` }
  if (!isCountry(ctx, p.to)) return { ok: true }                                                                       // a rebel bloc accepts a Guarantee / grant: no Veto holders, no government to consult
  if (!p.accepted && !ctx.state.countries[p.to].isPlayer) {                                                             // AI Government decides at once; a player's recipient answers with answerProposal
    if (!approves(stance(p.to, p, ctx, treatyStanceFns(ctx, p)), ctx)) return { ok: false, reason: 'government declined' } }
  const holders = ctx.module('polity').gateHolders(ctx, { kind: 'government', country: p.to }, 'treaty'), a = { id: p.id, type: 'ratifyTreaty', actor: { kind: 'government', country: p.to }, params: p }
  const refusers = holders.filter(c => !approves(stance(c, a, ctx, ctx.module('polity').stanceFns(ctx, 'ratifyTreaty')), ctx)); if (refusers.length) return { ok: false, reason: 'treaty Veto holders refused', holders: refusers }
  return { ok: true } }

/** A Fortification Demand in `dismantle` mode takes down the target's fortresses in the named Regions (or everywhere). Ban-new-construction is read by war `buildFortress` through `fortificationBanned`. */
function dismantleForts(ctx, t) {
  for (const g of t.axes ?? []) { if (g.axis !== 'Fortification' || g.terms?.mode !== 'dismantle') continue
    const mine = new Set(Object.entries(ctx.state.world.provinces).filter(([id, p]) => p.owner === t.to && (!g.terms.regions?.length || g.terms.regions.includes(ctx.state.world.regionSnapshot?.assignment?.[id]))).map(([id]) => id))
    for (const [key, e] of Object.entries(ctx.state.world.edges)) if (e.fortress && key.split(/[~|]/).some(p => mine.has(p))) e.fortress = false } }
/** One ladder alliance and one copy of a Cooperation per pair (kb diplomacy): an identical treaty is returned as it stands (both sides
 *  offering at once signs once); another ladder tier replaces the old one. Guarantees are directed and Coalitions plural, so both are left alone. */
const LADDER = ['BenevolentNeutrality', 'Defensive', 'StandingOffensive']
function supersede(ctx, t) {
  const ladder = t.kind === 'Alliance' && LADDER.includes(t.tier); if (!ladder && t.kind !== 'Cooperation') return null
  const pair = x => [...x.parties].sort().join('|'), terms = x => JSON.stringify([x.tier ?? null, x.cooperation ?? null, x.axes ?? []])
  const held = (D(ctx).treaties ?? []).filter(o => o.status === 'active' && o.kind === t.kind && pair(o) === pair(t) && (!ladder || LADDER.includes(o.tier)))
  const twin = held.find(o => terms(o) === terms(t)); if (twin) return twin
  if (ladder) for (const o of held) o.status = 'replaced'
  return null }

export function installTreaty(ctx, spec) {
  const t = { id: ctx.nextId('tr'), status: 'active', since: ctx.state.meta.turn, axes: [], ...structuredClone(spec) }
  if (t.kind === 'Dependency' && !t.subject) t.subject = t.parties?.[1]
  if (t.duration > 0) t.expires = t.since + t.duration                                                                // agreements with a duration lapse (tradeActs.js expireTradeActs)
  if (t.kind !== 'Sanction' && t.kind !== 'Dependency') t.parties ??= [spec.from, spec.to]
  if (t.kind === 'Demand') dismantleForts(ctx, t)
  if (t.kind === 'Sanction') t.imposers ??= [t.from], t.target ??= t.to
  if (t.kind === 'Sanction') t.backed ??= greatPowerBacked(ctx, t.imposers)
  const same = supersede(ctx, t); if (same) return same
  D(ctx).treaties.push(t); if (t.kind === 'Alliance' && t.tier === 'Guarantee') joinGuaranteedWars(ctx, t)
  ctx.bump(); return t }

export function resolveProposals(ctx) {
  const keep = []
  for (const p of D(ctx).proposals) {
    if (p.status !== 'pending') continue
    if (isCountry(ctx, p.to) && ctx.state.countries[p.to].isPlayer && !p.accepted) { if (ctx.state.meta.turn - p.turn < ctx.T('treaty.proposalTTL')) keep.push(p); continue }   // waits for the player's answer
    const r = ratify(ctx, p)
    if (r.ok) { const spec = { kind: p.kind, tier: p.tier, axes: p.axes, cooperation: p.cooperation, stripsCB: p.stripsCB, from: p.from, to: p.to, guarantor: p.guarantor, overlord: p.overlord, grantor: p.grantor, subject: p.subject, against: p.against, duration: p.duration }
      if (p.kind === 'Merger') executeMerger(ctx, { senior: p.senior, lesser: lesserOf(p) })                           // not an enduring treaty: executes once and leaves a record (merger.js)
      else { if (p.kind === 'Alliance' && p.tier === 'Guarantee') spec.parties = [p.guarantor, p.guarantor === p.from ? p.to : p.from]
        if (p.amend) { const old = D(ctx).treaties.find(t => t.id === p.amend); if (old) old.status = 'replaced' }
        installTreaty(ctx, spec) } }
    else { coalitionRejection(ctx, p); p.status = 'rejected'; p.reason = r.reason; ctx.state.diplomacy.rejected = [...(ctx.state.diplomacy.rejected ?? []).slice(-19), { id: p.id, turn: ctx.state.meta.turn, reason: r.reason }] } }
  D(ctx).proposals = keep }                                                                                           // ratified/rejected proposals leave the list (`diplomacy.rejected` keeps the last reasons)

/** Breaking a treaty is a broken promise: Reputational Leverage with every other party (and observers close to them) plus an event-based CB held by the wronged party. */
export function denounce(ctx, t, by) {
  t.status = 'broken'; if (t.kind === 'Sanction') { t.imposers = t.imposers.filter(i => i !== by); t.status = t.imposers.length ? 'active' : 'ended'; return }   // lifting a Sanction is no breach
  t.breach = { by, tier: t.kind === 'Dependency' ? 'Sovereignty' : 'Rights', turn: ctx.state.meta.turn, remedied: true }
  const wronged = partiesOf(t).filter(x => x !== by && isCountry(ctx, x)), tier = t.breach.tier
  for (const w of wronged) { grantCB(ctx, w, by, tier, 'broken-treaty', ctx.T('cb.mag.break')); for (const o of countryIds(ctx)) if (o !== by) addReputation(ctx, o, by, -ctx.T('rep.break') * (o === w ? 1 : (treatyTier(ctx, o, w) ? ctx.T('rep.breakClose') : 0)), 'broken-promise') }
  ctx.bump() }

// ---- war chain: propagation through the treaty graph only (no global tension metric)
export function warChain(ctx, war) {
  const stripped = treatiesOf(ctx).some(t => t.kind === 'Sanction' && t.target === war.a && t.stripsCB), recognisedCB = !stripped && activeCBs(ctx, war.a, war.b).some(c => c.recognised !== false)     // an externally recognised cause; no CB at all is no cause
  const side = { a: new Set([war.a]), b: new Set([war.b]) }
  const joins = (s, who, enemy, isAttacker) => treatiesOf(ctx).filter(t => t.kind === 'Alliance' && t.parties.includes(who)).flatMap(t => {
    const other = t.parties.find(x => x !== who); if (!isCountry(ctx, other)) return []
    if (t.tier === 'Guarantee') return t.parties[1] === who ? [t.parties[0]] : []                                         // guarantor defends the guaranteed, no reciprocal duty
    if (t.tier === 'Defensive') return isAttacker ? (recognisedCB ? [other] : []) : [other]                              // defenders always; the attacker's Defensive allies need an externally recognised cause
    if (t.tier === 'StandingOffensive') return [other]
    if (t.tier === 'Coalition') return isAttacker && t.against === enemy ? [other] : []
    return [] })
  for (const k of ['a', 'b']) { const queue = [...side[k]]; while (queue.length) { const who = queue.shift()
    for (const j of joins(side, who, k === 'a' ? war.b : war.a, k === 'a')) if (!side.a.has(j) && !side.b.has(j) && j !== (k === 'a' ? war.b : war.a)) { side[k].add(j); queue.push(j) } } }
  return { attackers: [...side.a], defenders: [...side.b] } }
export function joinWars(ctx, war) {
  const { attackers, defenders } = warChain(ctx, war), made = []
  for (const x of attackers) for (const y of defenders) {
    if ((x === war.a && y === war.b) || warForbiddenPair(ctx, x, y) || W(ctx).wars.some(w => !w.ended && [w.a, w.b].includes(x) && [w.a, w.b].includes(y))) continue
    const id = ctx.nextId('w'); W(ctx).wars.push({ id, a: x, b: y, active: false, startedTurn: ctx.state.meta.turn, chained: true, chainedFrom: war.id }); made.push(id)
    ctx.schedule({ dueTurnOffset: 1, dueStep: 4, kind: 'war.hostilitiesBegin', payload: { war: id } }) }
  return made }
const warForbiddenPair = (ctx, a, b) => treatiesOf(ctx).some(t => (t.kind === 'Confederation' || (t.kind === 'Alliance' && NON_AGGRESSION.includes(t.tier))) && t.parties.includes(a) && t.parties.includes(b))
export function warDeclared(ctx, { war }) {
  const w = W(ctx).wars.find(x => x.id === war); if (!w || w.internal) return
  w.overreach = applyOverreach(ctx, w); joinWars(ctx, w) }

// ---- recognition route (Countries kb): foreign Countries decide whether to recognise a rebel bloc. Backing a secession bid is CB-generating against the Country losing territory.
export const recognizersOf = (ctx, blocId) => D(ctx).recognition[blocId]?.recognizers ?? []
export function recognize(ctx, blocId, by) {
  const bloc = W(ctx).blocs[blocId], R = (D(ctx).recognition[blocId] ??= { recognizers: [] }); if (!R.recognizers.includes(by)) R.recognizers.push(by)
  grantCB(ctx, bloc.country, by, 'Sovereignty', 'recognized-rebels', ctx.T('cb.mag.recognize'))                         // Rule 8
  addReputation(ctx, bloc.country, by, -ctx.T('rep.recognize'), 'recognized-rebels') }
export function joinGuaranteedWars(ctx, t) {                                                                                // a guarantor of a rebel bloc enters the bloc's war against the parent
  const [guarantor, guaranteed] = t.parties, bloc = W(ctx).blocs?.[guaranteed]; if (!bloc || bloc.status !== 'active') return
  const iw = W(ctx).wars.find(w => w.internal && w.b === guaranteed && w.active); if (!iw || W(ctx).wars.some(w => !w.ended && w.chainedFrom === iw.id && w.a === guarantor)) return
  const id = ctx.nextId('w'); W(ctx).wars.push({ id, a: guarantor, b: bloc.country, active: true, startedTurn: ctx.state.meta.turn, chained: true, chainedFrom: iw.id }) }
export function onBlocEnded(ctx, blocId) {                                                                                  // the cause is resolved: chained wars end with it
  for (const w of W(ctx).wars) if (w.chained && !w.ended && W(ctx).wars.find(x => x.id === w.chainedFrom)?.b === blocId) { w.active = false; w.ended = ctx.state.meta.turn; w.result = 'cause-resolved' }
  for (const t of D(ctx).treaties) if (t.status === 'active' && partiesOf(t).includes(blocId)) t.status = 'ended' }                  // treaties still naming the bloc end with it (seceded blocs were re-keyed first)
export function onFormation(ctx, blocId, countryId) {                                                                       // Formation by secession: the bloc's treaties, recognition and grants pass to the new Country
  const rk = (ctx.state.diplomacy.rekeyed ??= {}); rk[blocId] = countryId
  for (const t of D(ctx).treaties) { for (const k of ['parties', 'imposers']) if (t[k]) t[k] = t[k].map(x => (x === blocId ? countryId : x)); for (const k of ['overlord', 'subject', 'target', 'against']) if (t[k] === blocId) t[k] = countryId }
  const R = D(ctx).recognition[blocId]; if (R) { D(ctx).recognition[countryId] = R; delete D(ctx).recognition[blocId] }
  for (const r of R?.recognizers ?? []) addReputation(ctx, r, countryId, ctx.T('recog.standing'), 'recognized-state')
  for (const g of D(ctx).grants) if (g.to === blocId) g.to = countryId }

/** A dissolved Country leaves every agreement (quietly: nobody broke a promise), proposal, claim and CB. */
export function dissolveCountry(ctx, id) {
  const d = D(ctx)
  for (const t of d.treaties) { if (t.status !== 'active') continue
    if (t.kind === 'Sanction' && t.target !== id && t.imposers.includes(id) && t.imposers.length > 1) t.imposers = t.imposers.filter(x => x !== id)
    else if (partiesOf(t).includes(id)) t.status = 'ended' }
  d.proposals = d.proposals.filter(p => p.from !== id && p.to !== id)
  d.cbs = d.cbs.filter(x => x.holder !== id && x.target !== id); d.claims = d.claims.filter(x => x.holder !== id && x.target !== id)
  for (const R of Object.values(d.recognition)) R.recognizers = R.recognizers.filter(x => x !== id) }

/** The best offer a Country other than `overlord` currently holds out to `subject`, valued as `subject` values it: pending proposals and terms on open treaty tables. 0 without one. */
export function rivalOffer(ctx, subject, overlord) {
  const OFFERS = ['Dependency', 'Alliance', 'Confederation', 'Cooperation'], seen = []
  for (const p of D(ctx).proposals) if (p.status === 'pending' && p.to === subject && p.from !== overlord) seen.push(p)
  for (const n of Object.values(D(ctx).negotiations ?? {})) { if (n.state !== 'open' || n.kind === 'peace' || (n.a !== subject && n.b !== subject)) continue
    const side = n.a === subject ? 'b' : 'a'; if (n[side] === overlord) continue
    for (const t of n.terms[side]) seen.push({ ...t.spec, from: n[side], to: subject, subject: t.spec.overlord ? (t.spec.overlord === n[side] ? subject : n[side]) : undefined }) }
  return seen.filter(p => OFFERS.includes(p.kind) && isCountry(ctx, p.from)).reduce((best, p) => Math.max(best, treatyValue(ctx, subject, p)), 0) }

/** Why a foreign Country may recognise a bloc now (kb countries__kb.md, International recognition route): 'independence' | 'refused' | null. Read from live state only. */
export function recognitionRoute(ctx, blocId) {
  const b = W(ctx).blocs?.[blocId]; if (!b || b.status !== 'active') return null
  if (b.goal === 'independence') return 'independence'
  const w = W(ctx).wars.find(x => x.internal && x.b === blocId)
  const walked = Object.values(D(ctx).negotiations ?? {}).some(n => n.war === w?.id && n.state === 'withdrawn' && n.closedBy === b.country)
  const waited = ctx.state.meta.turn - b.formed >= (ctx.ruleset.tuning?.['recog.unaddressed']?.value ?? 3)
  return w?.lastProposal?.accepted === false || walked || waited ? 'refused' : null }
