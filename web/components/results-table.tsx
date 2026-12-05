import type { ScopePartyStandingDto } from "@/lib/dto.ts";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  PARTY_FALLBACK_COLOR,
  formatInteger,
  formatPercent,
} from "@/lib/format.ts";
import {
  computeVoteBarDomainMax,
  computeVoteBarWidthPct,
  splitSeatlessParties,
} from "@/lib/hemicycle.ts";

export type ResultsTableProps = {
  standings: readonly ScopePartyStandingDto[];
  emptyMessage?: string;
  showVotes?: boolean;
  seatsColumnLabel?: string;
  collapseSeatless?: boolean;
};

function ResultsColGroup({ showVotes }: { showVotes: boolean }) {
  return (
    <colgroup>
      <col />
      <col className="w-20 sm:w-22 md:w-24 xl:w-36" />
      {showVotes ? (
        <col className="hidden sm:table-column sm:w-28 md:w-32 xl:w-44" />
      ) : null}
      <col className="w-26 sm:w-56 xl:w-72" />
    </colgroup>
  );
}

function PartyRow({
  party,
  domainMax,
  showVotes,
}: {
  party: ScopePartyStandingDto;
  domainMax: number;
  showVotes: boolean;
}) {
  const color = party.partyColor ?? PARTY_FALLBACK_COLOR;

  return (
    <TableRow>
      <TableCell className="min-w-0">
        <span className="flex min-w-0 items-center gap-3">
          <span
            aria-hidden
            className="size-2.5 shrink-0 rounded-full"
            style={{ backgroundColor: color }}
          />
          <span
            className="overflow-hidden font-medium text-ellipsis whitespace-nowrap"
            title={party.partyName}
          >
            {party.partyName}
          </span>
        </span>
      </TableCell>
      <TableCell className="text-right tabular-nums">
        {party.seatsDisplay ??
          (party.seats > 0 ? formatInteger(party.seats) : "—")}
      </TableCell>
      {showVotes ? (
        <TableCell className="hidden text-right tabular-nums sm:table-cell">
          {party.votes == null ? "—" : formatInteger(party.votes)}
        </TableCell>
      ) : null}
      <TableCell className="text-right tabular-nums">
        <span className="flex items-center justify-end gap-3">
          <span className="hidden h-1.5 w-24 shrink-0 overflow-hidden rounded-full bg-surface-container sm:block">
            <span
              className="block h-full rounded-full"
              style={{
                width: `${computeVoteBarWidthPct(party.pct, domainMax)}%`,
                backgroundColor: color,
              }}
            />
          </span>
          <span className="shrink-0 text-right tabular-nums sm:w-18">
            {formatPercent(party.pct)}
          </span>
        </span>
      </TableCell>
    </TableRow>
  );
}

/** Shared shadcn results table with scoped headers and adaptive 0-50% bars. */
export function ResultsTable({
  standings,
  emptyMessage = "Sin resultados disponibles para esta elección.",
  showVotes = true,
  seatsColumnLabel = "Escaños",
  collapseSeatless = true,
}: ResultsTableProps) {
  if (standings.length === 0) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-muted-foreground">
          {emptyMessage}
        </CardContent>
      </Card>
    );
  }

  const domainMax = computeVoteBarDomainMax(standings);
  const { withSeats, seatless } = splitSeatlessParties(standings);

  return (
    <Card className="overflow-hidden py-0">
      <CardContent className="px-0">
        <Table className="table-fixed">
          <ResultsColGroup showVotes={showVotes} />
          <TableHeader>
            <TableRow>
              <TableHead scope="col">Candidatura</TableHead>
              <TableHead scope="col" className="text-right">
                {seatsColumnLabel}
              </TableHead>
              {showVotes ? (
                <TableHead scope="col" className="hidden text-right sm:table-cell">
                  Votos
                </TableHead>
              ) : null}
              <TableHead scope="col" className="text-right">
                %
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {!collapseSeatless || withSeats.length === 0
              ? standings.map((party) => (
                  <PartyRow
                    key={party.partyId}
                    party={party}
                    domainMax={domainMax}
                    showVotes={showVotes}
                  />
                ))
              : withSeats.map((party) => (
                  <PartyRow
                    key={party.partyId}
                    party={party}
                    domainMax={domainMax}
                    showVotes={showVotes}
                  />
                ))}
          </TableBody>
        </Table>
        {collapseSeatless && withSeats.length > 0 && seatless.length > 0 ? (
          <details className="border-t border-border">
            <summary className="cursor-pointer px-6 py-3.5 text-sm font-medium text-muted-foreground hover:text-foreground">
              Otras candidaturas ({seatless.length})
            </summary>
            <Table className="table-fixed">
              <ResultsColGroup showVotes={showVotes} />
              <TableBody>
                {seatless.map((party) => (
                  <PartyRow
                    key={party.partyId}
                    party={party}
                    domainMax={domainMax}
                    showVotes={showVotes}
                  />
                ))}
              </TableBody>
            </Table>
          </details>
        ) : null}
      </CardContent>
    </Card>
  );
}
