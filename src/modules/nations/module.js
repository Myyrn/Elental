// nations/module.js — the Nations module: derives, plus step 8 (decay of the Sympathy modifiers, then Assimilation Drift); no stored state beyond `state.nations`, `countries[c].titularNations` and `countries[c].assimilationPolicy`. Spec nations__spec.md.
import { nationIds, share, coreStrength, influence, cores, titularOf, isTitular, sizeAndConcentration, nonTitularCost } from './core.js'
import { statehood } from './statehood.js'
import { temperament, tickStanding } from './standing.js'
import { dominantNation, assimilationDrift, stepAssimilation } from './assimilation.js'
import { identityMet, needSatisfaction, titularIdentityEase } from './needs.js'
import { stepAutonomy, registerAutonomyActions, autonomyOf, autonomyRefused } from './autonomy.js'
import { rebelOutcome } from './standing.js'
import { policyOf, suppressionCost, accommodationEase, accommodationDraw, fundWeight } from './policy.js'
export const nationsModule = { id: 'nations', steps: { 8: ctx => { tickStanding(ctx); stepAssimilation(ctx); stepAutonomy(ctx) } }, services: { rebelOutcome }, derive: { autonomyOf, autonomyRefused, nationIds, share, coreStrength, influence, cores, titularOf, isTitular, sizeAndConcentration, nonTitularCost, statehood, temperament, dominantNation, assimilationDrift, policyOf, suppressionCost, accommodationEase, accommodationDraw, fundWeight, identityMet, needSatisfaction, titularIdentityEase } }
