// ai/aiTreasury.js — AI Governments' treasury and border acts: borrowing, a standing food purchase, warehouses, border policy (kb ai_econ_politics Rules 15–18).
// Opt-in `ruleset.aiPolity.enabled`. Ordinary registered actions, at most one of each kind per Government per turn. Numbers are placeholders.
import { capacityOf } from '../economics/trade.js'
import { borrowRoom } from '../economics/treasury.js'
import { atWar } from '../war/step.js'
export const AI_TREASURY_DEFAULTS = { 'ai.econ.reserve': 500, 'ai.borrow.floor': 0.5, 'ai.standing.share': 0.1, 'ai.warehouse.fill': 0.8, 'ai.warehouse.amount': 100, 'ai.border.war': 0.5 }
const key = (ctx, k) => ctx.ruleset?.tuning?.[k]?.value ?? AI_TREASURY_DEFAULTS[k]
const byId = (a, b) => (a < b ? -1 : 1), FOOD = ['Bread', 'Preserved Food']

export function aiTreasuryOrders(ctx) {
  if (ctx.ruleset?.aiPolity?.enabled !== true) return []
  const out = [], turn = ctx.state.meta.turn, P = ctx.state.world.provinces
  for (const country of Object.keys(ctx.state.countries).sort()) {
    const co = ctx.state.countries[country], g = ctx.state.admin?.governments?.[country]
    if ((ctx.onlyCountry && country !== ctx.onlyCountry) || co.isPlayer || co.mergedInto || co.dissolved !== undefined || !g) continue
    const order = (type, params, tag = type) => ({ id: `ai.${country}.${tag}.${turn}`, actor: { kind: 'government', country }, type, params })
    const add = o => { const ok = ctx.registry.get(o.type).validate(ctx, { actor: o.actor, params: o.params }).ok; if (ok) out.push(o); return ok }
    const reserve = key(ctx, 'ai.econ.reserve'), ledger = g.ledger ?? 0, spare = ledger - reserve

    // 15 borrowing: short of money (upkeep went unmet last turn, or the Ledger is under part of the reserve) -> borrow up to the reserve, within the ceiling
    if ((g.upkeepFraction ?? 0) > 0 || ledger < reserve * key(ctx, 'ai.borrow.floor')) { const amount = Math.min(borrowRoom(ctx, country), reserve - ledger); if (amount > 1e-9) add(order('borrow', { amount })) }

    // 16 standing spending: one standing `buy:<food>` item sized to a share of the spare Ledger keeps the store that Rule 13 draws on filled; none without spare money
    const food = FOOD.find(f => ctx.ruleset.goods[f]), dial = g.spendingDial ?? { entries: [] }, id = `buy:${food}`
    if (food) { const have = dial.entries.find(e => e.target?.kind === 'item' && e.target.id === id), want = spare > 0 ? spare * key(ctx, 'ai.standing.share') : 0
      if (Math.abs((have?.floor ?? 0) - want) > 0.25 * Math.max(want, have?.floor ?? 0, 1e-9) && (have || want > 0)) {
        const rest = dial.entries.filter(e => e !== have)
        add(order('setSpendingDial', { entries: want > 0 ? [...rest, { target: { kind: 'item', id }, floor: want, priority: 5, surplusWeight: 0 }] : rest, reserve: dial.reserve ?? 0, sink: dial.sink ?? 'keep' })) } }

    // 17 warehouses: where stores are nearly full, the fullest populous province gets more capacity (while there is spare money)
    const amount = key(ctx, 'ai.warehouse.amount')
    if (spare >= amount) { const fill = p => { const cap = capacityOf(ctx, p), s = ctx.state.economy.warehouses[p]?.stock ?? {}; return cap > 0 ? Object.values(s).reduce((a, b) => a + b, 0) / cap : 0 }
      const full = Object.keys(P).filter(p => P[p].owner === country && fill(p) >= key(ctx, 'ai.warehouse.fill')).sort((a, b) => P[b].population * fill(b) - P[a].population * fill(a) || byId(a, b))
      for (const province of full) if (add(order('buildWarehouse', { province, amount }))) break }

    // 18 border policy: half-open while at war with anyone, fully open otherwise
    const enemies = Object.keys(ctx.state.countries).filter(o => o !== country && ctx.state.war && atWar(ctx, country, o)), want = enemies.length ? key(ctx, 'ai.border.war') : 1
    if (Math.abs((g.borderPolicy ?? 1) - want) > 1e-9) add(order('setBorderPolicy', { openness: want }))
  }
  return out }
