import Link from "next/link";
import { ArrowRight } from "lucide-react";

import {
  getLatestElection,
  getNationalResults,
  getNationalSeats,
} from "@/app/api/_lib/gold.ts";
import { NationalResultsTable } from "@/components/national-results-table";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  formatDate,
  formatElectionType,
  formatInteger,
  formatPercent,
} from "@/lib/format.ts";
import {
  mergeNationalResultsWithSeats,
  splitSeatlessParties,
} from "@/lib/hemicycle.ts";

export const dynamic = "force-dynamic";

export default async function Home() {
  const election = await getLatestElection();

  if (!election) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Sin datos</CardTitle>
          <CardDescription>
            Todavía no hay elecciones cargadas en el esquema gold.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const [results, seats] = await Promise.all([
    getNationalResults(election.electionId),
    getNationalSeats(election.electionId),
  ]);
  const standings = mergeNationalResultsWithSeats(results, seats);
  const { withSeats } = splitSeatlessParties(standings);
  const summary = [
    { label: "Censo", value: formatInteger(election.census) },
    { label: "Votantes", value: formatInteger(election.voters) },
    { label: "Participación", value: formatPercent(election.turnoutPct) },
  ];

  return (
    <div className="space-y-8">
      <header className="space-y-3">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          {election.electionName ?? formatElectionType(election.electionType)}
        </h1>
        <p className="text-muted-foreground">
          Última elección · {formatElectionType(election.electionType)} ·{" "}
          {formatDate(election.electionDate)}
        </p>
        <div className="flex flex-wrap gap-3">
          <Button asChild>
            <Link href={`/elecciones/${election.electionId}`}>
              Ver ficha completa
              <ArrowRight aria-hidden />
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/elecciones">Todas las elecciones</Link>
          </Button>
        </div>
      </header>

      <section className="grid gap-4 sm:grid-cols-3">
        {summary.map((item) => (
          <Card key={item.label}>
            <CardHeader>
              <CardDescription>{item.label}</CardDescription>
              <CardTitle className="text-2xl tabular-nums">{item.value}</CardTitle>
            </CardHeader>
          </Card>
        ))}
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold tracking-tight">
            Resultados nacionales
          </h2>
          <Button asChild variant="ghost" size="sm">
            <Link href={`/elecciones/${election.electionId}`}>
              Ver detalle
              <ArrowRight aria-hidden />
            </Link>
          </Button>
        </div>

        <NationalResultsTable standings={withSeats} />
      </section>
    </div>
  );
}
