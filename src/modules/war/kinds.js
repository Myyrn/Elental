// war/kinds.js — levy and standing units (kb war__kb.md: Levy, Standing Army and Mobilization). A unit without `kind` is a levy unit.
export const KINDS_DEFAULTS = { 'war.standing.upkeepMult': 2 }                              // placeholder (numbers pass)
export const unitKind = u => u.kind ?? 'levy'
/** Upkeep multiplier of a unit: `war.standing.upkeepMult` (> 1) for a standing unit, 1 for a levy unit (same upkeep goods, same Supply rules otherwise). */
export const upkeepMult = (ctx, u) => (unitKind(u) === 'standing' ? (ctx.ruleset?.tuning?.['war.standing.upkeepMult']?.value ?? KINDS_DEFAULTS['war.standing.upkeepMult']) : 1)
