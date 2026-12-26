// ai/aiEconomy.js — AI Governments spend their Treasury and answer autonomy demands (kb ai_econ_politics). Opt-in `ruleset.aiPolity.enabled`.
// Ordinary registered actions only, at most one of each kind per Government per turn. Numbers are placeholders.
import { neighbors, parseId } from '../worldmap/hex.js'
export const AI_ECONOMY_DEFAULTS = { 'ai.econ.reserve': 500, 'ai.econ.infraLevels': 5, 'ai.autonomy.grantShare': 0.25 }
const key = (ctx, k) => ctx.ruleset?.tuning?.[k]?.value ?? AI_ECONOMY_DEFAULTS[k]
const byId = (a, b) => (a < b ? -1 : 1)

export function aiEconomyOrders(ctx) {
  if (ctx.ruleset?.aiPolity?.enabled !== true) return []
  const out = [], turn = ctx.state.meta.turn, P = ctx.state.world.provinces, grid = ctx.state.world.grid
  const cells = Object.values(ctx.state.polity.cells), owner = c => ctx.derive.worldmap.regionOwner(c.region)
  for (const country of Object.keys(ctx.state.countries).sort()) {
    const co = ctx.state.countries[country], g = ctx.state.admin?.governments?.[country]
    if ((ctx.onlyCountry && country !== ctx.onlyCountry) || co.isPlayer || co.mergedInto || co.dissolved !== undefined || !g) continue
    const order = (type, params, tag = type) => ({ id: `ai.${country}.${tag}.${turn}`, actor: { kind: 'government', country }, type, params })
    const valid = o => ctx.registry.get(o.type).validate(ctx, { actor: o.actor, params: o.params }).ok
    const first = (list, make) => { for (const x of list) { const o = make(x); if (valid(o)) { out.push(o); return true } } return false }
    const spare = (g.ledger ?? 0) - key(ctx, 'ai.econ.reserve')
    const mine = Object.keys(P).filter(p => P[p].owner === country).sort(byId)

    // open autonomy demands: a Nation too large to refuse is granted, any other is refused
    const home = cells.filter(c => owner(c) === country), total = home.reduce((s, c) => s + c.population, 0)
    for (const [nation, rec] of Object.entries(co.autonomy ?? {}).sort(([a], [b]) => byId(a, b))) {
      if (rec.status !== 'demanded') continue
      const share = total > 0 ? home.filter(c => c.nation === nation).reduce((s, c) => s + c.population, 0) / total : 0
      first([share >= key(ctx, 'ai.autonomy.grantShare'), false], grant => order('answerAutonomy', { nation, grant }, `autonomy.${nation}`))
    }
    if (spare <= 0) continue

    // claim the bordering unowned land that can feed the most people
    const beside = [...new Set(mine.flatMap(p => { const { x, y } = parseId(p); return neighbors(x, y, grid.w, grid.h).map(n => `p:${n.x},${n.y}`) }))].filter(q => P[q] && !P[q].owner)
    const room = q => (P[q].maxPopulationDensity ?? 0) * (P[q].maxArea ?? 0)
    if (spare >= ctx.T('claim.cost')) first(beside.sort((a, b) => room(b) - room(a) || byId(a, b)), province => order('claimProvince', { province }))

    // trade infrastructure where the most people are worst connected
    const infra = ctx.state.economy.tradeInfra ?? {}
    first(mine.filter(p => P[p].population > 0).sort((a, b) => P[b].population * (100 - (infra[b] ?? 0)) - P[a].population * (100 - (infra[a] ?? 0)) || byId(a, b)),
      province => order('constructTradeInfra', { province, levels: key(ctx, 'ai.econ.infraLevels') }))
  }
  return out }
