// administration/observation.js — what the Government knows of its own off-slate escalation, and audits (kb administration__kb.md, Rule 8 and Informational actions).
// A stamp is presentation only: nothing in the simulation reads `gov.observationCache`.
import { isListed } from './step.js'

const turnOf = ctx => ctx.state.meta.turn
/** Observation the Government needs on a Region to see it live: `observe.liveThresholdPerPop` × population. An audit of the Region costs exactly this, for one turn. */
export const liveThreshold = (ctx, region) => ctx.T('observe.liveThresholdPerPop') * ctx.derive.worldmap.regionProvinces(region).reduce((s, p) => s + ctx.state.world.provinces[p].population, 0)
const auditsNow = (ctx, country) => (ctx.state.admin.governments[country]?.audits ?? []).filter(a => a.turn === turnOf(ctx))
/** A cell investigated this turn (`investigateCell`) is seen live like an audited Region, for that cell only. */
const investigated = (ctx, country, cell) => auditsNow(ctx, country).some(a => a.cell === cell)
/** Cost of investigating one cell: the live threshold scaled to the cell's own people. */
export const cellThreshold = (ctx, cell) => ctx.T('observe.liveThresholdPerPop') * (ctx.state.polity.cells[cell]?.population ?? 0)
/** What the Government sees of a cell right now: 'live' (Region observed enough, audited, or the cell investigated) | 'estimated' | 'unseen'. Presentation only. */
export function cellSeen(ctx, country, cell) {
  const region = regionOf(ctx, cell), need = liveThreshold(ctx, region), now = seenAt(ctx, country, region)
  if (investigated(ctx, country, cell) || auditsNow(ctx, country).some(a => a.region === region) || now >= need) return 'live'
  return now >= ctx.T('observe.estimateFraction') * need ? 'estimated' : 'unseen' }
export const auditDraw = (ctx, country) => auditsNow(ctx, country).reduce((s, a) => s + a.cost, 0)

const seenAt = (ctx, country, region) => ctx.derive.diplomacy?.observationAt ? ctx.derive.diplomacy.observationAt(country, region) : Infinity
const regionOf = (ctx, cell) => ctx.state.polity.cells[cell]?.region

/** Step 6, after the slate: remember the escalation of every live Question the Government sees live this turn (by its Observation or by an audit). */
export function recordObservations(ctx) {
  const P = ctx.state.polity
  for (const q of ctx.derive.polity.questions()) {
    const region = regionOf(ctx, q.cell), country = ctx.derive.worldmap.regionOwner(region), g = ctx.state.admin.governments[country]; if (!g) continue
    const audited = auditsNow(ctx, country).some(a => a.region === region || a.cell === q.cell), k = `${q.cell}|${q.need}`
    if (isListed(ctx, q, g) || audited || seenAt(ctx, country, region) >= liveThreshold(ctx, region)) (g.observationCache ??= {})[k] = { turn: turnOf(ctx), audited, rung: P.rung[k] ?? 0, momentum: P.momentum[k] ?? 0 } } }

/** {stamp: 'live'|'estimated'|'stale'|'unknown', rung, momentum, asOfTurn} of one Question. 'estimated' knows the rung only; 'stale' repeats what was last seen. */
export function observedEscalation(ctx, country, q) {
  const k = `${q.cell}|${q.need}`, g = ctx.state.admin.governments[country], region = regionOf(ctx, q.cell), seen = g?.observationCache?.[k]
  const rung = ctx.state.polity.rung[k] ?? 0, momentum = ctx.state.polity.momentum[k] ?? 0, need = liveThreshold(ctx, region), now = seenAt(ctx, country, region)
  if (!g || isListed(ctx, q, g) || now >= need || (seen?.audited && seen.turn >= turnOf(ctx) - 1) || investigated(ctx, country, q.cell)) return { stamp: 'live', rung, momentum, asOfTurn: turnOf(ctx) }
  if (now >= ctx.T('observe.estimateFraction') * need) return { stamp: 'estimated', rung, momentum: null, asOfTurn: turnOf(ctx) }
  return seen ? { stamp: 'stale', rung: seen.rung, momentum: seen.momentum, asOfTurn: seen.turn } : { stamp: 'unknown', rung: null, momentum: null, asOfTurn: null } }

export function registerObservationActions(reg) {
  const no = m => ({ ok: false, reasons: [m] })
  // Investigating a lead (kb administration rev 9, proposed 2026-12-19): the cell-sized audit. There are no rumor objects; a "rumor" is a lead about one cell, and the Government looks into that cell.
  reg.register({ id: 'investigateCell', module: 'administration', class: 'event', gateDomain: () => null, defaultVisibility: 'covert', costs: () => [], axisLoads: {}, affectedCells: () => [],
    validate: (ctx, a) => {
      const country = a.actor.country, cell = a.params?.cell, c = ctx.state.polity.cells[cell]
      if (a.actor.kind !== 'government' || !ctx.state.admin.governments[country]) return no('a Government order is required')
      if (!c || ctx.derive.worldmap.regionOwner(regionOf(ctx, cell)) !== country) return no('not a cell of your Country')
      if (investigated(ctx, country, cell) || auditsNow(ctx, country).some(x => x.region === regionOf(ctx, cell))) return no('this cell is already being looked into')
      return cellThreshold(ctx, cell) <= ctx.derive.administration.observationSupply(country) ? { ok: true } : no('not enough free Observation') },
    apply: (ctx, a) => { const g = ctx.state.admin.governments[a.actor.country], cell = a.params.cell
      g.audits = [...auditsNow(ctx, a.actor.country), { cell, turn: turnOf(ctx), cost: cellThreshold(ctx, cell) }]; ctx.bump() } })
  reg.register({ id: 'commissionAudit', module: 'administration', class: 'event', gateDomain: () => null, defaultVisibility: 'covert', costs: () => [], axisLoads: {}, affectedCells: () => [],
    validate: (ctx, a) => {
      const country = a.actor.country, region = a.params?.region
      if (a.actor.kind !== 'government' || !ctx.state.admin.governments[country]) return no('a Government order is required')
      if (!region || ctx.derive.worldmap.regionOwner(region) !== country) return no('not a Region of your Country')
      if (auditsNow(ctx, country).some(x => x.region === region)) return no('this Region is already being audited')
      return liveThreshold(ctx, region) <= ctx.derive.administration.observationSupply(country) ? { ok: true } : no('not enough free Observation') },
    apply: (ctx, a) => { const g = ctx.state.admin.governments[a.actor.country], region = a.params.region
      g.audits = [...auditsNow(ctx, a.actor.country), { region, turn: turnOf(ctx), cost: liveThreshold(ctx, region) }]; ctx.bump() } })
}
