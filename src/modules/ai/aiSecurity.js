// ai/aiSecurity.js — AI Governments' siege acts, garrison priority, counter-intelligence and Observation (kb ai_econ_politics Rules 5–8).
// Opt-in with the war AI (`ruleset.aiDiplomacy.enabled`). Ordinary registered actions; numbers are placeholders.
import { neighbors, parseId } from '../worldmap/hex.js'
import { garrisonStrength } from '../war/forts.js'
import { tk } from '../war/modifiers.js'
export const AI_SECURITY_DEFAULTS = { 'ai.siege.assaultRatio': 2, 'ai.siege.sallyRatio': 1, 'ai.econ.counterShare': 0.3 }
const key = (ctx, k) => ctx.ruleset?.tuning?.[k]?.value ?? AI_SECURITY_DEFAULTS[k]
const byId = (a, b) => (a < b ? -1 : 1), sum = a => a.reduce((s, x) => s + x, 0)

export function aiSecurityOrders(ctx) {
  if (ctx.ruleset?.aiDiplomacy?.enabled !== true) return []
  const out = [], turn = ctx.state.meta.turn, W = ctx.state.war, P = ctx.state.world.provinces, grid = ctx.state.world.grid
  const asg = ctx.state.world.regionSnapshot.assignment
  const men = army => sum(army.units.map(id => W.units[id]?.n ?? 0))
  const garrison = p => garrisonStrength(ctx, p) * tk(ctx, 'war.garrison.men')
  for (const country of Object.keys(ctx.state.countries).sort()) {
    const co = ctx.state.countries[country], g = ctx.state.admin?.governments?.[country]
    if ((ctx.onlyCountry && country !== ctx.onlyCountry) || co.isPlayer || co.mergedInto || co.dissolved !== undefined || !g) continue
    const order = (type, params, tag = type) => ({ id: `ai.${country}.${tag}.${turn}`, actor: { kind: 'government', country }, type, params })
    const add = o => { if (ctx.registry.get(o.type).validate(ctx, { actor: o.actor, params: o.params }).ok) out.push(o) }

    // sieges: storm a much weaker garrison; break out when the garrison matches the besiegers
    for (const [p, siege] of Object.entries(W.sieges ?? {}).sort(([a], [b]) => byId(a, b))) {
      const camp = Object.values(W.armies).filter(a => a.owner === siege.besieger && a.position === p).sort((a, b) => byId(a.id, b.id))
      if (siege.besieger === country) { const a = camp.find(x => men(x) >= key(ctx, 'ai.siege.assaultRatio') * garrison(p)); if (a) add(order('assault', { armyId: a.id }, `assault.${p}`)) }
      else if (P[p]?.owner === country && camp.length && garrison(p) >= key(ctx, 'ai.siege.sallyRatio') * sum(camp.map(men))) add(order('sally', { province: p }, `sally.${p}`))
    }

    // garrisons: full priority for Regions that touch an enemy
    const foes = new Set((W.wars ?? []).filter(w => w.active && !w.ended && [w.a, w.b].includes(country)).map(w => (w.a === country ? w.b : w.a)))
    if (foes.size) {
      const front = Object.keys(P).filter(p => P[p].owner === country && asg[p]).filter(p => { const { x, y } = parseId(p); return neighbors(x, y, grid.w, grid.h).some(n => foes.has(P[`p:${n.x},${n.y}`]?.owner)) })
      for (const region of [...new Set(front.map(p => asg[p]))].sort(byId)) if (W.garrisonPriority?.[region] !== 1) add(order('setGarrisonPriority', { region, value: 1 }, `garrison.${region}`))
    }

    // Observation: a Government with no allocation spreads it over the whole Country
    if (!g.observationDial?.entries?.length) add(order('setObservationAllocation', { entries: [{ target: { kind: 'empire' }, floor: 0, priority: 1, surplusWeight: 1 }] }))

    // counter-intelligence: one standing guard on the most populous Region
    if (!ctx.state.commitments.some(c => c.type === 'counterIntel' && c.actor.country === country)) {
      const free = ctx.derive.diplomacy.espionageFree?.(country) ?? 0, labour = Math.floor(free * key(ctx, 'ai.econ.counterShare'))
      if (labour >= 1) {
        const pop = {}; for (const [p, r] of Object.entries(asg)) if (P[p]?.owner === country) pop[r] = (pop[r] ?? 0) + P[p].population
        const region = Object.keys(pop).sort((a, b) => pop[b] - pop[a] || byId(a, b))[0]
        if (region) add(order('counterIntelligence', { region, labour }))
      }
    }
  }
  return out }
