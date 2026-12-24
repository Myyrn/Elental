// ui/views/military.js — Military workspace (ui__kb, Rule 33): Armies | Strength | Mobilization | Wars. Every number comes from the `forces` readout.
import { h, card, tabs, table, fmt, bar, badge } from '../dom.js'
import { select, openDraft, renderAll } from '../app.js'
import { plansTab } from './plans.js'
const goods = g => Object.entries(g).map(([k, v]) => `${k} ${fmt(v, 1)}`).join(', ') || '—'
const cost = c => `${fmt(c.coin, 1)} coin (${goods(c.goods)})`
// current state on the left, bold; red = mobilized, green = demobilized
const both = r => h('span', null, h('b', { class: r.mobilized ? 'red' : 'green', title: 'Current state' }, r.mobilized ? `Mobilized: ${cost(r.on)}` : 'Demobilized: 0 coin'), h('span', { class: 'muted', title: 'The other state' }, r.mobilized ? ' | Demobilized: 0 coin' : ` | Mobilized: ${cost(r.on)}`))
export async function render(app) {
  const u = app.ui, tab = u.tab.Military ?? 'Armies', f = await app.q('forces', { country: app.me() }), go = (label, type, preset) => h('button', { onclick: () => openDraft(type, preset) }, label)
  const head = h('div', { class: 'row toolbar' }, tabs(['Armies', 'Plans', 'Forts', 'Strength', 'Mobilization', 'Wars'], tab, async t => { u.tab.Military = t; await renderAll() }))
  const num = (key, label) => ({ key, label, num: true }), open = async r => { await select('army', r.id); await renderAll() }
  if (tab === 'Armies') return h('div', null, head, card(`Armies (${f.armies.length}) · ${f.total.men} men · strength ${f.total.strength}`, table([{ key: 'id', label: 'army' }, { key: 'position', label: 'at' }, num('men', 'men'), num('strength', 'strength'), num('vanguard', 'vanguard'), num('center', 'center'), num('rearguard', 'rearguard'), { key: 'composition', label: 'composition', render: r => goods(r.composition) }, { key: 'consumption', label: 'consumes per turn', render: r => cost(r.consumption) }, { key: 'supply', label: 'supply', render: r => bar(r.supply) }], f.armies, { onRow: open, empty: 'No armies in the field.' }),
    h('div', { class: 'row' }, go('Field an army', 'fieldUnits'), go('Order move', 'orderMove'), go('Tactic', 'setTactic'), go('Merge', 'mergeArmies'), go('Split', 'splitArmy'))))
  if (tab === 'Plans') return h('div', null, head, await plansTab(app))
  if (tab === 'Forts') { const rows = await app.q('forts', { country: app.me() })
    return h('div', null, head, card(`Forts (${rows.length}) · ${rows.reduce((s, r) => s + r.men, 0)} garrison men at your forts`, table([{ key: 'borders', label: 'borders' }, { key: 'region', label: 'Region' }, { key: 'controller', label: 'controlled by' }, { key: 'type', label: 'type' }, { key: 'state', label: 'state' }, num('men', 'upkeep (garrison men)'), num('strength', 'garrison strength'), num('capacity', 'full strength')], rows, { empty: 'No fortresses.' }),
      h('p', { class: 'muted' }, 'A fortress costs no coin. A garrison is held by a province at war, so two forts of one province share it. Forts are built from Actions › Economy › Building.'))) }
  if (tab === 'Strength') return h('div', null, head, card('Strength by army type', table([{ key: 'pool', label: 'type' }, num('men', 'men'), num('standing', 'standing'), num('levy', 'levy'), num('strength', 'strength'), { key: 'c', label: 'consumes per turn', render: r => cost(r.consumption) }], f.types, { empty: 'No troops.' })), card('Total resource consumption per turn', h('p', null, cost(f.total.consumption))))
  if (tab === 'Mobilization') return h('div', null, head, card('Standing army', h('b', { class: 'red' }, `${f.standing.men} men: ${cost(f.standing.cost)}`), h('div', { class: 'row' }, go('Set standing share', 'setStandingShare'))),
    card('Levies by Region', table([{ key: 'region', label: 'Region' }, num('levy', 'levies in the field'), num('potential', 'can still mobilize'), { key: 'state', label: 'consumption per turn', render: both, sort: r => (r.mobilized ? 1 : 0) }, { key: 'x', label: '', render: r => go(r.mobilized ? 'Demobilize' : 'Mobilize', r.mobilized ? 'demobilize' : 'mobilize') }], f.regions)))
  const m = await app.q('military', { country: app.me() })
  return h('div', null, head, card('Wars', table([{ key: 'a', label: 'attacker' }, { key: 'b', label: 'defender' }, { key: 'state', label: 'state', render: w => (w.ended != null ? `ended t${w.ended}` : w.active ? 'ACTIVE' : 'declared') }], m.wars, { empty: 'At peace.' }), h('div', { class: 'row' }, go('Declare war', 'declareWar'), go('Propose peace', 'proposePeace'), go('Open a Peace Conference', 'openPeaceConference'))),
    card('Occupations', table([{ key: 'province', label: 'province' }, { key: 'occupier', label: 'occupier' }], m.occupations, { empty: 'None.' })), m.blocs.length ? card('Rebel blocs', table([{ key: 'id', label: 'bloc' }, { key: 'status', label: 'status', render: b => badge(b.status) }, { key: 'x', label: '', render: b => (b.status === 'active' && b.country !== app.me() ? go('Recognise', 'recognizeBloc', { bloc: b.id }) : '') }], m.blocs)) : null)
}
