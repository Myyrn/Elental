// war/graph.js — land movement graph: World Map edges only (not trade edges).
import { edgePassable, edgeKey } from '../worldmap/hex.js'
import { fortEdge, blockadeType, passesFort } from './forts.js'
import { isLane, lanesFrom, laneIndex, canSail } from './naval.js'
export const hasTrait = (army, t) => (army?.traits ?? []).includes(t)
/** Water provinces (terrain Sea, an open sea or a lake: `waterBody`) are not land: `ruleset.traversal.Sea|Lake.land === false` keeps armies on foot out of them (kb 2026-11-09/10; crossing by sea lane: naval.js). */
export const landBlocked = (ctx, province) => { if (!province || province.terrain !== 'Sea') return false
  return ctx.ruleset.traversal?.[province.waterBody === 'lake' ? 'Lake' : 'Sea']?.land === false }
/** false | {cost} — water blocked; Mountain interior blocked unless pass; forest hard-block (forest_movement overrides); hard Fortress edges blocked until reduced (they pass their `owner`; soft ones only interdict Supply); river crossing costs extra. */
export function stepAllowed(ctx, a, b, army, lanes, sail) {          // `lanes`, `sail`: a search passes its lane index and its one `canSail` answer
  const P = ctx.state.world.provinces; if (!P[a] || !P[b]) return false
  if (landBlocked(ctx, P[a]) || landBlocked(ctx, P[b])) return false
  if (isLane(ctx, a, b, lanes)) return army && (sail ? sail() : canSail(ctx, army)) ? { cost: 1 } : false        // a lane is one quick hop, for an army its Country can ship
  if (!edgePassable(a, b, ctx.state.world.edges, p => P[p].terrain)) return false
  if (P[b].forestation >= ctx.T('war.forest.block') && !hasTrait(army, 'forest_movement')) return false
  const e = ctx.state.world.edges[edgeKey(a, b)]; const f = fortEdge(ctx, a, b); if (f && !(army && passesFort(ctx, army.owner, f)) && blockadeType(ctx, a, b) === 'hard') return false
  return { cost: e?.type === 'river' && !e.bridge ? ctx.T('war.river.cost') : 1 } }
/** Binary heap of [distance, province], nearest first, ties by id. */
const before = (x, y) => x[0] < y[0] || (x[0] === y[0] && x[1] < y[1])
function push(h, item) { let i = h.length; h.push(item)
  while (i) { const up = (i - 1) >> 1; if (!before(item, h[up])) break; h[i] = h[up]; i = up }
  h[i] = item }
function pop(h) { const top = h[0], last = h.pop(); if (!h.length) return top
  let i = 0
  for (;;) { let c = 2 * i + 1; if (c >= h.length) break; if (c + 1 < h.length && before(h[c + 1], h[c])) c++; if (!before(h[c], last)) break; h[i] = h[c]; i = c }
  h[i] = last; return top }
/** Dijkstra over passable edges from `from`; stops once `to` is settled, or covers everything reachable when `to` is null. */
function search(ctx, from, army, to) {
  const dist = { [from]: 0 }, prev = {}, open = [[0, from]], seen = new Set(), lanes = laneIndex(ctx)
  let can; const sail = () => (can ??= canSail(ctx, army))
  while (open.length) { const cur = pop(open)[1]; if (seen.has(cur)) continue; seen.add(cur); if (cur === to) break
    const near = ctx.derive.worldmap.neighbors(cur), over = lanes.has(cur) ? [...near, ...lanesFrom(ctx, cur, lanes)] : near
    for (const n of over) { const s = stepAllowed(ctx, cur, n, army, lanes, sail); if (!s) continue; const d = dist[cur] + s.cost
      if (dist[n] === undefined || d < dist[n]) { dist[n] = d; prev[n] = cur; push(open, [d, n]) } } }
  return { dist, prev } }
export function findPath(ctx, from, to, army) {                         // returns provinces after `from`
  if (from === to) return []
  const { dist, prev } = search(ctx, from, army, to)
  if (dist[to] === undefined) return null
  const path = []; for (let c = to; c !== from; c = prev[c]) path.unshift(c); return path }
/** One search for many destinations: `to => findPath(ctx, from, to, army)?.length ?? null`. Holds only while the state is unchanged. */
export function pathLengths(ctx, from, army) {
  const { dist, prev } = search(ctx, from, army, null), hops = new Map([[from, 0]])
  return to => { if (dist[to] === undefined && to !== from) return null
    const chain = []; let c = to; while (!hops.has(c)) { chain.push(c); c = prev[c] }
    for (let n = hops.get(c), i = chain.length - 1; i >= 0; i--) hops.set(chain[i], ++n)
    return hops.get(to) } }
export const bfsDistance = (ctx, from, isGoal, canEnter = () => true, next = c => ctx.derive.worldmap.neighbors(c)) => { const d = { [from]: 0 }, q = [from], P = ctx.state.world.provinces
  while (q.length) { const c = q.shift(); if (isGoal(c)) return { province: c, distance: d[c] }
    for (const n of next(c)) if (d[n] === undefined && !landBlocked(ctx, P[n]) && canEnter(n, c)) { d[n] = d[c] + 1; q.push(n) } }
  return null }
