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
