import type {
  AreaTurnout,
  CommunityResult,
  CommunitySeat,
  NationalPartyStandingDto,
  ProvinceResult,
  ProvinceSeat,
  TerritoryAreaDto,
} from "./dto.ts";
import {
  computeMajorityThreshold,
  computeTurnoutBreakdown,
  selectTerritorySeatChartMode,
} from "./hemicycle.ts";
import {
  formatElectionType,
  formatInteger,
  formatPercent,
} from "./format.ts";

export type ScopeSummaryMetric = {
  label: string;
  value: string;
  detail?: string;
};

/**
 * Groups community-level results and their aggregated seats into one area per
 * autonomous community, sorted by INE code ascending. Candidatures are ordered
 * by seats DESC, votes DESC, partyName ASC.
 */
export function groupCommunityStandings(
  results: readonly CommunityResult[],
  seatRows: readonly CommunitySeat[],
): TerritoryAreaDto[] {
  const seatsByCommunityParty = new Map<string, number>();
  const seatsByCommunity = new Map<string, number>();
  for (const row of seatRows) {
    const key = `${row.communityIneCode}:${row.partyId}`;
    seatsByCommunityParty.set(key, (seatsByCommunityParty.get(key) ?? 0) + row.seats);
    seatsByCommunity.set(
      row.communityIneCode,
      (seatsByCommunity.get(row.communityIneCode) ?? 0) + row.seats,
    );
  }

  const byCommunity = new Map<string, CommunityResult[]>();
  for (const result of results) {
    const rows = byCommunity.get(result.communityIneCode) ?? [];
    rows.push(result);
    byCommunity.set(result.communityIneCode, rows);
  }

  return [...byCommunity.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([communityIneCode, rows]) => {
      const communityName = rows[0].communityName;
      const totalSeats = seatsByCommunity.get(communityIneCode) ?? 0;
      const standings: NationalPartyStandingDto[] = rows
        .map((row) => ({
          partyId: row.partyId,
          partySlug: row.partySlug,
          partyName: row.partyName,
          partyColor: row.partyColor,
          votes: row.votes,
          pct: row.pct,
          seats: seatsByCommunityParty.get(`${communityIneCode}:${row.partyId}`) ?? 0,
        }))
        .sort(
          (a, b) =>
            b.seats - a.seats ||
            b.votes - a.votes ||
            a.partyName.localeCompare(b.partyName) ||
            a.partyId - b.partyId,
        );

      return {
        level: "community",
        code: communityIneCode,
        name: communityName,
        communityIneCode,
        communityName,
        provinceIneCode: null,
        provinceName: null,
        totalSeats,
        majorityThreshold: computeMajorityThreshold(totalSeats),
        seatChartMode: selectTerritorySeatChartMode(totalSeats),
        results: standings,
      };
    });
}

/**
 * Groups province-level results and their seats into one area per province,
 * sorted by INE code ascending while keeping the community columns.
 */
export function groupProvinceStandings(
  results: readonly ProvinceResult[],
  seatRows: readonly ProvinceSeat[],
): TerritoryAreaDto[] {
  const seatsByProvinceParty = new Map<string, number>();
  const seatsByProvince = new Map<string, number>();
  for (const row of seatRows) {
    const key = `${row.provinceIneCode}:${row.partyId}`;
    seatsByProvinceParty.set(key, (seatsByProvinceParty.get(key) ?? 0) + row.seats);
    seatsByProvince.set(
      row.provinceIneCode,
      (seatsByProvince.get(row.provinceIneCode) ?? 0) + row.seats,
    );
  }

  const byProvince = new Map<string, ProvinceResult[]>();
  for (const result of results) {
    const rows = byProvince.get(result.provinceIneCode) ?? [];
    rows.push(result);
    byProvince.set(result.provinceIneCode, rows);
  }

  return [...byProvince.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([provinceIneCode, rows]) => {
      const { communityIneCode, communityName, provinceName } = rows[0];
      const totalSeats = seatsByProvince.get(provinceIneCode) ?? 0;
      const standings: NationalPartyStandingDto[] = rows
        .map((row) => ({
          partyId: row.partyId,
          partySlug: row.partySlug,
          partyName: row.partyName,
          partyColor: row.partyColor,
          votes: row.votes,
          pct: row.pct,
          seats: seatsByProvinceParty.get(`${provinceIneCode}:${row.partyId}`) ?? 0,
        }))
        .sort(
          (a, b) =>
            b.seats - a.seats ||
            b.votes - a.votes ||
            a.partyName.localeCompare(b.partyName) ||
            a.partyId - b.partyId,
        );

      return {
        level: "province",
        code: provinceIneCode,
        name: provinceName,
        communityIneCode,
        communityName,
        provinceIneCode,
        provinceName,
        totalSeats,
        majorityThreshold: computeMajorityThreshold(totalSeats),
        seatChartMode: selectTerritorySeatChartMode(totalSeats),
        results: standings,
      };
    });
}

/** Finds the area whose INE code matches, or null when absent/empty. */
export function findSelectedArea(
  areas: readonly TerritoryAreaDto[],
  code: string | null,
): TerritoryAreaDto | null {
  if (code === null) return null;
  return areas.find((area) => area.code === code) ?? null;
}

/** Builds the independent community route `/elecciones/[id]/ccaa/[code]`. */
export function buildCommunityHref(
  electionId: number,
  communityIneCode: string,
): string {
  return `/elecciones/${electionId}/ccaa/${communityIneCode}`;
}

/** Builds the independent province route `/elecciones/[id]/provincia/[code]`. */
export function buildProvinceHref(
  electionId: number,
  provinceIneCode: string,
): string {
  return `/elecciones/${electionId}/provincia/${provinceIneCode}`;
}

/** Returns the first ordered standing of an area, or null when it has none. */
export function getLeadingStanding(
  area: TerritoryAreaDto,
): NationalPartyStandingDto | null {
  return area.results[0] ?? null;
}

function electionYear(electionDate: Date | string): number {
  if (electionDate instanceof Date) return electionDate.getFullYear();
  const match = /^(\d{4})/.exec(electionDate);
  return match ? Number(match[1]) : new Date(electionDate).getFullYear();
}

/** Concise breadcrumb label: `electionName ?? "Congreso 2023"`. */
export function formatElectionBreadcrumbLabel(election: {
  electionType: string;
  electionDate: Date | string;
  electionName: string | null;
}): string {
  if (election.electionName) return election.electionName;
  return `${formatElectionType(election.electionType)} ${electionYear(
    election.electionDate,
  )}`;
}

const TURNOUT_METRIC_LABELS = [
  "Censo",
  "Votantes",
  "Participación",
  "Abstención",
  "Votos válidos",
  "Votos a candidaturas",
  "Votos en blanco",
  "Votos nulos",
] as const;

/**
 * The eight turnout/vote metrics of the «Resumen» card, shared by the
 * national, community and province pages. With `null` (no rows in
 * `gold.station_turnout`) the same eight labels keep `"—"` instead of
 * inventing zeros.
 */
export function buildTurnoutSummaryMetrics(
  source: AreaTurnout | null,
): ScopeSummaryMetric[] {
  if (source === null) {
    return TURNOUT_METRIC_LABELS.map((label) => ({ label, value: "—" }));
  }

  const turnout = computeTurnoutBreakdown(source);
  return [
    {
      label: "Censo",
      value: formatInteger(turnout.census),
      detail: "electores",
    },
    { label: "Votantes", value: formatInteger(turnout.voters) },
    {
      label: "Participación",
      value: formatPercent(turnout.turnoutPct),
      detail: "sobre el censo",
    },
    {
      label: "Abstención",
      value: formatPercent(turnout.abstentionPct),
      detail: `${formatInteger(turnout.abstention)} electores`,
    },
    {
      label: "Votos válidos",
      value: formatInteger(turnout.validVotes),
      detail: "contabilizados",
    },
    {
      label: "Votos a candidaturas",
      value: formatInteger(turnout.candidatureVotes),
      detail: "válidos",
    },
    {
      label: "Votos en blanco",
      value: formatInteger(turnout.blankVotes),
      detail: "válidos",
    },
    {
      label: "Votos nulos",
      value: formatInteger(turnout.nullVotes),
      detail: "no válidos",
    },
  ];
}
