import type {
  AreaTurnout,
  CommunityResult,
  CommunitySeat,
  NationalResult,
  NationalSeat,
  PollFlatRow,
  PollPartyOptionDto,
  PollsterOptionDto,
  ProvinceResult,
  ProvinceSeat,
} from "../../../lib/dto.ts";
import { queryRows } from "./db.ts";
import {
  parseCommunityIneCode,
  parseOptionalPollSlug,
  parsePollId,
  parsePollPage,
  parsePollPageSize,
  parseProvinceIneCode,
  parseSeatMethod,
} from "./params.ts";

export const SQL_LATEST_ELECTION = `
  SELECT election_id, election_type, election_date, election_name,
         census, null_votes, blank_votes, candidature_votes, valid_votes,
         voters, turnout_pct
  FROM gold.election_summary
  ORDER BY election_date DESC
  LIMIT 1`;

export const SQL_ELECTIONS = `
  SELECT election_id, election_type, election_date, election_name,
         census, null_votes, blank_votes, candidature_votes, valid_votes,
         voters, turnout_pct
  FROM gold.election_summary
  ORDER BY election_date DESC, election_id DESC`;

export const SQL_ELECTION_BY_ID = `
  SELECT election_id, election_type, election_date, election_name,
         census, null_votes, blank_votes, candidature_votes, valid_votes,
         voters, turnout_pct
  FROM gold.election_summary
  WHERE election_id = $1`;

export const SQL_NATIONAL_SEATS = `
  SELECT party_id, SUM(seats) AS seats
  FROM gold.election_seat
  WHERE election_id = $1 AND method = $2
  GROUP BY party_id
  ORDER BY seats DESC, party_id ASC`;

export const SQL_NATIONAL_RESULTS = `
  SELECT party_id, party_slug, party_name, party_color, votes, pct
  FROM gold.result_by_area
  WHERE election_id = $1 AND level = 'national'
  ORDER BY votes DESC`;

export const SQL_COMMUNITY_RESULTS = `
  SELECT community_ine_code, community_name,
         party_id, party_slug, party_name, party_color, votes, pct
  FROM gold.result_by_area
  WHERE election_id = $1 AND level = 'community'
  ORDER BY community_ine_code ASC, votes DESC, party_id ASC`;

export const SQL_COMMUNITY_SEATS = `
  SELECT r.community_ine_code, es.party_id, SUM(es.seats) AS seats
  FROM gold.election_seat es
  JOIN gold.result_by_area r
    ON r.election_id = es.election_id
   AND r.level = 'province'
   AND r.province_ine_code = es.province_ine_code
   AND r.party_id = es.party_id
  WHERE es.election_id = $1 AND es.method = $2
  GROUP BY r.community_ine_code, es.party_id
  ORDER BY r.community_ine_code ASC, seats DESC, es.party_id ASC`;

export const SQL_PROVINCE_RESULTS_BY_COMMUNITY = `
  SELECT community_ine_code, community_name,
         province_ine_code, province_name,
         party_id, party_slug, party_name, party_color, votes, pct
  FROM gold.result_by_area
  WHERE election_id = $1 AND level = 'province' AND community_ine_code = $2
  ORDER BY province_ine_code ASC, votes DESC, party_id ASC`;

export const SQL_PROVINCE_SEATS_BY_COMMUNITY = `
  SELECT es.province_ine_code, es.party_id, es.seats
  FROM gold.election_seat es
  JOIN gold.result_by_area r
    ON r.election_id = es.election_id
   AND r.level = 'province'
   AND r.province_ine_code = es.province_ine_code
   AND r.party_id = es.party_id
  WHERE es.election_id = $1 AND es.method = $2 AND r.community_ine_code = $3
  ORDER BY es.province_ine_code ASC, es.seats DESC, es.party_id ASC`;

export const SQL_PROVINCE_RESULTS_BY_CODE = `
  SELECT community_ine_code, community_name,
         province_ine_code, province_name,
         party_id, party_slug, party_name, party_color, votes, pct
  FROM gold.result_by_area
  WHERE election_id = $1 AND level = 'province' AND province_ine_code = $2
  ORDER BY votes DESC, party_id ASC`;

export const SQL_PROVINCE_SEATS_BY_CODE = `
  SELECT province_ine_code, party_id, seats
  FROM gold.election_seat
  WHERE election_id = $1 AND method = $2 AND province_ine_code = $3
  ORDER BY seats DESC, party_id ASC`;

export const SQL_COMMUNITY_TURNOUT = `
  SELECT SUM(census) AS census,
         SUM(null_votes) AS null_votes,
         SUM(blank_votes) AS blank_votes,
         SUM(candidature_votes) AS candidature_votes,
         SUM(valid_votes) AS valid_votes,
         SUM(voters) AS voters,
         ROUND(SUM(voters) * 100.0 / NULLIF(SUM(census), 0), 2) AS turnout_pct
  FROM gold.station_turnout
  WHERE election_id = $1 AND community_ine_code = $2
  GROUP BY community_ine_code`;

export const SQL_PROVINCE_TURNOUT = `
  SELECT SUM(census) AS census,
         SUM(null_votes) AS null_votes,
         SUM(blank_votes) AS blank_votes,
         SUM(candidature_votes) AS candidature_votes,
         SUM(valid_votes) AS valid_votes,
         SUM(voters) AS voters,
         ROUND(SUM(voters) * 100.0 / NULLIF(SUM(census), 0), 2) AS turnout_pct
  FROM gold.station_turnout
  WHERE election_id = $1 AND province_ine_code = $2
  GROUP BY province_ine_code`;

export const SQL_POLLS_COUNT = `
  SELECT COUNT(DISTINCT poll_id) AS total
  FROM gold.poll_flat
  WHERE ($1::text IS NULL OR pollster_slug = $1)
    AND ($2::text IS NULL OR party_slug = $2)`;

export const SQL_POLLS_PAGE_IDS = `
  SELECT poll_id
  FROM gold.poll_flat
  WHERE ($1::text IS NULL OR pollster_slug = $1)
    AND ($2::text IS NULL OR party_slug = $2)
  GROUP BY poll_id, fieldwork_end, fieldwork_start
  ORDER BY COALESCE(fieldwork_end, fieldwork_start) DESC NULLS LAST, poll_id DESC
  LIMIT $3 OFFSET $4`;

export const SQL_POLL_ROWS_BY_IDS = `
  SELECT poll_id, pollster_id, pollster_slug, pollster_name,
         source, election_type, election_id,
         fieldwork_start, fieldwork_end, sample_size, turnout, revision_id,
         party_id, party_slug, party_name, party_color,
         pct, seats_min, seats_max
  FROM gold.poll_flat
  WHERE poll_id = ANY($1::int[])
  ORDER BY COALESCE(fieldwork_end, fieldwork_start) DESC NULLS LAST,
           poll_id DESC,
           pct DESC NULLS LAST,
           seats_max DESC NULLS LAST,
           seats_min DESC NULLS LAST,
           party_name ASC,
           party_slug ASC`;

export const SQL_POLL_BY_ID = `
  SELECT poll_id, pollster_id, pollster_slug, pollster_name,
         source, election_type, election_id,
         fieldwork_start, fieldwork_end, sample_size, turnout, revision_id,
         party_id, party_slug, party_name, party_color,
         pct, seats_min, seats_max
  FROM gold.poll_flat
  WHERE poll_id = $1
  ORDER BY pct DESC NULLS LAST,
           seats_max DESC NULLS LAST,
           seats_min DESC NULLS LAST,
           party_name ASC,
           party_slug ASC`;

export const SQL_POLL_POLLSTERS = `
  SELECT DISTINCT pollster_slug, pollster_name
  FROM gold.poll_flat
  ORDER BY pollster_name ASC, pollster_slug ASC`;

export const SQL_POLL_PARTIES = `
  SELECT DISTINCT party_slug, party_name, party_color
  FROM gold.poll_flat
  ORDER BY party_name ASC, party_slug ASC`;

export const SQL_POLL_REVISIONS = `
  SELECT DISTINCT revision_id
  FROM gold.poll_flat
  ORDER BY revision_id DESC`;

export const GOLD_SQL: Readonly<Record<string, string>> = Object.freeze({
  latest_election: SQL_LATEST_ELECTION,
  elections: SQL_ELECTIONS,
  election_by_id: SQL_ELECTION_BY_ID,
  national_results: SQL_NATIONAL_RESULTS,
  national_seats: SQL_NATIONAL_SEATS,
  community_results: SQL_COMMUNITY_RESULTS,
  community_seats: SQL_COMMUNITY_SEATS,
  province_results_by_community: SQL_PROVINCE_RESULTS_BY_COMMUNITY,
  province_seats_by_community: SQL_PROVINCE_SEATS_BY_COMMUNITY,
  province_results_by_code: SQL_PROVINCE_RESULTS_BY_CODE,
  province_seats_by_code: SQL_PROVINCE_SEATS_BY_CODE,
  community_turnout: SQL_COMMUNITY_TURNOUT,
  province_turnout: SQL_PROVINCE_TURNOUT,
  polls_count: SQL_POLLS_COUNT,
  polls_page_ids: SQL_POLLS_PAGE_IDS,
  poll_rows_by_ids: SQL_POLL_ROWS_BY_IDS,
  poll_by_id: SQL_POLL_BY_ID,
  poll_pollsters: SQL_POLL_POLLSTERS,
  poll_parties: SQL_POLL_PARTIES,
  poll_revisions: SQL_POLL_REVISIONS,
});

export const DEFAULT_SEAT_METHOD = "dhondt";

export type ElectionSummary = {
  electionId: number;
  electionType: string;
  electionDate: Date;
  electionName: string | null;
  census: number;
  nullVotes: number;
  blankVotes: number;
  candidatureVotes: number;
  validVotes: number;
  voters: number;
  turnoutPct: number | null;
};

// pg returns bigint/numeric as strings and date as Date (see design.md §D2).
type ElectionRow = {
  election_id: number;
  election_type: string;
  election_date: Date | string;
  election_name: string | null;
  census: string | number;
  null_votes: string | number;
  blank_votes: string | number;
  candidature_votes: string | number;
  valid_votes: string | number;
  voters: string | number;
  turnout_pct: string | number | null;
};

type NationalSeatRow = {
  party_id: number;
  seats: string | number;
};

type NationalResultRow = {
  party_id: number;
  party_slug: string;
  party_name: string;
  party_color: string | null;
  votes: string | number;
  pct: string | number | null;
};

function toNumber(value: string | number): number {
  return typeof value === "number" ? value : Number(value);
}

function toNumberOrNull(value: string | number | null): number | null {
  return value === null ? null : toNumber(value);
}

function toDate(value: Date | string): Date {
  return value instanceof Date ? value : new Date(value);
}

function toDateOrNull(value: Date | string | null): Date | null {
  return value === null ? null : toDate(value);
}

export function mapElectionRow(row: ElectionRow): ElectionSummary {
  return {
    electionId: row.election_id,
    electionType: row.election_type,
    electionDate: toDate(row.election_date),
    electionName: row.election_name,
    census: toNumber(row.census),
    nullVotes: toNumber(row.null_votes),
    blankVotes: toNumber(row.blank_votes),
    candidatureVotes: toNumber(row.candidature_votes),
    validVotes: toNumber(row.valid_votes),
    voters: toNumber(row.voters),
    turnoutPct: toNumberOrNull(row.turnout_pct),
  };
}

export async function getElections(): Promise<ElectionSummary[]> {
  const rows = await queryRows<ElectionRow>(SQL_ELECTIONS);
  return rows.map(mapElectionRow);
}

export async function getLatestElection(): Promise<ElectionSummary | null> {
  const rows = await queryRows<ElectionRow>(SQL_LATEST_ELECTION);
  const row = rows[0];
  if (!row) return null;

  return mapElectionRow(row);
}

export async function getElectionById(
  electionId: number,
): Promise<ElectionSummary | null> {
  const rows = await queryRows<ElectionRow>(SQL_ELECTION_BY_ID, [electionId]);
  const row = rows[0];
  return row ? mapElectionRow(row) : null;
}

export async function getNationalSeats(
  electionId: number,
  method: string = DEFAULT_SEAT_METHOD,
): Promise<NationalSeat[]> {
  const rows = await queryRows<NationalSeatRow>(SQL_NATIONAL_SEATS, [
    electionId,
    method,
  ]);
  return rows.map((row) => ({
    partyId: row.party_id,
    seats: toNumber(row.seats),
  }));
}

export async function getNationalResults(
  electionId: number,
): Promise<NationalResult[]> {
  const rows = await queryRows<NationalResultRow>(SQL_NATIONAL_RESULTS, [
    electionId,
  ]);
  return rows.map((row) => ({
    partyId: row.party_id,
    partySlug: row.party_slug,
    partyName: row.party_name,
    partyColor: row.party_color,
    votes: toNumber(row.votes),
    pct: toNumberOrNull(row.pct),
  }));
}

type CommunityResultRow = {
  community_ine_code: string;
  community_name: string;
  party_id: number;
  party_slug: string;
  party_name: string;
  party_color: string | null;
  votes: string | number;
  pct: string | number | null;
};

type CommunitySeatRow = {
  community_ine_code: string;
  party_id: number;
  seats: string | number;
};

export async function getCommunityResults(
  electionId: number,
): Promise<CommunityResult[]> {
  const rows = await queryRows<CommunityResultRow>(SQL_COMMUNITY_RESULTS, [
    electionId,
  ]);
  return rows.map((row) => ({
    communityIneCode: row.community_ine_code,
    communityName: row.community_name,
    partyId: row.party_id,
    partySlug: row.party_slug,
    partyName: row.party_name,
    partyColor: row.party_color,
    votes: toNumber(row.votes),
    pct: toNumberOrNull(row.pct),
  }));
}

export async function getCommunitySeats(
  electionId: number,
  method: string = DEFAULT_SEAT_METHOD,
): Promise<CommunitySeat[]> {
  const validMethod = parseSeatMethod(method);
  const rows = await queryRows<CommunitySeatRow>(SQL_COMMUNITY_SEATS, [
    electionId,
    validMethod,
  ]);
  return rows.map((row) => ({
    communityIneCode: row.community_ine_code,
    partyId: row.party_id,
    seats: toNumber(row.seats),
  }));
}

type ProvinceResultRow = {
  community_ine_code: string;
  community_name: string;
  province_ine_code: string;
  province_name: string;
  party_id: number;
  party_slug: string;
  party_name: string;
  party_color: string | null;
  votes: string | number;
  pct: string | number | null;
};

type ProvinceSeatRow = {
  province_ine_code: string;
  party_id: number;
  seats: string | number;
};

function mapProvinceResultRow(row: ProvinceResultRow): ProvinceResult {
  return {
    communityIneCode: row.community_ine_code,
    communityName: row.community_name,
    provinceIneCode: row.province_ine_code,
    provinceName: row.province_name,
    partyId: row.party_id,
    partySlug: row.party_slug,
    partyName: row.party_name,
    partyColor: row.party_color,
    votes: toNumber(row.votes),
    pct: toNumberOrNull(row.pct),
  };
}

export async function getProvinceResultsByCommunity(
  electionId: number,
  communityIneCode: string,
): Promise<ProvinceResult[]> {
  const validCode = parseCommunityIneCode(communityIneCode);
  const rows = await queryRows<ProvinceResultRow>(
    SQL_PROVINCE_RESULTS_BY_COMMUNITY,
    [electionId, validCode],
  );
  return rows.map(mapProvinceResultRow);
}

export async function getProvinceSeatsByCommunity(
  electionId: number,
  communityIneCode: string,
  method: string = DEFAULT_SEAT_METHOD,
): Promise<ProvinceSeat[]> {
  const validCode = parseCommunityIneCode(communityIneCode);
  const validMethod = parseSeatMethod(method);
  const rows = await queryRows<ProvinceSeatRow>(SQL_PROVINCE_SEATS_BY_COMMUNITY, [
    electionId,
    validMethod,
    validCode,
  ]);
  return rows.map((row) => ({
    provinceIneCode: row.province_ine_code,
    partyId: row.party_id,
    seats: toNumber(row.seats),
  }));
}

export async function getProvinceResultsByCode(
  electionId: number,
  provinceIneCode: string,
): Promise<ProvinceResult[]> {
  const validCode = parseProvinceIneCode(provinceIneCode);
  const rows = await queryRows<ProvinceResultRow>(
    SQL_PROVINCE_RESULTS_BY_CODE,
    [electionId, validCode],
  );
  return rows.map(mapProvinceResultRow);
}

export async function getProvinceSeatsByCode(
  electionId: number,
  provinceIneCode: string,
  method: string = DEFAULT_SEAT_METHOD,
): Promise<ProvinceSeat[]> {
  const validCode = parseProvinceIneCode(provinceIneCode);
  const validMethod = parseSeatMethod(method);
  const rows = await queryRows<ProvinceSeatRow>(SQL_PROVINCE_SEATS_BY_CODE, [
    electionId,
    validMethod,
    validCode,
  ]);
  return rows.map((row) => ({
    provinceIneCode: row.province_ine_code,
    partyId: row.party_id,
    seats: toNumber(row.seats),
  }));
}

type TurnoutRow = {
  census: string | number;
  null_votes: string | number;
  blank_votes: string | number;
  candidature_votes: string | number;
  valid_votes: string | number;
  voters: string | number;
  turnout_pct: string | number | null;
};

export function mapTurnoutRow(row: TurnoutRow): AreaTurnout {
  return {
    census: toNumber(row.census),
    nullVotes: toNumber(row.null_votes),
    blankVotes: toNumber(row.blank_votes),
    candidatureVotes: toNumber(row.candidature_votes),
    validVotes: toNumber(row.valid_votes),
    voters: toNumber(row.voters),
    turnoutPct: toNumberOrNull(row.turnout_pct),
  };
}

export async function getCommunityTurnout(
  electionId: number,
  communityIneCode: string,
): Promise<AreaTurnout | null> {
  const validCode = parseCommunityIneCode(communityIneCode);
  const rows = await queryRows<TurnoutRow>(SQL_COMMUNITY_TURNOUT, [
    electionId,
    validCode,
  ]);
  const row = rows[0];
  return row ? mapTurnoutRow(row) : null;
}

export async function getProvinceTurnout(
  electionId: number,
  provinceIneCode: string,
): Promise<AreaTurnout | null> {
  const validCode = parseProvinceIneCode(provinceIneCode);
  const rows = await queryRows<TurnoutRow>(SQL_PROVINCE_TURNOUT, [
    electionId,
    validCode,
  ]);
  const row = rows[0];
  return row ? mapTurnoutRow(row) : null;
}

export type PollFilterQuery = {
  pollster: string | null;
  party: string | null;
};

export type PollPageQuery = PollFilterQuery & {
  page: number;
  pageSize: number;
};

// pg returns BIGINT/NUMERIC as strings and DATE as a local-midnight Date.
type PollFlatDbRow = {
  poll_id: number;
  pollster_id: number;
  pollster_slug: string;
  pollster_name: string;
  source: string;
  election_type: string;
  election_id: number | null;
  fieldwork_start: Date | string | null;
  fieldwork_end: Date | string | null;
  sample_size: string | number | null;
  turnout: string | number | null;
  revision_id: string | number;
  party_id: number;
  party_slug: string;
  party_name: string;
  party_color: string | null;
  pct: string | number | null;
  seats_min: string | number | null;
  seats_max: string | number | null;
};

export function mapPollFlatRow(row: PollFlatDbRow): PollFlatRow {
  return {
    pollId: row.poll_id,
    pollsterId: row.pollster_id,
    pollsterSlug: row.pollster_slug,
    pollsterName: row.pollster_name,
    source: row.source,
    electionType: row.election_type,
    electionId: row.election_id,
    fieldworkStart: toDateOrNull(row.fieldwork_start),
    fieldworkEnd: toDateOrNull(row.fieldwork_end),
    sampleSize: toNumberOrNull(row.sample_size),
    turnout: toNumberOrNull(row.turnout),
    revisionId: toNumber(row.revision_id),
    partyId: row.party_id,
    partySlug: row.party_slug,
    partyName: row.party_name,
    partyColor: row.party_color,
    pct: toNumberOrNull(row.pct),
    seatsMin: toNumberOrNull(row.seats_min),
    seatsMax: toNumberOrNull(row.seats_max),
  };
}

export async function getPollsCount(
  filters: PollFilterQuery,
): Promise<number> {
  parseOptionalPollSlug(filters.pollster, "pollster");
  parseOptionalPollSlug(filters.party, "party");
  const rows = await queryRows<{ total: string | number }>(SQL_POLLS_COUNT, [
    filters.pollster,
    filters.party,
  ]);
  return rows[0] ? toNumber(rows[0].total) : 0;
}

export async function getPollsPageIds(
  query: PollPageQuery,
): Promise<number[]> {
  parseOptionalPollSlug(query.pollster, "pollster");
  parseOptionalPollSlug(query.party, "party");
  parsePollPage(String(query.page));
  parsePollPageSize(String(query.pageSize));
  const offset = (query.page - 1) * query.pageSize;
  const rows = await queryRows<{ poll_id: number }>(SQL_POLLS_PAGE_IDS, [
    query.pollster,
    query.party,
    query.pageSize,
    offset,
  ]);
  return rows.map((row) => row.poll_id);
}

export async function getPollRowsByIds(
  pollIds: readonly number[],
): Promise<PollFlatRow[]> {
  for (const pollId of pollIds) {
    if (!Number.isSafeInteger(pollId) || pollId <= 0) {
      throw new RangeError(`invalid pollId: ${pollId}`);
    }
  }
  if (pollIds.length === 0) return [];
  const rows = await queryRows<PollFlatDbRow>(SQL_POLL_ROWS_BY_IDS, [
    pollIds,
  ]);
  return rows.map(mapPollFlatRow);
}

export async function getPollRowsById(
  pollId: number,
): Promise<PollFlatRow[]> {
  const validId = parsePollId(String(pollId));
  const rows = await queryRows<PollFlatDbRow>(SQL_POLL_BY_ID, [validId]);
  return rows.map(mapPollFlatRow);
}

export async function getPollPollsters(): Promise<PollsterOptionDto[]> {
  const rows = await queryRows<{
    pollster_slug: string;
    pollster_name: string;
  }>(SQL_POLL_POLLSTERS);
  return rows.map((row) => ({
    pollsterSlug: row.pollster_slug,
    pollsterName: row.pollster_name,
  }));
}

export async function getPollParties(): Promise<PollPartyOptionDto[]> {
  const rows = await queryRows<{
    party_slug: string;
    party_name: string;
    party_color: string | null;
  }>(SQL_POLL_PARTIES);
  return rows.map((row) => ({
    partySlug: row.party_slug,
    partyName: row.party_name,
    partyColor: row.party_color,
  }));
}

export async function getPollRevisions(): Promise<number[]> {
  const rows = await queryRows<{ revision_id: string | number }>(
    SQL_POLL_REVISIONS,
  );
  return rows.map((row) => toNumber(row.revision_id));
}
