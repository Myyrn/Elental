// war/naval.js — alpha naval scope (kb war__kb.md, Naval scope): sea lanes carry transport and supply only, limited by the Ships good (unless a scenario frees the lanes). No fleets, no naval pool.
export const NAVAL_DEFAULTS = { 'war.sea.menPerShip': 100, 'war.sea.wear': 0.1, 'war.sea.needShips': 1 }                 // placeholders (numbers pass)
const TK = (ctx, k) => ctx.ruleset?.tuning?.[k]?.value ?? NAVAL_DEFAULTS[k]
/** Sea lane ends by province, from one pass over the edges. A search over many provinces builds it once and hands it to `lanesFrom` / `isLane`; never kept between calls. */
export function laneIndex(ctx) {
  const out = new Map(), add = (p, q) => { const list = out.get(p); if (list) list.push(q); else out.set(p, [q]) }
  for (const e of Object.values(ctx.state.world.edges)) if (e.type === 'sea_lane') { add(e.a, e.b); if (e.b !== e.a) add(e.b, e.a) }
  return out }
/** The other ends of the sea lanes at `p` that are not simply next door (those are ordinary land movement). */
export function lanesFrom(ctx, p, lanes = laneIndex(ctx)) {
  const ends = lanes.get(p); if (!ends) return []
  const near = new Set(ctx.derive.worldmap.neighbors(p))
  return ends.filter(q => !near.has(q)).sort() }
export const isLane = (ctx, a, b, lanes) => lanesFrom(ctx, a, lanes).includes(b)
/** Ships a Country can put to use: its Government inventory and the stock lying in its provinces. */
export function shipsHeld(ctx, country) {
  const inv = ctx.state.admin?.governments?.[country]?.inventory?.Ships ?? 0
  return inv + Object.entries(ctx.state.world.provinces).reduce((s, [id, p]) => s + (p.owner === country ? ctx.state.economy?.warehouses?.[id]?.stock?.Ships ?? 0 : 0), 0) }
export const shipsNeeded = (ctx, army) => Math.ceil((army.units ?? []).reduce((s, id) => s + ctx.state.war.units[id].n, 0) / TK(ctx, 'war.sea.menPerShip'))
const needsShips = ctx => TK(ctx, 'war.sea.needShips') > 0
export const canSail = (ctx, army) => !needsShips(ctx) || (!!army?.owner && shipsHeld(ctx, army.owner) >= Math.max(1, shipsNeeded(ctx, army)))
/** A crossing wears out a share of the Ships that carried it (inventory first, then warehouses by province id). */
export function wearShips(ctx, army) {
  if (!needsShips(ctx)) return
  let left = shipsNeeded(ctx, army) * TK(ctx, 'war.sea.wear')
  const stocks = [ctx.state.admin?.governments?.[army.owner]?.inventory, ...Object.keys(ctx.state.world.provinces).sort().filter(id => ctx.state.world.provinces[id].owner === army.owner).map(id => ctx.state.economy?.warehouses?.[id]?.stock)]
  for (const s of stocks) { if (left <= 0) break; if (!s?.Ships) continue; const t = Math.min(left, s.Ships); s.Ships -= t; left -= t } }
