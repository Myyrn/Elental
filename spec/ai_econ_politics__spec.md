# AI — Economics / Internal Politics — Specification

KB: `kb/ai_econ_politics__kb.md`.

## Data Structures

### Action use
Code: `src/modules/ai/index.js` (all AI orders). `data/ruleset.json` turns the diplomacy and politics AI on (`aiDiplomacy.enabled`, `aiPolity.enabled`, set in `tools/buildRuleset.mjs`).

## Rules
Code: `src/modules/ai/aiEconomy.js` (`aiEconomyOrders`), tests `tests/ai_economy.test.js`.
Keys: `ai.econ.reserve` 500, `ai.econ.infraLevels` 5, `ai.autonomy.grantShare` 0.25 (placeholders). Claim room = `maxPopulationDensity × maxArea`; infrastructure score = `population × (100 − level)`. Every order is checked by its action's `validate` first. AI answers to Questions: `aiAnswer.js`; standing tools: `aiGovern.js`.

Rules 5–8: `src/modules/ai/aiSecurity.js` (`aiSecurityOrders`), opt-in with `aiDiplomacy.enabled`, tests `tests/ai_security.test.js`. Keys: `ai.siege.assaultRatio` 2, `ai.siege.sallyRatio` 1, `ai.econ.counterShare` 0.3 (placeholders). Sizes are head counts: army = sum of its units' `n`, garrison = `garrisonStrength × war.garrison.men`.

Rules 15–18: `ai/aiTreasury.js` (`aiTreasuryOrders`), opt-in with `aiPolity.enabled`, tests `tests/ai_treasury.test.js`. Keys: `ai.borrow.floor` 0.5 of the reserve, `ai.standing.share` 0.1 of the spare Ledger, `ai.warehouse.fill` 0.8, `ai.warehouse.amount` 100, `ai.border.war` 0.5 (placeholders; code defaults, not in the tuning file). Borrowing reads `borrowRoom` (treasury.js); the standing item is the dial entry `{ target: { kind: 'item', id: 'buy:Bread' }, floor, priority 5, surplusWeight 0 }`, replaced when it differs by a quarter; the border rule reads `atWar` and `government.borderPolicy` (default 1).

Rules 19–24: `ai/aiPolicy.js` (`aiPolicyOrders`), opt-in with `aiPolity.enabled`, tests `tests/ai_policy.test.js`. Keys (code defaults): `ai.sell.share` 0.5, `ai.titular.share` 0.25, `ai.identity.grievance` 0.5, `ai.incentive.amount` 200, `ai.incentive.share` 0.5, `ai.incentive.scarcity` 1.5, `ai.incentive.every` 5, `ai.forgive.grievance` 0.7, `ai.colonize.incentive` 1. The incentive rule reads `economy.lastMarket` of the capital's zone and the good's `extractPool` or `recipe.pool`; forgiveness reads obligations whose debtor is a cell key (Government debts are skipped); colonization reads owned provinces with `population` 0, `maxPopulationDensity × maxArea` above 0 and not Wasteland, and the Government's `freeColonization` commitment; the lift rules read `ctx.state.commitments` and `polity.debate`.

Rules 9–11: `ai/aiRelations.js`, opt-in with `aiDiplomacy.enabled`. Rules 13–14: `ai/aiWelfare.js`, opt-in with `aiPolity.enabled`. Rule 12: `supersede` in `diplomacy/treaties.js`. Tests `tests/ai_relations.test.js`. Keys: `ai.relations.every` 4, `ai.relations.step` 0.1 goodwill, `ai.relief.grievance` 0.5, `ai.relief.share` 0.25 of the spare Ledger, `ai.identity.grievance` 0.5 (placeholders).

- `ai/index.autopilotOrders(ctx, queued)`; used by `turnJob.runTurn` when the job has `autopilot` (UI Run N above 1, `EngineClient.runTurns`).

## Status
- **Implemented**: Rules 1–14 (2026-12-17), Rules 15–18 (2026-12-19), Rules 19–24 (2026-12-19).
- **Sync:**
  - Data Structures > Action use = 7 / 7
  - Rules = 6 / 6
