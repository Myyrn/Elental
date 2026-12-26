// ui/views/map.js — Map workspace: lens map (native resolution; Region-resolution values spread over the Region's provinces, never smoothed), Table and Detail modes; right-click menu; province painting.
import { h, card, tabs, table, fmt, ramp, hue } from '../dom.js'
import { TERRAIN, SURFACE, geometry as geom, hexPath, drawEdges } from '../hexmap.js'
import { fit, zoomAt, panBy, toMap, nearestHex } from '../mapview.js'
import { select, renderAll, openDraft } from '../app.js'
import { openContextMenu } from '../contextmenu.js'
import { fortController } from '../../modules/war/forts.js'
const DOUBLE_CLICK_MS = 400
export const LENSES = { Terrain: 'terrain', Owner: 'owner', Population: 'population', Subsistence: 'subsistence', Unrest: 'unrest', Grievance: 'grievance', Goods: 'goods', Roads: 'roads', Commerce: 'commerce', Claims: 'claims', Military: 'military', Cultural: 'cultural', Diplomacy: 'diplomacy' }
export const TIE_COLOR = { cooperation: '#1d8a3a', sanction: '#c62828', dependency: '#ef8a00' }
const opinionColor = t => { const to = t < 0 ? [122, 62, 140] : [43, 108, 196], k = Math.min(1, Math.abs(t)); return `rgb(${[205, 205, 205].map((v, i) => Math.round(v + (to[i] - v) * k))})` }
export async function render(app) {
  const u = app.ui, map = await app.q('map'), lensKey = u.lens, lens = lensKey === 'terrain' || lensKey === 'owner' ? null : await app.q('lens', { lens: lensKey, param: u.lensParam, country: app.me() })
  const rules = app.rules, mil = await app.q('military', { country: app.me() })
  const lensSel = h('select', { id: 'lens', onchange: async e => { u.lens = e.target.value; u.lensParam = u.lens === 'goods' ? 'Grain' : u.lens === 'grievance' ? 'subsistence' : null; await renderAll() } }, Object.entries(LENSES).map(([l, k]) => h('option', { value: k, selected: k === lensKey }, l)))
  const paramSel = lensKey === 'goods' || lensKey === 'grievance' ? h('select', { id: 'lensparam', onchange: async e => { u.lensParam = e.target.value; await renderAll() } }, (lensKey === 'goods' ? rules.goods : rules.needs).map(g => h('option', { value: g, selected: g === u.lensParam }, g))) : null
  const g = geom(map.grid), hexes = Object.values(map.hexes), nationColor = n => hue(n)
  const colour = (hx, id) => { if (hx.surface !== 'land') return SURFACE[hx.surface]
    if (lensKey === 'terrain') return TERRAIN[map.provinces[id].terrain]
    if (lensKey === 'owner') return map.countries[map.provinces[id].owner]?.color ?? '#999'
    if (lensKey === 'cultural') return lens.values[id] ? nationColor(lens.values[id]) : '#777'
    if (lensKey === 'diplomacy') { const owner = map.provinces[id].owner; return owner === app.me() ? map.countries[owner]?.color ?? '#999' : opinionColor((lens.values[id] ?? 0) / lens.max) }
    return ramp((lens.values[id] ?? 0) / lens.max) }
  const marching = (await app.q('armies')).filter(a => a.owner === app.me() && a.destination), routes = (await Promise.all(marching.map(a => app.q('route', { armyId: a.id, to: a.destination })))).filter(r => r?.path)
  const draw = (ctx, scale, shown) => {
    const k = Math.min(1, 2 / scale)
    for (const hx of hexes) { const [cx, cy] = g.ctr(hx.x, hx.y); if (!shown(cx, cy)) continue
      const id = `p:${hx.x},${hx.y}`, sel = u.selected?.kind === 'province' && u.selected.id === id, painted = u.paint?.provinces.includes(id)
      hexPath(ctx, cx, cy, g.s); ctx.fillStyle = painted ? '#ffd000' : colour(hx, id); ctx.fill(); ctx.strokeStyle = sel ? '#fff' : 'rgba(0,0,0,.25)'; ctx.lineWidth = (sel ? 3 : 1) * k; ctx.stroke() }
    const at = id => g.ctr(...id.slice(2).split(',').map(Number)), f = u.filter
    for (const hx of hexes) { const id = `p:${hx.x},${hx.y}`, p = map.provinces[id], [cx, cy] = g.ctr(hx.x, hx.y); if (!p || hx.surface !== 'land' || !shown(cx, cy)) continue
      const one = u.selected?.kind === 'province' ? u.selected.id : null
      if ((one && one !== id) || (f.region && map.regions[id] !== f.region) || (f.nation && p.owner !== app.me())) { hexPath(ctx, cx, cy, g.s); ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fill() }
      const ties = lensKey === 'diplomacy' ? lens.countries[p.owner]?.ties : null
      if (ties?.length) { ctx.save(); hexPath(ctx, cx, cy, g.s); ctx.clip(); ctx.lineWidth = 2.5 * k
        for (let d = -2 * g.s, i = 0; d < 2 * g.s; d += 7, i++) { ctx.beginPath(); ctx.moveTo(cx + d - g.s, cy + g.s); ctx.lineTo(cx + d + g.s, cy - g.s); ctx.strokeStyle = TIE_COLOR[ties[i % ties.length]]; ctx.stroke() }
        ctx.restore() }
      const occ = map.occupations[id]?.occupier
      if (occ && occ !== p.owner) { ctx.save(); hexPath(ctx, cx, cy, g.s); ctx.clip(); ctx.beginPath(); for (let d = -2 * g.s; d < 2 * g.s; d += 7) { ctx.moveTo(cx + d - g.s, cy + g.s); ctx.lineTo(cx + d + g.s, cy - g.s); ctx.moveTo(cx + d - g.s, cy - g.s); ctx.lineTo(cx + d + g.s, cy + g.s) } ctx.strokeStyle = map.countries[occ]?.color ?? '#fff'; ctx.lineWidth = 2 * k; ctx.stroke(); ctx.restore() }
      if (map.capitals.includes(id)) { ctx.beginPath(); ctx.arc(cx, cy, g.s * .45, 0, 7); ctx.strokeStyle = '#fff'; ctx.lineWidth = 4 * k; ctx.stroke() }
      if (map.sieges[id]) { ctx.beginPath(); ctx.arc(cx, cy, g.s * .7, 0, 7); ctx.setLineDash([4, 3]); ctx.strokeStyle = '#ffd000'; ctx.lineWidth = 3 * k; ctx.stroke(); ctx.setLineDash([]) } }
    for (const a of mil.armies.filter(a => a.prev && a.prev !== a.position && a.prev.startsWith?.('p:'))) { const [x, y] = at(a.position), [px, py] = at(a.prev), an = Math.atan2(y - py, x - px); ctx.beginPath(); ctx.moveTo(x + 16 * Math.cos(an), y + 16 * Math.sin(an)); for (const d of [2.6, -2.6]) ctx.lineTo(x + 9 * Math.cos(an) + 6 * Math.cos(an + d), y + 9 * Math.sin(an) + 6 * Math.sin(an + d)); ctx.fillStyle = '#fff'; ctx.fill() }
    for (const a of mil.armies) { const [x, y] = a.position.slice(2).split(',').map(Number), [cx, cy] = g.ctr(x, y), r = 7 * Math.max(k, Math.min(1, 4 / scale)); ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fillStyle = map.countries[a.owner]?.color ?? '#555'; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2 * k; ctx.stroke() }
    drawBorders(ctx, k, shown)
    drawEdges(ctx, g, Object.values(map.edges), k, e => map.countries[fortController(e, map.provinces, map.occupations)]?.color)
    for (const r of routes) { ctx.beginPath(); for (const id of [r.from, ...r.path]) ctx.lineTo(...g.ctr(...id.slice(2).split(',').map(Number))); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3 * k; ctx.setLineDash([6 * k, 4 * k]); ctx.stroke(); ctx.setLineDash([]) } }
  // Borders (ui__kb, Rule 18): Country and Region in every lens; on the Owner lens Region borders are bold too.
  const drawBorders = (ctx, k, shown) => {
    const inner = [], outer = [], near = [[[1,0],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1]], [[1,0],[1,1],[0,1],[-1,0],[0,-1],[1,-1]]]
    for (const hx of hexes) { const id = `p:${hx.x},${hx.y}`, p = map.provinces[id], [cx, cy] = g.ctr(hx.x, hx.y); if (hx.surface !== 'land' || !p || !shown(cx, cy)) continue
      near[hx.y & 1].forEach(([dx, dy], i) => { const n = `p:${hx.x + dx},${hx.y + dy}`, q = map.provinces[n]; if (!q || map.hexes[n]?.surface === 'sea' || map.hexes[n]?.surface === 'lake') return
        const to = q.owner !== p.owner ? outer : map.regions[n] !== map.regions[id] ? inner : null
        if (to) to.push([i, cx, cy]) }) }
    const stroke = (sides, width, style) => { ctx.beginPath(); for (const [i, cx, cy] of sides) for (const [j, m] of [[i, 'moveTo'], [i + 1, 'lineTo']]) { const a = Math.PI / 180 * (60 * j - 30); ctx[m](cx + g.s * Math.cos(a), cy + g.s * Math.sin(a)) }
      ctx.strokeStyle = style; ctx.lineWidth = width * k; ctx.lineCap = 'round'; ctx.stroke() }
    stroke(inner, lensKey === 'owner' ? 4 : 1.5, '#222'); stroke(outer, lensKey === 'owner' ? 7 : 5, '#000') }
  // Scope by clicking (ui__kb, Rules 38-39): one click = the province, a double click = its Region; an army is picked by clicking its marker.
  const pick = async (mx, my, at) => { const best = nearestHex(g, hexes, mx, my), id = best && `p:${best.x},${best.y}`
    if (!id || !map.provinces[id]) return
    const [cx, cy] = g.ctr(best.x, best.y), own = mil.armies.find(a => a.owner === app.me() && a.position === id), onMarker = own && Math.hypot(mx - cx, my - cy) <= g.s * .5
    const double = u.click?.id === id && at - u.click.at < DOUBLE_CLICK_MS, region = map.regions[id], status = document.getElementById('status')
    u.click = double ? null : { id, at }
    const narrow = () => { const f = region && map.provinces[id].owner === app.me() ? { region } : {}      // the politics filter only holds your own Regions
      if (f.region !== u.filter.region || u.filter.nation || u.filter.estate) { u.back.push({ ...u.filter }); u.fwd = []; u.filter = f } }
    if (double) { u.armed = null; status.textContent = ''; narrow(); u.selected = region ? { kind: 'region', id: region } : null; return renderAll() }
    if (u.armed && own?.id !== u.armed) { u.click = null; const r = await app.q('route', { armyId: u.armed, to: id })
      if (!r?.path) { status.textContent = 'no route there'; return }
      await app.client.submit({ actor: { kind: 'government', country: app.me() }, type: 'orderMove', params: { armyId: u.armed, to: id } }); u.armed = null
      status.textContent = `marching: ${r.path.length} step(s)`; return renderAll() }
    if (onMarker) { u.armed = own.id; status.textContent = `${own.id} selected: click a destination (Esc cancels)`; await select('army', own.id); return renderAll() }
    u.armed = null; narrow(); await select('province', id); await renderAll() }
  const hexAt = (mx, my) => { const best = nearestHex(g, hexes, mx, my), id = best && `p:${best.x},${best.y}`; return id && map.provinces[id] ? id : null }
  const context = (mx, my, x, y) => { const id = hexAt(mx, my); if (id && map.provinces[id].terrain !== 'Sea') openContextMenu({ id, province: map.provinces[id], region: map.regions[id], x, y }) }
  // Painting: a press on an unpainted province paints while dragged, on a painted one erases. Only your provinces outside the target Region take paint.
  let erase = false
  const brush = u.paint ? (mx, my, start, redraw) => { const id = hexAt(mx, my), list = u.paint.provinces; if (!id || map.provinces[id].owner !== app.me() || map.regions[id] === u.paint.to) return
    if (start) erase = list.includes(id)
    const i = list.indexOf(id); if (erase && i >= 0) list.splice(i, 1); else if (!erase && i < 0) list.push(id); else return
    document.getElementById('paint-count').textContent = `${list.length} painted`; redraw() } : null
  const paintBar = u.paint ? h('div', { class: 'row', id: 'paintbar' }, h('b', null, `Transfer provinces into ${u.paint.to}`), h('span', { class: 'muted' }, 'click or drag over your provinces'), h('span', { id: 'paint-count' }, `${u.paint.provinces.length} painted`),
    h('button', { class: 'primary', id: 'paint-confirm', onclick: () => u.paint.provinces.length && openDraft('transferProvinces', { to: u.paint.to, provinces: u.paint.provinces.join(',') }) }, 'Confirm…'),
    h('button', { id: 'paint-cancel', onclick: async () => { u.paint = null; await renderAll() } }, 'Cancel')) : null
  const dipLegend = () => [h('span', null, 'their opinion of you: hostile'), h('i', { style: { display: 'inline-block', width: '90px', height: '10px', background: `linear-gradient(90deg, ${opinionColor(-1)}, ${opinionColor(0)}, ${opinionColor(1)})` } }), h('span', null, 'friendly · stripes:'),
    Object.entries(TIE_COLOR).map(([t, c]) => h('span', { class: 'chip', style: { borderColor: c } }, t)), Object.entries(lens.countries).map(([id, c]) => h('span', { class: 'chip' }, `${map.countries[id]?.name ?? id}: ${c.opinion}${c.notes.length ? ` (${c.notes.join(', ')})` : ''}`))]
  const legend = h('div', { class: 'legend' }, lensKey === 'diplomacy' ? dipLegend() : lens && lens.max > 0 && lensKey !== 'cultural' ? [h('span', null, '0'), h('i', { class: 'grad' }), h('span', null, fmt(lens.max, 1))] : lensKey === 'owner' ? Object.entries(map.countries).map(([id, c]) => h('span', { class: 'chip', style: { borderColor: c.color } }, c.name)) : lensKey === 'cultural' ? [...new Set(Object.values(lens.values).filter(Boolean))].map(n => h('span', { class: 'chip', style: { borderColor: nationColor(n) } }, n)) : null)
  const modes = tabs(['Map', 'Table', 'Detail'], u.mapMode, async m => { u.mapMode = m; await renderAll() })
  const provRows = Object.entries(map.provinces).map(([id, p]) => ({ id, owner: p.owner, terrain: p.terrain, population: Math.round(p.population), value: lens ? lens.values[id] : null, region: map.regions[id] }))
  const body = u.mapMode === 'Table' ? card('Provinces', table([{ key: 'id', label: 'province' }, { key: 'owner', label: 'owner' }, { key: 'terrain', label: 'terrain' }, { key: 'region', label: 'region' }, { key: 'population', label: 'pop', num: true }, ...(lens ? [{ key: 'value', label: lensKey, num: true, render: r => fmt(r.value, 1) }] : [])], provRows, { sortKey: 'population', onRow: async r => { await select('province', r.id); await renderAll() }, selected: r => u.selected?.id === r.id }))
    : u.mapMode === 'Detail' ? card('Selected province', u.selected?.kind === 'province' ? h('p', null, 'See the docked panel for the full province card.') : h('p', { class: 'muted' }, 'Click a hex first.')) : mapViewport(u, g, draw, pick, context, brush)
  return h('div', null, h('div', { class: 'row toolbar' }, 'Lens', lensSel, paramSel, modes), paintBar, legend, body)
}
/** The map in its own viewport: wheel zooms toward the cursor, drag pans, two fingers pinch; the view survives re-renders (app.ui.mapView). */
function mapViewport(u, g, draw, pick, context, brush) {
  const cv = h('canvas', { id: 'map' }), box = h('div', { id: 'mapview', title: 'Wheel: zoom · drag: pan · drag the lower right corner to resize' }, cv)
  if (u.mapHeight) box.style.height = `${u.mapHeight}px`
  const size = () => ({ w: box.clientWidth, h: box.clientHeight }), at = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] }
  let frame = 0
  const paint = () => { frame = 0; const v = size(); if (!v.w || !v.h) return
    const view = fit(u.mapView, g, v), dpr = window.devicePixelRatio || 1, ctx = cv.getContext('2d'), W = Math.round(v.w * dpr), H = Math.round(v.h * dpr)
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H }
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H)
    const k = view.scale * dpr; ctx.setTransform(k, 0, 0, k, W / 2 - view.cx * k, H / 2 - view.cy * k)
    const [x0, y0] = toMap(view, v, 0, 0), [x1, y1] = toMap(view, v, v.w, v.h), m = 2 * g.s
    draw(ctx, view.scale, (x, y) => x > x0 - m && x < x1 + m && y > y0 - m && y < y1 + m) }
  const redraw = () => { frame ||= requestAnimationFrame(paint) }
  const set = view => { u.mapView = view; redraw() }
  const zoom = (factor, x, y) => { const v = size(); set(zoomAt(u.mapView, g, v, factor, x ?? v.w / 2, y ?? v.h / 2)) }
  cv.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(-e.deltaY * (e.deltaMode === 1 ? 16 : 1) * 0.0015), ...at(e)) }, { passive: false })
  const pointers = new Map(); let moved = 0
  cv.addEventListener('contextmenu', e => { e.preventDefault(); pointers.clear(); const v = size(); context(...toMap(fit(u.mapView, g, v), v, ...at(e)), e.clientX, e.clientY) })
  const paintAt = (e, start) => { const v = size(); brush(...toMap(fit(u.mapView, g, v), v, ...at(e)), start, redraw) }
  let painting = false
  cv.addEventListener('pointerdown', e => { if (e.button) return; if (brush) { painting = true; cv.setPointerCapture(e.pointerId); return paintAt(e, true) } if (!pointers.size) moved = 0; pointers.set(e.pointerId, at(e)); cv.setPointerCapture(e.pointerId) })
  cv.addEventListener('pointermove', e => { if (painting) return paintAt(e, false); const p = pointers.get(e.pointerId); if (!p) return
    const q = at(e), other = [...pointers].find(([id]) => id !== e.pointerId)?.[1], dist = a => Math.hypot(a[0] - other[0], a[1] - other[1])
    moved += Math.hypot(q[0] - p[0], q[1] - p[1]); pointers.set(e.pointerId, q)
    if (other) { moved += 5; zoom(dist(q) / (dist(p) || 1), (q[0] + other[0]) / 2, (q[1] + other[1]) / 2) }
    else if (moved >= 5) { const v = size(); set(panBy(fit(u.mapView, g, v), g, v, q[0] - p[0], q[1] - p[1])) } })
  cv.addEventListener('pointerup', e => { painting = false; if (!pointers.delete(e.pointerId) || pointers.size || moved >= 5) return
    const v = size(); pick(...toMap(fit(u.mapView, g, v), v, ...at(e)), e.timeStamp) })
  cv.addEventListener('pointercancel', e => { painting = false; pointers.delete(e.pointerId) })
  new ResizeObserver(() => { if (!box.isConnected) return; if (box.style.height) u.mapHeight = box.offsetHeight; redraw() }).observe(box)
  const btn = (label, title, fn) => h('button', { title, onclick: fn }, label)
  return h('div', { class: 'card', id: 'mapwrap' }, h('div', { class: 'row' }, btn('+', 'Zoom in', () => zoom(1.5)), btn('−', 'Zoom out', () => zoom(1 / 1.5)), btn('Fit', 'Whole map', () => set(null)), h('span', { class: 'muted' }, 'wheel: zoom · drag: pan · right-click: actions')), box)
}
