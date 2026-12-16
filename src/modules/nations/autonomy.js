// nations/autonomy.js — the autonomy step of the Statehood Pathway (kb nations__kb.md). A stateless, concentrated, unsympathetic Nation under pressure demands a say over its own affairs:
// the titular-autonomy Veto (Right `Veto.autonomyTitular`) on its cells. `countries[c].autonomy[nation] = {status: 'demanded'|'refused'|'granted', since}`.
import { nationIds } from './core.js'
import { statehood } from './statehood.js'
import { pushStanding } from './standing.js'
import { applyLawEntries } from '../polity/remaining.js'

export const AUTONOMY_DEFAULTS = { 'autonomy.answerTurns': 3, 'autonomy.impact': 0.2 }          // placeholders (numbers pass)
const TK = (ctx, k) => ctx.ruleset?.tuning?.[k]?.value ?? AUTONOMY_DEFAULTS[k]
const RIGHT = 'Veto.autonomyTitular'
const cellsOf = (ctx, nation, country) => Object.entries(ctx.state.polity.cells).filter(([, c]) => c.nation === nation && c.population > 0 && ctx.derive.worldmap.regionOwner(c.region) === country).map(([k]) => k)
const holds = (ctx, nation, country) => { const ks = cellsOf(ctx, nation, country); return ks.length > 0 && ks.every(k => ctx.derive.polity.right(k, RIGHT) === true) }
export const autonomyOf = (ctx, country, nation) => ctx.state.countries?.[country]?.autonomy?.[nation] ?? null
export const autonomyRefused = (ctx, nation, country) => autonomyOf(ctx, country, nation)?.status === 'refused'
const treat = (ctx, nation, country, value, source) => pushStanding(ctx, nation, country, { id: `auto.${ctx.state.meta.turn}.${nation}`, value, decay: { kind: 'exp', rateKey: 'titular.decay' }, source })
function refuse(ctx, nation, country, source) {
  ctx.state.countries[country].autonomy[nation] = { status: 'refused', since: ctx.state.meta.turn }; treat(ctx, nation, country, -TK(ctx, 'autonomy.impact'), source) }

/** Step 8: raise demands, turn unanswered ones into refusals, drop what no longer applies. */
export function stepAutonomy(ctx) {
  for (const [country, c] of Object.entries(ctx.state.countries)) { if (c.mergedInto || c.dissolved !== undefined) continue
    for (const nation of nationIds(ctx)) {
      const rec = c.autonomy?.[nation], has = holds(ctx, nation, country)
      if (rec?.status === 'granted') { if (!has) delete c.autonomy[nation]; continue }
      const s = has ? null : statehood(ctx, nation, country)
      if (!rec) { if (s?.ready) (c.autonomy ??= {})[nation] = { status: 'demanded', since: ctx.state.meta.turn }; continue }
      if (!s || !s.conditions.stateless || !s.conditions.concentrated || (rec.status === 'refused' && !s.conditions.lowSympathy)) { delete c.autonomy[nation]; continue }
      if (rec.status === 'demanded' && ctx.state.meta.turn - rec.since >= TK(ctx, 'autonomy.answerTurns')) refuse(ctx, nation, country, 'autonomy-unanswered') } } }

export function registerAutonomyActions(reg) {
  const no = r => ({ ok: false, reasons: [r] })
  reg.register({ id: 'answerAutonomy', module: 'nations', class: 'event', gateDomain: (ctx, a) => (a.params?.grant ? 'autonomyTitular' : null), defaultVisibility: 'public', costs: () => [], axisLoads: {},
    validate: (ctx, a) => (a.actor.kind === 'government' && autonomyOf(ctx, a.actor.country, a.params?.nation)?.status === 'demanded' ? { ok: true } : no('that Nation has no open demand for autonomy')),
    impact: (ctx, a, key) => { const c = ctx.state.polity.cells[key]
      if (!c || c.nation !== a.params.nation || ctx.derive.worldmap.regionOwner(c.region) !== a.actor.country) return { cost: 0, relief: 0 }
      return a.params.grant ? { cost: 0, relief: TK(ctx, 'autonomy.impact') } : { cost: TK(ctx, 'autonomy.impact'), relief: 0 } },
    apply: (ctx, a) => { const country = a.actor.country, { nation, grant } = a.params
      if (!grant) refuse(ctx, nation, country, a.id ?? 'answerAutonomy')
      else { applyLawEntries(ctx, country, [{ kind: 'rights', id: RIGHT, scope: { kind: 'nation', nation }, value: true }])
        ctx.state.countries[country].autonomy[nation] = { status: 'granted', since: ctx.state.meta.turn }; treat(ctx, nation, country, TK(ctx, 'autonomy.impact'), a.id ?? 'answerAutonomy') }
      ctx.bump() } })
}
