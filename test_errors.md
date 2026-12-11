
> test
> node --test tests/kernel.test.js tests/worldmap.test.js tests/engine.test.js tests/econ_polity.test.js tests/client.test.js tests/behaviour.test.js tests/war.test.js tests/editor.test.js tests/politics_remaining.test.js tests/internal_conflict.test.js tests/diplomacy.test.js tests/population.test.js tests/ui.test.js tests/espionage.test.js tests/ai_diplomacy.test.js tests/economics_upkeep.test.js tests/economics_zones.test.js tests/polity_queue.test.js tests/portrait.test.js tests/administration.test.js tests/worldmap_reorg.test.js tests/worldmap_migration.test.js tests/slate_colonize.test.js tests/debate.test.js tests/queue.test.js tests/handling.test.js tests/decision.test.js tests/worldgen_terrain.test.js tests/worldmap_sea.test.js tests/alpha_world.test.js tests/alpha_estates.test.js tests/emergency.test.js tests/countries.test.js tests/emergency_ui.test.js tests/merger.test.js tests/economics_gov.test.js tests/merger_debts.test.js tests/forms_gov.test.js tests/negotiation.test.js tests/negotiation_ui.test.js tests/peace_conference.test.js tests/ai_peace.test.js tests/enact_peace.test.js tests/default_debt.test.js tests/default_cb.test.js tests/govcard_debts.test.js tests/nations.test.js tests/ai_answer.test.js

[32m✔ fixture: the Questions are the tiers the tests assume [90m(2.810329ms)[39m[39m
[32m✔ slate: a fixed Coordination threshold per tier, existential first, then structural by priority; routine overhead is paid first [90m(8.524639ms)[39m[39m
[32m✔ slate: within a tier the larger gap x Weight comes first; what does not fit is left off [90m(0.704869ms)[39m[39m
[32m✔ slate: a Question that does not fit is skipped, lower ones that still fit are taken (existential crowds out, never removes) [90m(0.956407ms)[39m[39m
[32m✔ slate: Government propaganda is paid from the same Coordination pool [90m(1.894213ms)[39m[39m
[32m✔ routine tier: no slate commitment, a continuous overhead per Question; when Coordination runs short the lowest priority drop out of standing administration [90m(1.593781ms)[39m[39m
[32m✔ step6 is deterministic and writes only attention and standing [90m(0.913556ms)[39m[39m
[32m✔ through a real turn the slate is written at step 6 for the next turn [90m(15.840214ms)[39m[39m
[32m✔ a debated material Question of an AI Country gets one tax-cut answer, scoped to the cell that raised it, by the ordinary proposeAnswer order [90m(6.484437ms)[39m[39m
[32m✔ no AI answer: the module is off, the Country is a player, the debate is closed, or there is nothing to cut [90m(3.34771ms)[39m[39m
[32m✔ the answer goes through the same vote as a player's: holders who gain from the cut carry it at step 6 [90m(1.9986ms)[39m[39m
[32m✔ posture: the player is treated exactly like any other Country [90m(1.790851ms)[39m[39m
[32m✔ posture: hysteresis keeps the current Posture just under a boundary, a fresh one does not [90m(0.278053ms)[39m[39m
[32m✔ campaign: switching type needs a margin, so small value changes do not flip it [90m(1.265272ms)[39m[39m
[32m✔ campaign: a new CB bypasses the margin [90m(0.367405ms)[39m[39m
[32m✔ campaign: Strike needs a usable CB and finishes with a goal proportionate to its tier [90m(1.86427ms)[39m[39m
[32m✔ candidates: roles whose ActionType is not registered are skipped [90m(0.518651ms)[39m[39m
[32m✔ selection: binary thresholds, a candidate is funded fully or skipped, never partially [90m(0.372289ms)[39m[39m
[32m✔ false flag: a self-targeted one is priced when allowed and dropped when Diplomacy refuses it [90m(0.506347ms)[39m[39m
[32m✔ false flag: a frame is offered only inside the detection window [90m(0.556419ms)[39m[39m
[32m✔ negotiation: accept, silence or reject by posture toward the proposer [90m(0.715842ms)[39m[39m
[32m✔ agent: deterministic, does not mutate state, and persists only through the cache [90m(11.491711ms)[39m[39m
[32m✔ a weary AI opens a Peace Conference for its war (it would sign a white peace as things stand) [90m(2.155055ms)[39m[39m
[32m✔ an AI that is neither weary nor holds provinces the enemy would give up opens nothing [90m(0.494574ms)[39m[39m
[32m✔ a winning AI opens when the enemy would sign at least one cession of an occupied province [90m(0.397838ms)[39m[39m
[32m✔ demands: the most populous occupied provinces first (ties by id); the largest set the enemy would still sign; a province that does not fit is skipped and later ones are still tried [90m(0.396142ms)[39m[39m
[32m✔ in an open conference the AI proposes its demands as obligatory Cede terms, once, the turn after the session exists [90m(1.252501ms)[39m[39m
[32m✔ a weary AI with nothing to demand proposes nothing (a white peace); a conference opened by the player is proposed in too [90m(0.505719ms)[39m[39m
[32m✔ the cooldown: no new conference within ai.peace.cooldown turns of a withdrawn one for the same war [90m(0.349045ms)[39m[39m
[32m✔ no orders for a war that is ended, internal or between Countries none of which is an AI [90m(0.169264ms)[39m[39m
[32m✔ two opens planned in one turn make one session (step-2 guard); the same for a treaty session [90m(0.432969ms)[39m[39m
[32m✔ end to end: the AI opens, proposes the turn after, signs off at step 7; the player accepts and the war ends with the ceded provinces [90m(1.184293ms)[39m[39m
[32m✔ Yuku: the Yukan have Overlords 2%, Slaves 80%, Free people 18% (the nobility, peasants and burghers Estates), no clergy; the labels say so [90m(2.57897ms)[39m[39m
[32m✔ the other Nations keep the global four Estates (4 / 4 / 6 / 86); Retlaytiland's Nation is Retlaytilanian [90m(1.471502ms)[39m[39m
[32m✔ the assembled package is the five-Country world: 500 provinces (every hex), five Countries each with its titular Nation, water unowned and empty [90m(6.706636ms)[39m[39m
[32m✔ the package validates against the shared ruleset without errors (schemas, referential, world, presence, cell sums vs the derived Regions) [90m(43.077671ms)[39m[39m
[32m✔ people: presence sums to the province population, Wasteland is empty, Settled/Frontier follow ownership, the anchors cap the population, cells hold all the Region's Nations [90m(0.931961ms)[39m[39m
[32m✔ edges: rivers and passes join adjacent land hexes, passes touch a Mountain, no river on a Mountain-Mountain edge, sea lanes join coastal provinces; passes keep every landmass connected [90m(5.171065ms)[39m[39m
[32m✔ a solid mountain range: Kruskal passes keep the landmass connected; fortresses only on passes at a border and river crossings between owners [90m(124.929942ms)[39m[39m
[32m✔ deterministic per seed; a different seed gives a different world; the checked loop returns a passing seed (or says it failed) [90m(569.805933ms)[39m[39m
[32m✔ the alpha package plays: the engine starts on the 500-province world and resolves 2 turns (population-scale smoke; a failure here is the first headless finding, not a worldgen bug by itself) [90m(3440.334617ms)[39m[39m
[32m✔ gating: a Veto holder refuses a costly law; forcing it through registers entitlement loss that decays [90m(2493.949775ms)[39m[39m
[32m✔ gating: no covering Right means the action simply executes; a relief (tax cut) is approved [90m(753.095399ms)[39m[39m
[32m✔ cell actions: below the rung nothing is available; at rung 2 an angry, uncoerced cell refuses tax; Control suppresses it [90m(93.443554ms)[39m[39m
[32m✔ taxRefusal reduces delivered tax; hoarding withholds goods and releases them when it stops [90m(2614.967787ms)[39m[39m
[32m✔ buildTradeInfra: rich cells invest unprompted; infrastructure decays without upkeep [90m(761.622001ms)[39m[39m
[32m✔ factions are derived per issue from live Questions and carry Weight-aggregated momentum [90m(132.95089ms)[39m[39m
[32m✔ long run (40 turns) with acting cells keeps invariants and stays deterministic [90m(61758.587959ms)[39m[39m
[32m✔ demo package loads: 140 provinces (every hex, water included), sea/lake hexes are unowned Sea provinces, regions 6-12 hexes, cells reference real regions [90m(55.629865ms)[39m[39m
[32m✔ real Action pipeline: setTaxLaw changes the law, placeRequisition fills Government inventory, bad order is rejected not thrown [90m(2962.906498ms)[39m[39m
[32m✔ 20 turns: invariants hold (Wealth >= 0, Ledger >= 0, grievance/satisfaction in [0,1], population within the 1%-per-turn growth bound) [90m(14766.295108ms)[39m[39m
[32m✔ determinism: two runs of the same scenario give identical state [90m(6612.754639ms)[39m[39m
[32m✔ Sympathy: titular there + the share of the Nation living there (+ decaying standing modifiers when present); nationShare reads presence counts [90m(1.33726ms)[39m[39m
[32m✔ Foreign Standing: Sympathy + an alignment term that rewards a match with the other Country's public record and punishes the opposite pole [90m(0.726152ms)[39m[39m
[32m✔ opinion(A, B): Weight-weighted Foreign Standing of A's cells + the amalgam/Portrait alignment + Improve-Relations modifiers; directional; 0 for a === b [90m(0.77302ms)[39m[39m
[32m✔ Dependency satisfaction: null without an active treaty of the pair; else standing + material (depBenefit - axisBurden per ceded axis) + rival offers (0) [90m(0.312999ms)[39m[39m
[32m✔ territory, population, capital, isEmpty and relationState are derived from provinces, cells, claims and wars [90m(1.156343ms)[39m[39m
[32m✔ Government readout: the Weight share holding Council or a Veto is institutional, the rest personalistic; the Control share is shown, not folded in [90m(0.432442ms)[39m[39m
[32m✔ registered on the real engine: ctx.derive.countries reads the fixtures' provinces, cells, titular set and Weights [90m(2.036377ms)[39m[39m
[32m✔ an expired debate leaves a minor decaying Fairness modifier ONCE on every cell of the faction that raised the Question, then the usual mechanics continue [90m(3.338357ms)[39m[39m
[32m✔ a Question that was never taken up has no debate to expire: no modifier [90m(0.522968ms)[39m[39m
[32m✔ extendDebates: validate needs a Government order for a live Question of your Country that is being debated; one extension per Question; liftExtendDebates needs your own [90m(1.389204ms)[39m[39m
[32m✔ extendDebates: the freeze goes on, and the same share of Control and Coordination is taken: s0 x k^2, growing each turn beyond the natural timespan; lifting it ends the debate (expired) [90m(1.090439ms)[39m[39m
[32m✔ extendDebates lapses when the share can no longer be paid; several extensions add up, capped at 1 [90m(0.583073ms)[39m[39m
[32m✔ step 5 drops the debate record and the extension of a Question that is no longer live (resolved or faded: no modifier) [90m(2.780613ms)[39m[39m
[32m✔ proposeAnswer: a Government order on a Question that is debated in an assembly; one answer per debate, replaceable; not Persuasion; the act must be valid [90m(7.278349ms)[39m[39m
[32m✔ two thirds of the voting Weight decide a debate; half does not; the act is queued as an answer and the debate ends RESOLVED (freeze over, no modifier, slot freed, extension dropped) [90m(10.782644ms)[39m[39m
[32m✔ nothing may gate it: a covering Veto holder who refuses blocks the decision even above the bar; one who approves does not [90m(1.420297ms)[39m[39m
[32m✔ with no voters the Government answers alone: the act is adopted at once if nothing gates it [90m(0.844026ms)[39m[39m
[32m✔ an adopted answer runs as an ordinary Government action at the NEXT step 2 and the queue of answers is emptied [90m(12.434196ms)[39m[39m
[32m✔ the entitlement size measure is the act's impact: loss = cost, gain = relief; a Right as a concession = concession.rightK × the mean gain over the faction, loss not subtracted [90m(0.719648ms)[39m[39m
[32m✔ a Right granted during a debate counts as a concession (module hook before the act applies); Persuasion and acts outside a debate do not; a comparable concession leaves no expiry modifier [90m(1.169231ms)[39m[39m
[32m✔ the proposeAnswer form builds an order; the Action type is registered; both new tuning keys exist [90m(0.445575ms)[39m[39m
[32m✔ a foreign creditor's Country is granted a Rights-tier Restitution CB against the defaulting Government's Country [90m(1.648938ms)[39m[39m
[32m✔ a domestic creditor gets the hits but no CB [90m(0.236297ms)[39m[39m
[32m✔ a cell debtor of another Country also opens the CB; an unknown or missing party and an absent Diplomacy service do not [90m(0.398469ms)[39m[39m
[32m✔ every default of one turn grants its own CB (magnitudes accumulate on the one record inside Diplomacy) [90m(0.267173ms)[39m[39m
[32m✔ repudiating all of a Government's debts removes only its own records and queues the same hits as an automatic default [90m(2.559944ms)[39m[39m
[32m✔ a creditor can be named: only the records owed to that cell go [90m(0.322073ms)[39m[39m
[32m✔ the action: a Government act, a known creditor, something to repudiate; it applies the repudiation [90m(0.679901ms)[39m[39m
[32m✔ state shape: no stored aggregate of Leverage; the four categories are readouts, scope = a Country or an alliance bloc [90m(296.888145ms)[39m[39m
[32m✔ Reputational Leverage: decaying per-(observer, subject) stack, separate from everything else; an active Alliance adds a standing bonus as a readout [90m(27.655849ms)[39m[39m
[32m✔ proposals: an AI recipient decides at once; a player recipient answers; Dependency burdens are refused; identical pending proposals are rejected [90m(3646.429418ms)[39m[39m
[32m✔ ratification consults the treaty Veto holders like any gated act: a cell holding Veto.treaty can refuse what the Government accepts [90m(1395.712941ms)[39m[39m
[32m✔ CBs: state-based while the fact holds (occupation, no timer); structural derived (claims, nationalism, militaristic); event-based decay and persistence scales with tier [90m(32.691981ms)[39m[39m
[32m✔ Sanctions: ad hoc ones give the target a Grievance CB, great-power-backed ones do not; stripsCB removes external recognition of the target's CBs [90m(1968.21857ms)[39m[39m
[32m✔ overreach is judged against the goals claimed and applied PER OBSERVER, scaled by closeness to the victim — never global [90m(1359.097611ms)[39m[39m
[32m✔ war chain = treaty-graph propagation: Guarantee and Defensive defend, StandingOffensive/Coalition follow the attacker, Defensive needs a recognised cause, treaties forbid wars between partners [90m(3137.59228ms)[39m[39m
[32m✔ denouncing a treaty is a broken promise: reputation loss with the other party, an event-based CB held by the wronged party; lifting a Sanction is no breach [90m(1927.219606ms)[39m[39m
[32m✔ axis hooks: MilitaryCap bounds fielding, ResourceExportBan/TradeAccess zero the edge, DomainVeto is a foreign Veto that cannot be forced, ForeignPolicy needs the grantee's consent [90m(4608.949231ms)[39m[39m
[32m✔ recognition route: rebels take it (independence goal / refused), a foreign Government recognises, backing secession is CB-generating against the parent, a Guarantee pulls the guarantor into the war [90m(9375.931972ms)[39m[39m
[32m✔ recognition is only open to rebels who took the route (a concession-seeking bloc is not recognisable until refused); AI kin-states recognise and guarantee on their own [90m(4543.863946ms)[39m[39m
[32m✔ FacilitationGrant: a real zero-sum transfer of a good from the grantor's warehouse to a bloc's held province [90m(1447.512094ms)[39m[39m
[32m✔ demo run: diplomacy orders mid-run keep the world consistent and deterministic [90m(20109.759568ms)[39m[39m
[32m✔ turn runs end-to-end; deterministic and pure [90m(18.635558ms)[39m[39m
[32m✔ production: extraction scales with labour (diminishing) and Wasteland yields nothing [90m(19.28263ms)[39m[39m
[32m✔ cascade: well supplied cells are fully satisfied; goods are conserved (no creation by buying) [90m(2.5918ms)[39m[39m
[32m✔ cascade is tier-first under a cash limit: subsistence is bought before comfort [90m(2.113835ms)[39m[39m
[32m✔ taxation: delivered = claimed x involuntary compliance; Wealth never negative [90m(3.860512ms)[39m[39m
[32m✔ Ledger: spending dial vs start-of-turn balance; never negative; unmet upkeep fraction [90m(2.166534ms)[39m[39m
[32m✔ requisition: delivered scaled by involuntary compliance, goods land in Government inventory [90m(3.105168ms)[39m[39m
[32m✔ polity: shortage accumulates existential grievance fast, then Question + momentum + rung; recovery decays slowly [90m(14.077721ms)[39m[39m
[32m✔ polity: Question exists iff grievance > compliance (independent of slate) [90m(0.741183ms)[39m[39m
[32m✔ credit: shortfall cells borrow from cash-rich cells via explicit obligation records (no anonymous debts) [90m(2.477468ms)[39m[39m
[32m✔ all four are registered as ungated, public Government events [90m(1.587155ms)[39m[39m
[32m✔ governmentSell: goods leave the inventory for the province warehouse, the last derived price goes to the Ledger; only what fits is sold; the fallback price is base × price level [90m(0.611834ms)[39m[39m
[32m✔ governmentSell: refused for a foreign province, too much, an unknown good, a cell actor [90m(0.191316ms)[39m[39m
[32m✔ governmentGrant: shared by population among the Country's covered cells into `provision`; a decaying Opinion modifier sized like a loss share; no Ledger flow; foreign cells untouched [90m(0.709394ms)[39m[39m
[32m✔ governmentGrant: refused without a scope, without stock, or with a scope that covers nobody [90m(0.22847ms)[39m[39m
[32m✔ inKind: takes granted goods over the alternatives in order, never more than the need, and leaves the rest [90m(0.263099ms)[39m[39m
[32m✔ mint: face = q × base / fineness goes to the Ledger and the coinage supply, the metal leaves the inventory; the issuer record is the face-weighted fineness; debasement raises the face [90m(0.366745ms)[39m[39m
[32m✔ mint: refused for no metal, fineness outside (0, 1], a non-positive quantity [90m(0.171747ms)[39m[39m
[32m✔ borrow: records this turn's request (replacing an earlier one); refused for a non-positive amount or a cell actor [90m(0.366328ms)[39m[39m
[32m✔ produceCCO: no committed units gives nothing [90m(2.489479ms)[39m[39m
[32m✔ produceCCO is linear in committed units (kb rev 2: no division by total units) [90m(1.214907ms)[39m[39m
[32m✔ produceCCO: poolUnmet[pool] = 0.5 halves that pool only [90m(0.362408ms)[39m[39m
[32m✔ Allocation Dial rows carry the entry pool tag [90m(0.543174ms)[39m[39m
[32m✔ poolUnmetFrom: only mandatory tagged rows, grants over floors per pool, met pools absent [90m(0.307565ms)[39m[39m
[32m✔ ledger: poolUnmet written per pool from tagged mandatory rows; replaced every turn; degrades produceCCO next turn [90m(18.407617ms)[39m[39m
[32m✔ ledger: no tagged rows leaves poolUnmet empty [90m(2.937479ms)[39m[39m
[32m✔ zones: an unrestricted border does not split a zone (zones are not bounded by Country borders) [90m(5.012776ms)[39m[39m
[32m✔ zones: a single-owner world is unchanged [90m(0.437493ms)[39m[39m
[32m✔ zones: an embargo or a ban on every good closes the border and splits the zone [90m(1.031469ms)[39m[39m
[32m✔ zones: partial restriction scales the pull but does not split above the floor [90m(0.491671ms)[39m[39m
[32m✔ zones: below zone.openFloor (0.1) a border counts as closed; above it, open [90m(0.965761ms)[39m[39m
[32m✔ zones: unowned land or water never pulls across an owner boundary [90m(0.444372ms)[39m[39m
[32m✔ zoneEdges: a split gives one edge between the two hubs; a merged zone has none [90m(0.587571ms)[39m[39m
[32m✔ borderOpenness: 1 unrestricted / same owner / unowned; 0 under embargo [90m(1.302807ms)[39m[39m
[32m✔ ownerTradeFactor agrees with treaties.tradeFactor for every good, in both directions [90m(1.045154ms)[39m[39m
[32m✔ the demo package validates without errors; the numbers-pass worklist lists placeholders [90m(41.745968ms)[39m[39m
[32m✔ patch engine: apply then inverse restores the documents exactly (objects and arrays) [90m(4.425764ms)[39m[39m
[32m✔ store: terrain painting clamps forestation, marks provinces manual, undo/redo, and a brush stroke (mergeKey) is ONE undo step [90m(166.656529ms)[39m[39m
[32m✔ validators catch broken data with a jump-to path [90m(233.030967ms)[39m[39m
[32m✔ setSurface to sea turns the province into an unowned, empty Sea province (every hex stays a province): presence, warehouse and river/pass edges go; the cell sums then need reseeding [90m(88.064388ms)[39m[39m
[32m✔ setSurface: sea <-> lake only changes waterBody; back to land makes a fresh Claimed/Frontier province [90m(63.980371ms)[39m[39m
[32m✔ generators: seedCells satisfies the sum constraints; derivedWaterSource follows the precedence (river first); normalisePresence fixes sums [90m(107.127752ms)[39m[39m
[32m✔ editor -> game round trip: a blank scenario from the template is valid, can be edited, saved, bundled, loaded and played headless [90m(1064.792288ms)[39m[39m
[32m✔ declare: a Government order, magnitude in (0, max], known needs; declaring again replaces; lifting removes [90m(3.051405ms)[39m[39m
[32m✔ Control up, Coordination and Observation down: the supplies are multiplied by (1 + m), (1 - m coordK) and (1 - m obsK) [90m(0.821034ms)[39m[39m
[32m✔ the cost of a turn is magnitude x (1 - acceptance) as a Fairness modifier on every cell; in a live crisis the same powers cost less than in calm [90m(4.289404ms)[39m[39m
[32m✔ no duration term: the same circumstances cost the same on turn 0 and on turn 5 (the only time dependence is the decay of modifiers already applied) [90m(0.919657ms)[39m[39m
[32m✔ step 6 charges the Country's cells before the slate; the readout shows the multipliers, the mean acceptance and the cost per turn; a Country without the powers pays nothing [90m(9.563317ms)[39m[39m
[32m✔ forms: declareEmergencyPowers builds {magnitude, addresses?}, refuses a magnitude of 0; liftEmergencyPowers has no parameters; both sit in Apparatus [90m(1.809853ms)[39m[39m
[32m✔ the slate query carries the Emergency Powers readout: inactive, then active after a declaration, then inactive after the lift; plain JSON, State untouched by the query [90m(1482.67738ms)[39m[39m
[32m✔ a cession whose province still belongs to the ceding side is carried out; the war ends and the Occupation of both sides is removed [90m(1.529275ms)[39m[39m
[32m✔ a cession whose province no longer belongs to the ceding side is struck and reported; the others still go through and the war still ends [90m(0.252468ms)[39m[39m
[32m✔ a cession without `from` is not checked (older callers); an empty peace changes nothing but the war [90m(0.276399ms)[39m[39m
[32m✔ resolveTurn is pure and deterministic; steps run in order; RNG only advances state [90m(3.30747ms)[39m[39m
[32m✔ gating: refusal blocks; forceThroughControl executes and registers entitlement loss [90m(0.775169ms)[39m[39m
[32m✔ scheduler: war declaration resolves at step 7 now and hostilities at step 4 next turn [90m(0.45013ms)[39m[39m
[32m✔ registry rejects threshold-bound types without targetScale [90m(0.363303ms)[39m[39m
[32m✔ the demo now carries Espionage labour, and the free pool is the labour not yet committed to operations or counter-intelligence [90m(37.980382ms)[39m[39m
[32m✔ threshold: binary, no refund, no benefit beyond it; scaled by the TARGET Region's population and never by the opponent's size [90m(250.891436ms)[39m[39m
[32m✔ overt propaganda exports the sender's Portrait into the target Region's cells, is open (no CB, sender known); covert pushes any point [90m(118.007273ms)[39m[39m
[32m✔ covert influence writes Opinion (target-agnostic) and injects Grievance into that Region only [90m(21.532351ms)[39m[39m
[32m✔ detection = Observation + counter-intelligence (additive); act detected at the concealment threshold, sender revealed only at the higher one [90m(19.373937ms)[39m[39m
[32m✔ revealing the sender gives the victim a CB (Rights for influence, Grievance for propaganda) and costs the sender Reputational Leverage; a merely detected act names nobody [90m(87.061175ms)[39m[39m
[32m✔ false flag: the blame lands on the apparent sender until detection reaches the false-flag threshold; seeing through it exposes the TRUE sender (Reputation + CB) [90m(20.1659ms)[39m[39m
[32m✔ actions: zero-sum Espionage labour, own-Region counter-intelligence, validation, lift; ops run each turn through the engine; Observation dial reallocates detection [90m(6675.152206ms)[39m[39m
[32m✔ whole run with standing operations is deterministic and keeps State sane [90m(16048.09043ms)[39m[39m
[32m✔ governmentSell, governmentGrant, mint and borrow build the params their actions validate [90m(3.08385ms)[39m[39m
[32m✔ proposeTreaty: a Merger names its senior, carries no axes and ignores picked axes [90m(0.526015ms)[39m[39m
[32m✔ defaultDebt (2026-12-07): blank creditor repudiates everything, a named one narrows it; the draft is not scoped and never errors [90m(0.412272ms)[39m[39m
[32m✔ defaultDebt creditor select (2026-12-08): "every creditor" first, then the Government's creditors from draftOptions.govDebts [90m(0.335905ms)[39m[39m
[32m✔ help texts corrected 2026-12-07: opening a Peace Conference is ungated, signing off is the war-Veto decision [90m(0.216655ms)[39m[39m
[32m✔ only the Government's own obligations count, summed per creditor cell, largest principal first [90m(1.631964ms)[39m[39m
[32m✔ ties break by creditor key; an unknown creditor cell reads as not foreign; no debts reads an empty list [90m(0.373516ms)[39m[39m
[32m✔ the rows feed the select options the way draftOptions builds them (labels: principal, arrears, foreign marker) [90m(0.273579ms)[39m[39m
[32m✔ the scope of a Question is the scope of its faction: one Region, several Regions, or cells from more than half of the Country's Regions [90m(3.838557ms)[39m[39m
[32m✔ the length and the assembly of a debate follow that scope: Region 1 turn in its Region's assembly; several Regions 3 and country-wide 5 turns in the Country's assembly [90m(24.058812ms)[39m[39m
[32m✔ handling is derived: debated (a petitioning cell, discussed), consulted (no Petition, discussed), ignored (not discussed) [90m(3.167836ms)[39m[39m
[32m✔ petition: a Question of a petitioning cell that nobody discusses takes a large, slowly decaying Fairness modifier on that cell ONCE after the grace; a cell without Petition has no clock [90m(3.51935ms)[39m[39m
[32m✔ an expired debate leaves the minor modifier, and a MODERATE one (petition.expiryMult) on a petitioning cell; a concession of comparable size leaves none [90m(1.222375ms)[39m[39m
[32m✔ persuade: needs a Question that is being discussed, a positive amount and a Ledger that can pay; the Ledger pays, the faction gets a decaying Opinion modifier, the debate records the concession [90m(1.511208ms)[39m[39m
[32m✔ the persuade form builds an order and is a registered Action type [90m(0.458803ms)[39m[39m
[32m✔ no Retinue Right -> no armed rung, however angry; with the Right the cell raises a bloc, a war side that is not a Country [90m(1667.388519ms)[39m[39m
[32m✔ rebel units fight on the same machinery: they are supplied from held territory and the Government can besiege/retake it [90m(28789.064078ms)[39m[39m
[32m✔ suppression: rebels destroyed -> war ends, held provinces released, retinue labour released, martial law on the member cells costs Control and expires [90m(49215.219977ms)[39m[39m
[32m✔ concession: the Government offers Rights/Duties terms at the Peace Conference; accepted -> entries applied, armies disbanded, war ended; an empty offer to independence-seekers is refused [90m(2238.919003ms)[39m[39m
[32m✔ concession by grievance addressed: if every member cell calms (rung 0) for civil.calm.turns the conflict ends without terms [90m(1933.064936ms)[39m[39m
[32m✔ secession: holding all home provinces free of Government armies for civil.secede.turns forms a new Country (Formation); armies and provinces pass to it; the world keeps running [90m(6144.094894ms)[39m[39m
[32m✔ peace terms that grant secession form the Country too (Formation is a peace-conference outcome) [90m(1491.285659ms)[39m[39m
[32m✔ an AI Government fights the bloc with the same Action API; whole run deterministic, no negative stocks [90m(28231.800237ms)[39m[39m
[32m✔ scope coverage and specificity (Region broader than Estate/Nation) [90m(1.789959ms)[39m[39m
[32m✔ Rights resolve by most specific scope; Estate vs Nation tie -> latest declared; silence undefined [90m(0.381408ms)[39m[39m
[32m✔ Control stacks additively [90m(0.198732ms)[39m[39m
[32m✔ ModifierStack decays, has no spend [90m(0.309939ms)[39m[39m
[32m✔ Allocation Dial: floors by priority, shortfall truncates lowest, surplus by ratio, cap overflow redistributes [90m(0.730734ms)[39m[39m
[32m✔ Spending dial: reserve floor protects balance from discretionary; mandatory may dip; sink keeps [90m(0.301493ms)[39m[39m
[32m✔ Threshold binary, no refund; types must declare targetScale [90m(0.325041ms)[39m[39m
[32m✔ ClaimLedger is zero-sum and all-or-nothing [90m(0.295669ms)[39m[39m
[32m✔ Rng deterministic and resumable [90m(0.379365ms)[39m[39m
[32m✔ schema: validates types/enums/refs, fills defaults, lists placeholders [90m(0.929356ms)[39m[39m
[32m✔ schema: 'any' type accepts anything [90m(0.192073ms)[39m[39m
[32m✔ the senior is the party that is not the lesser; Merger is a treaty kind; the keys have code defaults [90m(0.900221ms)[39m[39m
[32m✔ executeMerger: provinces, armies, blocs, occupations, Ledger and inventory, titular sets, the emptied shell and the record [90m(1.873192ms)[39m[39m
[32m✔ executeMerger: open wars pass to the senior; a war between the two and a duplicate of the senior's own war end [90m(0.357297ms)[39m[39m
[32m✔ executeMerger: Dependency treaties end quietly, other obligations are re-keyed, duplicates and pair treaties end, claims and CBs follow [90m(0.655247ms)[39m[39m
[32m✔ strategic readouts (contiguity, population, military) and the Dependency that forbids sovereignty [90m(0.577182ms)[39m[39m
[32m✔ the absorbed Government's debts pass to the senior; other debtors and the senior's own debts are untouched [90m(1.99582ms)[39m[39m
[32m✔ a record the senior already owes the same creditor absorbs the incoming one (principal and arrears add up) [90m(0.28104ms)[39m[39m
[32m✔ the lesser's pending borrow request lapses; a state with no economy block does not fail [90m(0.217182ms)[39m[39m
[32m✔ share and coreStrength: share is derived from counts; strength = people x share^exp (a big AND concentrated presence) [90m(1.711677ms)[39m[39m
[32m✔ influence: the strongest core seen through exp(-distance / lambda); nothing for an unknown province or a Nation without people [90m(0.422577ms)[39m[39m
[32m✔ cores: the local maxima of strength over the province graph (several allowed, a diaspora core too); a plateau has one core, the lowest id [90m(0.563077ms)[39m[39m
[32m✔ nonTitularCost: titular.cost x size x concentration for a Nation that is not titular in its Country; 0 for a titular one and while the key is 0 [90m(0.541646ms)[39m[39m
[32m✔ setTitularNations: validated (known Nations, at least one, no repeat, a real change); applied as the Country's set, with a decaying Prestige modifier for a newly titular Nation [90m(1418.994072ms)[39m[39m
[32m✔ the Identity/Autonomy grievance of a non-titular Nation's cell rises with titular.cost; with the key at 0 nothing changes [90m(3977.922008ms)[39m[39m
[32m✔ opening: one open session per pair, none with oneself or an unknown Country, walk-out stored below the approval level [90m(2.017433ms)[39m[39m
[32m✔ the table: the editor signs off, an edit clears the other side, only the owner removes a term, accept needs terms [90m(1.248631ms)[39m[39m
[32m✔ term checks: Sanction, unknown or post-alpha axis, overlord / senior / guarantor outside the pair, identical term [90m(0.598095ms)[39m[39m
[32m✔ alliance chain on the table: a higher link replaces the lower ones and a lower one is refused; Coalition and Guarantee are outside the chain [90m(0.788113ms)[39m[39m
[32m✔ satisfaction is the mean treaty stance over the terms; an empty table reads 0; the readout carries the meter [90m(1.385984ms)[39m[39m
[32m✔ step 7: an AI side signs off at the approval level; both signed -> the terms are installed and the session closes; a player side must sign [90m(1.384974ms)[39m[39m
[32m✔ step 7: a side below its walk-out threshold withdraws by itself [90m(0.398906ms)[39m[39m
[32m✔ the withdrawal mark: only the stronger party leaves one, negative, on the OTHER Country's stack toward the withdrawer; a tie or the weaker leaves none [90m(0.478664ms)[39m[39m
[32m✔ after a withdrawal a new session starts from scratch; a closed session accepts no more edits; merged parties close the session; old closed sessions are pruned [90m(1.62759ms)[39m[39m
[32m✔ the negotiation forms are in the Diplomacy group and build their action params [90m(3.274062ms)[39m[39m
[32m✔ putTerm: the term body is the treaty body of proposeTreaty, with me/them resolved against the session's counterpart [90m(0.692168ms)[39m[39m
[32m✔ `negotiations` query: open sessions first (newest first), numbers rounded, the meter and the result kept [90m(0.569157ms)[39m[39m
[32m✔ opening: an active war between two Countries, one conference per war, NOT gated (only signing off is); a treaty session of the pair stays possible [90m(3.271305ms)[39m[39m
[32m✔ the war Veto gates SIGNING OFF a peace deal (not a treaty session, not editing); the holders judge relief for ending the war and the cost of a cession to the Region it lies in [90m(1.712498ms)[39m[39m
[32m✔ in a Peace Conference editing signs NOBODY off (it clears both sign-offs); in a treaty session the editor still signs off [90m(0.949072ms)[39m[39m
[32m✔ peace terms: Cede (the province of the other party, a party as recipient) and the treaty kinds without Sanction and Merger; the class defaults to obligatory [90m(0.766487ms)[39m[39m
[32m✔ satisfaction = the peace evaluation of the OBLIGATORY terms of both stacks; optional terms do not move it [90m(0.961889ms)[39m[39m
[32m✔ conclusion: the AI accepts each optional term on its own; obligatory and accepted optional terms are installed, cessions and the end of the war go through enactPeace [90m(1.145835ms)[39m[39m
[32m✔ an AI side signs off a Peace Conference only when the war Veto would not refuse the deal it would sign (the optional terms it accepted included) [90m(0.416989ms)[39m[39m
[32m✔ a player recipient names the optional terms it accepts; none named accepts all; editing clears the acceptances [90m(0.475943ms)[39m[39m
[32m✔ conclusion re-checks the cessions: a Cede whose province no longer belongs to the ceding side is struck, the rest is installed and the war still ends [90m(0.671692ms)[39m[39m
[32m✔ a white peace: an empty table can be signed and concludes when the AI side is satisfied; the readout names it (derived from the table, never stored) [90m(0.554248ms)[39m[39m
[32m✔ white peace readout: an optional-only table reads white peace until an optional term is accepted; an obligatory term or a withdrawal ends it [90m(0.68422ms)[39m[39m
[32m✔ walk-out and the end of the war: a side below its threshold withdraws (the stronger one leaves a mark); a conference whose war ended closes without a mark [90m(0.534441ms)[39m[39m
[32m✔ forms: openPeaceConference, Cede and class in putTerm, the optional-term list of acceptTerms [90m(0.857172ms)[39m[39m
[32m✔ Mobility: needs the Right AND a Government gap; moves pro-rata stocks; population conserved; reactions target the Government [90m(3.358126ms)[39m[39m
[32m✔ Mobility: a too-small prestige gap blocks; revoking the Right stops flow but never reverts movers [90m(0.890334ms)[39m[39m
[32m✔ Demotion: only on negative net position and with compliance; closest prestige below; debt follows; Control gain; heavy opinion hit [90m(2.421271ms)[39m[39m
[32m✔ Rights/Duties reform action: sets scoped entries, most specific wins, null removes; unknown ids rejected, not thrown [90m(21.723317ms)[39m[39m
[32m✔ pipeline: reform + gap orders drive Mobility end to end; population conserved; deterministic [90m(28.94369ms)[39m[39m
[32m✔ Convergence: trigger is checklist distance 0 (a Council seat blocks it); declared route merges at step 8 and conserves everything [90m(9.91017ms)[39m[39m
[32m✔ Convergence: estate-forced route (top rung, defiance) runs the same merge; a later reform reverses it by pro-rata split [90m(5.941189ms)[39m[39m
[32m✔ propaganda (fast): bounded, never overshoots the ideal, reversible past the baseline sign, competing pushes add [90m(3.2427ms)[39m[39m
[32m✔ propaganda commitment: zero-sum with ordinary Teaching/Culture use; Government draws on its amalgam; Teaching moves the baseline; lift ends it [90m(13.030084ms)[39m[39m
[32m✔ counterPropaganda: a pushed cell with free Culture labour pulls itself back toward its baseline [90m(1.117226ms)[39m[39m
[32m✔ Teaching: moves labour toward the Profile, conserves headcount, never past target, committed labour untouched, extinct pools unreachable [90m(26.356246ms)[39m[39m
[32m✔ Teaching: Nation affinity biases the split; directed Teaching removes retraining capacity [90m(0.52068ms)[39m[39m
[32m✔ demo scenario, 25 turns with Mobility + Demotion + propaganda ordered: invariants hold and runs are deterministic [90m(42115.225968ms)[39m[39m
[32m✔ readPolityQueue: requisition hit = req.opinionHit x burden (share of the cell's output taken); drained [90m(2.529795ms)[39m[39m
[32m✔ readPolityQueue: a requisition that took nothing is no hit [90m(0.402566ms)[39m[39m
[32m✔ readPolityQueue: a credit default hits the creditor (Opinion and Fairness grievance) by its loss share; drained [90m(0.567445ms)[39m[39m
[32m✔ readPolityQueue: empty or missing queues are fine [90m(0.359539ms)[39m[39m
[32m✔ turn: a delivered requisition lands an Opinion hit on every requisitioned cell; a bigger take hits harder [90m(21.131937ms)[39m[39m
[32m✔ turn: without Control nothing is delivered, so there is no requisition hit [90m(4.08693ms)[39m[39m
[32m✔ turn: an obligation past the arrears limit defaults and hits the creditor [90m(3.363609ms)[39m[39m
[32m✔ the constant is 0.01 (authored) and f is the shortage of subsistence, else the abundance of comfort [90m(37.847129ms)[39m[39m
[32m✔ abundance: +1% x comfort satisfaction; the province stock and Nation presence grow by exactly the cell's change [90m(25.083611ms)[39m[39m
[32m✔ shortage: population falls by 1% x the subsistence shortfall, drawn from the Nation's presence [90m(30.576926ms)[39m[39m
[32m✔ growth is bounded by max_population_density; Wasteland takes nothing; decrease is never bounded [90m(63.333094ms)[39m[39m
[32m✔ committed labour (armies, retinues) neither breeds nor starves; free labour scales with the population [90m(30.977984ms)[39m[39m
[32m✔ 40 turns of the demo: density ceilings, presence <= population, and the Nation x Region population sums all keep holding [90m(31150.037022ms)[39m[39m
[32m✔ pop.growth = 0 switches it off exactly [90m(2420.585294ms)[39m[39m
[32m✔ migration keeps the total: growth off, migration on, 20 turns of the demo [90m(13380.556334ms)[39m[39m
[32m✔ actionRecord: public Government acts of this Country, signed by their loads; covert, cell, other-Country and unknown acts are ignored [90m(2.227919ms)[39m[39m
[32m✔ actionRecord: the realized direction on the entry (loads) wins over the type's static load; empty loads are silent [90m(0.442147ms)[39m[39m
[32m✔ actionRecord fades with age [90m(0.350431ms)[39m[39m
[32m✔ observedPortrait: scaled by awareness, squashed into (-1,+1) [90m(0.711554ms)[39m[39m
[32m✔ alignment: an aligned cell gains (scaled by opinion.alignGain), an opposed one loses, a silent record changes nothing [90m(0.957776ms)[39m[39m
[32m✔ opinionGov and compliance carry opinion.align x alignment: serving the cell's ideal raises them, opposing it lowers them [90m(1.153898ms)[39m[39m
[32m✔ the structural requisition hit is this channel, and direction matters: raising the take hurts an Investment-leaning cell, lifting it pleases it [90m(0.855174ms)[39m[39m
[32m✔ axisShift: a tax rise is Extraction, a cut is Investment, no change is silent [90m(1.699408ms)[39m[39m
[32m✔ axisShift: a bigger requisition is Extraction, a smaller or lifted one is Investment [90m(0.550262ms)[39m[39m
[32m✔ engine: the Decision Log entry carries the action id and the realized direction, taken before the law changed [90m(16.375163ms)[39m[39m
[32m✔ portrait: missing baseline reads as the amalgam, a stored baseline wins [90m(0.838329ms)[39m[39m
[32m✔ reinforcePortrait pushes onto the stack, the readout clamps to +-1, ticking decays the stack [90m(0.611363ms)[39m[39m
[32m✔ a Government act reinforces its own Portrait toward the pole it acts on: a tax rise toward Extraction, a cut toward Investment (covert acts count too) [90m(8.018406ms)[39m[39m
[32m✔ cap 1: one listed Question is debated (a slot of the Government), the other WAITS and is not addressed, so its momentum keeps rising [90m(11.641939ms)[39m[39m
[32m✔ cap 2 (from Coordination): both are debated; the cap follows the Region's Coordination and is at least 1 [90m(0.997833ms)[39m[39m
[32m✔ agenda: a Petition holder claims a share of the slots and opens its own Questions; the Government keeps the rest; with a cap of 1 the ordering (Petition multiplier) decides [90m(1.435686ms)[39m[39m
[32m✔ an extension keeps the slot; lifting it ends the debate (expired) and frees the slot for the waiting Question [90m(1.88883ms)[39m[39m
[32m✔ economics.produceCCOByRegion: the Regions of a Country add up to the Country's envelope, per axis [90m(4453.272613ms)[39m[39m
[32m✔ the slate query: plain JSON, with statuses, assemblies, extensions and colonization; a real run keeps the books [90m(4057.696299ms)[39m[39m
[32m✔ forms: resettlement, expulsion, free colonization, capital, reorganization and the debate extensions build orders; every one is a registered Action type [90m(25.863119ms)[39m[39m
[32m✔ free colonization: without the commitment only the frontier pull acts; with it the pull rises and each arriving settler is paid from the Government ledger to the arriving cells [90m(3.559724ms)[39m[39m
[32m✔ free colonization lapses while the ledger is empty; arrivals in settled provinces are never paid [90m(0.563305ms)[39m[39m
[32m✔ free colonization: validate needs a Government order with a positive incentive; lifting removes only your own commitment [90m(1.010496ms)[39m[39m
[32m✔ momentum: an unaddressed Question rises as before [90m(1.32131ms)[39m[39m
[32m✔ momentum: listed on the slate (attention) the rise is frozen and a debate starts; when the debate ends the rise resumes although it is still listed [90m(2.582242ms)[39m[39m
[32m✔ momentum: a routine Question in standing administration counts as addressed; the momentum it already has still decays [90m(0.593648ms)[39m[39m
[32m✔ slate readout: an open debate that the slate no longer lists reads as debate; a Question nobody took up is unaddressed [90m(0.912551ms)[39m[39m
[32m✔ scope syntax: the six kinds + empire, and the impossible (Nation, Estate) pair is an error, not a guess [90m(1.739804ms)[39m[39m
[32m✔ forms: scope-aware drafts carry the chosen Scope; every form builds with its own defaults; JSON/number parsing; gating info [90m(97.873362ms)[39m[39m
[32m✔ queries are read-only, JSON-serialisable and consistent with State [90m(1123.544985ms)[39m[39m
[32m✔ Laws matrix: a scoped reform shows up as an override in exactly that column [90m(936.056235ms)[39m[39m
[32m✔ preview: validation, gating verdicts (who would refuse), foreign DomainVeto; orders can be queued and removed [90m(99.15229ms)[39m[39m
[32m✔ world readouts: pair sheet, mirror and treaties reflect Diplomacy State [90m(129.805705ms)[39m[39m
[32m✔ movement graph: Mountain interior blocked unless pass; paths exist elsewhere [90m(38.008786ms)[39m[39m
[32m✔ declareWar: executes (no Veto.war holder), schedules effects: active only after hostilitiesBegin; unknown target rejected [90m(1925.814801ms)[39m[39m
[32m✔ fieldUnits: commits labour, consumes weapons, creates an army; invalid orders are rejected with reasons [90m(1784.817519ms)[39m[39m
[32m✔ battle: the larger, better-supplied army wins; casualties come out of origin cells; war harm and score are logged; loser retreats or dies [90m(3834.456997ms)[39m[39m
[32m✔ siege -> occupation -> peace: capture raises security grievance; ratified peace cedes the province and Regions re-derive with totals conserved [90m(5600.902595ms)[39m[39m
[32m✔ peace is refused when the other side is strong and not exhausted [90m(2212.842416ms)[39m[39m
[32m✔ war run (25 turns) is deterministic and keeps invariants [90m(31062.274203ms)[39m[39m
[32m✔ AI Government (same Action API) raises and marches an army once war is on; run stays deterministic [90m(12862.887314ms)[39m[39m
[32m✔ every hex is a province: 25 x 20 = 500, terrain from the ten-terrain set [90m(1.209426ms)[39m[39m
[32m✔ deterministic per seed, different between seeds [90m(72.953597ms)[39m[39m
[32m✔ Sea provinces: no forestation, no anchor, a waterBody kind; land provinces have none [90m(0.753327ms)[39m[39m
[32m✔ forestation stays inside the kb ceiling of its terrain [90m(0.684974ms)[39m[39m
[32m✔ lakes are small and enclosed; seas are the rest [90m(0.31074ms)[39m[39m
[32m✔ water source: land next to a lake is river-adjacent (river first), else next to a sea is coastal [90m(2.680558ms)[39m[39m
[32m✔ starting-population anchors: Grassland 10,000, Taiga and Mountain 1,000, the rest scaled, never below the floor [90m(0.430019ms)[39m[39m
[32m✔ balance sanity (placeholder bounds): land share, several landmasses, most terrains present, no isolated land specks [90m(2.37648ms)[39m[39m
[32m✔ odd-r neighbours are symmetric and distance matches [90m(10.045051ms)[39m[39m
[32m✔ mountain interior edges blocked unless pass; mountain<->other open [90m(0.310664ms)[39m[39m
[32m✔ regions: contiguous, same owner, 6-8 hexes, deterministic, stable under unrelated change [90m(17.487734ms)[39m[39m
[32m✔ fracture split by Nations presence preserves extensive totals; merge sums [90m(0.984094ms)[39m[39m
[32m✔ migration: people move toward the Region with better satisfaction; stocks follow pro rata, nothing is created or lost [90m(4.229297ms)[39m[39m
[32m✔ migration: equal satisfaction means no flow; a Region never pulls from a better one [90m(2.846114ms)[39m[39m
[32m✔ migration: a Movement autonomy Right that is false blocks it; so does a LaborMigrationBan between the two owners [90m(2.004786ms)[39m[39m
[32m✔ migration into a Region without the Nation's cell creates it, keeping Nation and Estate [90m(0.536917ms)[39m[39m
[32m✔ moveCohort: capped by presence and room; a Wasteland province becomes Frontier and then Settled by the people living there; water needs the capability flag [90m(0.772959ms)[39m[39m
[32m✔ settle (cell action): proposes the frontier province of its own Country, utility needs crowding, validate respects the Settlement Right, apply queues and step 8 pays and moves [90m(1.435325ms)[39m[39m
[32m✔ direct resettlement: planned (preview), queued, applied; stocks follow, the source cell takes an opinion hit, bad orders are rejected with reasons [90m(1.224128ms)[39m[39m
[32m✔ Expulsion: needs a bordering province of another Country and no LaborMigrationBan; confiscates a share to the Government; the expelled cell takes the hit; kin states get a Rights CB [90m(1.006357ms)[39m[39m
[32m✔ a resettlement through a real turn: queued by the order, applied at step 8; a Reorganization-free turn keeps the books; a stale order is dropped whole [90m(21.462161ms)[39m[39m
[32m✔ step 8 runs migration after growth (and before queued moves); the whole pass is deterministic [90m(1.851142ms)[39m[39m
[32m✔ split: new ids for every part, capitals recorded, the old id replaced, the input untouched [90m(2.679783ms)[39m[39m
[32m✔ split: rejected unless the parts partition the Region, are contiguous, have a capital inside, and the Region is the actor's [90m(0.878294ms)[39m[39m
[32m✔ merge: adjacent Regions of the actor become one new Region with the named capital; non-adjacent, foreign or capital-less merges are rejected [90m(0.559361ms)[39m[39m
[32m✔ move: a province changes Region while both stay contiguous; the donor's stored capital cannot leave unannounced [90m(0.486627ms)[39m[39m
[32m✔ ops chain: a Region made by one op can be used by the next; targets() follows the chain [90m(1.105408ms)[39m[39m
[32m✔ retargetLaws: a removed Region's entries are copied to its successors (all scope kinds with a region); merges keep the later Duty and the larger Requisition [90m(0.76942ms)[39m[39m
[32m✔ regionCapitalOf: the stored capital while valid, else the most populous province (ties by id) [90m(0.354247ms)[39m[39m
[32m✔ a Reorganization through a real turn: queued by the order, applied at step 8; cells, laws and capitals follow; the next turn runs [90m(18.520541ms)[39m[39m
[32m✔ a bad Reorganization is rejected with its reasons, not thrown; an order that stops being valid before step 8 is dropped whole [90m(9.394236ms)[39m[39m
[32m✔ setRegionCapital: stored at once for a province of the actor's Region; anything else is rejected [90m(13.13849ms)[39m[39m
[32m✔ the ruleset has ten terrains with Sea (a water terrain), water capability and traversal; Grassland carries 10x the people of Taiga [90m(2.99957ms)[39m[39m
[32m✔ the generated terrain becomes a world document with every hex a province; water provinces are unowned Wasteland with a waterBody and a derived hex surface [90m(66.010124ms)[39m[39m
[32m✔ the schema accepts the world document (waterBody, Sea terrain) and the validators find no water problem in it [90m(11.741032ms)[39m[39m
[32m✔ validators: a hex without a province, a wrong surface, a Sea province without waterBody, an owned or inhabited water province, a land province with a waterBody, a ruleset without Sea [90m(23.104487ms)[39m[39m
[32m✔ war graph: armies on foot cannot enter or cross a Sea or lake province; land steps cost 1; without the traversal data nothing changes [90m(0.836766ms)[39m[39m
[34mℹ tests 339[39m
[34mℹ suites 0[39m
[34mℹ pass 339[39m
[34mℹ fail 0[39m
[34mℹ cancelled 0[39m
[34mℹ skipped 0[39m
[34mℹ todo 0[39m
[34mℹ duration_ms 468335.659363[39m
