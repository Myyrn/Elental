// nations/module.js — the Nations module: derives, plus step 8 (decay of the Sympathy modifiers); no stored state beyond `state.nations` and `countries[c].titularNations`. Spec nations__spec.md.
import { nationIds, share, coreStrength, influence, cores, titularOf, isTitular, sizeAndConcentration, nonTitularCost } from './core.js'
import { statehood } from './statehood.js'
import { temperament, tickStanding } from './standing.js'
export const nationsModule = { id: 'nations', steps: { 8: tickStanding }, derive: { nationIds, share, coreStrength, influence, cores, titularOf, isTitular, sizeAndConcentration, nonTitularCost, statehood, temperament } }
