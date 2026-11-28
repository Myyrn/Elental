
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
[32m✔ gating: a Veto holder refuses a costly law; forcing it through registers entitlement loss that decays [90m(2711.533112ms)[39m[39m
[32m✔ gating: no covering Right means the action simply executes; a relief (tax cut) is approved [90m(714.437619ms)[39m[39m
[32m✔ cell actions: below the rung nothing is available; at rung 2 an angry, uncoerced cell refuses tax; Control suppresses it [90m(92.129588ms)[39m[39m
[32m✔ taxRefusal reduces delivered tax; hoarding withholds goods and releases them when it stops [90m(2914.913842ms)[39m[39m
[32m✔ buildTradeInfra: rich cells invest unprompted; infrastructure decays without upkeep [90m(595.141114ms)[39m[39m
[32m✔ factions are derived per issue from live Questions and carry Weight-aggregated momentum [90m(168.637055ms)[39m[39m
[32m✔ long run (40 turns) with acting cells keeps invariants and stays deterministic [90m(62534.935904ms)[39m[39m
[32m✔ demo package loads: 140 provinces (every hex, water included), sea/lake hexes are unowned Sea provinces, regions 6-12 hexes, cells reference real regions [90m(39.92105ms)[39m[39m
[32m✔ real Action pipeline: setTaxLaw changes the law, placeRequisition fills Government inventory, bad order is rejected not thrown [90m(3116.374996ms)[39m[39m
[32m✔ 20 turns: invariants hold (Wealth >= 0, Ledger >= 0, grievance/satisfaction in [0,1], population within the 1%-per-turn growth bound) [90m(14548.595673ms)[39m[39m
[32m✔ determinism: two runs of the same scenario give identical state [90m(6653.204918ms)[39m[39m
[32m✔ an expired debate leaves a minor decaying Fairness modifier ONCE on every cell of the faction that raised the Question, then the usual mechanics continue [90m(3.299237ms)[39m[39m
[32m✔ a Question that was never taken up has no debate to expire: no modifier [90m(0.518411ms)[39m[39m
[32m✔ extendDebates: validate needs a Government order for a live Question of your Country that is being debated; one extension per Question; liftExtendDebates needs your own [90m(1.338411ms)[39m[39m
[32m✔ extendDebates: the freeze goes on, and the same share of Control and Coordination is taken: s0 x k^2, growing each turn beyond the natural timespan; lifting it ends the debate (expired) [90m(1.070078ms)[39m[39m
[32m✔ extendDebates lapses when the share can no longer be paid; several extensions add up, capped at 1 [90m(1.223543ms)[39m[39m
[32m✔ step 5 drops the debate record and the extension of a Question that is no longer live (resolved or faded: no modifier) [90m(1.941698ms)[39m[39m
[32m✔ proposeAnswer: a Government order on a Question that is debated in an assembly; one answer per debate, replaceable; not Persuasion; the act must be valid [90m(9.857334ms)[39m[39m
[32m✔ two thirds of the voting Weight decide a debate; half does not; the act is queued as an answer and the debate ends RESOLVED (freeze over, no modifier, slot freed, extension dropped) [90m(19.135872ms)[39m[39m
[32m✔ nothing may gate it: a covering Veto holder who refuses blocks the decision even above the bar; one who approves does not [90m(3.593667ms)[39m[39m
[32m✔ with no voters the Government answers alone: the act is adopted at once if nothing gates it [90m(1.13159ms)[39m[39m
[32m✔ an adopted answer runs as an ordinary Government action at the NEXT step 2 and the queue of answers is emptied [90m(14.332193ms)[39m[39m
[32m✔ the entitlement size measure is the act's impact: loss = cost, gain = relief; a Right as a concession = concession.rightK × the mean gain over the faction, loss not subtracted [90m(0.694134ms)[39m[39m
[32m✔ a Right granted during a debate counts as a concession (module hook before the act applies); Persuasion and acts outside a debate do not; a comparable concession leaves no expiry modifier [90m(1.115073ms)[39m[39m
[32m✔ the proposeAnswer form builds an order; the Action type is registered; both new tuning keys exist [90m(0.408291ms)[39m[39m
[32m✔ state shape: no stored aggregate of Leverage; the four categories are readouts, scope = a Country or an alliance bloc [90m(253.142056ms)[39m[39m
[32m✔ Reputational Leverage: decaying per-(observer, subject) stack, separate from everything else; an active Alliance adds a standing bonus as a readout [90m(26.919604ms)[39m[39m
[32m✔ proposals: an AI recipient decides at once; a player recipient answers; Dependency burdens are refused; identical pending proposals are rejected [90m(3429.128878ms)[39m[39m
[32m✔ ratification consults the treaty Veto holders like any gated act: a cell holding Veto.treaty can refuse what the Government accepts [90m(1293.332953ms)[39m[39m
[32m✔ CBs: state-based while the fact holds (occupation, no timer); structural derived (claims, nationalism, militaristic); event-based decay and persistence scales with tier [90m(39.860706ms)[39m[39m
[32m✔ Sanctions: ad hoc ones give the target a Grievance CB, great-power-backed ones do not; stripsCB removes external recognition of the target's CBs [90m(1867.663257ms)[39m[39m
[32m✔ overreach is judged against the goals claimed and applied PER OBSERVER, scaled by closeness to the victim — never global [90m(1290.042847ms)[39m[39m
[32m✔ war chain = treaty-graph propagation: Guarantee and Defensive defend, StandingOffensive/Coalition follow the attacker, Defensive needs a recognised cause, treaties forbid wars between partners [90m(3084.604117ms)[39m[39m
[32m✔ denouncing a treaty is a broken promise: reputation loss with the other party, an event-based CB held by the wronged party; lifting a Sanction is no breach [90m(1777.428889ms)[39m[39m
[32m✔ axis hooks: MilitaryCap bounds fielding, ResourceExportBan/TradeAccess zero the edge, DomainVeto is a foreign Veto that cannot be forced, ForeignPolicy needs the grantee's consent [90m(4386.675999ms)[39m[39m
[32m✔ recognition route: rebels take it (independence goal / refused), a foreign Government recognises, backing secession is CB-generating against the parent, a Guarantee pulls the guarantor into the war [90m(15644.303491ms)[39m[39m
[32m✔ recognition is only open to rebels who took the route (a concession-seeking bloc is not recognisable until refused); AI kin-states recognise and guarantee on their own [90m(6690.698657ms)[39m[39m
[32m✔ FacilitationGrant: a real zero-sum transfer of a good from the grantor's warehouse to a bloc's held province [90m(1331.761057ms)[39m[39m
[32m✔ demo run: diplomacy orders mid-run keep the world consistent and deterministic [90m(24335.905525ms)[39m[39m
[32m✔ turn runs end-to-end; deterministic and pure [90m(18.495097ms)[39m[39m
[32m✔ production: extraction scales with labour (diminishing) and Wasteland yields nothing [90m(18.985452ms)[39m[39m
[32m✔ cascade: well supplied cells are fully satisfied; goods are conserved (no creation by buying) [90m(2.633984ms)[39m[39m
[32m✔ cascade is tier-first under a cash limit: subsistence is bought before comfort [90m(1.977342ms)[39m[39m
[32m✔ taxation: delivered = claimed x involuntary compliance; Wealth never negative [90m(3.806464ms)[39m[39m
[32m✔ Ledger: spending dial vs start-of-turn balance; never negative; unmet upkeep fraction [90m(2.15567ms)[39m[39m
[32m✔ requisition: delivered scaled by involuntary compliance, goods land in Government inventory [90m(3.196633ms)[39m[39m
[32m✔ polity: shortage accumulates existential grievance fast, then Question + momentum + rung; recovery decays slowly [90m(13.068796ms)[39m[39m
[32m✔ polity: Question exists iff grievance > compliance (independent of slate) [90m(1.66034ms)[39m[39m
[32m✔ credit: shortfall cells borrow from cash-rich cells via explicit obligation records (no anonymous debts) [90m(3.506917ms)[39m[39m
[32m✔ produceCCO: no committed units gives nothing [90m(2.548691ms)[39m[39m
[32m✔ produceCCO is linear in committed units (kb rev 2: no division by total units) [90m(1.224539ms)[39m[39m
[32m✔ produceCCO: poolUnmet[pool] = 0.5 halves that pool only [90m(0.353295ms)[39m[39m
[32m✔ Allocation Dial rows carry the entry pool tag [90m(0.519178ms)[39m[39m
[32m✔ poolUnmetFrom: only mandatory tagged rows, grants over floors per pool, met pools absent [90m(0.295733ms)[39m[39m
[32m✔ ledger: poolUnmet written per pool from tagged mandatory rows; replaced every turn; degrades produceCCO next turn [90m(15.802633ms)[39m[39m
[32m✔ ledger: no tagged rows leaves poolUnmet empty [90m(3.885971ms)[39m[39m
[32m✔ zones: an unrestricted border does not split a zone (zones are not bounded by Country borders) [90m(10.159818ms)[39m[39m
[32m✔ zones: a single-owner world is unchanged [90m(0.623131ms)[39m[39m
[32m✔ zones: an embargo or a ban on every good closes the border and splits the zone [90m(1.316319ms)[39m[39m
[32m✔ zones: partial restriction scales the pull but does not split above the floor [90m(0.750761ms)[39m[39m
[32m✔ zones: below zone.openFloor (0.1) a border counts as closed; above it, open [90m(1.591838ms)[39m[39m
[32m✔ zones: unowned land or water never pulls across an owner boundary [90m(0.613567ms)[39m[39m
[32m✔ zoneEdges: a split gives one edge between the two hubs; a merged zone has none [90m(0.962386ms)[39m[39m
[32m✔ borderOpenness: 1 unrestricted / same owner / unowned; 0 under embargo [90m(1.34807ms)[39m[39m
[32m✔ ownerTradeFactor agrees with treaties.tradeFactor for every good, in both directions [90m(3.151237ms)[39m[39m
[32m✔ the demo package validates without errors; the numbers-pass worklist lists placeholders [90m(44.638501ms)[39m[39m
[32m✔ patch engine: apply then inverse restores the documents exactly (objects and arrays) [90m(4.639703ms)[39m[39m
[32m✔ store: terrain painting clamps forestation, marks provinces manual, undo/redo, and a brush stroke (mergeKey) is ONE undo step [90m(203.672189ms)[39m[39m
[32m✔ validators catch broken data with a jump-to path [90m(362.816723ms)[39m[39m
[32m✔ setSurface to sea turns the province into an unowned, empty Sea province (every hex stays a province): presence, warehouse and river/pass edges go; the cell sums then need reseeding [90m(213.441641ms)[39m[39m
[32m✔ setSurface: sea <-> lake only changes waterBody; back to land makes a fresh Claimed/Frontier province [90m(142.982518ms)[39m[39m
[32m✔ generators: seedCells satisfies the sum constraints; derivedWaterSource follows the precedence (river first); normalisePresence fixes sums [90m(189.099174ms)[39m[39m
[32m✔ editor -> game round trip: a blank scenario from the template is valid, can be edited, saved, bundled, loaded and played headless [90m(1077.089753ms)[39m[39m
[32m✔ declare: a Government order, magnitude in (0, max], known needs; declaring again replaces; lifting removes [90m(2.781544ms)[39m[39m
[32m✔ Control up, Coordination and Observation down: the supplies are multiplied by (1 + m), (1 - m coordK) and (1 - m obsK) [90m(0.543144ms)[39m[39m
[32m✔ the cost of a turn is magnitude x (1 - acceptance) as a Fairness modifier on every cell; in a live crisis the same powers cost less than in calm [90m(2.351227ms)[39m[39m
[32m✔ no duration term: the same circumstances cost the same on turn 0 and on turn 5 (the only time dependence is the decay of modifiers already applied) [90m(0.809848ms)[39m[39m
[32m✔ step 6 charges the Country's cells before the slate; the readout shows the multipliers, the mean acceptance and the cost per turn; a Country without the powers pays nothing [90m(12.39195ms)[39m[39m
[32m✔ resolveTurn is pure and deterministic; steps run in order; RNG only advances state [90m(5.370375ms)[39m[39m
[32m✔ gating: refusal blocks; forceThroughControl executes and registers entitlement loss [90m(0.772787ms)[39m[39m
[32m✔ scheduler: war declaration resolves at step 7 now and hostilities at step 4 next turn [90m(0.444126ms)[39m[39m
[32m✔ registry rejects threshold-bound types without targetScale [90m(0.25188ms)[39m[39m
[32m✔ the demo now carries Espionage labour, and the free pool is the labour not yet committed to operations or counter-intelligence [90m(50.535612ms)[39m[39m
[32m✔ threshold: binary, no refund, no benefit beyond it; scaled by the TARGET Region's population and never by the opponent's size [90m(258.594574ms)[39m[39m
[32m✔ overt propaganda exports the sender's Portrait into the target Region's cells, is open (no CB, sender known); covert pushes any point [90m(104.96285ms)[39m[39m
[32m✔ covert influence writes Opinion (target-agnostic) and injects Grievance into that Region only [90m(29.347127ms)[39m[39m
[32m✔ detection = Observation + counter-intelligence (additive); act detected at the concealment threshold, sender revealed only at the higher one [90m(19.810459ms)[39m[39m
[32m✔ revealing the sender gives the victim a CB (Rights for influence, Grievance for propaganda) and costs the sender Reputational Leverage; a merely detected act names nobody [90m(95.099691ms)[39m[39m
[32m✔ false flag: the blame lands on the apparent sender until detection reaches the false-flag threshold; seeing through it exposes the TRUE sender (Reputation + CB) [90m(18.405093ms)[39m[39m
[32m✔ actions: zero-sum Espionage labour, own-Region counter-intelligence, validation, lift; ops run each turn through the engine; Observation dial reallocates detection [90m(7120.915401ms)[39m[39m
[32m✔ whole run with standing operations is deterministic and keeps State sane [90m(17835.424203ms)[39m[39m
[32m✔ the scope of a Question is the scope of its faction: one Region, several Regions, or cells from more than half of the Country's Regions [90m(3.863747ms)[39m[39m
[32m✔ the length and the assembly of a debate follow that scope: Region 1 turn in its Region's assembly; several Regions 3 and country-wide 5 turns in the Country's assembly [90m(13.087493ms)[39m[39m
[32m✔ handling is derived: debated (a petitioning cell, discussed), consulted (no Petition, discussed), ignored (not discussed) [90m(1.993397ms)[39m[39m
[32m✔ petition: a Question of a petitioning cell that nobody discusses takes a large, slowly decaying Fairness modifier on that cell ONCE after the grace; a cell without Petition has no clock [90m(1.250187ms)[39m[39m
[32m✔ an expired debate leaves the minor modifier, and a MODERATE one (petition.expiryMult) on a petitioning cell; a concession of comparable size leaves none [90m(1.650726ms)[39m[39m
[32m✔ persuade: needs a Question that is being discussed, a positive amount and a Ledger that can pay; the Ledger pays, the faction gets a decaying Opinion modifier, the debate records the concession [90m(0.837537ms)[39m[39m
[32m✔ the persuade form builds an order and is a registered Action type [90m(0.262399ms)[39m[39m
[32m✔ no Retinue Right -> no armed rung, however angry; with the Right the cell raises a bloc, a war side that is not a Country [90m(1732.07758ms)[39m[39m
[32m✔ rebel units fight on the same machinery: they are supplied from held territory and the Government can besiege/retake it [90m(29104.067302ms)[39m[39m
[32m✔ suppression: rebels destroyed -> war ends, held provinces released, retinue labour released, martial law on the member cells costs Control and expires [90m(49065.268859ms)[39m[39m
[32m✔ concession: the Government offers Rights/Duties terms at the Peace Conference; accepted -> entries applied, armies disbanded, war ended; an empty offer to independence-seekers is refused [90m(2423.941262ms)[39m[39m
[32m✔ concession by grievance addressed: if every member cell calms (rung 0) for civil.calm.turns the conflict ends without terms [90m(2137.707737ms)[39m[39m
[32m✔ secession: holding all home provinces free of Government armies for civil.secede.turns forms a new Country (Formation); armies and provinces pass to it; the world keeps running [90m(6781.901023ms)[39m[39m
[32m✔ peace terms that grant secession form the Country too (Formation is a peace-conference outcome) [90m(1607.844725ms)[39m[39m
[32m✔ an AI Government fights the bloc with the same Action API; whole run deterministic, no negative stocks [90m(30527.780378ms)[39m[39m
[32m✔ scope coverage and specificity (Region broader than Estate/Nation) [90m(1.859635ms)[39m[39m
[32m✔ Rights resolve by most specific scope; Estate vs Nation tie -> latest declared; silence undefined [90m(0.35141ms)[39m[39m
[32m✔ Control stacks additively [90m(0.203207ms)[39m[39m
[32m✔ ModifierStack decays, has no spend [90m(0.301288ms)[39m[39m
[32m✔ Allocation Dial: floors by priority, shortfall truncates lowest, surplus by ratio, cap overflow redistributes [90m(0.715266ms)[39m[39m
[32m✔ Spending dial: reserve floor protects balance from discretionary; mandatory may dip; sink keeps [90m(0.27251ms)[39m[39m
[32m✔ Threshold binary, no refund; types must declare targetScale [90m(0.344692ms)[39m[39m
[32m✔ ClaimLedger is zero-sum and all-or-nothing [90m(0.291559ms)[39m[39m
[32m✔ Rng deterministic and resumable [90m(0.385455ms)[39m[39m
[32m✔ schema: validates types/enums/refs, fills defaults, lists placeholders [90m(0.936697ms)[39m[39m
[32m✔ schema: 'any' type accepts anything [90m(0.184278ms)[39m[39m
[32m✔ Mobility: needs the Right AND a Government gap; moves pro-rata stocks; population conserved; reactions target the Government [90m(4.402352ms)[39m[39m
[32m✔ Mobility: a too-small prestige gap blocks; revoking the Right stops flow but never reverts movers [90m(0.899748ms)[39m[39m
[32m✔ Demotion: only on negative net position and with compliance; closest prestige below; debt follows; Control gain; heavy opinion hit [90m(2.384641ms)[39m[39m
[32m✔ Rights/Duties reform action: sets scoped entries, most specific wins, null removes; unknown ids rejected, not thrown [90m(21.47385ms)[39m[39m
[32m✔ pipeline: reform + gap orders drive Mobility end to end; population conserved; deterministic [90m(29.760719ms)[39m[39m
[32m✔ Convergence: trigger is checklist distance 0 (a Council seat blocks it); declared route merges at step 8 and conserves everything [90m(10.05918ms)[39m[39m
[32m✔ Convergence: estate-forced route (top rung, defiance) runs the same merge; a later reform reverses it by pro-rata split [90m(6.079999ms)[39m[39m
[32m✔ propaganda (fast): bounded, never overshoots the ideal, reversible past the baseline sign, competing pushes add [90m(3.755035ms)[39m[39m
[32m✔ propaganda commitment: zero-sum with ordinary Teaching/Culture use; Government draws on its amalgam; Teaching moves the baseline; lift ends it [90m(12.429167ms)[39m[39m
[32m✔ counterPropaganda: a pushed cell with free Culture labour pulls itself back toward its baseline [90m(1.150982ms)[39m[39m
[32m✔ Teaching: moves labour toward the Profile, conserves headcount, never past target, committed labour untouched, extinct pools unreachable [90m(27.717695ms)[39m[39m
[32m✔ Teaching: Nation affinity biases the split; directed Teaching removes retraining capacity [90m(0.488761ms)[39m[39m
[32m✔ demo scenario, 25 turns with Mobility + Demotion + propaganda ordered: invariants hold and runs are deterministic [90m(47630.479671ms)[39m[39m
[32m✔ readPolityQueue: requisition hit = req.opinionHit x burden (share of the cell's output taken); drained [90m(2.492228ms)[39m[39m
[32m✔ readPolityQueue: a requisition that took nothing is no hit [90m(0.366786ms)[39m[39m
[32m✔ readPolityQueue: a credit default hits the creditor (Opinion and Fairness grievance) by its loss share; drained [90m(0.413663ms)[39m[39m
[32m✔ readPolityQueue: empty or missing queues are fine [90m(0.321917ms)[39m[39m
[32m✔ turn: a delivered requisition lands an Opinion hit on every requisitioned cell; a bigger take hits harder [90m(19.999024ms)[39m[39m
[32m✔ turn: without Control nothing is delivered, so there is no requisition hit [90m(7.152954ms)[39m[39m
[32m✔ turn: an obligation past the arrears limit defaults and hits the creditor [90m(6.239604ms)[39m[39m
[32m✔ the constant is 0.01 (authored) and f is the shortage of subsistence, else the abundance of comfort [90m(35.479ms)[39m[39m
[32m✔ abundance: +1% x comfort satisfaction; the province stock and Nation presence grow by exactly the cell's change [90m(24.333011ms)[39m[39m
[32m✔ shortage: population falls by 1% x the subsistence shortfall, drawn from the Nation's presence [90m(30.549384ms)[39m[39m
[32m✔ growth is bounded by max_population_density; Wasteland takes nothing; decrease is never bounded [90m(55.292512ms)[39m[39m
[32m✔ committed labour (armies, retinues) neither breeds nor starves; free labour scales with the population [90m(43.734404ms)[39m[39m
[32m✔ 40 turns of the demo: density ceilings, presence <= population, and the Nation x Region population sums all keep holding [90m(31856.961702ms)[39m[39m
[32m✔ pop.growth = 0 switches it off exactly [90m(2458.803234ms)[39m[39m
[32m✔ migration keeps the total: growth off, migration on, 20 turns of the demo [90m(13855.648695ms)[39m[39m
[32m✔ actionRecord: public Government acts of this Country, signed by their loads; covert, cell, other-Country and unknown acts are ignored [90m(2.146ms)[39m[39m
[32m✔ actionRecord: the realized direction on the entry (loads) wins over the type's static load; empty loads are silent [90m(0.377506ms)[39m[39m
[32m✔ actionRecord fades with age [90m(0.35497ms)[39m[39m
[32m✔ observedPortrait: scaled by awareness, squashed into (-1,+1) [90m(0.673177ms)[39m[39m
[32m✔ alignment: an aligned cell gains (scaled by opinion.alignGain), an opposed one loses, a silent record changes nothing [90m(0.939116ms)[39m[39m
[32m✔ opinionGov and compliance carry opinion.align x alignment: serving the cell's ideal raises them, opposing it lowers them [90m(0.94473ms)[39m[39m
[32m✔ the structural requisition hit is this channel, and direction matters: raising the take hurts an Investment-leaning cell, lifting it pleases it [90m(1.430273ms)[39m[39m
[32m✔ axisShift: a tax rise is Extraction, a cut is Investment, no change is silent [90m(1.664804ms)[39m[39m
[32m✔ axisShift: a bigger requisition is Extraction, a smaller or lifted one is Investment [90m(0.569186ms)[39m[39m
[32m✔ engine: the Decision Log entry carries the action id and the realized direction, taken before the law changed [90m(15.72353ms)[39m[39m
[32m✔ portrait: missing baseline reads as the amalgam, a stored baseline wins [90m(0.767964ms)[39m[39m
[32m✔ reinforcePortrait pushes onto the stack, the readout clamps to +-1, ticking decays the stack [90m(0.578878ms)[39m[39m
[32m✔ a Government act reinforces its own Portrait toward the pole it acts on: a tax rise toward Extraction, a cut toward Investment (covert acts count too) [90m(7.722107ms)[39m[39m
[32m✔ cap 1: one listed Question is debated (a slot of the Government), the other WAITS and is not addressed, so its momentum keeps rising [90m(12.759774ms)[39m[39m
[32m✔ cap 2 (from Coordination): both are debated; the cap follows the Region's Coordination and is at least 1 [90m(0.943773ms)[39m[39m
[32m✔ agenda: a Petition holder claims a share of the slots and opens its own Questions; the Government keeps the rest; with a cap of 1 the ordering (Petition multiplier) decides [90m(1.325306ms)[39m[39m
[32m✔ an extension keeps the slot; lifting it ends the debate (expired) and frees the slot for the waiting Question [90m(1.774481ms)[39m[39m
[32m✔ economics.produceCCOByRegion: the Regions of a Country add up to the Country's envelope, per axis [90m(4429.40963ms)[39m[39m
[32m✔ the slate query: plain JSON, with statuses, assemblies, extensions and colonization; a real run keeps the books [90m(3839.292849ms)[39m[39m
[32m✔ forms: resettlement, expulsion, free colonization, capital, reorganization and the debate extensions build orders; every one is a registered Action type [90m(31.595744ms)[39m[39m
[32m✔ free colonization: without the commitment only the frontier pull acts; with it the pull rises and each arriving settler is paid from the Government ledger to the arriving cells [90m(4.83057ms)[39m[39m
[32m✔ free colonization lapses while the ledger is empty; arrivals in settled provinces are never paid [90m(0.670544ms)[39m[39m
[32m✔ free colonization: validate needs a Government order with a positive incentive; lifting removes only your own commitment [90m(1.37935ms)[39m[39m
[32m✔ momentum: an unaddressed Question rises as before [90m(1.795345ms)[39m[39m
[32m✔ momentum: listed on the slate (attention) the rise is frozen and a debate starts; when the debate ends the rise resumes although it is still listed [90m(4.121189ms)[39m[39m
[32m✔ momentum: a routine Question in standing administration counts as addressed; the momentum it already has still decays [90m(0.738614ms)[39m[39m
[32m✔ slate readout: an open debate that the slate no longer lists reads as debate; a Question nobody took up is unaddressed [90m(1.597422ms)[39m[39m
[32m✔ scope syntax: the six kinds + empire, and the impossible (Nation, Estate) pair is an error, not a guess [90m(1.755616ms)[39m[39m
[32m✔ forms: scope-aware drafts carry the chosen Scope; every form builds with its own defaults; JSON/number parsing; gating info [90m(98.183551ms)[39m[39m
[32m✔ queries are read-only, JSON-serialisable and consistent with State [90m(1177.729331ms)[39m[39m
[32m✔ Laws matrix: a scoped reform shows up as an override in exactly that column [90m(1069.267314ms)[39m[39m
[32m✔ preview: validation, gating verdicts (who would refuse), foreign DomainVeto; orders can be queued and removed [90m(154.115878ms)[39m[39m
[32m✔ world readouts: pair sheet, mirror and treaties reflect Diplomacy State [90m(200.764413ms)[39m[39m
[32m✔ movement graph: Mountain interior blocked unless pass; paths exist elsewhere [90m(37.686609ms)[39m[39m
[32m✔ declareWar: executes (no Veto.war holder), schedules effects: active only after hostilitiesBegin; unknown target rejected [90m(1854.341916ms)[39m[39m
[32m✔ fieldUnits: commits labour, consumes weapons, creates an army; invalid orders are rejected with reasons [90m(1744.599536ms)[39m[39m
[32m✔ battle: the larger, better-supplied army wins; casualties come out of origin cells; war harm and score are logged; loser retreats or dies [90m(3799.845434ms)[39m[39m
[32m✔ siege -> occupation -> peace: capture raises security grievance; ratified peace cedes the province and Regions re-derive with totals conserved [90m(5475.113262ms)[39m[39m
[32m✔ peace is refused when the other side is strong and not exhausted [90m(2236.971251ms)[39m[39m
[32m✔ war run (25 turns) is deterministic and keeps invariants [90m(30101.850106ms)[39m[39m
[32m✔ AI Government (same Action API) raises and marches an army once war is on; run stays deterministic [90m(12385.479305ms)[39m[39m
[32m✔ every hex is a province: 25 x 20 = 500, terrain from the ten-terrain set [90m(1.196175ms)[39m[39m
[32m✔ deterministic per seed, different between seeds [90m(79.037536ms)[39m[39m
[32m✔ Sea provinces: no forestation, no anchor, a waterBody kind; land provinces have none [90m(0.646464ms)[39m[39m
[32m✔ forestation stays inside the kb ceiling of its terrain [90m(0.559042ms)[39m[39m
[32m✔ lakes are small and enclosed; seas are the rest [90m(0.341913ms)[39m[39m
[32m✔ water source: land next to a lake is river-adjacent (river first), else next to a sea is coastal [90m(1.287699ms)[39m[39m
[32m✔ starting-population anchors: Grassland 10,000, Taiga and Mountain 1,000, the rest scaled, never below the floor [90m(0.541838ms)[39m[39m
[32m✔ balance sanity (placeholder bounds): land share, several landmasses, most terrains present, no isolated land specks [90m(1.405121ms)[39m[39m
[32m✔ odd-r neighbours are symmetric and distance matches [90m(10.454488ms)[39m[39m
[32m✔ mountain interior edges blocked unless pass; mountain<->other open [90m(0.319378ms)[39m[39m
[32m✔ regions: contiguous, same owner, 6-8 hexes, deterministic, stable under unrelated change [90m(16.608307ms)[39m[39m
[32m✔ fracture split by Nations presence preserves extensive totals; merge sums [90m(0.924155ms)[39m[39m
[32m✔ migration: people move toward the Region with better satisfaction; stocks follow pro rata, nothing is created or lost [90m(3.957894ms)[39m[39m
[32m✔ migration: equal satisfaction means no flow; a Region never pulls from a better one [90m(1.897597ms)[39m[39m
[32m✔ migration: a Movement autonomy Right that is false blocks it; so does a LaborMigrationBan between the two owners [90m(2.067419ms)[39m[39m
[32m✔ migration into a Region without the Nation's cell creates it, keeping Nation and Estate [90m(0.536951ms)[39m[39m
[32m✔ moveCohort: capped by presence and room; a Wasteland province becomes Frontier and then Settled by the people living there; water needs the capability flag [90m(0.849937ms)[39m[39m
[32m✔ settle (cell action): proposes the frontier province of its own Country, utility needs crowding, validate respects the Settlement Right, apply queues and step 8 pays and moves [90m(1.466481ms)[39m[39m
[32m✔ direct resettlement: planned (preview), queued, applied; stocks follow, the source cell takes an opinion hit, bad orders are rejected with reasons [90m(1.213267ms)[39m[39m
[32m✔ Expulsion: needs a bordering province of another Country and no LaborMigrationBan; confiscates a share to the Government; the expelled cell takes the hit; kin states get a Rights CB [90m(1.019631ms)[39m[39m
[32m✔ a resettlement through a real turn: queued by the order, applied at step 8; a Reorganization-free turn keeps the books; a stale order is dropped whole [90m(21.858522ms)[39m[39m
[32m✔ step 8 runs migration after growth (and before queued moves); the whole pass is deterministic [90m(1.766962ms)[39m[39m
[32m✔ split: new ids for every part, capitals recorded, the old id replaced, the input untouched [90m(2.503119ms)[39m[39m
[32m✔ split: rejected unless the parts partition the Region, are contiguous, have a capital inside, and the Region is the actor's [90m(0.931404ms)[39m[39m
[32m✔ merge: adjacent Regions of the actor become one new Region with the named capital; non-adjacent, foreign or capital-less merges are rejected [90m(0.535444ms)[39m[39m
[32m✔ move: a province changes Region while both stay contiguous; the donor's stored capital cannot leave unannounced [90m(0.743237ms)[39m[39m
[32m✔ ops chain: a Region made by one op can be used by the next; targets() follows the chain [90m(2.451348ms)[39m[39m
[32m✔ retargetLaws: a removed Region's entries are copied to its successors (all scope kinds with a region); merges keep the later Duty and the larger Requisition [90m(0.748221ms)[39m[39m
[32m✔ regionCapitalOf: the stored capital while valid, else the most populous province (ties by id) [90m(0.348581ms)[39m[39m
[32m✔ a Reorganization through a real turn: queued by the order, applied at step 8; cells, laws and capitals follow; the next turn runs [90m(17.730961ms)[39m[39m
[32m✔ a bad Reorganization is rejected with its reasons, not thrown; an order that stops being valid before step 8 is dropped whole [90m(6.20804ms)[39m[39m
[32m✔ setRegionCapital: stored at once for a province of the actor's Region; anything else is rejected [90m(14.693752ms)[39m[39m
[32m✔ the ruleset has ten terrains with Sea (a water terrain), water capability and traversal; Grassland carries 10x the people of Taiga [90m(2.963304ms)[39m[39m
[32m✔ the generated terrain becomes a world document with every hex a province; water provinces are unowned Wasteland with a waterBody and a derived hex surface [90m(79.136994ms)[39m[39m
[32m✔ the schema accepts the world document (waterBody, Sea terrain) and the validators find no water problem in it [90m(19.581189ms)[39m[39m
[32m✔ validators: a hex without a province, a wrong surface, a Sea province without waterBody, an owned or inhabited water province, a land province with a waterBody, a ruleset without Sea [90m(30.011785ms)[39m[39m
[32m✔ war graph: armies on foot cannot enter or cross a Sea or lake province; land steps cost 1; without the traversal data nothing changes [90m(1.113152ms)[39m[39m
[34mℹ tests 251[39m
[34mℹ suites 0[39m
[34mℹ pass 250[39m
[34mℹ fail 1[39m
[34mℹ cancelled 0[39m
[34mℹ skipped 0[39m
[34mℹ todo 0[39m
[34mℹ duration_ms 481083.408941[39m

[31m✖ failing tests:[39m

test at tests/alpha_world.test.js:79:1
[31m✖ the alpha package plays: the engine starts on the 500-province world and resolves 2 turns (population-scale smoke; a failure here is the first headless finding, not a worldgen bug by itself) [90m(17.22844ms)[39m[39m
  TypeError [Error]: Cannot convert undefined or null to object
      at Object.assign (<anonymous>)
      at buildState (file:///workspaces/Elental/src/data/loaders/buildState.js:22:69)
      at EngineClient.init (file:///workspaces/Elental/src/client/engineClient.js:13:126)
      at TestContext.<anonymous> (file:///workspaces/Elental/tests/alpha_world.test.js:80:41)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)
