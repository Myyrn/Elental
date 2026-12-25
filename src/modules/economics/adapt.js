// economics/adapt.js — supply response (economics__kb "Supply response", rev 5). Three ways labour answers prices, fastest first:
//   1. Teaching (teaching.js): Teachers retrain people toward the target profile — the fast, directed path.
//   2. Natural re-skilling (teaching.js `teachCell`, rate adapt.selfRetrain): people drift toward the same target with no Teachers — the slowest path.
//   3. Market re-focus (`refocus` below): nobody retrains; within the turn part of each pool's labour works where the work pays more, at a loss of efficiency.
// The market also tilts the target the other two move toward (`tiltedTarget`). Nothing here is stored: profit signals are read from this turn's scratch like prices.
// Spec: economics__spec.md "Supply response".
import { parseCellKey } from '../../kernel/ids.js'
import * as D from './derive.js'
import { postureOf, tierPriorities } from './planning.js'
import { subsidyOf } from './levers.js'
const sum = a => a.reduce((s, x) => s + x, 0)
export const ADAPT_DEFAULTS = { 'refocus.rate': 0.5, 'refocus.cap': 0.15, 'refocus.reach': 0.25, 'refocus.efficiency': 0.6, 'adapt.bound': 0.3, 'adapt.selfRetrain': 0.00002 }
export const adaptKey = (ctx, k) => ctx.ruleset?.tuning?.[k]?.value ?? ADAPT_DEFAULTS[k]
const stockAt = (ctx, z, g) => sum((ctx.scratch.zs[z] ?? []).map(p => ctx.state.economy.warehouses[p]?.stock?.[g] ?? 0))

/** Profit per unit of labour of each pool that has work in this cell's Region and zone this turn (`live`: at this turn's scarcity, with the Country's subsidy; otherwise at base prices); 0 = the pool has no work that pays
 *  (null before production has set the signal). Extraction: yield x value of the best good (as in `derive.extract`); processing: value added of the best recipe per run's labour, live only with demand and inputs. */
export function poolProfit(ctx, key, live = true) {
  const sc = ctx.scratch; if (!sc?.signal || !sc.zs) return null
  const z = D.cellZone(ctx, key), region = parseCellKey(key).region, cache = ctx._profit
  if (!cache) return profitOf(ctx, region, z, live)
  const k = `${region}|${z}|${live}`; let v = cache.get(k); if (v === undefined) cache.set(k, v = profitOf(ctx, region, z, live))
  return v }
/** Holds pool profits per (Region, zone, live) while `fn` runs: cells of one Region in one zone share them. ONLY for loops that move no stocks, subsidies, owners or land. */
export function withProfitCache(ctx, fn) { ctx._profit = new Map(); try { return fn() } finally { ctx._profit = null } }
function profitOf(ctx, region, z, live) {
  const sc = ctx.scratch, goods = ctx.ruleset.goods, out = {}, owner = ctx.derive.worldmap.regionOwner(region), sub = g => (live ? subsidyOf(ctx, owner, g) : 0)      // a Country's production subsidy counts as profit
  const put = (pool, v) => { out[pool] = Math.max(out[pool] ?? 0, v) }
  for (const p of ctx.derive.worldmap.regionProvinces(region)) { const prov = ctx.state.world.provinces[p]; if (prov.habitability === 'Wasteland') continue
    for (const [g, d] of Object.entries(goods)) { if (d.tier !== 'raw') continue
      const y = D.resourceYield(ctx, prov, g) * (prov.resourceOverrides?.[g] ?? 1); if (y > 0) put(d.extractPool, ctx.T('prod.k') * y * (d.baseValue * (live ? sc.signal(p, g) : 1) + sub(g))) } }
  for (const [g, d] of Object.entries(goods)) { if (!d.recipe) continue
    const n = sc.need?.[z]?.[g] ?? 0, cost = sum(d.recipe.inputs.map(i => Math.min(...i.any.map(a => goods[a].baseValue)) * i.qty))
    if (live && (n <= 1e-9 || !d.recipe.inputs.every(inp => inp.any.some(a => stockAt(ctx, z, a) > 1e-9)))) { put(d.recipe.pool, 0); continue }
    put(d.recipe.pool, Math.max(0, (d.baseValue * (live ? D.scarcity(ctx, stockAt(ctx, z, g), n) : 1) + sub(g)) * d.recipe.outQty - cost) / d.recipe.labourPerRun) }
  return out }
/** The signal labour answers: each pool's price pressure = its live profit / its profit at base prices (1 = prices as normal, above 1 = its goods are scarce, 0 = no work that pays). Static differences in yield or
 *  base value cancel, so a glut or an even market moves nobody; only scarcity, a subsidy or idle work does. */
export function poolPressure(ctx, key) {
  const live = poolProfit(ctx, key); if (!live) return null
  const base = poolProfit(ctx, key, false); return Object.fromEntries(Object.keys(live).map(p => [p, base[p] > 1e-12 ? live[p] / base[p] : 0])) }

/** Planning-posture tilt of the profit signal (Government lever, kb Supply response): the signal of a Country at posture p is (1 - p) x the market's relative profit + p x the plan's relative pull,
 *  both read against the labour-weighted mean (so the blend keeps the mean). The plan's pull of a pool = its planned demand per worker: demand (raw goods) or net need (processed goods) times the goods'
 *  priority (the Government's named priorities, else the consumption tier's; the same as `blendWeights`), per worker of `weights`. Unchanged at posture 0. */
export function planned(ctx, key, pi, weights) {
  const sc = ctx.scratch, owner = ctx.derive.worldmap.regionOwner(parseCellKey(key).region), post = postureOf(ctx, owner); if (!(post > 0) || !sc?.zs) return pi
  const z = D.cellZone(ctx, key), set = ctx.state.admin.governments[owner]?.planningPriorities ?? {}, base = tierPriorities(ctx), goods = ctx.ruleset.goods, pools = Object.keys(pi)
  const score = Object.fromEntries(pools.map(p => [p, 0]))
  for (const [g, d] of Object.entries(goods)) { const pool = d.tier === 'raw' ? d.extractPool : d.recipe?.pool; if (!(pool in score)) continue
    const q = d.tier === 'raw' ? sc.demand?.[z]?.[g] ?? 0 : sc.need?.[z]?.[g] ?? 0; score[pool] += (set[g] ?? Math.max(base[g] ?? 0.1, sc.mil?.[z]?.[g] ? 3 : 0)) * q }
  const W = sum(pools.map(p => weights[p] ?? 0)); if (!(W > 0)) return pi
  const eps = 0.1 * W / pools.length, per = Object.fromEntries(pools.map(p => [p, score[p] / ((weights[p] ?? 0) + eps)]))
  const pMean = sum(pools.map(p => (weights[p] ?? 0) * per[p])) / W, mMean = sum(pools.map(p => (weights[p] ?? 0) * pi[p])) / W; if (!(pMean > 1e-12) || !(mMean > 1e-12)) return pi
  return Object.fromEntries(pools.map(p => [p, mMean * ((1 - post) * pi[p] / mMean + post * per[p] / pMean)])) }

/** Pure core of market re-focus. `free[pool]` = uncommitted labour, `pi[pool]` = profit per unit of labour. Returns the change of EFFECTIVE labour per pool (sums to less than 0:
 *  the part lost to inefficiency). Pools paying below the labour-weighted mean release up to `cap` of their labour in proportion to the shortfall x `rate`; pools paying above it take
 *  in proportion to the surplus, at most `reach` of their own labour (or of a tenth of the cell's, for a pool the cell barely has) — people can add to a trade, not replace it. */
export function refocusDelta(free, pi, { rate, cap, reach, eff }) {
  const pools = Object.keys(pi), L = sum(pools.map(p => free[p] ?? 0)); if (!(L > 1e-9) || !(rate > 0)) return {}
  const mean = sum(pools.map(p => (free[p] ?? 0) * pi[p])) / L; if (!(mean > 1e-12)) return {}
  const give = {}, want = {}
  for (const p of pools) { const r = pi[p] / mean; if (r < 1 && (free[p] ?? 0) > 0) give[p] = free[p] * Math.min(cap, rate * (1 - r)); else if (r > 1) want[p] = r - 1 }
  const M = sum(Object.values(give)), G = sum(Object.values(want)); if (!(M > 1e-9) || !(G > 0)) return {}
  const arrive = {}; let A = 0
  for (const p of Object.keys(want)) { arrive[p] = Math.min(M * want[p] / G, reach * Math.max(free[p] ?? 0, 0.1 * L)); A += arrive[p] }
  if (!(A > 1e-9)) return {}
  const d = {}; for (const q of Object.keys(give)) d[q] = -give[q] * A / M
  for (const p of Object.keys(arrive)) d[p] = arrive[p] * eff
  return d }

/** Production step, after the live signal exists: writes `ctx.scratch.refocus[cell][pool]`, read by `derive.poolLabour`. Off at refocus.rate 0. */
export function refocus(ctx) {
  ctx.scratch.refocus = {}
  const o = { rate: adaptKey(ctx, 'refocus.rate'), cap: adaptKey(ctx, 'refocus.cap'), reach: adaptKey(ctx, 'refocus.reach'), eff: adaptKey(ctx, 'refocus.efficiency') }
  if (!(o.rate > 0)) return
  withProfitCache(ctx, () => { for (const [key, c] of Object.entries(ctx.state.polity.cells)) {
    const raw = poolPressure(ctx, key); if (!raw) return
    const free = Object.fromEntries(Object.keys(raw).map(p => [p, Math.max(0, (c.labour[p] ?? 0) - (c.labourCommitted?.[p] ?? 0))])), pi = planned(ctx, key, raw, free)
    const d = refocusDelta(free, pi, o); if (Object.keys(d).length) ctx.scratch.refocus[key] = d } }) }

/** Pure core of the market tilt: each producing pool of the profile target is scaled by 1 + bound x clamp(profit / mean - 1, -1, 1), then rescaled so the producing pools keep their total. */
export function tilt(base, pi, bound) {
  const pools = Object.keys(pi).filter(p => base[p] > 0), tot = sum(pools.map(p => base[p])); if (!(bound > 0) || !(tot > 0)) return base
  const mean = sum(pools.map(p => base[p] * pi[p])) / tot; if (!(mean > 1e-12)) return base
  const out = { ...base }; let t = 0
  for (const p of pools) { out[p] = base[p] * (1 + bound * Math.max(-1, Math.min(1, pi[p] / mean - 1))); t += out[p] }
  for (const p of pools) out[p] *= tot / t
  return out }
/** The target Teaching and natural re-skilling move toward: the profile target tilted by this turn's market (unchanged before production has run, e.g. when called outside a turn). */
export function tiltedTarget(ctx, key, base) { const pi = poolPressure(ctx, key); return pi ? tilt(base, planned(ctx, key, pi, base), adaptKey(ctx, 'adapt.bound')) : base }
