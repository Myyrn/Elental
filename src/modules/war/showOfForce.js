// war/showOfForce.js — Show of Force (kb war__kb.md: Show of Force; spec war__spec.md). Derived from deployment: no order, no commitment.
// A decaying modifier per (Country, target Country) that Diplomacy's Military Leverage reads. Fed at step 4, after movement and supply, while the Country's armies stand in a
// border Region next to the target and the two are not at war. OFF while `war.show.k` is 0. Efficiency, the "stationed" test and the bloc sum are (spec decision), awaiting OK.
import { makeStack, push, tick, value } from '../../kernel/modifiers.js'
export const SOF_DEFAULTS = { 'war.show.k': 0, 'war.show.decay': 0.2 }                      // placeholders (numbers pass); in tuning.defaults.json since 2026-12-12
const TK = (ctx, k) => ctx.ruleset?.tuning?.[k]?.value ?? SOF_DEFAULTS[k]
const W = ctx => ctx.state.war
const men = (ctx, army) => army.units.reduce((s, id) => s + (W(ctx).units[id]?.n ?? 0), 0)

/** Troop-weighted mean supply of the army's units (0..1): an army that is not fed is not a credible threat. */
export function efficiency(ctx, army) {
  let n = 0, s = 0; for (const id of army.units) { const u = W(ctx).units[id]; if (!u) continue; n += u.n; s += u.n * (u.supply ?? 1) }
  return n > 0 ? s / n : 0 }

/** Stationed = not under way (no path left). */
export const stationed = army => !(army.path?.length > 0)

/** The army's province lies in a Region owned by the army's owner that has a province sharing an edge with a province owned by `target`. */
export function inBorderRegionAdjacent(ctx, army, target) {
  const wm = ctx.derive.worldmap, region = ctx.state.world.regionSnapshot?.assignment?.[army.position]
  if (region === undefined || wm.regionOwner(region) !== army.owner) return false
  return wm.regionProvinces(region).some(p => wm.neighbors(p).some(q => ctx.state.world.provinces[q]?.owner === target)) }

/** Step 4, after supply: decay what is stored, then feed this turn's deployment. Stacks are dropped when empty. */
export function stepShowOfForce(ctx) {
  const all = (W(ctx).showOfForce ??= {})
  for (const [k, s] of Object.entries(all)) { tick(s, ctx); if (!s.mods.length) delete all[k] }
  const K = TK(ctx, 'war.show.k'); if (!(K > 0)) return
  const countries = Object.keys(ctx.state.countries ?? {}).sort()
  for (const army of Object.values(W(ctx).armies).sort((a, b) => (a.id < b.id ? -1 : 1))) {
    if (!stationed(army) || !(men(ctx, army) > 0)) continue
    for (const target of countries) {
      if (target === army.owner || ctx.derive.war.atWar(army.owner, target) || !inBorderRegionAdjacent(ctx, army, target)) continue
      const v = K * men(ctx, army) * efficiency(ctx, army); if (!(v > 0)) continue
      push((all[`${army.owner}|${target}`] ??= makeStack(0)), { id: `sof.${ctx.state.meta.turn}.${army.id}`, value: v, decay: { kind: 'exp', rateKey: 'war.show.decay' }, turn: ctx.state.meta.turn, source: 'showOfForce' }) } } }

/** Show of Force of `a` against a Country or an array of Countries (a bloc): the sum of the stored stacks. Read by Diplomacy's Military Leverage. */
export function showOfForce(ctx, a, bOrBloc) {
  const bs = Array.isArray(bOrBloc) ? bOrBloc : [bOrBloc], all = W(ctx).showOfForce ?? {}
  return bs.reduce((s, b) => s + (all[`${a}|${b}`] ? value(all[`${a}|${b}`]) : 0), 0) }
