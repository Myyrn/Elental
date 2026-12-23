// ui/mapview.js — zoom and pan of the map viewport, as pure maths (tested in Node). Spec: ui__spec.md, Grid (rendering).
// A view is {scale, cx, cy}: screen pixels per map unit and the map point at the middle of the viewport. null = bird view.
// g = hexmap geometry, v = viewport {w, h} in CSS pixels.
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x))

/** Zoomed all the way out the whole map fits; all the way in one hex fills the viewport. */
export function limits(g, v) { const min = Math.min(v.w / g.W, v.h / g.H); return { min, max: Math.max(min, Math.min(v.w / g.w, v.h / (2 * g.s))) } }
/** Scale within the limits; an axis on which the map fits is centred, otherwise the edge of the viewport stays on the map. */
export function fit(view, g, v) {
  const { min, max } = limits(g, v), scale = clamp(view?.scale ?? min, min, max)
  const axis = (c, size, px) => (size * scale <= px ? size / 2 : clamp(c ?? size / 2, px / 2 / scale, size - px / 2 / scale))
  return { scale, cx: axis(view?.cx, g.W, v.w), cy: axis(view?.cy, g.H, v.h) }
}
export const toMap = (view, v, x, y) => [view.cx + (x - v.w / 2) / view.scale, view.cy + (y - v.h / 2) / view.scale]
/** Zoom by `factor`, keeping the map point under the screen point (x, y) where it is (as far as the edges allow). */
export function zoomAt(view, g, v, factor, x, y) {
  const a = fit(view, g, v), [mx, my] = toMap(a, v, x, y), { min, max } = limits(g, v), scale = clamp(a.scale * factor, min, max)
  return fit({ scale, cx: mx - (x - v.w / 2) / scale, cy: my - (y - v.h / 2) / scale }, g, v)
}
export const panBy = (view, g, v, dx, dy) => fit({ scale: view.scale, cx: view.cx - dx / view.scale, cy: view.cy - dy / view.scale }, g, v)
export function nearestHex(g, hexes, mx, my) {
  let best = null, bd = Infinity
  for (const h of hexes) { const [cx, cy] = g.ctr(h.x, h.y), d = (cx - mx) ** 2 + (cy - my) ** 2; if (d < bd) { bd = d; best = h } }
  return bd <= g.s * g.s ? best : null
}
