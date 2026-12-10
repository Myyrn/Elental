// nations/statehood.js — Statehood Pathway preconditions (kb nations__kb.md, Statehood Pathway; spec nations__spec.md). A READOUT only: nothing is stored and nothing happens when all four hold.
import { sizeAndConcentration, titularOf } from './core.js'
export const STATEHOOD_DEFAULTS = { 'state.conc': 0.5, 'state.low': 0.2 }          // placeholders (numbers pass)
const TK = (ctx, k) => ctx.ruleset?.tuning?.[k]?.value ?? STATEHOOD_DEFAULTS[k]

/** statehood(n, country) = the four preconditions, their inputs and `ready` (all four hold). */
export function statehood(ctx, nation, country) {
  const { size, concentration } = sizeAndConcentration(ctx, nation, country)
  const sympathy = ctx.derive.countries.sympathy(nation, country)
  const questions = ctx.derive.polity.questions().filter(q => {
    const cell = ctx.state.polity.cells[q.cell]
    return q.key.split('|').pop() === 'identity_autonomy' && cell?.nation === nation && ctx.derive.worldmap.regionOwner(cell.region) === country
  }).map(q => q.key).sort()
  const conditions = {
    stateless: !Object.keys(ctx.state.countries ?? {}).some(c => titularOf(ctx, c).includes(nation)),
    concentrated: size > 0 && concentration >= TK(ctx, 'state.conc'),
    lowSympathy: sympathy <= TK(ctx, 'state.low'),
    pressure: questions.length > 0 }
  return { nation, country, size, concentration, sympathy, questions, conditions, ready: Object.values(conditions).every(Boolean) }
}
