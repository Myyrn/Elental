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
