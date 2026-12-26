// countries/standing.js — Foreign Standing, Government-to-Government `opinion` and Dependency `satisfaction` (kb countries__kb.md rev 2, 2026-11-29; internal_politics__kb.md Government-to-Government standing, settled 2026-11-03).
// Everything here is DERIVED ON READ and never stored (IP Rule 1). Every alpha form is a SPEC DECISION awaiting the designer's OK (see spec/countries__spec.md): the kb fixes the shape, not these forms.
// Sympathy is Nations' quantity (kb nations__kb.md); there is no Nations module, so the alpha stand-in lives here. Nothing writes `state.nations.standing` yet (the decaying modifiers are read when present).
// The four `standing.*` keys fall back to DEFAULTS until they are in the tuning file (a numbers-pass item).
import { cellsOfCountry } from '../worldmap/regions.js'
import { parseCellKey } from '../../kernel/ids.js'
import { value as stackValue } from '../../kernel/modifiers.js'
import { amalgam as polityAmalgam } from '../polity/propaganda.js'
export const COUNTRIES_DEFAULTS = { 'standing.titular': 1, 'standing.kin': 0.5, 'standing.align': 0.5, 'standing.portrait': 0.5, 'standing.need': 1, 'dep.strain': 0.5 }
const TK = (ctx, k) => ctx.ruleset?.tuning?.[k]?.value ?? COUNTRIES_DEFAULTS[k]
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x))
const sat = x => x / (1 + Math.abs(x))                       // as polity/portrait.js: one fresh act's worth of record = half saturation
const stackOf = st => (st ? stackValue({ baseline: st.baseline ?? 0, mods: st.mods ?? [] }) : 0)
/** A cell's effective preference on an axis (baseline + decaying stack), clamped to [-1, +1] (the shape of polity/portrait.js `prefOf`). */
const prefOf = (c, ax) => clamp((c.pref?.[ax] ?? 0) + (c.prefMods?.[ax] ? stackValue({ baseline: 0, mods: c.prefMods[ax] }) : 0), -1, 1)
/** Signed alignment of a preference vector with an observed Portrait: per axis match = 1 - |pref - obs|, weighted by how visible the lean is (|obs|); an aligned party gains (alignGain), a misaligned one loses. */
export function alignment(ctx, prefs, obs) {
  const gain = ctx.T('opinion.alignGain'); let total = 0
  for (const [ax, o] of Object.entries(obs)) { const m = 1 - Math.abs((prefs[ax] ?? 0) - o); total += Math.abs(o) * (m > 0 ? gain * m : m) }
  return total }
/** The Country's cell keys (sorted). */
export const cellsOf = (ctx, country) => cellsOfCountry(ctx, country).map(([k]) => k).sort()
/** What a Government has visibly done, squashed into (-1, +1) per axis: its public action record (polity/portrait.js `actionRecord`). */
const publicPortrait = (ctx, country) => Object.fromEntries(Object.entries(ctx.derive.polity.actionRecord(country) ?? {}).map(([ax, r]) => [ax, sat(r)]))

/** Share of a Nation's people (all provinces) who live in the Country's provinces; 0 when the Nation has no presence. */
export function nationShare(ctx, nation, country) {
  const memo = ctx._eco?.shares, k = memo && `${nation}>${country}`
  if (memo) { let v = memo.get(k); if (v === undefined) memo.set(k, v = shareOf(ctx, nation, country)); return v }
  return shareNow(ctx, nation, country) }
/** Inside a steady pass the presence table is read once for all Nations: nation -> its total and its people per owner. */
function shareOf(ctx, nation, country) {
  const E = ctx._eco
  if (!E.presenceBy) { E.presenceBy = new Map()
    for (const [p, byNation] of Object.entries(ctx.state.nations?.presence ?? {})) { const owner = ctx.state.world.provinces[p]?.owner
      for (const id in byNation) { const n = byNation[id] ?? 0; if (!n) continue
        let a = E.presenceBy.get(id); if (!a) E.presenceBy.set(id, a = { total: 0, by: new Map() })
        a.total += n; a.by.set(owner, (a.by.get(owner) ?? 0) + n) } } }
  const a = E.presenceBy.get(nation)
  return a && a.total > 0 ? (a.by.get(country) ?? 0) / a.total : 0 }
function shareNow(ctx, nation, country) {
  let inside = 0, total = 0
  for (const [p, byNation] of Object.entries(ctx.state.nations?.presence ?? {})) { const n = byNation?.[nation] ?? 0; if (!n) continue; total += n; if (ctx.state.world.provinces[p]?.owner === country) inside += n }
  return total > 0 ? inside / total : 0 }
/** The delivered-culture term of Sympathy (nations/needs.js): `standing.need` × (the share of the Nation's Identity/Autonomy need that is delivered − 0.5); 0 when there is no target (the channel is off). */
const needTerm = (ctx, nation, country) => { const m = ctx.derive.nations?.needSatisfaction?.(nation, country); return m == null ? 0 : TK(ctx, 'standing.need') * (m - 0.5) }
/** Sympathy(nation, country), alpha stand-in: titular there + the share of the Nation's people living there + the decaying standing modifiers (`state.nations.standing['n>c']`, read when present). */
export const sympathy = (ctx, nation, country) =>
  TK(ctx, 'standing.titular') * ((ctx.state.countries?.[country]?.titularNations ?? []).includes(nation) ? 1 : 0) + TK(ctx, 'standing.kin') * nationShare(ctx, nation, country) + stackOf(ctx.state.nations?.standing?.[`${nation}>${country}`]) + needTerm(ctx, nation, country)
/** Foreign Standing of one cell toward a Country: its Nation's Sympathy + the alignment of the cell's preferences with the Country's public record as THIS cell sees it (scaled by the cell's awareness). */
export function foreignStanding(ctx, key, country) {
  const c = ctx.state.polity.cells[key]; if (!c) return 0
  const aw = ctx.derive.polity.awareness(key), pub = publicPortrait(ctx, country)
  const obs = Object.fromEntries(Object.entries(pub).map(([ax, o]) => [ax, aw * o])), prefs = Object.fromEntries(Object.keys(obs).map(ax => [ax, prefOf(c, ax)]))
  return sympathy(ctx, c.nation, country) + TK(ctx, 'standing.align') * alignment(ctx, prefs, obs) }
/** Weight-aggregate of a Country's cells' Foreign Standing toward another Country (Weight = polity `weight`, so the most powerful cells dominate); 0 for a Country without cells. */
export function governmentStanding(ctx, a, b) {
  let w = 0, s = 0
  for (const k of cellsOf(ctx, a)) { const wt = ctx.derive.polity.weight(k); w += wt; s += wt * foreignStanding(ctx, k, b) }
  return w > 0 ? s / w : 0 }
/** RelationState.opinion(a, b): the Government-to-Government Foreign Standing = governmentStanding(a, b) + the alignment of a's amalgam with b's public Portrait + the decaying modifiers (`state.diplomacy.goodwill['a>b']` from Improve Relations, and `opinionMods['a>b']`). 0 for a === b. */
export function opinion(ctx, a, b) {
  if (a === b) return 0
  const pub = publicPortrait(ctx, b), am = ctx.derive.polity.amalgam?.(a) ?? polityAmalgam(ctx, a) ?? {}, prefs = Object.fromEntries(Object.keys(pub).map(ax => [ax, am[ax] ?? 0]))
  return governmentStanding(ctx, a, b) + TK(ctx, 'standing.portrait') * alignment(ctx, prefs, pub) + stackOf(ctx.state.diplomacy?.opinionMods?.[`${a}>${b}`]) + (ctx.state.diplomacy?.goodwill?.[`${a}>${b}`] ?? 0) }      // goodwill[a>b] = Improve Relations (and tariff resentment), decaying
/** Dependency satisfaction (kb: derived readout, never an exit trigger): null without an active Dependency treaty of the pair; else the three terms and their sum.
 *  standing = the subject's Foreign Standing toward the overlord; material = the subject's side of Diplomacy's treaty valuation (treaty.depBenefit - treaty.axisBurden per ceded axis); rival offers = minus the best offer another Country holds out to the subject. */
export function satisfaction(ctx, subject, overlord) {
  const t = (ctx.state.diplomacy?.treaties ?? []).find(x => x.kind === 'Dependency' && x.status === 'active' && x.subject === subject && x.overlord === overlord); if (!t) return null
  const standing = governmentStanding(ctx, subject, overlord), material = ctx.T('treaty.depBenefit') - ctx.T('treaty.axisBurden') * (t.axes ?? []).length, rival = 0 - Math.max(0, ctx.derive.diplomacy?.rivalOffer?.(subject, overlord) ?? 0)
  return { treaty: t.id, standing, material, rival, value: standing + material + rival } }
/** What a dissatisfied dependency adds to the Identity/Autonomy shortfall of the subject's cells: `dep.strain` × the dissatisfaction (0..1) with the worst of its overlords. Never an exit by itself. */
export function dependencyStrain(ctx, country) {
  let worst = 0
  for (const t of ctx.state.diplomacy?.treaties ?? []) if (t.kind === 'Dependency' && t.status === 'active' && t.subject === country) worst = Math.max(worst, -(satisfaction(ctx, country, t.overlord)?.value ?? 0))
  return TK(ctx, 'dep.strain') * clamp(worst, 0, 1) }
