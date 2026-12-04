import { logger } from "../../../../../../lib/logging.ts";
import { handleGetElectionSeries } from "../../../../_lib/elections.ts";
import {
  getElectionById,
  getNationalResults,
  getNationalSeats,
} from "../../../../_lib/gold.ts";
import {
  readRouteParams,
  type RouteParamsContext,
} from "../../../../_lib/params.ts";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: RouteParamsContext,
): Promise<Response> {
  const params = await context.params;
  const { rawId, rawMethod } = readRouteParams(params, request);
  return handleGetElectionSeries(
    rawId,
    rawMethod,
    { getElectionById, getNationalResults, getNationalSeats },
    logger,
  );
}
