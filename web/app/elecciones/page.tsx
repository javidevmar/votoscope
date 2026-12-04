import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { getElections } from "@/app/api/_lib/gold.ts";
import { Badge } from "@/components/ui/badge";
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
import {
  formatDate,
  formatElectionType,
  formatPercent,
} from "@/lib/format.ts";

export const dynamic = "force-dynamic";

export default async function ElectionsPage() {
  const elections = await getElections();

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          Elecciones
        </h1>
        <p className="text-muted-foreground">
          Resultados de todas las elecciones cargadas.
        </p>
      </header>

      {elections.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Sin datos</CardTitle>
            <CardDescription>
              Todavía no hay elecciones cargadas en el esquema gold.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <CardContent className="px-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">Elección</TableHead>
                  <TableHead scope="col" className="hidden sm:table-cell">
                    Fecha
                  </TableHead>
                  <TableHead scope="col" className="text-right">
                    Participación
                  </TableHead>
                  <TableHead scope="col" className="w-10" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {elections.map((election) => (
                  <TableRow
                    key={election.electionId}
                    className="relative group hover:bg-surface-container/60 focus-within:outline-none focus-within:ring-2 focus-within:ring-ring"
                  >
                    <TableCell>
                      <Link
                        href={`/elecciones/${election.electionId}`}
                        aria-label={`Resultados de ${election.electionName ?? formatElectionType(election.electionType)}`}
                        className="flex flex-col gap-1 after:absolute after:inset-0 after:content-['']"
                      >
                        <span className="font-medium">
                          {election.electionName ??
                            formatElectionType(election.electionType)}
                        </span>
                        <span className="text-sm tabular-nums text-muted-foreground sm:hidden">
                          {formatDate(election.electionDate)}
                        </span>
                        {election.electionName ? (
                          <Badge
                            variant="secondary"
                            className="w-fit font-normal"
                          >
                            {formatElectionType(election.electionType)}
                          </Badge>
                        ) : null}
                      </Link>
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground tabular-nums sm:table-cell">
                      {formatDate(election.electionDate)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatPercent(election.turnoutPct)}
                    </TableCell>
                    <TableCell>
                      <ArrowRight
                        aria-hidden
                        className="size-4 text-muted-foreground transition-colors group-hover:text-primary"
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
