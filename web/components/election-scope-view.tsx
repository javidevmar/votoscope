import type { NationalPartyStandingDto } from "@/lib/dto.ts";
import { ResultsTable } from "@/components/results-table";
import { ScopeHeader, type ScopeHeaderProps } from "@/components/scope-header";
import { ScopeSummaryCard } from "@/components/scope-summary-card";
import { SeatChart, type SeatChartVariant } from "@/components/seat-chart";
import type { ScopeSummaryMetric } from "@/lib/territory.ts";

export type ElectionScopeViewProps = {
  header: ScopeHeaderProps;
  standings: readonly NationalPartyStandingDto[];
  seatChartVariant: SeatChartVariant;
  seatChartTitle?: string;
  seatChartEmptyMessage?: string;
  summaryTitle?: string;
  summaryMetrics: readonly ScopeSummaryMetric[];
  resultsTitle: string;
  resultsEmptyMessage?: string;
  children?: React.ReactNode;
};

/**
 * Shared scope layout for the national, community and province pages:
 * header, 8/4 chart-summary row, full-width results and the optional
 * territorial list below.
 */
export function ElectionScopeView({
  header,
  standings,
  seatChartVariant,
  seatChartTitle,
  seatChartEmptyMessage,
  summaryTitle,
  summaryMetrics,
  resultsTitle,
  resultsEmptyMessage,
  children,
}: ElectionScopeViewProps) {
  return (
    <div className="space-y-8">
      <ScopeHeader {...header} />

      <section className="grid gap-4 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-8">
          <SeatChart
            standings={standings}
            variant={seatChartVariant}
            title={seatChartTitle}
            emptyMessage={seatChartEmptyMessage}
          />
        </div>
        <div className="min-w-0 h-full lg:col-span-4">
          <ScopeSummaryCard title={summaryTitle} metrics={summaryMetrics} />
        </div>
      </section>

      <section className="space-y-4" aria-labelledby="scope-results-title">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2
            id="scope-results-title"
            className="text-xl font-semibold tracking-tight"
          >
            {resultsTitle}
          </h2>
        </div>
        {/* Results span the full width below the chart and summary row. */}
        <ResultsTable
          standings={standings}
          emptyMessage={resultsEmptyMessage}
        />
      </section>

      {children}
    </div>
  );
}
