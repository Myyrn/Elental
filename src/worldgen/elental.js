// worldgen/elental.js — the `elental` scenario: the designer's traced world (spec worldgen__spec.md, "Traced maps").
// Homes (designer 2026-12-22): north islands Family, east Yuku, south Alatyr, west Retlaytiland, the central continent Elental Venz.
import { assembleAlpha, ALPHA, COUNTRIES } from './assemble.js'
import { terrainFromTrace } from './imagemap.js'

export const ELENTAL_SEED = 20261222
// where each capital is sought, as fractions of the grid, inside the Country's own realm (placeholders)
const AT = { family: [0.47, 0.17], alatyr: [0.52, 0.84], yuku: [0.89, 0.34], venz: [0.47, 0.47], retlaytiland: [0.13, 0.5] }

// the alpha numbers, with the lengths scaled to a grid about three times as wide as the 25×20 one
export const ELENTAL = {
  countries: COUNTRIES.map(c => ({ ...c, at: AT[c.id] })),
  rivers: { count: 0, minLen: 3 },                          // the map's rivers are arms of the sea; no river edges are invented
  passes: { extraPerRange: 3, minRange: 4 }, lanes: { degree: 1, maxDist: 10 },
  capital: { minSpacing: 8, minArable: 0.3 }, radii: { ...ALPHA.radii, settled: 10 }, presence: { ...ALPHA.presence, lambda: 9 },
}

export function assembleElental(trace, seed = ELENTAL_SEED, over = {}) {
  const { terrain, realm } = terrainFromTrace(trace, seed)
  const out = assembleAlpha(seed, { ...ELENTAL, terrain, realm, ...over })
  out.docs.manifest = { schemaVersion: 1, id: 'elental', name: 'Elental', description: `The traced world, ${trace.grid.w}×${trace.grid.h} hexes; placeholder numbers`, seed }
  return out
}
