import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import {
  getElectionById,
  getNationalResults,
  getNationalSeats,
} from "@/app/api/_lib/gold.ts";
import { parseElectionId } from "@/app/api/_lib/params.ts";
import { NationalResultsTable } from "@/components/national-results-table";
import { SeatHemicycle } from "@/components/seat-hemicycle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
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
  computeTurnoutBreakdown,
  mergeNationalResultsWithSeats,
} from "@/lib/hemicycle.ts";

export const dynamic = "force-dynamic";

type ElectionDetailPageProps = {
  params: Promise<{ id: string }>;
};

function idOrNotFound(raw: string): number {
  try {
    return parseElectionId(raw);
  } catch {
    notFound();
  }
}

export default async function ElectionDetailPage({
  params,
}: ElectionDetailPageProps) {
  const { id } = await params;
  const electionId = idOrNotFound(id);

  const election = await getElectionById(electionId);
  if (!election) notFound();

  const [results, seats] = await Promise.all([
    getNationalResults(electionId),
    getNationalSeats(electionId),
  ]);
  const standings = mergeNationalResultsWithSeats(results, seats);
  const turnout = computeTurnoutBreakdown(election);
  const totalSeats = standings.reduce((total, party) => total + party.seats, 0);

  const metrics: { label: string; value: string; detail?: string }[] = [
    {
      label: "Censo",
      value: formatInteger(turnout.census),
      detail: "electores",
    },
    {
      label: "Votantes",
      value: formatInteger(turnout.voters),
    },
    {
      label: "Participación",
      value: formatPercent(turnout.turnoutPct),
      detail: "sobre el censo",
    },
    {
      label: "Abstención",
      value: formatPercent(turnout.abstentionPct),
      detail: `${formatInteger(turnout.abstention)} electores`,
    },
    {
      label: "Votos válidos",
      value: formatInteger(turnout.validVotes),
      detail: "contabilizados",
    },
    {
      label: "Votos a candidaturas",
      value: formatInteger(turnout.candidatureVotes),
      detail: "válidos",
    },
    {
      label: "Votos en blanco",
      value: formatInteger(turnout.blankVotes),
      detail: "válidos",
    },
    {
      label: "Votos nulos",
      value: formatInteger(turnout.nullVotes),
      detail: "no válidos",
    },
  ];

  return (
    <div className="space-y-8">
      <div>
        <Button asChild variant="ghost" size="sm">
          <Link href="/elecciones">
            <ArrowLeft aria-hidden />
            Todas las elecciones
          </Link>
        </Button>
      </div>

      <header className="space-y-3">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          {election.electionName ?? formatElectionType(election.electionType)}
        </h1>
        <p className="text-muted-foreground">
          {election.electionName
            ? `${formatElectionType(election.electionType)} · ${formatDate(
                election.electionDate,
              )}`
            : formatDate(election.electionDate)}
        </p>
        <div className="flex flex-wrap gap-3">
          <Badge className="tabular-nums">
            {formatInteger(totalSeats)} escaños
          </Badge>
          <Badge variant="outline" className="tabular-nums">
            Participación {formatPercent(turnout.turnoutPct)}
          </Badge>
        </div>
      </header>

      <section className="grid gap-4 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-8">
          <SeatHemicycle standings={standings} />
        </div>
        <div className="min-w-0 h-full lg:col-span-4">
          <Card className="h-full">
            <CardHeader>
              <CardTitle>Resumen</CardTitle>
            </CardHeader>
            <CardContent className="flex-1">
              <dl className="grid h-full grid-cols-2 content-between gap-x-4">
                {metrics.map((metric) => (
                  <div key={metric.label}>
                    <dt className="text-sm text-muted-foreground">
                      {metric.label}
                    </dt>
                    <dd className="font-medium tabular-nums">
                      {metric.value}
                      {metric.detail ? (
                        <span className="block text-xs font-normal text-muted-foreground">
                          {metric.detail}
                        </span>
                      ) : null}
                    </dd>
                  </div>
                ))}
              </dl>
            </CardContent>
          </Card>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold tracking-tight">
          Resultados nacionales
        </h2>
        <NationalResultsTable standings={standings} />
      </section>
    </div>
  );
}
