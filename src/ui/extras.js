// ui/extras.js — Message Feed, badges, Preflight, Allocation Dial widget, Region and Nation cards, explorer (ui__kb). UI-local state only.
import { h, card, table, kv, bar, badge, fmt } from './dom.js'
import { select, openDraft, renderAll } from './app.js'
import { covers } from '../kernel/scope.js'
import { scopeLabel } from './scope.js'

// ---- Message Feed and attention badges
export function collect(app, rep, turn) {
  const add = (kind, ws, text, urgent) => app.ui.feed.unshift({ turn, kind, ws, text, urgent, unread: true })
  for (const r of rep.executed) if (r.actor?.country === app.me()) add('order', 'Map', `${r.type} executed`)
  for (const r of rep.rejected) add('rejected', 'Map', `${r.type}: ${(r.reasons ?? []).join(', ')}`, true)
  for (const r of rep.refused) add('refused', 'Polity', `${r.type ?? r.a?.type} refused by ${(r.holders ?? r.g?.holders ?? []).join(', ') || 'Veto'}`, true)
  for (const b of rep.battles ?? []) if (Object.values(b.battle.sides).includes(app.me())) { add('battle', 'Military', `Battle at ${b.battle.province}: ${b.battle.sides[b.winner]} won`, true); app.ui.feed[0].battle = b }
  for (const d of rep.disengagements ?? []) if (d.owner === app.me()) add('battle', 'Military', `${d.outcome} at ${d.province}`)
  if (rep.entitlementLosses?.length) add('entitlement', 'Polity', `${rep.entitlementLosses.length} entitlement loss(es)`)
  app.ui.feed.length = Math.min(app.ui.feed.length, 200)
  return app.ui.feed.some(m => m.turn === turn && m.urgent) }
/** Diplomacy news for the player: a session or term from the other side, an incoming proposal, a war declared on it. Each is reported once; the first look at a Country only records what is there. */
export async function diploNews(app, turn) {
  const me = app.me(), [ng, tr, mil] = await Promise.all([app.q('negotiations', { country: me }), app.q('treaties', { country: me }), app.q('military', { country: me })]), news = []
  for (const n of ng.filter(x => x.state === 'open')) { const other = n.a === me ? n.b : n.a, peace = n.kind === 'peace' ? 'Peace Conference' : 'Negotiation'
    if (n.a !== me) news.push([`ng:${n.id}`, 'Diplomacy', `${peace} opened by ${other}`])
    for (const t of n.terms.filter(t => t.by !== me)) news.push([`term:${n.id}:${t.id}`, 'Diplomacy', `${peace} with ${other}: new terms on the table`]) }
  for (const p of tr.proposals.filter(p => p.incoming)) news.push([`pr:${p.id}`, 'Diplomacy', `Proposal from ${p.from}`])
  for (const w of mil.wars.filter(w => w.b === me && !w.internal)) news.push([`war:${w.id}`, 'Military', `${w.a} declared war on you`])
  const first = app.ui.seen?.country !== me; if (first) app.ui.seen = { country: me, keys: new Set() }
  const fresh = news.filter(([key]) => !app.ui.seen.keys.has(key)); for (const [key] of fresh) app.ui.seen.keys.add(key)
  if (first) return false
  for (const [, ws, text] of new Map(fresh.map(f => [f[2], f])).values()) app.ui.feed.unshift({ turn, kind: 'diplomacy', ws, text, urgent: true, unread: true })
  return fresh.length > 0 }
export const badgeCount = (app, ws) => app.ui.feed.filter(m => m.unread && m.ws === ws).length
export const read = (app, ws) => app.ui.feed.forEach(m => { if (m.ws === ws) m.unread = false })
export const feedList = (app, battleCard) => app.ui.feed.length ? table([{ key: 'turn', label: 'turn' }, { key: 'kind', label: 'kind', render: m => badge(m.kind, m.urgent ? 'warn' : 'muted') },
  { key: 'text', label: 'message', render: m => (m.battle ? h('details', null, h('summary', null, m.text), battleCard(m.battle)) : h('a', { class: 'link', onclick: async () => { app.ui.workspace = m.ws; m.unread = false; await renderAll() } }, m.text)) }], app.ui.feed) : h('p', { class: 'muted' }, 'No messages yet.')

// ---- End Turn Preflight: advisory, never blocks
export async function preflightSheet(app, go) {
  const r = await app.client.preflight(app.me()).catch(() => []), w = (Array.isArray(r) ? r : r.warnings ?? []).filter(x => x.kind !== 'emptyTray')
  if (!w.length) return go()
  const m = document.getElementById('modal'), close = () => m.replaceChildren()
  m.replaceChildren(h('div', { class: 'sheet', id: 'preflight' }, h('h3', null, `Before you end the turn (${w.length})`), h('ul', null, w.map(x => h('li', null, badge(x.kind, 'warn'), ' ', Object.entries(x).filter(([k]) => k !== 'kind').map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : fmt(v)}`).join(' · ')))),
    h('p', { class: 'muted' }, 'Estimates; shocks and unobserved state are excluded.'), h('div', { class: 'row' }, w.some(x => x.kind === 'ledgerShortfall') ? h('button', { onclick: () => { close(); openDraft('borrow') } }, 'Borrow') : null,
      h('button', { id: 'preflight-go', class: 'primary', onclick: () => { close(); go() } }, 'End turn anyway'), h('button', { onclick: close }, 'Back')))) }

// ---- Allocation Dial: priority stack with waterline, floors, linked surplus sliders, locks
export function dialWidget(app, title, type, dial, supply, ests, items = []) {
  let es = structuredClone(dial.entries ?? []).sort((a, b) => a.priority - b.priority); const locks = new Set(), box = h('div')
  const cellsIn = t => (t.kind === 'item' ? 1 : t.kind === 'empire' ? ests.length : ests.filter(e => covers(t, e.key, {})).length)
  const spend = type === 'setSpendingDial', reserve = h('input', { type: 'number', min: 0, value: dial.reserve ?? 0 })
  const link = (e, v) => { const free = es.filter(x => x !== e && !locks.has(x)), room = 100 - es.filter(x => locks.has(x) && x !== e).reduce((s, x) => s + x.surplusWeight, 0), mine = free.length ? Math.min(v, room) : room, old = free.reduce((s, x) => s + x.surplusWeight, 0)
    e.surplusWeight = mine; for (const x of free) x.surplusWeight = old ? (x.surplusWeight / old) * (room - mine) : (room - mine) / free.length }
  const tot = es.reduce((s, e) => s + (e.surplusWeight ?? 0), 0); for (const e of es) e.surplusWeight = tot ? ((e.surplusWeight ?? 0) / tot) * 100 : 100 / es.length
  const move = (i, d) => { const j = i + d; if (j < 0 || j >= es.length) return; [es[i], es[j]] = [es[j], es[i]]; es.forEach((e, k) => { e.priority = k + 1 }); draw() }
  const draw = () => { let used = 0
    box.replaceChildren(...es.map((e, i) => { const n = cellsIn(e.target), need = (e.floor ?? 0) * n; used += need
      return h('div', { class: `dialrow ${used > supply + 1e-9 ? 'under' : ''}` }, h('button', { onclick: () => move(i, -1) }, '↑'), h('button', { onclick: () => move(i, 1) }, '↓'), h('b', null, e.target.kind === 'item' ? e.target.id : e.target.kind === 'group' ? 'group' : scopeLabel(e.target)),
        h('label', null, 'floor ', h('input', { type: 'number', min: 0, value: e.floor, onchange: ev => { e.floor = +ev.target.value; draw() } })), h('span', { class: 'muted' }, `× ${n} = ${fmt(need, 0)}`),
        h('label', null, `surplus ${Math.round(e.surplusWeight)}% `, h('input', { type: 'range', min: 0, max: 100, value: e.surplusWeight, onchange: ev => { link(e, +ev.target.value); draw() } })),
        h('label', null, h('input', { type: 'checkbox', checked: locks.has(e), onchange: ev => (ev.target.checked ? locks.add(e) : locks.delete(e)) }), 'lock'), h('button', { onclick: () => { es.splice(i, 1); locks.delete(e); draw() } }, '✕')) }),
      h('p', { class: used > supply ? 'err' : 'muted' }, es.length ? `Headroom: ${fmt(supply - used, 0)} (supply ${fmt(supply, 0)} − floors ${fmt(used, 0)})` : 'No entries.')) }
  draw()
  return card(title, box, h('div', { class: 'row' }, h('button', { class: 'primary', onclick: async () => { await app.client.submit({ actor: { kind: 'government', country: app.me() }, type, params: { ...dial, entries: es, ...(spend ? { reserve: +reserve.value, sink: dial.sink ?? 'keep' } : {}) } }); await renderAll() } }, 'Apply'),
    spend ? [h('label', null, 'Reserve floor ', reserve), h('select', { title: 'Add a standing spending item', onchange: ev => { if (ev.target.value) { es.push({ target: { kind: 'item', id: ev.target.value }, floor: 0, priority: es.length + 1, surplusWeight: 0 }); ev.target.value = ''; draw() } } }, h('option', { value: '' }, 'Add item…'), ['constructTradeInfra', 'setSubsidy', 'setPriceBand', ...items].map(i => h('option', { value: i }, i)))]
      : h('button', { id: type === 'setControlAllocation' ? 'draft-control' : 'draft-observation', onclick: () => openDraft(type) }, 'Add entry for current Scope'))) }

// ---- explorer: any readout, opened level by level, six children at a time
export function explore(value, label = 'Explore everything') {
  if (value === null || typeof value !== 'object') return h('div', null, h('span', { class: 'muted' }, `${label}: `), fmt(value))
  const keys = Object.keys(value), body = h('div', { class: 'tree' }); let shown = 0
  const more = () => { body.querySelector(':scope>button')?.remove(); body.append(...keys.map(k => explore(value[k], k))); shown = keys.length }
  const el = h('details', null, h('summary', null, `${label} (${keys.length})`), body); el.addEventListener('toggle', () => { if (el.open && !shown) more() }); return el }

// ---- Region card and Nations tab
export async function regionCard(app, id) {
  const r = await app.q('regionCard', { id }), act = type => () => { app.ui.filter = { region: id }; openDraft(type) }
  return card(`Region ${id}`, kv({ Owner: r.owner, Capital: r.capital ?? '—', Provinces: r.provinces.length, Population: r.population, 'Observation committed': r.observation, 'Control received': r.control, 'Hottest cell': r.hottest ? h('a', { class: 'link', onclick: () => select('cell', r.hottest) }, r.hottest) : '—' }),
    r.owner === app.me() ? h('div', { class: 'row' }, h('button', { class: 'primary', onclick: act('mobilize') }, 'Mobilize Region'), h('button', { onclick: () => { app.ui.filter = {}; openDraft('mobilize') } }, 'Mobilize Empire'), h('button', { onclick: act('demobilize') }, 'Demobilize'), h('button', { onclick: () => openDraft('setRegionCapital') }, 'Set capital')) : null,
    h('h4', null, 'Cells'), table([{ key: 'key', label: 'cell' }, { key: 'population', label: 'pop', num: true }, { key: 'heat', label: 'grievance', render: c => bar(c.heat, { tone: 'bad' }) }], r.cells, { sortKey: 'population', onRow: c => select('cell', c.key) }), explore(r)) }
export async function nationsTab(app) {
  const ns = await app.q('nations', { country: app.me() })
  return card(`Nations (${ns.length})`, ns.map(n => h('details', null, h('summary', null, `${n.nation} · ${n.population} people${n.titular ? ' · titular' : ''}`),
    kv({ 'Share of your people': bar(n.share), 'Mean grievance': bar(n.heat, { tone: 'bad' }) }), explore(n.regions, 'Presence by Region'), h('div', { class: 'row' }, h('button', { onclick: () => { app.ui.filter = { nation: n.nation }; renderAll() } }, 'Scope to Nation'), h('button', { onclick: () => openDraft('setAssimilationPolicy', { nation: n.nation }) }, 'Policy'))))) }
