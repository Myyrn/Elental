// ui/app.js — the game shell: TopBar, ScopePicker, workspace tabs, DockedDetailPanel, Orders tray, Commitments ledger, Event Draft sheet, turn report.
// Reads ONLY through EngineClient queries; holds UI-local state only (UI Rule 4). Plain ES modules, no bundler.
import { bordersTouch } from '../modules/war/forts.js'
import { readPackage } from '../data/loaders/readPackage.js'
import { EngineClient } from '../client/engineClient.js'
import { loadPackage } from '../editor/bundle.js'
import { h, bar, card, fmt, short, badge, tabs, kv, rawView, table } from './dom.js'
import { scopeOf, scopeLabel } from './scope.js'
import { FORMS, buildOrder, defaults, describeOrder } from './forms.js'
import { closeContextMenu } from './contextmenu.js'
import * as mapView from './views/map.js'
import * as polityView from './views/polity.js'
import * as apparatusView from './views/apparatus.js'
import * as economyView from './views/economy.js'
import * as militaryView from './views/military.js'
import * as worldView from './views/world.js'
import { pick, TIPS } from './pickers.js'
import * as X from './extras.js'
import { dockContent } from './views/dock.js'

const params = new URLSearchParams(location.search), scn = params.get('scenario') ?? 'demo'
const readJson = async url => { const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.json() }
export const WORKSPACES = { Map: mapView, Apparatus: apparatusView, Polity: polityView, Economy: economyView, Military: militaryView, Diplomacy: worldView }
const LIFT = { propaganda: 'liftPropaganda', freeColonization: 'liftFreeColonization', extendDebates: 'liftExtendDebates' }      // standing commitments the ledger can release, and the form that does it
export const app = { client: new EngineClient(), ui: { workspace: 'Map', tab: {}, filter: {}, paint: null, lens: 'owner', lensParam: null, mapMode: 'Map', selected: null, mapView: null, mapHeight: null, debug: false, country: null, report: null, trayOpen: false, ledgerOpen: false, feed: [], feedOpen: false, armed: null, back: [], fwd: [], runN: 5 }, rules: null }
app.q = (name, args = {}) => app.client.query(name, args)
app.me = () => app.ui.country
app.scope = () => scopeOf(app.ui.filter)
const $ = id => document.getElementById(id)

export async function boot(root = document) {
  let pkg, ruleset
  if (scn.startsWith('idb:')) { const docs = await loadPackage(scn.slice(4)); if (!docs) throw new Error(`no saved package ${scn}`); ({ ruleset, ...pkg } = docs) }
  else { pkg = await readPackage(readJson, `scenarios/${scn}`); ruleset = await readJson('data/ruleset.json') }
  await app.client.init(pkg, ruleset); app.ui.country = pkg.scenario.playerCountry; app.pkg = pkg; app.rules = await app.q('rules')
  if (typeof Worker === 'function') app.client.enablePrecompute(() => new Worker(new URL('../client/turnWorker.js', import.meta.url), { type: 'module' }))
  runAhead()
  await X.diploNews(app, 0)
  window.elental = app                                  // handle for tests and the console (read-only use)
  $('scn').textContent = pkg.manifest.name; buildTop(); await renderAll(); return app }

function buildTop() {
  const cs = Object.entries(app.pkg.countries.countries)
  $('country').replaceChildren(...cs.map(([id, c]) => h('option', { value: id, selected: id === app.ui.country }, c.name)))
  $('country').onchange = async () => { app.ui.country = $('country').value; app.ui.filter = {}; app.ui.selected = null; await X.diploNews(app, 0); await renderAll() }
  $('end').onclick = () => X.preflightSheet(app, () => run(1))
  const label = () => `Run ${app.ui.runN === Infinity ? '∞' : app.ui.runN}`, r5 = $('run5'); r5.textContent = label(); r5.onclick = () => run(app.ui.runN)
  r5.before(h('input', { type: 'range', id: 'runN', min: 1, max: 101, value: Math.min(app.ui.runN, 101), oninput: e => { app.ui.runN = +e.target.value > 100 ? Infinity : +e.target.value; r5.textContent = label() }, onchange: runAhead }))
  window.addEventListener('unhandledrejection', e => { if (!/being resolved/.test(e.reason?.message)) return; e.preventDefault(); $('status').textContent = 'orders are locked while turns are resolving' })
  document.addEventListener('keydown', async e => { if (e.key !== 'Escape') return; closeContextMenu(); if (app.ui.paint) { app.ui.paint = null; return renderAll() } if (!$('draft').firstChild) await clearFocus() })
  $('debug').onchange = async e => { app.ui.debug = e.target.checked; await renderAll() }
  $('workspaces').replaceChildren(...Object.keys(WORKSPACES).map(n => h('button', { class: 'ws', id: `ws-${n}`, onclick: async () => { app.ui.workspace = n; X.read(app, n); await renderAll() } }, n)))
  $('traytoggle').onclick = async () => { app.ui.trayOpen = !app.ui.trayOpen; await renderTray() }
  $('ledgertoggle').onclick = async () => { app.ui.ledgerOpen = !app.ui.ledgerOpen; await renderTray() } }

export async function run(n) {
  if (app.client.resolving) return
  $('status').textContent = 'resolving…'; let rep
  if (n > 1) rep = await runMany(n)
  else { document.body.inert = true                                                // no orders or clicks while the turn is resolved
    try { const r = await app.client.endTurn(); rep = r.report; X.collect(app, rep, r.turn); await X.diploNews(app, r.turn) } finally { document.body.inert = false } }
  app.ui.report = rep; $('status').textContent = ''; app.ui.armed = null; app.ui.feedOpen ||= app.ui.feed.some(m => m.unread && m.urgent); await renderAll() }

/** Run N: the page stays usable (look, pan, switch views; orders are locked), shows each turn as it arrives and can be stopped. */
async function runMany(n) {
  const stop = h('button', { id: 'run-stop', onclick: () => app.client.stop() }, 'Stop'), locked = ['run5', 'runN', 'end', 'country'].map($); let rep, done = 0
  const progress = () => { $('status').textContent = `resolving turn ${done + 1} of ${n === Infinity ? '∞' : n}…` }
  locked.forEach(e => { e.disabled = true }); $('status').after(stop); progress()
  try { await app.client.runTurns(n, { onTurn: async (report, turn) => { rep = report; done++
    const urgent = X.collect(app, report, turn)
    if (await X.diploNews(app, turn) || urgent) return true
    if (done < n) { progress(); await renderAll({ quiet: true }) } } }) } finally { stop.remove(); locked.forEach(e => { e.disabled = false }) }
  return rep }
const runAhead = () => { if ((navigator.hardwareConcurrency ?? 0) >= 4) app.client.setRunAhead(app.ui.runN) }      // the second worker needs a core to spare

// Battle Report (ui__kb): one message per battle, a row per round; the matchup is shown as a label and a colour, never colour alone
function battleCard(b) {
  const { province, turn, sides } = b.battle, n = x => Math.round(x), mark = m => (m === 'good_counter' ? badge('proper tactic', 'ok') : m === 'bad_counter' ? badge('bad counter', 'bad') : 'neutral')
  return h('div', null, h('h4', null, `Battle at ${province}, turn ${turn}: ${sides.A} (attacker) against ${sides.B}; ${sides[b.winner]} won`),
    h('p', null, `Casualties: ${sides.A} ${n(b.total_casualties_A)}, ${sides.B} ${n(b.total_casualties_B)}`),
    h('ul', null, b.rounds.map(r => h('li', null, `${r.step} (${r.actions}): ${sides.A} ${r.stance_A}, ${n(r.casualties_A)} lost, `, mark(r.matchup_A), `; ${sides.B} ${r.stance_B}, ${n(r.casualties_B)} lost, `, mark(r.matchup_B))))) }

export async function renderAll({ quiet = false } = {}) {
  closeContextMenu(); document.body.classList.toggle('mapws', app.ui.workspace === 'Map')
  const u = app.ui, ests = await app.q('estates', { country: u.country }), turn = app.client.snapshotMeta().turn
  $('turn').textContent = turn
  for (const n of Object.keys(WORKSPACES)) { const b = $(`ws-${n}`), c = X.badgeCount(app, n); if (b) { b.classList.toggle('on', n === u.workspace); b.replaceChildren(n, c ? h('span', { class: 'dot' }, c) : '') } }
  renderScopePicker(ests)
  const main = $('main'); if (!quiet) main.replaceChildren(h('div', { class: 'muted pad' }, 'loading…'))
  try { main.replaceChildren(await WORKSPACES[u.workspace].render(app, { ests })) } catch (e) { main.replaceChildren(h('pre', { class: 'err' }, `view error: ${e.stack ?? e}`)); console.error(e) }
  await renderDock(); await renderTray() }

function renderScopePicker(ests) {
  const f = app.ui.filter, uniq = k => [...new Set(ests.flatMap(e => String(e[k]).split('+')))].sort()
  const sel = (k, label) => h('label', { class: 'pick' }, label, h('select', { id: `scope-${k}`, onchange: async e => { app.ui.back.push({ ...f }); app.ui.fwd = []; if (e.target.value) f[k] = e.target.value; else delete f[k]; await renderAll() } }, h('option', { value: '' }, 'all'), uniq(k).map(v => h('option', { value: v, selected: f[k] === v }, v))))
  const sc = scopeOf(f), one = app.ui.selected?.kind === 'province' ? app.ui.selected.id : null, narrowed = !!app.ui.selected || Object.keys(f).length > 0
  const step = (from, to) => async () => { if (!from.length) return; to.push({ ...app.ui.filter }); app.ui.filter = from.pop(); await renderAll() }
  $('scope').replaceChildren(h('button', { title: 'Back', disabled: !app.ui.back.length, onclick: step(app.ui.back, app.ui.fwd) }, '←'), h('button', { title: 'Forward', disabled: !app.ui.fwd.length, onclick: step(app.ui.fwd, app.ui.back) }, '→'), h('span', { class: 'muted' }, 'Scope'), sel('nation', 'Nation'), sel('estate', 'Estate'), sel('region', 'Region'), h('button', { id: 'scope-reset', onclick: clearFocus }, 'Empire'),
    h('span', { class: `chip ${sc.error ? 'bad' : ''}`, id: 'scope-label', title: sc.error ?? 'Scope used by drafts' }, one ? `Province ${one}${f.region ? ` · ${f.region}` : ''}` : sc.error ? '⚠ ' + scopeLabel(f) : scopeLabel(sc.scope)),
    h('button', { id: 'back-to-empire', title: 'Back to the whole Empire (Esc)', disabled: !narrowed, onclick: clearFocus }, 'Back to Empire')) }

export function select(kind, id) { app.ui.selected = { kind, id }; return renderDock() }
async function renderDock() {
  const d = $('dock'), s = app.ui.selected; d.replaceChildren(...(s ? [h('button', { id: 'clear-selection', title: 'Drop the selection and the Scope: back to the whole Empire (Esc)', onclick: clearFocus }, '\u2715 Back to Empire')] : []), await dockContent(app, s)) }
async function clearFocus() { app.ui.selected = null; app.ui.armed = null; app.ui.filter = {}; await renderAll() }

// ---- Orders tray + Commitments ledger
async function renderTray() {
  const orders = await app.q('orders'), t = $('tray'), n = orders.length
  $('traytoggle').textContent = `Orders (${n})`; $('ledgertoggle').textContent = 'Commitments'
  let fb = $('feedtoggle'); if (!fb) { fb = h('button', { id: 'feedtoggle', onclick: async () => { app.ui.feedOpen = !app.ui.feedOpen; await renderTray() } }); $('ledgertoggle').after(fb) }
  fb.textContent = `Messages (${app.ui.feed.filter(m => m.unread).length})`
  const body = h('div', { class: 'trayBody' })
  if (app.ui.trayOpen) {
    if (!orders.length) body.append(h('p', { class: 'muted' }, 'No orders queued. Orders resolve together when you end the turn; right-click the map for actions. Dials apply at once and are not queued.'))
    for (const o of orders) { const pv = await app.q('preview', { order: o })
      body.append(h('div', { class: 'order', 'data-order': o.id }, h('b', null, o.actor.country ?? o.actor.key), ' ', describeOrder(o), ' ',
        pv.valid ? (pv.blocked ? badge(`Veto: ${pv.holders.join(', ')}`, 'warn') : badge(pv.gateDomain ? `gate ${pv.gateDomain}: clear` : pv.class, 'ok')) : badge(`invalid: ${(pv.reasons ?? []).join(', ')}`, 'bad'), ' ',
        h('button', { class: 'x', onclick: async () => { await app.client.removeOrder(o.id); await renderTray() } }, '✕'))) }
    if (orders.length) body.append(h('button', { onclick: async () => { await app.client.clearOrders(); await renderTray() } }, 'Clear all')) }
  const led = h('div', { class: 'trayBody' })
  if (app.ui.ledgerOpen) { const cs = await app.q('commitments', { country: app.me() }); led.append(cs.length ? cs.map(c => h('div', { class: 'order' }, badge(c.kind), ' ', c.text, LIFT[c.kind] ? h('button', { onclick: () => openDraft(LIFT[c.kind], { id: c.id }) }, 'release') : null)) : h('p', { class: 'muted' }, 'No standing commitments.')) }
  t.querySelector('#trayBody')?.replaceChildren(body, led, app.ui.feedOpen ? X.feedList(app, battleCard) : '') }

// ---- Event Draft sheet: choose fields -> Preview (validate + gating verdict) -> Queue
/** Borders of one continuous fortress: the rose toggles a border of the chosen province; change the province to carry on along the line. */
function wall(vals, o, on) {
  const hexAdjacent = (a, b) => { const [x, y] = a.slice(2).split(',').map(Number), odd = y & 1; return [[odd - 1, -1], [odd, -1], [-1, 0], [1, 0], [odd - 1, 1], [odd, 1]].some(([dx, dy]) => b === `p:${x + dx},${y + dy}`) }
  const same = (e, a, b) => (e[0] === a && e[1] === b) || (e[0] === b && e[1] === a), box = h('div')
  const draw = () => { const edges = vals.edges ?? [], a = String(vals.a), taken = to => edges.some(e => same(e, a, to))
    box.replaceChildren(rose(vals, o, to => { vals.edges = taken(to) ? edges.filter(e => !same(e, a, to)) : [...edges, [a, to]]; draw() },
      to => taken(to), to => !taken(to) && edges.length > 0 && !edges.some(e => bordersTouch(e, [a, to], hexAdjacent))),
    h('div', { class: 'row' }, edges.length ? edges.map(e => h('span', { class: 'chip' }, `${e[0]} / ${e[1]}`)) : h('span', { class: 'muted' }, 'No border picked.'),
      edges.length ? h('button', { onclick: ev => { ev.preventDefault(); vals.edges = []; draw() } }, 'Clear') : null)) }
  draw(); return box }
// The six borders of a province as a compass rose (odd-r hexes); the pick is the neighbouring province.
function rose(vals, o, on, chosen = to => vals.b === to, blocked = () => false) {
  const [x, y] = String(vals.a).slice(2).split(',').map(Number), odd = y & 1
  const sides = [['NW', odd - 1, -1], ['NE', odd, -1], ['W', -1, 0], ['E', 1, 0], ['SW', odd - 1, 1], ['SE', odd, 1]], land = new Set(o.provinces.map(p => p.v))
  const box = h('div', { class: 'rose' }), draw = () => box.replaceChildren(...sides.map(([name, dx, dy]) => { const to = `p:${x + dx},${y + dy}`
    return h('button', { class: chosen(to) ? 'primary' : '', disabled: !land.has(to) || blocked(to), title: land.has(to) ? `Fortify the ${name} border (toward ${to})` : 'No land border on this side', onclick: e => { e.preventDefault(); on(to); draw() } }, name) }))
  if (!land.has(vals.b) || !sides.some(([, dx, dy]) => vals.b === `p:${x + dx},${y + dy}`)) { vals.b = '' }
  draw(); return box }
async function draftOptions() {
  const me = app.me(), [est, gov, mil, tre, rules, world, laws, slate, neg] = await Promise.all([app.q('estates', { country: me }), app.q('govCard', { country: me }), app.q('military', { country: me }), app.q('treaties', { country: me }), app.q('rules'), app.q('world', { country: me }), app.q('laws', { country: me }), app.q('slate', { country: me }), app.q('negotiations', { country: me })])
  const sc = app.scope(), sel = app.ui.selected?.kind === 'province' ? app.ui.selected.id : null, map = await app.q('provinceCard', { id: sel ?? Object.keys(app.pkg ? {} : {})[0] ?? 'p:0,0' }).catch(() => null)
  const world2 = await app.q('map'), owners = Object.fromEntries(Object.entries(world2.regions).map(([p, r]) => [r, world2.provinces[p]?.owner])), held = await app.q('commitments', { country: me })
  const openNeg = neg.filter(n => n.state === 'open'), otherOf = n => (n.a === me ? n.b : n.a)
  const all = await app.q('estates', {}), me2 = neg.filter(n => n.state === 'open')
  return { queued: await app.q('orders'), defs: rules.defs, needs: rules.needs, pools: rules.pools, nations: [...new Set(all.map(e => e.nation))].sort(), provinces: Object.entries(world2.provinces).filter(([id]) => !['sea', 'lake'].includes(world2.hexes[id.slice(2)]?.surface ?? world2.hexes[id]?.surface) && world2.provinces[id].terrain !== 'Sea').map(([id, p]) => ({ v: id, l: `${id} · ${p.terrain} · ${p.owner ?? 'unclaimed'}` })),
    optTerms: me2.flatMap(n => n.terms.filter(t => t.by !== me && t.spec.class === 'optional').map(t => ({ v: t.id, l: `${n.id}: ${t.spec.kind} ${t.spec.province ?? ''}` }))), regionOwner: owners, foreignRegions: Object.entries(owners).filter(([, c]) => c && c !== me).map(([r, c]) => ({ v: r, l: `${r} (${c})` })), units: mil.mine.flatMap(a => (a.units ?? []).map(u => ({ v: u.id, l: `${a.id}: ${u.pool} ${u.n}` }))), covert: held.filter(c => c.kind === 'covert' || c.kind === 'counterIntel').map(c => ({ v: c.id, l: c.text })),
    me, scope: sc.scope, scopeError: sc.error, filter: app.ui.filter, gov, rights: rules.rights, duties: rules.duties, goods: rules.goods, armyPools: rules.armyPools, axes: rules.axes, axisNames: rules.axisNames,
    estates: [...new Set(est.flatMap(e => e.estate.split('+')))].sort(), myCells: est.map(e => e.key), armies: mil.mine.map(a => a.id), wars: mil.wars.filter(w => w.active && !w.ended).map(w => ({ v: w.id, l: `${w.a} vs ${w.b}${w.internal ? ' (internal)' : ''}` })),
    countries: world.others.map(o => ({ v: o.id, l: o.name })), counterparts: world.others.map(o => ({ v: o.id, l: o.name })), granteeIds: [...world.others.map(o => ({ v: o.id, l: o.name })), ...mil.blocs.filter(b => b.status === 'active').map(b => ({ v: b.id, l: `bloc ${b.id}` }))],
    treaties: tre.active.map(t => ({ v: t.id, l: `${t.kind}${t.tier ? ' ' + t.tier : ''} ${t.id}` })), proposals: tre.proposals.filter(p => p.incoming).map(p => ({ v: p.id, l: `${p.kind} ${p.tier ?? ''} from ${p.from}` })), blocs: mil.blocs.filter(b => b.status === 'active' && b.country !== me).map(b => ({ v: b.id, l: `${b.id} (vs ${b.country})` })),
    negotiations: openNeg.map(n => ({ v: n.id, l: `${n.id}${n.kind === 'peace' ? ` (peace, ${n.war})` : ''} with ${otherOf(n)}` })), negoWith: Object.fromEntries(openNeg.map(n => [n.id, otherOf(n)])), negoKind: Object.fromEntries(openNeg.map(n => [n.id, n.internal ? 'internal' : n.kind ?? 'treaty'])),
    negoTerms: openNeg.flatMap(n => n.terms.filter(t => t.by === me).map(t => ({ v: `${n.id}|${t.id}`, l: `${n.id}: ${t.spec.kind}${t.spec.tier ? ' ' + t.spec.tier : ''}${t.spec.kind === 'Cede' ? ' ' + t.spec.province : ''}` }))),
    propaganda: gov.propaganda.map(p => ({ v: p.id, l: `${p.id} (${p.amount})` })),
    govDebts: (gov.debts ?? []).map(d => ({ v: d.creditor, l: `${d.creditor} · owed ${d.principal}${d.arrears ? ` (arrears ${d.arrears})` : ''}${d.foreign ? ' · foreign: gives its Country a Restitution CB' : ''}` })),
    colonization: slate.colonization.map(c => ({ v: c.id, l: `${c.id} (incentive ${c.incentive})` })), extensions: slate.extensions.map(e => ({ v: e.id, l: `${e.id} → ${slate.questions.find(q => q.key === e.questionKey)?.name ?? e.questionKey} (+${e.turns} turns)` })),
    debates: slate.questions.filter(q => q.status === 'slate' || q.status === 'debate' || q.status === 'standing').map(q => ({ v: q.key, l: `${q.tier} · ${q.name} (${q.status})` })), regions: [...new Set(est.map(e => e.region))].sort(),
    selectedProvince: sel, provinceOwner: map?.owner } }

export async function openDraft(type, preset = {}) {
  const f = FORMS[type], o = await draftOptions(), sheet = $('draft'), vals = { ...defaults(type, o), ...preset }, result = h('div', { class: 'verdict', id: 'verdict' })
  const fields = h('div', { class: 'fields' }), redraw = () => fields.replaceChildren(...f.fields(o).map(x => pick(x, o, vals)).filter(Boolean).map(field))
  const field = fd => { if (fd.type === 'multi' && typeof vals[fd.name] === 'string') vals[fd.name] = vals[fd.name].split(',').filter(Boolean)
    if (fd.type === 'select' && !fd.options.some(x => String(x.v) === String(vals[fd.name]))) vals[fd.name] = fd.options[0]?.v
    const on = (k, v) => { vals[k] = v; if (k === 'a') redraw(); if (k === 'entry') { vals.value = 'true'; redraw() } }
    const input = fd.type === 'wall' ? wall(vals, o) : fd.type === 'rose' ? rose(vals, o, v => on(fd.name, v)) : fd.type === 'select' ? h('select', { name: fd.name, onchange: e => on(fd.name, e.target.value) }, fd.options.map(x => h('option', { value: x.v, selected: String(x.v) === String(vals[fd.name]) }, x.l)))
      : fd.type === 'check' ? h('input', { type: 'checkbox', name: fd.name, checked: !!vals[fd.name], onchange: e => on(fd.name, e.target.checked) })
      : fd.type === 'multi' ? h('span', { class: 'multi' }, fd.options.map(x => h('label', null, h('input', { type: 'checkbox', value: x.v, checked: (vals[fd.name] ?? []).includes(x.v), onchange: e => { const s = new Set(vals[fd.name] ?? []); e.target.checked ? s.add(x.v) : s.delete(x.v); on(fd.name, [...s]) } }), x.l)))
      : fd.type === 'json' ? h('textarea', { name: fd.name, rows: 2, onchange: e => on(fd.name, e.target.value) }, vals[fd.name] ?? '')
      : h('input', { type: fd.type === 'number' ? 'number' : 'text', name: fd.name, value: vals[fd.name] ?? '', min: fd.min, max: fd.max, step: fd.step, onchange: e => on(fd.name, e.target.value) })
    return h(fd.type === 'wall' ? 'div' : 'label', { class: 'fld' }, h('span', null, fd.label), input) }
  const build = () => buildOrder(type, vals, o)
  const preview = async () => { const b = build(); result.replaceChildren(); if (b.error) { result.append(badge(b.error, 'bad')); return null }
    const pv = await app.q('preview', { order: b.order }); if (!pv.valid) result.append(badge(`invalid: ${(pv.reasons ?? []).join(', ')}`, 'bad'))
    else { result.append(badge(pv.class), ' ', pv.gateDomain ? badge(pv.blocked ? `refused by ${pv.holders.join(', ')}` : `${pv.gateDomain} Veto: clear`, pv.blocked ? 'warn' : 'ok') : badge('ungated', 'ok'), ' ', badge(pv.visibility), pv.verdicts.length ? h('div', { class: 'muted' }, 'holders: ' + pv.verdicts.map(v => `${v.cell} (${v.stance})`).join(', ')) : null,
      pv.meter ? h('div', null, 'Threshold ', bar(pv.meter.committed / (pv.meter.need || 1)), ` ${Math.round(pv.meter.committed)} of ${Math.round(pv.meter.need)} · ${pv.meter.committed >= pv.meter.need ? 'met' : 'below: nothing happens, no refund'}`) : null,
      pv.verdicts.length ? h('details', null, h('summary', null, 'Veto factors'), h('table', { class: 'grid mini' }, pv.verdicts.map(v => h('tr', null, h('td', null, v.cell), h('td', null, `stance ${v.stance}`), h('td', null, `opinion ${v.opinion}`), h('td', null, `enforceable ${v.involuntary}`))))) : null,
      pv.blocked ? h('button', { class: 'bad', title: 'Impose by Control: the holders lose an entitlement and resent it', onclick: async () => { await app.client.submit({ ...b.order, forceThroughControl: true }); sheet.replaceChildren(); app.ui.trayOpen = true; await renderTray() } }, 'Force through') : null) } return b.order }
  const dial = app.client.registry.get(type).class === 'dial'
  const queue = async () => { const order = await preview(); if (!order) return; const pv = await app.q('preview', { order }); if (!pv.valid) return
    const before = (await app.q('orders')).length, after = await app.client.submit(order); sheet.replaceChildren()
    if (after === before) return renderAll()                                   // a dial: already in force
    app.ui.trayOpen = true; await renderTray() }
  sheet.replaceChildren(h('div', { class: 'sheet', id: 'draftSheet' }, h('h3', null, f.title, ' ', f.scoped ? h('span', { class: 'chip' }, 'scope: ' + (o.scopeError ? '⚠' : scopeLabel(o.scope))) : null), f.help ? h('p', { class: 'muted' }, f.help) : null,
    (redraw(), fields), result, h('div', { class: 'row' }, h('button', { id: 'draft-preview', onclick: preview }, 'Preview'), h('button', { id: 'draft-queue', class: 'primary', onclick: queue }, dial ? 'Apply' : 'Queue order'), h('button', { onclick: () => sheet.replaceChildren() }, 'Cancel')))) }

/** Merge order (ui__kb): the meeting province, then drag armies into the merge list. */
export async function openMerge(at) {
  const me = app.me(), sheet = $('draft'), { armies } = await app.q('plans', { country: me }), vals = { at, ids: armies.filter(a => a.position === at).map(a => a.id) }
  const provinces = Object.entries((await app.q('map')).provinces).filter(([, p]) => p.terrain !== 'Sea').map(([id]) => id), msg = h('div', { class: 'verdict' })
  const draw = () => {
    const chip = a => h('span', { class: 'chip', draggable: 'true', 'data-army': a.id, title: 'Drag (or click) to move between the lists', ondragstart: e => e.dataTransfer.setData('text/plain', a.id), onclick: () => move(a.id, !vals.ids.includes(a.id)) }, `${a.id} · ${a.men} men at ${a.position}${a.merge ? ` (merging at ${a.merge})` : ''}`)
    const zone = (title, into, list) => h('div', { class: 'col' }, h('h4', null, title), h('div', { class: 'col dropzone', id: into ? 'merge-list' : 'merge-pool', ondragover: e => e.preventDefault(), ondrop: e => { e.preventDefault(); move(e.dataTransfer.getData('text/plain'), into) } }, list.length ? list.map(chip) : h('p', { class: 'muted' }, into ? 'Drag armies here.' : 'None.')))
    sheet.replaceChildren(h('div', { class: 'sheet', id: 'mergeSheet' }, h('h3', null, 'Merge armies'), h('p', { class: 'muted' }, 'They march to the meeting province and join as soon as any two of them meet, on the road included.'),
      h('label', { class: 'fld' }, h('span', null, 'Merge in'), h('select', { name: 'at', onchange: e => { vals.at = e.target.value } }, provinces.map(p => h('option', { value: p, selected: p === vals.at }, p)))),
      h('div', { class: 'split' }, zone('Merge list', true, armies.filter(a => vals.ids.includes(a.id))), zone('Your armies', false, armies.filter(a => !vals.ids.includes(a.id)))), msg,
      h('div', { class: 'row' }, h('button', { class: 'primary', id: 'merge-go', disabled: vals.ids.length < 2, onclick: go }, 'Order merge'),
        armies.some(a => vals.ids.includes(a.id) && a.merge) ? h('button', { onclick: async () => { for (const a of armies) if (vals.ids.includes(a.id) && a.merge) await app.client.submit({ actor: { kind: 'government', country: me }, type: 'cancelMerge', params: { armyId: a.id } }); sheet.replaceChildren(); await renderAll() } }, 'Cancel their merge') : null,
        h('button', { onclick: () => sheet.replaceChildren() }, 'Close')))) }
  const move = (id, into) => { if (!armies.some(a => a.id === id)) return; vals.ids = vals.ids.filter(x => x !== id); if (into) vals.ids.push(id); draw() }
  const go = async () => { const order = { actor: { kind: 'government', country: me }, type: 'orderMerge', params: { armyIds: vals.ids, at: vals.at } }, pv = await app.q('preview', { order })
    if (!pv.valid) return msg.replaceChildren(badge((pv.reasons ?? []).join(', '), 'bad'))
    await app.client.submit(order); sheet.replaceChildren(); await renderAll() }
  draw() }

/** Map paint for moving provinces into a Region (ui__kb): paint on the map, then confirm; the veto verdict shows in the draft sheet. */
export async function startPaint(to) { app.ui.paint = { to, provinces: [] }; app.ui.workspace = 'Map'; app.ui.mapMode = 'Map'; await renderAll() }
