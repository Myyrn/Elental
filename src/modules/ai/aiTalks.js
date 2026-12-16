// ai/aiTalks.js — AI Countries open treaty talks (ai_diplomacy__kb, Treaty talks, confirmed 2026-12-15; spec: ai_diplomacy__spec.md). Opt-in with AI-Diplomacy.
// Same orders as a player: `openNegotiation`, then on a later turn `putTerm` (the session id exists only once opened). Sign-off and walk-out are Diplomacy's step 7.
// An AI Country keeps at most one talk of its own open. It offers only what it would sign itself and, to another AI, what the other would sign too.
import { approves } from '../../kernel/stance.js'
import { satisfaction, tableOf, checkTerm } from '../diplomacy/negotiation.js'
import { treatiesOf } from '../diplomacy/common.js'

export const AI_TALK_DEFAULTS = { 'ai.talk.cooldown': 4 }
const key = (ctx, k) => ctx.ruleset?.tuning?.[k]?.value ?? AI_TALK_DEFAULTS[k]
export const OFFERS = [{ kind: 'Alliance', tier: 'Defensive', axes: [] }, { kind: 'Alliance', tier: 'BenevolentNeutrality', axes: [] }, { kind: 'Cooperation', cooperation: ['Trade'], axes: [] }]
const gov = country => ({ kind: 'government', country })
const atWar = (ctx, x, y) => ctx.state.war.wars.some(w => !w.ended && [w.a, w.b].includes(x) && [w.a, w.b].includes(y))

/** The first offer (strongest first) that `me` would sign with `other`, or null. */
export function offerFor(ctx, me, other) {
  if (atWar(ctx, me, other) || (ctx.state.diplomacy.cbs ?? []).some(c => [c.holder, c.target].includes(me) && [c.holder, c.target].includes(other))) return null
  const held = treatiesOf(ctx).filter(t => t.parties?.includes(me) && t.parties?.includes(other))
  for (const spec of OFFERS) {
    if (held.some(t => t.kind === spec.kind && (spec.kind !== 'Alliance' || t.tier !== 'Coalition'))) continue          // already allied / already cooperating
    const n = { kind: 'treaty', a: me, b: other, terms: { a: [{ id: 'offer', by: me, spec, turn: ctx.state.meta.turn }], b: [] } }
    if (!approves(satisfaction(ctx, n, me), ctx)) continue
    if (!ctx.state.countries[other].isPlayer && !approves(satisfaction(ctx, n, other), ctx)) continue
    return spec }
  return null }

export function aiTalkOrders(ctx) {
  const out = [], turn = ctx.state.meta.turn, C = ctx.state.countries, all = Object.values(ctx.state.diplomacy?.negotiations ?? {}), busy = new Set()
  const talks = all.filter(n => n.kind !== 'peace')
  for (const n of talks) if (n.state === 'open') { busy.add(n.a); busy.add(n.b) }
  for (const me of Object.keys(C).sort()) {
    if (C[me].isPlayer || C[me].mergedInto || C[me].dissolved !== undefined) continue
    const mine = talks.find(n => n.state === 'open' && n.a === me)
    if (mine) {
      if (tableOf(mine).length) continue
      const term = offerFor(ctx, me, mine.b)
      const order = term && checkTerm(ctx, mine, me, term).ok
        ? { id: `ai.${me}.talk.term.${mine.id}.${turn}`, actor: gov(me), type: 'putTerm', params: { id: mine.id, term } }
        : { id: `ai.${me}.talk.leave.${mine.id}.${turn}`, actor: gov(me), type: 'withdrawNegotiation', params: { id: mine.id } }
      out.push(order); continue }
    if (busy.has(me)) continue
    const rested = other => !talks.some(n => [n.a, n.b].includes(me) && [n.a, n.b].includes(other) && turn - (n.closed ?? -Infinity) < key(ctx, 'ai.talk.cooldown'))
    const partner = Object.keys(C).sort().find(o => o !== me && !C[o].mergedInto && C[o].dissolved === undefined && !busy.has(o) && rested(o) && offerFor(ctx, me, o))
    if (!partner) continue
    busy.add(me); busy.add(partner)
    out.push({ id: `ai.${me}.talk.open.${turn}`, actor: gov(me), type: 'openNegotiation', params: { with: partner } }) }
  return out }
