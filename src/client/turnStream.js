// client/turnStream.js — several turns in a row in a worker of their own (client/turnWorker.js), handed over one by one. The worker runs on
// ahead of the caller; `close()` terminates it and discards what was not taken. No DOM.
export class TurnStream {
  constructor(spawn, key, job) {
    Object.assign(this, { key, turns: job.turns, results: [], error: null, wake: null, worker: null })
    try {
      const w = this.worker = spawn()
      w.onmessage = ({ data }) => { if (data.turn) this.results.push(data.turn); else if (data.error) this.error = new Error(data.error); else return; this.notify() }
      w.onerror = e => { this.error = new Error(e?.message ?? 'background worker failed'); this.notify() }
      w.postMessage({ id: 1, job })
    } catch (error) { this.error = error } }
  notify() { const w = this.wake; this.wake = null; w?.() }
  /** Turn `i` (0-based) as {state, report, summary}; null if the stream is closed first. */
  async turn(i) {
    for (;;) {
      if (this.closed) return null
      if (i < this.results.length) { const r = this.results[i]; this.results[i] = null; return r }
      if (this.error) throw this.error
      await new Promise(resolve => { this.wake = resolve }) } }
  close() { this.closed = true; this.worker?.terminate(); this.worker = null; this.results = []; this.notify() }
}
