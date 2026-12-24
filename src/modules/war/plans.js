// war/plans.js — Battle Plans (kb war__kb.md: Battle Plans; spec war__spec.md). The player assigns armies to a plan and the plan moves them; a manual move order comes first.
// `war.plans[id] = {id, owner, objective, target, setting}`; membership is `army.plan`. All numbers are placeholders.
import { findPath, bfsDistance } from './graph.js'
import { atWar, armyStrength } from './step.js'
export const OBJECTIVES = ['defend', 'screen_province', 'screen_plan', 'capture', 'eliminate']
/** ratio: own / enemy strength needed to attack; stance: given to every Contingent the plan controls. */
export const SETTINGS = { aggressive: { ratio: 0.8, stance: 'aggressive' }, balanced: { ratio: 1.1, stance: 'balanced' }, cautious: { ratio: 1.5, stance: 'cautious' } }
const W = ctx => ctx.state.war, P = ctx => ctx.state.world.provinces
const near = (ctx, p) => ctx.derive.worldmap.neighbors(p)
const ctrl = (ctx, p) => W(ctx).occupations[p]?.occupier ?? P(ctx)[p]?.owner
const regionOf = (ctx, p) => ctx.state.world.regionSnapshot.assignment[p]
const ids = list => [...list].sort()

function targetProblem(ctx, me, id, objective, target) {
  if (objective === 'defend') return ctx.derive.worldmap.regionOwner(target) === me ? null : 'defend needs one of your Regions'
  if (objective === 'screen_province' || objective === 'capture') return P(ctx)[target] ? null : 'no such province'
  if (objective === 'screen_plan') return target !== id && String(target).startsWith(`bp.${me}.`) ? null : 'pick another of your plans'
  return target !== me && (ctx.state.countries[target] || W(ctx).blocs?.[target]) ? null : 'pick an enemy' }

export function registerPlanActions(reg) {
  const no = reason => ({ ok: false, reasons: [reason] })
  const own = (ctx, a) => String(a.params?.planId).startsWith(`bp.${a.actor.country}.`)
  const base = { module: 'war', class: 'dial', gateDomain: () => null, defaultVisibility: 'covert', costs: () => [] }
  reg.register({ ...base, id: 'setBattlePlan',
    validate: (ctx, a) => { const { planId, objective, target, setting } = a.params ?? {}
      if (!own(ctx, a)) return no('not your plan'); if (!OBJECTIVES.includes(objective) || !SETTINGS[setting]) return no('unknown objective or setting')
      const bad = targetProblem(ctx, a.actor.country, planId, objective, target); return bad ? no(bad) : { ok: true } },
    apply: (ctx, a) => { const { planId: id, objective, target, setting } = a.params; (W(ctx).plans ??= {})[id] = { id, owner: a.actor.country, objective, target, setting } } })
  // The plan may be created in the same turn, so it is not required to exist: an army naming a missing plan is simply not controlled.
  reg.register({ ...base, id: 'assignBattlePlan',
    validate: (ctx, a) => (W(ctx).armies[a.params?.armyId]?.owner === a.actor.country && (a.params.planId === null || own(ctx, a)) ? { ok: true } : no('not your army or plan')),
    apply: (ctx, a) => { const ar = W(ctx).armies[a.params.armyId]; if (!ar) return
      if (ar.plan && !a.params.planId) release(ctx, ar)
      if (a.params.planId) ar.plan = a.params.planId; else delete ar.plan } })
  reg.register({ ...base, id: 'deleteBattlePlan',
    validate: (ctx, a) => (own(ctx, a) ? { ok: true } : no('not your plan')),
    apply: (ctx, a) => { delete W(ctx).plans?.[a.params.planId]
      for (const ar of Object.values(W(ctx).armies)) if (ar.plan === a.params.planId) { release(ctx, ar); delete ar.plan } } }) }

const setStance = (ctx, army, stance) => { for (const u of army.units) if (W(ctx).units[u]) W(ctx).units[u].stance = stance }
/** An army leaving a plan stops where it is (unless it is on a manual order) and returns to Balanced. */
function release(ctx, ar) { setStance(ctx, ar, 'balanced'); if (!ar.manual) march(ctx, ar, null) }
/** Same effect as `orderMove`: a changed next step costs this turn's movement. `to` null or the current province = halt. */
function march(ctx, ar, to) {
  if (!to || to === ar.position) { ar.path = []; ar.destination = null; delete ar.rerouteFrom; return }
  if (ar.destination === to && ar.path?.length) return
  const path = findPath(ctx, ar.position, to, ar); if (!path) return
  const heading = ar.rerouteFrom ?? ar.path?.[0]; ar.destination = to; ar.path = path
  if (heading !== undefined && path[0] !== heading) ar.rerouteFrom = heading; else delete ar.rerouteFrom }

const distance = (ctx, from, to) => bfsDistance(ctx, from, p => p === to)?.distance ?? Infinity
const closest = (ctx, from, list) => [...list].map(p => [distance(ctx, from, p), p]).sort(([a, x], [b, y]) => a - b || x.localeCompare(y))[0]?.[1]

/** Destination per army of one plan. `army` = the plan's armies free to move, `all` = every army of the plan (their strength counts together). */
function destinations(ctx, plan, free, all, plans) {
  const me = plan.owner, { ratio } = SETTINGS[plan.setting]
  const foes = Object.values(W(ctx).armies).filter(o => o.owner !== me && atWar(ctx, me, o.owner)).sort((a, b) => a.id.localeCompare(b.id))
  const strength = all.reduce((s, a) => s + armyStrength(ctx, a), 0)
  const at = p => foes.filter(o => o.position === p).reduce((s, o) => s + armyStrength(ctx, o), 0)
  const canTake = p => strength >= ratio * at(p)
  const each = f => free.map((ar, i) => [ar, f(ar, i)])
  /** Stand between `point` and the nearest threat; attack a threat beside that post if the ratio allows. */
  const screen = (ar, point) => {
    const ring = ids(near(ctx, point)), threats = foes.filter(o => distance(ctx, point, o.position) <= 2)
    if (!threats.length) return ring.find(p => ctrl(ctx, p) !== me && P(ctx)[p]) ? point : ar.position === point || ring.includes(ar.position) ? ar.position : point
    const threat = closest(ctx, point, threats.map(o => o.position)), post = closest(ctx, threat, ring.filter(p => findPath(ctx, ar.position, p, ar))) ?? point
    return (near(ctx, post).includes(threat) || post === threat) && canTake(threat) ? threat : post }

  if (plan.objective === 'eliminate') {
    const targets = foes.filter(o => o.owner === plan.target && canTake(o.position)).map(o => o.position)
    return each(ar => closest(ctx, ar.position, targets) ?? ar.position) }
  if (plan.objective === 'capture') {
    const p = plan.target, holder = ctrl(ctx, p), stage = ar => closest(ctx, ar.position, near(ctx, p).filter(n => ctrl(ctx, n) === me)) ?? ar.position
    if (holder === me) return each(() => p)
    return each(ar => (holder && atWar(ctx, me, holder) && canTake(p) ? p : stage(ar))) }
  if (plan.objective === 'defend') {
    const land = ids(ctx.derive.worldmap.regionProvinces(plan.target)), reach = new Set(land)
    if (plan.setting === 'aggressive') for (const p of land) for (const n of near(ctx, p)) reach.add(n)
    const intruders = foes.filter(o => reach.has(o.position) && canTake(o.position)).map(o => o.position)
    const border = land.filter(p => near(ctx, p).some(n => P(ctx)[n]?.owner && ctrl(ctx, n) !== me)), posts = border.length ? border : land
    return each((ar, i) => closest(ctx, ar.position, intruders) ?? (posts.length ? posts[Math.floor(i * posts.length / free.length)] : ar.position)) }
  if (plan.objective === 'screen_province') return each(ar => screen(ar, plan.target))
  const lead = Object.values(W(ctx).armies).filter(a => a.plan === plan.target && plans[plan.target]).sort((a, b) => a.id.localeCompare(b.id))[0]
  return each(ar => (lead ? screen(ar, lead.position) : ar.position)) }

/** Start of step 4, before movement: each plan gives its free armies a destination and a stance. A manual move (`army.manual`) holds until it has arrived. */
export function runBattlePlans(ctx) {
  for (const ar of Object.values(W(ctx).armies)) if (ar.manual && !ar.path?.length) delete ar.manual
  const plans = W(ctx).plans ?? {}
  for (const id of ids(Object.keys(plans))) { const plan = plans[id]
    const all = Object.values(W(ctx).armies).filter(a => a.plan === id && a.owner === plan.owner).sort((a, b) => a.id.localeCompare(b.id))
    const free = all.filter(a => !a.manual && !(W(ctx).sieges[a.position]?.besieger === a.owner && plan.objective === 'capture' && a.position === plan.target))
    for (const ar of all) setStance(ctx, ar, SETTINGS[plan.setting].stance)
    for (const [ar, to] of destinations(ctx, plan, free, all, plans)) march(ctx, ar, to) } }
