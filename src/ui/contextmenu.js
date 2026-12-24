// ui/contextmenu.js — the map's right-click menu (ui__kb: Map). Every action is reached from here; what is listed depends on whose province was clicked.
import { h } from './dom.js'
import { FORMS, ACTION_MENU } from './forms.js'
import { TIPS } from './pickers.js'
import { app, openDraft, openMerge, startPaint, renderAll } from './app.js'
const DIPLOMATIC = new Set(['declareWar', 'proposePeace', 'openPeaceConference'])

/** Groups shown for a province: your own = every tab but Foreign; foreign = Foreign. Military on both, its diplomatic acts on foreign land only. */
export function menuFor(own) {
  const military = Object.fromEntries(Object.entries(ACTION_MENU.Military).map(([k, ids]) => [k, own ? ids.filter(id => !DIPLOMATIC.has(id)) : ids]))
  if (!own) return { Foreign: ACTION_MENU.Foreign, Military: military }
  return { ...Object.fromEntries(Object.entries(ACTION_MENU).filter(([k]) => k !== 'Foreign' && k !== 'Military')), Military: military } }

export const closeContextMenu = () => document.getElementById('ctxmenu')?.remove()
export function openContextMenu({ id, province, region, x, y }) {
  closeContextMenu()
  const me = app.me(), owner = province.owner, own = owner === me, foreign = !!owner && !own
  const preset = { province: id, at: id, to: id, region, target: owner, ...(foreign ? { with: owner } : {}) }
  const run = fn => () => { closeContextMenu(); fn() }
  const item = action => h('button', { 'data-action': action, title: TIPS[action] ?? FORMS[action].help ?? FORMS[action].title,
    onclick: run(() => openDraft(action, action === 'proposeTreaty' ? { to: owner } : action === 'orderMove' ? { to: id } : preset)) }, FORMS[action].title)
  const sub = (label, kids) => h('details', null, h('summary', null, label), h('div', { class: 'ctxsub' }, kids))
  const plan = (label, objective, target) => h('button', { onclick: run(async () => {
    const { plans } = await app.q('plans', { country: me }); let n = 1; while (plans.some(p => p.id === `bp.${me}.${n}`)) n++
    await app.client.submit({ actor: { kind: 'government', country: me }, type: 'setBattlePlan', params: { planId: `bp.${me}.${n}`, objective, target, setting: 'balanced' } })
    app.ui.workspace = 'Military'; app.ui.tab.Military = 'Plans'; await renderAll() }) }, label)
  const quick = [h('button', { id: 'ctx-merge', onclick: run(() => openMerge(id)) }, 'Merge armies here…'),
    own && region ? h('button', { id: 'ctx-transfer', onclick: run(() => startPaint(region)) }, `Transfer provinces into ${region}…`) : null,
    own && region ? plan(`Battle plan: defend ${region}`, 'defend', { regions: [region] }) : null,
    own ? plan('Battle plan: defend the whole country', 'defend_country', null) : null,
    !own && region ? plan(`Battle plan: capture ${region}`, 'capture_region', { regions: [region] }) : null,
    foreign ? plan('Battle plan: capture the whole country', 'capture_country', owner) : null]
  const menu = h('div', { id: 'ctxmenu' }, h('h3', null, `${id} · ${own ? 'your land' : owner ? app.pkg.countries.countries[owner]?.name ?? owner : 'unclaimed'}`), quick,
    Object.entries(menuFor(own)).map(([group, cats]) => sub(group, Object.entries(cats).filter(([, ids]) => ids.length).map(([cat, ids]) => sub(cat, ids.map(item))))))
  document.body.append(menu)
  const place = () => { menu.style.left = `${Math.max(0, Math.min(x, innerWidth - menu.offsetWidth - 4))}px`; menu.style.top = `${Math.max(0, Math.min(y, innerHeight - menu.offsetHeight - 4))}px` }
  place(); menu.addEventListener('toggle', place, true)
  setTimeout(() => document.addEventListener('pointerdown', function away(e) { if (menu.contains(e.target)) return; document.removeEventListener('pointerdown', away); closeContextMenu() }), 0) }
