// ai/aiPolicy.js — AI Governments' remaining economic and internal-politics acts (kb ai_econ_politics Rules 19–24): selling stock, titular Nations, labour incentives, debt forgiveness,
// free colonization (and lifting it), lifting finished debate extensions. Opt-in `ruleset.aiPolity.enabled`. Ordinary registered actions; numbers are placeholders.
import { parseCellKey } from '../../kernel/ids.js'
export const AI_POLICY_DEFAULTS = { 'ai.econ.reserve': 500, 'ai.sell.share': 0.5, 'ai.titular.share': 0.25, 'ai.identity.grievance': 0.5, 'ai.incentive.amount': 200, 'ai.incentive.share': 0.5, 'ai.incentive.scarcity': 1.5, 'ai.incentive.every': 5,
  'ai.forgive.grievance': 0.7, 'ai.colonize.incentive': 1 }
const key = (ctx, k) => ctx.ruleset?.tuning?.[k]?.value ?? AI_POLICY_DEFAULTS[k]
const byId = (a, b) => (a < b ? -1 : 1), sum = a => a.reduce((s, x) => s + x, 0), FOOD = ['Bread', 'Preserved Food'], METAL = 'Refined Precious Metals'

export function aiPolicyOrders(ctx) {
  if (ctx.ruleset?.aiPolity?.enabled !== true) return []
  const out = [], turn = ctx.state.meta.turn, P = ctx.state.world.provinces, goods = ctx.ruleset.goods
  const cells = Object.values(ctx.state.polity.cells).filter(c => c.population > 0)
  for (const country of Object.keys(ctx.state.countries).sort()) {
    const co = ctx.state.countries[country], g = ctx.state.admin?.governments?.[country]
    if ((ctx.onlyCountry && country !== ctx.onlyCountry) || co.isPlayer || co.mergedInto || co.dissolved !== undefined || !g) continue
    const order = (type, params, tag = type) => ({ id: `ai.${country}.${tag}.${turn}`, actor: { kind: 'government', country }, type, params })
    const add = o => { const ok = ctx.registry.get(o.type).validate(ctx, { actor: o.actor, params: o.params }).ok; if (ok) out.push(o); return ok }
    const reserve = key(ctx, 'ai.econ.reserve'), ledger = g.ledger ?? 0, spare = ledger - reserve
    const mine = Object.keys(P).filter(p => P[p].owner === country).sort(byId), capital = ctx.derive.countries?.capital?.(country) ?? mine[0]
    const home = cells.filter(c => ctx.derive.worldmap.regionOwner(c.region) === country), total = sum(home.map(c => c.population))

    // 19 selling stock: short of money, it sells part of its most valuable inventory (not food, which is for hunger relief, nor the money metal) in the capital's market
    if (ledger < reserve && capital) { const held = Object.keys(g.inventory ?? {}).filter(x => goods[x] && !FOOD.includes(x) && x !== METAL && !goods[x].numeraire && g.inventory[x] > 1e-9)
        .sort((a, b) => g.inventory[b] * goods[b].baseValue - g.inventory[a] * goods[a].baseValue || byId(a, b))
      if (held.length) add(order('governmentSell', { good: held[0], qty: g.inventory[held[0]] * key(ctx, 'ai.sell.share'), province: capital })) }

    // 20 titular Nations: a large aggrieved non-titular Nation becomes titular (the existing ones stay)
    const titular = co.titularNations ?? [], byNation = {}
    for (const c of home) { const m = (byNation[c.nation] ??= { pop: 0, sum: 0 }); m.pop += c.population; m.sum += c.population * (c.grievance?.identity_autonomy ?? 0) }
    const next = Object.keys(byNation).filter(n => !titular.includes(n) && total > 0 && byNation[n].pop / total >= key(ctx, 'ai.titular.share') && byNation[n].sum / byNation[n].pop > key(ctx, 'ai.identity.grievance'))
      .sort((a, b) => byNation[b].pop - byNation[a].pop || byId(a, b))[0]
    if (next) add(order('setTitularNations', { nations: [...titular, next] }))

    // 21 incentive: every few turns, with spare money, the scarcest good of the capital's market pulls the Country's largest Nation toward its pool
    if (turn % key(ctx, 'ai.incentive.every') === 0 && capital && ctx.derive.economics) {
      const zone = ctx.derive.economics.zoneOf(capital), market = ctx.state.economy.lastMarket?.[zone] ?? {}
      const scarce = Object.keys(goods).filter(x => !goods[x].numeraire && x !== METAL && market[x] && market[x].price / goods[x].baseValue >= key(ctx, 'ai.incentive.scarcity'))
        .sort((a, b) => market[b].price / goods[b].baseValue - market[a].price / goods[a].baseValue || byId(a, b))
      const pool = scarce.map(x => goods[x].tier === 'raw' ? goods[x].extractPool : goods[x].recipe?.pool).find(p => p && ctx.ruleset.pools?.[p])
      const nation = Object.keys(byNation).sort((a, b) => byNation[b].pop - byNation[a].pop || byId(a, b))[0], amount = key(ctx, 'ai.incentive.amount')
      if (pool && nation && amount > 0 && amount <= spare * key(ctx, 'ai.incentive.share')) add(order('fundIncentive', { pool, nation, amount })) }

    // 22 forgiving debts: the most populous Region in subsistence distress whose people owe debts gets them forgiven (the creditors pay, with an Opinion cost)
    const regions = {}; for (const c of home) { const r = (regions[c.region] ??= { pop: 0, sum: 0 }); r.pop += c.population; r.sum += c.population * (c.grievance?.subsistence ?? 0) }
    const indebted = new Set((ctx.state.economy.obligations ?? []).filter(o => !String(o.debtor).startsWith('gov:')).map(o => parseCellKey(o.debtor)?.region))
    const region = Object.keys(regions).filter(r => indebted.has(r) && regions[r].sum / regions[r].pop > key(ctx, 'ai.forgive.grievance')).sort((a, b) => regions[b].pop - regions[a].pop || byId(a, b))[0]
    if (region) add(order('forgiveDebts', { region }))

    // 23 free colonization: unsettled land of its own with room for people -> one standing commitment; lifted once none is left
    const room = p => (P[p].maxPopulationDensity ?? 0) * (P[p].maxArea ?? 0), unsettled = mine.filter(p => !(P[p].population > 0) && room(p) > 0 && P[p].habitability !== 'Wasteland')
    const held = (ctx.state.commitments ?? []).find(c => c.type === 'freeColonization' && c.actor?.country === country)
    if (!held && unsettled.length && spare > 0) add(order('freeColonization', { incentive: key(ctx, 'ai.colonize.incentive') }, 'colonize'))
    else if (held && !unsettled.length) add(order('liftFreeColonization', { id: held.id }, 'colonizeEnd'))

    // 24 lifting extensions: a debate extension whose question is decided, expired or gone is lifted
    for (const c of (ctx.state.commitments ?? []).filter(c => c.type === 'extendDebates' && c.actor?.kind === 'government' && c.actor.country === country).sort((a, b) => byId(a.id, b.id))) {
      const d = ctx.state.polity.debate?.[c.params?.questionKey]; if (!d || d.decided || d.expired) add(order('liftExtendDebates', { id: c.id }, `liftExtend.${c.params?.questionKey}`)) } }
  return out }
