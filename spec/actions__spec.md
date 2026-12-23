# Actions — Specification

KB: `kb/actions__kb.md`. Mirror of its `##/###` headings; cross-references live in kb only. Split out of `kernel_engine__spec.md` on 2026-11-12 (its §3, §5, §8–§12 moved here; kernel primitives stay there). **Synced to kb 2026-12-04 (Action envelope rev 2, Lifecycle classes rev 3, Turn pipeline rev 3, Gating rev 2, Decision Log write path rev 2, Existing actions rev 5, Rules rev 3: the kb now lists the Negotiation Session's acts and states that a gate domain may depend on the act's parameters and the state)**; earlier: kb 2026-11-29 (Existing actions rev 4); **types table and pipeline text refreshed against `src/` on 2026-11-19 and 2026-11-21** (World Map slice 3b, the slate's first consumer, debate extensions and the assembly queue; no kb change), **on 2026-11-24, against `administration__spec.md` and the changelog of 2026-11-22 (not re-read in `src/`): `persuade`, the scope assemblies of step 6 and the petition/expiry modifiers of step 5**, **on 2026-11-29/30 against the changelogs of 2026-11-25 to 2026-11-29 (not re-read in `src/` except `economics/actions.js` and `diplomacy/merger.js`, written that day): `proposeAnswer`, Emergency Powers, Merger, the Government's economic Events, the Apparatus forms**, **on 2026-12-04 for the six Negotiation Session actions (`openNegotiation`, `openPeaceConference`, `putTerm`, `removeTerm`, `acceptTerms`, `withdrawNegotiation`; `src/modules/diplomacy/negotiation.js` re-read 2026-12-04) and for the session-dependent gate of `acceptTerms` (the `war` Veto at the sign-off of a Peace Conference)**, **and on 2026-12-07 for `defaultDebt` (the `defaultDebt` rows no longer say `target`; the kb needs no change) and for the tuning keys of the Peace Conference, now in the tuning file**. Besides kb, sources: `src/engine/engine.js`, `src/kernel/{allocation,claims,threshold}.js`, `src/modules/polity/{actions,remaining,portrait,step}.js`, `src/modules/worldmap/{actions,reorg,module,migration}.js`, `src/modules/administration/{step,module,queue,actions,decision,emergency}.js`, `src/modules/economics/actions.js`, `src/modules/war/{actions,internal}.js`, `src/modules/diplomacy/{actions,covert,merger,negotiation}.js`, `src/modules/ai/{actions,aiPeace}.js`, `src/modules/index.js` (`createRegistry`), `src/ui/forms.js`, `tests/{engine,kernel,portrait,worldmap_reorg,worldmap_migration,slate_colonize,debate,queue,handling,decision,emergency,emergency_ui,merger,economics_gov,negotiation,peace_conference,ai_peace,default_debt}.test.js`. Where code and the old spec disagreed, **code wins** and the difference is tagged **(code-led)**. Anything the kb does not state is tagged **(spec decision)**; both are listed under Status. The 2026-11-16/17 additions (direction hook, log `id`/`loads`, the two World Map actions) were **designer-confirmed on 2026-11-16 ("I confirm your proposals on implementation") and 2026-11-18**; the 2026-11-19 World Map types were confirmed on 2026-11-19 (World Map spec Status); `extendDebates` was confirmed on 2026-11-20 (Administration kb); `persuade` was confirmed on 2026-11-24 (Administration kb and Internal Politics kb); `proposeAnswer` was confirmed on 2026-11-25; the Merger kind on 2026-11-29; the Government's economic Events (`governmentSell`, `governmentGrant`, `mint`, `borrow`) are spec decisions awaiting OK; the Negotiation Session's actions were confirmed with the session's alpha shape on 2026-12-01, and the Peace Conference's on 2026-12-03 (the `war` Veto at sign-off, not at opening); **`defaultDebt` is ungated and carries a Rights-tier CB for a foreign creditor (designer, 2026-12-07)**.

## Data Structures

### Action envelope
Code: `src/engine/engine.js` (`ActionRegistry`, `validate`)
```js
/** @typedef {{kind:'government',country:Id} | {kind:'country',country:Id} | {kind:'cell',key:CellKey}} ActorRef */
/** @typedef {Object} Action
 *  @property {Id} id  @property {ActorRef} actor  @property {string} type  @property {string} ownerModule
 *  @property {object} target  @property {object} params
 *  @property {'dial'|'commitment'|'event'} class
 *  @property {Resource[]} costs                      // claims on pools/stocks
 *  @property {string|null} gate                      // consent domain (Veto/Council domain) or null
 *  @property {'public'|'covert'} visibility
 *  @property {boolean} [forceThroughControl]         // ruler overriding a refusal
 */
/** @typedef {Object} ActionType
 *  @property {string} id  @property {string} module  @property {'dial'|'commitment'|'event'} class
 *  @property {'permitted'|'granted'|'defiance'} [cellAvailability]   // only for cell-actor types
 *  @property {number} [minRung]  @property {(ctx,key)=>object|null} [propose]  @property {(ctx,key,p)=>number} [utility]   // cell types: params proposal and utility for the stance skeleton
 *  @property {string} [requiresRight]                                 // 'granted' class
 *  @property {(ctx,a)=>string|null} gateDomain                        // may depend on the action's params and the state (acceptTerms: `war` for a Peace Conference, null for a treaty session)
 *  @property {'public'|'covert'|((a)=>'public'|'covert')} defaultVisibility
 *  @property {boolean} [thresholdBound]  @property {(ctx,t)=>number} [targetScale]   // register() throws if thresholdBound without targetScale
 *  @property {(ctx,a)=>ValidationResult} validate                     // pure; {ok:false, reasons[]} rejects
 *  @property {(ctx,a)=>Resource[]} costs                              // pure
 *  @property {(ctx,a,key)=>{cost:number, relief:number}} [impact]     // gating/acceptance impact on a covering cell (polity types; zero for reorganizeRegions; the covered cells' entitlement loss for directResettlement and expel; the deal's relief and cession cost for acceptTerms in a Peace Conference); `cost` is the entitlement_loss_size and `relief` the entitlement_gain_size of Internal Politics (kb 2026-11-24)
 *  @property {Record<axis,number>} [axisLoads]                        // STATIC signed load of the act on the Portrait axes (polity): the default direction and what gating/stance reads
 *  @property {(ctx,a)=>Record<axis,number>} [axisShift]               // REALIZED direction of the act (±1 per axis, {} = none); evaluated by step2 BEFORE `apply` against the state the act replaces; implemented by setTaxLaw and placeRequisition
 *  @property {(ctx,a)=>void} apply                                    // mutates owner module's slice only
 *  @property {(ctx,a)=>CellKey[]} [affectedCells]                     // for the Decision Log; default []
 *  @property {(ctx,a)=>object} [describe]                             // Orders tray / Preflight text
 */
```
- `ActionRegistry`: `register(t)`, `get(id)` (throws on unknown), `cellTypes()` (types with `cellAvailability`). `listFor(actor, ctx)` from the old spec is **not in code**.
- One envelope serves Government, Country and cell actors; the AI submits the same `Action` objects (`ai_*__spec.md`). The client assigns `id = o<turn>.<seq>` and default `visibility: 'public'` to submitted orders (`EngineClient.submit`).
- `Commitment = {id, actor, type, claims, since, renew:boolean, params?}` (stored in `GameState.commitments`).
- **Direction (kb 2026-11-16)**: `loads = typeof t.axisShift === 'function' ? t.axisShift(ctx, a) : t.axisLoads`, computed in `step2` right before `t.apply` and passed to `writeLog`. A type with neither stores no `loads`. The hook runs against the live ctx (the act is validated against `ctx.start`; direction needs the state it is about to change). Consumers: `polity/portrait.js` (`actionRecord`: `e.loads ?? registry type axisLoads` for old entries; `reinforcePortraitFromActs`). Gating still reads the static `axisLoads` through `stanceFns` (kb Status: open).
- **Module hook `onAct` (2026-11-25)**: `step2` calls `module.onAct(ctx, a, t)` of every module before `t.apply` (it reads the state the act is about to change, like `axisShift`); Administration uses it to count a Right granted during a debate as a concession (`administration__spec.md`).

### Lifecycle classes
Code: `src/engine/engine.js` (`step2`), `src/kernel/claims.js`
- **Dial**: `apply` sets a standing value; no claims, `costs()` returns `[]`; consent gating still applies.
  Free dials: `setControlAllocation`, `setObservationAllocation`, `setPlanningPosture`, `setGarrisonPriority`, `setTactic` (per detachment, `war__spec.md`; **army-wide in code**), `setStandingShare` (`war__spec.md`), `setBorderPolicy` (gated), **`setRegionCapital`** (World Map, no gate, 2026-11-17). **War stances are not dials**: stance is automatic per Contingent (`war__kb.md`, 2026-11-11), so no `setStance` type is planned.
  **(code-led)** `setObservationAllocation` is registered as class `event` in `diplomacy/covert.js`; to be changed to `dial` in code.
- **Commitment**: `costs()` returns claims locked each turn at step 2 through `ClaimLedger.lockAll`; the record lives in `GameState.commitments`; release by removing it, lapse by not renewing. Includes fielded units, Mobilization, army Merge/Split, **`declareEmergencyPowers`** (Administration, 2026-11-28: `costs()` is `[]`; the cost is a share off the produced supplies and a derived legitimacy cost each turn; `renew: true`; one per Country, a new declaration replaces it; lifted by the event `liftEmergencyPowers`), propaganda, Espionage, **`freeColonization`** (World Map, 2026-11-19: `costs()` is `[]`; the incentive is paid per arriving settler from the Government's ledger by `worldmap/migration.js`, and lapses while the ledger is empty; lifted by `liftFreeColonization`) and **`extendDebates`** (Administration, 2026-11-20: `costs()` is `[]`; the cost is a share `s0 × k²` taken off the produced Control and Coordination by the supply derives; lifted by `liftExtendDebates`). Show of Force is not an action or commitment: War derives it from border deployment (`war__spec.md`; it replaced Troop Training).
- **Event**: one-shot `apply`; deferred effects go through the Scheduler (below). Rights/Duties configuration (`reformRightsDuties`) and tax law (`setTaxLaw`) are Events with a gate and a real cost; no dial form exists for them. **`reorganizeRegions`** (World Map) is an Event whose `apply` only queues `{country, ops}` in `world.pendingReorg`; the Region pass at step 8 applies it (a queue, not the Scheduler: it needs no `dueTurn` and is applied in the same turn's step 8, re-validated). **`directResettlement`, `expel` and the cell action `settle`** (2026-11-19) work the same way through `world.pendingMoves`, applied at step 8 before the Reorganizations. **`persuade`** (Administration, 2026-11-22) is an Event that pays from the Government's Ledger **inside `apply`**: `costs()` is `[]` (a Ledger payment is not a claim on a pool), and `validate` checks that the Ledger can pay. **The Government's economic Events (Economics, 2026-11-29; `defaultDebt` added 2026-12-04)** `governmentSell`, `governmentGrant`, `mint`, `borrow` and `defaultDebt` are Events with `costs()` `[]`: they move the Government's inventory, Ledger or obligation records inside `apply` (a stock, not a claimable pool), as `persuade` does. **The Negotiation Session's actions (Diplomacy, 2026-12-01/03)** are Events with `costs()` `[]` whose `apply` edits the session record in `state.diplomacy.negotiations` (no claim, no Ledger flow); the session itself concludes at step 7 (`diplomacy__spec.md`).
- `class` is declared on every `ActionType`; the engine does not yet enforce it (see Status). Claims: `new ClaimLedger(produced)` where `produced(res)` returns availability; `lockAll([{res, amount}])` is all-or-nothing, zero-sum, no partial residual; `committed(res)`, `available(res)`. **(code-led)** signature differs from the old `lock(owner,res,amount)`.
```js
/** @typedef {{kind:'pool', holder:CellKey|Id, pool:Id} | {kind:'stock', holder:Id, good?:Id, stock:string}} Resource */
```

### Allocation Dial (dial subclass — settled 2026-11-03)
Code: `src/kernel/allocation.js` (`resolveAllocation(dial, amount, ctx)`, `grantFor(result, unitKey)`; item units key as `item:<id>`)
```js
/** @typedef {{target: Scope|GroupTarget|{kind:'item',id:Id}|{kind:'claim',claim:string},
 *             floor:number, priority:number /* 1 = highest *\/, surplusWeight:number, cap?:number, mandatory?:boolean}} Entry
 *  @typedef {{entries:Entry[], sink?:'keep'|Id|{kind:'claim',claim:string}, reserve?:number}} AllocationDial
 */
resolveAllocation(dial, amount, ctx) -> { rows, waterline, leftover, sink, headroom }
  expansion  one row per (entry, unit): units = cellsCovered(scope) for cell targets (PER CELL by default); the item/claim itself otherwise
  pass 1     tiers by priority ascending; inside a tier mandatory rows first (pool = remaining), then discretionary (pool = remaining − reserve);
             grant = floor × min(1, pool/need) (pro rata inside a tier); first truncated tier sets waterline {priority, fraction}
  pass 2     surplus by weight (not priority) to rows with surplusWeight>0, not mandatory, below cap, from (remaining − reserve); capped overflow redistributes
  result     leftover idle unless sink set ('keep' = stays in the Ledger); headroom = amount − Σ floors (UI meter)
involuntaryCompliance(cell, result) = Σ grants whose unit is the cell      // additive stacking
```
- Pure, re-resolved every turn from live amounts; no pipeline step of its own; changing a dial costs nothing directly.
- Users: Control dial, Observation dial (units = cells), Government spending dial (units = items, `reserve`, `sink:'keep'`), pool dual-claim split (units = claims, sink = production). Scalar dials (garrison priority, tactics, planning posture, standing share) stay plain dials with no `AllocationDial`.
- **(spec decision)** `cap` limits the total per-unit grant (floor + surplus); equal-priority entries truncate together pro rata; `mandatory` marks upkeep entries that may dip into the reserve.
- Aggregate filters and player-named groups are bulk shorthand: expanded per covered cell by `cellsCovered` (`kernel/scope.js`); the `group` target is allocation-local and not part of the shared scope syntax.

### Cell actions (cells are actors — settled 2026-11-03)
Code: `src/engine/engine.js` (`step2`, `registry.cellTypes()`), polity module `decideCellActions(ctx)`, `src/modules/polity/actions.js` and `remaining.js` (cell types), `src/modules/war/internal.js` (`armedRevolt`), `src/modules/worldmap/actions.js` (`settle`)
- `ActorRef.kind === 'cell'`; same `Action` and `writeLog`. Commitments are paid from the cell's own Wealth and pools (`costs()` resource holder = the cell key).
- Per turn, `decideCellActions(ctx)` returns the cells' `Action`s; they enter `step2` together with the planned orders. Each cell type exposes `propose(ctx, key)` (params or null), `utility(ctx, key, p)` and `minRung`; the choice runs through the stance skeleton, with rungs read from the momentum cache written at last turn's step 5 (`state.polity.rung`, keyed `cell|need`; never on a persisted faction). **(code-led)** the old spec described the choice as a bare stance function.
- Availability by `ActionType.cellAvailability`:
  1. `permitted`: always available; Government silence means allowed. A forbidding law (`Forbid.<typeId>` Right) is a Rights/Duties Event that bites only through `involuntary_compliance`: the act is still attempted and its effect scaled by `1 − involuntary` (`params.scale`). **(code-led)** `settle` checks its own Right (`Settlement`) inside `propose`/`validate` (false = no proposal), and its `apply` multiplies `amount` by `params.scale`.
  2. `granted`: `requiresRight` must be held (`=== true`); `decideCellActions` skips the type otherwise. **No cell type in code uses it yet.**
  3. `defiance`: no Right needed, only capability; neither approved nor gated (`gateDomain` absent); effect scaled by compliance; costs arrive through attribution and the Decision Log. In code: `taxRefusal`, `forceConvergence`.
- **(code-led)** `armedRevolt` is registered `permitted`, not `granted`: the registry's `granted` gate is boolean-only, so the scalar Retinue Right (> 0 and men to field) is checked inside its own `propose`.
- No available action: no order is emitted; grievance accumulates and migration (World Map derived pull) is the exit.
- Default visibility: `hoard` covert; `petition`, `taxRefusal`, `forceConvergence`, `counterPropaganda`, `buildTradeInfra`, `armedRevolt`, `settle` public (see the types table); `dutyWithholding` is a target (taxRefusal is the only withheld duty in code).

### Turn pipeline (simultaneous planning, fixed resolution order)
Code: `src/engine/engine.js` (`resolveTurn`, `step2`)
```js
// resolveTurn(state0, ruleset, orders, {modules, registry, viewer, aiOrders}) -> {state, report}
state = structuredClone(state0); ctx = makeCtx(state, ruleset, {modules, registry, start: state0, viewer}); ctx.report = new TurnReport()
planned = [...orders, ...aiOrders(state0, ruleset), ...state.admin.answers]            // simultaneous planning against start-of-turn state; adopted answers of the last step 6 run now (2026-11-25), then `state.admin.answers = []`
for n in 1..8:  ctx.bump(); runDue(ctx, n); n === 2 ? step2(ctx, planned) : for m of modules: m.steps?.[n]?.(ctx)
state.meta.turn += 1; state.meta.rng = ctx.rng.state()
```
```
1 Exogenous shocks      economics + world map steps[1]; the ONLY RNG user (seeded, resumable via meta.rng)
2 step2                 validate (against ctx.start) → gate → entitlement-loss if forced → claims.lockAll(costs) → onAct hooks → loads = axisShift ?? axisLoads → apply → writeLog(…, loads) → bump
3 Economics             production → Land split → Requisition → cascade (granted goods in kind first, 2026-11-29) → taxation → debt service (Government debts from the Ledger) → credit clearing (cells' shortfall and the Government's Borrow request) → Ledger → upkeep shortfall
4 War                   movement, supply, battles, sieges; internal armed conflict
5 Internal Politics     propaganda/Mobility/Demotion/divergence → grievance → Decision Log read → modifier decay (opinionGov, prestige, fairness, preference stacks) → Portrait decay → Government acts of THIS turn reinforce their Portrait → polity queue (requisition and default hits; **since 2026-12-07 a default also hands the creditor's Country a Rights-tier CB against the debtor's Country through `services.diplomacy.grantCB`, when the two Countries differ**) → Question trigger, momentum (the rise is frozen while the Question is addressed, i.e. discussed: a debate is open on last turn's slate, or extended; a Question the queue left waiting rises; an unresolved debate ends with the expiry modifier once, on the cells of the faction that raised it, moderate on a petitioning cell and none once the debate's concession reached `petition.comparable` or the debate was decided; a petitioning cell's Question that nobody discusses for `petition.grace` turns takes the large slow refusal modifier once; `polity.debate`, `polity.waiting`, `polity.petitionClock`), rungs (reads step-3 degradation)
6 Administration        legitimacy cost of Emergency Powers → active-slate allocation for NEXT turn (`gov.attention`, `gov.standing`) → the votes on answers (`decideDebates`: an answer adopted by two thirds of the voting Weight goes to `state.admin.answers`) → the assembly queue (`openDebates`: debating slots per assembly from its Coordination: a Region's assembly for a Question of one Region, the Country's assembly for a multi-Region or country-wide Question, by the scope of the faction that raised it; `polity.debate` / `polity.waiting`); first consumer: step 5's momentum (next turn)
7 Diplomacy             Negotiation Sessions (walk-outs, AI sign-off, conclusion; a Peace Conference ends its war through War's `enactPeace`), proposals (a ratified Merger executes here, once), covert operations, Leverage decay; war-declaration effects via the scheduler; peace → Occupation removal via War's handler
8 Region pass           population growth → gradual migration → queued settle / resettle / expel orders (each re-validated) → queued Reorganization Events (each re-validated; stocks split/sum, laws re-pointed, capitals stored) → Region re-derivation after ownership change (a Merger's province transfer included); splits/sums of per-cell state
```
- `ctx.bump()` clears the derive memo at every step boundary and after each executed action at step 2, so derived readouts are never stale inside a step.
- `step2` order: `[...planned, ...cellActs]` sorted by `actor.kind + (actor.country ?? actor.key)`, then `id` **(spec decision, now in code)**; validity is judged against `ctx.start` (`validate({...ctx, state: ctx.start}, a)`), gating and claims against the live ctx. **(2026-12-04)** Because validity is judged against the start-of-turn state, two orders planned in one turn that each pass validation can both apply: `openNegotiation` and `openPeaceConference` therefore re-check the live state in `apply` and do nothing when the open session already exists (an AI's and a player's open in one turn make one session).
- Each module exposes `steps[n]`, `derive`, `handlers`, `services`, `decayFns`, `onAct`, and optionally `gateHolders`/`stanceFns`/`entitlementLoss`/`decideCellActions` (polity), `foreignVetoes` (diplomacy): see `modules__spec.md`.
- `TurnReport`: `executed` (ids), `rejected` (`{id,type,reasons}`), `refused` (`{id,type,holders}`), `entitlementLosses` (`{id,holders}`).
- Budget gaps: no per-action report of `claims` outcome beyond `rejected: ['insufficient']`.
- **(2026-12-04, code-led)** step 7's Negotiation Session pass calls the engine's `gate(ctx, a)` itself for an AI side that is about to sign off a Peace Conference (a pseudo-action `{type: 'acceptTerms', actor: government of the side, params: {id, terms}}`, never queued or logged), because an AI side's sign-off is an automatic act of step 7, not an order that passed through step 2 (`diplomacy__spec.md`, Negotiation Session). A player's sign-off is an ordinary `acceptTerms` order that goes through step 2's gate. **AI orders for a Peace Conference** (`openPeaceConference`, `putTerm`; `ai/aiPeace.js`, proposed 2026-12-04) are ordinary planned orders through step 2.
- Tests: `tests/engine.test.js` (order, purity), `tests/portrait.test.js` (loads and the Portrait step through a real turn), `tests/worldmap_reorg.test.js` (step 8 reorganization through a real turn), `tests/worldmap_migration.test.js` (step 8 moves through a real turn), `tests/administration.test.js` (step 6), `tests/slate_colonize.test.js`, `tests/debate.test.js`, `tests/queue.test.js` and `tests/handling.test.js` (the slate's consumer in step 5, the debates and the queue in step 6, the scope of a Question, handling, the petition clock and `persuade`), `tests/decision.test.js` (the votes on answers and the `answers` hand-off), `tests/emergency.test.js` (Emergency Powers through step 6), `tests/ai_peace.test.js` (the step-2 guard on a fake ctx), `tests/default_debt.test.js` (the default's polity queue and CB hand-off).

```plantuml
@startuml
title One turn (planning is simultaneous; resolution order fixed)
actor Player
participant UI
participant EngineClient as EC
participant Engine
participant "AI agents" as AI
participant "Modules (steps 1..8)" as M

Player -> UI : edit dials / queue events
UI -> EC : submit(order)
UI -> EC : preflight()   <<not in code yet>>
EC -> Engine : preview(state, orders, viewer)
Engine --> UI : advisory warnings (never blocks)
Player -> UI : End Turn
UI -> EC : endTurn()
EC -> Engine : resolveTurn(state, orders)
Engine -> AI : aiOrders(state0)   (same API as player)
AI --> Engine : orders[]
loop steps 1..8
  Engine -> M : step n (runDue, hook)
end
Engine --> EC : {state', TurnReport}
EC --> UI : report + invalidate queries
@enduml
```
```plantuml
@startuml
title Action lifecycle
[*] --> Draft : player/AI/cell stages
Draft --> Previewed : preview() (pure, observation-bounded)
Previewed --> Queued : add to Orders tray
Queued --> Rejected : validate fails (step 2)
Queued --> Gated : covering Veto/Council cells
Queued --> Executed : no covering Right
Gated --> Executed : stance approves
Gated --> Refused : stance refuses
Refused --> Executed : forceThroughControl\n(entitlement-loss on holders)
Executed --> Logged : Decision Log entry
Logged --> Standing : class = dial / commitment
Logged --> Done : class = event (irreversible)
Standing --> Done : release / lapse (commitments), change (dials)
Done --> [*]
@enduml
```
```plantuml
@startuml
title Action system
class Action
class ActionType <<registry entry>>
class ActionRegistry { register(type)\nget(id)\ncellTypes() }
class Commitment
class DialState
class LogEntry { id, actor, action_type, visibility, turn, affected_cells, loads? }
class ClaimLedger
class Scheduler
interface SimModule
SimModule "1" o-- "*" ActionType : owns
ActionRegistry "1" o-- "*" ActionType
Action ..> ActionType : type id
Action "1" --> "0..*" ClaimLedger : lockAll(costs)
ActionType ..> Commitment : creates (class=commitment)
ActionType ..> DialState : sets (class=dial)
ActionType ..> Scheduler : defers effects (class=event)
Action ..> LogEntry : every executed action writes one
@enduml
```

### War declaration timing (settled 2026-11-02)
Code: `src/engine/engine.js` (`schedule`, `runDue`); War `declareWar.apply`
```js
schedule(ctx, {dueTurnOffset = 0, dueStep, kind, payload, source})   // pushes {id:'pe<n>', dueTurn: turn+offset, dueStep, kind, payload, source}
runDue(ctx, step)                                                    // runs ctx.handlers[kind] for entries with dueTurn === turn && dueStep === step; removes them
```
- `declareWar.apply` (step 2: validated, gated, logged public) schedules `{dueStep:7, kind:'war.declared'}` and `{dueStep:7, kind:'diplomacy.warDeclared'}` (CB, overreach, alliance chain) and `{dueTurnOffset:1, dueStep:4, kind:'war.hostilitiesBegin'}`. Covered by `tests/engine.test.js` (scheduler test).
- `PendingEffect = {id, dueTurn, dueStep, kind, payload, source}` in `GameState.pending`. Entries whose `dueTurn`/`dueStep` has already passed are never run or removed **(known limitation)**.

### Gating (derived, never stored)
Code: `src/engine/engine.js` (`gate`)
```js
gate(ctx, a) -> {blocked:false, verdicts?} | {blocked:true, holders, verdicts, foreign?}
  domain  = registry.get(a.type).gateDomain?.(ctx, a) ?? null           // null → executes ("slips past attention")
  holders = polity.gateHolders(ctx, a.actor, domain)                    // cells holding a covering Veto/Council seat — privileges, not a parameter
  foreign = diplomacy.foreignVetoes?.(ctx, a, domain) ?? []             // (code-led) DomainVeto grantee Countries
  verdicts = holders.map(c => ({cell:c, s: stance(c, a, ctx, polity.stanceFns(ctx, a.type))}))   // kernel/stance.js: selfInterest × modifier
  blocked = foreign.length > 0 || any verdict with !approves(s, ctx)
```
- A foreign Veto cannot be forced through Control: `step2` refuses at once. Domestic refusal with `forceThroughControl` calls `polity.entitlementLoss(ctx, holders, a)` and records `report.entitlementLosses`; costs are only the polity decaying Fairness modifier, no bespoke penalty. **(code-led)** foreign Vetoes are not in `actions__kb.md`; `diplomacy__spec.md` Axis Bundle records the DomainVeto hook (reputation-threshold, not a full stance).
- The same `stanceFns(a.type)` serves Veto-to-declare and Veto-to-continue war; the difference comes from live state (Exhaustion).
- Veto domains: `war, autonomy-titular, market, skilled-labour, administration, retinue, treaty, taxLaw`; `per-entry` = domain of each Rights/Duties entry changed. **(code-led)** polity gates `Veto.<domain>` holders by strict `=== true`; Council seats are not a separate blocking rule (`polity/remaining.js` DOMAIN comment: Veto only). `reorganizeRegions` uses domain `administration` (kb: every Veto holder of the Country) with `impact` zero, so a holder only blocks it for reasons outside the Reorganization itself (World Map spec, Not in code). **`directResettlement` and `expel` also use `administration`** (2026-11-19, the ruleset has no movement domain) but with a real `impact`: a covered cell's cost is the share moved (resettlement, only where its Movement autonomy Right is held) or 1 (Expulsion). `extendDebates`, `liftExtendDebates`, `persuade`, `proposeAnswer`, `declareEmergencyPowers`, `liftEmergencyPowers` and the Government's economic Events (**`defaultDebt` included: no Veto domain covers a voluntary Default, designer 2026-12-07**) are ungated (`gateDomain` null). `proposeTreaty` (Merger included), `answerProposal`, `imposeSanction`, `denounceTreaty` and `recognizeBloc` use domain `treaty`. **(2026-12-21: Council seats do block, for the domains their law names; see Gating.)**
- **The Negotiation Session's actions (2026-12-03/04; kb: `actions__kb.md` Gating rev 2 and Rule 19, `war__kb.md` Peace Conference rev 3, Rule 46)**: `openNegotiation`, `openPeaceConference`, `putTerm`, `removeTerm` and `withdrawNegotiation` are **ungated**; **`acceptTerms` is the one session action with a session-dependent gate**: `gateDomain(ctx, a)` returns `war` when `a.params.id` is an open Peace Conference of the actor and `null` for a treaty session (and for an unknown session). Opening a conference is not gated because it only sets a table; signing off is the Government decision that ends the war, like `proposePeace`. The Veto holders' stance reads the action's `impact(ctx, a, key)` for each covered cell: `relief = neg.peace.relief` (ending the war) and `cost = min(1, neg.peace.cede × s)`, where `s` is the share of the cell's Region provinces that the signer cedes in the deal as it would stand (every obligatory term, the signer's own optional terms, and the other side's optional terms the signer names in `params.terms`, all of them when none are named); both keys are in `scenarios/alpha/tuning.defaults.json` since 2026-12-07 (0.2 and 0.3, placeholders; the code keeps the same defaults as a fallback). A refusal can be forced through Control like any domestic refusal (`forceThroughControl`, entitlement loss on the holders); an AI side's sign-off is checked by the same `gate` at step 7 (Turn pipeline).
- **Decision rule of a debate (kb 2026-11-24; in code 2026-11-25, tests not run)**: an answer adopted by two thirds of the voting Weight is executed with its gating already cleared by construction (the check that adopts it reads `gate()` for the act's domain: not blocked; it is gated once more at execution). It reuses `gate` and the stance skeleton; it adds no gating path of its own (`administration__spec.md`, Assembly Queue).
- Tests: `tests/engine.test.js` (refusal blocks; force-through executes and records loss; approval); `tests/peace_conference.test.js` (the `gateDomain` and `impact` of `acceptTerms`, written 2026-12-04, not run).

**2026-12-21 (designer: a Council seat blocks only the domains specified in the Council law).** `polity/behaviour.js` `gateHolders` = Veto holders plus cells where `councilDomains(key)` (`polity/derive.js`, from the winning law entry, `kernel/scope.js` `resolveEntry`) includes the domain. This supersedes the earlier line that Council seats are not a blocking rule.

### Shared pools
Code: `src/kernel/allocation.js`, pool wiring in the owning modules
- Dual-claim pools (production vs. administrative C/C/O vs. Army) are an `AllocationDial` whose units are `{kind:'claim', claim}`; floors for administrative and Army claims by priority, `sink` = production claim. Shortfall truncates the lowest priority. Market competition stays in Economics.
- Propaganda is not a labour claim for the Government: non-Government `propaganda` directs a cell's Culture or Teaching **labour** (`freePoolLabour`, zero-sum with its ordinary use; Printed Goods as a directed good is deferred); the Government's draws on Coordination output (`polity/propaganda.js`; step 6 subtracts the draw from the slate budget). **(code-led)** the old text said "finished output"; code redirects pool labour and `costs()` is `[]`.
- Wiring per pool: see `economics__spec.md` and `economics_polity__spec.md` (pool wiring audit is open in `economics__kb.md`).

### Decision Log write path
Code: `src/engine/engine.js` (`writeLog`, `step2`)
```js
// step2, per executed action:  loads = typeof t.axisShift === 'function' ? t.axisShift(ctx, a) : t.axisLoads;  t.apply(ctx, a);  writeLog(ctx, a, t, loads)
writeLog(ctx, a, t, loads) { e = { id: a.id, actor: a.actor, action_type: a.type,
  visibility: a.visibility ?? t.defaultVisibility ?? 'public', turn: ctx.state.meta.turn,
  affected_cells: t.affectedCells ? t.affectedCells(ctx, a) : [] }
  if (loads) e.loads = { ...loads }; ctx.state.polity.log.push(e) }
```
- Called once per executed action in `step2`, after `apply`. Schema and attribution belong to Internal Politics (`state.polity.log`); Actions only writes. **`id` and `loads` are written here** (kb 2026-11-16): `id` is the action's own id (it was missing before, so `readDecisionLog`'s lookup by `harmQueue.logId` found nothing; no module produces `harmQueue` yet); `loads` is the realized direction, `{}` for an act with a direction type that changed nothing (an empty object is **not** the same as absent: absent falls back to the type's static `axisLoads`, `{}` is silent). Tested in `tests/portrait.test.js` ("engine: the Decision Log entry carries the action id and the realized direction").
- Default visibility by type: public = laws, war declarations, requisitions, treaties, state-level acts, the Negotiation Session's actions; covert = Espionage, covert influence, `propaganda` (covert by default for every actor in code), `hoard`, `aiMemo`. `foreignPropaganda` public, `covertInfluence`/`counterIntelligence` covert, `grantFacilitation` covert **(code-led)**.
- Attribution is per observer at read time: `detectionStrength(observer) = observationAt + counterIntel` against the action's concealment tier → undetected | act detected | sender revealed (`diplomacy__spec.md`). No log field for deniability.
- **(spec decision, confirmed)** concealment tier and false-flag apparent sender live on the covert record (`state.diplomacy.covert` entry, `rec.id` / commitment id), which the Decision Log entry may reference through `entry.ref?`; code has no `ref` yet.
- The log grows without bound; `polity/portrait.js` scans the whole log per derive (prune by age if it becomes large).

### Government spending: spending dial, Borrow, Default (settled 2026-11-02; dial revised 2026-11-03)
Code: `src/kernel/allocation.js`; `setSpendingDial` (`polity/actions.js`: stores `{entries, reserve, sink: 'keep'}` on `admin.governments[c].spendingDial`); Economics step 3 (Ledger, credit clearing); `economics/actions.js` (`borrow`, 2026-11-29; `defaultDebt`, 2026-12-04)
- Spending dial = `AllocationDial` with `reserve`, `sink:'keep'`, items as units: upkeep entries `mandatory:true` (may dip into the reserve), discretionary entries `mandatory:false` with optional `surplusWeight`. Resolved at step 3 against the live Ledger balance; shortfall truncates the lowest priority (`waterline`).
- Reserve floor: discretionary entries never draw below `reserve`; the reserve is unspent Wealth visible to cells (feeds the acceptance function's `visible_alternatives`, polity).
- Ledger never negative. **`borrow {amount}` is in code since 2026-11-29** (Economics, tests not run): an ungated, public Government event that sets `gov.borrowRequest`; credit clearing (`economics__spec.md`, Credit) lends it in the zone of the Country's capital, the money lands in the Ledger (`gov.borrowedThisTurn`) and an `Obligation` with debtor id `gov:<country>` is created; the Government pays its debts from the start-of-turn Ledger at step 3. **`defaultDebt {creditor?}` is in code since 2026-12-04** (Economics, tests not run): the voluntary default, a Government event, **ungated (no Veto domain covers it, designer 2026-12-07)** and public, with `costs()` `[]`; it removes the Government's `gov:<country>` obligations (only those owed to the named creditor cell when one is given) and queues the same `{creditor, debtor, principal}` hits as an automatic default after the arrears limit, which polity step 5 applies in the same turn (Opinion and Fairness hits on the creditor cells; **since 2026-12-07 also a Rights-tier CB for the creditor's Country when it is a foreign one**, `economics__spec.md` Credit, `internal_politics__spec.md`, `diplomacy__spec.md` Casus Belli). No anonymous debts; lenders are cells permitted to lend (credit clears as one derived market pass, no per-loan action); interest derived per trade zone with an optional legal ceiling; loans nominal.
- Government market purchases are funded from the start-of-turn Ledger balance; this turn's taxation lands next turn. **`persuade` (2026-11-22), `governmentSell` and `mint` (2026-11-29) are Government events that change the Ledger inside `apply` at step 2** (the cost or proceeds are derived in the action; the start-of-turn balance step 3 reads is the balance after them); the Ledger never goes negative because `validate` requires `Ledger ≥ cost` for `persuade` and the others only add to it.
- Tests: `tests/kernel.test.js` (spending dial: reserve, mandatory dip, sink keep); `tests/economics_gov.test.js` (the four Events on a fake ctx; not run); `tests/default_debt.test.js` (`defaultDebt` and the default queue; not run).

### Determinism and preview
Code: `src/engine/engine.js` (`validate`, `resolveTurn`), `src/engine/preview.js` (`preview`, `preflight`, `listActions`), `src/client/saveGames.js`
```js
validate(ctx, a)                                            // {ok:true} | {ok:false, reasons[]}
resolveTurn(state0, ruleset, orders, {modules, registry, aiOrders, viewer, dryRun})   // pure; clone-based; RNG only in step 1
preview(state, ruleset, orders, viewer, {modules, registry})     // viewer = Country id
  -> {viewer, asOfTurn, estimate: true,
      orders: [{id, type, status: 'ok'|'rejected'|'refused'|'forced', reasons?, holders?}],
      ledger: {start, inKind, spent, end, upkeepUnmet, unfunded, truncated: [{target, mandatory, floor, grant}]} | null,
      dials: [{dial: 'control'|'observation', floors, supply}],
      operations: [{id, region, committed, needed}]}       // the viewer's covert operations against their thresholds
preflight(state, ruleset, orders, viewer, deps) -> [{kind, ...}]
  // ledgerShortfall (offer: 'borrow') | floorsAboveOutput | refusedAtGating | invalidOrder | forcedThroughVeto | belowThreshold | emptyTray
listActions(ctx, actor) -> [{id, module, class, visibility, thresholdBound, gated} | {..., availability, available}]
```
- `dryRun`: step 1 module steps skipped, no AI orders, no `decideCellActions`, only the viewer's orders and adopted answers. The bound on hidden state is the output whitelist above, not a redacted input state; other Countries' decisions and battle results are never returned. Cells keep last turn's defiance and hoarding.
- `resolveTurn` reports each Government's Ledger resolution in `report.ledger` (`economics/step.js`).
- A Government's list is every non-cell type except the internal `ratifyTreaty` and `aiMemo`; validity per target is what `preview` answers. A cell's `available` = rung and, for `granted`, the Right.
- **Not in code**: a binary-threshold warning for anything but covert operations; visibility stamps.
- `resolveTurn` clones its input; tests: `tests/engine.test.js`, `tests/engine_interface.test.js`. The forced-move Events also have their own dry run, `planForcedMove` (World Map spec).

### Existing actions by module (class shown)
Code: each module's registration, collected by `src/modules/index.js` (`createRegistry`: `registerPolityActions`, `registerRemainingActions`, **`registerWorldmapActions`** (2026-11-17), **`registerAdministrationActions`** (2026-11-20; it also registers the Emergency Powers types from `emergency.js`, 2026-11-28), **`registerEconomicsActions`** (2026-11-29), `registerWarActions` (which calls `registerInternalActions`), `registerDiplomacyActions` (**which, since 2026-12-01, also calls `registerNegotiationActions` from `negotiation.js`**; not re-read), `registerAiActions`). **Types table verified against `src/` on 2026-11-13, World Map rows added 2026-11-17 and refreshed 2026-11-19, Administration rows added 2026-11-21, `persuade` added 2026-11-24 (from the Administration spec and the changelog of 2026-11-22; not re-read in `src/`), `proposeAnswer`, the Emergency Powers types, Merger, the four Economics events and the Apparatus forms refreshed on 2026-11-29/30 from the changelogs and the files written that day, the six Negotiation Session rows added 2026-12-04 from `src/modules/diplomacy/negotiation.js` (re-read), and the `defaultDebt` row changed from `target` to `code` on 2026-12-07 from the changelog of 2026-12-04 (`economics/actions.js` was read that day)**: `code` = a registration with this id exists (file in brackets); `target` = planned, no registration found. `administration/actions.js` holds the Question-time types (`extendDebates`, `liftExtendDebates`, `persuade`, `proposeAnswer`) and registers the Emergency Powers types; the Control dial is registered from `polity/actions.js`; `buildTradeInfra` carries `module: 'economics'` but lives in `polity/actions.js`; `economics/actions.js` (new, 2026-11-29) holds the Government's economic events (five since 2026-12-04).

| Module | Type id | Class | Gate | Vis | Status |
|---|---|---|---|---|---|
| administration | `setControlAllocation` | dial | administration | public | code (`polity/actions.js`) |
| administration | `setObservationAllocation` | dial (code: event) | — | public | code (`diplomacy/covert.js`) |
| administration | `extendDebates` | commitment | — | public | code (`administration/actions.js`, 2026-11-20): `{questionKey}`, Government actor only, validates a live, debated, not yet extended Question of the Country; `costs()` `[]`: the share `s0 × k²` of Control and Coordination is taken off the supplies |
| administration | `liftExtendDebates` | event | — | public | code (`administration/actions.js`, 2026-11-20): `{id}` of one's own extension |
| administration | `persuade` | event | — | public | code (`administration/actions.js`, 2026-11-22, confirmed 2026-11-24): `{questionKey, amount}`, Government actor only; validates a live Question of the Country that is being discussed (`addressed`), `amount > 0`, Ledger ≥ `persuade.costK × amount × faction population / persuade.popUnit`; `costs()` `[]`: the Ledger is debited inside `apply`; gives every cell of the faction a decaying Opinion modifier (source `persuasion`) and adds `amount` to the debate's `conceded` |
| administration | `proposeAnswer` | event | — | public | code (`administration/actions.js`, 2026-11-25, confirmed 2026-11-25, tests not run): `{questionKey, act: {type, params}}`, Government actor only; validates a live, debated, not expired or decided Question and an act of a registered type (not itself an answer or a debate action) whose own `validate` passes; stores the act on `polity.debate[key].proposal`; the holders vote at step 6 (`decideDebates`) and an adopted act runs as an ordinary Government action at the next step 2 |
| administration | `declareEmergencyPowers` | commitment | — (code: ungated) | public | code (`administration/emergency.js`, 2026-11-28, tests not run): `{magnitude, addresses?}`, Government actor only, `renew: true`, one per Country; Control × (1 + m), Coordination and Observation reduced; a legitimacy cost derived every turn; `impact` `{cost: magnitude, relief: 0}` |
| administration | `liftEmergencyPowers` | event | — | public | code (`administration/emergency.js`, 2026-11-28, tests not run): `{}` |
| administration | `setPlanningPosture`, `setBorderPolicy` | dial | market (border) | public | target |
| administration | `commissionAudit`, `escalateExternalQuestion` | event | — | covert / public | target |
| polity | `reformRightsDuties` (bundle) | event | per-entry (first entry with a domain) | public | code (`polity/remaining.js`) |
| polity | `setTaxLaw` | event | taxLaw | public | code (`polity/actions.js`); `axisShift`: rise = Extraction, cut = Investment |
| polity | `placeRequisition` | event | market | public | code; `amount: 0` removes the entry, so no `liftRequisition` type is planned; `axisShift`: bigger = Extraction, smaller or lifted = Investment |
| polity | `setMobilityGap` | event | administration | public | code (`polity/remaining.js`) |
| polity | `declareConvergence` | event | administration | public | code (`polity/remaining.js`) |
| polity | `setSpendingDial` | dial | — | public | code (`polity/actions.js`) |
| polity | `propaganda` | commitment | — | **covert** (all actors) | code (`polity/remaining.js`) |
| polity | `liftPropaganda` | event | — | public | code (`polity/remaining.js`) |
| polity | `shiftLaborProfile`, `grantBenefit`, `forgiveDebt` | event | per-entry | public | target (no registration in `src/`; standing/proactive Persuasion would join them, it is not in the kb shape) |
| worldmap | `setRegionCapital` | dial | — | public | code (`worldmap/actions.js`): valid for a province of the actor's own Region; stored at once |
| worldmap | `reorganizeRegions` | event | administration | public | code (`worldmap/actions.js`): queued, applied at step 8; `impact` zero |
| worldmap | `directResettlement` | event | administration | public | code (`worldmap/actions.js`, 2026-11-19): `{scope, province, share?}`, `validate` = `planForcedMove` dry run, queued in `world.pendingMoves`, applied at step 8; `impact` = the share moved for covered cells holding Movement autonomy |
| worldmap | `expel` | event | administration | public | code (`worldmap/actions.js`, 2026-11-19): `{scope, province, share?, confiscate?}`, target = a bordering province of another Country, no `LaborMigrationBan`; `impact` 1 for covered cells; `axisLoads` ruthlessness and homogenizing; grants the kin Country a `Rights` CB |
| worldmap | `freeColonization` | commitment | — | public | code (`worldmap/actions.js`, 2026-11-19): `{incentive}`, Government actor only, `costs()` `[]`, paid per arriving settler from the ledger in `stepMigration` |
| worldmap | `liftFreeColonization` | event | — | public | code (`worldmap/actions.js`, 2026-11-19): `{id}` of one's own commitment |
| economics | `construct` (roads, warehouse; trade infra is the cell action `buildTradeInfra`) | commitment | — | public | target |
| economics | `governmentSell` | event | — | public | code (`economics/actions.js`, 2026-11-29, tests not run; spec decision awaiting OK): `{good, qty, province}`, Government actor only; inventory → the province's warehouse, proceeds at the last derived zone price to the Ledger (`economics__spec.md`) |
| economics | `governmentGrant` | event | — | public | code (`economics/actions.js`, 2026-11-29, tests not run; spec decision awaiting OK): `{good, qty, scope}`; goods in kind to the covered cells (`cell.provision`, eaten first by the cascade) and a decaying Opinion modifier; no Ledger flow |
| economics | `mint` (fineness param) | event | — (kb: Minting Right for non-State issuers; not read) | public | code (`economics/actions.js`, 2026-11-29, tests not run; spec decision awaiting OK): `{metal, fineness}`, Government actor only; face `q × base / fineness` to the Ledger and the coinage supply |
| economics | `borrow` | event | — | public | code (`economics/actions.js`, 2026-11-29, tests not run; spec decision awaiting OK): `{amount}`, Government actor only; this turn's loan request, cleared in step 3 |
| economics | `ritual` | commitment (+ one-shot effect on completion) | — | public | target |
| economics | `defaultDebt` | event | — (**ungated, designer 2026-12-07**) | public | code (`economics/actions.js`, 2026-12-04, tests not run; the Event is settled in the kb, the details are spec decisions to confirm): `{creditor?}`, Government actor only; `validate` = a known creditor cell (when named) and at least one `gov:<country>` obligation to repudiate; `apply` removes those obligations (principal and arrears) and queues `{creditor, debtor, principal}` per record for polity step 5 (the hand-off of the automatic default); `costs()` `[]`; no UI form yet |
| war | `setGarrisonPriority` | dial (scalar, plain) | — | public | target |
| war | `setTactic` | dial (army-wide in code; per detachment target) | — | public | code (`war/actions.js`, army-wide) |
| war | `setStandingShare` | dial | retinue | public | target |
| war | `fieldUnits` | commitment | retinue | public | code (`war/actions.js`) |
| war | `mobilize`, `demobilize`, `mergeArmies`, `splitArmy` | commitment / event | retinue | public | target (`war__spec.md`) |
| war | `orderMove` | dial | — | public | code (`war/actions.js`) |
| war | `declareWar`, `proposePeace` | event | war | public | code (`war/actions.js`); `proposePeace` is the one-shot peace and stays the path of internal conflicts; its proposing is its sign-off, gated by `war` (`war__spec.md`) |
| diplomacy | `foreignPropaganda` | commitment (threshold-bound) | — | public | code |
| diplomacy | `covertInfluence`, `counterIntelligence` | commitment (threshold-bound) | — | covert | code |
| diplomacy | `liftCovert` | event | — | covert | code |
| diplomacy | `proposeTreaty` (Dependency/Alliance/Confederation/Cooperation/**Merger**), `answerProposal`, `imposeSanction`, `denounceTreaty`, `recognizeBloc` | event | treaty / — | public | code (Merger since 2026-11-29, tests not run: `{to, kind: 'Merger', senior}`, executes once at step 7, `diplomacy__spec.md`) |
| diplomacy | `grantFacilitation` | event | — | covert | code |
| diplomacy | `openNegotiation` | event | — | public | code (`diplomacy/negotiation.js`, 2026-12-01, confirmed 2026-12-01, tests not run): `{with}`, a Country of its own (any actor kind with a `country`); validates a known, distinct counterpart and no open treaty session of the pair (a Peace Conference of the pair does not count); opens a session `{kind: 'treaty', a, b, state: 'open', terms: {a: [], b: []}, accepted, walkout}` in `state.diplomacy.negotiations`; `apply` does nothing when the live state already holds the open session (2026-12-04 step-2 guard) |
| diplomacy | `openPeaceConference` | event | — (**ungated since 2026-12-03/04**; was `war` in the first proposal) | public | code (`diplomacy/negotiation.js`, 2026-12-03, confirmed 2026-12-03, tests not run): `{war}`; validates an active, not internal war between two Countries of which the actor is one, and no other open conference for that war; opens a session of kind `peace` for the other party, with `war` and `optIn: {}`; same step-2 guard in `apply`; also ordered by AI Countries (`ai/aiPeace.js`, proposed 2026-12-04) |
| diplomacy | `putTerm` | event | — | public | code (`diplomacy/negotiation.js`, 2026-12-01/03, tests not run): `{id, term}`; validates an open session of the actor and `checkTerm` (treaty kinds without Sanction in a treaty session; Cede, Dependency, Alliance, Confederation, Cooperation, with `class` obligatory or optional, in a Peace Conference; the other party's province for a Cede; Merger preconditions; the alliance chain; no identical term); a higher alliance link replaces the lower ones. **Sign-off**: in a treaty session the editor signs off on the table as it stands; **in a Peace Conference nobody is signed off by an edit** (2026-12-03, `signOff`); either way every acceptance of an optional term is cleared; also ordered by AI Countries as the demands of a Peace Conference (proposed 2026-12-04) |
| diplomacy | `removeTerm` | event | — | public | code (`diplomacy/negotiation.js`, 2026-12-01, tests not run): `{id, termId}`, one of the actor's own terms; same sign-off rule as `putTerm` |
| war | `annexProvince` | event | `war` | public | code (`war/actions.js`, 2026-12-21, awaiting OK): `{province}`; Government, a province it occupies that belongs to another Country; the owner changes, the Occupation ends, the former owner gets a Sovereignty CB, third Countries without an Alliance with the annexer lose reputation toward it. Form in the War group (2026-12-23) |
| diplomacy | `acceptTerms` | event | **`war` in a Peace Conference, — in a treaty session** (`gateDomain(ctx, a)`, 2026-12-04) | public | code (`diplomacy/negotiation.js`, 2026-12-01/03/04, tests not run): `{id, terms?}`; signs off on the table (an empty table cannot be signed in a treaty session; in a Peace Conference it can: a White Peace); in a Peace Conference `terms` names the optional terms of the OTHER side that are accepted (omitted = all) and sets `optIn` for each; `impact` = `{cost: min(1, neg.peace.cede × share of the cell's Region ceded by the signer), relief: neg.peace.relief}` (Gating) |
| diplomacy | `withdrawNegotiation` | event | — | public | code (`diplomacy/negotiation.js`, 2026-12-01, tests not run): `{id}`; closes the session as withdrawn; leaves a decaying mark when the actor is the stronger party (`diplomacy__spec.md`) |
| ai | `aiMemo` (pseudo-action persisting the AI cache; no affected cells) | event | — | covert | code (`ai/actions.js`) |
| cell (permitted) | `petition` | event | — | public | code (`polity/actions.js`) |
| cell (permitted) | `settle` | event | — | public | code (`worldmap/actions.js`, 2026-11-19): `propose` = an unsettled province of the cell's own Country, `utility` = crowding less cost, `Settlement` Right checked inside; queued, applied at step 8, paid from the cell's Wealth |
| cell (permitted) | `buildTradeInfra` | commitment | — | public | code (`polity/actions.js`) |
| cell (permitted) | `hoard` | commitment | — | **covert** | code (`polity/actions.js`) |
| cell (permitted) | `counterPropaganda` | commitment | — | public | code (`polity/remaining.js`) |
| cell (defiance) | `taxRefusal` | commitment | — | **public** | code (`polity/actions.js`) |
| cell (defiance) | `forceConvergence` (minRung 4) | event | — | public | code (`polity/remaining.js`) |
| cell (permitted; Retinue checked inside `propose`) | `armedRevolt` (kb: armed rung) | commitment | retinue | **public** | code (`war/internal.js`) |
| cell | `dutyWithholding`, `mintOwn`, `localJurisdictionAct`, `kinStateAppeal`, `recognitionAppeal` | event / commitment | — | public | target (no registration in `src/`; Diplomacy's `recognizeBloc` is the Country-level recognition route) |

Lending is not an action. Troop Training is retired (replaced by the derived Show of Force, `war__spec.md`). `setStance` is retired (stance automatic per Contingent).
- `claimProvince` (Government) and `claimLand` (cell, permitted): class event, public, no gate, module `worldmap` (kb 2026-12-17; shapes in `world_map__spec.md`, Population dynamics).

## Rules
Code: `src/engine/engine.js`, `src/kernel/*` (per-rule notes)
1. One envelope: `ActorRef` kinds `government | country | cell`; the AI submits plain `Action`s through `aiOrders`; no AI-only code path in the engine.
2. `class` on every `ActionType`; engine enforcement not yet in code (a dial with non-empty `costs()` or an event creating a commitment is not rejected).
3. Dial `costs()` is `[]`; gating still runs for dials.
4. `reformRightsDuties` and `setTaxLaw` are events with `gateDomain`; no dial variant is registered.
5. No action-point counter exists; limits come from `ClaimLedger` availability, Coordination (slate, queue) and Diplomacy/Espionage `threshold()`.
6. Pipeline order is the loop in `resolveTurn`; planning is the `planned` list built before step 1.
7. Cell commitments hold the cell key as resource holder; momentum lives in `state.polity.rung` keyed `cell|need`.
8. `gate()` returns `{blocked:false}` when `gateDomain` is null or no holder exists; `gateDomain(ctx, a)` may depend on the action's params and the state (2026-12-04: `acceptTerms`).
9. `forceThroughControl` → `polity.entitlementLoss`; foreign Vetoes refuse unconditionally (**code-led**).
10. `writeLog` is called once per executed action, never for rejected or refused ones; entries carry the action `id` and, when the type has a direction, `loads`; no intent field.
11. Pool splits and the spending dial are `AllocationDial`s (`resolveAllocation`); truncation by priority, surplus by weight, cap, sink.
12. `validate`, `costs`, `gateDomain` pure; `apply` mutates only the owner slice; `preview` not yet written; RNG only via `ctx.rng` at step 1. `axisShift` is the one hook that must run before `apply` (it reads what `apply` is about to change); `onAct` likewise.
13. Upkeep shortfall computed in Economics `steps[3]`; polity `steps[5]` reads it; the slate and the debates are the Administration `steps[6]` output applied next turn.
14. Ledger floor enforced by the spending dial (`reserve`); Ledger-never-negative is **not asserted in the engine** (module invariant, not tested here); `borrow` is in code since 2026-11-29 (not run), `defaultDebt` since 2026-12-04 (not run; ungated by the designer's decision of 2026-12-07).
15. Spending dial: `mandatory` upkeep entries priority-ordered, discretionary above `reserve`, `sink:'keep'`.
16. `cellsCovered` expands filters and groups; surplus pass needs no order or cost.
17. Preflight: not in code; once written it calls `preview` and returns an array, never throws, never blocks `endTurn`.
18. An action's direction on the Portrait axes is `axisShift ?? axisLoads`, read before `apply` and stored with its log entry; consumers read it from the log (`loads ?? static axisLoads`).
19. **(kb 2026-12-04)** A gate domain may depend on the act's parameters and the state: of the Negotiation Session's acts only `acceptTerms` in a Peace Conference is gated (`war`); an AI side's sign-off is checked by `gate()` at step 7 (code 2026-12-04, not run).

## Status
- **Implemented and tested** (`tests/engine.test.js`, `tests/kernel.test.js`): registry with `targetScale` check, `resolveTurn` purity and determinism, step ordering, gating refusal / force-through / entitlement-loss, scheduler timing for war declaration, Allocation Dial passes and spending-dial reserve, `ClaimLedger` all-or-nothing, seeded resumable RNG. **Implemented and tested 2026-11-16/17** (designer ran the suite green on 2026-11-17/18): `axisShift` hook and the log `id`/`loads` (`tests/portrait.test.js`), `reorganizeRegions` and `setRegionCapital` (`tests/worldmap_reorg.test.js`).
- **Implemented 2026-11-19, in the run of 2026-11-20 green** (`tests/worldmap_migration.test.js`, `tests/slate_colonize.test.js`): `settle`, `directResettlement`, `expel`, `freeColonization`, `liftFreeColonization`; the debate/addressed rule in step 5.
- **Implemented 2026-11-20/22, tests written the same days and not yet run** (`tests/debate.test.js`, `tests/queue.test.js`, `tests/handling.test.js`): `extendDebates`, `liftExtendDebates`, `persuade`, the assembly queue in step 6 (Region and Country assemblies), queue-aware step 5 with the petition clock and the expiry modifiers; the UI forms for all new World Map and Administration types. **To run first**: `npm run build:data` (new tuning keys; a turn throws `missing tuning key` without them), then `npm test`; `autotest.bat` keeps its own file list and needs the new test files (or a call to `npm test`).
- **Implemented 2026-11-25 to 2026-11-29, tests written the same days and not yet run** (`tests/decision.test.js`, `tests/emergency.test.js`, `tests/emergency_ui.test.js`, `tests/merger.test.js`, `tests/economics_gov.test.js`): `proposeAnswer` with the votes at step 6, the `answers` hand-off and the `onAct` hook; `declareEmergencyPowers` and `liftEmergencyPowers`; the Merger treaty kind; `governmentSell`, `governmentGrant`, `mint`, `borrow`; `ui/forms.js` had 32 forms at that point (42 since 2026-12-03, `ui__spec.md`). **Run `npm run build:data` first** (the tuning file gained the `emergency.*`, `standing.*`, `merger.*` and `grant.opinion` keys on 2026-11-30).
- **Implemented 2026-12-01 to 2026-12-04, tests written and not yet run** (`tests/negotiation.test.js`, `tests/peace_conference.test.js`, `tests/ai_peace.test.js`, `tests/default_debt.test.js`): the six Negotiation Session types (table above); the Peace Conference as a session of kind `peace`; the session-dependent gate of `acceptTerms` and its `impact`; an AI side's Veto-checked sign-off at step 7; the step-2 guard of the two open actions; AI orders for a Peace Conference (`ai/aiPeace.js`, proposed); **`defaultDebt`**. **Run `npm run build:data` first** (`neg.walkoutGap` and `neg.withdrawMark` are in the tuning file since 2026-12-03; **`neg.peace.relief`, `neg.peace.cede`, `ai.peace.cooldown` and `cb.mag.default` since 2026-12-07**; `grant.opinion` was already there since 2026-11-30, the changelog of 2026-12-04 listed it wrongly as a code default).
- **Not in code**: `class` enforcement, `ActionRegistry.listFor`, Decision-Log `ref`, stamped query results (`stamp`/`asOfTurn`; `EngineClient.query` returns plain values), Ledger-never-negative assertion. (`preview`, `preflight`, `listActions`, `rawObject`, `save` and `load` are on `EngineClient` — the earlier line saying otherwise was stale, corrected 2026-12-20.) `EngineClient` still lives in `kernel_engine__spec.md` §13. **Also not in code**: any type other than `setTaxLaw` and `placeRequisition` with a direction; gating that reads the realized direction; a UI form for `defaultDebt`. (The forms for `governmentSell`, `governmentGrant`, `mint`, `borrow`, the Merger kind and the negotiation actions exist since 2026-12-01/03: `ui__spec.md`.)
- **(code-led, confirmed 2026-11-12)**: `ClaimLedger` signature; `validate(ctx, a)`; foreign DomainVeto in `gate()`; `step2` ordering; `TurnReport` shape; `submit/clearOrders/removeOrder` replace `setOrders/getOrders`; cell choice by `propose`/`utility`/`minRung`; `setObservationAllocation` as an event in code (to be fixed to dial); `armedRevolt` as the registered name of the kb's armed rung.
- **(code-led, found 2026-11-13)**: `armedRevolt` is `permitted` with an internal Retinue check; no cell type uses `granted`; polity gating needs `Veto.<domain> === true` and ignores Council seats; non-Government `propaganda` redirects pool labour and is covert for every actor; `placeRequisition` with amount 0 is the lift.
- **(code-led, 2026-11-19)**: `freeColonization` is registered by the World Map module (`module: 'worldmap'`), not Economics as the earlier types table said (the kb's Existing actions row still lists it under Economics: `actions__kb.md` rev 5 still records the question as open); `settle` checks the `Settlement` Right inside its own `propose`/`validate` like `armedRevolt`.
- **(code-led, 2026-11-24)**: `persuade` is registered by the Administration module (`module: 'administration'`), as the kb's Administration actions list has it; the polity target row of the older types table that listed `persuade` (and the Internal Politics kb's "Persuasion Event") is now this row. **Resolved 2026-11-29**: `actions__kb.md` Existing actions rev 4 lists the Administration debate types, Merger and the Economics Government events.
- **(code-led, 2026-11-28)**: Emergency Powers is a commitment with `costs()` `[]`, ungated, registered by the Administration module (from `emergency.js`); the kb's gate column left it open.
- **(code-led, 2026-12-04)**: an AI side's sign-off of a Peace Conference is an automatic act of step 7, so the session pass calls `gate()` itself (a pseudo-action, never queued or logged) instead of relying on step 2; the Negotiation Session's actions are registered by the Diplomacy module (`module: 'diplomacy'`); the two open actions re-check the live state in `apply` (validity is judged against the start-of-turn state).
- **(spec decision, confirmed 2026-11-12)**: `mandatory` flag; `cap` = total per-unit grant; equal-priority pro rata; `priority` 1 = highest; deterministic step-2 ordering; Scheduler; concealment tier and apparent sender on the covert record with an optional `entry.ref`.
- **(spec decision, confirmed 2026-11-16/18)**: the `axisShift` hook and its evaluation before `apply`; `loads` empty-object-versus-absent semantics; the action id as the log `id`; `reorganizeRegions` queueing in `world.pendingReorg` instead of the Scheduler; `setRegionCapital` as a dial (the code registered it as an event until 2026-11-18, now a dial).
- **(spec decision, confirmed 2026-11-19)**: the three population-move types queue in `world.pendingMoves` and run at step 8; gate domain `administration` for `directResettlement` and `expel`; `freeColonization` as a Government commitment with `costs()` `[]` (paid from the ledger in `stepMigration`, not through claims).
- **(spec decision, 2026-11-20)**: `extendDebates` as a commitment with `costs()` `[]` whose cost is a share off the produced Control and Coordination (the supply derives multiply by `1 − share`), because Control and Coordination are produced stocks the derives read, not claimable pools.
- **(spec decision, confirmed 2026-11-24)**: `persuade` as an ungated Government event with `costs()` `[]` whose cost is a Ledger payment made inside `apply` (guarded by `validate`), for the same reason: the Ledger is a stock, not a claimable pool. **Confirmed 2026-11-25**: `proposeAnswer {questionKey, act}` as a Government event that stores its `act` on the debate record (`polity.debate[key].proposal`); `ActionType.impact` is the home of the entitlement size measure (`cost` = loss, `relief` = gain, kb 2026-11-24), read by the `entitlementSize` derive of Administration (code, not run).
- **(spec decision, awaiting OK, 2026-11-28/29)**: the Emergency Powers forms (`administration__spec.md`); the Government's economic Events' names, forms, ungated public status and `costs()` `[]` (`economics__spec.md`). **Confirmed 2026-11-29**: Merger's alpha forms (`countries__spec.md`).
- **(spec decision, confirmed 2026-12-01/03)**: the Negotiation Session's six action types as Events with `costs()` `[]` and public visibility; a Peace Conference opened ungated, **signing it off gated by the `war` Veto domain** (the designer's change of 2026-12-03, replacing the first proposal's gate on opening); editing a Peace Conference signs nobody off. **(spec decision, 2026-12-04, to confirm)**: the placeholder weights of `acceptTerms`' `impact` (`neg.peace.relief` 0.2, `neg.peace.cede` 0.3 × the ceded share of the Region) and the rule that optional terms count in the deal's cost only if the signer names them (all when none are named); the step-2 guard in the two open actions.
- **(spec decision, 2026-12-04, partly answered 2026-12-07)**: `defaultDebt {creditor?}` as a Government event with `costs()` `[]` that removes the Government's obligations inside `apply` and hands the creditor hits to polity step 5 through `ctx.polityQueue.defaults`, as the automatic default does. **Designer, 2026-12-07**: no Veto domain covers it (ungated, as coded), and a foreign creditor's Country gains a Rights-tier CB; the CB is event-based and also follows an automatic default (all three confirmed 2026-12-07). Still a spec decision: the `creditor` parameter (all or one creditor cell), the whole principal and arrears going, borrowing staying possible.
- **Resolved 2026-12-04**: the kb's Existing actions row (rev 5) now lists the six Negotiation Session actions and says the gate domain may depend on the act's parameters and state (Gating rev 2, Rule 19); the spec rows have their kb mirror.
- **Resolved 2026-11-12**: `actions__kb.md` no longer lists Troop Training (War row, Lifecycle classes and Cross-references now read Show of Force); the two Rev lines were bumped to 2 and `troopTraining` is removed from the types table.
- **Types table verified 2026-11-13** against `src/modules/{polity,war,diplomacy,ai}` and `src/modules/index.js`: every polity and cell row now reads `code` or `target`; no `not verified` rows remain. Rows marked `code` for war and diplomacy were confirmed in the 2026-11-12 pass (war re-read 2026-11-13: `fieldUnits`, `orderMove`, `setTactic`, `declareWar`, `proposePeace`, `armedRevolt`). **World Map rows added 2026-11-17/18 and 2026-11-19, Administration rows 2026-11-21, 2026-11-24 and 2026-11-29/30, Economics and Merger rows 2026-11-29/30, the Negotiation Session rows 2026-12-04** from the registrations or the changelogs of those days.
- **Tracked-section note**: kb headings carry dates in parentheses; a heading is an address, so a rename needs `Sync:` and every pointer updated.
- **Sync:** (`<section> = <kb rev> / <code rev>`; `-` = no or insufficient code+tests)
  - Data Structures > Action envelope = 3 / 3
  - Data Structures > Lifecycle classes = 3 / -
  - Data Structures > Allocation Dial (dial subclass — settled 2026-11-03) = 1 / 1
  - Data Structures > Cell actions (cells are actors — settled 2026-11-03) = 1 / 1
  - Data Structures > Turn pipeline (simultaneous planning, fixed resolution order) = 3 / 2
  - Data Structures > War declaration timing (settled 2026-11-02) = 1 / 1
  - Data Structures > Gating (derived, never stored) = 3 / 3
  - Data Structures > Shared pools = 1 / -
  - Data Structures > Decision Log write path = 2 / 2
  - Data Structures > Government spending: spending dial, Borrow, Default (settled 2026-11-02; dial revised 2026-11-03) = 2 / 2
  - Data Structures > Determinism and preview = 2 / 2
  - Data Structures > Existing actions by module (class shown) = 6 / 6
  - Rules = 3 / -
