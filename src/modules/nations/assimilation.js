// nations/assimilation.js — passive Assimilation Drift and the transfer rule (kb nations__kb.md, Assimilation Drift; spec nations__spec.md).
// The transfer rule is the kb's; the drift formula is a (spec decision) awaiting OK. OFF while `assim.k` is 0 (the code default). Active policies: policy.js.
import { cellKey } from '../../kernel/ids.js'
import { distance } from '../worldmap/hex.js'
import { transferCohort } from '../polity/transfer.js'
import { effectivePref, prefMods } from '../polity/cellstate.js'
import { cores } from './core.js'
import { policyOf, TKp } from './policy.js'
export const ASSIM_DEFAULTS = { 'assim.k': 0 }                                    // placeholder (numbers pass)
const TK = (ctx, k) => ctx.ruleset?.tuning?.[k]?.value ?? ASSIM_DEFAULTS[k]
const sum = a => a.reduce((s, x) => s + x, 0), clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x))

/** The Nation with the most people in the Region (a tie goes to the lowest id) and its share of them; null for an empty Region. */
export function dominantNation(ctx, region) {
  const by = {}; let total = 0
  for (const p of ctx.derive.worldmap.regionProvinces(region)) for (const [n, x] of Object.entries(ctx.state.nations?.presence?.[p] ?? {})) { by[n] = (by[n] ?? 0) + x; total += x }
  const top = Object.keys(by).sort().reduce((best, n) => (by[n] > (by[best] ?? 0) ? n : best), null)
  return top ? { nation: top, share: by[top] / total } : null }

/** Presence-weighted mean over the Region of 1 − exp(−distance to the Nation's nearest core / core.lambda): 0 on a core, toward 1 far from every core. */
function remoteness(ctx, nation, region) {
  const at = p => ctx.state.world.provinces[p], heart = cores(ctx, nation).map(c => at(c.province)); if (!heart.length) return 0
  let w = 0, s = 0
  for (const p of ctx.derive.worldmap.regionProvinces(region)) { const n = ctx.state.nations.presence[p]?.[nation] ?? 0; if (!n) continue
    w += n; s += n * (1 - Math.exp(-Math.min(...heart.map(h => distance(at(p), h))) / ctx.T('core.lambda'))) }
  return w > 0 ? s / w : 0 }

/** Share of the cell that drifts this turn and the cell it joins (same Estate and Region, the dominant Nation). No such cell, or an unowned Region: no drift. */
export function assimilationDrift(ctx, key) {
  const none = { share: 0, to: null }, k = TK(ctx, 'assim.k'), c = ctx.state.polity.cells[key]
  if (!k || !c || !(c.population > 0)) return none
  const country = ctx.derive.worldmap.regionOwner(c.region), dom = country && dominantNation(ctx, c.region)
  if (!dom || dom.nation === c.nation) return none
  const to = cellKey(dom.nation, c.estate, c.region); if (!ctx.state.polity.cells[to]) return none
  const welcome = (clamp(ctx.derive.countries.sympathy(c.nation, country), -1, 1) + 1) / 2
  const push = policyOf(ctx, country, c.nation) === 'suppress' ? 1 + TKp(ctx, 'assim.suppress.boost') : 1
  return { share: clamp(k * welcome * remoteness(ctx, c.nation, c.region) * dom.share * push, 0, 1), to } }

/** Move the people's presence from one Nation to another across the Region, in proportion to where they live. Province totals do not change. */
function movePresence(ctx, region, from, to, amount) {
  const pres = ctx.state.nations.presence, ps = ctx.derive.worldmap.regionProvinces(region).filter(p => (pres[p]?.[from] ?? 0) > 0), own = sum(ps.map(p => pres[p][from]))
  if (!(own > 0)) return
  const f = Math.min(1, amount / own)
  for (const p of ps) { const q = pres[p][from] * f; pres[p][from] -= q; pres[p][to] = (pres[p][to] ?? 0) + q } }

/** Step 8. Every drift is read from the state before any of them is applied. */
export function stepAssimilation(ctx) {
  if (!TK(ctx, 'assim.k')) return
  ctx.bump?.()
  const cells = ctx.state.polity.cells, moves = Object.keys(cells).sort().map(key => ({ key, ...assimilationDrift(ctx, key) })).filter(m => m.share > 0)
  for (const m of moves) {
    const from = cells[m.key], to = cells[m.to], axes = [...new Set([...Object.keys(from.pref ?? {}), ...Object.keys(to.pref ?? {})])]
    const gap = axes.map(ax => [ax, effectivePref(from, ax) - effectivePref(to, ax)])
    const moved = transferCohort(ctx, from, to, m.share); if (!(moved > 0)) continue
    movePresence(ctx, from.region, from.nation, to.nation, moved)
    // the arrivals bring their preferences as a decaying modifier on the joined cell (they fade into its baseline)
    for (const [ax, d] of gap) { const mods = prefMods(to, ax), now = sum(mods.map(x => x.value)), range = ctx.T('pref.modRange')
      const value = clamp(now + d * moved / to.population, -range, range) - now
      if (Math.abs(value) > 1e-12) mods.push({ id: `assim.${ctx.state.meta.turn}.${m.key}`, value, decay: { kind: 'exp', rateKey: 'pref.modDecay' }, turn: ctx.state.meta.turn, source: 'assimilation' }) } }
  if (moves.length) ctx.bump?.() }
