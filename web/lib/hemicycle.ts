import { PARTY_FALLBACK_COLOR } from "./format.ts";
import type {
  NationalPartyStandingDto,
  NationalResult,
  NationalSeat,
} from "./dto.ts";

export const HEMICYCLE_DOT_THRESHOLD = 25;

export const HEMICYCLE_VIEWBOX = Object.freeze({
  width: 520,
  height: 280,
  cx: 260,
  cy: 260,
});

export type SeatChartMode = "empty" | "half-donut" | "circles";

export type HemicycleDot = {
  cx: number;
  cy: number;
  r: number;
  partyId: number;
  partySlug: string;
  partyName: string;
  color: string;
};

export type HemicycleLayout = {
  mode: SeatChartMode;
  totalSeats: number;
  majorityThreshold: number | null;
  dots: HemicycleDot[];
};

export type TurnoutBreakdownDto = {
  census: number;
  voters: number;
  abstention: number;
  turnoutPct: number | null;
  abstentionPct: number | null;
  validVotes: number;
  candidatureVotes: number;
  blankVotes: number;
  nullVotes: number;
};

/** Stitch geometry for the 350-seat Congress hemicycle. */
const STITCH_RADII = [115, 132, 149, 166, 183, 200, 217, 234];
const STITCH_COUNTS = [28, 33, 38, 43, 47, 51, 54, 56];
const DOT_RADIUS = 5.2;

export function selectSeatChartMode(totalSeats: number): SeatChartMode {
  if (totalSeats <= 0) return "empty";
  return totalSeats < HEMICYCLE_DOT_THRESHOLD ? "half-donut" : "circles";
}

export function computeMajorityThreshold(totalSeats: number): number | null {
  if (totalSeats <= 0) return null;
  return Math.floor(totalSeats / 2) + 1;
}

/**
 * Radial angle (radians, pi = left, 0 = right) of the dashed absolute-majority
 * guide: halfway between the majority-th seat and the next one, so the seats on
 * its left reach `computeMajorityThreshold(totalSeats)`. Null when there are no
 * seats or no seat on the other side of the boundary.
 */
export function computeMajorityGuide(totalSeats: number): number | null {
  const threshold = computeMajorityThreshold(totalSeats);
  if (threshold === null) return null;
  const { radii, counts } = rowPlan(totalSeats);
  const slots = layoutSlots(radii, counts);
  const lastMajority = slots[threshold - 1];
  const firstBeyond = slots[threshold];
  if (!lastMajority || !firstBeyond) return null;
  return (lastMajority.angle + firstBeyond.angle) / 2;
}

/**
 * Concentric rows for any seat count >= 25: the exact Stitch radii/counts for
 * the 350-seat Congress and proportional rows (largest remainder) otherwise.
 */
function rowPlan(totalSeats: number): { radii: number[]; counts: number[] } {
  if (totalSeats === 350) {
    return { radii: [...STITCH_RADII], counts: [...STITCH_COUNTS] };
  }

  const rowTotal = Math.min(8, Math.max(2, Math.ceil(totalSeats / 50)));
  const radii = Array.from(
    { length: rowTotal },
    (_, index) => 115 + ((234 - 115) * index) / (rowTotal - 1),
  );
  const radiusSum = radii.reduce((sum, radius) => sum + radius, 0);
  const exact = radii.map((radius) => (totalSeats * radius) / radiusSum);
  const counts = exact.map((value) => Math.floor(value));
  const byFraction = exact
    .map((value, index) => ({ index, fraction: value - Math.floor(value) }))
    .sort((a, b) => b.fraction - a.fraction);

  let remaining = totalSeats - counts.reduce((sum, value) => sum + value, 0);
  for (let index = 0; remaining > 0; index += 1, remaining -= 1) {
    counts[byFraction[index].index] += 1;
  }
  return { radii, counts };
}

type Slot = { cx: number; cy: number; angle: number; radius: number };

/** Semicircle from pi to 0, ordered left to right (angle descending). */
function layoutSlots(radii: readonly number[], counts: readonly number[]): Slot[] {
  const slots: Slot[] = [];
  radii.forEach((radius, row) => {
    const count = counts[row];
    for (let index = 0; index < count; index += 1) {
      const angle =
        count === 1 ? Math.PI / 2 : Math.PI - (index / (count - 1)) * Math.PI;
      slots.push({
        cx: HEMICYCLE_VIEWBOX.cx + radius * Math.cos(angle),
        cy: HEMICYCLE_VIEWBOX.cy - radius * Math.sin(angle),
        angle,
        radius,
      });
    }
  });
  return slots.sort((a, b) => b.angle - a.angle || a.radius - b.radius);
}

export function buildHemicycleDots(
  parties: readonly NationalPartyStandingDto[],
): HemicycleLayout {
  const totalSeats = parties.reduce(
    (sum, party) => sum + Math.max(0, party.seats),
    0,
  );
  const mode = selectSeatChartMode(totalSeats);
  const majorityThreshold = computeMajorityThreshold(totalSeats);
  if (mode !== "circles") {
    return { mode, totalSeats, majorityThreshold, dots: [] };
  }

  const { radii, counts } = rowPlan(totalSeats);
  const slots = layoutSlots(radii, counts);
  const dots: HemicycleDot[] = [];
  let cursor = 0;

  for (const party of parties) {
    for (let seat = 0; seat < party.seats; seat += 1) {
      const slot = slots[cursor];
      cursor += 1;
      if (!slot) break;
      dots.push({
        cx: slot.cx,
        cy: slot.cy,
        r: DOT_RADIUS,
        partyId: party.partyId,
        partySlug: party.partySlug,
        partyName: party.partyName,
        color: party.partyColor ?? PARTY_FALLBACK_COLOR,
      });
    }
  }

  return { mode, totalSeats, majorityThreshold, dots };
}

export function mergeNationalResultsWithSeats(
  results: readonly NationalResult[],
  seatRows: readonly NationalSeat[],
): NationalPartyStandingDto[] {
  const seatsByParty = new Map(
    seatRows.map((row) => [row.partyId, row.seats] as const),
  );
  return results
    .map((result) => ({
      ...result,
      seats: seatsByParty.get(result.partyId) ?? 0,
    }))
    .sort(
      (a, b) =>
        b.seats - a.seats ||
        b.votes - a.votes ||
        a.partyName.localeCompare(b.partyName) ||
        a.partyId - b.partyId,
    );
}

/**
 * Bar-chart candidatures: only those strictly above `minPct` of the national
 * vote (null `pct` excluded), regardless of seats, ordered by votes descending.
 */
export function selectNationalBarParties(
  standings: readonly NationalPartyStandingDto[],
  minPct = 3,
): NationalPartyStandingDto[] {
  return standings
    .filter((entry) => entry.pct !== null && entry.pct > minPct)
    .sort(
      (a, b) =>
        b.votes - a.votes ||
        a.partyName.localeCompare(b.partyName) ||
        a.partyId - b.partyId,
    );
}

/**
 * Splits merged standings into the seat-holding candidatures (always visible)
 * and the rest (grouped behind an accessible disclosure), preserving order.
 */
export function splitSeatlessParties(
  standings: readonly NationalPartyStandingDto[],
): { withSeats: NationalPartyStandingDto[]; seatless: NationalPartyStandingDto[] } {
  return {
    withSeats: standings.filter((entry) => entry.seats > 0),
    seatless: standings.filter((entry) => entry.seats === 0),
  };
}

/**
 * Upper bound (%) for the vote bar X axis and table mini-bars: 50 by default
 * when no percentages exist or the maximum is <= 50, otherwise rounded up in
 * steps of 10 (51 -> 60, 62 -> 70, 100 -> 100).
 */
export function computeVoteBarDomainMax(
  standings: readonly NationalPartyStandingDto[],
): number {
  let maxPct: number | null = null;
  for (const entry of standings) {
    if (entry.pct === null || !Number.isFinite(entry.pct)) continue;
    if (maxPct === null || entry.pct > maxPct) {
      maxPct = entry.pct;
    }
  }
  if (maxPct === null || maxPct <= 50) return 50;
  return Math.ceil(maxPct / 10) * 10;
}

/**
 * Width percentage (0..100) for a bar scaled against `domainMax`. Returns 0 when
 * `pct` is null/non-positive or `domainMax` is non-positive.
 */
export function computeVoteBarWidthPct(
  pct: number | null,
  domainMax: number,
): number {
  if (
    pct === null ||
    !Number.isFinite(pct) ||
    pct <= 0 ||
    !Number.isFinite(domainMax) ||
    domainMax <= 0
  ) {
    return 0;
  }
  return Math.min(100, (pct / domainMax) * 100);
}

export function computeTurnoutBreakdown(summary: {
  census: number;
  voters: number;
  turnoutPct: number | null;
  validVotes: number;
  candidatureVotes: number;
  blankVotes: number;
  nullVotes: number;
}): TurnoutBreakdownDto {
  return {
    census: summary.census,
    voters: summary.voters,
    abstention: Math.max(0, summary.census - summary.voters),
    turnoutPct: summary.turnoutPct,
    abstentionPct:
      summary.turnoutPct === null
        ? null
        : Number((100 - summary.turnoutPct).toFixed(2)),
    validVotes: summary.validVotes,
    candidatureVotes: summary.candidatureVotes,
    blankVotes: summary.blankVotes,
    nullVotes: summary.nullVotes,
  };
}
