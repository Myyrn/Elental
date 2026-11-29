# Countries — Knowledge Base

Status (2026-11-02 pass: Dependency satisfaction readout, unified axis menu,
Confederation, recognition route): core entity/relations/dependency/lifecycle/government model
settled, incl. Empire=Country equivalence and titular-survives-dependency
default. Dependency satisfaction is a settled derived readout; CB details live in Diplomacy. (Government
Triangle retired; Institutional↔Personalistic is a derived readout — 2026-11-01.)
**2026-11-29**: alpha forms of the derived readouts (`opinion`, `satisfaction`, the Government readout, `relationState`) and a proposed shape of Merger written below; all tagged **(proposed)** until the designer's OK.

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
sympathy(nation, c)       = standing.titular × [nation is titular in c] + standing.kin × (share of the Nation's people living in c) + decaying standing modifiers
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

**Alpha form (2026-11-29, proposed)**: the first term is the Government-level Foreign Standing above (Weight-aggregate of the subject's cells toward the overlord); the material balance reuses Diplomacy's treaty valuation for the subject (`treaty.depBenefit` minus `treaty.axisBurden` per ceded axis); rival offers read 0 until Diplomacy has a visible-offer concept (**open**). The readout reports its three terms separately.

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
Merger         — unification of two or more Countries
Dependency     — enter / renegotiate / exit
Confederation  — join / leave
```
- **Collapse** has no timer or trigger of its own: it is an outcome of internal armed conflict (War) or a Peace Conference result. **Merger** is an Event gated by the members' Rights (the `treaty` Veto) and by the Nations present (settled shape 2026-11-02).
- **Merger, proposed shape (2026-11-29)**: bilateral by consent — one Government proposes, the other answers; each act is gated by the `treaty` Veto holders of its own Country (the "Nations present" are those cells and their stance, no new rule). On acceptance the survivor takes the absorbed Country's provinces, forces, Ledger and treaties, the titular sets unite (several Nations may be titular, no cap), and the absorbed Country remains as an emptied record flagged as merged (an emptied Country is not deleted). The absorbed cells fall under the survivor's law; any worsening is an entitlement loss (existing rule). **Open, awaiting the designer**: the consent model (proposal/answer pair versus a Treaty kind), what happens to the absorbed Country's open wars, obligations and Dependency treaties, and whether a Merger needs a minimum `opinion`. Not coded.
- **International recognition route (settled shape 2026-11-02)**: rebels (a faction or bloc) may appeal to foreign Countries for recognition as a polity. They take this route when (a) their goal is independence (Formation-via-secession) — arising as an initial goal when a cultural-identity grievance (Identity/Autonomy bucket) is too large for cultural autonomy alone to settle, or (b) they conclude the Government will not meet their requirements — read from live state (the Question stays unaddressed or refused), never from intent. Foreign Countries decide whether to recognize (Event). Recognition gives rebels external legitimacy and Foreign Standing among recognizers, enables support (Facilitation Grants, Coalition) and is CB-generating against the parent Country (Rule 8). Unrecognized rebels fight alone. Open: what recognition changes mechanically and the criteria for Formation to complete.

### Government (Triangle retired; Institutional↔Personalistic derived — 2026-11-01)
The Republic/Feudal/Theocracy Triangle is **retired**: a real-world analogy,
not a game rule. Legitimacy-like effects emerge instead from Estate
world-view baselines (Internal Politics Preference vectors) and Fairness.
Institutional↔Personalistic is no longer a stored axis: it is a **derived
readout** of Rights/Control configuration (Council and Veto Rights held,
Control spending) that nothing reads back as an input. Countries exposes it
for display only.

**Alpha form (2026-11-29, proposed)**: `institutional` = the Weight share of the Country's cells that hold a Council seat or any Veto; `personalistic` = 1 − `institutional`; the readout also reports the Council share, the Veto share and the share of the Control supply that reaches the Country's cells, as separate display fields. The Control spending term is shown but not folded into the index (**open**: whether and how it should be).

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

## Cross-references
- **World Map** — territory is a province set; expansion gated by settlement/habitability.
- **Nations** — titular Nation is a Country-level policy; sympathy feeds `satisfaction` via Foreign Standing; Statehood Pathway feeds Formation-via-secession.
- **Internal Politics** — legitimacy-like effects emerge from Estate world-view baselines (Preference vectors) and Fairness, not from a Country-level Triangle (retired 2026-11-01); IP supplies stability/legitimacy back.
- **Diplomacy** — owns deeper Opinion/Claims/CB resolution; Countries holds only RelationState.
- **Administration** — governs how effectively stated policy implements across territory, especially for dependents.
- **War** — consumes CB/RelationState as prerequisites; Annexation/occupation-removal are Countries-level state changes.
- **Economics** — reads territory/population; feeds back leverage/wealth.

## Status
- Country entity, RelationState, Sovereignty & Dependency, Confederation-vs-Dependency distinction, Lifecycle, Triangle retirement and derived Institutional↔Personalistic readout (2026-11-01), Empire=Country, titular-survives-dependency: **settled**.
- **2026-11-02 — settled**: Dependency `satisfaction` as a derived readout (no exit trigger); unified axis menu with DomainVeto replacing `government_form`; Confederation as a symmetric bundle with no teeth; collapse as an outcome of armed conflict/Peace Conference; Merger as a gated Event; international-recognition route for rebels (shape).
- **2026-11-02 — open**: what recognition changes mechanically and Formation completion criteria; CB generation details (see `diplomacy__kb.md`); `religion` axis (after Faith/Cosmology).
- **2026-11-03 — settled**: `standing` is a derived readout; `satisfaction` uses Foreign Standing only; recognition triggers (initial independence goal from a too-large cultural-identity grievance, or Government refusal read from live state); `opinion` = Government-to-Government Foreign Standing; `goals` = declared war goals.
- **2026-11-29 — proposed (awaiting the designer's OK)**: alpha forms of `sympathy` (titular + kin share + decaying modifiers), cell Foreign Standing, `opinion`, `satisfaction` (three reported terms, rival offers 0), the Government readout (`institutional` = Weight share holding Council/Veto), derived capital = most populous province; the Merger shape (bilateral consent, absorbed record kept as an emptied shell). **Open**: Merger's consent model and treatment of wars, obligations and Dependency treaties; rival offers; the Control term of the Government readout; `baseNeedSatisfaction` of Sympathy; coefficients (numbers pass).
- **Rev:** (tracked = every `###` under Data Structures; `Rules` as one section while it has no `###`; bootstrap 2026-11-14)
  - Data Structures > Country = 2
  - Data Structures > RelationState (per country-pair, bilateral, no global tension metric) = 2
  - Data Structures > Sovereignty & Dependency (freeform social-contract model) = 2
  - Data Structures > Confederation (settled 2026-11-02) = 1
  - Data Structures > Country Lifecycle = 2
  - Data Structures > Government (Triangle retired; Institutional↔Personalistic derived — 2026-11-01) = 2
  - Rules = 1
