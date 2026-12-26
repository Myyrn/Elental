// client/debugWar.js — DEBUG ONLY: the player declares war at once, past validation, Veto gates, costs and penalties. Never used by the AI or by turn resolution.
import { NON_AGGRESSION, partiesOf } from '../modules/diplomacy/common.js'

const forbidsWar = t => t.status === 'active' && (t.kind === 'Confederation' || (t.kind === 'Alliance' && NON_AGGRESSION.includes(t.tier)))

/** Ends the treaties that forbid each war (no breach, no CB, no reputation mark) and declares it. Skips yourself, unknown Countries and current enemies. */
export function debugDeclareWar(ctx, targets) {
  const me = ctx.state.player, out = { declared: [], ended: [] }
  if (!ctx.state.countries[me]) return out
  const declare = ctx.registry.get('declareWar')
  for (const target of targets) {
    if (target === me || !ctx.state.countries[target] || ctx.state.countries[target].dissolved !== undefined) continue
    if (ctx.state.war.wars.some(w => !w.ended && [w.a, w.b].includes(me) && [w.a, w.b].includes(target))) continue
    for (const t of ctx.state.diplomacy.treaties) if (forbidsWar(t) && partiesOf(t).includes(me) && partiesOf(t).includes(target)) { t.status = 'ended'; out.ended.push(t.id) }
    ctx.bump()
    declare.apply(ctx, { actor: { kind: 'government', country: me }, type: 'declareWar', params: { target, goals: [] } })
    out.declared.push(target) }
  return out }
