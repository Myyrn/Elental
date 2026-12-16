// countries/lifecycle.js — Dissolution by absorption (kb countries__kb.md, Country Lifecycle). Step 8, after Regions are re-derived.
// A Country that holds no province is dissolved. Its record stays as an emptied shell (as after a Merger); War and Diplomacy close everything that named it.
export const isDefunct = (ctx, c) => { const r = ctx.state.countries?.[c]; return !!(r?.mergedInto || r?.dissolved !== undefined) }
export function stepLifecycle(ctx) {
  const held = new Set(Object.values(ctx.state.world.provinces).map(p => p.owner))
  for (const id of Object.keys(ctx.state.countries).sort()) {
    const c = ctx.state.countries[id]; if (held.has(id) || isDefunct(ctx, id)) continue
    c.dissolved = ctx.state.meta.turn; c.titularNationsBefore = c.titularNations ?? []; c.titularNations = []
    ctx.services.war?.dissolveCountry(id)
    ctx.services.diplomacy?.dissolveCountry(id)
    ctx.state.commitments = (ctx.state.commitments ?? []).filter(x => !(x.actor?.kind === 'government' && x.actor.country === id))
    const E = ctx.state.economy; if (E?.obligations) E.obligations = E.obligations.filter(o => o.debtor !== `gov:${id}`)          // a Government that no longer exists owes nothing: the debts are written off
    ctx.bump() } }
