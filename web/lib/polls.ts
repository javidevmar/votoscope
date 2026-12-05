import type {
  PollAttributionDto,
  PollDto,
  PollFlatRow,
  PollPartyResultDto,
  PollSeatChartSummaryDto,
  PollsPaginationDto,
  ScopePartyStandingDto,
  ScopeSummaryMetric,
} from "./dto.ts";
import {
  formatDateRange,
  formatInteger,
  formatPercent,
  formatSeatsRange,
  toIsoDateString,
} from "./format.ts";
import {
  selectSeatChartMode,
} from "./hemicycle.ts";

export const WIKIPEDIA_POLLS_PAGE =
  "Opinion polling for the 2026 Spanish general election";
export const WIKIPEDIA_POLLS_URL =
  "https://en.wikipedia.org/wiki/Opinion_polling_for_the_2026_Spanish_general_election";
export const CC_BY_SA_LICENSE = "CC BY-SA 4.0";
export const CC_BY_SA_URL = "https://creativecommons.org/licenses/by-sa/4.0/";

const WIKIPEDIA_POLLS_SLUG =
  "Opinion_polling_for_the_2026_Spanish_general_election";

/** Permanent link to the pinned Wikipedia revision of the polls page. */
export function buildWikipediaRevisionUrl(revisionId: number): string {
  if (!Number.isSafeInteger(revisionId) || revisionId <= 0) {
    throw new RangeError(`invalid revisionId: ${revisionId}`);
  }
  return `https://en.wikipedia.org/w/index.php?title=${WIKIPEDIA_POLLS_SLUG}&oldid=${revisionId}`;
}

/** CC BY-SA 4.0 attribution with the revisions deduped and newest first. */
export function buildPollAttribution(
  revisionIds: readonly number[],
): PollAttributionDto {
  const revisions = [...new Set(revisionIds)]
    .sort((left, right) => right - left)
    .map((revisionId) => ({
      revisionId,
      url: buildWikipediaRevisionUrl(revisionId),
    }));

  return {
    license: CC_BY_SA_LICENSE,
    licenseUrl: CC_BY_SA_URL,
    wikipediaPage: WIKIPEDIA_POLLS_PAGE,
    wikipediaUrl: WIKIPEDIA_POLLS_URL,
    revisions,
  };
}

function compareNullableDesc(
  left: number | null,
  right: number | null,
): number {
  if (left === right) return 0;
  if (left === null) return 1;
  if (right === null) return -1;
  return right - left;
}

function comparePartyResults(
  left: PollPartyResultDto,
  right: PollPartyResultDto,
): number {
  return (
    compareNullableDesc(left.pct, right.pct) ||
    compareNullableDesc(left.seatsMax, right.seatsMax) ||
    compareNullableDesc(left.seatsMin, right.seatsMin) ||
    left.partyName.localeCompare(right.partyName, "es")
  );
}

function comparePolls(left: PollDto, right: PollDto): number {
  if (left.pollDate !== right.pollDate) {
    if (left.pollDate === null) return 1;
    if (right.pollDate === null) return -1;
    return left.pollDate < right.pollDate ? 1 : -1;
  }
  return right.pollId - left.pollId;
}

/**
 * Collapses the flat `gold.poll_flat` rows into one poll per `poll_id`, with
 * calendar-safe ISO dates, `pollDate = fieldworkEnd ?? fieldworkStart`, polls
 * newest first and party results by pct, seats and name.
 */
export function groupPollFlatRows(rows: readonly PollFlatRow[]): PollDto[] {
  const polls = new Map<number, PollDto>();

  for (const row of rows) {
    let poll = polls.get(row.pollId);
    if (!poll) {
      const fieldworkStart =
        row.fieldworkStart === null ? null : toIsoDateString(row.fieldworkStart);
      const fieldworkEnd =
        row.fieldworkEnd === null ? null : toIsoDateString(row.fieldworkEnd);
      poll = {
        pollId: row.pollId,
        pollsterId: row.pollsterId,
        pollsterSlug: row.pollsterSlug,
        pollsterName: row.pollsterName,
        source: row.source,
        electionType: row.electionType,
        electionId: row.electionId,
        fieldworkStart,
        fieldworkEnd,
        pollDate: fieldworkEnd ?? fieldworkStart,
        sampleSize: row.sampleSize,
        turnout: row.turnout,
        revisionId: row.revisionId,
        revisionUrl: buildWikipediaRevisionUrl(row.revisionId),
        results: [],
      };
      polls.set(row.pollId, poll);
    }
    poll.results.push({
      partyId: row.partyId,
      partySlug: row.partySlug,
      partyName: row.partyName,
      partyColor: row.partyColor,
      pct: row.pct,
      seatsMin: row.seatsMin,
      seatsMax: row.seatsMax,
    });
  }

  const list = [...polls.values()];
  for (const poll of list) poll.results.sort(comparePartyResults);
  return list.sort(comparePolls);
}

/** Pagination metadata; an empty result has zero pages and no next page. */
export function computePollsPagination(
  total: number,
  page: number,
  pageSize: number,
): PollsPaginationDto {
  const totalPages = total === 0 ? 0 : Math.ceil(total / pageSize);
  return {
    page,
    pageSize,
    total,
    totalPages,
    hasPrevious: page > 1,
    hasNext: page < totalPages,
  };
}

export type PollsHrefParams = {
  pollster?: string | null;
  party?: string | null;
  page?: number | null;
  pageSize?: number | null;
  defaultPageSize?: number;
};

/** Canonical `/sondeos` URL, omitting empty filters and default pagination. */
export function buildPollsHref(params: PollsHrefParams): string {
  const search = new URLSearchParams();
  if (params.pollster) search.set("pollster", params.pollster);
  if (params.party) search.set("party", params.party);
  if (params.page != null && params.page > 1) {
    search.set("page", String(params.page));
  }
  const defaultPageSize = params.defaultPageSize ?? 25;
  if (params.pageSize != null && params.pageSize !== defaultPageSize) {
    search.set("pageSize", String(params.pageSize));
  }
  const query = search.toString();
  return query ? `/sondeos?${query}` : "/sondeos";
}

export type PaginationItem =
  | { kind: "page"; page: number; current: boolean }
  | { kind: "ellipsis"; key: string };

/**
 * Compact pagination window: every page when there are at most seven, otherwise
 * the first, the last, the current page and its immediate neighbours joined by
 * unique ellipsis keys.
 */
export function buildPaginationWindow(
  page: number,
  totalPages: number,
): PaginationItem[] {
  if (totalPages <= 0) return [];
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => ({
      kind: "page" as const,
      page: index + 1,
      current: index + 1 === page,
    }));
  }

  const pages = new Set<number>([1, totalPages]);
  for (const candidate of [page - 1, page, page + 1]) {
    if (candidate >= 1 && candidate <= totalPages) pages.add(candidate);
  }

  const sorted = [...pages].sort((left, right) => left - right);
  const items: PaginationItem[] = [];
  sorted.forEach((currentPage, index) => {
    const previous = sorted[index - 1];
    if (previous !== undefined && currentPage - previous > 1) {
      items.push({ kind: "ellipsis", key: `gap-${previous}-${currentPage}` });
    }
    items.push({
      kind: "page",
      page: currentPage,
      current: currentPage === page,
    });
  });
  return items;
}

/** 1-based visible range, or null for no rows or a page beyond the last one. */
export function formatPaginationRange(
  total: number,
  page: number,
  pageSize: number,
): { from: number; to: number } | null {
  if (total === 0) return null;
  const totalPages = Math.ceil(total / pageSize);
  if (page > totalPages) return null;
  return {
    from: (page - 1) * pageSize + 1,
    to: Math.min(page * pageSize, total),
  };
}

/** Canonical `/sondeos/<pollId>` detail route; only positive safe integers. */
export function buildPollHref(pollId: number): string {
  if (!Number.isSafeInteger(pollId) || pollId <= 0) {
    throw new RangeError(`invalid pollId: ${pollId}`);
  }
  return `/sondeos/${pollId}`;
}

/**
 * Highlighted row party: the filtered party when its slug matches, otherwise
 * the first force, or null when the poll has no results.
 */
export function selectPollHighlightParty(
  results: readonly PollPartyResultDto[],
  selectedPartySlug?: string | null,
): PollPartyResultDto | null {
  if (selectedPartySlug) {
    const selected = results.find(
      (result) => result.partySlug === selectedPartySlug,
    );
    if (selected) return selected;
  }
  return results[0] ?? null;
}

/**
 * Estimated seats for the hemicycle: the rounded arithmetic mean of the range,
 * the single bound when only one exists, and zero without projection.
 */
export function computeEstimatedSeats(
  seatsMin: number | null,
  seatsMax: number | null,
): number {
  if (seatsMin === null) {
    return seatsMax === null ? 0 : Math.max(0, Math.round(seatsMax));
  }
  if (seatsMax === null) return Math.max(0, Math.round(seatsMin));
  return Math.max(0, Math.round((seatsMin + seatsMax) / 2));
}

/**
 * Poll results adapted to the shared scope standing: null votes, estimated
 * seats and the literal min–max display, ordered by seats DESC,
 * pct DESC NULLS LAST, seatsMax DESC, seatsMin DESC, partyName ASC, partyId ASC.
 */
export function buildPollStandings(
  results: readonly PollPartyResultDto[],
): ScopePartyStandingDto[] {
  return [...results]
    .sort((left, right) => {
      const seats =
        computeEstimatedSeats(right.seatsMin, right.seatsMax) -
        computeEstimatedSeats(left.seatsMin, left.seatsMax);
      return (
        seats ||
        compareNullableDesc(left.pct, right.pct) ||
        compareNullableDesc(left.seatsMax, right.seatsMax) ||
        compareNullableDesc(left.seatsMin, right.seatsMin) ||
        left.partyName.localeCompare(right.partyName, "es") ||
        left.partyId - right.partyId
      );
    })
    .map((result) => ({
      partyId: result.partyId,
      partySlug: result.partySlug,
      partyName: result.partyName,
      partyColor: result.partyColor,
      votes: null,
      pct: result.pct,
      seats: computeEstimatedSeats(result.seatsMin, result.seatsMax),
      seatsDisplay: formatSeatsRange(result.seatsMin, result.seatsMax),
    }));
}

/** Estimated seat chart summary: standings, total, majority and chart mode. */
export const CONGRESS_TOTAL_SEATS = 350;
export const CONGRESS_MIN_PROJECTED_SEATS = 340;
export const CONGRESS_MAX_PROJECTED_SEATS = 360;
export const CONGRESS_MAJORITY_THRESHOLD = 176;

/**
 * Absolute majority only when the projection completes the Congress hemicycle
 * (340..360 seats and a Congress poll); partial or inflated projections have no
 * meaningful majority and return null.
 */
export function computePollMajorityThreshold(
  totalSeats: number,
  electionType?: string,
): number | null {
  if (electionType !== undefined && electionType !== "congress") return null;
  if (
    totalSeats < CONGRESS_MIN_PROJECTED_SEATS ||
    totalSeats > CONGRESS_MAX_PROJECTED_SEATS
  ) {
    return null;
  }
  return CONGRESS_MAJORITY_THRESHOLD;
}

/** Description of the estimated hemicycle and its majority reference. */
export function formatPollSeatChartDescription(summary: {
  totalSeats: number;
  majorityThreshold: number | null;
  hasRanges: boolean;
}): string {
  if (summary.totalSeats === 0) {
    return "Este sondeo no incluye proyección de escaños.";
  }
  if (summary.majorityThreshold !== null) {
    return summary.hasRanges
      ? "Escaños estimados con la media redondeada de los rangos publicados."
      : "Escaños estimados publicados por la encuestadora.";
  }
  if (summary.totalSeats < CONGRESS_MIN_PROJECTED_SEATS) {
    return `Proyección parcial de ${formatInteger(summary.totalSeats)} escaños estimados: se omite la mayoría absoluta.`;
  }
  if (summary.totalSeats > CONGRESS_MAX_PROJECTED_SEATS) {
    return `${formatInteger(summary.totalSeats)} escaños estimados: no corresponde al reparto estándar de ${CONGRESS_TOTAL_SEATS} escaños del Congreso; se omite la mayoría absoluta.`;
  }
  return `${formatInteger(summary.totalSeats)} escaños estimados: no corresponde al reparto estándar del Congreso; se omite la mayoría absoluta.`;
}

/** Estimated seat chart summary with the poll-specific majority reference. */
export function buildPollSeatChartSummary(
  results: readonly PollPartyResultDto[],
  electionType?: string,
): PollSeatChartSummaryDto {
  const standings = buildPollStandings(results);
  const totalSeats = standings.reduce(
    (sum, standing) => sum + standing.seats,
    0,
  );
  return {
    totalSeats,
    majorityThreshold: computePollMajorityThreshold(totalSeats, electionType),
    seatChartMode: selectSeatChartMode(totalSeats),
    hasRanges: results.some(
      (result) => result.seatsMin !== result.seatsMax,
    ),
    standings,
  };
}

/** Breadcrumb label: pollster with the field-work range when dates exist. */
export function formatPollBreadcrumbLabel(
  poll: Pick<PollDto, "pollsterName" | "fieldworkStart" | "fieldworkEnd">,
): string {
  if (poll.fieldworkStart === null && poll.fieldworkEnd === null) {
    return poll.pollsterName;
  }
  return `${poll.pollsterName} · ${formatDateRange(
    poll.fieldworkStart,
    poll.fieldworkEnd,
  )}`;
}

// Spanish CLDR omits the thousands separator for four-digit numbers; the poll
// summary shows the sample with grouping (1.000 entrevistas).
const pollSampleFormat = new Intl.NumberFormat("es-ES", {
  useGrouping: "always",
});

/** The six metrics of the poll summary card, honest em dash for nulls. */
export function buildPollSummaryMetrics(
  poll: PollDto,
  estimatedTotalSeats: number,
  hasSeatRanges: boolean,
): ScopeSummaryMetric[] {
  return [
    { label: "Encuestadora", value: poll.pollsterName },
    { label: "Fuente", value: poll.source },
    {
      label: "Trabajo de campo",
      value: formatDateRange(poll.fieldworkStart, poll.fieldworkEnd),
    },
    poll.sampleSize === null
      ? { label: "Muestra", value: "—" }
      : {
          label: "Muestra",
          value: pollSampleFormat.format(poll.sampleSize),
          detail: "entrevistas",
        },
    poll.turnout === null
      ? { label: "Participación", value: "—" }
      : {
          label: "Participación",
          value: formatPercent(poll.turnout),
          detail: "estimada",
        },
    estimatedTotalSeats > 0
      ? {
          label: "Escaños estimados",
          value: formatInteger(estimatedTotalSeats),
          ...(hasSeatRanges ? { detail: "media de rangos" } : {}),
        }
      : { label: "Escaños estimados", value: "—" },
  ];
}
