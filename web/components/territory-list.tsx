import Link from "next/link";
import { ArrowRight } from "lucide-react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { TerritoryAreaDto } from "@/lib/dto.ts";
import {
  PARTY_FALLBACK_COLOR,
  formatInteger,
  formatPercent,
} from "@/lib/format.ts";
import { getLeadingStanding } from "@/lib/territory.ts";

export type TerritoryListProps = {
  title: string;
  description: string;
  areaColumnLabel: string;
  areas: readonly TerritoryAreaDto[];
  hrefForArea: (area: TerritoryAreaDto) => string;
  emptyMessage: string;
};

/**
 * Reusable linked territory list (communities of an election or provinces of a
 * community): one stretched-link row per area with its leading force, votes,
 * percentage and seats.
 */
export function TerritoryList({
  title,
  description,
  areaColumnLabel,
  areas,
  hrefForArea,
  emptyMessage,
}: TerritoryListProps) {
  if (areas.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{title}</CardTitle>
          <CardDescription>{emptyMessage}</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <Card className="overflow-hidden py-0">
      <CardHeader className="py-4">
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="px-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead scope="col">{areaColumnLabel}</TableHead>
              <TableHead scope="col" className="hidden sm:table-cell">
                Fuerza más votada
              </TableHead>
              <TableHead scope="col" className="hidden text-right sm:table-cell">
                Votos
              </TableHead>
              <TableHead scope="col" className="text-right">
                %
              </TableHead>
              <TableHead scope="col" className="text-right">
                Escaños
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {areas.map((area) => {
              const leading = getLeadingStanding(area);
              return (
                <TableRow key={area.code} className="relative">
                  <TableCell className="min-w-0">
                    <Link
                      href={hrefForArea(area)}
                      className="flex items-center gap-2 font-medium after:absolute after:inset-0"
                    >
                      <span>{area.name}</span>
                      <ArrowRight
                        aria-hidden
                        className="size-4 text-muted-foreground"
                      />
                    </Link>
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">
                    {leading ? (
                      <span className="flex items-center gap-2">
                        <span
                          aria-hidden
                          className="size-2.5 shrink-0 rounded-full"
                          style={{
                            backgroundColor:
                              leading.partyColor ?? PARTY_FALLBACK_COLOR,
                          }}
                        />
                        <span className="truncate">{leading.partyName}</span>
                      </span>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell className="hidden text-right tabular-nums sm:table-cell">
                    {formatInteger(leading?.votes ?? 0)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatPercent(leading?.pct ?? null)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatInteger(leading?.seats ?? 0)} /{" "}
                    {formatInteger(area.totalSeats)}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
