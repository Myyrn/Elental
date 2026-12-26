// economics/step.js — step 3, fixed resolution order. Scratch state lives on ctx.scratch only.
import { parseCellKey } from '../../kernel/ids.js'
import { resolveState, covers } from '../../kernel/scope.js'
import { resolveAllocation } from '../../kernel/allocation.js'
import { scopeCtx } from '../administration/module.js'
import * as D from './derive.js'
import { blendWeights, planEfficiency, crossZoneLending } from './planning.js'
import { ritualDemand, harvestBonus, resolveRituals, collectEstateTariffs } from './ritual.js'
import { upkeepInKind, dialPurchases, borrowRoom } from './treasury.js'
import { capacityOf, spoilage, warehouseUpkeep, tariffOf, rateOn, collectTariffs } from './trade.js'
import { poolUnmetFrom } from './upkeep.js'
import { refocus } from './adapt.js'
import { minRecord } from '../polity/transfer.js'
import { applyPriceBands, paySubsidies } from './levers.js'
const sum = a => a.reduce((s, x) => s + x, 0), clamp01 = x => Math.min(1, Math.max(0, x))
const cells = ctx => ctx.state.polity.cells, gov = (ctx, c) => ctx.state.admin.governments[c]
const W = ctx => ctx.derive.worldmap
const countryOfCell = (ctx, k) => W(ctx).regionOwner(parseCellKey(k).region)

// ---- warehouses (province-level stock, zone-pooled markets)
const wh = (ctx, p) => (ctx.state.economy.warehouses[p] ??= { capacity: null, stock: {} })      // capacity null = unlimited (JSON-safe)
const zoneStock = (ctx, zs, z, g) => { let s = 0; for (const p of zs[z]) s += wh(ctx, p).stock[g] ?? 0; return s }
/** Population per trade zone, in one pass over the cells. */
const zonePopulations = ctx => { const out = {}; for (const [k, c] of Object.entries(cells(ctx))) { const z = D.cellZone(ctx, k); out[z] = (out[z] ?? 0) + c.population } return out }
function zoneTake(ctx, zs, z, g, q) {                                  // draw pro rata from the zone's warehouses
  const tot = zoneStock(ctx, zs, z, g); if (tot <= 0 || q <= 0) return 0; const take = Math.min(q, tot)
  for (const p of zs[z]) { const s = wh(ctx, p).stock; s[g] = (s[g] ?? 0) - take * (s[g] ?? 0) / tot }
  return take }
const stored = stock => { let s = 0; for (const g in stock) s += stock[g]; return s }
function zoneAdd(ctx, zs, z, g, q, fill) {                             // into the zone's warehouses by headroom, first province first; what fits nowhere stays there and spoils (spoilage)
  const ps = zs[z], put = (p, n) => { wh(ctx, p).stock[g] = (wh(ctx, p).stock[g] ?? 0) + n }
  let left = q
  for (const p of ps) { const n = fits(ctx, p, left, fill); if (n > 0) { put(p, n); left -= n; if (fill) fill.set(p, fill.get(p) + n) } if (left <= 0) break }
  if (left > 0) { put(ps[0], left); if (fill) fill.set(ps[0], fill.get(ps[0]) + left) }
  return q }

/** How much of `left` fits into a province's warehouses. `fill` (province -> running total, kept only while zoneAdd is the sole writer of stocks)
 *  answers the clear cases without summing every good again; near the limit the exact sum is taken, so the result is the same either way. */
function fits(ctx, p, left, fill) {
  const cap = capacityOf(ctx, p)
  if (fill) { let t = fill.get(p); if (t === undefined) fill.set(p, t = stored(wh(ctx, p).stock))
    const slack = 1e-6 * (Math.abs(cap) + t + 1)
    if (cap - t > left + slack) return left
    if (t - cap > slack) return 0 }
  return Math.min(left, Math.max(0, cap - stored(wh(ctx, p).stock))) }

// ---- production: extraction then per-zone processing; outputs credited to cells
function production(ctx) {
  const zs = D.zones(ctx), prod = {}                                    // prod[cellKey][good] = qty produced this turn
  const credit = (key, g, q) => { if (q > 0) { prod[key] ??= {}; prod[key][g] = (prod[key][g] ?? 0) + q } }
  ctx.scratch.zs = zs; ctx.scratch.lastOutput = {}; ctx.scratch.made = {}
  ctx.scratch.mil = {}; for (const r of ctx.derive.war?.upkeepBySource?.() ?? []) { const z = D.zoneOf(ctx, r.province); ((ctx.scratch.mil[z] ??= {})[r.good] = (ctx.scratch.mil[z][r.good] ?? 0) + r.qty) }   // military demand (War state, via derive)
  ritualDemand(ctx)
  // derived demand: final consumption, propagated backward through recipes (net of stock); drives value added and caps runs
  const goodsDef = ctx.ruleset.goods, tiersDown = ['transport', 'heavy', 'light', 'semi']
  const pops = zonePopulations(ctx), need = {}, demand = {}                                                    // need[z][g] = net units still to be produced this turn
  for (const z of Object.keys(zs)) { const Dm = {}
    const pop = pops[z] ?? 0
    for (const tier of ['subsistence', 'comfort', 'luxury']) for (const item of ctx.ruleset.consumption[tier] ?? []) for (const [g, q] of spreadDemand(ctx, zs, z, item, item.perCapita * pop)) Dm[g] = (Dm[g] ?? 0) + q
    for (const [g, q] of Object.entries(ctx.scratch.mil[z] ?? {})) Dm[g] = (Dm[g] ?? 0) + q
    need[z] = {}; demand[z] = Dm
    for (const tier of tiersDown) for (const [g, d] of Object.entries(goodsDef)) { if (d.tier !== tier) continue
      const n = Math.max(0, (Dm[g] ?? 0) - zoneStock(ctx, zs, z, g)); if (n <= 1e-9) continue; need[z][g] = n
      const runs = n / d.recipe.outQty; for (const inp of d.recipe.inputs) { const a = [...inp.any].sort((x, y) => zoneStock(ctx, zs, z, y) - zoneStock(ctx, zs, z, x))[0]; Dm[a] = (Dm[a] ?? 0) + runs * inp.qty } }
    for (const [g, d] of Object.entries(goodsDef)) if (d.tier === 'semi') { const n = Math.max(0, (Dm[g] ?? 0) - zoneStock(ctx, zs, z, g)); if (n > 1e-9) need[z][g] = n } }
  ctx.scratch.need = need; ctx.scratch.demand = demand
  ctx.scratch.signal = (p, g) => { const z = D.zoneOf(ctx, p); return D.scarcity(ctx, zoneStock(ctx, zs, z, g), demand[z]?.[g] ?? 0) }
  const live = ctx.scratch.signal, seen = new Map()                 // until the raw output enters the warehouses, stocks do not move: one signal per (zone, good)
  ctx.scratch.signal = (p, g) => { const k = `${D.zoneOf(ctx, p)}|${g}`; let v = seen.get(k); if (v === undefined) seen.set(k, v = live(p, g)); return v }
  refocus(ctx)                                                                       // market re-focus: effort moves toward the pools whose work pays (adapt.js), read by poolLabour
  if (ctx._eco) ctx._eco.labour = new Map()                        // after re-focus: cell labour is fixed until extraction ends
  for (const [g, def] of Object.entries(ctx.ruleset.goods)) {
    if (def.tier !== 'raw') continue
    for (const p of Object.keys(ctx.state.world.provinces)) {
      const base = D.extract(ctx, p, g); if (base <= 0) continue
      const region = ctx.state.world.regionSnapshot.assignment[p], pool = def.extractPool, out = base * harvestBonus(ctx, region, pool)
      const ks = D.regionCells(ctx, region)
      const w = ks.map(k => D.poolLabour(ctx, k, pool) * W(ctx).cellProvShare(k, p)), tw = sum(w)
      ks.forEach((k, i) => credit(k, g, out * w[i] / (tw || 1)))
      ctx.scratch.lastOutput[p] = (ctx.scratch.lastOutput[p] ?? 0) + out
      const mp = (ctx.scratch.made[p] ??= {}); mp[g] = (mp[g] ?? 0) + out
    }
  }
  ctx.scratch.signal = live; if (ctx._eco) ctx._eco.labour = null
  // processing (zone-level), tier by tier so chains complete within the turn; labour follows value added
  const fill = new Map()                                             // warehouse totals while the raw output comes in
  for (const [k, gs] of Object.entries(prod)) { const c = cells(ctx)[k], z = D.cellZone(ctx, k), h = c.hoardFrac ?? 0             // raw output enters the market first; a hoarding cell withholds a fraction
    c.hoard ??= {}
    for (const [good, q] of Object.entries(gs)) { const held = q * h; if (held > 0) { c.hoard[good] = (c.hoard[good] ?? 0) + held; gs[good] = q - held }; zoneAdd(ctx, zs, z, good, gs[good], fill) }
    if (h === 0) for (const [good, q] of Object.entries(c.hoard)) if (q > 0) { zoneAdd(ctx, zs, z, good, q, fill); gs[good] = (gs[good] ?? 0) + q; c.hoard[good] = 0 } }   // released when the cell stops hoarding
  const labLeft = {}                                                 // labour ledger per zone/pool: tiers draw down one budget (no double counting)
  const zoneCells = new Map()                                        // cells hold their zone through the step
  for (const k of Object.keys(cells(ctx))) { const z = D.cellZone(ctx, k); let l = zoneCells.get(z); if (!l) zoneCells.set(z, l = []); l.push(k) }
  const byPool = {}                                                  // tier -> pool -> its recipes, in goods order
  for (const [g, d] of Object.entries(goodsDef)) if (d.recipe) { const m = (byPool[d.tier] ??= new Map()); let l = m.get(d.recipe.pool); if (!l) m.set(d.recipe.pool, l = []); l.push([g, d]) }
  for (const tier of ['semi', 'light', 'heavy', 'transport']) for (const [z, ps] of Object.entries(zs)) {
    for (const [pool, ofPool] of byPool[tier] ?? []) {
      const key = `${z}|${pool}`; labLeft[key] ??= sum(ps.map(p => D.labourAt(ctx, p, pool)))
      const recs = ofPool.filter(([g]) => (need[z][g] ?? 0) > 1e-9)
      if (!recs.length || labLeft[key] <= 1e-9) continue
      const pick = (inp) => inp.any.map(a => [a, zoneStock(ctx, zs, z, a)]).sort((a, b) => b[1] - a[1])[0]
      const feasible = recs.filter(([, d]) => d.recipe.inputs.every(inp => pick(inp)[1] > 1e-9))
      const value = (g) => goodsDef[g].baseValue * D.scarcity(ctx, zoneStock(ctx, zs, z, g), need[z][g] ?? 0 + 0)   // live value: authored base x scarcity
      const margin = ([g, d]) => Math.max(1e-6, value(g) * d.recipe.outQty - sum(d.recipe.inputs.map(i => Math.min(...i.any.map(a => goodsDef[a].baseValue)) * i.qty)))
      const planner = ctx.state.world.provinces[ps[0]]?.owner                                             // the zone follows its hub owner's planning posture
      const ws = blendWeights(ctx, planner, feasible.map(([g]) => g), feasible.map(r => margin(r) ** ctx.T('prod.theta')), need[z], ctx.scratch.mil[z])
      const caps = feasible.map(([g, d]) => { let m = need[z][g] / d.recipe.outQty; for (const inp of d.recipe.inputs) m = Math.min(m, pick(inp)[1] / inp.qty); return Math.max(0, m) })
      const alloc = feasible.map(() => 0); let budget = labLeft[key]                       // water-filling: weights by value added, capped by need/inputs, leftovers redistributed
      for (let it = 0; it < 8 && budget > 1e-9; it++) {
        const open = feasible.map((r, i) => i).filter(i => alloc[i] < caps[i] - 1e-9), W = sum(open.map(i => ws[i])); if (!open.length || W <= 0) break
        let used = 0; for (const i of open) { const lab = Math.min(budget * ws[i] / W, (caps[i] - alloc[i]) * feasible[i][1].recipe.labourPerRun); alloc[i] += lab / feasible[i][1].recipe.labourPerRun; used += lab }
        budget -= used; if (used <= 1e-9) break }
      feasible.forEach(([g, d], i) => {
        const runs = alloc[i]
        if (runs <= 1e-9) return
        for (const inp of d.recipe.inputs) zoneTake(ctx, zs, z, pick(inp)[0], runs * inp.qty)
        labLeft[key] -= runs * d.recipe.labourPerRun
        const out = runs * d.recipe.outQty * planEfficiency(ctx, planner); zoneAdd(ctx, zs, z, g, out)
        const ks = zoneCells.get(z) ?? [], w = ks.map(k => D.poolLabour(ctx, k, pool)), t = sum(w) || 1
        ks.forEach((k, j) => { credit(k, g, out * w[j] / t); const r = k.split('|')[2], mr = (ctx.scratch.made[r] ??= {}); mr[g] = (mr[g] ?? 0) + out * w[j] / t })
      })
    }
  }
  ctx.scratch.prod = prod; delete ctx.state.economy.harvest                  // a rain ritual serves one harvest
}
function landSplit(ctx) {                                              // holders take their share of a province's output first (Σ shares ≤ 1)
  const land = ctx.state.economy.land ?? {}
  for (const [p, holders] of Object.entries(land)) {
    const region = ctx.state.world.regionSnapshot.assignment[p]
    for (const h of holders) for (const [k, goods] of Object.entries(ctx.scratch.prod)) {
      if (parseCellKey(k).region !== region || !cells(ctx)[h.holder] || k === h.holder) continue
      for (const g of Object.keys(goods)) { const take = goods[g] * h.share * W(ctx).cellProvShare(k, p); goods[g] -= take; ctx.scratch.prod[h.holder] ??= {}; ctx.scratch.prod[h.holder][g] = (ctx.scratch.prod[h.holder][g] ?? 0) + take }
    }
  }
}
function requisition(ctx) {                                            // PRE-cascade
  for (const country of Object.keys(ctx.state.admin.governments)) {
    const law = ctx.state.polity.law[country]?.requisitions ?? [], sc = scopeCtx(ctx, country)
    for (const e of law) for (const k of sc.cellKeys()) {
      if (!covers(e.scope, k, sc)) continue
      const have = ctx.scratch.prod[k]?.[e.target.good] ?? 0, claimed = e.unit === 'fraction' ? e.amount * have : e.amount
      const inv = ctx.derive.polity.compliance(k).involuntary * (1 - (ctx.state.polity.cells[k].defiance?.duty ?? 0)), delivered = Math.min(have, claimed * inv)
      if (ctx.scratch.prod[k]) ctx.scratch.prod[k][e.target.good] = have - delivered
      const g = gov(ctx, country); g.inventory ??= {}; g.inventory[e.target.good] = (g.inventory[e.target.good] ?? 0) + delivered
      ctx.polityQueue.requisitionHits.push({ cell: k, country, target: e.target.good, claimed, delivered, value: delivered * (ctx.ruleset.goods[e.target.good]?.baseValue ?? 1), essential: essentialness(ctx, e.target.good), shortfall: claimed - delivered })   // read by polity step 5 (readPolityQueue)
    } } }

/** How much being deprived of a good is felt: its consumption tier. */
const ESSENTIAL = { subsistence: 1.5, comfort: 1, luxury: 0.6 }
export function essentialness(ctx, good) { let w = null
  for (const [tier, items] of Object.entries(ctx.ruleset.consumption)) if (items.some(i => i.any.includes(good))) w = Math.max(w ?? 0, ESSENTIAL[tier] ?? 1)
  return w ?? 1 }

// ---- prices (single pass, nothing stored) and cascade
function pricePass(ctx) {
  const zs = ctx.scratch.zs, goods = Object.keys(ctx.ruleset.goods), S = {}, Dm = {}
  for (const z of Object.keys(zs)) { S[z] = {}; Dm[z] = {}; for (const g of goods) { S[z][g] = zoneStock(ctx, zs, z, g); Dm[z][g] = 0 } }
  ctx.scratch.sales = {}                                               // cell -> goods put on the market (for sales value)
  const pops = zonePopulations(ctx)
  for (const z of Object.keys(zs)) { const pop = pops[z] ?? 0
    for (const tier of ['subsistence', 'comfort', 'luxury']) for (const item of ctx.ruleset.consumption[tier] ?? []) for (const [g, q] of spreadDemand(ctx, zs, z, item, item.perCapita * pop)) Dm[z][g] += q }
  for (const [z, m] of Object.entries(ctx.scratch.mil ?? {})) for (const [g, q] of Object.entries(m)) if (Dm[z]) Dm[z][g] = (Dm[z][g] ?? 0) + q
  const lvl = ctx.derive.economics.priceLevel()
  const base = g => ctx.ruleset.goods[g].baseValue
  const pre = (z, g) => base(g) * D.scarcity(ctx, S[z][g], Dm[z][g]) * lvl
  const ownerOf = z => ctx.state.world.provinces[zs[z][0]]?.owner ?? null
  ctx.scratch.borderFlows = []; ctx.scratch.flows = []; ctx.state.economy.currentFlow = {}
  for (const [a, b] of D.zoneEdges(ctx)) for (const g of goods) {       // cross-zone flows: one pass, capped by throughput
    const [lo, hi] = pre(a, g) <= pre(b, g) ? [a, b] : [b, a], origin = ownerOf(lo), destination = ownerOf(hi), border = origin !== destination
    const cap = D.throughputCap(ctx, a, b) * (ctx.derive.diplomacy?.tradeFactor(a, b, g) ?? 1) * (border ? (1 - rateOn(ctx, origin, destination, g, 'export')) * (1 - rateOn(ctx, destination, origin, g, 'import')) : 1)
    if (pre(hi, g) > pre(lo, g) * (1 + friction(ctx, a, b) * (border ? 1 - (ctx.derive.diplomacy?.tradeAccess?.(origin, destination) ?? 0) : 1))) { const surplus = Math.max(0, S[lo][g] - Dm[lo][g]), q = Math.min(cap, surplus * ctx.T('flow.share'), zoneStock(ctx, zs, lo, g))
      if (q > 0) { zoneTake(ctx, zs, lo, g, q); zoneAdd(ctx, zs, hi, g, q); S[lo][g] -= q; S[hi][g] += q
        ctx.scratch.flows.push({ to: hi, value: q * pre(lo, g) })
        ;((ctx.state.economy.currentFlow[`${lo}~${hi}`] ??= {})[g] = q)                 // the edge record: what moved this turn
        if (border) ctx.scratch.borderFlows.push({ from: lo, to: hi, origin, destination, good: g, value: q * pre(lo, g) }) } } }
  ctx.scratch.price = (g, z) => base(g) * (ctx.ruleset.goods[g].numeraire ? 1 : D.scarcity(ctx, S[z][g], Dm[z][g])) * lvl      // final scarcity from post-flow balances; the numeraire's own scarcity is in price_level (flows above still follow it)
  ctx.state.economy.lastMarket = Object.fromEntries(Object.keys(zs).map(z => [z, Object.fromEntries(goods.map(g => [g, { stock: S[z][g], demand: Dm[z][g], price: ctx.scratch.price(g, z) }]))]))   // @cache: the Economy workspace's Goods & Prices (rederivable)
}
/** Goods granted in kind (Government grant, 2026-11-29) are eaten first: take from `cell.provision` over the item's alternatives, in order, up to `need`; returns the quantity taken. */
export function inKind(c, item, need) {
  let got = 0
  for (const a of item.any) { const have = c.provision?.[a] ?? 0; if (have > 1e-9 && got < need) { const t = Math.min(have, need - got); c.provision[a] = have - t; got += t } }
  return got }
/** Where a zone's demand for a consumption item is booked: on the alternatives in stock, cheapest first, and what stock cannot cover on the cheapest
 *  alternative that can be produced (a raw good such as Coal cannot be made to order), so production and prices answer to a real need. */
export function spreadDemand(ctx, zs, z, item, q) {
  const gd = ctx.ruleset.goods, alts = [...item.any].sort((a, b) => gd[a].baseValue - gd[b].baseValue || (a < b ? -1 : 1)), out = []; let left = q
  for (const a of alts) { const take = Math.min(left, zoneStock(ctx, zs, z, a)); if (take > 1e-9) { out.push([a, take]); left -= take } }
  if (left > 1e-9) out.push([alts.find(a => gd[a].recipe) ?? alts[0], left])
  return out }
/** The cells of one zone buy one consumption item: cheapest alternative first; what a sold-out alternative leaves unmet goes to the next
 *  (economics kb Consumption Tiers). Buyers share a short stock pro rata; `mil` = the armies' claims on the same stock, left in place for step 4. */
export function buyAlternatives(ctx, zs, z, item, wants, price, mil) {
  for (const g of [...item.any].sort((a, b) => price(a, z) - price(b, z))) {
    const stock = zoneStock(ctx, zs, z, g); if (!(stock > 1e-9)) continue
    const asks = wants.map(w => Math.max(0, Math.min(w.need - w.ik - (w.bought ?? 0), cells(ctx)[w.k].cash / Math.max(1e-9, price(g, z)))))
    const total = sum(asks); if (!(total > 0)) continue
    const fill = Math.min(1, stock / (total + (mil?.[g] ?? 0)))
    wants.forEach((w, i) => { const q = asks[i] * fill, c = cells(ctx)[w.k], cost = q * price(g, z); zoneTake(ctx, zs, z, g, q); c.cash -= cost; c.purchases += cost; w.bought = (w.bought ?? 0) + q }) } }
function cascade(ctx) {
  const price = ctx.scratch.price, zs = ctx.scratch.zs, keys = Object.keys(cells(ctx)).sort()
  for (const k of keys) { const c = cells(ctx)[k], z = D.cellZone(ctx, k), prod = ctx.scratch.prod[k] ?? {}
    c.salesValue = sum(Object.entries(prod).map(([g, q]) => q * price(g, z)))
    c.salesValueBase = sum(Object.entries(prod).map(([g, q]) => q * ctx.ruleset.goods[g].baseValue))
    c.cash0 = c.salesValue + c.wealth * ctx.T('cash.wealthFraction'); c.cash = c.cash0; c.purchases = 0
    c.satisfaction = { subsistence: 1, comfort: 1, luxury: 1 } }
  for (const tier of ['subsistence', 'comfort', 'luxury']) {
    const items = ctx.ruleset.consumption[tier] ?? []
    items.forEach((item, idx) => { const wants = []
      for (const k of keys) { const c = cells(ctx)[k], z = D.cellZone(ctx, k), need = item.perCapita * c.population, ik = inKind(c, item, need)       // granted goods first (the in-kind part counts even without market access)
        if (!ctx.derive.polity.marketAccess(k)) { wants.push({ k, z, q: 0, need, ik }); continue }
        wants.push({ k, z, need, ik, q: need - ik }) }
      for (const z of Object.keys(zs)) buyAlternatives(ctx, zs, z, item, wants.filter(w => w.z === z && ctx.derive.polity.marketAccess(w.k)), price, tier === 'subsistence' ? ctx.scratch.mil?.[z] : null)
      if (typeof process !== 'undefined' && process.env?.DBG) console.log('item', item.any.join('|'), 'need', Math.round(sum(wants.map(w => w.need))), 'bought', Math.round(sum(wants.map(w => w.bought ?? 0))), 'q', Math.round(sum(wants.map(w => w.q))))
      for (const w of wants) { const c = cells(ctx)[w.k]; c.satisfaction[tier] = Math.min(c.satisfaction[tier], 1)
        c.satisfaction[`_${tier}`] = (c.satisfaction[`_${tier}`] ?? 0) + Math.min(1, w.need ? ((w.bought ?? 0) + (w.ik ?? 0)) / w.need : 1) / items.length }
    })
  }
  for (const k of keys) { const c = cells(ctx)[k]; for (const t of ['subsistence', 'comfort', 'luxury']) { c.satisfaction[t] = clamp01(c.satisfaction[`_${t}`] ?? 1); delete c.satisfaction[`_${t}`] }
    c.shortfall = Math.max(0, (1 - c.satisfaction.subsistence)) * sum((ctx.ruleset.consumption.subsistence ?? []).map(i => i.perCapita * c.population * ctx.ruleset.goods[i.any[0]].baseValue)) }
}
export const dutyValue = (ctx, key, duty, dflt) => ctx.derive.polity.duty(key, duty, dflt)
function taxation(ctx) {
  ctx.scratch.tax = {}
  for (const [k, c] of Object.entries(cells(ctx))) { const rate = dutyValue(ctx, k, 'Taxation', { market: 0, wealth: 0 }), country = countryOfCell(ctx, k)
    const due = rate.market * c.salesValue + rate.wealth * c.wealth, paid = Math.min(due * ctx.derive.polity.compliance(k).involuntary * (1 - (c.defiance?.tax ?? 0)), Math.max(0, c.cash))   // defiance (tax refusal) scales delivery down
    c.cash -= paid; c.wealth = c.wealth + c.salesValue - c.purchases - paid; if (c.wealth < 0) c.wealth = 0       // Wealth never negative
    ctx.scratch.tax[country] = (ctx.scratch.tax[country] ?? 0) + paid } }
const govOfDebtor = d => (String(d).startsWith('gov:') ? String(d).slice(4) : null)         // a Government debtor is the id `gov:<country>` (2026-11-29)
/** Loans are tracked only for cells holding at least `debt.trackMinPopShare` of their Country's people; smaller ones neither borrow nor lend. 0 = every cell. */
export function loanTracked(ctx) {
  const share = ctx.ruleset.tuning?.['debt.trackMinPopShare']?.value ?? 0; if (!(share > 0)) return () => true
  const total = {}; for (const [k, c] of Object.entries(cells(ctx))) { const x = countryOfCell(ctx, k); total[x] = (total[x] ?? 0) + c.population }
  return k => cells(ctx)[k].population >= share * (total[countryOfCell(ctx, k)] ?? 0) }
function debtService(ctx) {
  const tracked = loanTracked(ctx)
  const e = ctx.state.economy; const keep = []; ctx.scratch.govService = {}
  const min = minRecord(ctx)
  for (const o of e.obligations) { const creditor = cells(ctx)[o.creditor], gc = govOfDebtor(o.debtor), debtor = gc ? gov(ctx, gc) : cells(ctx)[o.debtor]; if (!debtor || !creditor) continue
    const owed = o.principal + (o.arrears ?? 0)
    if (!tracked(o.creditor) || (!gc && !tracked(o.debtor))) { const back = gc ? 0 : Math.min(owed, debtor.wealth); if (back) { debtor.wealth -= back; creditor.wealth += back }; continue }   // an untracked cell's loan is settled from what the debtor has and closed
    if (!gc && owed < min) { const back = Math.min(owed, debtor.wealth); debtor.wealth -= back; creditor.wealth += back; continue }   // a debt too small to carry is repaid and closed
    const z = D.cellZone(ctx, gc ? o.creditor : o.debtor), rate = e.lastRate?.[z] ?? ctx.T('credit.r0'), due = o.principal * rate
    let paid
    if (gc) { paid = Math.min(due, Math.max(0, (debtor.ledger ?? 0) - (ctx.scratch.govService[gc] ?? 0))); ctx.scratch.govService[gc] = (ctx.scratch.govService[gc] ?? 0) + paid }   // a Government pays from the start-of-turn Ledger (ledgerUpdate deducts it)
    else { paid = Math.min(due, debtor.wealth); debtor.wealth -= paid }
    creditor.wealth += paid; o.arrears += due - paid
    if (o.arrears > ctx.T('debt.arrearsLimit') * o.principal) ctx.polityQueue.defaults ??= [], ctx.polityQueue.defaults.push({ creditor: o.creditor, debtor: o.debtor, principal: o.principal })
    else keep.push(o) }
  e.obligations = keep }
function creditClearing(ctx) {                                         // greedy matching; no anonymous debts
  const e = ctx.state.economy, byZone = {}, govB = {}, tracked = loanTracked(ctx)
  for (const k of Object.keys(cells(ctx)).sort().filter(tracked)) (byZone[D.cellZone(ctx, k)] ??= []).push(k)
  for (const [c, g] of Object.entries(ctx.state.admin.governments)) if ((g.borrowRequest ?? 0) > 0) {                 // the Government's demand is its Borrow Event (2026-11-29): it borrows in the zone of its capital
    const p = ctx.derive.countries?.capital?.(c) ?? Object.keys(ctx.state.world.provinces).sort().find(q => ctx.state.world.provinces[q].owner === c)
    if (p) (govB[D.zoneOf(ctx, p)] ??= []).push({ k: `gov:${c}`, d: Math.min(g.borrowRequest, borrowRoom(ctx, c)) }) }
  const books = {}, pair = (creditor, debtor) => `${creditor}\n${debtor}`, open = new Map()   // the performing loan of each (creditor, debtor) pair; a new loan joins it
  for (const o of e.obligations) { const k = pair(o.creditor, o.debtor); if (!(o.arrears > 0) && !open.has(k)) open.set(k, o) }
  for (const [z, ks] of Object.entries(byZone)) {
    const lenders = ks.map(k => { const c = cells(ctx)[k], res = c.population * ctx.T('credit.reservePerCap'); return { k, s: ctx.derive.polity.canLend(k) && c.wealth > res ? (c.wealth - res) * ctx.T('credit.lendFraction') : 0 } }).filter(x => x.s > 0)
    const borrowers = [...ks.map(k => ({ k, d: cells(ctx)[k].shortfall ?? 0 })), ...(govB[z] ?? [])].filter(x => x.d > 0)
    books[z] = { lenders, borrowers, demand: sum(borrowers.map(x => x.d)) } }
  crossZoneLending(ctx, books)                                                      // supply moves toward dearer money before matching
  for (const [z, book] of Object.entries(books)) {
    const L = book.lenders.sort((a, b) => b.s - a.s || (a.k < b.k ? -1 : 1)), B = book.borrowers.sort((a, b) => b.d - a.d || (a.k < b.k ? -1 : 1))
    const S = sum(L.map(x => x.s)), Dm = sum(B.map(x => x.d)); if (!S || !Dm) { (e.lastRate ??= {})[z] = ctx.T('credit.r0'); continue }
    const r = Math.min(ctx.derive.polity.legalCeiling?.(z) ?? Infinity, ctx.T('credit.r0') * (Dm / S) ** ctx.T('credit.eta')); (e.lastRate ??= {})[z] = r
    for (const b of B) { let need = b.d; for (const l of L) { if (need <= 1e-9) break; const amt = Math.min(l.s, need); if (amt <= 1e-9) continue
      l.s -= amt; need -= amt; cells(ctx)[l.k].wealth -= amt
      const gc = govOfDebtor(b.k); if (gc) { const g = gov(ctx, gc); g.borrowedThisTurn = (g.borrowedThisTurn ?? 0) + amt } else cells(ctx)[b.k].wealth += amt          // a Government borrower gets Ledger money, not Wealth
      const k = pair(l.k, b.k); let loan = open.get(k)
      if (!loan) { open.set(k, loan = { id: `o${e.obligations.length}.${ctx.state.meta.turn}`, creditor: l.k, debtor: b.k, principal: 0, arrears: 0 }); e.obligations.push(loan) }
      loan.principal += amt } } }
  for (const g of Object.values(ctx.state.admin.governments)) g.borrowRequest = 0 }                  // a request is for this turn only; the unmet part lapses
function ledgerUpdate(ctx, L0) {
  for (const country of Object.keys(ctx.state.admin.governments)) { const g = gov(ctx, country), start = L0[country]
    const kind = upkeepInKind(ctx, country, g.spendingDial)                              // upkeep paid from the inventory first counts as extra budget
    const lv = ctx.scratch.lever?.[country] ?? { spend: 0, proceeds: 0 }                  // price band purchases and subsidies came off the start-of-turn Ledger first (levers.js)
    const r = resolveAllocation(g.spendingDial ?? { entries: [] }, Math.max(0, start + kind - lv.spend), scopeCtx(ctx, country))
    for (const row of r.rows) if (typeof row.u === 'string' && row.u.startsWith('item:') && row.grant > 0) { const m = ((ctx.scratch.itemGrants ??= {})[country] ??= {}), id = row.u.slice(5); m[id] = (m[id] ?? 0) + row.grant }   // read by War (standingSubsidy)
    const spent = sum(r.rows.map(x => x.grant)); const mand = r.rows.filter(x => x.mandatory), need = sum(mand.map(x => x.floor))
    g.upkeepFraction = need > 0 ? clamp01(1 - sum(mand.map(x => x.grant)) / need) : 0
    g.poolUnmet = poolUnmetFrom(r.rows)                                 // per-pool upkeep shortfall (kb rev 2); replaces last turn's value, read by produceCCO next turn
    const refund = dialPurchases(ctx, country, r.rows); g.lastRevenue = ctx.scratch.tax[country] ?? 0
    g.ledger = Math.max(0, start + kind - lv.spend + lv.proceeds - spent + refund - (ctx.scratch.govService?.[country] ?? 0) + (ctx.scratch.tax[country] ?? 0) + (g.borrowedThisTurn ?? 0)); g.borrowedThisTurn = 0
    if (ctx.report?.ledger) ctx.report.ledger[country] = { start, inKind: kind, spent, end: g.ledger, upkeepUnmet: g.upkeepFraction,   // read by engine/preview.js
      entries: (g.spendingDial?.entries ?? []).map((e, i) => { const rs = r.rows.filter(x => x.i === i); return { target: e.target, mandatory: !!e.mandatory, floor: sum(rs.map(x => x.floor)), grant: sum(rs.map(x => x.grant)) } }) } } }      // Government debt service comes out of the start-of-turn Ledger too

import { stepTeaching } from './teaching.js'
import { stepNonMaterial } from './nonmaterial.js'
import { stepDefection } from './defection.js'
/** Flow friction on a zone edge: the base value, higher the worse the weaker hub's trade infrastructure (0-100). */
const friction = (ctx, a, b) => ctx.T('flow.friction') * (1 + (ctx.ruleset.tuning?.['flow.infraFriction']?.value ?? 1) * (1 - clamp01(Math.min(ctx.state.economy.tradeInfra[a] ?? 0, ctx.state.economy.tradeInfra[b] ?? 0) / 100)))
export function step3(ctx) {
  ctx.scratch = {}; ctx._grav = null
  D.openSteady(ctx)                                   // lookups that cannot change within this step; dropped at its end
  const L0 = Object.fromEntries(Object.entries(ctx.state.admin.governments).map(([c, g]) => [c, g.ledger]))
  production(ctx); landSplit(ctx); paySubsidies(ctx, L0, k => countryOfCell(ctx, k)); requisition(ctx); pricePass(ctx); applyPriceBands(ctx, { add: (z, g, q) => zoneAdd(ctx, ctx.scratch.zs, z, g, q) }, L0); cascade(ctx); taxation(ctx); collectTariffs(ctx); collectEstateTariffs(ctx); resolveRituals(ctx); debtService(ctx); creditClearing(ctx); stepTeaching(ctx); stepNonMaterial(ctx); ledgerUpdate(ctx, L0); stepDefection(ctx); warehouseUpkeep(ctx); spoilage(ctx)
  ctx.state.economy.lastOutput = ctx.scratch.lastOutput; ctx.state.economy.lastProduced = ctx.scratch.made; ctx._grav = null; ctx._eco = null
  for (const p of Object.keys(ctx.state.economy.tradeInfra)) ctx.state.economy.tradeInfra[p] = Math.max(0, ctx.state.economy.tradeInfra[p] - ctx.T('infra.decay'))   // trade infrastructure decays without upkeep
  ctx.state.economy.coinage.lastVolume = Math.max(1e-9, sum(Object.values(cells(ctx)).map(c => c.salesValueBase ?? 0)))
}

/** service for other modules (War supply): draw goods from the trade zone that contains `province`; returns the quantity actually taken */
export function drawFromZone(ctx, province, good, qty) { const zs = D.zones(ctx); return zoneTake(ctx, zs, D.zoneOf(ctx, province), good, qty) }
