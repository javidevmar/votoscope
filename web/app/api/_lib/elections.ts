import { toIsoDateString } from "../../../lib/format.ts";
import {
  computeMajorityThreshold,
  computeTurnoutBreakdown,
  mergeNationalResultsWithSeats,
  selectNationalBarParties,
  selectSeatChartMode,
} from "../../../lib/hemicycle.ts";
import type {
  ElectionSummaryDto,
  NationalPartyStandingDto,
  NationalResult,
  NationalSeat,
} from "../../../lib/dto.ts";
import type { Logger } from "../../../lib/logging.ts";
import type { ElectionSummary } from "./gold.ts";
import { parseElectionId, parseSeatMethod } from "./params.ts";

export const NO_STORE_HEADERS: Readonly<Record<string, string>> = Object.freeze({
  "Cache-Control": "no-store",
});

export type ElectionsReader = {
  getElections: () => Promise<ElectionSummary[]>;
  getElectionById: (electionId: number) => Promise<ElectionSummary | null>;
  getNationalResults: (electionId: number) => Promise<NationalResult[]>;
  getNationalSeats: (electionId: number, method: string) => Promise<NationalSeat[]>;
};

type DetailReader = Pick<
  ElectionsReader,
  "getElectionById" | "getNationalResults" | "getNationalSeats"
>;

export function toElectionSummaryDto(summary: ElectionSummary): ElectionSummaryDto {
  return {
    ...summary,
    electionDate: toIsoDateString(summary.electionDate),
  };
}

function badRequest(error: "invalid_election_id" | "invalid_method"): Response {
  return Response.json(
    { error },
    { status: 400, headers: NO_STORE_HEADERS },
  );
}

function electionNotFound(): Response {
  return Response.json(
    { error: "election_not_found" },
    { status: 404, headers: NO_STORE_HEADERS },
  );
}

function internalFailure(log: Pick<Logger, "error"> | undefined, scope: string): Response {
  // Never log or return the error message: it may embed the DSN/credentials.
  log?.error(scope);
  return Response.json(
    { error: "internal" },
    { status: 500, headers: NO_STORE_HEADERS },
  );
}

type ElectionContext = {
  electionId: number;
  method: string;
  election: ElectionSummary;
  merged: NationalPartyStandingDto[];
};

/**
 * Shared validation and loading for the detail and series handlers: parses the
 * id and seat method once, resolves the election (404 when missing) and merges
 * the national results with the seats of the requested method.
 */
async function loadElectionContext(
  rawId: string | null | undefined,
  rawMethod: string | null,
  reader: DetailReader,
  log: Pick<Logger, "error"> | undefined,
  scope: string,
): Promise<ElectionContext | Response> {
  let electionId: number;
  try {
    electionId = parseElectionId(rawId ?? null);
  } catch (error) {
    if (error instanceof RangeError) return badRequest("invalid_election_id");
    throw error;
  }

  let method: string;
  try {
    method = parseSeatMethod(rawMethod);
  } catch (error) {
    if (error instanceof RangeError) return badRequest("invalid_method");
    throw error;
  }

  try {
    const election = await reader.getElectionById(electionId);
    if (!election) return electionNotFound();

    const [results, seats] = await Promise.all([
      reader.getNationalResults(electionId),
      reader.getNationalSeats(electionId, method),
    ]);
    return {
      electionId,
      method,
      election,
      merged: mergeNationalResultsWithSeats(results, seats),
    };
  } catch {
    return internalFailure(log, scope);
  }
}

export async function handleListElections(
  reader: Pick<ElectionsReader, "getElections">,
  log?: Pick<Logger, "error">,
): Promise<Response> {
  try {
    const elections = await reader.getElections();
    return Response.json(
      { elections: elections.map(toElectionSummaryDto) },
      { headers: NO_STORE_HEADERS },
    );
  } catch {
    return internalFailure(log, "GET /api/gold/elections failed");
  }
}

export async function handleGetElectionDetail(
  rawId: string | null | undefined,
  rawMethod: string | null,
  reader: DetailReader,
  log?: Pick<Logger, "error">,
): Promise<Response> {
  const context = await loadElectionContext(
    rawId,
    rawMethod,
    reader,
    log,
    "GET /api/gold/elections/[id] failed",
  );
  if (context instanceof Response) return context;

  const { election, method, merged } = context;
  return Response.json(
    {
      election: toElectionSummaryDto(election),
      summary: computeTurnoutBreakdown(election),
      results: merged,
      totalSeats: merged.reduce((total, entry) => total + entry.seats, 0),
      method,
    },
    { headers: NO_STORE_HEADERS },
  );
}

export async function handleGetElectionSeries(
  rawId: string | null | undefined,
  rawMethod: string | null,
  reader: DetailReader,
  log?: Pick<Logger, "error">,
): Promise<Response> {
  const context = await loadElectionContext(
    rawId,
    rawMethod,
    reader,
    log,
    "GET /api/gold/elections/[id]/series failed",
  );
  if (context instanceof Response) return context;

  const { electionId, method, election, merged } = context;
  const totalSeats = merged.reduce((total, entry) => total + entry.seats, 0);

  return Response.json(
    {
      electionId,
      method,
      totalSeats,
      majorityThreshold: computeMajorityThreshold(totalSeats),
      seatChartMode: selectSeatChartMode(totalSeats),
      seats: merged.filter((entry) => entry.seats > 0),
      voteBars: selectNationalBarParties(merged),
      turnout: computeTurnoutBreakdown(election),
    },
    { headers: NO_STORE_HEADERS },
  );
}
