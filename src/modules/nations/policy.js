// nations/policy.js — active assimilation policies (kb nations__kb.md, Assimilation Drift; spec nations__spec.md). Only `suppress` is built.
// `countries[c].assimilationPolicy[nation]`. Suppression speeds the drift and carries the kb's mandatory Identity/Autonomy cost; the numbers are placeholders (numbers pass).
import { nationIds } from './core.js'
import { pushStanding } from './standing.js'
export const POLICY_DEFAULTS = { 'assim.suppress.cost': 0.5, 'assim.suppress.boost': 1, 'assim.suppress.impact': 0.2 }
export const TKp = (ctx, k) => ctx.ruleset?.tuning?.[k]?.value ?? POLICY_DEFAULTS[k]
export const policyOf = (ctx, country, nation) => ctx.state.countries?.[country]?.assimilationPolicy?.[nation] ?? 'none'
/** Added to the Identity/Autonomy shortfall of a suppressed Nation's cell (polity `updateGrievance`). Derived. */
export function suppressionCost(ctx, key) {
  const c = ctx.state.polity.cells[key]; if (!c) return 0
  const country = ctx.derive.worldmap.regionOwner(c.region)
  return country && policyOf(ctx, country, c.nation) === 'suppress' ? TKp(ctx, 'assim.suppress.cost') : 0 }
const fail = r => ({ ok: false, reasons: [r] })
export function registerAssimilationActions(reg) {
  const sign = a => (a.params.policy === 'suppress' ? -1 : 1)                                  // −1: suppression begins; +1: it is lifted
  reg.register({ id: 'setAssimilationPolicy', module: 'nations', class: 'event', gateDomain: () => 'autonomyTitular', defaultVisibility: 'public', costs: () => [],
    axisLoads: { homogenizing_pluralist: 1 },                                                  // +1 = Homogenizing (Pole A), as `expel`
    axisShift: (ctx, a) => ({ homogenizing_pluralist: -sign(a) }),
    validate: (ctx, a) => { const { nation, policy } = a.params ?? {}
      if (!ctx.state.countries?.[a.actor.country]) return fail('unknown Country')
      if (!nationIds(ctx).includes(nation)) return fail('unknown Nation')
      if (!['suppress', 'none'].includes(policy)) return fail('policy must be suppress or none')
      return policyOf(ctx, a.actor.country, nation) !== policy ? { ok: true } : fail('the policy does not change') },
    impact: (ctx, a, key) => { const c = ctx.state.polity.cells[key]
      if (!c || c.nation !== a.params.nation || ctx.derive.worldmap.regionOwner(c.region) !== a.actor.country) return { cost: 0, relief: 0 }
      const k = TKp(ctx, 'assim.suppress.impact'); return sign(a) < 0 ? { cost: k, relief: 0 } : { cost: 0, relief: k } },
    apply: (ctx, a) => { const { nation, policy } = a.params, c = ctx.state.countries[a.actor.country]
      pushStanding(ctx, nation, a.actor.country, { id: `assim.${ctx.state.meta.turn}.${nation}`, value: sign(a) * TKp(ctx, 'assim.suppress.impact'), decay: { kind: 'exp', rateKey: 'titular.decay' }, source: a.id ?? 'setAssimilationPolicy' })
      if (policy === 'suppress') (c.assimilationPolicy ??= {})[nation] = policy
      else delete c.assimilationPolicy?.[nation] } })
}
