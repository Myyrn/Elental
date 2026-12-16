// nations/policy.js — active assimilation policies (kb nations__kb.md, Assimilation Drift; spec nations__spec.md). `suppress`, `accommodate`, `fund_culture` and `language_policy` are built.
// `countries[c].assimilationPolicy[nation]`. Suppression speeds the drift and carries the kb's mandatory Identity/Autonomy cost; accommodation is its
// counterpart (proposed, awaiting OK) and holds Coordination while it runs. The numbers are placeholders (numbers pass).
import { nationIds } from './core.js'
import { pushStanding } from './standing.js'
export const POLICY_DEFAULTS = { 'assim.suppress.cost': 0.5, 'assim.suppress.boost': 1, 'assim.suppress.impact': 0.2,
  'assim.accommodate.ease': 0.25, 'assim.accommodate.slow': 0.5, 'assim.accommodate.impact': 0.2, 'assim.accommodate.coord': 2,
  'assim.language.cost': 0.2, 'assim.language.boost': 0.5, 'assim.language.impact': 0.1,
  'assim.fund.weight': 2, 'assim.fund.slow': 0.5, 'assim.fund.impact': 0.2 }
export const TKp = (ctx, k) => ctx.ruleset?.tuning?.[k]?.value ?? POLICY_DEFAULTS[k]
export const policyOf = (ctx, country, nation) => ctx.state.countries?.[country]?.assimilationPolicy?.[nation] ?? 'none'
const cellPolicy = (ctx, key) => { const c = ctx.state.polity.cells[key], country = c && ctx.derive.worldmap.regionOwner(c.region)
  return country ? policyOf(ctx, country, c.nation) : 'none' }
/** Added to the Identity/Autonomy shortfall of a suppressed (or, less, language-policed) Nation's cell (polity `updateGrievance`). Derived. */
export const suppressionCost = (ctx, key) => (cellPolicy(ctx, key) === 'suppress' ? TKp(ctx, 'assim.suppress.cost') : cellPolicy(ctx, key) === 'language_policy' ? TKp(ctx, 'assim.language.cost') : 0)
/** Taken off the Identity/Autonomy shortfall of an accommodated Nation's cell. Derived. */
export const accommodationEase = (ctx, key) => (cellPolicy(ctx, key) === 'accommodate' ? TKp(ctx, 'assim.accommodate.ease') : 0)
/** Coordination the Country's accommodations hold each turn (Administration, step 6). Derived. */
export const accommodationDraw = (ctx, country) =>
  Object.values(ctx.state.countries?.[country]?.assimilationPolicy ?? {}).filter(p => p === 'accommodate').length * TKp(ctx, 'assim.accommodate.coord')
/** Multiplies the weight of a funded Nation's cells in the share-out of cultural output for Identity/Autonomy (Economics, nonmaterial.js). Derived; 1 for any other cell. */
export const fundWeight = (ctx, key) => (cellPolicy(ctx, key) === 'fund_culture' ? TKp(ctx, 'assim.fund.weight') : 1)
/** Factor on the passive drift of a Nation under the policy. */
export const driftFactor = (ctx, policy) => policy === 'suppress' ? 1 + TKp(ctx, 'assim.suppress.boost')
  : policy === 'language_policy' ? 1 + TKp(ctx, 'assim.language.boost')
  : policy === 'accommodate' ? Math.max(0, 1 - TKp(ctx, 'assim.accommodate.slow'))
  : policy === 'fund_culture' ? Math.max(0, 1 - TKp(ctx, 'assim.fund.slow')) : 1
const level = (ctx, policy) => policy === 'suppress' ? -TKp(ctx, 'assim.suppress.impact') : policy === 'language_policy' ? -TKp(ctx, 'assim.language.impact') : policy === 'accommodate' ? TKp(ctx, 'assim.accommodate.impact') : policy === 'fund_culture' ? TKp(ctx, 'assim.fund.impact') : 0
const fail = r => ({ ok: false, reasons: [r] })
export function registerAssimilationActions(reg) {
  const change = (ctx, a) => level(ctx, a.params.policy) - level(ctx, policyOf(ctx, a.actor.country, a.params.nation))   // < 0: harsher treatment; read BEFORE apply
  reg.register({ id: 'setAssimilationPolicy', module: 'nations', class: 'event', gateDomain: () => 'autonomyTitular', defaultVisibility: 'public', costs: () => [],
    axisLoads: { homogenizing_pluralist: 1 },                                                  // +1 = Homogenizing (Pole A), as `expel`
    axisShift: (ctx, a) => ({ homogenizing_pluralist: change(ctx, a) < 0 ? 1 : -1 }),
    validate: (ctx, a) => { const { nation, policy } = a.params ?? {}
      if (!ctx.state.countries?.[a.actor.country]) return fail('unknown Country')
      if (!nationIds(ctx).includes(nation)) return fail('unknown Nation')
      if (!['suppress', 'accommodate', 'fund_culture', 'language_policy', 'none'].includes(policy)) return fail('policy must be suppress, accommodate, fund_culture, language_policy or none')
      return policyOf(ctx, a.actor.country, nation) !== policy ? { ok: true } : fail('the policy does not change') },
    impact: (ctx, a, key) => { const c = ctx.state.polity.cells[key]
      if (!c || c.nation !== a.params.nation || ctx.derive.worldmap.regionOwner(c.region) !== a.actor.country) return { cost: 0, relief: 0 }
      const d = change(ctx, a); return d < 0 ? { cost: -d, relief: 0 } : { cost: 0, relief: d } },
    apply: (ctx, a) => { const { nation, policy } = a.params, c = ctx.state.countries[a.actor.country]
      pushStanding(ctx, nation, a.actor.country, { id: `assim.${ctx.state.meta.turn}.${nation}`, value: change(ctx, a), decay: { kind: 'exp', rateKey: 'titular.decay' }, source: a.id ?? 'setAssimilationPolicy' })
      if (policy !== 'none') (c.assimilationPolicy ??= {})[nation] = policy
      else delete c.assimilationPolicy?.[nation] } })
}
