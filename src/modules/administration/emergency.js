// administration/emergency.js — Emergency Powers (kb administration__kb.md, Emergency Powers, settled 2026-11-02; consumer 5 of the slate's consumers, settled 2026-11-19).
// A STANDING commitment `declareEmergencyPowers {magnitude, addresses?}`: a temporary Control boost at Coordination and Observation expense. Its legitimacy cost is derived EVERY turn from the current circumstances,
// never from duration:   cost(turn) = magnitude × (1 − acceptance), acceptance = the entitlement-loss acceptance function (polity/behaviour.js: live crisis severity read from the Question state, the cell's own exposure,
// burden share, visible alternatives). The cost lands as the usual decaying Fairness modifier (`entitlementLoss`); the only time dependence is the decay of modifiers already applied.
// SPEC DECISIONS (placeholders, awaiting OK; the kb fixes the shape, not these forms): magnitude m is the RELATIVE Control boost (produced Control × (1 + m)); Coordination × (1 − min(1, m × coordK)); Observation likewise with obsK;
// one declaration per Country (declaring again replaces it); `addresses` = the needs the powers answer, default = every need with a live Question in the Country; the cost lands on every cell of the Country; not gated (its price is the legitimacy cost).
// The three tuning keys fall back to DEFAULTS until they are in the tuning file (a numbers-pass item).
import { parseCellKey } from '../../kernel/ids.js'
export const EMERGENCY = 'declareEmergencyPowers'
export const EMERGENCY_DEFAULTS = { 'emergency.maxMagnitude': 1, 'emergency.coordK': 0.5, 'emergency.obsK': 0.5 }
const TK = (ctx, k) => ctx.ruleset?.tuning?.[k]?.value ?? EMERGENCY_DEFAULTS[k]
const no = m => ({ ok: false, reasons: [m] })
const ownerOf = (ctx, key) => ctx.derive.worldmap.regionOwner(parseCellKey(key).region)

/** The Emergency Powers commitments of a Country (at most one by validation). */
export const emergencies = (ctx, country) => (ctx.state.commitments ?? []).filter(c => c.type === EMERGENCY && c.actor.kind === 'government' && c.actor.country === country)
/** Total magnitude in force, capped at emergency.maxMagnitude. */
export const emergencyMagnitude = (ctx, country) => Math.min(TK(ctx, 'emergency.maxMagnitude'), emergencies(ctx, country).reduce((s, c) => s + c.params.magnitude, 0))
/** Multipliers on the produced supplies: Control × (1 + m), Coordination × (1 − min(1, m coordK)), Observation × (1 − min(1, m obsK)). All 1 when no powers are declared. */
export function emergencyFactors(ctx, country) {
  const m = emergencyMagnitude(ctx, country)
  return { magnitude: m, control: 1 + m, coordination: 1 - Math.min(1, m * TK(ctx, 'emergency.coordK')), observation: 1 - Math.min(1, m * TK(ctx, 'emergency.obsK')) } }
const countryCells = (ctx, country) => Object.keys(ctx.state.polity.cells).filter(k => ownerOf(ctx, k) === country).sort()
/** The needs the powers answer: the declaration's own list, else every need with a live Question in the Country (sorted). */
export const addressesOf = (ctx, c) => c.params.addresses ?? [...new Set(ctx.derive.polity.questions().filter(q => ownerOf(ctx, q.cell) === c.actor.country).map(q => q.need))].sort()
/** The act the acceptance function is asked about, for one turn of one declaration. */
export const emergencyAct = (ctx, c, id) => ({ id, type: EMERGENCY, actor: c.actor, params: { magnitude: c.params.magnitude, addresses: addressesOf(ctx, c) } })

/** Each turn (step 6, before the slate): every cell of the Country takes the Fairness modifier magnitude × (1 − acceptance) (+ eps.modifier), exactly like a loss forced through Control. */
export function applyEmergencyCosts(ctx) {
  const turn = ctx.state.meta.turn; let any = false
  for (const country of Object.keys(ctx.state.admin?.governments ?? {})) for (const c of emergencies(ctx, country)) {
    ctx.module('polity').entitlementLoss(ctx, countryCells(ctx, country), emergencyAct(ctx, c, `emergency.${turn}.${c.id}`)); any = true }
  if (any) ctx.bump() }

/** Readout (derived, nothing stored): whether the powers are in force, the multipliers, the live crisis severity, the mean acceptance over the Country's cells and the mean legitimacy cost per turn. */
export function emergencyReadout(ctx, country) {
  const f = emergencyFactors(ctx, country), list = emergencies(ctx, country); if (!list.length) return { active: false, ...f }
  const c = list[0], act = emergencyAct(ctx, c, 'readout'), keys = countryCells(ctx, country), m = c.params.magnitude
  const acc = keys.map(k => ctx.derive.polity.acceptance(k, act, m)), mean = keys.length ? acc.reduce((s, x) => s + x, 0) / keys.length : 0
  return { active: true, id: c.id, since: c.since, addresses: act.params.addresses, ...f, severity: ctx.derive.polity.crisisSeverity(act.params.addresses, country), acceptance: mean, costPerTurn: m * (1 - mean) } }

export function registerEmergencyActions(reg) {
  reg.register({ id: EMERGENCY, module: 'administration', class: 'commitment', gateDomain: () => null, defaultVisibility: 'public', costs: () => [], axisLoads: {},
    impact: (ctx, a) => ({ cost: a.params?.magnitude ?? 0, relief: 0 }),                // what the acceptance function reads: every cell carries the same burden
    validate: (ctx, a) => {
      const m = a.params?.magnitude, addr = a.params?.addresses
      if (a.actor.kind !== 'government') return no('a Government order is required')
      if (!(typeof m === 'number' && m > 0)) return no('the magnitude must be above 0')
      if (m > TK(ctx, 'emergency.maxMagnitude')) return no('the magnitude is above the maximum')
      if (addr !== undefined && !(Array.isArray(addr) && addr.every(n => typeof n === 'string' && ctx.ruleset.needs?.[n]))) return no('addresses must be a list of known needs')
      return { ok: true } },
    apply: (ctx, a) => {
      ctx.state.commitments = ctx.state.commitments.filter(c => !(c.type === EMERGENCY && c.actor.kind === 'government' && c.actor.country === a.actor.country))               // declaring again replaces
      ctx.state.commitments.push({ id: a.id, actor: a.actor, type: EMERGENCY, claims: [], since: ctx.state.meta.turn, renew: true, params: { magnitude: a.params.magnitude, ...(a.params.addresses ? { addresses: [...a.params.addresses] } : {}) } }) },
    affectedCells: () => [] })
  reg.register({ id: 'liftEmergencyPowers', module: 'administration', class: 'event', gateDomain: () => null, defaultVisibility: 'public', costs: () => [], axisLoads: {},
    validate: (ctx, a) => (a.actor.kind === 'government' && emergencies(ctx, a.actor.country).length ? { ok: true } : no('no Emergency Powers of yours in force')),
    apply: (ctx, a) => { ctx.state.commitments = ctx.state.commitments.filter(c => !(c.type === EMERGENCY && c.actor.kind === 'government' && c.actor.country === a.actor.country)) } })
}
