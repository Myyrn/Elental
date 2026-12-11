
> test
> node --test tests/kernel.test.js tests/worldmap.test.js tests/engine.test.js tests/econ_polity.test.js tests/client.test.js tests/behaviour.test.js tests/war.test.js tests/editor.test.js tests/politics_remaining.test.js tests/internal_conflict.test.js tests/diplomacy.test.js tests/population.test.js tests/ui.test.js tests/espionage.test.js tests/ai_diplomacy.test.js tests/economics_upkeep.test.js tests/economics_zones.test.js tests/polity_queue.test.js tests/portrait.test.js tests/administration.test.js tests/worldmap_reorg.test.js tests/worldmap_migration.test.js tests/slate_colonize.test.js tests/debate.test.js tests/queue.test.js tests/handling.test.js tests/decision.test.js tests/worldgen_terrain.test.js tests/worldmap_sea.test.js tests/alpha_world.test.js tests/alpha_estates.test.js tests/emergency.test.js tests/countries.test.js tests/emergency_ui.test.js tests/merger.test.js tests/economics_gov.test.js tests/merger_debts.test.js tests/forms_gov.test.js tests/negotiation.test.js tests/negotiation_ui.test.js tests/peace_conference.test.js tests/ai_peace.test.js tests/enact_peace.test.js tests/default_debt.test.js tests/default_cb.test.js tests/govcard_debts.test.js tests/nations.test.js tests/ai_answer.test.js

[32m✔ fixture: the Questions are the tiers the tests assume [90m(2.855654ms)[39m[39m
[32m✔ slate: a fixed Coordination threshold per tier, existential first, then structural by priority; routine overhead is paid first [90m(8.845728ms)[39m[39m
[32m✔ slate: within a tier the larger gap x Weight comes first; what does not fit is left off [90m(0.750641ms)[39m[39m
[32m✔ slate: a Question that does not fit is skipped, lower ones that still fit are taken (existential crowds out, never removes) [90m(0.963925ms)[39m[39m
[32m✔ slate: Government propaganda is paid from the same Coordination pool [90m(1.818761ms)[39m[39m
[32m✔ routine tier: no slate commitment, a continuous overhead per Question; when Coordination runs short the lowest priority drop out of standing administration [90m(1.549181ms)[39m[39m
[32m✔ step6 is deterministic and writes only attention and standing [90m(0.85064ms)[39m[39m
[32m✔ through a real turn the slate is written at step 6 for the next turn [90m(12.870462ms)[39m[39m
[32m✔ a debated material Question of an AI Country gets one tax-cut answer, scoped to the cell that raised it, by the ordinary proposeAnswer order [90m(10.227306ms)[39m[39m
[32m✔ no AI answer: the module is off, the Country is a player, the debate is closed, or there is nothing to cut [90m(5.075707ms)[39m[39m
[32m✔ the answer goes through the same vote as a player's: holders who gain from the cut carry it at step 6 [90m(6.97367ms)[39m[39m
[32m✔ posture: the player is treated exactly like any other Country [90m(1.777437ms)[39m[39m
[32m✔ posture: hysteresis keeps the current Posture just under a boundary, a fresh one does not [90m(0.374434ms)[39m[39m
[32m✔ campaign: switching type needs a margin, so small value changes do not flip it [90m(1.162249ms)[39m[39m
[32m✔ campaign: a new CB bypasses the margin [90m(0.322068ms)[39m[39m
[32m✔ campaign: Strike needs a usable CB and finishes with a goal proportionate to its tier [90m(2.102252ms)[39m[39m
[32m✔ candidates: roles whose ActionType is not registered are skipped [90m(0.729085ms)[39m[39m
[32m✔ selection: binary thresholds, a candidate is funded fully or skipped, never partially [90m(0.783744ms)[39m[39m
[32m✔ false flag: a self-targeted one is priced when allowed and dropped when Diplomacy refuses it [90m(0.69797ms)[39m[39m
[32m✔ false flag: a frame is offered only inside the detection window [90m(0.689667ms)[39m[39m
[32m✔ negotiation: accept, silence or reject by posture toward the proposer [90m(0.538883ms)[39m[39m
[32m✔ agent: deterministic, does not mutate state, and persists only through the cache [90m(8.379017ms)[39m[39m
[32m✔ a weary AI opens a Peace Conference for its war (it would sign a white peace as things stand) [90m(2.041006ms)[39m[39m
[32m✔ an AI that is neither weary nor holds provinces the enemy would give up opens nothing [90m(0.51188ms)[39m[39m
[32m✔ a winning AI opens when the enemy would sign at least one cession of an occupied province [90m(0.360721ms)[39m[39m
[32m✔ demands: the most populous occupied provinces first (ties by id); the largest set the enemy would still sign; a province that does not fit is skipped and later ones are still tried [90m(0.396415ms)[39m[39m
[32m✔ in an open conference the AI proposes its demands as obligatory Cede terms, once, the turn after the session exists [90m(1.192115ms)[39m[39m
[32m✔ a weary AI with nothing to demand proposes nothing (a white peace); a conference opened by the player is proposed in too [90m(0.450643ms)[39m[39m
[32m✔ the cooldown: no new conference within ai.peace.cooldown turns of a withdrawn one for the same war [90m(0.36435ms)[39m[39m
[32m✔ no orders for a war that is ended, internal or between Countries none of which is an AI [90m(0.167544ms)[39m[39m
[32m✔ two opens planned in one turn make one session (step-2 guard); the same for a treaty session [90m(0.415853ms)[39m[39m
[32m✔ end to end: the AI opens, proposes the turn after, signs off at step 7; the player accepts and the war ends with the ceded provinces [90m(1.50321ms)[39m[39m
[32m✔ Yuku: the Yukan have Overlords 2%, Slaves 80%, Free people 18% (the nobility, peasants and burghers Estates), no clergy; the labels say so [90m(2.634917ms)[39m[39m
[32m✔ the other Nations keep the global four Estates (4 / 4 / 6 / 86); Retlaytiland's Nation is Retlaytilanian [90m(1.339996ms)[39m[39m
[32m✔ the assembled package is the five-Country world: 500 provinces (every hex), five Countries each with its titular Nation, water unowned and empty [90m(4.588381ms)[39m[39m
[32m✔ the package validates against the shared ruleset without errors (schemas, referential, world, presence, cell sums vs the derived Regions) [90m(59.732894ms)[39m[39m
[32m✔ people: presence sums to the province population, Wasteland is empty, Settled/Frontier follow ownership, the anchors cap the population, cells hold all the Region's Nations [90m(1.789067ms)[39m[39m
[32m✔ edges: rivers and passes join adjacent land hexes, passes touch a Mountain, no river on a Mountain-Mountain edge, sea lanes join coastal provinces; passes keep every landmass connected [90m(3.276043ms)[39m[39m
[32m✔ a solid mountain range: Kruskal passes keep the landmass connected; fortresses only on passes at a border and river crossings between owners [90m(142.62159ms)[39m[39m
[32m✔ deterministic per seed; a different seed gives a different world; the checked loop returns a passing seed (or says it failed) [90m(458.635108ms)[39m[39m
[32m✔ the alpha package plays: the engine starts on the 500-province world and resolves 2 turns (population-scale smoke; a failure here is the first headless finding, not a worldgen bug by itself) [90m(3654.855699ms)[39m[39m
[32m✔ gating: a Veto holder refuses a costly law; forcing it through registers entitlement loss that decays [90m(2467.049823ms)[39m[39m
[32m✔ gating: no covering Right means the action simply executes; a relief (tax cut) is approved [90m(763.359737ms)[39m[39m
[32m✔ cell actions: below the rung nothing is available; at rung 2 an angry, uncoerced cell refuses tax; Control suppresses it [90m(95.587091ms)[39m[39m
[32m✔ taxRefusal reduces delivered tax; hoarding withholds goods and releases them when it stops [90m(2718.482752ms)[39m[39m
[32m✔ buildTradeInfra: rich cells invest unprompted; infrastructure decays without upkeep [90m(616.791857ms)[39m[39m
[32m✔ factions are derived per issue from live Questions and carry Weight-aggregated momentum [90m(179.025621ms)[39m[39m
[32m✔ long run (40 turns) with acting cells keeps invariants and stays deterministic [90m(61444.032485ms)[39m[39m
[32m✔ demo package loads: 140 provinces (every hex, water included), sea/lake hexes are unowned Sea provinces, regions 6-12 hexes, cells reference real regions [90m(66.863523ms)[39m[39m
[32m✔ real Action pipeline: setTaxLaw changes the law, placeRequisition fills Government inventory, bad order is rejected not thrown [90m(3141.052533ms)[39m[39m
[32m✔ 20 turns: invariants hold (Wealth >= 0, Ledger >= 0, grievance/satisfaction in [0,1], population within the 1%-per-turn growth bound) [90m(14224.89264ms)[39m[39m
[32m✔ determinism: two runs of the same scenario give identical state [90m(6467.600645ms)[39m[39m
[32m✔ Sympathy: titular there + the share of the Nation living there (+ decaying standing modifiers when present); nationShare reads presence counts [90m(1.289175ms)[39m[39m
[32m✔ Foreign Standing: Sympathy + an alignment term that rewards a match with the other Country's public record and punishes the opposite pole [90m(0.740049ms)[39m[39m
[32m✔ opinion(A, B): Weight-weighted Foreign Standing of A's cells + the amalgam/Portrait alignment + Improve-Relations modifiers; directional; 0 for a === b [90m(0.730344ms)[39m[39m
[32m✔ Dependency satisfaction: null without an active treaty of the pair; else standing + material (depBenefit - axisBurden per ceded axis) + rival offers (0) [90m(0.304995ms)[39m[39m
[32m✔ territory, population, capital, isEmpty and relationState are derived from provinces, cells, claims and wars [90m(1.135948ms)[39m[39m
[32m✔ Government readout: the Weight share holding Council or a Veto is institutional, the rest personalistic; the Control share is shown, not folded in [90m(0.423085ms)[39m[39m
[32m✔ registered on the real engine: ctx.derive.countries reads the fixtures' provinces, cells, titular set and Weights [90m(1.970096ms)[39m[39m
[32m✔ an expired debate leaves a minor decaying Fairness modifier ONCE on every cell of the faction that raised the Question, then the usual mechanics continue [90m(5.812782ms)[39m[39m
[32m✔ a Question that was never taken up has no debate to expire: no modifier [90m(0.889933ms)[39m[39m
[32m✔ extendDebates: validate needs a Government order for a live Question of your Country that is being debated; one extension per Question; liftExtendDebates needs your own [90m(2.177345ms)[39m[39m
[32m✔ extendDebates: the freeze goes on, and the same share of Control and Coordination is taken: s0 x k^2, growing each turn beyond the natural timespan; lifting it ends the debate (expired) [90m(1.396862ms)[39m[39m
[32m✔ extendDebates lapses when the share can no longer be paid; several extensions add up, capped at 1 [90m(1.255606ms)[39m[39m
[32m✔ step 5 drops the debate record and the extension of a Question that is no longer live (resolved or faded: no modifier) [90m(2.057162ms)[39m[39m
[32m✔ proposeAnswer: a Government order on a Question that is debated in an assembly; one answer per debate, replaceable; not Persuasion; the act must be valid [90m(6.248432ms)[39m[39m
[32m✔ two thirds of the voting Weight decide a debate; half does not; the act is queued as an answer and the debate ends RESOLVED (freeze over, no modifier, slot freed, extension dropped) [90m(11.050861ms)[39m[39m
[32m✔ nothing may gate it: a covering Veto holder who refuses blocks the decision even above the bar; one who approves does not [90m(1.399815ms)[39m[39m
[32m✔ with no voters the Government answers alone: the act is adopted at once if nothing gates it [90m(0.824514ms)[39m[39m
[32m✔ an adopted answer runs as an ordinary Government action at the NEXT step 2 and the queue of answers is emptied [90m(12.210686ms)[39m[39m
[32m✔ the entitlement size measure is the act's impact: loss = cost, gain = relief; a Right as a concession = concession.rightK × the mean gain over the faction, loss not subtracted [90m(0.722736ms)[39m[39m
[32m✔ a Right granted during a debate counts as a concession (module hook before the act applies); Persuasion and acts outside a debate do not; a comparable concession leaves no expiry modifier [90m(1.158072ms)[39m[39m
[32m✔ the proposeAnswer form builds an order; the Action type is registered; both new tuning keys exist [90m(0.412632ms)[39m[39m
[32m✔ a foreign creditor's Country is granted a Rights-tier Restitution CB against the defaulting Government's Country [90m(1.668887ms)[39m[39m
[32m✔ a domestic creditor gets the hits but no CB [90m(0.258984ms)[39m[39m
[32m✔ a cell debtor of another Country also opens the CB; an unknown or missing party and an absent Diplomacy service do not [90m(0.391556ms)[39m[39m
[32m✔ every default of one turn grants its own CB (magnitudes accumulate on the one record inside Diplomacy) [90m(0.267469ms)[39m[39m
[32m✔ repudiating all of a Government's debts removes only its own records and queues the same hits as an automatic default [90m(2.390418ms)[39m[39m
[32m✔ a creditor can be named: only the records owed to that cell go [90m(0.286063ms)[39m[39m
[32m✔ the action: a Government act, a known creditor, something to repudiate; it applies the repudiation [90m(0.590106ms)[39m[39m
[32m✔ state shape: no stored aggregate of Leverage; the four categories are readouts, scope = a Country or an alliance bloc [90m(294.212072ms)[39m[39m
[32m✔ Reputational Leverage: decaying per-(observer, subject) stack, separate from everything else; an active Alliance adds a standing bonus as a readout [90m(30.134517ms)[39m[39m
[32m✔ proposals: an AI recipient decides at once; a player recipient answers; Dependency burdens are refused; identical pending proposals are rejected [90m(3474.663633ms)[39m[39m
[32m✔ ratification consults the treaty Veto holders like any gated act: a cell holding Veto.treaty can refuse what the Government accepts [90m(1340.364051ms)[39m[39m
[32m✔ CBs: state-based while the fact holds (occupation, no timer); structural derived (claims, nationalism, militaristic); event-based decay and persistence scales with tier [90m(47.294418ms)[39m[39m
[32m✔ Sanctions: ad hoc ones give the target a Grievance CB, great-power-backed ones do not; stripsCB removes external recognition of the target's CBs [90m(1873.721145ms)[39m[39m
[32m✔ overreach is judged against the goals claimed and applied PER OBSERVER, scaled by closeness to the victim — never global [90m(1272.704676ms)[39m[39m
[32m✔ war chain = treaty-graph propagation: Guarantee and Defensive defend, StandingOffensive/Coalition follow the attacker, Defensive needs a recognised cause, treaties forbid wars between partners [90m(3231.6887ms)[39m[39m
[32m✔ denouncing a treaty is a broken promise: reputation loss with the other party, an event-based CB held by the wronged party; lifting a Sanction is no breach [90m(1812.631725ms)[39m[39m
[32m✔ axis hooks: MilitaryCap bounds fielding, ResourceExportBan/TradeAccess zero the edge, DomainVeto is a foreign Veto that cannot be forced, ForeignPolicy needs the grantee's consent [90m(4487.755598ms)[39m[39m
[32m✔ recognition route: rebels take it (independence goal / refused), a foreign Government recognises, backing secession is CB-generating against the parent, a Guarantee pulls the guarantor into the war [90m(9593.700898ms)[39m[39m
[32m✔ recognition is only open to rebels who took the route (a concession-seeking bloc is not recognisable until refused); AI kin-states recognise and guarantee on their own [90m(4482.574814ms)[39m[39m
[32m✔ FacilitationGrant: a real zero-sum transfer of a good from the grantor's warehouse to a bloc's held province [90m(1444.688274ms)[39m[39m
[32m✔ demo run: diplomacy orders mid-run keep the world consistent and deterministic [90m(20055.873856ms)[39m[39m
[32m✔ turn runs end-to-end; deterministic and pure [90m(18.045543ms)[39m[39m
[32m✔ production: extraction scales with labour (diminishing) and Wasteland yields nothing [90m(18.650265ms)[39m[39m
[32m✔ cascade: well supplied cells are fully satisfied; goods are conserved (no creation by buying) [90m(2.428145ms)[39m[39m
[32m✔ cascade is tier-first under a cash limit: subsistence is bought before comfort [90m(1.955349ms)[39m[39m
[32m✔ taxation: delivered = claimed x involuntary compliance; Wealth never negative [90m(3.716998ms)[39m[39m
[32m✔ Ledger: spending dial vs start-of-turn balance; never negative; unmet upkeep fraction [90m(2.03961ms)[39m[39m
[32m✔ requisition: delivered scaled by involuntary compliance, goods land in Government inventory [90m(2.983955ms)[39m[39m
[32m✔ polity: shortage accumulates existential grievance fast, then Question + momentum + rung; recovery decays slowly [90m(13.327268ms)[39m[39m
[32m✔ polity: Question exists iff grievance > compliance (independent of slate) [90m(0.67179ms)[39m[39m
[32m✔ credit: shortfall cells borrow from cash-rich cells via explicit obligation records (no anonymous debts) [90m(2.342482ms)[39m[39m
[32m✔ all four are registered as ungated, public Government events [90m(1.508242ms)[39m[39m
[32m✔ governmentSell: goods leave the inventory for the province warehouse, the last derived price goes to the Ledger; only what fits is sold; the fallback price is base × price level [90m(0.583544ms)[39m[39m
[32m✔ governmentSell: refused for a foreign province, too much, an unknown good, a cell actor [90m(0.18833ms)[39m[39m
[32m✔ governmentGrant: shared by population among the Country's covered cells into `provision`; a decaying Opinion modifier sized like a loss share; no Ledger flow; foreign cells untouched [90m(0.673579ms)[39m[39m
[32m✔ governmentGrant: refused without a scope, without stock, or with a scope that covers nobody [90m(0.215866ms)[39m[39m
[32m✔ inKind: takes granted goods over the alternatives in order, never more than the need, and leaves the rest [90m(0.234906ms)[39m[39m
[32m✔ mint: face = q × base / fineness goes to the Ledger and the coinage supply, the metal leaves the inventory; the issuer record is the face-weighted fineness; debasement raises the face [90m(0.368886ms)[39m[39m
[32m✔ mint: refused for no metal, fineness outside (0, 1], a non-positive quantity [90m(0.168891ms)[39m[39m
[32m✔ borrow: records this turn's request (replacing an earlier one); refused for a non-positive amount or a cell actor [90m(0.324397ms)[39m[39m
[32m✔ produceCCO: no committed units gives nothing [90m(2.429577ms)[39m[39m
[32m✔ produceCCO is linear in committed units (kb rev 2: no division by total units) [90m(1.151226ms)[39m[39m
[32m✔ produceCCO: poolUnmet[pool] = 0.5 halves that pool only [90m(0.35372ms)[39m[39m
[32m✔ Allocation Dial rows carry the entry pool tag [90m(0.487791ms)[39m[39m
[32m✔ poolUnmetFrom: only mandatory tagged rows, grants over floors per pool, met pools absent [90m(0.285284ms)[39m[39m
[32m✔ ledger: poolUnmet written per pool from tagged mandatory rows; replaced every turn; degrades produceCCO next turn [90m(17.986058ms)[39m[39m
[32m✔ ledger: no tagged rows leaves poolUnmet empty [90m(2.976044ms)[39m[39m
[32m✔ zones: an unrestricted border does not split a zone (zones are not bounded by Country borders) [90m(5.157101ms)[39m[39m
[32m✔ zones: a single-owner world is unchanged [90m(0.643726ms)[39m[39m
[32m✔ zones: an embargo or a ban on every good closes the border and splits the zone [90m(1.854173ms)[39m[39m
[32m✔ zones: partial restriction scales the pull but does not split above the floor [90m(0.481436ms)[39m[39m
[32m✔ zones: below zone.openFloor (0.1) a border counts as closed; above it, open [90m(0.921375ms)[39m[39m
[32m✔ zones: unowned land or water never pulls across an owner boundary [90m(0.422898ms)[39m[39m
[32m✔ zoneEdges: a split gives one edge between the two hubs; a merged zone has none [90m(0.567491ms)[39m[39m
[32m✔ borderOpenness: 1 unrestricted / same owner / unowned; 0 under embargo [90m(1.279266ms)[39m[39m
[32m✔ ownerTradeFactor agrees with treaties.tradeFactor for every good, in both directions [90m(1.857597ms)[39m[39m
[32m✔ the demo package validates without errors; the numbers-pass worklist lists placeholders [90m(47.925651ms)[39m[39m
[32m✔ patch engine: apply then inverse restores the documents exactly (objects and arrays) [90m(7.170713ms)[39m[39m
[32m✔ store: terrain painting clamps forestation, marks provinces manual, undo/redo, and a brush stroke (mergeKey) is ONE undo step [90m(186.082705ms)[39m[39m
[32m✔ validators catch broken data with a jump-to path [90m(265.219202ms)[39m[39m
[32m✔ setSurface to sea turns the province into an unowned, empty Sea province (every hex stays a province): presence, warehouse and river/pass edges go; the cell sums then need reseeding [90m(90.479743ms)[39m[39m
[32m✔ setSurface: sea <-> lake only changes waterBody; back to land makes a fresh Claimed/Frontier province [90m(69.402844ms)[39m[39m
[32m✔ generators: seedCells satisfies the sum constraints; derivedWaterSource follows the precedence (river first); normalisePresence fixes sums [90m(110.002734ms)[39m[39m
[32m✔ editor -> game round trip: a blank scenario from the template is valid, can be edited, saved, bundled, loaded and played headless [90m(898.970285ms)[39m[39m
[32m✔ declare: a Government order, magnitude in (0, max], known needs; declaring again replaces; lifting removes [90m(2.805596ms)[39m[39m
[32m✔ Control up, Coordination and Observation down: the supplies are multiplied by (1 + m), (1 - m coordK) and (1 - m obsK) [90m(0.563707ms)[39m[39m
[32m✔ the cost of a turn is magnitude x (1 - acceptance) as a Fairness modifier on every cell; in a live crisis the same powers cost less than in calm [90m(2.293094ms)[39m[39m
[32m✔ no duration term: the same circumstances cost the same on turn 0 and on turn 5 (the only time dependence is the decay of modifiers already applied) [90m(0.847398ms)[39m[39m
[32m✔ step 6 charges the Country's cells before the slate; the readout shows the multipliers, the mean acceptance and the cost per turn; a Country without the powers pays nothing [90m(9.546683ms)[39m[39m
[32m✔ forms: declareEmergencyPowers builds {magnitude, addresses?}, refuses a magnitude of 0; liftEmergencyPowers has no parameters; both sit in Apparatus [90m(1.862957ms)[39m[39m
[32m✔ the slate query carries the Emergency Powers readout: inactive, then active after a declaration, then inactive after the lift; plain JSON, State untouched by the query [90m(1444.685048ms)[39m[39m
[32m✔ a cession whose province still belongs to the ceding side is carried out; the war ends and the Occupation of both sides is removed [90m(1.583918ms)[39m[39m
[32m✔ a cession whose province no longer belongs to the ceding side is struck and reported; the others still go through and the war still ends [90m(0.248917ms)[39m[39m
[32m✔ a cession without `from` is not checked (older callers); an empty peace changes nothing but the war [90m(0.266224ms)[39m[39m
[32m✔ resolveTurn is pure and deterministic; steps run in order; RNG only advances state [90m(3.369345ms)[39m[39m
[32m✔ gating: refusal blocks; forceThroughControl executes and registers entitlement loss [90m(0.745265ms)[39m[39m
[32m✔ scheduler: war declaration resolves at step 7 now and hostilities at step 4 next turn [90m(0.464794ms)[39m[39m
[32m✔ registry rejects threshold-bound types without targetScale [90m(0.285335ms)[39m[39m
[32m✔ the demo now carries Espionage labour, and the free pool is the labour not yet committed to operations or counter-intelligence [90m(52.030782ms)[39m[39m
[32m✔ threshold: binary, no refund, no benefit beyond it; scaled by the TARGET Region's population and never by the opponent's size [90m(241.049272ms)[39m[39m
[32m✔ overt propaganda exports the sender's Portrait into the target Region's cells, is open (no CB, sender known); covert pushes any point [90m(112.517641ms)[39m[39m
[32m✔ covert influence writes Opinion (target-agnostic) and injects Grievance into that Region only [90m(26.847334ms)[39m[39m
[32m✔ detection = Observation + counter-intelligence (additive); act detected at the concealment threshold, sender revealed only at the higher one [90m(21.329593ms)[39m[39m
[32m✔ revealing the sender gives the victim a CB (Rights for influence, Grievance for propaganda) and costs the sender Reputational Leverage; a merely detected act names nobody [90m(86.676667ms)[39m[39m
[32m✔ false flag: the blame lands on the apparent sender until detection reaches the false-flag threshold; seeing through it exposes the TRUE sender (Reputation + CB) [90m(18.41473ms)[39m[39m
[32m✔ actions: zero-sum Espionage labour, own-Region counter-intelligence, validation, lift; ops run each turn through the engine; Observation dial reallocates detection [90m(6819.385169ms)[39m[39m
[32m✔ whole run with standing operations is deterministic and keeps State sane [90m(16085.825288ms)[39m[39m
[32m✔ governmentSell, governmentGrant, mint and borrow build the params their actions validate [90m(3.010599ms)[39m[39m
[32m✔ proposeTreaty: a Merger names its senior, carries no axes and ignores picked axes [90m(0.510693ms)[39m[39m
[32m✔ defaultDebt (2026-12-07): blank creditor repudiates everything, a named one narrows it; the draft is not scoped and never errors [90m(0.367572ms)[39m[39m
[32m✔ defaultDebt creditor select (2026-12-08): "every creditor" first, then the Government's creditors from draftOptions.govDebts [90m(0.278962ms)[39m[39m
[32m✔ help texts corrected 2026-12-07: opening a Peace Conference is ungated, signing off is the war-Veto decision [90m(0.235897ms)[39m[39m
[32m✔ only the Government's own obligations count, summed per creditor cell, largest principal first [90m(1.550447ms)[39m[39m
[32m✔ ties break by creditor key; an unknown creditor cell reads as not foreign; no debts reads an empty list [90m(0.332837ms)[39m[39m
[32m✔ the rows feed the select options the way draftOptions builds them (labels: principal, arrears, foreign marker) [90m(0.278075ms)[39m[39m
[32m✔ the scope of a Question is the scope of its faction: one Region, several Regions, or cells from more than half of the Country's Regions [90m(3.757761ms)[39m[39m
[32m✔ the length and the assembly of a debate follow that scope: Region 1 turn in its Region's assembly; several Regions 3 and country-wide 5 turns in the Country's assembly [90m(13.026667ms)[39m[39m
[32m✔ handling is derived: debated (a petitioning cell, discussed), consulted (no Petition, discussed), ignored (not discussed) [90m(1.890575ms)[39m[39m
[32m✔ petition: a Question of a petitioning cell that nobody discusses takes a large, slowly decaying Fairness modifier on that cell ONCE after the grace; a cell without Petition has no clock [90m(2.012751ms)[39m[39m
[32m✔ an expired debate leaves the minor modifier, and a MODERATE one (petition.expiryMult) on a petitioning cell; a concession of comparable size leaves none [90m(0.902164ms)[39m[39m
[32m✔ persuade: needs a Question that is being discussed, a positive amount and a Ledger that can pay; the Ledger pays, the faction gets a decaying Opinion modifier, the debate records the concession [90m(0.826764ms)[39m[39m
[32m✔ the persuade form builds an order and is a registered Action type [90m(0.249112ms)[39m[39m
[32m✔ no Retinue Right -> no armed rung, however angry; with the Right the cell raises a bloc, a war side that is not a Country [90m(1852.801896ms)[39m[39m
[32m✔ rebel units fight on the same machinery: they are supplied from held territory and the Government can besiege/retake it [90m(28881.609855ms)[39m[39m
[32m✔ suppression: rebels destroyed -> war ends, held provinces released, retinue labour released, martial law on the member cells costs Control and expires [90m(48266.050171ms)[39m[39m
[32m✔ concession: the Government offers Rights/Duties terms at the Peace Conference; accepted -> entries applied, armies disbanded, war ended; an empty offer to independence-seekers is refused [90m(2331.999096ms)[39m[39m
[32m✔ concession by grievance addressed: if every member cell calms (rung 0) for civil.calm.turns the conflict ends without terms [90m(2047.177566ms)[39m[39m
[32m✔ secession: holding all home provinces free of Government armies for civil.secede.turns forms a new Country (Formation); armies and provinces pass to it; the world keeps running [90m(6066.324045ms)[39m[39m
[32m✔ peace terms that grant secession form the Country too (Formation is a peace-conference outcome) [90m(1547.135024ms)[39m[39m
[32m✔ an AI Government fights the bloc with the same Action API; whole run deterministic, no negative stocks [90m(29342.431088ms)[39m[39m
[32m✔ scope coverage and specificity (Region broader than Estate/Nation) [90m(1.728563ms)[39m[39m
[32m✔ Rights resolve by most specific scope; Estate vs Nation tie -> latest declared; silence undefined [90m(0.32109ms)[39m[39m
[32m✔ Control stacks additively [90m(0.190872ms)[39m[39m
[32m✔ ModifierStack decays, has no spend [90m(0.327341ms)[39m[39m
[32m✔ Allocation Dial: floors by priority, shortfall truncates lowest, surplus by ratio, cap overflow redistributes [90m(0.678955ms)[39m[39m
[32m✔ Spending dial: reserve floor protects balance from discretionary; mandatory may dip; sink keeps [90m(0.294161ms)[39m[39m
[32m✔ Threshold binary, no refund; types must declare targetScale [90m(0.317597ms)[39m[39m
[32m✔ ClaimLedger is zero-sum and all-or-nothing [90m(0.291869ms)[39m[39m
[32m✔ Rng deterministic and resumable [90m(0.359118ms)[39m[39m
[32m✔ schema: validates types/enums/refs, fills defaults, lists placeholders [90m(0.892227ms)[39m[39m
[32m✔ schema: 'any' type accepts anything [90m(0.178956ms)[39m[39m
[32m✔ the senior is the party that is not the lesser; Merger is a treaty kind; the keys have code defaults [90m(0.951196ms)[39m[39m
[32m✔ executeMerger: provinces, armies, blocs, occupations, Ledger and inventory, titular sets, the emptied shell and the record [90m(1.849554ms)[39m[39m
[32m✔ executeMerger: open wars pass to the senior; a war between the two and a duplicate of the senior's own war end [90m(0.331835ms)[39m[39m
[32m✔ executeMerger: Dependency treaties end quietly, other obligations are re-keyed, duplicates and pair treaties end, claims and CBs follow [90m(0.62081ms)[39m[39m
[32m✔ strategic readouts (contiguity, population, military) and the Dependency that forbids sovereignty [90m(0.489433ms)[39m[39m
[32m✔ the absorbed Government's debts pass to the senior; other debtors and the senior's own debts are untouched [90m(1.931471ms)[39m[39m
[32m✔ a record the senior already owes the same creditor absorbs the incoming one (principal and arrears add up) [90m(0.244271ms)[39m[39m
[32m✔ the lesser's pending borrow request lapses; a state with no economy block does not fail [90m(0.213182ms)[39m[39m
[32m✔ share and coreStrength: share is derived from counts; strength = people x share^exp (a big AND concentrated presence) [90m(2.966772ms)[39m[39m
[32m✔ influence: the strongest core seen through exp(-distance / lambda); nothing for an unknown province or a Nation without people [90m(0.831133ms)[39m[39m
[32m✔ cores: the local maxima of strength over the province graph (several allowed, a diaspora core too); a plateau has one core, the lowest id [90m(1.260638ms)[39m[39m
[32m✔ nonTitularCost: titular.cost x size x concentration for a Nation that is not titular in its Country; 0 for a titular one and while the key is 0 [90m(1.791139ms)[39m[39m
[32m✔ setTitularNations: validated (known Nations, at least one, no repeat, a real change); applied as the Country's set, with a decaying Prestige modifier for a newly titular Nation [90m(1578.212378ms)[39m[39m
[32m✔ the Identity/Autonomy grievance of a non-titular Nation's cell rises with titular.cost; with the key at 0 nothing changes [90m(3908.336799ms)[39m[39m
[32m✔ opening: one open session per pair, none with oneself or an unknown Country, walk-out stored below the approval level [90m(1.781288ms)[39m[39m
[32m✔ the table: the editor signs off, an edit clears the other side, only the owner removes a term, accept needs terms [90m(0.896348ms)[39m[39m
[32m✔ term checks: Sanction, unknown or post-alpha axis, overlord / senior / guarantor outside the pair, identical term [90m(0.454511ms)[39m[39m
[32m✔ alliance chain on the table: a higher link replaces the lower ones and a lower one is refused; Coalition and Guarantee are outside the chain [90m(0.526813ms)[39m[39m
[32m✔ satisfaction is the mean treaty stance over the terms; an empty table reads 0; the readout carries the meter [90m(1.046195ms)[39m[39m
[32m✔ step 7: an AI side signs off at the approval level; both signed -> the terms are installed and the session closes; a player side must sign [90m(1.121163ms)[39m[39m
[32m✔ step 7: a side below its walk-out threshold withdraws by itself [90m(0.36478ms)[39m[39m
[32m✔ the withdrawal mark: only the stronger party leaves one, negative, on the OTHER Country's stack toward the withdrawer; a tie or the weaker leaves none [90m(0.394778ms)[39m[39m
[32m✔ after a withdrawal a new session starts from scratch; a closed session accepts no more edits; merged parties close the session; old closed sessions are pruned [90m(0.789986ms)[39m[39m
[32m✔ the negotiation forms are in the Diplomacy group and build their action params [90m(3.15702ms)[39m[39m
[32m✔ putTerm: the term body is the treaty body of proposeTreaty, with me/them resolved against the session's counterpart [90m(0.591426ms)[39m[39m
[32m✔ `negotiations` query: open sessions first (newest first), numbers rounded, the meter and the result kept [90m(0.487555ms)[39m[39m
[32m✔ opening: an active war between two Countries, one conference per war, NOT gated (only signing off is); a treaty session of the pair stays possible [90m(5.095381ms)[39m[39m
[32m✔ the war Veto gates SIGNING OFF a peace deal (not a treaty session, not editing); the holders judge relief for ending the war and the cost of a cession to the Region it lies in [90m(2.085803ms)[39m[39m
[32m✔ in a Peace Conference editing signs NOBODY off (it clears both sign-offs); in a treaty session the editor still signs off [90m(1.137865ms)[39m[39m
[32m✔ peace terms: Cede (the province of the other party, a party as recipient) and the treaty kinds without Sanction and Merger; the class defaults to obligatory [90m(0.956141ms)[39m[39m
[32m✔ satisfaction = the peace evaluation of the OBLIGATORY terms of both stacks; optional terms do not move it [90m(1.851571ms)[39m[39m
[32m✔ conclusion: the AI accepts each optional term on its own; obligatory and accepted optional terms are installed, cessions and the end of the war go through enactPeace [90m(2.598714ms)[39m[39m
[32m✔ an AI side signs off a Peace Conference only when the war Veto would not refuse the deal it would sign (the optional terms it accepted included) [90m(1.818899ms)[39m[39m
[32m✔ a player recipient names the optional terms it accepts; none named accepts all; editing clears the acceptances [90m(0.461019ms)[39m[39m
[32m✔ conclusion re-checks the cessions: a Cede whose province no longer belongs to the ceding side is struck, the rest is installed and the war still ends [90m(0.887941ms)[39m[39m
[32m✔ a white peace: an empty table can be signed and concludes when the AI side is satisfied; the readout names it (derived from the table, never stored) [90m(2.152619ms)[39m[39m
[32m✔ white peace readout: an optional-only table reads white peace until an optional term is accepted; an obligatory term or a withdrawal ends it [90m(0.491836ms)[39m[39m
[32m✔ walk-out and the end of the war: a side below its threshold withdraws (the stronger one leaves a mark); a conference whose war ended closes without a mark [90m(0.330955ms)[39m[39m
[32m✔ forms: openPeaceConference, Cede and class in putTerm, the optional-term list of acceptTerms [90m(1.627116ms)[39m[39m
[32m✔ Mobility: needs the Right AND a Government gap; moves pro-rata stocks; population conserved; reactions target the Government [90m(3.351195ms)[39m[39m
[32m✔ Mobility: a too-small prestige gap blocks; revoking the Right stops flow but never reverts movers [90m(0.866513ms)[39m[39m
[32m✔ Demotion: only on negative net position and with compliance; closest prestige below; debt follows; Control gain; heavy opinion hit [90m(2.335239ms)[39m[39m
[32m✔ Rights/Duties reform action: sets scoped entries, most specific wins, null removes; unknown ids rejected, not thrown [90m(23.72216ms)[39m[39m
[32m✔ pipeline: reform + gap orders drive Mobility end to end; population conserved; deterministic [90m(25.83266ms)[39m[39m
[32m✔ Convergence: trigger is checklist distance 0 (a Council seat blocks it); declared route merges at step 8 and conserves everything [90m(10.046202ms)[39m[39m
[32m✔ Convergence: estate-forced route (top rung, defiance) runs the same merge; a later reform reverses it by pro-rata split [90m(12.195786ms)[39m[39m
[32m✔ propaganda (fast): bounded, never overshoots the ideal, reversible past the baseline sign, competing pushes add [90m(3.008101ms)[39m[39m
[32m✔ propaganda commitment: zero-sum with ordinary Teaching/Culture use; Government draws on its amalgam; Teaching moves the baseline; lift ends it [90m(23.922494ms)[39m[39m
[32m✔ counterPropaganda: a pushed cell with free Culture labour pulls itself back toward its baseline [90m(2.223132ms)[39m[39m
[32m✔ Teaching: moves labour toward the Profile, conserves headcount, never past target, committed labour untouched, extinct pools unreachable [90m(35.549591ms)[39m[39m
[32m✔ Teaching: Nation affinity biases the split; directed Teaching removes retraining capacity [90m(0.477816ms)[39m[39m
[32m✔ demo scenario, 25 turns with Mobility + Demotion + propaganda ordered: invariants hold and runs are deterministic [90m(39853.019386ms)[39m[39m
[32m✔ readPolityQueue: requisition hit = req.opinionHit x burden (share of the cell's output taken); drained [90m(2.446701ms)[39m[39m
[32m✔ readPolityQueue: a requisition that took nothing is no hit [90m(0.356309ms)[39m[39m
[32m✔ readPolityQueue: a credit default hits the creditor (Opinion and Fairness grievance) by its loss share; drained [90m(0.578543ms)[39m[39m
[32m✔ readPolityQueue: empty or missing queues are fine [90m(0.332856ms)[39m[39m
[32m✔ turn: a delivered requisition lands an Opinion hit on every requisitioned cell; a bigger take hits harder [90m(16.559371ms)[39m[39m
[32m✔ turn: without Control nothing is delivered, so there is no requisition hit [90m(3.60875ms)[39m[39m
[32m✔ turn: an obligation past the arrears limit defaults and hits the creditor [90m(3.177687ms)[39m[39m
[32m✔ the constant is 0.01 (authored) and f is the shortage of subsistence, else the abundance of comfort [90m(35.755124ms)[39m[39m
[32m✔ abundance: +1% x comfort satisfaction; the province stock and Nation presence grow by exactly the cell's change [90m(25.790392ms)[39m[39m
[32m✔ shortage: population falls by 1% x the subsistence shortfall, drawn from the Nation's presence [90m(29.649575ms)[39m[39m
[32m✔ growth is bounded by max_population_density; Wasteland takes nothing; decrease is never bounded [90m(69.960513ms)[39m[39m
[32m✔ committed labour (armies, retinues) neither breeds nor starves; free labour scales with the population [90m(22.255147ms)[39m[39m
[32m✔ 40 turns of the demo: density ceilings, presence <= population, and the Nation x Region population sums all keep holding [90m(35466.341845ms)[39m[39m
[32m✔ pop.growth = 0 switches it off exactly [90m(2635.948399ms)[39m[39m
[32m✔ migration keeps the total: growth off, migration on, 20 turns of the demo [90m(13636.491872ms)[39m[39m
[31m✖ actionRecord: public Government acts of this Country, signed by their loads; covert, cell, other-Country and unknown acts are ignored [90m(2.516143ms)[39m[39m
[32m✔ actionRecord: the realized direction on the entry (loads) wins over the type's static load; empty loads are silent [90m(0.491299ms)[39m[39m
[31m✖ actionRecord fades with age [90m(0.416147ms)[39m[39m
[31m✖ observedPortrait: scaled by awareness, squashed into (-1,+1) [90m(0.614334ms)[39m[39m
[31m✖ alignment: an aligned cell gains (scaled by opinion.alignGain), an opposed one loses, a silent record changes nothing [90m(0.644397ms)[39m[39m
[31m✖ opinionGov and compliance carry opinion.align x alignment: serving the cell's ideal raises them, opposing it lowers them [90m(1.00569ms)[39m[39m
[31m✖ the structural requisition hit is this channel, and direction matters: raising the take hurts an Investment-leaning cell, lifting it pleases it [90m(5.517097ms)[39m[39m
[31m✖ axisShift: a tax rise is Extraction, a cut is Investment, no change is silent [90m(1.948224ms)[39m[39m
[31m✖ axisShift: a bigger requisition is Extraction, a smaller or lifted one is Investment [90m(0.752232ms)[39m[39m
[31m✖ engine: the Decision Log entry carries the action id and the realized direction, taken before the law changed [90m(17.063503ms)[39m[39m
[32m✔ portrait: missing baseline reads as the amalgam, a stored baseline wins [90m(0.841189ms)[39m[39m
[32m✔ reinforcePortrait pushes onto the stack, the readout clamps to +-1, ticking decays the stack [90m(0.473507ms)[39m[39m
[31m✖ a Government act reinforces its own Portrait toward the pole it acts on: a tax rise toward Extraction, a cut toward Investment (covert acts count too) [90m(3.810443ms)[39m[39m
[32m✔ cap 1: one listed Question is debated (a slot of the Government), the other WAITS and is not addressed, so its momentum keeps rising [90m(11.598345ms)[39m[39m
[32m✔ cap 2 (from Coordination): both are debated; the cap follows the Region's Coordination and is at least 1 [90m(0.924901ms)[39m[39m
[32m✔ agenda: a Petition holder claims a share of the slots and opens its own Questions; the Government keeps the rest; with a cap of 1 the ordering (Petition multiplier) decides [90m(1.314857ms)[39m[39m
[32m✔ an extension keeps the slot; lifting it ends the debate (expired) and frees the slot for the waiting Question [90m(2.97907ms)[39m[39m
[32m✔ economics.produceCCOByRegion: the Regions of a Country add up to the Country's envelope, per axis [90m(4457.613652ms)[39m[39m
[32m✔ the slate query: plain JSON, with statuses, assemblies, extensions and colonization; a real run keeps the books [90m(4042.786849ms)[39m[39m
[32m✔ forms: resettlement, expulsion, free colonization, capital, reorganization and the debate extensions build orders; every one is a registered Action type [90m(24.189386ms)[39m[39m
[32m✔ free colonization: without the commitment only the frontier pull acts; with it the pull rises and each arriving settler is paid from the Government ledger to the arriving cells [90m(3.485128ms)[39m[39m
[32m✔ free colonization lapses while the ledger is empty; arrivals in settled provinces are never paid [90m(0.596973ms)[39m[39m
[32m✔ free colonization: validate needs a Government order with a positive incentive; lifting removes only your own commitment [90m(0.995554ms)[39m[39m
[32m✔ momentum: an unaddressed Question rises as before [90m(1.331296ms)[39m[39m
[32m✔ momentum: listed on the slate (attention) the rise is frozen and a debate starts; when the debate ends the rise resumes although it is still listed [90m(2.618089ms)[39m[39m
[32m✔ momentum: a routine Question in standing administration counts as addressed; the momentum it already has still decays [90m(0.487647ms)[39m[39m
[32m✔ slate readout: an open debate that the slate no longer lists reads as debate; a Question nobody took up is unaddressed [90m(0.984152ms)[39m[39m
[32m✔ scope syntax: the six kinds + empire, and the impossible (Nation, Estate) pair is an error, not a guess [90m(1.722693ms)[39m[39m
[32m✔ forms: scope-aware drafts carry the chosen Scope; every form builds with its own defaults; JSON/number parsing; gating info [90m(100.743859ms)[39m[39m
[32m✔ queries are read-only, JSON-serialisable and consistent with State [90m(1101.138413ms)[39m[39m
[32m✔ Laws matrix: a scoped reform shows up as an override in exactly that column [90m(976.378426ms)[39m[39m
[32m✔ preview: validation, gating verdicts (who would refuse), foreign DomainVeto; orders can be queued and removed [90m(99.674342ms)[39m[39m
[32m✔ world readouts: pair sheet, mirror and treaties reflect Diplomacy State [90m(153.183949ms)[39m[39m
[32m✔ movement graph: Mountain interior blocked unless pass; paths exist elsewhere [90m(36.976451ms)[39m[39m
[32m✔ declareWar: executes (no Veto.war holder), schedules effects: active only after hostilitiesBegin; unknown target rejected [90m(1865.712746ms)[39m[39m
[32m✔ fieldUnits: commits labour, consumes weapons, creates an army; invalid orders are rejected with reasons [90m(1776.444839ms)[39m[39m
[32m✔ battle: the larger, better-supplied army wins; casualties come out of origin cells; war harm and score are logged; loser retreats or dies [90m(3795.723584ms)[39m[39m
[32m✔ siege -> occupation -> peace: capture raises security grievance; ratified peace cedes the province and Regions re-derive with totals conserved [90m(5428.966536ms)[39m[39m
[32m✔ peace is refused when the other side is strong and not exhausted [90m(2289.965868ms)[39m[39m
[32m✔ war run (25 turns) is deterministic and keeps invariants [90m(30413.053993ms)[39m[39m
[32m✔ AI Government (same Action API) raises and marches an army once war is on; run stays deterministic [90m(12447.428317ms)[39m[39m
[32m✔ every hex is a province: 25 x 20 = 500, terrain from the ten-terrain set [90m(1.132452ms)[39m[39m
[32m✔ deterministic per seed, different between seeds [90m(76.016617ms)[39m[39m
[32m✔ Sea provinces: no forestation, no anchor, a waterBody kind; land provinces have none [90m(1.337795ms)[39m[39m
[32m✔ forestation stays inside the kb ceiling of its terrain [90m(0.391596ms)[39m[39m
[32m✔ lakes are small and enclosed; seas are the rest [90m(0.190401ms)[39m[39m
[32m✔ water source: land next to a lake is river-adjacent (river first), else next to a sea is coastal [90m(0.821024ms)[39m[39m
[32m✔ starting-population anchors: Grassland 10,000, Taiga and Mountain 1,000, the rest scaled, never below the floor [90m(0.359364ms)[39m[39m
[32m✔ balance sanity (placeholder bounds): land share, several landmasses, most terrains present, no isolated land specks [90m(1.216826ms)[39m[39m
[32m✔ odd-r neighbours are symmetric and distance matches [90m(10.062867ms)[39m[39m
[32m✔ mountain interior edges blocked unless pass; mountain<->other open [90m(0.336825ms)[39m[39m
[32m✔ regions: contiguous, same owner, 6-8 hexes, deterministic, stable under unrelated change [90m(15.162692ms)[39m[39m
[32m✔ fracture split by Nations presence preserves extensive totals; merge sums [90m(0.976407ms)[39m[39m
[32m✔ migration: people move toward the Region with better satisfaction; stocks follow pro rata, nothing is created or lost [90m(3.729602ms)[39m[39m
[32m✔ migration: equal satisfaction means no flow; a Region never pulls from a better one [90m(2.528579ms)[39m[39m
[32m✔ migration: a Movement autonomy Right that is false blocks it; so does a LaborMigrationBan between the two owners [90m(1.730784ms)[39m[39m
[32m✔ migration into a Region without the Nation's cell creates it, keeping Nation and Estate [90m(0.803185ms)[39m[39m
[32m✔ moveCohort: capped by presence and room; a Wasteland province becomes Frontier and then Settled by the people living there; water needs the capability flag [90m(1.002234ms)[39m[39m
[32m✔ settle (cell action): proposes the frontier province of its own Country, utility needs crowding, validate respects the Settlement Right, apply queues and step 8 pays and moves [90m(1.502358ms)[39m[39m
[32m✔ direct resettlement: planned (preview), queued, applied; stocks follow, the source cell takes an opinion hit, bad orders are rejected with reasons [90m(1.145384ms)[39m[39m
[32m✔ Expulsion: needs a bordering province of another Country and no LaborMigrationBan; confiscates a share to the Government; the expelled cell takes the hit; kin states get a Rights CB [90m(0.959744ms)[39m[39m
[32m✔ a resettlement through a real turn: queued by the order, applied at step 8; a Reorganization-free turn keeps the books; a stale order is dropped whole [90m(21.242738ms)[39m[39m
[32m✔ step 8 runs migration after growth (and before queued moves); the whole pass is deterministic [90m(1.796392ms)[39m[39m
[32m✔ split: new ids for every part, capitals recorded, the old id replaced, the input untouched [90m(2.432845ms)[39m[39m
[32m✔ split: rejected unless the parts partition the Region, are contiguous, have a capital inside, and the Region is the actor's [90m(0.838597ms)[39m[39m
[32m✔ merge: adjacent Regions of the actor become one new Region with the named capital; non-adjacent, foreign or capital-less merges are rejected [90m(0.512589ms)[39m[39m
[32m✔ move: a province changes Region while both stay contiguous; the donor's stored capital cannot leave unannounced [90m(0.510822ms)[39m[39m
[32m✔ ops chain: a Region made by one op can be used by the next; targets() follows the chain [90m(1.131467ms)[39m[39m
[32m✔ retargetLaws: a removed Region's entries are copied to its successors (all scope kinds with a region); merges keep the later Duty and the larger Requisition [90m(0.873439ms)[39m[39m
[32m✔ regionCapitalOf: the stored capital while valid, else the most populous province (ties by id) [90m(0.418783ms)[39m[39m
[32m✔ a Reorganization through a real turn: queued by the order, applied at step 8; cells, laws and capitals follow; the next turn runs [90m(18.59307ms)[39m[39m
[32m✔ a bad Reorganization is rejected with its reasons, not thrown; an order that stops being valid before step 8 is dropped whole [90m(5.972088ms)[39m[39m
[32m✔ setRegionCapital: stored at once for a province of the actor's Region; anything else is rejected [90m(11.86617ms)[39m[39m
[32m✔ the ruleset has ten terrains with Sea (a water terrain), water capability and traversal; Grassland carries 10x the people of Taiga [90m(3.401308ms)[39m[39m
[32m✔ the generated terrain becomes a world document with every hex a province; water provinces are unowned Wasteland with a waterBody and a derived hex surface [90m(58.810795ms)[39m[39m
[32m✔ the schema accepts the world document (waterBody, Sea terrain) and the validators find no water problem in it [90m(12.00401ms)[39m[39m
[32m✔ validators: a hex without a province, a wrong surface, a Sea province without waterBody, an owned or inhabited water province, a land province with a waterBody, a ruleset without Sea [90m(22.580482ms)[39m[39m
[32m✔ war graph: armies on foot cannot enter or cross a Sea or lake province; land steps cost 1; without the traversal data nothing changes [90m(0.846619ms)[39m[39m
[34mℹ tests 339[39m
[34mℹ suites 0[39m
[34mℹ pass 329[39m
[34mℹ fail 10[39m
[34mℹ cancelled 0[39m
[34mℹ skipped 0[39m
[34mℹ todo 0[39m
[34mℹ duration_ms 469373.582574[39m

[31m✖ failing tests:[39m

test at tests/portrait.test.js:25:1
[31m✖ actionRecord: public Government acts of this Country, signed by their loads; covert, cell, other-Country and unknown acts are ignored [90m(2.516143ms)[39m[39m
  AssertionError [ERR_ASSERTION]: 2 !~ -2
      at near (file:///workspaces/Elental/tests/portrait.test.js:13:41)
      at TestContext.<anonymous> (file:///workspaces/Elental/tests/portrait.test.js:28:25)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.start (node:internal/test_runner/test:1262:17)
      at startSubtestAfterBootstrap (node:internal/test_runner/harness:387:17) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at tests/portrait.test.js:36:1
[31m✖ actionRecord fades with age [90m(0.416147ms)[39m[39m
  AssertionError [ERR_ASSERTION]: 0.7290000000000001 !~ -0.7290000000000001
      at near (file:///workspaces/Elental/tests/portrait.test.js:13:41)
      at TestContext.<anonymous> (file:///workspaces/Elental/tests/portrait.test.js:38:25)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at tests/portrait.test.js:41:1
[31m✖ observedPortrait: scaled by awareness, squashed into (-1,+1) [90m(0.614334ms)[39m[39m
  AssertionError [ERR_ASSERTION]: 0.5 !~ -0.5
      at near (file:///workspaces/Elental/tests/portrait.test.js:13:41)
      at TestContext.<anonymous> (file:///workspaces/Elental/tests/portrait.test.js:45:3)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at tests/portrait.test.js:50:1
[31m✖ alignment: an aligned cell gains (scaled by opinion.alignGain), an opposed one loses, a silent record changes nothing [90m(0.644397ms)[39m[39m
  AssertionError [ERR_ASSERTION]: 0 !~ 0.25
      at near (file:///workspaces/Elental/tests/portrait.test.js:13:41)
      at TestContext.<anonymous> (file:///workspaces/Elental/tests/portrait.test.js:53:3)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at tests/portrait.test.js:60:1
[31m✖ opinionGov and compliance carry opinion.align x alignment: serving the cell's ideal raises them, opposing it lowers them [90m(1.00569ms)[39m[39m
  AssertionError [ERR_ASSERTION]: -0.125 !~ 0.5
      at near (file:///workspaces/Elental/tests/portrait.test.js:13:41)
      at TestContext.<anonymous> (file:///workspaces/Elental/tests/portrait.test.js:64:3)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at tests/portrait.test.js:70:1
[31m✖ the structural requisition hit is this channel, and direction matters: raising the take hurts an Investment-leaning cell, lifting it pleases it [90m(5.517097ms)[39m[39m
  AssertionError [ERR_ASSERTION]: The expression evaluated to a falsy value:
  
    assert.ok(og(raise, 1) < og(raise, -1))
  
      at TestContext.<anonymous> (file:///workspaces/Elental/tests/portrait.test.js:73:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at tests/portrait.test.js:77:1
[31m✖ axisShift: a tax rise is Extraction, a cut is Investment, no change is silent [90m(1.948224ms)[39m[39m
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected
  
    {
  +   extraction_investment: 1
  -   extraction_investment: -1
    }
  
      at TestContext.<anonymous> (file:///workspaces/Elental/tests/portrait.test.js:80:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: { extraction_investment: 1 },
    expected: { extraction_investment: -1 },
    operator: 'deepStrictEqual',
    diff: 'simple'
  }

test at tests/portrait.test.js:88:1
[31m✖ axisShift: a bigger requisition is Extraction, a smaller or lifted one is Investment [90m(0.752232ms)[39m[39m
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected
  
    {
  +   extraction_investment: 1
  -   extraction_investment: -1
    }
  
      at TestContext.<anonymous> (file:///workspaces/Elental/tests/portrait.test.js:91:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: { extraction_investment: 1 },
    expected: { extraction_investment: -1 },
    operator: 'deepStrictEqual',
    diff: 'simple'
  }

test at tests/portrait.test.js:98:1
[31m✖ engine: the Decision Log entry carries the action id and the realized direction, taken before the law changed [90m(17.063503ms)[39m[39m
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected
  
    {
  +   extraction_investment: 1
  -   extraction_investment: -1
    }
  
      at TestContext.<anonymous> (file:///workspaces/Elental/tests/portrait.test.js:102:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: { extraction_investment: 1 },
    expected: { extraction_investment: -1 },
    operator: 'deepStrictEqual',
    diff: 'simple'
  }

test at tests/portrait.test.js:122:1
[31m✖ a Government act reinforces its own Portrait toward the pole it acts on: a tax rise toward Extraction, a cut toward Investment (covert acts count too) [90m(3.810443ms)[39m[39m
  AssertionError [ERR_ASSERTION]: 0.05 !~ -0.05
      at near (file:///workspaces/Elental/tests/portrait.test.js:13:41)
      at TestContext.<anonymous> (file:///workspaces/Elental/tests/portrait.test.js:125:3)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }
