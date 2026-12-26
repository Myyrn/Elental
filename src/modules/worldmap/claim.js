// worldmap/claim.js — claiming unowned land (world_map__kb: Population dynamics, settled 2026-12-17; spec: world_map__spec.md).
// Two routes, one rule: an unowned land province that borders the claimant joins that neighbouring Region as frontier, paid in money and free Builders labour.
// The Government pays from its Ledger; a cell (Settlement not forbidden) pays from its Wealth, goes there with a cohort, and does so only when grievance, land
// scarcity or low standing gives it a motive. Both are queued and applied at step 8 (migration.js applyPendingMoves), so a Builder funds one claim per turn.
import { once } from '../../kernel/still.js'
import { dropRegionIndex } from './regions.js'
import { parseCellKey } from '../../kernel/ids.js'
import { neighbors, parseId } from './hex.js'
import { canSettle, moveCohort, queueMove } from './migration.js'
const sum = a => a.reduce((s, x) => s + x, 0), clamp01 = x => Math.min(1, Math.max(0, x)), POOL = 'Builders'
const nbrs = (ctx, p) => { const { x, y } = parseId(p), g = ctx.state.world.grid, P = ctx.state.world.provinces; return neighbors(x, y, g.w, g.h).map(n => `p:${n.x},${n.y}`).filter(q => P[q]) }
const ceilingOf = p => (p.maxPopulationDensity !== undefined && p.maxArea !== undefined ? p.maxPopulationDensity * p.maxArea : Infinity)
const claimable = (ctx, q) => { const pr = ctx.state.world.provinces[q]; return !!pr && !pr.owner && canSettle(ctx, q) }
const regionsBeside = (ctx, q, country) => { const P = ctx.state.world.provinces, asg = ctx.state.world.regionSnapshot.assignment, hits = {}
  for (const p of nbrs(ctx, q)) if (P[p].owner === country && asg[p]) hits[asg[p]] = (hits[asg[p]] ?? 0) + 1
  return hits }
/** Free Builders of a Region's cells, less what claims of this pass already hired. */
const builders = (ctx, region, used) => Object.values(ctx.state.polity.cells).filter(c => c.region === region).sort((a, b) => (a.key < b.key ? -1 : 1))
  .map(c => [c, Math.max(0, (c.labour?.[POOL] ?? 0) - (c.labourCommitted?.[POOL] ?? 0) - (used[c.key] ?? 0))]).filter(([, n]) => n > 0)

/** Hire the Builders and pay them the claim's money, pro rata to the labour each gave (nothing is created or destroyed). */
function hire(ctx, region, cost, used) {
  const need = ctx.T('claim.builders'), free = builders(ctx, region, used), total = sum(free.map(([, n]) => n))
  for (const [c, n] of free) { const share = n / total; used[c.key] = (used[c.key] ?? 0) + need * share; c.wealth += cost * share } }

function take(ctx, q, country, region) {
  const w = ctx.state.world, pr = w.provinces[q]
  pr.owner = country; if (pr.habitability !== 'Settled') pr.habitability = 'Claimed/Frontier'
  w.regionSnapshot.assignment[q] = region; dropRegionIndex(ctx) }

/** Government route, pure dry run: {ok, reasons, region}. The Region is the bordering one with free Builders: under 8 provinces first, then the longest shared border, then id. */
export function planClaim(ctx, country, q, used = {}) {
  const no = r => ({ ok: false, reasons: [r] }), g = ctx.state.admin?.governments?.[country]
  if (!g) return no('a Government act')
  if (!claimable(ctx, q)) return no('the province must be unowned land')
  const hits = regionsBeside(ctx, q, country); if (!Object.keys(hits).length) return no('the province does not border your territory')
  if (!((g.ledger ?? 0) >= ctx.T('claim.cost'))) return no('not enough in the Ledger')
  const size = r => Object.values(ctx.state.world.regionSnapshot.assignment).filter(x => x === r).length
  const region = Object.keys(hits).filter(r => sum(builders(ctx, r, used).map(([, n]) => n)) >= ctx.T('claim.builders'))
    .sort((a, b) => (size(a) >= 8) - (size(b) >= 8) || hits[b] - hits[a] || (a < b ? -1 : 1))[0]
  return region ? { ok: true, region } : no('not enough free Builders beside the province') }

const grouped = (pairs) => { const m = new Map(); for (const [k, v] of pairs) { let l = m.get(k); if (!l) m.set(k, l = []); l.push(v) } return m }
const provsByRegion = (ctx, r) => once(ctx, 'claim.provs', () => grouped(Object.entries(ctx.state.world.regionSnapshot.assignment).map(([p, x]) => [x, p]))).get(r) ?? []      // assignment order
const cellsByRegion = (ctx, r) => once(ctx, 'claim.cells', () => grouped(Object.values(ctx.state.polity.cells).map(x => [x.region, x]))).get(r) ?? []
/** How hard the cell is pushed out, 0..: max(worst grievance, crowding of its Region) + claim.statusK x low standing among the Region's cells (1 = the lowest). */
export function claimMotive(ctx, key) {
  const c = ctx.state.polity.cells[key], P = ctx.state.world.provinces
  const ps = provsByRegion(ctx, c.region).filter(p => P[p].habitability !== 'Wasteland')
  const cap = sum(ps.map(p => ceilingOf(P[p]))), crowd = Number.isFinite(cap) && cap > 0 ? clamp01(sum(ps.map(p => P[p].population)) / cap) : 0
  const grievance = clamp01(Math.max(0, ...Object.values(c.grievance ?? {})))
  const ranks = cellsByRegion(ctx, c.region).filter(x => x.population > 0).map(x => ctx.derive.polity.prestige(x.key))
  const lo = Math.min(...ranks), hi = Math.max(...ranks), low = hi > lo ? 1 - (ctx.derive.polity.prestige(key) - lo) / (hi - lo) : 0
  return Math.max(grievance, crowd) + ctx.T('claim.statusK') * low }

/** Cell route: the checks shared by propose, validate and the step-8 application. */
export function checkClaimLand(ctx, key, params, used = {}) {
  const no = r => ({ ok: false, reasons: [r] }), c = ctx.state.polity.cells[key], q = params?.province
  if (!c) return no('unknown cell')
  if (ctx.derive.polity.right(key, 'Settlement') === false) return no('Settlement is forbidden for this cell')
  const country = ctx.derive.worldmap.regionOwner(c.region)
  if (!country || !claimable(ctx, q)) return no('the province must be unowned land')
  if (!regionsBeside(ctx, q, country)[c.region]) return no('the province does not border your Region')
  if (!(params.amount >= ctx.T('settle.frontierMin') && params.amount <= c.population)) return no('not enough settlers')
  if (!(ceilingOf(ctx.state.world.provinces[q]) - ctx.state.world.provinces[q].population >= params.amount)) return no('no room in the province')
  if (!(c.wealth >= ctx.T('claim.cost'))) return no('not enough Wealth')
  if (sum(builders(ctx, c.region, used).map(([, n]) => n)) < ctx.T('claim.builders')) return no('not enough free Builders in the Region')
  return { ok: true, country } }

export function claimLandProposal(ctx, key) {
  const c = ctx.state.polity.cells[key]; if (!c || !(c.wealth >= ctx.T('claim.cost')) || claimMotive(ctx, key) < ctx.T('claim.motiveMin')) return null
  const P = ctx.state.world.provinces, mine = provsByRegion(ctx, c.region)
  const amount = Math.max(c.population * ctx.T('settle.cohort'), ctx.T('settle.frontierMin'))
  if (amount > c.population / 2) return null
  const cand = [...new Set(mine.flatMap(p => nbrs(ctx, p)))].filter(q => checkClaimLand(ctx, key, { province: q, amount }).ok)
    .sort((a, b) => ceilingOf(P[b]) - ceilingOf(P[a]) || (a < b ? -1 : 1))      // the land that feeds the most first
  return cand.length ? { province: cand[0], amount } : null }
export const claimLandUtility = (ctx, key) => claimMotive(ctx, key) - ctx.T('claim.cost') / Math.max(1, ctx.state.polity.cells[key].wealth)

/** step 8: apply one queued claim against the current state; one that no longer holds is dropped whole, nothing spent. */
export function runClaim(ctx, m, used) {
  if (m.kind === 'claim') {
    const plan = planClaim(ctx, m.country, m.province, used); if (!plan.ok) return null
    const cost = ctx.T('claim.cost'); ctx.state.admin.governments[m.country].ledger -= cost
    hire(ctx, plan.region, cost, used); take(ctx, m.province, m.country, plan.region); ctx.bump?.()
    return { kind: 'claim', country: m.country, province: m.province, region: plan.region, cost } }
  const check = checkClaimLand(ctx, m.cell, m, used); if (!check.ok) return null
  const c = ctx.state.polity.cells[m.cell], pr = ctx.state.world.provinces[m.province], before = { owner: pr.owner, habitability: pr.habitability }, cost = ctx.T('claim.cost')
  take(ctx, m.province, check.country, c.region); ctx.bump?.()
  const moved = moveCohort(ctx, c, m.amount, m.province).moved
  if (!(moved > 0)) { Object.assign(pr, before); delete ctx.state.world.regionSnapshot.assignment[m.province]; dropRegionIndex(ctx); ctx.bump?.(); return null }
  c.wealth -= cost; hire(ctx, c.region, cost, used)
  return { kind: 'claimLand', cell: m.cell, country: check.country, province: m.province, moved, cost } }

export function registerClaimActions(reg) {
  reg.register({ id: 'claimProvince', module: 'worldmap', class: 'event', gateDomain: () => null, defaultVisibility: 'public', costs: () => [], axisLoads: {},
    validate: (ctx, a) => { if (a.actor?.kind !== 'government') return { ok: false, reasons: ['a Government act'] }
      const r = planClaim(ctx, a.actor.country, a.params?.province); return r.ok ? { ok: true } : { ok: false, reasons: r.reasons } },
    apply: (ctx, a) => queueMove(ctx, { kind: 'claim', country: a.actor.country, province: a.params.province }) })
  reg.register({ id: 'claimLand', module: 'worldmap', class: 'event', cellAvailability: 'permitted', minRung: 0, defaultVisibility: 'public', costs: () => [], axisLoads: {},
    propose: (ctx, key) => claimLandProposal(ctx, key), utility: (ctx, key) => claimLandUtility(ctx, key),
    validate: (ctx, a) => { const r = checkClaimLand(ctx, a.actor.key, a.params); return r.ok ? { ok: true } : r },
    apply: (ctx, a) => queueMove(ctx, { kind: 'claimLand', cell: a.actor.key, province: a.params.province, amount: a.params.amount }) })
}
