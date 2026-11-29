# Countries — Specification

KB: `kb/countries__kb.md`. Mirror of its `##/###` headings; cross-references live in kb only. Bootstrapped 2026-11-14 from kb rev 1 and `src/`; **since 2026-11-29 there is a thin Countries module** (`src/modules/countries/`, derives only, no step, no stored state): a Country is still a record in `state.countries`, ownership lives on provinces, relations live in `state.diplomacy` and `state.war`, so this spec mostly points at the owning files and at the new derive service `ctx.derive.countries`. Sources: `src/data/loaders/buildState.js`, `src/modules/countries/{module,standing}.js`, `src/modules/diplomacy/{common,readouts,treaties,actions,module}.js`, `src/modules/war/internal.js`, `src/modules/worldmap/module.js`, `src/modules/polity/{derive,portrait}.js`, `src/modules/ai/diplomacy/reads.js`, `tests/countries.test.js` (**written, not run**), `tests/diplomacy.test.js`, `tests/internal_conflict.test.js`; Diplomacy details in `diplomacy__spec.md`, scenario schema in `scenario_schemas__spec.md`. Where code and the old `modules__spec.md` text disagree, **code wins** (**code-led**; the Countries text there is superseded). Anything the kb does not state is **(spec decision)** (pending OK); not-yet-written code is **(target)**.

## Data Structures

State and conventions:
```js
state.countries = Record<CountryId, {name, color, titularNations: NationId[], isPlayer: boolean, aiProfile: string|null, formedFrom?: CountryId, formedTurn?: number}>
state.world.provinces[p].owner = CountryId | null            // single source of truth for territory; Regions are derived from it (worldmap, step 8)
state.admin.governments[country], state.polity.law[country]  // one record each, created with the Country (internal.js on secession; scenario for the rest)
state.diplomacy = {treaties, cbs, leverage, covert, grants, proposals, recognition, claims}       // diplomacy/common.js makeDiplomacyState
state.war = {units, armies, wars: [{a, b, goals, internal?, chained?...}], score, sieges, occupations, blocs, seq}
countryIds(ctx) = Object.keys(state.countries);   regionOwner(region) = state.world.regionSnapshot.owners[region] (worldmap derive)
T = ctx.T            // every number is a tuning key; the four `standing.*` keys below read ruleset.tuning with a code default until they are in the tuning file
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
- `isPlayer` (exactly one in alpha, a warning otherwise: `scenario_schemas__spec.md`) and `aiProfile` are scenario data read by the AI (`ai/diplomacy/reads.js`); `formedFrom`/`formedTurn` are written by secession only.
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
Opinion, alpha form (code 2026-11-29; **(spec decision, proposed)**; the keys are numbers-pass placeholders with code defaults):
```js
nationShare(n, c)         = Σ presence[p][n] over provinces owned by c  /  Σ presence[p][n] over all provinces       // 0 when the Nation has no presence
sympathy(n, c)            = T('standing.titular') × [n ∈ titularNations(c)] + T('standing.kin') × nationShare(n, c) + stack(state.nations.standing[`${n}>${c}`])      // Nations' quantity, hosted here until a Nations module exists; stack = decaying modifiers, nothing writes it yet; baseNeedSatisfaction is open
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
     rival: 0,                                                                                  // visible rival offers: target, no such concept in Diplomacy yet
     value: standing + material + rival }
```
- Renegotiable any time (proposals), never a fixed tier; the dependent is a full entity, constrained only on ceded axes.
- **Not in code**: the consumers of `satisfaction` (the dependent's factions and Questions, notably Identity/Autonomy; it is **never an automatic exit trigger**), rival offers, and the religion axis (deferred; `legal_system` dropped, `government_form` replaced by DomainVeto — in code the axis menu is Diplomacy's).
- **Titular-survives-dependency**: no code path changes `titularNations` at all, so the default holds trivially; the forced change when `culture/language` is a ceded axis needs the titular setter (`nations__spec.md`, target).

### Confederation (settled 2026-11-02)
Code: `state.diplomacy.treaties` with `kind: 'Confederation'` `{parties, axes}`; `readouts.js` (`treatyTier` = 'Confederation', `warForbidden`, symmetric `axisGrants`); `treaties.js`
- Symmetric bundle: each member grants the same axes to every other member, changes need mutual consent (proposal flow), no overlord, no central authority. War between members is forbidden (`warForbidden`, same as non-aggression alliances). No teeth beyond the axes' own effects: a broken promise costs Reputational Leverage (`addReputation`, a breach on the treaty).
- Scenario seeding: `relations.confederations[]` in the scenario (`makeDiplomacyState`). Tested in `tests/diplomacy.test.js` (test names not re-verified).

### Country Lifecycle
Code: partial — secession in `war/internal.js`; recognition in `diplomacy/actions.js` (`recognizeBloc`, `state.diplomacy.recognition`); treaty-based Dependency/Confederation moves in `diplomacy/treaties.js`
```js
Formation:   secession (code)  — a winning rebel bloc → state.countries['free-<bloc.id>'] = {name: `Free ${nation}`, titularNations: [largest Nation of the bloc], formedFrom: parent, formedTurn};  governments[id] fresh;  law[id] = copy of the parent's;  held provinces change owner;  Regions re-derive at step 8
             settlement-reaches-statehood, Nation-independence (target): the same event seen from the Statehood Pathway (nations__spec.md); criteria for Formation to complete are open in kb
Dissolution: collapse = outcome of internal armed conflict or a Peace Conference result (no timer); absorption = annexation goals in a Peace Conference (War)        // no code path deletes a Country: none found in src (the only write to `state.countries` is the secession above)
Merger:      NOT in code. Proposed shape (kb 2026-11-29, awaiting OK): bilateral, `proposeMerger {to}` + `answerMerger {from, accept}`, each a Government event gated by `treaty` (domain 'treaty', own Country's Veto holders);
             effect: survivor takes the absorbed Country's provinces (owner), armies, `admin.governments[x].ledger` and inventory, treaties and claims re-keyed (as `onFormation` re-keys on secession, reversed); titularNations = union;
             the absorbed record stays with `mergedInto`/`mergedTurn` (an emptied Country, not deleted); its cells fall under the survivor's law (worsening = entitlement loss, existing path); Regions re-derive at step 8.
             Open (kb): consent model (this pair vs a Treaty kind), open wars/obligations/Dependency treaties of the absorbed Country, a minimum `opinion`.
Dependency:  enter/renegotiate/exit = proposeTreaty / answerProposal / denounceTreaty (code)        Confederation: join/leave = the same proposal flow (code)
Recognition: recognizeBloc(rebels) by a foreign Country → state.diplomacy.recognition, CB against the parent (cb.mag.recognize), enables Facilitation Grants/Coalition (code); what recognition changes mechanically beyond that is open in kb
```
- **(code-led)** an emptied Country (all provinces lost) is not removed, merged or flagged; `countryIds` still lists it; `derive.countries.isEmpty` reads it.
- Triggers of the recognition route (an independence goal from a too-large cultural-identity grievance, or Government refusal read from live state) are **not** checked in code: any Country may recognize a bloc.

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
1. Statehood in `state.countries`/ownership, peoplehood in `state.nations`; no cross-writing (the module only reads `state.nations`).
2. No global tension meter exists (none in code); pair data stays bilateral.
3. Dependency is a treaty record with an axis list, renegotiable; `satisfaction` is a derived readout (code), never an exit trigger.
4. Confederation is a symmetric treaty without authority (`kind: 'Confederation'`, tested).
5. Government readout: in code (`governmentReadout`), derived and unread.
6. Empire = Country: no size tier anywhere in code.
7. Titular status unchanged by Dependency (trivially true: no setter exists).
8. Recognizing or supporting a rebel polity is CB-generating (`recognizeBloc` → CB; chaining through the treaty graph in Diplomacy).
9. One Axis Bundle (Diplomacy); DomainVeto via `foreignVetoes`.
10. Collapse as outcome of armed conflict/Peace Conference: secession is the only implemented outcome; recognition route exists without its triggers.

## Status
- **Implemented**: `state.countries` records; ownership as the territory source; Dependency/Confederation as treaty records with axis grants and the proposal flow; claims and CBs in `state.diplomacy`; war goals in `state.war.wars`; secession-formed Countries; recognition of rebel blocs. **Written 2026-11-29, not run** (`tests/countries.test.js`): the `derive.countries` service — `territory`, `population`, `capital`, `isEmpty`, `relationState`, `sympathy`, `foreignStanding`, `governmentStanding`, `opinion`, `satisfaction`, `governmentReadout`.
- **Not in code**: Merger, Dissolution/absorption cleanup of emptied Countries, titular setter and forced-change rule, recognition triggers, rival offers in `satisfaction`, the consumers of `satisfaction` and of the Government readout, the religion axis, any write to `state.nations.standing` (Sympathy's modifiers), `opinionMods` (Improve Relations), a UI readout.
- **(code-led)**: no per-pair RelationState record; emptied Countries persist; any Country may recognize a bloc; the Axis menu is Diplomacy's; the AI reads `derive.countries.opinion` first when the module is registered.
- **(spec decision, proposed)**: `relationState` as a derived accessor; every alpha form above (`sympathy`, `foreignStanding`, `opinion`, `satisfaction`, `governmentReadout`, derived `capital`); the `derive.countries` home of them (Sympathy belongs to Nations, hosted here for now); `mergeCountries`-family event names and the Merger shape.
- **Open (kb)**: what recognition changes mechanically; Formation completion criteria; CB generation details (`diplomacy__kb.md`); religion axis (after Faith/Cosmology); Merger's consent model and handling of wars/obligations/treaties; rival offers; the Control term of the Government readout; `baseNeedSatisfaction`.
- **Tuning keys**: existing `cb.mag.recognize`, `closeness.*`, `overreach.*`, `opinion.alignGain`, `treaty.depBenefit`, `treaty.axisBurden`; **new, not in `tuning.defaults.json` (code defaults in `countries/standing.js`, numbers-pass worklist does not list them)**: `standing.titular` (1), `standing.kin` (0.5), `standing.align` (0.5), `standing.portrait` (0.5).
- **Sync:** (`<section> = <kb rev> / <code rev>`; `-` = no or insufficient code+tests; `1` = code and a test file present, names not re-verified; a test file written but never run counts as `-`)
  - Data Structures > Country = 2 / -
  - Data Structures > RelationState (per country-pair, bilateral, no global tension metric) = 2 / -
  - Data Structures > Sovereignty & Dependency (freeform social-contract model) = 2 / -
  - Data Structures > Confederation (settled 2026-11-02) = 1 / 1
  - Data Structures > Country Lifecycle = 2 / -
  - Data Structures > Government (Triangle retired; Institutional↔Personalistic derived — 2026-11-01) = 2 / -
  - Rules = 1 / -
