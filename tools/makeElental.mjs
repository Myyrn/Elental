// tools/makeElental.mjs — writes scenarios/elental/{manifest,world,nations,countries,polity,relations,scenario}.json from the traced map (map.trace.json).
// Usage: node tools/makeElental.mjs   (npm run build:data runs it). Validates against data/ruleset.json; exit code 1 on validation errors.
import { readFileSync, writeFileSync } from 'node:fs'
import { assembleElental } from '../src/worldgen/elental.js'
import { validateAll, hasErrors } from '../src/data/validators/index.js'
const dir = new URL('../scenarios/elental/', import.meta.url), read = u => JSON.parse(readFileSync(u))
const { docs, report } = assembleElental(read(new URL('map.trace.json', dir)))
for (const name of ['manifest', 'world', 'nations', 'countries', 'polity', 'relations', 'scenario']) writeFileSync(new URL(`${name}.json`, dir), JSON.stringify(docs[name]) + '\n')
const issues = validateAll({ ...docs, ruleset: read(new URL('../data/ruleset.json', import.meta.url)) })
console.log(`elental: ${report.land} land provinces (${report.owned} owned), population ${report.population}, ${report.cells} cells, edges ${JSON.stringify(report.edges)}`)
for (const [id, c] of Object.entries(report.countries)) console.log(`  ${id}: capital ${c.capital}, ${c.provinces} provinces (${c.settled} settled), population ${c.population}`)
for (const i of issues.filter(i => i.severity === 'error')) console.log('ERROR', i.id, i.path, i.message)
console.log(`validation: ${issues.filter(i => i.severity === 'error').length} errors, ${issues.filter(i => i.severity === 'warn').length} warnings`)
if (hasErrors(issues) || !report.pass) process.exitCode = 1
