// client/readoutsDiplomacy.js — the Negotiation Session as a UI query (UI Rule 4: derived readouts only). Merged into the query table by EngineClient. WRITTEN, NOT YET RUN.
const r2 = x => Math.round(x * 100) / 100
export const diplomacyReadouts = {
  /** The Country's negotiation sessions, open ones first, newest first: terms (id, by, spec), sign-offs (`accepted` a/b), satisfaction and walk-out of both sides (open sessions), the meter of the OTHER side (exact in alpha, stamp `live`),
   *  and for closed ones the state, who closed it, the reason, the withdrawal mark and the per-term result. `a` is the Country that opened the session. */
  negotiations(client, ctx, { country }) {
    const num = n => parseInt(String(n.id).replace(/\D/g, ''), 10) || 0, pair = o => o && { a: r2(o.a), b: r2(o.b) }
    return ctx.derive.diplomacy.negotiations(country).map(n => ({ ...n, satisfaction: pair(n.satisfaction), walkout: pair(n.walkout), meter: n.meter && { ...n.meter, satisfaction: r2(n.meter.satisfaction), walkout: r2(n.meter.walkout) } }))
      .sort((x, y) => (x.state === 'open' ? 0 : 1) - (y.state === 'open' ? 0 : 1) || num(y) - num(x)) },
}
