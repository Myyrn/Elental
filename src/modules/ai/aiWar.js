// ai/aiWar.js — AI-War alpha hooks (ai_war__kb / ai_war__spec): pre-war border deployment under hostile Campaigns, Mobilize when outnumbered, merging, per-detachment tactic. Army movement stays in simpleWar.js.
import { atWar } from '../war/step.js'
import { controller } from '../war/internal.js'
import { mergeProblems } from '../war/formation.js'
import { DETACHMENTS, tacticOf } from '../war/positions.js'
import { planFront, formationOrders } from './aiFormation.js'
const HOSTILE = ['Provoke', 'Strike', 'Squeeze'], me = cid => ({ kind: 'government', country: cid })
const valid = (ctx, order) => { try { return ctx.registry.get(order.type).validate(ctx, order).ok !== false } catch { return false } }
export const AI_WAR_DEFAULTS = { 'ai.war.mobilize.ratio': 1 }
const key = (ctx, k) => ctx.ruleset?.tuning?.[k]?.value ?? AI_WAR_DEFAULTS[k]
const menIn = (ctx, armies) => armies.reduce((s, a) => s + a.units.reduce((t, id) => t + (ctx.state.war.units[id]?.n ?? 0), 0), 0)

/** At war, with an army already, and fielding fewer men than ratio x the enemy: Mobilize the first Region on the enemy border whose cells owe a levy. */
function mobilizeOrder(ctx, cid, mine, enemies) {
  const foes = Object.values(ctx.state.war.armies).filter(a => enemies.includes(a.owner))
  if (!mine.length || !(menIn(ctx, mine) < key(ctx, 'ai.war.mobilize.ratio') * menIn(ctx, foes))) return null
  const border = Object.entries(ctx.state.world.provinces).filter(([, p]) => p.owner === cid).map(([id]) => id)
    .filter(id => ctx.derive.worldmap.neighbors(id).some(n => enemies.includes(controller(ctx, n)))).sort()
  const tried = new Set()
  for (const at of border) { const region = ctx.state.world.regionSnapshot.assignment[at]; if (!region || tried.has(region)) continue; tried.add(region)
    const order = { id: `ai.${cid}.mobilize.${ctx.state.meta.turn}`, actor: me(cid), type: 'mobilize', params: { scope: { kind: 'region', region }, at } }
    if (valid(ctx, order)) return order }
  return null }

/** At peace with everyone and holding no hostile Campaign: the levy goes home (standing units stay under arms). */
function demobilizeOrder(ctx, cid, camps) {
  const others = [...Object.keys(ctx.state.countries), ...Object.keys(ctx.state.war.blocs ?? {})]
  if (others.some(o => o !== cid && atWar(ctx, cid, o)) || camps.some(k => HOSTILE.includes(k.type) && ctx.state.countries[k.target])) return null
  const order = { id: `ai.${cid}.demobilize.${ctx.state.meta.turn}`, actor: me(cid), type: 'demobilize', params: { scope: { kind: 'empire' } } }
  return valid(ctx, order) ? order : null }

/** At most one Merge per turn: the smaller army into the larger, first pair War accepts (same province, within depth tolerance). */
function mergeOrder(ctx, cid, mine, plan) {
  const bySize = [...mine].sort((x, y) => menIn(ctx, [y]) - menIn(ctx, [x]) || x.id.localeCompare(y.id))
  for (let i = 0; i < bySize.length; i++) for (let j = bySize.length - 1; j > i; j--) {
    if (mergeProblems(ctx, bySize[j], bySize[i]).length) continue
    if (plan && plan.target[bySize[j].id] !== plan.target[bySize[i].id]) continue                 // armies bound for different objectives are not merged (aiFormation Rule 14)
    const order = { id: `ai.${cid}.merge.${ctx.state.meta.turn}`, actor: me(cid), type: 'mergeArmies', params: { from: bySize[j].id, into: bySize[i].id } }
    if (valid(ctx, order)) return order }
  return null }

/** One army-wide order when all three detachments want the same tactic, else one per detachment that differs. */
function tacticOrders(ctx, cid, army, want) {
  const differ = DETACHMENTS.filter(d => tacticOf(army, d) !== want[d]), base = { actor: me(cid), type: 'setTactic' }, id = `ai.${cid}.tactic.${army.id}`, turn = ctx.state.meta.turn
  if (!differ.length) return []
  if (new Set(Object.values(want)).size === 1) return [{ ...base, id: `${id}.${turn}`, params: { armyId: army.id, tactic: want.center } }]
  return differ.map(d => ({ ...base, id: `${id}.${d}.${turn}`, params: { armyId: army.id, detachment: d, tactic: want[d] } })) }

const STANCE_FOR = { seek_battle: 'aggressive', aggressive: 'aggressive', hold: 'hold_formation', defensive: 'hold_formation', screen: 'cautious' }
/** Each detachment's stance follows the tactic it is about to hold. */
function stanceOrders(ctx, cid, army, want) {
  return DETACHMENTS.flatMap(d => { const stance = STANCE_FOR[want[d]] ?? 'balanced', units = army.units.map(id => ctx.state.war.units[id]).filter(u => u && (u.detachment ?? 'center') === d)
    return units.some(u => (u.stance ?? 'balanced') !== stance) ? [{ id: `ai.${cid}.stance.${army.id}.${d}.${ctx.state.meta.turn}`, actor: me(cid), type: 'setStance', params: { armyId: army.id, detachment: d, stance } }] : [] }) }

export function aiWarOrders(ctx) {
  const out = [], W = ctx.state.war, turn = ctx.state.meta.turn, camps = ctx.state.ai?.diplomacy?.campaigns ?? {}, P = ctx.state.world.provinces
  for (const [cid, c] of Object.entries(ctx.state.countries).sort(([x], [y]) => x.localeCompare(y))) {
    if (c.isPlayer || (ctx.onlyCountry && cid !== ctx.onlyCountry)) continue
    const mine = Object.values(W.armies).filter(a => a.owner === cid).sort((x, y) => x.id.localeCompare(y.id)), mineCamps = camps[cid] ?? []
    const enemies = Object.keys(ctx.state.countries).filter(o => o !== cid && atWar(ctx, cid, o))
    if (!mine.length) {                                                                                   // 1. deployment toward a hostile-campaign target we are not at war with
      const t = mineCamps.filter(k => HOSTILE.includes(k.type) && ctx.state.countries[k.target]).map(k => k.target).find(x => !atWar(ctx, cid, x))
      const at = t && Object.entries(P).filter(([, p]) => p.owner === cid).map(([id]) => id).filter(id => ctx.derive.worldmap.neighbors(id).some(n => P[n]?.owner === t)).sort()[0]
      const region = at && ctx.state.world.regionSnapshot.assignment[at]
      const cell = region && Object.values(ctx.state.polity.cells).filter(x => x.region === region && (x.estate === 'peasants' || x.estate === 'slaves')).sort((x, y) => y.population - x.population)[0]
      if (cell) { const n = Math.floor(((cell.labour['Shock Infantry'] ?? 0) - (cell.labourCommitted['Shock Infantry'] ?? 0)) * 0.3)
        const order = { id: `ai.${cid}.deploy.${turn}`, actor: me(cid), type: 'fieldUnits', params: { originCell: cell.key, composition: { 'Shock Infantry': n }, at } }
        if (n > 0 && valid(ctx, order)) out.push(order) } }
    const home = mine.length && demobilizeOrder(ctx, cid, mineCamps); if (home) { out.push(home); continue }    // armies may vanish: no other order this turn
    const mob = enemies.length && mobilizeOrder(ctx, cid, mine, enemies); if (mob) out.push(mob)          // 2. reinforce the field
    const plan = enemies.length && mine.length ? planFront(ctx, cid, mine, enemies) : null
    const merge = mergeOrder(ctx, cid, mine, plan); if (merge) out.push(merge)                            // 3. concentrate
    if (plan) out.push(...formationOrders(ctx, cid, mine, enemies, plan, merge))                            // 3b. objectives, splitting, re-sorting (ai/aiFormation.js)
    const tactic = mineCamps.some(k => k.type === 'Strike' && enemies.includes(k.target)) ? 'aggressive' : 'balanced'   // 4. tactic: the Rearguard holds while at war
    const want = { vanguard: tactic, center: tactic, rearguard: enemies.length ? 'defensive' : tactic }
    for (const ar of mine) if (ar.id !== merge?.params.from) out.push(...tacticOrders(ctx, cid, ar, want), ...stanceOrders(ctx, cid, ar, want)) }
  return out }
