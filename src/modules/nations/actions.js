// nations/actions.js — `setTitularNations` (spec nations__spec.md, Titular Nation; (spec decision), proposed 2026-12-09).
// The Country's declared titular set (no cap). A public event gated by the `autonomyTitular` Veto domain. A Nation newly declared gets a Prestige+ modifier on its cells in the Country
// (decaying: `titular.prestige`, `titular.decay`); the Identity bonus is not here (it needs delivered culture: Economics' non-material channel). Cells of a Nation that stops being titular
// count the act as a loss (`titular.impact`), cells of one that becomes titular as a relief: the same acceptance and Veto path as any Rights/Duties act.
import { nationIds, titularOf } from './core.js'
import { pushStanding } from './standing.js'
const fail = r => ({ ok: false, reasons: [r] })
export function registerNationsActions(reg) {
  const changed = (ctx, a, country = a.actor.country) => { const now = titularOf(ctx, country), next = a.params.nations ?? []; return { added: next.filter(n => !now.includes(n)), removed: now.filter(n => !next.includes(n)) } }
  reg.register({ id: 'setTitularNations', module: 'nations', class: 'event', gateDomain: () => 'autonomyTitular', defaultVisibility: 'public', costs: () => [],
    validate: (ctx, a) => { const ns = a.params?.nations, known = nationIds(ctx)
      if (!ctx.state.countries?.[a.actor.country]) return fail('unknown Country')
      if (!Array.isArray(ns) || !ns.length) return fail('name at least one titular Nation')
      if (new Set(ns).size !== ns.length) return fail('a Nation is named twice')
      if (!ns.every(n => known.includes(n))) return fail('unknown Nation')
      const { added, removed } = changed(ctx, a); return added.length || removed.length ? { ok: true } : fail('the titular set does not change') },
    impact: (ctx, a, key) => { const c = ctx.state.polity.cells[key]; if (!c || ctx.derive.worldmap.regionOwner(c.region) !== a.actor.country) return { cost: 0, relief: 0 }
      const { added, removed } = changed(ctx, a), k = ctx.T('titular.impact'); return { cost: removed.includes(c.nation) ? k : 0, relief: added.includes(c.nation) ? k : 0 } },
    apply: (ctx, a) => declare(ctx, a, a.actor.country) })
  // The overlord's forced change (kb countries__kb.md, Titular-survives-dependency): only with culture and language ceded. The subject's Veto holders cannot refuse what was ceded; its cells answer as to their own Government's act.
  reg.register({ id: 'forceTitularNations', module: 'nations', class: 'event', gateDomain: () => null, defaultVisibility: 'public', costs: () => [],
    validate: (ctx, a) => { const { subject, nations: ns } = a.params ?? {}
      const ceded = (ctx.state.diplomacy?.treaties ?? []).some(t => t.kind === 'Dependency' && t.status === 'active' && t.overlord === a.actor.country && t.subject === subject && (t.axes ?? []).some(g => g.axis === 'CultureLanguageSovereignty'))
      if (!ceded) return fail('only a Dependency that ceded culture and language to you allows this')
      if (!Array.isArray(ns) || !ns.length || new Set(ns).size !== ns.length || !ns.every(n => nationIds(ctx).includes(n))) return fail('name the titular Nations, each once')
      const now = titularOf(ctx, subject); return ns.some(n => !now.includes(n)) || now.some(n => !ns.includes(n)) ? { ok: true } : fail('the titular set does not change') },
    apply: (ctx, a) => declare(ctx, a, a.params.subject) })
  function declare(ctx, a, country) { const { added, removed } = changed(ctx, a, country); ctx.state.countries[country].titularNations = [...a.params.nations]
      for (const [n, sign] of [...added.map(n => [n, 1]), ...removed.map(n => [n, -1])]) pushStanding(ctx, n, country, { id: `titular.${ctx.state.meta.turn}.${n}`, value: sign * ctx.T('titular.impact'), decay: { kind: 'exp', rateKey: 'titular.decay' }, source: a.id ?? 'setTitularNations' })
      for (const [key, c] of Object.entries(ctx.state.polity.cells)) { if (!added.includes(c.nation) || ctx.derive.worldmap.regionOwner(c.region) !== country) continue
        ;(c.prestigeMods ??= []).push({ id: `titular.${ctx.state.meta.turn}.${c.nation}`, value: ctx.T('titular.prestige'), decay: { kind: 'exp', rateKey: 'titular.decay' }, turn: ctx.state.meta.turn, source: a.id ?? 'setTitularNations' }) } }
}
