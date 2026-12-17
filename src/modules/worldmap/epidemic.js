// worldmap/epidemic.js — exogenous shock of step 1 (kb world_map__kb.md, Exogenous shocks): epidemic risk from crowding and poor sanitation, held back by Medicine labour.
// Off while `epidemic.rate` is 0 (the default): no draw is taken from the turn's random stream.
export const EPIDEMIC_DEFAULTS = { 'epidemic.rate': 0, 'epidemic.intensity': 1, 'epidemic.decay': 0.5, 'epidemic.mortality': 0.03, 'epidemic.medicinePerPop': 0.01 }   // placeholders (numbers pass)
export const epidemicKey = (ctx, k) => ctx.ruleset?.tuning?.[k]?.value ?? EPIDEMIC_DEFAULTS[k]
/** Share (0..1) of the needed Medicine labour that the cells of a Region hold free. */
function medicineCover(ctx, region) {
  let med = 0, pop = 0
  for (const c of Object.values(ctx.state.polity.cells)) if (c.region === region) { pop += c.population; med += Math.max(0, (c.labour?.Medicine ?? 0) - (c.labourCommitted?.Medicine ?? 0)) }
  return pop > 0 ? Math.min(1, med / (pop * epidemicKey(ctx, 'epidemic.medicinePerPop'))) : 0 }
export const epidemicRisk = (ctx, id) => { const p = ctx.state.world.provinces[id], region = ctx.derive.worldmap.regionOf?.(id) ?? ctx.state.world.regionSnapshot?.assignment?.[id]
  return (p.urbanization ?? 0) * (1 - (p.sanitation ?? 0)) * (1 - (region ? medicineCover(ctx, region) : 0)) }
export function stepEpidemics(ctx) {
  const rate = epidemicKey(ctx, 'epidemic.rate'), P = ctx.state.world.provinces
  for (const id of Object.keys(P).sort()) { const p = P[id]
    if (p.epidemic) { p.epidemic *= epidemicKey(ctx, 'epidemic.decay'); if (p.epidemic < 0.05) delete p.epidemic }
    if (!rate || !(p.population > 0)) continue
    const chance = rate * epidemicRisk(ctx, id)
    if (chance > 0 && ctx.rng.next() < chance) p.epidemic = epidemicKey(ctx, 'epidemic.intensity') } }
/** Population-weighted epidemic intensity over a set of provinces. */
export const intensityOver = (P, ids) => { const pop = ids.reduce((s, p) => s + P[p].population, 0); return pop > 0 ? ids.reduce((s, p) => s + (P[p].epidemic ?? 0) * P[p].population, 0) / pop : 0 }
