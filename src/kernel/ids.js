// kernel/ids.js — keys. Cells are (Nation, Estate, Region); province is never a polity key.
/** @typedef {string} Id */
/** @typedef {string} CellKey */
export const cellKey = (nation, estate, region) => `${nation}|${estate}|${region}`
const parsed = new Map()                                                    // a key always parses the same way; large maps call this millions of times per turn
export function parseCellKey(k) {
  let r = parsed.get(k)
  if (!r) { const [nation, estate, region] = k.split('|'); r = Object.freeze({ nation, estate, region }); parsed.set(k, r) }
  return r
}
export const pairKey = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`)   // unordered country pair
