// kernel/derive.js — per-epoch memo for derived readouts. bump() at every step boundary.
const isString = a => typeof a === 'string'
export function makeMemo() {
  let cache = new Map()
  return {
    bump() { cache = new Map() },
    // one table per derive; a single string argument (nearly every call) is its own key, so no key text is built
    fn(name, f) { return (...args) => {
      let t = cache.get(name); if (!t) cache.set(name, t = { one: new Map(), many: new Map() })
      const single = args.length === 1 && typeof args[0] === 'string', m = single ? t.one : t.many, k = single ? args[0] : args.length > 1 && args.every(isString) ? args.join('\u0001') : JSON.stringify(args)
      let v = m.get(k); if (v === undefined && !m.has(k)) m.set(k, v = f(...args)); return v } },
  }
}
