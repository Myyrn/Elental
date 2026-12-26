// nations/core.js — Core, influence and the titular readouts (kb nations__kb.md rev 1; spec nations__spec.md, Core and Titular Nation). DERIVES ONLY: nothing here is stored (Rule 1).
// Spec: nations__spec.md "Data Structures > Core (emergent, computed)" and "Data Structures > Titular Nation (set, settled 2026-11-02)".
// Formulas are (spec decision), coefficients are placeholders (numbers pass): `core.shareExp`, `core.lambda`, `titular.cost`.
import { once } from '../../kernel/still.js'
import { distance } from '../worldmap/hex.js'
const sum = a => a.reduce((s, x) => s + x, 0)
const presence = ctx => ctx.state.nations?.presence ?? {}
const provinces = ctx => ctx.state.world.provinces

/** Every Nation with presence anywhere (sorted). */
export const nationIds = ctx => [...new Set(Object.values(presence(ctx)).flatMap(p => Object.keys(p ?? {})))].sort()
/** share(p, n) = presence[p][n] / Σ_m presence[p][m]; 0 for an empty province. */
export function share(ctx, p, n) { const row = presence(ctx)[p] ?? {}, tot = sum(Object.values(row)); return tot > 0 ? (row[n] ?? 0) / tot : 0 }
/** coreStrength(n, p) = presence[p][n] × share(p, n) ^ core.shareExp (a big AND concentrated presence makes a core). */
export const coreStrength = (ctx, n, p) => ((presence(ctx)[p]?.[n] ?? 0) * share(ctx, p, n) ** ctx.T('core.shareExp'))
const holders = (ctx, n) => Object.keys(presence(ctx)).filter(p => (presence(ctx)[p]?.[n] ?? 0) > 0).sort()
const at = (ctx, p) => { const q = provinces(ctx)[p]; return { x: q.x, y: q.y } }
/** influence(n, p) = max over q of coreStrength(n, q) × exp(−dist(p, q) / core.lambda); dist in hex steps. Only provinces where n lives can source influence. */
export function influence(ctx, n, p) {
  if (!provinces(ctx)[p]) return 0
  let best = 0; for (const q of holders(ctx, n)) best = Math.max(best, coreStrength(ctx, n, q) * Math.exp(-distance(at(ctx, p), at(ctx, q)) / ctx.T('core.lambda')))
  return best }
/** cores(n) = the local maxima of coreStrength over the province graph (several allowed, none stored): a province whose strength is positive and that no neighbour beats
 *  (an exact tie goes to the lowest province id, so a plateau has one core). Sorted by strength, then id. */
export function cores(ctx, n) {
  const s = p => coreStrength(ctx, n, p), out = []
  for (const p of holders(ctx, n)) { const v = s(p); if (v <= 0) continue
    const beaten = ctx.derive.worldmap.neighbors(p).some(q => { const w = s(q); return w > v || (w === v && q < p) })
    if (!beaten) out.push({ province: p, strength: v }) }
  return out.sort((a, b) => b.strength - a.strength || (a.province < b.province ? -1 : 1)) }

export const titularOf = (ctx, country) => ctx.state.countries?.[country]?.titularNations ?? []
export const isTitular = (ctx, country, n) => titularOf(ctx, country).includes(n)
const countryProvinces = (ctx, c) => once(ctx, 'nations.owned', () => { const m = new Map(); for (const [p, v] of Object.entries(provinces(ctx))) { let l = m.get(v.owner); if (!l) m.set(v.owner, l = []); l.push(p) } return m }).get(c) ?? []
/** size(n, c) = the Nation's share of the Country's people; concentration(n, c) = Σ_p (presence[p][n] / the Nation's people in c)² (1 = all in one province; (spec decision), reading "Σ_p presence share²"). */
export const sizeAndConcentration = (ctx, n, c) => once(ctx, `nations.size|${n}|${c}`, () => sizeNow(ctx, n, c))
function sizeNow(ctx, n, c) {
  const ps = countryProvinces(ctx, c), mine = ps.map(p => presence(ctx)[p]?.[n] ?? 0), total = sum(ps.map(p => sum(Object.values(presence(ctx)[p] ?? {})))), own = sum(mine)
  return { size: total > 0 ? own / total : 0, concentration: own > 0 ? sum(mine.map(x => (x / own) ** 2)) : 0 } }
/** nonTitularCost(cell) = titular.cost × size × concentration for a cell whose Nation is not titular in its Country, else 0. It adds to the Identity/Autonomy shortfall (polity `updateGrievance`). Derived. */
export function nonTitularCost(ctx, key) {
  const c = ctx.state.polity.cells[key]; if (!c) return 0
  const country = ctx.derive.worldmap.regionOwner(c.region); if (!country || isTitular(ctx, country, c.nation)) return 0
  const { size, concentration } = sizeAndConcentration(ctx, c.nation, country); return ctx.T('titular.cost') * size * concentration }
