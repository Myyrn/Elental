// tools/bench.mjs — turn time by part, and state hashes to show that a speed change kept the results.
// node tools/bench.mjs [scenario=elental_shattered] [--turns 10] [--warm 4] [--autopilot] [--wars]
import { readFileSync, existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const argv = process.argv.slice(2), flag = n => argv.includes('--' + n), opt = (n, d) => (flag(n) ? Number(argv[argv.indexOf('--' + n) + 1]) : d)
const name = argv[0] && !argv[0].startsWith('--') ? argv[0] : 'elental_shattered', turns = opt('turns', 10), warm = opt('warm', 4), autopilot = flag('autopilot')
const root = resolve(process.env.ROOT ?? '.'), load = p => import(pathToFileURL(`${root}/${p}`))     // ROOT: measure another checkout
const json = p => JSON.parse(readFileSync(`${root}/${p}`, 'utf8'))
const { EngineClient } = await load('src/client/engineClient.js'), { effectiveRuleset, readPackage } = await load('src/data/loaders/readPackage.js')
const { planAi, runTurn } = await load('src/client/turnJob.js')

const bundle = `scenarios/${name}/${name}_bundle.json`, c = new EngineClient()
const pkg = existsSync(`${root}/${bundle}`) ? json(bundle).docs : await readPackage(async p => json(p), `scenarios/${name}`)
await c.init(pkg, pkg.ruleset ? effectiveRuleset(json('data/ruleset.json'), pkg.ruleset) : json('data/ruleset.json'))

if (flag('wars')) {                                                      // every pair of neighbouring Countries at war
  const P = c.state.world.provinces, ctx = c.ctx(), pairs = new Set()
  for (const [p, v] of Object.entries(P)) for (const n of ctx.derive.worldmap.neighbors(p)) { const o = P[n]?.owner; if (v.owner && o && o !== v.owner) pairs.add([v.owner, o].sort().join(':')) }
  for (const [i, k] of [...pairs].sort().entries()) { const [a, b] = k.split(':'); c.state.war.wars.push({ id: `bench${i}`, a, b, active: true, startedTurn: 0, goals: [] }) } }

const part = new Map(), add = (k, ms) => part.set(k, (part.get(k) ?? 0) + ms)
let counting = false
const timed = (k, f) => (...args) => { const t = performance.now(); try { return f(...args) } finally { if (counting) add(k, performance.now() - t) } }
for (const m of c.modules) for (const [n, f] of Object.entries(m.steps ?? {})) m.steps[n] = timed(`${m.id} step ${n}`, f)

const deps = { modules: c.modules, registry: c.registry }, hashes = [], totals = []
let state = c.state
for (let i = 0; i < warm + turns; i++) {
  counting = i >= warm
  const t0 = performance.now(), ai = planAi(state, c.ruleset, deps), t1 = performance.now()
  state = runTurn({ state, ruleset: c.ruleset, orders: [], ai, autopilot }, deps).state
  const t2 = performance.now()
  if (counting) { add('AI planning', t1 - t0); add('resolution', t2 - t1); totals.push(t2 - t0) }
  hashes.push(createHash('md5').update(JSON.stringify(state)).digest('hex').slice(0, 6)) }

const ms = v => (v / turns).toFixed(0).padStart(6), inSteps = [...part].filter(([k]) => / step /.test(k))
console.log(`${name}: ${turns} turns after ${warm} warm-up${autopilot ? ', autopilot' : ''}${flag('wars') ? ', wars' : ''} (ms per turn)`)
console.log(ms(part.get('AI planning')), 'AI planning')
for (const [k, v] of inSteps.sort((a, b) => b[1] - a[1])) console.log(ms(v), k)
console.log(ms(part.get('resolution') - inSteps.reduce((s, [, v]) => s + v, 0)), `actions, state copy, the rest${autopilot ? ' (and the autopilot plan)' : ''}`)
console.log(ms(totals.reduce((a, b) => a + b, 0)), `total (median ${[...totals].sort((a, b) => a - b)[totals.length >> 1].toFixed(0)})`)
console.log('hashes', hashes.join(' '))
