// nations/standing.js — the decaying Sympathy modifiers and Reaction Temperament (kb nations__kb.md; spec nations__spec.md). Sympathy itself is still read through countries/standing.js.
import { tick, makeStack, push } from '../../kernel/modifiers.js'
/** Reaction Temperament scales the MAGNITUDE of a Nation's response to treatment, nothing else (Rule 6); 1 when the scenario gives none. */
export const temperament = (ctx, nation) => { const t = ctx.state.nations?.temperament?.[nation]; return Number.isFinite(t) && t >= 0 ? t : 1 }
/** One treatment event: a decaying modifier on Sympathy(nation, country), scaled by the Nation's temperament. */
export function pushStanding(ctx, nation, country, { id, value, decay, source }) {
  const all = (ctx.state.nations.standing ??= {}), stack = (all[`${nation}>${country}`] ??= makeStack(0))
  push(stack, { id, value: value * temperament(ctx, nation), decay, turn: ctx.state.meta.turn, source }) }
/** Step 8: standing modifiers decay absent reinforcing events (Rule 5); empty stacks are dropped. */
export function tickStanding(ctx) {
  const all = ctx.state.nations?.standing; if (!all) return
  for (const [k, s] of Object.entries(all)) { tick(s, ctx); if (!s.mods.length && !s.baseline) delete all[k] } }
/** Treatment events of an internal war's end: rebels crushed lowers the Sympathy of their Nations toward the Country, a settlement raises it. */
export function rebelOutcome(ctx, country, nations, how) {
  const sign = how === 'suppressed' ? -1 : how === 'conceded' ? 1 : 0; if (!sign) return
  for (const nation of nations) pushStanding(ctx, nation, country, { id: `rebels.${ctx.state.meta.turn}.${nation}`, value: sign * (ctx.ruleset?.tuning?.['treat.rebels.impact']?.value ?? 0.2), decay: { kind: 'exp', rateKey: 'titular.decay' }, source: `rebels-${how}` }) }
