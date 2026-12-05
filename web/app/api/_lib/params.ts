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

export const DEFAULT_POLLS_PAGE = 1;
export const DEFAULT_POLLS_PAGE_SIZE = 25;
export const MAX_POLLS_PAGE = 100_000;
export const MAX_POLLS_PAGE_SIZE = 100;

const POLL_SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/;

export type PollFilterParamName = "pollster" | "party";
export type PollsParamName = "pollster" | "party" | "page" | "pageSize";

/**
 * Validates an optional pollster/party slug (`40db`, `u-p-n`, `opina-360`)
 * and rejects anything outside the shared slug pattern with a RangeError.
 */
export function parseOptionalPollSlug(
  raw: string | null,
  name: PollFilterParamName,
): string | null {
  if (raw === null) return null;
  if (!POLL_SLUG_PATTERN.test(raw)) {
    throw new RangeError(`invalid ${name}: ${raw}`);
  }
  return raw;
}

const POSITIVE_INTEGER_PATTERN = /^[1-9]\d*$/;

/** Validates `page`: null defaults to 1, otherwise 1..MAX or RangeError. */
export function parsePollPage(raw: string | null): number {
  if (raw === null) return DEFAULT_POLLS_PAGE;
  const value = Number(raw);
  if (!POSITIVE_INTEGER_PATTERN.test(raw) || value > MAX_POLLS_PAGE) {
    throw new RangeError(`invalid page: ${raw}`);
  }
  return value;
}

/** Validates `pageSize`: null defaults to 25, otherwise 1..100 or RangeError. */
export function parsePollPageSize(raw: string | null): number {
  if (raw === null) return DEFAULT_POLLS_PAGE_SIZE;
  const value = Number(raw);
  if (!POSITIVE_INTEGER_PATTERN.test(raw) || value > MAX_POLLS_PAGE_SIZE) {
    throw new RangeError(`invalid pageSize: ${raw}`);
  }
  return value;
}

/**
 * Validates a poll route id: a positive decimal integer without leading zeros
 * (`^[1-9]\d*$`) that is also a safe integer; anything else is a RangeError.
 */
export function parsePollId(raw: string | null): number {
  if (raw === null || !POSITIVE_INTEGER_PATTERN.test(raw)) {
    throw new RangeError(`invalid pollId: ${raw}`);
  }
  const value = Number(raw);
  if (!Number.isSafeInteger(value)) {
    throw new RangeError(`invalid pollId: ${raw}`);
  }
  return value;
}

export type PollsRouteParams = {
  rawPollster: string | null;
  rawParty: string | null;
  rawPage: string | null;
  rawPageSize: string | null;
};

/** Reads pollster, party, page and pageSize from the Route Handler request. */
export function readPollsRouteParams(request: Request): PollsRouteParams {
  const search = new URL(request.url).searchParams;
  return {
    rawPollster: search.get("pollster"),
    rawParty: search.get("party"),
    rawPage: search.get("page"),
    rawPageSize: search.get("pageSize"),
  };
}

export type ParsedPollsSearchParams = {
  pollster: string | null;
  party: string | null;
  page: number;
  pageSize: number;
  invalidParams: PollsParamName[];
};

/**
 * Validates the `/sondeos` search params before any BFF read: `undefined` and
 * the `""` the native GET form sends for "Todas" are omitted values; any other
 * value rejected by its validator resets to the safe default and is reported in
 * `invalidParams` (pollster, party, page, pageSize).
 */
export function parsePollsSearchParams(
  raw: Record<string, string | string[] | undefined>,
): ParsedPollsSearchParams {
  const read = (name: PollsParamName): string | null => {
    const value = raw[name];
    const first = Array.isArray(value) ? value[0] : value;
    return first === undefined || first === "" ? null : first;
  };

  const invalidParams: PollsParamName[] = [];

  let pollster: string | null = null;
  const rawPollster = read("pollster");
  if (rawPollster !== null) {
    try {
      pollster = parseOptionalPollSlug(rawPollster, "pollster");
    } catch {
      invalidParams.push("pollster");
    }
  }

  let party: string | null = null;
  const rawParty = read("party");
  if (rawParty !== null) {
    try {
      party = parseOptionalPollSlug(rawParty, "party");
    } catch {
      invalidParams.push("party");
    }
  }

  let page = DEFAULT_POLLS_PAGE;
  const rawPage = read("page");
  if (rawPage !== null) {
    try {
      page = parsePollPage(rawPage);
    } catch {
      invalidParams.push("page");
    }
  }

  let pageSize = DEFAULT_POLLS_PAGE_SIZE;
  const rawPageSize = read("pageSize");
  if (rawPageSize !== null) {
    try {
      pageSize = parsePollPageSize(rawPageSize);
    } catch {
      invalidParams.push("pageSize");
    }
  }

  return { pollster, party, page, pageSize, invalidParams };
}
