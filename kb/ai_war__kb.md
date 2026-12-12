# AI — War — Knowledge Base

Status: first pass, 2026-11-11. **Minimal alpha interface only** (designer input: AI-War keeps minimal hooks while AI-Diplomacy carries the alpha demonstration). Written from `kb/ai_diplomacy__kb.md` Rule 5 and the stance/tactic notes in `kb/war__kb.md`; there was no `ai_war` doc or kb before. **Everything beyond those two sources is tagged (proposed)** and awaits the designer's OK.

**2026-12-04**: the designer asked that the AI open and propose in a Peace Conference (the Peace Conference on the Negotiation Session, `war__kb.md` rev 3 and `diplomacy__kb.md` rev 5, was confirmed 2026-12-03). Rule 8 ("no peace in alpha") is replaced and the section Peace Conference below is new; **its rules are proposed**.

## Data Structures

### Principles
- **Same surface as the player.** The AI moves armies, fields units, sets tactics and opens and fills a Peace Conference only through the actions the player has (`fieldUnits`, `orderMove`, `setTactic`, `declareWar`, `openPeaceConference`, `putTerm`). It owns no hidden numbers or privileged state.
- **Deterministic**, no LLM at runtime, no stored state of its own. Intent comes from AI-Diplomacy's cached Campaigns (read-only here).
- **Stance is not an AI-War output in alpha**: every Contingent is Balanced (`war__kb.md`). The interface for later stance rules is reserved (below).

### Inputs (read-only)
```
campaigns(A)  = AI-Diplomacy's cached Campaign list for Country A   // { target, type, since }
hostile(type) = type ∈ { Provoke, Strike, Squeeze }                 // (proposed) the types that justify visible force
war state, armies, border provinces, free Army labour per cell      // ordinary War/World Map readouts
```

### Reserved interface (post-alpha)
```
stancePolicy(contingent, army, campaign, war) -> stance            // owned here; alpha: always Balanced
```

### Peace Conference (proposed — 2026-12-04)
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
- **Not in alpha**: treaty terms or optional terms, softening or retracting a demand, concessions in the Rights/Duties vocabulary, internal wars, the one-shot `proposePeace`, a treaty session.

## Rules
1. **Pre-war deployment (proposed).** A non-player Country holding a hostile Campaign toward a Country it is not at war with raises one army at a border province (an own province adjacent to the target's), using part of the free Army labour of the most populous peasant cell of that Region. Positioning armies is the action; Show of Force is derived from it (`war__kb.md`), no separate order.
2. **Army handling at war** stays exactly the existing minimal behaviour (`simpleWar.js`): raise one army near the enemy border if none exists; idle armies march on the nearest enemy army, else the nearest enemy province.
3. **Tactic (proposed).** An army whose owner holds a Strike Campaign against one of the Country's current enemies is set to `aggressive`; otherwise `balanced`. The tactic is set per army until per-detachment tactics exist in code (`war__kb.md` Rule 26), then per detachment with the same rule. It is a free dial; changing it emits an order only when the value differs.
4. **Composition.** The AI fields what the cell can give and uses the Default sorting template once sorting exists; it never reassigns Contingents manually in alpha.
5. **Merge / Split.** The AI does not merge or split in alpha (proposed); both stay available to the player.
6. **Reinforcement** is automatic once implemented; the AI issues no order for it.
7. **War declaration** belongs to AI-Diplomacy (Strike Campaign: Declare War with goals proportionate to the CB). AI-War only reacts to a war that exists.
8. **Peace (proposed, 2026-12-04; replaces "no peace in alpha").** An AI Country opens a Peace Conference for a war it fights when it is weary or holds enemy provinces the enemy would give up, and proposes the largest set of cessions of occupied provinces the enemy would sign (Peace Conference above); everything after the proposal is Diplomacy's automatic step.

## Cross-references
- **AI — Diplomacy** — Campaigns drive Rules 1 and 3; Declare War is its action (`ai_diplomacy__kb.md`).
- **War** — actions, Show of Force, tactics, stances, Contingents, Reinforcement (`war__kb.md`); `peace_evaluation` and the Peace Conference's terms, Occupation and `enactPeace` (`war__kb.md`, Peace Conference rev 3).
- **Diplomacy** — the Negotiation Session: the AI's automatic sign-off at the approval level, the `war` Veto check on it, the optional-term test, the walk-out and the withdrawal mark (`diplomacy__kb.md`, Negotiation Session rev 5).
- **Actions** — AI orders use the same envelope and validation (`actions__kb.md`).

## Status
- **Settled (designer input, 2026-11-11)**: AI-War is minimal in alpha; border deployment, Declare War and default army handling are its hooks; stance changes for AI armies are its future job (Balanced for now). **Settled (designer instruction, 2026-12-04)**: the AI opens and proposes in a Peace Conference.
- **Proposed (awaiting OK)**: Rules 1, 3, 5 as written; the hostile Campaign types; **Rule 8 and the Peace Conference section as written: the two triggers (weary; holds enemy provinces the enemy would give up), the greedy demand set over occupied provinces, one proposal per conference per Country, the withdrawal cooldown of 3 turns, reading the enemy's evaluation as the meter does**.
- **Open**: when to soften or retract a demand that is not signed; treaty and optional terms in the AI's proposal; the AI as the recipient of a player's demands beyond the automatic sign-off; stance rules per tactic; per-detachment tactic assignment; use of standing vs. levy forces and scoped Mobilization; merge/split heuristics; fog of war (post-alpha).
- **Not yet done**: `ui__kb.md` hooks, numbers pass, `.outline/`. Spec: `spec/ai_war__spec.md`. Code: `src/modules/ai/aiWar.js` (opt-in), `src/modules/ai/aiPeace.js` (2026-12-04, opt-in with it).
- **Rev:** (tracked = every `###` under Data Structures; `Rules` as one section while it has no `###`; bootstrap 2026-11-12)
  - Data Structures > Principles = 2
  - Data Structures > Inputs (read-only) = 1
  - Data Structures > Reserved interface (post-alpha) = 1
  - Data Structures > Peace Conference (proposed — 2026-12-04) = 1
  - Rules = 2
