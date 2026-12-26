// economics/derive.js — pure readouts. Every number via ctx.T / ruleset.
import { cellsOfCountry } from '../worldmap/regions.js'
import { parseCellKey } from '../../kernel/ids.js'
const sum = a => a.reduce((s, x) => s + x, 0), clamp01 = x => Math.min(1, Math.max(0, x))
const W = ctx => ctx.derive.worldmap

export const poolLabour = (ctx, key, pool) => {                    // production side of the dual-claim split
  const c = ctx.state.polity.cells[key]; return Math.max(0, Math.max(0, (c.labour[pool] ?? 0) - (c.labourCommitted?.[pool] ?? 0)) * (1 - 0.5 * (c.defiance?.duty ?? 0)) + (ctx.scratch?.refocus?.[key]?.[pool] ?? 0)) }      // a strike idles half the withheld share; market re-focus (adapt.js) adds or removes effective effort this turn
/** Holds the lookup tables of `ctx._eco` (hubs, cell zones, cells by Region, zone edges, Nation shares) while `fn` runs. ONLY for passes that change no cells,
 *  provinces, owners or presence: the economy step, and read-only planning. */
export function steady(ctx, fn) {
  if (ctx._eco || !ctx.state?.polity) return fn()
  openSteady(ctx)
  try { return fn() } finally { ctx._eco = null } }
export const openSteady = ctx => { ctx._eco = { cells: ctx.state.polity.cells, hubs: new Map(), cellZones: new Map(), byRegion: null, edges: null, shares: new Map(), grants: null } }
/** Cell keys of one Region, in state order. Inside a steady pass (`ctx._eco`) the grouping is made once. */
export function regionCells(ctx, region) {
  const cells = ctx.state.polity.cells, E = ctx._eco
  if (!E || E.cells !== cells) return Object.keys(cells).filter(k => parseCellKey(k).region === region)
  if (!E.byRegion) { E.byRegion = new Map()
    for (const k of Object.keys(cells)) { const r = parseCellKey(k).region; let l = E.byRegion.get(r); if (!l) E.byRegion.set(r, l = []); l.push(k) } }
  return E.byRegion.get(region) ?? [] }
export const labourAt = (ctx, p, pool) => {
  const memo = ctx._eco?.labour                                     // set only while nothing that feeds it changes (extraction)
  if (!memo) return labourNow(ctx, p, pool)
  const k = `${p}|${pool}`; let v = memo.get(k); if (v === undefined) memo.set(k, v = labourNow(ctx, p, pool))
  return v }
const labourNow = (ctx, p, pool) => {
  const region = ctx.state.world.regionSnapshot.assignment[p]; if (!region) return 0
  return sum(regionCells(ctx, region).map(k => poolLabour(ctx, k, pool) * W(ctx).cellProvShare(k, p))) }
export function resourceYield(ctx, prov, good) {
  if (good === 'Timber') return ctx.T('yield.timberPerForest') * prov.forestation
  const t = ctx.ruleset.terrain[prov.terrain], favored = !(t?.coastalOnly ?? []).includes(good) || prov.waterSource === 'coastal'      // Arctic Fish: the favor counts only on the coast (kb World Map Resource Extraction)
  return ctx.T('yield.baseline') + (favored ? t?.favor?.[good] ?? 0 : 0) }
const byPool = new WeakMap()
/** The raw goods a pool extracts, listed once per goods table. */
function poolGoods(goods, pool) {
  let m = byPool.get(goods); if (!m) byPool.set(goods, m = new Map())
  let l = m.get(pool); if (!l) m.set(pool, l = Object.keys(goods).filter(g => goods[g].tier === 'raw' && goods[g].extractPool === pool))
  return l }
export function extract(ctx, p, good) {                           // pool labour is SPLIT across the goods that pool can extract here: labour follows value (yield x base value)^theta
  const prov = ctx.state.world.provinces[p]; if (prov.habitability === 'Wasteland') return 0           // Wasteland yields nothing
  const pool = ctx.ruleset.goods[good].extractPool, y = g => resourceYield(ctx, prov, g) * (prov.resourceOverrides?.[g] ?? 1)
  const weight = g => (y(g) * ctx.ruleset.goods[g].baseValue * (ctx.scratch?.signal?.(p, g) ?? 1)) ** ctx.T('prod.theta')   // labour follows LIVE value (base x scarcity), derived this turn
  const rivals = poolGoods(ctx.ruleset.goods, pool).filter(g => y(g) > 0)
  const tw = sum(rivals.map(weight)); if (!tw) return 0
  const L = labourAt(ctx, p, pool) * weight(good) / tw
  return ctx.T('prod.k') * y(good) * L ** ctx.T('prod.alpha') }

// ---- trade zones: derived, never stored (hub = hill-climb on pull = gravity x border openness)
const tie = p => { let h = 0; for (const ch of p) h = (h * 31 + ch.charCodeAt(0)) % 9973; return h / 9973 * 1e-6 }         // deterministic tie-break so hubs form on equal terrain
const rawGravity = (ctx, p) => (ctx.state.economy.lastOutput?.[p] ?? ctx.state.world.provinces[p].population) * (ctx.state.economy.tradeInfra[p] ?? 0)
/** gravity = own pull plus half of the neighbours' (smoothed so hubs merge into zones of several provinces); cached per ctx until reset at the end of step 3 */
export const gravity = (ctx, p) => { const c = (ctx._grav ??= {}); if (c[p] === undefined) c[p] = rawGravity(ctx, p) + 0.5 * sum(W(ctx).neighbors(p).map(q => rawGravity(ctx, q))) + tie(p); return c[p] }
/** Border openness between two owners as Economics sees it (kb rev 3): 1 inside a Country; across a border `diplomacy.borderOpenness` (1 when Diplomacy is absent),
 *  counted as 0 (closed) below T('zone.openFloor'); unowned land or water never pulls across an owner boundary. Cached in the gravity cache, so it is reset with it. */
const openness = (ctx, a, b) => {
  if (a === b) return 1
  if (!a || !b) return 0
  const c = (ctx._grav ??= {}), k = a < b ? `#open|${a}|${b}` : `#open|${b}|${a}`
  if (c[k] === undefined) { const o = ctx.derive.diplomacy?.borderOpenness?.(a, b) ?? 1; c[k] = o >= ctx.T('zone.openFloor') ? o : 0 }
  return c[k] }
export function hubOf(ctx, p) {                                       // inside the economy step a province's hub is found once (gravity, openness and owners hold still there)
  const E = ctx._eco
  if (!E || E.cells !== ctx.state.polity.cells) return climb(ctx, p)
  let h = E.hubs.get(p); if (h !== undefined) return h
  const path = []; h = climb(ctx, p, path)
  for (const q of path) E.hubs.set(q, h)                               // every province on the way up shares the hub
  return h }
function climb(ctx, p, path) {                                        // hill-climb over ALL neighbours by pull = gravity x openness (ties by id); gravity strictly rises each step, so it terminates
  const P = ctx.state.world.provinces; let cur = p
  for (let i = 0; i < 64; i++) {
    path?.push(cur)
    let best = null, top = 0; const owner = P[cur].owner
    for (const q of W(ctx).neighbors(cur)) { const v = gravity(ctx, q) * openness(ctx, owner, P[q].owner); if (v > 0 && (v > top || (v === top && q < best))) { best = q; top = v } }
    if (best === null || top <= gravity(ctx, cur)) return cur
    cur = best
  }
  if (path) path.length = 1                                             // cut off: the answer holds for the start only
  return cur
}
export const zoneOf = (ctx, p) => hubOf(ctx, p)
/** hub -> its provinces. Kept with the gravity cache and reused while that cache lives and no province has changed owner (the only other input that moves a hub). */
export const zones = ctx => {
  const P = ctx.state.world.provinces, hit = ctx._grav?.['#zones']
  if (hit && hit.P === P && hit.list.every((pr, i) => pr.owner === hit.owners[i])) return hit.z
  const z = {}; for (const p of Object.keys(P)) (z[zoneOf(ctx, p)] ??= []).push(p)
  const list = Object.values(P); (ctx._grav ??= {})['#zones'] = { P, list, owners: list.map(pr => pr.owner), z }
  return z }
export function cellZone(ctx, key) {
  const E = ctx._eco
  if (!E || E.cells !== ctx.state.polity.cells) return zoneOfCell(ctx, key)
  let z = E.cellZones.get(key); if (z === undefined) E.cellZones.set(key, z = zoneOfCell(ctx, key))
  return z }
function zoneOfCell(ctx, key) {                                       // ASSUME: zone of the Region's province with the cell Nation's largest presence
  const { nation, region } = parseCellKey(key), ps = W(ctx).regionProvinces(region)
  return zoneOf(ctx, ps.reduce((b, p) => W(ctx).presence(p, nation) > W(ctx).presence(b, nation) ? p : b, ps[0])) }
export const zoneEdges = ctx => { const E = ctx._eco; return E && E.cells === ctx.state.polity.cells ? (E.edges ??= edgesNow(ctx)) : edgesNow(ctx) }
const edgesNow = ctx => { const zs = zones(ctx), zi = {}, out = {}
  for (const [z, ps] of Object.entries(zs)) ps.forEach(p => zi[p] = z)
  for (const p of Object.keys(zi)) for (const q of W(ctx).neighbors(p)) if (zi[q] && zi[q] !== zi[p]) { const k = [zi[p], zi[q]].sort().join('~'); out[k] = [zi[p], zi[q]].sort() }
  return Object.values(out) }
export const throughputCap = (ctx, a, b) => ctx.T('zone.capBase') * Math.min(ctx.state.economy.tradeInfra[a] ?? 0, ctx.state.economy.tradeInfra[b] ?? 0) / 100

// ---- scarcity / prices
export const scarcity = (ctx, S, D) => Math.min(ctx.T('scar.max'), Math.max(ctx.T('scar.min'), (D + ctx.T('scar.eps')) / (S + ctx.T('scar.eps')))) ** ctx.T('scar.elasticity')
export const priceLevel = ctx => { const e = ctx.state.economy.coinage; return ((e.supply / e.lastVolume) / e.ratio0) ** ctx.T('money.kappa') }

// ---- administrative envelope: linear sum over committed pool units (kb rev 2: no division by total units), each pool degraded by its own upkeep shortfall
const envelopeOf = (ctx, country, cells) => {
  const out = { control: 0, coordination: 0, observation: 0 }
  for (const c of cells) for (const [pool, units] of Object.entries(c.labourCommitted ?? {})) { const env = ctx.ruleset.pools[pool]?.envelope; if (!env) continue
    const f = 1 - (ctx.state.admin.governments[country]?.poolUnmet?.[pool] ?? 0)
    for (const ax of Object.keys(out)) out[ax] += units * (env[ax] ?? 0) * f }
  return out }
export function produceCCO(ctx, country) {
  return envelopeOf(ctx, country, cellsOfCountry(ctx, country).map(([, c]) => c)) }
/** The same envelope restricted to the pools staffed from ONE Region's cells (administration__kb: an assembly's debating capacity follows the Coordination produced by its Region); degraded by the owner's upkeep shortfall like the Country's.
 *  Σ over a Country's Regions = produceCCO(country). */
export function produceCCOByRegion(ctx, region) {
  return envelopeOf(ctx, W(ctx).regionOwner(region), Object.entries(ctx.state.polity.cells).filter(([key]) => parseCellKey(key).region === region).map(([, c]) => c)) }

// ---- contribution (supplies Fairness)
/** Share of a Country's cells that hold a live war (security) Question. */
export const warQuestionShare = (ctx, country) => { const keys = Object.keys(ctx.state.polity.cells).filter(k => W(ctx).regionOwner(parseCellKey(k).region) === country)
  if (!keys.length) return 0
  const asking = new Set((ctx.derive.polity?.questions?.() ?? []).filter(q => q.need === 'security').map(q => q.cell))
  return keys.filter(k => asking.has(k)).length / keys.length }
/** Non-market contribution of the armed pools: committed military labour x how live the war Questions are. */
function militaryRelief(ctx, key, c) {
  const men = sum(Object.entries(c.labourCommitted ?? {}).filter(([p]) => ctx.ruleset.pools?.[p]?.combat).map(([, n]) => n))
  if (!(men > 0) || !ctx.derive.economics?.warQuestionShare) return 0
  return (ctx.ruleset.tuning?.['contrib.military']?.value ?? 1) * men * ctx.derive.economics.warQuestionShare(W(ctx).regionOwner(parseCellKey(key).region)) }
export const poolScarcity = (ctx, pool) => { const cells = Object.values(ctx.state.polity.cells), tot = sum(cells.map(c => sum(Object.values(c.labour)))) || 1
  const mine = sum(cells.map(c => c.labour[pool] ?? 0)) || 1; return (tot / mine) ** ctx.T('contrib.beta') }
export const contribution = (ctx, key) => { const c = ctx.state.polity.cells[key]; const main = Object.entries(c.labour).sort((a, b) => b[1] - a[1])[0]?.[0]
  return (c.salesValueBase ?? 0) * (main ? ctx.derive.economics.poolScarcity(main) : 1) + (c.reliefDelivered ?? 0) + ctx.T('teach.value') * (c.flow?.teaching ?? 0) + militaryRelief(ctx, key, c) }   // retraining counts as a FLOW (Economics §5)

export const economicsDerive = { poolScarcity, produceCCO, produceCCOByRegion, contribution, warQuestionShare, poolLabour, labourAt, extract, zoneOf, zones, cellZone, priceLevel }
