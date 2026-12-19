// economics/actions.js — the Government's economic Events: governmentSell and governmentGrant (economics__kb Rule 23, 2026-11-09), mint (Money, 2026-11-02), borrow (Credit), defaultDebt (Credit: Default/Repudiate, 2026-12-04).
// Spec: economics__spec.md (Government as seller / grantor, Money, Credit). WRITTEN, NOT YET RUN. All five are Government-only Events, ungated and public (spec decisions, awaiting OK).
import { covers } from '../../kernel/scope.js'
import { registerTradeActions } from './trade.js'
import { registerPlanningActions } from './planning.js'
import { registerTreasuryActions } from './treasury.js'
import { registerRitualActions } from './ritual.js'
import { registerLeverActions } from './levers.js'
import { registerCellEconomy } from './cellActs.js'
import { scopeCtx } from '../administration/module.js'
import { addOpinionMod } from '../polity/cellstate.js'
import { opinionModDecay } from '../polity/transfer.js'
const sum = a => a.reduce((s, x) => s + x, 0)
export const METAL = 'Refined Precious Metals'
export const ECON_GOV_DEFAULTS = { 'grant.opinion': 1 }                       // placeholder; falls back to this until it is in tuning.defaults.json
export const econGovKey = (ctx, k) => ctx.ruleset?.tuning?.[k]?.value ?? ECON_GOV_DEFAULTS[k]
const no = reason => ({ ok: false, reasons: [reason] })
const govOf = (ctx, a) => (a.actor?.kind === 'government' ? ctx.state.admin.governments[a.actor.country] ?? null : null)

/** The populated cells of the Country that a scope covers (the shared scope syntax; kernel/scope.js `covers`). */
export function grantTargets(ctx, country, scope) {
  const sc = scopeCtx(ctx, country), cells = ctx.state.polity.cells
  return sc.cellKeys().filter(k => (cells[k]?.population ?? 0) > 0 && covers(scope, k, sc)) }

/** Sell `qty` of `good` from the Government inventory into the market of `province`. Only what fits the warehouse is sold; the price is the last derived price of the zone (base × price level before any), the pressure follows in this turn's price pass.
 *  Returns {sold, price, proceeds}. */
export function sellGoods(ctx, country, good, qty, province) {
  const g = ctx.state.admin.governments[country], store = (ctx.state.economy.warehouses[province] ??= { capacity: null, stock: {} })
  const room = store.capacity == null ? Infinity : Math.max(0, store.capacity - sum(Object.values(store.stock))), sold = Math.min(qty, room)
  if (!(sold > 0)) return { sold: 0, price: 0, proceeds: 0 }
  const zone = ctx.derive.economics.zoneOf(province), price = ctx.state.economy.lastMarket?.[zone]?.[good]?.price ?? ctx.ruleset.goods[good].baseValue * ctx.derive.economics.priceLevel()
  g.inventory[good] -= sold; store.stock[good] = (store.stock[good] ?? 0) + sold; g.ledger = (g.ledger ?? 0) + sold * price
  return { sold, price, proceeds: sold * price } }

/** Grant `qty` of `good` in kind to the cells of `scope`, shared by population: goods go to `cell.provision` (eaten first by the cascade) and each cell gets a decaying positive Opinion modifier sized like a loss share. No Ledger flow. Returns the number of cells served. */
export function grantGoods(ctx, country, good, qty, scope) {
  const cells = ctx.state.polity.cells, ks = grantTargets(ctx, country, scope), tot = sum(ks.map(k => cells[k].population)), base = ctx.ruleset.goods[good].baseValue, turn = ctx.state.meta.turn
  if (!ks.length || !(tot > 0)) return 0
  for (const k of ks) { const c = cells[k], q = qty * c.population / tot, v = q * base
    ;(c.provision ??= {})[good] = (c.provision[good] ?? 0) + q
    addOpinionMod(c, { id: `grant.${turn}.${good}`, value: econGovKey(ctx, 'grant.opinion') * v / ((c.wealth ?? 0) + v + 1e-9), decay: opinionModDecay, turn, source: 'grant' }) }
  ctx.state.admin.governments[country].inventory[good] -= qty
  return ks.length }

/** Mint: coin `q` of the money metal from the Government inventory at `fineness` f: F = q × base / f of face value goes to the Ledger and to the coinage supply; the issuer's record is the face-weighted mean fineness. Returns {face, seigniorage}. */
export function mintCoin(ctx, country, q, f) {
  const g = ctx.state.admin.governments[country], co = ctx.state.economy.coinage, base = ctx.ruleset.goods[METAL].baseValue, face = q * base / f, seigniorage = face - q * base
  g.inventory[METAL] -= q; g.ledger = (g.ledger ?? 0) + face; co.supply += face
  const old = (co.issuers ??= {})[country] ?? { fineness: f, face: 0, seigniorage: 0 }
  co.issuers[country] = { fineness: (old.fineness * old.face + f * face) / (old.face + face), face: old.face + face, seigniorage: old.seigniorage + seigniorage }
  return { face, seigniorage } }

/** Repudiate the Government's debts (economics kb Credit / actions kb: the voluntary Default Event): every obligation whose debtor is `gov:<country>` — or only the ones owed to `creditor`, a cell key — is cancelled,
 *  and each creditor is queued for the SAME hits as an automatic default after the arrears limit (`ctx.polityQueue.defaults`, read by polity step 5 the same turn: an Opinion hit and a Fairness grievance sized by the loss
 *  principal / (wealth + principal)). Returns the number of records repudiated. Spec decision (2026-12-04, to confirm): the whole principal goes, arrears with it; borrowing stays possible. */
export function repudiateGovernmentDebts(ctx, country, creditor) {
  const e = ctx.state.economy, debtor = `gov:${country}`, gone = (e.obligations ?? []).filter(o => o.debtor === debtor && (!creditor || o.creditor === creditor))
  if (!gone.length) return 0
  e.obligations = e.obligations.filter(o => !gone.includes(o))
  const q = (ctx.polityQueue.defaults ??= []); for (const o of gone) q.push({ creditor: o.creditor, debtor: o.debtor, principal: o.principal })
  return gone.length }

export function registerEconomicsActions(reg) {
  registerTradeActions(reg)
  registerPlanningActions(reg)
  registerTreasuryActions(reg)
  registerLeverActions(reg)
  registerRitualActions(reg)
  registerCellEconomy(reg)
  reg.register({ id: 'governmentSell', module: 'economics', class: 'event', gateDomain: () => null, defaultVisibility: 'public', costs: () => [],
    validate: (ctx, a) => { const p = a.params ?? {}, g = govOf(ctx, a)
      if (!g) return no('a Government act')
      if (!ctx.ruleset.goods[p.good]) return no('unknown good'); if (!(p.qty > 0)) return no('the quantity must be above 0')
      if (ctx.state.world.provinces[p.province]?.owner !== a.actor.country) return no('the province must belong to the Country')
      return (g.inventory?.[p.good] ?? 0) >= p.qty - 1e-9 ? { ok: true } : no('not enough of the good in the Government inventory') },
    apply: (ctx, a) => { sellGoods(ctx, a.actor.country, a.params.good, a.params.qty, a.params.province) } })
  reg.register({ id: 'governmentGrant', module: 'economics', class: 'event', gateDomain: () => null, defaultVisibility: 'public', costs: () => [],
    validate: (ctx, a) => { const p = a.params ?? {}, g = govOf(ctx, a)
      if (!g) return no('a Government act')
      if (!ctx.ruleset.goods[p.good]) return no('unknown good'); if (!(p.qty > 0)) return no('the quantity must be above 0')
      if (!p.scope || typeof p.scope !== 'object') return no('a scope is required')
      if ((g.inventory?.[p.good] ?? 0) < p.qty - 1e-9) return no('not enough of the good in the Government inventory')
      return grantTargets(ctx, a.actor.country, p.scope).length ? { ok: true } : no('the scope covers no populated cell of the Country') },
    apply: (ctx, a) => { grantGoods(ctx, a.actor.country, a.params.good, a.params.qty, a.params.scope) } })
  reg.register({ id: 'mint', module: 'economics', class: 'event', gateDomain: () => null, defaultVisibility: 'public', costs: () => [],
    validate: (ctx, a) => { const p = a.params ?? {}, g = govOf(ctx, a)
      if (!g) return no('a Government act')
      if (!ctx.ruleset.goods[METAL]) return no('the ruleset has no money metal')
      if (!(p.metal > 0)) return no('the quantity of metal must be above 0'); if (!(p.fineness > 0 && p.fineness <= 1)) return no('fineness must be in (0, 1]')
      return (g.inventory?.[METAL] ?? 0) >= p.metal - 1e-9 ? { ok: true } : no('not enough metal in the Government inventory') },
    apply: (ctx, a) => { mintCoin(ctx, a.actor.country, a.params.metal, a.params.fineness) } })
  reg.register({ id: 'borrow', module: 'economics', class: 'event', gateDomain: () => null, defaultVisibility: 'public', costs: () => [],
    validate: (ctx, a) => (!govOf(ctx, a) ? no('a Government act') : a.params?.amount > 0 ? { ok: true } : no('the amount must be above 0')),
    apply: (ctx, a) => { ctx.state.admin.governments[a.actor.country].borrowRequest = a.params.amount } })           // this turn's demand: cleared by creditClearing (step 3), reset afterwards
  // defaultDebt {creditor?}: the voluntary Default. Ungated (kb: "gated by any covering Right"; no Veto domain is defined for it, so none covers it: spec decision), public (a state-level act).
  reg.register({ id: 'defaultDebt', module: 'economics', class: 'event', gateDomain: () => null, defaultVisibility: 'public', costs: () => [],
    validate: (ctx, a) => { const g = govOf(ctx, a), c = a.params?.creditor
      if (!g) return no('a Government act')
      if (c !== undefined && !ctx.state.polity.cells[c]) return no('unknown creditor cell')
      const debtor = `gov:${a.actor.country}`
      return (ctx.state.economy.obligations ?? []).some(o => o.debtor === debtor && (c === undefined || o.creditor === c)) ? { ok: true } : no('the Government owes nothing to repudiate') },
    apply: (ctx, a) => { repudiateGovernmentDebts(ctx, a.actor.country, a.params?.creditor) } })           // before step 3: debt service no longer sees the records; polity step 5 reads the hits the same turn
}
