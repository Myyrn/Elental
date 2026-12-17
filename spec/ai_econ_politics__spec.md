# AI — Economics / Internal Politics — Specification

KB: `kb/ai_econ_politics__kb.md`.

## Data Structures

### Action use
Code: `src/modules/ai/index.js` (all AI orders). `data/ruleset.json` turns the diplomacy and politics AI on (`aiDiplomacy.enabled`, `aiPolity.enabled`, set in `tools/buildRuleset.mjs`).

## Rules
Code: `src/modules/ai/aiEconomy.js` (`aiEconomyOrders`), tests `tests/ai_economy.test.js`.
Keys: `ai.econ.reserve` 500, `ai.econ.infraLevels` 5, `ai.autonomy.grantShare` 0.25 (placeholders). Claim room = `maxPopulationDensity × maxArea`; infrastructure score = `population × (100 − level)`. Every order is checked by its action's `validate` first. AI answers to Questions: `aiAnswer.js`; standing tools: `aiGovern.js`.

## Status
- **Implemented**: Rules 1–4 (2026-12-17).
- **Sync:**
  - Data Structures > Action use = 1 / 1
  - Rules = 1 / 1
