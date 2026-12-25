// ui/split.js — Auto-assign of Battle Plans (ui__kb: Plans). Pure, so it is testable without a DOM.
/** Shares the `pool` armies among the plans by strength: strongest first, each to the plan that has received least (ties: the weaker plan). */
export function splitArmies(plans, pool, armies) {
  const load = plans.map(p => ({ id: p.id, got: 0, had: armies.filter(a => a.plan === p.id).reduce((s, a) => s + a.men, 0) }))
  if (!load.length) return []
  return [...pool].sort((a, b) => b.men - a.men || a.id.localeCompare(b.id)).map(a => {
    const to = load.reduce((best, l) => ((l.got - best.got || l.had - best.had) < 0 ? l : best))
    to.got += a.men; return [a.id, to.id] }) }
