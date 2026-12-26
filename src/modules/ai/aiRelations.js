// ai/aiRelations.js — AI Governments' goodwill, embargo, denunciation and covert clean-up (kb ai_econ_politics Rules 9–12).
// Opt-in `ruleset.aiDiplomacy.enabled`. Ordinary registered actions; numbers are placeholders.
export const AI_RELATIONS_DEFAULTS = { 'ai.relations.every': 4, 'ai.relations.step': 0.1, 'ai.econ.reserve': 500, 'relations.costPerPoint': 500, 'relations.cap': 0.3 }
const key = (ctx, k) => ctx.ruleset?.tuning?.[k]?.value ?? AI_RELATIONS_DEFAULTS[k]
const byId = (a, b) => (a < b ? -1 : 1)

export function aiRelationsOrders(ctx) {
  if (ctx.ruleset?.aiDiplomacy?.enabled !== true) return []
  const out = [], turn = ctx.state.meta.turn, D = ctx.state.diplomacy, countries = ctx.state.countries
  const alive = c => countries[c] && !countries[c].mergedInto && countries[c].dissolved === undefined
  const foesOf = c => new Set((ctx.state.war.wars ?? []).filter(w => w.active && !w.ended && [w.a, w.b].includes(c)).map(w => (w.a === c ? w.b : w.a)))
  const active = (D.treaties ?? []).filter(t => t.status === 'active')
  for (const country of Object.keys(countries).sort()) {
    const co = countries[country], g = ctx.state.admin?.governments?.[country]
    if ((ctx.onlyCountry && country !== ctx.onlyCountry) || co.isPlayer || !alive(country) || !g) continue
    const order = (type, params, tag = type) => ({ id: `ai.${country}.${tag}.${turn}`, actor: { kind: 'government', country }, type, params })
    const add = o => { const ok = ctx.registry.get(o.type).validate(ctx, { actor: o.actor, params: o.params }).ok; if (ok) out.push(o); return ok }
    const foes = foesOf(country)
    const allies = new Set(active.filter(t => t.kind === 'Alliance' && t.parties.includes(country)).flatMap(t => t.parties).filter(p => p !== country))

    // a treaty with a Country we now fight is denounced; an embargo goes on every enemy
    for (const t of active.filter(t => ['Alliance', 'Cooperation'].includes(t.kind) && t.parties.includes(country) && t.parties.some(p => foes.has(p)))) add(order('denounceTreaty', { id: t.id }, `denounce.${t.id}`))
    for (const enemy of [...foes].filter(alive).sort(byId)) if (!active.some(t => t.kind === 'Sanction' && t.target === enemy && t.imposers.includes(country)))
      add(order('imposeSanction', { target: enemy, axes: [{ axis: 'TradeAccess', terms: { embargo: enemy } }] }, `sanction.${enemy}`))

    // operations against an ally are withdrawn
    for (const c of ctx.state.commitments.filter(c => c.type === 'covert' && c.actor.country === country && allies.has(c.params.target))) add(order('liftCovert', { id: c.id }, `lift.${c.id}`))

    // every few turns, court the Country that thinks least of us among those we are neither fighting nor already allied with
    const amount = key(ctx, 'relations.costPerPoint') * key(ctx, 'ai.relations.step')
    if (turn % key(ctx, 'ai.relations.every') !== 0 || (g.ledger ?? 0) - key(ctx, 'ai.econ.reserve') < amount) continue
    const opinionOfUs = c => D.goodwill?.[`${c}>${country}`] ?? 0
    const target = Object.keys(countries).filter(c => c !== country && alive(c) && !foes.has(c) && !allies.has(c) && opinionOfUs(c) < key(ctx, 'relations.cap') / 2)
      .sort((a, b) => opinionOfUs(a) - opinionOfUs(b) || byId(a, b))[0]
    if (target) add(order('improveRelations', { target, amount }))
  }
  return out }
