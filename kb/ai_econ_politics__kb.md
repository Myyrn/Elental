# AI — Economics / Internal Politics — Knowledge Base

Which actions AI Governments use in alpha, and how they choose the economic ones.

## Data Structures

### Action use
AI Governments use the player's registered actions, with the same validation.

- **In use**: `answerAutonomy`, `claimProvince`, `constructTradeInfra`, `proposeAnswer`, `setTaxLaw` (as an answer), `persuade`, `extendDebates`, emergency powers, `fieldUnits`, `orderMove`, `mobilize`, `demobilize`, `mergeArmies`, `setStance`, `setTactic`, `declareWar`, the Peace Conference and Negotiation Session acts, `proposeTreaty`, `recognizeBloc`, `propaganda`, `foreignPropaganda`, `covertInfluence`.
- **Next: war and security**: `splitArmy`, `assault`, `sally`, `setStandingShare`, `setGarrisonPriority`, `reassignContingent`, `refitArmor`, `resortArmy`, `proposePeace`, `counterIntelligence`, `liftCovert`, `setObservationAllocation`, `setControlAllocation`.
- **Next: relations and treaties**: `improveRelations`, `acceptTerms`, `removeTerm`, `denounceTreaty`, `imposeSanction`, `grantFacilitation`.
- **Next: economy and internal politics**: `borrow`, `setSpendingDial`, `buildWarehouse`, `governmentBuy`, `governmentGrant`, `governmentSell`, `setBorderPolicy`, `setAssimilationPolicy`, `setTitularNations`, `fundIncentive`, `grantWealth`, `forgiveDebts`, `directResettlement`, `freeColonization`, `liftFreeColonization`, `liftPropaganda`, `liftExtendDebates`.
- **Not used by the AI in alpha**: `mint`, `defaultDebt`, `performRitual`, `setPlanningPosture`, `setTariff`, `placeRequisition`, `reformRightsDuties`, `structuralReform`, `setMobilityGap`, `setStandingPersuasion`, `declareConvergence`, `commissionAudit`, `forceTitularNations`, `expel`, `reorganizeRegions`, `setRegionCapital`.

## Rules

Alpha (proposed 2026-12-17). Each AI Government, once per turn:

1. **Autonomy**: answers every open demand. A Nation holding at least a quarter of the Country's people is granted; any other is refused.
2. **Reserve**: it spends on Rules 3 and 4 only while its Ledger is above a reserve.
3. **Claiming**: claims one bordering unowned province, the one that can feed the most people.
4. **Trade infrastructure**: builds in one province, the one where the most people are worst connected.

## Cross-references

- `ai_diplomacy__kb.md`, `ai_war__kb.md`: the diplomatic and war acts.
- `world_map__kb.md` Population dynamics (claiming); `nations__kb.md` (autonomy); `economics__kb.md` (Ledger, trade infrastructure).

## Status
- **Settled (designer, 2026-12-17)**: AI Governments are to use far more actions than before.
- **Proposed (awaiting OK)**: the action lists and Rules 1–4.
- **Rev:**
  - Data Structures > Action use = 1
  - Rules = 1
