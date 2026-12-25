// ui/views/plans.js — Military › Plans (ui__kb, Rule 44): make a Battle Plan and drag armies onto it. Every change is a queued order; the cards show the queued state.
import { h, card, badge } from '../dom.js'
import { renderAll } from '../app.js'
import { splitArmies } from '../split.js'
const OBJECTIVES = { defend: 'Defend Regions', defend_country: 'Defend the whole country', screen_plan: 'Screen another plan', capture_province: 'Capture a province', capture_region: 'Capture Regions', capture_country: 'Capture a whole country', eliminate: 'Eliminate armies' }
const MULTI = new Set(['defend', 'capture_region'])                  // these take several Regions
const SETTINGS = ['aggressive', 'balanced', 'cautious']
const PLAN_ORDERS = ['setBattlePlan', 'assignBattlePlan', 'deleteBattlePlan']

/** State plans with the queued plan orders applied on top. */
export function withQueued({ plans, armies }, orders) {
  const P = new Map(plans.map(p => [p.id, p])), A = new Map(armies.map(a => [a.id, { ...a }]))
  for (const o of orders.filter(o => PLAN_ORDERS.includes(o.type))) { const q = o.params
    if (o.type === 'setBattlePlan') P.set(q.planId, { id: q.planId, objective: q.objective, target: q.target, setting: q.setting, queued: P.get(q.planId)?.queued ?? !P.has(q.planId) })
    else if (o.type === 'deleteBattlePlan') { P.delete(q.planId); for (const a of A.values()) if (a.plan === q.planId) a.plan = null }
    else if (A.has(q.armyId)) A.get(q.armyId).plan = q.planId }
  return { plans: [...P.values()].sort((a, b) => a.id.localeCompare(b.id)), armies: [...A.values()] } }

export async function plansTab(app) {
  const me = app.me(), u = app.ui, orders = await app.q('orders'), map = await app.q('map'), world = await app.q('world', { country: me })
  const { plans, armies } = withQueued(await app.q('plans', { country: me }), orders)
  const submit = (type, params) => app.client.submit({ actor: { kind: 'government', country: me }, type, params })
  const drop = async match => { for (const o of orders) if (match(o)) await app.client.removeOrder(o.id) }
  const assign = async (armyId, planId) => { await drop(o => o.type === 'assignBattlePlan' && o.params.armyId === armyId); await submit('assignBattlePlan', { armyId, planId }); await renderAll() }
  const remove = async p => { await drop(o => (o.type === 'setBattlePlan' || o.type === 'assignBattlePlan') && o.params.planId === p.id); if (!p.queued) await submit('deleteBattlePlan', { planId: p.id }); await renderAll() }
  const save = async p => { await drop(o => o.type === 'setBattlePlan' && o.params.planId === p.id); await submit('setBattlePlan', { planId: p.id, objective: p.objective, target: p.target, setting: p.setting }); await renderAll() }
  const provinces = Object.keys(map.provinces), regions = [...new Set(provinces.filter(p => map.provinces[p].owner === me).map(p => map.regions[p]))].filter(Boolean).sort()
  const nameOf = id => world.others.find(o => o.id === id)?.name ?? app.pkg.countries.countries[id]?.name ?? id
  const allRegions = [...new Set(Object.values(map.regions))].filter(Boolean).sort()
  const regionLabel = r => `${r} (${nameOf(map.provinces[Object.keys(map.regions).find(p => map.regions[p] === r)]?.owner) ?? 'unowned'})`
  const targets = (objective, self) => objective === 'defend' ? regions.map(r => [r, r])
    : objective === 'capture_country' ? world.others.map(o => [o.id, o.name])
    : objective === 'screen_plan' ? plans.filter(p => p.id !== self).map(p => [p.id, p.id])
    : objective === 'capture_region' ? allRegions.filter(r => !regions.includes(r)).map(r => [r, regionLabel(r)])
    : provinces.filter(p => map.provinces[p].terrain !== 'Sea' && map.provinces[p].owner !== me).sort((a, b) => (a === u.selected?.id ? -1 : b === u.selected?.id ? 1 : a.localeCompare(b))).map(p => [p, `${p} (${map.provinces[p].owner ?? 'unowned'})`])
  const describe = p => p.objective === 'defend_country' ? `Defend the whole country: ${(p.target?.countries ?? [me]).map(nameOf).join(', ')}`
    : p.objective !== 'eliminate' ? `${OBJECTIVES[p.objective] ?? p.objective} ${p.objective === 'capture_country' ? nameOf(p.target) : p.target?.regions?.join(', ') ?? p.target}`
    : `Eliminate armies of ${p.target.countries.map(nameOf).join(', ')} in ${p.target.regions.length ? p.target.regions.join(', ') : 'any Region'}`
  const checks = (title, options, picked) => h('fieldset', null, h('legend', null, title), h('span', { class: 'multi' }, options.map(([v, l]) => h('label', null,
    h('input', { type: 'checkbox', checked: picked.includes(v), onchange: async e => { if (e.target.checked) picked.push(v); else picked.splice(picked.indexOf(v), 1); await renderAll() } }), l))))
  const sel = (options, value, onchange, title) => h('select', { title, onchange: e => onchange(e.target.value) }, options.map(([v, l]) => h('option', { value: v, selected: v === value }, l)))
  const chip = a => h('span', { class: 'chip', 'data-army': a.id, draggable: 'true', title: 'Drag onto a plan', ondragstart: e => e.dataTransfer.setData('text/plain', a.id) }, `${a.id} · ${a.men} men at ${a.position} `, a.manual ? badge('manual order', 'warn') : null, a.merge ? badge(`merging at ${a.merge}`, 'muted') : null,
    sel([['', 'no plan'], ...plans.map(p => [p.id, p.id])], a.plan ?? '', v => assign(a.id, v || null), 'Move to a plan'))
  const zone = (planId, ...kids) => h('div', { class: 'col dropzone', ondragover: e => e.preventDefault(), ondrop: e => { e.preventDefault(); const id = e.dataTransfer.getData('text/plain'); if (armies.some(a => a.id === id)) assign(id, planId) } }, kids)
  const members = planId => armies.filter(a => (a.plan ?? null) === planId).map(chip)
  /** Objective and target controls on a draft `d`, shared by the new-plan card and a plan's "Edit goals". `self` = the edited plan's id. */
  const goalForm = (d, self, extra, submitButton) => {
    const hunting = d.objective === 'eliminate', multi = MULTI.has(d.objective), whole = d.objective === 'defend_country', options = hunting || whole ? [] : targets(d.objective, self)
    if (!hunting && !multi && !whole && !options.some(([v]) => v === d.target)) d.target = options[0]?.[0] ?? ''
    d.defend ??= [me]
    const picked = () => d.regions.filter(r => options.some(([v]) => v === r))
    const target = () => (hunting ? { countries: [...d.countries], regions: [...d.regions] } : multi ? { regions: picked() } : whole ? { countries: [...d.defend] } : d.target)
    const ready = hunting ? d.countries.length > 0 : multi ? picked().length > 0 : whole ? d.defend.length > 0 : !!d.target
    return [h('div', { class: 'row' },
      sel(Object.entries(OBJECTIVES), d.objective, async v => { d.objective = v; d.target = ''; d.regions = []; await renderAll() }, 'Objective'),
      hunting || multi || whole ? null : sel(options, d.target, v => { d.target = v }, 'Target'),
      extra, submitButton(ready, target)),
    whole ? checks('Countries to defend', [[me, `${nameOf(me)} (own)`], ...world.others.map(o => [o.id, o.name])], d.defend) : null,
    multi ? checks('Regions (tick one or more)', options, d.regions) : null,
    hunting ? [checks('Armies of', world.others.map(o => [o.id, o.name]), d.countries), checks('In Regions (none ticked = anywhere)', allRegions.map(r => [r, regionLabel(r)]), d.regions)] : null] }
  const draftOf = p => ({ id: p.id, objective: p.objective, target: typeof p.target === 'string' ? p.target : '', countries: [...(p.objective === 'eliminate' ? p.target.countries : [])],
    regions: p.objective === 'defend' || p.objective === 'capture_region' ? [...(p.target?.regions ?? [p.target])] : [...(p.target?.regions ?? [])], defend: [...(p.objective === 'defend_country' ? p.target?.countries ?? [me] : [me])] })
  const nextId = () => { let n = 1; while (plans.some(p => p.id === `bp.${me}.${n}`)) n++; return `bp.${me}.${n}` }
  const d = u.planDraft ??= { objective: 'defend', setting: 'balanced', target: '', countries: [], regions: [] }
  const editor = p => goalForm(u.planEdit, p.id, h('button', { onclick: async () => { u.planEdit = null; await renderAll() } }, 'Cancel'),
    (ready, target) => h('button', { class: 'primary', id: 'plan-save', disabled: !ready, onclick: () => { const e = u.planEdit; u.planEdit = null; return save({ id: p.id, objective: e.objective, target: target(), setting: p.setting }) } }, 'Save goals'))
  const planList = [card('New battle plan', goalForm(d, null, sel(SETTINGS.map(s => [s, s]), d.setting, v => { d.setting = v }, 'Setting'),
    (ready, target) => h('button', { class: 'primary', id: 'plan-create', disabled: !ready, onclick: () => save({ objective: d.objective, setting: d.setting, target: target(), id: nextId() }) }, 'Create plan'))),
  plans.map(p => card(`${p.id} · ${describe(p)}`, zone(p.id, members(p.id).length ? members(p.id) : h('p', { class: 'muted' }, 'Drag armies here.')),
    u.planEdit?.id === p.id ? editor(p) : null,
    h('div', { class: 'row' }, sel(SETTINGS.map(s => [s, s]), p.setting, v => save({ ...p, setting: v }), 'Setting'),
      h('button', { 'data-edit-plan': p.id, onclick: async () => { u.planEdit = u.planEdit?.id === p.id ? null : draftOf(p); await renderAll() } }, 'Edit goals'),
      h('button', { onclick: () => remove(p) }, 'Delete plan'))))]
  const loose = armies.filter(a => !a.plan)
  const autoAssign = async () => { for (const [armyId, planId] of splitArmies(plans, loose, armies)) { await drop(o => o.type === 'assignBattlePlan' && o.params.armyId === armyId); await submit('assignBattlePlan', { armyId, planId }) } await renderAll() }
  const pool = card('Armies under manual command', h('button', { id: 'plan-auto', disabled: !plans.length || !loose.length, title: 'Share these armies among all plans by strength', onclick: autoAssign }, 'Auto-assign'), zone(null, members(null).length ? members(null) : h('p', { class: 'muted' }, 'None.')))
  return h('div', { class: 'plansplit' }, h('div', { id: 'planlist' }, planList), h('div', { id: 'planarmies' }, pool)) }
