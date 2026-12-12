// economics/nonmaterial.js — the Non-Material Consumption Channel (kb economics__kb.md; spec economics__spec.md). (spec decision), proposed 2026-12-11, awaiting OK.
// Culture labour that is not committed or directed to propaganda makes cultural output (never stockpiled). Each turn it is shared over the Country's cells as `delivered`
// for the non-material needs below, weighted by grievance × population, so the grievance it relieves is read by polity step 5 in the same turn. OFF while `nonmat.target` is 0.
// The Culture workers are credited for the relief delivered (`cell.reliefDelivered`, read by `contribution`): `nonmat.value` × their output × the delivered share of the Country's output.
import { freePoolLabour } from '../polity/propaganda.js'
export const NONMAT_DEFAULTS = { 'nonmat.target': 0, 'culture.rate': 1, 'nonmat.value': 0 }                  // placeholders (numbers pass)
export const NONMAT_NEEDS = ['identity_autonomy', 'solidarity', 'purpose_meaning']
const TK = (ctx, k) => ctx.ruleset?.tuning?.[k]?.value ?? NONMAT_DEFAULTS[k]

/** Cultural output of a Country this turn: its cells' free Culture labour × `culture.rate`. Derived; nothing is stored. */
export function cultureSupply(ctx, country) {
  let s = 0
  for (const [k, c] of Object.entries(ctx.state.polity.cells)) if (ctx.derive.worldmap.regionOwner(c.region) === country) s += freePoolLabour(ctx, k, 'Culture')
  return s * TK(ctx, 'culture.rate') }

/** Step 3 (after Teaching): set every cell's target and delivery for the three needs. Water-fill by weight, capped at the target; unused output is lost. */
export function stepNonMaterial(ctx) {
  const per = TK(ctx, 'nonmat.target'); if (!(per > 0)) return
  const cells = ctx.state.polity.cells, needs = NONMAT_NEEDS.filter(n => ctx.ruleset.needs?.[n])
  for (const country of Object.keys(ctx.state.countries ?? {})) {
    const keys = Object.keys(cells).sort().filter(k => ctx.derive.worldmap.regionOwner(cells[k].region) === country)
    const slots = keys.flatMap(k => needs.map(n => ({ k, n, cap: per * cells[k].population, got: 0,
      w: (cells[k].grievance?.[n] ?? 0) * cells[k].population * (n === 'identity_autonomy' ? (ctx.derive.nations?.fundWeight?.(k) ?? 1) : 1) + 1e-9 })))
    let left = cultureSupply(ctx, country)
    for (let pass = 0; pass < 4 && left > 1e-9; pass++) {
      const open = slots.filter(s => s.got < s.cap - 1e-12), tw = open.reduce((a, s) => a + s.w, 0); if (!open.length) break
      let used = 0; for (const s of open) { const give = Math.min(s.cap - s.got, left * s.w / tw); s.got += give; used += give }
      left -= used }
    for (const k of keys) { const c = cells[k]; c.target ??= {}; c.delivered ??= {}
      for (const n of needs) { c.target[n] = per * c.population; c.delivered[n] = slots.find(s => s.k === k && s.n === n).got } }
    const supply = cultureSupply(ctx, country), done = slots.reduce((a, s) => a + s.got, 0), frac = supply > 0 ? Math.min(1, done / supply) : 0
    for (const k of keys) cells[k].reliefDelivered = TK(ctx, 'nonmat.value') * frac * freePoolLabour(ctx, k, 'Culture') * TK(ctx, 'culture.rate') } }
