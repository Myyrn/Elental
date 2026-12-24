// client/turnJob.js — one turn as a pure job, shared by the main thread and the background worker (client/turnWorker.js). No DOM.
import { resolveTurn, makeCtx } from '../engine/engine.js'
import { createModules, createRegistry } from '../modules/index.js'
import { aiOrders, autopilotOrders } from '../modules/ai/index.js'

export const makeDeps = () => ({ modules: createModules(), registry: createRegistry() })
/** AI orders depend only on the start-of-turn state (never on the player's queue), so they can be computed once and reused. */
export const planAi = (state, ruleset, { modules, registry }) => aiOrders(makeCtx(structuredClone(state), ruleset, { modules, registry, start: state }))
/** Resolve the turn. `ai` = orders already planned for this same state; `onAi` receives a fresh plan before resolution touches it. */
export function runTurn({ state, ruleset, orders, ai, autopilot }, deps, onAi) {
  const r = resolveTurn(state, ruleset, orders, { ...deps, aiOrders: () => { const others = () => { if (ai) return ai; const plan = planAi(state, ruleset, deps); onAi?.(plan); return plan }
    return autopilot ? [...others(), ...autopilotOrders(makeCtx(structuredClone(state), ruleset, { ...deps, start: state }), orders)] : others() } })
  return { state: r.state, report: r.report } }
/** The worker's message handler: `{id, job}` in; `{id, ai}` (early, when newly planned) and then `{id, result}` or `{id, error}` out. */
export function handleJob({ id, job }, post, deps) {
  try { post({ id, result: runTurn(job, deps, ai => post({ id, ai })) }) }
  catch (e) { post({ id, error: String(e?.stack ?? e) }) } }
