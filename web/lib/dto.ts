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

export type ScopeSummaryMetric = {
  label: string;
  value: string;
  detail?: string;
};

/**
 * Standing shared by `SeatChart`, `ResultsTable` and `ElectionScopeView`.
 * `NationalPartyStandingDto` satisfies it structurally; in polls `votes` is
 * null and `seatsDisplay` preserves the published min–max range.
 */
export type ScopePartyStandingDto = {
  partyId: number;
  partySlug: string;
  partyName: string;
  partyColor: string | null;
  votes?: number | null;
  pct: number | null;
  seats: number;
  seatsDisplay?: string;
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

export type PollFlatRow = {
  pollId: number;
  pollsterId: number;
  pollsterSlug: string;
  pollsterName: string;
  source: string;
  electionType: string;
  electionId: number | null;
  fieldworkStart: Date | string | null;
  fieldworkEnd: Date | string | null;
  sampleSize: number | null;
  turnout: number | null;
  revisionId: number;
  partyId: number;
  partySlug: string;
  partyName: string;
  partyColor: string | null;
  pct: number | null;
  seatsMin: number | null;
  seatsMax: number | null;
};

export type PollPartyResultDto = {
  partyId: number;
  partySlug: string;
  partyName: string;
  partyColor: string | null;
  pct: number | null;
  seatsMin: number | null;
  seatsMax: number | null;
};

export type PollDto = {
  pollId: number;
  pollsterId: number;
  pollsterSlug: string;
  pollsterName: string;
  source: string;
  electionType: string;
  electionId: number | null;
  fieldworkStart: string | null;
  fieldworkEnd: string | null;
  pollDate: string | null;
  sampleSize: number | null;
  turnout: number | null;
  revisionId: number;
  revisionUrl: string;
  results: PollPartyResultDto[];
};

export type PollsterOptionDto = {
  pollsterSlug: string;
  pollsterName: string;
};

export type PollPartyOptionDto = {
  partySlug: string;
  partyName: string;
  partyColor: string | null;
};

export type PollAttributionRevisionDto = {
  revisionId: number;
  url: string;
};

export type PollAttributionDto = {
  license: string;
  licenseUrl: string;
  wikipediaPage: string;
  wikipediaUrl: string;
  revisions: PollAttributionRevisionDto[];
};

export type PollsPaginationDto = {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  hasPrevious: boolean;
  hasNext: boolean;
};

export type PollsListResponse = {
  polls: PollDto[];
  pagination: PollsPaginationDto;
  filters: {
    pollster: string | null;
    party: string | null;
  };
  availableFilters: {
    pollsters: PollsterOptionDto[];
    parties: PollPartyOptionDto[];
  };
  attribution: PollAttributionDto;
};

export type PollSeatChartSummaryDto = {
  totalSeats: number;
  majorityThreshold: number | null;
  seatChartMode: SeatChartMode;
  hasRanges: boolean;
  standings: ScopePartyStandingDto[];
};

export type PollDetailResponse = {
  poll: PollDto;
  seatChart: {
    totalSeats: number;
    majorityThreshold: number | null;
    seatChartMode: SeatChartMode;
    hasRanges: boolean;
    seats: ScopePartyStandingDto[];
  };
  attribution: PollAttributionDto;
};
