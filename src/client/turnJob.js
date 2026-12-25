// client/turnJob.js — one turn as a pure job, shared by the main thread and the background worker (client/turnWorker.js). No DOM.
import { resolveTurn, makeCtx } from '../engine/engine.js'
import { createModules, createRegistry } from '../modules/index.js'
import { aiOrders, autopilotOrders } from '../modules/ai/index.js'
import { steady } from '../modules/economics/derive.js'
import { cloneState } from '../kernel/clone.js'

/** Planning changes no cells, provinces, owners or presence, so the economy lookups (hubs, zones, cells by Region) hold while it runs. */
const planned = (ctx, plan) => steady(ctx, () => plan(ctx))
export const makeDeps = () => ({ modules: createModules(), registry: createRegistry() })
/** AI orders depend only on the start-of-turn state (never on the player's queue), so they can be computed once and reused. */
export const planAi = (state, ruleset, { modules, registry }) => planned(makeCtx(cloneState(state), ruleset, { modules, registry, start: state }), aiOrders)
/** Resolve the turn. `ai` = orders already planned for this same state; `onAi` receives a fresh plan before resolution touches it. */
export function runTurn({ state, ruleset, orders, ai, autopilot }, deps, onAi) {
  const r = resolveTurn(state, ruleset, orders, { ...deps, aiOrders: () => { const others = () => { if (ai) return ai; const plan = planAi(state, ruleset, deps); onAi?.(plan); return plan }
    return autopilot ? [...others(), ...planned(makeCtx(cloneState(state), ruleset, { ...deps, start: state }), ctx => autopilotOrders(ctx, orders))] : others() } })
  return { state: r.state, report: r.report } }
const sum = a => a.reduce((s, x) => s + x, 0)
/** Per-Country figures of one state, kept in the history. Only reads, so the state is not copied. */
export function summarize(state, ruleset, { modules, registry }) {
  const ctx = makeCtx(state, ruleset, { modules, registry, start: state }), out = { turn: state.meta.turn, countries: {} }
  for (const cid of Object.keys(state.countries)) { const cs = Object.values(state.polity.cells).filter(c => ctx.derive.worldmap.regionOwner(c.region) === cid), pop = sum(cs.map(c => c.population)) || 1
    out.countries[cid] = { population: pop, ledger: state.admin.governments[cid].ledger, subsistence: sum(cs.map(c => c.satisfaction.subsistence * c.population)) / pop,
      grievance: sum(cs.map(c => (c.grievance.subsistence ?? 0) * c.population)) / pop, questions: ctx.derive.polity.factionQuestions().filter(q => q.country === cid).length } }
  return out }
/** `job.turns` turns in a row, each passed to `onTurn` as soon as it is done. The queued orders act in the first turn only. */
export function runTurns(job, deps, onTurn) {
  let { state, orders, ai } = job
  for (let i = 0; i < job.turns; i++) {
    const r = runTurn({ ...job, state, orders, ai }, deps)
    state = r.state; orders = []; ai = undefined
    onTurn({ state, report: r.report, summary: summarize(state, job.ruleset, deps) }) } }
/** The worker's message handler: `{id, job}` in. One turn: `{id, ai}` (early, when newly planned) and then `{id, result}`. A job with `turns`: one `{id, turn}` per turn.
 *  `{id, error}` on failure. */
export function handleJob({ id, job }, post, deps) {
  try { if (job.turns) runTurns(job, deps, turn => post({ id, turn })); else post({ id, result: runTurn(job, deps, ai => post({ id, ai })) }) }
  catch (e) { post({ id, error: String(e?.stack ?? e) }) } }
