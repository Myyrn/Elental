// client/readouts.js — the UI's read side: named, JSON-serialisable queries over a read-only ctx. No game data is stored here (UI Rule 4); every number is a derived readout
// or a field of State. Every query takes (client, ctx, args). The UI never touches State or the engine directly.
import { validate, gate } from '../engine/engine.js'
import { needOf } from '../modules/war/logistics.js'
import { mobilizationPlan } from '../modules/war/mobilization.js'
import { findPath } from '../modules/war/graph.js'
import { fortController, garrisonStrength, garrisonCapacity, blockadeType } from '../modules/war/forts.js'
import { observationAt, opThreshold } from '../modules/diplomacy/covert.js'
import { covers } from '../kernel/scope.js'
import { opinion } from '../modules/countries/standing.js'
import { parseCellKey } from '../kernel/ids.js'
import { scopeCtx } from '../modules/administration/module.js'
import { effectivePref } from '../modules/polity/cellstate.js'
import { zones, zoneEdges, throughputCap, extract } from '../modules/economics/derive.js'
import { activeCBs, reputation, leverage, greatPowerBacked, treatyTier, power } from '../modules/diplomacy/readouts.js'
import { convergenceCandidates } from '../modules/polity/convergence.js'
import { amalgam } from '../modules/polity/propaganda.js'
import { governmentTypes } from '../engine/preview.js'
/** Diplomacy lens (ui__kb, Lens System): each other Country's opinion of `me`, and the ties between them. */
function diplomacyLens(ctx, me) {
  const D = ctx.state.diplomacy, others = Object.keys(ctx.state.countries).filter(c => c !== me), active = D.treaties.filter(t => t.status === 'active')
  const countries = Object.fromEntries(others.map(c => { const ties = new Map()
    for (const t of active) { const has = x => t.parties?.includes(x)
      if (t.kind === 'Sanction') { if ((t.imposers?.includes(me) && t.target === c) || (t.imposers?.includes(c) && t.target === me)) ties.set('sanction', t.target === c ? 'you sanction them' : 'they sanction you') }
      else if (!has(me) || !has(c)) continue
      else if (t.kind === 'Dependency') { if ([t.subject, t.overlord].includes(me) && [t.subject, t.overlord].includes(c)) ties.set('dependency', t.overlord === me ? 'they depend on you' : 'you depend on them') }
      else if (['Alliance', 'Cooperation', 'Confederation', 'MilitaryAccess'].includes(t.kind)) ties.set('cooperation', 'cooperation') }
    for (const x of D.tariffActs ?? []) if ((x.until == null || x.until > ctx.state.meta.turn) && ((x.imposer === me && x.target === c) || (x.imposer === c && x.target === me))) ties.set('sanction', x.imposer === me ? 'you tax their goods' : 'they tax your goods')
    return [c, { opinion: r2(opinion(ctx, c, me)), ties: [...ties.keys()], notes: [...ties.values()] }] }))
  const values = Object.fromEntries(Object.entries(ctx.state.world.provinces).map(([id, p]) => [id, countries[p.owner]?.opinion ?? null]))
  return { lens: 'diplomacy', param: null, values, countries, max: Math.max(1, ...Object.values(countries).map(c => Math.abs(c.opinion))) } }

// Men under arms (standing and levied) plus the levy that can still be raised, so mobilizing alone does not move it (ui__kb, Rule 58).
const strengthOf = (ctx, id) => Math.round(sum(Object.values(ctx.state.war.armies).filter(a => a.owner === id).flatMap(a => a.units.map(u => ctx.state.war.units[u].n))) + sum(mobilizationPlan(ctx, id, { kind: 'empire' }).map(p => p.men)))
const sum = a => a.reduce((s, x) => s + x, 0), r2 = x => Math.round(x * 100) / 100
const owner = (ctx, c) => ctx.derive.worldmap.regionOwner(c.region)
const cellsOf = (ctx, country) => Object.values(ctx.state.polity.cells).filter(c => !country || owner(ctx, c) === country).sort((a, b) => (a.key < b.key ? -1 : 1))
const provincesOf = (ctx, country) => Object.entries(ctx.state.world.provinces).filter(([, p]) => !country || p.owner === country).map(([id]) => id)
export const PORTRAIT_AXES = ['extraction_investment', 'homogenizing_pluralist', 'fervor_secular', 'ruthlessness_restraint', 'conservatism_reformism']

/** The Government's own debts (obligations whose debtor is `gov:<country>`), one row per creditor cell, largest principal first (ties by key). `foreign` = the creditor cell belongs to another Country (a default
 *  would then give that Country a Rights-tier Restitution CB: economics__spec Credit). Read by `govCard` (2026-12-08) and so by the `defaultDebt` form's creditor select. A creditor key with no cell reads as not foreign. */
export function governmentDebts(ctx, country) {
  const by = {}
  for (const o of ctx.state.economy.obligations ?? []) { if (o.debtor !== `gov:${country}`) continue
    const e = (by[o.creditor] ??= { creditor: o.creditor, principal: 0, arrears: 0, records: 0 }); e.principal += o.principal ?? 0; e.arrears += o.arrears ?? 0; e.records++ }
  return Object.values(by).map(e => { const c = ctx.state.polity.cells[e.creditor]; return { ...e, principal: r2(e.principal), arrears: r2(e.arrears), foreign: !!c && owner(ctx, c) !== country } })
    .sort((a, b) => b.principal - a.principal || (a.creditor < b.creditor ? -1 : a.creditor > b.creditor ? 1 : 0)) }

export const readouts = {
  /** Nation x Estate x Region matrix rows (the Estates tab and the Docked cell card read these). */
  estates(client, ctx, { country }) {
    return cellsOf(ctx, country).map(c => ({ key: c.key, nation: c.nation, estate: c.estate, region: c.region, population: Math.round(c.population), wealth: Math.round(c.wealth), opinion: r2(ctx.derive.polity.opinionGov(c.key)),
      prestige: r2(ctx.derive.polity.prestige(c.key)), weight: Math.round(ctx.derive.polity.weight(c.key)), awareness: r2(ctx.derive.polity.awareness(c.key)), satisfaction: c.satisfaction ?? {}, grievance: c.grievance ?? {},
      compliance: ctx.derive.polity.compliance(c.key), rung: ctx.derive.polity.cellRung(c.key), pref: Object.fromEntries(PORTRAIT_AXES.map(a => [a, r2(effectivePref(c, a))])), flags: c.flags ?? {} })) },
  /** Live Questions, one per faction (issue), sorted by severity. Escalation is what the Government has seen (administration/observation.js): the faction's highest rung. */
  questions(client, ctx, { country }) {
    const P = ctx.state.polity, qs = ctx.derive.polity.factionQuestions().filter(q => q.country === country).map(q => {
      const seen = q.members.map(m => { const c = { cell: m.cell, need: q.need, key: `${m.cell}|${q.need}` }, o = ctx.derive.administration?.observedEscalation?.(country, c)
        return o ?? { stamp: 'live', asOfTurn: ctx.state.meta.turn, rung: P.rung[c.key] ?? 0, momentum: P.momentum[c.key] ?? 0 } })
      const worst = seen.reduce((a, b) => ((b.rung ?? -1) > (a.rung ?? -1) || (b.rung === a.rung && (b.momentum ?? -1) > (a.momentum ?? -1)) ? b : a))
      return { key: q.key, name: q.name, need: q.need, tier: q.tier, gap: q.gap, priority: q.priority, cells: q.cells, members: q.members.map(m => ({ cell: m.cell, gap: r2(m.gap), population: Math.round(P.cells[m.cell].population), share: q.priority > 0 ? r2(m.share / q.priority) : 0 })),
        population: Math.round(sum(q.cells.map(k => P.cells[k].population))), stamp: worst.stamp, asOfTurn: worst.asOfTurn, rung: worst.rung, momentum: worst.momentum === null ? null : r2(worst.momentum) } })
    const order = { existential: 0, structural: 1, routine: 2 }; qs.sort((a, b) => order[a.tier] - order[b.tier] || b.priority - a.priority)
    return { questions: qs, routine: qs.filter(q => q.tier === 'routine').length, note: 'One Question per issue: its faction is every cell of yours that presses it.' } },
  /** Rights/Duties entries (rows) x Scope columns (Empire, Estates, Nations): effective value, inherited vs overridden; silence shown as the default. */
  laws(client, ctx, { country }) {
    const cells = cellsOf(ctx, country), law = ctx.state.polity.law[country] ?? { rights: {}, duties: {} }, sc = scopeCtx(ctx, country)
    const cols = [{ key: 'empire', label: 'Empire', scope: { kind: 'empire' } }, ...[...new Set(cells.map(c => c.estate))].sort().map(e => ({ key: `e:${e}`, label: e, scope: { kind: 'estate', estate: e } })), ...[...new Set(cells.map(c => c.nation))].sort().map(n => ({ key: `n:${n}`, label: n, scope: { kind: 'nation', nation: n } }))]
    const rows = []
    for (const [kind, defs] of [['rights', ctx.ruleset.rights ?? {}], ['duties', ctx.ruleset.duties ?? {}]]) for (const [id, def] of Object.entries(defs)) {
      const entries = law[kind]?.[id] ?? [], cs = {}
      for (const col of cols) { const covered = cells.filter(c => covers(col.scope, c.key, sc)), vals = [...new Set(covered.map(c => JSON.stringify(kind === 'rights' ? ctx.derive.polity.right(c.key, id) : ctx.derive.polity.duty(c.key, id) ?? null)))]
        cs[col.key] = { value: vals.length === 1 ? JSON.parse(vals[0]) : null, mixed: vals.length > 1, overridden: entries.some(e => JSON.stringify(e.scope) === JSON.stringify(col.scope)), cells: covered.length } }
      rows.push({ kind, id, valueType: def.valueType ?? null, silentDefault: def.silentDefault ?? null, entries: structuredClone(entries), cols: cs }) }
    return { columns: cols, rows, convergence: convergenceCandidates(ctx), mobilityGap: structuredClone(ctx.state.polity.mobilityGap?.[country] ?? {}) } },
  govCard(client, ctx, { country }) {
    const g = ctx.state.admin.governments[country], cco = ctx.derive.economics.produceCCO(country), law = ctx.state.polity.law[country] ?? {}
    return { country, pressure: ctx.derive.polity.pressure(country), ledger: r2(g.ledger), upkeepFraction: r2(g.upkeepFraction ?? 0), cco, controlSupply: r2(ctx.derive.administration.controlSupply(country)), controlBonus: r2(g.controlBonus ?? 0), martialCost: r2(ctx.derive.war.martialCost(country)),
      controlDial: structuredClone(g.controlDial ?? { entries: [] }), observationDial: structuredClone(g.observationDial ?? { entries: [] }), spendingDial: structuredClone(g.spendingDial ?? { entries: [] }),
      tax: structuredClone(law.duties?.Taxation ?? []), requisitions: structuredClone(law.requisitions ?? []), amalgam: Object.fromEntries(Object.entries(amalgam(ctx, country)).map(([k, v]) => [k, r2(v)])),
      propaganda: ctx.state.commitments.filter(c => c.type === 'propaganda' && c.actor.kind === 'government' && c.actor.country === country).map(c => ({ id: c.id, amount: c.params.amount, ideal: c.params.ideal ?? null, targets: c.params.targets })), propagandaDraw: ctx.derive.polity.propagandaDraw(country),
      debts: governmentDebts(ctx, country),
      autonomy: Object.entries(ctx.state.countries[country]?.autonomy ?? {}).map(([nation, r]) => ({ nation, status: r.status, since: r.since })),
      form: ctx.derive.countries ? Object.fromEntries(Object.entries(ctx.derive.countries.governmentReadout(country)).map(([k, v]) => [k, r2(v)])) : null,           // display only: nothing reads it back (countries Rule 5)
      dependencies: (ctx.state.diplomacy?.treaties ?? []).filter(t => t.kind === 'Dependency' && t.status === 'active' && (t.subject === country || t.overlord === country)).map(t => { const s = ctx.derive.countries?.satisfaction(t.subject, t.overlord)
        return s ? { subject: t.subject, overlord: t.overlord, standing: r2(s.standing), material: r2(s.material), rival: r2(s.rival), value: r2(s.value) } : null }).filter(Boolean) } },
  economy(client, ctx, { country }) {
    const cells = cellsOf(ctx, country), ps = provincesOf(ctx, country), W = ctx.state.economy.warehouses, lvl = ctx.derive.economics.priceLevel(), M = ctx.state.economy.lastMarket ?? {}
    const pools = Object.entries(ctx.ruleset.pools).map(([id, d]) => { const total = sum(cells.map(c => c.labour[id] ?? 0)), com = sum(cells.map(c => c.labourCommitted?.[id] ?? 0)); const working = sum(cells.filter(c => ctx.state.world.regionSnapshot && Object.entries(ctx.ruleset.goods).some(([g, x]) => (x.extractPool ?? x.pool ?? x.labourPool) === id && (x.tier !== 'raw' || ctx.derive.worldmap.regionProvinces(c.region).some(p => extract(ctx, p, g) > 0)))).map(c => Math.max(0, (c.labour[id] ?? 0) - (c.labourCommitted?.[id] ?? 0))))
      return { working: Math.round(working), idle: Math.round(total - com - working), id, kind: d.kind, total: Math.round(total), committed: Math.round(com), free: Math.round(total - com) } })
    const zs = zones(ctx), zoneIds = Object.keys(zs).filter(z => ctx.state.world.provinces[z]?.owner === country || zs[z].some(p => ps.includes(p)))
    const goods = Object.entries(ctx.ruleset.goods).map(([id, d]) => ({ id, tier: d.tier, baseValue: d.baseValue, perishable: !!d.perishable, stock: Math.round(sum(ps.map(p => W[p]?.stock?.[id] ?? 0))),
      zones: Object.fromEntries(zoneIds.map(z => [z, { stock: Math.round(M[z]?.[id]?.stock ?? 0), demand: Math.round(M[z]?.[id]?.demand ?? 0), price: r2(M[z]?.[id]?.price ?? d.baseValue * lvl) }])) }))
    const edges = zoneEdges(ctx).map(([a, b]) => ({ a, b, cap: r2(throughputCap(ctx, a, b)), cross: ctx.state.world.provinces[a]?.owner !== ctx.state.world.provinces[b]?.owner })).filter(e => zoneIds.includes(e.a) || zoneIds.includes(e.b))
    const mine = new Set(cells.map(c => c.key)), obligations = ctx.state.economy.obligations.filter(o => mine.has(o.debtor) || mine.has(o.creditor))
    return { pools, goods, zones: zoneIds.map(z => ({ hub: z, provinces: zs[z].length, owner: ctx.state.world.provinces[z]?.owner })), edges, priceLevel: r2(lvl), coinage: structuredClone(ctx.state.economy.coinage), obligations,                       // `query` copies every readout
      ledger: r2(ctx.state.admin.governments[country].ledger), lastOutput: Math.round(sum(ps.map(p => ctx.state.economy.lastOutput?.[p] ?? 0))), note: 'price = base x scarcity x price_level (cached at the last resolution)' } },
  /** Ego-centred relations: one row per other Country with the pair sheet inputs. */
  world(client, ctx, { country }) {
    const ids = Object.keys(ctx.state.countries).filter(c => c !== country && ctx.state.countries[c].dissolved === undefined)
    return { me: country, others: ids.map(o => ({ id: o, name: ctx.state.countries[o].name, color: ctx.state.countries[o].color, tier: treatyTier(ctx, country, o), reputationOfThem: r2(reputation(ctx, country, o)), reputationOfMe: r2(reputation(ctx, o, country)), power: r2(power(ctx, o)) })), myPower: r2(power(ctx, country)),
      treaties: ctx.state.diplomacy.treaties.filter(t => t.status === 'active').map(t => structuredClone(t)), edges: ctx.state.diplomacy.treaties.filter(t => t.status === 'active').map(t => ({ id: t.id, kind: t.kind, tier: t.tier, parties: t.kind === 'Dependency' ? [t.overlord, t.subject] : t.kind === 'Sanction' ? [...t.imposers, t.target] : t.parties })) } },
  pair(client, ctx, { a, b }) {
    const L = leverage(ctx, a, b), cbs = o => activeCBs(ctx, o.h, o.t).map(c => ({ tier: c.tier, reason: c.reason, class: c.class, recognised: c.recognised }))
    return { a, b, reputation: { aOfB: r2(reputation(ctx, a, b)), bOfA: r2(reputation(ctx, b, a)) }, leverage: Object.fromEntries(Object.entries(L).map(([k, v]) => [k, r2(v)])), claims: ctx.state.diplomacy.claims.filter(c => (c.holder === a && c.target === b) || (c.holder === b && c.target === a)),
      cbs: { aAgainstB: cbs({ h: a, t: b }), bAgainstA: cbs({ h: b, t: a }) }, treaties: ctx.state.diplomacy.treaties.filter(t => t.status === 'active' && [t.parties, [t.overlord, t.subject], t.imposers && [...t.imposers, t.target]].filter(Boolean).some(p => p.includes(a) && p.includes(b))).map(t => structuredClone(t)),
      greatPowerBackedA: greatPowerBacked(ctx, [a]), note: 'Dependency satisfaction readout: not modelled yet' } },
  /** Your Country as others see it: Reputational stacks held toward you, CBs against you (state/structural/event). */
  mirror(client, ctx, { country }) {
    const others = Object.keys(ctx.state.countries).filter(c => c !== country)
    return { country, reputation: others.map(o => ({ observer: o, value: r2(reputation(ctx, o, country)) })), cbsAgainstMe: others.map(o => ({ holder: o, cbs: activeCBs(ctx, o, country).map(c => ({ tier: c.tier, reason: c.reason, class: c.class, recognised: c.recognised })) })).filter(x => x.cbs.length),
      portrait: { observed: 'not modelled (the amalgam is the closest readout)', amalgam: Object.fromEntries(Object.entries(amalgam(ctx, country)).map(([k, v]) => [k, r2(v)])) } } },
  treaties(client, ctx, { country }) {
    const D = ctx.state.diplomacy; return { active: D.treaties.filter(t => t.status === 'active' && JSON.stringify(t).includes(`"${country}"`)).map(t => structuredClone(t)), proposals: D.proposals.map(p => ({ ...p, incoming: p.to === country, outgoing: p.from === country })).filter(p => p.incoming || p.outgoing),
      rejected: (D.rejected ?? []).slice(-5), axes: Object.entries(ctx.ruleset.axes ?? {}).map(([id, d]) => ({ id, doc: d.doc, postAlpha: !!d.postAlpha })), grants: D.grants.filter(g => g.grantor === country || g.to === country) } },
  military(client, ctx, { country }) {
    const W = ctx.state.war, armies = Object.values(W.armies).map(a => ({ id: a.id, owner: a.owner, position: a.position, destination: a.destination, prev: a.prev, tactic: a.tactic, ...(a.tactics ? { tactics: { ...a.tactics } } : {}), stance: a.stance,
      men: Math.round(sum(a.units.map(u => W.units[u].n))), cohesion: r2(sum(a.units.map(u => W.units[u].cohesion)) / (a.units.length || 1)), supply: r2(sum(a.units.map(u => W.units[u].supply)) / (a.units.length || 1)),
      units: a.units.map(u => ({ id: u, pool: W.units[u].pool, n: Math.round(W.units[u].n) })),
      composition: Object.fromEntries(a.units.map(u => [W.units[u].pool, Math.round(W.units[u].n)])) }))
    return { armies, mine: armies.filter(a => a.owner === country), wars: W.wars.filter(w => [w.a, w.b].includes(country) || w.chained).map(w => ({ ...structuredClone(w) })), blocs: Object.values(W.blocs ?? {}).map(b => ({ ...structuredClone(b), recognisers: ctx.state.diplomacy.recognition[b.id]?.recognizers ?? [] })),
      occupations: Object.entries(W.occupations).map(([p, o]) => ({ province: p, ...o })), exhaustion: r2(ctx.derive.war.countryExhaustion(country) ?? 0), score: W.score.slice(-12) } },
  commitments(client, ctx, { country }) {
    const out = [], W = ctx.state.war
    for (const a of Object.values(W.armies).filter(x => x.owner === country)) out.push({ kind: 'army', id: a.id, text: `army ${a.id} @ ${a.position}`, men: Math.round(sum(a.units.map(u => W.units[u].n))) })
    for (const c of ctx.state.commitments.filter(c => c.actor.country === country || (c.actor.key && owner(ctx, ctx.state.polity.cells[c.actor.key] ?? { region: null }) === country))) out.push({ kind: c.type, id: c.id, text: `${c.type} ${JSON.stringify(c.params).slice(0, 80)}`, since: c.since })
    return out },
  provinceCard(client, ctx, { id }) {
    const p = ctx.state.world.provinces[id], reg = ctx.state.world.regionSnapshot.assignment[id], wh = ctx.state.economy.warehouses[id], W = ctx.state.war
    const forts = Object.values(ctx.state.world.edges).filter(e => e.fortress && (e.a === id || e.b === id)).map(e => ({ toward: e.a === id ? e.b : e.a, owner: e.owner ?? null, reduced: !!e.reduced }))
    return { forts, siege: W.sieges?.[id] ? structuredClone(W.sieges[id]) : null, id, region: reg, terrain: p.terrain, forestation: p.forestation, habitability: p.habitability, waterSource: p.waterSource, population: Math.round(p.population), owner: p.owner, controller: W.occupations[id]?.occupier ?? p.owner,
      infrastructure: r2(p.infrastructureLevel ?? 0), tradeInfrastructure: r2(ctx.state.economy.tradeInfra[id] ?? p.tradeInfrastructureLevel ?? 0), stock: Object.fromEntries(Object.entries(wh?.stock ?? {}).filter(([, v]) => v > 1).map(([g, v]) => [g, Math.round(v)]).sort((a, b) => b[1] - a[1]).slice(0, 8)),
      presence: Object.fromEntries(Object.entries(ctx.state.nations.presence[id] ?? {}).map(([n, v]) => [n, Math.round(v)])), cells: cellsOf(ctx).filter(c => c.region === reg).map(c => c.key), armies: Object.values(W.armies).filter(a => a.position === id).map(a => a.id) } },
  /** Actor-cell card: bullet-bar inputs, compliance breakdown, the Control allocation affecting the cell with each contributing filter, effective Rights/Duties. */
  cellCard(client, ctx, { key }) {
    const c = ctx.state.polity.cells[key], why = [...(c.opinionGovMods ?? []).map(m => ({ source: m.id, value: r2(m.value) })), ...Object.entries(c.satisfaction ?? {}).filter(([, v]) => v < 1).map(([n, v]) => ({ source: `Economics: ${n} shortfall`, value: r2(v - 1) }))], country = owner(ctx, c), res = ctx.derive.administration.controlResult(country), law = ctx.state.polity.law[country] ?? {}
    return { why, key, country, population: Math.round(c.population), wealth: Math.round(c.wealth), opinion: r2(ctx.derive.polity.opinionGov(key)), prestige: r2(ctx.derive.polity.prestige(key)), weight: Math.round(ctx.derive.polity.weight(key)), awareness: r2(ctx.derive.polity.awareness(key)),
      satisfaction: c.satisfaction ?? {}, grievance: c.grievance ?? {}, compliance: ctx.derive.polity.compliance(key), rung: ctx.derive.polity.cellRung(key), pref: Object.fromEntries(PORTRAIT_AXES.map(a => [a, r2(effectivePref(c, a))])),
      controlFilters: (res.rows ?? []).filter(r => r.u === key).map(r => ({ entry: r.i, floor: r.floor, priority: r.priority, weight: r.w, grant: r.grant })), controlGrant: r2(ctx.derive.administration.controlGrant(key)),
      rights: Object.keys(ctx.ruleset.rights ?? {}).map(id => [id, ctx.derive.polity.right(key, id)]).filter(([, v]) => v !== undefined && v !== false && v !== 0), duties: Object.keys(ctx.ruleset.duties ?? {}).map(id => [id, ctx.derive.polity.duty(key, id)]).filter(([, v]) => v !== undefined && v !== null),
      labour: Object.fromEntries(Object.entries(c.labour).map(([p, v]) => [p, Math.round(v)]).filter(([, v]) => v > 0)), flags: c.flags ?? {}, questions: ctx.derive.polity.factionQuestions().filter(q => q.cells.includes(key)).map(q => ({ key: q.key, name: q.name })), seen: ctx.derive.administration.cellSeen(country, key), investigateCost: Math.round(ctx.derive.administration.cellThreshold(key)), escalation: Object.entries(ctx.state.polity.rung ?? {}).filter(([k]) => k.startsWith(key + '|') && Number(k.split('|')[3] !== undefined) && ctx.state.polity.rung[k] > 0).map(([k, v]) => { const need = k.split('|')[3], o = ctx.derive.administration?.observedEscalation?.(country, { cell: key, need, key: `${key}|${need}` }); return { need, rung: o ? o.rung : v, stamp: o?.stamp ?? 'live' } }).filter(e => e.rung !== 0), hasLaw: !!law } },
  /** Lens data per land province at its native resolution (cells are Region-resolution: spread over the Region's provinces, never smoothed). */
  lens(client, ctx, { lens, param, country }) {
    if (lens === 'diplomacy') return diplomacyLens(ctx, country)
    const P = ctx.state.world.provinces, W = ctx.state.economy.warehouses, asg = ctx.state.world.regionSnapshot.assignment, byRegion = {}
    for (const c of Object.values(ctx.state.polity.cells)) (byRegion[c.region] ??= []).push(c)
    const wavg = (p, f) => { const cs = byRegion[asg[p]] ?? [], pop = sum(cs.map(c => c.population)) || 1; return sum(cs.map(c => f(c) * c.population)) / pop }
    const val = {}
    for (const [id, p] of Object.entries(P)) { let v
      switch (lens) {
        case 'population': v = p.population; break
        case 'subsistence': v = 1 - wavg(id, c => c.satisfaction?.subsistence ?? 1); break
        case 'grievance': v = wavg(id, c => c.grievance?.[param ?? 'subsistence'] ?? 0); break
        case 'unrest': v = Math.max(0, ...(byRegion[asg[id]] ?? []).map(c => ctx.derive.polity.cellRung(c.key))); break
        case 'goods': v = W[id]?.stock?.[param ?? 'Grain'] ?? 0; break
        case 'roads': v = p.infrastructureLevel ?? 0; break
        case 'commerce': v = ctx.state.economy.tradeInfra[id] ?? 0; break
        case 'claims': v = ctx.state.diplomacy.claims.filter(c => c.province === id).length + (ctx.state.war.occupations[id] ? 1 : 0); break
        case 'military': v = sum(Object.values(ctx.state.war.armies).filter(a => a.position === id).map(a => sum(a.units.map(u => ctx.state.war.units[u].n)))); break
        case 'cultural': { const pr = ctx.state.nations.presence[id] ?? {}; v = Object.entries(pr).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null; break }
        default: v = null }
      val[id] = v }
    return { lens, param: param ?? null, values: val, max: Math.max(1e-9, ...Object.values(val).filter(x => typeof x === 'number')) } },
  /** Scope tree (Nation > Estate > Region by default; the order is the player's SliceOrder) with any extensive measure; the hottest child marks where unrest concentrates. */
  scopeTree(client, ctx, { country, order = ['nation', 'estate', 'region'], measure = 'population', top }) {
    const cells = cellsOf(ctx, country), val = c => (measure === 'wealth' ? c.wealth : c.population), heat = c => Math.max(0, ...Object.values(c.grievance ?? {}), 0)
    // with `top`, only the biggest cells decide which groups appear; a shown group still reads all of its cells
    const shown = new Set([...cells].sort((a, b) => val(b) - val(a) || (a.key < b.key ? -1 : 1)).slice(0, top ?? cells.length))
    const build = (cs, depth) => { if (depth === order.length) return null; const by = {}; for (const c of cs) (by[c[order[depth]]] ??= []).push(c)
      return Object.entries(by).filter(([, list]) => list.some(c => shown.has(c))).map(([k, list]) => ({ key: k, level: order[depth], value: Math.round(sum(list.map(val))), heat: r2(Math.max(...list.map(heat))), children: build(list, depth + 1) })).sort((a, b) => b.value - a.value) }
    const tree = build(cells, 0), mark = nodes => { if (!nodes?.length) return; const hot = nodes.reduce((a, b) => (b.heat > a.heat ? b : a)); hot.hottest = true; nodes.forEach(n => mark(n.children)) }; mark(tree)
    return { order, measure, tree, total: Math.round(sum(cells.map(val))), cells: { shown: shown.size, all: cells.length } } },
  /** Ruleset lists the forms need (ids only). */
  rules(client) { const r = client.ruleset; return { defs: { rights: r.rights ?? {}, duties: r.duties ?? {} }, pools: Object.keys(r.pools), rights: Object.keys(r.rights ?? {}), duties: Object.keys(r.duties ?? {}), goods: Object.keys(r.goods ?? {}), armyPools: Object.entries(r.pools).filter(([, v]) => v.kind === 'army').map(([k]) => k),
    axes: Object.entries(r.axes ?? {}).map(([id, d]) => ({ id, doc: d.doc, postAlpha: !!d.postAlpha })), axisNames: PORTRAIT_AXES, needs: Object.keys(r.needs ?? {}), terrain: Object.keys(r.terrain ?? {}) } },
  route(client, ctx, { armyId, to }) { const a = ctx.state.war.armies[armyId]; return a ? { from: a.position, path: findPath(ctx, a.position, to, a) ?? null } : null },
  regionCard(client, ctx, { id }) {
    const ps = ctx.derive.worldmap.regionProvinces(id), cs = cellsOf(ctx).filter(c => c.region === id), country = ctx.derive.worldmap.regionOwner(id)
    const cells = cs.map(c => ({ key: c.key, population: Math.round(c.population), heat: r2(Math.max(0, ...Object.values(c.grievance ?? {}))) }))
    return { id, owner: country, provinces: ps, capital: ctx.state.world.regions?.[id]?.capital ?? null, population: sum(cells.map(c => c.population)), cells, hottest: [...cells].sort((a, b) => b.heat - a.heat)[0]?.key ?? null,
      observation: country ? r2(observationAt(ctx, country, id)) : 0, control: r2(sum(cs.map(c => ctx.derive.administration.controlGrant(c.key)))) } },
  nations(client, ctx, { country }) {
    const cs = cellsOf(ctx, country), total = sum(cs.map(c => c.population)) || 1, titular = ctx.state.countries[country].titularNations ?? []
    return [...new Set(cs.map(c => c.nation))].map(n => { const mine = cs.filter(c => c.nation === n), pop = sum(mine.map(c => c.population)), regions = {}
      for (const c of mine) regions[c.region] = (regions[c.region] ?? 0) + Math.round(c.population)
      return { nation: n, population: Math.round(pop), share: r2(pop / total), heat: r2(sum(mine.map(c => Math.max(0, ...Object.values(c.grievance ?? {})) * c.population)) / (pop || 1)), titular: titular.includes(n), regions } }).sort((a, b) => b.population - a.population) },
  /** Military ledgers: strength = men x cohesion x supply; coin = upkeep goods at base value x price level (standing pay included). */
  forces(client, ctx, { country }) {
    const W = ctx.state.war, lvl = ctx.derive.economics.priceLevel(), price = g => (ctx.ruleset.goods[g]?.baseValue ?? 1) * lvl
    const use = units => { const g = needOf(ctx, units); return { coin: r2(Object.entries(g).reduce((s, [k, q]) => s + q * price(k), 0)), goods: Object.fromEntries(Object.entries(g).map(([k, v]) => [k, r2(v)])) } }
    const str = us => Math.round(sum(us.map(u => u.n * u.cohesion * u.supply))), men = us => Math.round(sum(us.map(u => u.n)))
    const mine = Object.values(W.armies).filter(a => a.owner === country), all = mine.flatMap(a => a.units.map(i => W.units[i]))
    const armies = mine.map(a => { const us = a.units.map(i => W.units[i]), det = d => men(us.filter(u => (u.detachment ?? 'center') === d))
      return { id: a.id, position: a.position, men: men(us), strength: str(us), vanguard: det('vanguard'), center: det('center'), rearguard: det('rearguard'), composition: Object.fromEntries([...new Set(us.map(u => u.pool))].map(p => [p, men(us.filter(u => u.pool === p))])), consumption: use(us), supply: r2(sum(us.map(u => u.supply)) / (us.length || 1)) } })
    const types = [...new Set(all.map(u => u.pool))].map(pool => { const us = all.filter(u => u.pool === pool); return { pool, men: men(us), standing: men(us.filter(u => u.kind === 'standing')), levy: men(us.filter(u => u.kind !== 'standing')), strength: str(us), consumption: use(us) } })
    const standing = all.filter(u => u.kind === 'standing'), cells = ctx.state.polity.cells
    const regions = [...new Set(cellsOf(ctx, country).map(c => c.region))].sort().map(region => { const levy = all.filter(u => u.kind !== 'standing' && cells[u.originCell]?.region === region), plan = mobilizationPlan(ctx, country, { kind: 'region', region }), potential = Math.round(sum(plan.map(p => p.men)))
      const would = plan.flatMap(p => p.parts.map(x => ({ pool: x.pool, n: x.n, originCell: x.cell, kind: 'levy' })))
      return { region, levy: men(levy), potential, mobilized: levy.length > 0, on: use(levy.length ? levy : would) } })
    return { armies, types, regions, standing: { men: men(standing), cost: use(standing) }, total: { men: men(all), strength: str(all), consumption: use(all) } } },
  /** Every living Country. Its four Leverages are absolute: the mean over all other Countries (ui__kb, Rule 45), never "yours over them". */
  countries(client, ctx) {
    const W = ctx.state.war, ids = Object.keys(ctx.state.countries).filter(c => ctx.state.countries[c].dissolved === undefined)
    const menOf = id => sum(Object.values(W.armies).filter(a => a.owner === id).flatMap(a => a.units.map(u => W.units[u].n)))
    return ids.map(id => { const others = ids.filter(o => o !== id), Ls = others.map(o => { const L = leverage(ctx, id, o); return { ...L, military: L.military + menOf(o) } })      // without the other side's men
      return { id, name: ctx.state.countries[id].name, population: Math.round(sum(cellsOf(ctx, id).map(c => c.population))), strength: strengthOf(ctx, id),
        income: Math.round(sum(provincesOf(ctx, id).map(p => ctx.state.economy.lastOutput?.[p] ?? 0))), ...Object.fromEntries(['economic', 'diplomatic', 'military', 'cultural'].map(k => [k, Ls.length ? r2(sum(Ls.map(L => L[k])) / Ls.length) : null])) } }) },
  /** One row per living Country: the Region ledger's figures for a whole Empire, plus its counts, Wealth and military strength (ui__kb, Rule 47). */
  empires(client, ctx) {
    const W = ctx.state.war
    return Object.keys(ctx.state.countries).filter(c => ctx.state.countries[c].dissolved === undefined).map(id => { const cs = cellsOf(ctx, id).filter(c => c.population > 0), pop = sum(cs.map(c => c.population)), avg = f => r2(sum(cs.map(c => f(c) * c.population)) / (pop || 1)), ps = provincesOf(ctx, id)
      return { id, name: ctx.state.countries[id].name, population: Math.round(pop), grievance: avg(c => Math.max(0, ...Object.values(c.grievance ?? {}))), compliance: avg(c => ctx.derive.polity.compliance(c.key).total), opinion: avg(c => ctx.derive.polity.opinionGov(c.key)),
        wealth: Math.round(sum(cs.map(c => c.wealth))), cells: cs.length, regions: new Set(ps.map(p => ctx.state.world.regionSnapshot.assignment[p]).filter(Boolean)).size, nations: new Set(cs.map(c => c.nation)).size, provinces: ps.length,
        strength: strengthOf(ctx, id) } }) },
  /** The Country's fortresses: held by it or standing on its land. Upkeep = the men its guarded provinces hold under arms; a fortress costs no coin. */
  forts(client, ctx, { country }) {
    const P = ctx.state.world.provinces, W = ctx.state.war
    const groups = new Map()
    for (const e of Object.values(ctx.state.world.edges)) if (e.fortress && e.a && e.b) { const id = e.fort ?? `${e.a}|${e.b}`; (groups.get(id) ?? groups.set(id, []).get(id)).push({ e, controller: fortController(e, P, W.occupations) }) }
    return [...groups].filter(([, g]) => g.some(({ e, controller }) => [e.owner, controller, P[e.a]?.owner, P[e.b]?.owner].includes(country))).map(([id, g]) => {
      const uniq = f => [...new Set(g.flatMap(f))], guards = uniq(({ e, controller }) => [e.a, e.b].filter(p => P[p]?.owner === controller)), down = g.filter(x => x.e.reduced).length
      return { id, borders: g.map(({ e }) => `${e.a} / ${e.b}`).join('; '), region: uniq(({ e }) => [ctx.state.world.regionSnapshot.assignment[e.home ?? e.a]]).join(', '), controller: uniq(x => [x.controller]).join(', '),
        type: uniq(({ e }) => [blockadeType(ctx, e.a, e.b)]).join(', '), state: down ? `${down} of ${g.length} reduced` : 'standing',
        men: Math.round(sum(guards.map(p => W.garrisons?.[p]?.men ?? 0))), strength: r2(sum(guards.map(p => garrisonStrength(ctx, p)))), capacity: r2(sum(guards.map(p => garrisonCapacity(ctx, p)))) } }) },
  /** Battle Plans of the Country and the plan each of its armies is in. */
  plans(client, ctx, { country }) {
    const W = ctx.state.war
    return { plans: Object.values(W.plans ?? {}).filter(p => p.owner === country), armies: Object.values(W.armies).filter(a => a.owner === country).map(a => ({ id: a.id, position: a.position, plan: a.plan ?? null, manual: !!a.manual && !!a.path?.length, merge: a.merge?.at ?? null, destination: a.destination ?? null, men: Math.round(sum(a.units.map(u => W.units[u].n))) })) } },
  /** Stock, production and demand per good in a province, a Region or the Country. Stock is the area's warehouses; raw production is by province, crafted production by Region and demand by trade zone, both shared out by population. */
  balance(client, ctx, { country, province, region }) {
    const zs = zones(ctx), E = ctx.state.economy, M = E.lastMarket ?? {}, P = ctx.state.world.provinces, asg = ctx.state.world.regionSnapshot.assignment, lvl = ctx.derive.economics.priceLevel()
    const ids = Object.keys(P).filter(p => (province ? p === province : region ? asg[p] === region : P[p].owner === country)), inArea = new Set(ids), pop = ps => sum(ps.map(p => P[p].population)) || 1
    const zoneShare = Object.entries(zs).map(([z, ps]) => [z, sum(ps.filter(p => inArea.has(p)).map(p => P[p].population)) / pop(ps)]).filter(([, w]) => w > 0)
    const regionShare = [...new Set(ids.map(p => asg[p]))].map(r => [r, sum(ids.filter(p => asg[p] === r).map(p => P[p].population)) / pop(ctx.derive.worldmap.regionProvinces(r))])
    return Object.entries(ctx.ruleset.goods).map(([id, d]) => { const made = E.lastProduced ?? {}
      const stock = Math.round(sum(ids.map(p => E.warehouses[p]?.stock?.[id] ?? 0))), production = Math.round(sum(ids.map(p => made[p]?.[id] ?? 0)) + sum(regionShare.map(([r, w]) => (made[r]?.[id] ?? 0) * w))), demand = Math.round(sum(zoneShare.map(([z, w]) => (M[z]?.[id]?.demand ?? 0) * w)))
      const prices = zoneShare.map(([z]) => M[z]?.[id]?.price ?? d.baseValue * lvl)
      return { id, tier: d.tier, stock, production, demand, diff: production - demand, price: r2(sum(prices) / (prices.length || 1)) } }).filter(g => g.stock || g.production || g.demand) },
  orders(client) { return structuredClone(client.orders) },
  catalog(client) { return governmentTypes(client.registry).map(t => ({ id: t.id, module: t.module, class: t.class, gated: !!t.gateDomain })) },
  /** Event Draft preview: validation, class, gating verdict (who refuses) — nothing is executed. */
  preview(client, ctx, { order }) {
    const a = { id: 'preview', ...order }; let t; try { t = ctx.registry.get(a.type) } catch (e) { return { valid: false, reasons: [e.message] } }
    const v = validate(ctx, a); if (v.ok === false) return { valid: false, reasons: v.reasons ?? ['invalid'], class: t.class }
    const g = gate(ctx, a), p = a.params ?? {}, kind = { foreignPropaganda: 'propaganda', covertInfluence: 'influence' }[a.type]
    const meter = kind ? { committed: p.labour, need: opThreshold(ctx, { ...p, kind }) } : null
    return { meter, valid: true, class: t.class, gateDomain: t.gateDomain?.(ctx, a) ?? null, blocked: !!g.blocked, holders: g.holders ?? [], foreign: g.foreign ?? [], verdicts: (g.verdicts ?? []).map(x => ({ opinion: r2(ctx.derive.polity.opinionGov(x.cell)), involuntary: r2(ctx.derive.polity.compliance(x.cell).involuntary), cell: x.cell, stance: r2(x.s) })), visibility: a.visibility ?? t.defaultVisibility } },
}
