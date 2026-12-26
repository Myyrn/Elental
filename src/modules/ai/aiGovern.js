// ai/aiGovern.js — AI Governments' use of standing tools (kb administration): Persuasion, extending a debate, Emergency Powers. Opt-in `ruleset.aiPolity.enabled`. Numbers are placeholders.
import { addressed, countryOf } from '../administration/step.js'
import { EMERGENCY } from '../administration/emergency.js'
export const AI_GOVERN_DEFAULTS = { 'ai.persuade.amount': 0.05, 'ai.persuade.reserve': 4, 'ai.emergency.magnitude': 0.5 }
const key = (ctx, k) => ctx.ruleset?.tuning?.[k]?.value ?? AI_GOVERN_DEFAULTS[k]
export function aiGovernOrders(ctx) {
  if (ctx.ruleset?.aiPolity?.enabled !== true) return []
  const out = [], turn = ctx.state.meta.turn, me = country => ({ kind: 'government', country })
  const valid = o => ctx.registry.get(o.type).validate(ctx, { actor: o.actor, params: o.params }).ok
  for (const q of ctx.derive.polity.factionQuestions().sort((a, b) => (a.key < b.key ? -1 : 1))) {
    const d = ctx.state.polity.debate?.[q.key], country = countryOf(ctx, q), co = ctx.state.countries[country]
    if (!d || d.decided || d.expired || !co || co.isPlayer || (ctx.onlyCountry && country !== ctx.onlyCountry) || !addressed(ctx, q, ctx.state.admin?.governments?.[country])) continue
    if (d.proposal && turn - d.since >= (d.duration ?? Infinity) - 1) {                               // the vote is pending and time is short: keep it open
      const extend = { id: `ai.${country}.extend.${q.key}.${turn}`, actor: me(country), type: 'extendDebates', params: { questionKey: q.key } }; if (valid(extend)) out.push(extend) }
    else if (!d.proposal && !d.conceded) {                                                            // nothing to offer yet: talk the faction round once
      const persuade = { id: `ai.${country}.persuade.${q.key}.${turn}`, actor: me(country), type: 'persuade', params: { questionKey: q.key, amount: key(ctx, 'ai.persuade.amount') } }
      if (valid({ ...persuade, params: { questionKey: q.key, amount: key(ctx, 'ai.persuade.amount') * key(ctx, 'ai.persuade.reserve') } })) out.push(persuade) } }
  const blocs = Object.values(ctx.state.war?.blocs ?? {}).filter(b => b.status === 'active')
  for (const country of Object.keys(ctx.state.countries).sort()) { const co = ctx.state.countries[country]; if ((ctx.onlyCountry && country !== ctx.onlyCountry) || co.isPlayer || co.mergedInto || co.dissolved !== undefined) continue
    const revolt = blocs.some(b => (ctx.state.war.wars ?? []).some(w => w.active && ((w.a === country && w.b === b.id) || (w.b === country && w.a === b.id))))
    const held = (ctx.state.commitments ?? []).find(c => c.type === EMERGENCY && c.actor.country === country)
    const order = revolt && !held ? { id: `ai.${country}.emergency.${turn}`, actor: me(country), type: EMERGENCY, params: { magnitude: key(ctx, 'ai.emergency.magnitude') } }
      : !revolt && held ? { id: `ai.${country}.emergencyEnd.${turn}`, actor: me(country), type: 'liftEmergencyPowers', params: {} } : null
    if (order && valid(order)) out.push(order) }
  return out }
