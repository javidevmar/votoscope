import type {
  PollDetailResponse,
  PollFlatRow,
  PollPartyOptionDto,
  PollsterOptionDto,
  PollsListResponse,
} from "../../../lib/dto.ts";
import type { Logger } from "../../../lib/logging.ts";
import {
  buildPollAttribution,
  buildPollSeatChartSummary,
  computePollsPagination,
  groupPollFlatRows,
} from "../../../lib/polls.ts";
import { NO_STORE_HEADERS } from "./elections.ts";
import type { PollFilterQuery, PollPageQuery } from "./gold.ts";
import {
  parseOptionalPollSlug,
  parsePollId,
  parsePollPage,
  parsePollPageSize,
} from "./params.ts";

export type PollsReader = {
  getPollsCount: (filters: PollFilterQuery) => Promise<number>;
  getPollsPageIds: (query: PollPageQuery) => Promise<number[]>;
  getPollRowsByIds: (pollIds: readonly number[]) => Promise<PollFlatRow[]>;
  getPollPollsters: () => Promise<PollsterOptionDto[]>;
  getPollParties: () => Promise<PollPartyOptionDto[]>;
  getPollRevisions: () => Promise<number[]>;
};

export type PollsRequestInput = {
  rawPollster: string | null;
  rawParty: string | null;
  rawPage: string | null;
  rawPageSize: string | null;
};

type PollsError =
  | "invalid_pollster"
  | "invalid_party"
  | "invalid_page"
  | "invalid_page_size";

/**
 * Loads the paginated polls page from any injected reader. The row query is
 * skipped when the page has no ids; the available filters and the attribution
 * are always loaded so the view stays useful on empty results.
 */
export async function loadPollsData(
  query: PollPageQuery,
  reader: PollsReader,
): Promise<PollsListResponse> {
  const [total, pollIds, pollsters, parties, revisions] = await Promise.all([
    reader.getPollsCount(query),
    reader.getPollsPageIds(query),
    reader.getPollPollsters(),
    reader.getPollParties(),
    reader.getPollRevisions(),
  ]);

  const rows = pollIds.length > 0 ? await reader.getPollRowsByIds(pollIds) : [];

  return {
    polls: groupPollFlatRows(rows),
    pagination: computePollsPagination(total, query.page, query.pageSize),
    filters: { pollster: query.pollster, party: query.party },
    availableFilters: { pollsters, parties },
    attribution: buildPollAttribution(revisions),
  };
}

function badRequest(error: PollsError): Response {
  return Response.json({ error }, { status: 400, headers: NO_STORE_HEADERS });
}

function internalFailure(log: Pick<Logger, "error"> | undefined): Response {
  // Never log or return the error message: it may embed the DSN/credentials.
  log?.error("GET /api/gold/polls failed");
  return Response.json(
    { error: "internal" },
    { status: 500, headers: NO_STORE_HEADERS },
  );
}

/**
 * Injectable handler for `GET /api/gold/polls`: validates every query param
 * before touching the reader, answers 200 with the paged payload and masks
 * unexpected failures as a logged 500. Every response is `no-store`.
 */
export async function handleListPolls(
  input: PollsRequestInput,
  reader: PollsReader,
  log?: Pick<Logger, "error">,
): Promise<Response> {
  let pollster: string | null;
  try {
    pollster = parseOptionalPollSlug(input.rawPollster, "pollster");
  } catch (error) {
    if (error instanceof RangeError) return badRequest("invalid_pollster");
    throw error;
  }

  let party: string | null;
  try {
    party = parseOptionalPollSlug(input.rawParty, "party");
  } catch (error) {
    if (error instanceof RangeError) return badRequest("invalid_party");
    throw error;
  }

  let page: number;
  try {
    page = parsePollPage(input.rawPage);
  } catch (error) {
    if (error instanceof RangeError) return badRequest("invalid_page");
    throw error;
  }

  let pageSize: number;
  try {
    pageSize = parsePollPageSize(input.rawPageSize);
  } catch (error) {
    if (error instanceof RangeError) return badRequest("invalid_page_size");
    throw error;
  }

  try {
    const data = await loadPollsData(
      { pollster, party, page, pageSize },
      reader,
    );
    return Response.json(data, { headers: NO_STORE_HEADERS });
  } catch {
    return internalFailure(log);
  }
}

export type PollDetailReader = {
  getPollRowsById: (pollId: number) => Promise<PollFlatRow[]>;
};

/**
 * Detail orchestrator shared by the Route Handler and `/sondeos/[id]`: reads the
 * poll rows, returns null when the poll does not exist and otherwise the poll,
 * the estimated seat chart (only parties with estimated seats > 0) and the
 * CC BY-SA attribution.
 */
export async function loadPollDetail(
  pollId: number,
  reader: PollDetailReader,
): Promise<PollDetailResponse | null> {
  const rows = await reader.getPollRowsById(pollId);
  if (rows.length === 0) return null;

  const poll = groupPollFlatRows(rows)[0];
  if (!poll) return null;

  const seatSummary = buildPollSeatChartSummary(poll.results, poll.electionType);
  return {
    poll,
    seatChart: {
      totalSeats: seatSummary.totalSeats,
      majorityThreshold: seatSummary.majorityThreshold,
      seatChartMode: seatSummary.seatChartMode,
      hasRanges: seatSummary.hasRanges,
      seats: seatSummary.standings.filter((standing) => standing.seats > 0),
    },
    attribution: buildPollAttribution([poll.revisionId]),
  };
}

/**
 * Injectable handler for `GET /api/gold/polls/[id]`: validates the id before
 * touching the reader (400), answers 404 for a missing poll and 200 with the
 * detail payload; unexpected failures become a logged, masked 500. Every
 * response is served with `Cache-Control: no-store`.
 */
export async function handleGetPollDetail(
  rawId: string | null | undefined,
  reader: PollDetailReader,
  log?: Pick<Logger, "error">,
): Promise<Response> {
  let pollId: number;
  try {
    pollId = parsePollId(rawId ?? null);
  } catch (error) {
    if (error instanceof RangeError) {
      return Response.json(
        { error: "invalid_poll_id" },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }
    throw error;
  }

  try {
    const detail = await loadPollDetail(pollId, reader);
    if (!detail) {
      return Response.json(
        { error: "poll_not_found" },
        { status: 404, headers: NO_STORE_HEADERS },
      );
    }
    return Response.json(detail, { headers: NO_STORE_HEADERS });
  } catch {
    // Never log or return the error message: it may embed the DSN/credentials.
    log?.error("GET /api/gold/polls/[id] failed");
    return Response.json(
      { error: "internal" },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}
