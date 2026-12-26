// kernel/still.js — values shared across one pass whose inputs cannot change. Outside `still`, `once` computes afresh, so nothing goes stale.
export function still(ctx, fn) { if (ctx._still) return fn(); ctx._still = new Map(); try { return fn() } finally { ctx._still = null } }
export function once(ctx, key, make) { const m = ctx._still; if (!m) return make(); let v = m.get(key); if (v === undefined) m.set(key, v = make()); return v }
