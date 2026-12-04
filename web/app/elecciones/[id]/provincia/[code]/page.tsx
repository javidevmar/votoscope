import { notFound } from "next/navigation";

import * as gold from "@/app/api/_lib/gold.ts";
import { parseElectionId, parseProvinceIneCode } from "@/app/api/_lib/params.ts";
import {
  ElectionScopeView,
  type ElectionScopeViewProps,
} from "@/components/election-scope-view";
import { formatInteger, formatPercent } from "@/lib/format.ts";
import {
  buildCommunityHref,
  buildTurnoutSummaryMetrics,
  findSelectedArea,
  formatElectionBreadcrumbLabel,
  groupProvinceStandings,
} from "@/lib/territory.ts";

export const dynamic = "force-dynamic";

type ProvincePageProps = {
  params: Promise<{ id: string; code: string }>;
};

function electionIdOrNotFound(raw: string): number {
  try {
    return parseElectionId(raw);
  } catch {
    notFound();
  }
}

function provinceCodeOrNotFound(raw: string): string {
  try {
    return parseProvinceIneCode(raw);
  } catch {
    notFound();
  }
}

export default async function ProvincePage({ params }: ProvincePageProps) {
  const { id, code } = await params;
  const electionId = electionIdOrNotFound(id);
  const provinceCode = provinceCodeOrNotFound(code);

  const election = await gold.getElectionById(electionId);
  if (!election) notFound();

  const [provinceResults, provinceSeats, provinceTurnout] = await Promise.all([
    gold.getProvinceResultsByCode(electionId, provinceCode),
    gold.getProvinceSeatsByCode(electionId, provinceCode),
    gold.getProvinceTurnout(electionId, provinceCode),
  ]);

  const provinceArea = findSelectedArea(
    groupProvinceStandings(provinceResults, provinceSeats),
    provinceCode,
  );
  if (!provinceArea) notFound();

  const communityHref = buildCommunityHref(
    electionId,
    provinceArea.communityIneCode,
  );
  const electionLabel = formatElectionBreadcrumbLabel(election);

  const header: ElectionScopeViewProps["header"] = {
    backHref: communityHref,
    backLabel: `Volver a ${provinceArea.communityName}`,
    breadcrumbs: [
      { label: "Elecciones", href: "/elecciones" },
      { label: electionLabel, href: `/elecciones/${electionId}` },
      { label: provinceArea.communityName, href: communityHref },
      { label: provinceArea.name },
    ],
    title: provinceArea.name,
    subtitle: `${provinceArea.communityName} · ${formatInteger(provinceArea.totalSeats)} escaños`,
    badges: [
      { label: `${formatInteger(provinceArea.totalSeats)} escaños` },
      {
        label: `Participación ${formatPercent(provinceTurnout?.turnoutPct ?? null)}`,
        variant: "outline",
      },
      { label: `Código INE ${provinceArea.code}`, variant: "outline" },
    ],
  };

  const summaryMetrics = buildTurnoutSummaryMetrics(provinceTurnout);

  return (
    <div className="space-y-8 tabular-nums">
      <ElectionScopeView
        header={header}
        standings={provinceArea.results}
        seatChartVariant="donut"
        summaryMetrics={summaryMetrics}
        resultsTitle={`Resultados de ${provinceArea.name}`}
      />
    </div>
  );
}
