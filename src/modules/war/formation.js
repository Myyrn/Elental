// war/formation.js — Reassign, Merge and Split (kb war__kb.md: Contingents and Army Composition; spec war__spec.md). Whole Contingents only; the simulation sees `unit.detachment` and the army's depths.
//  reassignContingent {armyId, unitId, to}  dial: legal iff |depth(from) - depth(to)| <= depthTolerance(min(unit speed, slowest speed already in the receiving detachment)).
//  mergeArmies {from, into}                 commitment: same owner, same province, and for every detachment both armies have, distance(position(A, d), position(B, d)) <= depthTolerance(min(armySpeed(A), armySpeed(B))).
//                                           Detachments are concatenated separately and the army is NOT re-sorted; B keeps its entry side and takes the troop-weighted average of the derived positions per detachment (projected back to depth).
//  splitArmy {armyId, unitIds}              commitment: whole Contingents; the parent keeps at least one; the new army starts stationary at the parent's province, sides and depths, each unit keeps its detachment.
// (spec decisions) a detachment that one of the two armies does not hold is skipped in the Merge test (it has no position to compare).
import { DETACHMENTS, detachmentOf, depthsOf, positionOf, distance, depthOfPoint, armySpeed, unitSpeed, depthTolerance, troopsIn, entrySideOf, routeSideOf } from './positions.js'

export function mergeProblems(ctx, A, B) {
  const bad = []; if (!A || !B || A.id === B.id) return ['two different armies are needed']
  if (A.owner !== B.owner) bad.push('different owners'); if (A.position !== B.position) bad.push('not in the same province')
  if (bad.length) return bad
  const tol = depthTolerance(ctx, Math.min(armySpeed(ctx, A), armySpeed(ctx, B)))
  for (const d of DETACHMENTS) if (troopsIn(ctx, A, d) > 0 && troopsIn(ctx, B, d) > 0 && distance(positionOf(ctx, A, d), positionOf(ctx, B, d)) > tol + 1e-9) bad.push(`${d}: too far apart to merge`)
  return bad }

/** A is folded into B: detachments concatenated, B keeps its entry side and takes the troop-weighted depth per detachment. */
export function mergeInto(ctx, A, B) {
  const W = ctx.state.war, depths = { ...depthsOf(ctx, B) }
  for (const d of DETACHMENTS) { const nA = troopsIn(ctx, A, d), nB = troopsIn(ctx, B, d); if (!(nA > 0)) continue
    const pA = positionOf(ctx, A, d), pB = positionOf(ctx, B, d), p = nB > 0 ? { x: (nA * pA.x + nB * pB.x) / (nA + nB), y: (nA * pA.y + nB * pB.y) / (nA + nB) } : pA
    depths[d] = depthOfPoint(B, p) }
  for (const id of A.units) { const u = W.units[id]; if (u) u.army = B.id; B.units.push(id) }
  B.depths = depths; delete W.armies[A.id] }
/** May two armies that were ordered together join now? Within depth tolerance, or both halted (they have had the turn to close up). */
export const canJoin = (ctx, A, B) => A.owner === B.owner && A.position === B.position && ((!A.path?.length && !B.path?.length) || !mergeProblems(ctx, A, B).length)

export function registerFormationActions(reg) {
  reg.register({ id: 'reassignContingent', module: 'war', class: 'dial', gateDomain: () => null, defaultVisibility: 'public', costs: () => [],
    validate: (ctx, a) => { const army = ctx.state.war.armies[a.params?.armyId], u = ctx.state.war.units[a.params?.unitId]
      if (!army || army.owner !== a.actor.country) return { ok: false, reasons: ['not your army'] }
      if (!u || !army.units.includes(u.id)) return { ok: false, reasons: ['that Contingent is not in the army'] }
      if (!DETACHMENTS.includes(a.params.to)) return { ok: false, reasons: ['unknown detachment'] }
      const from = detachmentOf(u); if (from === a.params.to) return { ok: false, reasons: ['already there'] }
      const depths = depthsOf(ctx, army), receiving = army.units.map(id => ctx.state.war.units[id]).filter(x => x && x.id !== u.id && detachmentOf(x) === a.params.to)
      const S = Math.min(unitSpeed(ctx, u), ...receiving.map(x => unitSpeed(ctx, x)))
      return Math.abs(depths[from] - depths[a.params.to]) <= depthTolerance(ctx, S) + 1e-9 ? { ok: true } : { ok: false, reasons: ['the detachments are too far apart in depth for these troops'] } },
    apply: (ctx, a) => { const u = ctx.state.war.units[a.params.unitId]; if (u && u.army === a.params.armyId) u.detachment = a.params.to } })      // validity was judged at turn start
  reg.register({ id: 'mergeArmies', module: 'war', class: 'commitment', gateDomain: () => null, defaultVisibility: 'public', costs: () => [],
    validate: (ctx, a) => { const W = ctx.state.war, A = W.armies[a.params?.from], B = W.armies[a.params?.into]
      if (!A || !B || A.owner !== a.actor.country) return { ok: false, reasons: ['not your armies'] }
      const bad = mergeProblems(ctx, A, B); return bad.length ? { ok: false, reasons: bad } : { ok: true } },
    apply: (ctx, a) => { const W = ctx.state.war, A = W.armies[a.params.from], B = W.armies[a.params.into]; if (A && B) mergeInto(ctx, A, B) } })
  reg.register({ id: 'splitArmy', module: 'war', class: 'commitment', gateDomain: () => null, defaultVisibility: 'public', costs: () => [],
    validate: (ctx, a) => { const army = ctx.state.war.armies[a.params?.armyId], ids = a.params?.unitIds
      if (!army || army.owner !== a.actor.country) return { ok: false, reasons: ['not your army'] }
      if (!Array.isArray(ids) || !ids.length || new Set(ids).size !== ids.length || !ids.every(id => army.units.includes(id))) return { ok: false, reasons: ['unitIds must be distinct Contingents of the army'] }
      return ids.length < army.units.length ? { ok: true } : { ok: false, reasons: ['the parent army must keep at least one Contingent'] } },
    apply: (ctx, a) => { const W = ctx.state.war, parent = W.armies[a.params.armyId], ids = a.params.unitIds.filter(x => parent?.units.includes(x))
      if (!ids.length || ids.length >= parent.units.length) return
      const id = ctx.nextId('a')
      parent.units = parent.units.filter(x => !ids.includes(x)); for (const uid of ids) W.units[uid].army = id
      W.armies[id] = { id, owner: parent.owner, units: ids, ...(parent.plan ? { plan: parent.plan } : {}), position: parent.position, prev: parent.prev ?? parent.position, destination: null, path: [], tactic: parent.tactic, ...(parent.tactics ? { tactics: { ...parent.tactics } } : {}), stance: parent.stance, traits: [], entrySide: entrySideOf(parent), routeSide: routeSideOf(parent), depths: { ...depthsOf(ctx, parent) } } } })
}
