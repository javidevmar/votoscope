"use client";

import type { ScopePartyStandingDto } from "@/lib/dto.ts";
import { Badge } from "@/components/ui/badge";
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
import { PARTY_FALLBACK_COLOR, formatInteger } from "@/lib/format.ts";
import {
  HEMICYCLE_VIEWBOX,
  buildHemicycleDots,
  computeMajorityGuide,
  selectSeatChartMode,
  selectTerritorySeatChartMode,
} from "@/lib/hemicycle.ts";
import { Cell, Pie, PieChart } from "recharts";

export type SeatChartVariant = "circles" | "donut";

export type SeatChartProps = {
  standings: readonly ScopePartyStandingDto[];
  variant?: SeatChartVariant;
  title?: string;
  description?: string;
  majorityThreshold?: number | null;
  emptyMessage?: string;
};

const SEATS_LABEL = "escaños";

export function SeatChart({
  standings,
  variant = "circles",
  title = "Hemiciclo",
  description,
  majorityThreshold: majorityThresholdProp,
  emptyMessage = "Todavía no hay escaños calculados para esta elección.",
}: SeatChartProps) {
  const layout = buildHemicycleDots(standings);
  const majorityThreshold =
    majorityThresholdProp === undefined
      ? layout.majorityThreshold
      : majorityThresholdProp;
  const mode =
    variant === "donut"
      ? selectTerritorySeatChartMode(layout.totalSeats)
      : selectSeatChartMode(layout.totalSeats);
  const partiesWithSeats = standings.filter((party) => party.seats > 0);
  const seatsLabel = layout.totalSeats === 1 ? "escaño" : SEATS_LABEL;
  const chartDescription =
    description ?? `${formatInteger(layout.totalSeats)} escaños repartidos`;

  if (mode === "empty") {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{title}</CardTitle>
          <CardDescription>{emptyMessage}</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const chartConfig: ChartConfig = Object.fromEntries(
    partiesWithSeats.map((party) => [
      party.partyName,
      {
        label: party.partyName,
        color: party.partyColor ?? PARTY_FALLBACK_COLOR,
      },
    ]),
  );
  const donutData = partiesWithSeats.map((party) => ({
    partyId: party.partyId,
    partyName: party.partyName,
    seats: party.seats,
    fill: party.partyColor ?? PARTY_FALLBACK_COLOR,
  }));

  const legend = (
    <ul className="flex flex-wrap gap-x-4 gap-y-2">
      {partiesWithSeats.map((party) => (
        <li key={party.partyId} className="flex items-center gap-2 text-sm">
          <span
            aria-hidden
            className="size-2.5 rounded-full"
            style={{
              backgroundColor: party.partyColor ?? PARTY_FALLBACK_COLOR,
            }}
          />
          <span className="text-muted-foreground">{party.partyName}</span>
          <span className="font-medium tabular-nums">
            {party.seatsDisplay ?? formatInteger(party.seats)}
          </span>
        </li>
      ))}
    </ul>
  );

  if (mode === "circles" || mode === "half-donut") {
    const majorityGuide = computeMajorityGuide(layout.totalSeats, majorityThreshold);
    const majorityGuideLine =
      majorityGuide === null
        ? null
        : {
            x1: HEMICYCLE_VIEWBOX.cx + 104 * Math.cos(majorityGuide),
            y1: HEMICYCLE_VIEWBOX.cy - 104 * Math.sin(majorityGuide),
            x2: HEMICYCLE_VIEWBOX.cx + 245 * Math.cos(majorityGuide),
            y2: HEMICYCLE_VIEWBOX.cy - 245 * Math.sin(majorityGuide),
          };
    const majorityLabel =
      majorityGuide === null
        ? null
        : {
            x: HEMICYCLE_VIEWBOX.cx + 252 * Math.cos(majorityGuide),
            y: HEMICYCLE_VIEWBOX.cy - 252 * Math.sin(majorityGuide),
          };

    return (
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-1">
              <CardTitle>{title}</CardTitle>
              <CardDescription>
                {chartDescription}
              </CardDescription>
            </div>
            {majorityThreshold ? (
              <Badge variant="secondary" className="tabular-nums">
                Mayoría absoluta: {formatInteger(majorityThreshold)}
              </Badge>
            ) : null}
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {mode === "circles" ? (
            <div className="relative">
              <svg
                viewBox={`0 0 ${HEMICYCLE_VIEWBOX.width} ${HEMICYCLE_VIEWBOX.height}`}
                role="img"
                aria-label={`Hemiciclo con ${layout.totalSeats} escaños`}
                className="mx-auto h-auto w-full max-w-[520px]"
              >
                {layout.dots.map((dot, index) => (
                  <circle
                    key={`${dot.partyId}-${index}`}
                    cx={dot.cx}
                    cy={dot.cy}
                    r={dot.r}
                    fill={dot.color}
                  />
                ))}
                {majorityGuideLine ? (
                  <line
                    {...majorityGuideLine}
                    stroke="var(--text-muted)"
                    strokeDasharray="5 5"
                    strokeWidth={2}
                    strokeLinecap="round"
                  />
                ) : null}
                {majorityLabel ? (
                  <text
                    x={majorityLabel.x}
                    y={majorityLabel.y}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fill="var(--text-muted)"
                    fontSize={12}
                    fontWeight={600}
                  >
                    {formatInteger(majorityThreshold ?? 0)}
                  </text>
                ) : null}
              </svg>
              <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center">
                <span className="text-3xl font-semibold tabular-nums">
                  {formatInteger(layout.totalSeats)}
                </span>
                <span className="text-xs text-muted-foreground">
                  {seatsLabel}
                </span>
              </div>
            </div>
          ) : (
            <div className="relative mx-auto max-w-[360px]">
              <ChartContainer
                config={chartConfig}
                className="aspect-square w-full"
              >
                <PieChart>
                  <ChartTooltip
                    content={<ChartTooltipContent nameKey="partyName" />}
                  />
                  <Pie
                    data={donutData}
                    dataKey="seats"
                    nameKey="partyName"
                    startAngle={180}
                    endAngle={0}
                    innerRadius="58%"
                    outerRadius="92%"
                    paddingAngle={donutData.length > 1 ? 2 : 0}
                    strokeWidth={0}
                  >
                    {donutData.map((entry) => (
                      <Cell key={entry.partyId} fill={entry.fill} />
                    ))}
                  </Pie>
                </PieChart>
              </ChartContainer>
              <div className="pointer-events-none absolute inset-x-0 bottom-4 flex flex-col items-center">
                <span className="text-3xl font-semibold tabular-nums">
                  {formatInteger(layout.totalSeats)}
                </span>
                <span className="text-xs text-muted-foreground">
                  {seatsLabel}
                </span>
              </div>
            </div>
          )}

          {legend}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-1">
            <CardTitle>{title}</CardTitle>
            <CardDescription>
              {chartDescription}
            </CardDescription>
          </div>
          {majorityThreshold ? (
            <Badge variant="secondary" className="tabular-nums">
              Mayoría absoluta: {formatInteger(majorityThreshold)}
            </Badge>
          ) : null}
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="relative mx-auto max-w-[320px]">
          <ChartContainer config={chartConfig} className="aspect-square w-full">
            <PieChart>
              <ChartTooltip
                content={<ChartTooltipContent nameKey="partyName" />}
              />
              <Pie
                data={donutData}
                dataKey="seats"
                nameKey="partyName"
                startAngle={90}
                endAngle={-270}
                innerRadius="54%"
                outerRadius="78%"
                paddingAngle={donutData.length > 1 ? 2 : 0}
                strokeWidth={0}
              >
                {donutData.map((entry) => (
                  <Cell key={entry.partyId} fill={entry.fill} />
                ))}
              </Pie>
            </PieChart>
          </ChartContainer>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-3xl font-semibold tabular-nums">
              {formatInteger(layout.totalSeats)}
            </span>
            <span className="text-xs text-muted-foreground">{seatsLabel}</span>
          </div>
        </div>

        {legend}
      </CardContent>
    </Card>
  );
}
