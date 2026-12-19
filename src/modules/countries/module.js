// countries/module.js — a thin Countries module: derives, plus step 8 (dissolution of Countries without land, lifecycle.js). kb countries__kb.md rev 2 (2026-11-29, alpha forms proposed); spec countries__spec.md.
// A Country stays a record in state.countries, territory lives on provinces, relations in state.diplomacy / state.war; this module only reads them.
import { sympathy, foreignStanding, governmentStanding, opinion, satisfaction, cellsOf, dependencyStrain } from './standing.js'
import { stepLifecycle, isDefunct, playerStatus } from './lifecycle.js'
const sum = a => a.reduce((s, x) => s + x, 0)
const provinces = ctx => ctx.state.world.provinces
/** Province ids owned by the Country (sorted). Derived by filtering; nothing stored. */
export const territory = (ctx, c) => Object.keys(provinces(ctx)).filter(p => provinces(ctx)[p].owner === c).sort()
/** Population: Σ cell population over the Country's cells (as Diplomacy `power`). */
export const population = (ctx, c) => sum(cellsOf(ctx, c).map(k => ctx.state.polity.cells[k].population))
/** Capital (spec decision, proposed): the most populous province, ties by id; null without a province. A derive, never a stored field. */
export function capital(ctx, c) {
  const ids = territory(ctx, c); let best = null
  for (const p of ids) if (best === null || provinces(ctx)[p].population > provinces(ctx)[best].population) best = p
  return best }
export const isEmpty = (ctx, c) => territory(ctx, c).length === 0
/** The conceptual RelationState of a pair, derived on read: opinion, claims (either direction), the goals of the wars between them, and each side's active CBs. */
export function relationState(ctx, a, b) {
  const dip = ctx.derive.diplomacy, pair = (x, y) => (x === a && y === b) || (x === b && y === a)
  return { opinion: opinion(ctx, a, b), claims: (ctx.state.diplomacy?.claims ?? []).filter(c => pair(c.holder, c.target)),
    goals: (ctx.state.war?.wars ?? []).filter(w => pair(w.a, w.b)).map(w => ({ a: w.a, b: w.b, goals: w.goals ?? [] })),
    casus_belli: dip?.activeCBs?.(a, b) ?? [], casus_belli_against: dip?.activeCBs?.(b, a) ?? [] } }
/** Institutional↔Personalistic readout (display only, nothing reads it back — kb Rule 5). institutional = Weight share of the cells holding Council or any Veto; the Control share is shown, not folded in. */
export function governmentReadout(ctx, c) {
  const keys = cellsOf(ctx, c), P = ctx.derive.polity, vetoIds = Object.keys(ctx.ruleset.rights ?? {}).filter(id => id.startsWith('Veto.'))
  let w = 0, council = 0, veto = 0, either = 0, grants = 0
  for (const k of keys) { const wt = P.weight(k), hasC = P.right(k, 'Council') === true, hasV = vetoIds.some(id => P.right(k, id) === true)
    w += wt; if (hasC) council += wt; if (hasV) veto += wt; if (hasC || hasV) either += wt; grants += ctx.derive.administration.controlGrant(k) }
  const supply = keys.length ? ctx.derive.administration.controlSupply(c) : 0, institutional = w > 0 ? either / w : 0
  return { councilShare: w > 0 ? council / w : 0, vetoShare: w > 0 ? veto / w : 0, institutional, personalistic: w > 0 ? 1 - institutional : 0, controlShare: supply > 0 ? Math.min(1, grants / supply) : 0 } }
export const countriesModule = { id: 'countries', steps: { 8: stepLifecycle }, derive: { isDefunct, playerStatus, dependencyStrain, territory, population, capital, isEmpty, relationState, sympathy, foreignStanding, governmentStanding, opinion, satisfaction, governmentReadout } }
