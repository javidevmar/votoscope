import Link from "next/link";

import {
  getPollParties,
  getPollPollsters,
  getPollRevisions,
  getPollRowsByIds,
  getPollsCount,
  getPollsPageIds,
} from "@/app/api/_lib/gold.ts";
import { parsePollsSearchParams } from "@/app/api/_lib/params.ts";
import { loadPollsData } from "@/app/api/_lib/polls.ts";
import { IndexTable } from "@/components/index-table.tsx";
import { PollsAttribution } from "@/components/polls-attribution.tsx";
import { PollsFilters } from "@/components/polls-filters.tsx";
import { PollsPagination } from "@/components/polls-pagination.tsx";
import { ScopeHeader } from "@/components/scope-header.tsx";
import { Button } from "@/components/ui/button";
import {
  PARTY_FALLBACK_COLOR,
  formatDateRange,
  formatElectionType,
  formatInteger,
  formatPercent,
  formatSeatsRange,
} from "@/lib/format.ts";
import { buildPollHref, buildPollsHref, selectPollHighlightParty } from "@/lib/polls.ts";

export const dynamic = "force-dynamic";

export default async function PollsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const rawSearchParams = await searchParams;
  const parsed = parsePollsSearchParams(rawSearchParams);
  const data = await loadPollsData(
    {
      pollster: parsed.pollster,
      party: parsed.party,
      page: parsed.page,
      pageSize: parsed.pageSize,
    },
    {
      getPollsCount,
      getPollsPageIds,
      getPollRowsByIds,
      getPollPollsters,
      getPollParties,
      getPollRevisions,
    },
  );

  const hasActiveFilters = Boolean(
    data.filters.pollster || data.filters.party,
  );
  const pageOutOfRange =
    data.pagination.totalPages > 0 &&
    data.pagination.page > data.pagination.totalPages;
  const recoveryHref = buildPollsHref({ pollster: null, party: null });

  return (
    <div className="space-y-8">
      <ScopeHeader
        title="Sondeos"
        subtitle="Encuestas electorales agrupadas por sondeo y ordenadas por trabajo de campo."
        badges={[
          {
            label: `${formatInteger(data.pagination.total)} sondeos`,
            variant: "secondary",
          },
        ]}
      />

      <PollsFilters
        pollsters={data.availableFilters.pollsters}
        parties={data.availableFilters.parties}
        pollster={data.filters.pollster}
        party={data.filters.party}
        pageSize={data.pagination.pageSize}
        invalidParams={parsed.invalidParams}
      />

      <IndexTable
        primaryColumnLabel="Sondeo"
        columns={[
          {
            id: "fieldwork",
            label: "Trabajo de campo",
            hideBelow: "sm",
            muted: true,
            nowrap: true,
          },
          {
            id: "sample",
            label: "Muestra",
            hideBelow: "xl",
            align: "right",
          },
          {
            id: "turnout",
            label: "Participación",
            hideBelow: "xl",
            align: "right",
          },
          {
            id: "highlight",
            label: data.filters.party ? "Partido filtrado" : "Primera fuerza",
            align: "right",
          },
        ]}
        rows={data.polls.map((poll) => {
          const highlight = selectPollHighlightParty(
            poll.results,
            data.filters.party,
          );
          const dateRange = formatDateRange(
            poll.fieldworkStart,
            poll.fieldworkEnd,
          );
          const sample =
            poll.sampleSize === null ? "—" : formatInteger(poll.sampleSize);

          return {
            key: poll.pollId,
            href: buildPollHref(poll.pollId),
            ariaLabel: `Sondeo de ${poll.pollsterName}: ${dateRange}`,
            title: poll.pollsterName,
            subtitle: poll.source !== poll.pollsterName ? poll.source : null,
            badge: formatElectionType(poll.electionType),
            mobileMeta:
              poll.sampleSize === null
                ? dateRange
                : `${dateRange} · ${sample}`,
            cells: {
              fieldwork: dateRange,
              sample,
              turnout: formatPercent(poll.turnout),
              highlight: highlight ? (
                <span className="flex flex-col items-end gap-0.5 tabular-nums sm:flex-row sm:items-center sm:justify-end sm:gap-2">
                  <span className="inline-flex max-w-full items-center gap-1.5 sm:gap-2">
                    <span
                      aria-hidden
                      className="size-2 shrink-0 rounded-full"
                      style={{
                        backgroundColor:
                          highlight.partyColor ?? PARTY_FALLBACK_COLOR,
                      }}
                    />
                    <span className="truncate">{highlight.partyName}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground sm:gap-2 sm:text-sm">
                    <span>{formatPercent(highlight.pct)}</span>
                    <span aria-hidden className="sm:hidden">
                      ·
                    </span>
                    <span>
                      {formatSeatsRange(
                        highlight.seatsMin,
                        highlight.seatsMax,
                      )}
                    </span>
                  </span>
                </span>
              ) : (
                "—"
              ),
            },
          };
        })}
        emptyDescription="No hay sondeos que coincidan con los filtros o la página solicitada."
        emptyAction={
          hasActiveFilters || pageOutOfRange ? (
            <Button asChild variant="outline" size="sm">
              <Link href={recoveryHref}>Ver todos los sondeos</Link>
            </Button>
          ) : undefined
        }
      />

      <PollsPagination
        pagination={data.pagination}
        pollster={data.filters.pollster}
        party={data.filters.party}
      />
      <PollsAttribution />
    </div>
  );
}
