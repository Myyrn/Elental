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
    ctx.bump() }
  checkPlayer(ctx) }

/** The player's Country is gone (dissolved, or merged away as the lesser): never a hard game over (kb Country Lifecycle rev 8, designer 2026-12-19). A `gameOver` notice is posted once (it names the
 *  cause and the two ways on) and `state.player` keeps naming the lost Country until the player chooses: `switchPlayer` to a living Country, or `observeOnly`. The game itself goes on. */
function checkPlayer(ctx) {
  const st = ctx.state, p = st.player; if (!p || !isDefunct(ctx, p)) return
  const cause = st.countries[p].mergedInto ? 'merged' : 'dissolved'
  if ((st.notices ??= []).some(n => n.kind === 'gameOver' && n.country === p)) return
  st.countries[p].isPlayer = false
  st.notices.push({ turn: st.meta.turn, kind: 'gameOver', country: p, cause, options: ['switch', 'observe'],
    text: cause === 'merged' ? `${st.countries[p].name ?? p} has been merged into ${st.countries[p].mergedInto}. Your Country no longer exists; choose another nation or keep watching.` : `${st.countries[p].name ?? p} holds no province and has dissolved. Your Country no longer exists; choose another nation or keep watching.` })
  ctx.bump() }
/** What the player may do now (derived): playing | lost (a notice is waiting for a choice) | observer; `options` = the living Countries one can switch to. */
export function playerStatus(ctx) {
  const st = ctx.state, p = st.player, alive = Object.keys(st.countries).filter(id => !isDefunct(ctx, id)).sort()
  const status = !p ? 'observer' : isDefunct(ctx, p) ? 'lost' : 'playing'
  return { player: p ?? null, status, notice: (st.notices ?? []).filter(n => n.kind === 'gameOver').at(-1) ?? null, options: status === 'playing' ? [] : alive.map(id => ({ id, name: st.countries[id].name ?? id })) } }
/** Take over another living Country (free, no turn cost; also allowed from `playing`). The old Country's AI resumes; the new one's stops. Returns {ok, reason?}. */
export function switchPlayer(state, country) {
  const c = state.countries?.[country]; if (!c || c.mergedInto || c.dissolved !== undefined) return { ok: false, reason: 'not a living Country' }
  for (const o of Object.values(state.countries)) o.isPlayer = false
  c.isPlayer = true; state.player = country; return { ok: true } }
/** Watch without playing: no Country is the player's, so the AI plays all of them. */
export function observeOnly(state) { for (const o of Object.values(state.countries)) o.isPlayer = false; state.player = null; return { ok: true } }
