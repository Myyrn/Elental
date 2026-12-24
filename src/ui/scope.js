// ui/scope.js — the one Scope syntax (cell | (Nation, Region) | (Estate, Region) | estate | nation | region | empire) shared with Rights/Duties/Control/Requisition.
export function scopeOf(f = {}) {
  const { nation, estate, region } = f
  if (nation && estate && region) return { scope: { kind: 'cell', nation, estate, region } }
  if (nation && region) return { scope: { kind: 'nationRegion', nation, region } }
  if (estate && region) return { scope: { kind: 'estateRegion', estate, region } }
  if (nation && estate) return { error: 'Nation + Estate needs a Region too (no (Nation, Estate) scope exists): pick a Region or clear one filter' }
  if (nation) return { scope: { kind: 'nation', nation } }
  if (estate) return { scope: { kind: 'estate', estate } }
  if (region) return { scope: { kind: 'region', region } }
  return { scope: { kind: 'empire' } } }
export const scopeLabel = s => (!s || s.kind === 'empire' ? 'Empire' : [s.nation, s.estate, s.region].filter(Boolean).join(' · '))
export const matchesFilter = (row, f = {}) => (!f.nation || row.nation === f.nation) && (!f.estate || String(row.estate).split('+').includes(f.estate)) && (!f.region || row.region === f.region)
export const SLICE_ORDERS = [['nation', 'estate', 'region'], ['estate', 'nation', 'region'], ['region', 'nation', 'estate'], ['nation', 'region', 'estate'], ['estate', 'region', 'nation'], ['region', 'estate', 'nation']]
// Region ledger only (ui__kb, Rule 46): up to three Nations, each no more than 10 points of share below the one ranked above it.
export function dominantNations(cells) {
  const by = {}; for (const c of cells) by[c.nation] = (by[c.nation] ?? 0) + c.population
  const total = Object.values(by).reduce((s, x) => s + x, 0) || 1, ranked = Object.entries(by).map(([n, p]) => [n, p / total]).filter(([, s]) => s > 0).sort(([a, x], [b, y]) => y - x || a.localeCompare(b))
  const out = []; for (const r of ranked.slice(0, 3)) { if (out.length && out.at(-1)[1] - r[1] > 0.1 + 1e-9) break; out.push(r) }
  return out }
