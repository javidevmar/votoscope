import type {
  AreaTurnout,
  CommunityResult,
  CommunitySeat,
  NationalResult,
  NationalSeat,
  ProvinceResult,
  ProvinceSeat,
} from "../../../lib/dto.ts";
import { queryRows } from "./db.ts";
import {
  parseCommunityIneCode,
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
