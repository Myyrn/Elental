# AI — Economics / Internal Politics — Knowledge Base

Which actions AI Governments use in alpha, and how they choose the economic, security, relations and welfare ones.

## Data Structures

### Action use
AI Governments use the player's registered actions, with the same validation.

- **In use**: `answerAutonomy`, `claimProvince`, `constructTradeInfra`, `proposeAnswer`, `setTaxLaw` (as an answer), `persuade`, `extendDebates`, emergency powers, `fieldUnits`, `orderMove`, `mobilize`, `demobilize`, `mergeArmies`, `setStance`, `setTactic`, `declareWar`, the Peace Conference and Negotiation Session acts, `proposeTreaty`, `recognizeBloc`, `propaganda`, `foreignPropaganda`, `covertInfluence`, `assault`, `sally`, `setGarrisonPriority`, `setObservationAllocation`, `counterIntelligence`, `improveRelations`, `imposeSanction`, `denounceTreaty`, `liftCovert`, `governmentBuy`, `governmentGrant`, `grantWealth`, `setAssimilationPolicy`.
- **Later: war**: `splitArmy`, `setStandingShare`, `reassignContingent`, `refitArmor`, `resortArmy`, `proposePeace` (internal wars), `setControlAllocation`.
- **Later: economy and internal politics**: `borrow`, `setSpendingDial`, `buildWarehouse`, `governmentSell`, `setBorderPolicy`, `setTitularNations`, `fundIncentive`, `forgiveDebts`, `directResettlement`, `freeColonization`, `liftFreeColonization`, `liftPropaganda`, `liftExtendDebates`.
- **Not used by the AI in alpha**: `mint`, `defaultDebt`, `performRitual`, `setPlanningPosture`, `setTariff`, `placeRequisition`, `reformRightsDuties`, `structuralReform`, `setMobilityGap`, `setStandingPersuasion`, `declareConvergence`, `commissionAudit`, `forceTitularNations`, `expel`, `reorganizeRegions`, `setRegionCapital`, `grantFacilitation`, `removeTerm`.

`acceptTerms` needs no AI order: the AI signs through the Negotiation Session itself.

## Rules

Alpha. Rules 1–8 are confirmed (2026-12-17); Rules 9–14 are proposed (2026-12-17). Each AI Government, once per turn:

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

## Cross-references

- `ai_diplomacy__kb.md`, `ai_war__kb.md`: the diplomatic and war acts.
- `world_map__kb.md` Population dynamics (claiming); `nations__kb.md` (autonomy); `economics__kb.md` (Ledger, trade infrastructure).

## Status
- **Settled (designer, 2026-12-17)**: AI Governments are to use far more actions than before.
- **Confirmed (designer, 2026-12-17)**: the action lists as of rev 2 and Rules 1–8.
- **Proposed (awaiting OK)**: the changes to the lists since rev 2, and Rules 9–14.
- **Rev:**
  - Data Structures > Action use = 3
  - Rules = 3
