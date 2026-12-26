// polity/reforms.js — Government actions on the Ledger and on cells: direct intervention, debt forgiveness, the two Labor Profile channels, border policy
// (kb internal_politics / administration). All numbers are placeholders.
import { cellsOfCountry } from '../worldmap/regions.js'
import { parseCellKey } from '../../kernel/ids.js'
import { addOpinionMod } from './cellstate.js'
const sum = a => a.reduce((s, x) => s + x, 0), clamp01 = x => Math.min(1, Math.max(0, x))
export const REFORM_DEFAULTS = { 'gift.opinion': 0.2, 'forgive.opinion': 0.3, 'reform.grievance': 0.5, 'reform.costPerHead': 1, 'reform.maxShift': 0.1, 'persuade.standingPop': 10 }
export const reformKey = (ctx, k) => ctx.ruleset?.tuning?.[k]?.value ?? REFORM_DEFAULTS[k]
const cells = ctx => ctx.state.polity.cells
const countryCells = (ctx, country) => cellsOfCountry(ctx, country).map(([k]) => k).sort()
/** Cells of the Country inside `{cell}` or `{region}`. */
export const targetCells = (ctx, country, p) => countryCells(ctx, country).filter(k => (p.cell ? k === p.cell : p.region ? parseCellKey(k).region === p.region : false))
const reformCells = (ctx, country, p) => countryCells(ctx, country).filter(k => { const x = parseCellKey(k); return x.nation === p.nation && (!p.estate || x.estate === p.estate) })
const opinion = (ctx, c, id, value) => addOpinionMod(c, { id: `${id}.${ctx.state.meta.turn}`, value, decay: { kind: 'exp', rateKey: 'opinion.modDecay' }, turn: ctx.state.meta.turn, source: 'government' })
/** Shifts a Profile: `pool` gains `shift` of the weight, the others shrink to match (weights keep their total). */
export function shiftProfile(profile, pool, shift) {
  const total = sum(Object.values(profile)) || 1, have = (profile[pool] ?? 0) / total, next = clamp01(have + shift), scale = have < 1 ? (1 - next) / (1 - have) : 0
  for (const p of Object.keys(profile)) profile[p] = p === pool ? next * total : profile[p] * scale
  if (!(pool in profile)) profile[pool] = next * total
  return next - have }

/** Step 5: standing Persuasion spends its amount from the Ledger every turn for a small, decaying rise in Opinion on the chosen Estate's cells (all cells when none is named). */
export function standingPersuasion(ctx) {
  for (const [country, g] of Object.entries(ctx.state.admin?.governments ?? {})) { const s = g.standingPersuasion; if (!s) continue
    const ks = countryCells(ctx, country).filter(k => !s.estate || parseCellKey(k).estate === s.estate), pop = sum(ks.map(k => cells(ctx)[k].population)), paid = Math.min(s.amount, Math.max(0, g.ledger ?? 0))
    if (!(paid > 0 && pop > 0)) continue
    g.ledger -= paid
    const value = Math.min(0.1, paid * reformKey(ctx, 'persuade.standingPop') / pop); for (const k of ks) opinion(ctx, cells(ctx)[k], 'standing', value) } }

export function registerReformActions(reg) {
  const govOf = (ctx, a) => (a.actor?.kind === 'government' ? ctx.state.admin.governments[a.actor.country] ?? null : null), no = r => ({ ok: false, reasons: [r] })
  const add = (id, cls, domain, validate, apply) => reg.register({ id, module: 'polity', class: cls, gateDomain: () => domain, defaultVisibility: 'public', costs: () => [], validate, apply })

  add('grantWealth', 'event', null, (ctx, a) => { const g = govOf(ctx, a), p = a.params ?? {}
    if (!g) return no('a Government act'); if (!(p.amount > 0)) return no('the amount must be above 0')
    if (!targetCells(ctx, a.actor.country, p).length) return no('name a cell or Region of the Country')
    return (g.ledger ?? 0) >= p.amount ? { ok: true } : no('not enough in the Ledger') },
  (ctx, a) => { const g = govOf(ctx, a), ks = targetCells(ctx, a.actor.country, a.params), pop = sum(ks.map(k => cells(ctx)[k].population)); if (!(pop > 0) || g.ledger < a.params.amount) return
    g.ledger -= a.params.amount
    for (const k of ks) { const c = cells(ctx)[k], share = a.params.amount * c.population / pop; opinion(ctx, c, 'gift', reformKey(ctx, 'gift.opinion') * clamp01(share / Math.max(1, c.salesValue ?? 0))); c.wealth += share } })

  add('forgiveDebts', 'event', 'market', (ctx, a) => { const g = govOf(ctx, a); if (!g) return no('a Government act')
    const ks = new Set(targetCells(ctx, a.actor.country, a.params ?? {}))
    return (ctx.state.economy.obligations ?? []).some(o => ks.has(o.debtor)) ? { ok: true } : no('no debts there') },
  (ctx, a) => { const ks = new Set(targetCells(ctx, a.actor.country, a.params)), e = ctx.state.economy, lost = {}
    e.obligations = e.obligations.filter(o => { if (!ks.has(o.debtor)) return true; lost[o.creditor] = (lost[o.creditor] ?? 0) + o.principal + (o.arrears ?? 0); return false })
    for (const [k, v] of Object.entries(lost)) { const c = cells(ctx)[k]; if (c) opinion(ctx, c, 'forgiven', -reformKey(ctx, 'forgive.opinion') * clamp01(v / Math.max(1, c.wealth + v))) } })   // the creditors pay, not the Ledger

  const profileCheck = (ctx, a) => { const p = a.params ?? {}
    if (!govOf(ctx, a)) return 'a Government act'; if (!ctx.ruleset.pools[p.pool]) return 'unknown pool'
    return reformCells(ctx, a.actor.country, p).length ? null : 'no cells of that Nation and Estate in the Country' }
  add('structuralReform', 'event', 'administration', (ctx, a) => { const bad = profileCheck(ctx, a); if (bad) return no(bad)
    return a.params.shift > 0 && a.params.shift <= 1 ? { ok: true } : no('the shift must be in (0, 1]') },
  (ctx, a) => { for (const k of reformCells(ctx, a.actor.country, a.params)) { const c = cells(ctx)[k], moved = shiftProfile(c.laborProfile ??= {}, a.params.pool, a.params.shift)
    ;(c.grievance ??= {}).fairness = clamp01((c.grievance.fairness ?? 0) + reformKey(ctx, 'reform.grievance') * Math.abs(moved)) } })       // imposed: the grievance comes at once

  add('fundIncentive', 'event', null, (ctx, a) => { const bad = profileCheck(ctx, a); if (bad) return no(bad)
    if (!(a.params.amount > 0)) return no('the amount must be above 0')
    return (govOf(ctx, a).ledger ?? 0) >= a.params.amount ? { ok: true } : no('not enough in the Ledger') },
  (ctx, a) => { const g = govOf(ctx, a), ks = reformCells(ctx, a.actor.country, a.params), pop = sum(ks.map(k => cells(ctx)[k].population)); if (!(pop > 0) || g.ledger < a.params.amount) return
    g.ledger -= a.params.amount
    const shift = Math.min(reformKey(ctx, 'reform.maxShift'), a.params.amount / (pop * reformKey(ctx, 'reform.costPerHead')))
    for (const k of ks) { const c = cells(ctx)[k]; shiftProfile(c.laborProfile ??= {}, a.params.pool, shift); c.wealth += a.params.amount * c.population / pop } })   // the money is spent among them

  add('setStandingPersuasion', 'dial', null, (ctx, a) => (!govOf(ctx, a) ? no('a Government act') : a.params?.amount >= 0 ? { ok: true } : no('the amount must be 0 or more')),
  (ctx, a) => { const g = govOf(ctx, a); if (a.params.amount > 0) g.standingPersuasion = { amount: a.params.amount, ...(a.params.estate ? { estate: a.params.estate } : {}) }; else delete g.standingPersuasion })

  add('setBorderPolicy', 'dial', 'market', (ctx, a) => (!govOf(ctx, a) ? no('a Government act') : a.params?.openness >= 0 && a.params.openness <= 1 ? { ok: true } : no('openness must be in [0, 1]')),
  (ctx, a) => { govOf(ctx, a).borderPolicy = a.params.openness })
}
