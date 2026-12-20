// war/pools.js — which labour pools can take the field. Spec: war__spec.md > Data Structures > Army Roster (kb rev 2).
// Six `kind: 'army'` pools plus Mages: Mages are not a seventh pool, they are Meteomancy/Theurgy labour that fields (`fieldable: true` on that pool's ruleset entry).
// A Contingent's `pool` is the LABOUR pool it draws on, so `labour`/`labourCommitted` accounting needs no mapping; the kb's "Mage" is the display name of a Meteomancy/Theurgy Contingent.
export const isFieldable = def => !!def && (def.kind === 'army' || def.fieldable === true)
export const needsWeapons = def => !!def && def.kind === 'army'                       // Mages carry no Cold Weapons, they draw Processed Reagents as upkeep instead
export const isMage = def => !!def && def.fieldable === true && def.kind !== 'army'
export const fieldablePools = ctx => Object.entries(ctx.ruleset.pools).filter(([, v]) => isFieldable(v)).map(([k]) => k)
export const weaponPoolsOnly = ctx => Object.entries(ctx.ruleset.pools).filter(([, v]) => needsWeapons(v)).map(([k]) => k)
