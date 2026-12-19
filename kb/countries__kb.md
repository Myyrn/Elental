# Countries — Knowledge Base

Status (2026-11-02 pass: Dependency satisfaction readout, unified axis menu,
Confederation, recognition route): core entity/relations/dependency/lifecycle/government model
settled, incl. Empire=Country equivalence and titular-survives-dependency
default. Dependency satisfaction is a settled derived readout; CB details live in Diplomacy. (Government
Triangle retired; Institutional↔Personalistic is a derived readout — 2026-11-01.)
**2026-11-29**: alpha forms of the derived readouts (`opinion`, `satisfaction`, the Government readout, `relationState`) written below, tagged **(proposed)** until the designer's OK. **2026-11-29 (later)**: **Merger settled by the designer** (a Treaty kind in Diplomacy; the senior inherits wars and obligations; Dependency treaties ignored unless one forbids the lesser its sovereignty; high Leverage and strategic benefits required); the alpha forms of its two preconditions were **confirmed by the designer the same evening**.
**2026-12-03**: the Merger's **obligations** line now names the Government's debts: since Borrow exists they are Country-level records and pass to the senior with the rest (Country Lifecycle rev 5). Nothing else changed.

## Data Structures

### Country
```
country = {
  territory: set<province>, capital,        // capital = highest-gravity province
  government: (derived readout only; nothing stored),   // Triangle retired 2026-11-01
  standing: (derived readout only; nothing stored — Reputational Leverage and Leverage Categories per pair (Diplomacy), Prestige per cell (Internal Politics)),
  population: aggregate (identity breakdown owned by Nations),
  relations: { other_country: RelationState }
}
```
Countries owns statehood, not peoplehood. **Empire = Country**: no
scale-based governance tier exists — Government/Rights/Duties/etc. apply
identically regardless of size.

**Alpha readouts (2026-11-29, proposed)**: `territory`, `population` and `capital` are derived, never stored. Until "gravity" is defined, **capital = the Country's most populous province** (ties by id); a Country with no province has none.

### RelationState (per country-pair, bilateral, no global tension metric)
```
RelationState = { opinion, claims: set<claim>, goals: set<goal>, casus_belli: set<CB> }
```
Deeper resolution mechanics owned by Diplomacy; Countries holds the data structure. `opinion` = Government-to-Government Foreign Standing (derived, Internal Politics; settled 2026-11-03). `goals` = the war goals declared in an active or pending conflict between the pair (War declaration), judged against the CB tier for overreach (settled 2026-11-03). "How close to war" is a distributed relationship-graph
property, never a single global number.

**Alpha form of `opinion` (2026-11-29, proposed; coefficients numbers pass)**:
```
sympathy(nation, c)       = standing.titular × [nation is titular in c] + standing.kin × (share of the Nation's people living in c) + decaying standing modifiers + standing.need × (delivered share of the Nation's Identity/Autonomy need − 0.5)   [last term proposed 2026-12-12; 0 without delivery]
foreign_standing(cell, c) = sympathy(cell.nation, c) + standing.align × alignment(cell preferences, c's observed Portrait)
opinion(A, B)             = Weight-weighted mean over A's cells of foreign_standing(cell, B)
                          + standing.portrait × alignment(amalgam(A), observed Portrait of B) + Improve-Relations modifiers
```
The observed Portrait of B is its public action record (Internal Politics, alignment channel); a cell sees it scaled by its own awareness, a Government sees it whole. The alignment shape is the one the cells use toward their own Government (an aligned party gains, a misaligned one loses). Everything is derived on read; `sympathy` is Nations' quantity, hosted by the Countries readouts until Nations has a module of its own; its base (`baseNeedSatisfaction`) is open, the alpha form above is a stand-in.

### Sovereignty & Dependency (freeform social-contract model)
```
dependency(subject, overlord) = { axes: AxisGrants }     // Diplomacy's Axis Bundle — one shared menu
satisfaction(subject, overlord) = derived readout, never stored:
    the subject's cells' Foreign Standing toward the overlord, Weight-aggregated   (Internal Politics; already contains the Nations' Sympathy)
  + material balance: benefits − burden of the ceded axes        (trade, protection, Duties)
  + visible rival offers
```
Renegotiable at any time, not fixed at creation. **`satisfaction` is a derived
readout (settled 2026-11-02)** that feeds the dependent's factions and Questions
(notably the Identity/Autonomy bucket) and its own player/AI decisions — it is
**never an automatic exit trigger**. Exit happens through the usual acts:
renegotiate, rebel (Statehood Pathway), or declare independence. A dependent
Country remains a full entity, constrained only on ceded axes.

**Alpha form (2026-11-29, proposed)**: the first term is the Government-level Foreign Standing above (Weight-aggregate of the subject's cells toward the overlord); the material balance reuses Diplomacy's treaty valuation for the subject (`treaty.depBenefit` minus `treaty.axisBurden` per ceded axis); rival offers: see below. The readout reports its three terms separately.

**Rival offers and the dependent's discontent (confirmed by the designer 2026-12-17)**: a rival offer is a pending proposal to the subject, or a term on an open treaty table with it, from a Country other than the overlord (Dependency, Alliance, Confederation, Cooperation); the term is minus the best such offer as the subject values it. Dissatisfaction (the negative part of `satisfaction`, capped at 1, worst overlord) × `dep.strain` adds to the Identity/Autonomy shortfall of the subject's cells, and so reaches its Questions and factions. It never ends the Dependency by itself.

**Forced titular change (built 2026-12-16)**: the overlord's act on a subject that ceded culture and language; the subject's Veto holders are not asked, its cells answer as to their own Government's declaration.

**Axis menu (settled 2026-11-02)**: Countries uses Diplomacy's Axis Bundle; no
separate list. `government_form` is replaced by the **DomainVeto** axis (the
overlord holds a Veto over named Rights/Duties domains of the subject, reusing
Internal Politics' consent gating). `religion` is deferred until Faith/
Cosmology is designed; `legal_system` is dropped.

**Titular-survives-dependency**: a Country's titular Nation declaration
survives entering dependency by default; overlord can force a change only
if `culture/language` is a ceded axis.

### Confederation (settled 2026-11-02)
Treaty-bound alliance of nominal equals, **no shared central authority** —
distinct from Dependency. It is a **symmetric axis bundle**: each member grants
the same axes and changes need mutual consent; there is no overlord. **It has
no teeth** beyond the axes' own effects (a broken promise costs Reputational
Leverage like any other).

### Country Lifecycle
```
Formation      ∈ { settlement-reaches-statehood, secession, Nation-independence }
Dissolution    ∈ { collapse, absorption }
Merger         — a senior Country absorbs a lesser one (a Treaty kind in Diplomacy)
Dependency     — enter / renegotiate / exit
Confederation  — join / leave
```
- **Collapse** has no timer or trigger of its own: it is an outcome of internal armed conflict (War) or a Peace Conference result.
- **Merger side effects (confirmed by the designer 2026-12-17)**: the lesser's cells come under the senior's law, and what that takes from them is an ordinary entitlement loss; recognitions the lesser gave to rebels become the senior's (never of the senior's own rebels). Beliefs about the lesser's conduct lapse with it.
- **Dissolution by absorption (confirmed by the designer 2026-12-17)**: a Country that holds no province at the Countries step of a turn is dissolved. Its record stays as an emptied shell with no titular Nations; its armies disband, its rebels stand down, its wars end, it leaves every treaty (no breach, no CB), its proposals, claims, CBs and recognitions are dropped, and its Government's debts are written off. It is nobody's counterpart afterwards. **The player's Country (designer 2026-12-19)**: when the player's Country is dissolved, or merged away as the lesser, the game does **not** end. A game-over message is posted once; the player may **switch to any living Country** or **keep watching as an observer** (no Country is theirs; the AI plays all of them). There is no hard game over for the player, and choosing is free and costs no turn.
- **Merger (settled 2026-11-29, designer)**: a **Treaty kind in Diplomacy** (`kind: 'Merger'`; one party is the **senior**, the other the **lesser**; no axes), proposed and answered like any treaty: each Government's act is gated by the `treaty` Veto holders of its own Country (the "Nations present" are those cells and their stance, no new rule). It is not an enduring treaty: it **executes once** on ratification and leaves a record.
  - **Required**: (1) the senior holds a **high amount of Leverage over the lesser**; (2) the lesser provides the senior **strategic benefits**; (3) no Dependency forbids the lesser its sovereignty.
  - **Effects**: the senior takes the lesser's provinces, forces, Ledger and inventory; the titular sets unite (several Nations may be titular, no cap); **the lesser's open wars and obligations pass to the senior**; **Dependency treaties of the lesser are ignored** (they end, with no breach and no CB); the lesser remains as an emptied record flagged as merged (an emptied Country is not deleted). The absorbed cells fall under the survivor's law; any worsening is an entitlement loss (existing rule).
- **Merger, alpha forms (settled 2026-11-29, confirmed by the designer the same evening; thresholds numbers pass)**:
```
leverage requirement   = the senior's Leverage Categories over the lesser (economic, diplomatic, military, cultural; never summed, Diplomacy) — at least `merger.lev.categories` of the four at or above their own threshold
strategic benefit      = three readouts of what the lesser gives the senior: contiguity (share of the lesser's provinces that border the senior's), population (lesser's people / senior's), military (lesser's men / senior's) — at least `merger.strat.terms` of the three at or above their own threshold
forbidding Dependency  = an active Dependency whose subject is the lesser and whose axes include ForeignPolicy, with an overlord other than the senior (the lesser cannot act sovereignly in foreign policy); any other Dependency of the lesser is ignored
obligations            = treaties of the lesser (Alliance incl. Guarantee, Confederation, Cooperation, Sanction roles), claims and CBs it holds or faces, and its wars (internal ones too): re-keyed to the senior; those between the two, or that duplicate a treaty or war the senior already has, end. Debts: cell-level debts follow their cells; the lesser's Government debts (Country-level records owed by the Government since Borrow exists) pass to the senior, and a record the senior already owes the same creditor absorbs the incoming one (2026-12-03)
acceptance             = the ordinary treaty stance of each Government: value for the senior = merger.gain × (strategic terms met / 3); for the lesser = −merger.loss + merger.pressure × (Leverage categories met / 4); then the `treaty` Veto holders of the recipient
```
- **International recognition route (settled shape 2026-11-02)**: rebels (a faction or bloc) may appeal to foreign Countries for recognition as a polity. They take this route when (a) their goal is independence (Formation-via-secession) — arising as an initial goal when a cultural-identity grievance (Identity/Autonomy bucket) is too large for cultural autonomy alone to settle, or (b) they conclude the Government will not meet their requirements — read from live state (the Question stays unaddressed or refused), never from intent. Foreign Countries decide whether to recognize (Event). **Triggers (confirmed by the designer 2026-12-17)**: (a) an independence goal; (b) a refusal, read as: the rebels rejected the Government's proposal, the Government withdrew from their conference, or the bloc has stood for `recog.unaddressed` turns. Recognition gives rebels external legitimacy and Foreign Standing among recognizers, enables support (Facilitation Grants, Coalition) and is CB-generating against the parent Country (Rule 8). Unrecognized rebels fight alone. Open: what recognition changes mechanically and the criteria for Formation to complete.

### Government (Triangle retired; Institutional↔Personalistic derived — 2026-11-01)
The Republic/Feudal/Theocracy Triangle is **retired**: a real-world analogy,
not a game rule. Legitimacy-like effects emerge instead from Estate
world-view baselines (Internal Politics Preference vectors) and Fairness.
Institutional↔Personalistic is no longer a stored axis: it is a **derived
readout** of Rights/Control configuration (Council and Veto Rights held,
Control spending) that nothing reads back as an input. Countries exposes it
for display only.

**Alpha form (2026-11-29, proposed)**: `institutional` = the Weight share of the Country's cells that hold a Council seat or any Veto; `personalistic` = 1 − `institutional`; the readout also reports the Council share, the Veto share and the share of the Control supply that reaches the Country's cells, as separate display fields. The Control spending term is shown but not folded into the index (**open**: whether and how it should be). The readout and the Dependency satisfaction terms are shown on the Government card.

## Rules
1. Countries owns statehood; Nations owns peoplehood — never conflate.
2. Escalation is never a global meter — the emergent sum of bilateral RelationState entries.
3. Dependency is a freeform renegotiable axis bundle, never a fixed tier; `satisfaction` is a derived readout feeding the dependent's factions and decisions, never an automatic exit trigger.
4. Confederation retains full sovereignty, bound only by treaty, no central authority; a symmetric axis bundle with no teeth beyond the axes' own effects.
5. The Government Triangle is retired (an analogy, not a game rule); Institutional↔Personalistic is a derived readout of Rights/Control configuration, never stored or read as an input (2026-11-01).
6. Empire and Country are the same entity.
7. Titular Nation status survives dependency by default; only ceding culture/language permits forced change.
8. Supporting a foreign Nation's secession bid is CB-generating against the Country losing territory; alliance/confederation obligations can chain it wider via the treaty graph. Recognizing a rebel polity is such support.
9. Countries use Diplomacy's single Axis Bundle; `government_form` is replaced by the DomainVeto axis.
10. Collapse is an outcome of internal armed conflict or a Peace Conference, never a timer; rebels may take the international-recognition route.
11. **(2026-11-29)** A Merger is a Treaty kind, not an Event pair: it needs the senior's high Leverage over the lesser and strategic benefits from the lesser; the senior inherits the lesser's wars and obligations (including the Government's debts), Dependency treaties are ignored unless one forbids the lesser its sovereignty, and the absorbed record stays as an emptied shell.

## Cross-references
- **World Map** — territory is a province set; expansion gated by settlement/habitability.
- **Nations** — titular Nation is a Country-level policy; sympathy feeds `satisfaction` via Foreign Standing; Statehood Pathway feeds Formation-via-secession.
- **Internal Politics** — legitimacy-like effects emerge from Estate world-view baselines (Preference vectors) and Fairness, not from a Country-level Triangle (retired 2026-11-01); IP supplies stability/legitimacy back.
- **Diplomacy** — owns deeper Opinion/Claims/CB resolution; Countries holds only RelationState. **Hosts Merger as a Treaty kind** (proposal, ratification, execution; Leverage Categories are its input).
- **Administration** — governs how effectively stated policy implements across territory, especially for dependents.
- **War** — consumes CB/RelationState as prerequisites; Annexation/occupation-removal are Countries-level state changes; a Merger moves the lesser's armies, occupations and open wars to the senior.
- **Economics** — reads territory/population; feeds back leverage/wealth; owns the Government's debt records (Credit) that a Merger re-keys to the senior.

## Status
- Country entity, RelationState, Sovereignty & Dependency, Confederation-vs-Dependency distinction, Lifecycle, Triangle retirement and derived Institutional↔Personalistic readout (2026-11-01), Empire=Country, titular-survives-dependency: **settled**.
- **2026-11-02 — settled**: Dependency `satisfaction` as a derived readout (no exit trigger); unified axis menu with DomainVeto replacing `government_form`; Confederation as a symmetric bundle with no teeth; collapse as an outcome of armed conflict/Peace Conference; international-recognition route for rebels (shape).
- **2026-11-02 — open**: what recognition changes mechanically and Formation completion criteria; CB generation details (see `diplomacy__kb.md`); `religion` axis (after Faith/Cosmology).
- **2026-11-03 — settled**: `standing` is a derived readout; `satisfaction` uses Foreign Standing only; recognition triggers (initial independence goal from a too-large cultural-identity grievance, or Government refusal read from live state); `opinion` = Government-to-Government Foreign Standing; `goals` = declared war goals.
- **2026-11-29 — proposed (awaiting the designer's OK)**: alpha forms of `sympathy` (titular + kin share + decaying modifiers), cell Foreign Standing, `opinion`, `satisfaction` (three reported terms, rival offers 0), the Government readout (`institutional` = Weight share holding Council/Veto), derived capital = most populous province. **Open**: rival offers; the Control term of the Government readout; `baseNeedSatisfaction` of Sympathy; coefficients (numbers pass).
- **2026-11-29 (later) — settled (designer)**: Merger is a Treaty kind in Diplomacy; the senior inherits the lesser's open wars and obligations; Dependency treaties are ignored unless a Dependency forbids the lesser its sovereignty; Merger requires a high amount of the senior's Leverage over the lesser and the strategic benefits the lesser provides the senior (replaces the proposal of the same morning: a proposal/answer pair, three open questions). **Confirmed by the designer the same evening**: the alpha forms listed under Country Lifecycle (category-count rule for Leverage, three strategic readouts, ForeignPolicy as the sovereignty-forbidding axis, the stance values of the two Governments; no minimum-opinion threshold). **Open**: entitlement loss on the change of law; what happens to the lesser's Reputational Leverage stacks; whether a player-controlled lesser Country ends the player's game (answered 2026-12-19: no, the player's-Country rule above applies to a merged-away Country too).
- **2026-12-03 — bookkeeping (Country Lifecycle rev 5)**: the Government's debts are no longer an open item of the Merger: they are Country-level records (Borrow) and pass to the senior as part of "the lesser's obligations pass to the senior" (the designer's 2026-11-29 rule); a record the senior already owes the same creditor absorbs the incoming one (principal and arrears add up). This is the code's reading of the confirmed rule, not a new decision; **to confirm** if the designer wants the arrears handled differently.
- **2026-12-12 — proposed (awaiting the designer's OK)**: Sympathy gains the delivered-need term (Nations, base term); the other alpha forms of 2026-11-29 are unchanged.
- **2026-12-16 — built; confirmed by the designer 2026-12-17**: dissolution of a landless Country; rival offers; dissatisfaction in Identity/Autonomy; recognition triggers. These close the open items on rival offers above.
- **Rev:** (tracked = every `###` under Data Structures; `Rules` as one section while it has no `###`; bootstrap 2026-11-14)
  - Data Structures > Country = 2
  - Data Structures > RelationState (per country-pair, bilateral, no global tension metric) = 2
  - Data Structures > Sovereignty & Dependency (freeform social-contract model) = 3
  - Data Structures > Confederation (settled 2026-11-02) = 1
  - Data Structures > Country Lifecycle = 8
  - Data Structures > Government (Triangle retired; Institutional↔Personalistic derived — 2026-11-01) = 2
  - Rules = 3
