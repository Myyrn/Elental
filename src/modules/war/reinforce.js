// war/reinforce.js — Reinforcement (kb war__kb.md: Reinforcement, proposed 2026-11-11; spec war__spec.md). A Contingent regains lost strength, up to what it mustered, while its army's supply path is unbroken.
// Lost men are replaced from the origin cell's own free Army labour (it becomes committed again: the cell pays); nothing is created from nowhere. Same Contingent, same detachment, no re-sort.
// OFF while `war.reinforce.rate` is 0. A goods cost per head (`war.reinforce.goods`, Cold Weapons from the cell's Region, as fielding) applies when it is above 0. Units without `mustered` (older saves) are not reinforced.
import { regionStock, takeRegionStock } from './stock.js'
export const REINFORCE_DEFAULTS = { 'war.reinforce.rate': 0, 'war.reinforce.goods': 0 }            // placeholders (numbers pass)
const TK = (ctx, k) => ctx.ruleset?.tuning?.[k]?.value ?? REINFORCE_DEFAULTS[k]
const sum = a => a.reduce((s, x) => s + x, 0)

/** Men a Contingent may gain this turn from its cell, before the goods limit: min(deficit, rate x mustered, free labour); 0 when the supply path is severed. */
export function reinforceGain(ctx, army, u) {
  const rate = TK(ctx, 'war.reinforce.rate'), cell = ctx.state.polity.cells[u.originCell]
  if (!(rate > 0) || !cell || !(u.mustered > 0) || army.pathSevered) return 0
  const deficit = u.mustered - u.n - sum((u.wounded ?? []).map(w => w.n)), free = (cell.labour[u.pool] ?? 0) - (cell.labourCommitted?.[u.pool] ?? 0)
  return Math.max(0, Math.min(deficit, rate * u.mustered, free)) }

/** Step 4, after `recover`. Units in id order, so two Contingents of one cell share its pool deterministically. */
export function stepReinforcement(ctx) {
  if (!(TK(ctx, 'war.reinforce.rate') > 0)) return
  const W = ctx.state.war, goods = TK(ctx, 'war.reinforce.goods')
  for (const army of Object.values(W.armies).sort((a, b) => (a.id < b.id ? -1 : 1))) for (const id of [...army.units].sort()) {
    const u = W.units[id]; if (!u) continue
    let gain = Math.floor(reinforceGain(ctx, army, u)); if (!(gain > 0)) continue
    const cell = ctx.state.polity.cells[u.originCell]
    if (goods > 0) gain = Math.min(gain, Math.floor(regionStock(ctx, cell.region, 'Cold Weapons') / goods)); if (!(gain > 0)) continue
    if (goods > 0) takeRegionStock(ctx, cell.region, 'Cold Weapons', gain * goods)
    u.n += gain; cell.labourCommitted[u.pool] = (cell.labourCommitted[u.pool] ?? 0) + gain } }
