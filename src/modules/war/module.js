import { stepShowOfForce, showOfForce } from './showOfForce.js'
import { upkeepMult } from './kinds.js'
import { armyPosition } from './positions.js'
import { stepStandingCost, standingBurden } from './standing.js'
import { standingPetitions } from './mobilization.js'
import { retinueBoost } from './retinue.js'
import { runBattlePlans } from './plans.js'
import { controlState, siegeReadout, occupationReadout, occupationControlCost } from './readouts.js'
import { step4, atWar, armyStrength, cellsIn, logScore } from './step.js'
import { stance, approves } from '../../kernel/stance.js'
import { isBloc, martialCost, resolveInternalPeace, activeBlocs, internalSatisfaction, checkInternalTerm, internalPeaceImpact, enactInternalPeace, dissolveCountry } from './internal.js'
const sum = a => a.reduce((s, x) => s + x, 0)
const W = ctx => ctx.state.war
const cellsOfCountry = (ctx, c) => Object.values(ctx.state.polity.cells).filter(x => ctx.derive.worldmap.regionOwner(x.region) === c)
/** Population sympathy favours the occupier as a liberator (kb Occupation): the cell's Nation holds it higher than the owner by more than `war.liberator.margin`. Rebel blocs are not Countries. */
export const liberates = (ctx, nation, p, occupier) => { const owner = ctx.state.world.provinces?.[p]?.owner, sy = ctx.derive.countries?.sympathy
  if (!sy || !owner || owner === occupier || isBloc(ctx, occupier)) return false
  return sy(nation, occupier) - sy(nation, owner) > (ctx.ruleset.tuning?.['war.liberator.margin']?.value ?? 0.5) }
export const occupiedShare = (ctx, key) => { const [nation, , region] = key.split('|'), ps = ctx.derive.worldmap.regionProvinces(region)
  const tot = sum(ps.map(p => ctx.derive.worldmap.presence(p, nation))); return tot ? sum(ps.filter(p => { const o = W(ctx).occupations[p]; return o && !(isBloc(ctx, o.occupier) && ctx.state.polity.cells[key]?.flags?.rebel === o.occupier) && !liberates(ctx, nation, p, o.occupier) }).map(p => ctx.derive.worldmap.presence(p, nation))) / tot : 0 }
export const exhaustion = (ctx, key) => ctx.state.polity.cells[key].warHarm ?? 0                    // read-only: war-attributable grievance, never an input
export function countryExhaustion(ctx, country) { const cs = cellsOfCountry(ctx, country), pop = sum(cs.map(c => c.population)) || 1; return sum(cs.map(c => (c.warHarm ?? 0) * c.population)) / pop }
export function warScore(ctx, side) {                                                                // running signed total of per-cell harm; context only
  let s = 0; for (const e of W(ctx).score) { const k = e.harm?.killed ?? e.harm?.turns ?? 0, target = ctx.derive.worldmap.regionOwner(ctx.state.polity.cells[e.cells[0]]?.region); if (!target) continue
    if (e.side === side && target !== side) s += k; else if (e.side !== side && target === side) s -= k } return s }
export function peaceEvaluation(ctx, side, enemy, terms) {                                           // willingness to ACCEPT peace: weak/exhausted -> yes, strong + terms costly -> no; WarScore is only the modifier
  const own = sum(Object.values(W(ctx).armies).filter(a => a.owner === side).map(a => armyStrength(ctx, a))), foe = sum(Object.values(W(ctx).armies).filter(a => a.owner === enemy).map(a => armyStrength(ctx, a)))
  const myProvs = Object.values(ctx.state.world.provinces).filter(p => p.owner === side).length || 1, cede = (terms.cede ?? []).filter(c => c.from === side).length / myProvs, gain = (terms.cede ?? []).filter(c => c.to === side).length / myProvs
  return stance(side, terms, ctx, { selfInterest: () => (0.5 - own / (own + foe + 1e-9)) + ctx.T('war.peace.exh') * countryExhaustion(ctx, side) - ctx.T('war.peace.cede') * cede + ctx.T('war.peace.cede') * gain - ctx.T('war.peace.treaty') * (terms.treaties ?? []).filter(t => (t.kind === 'Dependency' ? t.subject : t.kind === 'Demand' ? t.to : t.kind === 'Sanction' ? t.target ?? t.to : t.target) === side).length,
    modifier: () => 1 + ctx.T('war.peace.scoreWeight') * Math.tanh(warScore(ctx, side) / 50) }) }
/** A ratified peace: its treaty terms are installed, its cessions change the province owner (Regions re-derive at step 8), the Occupation of both sides is removed and the war ends.
 *  Shared by the one-shot `proposePeace` handler and by a concluded Peace Conference session (diplomacy/negotiation.js, via `services.war.enactPeace`).
 *  A cession is carried out only if the province still belongs to the ceding side (`from`; proposed 2026-12-04, war__kb Peace Conference rev 4); a cession without `from` is not checked. Returns `{struck: [province, …]}` for the cessions that were not carried out. */
export function enactPeace(ctx, w, terms) {
  const struck = []
  for (const t of terms.treaties ?? []) ctx.services.diplomacy?.installTreaty(t)                                 // treaty terms of the Peace Conference (e.g. Dependency, Sanction)
  for (const c of terms.cede ?? []) { const p = ctx.state.world.provinces[c.province]                           // Countries-level change; Regions re-derive at step 8
    if (p && (c.from === undefined || p.owner === c.from)) p.owner = c.to; else struck.push(c.province) }
  for (const p of Object.keys(W(ctx).occupations)) { const o = W(ctx).occupations[p]; if ([w.a, w.b].includes(o.occupier)) delete W(ctx).occupations[p] }   // occupation removal on ratified peace
  w.active = false; w.ended = ctx.state.meta.turn
  return { struck } }
const handlers = {
  'war.declared': () => {},
  'war.hostilitiesBegin': (ctx, { war }) => { const w = W(ctx).wars.find(x => x.id === war); if (w && !w.ended) w.active = true },
  'war.peaceResolve': (ctx, { war, proposer, terms }) => { const w = W(ctx).wars.find(x => x.id === war); if (!w || !w.active) return
    if (w.internal) return resolveInternalPeace(ctx, w, terms)                                                       // rebel Peace Conference: Rights/Duties terms, secession = Formation
    const other = w.a === proposer ? w.b : w.a, ok = approves(peaceEvaluation(ctx, other, proposer, terms), ctx)      // the proposer accepts its own terms; the receiver judges them
    w.lastProposal = { turn: ctx.state.meta.turn, accepted: ok }; if (!ok) return
    const r = enactPeace(ctx, w, terms); if (r.struck.length) w.lastProposal.struck = r.struck } }
/** military upkeep demand per supply-source province: [{province, good, qty}] — Economics adds it to zone demand and reserves it in the cascade */
export function upkeepBySource(ctx) { const out = []
  for (const a of Object.values(W(ctx).armies)) for (const id of a.units) { const u = W(ctx).units[id]; for (const [g, q] of Object.entries(ctx.ruleset.pools[u.pool].combat.upkeep)) out.push({ province: a.src ?? a.position, good: g, qty: q * u.n * upkeepMult(ctx, u) }) }
  return out }
export const warModule = { id: 'war', steps: { 4: ctx => { runBattlePlans(ctx); step4(ctx); stepShowOfForce(ctx); stepStandingCost(ctx) } }, handlers, derive: { martialCost: (ctx, c) => martialCost(ctx, c) + occupationControlCost(ctx, c), blocs: ctx => activeBlocs(ctx), upkeepBySource, occupiedShare, exhaustion, countryExhaustion, warScore, peaceEvaluation, atWar: (ctx, a, b) => atWar(ctx, a, b), showOfForce, retinueBoost, armyPosition, standingBurden, standingPetitions, controlState, siegeReadout, occupationReadout, internalSatisfaction, checkInternalTerm, internalPeaceImpact }, services: { enactPeace, enactInternalPeace, dissolveCountry } }
