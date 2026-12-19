# Countries — Specification

KB: `kb/countries__kb.md`. Mirror of its `##/###` headings; cross-references live in kb only. Bootstrapped 2026-11-14 from kb rev 1 and `src/`; **since 2026-11-29 there is a thin Countries module** (`src/modules/countries/`, derives only, no step, no stored state): a Country is still a record in `state.countries`, ownership lives on provinces, relations live in `state.diplomacy` and `state.war`, so this spec mostly points at the owning files and at the new derive service `ctx.derive.countries`. **Synced to kb 2026-11-29 (later): Merger settled and its alpha forms confirmed by the designer (Country Lifecycle rev 4, Rules rev 2); its code is `src/modules/diplomacy/merger.js`, a Treaty kind in Diplomacy.** **Synced to kb 2026-12-03 (Country Lifecycle rev 5, Rules rev 3): the Merger re-keys the lesser's Government debts to the senior (`rekeyGovernmentDebts`, written, not run); the open item and the "does not re-key" text of the earlier sync are removed.** **2026-12-07 (no kb change in this file): read for the default CB of Diplomacy kb Casus Belli rev 2 — nothing here said it was unwired; two lines were refreshed (the Merger's UI form exists since 2026-12-01, and a Government debt re-keyed to the senior is an ordinary debt of the senior for the default CB).** Sources: `src/data/loaders/buildState.js`, `src/modules/countries/{module,standing}.js`, `src/modules/diplomacy/{common,readouts,treaties,actions,module,merger}.js`, `src/modules/war/internal.js`, `src/modules/worldmap/module.js`, `src/modules/polity/{derive,portrait}.js`, `src/modules/ai/diplomacy/reads.js`, `tests/countries.test.js` (**written, not run**), `tests/merger.test.js` (**written, not run**), `tests/diplomacy.test.js`, `tests/internal_conflict.test.js`; Diplomacy details in `diplomacy__spec.md`, scenario schema in `scenario_schemas__spec.md`. Where code and the old `modules__spec.md` text disagree, **code wins** (**code-led**; the Countries text there is superseded). Anything the kb does not state is **(spec decision)** (pending OK, except where marked confirmed); not-yet-written code is **(target)**.

## Data Structures

State and conventions:
```js
state.countries = Record<CountryId, {name, color, titularNations: NationId[], isPlayer: boolean, aiProfile: string|null, formedFrom?: CountryId, formedTurn?: number, mergedInto?: CountryId, mergedTurn?: number, titularNationsBefore?: NationId[]}>      // the last three written by a Merger (2026-11-29)
state.world.provinces[p].owner = CountryId | null            // single source of truth for territory; Regions are derived from it (worldmap, step 8)
state.admin.governments[country], state.polity.law[country]  // one record each, created with the Country (internal.js on secession; scenario for the rest)
state.diplomacy = {treaties, cbs, leverage, covert, grants, proposals, recognition, claims}       // diplomacy/common.js makeDiplomacyState
state.war = {units, armies, wars: [{a, b, goals, internal?, chained?...}], score, sieges, occupations, blocs, seq}
countryIds(ctx) = Object.keys(state.countries);   regionOwner(region) = state.world.regionSnapshot.owners[region] (worldmap derive)
T = ctx.T            // every number is a tuning key; the four `standing.*` keys are in tuning.defaults.json since 2026-11-30 (the code keeps a default as a fallback)
countriesModule = { id: 'countries', steps: {}, derive }     // registered last in createModules (src/modules/index.js); ctx.derive.countries.<fn>(…) is bound to ctx by the engine
```

### Country
Code: `state.countries`, `state.world.provinces[p].owner`, `countries/module.js` (`territory`, `population`, `capital`, `isEmpty`), `worldmap/module.js` (`regionOwner`, `regionProvinces`), `diplomacy/readouts.js` (`power`)
```js
territory(c)  = sorted { p : state.world.provinces[p].owner === c }                       // derived by filtering; nothing stored (code, 2026-11-29)
population(c) = Σ cell.population over cells with regionOwner(cell.region) === c          // code; the identity breakdown is Nations presence
capital(c)    = the most populous province of c, ties by id; null for a Country with no province      // (spec decision, proposed) stand-in until "gravity" is defined; a derive, never a stored field; the generation report's capitals are unrelated to it
isEmpty(c)    = territory(c).length === 0                                                  // (spec decision) an emptied Country persists (see Lifecycle)
government(c) = derived readout only (see Government); standing(c) = derived readouts only (Diplomacy `reputation`, `leverage`; Prestige per cell: Internal Politics)
relations(c)  = RelationState entries keyed by pair (below)
```
- Empire = Country: no code distinguishes sizes; Rights/Duties, Government and Ledger records are per Country id.
- `isPlayer` (exactly one in alpha, a warning otherwise: `scenario_schemas__spec.md`) and `aiProfile` are scenario data read by the AI (`ai/diplomacy/reads.js`); `formedFrom`/`formedTurn` are written by secession only; `mergedInto`/`mergedTurn` by a Merger only.
- Countries own statehood, never peoplehood: Nations data stays in `state.nations` (`nations__spec.md`).

### RelationState (per country-pair, bilateral, no global tension metric)
Code: `countries/module.js` (`relationState`), `countries/standing.js` (`sympathy`, `foreignStanding`, `governmentStanding`, `opinion`); the stored pieces live in `state.diplomacy` (`claims`, `cbs`, `leverage`) and `state.war.wars[].goals`; derived readouts in `diplomacy/readouts.js`
```js
claims:  state.diplomacy.claims = [{holder, target, province}]                                   // long-lasting; a structural 'claim' CB while target still owns the province
cbs:     state.diplomacy.cbs = [{id, holder, target, tier, reason, mods}]  +  derived state/structural CBs (activeCBs)       // Diplomacy owns resolution
goals:   state.war.wars[i].goals = [{type: 'tribute'|'cede'|'dependency'|'annex', ...}]          // declared war goals of the pair, judged against the best CB (overreach)
relationState(a, b) = { opinion: opinion(a, b),
                        claims: claims of the pair in either direction,
                        goals: [{a, b, goals}] of the wars between the pair (either direction),
                        casus_belli: activeCBs(a, b), casus_belli_against: activeCBs(b, a) }     // code (2026-11-29), derived, never stored
```
- A Government's default on a foreign creditor's debt (2026-12-07, `diplomacy__spec.md`, Casus Belli) adds an event-based Rights-tier `restitution` CB to `state.diplomacy.cbs`, so it appears in `casus_belli` of the creditor's Country against the defaulting one (and in `casus_belli_against` the other way round); nothing here changes.

Opinion, alpha form (code 2026-11-29; **(spec decision, proposed)**; the keys are numbers-pass placeholders with code defaults):
```js
nationShare(n, c)         = Σ presence[p][n] over provinces owned by c  /  Σ presence[p][n] over all provinces       // 0 when the Nation has no presence
sympathy(n, c)            = T('standing.titular') × [n ∈ titularNations(c)] + T('standing.kin') × nationShare(n, c) + stack(state.nations.standing[`${n}>${c}`]) + T('standing.need') × (needSatisfaction(n, c) − 0.5)      // the last term since 2026-12-12 (proposed; 0 when `needSatisfaction` is null); Nations' quantity, hosted here until a Nations module exists; stack = decaying modifiers, nothing writes it yet; baseNeedSatisfaction is open
foreignStanding(cell, c)  = sympathy(cell.nation, c) + T('standing.align') × alignment(cell prefs, obs)          // obs[axis] = awareness(cell) × sat(actionRecord(c)[axis]),  sat(x) = x/(1+|x|)
governmentStanding(a, b)  = Σ_cells of a  weight × foreignStanding(cell, b) / Σ weight                              // Weight = polity `weight`; 0 for a Country without cells
opinion(a, b)             = governmentStanding(a, b) + T('standing.portrait') × alignment(amalgam(a), sat(actionRecord(b))) + stack(state.diplomacy.opinionMods[`${a}>${b}`])      // 0 when a === b; opinionMods is Improve Relations' (target) store, read when present
alignment(prefs, obs)     = Σ_axes |obs| × ( T('opinion.alignGain') × match if match > 0, else match ),   match = 1 − |pref − obs|          // the shape of polity/portrait.js `alignment`
```
- **(code-led)** the kb's `RelationState` is a conceptual view; no per-pair record exists. Escalation is never a global meter: it is the emergent sum of bilateral entries (Rule 2); `closeness(observer, victim)` (`readouts.js`) is a per-observer readout, not a stored number.
- Pair keys for stacks: `pairKey(observer, subject) = 'observer>subject'` (`diplomacy/common.js`).
- **Consumer**: `ai/diplomacy/reads.js` `opinion` reads `ctx.derive.countries?.opinion?.(a, b)` first, so with the module registered the AI now sees this derived value instead of `ruleset.aiDiplomacy.initialOpinion` (which stays the fallback only when the module is absent). The scale of the derived value (sympathy ∈ [0, ~1.5] plus signed alignment terms) was not compared with the AI's thresholds.

### Sovereignty & Dependency (freeform social-contract model)
Code: `state.diplomacy.treaties` with `kind: 'Dependency'` `{id, subject, overlord, axes: AxisGrant[], status, since}`; `diplomacy/readouts.js` (`axisGrants`, `grantsOver`), `diplomacy/treaties.js`, `diplomacy/actions.js` (`proposeTreaty`, `answerProposal`, `denounceTreaty`); gating hook `diplomacy.foreignVetoes` (engine `gate()`); `countries/standing.js` (`satisfaction`)
```js
dependency(subject, overlord) = the active treaty of kind 'Dependency'; axes = Diplomacy's single Axis Bundle (diplomacy__spec.md)
axisGrants(ctx): Dependency → grantor subject, grantee overlord, per axis;  DomainVeto axis → overlord holds a Veto over named Rights/Duties domains of the subject
satisfaction(subject, overlord) = null without an active Dependency treaty of the pair; else (derived, never stored; code 2026-11-29, spec decision, proposed)
   { treaty: id, standing: governmentStanding(subject, overlord),                               // the subject's cells' Foreign Standing toward the overlord, Weight-aggregated
     material: T('treaty.depBenefit') − T('treaty.axisBurden') × (number of ceded axes),        // the subject's side of Diplomacy's treatyValue
     rival: 0 − max(0, derive.diplomacy.rivalOffer(subject, overlord)),                                                                                  // best offer of another Country (treaties.js rivalOffer), 2026-12-16 proposed
     value: standing + material + rival }
```
- Renegotiable any time (proposals), never a fixed tier; the dependent is a full entity, constrained only on ceded axes.
- **Dissatisfaction (confirmed by the designer 2026-12-17)**: `dependencyStrain(c) = T('dep.strain') × clamp(max over active Dependencies of −satisfaction, 0, 1)` (`countries/standing.js`), added to the Identity/Autonomy shortfall in polity `updateGrievance`. Never an exit trigger. **Not in code**: the religion axis (deferred).
- **Titular-survives-dependency**: the only outside change is `forceTitularNations {subject, nations}` (`nations/actions.js`, event, no Veto gate), valid for the overlord of an active Dependency whose axes include `CultureLanguageSovereignty`; same effects as `setTitularNations` on the subject.

### Confederation (settled 2026-11-02)
Code: `state.diplomacy.treaties` with `kind: 'Confederation'` `{parties, axes}`; `readouts.js` (`treatyTier` = 'Confederation', `warForbidden`, symmetric `axisGrants`); `treaties.js`
- Symmetric bundle: each member grants the same axes to every other member, changes need mutual consent (proposal flow), no overlord, no central authority. War between members is forbidden (`warForbidden`, same as non-aggression alliances). No teeth beyond the axes' own effects: a broken promise costs Reputational Leverage (`addReputation`, a breach on the treaty).
- Scenario seeding: `relations.confederations[]` in the scenario (`makeDiplomacyState`). Tested in `tests/diplomacy.test.js` (test names not re-verified).

### Country Lifecycle
Code: partial — secession in `war/internal.js`; recognition in `diplomacy/actions.js` (`recognizeBloc`, `state.diplomacy.recognition`); treaty-based Dependency/Confederation moves in `diplomacy/treaties.js`; **Merger in `diplomacy/merger.js` (written 2026-11-29, tests not run)**
```js
Formation:   secession (code)  — a winning rebel bloc → state.countries['free-<bloc.id>'] = {name: `Free ${nation}`, titularNations: [largest Nation of the bloc], formedFrom: parent, formedTurn};  governments[id] fresh;  law[id] = copy of the parent's;  held provinces change owner;  Regions re-derive at step 8
             settlement-reaches-statehood, Nation-independence (target): the same event seen from the Statehood Pathway (nations__spec.md); criteria for Formation to complete are open in kb
Dissolution: collapse = outcome of internal armed conflict or a Peace Conference result (no timer); absorption = annexation goals in a Peace Conference (War), or a Merger (below)       // no code path deletes a Country
Merger:      a Treaty kind in Diplomacy (kb 2026-11-29, designer): `proposeTreaty {to, kind: 'Merger', senior}` (senior ∈ {proposer, to}; no axes), answered with `answerProposal` like any treaty; code in `diplomacy/merger.js`, wired into `treaties.js` (ratification value, execution at step 7) and `actions.js` (validation, Veto-holder impact)
Dependency:  enter/renegotiate/exit = proposeTreaty / answerProposal / denounceTreaty (code)        Confederation: join/leave = the same proposal flow (code)
Recognition: recognizeBloc(rebels) by a foreign Country → state.diplomacy.recognition, CB against the parent (cb.mag.recognize), enables Facilitation Grants/Coalition (code); what recognition changes mechanically beyond that is open in kb
```
- **(code-led)** an emptied Country (all provinces lost) is not removed, merged or flagged except by a Merger; `countryIds` still lists it; `derive.countries.isEmpty` reads it.
- **Triggers (confirmed by the designer 2026-12-17)**: `derive.diplomacy.recognitionRoute(bloc)` = 'independence' | 'refused' (a rejected proposal, the parent withdrew from the conference, or `turn − formed ≥ recog.unaddressed`) | null; `recognizeBloc` needs non-null.
- **Merger side effects (confirmed by the designer 2026-12-17)**, `diplomacy/merger.js` before the provinces change owner: `polity/remaining.js lawChangeCost(cell, L, S)` → `polity/behaviour.js imposeLoss`; recognizers L → S, S removed from recognition of its own blocs. Not designed: a CB for a creditor of the lesser.
- **Dissolution (confirmed by the designer 2026-12-17)**: `countries/lifecycle.js`, step 8: no province → `dissolved = turn`, titular set cleared (kept in `titularNationsBefore`), `services.war.dissolveCountry`, `services.diplomacy.dissolveCountry`, its Government commitments and debts removed. `isCountry` is false for it; AI skips it. `derive.countries.isDefunct` = merged or dissolved. Tests: `tests/countries_lifecycle.test.js`.
- **Merger (settled shape; alpha forms confirmed 2026-11-29 evening; code 2026-11-29, tests written, not run)** — the preconditions are checked **twice**: when the proposal is made (`proposeTreaty` validate) and again at ratification (step 7), so a proposal whose conditions lapsed is rejected with its reason:
```js
// Alpha forms (spec decision, CONFIRMED by the designer 2026-11-29 evening). Keys read through mergerKey(ctx, k) = ruleset.tuning[k].value ?? MERGER_DEFAULTS[k]; in tuning.defaults.json since 2026-11-30 (placeholders, numbers pass)
MERGER_DEFAULTS = { 'merger.lev.economic': 100, 'merger.lev.diplomatic': 0.5, 'merger.lev.military': 20, 'merger.lev.cultural': 0.6, 'merger.lev.categories': 3,
                    'merger.strat.contiguity': 0.3, 'merger.strat.population': 0.2, 'merger.strat.military': 0.2, 'merger.strat.terms': 2,
                    'merger.gain': 1, 'merger.loss': 1, 'merger.pressure': 1.5, 'merger.cellLoss': 0.5 }
leverage(senior, lesser) = diplomacy/readouts.js `leverage` = {economic, diplomatic, military, cultural}                  // the four Leverage Categories, never summed (kb Diplomacy); here each is compared with its OWN threshold
levMet    = #{category : leverage[category] ≥ merger.lev.<category>}                                                       // required: levMet ≥ merger.lev.categories (of 4)
strategic(senior, lesser) = { contiguity: share of the lesser's provinces with a neighbour owned by the senior,             // ctx.derive.worldmap.neighbors
                              population: population(lesser) / population(senior),
                              military:   armyMen(lesser) / max(1, armyMen(senior)) }
stratMet  = #{term : strategic[term] ≥ merger.strat.<term>}                                                                // required: stratMet ≥ merger.strat.terms (of 3)
forbiddenBy = active Dependency treaties with subject = lesser, overlord ≠ senior and a ForeignPolicy axis                  // the lesser has no sovereign foreign policy; any other Dependency is ignored
mergerCheck(senior, lesser) = {ok, reasons[]}: both are Countries, distinct, neither merged (`mergedInto`), the lesser owns a province, levMet and stratMet as above, forbiddenBy empty
mergerReadout(senior, lesser) = {senior, lesser, leverage, levMet, strategic, stratMet, forbiddenBy: treaty ids, ...mergerCheck}       // derive.diplomacy.mergerReadout; derived, nothing stored
mergerTreatyValue(party, p)  = party === p.senior ? merger.gain × stratMet / 3 : −merger.loss + merger.pressure × levMet / 4       // the Government's self-interest in `treatyValue` (treaties.js); the modifier is the ordinary reputation one
ratifyTreaty impact          = the recipient's cells: cost merger.cellLoss when the recipient is the lesser (0 for the senior's cells), relief 0                  // consulted through the recipient's `treaty` Veto holders, as for any treaty
executeMerger(ctx, {id, senior: S, lesser: L}):                                                                              // once, at step 7 on ratification; Regions re-derive at step 8
  provinces:   every province owned by L → owner S;  occupations: occupier L → S, entries now held by their own owner deleted
  forces:      armies owned by L → S;  blocs whose parent is L → S
  wars:        open wars naming L (internal ones too) → L replaced by S;  a war between S and L ends (`result: 'merged'`); a war that would duplicate one S already fights against the same enemy ends (`'merged-duplicate'`)
  treaties:    active Dependency treaties naming L (as subject or overlord) end (`endedBy: 'merger'`, no breach, no CB);  any active treaty between S and L ends;  Sanction roles (imposer, target) and Alliance/Confederation/Cooperation parties L → S (guarantor, against likewise);
               a re-keyed treaty that duplicates one of S's (same kind, tier and parties) ends;  the ids go to the record's `inherited`
  claims, CBs: holder/target L → S, self-pairs dropped
  Government:  S's Ledger += L's, L's → 0;  inventory likewise;  L's Government commitments (state.commitments with actor.country L) dropped;  pending proposals naming L rejected (reason 'merged')
  debts:       rekeyGovernmentDebts(ctx, S, L) (2026-12-03, written, not run): every `state.economy.obligations` record whose debtor is `gov:L` becomes `gov:S`, the creditor cell unchanged; where S already owes the same creditor, the incoming record is absorbed (principal and arrears add up, no duplicate pair) and removed;  the ids of the records that moved or were absorbed go to the record's `inherited.debts`
  Countries:   titularNations(S) = union with L's;  countries[L] = {..., mergedInto: S, mergedTurn, titularNationsBefore: its set, titularNations: []}   // the emptied record stays
  record:      D(ctx).treaties.push({id, kind: 'Merger', senior, lesser, parties: [S, L], status: 'executed', since, axes: [], inherited: {wars, treaties, ended, debts}})      // status 'executed' is not 'active': the treaty graph ignores it
```
- Cells follow their Regions (`regionOwner`), so cell-level debts (`state.economy.obligations`, debtor and creditor are cell keys) and every per-cell state pass to the senior with the provinces. **Government debts (since 2026-11-29, `economics__spec.md`, Credit) are obligations with a `gov:<country>` debtor id; since 2026-12-03 `executeMerger` re-keys them to `gov:<senior>` (`debts` above), so the next debt service no longer drops them.** The absorbed cells fall under the survivor's law (`state.polity.law[S]`). **(2026-12-07)** A re-keyed debt is an ordinary Government debt of the senior from then on: should the senior default on it, automatically or by `defaultDebt`, the creditor cell's Country is compared with the senior as with any debtor, so a creditor of another Country gets the Rights-tier Restitution CB against the senior, and a creditor that the Merger put in the senior's own Country gets none (`diplomacy__spec.md`, Casus Belli; `economics__spec.md`, Credit). Whether the Merger itself should open a CB for a creditor of the lesser is not designed.
- **Not coded (open in kb)**: the entitlement loss when the law worsens for the absorbed cells; the lesser's Reputational Leverage stacks (`state.diplomacy.leverage` keys naming L stay as they are); a player-controlled lesser Country (its `isPlayer` flag stays on the shell). (The `proposeTreaty` form has a Merger kind and a Senior field, and `putTerm` offers it in a treaty session, since 2026-12-01: `ui__spec.md`.)

- **The player's Country (kb rev 8, designer 2026-12-19; written, not run)**. Code: `countries/lifecycle.js` (`checkPlayer` at the end of `stepLifecycle`, `playerStatus`, `switchPlayer`, `observeOnly`), `client/engineClient.js` (`switchPlayer`, `observe`, query `playerStatus`), `tests/player_loss.test.js`.
```js
checkPlayer(ctx) (step 8, after the dissolutions): p = state.player; if p is defunct (dissolved or mergedInto) and no notice {kind:'gameOver', country:p} exists:
    countries[p].isPlayer = false;  state.notices.push({turn, kind:'gameOver', country:p, cause:'dissolved'|'merged', options:['switch','observe'], text})     // state.player keeps naming p until the player chooses
playerStatus(ctx) -> { player, status: 'playing'|'lost'|'observer', notice (the last gameOver notice), options: [{id,name}] }     // derived; options = living Countries when not playing
switchPlayer(state, country) -> {ok}: refuses a dissolved/merged Country; clears every isPlayer, sets countries[country].isPlayer and state.player        // free, any time, orders cleared by the client
observeOnly(state) -> {ok}: clears every isPlayer, state.player = null          // the AI then plays every Country
```
- **(spec decision, proposed)**: the notice is a state record (`state.notices`), not a UI-only message, so a saved game keeps it; `state.player = null` is the observer state; switching is allowed while still playing. The UI card for the choice waits for the UI pass (Message Feed).

### Government (Triangle retired; Institutional↔Personalistic derived — 2026-11-01)
Code: `countries/module.js` (`governmentReadout`); the Government *record* — Ledger, dials — is Administration's, `state.admin.governments`
```js
// display only, never stored, never read back as an input (Rule 5); alpha form (code 2026-11-29, spec decision, proposed)
governmentReadout(c) = { councilShare, vetoShare, institutional, personalistic, controlShare }
  councilShare  = Σ weight of c's cells holding Council (`right(cell, 'Council') === true`) / Σ weight
  vetoShare     = Σ weight of cells holding any `Veto.<domain>` Right (ids read from `ruleset.rights`) / Σ weight
  institutional = Σ weight of cells holding Council or any Veto / Σ weight;   personalistic = 1 − institutional   (0 for a Country without cells)
  controlShare  = min(1, Σ controlGrant(cell) over c's cells / controlSupply(c)), 0 when the supply is 0        // shown, not folded into the index
```
- The Republic/Feudal/Theocracy Triangle is retired (an analogy, not a game rule); legitimacy-like effects come from Preference baselines and Fairness (Internal Politics). Nothing reads the readout back.

## Rules
Code: per-rule notes
1. Statehood in `state.countries`/ownership, peoplehood in `state.nations`; no cross-writing (the module only reads `state.nations`; a Merger writes the senior's `titularNations`, which is Country policy).
2. No global tension meter exists (none in code); pair data stays bilateral.
3. Dependency is a treaty record with an axis list, renegotiable; `satisfaction` is a derived readout (code), never an exit trigger.
4. Confederation is a symmetric treaty without authority (`kind: 'Confederation'`, tested).
5. Government readout: in code (`governmentReadout`), derived and unread.
6. Empire = Country: no size tier anywhere in code.
7. Titular status unchanged by Dependency unless `forceTitularNations` (culture/language ceded).
8. Recognizing or supporting a rebel polity is CB-generating (`recognizeBloc` → CB; chaining through the treaty graph in Diplomacy).
9. One Axis Bundle (Diplomacy); DomainVeto via `foreignVetoes`.
10. Collapse: secession and dissolution of a landless Country; recognition route with its triggers.
11. **(2026-11-29; debts 2026-12-03)** Merger is a Treaty kind (`kind: 'Merger'`, `diplomacy/merger.js`): needs the senior's Leverage (category count) and the lesser's strategic benefits (term count) and no forbidding Dependency; executes once at step 7; wars, treaties, claims, CBs and the Government's debts are re-keyed to the senior; Dependency treaties end quietly; the absorbed record stays as an emptied shell (code, not run).

## Status
- **Implemented**: `state.countries` records; ownership as the territory source; Dependency/Confederation as treaty records with axis grants and the proposal flow; claims and CBs in `state.diplomacy`; war goals in `state.war.wars`; secession-formed Countries; recognition of rebel blocs. **Written 2026-11-29, not run** (`tests/countries.test.js`): the `derive.countries` service — `territory`, `population`, `capital`, `isEmpty`, `relationState`, `sympathy`, `foreignStanding`, `governmentStanding`, `opinion`, `satisfaction`, `governmentReadout`. **Written 2026-11-29 (later), not run** (`tests/merger.test.js`): the Merger treaty kind (`diplomacy/merger.js` and its hooks in `treaties.js`, `actions.js`, `common.js`, `module.js`); **the Government debt re-key (`rekeyGovernmentDebts`) is in `merger.js` as well, written, not run**.
- **Not in code**: the religion axis, `opinionMods` beyond Improve Relations, a game-over for a dissolved player, entitlement loss on the change of law after a Merger.
- **(code-led)**: no per-pair RelationState record; emptied Countries persist as dissolved shells; the Axis menu is Diplomacy's; the AI reads `derive.countries.opinion` first when the module is registered.
- **(spec decision, proposed)**: `relationState` as a derived accessor; every alpha form above (`sympathy`, `foreignStanding`, `opinion`, `satisfaction`, `governmentReadout`, derived `capital`); the `derive.countries` home of them (Sympathy belongs to Nations, hosted here for now). **Merger — confirmed by the designer 2026-11-29 (evening)**: the category-count rule for Leverage and the three strategic readouts with their thresholds, ForeignPolicy as the sovereignty-forbidding axis, the two Governments' stance values (`mergerTreatyValue`), the cell cost of the recipient, the second check at ratification, the senior being a named party (`senior` param), dropping the lesser's Government commitments, rejecting its pending proposals, clearing the shell's `titularNations`. **The debt re-key (2026-12-03) is the code's reading of "the lesser's obligations pass to the senior"; absorbing a record the senior already owes the same creditor (principal and arrears added) is a spec decision, to confirm.**
- **Open (kb)**: what recognition changes mechanically; Formation completion criteria; CB generation details (`diplomacy__kb.md`); religion axis (after Faith/Cosmology); the Control term of the Government readout; `baseNeedSatisfaction`; Merger: entitlement loss on the change of law, the lesser's Reputational Leverage, a player-controlled lesser, a CB for a creditor of the lesser (2026-12-07).
- **Tuning keys** (2026-12-16: `dep.strain` 0.5, `recog.unaddressed` 3, placeholders) (all in `scenarios/alpha/tuning.defaults.json` since 2026-11-30, with code defaults as a fallback): existing `cb.mag.recognize`, `closeness.*`, `overreach.*`, `opinion.alignGain`, `treaty.depBenefit`, `treaty.axisBurden`; `standing.titular` (1), `standing.kin` (0.5), `standing.align` (0.5), `standing.portrait` (0.5) (code defaults in `countries/standing.js`); the thirteen `merger.*` keys above (code defaults in `diplomacy/merger.js`, `MERGER_DEFAULTS`).
- **Sync:** (`<section> = <kb rev> / <code rev>`; `-` = no or insufficient code+tests; `1` = code and a test file present, names not re-verified; a test file written but never run counts as `-`)
  - Data Structures > Country = 2 / -
  - Data Structures > RelationState (per country-pair, bilateral, no global tension metric) = 2 / -
  - Data Structures > Sovereignty & Dependency (freeform social-contract model) = 3 / 3
  - Data Structures > Confederation (settled 2026-11-02) = 1 / 1
  - Data Structures > Country Lifecycle = 8 / 8
  - Data Structures > Government (Triangle retired; Institutional↔Personalistic derived — 2026-11-01) = 2 / -
  - Rules = 3 / -
