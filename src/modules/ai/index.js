// ai/index.js — all AI orders for one turn (called from the engine client's aiOrders). simpleWar + simpleDiplomacy always run;
// AI-Diplomacy and AI-War hooks (aiWarOrders, aiPeaceOrders) run only when ruleset.aiDiplomacy.enabled === true; aiAnswerOrders (AI Governments answer debated Questions) only when ruleset.aiPolity.enabled === true.
import { simpleWarOrders } from './simpleWar.js'
import { simpleDiplomacyOrders } from './simpleDiplomacy.js'
import { diplomacyOrders } from './diplomacyAgent.js'
import { aiWarOrders } from './aiWar.js'
import { aiPeaceOrders } from './aiPeace.js'
import { aiTalkOrders } from './aiTalks.js'
import { aiAnswerOrders } from './aiAnswer.js'
import { aiGovernOrders } from './aiGovern.js'
import { aiEconomyOrders } from './aiEconomy.js'
import { aiSecurityOrders } from './aiSecurity.js'
import { aiRelationsOrders } from './aiRelations.js'
import { aiPostureOrders } from './aiPosture.js'
import { aiWelfareOrders } from './aiWelfare.js'
import { aiTreasuryOrders } from './aiTreasury.js'
import { aiPolicyOrders } from './aiPolicy.js'
export const aiOrders = ctx => [...aiGovernOrders(ctx), ...aiEconomyOrders(ctx), ...aiSecurityOrders(ctx), ...aiRelationsOrders(ctx), ...aiPostureOrders(ctx), ...aiWelfareOrders(ctx), ...aiTreasuryOrders(ctx), ...aiPolicyOrders(ctx), ...simpleWarOrders(ctx), ...simpleDiplomacyOrders(ctx), ...(ctx.ruleset.aiDiplomacy?.enabled === true ? [...diplomacyOrders(ctx), ...aiWarOrders(ctx), ...aiPeaceOrders(ctx), ...aiTalkOrders(ctx)] : []), ...aiAnswerOrders(ctx)]

/** What the AI never does for the player: war and peace, land, treaties and the other diplomatic acts. */
const PLAYER_ONLY = new Set(['declareWar', 'proposePeace', 'annexProvince', 'setStance', 'demobilize'])
/** Orders for the player's own Country while several turns are run at once: the same AI Government, without PLAYER_ONLY acts and diplomacy.
 *  It leaves alone what the player has set this turn (`queued`, by action type) and the armies under a Battle Plan or a merge order. */
export function autopilotOrders(ctx, queued = []) {
  const me = ctx.state.player, co = ctx.state.countries[me]; if (!co) return []
  co.isPlayer = false; co.aiProfile ??= 'default'
  ctx.onlyCountry = me                                          // the planners skip everyone else: their orders would be dropped below
  const taken = new Set(queued.map(o => o.type)), busy = id => { const ar = ctx.state.war.armies[id]; return !!(ar?.plan || ar?.merge || ar?.manual) }
  return aiOrders(ctx).filter(o => o.actor?.country === me && !PLAYER_ONLY.has(o.type) && !taken.has(o.type) && ctx.registry.get(o.type).module !== 'diplomacy' && !busy(o.params?.armyId) && !busy(o.params?.from))
    .map(o => ({ ...o, id: `auto.${o.id}` })) }
