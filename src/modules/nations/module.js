// nations/module.js — the Nations module: DERIVES ONLY (no step, no stored state beyond `state.nations` and `countries[c].titularNations`). Spec nations__spec.md.
import { nationIds, share, coreStrength, influence, cores, titularOf, isTitular, sizeAndConcentration, nonTitularCost } from './core.js'
import { statehood } from './statehood.js'
export const nationsModule = { id: 'nations', steps: {}, derive: { nationIds, share, coreStrength, influence, cores, titularOf, isTitular, sizeAndConcentration, nonTitularCost, statehood } }
