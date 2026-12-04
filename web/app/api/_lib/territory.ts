import type {
  CommunityResult,
  CommunitySeat,
  ProvinceResult,
  ProvinceSeat,
  TerritoryAreaDto,
  TerritoryLevel,
} from "../../../lib/dto.ts";
import type { Logger } from "../../../lib/logging.ts";
import {
  groupCommunityStandings,
  groupProvinceStandings,
} from "../../../lib/territory.ts";
import { NO_STORE_HEADERS } from "./elections.ts";
import type { ElectionSummary } from "./gold.ts";
import {
  parseCommunityIneCode,
  parseElectionId,
  parseProvinceIneCode,
  parseSeatMethod,
  parseTerritoryLevel,
} from "./params.ts";

export type TerritoryReader = {
  getElectionById: (electionId: number) => Promise<ElectionSummary | null>;
  getCommunityResults: (electionId: number) => Promise<CommunityResult[]>;
  getCommunitySeats: (
    electionId: number,
    method: string,
  ) => Promise<CommunitySeat[]>;
  getProvinceResultsByCommunity: (
    electionId: number,
    communityIneCode: string,
  ) => Promise<ProvinceResult[]>;
  getProvinceSeatsByCommunity: (
    electionId: number,
    communityIneCode: string,
    method: string,
  ) => Promise<ProvinceSeat[]>;
  getProvinceResultsByCode: (
    electionId: number,
    provinceIneCode: string,
  ) => Promise<ProvinceResult[]>;
  getProvinceSeatsByCode: (
    electionId: number,
    provinceIneCode: string,
    method: string,
  ) => Promise<ProvinceSeat[]>;
};

export type TerritoryRequestInput = {
  rawId: string | null | undefined;
  rawLevel: string | null;
  rawCommunity: string | null;
  rawProvince: string | null;
  rawMethod: string | null;
};

type TerritoryError =
  | "invalid_election_id"
  | "invalid_method"
  | "invalid_level"
  | "invalid_community_code"
  | "invalid_province_code"
  | "invalid_territory_filter";

function badRequest(error: TerritoryError): Response {
  return Response.json({ error }, { status: 400, headers: NO_STORE_HEADERS });
}

function internalFailure(log: Pick<Logger, "error"> | undefined): Response {
  // Never log or return the error message: it may embed the DSN/credentials.
  log?.error("GET /api/gold/elections/[id]/territory failed");
  return Response.json(
    { error: "internal" },
    { status: 500, headers: NO_STORE_HEADERS },
  );
}

/**
 * Injectable handler for `GET /api/gold/elections/[id]/territory`: every
 * parameter is validated before touching the reader, missing elections answer
 * 404 without reading results or seats, unexpected failures are masked and
 * every response carries `Cache-Control: no-store`.
 */
export async function handleGetElectionTerritory(
  input: TerritoryRequestInput,
  reader: TerritoryReader,
  log?: Pick<Logger, "error">,
): Promise<Response> {
  let electionId: number;
  try {
    electionId = parseElectionId(input.rawId ?? null);
  } catch (error) {
    if (error instanceof RangeError) return badRequest("invalid_election_id");
    throw error;
  }

  let method: string;
  try {
    method = parseSeatMethod(input.rawMethod);
  } catch (error) {
    if (error instanceof RangeError) return badRequest("invalid_method");
    throw error;
  }

  let level: TerritoryLevel;
  try {
    level = parseTerritoryLevel(input.rawLevel);
  } catch (error) {
    if (error instanceof RangeError) return badRequest("invalid_level");
    throw error;
  }

  let community: string | null = null;
  if (input.rawCommunity !== null) {
    try {
      community = parseCommunityIneCode(input.rawCommunity);
    } catch (error) {
      if (error instanceof RangeError) {
        return badRequest("invalid_community_code");
      }
      throw error;
    }
  }

  let province: string | null = null;
  if (input.rawProvince !== null) {
    try {
      province = parseProvinceIneCode(input.rawProvince);
    } catch (error) {
      if (error instanceof RangeError) return badRequest("invalid_province_code");
      throw error;
    }
  }

  if (level === "community" && province !== null) {
    return badRequest("invalid_territory_filter");
  }
  if (level === "province" && (community === null) === (province === null)) {
    return badRequest("invalid_territory_filter");
  }

  try {
    const election = await reader.getElectionById(electionId);
    if (!election) {
      return Response.json(
        { error: "election_not_found" },
        { status: 404, headers: NO_STORE_HEADERS },
      );
    }

    const areas: TerritoryAreaDto[] = await loadAreas(
      level,
      electionId,
      method,
      community,
      province,
      reader,
    );

    return Response.json(
      {
        electionId,
        level,
        method,
        communityIneCode: community,
        provinceIneCode: province,
        areas,
      },
      { headers: NO_STORE_HEADERS },
    );
  } catch {
    return internalFailure(log);
  }
}

/**
 * Loads and groups the requested territories: communities of an election
 * (optionally filtered to one community) or the provinces of a community /
 * a single province by code.
 */
async function loadAreas(
  level: TerritoryLevel,
  electionId: number,
  method: string,
  community: string | null,
  province: string | null,
  reader: TerritoryReader,
): Promise<TerritoryAreaDto[]> {
  if (level === "community") {
    const [results, seats] = await Promise.all([
      reader.getCommunityResults(electionId),
      reader.getCommunitySeats(electionId, method),
    ]);
    const areas = groupCommunityStandings(results, seats);
    return community === null
      ? areas
      : areas.filter((area) => area.code === community);
  }

  if (community !== null) {
    const [results, seats] = await Promise.all([
      reader.getProvinceResultsByCommunity(electionId, community),
      reader.getProvinceSeatsByCommunity(electionId, community, method),
    ]);
    return groupProvinceStandings(results, seats);
  }

  const provinceCode = province as string;
  const [results, seats] = await Promise.all([
    reader.getProvinceResultsByCode(electionId, provinceCode),
    reader.getProvinceSeatsByCode(electionId, provinceCode, method),
  ]);
  return groupProvinceStandings(results, seats);
}
