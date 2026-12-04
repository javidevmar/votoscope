import type { TerritoryLevel } from "../../../lib/dto.ts";

/** Validate an `electionId` query parameter: a positive integer or a RangeError. */
export function parseElectionId(raw: string | null): number {
  if (raw === null || !/^\d+$/.test(raw)) {
    throw new RangeError(`invalid electionId: ${raw}`);
  }
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new RangeError(`invalid electionId: ${raw}`);
  }
  return value;
}

const SEAT_METHOD_PATTERN = /^[a-z][a-z0-9_]{0,29}$/;

/**
 * Validate the optional seat `method` query parameter: null defaults to
 * `dhondt`, otherwise `^[a-z][a-z0-9_]{0,29}$` or a RangeError.
 */
export function parseSeatMethod(raw: string | null): string {
  if (raw === null) return "dhondt";
  if (!SEAT_METHOD_PATTERN.test(raw)) {
    throw new RangeError(`invalid method: ${raw}`);
  }
  return raw;
}

export type RouteParamsContext = { params: Promise<{ id: string }> };

/**
 * Read the dynamic `id` and the optional `method` query param from a Route
 * Handler request, so detail and series routes do not repeat the boilerplate.
 */
export function readRouteParams(
  params: { id: string },
  request: Request,
): { rawId: string; rawMethod: string | null } {
  return {
    rawId: params.id,
    rawMethod: new URL(request.url).searchParams.get("method"),
  };
}

export const TERRITORY_LEVELS = ["community", "province"] as const;

/** Validates the territorial `level`: "community" | "province" or a RangeError. */
export function parseTerritoryLevel(raw: string | null): TerritoryLevel {
  if (raw === "community" || raw === "province") return raw;
  throw new RangeError(`invalid territory level: ${raw}`);
}

const COMMUNITY_INE_PATTERN = /^(?:0[1-9]|1[0-9])$/;
const PROVINCE_INE_PATTERN = /^(?:0[1-9]|[1-4][0-9]|5[0-2])$/;

/** Validates a two-digit community INE code ("01".."19") or throws RangeError. */
export function parseCommunityIneCode(raw: string | null): string {
  if (raw === null || !COMMUNITY_INE_PATTERN.test(raw)) {
    throw new RangeError(`invalid community INE code: ${raw}`);
  }
  return raw;
}

/** Validates a two-digit province INE code ("01".."52") or throws RangeError. */
export function parseProvinceIneCode(raw: string | null): string {
  if (raw === null || !PROVINCE_INE_PATTERN.test(raw)) {
    throw new RangeError(`invalid province INE code: ${raw}`);
  }
  return raw;
}

export type TerritoryRouteParams = {
  rawId: string;
  rawLevel: string | null;
  rawCommunity: string | null;
  rawProvince: string | null;
  rawMethod: string | null;
};

/** Reads the territory route dynamic id and its query filters from a request. */
export function readTerritoryRouteParams(
  params: { id: string },
  request: Request,
): TerritoryRouteParams {
  const search = new URL(request.url).searchParams;
  return {
    rawId: params.id,
    rawLevel: search.get("level"),
    rawCommunity: search.get("community"),
    rawProvince: search.get("province"),
    rawMethod: search.get("method"),
  };
}
