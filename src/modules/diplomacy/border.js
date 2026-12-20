// diplomacy/border.js — border openness for Economics' cross-border zone pull (economics kb rev 3; spec: Trade-Zone Network).
import { axisGrants } from './readouts.js'
import { tariffRate } from './tradeActs.js'
const clamp01 = x => Math.min(1, Math.max(0, x))

/** Owner-level twin of treaties.tradeFactor (which is keyed by zone hubs): 0 when a ResourceExportBan on `good` or a TradeAccess embargo binds the pair, else 1.
 *  tests/economics_zones.test.js keeps the two equal; fold tradeFactor onto this when treaties.js is next touched. */
export function ownerTradeFactor(ctx, a, b, good, grants = axisGrants(ctx)) {
  if (!a || !b || a === b) return 1
  const pair = (x, y) => (x === a && y === b) || (x === b && y === a)
  let factor = 1
  for (const g of grants) {
    if (g.axis === 'ResourceExportBan' && g.terms.good === good && pair(g.grantor, g.grantee)) factor *= 1 - clamp01(g.terms.strength ?? 1)
    if (g.axis === 'TradeAccess' && g.terms.embargo && (!g.terms.goods || g.terms.goods.includes(good))) {   // Embargo: strength, chosen goods, chosen Regions of the embargoed Country
      // `embargo` naming either side of the grant binds that pair (the sanctioned side is the grantor); naming a third Country binds grantor and third
      const within = [g.grantor, g.grantee].includes(g.terms.embargo), other = within ? g.grantee : g.terms.embargo
      if (pair(g.grantor, other)) factor *= 1 - clamp01((g.terms.strength ?? 1) * regionShare(ctx, within ? g.grantor : g.terms.embargo, g.terms.regions)) } }
  return factor }
/** The share of a Country's provinces in the named Regions (1 when no Regions are named). */
function regionShare(ctx, country, regions) {
  if (!regions?.length) return 1
  const own = Object.entries(ctx.state.world.provinces).filter(([, p]) => p.owner === country).map(([id]) => id); if (!own.length) return 0
  return own.filter(p => regions.includes(ctx.state.world.regionSnapshot?.assignment?.[p])).length / own.length }

/** Goods-independent trade openness of the border between two Countries, in [0,1]: the mean of ownerTradeFactor over the ruleset goods.
 *  1 unrestricted; 0 under an embargo or when every good is banned. Each side's State tariff lowers it too, pair-wise (`tariffRate`: dial, Impose Tariff, Tariff Exemption; Estate-tariffs are not in code). */
export function borderOpenness(ctx, a, b) {
  if (!a || !b || a === b) return 1
  const goods = Object.keys(ctx.ruleset.goods ?? {}); if (!goods.length) return 1
  const grants = axisGrants(ctx)
  return goods.reduce((s, g) => s + ownerTradeFactor(ctx, a, b, g, grants), 0) / goods.length * ((1 - tariffRate(ctx, a, b, null, 'export')) * (1 - tariffRate(ctx, b, a, null, 'import')) + (1 - tariffRate(ctx, b, a, null, 'export')) * (1 - tariffRate(ctx, a, b, null, 'import'))) / 2
    * (ctx.state.admin?.governments?.[a]?.borderPolicy ?? 1) * (ctx.state.admin?.governments?.[b]?.borderPolicy ?? 1) }
