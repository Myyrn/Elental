// war/mobilization.js — standing_share, Mobilize and Demobilize (kb war__kb.md: Levy, Standing Army and Mobilization; spec war__spec.md). Alpha shape, (spec decision) awaiting OK:
//  - `standing_share` is a dial: entries {scope, value, declaredTurn, seq} per Country in `state.war.standing[country]`, most specific scope wins (kernel `resolveState`), silent = 0.
//  - Mobilize{scope: cell | Region | Empire, at?}: each covered cell contributes floor(free army-pool labour x its Levy Duty x involuntary compliance), per Army pool, limited by Cold Weapons in its Region
//    (`war.field.goodsPerMan`, as fieldUnits). One army per Region at the muster point (`at`, else the province with the most people of the first covered cell's Nation). Per cell and pool one `standing` Contingent
//    (share = standing_share) and one `levy` Contingent (the rest); a Contingent is one pool x one origin cell. A silent Levy Duty (`war.levy.default` 0) means no obligation.
//  - Demobilize{scope}: the covered cells' levy units of the Country go; their labour returns at once (wounded included); empty armies are removed. Standing units stay.
//  - Not built: the standing upkeep paid by the origin cell and the Government's subsidy (the multiplier applies to the military goods demand, see kinds.js), the cell-petition route, templates (`templateId`).
import { resolveState, cellsCovered } from '../../kernel/scope.js'
import { scopeCtx } from '../administration/module.js'
import { regionStock, takeRegionStock } from './stock.js'
import { unitKind } from './kinds.js'
import { armorParamOk } from './armor.js'
import { getTemplate, autoSort } from './templates.js'
import { fieldablePools, needsWeapons } from './pools.js'
const sum = a => a.reduce((s, x) => s + x, 0), clamp01 = x => Math.min(1, Math.max(0, x))
export const MOBILIZE_DEFAULTS = { 'war.levy.default': 0, 'war.contingent.minShare': 0.1 }
const TK = (ctx, k) => ctx.ruleset?.tuning?.[k]?.value ?? MOBILIZE_DEFAULTS[k]
const cells = ctx => ctx.state.polity.cells
const armyPools = fieldablePools            // the six Army pools and the Mage pool (Meteomancy/Theurgy labour that fields)
const SCOPES = ['cell', 'region', 'empire']

export function standingShare(ctx, key) {
  const c = cells(ctx)[key]; if (!c) return 0
  const country = ctx.derive.worldmap.regionOwner(c.region), v = resolveState(ctx.state.war?.standing?.[country] ?? [], key, scopeCtx(ctx, country))
  return v === undefined ? 0 : clamp01(Number(v) || 0) }
export const scopeValid = scope => Boolean(scope && SCOPES.includes(scope.kind) && (scope.kind !== 'cell' || (scope.nation && scope.estate && scope.region)) && (scope.kind !== 'region' || scope.region))
export const covered = (ctx, country, scope) => cellsCovered(scope, scopeCtx(ctx, country)).sort()

/** Generation (kb war__kb.md: Contingents and Army Composition, Generation; spec decision on the inputs, awaiting OK nothing: confirmed 2026-12-12).
 *  mobilized_total(cell)  = floor(Levy Duty x involuntary compliance x the cell's FREE Army labour, all pools together)
 *  pool_share(cell, p)    = labour[p] / sum of the cell's Army-pool labour           (the pools it actually generates; the Retinue boost is already inside, see retinue.js)
 *  contribution(cell, p)  = mobilized_total x pool_share; a Contingent exists iff contribution >= war.contingent.minShare x mobilized_total, or p is exempt (Artillery, Siege Corps, Mages)
 *  A share under the threshold is simply not deployed: those people stay in production. A pool cannot give more than its own free labour.
 *  Returns {pool: men} for the pools that deploy. */
export const MIN_SHARE_EXEMPT = ['Artillery', 'Siege Corps', 'Meteomancy/Theurgy']      // the last is the Mage pool
export function generation(ctx, key) {
  const c = cells(ctx)[key], pools = armyPools(ctx), duty = clamp01(Number(ctx.derive.polity.duty(key, 'Levy', TK(ctx, 'war.levy.default'))) || 0), inv = ctx.derive.polity.compliance(key).involuntary * (1 - (c.defiance?.duty ?? 0))
  const lab = Object.fromEntries(pools.map(p => [p, Math.max(0, c.labour[p] ?? 0)])), free = Object.fromEntries(pools.map(p => [p, Math.max(0, (c.labour[p] ?? 0) - (c.labourCommitted?.[p] ?? 0))]))
  const output = sum(Object.values(lab)), total = Math.floor(sum(Object.values(free)) * duty * inv), out = {}; if (!(output > 0) || !(total > 0)) return out
  const minShare = TK(ctx, 'war.contingent.minShare')
  for (const p of pools) { if (!(lab[p] > 0)) continue
    const contribution = total * lab[p] / output; if (!(contribution >= minShare * total || MIN_SHARE_EXEMPT.includes(p))) continue
    const n = Math.min(Math.floor(contribution), Math.floor(free[p])); if (n > 0) out[p] = n }
  return out }
/** Men a cell owes this turn per Army pool (the generation rule above). */
export const levyOwed = generation
/** The plan of a Mobilize: per Region the cells' Contingents after the weapons limit. Shared by validate and apply. */
export function mobilizationPlan(ctx, country, scope) {
  const byRegion = {}; for (const k of covered(ctx, country, scope)) { const r = cells(ctx)[k].region; (byRegion[r] ??= []).push(k) }
  const gpm = ctx.T('war.field.goodsPerMan'), plan = []
  for (const region of Object.keys(byRegion).sort()) {
    const owed = byRegion[region].map(k => ({ key: k, pools: levyOwed(ctx, k) })), armed = p => needsWeapons(ctx.ruleset.pools[p])
    const want = sum(owed.map(o => sum(Object.entries(o.pools).filter(([p]) => armed(p)).map(([, n]) => n)))), wantAll = sum(owed.map(o => sum(Object.values(o.pools))))
    if (!(wantAll > 0)) continue
    const f = gpm > 0 && want > 0 ? Math.min(1, regionStock(ctx, region, 'Cold Weapons') / (want * gpm)) : 1              // Cold Weapons limit the weapon-bearing pools only; Mages are not scaled by it
    const parts = []; for (const o of owed) for (const [pool, n] of Object.entries(o.pools)) { const m = Math.floor(armed(pool) ? n * f : n); if (m > 0) parts.push({ cell: o.key, pool, n: m }) }
    if (parts.length) plan.push({ region, parts, men: sum(parts.map(p => p.n)), armedMen: sum(parts.filter(p => armed(p.pool)).map(p => p.n)) }) }
  return plan }

function musterPoint(ctx, region, parts, at) {
  const wm = ctx.derive.worldmap, ps = wm.regionProvinces(region); if (at && ps.includes(at)) return at
  const nation = parts[0].cell.split('|')[0]; return [...ps].sort((x, y) => wm.presence(y, nation) - wm.presence(x, nation) || (x < y ? -1 : 1))[0] }

/** Cell petitions about the dial (kb: standing_share is set by Government order or by cell petition). Alpha, (spec decision): a cell that bears an uncompensated standing cost (war/standing.js) may petition to lower its
 *  share to the part the Government compensates; the petition is recorded in `state.war.standingPetitions[cell]` for the Government to read (`derive.war.standingPetitions`). A Government `setStandingShare` covering the cell answers it.
 *  Not built: the petition as a Question on the Government's slate. */
export const standingPetitions = (ctx, country) => Object.values(ctx.state.war.standingPetitions ?? {}).filter(p => !country || ctx.derive.worldmap.regionOwner(cells(ctx)[p.cell]?.region) === country).sort((a, b) => (a.cell < b.cell ? -1 : 1))
export function registerMobilizationActions(reg) {
  reg.register({ id: 'petitionStandingShare', module: 'war', class: 'event', cellAvailability: 'permitted', minRung: 1, defaultVisibility: 'public', costs: () => [], axisLoads: {},
    propose: (ctx, key) => { if (!ctx.state.war || !ctx.derive.war) return null; const share = standingShare(ctx, key), burden = ctx.derive.war.standingBurden(key); return share > 0 && burden > 0 ? { value: Math.round(share * (1 - burden) * 1e6) / 1e6 } : null },
    utility: (ctx, key) => ctx.T('petition.effect') * (ctx.derive.war?.standingBurden?.(key) ?? 0) - 0.01,
    validate: (ctx, a) => (typeof a.params?.value === 'number' && a.params.value >= 0 && a.params.value <= 1 ? { ok: true } : { ok: false, reasons: ['value must be in [0, 1]'] }),
    apply: (ctx, a) => { (ctx.state.war.standingPetitions ??= {})[a.actor.key] = { cell: a.actor.key, value: a.params.value, turn: ctx.state.meta.turn } } })
  reg.register({ id: 'setStandingShare', module: 'war', class: 'dial', gateDomain: () => 'retinue', defaultVisibility: 'public', costs: () => [], impact: () => ({ cost: 0.05, relief: 0 }),
    validate: (ctx, a) => { const v = a.params?.value; if (!scopeValid(a.params?.scope)) return { ok: false, reasons: ['bad scope'] }
      if (!(typeof v === 'number' && v >= 0 && v <= 1)) return { ok: false, reasons: ['value must be in [0, 1]'] }
      return covered(ctx, a.actor.country, a.params.scope).length ? { ok: true } : { ok: false, reasons: ['the scope covers none of your cells'] } },
    apply: (ctx, a) => { const list = ((ctx.state.war.standing ??= {})[a.actor.country] ??= []), same = JSON.stringify(a.params.scope), i = list.findIndex(e => JSON.stringify(e.scope) === same)
      const entry = { scope: a.params.scope, value: a.params.value, declaredTurn: ctx.state.meta.turn, seq: (list.reduce((m, e) => Math.max(m, e.seq ?? 0), 0)) + 1 }
      if (i >= 0) list[i] = entry; else list.push(entry)
      for (const k of covered(ctx, a.actor.country, a.params.scope)) delete ctx.state.war.standingPetitions?.[k] } })       // the order answers the petitions of the cells it covers
  reg.register({ id: 'mobilize', module: 'war', class: 'commitment', gateDomain: () => 'retinue', defaultVisibility: 'public', costs: () => [],
    validate: (ctx, a) => { if (!scopeValid(a.params?.scope)) return { ok: false, reasons: ['bad scope'] }
      if (!armorParamOk(a.params.armor)) return { ok: false, reasons: ['armor must be a number in [0, 1]'] }
      if (a.params.templateId !== undefined && !getTemplate(ctx, a.actor.country, a.params.templateId)) return { ok: false, reasons: ['unknown template'] }
      const cap = ctx.derive.diplomacy?.militaryCap(a.actor.country) ?? Infinity, plan = mobilizationPlan(ctx, a.actor.country, a.params.scope), men = sum(plan.map(p => p.men))
      if (!(men > 0)) return { ok: false, reasons: ['nobody owes a levy (no Levy Duty, no free Army labour, or no Cold Weapons)'] }
      if (cap < Infinity && men + sum(Object.values(ctx.state.war.armies).filter(x => x.owner === a.actor.country).map(x => sum(x.units.map(id => ctx.state.war.units[id].n)))) > cap) return { ok: false, reasons: ['MilitaryCap axis: ceiling reached'] }
      return { ok: true } },
    impact: () => ({ cost: 0.05, relief: 0 }),
    apply: (ctx, a) => { for (const g of mobilizationPlan(ctx, a.actor.country, a.params.scope)) {
      takeRegionStock(ctx, g.region, 'Cold Weapons', g.armedMen * ctx.T('war.field.goodsPerMan'))
      const id = ctx.nextId('a'), units = [], start = musterPoint(ctx, g.region, g.parts, a.params.at)
      for (const p of g.parts) { const c = cells(ctx)[p.cell], standing = Math.round(p.n * standingShare(ctx, p.cell))
        for (const [kind, n] of [['standing', standing], ['levy', p.n - standing]]) { if (!(n > 0)) continue
          const uid = ctx.nextId('u'); c.labourCommitted[p.pool] = (c.labourCommitted[p.pool] ?? 0) + n
          ctx.state.war.units[uid] = { id: uid, army: id, originCell: c.key, pool: p.pool, n, mustered: n, armorInvested: a.params.armor ?? 0, kind, cohesion: 0.7, supply: 1, wounded: [] }; units.push(uid) } }
      ctx.state.war.armies[id] = { id, owner: a.actor.country, units, position: start, prev: start, destination: null, path: [], tactic: 'balanced', stance: 'hold', traits: [] }
      autoSort(ctx, ctx.state.war.armies[id], getTemplate(ctx, a.actor.country, a.params.templateId ?? 'Default')) } } })
  reg.register({ id: 'demobilize', module: 'war', class: 'commitment', gateDomain: () => null, defaultVisibility: 'public', costs: () => [],
    validate: (ctx, a) => (scopeValid(a.params?.scope) ? (demobilizable(ctx, a.actor.country, a.params.scope).length ? { ok: true } : { ok: false, reasons: ['no levy units in the scope'] }) : { ok: false, reasons: ['bad scope'] }),
    apply: (ctx, a) => { const W = ctx.state.war
      for (const u of demobilizable(ctx, a.actor.country, a.params.scope)) { const cell = cells(ctx)[u.originCell]
        if (cell) cell.labourCommitted[u.pool] = Math.max(0, (cell.labourCommitted[u.pool] ?? 0) - u.n - sum((u.wounded ?? []).map(w => w.n)))
        const army = W.armies[u.army]; if (army) army.units = army.units.filter(x => x !== u.id); delete W.units[u.id] }
      for (const [id, ar] of Object.entries(W.armies)) if (!ar.units.length) delete W.armies[id] } })
}
function demobilizable(ctx, country, scope) {
  const keys = new Set(covered(ctx, country, scope)), W = ctx.state.war
  return Object.values(W.units).filter(u => unitKind(u) === 'levy' && keys.has(u.originCell) && W.armies[u.army]?.owner === country).sort((a, b) => (a.id < b.id ? -1 : 1)) }
