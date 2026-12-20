// diplomacy/tradeActs.js — Impose Tariff, Trade Agreement, Tariff Exemption (diplomacy kb: Action Catalogue, Trade; rev 2, PROPOSED 2026-12-20; numbers placeholders).
// Impose Tariff is a unilateral act kept in `state.diplomacy.tariffActs`. Trade Agreement and Tariff Exemption are Cooperation treaties carrying a `TradeAccess` axis term (`access` / `exemption`, 0-100,
// optional `goods`) and an optional `duration` (turns); they ratify like any treaty (proposeTreaty -> Negotiation Session terms and AI answers need no change).
// Economics reads the pair readouts below through `ctx.derive.diplomacy` (tariffRate, tradeAccess) instead of its single per-Country dial alone.
import { D, isCountry } from './common.js'
const clamp01 = x => Math.min(1, Math.max(0, x))
const turnOf = ctx => ctx.state.meta.turn
const goodsOf = ctx => Object.keys(ctx.ruleset.goods ?? {})
const covers = (list, good) => !list || good === null || list.includes(good)
const impositions = ctx => (D(ctx).tariffActs ?? []).filter(x => x.until == null || x.until > turnOf(ctx))
/** The live Cooperation treaties between two Countries that carry TradeAccess terms. */
const tradeTerms = (ctx, a, b) => (D(ctx).treaties ?? []).filter(t => t.status === 'active' && t.kind === 'Cooperation' && (t.expires == null || t.expires > turnOf(ctx)) && t.parties?.includes(a) && t.parties?.includes(b))
  .flatMap(t => (t.axes ?? []).filter(g => g.axis === 'TradeAccess' && !g.terms?.embargo).map(g => g.terms ?? {}))

/** Share of tariffs waived between a and b on `good` (null = mean over the goods): the largest Tariff Exemption, 0..1. */
export function tariffExemption(ctx, a, b, good = null) {
  const one = g => Math.max(0, ...tradeTerms(ctx, a, b).filter(t => t.exemption > 0 && covers(t.goods, g)).map(t => clamp01(t.exemption / 100)))
  return good !== null ? one(good) : meanOver(ctx, one) }
/** Trade Agreement access between a and b, 0..1: the largest `access` term. */
export const tradeAccess = (ctx, a, b) => (!a || !b || a === b ? 0 : Math.max(0, ...tradeTerms(ctx, a, b).filter(t => t.access > 0).map(t => clamp01(t.access / 100))))
const meanOver = (ctx, f) => { const gs = goodsOf(ctx); return gs.length ? gs.reduce((s, g) => s + f(g), 0) / gs.length : f(null) }

/** The State tariff rate `country` charges on goods crossing between it and `other`, 0..1.
 *  `role` 'export' (its own goods leaving, the dial only) or 'import' (the other's goods entering: the dial plus the live Impose Tariff acts it holds against `other`).
 *  Tariff Exemptions between the pair scale it down. `good` null = the mean over the ruleset goods. */
export function tariffRate(ctx, country, other, good = null, role = 'import') {
  if (!country || !other || country === other) return 0
  const dial = ctx.state.economy?.tariffs?.[country] ?? 0
  const one = g => clamp01(dial + (role === 'import' ? impositions(ctx).filter(x => x.imposer === country && x.target === other && covers(x.goods, g)).reduce((s, x) => s + x.rate, 0) : 0)) * (1 - tariffExemption(ctx, country, other, g))
  return good !== null ? one(good) : meanOver(ctx, one) }

/** Turn sweep: lapsed Impose Tariff acts leave the list, lapsed agreements end (endedBy 'expiry'). */
export function expireTradeActs(ctx) {
  const turn = turnOf(ctx)
  if (D(ctx).tariffActs) D(ctx).tariffActs = D(ctx).tariffActs.filter(x => x.until == null || x.until > turn)
  for (const t of D(ctx).treaties ?? []) if (t.status === 'active' && t.expires != null && t.expires <= turn) { t.status = 'ended'; t.endedBy = 'expiry'; t.endedTurn = turn; ctx.bump() } }

const durationOk = d => d === undefined || d === null || (Number.isInteger(d) && d >= 1)
const goodsListOk = (ctx, goods) => goods === undefined || goods === null || (Array.isArray(goods) && goods.length > 0 && goods.every(g => ctx.ruleset.goods?.[g]))

export function registerTradeActions(reg) {
  const base = { module: 'diplomacy', class: 'event', gateDomain: () => 'treaty', defaultVisibility: 'public', costs: () => [] }
  reg.register({ ...base, id: 'imposeTariff', axisLoads: { ruthlessness_restraint: 0.5 },
    validate: (ctx, a) => { const p = a.params ?? {}
      if (!isCountry(ctx, p.target) || p.target === a.actor.country) return { ok: false, reasons: ['unknown target'] }
      if (!(typeof p.tariff === 'number' && p.tariff >= -100 && p.tariff <= 0)) return { ok: false, reasons: ['tariff must be a number from -100 (prohibitive) to 0 (lifted)'] }
      if (!goodsListOk(ctx, p.goods)) return { ok: false, reasons: ['goods must be a non-empty list of known goods'] }
      return durationOk(p.duration) ? { ok: true } : { ok: false, reasons: ['duration must be a whole number of turns'] } },
    apply: (ctx, a) => { const p = a.params, turn = turnOf(ctx), list = (D(ctx).tariffActs ??= [])
      D(ctx).tariffActs = list.filter(x => !(x.imposer === a.actor.country && x.target === p.target))          // one act per (imposer, target): a new one replaces the old; 0 lifts it
      if (p.tariff < 0) D(ctx).tariffActs.push({ id: ctx.nextId('ta'), imposer: a.actor.country, target: p.target, rate: -p.tariff / 100, goods: p.goods ?? null, since: turn, until: p.duration ? turn + p.duration : null })
      ctx.bump() } })
  // The two agreements are proposeTreaty with kind Cooperation; the wrappers only build its params so the catalogue (and the AI) have named actions.
  const agreement = (id, term, field) => { const build = a => { const p = a.params ?? {}; return { ...a, type: 'proposeTreaty', params: { to: p.to, kind: 'Cooperation', axes: [{ axis: 'TradeAccess', terms: { [field]: p[field], ...(term === 'exemption' && p.goods ? { goods: p.goods } : {}) } }], ...(p.duration ? { duration: p.duration } : {}) } } }
    reg.register({ ...base, id,
    validate: (ctx, a) => { const p = a.params ?? {}
      if (!(typeof p[field] === 'number' && p[field] > 0 && p[field] <= 100)) return { ok: false, reasons: [`${field} must be a number from 1 to 100`] }
      if (term === 'access' && p.goods) return { ok: false, reasons: ['a Trade Agreement covers the whole market'] }
      if (!goodsListOk(ctx, p.goods)) return { ok: false, reasons: ['goods must be a non-empty list of known goods'] }
      if (!durationOk(p.duration)) return { ok: false, reasons: ['duration must be a whole number of turns'] }
      return ctx.registry.get('proposeTreaty').validate(ctx, build(a)) },
    apply: (ctx, a) => ctx.registry.get('proposeTreaty').apply(ctx, build(a)) }) }
  agreement('proposeTradeAgreement', 'access', 'access')
  agreement('proposeTariffExemption', 'exemption', 'exemption') }
