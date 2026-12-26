// ai/aiAnswer.js — AI Governments answer debated Questions (the slate's consumer 6; kb administration__kb.md Question Active Slate, consumer order; spec ai_econ_politics / administration__spec.md, AI Government answers; PROPOSED 2026-12-09).
// Alpha shape (near-zero focus by design): runs only when `ruleset.aiPolity.enabled === true` (same opt-in as AI-Diplomacy). For every open debate of a non-player Country that has no proposal yet,
// the Government attaches ONE answer by the ordinary `proposeAnswer` order: for a MATERIAL need (subsistence / comfort / luxury) a tax cut of `ai.answer.cut` x the current rates, scoped to the faction that raised the Question (its cell, its Region, or the Country), at the biggest contributor's rates.
// Other needs (fairness, identity, security, ...) get no AI answer in alpha: they run their duration. The vote, the Veto gate and the adoption are `decision.js` (step 6), unchanged.
import { parseCellKey } from '../../kernel/ids.js'
import { estateParts } from '../../kernel/scope.js'
import { addressed, countryOf } from '../administration/step.js'
const round = x => Math.round(x * 1e6) / 1e6
export const aiAnswerEnabled = ctx => ctx.ruleset?.aiPolity?.enabled === true
/** The answer an AI Government would give to Question q, or null. */
export function answerFor(ctx, q) {
  const need = q.need, lead = q.cells[0]; if (ctx.ruleset.needs?.[need]?.kind !== 'material') return null
  const cur = ctx.derive.polity.duty(lead, 'Taxation', { market: 0, wealth: 0 }); if (!(cur.market > 0 || cur.wealth > 0)) return null           // nothing to cut
  const { nation, estate, region } = parseCellKey(lead), keep = 1 - ctx.T('ai.answer.cut')
  const scope = q.cells.length === 1 ? { kind: 'cell', nation, estate: estateParts(estate)[0], region } : q.cells.every(k => parseCellKey(k).region === region) ? { kind: 'region', region } : { kind: 'empire' }
  return { type: 'setTaxLaw', params: { scope, market: round(cur.market * keep), wealth: round(cur.wealth * keep) } } }
export function aiAnswerOrders(ctx) {
  if (!aiAnswerEnabled(ctx)) return []
  const out = [], turn = ctx.state.meta.turn
  for (const q of ctx.derive.polity.factionQuestions().sort((a, b) => (a.key < b.key ? -1 : 1))) {
    const d = ctx.state.polity.debate?.[q.key], country = countryOf(ctx, q), co = ctx.state.countries[country]
    if (!d || !d.assembly || d.proposal || d.decided || d.expired || !co || co.isPlayer || (ctx.onlyCountry && country !== ctx.onlyCountry)) continue
    if (!addressed(ctx, q, ctx.state.admin?.governments?.[country])) continue
    const act = answerFor(ctx, q); if (!act) continue
    out.push({ id: `ai.${country}.answer.${q.key}.${turn}`, actor: { kind: 'government', country }, type: 'proposeAnswer', params: { questionKey: q.key, act } }) }
  return out }
