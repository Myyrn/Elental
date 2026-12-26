// ai/aiWelfare.js — AI Governments relieve hunger and answer identity unrest (kb ai_econ_politics Rules 13–14).
// Opt-in `ruleset.aiPolity.enabled`. Ordinary registered actions; numbers are placeholders.
import { parseCellKey } from '../../kernel/ids.js'
export const AI_WELFARE_DEFAULTS = { 'ai.econ.reserve': 500, 'ai.relief.grievance': 0.5, 'ai.relief.share': 0.25, 'ai.identity.grievance': 0.5 }
const key = (ctx, k) => ctx.ruleset?.tuning?.[k]?.value ?? AI_WELFARE_DEFAULTS[k]
const byId = (a, b) => (a < b ? -1 : 1)
const FOOD = ['Bread', 'Preserved Food']

export function aiWelfareOrders(ctx) {
  if (ctx.ruleset?.aiPolity?.enabled !== true) return []
  const out = [], turn = ctx.state.meta.turn, P = ctx.state.world.provinces, asg = ctx.state.world.regionSnapshot.assignment
  const cells = Object.values(ctx.state.polity.cells).filter(c => c.population > 0)
  for (const country of Object.keys(ctx.state.countries).sort()) {
    const co = ctx.state.countries[country], g = ctx.state.admin?.governments?.[country]
    if ((ctx.onlyCountry && country !== ctx.onlyCountry) || co.isPlayer || co.mergedInto || co.dissolved !== undefined || !g) continue
    const order = (type, params, tag = type) => ({ id: `ai.${country}.${tag}.${turn}`, actor: { kind: 'government', country }, type, params })
    const add = o => { const ok = ctx.registry.get(o.type).validate(ctx, { actor: o.actor, params: o.params }).ok; if (ok) out.push(o); return ok }
    const home = cells.filter(c => ctx.derive.worldmap.regionOwner(c.region) === country)

    // hunger: every hungry Region gets one turn's subsistence goods from the store (refilled from its market for the next turn), or money when there is neither
    const hungry = {}; for (const c of home) if ((c.grievance?.subsistence ?? 0) > key(ctx, 'ai.relief.grievance')) hungry[c.region] = (hungry[c.region] ?? 0) + c.population
    const regions = Object.keys(hungry).sort((a, b) => hungry[b] - hungry[a] || byId(a, b)), items = ctx.ruleset.consumption?.subsistence ?? []
    const budget = Math.max(0, (g.ledger ?? 0) - key(ctx, 'ai.econ.reserve')) * key(ctx, 'ai.relief.share'), total = regions.reduce((s, r) => s + hungry[r], 0)
    const left = Object.fromEntries(items.flatMap(i => i.any).map(f => [f, g.inventory?.[f] ?? 0]))
    for (const region of regions) {
      const province = Object.keys(P).filter(p => P[p].owner === country && asg[p] === region).sort(byId)[0]
      const zone = province && ctx.derive.economics.zoneOf(province)
      const stockOf = f => (ctx.derive.economics.zones()[zone] ?? []).reduce((s, p) => s + (ctx.state.economy.warehouses[p]?.stock?.[f] ?? 0), 0)
      const money = budget * hungry[region] / total; let supplied = false
      for (const item of items) {
        const need = hungry[region] * item.perCapita, stored = item.any.find(f => left[f] >= 1), qty = stored ? Math.min(left[stored], need) : 0
        if (qty > 0 && add(order('governmentGrant', { good: stored, qty, scope: { kind: 'region', region } }, `grant.${region}.${stored}`))) { left[stored] -= qty; supplied = true }
        const offer = money > 0 && province && item.any.map(f => ({ f, stock: stockOf(f), price: ctx.state.economy.lastMarket?.[zone]?.[f]?.price ?? ctx.ruleset.goods[f].baseValue })).find(x => x.stock >= 1)
        const short = need - (stored ? left[stored] : 0)                   // what the store cannot cover next turn
        if (offer && short > 0 && add(order('governmentBuy', { good: offer.f, qty: Math.min(offer.stock, short, money / items.length / offer.price), province }, `buy.${region}.${offer.f}`))) supplied = true
      }
      if (!supplied && money > 0) add(order('grantWealth', { region, amount: money }, `money.${region}`))
    }

    // identity: a non-titular Nation whose people are aggrieved is accommodated
    const titular = new Set(co.titularNations ?? []), mood = {}
    for (const c of home) if (!titular.has(c.nation)) { const m = (mood[c.nation] ??= { pop: 0, sum: 0 }); m.pop += c.population; m.sum += c.population * (c.grievance?.identity_autonomy ?? 0) }
    const nation = Object.keys(mood).filter(n => mood[n].sum / mood[n].pop > key(ctx, 'ai.identity.grievance')).sort((a, b) => mood[b].sum - mood[a].sum || byId(a, b))[0]
    if (nation) add(order('setAssimilationPolicy', { nation, policy: 'accommodate' }, `policy.${nation}`))
  }
  return out }
