# Nations — Knowledge Base

Status: core cultural/demographic mechanics settled, incl. Region-fracture
population-split rule. Co-titular support, kin-state toolkit (dissolved), Nation pool affinity and
assimilation transfers settled 2026-11-02 (Triangle retired 2026-11-01; the
political Preference vector lives in Internal Politics). **2026-11-09**: five-Country placeholder world added (Data Structures; seeded as the alpha scenario package).

## Data Structures

### Nation
Cultural/ethnic people defined by shared language/culture/religion/
tradition — not tied to territory or statehood.

### Population Presence
Per-province, per-Nation population share (minority/diaspora tracked
identically to majority, at lower share). Ground truth World Map's
Region-fracture split reads.

### Core (emergent, computed)
```
core_strength(nation, province) = f(population_count, concentration/share)
influence(nation, province) = core_strength × decay(distance_from_core)
```
Multiple simultaneous cores supported; drift with migration/growth/
colonization/assimilation — no fixed "homeland" stored. Divided-nation
scenarios are emergent.

### Titular Nation (set, settled 2026-11-02)
Country-level declared policy (owned by Countries), not automatic majority.
Live/changeable. **Several Nations may be titular; no cap.**
```
titular_effects(nation) = { Prestige+ on declaration (a decaying modifier on the Nation's cells' Prestige stack),
                            Identity+ only while the Nation's cultural need is actually met }
non_titular_cost(other_nation) ∝ size × concentration
```
**Identity bonus in the alpha (proposed 2026-12-12)**: on a titular Nation's cells the Identity/Autonomy shortfall is eased in proportion to the share of that need actually delivered, so a bare declaration eases nothing. Off until the numbers pass.

No new cost rule: Culture, Teaching and Print output is zero-sum, so funding more languages spreads it thinner, and each remaining non-titular Nation still pays its size × concentration cost. A bare declaration gives Prestige only; the Identity bonus requires delivered cultural output (Economics' non-material consumption channel).

### Sympathy (computed, not stored)
```
sympathy(nation, country) = base_need_satisfaction(nation, country) + Σ standing_modifiers(decaying)
```
Independent per (Nation, Country) pair. Internal Politics' per-cell Foreign Standing reads this value as its base; nothing is aggregated back into Sympathy.

**Base term in the alpha (proposed 2026-12-12)**: how well the Country serves the Nation's cultural need is the share of the Nation's Identity/Autonomy need that is delivered, weighted by population over its cells in the Country. Half delivered counts as neutral; more raises Sympathy, less lowers it. With no cultural delivery (the channel off) the term is zero.

### Reaction Temperament
Per-Nation trait: reaction magnitude to treatment — independent of
distance-from-core (distance affects distinctiveness, not magnitude).
It multiplies each Sympathy standing modifier a treatment event creates.
Declaring a Nation titular, or ending that status, is such an event (confirmed 2026-12-11).

### Nation pool affinity (settled 2026-11-02)
Besides Reaction Temperament (magnitude) and the political Preference baseline
(Internal Politics), a Nation carries a **pool affinity**: per-pool multipliers
that bias Teaching conversion into that pool and the default labour profile
(e.g. a steppe people lean toward Cavalry). It is data on existing quantities,
not a new mechanic. No further non-political traits.

**Default labour profile bias (rev 2, proposed 2026-12-20).** A cell's starting
labour profile is its Estate's template share scaled pool by pool by the Nation's
affinity (missing = 1), renormalised to the template's total. Affinity only
re-weights pools the Estate already works: it never adds a pool the template lacks
(a peasant Estate does not become cavalry). It sets the starting profile only; later
change is Teaching, re-skilling and market re-focus. Migrants and split cells copy
a cell of their own Nation, so they inherit the bias.

### Assimilation Drift
```
passive_drift = f(local_sympathy, distance_from_nearest_core, relative_cultural_weight_of_dominant_local_nation)
active_policy = suppress | accommodate | fund_culture | language_policy
```
Suppression carries a mandatory Identity/Autonomy cost — not a dominant
free strategy. **Transfer rule (settled 2026-11-02)**: assimilating population
moves into the dominant Nation's cell of the **same Estate and Region**, carrying
pro-rata stocks (as in the Region-split rule); its Preference baseline shifts
gradually through a decaying modifier. Funding a culture counteracts the drift.

**Passive drift (confirmed 2026-12-11)**: faster with higher Sympathy of the
minority Nation toward the Country, greater distance from its cores and a larger
local share of the dominant Nation. Without a dominant-Nation cell of the same
Estate in the Region nobody moves.

**Accommodation (proposed 2026-12-11)**: the counterpart of suppression. It eases
the Nation's Identity/Autonomy shortfall, raises its Sympathy and slows the drift,
and holds Coordination for as long as it runs. A Nation is under one policy at a time.

**Funding a culture (confirmed 2026-12-11)**: the Country directs its cultural output toward the Nation. Its cells weigh more in the share-out of cultural output for Identity/Autonomy (Economics, Non-Material Consumption Channel), which takes output from the others, and the drift slows. A Nation under this policy gets a Sympathy gain. 

**Post-alpha (designer, 2026-12-17).** **Language policy (confirmed by the designer 2026-12-17)**: a policy between suppression and doing nothing: faster drift and a smaller Identity/Autonomy cost than suppression, a smaller Sympathy loss, and no Oppression-of-a-Nation CB.

**Rebel outcomes are treatment events (confirmed 2026-12-17)**: crushing a rebellion lowers the Sympathy of the rebels' Nations toward the Country, settling with them raises it, scaled by Reaction Temperament.

### Statehood Pathway
Stateless Nation + concentrated population + low sympathy + internal
pressure → autonomy → independence. Feeds Countries' Formation-via-secession.

**Readout (confirmed 2026-12-10)**: internal pressure = any live Identity/Autonomy Question of the Nation's cells in the Country, at any escalation rung. Placeholder thresholds: concentration at least 0.5, Sympathy at most 0.2 (numbers pass). The readout triggers nothing by itself.

**The autonomy step (confirmed by the designer 2026-12-17)**: when the pathway's preconditions hold, the Nation demands a say over its own affairs: the titular-autonomy Veto for its cells in the Country. The Government grants it (gated by the titular-autonomy Veto holders; Sympathy rises) or refuses (Sympathy falls). A demand left unanswered for `autonomy.answerTurns` counts as refused. While refused, rebels raised from the Nation's cells seek independence. A demand lapses when the Nation stops being stateless or concentrated, a refusal also when Sympathy recovers; a granted Veto that is taken away can be demanded again.

### Placeholder world (alpha scenario seed — 2026-11-09)
Five Countries seed the alpha scenario package (`nations.json` / `countries.json` / `polity.json`; see `spec/scenario_editor__spec.md`). All values are **placeholders** (colours included), data on existing quantities, replaceable at the numbers pass. Sign convention: **+ = Pole A** of each Portrait axis (Internal Politics). Axis order: Ruthlessness, Conservatism, Extraction, Homogenizing, Fervor.

| Country | Nation | Position | Terrain | Ruth. | Cons. | Extr. | Homog. | Fervor | Colour |
|---|---|---|---|---|---|---|---|---|---|
| Family | Family | north | Arctic, Hill, Jungle | 0.2 | 0.8 | 0.5 | 0 | 0.3 | dark green |
| Alatyr | Gospels | south | Grassland, Hill, Steppe, Taiga, Jungle | −0.2 | 0.5 | 0 | 0.2 | 0.9 | white |
| Yuku | Yukan | east | Desert, Jungle, Steppe | 1 | 0.2 | 1 | −0.5 | 0.5 | orange-brown |
| Venz | Venzs | centre, mega-country | temperate, varied | 0.2 | 0.4 | 0.5 | −0.2 | 0.5 | red |
| Retlaytiland | Retlaytilanian | west, by the Sea | Wetland, Grassland, Jungle | −0.5 | 0 | −0.2 | −0.2 | 0.15 | turquoise |

The axis values are the Nation/Country Preference baselines (Internal Politics: Preference vector, Government Portrait). **Estates** (two of the four per Country are relabelled by configuration; the other two keep their defaults):
- **Family** — Nobility (highly privileged) + Peasantry (depraved, enforced serfdom).
- **Alatyr** — Clergy + Peasantry (somewhat depraved, free movement, marriage restricted).
- **Yuku** — Overlords (no Council, high Corvée) + Slaves (more deprived than Family's peasants). **They are Estates of their own, not a relabelled nobility and peasantry (2026-12-24)**, with their own share, wealth and Preferences.
- **Venz** — Nobility + Peasantry (serfs, mild).
- **Retlaytiland** — Burghers + Peasantry (free).

## Rules
1. Cores always computed at read-time, never stored as fixed homeland.
2. A Nation can hold multiple cores, independently strength/decay-computed.
3. Titular status is a ruler policy choice with symmetric trade-offs.
4. Sympathy is always Nation×Country-pair-specific.
5. Standing modifiers decay absent reinforcing events.
6. Reaction Temperament scales response magnitude only, not influence-decay.
7. Assimilation = passive drift + active policy; suppression's cost is mandatory.
8. Statehood Pathway and Internal Politics' Faction-rebellion are the same underlying event, viewed from different lenses; the international-recognition route (Countries) is its foreign-facing side.
9. **Region-fracture population-share rule**: Nations' population-presence data is the mandatory divisor when World Map splits Region-level actor stocks on partial conquest; Nations supplies the numbers, World Map computes the split.
10. Several Nations may be titular; the Identity bonus requires delivered cultural output, a bare declaration gives Prestige only.
11. Nation pool affinity biases Teaching conversion and default labour profile; no other non-political traits.
12. Assimilating population transfers to the dominant Nation's cell of the same Estate and Region with pro-rata stocks.
13. The alpha placeholder world is data in the scenario package, not code: Country traits are Preference baselines on existing axes (+ = Pole A), Estates are recostumed configurations, and every value is replaceable at the numbers pass (2026-11-09).

## Cross-references
- **World Map** — province substrate for presence/core computation; consumes this data for Region-fracture splitting.
- **Countries** — titular Nation is a Country-level policy; Statehood Pathway feeds Formation/secession lifecycle.
- **Internal Politics** — owns Identity/Autonomy/Solidarity need math; Nations supplies per-Nation disaggregation. Actor cells resolve at `(Nation, Estate, Region)` — Nations' data stays province-level regardless. Cell Preference vectors over Portrait axes (2026-11-01) are the first political trait/mentality vocabulary; Reaction Temperament stays magnitude-only.
- **Diplomacy** — kin-state toolkit has no separate mechanic (2026-11-02): it is covered by foreign propaganda, Cultural Leverage, Facilitation Grants, the kin-state appeal, the kin Sympathy baseline and migration (World Map).
- **Characters** — notable figures' Nation identity, not yet designed.
- **Scenario editor spec** — `spec/scenario_editor__spec.md` seeds the placeholder world as the alpha package's `nations.json` / `countries.json` / `polity.json`; the editor's Nation lens edits the same presence data the game's Cultural lens shows (2026-11-09).
- **UI** — the Nations tab (Polity) reads derived Nation readouts (`ui__kb.md`, 2026-11-09).

## Status
- Core/presence/sympathy/temperament/assimilation/statehood-pathway shape, Region-fracture divisor rule: **settled**.
- Core-strength/assimilation-drift formula coefficients, standing-modifier decay rate, (numbers pass).
- **2026-11-02 — settled**: co-titular support (set, no cap, Identity bonus conditional); kin-state toolkit dissolved; Nation pool affinity; assimilation transfer rule.
- **2026-11-03 — settled**: Sympathy is the base of Internal Politics' Foreign Standing (no reverse aggregation); titular declaration gives a Prestige modifier.
- **2026-11-09 — designer input**: five-Country placeholder world (Family, Alatyr, Yuku, Venz, Retlaytiland) with Preference baselines, terrain, Estate configuration and placeholder colours; Rule 13. **Open**: Retlaytiland has no named Nation in the input (shown as "—"); Alatyr's terrain is unspecified; the placeholder values await the numbers pass.
- **2026-12-09 — built, awaiting OK (proposed)**: Core / influence / cores as derives; `setTitularNations` (public, gated by the titular-autonomy Veto; newly titular Nation gets the Prestige modifier); the non-titular cost wired into the Identity/Autonomy shortfall but switched off (`titular.cost` = 0) until the numbers pass. Spec: `nations__spec.md`.
- **2026-12-10 — confirmed**: the Statehood readout's pressure reading and its two placeholder thresholds.
- **2026-12-11 — confirmed**: declaring a Nation titular, or ending that status, is a treatment event: a decaying Sympathy modifier (up or down) scaled by Reaction Temperament.
- **2026-12-11 — confirmed**: passive Assimilation Drift with the transfer rule, switched off (`assim.k` = 0) until the numbers pass.
- **2026-12-11 — confirmed**: the suppression policy: faster drift, the mandatory Identity/Autonomy cost, a Sympathy event. `fund_culture` and `language_policy` are not built.
- **2026-12-11 — built, awaiting OK (proposed)**: the accommodation policy (shape and numbers).
- **2026-12-11 — confirmed**: the `fund_culture` policy (shape and numbers); with it Economics' cultural delivery exists in its alpha form.
- **2026-12-12 — built, awaiting OK (proposed)**: Sympathy's base term (delivered Identity/Autonomy need) and the titular Identity bonus (conditional on that delivery).
- **2026-12-20 — built, awaiting OK (proposed)**: the default labour profile bias from pool affinity (Nation pool affinity rev 2).
- **Rev:** (tracked = every `###` under Data Structures; `Rules` as one section while it has no `###`; bootstrap 2026-11-14)
  - Data Structures > Nation = 1
  - Data Structures > Population Presence = 1
  - Data Structures > Core (emergent, computed) = 1
  - Data Structures > Titular Nation (set, settled 2026-11-02) = 2
  - Data Structures > Sympathy (computed, not stored) = 2
  - Data Structures > Reaction Temperament = 4
  - Data Structures > Nation pool affinity (settled 2026-11-02) = 2
  - Data Structures > Assimilation Drift = 5
  - Data Structures > Statehood Pathway = 3
  - Data Structures > Placeholder world (alpha scenario seed — 2026-11-09) = 1
  - Rules = 1
