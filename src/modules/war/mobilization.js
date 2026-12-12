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
const sum = a => a.reduce((s, x) => s + x, 0), clamp01 = x => Math.min(1, Math.max(0, x))
export const MOBILIZE_DEFAULTS = { 'war.levy.default': 0 }
const TK = (ctx, k) => ctx.ruleset?.tuning?.[k]?.value ?? MOBILIZE_DEFAULTS[k]
const cells = ctx => ctx.state.polity.cells
const armyPools = ctx => Object.entries(ctx.ruleset.pools).filter(([, v]) => v.kind === 'army').map(([k]) => k)
const SCOPES = ['cell', 'region', 'empire']

export function standingShare(ctx, key) {
  const c = cells(ctx)[key]; if (!c) return 0
  const country = ctx.derive.worldmap.regionOwner(c.region), v = resolveState(ctx.state.war.standing?.[country] ?? [], key, scopeCtx(ctx, country))
  return v === undefined ? 0 : clamp01(Number(v) || 0) }
export const scopeValid = scope => Boolean(scope && SCOPES.includes(scope.kind) && (scope.kind !== 'cell' || (scope.nation && scope.estate && scope.region)) && (scope.kind !== 'region' || scope.region))
export const covered = (ctx, country, scope) => cellsCovered(scope, scopeCtx(ctx, country)).sort()

/** Men a cell owes this turn per Army pool: floor(free labour x Levy Duty x involuntary compliance). */
export function levyOwed(ctx, key) {
  const c = cells(ctx)[key], duty = clamp01(Number(ctx.derive.polity.duty(key, 'Levy', TK(ctx, 'war.levy.default'))) || 0), inv = ctx.derive.polity.compliance(key).involuntary, out = {}
  for (const pool of armyPools(ctx)) { const n = Math.floor(Math.max(0, (c.labour[pool] ?? 0) - (c.labourCommitted?.[pool] ?? 0)) * duty * inv); if (n > 0) out[pool] = n }
  return out }

/** The plan of a Mobilize: per Region the cells' Contingents after the weapons limit. Shared by validate and apply. */
export function mobilizationPlan(ctx, country, scope) {
  const byRegion = {}; for (const k of covered(ctx, country, scope)) { const r = cells(ctx)[k].region; (byRegion[r] ??= []).push(k) }
  const gpm = ctx.T('war.field.goodsPerMan'), plan = []
  for (const region of Object.keys(byRegion).sort()) {
    const owed = byRegion[region].map(k => ({ key: k, pools: levyOwed(ctx, k) })), want = sum(owed.map(o => sum(Object.values(o.pools))))
    if (!(want > 0)) continue
    const f = gpm > 0 ? Math.min(1, regionStock(ctx, region, 'Cold Weapons') / (want * gpm)) : 1
    const parts = []; for (const o of owed) for (const [pool, n] of Object.entries(o.pools)) { const m = Math.floor(n * f); if (m > 0) parts.push({ cell: o.key, pool, n: m }) }
    if (parts.length) plan.push({ region, parts, men: sum(parts.map(p => p.n)) }) }
  return plan }

function musterPoint(ctx, region, parts, at) {
  const wm = ctx.derive.worldmap, ps = wm.regionProvinces(region); if (at && ps.includes(at)) return at
  const nation = parts[0].cell.split('|')[0]; return [...ps].sort((x, y) => wm.presence(y, nation) - wm.presence(x, nation) || (x < y ? -1 : 1))[0] }

export function registerMobilizationActions(reg) {
  reg.register({ id: 'setStandingShare', module: 'war', class: 'dial', gateDomain: () => 'retinue', defaultVisibility: 'public', costs: () => [], impact: () => ({ cost: 0.05, relief: 0 }),
    validate: (ctx, a) => { const v = a.params?.value; if (!scopeValid(a.params?.scope)) return { ok: false, reasons: ['bad scope'] }
      if (!(typeof v === 'number' && v >= 0 && v <= 1)) return { ok: false, reasons: ['value must be in [0, 1]'] }
      return covered(ctx, a.actor.country, a.params.scope).length ? { ok: true } : { ok: false, reasons: ['the scope covers none of your cells'] } },
    apply: (ctx, a) => { const list = ((ctx.state.war.standing ??= {})[a.actor.country] ??= []), same = JSON.stringify(a.params.scope), i = list.findIndex(e => JSON.stringify(e.scope) === same)
      const entry = { scope: a.params.scope, value: a.params.value, declaredTurn: ctx.state.meta.turn, seq: (list.reduce((m, e) => Math.max(m, e.seq ?? 0), 0)) + 1 }
      if (i >= 0) list[i] = entry; else list.push(entry) } })
  reg.register({ id: 'mobilize', module: 'war', class: 'commitment', gateDomain: () => 'retinue', defaultVisibility: 'public', costs: () => [],
    validate: (ctx, a) => { if (!scopeValid(a.params?.scope)) return { ok: false, reasons: ['bad scope'] }
      const cap = ctx.derive.diplomacy?.militaryCap(a.actor.country) ?? Infinity, plan = mobilizationPlan(ctx, a.actor.country, a.params.scope), men = sum(plan.map(p => p.men))
      if (!(men > 0)) return { ok: false, reasons: ['nobody owes a levy (no Levy Duty, no free Army labour, or no Cold Weapons)'] }
      if (cap < Infinity && men + sum(Object.values(ctx.state.war.armies).filter(x => x.owner === a.actor.country).map(x => sum(x.units.map(id => ctx.state.war.units[id].n)))) > cap) return { ok: false, reasons: ['MilitaryCap axis: ceiling reached'] }
      return { ok: true } },
    impact: () => ({ cost: 0.05, relief: 0 }),
    apply: (ctx, a) => { for (const g of mobilizationPlan(ctx, a.actor.country, a.params.scope)) {
      takeRegionStock(ctx, g.region, 'Cold Weapons', g.men * ctx.T('war.field.goodsPerMan'))
      const id = ctx.nextId('a'), units = [], start = musterPoint(ctx, g.region, g.parts, a.params.at)
      for (const p of g.parts) { const c = cells(ctx)[p.cell], standing = Math.round(p.n * standingShare(ctx, p.cell))
        for (const [kind, n] of [['standing', standing], ['levy', p.n - standing]]) { if (!(n > 0)) continue
          const uid = ctx.nextId('u'); c.labourCommitted[p.pool] = (c.labourCommitted[p.pool] ?? 0) + n
          ctx.state.war.units[uid] = { id: uid, army: id, originCell: c.key, pool: p.pool, n, mustered: n, kind, cohesion: 0.7, supply: 1, wounded: [] }; units.push(uid) } }
      ctx.state.war.armies[id] = { id, owner: a.actor.country, units, position: start, prev: start, destination: null, path: [], tactic: 'balanced', stance: 'hold', traits: [] } } } })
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
