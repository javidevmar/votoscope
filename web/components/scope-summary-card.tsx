import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { ScopeSummaryMetric } from "@/lib/territory.ts";

export type ScopeSummaryCardProps = {
  title?: string;
  metrics: readonly ScopeSummaryMetric[];
};

/** Shared single summary card with the compact two-column metrics list. */
export function ScopeSummaryCard({
  title = "Resumen",
  metrics,
}: ScopeSummaryCardProps) {
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="flex-1">
        <dl className="grid h-full grid-cols-2 content-between gap-x-4">
          {metrics.map((metric) => (
            <div key={metric.label}>
              <dt className="text-sm text-muted-foreground">{metric.label}</dt>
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
  );
}
