// nations/needs.js — Nations' read of the delivered cultural need (kb nations__kb.md: Sympathy's base term and the titular Identity bonus; spec nations__spec.md). (spec decision), proposed 2026-12-12.
// Both read `cell.target` / `cell.delivered` for Identity/Autonomy, written by Economics' non-material channel (economics/nonmaterial.js). With the channel off (`nonmat.target` 0) there is no target and both are 0.
import { titularOf } from './core.js'
export const NEEDS_DEFAULTS = { 'titular.identity': 0 }                                   // placeholder (numbers pass); 0 = no bonus
const TK = (ctx, k) => ctx.ruleset?.tuning?.[k]?.value ?? NEEDS_DEFAULTS[k]
const clamp01 = x => Math.min(1, Math.max(0, x))

/** Share of a cell's Identity/Autonomy need that was delivered this turn (0..1); null when the cell has no such target. */
export function identityMet(ctx, key) {
  const c = ctx.state.polity.cells[key], t = c?.target?.identity_autonomy ?? 0
  return t > ctx.T('eps.need') ? clamp01((c.delivered?.identity_autonomy ?? 0) / t) : null }

/** Population-weighted mean of identityMet over the Nation's cells in the Country; null when none of them has a target. This is how well the Country serves the Nation's cultural need. */
export function needSatisfaction(ctx, nation, country) {
  let w = 0, s = 0
  for (const [k, c] of Object.entries(ctx.state.polity.cells)) {
    if (c.nation !== nation || ctx.derive.worldmap.regionOwner(c.region) !== country) continue
    const m = identityMet(ctx, k); if (m === null) continue
    w += c.population; s += c.population * m }
  return w > 0 ? s / w : null }

/** Identity+ of a titular declaration (kb: only while the cultural need is actually met): taken off the Identity/Autonomy shortfall of a titular Nation's cell, `titular.identity` × the share delivered. */
export function titularIdentityEase(ctx, key) {
  const k = TK(ctx, 'titular.identity'); if (!k) return 0
  const c = ctx.state.polity.cells[key], country = c && ctx.derive.worldmap.regionOwner(c.region)
  if (!country || !titularOf(ctx, country).includes(c.nation)) return 0
  return k * (identityMet(ctx, key) ?? 0) }
