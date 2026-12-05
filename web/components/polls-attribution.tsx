import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CC_BY_SA_LICENSE, CC_BY_SA_URL } from "@/lib/polls.ts";

export type PollsAttributionProps = {
  source?: string;
};

/** Atribución visible: licencia CC BY-SA 4.0 y `Fuente: <source>` si existe. */
export function PollsAttribution({ source }: PollsAttributionProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Atribución</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-sm text-muted-foreground">
        <p>
          Datos de encuestas publicados en Wikipedia bajo la licencia{" "}
          <a
            href={CC_BY_SA_URL}
            target="_blank"
            rel="noreferrer"
            className="font-medium text-primary hover:underline"
          >
            {CC_BY_SA_LICENSE}
          </a>
          .
        </p>
        {source ? (
          <p>
            Fuente:{" "}
            <span className="font-medium text-foreground">{source}</span>.
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
