import { notFound } from "next/navigation";

import { getPollRowsById } from "@/app/api/_lib/gold.ts";
import { parsePollId } from "@/app/api/_lib/params.ts";
import { loadPollDetail } from "@/app/api/_lib/polls.ts";
import {
  ElectionScopeView,
  type ElectionScopeViewProps,
} from "@/components/election-scope-view";
import { PollsAttribution } from "@/components/polls-attribution";
import {
  formatDateRange,
  formatElectionType,
  formatInteger,
} from "@/lib/format.ts";
import {
  buildPollSeatChartSummary,
  buildPollSummaryMetrics,
  formatPollBreadcrumbLabel,
  formatPollSeatChartDescription,
} from "@/lib/polls.ts";

export const dynamic = "force-dynamic";

type PollDetailPageProps = {
  params: Promise<{ id: string }>;
};

function idOrNotFound(raw: string): number {
  try {
    return parsePollId(raw);
  } catch {
    notFound();
  }
}

export default async function PollDetailPage({ params }: PollDetailPageProps) {
  const { id } = await params;
  const pollId = idOrNotFound(id);

  const detail = await loadPollDetail(pollId, { getPollRowsById });
  if (!detail) notFound();

  const { poll } = detail;
  const seatSummary = buildPollSeatChartSummary(poll.results, poll.electionType);
  const summaryMetrics = buildPollSummaryMetrics(
    poll,
    seatSummary.totalSeats,
    seatSummary.hasRanges,
  );
  const backHref = "/sondeos";

  const header: ElectionScopeViewProps["header"] = {
    backHref,
    backLabel: "Todos los sondeos",
    breadcrumbs: [
      { label: "Sondeos", href: "/sondeos" },
      { label: formatPollBreadcrumbLabel(poll) },
    ],
    title: poll.pollsterName,
    subtitle: `${formatElectionType(poll.electionType)} · ${poll.source}`,
    badges: [
      {
        label: formatDateRange(poll.fieldworkStart, poll.fieldworkEnd),
        variant: "outline",
      },
      {
        label: `${formatInteger(seatSummary.totalSeats)} escaños est.`,
        variant: "secondary",
      },
    ],
  };

  return (
    <div className="space-y-8 tabular-nums">
      <ElectionScopeView
        header={header}
        standings={seatSummary.standings}
        seatChartVariant="circles"
        seatChartTitle="Hemiciclo estimado"
        seatChartDescription={formatPollSeatChartDescription(seatSummary)}
        seatChartMajorityThreshold={seatSummary.majorityThreshold}
        seatChartEmptyMessage="Este sondeo no incluye proyección de escaños."
        summaryTitle="Resumen del sondeo"
        summaryMetrics={summaryMetrics}
        resultsTitle="Resultados del sondeo"
        resultsShowVotes={false}
        resultsSeatsColumnLabel="Escaños est."
        resultsCollapseSeatless={false}
      >
        <PollsAttribution source={poll.source} />
      </ElectionScopeView>
    </div>
  );
}
