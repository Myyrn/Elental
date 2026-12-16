// administration/observation.js — what the Government knows of its own off-slate escalation, and audits (kb administration__kb.md, Rule 8 and Informational actions).
// A stamp is presentation only: nothing in the simulation reads `gov.observationCache`.
import { isListed } from './step.js'

const turnOf = ctx => ctx.state.meta.turn
/** Observation the Government needs on a Region to see it live: `observe.liveThresholdPerPop` × population. An audit of the Region costs exactly this, for one turn. */
export const liveThreshold = (ctx, region) => ctx.T('observe.liveThresholdPerPop') * ctx.derive.worldmap.regionProvinces(region).reduce((s, p) => s + ctx.state.world.provinces[p].population, 0)
const auditsNow = (ctx, country) => (ctx.state.admin.governments[country]?.audits ?? []).filter(a => a.turn === turnOf(ctx))
export const auditDraw = (ctx, country) => auditsNow(ctx, country).reduce((s, a) => s + a.cost, 0)

const seenAt = (ctx, country, region) => ctx.derive.diplomacy?.observationAt ? ctx.derive.diplomacy.observationAt(country, region) : Infinity
const regionOf = (ctx, cell) => ctx.state.polity.cells[cell]?.region

/** Step 6, after the slate: remember the escalation of every live Question the Government sees live this turn (by its Observation or by an audit). */
export function recordObservations(ctx) {
  const P = ctx.state.polity
  for (const q of ctx.derive.polity.questions()) {
    const region = regionOf(ctx, q.cell), country = ctx.derive.worldmap.regionOwner(region), g = ctx.state.admin.governments[country]; if (!g) continue
    const audited = auditsNow(ctx, country).some(a => a.region === region), k = `${q.cell}|${q.need}`
    if (isListed(q, g) || audited || seenAt(ctx, country, region) >= liveThreshold(ctx, region)) (g.observationCache ??= {})[k] = { turn: turnOf(ctx), audited, rung: P.rung[k] ?? 0, momentum: P.momentum[k] ?? 0 } } }

/** {stamp: 'live'|'estimated'|'stale'|'unknown', rung, momentum, asOfTurn} of one Question. 'estimated' knows the rung only; 'stale' repeats what was last seen. */
export function observedEscalation(ctx, country, q) {
  const k = `${q.cell}|${q.need}`, g = ctx.state.admin.governments[country], region = regionOf(ctx, q.cell), seen = g?.observationCache?.[k]
  const rung = ctx.state.polity.rung[k] ?? 0, momentum = ctx.state.polity.momentum[k] ?? 0, need = liveThreshold(ctx, region), now = seenAt(ctx, country, region)
  if (!g || isListed(q, g) || now >= need || (seen?.audited && seen.turn >= turnOf(ctx) - 1)) return { stamp: 'live', rung, momentum, asOfTurn: turnOf(ctx) }
  if (now >= ctx.T('observe.estimateFraction') * need) return { stamp: 'estimated', rung, momentum: null, asOfTurn: turnOf(ctx) }
  return seen ? { stamp: 'stale', rung: seen.rung, momentum: seen.momentum, asOfTurn: seen.turn } : { stamp: 'unknown', rung: null, momentum: null, asOfTurn: null } }

export function registerObservationActions(reg) {
  const no = m => ({ ok: false, reasons: [m] })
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
