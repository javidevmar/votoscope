import { notFound } from "next/navigation";

import * as gold from "@/app/api/_lib/gold.ts";
import {
  parseCommunityIneCode,
  parseElectionId,
} from "@/app/api/_lib/params.ts";
import {
  ElectionScopeView,
  type ElectionScopeViewProps,
} from "@/components/election-scope-view";
import { TerritoryList } from "@/components/territory-list";
import type { TerritoryAreaDto } from "@/lib/dto.ts";
import { formatInteger, formatPercent } from "@/lib/format.ts";
import {
  buildProvinceHref,
  buildTurnoutSummaryMetrics,
  findSelectedArea,
  formatElectionBreadcrumbLabel,
  groupCommunityStandings,
  groupProvinceStandings,
} from "@/lib/territory.ts";

export const dynamic = "force-dynamic";

type CommunityPageProps = {
  params: Promise<{ id: string; code: string }>;
};

function electionIdOrNotFound(raw: string): number {
  try {
    return parseElectionId(raw);
  } catch {
    notFound();
  }
}

function communityCodeOrNotFound(raw: string): string {
  try {
    return parseCommunityIneCode(raw);
  } catch {
    notFound();
  }
}

export default async function CommunityPage({ params }: CommunityPageProps) {
  const { id, code } = await params;
  const electionId = electionIdOrNotFound(id);
  const communityCode = communityCodeOrNotFound(code);

  const election = await gold.getElectionById(electionId);
  if (!election) notFound();

  const [
    communityResults,
    communitySeats,
    communityTurnout,
    provinceResults,
    provinceSeats,
  ] = await Promise.all([
    gold.getCommunityResults(electionId),
    gold.getCommunitySeats(electionId),
    gold.getCommunityTurnout(electionId, communityCode),
    gold.getProvinceResultsByCommunity(electionId, communityCode),
    gold.getProvinceSeatsByCommunity(electionId, communityCode),
  ]);

  const communityArea = findSelectedArea(
    groupCommunityStandings(communityResults, communitySeats),
    communityCode,
  );
  if (!communityArea) notFound();

  const provinceAreas = groupProvinceStandings(provinceResults, provinceSeats);
  const electionLabel = formatElectionBreadcrumbLabel(election);

  const header: ElectionScopeViewProps["header"] = {
    breadcrumbs: [
      { label: "Elecciones", href: "/elecciones" },
      { label: electionLabel, href: `/elecciones/${electionId}` },
      { label: communityArea.name },
    ],
    title: communityArea.name,
    subtitle: `${electionLabel} · ${formatInteger(communityArea.totalSeats)} escaños`,
    badges: [
      { label: `${formatInteger(communityArea.totalSeats)} escaños` },
      {
        label: `Participación ${formatPercent(communityTurnout?.turnoutPct ?? null)}`,
        variant: "outline",
      },
      {
        label: `${formatInteger(provinceAreas.length)} provincias`,
        variant: "outline",
      },
    ],
  };

  const summaryMetrics = buildTurnoutSummaryMetrics(communityTurnout);

  const hrefForArea = (area: TerritoryAreaDto): string =>
    buildProvinceHref(electionId, area.code);

  return (
    <div className="space-y-8 tabular-nums">
      <ElectionScopeView
        header={header}
        standings={communityArea.results}
        seatChartVariant="donut"
        summaryMetrics={summaryMetrics}
        resultsTitle={`Resultados de ${communityArea.name}`}
      >
        <TerritoryList
          title={`Provincias de ${communityArea.name}`}
          description="Selecciona una provincia para ver su ficha."
          areaColumnLabel="Provincia"
          areas={provinceAreas}
          hrefForArea={hrefForArea}
          emptyMessage="Sin desglose provincial para esta comunidad."
        />
      </ElectionScopeView>
    </div>
  );
}
