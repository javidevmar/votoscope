"use client";

import type { NationalPartyStandingDto } from "@/lib/dto.ts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import {
  PARTY_FALLBACK_COLOR,
  formatInteger,
  formatPercent,
} from "@/lib/format.ts";
import {
  computeVoteBarDomainMax,
  selectNationalBarParties,
} from "@/lib/hemicycle.ts";
import { Bar, BarChart, Cell, LabelList, XAxis, YAxis } from "recharts";

type NationalResultsBarChartProps = {
  standings: readonly NationalPartyStandingDto[];
};

const chartConfig: ChartConfig = {
  pct: { label: "Votos" },
};

export function NationalResultsBarChart({
  standings,
}: NationalResultsBarChartProps) {
  const parties = selectNationalBarParties(standings);

  if (parties.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Votos por candidatura</CardTitle>
          <CardDescription>
            Sin votos registrados para esta elección.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Votos por candidatura</CardTitle>
        <CardDescription>
          Candidaturas que superan el 3 % de los votos.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ChartContainer
          config={chartConfig}
          className="h-[240px] w-full"
        >
          <BarChart
            data={parties}
            layout="vertical"
            margin={{ top: 4, right: 56, bottom: 4, left: 8 }}
          >
            <XAxis
              type="number"
              dataKey="pct"
              domain={[0, computeVoteBarDomainMax(parties)]}
              hide
            />
            <YAxis
              type="category"
              dataKey="partyName"
              width={110}
              tickLine={false}
              axisLine={false}
            />
            <ChartTooltip
              content={
                <ChartTooltipContent
                  hideLabel
                  className="min-w-0 font-medium tabular-nums"
                  formatter={function formatVotesTooltip(value, _name, item) {
                    const rawVotes =
                      item?.payload &&
                      typeof item.payload === "object" &&
                      "votes" in item.payload
                        ? item.payload.votes
                        : value;
                    return `${formatInteger(Number(rawVotes))} votos`;
                  }}
                />
              }
            />
            <Bar
              dataKey="pct"
              name="Votos"
              radius={4}
              barSize={32}
              isAnimationActive={false}
            >
              {parties.map((entry) => (
                <Cell
                  key={entry.partyId}
                  fill={entry.partyColor ?? PARTY_FALLBACK_COLOR}
                />
              ))}
              <LabelList
                dataKey="pct"
                position="right"
                className="fill-foreground text-xs font-medium tabular-nums"
                formatter={function formatPctLabel(value) {
                  return typeof value === "number" ? formatPercent(value) : "";
                }}
              />
            </Bar>
          </BarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}
