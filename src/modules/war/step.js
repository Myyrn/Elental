// war/step.js — step 4: movement, supply, clashes, sieges/occupation, recovery.
import { runMerges } from './plans.js'
import { stepAllowed, findPath, bfsDistance } from './graph.js'
import { pushStanding } from '../nations/standing.js'
import { liberates } from './module.js'
import { fortEdge, blockadeType, supplyInterdicted, garrisonStrength, setGarrison, garrisonUnit, maintainGarrisons, fortController, passesFort, hasAccess } from './forts.js'
import { acquireUpkeep, needOf, stocked, regionOf } from './logistics.js'
import { compel, detachmentScreen } from './screening.js'
import { tacticStats } from './tactics.js'
import { tk } from './modifiers.js'
import { edgePassable } from '../worldmap/hex.js'
import { fight, battleReport, casualties } from './combat.js'
import { enterProvince, advanceDepths, unitSpeed, tacticOf, detachmentOf } from './positions.js'
import { stepReinforcement } from './reinforce.js'
import { isLane, lanesFrom, laneIndex, canSail, wearShips } from './naval.js'
import { controller, isBloc, stepInternal } from './internal.js'
const sum = a => a.reduce((s, x) => s + x, 0), clamp01 = x => Math.min(1, Math.max(0, x))
const W = ctx => ctx.state.war, P = ctx => ctx.state.world.provinces
export const atWar = (ctx, a, b) => W(ctx).wars.some(w => w.active && ((w.a === a && w.b === b) || (w.a === b && w.b === a)))
export const armyStrength = (ctx, army) => sum(army.units.map(id => W(ctx).units[id].n))
const speedOf = (ctx, army) => Math.min(...army.units.map(id => unitSpeed(ctx, W(ctx).units[id], army)))
const statsOf = (army, u) => tacticStats(tacticOf(army, detachmentOf(u)))
const enemyArmies = (ctx, army, p) => Object.values(W(ctx).armies).filter(o => o.owner !== army.owner && o.position === p && atWar(ctx, army.owner, o.owner) && armyStrength(ctx, o) > 0)

function moveArmies(ctx) {
  for (const army of Object.values(W(ctx).armies).sort((a, b) => (a.id < b.id ? -1 : 1))) {
    const rerouted = army.rerouteFrom !== undefined; delete army.rerouteFrom
    army.arrived = false; if (rerouted || !army.path?.length) continue                                // a reroute costs the turn: zero progress
    const infra = P(ctx)[army.position].infrastructureLevel ?? 30
    let steps = Math.max(1, Math.floor(speedOf(ctx, army) * (0.5 + infra / 100)))                    // speed = slowest of the formation; edge quality gates progress
    while (steps > 0 && army.path.length) { const next = army.path[0], s = stepAllowed(ctx, army.position, next, army); if (!s) { army.path = findPath(ctx, army.position, army.destination, army) ?? []; break }
      steps -= s.cost; if (isLane(ctx, army.position, next)) wearShips(ctx, army)
      army.prev = army.position; army.position = next; army.path.shift(); army.arrived = true; enterProvince(ctx, army, army.prev)
      if (enemyArmies(ctx, army, army.position).length || (controller(ctx, army.position) !== army.owner && atWar(ctx, army.owner, controller(ctx, army.position)))) break } }   // stop to fight / besiege
}
function formations(ctx) { for (const army of Object.values(W(ctx).armies)) advanceDepths(ctx, army) }          // march stretches, halt regroups
/** Where an army's supply may pass and start (kb Supply): own or allied territory not occupied by anyone else, or territory it occupies; a besieged province passes nothing out as a source. */
export function supplyNetwork(ctx, army) {
  const me = army.owner, allied = o => hasAccess(ctx, me, o)
  const friendly = p => { const occ = W(ctx).occupations[p]?.occupier; if (occ === me) return true
    const owner = P(ctx)[p].owner; return Boolean(owner) && allied(owner) && controller(ctx, p) === owner && (!occ || allied(occ)) }        // another side's occupation interdicts
  const besieged = p => { const s = W(ctx).sieges?.[p]; return Boolean(s) && s.besieger !== me && atWar(ctx, me, s.besieger) }
  return { friendly, source: p => friendly(p) && !besieged(p) } }
function supply(ctx) {
  const lanes = laneIndex(ctx)
  for (const army of Object.values(W(ctx).armies)) {
    const { friendly, source } = supplyNetwork(ctx, army), terrain = p => P(ctx)[p].terrain
    const sail = canSail(ctx, army), over = p => (sail ? [...ctx.derive.worldmap.neighbors(p), ...lanesFrom(ctx, p, lanes)] : ctx.derive.worldmap.neighbors(p))      // supply crosses a sea lane in the same Ships
    const canEnter = (p, from) => (friendly(p) || p === army.position) && (isLane(ctx, from, p, lanes) || edgePassable(from, p, ctx.state.world.edges, terrain))     // Rule 28: supply obeys the Mountain edge rule
      && !supplyInterdicted(ctx, army, from, p, friendly)                                              // and a soft Fortress interdicts it unless blockaded
    const units = army.units.map(id => W(ctx).units[id]), need = needOf(ctx, units)
    const src = bfsDistance(ctx, army.position, p => source(p) && stocked(ctx, p, need), canEnter, over) ?? bfsDistance(ctx, army.position, source, canEnter, over)     // a sufficient warehouse first
    const d = src?.distance ?? 99
    const infra = P(ctx)[army.position].infrastructureLevel ?? 30, base = d >= 99 ? 0 : clamp01(1 - ctx.T('war.supply.decay') * d * (1 - ctx.T('war.supply.infraRelief') * infra / 100))
    army.pathSevered = d >= 99                                                                          // no friendly source reachable: Reinforcement is gated on it (war/reinforce.js)
    army.src = src?.province ?? army.position                                                          // read back by Economics as military demand next turn
    const occupied = W(ctx).occupations[army.position]?.occupier === army.owner, enemyLand = atWar(ctx, army.owner, controller(ctx, army.position))
    acquireUpkeep(ctx, army, base, { atWar: W(ctx).wars.some(w => w.active && (w.a === army.owner || w.b === army.owner)), foraging: occupied || enemyLand })   // real zero-sum draw
    for (const u of units) { u.supply = clamp01(u.supply * statsOf(army, u).supply)
      if (army.arrived && tacticOf(army, detachmentOf(u)) === 'forced_march') u.cohesion = clamp01(u.cohesion - tk(ctx, 'war.march.cohesion'))
      if (u.supply < 0.5) u.cohesion = clamp01(u.cohesion - 0.02) } } }
const garrisons = ctx => maintainGarrisons(ctx, country => W(ctx).wars.some(w => w.active && (w.a === country || w.b === country)))
/** `raid` tactic. In enemy land it destroys warehouse stock; a raiding Vanguard next to an enemy army cuts its supply if it beats that army's Rearguard screen. */
function raids(ctx) {
  for (const army of Object.values(W(ctx).armies)) {
    const men = sum(army.units.map(id => W(ctx).units[id]).filter(u => tacticOf(army, detachmentOf(u)) === 'raid').map(u => u.n)); if (!(men > 0)) continue
    const owner = controller(ctx, army.position), stock = ctx.state.economy?.warehouses?.[army.position]?.stock
    if (stock && atWar(ctx, army.owner, owner)) { const keep = 1 - tk(ctx, 'war.raid.destroy') * Math.min(1, men / tk(ctx, 'war.raid.men')); for (const g of Object.keys(stock)) stock[g] *= keep }
    if (tacticOf(army, 'vanguard') !== 'raid') continue
    const raider = detachmentScreen(ctx, army, 'vanguard'), near = ctx.derive.worldmap.neighbors(army.position)
    const target = Object.values(W(ctx).armies).filter(o => near.includes(o.position) && atWar(ctx, army.owner, o.owner)).sort((a, b) => (a.id < b.id ? -1 : 1))[0]
    if (target && raider > detachmentScreen(ctx, target, 'rearguard')) for (const id of target.units) { const u = W(ctx).units[id]; u.supply = clamp01((u.supply ?? 1) * (1 - tk(ctx, 'war.raid.supplyCut'))) } } }
/** Where a disengaging army can go: back the way it came, else a friendly neighbour, never into an enemy. null = cornered. */
function retreatProvince(ctx, army) {
  const free = p => p && p !== army.position && !enemyArmies(ctx, army, p).length && stepAllowed(ctx, army.position, p, army)
  return [army.prev, ...ctx.derive.worldmap.neighbors(army.position).filter(n => controller(ctx, n) === army.owner).sort()].find(free) ?? null }
const withdraw = (army, to) => { army.position = to; army.path = []; army.destination = null }
/** The beaten army is destroyed or falls back. */
function resolveLoser(ctx, loser) {
  if (armyStrength(ctx, loser) < 1) { for (const id of loser.units) delete W(ctx).units[id]; delete W(ctx).armies[loser.id] }
  else if (loser.prev) withdraw(loser, loser.prev) }
/** One battle: resolve, report, score, remove the loser. */
function battle(ctx, attacker, defender, province) {
  const r = fight(ctx, attacker, defender, province)
  if (ctx.report) (ctx.report.battles ??= []).push(battleReport(r, attacker, defender, province, ctx.state.meta.turn))
  for (const l of r.log) if (l.cell !== 'garrison') logScore(ctx, { cause: 'battle', side: r.winner === 'A' ? attacker.owner : defender.owner, cells: [l.cell], harm: { killed: l.killed, wounded: l.wounded } })
  return r }
function clashes(ctx) {
  const done = new Set()
  for (const a of Object.values(W(ctx).armies).sort((x, y) => (x.id < y.id ? -1 : 1))) {
    if (done.has(a.id) || armyStrength(ctx, a) <= 0) continue
    const foes = enemyArmies(ctx, a, a.position); if (!foes.length) continue
    const D = foes[0], attacker = a.arrived || !D.arrived ? a : D, defender = attacker === a ? D : a; done.add(a.id); done.add(D.id)
    const siege = W(ctx).sieges[a.position], reliever = siege && [attacker, defender].find(x => x.owner === controller(ctx, a.position))
    const relief = Boolean(reliever) && [attacker, defender].some(x => x.owner === siege.besieger)                 // Relief: an immediate battle, the Garrison joins in full
    if (!relief) { const outcome = compel(ctx, attacker, defender), who = outcome === 'deflect' ? attacker : defender, to = outcome === 'battle' ? null : retreatProvince(ctx, who)
      if (to) { withdraw(who, to); if (ctx.report) (ctx.report.disengagements ??= []).push({ province: a.position, turn: ctx.state.meta.turn, outcome, army: who.id, owner: who.owner }); continue } }
    const garrison = relief && garrisonStrength(ctx, a.position) * tk(ctx, 'war.garrison.men') >= 1 ? garrisonUnit(ctx, a.position, reliever.id) : null
    if (garrison) reliever.units.push(garrison.id)
    const r = battle(ctx, attacker, defender, a.position)
    if (garrison) { reliever.units = reliever.units.filter(id => id !== garrison.id); garrison.done() }
    resolveLoser(ctx, r.winner === 'A' ? defender : attacker) } }
/** The besieger's siege strength: men x the pool's siege rating x supply. Shared by `sieges` and the siege readout (war/readouts.js). */
export const siegeStrength = (ctx, army) => sum(army.units.map(id => { const u = W(ctx).units[id], s = ctx.ruleset.pools[u.pool].combat; return u.n * (s.siege ?? 0.2) * u.supply * statsOf(army, u).siege }))
/** 1 + the number of fortresses touching the province and held by its controller (the siege defence multiplier). */
export const fortressCount = (ctx, p) => 1 + new Set(Object.entries(ctx.state.world.edges).filter(([k, e]) => e.fortress && k.split(/[~|]/).includes(p) && (!e.owner || fortController(e, P(ctx), W(ctx).occupations) === controller(ctx, p))).map(([k, e]) => e.fort ?? k)).size
/** The defence a besieger must overcome at `p`. */
const defenceOf = (ctx, p, garrison) => ctx.T('war.siege.defRate') * garrison * fortressCount(ctx, p) * 10
/** A hard Fortress edge is reduced from the province in front of it by an army with a detachment on the `siege` tactic. */
function reduceForts(ctx, army) {
  if (!['vanguard', 'center', 'rearguard'].some(d => tacticOf(army, d) === 'siege')) return
  for (const n of ctx.derive.worldmap.neighbors(army.position)) { const e = fortEdge(ctx, army.position, n), ctl = P(ctx)[n] && controller(ctx, n)
    if (!e || passesFort(ctx, army.owner, e) || !atWar(ctx, army.owner, fortController(e, P(ctx), W(ctx).occupations) ?? ctl) || blockadeType(ctx, army.position, n) !== 'hard') continue
    const str = ctx.T('war.siege.rate') * siegeStrength(ctx, army), def = defenceOf(ctx, n, garrisonStrength(ctx, n))
    e.progress = (e.progress ?? 0) + ctx.T('war.siege.capture') / ctx.T('war.siege.turns') * (str / (str + def + 1e-9))
    if (e.progress >= ctx.T('war.siege.capture')) e.reduced = true } }
/** Sally: the Garrison fights the besieger as a full unit. */
function sallies(ctx) {
  for (const [p, s] of Object.entries(W(ctx).sieges)) { if (!s.sally) continue; delete s.sally
    const besieger = Object.values(W(ctx).armies).filter(a => a.position === p && a.owner === s.besieger && armyStrength(ctx, a) > 0).sort((a, b) => (a.id < b.id ? -1 : 1))[0]
    if (!besieger || garrisonStrength(ctx, p) * tk(ctx, 'war.garrison.men') < 1) continue
    const owner = controller(ctx, p), g = garrisonUnit(ctx, p, 'garrison'), r = battle(ctx, { id: 'garrison', owner, position: p, units: [g.id] }, besieger, p)
    g.done(); if (r.winner === 'A') { resolveLoser(ctx, besieger); if (!Object.values(W(ctx).armies).some(a => a.position === p && a.owner === s.besieger)) delete W(ctx).sieges[p] } } }
function sieges(ctx) {
  sallies(ctx)
  for (const army of Object.values(W(ctx).armies)) {
    reduceForts(ctx, army)
    const p = army.position, prov = P(ctx)[p], ctl = prov && controller(ctx, p); if (!prov || ctl === army.owner || !atWar(ctx, army.owner, ctl) || enemyArmies(ctx, army, p).length || W(ctx).occupations[p]?.occupier === army.owner) continue
    const s = (W(ctx).sieges[p] ??= { besieger: army.owner, progress: 0, since: ctx.state.meta.turn })
    const garrison = garrisonStrength(ctx, p)
    const cutOff = !ctx.derive.worldmap.neighbors(p).some(n => P(ctx)[n] && controller(ctx, n) === ctl && !enemyArmies(ctx, { owner: ctl }, n).length)   // defender supply
    const def = defenceOf(ctx, p, garrison) * (cutOff ? tk(ctx, 'war.siege.cutOff') : 1), str = ctx.T('war.siege.rate') * siegeStrength(ctx, army)
    const ratio = Math.max(-0.5, Math.min(1, (str - def) / (str + def + 1e-9)))
    s.progress += ctx.T('war.siege.capture') / ctx.T('war.siege.turns') * ratio                                      // ~`turns` turns when the besieger clearly dominates
    if (s.assault === army.id) { delete s.assault                                                                    // Assault: spends Siege Corps for a jump in progress
      const engines = army.units.map(id => W(ctx).units[id]).filter(u => ctx.ruleset.pools[u.pool].combat.siege)
      s.progress += ctx.T('war.siege.capture') * tk(ctx, 'war.assault.gain') * Math.min(1, ctx.T('war.siege.rate') * sum(engines.map(u => u.n * ctx.ruleset.pools[u.pool].combat.siege * u.supply)) / (def + 1e-9))
      for (const u of engines) casualties(ctx, u, u.n * tk(ctx, 'war.assault.spend')) }
    s.progress = Math.max(0, s.progress)
    if (ratio > 0) setGarrison(ctx, p, garrison - tk(ctx, 'war.garrison.attrition') * garrison * ratio)
    for (const k of cellsIn(ctx, p)) logScore(ctx, { cause: 'siege', side: army.owner, cells: [k], harm: { turns: 1 } })
    if (s.progress >= ctx.T('war.siege.capture')) { if (isBloc(ctx, ctl) && army.owner === prov.owner) delete W(ctx).occupations[p]; else { W(ctx).occupations[p] = { occupier: army.owner, since: ctx.state.meta.turn }; welcome(ctx, p, army.owner) } delete W(ctx).sieges[p] } } }   // the owner retaking a bloc-held province liberates it
/** A welcomed liberator: the Nations that favour it gain a decaying Sympathy bonus toward it (kb Occupation: instead of the Occupation grievance). */
function welcome(ctx, p, occupier) {
  if (!ctx.state.nations) return
  for (const nation of new Set(cellsIn(ctx, p).map(k => k.split('|')[0]))) if (liberates(ctx, nation, p, occupier))
    pushStanding(ctx, nation, occupier, { id: `liberation.${ctx.state.meta.turn}.${p}`, value: ctx.ruleset.tuning?.['war.liberator.bonus']?.value ?? 0.1, decay: { kind: 'exp', rateKey: 'titular.decay' }, source: 'liberation' }) }
export const cellsIn = (ctx, p) => { const region = ctx.state.world.regionSnapshot.assignment[p]; return Object.keys(ctx.state.polity.cells).filter(k => k.endsWith(`|${region}`) && ctx.derive.worldmap.presence(p, k.split('|')[0]) > 0) }
export function logScore(ctx, e) { W(ctx).score.push({ ...e, turn: ctx.state.meta.turn }) }   // per-cell harm in existing stocks; never spendable
function recover(ctx) {
  for (const u of Object.values(W(ctx).units)) { const back = (u.wounded ?? []).filter(w => w.returnTurn <= ctx.state.meta.turn); u.wounded = (u.wounded ?? []).filter(w => w.returnTurn > ctx.state.meta.turn); u.n += sum(back.map(w => w.n)) }
  for (const c of Object.values(ctx.state.polity.cells)) { c.warHarm = (c.warHarm ?? 0) * (1 - ctx.T('war.harm.decay'))
    const occ = ctx.derive.war.occupiedShare(c.key); if (occ > 0) c.warHarm += ctx.T('war.occ.harm') * occ; if (c.warHarm < 1e-6) c.warHarm = 0 } }
export function step4(ctx) { runMerges(ctx); moveArmies(ctx); formations(ctx); runMerges(ctx); supply(ctx); raids(ctx); garrisons(ctx); clashes(ctx); sieges(ctx); recover(ctx); stepReinforcement(ctx); stepInternal(ctx) }
