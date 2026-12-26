// ui/views/negotiation.js — the modal screen of one Negotiation Session or Peace Conference (ui__kb, Negotiation Screen). The draft is the queued orders of the session.
import { h, badge, bar, card } from '../dom.js'
import { app, renderAll } from '../app.js'
import { geometry, hexPath } from '../hexmap.js'
import { negotiationScreen, negotiationOutlook } from '../../client/negotiationScreen.js'

const TIER = { BenevolentNeutrality: 'benevolent neutrality', Defensive: 'a defensive pact', StandingOffensive: 'a standing offensive alliance', Coalition: 'a coalition', Guarantee: 'a guarantee' }
const AXIS = {
  CultureLanguageSovereignty: (S, H) => `${S} must accept the culture and language of ${H} as official`,
  MilitaryCap: (S, H, t) => `${S} must keep its army under ${t.maxMen ?? 'an agreed size'}${t.maxMen ? ' men' : ''}`,
  ForeignPolicy: (S, H) => `${S} may sign no treaty that ${H} opposes`,
  TradeAccess: (S, H) => `Trade with ${S} is embargoed by ${H}`,
  Fortification: (S, H, t) => (t.mode === 'dismantle' ? `${S} must tear down its fortresses` : `${S} may build no new fortresses`),
  ResourceExportBan: (S, H, t) => `${S} may not export ${t.good ?? 'the named goods'} to ${H}`,
  LaborMigrationBan: (S, H) => `No workers may move between ${S} and ${H}`,
  DomainVeto: (S, H, t) => `${H} may veto the laws of ${S}${t.domains?.length ? ` on ${t.domains.join(', ')}` : ''}` }

/** A term as a sentence about who does what. `names(id)` gives a Country's or province's name; `by` put the term, `other` is the other side. */
export function termText(spec, by, other, names) {
  const N = names, both = `${N(by)} and ${N(other)}`, axes = (S, H) => (spec.axes ?? []).map(g => AXIS[g.axis]?.(N(S), N(H), g.terms ?? {}) ?? `${N(S)}: ${g.axis}`).join('; ')
  const also = (S, H) => (spec.axes?.length ? `: ${axes(S, H)}` : '')
  if (spec.kind === 'Cede') return `${N(spec.recipient === by ? other : by)} cedes ${N(spec.province)} to ${N(spec.recipient)}`
  const deal = spec.kind === 'Cooperation' && spec.axes?.find(g => g.axis === 'TradeAccess')?.terms
  if (deal?.access) return `Trade agreement: ${both} open their markets to each other`
  if (deal?.exemption) return `${both} waive ${deal.exemption}% of the tariffs on each other's goods`
  if (spec.kind === 'MilitaryAccess') return `${N(spec.grantor)} lets the army of ${N(spec.grantor === by ? other : by)} cross its land`
  if (spec.kind === 'Cooperation') return `${both} cooperate in ${(spec.cooperation ?? []).join(', ').toLowerCase() || 'trade'}`
  if (spec.kind === 'Alliance') { if (spec.tier === 'Guarantee') return `${N(spec.guarantor)} guarantees the safety of ${N(spec.guarantor === by ? other : by)}`; return `${both} agree on ${TIER[spec.tier]}${spec.against ? ` against ${N(spec.against)}` : ''}` }
  if (spec.kind === 'Dependency') { const S = spec.overlord === by ? other : by; return `${N(S)} becomes a dependency of ${N(spec.overlord)}${also(S, spec.overlord)}` }
  if (spec.kind === 'Confederation') return `${both} form a confederation`
  if (spec.kind === 'Merger') return `${N(spec.senior === by ? other : by)} joins ${N(spec.senior)} and ceases to exist`
  if (spec.kind === 'Concession') return `Grant the rebels ${spec.entry?.id}: ${JSON.stringify(spec.entry?.value)}`
  if (spec.kind === 'Secession') return 'Let the rebels secede'
  return axes(other, by) }

const signed = x => (x > 0 ? `+${x}` : String(x))
const ui = { id: null, cede: new Set(), give: false, klass: 'obligatory', optIn: new Set(), outlook: null }

export function openNegotiationScreen(id) { Object.assign(ui, { id, cede: new Set(), give: false, optIn: new Set(), outlook: null }); return draw() }
const close = async () => { ui.id = null; document.getElementById('modal').replaceChildren(); await renderAll() }

async function draw() {
  const me = app.me(), d = negotiationScreen(app.client, { id: ui.id, country: me }), host = document.getElementById('modal')
  if (!d) return close()
  const map = await app.q('map'), N = x => map.countries[x]?.name ?? app.client.state.countries[x]?.name ?? map.provinces[x]?.name ?? String(x).replace('p:', 'province '), peace = d.kind === 'peace', open = d.state === 'open'
  const changed = async () => { ui.outlook = null; await draw() }
  const queue = async (type, params) => { await app.client.submit({ actor: { kind: 'government', country: me }, type, params: { id: d.id, ...params } }) }
  const unqueue = async ids => { for (const id of ids) await app.client.removeOrder(id); await changed() }
  const put = async spec => { await queue('putTerm', { term: peace ? { ...spec, class: ui.klass } : spec }); await changed() }
  const button = (text, onclick, props = {}) => h('button', { ...props, onclick }, text)

  const sides = h('div', { class: 'neg-sides' }, d.sides.map(s => h('div', { class: 'neg-side' }, h('div', { class: 'neg-main' }, s.id === me ? `${N(s.id)} (you)` : N(s.id)),
    h('div', { class: 'chips' }, s.participants.map(p => h('span', { class: 'chip' }, N(p)))), open ? h('div', { class: 'muted' }, `satisfaction ${d.satisfaction[s.id]}`, s.id === me ? '' : `, walks out below ${d.walkout}`) : null)))

  const status = t => (t.order ? badge('your draft', 'warn') : peace && t.spec.class === 'optional' ? badge(t.optedIn ? 'optional, accepted' : 'optional, not accepted', t.optedIn ? 'good' : 'muted') : badge('on the table'))
  const line = t => h('div', { class: 'neg-term' }, h('span', null, termText(t.spec, t.by, t.by === me ? d.them : me, N), t.spec.duration ? ` (for ${t.spec.duration} turns)` : ''), h('span', { class: 'muted' }, `put by ${t.by === me ? 'you' : N(t.by)}`), peace ? badge(t.spec.class ?? 'obligatory') : null, status(t),
    t.weight ? h('span', { class: 'muted', title: 'how much this term moves each side\'s satisfaction' }, `weight: you ${signed(t.weight[me])}, them ${signed(t.weight[d.them])}`) : null,
    peace && open && t.by !== me && t.spec.class === 'optional' ? h('label', null, h('input', { type: 'checkbox', checked: ui.optIn.has(t.id), onchange: e => { e.target.checked ? ui.optIn.add(t.id) : ui.optIn.delete(t.id) } }), ' I accept') : null,
    open && t.by === me ? button('✕', async () => { if (t.order) await unqueue([t.order]); else { await queue('removeTerm', { termId: t.id }); await changed() } }, { title: 'take off the table' }) : null)
  const groups = new Map(); for (const t of d.terms) { const k = t.spec.kind === 'Cede' ? `${t.by}|${t.spec.recipient}|${t.spec.class}` : t.id; groups.set(k, [...(groups.get(k) ?? []), t]) }
  const ledger = card('On the table', d.terms.length ? [...groups.values()].map(g => (g.length === 1 ? line(g[0]) : h('details', null, h('summary', null, `${N(g[0].spec.recipient)} receives ${g.length} provinces (${g[0].spec.class})`), g.map(line)))) : h('p', { class: 'muted' }, 'nothing yet'),
    d.removed.map(t => h('div', { class: 'neg-term muted' }, h('s', null, termText(t.spec, me, d.them, N)), badge('removed in draft', 'warn'), button('restore', () => unqueue([t.order])))))

  // cessions (Peace Conference only): the provinces of the ceding party that are not yet on the table
  let cession = null
  if (peace && open && !d.internal) {
    const from = ui.give ? me : d.them, to = ui.give ? d.them : me, taken = new Set(d.terms.filter(t => t.spec.kind === 'Cede').map(t => t.spec.province))
    const free = Object.keys(map.provinces).filter(p => map.provinces[p].owner === from && !taken.has(p)).sort()
    const toggle = p => { ui.cede.has(p) ? ui.cede.delete(p) : ui.cede.add(p); draw() }
    const g = geometry(map.grid), hexes = Object.values(map.hexes).map(x => ({ ...x, p: `p:${x.x},${x.y}` })).filter(x => x.surface === 'land' && [me, d.them].includes(map.provinces[x.p]?.owner))
    const pts = hexes.map(x => g.ctr(x.x, x.y)), x0 = Math.min(...pts.map(p => p[0])) - g.w, y0 = Math.min(...pts.map(p => p[1])) - 2 * g.s
    const canvas = h('canvas', { class: 'neg-map', width: Math.max(...pts.map(p => p[0])) - x0 + g.w, height: Math.max(...pts.map(p => p[1])) - y0 + 2 * g.s,
      onclick: e => { const r = canvas.getBoundingClientRect(), mx = (e.clientX - r.left) * canvas.width / r.width + x0, my = (e.clientY - r.top) * canvas.height / r.height + y0
        const hit = hexes.map(x => { const [cx, cy] = g.ctr(x.x, x.y); return { p: x.p, d: Math.hypot(cx - mx, cy - my) } }).sort((a, b) => a.d - b.d)[0]; if (hit && hit.d < g.s && free.includes(hit.p)) toggle(hit.p) } })
    cession = card('Cede provinces', h('div', { class: 'row' }, h('select', { onchange: e => { ui.give = e.target.value === 'give'; ui.cede.clear(); draw() } }, h('option', { value: 'take', selected: !ui.give }, `${N(d.them)} cedes to you`), h('option', { value: 'give', selected: ui.give }, `You cede to ${N(d.them)}`)),
        button('Cede all', () => { ui.cede = new Set(free); draw() }), button('Clear', () => { ui.cede.clear(); draw() }),
        button(`Add ${ui.cede.size} to the table`, async () => { for (const p of [...ui.cede].filter(p => free.includes(p))) await queue('putTerm', { term: { kind: 'Cede', province: p, recipient: to, axes: [], class: ui.klass } }); ui.cede.clear(); await changed() }, { disabled: !ui.cede.size })),
      h('div', { class: 'neg-cede' }, h('div', { class: 'neg-list' }, free.map(p => h('label', null, h('input', { type: 'checkbox', checked: ui.cede.has(p), onchange: () => toggle(p) }), ` ${N(p)}`))), canvas))
    const paint = () => { const c = canvas.getContext?.('2d'); if (!c) return
      for (const x of hexes) { const [cx, cy] = g.ctr(x.x, x.y), owner = map.provinces[x.p].owner; hexPath(c, cx - x0, cy - y0, g.s); c.globalAlpha = owner === from ? 1 : 0.35; c.fillStyle = map.countries[owner]?.color ?? '#999'; c.fill(); c.globalAlpha = 1
        c.lineWidth = ui.cede.has(x.p) || taken.has(x.p) ? 5 : 1; c.strokeStyle = ui.cede.has(x.p) ? '#fff' : taken.has(x.p) ? '#000' : 'rgba(0,0,0,.3)'; c.stroke() } }
    paint() }

  const offers = open ? card('Add a term', peace ? h('div', { class: 'row' }, 'New terms are ', h('select', { onchange: e => { ui.klass = e.target.value } }, ['obligatory', 'optional'].map(k => h('option', { value: k, selected: ui.klass === k }, k)))) : null,
    h('div', { class: 'neg-actions' }, d.actions.map(a => button(termText(a.spec, me, d.them, N), () => put(a.spec), { disabled: !a.ok, title: a.reason ?? '' }))),
    d.internal ? h('p', { class: 'muted' }, 'Concessions and secession are added with “put term” in the Negotiations card.') : null) : null

  const factors = d.factors ? card('Your leverage over them', Object.entries(d.factors).map(([cat, list]) => h('details', null, h('summary', null, `${cat}: ${d.effects ? d.effects.now[me][cat] : ''}`),
    list.length ? list.map(f => h('div', { class: 'neg-term' }, h('span', null, f.label), h('span', null, signed(f.value)))) : h('p', { class: 'muted' }, 'no factors')))) : null

  const rows = (from, to, keys) => keys.flatMap(([key, label]) => [me, d.them].map(c => h('tr', null, h('td', null, `${c === me ? 'You' : N(c)}: ${label}`), h('td', null, Math.round(from[c][key] * 100) / 100), h('td', null, '→'), h('td', null, Math.round(to[c][key] * 100) / 100),
    h('td', null, signed(Math.round((to[c][key] - from[c][key]) * 100) / 100)))))
  const effects = open ? card('If the table is agreed', d.effects ? h('table', null, rows(d.effects.now, d.effects.after, [['openness', 'border openness, %'], ['economic', 'economic leverage'], ['diplomatic', 'diplomatic leverage'], ['military', 'military leverage'], ['cultural', 'cultural leverage']])) : h('p', { class: 'muted' }, `cannot be estimated: ${d.effectsError}`),
    ui.outlook ? h('div', null, h('b', null, 'Next turn (estimate)'), h('table', null, rows(ui.outlook.without, ui.outlook.with, [['production', 'production'], ['income', 'treasury'], ['subsistence', 'subsistence']])))
      : button('Estimate production and income next turn', async e => { e.target.disabled = true; e.target.textContent = 'simulating…'; await new Promise(r => setTimeout(r, 30))
        try { ui.outlook = negotiationOutlook(app.client, { id: d.id, country: me }); await draw() } catch (err) { e.target.textContent = `cannot be estimated: ${err.message}` } })) : null

  const signQueued = d.draft.some(o => o.type === 'acceptTerms'), leaving = d.draft.some(o => o.type === 'withdrawNegotiation'), edited = d.draft.some(o => o.type === 'putTerm' || o.type === 'removeTerm')
  const foot = h('div', { class: 'row neg-foot' }, open ? [
    button(peace ? 'Sign off' : 'Accept', async () => { await queue('acceptTerms', ui.optIn.size ? { terms: [...ui.optIn] } : {}); await changed() }, { disabled: signQueued || leaving || (!peace && edited), title: !peace && edited ? 'editing the table already signs you off' : '' }),
    button('Withdraw', async () => { await queue('withdrawNegotiation', {}); await changed() }, { disabled: leaving }),
    signQueued ? badge('you sign next turn', 'good') : null, leaving ? badge('you withdraw next turn', 'bad') : null,
    h('span', { class: 'muted' }, d.draft.length ? `Draft: ${d.draft.length} change(s), applied when the next turn is calculated` : 'No changes'),
    button('Discard draft', () => unqueue(d.draft.map(o => o.id)), { disabled: !d.draft.length })] : badge(d.state), button(d.draft.length ? 'Save draft and close' : 'Close', close, { class: 'primary' }))

  host.replaceChildren(h('div', { class: 'sheet neg' }, h('h3', null, peace ? 'Peace Conference' : 'Negotiation'), sides, h('div', { class: 'neg-body' }, h('div', null, ledger, cession, offers), h('div', null, effects, factors)), foot)) }
