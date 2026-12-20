// Nations: the default labour profile of a cell, biased by the Nation's pool affinity.
// Spec: nations__spec.md > Data Structures > Nation pool affinity (settled 2026-11-02); kb rev 2.

/** The Estate's template share (`pool -> share`) scaled pool by pool by the Nation's affinity multiplier (missing = 1),
 *  then renormalised so the profile keeps the template's total. Affinity only re-weights pools the Estate already
 *  works: a pool with no template share stays at 0 (a peasant Estate does not become cavalry because its Nation leans that way). */
export function defaultLaborProfile(share = {}, affinity = {}) {
  const total = Object.values(share).reduce((s, x) => s + x, 0), out = {}
  let biased = 0
  for (const [pool, w] of Object.entries(share)) { const v = w * Math.max(0, affinity?.[pool] ?? 1); out[pool] = v; biased += v }
  if (!(total > 0) || !(biased > 0)) return { ...share }
  for (const pool of Object.keys(out)) out[pool] *= total / biased
  return out }
