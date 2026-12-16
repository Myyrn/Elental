// diplomacy/merger.js — Merger as a Treaty kind (countries__kb, Country Lifecycle, settled 2026-11-29; spec: countries__spec.md, Country Lifecycle). WRITTEN, NOT YET RUN.
// A Merger is proposed and answered like any treaty (`proposeTreaty {to, kind: 'Merger', senior}` / `answerProposal`); it needs the senior's high Leverage over the lesser and the strategic benefits the lesser gives the senior,
// and no Dependency that forbids the lesser its sovereignty. It is not an enduring treaty: on ratification (step 7) `executeMerger` runs once and leaves a record with status 'executed'. Regions re-derive at step 8.
// ALPHA FORMS (spec decisions, proposed, awaiting OK; numbers pass): the Leverage Categories are never summed, so each is compared with its OWN threshold and a count of categories is required; the strategic benefit is three readouts, again a count.
// The thirteen `merger.*` keys fall back to MERGER_DEFAULTS until they are in the tuning file.
import { D, treatiesOf, partiesOf, isCountry, sum } from './common.js'
import { leverage, armyMen } from './readouts.js'
import { lawChangeCost } from '../polity/remaining.js'
import { imposeLoss } from '../polity/behaviour.js'
export const MERGER_DEFAULTS = { 'merger.lev.economic': 100, 'merger.lev.diplomatic': 0.5, 'merger.lev.military': 20, 'merger.lev.cultural': 0.6, 'merger.lev.categories': 3,
  'merger.strat.contiguity': 0.3, 'merger.strat.population': 0.2, 'merger.strat.military': 0.2, 'merger.strat.terms': 2,
  'merger.gain': 1, 'merger.loss': 1, 'merger.pressure': 1.5, 'merger.cellLoss': 0.5 }
export const mergerKey = (ctx, k) => ctx.ruleset?.tuning?.[k]?.value ?? MERGER_DEFAULTS[k]
export const SOVEREIGNTY_AXES = ['ForeignPolicy']                                   // an axis whose grant leaves the lesser without a sovereign foreign policy
const LEV = ['economic', 'diplomatic', 'military', 'cultural'], STRAT = ['contiguity', 'population', 'military']
/** The lesser party of a Merger proposal or record: the one that is not the senior. */
export const lesserOf = p => (p.senior === p.from ? p.to : p.from)
const provincesOf = (ctx, c) => Object.keys(ctx.state.world.provinces).filter(p => ctx.state.world.provinces[p].owner === c).sort()
const peopleOf = (ctx, c) => sum(Object.values(ctx.state.polity.cells).filter(x => ctx.derive.worldmap.regionOwner(x.region) === c).map(x => x.population))

/** What the lesser gives the senior: the share of its provinces that border the senior's, its people and its men relative to the senior's. Derived, nothing stored. */
export function strategic(ctx, senior, lesser) {
  const mine = provincesOf(ctx, lesser), P = ctx.state.world.provinces, touching = mine.filter(p => ctx.derive.worldmap.neighbors(p).some(q => P[q]?.owner === senior)).length
  return { contiguity: mine.length ? touching / mine.length : 0, population: peopleOf(ctx, lesser) / (peopleOf(ctx, senior) || 1), military: armyMen(ctx, lesser) / Math.max(1, armyMen(ctx, senior)) } }
/** Active Dependency treaties that leave the lesser without a sovereign foreign policy (subject = lesser, ForeignPolicy ceded, overlord other than the senior). Any other Dependency is ignored by a Merger. */
export const forbiddenBy = (ctx, senior, lesser) => treatiesOf(ctx).filter(t => t.kind === 'Dependency' && t.subject === lesser && t.overlord !== senior && (t.axes ?? []).some(g => SOVEREIGNTY_AXES.includes(g.axis)))

/** The readout and the check in one: {senior, lesser, leverage, levMet, strategic, stratMet, forbiddenBy: ids, ok, reasons}. */
export function mergerReadout(ctx, senior, lesser) {
  const base = { senior, lesser, leverage: null, levMet: 0, strategic: null, stratMet: 0, forbiddenBy: [] }
  if (!isCountry(ctx, senior) || !isCountry(ctx, lesser)) return { ...base, ok: false, reasons: ['unknown Country'] }
  if (senior === lesser) return { ...base, ok: false, reasons: ['a Country cannot merge with itself'] }
  const lev = leverage(ctx, senior, lesser), str = strategic(ctx, senior, lesser), forb = forbiddenBy(ctx, senior, lesser).map(t => t.id)
  const levMet = LEV.filter(c => lev[c] >= mergerKey(ctx, `merger.lev.${c}`)).length, stratMet = STRAT.filter(t => str[t] >= mergerKey(ctx, `merger.strat.${t}`)).length, reasons = []
  for (const c of [senior, lesser]) if (ctx.state.countries[c].mergedInto) reasons.push(`${c} has already been merged`)
  if (!provincesOf(ctx, lesser).length) reasons.push('the lesser Country owns no province')
  if (levMet < mergerKey(ctx, 'merger.lev.categories')) reasons.push(`not enough Leverage over the lesser Country (${levMet} of 4 categories at their threshold, ${mergerKey(ctx, 'merger.lev.categories')} needed)`)
  if (stratMet < mergerKey(ctx, 'merger.strat.terms')) reasons.push(`not enough strategic benefit from the lesser Country (${stratMet} of 3 readouts at their threshold, ${mergerKey(ctx, 'merger.strat.terms')} needed)`)
  if (forb.length) reasons.push(`a Dependency forbids the lesser Country its sovereignty (${forb.join(', ')})`)
  return { ...base, leverage: lev, levMet, strategic: str, stratMet, forbiddenBy: forb, ok: !reasons.length, reasons } }
export const mergerCheck = (ctx, senior, lesser) => { const r = mergerReadout(ctx, senior, lesser); return { ok: r.ok, reasons: r.reasons } }

/** The Government's self-interest in `treatyValue`: the senior gains with its strategic benefits, the lesser loses its state and is pressed by the senior's Leverage. */
export function mergerTreatyValue(ctx, party, p) {
  const r = mergerReadout(ctx, p.senior, lesserOf(p))
  return party === p.senior ? mergerKey(ctx, 'merger.gain') * r.stratMet / STRAT.length : -mergerKey(ctx, 'merger.loss') + mergerKey(ctx, 'merger.pressure') * r.levMet / LEV.length }
/** The cost the recipient's cells carry when the recipient is the lesser (read by `ratifyTreaty`'s impact); the senior's cells carry none. */
export const mergerCellCost = (ctx, p, recipient) => (recipient === lesserOf(p) ? mergerKey(ctx, 'merger.cellLoss') : 0)

/** The absorbed Government's debts (`state.economy.obligations`, debtor id `gov:<lesser>`) pass to the senior (`gov:<senior>`), the creditor cells unchanged. A record the senior already owes the same creditor absorbs the incoming one
 *  (principal and arrears add up; no duplicate pair). Returns the ids of the records that moved or were absorbed. */
export function rekeyGovernmentDebts(ctx, senior, lesser) {
  const obl = ctx.state.economy?.obligations ?? [], from = `gov:${lesser}`, to = `gov:${senior}`, moved = []
  for (const o of obl.filter(x => x.debtor === from)) {
    const same = obl.find(x => x !== o && x.debtor === to && x.creditor === o.creditor)
    if (same) { same.principal += o.principal; same.arrears = (same.arrears ?? 0) + (o.arrears ?? 0); obl.splice(obl.indexOf(o), 1) } else o.debtor = to
    moved.push(o.id) }
  return moved }

/** Execute a ratified Merger, once. The senior S takes everything of the lesser L; see the spec for the list. Returns the record pushed to `state.diplomacy.treaties` (status 'executed'). */
export function executeMerger(ctx, { senior: S, lesser: L }) {
  const st = ctx.state, W = st.war, P = st.world.provinces, turn = st.meta.turn, remap = x => (x === L ? S : x)
  const rec = { id: ctx.nextId('tr'), kind: 'Merger', senior: S, lesser: L, parties: [S, L], status: 'executed', since: turn, axes: [], inherited: { wars: [], treaties: [], ended: [], debts: [] } }
  // The lesser's cells come under the senior's law: what that takes from them is an ordinary entitlement loss (read before the change of owner).
  if (ctx.derive.polity) for (const k of Object.keys(st.polity.cells).sort()) if (ctx.derive.worldmap.regionOwner(st.polity.cells[k].region) === L) {
    const cost = lawChangeCost(ctx, k, L, S); if (cost > 0) imposeLoss(ctx, k, cost, { id: `merger.${turn}.${L}`, params: {} }) }
  for (const R of Object.values(D(ctx).recognition)) R.recognizers = [...new Set(R.recognizers.map(remap))]                          // recognitions the lesser gave are the senior's
  for (const b of Object.values(W.blocs ?? {})) if ((b.country === L || b.country === S) && D(ctx).recognition[b.id]) D(ctx).recognition[b.id].recognizers = D(ctx).recognition[b.id].recognizers.filter(x => x !== S)
  for (const p of provincesOf(ctx, L)) P[p].owner = S                                                                              // Regions re-derive at step 8
  for (const [p, o] of Object.entries(W.occupations)) { if (o.occupier === L) o.occupier = S; if (o.occupier === S && P[p]?.owner === S) delete W.occupations[p] }
  for (const a of Object.values(W.armies)) if (a.owner === L) a.owner = S
  for (const b of Object.values(W.blocs ?? {})) if (b.country === L) b.country = S
  for (const w of W.wars) {                                                                                                      // open wars (internal ones too) pass to the senior
    if (w.ended || ![w.a, w.b].includes(L)) continue
    const other = w.a === L ? w.b : w.a, dup = other !== S && W.wars.some(x => x !== w && !x.ended && [x.a, x.b].includes(S) && [x.a, x.b].includes(other) && !!x.internal === !!w.internal)
    if (other === S || dup) { w.active = false; w.ended = turn; w.result = other === S ? 'merged' : 'merged-duplicate'; continue }
    if (w.a === L) w.a = S; else w.b = S
    rec.inherited.wars.push(w.id) }
  const end = t => { t.status = 'ended'; t.endedBy = 'merger'; t.endedTurn = turn; rec.inherited.ended.push(t.id) }
  const key = t => (t.tier === 'Guarantee' ? t.parties.join('>') : [...t.parties].sort().join('|'))
  for (const t of D(ctx).treaties) {
    if (t.status !== 'active' || !partiesOf(t).includes(L)) continue
    if (t.kind === 'Dependency') { end(t); continue }                                                                              // ignored: no breach, no CB (a forbidding one blocked the Merger earlier)
    if (t.kind === 'Sanction') { t.imposers = [...new Set(t.imposers.map(remap))]; if (t.target === L) t.target = S; if (t.imposers.includes(t.target)) end(t); else rec.inherited.treaties.push(t.id); continue }
    if (t.parties.includes(S)) { end(t); continue }                                                                                // a treaty between the two ends
    t.parties = t.parties.map(remap); for (const k of ['guarantor', 'against']) if (t[k] === L) t[k] = S
    if (D(ctx).treaties.some(u => u !== t && u.status === 'active' && u.kind === t.kind && u.tier === t.tier && u.parties && key(u) === key(t))) end(t); else rec.inherited.treaties.push(t.id) }   // a duplicate of one the senior has ends
  D(ctx).claims = (D(ctx).claims ?? []).map(c => ({ ...c, holder: remap(c.holder), target: remap(c.target) })).filter(c => c.holder !== c.target)
  D(ctx).cbs = (D(ctx).cbs ?? []).map(c => ({ ...c, holder: remap(c.holder), target: remap(c.target) })).filter(c => c.holder !== c.target)
  for (const x of D(ctx).proposals) if (x.status === 'pending' && [x.from, x.to].includes(L)) { x.status = 'rejected'; x.reason = 'merged' }
  const gS = st.admin.governments[S], gL = st.admin.governments[L]
  if (gS && gL) { gS.ledger = (gS.ledger ?? 0) + (gL.ledger ?? 0); gL.ledger = 0; for (const [g, q] of Object.entries(gL.inventory ?? {})) (gS.inventory ??= {})[g] = (gS.inventory[g] ?? 0) + q; gL.inventory = {}; gL.borrowRequest = 0 }
  rec.inherited.debts = rekeyGovernmentDebts(ctx, S, L)                                                                            // the absorbed Government's debts become the senior's (debt service no longer drops them)
  st.commitments = (st.commitments ?? []).filter(c => !(c.actor?.kind === 'government' && c.actor.country === L))                // the absorbed Government's standing commitments lapse with it
  const cS = st.countries[S], cL = st.countries[L]
  cS.titularNations = [...new Set([...(cS.titularNations ?? []), ...(cL.titularNations ?? [])])]                                   // the titular sets unite
  cL.titularNationsBefore = cL.titularNations ?? []; cL.titularNations = []; cL.mergedInto = S; cL.mergedTurn = turn               // the emptied record stays
  D(ctx).treaties.push(rec); ctx.bump(); return rec }
