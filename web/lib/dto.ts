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
