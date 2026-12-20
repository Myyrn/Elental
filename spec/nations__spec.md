# Nations — Specification

KB: `kb/nations__kb.md`. Mirror of its `##/###` headings; cross-references live in kb only. Bootstrapped 2026-11-14 from kb rev 1 and `src/` (until 2026-12-09 there was **no Nations module**; `src/modules/nations/` now holds the derives and `setTitularNations`, and Nations is otherwise data in `state.nations`, read through `worldmap` derives and mutated by `worldmap/population.js`). Sources: `src/data/loaders/buildState.js`, `src/modules/worldmap/{module,population,regions}.js`, `src/modules/economics/teaching.js`, `src/modules/diplomacy/readouts.js`, `src/modules/war/internal.js`, `src/editor/generators.js`, `tests/population.test.js`, `tests/worldmap.test.js`; scenario schemas in `scenario_schemas__spec.md`, generator in `worldgen__spec.md`. Where code and the old `modules__spec.md` text disagree, **code wins** (**code-led**; the Nations text there is superseded). Anything the kb does not state is **(spec decision)** (pending OK); not-yet-written code is **(target)**. Shared scale: Sympathy, Foreign Standing and need satisfaction are values in [0,1] or signed modifiers as in Internal Politics.

## Data Structures

State and conventions:
```js
state.nations = { presence: Record<provId, Record<NationId, number /*people, not a share*/>>,
                  affinity: Record<NationId, Record<pool, number>> }               // copied from scenario `nations.json` by buildState; also `temperament: Record<NationId, number>` (buildState) and `standing?: Record<'nation>country', ModifierStack>` (written in play), 2026-12-10
// scenario doc nations.json = { nations: Record<NationId, {name, color, reactionTemperament, poolAffinity, prefTraits}>, presence }   (scenario_schemas__spec.md)
// buildState copies only `presence` and `poolAffinity -> affinity` and `reactionTemperament -> temperament`; name, color, prefTraits are NOT in `state` (editor/UI read the scenario docs)
ctx.derive.worldmap.presence(p, nation) = state.nations.presence[p]?.[nation] ?? 0
cell.nation = NationId on every polity cell (Actor = (Nation, Estate, Region))
T = ctx.T            // every number is a tuning key
```

### Nation
Code: `state.nations` keys; `cell.nation` (`polity/cellstate.js`); scenario `nations.json`
- A Nation is an id with data in the scenario document and the keys of `presence` and `affinity`; it has no territory and no statehood. Cells carry it as the first component of their key. Countries own statehood (`countries__spec.md`).
- **(code-led)** Name, colour and Preference traits (`prefTraits`, keyed by the Portrait axes `extraction_investment`, `homogenizing_pluralist`, `fervor_secular`, `ruthlessness_restraint`, `conservatism_reformism`) are scenario data only, and the seeding of cell preferences from `prefTraits` was **not verified** (`data/loaders`, `editor/generators.js`).
- Tests: Nation-keyed cells and presence are exercised throughout `tests/population.test.js` and `tests/worldmap.test.js` (test names not re-verified).

### Population Presence
Code: `state.nations.presence`; `worldmap/module.js` (`presence`, `cellProvShare`, `step8` split), `worldmap/population.js` (`stepPopulation`), `editor/generators.js` (`normalisePresence`)
```js
presence[p][n] = number of people of Nation n in province p                    // (code-led) a count, not a share; the share is derived
share(p, n) = presence[p][n] / Σ_m presence[p][m]                                // derived
invariant: Σ_n presence[p][n] ≈ province.population, tolerance 0.1% (the editor's normalisePresence rescales; stepPopulation keeps both in step)
cellProvShare(cellKey, p) = presence[p][nation] / Σ_{q ∈ regionProvinces(region)} presence[q][nation]   // falls back to 1/|provinces| when the Nation has no presence in the Region
stepPopulation (step 8, before the Region pass): delta = cell.population × pop.growth × f(satisfaction);  growth spreads over the Region's habitable provinces by presence (water-filled, capped by each province's density ceiling);  decrease removes pro rata to presence;  presence[p][n] and province.population move together
step8 Region split: for each cell, shares[newRegion] = Σ over its old provinces of presence share; cell stocks are split by splitCell(cell, shares) and merged by mergeCells (Nations supplies the numbers, World Map computes the split — Rule 9)
```
- Minority/diaspora are the same data at lower presence (several Nations per province).
- **(code-led)** presence changes only through natural growth (`stepPopulation`); migration, settlement and assimilation transfers are **not in code** (World Map's migration target; assimilation below).
- Tests: `tests/population.test.js` (growth, invariants, Region split) — test names not re-verified.

### Core (emergent, computed)
Code: `nations/core.js` (`share`, `coreStrength`, `influence`, `cores`, derives via `derive.nations`; written and green 2026-12-09, `tests/nations.test.js`); worldgen uses a seeding version (`worldgen__spec.md` stage 10: `cores = farthestPointSampling`, presence share `exp(−d/λ) × arableScore`) that is generation-time only, not a runtime derive
```js
// Nations derives, never stored (Rule 1); formulas are (spec decision), coefficients numbers pass
coreStrength(n, p) = presence[p][n] × share(p, n) ^ T('core.shareExp')
influence(n, p)    = max over q of coreStrength(n, q) × exp(−dist(p, q) / T('core.lambda'))          // dist in hex steps (worldmap neighbours)
cores(n)           = local maxima of coreStrength over the province graph (several allowed, none stored)
```
- **(spec decision, 2026-12-09)** `cores(n)`: a province with positive strength that no neighbour beats; an exact tie goes to the lowest province id, so a plateau has one core. Keys `core.shareExp` (1) and `core.lambda` (3) are in `tuning.defaults.json` (placeholders).
- Consumers (all target): Assimilation Drift, the UI Cultural lens (`ui__kb.md`), Diplomacy's `nationalism` CB uses presence directly (below), not cores.

### Titular Nation (set, settled 2026-11-02)
Code: `state.countries[c].titularNations: NationId[]` (no cap); consumers `diplomacy/readouts.js` (`activeCBs` nationalism, `closeness` kin); `war/internal.js` sets the titular of a seceded Country
```js
nationalism CB (structural, derived): holder's titularNations have presence share ≥ T('cb.nationalism.share') in some foreign province → {tier: 'Rights', reason: 'nationalism', class: 'structural'}
closeness kin: observer and victim share a titular Nation → T('closeness.kin')
secession (internal.js): Free Country gets titularNations = [the bloc's most populous Nation]
```
- **In code since 2026-12-09** (`nations/actions.js`, `nations/core.js`, `tests/nations.test.js`; **(spec decision), awaiting OK**): `setTitularNations {nations}` — event, public, gate `Veto.autonomyTitular` (the domain id is `autonomyTitular`), valid when it names known Nations (at least one, no repeat) and changes the set; a newly titular Nation gets a Prestige+ modifier (`titular.prestige`, decay `titular.decay`) on its cells in the Country; its `impact` is a loss of `titular.impact` for a cell of a Nation that stops being titular and a relief of the same size for one that becomes titular (the usual acceptance / Veto path). `nonTitularCost` is derived (`derive.nations.nonTitularCost(cellKey)`, concentration read as Σ_p (presence in p / the Nation's people in the Country)²) and added to the `identity_autonomy` shortfall in `polity/step.js` `updateGrievance`; **`titular.cost` is 0 in `tuning.defaults.json`, so it changes nothing until the numbers pass**.
- **In code since 2026-12-12, tested 2026-12-12 (`tests/nations_needs.test.js`; proposed)**: the Identity+ bonus (`nations/needs.js` `titularIdentityEase` = `titular.identity` × `identityMet`, subtracted from the Identity/Autonomy shortfall in `updateGrievance`; `titular.identity` 0 code default, so off).
- Forced change under dependency: `forceTitularNations` (`countries__spec.md`, Sovereignty & Dependency).
```js
// in code (`nations/core.js`)
nonTitularCost(cell) = !titular(country, cell.nation) ? T('titular.cost') × size(cell.nation, country) × concentration(cell.nation, country) : 0      // size = Nation population share in the Country, concentration = Σ_p presence share²
// adds to the Identity/Autonomy shortfall in updateGrievance (internal_politics spec)
```

### Sympathy (computed, not stored)
Code: the value is read through `countries/standing.js` `sympathy`, which since 2026-12-12 (proposed) adds the delivered-need term from `nations/needs.js`; the stored modifier stack is written and decayed by `nations/standing.js` (`pushStanding`, `tickStanding` at step 8), 2026-12-10, not run
```js
sympathy(n, c) = baseNeedSatisfaction(n, c) + stack(state.nations.standing[`${n}>${c}`])      // stack: kernel/modifiers.js ModifierStack, decaying (Rule 5)
```
```js
identityMet(cell) = clamp01(delivered.identity_autonomy / target.identity_autonomy), null without a target      // written by economics/nonmaterial.js
needSatisfaction(n, c) = Σ population × identityMet / Σ population over n's cells in c that have a target, null when none      // (spec decision, 2026-12-12)
needTerm(n, c) = T('standing.need') × (needSatisfaction − 0.5), 0 when null      // added to the stand-in sympathy; `standing.need` 1, code default
```
- The value is derived on read; the decaying modifier stack is the only stored piece (**(spec decision)**, same pattern as `diplomacy.leverage`). `baseNeedSatisfaction` (how well Country c serves Nation n's cultural needs: titular status, treatment of its cells there, delivered culture) and its coefficients are open (numbers pass); standing modifiers are pushed by events (treatment, support of a kin Nation).
- Per (Nation, Country) pair; nothing aggregates back (Internal Politics' Foreign Standing reads it as base; **not in code**).

### Reaction Temperament
Code: `buildState` copies `reactionTemperament` to `state.nations.temperament` (1 when absent); `nations/standing.js` `temperament`, `pushStanding` (2026-12-10, not run)
- A per-Nation scalar ≥ 0 that multiplies the **magnitude** of the standing modifiers a Nation takes from treatment events (never the influence decay by distance, Rule 6); other consumers (grievance accumulation of the Nation's cells) await the designer's OK.
- The only treatment event so far (confirmed 2026-12-11): `setTitularNations` pushes `+titular.impact` for an added Nation and `−titular.impact` for a removed one, × temperament, decaying by `titular.decay` (both keys reused).

### Nation pool affinity (settled 2026-11-02)
Code: `state.nations.affinity[nation][pool]` (from `poolAffinity`); `economics/teaching.js`; `nations/profile.js` (`defaultLaborProfile`)
```js
Teaching deficit weight(pool) = deficit(pool) × (state.nations.affinity[nation]?.[pool] ?? 1)           // biases conversion toward the Nation's leanings (economics__spec.md, Teaching)
default labour profile(cell) = defaultLaborProfile(estates[estate].labourShare, affinity[nation])   // nations/profile.js; share[p] × (affinity[p] ?? 1), renormalised to the template total; a pool absent from the template stays absent; used by buildState
```
- Data on existing quantities, no new mechanic; no other non-political traits.

### Assimilation Drift
Code: `nations/assimilation.js` (`dominantNation`, `assimilationDrift`, `stepAssimilation` at step 8); `nations/policy.js` (`policyOf`, `suppressionCost`, `accommodationEase`, `accommodationDraw`, `fundWeight`, `setAssimilationPolicy`); 2026-12-11, no test
```js
// passive drift confirmed 2026-12-11; coefficients numbers pass
dominantNation(region) = the Nation with the largest presence summed over the Region (tie: lowest id), with its share
drift(cell) = T('assim.k') × (clamp(sympathy(cell.nation, country), −1, 1) + 1) / 2 × remoteness(cell.nation, region) × dominant share        // share of the cell moved per turn, in [0, 1]
remoteness = presence-weighted mean over the Region's provinces of 1 − exp(−distance to the Nation's nearest core / core.lambda)
on drift: moved = transferCohort(cell, cellKey(dominant, sameEstate, sameRegion), drift)                  // pro-rata stocks
          presence moves from the cell's Nation to the dominant one in the Region's provinces, pro rata; province totals unchanged
          the joined cell gains a decaying prefMods entry = (pref of the source − its own) × moved / its population, within pref.modRange, decay pref.modDecay
no drift: assim.k = 0 (default); unowned Region; the cell is of the dominant Nation; the dominant Nation has no cell of that Estate there
// suppression (confirmed 2026-12-11)
setAssimilationPolicy {nation, policy: suppress | accommodate | fund_culture | none}       // public event, Veto domain autonomyTitular; stored in countries[c].assimilationPolicy
  drift × (1 + assim.suppress.boost) while suppressed
  identity_autonomy shortfall += assim.suppress.cost on the Nation's cells in the Country (polity updateGrievance)
  Sympathy event: −assim.suppress.impact when it begins, + when lifted, × temperament, decay titular.decay
  Veto impact: cost / relief assim.suppress.impact for those cells; Portrait: Homogenizing on suppress, Pluralist on lifting
// accommodation (proposed 2026-12-11, awaiting OK)
  drift × max(0, 1 − assim.accommodate.slow)
  identity_autonomy shortfall −= assim.accommodate.ease on the Nation's cells in the Country (floored at 0 with the rest)
  Coordination draw: assim.accommodate.coord per accommodated Nation, charged at step 6 after propaganda, before the slate
// fund_culture (confirmed 2026-12-11)
  drift × max(0, 1 − assim.fund.slow)
  fundWeight(cell) = assim.fund.weight on the Nation's cells in the Country, else 1; read by economics/nonmaterial.js (the Identity/Autonomy share-out)
// any policy change, between any two policies
  level = suppress: −assim.suppress.impact | none: 0 | accommodate: +assim.accommodate.impact | fund_culture: +assim.fund.impact
  Sympathy event = level(new) − level(old); Veto impact: cost if negative, relief if positive; Portrait: Homogenizing if negative, Pluralist if positive
// target, not in code
language_policy: built (`policy.js`; keys `assim.language.{cost,boost,impact}`; kb: Language policy, confirmed 2026-12-17; **post-alpha** by designer 2026-12-17: not offered in the UI form, not used by the AI, engine code kept)
```
- All drifts of a turn are read from the state before any is applied. `assim.k` the `assim.suppress.*` keys (0.5, 1, 0.2) and `assim.accommodate.{ease, slow, impact, coord}` (0.25, 0.5, 0.2, 2) and `assim.fund.{weight, slow, impact}` (2, 0.5, 0.2) are code defaults, not in `tuning.defaults.json`.

### Statehood Pathway
Code: the precondition readout `nations/statehood.js` (`derive.nations.statehood(nation, country)`, written 2026-12-10, **no test, not run**; the reading and thresholds confirmed 2026-12-10); the result side `war/internal.js` (Free Country from a rebel bloc), `diplomacy/actions.js` `recognizeBloc` (`state.diplomacy.recognition`)
```js
statehood(n, c) = {nation, country, size, concentration, sympathy, questions, conditions, ready}      // derived, never stored; triggers nothing
  stateless    = n is titular in no Country
  concentrated = size(n, c) > 0 && concentration(n, c) ≥ T('state.conc')        // sizeAndConcentration above
  lowSympathy  = derive.countries.sympathy(n, c) ≤ T('state.low')               // the alpha stand-in for Sympathy
  pressure     = questions.length > 0      // live identity_autonomy Questions of n's cells in c
  ready        = all four
// result side (code): a rebel bloc that wins (internal armed conflict, war__spec.md) forms `free-<bloc>` with titularNations = [its largest Nation], the parent's law copied, a new Government record
```
- **Confirmed 2026-12-10**: any live `identity_autonomy` Question counts as internal pressure, at any escalation rung; keys `state.conc` (0.5) and `state.low` (0.2) are placeholders held as code defaults (`STATEHOOD_DEFAULTS`), not yet in `tuning.defaults.json`.
- The same event as Internal Politics' Faction rebellion and the recognition route (Rule 8); no autonomy step (an `autonomy-titular` Veto concession) exists yet, and nothing reads the readout (no UI, no AI).

### Placeholder world (alpha scenario seed — 2026-11-09)
Code: none — data; `scenarios/alpha/` currently holds only `tuning.defaults.json`, `scenarios/demo/` the demo (Vantirians, Kerin, Dornish)
- To author (target): `nations.json`, `countries.json`, `polity.json` for the five Countries of the kb table through the editor/worldgen (`scenario_editor__spec.md`, `worldgen__spec.md`). Axis mapping for `prefTraits` (+ = Pole A): Ruthlessness → `ruthlessness_restraint`, Conservatism → `conservatism_reformism`, Extraction → `extraction_investment`, Homogenizing → `homogenizing_pluralist`, Fervor → `fervor_secular`; Country-level baselines seed Estate cells' `pref` (Internal Politics: Preference vector). Estate recostumes (Overlords/Slaves, Burghers, Clergy…) are `polity.json` Estate configurations (`defaultRights`, `defaultDuties`, `laborProfile`).
- **Open (kb)**: Retlaytiland has no named Nation (the table shows "—"; a placeholder id is needed before authoring); Alatyr's terrain is unspecified; all values await the numbers pass.

## Rules
Code: per-rule notes
1. Cores are derived on read, never stored (code: `nations/core.js`).
2. Multiple cores per Nation: `cores(n)` = every local maximum (code).
3. Titular status is a Country policy: `titularNations` (set); setter `setTitularNations` (code, awaiting OK).
4. Sympathy is per (Nation, Country) pair (target).
5. Standing modifiers decay (`tickStanding`, step 8).
6. Reaction Temperament scales magnitude only (`pushStanding`).
7. Assimilation = drift + active policy; suppression carries an Identity cost (target).
8. Statehood Pathway = Faction rebellion = recognition route: the result side exists (`war/internal.js`, `recognizeBloc`); the preconditions are a readout only (`nations/statehood.js`).
9. Region-fracture divisor: `presence` (code; `step8`, `cellProvShare`).
10. Several titular Nations; Identity bonus needs delivered culture (set exists; effects target).
11. Pool affinity biases Teaching and the default labour profile (code, `nations/profile.js`, used by `buildState`).
12. Assimilation transfers to the dominant Nation's cell of the same Estate and Region with pro-rata stocks (target).
13. Placeholder world is scenario data (not yet authored in `scenarios/alpha/`).

## Status
- **Implemented**: `state.nations` (presence, affinity); `presence`/`cellProvShare` derives; presence kept in step with province population by `stepPopulation`; Region split by presence share; Teaching weighted by affinity; titular set read by Diplomacy (nationalism CB, kin closeness); Free Country formation with a titular Nation.
- **Written and green 2026-12-09** (`tests/nations.test.js`, 6 tests): the `nations` module (derives only: `share`, `coreStrength`, `influence`, `cores`, `titularOf`, `isTitular`, `sizeAndConcentration`, `nonTitularCost`), `setTitularNations`, the non-titular cost hook in `updateGrievance` (off at `titular.cost` 0); keys `core.shareExp`, `core.lambda`, `titular.cost`, `titular.prestige`, `titular.decay`, `titular.impact`. **Awaiting OK**: the action's shape and its `impact`, the concentration reading, the plateau tie rule.
- **Written 2026-12-10, no test, not run**: the Statehood Pathway precondition readout (`nations/statehood.js`). Confirmed the same day: the pressure reading and the two thresholds.
- **Written 2026-12-10, no test, not run**: Reaction Temperament in state, the Sympathy modifier stack and its decay, the titular treatment event (confirmed 2026-12-11).
- **Written 2026-12-11, no test**: passive Assimilation Drift (`nations/assimilation.js`), off at `assim.k` 0. Formula and the missing-cell rule confirmed the same day.
- **Written 2026-12-11, no test**: the suppression policy (`nations/policy.js`). Effects and numbers confirmed the same day.
- **Written 2026-12-11, no test**: the accommodation policy (`nations/policy.js`, step 6 draw). Awaiting OK.
- **Written 2026-12-11, no test**: the `fund_culture` policy (`nations/policy.js`; the share-out is Economics', `economics/nonmaterial.js`). Confirmed the same day.
- **Written 2026-12-12, tested the same day (`tests/nations_needs.test.js`, `tests/nations_standing.test.js`)**: Sympathy's delivered-need term and the titular Identity bonus (`nations/needs.js`: `identityMet`, `needSatisfaction`, `titularIdentityEase`). Awaiting OK.
- **Confirmed by the designer 2026-12-17**: `language_policy` (`policy.js`; keys `assim.language.{cost,boost,impact}`); the autonomy step (`nations/autonomy.js`, step 8: `countries[c].autonomy[nation] = {status: demanded|refused|granted, since}`, action `answerAutonomy {nation, grant}`, keys `autonomy.answerTurns`, `autonomy.impact`; War sets a bloc's goal to independence for a refused Nation's cell); rebel outcomes as treatment events (`standing.js rebelOutcome`, called by `war/internal.js endBloc`, key `treat.rebels.impact`). Tests: `tests/nations_autonomy.test.js`.
- **Not in code**: the five-Country scenario package, default labour profile bias from affinity.
- **(code-led)**: presence is a count and its share is derived; name/colour/`prefTraits` stay in the scenario docs; no Nation entity in state.
- **(spec decision)**: core and non-titular formulas and their keys, `standing` stack storage, `setTitularNations` and `setAssimilationPolicy` as new event types, `nations` derive service names, the statehood readout's shape.
- **Open (kb)**: core-strength and assimilation coefficients; standing-modifier decay rate; Retlaytiland's Nation; Alatyr's terrain; placeholder values.
- **Tuning keys** (placeholders): in code and `tuning.defaults.json` `core.shareExp`, `core.lambda`, `titular.cost` (0), `titular.prestige`, `titular.decay`, `titular.impact`; code defaults only `state.conc`, `state.low`; code default only also `assim.k` (0), `titular.identity` (0), `standing.need` (1); existing keys used here: `pop.growth`, `cb.nationalism.share`, `closeness.kin`.
- **Sync:** (`<section> = <kb rev> / <code rev>`; `-` = no or insufficient code+tests; `1` = code and a test file present, names not re-verified)
  - Data Structures > Nation = 1 / 1
  - Data Structures > Population Presence = 1 / 1
  - Data Structures > Core (emergent, computed) = 1 / 1
  - Data Structures > Titular Nation (set, settled 2026-11-02) = 2 / 2
  - Data Structures > Sympathy (computed, not stored) = 2 / 2
  - Data Structures > Reaction Temperament = 4 / 4
  - Data Structures > Nation pool affinity (settled 2026-11-02) = 2 / 2
  - Data Structures > Assimilation Drift = 5 / 5
  - Data Structures > Statehood Pathway = 3 / 3
  - Data Structures > Placeholder world (alpha scenario seed — 2026-11-09) = 1 / -
  - Rules = 1 / -
