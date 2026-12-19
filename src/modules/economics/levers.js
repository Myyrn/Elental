// economics/levers.js — the Government's levers on supply (economics__kb "Supply response", Government levers, confirmed 2026-12-19): a standing price band per good
// (buy below a floor, sell above a ceiling) and a per-unit production subsidy. The third lever, the planning-posture tilt of the profit signal, is in adapt.js.
// Both levers spend only a share of the start-of-turn Ledger (so they cannot starve the mandatory upkeep): `ctx.scratch.lever[country] = {spend, proceeds}`, read by ledgerUpdate. All numbers are placeholders.
import { purchase, buyQuote } from './trade.js'
const sum = a => a.reduce((s, x) => s + x, 0)
export const LEVER_DEFAULTS = { 'band.step': 0.25, 'band.budgetShare': 0.2, 'subsidy.budgetShare': 0.3 }
export const leverKey = (ctx, k) => ctx.ruleset?.tuning?.[k]?.value ?? LEVER_DEFAULTS[k]
const gov = (ctx, c) => ctx.state.admin.governments[c]
export const subsidyOf = (ctx, country, good) => gov(ctx, country)?.subsidies?.[good] ?? 0
const book = (ctx, country) => ((ctx.scratch.lever ??= {})[country] ??= { spend: 0, proceeds: 0 })
const capitalOf = (ctx, country) => ctx.derive.countries?.capital?.(country) ?? Object.entries(ctx.state.world.provinces).filter(([, p]) => p.owner === country).map(([id]) => id).sort()[0]

export function registerLeverActions(reg) {
  const govOf = (ctx, a) => (a.actor?.kind === 'government' ? gov(ctx, a.actor.country) ?? null : null), no = r => ({ ok: false, reasons: [r] })
  const known = (ctx, good) => ctx.ruleset.goods[good] && !ctx.ruleset.goods[good].numeraire
  const num = v => v === null || v === undefined || (typeof v === 'number' && v >= 0)
  reg.register({ id: 'setPriceBand', module: 'economics', class: 'dial', gateDomain: () => null, defaultVisibility: 'public', costs: () => [],
    validate: (ctx, a) => { const p = a.params ?? {}
      if (!govOf(ctx, a)) return no('a Government act'); if (!known(ctx, p.good)) return no('a known good, not the money metal')
      if (!num(p.floor) || !num(p.ceiling)) return no('floor and ceiling are prices of 0 or more, or null')
      return p.floor != null && p.ceiling != null && p.floor > p.ceiling ? no('the floor must not exceed the ceiling') : { ok: true } },
    apply: (ctx, a) => { const g = govOf(ctx, a), { good, floor = null, ceiling = null } = a.params; g.priceBands ??= {}
      if (floor == null && ceiling == null) delete g.priceBands[good]; else g.priceBands[good] = { floor, ceiling } } })
  reg.register({ id: 'setSubsidy', module: 'economics', class: 'dial', gateDomain: () => null, defaultVisibility: 'public', costs: () => [],
    validate: (ctx, a) => (!govOf(ctx, a) ? no('a Government act') : !known(ctx, a.params?.good) ? no('a known good, not the money metal') : a.params.perUnit >= 0 ? { ok: true } : no('the subsidy per unit must be 0 or more')),
    apply: (ctx, a) => { const g = govOf(ctx, a); g.subsidies ??= {}; if (a.params.perUnit > 0) g.subsidies[a.params.good] = a.params.perUnit; else delete g.subsidies[a.params.good] } })
}

/** After the price pass: in the zone of its capital the Government buys a share (`band.step`) of the surplus when a good's price is under its floor, and sells a share of the shortfall from
 *  its inventory when it is over the ceiling, at the derived price. Buying draws on a share of the start-of-turn Ledger (`band.budgetShare`); sales go to the Ledger like `governmentSell`.
 *  `h` = { stock(zone, good), add(zone, good, qty) } over the zone's warehouses (step.js). */
export function applyPriceBands(ctx, h, L0) {
  for (const country of Object.keys(ctx.state.admin.governments).sort()) { const g = gov(ctx, country), bands = g.priceBands; if (!bands || !Object.keys(bands).length) continue
    const p = capitalOf(ctx, country); if (!p) continue
    const zone = ctx.derive.economics.zoneOf(p), b = book(ctx, country), room = () => Math.max(0, leverKey(ctx, 'band.budgetShare') * (L0[country] ?? 0) - b.spend), step = leverKey(ctx, 'band.step')
    for (const good of Object.keys(bands).sort()) { const { floor, ceiling } = bands[good], m = ctx.state.economy.lastMarket?.[zone]?.[good]; if (!m) continue
      if (floor != null && m.price < floor) { const got = purchase(ctx, country, good, step * Math.max(0, m.stock - m.demand), p, room()); b.spend += got.cost }
      else if (ceiling != null && m.price > ceiling) { const q = Math.min(g.inventory?.[good] ?? 0, step * Math.max(0, m.demand - m.stock)); if (q > 1e-9) { g.inventory[good] -= q; h.add(zone, good, q); b.proceeds += q * buyQuote(ctx, p, good).price } } } } }

/** Before Requisition: each producing cell of a Country is paid the Country's subsidy per unit it produced, from the Ledger share `subsidy.budgetShare` (pro rata when the share is short). */
export function paySubsidies(ctx, L0, countryOfCell) {
  for (const country of Object.keys(ctx.state.admin.governments).sort()) { const g = gov(ctx, country), subs = g.subsidies; if (!subs || !Object.keys(subs).length) continue
    const dues = []; for (const [k, goods] of Object.entries(ctx.scratch.prod)) if (countryOfCell(k) === country) { const due = sum(Object.entries(goods).map(([good, q]) => (subs[good] ?? 0) * Math.max(0, q))); if (due > 0) dues.push([k, due]) }
    const total = sum(dues.map(x => x[1])), b = book(ctx, country), cap = Math.max(0, leverKey(ctx, 'subsidy.budgetShare') * (L0[country] ?? 0)), f = total > cap ? cap / total : 1
    if (!(total > 0)) continue
    for (const [k, due] of dues) ctx.state.polity.cells[k].wealth += due * f
    b.spend += total * f } }
