// polity/derive.js — derived readouts (Rule 1: derived on read). All values 0..1 where stated.
import { cellsOfCountry } from '../worldmap/regions.js'
import { parseCellKey } from '../../kernel/ids.js'
import { resolveState, resolveEntry } from '../../kernel/scope.js'
import { value as stackValue } from '../../kernel/modifiers.js'
import { scopeCtx } from '../administration/module.js'
const sum = a => a.reduce((s, x) => s + x, 0), clamp01 = x => Math.min(1, Math.max(0, x)), sigmoid = x => 1 / (1 + Math.exp(-x))
const cell = (ctx, k) => ctx.state.polity.cells[k]
const countryOf = (ctx, k) => ctx.derive.worldmap.regionOwner(parseCellKey(k).region)

export function right(ctx, key, id) {                              // silence = allowed (silentDefault)
  const country = countryOf(ctx, key), entries = ctx.state.polity.law[country]?.rights?.[id] ?? []
  return resolveState(entries, key, scopeCtx(ctx, country)) ?? ctx.ruleset.rights?.[id]?.silentDefault }
/** The domains the Council law covering this cell names (none when it holds no seat): the only acts its Council seat can block. */
export const councilDomains = (ctx, key) => { const country = countryOf(ctx, key), e = resolveEntry(ctx.state.polity.law[country]?.rights?.Council ?? [], key, scopeCtx(ctx, country))
  return e?.value === true ? e.domains ?? [] : [] }
export function duty(ctx, key, id, dflt) { const country = countryOf(ctx, key); return resolveState(ctx.state.polity.law[country]?.duties?.[id] ?? [], key, scopeCtx(ctx, country)) ?? dflt }
export const marketAccess = (ctx, key) => right(ctx, key, 'MarketAccess') !== false
export const canLend = (ctx, key) => right(ctx, key, 'Lending') !== false
/** Population-weighted urbanization of a Region's provinces (an awareness input, kb internal_politics__kb.md). */
const urbanizationOf = (ctx, region) => { const P = ctx.state.world?.provinces; if (!P || !ctx.derive.worldmap?.regionProvinces) return 0
  const ps = ctx.derive.worldmap.regionProvinces(region).filter(p => P[p]), pop = sum(ps.map(p => P[p].population))
  return pop > 0 ? sum(ps.map(p => (P[p].urbanization ?? 0) * P[p].population)) / pop : 0 }
export const awareness = (ctx, key) => { const c = cell(ctx, key), tot = sum(Object.values(c.labour)) || 1
  const share = sum(['Teaching', 'Culture', 'Bureaucrats', 'Diplomacy', 'Trade/Commerce'].map(p => (c.labour[p] ?? 0) / tot))
  const R = ctx.derive?.polity?.right, held = !R ? 0 : ['Council', 'Petition'].filter(id => R(key, id) === true).length
    + (Object.keys(ctx.ruleset.rights ?? {}).some(id => id.startsWith('Veto.') && R(key, id) === true) ? 1 : 0)      // political Rights held: Council seat / Petition / any Veto
  return clamp01((ctx.ruleset.tuning?.['aware.rights']?.value ?? 0.03) * held + ctx.T('aware.base') + ctx.T('aware.k') * share + (ctx.ruleset.tuning?.['aware.print']?.value ?? 0.1) * (c.satisfaction?.luxury ?? 0) + (ctx.ruleset.tuning?.['aware.urban']?.value ?? 0) * urbanizationOf(ctx, c.region)) }   // printed goods are a luxury-tier good
/** kb Pressure(Country): Σ severity × Population × Weight over the Country's cells; severity = the sum of the grievance buckets (proposed). `mean` is that severity averaged by Population × Weight. */
export function pressure(ctx, country) {
  let total = 0, base = 0
  for (const [k, c] of cellsOfCountry(ctx, country)) {
    const w = c.population * ctx.derive.polity.weight(k); base += w; total += w * sum(Object.values(c.grievance ?? {})) }
  return { total, mean: base > 0 ? total / base : 0 } }
export const prestige = (ctx, key) => { const c = cell(ctx, key), R = ctx.ruleset.rights ?? {}, Du = ctx.ruleset.duties ?? {}
  let p = 0; for (const id of Object.keys(R)) { const v = right(ctx, key, id); p += (R[id].prestigeWeight ?? 0) * (typeof v === 'number' ? v : v ? 1 : 0) }
  const country = countryOf(ctx, key)
  for (const id of Object.keys(Du)) { const v = resolveState(ctx.state.polity.law[country]?.duties?.[id] ?? [], key, scopeCtx(ctx, country)); const burden = typeof v === 'number' ? v : v && typeof v === 'object' ? sum(Object.values(v)) : v ? 1 : 0; p -= (Du[id].prestigeWeight ?? 0) * burden }
  return p + (c.prestigeMods ? stackValue({ baseline: 0, mods: c.prestigeMods }) : 0) }
export const weight = (ctx, key) => cell(ctx, key).population * Math.max(ctx.T('eps.prestige'), ctx.derive.polity.prestige(key))
export function fairnessGap(ctx, key) {                            // >0: under-rewarded relative to standing
  const t = ctx.derive.polity.fairnessTotals(countryOf(ctx, key)), i = t.index.get(key)
  return t.contribs[i] / t.tc - t.weights[i] / t.tw }
/** Per Country, once per derive epoch: every cell's contribution and Weight with their sums. */
export function fairnessTotals(ctx, country) {
  const keys = Object.keys(ctx.state.polity.cells).filter(k => countryOf(ctx, k) === country)
  const contribs = keys.map(k => ctx.derive.economics.contribution(k)), weights = keys.map(k => ctx.derive.polity.weight(k))
  return { index: new Map(keys.map((k, i) => [k, i])), contribs, weights, tc: sum(contribs) || 1, tw: sum(weights) || 1 } }
/** Opinion-toward-Government = performance + opinion.align x alignment (portrait.js: -distance(effective_pref, observed_portrait) <= 0) + the modifier stack. */
export const opinionGov = (ctx, key) => { const c = cell(ctx, key), sat = c.satisfaction ? (c.satisfaction.subsistence + c.satisfaction.comfort + c.satisfaction.luxury) / 3 : 1
  return ctx.T('opinion.perf') * (sat - ctx.T('opinion.satNeutral')) + ctx.T('opinion.align') * ctx.derive.polity.alignment(key) + sum((c.opinionGovMods ?? []).map(m => m.value)) }
export function compliance(ctx, key) {
  const c = cell(ctx, key), vol = sigmoid(ctx.T('opinion.k') * ctx.derive.polity.opinionGov(key))
  const grant = ctx.derive.administration.controlGrant(key), inv = 1 - Math.exp(-grant / (ctx.T('compliance.controlPerCapita') * Math.max(1, c.population)))
  return { voluntary: vol, involuntary: inv, total: Math.min(1, vol + inv) } }
export function questions(ctx) {                                   // recomputed every read; independent of the Government slate
  const out = []
  for (const [k, c] of Object.entries(ctx.state.polity.cells)) { const comp = ctx.derive.polity.compliance(k).total
    for (const [id, n] of Object.entries(ctx.ruleset.needs)) { const g = c.grievance?.[id] ?? 0; if (g > comp) { const gap = g - comp
      out.push({ key: `${k}|${id}`, cell: k, need: id, gap, tier: n.class === 'existential' && gap > ctx.T('tier.existential') ? 'existential' : gap > ctx.T('tier.structural') ? 'structural' : 'routine' }) } } }
  return out }
/** The Questions the Government sees (kb Grouping / Faction computation): ONE per (Country, issue), raised by the faction of all the Country's cells with a live claim on that issue (`questions`), which may be one cell.
 *  `cells` is ordered by contribution = gap x Weight (x the Petition multiplier); the name is the issue and the three biggest contributors. Derived, never stored. */
const TIER_RANK = { existential: 0, structural: 1, routine: 2 }
export function factionQuestions(ctx) {
  const by = new Map()
  for (const q of ctx.derive.polity.questions()) { const country = countryOf(ctx, q.cell), key = `${country}|${q.need}`
    let f = by.get(key); if (!f) by.set(key, f = { key, country, need: q.need, members: [] })
    const weight = ctx.derive.polity.weight(q.cell), petition = !!ctx.derive.polity.right(q.cell, 'Petition')
    f.members.push({ cell: q.cell, gap: q.gap, weight, petition, tier: q.tier, share: q.gap * weight * (petition ? ctx.ruleset.tuning?.['queue.petitionMult']?.value ?? 1 : 1) }) }
  return [...by.values()].map(({ key, country, need, members }) => {
    members.sort((a, b) => b.share - a.share || (a.cell < b.cell ? -1 : 1))
    const weight = sum(members.map(m => m.weight)), cells = members.map(m => m.cell)
    return { key, country, need, cells, members, weight, priority: sum(members.map(m => m.share)), petition: members.some(m => m.petition),
      gap: weight > 0 ? sum(members.map(m => m.gap * m.weight)) / weight : Math.max(...members.map(m => m.gap)),
      tier: members.reduce((t, m) => (TIER_RANK[m.tier] < TIER_RANK[t] ? m.tier : t), 'routine'), name: factionName(need, cells) } }) }
export const cellLabel = k => k.split('|').join(' ')
export const factionName = (need, cells) => `${need.replaceAll('_', ' ')}: ${cells.slice(0, 3).map(cellLabel).join(', ')}${cells.length > 3 ? ` +${cells.length - 3} more` : ''}`
export const politySvc = { factionQuestions, duty, councilDomains, right, marketAccess, canLend, awareness, prestige, weight, fairnessGap, fairnessTotals, opinionGov, compliance, questions, pressure }
