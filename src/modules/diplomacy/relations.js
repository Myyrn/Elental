// diplomacy/relations.js — Improve Relations, the tariff-asymmetry CB, the kin-state appeal and the coalition-demand mark (diplomacy kb). All numbers are placeholders.
import { parseCellKey } from '../../kernel/ids.js'
import { grantCB, tradeDependency, greatPowerBacked, treatyTier, addReputation } from './readouts.js'
import { tariffRate } from './tradeActs.js'
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x))
export const RELATIONS_DEFAULTS = { 'relations.costPerPoint': 500, 'relations.cap': 0.3, 'relations.decay': 0.1, 'tariffAsym.margin': 0.05, 'tariffAsym.opinion': 0.01,
  'kin.grievance': 0.3, 'rep.coalitionReject': 0.1 }
export const relKey = (ctx, k) => ctx.ruleset?.tuning?.[k]?.value ?? RELATIONS_DEFAULTS[k]
const D = ctx => ctx.state.diplomacy, countries = ctx => Object.keys(ctx.state.countries ?? {}).sort()

// ---- Improve Relations: goodwill[`holder>about`] is a decaying term of what `holder` thinks of `about`; it counts in treaty value
export const goodwill = (ctx, holder, about) => D(ctx).goodwill?.[`${holder}>${about}`] ?? 0
export function addGoodwill(ctx, holder, about, delta) { const g = (D(ctx).goodwill ??= {}), k = `${holder}>${about}`, cap = relKey(ctx, 'relations.cap'); g[k] = clamp((g[k] ?? 0) + delta, -cap, cap) }
export function decayGoodwill(ctx) { const g = D(ctx).goodwill ?? {}; for (const k of Object.keys(g)) { g[k] *= 1 - relKey(ctx, 'relations.decay'); if (Math.abs(g[k]) < 1e-4) delete g[k] } }

// ---- tariff asymmetry: the disadvantaged side holds a Grievance CB while it lasts (state-based: rewritten each turn)
export function tariffAsymmetry(ctx) {
  D(ctx).cbs = D(ctx).cbs.filter(c => c.reason !== 'tariff-asymmetry')
  for (const a of countries(ctx)) for (const b of countries(ctx)) {
    const t = (x, y) => tariffRate(ctx, x, y)                                                    // what x charges on y's goods (dial + Impose Tariff, less Exemptions)
    if (a === b || !(t(b, a) - t(a, b) > relKey(ctx, 'tariffAsym.margin')) || !(tradeDependency(ctx, a, b) > 0)) continue
    grantCB(ctx, a, b, 'Grievance', 'tariff-asymmetry', t(b, a) - t(a, b)); addGoodwill(ctx, a, b, -relKey(ctx, 'tariffAsym.opinion')) } }

// ---- a rejected demand that great powers stood behind marks the refuser with those supporters only
export function coalitionRejection(ctx, p) {
  if (!(p.kind === 'Demand' || (p.kind === 'Dependency' && p.overlord === p.from))) return
  const supporters = countries(ctx).filter(c => c === p.from || (c !== p.to && treatyTier(ctx, c, p.from)))
  if (supporters.length < 2 || !greatPowerBacked(ctx, supporters)) return
  for (const s of supporters) addReputation(ctx, s, p.to, -relKey(ctx, 'rep.coalitionReject'), 'coalition-demand') }

// ---- kin-state appeal: an aggrieved cell whose Nation is titular abroad hands that Country a Sovereignty CB against its own
export function kinState(ctx, key) {
  const { nation, region } = parseCellKey(key), own = ctx.derive.worldmap.regionOwner(region), c = ctx.state.polity.cells[key]
  if (!own || (ctx.state.countries?.[own]?.titularNations ?? []).includes(nation)) return null
  if (!(Math.max(c.grievance?.fairness ?? 0, c.grievance?.identity ?? 0) > relKey(ctx, 'kin.grievance'))) return null
  const kin = countries(ctx).find(x => x !== own && (ctx.state.countries[x].titularNations ?? []).includes(nation))
  if (!kin || D(ctx).cbs.some(b => b.holder === kin && b.target === own && b.reason === 'kin-appeal')) return null
  return { kin, own } }

export function registerRelationActions(reg) {
  const no = r => ({ ok: false, reasons: [r] })
  reg.register({ id: 'improveRelations', module: 'diplomacy', class: 'event', gateDomain: () => null, defaultVisibility: 'public', costs: () => [],
    validate: (ctx, a) => { const g = a.actor?.kind === 'government' ? ctx.state.admin.governments[a.actor.country] : null, { target, amount } = a.params ?? {}
      if (!g) return no('a Government act'); if (!ctx.state.countries[target] || target === a.actor.country) return no('name another Country')
      if (!(amount > 0)) return no('the amount must be above 0'); return (g.ledger ?? 0) >= amount ? { ok: true } : no('not enough in the Ledger') },
    apply: (ctx, a) => { const g = ctx.state.admin.governments[a.actor.country], { target, amount } = a.params; if (g.ledger < amount) return
      g.ledger -= amount; addGoodwill(ctx, target, a.actor.country, amount / relKey(ctx, 'relations.costPerPoint')) } })
  reg.register({ id: 'kinStateAppeal', module: 'diplomacy', class: 'event', cellAvailability: 'defiance', minRung: 2, defaultVisibility: 'public', costs: () => [], axisLoads: {},
    propose: (ctx, key) => (kinState(ctx, key) ? {} : null),
    utility: (ctx, key) => { const g = ctx.state.polity.cells[key].grievance ?? {}; return Math.max(g.fairness ?? 0, g.identity ?? 0) - 0.4 },
    validate: () => ({ ok: true }), apply: (ctx, a) => { const s = kinState(ctx, a.actor.key); if (s) grantCB(ctx, s.kin, s.own, 'Sovereignty', 'kin-appeal', 1) } })
}
