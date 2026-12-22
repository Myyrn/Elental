// client/turnWorker.js — module worker: resolves turns off the page's thread (client/precompute.js).
import { handleJob, makeDeps } from './turnJob.js'
const deps = makeDeps()
self.onmessage = e => handleJob(e.data, m => self.postMessage(m), deps)
