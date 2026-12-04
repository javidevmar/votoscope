import type { NationalPartyStandingDto } from "@/lib/dto.ts";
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
  standings: readonly NationalPartyStandingDto[];
  emptyMessage?: string;
};

function ResultsColGroup() {
  return (
    <colgroup>
      <col />
      <col className="w-20 sm:w-22 md:w-24 xl:w-36" />
      <col className="hidden sm:table-column sm:w-28 md:w-32 xl:w-44" />
      <col className="w-26 sm:w-56 xl:w-72" />
    </colgroup>
  );
}

function PartyRow({
  party,
  domainMax,
}: {
  party: NationalPartyStandingDto;
  domainMax: number;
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
        {party.seats > 0 ? formatInteger(party.seats) : "—"}
      </TableCell>
      <TableCell className="hidden text-right tabular-nums sm:table-cell">
        {formatInteger(party.votes)}
      </TableCell>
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
          <ResultsColGroup />
          <TableHeader>
            <TableRow>
              <TableHead scope="col">Candidatura</TableHead>
              <TableHead scope="col" className="text-right">
                Escaños
              </TableHead>
              <TableHead scope="col" className="hidden text-right sm:table-cell">
                Votos
              </TableHead>
              <TableHead scope="col" className="text-right">
                %
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {withSeats.map((party) => (
              <PartyRow
                key={party.partyId}
                party={party}
                domainMax={domainMax}
              />
            ))}
          </TableBody>
        </Table>
        {seatless.length > 0 ? (
          <details className="border-t border-border">
            <summary className="cursor-pointer px-6 py-3.5 text-sm font-medium text-muted-foreground hover:text-foreground">
              Otras candidaturas ({seatless.length})
            </summary>
            <Table className="table-fixed">
              <ResultsColGroup />
              <TableBody>
                {seatless.map((party) => (
                  <PartyRow
                    key={party.partyId}
                    party={party}
                    domainMax={domainMax}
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
