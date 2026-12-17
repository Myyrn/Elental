// engine/preview.js — preview, End Turn Preflight and action listing. Pure: every run works on a clone.
// Spec: actions__spec.md "Determinism and preview".
import { resolveTurn, makeCtx } from './engine.js'

const sum = a => a.reduce((s, x) => s + x, 0), EPS = 1e-6
const INTERNAL = new Set(['ratifyTreaty', 'aiMemo'])                    // queued by the engine or the AI, never by a player
const DIALS = [['control', 'controlResult', 'controlSupply'], ['observation', 'observationResult', 'observationSupply']]

export const governmentTypes = registry => [...registry.types.values()].filter(t => !t.cellAvailability && !INTERNAL.has(t.id))

/** Action types open to an actor. A Government gets every Government type (per-target validity is what preview answers);
 *  a cell gets the cell types with `available` from its rung and granted Rights. */
export function listActions(ctx, actor) {
  const base = t => ({ id: t.id, module: t.module, class: t.class, visibility: t.defaultVisibility ?? 'public', thresholdBound: !!t.thresholdBound })
  if (actor?.kind !== 'cell') return governmentTypes(ctx.registry).map(t => ({ ...base(t), gated: !!t.gateDomain }))
  if (!ctx.state.polity.cells[actor.key]) return []
  const rung = ctx.derive.polity.cellRung(actor.key)
  return ctx.registry.cellTypes().map(t => ({ ...base(t), availability: t.cellAvailability,
    available: (t.minRung ?? 0) <= rung && (t.cellAvailability !== 'granted' || ctx.derive.polity.right(actor.key, t.requiresRight) === true) }))
}

function dryRun(state, ruleset, orders, viewer, {modules, registry}) {
  if (!state.countries[viewer]) throw new Error(`preview needs a viewer Country, got ${viewer}`)
  const all = orders.map((o, i) => ({ id: `preview.${i}`, visibility: 'public', ...o }))
  const own = all.filter(o => o.actor?.country === viewer)
  const r = resolveTurn(state, ruleset, own, { modules, registry, viewer, dryRun: true })
  return { all, own, ...r, ctx: makeCtx(structuredClone(r.state), ruleset, { modules, registry, start: r.state }) }
}

/** Only facts about the viewer's own orders, purse and pools leave this function: never other Countries, other actors'
 *  decisions or battle results. Figures are estimates (no shocks, no AI or cell acts). */
function summarise({ all, report, ctx }, viewer) {
  const orderStatus = o => {
    const base = { id: o.id, type: o.type }
    if (o.actor?.country !== viewer) return { ...base, status: 'rejected', reasons: ['not an act of this Country'] }
    const rej = report.rejected.find(x => x.id === o.id); if (rej) return { ...base, status: 'rejected', reasons: rej.reasons }
    const ref = report.refused.find(x => x.id === o.id); if (ref) return { ...base, status: 'refused', holders: ref.holders }
    const forced = report.entitlementLosses.find(x => x.id === o.id)
    return forced ? { ...base, status: 'forced', holders: forced.holders } : { ...base, status: 'ok' }
  }
  const l = report.ledger[viewer]
  const truncated = (l?.entries ?? []).filter(e => e.floor - e.grant > EPS)
  const dials = DIALS.map(([dial, result, supply]) => ({ dial, floors: sum(ctx.derive.administration[result](viewer).rows.map(x => x.floor)), supply: ctx.derive.administration[supply](viewer) }))
  const operations = ctx.state.commitments.filter(c => c.type === 'covert' && c.actor.country === viewer).map(c => ({
    id: c.id, region: c.params.region, committed: c.params.labour, needed: ctx.derive.diplomacy.opThreshold(c.params) }))
  return { viewer, asOfTurn: ctx.state.meta.turn - 1, estimate: true, orders: all.map(orderStatus),
    ledger: l ? { start: l.start, inKind: l.inKind, spent: l.spent, end: l.end, upkeepUnmet: l.upkeepUnmet,
      unfunded: sum(truncated.map(e => e.floor - e.grant)), truncated } : null,
    dials, operations }
}

export const preview = (state, ruleset, orders, viewer, deps) => summarise(dryRun(state, ruleset, orders, viewer, deps), viewer)

/** Advisory warnings for End Turn; they never block. */
export function preflight(state, ruleset, orders, viewer, deps) {
  const p = preview(state, ruleset, orders, viewer, deps), out = []
  if (p.ledger?.unfunded > EPS) out.push({ kind: 'ledgerShortfall', unfunded: p.ledger.unfunded, upkeepUnmet: p.ledger.upkeepUnmet, truncated: p.ledger.truncated, offer: 'borrow' })
  for (const d of p.dials) if (d.floors > d.supply + EPS) out.push({ kind: 'floorsAboveOutput', ...d })
  for (const o of p.orders) if (o.status !== 'ok') out.push({ kind: { refused: 'refusedAtGating', rejected: 'invalidOrder', forced: 'forcedThroughVeto' }[o.status], order: o.id, type: o.type, ...(o.holders ? { holders: o.holders } : { reasons: o.reasons }) })
  for (const o of p.operations) if (o.committed < o.needed - EPS) out.push({ kind: 'belowThreshold', ...o })
  if (!orders.some(o => o.actor?.country === viewer)) out.push({ kind: 'emptyTray' })
  return out
}
