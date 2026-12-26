# AI — War — Specification

KB: `kb/ai_war__kb.md`. Mirror of its `##/###` headings; cross-references live in kb only. Sources besides kb: `src/modules/ai/simpleWar.js`, `src/modules/war/actions.js`, `src/modules/diplomacy/negotiation.js` (the Peace Conference session: `peaceTerms`, `tableOf`, `classOf`, `otherOf`). **Synced to kb 2026-12-04 (Principles rev 2, Peace Conference rev 1, Rules rev 2): the AI opens and proposes in a Peace Conference. 2026-12-07: `ai.peace.cooldown` moved into `scenarios/alpha/tuning.defaults.json` (no kb change).** Items tagged **(spec decision)** are listed under Status.

## Data Structures

### Principles
Code: `src/modules/ai/aiWar.js`, `src/modules/ai/aiPeace.js`, `src/modules/ai/aiFormation.js` (Rules 14–16, 2026-12-19)
- Orders only through registered actions (`fieldUnits`, `orderMove`, `setTactic`, `declareWar`, **`openPeaceConference`, `putTerm`**), same envelope and validation as the player (`actions__kb.md`). No private state, no hidden numbers.
- Deterministic; no stored state. Enabled together with AI-Diplomacy: `ruleset.aiDiplomacy.enabled === true`, wired in `ai/index.js` (`aiWarOrders` and, since 2026-12-04, `aiPeaceOrders`).
- Every Contingent is Balanced in alpha; no stance order is ever emitted.

### Inputs (read-only)
Code: `src/modules/ai/aiWar.js`
```
aiWarOrders(ctx) -> orders[]      // same shape as simpleWarOrders
campaigns(A) = ctx.state.ai.diplomacy.campaigns[A]   // previous turn's cache: { target, type, since }
HOSTILE = ['Provoke', 'Strike', 'Squeeze']           // hostile(type) = HOSTILE.includes(type)
```
War state, armies, border provinces and free Army labour per cell come from ordinary War / World Map readouts; nothing is cached by AI-War.

### Reserved interface (post-alpha)
Code: none (reserved; no file yet)
```
stancePolicy(contingent, army, campaign, war) -> stance   // owned by AI-War; alpha: constant 'Balanced', not called
```

### Peace Conference (confirmed 2026-12-13)
Code: `src/modules/ai/aiPeace.js` (**written 2026-12-04, tests written, not run**); `tests/ai_peace.test.js`
```js
aiPeaceOrders(ctx) -> orders[]                       // called from ai/index.js next to aiWarOrders; ids `ai.<country>.peace.open.<turn>` and `ai.<country>.peace.term.<session>.<province>.<turn>`
AI_PEACE_DEFAULTS = { 'ai.peace.cooldown': 3 }       // key(ctx, k) = ruleset.tuning[k].value ?? AI_PEACE_DEFAULTS[k]; the key is in tuning.defaults.json since 2026-12-07 (placeholder 3); AI_PEACE_DEFAULTS is the fallback
weary(ctx, cid, enemy)        = approves(ctx.derive.war.peaceEvaluation(cid, enemy, {cede: [], treaties: []}), ctx)
occupiedEnemy(ctx, cid, enemy) = provinces p with state.war.occupations[p].occupier === cid and state.world.provinces[p].owner === enemy, sorted by population descending, then id
demands(ctx, cid, enemy, n)   = // n = the open session or null; pair = n ?? {a: cid, b: enemy}; base = n ? the obligatory terms on its table : []
   set = []; for p of occupiedEnemy: skip p when a Cede of p is on the base;
     trial = base + set + p, each added as the term {by: cid, spec: {kind: 'Cede', province, recipient: cid, class: 'obligatory'}};
     keep p when approves(ctx.derive.war.peaceEvaluation(enemy, cid, peaceTerms(pair, trial)), ctx)           // peaceTerms is negotiation.js's: {cede: [{province, from: other(recipient), to: recipient}], treaties}
aiPeaceOrders, per war w (state.war.wars, in order) with w.active, not w.ended, not w.internal, both sides in state.countries:
  sides = non-player, non-merged parties of w, sorted by id
  open = the open session of kind 'peace' for w.id (state.diplomacy.negotiations)
  open exists:  for each AI party cid that has put no term on it: one `putTerm {id: open.id, term: {kind: 'Cede', province, recipient: cid, axes: [], class: 'obligatory'}}` per province of demands(cid, enemy, open), each only if the registered validate passes
  no open:      skip when a session of kind 'peace' for w.id was withdrawn with turn − closed < key('ai.peace.cooldown'); else the first side (by id) with weary || demands(cid, enemy, null).length emits `openPeaceConference {war: w.id}` (if valid) and the loop moves to the next war
```
- The AI emits no `acceptTerms` and no `withdrawNegotiation`: its sign-off, its optional-term choices and its walk-out are `resolveNegotiations` at step 7 (`diplomacy__spec.md`), where the sign-off is checked against the `war` Veto.
- **Timing**: a session is created at step 2 of the turn the order is applied; the proposal is therefore planned on the next turn, and the AI side signs off at that turn's step 7 (every edit clears both sign-offs, so a proposal made at planning time is re-signed in the same resolution).
- **Step-2 guard (2026-12-04, `negotiation.js`)**: `openPeaceConference.apply` and `openNegotiation.apply` do nothing when the live state already holds an open session of that kind for the war or the pair, because validity is judged against the start-of-turn state and two opens planned in one turn (an AI's and a player's) would otherwise create two sessions.

## Rules
Code: `src/modules/ai/aiWar.js` (Rules 1, 3), `src/modules/ai/simpleWar.js` (Rule 2, unchanged), `src/modules/ai/aiPeace.js` (Rule 8)
Performance (2026-12-26): `planFront` asks for route lengths through `graph.js` `pathLengths`, one search per army for all objectives; never one `findPath` per army and objective.
1. **Pre-war deployment.** For each non-player Country with no army and a hostile Campaign toward a Country it is not at war with: take the first own province adjacent to a province owned by the target (sorted by id); take the most populous peasant cell of that province's Region; emit `fieldUnits {originCell, composition: {'Shock Infantry': floor(0.3 × free labour)}, at}`. Emitted only if the registered `fieldUnits` validation passes (goods, labour, cap). Show of Force is derived from the positioned army (`war__kb.md`); no separate order. The "no army" guard is a **(spec decision)**.
2. **Army handling at war** is `simpleWar.js` unchanged: raise one army near the enemy border if none exists; idle armies march on the nearest enemy army, else the nearest enemy province. Because Rule 1 leaves the Country with an army, `simpleWar` raises no second one.
3. **Tactic** (per detachment, 2026-12-13). `t` = `aggressive` when a Strike Campaign targets a current enemy, else `balanced`; want Vanguard = Center = `t`, Rearguard = `defensive` while at war, else `t`. When all three wants are equal and any differs, one army-wide `setTactic`; else one `setTactic {detachment}` per differing detachment. An army being merged away gets none.
4. **Composition.** Rule 1's single composition is what the cell can give. Default sorting template (20/60/20) is applied by War's own sorting (`war/templates.js`); the AI never reassigns single Contingents (Rule 16 re-sorts a whole army, in code since 2026-12-19).
5. **Merge** (2026-12-13). `mergeOrder`: own armies by men descending; the first (larger, smaller) pair with no `mergeProblems` and a valid `mergeArmies` order; one per Country per turn; id `ai.<country>.merge.<turn>` (sorts before the same actor's `move` and `tactic` orders, which then do nothing for the absorbed army). No `splitArmy`.
6. **Reinforcement.** Automatic in War once implemented; the AI emits no order for it. Nothing to implement.
7. **War declaration.** Owned by AI-Diplomacy (Strike Campaign → Declare War, goals proportionate to the CB; see `ai_diplomacy__spec.md`). AI-War emits no `declareWar`.
8. **Peace (2026-12-04, confirmed 2026-12-13).** `aiPeaceOrders`: open a Peace Conference when weary or when `demands` is not empty (no open conference, no withdrawn one within the cooldown); in an open conference put the `demands` the Country has not yet put, as obligatory Cede terms; nothing else but retraction and softening: `retractions(ctx, cid, enemy, n)` emits `removeTerm {id, termId}` (ids `ai.<country>.peace.retract.<termId>.<turn>`) for each own Cede term whose province is no longer occupied, else, when the enemy would not sign the obligatory table and a term is at least `ai.peace.soften` (fallback 2) turns old, for the least populous own Cede term (one per turn); tests `tests/ai_peace_soften.test.js` (the Peace Conference section above).
9. **Mobilize** (2026-12-13). `mobilizeOrder`: at war, own armies exist, own men < `ai.war.mobilize.ratio` × men of the enemy Countries' armies; for each Region of own provinces bordering enemy-controlled ones (provinces sorted by id), the first valid `mobilize {scope: {kind: 'region', region}, at}`. `AI_WAR_DEFAULTS` holds the fallback ratio 1.
10. **Demobilize** (2026-12-13, **(spec decision) confirmed 2026-12-13**). `demobilizeOrder`: owns armies, `atWar` with no Country or bloc, no hostile Campaign toward an existing Country, and `demobilize {scope: {kind: 'empire'}}` validates (there are levy units); then no mobilize, merge or tactic order that turn.
11. **Stances** (2026-12-13). `stanceOrders`: one `setStance` per detachment whose units differ from `STANCE_FOR[wanted tactic]`.

Rules 12–13: `src/modules/ai/aiPosture.js` (`aiPostureOrders`), opt-in with `aiDiplomacy.enabled`, tests `tests/ai_posture.test.js`. Keys `ai.war.standing` 0.1, `ai.war.armor` 0.3, `ai.war.internalPeaceAfter` 6, `ai.war.internalPeaceEvery` 3 (placeholders). Standing share is read from `state.war.standing[country]` (empire scope); threat = an active war (blocs included) or a hostile Campaign (Provoke, Strike, Squeeze). Internal war = a war record with `internal: true`, `a` the parent Country; the last offer is `w.lastProposal.turn`.

Rules 14–16: `src/modules/ai/aiFormation.js` (`objectives`, `planFront`, `sortDrift`, `formationOrders`), called from `aiWarOrders` for each Country at war that has armies; tests `tests/ai_formation.test.js`. Keys (code defaults): `ai.split.ratio` 2.5, `ai.split.share` 0.4, `ai.resort.share` 0.2. Objectives = positions of enemy armies (army-id order), then enemy-held provinces not occupied by us (`controller`, `occupations`, as `simpleWar`); distance = `findPath(...).length`. Order ids: `ai.<country>.objective.<army>.<turn>`, `.split.<army>.<turn>`, `.resort.<army>.<turn>`. Orders resolve sorted by id, so `objective` follows `simpleWar`'s `move` (the later `orderMove` wins) and `resort` precedes `stance` (sorting resets stances). `mergeOrder` takes the plan and skips a pair whose planned targets differ. `sortDrift` runs `autoSort` on a copy of the army's units.

## Status
- **Implemented**: Rules 1–3. Tests: `tests/ai_war.test.js` (2026-12-13, Rules 3, 5, 9). Rules 4–7 are "nothing to implement" until War composition lands. **Written 2026-12-04, tests written the same day and not run** (`tests/ai_peace.test.js`, in `npm test`): Rule 8 (`aiPeaceOrders`, wired in `ai/index.js`) and the step-2 guard in `negotiation.js`. **Risks to look at first**: `ctx.derive.war.peaceEvaluation` is called with hypothetical terms for the enemy (the real function has run only for the one-shot path); `ctx.state.war.occupations` and `ctx.state.world.provinces[p].population` are assumed from `war__spec.md` and `world_map__spec.md` *(checked by reading `war/module.js` and the state accessors on 2026-12-04: they exist as used)*; with `stance.approve` = 0 a Country whose white-peace evaluation is not negative counts as weary, so check in the alpha scenario that AI Countries do not open conferences in their first war turn; the enemy's evaluation is read exactly, as the meter is (kb: estimate with fog of war). **2026-12-07**: `ai.peace.cooldown` is in `tuning.defaults.json` (run `npm run build:data`; `aiPeace.js` keeps `AI_PEACE_DEFAULTS` as a fallback).
- **2026-12-13 (spec decisions, confirmed)**: Rules 3 (per detachment), 5 and 9; `tests/ai_war.test.js` written, not run. Wars against rebel blocs do not trigger Mobilize.
- **(spec decision)**: 0.3 labour fraction and 'peasants' cell choice copied from `simpleWar.js`; "no army" guard in Rule 1. **(spec decision, 2026-12-04, confirmed 2026-12-13)**: the proposal is planned the turn after the session exists; one `putTerm` per province; a Country with any term of its own on the table is not asked again; `ai.peace.cooldown` (placeholder 3; in the tuning file since 2026-12-07); the first AI side by id opens; hypothetical terms are built with `peaceTerms` over a pair `{a: cid, b: enemy}` when no session exists yet.
- **Not in code**: treaty and optional terms in the AI's proposal, concessions in internal peace offers, detachment reassignment (`reassignContingent` stays unused; army splitting and re-sorting are in code since 2026-12-19, Rules 14–16), fog-of-war estimate of the enemy's evaluation.
- **Sync:** (`<section> = <kb rev> / <code rev>`)
  - Data Structures > Principles = 2 / -
  - Data Structures > Inputs (read-only) = 1 / -
  - Data Structures > Reserved interface (post-alpha) = 1 / -
  - Data Structures > Peace Conference (confirmed 2026-12-13) = 2 / -
  - Rules = 8 / 8
