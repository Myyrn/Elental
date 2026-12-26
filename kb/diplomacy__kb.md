# Diplomacy — Knowledge Base

Status: structural shape settled — CB tiers, Sanctions/Dependency/Alliance
shared axis-bundle, Reputational Leverage, Diplomacy/Espionage
fixed-threshold action model. Leverage instrument selection and weighting live in AI-Diplomacy, not here. Covert Faction
Influence re-verified against the Actor-cell model (2026-11-01, see Status).
**Leverage Categories** (Economic/Diplomatic/Military/Cultural split) settled as derived readouts (2026-11-03) — see below.

**2026-11-01 overhaul pass**: Covert Faction Influence now includes foreign
propaganda into cell Preference stacks (Espionage-threshold, per target
Region); Cultural Leverage derived from culture-associated pools and
preference alignment; kin-state appeal opens the Oppression-of-a-Nation CB;
CB wording no longer reads the Portrait as a motive; Succession/Common Ruler
axes are post-alpha (Characters beyond alpha).

**2026-11-02 rules pass**: detection of covert influence = Observation +
counter-intelligence Espionage (additive) against the sender's concealment
tier; sender revealed at a higher threshold; false flags possible.

**2026-11-02 (Countries/Diplomacy pass)**: CB persistence classes (state-based /
event-based / structural), per-observer overreach penalty, binary below-threshold
actions with thresholds scaled by the target object, DomainVeto axis, Confederation
as a symmetric bundle, Leverage Categories as readouts.

**2026-11-10 designer input**: a Negotiation Session model — no fixed term, either side may withdraw at any time (restart from scratch), a satisfaction meter for the other side, and a decaying Reputational Leverage mark when the stronger Country withdraws. **The Diplomacy action catalogue is now written (Action Catalogue, below)**: one direction per action, grouped by axis, with Embargo (strength / Country or Regions / goods) and Tariffs replacing Trade Sanctions, separate alliance actions with a Benevolent Neutrality → Defensive Pact → Standing Offensive chain, and Improve Relations as a decaying opinion modifier. Show of Force is not a diplomatic action — it is derived from border deployment (`war__kb.md`). Items tagged **(proposed)** await the designer's OK.

**2026-11-15**: the trade axes now define a border's **openness** (Axis Bundle), which Economics reads to decide whether a border splits trade zones; the Economic Leverage readout notes the consequence for trade dependency (Leverage Categories).

**2026-11-29**: **Merger is a treaty kind** (designer decision; Sanction / Dependency / Alliance and Action Catalogue below). The mechanics (preconditions, what passes to the senior) are owned by `countries__kb.md`, Country Lifecycle; this file holds only its place among the treaty kinds.

**2026-12-01**: the **alpha shape of the Negotiation Session** is written down (Negotiation Session below, rev 3; Rule 30): the table of terms, the sign-off rule, satisfaction and walk-out, the withdrawal mark. **Confirmed by the designer the same day**, including the mark's sign and holder and the session covering the Peace Conference.
**Later 2026-12-01**: the **Peace Conference on the session** got its alpha shape (Negotiation Session, rev 4; Rule 31; the War side is in `war__kb.md`, Peace Conference rev 2).
**2026-12-03**: the designer **confirmed the Peace Conference shape** with two changes: the `war` Veto gates **signing off** the peace deal (not opening a conference), and a white peace is displayed as **White Peace** with an explanation (Negotiation Session rev 5, Rule 31; `war__kb.md`, Peace Conference rev 3). The difference between a peace-term session and a negotiation in peace is written down in the table of Negotiation Session.
**2026-12-04 (proposed)**: AI Countries open and fill a Peace Conference with the same two acts a player has (`ai_war__kb.md`); their sign-off, optional-term choices and walk-out stay this file's automatic step (Negotiation Session rev 6; no rule here changed).
**2026-12-07 (designer)**: a **Government default on a foreign creditor's debt gives the creditor's Country a Rights-tier CB, Restitution**, automatic or voluntary (Casus Belli rev 2; Rule 32; the default itself is Economics', `economics__kb.md`, Credit rev 3).

## Data Structures

### Casus Belli (CB)
Four tiers by grievance severity — NOT a war-goal license table; every
tier is diplomatically resolvable, tier only sets resistance-to-resolution.
```
CB.tier ∈ { Grievance, Rights, Sovereignty, Existential }
```
| Tier | Trigger examples |
|---|---|
| Grievance | insult, minor tariff breach, small unpaid tribute |
| Rights | broken treaty clause, Local Jurisdiction abuse, blocked trade edge, **a Government's default or repudiation of a debt owed to a foreign creditor (Restitution, 2026-12-07)** |
| Sovereignty | Veto break, forced-annexation attempt, backing a Nation's secession bid |
| Existential | Great-War-chain trigger, coalition action backed by the great powers (derived predicate, see Great-power backing) |

**Oppression-of-a-Nation CB** — tier derived per intervening Country:
```
IF oppressed Nation is intervener's own titular/kin population: tier → Sovereignty
ELSE (no kin/titular link): tier → Rights at most
```
**Kin-state appeal (2026-11-01)**: a faction's appeal to a foreign kin-state
(Internal Politics' faction action set) opens the Oppression-of-a-Nation CB
for that kin-state (Sovereignty tier for its kin population) plus optional
support as Facilitation Grants.

**Oppressed Nation (confirmed by the designer 2026-12-16)**: a Nation is oppressed in a Country while that Country's policy toward it is `suppress` and it has people there. Every other Country then holds the Oppression CB: Sovereignty if the Nation is one of its titular Nations, else Rights. State-based: it ends with the policy. The kin-state appeal is unchanged.

**Militaristic disposition (confirmed by the designer 2026-12-16)**: needs both a war record (`cb.militaristic.wars` wars started) and a Government Portrait Ruthlessness of at least `cb.militaristic.ruthlessness` (0.3, placeholder).

**Restitution CB (designer 2026-12-07; the default itself is Economics', `economics__kb.md`, Credit)**: when a Government repudiates its obligations (the voluntary `defaultDebt`) or defaults on them after the arrears limit, and a creditor cell belongs to **another Country**, that creditor's Country holds a **Rights-tier CB** against the defaulting Country. A creditor of the Government's own Country opens none. The CB is **event-based** (confirmed 2026-12-07): a decaying modifier whose persistence is that of the Rights tier (the debt record is gone, so no grounding fact remains for a state-based one), and it follows the **automatic default too**. It is a CB like any other (diplomatically resolvable, no war-goal license, Rule 1) and the only consequence the designer attached to a foreign default: no separate Reputational Leverage penalty is defined for it.

**CB overreach**: `overreach_magnitude = f(gap between CB tier and actual war goals claimed)`. The penalty is applied **per observer** (settled 2026-11-02): each Country's Reputational Leverage stack toward the overreacher takes a hit scaled by the magnitude and by that observer's closeness to the victim (alliance tier, kin ties, trade dependence) — never global. Curve shape: numbers pass. Unilateral Annexation of occupied territory is a forced-annexation act: Sovereignty-tier CB for the victim plus the per-observer overreach penalty — no separate penalty stack (settled 2026-11-03).

**CB persistence classes (settled 2026-11-02)** — all remain diplomatically resolvable:
- **State-based**: persists while the grounding fact holds, with no timer (an unremedied breach, occupied territory, a blocked edge, an uneven tariff relationship).
- **Event-based**: a decaying modifier stack like Sympathy; **persistence scales with tier** — a Veto break or forced-annexation attempt is event-based but outlasts minor insults (e.g. lingering border tension); Grievance-tier CBs fade fastest.
- **Structural**: standing and derived, **needing no prior justification**: (a) nationalism / long-lasting claims — derived from a titular or kin Nation's core or presence in foreign provinces (Nations data; `claims` in RelationState); (b) a **militaristic disposition** — an empire that is essentially militaristic, with a tradition of warring against everyone, holds a standing CB against any target. The disposition is derived from the Portrait (Ruthlessness) and the war record in the Decision Log, never stored, and observers already price it through Reputational Leverage.


**CB external recognition** (boolean, independent of tier): a Sanction can
strip external legitimacy. Target's own population still recognizes it
fully — internal Great-War-chain math, Defensive-alliance triggers, etc.
still read it normally; externally it scores full overreach and does NOT
pull in Defensive-tier allies.

### Reputational Leverage
Per-(Country, Country) decaying-modifier stack (like Nations' Sympathy) —
**not** the same stack as Government Portrait's Ruthlessness↔Restraint
(AI Countries: that axis drives behaviour; player Countries: the Portrait is
the observed action record; this stack is external belief about it, laggable
under poor intelligence).
```
fed by: CB overreach (−), promise fulfilled/broken (±), Veto/treaty
compliance (±), rejecting a coalition-backed demand (− only vs. that coalition's supporters, never global),
withdrawing from a negotiation as the stronger party (−, decaying; see Negotiation Session)
```
Never a freely-spent independent currency.

### Great-power backing (derived — replaces "Concert", 2026-11-03)
"Concert" is a metaphor: no body, no vote, no entity. International order is the web of lateral treaties plus the weight of the strongest Countries.
A Sanction or Coalition is **great-power-backed** when its imposers include a sufficient share of the strongest Countries, ranked by the Military and Economic
Leverage readouts. "Great-War-chain" means propagation through the alliance/treaty graph only — no global tension metric (cross-module notes).

### Government-to-Government standing (settled 2026-11-03)
`RelationState.opinion` = Government-to-Government Foreign Standing (Internal Politics, derived: the Weight-aggregate of the powerful cells' Foreign Standing toward the other Country + alignment between this Government's amalgam and the other's observed Portrait). It is distinct from Reputational Leverage (external belief about conduct) and from Sympathy (Nation × Country). **Improve Relations** (2026-11-10) adds a decaying modifier term to it — the same baseline-plus-decaying-modifier shape, cached and re-derivable, never spendable.

### Leverage (general)
NOT a scalar, not modeled here — a set of typed, granular instruments
(e.g. a specific-commodity embargo threat). Instrument selection is an
AI-behavior concern (AI-Diplomacy).

### Leverage Categories (readouts settled 2026-11-02; weights by AI-Diplomacy from the Portrait, settled 2026-11-03)
**Settled boundary**: the categories are derived per-(Country, Country) readouts with no stored aggregate; any weighting is applied only at an AI decision (AI-Diplomacy).
Splits Leverage into weighted subscores, evaluated per diplomatic decision
rather than as one aggregate:
```
Leverage(A, B or Bloc) = { Economic, Diplomatic(Reputational), Military, Cultural }
```
- **Scope**: bilateral per Country-pair, OR per Alliance-bloc-pair (e.g.
  A vs. B+B's allies combined) — resolved at negotiation/decision time,
  not stored continuously. **In code for the stronger-party read (confirmed by the designer 2026-12-17)**: a bloc is the Country with its Defensive and Standing Offensive allies and Confederation members.
- **Weighting**: per-decision, weights vary by country profile and
  challenge/situation type — not a fixed global weighting. Weighting is owned by AI-Diplomacy and seeded from the Portrait (e.g. Ruthlessness raises the Military weight); player-run Countries see only the readouts.
- **Threshold override**: an existential-threat state can promote a
  single category (typically Military) above its normal weight, enough
  to override an otherwise-unfavorable aggregate — e.g. a country with
  poor Economic leverage still goes to war rather than accept erasure.
  Trigger: a core province occupied, or an Existential CB held against the Country (settled 2026-11-03); the threshold value is a numbers-pass item.
- **Military category feed**: fed in part by War's **Show of Force** (formerly Troop Training, see `war__kb.md`) — a decaying modifier derived from troops deployed in border Regions adjacent to a specific Country/Bloc while no war is ongoing between them. Stacks with War Exhaustion and other
  active-war Military Leverage penalties; does not replace them.
- **Cultural category (derived — settled 2026-11-01)**: sourced from the
  Country's culture-associated labour pools (Teaching, Culture — printing/
  distribution, cultural propaganda) directed at the target; realized as the
  Weight-aggregated alignment of the target's cell Preference vectors to this
  Country's observed Portrait. The other categories likewise read existing
  data: Economic from trade dependency (throughput), Military from War
  (Show of Force, exhaustion readout), Diplomatic = the Reputational stack.
- **Economic category and cross-border zones (2026-11-15)**: trade dependency counts the trade edges that cross between zones of different Countries. Trade zones are not bounded by Country borders (`economics__kb.md`, Trade-Zone Network), so with an open border the cross-Country edges shrink and the Economic readout falls; an embargo or bans split the zones again and it rises. This is a consequence of the derivation, not a separate rule.
- Aggregation formula, per-category computation (beyond Military's War-kb
  feed), country-profile-driven weighting, threshold trigger condition:
  **open, implementation-deferred**.

### Negotiation Session (2026-11-10)
```
Negotiation(A, B) = { terms (each side's proposals; the Peace Conference's are stacks, war__kb.md),
                      state ∈ open | concluded | withdrawn,
                      satisfaction(A), satisfaction(B), walkout_threshold(A), walkout_threshold(B) }
```
- **No fixed term.** A negotiation stays open until it concludes or a party withdraws — it has no turn limit.
- **Withdrawal at any time.** Either Country may withdraw whenever it judges necessary. A withdrawn negotiation is closed; a later negotiation **starts completely from scratch** (no proposals, concessions or progress carry over). The UI warns before a withdrawal (`ui__kb.md`).
- **Satisfaction** of a side is a derived readout of how well the terms on the table serve its stance (the same stance-times-modifier shape as the rest of the skeleton; in a war it is the side's `peace_evaluation`, `war__kb.md`). When it falls below the side's walk-out threshold that side ends the negotiation. The other side's satisfaction and its walk-out threshold are shown as a **meter**: **exact in alpha**; a **fog-of-war estimate** (stamp `estimated`) once fog-of-war exists (post-alpha).
- **Withdrawal leaves a decaying mark** when the withdrawing Country is the **stronger** party — stronger by the Leverage-readout comparison at negotiation time (bilateral or bloc-pair scoping, as in Leverage Categories). The mark is a decaying negative modifier on the Reputational Leverage stack **toward the withdrawing Country** held by the other party (**confirmed 2026-12-01**: sign negative; it lowers the withdrawer's Diplomatic Leverage over the other party). A weaker Country that withdraws leaves no mark. The mark is cached and re-derivable like any modifier — never a spendable currency.
- **Scope (confirmed 2026-12-01)**: the session applies to every bilateral diplomatic negotiation, including the Peace Conference (war and internal-conflict terms alike). The Peace Conference's alpha shape on the session is below.
- **Alliance negotiation (2026-11-10)**: a higher link in the alliance chain automatically covers the lower links; the lower actions are **disabled** (greyed out) in that negotiation.
- **Alpha shape (2026-12-01, confirmed by the designer)**:
  - **The table.** A session is opened by one Country with another (one open session per pair at a time). Each side puts **terms** on the table; a term is a treaty of the existing kinds (the alliance tiers, Dependency, Confederation, Cooperation, Merger — a Sanction or Embargo is a unilateral act and is never a treaty-session term; for peace terms see Rules). A term is checked like a treaty proposal when it is put (unknown axis, overlord or senior not a party, a Merger's preconditions) and an identical term is refused. Terms can be removed by the side that put them. The alliance chain applies on the table: putting a higher link replaces the lower chain links already there, and a lower link is refused while a higher one stands; Coalition and Guarantee are independent.
  - **Sign-off.** The side that edits the table (puts or removes a term) signs off on it as it then stands, and any edit clears the other side's sign-off. The other side signs off with an explicit accept; an AI Government signs off by itself once its satisfaction reaches the approval level of the treaty stance. When both have signed off, the session **concludes** at the Diplomacy step: every term goes through ratification as for a proposal — the treaty Veto holders of both Countries, ForeignPolicy consent, a Merger's preconditions checked again — and a term that fails is struck with its reason while the others are installed. The session then closes.
  - **Satisfaction and walk-out.** The satisfaction of a side is the **mean over the terms on the table of its treaty stance** (the stance of the ratification skeleton: material self-interest of the term × a modifier from the other Country's Reputational Leverage); an empty table reads 0. The walk-out threshold is the approval level lowered by a gap (**placeholders**; numbers pass). An **AI side** whose satisfaction is below it **withdraws automatically** at the Diplomacy step, which counts as a withdrawal for the mark. **A player side never withdraws automatically** (2026-12-25): only the player's own withdrawal closes its side.
  - **The mark.** The withdrawing Country is the stronger party when it wins **more of the four Leverage categories** against the other than the other wins against it (categories compared one by one, never summed; a tie leaves no mark). The mark is a negative modifier of fixed size on **the other Country's Reputational Leverage stack toward the withdrawing Country**, which lowers the withdrawer's Diplomatic Leverage over it, and decays like the rest of the stack. Bloc-pair scoping applies to the comparison (confirmed 2026-12-17): the other side counts with its bloc.
  - **Meter.** A side sees the other side's satisfaction, walk-out threshold and sign-off, stamped `live` (exact in alpha).
  - **Not in the alpha slice**: the fog-of-war estimate. (Bloc-pair scoping and AI Countries in a treaty session are in the slice since 2026-12-17.)
- **Peace Conference on the session (2026-12-01; confirmed 2026-12-03 with the changes marked; the War side is `war__kb.md`, Peace Conference rev 3)**:
  - **A session of a second kind.** A Peace Conference is a session opened for an **active war** between two Countries (one conference per war); it follows every rule above except the points below. **Opening is not gated** (changed 2026-12-03); the `war` Veto gates the sign-off. The one-shot Propose Peace stays as a shortcut.
  - **A different mechanic from a negotiation in peace (2026-12-03).** The two kinds share the session engine (the table, the sign-off bookkeeping, withdrawal from scratch, the mark, the meter) and differ as follows:

| | Treaty session (in peace) | Peace Conference (in a war) |
|---|---|---|
| Opened for | a pair of Countries (one open per pair) | an active war between two Countries (one per war) |
| Terms | treaty kinds: alliance links, Dependency, Confederation, Cooperation, Merger | Cede, Dependency, Alliance, Confederation, Cooperation (no Merger), each obligatory or optional |
| Satisfaction | mean treaty stance over the terms (empty table reads 0) | `peace_evaluation` of the obligatory terms |
| Sign-off | the editor signs off by editing | explicit only; editing clears both; the `war` Veto gates it |
| Optional terms | none | accepted one by one by their recipient |
| Conclusion | ordinary treaty ratification (treaty Veto holders, ForeignPolicy consent); failed terms struck | the accepted terms are installed with no treaty ratification (the `war` Veto took its place); a Cede that no longer holds is struck; Occupation removed, war ends |
| Empty table | cannot be signed | can be signed: a **White Peace** |

  - **Terms.** Peace terms: **Cede** a province and the treaty terms Dependency, Alliance, Confederation, Cooperation, **Demand** and **Sanction** (confirmed 2026-12-15; no Merger in alpha); each carries a class, **obligatory** (the default) or **optional**.
  - **Satisfaction** is the side's **`peace_evaluation` of the obligatory terms** on the table (both stacks), not the mean treaty stance; the walk-out threshold and the AI sign-off use the same approval level and gap.
  - **Optional terms** are accepted or refused one by one by their recipient: an AI recipient accepts an optional term when its `peace_evaluation` of the obligatory terms plus that term approves; a player recipient names the optional terms it accepts when signing off (none named = all). Any edit clears the acceptances.
  - **Sign-off and the `war` Veto (2026-12-03).** Signing off is the Government decision that ends the war and is gated by the `war` Veto domain of the signing Country; putting and removing terms is not gated. In a Peace Conference an edit signs nobody off and clears both sign-offs. An AI side signs off only when the same gate would not block it.
  - **White Peace (2026-12-03).** No obligatory term and no accepted optional term at conclusion: the war ends, nothing changes hands, no treaty is made, the Occupation of both sides is removed. Shown in the UI as **White Peace** with an explanation, never as a lack of terms; derived, never stored.
  - **Conclusion** installs the obligatory terms and the accepted optional terms **without the treaty Veto ratification**, removes Occupation and ends the war; the conference then closes. A Cede whose province no longer belongs to the ceding side is struck (2026-12-03, built on the designer's order, to be confirmed; proposed 2026-12-04: the same check guards the one-shot Propose Peace, `war__kb.md`). A conference whose war ends by another path closes without a mark.
  - **AI Countries (2026-12-04, proposed)** open a conference and put their demands with the player's own acts (`openPeaceConference`, `putTerm`; the rules are `ai_war__kb.md`); their sign-off, optional-term choices and walk-out are this file's automatic step above. AI proposals in a treaty session: `ai_diplomacy__kb.md`, Rules 12-13.
  - **Internal wars** open the same session with Concession and Secession terms (`war__kb.md`, Internal armed conflict — sizing and resolution; confirmed by the designer 2026-12-16). **Not in this shape**: a Merger or Sanction as a peace term, an AI proposing in a treaty session.

  - **The negotiation screen (2026-12-25, designer; drawn by `ui__kb.md`, Negotiation Screen).**
    - A session stays **two-sided**. Around each side are shown its **participants**, which are not all its allies: in a Peace Conference the Countries fighting on that side now (one out by a separate peace, or that never joined, is absent); in a treaty session the Countries the side's terms would bind (its bloc).
    - **Draft**: the player's changes are saved as queued orders when the screen is left and take effect when the next turn is calculated; until then they can be edited or discarded.
    - **Term weight** (derived): the side's satisfaction with the term minus without it. **Leverage factors** (derived): the five largest signed contributions to each of the four categories (reputation entries; cross-border trade edges; armies, Exhaustion and Show of Force; cell groups), never summed across categories.

 — Sanctions/Dependency/Alliance)
```
Axis ∈ { CultureLanguageSovereignty, MilitaryCap, ForeignPolicy,
         TradeAccess, Succession, Fortification, ResourceExportBan,
         LaborMigrationBan, DomainVeto, ... extensible }
AxisGrant = { axis, terms, scope }
```
| Axis | Effect |
|---|---|
| Culture/language sovereignty | forces titular-Nation status |
| Military cap | Levy Duty / Army sub-pool ceiling; breach = CB for neighbors |
| Foreign policy | target can't ratify treaties without grantee consent |
| Trade access | forced tariff-exemption or embargo vs third party |
| Succession | approval/veto over ruler selection — post-alpha (Characters beyond alpha) |
| Fortification | region-set or whole-Country ban-new-construction / forced-dismantlement |
| Resource export ban | single-good embargo, `throughput_cap → 0` on that edge |
| Labor migration ban | blocks cross-Country Teaching-recruitment |
| Domain Veto (2026-11-02) | grantee holds a Veto over named Rights/Duties domains of the grantor (reuses Internal Politics' consent gating); replaces Countries' `government_form` |

- **Border openness (settled 2026-11-15, alpha shape)**: the trade axes also fix how open the border between two Countries is. **Openness** is a number in [0, 1], the **share of goods that can cross the border**: a Resource export ban closes one good, a TradeAccess embargo (or an Embargo action) closes every good, and a border with every good closed reads 0; an unrestricted border, or two provinces of one Country, read 1. It is symmetric between the two Countries and never stored. Economics reads it to scale the pull a neighbour exerts across the border in the trade-zone hub climb, and counts the border as closed below a floor (`economics__kb.md`, Trade-Zone Network). **Tariffs** will lower openness by their rate once designed (Action Catalogue, Trade); until then only embargoes and export bans do.

### Sanction / Dependency / Alliance
```
Sanction   = { imposers: Set<Country> (≥1, ad hoc or great-power-backed), target, axes }
Dependency = { overlord, dependent, axes }   // imposed, persistent, asymmetric
AllianceTier(A,B) ∈ { Guarantee, BenevolentNeutrality, Defensive,
                       Coalition, StandingOffensive, Confederation }
Merger     = { senior, lesser }              // a treaty kind that executes once (2026-11-29, below)
```
| Tier | Shape |
|---|---|
| Guarantee | asymmetric: guarantor defends, no reciprocal obligation |
| Benevolent Neutrality | mutual non-aggression + CB-suppression |
| Defensive | + mutual defense trigger, feeds Great-War chain; gated by CB external recognition |
| Coalition | situational offensive against a named Country (the coalition goal), expires with named conflict |
| Standing Offensive | open-ended mutual offensive commitment |
| Confederation | symmetric Dependency-style bundle: each member grants the same axes (any axes of the shared menu — e.g. ForeignPolicy, MilitaryCap, TradeAccess, DomainVeto — granted symmetrically; optional Common Ruler — post-alpha, Characters beyond alpha); changes need mutual consent; no overlord and **no teeth** beyond the axes' own effects |

Dependency's dependent titular status survives by default unless
CultureLanguageSovereignty is bundled. Active Alliance (≥Benevolent
Neutrality) adds a standing Reputational Leverage bonus between parties.

**Merger (settled 2026-11-29, designer)** is a **treaty kind**, proposed, answered and ratified like any other (counterpart Government plus the `treaty` Veto holders of each side), with one party named the **senior** and the other the **lesser**. It carries no axes and is **not an enduring treaty**: it executes once on ratification and leaves a record. It requires the senior's **high Leverage over the lesser** (the Leverage Categories readouts, compared category by category, never summed) and the **strategic benefits the lesser provides the senior**; a Dependency that forbids the lesser its sovereignty blocks it. On execution the senior inherits the lesser's open wars and obligations (treaties, claims, CBs); the lesser's Dependency treaties are ignored. The full rule, the effects on the lesser and the open items are owned by `countries__kb.md` (Country Lifecycle).

### Cooperation / Facilitation Grant
```
Cooperation(A,B) = Set<axis>, axis ∈ { Trade, Scientific, LegalJustice, ... }
FacilitationGrant = { grantor, grantee, specific_asset, terms }   // lightest tier, scoped micro-Right
```
Cooperation can exist with zero political alliance.

### Diplomacy/Espionage Action Threshold (settled 2026-11-02)
```
Action(type, tier) requires labor_threshold = base(type, tier) × target_scale(target object)
committed ≥ threshold → full effect; committed < threshold → nothing happens (binary)
Investing beyond threshold: no additional benefit.
```
- **Binary below threshold**: the action fails and the committed labour is **not refunded** (it stays a zero-sum claim for that turn).
- **Fixed per action type and tier, scaled by the targeted object's own parameters** — e.g. Region-targeted Espionage cost is multiplied by that Region's population — but it **never depends on the opposing empire's size**.
- The concealment-tier threshold of a covert action carries the same target scale, so detection thresholds follow it.
Balance lever is breadth (many simultaneous actions), not depth. Actions with no Region target (settled 2026-11-03): there is no general rule — each action type declares its own target-scale parameter, a derived property of the targeted object, when it is designed. An action type without one is incomplete.

### Action Catalogue (2026-11-10)
The player-facing list of Diplomacy actions, grouped by axis and phrased in common strategy-game and political language. Conventions:
- **One direction per action.** Positive and negative actions that affect the same parameter are separate actions (a Trade Agreement is not an Embargo). A positive action takes **0 to 100**, a hostile action **−100 to 0**; some actions use named tiers, and any action may carry a **duration** where one makes sense. Each action follows its own parameter rules.
- Each action declares its **parameter type, its own target-scale (Rule 20, Action Threshold), a default visibility** and a **narrative paragraph without mechanics** (`narrative` text, content still to be written, as for Laws).
- **Kinds (proposed)**: an *agreement* needs the counterpart's ratification (Negotiation Session); a *unilateral act* takes effect by itself (it may carry a CB for the target); a *demand* is put to the target, which accepts it, rejects it (Reputational and CB consequences) or is pushed into it by Leverage.
- Every action writes ordinary state (axes, modifier stacks, treaties); the catalogue adds no new stock.

**Trade (TradeAccess, ResourceExportBan)**
| Action | Kind | Parameters |
|---|---|---|
| Trade Agreement | agreement | access 0–100; duration |
| Tariff Exemption | agreement | exemption 0–100; goods (all or chosen); duration |
| Impose Tariff | unilateral | tariff −100–0 (0 none, −100 prohibitive); goods (all or chosen); duration |
| **Embargo** | unilateral, one or more imposers | strength −100–0; target scope: the **entire Country** or **chosen Regions**; goods: **all of the market** or **chosen goods**; duration |

- **Embargo replaces "Trade Sanctions"** (they were the same thing). It writes a `Sanction` with the TradeAccess or ResourceExportBan axis: strength scales `throughput_cap` toward 0 on the affected edges and goods; a single chosen good at full strength is the old ResourceExportBan. Imposers are ad hoc or great-power-backed as before. Region-targeted embargoes scale their threshold by those Regions' own parameters. An Embargo also lowers the border's **openness** (Axis Bundle) — to 0 for the whole market at full strength.
- **Tariffs replace the Sanction tiers.** Tariff mechanics (rates on goods crossing the border) are Economics' (`economics__kb.md`); this action only sets them diplomatically **(proposed alignment with Economics' Estate-Tariffs/zone tolls)**.
- **Tariff asymmetry (derived, proposed)**: `tariff_asymmetry(A, B)` is a readout comparing the tariffs each Country imposes on the other, weighted by trade dependency. Uneven tariffs give the disadvantaged side a **Grievance-tier, state-based CB while the asymmetry holds** and an opinion modifier, so mutual tariffs the parties feel are uneven can harm relations; **Embargo is the escalation** the disadvantaged side may choose.
- **Alpha form of the Trade actions (rev 3, proposed 2026-12-20; numbers placeholders).** *Impose Tariff* (unilateral): tariff −100 to 0 on the importer's side of one target Country, on all goods or a chosen list, optionally for a number of turns; it adds to the imposer's State tariff dial on goods entering from that target only (the exporter's side is untouched); one live act per (imposer, target), a new one replaces the old, 0 lifts it. *Trade Agreement* and *Tariff Exemption* (agreements): a Cooperation treaty carrying a `TradeAccess` term, `access` or `exemption`, 1 to 100, optionally with a duration; they ratify like any treaty. An Exemption scales every State tariff between the two Countries (dial and Impose Tariff, on the chosen goods) down by its share, the largest one counts. A Trade Agreement lowers the cross-border flow friction between them by its access share. An agreement with a duration lapses when it runs out. Tariff asymmetry compares the pair rates (what each side charges on the other's goods, after Exemptions).

**People (LaborMigrationBan)**
| Action | Kind | Parameters |
|---|---|---|
| Migration Treaty | agreement | freedom 0–100; duration |
| Migration Ban | unilateral | strictness −100–0; duration |

**Military (MilitaryCap, Fortification, Alliance)**
| Action | Kind | Parameters |
|---|---|---|
| Military Access | agreement | scope (Regions or Country); duration |
| Demand Disarmament | demand | cap as a share of the target's Levy/Army ceiling; duration |
| Ban Fortification | demand | scope (chosen Regions or whole Country); mode: ban new construction / force dismantling |
| *Alliance actions* | agreement | see below |

- **Alliance actions** (a subsection of Military): **Benevolent Neutrality**, **Guarantee**, **Defensive Pact**, **Standing Offensive** and **Coalition** are five separate actions.
  - **Chain**: Benevolent Neutrality → Defensive Pact → Standing Offensive. Agreeing a higher link automatically covers the lower ones, which are **disabled during that negotiation**.
  - **Independent** (settled 2026-11-10): **Coalition** (situational offensive for one named conflict; it imitates a Defensive Pact or Standing Offensive but only for that conflict, expires with it, requires and disables nothing) and, taken the same way, **Guarantee** (one-sided; no reciprocal obligation) **(Guarantee's independence is my reading — not stated)**.
  - **Confederation** is a symmetric Sovereignty bundle (below), not an alliance link.
- **Declare War** and **Propose Peace** belong to War (`war__kb.md`; peace terms are the Peace Conference stacks); they are listed here only for completeness.
- **Show of Force is not a diplomatic action** (confirmed 2026-11-10): troops deployed in border Regions adjacent to a Country with no war between the two produce a decaying Military Leverage modifier, derived from the deployment (`war__kb.md`).

**Sovereignty (CultureLanguageSovereignty, ForeignPolicy, DomainVeto)**
| Action | Kind | Parameters |
|---|---|---|
| Impose Cultural Autonomy | demand | option: titular status for Nation X; duration or permanent |
| Take Over Foreign Policy | demand | option: treaty consent only / consent and veto |
| Demand a Say in Domestic Law | demand | Veto domain checklist (Internal Politics' domain list); duration |
| Establish Dependency | demand | bundle of axes chosen from the shared menu |
| Confederation | agreement | symmetric bundle of the same axes; mutual consent |
| **Merger** (2026-11-29) | agreement | the senior (one of the two parties); no axes; needs the senior's Leverage over the lesser and the strategic benefits the lesser provides (`countries__kb.md`) |

**Cooperation**
| Action | Kind | Parameters |
|---|---|---|
| Scientific / Legal Exchange | agreement | cooperation axis; duration |
| Gift / Facilitation Grant | agreement | specific asset; terms |

**Intelligence (Espionage threshold)**
| Action | Kind | Parameters |
|---|---|---|
| Propaganda (overt) | unilateral | target Region; exports the sender's Portrait |
| Covert Influence | unilateral | target Region; Portrait axis or chosen point; concealment tier; optional false flag |

**Relations**
| Action | Kind | Parameters |
|---|---|---|
| **Improve Relations** (confirmed 2026-11-10) | unilateral | none beyond the target; the effect decays |

- **Improve Relations** adds a **decaying modifier to the Government-to-Government `opinion`** (talking and showing respect matters as much as direct action). It is a fixed-threshold Diplomacy action, binary below threshold, and it does not touch cells' Foreign Standing (that is propaganda). **Repeating it while a modifier is active refreshes the modifier to full instead of stacking**, so the benefit has a ceiling. It cannot be bought in bulk; the modifier is cached and re-derivable.
- **Open**: a hostile counterpart (a Denounce / Insult action — the Grievance tier already lists insult as a trigger); whether Improve Relations needs a distinct target-scale (Rule 20); parameters and thresholds for every action (numbers pass).

### Covert Faction Influence & Foreign Propaganda (settled shape 2026-11-01)
Espionage-threshold actions per target Region (fixed threshold — breadth,
not depth, per the Action Threshold model above); fixed magnitude per action,
sustained by recommitting each turn (decaying modifier). Writes into a
foreign (Nation, Estate, Region) cell's existing IP fields:
```
- Opinion-toward-Government adjustment — target-agnostic (may benefit a
  third party, proxy-pull)
- Grievance-bucket injection
- Preference-modifier push (foreign propaganda) into the target cells'
  Preference stacks
```
**Message**: overt propaganda exports the sender's own Portrait (its observed
ideal point); covert influence may push toward any chosen point at a
deniability cost.
**Attribution/deniability**: reuses awareness × causal visibility (Internal Politics), evaluated per observer: the observer's detection strength against the concealment tier decides undetected / act detected / sender revealed (settled 2026-11-03); detection gives the victim a Grievance- or Rights-tier CB.
**Detection (settled 2026-11-02)**: the defender's detection strength in a target Region = committed Observation (`administration__kb.md`) + committed counter-intelligence Espionage, which **stack additively** (two ways of noticing: official observation vs. counterintelligence measures). Fixed-threshold tiers, no benefit beyond a threshold: (1) the **act** is detected at or above the concealment threshold of the sender's chosen tier; (2) the **sender is revealed** only at a separate, higher attribution threshold. Counter-intelligence Espionage comes from the same pool as outbound Espionage actions (zero-sum).
**False flag**: a country with strong Espionage may add a false-flag option to a covert action at an extra Espionage threshold; attribution then points at the chosen apparent sender, and seeing through it requires detection strength at or above the false-flag threshold. A CB is granted only against the sender the victim attributes, so a false flag exposes the apparent sender until it is seen through; seeing through reveals the true sender. **Exposure costs the true sender both Reputational Leverage and a CB against it. There are no limits on whom a false flag may implicate** — the player/Portrait decides whether to risk relations, even with a friendly country. Open: exact thresholds (numbers pass).

## Rules
1. No CB tier grants a war-goal license by itself.
2. CB overreach judged against actual goals claimed vs. citing CB's proportionate tier.
3. CB external recognition is independent of tier and of the target's own internal recognition.
4. Sanctions/Dependency/Alliance-Confederation share one axis menu — differ only in symmetry/compulsion/bundling.
5. Reputational Leverage and Portrait's Ruthlessness↔Restraint are separate stacks — never merged.
6. Rejecting a demand backed by a coalition costs Reputational Leverage only with that coalition's supporters, never globally.
7. Labor beyond an action's threshold produces no additional effect.
8. Defensive-tier mutual-defense only triggers if the attacked party's CB is still externally recognized.
9. Leverage Categories are evaluated per-decision, not summed into one number; an existential-threat threshold can let one category override an unfavorable aggregate.
10. Military Leverage category stacks with War Exhaustion / active-war penalties — it does not substitute for them.
11. Foreign propaganda is an Espionage-threshold action per target Region; overt propaganda exports the sender's Portrait, covert may push any point at a deniability cost.
12. Detected covert influence gives the victim a Grievance- or Rights-tier CB; deniability = low causal visibility.
13. Cultural Leverage is derived from culture-associated pools and realized as preference alignment to the sender's observed Portrait.
14. Detection strength in a Region = committed Observation + counter-intelligence Espionage (additive); act-detection and sender-attribution are separate fixed thresholds; false-flag operations are an optional higher-threshold concealment.
15. CB persistence classes: state-based (while the grounding fact holds), event-based (decaying, persistence scales with tier — a Veto break outlasts minor insults), structural (standing, no prior justification: nationalism/long-lasting claims, militaristic disposition).
16. CB overreach is a per-observer Reputational Leverage penalty scaled by the observer's closeness to the victim — never global.
17. Below-threshold Diplomacy/Espionage actions are binary with no refund; thresholds are fixed per type/tier and scaled by the target object's parameters, never by the opponent's empire size.
18. DomainVeto is an axis in the shared menu; Confederation is a symmetric bundle with mutual consent and no teeth beyond the axes' own effects.
19. Leverage Categories are derived readouts with no stored aggregate; weighting happens only at an AI decision.
20. Every Diplomacy/Espionage action type declares its own target-scale parameter.
21. A negotiation has no fixed term; either side may withdraw at any time, and a later negotiation starts completely from scratch (2026-11-10).
22. The other side's satisfaction and walk-out threshold are shown as a meter — exact in alpha, a fog-of-war estimate once fog-of-war exists (2026-11-10).
23. Withdrawing leaves a decaying Reputational Leverage mark only when the withdrawing Country is the stronger party by the Leverage-readout comparison; the mark is cached and re-derivable, never spendable (2026-11-10; sign negative and holder = the other Country's stack toward the withdrawer, confirmed 2026-12-01).
24. Every action in the catalogue has one direction: positive 0–100, hostile −100–0, or named tiers, with optional duration; a positive and a negative action on the same parameter are separate actions (2026-11-10).
25. Embargo is the single trade-sanction action: strength −100–0, target the entire Country or chosen Regions, goods all or chosen; Tariffs replace the Sanction tiers, and uneven mutual tariffs are a derived relationship readout that can open a Grievance-tier CB (2026-11-10; tariff-asymmetry details proposed).
26. Alliance actions are separate: Benevolent Neutrality → Defensive Pact → Standing Offensive form a chain in which a higher link covers and disables the lower ones during negotiation; Coalition (and Guarantee) are independent (2026-11-10).
27. Improve Relations adds a decaying modifier to the Government-to-Government `opinion`; repeating it refreshes the modifier to full and never stacks; it is not propaganda (2026-11-10).
28. Show of Force is not a diplomatic action; it is derived from troop deployment (`war__kb.md`, 2026-11-10).
29. **Merger is a treaty kind that executes once, not an enduring treaty; it needs the senior's high Leverage over the lesser (category by category, never summed) and the strategic benefits the lesser provides; a Dependency forbidding the lesser its sovereignty blocks it; its effects are owned by `countries__kb.md` (2026-11-29).**
30. **Alpha negotiation table (2026-12-01, confirmed)**: a session holds treaty terms of both sides; whoever edits the table signs off on it and clears the other's sign-off; when both have signed off every term is ratified as a proposal would be and the session closes; satisfaction is the mean treaty stance over the terms; a side below its walk-out threshold withdraws automatically; withdrawing as the stronger party (more Leverage categories won, never summed) leaves a decaying negative mark on the other Country's stack toward the withdrawer.
31. **(2026-12-03, confirmed with changes)** A Peace Conference is a session of a second kind opened ungated for an active war between two Countries (one per war): its terms are Cede and treaty terms (no Sanction, no Merger), each obligatory or optional; a side's satisfaction is its `peace_evaluation` of the obligatory terms; optional terms are accepted one by one by their recipient; the `war` Veto domain gates signing off (not opening, not editing), editing signs nobody off and clears both sign-offs; a conference with no obligatory and no accepted optional term concludes as a White Peace; conclusion installs the accepted terms without the treaty Veto ratification (a Cede that no longer holds is struck), removes Occupation and ends the war (`war__kb.md`, Peace Conference). **(Proposed 2026-12-04)** an AI Country opens and fills a Peace Conference with the same acts (`ai_war__kb.md`); its sign-off stays this file's automatic step.
32. **(2026-12-07, designer)** A Government's default on a debt owed to a creditor cell of another Country, automatic or voluntary, gives the creditor's Country a Rights-tier, event-based CB (Restitution) against the defaulting Country; a domestic creditor opens none, and no separate Reputational Leverage penalty is defined (`economics__kb.md`, Credit rev 3).

**MilitaryCap breach (alpha, 2026-12-13)**: a Country fielding more men than its cap gives each neighbouring Country a Grievance casus belli, renewed only after it lapses.

**Military Access (2026-12-13)**: a treaty in which one party (the grantor) lets the other's army supply use its territory. Negotiated by proposal like other treaties; not a peace term.

**Alpha forms (2026-12-14, numbers delegated; placeholders)**
- **Improve Relations**: a Government spends Ledger to raise the other Government's goodwill (amount / 500, at most 0.3 either way); it fades 10% a turn and counts in that Government's value of a treaty.
- **Tariff asymmetry**: when B's tariff exceeds A's by more than 0.05 and the two trade, A holds a Grievance CB while it lasts and loses 0.01 goodwill toward B per turn.
- **Kin-state appeal**: an aggrieved cell (fairness or identity above 0.3) whose Nation is titular in another Country, but not in its own, can give that Country a Sovereignty CB against its own. Facilitation Grants with it are not built.
- **Coalition demand**: when a Dependency demand backed by the great powers is refused, the demander and its allies (only they) think less of the refuser.

**More alpha forms (2026-12-14, Claude's reading where the kb was silent; placeholders)**
- **Coalition action** (designer, 2026-12-15): an action by a member of a Coalition treaty that falls under the coalition goal. The goal is the third Country the treaty is `against`; a Coalition cannot be made without one. Claude's reading: joining a member's war on that Country and sanctioning it count. A great-power-backed Sanction on it gives each member imposer an Existential CB.
- **Peace terms Demand and Sanction** (confirmed 2026-12-15): a Peace Conference also takes a Demand (the other side grants axes) and a Sanction (falls on the other side), each needing an axis. A Merger is still not a peace term.
- **No repeated Alliance**: an Alliance already in force between the pair cannot be proposed again.
- **Embargo controls**: the `TradeAccess` embargo term takes `strength` (0 to 1, default 1), `goods` (default all) and `regions` (default all; scales by the share of the embargoed Country's provinces inside them); a `ResourceExportBan` takes `strength` too. Factors of separate grants multiply.
- **Demand**: a treaty kind in which the target grants the demander the listed axes (Disarmament = MilitaryCap, Fortification, LaborMigrationBan, trade axes). A refused great-power-backed Demand marks the refuser with the supporters. A Fortification demand in `dismantle` mode takes down the target's fortresses in the named Regions; `ban-new-construction` has nothing to stop yet.

**One alliance per pair (confirmed 2026-12-17)**: two Countries hold at most one active Benevolent Neutrality, Defensive or Standing Offensive alliance; signing another tier replaces it. The same offer made by both sides signs once. Guarantees (directed) and Coalitions are not affected.
33. **(2026-12-25, designer)** Walk-out is automatic for AI sides only. Negotiations stay two-sided with participants shown around the sides; the player's edits are a draft until the next turn is calculated.

## Cross-references
- **Internal Politics** — Ratification/Veto reads IP's `treaty` Veto domain directly; Foreign Standing is a per-(cell, foreign Country) derived value (Nation Sympathy + cell-specific terms); propaganda and covert influence write into the cell-specific terms; nothing aggregates back into Sympathy. The Domain checklist of Demand a Say in Domestic Law reads IP's Veto domain list. **(2026-12-07)** Internal Politics' default hand-off (step 5) asks this file for the Restitution CB of a foreign creditor's Country (`internal_politics__kb.md`, Credit default consequences).
- **Nations** — kin-state Sympathy baseline (non-decaying, live-recomputed off titular declaration); spent-resource soft power is a decaying standing-modifier. The kin-state toolkit has no separate mechanic (2026-11-02).
- **Economics** — TradeAccess/ResourceExportBan read `throughput_cap` directly (Embargo scales it); Impose Tariff / Tariff Exemption set tariff rates whose mechanics Economics owns (alignment proposed); LaborMigrationBan exposes the open "external pool recruitment" question. **(2026-11-15)** a border's openness (Axis Bundle) is read by Economics' trade-zone hub climb (`economics__kb.md`, Trade-Zone Network rev 4); cross-border zones lower the Economic Leverage readout where borders are open. **(2026-12-07)** the Government's default (`economics__kb.md`, Credit rev 3) is the grounding event of the Restitution CB (Casus Belli).
- **Administration** — Covert Faction Influence targets the settled Actor-cell model (`administration__kb.md` + `internal_politics__kb.md`) — re-verified 2026-11-01; Observation there contributes additively with counter-intelligence Espionage to detection (2026-11-02).
- **War** — Show of Force (formerly Troop Training) feeds this file's Military Leverage category; the Peace Conference reuses the Negotiation Session (confirmed 2026-12-01; its alpha shape, confirmed 2026-12-03, is here and in `war__kb.md`, Peace Conference rev 3) and builds proposal stacks inside it; the `war` Veto domain (War's) gates its sign-off; Declare War / Propose Peace are War's; see `war__kb.md`.
- **UI** — the negotiation meter and the Withdraw warning render this file's Negotiation Session; the White Peace display renders a Peace Conference concluding with no terms; the action catalogue renders in the Treaties tab (`ui__kb.md`, 2026-11-10).
- **AI — War** — opens and fills a Peace Conference for an AI Country with `openPeaceConference` and `putTerm` (proposed 2026-12-04, `ai_war__kb.md`).
- **Countries (2026-11-29)** — owns the Merger rule (Country Lifecycle): preconditions, what passes from the lesser to the senior, the emptied record; this file holds the treaty kind and reads the Leverage Categories as its precondition (`countries__kb.md`). A Merger can be a term on a negotiation table (2026-12-01); the session closes if a party is merged.
- **Characters** — Succession axis, Common Ruler axis, ruler-deposition event: post-alpha (Characters beyond alpha).
- **AI — Diplomacy** — owns Leverage instrument selection/combination, weighting from the Portrait, coalition-backing relevance.
- **Fog of war** — deliberately deferred as a separate turn-flow layer; the negotiation meter is its first consumer here (exact in alpha).

## Status
- CB tiers, overreach concept, external-recognition flag, Reputational Leverage, Axis-Bundle system, Cooperation, Facilitation grants, fixed-threshold action model: **settled**.
- Leverage weighting, coalition-backing relevance: **owned by AI-Diplomacy, not this file**.
- CB overreach penalty curve shape, oppression-CB severity scaling: **open, deferred** (numbers pass). Below-threshold behavior, threshold scaling, Confederation's national-politics axis (now DomainVeto): **settled 2026-11-02**.
- Covert Faction Influence & Foreign Propaganda: **settled shape 2026-11-01**.
- Succession axis, Common Ruler axis, ruler-deposition event: **post-alpha (Characters beyond alpha)**.
- **Leverage Categories (Economic/Diplomatic/Military/Cultural split)**: readouts and weight source settled 2026-11-03; weighting function owned by AI-Diplomacy.
- **2026-11-01 overhaul — settled**: foreign propaganda as Espionage-threshold per Region; overt exports sender's Portrait, covert any point; attribution via awareness × causal visibility with CB on detection; Cultural Leverage derived from culture pools + preference alignment; kin-state appeal opens the Oppression-of-a-Nation CB; CB wording drops the Portrait motive.
- **2026-11-01 — open**: whether Cultural Leverage scores from pool output (input side) or realized alignment (output side); foreign-propaganda magnitude/threshold values (numbers pass).
- **2026-11-02 — settled**: detection = Observation + counter-intelligence Espionage (additive); sender revealed at a higher separate threshold; false flags possible for strong-Espionage countries. False-flag exposure costs Reputational Leverage and a CB; no limits on the implicated party (confirmed). **Open**: thresholds (numbers pass).
- **2026-11-02 (Countries/Diplomacy pass) — settled**: CB persistence classes; per-observer overreach penalty; binary below-threshold with target-scaled thresholds; DomainVeto axis; Confederation as a symmetric bundle with no teeth; Leverage Categories as readouts.
- **2026-11-03 — settled**: Concert as a derived great-power-backing predicate; Government-to-Government standing (`opinion`); Leverage weights from the Portrait with the override trigger; militaristic-disposition derivation; per-action target-scale parameter; Annexation as a forced-annexation CB; per-observer attribution.
- **2026-11-10 — designer input (settled as answered)**: negotiations have no fixed term and either side may withdraw at any time, after which negotiation restarts from scratch; the other side's satisfaction is shown as a meter (exact now, fog-of-war estimate post-alpha); withdrawal leaves a decaying mark that feeds Reputational Leverage of the stronger Country when it is the one that withdraws. The mark's sign (negative) and holder, and the session covering the Peace Conference too, were **confirmed 2026-12-01** (see below). **Open**: satisfaction function details and walk-out threshold values (numbers pass).
- **2026-11-10 (later) — Action Catalogue, designer input (settled as answered)**: one direction per action (positive 0–100, hostile −100–0, tiers, duration), positive and negative split into separate actions; **Embargo** (strength, entire Country or chosen Regions, all goods or chosen goods) replaces Trade Sanctions; **Tariffs** replace the Sanction tiers and uneven mutual tariffs can turn into grievances; Alliance actions as a Military subsection, five separate actions with the Benevolent Neutrality → Defensive Pact → Standing Offensive chain (higher covers and disables lower in negotiation) and **Coalition independent**; **Improve Relations** confirmed (decaying opinion modifier; repeating refreshes, never stacks); **Show of Force** confirmed as non-diplomatic (derived from deployment). **Proposed (awaiting OK)**: the agreement / unilateral / demand kinds; Guarantee as independent; the tariff-asymmetry readout and its state-based Grievance CB; alignment of Impose Tariff / Tariff Exemption with Economics' tariff mechanics; Embargo and tariffs as the same Sanction record. **Open**: a hostile counterpart to Improve Relations; Improve Relations' target-scale; every parameter value and threshold (numbers pass); `narrative` text for each action.
- **2026-11-15 — settled (designer-confirmed implementation choice)**: a border's openness is the share of goods that can cross it (embargo or all goods banned = 0), symmetric and derived; tariffs will lower it once designed (Axis Bundle rev 2). The Economic Leverage readout falls where open borders merge trade zones, by derivation (Leverage Categories rev 2). The closed-border floor and the pull rule are Economics' (`economics__kb.md`).
- **2026-11-29 — settled (designer)**: Merger is a treaty kind (Sanction / Dependency / Alliance rev 2, Action Catalogue rev 2, Rule 29); its mechanics are owned by `countries__kb.md`. **Open**: its place in the Treaties tab of the UI (`ui__kb.md`).
- **2026-12-01 — alpha shape of the Negotiation Session, settled (designer confirmed all proposals the same day; Negotiation Session rev 3, Rule 30, Rule 23)**: the table of treaty terms (no Sanction/Embargo), the alliance chain on the table, sign-off by the editing side, an AI side's automatic sign-off at the approval level, conclusion at the Diplomacy step through ordinary ratification (failed terms struck, the rest installed), satisfaction as the mean treaty stance, an automatic walk-out below the approval level minus a gap, the mark as a negative modifier on the other Country's stack toward the withdrawer (stronger = more Leverage categories won, never summed; a tie leaves none), and the session covering the Peace Conference. **Open**: bloc-pair scoping; AI proposals in a session; the values of the walk-out gap and the mark (numbers pass).
- **2026-12-01 (later) — Peace Conference on the session, alpha shape written down (Negotiation Session rev 4, Rule 31)**: a session of a second kind opened for an active war (one per war), peace terms Cede and treaty terms (no Sanction, no Merger) each obligatory or optional, satisfaction = `peace_evaluation` of the obligatory terms, optional terms accepted one by one by their recipient, conclusion installs the accepted terms without the treaty Veto ratification, removes Occupation and ends the war; a conference whose war ends otherwise closes without a mark.
- **2026-12-03 — Peace Conference, designer-confirmed with changes (Negotiation Session rev 5, Rule 31; `war__kb.md` Peace Conference rev 3)**: **confirmed as proposed**: peace terms, satisfaction, optional terms, the one-shot path, the forms and the Negotiations card. **Changed**: the `war` Veto gates signing off the deal, not opening a conference (editing is not gated, signs nobody off, and clears both sign-offs); a white peace is displayed as **White Peace** with an explanation. **Answered**: a peace-term session is a different mechanic from a negotiation in peace on the same engine (table in Negotiation Session). **Built on the designer's order, to be confirmed**: the re-check at conclusion that a ceded province still belongs to the ceding side. **Open**: concessions in the Rights/Duties vocabulary and internal conflicts on the session; a Merger or Sanction as a peace term; bloc-pair scoping; AI proposals in a treaty session.
- **2026-12-04 — proposed (Negotiation Session rev 6, Rule 31)**: AI Countries open and fill a Peace Conference with the player's own acts (designer's instruction; rules in `ai_war__kb.md`); no rule of this file changed, the pointers were corrected; the cession re-check also guards the one-shot Propose Peace (`war__kb.md`).
- **2026-12-07 — settled (designer; Casus Belli rev 2, Rule 32)**: a Government default on a foreign creditor's debt gives the creditor's Country a **Rights-tier CB, Restitution**; **all three proposals confirmed the same day**: the CB is event-based (a decaying modifier, Rights-tier persistence), the automatic default creates it too, and "Restitution" names the consequence. No separate Reputational Leverage penalty. Code and tests written 2026-12-07 (`polity/step.js` `readPolityQueue` calls this file's `grantCB`; not run). **Open**: the CB's magnitude (`cb.mag.default`, numbers pass); whether a debt a Merger passes to a senior opens a CB for a creditor of the lesser (not designed).
- **2026-12-25 — settled (designer)**: the player never walks out automatically; two-sided sessions with participants; draft until the next turn; AI one-shot proposals to the player arrive as sessions. Walk-out in code; the rest is a target.
- **Rev:** (tracked = every `###` under Data Structures; `Rules` as one section while it has no `###`; bootstrap 2026-11-12)
  - Data Structures > Casus Belli (CB) = 3
  - Data Structures > Reputational Leverage = 1
  - Data Structures > Great-power backing (derived — replaces "Concert", 2026-11-03) = 1
  - Data Structures > Government-to-Government standing (settled 2026-11-03) = 1
  - Data Structures > Leverage (general) = 1
  - Data Structures > Leverage Categories (readouts settled 2026-11-02; weights by AI-Diplomacy from the Portrait, settled 2026-11-03) = 3
  - Data Structures > Negotiation Session (2026-11-10) = 10
  - Data Structures > Axis Bundle (shared substrate — Sanctions/Dependency/Alliance) = 2
  - Data Structures > Sanction / Dependency / Alliance = 3
  - Data Structures > Cooperation / Facilitation Grant = 1
  - Data Structures > Diplomacy/Espionage Action Threshold (settled 2026-11-02) = 1
  - Data Structures > Action Catalogue (2026-11-10) = 3
  - Data Structures > Covert Faction Influence & Foreign Propaganda (settled shape 2026-11-01) = 1
  - Rules = 12
