
> test
> node --test tests/kernel.test.js tests/worldmap.test.js tests/engine.test.js tests/econ_polity.test.js tests/client.test.js tests/behaviour.test.js tests/war.test.js tests/editor.test.js tests/politics_remaining.test.js tests/internal_conflict.test.js tests/diplomacy.test.js tests/population.test.js tests/ui.test.js tests/espionage.test.js tests/ai_diplomacy.test.js tests/economics_upkeep.test.js tests/economics_zones.test.js tests/polity_queue.test.js tests/portrait.test.js tests/administration.test.js tests/worldmap_reorg.test.js tests/worldmap_migration.test.js tests/slate_colonize.test.js tests/debate.test.js tests/queue.test.js tests/handling.test.js tests/decision.test.js tests/worldgen_terrain.test.js tests/worldmap_sea.test.js tests/alpha_world.test.js tests/alpha_estates.test.js tests/emergency.test.js

[32m✔ fixture: the Questions are the tiers the tests assume [90m(2.795506ms)[39m[39m
[32m✔ slate: a fixed Coordination threshold per tier, existential first, then structural by priority; routine overhead is paid first [90m(8.428133ms)[39m[39m
[32m✔ slate: within a tier the larger gap x Weight comes first; what does not fit is left off [90m(0.661688ms)[39m[39m
[32m✔ slate: a Question that does not fit is skipped, lower ones that still fit are taken (existential crowds out, never removes) [90m(0.903601ms)[39m[39m
[32m✔ slate: Government propaganda is paid from the same Coordination pool [90m(1.836178ms)[39m[39m
[32m✔ routine tier: no slate commitment, a continuous overhead per Question; when Coordination runs short the lowest priority drop out of standing administration [90m(1.414952ms)[39m[39m
[32m✔ step6 is deterministic and writes only attention and standing [90m(0.838591ms)[39m[39m
[32m✔ through a real turn the slate is written at step 6 for the next turn [90m(12.549648ms)[39m[39m
[32m✔ posture: the player is treated exactly like any other Country [90m(1.757847ms)[39m[39m
[32m✔ posture: hysteresis keeps the current Posture just under a boundary, a fresh one does not [90m(0.2835ms)[39m[39m
[32m✔ campaign: switching type needs a margin, so small value changes do not flip it [90m(1.168194ms)[39m[39m
[32m✔ campaign: a new CB bypasses the margin [90m(0.349369ms)[39m[39m
[32m✔ campaign: Strike needs a usable CB and finishes with a goal proportionate to its tier [90m(2.013662ms)[39m[39m
[32m✔ candidates: roles whose ActionType is not registered are skipped [90m(0.692219ms)[39m[39m
[32m✔ selection: binary thresholds, a candidate is funded fully or skipped, never partially [90m(0.521061ms)[39m[39m
[32m✔ false flag: a self-targeted one is priced when allowed and dropped when Diplomacy refuses it [90m(0.720521ms)[39m[39m
[32m✔ false flag: a frame is offered only inside the detection window [90m(0.639443ms)[39m[39m
[32m✔ negotiation: accept, silence or reject by posture toward the proposer [90m(1.095257ms)[39m[39m
[32m✔ agent: deterministic, does not mutate state, and persists only through the cache [90m(8.732265ms)[39m[39m
[32m✔ Yuku: the Yukan have Overlords 2%, Slaves 80%, Free people 18% (the nobility, peasants and burghers Estates), no clergy; the labels say so [90m(2.53623ms)[39m[39m
[32m✔ the other Nations keep the global four Estates (4 / 4 / 6 / 86); Retlaytiland's Nation is Retlaytilanian [90m(1.953382ms)[39m[39m
[32m✔ the assembled package is the five-Country world: 500 provinces (every hex), five Countries each with its titular Nation, water unowned and empty [90m(4.103651ms)[39m[39m
[32m✔ the package validates against the shared ruleset without errors (schemas, referential, world, presence, cell sums vs the derived Regions) [90m(42.515123ms)[39m[39m
[32m✔ people: presence sums to the province population, Wasteland is empty, Settled/Frontier follow ownership, the anchors cap the population, cells hold all the Region's Nations [90m(3.836574ms)[39m[39m
[32m✔ edges: rivers and passes join adjacent land hexes, passes touch a Mountain, no river on a Mountain-Mountain edge, sea lanes join coastal provinces; passes keep every landmass connected [90m(7.839648ms)[39m[39m
[32m✔ a solid mountain range: Kruskal passes keep the landmass connected; fortresses only on passes at a border and river crossings between owners [90m(222.681484ms)[39m[39m
[32m✔ deterministic per seed; a different seed gives a different world; the checked loop returns a passing seed (or says it failed) [90m(411.144223ms)[39m[39m
[31m✖ the alpha package plays: the engine starts on the 500-province world and resolves 2 turns (population-scale smoke; a failure here is the first headless finding, not a worldgen bug by itself) [90m(17.22844ms)[39m[39m
