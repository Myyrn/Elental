# Diplomacy — Specification

KB: `kb/diplomacy__kb.md`. Mirror of its `##/###` headings; cross-references live in kb only. Split out of `admin_war_diplomacy__spec.md` (§5–§7) on 2026-11-12; **synced to kb 2026-12-04 (Negotiation Session rev 6 and Rules rev 7: the Peace Conference alpha shape confirmed by the designer 2026-12-03 with two changes — the `war` Veto gates signing off the deal, not opening a conference, and a white peace is a named readout — plus the cession re-check, now in War's `enactPeace` on both paths (proposed), and the AI opening and proposing through `ai_war__kb.md` (proposed); no rule of the session itself changed on 2026-12-04, only pointers)**; earlier: 2026-12-03 (rev 5), 2026-12-02 (rev 4: the Peace Conference proposed), 2026-12-01 rev 3 (the treaty session confirmed by the designer, with the mark's sign and holder and the Peace Conference scope), 2026-11-29 Sanction / Dependency / Alliance rev 2 and Action Catalogue rev 2: Merger as a treaty kind; Axis Bundle rev 2: border openness; Leverage Categories rev 2: Economic readout note. Besides kb, sources: `src/modules/diplomacy/{actions,common,covert,module,readouts,treaties,border,merger,negotiation}.js` (`negotiation.js` re-read and rewritten 2026-12-04), `src/engine/engine.js` (`gate`, imported by `negotiation.js` for the AI sign-off check), `src/modules/war/module.js` (`enactPeace`, `peaceEvaluation`), `src/modules/ai/aiPeace.js`, `src/modules/countries/standing.js` (Government-to-Government `opinion`), `src/client/readoutsDiplomacy.js` and `src/ui/{forms,app}.js`, `src/ui/views/world.js` (the negotiation query, forms and card; re-read and edited 2026-12-04), `tests/diplomacy.test.js`, `tests/espionage.test.js`, `tests/economics_zones.test.js` (border openness), `tests/merger.test.js` and `tests/merger_debts.test.js` (**written 2026-11-29 / 2026-12-01, not run**), `tests/negotiation.test.js`, `tests/negotiation_ui.test.js` (**written 2026-12-01, not run**), `tests/peace_conference.test.js` (**written 2026-12-02, rewritten 2026-12-04, not run**), `tests/ai_peace.test.js` and `tests/enact_peace.test.js` (**written 2026-12-04, not run**). Where code and the old spec disagree, **code wins** (**code-led**). Anything the kb does not state is **(spec decision)**; both are listed under Status. Parts the code has not reached are **(target)**: most of the Action Catalogue, tariffs, Improve Relations.

## Data Structures

State (`makeDiplomacyState`, `common.js`):
```js
state.diplomacy = { treaties: Treaty[], cbs: CB[] /*event-based only*/, leverage: Record<pairKey, ModifierStack>, covert: CovertRecord[] /*last 80*/, grants: FacilitationGrant[],
                    proposals: Proposal[], negotiations: Record<id, Negotiation> /*since 2026-12-01*/, recognition: Record<blocId|countryId, {recognizers: Id[]}>, claims: {holder, target, province}[], rejected?: {id, turn, reason}[] /*last 20*/, rekeyed?: Record<blocId, countryId> }
// Treaty = { id, kind: 'Sanction'|'Dependency'|'Alliance'|'Confederation'|'Cooperation'|'Merger', status: 'active'|'broken'|'ended'|'replaced'|'executed', since, axes: AxisGrant[],
//            parties?, imposers? /*Sanction*/, target?, overlord?, subject?, tier? /*Alliance*/, against? /*Coalition*/, stripsCB?, backed?, breach?,
//            senior?, lesser?, inherited? /*Merger record: {wars, treaties, ended, debts}, status 'executed', never 'active'*/, endedBy? /*'merger'*/ }
// Proposal = { id, from, to, kind, tier?, axes, cooperation?, guarantor?, overlord?, senior? /*Merger*/, subject?, amend?, turn, status: 'pending'|'rejected', accepted? }
```
Pipeline (code-led): `step7 = resolveNegotiations → resolveProposals → resolveCovert → decayStacks`; war-declaration effects run through the scheduler handler `diplomacy.warDeclared` (scheduled by `declareWar`, `war__spec.md`); peace ratification is War's handler `war.peaceResolve` (one-shot proposal) or a concluded Peace Conference session below; both end in War's `enactPeace` (installs treaties through `services.diplomacy.installTreaty`, cedes provinces **that still belong to the ceding side (2026-12-04, proposed)**, removes Occupation, ends the war). A ratified Merger is executed inside `resolveProposals` (below) or, when it is a term of a concluded session, inside `resolveNegotiations`.

### Casus Belli (CB)
Code: `readouts.js` (`activeCBs`, `grantCB`, `bestCBRank`, `externallyRecognised`, `applyOverreach`, `goalsRank`, `closeness`), `common.js` (`TIERS`, `rank`)
```js
CB.tier ∈ Grievance < Rights < Sovereignty < Existential            // TIERS order in common.js; rank(tier) numeric
activeCBs(ctx, holder, target) = [                                   // derived on read, except event-based
  state-based  : occupied territory of holder held by target → {Sovereignty, 'occupied-territory'};  unremedied treaty breach by target → {breach.tier ?? Rights, 'unremedied-breach'}   // persist while the fact holds, no timer
  event-based  : state.diplomacy.cbs[].mods summed > T('eps.cb') → {tier, reason, id, recognised: externallyRecognised(cb)}
  structural   : claims (holder→target province still owned by target) → {Rights, 'claim'};  nationalism (holder's titular Nation presence ≥ T('cb.nationalism.share') in a target province) → {Rights, 'nationalism'};
                 militaristic ≥ T('cb.militaristic.wars') wars started by holder (non-internal, non-chained) → {Rights, 'militaristic-disposition'} (against ANY target) ]
grantCB(ctx, holder, target, tier, reason, magnitude) pushes a mod {value, decay: {kind:'exp', rateKey:`cb.decay.${tier}`}}   // persistence scales with tier via the decay key
externallyRecognised(ctx, cb) = !exists active Sanction with target === cb.holder && stripsCB          // independent of tier; the target's own recognition is untouched
```
- **Overreach** (per observer, never global): `gap = max(0, goalsRank(war.goals) − bestCBRank(war.a, war.b))`; `mag = T('overreach.k') × gap`; for each observer `o ≠ war.a`: `h = mag × closeness(o, war.b)` → `addReputation(o, war.a, −h, 'overreach')`. `GOAL_TIER = {tribute: Grievance, cede: Rights, dependency: Sovereignty, annex: Sovereignty}`. `closeness = clamp01(max(treatyTier factor `closeness.<tier>`, Dependency `closeness.Dependency`, kin `closeness.kin`) + min(1, tradeDependency/T('overreach.tradeNorm')))`. Applied in `warDeclared` and stored as `war.overreach`.
- Existential CBs are event-based (granted through `grantCB`); the derivation from the Great-War chain is not automatic **(code-led)**.
- Sources of event-based CBs in code: ad hoc Sanction (Grievance, `cb.mag.sanction`), detected covert influence (Rights/Grievance, `cb.mag.covert`), exposed false flag (Rights), `denounce` (Rights/Sovereignty `cb.mag.break`), recognising rebels (Sovereignty `cb.mag.recognize`).
- A Merger re-keys the lesser's claims and CBs (as holder or target) to the senior and drops the self-pairs (`merger.js`).
- **Not in code**: Oppression-of-a-Nation CB (tier by kin/titular link), kin-state appeal, tariff-asymmetry and blocked-edge CBs, annexation as a forced-annexation act, the militaristic disposition from the Portrait (code counts started wars), Decision Log input, the Rights-tier CB a creditor Country gets from a cross-Country credit default (Economics kb, Credit; the cell-level hits are polity's).

### Reputational Leverage
Code: `readouts.js` (`addReputation`, `reputation`, `decayStacks`, `allianceBonus`)
```js
state.diplomacy.leverage[pairKey(observer, subject)] = {baseline: 0, mods: [{id, value, decay:{kind:'exp', rateKey:'leverage.decay'}, turn, reason}]}   // directional; observer's belief about subject
addReputation(ctx, observer, subject, delta, reason)       // no-op for observer === subject or delta 0
reputation(ctx, o, s) = stackValue(stack) + allianceBonus(o, s)       // allianceBonus = T('rep.allianceBonus') while treatyTier(o,s) is any alliance-like tier; derived from the treaty graph, never stored
decayStacks: tick every stack (kernel modifiers), delete empty ones, tick and prune cbs below T('eps.cb')
```
- Feeds in code: overreach (−), sanction (`rep.sanction`), covert detection (`rep.covert`), false-flag exposure (`rep.falseFlag`), treaty break (`rep.break`, scaled by closeness `rep.breakClose`), recognising rebels (`rep.recognize`), secession recognition (`recog.standing`), **and, written 2026-12-01 and not run, the negotiation withdrawal mark (`neg.withdrawMark`, reason `withdrawal`, Negotiation Session below)**. **Not in code**: promise fulfilled, Veto/treaty compliance, rejecting a coalition-backed demand. A Merger does not move the lesser's stacks (`leverage` keys naming it stay).
- Never spendable; separate from the Portrait's Ruthlessness axis (`axisLoads` on actions feed the Portrait in polity).

### Great-power backing (derived — replaces "Concert", 2026-11-03)
Code: `readouts.js` (`power`, `greatPowerBacked`, `armyMen`)
```js
power(c) = T('gp.milWeight') × armyMen(c)/Σ armyMen + (1 − T('gp.milWeight')) × population(c)/Σ population        // (code-led) stand-in for "ranked by the Military and Economic readouts"
greatPowerBacked(imposers) = Σ power(imposers) / Σ power(all Countries) ≥ T('gp.share')                            // derived predicate; no body, no vote
```
- Applied to `imposeSanction` (`treaty.backed`; an ad hoc one grants the target a Grievance CB, a backed one does not). "Great-War chain" = `warChain` below, treaty-graph propagation only. Coalition backing as an Existential CB: not in code.

### Government-to-Government standing (settled 2026-11-03)
Code: `countries/standing.js` (`opinion`, `governmentStanding`, `foreignStanding`, `sympathy`), derive `ctx.derive.countries.opinion` (written 2026-11-29, tests not run; the alpha forms are in `countries__spec.md`, RelationState); the AI reads it first (`ai/diplomacy/reads.js`)
```js
RelationState.opinion(A, B) = amalgamStanding(A, B) + alignment(amalgam(A), observedPortrait(B)) + Σ improveRelations modifiers        // derived, not a stored stock; see countries__spec.md for the alpha form
```
- Improve Relations (target): `opinionMods[pairKey]` ModifierStack, read by `opinion` when present; refresh to full on repeat (never stacks); nothing writes it yet.

### Leverage (general)
Code: none
- No scalar and no module code: instrument selection is AI — Diplomacy. Nothing to implement here.

### Leverage Categories (readouts settled 2026-11-02; weights by AI-Diplomacy from the Portrait, settled 2026-11-03)
Code: `readouts.js` (`leverage`, `tradeDependency`), derive export `leverage` in `module.js`
```js
leverage(ctx, a, bOrBloc /* Country id or array of Country ids */) = {                                // derived each call, never stored, never summed
  economic:   Σ tradeDependency(a, b)            // capacity of trade edges crossing the two Countries (zoneEdges/throughputCap)
  diplomatic: Σ reputation(b, a)                 // the Reputational stack of the other side toward a
  military:   armyMen(a) − Σ armyMen(b) − T('leverage.exhaustion') × countryExhaustion(a)       // (code-led) Show of Force is NOT yet in this sum
  cultural:   Weight-weighted mean over the target's cells of (1 − mean |effectivePref(cell, axis) − amalgam(a)[axis]| / 2) }    // output side (confirmed 2026-11-04)
```
- Show of Force feed (`war__spec.md`): add `+ Σ stack value of state.war.showOfForce['a|b']` to `military` (target).
- Existential-threat override trigger = core province occupied or an Existential CB held against the Country (settled kb); weighting itself is `ai_diplomacy__spec.md` (`edge`, `posture.js`).
- **Consumer (2026-11-29)**: a Merger compares each category with its own threshold (`merger.lev.*`) and requires a count of them (`merger.lev.categories`); it never sums them (`merger.js`, `mergerReadout`).
- **Consumer (2026-12-01)**: the withdrawal mark of a negotiation compares the four categories one by one in both directions and counts the ones each side wins (`negotiation.js`, `strongerParty`); it never sums them.
- **Consequence of cross-border zones (kb Leverage Categories rev 2, 2026-11-15; Economics kb Trade-Zone Network rev 4)**: `tradeDependency` counts trade edges between zones owned by different Countries. Zones are no longer bounded by Country borders, so with open borders the cross-Country edges shrink and `economic` leverage (and the trade term of `closeness`) can fall; it rises again where an embargo or bans split the zones. By derivation, no separate rule. The designer reports the existing suite green after the change (2026-11-16), so no current assertion depends on per-Country zones; a scenario-level check of the readout is still worth doing in the alpha scenario.

### Negotiation Session (2026-11-10)
Code: `negotiation.js` (`openNegotiation`, `openPeaceConference`, `putTerm`, `removeTerm`, `acceptTerms`, `withdrawNegotiation` via `registerNegotiationActions`; `resolveNegotiations`, `satisfaction`, `checkTerm`, `peaceTerms`, `strongerParty`, `vetoedByWar`, `withdraw`, `conclude`, `concludePeace`, `negotiationReadout`, `negotiationsOf`, the constants `STALE_CEDE`, `PEACE_KINDS`, `NEG_DEFAULTS`), `common.js` (`makeDiplomacyState`), `module.js` (step 7, derives `negotiation` and `negotiations`); the UI: `client/readoutsDiplomacy.js` (query `negotiations`), `ui/forms.js` (six forms), `ui/app.js` (`draftOptions`), `ui/views/world.js` (the Negotiations card in the Treaties tab); AI orders: `ai/aiPeace.js` (proposed 2026-12-04, `ai_war__spec.md`). **Treaty session written 2026-12-01 (alpha shape confirmed by the designer the same day); Peace Conference kind written 2026-12-02, confirmed 2026-12-03 with the changes below, and rewritten accordingly 2026-12-04; tests written, not run.**
```js
state.diplomacy.negotiations: Record<id, Negotiation>        // no turn limit, no deadline; older saves get `{}` on first use
Negotiation = { id, kind: 'treaty'|'peace' /*absent = treaty*/, war? /*peace only*/, a /*opener*/, b, state: 'open'|'concluded'|'withdrawn', opened, closed?, closedBy? /*Country that withdrew; null when a party was merged away or the war ended*/, reason?, mark? /*size of the withdrawal mark, 0 if none*/,
                result?: {term, installed, reason?}[],
                terms: {a: Term[], b: Term[]}, accepted: {a, b}, walkout: {a, b}, optIn?: Record<termId, boolean> /*peace only*/ }      // `terms.a` are the terms put by `a`
Term = { id, by, spec: {kind, tier?, axes, cooperation?, guarantor?, overlord?, senior?, class? /*peace: 'obligatory'|'optional'*/, province?, recipient? /*Cede*/}, turn }
asProposal(n, t) = { id: t.id, ...t.spec, axes, from: t.by, to: the other side, subject (Dependency: the party that is not the overlord), turn }       // what `treatyValue`, `ratify`, `executeMerger` read (a Cede term keeps its own `recipient`)
NEG_DEFAULTS = { 'neg.walkoutGap': 2, 'neg.withdrawMark': 1, 'neg.peace.relief': 0.2, 'neg.peace.cede': 0.3 }       // negKey(ctx, k) = ruleset.tuning[k].value ?? NEG_DEFAULTS[k]; the first two are in tuning.defaults.json (2026-12-03), the last two are code defaults only (2026-12-04)

Actions (all `class: 'event'`, public, no cost; the actor must be a party; **only `acceptTerms` is gated, and only in a Peace Conference**):
  openNegotiation {with}              validate: known other Country, not self, no open TREATY session between the pair. apply: does nothing when the live state already holds that open session (step-2 guard, 2026-12-04); else a new record (kind 'treaty', ids 'ng…'), walkout = {a: w, b: w} with w = T('stance.approve') − negKey('neg.walkoutGap')
  openPeaceConference {war}           NOT gated (2026-12-03: opening sets a table and decides nothing); validate: the war is active, not ended, not internal, both sides Countries, the actor a party, no open conference for this war.
                                      apply: does nothing when the live state already holds an open conference for the war (step-2 guard); else a new record (kind 'peace', war, optIn {}); a = the actor, b = the other side of the war
  putTerm {id, term}                  validate: checkTerm. apply: push to terms[side]; an Alliance chain tier removes every lower chain term on the table (both sides); then signOff(n, side)
  removeTerm {id, termId}             validate: the term exists and the actor put it. apply: remove; then signOff(n, side)
  acceptTerms {id, terms?}            validate: the table is not empty (a peace session: may be empty, a white peace). apply: accepted[side] = true; peace: for every OPTIONAL term of the other side, optIn[term] = (terms omitted ? true : terms includes it)
                                      gateDomain(ctx, a) = 'war' when a.params.id is an open Peace Conference of the actor, else null (a treaty session, an unknown id)
                                      impact(ctx, a, key) (peace only; {cost: 0, relief: 0} otherwise or for an unknown cell) = { cost: min(1, neg.peace.cede × s), relief: neg.peace.relief },
                                        s = share of the cell's Region provinces (ctx.derive.worldmap.regionProvinces(cell.region)) that the signer cedes in dealOf(n, signer, named); named = the Set of params.terms, null when omitted
                                        dealOf(n, me, named) = every obligatory term + the terms `me` put + the other side's optional terms that `named` contains (all of them when named is null)
  withdrawNegotiation {id}            apply: withdraw(ctx, n, actor, 'withdrawn')
signOff(n, me) = { accepted = {a: false, b: false}; optIn = {};  if (!isPeace(n) && canSign(n)) accepted[side(me)] = true }          // treaty session: the editor signs off; PEACE session: an edit signs NOBODY off (2026-12-03), every acceptance is cleared

checkTerm(ctx, n, by, spec): treaty session — kind ∈ KINDS and not Sanction; peace session — kind ∈ PEACE_KINDS = Cede | Dependency | Alliance | Confederation | Cooperation, class ∈ obligatory | optional;
  Cede: recipient ∈ {by, other}, `province` must belong to the party that is NOT the recipient;  Alliance tier ∈ ALLIANCE_TIERS; every axis in ruleset.axes and not postAlpha; Guarantee: guarantor (defaults to `by`) a party; Dependency: overlord a party; Merger (treaty session only): senior a party, no axes, mergerCheck(senior, lesser).ok;
  chain (CHAIN = BenevolentNeutrality < Defensive < StandingOffensive): refused when a term of chain index ≥ this one is on the table ('covered by …' / 'the same Alliance link is already on the table'); Coalition and Guarantee are outside the chain; an identical term (kind, tier, axes, cooperation, guarantor, overlord, senior, province, recipient) is refused
satisfaction(ctx, n, c): treaty session = mean over every term on the table (both sides') of stance(c, asProposal, {selfInterest: treatyValue(party, p), modifier: 1 + T('treaty.rep') × reputation(party, other)}), 0 for an empty table (the same fns as `ratify`);
                         peace session = ctx.derive.war.peaceEvaluation(c, other, peaceTerms(n, obligatory terms of both stacks)), with peaceTerms = {cede: [{province, from: other(recipient), to: recipient}], treaties: [asProposal of the treaty terms]}
vetoedByWar(ctx, n, country, terms) = false when ctx has no registry or no polity module with gateHolders (a fake test ctx); else gate(ctx, {type: 'acceptTerms', actor: {kind: 'government', country}, params: {id: n.id, terms}}).blocked      // engine.js; never queued or logged
hooks = { stronger: strongerParty, vetoed: vetoedByWar }          // exported, so a test can stand in for the Leverage readout and the Veto gate
step7 → resolveNegotiations: for each open session, in id order:
  a party no longer a Country, or merged away → closed 'withdrawn', closedBy null, reason 'a party no longer exists (merged)';  a peace session whose war is missing, ended or inactive → closed 'withdrawn', closedBy null, reason 'the war has ended', mark 0
  sat = {a, b}; a side with sat < walkout withdraws (`a` first when both are low) → withdraw(ctx, n, thatSide, 'walkout')
  peace: aiOptIn FIRST — for every optional term whose recipient is an AI Government, optIn[term] = approves(peaceEvaluation(recipient, proposer, obligatory + that term))
  an AI side (not `isPlayer`) with canSign (treaty: a non-empty table; peace: always) and sat ≥ T('stance.approve') sets accepted[side] = true — in a peace session ONLY IF hooks.vetoed(ctx, n, country, ids of the optional terms of the other side it accepted) is false (the war Veto holders of its Government would not refuse the deal it would sign); otherwise no sign-off this turn
  accepted.a && accepted.b && canSign → conclude (treaty) or concludePeace (peace)
conclude: terms in table order, Mergers last; each p = asProposal + accepted: true; ratify(p) and ratify(mirror p, from/to swapped) must both be ok (Veto holders of both Countries, ForeignPolicy consent, Merger conditions again);
  ok → enact (Merger: executeMerger; else installTreaty with the same spec the proposal path builds, Guarantee: parties [guarantor, other]); not ok → result {term, installed: false, reason}; the session closes 'concluded' with `result`
concludePeace: chosen = obligatory terms + optional terms with optIn[term]; stale(t) = t is a Cede whose province's owner is no longer the ceding party (other(recipient));  taken = chosen minus stale;
  result per term: {installed: true} if taken, {installed: false, reason: STALE_CEDE} if chosen but stale ('the province no longer belongs to the ceding side', 2026-12-03 re-check), else {installed: false, reason: 'optional term not accepted'};
  the treaty terms taken are installed with `enact` WITHOUT `ratify` (the `war` Veto at sign-off took its place, as the one-shot path's proposing does);
  then ctx.services.war.enactPeace(war, {cede: peaceTerms(n, taken).cede, treaties: []}) (cessions, Occupation of both sides removed, the war ends — also when every cession was struck); the session closes 'concluded'.   // enactPeace re-checks every cession itself since 2026-12-04 (proposed): here nothing stale reaches it, the reasons are this function's
withdraw(ctx, n, by, reason): state 'withdrawn', closedBy = by, closed = turn, reason;  stronger = hooks.stronger(ctx, n.a, n.b);  if stronger === by: mark = negKey('neg.withdrawMark'); addReputation(other, by, −mark, 'withdrawal');  else mark = 0
strongerParty(ctx, x, y): wins(p, q) = number of categories c in {economic, diplomatic, military, cultural} with leverage(p, q)[c] > leverage(q, p)[c]; the one with more wins, null on a tie (bilateral only; categories never summed)
negotiationReadout(ctx, id, viewer?) = {id, kind, war, a, b, state, opened, closed, closedBy, mark, result, optIn, whitePeace, terms: [{id, by, spec}], accepted, satisfaction: {a, b} /*open sessions only*/, walkout,
                                       meter: viewer is a party → {other, satisfaction, walkout, accepted, stamp: 'live'} (alpha: exact; 'estimated' once fog of war exists)}
  whitePeace (2026-12-03, derived, never stored) = isPeace(n) && state !== 'withdrawn' && taken === 0, with taken = (open: the number of obligatory terms + terms with optIn on the table; concluded: the number of result entries with installed)
negotiationsOf(ctx, country) = every session naming the country, as readouts;  closed sessions: the last 20 are kept, older ones are pruned in id order
```
- `hooks.stronger` and `hooks.vetoed` are exported so a test can stand in for the Leverage readout and the Veto gate; production code uses `strongerParty` and `vetoedByWar`.
- **(spec decisions, treaty session, confirmed with the kb 2026-12-01)**: the editor signs off; an AI Government signs off at `stance.approve`; the walk-out threshold is `stance.approve − neg.walkoutGap` and is stored at opening; satisfaction is the mean over both sides' terms; terms that fail ratification are struck and the rest installed; at most one open treaty session per pair. **`neg.walkoutGap` = 2 and `neg.withdrawMark` = 1 are in `tuning.defaults.json` since 2026-12-01 (placeholders), with the code defaults `NEG_DEFAULTS` as a fallback.** Note: `stance.approve` is 0 in that file, so the walk-out threshold is −2.
- **(spec decisions, Peace Conference, confirmed by the designer 2026-12-03 with the kb's rev 3)**: a separate action `openPeaceConference` instead of a parameter of `openNegotiation`; the session fields `kind`, `war`, `optIn`; Cede as `{province, recipient}`; a white peace allowed on an empty table and shown by the derived `whitePeace`; satisfaction on obligatory terms only; the AI's per-term test; peace terms not ratified by the treaty Veto holders; a conference closes without a mark when its war ends or a party is merged away; **the `war` Veto gates signing off (`acceptTerms`), not opening; editing a Peace Conference signs nobody off and clears both sign-offs (the designer's change)**; **the cession re-check at conclusion (built on the designer's order)**.
- **(spec decisions, 2026-12-04, to confirm)**: the Veto `impact` of signing off a peace deal — `relief = neg.peace.relief` (0.2, as the one-shot `proposePeace`) and `cost = min(1, neg.peace.cede × s)` with `neg.peace.cede` = 0.3 and `s` the ceded share of the Region's provinces (placeholders; code defaults only, not yet in the tuning file); the other side's optional terms count in the signer's deal only if the signer names them (all when none are named); an AI side's sign-off is checked by the engine's own `gate` at step 7 through `hooks.vetoed` because it is an automatic act, not an order; a stale Cede is struck with `STALE_CEDE` and the rest installed, the war ending even when every cession is struck; `acceptTerms` by a player goes through the ordinary step-2 gate (force-through allowed, as for any domestic refusal); **the step-2 guard in the two open actions** (validity is judged against the start-of-turn state, so two opens planned in one turn must make one session); **the AI side: `ai/aiPeace.js` opens and fills a Peace Conference with `openPeaceConference` and `putTerm` (`ai_war__spec.md`; proposed)**.
- A Merger in a concluded treaty session is ratified like a proposed one: `ratify` is called for the term in both directions (the second with `from`/`to` swapped), so the cells of each Country go through `ratifyTreaty.impact` and the lesser's carry `merger.cellLoss`, as on the proposal path.
- The old paths stay: `proposeTreaty` / `answerProposal` with `treaty.proposalTTL` is the one-shot treaty proposal, `proposePeace` the one-shot peace proposal (`war__spec.md`; its proposing is its sign-off, gated by `war`; **its cessions are re-checked by `enactPeace` since 2026-12-04, proposed**); the session is the multi-term alternative. **Not in code**: bloc-pair scoping, AI Countries opening or proposing in a **treaty** session, fog-of-war estimate; for the Peace Conference: internal conflicts, concessions in the Rights/Duties vocabulary, a Merger or Sanction as a peace term.
- **UI (written 2026-12-01, the Peace Conference part 2026-12-02, White Peace and Sign off 2026-12-04, tests not run; the full list is in `ui__spec.md`, which describes the Peace Conference part since 2026-12-04)**:
```js
query negotiations {country} → readouts of every session naming the country (negotiationsOf), open ones first, newest first; satisfaction and walkout rounded to 2 decimals; meter {other, satisfaction, walkout, accepted, stamp: 'live'}; peace sessions carry kind 'peace', war, optIn and whitePeace
forms (group Diplomacy unless noted; builders in forms.js): openNegotiation {with}; openPeaceConference {war} (group War); putTerm {id, term} (term = the treaty body shared with proposeTreaty: kind, tier, overlord/senior as me|them resolved against the session's counterpart, axes, terms, cooperation;
  for a peace session also kind Cede {province, recipient: me|them} and the class; a Cede term in a treaty session is an error; the class is sent only for a peace session);
  removeTerm {id, termId} (select value `<session>|<term>`); acceptTerms {id, terms?} (terms = a comma list of optional term ids, blank = all); withdrawNegotiation {id} (its help text is the withdrawal warning)
draftOptions (app.js) adds negotiations (open sessions, peace ones labelled), negoWith (session → counterpart), negoKind (session → 'treaty'|'peace'), negoTerms (your own terms on open tables)
Treaties tab → card "Negotiations (n open)": per session the table (your terms with ✕; Cede and optional terms marked, accepted optional terms ticked; a peace session with `whitePeace` shows the badge White Peace and its explanation, never "empty"), both sign-offs, the other side's satisfaction as a bar with its walk-out threshold, or for a closed session the result / who withdrew / the mark;
  buttons put term, accept (treaty session) or sign off (peace session), withdraw; "Open a negotiation", "Open a Peace Conference" (also on the Military tab)
```

### Axis Bundle (shared substrate — Sanctions/Dependency/Alliance)
Code: `readouts.js` (`axisGrants`, `grantsOver`), `treaties.js` (axis hooks), `border.js` (`ownerTradeFactor`, `borderOpenness`), `ruleset.axes`
```js
AxisGrant = {axis, terms, scope?}
axisGrants(ctx) → [{grantor, grantee, axis, terms, scope, treaty}]    // Dependency: subject→overlord; Sanction: target→each imposer; Confederation/Alliance axes symmetric over parties
grantsOver(ctx, grantor, axis) = axisGrants(ctx).filter(g => g.grantor === grantor && g.axis === axis)
```
| Axis | Engine hook (code) |
|---|---|
| CultureLanguageSovereignty | `titularForced(country)` = grantees that force titular status; read by Countries |
| MilitaryCap | `militaryCap(country)` = min `terms.maxMen`; `war.fieldUnits` validate rejects above it (tested); breach CB for neighbours: not in code |
| ForeignPolicy | `ratify`: the party cannot ratify without the grantee's consent unless `reputation(grantee, party) ≥ veto.repMin` (tested); also the axis whose cession blocks a Merger (below) |
| TradeAccess | `tradeFactor(za, zb, good)` = 0 for `terms.embargo` against the named third Country (every good); also lowers `borderOpenness` to 0 |
| ResourceExportBan | `tradeFactor` = 0 for `terms.good` between grantor and grantee; Economics reads `derive.diplomacy.tradeFactor`; lowers `borderOpenness` by the share of goods banned |
| Fortification | no consumer yet |
| LaborMigrationBan | `laborMigrationBanned(a, b)` derive; no Economics/World Map consumer yet |
| DomainVeto | `foreignVetoes(ctx, a, domain)` returns grantee Countries whose `reputation(grantee, country) < veto.repMin`; `engine.gate()` refuses unconditionally and Control cannot force it (tested) |
| Succession / Common Ruler | post-alpha; `axisOk` rejects axes marked `postAlpha` |
- `ruleset.axes[axis] = {postAlpha?, …}` is the menu; `axisOk` validates `proposeTreaty`/`imposeSanction`; `checkTerm` applies the same test to a term.
- **(code-led)** foreign vetoes are exercised by reputation (a grantee with no grudge lets the act through), not by a full stance computation; `actions__spec.md` Gating records the same.
- **Border openness (settled 2026-11-15; kb: Axis Bundle rev 2 here and Trade-Zone Network rev 4 in `economics__kb.md`; aggregate confirmed by the designer)**:
```js
ownerTradeFactor(ctx, a, b, good, grants = axisGrants(ctx)) = 0 if a ResourceExportBan on `good` or a TradeAccess embargo binds the pair (either direction), else 1;  1 when a === b or either is unowned
borderOpenness(ctx, a, b) = 1 if a === b or either is unowned;  else mean over Object.keys(ruleset.goods) of ownerTradeFactor(a, b, good)       // ∈ [0,1], symmetric; derive.diplomacy.borderOpenness
```
  Economics' `hubOf` reads it (`economics__spec.md`, Trade-Zone Network): a border below `zone.openFloor` (placeholder 0.1) counts as closed, above it the pull is multiplied by the openness. An embargo or a ban on every good reads 0; a ban on 2 of 4 goods reads 0.5. **Tariffs do not lower it yet** (not in code; the kb: they will lower it by their rate).
- **(code-led, to fold later)** `ownerTradeFactor` duplicates the grant matching of `treaties.tradeFactor`, which is keyed by zone hubs (it reads the hubs' owners); `tests/economics_zones.test.js` asserts the two agree for every good in both directions. Fold `tradeFactor` onto `ownerTradeFactor` the next time `treaties.js` is edited.

### Sanction / Dependency / Alliance
Code: `actions.js` (`proposeTreaty`, `answerProposal`, `imposeSanction`, `denounceTreaty`, `ratifyTreaty` pseudo-type), `treaties.js` (`ratify`, `treatyValue`, `resolveProposals`, `installTreaty`, `denounce`, `warChain`, `joinWars`, `warDeclared`), `common.js` (`KINDS`, `ALLIANCE_TIERS`, `NON_AGGRESSION`), `merger.js` (Merger)
- `proposeTreaty {to, kind: Dependency|Alliance|Confederation|Cooperation|Merger, tier?, axes?, cooperation?, guarantor?, overlord?, senior?, amend?}` (event, gate `treaty`, public): rejects Sanction kind, unknown party, a rebel bloc for anything but a Guarantee, unknown tier/axis, an identical pending proposal. `imposeSanction {target, axes, stripsCB?}` (event, gate `treaty`): merges imposers into an existing Sanction with the same axes; `backed = greatPowerBacked(imposers)`; ad hoc → Grievance CB for the target; `addReputation(target, imposer, −rep.sanction)`.
- **Ratification** (`ratify`, step 7): (1) ForeignPolicy grants over each Country party; (2) a rebel-bloc recipient accepts; (3) an AI recipient decides at once by `approves(stance(to, p, ctx, treatyStanceFns))` with `selfInterest = treatyValue(party, p)` and `modifier = 1 + T('treaty.rep') × reputation(party, other)`; a player recipient waits for `answerProposal` until `treaty.proposalTTL`; (4) `polity.gateHolders(…,'treaty')` cells must each approve via `ratifyTreaty.impact` (cost/relief from `treaty.cell*` keys); the Government's own acceptance is not required to exceed the Veto holders'. Rejected proposals append to `diplomacy.rejected`. A concluded treaty negotiation session calls `ratify` for each term with `accepted: true` (steps 3 skipped) in both directions; a concluded Peace Conference does not call it (the `war` Veto at sign-off took its place).
- `treatyValue`: Alliance Guarantee (guarantor `−treaty.guaranteeBurden`, guaranteed `+treaty.guaranteeBenefit`), BenevolentNeutrality `treaty.bn`, Defensive/StandingOffensive/Coalition `treaty.pact − treaty.pactBurden − treaty.axisBurden × n`, Dependency (overlord `treaty.axisGain × n`, subject `treaty.depBenefit − treaty.axisBurden × n`), Confederation `treaty.conf − treaty.axisBurden × n × treaty.confAxisShare`, Cooperation `treaty.coop × max(1, #axes)`, **Merger `mergerTreatyValue` (below)**; plus `treaty.enemy` when parties share an enemy.
- `warChain(war)`: attackers/defenders closure over `Alliance` treaties: Guarantee → guarantor defends the guaranteed (no reciprocal); Defensive → defenders always, the attacker's allies only if an externally recognised CB exists (none = no cause); StandingOffensive → ally joins; Coalition → joins only `against` the named enemy. `joinWars` creates chained wars `{chained, chainedFrom}`, hostilities from next turn's step 4, skipped for non-aggression pairs (`NON_AGGRESSION`, Confederation). `warForbidden(a, b)` rejects `declareWar` between partners (tested).
- `denounce`: status `broken` (a Sanction lifts: `ended`, no breach); `breach = {by, tier: Dependency ? Sovereignty : Rights}`; wronged parties get an event-based CB `broken-treaty` (`cb.mag.break`) and every observer `−rep.break` (closeness-scaled by `rep.breakClose`).
- Tier table per kb (Guarantee, BenevolentNeutrality, Defensive, Coalition, StandingOffensive, Confederation) is encoded by `ALLIANCE_TIERS` and `treatyTier` (strongest alliance-like tier binding two parties). Confederation: symmetric axes over `parties`, no overlord; changes need mutual consent via `amend`; Dependency's titular status survives unless CultureLanguageSovereignty is bundled.
- Recognition route (rebel blocs): `recognizeBloc {bloc}` (event, gate `treaty`; only when the bloc's goal is independence or the Government refused its terms; the parent cannot recognise) → `recognize`: adds a recognizer, grants the parent a Sovereignty CB `recognized-rebels` against the recognizer and `−rep.recognize`; `joinGuaranteedWars` pulls a guarantor into the bloc's internal war; `onBlocEnded` ends chained wars and treaties naming the bloc; `onFormation` re-keys treaties, recognition and grants to the new Country (all tested).
- **Merger (kb 2026-11-29; code written 2026-11-29, tests not run)** — a treaty kind that executes once; the rule and the full execution list are in `countries__spec.md` (Country Lifecycle), the code in `merger.js`; here only the Diplomacy hooks:
```js
proposeTreaty {to, kind: 'Merger', senior}: validate — senior ∈ {proposer, to}; no axes; mergerCheck(senior, lesser).ok (Leverage categories met ≥ merger.lev.categories, strategic terms met ≥ merger.strat.terms, no forbidding Dependency, both Countries unmerged, the lesser owns a province)
the Proposal stores `senior`;  ratify re-checks mergerCheck at step 7 (reason: 'merger conditions no longer hold: …');  treatyValue = mergerTreatyValue (senior: merger.gain × strategic terms met / 3; lesser: −merger.loss + merger.pressure × Leverage categories met / 4)
ratifyTreaty.impact adds merger.cellLoss to the recipient's cells when the recipient is the lesser
resolveProposals: a ratified Merger calls executeMerger(ctx, {senior, lesser}) instead of installTreaty; the record {kind: 'Merger', status: 'executed', senior, lesser, parties, inherited} joins state.diplomacy.treaties (never 'active', so the treaty graph ignores it)
```
  Forbidding Dependency = an active Dependency whose subject is the lesser, whose overlord is not the senior and whose axes include `ForeignPolicy`; every other Dependency of the lesser ends quietly at execution (`endedBy: 'merger'`, no breach, no CB). **Coded 2026-12-01 (not run)**: the absorbed Government's debts (`state.economy.obligations`, debtor `gov:<lesser>`) are re-keyed to `gov:<senior>` by `rekeyGovernmentDebts`, a record the senior already owes the same creditor absorbs the incoming one, the lesser's pending `borrowRequest` is cleared, and the record lists `inherited.debts` (`tests/merger_debts.test.js`). **Not coded**: the lesser's Reputational Leverage stacks and recognition entries, entitlement loss for the absorbed cells. The UI form for a Merger (a kind and a Senior field in the `proposeTreaty` form, and as a term in `putTerm` of a treaty session) is in code since 2026-12-01 (`ui__spec.md`).

### Cooperation / Facilitation Grant
Code: `actions.js` (`grantFacilitation`, Cooperation via `proposeTreaty`)
```js
grantFacilitation {to, from /*grantor province*/, good, qty, dest?}   // event, public→(code) covert default; validates the stock and ownership; real zero-sum transfer warehouse→warehouse
  push {id, grantor, to, good, qty, turn, dest} to state.diplomacy.grants          // `to` may be a Country or a rebel bloc (dest = a province it holds)
Cooperation(A,B) = a Treaty {kind:'Cooperation', cooperation: ['Trade'|'Scientific'|'LegalJustice'…]}; exists with no political alliance
```
- **(code-led)** `grantFacilitation` is `defaultVisibility: 'covert'`; the kb catalogue lists "Gift / Facilitation Grant" under Cooperation without a visibility. Terms beyond a good transfer ("scoped micro-Right") are not modelled.

### Diplomacy/Espionage Action Threshold (settled 2026-11-02)
Code: `covert.js` (`targetScale`, `opThreshold`, `espionageTotal/Committed/Free`, `resolveCovert`), `kernel/threshold.js`
```js
targetScale(ctx, region) = population(region) / T('espionage.popUnit')          // each Region-targeted type declares its own; never the opponent's size
opThreshold(ctx, p) = threshold(TYPE[p.kind], tier, {region}, ctx) + (p.falseFlag ? T('thresholds.falseFlag') × targetScale : 0)      // tier: propaganda overt|covert, influence 'influence'
  = T(`thresholds.${type.id}.${tier}`) × targetScale
applyThreshold(committed, need) → {met} binary; below threshold: nothing happens and the labour STAYS committed for the turn (no refund)
```
- Espionage pool: `espionageTotal` = Σ over the Country's cells of `labour.Espionage − labourCommitted.Espionage`; `espionageFree = total − Σ (covert + counterIntel commitments)`; operations resolve in id order against the sender's free labour (`left[sender]`); an op without free labour is logged `met: false, reason: 'no free Espionage labour'`.
- Rule: each new Diplomacy/Espionage action type must declare `targetScale` (Rule 20); `registry.register` throws for `thresholdBound` types without it (`actions__spec.md`). The six negotiation actions are not threshold-bound.
- Placeholder keys: `thresholds.foreignPropaganda.overt` 4, `.covert` 8, `thresholds.espionage.influence` 6, `thresholds.falseFlag` (placeholder), `espionage.popUnit`.

### Action Catalogue (2026-11-10)
Code: `actions.js`, `covert.js`, `negotiation.js`; most catalogue actions have no ActionType yet
| Catalogue action | Status | Type id / mapping |
|---|---|---|
| Trade Agreement, Tariff Exemption, Impose Tariff | target | new types writing `TradeAccess` terms / Economics tariff rates; `tariff_asymmetry` readout (below) |
| **Embargo** | partial | `imposeSanction` with `TradeAccess {embargo: <Country>}` or `ResourceExportBan {good}`; **strength, Region scope and goods list are not modelled** (binary, whole-Country). Since 2026-11-15 it also closes the border for zone formation: an embargo reads `borderOpenness` 0, a ban on some goods lowers it by the share banned |
| Migration Treaty / Migration Ban | target | `LaborMigrationBan` axis exists; no consumer |
| Military Access | target | needs Supply source extension (`war__spec.md`) |
| Demand Disarmament | target | `MilitaryCap` axis via Dependency/Confederation (no standalone demand) |
| Ban Fortification | target | `Fortification` axis, no consumer |
| Alliance actions (BN, Defensive, StandingOffensive, Coalition, Guarantee) | in code | `proposeTreaty {kind:'Alliance', tier}`, or as terms of a session (`putTerm`); the chain-cover rule is enforced on the session table (`checkTerm`, written 2026-12-01) |
| Impose Cultural Autonomy, Take Over Foreign Policy, Demand a Say in Domestic Law, Establish Dependency | partial | `proposeTreaty {kind:'Dependency', axes}` (consent by the proposal, not a demand with accept/reject/pushed-into consequences) |
| Confederation | in code | `proposeTreaty {kind:'Confederation'}` |
| **Merger** (2026-11-29) | in code (not run) | `proposeTreaty {kind:'Merger', senior}`; executes once (`merger.js`) |
| Scientific / Legal Exchange, Gift / Facilitation Grant | in code | `proposeTreaty {kind:'Cooperation'}`, `grantFacilitation` |
| Propaganda (overt), Covert Influence | in code | `foreignPropaganda`, `covertInfluence` (+ `counterIntelligence`, `liftCovert`) |
| Improve Relations | target | `improveRelations {target}`: Espionage-threshold-style fixed cost; pushes a decaying mod into `opinionMods[pair]`, refresh to full on repeat |
| Declare War / Propose Peace | War's | `war__spec.md`; the multi-term Peace Conference is `openPeaceConference` (Negotiation Session; alpha shape confirmed 2026-12-03) |
- **Kinds (proposed)**: agreement / unilateral act / demand; encoded as `ActionType.diplomacyKind` (spec decision) with `demand` resolving through `ratify`-like accept / reject (`rep` and CB consequences) / pushed-by-Leverage; none of this is in code.
- **Direction rule**: positive 0–100, hostile −100–0 (named tiers allowed), optional `duration`; each action declares `targetScale`, default visibility and a `narrative` key (text still to be written).
- **Tariff asymmetry (proposed)**: `tariffAsymmetry(A, B) = Σ_good dep(good) × (tariff_{B→A}(good) − tariff_{A→B}(good)) / Σ dep`; while it exceeds `tariff.asym.min` the disadvantaged side holds a state-based Grievance CB (`reason: 'tariff-asymmetry'`, added to `activeCBs`) and an opinion modifier; `derive.economics.tariffAsymmetry` does not exist yet (AI reads 0). Embargo is the escalation.

### Covert Faction Influence & Foreign Propaganda (settled shape 2026-11-01)
Code: `covert.js` (`writeIntoCells`, `detect`, `consequences`, `resolveCovert`, `registerCovertActions`)
```js
covert commitment (class 'commitment', renew each turn): {type:'covert', params:{target, region, kind:'propaganda'|'influence', tier, concealment, falseFlag?, labour, opinion?, grievanceNeed?, ideal?}}
resolveCovert (step 7, id order): rec = {id, commitment, sender, apparentSender: falseFlag ?? sender, target, region, kind, tier, concealment: overt ? 'overt' : (concealment ?? 'low'), falseFlag, turn}
  labour > free → log met:false; else claim labour; need = opThreshold; below → met:false; else writeIntoCells → detect → consequences → log {met, need, detection, revealed, falseFlagExposed}
writeIntoCells: propaganda → pushPreference(cell, ideal (overt: amalgam(sender); covert: params.ideal), T('fprop.magnitude'));
                influence  → cell.opinionGovMods.push({value: clamp(opinion)×T('infl.opinion'), decay opinion.modDecay}) (target-agnostic) and grievance[need] += T('infl.grievance')
detect(ctx, op): concealment 'overt' → open; d = observationAt(target, region) + counterIntel(target, region); s = targetScale;
  d < conceal.act.<tier>×s → undetected;  d < conceal.sender.<tier>×s → actDetected (names nobody);
  falseFlag && d < conceal.falseFlag×s → senderRevealed(apparentSender);  else senderRevealed(sender, falseFlagExposed)
consequences (senderRevealed, not open): CB against the revealed sender (influence → Rights, propaganda → Grievance, `cb.mag.covert`) and `−rep.covert`; if falseFlagExposed also a Rights CB 'false-flag-exposed' and `−rep.falseFlag` against the TRUE sender
```
- Actions: `foreignPropaganda`, `covertInfluence`, `counterIntelligence` (own-Region guard, same Espionage pool, zero-sum), `liftCovert`; validation: target Region must belong to the target Country, a false flag must name another Country and a covert tier, labour ≤ free Espionage. `setObservationAllocation` is registered here (`administration__spec.md`).
- Visibility: `foreignPropaganda` public, the others covert (code default); detection is per defender (`target`), not per observer **(code-led)**: a third observer is not modelled.
- **Self-targeted false flag is post-alpha feature** (`validate` rejects `target === actor`, `detect`/`consequences` would use the AI's own Observation): needs a Diplomacy rule for who detects a self-flag (`ai_diplomacy__spec.md` Status).
- Exposure leaves the implicated party unconstrained (kb): no limit on friends.

## Rules
Code: per-rule notes
1. A CB tier never grants a war goal by itself; `declareWar` takes goals and overreach is the only consequence (`applyOverreach`).
2. Overreach = `max(0, goalsRank − bestCBRank)` (tested: proportionate goal → no hit).
3. `externallyRecognised` independent of tier; `stripsCB` Sanction removes only external recognition (tested).
4. One axis menu (`ruleset.axes`, `axisGrants`) for Sanction/Dependency/Alliance/Confederation.
5. `addReputation` stack is separate from polity's Portrait axes (`axisLoads`).
6. Coalition-demand rejection mark: not in code.
7. `applyThreshold`: binary, no extra effect above threshold (tested).
8. `warChain`: a Defensive ally of the attacker joins only with an externally recognised CB (tested).
9. `leverage` returns four readouts, no sum (tested shape).
10. Military readout stacks with exhaustion (`leverage.exhaustion`); Show of Force term to add.
11. Foreign propaganda is Espionage-threshold per Region (in code).
12. Detected covert influence gives a Grievance/Rights CB to the victim (tested).
13. Cultural readout from preference alignment (output side).
14. `detectionStrength = observationAt + counterIntel`; separate act/sender/false-flag thresholds (tested).
15. CB classes: state/event/structural in `activeCBs`; Grievance decays fastest (tested).
16. Per-observer overreach (tested: victim > close ally, distant observer none).
17. Thresholds scale with the target Region's population only (tested).
18. DomainVeto in the axis menu; Confederation symmetric, no teeth (tested hooks).
19. No stored aggregate of Leverage (tested: state keys).
20. `targetScale` required for threshold-bound types.
21. No fixed term, withdrawal at any time, a later session from scratch: in code since 2026-12-01 (no turn limit; a new `openNegotiation` makes a new empty record; tests written, not run).
22. The meter (`negotiationReadout(...).meter`, stamp `live`): in code since 2026-12-01, shown in the Negotiations card (tests written, not run).
23. The withdrawal mark only for the stronger party (more Leverage categories won, a tie leaves none): in code since 2026-12-01; negative, on the other Country's stack toward the withdrawer (confirmed 2026-12-01; tests written, not run).
24. Direction rule: not enforced (no catalogue types yet).
25. Embargo/Tariffs: partial (see Action Catalogue).
26. Alliance chain cover on the session table: in code since 2026-12-01 (`checkTerm`, `putTerm`; tests written, not run); on the one-shot `proposeTreaty` path it is not enforced; Coalition (with `against`) and Guarantee already independent in `warChain`.
27. Improve Relations: not in code.
28. Show of Force: War derives it; this module only reads it.
29. Merger is a treaty kind that executes once (status `'executed'`, never `'active'`); preconditions checked at proposal and at ratification; the Leverage categories are compared one by one, never summed (code 2026-11-29, tests written, not run).
30. **Alpha negotiation table (2026-12-01, confirmed): the editor signs off and clears the other side's sign-off; both signed → every term ratified as a proposal, failed terms struck, session closed; satisfaction = mean treaty stance; automatic walk-out below `stance.approve − neg.walkoutGap`; (`negotiation.js`; tests written, not run).**
31. **(2026-12-03, confirmed with changes; code 2026-12-04, tests written, not run)** A Peace Conference is a session of kind `'peace'` opened, ungated, for an active war between two Countries (`openPeaceConference`, one per war): terms are Cede and treaty terms (no Sanction, no Merger), each obligatory or optional; satisfaction = `peaceEvaluation` of the obligatory terms; optional terms accepted one by one by their recipient; **`acceptTerms` is gated by the `war` Veto domain (not opening, not editing); editing signs nobody off and clears both sign-offs; an AI side signs off only when `hooks.vetoed` is false**; a conference with no obligatory and no accepted optional term concludes as a White Peace (readout `whitePeace`); conclusion installs the accepted terms without treaty Veto ratification, **strikes a Cede whose province no longer belongs to the ceding party**, then `enactPeace` removes Occupation and ends the war (`negotiation.js`). **(Proposed 2026-12-04)** an AI Country opens and fills a Peace Conference with `openPeaceConference` and `putTerm` (`ai/aiPeace.js`); its sign-off stays this module's automatic step.

## Status
- **Implemented and tested** (`tests/diplomacy.test.js`, `tests/espionage.test.js`): Reputational Leverage and alliance bonus readout, CB classes and decay, ad hoc vs backed Sanctions and `stripsCB`, per-observer overreach, ratification with Veto holders and ForeignPolicy, treaty proposals (AI at once, player answers, identical pending rejected), war chain, denounce, axis hooks (MilitaryCap, TradeAccess/ResourceExportBan, DomainVeto, ForeignPolicy), recognition route with Guarantee and Formation, Facilitation Grant, Espionage thresholds, overt/covert propaganda, covert influence, detection tiers, false flag, counter-intelligence, Observation dial, determinism.
- **Implemented 2026-11-15, suite reported green by the designer 2026-11-16**: `borderOpenness` and `ownerTradeFactor` (`tests/economics_zones.test.js`: values for none/embargo/partial bans, symmetry, registered as a derive, agreement with `tradeFactor` for every good in both directions).
- **Written 2026-11-29, tests written the same day and not run** (`tests/merger.test.js`, 5 tests on a fake ctx; in `npm test`): the Merger treaty kind (`merger.js`; hooks in `actions.js`, `treaties.js`, `common.js` `KINDS`, `module.js` derive `mergerReadout`); the Government-to-Government `opinion` derive (Countries module, `countries__spec.md`). **Risks to look at first**: `KINDS` now contains `'Merger'` (any loop or length assertion over it, in the AI or the UI, is unchecked); the real `leverage` readout inside `mergerReadout` is not exercised by any test.
- **Written 2026-12-01, tests written the same day and not run** (`tests/merger_debts.test.js`, `tests/negotiation.test.js`, `tests/negotiation_ui.test.js`, all in `npm test`): `rekeyGovernmentDebts` in `merger.js` (Government debts follow the Merger); the Negotiation Session (`negotiation.js`; hooks in `module.js` step 7 and derives, `actions.js` registration, `common.js` state) and its UI (query, forms, the Negotiations card). **Risks to look at first**: the negotiation tests run on a fake ctx (a stand-in `hooks.stronger`, a stub `ctx.module('polity').gateHolders`), so `strongerParty` on the real Leverage readout, `ratify` with real Veto holders and the interplay of step 7 with the player/AI sign-off are not exercised; a session whose AI side has a placeholder stance value near the approval level can flip between sign-off and walk-out when the values change (with `stance.approve` = 0 and a gap of 2 the walk-out threshold is −2); `makeDiplomacyState` has a new key, so a test that compares the diplomacy state keys can fail; the Negotiations card has no test (only the query and the forms do).
- **Written 2026-12-02, tests written the same day and not run** (`tests/peace_conference.test.js`, in `npm test`): the Peace Conference kind of the session (`negotiation.js`), `enactPeace` and `derive.war.peaceEvaluation` in `war/module.js` (the one-shot handler was refactored onto `enactPeace`), the forms (`openPeaceConference`, Cede and class in `putTerm`, the optional-term list in `acceptTerms`), `draftOptions` (`negoKind`), the card and the Military-tab buttons. **Risks to look at first**: `tests/war.test.js` runs the refactored peace handler; `ctx.services.war.enactPeace` and `ctx.derive.war.peaceEvaluation` are assumed bound to ctx like the Diplomacy ones; the real `peaceEvaluation` has never been run on Cede and Dependency terms from a session; `tests/ui.test.js` loops over the forms.
- **Written 2026-12-04, tests rewritten the same day and not run** (`tests/peace_conference.test.js`, now 13 tests): the `war` Veto at sign-off (`acceptTerms` `gateDomain` and `impact`; opening ungated), editing signing nobody off in a Peace Conference, the AI sign-off check (`vetoedByWar`, `hooks.vetoed`), the cession re-check (`STALE_CEDE`), the `whitePeace` readout and its display (`ui/views/world.js`). **Risks to look at first**: `negotiation.js` now imports `gate` from `engine/engine.js`; `gate()` for the AI sign-off runs at step 7 with `stance`/`approves` over the real polity module and has never been run (the tests replace it with `hooks.vetoed`); the real `peaceEvaluation` and the real Veto holders' stance on the peace `impact` are exercised by no test; the placeholders `neg.peace.relief` and `neg.peace.cede` are code defaults, not in the tuning file (a scenario that reads `ruleset.tuning` directly will not list them).
- **Written 2026-12-04 (later), tests written and not run, proposed** (`tests/enact_peace.test.js`, `tests/ai_peace.test.js`; both added to the `npm test` list in `package.json` on 2026-12-04): the step-2 guard of the two open actions; `enactPeace` re-checking cessions (`war__spec.md`); `aiPeaceOrders` (`ai_war__spec.md`). **Checked against the code on 2026-12-04 (read, not run)** — these assumptions of the entries above hold in the files as they stand: `negotiation.js`'s import of `gate` from `engine/engine.js` makes no cycle (engine.js imports only `kernel/{rng,derive,claims,stance}.js`); `approves(s, ctx)` is `s >= ctx.T('stance.approve')`; `ctx.derive.<module>.<fn>` is memoised per step by `name|JSON.stringify(args)`, so `peaceEvaluation` called with different hypothetical terms does not return a stale value; `makeCtx` provides `registry`, `module(id)`, `services` and `derive` to the AI's ctx (`engineClient.endTurn` builds it with `makeCtx`), so `aiPeaceOrders` can validate through `ctx.registry`; `polity.stanceFns` reads `impact` and tolerates a type with no `axisLoads` (alignment 1), and `gateHolders` takes `{country}`; `D(ctx).negotiations` exists in `makeDiplomacyState`. **Not checked**: `ctx.derive.worldmap.regionProvinces` and `ctx.state.polity.cells[key].region` by their definitions (both are used the same way in `war/module.js`), `province.population` in the real state, and anything in the UI files.
- **Not in code**: bloc-pair scoping, AI Countries in a **treaty** session, Improve Relations, tariffs and `tariff_asymmetry` (so tariffs do not lower border openness), Embargo strength/scope/goods, Migration/Military Access/Disarmament/Fortification demands and the demand kind, Oppression-of-a-Nation CB and kin-state appeal, coalition-backing Existential CB, Show of Force term in Military Leverage, Portrait-derived militaristic disposition, per-observer detection, Fortification and LaborMigrationBan consumers, the Rights-tier CB from a cross-Country credit default; for the Peace Conference: internal conflicts, concessions in the Rights/Duties vocabulary, a Merger or Sanction as a peace term; for Merger: the lesser's Reputational Leverage and recognition entries, entitlement loss, the AI proposing Mergers.
- **(code-led)**: `step7` order and the scheduler/War handlers; `power` stand-in for great-power ranking; foreign vetoes by reputation threshold; `militaristic-disposition` from war count; `ratify` flow (ForeignPolicy → AI stance → Veto holders); `grantFacilitation` covert by default; `espionage` TYPE ids; detection per defender; Existential CBs only via `grantCB`; `ownerTradeFactor` duplicating `tradeFactor`'s matching; `resolveNegotiations` duplicating the term-to-treaty enactment of `resolveProposals` (fold both onto one `enact` the next time `treaties.js` is edited); **the AI's Peace Conference sign-off calling the engine's `gate` itself (an automatic act of step 7, not an order)**.
- **Confirmed 2026-11-15 (was a spec decision)**: `borderOpenness` as the mean of per-good trade factors over the ruleset goods. **Confirmed 2026-11-29**: the Merger alpha forms (category-count rule for Leverage, three strategic readouts, `ForeignPolicy` as the sovereignty-forbidding axis, the two Governments' stance values, the cell cost, the second check at ratification; `countries__spec.md`). **Confirmed 2026-12-01**: the treaty Negotiation Session alpha shape and every spec decision listed under it (the editor signs off, the AI signs off at the approval level, the walk-out threshold stored at opening, the mean satisfaction, struck terms, one open session per pair), the mark's sign and holder, and the Peace Conference scope. **Confirmed 2026-12-03**: the Peace Conference alpha shape (terms, satisfaction, optional terms, the one-shot path, the forms and card, the docs and tests) with the `war` Veto at sign-off and the White Peace display.
- **(spec decision)**: opinion mod storage `opinionMods`; `diplomacyKind`; `tariffAsymmetry` formula and `tariff.asym.min`; `neg.withdrawMark` (1) and `neg.walkoutGap` (2) (in `tuning.defaults.json` since 2026-12-01, placeholders; `NEG_DEFAULTS` is the code fallback); the Negotiations card layout and the `removeTerm` select value `<session>|<term>`; **the 2026-12-04 decisions listed under the Negotiation Session (Veto impact weights, optional terms in the deal's cost, the AI gate at step 7, the stale-Cede handling, the step-2 guard, the AI side; to confirm)**; catalogue mapping table; tuning keys (placeholders): `leverage.decay`, `leverage.exhaustion`, `eps.cb`, `cb.decay.*`, `cb.mag.*`, `rep.*`, `gp.share`, `gp.milWeight`, `cb.nationalism.share`, `cb.militaristic.wars`, `closeness.*`, `overreach.k`, `overreach.tradeNorm`, `treaty.*`, `veto.repMin`, `recog.standing`, `espionage.popUnit`, `thresholds.*`, `conceal.*`, `fprop.magnitude`, `infl.*`, `opinion.modDecay`, and since 2026-11-29 the thirteen `merger.*` keys (in `tuning.defaults.json` and, as code defaults, in `merger.js`); `zone.openFloor` is Economics' (`economics__spec.md`).
- **Open (kb)**: overreach curve; Improve Relations target-scale; hostile counterpart (Denounce/Insult); satisfaction function values and walk-out gap (numbers pass); the Peace Conference's concessions and internal conflicts on the session, a Merger or Sanction as a peace term, an AI proposer in a treaty session, the Veto impact weights of a cession; every threshold and parameter (numbers pass); `narrative` texts; the place of Merger in the UI Treaties tab.
- **Sync:** (`<section> = <kb rev> / <code rev>`; `-` = no or insufficient code+tests)
  - Data Structures > Casus Belli (CB) = 1 / 1
  - Data Structures > Reputational Leverage = 1 / 1
  - Data Structures > Great-power backing (derived — replaces "Concert", 2026-11-03) = 1 / 1
  - Data Structures > Government-to-Government standing (settled 2026-11-03) = 1 / -
  - Data Structures > Leverage (general) = 1 / -
  - Data Structures > Leverage Categories (readouts settled 2026-11-02; weights by AI-Diplomacy from the Portrait, settled 2026-11-03) = 2 / 1
  - Data Structures > Negotiation Session (2026-11-10) = 6 / -
  - Data Structures > Axis Bundle (shared substrate — Sanctions/Dependency/Alliance) = 2 / 2
  - Data Structures > Sanction / Dependency / Alliance = 2 / 1
  - Data Structures > Cooperation / Facilitation Grant = 1 / 1
  - Data Structures > Diplomacy/Espionage Action Threshold (settled 2026-11-02) = 1 / 1
  - Data Structures > Action Catalogue (2026-11-10) = 2 / -
  - Data Structures > Covert Faction Influence & Foreign Propaganda (settled shape 2026-11-01) = 1 / 1
  - Rules = 7 / -
