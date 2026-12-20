# AI — War — Knowledge Base

Status: first pass, 2026-11-11. **Minimal alpha interface only** (designer input: AI-War keeps minimal hooks while AI-Diplomacy carries the alpha demonstration). Written from `kb/ai_diplomacy__kb.md` Rule 5 and the stance/tactic notes in `kb/war__kb.md`; there was no `ai_war` doc or kb before. **Everything beyond those two sources was tagged as proposed**; the designer confirmed it on 2026-12-13.

**2026-12-04**: the designer asked that the AI open and propose in a Peace Conference (the Peace Conference on the Negotiation Session, `war__kb.md` rev 3 and `diplomacy__kb.md` rev 5, was confirmed 2026-12-03). Rule 8 ("no peace in alpha") is replaced and the section Peace Conference below is new; **its rules were confirmed 2026-12-13**.

**2026-12-04**: the designer asked that the AI open and propose in a Peace Conference (the Peace Conference on the Negotiation Session, `war__kb.md` rev 3 and `diplomacy__kb.md` rev 5, was confirmed 2026-12-03). Rule 8 ("no peace in alpha") is replaced and the section Peace Conference below is new; **its rules are proposed**.

## Data Structures

### Principles
- **Same surface as the player.** The AI moves armies, fields units, sets tactics and opens and fills a Peace Conference only through the actions the player has (`fieldUnits`, `orderMove`, `setTactic`, `declareWar`, `openPeaceConference`, `putTerm`). It owns no hidden numbers or privileged state.
- **Deterministic**, no LLM at runtime, no stored state of its own. Intent comes from AI-Diplomacy's cached Campaigns (read-only here).
- **Stance is not an AI-War output in alpha**: every Contingent is Balanced (`war__kb.md`). The interface for later stance rules is reserved (below).

### Inputs (read-only)
```
campaigns(A)  = AI-Diplomacy's cached Campaign list for Country A   // { target, type, since }
hostile(type) = type ∈ { Provoke, Strike, Squeeze }                 // (confirmed 2026-12-13) the types that justify visible force
war state, armies, border provinces, free Army labour per cell      // ordinary War/World Map readouts
```

### Reserved interface (post-alpha)
```
stancePolicy(contingent, army, campaign, war) -> stance            // owned here; alpha: always Balanced
```

### Peace Conference (confirmed 2026-12-13)
The AI takes part in a Peace Conference by two orders only, `openPeaceConference` and `putTerm`; **signing off, accepting optional terms and walking out are Diplomacy's automatic step for an AI side** (`diplomacy__kb.md`, Negotiation Session; the sign-off is still gated by the `war` Veto), so the AI never emits `acceptTerms` or `withdrawNegotiation`.
```
weary(me, enemy)  = peace_evaluation(me, enemy, no terms) approves          // it would sign a white peace as it stands
occupied(me, enemy) = provinces owned by enemy and occupied by me, by population descending (ties by id)
demands(me, enemy, table) = greedy over occupied(me, enemy) not already ceded on the table:
                    keep a province, as an obligatory Cede to me, while peace_evaluation(enemy, me, obligatory terms on the table + the demands kept so far + this one) approves
                    // the largest set the enemy would sign now; provinces that do not fit are skipped, later ones are still tried
```
- **Reading the enemy's evaluation.** `demands` reads the enemy's `peace_evaluation`, the quantity the negotiation meter shows (exact in alpha, `diplomacy__kb.md`); with fog of war it becomes an estimate and this rule is revisited.
- **Open** a conference when the war is active, not internal, both sides are Countries, the Country is a party, no conference is open for the war, no conference for this war was **withdrawn** within `ai.peace.cooldown` turns (placeholder 3; read from the closed sessions Diplomacy keeps, not stored here), and `weary` or `demands` is not empty. Only one AI side opens per turn (the first by Country id).
- **Propose** in an open conference of its war (opened by anyone) in which the Country has put no term: put every Cede of `demands` as an obligatory term, one `putTerm` each, on the turn after the session exists (a session is created during resolution, so planning sees it next turn). A conference in which the Country already has a term gets no new order; a weary Country with no demands puts nothing (a white peace).
- **Retract and soften (rev 2, proposed 2026-12-20; numbers placeholders)**: in an open conference the AI keeps its own Cede terms honest. A term whose province the AI no longer occupies is retracted at once. When the enemy still would not sign the obligatory table and a term of the AI is at least `ai.peace.soften` (2) turns old, the AI withdraws its least populous Cede term, one per turn, until the table is signable or empty. Once terms are gone the AI puts back only demands the enemy would sign (the demand rule above), so the table cannot loop.
- **Not in alpha**: treaty terms or optional terms, concessions in the Rights/Duties vocabulary, internal wars, the one-shot `proposePeace`, a treaty session.

## Rules
1. **Pre-war deployment (confirmed 2026-12-13).** A non-player Country holding a hostile Campaign toward a Country it is not at war with raises one army at a border province (an own province adjacent to the target's), using part of the free Army labour of the most populous peasant cell of that Region. Positioning armies is the action; Show of Force is derived from it (`war__kb.md`), no separate order.
2. **Army handling at war** stays exactly the existing minimal behaviour (`simpleWar.js`): raise one army near the enemy border if none exists; idle armies march on the nearest enemy army, else the nearest enemy province.
3. **Tactic (confirmed 2026-12-13).** An army whose owner holds a Strike Campaign against one of the Country's current enemies is set to `aggressive`; otherwise `balanced`. The tactic is set per army until per-detachment tactics exist in code (`war__kb.md` Rule 26), then per detachment with the same rule. It is a free dial; changing it emits an order only when the value differs. **Per detachment (confirmed 2026-12-13)**: Vanguard and Center follow that rule; the Rearguard is `defensive` while the Country is at war (its duty is to protect).
4. **Composition.** The AI fields what the cell can give and uses the Default sorting template once sorting exists; it never reassigns Contingents manually in alpha.
5. **Merge / Split (confirmed 2026-12-13).** A non-player Country issues at most one Merge per turn: the smaller army into the larger, for the first pair War accepts (same province, within depth tolerance). The AI splits only by Rule 15, and does not merge two armies that Rule 14 sends to different objectives.
6. **Reinforcement** is automatic once implemented; the AI issues no order for it.
7. **War declaration** belongs to AI-Diplomacy (Strike Campaign: Declare War with goals proportionate to the CB). AI-War only reacts to a war that exists.
8. **Peace (confirmed 2026-12-13; replaces "no peace in alpha").** An AI Country opens a Peace Conference for a war it fights when it is weary or holds enemy provinces the enemy would give up, and proposes the largest set of cessions of occupied provinces the enemy would sign (Peace Conference above); everything after the proposal is Diplomacy's automatic step.
9. **Mobilization (confirmed 2026-12-13).** At war, a non-player Country that already has an army and fields fewer men than `ai.war.mobilize.ratio` (placeholder 1; 0 = off) × its enemies' fielded men Mobilizes one Region on the enemy border, mustering there. One per turn; nothing when no cell there owes a levy. The AI does not set `standing_share`; Demobilization is Rule 10.
10. **Demobilization (confirmed 2026-12-13).** A non-player Country at war with nobody (rebel blocs included) and holding no hostile Campaign Demobilizes its levy (Empire scope) and gives no other army order that turn. Standing units stay.
11. **Stances (2026-12-13).** A non-player Country sets each detachment's stance from its tactic: Seek Battle → Aggressive, Garrison/Hold → Hold Formation, Shadow/Screen → Cautious, otherwise Balanced.
12. **War footing (proposed 2026-12-17, confirmed 2026-12-19).** A non-player Country at war, or holding a hostile Campaign, sets the standing share of the whole Country to a small value (placeholder 0.1) and returns it to 0 once neither holds. At war, every army carries a standard armor refit (placeholder 0.3). Orders are emitted only when the value differs.
13. **Internal wars (proposed 2026-12-17, confirmed 2026-12-19).** The Government of an internal war offers a settlement with no concessions and no secession once the war has lasted a number of turns (placeholder 6), then again every few turns (placeholder 3) while it lasts. The rebels' answer is the existing rebel Peace Conference rule.

14. **Objectives (proposed 2026-12-19).** A Country at war with two or more armies gives each idle army its own objective: an army already marching keeps its destination; the others, in army-id order, take the nearest objective that no army of the Country has yet, the nearest of all when every one is taken. Objectives are the provinces where enemy armies stand, then enemy-held provinces not yet occupied by us. A lone army keeps the existing behaviour (Rule 2).
15. **Splitting (proposed 2026-12-19).** An idle army with at least two Contingents, in no fight, that has at least 2.5 times the men of the strongest enemy army, while an objective is left that no army of the Country has, detaches its smallest Contingents (whole Contingents, at most 40% of its men, never all). At most one split a turn; the new army takes the free objective by Rule 14 the next turn.
16. **Re-sorting (proposed 2026-12-19).** An idle army, in no fight, whose Contingents the Default sorting template would place in another detachment for at least 20% of its men (the template run on a copy; typically after a merge or a first fielding) is sorted again. Single-Contingent moves (`reassignContingent`) stay unused: a whole-army sort covers every correction the AI can state.

## Cross-references
- **AI — Diplomacy** — Campaigns drive Rules 1 and 3; Declare War is its action (`ai_diplomacy__kb.md`).
- **War** — actions, Show of Force, tactics, stances, Contingents, Reinforcement (`war__kb.md`); `peace_evaluation` and the Peace Conference's terms, Occupation and `enactPeace` (`war__kb.md`, Peace Conference rev 3).
- **Diplomacy** — the Negotiation Session: the AI's automatic sign-off at the approval level, the `war` Veto check on it, the optional-term test, the walk-out and the withdrawal mark (`diplomacy__kb.md`, Negotiation Session rev 5).
- **Actions** — AI orders use the same envelope and validation (`actions__kb.md`).

## Status
- **Settled (designer input, 2026-11-11)**: AI-War is minimal in alpha; border deployment, Declare War and default army handling are its hooks; stance changes for AI armies are its future job (Balanced for now). **Settled (designer instruction, 2026-12-04)**: the AI opens and proposes in a Peace Conference.
- **Confirmed by the designer (2026-12-13)**: every item that was awaiting OK: Rules 1, 3, 5, 8, 9, the hostile Campaign types, the Peace Conference section.
- **Confirmed by the designer (2026-12-19)**: Rules 12–13 (war footing; internal-war settlement offers). **Proposed (2026-12-19, awaiting OK)**: Rules 14–16 (objectives, splitting, re-sorting), with a tactical trigger for each. Not done: detachment reassignment of single Contingents (no trigger the AI can state).
- **Open**: when to soften or retract a demand that is not signed; treaty and optional terms in the AI's proposal; the AI as the recipient of a player's demands beyond the automatic sign-off; stance rules per tactic; per-detachment tactic assignment; split beyond Rule 15 (detaching to screen or garrison); fog of war (post-alpha).
- **2026-12-13 (Rules rev 3, confirmed)**: Rearguard tactic (Rule 3), merging (Rule 5, replaces "no merge in alpha"), Mobilization (Rule 9).
- **Not yet done**: `ui__kb.md` hooks, numbers pass, `.outline/`. Spec: `spec/ai_war__spec.md`. Code: `src/modules/ai/aiWar.js` (opt-in), `src/modules/ai/aiPeace.js` (2026-12-04, opt-in with it).
- **Rev:** (tracked = every `###` under Data Structures; `Rules` as one section while it has no `###`; bootstrap 2026-11-12)
  - Data Structures > Principles = 2
  - Data Structures > Inputs (read-only) = 1
  - Data Structures > Reserved interface (post-alpha) = 1
  - Data Structures > Peace Conference (confirmed 2026-12-13) = 2
  - Rules = 8
