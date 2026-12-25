# War — Knowledge Base

Status: roster/fielding/Supply/Combat/maneuver/siege/battle structure,
War Score, War Exhaustion, Peace Conference, and Technology Tier all
settled. Occupation is recorded here as the single source of truth (was
previously duplicated in `internal_politics__kb.md` — removed there).
Coefficients remain open (numbers pass). Naval scope for alpha, soft garrison,
the rebel Peace Conference, Retinue sizing, civil-war martial law and Troop
Training were settled 2026-11-02 — see below.

**2026-11-01 overhaul pass**: War Score is now per-cell harm in existing
stocks (no Loyalty stock, no persistent Faction); War Exhaustion is derived,
not stored; Fielding/Supply acquisition follows Internal Politics' Government
rules (market purchase default, Requisition override); internal armed
conflict (a faction's armed rung) is resolved here; war harm is attributed to
the enemy by default. See Status.

**2026-11-02 rules pass**: alpha naval scope is minimal (sea lanes carry transport
and supply; no fleet combat, no new pool); Occupation's garrison is soft and
substitutable with Control; internal conflicts resolve through the same Peace
Conference with Rights/Duties-vocabulary terms; Retinue is a scalar Right;
civil-war martial law reuses occupation's Control cost; Troop Training is a
commitment; Army Tactics are dials; war-declaration timing settled; one stance
function governs Veto-to-declare and Veto-to-continue.

**2026-11-10 designer input**: fielded forces are `levy` or `standing` (a per-cell
`standing_share` dial set by a political decision; cells pay the higher upkeep, the
Government may compensate); Mobilization is scoped (cell / Region / Empire); the
Retinue Right also scales a cell's contribution to Army pools except Artillery and
Meteomancy/Theurgy (pool output only, never a Fairness term); Peace Conference
proposals are obligatory/optional stacks; every battle emits a per-round Battle
Report; occupation and siege expose derived readouts for the UI (confirmed, no rule
change). **Later 2026-11-10: Troop Training is replaced by Show of Force, a Military
Leverage modifier derived from border deployment (no longer a commitment).**
Items tagged **(proposed)** await the designer's OK. See Status.

**2026-11-10/11 (army composition)**: fielded forces are made of **Contingents** (one Army
pool from one origin cell); a cell's mobilized troops are divided across the Army pools
it generates, and a pool under 10% of the cell's total is not deployed (Artillery, Siege
Corps and Mages are exempt); armies can be **merged** (same owner and province, detachment
positions within a speed-based tolerance) and **split** (whole Contingents, same position and
depths), both as commitments; the three detachments are a strategic division of the army,
not a battle line, with a **tactic per detachment** and an automatic **stance per
Contingent** (Balanced for now); Contingents are sorted into detachments automatically by a
selectable **sorting template** (Default: 20% Vanguard / 60% Center / 20% Rearguard), with
excess flowing Vanguard → Rearguard → Center; a **simple reinforcement system** is
proposed. This supersedes the earlier "no change" note on vanguard/centre/rearguard. See Status.

**2026-12-01**: the Peace Conference reusing the Negotiation Session was **confirmed** by the designer (Diplomacy kb, Negotiation Session rev 3); its **alpha shape on the session** was written down in Peace Conference below.

**2026-12-03**: the designer **confirmed the alpha shape** of the Peace Conference (terms, satisfaction, optional terms, white peace, the one-shot path, forms and card) with two changes: **the `war` Veto gates signing off the peace deal, not opening a conference**, and **a white peace is shown in the UI as "White Peace" with an explanation, never as a lack of terms** (Peace Conference rev 3, Rule 46).

**2026-12-04 (proposed)**: AI Countries open and propose in a Peace Conference (`ai_war__kb.md`, Peace Conference); and the **cession re-check also runs on the one-shot Propose Peace** (a cession is carried out only if the province still belongs to the ceding side, on either path). Peace Conference rev 4, Rule 46.

## Data Structures

### Technology Tier
```
technology_tier(country | province) = cold_steel | gunpowder   // flag, not a second roster
```
All pools persist across both tiers. Gunpowder grants a significant
effectiveness bonus to infantry/cavalry/artillery **conditional on live
ammunition Supply**; cut off, effectiveness degrades toward/below
cold-steel baseline rather than losing a flat bonus.

**Alpha form (2026-12-13, numbers and effects delegated to Claude by the designer; all placeholders)**:
The tier is set per Country (`technologyTier`, default cold steel). At gunpowder tier infantry, Cavalry and Artillery draw 0.005 Gunpowder per man: attack ×1.5 fully supplied, ×0.9 with none; supplied ranged units penetrate 60% of armor; the armor speed penalty is ×1.25.

### Army Roster
Six Army Skilled Labor pools (Economics' 19-pool list):
`Shock Infantry, Pike Infantry, Skirmishers, Cavalry, Artillery, Siege Corps`
Mages are **not** a seventh pool — draw on Meteomancy/Theurgy directly,
blending artillery/support/disruption into one unit type.

**Alpha form of the Mage (2026-12-20, numbers and effects delegated to Claude by the designer; placeholders, proposed)**:
a Mage Contingent is Meteomancy/Theurgy labour that fields: its `pool` is `Meteomancy/Theurgy` itself (so the
labour, committed-labour and casualty accounting is the same as for any Contingent), "Mage" is its display
name. It is exempt from the 10% minimum share, carries no Cold Weapons (the weapons limit of Mobilize and
`fieldUnits` counts the six Army pools only), and draws Processed Reagents as upkeep (0.01 per man, on top of the
Bread and Garments of any unit). In battle it is a ranged-class unit with the `ritual` tag: ranged attack 2.0,
almost no melee, joins the skirmish exchange at full effect, interaction multipliers all 1. A mobilized Mage is
Meteomancy/Theurgy labour that is not performing rituals (the labour is committed, as for any Contingent).
Retinue never boosts Mages; no Gunpowder effect.

### Fielded Unit (Standing Commitment)
```
unit = {                                  // a Contingent (see Contingents and Army Composition)
  origin_cell: (Nation, Estate, Region), kind: levy | standing,
  pool, count, mustered_count,            // exactly one Army pool (2026-11-10; was a composition map);
                                          // mustered_count = fielded strength, the ceiling for Reinforcement
  equipment_tier, armor_invested: 0-100%,
  strength_current, cohesion (persistent), position, supply_state: 0-100%,
  stance                                  // automatic per Contingent; Balanced for now (2026-11-11)
}
```
Fielding consumes Heavy Industry goods once, drawn from the recruiting
warehouses in the provinces of the recruiting Region (warehouses are per province — Economics). Acquisition: market purchase with Ledger Wealth by
default; a wartime Requisition Duty may override it (pre-cascade, two Opinion
hits — `internal_politics__kb.md`); labour via Levy Duty. **Casualties**: Killed (permanent, deducted from
origin cell) · Wounded/scattered (temporary, returns after delay) ·
Captured (open — likely discounted/delayed Killed, ransom hook deferred
to Characters/Diplomacy). Disbandment returns labor immediately, no penalty.

### Levy, Standing Army and Mobilization (2026-11-10)
```
kind = levy      mobilized from a cell's Levy obligation on demand; its labour returns to
                 production on demobilization (no claim in peace)
kind = standing  kept under arms continuously, in peace and war; composed from the
                 levy pools of cells, so it stays origin-traced and subject to the
                 cells' and Estates' own compliance or resistance
standing_share(cell) ∈ [0,1]   // fraction of the cell's own levy pool kept as standing
```
- **The dial is a political decision.** `standing_share` is set per cell (any scope filter is bulk shorthand, as for other dials) either by a **Government order** (an Event Draft, gated by the covering Veto/Council cells) or by **cell petition** (a Question raised through the Petition Right, Internal Politics). Once set, the covered cells must **comply or resist** by the actions available to them at that moment (permitted / granted / defiance classes, `actions__kb.md`; compliance rides `involuntary_compliance`; the armed rung runs through the Retinue Right below). There is no separate loyalty stock — loyalty is exactly this compliance-or-defiance outcome.
- **Upkeep is paid by the cells.** A standing unit costs more upkeep than a levy unit (`standing_upkeep_mult` > 1, numbers pass) because it is always active and withdrawn from production; the cost falls on the origin cell's own Wealth and goods. The **Government may compensate** by setting its spending dial (a subsidy to those cells — direct intervention, `internal_politics__kb.md`), partly or fully. An uncompensated burden enters `burden_share` and the entitlement-loss acceptance function.
- **Mobilization** is scoped with the shared filter syntax:
```
Mobilize(scope ∈ cell | Region | Empire)     // standing commitment on Army labour;
                                             // released by Demobilize
  each covered cell contributes its own Levy obligation × involuntary_compliance
```
The **Region** scope is the default act, **Empire** mobilizes every cell by its own obligation (cells are not equal: obligations differ by Rights/Duties), and a single **cell** may be mobilized on its own. Mobilized levy and standing units may be combined in one army; multi-origin stacking Coordination cost applies as before.
- Standing and levy units use the same Combat Envelope, Supply and Casualty rules; only the claim on labour, the upkeep and the persistence differ. Class of Mobilize/Demobilize and the `standing_share` change follows `actions__kb.md` (commitment / dial).

### Retinue Right and military contribution (2026-11-10)
```
military_contribution(cell, pool) = base_contribution(cell, pool) × (1 + k × retinue(cell))
   for pool ∈ { Shock Infantry, Pike Infantry, Skirmishers, Cavalry, Siege Corps }
   not for Artillery, nor Meteomancy/Theurgy (hence not Mages)
```
`retinue(cell)` is the scalar Right (maximum fraction of the cell's own armed pools that can serve as retinue). The boost scales the cell's **contribution to those military Skilled Labor pools in proportion to its Retinue scalar**; `k` is a numbers-pass value. It changes **pool output only** — it is not a separate contribution term in Internal Politics' Fairness gap. The Right's armed-rung role (Internal armed conflict, below) is unchanged. **Pool generation (settled 2026-11-10)**: the boost raises the cell's *generation* of those pools, so it feeds the cell's `pool_share` and the total pool value indirectly (Contingents and Army Composition) — it is not applied again at sorting or fielding.

### Contingents and Army Composition (2026-11-10)
**Contingent** — the name for what the designer first called an "individual stack": the
troops of **one Army pool** drawn from **one origin cell** `(Nation, Estate, Region)`. It
is the Fielded Unit: it is the atom of an army, it is never mixed across pools or origin
cells, is **never divided** (neither by sorting nor by Split), and casualties trace to its
origin cell. (A cell is the *contributor*, a Contingent is what it contributes.)

**Generation**
```
mobilized_total(cell)  = Levy obligation(cell) × involuntary_compliance(cell)   // Mobilization, above
pool_share(cell, p)    = cell's Army-pool output of p / Σ cell's Army-pool output   // pools the cell actually generates;
                                                                                    // output already includes the Retinue boost
contribution(cell, p)  = mobilized_total(cell) × pool_share(cell, p)
Contingent(cell, p) exists  ⇔  contribution(cell, p) ≥ contingent_min_share × mobilized_total(cell)
                               or p ∈ { Artillery, Siege Corps, Mages }
                                // contingent_min_share = 0.10 (settled value)
```
- A cell contributes its **total** troops according to its Duties, divided into kinds by the Army labour pools it generates (a Contingent's pool is its kind; `levy | standing` is a separate attribute).
- **10% threshold**: a pool is deployed only when it makes up at least 10% of the total troops the cell must provide. A share under 10% is **simply not deployed** — those people stay in production and are not moved to other pools.
- **Exempt from the 10% minimum**: Artillery, Siege Corps and Mages (Meteomancy/Theurgy draw). They are always deployed when the cell generates them.

**Army structure**
```
army = { contingents: { vanguard: [Contingent], center: [Contingent], rearguard: [Contingent] },
         position (Army Position & Maneuver, incl. detachment_depths),
         tactic: { vanguard, center, rearguard } }       // a dial per detachment; stance lives on each Contingent
```
- **Stance is set automatically per Contingent and is always Balanced for now** (settled 2026-11-11). A Balanced Contingent has no stance modifiers. AI-controlled armies will have their own rules that change stances to the most suitable for their tactics and strategic war goals (owned by AI — War, `ai_war__doc.md`, not yet written). **Tactic is set per detachment** (Army Tactics, below).

**Sorting templates**
A **sorting template** is player-authored data (not hardcoded): any number can be created, and the player chooses one **whenever deploying or changing an army's composition** (fielding, Mobilize, merge, split, adding Contingents). Templates are only a **technical convenience** to automate routine — no in-game mechanic stands behind them, and the simulation sees only the resulting detachment assignment (settled 2026-11-11).
```
SortingTemplate = { name,
                    shares: { vanguard, center, rearguard },     // fractions of the army's total troops, sum = 1
                    vanguard_rules:  [ rule … ],                 // run in order until the detachment is full
                    rearguard_rules: [ rule … ] }                // Center takes everything left
rule ∈ take_all(pool)                          // every troop of that pool still unassigned
     | take_share_of_remaining(pool, f)        // fraction f of that pool still unassigned
     | fill_ratio({pool: weight, …})           // the pools in the stated proportion
capacity(d) = shares[d] × total troops of the army
```
- **Priority order**: Vanguard, then Rearguard, then Center. Vanguard is filled first, then Rearguard, then Center takes all remaining troops (including Artillery, Siege Corps and Mages unless a rule claims them). Capacity is counted in troops.
- **Overflow (settled 2026-11-11)**: Contingents are assigned **whole**. A Contingent that does not fit in a detachment's remaining capacity — and any other excess from its rules — goes to the **detachment lower in priority** (Vanguard → Rearguard → Center). Center absorbs what is left and **may exceed its share**; that is accepted. A detachment may also stay under capacity (a pool running out of a ratio, or no Contingent fitting) — also accepted, the other pools simply continue in their ratio.
- **Default template (settled 2026-11-10)**:
```
Default: shares { vanguard 0.20, center 0.60, rearguard 0.20 }
  vanguard : take_all(Cavalry)  →  fill_ratio({Skirmishers: 2, Shock Infantry: 1})
  rearguard: take_share_of_remaining(Cavalry, 0.30)  →  fill_ratio({Skirmishers: 3, Shock Infantry: 1, Pike Infantry: 1})
  center   : everything left
```
  All Cavalry goes to the Vanguard until it is full; if Cavalry is not enough, Skirmishers and Shock Infantry support it at 2 : 1. Then 30% of the Cavalry still left goes to the Rearguard, which is filled with Skirmishers, Shock Infantry and Pike Infantry at 3 : 1 : 1 until full. Everything remaining goes to the Center.
- **Choosing a template again re-sorts the whole army and overrides the player's manual reassignments** (settled 2026-11-11).

**Reassign**: the player may move Contingents between the detachments of one army, **as long as the two detachments' depths are within tolerance** (below).

**Depth tolerance**
```
depth_tolerance(S) = tol_base × relative_speed(S)       // S = the troops being compared; quicker troops count as closer
                                                         // so their tolerance is larger
```
- Alpha: relative speed only. **Post-alpha**: the tolerance also takes in the province's terrain and its obstacles.
- Used by Merge (S = the lower `army_speed` of the two armies) and Reassign (S = the lower speed of the moved Contingent and the receiving detachment) — settled 2026-11-11. `tol_base` is a numbers-pass value.

**Merge** (armies combine — a Commitment)
```
Merge(army A into army B)   // legal only if: same owner, same province, and for every detachment d
                            //   distance(position(A, d), position(B, d)) ≤ depth_tolerance
  B.vanguard  += A.vanguard;  B.center += A.center;  B.rearguard += A.rearguard
position(army, d) = derived point on the line from the army's entry_side through the province, at depth(d)
```
  The detachments are combined **separately**. Being "near each other in the province" is exactly the tolerance test on the **derived lateral position**: there is no stored lateral coordinate, the position comes from `entry_side` and depth (settled 2026-11-11). For two armies from the same entry side this reduces to the depth difference; armies at opposite ends of a province cannot merge. **Proposed**: the distance is measured along the straight line from the entry edge through the province center (so depth 0.5 is the center for every entry side, as for the Fortress); the merged army keeps B's `entry_side` and takes the troop-weighted average of the derived positions per detachment.

**Split** (a new army is formed — a Commitment)
```
Split(army, set<Contingent>) → new army   // only whole Contingents; the parent keeps ≥ 1
```
  The new army starts at the **same position with the parent's detachment depths**, so the two can be merged again immediately. Each moved Contingent stays in its detachment.

- Merge and Split are **Commitments** (`actions__kb.md`).
- Multi-origin stacking Coordination cost (Administration) still applies to armies made of
  several origin cells; merge and split do not change origin tracing.

### Reinforcement (proposed — 2026-11-11)
A simple system by which a Contingent regains lost strength while its army's supply is unbroken. Lost men are replaced from the origin cell's own Army pool; nothing is created from nowhere.
```
each turn, for each Contingent whose supply path to a valid source is unbroken (supply_state: not path_severed):
  deficit = mustered_count − count − (wounded still due to return)
  gain    = min( deficit, reinforce_rate × mustered_count, origin cell's available Army-pool labour )
  count          += gain
  origin cell pool −= gain                       // at the cell's cost: its population and military commitment
```
- **Unbroken supply is the gate**: a Contingent in an army whose supply path is severed (blockade, interdiction, siege of the source) gets no reinforcement.
- **Ceiling**: never above `mustered_count`, which is the strength fielded and so already within what the Mobilize order drew from the cell (the cell's obligation is not exceeded).
- **Cost to the cell**: the drawn labour leaves the origin cell's Army pool and returns to the cell's accounting like any casualty or levy burden (the Levy Duty, `burden_share`, war-attributable grievance through existing channels — no new stock). If the pool is empty there is no reinforcement.
- Reinforced troops join the **same Contingent in the same detachment**; there is no re-sorting. Killed troops stay permanently deducted from the origin pool (Rule 3); reinforcement draws *new* men from what remains.
- `reinforce_rate` and any Heavy Industry goods cost per head (as in Fielding): **open** (numbers pass).

### Garrison (Recurring Claim — distinct from field units)
```
garrison(province) = { strength_current, max_capacity = h(fortification_level), composition }
```
No `origin_cell` — anonymous draw; losses never trace to a cell's war-harm accounting. The labour itself still comes from Army pools (Economics); anonymity applies to loss accounting only. Refilled each turn up to `max_capacity`, gated by a
per-Region `priority ∈ [0,1]` dial (0 = field units drawn first). Fields
as a full unit in Relief battles.

**Alpha form (2026-12-13, numbers and effects delegated to Claude by the designer; all placeholders)**:
`max_capacity = war.garrison.perPop × population` strength points; one point fights as 10 men. It refills by 0.25 × priority × capacity per turn outside a siege (priority dial per Region, default 0.5) and wears down while the besieger is winning. **Labour (designer, 2026-12-13)**: the garrison draws military labour from the population: free Army labour of the province's Region, committed like any other soldier. Only the provinces of a Country at war hold one; at peace or under occupation the men go home. First muster = capacity × min(1, 2 × priority); refills are skipped under siege and for shortfalls under 2%. Its dead leave the cells' population but add no war harm (anonymous). It fights as a full unit in **Sally** (an order by the province owner) and **Relief** (a friendly army reaching the besieged province).

### Combat Envelope
```
base_envelope(pool) = { melee_atk, melee_def, ranged_atk, ranged_def,
                         speed, discipline, upkeep: {food, fodder, ammo} }
```
`charge_bonus = k × speed(unit)` — derived at resolution, never stored.
`armor_mitigation`/`armor_speed_penalty` — see Armor.

**Alpha form (2026-12-13, numbers and effects delegated to Claude by the designer; all placeholders)**:
`charge_bonus = war.k.charge (0.1) × speed`, applied to a mounted sub-unit's melee only when it bypasses the screen (Evasion / Compel).

### Traits & Interactions (sparse tags)
```
unit_traits(pool): Cavalry{mounted}, Pike Infantry{reach},
  Shock Infantry{shock}, Skirmishers{skirmish, evasive},
  Artillery{ranged, fragile}, Siege Corps{siege}, Mage{ritual}
interaction(tag_A, tag_B) = multiplier   // sparse
  reach vs mounted → defender bonus; shock vs reach → attacker bonus;
  penetration vs armor → discounts armor_mitigation
```
Estate/culture/tech can add traits on top of pool-fixed ones.

### Estate / Nation Modifiers
```
combat_envelope(unit) = base_envelope(pool) × estate_modifier(origin_Estate, pool)
                       × terrain_combat_modifier(terrain_type, pool)
nation_material_modifier(nation) = { effectiveness_mult, speed_penalty_mult }   // Armor only
```
No new pools for heavy/light variants (recostuming principle) — e.g.
Nobility Cavalry: def+/atk+/speed−/upkeep+; Peasantry Cavalry: speed+/
upkeep−/pursuit bonus.

**Alpha form (2026-12-13, numbers and effects delegated to Claude by the designer; all placeholders)**:
Nobility: every pool defence ×1.1, upkeep ×1.1; Cavalry attack and defence ×1.15, speed ×0.9, upkeep ×1.3. Peasantry Cavalry: speed ×1.15, upkeep ×0.85, pursuit ×1.3. A Nation's `materialModifier {effectiveness, speedPenalty}` scales Armor mitigation and Armor speed penalty (default 1).

### Armor
```
armor_invested ∈ [0,100%]   // player-set dial, at fielding/refit
armor_mitigation = k1 × armor_invested
armor_speed_penalty = k2 × armor_invested × tech_modifier(tier) × nation_material_modifier(nation).speed_penalty_mult
```
`penetration` (gunpowder ranged sources) sharply discounts mitigation vs.
ranged specifically — armor stays relevant vs. melee even at gunpowder tier.

### Terrain Combat Modifier
| Terrain | Favors | Penalizes |
|---|---|---|
| Grassland/Steppe | Cavalry | — |
| Mountain/Hill | Pike/Shock (def), Siege Corps (immobile) | Cavalry |
| Wetland/Jungle/high forestation | Skirmishers | Cavalry, Artillery |
| Desert/Arctic | — | primarily a Supply-decay effect |

`forest_movement` trait overrides forest hard-block for movement.

### Army Position & Maneuver
```
army_position = { province: (x,y), entry_side: 0-5, route_side: 0-5,
                   detachment_depths: {vanguard, center, rearguard} ∈ [0,1] }
```
There is no stored lateral coordinate: an army's position inside the province is **derived** from `entry_side` and depth (2026-11-11), which is what Merge compares.

`army_speed = min(speed(Center), speed(Rearguard))` — Vanguard exempt.
Reroute always legal, costs a full turn with zero progress.
`edge_quality = province.infrastructure_level × edge_type_modifier` gates
the **attacker's** advance rate on its committed route; defenders use the
full internal network. Detection: Vanguard composition vs. terrain-derived
concealment. Stacking uncapped, self-limited by Supply competition.
Formation cohesion gate: `spread = max(depths)−min(depths)`; over
threshold, closest pair fights first, remainder delayed/misses.

**Depth dynamics (confirmed 2026-12-13)**, applied once per turn after movement, to the detachments that hold troops:
```
marched:  vanguard  += lead × max(0, speed(Vanguard) / army_speed − 1)       // a quicker Vanguard runs ahead
          rearguard −= lag  × (1 − infrastructure_level / 100)               // the column strings out on poor roads
halted:   every depth moves back toward its default by at most `regroup`
```
Entering a province keeps the formation's depths. Center does not drift. `lead`, `lag`, `regroup`: numbers pass.
**Spread gate, alpha form (confirmed 2026-12-13)**: `spread` counts only the detachments that hold troops. Over `spread_max`, the closest pair by depth fights (tie: more troops) and the third **misses the whole battle** (no damage dealt or taken, no part in the Rout step). With only two detachments held, the one with more troops fights alone (tie: Center, then Vanguard).

**Reroute, alpha form (confirmed 2026-12-13)**: an order counts as a reroute only when it changes the **next province** of an army already under way (including halting it and redirecting it in the same turn). Extending or shortening the same road is free; a stationary army sets out at once.

**Detachment roles (designer, 2026-11-10)** — the three detachments are a **strategic**
division of the army, not a tactical battle line:
- **Vanguard** — scouts for the enemy (detection), harasses it, tries to engage it and hold it until the main forces arrive, screens and intercepts (the Vanguard-vs-Vanguard contest, Evasion / Compel), and forages from the ground (local requisition). It risks being caught by the enemy's main force and eliminated before help arrives.
- **Center** — the main body: fights battles and conducts sieges.
- **Rearguard** — protects the supply lines. It can itself be scattered along the route and **caught away from the main army** (the same `spread` gate applies to it as to the Vanguard). Its duties (settled 2026-11-10):
  1. **Intercepts enemy Vanguard raids** that are not trying to intercept the army but to **interdict its supply routes** (Evasion / Compel, step 3). The interception is the same `screening_strength` contest as Compel (settled 2026-11-11).
  2. **Prevents encirclement** of the army.
  3. **Keeps the main forces in order** when they are broken or retreating (Rout, below).
  A Rearguard that has been scattered or caught away from the main body cannot perform these duties for it. The numbers are **open** (numbers pass).
- Which detachment a Contingent starts in comes from the automatic sorting (Contingents and Army Composition); it may be changed by Reassign within depth tolerance.

### Evasion / Compel
1. Gate — attacker `army_speed` must threaten interception.
2. Compel — Vanguard vs. Vanguard via `screening_strength`: defender wins → clean disengage; attacker too weak → deflected; attacker wins → battle at current depths.
3. Rearguard raids — cheaper, separate Supply-interdiction action. A Vanguard that raids the supply routes instead of trying to intercept the army meets the defender's **Rearguard**, which can intercept it via the same `screening_strength` contest (see Detachment roles).

**Alpha form (2026-12-13, numbers and effects delegated to Claude by the designer; all placeholders)**:
`screening_strength = Σ men × discipline × reach_bonus (1.5 for reach) × tactic screen × cohesion`; discipline: Shock 1, Pike 1.2, Skirmishers 0.8, Cavalry 1, Artillery 0.6, Siege Corps 0.7.
- **Charge contest (melee)**: mounted screening against the enemy's foot screen. Winning pairs the mounted unit with a ranged unit and grants the charge bonus; losing pairs it with a reach unit.
- **Compel**: runs only when the defender's Vanguard is on Shadow/Screen. A slower attacker lets the defender disengage; attacker/defender screening ≥ 1 gives battle, below 0.5 the attacker is deflected, between them the defender disengages. A cornered army fights. A Relief battle cannot be evaded.
- **Rearguard**: a present one halves pursuit; an army with none, beaten by at least twice its men, is encircled and takes extra casualties.

### Supply
```
supply(unit) = f(path_distance_to_nearest_valid_source, terrain/edge
                  penalties, path_severed: bool)
```
Valid source: sufficient Warehousing, reachable through owned/allied/
access-granted territory only. Pathing uses World Map's edge graph (not
Economics' trade edges); `infrastructure_level` reduces decay. Upkeep is a
real zero-sum draw against the nearest warehouse, competing with civilian
consumption (through market prices by default, or pre-cascade under a wartime
Requisition Duty). Local requisition (Vanguard) draws directly on occupied
territory, bypassing home-source pathing. Interdiction: enemy occupation
of a transit province breaks the edge for pathing that turn; besieging the
source cuts it entirely. An unbroken path also gates Reinforcement (proposed, above).

**Alpha form (2026-12-13, numbers and effects delegated to Claude by the designer; all placeholders)**:
- **Warehousing**: the nearest source holding one turn of every need is used first; with none, the nearest friendly source.
- **Access**: a `MilitaryAccess` treaty lets the grantee's supply use the grantor's territory.
- **Requisition**: while at war, the source Region's Requisition Duties take upkeep straight from stock before the market, with the usual Opinion hit.
- **Foraging**: a Vanguard in enemy or occupied land feeds from that Region's stock, needing no supply path; the cells take two Opinion hits (direct and structural) on the Requisition scale.

### Fortress / Blockade Typing (derived)
```
blockade_type(fortress) = hard-capable if edge ∈ {mountain_pass, river_crossing}
                           or hex.forestation ≥ threshold; soft-only otherwise
hard → blocks movement/depth-advance until reduced by siege
soft → movement unimpeded; interdicts Supply unless blockaded at strength
       ≥ garrison_strength × 3 (coefficient open)
```
River hard-block applies only to the specific crossing edge. Province
Fortress fixed at `depth = 0.5` regardless of entry side.

**Holder, passage and length (designer 2026-12-24, rev 5)**:
- A fortress on an **occupied** province is treated as the occupier's for passage. Its **holder** is the controller of its home province (the one it was built from). The holder passes; so do its allies and Countries it grants Military Access. The builder, once it has lost the province, does **not** pass unless it becomes the holder's ally or gets that access. Supply interdiction and reduction by Siege follow the holder too.
- One fortress may cover **several borders**, as long as they are **continuous** (each joined to the line at a hex corner). Proposed: cost and Builders are charged per border; each border is held, besieged and reduced on its own, by its own home province; the whole fortress counts once in a province's siege defence.

**Building a fortress (2026-12-19, proposed — awaiting OK; numbers placeholders)**: a Government may raise a fortress on a border edge that touches one of its provinces and has none yet (`buildFortress`). It costs `war.fort.cost` (3000) from the Government's Ledger and needs `war.fort.builders` (150) free Builders in the Region of its province; it is finished at once, the edge becomes the Country's fortress (it passes that Country) and any earlier reduction is cleared. It is refused while a **Fortification ban** (Diplomacy Axis Bundle, `ban` mode, over the Country's Regions or all of them) binds the Country in that Region. A forced dismantling (`dismantle` mode) takes the fortresses down as before.

**Alpha form (2026-12-13, numbers and effects delegated to Claude by the designer; all placeholders)**:
River, mountain-pass and forest (≥ `war.forest.block`) fortresses are hard: they block until an army in front of them on the Siege tactic reduces them. A fortress edge with an `owner` passes that Country. Others are soft: movement passes, supply does not unless a Blockade force of ≥ 3 × the far garrison stands on either side.

Building needs no earlier record of the edge: any border between two adjacent provinces, one of them the Country's, qualifies; the edge record is created when the fortress is raised (an ordinary border carries none until then).

### Settlements
```
settlement(province) = { name }   // only field stored
major_nations(settlement) = recomputed each turn from Nations' data
```
Multiple settlements per province are flavor-only — no independent
Warehousing/production stock.

### Siege State
```
siege_progress += f(besieger_SiegeCorps, besieger_Supply)
             − f(fortification_level, garrison_strength, defender_Supply)
```
Falls at capture threshold. Attritional — logs a per-cell harm War Score
entry every turn it holds. Besieger's own army draws Supply normally
(often worse terms) — the mechanical basis for holding out. Sally: defender
forces a normal field Compel. Relief: friendly army skips detection,
triggers immediate Compel; garrison may sally as a full unit. Assault:
besieger spends Siege Corps for an immediate capture attempt scaled by progress.

**Alpha form (2026-12-13, numbers and effects delegated to Claude by the designer; all placeholders)**:
A defender with no friendly neighbouring province free of enemies is cut off: its defence is halved. **Assault**: an order to a besieging army with Siege Corps; adds up to half the capture threshold at once, scaled by engine strength against defence, and costs 25% of the Siege Corps.

### Battle Resolution (sequential, state carries forward)
1. **Skirmish** — ranged vs. ranged (full-effect); ranged vs. melee-tagged (harassment, reduced). Carries into Melee.
2. **Melee** — screening contest (`screening_strength = discipline × reach_bonus × tactic_modifier`) determines whether mounted sub-units bypass to fragile ranged units (`charge_bonus` applies) or get forced into reach engagement; paired duels resolve independently per sub-unit; cascading reinforcement applies `flanking_bonus`. A present Rearguard prevents encirclement (2026-11-10, numbers open).
3. **Rout** — aggregate cohesion vs. threshold: clean break (pursuit, `speed`-driven casualties) or orderly withdrawal. A present Rearguard keeps broken or retreating main forces in order (2026-11-10, numbers open).

```
cohesion: win → += Δwin; stalemate/loss → −= Δloss   // persistent, bounded, never reset
```
**Tactic Stances**: Balanced (no modifiers — the automatic default) · Hold Formation (↑screening/def, ↓atk) · Aggressive
(↑atk/charge, ↓screening/def) · Cautious (↑cohesion retention, ↓atk/charge)
· Flanking-focused (↑reinforcement, ↓screening).
**Alpha numbers (2026-12-13)**: Hold Formation: attack 0.9, defence 1.15, screen 1.2. Aggressive: attack 1.15, defence 0.9, screen 0.85, charge 1.25. Cautious: attack 0.9, charge 0.8, cohesion loss 0.5. Flanking-focused: flank bonus 1.5, screen 0.85. The stance is set
**automatically per Contingent and is Balanced for now** (2026-11-11); AI — War will change stances for AI-controlled armies according to their tactics and strategic goals.

### Battle Report (resolution trace — 2026-11-10)
```
BattleReport = { battle: (province, turn, sides),
                 rounds: [ { step ∈ skirmish | melee round | rout,
                             actions, stance_A, stance_B,
                             matchup_A, matchup_B ∈ good_counter | neutral | bad_counter,
                             casualties_A, casualties_B } ],
                 total_casualties_A, total_casualties_B }
```
- A **round** is one step of Battle Resolution (a Skirmish exchange, each Melee round, the Rout step), so the report reads as the battle actually went.
- `matchup` is **derived at resolution** from the tactic stances and the sparse trait interaction multipliers (a stance that countered the enemy's choice = `good_counter`; one the enemy's choice punished = `bad_counter`) — never stored on the unit.
- The report is the **resolution trace itself**, emitted once per battle into the turn result and rendered as a single Message Feed message (`ui__kb.md`); it is not persisted engine state and writes nothing to War Score (the harm entries are written as before).
- **Visibility**: the player's own side is always exact. The enemy side's casualties (total and per round) follow the visibility stamp: exact in alpha (fog-of-war is post-alpha), `estimated` once fog-of-war exists.

### Army Tactics
`Seek Battle, Raid, Forced March, Siege, Garrison/Hold, Shadow/Screen, Blockade`
— Raid damages enemy production/Warehousing; Forced March trades Supply
for Speed/depth; Shadow/Screen is pure recon; Blockade commits strength ≥
`garrison_strength × 3` against a soft-type target.
**Class (settled 2026-11-02)**: Army Tactics are **dials** — free to change, with consequences coming only from the resulting state.
**Scope (settled 2026-11-10)**: a tactic is set **per detachment**, not per army.
**Alpha form (confirmed 2026-12-13)**: the three placeholder tactics (balanced, aggressive, defensive) per detachment; a Contingent fights under its detachment's tactic, and an army-wide order resets all three. The seven-tactic list above is not built.

**Alpha form (2026-12-13, numbers and effects delegated to Claude by the designer; all placeholders)**:
| Tactic | attack | defence | other effect |
|---|---|---|---|
| Seek Battle | 1.15 | 0.9 | |
| Raid | 1 | 0.9 | in enemy land destroys up to 10% of the province warehouse stock per turn (full at 500 men); a raiding Vanguard next to an enemy army cuts its supply 30% if it beats that army's Rearguard screen |
| Forced March | 0.9 | 0.9 | speed ×1.5, supply ×0.85, cohesion −0.02 per marching turn, screen ×0.8 |
| Siege | 0.9 | 0.9 | siege strength ×1.5; reduces hard Fortress edges in front of the army |
| Garrison/Hold | 0.9 | 1.15 | screen ×1.1 |
| Shadow/Screen | 0.7 | 0.9 | screen ×1.4; the only tactic on which a Vanguard tries to evade |
| Blockade | 0.9 | 1 | lets supply pass a soft Fortress at ×3 its garrison |
`balanced` is the default (no modifier).

### Battle Plans (2026-12-24)
```
plan  = { id, owner, objective, target, setting }        // a player's standing instruction; army.plan = id
objective ∈ defend(Regions) | defend_country(Countries) | screen_plan(another plan) | capture_province(province)
          | capture_region(Regions) | capture_country(Country) | eliminate(countries X, Y, …; Regions D, E, …)
setting   ∈ aggressive | balanced | cautious
```
The player adds armies to a plan and AI control moves them. **A manual move order supersedes the plan until the army has completed it**; the army then follows the plan again. Tactics stay the player's dials. A plan issues no war declaration, siege order or mobilization. A split army stays in its parent's plan. Removing an army or deleting a plan halts the army and returns it to Balanced.

**Alpha behaviour (numbers placeholders, proposed)**: an army attacks when the plan's total strength ≥ ratio × the enemy strength in the target province.
| Setting | ratio | stance of the plan's Contingents |
|---|---|---|
| aggressive | 0.8 | Aggressive |
| balanced | 1.1 | Balanced |
| cautious | 1.5 | Cautious |
- **defend**: attack enemies inside the Region (aggressive also next to it) when the ratio allows, else hold posts spread over the Region's border provinces.
- **screen_plan**: the screening armies are shared over the screened plan's armies; each stands between its ward and the nearest enemy within 2 steps and attacks an enemy beside that post when the ratio allows.
- **capture_province**: at war with its controller and with the ratio met, march in; else wait on an own neighbouring province; hold it once taken.
- **capture_region**: the same over the Region's provinces not yet held: the armies concentrate on a defended one, spread over undefended ones, and hold the Region once all are taken.
- **eliminate**: march on the nearest army of the listed enemies that stands in the listed Regions (no Region listed = anywhere) and that the ratio allows, else hold.
Plans run at the start of step 4, before movement, only against Countries the owner is at war with.
- **Several Regions, whole countries (2026-12-24)**: defend and capture_region take any number of Regions and treat them as one area; defend_country is every land province the listed Countries hold by law; capture_country is every land province of the chosen Country.
- **Editing and auto-assign (2026-12-25)**: a plan's objective and targets are changed in place; it keeps its id, setting and armies. One order assigns every army under manual command to the plans shown, splitting their strength as evenly as whole armies allow (strongest first, to the plan that has received least).
- **Defend the whole country (2026-12-25)** takes a list of Countries to defend, the owner preselected (and the default if none is named): every land province those Countries hold by law; the front is where it borders land controlled by neither them nor the owner.
- **Armies of a plan merge (2026-12-24)** until few enough for the task: a plan keeps 1 to 3 armies by front length. Alpha numbers (placeholders): one army per `war.plan.frontPerArmy` = 4 provinces of front, at most `war.plan.maxArmies` = 3. Front = border provinces (defence), wanted provinces already touched (capture), enemy army positions (eliminate), otherwise 1. Surplus armies march to the nearest of the strongest ones and join it.

### Merge orders (2026-12-24)
The player names a meeting province and the armies to merge. They march there and **any two that meet, on the road included, join at once**; the rest keep marching. Armies under a merge order are not moved by plans; a manual move or a plan assignment cancels the order. Two armies of one order (or plan) join in a shared province when the depth tolerance of Merge holds **or both have halted** (proposed).


### Internal Armed Conflict (handed off from Internal Politics — settled 2026-11-01)
A faction's armed rung (armed retinue / revolt) resolves here, on the same
combat, Supply, Siege and Occupation machinery.
- **Sides**: Government vs. rebelling bloc — `side` need not be a Country.
- **Rebel units**: drawn only from the rebelling cells' own Army pools via
  the Retinue Right; origin accounting unchanged (casualties deduct from
  origin cells).
- **Rebel Supply**: warehouses in territory the rebels control.
- **End states**: concession (grievance addressed → ends), suppression
  (Occupation-style martial law on the rebelling cells), secession
  (Countries Formation via Nations' Statehood Pathway).
- **Settled 2026-11-02**: Retinue Right sizing, rebel Peace Conference and civil-war martial law (see Internal armed conflict — sizing and resolution, below).

### Show of Force (formerly Troop Training — 2026-11-10)
Not a diplomatic action and no longer a commitment: it is **derived from deployment**. There is no separate order — positioning armies is the action.
```
show_of_force(this Country, target Country/Bloc) = decaying modifier → Diplomacy's
  Military Leverage category, keyed (this Country, target Country/Bloc)
  fed while: own armies are stationed in border Regions adjacent to the target
             AND no war is ongoing between the two
```
- Magnitude scales with the troop count/efficiency stationed there; the modifier is cached and decays after the armies withdraw or a war begins.
- **Public** by default (derived from observable positions, under the visibility stamp).
- **Inherits Garrison/Hold's supply draw** while stationed (no separate supply rule).
- Recomputed at Diplomacy negotiation time against the target's own Military Leverage plus its Alliance-tier partners' (bloc-pair scoping, `diplomacy__kb.md`).
- Stacks additively with War Exhaustion and other active-war Military Leverage penalties — never replaces them.
- Decay rate, magnitude/efficiency curve, troop-count weighting: numbers pass.

### Occupation (canonical — War-triggered, consequences owned elsewhere)
On capture, every occupied province's `(Nation, Estate, Region)` cells
receive an `occupation` modifier:
- Excluded from grouping into the occupier's own Faction computation (IP's domain — an exclusion flag, not a new Faction mechanic).
- Gains **Grievance: Occupation**, or (if population sympathy favors the occupier as liberator, per Nations' data) a sympathy bonus instead.
- Carries **`martial law`**: raised Administration Control cost, raised uprising-trigger threshold, hampers Espionage against the cell; the garrison requirement is soft and substitutable (see Occupation garrison below).
- Removed by peace ratification (Diplomacy) or unilateral Annexation (reputational/Opinion penalty toward third parties unless pre-agreed).
- After removal, rejoins normal Faction eligibility, may still face ordinary legal discrimination under existing Rights/Duties.
- Vanguard local requisition on occupied cells (settled 2026-11-02) is a requisition: it carries the two Opinion hits toward the occupier (Internal Politics) on top of Occupation Grievance.

**2026-12-21 (kb review, proposed; numbers are placeholders).** Alpha forms of the consequences above:
- **Liberator:** where a Nation's Sympathy toward the occupier exceeds its Sympathy toward the owner by more than `war.liberator.margin` (0.5), its cells take no Occupation grievance from that province, and the capture adds a decaying Sympathy bonus `war.liberator.bonus` (0.1). Rebel blocs are not liberators.
- **Espionage:** covert and foreign-propaganda thresholds in a Region are multiplied by 1 + `war.occ.espionage` (0.5) x the share of the Region under martial law.
- **Annexation** (`annexProvince`, `war` Veto): an occupied province changes owner. The former owner gets a Sovereignty-tier CB; every third Country without an Alliance with the annexer ("pre-agreed") marks its reputation by `annex.reputation` (0.2) x (0.5 + closeness to the victim).

### Occupation garrison (soft, substitutable — settled 2026-11-02)
There is no fixed garrison number and no hard requirement. An occupation garrison is a recurring claim like any other, and **troops and Control are interchangeable ways to hold a province**. Sizing is derived from the occupied cells' population and grievance. An unmet garrison raises martial-law Control cost and lowers the uprising-trigger threshold.

### Occupation and siege readouts (2026-11-10, confirmed — no rule change)
The designer found no way to see who controls a province during a war or how a siege is going. These are **derived readouts** over existing state (nothing new is stored), exposed for the UI (`ui__kb.md`):
```
control_state(province) = { owner, controller (Country or rebelling bloc), contested: bool }
siege_readout(province) = { siege_progress vs capture_threshold, besieger strength,
                            garrison_strength vs max_capacity, defender/besieger supply_state,
                            supply_cut: bool, assault_available: bool }
occupation_readout(province) = { occupation garrison required (derived) vs present,
                                 martial-law Control cost, per occupied cell:
                                 Grievance: Occupation or liberator sympathy, uprising threshold }
```
Control passes to the besieger when `siege_progress` reaches the capture threshold or an Assault succeeds; occupation then applies as above. Hold-by-troops vs. hold-by-Control is shown as the two interchangeable ways to meet the derived garrison requirement. Occupation **rules** are unchanged; the designer asked to be consulted before any revision of them.

### Civil-war martial law (settled 2026-11-02)
Suppression of rebelling cells uses the **same martial-law Control cost** as occupation. The Occupation Grievance does not apply (they are the Government's own citizens); the political cost arrives through Rights revocation and entitlement loss (Internal Politics).

### Naval scope (alpha — settled 2026-11-02)
Sea lanes carry **transport and supply only**: movement along a sea lane is limited by the Ships good (Economics, ordinary production and market rules). There is **no fleet combat and no naval pool** in alpha; fleet battles are post-alpha.

**Alpha shape (confirmed 2026-12-17)**: an army moves over a sea lane in one hop when its Country holds at least one Ships per `war.sea.menPerShip` men (Government inventory plus stock in its provinces); each crossing wears out `war.sea.wear` of the Ships used. Supply crosses a lane under the same Ships condition, without wear. Armies without a Country (rebels) cannot sail; open sea is not traversable.

**Free sea lanes (designer, 2026-12-24)**: a scenario may set `war.sea.needShips` to 0 (default 1). Its sea lanes then need no Ships: any army, rebels included, crosses in one hop, Supply crosses too, and no Ships wear out. Open sea stays untraversable. The `elental` scenario sets it (`scenarios/elental/overrides.json`).

### Internal armed conflict — sizing and resolution (settled 2026-11-02)
- **Retinue Right is a scalar** per cell (like Estate Mobility): the maximum fraction of the cell's **own** armed pools that can serve as retinue. Cells without the Right cannot take the armed rung; their labour inside Government pools can still defect under Administration's leaderless defection rule.
- **Rebel Peace Conference**: internal conflicts resolve through the **same capability-assessment Peace Conference**. Terms use Internal Politics' vocabulary — concessions are Rights/Duties Events, secession is Formation (Countries). Rebels facing the Government alone get only terms the parent accepts or that they win militarily; **recognized** rebels (Countries, international-recognition route) can have terms backed by recognizers (e.g. Guarantee tier).
- **Rebel Peace Conference on the Negotiation Session (confirmed by the designer 2026-12-16)**: either a one-shot proposal or a conference (one per internal war), opened by the parent Government. Only the Government drafts; the rebels put no demands. Terms are **Concession** (one Rights/Duties entry with its scope, which must improve the rebels' position; one per entry and scope) and **Secession** (needs a province the rebels hold), all obligatory. The rebels' satisfaction is their evaluation of the table; they sign by themselves at the approval level and walk out below the walk-out level, leaving no mark. The Government's satisfaction weighs what it gives away (concessions, secession) against relative strength and war exhaustion. The `war` Veto gates the Government's sign-off (the one-shot proposal likewise), and Veto holders judge the law conceded and the land that leaves with the deal; no other Veto domain is asked. On conclusion the concessions become law, then the bloc secedes or stands down; a Secession of rebels who hold no province any more is struck. An empty table is a White Peace (the rebels stand down).

### War Score (computed ledger, not spendable — revised 2026-11-01)
```
WarScoreEntry = { side, target_cells: set<(Nation,Estate,Region)>,
                  cause: battle|siege|blockade|raid,
                  harm: {casualties, production_destroyed, occupation, ...}   // existing stocks
                  turn }
WarScore(side) = running signed total inflicted minus received
```
Per-cell harm in existing stocks — no Loyalty stock and no persistent
"Faction". Every entry tags the specific cells hit (razed
farmland→Peasantry cells; blockaded trade→Citizens; seized land→Nobility) —
never an undifferentiated per-side number. Enables deliberate cell/Estate
targeting as strategy. Siege writes an entry every turn it holds.
**Attribution**: war harm is attributed to the enemy by default; a cell
blames its own Government only when the Government's causal role is **very
obviously** incompetent (attributability stays near zero until causal
visibility is very high — `internal_politics__kb.md`, Awareness). Declaring
war is a public causal action, so a diversionary war gets no special rally
effect and loses it on aware cells.

### War Exhaustion (derived, per-cell — revised 2026-11-01)
```
Exhaustion(cell)    = read-only derived readout of war-attributable grievance
Exhaustion(Country) = read-only aggregate rollup, never a mechanic input
```
War weariness is not a stored stock: war costs already reach cells through
existing channels — casualties (`origin_cell`), Levy/Requisition Duties,
Supply competing with civilian consumption, raids/siege damage — and become
ordinary grievance. Estate differences (Peasantry, bulk of drafted labor,
accrues fast; Nobility accrues slowly, partly served by the war's Prestige
goal) emerge from exposure, `burden_share` and contribution (military-pool
contribution rises with live war Questions), not from per-Faction rates.
Crossing the general Question trigger can spawn a peace-demanding Question
regardless of the cell's original war stance or Veto status (actor-forced
escalation, Outcome Asymmetry).

### Peace Conference (capability assessment, not War Score arithmetic)
```
peace_evaluation(side, proposed_terms) = f(remaining_Supply_state,
  army_composition_and_readiness, occupied_territory,
  remaining_Exhaustion_headroom(per cell, derived), active_treaty-graph_commitments)
```
Same mirrored-stance negotiation pattern as Administration/Diplomacy.
`WarScore` is **context**, never a direct arithmetic term — it shifts how
a side weighs its own continuation-capability. Ratification removes
Occupation automatically; resolves into Countries-level territorial/treaty
changes.

**Proposal stacks (2026-11-10)**: each side builds a **stack** of proposals instead of a single one.
```
Proposal = { terms, class ∈ obligatory | optional }
Stack(side) = list of Proposals defined by that side; no size limit
```
- **Obligatory** proposals can only be **accepted or refused** (a refused obligatory proposal means no agreement from that stack); **optional** proposals can each be accepted or refused **on their own**.
- There is **no cap on stack size**; the limit is capability: each term is weighed by the recipient's `peace_evaluation` against the leverage comparison, so over-large demands are refused — **unless the recipient's defeat is ultimate** (its evaluation of continuing is worse than the terms).
- The stacks are mirrored: both sides may stack proposals in the same conference. The session's rules (no fixed term, withdrawal restarts from scratch, satisfaction meter) are Diplomacy's Negotiation Session (`diplomacy__kb.md`), which the Peace Conference reuses (**confirmed 2026-12-01**).

**Alpha shape on the Negotiation Session (2026-12-01; confirmed 2026-12-03 with the changes marked)**
- **A Peace Conference is a Negotiation Session opened for an active war** between two Countries (one conference per war). **Opening it is not gated** (changed 2026-12-03): either party to the war may open one, since opening only sets a table and decides nothing; the `war` Veto gates the sign-off instead (below). The session's rules are Diplomacy's (table, sign-off, no fixed term, withdrawal from scratch, the mark, the meter). The one-shot **Propose Peace** stays as a shortcut: a single proposal judged at once by the recipient's `peace_evaluation`, gated by the `war` Veto when it is proposed (its proposing is its sign-off); **the cession re-check below also applies to it (proposed 2026-12-04)**.
- **A different mechanic from a negotiation in peace (2026-12-03).** The two kinds share the session engine (table, withdrawal, mark, meter) and differ in what is on the table and how it ends: a treaty session holds treaty terms (alliance links, Dependency, Confederation, Cooperation, Merger), is scored by the mean treaty stance, concludes through ordinary treaty ratification (treaty Veto holders, ForeignPolicy consent) and leaves the countries at peace as before; a Peace Conference holds peace terms (Cede, treaty terms, Demand and Sanction; no Merger), each obligatory or optional, is scored by `peace_evaluation`, concludes through the `war` Veto at sign-off and ends the war. See `diplomacy__kb.md`, Negotiation Session.
- **Terms on the table** are peace terms: **Cede** a province (to one of the two Countries; it must belong to the other) and the **treaty terms** Dependency, Alliance, Confederation, Cooperation (a Sanction or Embargo is a unilateral act and never a term; a Merger is not a peace term in alpha). Each term carries a **class**, obligatory (the default) or optional.
- **Satisfaction of a side in a Peace Conference is its `peace_evaluation` of the obligatory terms on the table** (both stacks: a side's own demands count for it). The walk-out threshold and the automatic sign-off of an AI side are Diplomacy's (the approval level, lowered by a gap for the walk-out). A strong side therefore does not sign off on terms that cost it more than its capability assessment allows, and a defeated side may accept what a stronger side demands — the "unless defeat is ultimate" rule needs no extra mechanism.
- **Optional terms are accepted or refused one by one by their recipient.** An AI recipient accepts an optional term when its `peace_evaluation` of the obligatory terms plus that term still approves; a player recipient chooses which optional terms to accept when signing off (none named = all). Editing the table clears every acceptance.
- **The `war` Veto gates signing off (2026-12-03, designer).** Signing off the deal is the Government decision that ends the war, so it is gated by the `war` Veto domain of the signing Country's Government, like Propose Peace. The Veto holders judge the deal as it would stand: ending the war relieves the cells, and a province the signer cedes costs the cells of the Region it lies in. Putting and removing terms is **not** gated (a proposal decides nothing). **In a Peace Conference editing the table no longer signs the editor off**: every edit clears both sign-offs, and each side signs off explicitly. An AI side signs off only when the same gate would not block it.
- **White Peace (2026-12-03, designer).** A conference that concludes with no obligatory term and no accepted optional term is a **White Peace**: the war ends, no province changes owner, no treaty is made, and the Occupation of both sides is removed so that control of occupied provinces returns to their owners. It can be signed on an empty table. The UI names it **White Peace** with this explanation (`ui__kb.md`); it is never shown as a lack of terms. `white_peace` is a derived readout, never stored.
- **Conclusion.** When both sides have signed off, every obligatory term and every accepted optional term is installed (cessions change the province owner, treaty terms become treaties), the **Occupation of the two sides is removed and the war ends**. The session then closes. Peace terms are not put to the treaty Veto holders again (the `war` Veto at sign-off took their place). **Cession re-check (2026-12-03, built on the designer's order):** at conclusion a Cede term whose province no longer belongs to the ceding side is struck with its reason and the other terms are installed, as a failed term is in a treaty session. **(Proposed 2026-12-04)** the same check is made wherever a cession is carried out, so the one-shot Propose Peace carries out a cession only if the province still belongs to the ceding side too.
- If the war ends otherwise (the other one-shot path, annexation), the open conference closes without a mark.
- **Internal conflicts** have their own terms on the same session (Internal armed conflict — sizing and resolution, above; confirmed by the designer 2026-12-16). **Not in the alpha shape**: a Merger as a peace term. (Bloc-pair scoping and AI Countries in a treaty session are in the slice since 2026-12-17; see Diplomacy.) **AI Countries open and fill a Peace Conference** through AI — War (`ai_war__kb.md`, proposed 2026-12-04): they use the same two acts as a player, and sign off, accept optional terms and walk out through Diplomacy's automatic step.

## Rules
1. Army roster = six pools + Meteomancy/Theurgy-drawn Mages; variants are Estate/culture/tech modifiers, never new pools.
2. Fielded units are Standing Commitments (persistent, origin-traced); garrisons are recurring anonymous claims — loss accounting never shared.
3. Killed labor permanently deducts from origin cell's Army pool.
4. `charge_bonus`/`armor_mitigation`/`armor_speed_penalty` always derived at resolution, never stored.
5. Combat Envelope resolves: base × Estate modifier × terrain modifier, then trait interactions.
6. Attacker movement gated by its single route's `edge_quality`; defenders use the full network — structural, not a stat difference.
7. Formation cohesion gate checked fresh whenever battle triggers.
8. Supply upkeep is a real zero-sum draw against warehouse stock, competing directly with civilian consumption.
9. Fortress `blockade_type` always derived at read-time, never stored.
10. Province-center Fortress sits at `depth = 0.5` unconditionally; multiple settlements carry no independent stocks.
11. Battle phases resolve sequentially, state carrying forward; sub-units resolve pairwise, never pooled.
12. Cohesion persists across battles per unit, never reset to baseline.
13. Occupation is applied by War at capture; its consequences are computed/owned by Internal Politics/Administration/Diplomacy — War doesn't duplicate that state.
14. War Score is a per-engagement log of per-cell harm in existing stocks (no Loyalty stock, no persistent Faction) — never independently spendable.
15. War Exhaustion is a derived per-cell readout of war-attributable grievance; the general Question trigger can spawn a peace Question regardless of original stance/Veto status.
16. Peace conference weighs continuation-capability; WarScore is context only.
17. Gunpowder bonus is conditional on live ammunition Supply.
18. Show of Force only accrues its Military Leverage modifier while armies are stationed in a border Region adjacent to the specific target Country/Bloc and no war is ongoing between them (2026-11-10; formerly Troop Training).
19. Show of Force's Leverage modifier stacks with War Exhaustion / active-war Military Leverage penalties, never substitutes for them.
20. Fielding and Supply acquisition: market purchase (Ledger Wealth) by default; a wartime Requisition Duty is an override.
21. War harm is attributed to the enemy by default; a cell blames its own Government only when its causal role is very obviously incompetent.
22. Internal armed conflict is resolved by War; a side need not be a Country.
23. Sea lanes carry transport and supply only in alpha; no fleet combat, no naval pool.
24. Occupation garrison is soft and substitutable with Control; sizing is derived from the occupied cells' population and grievance; civil-war martial law reuses occupation's Control cost.
25. Retinue is a scalar Right; internal conflicts resolve through the same Peace Conference with Rights/Duties-vocabulary terms.
26. Army Tactics are dials, set per detachment (2026-11-10); Show of Force is derived from border deployment (not an order) and inherits Garrison/Hold's supply draw.
27. Veto-to-declare and Veto-to-continue share one stance function; the difference emerges from live state (e.g. War Exhaustion), not a separate curve.
28. Movement is blocked across an edge between two Mountain hexes unless it is a `mountain_pass` (see World Map Rule 15); supply routes obey the same edge rule.
29. A unit is `levy` or `standing`; `standing_share(cell)` is set by a political decision (Government order or cell petition), covered cells comply or resist with the actions available to them, and standing units stay origin-traced (2026-11-10).
30. Standing upkeep is paid by the origin cells, at a higher rate than levy; the Government may compensate through its spending dial; an uncompensated burden feeds `burden_share` (2026-11-10).
31. Mobilization is scoped (cell / Region / Empire); every covered cell contributes by its own Levy obligation × `involuntary_compliance` (2026-11-10).
32. The Retinue scalar scales a cell's generation of Shock Infantry, Pike Infantry, Skirmishers, Cavalry and Siege Corps — never Artillery or Meteomancy/Theurgy — and changes pool output only, never a Fairness term; the boosted output feeds `pool_share` (2026-11-10).
33. Peace Conference proposals are stacks: obligatory proposals are accepted or refused only, optional ones individually; no size limit — the recipient's capability assessment bounds what is accepted (2026-11-10).
34. A Battle Report is the derived resolution trace, rendered as one message; the player's side is exact, the enemy side follows the visibility stamp; it stores no engine state (2026-11-10).
35. A Contingent is the troops of exactly one Army pool from exactly one origin cell; it is the atom of an army, is never mixed across pools or origin cells, and is never divided (2026-11-10, revised 2026-11-11).
36. A cell's mobilized troops are its total obligation, divided across the Army pools it generates by output share; a pool contributing under 10% of that total is not deployed (the people stay in production), except Artillery, Siege Corps and Mages (2026-11-10).
37. Contingents are sorted into Vanguard, Center and Rearguard automatically by the chosen sorting template, in priority order Vanguard → Rearguard → Center; whatever does not fit goes to the next lower detachment, Center may exceed its share, and a detachment may stay under capacity. The Default template is 20% / 60% / 20% with the fill rules above (2026-11-10, revised 2026-11-11).
38. Sorting templates are player-authored, any number can exist, one is chosen whenever the player deploys or changes an army's composition, and choosing one again overrides manual reassignments; they are a technical convenience with no in-game mechanic (2026-11-11).
39. Merge needs the same owner, the same province and, for each detachment, derived positions (from `entry_side` and depth) within tolerance; the detachments are combined separately; Merge is a Commitment (2026-11-10, revised 2026-11-11).
40. Split moves whole Contingents into a new army at the same position with the parent's depths, so the two can be merged immediately; Split is a Commitment (2026-11-10).
41. Contingents can be reassigned between detachments of an army only while the two detachments' depths are within tolerance (2026-11-10).
42. Depth tolerance is derived from the troops' relative speed (terrain and obstacles post-alpha); quicker troops have a larger tolerance; Merge uses the lower `army_speed` of the two armies, Reassign the lower speed of the moved Contingent and the receiving detachment (2026-11-11).
43. Stance is set automatically per Contingent and is Balanced for now (except armies under a Battle Plan, which take the plan's stance); AI — War will change it for AI armies; tactic is set per detachment (2026-11-11).
44. Vanguard, Center and Rearguard are strategic roles (scouting/screening/foraging; fighting and sieges; supply-line protection); the Rearguard intercepts Vanguard raids on supply routes (same `screening_strength` contest as Compel), prevents encirclement and keeps broken main forces in order, and can be scattered and caught away from the main body under the same spread gate as the Vanguard (2026-11-10, revised 2026-11-11).
45. **(proposed)** Reinforcement: while a Contingent's supply path is unbroken, it regains lost strength up to `mustered_count` each turn at the cost of its origin cell's Army pool, staying in the same detachment (2026-11-11).
46. **(2026-12-03, confirmed with changes; 2026-12-04 proposed addition marked)** A Peace Conference on the Negotiation Session: one per active war between two Countries, opened ungated by either party; terms Cede, treaty terms, Demand and Sanction (no Merger; Demand and Sanction confirmed 2026-12-15), each obligatory (default) or optional; a side's satisfaction is its `peace_evaluation` of the obligatory terms on the table; optional terms are accepted one by one by their recipient; the `war` Veto domain gates signing off the deal (not opening, not editing), editing does not sign the editor off, and every edit clears both sign-offs; a conference with no obligatory and no accepted optional term concludes as a White Peace (shown as such in the UI); on conclusion the accepted terms are installed (a Cede whose province no longer belongs to the ceding side is struck), Occupation is removed and the war ends; internal conflicts use the same session with Concession and Secession terms drafted by the Government alone (confirmed by the designer 2026-12-16). **(Proposed 2026-12-04)** a cession is carried out only if the province still belongs to the ceding side, on the one-shot path as well; AI Countries open and propose in a Peace Conference through the player's own acts (`ai_war__kb.md`).
47. Armies may be placed under a Battle Plan; a manual move order comes first until completed, and the plan sets their Contingents' stance (2026-12-24).
48. A fortress on an occupied province passes its occupier and no longer its builder, unless allied or granted Military Access by the occupier (2026-12-24).
49. A fortress may cover several continuous borders (2026-12-24).

## Cross-references
- **Economics** — Army pool/envelope ground truth; Heavy Industry goods consumed at fielding; Warehousing backs Supply and equipment purchase.
- **World Map** — province-edge graph is Supply's pathing structure (distinct from trade-zone edges); `infrastructure_level` feeds `edge_quality` and Supply decay; terrain/forestation feed Combat Envelope and Fortress typing.
- **Internal Politics** — Fielding/Killed-casualties trace to `origin_cell` at `(Nation, Estate, Region)`; Occupation's Actor-cell consequences are specified once, in this file (Occupation section); Internal Politics only reads them. Requisition, benefits and attribution rules apply to wartime acquisition and war harm; a faction's armed rung is handed to War (Internal Armed Conflict). The Levy Duty, Petition Right and the Government spending dial (standing-army subsidy) are defined there; the standing-army dial reads them (2026-11-10). Reinforcement draws on the origin cell's Army pool and reaches grievance through the same Levy/casualty channels (proposed, 2026-11-11).
- **Administration** — Occupation's `martial law` Control cost and multi-origin-cell stacking Coordination cost read Administration's pools; War Exhaustion is derived from war-attributable grievance (Internal Politics), not a separate writeback.
- **Diplomacy** — military access agreements extend valid Supply-source territory; unilateral Annexation is a forced-annexation act (Sovereignty-tier CB plus per-observer overreach, `diplomacy__kb.md`); peace ratification's Occupation removal resolves at Diplomacy step 7; Show of Force (formerly Troop Training) feeds Diplomacy's Military Leverage category; the Peace Conference reuses Diplomacy's Negotiation Session (confirmed 2026-12-01; its alpha shape, confirmed 2026-12-03, is in Peace Conference above and in `diplomacy__kb.md`); Declare War / Propose Peace are War's actions even though the catalogue lists them (2026-11-10).
- **Actions** — Merge and Split are Commitments, tactics are per-detachment dials, `standing_share` is a dial (`actions__kb.md`); sorting templates are player tooling with no in-game mechanic (2026-11-11).
- **AI — War** — owns the rules that change a Contingent's stance away from Balanced for AI-controlled armies, according to its tactics and strategic war goals (`ai_war__doc.md`, stub; 2026-11-11); **and, proposed 2026-12-04, how an AI Country opens and fills a Peace Conference (`ai_war__kb.md`, Peace Conference)**.
- **Nations** — sympathy data determines occupied-population Grievance vs. liberator bonus; Statehood Pathway is the secession end state of internal armed conflict.
- **UI** — Army card, Military tab, Region/Actor-cell mobilization controls, standing-share dial, Peace Conference stack editor (the Negotiations card in the Treaties tab, with the White Peace display), occupation/siege display and the Battle Report message render this file's state and readouts (`ui__kb.md`, 2026-11-10). Army merge/split controls, the Contingent list, per-detachment tactics and the sorting-template editor are not yet reflected there.
- **Characters** — deferred hook for named-commander bonuses and captured-personnel ransom. Beyond alpha (2026-11-01).

## Status
- Roster, Technology Tier, Fielding, Garrison, Combat Envelope (incl. Armor/traits/modifiers), Army Position, Supply, Fortress/Blockade typing, Siege state, Battle resolution, Army Tactics, Occupation, War Score, War Exhaustion, Peace Conference: **settled**.
- All numeric coefficients (envelope values, terrain multipliers, decay/upkeep rates, thresholds, blockade multiplier, siege progress rate): **open, deferred pending pacing pass**.
- Citizens/Clergy combat-modifier flavors; ransom/exchange mechanic (post-alpha, Characters): **open, unresolved**. Naval fleet combat: **post-alpha**; alpha naval scope, garrison sizing and martial-law garrison softness: **settled 2026-11-02**.
- **Troop Training**: settled 2026-11-02 as a commitment; **superseded 2026-11-10 by Show of Force** (derived from border deployment; see below). Numeric decay/magnitude open (numbers pass).
- **2026-11-01 overhaul — settled**: per-cell War Score; derived War Exhaustion; market-purchase default + Requisition override for Fielding/Supply; internal armed conflict ownership; war harm attributed to the enemy by default; diversionary war handled by attribution (no special rally rule).
- **2026-11-01 — open** (resolved 2026-11-02 except numbers): Retinue Right sizing; rebel Peace Conference analogue; civil-war martial-law cost; Vanguard requisition Opinion hits; numeric coefficients (pacing).
- **2026-11-02 — settled**: alpha naval scope; soft substitutable garrison; rebel Peace Conference reuse; scalar Retinue Right; civil-war martial law; Army Tactics as dials; Vanguard requisition hits; one stance function for Veto-to-declare/-continue; war-declaration timing (validated and logged step 2, diplomatic effects step 7, hostilities from next turn's step 4). (Troop Training commitment: superseded 2026-11-10.)
- **2026-11-03 — settled**: Annexation is a forced-annexation act (Diplomacy CB + overreach); peace-ratification removal of Occupation resolves at Diplomacy step 7; fielding goods come from provincial warehouses; Occupation's consequences are specified only here.
- **2026-11-10 — designer input (settled as answered)**: levy vs. standing forces with a per-cell `standing_share` dial set as a political decision (Government order or cell petition; cells comply or resist); upkeep paid by the cells, Government may compensate; scoped Mobilization (cell / Region / Empire by each cell's own Levy obligation); Retinue scalar boosts contribution to military pools except Artillery and Meteomancy/Theurgy, pool output only (not Fairness); Peace Conference proposal stacks (obligatory = accept/refuse, optional = individually; no size cap, bounded by capability, unless defeat is ultimate); Battle Report with per-round casualties, tactic matchup highlighting and fog-of-war handling for the enemy side (exact in alpha). Vanguard/centre/rearguard: initially **no change** — superseded the same day by the army-composition input below. The Peace Conference reusing the Negotiation Session was **confirmed 2026-12-01**. **Open**: `k` and `standing_upkeep_mult` values (numbers pass); whether Siege Corps should stay in the Retinue boost list (taken literally from "except artillery/meteomancy"); how a cell's resistance to a `standing_share` order is priced beyond the existing defiance class.
- **2026-11-10 (later) — designer input (settled as answered)**: the occupation and siege readouts are **confirmed** (read-only; no occupation rule change); **Show of Force replaces Troop Training** — not a diplomatic action, no commitment, derived from armies stationed in border Regions with no war ongoing between the two Countries, feeding the Military Leverage category as a decaying modifier. Other kb files and the UI may still say "Troop Training" (see `ui__kb.md`'s Military tab and cross-references); they read "Show of Force" from now on.
- **2026-11-10/11 (army composition) — designer input (settled as answered)**: armies merge (same owner and province, derived positions within tolerance for each detachment, detachments combined separately) and split (whole Contingents, same position and parent's depths); Merge and Split are Commitments; a Contingent is the troops of one Army pool from one origin cell (wording for the designer's "individual stack") and is never divided; a cell contributes its total troops by Duties, divided across the Army pools it generates by output share (Retinue boost already inside the output), with a **10% minimum share** per Contingent — a smaller share is simply not deployed, except Artillery, Siege Corps and Mages; automatic sorting by selectable **sorting templates** (player-authored, chosen whenever deploying or changing composition; a technical convenience with no in-game mechanic; choosing again overrides manual reassignments) with the **Default** template (20% Vanguard / 60% Center / 20% Rearguard, fill rules above); excess flows Vanguard → Rearguard → Center, Center may exceed its share, a detachment may stay under capacity; Contingents can be reassigned between detachments while within tolerance; depth tolerance comes from relative speed (quicker troops → larger; terrain and obstacles post-alpha), using the lower speed of the two armies (Merge) or of the moved Contingent and receiving detachment (Reassign); lateral position is derived from `entry_side` and depth; stance is automatic per Contingent and Balanced for now (AI — War will change it for AI armies), tactic is per detachment; detachments are strategic roles, with the Rearguard intercepting Vanguard raids on supply routes through the same `screening_strength` contest as Compel, preventing encirclement and keeping broken main forces in order; the numbers for Rearguard duties, Rout ordering and `tol_base` go to the numbers pass.
  **Proposed (awaiting OK)**: the Reinforcement system (Contingents regain lost strength up to `mustered_count` each turn while their supply path is unbroken, drawing on the origin cell's Army pool; `reinforce_rate` and any goods cost per head open); Merge distance measured along the line from the entry edge through the province center, with the merged army keeping B's `entry_side` and the troop-weighted average of the derived positions. **Consequence to confirm**: a single Contingent larger than a detachment's remaining capacity goes down to the next detachment whole, so Vanguard or Rearguard can end up empty. **Not yet updated**: spec, code (`fieldUnits` still takes an explicit composition, `fight()` ignores detachments, tactics are per army, no `Balanced` stance, no reinforcement), tests, `ui__kb.md`, `ai_war__doc.md`.
- **2026-12-01 — Peace Conference on the Negotiation Session, alpha shape written down (Peace Conference rev 2, Rule 46)**: one conference per active war between two Countries; terms Cede and treaty terms (no Sanction or Merger), each obligatory (default) or optional; satisfaction = `peace_evaluation` of the obligatory terms on the table (both stacks); optional terms accepted one by one by their recipient (an AI by its evaluation with that term added, a player by naming them when signing off); conclusion installs the accepted terms, removes Occupation and ends the war; internal conflicts keep the one-shot path; the one-shot Propose Peace remains.
- **2026-12-03 — Peace Conference alpha shape, designer-confirmed with changes (Peace Conference rev 3, Rule 46)**: **confirmed as proposed**: peace terms, satisfaction on obligatory terms, optional terms accepted one by one, the one-shot path, the forms and the Negotiations card, the docs and tests. **Changed by the designer**: the `war` Veto gates **signing off** the peace deal, not opening a conference (editing is not gated and no longer signs the editor off); a **White Peace** is displayed in the UI as "White Peace" with an explanation, never as a lack of terms. **Answered**: the peace terms are a different mechanic from negotiation during peace (same session engine; Peace Conference Data Structures above and `diplomacy__kb.md`). **Built on the designer's order, to be confirmed**: a re-check at conclusion that a ceded province still belongs to the ceding side (a Cede that fails is struck, the rest installed). **Open**: concessions in the Rights/Duties vocabulary on the session; a Merger or Sanction as a peace term; bloc-pair scoping; AI Countries in a **treaty** session (a Peace Conference's AI side is `ai_war__kb.md`); the exact Veto impact weights for a cession (placeholders: relief 0.2 for ending the war, cost 0.3 × the ceded share of the Region's provinces).
- **2026-12-04 — proposed (Peace Conference rev 4, Rule 46)**: the cession re-check also guards the one-shot Propose Peace (a cession is carried out only if the province still belongs to the ceding side, on either path; struck cessions are reported, the rest goes through); the AI opens and fills a Peace Conference with the player's own acts (the designer's instruction of 2026-12-04; the rules are in `ai_war__kb.md`, proposed).
- **2026-12-12 — confirmed by the designer**: Show of Force (efficiency = troop-weighted supply), the control and siege readouts, the Occupation garrison (per province, `war.occ.control`), `standing_share`/Mobilize/Demobilize, Reinforcement and their alpha decisions. (the Armor, Retinue boost, sorting-template, standing-cost and petition decisions confirmed too). **Built, awaiting OK (proposed; no kb rule change)**: the generation rule `pool_share` / `contingent_min_share`; Reassign, Merge and Split with derived positions and depth tolerance (depths start at default values on entering a province and do not advance yet; no spread gate); Armor (dial, mitigation, speed penalty, `refitArmor`); the Retinue contribution boost (through Teaching's target profile); sorting templates with `autoSort`, `templateId` and `resortArmy` (no Merge/Split/Reassign, no depths); the standing cost paid by origin cells with the `standingSubsidy` item and the burden term in acceptance; the cell-petition route for `standing_share` (without the Question). Alpha forms are in `spec/war__spec.md`.
- **2026-12-13 — proposed (Army Position & Maneuver rev 2)**: depth dynamics (march stretches, halt regroups) and the alpha form of the spread gate. The earlier line saying depths do not advance and there is no spread gate is superseded.
- **2026-12-13 — confirmed by the designer**: the generation rule, Reassign/Merge/Split decisions, depth dynamics and the alpha spread gate. Their earlier awaiting-OK wording is superseded.
- **2026-12-13 — proposed (Army Position & Maneuver rev 3, Army Tactics rev 2)**: the alpha form of the reroute turn and of per-detachment tactics.
- **2026-12-13 — confirmed by the designer**: the alpha reroute turn and per-detachment tactics.
- **2026-12-13 — proposed (no kb rule change)**: alpha reading of `allied` territory for Supply = Confederation, Defensive, Coalition or StandingOffensive (not Guarantee or BenevolentNeutrality).
- **2026-12-13 — confirmed by the designer**: the slice-10 decisions (supply allies, melee-only matchup).
- **2026-12-13 — alpha forms added** for tactics, screening/charge/Compel/Rearguard, fortress typing, Garrison, Sally/Relief/Assault, Technology Tier, Estate/Nation modifiers, Requisition, foraging, Warehousing and access; effects and numbers delegated by the designer.
- **2026-12-13 — designer**: garrisons draw military labour from the population; the other slice-11 choices are confirmed. Stance numbers added.
- **Rev:** (tracked = every `###` under Data Structures; `Rules` as one section while it has no `###`; bootstrap 2026-11-12)
  - Data Structures > Technology Tier = 2
  - Data Structures > Army Roster = 2
  - Data Structures > Fielded Unit (Standing Commitment) = 1
  - Data Structures > Levy, Standing Army and Mobilization (2026-11-10) = 1
  - Data Structures > Retinue Right and military contribution (2026-11-10) = 1
  - Data Structures > Contingents and Army Composition (2026-11-10) = 1
  - Data Structures > Reinforcement (proposed — 2026-11-11) = 1
  - Data Structures > Garrison (Recurring Claim — distinct from field units) = 3
  - Data Structures > Combat Envelope = 2
  - Data Structures > Traits & Interactions (sparse tags) = 1
  - Data Structures > Estate / Nation Modifiers = 2
  - Data Structures > Armor = 1
  - Data Structures > Terrain Combat Modifier = 1
  - Data Structures > Army Position & Maneuver = 3
  - Data Structures > Evasion / Compel = 2
  - Data Structures > Supply = 2
  - Data Structures > Fortress / Blockade Typing (derived) = 5
  - Data Structures > Settlements = 1
  - Data Structures > Siege State = 2
  - Data Structures > Battle Resolution (sequential, state carries forward) = 1
  - Data Structures > Battle Report (resolution trace — 2026-11-10) = 1
  - Data Structures > Army Tactics = 3
  - Data Structures > Battle Plans (2026-12-24) = 3
  - Data Structures > Merge orders (2026-12-24) = 1
  - Data Structures > Internal Armed Conflict (handed off from Internal Politics — settled 2026-11-01) = 1
  - Data Structures > Show of Force (formerly Troop Training — 2026-11-10) = 1
  - Data Structures > Occupation (canonical — War-triggered, consequences owned elsewhere) = 2
  - Data Structures > Occupation garrison (soft, substitutable — settled 2026-11-02) = 1
  - Data Structures > Occupation and siege readouts (2026-11-10, confirmed — no rule change) = 1
  - Data Structures > Civil-war martial law (settled 2026-11-02) = 1
  - Data Structures > Naval scope (alpha — settled 2026-11-02) = 3
  - Data Structures > Internal armed conflict — sizing and resolution (settled 2026-11-02) = 2
  - Data Structures > War Score (computed ledger, not spendable — revised 2026-11-01) = 1
  - Data Structures > War Exhaustion (derived, per-cell — revised 2026-11-01) = 1
  - Data Structures > Peace Conference (capability assessment, not War Score arithmetic) = 7
  - Rules = 8
