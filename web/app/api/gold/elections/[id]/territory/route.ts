import { logger } from "../../../../../../lib/logging.ts";
import {
  getCommunityResults,
  getCommunitySeats,
  getElectionById,
  getProvinceResultsByCode,
  getProvinceResultsByCommunity,
  getProvinceSeatsByCode,
  getProvinceSeatsByCommunity,
} from "../../../../_lib/gold.ts";
import {
  readTerritoryRouteParams,
  type RouteParamsContext,
} from "../../../../_lib/params.ts";
import { handleGetElectionTerritory } from "../../../../_lib/territory.ts";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: RouteParamsContext,
): Promise<Response> {
  const params = await context.params;
  const input = readTerritoryRouteParams(params, request);
  return handleGetElectionTerritory(
    input,
    {
      getElectionById,
      getCommunityResults,
      getCommunitySeats,
      getProvinceResultsByCommunity,
      getProvinceSeatsByCommunity,
      getProvinceResultsByCode,
      getProvinceSeatsByCode,
    },
    logger,
  );
}
