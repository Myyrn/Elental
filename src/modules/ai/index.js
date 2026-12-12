// ai/index.js — all AI orders for one turn (called from the engine client's aiOrders). simpleWar + simpleDiplomacy always run;
// AI-Diplomacy and AI-War hooks (aiWarOrders, aiPeaceOrders) run only when ruleset.aiDiplomacy.enabled === true; aiAnswerOrders (AI Governments answer debated Questions) only when ruleset.aiPolity.enabled === true.
import { simpleWarOrders } from './simpleWar.js'
import { simpleDiplomacyOrders } from './simpleDiplomacy.js'
import { diplomacyOrders } from './diplomacyAgent.js'
import { aiWarOrders } from './aiWar.js'
import { aiPeaceOrders } from './aiPeace.js'
import { aiAnswerOrders } from './aiAnswer.js'
export const aiOrders = ctx => [...simpleWarOrders(ctx), ...simpleDiplomacyOrders(ctx), ...(ctx.ruleset.aiDiplomacy?.enabled === true ? [...diplomacyOrders(ctx), ...aiWarOrders(ctx), ...aiPeaceOrders(ctx)] : []), ...aiAnswerOrders(ctx)]
