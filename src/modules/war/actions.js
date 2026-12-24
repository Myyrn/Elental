// war/actions.js — fieldUnits, orderMove, setTactic, declareWar, proposePeace (+ handlers in module.js)
import { DETACHMENTS } from './positions.js'
import { findPath } from './graph.js'
import { atWar, armyStrength, logScore } from './step.js'
import { regionStock, takeRegionStock } from './stock.js'
import { isFieldable, needsWeapons } from './pools.js'
import { registerInternalActions } from './internal.js'
import { registerMobilizationActions } from './mobilization.js'
import { armorParamOk, registerArmorActions } from './armor.js'
import { registerTemplateActions, getTemplate, autoSort } from './templates.js'
import { registerFormationActions } from './formation.js'
import { registerSiegeActions } from './forts.js'
import { registerPlanActions } from './plans.js'
import { TACTIC_IDS, STANCES } from './tactics.js'
import { grantCB, addReputation, closeness } from '../diplomacy/readouts.js'
const sum = a => a.reduce((s, x) => s + x, 0)
const cell = (ctx, k) => ctx.state.polity.cells[k], ownerOfCell = (ctx, k) => ctx.derive.worldmap.regionOwner(cell(ctx, k).region)
const myArmy = (ctx, a) => { const ar = ctx.state.war.armies[a.params.armyId]; return ar && ar.owner === a.actor.country ? ar : null }

export function registerWarActions(reg) {
  registerInternalActions(reg)
  registerMobilizationActions(reg)
  registerArmorActions(reg)
  registerTemplateActions(reg)
  registerFormationActions(reg)
  registerSiegeActions(reg)
  registerPlanActions(reg)
  reg.register({ id: 'setStance', module: 'war', class: 'dial', gateDomain: () => null, defaultVisibility: 'covert', costs: () => [],          // AI-War only (kb: the player's stances are automatic)
    validate: (ctx, a) => (!ctx.state.countries[a.actor.country]?.isPlayer && ctx.state.war.armies[a.params?.armyId]?.owner === a.actor.country && STANCES[a.params.stance] && DETACHMENTS.includes(a.params.detachment) ? { ok: true } : { ok: false, reasons: ['bad stance order'] }),
    apply: (ctx, a) => { const ar = ctx.state.war.armies[a.params.armyId]; if (!ar) return
      for (const id of ar.units) { const u = ctx.state.war.units[id]; if ((u.detachment ?? 'center') === a.params.detachment) u.stance = a.params.stance } } })
  reg.register({ id: 'fieldUnits', module: 'war', class: 'commitment', gateDomain: () => 'retinue', defaultVisibility: 'public', costs: () => [],
    validate: (ctx, a) => { const c = cell(ctx, a.params.originCell), comp = a.params.composition ?? {}; if (!c || ownerOfCell(ctx, c.key) !== a.actor.country) return { ok: false, reasons: ['origin cell must belong to the Country'] }
      for (const [pool, n] of Object.entries(comp)) { if (!isFieldable(ctx.ruleset.pools[pool])) return { ok: false, reasons: [`${pool} is not an army pool`] }
        if ((c.labour[pool] ?? 0) - (c.labourCommitted[pool] ?? 0) < n) return { ok: false, reasons: [`not enough ${pool} labour`] } }
      if (a.params.at && !ctx.derive.worldmap.regionProvinces(c.region).includes(a.params.at)) return { ok: false, reasons: ['muster point must lie in the origin Region'] }
      if (!armorParamOk(a.params.armor)) return { ok: false, reasons: ['armor must be a number in [0, 1]'] }
      if (a.params.templateId !== undefined && !getTemplate(ctx, a.actor.country, a.params.templateId)) return { ok: false, reasons: ['unknown template'] }
      const men = sum(Object.values(comp)); if (!(men > 0)) return { ok: false, reasons: ['empty composition'] }
      const cap = ctx.derive.diplomacy?.militaryCap(a.actor.country) ?? Infinity            // MilitaryCap axis: ceiling on the Country's fielded men
      if (cap < Infinity && men + sum(Object.values(ctx.state.war.armies).filter(x => x.owner === a.actor.country).map(x => sum(x.units.map(id => ctx.state.war.units[id].n)))) > cap) return { ok: false, reasons: ['MilitaryCap axis: ceiling reached'] }
      if (regionStock(ctx, c.region, 'Cold Weapons') < sum(Object.entries(comp).filter(([p]) => needsWeapons(ctx.ruleset.pools[p])).map(([, n]) => n)) * ctx.T('war.field.goodsPerMan')) return { ok: false, reasons: ['not enough Cold Weapons in the recruiting Region'] }
      return { ok: true } },
    impact: () => ({ cost: 0.05, relief: 0 }),
    apply: (ctx, a) => { const c = cell(ctx, a.params.originCell), men = sum(Object.values(a.params.composition)); takeRegionStock(ctx, c.region, 'Cold Weapons', sum(Object.entries(a.params.composition).filter(([p]) => needsWeapons(ctx.ruleset.pools[p])).map(([, n]) => n)) * ctx.T('war.field.goodsPerMan'))
      const start = a.params.at ?? ctx.derive.worldmap.regionProvinces(c.region).sort((x, y) => ctx.derive.worldmap.presence(y, c.nation) - ctx.derive.worldmap.presence(x, c.nation))[0], id = ctx.nextId('a'), units = []
      for (const [pool, n] of Object.entries(a.params.composition)) { const uid = ctx.nextId('u'); c.labourCommitted[pool] = (c.labourCommitted[pool] ?? 0) + n
        ctx.state.war.units[uid] = { id: uid, army: id, originCell: c.key, pool, n, mustered: n, armorInvested: a.params.armor ?? 0, cohesion: 0.7, supply: 1, wounded: [] }; units.push(uid) }
      ctx.state.war.armies[id] = { id, owner: a.actor.country, units, position: start, prev: start, destination: null, path: [], tactic: 'balanced', stance: 'hold', traits: [] }
      if (a.params.templateId !== undefined) autoSort(ctx, ctx.state.war.armies[id], getTemplate(ctx, a.actor.country, a.params.templateId)) } })
  reg.register({ id: 'orderMove', module: 'war', class: 'dial', gateDomain: () => null, defaultVisibility: 'public', costs: () => [],
    validate: (ctx, a) => { const ar = myArmy(ctx, a); if (!ar) return { ok: false, reasons: ['not your army'] }; const path = findPath(ctx, ar.position, a.params.to, ar); return path ? { ok: true } : { ok: false, reasons: ['no passable route'] } },
    apply: (ctx, a) => { const ar = myArmy(ctx, a); if (!ar) return                        // merged away earlier in this resolution
      delete ar.merge
      if (ctx.state.countries[a.actor.country]?.isPlayer) ar.manual = true              // a manual order comes before the army's Battle Plan
      const heading = ar.rerouteFrom ?? ar.path?.[0]; ar.destination = a.params.to; ar.path = findPath(ctx, ar.position, a.params.to, ar) ?? []
      if (heading !== undefined && ar.path[0] !== heading) ar.rerouteFrom = heading; else delete ar.rerouteFrom } })      // a changed next step costs this turn's movement (step.js)
  reg.register({ id: 'setTactic', module: 'war', class: 'dial', gateDomain: () => null, defaultVisibility: 'public', costs: () => [],
    validate: (ctx, a) => (myArmy(ctx, a) && TACTIC_IDS.includes(a.params.tactic) && (a.params.detachment === undefined || DETACHMENTS.includes(a.params.detachment)) ? { ok: true } : { ok: false, reasons: ['bad army, detachment or tactic'] }),
    apply: (ctx, a) => { const ar = myArmy(ctx, a), { tactic, detachment } = a.params; if (!ar) return
      if (detachment === undefined) { ar.tactic = tactic; delete ar.tactics } else ar.tactics = { ...ar.tactics, [detachment]: tactic } } })
  reg.register({ id: 'declareWar', module: 'war', class: 'event', gateDomain: () => 'war', defaultVisibility: 'public', costs: () => [], axisLoads: { ruthlessness_restraint: 1 },
    validate: (ctx, a) => (a.params?.target && a.params.target !== a.actor.country && ctx.state.countries[a.params.target] && !ctx.state.war.wars.some(w => !w.ended && [w.a, w.b].includes(a.actor.country) && [w.a, w.b].includes(a.params.target)) ? (ctx.derive.diplomacy?.warForbidden(a.actor.country, a.params.target) ? { ok: false, reasons: ['a treaty forbids this war (denounce it first)'] } : { ok: true }) : { ok: false, reasons: ['invalid target or already at war'] }),
    impact: (ctx, a, key) => ({ cost: 0.3 * Math.min(1, (cell(ctx, key).warHarm ?? 0) + 0.3), relief: 0 }),     // war is costly; exhaustion makes it costlier (same stance function as continuing)
    apply: (ctx, a) => { const id = ctx.nextId('w'); ctx.state.war.wars.push({ id, a: a.actor.country, b: a.params.target, active: false, startedTurn: ctx.state.meta.turn, goals: a.params.goals ?? [] })
      ctx.schedule({ dueTurnOffset: 0, dueStep: 7, kind: 'war.declared', payload: { war: id } }); ctx.schedule({ dueTurnOffset: 0, dueStep: 7, kind: 'diplomacy.warDeclared', payload: { war: id } }); ctx.schedule({ dueTurnOffset: 1, dueStep: 4, kind: 'war.hostilitiesBegin', payload: { war: id } }) } })
  // Unilateral Annexation (kb Occupation): an occupied province becomes the occupier's. The former owner gets a Sovereignty CB; every third Country without an Alliance with the annexer
  // ("pre-agreed") marks its reputation, more the closer it is to the victim.
  reg.register({ id: 'annexProvince', module: 'war', class: 'event', gateDomain: () => 'war', defaultVisibility: 'public', costs: () => [], axisLoads: { ruthlessness_restraint: 1 },
    validate: (ctx, a) => { const p = a.params?.province, prov = ctx.state.world.provinces[p], me = a.actor.country
      if (a.actor.kind !== 'government' || !prov) return { ok: false, reasons: ['name a province'] }
      if (ctx.state.war.occupations[p]?.occupier !== me) return { ok: false, reasons: ['only a province you occupy'] }
      return prov.owner && prov.owner !== me && ctx.state.countries[prov.owner] ? { ok: true } : { ok: false, reasons: ['it must belong to another Country'] } },
    apply: (ctx, a) => { const p = a.params.province, prov = ctx.state.world.provinces[p], me = a.actor.country, victim = prov.owner
      if (ctx.state.war.occupations[p]?.occupier !== me || victim === me) return
      prov.owner = me; delete ctx.state.war.occupations[p]; delete ctx.state.war.sieges[p]                      // Regions re-derive at step 8
      grantCB(ctx, victim, me, 'Sovereignty', 'annexation', ctx.ruleset.tuning?.['cb.mag.default']?.value ?? 1)
      const k = ctx.ruleset.tuning?.['annex.reputation']?.value ?? 0.2, agreed = o => (ctx.state.diplomacy.treaties ?? []).some(t => t.status === 'active' && t.kind === 'Alliance' && t.parties?.includes(o) && t.parties.includes(me))
      for (const o of Object.keys(ctx.state.countries).sort()) if (o !== me && o !== victim && !agreed(o)) addReputation(ctx, o, me, -k * (0.5 + closeness(ctx, o, victim)), 'annexation') } })
  reg.register({ id: 'proposePeace', module: 'war', class: 'event', gateDomain: () => 'war', defaultVisibility: 'public', costs: () => [],
    // Ending a war relieves the cells; in an internal war the Veto holders also judge the law conceded and the land that leaves.
    impact: (ctx, a, key) => { const w = ctx.state.war.wars.find(x => x.id === a.params?.war), base = { cost: 0, relief: 0.2 }; if (!w?.internal) return base
      const i = ctx.derive.war.internalPeaceImpact(w.id, a.params.terms ?? {}, key, ctx.ruleset.tuning?.['neg.peace.cede']?.value ?? 0.3); return { cost: i.cost, relief: Math.min(1, base.relief + i.relief) } },
    validate: (ctx, a) => (ctx.state.war.wars.some(w => w.id === a.params?.war && w.active && !w.ended && [w.a, w.b].includes(a.actor.country)) ? { ok: true } : { ok: false, reasons: ['no such active war'] }),
    apply: (ctx, a) => ctx.schedule({ dueTurnOffset: 0, dueStep: 7, kind: 'war.peaceResolve', payload: { war: a.params.war, proposer: a.actor.country, terms: a.params.terms ?? { cede: [] } } }) })
}
