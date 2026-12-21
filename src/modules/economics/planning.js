// economics/planning.js — planning posture (central planning <-> market) and lending between trade zones (economics kb). All numbers are placeholders.
import * as D from './derive.js'
const sum = a => a.reduce((s, x) => s + x, 0), clamp01 = x => Math.min(1, Math.max(0, x))
export const PLAN_DEFAULTS = { 'planning.waste': 0.02, 'credit.spread': 0.01, 'credit.spreadInfra': 4, 'credit.debasement': 0.2 }
export const planKey = (ctx, k) => ctx.ruleset?.tuning?.[k]?.value ?? PLAN_DEFAULTS[k]
const TIER_PRIORITY = { subsistence: 3, comfort: 1, luxury: 0.3 }

// ---- planning posture
export const postureOf = (ctx, country) => clamp01(ctx.state.admin.governments[country]?.planningPosture ?? 0)
/** Planner's priority of every good: its consumption tier, carried back through the recipes to the inputs (highest wins). */
export function tierPriorities(ctx) {
  const out = {}; for (const [tier, items] of Object.entries(ctx.ruleset.consumption)) for (const it of items) for (const g of it.any) out[g] = Math.max(out[g] ?? 0, TIER_PRIORITY[tier] ?? 0)
  for (let changed = true; changed;) { changed = false
    for (const [g, def] of Object.entries(ctx.ruleset.goods)) for (const inp of def.recipe?.inputs ?? []) for (const a of inp.any) if ((out[g] ?? 0) > (out[a] ?? 0)) { out[a] = out[g]; changed = true } }
  return out }
/** Labour weights of one pool's recipes: the market's value weights blended with the plan (priority x quantity needed) by the posture. Both sides are shares, so they blend evenly. */
export function blendWeights(ctx, country, goods, market, need, military) {
  const p = postureOf(ctx, country); if (!(p > 0)) return market
  const set = ctx.state.admin.governments[country].planningPriorities ?? {}, base = tierPriorities(ctx)
  const plan = goods.map(g => (set[g] ?? Math.max(base[g] ?? 0.1, military?.[g] ? 3 : 0)) * (need[g] ?? 0))
  const tm = sum(market) || 1, tp = sum(plan) || 1
  return market.map((w, i) => (1 - p) * w / tm + p * plan[i] / tp) }
/** Central planning wastes labour: output per run falls with the posture. */
export const planEfficiency = (ctx, country) => 1 - planKey(ctx, 'planning.waste') * postureOf(ctx, country)

// ---- lending between zones
const rate = (ctx, S, Dm) => (Dm <= 0 ? 0 : S <= 0 ? Infinity : ctx.T('credit.r0') * (Dm / S) ** ctx.T('credit.eta'))
/** Coins are valued by metal between issuers: how much of `into`'s coin one unit of `from`'s is worth (1 when neither has minted). */
export const fineness = (ctx, country) => ctx.state.economy.coinage?.issuers?.[country]?.fineness ?? 1
export const exchangeRate = (ctx, from, into) => fineness(ctx, from) / fineness(ctx, into)
/** Rate spread a loan must beat to cross the edge: smaller with better trade infrastructure at the weaker hub, larger across a restricted border; null = closed. */
export function spreadOf(ctx, a, b) {                                       // a lends, b borrows
  const owner = z => ctx.state.world.provinces[z]?.owner ?? null, open = owner(a) === owner(b) ? 1 : ctx.derive.diplomacy?.borderOpenness?.(owner(a), owner(b)) ?? 1
  if (!(open > 0)) return null
  const infra = Math.min(ctx.state.economy.tradeInfra[a] ?? 0, ctx.state.economy.tradeInfra[b] ?? 0)
  return planKey(ctx, 'credit.spread') * (1 + planKey(ctx, 'credit.spreadInfra') * (1 - clamp01(infra / 100))) / open
    + planKey(ctx, 'credit.debasement') * Math.max(0, 1 - exchangeRate(ctx, owner(b), owner(a))) }      // trade infrastructure is on a 0-100 scale
/** Moves lending supply along zone edges until the rate gap equals the spread. `books[z] = {lenders: [{k, s}], demand}`; mutates the lender lists. */
export function crossZoneLending(ctx, books) {
  const supply = z => sum(books[z].lenders.map(l => l.s))
  for (const [a, b] of D.zoneEdges(ctx)) { if (!books[a] || !books[b]) continue
    const [lo, hi] = rate(ctx, supply(a), books[a].demand) <= rate(ctx, supply(b), books[b].demand) ? [a, b] : [b, a]
    const spread = spreadOf(ctx, lo, hi); if (spread === null) continue
    const S = supply(lo), H = supply(hi), gap = x => rate(ctx, H + x, books[hi].demand) - rate(ctx, S - x, books[lo].demand) - spread
    if (!(S > 1e-9) || !(gap(0) > 0)) continue
    let min = 0, max = S; for (let i = 0; i < 40; i++) { const mid = (min + max) / 2; if (gap(mid) > 0) min = mid; else max = mid }
    const share = min / S; for (const l of books[lo].lenders) { const moved = l.s * share; if (!(moved > 1e-9)) continue; l.s -= moved; books[hi].lenders.push({ k: l.k, s: moved }) } } }

export function registerPlanningActions(reg) {
  reg.register({ id: 'setPlanningPosture', module: 'economics', class: 'dial', gateDomain: () => null, defaultVisibility: 'covert', costs: () => [],
    validate: (ctx, a) => { const p = a.params ?? {}, no = r => ({ ok: false, reasons: [r] })
      if (a.actor?.kind !== 'government' || !ctx.state.admin.governments[a.actor.country]) return no('a Government act')
      if (!(p.posture >= 0 && p.posture <= 1)) return no('the posture must be in [0, 1]')
      return Object.entries(p.priorities ?? {}).every(([g, v]) => ctx.ruleset.goods[g] && v >= 0) ? { ok: true } : no('priorities must name goods with weights of 0 or more') },
    apply: (ctx, a) => { const g = ctx.state.admin.governments[a.actor.country]; g.planningPosture = a.params.posture; if (a.params.priorities) g.planningPriorities = { ...a.params.priorities } } })
}
