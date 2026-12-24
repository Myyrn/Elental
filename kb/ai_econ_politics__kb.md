# AI — Economics / Internal Politics — Knowledge Base

Which actions AI Governments use in alpha, and how they choose the economic, security, relations and welfare ones.

## Data Structures

### Action use
AI Governments use the player's registered actions, with the same validation.

- **In use**: `answerAutonomy`, `claimProvince`, `constructTradeInfra`, `proposeAnswer`, `setTaxLaw` (as an answer), `persuade`, `extendDebates`, emergency powers, `fieldUnits`, `orderMove`, `splitArmy`, `resortArmy`, `mobilize`, `demobilize`, `mergeArmies`, `setStance`, `setTactic`, `declareWar`, the Peace Conference and Negotiation Session acts, `proposeTreaty`, `recognizeBloc`, `propaganda`, `foreignPropaganda`, `covertInfluence`, `assault`, `sally`, `setGarrisonPriority`, `setObservationAllocation`, `counterIntelligence`, `setStandingShare`, `refitArmor`, `proposePeace` (internal wars), `improveRelations`, `imposeSanction`, `denounceTreaty`, `liftCovert`, `governmentBuy`, `governmentGrant`, `borrow`, `setSpendingDial`, `buildWarehouse`, `setBorderPolicy`, `governmentSell`, `setTitularNations`, `fundIncentive`, `forgiveDebts`, `freeColonization`, `liftFreeColonization`, `liftExtendDebates`, `grantWealth`, `setAssimilationPolicy`.
- **Later: war**: `reassignContingent` (single Contingent moves: the AI has no trigger for them), `setControlAllocation` (an administrative dial, not an army act).
- **Later: economy and internal politics**: `directResettlement` (a forced move costs Opinion with no need the AI can state), `liftPropaganda` (the AI never starts propaganda, so it has nothing to lift).
- **Not used by the AI in alpha**: `mint`, `defaultDebt`, `performRitual`, `setPlanningPosture`, `setPriceBand`, `setSubsidy`, `setTariff`, `placeRequisition`, `reformRightsDuties`, `structuralReform`, `setMobilityGap`, `setStandingPersuasion`, `declareConvergence`, `commissionAudit`, `forceTitularNations`, `expel`, `reorganizeRegions`, `setRegionCapital`, `grantFacilitation`, `removeTerm`.

`acceptTerms` needs no AI order: the AI signs through the Negotiation Session itself.

## Rules

Alpha. Rules 1–14 are confirmed (2026-12-17), Rules 15–18 (2026-12-19); Rules 19–24 (2026-12-19). Each AI Government, once per turn:

1. **Autonomy**: answers every open demand. A Nation holding at least a quarter of the Country's people is granted; any other is refused.
2. **Reserve**: it spends on Rules 3 and 4 only while its Ledger is above a reserve.
3. **Claiming**: claims one bordering unowned province, the one that can feed the most people.
4. **Trade infrastructure**: builds in one province, the one where the most people are worst connected.
5. **Sieges**: storms a garrison it outnumbers at least two to one; sallies when the garrison is at least as large as the besiegers.
6. **Front**: at war, gives full garrison priority to Regions bordering the enemy.
7. **Observation**: a Government with no allocation spreads it over the whole Country.
8. **Counter-intelligence**: keeps one standing guard on its most populous Region, with part of its free Espionage labour.
9. **Enemies**: denounces alliances and cooperation with a Country it is at war with, and embargoes its trade.
10. **Allies**: withdraws its own covert operations against an ally.
11. **Courting**: every few turns, spends a small sum on goodwill with the Country that thinks least of it, among those it is neither fighting nor allied with.
12. **Treaty offers**: see `diplomacy__kb.md`, one alliance per pair.
13. **Hunger**: every hungry Region gets one turn's subsistence goods from the store, which is refilled from the Region's market with part of the spare Ledger; where neither can be done, the Region gets money.
14. **Identity unrest**: accommodates one aggrieved non-titular Nation.
15. **Borrowing** (2026-12-19): when upkeep went unmet last turn or the Ledger is under half the reserve, it borrows up to the reserve, within the borrowing ceiling.
16. **Standing spending** (2026-12-19): keeps one standing `buy:<food>` item in its spending dial, sized to a tenth of the spare Ledger (the store that Rule 13 draws on); with no spare money the item is dropped. Other dial entries are kept.
17. **Warehouses** (2026-12-19): while there is spare money, builds capacity in the owned province whose stores are fullest (at least 80%), weighted by its people.
18. **Border policy** (2026-12-19): half-open (0.5) while at war with anyone, fully open otherwise.
19. **Selling stock** (confirmed 2026-12-19): with the Ledger under the reserve, sells half of its most valuable inventory good (not food, which is for Rule 13, nor the money metal) in its capital's market.
20. **Titular Nations** (confirmed 2026-12-19): a non-titular Nation with at least a quarter of the Country's people and mean identity grievance above 0.5 is added to the titular set (the existing ones stay).
21. **Incentive** (confirmed 2026-12-19): every fifth turn, with spare money (the sum at most half of it), the scarcest good of the capital's market (price at least 1.5 × base) gets an incentive of 200 for its pool toward the Country's most populous Nation.
22. **Debt forgiveness** (confirmed 2026-12-19): the most populous Region whose people owe debts and whose subsistence grievance is above 0.7 has them forgiven.
23. **Free colonization** (confirmed 2026-12-19): with unsettled land of its own that has room for people and a positive spare Ledger, it commits to free colonization (incentive 1 per settler) and lifts it once no such land is left.
24. **Lifting extensions** (confirmed 2026-12-19): lifts its own debate extension once the question is decided, expired or gone.

### Running the player's Country (2026-12-24)
When several turns are run at once, the AI governs the player's Country so it is not idle. Proposed limits: it never declares war, makes peace, annexes, takes diplomatic acts or disbands levies; it skips any kind of act the player has queued and any army under a plan, a merge order or a manual move. A single End Turn stays entirely the player's.

## Cross-references

- `ai_diplomacy__kb.md`, `ai_war__kb.md`: the diplomatic and war acts.
- `world_map__kb.md` Population dynamics (claiming); `nations__kb.md` (autonomy); `economics__kb.md` (Ledger, trade infrastructure).

## Status
- **Settled (designer, 2026-12-17)**: AI Governments are to use far more actions than before.
- **Confirmed (designer, 2026-12-17)**: the action lists and Rules 1–14.
- **Confirmed (designer, 2026-12-19)**: Rules 15–24 (borrowing, standing spending, warehouses, border policy, selling stock, titular Nations, incentive, debt forgiveness, free colonization, lifting extensions). Still later: `directResettlement`, `liftPropaganda`.
- **Rev:**
  - Data Structures > Action use = 7
  - Rules > Running the player's Country (2026-12-24) = 1
  - Rules = 6
