// polity/transfer.js — pro-rata stock transfer between two cells (Mobility, Demotion; same rule as migration / Region split).
// Moves a fraction of the source's population, wealth, extensive records (labour, labourCommitted, hoard) and identified obligations.
// The arriving cohort's grievance blends into the target, population-weighted. Nothing is created or destroyed.
import { RECORDS } from './cellstate.js'
export function transferCohort(ctx, from, to, frac) {
  frac = Math.min(1, Math.max(0, frac)); if (frac === 0 || from.population <= 0) return 0
  const moved = from.population * frac, popAfter = to.population + moved
  for (const need of new Set([...Object.keys(from.grievance ?? {}), ...Object.keys(to.grievance ?? {})]))
    to.grievance[need] = ((to.grievance[need] ?? 0) * to.population + (from.grievance?.[need] ?? 0) * moved) / popAfter
  for (const rec of RECORDS) { from[rec] ??= {}; to[rec] ??= {}
    for (const k of Object.keys(from[rec])) { const q = from[rec][k] * frac; from[rec][k] -= q; to[rec][k] = (to[rec][k] ?? 0) + q } }
  const w = from.wealth * frac; from.wealth -= w; to.wealth += w
  from.population -= moved; to.population = popAfter
  splitObligations(ctx, from.key, to.key, frac)
  return moved
}
const IDENT = new Set(['id', 'principal', 'arrears'])
/** The smallest debt worth a record of its own (economics kb Credit); 0 turns the rule off. */
export const minRecord = ctx => ctx.ruleset?.tuning?.['debt.minRecord']?.value ?? 0.01
/** Same terms = every field but the id and the two amounts (debtor, creditor, rate, …) is equal. */
const sameTerms = (a, b) => { const ka = Object.keys(a).filter(k => !IDENT.has(k)), kb = Object.keys(b).filter(k => !IDENT.has(k)); return ka.length === kb.length && ka.every(k => a[k] === b[k] || JSON.stringify(a[k]) === JSON.stringify(b[k])) }
/** Debts follow the cohort (no anonymous debts): each obligation naming the source is split pro rata into a record naming the target.
 *  A share that would make a cell its own creditor is extinguished. **A share joins an existing record with the same terms** (debtor, creditor, rate, … equal; that record must not name the source)
 *  instead of becoming a new one. A share below `debt.minRecord` that finds no record to join stays with the source's record (unless the whole cell moves), so gradual migration does not
 *  scatter a loan into dust. */
export function splitObligations(ctx, fromKey, toKey, frac) {
  const obs = ctx.state.economy.obligations, added = [], min = minRecord(ctx), X = ctx.debtIndex?.obs === obs ? ctx.debtIndex : null
  for (const o of X ? (X.byCell.get(fromKey) ?? []).slice() : obs.slice()) {
    if (o.debtor !== fromKey && o.creditor !== fromKey) continue
    const part = { ...o, id: `${o.id}~${toKey}`, principal: o.principal * frac, arrears: (o.arrears ?? 0) * frac }
    if (o.debtor === fromKey) part.debtor = toKey
    if (o.creditor === fromKey) part.creditor = toKey
    const leave = () => { o.principal -= part.principal; o.arrears = (o.arrears ?? 0) - part.arrears }
    if (part.debtor === part.creditor) { leave(); continue }
    const fits = x => x !== o && x.debtor === part.debtor && x.creditor === part.creditor && x.debtor !== fromKey && x.creditor !== fromKey && sameTerms(x, part)
    const twin = X ? X.byPair.get(pairOf(part))?.find(fits) : obs.find(fits) ?? added.find(fits)
    if (!twin && frac < 1 && part.principal + part.arrears < min) continue
    leave()
    if (twin) { twin.principal += part.principal; twin.arrears = (twin.arrears ?? 0) + part.arrears } else { added.push(part); if (X) indexDebt(X, part) } }
  for (const p of added) obs.push(p)      // not push(...added): a long list overflows the argument stack
}
const pairOf = o => `${o.debtor}\n${o.creditor}`
const listIn = (m, k) => { let l = m.get(k); if (!l) m.set(k, l = []); return l }
function indexDebt(X, o) { listIn(X.byCell, o.debtor).push(o); if (o.creditor !== o.debtor) listIn(X.byCell, o.creditor).push(o); listIn(X.byPair, pairOf(o)).push(o) }
/** Runs `fn` with the debts indexed by cell and by (debtor, creditor), in list order, so a batch of cohort moves does not rescan every debt. Inside `fn` only
 *  `splitObligations` may add, remove or re-address records. Same result as without the index. */
export function withDebtIndex(ctx, fn) {
  const obs = ctx.state.economy?.obligations; if (!obs || ctx.debtIndex) return fn()
  const X = { obs, byCell: new Map(), byPair: new Map() }; for (const o of obs) indexDebt(X, o)
  ctx.debtIndex = X
  try { return fn() } finally { ctx.debtIndex = null } }
export const opinionModDecay = { kind: 'exp', rateKey: 'opinion.modDecay' }
