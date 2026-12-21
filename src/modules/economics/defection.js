// economics/defection.js — leaderless defection of a deeply unmet Government pool (kb administration__kb.md, Government upkeep; spec economics__spec.md). (spec decision), proposed 2026-12-12.
// A pool whose upkeep is unmet beyond `defect.threshold` hands its labour back to the cells it came from: the Government's claim on it (`labourCommitted`) is released and that labour is free for ordinary production again.
// Characters-driven coups and joining the rebels are not here. Reads `gov.poolUnmet` (written by `ledgerUpdate`, same turn); the release is proportional, so a pool at the threshold loses nothing.
export const DEFECT_DEFAULTS = { 'defect.threshold': 0.3 }                                 // the spec's placeholder
const TK = (ctx, k) => ctx.ruleset?.tuning?.[k]?.value ?? DEFECT_DEFAULTS[k]

/** Share of a pool's committed labour that returns this turn: (unmet − threshold) / (1 − threshold), 0 at or below the threshold. */
export const defectionShare = (ctx, unmet) => { const th = TK(ctx, 'defect.threshold'); return unmet > th && th < 1 ? Math.min(1, (unmet - th) / (1 - th)) : 0 }

export function stepDefection(ctx) {
  const cells = ctx.state.polity.cells
  for (const [country, g] of Object.entries(ctx.state.admin.governments)) for (const [pool, unmet] of Object.entries(g.poolUnmet ?? {})) {
    const share = defectionShare(ctx, unmet); if (!(share > 0)) continue
    for (const k of Object.keys(cells).sort()) { const c = cells[k], have = c.labourCommitted?.[pool] ?? 0
      if (!(have > 0) || ctx.derive.worldmap.regionOwner(c.region) !== country) continue
      const bloc = c.flags?.rebel && Number(ctx.derive.polity?.right?.(k, 'Retinue') ?? 0) > 0 ? c.flags.rebel : null, army = bloc && ctx.ruleset?.pools?.[pool]?.combat && Object.values(ctx.state.war?.armies ?? {}).filter(a => a.owner === bloc).sort((a, b) => (a.id < b.id ? -1 : 1))[0]
      if (army) { const id = ctx.nextId('u'); ctx.state.war.units[id] = { id, army: army.id, pool, n: have * share, originCell: k, cohesion: 1, supply: 1 }; army.units.push(id) }   // rebels' own go over to them: the men stay committed
      else c.labourCommitted[pool] = have * (1 - share) } } }
