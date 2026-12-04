/**
 * Shared DTOs and row shapes used by the BFF (`app/api/`) and the
 * presentation layer. They live in `lib/` so the dependency never points
 * from `lib/` to `app/api/`.
 */

export type ElectionSummaryDto = {
  electionId: number;
  electionType: string;
  electionDate: string;
  electionName: string | null;
  census: number;
  nullVotes: number;
  blankVotes: number;
  candidatureVotes: number;
  validVotes: number;
  voters: number;
  turnoutPct: number | null;
};

export type NationalPartyStandingDto = {
  partyId: number;
  partySlug: string;
  partyName: string;
  partyColor: string | null;
  votes: number;
  pct: number | null;
  seats: number;
};

export type NationalResult = {
  partyId: number;
  partySlug: string;
  partyName: string;
  partyColor: string | null;
  votes: number;
  pct: number | null;
};

export type NationalSeat = {
  partyId: number;
  seats: number;
};

export type SeatChartMode = "empty" | "half-donut" | "donut" | "circles";

export type AreaTurnout = {
  census: number;
  nullVotes: number;
  blankVotes: number;
  candidatureVotes: number;
  validVotes: number;
  voters: number;
  turnoutPct: number | null;
};

export type TerritoryLevel = "community" | "province";

export type CommunityResult = NationalResult & {
  communityIneCode: string;
  communityName: string;
};

export type CommunitySeat = NationalSeat & {
  communityIneCode: string;
};

export type ProvinceResult = NationalResult & {
  communityIneCode: string;
  communityName: string;
  provinceIneCode: string;
  provinceName: string;
};

export type ProvinceSeat = NationalSeat & {
  provinceIneCode: string;
};

export type TerritoryAreaDto = {
  level: TerritoryLevel;
  code: string;
  name: string;
  communityIneCode: string;
  communityName: string;
  provinceIneCode: string | null;
  provinceName: string | null;
  totalSeats: number;
  majorityThreshold: number | null;
  seatChartMode: SeatChartMode;
  results: NationalPartyStandingDto[];
};

export type ElectionTerritoryResponse = {
  electionId: number;
  level: TerritoryLevel;
  method: string;
  communityIneCode: string | null;
  provinceIneCode: string | null;
  areas: TerritoryAreaDto[];
};
