
> test
> node --test tests/kernel.test.js tests/worldmap.test.js tests/engine.test.js tests/econ_polity.test.js tests/client.test.js tests/behaviour.test.js tests/war.test.js tests/editor.test.js tests/politics_remaining.test.js tests/internal_conflict.test.js tests/diplomacy.test.js tests/population.test.js tests/ui.test.js tests/espionage.test.js tests/ai_diplomacy.test.js tests/economics_upkeep.test.js tests/economics_zones.test.js tests/polity_queue.test.js tests/portrait.test.js tests/administration.test.js tests/worldmap_reorg.test.js tests/worldmap_migration.test.js tests/slate_colonize.test.js tests/debate.test.js tests/queue.test.js tests/handling.test.js tests/decision.test.js tests/worldgen_terrain.test.js tests/worldmap_sea.test.js

[32m✔ fixture: the Questions are the tiers the tests assume [90m(2.670758ms)[39m[39m
[32m✔ slate: a fixed Coordination threshold per tier, existential first, then structural by priority; routine overhead is paid first [90m(8.441004ms)[39m[39m
[32m✔ slate: within a tier the larger gap x Weight comes first; what does not fit is left off [90m(0.63903ms)[39m[39m
[32m✔ slate: a Question that does not fit is skipped, lower ones that still fit are taken (existential crowds out, never removes) [90m(0.886745ms)[39m[39m
[32m✔ slate: Government propaganda is paid from the same Coordination pool [90m(1.729575ms)[39m[39m
[32m✔ routine tier: no slate commitment, a continuous overhead per Question; when Coordination runs short the lowest priority drop out of standing administration [90m(1.364182ms)[39m[39m
[32m✔ step6 is deterministic and writes only attention and standing [90m(0.793595ms)[39m[39m
[32m✔ through a real turn the slate is written at step 6 for the next turn [90m(12.50449ms)[39m[39m
[32m✔ posture: the player is treated exactly like any other Country [90m(1.713162ms)[39m[39m
[32m✔ posture: hysteresis keeps the current Posture just under a boundary, a fresh one does not [90m(0.27127ms)[39m[39m
[32m✔ campaign: switching type needs a margin, so small value changes do not flip it [90m(1.150378ms)[39m[39m
[32m✔ campaign: a new CB bypasses the margin [90m(0.333572ms)[39m[39m
[32m✔ campaign: Strike needs a usable CB and finishes with a goal proportionate to its tier [90m(1.899292ms)[39m[39m
[32m✔ candidates: roles whose ActionType is not registered are skipped [90m(0.490748ms)[39m[39m
[32m✔ selection: binary thresholds, a candidate is funded fully or skipped, never partially [90m(0.35961ms)[39m[39m
[32m✔ false flag: a self-targeted one is priced when allowed and dropped when Diplomacy refuses it [90m(0.498333ms)[39m[39m
[32m✔ false flag: a frame is offered only inside the detection window [90m(0.532638ms)[39m[39m
[32m✔ negotiation: accept, silence or reject by posture toward the proposer [90m(0.634283ms)[39m[39m
[32m✔ agent: deterministic, does not mutate state, and persists only through the cache [90m(10.263735ms)[39m[39m
[32m✔ gating: a Veto holder refuses a costly law; forcing it through registers entitlement loss that decays [90m(2676.795596ms)[39m[39m
[32m✔ gating: no covering Right means the action simply executes; a relief (tax cut) is approved [90m(689.396598ms)[39m[39m
[32m✔ cell actions: below the rung nothing is available; at rung 2 an angry, uncoerced cell refuses tax; Control suppresses it [90m(94.130338ms)[39m[39m
[32m✔ taxRefusal reduces delivered tax; hoarding withholds goods and releases them when it stops [90m(2831.485953ms)[39m[39m
[32m✔ buildTradeInfra: rich cells invest unprompted; infrastructure decays without upkeep [90m(657.952837ms)[39m[39m
[32m✔ factions are derived per issue from live Questions and carry Weight-aggregated momentum [90m(163.095109ms)[39m[39m
[32m✔ long run (40 turns) with acting cells keeps invariants and stays deterministic [90m(62308.862272ms)[39m[39m
[31m✖ demo package loads: 118 provinces, sea/lake hexes are not provinces, regions 6-12 hexes, cells reference real regions [90m(36.393439ms)[39m[39m
[32m✔ real Action pipeline: setTaxLaw changes the law, placeRequisition fills Government inventory, bad order is rejected not thrown [90m(3005.250648ms)[39m[39m
[32m✔ 20 turns: invariants hold (Wealth >= 0, Ledger >= 0, grievance/satisfaction in [0,1], population within the 1%-per-turn growth bound) [90m(13901.459808ms)[39m[39m
[32m✔ determinism: two runs of the same scenario give identical state [90m(6307.281178ms)[39m[39m
[32m✔ an expired debate leaves a minor decaying Fairness modifier ONCE on every cell of the faction that raised the Question, then the usual mechanics continue [90m(3.209248ms)[39m[39m
[32m✔ a Question that was never taken up has no debate to expire: no modifier [90m(0.435011ms)[39m[39m
[32m✔ extendDebates: validate needs a Government order for a live Question of your Country that is being debated; one extension per Question; liftExtendDebates needs your own [90m(1.397514ms)[39m[39m
[32m✔ extendDebates: the freeze goes on, and the same share of Control and Coordination is taken: s0 x k^2, growing each turn beyond the natural timespan; lifting it ends the debate (expired) [90m(0.995346ms)[39m[39m
[32m✔ extendDebates lapses when the share can no longer be paid; several extensions add up, capped at 1 [90m(0.562999ms)[39m[39m
[32m✔ step 5 drops the debate record and the extension of a Question that is no longer live (resolved or faded: no modifier) [90m(2.654826ms)[39m[39m
[32m✔ proposeAnswer: a Government order on a Question that is debated in an assembly; one answer per debate, replaceable; not Persuasion; the act must be valid [90m(4.92417ms)[39m[39m
[32m✔ two thirds of the voting Weight decide a debate; half does not; the act is queued as an answer and the debate ends RESOLVED (freeze over, no modifier, slot freed, extension dropped) [90m(12.580034ms)[39m[39m
[31m✖ nothing may gate it: a covering Veto holder who refuses blocks the decision even above the bar; one who approves does not [90m(1.638684ms)[39m[39m
[32m✔ with no voters the Government answers alone: the act is adopted at once if nothing gates it [90m(0.793308ms)[39m[39m
[32m✔ an adopted answer runs as an ordinary Government action at the NEXT step 2 and the queue of answers is emptied [90m(11.338219ms)[39m[39m
[32m✔ the entitlement size measure is the act's impact: loss = cost, gain = relief; a Right as a concession = concession.rightK × the mean gain over the faction, loss not subtracted [90m(1.503659ms)[39m[39m
[32m✔ a Right granted during a debate counts as a concession (module hook before the act applies); Persuasion and acts outside a debate do not; a comparable concession leaves no expiry modifier [90m(1.191696ms)[39m[39m
[32m✔ the proposeAnswer form builds an order; the Action type is registered; both new tuning keys exist [90m(0.333959ms)[39m[39m
[32m✔ state shape: no stored aggregate of Leverage; the four categories are readouts, scope = a Country or an alliance bloc [90m(274.909163ms)[39m[39m
[32m✔ Reputational Leverage: decaying per-(observer, subject) stack, separate from everything else; an active Alliance adds a standing bonus as a readout [90m(26.693252ms)[39m[39m
[32m✔ proposals: an AI recipient decides at once; a player recipient answers; Dependency burdens are refused; identical pending proposals are rejected [90m(3482.70887ms)[39m[39m
[32m✔ ratification consults the treaty Veto holders like any gated act: a cell holding Veto.treaty can refuse what the Government accepts [90m(1372.675653ms)[39m[39m
[32m✔ CBs: state-based while the fact holds (occupation, no timer); structural derived (claims, nationalism, militaristic); event-based decay and persistence scales with tier [90m(33.986356ms)[39m[39m
[32m✔ Sanctions: ad hoc ones give the target a Grievance CB, great-power-backed ones do not; stripsCB removes external recognition of the target's CBs [90m(1861.265493ms)[39m[39m
[32m✔ overreach is judged against the goals claimed and applied PER OBSERVER, scaled by closeness to the victim — never global [90m(1312.264116ms)[39m[39m
[32m✔ war chain = treaty-graph propagation: Guarantee and Defensive defend, StandingOffensive/Coalition follow the attacker, Defensive needs a recognised cause, treaties forbid wars between partners [90m(3194.697483ms)[39m[39m
[32m✔ denouncing a treaty is a broken promise: reputation loss with the other party, an event-based CB held by the wronged party; lifting a Sanction is no breach [90m(1894.404193ms)[39m[39m
[32m✔ axis hooks: MilitaryCap bounds fielding, ResourceExportBan/TradeAccess zero the edge, DomainVeto is a foreign Veto that cannot be forced, ForeignPolicy needs the grantee's consent [90m(4614.594436ms)[39m[39m
[32m✔ recognition route: rebels take it (independence goal / refused), a foreign Government recognises, backing secession is CB-generating against the parent, a Guarantee pulls the guarantor into the war [90m(9279.297022ms)[39m[39m
[32m✔ recognition is only open to rebels who took the route (a concession-seeking bloc is not recognisable until refused); AI kin-states recognise and guarantee on their own [90m(4463.726871ms)[39m[39m
[32m✔ FacilitationGrant: a real zero-sum transfer of a good from the grantor's warehouse to a bloc's held province [90m(1563.453741ms)[39m[39m
[32m✔ demo run: diplomacy orders mid-run keep the world consistent and deterministic [90m(19730.27882ms)[39m[39m
[32m✔ turn runs end-to-end; deterministic and pure [90m(21.218653ms)[39m[39m
[32m✔ production: extraction scales with labour (diminishing) and Wasteland yields nothing [90m(34.483365ms)[39m[39m
[32m✔ cascade: well supplied cells are fully satisfied; goods are conserved (no creation by buying) [90m(5.226254ms)[39m[39m
[32m✔ cascade is tier-first under a cash limit: subsistence is bought before comfort [90m(2.717032ms)[39m[39m
[32m✔ taxation: delivered = claimed x involuntary compliance; Wealth never negative [90m(7.551144ms)[39m[39m
[32m✔ Ledger: spending dial vs start-of-turn balance; never negative; unmet upkeep fraction [90m(3.140752ms)[39m[39m
[32m✔ requisition: delivered scaled by involuntary compliance, goods land in Government inventory [90m(6.606449ms)[39m[39m
[32m✔ polity: shortage accumulates existential grievance fast, then Question + momentum + rung; recovery decays slowly [90m(28.502894ms)[39m[39m
[32m✔ polity: Question exists iff grievance > compliance (independent of slate) [90m(1.585207ms)[39m[39m
[32m✔ credit: shortfall cells borrow from cash-rich cells via explicit obligation records (no anonymous debts) [90m(5.139727ms)[39m[39m
[32m✔ produceCCO: no committed units gives nothing [90m(3.334779ms)[39m[39m
[32m✔ produceCCO is linear in committed units (kb rev 2: no division by total units) [90m(1.229272ms)[39m[39m
[32m✔ produceCCO: poolUnmet[pool] = 0.5 halves that pool only [90m(0.374004ms)[39m[39m
[32m✔ Allocation Dial rows carry the entry pool tag [90m(0.493084ms)[39m[39m
[32m✔ poolUnmetFrom: only mandatory tagged rows, grants over floors per pool, met pools absent [90m(0.288985ms)[39m[39m
[32m✔ ledger: poolUnmet written per pool from tagged mandatory rows; replaced every turn; degrades produceCCO next turn [90m(15.79155ms)[39m[39m
[32m✔ ledger: no tagged rows leaves poolUnmet empty [90m(3.602143ms)[39m[39m
[32m✔ zones: an unrestricted border does not split a zone (zones are not bounded by Country borders) [90m(7.180421ms)[39m[39m
[32m✔ zones: a single-owner world is unchanged [90m(1.740996ms)[39m[39m
[32m✔ zones: an embargo or a ban on every good closes the border and splits the zone [90m(1.638493ms)[39m[39m
[32m✔ zones: partial restriction scales the pull but does not split above the floor [90m(0.645613ms)[39m[39m
[32m✔ zones: below zone.openFloor (0.1) a border counts as closed; above it, open [90m(1.488981ms)[39m[39m
[32m✔ zones: unowned land or water never pulls across an owner boundary [90m(0.706356ms)[39m[39m
[32m✔ zoneEdges: a split gives one edge between the two hubs; a merged zone has none [90m(0.977503ms)[39m[39m
[32m✔ borderOpenness: 1 unrestricted / same owner / unowned; 0 under embargo [90m(1.013978ms)[39m[39m
[32m✔ ownerTradeFactor agrees with treaties.tradeFactor for every good, in both directions [90m(2.943129ms)[39m[39m
[32m✔ the demo package validates without errors; the numbers-pass worklist lists placeholders [90m(46.944152ms)[39m[39m
[32m✔ patch engine: apply then inverse restores the documents exactly (objects and arrays) [90m(4.769106ms)[39m[39m
[32m✔ store: terrain painting clamps forestation, marks provinces manual, undo/redo, and a brush stroke (mergeKey) is ONE undo step [90m(181.120344ms)[39m[39m
[31m✖ validators catch broken data with a jump-to path [90m(251.714302ms)[39m[39m
[31m✖ setSurface to sea removes the province, its presence, warehouse and incident edges; the cell sums then need reseeding [90m(61.581731ms)[39m[39m
[32m✔ generators: seedCells satisfies the sum constraints; derivedWaterSource follows the precedence (river first); normalisePresence fixes sums [90m(91.715847ms)[39m[39m
[32m✔ editor -> game round trip: a blank scenario from the template is valid, can be edited, saved, bundled, loaded and played headless [90m(946.10582ms)[39m[39m
[32m✔ resolveTurn is pure and deterministic; steps run in order; RNG only advances state [90m(3.307648ms)[39m[39m
[32m✔ gating: refusal blocks; forceThroughControl executes and registers entitlement loss [90m(0.803664ms)[39m[39m
[32m✔ scheduler: war declaration resolves at step 7 now and hostilities at step 4 next turn [90m(0.536345ms)[39m[39m
[32m✔ registry rejects threshold-bound types without targetScale [90m(0.248887ms)[39m[39m
[32m✔ the demo now carries Espionage labour, and the free pool is the labour not yet committed to operations or counter-intelligence [90m(38.884682ms)[39m[39m
[32m✔ threshold: binary, no refund, no benefit beyond it; scaled by the TARGET Region's population and never by the opponent's size [90m(268.210762ms)[39m[39m
[32m✔ overt propaganda exports the sender's Portrait into the target Region's cells, is open (no CB, sender known); covert pushes any point [90m(121.78807ms)[39m[39m
[32m✔ covert influence writes Opinion (target-agnostic) and injects Grievance into that Region only [90m(21.171658ms)[39m[39m
[32m✔ detection = Observation + counter-intelligence (additive); act detected at the concealment threshold, sender revealed only at the higher one [90m(18.871037ms)[39m[39m
[32m✔ revealing the sender gives the victim a CB (Rights for influence, Grievance for propaganda) and costs the sender Reputational Leverage; a merely detected act names nobody [90m(91.091448ms)[39m[39m
[32m✔ false flag: the blame lands on the apparent sender until detection reaches the false-flag threshold; seeing through it exposes the TRUE sender (Reputation + CB) [90m(18.700153ms)[39m[39m
[32m✔ actions: zero-sum Espionage labour, own-Region counter-intelligence, validation, lift; ops run each turn through the engine; Observation dial reallocates detection [90m(7050.110955ms)[39m[39m
[32m✔ whole run with standing operations is deterministic and keeps State sane [90m(16630.233568ms)[39m[39m
[32m✔ the scope of a Question is the scope of its faction: one Region, several Regions, or cells from more than half of the Country's Regions [90m(3.650416ms)[39m[39m
[32m✔ the length and the assembly of a debate follow that scope: Region 1 turn in its Region's assembly; several Regions 3 and country-wide 5 turns in the Country's assembly [90m(13.407023ms)[39m[39m
[32m✔ handling is derived: debated (a petitioning cell, discussed), consulted (no Petition, discussed), ignored (not discussed) [90m(1.806932ms)[39m[39m
[32m✔ petition: a Question of a petitioning cell that nobody discusses takes a large, slowly decaying Fairness modifier on that cell ONCE after the grace; a cell without Petition has no clock [90m(1.217748ms)[39m[39m
[32m✔ an expired debate leaves the minor modifier, and a MODERATE one (petition.expiryMult) on a petitioning cell; a concession of comparable size leaves none [90m(1.635086ms)[39m[39m
[32m✔ persuade: needs a Question that is being discussed, a positive amount and a Ledger that can pay; the Ledger pays, the faction gets a decaying Opinion modifier, the debate records the concession [90m(0.818632ms)[39m[39m
[32m✔ the persuade form builds an order and is a registered Action type [90m(0.257674ms)[39m[39m
[32m✔ no Retinue Right -> no armed rung, however angry; with the Right the cell raises a bloc, a war side that is not a Country [90m(1699.964404ms)[39m[39m
[32m✔ rebel units fight on the same machinery: they are supplied from held territory and the Government can besiege/retake it [90m(27832.541437ms)[39m[39m
[32m✔ suppression: rebels destroyed -> war ends, held provinces released, retinue labour released, martial law on the member cells costs Control and expires [90m(47490.328062ms)[39m[39m
[32m✔ concession: the Government offers Rights/Duties terms at the Peace Conference; accepted -> entries applied, armies disbanded, war ended; an empty offer to independence-seekers is refused [90m(2166.006406ms)[39m[39m
[32m✔ concession by grievance addressed: if every member cell calms (rung 0) for civil.calm.turns the conflict ends without terms [90m(1874.148709ms)[39m[39m
[32m✔ secession: holding all home provinces free of Government armies for civil.secede.turns forms a new Country (Formation); armies and provinces pass to it; the world keeps running [90m(6064.822163ms)[39m[39m
[32m✔ peace terms that grant secession form the Country too (Formation is a peace-conference outcome) [90m(1375.23402ms)[39m[39m
[32m✔ an AI Government fights the bloc with the same Action API; whole run deterministic, no negative stocks [90m(28727.918244ms)[39m[39m
[32m✔ scope coverage and specificity (Region broader than Estate/Nation) [90m(1.785962ms)[39m[39m
[32m✔ Rights resolve by most specific scope; Estate vs Nation tie -> latest declared; silence undefined [90m(0.361617ms)[39m[39m
[32m✔ Control stacks additively [90m(0.195713ms)[39m[39m
[32m✔ ModifierStack decays, has no spend [90m(0.303377ms)[39m[39m
[32m✔ Allocation Dial: floors by priority, shortfall truncates lowest, surplus by ratio, cap overflow redistributes [90m(0.713281ms)[39m[39m
[32m✔ Spending dial: reserve floor protects balance from discretionary; mandatory may dip; sink keeps [90m(0.271141ms)[39m[39m
[32m✔ Threshold binary, no refund; types must declare targetScale [90m(0.351085ms)[39m[39m
[32m✔ ClaimLedger is zero-sum and all-or-nothing [90m(0.296785ms)[39m[39m
[32m✔ Rng deterministic and resumable [90m(0.36648ms)[39m[39m
[32m✔ schema: validates types/enums/refs, fills defaults, lists placeholders [90m(0.919897ms)[39m[39m
[32m✔ schema: 'any' type accepts anything [90m(0.186176ms)[39m[39m
[32m✔ Mobility: needs the Right AND a Government gap; moves pro-rata stocks; population conserved; reactions target the Government [90m(5.596541ms)[39m[39m
[32m✔ Mobility: a too-small prestige gap blocks; revoking the Right stops flow but never reverts movers [90m(1.734079ms)[39m[39m
[32m✔ Demotion: only on negative net position and with compliance; closest prestige below; debt follows; Control gain; heavy opinion hit [90m(7.222067ms)[39m[39m
[32m✔ Rights/Duties reform action: sets scoped entries, most specific wins, null removes; unknown ids rejected, not thrown [90m(49.218264ms)[39m[39m
[32m✔ pipeline: reform + gap orders drive Mobility end to end; population conserved; deterministic [90m(36.96118ms)[39m[39m
[32m✔ Convergence: trigger is checklist distance 0 (a Council seat blocks it); declared route merges at step 8 and conserves everything [90m(10.356269ms)[39m[39m
[32m✔ Convergence: estate-forced route (top rung, defiance) runs the same merge; a later reform reverses it by pro-rata split [90m(6.470869ms)[39m[39m
[32m✔ propaganda (fast): bounded, never overshoots the ideal, reversible past the baseline sign, competing pushes add [90m(1.71213ms)[39m[39m
[32m✔ propaganda commitment: zero-sum with ordinary Teaching/Culture use; Government draws on its amalgam; Teaching moves the baseline; lift ends it [90m(12.844233ms)[39m[39m
[32m✔ counterPropaganda: a pushed cell with free Culture labour pulls itself back toward its baseline [90m(0.915645ms)[39m[39m
[32m✔ Teaching: moves labour toward the Profile, conserves headcount, never past target, committed labour untouched, extinct pools unreachable [90m(27.426646ms)[39m[39m
[32m✔ Teaching: Nation affinity biases the split; directed Teaching removes retraining capacity [90m(0.512188ms)[39m[39m
[32m✔ demo scenario, 25 turns with Mobility + Demotion + propaganda ordered: invariants hold and runs are deterministic [90m(40994.41527ms)[39m[39m
[32m✔ readPolityQueue: requisition hit = req.opinionHit x burden (share of the cell's output taken); drained [90m(2.522333ms)[39m[39m
[32m✔ readPolityQueue: a requisition that took nothing is no hit [90m(0.370321ms)[39m[39m
[32m✔ readPolityQueue: a credit default hits the creditor (Opinion and Fairness grievance) by its loss share; drained [90m(0.423049ms)[39m[39m
[32m✔ readPolityQueue: empty or missing queues are fine [90m(0.31021ms)[39m[39m
[32m✔ turn: a delivered requisition lands an Opinion hit on every requisitioned cell; a bigger take hits harder [90m(16.59244ms)[39m[39m
[32m✔ turn: without Control nothing is delivered, so there is no requisition hit [90m(3.7831ms)[39m[39m
[32m✔ turn: an obligation past the arrears limit defaults and hits the creditor [90m(3.137626ms)[39m[39m
[32m✔ the constant is 0.01 (authored) and f is the shortage of subsistence, else the abundance of comfort [90m(32.414583ms)[39m[39m
[32m✔ abundance: +1% x comfort satisfaction; the province stock and Nation presence grow by exactly the cell's change [90m(26.916041ms)[39m[39m
[32m✔ shortage: population falls by 1% x the subsistence shortfall, drawn from the Nation's presence [90m(29.61704ms)[39m[39m
[32m✔ growth is bounded by max_population_density; Wasteland takes nothing; decrease is never bounded [90m(69.262149ms)[39m[39m
[32m✔ committed labour (armies, retinues) neither breeds nor starves; free labour scales with the population [90m(23.693588ms)[39m[39m
[32m✔ 40 turns of the demo: density ceilings, presence <= population, and the Nation x Region population sums all keep holding [90m(29996.293122ms)[39m[39m
[32m✔ pop.growth = 0 switches it off exactly [90m(2420.68696ms)[39m[39m
[32m✔ migration keeps the total: growth off, migration on, 20 turns of the demo [90m(13050.796223ms)[39m[39m
[32m✔ actionRecord: public Government acts of this Country, signed by their loads; covert, cell, other-Country and unknown acts are ignored [90m(2.14093ms)[39m[39m
[32m✔ actionRecord: the realized direction on the entry (loads) wins over the type's static load; empty loads are silent [90m(0.373329ms)[39m[39m
[32m✔ actionRecord fades with age [90m(0.36363ms)[39m[39m
[32m✔ observedPortrait: scaled by awareness, squashed into (-1,+1) [90m(0.654903ms)[39m[39m
[32m✔ alignment: an aligned cell gains (scaled by opinion.alignGain), an opposed one loses, a silent record changes nothing [90m(0.939403ms)[39m[39m
[32m✔ opinionGov and compliance carry opinion.align x alignment: serving the cell's ideal raises them, opposing it lowers them [90m(0.874194ms)[39m[39m
[32m✔ the structural requisition hit is this channel, and direction matters: raising the take hurts an Investment-leaning cell, lifting it pleases it [90m(1.447533ms)[39m[39m
[32m✔ axisShift: a tax rise is Extraction, a cut is Investment, no change is silent [90m(1.650849ms)[39m[39m
[32m✔ axisShift: a bigger requisition is Extraction, a smaller or lifted one is Investment [90m(0.521154ms)[39m[39m
[32m✔ engine: the Decision Log entry carries the action id and the realized direction, taken before the law changed [90m(15.53071ms)[39m[39m
[32m✔ portrait: missing baseline reads as the amalgam, a stored baseline wins [90m(0.745841ms)[39m[39m
[32m✔ reinforcePortrait pushes onto the stack, the readout clamps to +-1, ticking decays the stack [90m(0.562028ms)[39m[39m
[32m✔ a Government act reinforces its own Portrait toward the pole it acts on: a tax rise toward Extraction, a cut toward Investment (covert acts count too) [90m(7.589416ms)[39m[39m
[32m✔ cap 1: one listed Question is debated (a slot of the Government), the other WAITS and is not addressed, so its momentum keeps rising [90m(16.672939ms)[39m[39m
[32m✔ cap 2 (from Coordination): both are debated; the cap follows the Region's Coordination and is at least 1 [90m(1.005072ms)[39m[39m
[32m✔ agenda: a Petition holder claims a share of the slots and opens its own Questions; the Government keeps the rest; with a cap of 1 the ordering (Petition multiplier) decides [90m(1.915786ms)[39m[39m
[32m✔ an extension keeps the slot; lifting it ends the debate (expired) and frees the slot for the waiting Question [90m(2.169944ms)[39m[39m
[32m✔ economics.produceCCOByRegion: the Regions of a Country add up to the Country's envelope, per axis [90m(4293.712366ms)[39m[39m
[32m✔ the slate query: plain JSON, with statuses, assemblies, extensions and colonization; a real run keeps the books [90m(3900.140572ms)[39m[39m
[32m✔ forms: resettlement, expulsion, free colonization, capital, reorganization and the debate extensions build orders; every one is a registered Action type [90m(24.126567ms)[39m[39m
[32m✔ free colonization: without the commitment only the frontier pull acts; with it the pull rises and each arriving settler is paid from the Government ledger to the arriving cells [90m(3.494974ms)[39m[39m
[32m✔ free colonization lapses while the ledger is empty; arrivals in settled provinces are never paid [90m(0.565252ms)[39m[39m
[32m✔ free colonization: validate needs a Government order with a positive incentive; lifting removes only your own commitment [90m(0.984293ms)[39m[39m
[32m✔ momentum: an unaddressed Question rises as before [90m(1.23015ms)[39m[39m
[32m✔ momentum: listed on the slate (attention) the rise is frozen and a debate starts; when the debate ends the rise resumes although it is still listed [90m(2.578967ms)[39m[39m
[32m✔ momentum: a routine Question in standing administration counts as addressed; the momentum it already has still decays [90m(0.55513ms)[39m[39m
[32m✔ slate readout: an open debate that the slate no longer lists reads as debate; a Question nobody took up is unaddressed [90m(0.880998ms)[39m[39m
[32m✔ scope syntax: the six kinds + empire, and the impossible (Nation, Estate) pair is an error, not a guess [90m(1.763954ms)[39m[39m
[32m✔ forms: scope-aware drafts carry the chosen Scope; every form builds with its own defaults; JSON/number parsing; gating info [90m(98.570824ms)[39m[39m
[32m✔ queries are read-only, JSON-serialisable and consistent with State [90m(1135.879901ms)[39m[39m
[32m✔ Laws matrix: a scoped reform shows up as an override in exactly that column [90m(1019.804744ms)[39m[39m
[32m✔ preview: validation, gating verdicts (who would refuse), foreign DomainVeto; orders can be queued and removed [90m(116.480947ms)[39m[39m
[32m✔ world readouts: pair sheet, mirror and treaties reflect Diplomacy State [90m(155.574872ms)[39m[39m
[32m✔ movement graph: Mountain interior blocked unless pass; paths exist elsewhere [90m(37.602417ms)[39m[39m
[32m✔ declareWar: executes (no Veto.war holder), schedules effects: active only after hostilitiesBegin; unknown target rejected [90m(1789.223439ms)[39m[39m
[32m✔ fieldUnits: commits labour, consumes weapons, creates an army; invalid orders are rejected with reasons [90m(1796.338383ms)[39m[39m
[32m✔ battle: the larger, better-supplied army wins; casualties come out of origin cells; war harm and score are logged; loser retreats or dies [90m(3707.083741ms)[39m[39m
[32m✔ siege -> occupation -> peace: capture raises security grievance; ratified peace cedes the province and Regions re-derive with totals conserved [90m(5315.251014ms)[39m[39m
[32m✔ peace is refused when the other side is strong and not exhausted [90m(2262.923033ms)[39m[39m
[32m✔ war run (25 turns) is deterministic and keeps invariants [90m(29976.21117ms)[39m[39m
[32m✔ AI Government (same Action API) raises and marches an army once war is on; run stays deterministic [90m(12269.518226ms)[39m[39m
[32m✔ every hex is a province: 25 x 20 = 500, terrain from the ten-terrain set [90m(1.136534ms)[39m[39m
[32m✔ deterministic per seed, different between seeds [90m(71.959853ms)[39m[39m
[32m✔ Sea provinces: no forestation, no anchor, a waterBody kind; land provinces have none [90m(0.613373ms)[39m[39m
[32m✔ forestation stays inside the kb ceiling of its terrain [90m(0.558502ms)[39m[39m
[32m✔ lakes are small and enclosed; seas are the rest [90m(0.328943ms)[39m[39m
[32m✔ water source: land next to a lake is river-adjacent (river first), else next to a sea is coastal [90m(1.261787ms)[39m[39m
[32m✔ starting-population anchors: Grassland 10,000, Taiga and Mountain 1,000, the rest scaled, never below the floor [90m(0.387864ms)[39m[39m
[32m✔ balance sanity (placeholder bounds): land share, several landmasses, most terrains present, no isolated land specks [90m(1.215693ms)[39m[39m
[32m✔ odd-r neighbours are symmetric and distance matches [90m(9.243342ms)[39m[39m
[32m✔ mountain interior edges blocked unless pass; mountain<->other open [90m(1.133947ms)[39m[39m
[32m✔ regions: contiguous, same owner, 6-8 hexes, deterministic, stable under unrelated change [90m(15.437356ms)[39m[39m
[32m✔ fracture split by Nations presence preserves extensive totals; merge sums [90m(0.992576ms)[39m[39m
[32m✔ migration: people move toward the Region with better satisfaction; stocks follow pro rata, nothing is created or lost [90m(4.716398ms)[39m[39m
[32m✔ migration: equal satisfaction means no flow; a Region never pulls from a better one [90m(1.777278ms)[39m[39m
[32m✔ migration: a Movement autonomy Right that is false blocks it; so does a LaborMigrationBan between the two owners [90m(2.054786ms)[39m[39m
[32m✔ migration into a Region without the Nation's cell creates it, keeping Nation and Estate [90m(0.522191ms)[39m[39m
[32m✔ moveCohort: capped by presence and room; a Wasteland province becomes Frontier and then Settled by the people living there; water needs the capability flag [90m(0.707707ms)[39m[39m
[32m✔ settle (cell action): proposes the frontier province of its own Country, utility needs crowding, validate respects the Settlement Right, apply queues and step 8 pays and moves [90m(1.460913ms)[39m[39m
[32m✔ direct resettlement: planned (preview), queued, applied; stocks follow, the source cell takes an opinion hit, bad orders are rejected with reasons [90m(1.207664ms)[39m[39m
[32m✔ Expulsion: needs a bordering province of another Country and no LaborMigrationBan; confiscates a share to the Government; the expelled cell takes the hit; kin states get a Rights CB [90m(1.010692ms)[39m[39m
[32m✔ a resettlement through a real turn: queued by the order, applied at step 8; a Reorganization-free turn keeps the books; a stale order is dropped whole [90m(21.344443ms)[39m[39m
[32m✔ step 8 runs migration after growth (and before queued moves); the whole pass is deterministic [90m(1.710616ms)[39m[39m
[32m✔ split: new ids for every part, capitals recorded, the old id replaced, the input untouched [90m(2.591679ms)[39m[39m
[32m✔ split: rejected unless the parts partition the Region, are contiguous, have a capital inside, and the Region is the actor's [90m(0.903787ms)[39m[39m
[32m✔ merge: adjacent Regions of the actor become one new Region with the named capital; non-adjacent, foreign or capital-less merges are rejected [90m(0.602454ms)[39m[39m
[32m✔ move: a province changes Region while both stay contiguous; the donor's stored capital cannot leave unannounced [90m(1.200532ms)[39m[39m
[32m✔ ops chain: a Region made by one op can be used by the next; targets() follows the chain [90m(0.549603ms)[39m[39m
[32m✔ retargetLaws: a removed Region's entries are copied to its successors (all scope kinds with a region); merges keep the later Duty and the larger Requisition [90m(2.188807ms)[39m[39m
[32m✔ regionCapitalOf: the stored capital while valid, else the most populous province (ties by id) [90m(0.329333ms)[39m[39m
[32m✔ a Reorganization through a real turn: queued by the order, applied at step 8; cells, laws and capitals follow; the next turn runs [90m(18.457183ms)[39m[39m
[32m✔ a bad Reorganization is rejected with its reasons, not thrown; an order that stops being valid before step 8 is dropped whole [90m(6.440278ms)[39m[39m
[32m✔ setRegionCapital: stored at once for a province of the actor's Region; anything else is rejected [90m(11.488306ms)[39m[39m
[32m✔ the ruleset has ten terrains with Sea (a water terrain), water capability and traversal; Grassland carries 10x the people of Taiga [90m(3.452549ms)[39m[39m
[32m✔ the generated terrain becomes a world document with every hex a province; water provinces are unowned Wasteland with a waterBody and a derived hex surface [90m(58.564827ms)[39m[39m
[32m✔ the schema accepts the world document (waterBody, Sea terrain) and the validators find no water problem in it [90m(11.870873ms)[39m[39m
[32m✔ validators: a hex without a province, a wrong surface, a Sea province without waterBody, an owned or inhabited water province, a land province with a waterBody, a ruleset without Sea [90m(22.97179ms)[39m[39m
[32m✔ war graph: armies on foot cannot enter or cross a Sea or lake province; land steps cost 1; without the traversal data nothing changes [90m(0.87859ms)[39m[39m
[34mℹ tests 236[39m
[34mℹ suites 0[39m
[34mℹ pass 232[39m
[34mℹ fail 4[39m
[34mℹ cancelled 0[39m
[34mℹ skipped 0[39m
[34mℹ todo 0[39m
[34mℹ duration_ms 447351.426816[39m

[31m✖ failing tests:[39m

test at tests/client.test.js:9:1
[31m✖ demo package loads: 118 provinces, sea/lake hexes are not provinces, regions 6-12 hexes, cells reference real regions [90m(36.393439ms)[39m[39m
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  
  140 !== 118
  
      at TestContext.<anonymous> (file:///workspaces/Elental/tests/client.test.js:11:10)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: 140,
    expected: 118,
    operator: 'strictEqual',
    diff: 'simple'
  }

test at tests/decision.test.js:71:1
[31m✖ nothing may gate it: a covering Veto holder who refuses blocks the decision even above the bar; one who approves does not [90m(1.638684ms)[39m[39m
  AssertionError [ERR_ASSERTION]: agenda holders plus the Veto holders of the domain
  + actual - expected
  
    [
  -   'k|peasants|r1',
      'v|peasants|r1'
    ]
  
      at file:///workspaces/Elental/tests/decision.test.js:75:12
      at withMajority (file:///workspaces/Elental/tests/decision.test.js:37:149)
      at TestContext.<anonymous> (file:///workspaces/Elental/tests/decision.test.js:73:3)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: [ 'v|peasants|r1' ],
    expected: [ 'k|peasants|r1', 'v|peasants|r1' ],
    operator: 'deepStrictEqual',
    diff: 'simple'
  }

test at tests/editor.test.js:31:1
[31m✖ validators catch broken data with a jump-to path [90m(251.714302ms)[39m[39m
  AssertionError [ERR_ASSERTION]: The expression evaluated to a falsy value:
  
    assert.ok(s.errors.some(i => i.id === 'waterProvince'))
  
      at TestContext.<anonymous> (file:///workspaces/Elental/tests/editor.test.js:38:118)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at tests/editor.test.js:40:1
[31m✖ setSurface to sea removes the province, its presence, warehouse and incident edges; the cell sums then need reseeding [90m(61.581731ms)[39m[39m
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected
  
  + [
  +   {
  +     id: 'hexNoProvince',
  +     message: 'hex h:9,3 has no province (every hex is a province, water included)',
  +     path: '/world/hexes/h:9,3',
  +     severity: 'error'
  +   }
  + ]
  - []
  
      at TestContext.<anonymous> (file:///workspaces/Elental/tests/editor.test.js:43:129)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: [ { id: 'hexNoProvince', severity: 'error', path: '/world/hexes/h:9,3', message: 'hex h:9,3 has no province (every hex is a province, water included)' } ],
    expected: [],
    operator: 'deepStrictEqual',
    diff: 'simple'
  }
