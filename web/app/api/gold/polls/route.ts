import { logger } from "../../../../lib/logging.ts";
import {
  getPollParties,
  getPollPollsters,
  getPollRevisions,
  getPollRowsByIds,
  getPollsCount,
  getPollsPageIds,
} from "../../_lib/gold.ts";
import { readPollsRouteParams } from "../../_lib/params.ts";
import { handleListPolls } from "../../_lib/polls.ts";

export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  return handleListPolls(
    readPollsRouteParams(request),
    {
      getPollsCount,
      getPollsPageIds,
      getPollRowsByIds,
      getPollPollsters,
      getPollParties,
      getPollRevisions,
    },
    logger,
  );
}
