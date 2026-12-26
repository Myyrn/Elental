// client/negotiationScreen.js — the Negotiation screen's read side (ui__kb, Negotiation Screen): the table with the player's draft on it, term weights, participants,
// allowed actions, the five strongest Leverage factors and the direct effects. Derived only; nothing here changes the game state.
import { makeCtx } from '../engine/engine.js'
import { checkTerm, satisfaction, blocOf, enact, asProposal, peaceTerms, internalTerms, isPeace, isInternal, tableOf, otherOf, sideOf, classOf } from '../modules/diplomacy/negotiation.js'
import { leverage, allianceBonus } from '../modules/diplomacy/readouts.js'
import { zoneEdges, throughputCap } from '../modules/economics/derive.js'
import { effectivePref } from '../modules/polity/cellstate.js'
import { runTurn, summarize } from './turnJob.js'
import { readouts } from './readouts.js'

export const DRAFT_TYPES = ['putTerm', 'removeTerm', 'acceptTerms', 'withdrawNegotiation']
export const draftOf = (orders, id, me) => orders.filter(o => DRAFT_TYPES.includes(o.type) && o.params?.id === id && o.actor?.country === me)
const sum = a => a.reduce((s, x) => s + x, 0), r2 = x => Math.round(x * 100) / 100
const top = list => list.filter(f => Math.abs(f.value) > 1e-9).sort((a, b) => Math.abs(b.value) - Math.abs(a.value)).slice(0, 5).map(f => ({ label: f.label, value: r2(f.value) }))

/** The session as it would stand if the queued orders were applied: a copy, the state is untouched. */
function drafted(n, orders, me) {
  const side = sideOf(n, me), terms = { a: [...n.terms.a], b: [...n.terms.b] }, mine = draftOf(orders, n.id, me)
  for (const o of mine) {
    if (o.type === 'removeTerm') terms[side] = terms[side].filter(t => t.id !== o.params.termId)
    if (o.type === 'putTerm') { const spec = { axes: [], ...o.params.term, ...(isPeace(n) ? { class: o.params.term.class ?? 'obligatory' } : {}) }; terms[side].push({ id: `draft:${o.id}`, order: o.id, by: me, spec }) } }
  return { ...n, terms } }

function weights(ctx, v, t) {
  const without = { ...v, terms: { a: v.terms.a.filter(x => x !== t), b: v.terms.b.filter(x => x !== t) } }
  const optional = isPeace(v) && classOf(t) === 'optional', withIt = optional ? { ...without, terms: { ...without.terms, a: [...without.terms.a, { ...t, spec: { ...t.spec, class: 'obligatory' } }] } } : v
  return Object.fromEntries([v.a, v.b].map(c => [c, r2(satisfaction(ctx, withIt, c) - satisfaction(ctx, optional ? v : without, c))])) }

/** The Countries standing with `c` in this session: in a conference those at war with the other side now, in a treaty session those its terms would bind. */
function participants(ctx, n, c) {
  const other = otherOf(n, c)
  if (!isPeace(n)) return blocOf(ctx, c, other).filter(x => x !== c)
  const fighting = ctx.state.war.wars.filter(w => w.active && !w.ended && [w.a, w.b].includes(other)).map(w => (w.a === other ? w.b : w.a))
  return [...new Set(fighting)].filter(x => x !== c && ctx.state.countries[x]) }

function factors(ctx, a, b) {
  const S = ctx.state, owner = p => S.world.provinces[p]?.owner, name = p => S.world.provinces[p]?.name ?? String(p).replace('p:', 'province '), cname = c => S.countries[c]?.name ?? c
  const stack = S.diplomacy.leverage[`${b}>${a}`] ?? { baseline: 0, mods: [] }
  const diplomatic = [{ label: 'Long-standing relations', value: stack.baseline ?? 0 }, ...stack.mods.map(m => ({ label: `${m.reason ?? m.id} (turn ${m.turn ?? '—'})`, value: m.value })), { label: 'Alliance between you', value: allianceBonus(ctx, b, a) }]
  const economic = zoneEdges(ctx).filter(([x, y]) => [owner(x), owner(y)].includes(a) && [owner(x), owner(y)].includes(b)).map(([x, y]) => ({ label: `Trade route ${name(x)} – ${name(y)}`, value: throughputCap(ctx, x, y) }))
  const armies = (c, sign) => Object.entries(S.war.armies).filter(([, x]) => x.owner === c).map(([id, x]) => ({ label: `${cname(c)}: army at ${name(x.position)}`, value: sign * sum(x.units.map(u => S.war.units[u].n)) }))
  const military = [...armies(a, 1), ...armies(b, -1), { label: 'War exhaustion', value: -ctx.T('leverage.exhaustion') * (ctx.derive.war?.countryExhaustion?.(a) ?? 0) }, { label: 'Show of force on the border', value: ctx.derive.war?.showOfForce?.(a, [b]) ?? 0 }]
  const ideal = Object.entries(ctx.derive.polity.amalgam?.(a) ?? {}), cells = Object.entries(S.polity.cells).filter(([, c]) => ctx.derive.worldmap.regionOwner(c.region) === b), tw = sum(cells.map(([k]) => ctx.derive.polity.weight(k))) || 1
  const cultural = cells.map(([k, c]) => ({ label: k.split('|').join(' · '), value: ctx.derive.polity.weight(k) * (1 - sum(ideal.map(([ax, v]) => Math.abs(effectivePref(c, ax) - v) / 2)) / (ideal.length || 1)) / tw }))
  return { economic: top(economic), diplomatic: top(diplomatic), military: top(military), cultural: top(cultural) } }

/** Every plain-language action the player could add now, with the reason where the table refuses it. Cessions and internal-war terms are built elsewhere. */
function actions(ctx, v, me) {
  if (isInternal(v)) return []
  const them = otherOf(v, me), men = c => sum(Object.values(ctx.state.war.armies).filter(x => x.owner === c).flatMap(x => x.units.map(u => ctx.state.war.units[u].n)))
  const demand = (axis, terms = {}) => ({ kind: 'Demand', axes: [{ axis, terms }] })
  const trade = terms => ({ kind: 'Cooperation', cooperation: ['Trade'], axes: [{ axis: 'TradeAccess', terms }] })      // agreements and exemptions are Cooperation treaties (tradeActs.js)
  const list = [{ kind: 'Cooperation', cooperation: ['Trade'], axes: [] }, trade({ access: 100 }), trade({ exemption: 100 }), ...['BenevolentNeutrality', 'Defensive', 'StandingOffensive'].map(tier => ({ kind: 'Alliance', tier, axes: [] })),
    { kind: 'Alliance', tier: 'Guarantee', guarantor: me, axes: [] }, { kind: 'Alliance', tier: 'Guarantee', guarantor: them, axes: [] }, { kind: 'Confederation', axes: [] },
    { kind: 'Dependency', overlord: me, axes: [{ axis: 'ForeignPolicy' }] }, { kind: 'Dependency', overlord: them, axes: [{ axis: 'ForeignPolicy' }] },
    ...(isPeace(v) ? [{ kind: 'Sanction', axes: [{ axis: 'TradeAccess', terms: { embargo: them } }] }] : [{ kind: 'Merger', senior: me, axes: [] }, { kind: 'Merger', senior: them, axes: [] }]),
    demand('CultureLanguageSovereignty'), demand('MilitaryCap', { maxMen: Math.max(1000, Math.round(men(them) / 2)) }),
    demand('ForeignPolicy'), demand('Fortification', { mode: 'ban' }), demand('Fortification', { mode: 'dismantle' }), demand('LaborMigrationBan')]
  return list.map(spec => { const r = checkTerm(ctx, v, me, spec); return { spec, ok: r.ok, reason: r.reasons?.[0] } }) }

/** Installs the drafted table on `ctx` (a throwaway copy of the state) as a conclusion would. */
function install(ctx, v) {
  const terms = tableOf(v)
  if (isInternal(v)) return ctx.services.war.enactInternalPeace(ctx.state.war.wars.find(w => w.id === v.war), internalTerms(terms))
  for (const t of terms) if (t.spec.kind !== 'Cede') enact(ctx, asProposal(v, t))
  if (isPeace(v)) ctx.services.war.enactPeace(ctx.state.war.wars.find(w => w.id === v.war), { cede: peaceTerms(v, terms).cede, treaties: [] }) }

const fresh = (client, v) => { const ctx = client.ctx(); install(ctx, v); return ctx }
const standing = (ctx, a, b) => ({ openness: Math.round(100 * (ctx.derive.diplomacy.borderOpenness?.(a, b) ?? 1)), ...Object.fromEntries(Object.entries(leverage(ctx, a, [b])).map(([k, x]) => [k, r2(x)])) })

export function negotiationScreen(client, { id, country }) {
  const ctx = client.viewCtx(), n = ctx.state.diplomacy.negotiations[id]
  if (!n || !sideOf(n, country)) return null
  const v = drafted(n, client.orders, country), them = otherOf(n, country), mine = draftOf(client.orders, id, country), open = n.state === 'open'
  const removed = new Set(mine.filter(o => o.type === 'removeTerm').map(o => o.params.termId))
  let now = null, after = null, error = null
  if (open) try { now = { [country]: standing(ctx, country, them), [them]: standing(ctx, them, country) }; const c = fresh(client, v); after = { [country]: standing(c, country, them), [them]: standing(c, them, country) } } catch (e) { error = e.message }
  return { id, kind: n.kind ?? 'treaty', internal: !!n.internal, state: n.state, me: country, them, accepted: n.accepted, walkout: n.walkout[sideOf(n, them)],
    sides: [country, them].map(c => ({ id: c, participants: participants(ctx, n, c) })),
    satisfaction: open ? { [country]: r2(satisfaction(ctx, v, country)), [them]: r2(satisfaction(ctx, v, them)) } : null,
    terms: tableOf(v).map(t => ({ id: t.id, order: t.order, by: t.by, spec: t.spec, optedIn: !!n.optIn?.[t.id], weight: open ? weights(ctx, v, t) : null })),
    removed: n.terms[sideOf(n, country)].filter(t => removed.has(t.id)).map(t => ({ id: t.id, spec: t.spec, order: mine.find(o => o.params.termId === t.id).id })),
    draft: mine.map(o => ({ id: o.id, type: o.type })), actions: open ? actions(ctx, v, country) : [],
    factors: open ? factors(ctx, country, them) : null, effects: now && after ? { now, after } : null, effectsError: error } }

/** One simulated turn with and without the drafted table (both with no orders of the player). Slow: a whole turn twice. */
export function negotiationOutlook(client, { id, country }) {
  const n = client.viewCtx().state.diplomacy.negotiations[id], v = drafted(n, client.orders, country), deps = { modules: client.modules, registry: client.registry }
  const play = terms => { const ctx = client.ctx(); if (terms) install(ctx, v); ctx.state.diplomacy.negotiations[id].state = 'withdrawn'
    const { state } = runTurn({ state: ctx.state, ruleset: client.ruleset, orders: [] }, deps), figures = summarize(state, client.ruleset, deps).countries
    const rows = readouts.countries(client, makeCtx(state, client.ruleset, { ...deps, start: state }), { country })
    return Object.fromEntries([v.a, v.b].map(c => [c, { production: rows.find(r => r.id === c)?.income ?? 0, income: figures[c]?.ledger ?? 0, subsistence: figures[c]?.subsistence ?? 0 }])) }
  return { without: play(false), with: play(true) } }
