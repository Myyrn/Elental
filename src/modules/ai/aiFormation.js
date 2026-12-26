// ai/aiFormation.js — AI-War Rules 14–16 (ai_war__kb): where each army goes, when an overwhelming army splits, when an army is re-sorted. Called from aiWar.js for each non-player Country at war; no stored state.
// Same surface as the player: `orderMove`, `splitArmy`, `resortArmy`. Numbers are placeholders.
import { pathLengths } from '../war/graph.js'
import { controller } from '../war/internal.js'
import { autoSort, getTemplate } from '../war/templates.js'
import { detachmentOf } from '../war/positions.js'
export const AI_FORMATION_DEFAULTS = { 'ai.split.ratio': 2.5, 'ai.split.share': 0.4, 'ai.resort.share': 0.2 }
const key = (ctx, k) => ctx.ruleset?.tuning?.[k]?.value ?? AI_FORMATION_DEFAULTS[k]
const sum = a => a.reduce((s, x) => s + x, 0), byId = (a, b) => (a < b ? -1 : 1), me = cid => ({ kind: 'government', country: cid })
const men = (ctx, a) => sum(a.units.map(id => ctx.state.war.units[id]?.n ?? 0))
const valid = (ctx, order) => { try { return ctx.registry.get(order.type).validate(ctx, order).ok !== false } catch { return false } }
/** Route length in steps (null = no route). One search per army serves every objective; make a fresh one for each plan. */
function distances() { const made = new Map()
  return (ctx, a, to) => { if (a.position === to) return 0
    try { let d = made.get(a); if (!d) made.set(a, d = pathLengths(ctx, a.position, a)); return d(to) } catch { return null } } }

/** The places worth marching on: where enemy armies stand (by army id), then enemy-held provinces not already occupied by us (as `simpleWar` chooses them). */
export function objectives(ctx, cid, enemies) {
  const W = ctx.state.war, list = []
  for (const a of Object.values(W.armies).filter(a => enemies.includes(a.owner)).sort((x, y) => byId(x.id, y.id))) if (!list.includes(a.position)) list.push(a.position)
  for (const id of Object.keys(ctx.state.world.provinces).sort()) if (enemies.includes(controller(ctx, id)) && (!W.occupations?.[id] || W.blocs?.[W.occupations[id].occupier]) && !list.includes(id)) list.push(id)
  return list }

/** Rule 14, the plan: an army already marching keeps its destination; each idle army, in id order, takes the nearest objective that no army of the Country has yet (the nearest at all when every one is taken).
 *  Returns { target: {armyId: province}, free: objectives nobody has }. */
export function planFront(ctx, cid, mine, enemies, distance = distances()) {
  const objs = objectives(ctx, cid, enemies), target = {}, claimed = new Set()
  for (const a of mine) if (a.path?.length && a.destination) { target[a.id] = a.destination; claimed.add(a.destination) }
  for (const a of mine) { if (target[a.id]) continue
    const cand = objs.map(p => ({ p, d: distance(ctx, a, p) })).filter(x => x.d !== null).sort((x, y) => (claimed.has(x.p) ? 1 : 0) - (claimed.has(y.p) ? 1 : 0) || x.d - y.d || byId(x.p, y.p))
    if (cand.length) { target[a.id] = cand[0].p; claimed.add(cand[0].p) } }
  return { target, free: objs.filter(p => !claimed.has(p)) } }

/** Share of an army's men that the Default template would put in another detachment (the template is run on a copy). */
export function sortDrift(ctx, army, templateId = 'Default') {
  const tpl = getTemplate(ctx, army.owner, templateId); if (!tpl) return 0
  const copy = Object.fromEntries(army.units.map(id => [id, structuredClone(ctx.state.war.units[id])]).filter(([, u]) => u)), total = sum(Object.values(copy).map(u => u.n)); if (!(total > 0)) return 0
  const want = autoSort({ state: { war: { units: copy } } }, { ...army, units: Object.keys(copy) }, tpl)
  return sum(Object.keys(copy).filter(id => want[id] !== detachmentOf(ctx.state.war.units[id])).map(id => copy[id].n)) / total }

export function formationOrders(ctx, cid, mine, enemies, plan, merge) {
  const out = [], W = ctx.state.war, turn = ctx.state.meta.turn, foes = Object.values(W.armies).filter(a => enemies.includes(a.owner))
  const idle = mine.filter(a => !(a.path?.length) && a.id !== merge?.params.from && a.id !== merge?.params.into)

  // 14 objectives: with two or more armies, each idle one marches on its own objective (this order resolves after `simpleWar`'s, which sends them all to the same place)
  if (mine.length >= 2) for (const a of mine.filter(a => !(a.path?.length))) { const to = plan.target[a.id]
    if (to && to !== a.position) { const o = { id: `ai.${cid}.objective.${a.id}.${turn}`, actor: me(cid), type: 'orderMove', params: { armyId: a.id, to } }; if (valid(ctx, o)) out.push(o) } }

  // 15 splitting: an idle army that dwarfs the strongest enemy army (or meets none) while an objective nobody has is left detaches its smallest Contingents, at most `ai.split.share` of its men and never all
  if (plan.free.length) { const strongest = Math.max(0, ...foes.map(a => men(ctx, a)))
    for (const a of idle.filter(a => a.units.length >= 2 && !foes.some(f => f.position === a.position)).sort((x, y) => men(ctx, y) - men(ctx, x) || byId(x.id, y.id))) {
      if (!(men(ctx, a) >= key(ctx, 'ai.split.ratio') * Math.max(strongest, 1e-9))) continue
      const cap = key(ctx, 'ai.split.share') * men(ctx, a), ids = []; let got = 0
      for (const u of a.units.map(id => W.units[id]).filter(Boolean).sort((x, y) => x.n - y.n || byId(x.id, y.id))) { if (ids.length >= a.units.length - 1 || got + u.n > cap + 1e-9) break; ids.push(u.id); got += u.n }
      const o = { id: `ai.${cid}.split.${a.id}.${turn}`, actor: me(cid), type: 'splitArmy', params: { armyId: a.id, unitIds: ids } }
      if (ids.length && valid(ctx, o)) { out.push(o); break } } }                                         // one split a turn

  // 16 re-sorting: an idle army, in no fight, whose Contingents the Default template would put elsewhere for at least `ai.resort.share` of its men is sorted again (sorting resets stances; `setStance` resolves after it)
  for (const a of idle.filter(a => a.units.length >= 2 && !foes.some(f => f.position === a.position))) {
    if (sortDrift(ctx, a) < key(ctx, 'ai.resort.share')) continue
    const o = { id: `ai.${cid}.resort.${a.id}.${turn}`, actor: me(cid), type: 'resortArmy', params: { armyId: a.id, templateId: 'Default' } }; if (valid(ctx, o)) out.push(o) }
  return out }
