// war/readouts.js — derived readouts over existing state; nothing is stored (kb war__kb.md: Occupation and siege readouts, confirmed 2026-11-10, no rule change; spec war__spec.md).
// `occupationReadout` is NOT here: the occupation garrison claim and martial-law cost on occupied cells are not in code (the readout would show costs the game does not charge).
import { siegeStrength, fortressCount, atWar, armyStrength } from './step.js'
const W = ctx => ctx.state.war, sum = a => a.reduce((s, x) => s + x, 0)
const armiesAt = (ctx, p) => Object.values(W(ctx).armies).filter(a => a.position === p && armyStrength(ctx, a) > 0).sort((a, b) => (a.id < b.id ? -1 : 1))
const supplyOf = (ctx, armies) => { const n = sum(armies.map(a => armyStrength(ctx, a))); return n > 0 ? sum(armies.map(a => sum(a.units.map(id => W(ctx).units[id].n * (W(ctx).units[id].supply ?? 1))))) / n : null }
/** Who holds the province: the occupier (a Country or a rebel bloc) once it is captured, else the owner. `contested` = a siege is under way or an army of a Country at war with the holder stands there. */
export function controlState(ctx, p) {
  const prov = ctx.state.world.provinces[p]; if (!prov) return null
  const occ = W(ctx).occupations[p], controller = occ ? occ.occupier : prov.owner
  const enemyHere = armiesAt(ctx, p).some(a => a.owner !== controller && atWar(ctx, a.owner, controller))
  return { owner: prov.owner, controller, contested: Boolean(W(ctx).sieges[p]) || enemyHere } }
/** The siege of a province; null when none is under way. `garrison` is the derived defence level (`war.garrison.perPop` x population x fortress count) the siege code uses; `maxCapacity` is null until the Garrison claim exists.
 *  `supplyCut` (spec decision): the besieger's troop-weighted supply is below 0.5, the line under which cohesion starts to fall. `assaultAvailable` is false: Assault is not built. */
export function siegeReadout(ctx, p) {
  const s = W(ctx).sieges[p], prov = ctx.state.world.provinces[p]; if (!s || !prov) return null
  const besiegers = armiesAt(ctx, p).filter(a => a.owner === s.besieger), defenders = armiesAt(ctx, p).filter(a => a.owner !== s.besieger), bSup = supplyOf(ctx, besiegers)
  return { besieger: s.besieger, progress: s.progress, capture: ctx.T('war.siege.capture'), since: s.since, besiegerStrength: sum(besiegers.map(a => siegeStrength(ctx, a))),
    garrison: ctx.T('war.garrison.perPop') * prov.population * fortressCount(ctx, p), maxCapacity: null, defenderSupply: supplyOf(ctx, defenders), besiegerSupply: bSup, supplyCut: bSup !== null && bSup < 0.5, assaultAvailable: false } }

// ---- Occupation garrison (soft, substitutable; kb war__kb.md Occupation garrison, settled 2026-11-02) and the occupation readout. Alpha forms are (spec decision), awaiting OK.
// Demand = war.garrison.perPop x the province's population x (1 + the occupied cells' mean war-attributable grievance, presence-weighted: `warHarm` stands in for "Grievance: Occupation").
// Troops present = the occupier's armies standing in the province. The unmet share of the demand is paid in Control (troops and Control interchange): cost = `war.occ.control` x population x unmet share (OFF while the key is 0).
// The uprising threshold of an occupied cell falls with the unmet share: war.uprising.base x (1 + war.martialLaw.raise) x (1 - unmet).
const TKo = (ctx, k, d) => ctx.ruleset?.tuning?.[k]?.value ?? d
const cellsAt = (ctx, p) => { const region = ctx.state.world.regionSnapshot?.assignment?.[p]; return Object.keys(ctx.state.polity.cells).sort().filter(k => k.endsWith(`|${region}`) && ctx.derive.worldmap.presence(p, k.split('|')[0]) > 0) }
function occupiedGrievance(ctx, p) {
  let w = 0, s = 0; for (const k of cellsAt(ctx, p)) { const n = ctx.derive.worldmap.presence(p, k.split('|')[0]); w += n; s += n * (ctx.state.polity.cells[k].warHarm ?? 0) }
  return w > 0 ? s / w : 0 }
export function garrisonDemand(ctx, p) { const prov = ctx.state.world.provinces[p]; return prov ? ctx.T('war.garrison.perPop') * prov.population * (1 + occupiedGrievance(ctx, p)) : 0 }
/** The occupier's armies that stand in the province (any stance). */
export const troopsPresent = (ctx, p, occupier) => sum(armiesAt(ctx, p).filter(a => a.owner === occupier).map(a => armyStrength(ctx, a)))
/** What the garrison requirement of an occupied province is, what is present, and what the unmet part costs; null for a province that is not occupied. */
export function occupationReadout(ctx, p) {
  const occ = W(ctx).occupations[p], prov = ctx.state.world.provinces[p]; if (!occ || !prov) return null
  const demand = garrisonDemand(ctx, p), present = troopsPresent(ctx, p, occ.occupier), unmet = demand > 0 ? Math.min(1, Math.max(0, 1 - present / demand)) : 0
  const threshold = ctx.T('war.uprising.base') * (1 + ctx.T('war.martialLaw.raise')) * (1 - unmet)
  return { occupier: occ.occupier, since: occ.since, garrisonRequired: demand, present, unmetShare: unmet, martialLawControlCost: TKo(ctx, 'war.occ.control', 0) * prov.population * unmet,
    perCell: cellsAt(ctx, p).map(k => { const c = ctx.state.polity.cells[k]; return { key: k, occupationGrievance: c.warHarm ?? 0, liberatorSympathy: ctx.derive.countries?.sympathy?.(c.nation, occ.occupier) ?? 0, uprisingThreshold: threshold } }) } }
/** Control a Country pays for the unmet garrison of the provinces it occupies (added to `martialCost`, which Administration subtracts from Control supply). Rebel blocs hold by the civil-war rules instead. */
export function occupationControlCost(ctx, country) {
  if (!(TKo(ctx, 'war.occ.control', 0) > 0)) return 0
  let s = 0; for (const [p, o] of Object.entries(W(ctx).occupations)) if (o.occupier === country) s += occupationReadout(ctx, p)?.martialLawControlCost ?? 0
  return s }
