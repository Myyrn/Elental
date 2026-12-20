// war/combat.js — battle: sub-units resolve pairwise through three sequential phases; state carries forward.
import { armorMitigation } from './armor.js'
import { engagedDetachments, detachmentOf, tacticOf, troopsIn } from './positions.js'
import { tacticStats, stanceStats } from './tactics.js'
import { estateMod, ammoMult, tk } from './modifiers.js'
import { chargePlan } from './screening.js'
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x)), sum = a => a.reduce((s, x) => s + x, 0)
const stat = (ctx, u) => ctx.ruleset.pools[u.pool].combat
const tag = (ctx, u) => stat(ctx, u).tags[0]
const tacticMod = (army, u) => tacticStats(tacticOf(army, detachmentOf(u)))                          // each Contingent fights under its detachment's tactic
const terrainMod = (ctx, terrain, u) => ctx.ruleset.terrain[terrain]?.combat?.[u.pool] ?? 1
const supplyMod = u => 0.5 + 0.5 * (u.supply ?? 1)
export function power(ctx, u, army, terrain, kind) {
  const s = stat(ctx, u), base = kind === 'ranged' ? s.rangedAtk : s.meleeAtk
  return base * u.n * terrainMod(ctx, terrain, u) * u.cohesion * supplyMod(u) * tacticMod(army, u).atk * stanceStats(u.stance).atk * estateMod(ctx, u).atk * ammoMult(ctx, u) }
const defence = (ctx, u, army) => Math.max(0.1, stat(ctx, u).meleeDef * tacticMod(army, u).def * stanceStats(u.stance).def * estateMod(ctx, u).def)
function hit(ctx, u, dmg, army, log, src = null, kind = 'melee') {                                // casualties: Killed (permanent, from the origin cell) / Wounded (return after a delay)
  const loss = Math.min(u.n, dmg * ctx.T('war.casualty.rate') / defence(ctx, u, army) * (1 - armorMitigation(ctx, u, src, kind))); if (loss <= 0) return 0
  return casualties(ctx, u, loss, log) }
/** Removes `loss` men from a unit and books it against the origin cell. */
export function casualties(ctx, u, loss, log = []) {
  u.n -= loss; const killed = loss * (1 - ctx.T('war.wounded.share')), wounded = loss - killed
  if (wounded > 0) (u.wounded ??= []).push({ n: wounded, returnTurn: ctx.state.meta.turn + ctx.T('war.wounded.delay') })
  const cell = ctx.state.polity.cells[u.originCell]
  if (cell) { cell.labour[u.pool] = Math.max(0, (cell.labour[u.pool] ?? 0) - killed); cell.labourCommitted[u.pool] = Math.max(0, (cell.labourCommitted[u.pool] ?? 0) - loss)
    cell.population = Math.max(1, cell.population - killed); cell.warHarm = (cell.warHarm ?? 0) + ctx.T('war.harm.k') * loss / Math.max(1, cell.population) }
  log.push({ cell: u.originCell, killed, wounded }); return loss }
/** A attacks D at `province`. Returns {winner:'A'|'D', score:{A,D}, log, missed:{A,D}, rounds} and mutates units (n, cohesion, wounded).
 *  `rounds` is the Battle Report trace (kb Battle Report): side A = attacker, side B = defender; see `battleReport`.
 *  Detachments stopped by the spread gate (positions.js) miss the battle: no damage dealt or taken, no part in the rout; `missed` lists their unit ids. */
export function fight(ctx, A, D, province) {
  const terrain = ctx.state.world.provinces[province].terrain, U = ctx.state.war.units, log = []
  const missed = { A: [], D: [] }
  const line = (army, side) => { const engaged = engagedDetachments(ctx, army)
    return army.units.map(id => U[id]).filter(u => u.n > 0 && (engaged.includes(detachmentOf(u)) || !missed[side].push(u.id))).sort((x, y) => y.n - x.n || (x.id < y.id ? -1 : 1)) }
  const la = line(A, 'A'), ld = line(D, 'D')
  const pairs = Math.min(la.length, ld.length); if (!pairs) return { winner: la.length ? 'A' : 'D', score: {}, log, missed, rounds: [] }
  let charging = chargePlan(ctx, A, la, D, ld); if (!charging.size && !la.some(u => tag(ctx, u) === 'mounted')) charging = chargePlan(ctx, D, ld, A, la)
  const charge = u => (charging.has(u.id) ? 1 + tk(ctx, 'war.k.charge') * stat(ctx, u).speed * stanceStats(u.stance).charge : 1)
  const flank = (base, u) => 1 + (base - 1) * stanceStats(u.stance).flank
  const flankA = 1 + ctx.T('war.flank') * Math.min(1, (la.length - pairs) / pairs), flankD = 1 + ctx.T('war.flank') * Math.min(1, (ld.length - pairs) / pairs)
  const inter = (x, y) => ctx.ruleset.war.interaction[tag(ctx, x)]?.[tag(ctx, y)] ?? 1
  const main = us => Object.entries(us.reduce((m, u) => ({ ...m, [u.stance ?? 'balanced']: (m[u.stance ?? 'balanced'] ?? 0) + u.n }), {})).sort((x, y) => y[1] - x[1])[0]?.[0] ?? 'balanced'
  const round = (step, actions, casualties_A = 0, casualties_B = 0) => ({ step, actions, stance_A: main(la), stance_B: main(ld), matchup_A: 'neutral', matchup_B: 'neutral', casualties_A, casualties_B })
  const skirmish = round('skirmish', 'ranged exchange'), melee = round('melee', 'paired duels'), edge = { A: 0, B: 0 }
  for (let i = 0; i < pairs; i++) {
    const a = la[i], d = ld[i], ranged = u => ['ranged', 'ritual'].includes(tag(ctx, u))
    // 1. skirmish: ranged vs ranged full effect, ranged vs melee-tagged = harassment
    const harass = u => (ranged(u) ? 1 : ctx.ruleset.war.harassVsMelee)
    const sa = power(ctx, a, A, terrain, 'ranged') * flank(flankA, a) * harass(d), sd = power(ctx, d, D, terrain, 'ranged') * flank(flankD, d) * harass(a)
    skirmish.casualties_B += hit(ctx, d, sa, D, log, a, 'ranged'); skirmish.casualties_A += hit(ctx, a, sd, A, log, d, 'ranged')
    edge.A += (inter(a, d) - 1) * a.n; edge.B += (inter(d, a) - 1) * d.n
    // 2. melee (charge/reach interaction table)
    const ma = power(ctx, a, A, terrain, 'melee') * flank(flankA, a) * inter(a, d) * charge(a), md = power(ctx, d, D, terrain, 'melee') * flank(flankD, d) * inter(d, a) * charge(d)
    melee.casualties_B += hit(ctx, d, ma, D, log, a, 'melee'); melee.casualties_A += hit(ctx, a, md, A, log, d, 'melee') }
  melee.matchup_A = matchup(edge.A); melee.matchup_B = matchup(edge.B)
  // 3. rout
  const score = { A: sum(la.map(u => u.n * u.cohesion)), D: sum(ld.map(u => u.n * u.cohesion)) }, winner = score.A > score.D ? 'A' : 'D'
  const [W, L, lw, ll] = winner === 'A' ? [A, D, la, ld] : [D, A, ld, la]
  for (const u of lw) u.cohesion = clamp(u.cohesion + ctx.T('war.cohesion.win'), 0, 1); for (const u of ll) u.cohesion = clamp(u.cohesion - ctx.T('war.cohesion.loss') * stanceStats(u.stance).cohesionLoss, 0, 1)
  const agg = sum(ll.map(u => u.cohesion)) / (ll.length || 1)
  const rout = round('rout', agg < ctx.T('war.rout.threshold') ? 'clean break, pursuit' : 'orderly withdrawal'), ran = winner === 'A' ? 'casualties_B' : 'casualties_A'
  // Rearguard: a present one keeps the broken force in order; with none at all, a much larger winner encircles it
  const covered = ll.some(u => detachmentOf(u) === 'rearguard'), men = us => sum(us.map(u => u.n))
  if (!covered && troopsIn(ctx, L, 'rearguard') === 0 && men(lw) >= tk(ctx, 'war.encircle.ratio') * men(ll)) { rout.actions = 'encircled'
    for (const u of ll) rout[ran] += hit(ctx, u, u.n * tk(ctx, 'war.encircle.casualty'), L, log) }
  if (agg < ctx.T('war.rout.threshold')) { const speedRatio = Math.max(...lw.map(u => stat(ctx, u).speed * estateMod(ctx, u).pursuit)) / Math.max(...ll.map(u => stat(ctx, u).speed)) * (covered ? tk(ctx, 'war.rearguard.pursuit') : 1)
    for (const u of ll) rout[ran] += hit(ctx, u, u.n * ctx.T('war.pursuit') * speedRatio, L, log) }              // clean break: pursuit casualties scale with speed
  return { winner, score, log, missed, rout: agg < ctx.T('war.rout.threshold'), rounds: [skirmish, melee, rout] } }
/** Troop-weighted interaction edge of a side over its pairs -> the report's matchup word. */
const matchup = edge => (edge > 1e-9 ? 'good_counter' : edge < -1e-9 ? 'bad_counter' : 'neutral')
/** The BattleReport of one fight (kb war__kb.md: Battle Report). A derived trace in the turn result: not stored, writes nothing to War Score. */
export function battleReport(r, A, D, province, turn) {
  const total = k => r.rounds.reduce((s, x) => s + x[k], 0)
  return { battle: { province, turn, sides: { A: A.owner, B: D.owner } }, winner: r.winner === 'A' ? 'A' : 'B', rounds: r.rounds, total_casualties_A: total('casualties_A'), total_casualties_B: total('casualties_B') } }
