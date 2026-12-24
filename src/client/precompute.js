// client/precompute.js — computes the coming turn in a background worker while the player is still deciding.
// One job at a time, keyed by the queued orders. A job made stale by a new order is killed and replaced; the AI plan, which does not depend on
// the orders, is kept for the whole turn. `invalidate()` must be called whenever the game state changes.
export class Precompute {
  constructor(spawn, { delay = 400 } = {}) { Object.assign(this, { spawn, delay, worker: null, job: null, ai: null, timer: null, seq: 0, broken: false }) }
  /** Start (or keep) the job for this request after `delay` ms without further changes. */
  schedule(request) { clearTimeout(this.timer); if (this.broken) return
    this.timer = setTimeout(() => { this.run(request()).catch(() => {}) }, this.delay) }
  /** Promise of {state, report} for exactly these orders; reuses the running or finished job when the orders are unchanged. */
  run({ state, ruleset, orders, autopilot }) {
    clearTimeout(this.timer)
    const key = JSON.stringify([orders, !!autopilot])
    if (this.job?.key === key) return this.job.promise
    if (this.broken) return Promise.reject(new Error('background worker unavailable'))
    if (this.job && !this.job.settled) this.kill()
    const id = ++this.seq, job = this.job = { id, key, settled: false }
    job.promise = new Promise((resolve, reject) => {
      const fail = error => { job.settled = true; if (this.job === job) this.job = null; reject(error) }
      job.cancel = () => fail(new Error('superseded'))
      try {
        const w = this.worker ??= this.spawn()
        w.onmessage = ({ data }) => { if (data.id !== job.id || job.settled) return
          if (data.ai) this.ai = data.ai
          else if (data.error) fail(new Error(data.error))
          else { job.settled = true; resolve(data.result) } }
        w.onerror = e => { this.broken = true; this.kill(); fail(new Error(e?.message ?? 'background worker failed')) }
        w.postMessage({ id, job: { state, ruleset, orders, autopilot, ai: this.ai } })
      } catch (error) { this.broken = true; fail(error) } })
    return job.promise }
  kill() { this.worker?.terminate(); this.worker = null; const j = this.job; this.job = null; if (j && !j.settled) j.cancel() }
  invalidate() { clearTimeout(this.timer); if (this.job && !this.job.settled) this.kill(); this.job = null; this.ai = null }
}
