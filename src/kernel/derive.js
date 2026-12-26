// kernel/derive.js — per-epoch memo for derived readouts. bump() at every step boundary.
const isString = a => typeof a === 'string'
export function makeMemo() {
  let cache = new Map()
  return {
    bump() { cache = new Map() },
    // one table per derive; a single string argument (nearly every call) is its own key, so no key text is built
    fn(name, f) { return (...args) => {
      let t = cache.get(name); if (!t) cache.set(name, t = { one: new Map(), two: new Map(), many: new Map() })
      if (args.length === 2 && isString(args[0]) && isString(args[1])) {      // two strings (cell x province, province x Nation): nested maps, no key text
        let m2 = t.two.get(args[0]); if (!m2) t.two.set(args[0], m2 = new Map())
        let v = m2.get(args[1]); if (v === undefined && !m2.has(args[1])) m2.set(args[1], v = f(...args)); return v }
      const single = args.length === 1 && typeof args[0] === 'string', m = single ? t.one : t.many, k = single ? args[0] : args.length > 1 && args.every(isString) ? args.join('\u0001') : JSON.stringify(args)
      let v = m.get(k); if (v === undefined && !m.has(k)) m.set(k, v = f(...args)); return v } },
  }
}
