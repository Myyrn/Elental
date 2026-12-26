// client/engineClient.js — async API, main-thread implementation (a Worker can implement the same interface later).
import { makeCtx, gate, validate, writeLog } from '../engine/engine.js'
import { preview, preflight, listActions } from '../engine/preview.js'
import { makeSnapshot, readSnapshot } from './saveGames.js'
import { createModules, createRegistry } from '../modules/index.js'
import { buildState } from '../data/loaders/buildState.js'
import { effectiveRuleset } from '../data/loaders/readPackage.js'
import * as D from '../modules/economics/derive.js'
import { cloneState } from '../kernel/clone.js'
import { debugDeclareWar } from './debugWar.js'
import { TurnStream } from './turnStream.js'
import { runTurn, summarize } from './turnJob.js'
import { Precompute } from './precompute.js'
import { readouts } from './readouts.js'
import { adminReadouts } from './readoutsAdmin.js'
import { diplomacyReadouts } from './readoutsDiplomacy.js'
import { playerStatus, switchPlayer, observeOnly } from '../modules/countries/lifecycle.js'
const AHEAD_DELAY = 1500, AHEAD_MAX = 10, READOUTS = { ...readouts, ...adminReadouts, ...diplomacyReadouts }
export class EngineClient {
  constructor() { this.modules = createModules(); this.registry = createRegistry(); this.orders = []; this.history = []; this.background = null; this.resolving = false; this.spawn = null; this.ahead = null; this.aheadTurns = 0; this.aheadTimer = null; this.halt = null }
  async init(pkg, baseRuleset) { this.stale(); this.version = 0; this.ruleset = effectiveRuleset(baseRuleset, pkg.overrides); this.state = buildState(pkg, this.ruleset); this.seq = 0; this.orders = []; this.history = []; this._view = null; this.prepare(); return this.snapshotMeta() }
  /** Compute turns in a background worker: ahead of End Turn, and without freezing the page. `spawn()` returns a module Worker running client/turnWorker.js.
   *  Without it (Node, tests) turns resolve on this thread, with the same result. */
  enablePrecompute(spawn, options) { this.spawn = spawn; this.background = new Precompute(spawn, options); this.prepare() }
  /** Also compute a run of `n` turns ahead while the player is idle (a second worker); 0 or 1 = off. Needs `enablePrecompute`. */
  setRunAhead(n, delay = AHEAD_DELAY) { this.aheadTurns = n > 1 ? Math.min(n, AHEAD_MAX) : 0; this.aheadDelay = delay; this.prepare() }
  /** The state has changed (or is about to): every prepared result is void. */
  stale() { this.background?.invalidate(); this.dropAhead() }
  dropAhead() { clearTimeout(this.aheadTimer); this.ahead?.close(); this.ahead = null }
  scheduleAhead() { clearTimeout(this.aheadTimer)
    const key = JSON.stringify(this.orders)
    if (this.ahead && (this.ahead.key !== key || this.ahead.turns !== this.aheadTurns)) this.dropAhead()
    if (!this.spawn || this.background?.broken || !this.aheadTurns || this.ahead) return
    this.aheadTimer = setTimeout(() => { this.ahead = this.stream(this.aheadTurns, this.background?.ai) }, this.aheadDelay) }
  stream(turns, ai) { return new TurnStream(this.spawn, JSON.stringify(this.orders), { state: this.state, ruleset: this.ruleset, orders: this.orders, autopilot: true, turns, ...(ai ? { ai } : {}) }) }
  turnRequest(autopilot = false) { return { state: this.state, ruleset: this.ruleset, orders: this.orders, ...(autopilot ? { autopilot } : {}) } }
  prepare() { if (this.state && !this.resolving) { this.background?.schedule(() => this.turnRequest()); this.scheduleAhead() } }
  /** Orders and the state may not change while a turn is being resolved. */
  guard() { if (this.resolving) throw new Error('the turn is being resolved') }
  snapshotMeta() { return { turn: this.state.meta.turn, player: this.state.player } }
  /** A cached read-only ctx: one clone per state version (init / end of turn), so many UI queries in a render share derive memoisation. */
  viewCtx() { if (!this._view || this._viewTurn !== this.version) { this._view = this.ctx(); this._viewTurn = this.version } return this._view }
  ctx() { return makeCtx(cloneState(this.state), this.ruleset, { modules: this.modules, registry: this.registry, start: this.state }) }
  orderFrom(order) { return { id: `o${this.state.meta.turn}.${this.seq++}`, ...order } }
  /** A dial takes effect the moment it is set; every other act waits in the queue for End Turn. Returns the queue length. */
  async submit(order) { this.guard(); const a = this.orderFrom(order); if (!this.applyDial(a)) this.orders.push(a); this.prepare(); return this.orders.length }
  /** false = not a dial, invalid, or gated and refused: it stays in the queue, so the turn report names the reason. */
  applyDial(a) {
    const t = this.registry.get(a.type); if (t.class !== 'dial') return false
    const state = cloneState(this.state), ctx = makeCtx(state, this.ruleset, { modules: this.modules, registry: this.registry, start: this.state })
    if (!validate(ctx, a).ok || gate(ctx, a).blocked || (t.costs?.(ctx, a) ?? []).length) return false
    const loads = typeof t.axisShift === 'function' ? t.axisShift(ctx, a) : t.axisLoads
    for (const m of ctx.modules) m.onAct?.(ctx, a, t)
    t.apply(ctx, a); writeLog(ctx, a, t, loads)
    this.state = state; this.version = (this.version ?? 0) + 1; this._view = null; this.stale(); return true }
  /** DEBUG ONLY (client/debugWar.js): takes effect at once, outside the order queue. */
  async debugDeclareWar(targets) { this.guard()
    const state = cloneState(this.state), ctx = makeCtx(state, this.ruleset, { modules: this.modules, registry: this.registry, start: this.state })
    const out = debugDeclareWar(ctx, targets)
    if (out.declared.length) { this.state = state; this.version = (this.version ?? 0) + 1; this._view = null; this.stale(); this.prepare() }
    return out }
  async setOrders(orders) { this.guard(); this.orders = orders.map(o => this.orderFrom(o)); this.prepare(); return this.orders.length }
  async getOrders() { return structuredClone(this.orders) }
  async clearOrders() { this.guard(); this.orders = []; this.prepare() }
  async removeOrder(id) { this.guard(); this.orders = this.orders.filter(o => o.id !== id); this.prepare() }
  async endTurn({ autopilot = false } = {}) { this.guard(); this.resolving = true
    try { const r = await this.resolve(autopilot); this.stale(); this.state = r.state; this.orders = []
      this.version++; this.history.push(this.summary()); return { report: r.report, turn: this.state.meta.turn } }
    finally { this.resolving = false; this.prepare() } }
  /** The prepared background result when there is one; otherwise, or if the worker fails, the turn is resolved here. */
  async resolve(autopilot) {
    if (this.background) { try { return await this.background.run(this.turnRequest(autopilot)) } catch (e) { console.warn('background turn failed, resolving on the page', e); this.background.invalidate() } }
    return runTurn(this.turnRequest(autopilot), { modules: this.modules, registry: this.registry }) }
  /** Several turns in a row: the player's Country is run by the AI meanwhile (`autopilot`). In a browser a worker resolves them one after another and hands each over,
   *  starting from what was computed ahead. `onTurn(report, turn)` is awaited after each turn; returning true ends the run there, and so does `stop()`. */
  async runTurns(n, { onTurn } = {}) {
    this.guard(); this.resolving = true
    let stream = null, taken = 0, stopped = false, broken = !this.spawn || this.background?.broken
    const ai = this.background?.ai
    if (this.ahead?.key === JSON.stringify(this.orders)) { stream = this.ahead; this.ahead = null }
    this.halt = () => { stopped = true; stream?.close() }
    try {
      this.background?.invalidate(); this.dropAhead()
      for (let i = 0; i < n && !stopped; i++) {
        let r = null
        if (!broken) { try {
          if (!stream || taken >= stream.turns) { stream?.close(); stream = this.stream(n - i, i === 0 ? ai : undefined); taken = 0 }
          r = await stream.turn(taken++) } catch (e) { console.warn('background turns failed, resolving on the page', e); broken = true } }
        if (stopped) break
        if (!r) { const t = runTurn(this.turnRequest(true), { modules: this.modules, registry: this.registry }); r = { state: t.state, report: t.report } }
        this.state = r.state; this.orders = []; this.version++; this.history.push(r.summary ?? this.summary())
        if (await onTurn?.(r.report, this.state.meta.turn) === true) break
        await new Promise(resolve => setTimeout(resolve)) }      // turns computed ahead arrive at once: let the page paint and take a Stop
    } finally { stream?.close(); this.halt = null; this.resolving = false; this.prepare() }
    return this.snapshotMeta() }
  /** Ends a running `runTurns` at the last turn handed over; the turn being computed is discarded. */
  stop() { this.halt?.() }
  /** Dry run of the queued (or given) orders for one Country, the player's by default. Nothing is changed. */
  async preview(orders = this.orders, viewer = this.state.player) { return preview(this.state, this.ruleset, orders, viewer, { modules: this.modules, registry: this.registry }) }
  async preflight(viewer = this.state.player) { return preflight(this.state, this.ruleset, this.orders, viewer, { modules: this.modules, registry: this.registry }) }
  async listActions(actor = { kind: 'government', country: this.state.player }) { return listActions(this.viewCtx(), actor) }
  /** A plain-JSON snapshot; storage is the caller's (client/saveGames.js). */
  async switchPlayer(country) { this.guard(); const r = switchPlayer(this.state, country); if (r.ok) { this.orders = []; this.version++; this._view = null; this.stale(); this.prepare() } return r }
  async observe() { this.guard(); const r = observeOnly(this.state); this.orders = []; this.version++; this._view = null; this.stale(); this.prepare(); return r }
  async save() { return makeSnapshot(this) }
  async load(snapshot) { this.guard(); this.stale(); Object.assign(this, readSnapshot(snapshot)); this.version = (this.version ?? 0) + 1; this._view = null; this.prepare(); return this.snapshotMeta() }
  async rawObject(path = '') { return structuredClone(path.split('.').filter(Boolean).reduce((o, k) => o?.[k], this.state)) }
  summary() { return summarize(this.state, this.ruleset, { modules: this.modules, registry: this.registry }) }
  async query(name, args = {}) {      // no query copies the state by itself: the ones needing a ctx share the read-only one of this state version
    if (name === 'cells') { const ctx = this.viewCtx(); return Object.values(this.state.polity.cells).filter(c => !args.country || ctx.derive.worldmap.regionOwner(c.region) === args.country).map(c => ({ key: c.key, population: Math.round(c.population), wealth: Math.round(c.wealth),
      freeShock: Math.floor((c.labour['Shock Infantry'] ?? 0) - (c.labourCommitted['Shock Infantry'] ?? 0)), satisfaction: c.satisfaction, grievance: c.grievance, compliance: ctx.derive.polity.compliance(c.key), rung: Math.max(0, ...Object.entries(this.state.polity.rung).filter(([k]) => k.startsWith(c.key + '|')).map(([, v]) => v)) })) }
    if (name === 'zones') { const zs = D.zones(this.viewCtx()); return Object.entries(zs).map(([hub, ps]) => ({ hub, provinces: ps.length, owner: this.state.world.provinces[hub].owner })) }
    if (name === 'map') return { grid: this.state.world.grid, hexes: this.state.world.hexes, provinces: this.state.world.provinces, regions: this.state.world.regionSnapshot.assignment, countries: this.state.countries, edges: this.state.world.edges, capitals: Object.values(this.state.world.regions ?? {}).map(r => r.capital).filter(Boolean), occupations: this.state.war.occupations, sieges: this.state.war.sieges ?? {} }
    if (name === 'armies') return Object.values(this.state.war.armies).map(a => ({ id: a.id, owner: a.owner, position: a.position, destination: a.destination, tactic: a.tactic, men: Math.round(a.units.reduce((s, u) => s + this.state.war.units[u].n, 0)), cohesion: +(a.units.reduce((s, u) => s + this.state.war.units[u].cohesion, 0) / a.units.length).toFixed(2), supply: +(a.units.reduce((s, u) => s + this.state.war.units[u].supply, 0) / a.units.length).toFixed(2) }))
    if (name === 'wars') return structuredClone(this.state.war.wars).map(w => ({ ...w, occupations: Object.keys(this.state.war.occupations).length }))
    if (name === 'diplomacy') return structuredClone(this.state.diplomacy)
    if (name === 'blocs') return structuredClone(this.state.war.blocs ?? {})
    if (name === 'occupations') return structuredClone(this.state.war.occupations)
    if (name === 'government') return structuredClone(this.state.admin.governments[args.country])
    if (name === 'law') return structuredClone(this.state.polity.law[args.country])
    if (name === 'playerStatus') return JSON.parse(JSON.stringify(playerStatus(this.viewCtx())))
    if (name === 'history') return this.history
    if (READOUTS[name]) return JSON.parse(JSON.stringify(READOUTS[name](this, this.viewCtx(), args) ?? null))      // plain JSON by construction (UI Rule 4: nothing live leaks out)
    throw new Error(`unknown query ${name}`) }
}
