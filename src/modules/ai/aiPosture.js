// ai/aiPosture.js — AI Governments' war footing: standing forces, armor and peace in internal wars (kb ai_war Rules 11–13).
// Opt-in with the war AI (`ruleset.aiDiplomacy.enabled`). Ordinary registered actions; numbers are placeholders.
import { atWar } from '../war/step.js'
export const AI_POSTURE_DEFAULTS = { 'ai.war.standing': 0.1, 'ai.war.armor': 0.3, 'ai.war.internalPeaceAfter': 6, 'ai.war.internalPeaceEvery': 3 }
const key = (ctx, k) => ctx.ruleset?.tuning?.[k]?.value ?? AI_POSTURE_DEFAULTS[k]
const HOSTILE = ['Provoke', 'Strike', 'Squeeze'], EMPIRE = JSON.stringify({ kind: 'empire' })

export function aiPostureOrders(ctx) {
  if (ctx.ruleset?.aiDiplomacy?.enabled !== true) return []
  const out = [], turn = ctx.state.meta.turn, W = ctx.state.war, countries = ctx.state.countries
  const others = [...Object.keys(countries), ...Object.keys(W.blocs ?? {})]
  for (const cid of Object.keys(countries).sort()) {
    const co = countries[cid]; if ((ctx.onlyCountry && cid !== ctx.onlyCountry) || co.isPlayer || co.mergedInto || co.dissolved !== undefined) continue
    const order = (type, params, tag) => ({ id: `ai.${cid}.${tag}.${turn}`, actor: { kind: 'government', country: cid }, type, params })
    const add = o => { if (ctx.registry.get(o.type).validate(ctx, { actor: o.actor, params: o.params }).ok) out.push(o) }
    const enemies = others.filter(o => o !== cid && atWar(ctx, cid, o))
    const threatened = enemies.length > 0 || (ctx.state.ai?.diplomacy?.campaigns?.[cid] ?? []).some(k => HOSTILE.includes(k.type))

    // standing forces: a share of the whole Country while threatened, none once the threat has passed
    const now = (W.standing?.[cid] ?? []).find(e => JSON.stringify(e.scope) === EMPIRE)?.value ?? 0, want = threatened ? key(ctx, 'ai.war.standing') : 0
    if (Math.abs(now - want) > 1e-9) add(order('setStandingShare', { scope: { kind: 'empire' }, value: want }, 'standing'))

    // armor: every army at war carries the standard refit
    if (enemies.length) for (const a of Object.values(W.armies).filter(a => a.owner === cid).sort((x, y) => (x.id < y.id ? -1 : 1)))
      if (a.units.some(id => Math.abs((W.units[id]?.armorInvested ?? 0) - key(ctx, 'ai.war.armor')) > 1e-9)) add(order('refitArmor', { armyId: a.id, value: key(ctx, 'ai.war.armor') }, `armor.${a.id}`))

    // internal war: after a while the Government offers a settlement with no concessions, every few turns
    for (const w of W.wars.filter(w => w.internal && w.active && !w.ended && w.a === cid))
      if (turn - (w.startedTurn ?? turn) >= key(ctx, 'ai.war.internalPeaceAfter') && turn - (w.lastProposal?.turn ?? -1e9) >= key(ctx, 'ai.war.internalPeaceEvery'))
        add(order('proposePeace', { war: w.id, terms: {} }, `peace.${w.id}`))
  }
  return out }
