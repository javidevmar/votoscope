import { notFound } from "next/navigation";

import {
  getCommunityResults,
  getCommunitySeats,
  getElectionById,
  getNationalResults,
  getNationalSeats,
} from "@/app/api/_lib/gold.ts";
import { parseElectionId } from "@/app/api/_lib/params.ts";
import {
  ElectionScopeView,
  type ElectionScopeViewProps,
} from "@/components/election-scope-view";
import { TerritoryList } from "@/components/territory-list";
import type { TerritoryAreaDto } from "@/lib/dto.ts";
import {
  formatDate,
  formatElectionType,
  formatInteger,
  formatPercent,
} from "@/lib/format.ts";
import { mergeNationalResultsWithSeats } from "@/lib/hemicycle.ts";
import {
  buildCommunityHref,
  buildTurnoutSummaryMetrics,
  groupCommunityStandings,
} from "@/lib/territory.ts";

export const dynamic = "force-dynamic";

type ElectionDetailPageProps = {
  params: Promise<{ id: string }>;
};

function idOrNotFound(raw: string): number {
  try {
    return parseElectionId(raw);
  } catch {
    notFound();
  }
}

export default async function ElectionDetailPage({
  params,
}: ElectionDetailPageProps) {
  const { id } = await params;
  const electionId = idOrNotFound(id);

  const election = await getElectionById(electionId);
  if (!election) notFound();

  const [results, seats, communityResults, communitySeats] = await Promise.all([
    getNationalResults(electionId),
    getNationalSeats(electionId),
    getCommunityResults(electionId),
    getCommunitySeats(electionId),
  ]);
  const standings = mergeNationalResultsWithSeats(results, seats);
  const communityAreas = groupCommunityStandings(
    communityResults,
    communitySeats,
  );
  const summaryMetrics = buildTurnoutSummaryMetrics(election);
  const totalSeats = standings.reduce((total, party) => total + party.seats, 0);

  const header: ElectionScopeViewProps["header"] = {
    backHref: "/elecciones",
    backLabel: "Todas las elecciones",
    title:
      election.electionName ?? formatElectionType(election.electionType),
    subtitle: election.electionName
      ? `${formatElectionType(election.electionType)} · ${formatDate(
          election.electionDate,
        )}`
      : formatDate(election.electionDate),
    badges: [
      { label: `${formatInteger(totalSeats)} escaños` },
      {
        label: `Participación ${formatPercent(election.turnoutPct)}`,
        variant: "outline",
      },
    ],
  };

  const hrefForArea = (area: TerritoryAreaDto): string =>
    buildCommunityHref(electionId, area.code);

  return (
    <div className="space-y-8 tabular-nums">
      <ElectionScopeView
        header={header}
        standings={standings}
        seatChartVariant="circles"
        summaryMetrics={summaryMetrics}
        resultsTitle="Resultados nacionales"
      >
        <TerritoryList
          title="Comunidades autónomas"
          description="Selecciona una comunidad para ver sus provincias."
          areaColumnLabel="Comunidad"
          areas={communityAreas}
          hrefForArea={hrefForArea}
          emptyMessage="Sin desglose territorial para esta elección."
        />
      </ElectionScopeView>
    </div>
  );
}
