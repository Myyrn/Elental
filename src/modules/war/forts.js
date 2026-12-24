// war/forts.js — Fortress/Blockade typing, the recurring-claim Garrison, and the siege actions Sally and Assault (kb war__kb.md; spec war__spec.md).
import { edgeKey } from '../worldmap/hex.js'
import { detachmentOf, tacticOf } from './positions.js'
import { tk } from './modifiers.js'
const BUILDERS = 'Builders'      // the economics Builders pool (economics/trade.js)
const W = ctx => ctx.state.war, P = ctx => ctx.state.world.provinces
const HARD_EDGES = ['mountain_pass', 'river', 'river_crossing']
export const fortEdge = (ctx, a, b) => { const e = ctx.state.world.edges[edgeKey(a, b)]; return e?.fortress && !e.reduced ? e : null }
/** 'hard' blocks movement until reduced; 'soft' only interdicts Supply. */
export const blockadeType = (ctx, a, b) => (HARD_EDGES.includes(ctx.state.world.edges[edgeKey(a, b)]?.type) || [a, b].some(p => P(ctx)[p].forestation >= ctx.T('war.forest.block')) ? 'hard' : 'soft')

/** Who holds a fortress: the controller of its home province (`e.home`, else the adjacent province its builder owns, else its first end), which is the occupier
 *  while that province is occupied. The holder decides passage and colour (war__kb Fortress rev 5). */
export const fortController = (e, provinces, occupations) => { const home = e.home ?? [e.a, e.b].find(p => e.owner && provinces[p]?.owner === e.owner) ?? e.a
  return occupations[home]?.occupier ?? provinces[home]?.owner ?? e.owner ?? null }
export const SUPPLY_ALLIES = ['Confederation', 'Defensive', 'Coalition', 'StandingOffensive']
/** `country` is allied with `other`, or `other` granted it Military Access. */
export const hasAccess = (ctx, country, other) => country === other || SUPPLY_ALLIES.includes(ctx.derive.diplomacy?.treatyTier(country, other)) ||
  (ctx.state.diplomacy?.treaties ?? []).some(t => t.status === 'active' && t.kind === 'MilitaryAccess' && t.grantor === other && t.parties.includes(country))
export const passesFort = (ctx, country, e) => { const holder = fortController(e, P(ctx), W(ctx).occupations); return holder === null || hasAccess(ctx, country, holder) }
/** Two borders are continuous when they share a hex corner: one province in common and the other two adjacent. */
export function bordersTouch([a, b], [c, d], adjacent) {
  const shared = [a, b].filter(p => p === c || p === d); if (shared.length !== 1) return false
  return adjacent(a === shared[0] ? b : a, c === shared[0] ? d : c) }
export function isContinuous(edges, adjacent) {
  const seen = new Set([0])
  for (const i of seen) edges.forEach((e, j) => { if (!seen.has(j) && bordersTouch(edges[i], e, adjacent)) seen.add(j) })
  return seen.size === edges.length }
export const fortEdges = params => params?.edges ?? (params?.edge?.length ? [params.edge] : [])

// ---- Garrison: a recurring claim on the Army labour of the province's Region. Losses are not traced to war harm (anonymous), but the dead leave the cells. ----
// `war.garrisons[p] = {men, from: [[cellKey, pool, n]]}`. Strength points = men / war.garrison.men. A province with no record yet reads as full (what it can muster).
const sum = a => a.reduce((s, x) => s + x, 0)
const scaleOf = ctx => tk(ctx, 'war.garrison.men')
export const garrisonCapacity = (ctx, p) => ctx.T('war.garrison.perPop') * P(ctx)[p].population
export const garrisonStrength = (ctx, p) => { const g = W(ctx).garrisons?.[p]; return g ? Math.min(g.men / scaleOf(ctx), garrisonCapacity(ctx, p)) : garrisonCapacity(ctx, p) }
const regionCells = (ctx, p) => { const region = ctx.state.world.regionSnapshot.assignment[p]; return Object.keys(ctx.state.polity.cells).filter(k => k.endsWith(`|${region}`)).sort() }
/** Commits up to `men` free Army labour of the Region, in proportion to what each cell and pool has free. */
function draw(ctx, p, g, men) {
  const slots = []
  for (const key of regionCells(ctx, p)) for (const [pool, n] of Object.entries(ctx.state.polity.cells[key].labour ?? {})) { if (!ctx.ruleset.pools[pool]?.combat) continue
    const free = n - (ctx.state.polity.cells[key].labourCommitted?.[pool] ?? 0); if (free > 0) slots.push([key, pool, free]) }
  const total = sum(slots.map(s => s[2])), take = Math.min(men, total); if (!(take > 0)) return
  for (const [key, pool, free] of slots) { const n = take * free / total, c = ctx.state.polity.cells[key]; (c.labourCommitted ??= {})[pool] = (c.labourCommitted[pool] ?? 0) + n
    const had = g.from.find(f => f[0] === key && f[1] === pool); if (had) had[2] += n; else g.from.push([key, pool, n]) }
  g.men += take }
/** Takes `men` out of the garrison, in proportion to its sources. `dead` of them also leave the population; the rest return to free labour. */
function remove(ctx, g, men, dead = 0) {
  const out = Math.min(men, g.men); if (!(out > 0)) return
  const share = out / g.men, deadShare = Math.min(1, dead / out)
  for (const f of g.from) { const [key, pool, n] = f, x = n * share, c = ctx.state.polity.cells[key]; f[2] = n - x; if (!c) continue
    c.labourCommitted[pool] = Math.max(0, (c.labourCommitted[pool] ?? 0) - x)
    const killed = x * deadShare; if (killed > 0) { c.labour[pool] = Math.max(0, (c.labour[pool] ?? 0) - killed); c.population = Math.max(0, c.population - killed) } }
  g.men -= out }
/** Battle or siege losses: the garrison falls to `strength` points. */
export function setGarrison(ctx, p, strength) {
  const g = ((W(ctx).garrisons ??= {})[p] ??= { men: garrisonCapacity(ctx, p) * scaleOf(ctx), from: [] })
  const lost = g.men - Math.max(0, strength) * scaleOf(ctx); if (lost > 0) remove(ctx, g, lost, lost * (1 - ctx.T('war.wounded.share'))) }
/** Each turn: the provinces of Countries at war hold a garrison. First muster = capacity x min(1, 2 x priority); later refills 0.25 x priority x capacity (none under siege).
 *  Peace, occupation or a lost province sends the men home. `atWar(country)` is step.js's. */
export function maintainGarrisons(ctx, atWar) {
  const all = (W(ctx).garrisons ??= {})
  for (const [p, prov] of Object.entries(P(ctx)).sort(([a], [b]) => (a < b ? -1 : 1))) {
    const need = prov.owner && !W(ctx).occupations[p] && atWar(prov.owner)
    if (!need) { if (all[p]) { remove(ctx, all[p], all[p].men); delete all[p] } continue }
    const region = ctx.state.world.regionSnapshot.assignment[p], priority = W(ctx).garrisonPriority?.[region] ?? tk(ctx, 'war.garrison.priority')
    const cap = garrisonCapacity(ctx, p) * scaleOf(ctx)
    if (!all[p]) { draw(ctx, p, all[p] = { men: 0, from: [] }, cap * Math.min(1, 2 * priority)); continue }
    if (all[p].men > cap * 1.02) remove(ctx, all[p], all[p].men - cap)
    else if (!W(ctx).sieges[p] && cap - all[p].men > 0.02 * cap) draw(ctx, p, all[p], Math.min(cap - all[p].men, tk(ctx, 'war.garrison.refill') * priority * cap)) } }   // a small shortfall is left alone, so population drift does not churn labour
/** The garrison as a full unit for one battle: a temporary unit (no origin cell, so no war harm). `done()` books the losses. */
export function garrisonUnit(ctx, p, armyId) {
  const id = `garrison:${p}`, scale = scaleOf(ctx), n = garrisonStrength(ctx, p) * scale
  W(ctx).units[id] = { id, army: armyId, pool: 'Shock Infantry', n, cohesion: 1, supply: 1, originCell: 'garrison', detachment: 'center' }
  return { id, n, done: () => { setGarrison(ctx, p, W(ctx).units[id].n / scale); delete W(ctx).units[id] } } }

/** Soft fortress against `army`'s supply: passes its holder, or when an army of the owner blockades it with mult x the far garrison. */
export function supplyInterdicted(ctx, army, a, b, friendly) {
  const e = fortEdge(ctx, a, b); if (!e || passesFort(ctx, army.owner, e) || blockadeType(ctx, a, b) === 'hard') return false
  const far = [a, b].filter(p => !friendly(p)); if (!far.length) return false
  const men = Object.values(W(ctx).armies).filter(o => o.owner === army.owner && (o.position === a || o.position === b))
    .reduce((s, o) => s + o.units.map(id => W(ctx).units[id]).filter(u => u && tacticOf(o, detachmentOf(u)) === 'blockade').reduce((t, u) => t + u.n, 0), 0)
  return men === 0 || men < ctx.T('war.blockade.mult') * tk(ctx, 'war.garrison.men') * Math.max(...far.map(p => garrisonStrength(ctx, p))) }

export function registerSiegeActions(reg) {
  const own = (ctx, a) => { const ar = W(ctx).armies[a.params?.armyId]; return ar && ar.owner === a.actor.country ? ar : null }
  const no = reason => ({ ok: false, reasons: [reason] })
  reg.register({ id: 'setGarrisonPriority', module: 'war', class: 'dial', gateDomain: () => null, defaultVisibility: 'covert', costs: () => [],
    validate: (ctx, a) => { const { region, value } = a.params ?? {}
      if (!region || ctx.derive.worldmap.regionOwner(region) !== a.actor.country) return no('not your Region')
      return typeof value === 'number' && value >= 0 && value <= 1 ? { ok: true } : no('value must be a number in [0, 1]') },
    apply: (ctx, a) => { (W(ctx).garrisonPriority ??= {})[a.params.region] = a.params.value } })
  // kb Fortress / Blockade Typing + Diplomacy Axis Bundle (Fortification): the Government raises a fortress on a border edge of one of its provinces (rev 9 / proposed 2026-12-19; numbers placeholders).
  // One fortress may cover several continuous borders (rev 5); cost and Builders are per border.
  reg.register({ id: 'buildFortress', module: 'war', class: 'event', gateDomain: () => null, defaultVisibility: 'public', costs: () => [],
    validate: (ctx, a) => { const me = a.actor?.country, g = ctx.state.admin?.governments?.[me], edges = fortEdges(a.params), adjacent = (x, y) => (ctx.derive.worldmap.neighbors(x) ?? []).includes(y)
      if (a.actor?.kind !== 'government' || !g) return no('a Government act'); if (!edges.length) return no('pick a border')
      if (new Set(edges.map(([x, y]) => edgeKey(x, y))).size !== edges.length) return no('a border is listed twice')
      const need = {}
      for (const [x, y] of edges) { const e = ctx.state.world.edges[edgeKey(x, y)]
        // an ordinary border has no edge record until a fortress is raised on it
        if (!e && !adjacent(x, y)) return no('no border between those provinces'); if (e?.fortress && !e.reduced) return no('there is a fortress already')
        const mine = [x, y].filter(q => P(ctx)[q]?.owner === me); if (!mine.length) return no('every border must touch a province of the Country')
        for (const q of mine) if (ctx.derive.diplomacy?.fortificationBanned?.(me, ctx.state.world.regionSnapshot?.assignment?.[q])) return no('a Fortification ban binds the Country there')
        const region = ctx.state.world.regionSnapshot?.assignment?.[mine[0]]; need[region] = (need[region] ?? 0) + ctx.T('war.fort.builders') }
      if (!isContinuous(edges, adjacent)) return no('the borders must be continuous')
      for (const [region, builders] of Object.entries(need)) {
        const free = Object.entries(ctx.state.polity.cells).filter(([k]) => k.endsWith(`|${region}`)).reduce((t, [, c]) => t + Math.max(0, (c.labour?.[BUILDERS] ?? 0) - (c.labourCommitted?.[BUILDERS] ?? 0)), 0)
        if (free < builders) return no('not enough free Builders in the Region') }
      return (g.ledger ?? 0) >= ctx.T('war.fort.cost') * edges.length ? { ok: true } : no('not enough in the Ledger') },
    apply: (ctx, a) => { const me = a.actor.country, edges = fortEdges(a.params), fort = `fort.${ctx.state.meta.turn}.${edges.map(([x, y]) => edgeKey(x, y)).sort()[0]}`
      ctx.state.admin.governments[me].ledger -= ctx.T('war.fort.cost') * edges.length
      for (const [x, y] of edges) { const e = (ctx.state.world.edges[edgeKey(x, y)] ??= {})
        e.a ??= x; e.b ??= y // ends of a plain border, so it can be drawn
        Object.assign(e, { fortress: true, owner: me, home: [x, y].find(q => P(ctx)[q]?.owner === me), fort, builtTurn: ctx.state.meta.turn }); delete e.reduced; delete e.progress } } })
  reg.register({ id: 'sally', module: 'war', class: 'event', gateDomain: () => null, defaultVisibility: 'public', costs: () => [],
    validate: (ctx, a) => { const p = a.params?.province, s = W(ctx).sieges[p]
      if (!s || P(ctx)[p]?.owner !== a.actor.country) return no('no siege of your province there')
      return garrisonStrength(ctx, p) * tk(ctx, 'war.garrison.men') >= 1 ? { ok: true } : no('no garrison left') },
    apply: (ctx, a) => { const s = W(ctx).sieges[a.params.province]; if (s) s.sally = true } })
  reg.register({ id: 'assault', module: 'war', class: 'event', gateDomain: () => null, defaultVisibility: 'public', costs: () => [],
    validate: (ctx, a) => { const ar = own(ctx, a); if (!ar || W(ctx).sieges[ar.position]?.besieger !== ar.owner) return no('the army is not besieging')
      return ar.units.some(id => ctx.ruleset.pools[W(ctx).units[id].pool].combat.siege && W(ctx).units[id].n >= 1) ? { ok: true } : no('no Siege Corps') },
    apply: (ctx, a) => { const ar = own(ctx, a), s = ar && W(ctx).sieges[ar.position]; if (s) s.assault = ar.id } })
}
