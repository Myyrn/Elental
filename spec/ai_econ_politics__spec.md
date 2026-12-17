# AI — Economics / Internal Politics — Specification

KB: `kb/ai_econ_politics__kb.md`.

## Data Structures

### Action use
Code: `src/modules/ai/index.js` (all AI orders). `data/ruleset.json` turns the diplomacy and politics AI on (`aiDiplomacy.enabled`, `aiPolity.enabled`, set in `tools/buildRuleset.mjs`).

## Rules
Code: `src/modules/ai/aiEconomy.js` (`aiEconomyOrders`), tests `tests/ai_economy.test.js`.
Keys: `ai.econ.reserve` 500, `ai.econ.infraLevels` 5, `ai.autonomy.grantShare` 0.25 (placeholders). Claim room = `maxPopulationDensity × maxArea`; infrastructure score = `population × (100 − level)`. Every order is checked by its action's `validate` first. AI answers to Questions: `aiAnswer.js`; standing tools: `aiGovern.js`.

Rules 5–8: `src/modules/ai/aiSecurity.js` (`aiSecurityOrders`), opt-in with `aiDiplomacy.enabled`, tests `tests/ai_security.test.js`. Keys: `ai.siege.assaultRatio` 2, `ai.siege.sallyRatio` 1, `ai.econ.counterShare` 0.3 (placeholders). Sizes are head counts: army = sum of its units' `n`, garrison = `garrisonStrength × war.garrison.men`.

## Status
- **Implemented**: Rules 1–8 (2026-12-17).
- **Sync:**
  - Data Structures > Action use = 2 / 2
  - Rules = 2 / 2
